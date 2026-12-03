// 효과 DSL 실행기: Effect 29종의 실행, 자리(Anchor) 해석, 지연·seq·repeat·strike 예약, spin·beam 채널, dash·leap 이동, 시전 끊기.
// 등급은 num(v, ctx.rank), 반경은 area 능력치(원·부채꼴·장판·폭발·낙하·덫), 시간은 stats.durationMul, 회복 배율은 ctx.mul. 판정집 1~16과 docs/01-combat.md "효과 해석"을 따른다.
import type { Ability, Anchor, Effect, Element, Hit, StatusId, Vec } from '@/core/contracts';
import { clamp, deg, num } from '@/core/util';
import { ACTIONS } from '@/data/index';
import { reduceCooldown } from './actors';
import { spawnSummon } from './allies';
import { strikeArc, strikeCircle, strikeLine } from './arenaRules';
import type { HealKind } from './combat';
import { dealFlat, dealHit, gainMana, grantShield, healActor, knockEnemy } from './combat';
import type { ChannelRt, DelayedRt, HitOpts, HitResult, SimActor, SimEnemy, SimWorld, SourceCtx } from './internal';
import { actorById, addTelegraph, aliveEnemy, emit, enemyById, forkCtx, hittable, isEliteLike, isUp } from './internal';
import { BURST_SEC, dragEnemy, newVolley, spawnOrbit, spawnShot, spawnTrap, spawnZone } from './projectiles';
import {
  clampAim, clampBody, densestEnemy, enemiesInArc, enemiesInCircle, enemiesInLine, enemiesOnSegment, freeAdvance, giveBuf, markedEnemies, nearestEnemy, randomEnemy, sortNearest, takeBuf, wallDistance,
} from './spatial';
import { derived, durationMul, moves } from './stats';
import { addBuff, applyStatus, hasStatus, removeBuff } from './status';

/** 강공격·궁극 시전에 붙는 모양 변형(MoveAgg의 몫). 행동을 실행하는 쪽이 적용한다 */
export interface ShapeMods { area: number; rangeAdd: number; angleAdd: number; maxAdd: number }
/** 실행기의 세계 상태. 출처 id → 효과가 준 피해·회복·보호막의 합(실험실 기록과 시험이 읽는다) */
export interface FxRt { dealt: Map<string, number>; healed: Map<string, number>; shielded: Map<string, number> }

declare module './internal' {
  interface SourceCtx {
    /** 강공격·궁극 시전의 모양 변형. 발동이 부른 효과에는 없다 */ shape?: ShapeMods | null;
    /** castAbility가 시작한 시전. 그 안의 seq·repeat 단계는 구르기로 끊긴다 */ cast?: boolean;
    /** 회복의 종류. 적중·처치 발동의 회복은 1초 상한을 함께 쓴다 */ healKind?: HealKind;
    /** 소환물 처치가 부른 발동. 초 단위 단축을 하지 않는다(ULTIMATE_RULES.flatCut) */ minion?: boolean;
  }
  interface SimWorld { fx: FxRt }
}

type Of<K extends Effect['k']> = Extract<Effect, { k: K }>;

const EPS = 1e-6;
/** 자리를 찾는 거리(nearest·densest·random·marked). 조준점 상한과 같다 */
const SEARCH = ACTIONS.input.aimMax;
/** 한 발동의 투사체 상한(능력치 projectiles를 더해도) */
const SHOTS_PER_CAST = 12;
/** 파동 앞면의 두께. 빠른 파동은 한 단계에 쓸고 간 길이를 더한다 */
const WAVE_FRONT = 0.5;
/** 끌기가 대상의 몸을 가운데 이만큼 앞에서 멈춘다 */
const PULL_GAP = 0.3;
const TAU = Math.PI * 2;
const STATUS_ELEMENT: Partial<Record<StatusId, Element>> = { burn: 'fire', chill: 'cold', freeze: 'cold', shock: 'lightning', poison: 'poison', bleed: 'physical' };
/** 처형이 끝낼 수 있는 역할(판정집 5) */
const EXECUTABLE: ReadonlySet<SimEnemy['role']> = new Set(['normal', 'ranged', 'special', 'minion']);

export function initEffects(w: SimWorld): void {
  w.fx = { dealt: new Map(), healed: new Map(), shielded: new Map() };
}

/* ───────────────────────── 작은 도구 ───────────────────────── */

const elementOf = (hit: Hit | undefined): Element => hit?.element ?? 'physical';
const ownerOf = (w: SimWorld, ctx: SourceCtx): SimActor | undefined => (ctx.owner !== 0 ? actorById(w, ctx.owner) : undefined);

function areaOf(w: SimWorld, ctx: SourceCtx, a: SimActor | undefined): number {
  return (a ? derived(w, a).areaMul : 1) * (ctx.shape ? ctx.shape.area : 1);
}
/** 장판·궤도·소환·보호막·덫의 시간 배율. 주인이 없으면 1 */
const timeMul = (w: SimWorld, ctx: SourceCtx, a: SimActor | undefined): number => (a ? durationMul(w, a, ctx) : 1);

/** 그림 담당이 해석하는 연출 사건 */
function vfx(w: SimWorld, name: string, x: number, y: number, element: Element, radius?: number, angle?: number, dur?: number, x2?: number, y2?: number): void {
  const ev: Extract<Parameters<typeof emit>[1], { e: 'vfx' }> = { e: 'vfx', name, x, y, element };
  if (radius !== undefined) ev.radius = radius;
  if (angle !== undefined) ev.angle = angle;
  if (dur !== undefined) ev.dur = dur;
  if (x2 !== undefined && y2 !== undefined) {
    ev.x2 = x2;
    ev.y2 = y2;
  }
  emit(w, ev);
}

/** 영웅 편 타격 하나. combat.dealHit에 출처별 피해 기록을 더한다 */
export function hitEnemy(w: SimWorld, ctx: SourceCtx, e: SimEnemy, hit: Hit, opts?: HitOpts): HitResult | null {
  const res = dealHit(w, ctx, e, hit, opts);
  if (res !== null && res.amount > 0) record(w.fx.dealt, ctx.id, res.amount);
  return res;
}
/** 출처별 합에 더한다 */
export function record(m: Map<string, number>, id: string, amount: number): void {
  if (amount > 0) m.set(id, (m.get(id) ?? 0) + amount);
}

/** 맞은 적을 대상으로 이어지는 효과(onHit) */
export function runAtEnemy(w: SimWorld, ctx: SourceCtx, effects: readonly Effect[], e: SimEnemy): void {
  const c = forkCtx(ctx);
  c.target = e.id;
  c.tx = e.x;
  c.ty = e.y;
  c.hasSpot = true;
  runEffects(w, c, effects);
}
/** 투사체·장판·덫이 끝난 자리에서 이어지는 효과. 그 안의 target은 그 자리다 */
export function runAtSpot(w: SimWorld, ctx: SourceCtx, effects: readonly Effect[], x: number, y: number): void {
  const c = forkCtx(ctx);
  c.target = 0;
  c.tx = x;
  c.ty = y;
  c.hasSpot = true;
  runEffects(w, c, effects);
}

