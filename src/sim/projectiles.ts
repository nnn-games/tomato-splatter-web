// 투사체·파동·장판·궤도·덫: 영웅 편과 적 편의 생성(수량 상한·빈 객체 재사용)과 한 단계의 이동·판정.
// 영웅 편은 effects.hitEnemy(= combat.dealHit + 출처 기록), 적 편은 combat.hurtActor(투사체·장판은 몸의 절반이 걸쳐야 맞는다).
import type { BuffSpec, Effect, Element, HazardSpec, Hit, StatusApply } from '@/core/contracts';
import { ELEMENTS } from '@/core/contracts';
import { angleDiff } from '@/core/util';
import { ACTIONS } from '@/data/index';
import { strikeCircle, strikeLine } from './arenaRules';
import { healActor, hurtActor } from './combat';
import { hitEnemy, record, runAtEnemy, runAtSpot } from './effects';
import type { AttackKind, SimActor, SimEnemy, SimOrbit, SimProjectile, SimTrap, SimWorld, SimZone, SourceCtx } from './internal';
import { actorById, aliveEnemy, emit, enemyById, forkCtx, hittable, isEliteLike, isUp, nextId } from './internal';
import { actorInCircle, actorOnSegment, clampBody, distToSegment, enemiesInCircle, enemiesOnSegment, giveBuf, insideArena, nearestActor, nearestEnemy, sortNearest, takeBuf } from './spatial';
import { derived } from './stats';
import { addBuff, applyStatus, applyStatusToActor } from './status';

export interface ShotInit {
  x: number; y: number; angle: number; speed: number; radius: number; life: number; element: Element; vfx: string; hit: Hit; pierce?: number; /** 라디안/초 */ homing?: number; boomerang?: boolean; bounce?: number; target?: number; volley?: number; width?: number; maxHits?: number;
  onHit?: readonly Effect[]; onEnd?: readonly Effect[];
}
export interface EnemyShotInit { owner: number; x: number; y: number; angle: number; speed: number; radius: number; life: number; element: Element; vfx: string; dmg: number; attack: AttackKind; homing?: number; target?: number; status?: readonly StatusApply[]; width?: number; pierce?: number }
export interface ZoneInit { key: string; x: number; y: number; radius: number; duration: number; tick: number; element: Element; vfx: string; hit?: Hit; status?: readonly StatusApply[]; pull?: number; follow?: boolean; max?: number; delay?: number; healPct?: number; buff?: BuffSpec; onEnd?: readonly Effect[] }

/** 한 발동의 여러 발이 같은 적을 맞힌 기록. 부메랑은 나갈 때(out)와 돌아올 때(back)를 따로 센다 */
interface VolleyRt { out: number[]; back: number[]; live: number }
interface ProjRt { seq: number; volleys: Map<number, VolleyRt> }

declare module './internal' {
  interface SimWorld { proj: ProjRt }
  interface SimProjectile { /** 앞 단계의 자리. 그사이를 쓸고 지나간 구간으로 판정한다 */ px: number; py: number; /** 부메랑이 돌아오는 데 남은 최대 시간 */ back: number }
}

const EPS = 1e-6;
/** 터짐 연출의 길이(화면 힌트) */
export const BURST_SEC = 0.35;
/** 덫이 아닌 전장 물체(수정 등)가 있을 때만 물체 판정을 한다 */
const hasObjects = (w: SimWorld): boolean => w.objects.length > w.traps.length;
const elementIndex = (el: Element): number => ELEMENTS.indexOf(el);

export function initProjectiles(w: SimWorld): void {
  w.proj = { seq: 0, volleys: new Map() };
}

