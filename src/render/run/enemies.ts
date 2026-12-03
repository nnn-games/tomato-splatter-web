// 적·보스 그리기: 상태별 동작, 맞을 때 찌그러짐, 예고 때 부풀기, 정예 테두리·고리, 상태 덧칠(빙결·화상·감전·중독·기절), 체력 막대, 정예 이름표.
import type { BossDef, EnemyDef, EnemyState, PixelBuf, Sprite, StatusId } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { DB } from '@/data';
import { killVfx, statusSize, type Art } from '@/art';
import type { RunCamera } from '../camera';
import type { PixelText } from '../text';
import type { UiRects } from '../uiRects';
import { drawScaled, progressIndex, type Ctx, type Gfx } from './gfx';

const ENEMY_ANIM = { spawn: 'spawn', idle: 'idle', move: 'move', windup: 'windup', act: 'attack', recover: 'idle', stunned: 'hurt', frozen: 'idle', burrow: 'idle', dead: 'hurt' } as const;
/** 몸에 겹치는 덧칠이 있는 상태 */
const OVERLAY: readonly StatusId[] = ['burn', 'shock', 'poison'];
/** 머리 위 작은 표시 */
const HEAD: readonly StatusId[] = ['mark', 'weak', 'fear', 'bleed'];
const SQUASH_SEC = 0.18;
const HURT_SEC = 0.2;

/**
 * 보스 싸움에서 처음 쓰이는 장면 쪽 그림(art.sets.boss 밖): 몸에 겹치는 상태, 국면 전환 고리, 쓰러짐의 큰 과즙·물보라, 보스 막대의 얼굴.
 * 판 중에 처음 만들면 한 장에 15~40ms라 보스 동작과 함께 미리 만든다.
 */
export function bossWarmIds(bossId: string): string[] {
  const def = DB.enemies.get(bossId);
  if (!def) return [];
  const size = statusSize(def.radius * PX_PER_STUD * 2);
  const out = [`icon/enemy/${bossId}`, 'vfx/nova/rune/dark/r96', ...[...OVERLAY, 'freeze', 'stun'].map((st) => `vfx/foe/status/${st}/${size}`)];
  // KillFx.bossDown·update와 같은 크기 계산
  const r = Math.max(2, def.radius);
  const hex = def.juice ?? '#d7262e';
  for (const k of [killVfx({ juice: hex, radius: r, overkill: 0, crit: false }), killVfx({ juice: hex, radius: r, overkill: 2, crit: true })]) out.push(k.id, k.stain, ...k.bits.map((b) => b.id));
  out.push(`vfx/nova/plain/splat/r${Math.min(176, Math.round((r * 8 * 2.4) / 8) * 8)}`);
  // 불탄 보스(화상 중)의 그을린 동작. 한 동작이 30~50ms라 불 카드를 고른 판의 보스전에서 차례로 튄다
  for (const anim of ['idle', 'move', 'windup', 'attackA', 'attackB', 'special', 'hurt', 'enrage']) out.push(`vfx/foe/char/boss/${bossId}/${anim}`);
  return [...new Set(out)];
}

interface EnemyView {
  seen: number; squash: number; squashAngle: number; hurt: number; shownHp: number; lastHp: number; age: number; enrage: number; dying: number;
  /** 동작 id 캐시(문자열을 프레임마다 만들지 않는다) */ ids: Map<string, string>;
}

export class EnemyDrawer {
  private readonly views = new Map<number, EnemyView>();
  private readonly tops = new WeakMap<PixelBuf, number>();
  private frame = 0;
  constructor(private readonly art: Art, private readonly gfx: Gfx, private readonly text: PixelText) {}