/** 조준점: 시전자에서 aimMax로 자르고 전장 안으로 넣는다 */
function aimPoint(w: SimWorld, ctx: SourceCtx, ox: number, oy: number, out: Vec): void {
  clampAim(ox, oy, ctx.aimX, ctx.aimY, SEARCH, out);
  const lim = w.halfSize - 0.5;
  out.x = clamp(out.x, -lim, lim);
  out.y = clamp(out.y, -lim, lim);
}

/** 자리를 정한다. 대상이 필요한데 없으면 false. radius는 densest의 무리 반경. 정한 적이 있으면 out.target */
export function resolveAnchor(w: SimWorld, ctx: SourceCtx, at: Anchor, radius: number, out: Vec & { target: SimEnemy | null }): boolean {
  const a = ownerOf(w, ctx);
  const ox = a ? a.x : ctx.tx, oy = a ? a.y : ctx.ty;
  out.target = null;
  let e: SimEnemy | null = null;
  switch (at) {
    case 'self':
      out.x = ox;
      out.y = oy;
      return true;
    case 'aim':
      aimPoint(w, ctx, ox, oy, out);
      return true;
    case 'target': {
      const t = ctx.target !== 0 ? enemyById(w, ctx.target) : undefined;
      if (t && aliveEnemy(t)) {
        out.x = t.x;
        out.y = t.y;
        out.target = hittable(t) ? t : null;
        return true;
      }
      if (!ctx.hasSpot) return false;
      out.x = ctx.tx;
      out.y = ctx.ty;
      return true;
    }
    case 'killSpot':
      if (!ctx.hasSpot) return false;
      out.x = ctx.tx;
      out.y = ctx.ty;
      return true;
    case 'nearest':
      e = nearestEnemy(w, ox, oy, SEARCH);
      break;
    case 'densest':
      e = densestEnemy(w, ox, oy, SEARCH, Math.max(1, radius));
      break;
    case 'random':
      e = randomEnemy(w, ox, oy, SEARCH);
      break;
    case 'marked': {
      aimPoint(w, ctx, ox, oy, out);
      const buf = takeBuf();
      if (markedEnemies(w, out.x, out.y, SEARCH, 1, buf) > 0) e = buf[0];
      giveBuf(buf);
      break;
    }
  }
  if (e === null) return false;
  out.x = e.x;
  out.y = e.y;
  out.target = e;
  return true;
}

/* ───────────────────────── 즉시 판정 ───────────────────────── */

function hitCircleNow(w: SimWorld, ctx: SourceCtx, x: number, y: number, radius: number, hit: Hit, max: number, onHit: readonly Effect[] | null, name: string): void {
  const buf = takeBuf();
  enemiesInCircle(w, x, y, radius, buf);
  sortNearest(buf, x, y, max);
  for (let i = 0; i < buf.length; i++) {
    const e = buf[i];
    const res = hitEnemy(w, ctx, e, hit, { x, y });
    if (res !== null && onHit !== null) runAtEnemy(w, ctx, onHit, e);
  }
  giveBuf(buf);
  strikeCircle(w, ctx.owner, ctx.cause, x, y, radius);
  vfx(w, name, x, y, elementOf(hit), radius, undefined, BURST_SEC);
}

function hitLineNow(w: SimWorld, ctx: SourceCtx, x: number, y: number, angle: number, length: number, width: number, hit: Hit, name: string): void {
  const buf = takeBuf();
  enemiesInLine(w, x, y, angle, length, width, buf);
  sortNearest(buf, x, y);
  for (let i = 0; i < buf.length; i++) hitEnemy(w, ctx, buf[i], hit, { x, y, knockAngle: angle });
  giveBuf(buf);
  const x2 = x + Math.cos(angle) * length, y2 = y + Math.sin(angle) * length;
  strikeLine(w, ctx.owner, ctx.cause, x, y, x2, y2, width / 2);
  vfx(w, name, x, y, elementOf(hit), width / 2, angle, BURST_SEC, x2, y2);
}

/* ───────────────────────── 예약 ───────────────────────── */

function takeDelayed(w: SimWorld): DelayedRt {
  return w._free.delayed.pop() ?? {
    at: 0, ctx: null as unknown as SourceCtx, shape: 'effects', _effects: null, _hit: null, x: 0, y: 0, radius: 0, angle: 0, length: 0, width: 0, max: 0, _onHit: null, vfx: '', telegraph: 0, cancelable: false, gone: false,
  };
}

/** 효과 묶음을 delay 뒤에 실행한다. 그때의 몸 자리와 조준으로 self·aim을 다시 잡는다(seq의 단계) */
export function schedule(w: SimWorld, ctx: SourceCtx, effects: readonly Effect[], delay: number, cancelable: boolean): void {
  if (delay <= EPS) {
    runEffects(w, ctx, effects);
    return;
  }
  const d = takeDelayed(w);
  d.at = w.time + delay;
  d.ctx = forkCtx(ctx);
  d.shape = 'effects';
  d._effects = effects;
  d._hit = null;
  d.x = 0;
  d.y = 0;
  d.radius = 0;
  d.angle = 0;
  d.length = 0;
  d.width = 0;
  d.max = 0;
  d._onHit = null;
  d.vfx = '';
  d.telegraph = 0;
  d.cancelable = cancelable;
  d.gone = false;
  w.delayed.push(d);
}

/** 지연 원·선 타격. 자리와 방향은 부른 순간의 값으로 고정하고 영웅 예고도 만든다(판정집 8) */
export function scheduleHit(
  w: SimWorld, ctx: SourceCtx, shape: DelayedRt['shape'], x: number, y: number, hit: Hit, delay: number,
  size: { radius?: number; length?: number; width?: number; angle?: number; max?: number; onHit?: readonly Effect[]; vfx?: string },
): void {
  const d = takeDelayed(w);
  d.at = w.time + Math.max(0, delay);
  d.ctx = forkCtx(ctx);
  d.shape = shape;
  d._effects = null;
  d._hit = hit;
  d.x = x;
  d.y = y;
  d.radius = size.radius ?? 0;
  d.angle = size.angle ?? ctx.angle;
  d.length = size.length ?? 0;
  d.width = size.width ?? 0;
  d.max = size.max ?? Infinity;
  d._onHit = size.onHit ?? null;
  d.vfx = size.vfx ?? (shape === 'line' ? 'line' : 'circle');
  d.cancelable = false;
  d.gone = false;
  d.telegraph = 0;
  if (delay > EPS && shape !== 'effects') {
    const t = addTelegraph(w, 'hero', ctx.owner, shape === 'line' ? 'line' : 'circle', x, y, delay, elementOf(hit));
    t.radius = d.radius;
    t.angle = d.angle;
    t.length = d.length;
    t.width = d.width;
    d.telegraph = t.id;
  }
  w.delayed.push(d);
}