/** 새 묶음 번호. 한 발동의 여러 발이 함께 쓴다 */
export function newVolley(w: SimWorld): number {
  return ++w.proj.seq;
}
function volleyOf(w: SimWorld, id: number): VolleyRt {
  let v = w.proj.volleys.get(id);
  if (!v) {
    v = { out: [], back: [], live: 0 };
    w.proj.volleys.set(id, v);
  }
  return v;
}
/** 같은 묶음의 다른 발이 이미 그 적을 맞혔는가(기록도 한다) */
function volleyRepeat(w: SimWorld, p: SimProjectile, enemyId: number): boolean {
  if (p.volley === 0) return false;
  const v = volleyOf(w, p.volley);
  const list = p.returning ? v.back : v.out;
  if (list.includes(enemyId)) return true;
  list.push(enemyId);
  return false;
}
function retire(w: SimWorld, p: SimProjectile): void {
  p.gone = true;
  if (p.volley === 0) return;
  const v = w.proj.volleys.get(p.volley);
  if (v && --v.live <= 0) w.proj.volleys.delete(p.volley);
}

/* ───────────────────────── 생성 ───────────────────────── */

/** 동시 투사체 상한. 넘치면 가장 오래된 것부터 지운다(끝 효과 없음) */
function capProjectiles(w: SimWorld): void {
  const list = w.projectiles;
  if (list.length < ACTIONS.limits.projectiles) return;
  let live = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].gone) live++;
  for (let i = 0; i < list.length && live >= ACTIONS.limits.projectiles; i++) {
    if (list[i].gone) continue;
    retire(w, list[i]);
    live--;
  }
}

function takeProjectile(w: SimWorld): SimProjectile {
  const p = w._free.projectiles.pop();
  if (p) return p;
  return {
    id: 0, team: 'hero', x: 0, y: 0, vx: 0, vy: 0, radius: 0, life: 0, age: 0, vfx: '', element: 'physical', z: 0,
    owner: 0, ctx: null, _hit: null, _onHit: null, _onEnd: null, speed: 0, pierce: 0, homing: 0, boomerang: false, returning: false, bounce: 0, target: 0, hitIds: [], maxHits: 0, volley: 0, width: 0,
    dmg: 0, attack: 'shot', _status: null, gone: false, px: 0, py: 0, back: 0,
  };
}
function fillMotion(p: SimProjectile, x: number, y: number, angle: number, speed: number, radius: number, life: number): void {
  p.id = 0;
  p.x = x;
  p.y = y;
  p.px = x;
  p.py = y;
  p.vx = Math.cos(angle) * speed;
  p.vy = Math.sin(angle) * speed;
  p.speed = speed;
  p.radius = radius;
  p.life = life;
  p.age = 0;
  p.z = 0;
  p.returning = false;
  p.back = 0;
  p.hitIds.length = 0;
  p.gone = false;
}

/** 영웅 편 투사체·파동. ctx는 복사해 들고 있는다 */
export function spawnShot(w: SimWorld, ctx: SourceCtx, init: ShotInit): SimProjectile | null {
  if (!(init.life > 0) || !(init.speed > 0)) return null;
  capProjectiles(w);
  const p = takeProjectile(w);
  fillMotion(p, init.x, init.y, init.angle, init.speed, init.radius, init.life);
  p.id = nextId(w);
  p.team = 'hero';
  p.vfx = init.vfx;
  p.element = init.element;
  p.owner = ctx.owner;
  p.ctx = forkCtx(ctx);
  p._hit = init.hit;
  p._onHit = init.onHit ?? null;
  p._onEnd = init.onEnd ?? null;
  p.pierce = init.pierce ?? 0;
  p.homing = init.homing ?? 0;
  p.boomerang = init.boomerang === true;
  p.bounce = init.bounce ?? 0;
  p.target = init.target ?? 0;
  p.maxHits = init.maxHits ?? Infinity;
  p.volley = init.volley ?? 0;
  p.width = init.width ?? 0;
  p.dmg = 0;
  p.attack = 'shot';
  p._status = null;
  if (p.volley !== 0) volleyOf(w, p.volley).live++;
  w.projectiles.push(p);
  return p;
}

