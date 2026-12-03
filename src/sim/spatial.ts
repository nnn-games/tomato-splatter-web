// 공간 질의: 적 격자, 원·호·선·고리·밀집·가까운 적·표식 질의, 액터 질의, 벽. 결과는 부르는 쪽 버퍼에 담아 할당하지 않는다.
// 거리는 모두 중심 거리 − 적 반지름 ≤ 범위로 잰다. 적 질의는 맞을 수 있는 적(hittable)만 돌려준다.
import type { Vec } from '@/core/contracts';
import { angleDiff, clamp } from '@/core/util';
import type { SimActor, SimEnemy, SimWorld } from './internal';
import { hittable, isUp } from './internal';

const CELL = 8;
/** 격자를 만든 뒤 밀치기·전진으로 옮겨진 만큼의 여유 */
const DRIFT = 1.5;
const TAU = Math.PI * 2;

export interface SpatialGrid { half: number; dim: number; head: Int32Array; next: Int32Array; items: SimEnemy[]; count: number; maxRadius: number }

export function createGrid(halfSize: number): SpatialGrid {
  // 벽 밖에서 걸어 들어오는 적도 담도록 한 칸씩 넓힌다
  const half = halfSize + CELL;
  const dim = Math.ceil((half * 2) / CELL);
  return { half, dim, head: new Int32Array(dim * dim).fill(-1), next: new Int32Array(128), items: [], count: 0, maxRadius: 1 };
}

const cellOf = (g: SpatialGrid, v: number): number => {
  const c = Math.floor((v + g.half) / CELL);
  return c < 0 ? 0 : c >= g.dim ? g.dim - 1 : c;
};

/** 한 단계에 두 번(액터 앞, 적 이동 뒤) world가 부른다. 그 사이 나온 적은 다음 갱신부터 질의에 든다 */
export function rebuildGrid(w: SimWorld): void {
  const g = w._grid;
  g.head.fill(-1);
  g.maxRadius = 1;
  const list = w.enemies;
  let n = 0;
  for (let i = 0; i < list.length; i++) if (list[i].hp > 0 && !list[i].gone) g.items[n++] = list[i];
  g.count = n;
  g.items.length = n;
  if (g.next.length < n) g.next = new Int32Array(n * 2);
  // 뒤에서부터 넣어 한 칸 안의 순서가 적 목록 순서와 같게 한다
  for (let i = n - 1; i >= 0; i--) {
    const e = g.items[i];
    if (e.radius > g.maxRadius) g.maxRadius = e.radius;
    const c = cellOf(g, e.y) * g.dim + cellOf(g, e.x);
    g.next[i] = g.head[c];
    g.head[c] = i;
  }
}

/* ───────────────────────── 버퍼 ───────────────────────── */

const STACK: SimEnemy[][] = [];
/** 결과 버퍼를 빌린다. 처치 → 폭발처럼 질의가 겹쳐도 안전하다. 다 쓰면 giveBuf로 돌려준다 */
export const takeBuf = (): SimEnemy[] => STACK.pop() ?? [];
export function giveBuf(buf: SimEnemy[]): void {
  buf.length = 0;
  if (STACK.length < 32) STACK.push(buf);
}

/* ───────────────────────── 적 질의 ───────────────────────── */

function collect(w: SimWorld, x: number, y: number, reach: number, out: SimEnemy[]): void {
  const g = w._grid;
  const r = reach + g.maxRadius + DRIFT;
  const x0 = cellOf(g, x - r), x1 = cellOf(g, x + r), y0 = cellOf(g, y - r), y1 = cellOf(g, y + r);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) for (let i = g.head[cy * g.dim + cx]; i >= 0; i = g.next[i]) out.push(g.items[i]);
}