  clear(): void {
    this.views.clear();
  }
  view(id: number): EnemyView {
    let v = this.views.get(id);
    if (!v) this.views.set(id, (v = { seen: this.frame, squash: 0, squashAngle: 0, hurt: 0, shownHp: -1, lastHp: -1, age: 0, enrage: 0, dying: 0, ids: new Map() }));
    v.seen = this.frame;
    return v;
  }
  /** 맞음: 찌그러지고, 공격 중이 아니면 움찔한다 */
  hit(id: number, angle: number, heavy: boolean): void {
    const v = this.view(id);
    v.squash = heavy ? 1.4 : 1;
    v.squashAngle = angle;
    v.hurt = HURT_SEC;
  }
  enrage(id: number): void {
    this.view(id).enrage = 1.2;
  }
  update(list: readonly EnemyState[], dt: number): void {
    this.frame++;
    for (const e of list) {
      const v = this.view(e.id);
      v.squash = Math.max(0, v.squash - dt / SQUASH_SEC);
      v.hurt = Math.max(0, v.hurt - dt);
      v.enrage = Math.max(0, v.enrage - dt);
      v.age += dt;
      if (v.shownHp < 0) v.shownHp = e.hp;
      // 흰 꼬리: 줄어든 생명력을 천천히 따라간다
      v.shownHp = v.shownHp > e.hp ? Math.max(e.hp, v.shownHp - e.maxHp * dt * 0.9) : e.hp;
      v.lastHp = e.hp;
    }
    for (const [id, v] of this.views) if (v.seen < this.frame - 90) this.views.delete(id);
  }

  private idOf(v: EnemyView, e: EnemyState, anim: string, prefix = ''): string {
    const k = prefix + anim;
    let id = v.ids.get(k);
    if (!id) v.ids.set(k, (id = `${prefix}${e.boss ? 'boss' : 'enemy'}/${e.def}/${anim}`));
    return id;
  }
  private bossAnim(e: EnemyState, def: EnemyDef, v: EnemyView): string {
    if (v.enrage > 0) return 'enrage';
    switch (e.state) {
      case 'windup':
        return 'windup';
      case 'act': {
        const k = def.attacks[e.attack]?.k;
        return k === 'bite' || k === 'charge' || k === 'leap' ? 'attackA' : k === 'summon' || k === 'buff' || k === 'hazard' || k === 'blink' ? 'special' : 'attackB';
      }
      case 'move':
        return 'move';
      case 'stunned':
        return 'hurt';
      default:
        return v.hurt > 0 ? 'hurt' : 'idle';
    }
  }
  /** 지금 그릴 스프라이트·프레임(돌려쓰는 객체라 다음 부름 전까지만 유효) */
  sprite(e: EnemyState, t: number): { s: Sprite; i: number; v: EnemyView; def: EnemyDef } | null {
    const def = DB.enemies.get(e.def);
    if (!def) return null;
    const v = this.view(e.id);
    const out = this.picked;
    out.v = v;
    out.def = def;
    if (e.state === 'burrow') {
      const s = this.art.get('vfx/foe/mound');
      out.s = s;
      out.i = Math.floor(t * s.fps) % s.frames.length;
      return out;
    }
    let anim: string = e.boss ? this.bossAnim(e, def, v) : ENEMY_ANIM[e.state];
    if (!e.boss && v.hurt > 0 && (e.state === 'idle' || e.state === 'move' || e.state === 'recover')) anim = 'hurt';
    const id = e.state === 'frozen' ? this.idOf(v, e, anim, 'vfx/foe/ice/') : hasStatus(e, 'burn') ? this.idOf(v, e, anim, 'vfx/foe/char/') : this.idOf(v, e, anim);
    const s = this.art.get(id);
    const timed = e.state === 'spawn' || e.state === 'windup' || e.state === 'act';
    let i: number;
    if (e.state === 'frozen') i = 0;
    else if (timed && e.stateDur > 0) i = progressIndex(s, e.stateT / e.stateDur);
    else if (anim === 'hurt' || anim === 'enrage') i = progressIndex(s, anim === 'hurt' ? 1 - v.hurt / HURT_SEC : 1 - v.enrage / 1.2);
    else i = Math.floor((t + (e.id % 7) * 0.13) * s.fps) % s.frames.length;
    out.s = s;
    out.i = i;
    return out;
  }
  /** sprite가 돌려쓰는 객체(다음 부름 전까지만 유효. 프레임마다 적 수 × 3번 할당하지 않게) */
  private readonly picked = {} as { s: Sprite; i: number; v: EnemyView; def: EnemyDef };
  /** 프레임의 가장 위 불투명 줄(체력 막대·이름표 자리) */
  top(f: PixelBuf): number {
    let y = this.tops.get(f);
    if (y !== undefined) return y;
    y = 0;
    outer: for (let r = 0; r < f.h; r++) for (let c = 0; c < f.w; c++) if (f.data[(r * f.w + c) * 4 + 3] > 40) { y = r; break outer; }
    this.tops.set(f, y);
    return y;
  }