/** 예약 실행(at ≤ w.time). 쓰러진 주인의 남은 단계는 사라지고 이미 떨어지는 타격은 남는다 */
export function stepDelayed(w: SimWorld, dt: number): void {
  const list = w.delayed;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d.gone || d.at > w.time + EPS) continue;
    d.gone = true;
    const ctx = d.ctx;
    if (d.shape === 'effects') {
      const a = ownerOf(w, ctx);
      if (ctx.owner !== 0 && (!a || !isUp(a))) continue;
      if (a) {
        ctx.aimX = a.aimX;
        ctx.aimY = a.aimY;
        ctx.angle = a.aimAngle;
      }
      if (d._effects !== null) runEffects(w, ctx, d._effects);
    } else if (d._hit !== null) {
      if (d.shape === 'circle') hitCircleNow(w, ctx, d.x, d.y, d.radius, d._hit, d.max, d._onHit, d.vfx);
      else hitLineNow(w, ctx, d.x, d.y, d.angle, d.length, d.width, d._hit, d.vfx);
    }
  }
}

/* ───────────────────────── 채널(spin·beam) ───────────────────────── */

function startChannel(w: SimWorld, ch: ChannelRt): void {
  for (let i = 0; i < w.channels.length; i++) {
    const o = w.channels[i];
    if (o.owner === ch.owner && o.k === ch.k) o.gone = true;
  }
  w.channels.push(ch);
}

function tickChannel(w: SimWorld, ch: ChannelRt, a: SimActor): void {
  const element = elementOf(ch._hit);
  const buf = takeBuf();
  if (ch.k === 'spin') {
    enemiesInCircle(w, a.x, a.y, ch.radius, buf);
    for (let i = 0; i < buf.length; i++) hitEnemy(w, ch.ctx, buf[i], ch._hit, { x: a.x, y: a.y });
    strikeCircle(w, ch.owner, ch.ctx.cause, a.x, a.y, ch.radius);
    vfx(w, ch.vfx, a.x, a.y, element, ch.radius, ch.angle, ch.tick);
  } else {
    enemiesInLine(w, a.x, a.y, ch.angle, ch.length, ch.width, buf);
    for (let i = 0; i < buf.length; i++) hitEnemy(w, ch.ctx, buf[i], ch._hit, { x: a.x, y: a.y, knockAngle: ch.angle });
    const x2 = a.x + Math.cos(ch.angle) * ch.length, y2 = a.y + Math.sin(ch.angle) * ch.length;
    strikeLine(w, ch.owner, ch.ctx.cause, a.x, a.y, x2, y2, ch.width / 2);
    vfx(w, ch.vfx, a.x, a.y, element, ch.width / 2, ch.angle, ch.tick, x2, y2);
  }
  giveBuf(buf);
}

/** spin·beam. 첫 판정은 시작한 단계, 이후 tick마다. 지속 능력치를 받지 않는다 */
export function stepChannels(w: SimWorld, dt: number): void {
  const list = w.channels;
  for (let i = 0; i < list.length; i++) {
    const ch = list[i];
    if (ch.gone) continue;
    const a = actorById(w, ch.owner);
    if (!a || !isUp(a)) {
      ch.gone = true;
      continue;
    }
    if (ch.k === 'spin') {
      a.channelMoveMul = Math.min(a.channelMoveMul, ch.moveMul);
      if (ch.pull > 0) {
        const buf = takeBuf();
        enemiesInCircle(w, a.x, a.y, ch.radius, buf);
        for (let k = 0; k < buf.length; k++) dragEnemy(w, buf[k], a.x, a.y, ch.pull * dt);
        giveBuf(buf);
      }
      ch.angle += TAU * dt / ACTIONS.whirl.period;
    } else if (ch.turn > 0) {
      const d = Math.atan2(Math.sin(a.aimAngle - ch.angle), Math.cos(a.aimAngle - ch.angle));
      const step = ch.turn * dt;
      ch.angle += Math.abs(d) <= step ? d : Math.sign(d) * step;
    }
    if (ch.next <= EPS) {
      ch.next += ch.tick;
      tickChannel(w, ch, a);
    }
    ch.next -= dt;
    ch.left -= dt;
    if (ch.left <= EPS) ch.gone = true;
  }
}

/* ───────────────────────── 이동(dash·leap) ───────────────────────── */

/** 판정집 15: 이미 더 긴 이동이 남아 있으면 새 이동은 나가지 않는다. 구르기는 언제나 대신한다 */
function motionBusy(a: SimActor, dist: number): boolean {
  const m = a.motion;
  if (m.kind === 'none' || m.kind === 'knock' || m.kind === 'evade') return false;
  return m.dist - m.moved >= dist;
}
const rooted = (a: SimActor): boolean => hasStatus(a.statuses, 'root');

function startDash(w: SimWorld, ctx: SourceCtx, a: SimActor, e: Of<'dash'>): void {
  const r = ctx.rank;
  let dx: number, dy: number;
  if (e.toward === 'move') {
    dx = a.input.moveX;
    dy = a.input.moveY;
    // 입력이 없으면 구르기처럼 조준 반대쪽
    if (Math.hypot(dx, dy) < 0.1) {
      dx = -Math.cos(ctx.angle);
      dy = -Math.sin(ctx.angle);
    }
  } else {
    const t = e.toward === 'nearest' ? nearestEnemy(w, a.x, a.y, SEARCH) : null;
    const pt = { x: 0, y: 0 };
    if (t) {
      pt.x = t.x;
      pt.y = t.y;
    } else aimPoint(w, ctx, a.x, a.y, pt);
    dx = pt.x - a.x;
    dy = pt.y - a.y;
    if (Math.hypot(dx, dy) < 0.05) {
      dx = Math.cos(ctx.angle);
      dy = Math.sin(ctx.angle);
    }
  }
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  const band = ACTIONS.motion.dashLong;
  const dist = Math.min(num(e.distance, r), band.maxDistance);
  const speed = Math.min(num(e.speed, r), band.maxSpeed);
  const c = forkCtx(ctx);
  c.angle = Math.atan2(dy, dx);
  if (!(dist > 0) || !(speed > 0) || rooted(a)) {
    // 움직이지 못해도 끝 효과는 그 자리에서 나간다
    if (e.end) runEffects(w, c, e.end);
    return;
  }
  if (motionBusy(a, dist)) return;
  const m = a.motion;
  m.kind = 'dash';
  m.t = 0;
  m.dur = dist / speed;
  m.dirX = dx;
  m.dirY = dy;
  m.speed = speed;
  m.dist = dist;
  m.moved = 0;
  m.x0 = a.x;
  m.y0 = a.y;
  m.x1 = a.x + dx * dist;
  m.y1 = a.y + dy * dist;
  m.invuln = e.invuln === true;
  // 무적 돌진은 적 몸을 지나고, 아닌 돌진은 적 몸 앞에서 멈춘다
  m.ghost = m.invuln;
  m.width = num(e.width, r);
  m._hit = e.hit ?? null;
  m.hitIds.length = 0;
  m._end = e.end ?? null;
  m.ctx = c;
  m.vfx = e.vfx ?? 'dash';
  if (m.invuln) a.invuln = Math.max(a.invuln, m.dur);
  vfx(w, m.vfx, m.x0, m.y0, elementOf(e.hit), m.width / 2, c.angle, m.dur, m.x1, m.y1);
}