/** 원. 결과 수를 돌려준다(out은 비우고 채운다) */
export function enemiesInCircle(w: SimWorld, x: number, y: number, radius: number, out: SimEnemy[]): number {
  out.length = 0;
  collect(w, x, y, radius, out);
  let n = 0;
  for (let i = 0; i < out.length; i++) {
    const e = out[i];
    const dx = e.x - x, dy = e.y - y, r = radius + e.radius;
    if (dx * dx + dy * dy <= r * r && hittable(e)) out[n++] = e;
  }
  out.length = n;
  return n;
}
/** 호. angle 가운데 방향, arc 전체 각(라디안). 몸이 걸치면 맞는다. 한 바퀴면 원과 같다 */
export function enemiesInArc(w: SimWorld, x: number, y: number, angle: number, arc: number, range: number, out: SimEnemy[]): number {
  const all = enemiesInCircle(w, x, y, range, out);
  if (arc >= TAU - 1e-6) return all;
  const half = arc / 2;
  let n = 0;
  for (let i = 0; i < all; i++) {
    const e = out[i];
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy);
    // 몸이 시전자와 겹치면 방향을 따지지 않는다
    if (d <= e.radius || Math.abs(angleDiff(angle, Math.atan2(dy, dx))) <= half + Math.asin(Math.min(1, e.radius / d))) out[n++] = e;
  }
  out.length = n;
  return n;
}
/** 앞으로 뻗는 선(width는 전체 폭) */
export function enemiesInLine(w: SimWorld, x: number, y: number, angle: number, length: number, width: number, out: SimEnemy[]): number {
  return enemiesOnSegment(w, x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length, width / 2, out);
}
/** 선분 둘레(반너비). 돌진 경로와 빠른 투사체에 쓴다 */
export function enemiesOnSegment(w: SimWorld, x0: number, y0: number, x1: number, y1: number, halfWidth: number, out: SimEnemy[]): number {
  out.length = 0;
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
  collect(w, (x0 + x1) / 2, (y0 + y1) / 2, Math.sqrt(len2) / 2 + halfWidth, out);
  let n = 0;
  for (let i = 0; i < out.length; i++) {
    const e = out[i];
    const px = e.x - x0, py = e.y - y0;
    const t = len2 > 0 ? clamp((px * dx + py * dy) / len2, 0, 1) : 0;
    const qx = px - dx * t, qy = py - dy * t, r = halfWidth + e.radius;
    if (qx * qx + qy * qy <= r * r && hittable(e)) out[n++] = e;
  }
  out.length = n;
  return n;
}
/** 고리(inner 밖, outer 안) */
export function enemiesInRing(w: SimWorld, x: number, y: number, inner: number, outer: number, out: SimEnemy[]): number {
  const all = enemiesInCircle(w, x, y, outer, out);
  let n = 0;
  for (let i = 0; i < all; i++) if (Math.hypot(out[i].x - x, out[i].y - y) + out[i].radius >= inner) out[n++] = out[i];
  out.length = n;
  return n;
}
/** 가까운 순서(같으면 먼저 나온 적)로 정렬하고 max까지 자른다. 삽입 정렬이라 할당이 없다 */
export function sortNearest(out: SimEnemy[], x: number, y: number, max = Infinity): number {
  for (let i = 1; i < out.length; i++) {
    const e = out[i];
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    let j = i - 1;
    while (j >= 0) {
      const p = out[j];
      const pd = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (pd < d || (pd === d && p.id < e.id)) break;
      out[j + 1] = p;
      j--;
    }
    out[j + 1] = e;
  }
  if (out.length > max) out.length = Math.max(0, Math.floor(max));
  return out.length;
}
/** 몸 가장자리까지 range 안에서 가장 가까운 적. exclude에 든 id는 뺀다 */
export function nearestEnemy(w: SimWorld, x: number, y: number, range = Infinity, exclude: readonly number[] | null = null): SimEnemy | null {
  const g = w._grid;
  let best: SimEnemy | null = null;
  let bestD = range;
  for (let i = 0; i < g.count; i++) {
    const e = g.items[i];
    const d = Math.hypot(e.x - x, e.y - y) - e.radius;
    if (d > bestD || (d === bestD && best !== null) || !hittable(e) || (exclude !== null && exclude.includes(e.id))) continue;
    best = e;
    bestD = d;
  }
  return best;
}
export function countEnemies(w: SimWorld, x: number, y: number, radius: number): number {
  const g = w._grid;
  let n = 0;
  for (let i = 0; i < g.count; i++) {
    const e = g.items[i];
    const dx = e.x - x, dy = e.y - y, r = radius + e.radius;
    if (dx * dx + dy * dy <= r * r && hittable(e)) n++;
  }
  return n;
}
/** (x, y)의 range 안에서 둘레 cluster에 적이 가장 많은 적. 같으면 가까운 쪽. skip에 든 역할은 세지 않는다 */
export function densestEnemy(w: SimWorld, x: number, y: number, range: number, cluster: number, skip: readonly SimEnemy['role'][] | null = null): SimEnemy | null {
  const g = w._grid;
  let best: SimEnemy | null = null;
  let bestN = 0, bestD = 0;
  for (let i = 0; i < g.count; i++) {
    const e = g.items[i];
    if (!hittable(e) || (skip !== null && skip.includes(e.role))) continue;
    const d = Math.hypot(e.x - x, e.y - y) - e.radius;
    if (d > range) continue;
    let n = 0;
    for (let k = 0; k < g.count; k++) {
      const o = g.items[k];
      const dx = o.x - e.x, dy = o.y - e.y, r = cluster + o.radius;
      if (dx * dx + dy * dy <= r * r && hittable(o) && (skip === null || !skip.includes(o.role))) n++;
    }
    if (n > bestN || (n === bestN && d < bestD)) {
      best = e;
      bestN = n;
      bestD = d;
    }
  }
  return best;
}
/** range 안의 무작위 적(전투 난수) */
export function randomEnemy(w: SimWorld, x: number, y: number, range: number): SimEnemy | null {
  const buf = takeBuf();
  const n = enemiesInCircle(w, x, y, range, buf);
  const e = n > 0 ? buf[w.rngs.combat.int(0, n - 1)] : null;
  giveBuf(buf);
  return e;
}
/** 조준점에 가까운 표식 적부터, 모자라면 가까운 적으로 채운다(판정집 9). 적이 모자라면 그만큼 적다 */
export function markedEnemies(w: SimWorld, x: number, y: number, range: number, count: number, out: SimEnemy[]): number {
  enemiesInCircle(w, x, y, range, out);
  sortNearest(out, x, y);
  let n = 0;
  for (let i = 0; i < out.length; i++) {
    const e = out[i];
    let marked = false;
    for (let k = 0; k < e.statuses.length; k++) if (e.statuses[k].id === 'mark') marked = true;
    if (!marked) continue;
    // 순서를 지키며 앞으로 옮긴다
    for (let j = i; j > n; j--) out[j] = out[j - 1];
    out[n++] = e;
  }
  if (out.length > count) out.length = Math.max(0, Math.floor(count));
  return out.length;
}

