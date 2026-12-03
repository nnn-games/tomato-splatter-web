// 전장 고유 규칙 15종(docs/07-arenas.md): 물체의 상태와 주기, 영웅·적에게 주는 피해와 상태, 버프, 바닥의 힘(얼음·바람·톱니·밀물), 시야, 짝균열 이동, 피뢰침 충전·방전,
// 보스가 부르는 한 수(BOSS_RULE_MOVES), 보스의 큰 예고와 겹치면 0.8초 늦춤. 실험실에서 전장 규칙을 끄면 아무것도 하지 않는다.
import type { ArenaRule, BuffSpec, Element, StatusApply } from '@/core/contracts';
import { clamp, num } from '@/core/util';
import type { BossRuleMove } from '@/data/bosses';
import { BOSS_RODS_ONLY, enemyDamage, enemyLife, expectedHit, depthLife } from '@/data/index';
import { dealFlat, hurtActor } from './combat';
import { spawnEnemy } from './enemies';
import type { SimActor, SimEnemy, SimObject, SimTelegraph, SimWorld, Terrain } from './internal';
import { actorById, addTelegraph, aliveEnemy, emit, enemyById, hittable, isUp, newCause, nextId } from './internal';
import { distToSegment, enemiesInCircle, enemiesInRing, giveBuf, nearestActor, takeBuf } from './spatial';
import { addBuff, applyStatusFromWorld, applyStatusToActor } from './status';
import { roomForEnemy } from './waves';

/* ───────────────────────── 0. 공통 값 ───────────────────────── */

const TAU = Math.PI * 2;
/** 적에게: dmg × 0.3 × enemyLife × depthLife. 보스는 25%만 */
const ENV = { enemy: 0.3, boss: 0.25 } as const;
/** 보스의 큰 예고와 겹치는 규칙 예고는 한 번 이만큼 늦춘다 */
const BOSS_DELAY = 0.8;
/** 네 대각선(시계 방향: 왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래) */
const DIAG: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
/** 문 방향(북·동·남·서) */
const DOOR: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export const VENT = { ring: 0.55, warm: 1.2, tick: 0.5 } as const;
const ICE = { breakSec: 1.5, heroChill: 3, enemyStacks: 3, enemyFrictionMul: 2, randomCracks: 2 } as const;
const SAND = { ramp: 1 } as const;
const CRYSTAL = { ring: 0.62, radius: 1.3, shock: { id: 'shock', duration: 4, stacks: 1 } as StatusApply } as const;
const SEED = { every: 2, near: 8, far: 20, perWave: 6, radius: 0.8 } as const;
export const GEAR = { ring: 0.5, teethWidth: 1.2, teethEvery: 0.8, centerData: 4 } as const;
const MOON = { bell: 2 } as const;
/** 붉은 달 흡수의 초당 상한(최대 생명력 비율, 07 bloodmoon) */
export const MOON_LEECH_CAP = 0.06;
const GUST = { ramp: 0.2, inset: 3 } as const;
const TIDE = { fill: 2, drain: 2 } as const;
const BOLT = { rodRing: 0.5, pull: 9, charge: 12, discharge: 9, dischargeMul: 2, cool: 10, shock: { id: 'shock', duration: 4, stacks: 1 } as StatusApply, shock2: { id: 'shock', duration: 4, stacks: 2 } as StatusApply } as const;
const BONES = { maxPiles: 8, maxSkulls: 8, radius: 1.2, callRing: 4 } as const;
const RIFT = { ring: 0.55 } as const;
const TOME = { open: 8, near: 10, far: 20, apart: 14, reach: 1.6, yield: 5, fade: 0.6, tries: 24, margin: 4 } as const;
const STAR = { path: 6, crumbLife: 5, reach: 1.5, yield: 5, fall: 0.6, tail: 12, tailWidth: 1.2 } as const;
const BREW = { ring: 0.5, bubble: 2, buffEvery: 0.25, statusEvery: 1 } as const;

interface Strike { x: number; y: number; left: number; rod: number; discharge: boolean; beat: number }
interface Star { x: number; y: number; angle: number; left: number; mark: SimObject; fell: boolean }

export interface RuleRt {
  /** 규칙이 켜져 있는가(실험실) */ on: boolean;
  _rule: ArenaRule | null;
  /** 규칙 물체(덫 제외) */ objs: SimObject[];
  /** 다음 주기 사건까지 */ next: number;
  /** 이번 사건을 보스 예고 때문에 이미 늦췄는가 */ delayed: boolean;
  /** 분출구: 다음에 달아오를 번호와 그때까지 */ ventIdx: number; ventNext: number;
  /** 바람(모래·돌풍): 0 없음 · 1 예고 · 2 붊. 방향, 흐른 시간, 길이, 힘, 오르내림, 문 */ wind: number; windX: number; windY: number; windT: number; windDur: number; windForce: number; windRamp: number; windDoor: number;
  /** 붉은 달: 남은 시간, 종을 울렸는가 */ moonLeft: number; bell: boolean;
  /** 밀물: 0 없음 · 1 차오름 · 2 가득 · 3 빠짐. 벽, 흐른 시간, 가득 찬 길이 */ tide: number; tideSide: number; tideT: number; tideFull: number;
  /** 벼락 */ strikes: Strike[]; beat: number;
  /** 되돋는 싹: 다음 심기까지, 이 웨이브에 자란 수 */ seedNext: number; grown: number;
  /** 톱니: 반대로 도는 남은 시간, 이빨 시계, 판마다 흐름과 회전 */ reverse: number; teeth: number; flowX: number[]; flowY: number[]; turn: number[];
  /** 짝균열: 닫힌 남은 시간, 개체마다 다시 지날 수 있는 시각 */ riftClosed: number; riftCd: Map<number, number>; riftSweep: number;
  /** 별 */ stars: Star[];
  /** 탕약: 옮긴 횟수, 거품을 알렸는가, 버프·상태 시계 */ brewShift: number; bubbled: boolean; brewBuff: number; brewStatus: number;
  /** 고정 주기의 공용 시계(분출구 틱) */ tick: number;
}

declare module './internal' {
  interface SimWorld { rule: RuleRt }
}

const ruleOf = <K extends ArenaRule['r']>(w: SimWorld, r: K): Extract<ArenaRule, { r: K }> | null => {
  const rule = w.rule._rule;
  return w.rule.on && rule !== null && rule.r === r ? (rule as Extract<ArenaRule, { r: K }>) : null;
};

/* ───────────────────────── 1. 물체·피해 도구 ───────────────────────── */

function addObj(w: SimWorld, kind: string, x: number, y: number, radius: number, element: Element, data: number): SimObject {
  const o: SimObject = { id: nextId(w), kind, x, y, radius, phase: 0, hp: 0, active: false, data, t: 0, x2: 0, y2: 0, element, lastCause: 0, gone: false };
  w.objects.push(o);
  w.rule.objs.push(o);
  return o;
}
function sweepObjs(rt: RuleRt): void {
  let n = 0;
  for (let i = 0; i < rt.objs.length; i++) if (!rt.objs[i].gone) rt.objs[n++] = rt.objs[i];
  rt.objs.length = n;
}
const envEnemy = (w: SimWorld, mul: number): number => mul * ENV.enemy * enemyLife(w.areaLevel) * depthLife(w.wave);
const envHero = (w: SimWorld, mul: number): number => mul * enemyDamage(w.areaLevel, w.wave);
/** 환경에 터진 적은 마지막으로 때린 영웅의 처치(없으면 가장 가까운 영웅) */
function killerOf(w: SimWorld, e: SimEnemy): number {
  if (e.lastHitBy > 0 && actorById(w, e.lastHitBy)) return e.lastHitBy;
  return nearestActor(w, e.x, e.y)?.id ?? w.hero.id;
}
function hitEnemy(w: SimWorld, e: SimEnemy, amount: number, element: Element, cause: number, x: number, y: number, by = 0): void {
  if (!(amount > 0)) return;
  dealFlat(w, e, amount * (e.boss ? ENV.boss : 1), element, { by: by > 0 ? by : killerOf(w, e), tag: 'proc', depth: 1, cause, x, y });
}
/** 원 안의 적에게 피해와 상태. 돌려준 수는 맞은 적 */
function blastEnemies(w: SimWorld, x: number, y: number, radius: number, amount: number, element: Element, status: StatusApply | null, cause: number, by = 0): number {
  const buf = takeBuf();
  const n = enemiesInCircle(w, x, y, radius, buf);
  const weapon = expectedHit(w.areaLevel);
  for (let i = 0; i < n; i++) {
    const e = buf[i];
    if (!hittable(e)) continue;
    hitEnemy(w, e, amount, element, cause, x, y, by);
    if (status !== null && aliveEnemy(e)) applyStatusFromWorld(w, e, status, weapon);
  }
  giveBuf(buf);
  return n;
}
function hurtHeroesIn(w: SimWorld, x: number, y: number, radius: number, amount: number, element: Element, status?: readonly StatusApply[]): void {
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    if (!isUp(a)) continue;
    const dx = a.x - x, dy = a.y - y, r = radius + a.radius * 0.5;
    if (dx * dx + dy * dy > r * r) continue;
    hurtActor(w, a, { amount, element, attack: 'arena', source: 0, x, y, level: w.areaLevel, ...(status ? { status } : {}) });
  }
}

