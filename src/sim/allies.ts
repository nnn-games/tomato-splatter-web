// AI 동료와 소환물. 동료는 성격(bold·careful·support)별 성향으로 bot.pilot을 함께 쓰고, 영웅 곁의 대열·일으키기·전장 물체 양보·제 카드 고르기를 더한다.
// 소환물 네 움직임(SUMMON_DEFS: melee·ranged·orbit·guard)의 이동·공격, 수량 상한(묶음 max·한 사람 12·세계 24, 판정집 2), 골렘의 몸막이.
import type { AllySetup, CardDef, Hit, PlayerInput, Rng, School, WeaponClass } from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { stat } from '@/core/util';
import { ACTIONS, ALLY_RULES, SCHOOL_CARDS, SCHOOL_STAT, cardsOf, getCard, getSummon, openFusions } from '@/data/index';
import type { PilotOpts, PilotState, PilotTune } from './bot';
import { newPilot, pilot } from './bot';
import { hitEnemy } from './effects';
import type { SimActor, SimEnemy, SimSummon, SimWorld, SourceCtx } from './internal';
import { actorById, emit, forkCtx, hittable, isEliteLike, isUp, newCause, nextId } from './internal';
import { spawnShot } from './projectiles';
import { clampBody, enemiesInCircle, giveBuf, nearestEnemy, sortNearest, takeBuf } from './spatial';
import { refreshBuild } from './stats';

/* ───────────────────────── 1. 상태 ───────────────────────── */

type Style = AllySetup['style'];
/** _opts는 영웅을 가리키는 참조라 해시에서 뺀다 */
interface Brain { st: PilotState; _opts: PilotOpts }
export interface AlliesRt {
  /** 동료의 판단·카드 줄기. 적의 난수(ai)에서 갈라 두어 동료 수가 적의 굴림을 흔들지 않게 한다 */ rng: Rng;
  brains: Map<number, Brain>;
  /** 동료가 따라 고른 제시 수(cards의 closed) */ cardsSeen: number;
  /** 단계마다 한 번 하는 일(카드 따라 고르기)을 한 단계 */ tick: number;
}
declare module './internal' {
  interface SimWorld { ally: AlliesRt }
  interface SimSummon {
    /** 궤도형의 각도(라디안) */ ang: number;
    /** 공격 그림이 남은 시간 */ atk: number;
    /** 표적을 다시 찾기까지(초) */ seek: number;
  }
}

/** 동료 줄기의 소금 */
const ALLY_SALT = 0x8011;

/* ───────────────────────── 2. 성격 ───────────────────────── */

/** 성격별 손버릇. 피해 몫은 장비(ALLY_RULES.power)가 정하고 여기서는 움직임만 다르다 */
export const ALLY_TUNES: Readonly<Record<Style, PilotTune>> = {
  bold: {
    react: 0.24, notice: 0.8, rollShare: 0.6, perfect: false, aimError: 0.08, think: 0.15, comboDrop: 0.03, dropMul: 1.1, useChance: 0.85, manaReserve: 0.05,
    whirlAt: 2, potionAt: 0.4, retreatAt: 0.15, reach: 0.9, reviveSeek: ALLY_RULES.reviveSeek.bold, kite: 0, focus: 'elite', margin: 0.3, slack: 0.2,
  },
  careful: {
    react: 0.15, notice: 0.95, rollShare: 0.9, perfect: false, aimError: 0.05, think: 0.12, comboDrop: 0.02, dropMul: 1.1, useChance: 0.7, manaReserve: 0.25,
    whirlAt: 3, potionAt: 0.45, retreatAt: 0.4, reach: 0.85, reviveSeek: ALLY_RULES.reviveSeek.careful, kite: 2.4, focus: 'near', margin: 0.7, slack: 0.5,
  },
  support: {
    react: 0.2, notice: 0.88, rollShare: 0.75, perfect: false, aimError: 0.08, think: 0.14, comboDrop: 0.04, dropMul: 1.1, useChance: 0.75, manaReserve: 0.2,
    whirlAt: 3, potionAt: 0.45, retreatAt: 0.3, reach: 0.9, reviveSeek: ALLY_RULES.reviveSeek.support, kite: 0, focus: 'guard', margin: 0.5, slack: 0.35,
  },
};
/** 영웅에게서 벗어나지 않는 거리. 앞장은 멀리 나가고 돌봄은 곁에 붙는다 */
export const ALLY_LEASH: Readonly<Record<Style, number>> = { bold: 22, careful: 18, support: 9 };
/** 다른 사람과 몸 사이에 두는 간격 */
const SPACING = 1.6;

