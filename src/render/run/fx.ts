// 한 번 재생하는 효과: vfx 힌트(VfxPick)를 그림 id·층·조각·낙하·사슬·광선으로 풀어 재생한다. 칸을 돌려 쓴다.
import type { Element, Sprite } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { beamBuf, BITS, boltBuf, dirAngle, DIRS, linkBuf, vfxId, type Art, type PlacedBuf, type VfxMeasure, type VfxPick } from '@/art';
import type { RunCamera } from '../camera';
import type { Particles } from '../particles';
import type { Ctx, Gfx } from './gfx';

export const Layer = { Floor: 0, Body: 1, Over: 2, Air: 3 } as const;
export type Layer = (typeof Layer)[keyof typeof Layer];
export const LAYER_OF: Readonly<Record<VfxPick['layer'], Layer>> = { floor: Layer.Floor, body: Layer.Body, over: Layer.Over, air: Layer.Air };

const FX_CAP = 220;
/**
 * 사람을 따라가며 몸 위로 피어오르는 버프 입자(치유의 잎·흰 십자). 몸 앞에 그리면 영웅이 '덤불'로 보인다(아트 비평 6회차).
 * 몸 층에서 그 사람 바로 뒤에 그려 실루엣 밖 가장자리에만 보이게 하고, 같은 사람에게는 BUFF_GAP초에 하나만 띄운다
 * (시간에 걸쳐 차는 물약은 회복 사건을 틱마다 낸다).
 */
const BUFF_BEHIND = /^vfx\/heal\//;
const BUFF_GAP = 0.5;

export interface FxItem {
  on: boolean;
  sprite: Sprite | null;
  /** 절차 그림(번개·사슬·광선)의 프레임 */
  bufs: PlacedBuf[] | null;
  x: number; y: number;
  /** 따라갈 대상의 자리. 매 프레임 장면이 채운다(0이면 고정) */
  follow: number;
  t: number; dur: number; fps: number; loop: boolean;
  layer: Layer; add: boolean; flip: boolean; alpha: number;
  /** 하늘에서 떨어지는 높이(px). 0이면 땅 */
  z: number; fall: number;
  /** 떨어진 뒤 이어 재생할 것 */
  land: VfxPick | null; landM: VfxMeasure | null; landEl: Element;
  /** 끝으로 갈수록 옅어지는가 */
  fade: boolean;
  /** 바닥 깊이(층 안 정렬): 몸 층에서는 y로 정렬한다 */
  sortY: number;
  /** 대신 그리는 그림을 돌리고 늘리는가(아래 shapeOf). to는 원하는 방향, from은 대신 쓴 그림의 방향, sn은 길이 축, sr은 전체 배율 */
  xf: boolean; to: number; from: number; sn: number; sr: number;
  /** 몸 층에서 따라가는 사람 바로 뒤에 그린다(몸을 덮지 않는 버프 입자) */
  behind: boolean;
}

const blank = (): FxItem => reset({} as FxItem);
function reset(f: FxItem): FxItem {
  f.on = false; f.sprite = null; f.bufs = null; f.x = 0; f.y = 0; f.follow = 0; f.t = 0; f.dur = 1; f.fps = 12; f.loop = false; f.layer = Layer.Over; f.add = false; f.flip = false; f.alpha = 1; f.z = 0; f.fall = 0;
  f.land = null; f.landM = null; f.landEl = 'physical'; f.fade = false; f.sortY = 0;
  f.xf = false; f.to = 0; f.from = 0; f.sn = 1; f.sr = 1; f.behind = false;
  return f;
}

/**
 * 방향(d)·길이(n)·반경(r)이 id에 붙는 그림(고리·장판은 반경만). 큰 것은 한 장(방향 하나)을 만드는 데 20~100ms, 메모리 수 MB가 들어
 * 처음 보는 방향·크기마다 프레임이 튀고 24방향을 다 만들면 수백 MB가 된다. 그래서 큰 것은 모양마다 처음 하나만
 * 만들고, 그다음부터는 이미 만든 같은 모양의 가까운 방향·크기를 그릴 때 돌리고 늘려 쓴다.
 */