/** 보스의 큰 예고(원 6·선 10·부채꼴 90도 이상, 고리)가 떠 있는가 */
function bossBusy(w: SimWorld): boolean {
  if (w.bossId === null) return false;
  for (let i = 0; i < w.telegraphs.length; i++) {
    const t = w.telegraphs[i];
    if (t.gone || t.team !== 'enemy' || t.owner !== w.bossId || t.t >= t.dur) continue;
    if (t.shape === 'ring' || t.radius >= 6 || t.length >= 10 || t.arcDeg >= 90) return true;
  }
  return false;
}
/** 지금 예고를 시작해도 되는가. 보스 예고와 겹치면 한 번 늦춘다(false면 0.8초 뒤 다시) */
function clearToWarn(w: SimWorld): boolean {
  const rt = w.rule;
  if (!rt.delayed && bossBusy(w)) {
    rt.delayed = true;
    return false;
  }
  rt.delayed = false;
  return true;
}
function teleCircle(w: SimWorld, x: number, y: number, radius: number, dur: number, element: Element): SimTelegraph {
  const t = addTelegraph(w, 'enemy', 0, 'circle', x, y, dur, element);
  t.radius = radius;
  return t;
}
/** 거리를 재는 기준: 서 있는 영웅, 없으면 서 있는 동료 */
function focus(w: SimWorld): SimActor {
  if (isUp(w.hero)) return w.hero;
  for (const a of w.actors) if (isUp(a)) return a;
  return w.hero;
}
const inside = (w: SimWorld, v: number, margin: number): number => clamp(v, -w.halfSize + margin, w.halfSize - margin);

/* ───────────────────────── 2. 준비 ───────────────────────── */

export function initRule(w: SimWorld): void {
  const rule = w._arena.rule;
  w.rule = {
    on: w.lab.arenaRules, _rule: rule, objs: [], next: 0, delayed: false, ventIdx: 0, ventNext: 0,
    wind: 0, windX: 0, windY: 0, windT: 0, windDur: 0, windForce: 0, windRamp: 1, windDoor: 0, moonLeft: 0, bell: false,
    tide: 0, tideSide: 0, tideT: 0, tideFull: 0, strikes: [], beat: 0, seedNext: SEED.every, grown: 0,
    reverse: 0, teeth: GEAR.teethEvery, flowX: [], flowY: [], turn: [], riftClosed: 0, riftCd: new Map(), riftSweep: 0, stars: [],
    brewShift: 0, bubbled: false, brewBuff: 0, brewStatus: 0, tick: 0,
  };
  w.wind.x = 0;
  w.wind.y = 0;
  w.darkness = 0;
  w.enemyDmgMul = 1;
  w.arenaLeech = 0;
  const rt = w.rule;
  if (!rt.on) return;
  const H = w.halfSize;
  // 첫 발동은 판 시작 뒤 한 주기
  switch (rule.r) {
    case 'vents': {
      for (let i = 0; i < rule.count; i++) {
        const a = -Math.PI / 2 + (i * TAU) / rule.count;
        addObj(w, 'vent', Math.cos(a) * H * VENT.ring, Math.sin(a) * H * VENT.ring, rule.radius, rule.element, i);
      }
      rt.ventNext = rule.period - VENT.warm;
      break;
    }
    case 'crystals':
      for (let i = 0; i < rule.count; i++) {
        const a = (i * TAU) / rule.count + Math.PI / rule.count;
        const o = addObj(w, 'crystal', Math.cos(a) * H * CRYSTAL.ring, Math.sin(a) * H * CRYSTAL.ring, CRYSTAL.radius, rule.element, i);
        o.hp = rule.hp;
        o.active = true;
      }
      break;
    case 'gears':
      for (let i = 0; i < rule.count; i++) {
        const center = i === rule.count - 1 || i >= DIAG.length;
        const [sx, sy] = center ? [0, 0] : DIAG[i];
        addObj(w, 'gear', sx * H * GEAR.ring, sy * H * GEAR.ring, rule.radius, 'physical', center ? GEAR.centerData : i);
        rt.flowX.push(0);
        rt.flowY.push(0);
        rt.turn.push(0);
      }
      break;
    case 'bloodmoon':
      addObj(w, 'moonlight', 0, 0, H, 'physical', 0);
      rt.next = rule.period;
      break;
    case 'gusts':
      for (let k = 0; k < 4; k++) addObj(w, 'wind', DOOR[k][0] * (H - GUST.inset), DOOR[k][1] * (H - GUST.inset), 1, 'physical', k);
      rt.next = rule.period;
      break;
    case 'tide':
      addObj(w, 'tide', 0, 0, rule.band, 'cold', 0);
      rt.next = rule.period;
      break;
    case 'lightning':
      for (let k = 0; k < rule.rods; k++) {
        const [sx, sy] = DIAG[k % DIAG.length];
        const o = addObj(w, 'rod', sx * H * BOLT.rodRing, sy * H * BOLT.rodRing, 1, 'lightning', k);
        o.x2 = -1;
      }
      rt.next = rule.period;
      break;
    case 'rifts':
      for (let i = 0; i < rule.pairs; i++) {
        const a = (i * Math.PI) / rule.pairs + Math.PI / (rule.pairs * 2);
        const x = Math.cos(a) * H * RIFT.ring, y = Math.sin(a) * H * RIFT.ring;
        const p = addObj(w, 'rift', x, y, rule.radius, 'physical', i);
        const q = addObj(w, 'rift', -x, -y, rule.radius, 'physical', i);
        p.x2 = q.x;
        p.y2 = q.y;
        q.x2 = p.x;
        q.y2 = p.y;
        p.active = q.active = true;
      }
      break;
    case 'brew':
      for (let k = 0; k < rule.pools.length; k++) {
        const [sx, sy] = DIAG[k % DIAG.length];
        addObj(w, 'brew', sx * H * BREW.ring, sy * H * BREW.ring, rule.pools[k].radius, rule.pools[k].element, k);
      }
      rt.next = rule.period;
      break;
    case 'ice':
    case 'sand':
    case 'tomes':
    case 'stars':
      rt.next = rule.period;
      break;
    case 'regrowth':
    case 'bones':
      break;
  }
}

export function onWaveStart(w: SimWorld): void {
  const rt = w.rule;
  if (!rt.on) return;
  const rule = rt._rule;
  if (rule?.r === 'gears' && w.flow === 'wave') emit(w, { e: 'arena', what: 'gear.turn', x: 0, y: 0, radius: rule.radius });
  rt.grown = 0;
  rt.seedNext = SEED.every;
}

/** 씨앗·뼈 무더기는 웨이브 끝을 막지 않고 사라진다 */
export function onWaveEnd(w: SimWorld): void {
  const rt = w.rule;
  if (!rt.on) return;
  for (const o of rt.objs) if (o.kind === 'seed' || o.kind === 'bones') o.gone = true;
  sweepObjs(rt);
}

/* ───────────────────────── 3. 한 단계 ───────────────────────── */