  /**
   * 큰 몸(보스, 또는 보이는 키가 minPx 넘는 적)이면 그 그림의 화면 자리와 프레임. 영웅이 묻히는지 볼 때 쓴다.
   * 찌그러짐·예고 부풀기는 빼고 크기 배율(e.radius/def.radius)만 본다.
   */
  bigBody(e: EnemyState, t: number, cam: RunCamera, minPx: number): { f: PixelBuf; left: number; top: number; scale: number; flip: boolean } | null {
    if (e.state === 'dead' || e.state === 'burrow' || e.state === 'spawn') return null;
    const p = this.sprite(e, t);
    if (!p) return null;
    const f = p.s.frames[p.i];
    if (!f || f.w === 0) return null;
    const scale = e.radius / Math.max(0.1, p.def.radius);
    if (!e.boss && (f.h - this.top(f)) * scale < minPx) return null;
    const flip = Math.cos(e.face) < 0;
    const ax = flip ? f.w - 1 - p.s.ax : p.s.ax;
    return { f, left: Math.round(cam.sx(e.x) - ax * scale), top: Math.round(cam.sy(e.y) - Math.round(e.z * PX_PER_STUD) - p.s.ay * scale), scale, flip };
  }
  /** 보이는 그림 꼭대기의 세계 y(스터드). 보스 막대 아래로 카메라를 맞출 때 */
  topWorldY(e: EnemyState, t: number): number | null {
    const p = this.sprite(e, t);
    if (!p) return null;
    const f = p.s.frames[p.i];
    if (!f || f.w === 0) return null;
    const scale = e.radius / Math.max(0.1, p.def.radius);
    return e.y - e.z - ((p.s.ay - this.top(f)) * scale) / PX_PER_STUD;
  }

  floor(g: Ctx, cam: RunCamera, e: EnemyState, t: number): void {
    const def = DB.enemies.get(e.def);
    if (!def || e.state === 'burrow') return;
    const x = cam.sx(e.x);
    const y = cam.sy(e.y);
    const rx = e.radius * PX_PER_STUD * 0.95;
    const sh = this.gfx.shadow(rx * (e.z > 0 ? Math.max(0.5, 1 - e.z * 0.12) : 1));
    g.drawImage(sh, x - (sh.width >> 1), y - (sh.height >> 1));
    if (e.elite.length > 0 && !e.boss) {
      const color = DB.eliteMods.get(e.elite[0])?.color ?? '#ffd34f';
      const ring = this.gfx.disc(rx + 4, color, 0.45, 1);
      g.globalAlpha = 0.5 + 0.25 * Math.sin(t * 5 + e.id);
      g.drawImage(ring, x - (ring.width >> 1), y - (ring.height >> 1));
      g.globalAlpha = 1;
    }
  }