function startLeap(w: SimWorld, ctx: SourceCtx, a: SimActor, e: Of<'leap'>): void {
  const r = ctx.rank;
  const maxD = Math.min(num(e.distance, r), ACTIONS.motion.leap.maxDistance);
  const time = Math.max(0.05, Math.min(num(e.time, r), ACTIONS.motion.leap.maxTime));
  const pt = { x: 0, y: 0 };
  aimPoint(w, ctx, a.x, a.y, pt);
  clampAim(a.x, a.y, pt.x, pt.y, maxD, pt);
  const lim = w.halfSize - a.radius;
  pt.x = clamp(pt.x, -lim, lim);
  pt.y = clamp(pt.y, -lim, lim);
  const dist = Math.hypot(pt.x - a.x, pt.y - a.y);
  const c = forkCtx(ctx);
  if (dist > 0.05) c.angle = Math.atan2(pt.y - a.y, pt.x - a.x);
  if (rooted(a)) {
    runEffects(w, c, e.land);
    return;
  }
  if (motionBusy(a, dist)) return;
  const m = a.motion;
  m.kind = 'leap';
  m.t = 0;
  m.dur = time;
  m.dirX = Math.cos(c.angle);
  m.dirY = Math.sin(c.angle);
  m.speed = dist / time;
  m.dist = dist;
  m.moved = 0;
  m.x0 = a.x;
  m.y0 = a.y;
  m.x1 = pt.x;
  m.y1 = pt.y;
  m.invuln = e.invuln === true;
  m.ghost = true;
  m.width = 0;
  m._hit = null;
  m.hitIds.length = 0;
  m._end = e.land;
  m.ctx = c;
  m.vfx = e.vfx ?? 'leap';
  if (m.invuln) a.invuln = Math.max(a.invuln, time);
  vfx(w, m.vfx, m.x0, m.y0, 'physical', a.radius, c.angle, time, m.x1, m.y1);
}

/** 돌진·도약(motion.kind dash·leap)을 한 단계 옮기고 경로 타격·끝 효과를 낸다. 아직 움직이면 true. actors.stepActor가 부른다 */
export function stepMotion(w: SimWorld, a: SimActor, dt: number): boolean {
  const m = a.motion;
  if (m.kind !== 'dash' && m.kind !== 'leap') return false;
  m.t += dt;
  let done: boolean;
  if (rooted(a)) {
    // 이미 시작한 돌진·도약은 속박되면 그 자리에서 끝난다
    done = true;
  } else if (m.kind === 'dash') {
    const want = Math.min(m.speed * dt, m.dist - m.moved);
    const go = m.ghost ? Math.min(want, wallDistance(w, a.x, a.y, m.dirX, m.dirY, a.radius)) : freeAdvance(w, a, m.dirX, m.dirY, want, ACTIONS.attack.lungeGap);
    const x0 = a.x, y0 = a.y;
    a.x += m.dirX * go;
    a.y += m.dirY * go;
    clampBody(w, a);
    m.moved += go;
    if (m._hit !== null && m.ctx !== null) {
      const buf = takeBuf();
      enemiesOnSegment(w, x0, y0, a.x, a.y, m.width / 2, buf);
      for (let i = 0; i < buf.length; i++) {
        const e = buf[i];
        if (m.hitIds.includes(e.id)) continue;
        m.hitIds.push(e.id);
        hitEnemy(w, m.ctx, e, m._hit, { x: x0, y: y0, knockAngle: m.ctx.angle });
      }
      giveBuf(buf);
      strikeLine(w, a.id, m.ctx.cause, x0, y0, a.x, a.y, m.width / 2);
    }
    // 막히면(적 몸·벽) 그 자리에서 끝난다
    done = m.moved >= m.dist - EPS || go < want - EPS;
  } else {
    const k = Math.min(1, m.t / m.dur);
    a.x = m.x0 + (m.x1 - m.x0) * k;
    a.y = m.y0 + (m.y1 - m.y0) * k;
    m.moved = m.dist * k;
    done = k >= 1;
  }
  if (!done) return true;
  const end = m._end, ctx = m.ctx;
  m.kind = 'none';
  m._end = null;
  m._hit = null;
  m.ctx = null;
  if (end !== null && ctx !== null && isUp(a)) runEffects(w, ctx, end);
  return false;
}

/** 구르기로 끊기거나 쓰러졌다. 끊을 수 있는 남은 단계와 spin·beam, 돌진을 없앤다(cause를 주면 그 행동의 것만). 쓰러졌으면 발동이 예약한 단계도 없앤다 */
export function cancelCast(w: SimWorld, actorId: number, cause = 0): void {
  const a = actorById(w, actorId);
  const down = !a || !isUp(a);
  // 행동 하나를 끊으면 그 행동(cause)의 남은 단계만 사라진다. 앞서 쓴 궁극의 단계는 남는다(01 시전 규칙)
  const mine = (c: SourceCtx | null): boolean => down || cause === 0 || (c !== null && c.cause === cause);
  for (let i = 0; i < w.delayed.length; i++) {
    const d = w.delayed[i];
    if (!d.gone && d.shape === 'effects' && d.ctx.owner === actorId && (down || d.cancelable) && mine(d.ctx)) d.gone = true;
  }
  for (let i = 0; i < w.channels.length; i++) if (w.channels[i].owner === actorId && mine(w.channels[i].ctx)) w.channels[i].gone = true;
  if (a && (a.motion.kind === 'dash' || a.motion.kind === 'leap') && mine(a.motion.ctx)) {
    a.motion.kind = 'none';
    a.motion._end = null;
    a.motion._hit = null;
    a.motion.ctx = null;
  }
}

/** 액터가 만든 궤도·소환·채널과 남은 단계를 모두 없앤다(완전히 쓰러짐) */
export function clearOwned(w: SimWorld, actorId: number): void {
  cancelCast(w, actorId);
  for (let i = 0; i < w.orbits.length; i++) if (w.orbits[i].owner === actorId) w.orbits[i].gone = true;
  for (let i = 0; i < w.summons.length; i++) if (w.summons[i].owner === actorId) w.summons[i].gone = true;
  for (let i = 0; i < w.delayed.length; i++) if (w.delayed[i].shape === 'effects' && w.delayed[i].ctx.owner === actorId) w.delayed[i].gone = true;
}

/* ───────────────────────── 시전 ───────────────────────── */