interface Shape { key: string; d: number; n: number; r: number }
const SHAPED = /^vfx\/(?:slash|thrust|dash|surge|crescent)\//;
/** 방향 없이 반경만 붙는 고리·장판·금(크기만 늘려 쓴다) */
const ROUND = /^vfx\/(?:nova|zone|crack)\//;
const PARAMS = /^(?:[a-z]\d*)+$/;
const TOKEN = /([a-z])(\d*)/g;
/** 이보다 작은 것은 만들기가 10ms 안쪽이라 바로 만든다(정확한 픽셀이 낫다) */
const BIG = { r: 64, n: 128 } as const;
/** 광선 길이 칸(배율). 그릴 때 늘리는 몫은 ±6% 안이다 */
const BEAM_STEP = 1.12;
/** 들고 있는 광선 길이 칸 수(가로 그림이라 한 벌이 수십 KB) */
const BEAM_KEEP = 48;
/** 대신 쓸 수 있는 배율 범위 */
const SCALE_MIN = 0.6;
const SCALE_MAX = 1.7;
/** 작은 것은 같은 방향에서 크기만 조금 다른 것(사거리·폭 보너스)만 대신 쓴다 */
const NEAR_MIN = 0.8;
const NEAR_MAX = 1.25;
function shapeOf(id: string): Shape | null {
  const round = ROUND.test(id);
  if (!round && !SHAPED.test(id)) return null;
  const cut = id.lastIndexOf('/');
  const seg = id.slice(cut + 1);
  if (!PARAMS.test(seg)) return null;
  let key = id.slice(0, cut + 1);
  let d = -1, n = 0, r = 0;
  TOKEN.lastIndex = 0;
  for (let m = TOKEN.exec(seg); m; m = TOKEN.exec(seg)) {
    const v = Number(m[2]);
    if (m[1] === 'd') d = v;
    else if (m[1] === 'n') { n = v; key += 'n'; }
    else if (m[1] === 'r') { r = v; key += 'r'; }
    else key += m[0];
  }
  if (round) return d < 0 && r > 0 ? { key, d: 0, n, r } : null;
  return d >= 0 && d < DIRS ? { key, d, n, r } : null;
}
interface Built { id: string; d: number; n: number; r: number }

export interface SpawnOpts { follow?: number; dur?: number; layer?: Layer; add?: boolean; flip?: boolean; alpha?: number; loop?: boolean; fade?: boolean }