  /** 지금 그릴 프레임과 화면 자리·배율(body와 같은 계산: 크기 배율·예고 부풀기·찌그러짐·떨림) */
  place(e: EnemyState, t: number, cam: RunCamera): EnemyPlace | null {
    const p = this.sprite(e, t);
    if (!p) return null;
    const { s, i, v, def } = p;
    const f = s.frames[i];
    if (!f || f.w === 0) return null;
    const out = this.placed;
    out.s = s;
    out.f = f;
    out.v = v;
    out.def = def;
    out.flip = Math.cos(e.face) < 0;
    out.x = cam.sx(e.x);
    out.y = cam.sy(e.y) - Math.round(e.z * PX_PER_STUD);
    out.base = e.radius / Math.max(0.1, def.radius);
    let sx = out.base;
    let sy = out.base;
    if (e.state === 'windup' && e.stateDur > 0) {
      // 예고: 부풀고 끝 무렵 떨린다
      const q = Math.min(1, e.stateT / e.stateDur);
      sx *= 1 + 0.12 * q;
      sy *= 1 + 0.07 * q;
    }
    if (v.squash > 0) {
      const k = Math.sin(v.squash * Math.PI) * 0.22 * Math.min(1, v.squash);
      sx *= 1 + k;
      sy *= 1 - k * 0.8;
    }
    out.sx = sx;
    out.sy = sy;
    out.ax = out.flip ? f.w - 1 - s.ax : s.ax;
    out.jitter = e.state === 'windup' && e.stateDur > 0 && e.stateT / e.stateDur > 0.75 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0;
    return out;
  }
  private readonly placed = {} as EnemyPlace;
  /**
   * 이 적이 그려진 불투명 몸통 모양을 (ox, oy)만큼 옮겨 g에 흰색으로 찍는다(가려진 사람의 투시 그림을 오려 낼 가림막).
   * 화면 상자 [left, top, right, bottom]를 돌려준다. 그리지 않는 적이면 null
   */
  coverRect(e: EnemyState, t: number, cam: RunCamera): readonly [number, number, number, number] | null {
    if (e.state === 'dead' || e.state === 'burrow') return null;
    const q = this.place(e, t, cam);
    if (!q) return null;
    const x = q.x + q.jitter;
    const left = Math.round(x - q.ax * q.sx);
    const top = Math.round(q.y - q.s.ay * q.sy);
    this.rect[0] = left;
    this.rect[1] = top;
    this.rect[2] = left + Math.max(1, Math.round(q.f.w * q.sx));
    this.rect[3] = top + Math.max(1, Math.round(q.f.h * q.sy));
    return this.rect;
  }
  private readonly rect: [number, number, number, number] = [0, 0, 0, 0];
  cover(g: Ctx, e: EnemyState, t: number, cam: RunCamera, ox: number, oy: number): void {
    const q = this.place(e, t, cam);
    if (!q) return;
    drawScaled(g, this.gfx.solid(q.f, q.flip), q.f.w, q.f.h, q.ax, q.s.ay, q.x + q.jitter + ox, q.y + oy, q.sx, q.sy);
  }