export function stepRule(w: SimWorld, dt: number): void {
  const rt = w.rule;
  if (!rt.on || rt._rule === null) return;
  const rule = rt._rule;
  switch (rule.r) {
    case 'vents': stepVents(w, rule, dt); break;
    case 'ice': stepIce(w, rule, dt); break;
    case 'sand': stepSand(w, rule, dt); break;
    case 'crystals': stepCrystals(w, rule, dt); break;
    case 'regrowth': stepRegrowth(w, rule, dt); break;
    case 'gears': stepGears(w, rule, dt); break;
    case 'bloodmoon': stepMoon(w, rule, dt); break;
    case 'gusts': stepGusts(w, rule, dt); break;
    case 'tide': stepTide(w, rule, dt); break;
    case 'lightning': stepLightning(w, rule, dt); break;
    case 'bones': stepBones(w, rule, dt); break;
    case 'rifts': stepRifts(w, rule, dt); break;
    case 'tomes': stepTomes(w, rule, dt); break;
    case 'stars': stepStars(w, rule, dt); break;
    case 'brew': stepBrew(w, rule, dt); break;
  }
  sweepObjs(rt);
}

/* ── 풀무 숨 ── */

function warmVent(w: SimWorld, rule: Extract<ArenaRule, { r: 'vents' }>): void {
  const rt = w.rule;
  const vents = rt.objs.filter((o) => o.kind === 'vent');
  if (vents.length === 0) return;
  const o = vents[rt.ventIdx % vents.length];
  rt.ventIdx = (rt.ventIdx + 1) % vents.length;
  o.phase = 1e-3;
  o.t = 0;
  emit(w, { e: 'arena', what: 'vent.warn', x: o.x, y: o.y, radius: rule.radius });
}
function stepVents(w: SimWorld, rule: Extract<ArenaRule, { r: 'vents' }>, dt: number): void {
  const rt = w.rule;
  rt.ventNext -= dt;
  if (rt.ventNext <= 0) {
    if (clearToWarn(w)) {
      warmVent(w, rule);
      rt.ventNext += rule.period / Math.max(1, rule.count);
    } else rt.ventNext += BOSS_DELAY;
  }
  for (const o of rt.objs) {
    if (o.kind !== 'vent') continue;
    if (o.phase > 0 && !o.active) {
      o.phase = Math.min(1, o.phase + dt / VENT.warm);
      if (o.phase >= 1) {
        o.active = true;
        o.phase = 0;
        o.t = rule.active;
        o.x2 = 0;
        emit(w, { e: 'arena', what: 'vent.burst', x: o.x, y: o.y, radius: rule.radius });
      }
    }
    if (!o.active) continue;
    o.t -= dt;
    o.x2 -= dt;
    if (o.x2 <= 0) {
      o.x2 += VENT.tick;
      const cause = newCause(w);
      hurtHeroesIn(w, o.x, o.y, rule.radius, envHero(w, rule.dmg), rule.element, rule.status);
      if (rule.hurtsEnemies) {
        const buf = takeBuf();
        const n = enemiesInCircle(w, o.x, o.y, rule.radius, buf);
        const weapon = expectedHit(w.areaLevel);
        for (let i = 0; i < n; i++) {
          const e = buf[i];
          hitEnemy(w, e, envEnemy(w, rule.dmg), rule.element, cause, o.x, o.y);
          if (rule.status && aliveEnemy(e)) for (const s of rule.status) applyStatusFromWorld(w, e, s, weapon);
        }
        giveBuf(buf);
      }
    }
    if (o.t <= 0) o.active = false;
  }
}

/* ── 얼음 무도회 ── */

function crack(w: SimWorld, x: number, y: number, rule: Extract<ArenaRule, { r: 'ice' }>): void {
  const o = addObj(w, 'crack', inside(w, x, 2), inside(w, y, 2), rule.crackRadius, 'cold', 0);
  o.active = true;
  emit(w, { e: 'arena', what: 'ice.crack', x: o.x, y: o.y, radius: o.radius });
}
function stepIce(w: SimWorld, rule: Extract<ArenaRule, { r: 'ice' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    if (clearToWarn(w)) {
      rt.next += rule.period;
      const h = focus(w);
      const rng = w.rngs.arena;
      crack(w, h.x, h.y, rule);
      const m = rule.crackRadius;
      for (let i = 0; i < ICE.randomCracks; i++) crack(w, rng.range(-w.halfSize + m, w.halfSize - m), rng.range(-w.halfSize + m, w.halfSize - m), rule);
    } else rt.next += BOSS_DELAY;
  }
  for (const o of rt.objs) {
    if (o.kind !== 'crack' || !o.active) continue;
    o.phase = Math.min(1, o.phase + dt / ICE.breakSec);
    if (o.phase < 1) continue;
    o.active = false;
    o.gone = true;
    emit(w, { e: 'arena', what: 'ice.break', x: o.x, y: o.y, radius: o.radius });
    // 피해는 없다. 영웅은 한기 3초, 적은 한기 3중첩
    for (const a of w.actors) {
      if (!isUp(a) || Math.hypot(a.x - o.x, a.y - o.y) > o.radius + a.radius * 0.5) continue;
      applyStatusToActor(w, a, { id: 'chill', duration: ICE.heroChill, stacks: 1 }, 0, envHero(w, 1));
    }
    blastEnemies(w, o.x, o.y, o.radius, 0, 'cold', { id: 'chill', duration: ICE.heroChill, stacks: ICE.enemyStacks }, newCause(w));
  }
}

/* ── 모래 커튼·높은 바람 ── */

function startWind(w: SimWorld, x: number, y: number, force: number, dur: number, ramp: number, warn: number, door: number): void {
  const rt = w.rule;
  rt.windX = x;
  rt.windY = y;
  rt.windForce = force;
  rt.windDur = dur;
  rt.windRamp = ramp;
  rt.windDoor = door;
  rt.windT = -warn;
  rt.wind = warn > 0 ? 1 : 2;
}
/** 바람을 한 단계 진행한다. 지금 세기의 비율(0~1)을 돌려준다 */
function stepWind(w: SimWorld, dt: number): number {
  const rt = w.rule;
  if (rt.wind === 0) return 0;
  rt.windT += dt;
  if (rt.wind === 1) {
    if (rt.windT < 0) return 0;
    rt.wind = 2;
  }
  if (rt.windT >= rt.windDur) {
    rt.wind = 0;
    w.wind.x = 0;
    w.wind.y = 0;
    return 0;
  }
  const r = Math.max(1e-3, rt.windRamp);
  const k = clamp(rt.windT / r, 0, 1) * clamp((rt.windDur - rt.windT) / r, 0, 1);
  w.wind.x = rt.windX * rt.windForce * k;
  w.wind.y = rt.windY * rt.windForce * k;
  return k;
}

function sandstorm(w: SimWorld, rule: Extract<ArenaRule, { r: 'sand' }>, dur: number): void {
  const a = w.rngs.arena.int(0, 7) * (Math.PI / 4);
  startWind(w, Math.cos(a), Math.sin(a), rule.force, dur, SAND.ramp, 0, 0);
  emit(w, { e: 'arena', what: 'sand.storm' });
}
function stepSand(w: SimWorld, rule: Extract<ArenaRule, { r: 'sand' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    rt.next += rule.period;
    sandstorm(w, rule, rule.duration);
  }
  // 시야는 바람과 같은 오르내림으로 1 − visibility까지 어두워진다
  w.darkness = (1 - rule.visibility) * stepWind(w, dt);
}

function gust(w: SimWorld, rule: Extract<ArenaRule, { r: 'gusts' }>, dur: number): void {
  const door = w.rngs.arena.int(0, 3);
  // 그 문에서 반대쪽으로 분다
  startWind(w, -DOOR[door][0], -DOOR[door][1], rule.force, dur, GUST.ramp, rule.warn, door);
  const rt = w.rule;
  const flag = rt.objs.find((o) => o.kind === 'wind' && o.data === door);
  emit(w, { e: 'arena', what: 'gust.warn', x: flag?.x ?? 0, y: flag?.y ?? 0 });
}
function stepGusts(w: SimWorld, rule: Extract<ArenaRule, { r: 'gusts' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    if (clearToWarn(w)) {
      rt.next += rule.period;
      gust(w, rule, rule.duration);
    } else rt.next += BOSS_DELAY;
  }
  const was = rt.wind;
  stepWind(w, dt);
  if (was === 1 && rt.wind === 2) emit(w, { e: 'arena', what: 'gust.blow', x: 0, y: 0 });
  for (const o of rt.objs) if (o.kind === 'wind') o.active = rt.wind === 2 && o.data === rt.windDoor;
}