function brainOf(w: SimWorld, a: SimActor): Brain {
  let b = w.ally.brains.get(a.id);
  if (!b) {
    const style = a.style ?? 'bold';
    b = { st: newPilot(Math.floor(w.ally.rng.next() * 4294967296)), _opts: { anchor: w.hero, leash: ALLY_LEASH[style], protect: w.hero, spacing: SPACING, yieldPickups: true } };
    w.ally.brains.set(a.id, b);
  }
  return b;
}

export function initAllies(w: SimWorld): void {
  w.ally = { rng: w.rngs.ai.fork(ALLY_SALT), brains: new Map(), cardsSeen: w.cardsRt.closed, tick: -1 };
  for (const a of w.actors) if (a !== w.hero) brainOf(w, a);
}

/** 이 단계에 동료가 누를 것. world가 바로 복사하므로 같은 객체를 다시 써도 된다 */
export function allyInput(w: SimWorld, a: SimActor, dt: number): PlayerInput {
  const rt = w.ally;
  if (rt.tick !== w.tick) {
    rt.tick = w.tick;
    syncCards(w);
  }
  const b = brainOf(w, a);
  b._opts.anchor = w.hero;
  b._opts.protect = w.hero;
  return pilot(w, a, ALLY_TUNES[a.style ?? 'bold'], b.st, rt.rng, b._opts, dt);
}

/* ───────────────────────── 3. 동료의 카드 ───────────────────────── */

/** 무기 유형에 맞는 카드 꼬리표와 맞지 않는 꼬리표(data/cards의 tags) */
const WEAPON_FIT: Readonly<Record<WeaponClass, { good: readonly string[]; bad: readonly string[] }>> = {
  sword1h: { good: ['빠른 무기', '한손 무기', '검', '연속', '치명', '마무리'], bad: ['느린 무기', '도끼', '둔기'] },
  sword2h: { good: ['넓은 무기', '검', '돌진', '강공격'], bad: ['한손 무기', '빠른 무기', '도끼', '둔기', '짧은 사거리'] },
  axe1h: { good: ['빠른 무기', '한손 무기', '도끼', '짧은 사거리', '짧은 연속기', '과즙 흘림'], bad: ['느린 무기', '검', '둔기', '넓은 무기'] },
  axe2h: { good: ['넓은 무기', '느린 무기', '도끼', '휠윈드', '과즙 흘림', '처치'], bad: ['한손 무기', '빠른 무기', '검', '둔기'] },
  mace1h: { good: ['한손 무기', '둔기', '막기', '반격', '짧은 연속기', '기절'], bad: ['느린 무기', '검', '도끼', '넓은 무기'] },
  mace2h: { good: ['느린 무기', '둔기', '넓은 무기', '밀치기', '강공격'], bad: ['한손 무기', '빠른 무기', '검', '도끼'] },
};
/** 성격이 좋아하는 꼬리표 */
const STYLE_FIT: Readonly<Record<Style, readonly string[]>> = {
  bold: ['폭발', '돌진', '처치', '휠윈드', '강공격', '치명', '기본'],
  careful: ['구르기', '반격', '생존', '막기', '보호막', '방어', '이동'],
  support: ['회복', '소환', '장판', '생존', '보호막', '버티기', '끌기'],
};

/** 장비의 계열 성향이 가장 높은 계열. 같으면 계열 순서의 앞 */
export function mainSchool(a: SimActor): School {
  let best: School = SCHOOLS[0];
  let top = -Infinity;
  for (const s of SCHOOLS) {
    const v = stat(a.build.sheet, SCHOOL_STAT[s]);
    if (v > top) {
      top = v;
      best = s;
    }
  }
  return best;
}