/** 강공격·기술·궁극의 효과를 시작한다. 재사용·기력·자세는 actors가 처리한 뒤 부른다. 시작된 seq·repeat는 cancelCast로 끊을 수 있다 */
export function castAbility(w: SimWorld, a: SimActor, ability: Ability, ctx: SourceCtx): void {
  const c = forkCtx(ctx);
  c.cast = true;
  if (c.tag === 'heavy' || c.tag === 'ultimate') {
    const m = moves(a)[c.tag];
    c.shape = { area: m.areaMul, rangeAdd: m.rangeAdd, angleAdd: m.angleAddDeg, maxAdd: m.maxAdd };
  }
  if (c.tag === 'ultimate' && a._ultimate !== null) {
    // 궁극이 만든 것은 지속 능력치를 일부만 받는다(지키는 궁극은 0)
    c.id = a._ultimate.id;
    c.kind = 'ultimate';
    c.durShare = a.ultShare;
    c.healKind = 'ultimate';
  } else if (c.tag === 'skill' && a.skillCard !== null) {
    c.id = a.skillCard;
    c.kind = 'card';
    c.rank = a.skillRank;
    c.mul = a.skillMul;
    c.healKind = 'card';
  }
  runEffects(w, c, ability.effects);
}

/* ───────────────────────── 실행기 ───────────────────────── */

/** 효과 목록을 바로 실행한다. ctx를 고치지 않는다 */
export function runEffects(w: SimWorld, ctx: SourceCtx, effects: readonly Effect[]): void {
  for (let i = 0; i < effects.length; i++) runOne(w, ctx, effects[i]);
}

const PT: Vec & { target: SimEnemy | null } = { x: 0, y: 0, target: null };
/** 자리를 정해 지역 사본으로 돌려준다(PT는 중첩 실행이 덮어쓰므로 바로 읽는다) */
function anchor(w: SimWorld, ctx: SourceCtx, at: Anchor, radius: number): { x: number; y: number; target: SimEnemy | null } | null {
  if (!resolveAnchor(w, ctx, at, radius, PT)) return null;
  return { x: PT.x, y: PT.y, target: PT.target };
}

/** 폭발 연쇄(깊이·방문한 적)를 그대로 넘기는 효과. 묶음은 안의 폭발에 넘기려고 들고 간다(판정집 11·12) */
const KEEPS_CHAIN: ReadonlySet<Effect['k']> = new Set(['explode', 'repeat', 'seq', 'random', 'consume']);