  body(g: Ctx, cam: RunCamera, e: EnemyState, t: number, flashScale: number): void {
    const p = this.place(e, t, cam);
    if (!p) return;
    const { s, f, def, flip, x, y, base, sx, sy, ax, jitter } = p;
    const img = this.gfx.canvas(f, flip);
    // 정예: 변형 색 테두리
    if (e.elite.length > 0 && !e.boss) {
      const color = DB.eliteMods.get(e.elite[Math.floor(t * 2) % e.elite.length])?.color ?? '#ffd34f';
      const sil = this.gfx.silhouette(f, color, flip);
      g.globalAlpha = 0.85;
      for (const [dx, dy] of OFFSETS) drawScaled(g, sil, f.w, f.h, ax, s.ay, x + dx + jitter, y + dy, sx, sy);
      g.globalAlpha = 1;
    }
    // 보스 예고: 몸 전체를 붉게 덧칠하면 회색 갑옷·뚜껑이 분홍으로 바래 보인다(아트 비평 6회차 B_T01).
    // 보스는 몸 색을 그대로 두고 붉은 1픽셀 테두리만 깜빡인다. 공격 자리는 바닥의 예고 도형이 알린다
    if (e.boss && e.state === 'windup' && e.stateDur > 0) {
      const q = Math.min(1, e.stateT / e.stateDur);
      const sil = this.gfx.silhouette(f, '#ff4a3a', flip);
      g.globalAlpha = (0.55 + 0.45 * q) * (Math.floor(t * 16) % 2 ? 1 : 0.55);
      for (const [dx, dy] of OFFSETS) drawScaled(g, sil, f.w, f.h, ax, s.ay, x + dx + jitter, y + dy, sx, sy);
      g.globalAlpha = 1;
    }
    drawScaled(g, img, f.w, f.h, ax, s.ay, x + jitter, y, sx, sy);
    if (!e.boss && e.state === 'windup' && e.stateDur > 0) {
      const q = e.stateT / e.stateDur;
      g.globalAlpha = (0.18 + 0.3 * q) * (Math.floor(t * 16) % 2 ? 1 : 0.6);
      drawScaled(g, this.gfx.silhouette(f, '#ff4a3a', flip), f.w, f.h, ax, s.ay, x + jitter, y, sx, sy);
      g.globalAlpha = 1;
    }
    if (hasStatus(e, 'chill') && e.state !== 'frozen') {
      g.globalAlpha = 0.32;
      drawScaled(g, this.gfx.silhouette(f, '#8fe4ff', flip), f.w, f.h, ax, s.ay, x, y, sx, sy);
      g.globalAlpha = 1;
    }
    if (e.flash > 0 && flashScale > 0) {
      g.globalAlpha = Math.min(1, e.flash * 6) * (0.4 + 0.6 * flashScale);
      drawScaled(g, this.gfx.silhouette(f, '#fff3e6', flip), f.w, f.h, ax, s.ay, x, y, sx, sy);
      g.globalAlpha = 1;
    }
    // 몸에 겹치는 상태
    const size = statusSize(def.radius * PX_PER_STUD * 2 * base);
    for (const st of e.statuses) {
      if (!OVERLAY.includes(st.id)) continue;
      const o = this.art.get(`vfx/foe/status/${st.id}/${size}`);
      const of = o.frames[Math.floor(t * o.fps) % o.frames.length];
      g.drawImage(this.gfx.canvas(of), x - o.ax, y - o.ay);
    }
    if (e.state === 'frozen') {
      const o = this.art.get(`vfx/foe/status/freeze/${size}`);
      const of = o.frames[Math.min(o.frames.length - 1, e.stateDur > 0 && e.stateT / e.stateDur > 0.8 ? 2 : 1)];
      g.drawImage(this.gfx.canvas(of), x - o.ax, y - o.ay);
    }
    if (e.state === 'stunned') {
      const o = this.art.get(`vfx/foe/status/stun/${size}`);
      const of = o.frames[Math.floor(t * o.fps) % o.frames.length];
      g.drawImage(this.gfx.canvas(of), x - o.ax, y - o.ay - Math.round((f.h - this.top(f)) * (sy - 1)));
    }
    if (e.shield > 0) {
      const R = Math.max(12, Math.round(e.radius * PX_PER_STUD * 1.4 / 4) * 4);
      const o = this.art.get(`vfx/shield/light/r${R}`);
      const of = o.frames[Math.floor(t * o.fps) % o.frames.length];
      g.globalAlpha = 0.8;
      g.drawImage(this.gfx.canvas(of), x - o.ax, y - Math.round(e.radius * PX_PER_STUD) - o.ay);
      g.globalAlpha = 1;
    }
  }