export class FxPool {
  readonly list: FxItem[] = [];
  private ring = 0;
  /** 조각 수 배율(설정의 입자량) */
  amount = 1;
  /** 이 풀이 만들었거나 미리 만들어 두는 방향 그림 id와 모양별 목록 */
  private readonly built = new Set<string>();
  private readonly byShape = new Map<string, Built[]>();
  constructor(private readonly art: Art, private readonly parts: Particles) {
    for (let i = 0; i < FX_CAP; i++) this.list.push(blank());
  }
  clear(): void {
    for (const f of this.list) f.on = false;
  }
  /** 미리 만들어 두는 그림(장면의 미리 만들기·불러오기)을 대신 쓸 후보로 올려 둔다 */
  know(items: readonly unknown[]): void {
    for (const id of items) if (typeof id === 'string') this.note(id, shapeOf(id));
  }
  private getShaped(id: string, sh: Shape | null): Sprite {
    const s = this.art.get(id);
    this.note(id, sh);
    return s;
  }
  private note(id: string, sh: Shape | null): void {
    if (sh && !this.built.has(id)) {
      this.built.add(id);
      let list = this.byShape.get(sh.key);
      if (!list) this.byShape.set(sh.key, (list = []));
      list.push({ id, d: sh.d, n: sh.n, r: sh.r });
    }
  }
  /** 이미 만든 같은 모양 가운데 방향·크기가 가장 가까운 것. 없거나 너무 다르면 null */
  private stand(sh: Shape, near: boolean): Built | null {
    const list = this.byShape.get(sh.key);
    if (!list) return null;
    const lo = near ? NEAR_MIN : SCALE_MIN, hi = near ? NEAR_MAX : SCALE_MAX;
    let best: Built | null = null, cost = Infinity;
    for (const b of list) {
      const sn = sh.n > 0 && b.n > 0 ? sh.n / b.n : 1;
      const sr = sh.r > 0 && b.r > 0 ? sh.r / b.r : 1;
      if (sn < lo || sn > hi || sr < lo || sr > hi) continue;
      const turn = Math.min((sh.d - b.d + DIRS) % DIRS, (b.d - sh.d + DIRS) % DIRS);
      if (near && turn !== 0) continue;
      const c = turn + Math.abs(Math.log(sn)) * 8 + Math.abs(Math.log(sr)) * 8;
      if (c < cost) { cost = c; best = b; }
    }
    return best;
  }
  private take(): FxItem {
    for (let k = 0; k < this.list.length; k++) {
      const i = (this.ring + k) % this.list.length;
      if (!this.list[i].on) {
        this.ring = (i + 1) % this.list.length;
        return this.list[i];
      }
    }
    const f = this.list[this.ring];
    this.ring = (this.ring + 1) % this.list.length;
    return f;
  }
  /** 그림 id 하나를 그 자리에서 재생한다 */
  sprite(id: string, x: number, y: number, o: SpawnOpts = {}): FxItem | null {
    if (!id || !this.art.has(id)) return null;
    const behind = !!o.follow && BUFF_BEHIND.test(id);
    if (behind) {
      for (const q of this.list) if (q.on && q.behind && q.follow === o.follow && q.t < BUFF_GAP) return q;
    }
    let s: Sprite | null = null;
    let stand: Built | null = null;
    let sh: Shape | null = null;
    if (!this.built.has(id) && (sh = shapeOf(id))) {
      if (o.flip) { /* 뒤집은 그림은 돌려 그리지 않는다 */ }
      else if (sh.r >= BIG.r || sh.n >= BIG.n) {
        stand = this.stand(sh, false);
        if (!stand && sh.d !== 0) {
          // 처음 보는 모양: 불러오기가 데이터 치수로 미리 만들어 둔 0번 방향(art.sets.boss·arena의 collectVfxIds)이 있으면 그것을 돌려 쓴다.
          // 없더라도 만드는 값은 정확한 방향과 같다.
          const cut = id.lastIndexOf('/');
          const base = id.slice(0, cut + 1) + id.slice(cut + 1).replace(/d\d+/, 'd0');
          this.getShaped(base, shapeOf(base));
          stand = this.stand(sh, false);
        }
      } else stand = this.stand(sh, true);
      s = stand ? this.art.get(stand.id) : this.getShaped(id, sh);
    }
    s ??= this.art.get(id);
    const f = this.take();
    reset(f);
    if (stand && sh) {
      f.xf = true;
      f.to = dirAngle(sh.d);
      f.from = dirAngle(stand.d);
      f.sr = sh.r > 0 && stand.r > 0 ? sh.r / stand.r : 1;
      f.sn = sh.n > 0 && stand.n > 0 ? sh.n / stand.n : 1;
    }
    f.on = true;
    f.sprite = s;
    f.x = x;
    f.y = y;
    f.follow = o.follow ?? 0;
    f.fps = s.fps;
    f.loop = o.loop ?? false;
    f.dur = o.dur ?? (s.loop ? 0.6 : s.frames.length / Math.max(1, s.fps));
    f.layer = o.layer ?? Layer.Over;
    f.add = o.add ?? false;
    f.flip = o.flip ?? false;
    f.alpha = o.alpha ?? 1;
    f.fade = o.fade ?? s.loop;
    f.sortY = y;
    if (behind) {
      f.behind = true;
      f.layer = Layer.Body;
    }
    return f;
  }
  /** 절차 그림 프레임들(번개·사슬·광선) */
  placed(bufs: PlacedBuf[], x: number, y: number, dur: number, fps: number, layer: Layer, add: boolean): FxItem {
    const f = this.take();
    reset(f);
    f.on = true;
    f.bufs = bufs;
    f.x = x;
    f.y = y;
    f.dur = dur;
    f.fps = fps;
    f.loop = true;
    f.layer = layer;
    f.add = add;
    f.fade = true;
    f.sortY = y;
    return f;
  }