function runOne(w: SimWorld, ctx: SourceCtx, e: Effect): void {
  // 연쇄 예외는 폭발이 직접 낸 처치에만 준다. 다른 효과와 오래 남는 것(장판·덫·투사체)은 연쇄 밖에서 시작한다
  if ((ctx.chain !== 0 || ctx.visited !== null) && !KEEPS_CHAIN.has(e.k)) {
    ctx = forkCtx(ctx);
    ctx.chain = 0;
    ctx.visited = null;
  }
  const r = ctx.rank;
  const a = ownerOf(w, ctx);
  switch (e.k) {
    case 'arc': {
      const sx = a ? a.x : ctx.tx, sy = a ? a.y : ctx.ty;
      const sh = ctx.shape;
      const range = (num(e.range, r) + (sh ? sh.rangeAdd : 0)) * areaOf(w, ctx, a);
      const arc = deg(Math.min(360, num(e.angleDeg, r) + (sh ? sh.angleAdd : 0)));
      const max = e.max === undefined ? Infinity : num(e.max, r) + (sh ? sh.maxAdd : 0);
      const buf = takeBuf();
      enemiesInArc(w, sx, sy, ctx.angle, arc, range, buf);
      sortNearest(buf, sx, sy, max);
      for (let i = 0; i < buf.length; i++) hitEnemy(w, ctx, buf[i], e.hit, { x: sx, y: sy });
      giveBuf(buf);
      strikeArc(w, ctx.owner, ctx.cause, sx, sy, ctx.angle, arc, range);
      vfx(w, e.vfx ?? 'arc', sx, sy, elementOf(e.hit), range, ctx.angle, BURST_SEC);
      return;
    }
    case 'circle': {
      const radius = num(e.radius, r) * areaOf(w, ctx, a);
      const p = anchor(w, ctx, e.at, radius);
      if (p === null) return;
      const max = e.max === undefined ? Infinity : num(e.max, r) + (ctx.shape ? ctx.shape.maxAdd : 0);
      const delay = num(e.delay, r);
      if (delay > EPS) scheduleHit(w, ctx, 'circle', p.x, p.y, e.hit, delay, { radius, max, vfx: e.vfx ?? 'circle' });
      else hitCircleNow(w, ctx, p.x, p.y, radius, e.hit, max, null, e.vfx ?? 'circle');
      return;
    }
    case 'line': {
      const sx = a ? a.x : ctx.tx, sy = a ? a.y : ctx.ty;
      const length = num(e.length, r), width = num(e.width, r);
      const delay = num(e.delay, r);
      if (delay > EPS) scheduleHit(w, ctx, 'line', sx, sy, e.hit, delay, { length, width, angle: ctx.angle, vfx: e.vfx ?? 'line' });
      else hitLineNow(w, ctx, sx, sy, ctx.angle, length, width, e.hit, e.vfx ?? 'line');
      return;
    }
    case 'wave': {
      const sx = a ? a.x : ctx.tx, sy = a ? a.y : ctx.ty;
      const count = Math.max(1, Math.min(SHOTS_PER_CAST, Math.round(num(e.count, r, 1))));
      const spread = deg(num(e.spreadDeg, r));
      const speed = num(e.speed, r);
      const volley = count > 1 ? newVolley(w) : 0;
      for (let i = 0; i < count; i++) {
        const angle = ctx.angle + (count > 1 ? -spread / 2 + (spread * i) / (count - 1) : 0);
        spawnShot(w, ctx, {
          x: sx, y: sy, angle, speed, radius: WAVE_FRONT, life: num(e.length, r) / speed, element: elementOf(e.hit), vfx: e.vfx ?? 'wave', hit: e.hit,
          pierce: Infinity, width: num(e.width, r), volley,
        });
      }
      return;
    }
    case 'shot':
      runShot(w, ctx, a, e);
      return;
    case 'orbit': {
      if (!a) return;
      const dur = e.duration === undefined ? Infinity : num(e.duration, r) * (e.fixed ? 1 : timeMul(w, ctx, a));
      spawnOrbit(w, ctx, e.id, num(e.count, r), num(e.radius, r), num(e.speed, r), num(e.size, r), e.hit, num(e.hitEvery, r), dur, e.vfx ?? 'orbit');
      return;
    }
    case 'zone': {
      const radius = num(e.radius, r) * areaOf(w, ctx, a);
      const p = anchor(w, ctx, e.at, radius);
      if (p === null) return;
      const delay = num(e.delay, r);
      const element = e.hit ? elementOf(e.hit) : (e.status && e.status.length > 0 ? STATUS_ELEMENT[e.status[0].id] : undefined) ?? 'physical';
      const z = spawnZone(w, ctx, {
        key: e.id, x: p.x, y: p.y, radius, duration: num(e.duration, r) * (e.fixed ? 1 : timeMul(w, ctx, a)), tick: num(e.tick, r), element, vfx: e.vfx ?? 'zone',
        ...(e.hit ? { hit: e.hit } : {}), ...(e.status ? { status: e.status } : {}), pull: num(e.pull, r), follow: e.follow === true && e.at === 'self', max: num(e.max, r, ACTIONS.limits.zonesPerId),
        delay, healPct: num(e.healPct, r), ...(e.buff ? { buff: e.buff } : {}), ...(e.onEnd ? { onEnd: e.onEnd } : {}),
      });
      if (z !== null && delay > EPS) addTelegraph(w, 'hero', ctx.owner, 'circle', p.x, p.y, delay, element).radius = radius;
      return;
    }
    case 'chain':
      runChain(w, ctx, a, e);
      return;
    case 'strike':
      runStrike(w, ctx, a, e);
      return;
    case 'pull': {
      const radius = num(e.radius, r) * areaOf(w, ctx, a);
      const p = anchor(w, ctx, e.at, radius);
      if (p === null) return;
      const strength = num(e.strength, r);
      const buf = takeBuf();
      enemiesInCircle(w, p.x, p.y, radius, buf);
      for (let i = 0; i < buf.length; i++) {
        const en = buf[i];
        const dx = p.x - en.x, dy = p.y - en.y, d = Math.hypot(dx, dy);
        const room = d - PULL_GAP;
        if (room <= 0) continue;
        // 가운데를 지나치지 않게 질량 기준 거리로 자른다
        knockEnemy(w, en, dx / d, dy / d, Math.min(strength, room * Math.max(0.1, en.mass)), ctx.owner);
      }
      giveBuf(buf);
      vfx(w, 'pull', p.x, p.y, 'physical', radius, undefined, BURST_SEC);
      return;
    }
    case 'push': {
      const radius = num(e.radius, r) * areaOf(w, ctx, a);
      const p = anchor(w, ctx, e.at, radius);
      if (p === null) return;
      const strength = num(e.strength, r);
      const buf = takeBuf();
      enemiesInCircle(w, p.x, p.y, radius, buf);
      sortNearest(buf, p.x, p.y);
      for (let i = 0; i < buf.length; i++) {
        const en = buf[i];
        if (e.hit) hitEnemy(w, ctx, en, e.hit, { x: p.x, y: p.y });
        if (!aliveEnemy(en)) continue;
        const dx = en.x - p.x, dy = en.y - p.y, d = Math.hypot(dx, dy);
        const ax = d > EPS ? dx / d : Math.cos(ctx.angle), ay = d > EPS ? dy / d : Math.sin(ctx.angle);
        knockEnemy(w, en, ax, ay, strength, ctx.owner);
      }
      giveBuf(buf);
      if (e.hit) strikeCircle(w, ctx.owner, ctx.cause, p.x, p.y, radius);
      vfx(w, 'push', p.x, p.y, elementOf(e.hit), radius, undefined, BURST_SEC);
      return;
    }
    case 'dash':
      if (a && isUp(a)) startDash(w, ctx, a, e);
      return;
    case 'leap':
      if (a && isUp(a)) startLeap(w, ctx, a, e);
      return;
    case 'spin': {
      if (!a || !isUp(a)) return;
      startChannel(w, {
        k: 'spin', owner: a.id, ctx: forkCtx(ctx), _hit: e.hit, left: num(e.duration, r), tick: Math.max(0.05, num(e.tick, r)), next: 0, radius: num(e.radius, r) * areaOf(w, ctx, a), length: 0, width: 0,
        angle: ctx.angle, turn: 0, pull: num(e.pull, r), moveMul: e.moveMul === undefined ? 1 : num(e.moveMul, r), vfx: e.vfx ?? 'spin', gone: false,
      });
      return;
    }
    case 'beam': {
      if (!a || !isUp(a)) return;
      startChannel(w, {
        k: 'beam', owner: a.id, ctx: forkCtx(ctx), _hit: e.hit, left: num(e.duration, r), tick: Math.max(0.05, num(e.tick, r)), next: 0, radius: 0, length: num(e.length, r), width: num(e.width, r),
        angle: ctx.angle, turn: deg(num(e.turnDeg, r)), pull: 0, moveMul: 1, vfx: e.vfx ?? 'beam', gone: false,
      });
      return;
    }
    case 'trap': {
      const radius = num(e.radius, r) * areaOf(w, ctx, a);
      const p = anchor(w, ctx, e.at ?? 'self', radius);
      if (p === null) return;
      const count = Math.max(1, Math.round(num(e.count, r)));
      const spread = num(e.spread, r);
      const trigger = e.trigger === undefined ? ACTIONS.limits.trapTrigger : num(e.trigger, r);
      const life = num(e.life, r) * timeMul(w, ctx, a);
      const lim = w.halfSize - 0.5;
      const rng = w.rngs.combat;
      for (let i = 0; i < count; i++) {
        let x = p.x, y = p.y;
        if (spread > 0) {
          const ang = rng.next() * TAU, dist = spread * Math.sqrt(rng.next());
          x = clamp(x + Math.cos(ang) * dist, -lim, lim);
          y = clamp(y + Math.sin(ang) * dist, -lim, lim);
        }
        spawnTrap(w, ctx, x, y, radius, trigger, num(e.arm, r), life, e.hit, e.onTrigger ?? null, e.vfx ?? 'trap');
      }
      return;
    }
    case 'summon': {
      if (!a || !isUp(a)) return;
      spawnSummon(w, ctx, e.unit, Math.max(1, Math.round(num(e.count, r))), num(e.life, r) * timeMul(w, ctx, a), Math.max(1, Math.round(num(e.max, r))), e.hit);
      return;
    }
    case 'explode':
      runExplode(w, ctx, a, e);
      return;
    case 'execute':
      runExecute(w, ctx, a, e);
      return;
    case 'status': {
      const radius = num(e.radius, r);
      const p = anchor(w, ctx, e.at, radius);
      if (p === null || e.apply.length === 0) return;
      const element = STATUS_ELEMENT[e.apply[0].id] ?? 'physical';
      // 반경이 1 미만이고 대상 자리면 대상 본인(docs/01-combat.md 적는 법)
      if (e.at === 'target' && radius < 1) {
        if (p.target !== null) for (let k = 0; k < e.apply.length; k++) applyStatus(w, ctx, p.target, e.apply[k]);
        return;
      }
      const reach = radius * areaOf(w, ctx, a);
      const buf = takeBuf();
      enemiesInCircle(w, p.x, p.y, reach, buf);
      sortNearest(buf, p.x, p.y, e.max === undefined ? Infinity : num(e.max, r));
      for (let i = 0; i < buf.length; i++) for (let k = 0; k < e.apply.length; k++) if (aliveEnemy(buf[i])) applyStatus(w, ctx, buf[i], e.apply[k]);
      giveBuf(buf);
      vfx(w, 'status', p.x, p.y, element, reach, undefined, BURST_SEC);
      return;
    }
    case 'buff': {
      if (!a) return;
      if (e.buff.target === 'party') {
        for (let i = 0; i < w.actors.length; i++) if (isUp(w.actors[i])) addBuff(w, w.actors[i], e.buff, r, ctx);
      } else if (isUp(a)) addBuff(w, a, e.buff, r, ctx);
      return;
    }
    case 'consume': {
      if (!a) return;
      const stacks = removeBuff(w, a, e.id);
      if (stacks <= 0) return;
      if (e.do) runEffects(w, ctx, e.do);
      if (e.perStack) {
        const n = Math.min(stacks, ACTIONS.buff.perStackMax);
        for (let i = 0; i < n; i++) runEffects(w, ctx, e.perStack);
      }
      return;
    }
    case 'shield': {
      if (!a) return;
      const dur = num(e.duration, r) * timeMul(w, ctx, a);
      const pct = num(e.pctLife, r);
      for (let i = 0; i < w.actors.length; i++) {
        const t = w.actors[i];
        if ((e.target !== 'party' && t !== a) || !isUp(t)) continue;
        const amount = t.maxLife * pct * derived(w, t).shieldMul;
        grantShield(w, t, amount, dur);
        record(w.fx.shielded, ctx.id, amount);
      }
      return;
    }
    case 'heal': {
      if (!a) return;
      const pct = num(e.pctLife, r), flat = num(e.flat, r);
      const kind: HealKind = ctx.healKind ?? (ctx.kind === 'ultimate' ? 'ultimate' : 'card');
      for (let i = 0; i < w.actors.length; i++) {
        const t = w.actors[i];
        if ((e.target === 'party' || t === a) && isUp(t)) record(w.fx.healed, ctx.id, healActor(w, t, (t.maxLife * pct + flat) * derived(w, t).healMul * ctx.mul, kind));
      }
      return;
    }
    case 'mana':
      if (a && isUp(a)) gainMana(w, a, num(e.amount, r));
      return;
    case 'cooldown':
      if (a && !ctx.minion) reduceCooldown(w, a, e.which, num(e.seconds, r));
      return;
    case 'repeat': {
      const times = Math.max(1, Math.round(num(e.times, r)));
      const interval = num(e.interval, r);
      for (let i = 0; i < times; i++) schedule(w, ctx, e.do, i * interval, ctx.cast === true);
      return;
    }
    case 'seq':
      for (let i = 0; i < e.steps.length; i++) schedule(w, ctx, e.steps[i].do, num(e.steps[i].at, r), ctx.cast === true);
      return;
    case 'random': {
      const n = e.from.length;
      const pick = Math.min(n, Math.max(0, Math.round(num(e.pick, r))));
      if (pick === 0) return;
      // 겹치지 않게 고른다(부분 섞기)
      const order: number[] = [];
      for (let i = 0; i < n; i++) order.push(i);
      for (let i = 0; i < pick; i++) {
        const j = w.rngs.combat.int(i, n - 1);
        const t = order[i];
        order[i] = order[j];
        order[j] = t;
        runOne(w, ctx, e.from[order[i]]);
      }
      return;
    }
  }
}