/* ───────────────────────── 액터 질의 ───────────────────────── */

/** 가장 가까운 서 있는 액터. weighted면 눈길 배율(aggroMul)을 곱한 거리로 견준다 */
export function nearestActor(w: SimWorld, x: number, y: number, range = Infinity, weighted = false): SimActor | null {
  let best: SimActor | null = null;
  let bestD = range;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!isUp(a)) continue;
    const d = Math.hypot(a.x - x, a.y - y) * (weighted ? a.aggroMul : 1);
    if (d < bestD) {
      best = a;
      bestD = d;
    }
  }
  return best;
}
/** share: 영웅 반지름이 이만큼 겹쳐야 맞는다. 투사체·장판은 0.5(스침은 피한 것으로 친다) */
export function actorInCircle(a: SimActor, x: number, y: number, radius: number, share = 1): boolean {
  const dx = a.x - x, dy = a.y - y, r = radius + a.radius * share;
  return dx * dx + dy * dy <= r * r && isUp(a);
}
/** 적의 부채꼴. range는 중심에서 중심까지 잰다 */
export function actorInArc(a: SimActor, x: number, y: number, angle: number, arc: number, range: number): boolean {
  if (!isUp(a)) return false;
  const dx = a.x - x, dy = a.y - y, d = Math.hypot(dx, dy);
  if (d > range) return false;
  return arc >= TAU - 1e-6 || d < 0.01 || Math.abs(angleDiff(angle, Math.atan2(dy, dx))) <= arc / 2;
}
export function actorOnSegment(a: SimActor, x0: number, y0: number, x1: number, y1: number, halfWidth: number, share = 0.5): boolean {
  return isUp(a) && distToSegment(a.x, a.y, x0, y0, x1, y1) <= halfWidth + a.radius * share;
}