  /**
   * vfx 힌트 하나를 재생한다. m은 픽셀 단위 치수(반경·길이·폭·각도), x2·y2는 사슬·광선 끝(스터드).
   * dur이 있으면 광선처럼 그 시간 동안 남는다.
   */
  pick(p: VfxPick, m: VfxMeasure, x: number, y: number, el: Element, o: { x2?: number; y2?: number; dur?: number; follow?: number; bits?: boolean } = {}): void {
    const layer = LAYER_OF[p.layer];
    if (p.family === 'link') {
      if (o.x2 === undefined || o.y2 === undefined) return;
      const dx = (o.x2 - x) * PX_PER_STUD;
      const dy = (o.y2 - y) * PX_PER_STUD;
      const seed = (Math.random() * 1e6) | 0;
      const bufs = p.link === 'bolt' ? [0, 1, 2].map((k) => boltBuf(dx, dy, p.pal, seed + (k > 1 ? 1 : 0), k, 2)) : [linkBuf(dx, dy, p.link ?? 'light', p.pal, seed)];
      this.placed(bufs, x, y, Math.max(0.16, o.dur ?? 0.22), 20, Layer.Over, p.add);
      if (p.impact) this.pick(p.impact, {}, o.x2, o.y2, el);
      this.bits(p, o.x2, o.y2, 0.5);
      return;
    }
    if (p.family === 'beam') {
      const len = o.x2 !== undefined && o.y2 !== undefined ? Math.hypot(o.x2 - x, o.y2 - y) * PX_PER_STUD : (m.length ?? 64);
      const ang = o.x2 !== undefined && o.y2 !== undefined ? Math.atan2(o.y2 - y, o.x2 - x) : (m.angle ?? 0);
      const style = p.id.split('/')[2] ?? 'ray';
      const L = Math.max(16, len);
      const beam = this.beamOf(style, p.pal, Math.max(6, Math.round(m.width ?? 14)), L);
      const f = this.placed(beam.bufs, x, y, Math.max(0.25, o.dur ?? 0.35), 14, Layer.Over, true);
      // 가로로 만든 광선을 원하는 방향으로 돌리고 길이 축만 늘려 그린다(큰 방향 그림과 같은 규칙)
      f.xf = true;
      f.to = ang;
      f.from = 0;
      f.sn = L / beam.len;
      f.sr = 1;
      return;
    }
    const id = vfxId(p, m);
    if (p.fall) {
      // 하늘에서 떨어진 뒤 터진다
      const f = this.sprite(p.fall, x, y, { layer: Layer.Air, loop: true });
      if (f) {
        f.z = 150;
        f.fall = 150 / 0.16;
        f.dur = 0.16;
        f.land = { ...p, fall: undefined };
        f.landM = { ...m };
        f.landEl = el;
        f.fade = false;
        return;
      }
    }
    if (p.floor) this.sprite(vfxId(p.floor, m), x, y, { layer: Layer.Floor, add: p.floor.add });
    const dur = o.dur;
    const f = this.sprite(id, x, y, { layer, add: p.add, follow: o.follow, dur: dur !== undefined && dur > 0 ? Math.max(dur, 0.2) : undefined, loop: dur !== undefined && dur > 0.4 });
    if (f && p.family === 'zone') f.fade = true;
    if (o.bits !== false) this.bits(p, x, y, 1);
  }
  /**
   * 광선 프레임(가로 방향, 길이 칸마다 한 벌). 광선은 사건마다 길이·방향이 달라 그때마다 4프레임을 새로 만들면
   * 부하 장면에서 한 번에 3~14ms, 그 캔버스 바꾸기까지 프레임마다 약 1ms를 썼다. 가로로 만든 것을 돌려 쓰면 넓이도 3~4배 작다
   */
  private beamOf(style: string, pal: string, width: number, len: number): { len: number; bufs: PlacedBuf[] } {
    const k = Math.round(Math.log(len / 16) / Math.log(BEAM_STEP));
    const lq = Math.round(16 * BEAM_STEP ** k);
    const key = `${style}|${pal}|${width}|${lq}`;
    let b = this.beams.get(key);
    if (b) {
      // 최근에 쓴 것을 뒤로(넘치면 앞에서부터 버린다)
      this.beams.delete(key);
      this.beams.set(key, b);
      return b;
    }
    b = { len: lq, bufs: [0, 1, 2, 3].map((ph) => beamBuf(lq, width, 0, pal, ph, style)) };
    this.beams.set(key, b);
    if (this.beams.size > BEAM_KEEP) this.beams.delete(this.beams.keys().next().value as string);
    return b;
  }
  private readonly beams = new Map<string, { len: number; bufs: PlacedBuf[] }>();
  /** 조각을 흩뿌린다. share는 수의 배율 */
  bits(p: VfxPick, x: number, y: number, share: number): void {
    for (const b of p.bits) this.spray(b.id, Math.round(b.n * share * this.amount), x, y, 1);
  }
  /** 조각 그림 id(vfx/bit/{이름}/{팔레트})를 n개 뿌린다. power는 속력 배율 */
  spray(id: string, n: number, x: number, y: number, power: number, opts: { stain?: string; angle?: number; spread?: number; up?: number } = {}): void {
    if (n <= 0) return;
    const name = id.split('/')[2] ?? 'spark';
    const def = BITS[name];
    const s = this.art.get(id);
    const mv = def?.move ?? { g: 300, drag: 0.5, sway: 0, life: 0.6, speed: 120 };
    const use = def?.use ?? 'life';
    for (let i = 0; i < n; i++) {
      const a = opts.angle !== undefined ? opts.angle + (Math.random() - 0.5) * (opts.spread ?? 1.6) : Math.random() * Math.PI * 2;
      const sp = (mv.speed / PX_PER_STUD) * power * (0.45 + Math.random() * 0.75);
      this.parts.spawn({
        x, y, z: 0.3 + Math.random() * 0.6,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, vz: mv.g > 0 ? (opts.up ?? 1) * (4 + Math.random() * 8) * power : (Math.random() - 0.3) * 2,
        g: mv.g / PX_PER_STUD, drag: mv.drag * 2, bounce: mv.g > 0 ? 0.25 : 0, life: mv.life * (0.7 + Math.random() * 0.6) * (mv.g > 0 ? 1.4 : 1),
        sprite: s, mode: use, fps: s.fps, flip: Math.random() < 0.5, fade: 0.35, windy: mv.sway > 0 ? 0.6 : 0.1,
        add: /spark|glow|arc|ember|mote|flame|star/.test(name), stain: opts.stain ?? '', stainSize: 0,
      });
    }
  }