/** 적 편 투사체. 적 담당이 부른다(공격의 dmg는 다 곱한 한 발의 피해) */
export function spawnEnemyShot(w: SimWorld, init: EnemyShotInit): SimProjectile | null {
  if (!(init.life > 0) || !(init.speed > 0)) return null;
  capProjectiles(w);
  const p = takeProjectile(w);
  fillMotion(p, init.x, init.y, init.angle, init.speed, init.radius, init.life);
  p.id = nextId(w);
  p.team = 'enemy';
  p.vfx = init.vfx;
  p.element = init.element;
  p.owner = init.owner;
  p.ctx = null;
  p._hit = null;
  p._onHit = null;
  p._onEnd = null;
  p.pierce = init.pierce ?? 0;
  p.homing = init.homing ?? 0;
  p.boomerang = false;
  p.bounce = 0;
  p.target = init.target ?? 0;
  p.maxHits = Infinity;
  p.volley = 0;
  p.width = init.width ?? 0;
  p.dmg = init.dmg;
  p.attack = init.attack;
  p._status = init.status ?? null;
  w.projectiles.push(p);
  return p;
}

/** 장판 전체 상한. 넘치면 가장 오래된 것부터(끝 효과 없음) */
function capZones(w: SimWorld): void {
  const list = w.zones;
  if (list.length < ACTIONS.limits.zones) return;
  let live = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].gone) live++;
  for (let i = 0; i < list.length && live >= ACTIONS.limits.zones; i++) {
    if (list[i].gone) continue;
    list[i].gone = true;
    live--;
  }
}
function takeZone(w: SimWorld): SimZone {
  return w._free.zones.pop() ?? {
    id: 0, team: 'hero', x: 0, y: 0, radius: 0, left: 0, total: 0, age: 0, vfx: '', element: 'physical', delay: 0,
    key: '', owner: 0, ctx: null, tick: 0, tickLeft: 0, _hit: null, _status: null, pull: 0, follow: false, _onEnd: null, healPct: 0, _buff: null, dmg: 0, slow: 0, attack: 'hazard', gone: false,
  };
}

/** 영웅 편 장판. 같은 시전자의 같은 key는 max(기본 limits.zonesPerId)까지이고 넘치면 가장 오래된 것이 사라진다(판정집 1) */
export function spawnZone(w: SimWorld, ctx: SourceCtx, init: ZoneInit): SimZone | null {
  if (!(init.duration > 0) || !(init.radius > 0)) return null;
  const max = Math.max(1, Math.round(init.max ?? ACTIONS.limits.zonesPerId));
  let same = 0;
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.gone && z.team === 'hero' && z.owner === ctx.owner && z.key === init.key) same++;
  }
  for (let i = 0; i < w.zones.length && same >= max; i++) {
    const z = w.zones[i];
    if (z.gone || z.team !== 'hero' || z.owner !== ctx.owner || z.key !== init.key) continue;
    z.gone = true;
    same--;
  }
  capZones(w);
  const z = takeZone(w);
  z.id = nextId(w);
  z.team = 'hero';
  z.x = init.x;
  z.y = init.y;
  z.radius = init.radius;
  z.left = init.duration;
  z.total = init.duration;
  z.age = 0;
  z.vfx = init.vfx;
  z.element = init.element;
  z.delay = Math.max(0, init.delay ?? 0);
  z.key = init.key;
  z.owner = ctx.owner;
  z.ctx = forkCtx(ctx);
  z.tick = Math.max(0.05, init.tick);
  // 첫 틱은 한 주기 뒤(판정집 1)
  z.tickLeft = z.tick;
  z._hit = init.hit ?? null;
  z._status = init.status ?? null;
  z.pull = init.pull ?? 0;
  z.follow = init.follow === true;
  z._onEnd = init.onEnd ?? null;
  z.healPct = init.healPct ?? 0;
  z._buff = init.buff ?? null;
  z.dmg = 0;
  z.slow = 0;
  z.attack = 'hazard';
  z.gone = false;
  w.zones.push(z);
  return z;
}

