// 세계 상태의 효과 물체: 투사체·장판·궤도·소환·덫·예고 도형. 적 예고는 과즙 빨강 빗금이 차오르고 점선 테두리, 아군 도형은 얇은 이중선이라 색을 못 봐도 무늬로 갈린다.
import type { ArenaObjectState, Element, OrbitState, ProjectileState, SummonState, TelegraphState, ZoneState } from '@/core/contracts';
import { ELEMENTS } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { dirOf, resolveVfx, telegraphPal, vfxId, vfxPal, type Art, type VfxPick } from '@/art';
import type { RunCamera } from '../camera';
import type { Lighting } from '../light';
import { cssOf, type Ctx, type Gfx } from './gfx';

/** 원소의 빛 색 */
export const ELEMENT_LIGHT: Readonly<Record<Element, string>> = { physical: '#bfe2ff', fire: '#ff8a3a', cold: '#8fe8ff', lightning: '#c9b2ff', poison: '#a8f060' };

/** 적 탄에 위험 고리를 다는 영웅과의 거리(스터드)와 고리가 다 짙어지기까지의 폭 */
export const DANGER_RING = 6;
const DANGER_FADE = 1.5;
/** 한 프레임에 다는 위험 고리 수의 상한. 넘으면 영웅에게 가까운 것부터 단다(영웅 둘레가 고리 무늬로 덮이지 않게) */
export const DANGER_RING_MAX = 32;
/** 적 탄의 외곽선(어두운 과즙 빨강: 밝은 씨앗·꽃잎 탄도 바닥에서 떨어져 보이고 아군 탄과 갈린다) */
const ENEMY_SHOT_RIM = '#9a1420';

interface ProjCache { dir: number; id: string; vfx: string; seen: number }

export class ShapeDrawer {
  private readonly proj = new Map<number, ProjCache>();
  private readonly zoneIds = new Map<string, string>();
  private readonly orbitIds = new Map<string, string>();
  private readonly hatch = new Map<string, CanvasPattern[]>();
  private frame = 0;
  constructor(private readonly art: Art, private readonly gfx: Gfx) {}

  clear(): void {
    this.proj.clear();
  }
  tick(): void {
    this.frame++;
    if (this.frame % 120 === 0) for (const [id, c] of this.proj) if (c.seen < this.frame - 60) this.proj.delete(id);
  }

  /* ── 투사체 ── */

