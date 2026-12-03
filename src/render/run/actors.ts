// 영웅·동료 그리기: 동작 프레임(무기·방패를 든 합성본), heroAnchors로 붙이는 무기 잔상과 빛, 구르기 잔상, 무적 깜빡임, 피격 번쩍임, 보호막·상태·쓰러짐.
import type { ActorBuild, ActorState, Element, ItemBase, PixelBuf, Sprite, StatusId } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { ACTIONS, basesOf, WEAPON_CLASS_DEFS } from '@/data';
import { heroAnchors, weaponTurn, whirlVfx, type Art, type Dir, type HeroGear, type PoseOpts, type PreloadItem } from '@/art';
import type { RunCamera } from '../camera';
import type { PixelText } from '../text';
import { progressIndex, type Ctx, type Gfx, type Surface } from './gfx';

/** 원소별 잔상 색 */
export const TRAIL_COLOR: Readonly<Record<Element, string>> = { physical: '#9fd4ff', fire: '#ffb04a', cold: '#8ff0ff', lightning: '#d4c2ff', poison: '#b6ef5a' };
const TRAIL_LEN = 6;
const GHOST_LEN = 5;
/** 머리 위에 띄우는 제어 상태 */
const HEAD_STATUS: readonly StatusId[] = ['stun', 'freeze', 'root', 'fear', 'mark', 'weak'];
/** 윤곽 1픽셀의 네 방향 */
const RIM: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

interface Ghost { on: boolean; x: number; y: number; img: Surface | null; ax: number; ay: number; age: number }
interface ActorView {
  id: number; seen: number;
  weapon: Ghost[]; wi: number; body: Ghost[]; bi: number; ghostT: number; lastAngle: number;
  element: Element;
}
const ghosts = (n: number): Ghost[] => Array.from({ length: n }, () => ({ on: false, x: 0, y: 0, img: null, ax: 0, ay: 0, age: 0 }));

/** 빌드에 붙은 그림 정보(meta가 채운다. 계약의 ActorBuild 밖의 선택 필드) */
type BuildArt = ActorBuild & { shieldArt?: ItemBase['art']; weapon: { unique?: string } };
const GEARS = new WeakMap<ActorBuild, HeroGear>();
/** 든 무기·방패의 그림. 빌드가 방패 그림을 주면 그것을, 방패가 있다는 것만 알면 레벨에 맞는 방패 베이스를 쓴다 */
export function actorGear(b: ActorBuild): HeroGear {
  let g = GEARS.get(b);
  if (g) return g;
  const extra = b as BuildArt;
  let shield: ItemBase['art'] | undefined = b.shield ? extra.shieldArt : undefined;
  if (b.shield && !shield) {
    const list = basesOf('shield').filter((s) => s.qlvl <= Math.max(1, b.level));
    const pick = list.length ? list.reduce((m, s) => (s.qlvl > m.qlvl ? s : m)) : basesOf('shield')[0];
    shield = pick?.art;
  }
  g = { weapon: { ...b.weapon.art, unique: extra.weapon.unique }, shield };
  GEARS.set(b, g);
  return g;
}
/** 한 사람의 든 모습 전부와 휘두름 그림. 앱의 불러오기와 장면의 미리 만들기가 같은 열쇠를 쓰게 한다 */
export function actorWarmList(art: Art, look: ActorState['look'], b: ActorBuild): PreloadItem[] {
  const g = actorGear(b);
  const cls = b.weapon.weaponClass;
  // 휠윈드는 그릴 때 ACTIONS의 반경을 쓴다(art.sets.swings는 첫 휘두름 사거리로 만들어 열쇠가 다르다)
  const whirl = ACTIONS.whirl.byClass[cls].radius;
  return [...art.sets.hero(look, { weapon: { weaponClass: cls, art: g.weapon ?? b.weapon.art }, unique: g.weapon?.unique, shieldArt: g.shield }), ...art.sets.swings(cls), whirlVfx(cls, 'physical', whirl, 'b'), whirlVfx(cls, 'physical', whirl, 't')];
}

/** 화면의 방향: 옆이 넓고 위·아래가 좁다 */
export function dirOfFace(face: number): { dir: Dir; flip: boolean } {
  const c = Math.cos(face);
  const s = Math.sin(face);
  if (Math.abs(c) >= 0.6) return { dir: 'side', flip: c < 0 };
  return { dir: s > 0 ? 'down' : 'up', flip: false };
}

export class ActorDrawer {
  private readonly views = new Map<number, ActorView>();
  private frame = 0;
  constructor(private readonly art: Art, private readonly gfx: Gfx, private readonly text: PixelText) {}