/** 적·전장의 장판. dmg는 한 틱의 피해(배율을 다 곱한 값) */
export function spawnHazard(w: SimWorld, owner: number, x: number, y: number, spec: HazardSpec, dmg: number, delay: number, attack: AttackKind): SimZone | null {
  if (!(spec.duration > 0) || !(spec.radius > 0)) return null;
  capZones(w);
  const z = takeZone(w);
  z.id = nextId(w);
  z.team = 'enemy';
  z.x = x;
  z.y = y;
  z.radius = spec.radius;
  z.left = spec.duration;
  z.total = spec.duration;
  z.age = 0;
  z.vfx = spec.vfx ?? 'hazard';
  z.element = spec.element;
  z.delay = Math.max(0, delay);
  z.key = 'hazard';
  z.owner = owner;
  z.ctx = null;
  z.tick = Math.max(0.05, spec.tick);
  z.tickLeft = z.tick;
  z._hit = null;
  z._status = null;
  z.pull = 0;
  z.follow = false;
  z._onEnd = null;
  z.healPct = 0;
  z._buff = null;
  z.dmg = dmg;
  z.slow = spec.slow ?? 0;
  z.attack = attack;
  z.gone = false;
  w.zones.push(z);
  return z;
}

/** 궤도 낱개들. 같은 시전자의 같은 key는 새것으로 바뀐다. 낱개들은 대상별 다음 타격 시각을 함께 쓴다(판정집 7) */
export function spawnOrbit(w: SimWorld, ctx: SourceCtx, key: string, count: number, radius: number, speed: number, size: number, hit: Hit, hitEvery: number, duration: number, vfx: string): SimOrbit[] {
  for (let i = 0; i < w.orbits.length; i++) {
    const o = w.orbits[i];
    if (o.owner === ctx.owner && o.key === key) o.gone = true;
  }
  const n = Math.max(1, Math.round(count));
  const a = actorById(w, ctx.owner);
  const cx = a ? a.x : ctx.tx, cy = a ? a.y : ctx.ty;
  const hitAt = new Map<number, number>();
  const c = forkCtx(ctx);
  const element = hit.element ?? 'physical';
  const out: SimOrbit[] = [];
  for (let i = 0; i < n; i++) {
    const angle = ctx.angle + (i * Math.PI * 2) / n;
    const o: SimOrbit = {
      id: nextId(w), x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius, size, vfx, element,
      key, owner: ctx.owner, ctx: c, angle, radius, speed, _hit: hit, hitEvery: Math.max(0.05, hitEvery), left: duration, total: duration, hitAt, gone: false,
    };
    w.orbits.push(o);
    out.push(o);
  }
  return out;
}

/** 덫. 한 사람의 덫은 limits.trapsPerActor까지이고 넘치면 오래된 것부터 사라진다(판정집 3) */
export function spawnTrap(w: SimWorld, ctx: SourceCtx, x: number, y: number, radius: number, trigger: number, arm: number, life: number, hit: Hit, onTrigger: readonly Effect[] | null, vfx: string): SimTrap | null {
  if (!(life > 0)) return null;
  let mine = 0;
  for (let i = 0; i < w.traps.length; i++) if (!w.traps[i].gone && w.traps[i].owner === ctx.owner) mine++;
  for (let i = 0; i < w.traps.length && mine >= ACTIONS.limits.trapsPerActor; i++) {
    const t = w.traps[i];
    if (t.gone || t.owner !== ctx.owner) continue;
    t.gone = true;
    mine--;
  }
  const element = hit.element ?? 'physical';
  const armed = arm <= 0;
  const t: SimTrap = {
    id: nextId(w), kind: 'trap', x, y, radius, phase: armed ? 1 : 0, hp: 0, active: armed, data: elementIndex(element),
    owner: ctx.owner, ctx: forkCtx(ctx), arm: Math.max(0, arm), left: life, trigger, _hit: hit, _onTrigger: onTrigger, vfx, gone: false,
  };
  w.traps.push(t);
  w.objects.push(t);
  return t;
}

/* ───────────────────────── 투사체의 한 단계 ───────────────────────── */