/* ───────────────────────── 종류별 ───────────────────────── */

function runShot(w: SimWorld, ctx: SourceCtx, a: SimActor | undefined, e: Of<'shot'>): void {
  const r = ctx.rank;
  const d = a ? derived(w, a) : null;
  const count = Math.max(1, Math.min(SHOTS_PER_CAST, Math.round(num(e.count, r)) + (d ? d.projectiles : 0)));
  const sx = a ? a.x : ctx.tx, sy = a ? a.y : ctx.ty;
  const speed = num(e.speed, r), life = num(e.life, r);
  const spread = deg(num(e.spreadDeg, r));
  const pierce = num(e.pierce, r) + (d ? d.pierce : 0);
  const homing = deg(num(e.homingDeg, r));
  const bounce = Math.round(num(e.bounce, r));
  const volley = count > 1 || e.boomerang === true ? newVolley(w) : 0;
  const element = elementOf(e.hit);
  const name = e.vfx ?? 'shot';
  const reach = speed * life + 2;
  // 기준 방향과 유도 대상
  let base = ctx.angle;
  let target = 0;
  const buf = takeBuf();
  if (e.aim === 'aim') {
    const pt = { x: 0, y: 0 };
    aimPoint(w, ctx, sx, sy, pt);
    if (Math.hypot(pt.x - sx, pt.y - sy) > 0.05) base = Math.atan2(pt.y - sy, pt.x - sx);
  } else if (e.aim === 'target') {
    const p = anchor(w, ctx, 'target', 0);
    if (p !== null) {
      if (Math.hypot(p.x - sx, p.y - sy) > 0.05) base = Math.atan2(p.y - sy, p.x - sx);
      target = p.target ? p.target.id : 0;
    }
  } else if (e.aim === 'random') {
    const t = randomEnemy(w, sx, sy, reach);
    if (t) {
      base = Math.atan2(t.y - sy, t.x - sx);
      target = t.id;
    } else base = w.rngs.combat.next() * TAU;
  } else if (e.aim === 'nearest') {
    // 여러 발이면 가까운 적부터 한 발씩 나누어 겨눈다(모자라면 다시 처음부터)
    enemiesInCircle(w, sx, sy, reach, buf);
    sortNearest(buf, sx, sy, count);
    if (buf.length === 0) {
      const pt = { x: 0, y: 0 };
      aimPoint(w, ctx, sx, sy, pt);
      if (Math.hypot(pt.x - sx, pt.y - sy) > 0.05) base = Math.atan2(pt.y - sy, pt.x - sx);
    }
  }
  for (let i = 0; i < count; i++) {
    let angle: number;
    let tid = target;
    if (e.aim === 'ring') angle = base + (i * TAU) / count;
    else if (e.aim === 'nearest' && buf.length > 0) {
      const t = buf[i % buf.length];
      angle = Math.atan2(t.y - sy, t.x - sx) + (count > 1 && buf.length < count ? -spread / 2 + (spread * i) / (count - 1) : 0);
      tid = t.id;
    } else angle = base + (count > 1 ? -spread / 2 + (spread * i) / (count - 1) : 0);
    spawnShot(w, ctx, {
      x: sx, y: sy, angle, speed, radius: num(e.radius, r), life, element, vfx: name, hit: e.hit, pierce, homing, boomerang: e.boomerang === true, bounce, target: tid, volley,
      ...(e.onHit ? { onHit: e.onHit } : {}), ...(e.onEnd ? { onEnd: e.onEnd } : {}),
    });
  }
  giveBuf(buf);
}