/* ───────────────────────── 기하와 벽 ───────────────────────── */

export function distToSegment(px: number, py: number, x0: number, y0: number, x1: number, y1: number): number {
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
  const t = len2 > 0 ? clamp(((px - x0) * dx + (py - y0) * dy) / len2, 0, 1) : 0;
  return Math.hypot(px - x0 - dx * t, py - y0 - dy * t);
}
/** 전장은 정사각형이다(반폭 halfSize). 몸을 안으로 넣고, 벽에 닿았으면 true */
export function clampBody(w: SimWorld, body: { x: number; y: number; radius: number }): boolean {
  const lim = Math.max(0, w.halfSize - body.radius);
  if (Math.abs(body.x) <= lim && Math.abs(body.y) <= lim) return false;
  body.x = clamp(body.x, -lim, lim);
  body.y = clamp(body.y, -lim, lim);
  return true;
}
export const insideArena = (w: SimWorld, x: number, y: number, margin = 0): boolean => Math.abs(x) <= w.halfSize - margin && Math.abs(y) <= w.halfSize - margin;
/** (x, y)에서 dir 방향 벽까지의 거리(몸 반지름을 뺀다) */
export function wallDistance(w: SimWorld, x: number, y: number, dirX: number, dirY: number, radius = 0): number {
  const lim = w.halfSize - radius;
  const tx = dirX > 1e-9 ? (lim - x) / dirX : dirX < -1e-9 ? (-lim - x) / dirX : Infinity;
  const ty = dirY > 1e-9 ? (lim - y) / dirY : dirY < -1e-9 ? (-lim - y) / dirY : Infinity;
  return Math.max(0, Math.min(tx, ty));
}
/** 시전자에서 조준점까지를 max로 자른다 */
export function clampAim(x: number, y: number, aimX: number, aimY: number, max: number, out: Vec): Vec {
  const dx = aimX - x, dy = aimY - y, d = Math.hypot(dx, dy);
  const k = d > max ? max / d : 1;
  out.x = x + dx * k;
  out.y = y + dy * k;
  return out;
}
/** 적 몸 앞 gap과 벽에서 멈추도록 나아갈 수 있는 거리. 이미 닿아 있으면 0 */
export function freeAdvance(w: SimWorld, a: { x: number; y: number; radius: number }, dirX: number, dirY: number, dist: number, gap: number): number {
  const g = w._grid;
  let free = Math.min(dist, wallDistance(w, a.x, a.y, dirX, dirY, a.radius));
  for (let i = 0; i < g.count; i++) {
    const e = g.items[i];
    const dx = e.x - a.x, dy = e.y - a.y, along = dx * dirX + dy * dirY;
    if (along <= 0 || along > free + a.radius + e.radius + gap || !hittable(e)) continue;
    const reach = a.radius + e.radius;
    const side2 = dx * dx + dy * dy - along * along;
    if (side2 >= reach * reach) continue;
    const stop = along - Math.sqrt(reach * reach - side2) - gap;
    if (stop < free) free = Math.max(0, stop);
  }
  return free;
}