function turnToward(p: SimProjectile, tx: number, ty: number, maxTurn: number): void {
  const cur = Math.atan2(p.vy, p.vx);
  const want = Math.atan2(ty - p.y, tx - p.x);
  const d = angleDiff(cur, want);
  const a = cur + (Math.abs(d) <= maxTurn ? d : Math.sign(d) * maxTurn);
  p.vx = Math.cos(a) * p.speed;
  p.vy = Math.sin(a) * p.speed;
}

/** 끝난 자리에서 onEnd를 실행하고 지운다 */
function endShot(w: SimWorld, p: SimProjectile): void {
  if (p.gone) return;
  retire(w, p);
  if (p._onEnd !== null && p.ctx !== null) runAtSpot(w, p.ctx, p._onEnd, p.x, p.y);
}

function homingTarget(w: SimWorld, p: SimProjectile): SimEnemy | null {
  if (p.target !== 0) {
    const e = enemyById(w, p.target);
    if (e && hittable(e) && !p.hitIds.includes(e.id)) return e;
  }
  const reach = p.speed * Math.max(0.2, p.life - p.age) + 2;
  const e = nearestEnemy(w, p.x, p.y, reach, p.hitIds);
  p.target = e ? e.id : 0;
  return e;
}

/** 관통이 다하면 다른 적에게 튄다(번갯불 콩볶기). 튈 곳이 없으면 그 방향 그대로 날아간다 */
function bounceFrom(w: SimWorld, p: SimProjectile): void {
  p.bounce--;
  const reach = p.speed * Math.max(0.2, p.life - p.age) + 2;
  const e = nearestEnemy(w, p.x, p.y, reach, p.hitIds);
  if (!e) return;
  p.target = e.id;
  const a = Math.atan2(e.y - p.y, e.x - p.x);
  p.vx = Math.cos(a) * p.speed;
  p.vy = Math.sin(a) * p.speed;
}

function stepHeroShot(w: SimWorld, p: SimProjectile, dt: number): void {
  const ctx = p.ctx;
  if (ctx === null || p._hit === null) {
    retire(w, p);
    return;
  }
  if (p.returning) {
    const a = actorById(w, p.owner);
    p.back -= dt;
    if (!a || !isUp(a) || p.back <= 0) {
      endShot(w, p);
      return;
    }
    // 돌아올 때는 주인에게 곧장 향한다
    const dx = a.x - p.x, dy = a.y - p.y, d = Math.hypot(dx, dy);
    if (d <= a.radius + p.radius) {
      endShot(w, p);
      return;
    }
    p.vx = (dx / d) * p.speed;
    p.vy = (dy / d) * p.speed;
  } else if (p.homing > 0) {
    const e = homingTarget(w, p);
    if (e) turnToward(p, e.x, e.y, p.homing * dt);
  }
  p.px = p.x;
  p.py = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.age += dt;
  if (!insideArena(w, p.x, p.y)) {
    clampBody(w, p);
    if (p.boomerang && !p.returning) startReturn(w, p);
    else {
      endShot(w, p);
      return;
    }
  }
  hitEnemies(w, p, ctx, p._hit);
  if (p.gone) return;
  if (hasObjects(w)) {
    if (p.width > 0) {
      const nx = -p.vy / p.speed, ny = p.vx / p.speed, h = p.width / 2;
      strikeLine(w, p.owner, ctx.cause, p.x - nx * h, p.y - ny * h, p.x + nx * h, p.y + ny * h, p.radius);
    } else strikeCircle(w, p.owner, ctx.cause, p.x, p.y, p.radius);
  }
  if (!p.returning && p.age >= p.life) {
    if (p.boomerang) startReturn(w, p);
    else endShot(w, p);
  }
}

function startReturn(w: SimWorld, p: SimProjectile): void {
  p.returning = true;
  // 갈 때와 올 때 한 번씩(판정집 10)
  p.hitIds.length = 0;
  p.back = p.life + 1;
}