/* ── 공명 수정 ── */

function burstCrystal(w: SimWorld, o: SimObject, rule: Extract<ArenaRule, { r: 'crystals' }>, by: number): void {
  o.hp = 0;
  o.active = false;
  o.t = rule.respawn;
  o.phase = 0;
  emit(w, { e: 'arena', what: 'crystal.break', x: o.x, y: o.y, radius: rule.burstRadius });
  // 적에게만. 깨진 수정의 폭발은 다른 수정을 깨지 않는다
  blastEnemies(w, o.x, o.y, rule.burstRadius, envEnemy(w, rule.burstDmg), rule.element, CRYSTAL.shock, newCause(w), by);
}
function stepCrystals(w: SimWorld, rule: Extract<ArenaRule, { r: 'crystals' }>, dt: number): void {
  for (const o of w.rule.objs) {
    if (o.kind !== 'crystal' || o.hp > 0) continue;
    o.t -= dt;
    o.phase = clamp(1 - o.t / rule.respawn, 0, 1);
    if (o.t <= 0) restoreCrystal(o, rule);
  }
}
function restoreCrystal(o: SimObject, rule: Extract<ArenaRule, { r: 'crystals' }>): void {
  o.hp = rule.hp;
  o.active = true;
  o.phase = 0;
  o.t = 0;
}

/* ── 되돋는 싹 ── */

function stepRegrowth(w: SimWorld, rule: Extract<ArenaRule, { r: 'regrowth' }>, dt: number): void {
  const rt = w.rule;
  let seeds = 0;
  for (const o of rt.objs) {
    if (o.kind !== 'seed' || o.gone) continue;
    // 밟으면 사라진다
    let stepped = false;
    for (const a of w.actors) if (isUp(a) && Math.hypot(a.x - o.x, a.y - o.y) <= SEED.radius + a.radius) stepped = true;
    if (stepped) {
      popSeed(w, o);
      continue;
    }
    // 동시 상한이 차면 자리가 날 때까지 다 자란 채 기다린다
    o.t = Math.max(0, o.t - dt);
    o.phase = clamp(1 - o.t / rule.growTime, 0, 1);
    if (o.t <= 0 && roomForEnemy(w)) {
      o.gone = true;
      rt.grown++;
      spawnEnemy(w, rule.enemy, o.x, o.y, { origin: 'rule', counted: w.flow === 'wave' });
      emit(w, { e: 'arena', what: 'regrow.bloom', x: o.x, y: o.y });
      continue;
    }
    seeds++;
  }
  // 일반 웨이브에만 2초마다 하나. 자라는 수는 웨이브당 perWave까지
  if (w.flow !== 'wave') return;
  rt.seedNext -= dt;
  if (rt.seedNext > 0) return;
  rt.seedNext += SEED.every;
  if (seeds >= rule.seeds || rt.grown + seeds >= SEED.perWave) return;
  const h = focus(w);
  const rng = w.rngs.arena;
  const a = rng.range(0, TAU), d = rng.range(SEED.near, SEED.far);
  const o = addObj(w, 'seed', inside(w, h.x + Math.cos(a) * d, 2), inside(w, h.y + Math.sin(a) * d, 2), SEED.radius, 'poison', 0);
  o.t = rule.growTime;
  o.active = true;
  emit(w, { e: 'arena', what: 'regrow.sprout', x: o.x, y: o.y });
}
function popSeed(w: SimWorld, o: SimObject): void {
  o.gone = true;
  emit(w, { e: 'arena', what: 'regrow.pop', x: o.x, y: o.y });
}

/* ── 톱니 바닥 ── */

function stepGears(w: SimWorld, rule: Extract<ArenaRule, { r: 'gears' }>, dt: number): void {
  const rt = w.rule;
  if (rt.reverse > 0) rt.reverse = Math.max(0, rt.reverse - dt);
  const rev = rt.reverse > 0 ? -1 : 1;
  // 반지름 절반의 접선 속도로 화살표 쪽 직선
  const speed = ((rule.turn * Math.PI) / 180) * rule.radius * 0.5;
  const turnRad = (rule.turn * Math.PI) / 180;
  let k = 0;
  for (const o of rt.objs) {
    if (o.kind !== 'gear') continue;
    const center = o.data === GEAR.centerData;
    let ang = center ? (w.wave % 4) * (Math.PI / 2) : Math.atan2(o.y, o.x) + Math.PI * 0.75;
    if (rev < 0) ang += Math.PI;
    rt.flowX[k] = Math.cos(ang) * speed;
    rt.flowY[k] = Math.sin(ang) * speed;
    rt.turn[k] = (center || o.data % 2 === 0 ? 1 : -1) * rev * turnRad;
    o.active = true;
    o.phase = rev;
    k++;
  }
  // 바깥 1.2스터드의 이빨이 문다
  rt.teeth -= dt;
  if (rt.teeth > 0) return;
  rt.teeth += GEAR.teethEvery;
  const cause = newCause(w);
  const buf = takeBuf();
  for (const o of rt.objs) {
    if (o.kind !== 'gear') continue;
    let bit = false;
    const inner = Math.max(0, o.radius - GEAR.teethWidth);
    for (const a of w.actors) {
      if (!isUp(a)) continue;
      const d = Math.hypot(a.x - o.x, a.y - o.y);
      if (d < inner || d > o.radius + a.radius * 0.5) continue;
      hurtActor(w, a, { amount: envHero(w, rule.dmg), element: 'physical', attack: 'arena', source: 0, x: o.x, y: o.y, level: w.areaLevel });
      bit = true;
    }
    const n = enemiesInRing(w, o.x, o.y, inner, o.radius, buf);
    for (let i = 0; i < n; i++) {
      hitEnemy(w, buf[i], envEnemy(w, rule.dmg), 'physical', cause, o.x, o.y);
      bit = true;
    }
    if (bit) emit(w, { e: 'arena', what: 'gear.hit', x: o.x, y: o.y, radius: o.radius });
  }
  giveBuf(buf);
}

/* ── 붉은 달 ── */

function moonRise(w: SimWorld, rule: Extract<ArenaRule, { r: 'bloodmoon' }>, dur: number): void {
  const rt = w.rule;
  rt.moonLeft = dur;
  rt.bell = false;
  w.enemyDmgMul = 1 + rule.enemyDamage;
  w.arenaLeech = rule.heroLeech;
  for (const o of rt.objs) if (o.kind === 'moonlight') o.active = true;
  emit(w, { e: 'arena', what: 'moon.rise' });
}
function stepMoon(w: SimWorld, rule: Extract<ArenaRule, { r: 'bloodmoon' }>, dt: number): void {
  const rt = w.rule;
  if (rt.moonLeft > 0) {
    rt.moonLeft -= dt;
    if (rt.moonLeft <= 0) {
      rt.moonLeft = 0;
      w.enemyDmgMul = 1;
      w.arenaLeech = 0;
      for (const o of rt.objs) if (o.kind === 'moonlight') o.active = false;
      emit(w, { e: 'arena', what: 'moon.fall' });
    }
  }
  rt.next -= dt;
  // 뜨기 2초 전에 종이 울린다
  if (!rt.bell && rt.next <= MOON.bell && rt.moonLeft <= 0) {
    rt.bell = true;
    emit(w, { e: 'sound', id: 'arena.moon.rise' });
  }
  if (rt.next <= 0) {
    rt.next += rule.period;
    moonRise(w, rule, rule.duration);
  }
}

/* ── 밀물과 썰물 ── */