/** 카드 하나의 끌림. 영웅 봇(tools)도 같은 셈으로 고른다. style이 null이면 성격을 보지 않는다 */
export function cardScore(def: CardDef, owned: number, cls: WeaponClass, style: Style | null, main: School | null, skillCard: string | null): number {
  let s = def.weight / 10;
  if (main !== null && (def.school === main || def.school2 === main)) s += 2;
  if (owned > 0) s += 1.5;
  if (def.kind === 'fusion') s += 2;
  const fit = WEAPON_FIT[cls];
  for (const t of def.tags) {
    if (fit.good.includes(t)) s += 1;
    if (fit.bad.includes(t)) s -= 1.2;
    if (style !== null && STYLE_FIT[style].includes(t)) s += 0.8;
  }
  // 기술 칸은 하나다. 다른 기술로 바꾸면 쌓은 것을 버린다
  if (def.kind === 'skill' && skillCard !== null && skillCard !== def.id) s -= 2.5;
  return s;
}

function ownedRanks(a: SimActor): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of a.cards) m.set(c.id, c.rank);
  return m;
}
const canTake = (def: CardDef, ranks: ReadonlyMap<string, number>, wave: number): boolean => (ranks.get(def.id) ?? 0) < def.maxRank && (def.minWave ?? 0) <= wave;

/** 동료 한 사람의 카드 셋(판정집 27의 짜임: 주 방향 · 가진 것의 등급 또는 융합 · 자유) */
function allyOffer(w: SimWorld, a: SimActor, rng: Rng): CardDef[] {
  const ranks = ownedRanks(a);
  const main = mainSchool(a);
  const offer: CardDef[] = [];
  const draw = (pool: readonly CardDef[]): void => {
    const open = pool.filter((c) => canTake(c, ranks, w.wave) && !offer.includes(c));
    if (open.length > 0) offer.push(rng.weighted(open, (c) => c.weight));
  };
  if (a.cards.length === 0) {
    draw(cardsOf(main));
    draw(cardsOf(main));
    draw(cardsOf(main));
  } else {
    draw(cardsOf(main));
    const ups: CardDef[] = [...openFusions(ranks)];
    for (const c of a.cards) {
      const def = getCard(c.id);
      if (c.rank < def.maxRank) ups.push(def);
    }
    draw(ups);
    draw(SCHOOL_CARDS);
  }
  while (offer.length < 3) {
    const before = offer.length;
    draw(SCHOOL_CARDS);
    if (offer.length === before) break;
  }
  return offer;
}

/** 동료가 카드 한 장을 고른다(영웅이 한 장 고를 때마다) */
export function allyPickCard(w: SimWorld, a: SimActor, rng: Rng): CardDef | null {
  const offer = allyOffer(w, a, rng);
  if (offer.length === 0) return null;
  const main = mainSchool(a);
  let best = offer[0];
  let top = -Infinity;
  for (const def of offer) {
    const held = a.cards.find((c) => c.id === def.id);
    const s = cardScore(def, held?.rank ?? 0, a._cls.id, a.style ?? null, main, a.skillCard);
    if (s > top) {
      top = s;
      best = def;
    }
  }
  const held = a.cards.find((c) => c.id === best.id);
  if (held) held.rank = Math.min(best.maxRank, held.rank + 1);
  else a.cards.push({ id: best.id, rank: 1 });
  if (best.kind === 'skill') a.skillCard = best.id;
  refreshBuild(w, a);
  return best;
}

/** 제시가 닫힐 때마다(영웅이 고르거나 건너뛰어도) 동료도 각자 고른다. 실험실에서 카드를 끄면 아무도 고르지 않는다 */
function syncCards(w: SimWorld): void {
  const taken = w.cardsRt.closed;
  const rt = w.ally;
  if (taken <= rt.cardsSeen) {
    rt.cardsSeen = taken;
    return;
  }
  while (rt.cardsSeen < taken) {
    rt.cardsSeen++;
    if (!w.lab.cards) continue;
    for (const a of w.actors) if (a !== w.hero && !a.dead) allyPickCard(w, a, rt.rng);
  }
}

/* ───────────────────────── 4. 소환물 ───────────────────────── */