function hitEnemies(w: SimWorld, p: SimProjectile, ctx: SourceCtx, hit: Hit): void {
  const buf = takeBuf();
  if (p.width > 0) {
    // 파동: 앞면(진행 방향에 수직인 선분)이 이번 단계에 쓸고 간 띠
    const nx = -p.vy / p.speed, ny = p.vx / p.speed, h = p.width / 2;
    const mx = (p.x + p.px) / 2, my = (p.y + p.py) / 2;
    const half = Math.hypot(p.x - p.px, p.y - p.py) / 2 + p.radius;
    enemiesOnSegment(w, mx - nx * h, my - ny * h, mx + nx * h, my + ny * h, half, buf);
  } else enemiesOnSegment(w, p.px, p.py, p.x, p.y, p.radius, buf);
  if (buf.length > 1) sortNearest(buf, p.px, p.py);
  const knockAngle = Math.atan2(p.vy, p.vx);
  for (let i = 0; i < buf.length; i++) {
    const e = buf[i];
    if (p.hitIds.includes(e.id) || !hittable(e)) continue;
    if (p.hitIds.length >= p.maxHits) break;
    p.hitIds.push(e.id);
    const mul = volleyRepeat(w, p, e.id) ? ACTIONS.damage.volleyRepeatMul : 1;
    const res = hitEnemy(w, ctx, e, hit, { x: p.px, y: p.py, mul, knockAngle });
    if (res !== null && p._onHit !== null) runAtEnemy(w, ctx, p._onHit, e);
    if (p.width > 0) continue;
    if (p.pierce > 0) p.pierce--;
    else if (p.bounce > 0) {
      bounceFrom(w, p);
      break;
    } else {
      p.x = e.x;
      p.y = e.y;
      if (p.boomerang && !p.returning) {
        // 부메랑은 맞히면 바로 돌아온다
        startReturn(w, p);
        break;
      }
      endShot(w, p);
      break;
    }
  }
  giveBuf(buf);
}

function stepEnemyShot(w: SimWorld, p: SimProjectile, dt: number): void {
  if (p.homing > 0) {
    let t: SimActor | null | undefined = p.target !== 0 ? actorById(w, p.target) : null;
    if (!t || !isUp(t)) {
      t = nearestActor(w, p.x, p.y);
      p.target = t ? t.id : 0;
    }
    if (t) turnToward(p, t.x, t.y, p.homing * dt);
  }
  p.px = p.x;
  p.py = p.y;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.age += dt;
  if (!insideArena(w, p.x, p.y)) {
    retire(w, p);
    return;
  }
  const owner = enemyById(w, p.owner);
  const level = owner ? owner.level : w.areaLevel;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!isUp(a) || p.hitIds.includes(a.id)) continue;
    let touch: boolean;
    if (p.width > 0) {
      const nx = -p.vy / p.speed, ny = p.vx / p.speed, h = p.width / 2;
      touch = actorOnSegment(a, p.x - nx * h, p.y - ny * h, p.x + nx * h, p.y + ny * h, p.radius, 0.5);
    } else touch = distToSegment(a.x, a.y, p.px, p.py, p.x, p.y) <= p.radius + a.radius * 0.5;
    if (!touch) continue;
    const out = hurtActor(w, a, { amount: p.dmg, element: p.element, attack: p.attack, source: p.owner, x: p.x, y: p.y, level, ...(p._status !== null ? { status: p._status } : {}) });
    if (out === 'none') continue;
    p.hitIds.push(a.id);
    // 피했거나 무적이면 지나간다. 맞거나 막히면 관통이 다할 때 사라진다
    if (out === 'hit' || out === 'blocked') {
      if (p.pierce > 0) p.pierce--;
      else {
        retire(w, p);
        return;
      }
    }
  }
  if (p.age >= p.life) retire(w, p);
}

export function stepProjectiles(w: SimWorld, dt: number): void {
  const list = w.projectiles;
  // 단계 중에 생긴 것(onEnd·onHit)은 다음 단계부터 움직인다
  const n = list.length;
  for (let i = 0; i < n; i++) {
    const p = list[i];
    if (p.gone) continue;
    if (p.team === 'hero') stepHeroShot(w, p, dt);
    else stepEnemyShot(w, p, dt);
  }
}