/** 연쇄: 시작점을 뺀 jumps명까지, 같은 적은 한 번(docs/02-cards-b.md) */
function runChain(w: SimWorld, ctx: SourceCtx, a: SimActor | undefined, e: Of<'chain'>): void {
  const r = ctx.rank;
  const jumps = Math.max(0, Math.round(num(e.jumps, r)));
  const range = num(e.range, r);
  const falloff = clamp(num(e.falloff, r), 0, 1);
  const seen: number[] = [];
  let px: number, py: number;
  if (e.from === 'target') {
    const p = anchor(w, ctx, 'target', 0);
    if (p === null) return;
    px = p.x;
    py = p.y;
    if (ctx.target !== 0) seen.push(ctx.target);
  } else {
    px = a ? a.x : ctx.tx;
    py = a ? a.y : ctx.ty;
  }
  const element = elementOf(e.hit);
  const name = e.vfx ?? 'chain';
  let mul = 1;
  for (let i = 0; i < jumps; i++) {
    const next = nearestEnemy(w, px, py, range, seen);
    if (next === null) break;
    seen.push(next.id);
    vfx(w, name, px, py, element, undefined, Math.atan2(next.y - py, next.x - px), BURST_SEC, next.x, next.y);
    hitEnemy(w, ctx, next, e.hit, { x: px, y: py, mul });
    px = next.x;
    py = next.y;
    mul *= 1 - falloff;
  }
}

/** 낙하: 자리를 시작 순간에 정하고 interval마다 하나씩 떨어진다. 적 자리가 모자라면 처음부터 다시 돈다(적이 없으면 그 발은 사라진다) */
function runStrike(w: SimWorld, ctx: SourceCtx, a: SimActor | undefined, e: Of<'strike'>): void {
  const r = ctx.rank;
  const count = Math.max(1, Math.min(SHOTS_PER_CAST, Math.round(num(e.count, r))));
  const radius = num(e.radius, r) * areaOf(w, ctx, a);
  const spread = num(e.spread, r);
  const delay = num(e.delay, r), interval = num(e.interval, r);
  const name = e.vfx ?? 'strike';
  const onHit = e.onHit ?? null;
  const ox = a ? a.x : ctx.tx, oy = a ? a.y : ctx.ty;
  const lim = w.halfSize - 0.5;
  const rng = w.rngs.combat;
  const buf = takeBuf();
  let fixed: { x: number; y: number } | null = null;
  if (e.target === 'marked') {
    const pt = { x: 0, y: 0 };
    aimPoint(w, ctx, ox, oy, pt);
    markedEnemies(w, pt.x, pt.y, SEARCH, count, buf);
  } else if (e.target === 'nearest') {
    enemiesInCircle(w, ox, oy, SEARCH, buf);
    sortNearest(buf, ox, oy, count);
  } else if (e.target === 'random') {
    enemiesInCircle(w, ox, oy, SEARCH, buf);
    sortNearest(buf, ox, oy);
    // 무작위 순서로 섞는다(같은 적이 이어지지 않게)
    for (let i = buf.length - 1; i > 0; i--) {
      const j = rng.int(0, i);
      const t = buf[i];
      buf[i] = buf[j];
      buf[j] = t;
    }
  } else {
    fixed = anchor(w, ctx, e.target, radius);
    if (fixed === null) {
      giveBuf(buf);
      return;
    }
  }
  if (fixed === null && buf.length === 0) {
    giveBuf(buf);
    return;
  }
  for (let i = 0; i < count; i++) {
    let x: number, y: number;
    if (fixed !== null) {
      x = fixed.x;
      y = fixed.y;
    } else {
      const t = buf[i % buf.length];
      x = t.x;
      y = t.y;
    }
    if (spread > 0) {
      const ang = rng.next() * TAU, dist = spread * Math.sqrt(rng.next());
      x = clamp(x + Math.cos(ang) * dist, -lim, lim);
      y = clamp(y + Math.sin(ang) * dist, -lim, lim);
    }
    scheduleHit(w, ctx, 'circle', x, y, e.hit, delay + i * interval, { radius, vfx: name, ...(onHit !== null ? { onHit } : {}) });
  }
  giveBuf(buf);
}

/** 폭발: 발동의 대상 자리. chain은 자기 연쇄 깊이(최대 limits.explodeChain)이고 한 연쇄에서 같은 적은 한 번(판정집 11) */
function runExplode(w: SimWorld, ctx: SourceCtx, a: SimActor | undefined, e: Of<'explode'>): void {
  const r = ctx.rank;
  if (e.chance !== undefined && !w.rngs.combat.chance(num(e.chance, r))) return;
  const maxChain = Math.min(Math.round(num(e.chain, r)), ACTIONS.limits.explodeChain);
  if (ctx.chain > maxChain) return;
  let x: number, y: number;
  if (ctx.hasSpot) {
    x = ctx.tx;
    y = ctx.ty;
  } else {
    const t = ctx.target !== 0 ? enemyById(w, ctx.target) : undefined;
    if (t && aliveEnemy(t)) {
      x = t.x;
      y = t.y;
    } else {
      x = a ? a.x : ctx.tx;
      y = a ? a.y : ctx.ty;
    }
  }
  const radius = num(e.radius, r) * areaOf(w, ctx, a);
  const visited = ctx.visited ?? [];
  const c = forkCtx(ctx);
  c.chain = ctx.chain + 1;
  c.visited = visited;
  const buf = takeBuf();
  enemiesInCircle(w, x, y, radius, buf);
  sortNearest(buf, x, y);
  for (let i = 0; i < buf.length; i++) {
    const en = buf[i];
    if (visited.includes(en.id)) continue;
    visited.push(en.id);
    hitEnemy(w, c, en, e.hit, { x, y });
  }
  giveBuf(buf);
  strikeCircle(w, ctx.owner, ctx.cause, x, y, radius);
  vfx(w, e.vfx ?? 'explode', x, y, elementOf(e.hit), radius, undefined, BURST_SEC);
}

/** 처형: 일반·원거리·특별·소환물을 끝낸다. 정예·보스에게는 eliteHit만(판정집 5) */
function runExecute(w: SimWorld, ctx: SourceCtx, a: SimActor | undefined, e: Of<'execute'>): void {
  const r = ctx.rank;
  const radius = num(e.radius, r) * areaOf(w, ctx, a);
  const p = anchor(w, ctx, e.at, radius);
  if (p === null) return;
  const below = num(e.below, r);
  const buf = takeBuf();
  enemiesInCircle(w, p.x, p.y, radius, buf);
  let n = 0;
  for (let i = 0; i < buf.length; i++) {
    const en = buf[i];
    const tough = en.boss || isEliteLike(en);
    if (tough ? e.eliteHit !== undefined : EXECUTABLE.has(en.role) && en.hp <= en.maxHp * below) buf[n++] = en;
  }
  buf.length = n;
  sortNearest(buf, p.x, p.y, e.max === undefined ? Infinity : num(e.max, r));
  for (let i = 0; i < buf.length; i++) {
    const en = buf[i];
    if (en.boss || isEliteLike(en)) {
      if (e.eliteHit) hitEnemy(w, ctx, en, e.eliteHit, { x: p.x, y: p.y });
      continue;
    }
    const res = dealFlat(w, en, en.hp + en.shield, 'physical', { by: ctx.owner, tag: ctx.tag, depth: ctx.depth, cause: ctx.cause, raw: true, x: p.x, y: p.y, chain: ctx.chain, visited: ctx.visited });
    if (res !== null) record(w.fx.dealt, ctx.id, res.amount);
    vfx(w, 'execute', en.x, en.y, 'physical', en.radius, undefined, BURST_SEC);
  }
  giveBuf(buf);
}
