// 데드존, 가상 스틱, 조준 보정 계산(DOM 없음). 거리 스터드, 각도 라디안.
import { angleDiff, clamp, lerp } from '@/core/util';
import type { Vec } from '@/core/contracts';

export interface Stick { x: number; y: number; mag: number }

/** 원형 데드존. 안쪽은 0, 바깥쪽부터 1로 다시 펼친다. */
export function radialDeadzone(x: number, y: number, inner = 0.2, outer = 0.94): Stick {
  const len = Math.hypot(x, y);
  if (!(len > inner)) return { x: 0, y: 0, mag: 0 };
  const mag = clamp((len - inner) / (outer - inner), 0, 1);
  return { x: (x / len) * mag, y: (y / len) * mag, mag };
}

/** 아날로그 방아쇠를 이력을 둔 버튼으로 본다. */
export const triggerDown = (value: number, was: boolean): boolean => (was ? value > 0.25 : value > 0.4);

export function dirVector(up: boolean, down: boolean, left: boolean, right: boolean): Vec {
  const x = (right ? 1 : 0) - (left ? 1 : 0);
  const y = (down ? 1 : 0) - (up ? 1 : 0);
  return x !== 0 && y !== 0 ? { x: x * Math.SQRT1_2, y: y * Math.SQRT1_2 } : { x, y };
}

/** 여러 이동 입력 중 가장 크게 민 것을 쓰고 길이를 1로 막는다. */
export function strongest(list: readonly Vec[]): Vec {
  let best: Vec = { x: 0, y: 0 };
  let len = 0;
  for (const v of list) {
    const l = Math.hypot(v.x, v.y);
    if (l > len) {
      best = v;
      len = l;
    }
  }
  return len > 1 ? { x: best.x / len, y: best.y / len } : { x: best.x, y: best.y };
}

/** 떠 있는 스틱: 손가락이 반경을 벗어나면 바탕이 따라온다. */
export function followBase(baseX: number, baseY: number, x: number, y: number, radius: number): Vec {
  const dx = x - baseX;
  const dy = y - baseY;
  const len = Math.hypot(dx, dy);
  if (len <= radius) return { x: baseX, y: baseY };
  const k = (len - radius) / len;
  return { x: baseX + dx * k, y: baseY + dy * k };
}

/* ── 조준 보정 ── */

/** EnemyState를 그대로 넘길 수 있다. */
export interface AimTarget { id: number; x: number; y: number; radius?: number; hp?: number; state?: string }

export interface PickOptions {
  range: number;
  /** 허용하는 반각(라디안). Math.PI면 전 방향 */
  cone: number;
  /** 직전 표적. 조준이 떨리지 않도록 조금 우대한다 */
  sticky?: number | null;
}

const hittable = (t: AimTarget): boolean => !(t.hp !== undefined && t.hp <= 0) && t.state !== 'dead' && t.state !== 'burrow' && t.state !== 'spawn';

/** 방향과 거리를 함께 보아 표적을 고른다. angle이 null이면 거리만 본다. */
export function pickTarget<T extends AimTarget>(origin: Vec, angle: number | null, targets: readonly T[], o: PickOptions): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const t of targets) {
    if (!hittable(t)) continue;
    const dx = t.x - origin.x;
    const dy = t.y - origin.y;
    const r = t.radius ?? 0;
    const center = Math.hypot(dx, dy);
    const d = Math.max(0, center - r);
    if (d > o.range) continue;
    let score = d / o.range;
    if (angle !== null) {
      // 몸집만큼은 각도 차이를 봐준다.
      const slack = Math.atan2(r, Math.max(0.5, center));
      const off = Math.max(0, Math.abs(angleDiff(angle, Math.atan2(dy, dx))) - slack);
      if (off > o.cone) continue;
      score += (off / Math.max(0.01, o.cone)) * 0.9;
    }
    if (t.id === o.sticky) score -= 0.2;
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

export function bendAngle(from: number, to: number, strength: number): number {
  return from + angleDiff(from, to) * clamp(strength, 0, 1);
}

export interface AimRequest {
  origin: Vec;
  /** 오른쪽 스틱이나 끌기로 정한 방향. 없으면 null */
  manual: { angle: number; mag: number } | null;
  /** 이동 방향. 멈췄으면 null */
  move: number | null;
  lastAngle: number;
  attacking: boolean;
  targets: readonly AimTarget[];
  sticky: number | null;
  /** 보정 세기 0~1 */
  assist: number;
  /** 공격이 닿는 거리 기준. 자동 조준은 이보다 조금 먼 적까지 본다 */
  reach: number;
  device: 'pad' | 'touch';
}
export interface AimResult { x: number; y: number; angle: number; target: number | null }

const MIN_AIM = 3;
const MAX_AIM = 12;

/**
 * 방향을 직접 정하면 좁은 원뿔 안에서 살짝만 끌어당기고, 방향 없이 공격하면 바라보는 쪽의 적을 고른다.
 * 공격하지 않을 때는 이동 방향을 본다.
 */
export function resolveAim(q: AimRequest): AimResult {
  const at = (angle: number, dist: number, target: number | null): AimResult => ({
    x: q.origin.x + Math.cos(angle) * dist,
    y: q.origin.y + Math.sin(angle) * dist,
    angle,
    target,
  });
  const distTo = (t: AimTarget): number => Math.max(1, Math.hypot(t.x - q.origin.x, t.y - q.origin.y));
  const angleTo = (t: AimTarget): number => Math.atan2(t.y - q.origin.y, t.x - q.origin.x);

  if (q.manual) {
    const cone = q.device === 'pad' ? 0.3 : 0.38;
    const t = q.assist > 0 ? pickTarget(q.origin, q.manual.angle, q.targets, { range: Math.max(MAX_AIM, q.reach), cone, sticky: q.sticky }) : null;
    if (t) return at(bendAngle(q.manual.angle, angleTo(t), 0.7 * q.assist), distTo(t), t.id);
    return at(q.manual.angle, lerp(MIN_AIM, MAX_AIM, q.manual.mag), null);
  }
  const face = q.move ?? q.lastAngle;
  if (q.attacking && q.assist > 0) {
    // 패드는 앞쪽만, 터치는 먼저 앞을 보고 없으면 둘레 전체에서 가까운 적을 본다.
    const range = q.reach * 1.5;
    let t = pickTarget(q.origin, face, q.targets, { range, cone: q.device === 'pad' ? 1.3 : 1.05, sticky: q.sticky });
    if (!t && q.device === 'touch') t = pickTarget(q.origin, null, q.targets, { range, cone: Math.PI, sticky: q.sticky });
    if (t) return at(bendAngle(face, angleTo(t), q.device === 'touch' ? q.assist : 0.85 * q.assist), distTo(t), t.id);
  }
  return at(face, MIN_AIM + 1, null);
}