/* ───────────────────────── 장판 ───────────────────────── */

/** 초당 끌기. 질량으로 나누고 정예 절반, 보스는 움직이지 않는다(판정집 4). 가운데를 지나치지 않는다 */
export function dragEnemy(w: SimWorld, e: SimEnemy, tx: number, ty: number, dist: number): void {
  const k = (e.boss ? ACTIONS.knock.bossMul : 1) * (isEliteLike(e) ? ACTIONS.knock.eliteMul : 1) / Math.max(0.1, e.mass);
  if (k <= 0) return;
  const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
  const room = d - e.radius * 0.5;
  if (room <= EPS) return;
  const step = Math.min(dist * k, room);
  e.x += (dx / d) * step;
  e.y += (dy / d) * step;
  clampBody(w, e);
}

function tickHeroZone(w: SimWorld, z: SimZone, ctx: SourceCtx): void {
  if (z._hit !== null || z._status !== null) {
    const buf = takeBuf();
    enemiesInCircle(w, z.x, z.y, z.radius, buf);
    for (let i = 0; i < buf.length; i++) {
      const e = buf[i];
      if (z._hit !== null) hitEnemy(w, ctx, e, z._hit, { x: z.x, y: z.y });
      if (z._status !== null && aliveEnemy(e)) for (let k = 0; k < z._status.length; k++) applyStatus(w, ctx, e, z._status[k]);
    }
    giveBuf(buf);
    if (z._hit !== null && hasObjects(w)) strikeCircle(w, z.owner, ctx.cause, z.x, z.y, z.radius);
  }
  if (z.healPct > 0 || z._buff !== null) {
    for (let i = 0; i < w.actors.length; i++) {
      const a = w.actors[i];
      if (!actorInCircle(a, z.x, z.y, z.radius)) continue;
      if (z.healPct > 0) record(w.fx.healed, ctx.id, healActor(w, a, a.maxLife * z.healPct * ctx.mul * derived(w, a).healMul, 'zone'));
      if (z._buff !== null) addBuff(w, a, z._buff, ctx.rank, ctx);
    }
  }
}

function tickEnemyZone(w: SimWorld, z: SimZone): void {
  const owner = z.owner !== 0 ? enemyById(w, z.owner) : undefined;
  const level = owner ? owner.level : w.areaLevel;
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!actorInCircle(a, z.x, z.y, z.radius, 0.5)) continue;
    if (z.dmg > 0) hurtActor(w, a, { amount: z.dmg, element: z.element, attack: z.attack, source: z.owner, x: z.x, y: z.y, level, periodic: true });
    // 장판의 둔화는 한 주기보다 조금 긴 한기로 건다. 중첩은 더하지 않고 시간만 채운다(영웅의 둔화는 한기 하나로 센다)
    if (z.slow > 0) {
      HAZARD_CHILL.power = z.slow;
      HAZARD_CHILL.duration = z.tick + SLOW_LINGER;
      applyStatusToActor(w, a, HAZARD_CHILL, z.owner, 0);
    }
  }
}
const SLOW_LINGER = 0.15;
const HAZARD_CHILL: { id: 'chill'; power: number; duration: number; stacks: number } = { id: 'chill', power: 0, duration: 0, stacks: 0 };