function tideIn(w: SimWorld, full: number): void {
  const rt = w.rule;
  rt.tide = 1;
  rt.tideT = 0;
  rt.tideFull = full;
  rt.tideSide = w.rngs.arena.int(0, 3);
  for (const o of rt.objs) if (o.kind === 'tide') o.data = rt.tideSide;
  const [dx, dy] = DOOR[rt.tideSide];
  emit(w, { e: 'arena', what: 'tide.in', x: dx * w.halfSize * 0.7, y: dy * w.halfSize * 0.7 });
}
function stepTide(w: SimWorld, rule: Extract<ArenaRule, { r: 'tide' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    if (rt.tide === 0 && clearToWarn(w)) {
      rt.next += rule.period;
      tideIn(w, rule.duration);
    } else rt.next += BOSS_DELAY;
  }
  let fill = 0;
  if (rt.tide !== 0) {
    rt.tideT += dt;
    if (rt.tide === 1) {
      fill = rt.tideT / TIDE.fill;
      if (rt.tideT >= TIDE.fill) {
        rt.tide = 2;
        rt.tideT = 0;
        fill = 1;
      }
    } else if (rt.tide === 2) {
      fill = 1;
      if (rt.tideT >= rt.tideFull) {
        rt.tide = 3;
        rt.tideT = 0;
        const [dx, dy] = DOOR[rt.tideSide];
        emit(w, { e: 'arena', what: 'tide.out', x: dx * w.halfSize * 0.7, y: dy * w.halfSize * 0.7 });
      }
    } else {
      fill = 1 - rt.tideT / TIDE.drain;
      if (rt.tideT >= TIDE.drain) {
        rt.tide = 0;
        fill = 0;
      }
    }
  }
  for (const o of rt.objs) {
    if (o.kind !== 'tide') continue;
    o.phase = clamp(fill, 0, 1);
    o.active = o.phase > 0;
  }
}
/** 물에 잠긴 자리인가 */
function wet(w: SimWorld, rule: Extract<ArenaRule, { r: 'tide' }>, x: number, y: number): boolean {
  const rt = w.rule;
  if (rt.tide === 0) return false;
  let fill = 0;
  for (const o of rt.objs) if (o.kind === 'tide') fill = o.phase * rule.band;
  if (fill <= 0) return false;
  const H = w.halfSize;
  switch (rt.tideSide) {
    case 0: return y < -H + fill;
    case 1: return x > H - fill;
    case 2: return y > H - fill;
    default: return x < -H + fill;
  }
}

/* ── 벼락 신호 ── */