/** 궤도형이 도는 반지름 여유와 각속도(라디안/초) */
const ORBIT_GAP = 1.8;
const ORBIT_TURN = Math.PI;
/** 원거리형이 서는 어깨 자리(주인 뒤·옆) */
const SHOULDER_BACK = 1.4, SHOULDER_SIDE = 1.5;
/** 원거리형의 빛 씨 */
const SPRITE_SHOT = { speed: 24, radius: 0.5, homingDeg: 240 } as const;
/** 골렘: 주인 앞에 서는 거리, 한 번에 내려치는 수, 막는 적의 질량 상한 */
const GUARD_DIST = 3.2, GUARD_HITS = 3, BLOCK_MASS = 1.5;
/** 따라다니는 자리의 거리 */
const FOLLOW_DIST = 2.2;
/** 공격 그림 길이 */
const ATTACK_ANIM = 0.3;
/** 표적을 다시 찾는 간격(초). 소환물 24기가 매 단계 모든 적을 뒤지지 않게 한다 */
const SEEK_EVERY = 0.2;

/** 오래된 것부터 지워 keep 아래로 맞춘다. ownerId 0은 모든 주인, key가 null이면 모든 묶음 */
function trim(w: SimWorld, ownerId: number, key: string | null, keep: number): void {
  let n = 0;
  for (let i = 0; i < w.summons.length; i++) {
    const s = w.summons[i];
    if (!s.gone && (ownerId === 0 || s.owner === ownerId) && (key === null || s.key === key)) n++;
  }
  for (let i = 0; i < w.summons.length && n > keep; i++) {
    const s = w.summons[i];
    if (s.gone || (ownerId !== 0 && s.owner !== ownerId) || (key !== null && s.key !== key)) continue;
    s.gone = true;
    n--;
  }
}

/** 소환. 수명은 부르는 쪽(effects)이 지속 능력치를 곱해 넘긴다. (발동 id, 유닛)마다 max, 한 사람 12, 세계 24를 넘으면 가장 오래된 것을 바꾼다 */
export function spawnSummon(w: SimWorld, ctx: SourceCtx, unit: string, count: number, life: number, max: number, hit: Hit): SimSummon[] {
  const owner = actorById(w, ctx.owner);
  if (!owner || !isUp(owner) || count <= 0 || !(life > 0)) return [];
  const def = getSummon(unit);
  const key = `${ctx.id}:${unit}`;
  const L = ACTIONS.limits;
  const made: SimSummon[] = [];
  const n = Math.min(Math.floor(count), Math.max(1, Math.floor(max)));
  for (let i = 0; i < n; i++) {
    trim(w, owner.id, key, Math.max(1, Math.floor(max)) - 1);
    trim(w, owner.id, null, L.summonsPerActor - 1);
    trim(w, 0, null, L.summonsWorld - 1);
    const ang = owner.face + Math.PI + (i - (n - 1) / 2) * 0.7;
    const dist = def.style === 'orbit' ? owner.radius + ORBIT_GAP : FOLLOW_DIST;
    const c = forkCtx(ctx);
    c.tag = 'summon';
    const s: SimSummon = {
      id: nextId(w), unit, x: owner.x + Math.cos(ang) * dist, y: owner.y + Math.sin(ang) * dist, face: owner.face, left: life, anim: 'idle', animT: 0,
      _def: def, owner: owner.id, ctx: c, _hit: hit, key, cd: def.attackEvery * 0.5, target: 0, vx: 0, vy: 0, radius: def.radius, gone: false, ang, atk: 0, seek: 0,
    };
    clampBody(w, s);
    w.summons.push(s);
    made.push(s);
    emit(w, { e: 'summon', unit, x: s.x, y: s.y });
  }
  return made;
}

/** 자리로 간다. 가까우면 멈춘다 */
function goTo(s: SimSummon, x: number, y: number, stop: number): void {
  const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy);
  if (d <= stop) {
    s.vx = 0;
    s.vy = 0;
    return;
  }
  // 가까워지면 늦춰 자리에서 떨지 않게 한다
  const speed = s._def.speed * Math.min(1, (d - stop) / 1.5 + 0.25);
  s.vx = (dx / d) * speed;
  s.vy = (dy / d) * speed;
}

function liveTarget(w: SimWorld, s: SimSummon): SimEnemy | null {
  if (s.target === 0) return null;
  const e = w._byId.get(s.target);
  if (!e || !hittable(e)) {
    s.target = 0;
    return null;
  }
  return e;
}