export function stepZones(w: SimWorld, dt: number): void {
  const list = w.zones;
  const n = list.length;
  for (let i = 0; i < n; i++) {
    const z = list[i];
    if (z.gone) continue;
    z.age += dt;
    if (z.delay > 0) {
      z.delay -= dt;
      if (z.delay > EPS) continue;
      z.delay = 0;
    }
    if (z.team === 'hero') {
      const ctx = z.ctx;
      if (ctx === null) {
        z.gone = true;
        continue;
      }
      if (z.follow) {
        const a = actorById(w, z.owner);
        if (a) {
          z.x = a.x;
          z.y = a.y;
        }
      }
      if (z.pull > 0) {
        const buf = takeBuf();
        enemiesInCircle(w, z.x, z.y, z.radius, buf);
        for (let k = 0; k < buf.length; k++) dragEnemy(w, buf[k], z.x, z.y, z.pull * dt);
        giveBuf(buf);
      }
      z.tickLeft -= dt;
      if (z.tickLeft <= EPS && z.left > EPS) {
        z.tickLeft += z.tick;
        tickHeroZone(w, z, ctx);
      }
      z.left -= dt;
      if (z.left <= EPS && !z.gone) {
        z.gone = true;
        // 수명이 다했을 때만. 그 안의 target은 장판의 자리다
        if (z._onEnd !== null) runAtSpot(w, ctx, z._onEnd, z.x, z.y);
      }
    } else {
      z.tickLeft -= dt;
      if (z.tickLeft <= EPS && z.left > EPS) {
        z.tickLeft += z.tick;
        tickEnemyZone(w, z);
      }
      z.left -= dt;
      if (z.left <= EPS) z.gone = true;
    }
  }
}

/* ───────────────────────── 궤도·덫 ───────────────────────── */

export function stepOrbits(w: SimWorld, dt: number): void {
  const list = w.orbits;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o.gone) continue;
    const a = actorById(w, o.owner);
    o.left -= dt;
    if (!a || o.left <= EPS) {
      o.gone = true;
      continue;
    }
    o.angle += o.speed * dt;
    o.x = a.x + Math.cos(o.angle) * o.radius;
    o.y = a.y + Math.sin(o.angle) * o.radius;
    if (!isUp(a)) continue;
    const buf = takeBuf();
    enemiesInCircle(w, o.x, o.y, o.size, buf);
    for (let k = 0; k < buf.length; k++) {
      const e = buf[k];
      const next = o.hitAt.get(e.id);
      if (next !== undefined && w.time < next - EPS) continue;
      o.hitAt.set(e.id, w.time + o.hitEvery);
      hitEnemy(w, o.ctx, e, o._hit, { x: a.x, y: a.y });
    }
    giveBuf(buf);
    if (hasObjects(w)) strikeCircle(w, o.owner, o.ctx.cause, o.x, o.y, o.size);
  }
}

function springTrap(w: SimWorld, t: SimTrap): void {
  t.gone = true;
  t.active = false;
  const buf = takeBuf();
  enemiesInCircle(w, t.x, t.y, t.radius, buf);
  for (let i = 0; i < buf.length; i++) hitEnemy(w, t.ctx, buf[i], t._hit, { x: t.x, y: t.y });
  giveBuf(buf);
  if (hasObjects(w)) strikeCircle(w, t.owner, t.ctx.cause, t.x, t.y, t.radius);
  emit(w, { e: 'vfx', name: t.vfx, x: t.x, y: t.y, radius: t.radius, dur: BURST_SEC, element: ELEMENTS[t.data] ?? 'physical' });
  // 그 안의 target은 덫의 자리다
  if (t._onTrigger !== null) runAtSpot(w, t.ctx, t._onTrigger, t.x, t.y);
}

export function stepTraps(w: SimWorld, dt: number): void {
  const list = w.traps;
  const n = list.length;
  for (let i = 0; i < n; i++) {
    const t = list[i];
    if (t.gone) continue;
    t.left -= dt;
    if (t.arm > 0) {
      t.arm -= dt;
      if (t.arm <= EPS) {
        t.arm = 0;
        t.phase = 1;
        t.active = true;
      }
    } else if (nearestEnemy(w, t.x, t.y, t.trigger) !== null) {
      springTrap(w, t);
      continue;
    }
    if (t.left <= EPS) {
      t.gone = true;
      t.active = false;
    }
  }
}

/** 적이 만든 투사체·장판을 없앤다. owner가 0이면 적 편 전부 */
export function clearEnemyOwned(w: SimWorld, owner: number): void {
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (!p.gone && p.team === 'enemy' && (owner === 0 || p.owner === owner)) retire(w, p);
  }
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (!z.gone && z.team === 'enemy' && (owner === 0 || z.owner === owner)) z.gone = true;
  }
}