function rodsOnly(w: SimWorld): boolean {
  if (w.flow !== 'boss' || w.bossId === null) return false;
  const b = enemyById(w, w.bossId);
  return b !== undefined && aliveEnemy(b) && BOSS_RODS_ONLY.includes(b.def);
}
/** 낙하점에서 9 안의 식지 않은 피뢰침(보스 예외면 언제나 가장 가까운 것) */
function pullRod(w: SimWorld, x: number, y: number, always: boolean): SimObject | null {
  let best: SimObject | null = null;
  let bd = always ? Infinity : BOLT.pull;
  for (const o of w.rule.objs) {
    if (o.kind !== 'rod' || (!always && o.phase < 0)) continue;
    const d = Math.hypot(o.x - x, o.y - y);
    if (d <= bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}
function queueStrike(w: SimWorld, rule: Extract<ArenaRule, { r: 'lightning' }>, x: number, y: number, rod: SimObject | null): void {
  const rt = w.rule;
  const s: Strike = { x, y, left: rule.warn, rod: -1, discharge: false, beat: rt.beat };
  if (rod) {
    s.x = rod.x;
    s.y = rod.y;
    s.rod = rod.data;
    // 이 박자에 처음 받는 충전된 피뢰침은 방전한다
    const first = !rt.strikes.some((o) => o.beat === rt.beat && o.rod === rod.data);
    s.discharge = first && rod.active;
  }
  rt.strikes.push(s);
  teleCircle(w, s.x, s.y, s.discharge ? BOLT.discharge : rule.radius, rule.warn, 'lightning');
  emit(w, { e: 'arena', what: 'bolt.warn', x: s.x, y: s.y, radius: s.discharge ? BOLT.discharge : rule.radius });
}
function beat(w: SimWorld, rule: Extract<ArenaRule, { r: 'lightning' }>): void {
  const rt = w.rule;
  rt.beat++;
  const always = rodsOnly(w);
  const h = focus(w);
  const rng = w.rngs.arena;
  const H = w.halfSize;
  // 하나는 영웅 자리, 나머지는 무작위 적 자리(없으면 무작위)
  for (let i = 0; i < rule.count; i++) {
    let x: number, y: number;
    if (i === 0) {
      x = h.x;
      y = h.y;
    } else {
      let pick: SimEnemy | null = null;
      let seen = 0;
      for (const e of w.enemies) {
        if (!hittable(e) || e.role === 'prism') continue;
        seen++;
        if (rng.int(1, seen) === 1) pick = e;
      }
      x = pick ? pick.x : rng.range(-H + 4, H - 4);
      y = pick ? pick.y : rng.range(-H + 4, H - 4);
    }
    queueStrike(w, rule, x, y, pullRod(w, x, y, always));
  }
}
function stepLightning(w: SimWorld, rule: Extract<ArenaRule, { r: 'lightning' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    if (clearToWarn(w)) {
      rt.next += rule.period;
      beat(w, rule);
    } else rt.next += BOSS_DELAY;
  }
  for (const o of rt.objs) {
    if (o.kind !== 'rod') continue;
    if (o.phase < 0) o.phase = Math.min(0, o.phase + dt);
    if (o.active) {
      o.t -= dt;
      if (o.t <= 0) o.active = false;
    }
  }
  let n = 0;
  for (let i = 0; i < rt.strikes.length; i++) {
    const s = rt.strikes[i];
    s.left -= dt;
    if (s.left > 0) {
      rt.strikes[n++] = s;
      continue;
    }
    land(w, rule, s);
  }
  rt.strikes.length = n;
}
function land(w: SimWorld, rule: Extract<ArenaRule, { r: 'lightning' }>, s: Strike): void {
  const rt = w.rule;
  const cause = newCause(w);
  const dmg = envEnemy(w, rule.dmg);
  const rod = s.rod >= 0 ? rt.objs.find((o) => o.kind === 'rod' && o.data === s.rod) ?? null : null;
  if (rod === null) {
    emit(w, { e: 'arena', what: 'bolt.strike', x: s.x, y: s.y, radius: rule.radius });
    hurtHeroesIn(w, s.x, s.y, rule.radius, envHero(w, rule.dmg), 'lightning');
    blastEnemies(w, s.x, s.y, rule.radius, dmg, 'lightning', BOLT.shock, cause);
    return;
  }
  // 피뢰침에 모인 벼락은 적만 친다. 한 박자에 한 피뢰침은 한 번만 받은 것으로 친다
  const counted = rod.x2 !== s.beat;
  rod.x2 = s.beat;
  if (counted && s.discharge && rod.active) {
    rod.active = false;
    rod.t = 0;
    rod.phase = -BOLT.cool;
    emit(w, { e: 'arena', what: 'bolt.strike', x: rod.x, y: rod.y, radius: BOLT.discharge });
    blastEnemies(w, rod.x, rod.y, BOLT.discharge, dmg * BOLT.dischargeMul, 'lightning', BOLT.shock2, cause);
    return;
  }
  emit(w, { e: 'arena', what: 'bolt.strike', x: rod.x, y: rod.y, radius: rule.radius });
  blastEnemies(w, rod.x, rod.y, rule.radius, dmg, 'lightning', BOLT.shock, cause);
  if (counted && rod.phase >= 0) {
    rod.active = true;
    rod.t = BOLT.charge;
  }
}

/* ── 두 번째 출석 ── */

function addPile(w: SimWorld, rule: Extract<ArenaRule, { r: 'bones' }>, x: number, y: number): void {
  let piles = 0;
  for (const o of w.rule.objs) if (o.kind === 'bones' && !o.gone) piles++;
  if (piles >= BONES.maxPiles) return;
  const o = addObj(w, 'bones', inside(w, x, 2), inside(w, y, 2), BONES.radius, 'physical', 0);
  o.t = rule.delay;
  o.active = true;
}
function stepBones(w: SimWorld, rule: Extract<ArenaRule, { r: 'bones' }>, dt: number): void {
  let skulls = -1;
  for (const o of w.rule.objs) {
    if (o.kind !== 'bones' || o.gone) continue;
    o.t -= dt;
    o.phase = clamp(1 - o.t / rule.delay, 0, 1);
    if (o.t > 0) continue;
    if (skulls < 0) {
      skulls = 0;
      for (const e of w.enemies) if (e.origin === 'rule' && e.def === rule.enemy && aliveEnemy(e)) skulls++;
    }
    // 이 규칙의 해골이 가득하면 자리가 날 때까지 덜그럭거린다
    if (skulls >= BONES.maxSkulls || !roomForEnemy(w)) continue;
    skulls++;
    o.gone = true;
    spawnEnemy(w, rule.enemy, o.x, o.y, { origin: 'rule', counted: w.flow === 'wave' });
    emit(w, { e: 'arena', what: 'bones.rise', x: o.x, y: o.y });
  }
}

/* ── 짝균열 ── */

function stepRifts(w: SimWorld, rule: Extract<ArenaRule, { r: 'rifts' }>, dt: number): void {
  const rt = w.rule;
  if (rt.riftClosed > 0) {
    rt.riftClosed -= dt;
    if (rt.riftClosed <= 0) {
      rt.riftClosed = 0;
      for (const o of rt.objs) if (o.kind === 'rift') {
        o.active = true;
        emit(w, { e: 'arena', what: 'rift.open', x: o.x, y: o.y, radius: o.radius });
      }
    }
    return;
  }
  rt.riftSweep -= dt;
  if (rt.riftSweep <= 0) {
    rt.riftSweep = rule.cooldown;
    for (const [id, at] of rt.riftCd) if (at <= w.time) rt.riftCd.delete(id);
  }
  const buf = takeBuf();
  for (const o of rt.objs) {
    if (o.kind !== 'rift' || !o.active) continue;
    for (const a of w.actors) {
      if (!isUp(a) || Math.hypot(a.x - o.x, a.y - o.y) > o.radius + a.radius * 0.5 || !ready(w, a.id)) continue;
      passActor(w, a, o, rule);
    }
    const n = enemiesInCircle(w, o.x, o.y, o.radius, buf);
    for (let i = 0; i < n; i++) {
      const e = buf[i];
      if (e.boss || !aliveEnemy(e) || !ready(w, e.id)) continue;
      passEnemy(w, e, o, rule);
    }
  }
  giveBuf(buf);
}
const ready = (w: SimWorld, id: number): boolean => (w.rule.riftCd.get(id) ?? -1) <= w.time;
/** 짝에서 같은 방향으로 이어 나온다 */
function exitOf(o: SimObject, vx: number, vy: number, px: number, py: number, body: number, out: { x: number; y: number }): void {
  let dx = vx, dy = vy, l = Math.hypot(dx, dy);
  if (l < 0.5) {
    dx = px - o.x;
    dy = py - o.y;
    l = Math.hypot(dx, dy);
  }
  if (l < 1e-4) {
    dx = -o.x2;
    dy = -o.y2;
    l = Math.hypot(dx, dy) || 1;
  }
  const r = o.radius + body + 0.3;
  out.x = o.x2 + (dx / l) * r;
  out.y = o.y2 + (dy / l) * r;
}
const EXIT = { x: 0, y: 0 };
function passActor(w: SimWorld, a: SimActor, o: SimObject, rule: Extract<ArenaRule, { r: 'rifts' }>): void {
  const mx = a.motion.kind !== 'none' ? a.motion.dirX * 10 : a.vx, my = a.motion.kind !== 'none' ? a.motion.dirY * 10 : a.vy;
  exitOf(o, mx, my, a.x, a.y, a.radius, EXIT);
  const dx = inside(w, EXIT.x, a.radius) - a.x, dy = inside(w, EXIT.y, a.radius) - a.y;
  a.x += dx;
  a.y += dy;
  // 도약은 시작·끝을 함께 옮겨 같은 곡선을 잇는다
  if (a.motion.kind === 'leap') {
    a.motion.x0 += dx;
    a.motion.y0 += dy;
    a.motion.x1 += dx;
    a.motion.y1 += dy;
  }
  for (const s of w.summons) {
    if (s.owner !== a.id || s.gone) continue;
    s.x = inside(w, s.x + dx, s.radius);
    s.y = inside(w, s.y + dy, s.radius);
  }
  w.rule.riftCd.set(a.id, w.time + rule.cooldown);
  emit(w, { e: 'arena', what: 'rift.pass', x: o.x, y: o.y, radius: o.radius });
}
function passEnemy(w: SimWorld, e: SimEnemy, o: SimObject, rule: Extract<ArenaRule, { r: 'rifts' }>): void {
  exitOf(o, e.vx + e.knockX, e.vy + e.knockY, e.x, e.y, e.radius, EXIT);
  const dx = inside(w, EXIT.x, e.radius) - e.x, dy = inside(w, EXIT.y, e.radius) - e.y;
  e.x += dx;
  e.y += dy;
  // 돌진·도약의 시작점과 목적지, 가려는 자리도 함께 옮긴다
  e.atkX0 += dx;
  e.atkY0 += dy;
  e.atkX1 += dx;
  e.atkY1 += dy;
  e.goalX += dx;
  e.goalY += dy;
  w.rule.riftCd.set(e.id, w.time + rule.cooldown);
  emit(w, { e: 'arena', what: 'rift.pass', x: o.x, y: o.y, radius: o.radius });
}

/* ── 펼친 책 ── */

function openBooks(w: SimWorld, rule: Extract<ArenaRule, { r: 'tomes' }>, count: number): void {
  const rt = w.rule;
  for (const o of rt.objs) if (o.kind.startsWith('tome_')) o.gone = true;
  const rng = w.rngs.arena;
  const h = focus(w);
  const picks: number[] = [];
  const n = Math.min(count, rule.buffs.length);
  while (picks.length < n) {
    const i = rng.int(0, rule.buffs.length - 1);
    if (!picks.includes(i)) picks.push(i);
  }
  const placed: { x: number; y: number }[] = [];
  for (const i of picks) {
    let x = 0, y = 0;
    for (let t = 0; t < TOME.tries; t++) {
      const a = rng.range(0, TAU), d = rng.range(TOME.near, TOME.far);
      x = inside(w, h.x + Math.cos(a) * d, TOME.margin);
      y = inside(w, h.y + Math.sin(a) * d, TOME.margin);
      if (placed.every((p) => Math.hypot(p.x - x, p.y - y) > TOME.apart)) break;
    }
    placed.push({ x, y });
    const o = addObj(w, rule.buffs[i].id, x, y, TOME.reach, 'physical', i);
    o.active = true;
    o.t = TOME.open;
    emit(w, { e: 'arena', what: 'tome.open', x, y });
  }
}
function stepTomes(w: SimWorld, rule: Extract<ArenaRule, { r: 'tomes' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    rt.next += rule.period;
    openBooks(w, rule, 2);
  }
  let read = false;
  for (const o of rt.objs) {
    if (!o.kind.startsWith('tome_')) continue;
    o.t -= dt;
    if (!o.active) {
      if (o.t <= 0) o.gone = true;
      continue;
    }
    if (o.t <= 0) {
      o.active = false;
      o.t = TOME.fade;
      continue;
    }
    if (read) continue;
    const a = taker(w, o.x, o.y, TOME.reach, TOME.yield);
    if (!a) continue;
    addBuff(w, a, rule.buffs[o.data], 1, null);
    emit(w, { e: 'arena', what: 'tome.page', x: a.x, y: a.y });
    read = true;
  }
  if (read) for (const o of rt.objs) if (o.kind.startsWith('tome_') && o.active) {
    o.active = false;
    o.t = TOME.fade;
  }
}
/** 닿은 사람. 동료는 영웅이 yield 안에 있으면 양보한다 */
function taker(w: SimWorld, x: number, y: number, reach: number, yieldDist: number): SimActor | null {
  const h = w.hero;
  const heroNear = isUp(h) && Math.hypot(h.x - x, h.y - y) <= yieldDist;
  for (const a of w.actors) {
    if (!isUp(a)) continue;
    if (a !== h && heroNear) continue;
    if (Math.hypot(a.x - x, a.y - y) <= reach + a.radius) return a;
  }
  return null;
}

/* ── 떨어지는 별 ── */

/** 반경 안에 적이 가장 많은 적의 자리. 같으면 영웅에 가까운 쪽. 알록달록이·황금은 세지 않는다. skip 둘레는 고르지 않는다 */
function crowd(w: SimWorld, radius: number, skip: readonly Star[]): SimEnemy | null {
  const h = focus(w);
  let best: SimEnemy | null = null;
  let bn = 0, bd = 0;
  const list = w.enemies;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!hittable(e) || e.role === 'special' || e.role === 'prism') continue;
    let near = false;
    for (const s of skip) if (Math.hypot(s.x - e.x, s.y - e.y) < radius) near = true;
    if (near) continue;
    let n = 0;
    for (let k = 0; k < list.length; k++) {
      const o = list[k];
      if (!hittable(o) || o.role === 'special' || o.role === 'prism') continue;
      const dx = o.x - e.x, dy = o.y - e.y, r = radius + o.radius;
      if (dx * dx + dy * dy <= r * r) n++;
    }
    const d = Math.hypot(e.x - h.x, e.y - h.y);
    if (n > bn || (n === bn && d < bd)) {
      best = e;
      bn = n;
      bd = d;
    }
  }
  return best;
}
function dropStar(w: SimWorld, rule: Extract<ArenaRule, { r: 'stars' }>): boolean {
  const rt = w.rule;
  const e = crowd(w, rule.radius, rt.stars);
  if (!e) return false;
  const angle = w.rngs.arena.range(0, TAU);
  const mark = addObj(w, 'star_mark', e.x, e.y, rule.radius, 'lightning', 0);
  mark.active = true;
  rt.stars.push({ x: e.x, y: e.y, angle, left: rule.warn, mark, fell: false });
  teleCircle(w, e.x, e.y, rule.radius, rule.warn, 'lightning');
  // 별길의 꼬리: 부스러기가 남을 방향
  const tail = addTelegraph(w, 'enemy', 0, 'line', e.x, e.y, rule.warn, 'lightning');
  tail.angle = angle;
  tail.length = STAR.tail;
  tail.width = STAR.tailWidth;
  return true;
}
function stepStars(w: SimWorld, rule: Extract<ArenaRule, { r: 'stars' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (rt.next <= 0) {
    if (clearToWarn(w)) {
      rt.next += rule.period;
      for (let i = 0; i < rule.count; i++) dropStar(w, rule);
    } else rt.next += BOSS_DELAY;
  }
  let n = 0;
  for (let i = 0; i < rt.stars.length; i++) {
    const s = rt.stars[i];
    s.left -= dt;
    s.mark.phase = clamp(1 - s.left / rule.warn, 0, 1);
    if (!s.fell && s.left <= STAR.fall) {
      s.fell = true;
      emit(w, { e: 'arena', what: 'star.fall', x: s.x, y: s.y, radius: rule.radius });
    }
    if (s.left > 0) {
      rt.stars[n++] = s;
      continue;
    }
    s.mark.gone = true;
    emit(w, { e: 'arena', what: 'star.land', x: s.x, y: s.y, radius: rule.radius });
    hurtHeroesIn(w, s.x, s.y, rule.radius, envHero(w, rule.dmg), 'lightning');
    blastEnemies(w, s.x, s.y, rule.radius, envEnemy(w, rule.dmg), 'lightning', null, newCause(w));
    const crumbs = Math.max(1, Math.floor(num(rule.leavesBuff.maxStacks, 1, 1)));
    for (let k = 0; k < crumbs; k++) {
      const o = addObj(w, 'star_shard', inside(w, s.x + Math.cos(s.angle) * STAR.path * k, 2), inside(w, s.y + Math.sin(s.angle) * STAR.path * k, 2), STAR.reach, 'lightning', k);
      o.active = true;
      o.t = STAR.crumbLife;
    }
  }
  rt.stars.length = n;
  for (const o of rt.objs) {
    if (o.kind !== 'star_shard' || o.gone) continue;
    o.t -= dt;
    if (o.t <= 0) {
      o.gone = true;
      continue;
    }
    const a = taker(w, o.x, o.y, STAR.reach, STAR.yield);
    if (!a) continue;
    addBuff(w, a, rule.leavesBuff, 1, null);
    o.gone = true;
    emit(w, { e: 'sound', id: 'pickup', x: o.x, y: o.y });
  }
}

/* ── 네 솥 ── */

function turnBrew(w: SimWorld, rule: Extract<ArenaRule, { r: 'brew' }>): void {
  const rt = w.rule;
  rt.brewShift = (rt.brewShift + 1) % rule.pools.length;
  rt.bubbled = false;
  let k = 0;
  for (const o of rt.objs) {
    if (o.kind !== 'brew') continue;
    // 종류가 시계 방향으로 한 칸 옮긴다: 자리 k에는 앞 자리의 종류가 온다
    const n = rule.pools.length;
    o.data = (((k - rt.brewShift) % n) + n) % n;
    o.element = rule.pools[o.data].element;
    o.radius = rule.pools[o.data].radius;
    emit(w, { e: 'arena', what: 'brew.burst', x: o.x, y: o.y, radius: o.radius });
    k++;
  }
}
function stepBrew(w: SimWorld, rule: Extract<ArenaRule, { r: 'brew' }>, dt: number): void {
  const rt = w.rule;
  rt.next -= dt;
  if (!rt.bubbled && rt.next <= BREW.bubble) {
    rt.bubbled = true;
    for (const o of rt.objs) if (o.kind === 'brew') emit(w, { e: 'arena', what: 'brew.bubble', x: o.x, y: o.y, radius: o.radius });
  }
  if (rt.next <= 0) {
    rt.next += rule.period;
    turnBrew(w, rule);
  }
  const progress = clamp(1 - rt.next / rule.period, 0, 1);
  for (const o of rt.objs) if (o.kind === 'brew') {
    o.phase = progress;
    o.active = true;
  }
  rt.brewBuff -= dt;
  if (rt.brewBuff <= 0) {
    rt.brewBuff += BREW.buffEvery;
    for (const o of rt.objs) {
      if (o.kind !== 'brew') continue;
      const spec: BuffSpec = rule.pools[o.data].heroBuff;
      for (const a of w.actors) if (isUp(a) && Math.hypot(a.x - o.x, a.y - o.y) <= o.radius) addBuff(w, a, spec, 1, null);
    }
  }
  rt.brewStatus -= dt;
  if (rt.brewStatus <= 0) {
    rt.brewStatus += BREW.statusEvery;
    for (const o of rt.objs) if (o.kind === 'brew') blastEnemies(w, o.x, o.y, o.radius, 0, o.element, rule.pools[o.data].enemyStatus, newCause(w));
  }
}

/* ───────────────────────── 4. 바닥 ───────────────────────── */

/** 그 자리의 바닥. out의 모든 값을 다시 채워 돌려준다 */
export function terrainAt(w: SimWorld, x: number, y: number, who: 'hero' | 'enemy', out: Terrain): Terrain {
  out.moveMul = 1;
  out.friction = 1;
  out.pushX = w.wind.x;
  out.pushY = w.wind.y;
  out.turn = 0;
  const rt = w.rule;
  if (!rt.on || rt._rule === null) return out;
  const rule = rt._rule;
  let actor: SimActor | null = null;
  if (who === 'hero') for (const a of w.actors) if (a.x === x && a.y === y) actor = a;
  switch (rule.r) {
    case 'ice': {
      // 공격·시전이 시작되면 마찰이 돌아와 선다. 휠윈드는 미끄러진다. 적은 관성을 절반만 받는다
      const k = actor?.action.kind;
      const anchored = k === 'basic' || k === 'heavy' || k === 'skill' || k === 'ultimate';
      out.friction = who === 'enemy' ? Math.min(1, rule.friction * ICE.enemyFrictionMul) : anchored ? 1 : rule.friction;
      break;
    }
    case 'gears': {
      if (actor !== null && actor.motion.kind === 'evade') break;
      let k = 0;
      for (const o of rt.objs) {
        if (o.kind !== 'gear') continue;
        const dx = x - o.x, dy = y - o.y;
        if (dx * dx + dy * dy <= o.radius * o.radius) {
          out.pushX += rt.flowX[k];
          out.pushY += rt.flowY[k];
          if (who === 'enemy') out.turn = rt.turn[k];
          break;
        }
        k++;
      }
      break;
    }
    case 'tide':
      if (wet(w, rule, x, y)) out.moveMul *= 1 - rule.slow;
      break;
  }
  return out;
}

/** 바닥에 놓인 전리품을 톱니판이 흘린다. 판 위면 true */
export function conveyor(w: SimWorld, x: number, y: number, out: { x: number; y: number }): boolean {
  const rt = w.rule;
  if (!rt.on || rt._rule?.r !== 'gears') return false;
  let k = 0;
  for (const o of rt.objs) {
    if (o.kind !== 'gear') continue;
    const dx = x - o.x, dy = y - o.y;
    if (dx * dx + dy * dy <= o.radius * o.radius) {
      out.x = rt.flowX[k];
      out.y = rt.flowY[k];
      return true;
    }
    k++;
  }
  return false;
}

/* ───────────────────────── 5. 물체 타격 ───────────────────────── */

/** 맞을 수 있는 물체(수정·씨앗·뼈 무더기). 같은 cause는 물체마다 한 번 */
function strikeObj(w: SimWorld, o: SimObject, by: number, cause: number): void {
  if (cause !== 0 && o.lastCause === cause) return;
  o.lastCause = cause;
  switch (o.kind) {
    case 'crystal': {
      const rule = ruleOf(w, 'crystals');
      if (!rule || o.hp <= 0) return;
      o.hp--;
      emit(w, { e: 'arena', what: 'crystal.hit', x: o.x, y: o.y });
      if (o.hp <= 0) burstCrystal(w, o, rule, by);
      return;
    }
    case 'seed':
      popSeed(w, o);
      return;
    case 'bones':
      o.gone = true;
      emit(w, { e: 'arena', what: 'bones.break', x: o.x, y: o.y });
      return;
  }
}
const struck = (o: SimObject): boolean => !o.gone && (o.kind === 'seed' || o.kind === 'bones' || (o.kind === 'crystal' && o.hp > 0));

/** 영웅 편의 타격 범위에 든 물체(수정·씨앗·뼈 무더기)를 친다. 같은 cause는 물체마다 한 번 */
export function strikeCircle(w: SimWorld, by: number, cause: number, x: number, y: number, radius: number): void {
  const rt = w.rule;
  if (!rt.on) return;
  for (let i = 0; i < rt.objs.length; i++) {
    const o = rt.objs[i];
    if (!struck(o)) continue;
    const r = radius + o.radius;
    if ((o.x - x) ** 2 + (o.y - y) ** 2 <= r * r) strikeObj(w, o, by, cause);
  }
}
export function strikeArc(w: SimWorld, by: number, cause: number, x: number, y: number, angle: number, arc: number, range: number): void {
  const rt = w.rule;
  if (!rt.on) return;
  for (let i = 0; i < rt.objs.length; i++) {
    const o = rt.objs[i];
    if (!struck(o)) continue;
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
    if (d > range + o.radius) continue;
    let diff = Math.atan2(dy, dx) - angle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    // 몸이 걸치면 맞는다
    const slack = d > 1e-3 ? Math.asin(Math.min(1, o.radius / d)) : Math.PI;
    if (arc >= TAU - 1e-6 || Math.abs(diff) <= arc / 2 + slack) strikeObj(w, o, by, cause);
  }
}
export function strikeLine(w: SimWorld, by: number, cause: number, x0: number, y0: number, x1: number, y1: number, halfWidth: number): void {
  const rt = w.rule;
  if (!rt.on) return;
  for (let i = 0; i < rt.objs.length; i++) {
    const o = rt.objs[i];
    if (struck(o) && distToSegment(o.x, o.y, x0, y0, x1, y1) <= halfWidth + o.radius) strikeObj(w, o, by, cause);
  }
}
/** 적의 폭발(부글이·폭발 변형)이 닿은 수정은 한 번에 깨진다 */
export function blastObjects(w: SimWorld, x: number, y: number, radius: number): void {
  const rule = ruleOf(w, 'crystals');
  if (!rule) return;
  for (const o of w.rule.objs) {
    if (o.kind !== 'crystal' || o.hp <= 0) continue;
    const r = radius + o.radius;
    if ((o.x - x) ** 2 + (o.y - y) ** 2 > r * r) continue;
    burstCrystal(w, o, rule, nearestActor(w, o.x, o.y)?.id ?? w.hero.id);
  }
}

/* ───────────────────────── 6. 보스의 부름과 죽음 ───────────────────────── */

/** 보스가 규칙을 부른다. 규칙이 다르거나 꺼져 있으면 아무 일도 없다. 주기가 있는 규칙은 부른 순간부터 다시 센다 */
export function callRule(w: SimWorld, call: BossRuleMove['call'], amount: number): void {
  const rt = w.rule;
  if (!rt.on || rt._rule === null) return;
  const rule = rt._rule;
  const n = Math.max(1, Math.round(amount));
  switch (call) {
    case 'nextVent':
      if (rule.r !== 'vents') return;
      for (let i = 0; i < n; i++) warmVent(w, rule);
      rt.ventNext = rule.period / Math.max(1, rule.count);
      return;
    case 'crack':
      if (rule.r !== 'ice') return;
      for (let i = 0; i < n; i++) crack(w, focus(w).x, focus(w).y, rule);
      rt.next = rule.period;
      return;
    case 'sandstorm':
      if (rule.r !== 'sand') return;
      sandstorm(w, rule, amount);
      rt.next = rule.period;
      return;
    case 'restoreCrystals':
      if (rule.r !== 'crystals') return;
      for (const o of rt.objs) if (o.kind === 'crystal' && o.hp <= 0) restoreCrystal(o, rule);
      return;
    case 'reverseGears':
      if (rule.r !== 'gears') return;
      rt.reverse = amount;
      emit(w, { e: 'arena', what: 'gear.turn', x: 0, y: 0, radius: rule.radius });
      return;
    case 'bloodmoon':
      if (rule.r !== 'bloodmoon') return;
      moonRise(w, rule, amount);
      rt.next = rule.period;
      return;
    case 'gust':
      if (rule.r !== 'gusts') return;
      gust(w, rule, amount);
      rt.next = rule.period;
      return;
    case 'tide':
      if (rule.r !== 'tide') return;
      tideIn(w, amount);
      rt.next = rule.period;
      return;
    case 'lightning': {
      if (rule.r !== 'lightning') return;
      rt.beat++;
      // 피뢰침에 벼락 n줄기: 영웅에게 가까운 피뢰침부터
      const h = focus(w);
      const rods = rt.objs.filter((o) => o.kind === 'rod').sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
      for (let i = 0; i < n && rods.length > 0; i++) queueStrike(w, rule, rods[i % rods.length].x, rods[i % rods.length].y, rods[i % rods.length]);
      rt.next = rule.period;
      return;
    }
    case 'bonePiles': {
      if (rule.r !== 'bones') return;
      const b = w.bossId !== null ? enemyById(w, w.bossId) : undefined;
      const cx = b ? b.x : focus(w).x, cy = b ? b.y : focus(w).y;
      const base = w.rngs.arena.range(0, TAU);
      for (let i = 0; i < n; i++) {
        const a = base + (i * TAU) / n;
        addPile(w, rule, cx + Math.cos(a) * BONES.callRing, cy + Math.sin(a) * BONES.callRing);
      }
      return;
    }
    case 'closeRifts':
      if (rule.r !== 'rifts') return;
      rt.riftClosed = amount;
      for (const o of rt.objs) if (o.kind === 'rift') o.active = false;
      return;
    case 'openTomes':
      if (rule.r !== 'tomes') return;
      openBooks(w, rule, Math.max(2, n));
      rt.next = rule.period;
      return;
    case 'stars':
      if (rule.r !== 'stars') return;
      for (let i = 0; i < n; i++) dropStar(w, rule);
      rt.next = rule.period;
      return;
    case 'turnBrew':
      if (rule.r !== 'brew') return;
      turnBrew(w, rule);
      rt.next = rule.period;
      return;
    case 'attack':
      return;
  }
}

/** 처치 순서 안에서 불린다: 뼈 무더기를 남긴다(소환물·특별·보스와 보스가 부른 것은 남기지 않는다) */
export function onEnemyDeath(w: SimWorld, e: SimEnemy): void {
  const rule = ruleOf(w, 'bones');
  if (!rule || e.boss || e.role === 'minion' || e.role === 'special' || e.role === 'prism' || e.origin === 'boss') return;
  if (w.bossId !== null && e.owner === w.bossId) return;
  if (w.rngs.arena.chance(rule.chance)) addPile(w, rule, e.x, e.y);
}