/** 소환물 한 번의 타격. 행동마다 새 원인 번호를 받는다 */
function strike(w: SimWorld, s: SimSummon, e: SimEnemy): void {
  const c = s.ctx;
  c.cause = newCause(w);
  c.target = e.id;
  c.tx = e.x;
  c.ty = e.y;
  c.hasSpot = true;
  c.aimX = e.x;
  c.aimY = e.y;
  c.angle = Math.atan2(e.y - s.y, e.x - s.x);
  hitEnemy(w, c, e, s._hit, { x: s.x, y: s.y });
}
function beginAttack(s: SimSummon, angle: number): void {
  s.cd = s._def.attackEvery;
  s.atk = ATTACK_ANIM;
  s.face = angle;
}

function stepMelee(w: SimWorld, s: SimSummon, o: SimActor): void {
  const def = s._def;
  if (Math.hypot(o.x - s.x, o.y - s.y) > def.leash) {
    s.target = 0;
    goTo(s, o.x, o.y, FOLLOW_DIST);
    return;
  }
  let e = liveTarget(w, s);
  if (e && Math.hypot(e.x - o.x, e.y - o.y) > def.leash + def.range) e = null;
  if (!e && s.seek <= 0) {
    s.seek = SEEK_EVERY;
    e = nearestEnemy(w, s.x, s.y, def.range * 2) ?? nearestEnemy(w, o.x, o.y, def.leash);
    s.target = e ? e.id : 0;
  }
  if (!e) {
    goTo(s, o.x - Math.cos(o.face) * FOLLOW_DIST, o.y - Math.sin(o.face) * FOLLOW_DIST, 0.6);
    return;
  }
  const d = Math.hypot(e.x - s.x, e.y - s.y) - e.radius - s.radius;
  goTo(s, e.x, e.y, e.radius + s.radius + def.range * 0.5);
  if (d <= def.range && s.cd <= 0) {
    const ang = Math.atan2(e.y - s.y, e.x - s.x);
    beginAttack(s, ang);
    strike(w, s, e);
    emit(w, { e: 'vfx', name: 'arc:lash', x: s.x, y: s.y, angle: ang, radius: Math.min(def.range, d + e.radius + 1), element: s._hit.element ?? 'physical' });
  }
}

function stepRanged(w: SimWorld, s: SimSummon, o: SimActor): void {
  const def = s._def;
  const side = s.id % 2 === 0 ? 1 : -1;
  const fx = Math.cos(o.face), fy = Math.sin(o.face);
  goTo(s, o.x - fx * SHOULDER_BACK - fy * SHOULDER_SIDE * side, o.y - fy * SHOULDER_BACK + fx * SHOULDER_SIDE * side, 0.3);
  if (Math.hypot(o.x - s.x, o.y - s.y) > def.leash) return;
  if (s.cd > 0) return;
  let e = liveTarget(w, s);
  if (e && Math.hypot(e.x - s.x, e.y - s.y) - e.radius > def.range) e = null;
  if (!e && s.seek <= 0) {
    s.seek = SEEK_EVERY;
    e = nearestEnemy(w, s.x, s.y, def.range);
    s.target = e ? e.id : 0;
  }
  if (!e) return;
  const ang = Math.atan2(e.y - s.y, e.x - s.x);
  beginAttack(s, ang);
  const c = s.ctx;
  c.cause = newCause(w);
  c.target = e.id;
  c.aimX = e.x;
  c.aimY = e.y;
  c.angle = ang;
  spawnShot(w, c, {
    x: s.x, y: s.y, angle: ang, speed: SPRITE_SHOT.speed, radius: SPRITE_SHOT.radius, life: def.range / SPRITE_SHOT.speed + 0.15, element: s._hit.element ?? 'physical', vfx: s.unit,
    hit: s._hit, homing: (SPRITE_SHOT.homingDeg * Math.PI) / 180, target: e.id, maxHits: 1,
  });
}