  /**
   * 몸 위의 글자와 막대: 체력 막대, 머리 위 표시, 정예 이름. ui가 있으면 HUD 상자(웨이브 판 등)와 겹치는 막대·이름은 그리지 않는다.
   * avoid(영웅 그림의 화면 상자 [왼, 위, 오른, 아래])와 겹치는 막대·이름은 영웅 머리 위로 올린다(영웅 얼굴을 가로지르지 않게)
   */
  over(g: Ctx, cam: RunCamera, e: EnemyState, t: number, nearHero: boolean, ui?: UiRects, avoid?: readonly [number, number, number, number]): void {
    if (e.state === 'burrow' || e.state === 'spawn') return;
    const p = this.sprite(e, t);
    if (!p) return;
    const { s, i, v, def } = p;
    const f = s.frames[i];
    const base = e.radius / Math.max(0.1, def.radius);
    const x = cam.sx(e.x);
    const y = cam.sy(e.y) - Math.round(e.z * PX_PER_STUD);
    const headY = y - Math.round((s.ay - this.top(f)) * base) - 3;
    let k = 0;
    for (const st of e.statuses) {
      if (!HEAD.includes(st.id) || k >= 2) continue;
      const o = this.art.get(`vfx/status/${st.id}`);
      const of = o.frames[Math.floor(t * o.fps) % o.frames.length];
      g.drawImage(this.gfx.canvas(of), x - o.ax + (k ? 9 : 0) - (e.statuses.length > 1 ? 4 : 0), headY - 10 - o.ay);
      k++;
    }
    if (hasStatus(e, 'root')) {
      const o = this.art.get('vfx/status/root');
      const of = o.frames[Math.floor(t * o.fps) % o.frames.length];
      g.drawImage(this.gfx.canvas(of), x - o.ax, y - 8 - o.ay + 14);
    }
    if (e.boss) return;
    const elite = e.elite.length > 0;
    const hurt = e.hp < e.maxHp;
    if (!hurt && !elite) return;
    const w = Math.max(14, Math.min(40, Math.round(e.radius * PX_PER_STUD * 2)));
    const bx = x - (w >> 1);
    let by = headY - 4;
    if (avoid && bx - 1 < avoid[2] && bx + w + 1 > avoid[0] && by - 1 < avoid[3] && by + 3 > avoid[1]) by = Math.min(by, avoid[1] - 4);
    if (ui && ui.hits(bx - 1, by - 1, w + 2, 4, 1)) return;
    g.fillStyle = 'rgba(20,8,14,0.85)';
    g.fillRect(bx - 1, by - 1, w + 2, 4);
    const pTrail = Math.max(0, Math.min(1, v.shownHp / e.maxHp));
    const pHp = Math.max(0, Math.min(1, e.hp / e.maxHp));
    g.fillStyle = '#f4e6d0';
    g.fillRect(bx, by, Math.round(w * pTrail), 2);
    g.fillStyle = elite ? '#ffb02e' : '#e5403a';
    g.fillRect(bx, by, Math.max(pHp > 0 ? 1 : 0, Math.round(w * pHp)), 2);
    if (elite && (v.age < 2.5 || nearHero || hurt)) {
      const name = this.eliteName(e, def);
      const color = DB.eliteMods.get(e.elite[0])?.color ?? '#ffd34f';
      const lab = this.text.label(name, 's', color);
      const lx = x - (lab.width >> 1);
      const ly = by - lab.height - 1;
      if (!ui || !ui.hits(lx, ly, lab.width, lab.height, 1)) g.drawImage(lab, lx, ly);
    }
  }
  private readonly names = new Map<string, string>();
  private eliteName(e: EnemyState, def: EnemyDef): string {
    const key = `${e.def}|${e.elite.join(',')}`;
    let n = this.names.get(key);
    if (!n) {
      const mods = e.elite.map((m) => DB.eliteMods.get(m)?.name).filter((m): m is string => !!m);
      n = [...mods, def.name].join(' ');
      this.names.set(key, n);
    }
    return n;
  }
  /** 보스 이름과 칭호 */
  static bossTitle(def: EnemyDef): string {
    const b = def as BossDef;
    return b.title ? `${b.title} ${def.name}` : def.name;
  }
}
function hasStatus(e: EnemyState, id: StatusId): boolean {
  for (let i = 0; i < e.statuses.length; i++) if (e.statuses[i].id === id) return true;
  return false;
}
const OFFSETS: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];
/** 적 한 마리를 그리는 자리(place가 돌려쓰는 객체라 다음 부름 전까지만 유효) */
export interface EnemyPlace {
  s: Sprite; f: PixelBuf; v: EnemyView; def: EnemyDef; flip: boolean;
  /** 발밑 화면 자리(높이 z 포함) */ x: number; y: number;
  /** 크기 배율과 부풀기·찌그러짐을 곱한 배율 */ base: number; sx: number; sy: number;
  ax: number; jitter: number;
}