  private projId(p: ProjectileState): string {
    const dir = dirOf(Math.atan2(p.vy, p.vx));
    let c = this.proj.get(p.id);
    if (!c || c.dir !== dir || c.vfx !== p.vfx) {
      const pick = resolveVfx(p.vfx || undefined, p.element, 'shot');
      c = { dir, id: vfxId(pick, { radius: Math.max(3, p.radius * PX_PER_STUD), angle: Math.atan2(p.vy, p.vx) }), vfx: p.vfx, seen: this.frame };
      this.proj.set(p.id, c);
    }
    c.seen = this.frame;
    return c.id;
  }
  /**
   * 이번 프레임의 위험 고리 거리 상한을 정한다(정렬 층 전에 한 번). DANGER_RING 안의 적 탄이 DANGER_RING_MAX를 넘으면
   * 가장 가까운 DANGER_RING_MAX개까지만 고리를 단다
   */
  rings(list: readonly ProjectileState[], hero: { x: number; y: number } | undefined): void {
    this.ringCut = DANGER_RING;
    if (!hero) return;
    const d = this.ringDist;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.team !== 'enemy') continue;
      const r = Math.hypot(p.x - hero.x, p.y - hero.y);
      if (r >= DANGER_RING) continue;
      if (n >= d.length) break;
      d[n++] = r;
    }
    if (n <= DANGER_RING_MAX) return;
    this.ringCut = kth(d, n, DANGER_RING_MAX - 1);
  }
  private ringCut = DANGER_RING;
  private readonly ringDist = new Float64Array(512);
  /**
   * 투사체. 적 탄은 모두 붉은 1픽셀 외곽선을 두르고, 영웅(hero, 스터드)에게서 DANGER_RING 안에 들어온 것만 붉은 위험 고리를 단다.
   * 모든 적 탄에 고리를 달면 탄막 장면에서 화면 한쪽이 붉은 동그라미 무늬로 덮인다(아트 비평 6회차).
   */
  projectile(g: Ctx, cam: RunCamera, p: ProjectileState, light: Lighting, hero?: { x: number; y: number }): void {
    if (!cam.visible(p.x, p.y, 24)) return;
    const s = this.art.get(this.projId(p));
    const f = s.frames[Math.floor(p.age * s.fps) % s.frames.length];
    const x = cam.sx(p.x);
    const y = cam.sy(p.y) - Math.round(p.z * PX_PER_STUD);
    if (p.team === 'enemy') {
      const dist = hero ? Math.hypot(p.x - hero.x, p.y - hero.y) : DANGER_RING;
      const near = DANGER_RING - dist;
      if (near > 0 && dist <= this.ringCut) {
        // 다가오는 탄: 고리가 거리 안으로 들어오며 짙어진다
        const r = Math.max(5, p.radius * PX_PER_STUD + 3);
        g.globalAlpha = 0.55 * Math.min(1, near / DANGER_FADE);
        g.drawImage(this.gfx.disc(r, '#ff3b30', 1, 1), x - Math.round(r), y - Math.round(r));
        g.globalAlpha = 1;
      }
      g.drawImage(this.gfx.rimmed(f, ENEMY_SHOT_RIM), x - s.ax - 1, y - s.ay - 1);
    } else g.drawImage(this.gfx.canvas(f), x - s.ax, y - s.ay);
    light.add(p.x, p.y - p.z, 14 + p.radius * 8, p.team === 'enemy' ? '#ff5a3a' : ELEMENT_LIGHT[p.element], 0.2, 0.6);
  }
  shadowOf(g: Ctx, cam: RunCamera, x: number, y: number, r: number): void {
    const sh = this.gfx.shadow(r);
    g.drawImage(sh, cam.sx(x) - (sh.width >> 1), cam.sy(y) - (sh.height >> 1));
  }

  /* ── 장판 ── */

  zone(g: Ctx, cam: RunCamera, z: ZoneState, t: number, light: Lighting): void {
    const R = z.radius * PX_PER_STUD;
    if (!cam.visible(z.x, z.y, R + 8)) return;
    const x = cam.sx(z.x);
    const y = cam.sy(z.y);
    if (z.delay > 0) {
      // 켜지기 전: 점선 원
      dashedCircle(g, x, y, R, z.team === 'enemy' ? '#ff6a4a' : cssOf(vfxPal(z.element)[6]), t, z.team === 'enemy');
      return;
    }
    const key = `${z.vfx}|${z.element}|${Math.round(R / 4)}`;
    let id = this.zoneIds.get(key);
    if (!id) {
      id = vfxId(resolveVfx(z.vfx || undefined, z.element, 'zone'), { radius: R });
      this.zoneIds.set(key, id);
    }
    const s = this.art.get(id);
    const f = s.frames[Math.floor(t * s.fps) % s.frames.length];
    const fadeIn = Math.min(1, z.age / 0.25);
    const fadeOut = Math.min(1, z.left / 0.35);
    g.globalAlpha = fadeIn * fadeOut;
    g.drawImage(this.gfx.canvas(f), x - s.ax, y - s.ay);
    if (z.team === 'enemy') {
      g.globalAlpha *= 0.8;
      dashedCircle(g, x, y, R - 0.5, '#ff5040', t, true);
    }
    g.globalAlpha = 1;
    light.add(z.x, z.y, R * 1.2, ELEMENT_LIGHT[z.element], z.element === 'fire' ? 0.22 : 0.1, 0.5);
  }

  /* ── 궤도·소환·덫 ── */

  orbit(g: Ctx, cam: RunCamera, o: OrbitState, t: number, light: Lighting): void {
    if (!cam.visible(o.x, o.y, 24)) return;
    const key = `${o.vfx}|${o.element}|${Math.round(o.size * 2)}`;
    let id = this.orbitIds.get(key);
    if (!id) {
      id = vfxId(resolveVfx(o.vfx || undefined, o.element, 'orbit'), { radius: Math.max(3, o.size * PX_PER_STUD), angle: 0 });
      this.orbitIds.set(key, id);
    }
    const s = this.art.get(id);
    const f = s.frames[Math.floor(t * s.fps) % s.frames.length];
    g.drawImage(this.gfx.canvas(f), cam.sx(o.x) - s.ax, cam.sy(o.y) - 6 - s.ay);
    light.add(o.x, o.y, 22, ELEMENT_LIGHT[o.element], 0.25, 0.5);
  }
  summon(g: Ctx, cam: RunCamera, s: SummonState): void {
    if (!cam.visible(s.x, s.y, 32)) return;
    const sp = this.art.get(`vfx/summon/${s.unit}/${s.anim}`);
    const i = sp.loop ? Math.floor(s.animT * sp.fps) % sp.frames.length : Math.min(sp.frames.length - 1, Math.floor(s.animT * sp.fps));
    const f = sp.frames[i];
    const flip = Math.cos(s.face) < 0;
    const x = cam.sx(s.x);
    const y = cam.sy(s.y);
    // 시들기 직전 깜빡인다
    g.globalAlpha = s.left < 1 && Math.floor(s.left * 10) % 2 === 0 ? 0.5 : 1;
    g.drawImage(this.gfx.canvas(f, flip), x - (flip ? f.w - 1 - sp.ax : sp.ax), y - sp.ay);
    g.globalAlpha = 1;
  }
  trap(g: Ctx, cam: RunCamera, o: ArenaObjectState, t: number): void {
    if (!cam.visible(o.x, o.y, 24)) return;
    const el = ELEMENTS[o.data] ?? 'physical';
    const pick: VfxPick = resolveVfx(undefined, el, 'trap');
    const s = this.art.get(vfxId(pick, { radius: 5 }));
    const f = s.frames[Math.floor(t * s.fps) % s.frames.length];
    const x = cam.sx(o.x);
    const y = cam.sy(o.y);
    const armed = o.phase >= 1;
    g.globalAlpha = armed ? 1 : Math.floor(t * 8) % 2 ? 0.45 : 0.8;
    g.drawImage(this.gfx.canvas(f), x - s.ax, y - s.ay);
    if (armed) {
      g.globalAlpha = 0.35;
      thinDouble(g, x, y, o.radius * PX_PER_STUD, cssOf(vfxPal(el)[5]));
    }
    g.globalAlpha = 1;
  }

  /* ── 예고 도형 ── */

  private hatchOf(g: Ctx, pal: string, t: number): CanvasPattern | null {
    let list = this.hatch.get(pal);
    if (!list) {
      const s = this.art.get(`vfx/hatch/${pal}`);
      list = [];
      for (const f of s.frames) {
        const p = g.createPattern(this.gfx.canvas(f), 'repeat');
        if (p) list.push(p);
      }
      this.hatch.set(pal, list);
    }
    return list.length ? list[Math.floor(t * 8) % list.length] : null;
  }
  telegraph(g: Ctx, cam: RunCamera, tg: TelegraphState, t: number): void {
    const reach = (tg.shape === 'line' ? tg.length : tg.radius) * PX_PER_STUD;
    if (!cam.visible(tg.x, tg.y, reach + 8)) return;
    const p = tg.dur > 0 ? Math.max(0, Math.min(1, tg.t / tg.dur)) : 1;
    const x = cam.sx(tg.x);
    const y = cam.sy(tg.y);
    const ramp = vfxPal(telegraphPal(tg.team, tg.element));
    const enemy = tg.team === 'enemy';
    const end = p > 0.88 && Math.floor(t * 20) % 2 === 0;
    g.save();
    g.translate(x, y);
    // 전체 자리(옅게)
    shapePath(g, tg, 1);
    g.fillStyle = cssOf(ramp[2], enemy ? 0.22 : 0.12);
    g.fill('evenodd');
    if (enemy) {
      const pat = this.hatchOf(g, telegraphPal(tg.team, tg.element), t);
      if (pat) {
        pat.setTransform(new DOMMatrix([1, 0, 0, 1, -x - cam.originX, -y - cam.originY]));
        g.fillStyle = pat;
        g.globalAlpha = 0.5;
        g.fill('evenodd');
        g.globalAlpha = 1;
      }
    }
    // 차오르는 몫
    shapePath(g, tg, p);
    g.fillStyle = end ? cssOf(ramp[7], 0.4) : cssOf(ramp[enemy ? 4 : 5], enemy ? 0.42 : 0.2);
    g.fill('evenodd');
    // 테두리
    shapePath(g, tg, 1);
    if (enemy) {
      g.setLineDash([4, 3]);
      g.lineDashOffset = -t * 12;
      g.lineWidth = 1;
      g.strokeStyle = end ? '#ffffff' : cssOf(ramp[6]);
      g.stroke();
      g.setLineDash([]);
    } else {
      g.lineWidth = 1;
      g.strokeStyle = cssOf(ramp[6], 0.9);
      g.stroke();
      // 이중선: 안쪽으로 한 겹 더
      g.save();
      g.scale(0.92, 0.92);
      shapePath(g, tg, 1);
      g.lineWidth = 1 / 0.92;
      g.stroke();
      g.restore();
    }
    g.restore();
  }
}