function stepOrbit(w: SimWorld, s: SimSummon, o: SimActor, dt: number): void {
  const def = s._def;
  const r = o.radius + ORBIT_GAP;
  s.ang += ORBIT_TURN * dt;
  goTo(s, o.x + Math.cos(s.ang) * r, o.y + Math.sin(s.ang) * r, 0.05);
  if (s.cd > 0 || s.seek > 0) return;
  const e = nearestEnemy(w, s.x, s.y, def.range);
  if (!e) {
    s.seek = SEEK_EVERY;
    return;
  }
  const ang = Math.atan2(e.y - s.y, e.x - s.x);
  beginAttack(s, ang);
  strike(w, s, e);
  emit(w, { e: 'vfx', name: 'arc:slash', x: s.x, y: s.y, angle: ang, radius: Math.min(def.range, Math.hypot(e.x - s.x, e.y - s.y)), element: s._hit.element ?? 'physical' });
}

function stepGuard(w: SimWorld, s: SimSummon, o: SimActor): void {
  const def = s._def;
  let e = liveTarget(w, s);
  if (s.seek <= 0) {
    s.seek = SEEK_EVERY;
    e = nearestEnemy(w, o.x, o.y, def.leash);
  }
  if (e) {
    const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || 1;
    const k = Math.min(GUARD_DIST, d * 0.5);
    goTo(s, o.x + (dx / d) * k, o.y + (dy / d) * k, 0.3);
    s.target = e.id;
  } else {
    s.target = 0;
    goTo(s, o.x + Math.cos(o.face) * FOLLOW_DIST, o.y + Math.sin(o.face) * FOLLOW_DIST, 0.5);
  }
  const buf = takeBuf();
  // 몸막이: 작은 적은 골렘의 몸을 지나지 못한다
  enemiesInCircle(w, s.x, s.y, s.radius, buf);
  for (let i = 0; i < buf.length; i++) {
    const t = buf[i];
    if (t.boss || isEliteLike(t) || t.mass > BLOCK_MASS || t._data.float === true) continue;
    const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy);
    const want = s.radius + t.radius;
    if (d >= want) continue;
    const ux = d > 1e-3 ? dx / d : Math.cos(s.face), uy = d > 1e-3 ? dy / d : Math.sin(s.face);
    t.x = s.x + ux * want;
    t.y = s.y + uy * want;
  }
  if (s.cd <= 0) {
    enemiesInCircle(w, s.x, s.y, def.range, buf);
    sortNearest(buf, s.x, s.y, GUARD_HITS);
    if (buf.length > 0) {
      const ang = Math.atan2(buf[0].y - s.y, buf[0].x - s.x);
      beginAttack(s, ang);
      for (let i = 0; i < buf.length; i++) if (hittable(buf[i])) strike(w, s, buf[i]);
      emit(w, { e: 'vfx', name: 'circle:smash', x: s.x + Math.cos(ang) * s.radius, y: s.y + Math.sin(ang) * s.radius, radius: def.range * 0.6, element: s._hit.element ?? 'physical' });
    }
  }
  giveBuf(buf);
}

/** 이동·공격·수명. 주인이 쓰러지면 사라진다(소환물은 맞지 않고 환경 피해도 받지 않는다) */
export function stepSummons(w: SimWorld, dt: number): void {
  for (let i = 0; i < w.summons.length; i++) {
    const s = w.summons[i];
    if (s.gone) continue;
    const o = actorById(w, s.owner);
    if (!o || !isUp(o)) {
      s.gone = true;
      continue;
    }
    s.left -= dt;
    if (s.left <= 0) {
      s.gone = true;
      continue;
    }
    if (s.cd > 0) s.cd -= dt;
    if (s.seek > 0) s.seek -= dt;
    if (s.atk > 0) s.atk = Math.max(0, s.atk - dt);
    switch (s._def.style) {
      case 'melee':
        stepMelee(w, s, o);
        break;
      case 'ranged':
        stepRanged(w, s, o);
        break;
      case 'orbit':
        stepOrbit(w, s, o, dt);
        break;
      case 'guard':
        stepGuard(w, s, o);
        break;
    }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    clampBody(w, s);
    const speed = Math.hypot(s.vx, s.vy);
    if (s.atk <= 0 && speed > 0.5) s.face = Math.atan2(s.vy, s.vx);
    const anim = s.atk > 0 ? 'attack' : speed > 0.5 ? 'move' : 'idle';
    if (anim !== s.anim) {
      s.anim = anim;
      s.animT = 0;
    } else s.animT += dt;
  }
}