  clear(): void {
    this.views.clear();
  }
  private view(id: number): ActorView {
    let v = this.views.get(id);
    if (!v) this.views.set(id, (v = { id, seen: 0, weapon: ghosts(TRAIL_LEN), wi: 0, body: ghosts(GHOST_LEN), bi: 0, ghostT: 0, lastAngle: 99, element: 'physical' }));
    v.seen = this.frame;
    return v;
  }
  /** 휘두름의 원소(잔상 색) */
  noteSwing(actor: number, element: Element): void {
    this.view(actor).element = element;
  }
  gear(b: ActorBuild): HeroGear {
    return actorGear(b);
  }
  private opts(a: ActorState): PoseOpts {
    const hands = WEAPON_CLASS_DEFS[a.build.weapon.weaponClass].hands;
    return { pose: a.anim === 'attack' || a.anim === 'heavy' ? a.pose : undefined, hands, shield: a.build.shield };
  }
  /** 이 사람의 든 모습 전부를 미리 만들 목록(장면이 프레임마다 조금씩 만든다) */
  warmList(a: ActorState): PreloadItem[] {
    return actorWarmList(this.art, a.look, a.build);
  }
  /** 지금 그릴 스프라이트와 프레임 */
  pick(a: ActorState): { s: Sprite; i: number; dir: Dir; flip: boolean; o: PoseOpts } {
    const { dir, flip } = dirOfFace(a.face);
    const o = this.opts(a);
    const s = this.art.armed(a.look, a.anim, dir, this.gear(a.build), o);
    const timed = a.anim === 'attack' || a.anim === 'heavy' || a.anim === 'evade' || a.anim === 'cast' || a.anim === 'hurt' || a.anim === 'down';
    const i = timed && a.animDur > 0 ? progressIndex(s, a.animT / a.animDur) : s.loop ? Math.floor(a.animT * s.fps) % s.frames.length : Math.min(s.frames.length - 1, Math.floor(a.animT * s.fps));
    return { s, i, dir, flip, o };
  }

  /** 잔상을 쌓고 나이를 먹인다 */
  update(list: readonly ActorState[], dt: number): void {
    this.frame++;
    for (const a of list) {
      const v = this.view(a.id);
      for (const gh of v.weapon) if (gh.on && (gh.age += dt) > 0.12) gh.on = false;
      for (const gh of v.body) if (gh.on && (gh.age += dt) > 0.22) gh.on = false;
      if (a.dead) continue;
      const { s, i, dir, flip, o } = this.pick(a);
      if (a.anim === 'attack' || a.anim === 'heavy' || a.anim === 'whirl') {
        const h = heroAnchors(a.anim, dir, i, o);
        const angle = flip ? Math.PI - h.angle : h.angle;
        // 날이 충분히 돌았을 때만 자국을 남긴다(같은 자리에 겹쳐 하얗게 뭉개지지 않게)
        if (!h.hide && Math.abs(Math.atan2(Math.sin(angle - v.lastAngle), Math.cos(angle - v.lastAngle))) > 0.3) {
          v.lastAngle = angle;
          const tw = weaponTurn(this.gear(a.build).weapon ?? { ...a.build.weapon.art }, angle, flip);
          const gh = v.weapon[v.wi];
          v.wi = (v.wi + 1) % v.weapon.length;
          gh.on = true;
          gh.age = 0;
          gh.x = a.x * PX_PER_STUD + (flip ? -h.x : h.x);
          gh.y = a.y * PX_PER_STUD + h.y;
          gh.img = this.gfx.silhouette(tw.raw, TRAIL_COLOR[v.element]);
          gh.ax = tw.ax;
          gh.ay = tw.ay;
        }
      } else v.lastAngle = 99;
      if (a.anim === 'evade' || a.invuln > 0.25) {
        v.ghostT -= dt;
        if (v.ghostT <= 0) {
          v.ghostT = 0.035;
          const f = s.frames[i];
          const gh = v.body[v.bi];
          v.bi = (v.bi + 1) % v.body.length;
          gh.on = true;
          gh.age = 0;
          gh.x = a.x * PX_PER_STUD;
          gh.y = a.y * PX_PER_STUD;
          gh.img = this.gfx.silhouette(f, a.kind === 'hero' ? '#7fc8ff' : '#b8c2d6', flip);
          gh.ax = flip ? f.w - 1 - s.ax : s.ax;
          gh.ay = s.ay;
        }
      }
    }
    for (const [id, v] of this.views) if (v.seen < this.frame - 120) this.views.delete(id);
  }