  update(dt: number, onLand: (f: FxItem) => void): void {
    for (const f of this.list) {
      if (!f.on) continue;
      f.t += dt;
      if (f.z > 0) {
        f.z = Math.max(0, f.z - f.fall * dt);
        if (f.z <= 0 && f.land) {
          f.on = false;
          onLand(f);
          continue;
        }
      }
      if (f.t >= f.dur) f.on = false;
    }
  }
  /** 한 층을 그린다. 몸 층은 장면이 정렬해서 drawOne을 부른다 */
  drawLayer(g: Ctx, gfx: Gfx, cam: RunCamera, layer: Layer): void {
    for (const f of this.list) if (f.on && f.layer === layer) this.drawOne(g, gfx, cam, f);
  }
  drawOne(g: Ctx, gfx: Gfx, cam: RunCamera, f: FxItem): void {
    const x = cam.sx(f.x);
    const y = cam.sy(f.y) - Math.round(f.z);
    if (x < -200 || y < -200 || x > cam.viewW + 200 || y > cam.viewH + 200) return;
    let a = f.alpha;
    if (f.fade) {
      const left = 1 - f.t / f.dur;
      if (left < 0.35) a *= Math.max(0, left / 0.35);
    }
    if (a <= 0.01) return;
    if (f.add) g.globalCompositeOperation = 'lighter';
    g.globalAlpha = a;
    if (f.bufs) {
      const b = f.bufs[Math.floor(f.t * f.fps) % f.bufs.length];
      if (f.xf) {
        g.save();
        g.translate(x, y);
        g.rotate(f.to - f.from);
        g.scale(f.sn, f.sr);
        g.drawImage(gfx.canvas(b.buf), -b.ax, -b.ay);
        g.restore();
      } else g.drawImage(gfx.canvas(b.buf), x - b.ax, y - b.ay);
    } else if (f.sprite) {
      const s = f.sprite;
      const i = f.loop || s.loop ? Math.floor(f.t * s.fps) % s.frames.length : Math.min(s.frames.length - 1, Math.floor((f.t / f.dur) * s.frames.length));
      const fr = s.frames[i];
      if (fr && fr.w > 0) {
        if (f.xf) {
          // 대신 쓴 그림의 축을 0으로 돌려 길이 축만 늘린 뒤 원하는 방향으로 돌린다(발밑 기준)
          g.save();
          g.translate(x, y);
          g.rotate(f.to);
          g.scale(f.sn * f.sr, f.sr);
          g.rotate(-f.from);
          g.drawImage(gfx.canvas(fr, false), -s.ax, -s.ay);
          g.restore();
        } else g.drawImage(gfx.canvas(fr, f.flip), x - (f.flip ? fr.w - 1 - s.ax : s.ax), y - s.ay);
      }
    }
    g.globalAlpha = 1;
    if (f.add) g.globalCompositeOperation = 'source-over';
  }
}