/** a[0..n)에서 k번째(0부터)로 작은 값. a의 순서를 바꾼다(빠른 선택) */
function kth(a: Float64Array, n: number, k: number): number {
  let lo = 0, hi = n - 1;
  while (lo < hi) {
    const pivot = a[(lo + hi) >> 1];
    let i = lo, j = hi;
    while (i <= j) {
      while (a[i] < pivot) i++;
      while (a[j] > pivot) j--;
      if (i <= j) {
        const t = a[i]; a[i] = a[j]; a[j] = t;
        i++; j--;
      }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return a[k];
  }
  return a[k];
}
/** 예고 도형의 경로(가운데 원점, 진행률 p만큼) */
function shapePath(g: Ctx, tg: TelegraphState, p: number): void {
  const R = tg.radius * PX_PER_STUD;
  g.beginPath();
  switch (tg.shape) {
    case 'circle':
      g.arc(0, 0, Math.max(0.5, R * p), 0, Math.PI * 2);
      break;
    case 'ring': {
      const r0 = tg.inner * PX_PER_STUD;
      const r1 = r0 + (R - r0) * p;
      g.arc(0, 0, Math.max(0.5, r1), 0, Math.PI * 2);
      g.moveTo(r0, 0);
      g.arc(0, 0, Math.max(0.5, r0), 0, Math.PI * 2, true);
      break;
    }
    case 'arc': {
      const half = ((tg.arcDeg || 360) * Math.PI) / 360;
      g.moveTo(0, 0);
      g.arc(0, 0, Math.max(0.5, R * p), tg.angle - half, tg.angle + half);
      g.closePath();
      break;
    }
    case 'line': {
      const L = tg.length * PX_PER_STUD * p;
      const w = (tg.width * PX_PER_STUD) / 2;
      const c = Math.cos(tg.angle);
      const s = Math.sin(tg.angle);
      g.moveTo(-s * w, c * w);
      g.lineTo(c * L - s * w, s * L + c * w);
      g.lineTo(c * L + s * w, s * L - c * w);
      g.lineTo(s * w, -c * w);
      g.closePath();
      break;
    }
  }
}
export function dashedCircle(g: Ctx, x: number, y: number, r: number, color: string, t: number, enemy: boolean): void {
  g.beginPath();
  g.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  g.setLineDash(enemy ? [4, 3] : [2, 2]);
  g.lineDashOffset = -t * 10;
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.stroke();
  g.setLineDash([]);
}
export function thinDouble(g: Ctx, x: number, y: number, r: number, color: string): void {
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.beginPath();
  g.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(x, y, Math.max(1, r - 2), 0, Math.PI * 2);
  g.stroke();
}