  /** 바닥: 그림자와 발밑 고리(영웅은 조준 쪽 눈금) */
  floor(g: Ctx, cam: RunCamera, a: ActorState, hero: boolean): void {
    const x = cam.sx(a.x);
    const y = cam.sy(a.y);
    const sh = this.gfx.shadow(7);
    g.drawImage(sh, x - (sh.width >> 1), y - (sh.height >> 1));
    if (a.dead || a.downLeft > 0) return;
    const ring = this.gfx.disc(9, hero ? '#6fc0ff' : '#c9b8a0', 0.45, 1);
    g.globalAlpha = hero ? 0.55 : 0.32;
    g.drawImage(ring, x - (ring.width >> 1), y - (ring.height >> 1));
    if (hero) {
      const tip = this.gfx.disc(1.5, '#d8f0ff', 1);
      g.drawImage(tip, Math.round(x + Math.cos(a.face) * 11) - 1, Math.round(y + Math.sin(a.face) * 5) - 1);
    }
    g.globalAlpha = 1;
  }

  /** 몸(정렬된 층) */
  body(g: Ctx, cam: RunCamera, a: ActorState, t: number, flashScale: number): void {
    const v = this.view(a.id);
    // 무기 잔상(몸 뒤)
    for (const gh of v.weapon) {
      if (!gh.on || !gh.img || gh.age < 0.02) continue;
      g.globalAlpha = 0.42 * (1 - gh.age / 0.12);
      g.drawImage(gh.img, gh.x - cam.originX - gh.ax, gh.y - cam.originY - gh.ay);
    }
    // 구르기 잔상
    for (const gh of v.body) {
      if (!gh.on || !gh.img) continue;
      g.globalAlpha = 0.45 * (1 - gh.age / 0.22);
      g.drawImage(gh.img, gh.x - cam.originX - gh.ax, gh.y - cam.originY - gh.ay);
    }
    g.globalAlpha = 1;
    const { s, i, flip } = this.pick(a);
    const f = s.frames[i];
    if (!f || f.w === 0) return;
    const x = cam.sx(a.x);
    const y = cam.sy(a.y);
    const ax = flip ? f.w - 1 - s.ax : s.ax;
    // 휠윈드: 도는 궤적의 뒤쪽 반을 몸 뒤에, 앞쪽 반을 몸 앞에
    if (a.whirling) this.whirl(g, a, v, x, y, t, 'b');
    // 무적: 깜빡임(구르기 중에는 잔상이 대신 알린다)
    const blink = a.invuln > 0 && a.anim !== 'evade' && Math.floor(t * 18) % 2 === 0;
    g.globalAlpha = blink ? 0.45 : 1;
    g.drawImage(this.gfx.canvas(f, flip), x - ax, y - s.ay);
    g.globalAlpha = 1;
    if (a.flash > 0 && flashScale > 0) {
      g.globalAlpha = Math.min(1, a.flash * 5) * (0.35 + 0.65 * flashScale);
      g.drawImage(this.gfx.silhouette(f, '#fff4ea', flip), x - ax, y - s.ay);
      g.globalAlpha = 1;
    }
    if (a.whirling) this.whirl(g, a, v, x, y, t, 't');
  }
  /** 지금 그리는 몸 프레임과 그 화면 왼쪽 위(가림 판정·투시 그림) */
  frameAt(cam: RunCamera, a: ActorState): { f: PixelBuf; flip: boolean; left: number; top: number } | null {
    const { s, i, flip } = this.pick(a);
    const f = s.frames[i];
    if (!f || f.w === 0) return null;
    const out = this.at;
    out.f = f;
    out.flip = flip;
    out.left = cam.sx(a.x) - (flip ? f.w - 1 - s.ax : s.ax);
    out.top = cam.sy(a.y) - s.ay;
    return out;
  }
  private readonly at = { f: null as unknown as PixelBuf, flip: false, left: 0, top: 0 };
  /**
   * 큰 적(보스) 그림과 겹쳤을 때: 1픽셀 밝은 윤곽을 두르고 몸을 그 위에 한 번 더 그린다.
   * 정렬 층이 끝난 뒤 부른다. 보스 뒤에 서도 보스 그림 안에 묻히지 않고, 앞에 서도 붉은 몸·피격 효과와 섞이지 않는다.
   */
  outlined(g: Ctx, cam: RunCamera, a: ActorState, t: number, flashScale: number, color: string): void {
    const { s, i, flip } = this.pick(a);
    const f = s.frames[i];
    if (!f || f.w === 0) return;
    const x = cam.sx(a.x) - (flip ? f.w - 1 - s.ax : s.ax);
    const y = cam.sy(a.y) - s.ay;
    const sil = this.gfx.silhouette(f, color, flip);
    for (const [dx, dy] of RIM) g.drawImage(sil, x + dx, y + dy);
    const blink = a.invuln > 0 && a.anim !== 'evade' && Math.floor(t * 18) % 2 === 0;
    g.globalAlpha = blink ? 0.6 : 1;
    g.drawImage(this.gfx.canvas(f, flip), x, y);
    g.globalAlpha = 1;
    if (a.flash > 0 && flashScale > 0) {
      g.globalAlpha = Math.min(1, a.flash * 5) * (0.35 + 0.65 * flashScale);
      g.drawImage(this.gfx.silhouette(f, '#fff4ea', flip), x, y);
      g.globalAlpha = 1;
    }
  }
  private whirl(g: Ctx, a: ActorState, v: ActorView, x: number, y: number, t: number, half: 'b' | 't'): void {
    const cls = a.build.weapon.weaponClass;
    const id = whirlVfx(cls, v.element, ACTIONS.whirl.byClass[cls].radius, half);
    if (!this.art.has(id)) return;
    const s = this.art.get(id);
    const f = s.frames[Math.floor(t * s.fps) % s.frames.length];
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.85;
    g.drawImage(this.gfx.canvas(f), x - s.ax, y - 8 - s.ay);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  /** 몸 위: 보호막, 머리 위 상태, 부활 진행, 이름 */
  /** 이번 프레임에 그린 동료 이름 상자(x0, y0, x1, y1 잇달아). 붙어 선 동료 이름이 같은 자리로 올라가 겹치지 않게 위로 쌓는다 */
  private readonly names: number[] = [];
  /** 프레임마다 동료 이름을 그리기 전에 부른다 */
  beginNames(): void {
    this.names.length = 0;
  }
  over(g: Ctx, cam: RunCamera, a: ActorState, t: number, hero: boolean, avoid?: readonly [number, number, number, number]): void {
    const x = cam.sx(a.x);
    const y = cam.sy(a.y);
    if (a.shieldHp > 0) {
      const sh = this.art.get('vfx/shield/physical/r16');
      const fr = sh.frames[Math.floor(t * sh.fps) % sh.frames.length];
      g.globalAlpha = 0.85;
      g.drawImage(this.gfx.canvas(fr), x - sh.ax, y - 12 - sh.ay);
      g.globalAlpha = 1;
    }
    let shown = 0;
    for (const st of a.statuses) {
      if (!HEAD_STATUS.includes(st.id) || shown >= 2) continue;
      const s = this.art.get(`vfx/status/${st.id}`);
      const fr = s.frames[Math.floor(t * s.fps) % s.frames.length];
      g.drawImage(this.gfx.canvas(fr), x - s.ax + shown * 10 - (shown ? 5 : 0), y - 36 - s.ay);
      shown++;
    }
    if (a.downLeft > 0 && !a.dead) {
      // 쓰러짐: 남은 시간 고리와 일으키는 진행
      const r = 10;
      g.strokeStyle = 'rgba(30,10,20,0.8)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(x, y - 26, r, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = '#8fe06a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y - 26, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, a.reviveProgress)));
      g.stroke();
      if (Math.floor(t * 3) % 2 === 0) {
        const lab = this.text.label('도와주세요', 's', '#ffd2c8');
        g.drawImage(lab, x - (lab.width >> 1), y - 46);
      }
    }
    if (!hero && !a.dead) {
      const lab = this.text.label(a.name, 's', '#d9e6f2');
      const lx = x - (lab.width >> 1);
      let ly = y - 42;
      // 영웅과 붙어 선 동료의 이름이 영웅 머리·얼굴을 가로지르지 않게 영웅 그림 위로 올린다(적 체력 막대와 같은 규칙)
      if (avoid && lx < avoid[2] && lx + lab.width > avoid[0] && ly < avoid[3] && ly + lab.height > avoid[1]) ly = Math.min(ly, avoid[1] - lab.height - 1);
      // 먼저 그린 동료 이름과 겹치면 그 위로 올린다(둘이 영웅 머리 위 같은 자리로 올라가면 글자가 포개졌다)
      const nm = this.names;
      for (let moved = true, guard = 0; moved && guard < 4; guard++) {
        moved = false;
        for (let i = 0; i < nm.length; i += 4) {
          if (lx < nm[i + 2] && lx + lab.width > nm[i] && ly < nm[i + 3] && ly + lab.height > nm[i + 1]) {
            ly = nm[i + 1] - lab.height - 1;
            moved = true;
          }
        }
      }
      nm.push(lx, ly, lx + lab.width, ly + lab.height);
      g.globalAlpha = 0.85;
      g.drawImage(lab, lx, ly);
      g.globalAlpha = 1;
    }
  }
}
