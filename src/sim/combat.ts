// 피해 계산과 처치: 영웅 편 타격(dealHit), 고정 피해(dealFlat), 적·전장 → 액터(hurtActor), 처치 순서, 밀침, 회복·기력·보호막.
// 처치 순서(killEnemy): kill 사건 → 불씨 → kill·eliteKill 방아쇠 → enemies.onEnemyDeath → bosses.onBossDeath → arenaRules.onEnemyDeath → drops.onEnemyKilled → waves.onEnemyGone.
import type { BuffSpec, Element, Hit, HitTag, StatusId, TriggerOn } from '@/core/contracts';
import { angleDiff, deg, num, stat } from '@/core/util';
import { ACTIONS, RECOVERY_RULES, RESIST_CAP, actionTag, hitCapPct, hitChance } from '@/data/index';
import { downActor, ext, flinchActor } from './actors';
import { MOON_LEECH_CAP, onEnemyDeath as arenaEnemyDeath, strikeCircle } from './arenaRules';
import { onBossDeath } from './bosses';
import { onEnemyKilled, onPaidHit } from './drops';
import { runEffects } from './effects';
import { onEnemyDeath } from './enemies';
import type { EnemyHit, HitOpts, HitResult, HurtOutcome, KillInfo, RecoveryWindow, SimActor, SimEnemy, SimWorld, SourceCtx, TriggerEvent } from './internal';
import { actorById, addHitstop, aliveEnemy, emit, enemyById, forkCtx, hittable, isEliteLike, isUp, listens, newWindow, shake, sourceCtx, takeFromWindow } from './internal';
import { enemiesInCircle, giveBuf, sortNearest, takeBuf } from './spatial';
import { VS, armorReduction, damageMul, derived, moveOf, rollWeapon } from './stats';
import { FREEZE_SRC, addBuff, addPoise, applyStatus, applyStatusToActor, breakFreeze, consumeBuffs, findStatus, hasStatus, markOf, shockTransfer, spreadEmbers, statusMask, weakOf } from './status';
import { fire } from './triggers';
import { onEnemyGone } from './waves';

declare module './internal' {
  interface SimEnemy {
    /** killEnemy가 한 번만 처리하도록 */ killed?: boolean;
  }
  interface SimActor {
    /** 전장 흡수(붉은 달)의 1초 창. 처음 흡수할 때 만든다 */ moonWin?: RecoveryWindow;
  }
}

/** 증가·치명을 거치지 않는 피해의 귀속. label이 있으면 그 상태 이상으로 집계한다 */
export interface FlatInfo { by: number; tag: HitTag; depth: number; cause: number; label?: StatusId; /** 방아쇠를 부르지 않는다 */ silent?: boolean; /** 저항을 거치지 않는다 */ raw?: boolean; x?: number; y?: number; chain?: number; visited?: number[] | null }
/** 회복의 종류. cardHit·lifeOnHit·lifeOnKill·leech·arenaLeech는 RECOVERY_RULES의 1초 상한을 함께 쓴다. arenaLeech는 전장 흡수(장비 흡수 상한과 따로) */
export type HealKind = 'cardHit' | 'lifeOnHit' | 'lifeOnKill' | 'leech' | 'arenaLeech' | 'potion' | 'zone' | 'ultimate' | 'regen' | 'heart' | 'waveClear' | 'card';

/* ───────────────────────── 0. 상수 ───────────────────────── */

const D = ACTIONS.damage;
const HS = ACTIONS.hitstop;
const FRZ = ACTIONS.status.freeze;
const SH = ACTIONS.shield;
/** 화면 흔들림 세기(연출). 값은 렌더가 픽셀로 바꾼다 */
const SHAKE = { heavy: 0.25, finisher: 0.2, shatter: 0.4, killElite: 0.6, killBoss: 1.2, hurt: 0.35 } as const;
/** 기본 회복 사건을 내보내는 최소량(재생·적중 회복이 숫자를 뒤덮지 않게) */
const HEAL_EVENT_MIN = 1;
const COUNTED: ReadonlySet<HealKind> = new Set(['cardHit', 'lifeOnHit', 'lifeOnKill', 'leech', 'arenaLeech']);
const EXECUTABLE: ReadonlySet<SimEnemy['role']> = new Set(['normal', 'ranged', 'special', 'minion']);
const MELEE: ReadonlySet<string> = new Set(['bite', 'charge', 'leap', 'contact']);
const BLOCKS: ReadonlySet<string> = new Set(SH.blocks);
const EVADE_ROLL: ReadonlySet<string> = new Set(D.evadeRoll);
const PRISM_IGNORES: ReadonlySet<string> = new Set(ACTIONS.exceptions.prismIgnores);
/** 완벽 구르기가 되지 않는 피해. 전장 예고는 적의 공격이 아니다(07 전장 공통) */
const NOT_PERFECT: ReadonlySet<string> = new Set(['dot', 'contact', 'arena']);
const HIT_TRIGGER: Partial<Record<HitTag, TriggerOn>> = { basic: 'basicHit', heavy: 'heavyHit', whirl: 'whirlHit', skill: 'skillHit', ultimate: 'ultimateHit' };
const ADDED: readonly (readonly ['addFire' | 'addCold' | 'addLight' | 'addPoison', Element])[] = [['addFire', 'fire'], ['addCold', 'cold'], ['addLight', 'lightning'], ['addPoison', 'poison']];
const SHARD_HIT: Hit = { mul: FRZ.nova.mul, element: 'cold', tags: ['proc'], status: [{ id: 'chill', chance: 1, stacks: FRZ.nova.chillStacks }] };
/** 완벽 구르기의 빈틈. 다음 기본 공격·강공격 한 번에 듣고 actors가 지운다(consumedBy) */
const PB = ACTIONS.evade.perfect.buff;
export const PERFECT_BUFF: BuffSpec = {
  id: PB.id, name: PB.name, duration: PB.duration, maxStacks: 1, target: 'self', icon: 'perfect',
  mods: [{ stat: 'damage', kind: 'more', value: PB.damageMore }, { stat: 'critChance', kind: 'flat', value: PB.critFlat }],
};
const HIT_STOP: Partial<Record<HitTag, number>> = { basic: HS.basic, heavy: HS.heavy, whirl: HS.whirl * ACTIONS.whirl.hitStopMul, skill: HS.skill, ultimate: HS.ultimate };

const hasTag = (tags: readonly HitTag[] | undefined, t: HitTag): boolean => tags !== undefined && tags.includes(t);
function anyTag(tags: readonly HitTag[] | undefined, want: readonly HitTag[]): boolean {
  if (!tags) return false;
  for (let i = 0; i < want.length; i++) if (tags.includes(want[i])) return true;
  return false;
}
/** 장비의 적중 회복·흡수 계수. 꼬리표가 여럿이면 가장 작은 값 */
function procCoef(tags: readonly HitTag[] | undefined): number {
  if (!tags || tags.length === 0) return ACTIONS.procCoef.proc;
  let c = 1;
  for (let i = 0; i < tags.length; i++) c = Math.min(c, ACTIONS.procCoef[tags[i]]);
  return c;
}
const resistMul = (e: SimEnemy, el: Element): number => 1 - Math.max(D.resistMin, Math.min(RESIST_CAP, e.resist[el] ?? 0));

/* ───────────────────────── 1. 적에게 피해 넣기 ───────────────────────── */

/** 막·생명력에서 깎는다. 막이 먼저 받는다 */
function takeDamage(e: SimEnemy, amount: number): void {
  if (e.shield > 0) {
    const s = Math.min(e.shield, amount);
    e.shield -= s;
    amount -= s;
  }
  e.hp -= amount;
}
function record(w: SimWorld, e: SimEnemy, by: number, tag: HitTag, label: HitTag | StatusId, amount: number): void {
  e.idleT = 0;
  if (by <= 0) return;
  e.hitBy[by] = (e.hitBy[by] ?? 0) + amount;
  e.lastHitBy = by;
  e.lastHitTag = tag;
  const a = actorById(w, by);
  if (!a) return;
  a.combatT = 0;
  if (a === w.hero) {
    w.tally.damage += amount;
    w.tally.byTag[label] = (w.tally.byTag[label] ?? 0) + amount;
  }
}

/** 정면 방어: 공격 원점이 적의 앞 arcDeg 안이면 감소. 기절·빙결·속박과 열린 상태에서는 없다 */
function guardMul(e: SimEnemy, ox: number, oy: number, tag: HitTag): number {
  const g = e._data.guard;
  if (!g) return 1;
  if (e.state === 'stunned' || e.state === 'frozen') return 1;
  for (const s of ACTIONS.exceptions.guardOffWhile) if (hasStatus(e.statuses, s)) return 1;
  const open = e._tuning.guard?.openIn;
  if (open && (open as readonly string[]).includes(e.state)) return 1;
  if (Math.abs(angleDiff(e.face, Math.atan2(oy - e.y, ox - e.x))) > deg(g.arcDeg) / 2) return 1;
  return 1 - g.reduce * (tag === 'heavy' ? ACTIONS.exceptions.guardHeavyMul : 1);
}

/** 영웅 편의 타격 하나. 맞지 않았으면(무적·땅속·이미 죽음) null. 등급은 ctx.rank */
export function dealHit(w: SimWorld, ctx: SourceCtx, e: SimEnemy, hit: Hit, opts?: HitOpts): HitResult | null {
  if (!hittable(e) || e.invuln > 0) return null;
  const a = actorById(w, ctx.owner);
  if (!a) return null;
  const d = derived(w, a);
  const tags = hit.tags;
  const tag = actionTag(tags);
  const direct = tag !== 'proc' && tag !== 'summon';
  const agg = opts?.noMove ? null : moveOf(a, tag);
  const rank = ctx.rank;
  const ox = opts?.x ?? a.x, oy = opts?.y ?? a.y;
  const angle = Math.atan2(e.y - oy, e.x - ox);
  const mask = statusMask(e);
  const lifePct = e.maxHp > 0 ? e.hp / e.maxHp : 0;
  let element: Element = hit.element ?? 'physical';
  if (agg !== null && agg.convert !== null && element === 'physical') element = agg.convert;

  let grazed = false;
  if (w.lab.hitRoll && !(ACTIONS.hitRoll.heavyIgnores && hasTag(tags, 'heavy'))) grazed = !w.rngs.combat.chance(hitChance(a.level, e.level, stat(a.stats, 'dexterity')));
  const silent = opts?.silent === true || (grazed && !ACTIONS.hitRoll.grazeProcs);
  const prism = e.role === 'prism';

  let amount = 0, crit = false, shattered = false, guarded = false;
  if (!prism) {
    let mul = num(hit.mul, rank) * ctx.mul * (opts?.mul ?? 1) * (agg !== null ? agg.damageMul : 1);
    if (grazed) mul *= ACTIONS.hitRoll.grazeMul;
    const vs = (isEliteLike(e) ? VS.elite : 0) | (e.boss ? VS.boss : 0) | (lifePct >= D.fullAt ? VS.full : 0) | (lifePct <= D.lowAt ? VS.low : 0);
    const chance = Math.min(D.critMax, d.crit + num(hit.crit, rank, 0) + (opts?.critAdd ?? 0) + markOf(e));
    crit = chance > 0 && w.rngs.combat.chance(chance);
    let total = rollWeapon(w, a) * mul * damageMul(w, a, element, tags, false, vs) * resistMul(e, element);
    if (d.hasAdded) {
      for (let i = 0; i < ADDED.length; i++) {
        const v = d[ADDED[i][0]];
        if (v > 0) total += v * mul * damageMul(w, a, ADDED[i][1], tags, false, vs) * resistMul(e, ADDED[i][1]);
      }
    }
    if (crit) total *= 1 + d.critBonus;
    if (hasStatus(e.statuses, 'freeze') && !anyTag(tags, FRZ.shatterIgnores) && (anyTag(tags, FRZ.shatterTags) || element === FRZ.shatterElement)) {
      shattered = true;
      total = total * (1 + FRZ.hitMore) + FRZ.pctMaxHp * e.maxHp;
    } else if (e.boss && e.shatterGap <= 0 && anyTag(tags, FRZ.boss.tags)) {
      const weak = findStatus(e.statuses, 'weak');
      if (weak !== null && weak.src === FREEZE_SRC) {
        e.shatterGap = FRZ.boss.gap;
        total *= 1 + FRZ.boss.hitMore;
        emit(w, { e: 'vfx', name: 'shatterBoss', x: e.x, y: e.y, radius: e.radius, element: 'cold' });
      }
    }
    if (hit.pctMaxHp !== undefined) total += num(hit.pctMaxHp, rank) * e.maxHp * (e.boss ? D.pctMaxHpBossMul : 1) * ctx.mul;
    total *= 1 + weakOf(e.statuses);
    if (e.vulnerable > 0) total *= 1 + e.vulnerable;
    if (e.state === 'stunned') total *= 1 + ACTIONS.poise.stunnedMore;
    const gm = guardMul(e, ox, oy, tag);
    guarded = gm < 1;
    amount = Math.max(0, total * gm);
    takeDamage(e, amount);
    if (e.hp > 0 && d.executeBelow > 0 && EXECUTABLE.has(e.role) && !isEliteLike(e) && e.hp < e.maxHp * d.executeBelow) e.hp = 0;
  }
  if (e.role === 'special' || (prism && !PRISM_IGNORES.has(tag))) onPaidHit(w, e, a.id);
  record(w, e, a.id, tag, tag, amount);
  const killed = e.hp <= 0;

  if (shattered) {
    breakFreeze(w, e);
    shatterNova(w, ctx, e);
    emit(w, { e: 'sound', id: 'shatter', x: e.x, y: e.y });
    if (a === w.hero) {
      addHitstop(w, HS.shatter);
      shake(w, SHAKE.shatter);
    }
  }

  // 회복: 장비의 적중 회복·흡수는 행동 계수를 곱한다
  if (amount > 0) {
    const coef = procCoef(tags);
    if (d.leech > 0 && coef > 0) healActor(w, a, Math.min(amount * d.leech * coef, d.maxLife * D.leech.maxPerHitPct) * d.healMul, 'leech');
    if (w.arenaLeech > 0) healActor(w, a, amount * w.arenaLeech * d.healMul, 'arenaLeech');
    if (d.lifeOnHit > 0 && coef > 0) healActor(w, a, d.lifeOnHit * coef * d.healMul, 'lifeOnHit');
    if (d.manaOnHit > 0 && coef > 0) gainMana(w, a, d.manaOnHit * coef);
  }

  if (!prism && !killed) {
    if (!opts?.silent && amount > 0) shockTransfer(w, e, amount, a.id);
    if (!grazed) {
      if (hit.status) for (let i = 0; i < hit.status.length; i++) applyStatus(w, ctx, e, hit.status[i]);
      if (agg !== null) {
        for (let i = 0; i < agg.statuses.length; i++) {
          const ms = agg.statuses[i];
          // 변형이 건 상태는 그 변형을 준 출처(카드·장비)의 것이다
          const c = forkCtx(ctx);
          c.id = ms.src.id;
          c.kind = ms.src.kind;
          c.durShare = ms.src.durShare;
          c.rank = ms.src.rank;
          c.mul = ctx.mul * ms.src.mul;
          applyStatus(w, c, e, ms.apply);
        }
      }
    }
    const stun = num(hit.stun, rank, 0) * d.stunMul * (agg !== null ? agg.stunMul : 1);
    if (stun > 0) {
      const fl = ACTIONS.poise.flinch;
      if (!e.boss && e.mass <= fl.maxMass && stun >= fl.minStun && e.flinchGap <= 0 && e.state === 'windup') {
        e.stateDur += fl.delay;
        e.flinchGap = fl.gap;
      }
      addPoise(w, e, stun, a.id);
    }
    let knock = (num(hit.knock, rank, 0) + (agg !== null ? agg.knockAdd : 0)) * d.knockMul * (opts?.knockMul ?? 1);
    if (guarded && e._tuning.guard) knock += e._tuning.guard.pushback;
    if (knock > 0) {
      const ka = opts?.knockAngle ?? angle;
      knockEnemy(w, e, Math.cos(ka), Math.sin(ka), knock, a.id);
    }
  }

  if (direct) {
    a.lastHitT = w.time;
    a.lastAct = w.time;
  }
  emit(w, { e: 'hit', target: e.id, enemy: e.def, x: e.x, y: e.y, angle, amount, crit, element, tag, heavy: hasTag(tags, 'heavy') || hasTag(tags, 'ultimate'), killed, by: a.id });
  if (a === w.hero) {
    let stop = HIT_STOP[tag] ?? 0;
    if (crit) stop = Math.max(stop, HS.crit);
    if (opts?.finisher) {
      stop = Math.max(stop, HS.finisher);
      shake(w, SHAKE.finisher);
    }
    if (stop > 0) addHitstop(w, stop);
    if (tag === 'heavy') shake(w, SHAKE.heavy);
  }

  if (!silent) {
    const want = direct ? HIT_TRIGGER[tag] : undefined;
    if ((want !== undefined && listens(a, want)) || listens(a, 'anyHit') || (direct && crit && listens(a, 'crit'))) {
      const ev: TriggerEvent = { target: e, x: e.x, y: e.y, tag, depth: ctx.depth, cause: ctx.cause, crit, mask, lifePct, chain: ctx.chain, visited: ctx.visited };
      if (want !== undefined && listens(a, want)) fire(w, a, want, ev);
      if (listens(a, 'anyHit')) fire(w, a, 'anyHit', ev);
      if (direct && crit && listens(a, 'crit')) fire(w, a, 'crit', ev);
    }
    if (agg !== null && agg.onHit.length > 0) {
      for (let i = 0; i < agg.onHit.length; i++) {
        const m = agg.onHit[i];
        const c = sourceCtx(w, a, m.src, tag);
        c.depth = ctx.depth + 1;
        c.cause = ctx.cause;
        c.target = e.id;
        c.tx = e.x;
        c.ty = e.y;
        c.hasSpot = true;
        c.crit = crit;
        c.aimX = ctx.aimX;
        c.aimY = ctx.aimY;
        c.angle = ctx.angle;
        runEffects(w, c, m.effects);
      }
    }
  }

  if (killed && !e.killed) {
    killEnemy(w, e, {
      by: a.id, tag, depth: ctx.depth, cause: ctx.cause, crit, element, overkill: Math.max(0, -e.hp), angle, mask, lifePct, chain: ctx.chain, visited: ctx.visited,
      self: false, clean: shattered || hasTag(tags, 'heavy') || hasTag(tags, 'ultimate'),
    });
  }
  return { amount, crit, killed, grazed, shattered };
}

/** 깨진 얼음의 파편: 둘레의 다른 적에게 냉기와 한기. 파편은 다시 깨지 않고 발동도 없다 */
function shatterNova(w: SimWorld, ctx: SourceCtx, e: SimEnemy): void {
  const n = FRZ.nova;
  emit(w, { e: 'vfx', name: 'shatter', x: e.x, y: e.y, radius: n.radius, element: 'cold' });
  const buf = takeBuf();
  enemiesInCircle(w, e.x, e.y, n.radius, buf);
  sortNearest(buf, e.x, e.y);
  const c = forkCtx(ctx);
  c.depth = ctx.depth + 1;
  let hits = 0;
  for (let i = 0; i < buf.length && hits < n.max; i++) {
    const o = buf[i];
    if (o === e) continue;
    hits++;
    dealHit(w, c, o, SHARD_HIT, { silent: true, noMove: true, x: e.x, y: e.y });
  }
  giveBuf(buf);
  strikeCircle(w, ctx.owner, ctx.cause, e.x, e.y, n.radius);
}

/** 증가·치명 없이 넣는 피해(지속 피해·전이·왈칵·가시·전장·자폭). 저항과 취약은 거친다 */
export function dealFlat(w: SimWorld, e: SimEnemy, amount: number, element: Element, info: FlatInfo): HitResult | null {
  if (!aliveEnemy(e) || e.invuln > 0 || e.killed || amount <= 0) return null;
  // 알록달록이는 지속 피해·전이·파생(prismIgnores)을 세지 않는다. 고정 피해는 모두 그 셋 가운데 하나다
  if (e.role === 'prism') return null;
  const mask = statusMask(e);
  const lifePct = e.maxHp > 0 ? e.hp / e.maxHp : 0;
  let dmg = amount * (info.raw ? 1 : resistMul(e, element)) * (1 + weakOf(e.statuses));
  dmg = Math.max(0, dmg);
  takeDamage(e, dmg);
  record(w, e, info.by, info.tag, info.label ?? info.tag, dmg);
  const killed = e.hp <= 0;
  const ox = info.x ?? e.x, oy = info.y ?? e.y;
  const angle = ox === e.x && oy === e.y ? 0 : Math.atan2(e.y - oy, e.x - ox);
  emit(w, { e: 'hit', target: e.id, enemy: e.def, x: e.x, y: e.y, angle, amount: dmg, crit: false, element, tag: info.tag, heavy: false, killed, by: info.by });
  const a = info.by > 0 ? actorById(w, info.by) : undefined;
  if (a && !info.silent && listens(a, 'anyHit')) {
    fire(w, a, 'anyHit', { target: e, x: e.x, y: e.y, tag: info.tag, depth: info.depth, cause: info.cause, crit: false, mask, lifePct, chain: info.chain ?? 0, visited: info.visited ?? null });
  }
  if (killed) {
    killEnemy(w, e, {
      by: info.by, tag: info.tag, depth: info.depth, cause: info.cause, crit: false, element, overkill: Math.max(0, -e.hp), angle, mask, lifePct, chain: info.chain ?? 0, visited: info.visited ?? null, self: false, clean: false,
    });
  }
  return { amount: dmg, crit: false, killed, grazed: false, shattered: false };
}

/* ───────────────────────── 2. 처치 ───────────────────────── */

export function killEnemy(w: SimWorld, e: SimEnemy, info: KillInfo): void {
  if (e.killed || e.gone) return;
  e.killed = true;
  if (e.hp > 0) e.hp = 0;
  e.state = 'dead';
  const elite = isEliteLike(e);
  emit(w, { e: 'kill', enemy: e.def, x: e.x, y: e.y, angle: info.angle, radius: e.radius, crit: info.crit, overkill: info.overkill, element: info.element, elite, boss: e.boss, tag: info.tag });
  if (!info.self) {
    w.tally.kills++;
    if (elite) w.tally.eliteKills++;
    if (e.boss) w.tally.bossKills++;
  }
  spreadEmbers(w, e);
  const a = info.by > 0 ? actorById(w, info.by) : undefined;
  if (a && !info.self && isUp(a)) {
    const d = derived(w, a);
    if (d.lifeOnKill > 0) healActor(w, a, d.lifeOnKill * d.healMul, 'lifeOnKill');
    if (d.manaOnKill > 0) gainMana(w, a, d.manaOnKill);
    const eliteKill = elite || e.boss;
    if (listens(a, 'kill') || (eliteKill && listens(a, 'eliteKill'))) {
      const ev: TriggerEvent = { target: e, x: e.x, y: e.y, tag: info.tag, depth: info.depth, cause: info.cause, crit: info.crit, mask: info.mask, lifePct: info.lifePct, chain: info.chain, visited: info.visited };
      if (listens(a, 'kill')) fire(w, a, 'kill', ev);
      if (eliteKill && listens(a, 'eliteKill')) fire(w, a, 'eliteKill', ev);
    }
    if (a === w.hero) {
      if (e.boss) {
        addHitstop(w, HS.killBoss);
        shake(w, SHAKE.killBoss);
      } else if (elite) {
        addHitstop(w, HS.killElite);
        shake(w, SHAKE.killElite);
      }
    }
  }
  onEnemyDeath(w, e, info);
  if (e.boss) onBossDeath(w, e);
  arenaEnemyDeath(w, e);
  onEnemyKilled(w, e, info);
  onEnemyGone(w, e);
}

/** 질량·정예·보스 배율을 거쳐 밀어낸다. dist는 질량 1 기준 스터드. 당김은 방향을 뒤집어 부른다 */
export function knockEnemy(w: SimWorld, e: SimEnemy, dirX: number, dirY: number, dist: number, by: number): void {
  if (!aliveEnemy(e) || dist <= 0) return;
  const k = ACTIONS.knock;
  const mul = e.boss ? k.bossMul : isEliteLike(e) ? k.eliteMul : 1;
  const d = Math.min(k.maxDistance, (dist * mul) / Math.max(0.1, e.mass));
  if (d <= 0) return;
  const len = Math.hypot(dirX, dirY);
  if (len < 1e-6) return;
  // 이미 밀리는 중이면 남은 거리가 긴 쪽을 쓴다
  if (e.knockLeft > 0 && e.knockLeft * k.speed >= d) return;
  e.knockX = (dirX / len) * k.speed;
  e.knockY = (dirY / len) * k.speed;
  e.knockLeft = d / k.speed;
  e.knockBy = by;
}

/* ───────────────────────── 3. 액터가 받는 피해 ───────────────────────── */

/** 구르기 무적 구간 안인가. t는 판정 시각(지연 보정이면 과거) */
function evadeInvulnAt(a: SimActor, t: number): boolean {
  const E = ACTIONS.evade;
  const rel = t - ext(a).evadeFrom;
  return rel >= E.invulnFrom && rel < E.invulnFrom + E.invulnTime;
}

function canBlock(w: SimWorld, a: SimActor, hit: EnemyHit): boolean {
  const d = derived(w, a);
  if (d.block <= 0 || a.blockGap > 0 || !BLOCKS.has(hit.attack)) return false;
  const k = a.action.kind;
  const no = SH.noBlockWhile as readonly string[];
  const stunned = hasStatus(a.statuses, 'stun') || hasStatus(a.statuses, 'freeze');
  if ((k === 'evade' && no.includes('evade')) || ((k === 'skill' || k === 'ultimate') && no.includes('cast')) || (stunned && no.includes('stunned'))) return false;
  let arc = SH.arcDeg;
  if (k === 'whirl' && no.includes('whirl')) {
    // 휠윈드 중에는 막지 못한다. 유형이 정한 앞 각도(blockArcDeg)만 예외다
    const shape = ACTIONS.whirl.byClass[a._cls.id];
    if (shape.blockArcDeg === undefined) return false;
    arc = shape.blockArcDeg;
  }
  if (Math.abs(angleDiff(a.aimAngle, Math.atan2(hit.y - a.y, hit.x - a.x))) > deg(arc) / 2) return false;
  const rooted = k === 'basic' && a.action.rooted;
  const chance = Math.min(SH.blockMax, d.block * (rooted ? SH.rootedMul : 1));
  return w.rngs.combat.chance(chance);
}

function perfectEvade(w: SimWorld, a: SimActor): void {
  const P = ACTIONS.evade.perfect;
  a.perfectCd = P.cooldown;
  gainMana(w, a, P.mana);
  a.evadeCharges = Math.min(derived(w, a).evadeCharges, a.evadeCharges + P.refundCharge);
  if (P.healPct > 0) healActor(w, a, a.maxLife * P.healPct * derived(w, a).healMul, 'card');
  addBuff(w, a, PERFECT_BUFF, 1, null);
  if (a === w.hero) {
    w.wavePerfects++;
    addHitstop(w, HS.perfectEvade);
  }
  emit(w, { e: 'evade', actor: a.id, x: a.x, y: a.y, perfect: true });
  if (listens(a, 'perfectEvade')) {
    const ev = { target: null, x: a.x, y: a.y, tag: 'evade' as HitTag, depth: 0, cause: a.action.cause, crit: false, mask: 0, lifePct: 1, chain: 0, visited: null };
    fire(w, a, 'perfectEvade', ev);
  }
}

/** 적·전장 → 액터. 실험실 입력 지연이 있으면 예고형 피해를 잠시 미루고 구르기 요청 시각으로 소급해 본다 */
export function hurtActor(w: SimWorld, a: SimActor, hit: EnemyHit): HurtOutcome {
  if (!isUp(a)) return 'none';
  if (w.lab.god && a === w.hero) return 'immune';
  const lag = ACTIONS.evade.lag;
  if (a === w.hero && w.lab.inputLag > 0 && hit.periodic !== true && hit.attack !== 'contact') {
    if (a.invuln > 0 || a.motion.invuln) return 'immune';
    ext(a).pending.push({ hit: { ...hit }, at: w.time, commit: w.time + Math.min(w.lab.inputLag, lag.commitDelayMax) });
    return 'hit';
  }
  return resolveHurt(w, a, hit, w.time);
}

/** 미뤄 둔 피해를 확정한다. actors가 단계마다 부른다 */
export function commitPending(w: SimWorld, a: SimActor): void {
  const list = ext(a).pending;
  if (list.length === 0) return;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.commit <= w.time && isUp(a)) resolveHurt(w, a, p.hit, p.at);
    else if (isUp(a)) list[n++] = p;
  }
  list.length = n;
}

function resolveHurt(w: SimWorld, a: SimActor, hit: EnemyHit, t: number): HurtOutcome {
  if (!isUp(a)) return 'none';
  const d = derived(w, a);
  const periodic = hit.periodic === true;
  // 지속 피해·장판은 무적과 무관하다(dotsIgnore)
  const guarded = !periodic || !ACTIONS.hurt.dotsIgnore;
  if (guarded) {
    if (evadeInvulnAt(a, t)) {
      if (!periodic && !NOT_PERFECT.has(hit.attack) && a.perfectCd <= 0 && t - ext(a).evadeFrom < ACTIONS.evade.perfect.window) perfectEvade(w, a);
      return 'evaded';
    }
    if (a.invuln > 0 || a.motion.invuln) return 'immune';
  }
  if (!periodic) {
    if (EVADE_ROLL.has(hit.attack) && d.evasion > 0 && w.rngs.combat.chance(d.evasion)) {
      emit(w, { e: 'vfx', name: 'miss', x: a.x, y: a.y, element: hit.element });
      return 'evaded';
    }
  }
  const blocked = !periodic && canBlock(w, a, hit);
  let dmg = hit.amount;
  dmg *= hit.element === 'physical' ? 1 - armorReduction(d.armor, hit.level) : 1 - d.res[hit.element];
  dmg *= d.damageTakenMul * (1 + weakOf(a.statuses));
  if (blocked) dmg *= 1 - SH.reduce;
  if (!periodic) dmg = Math.min(dmg, d.maxLife * hitCapPct(w.wave));
  dmg = Math.max(0, dmg);
  const H = ACTIONS.hurt;
  if (guarded) {
    if (a.hurtLeft > 0) {
      // 맞은 뒤 무적 안: 더 큰 피해만 차액이 들어온다
      if (!H.strongerPassesDiff || dmg <= a.hurtAmount) return 'immune';
      const full = dmg;
      dmg -= a.hurtAmount;
      a.hurtAmount = full;
    } else {
      a.hurtAmount = dmg;
      a.hurtLeft = H.invulnSec;
    }
  }
  const src = hit.source > 0 ? enemyById(w, hit.source) : undefined;

  // 보호막이 먼저 받는다
  let rest = dmg;
  if (a.shieldHp > 0) {
    const s = Math.min(a.shieldHp, rest);
    a.shieldHp -= s;
    rest -= s;
    if (a.shieldHp <= 0) {
      a.shieldHp = 0;
      a.shieldLeft = 0;
      emit(w, { e: 'shieldBreak', actor: a.id, x: a.x, y: a.y });
      if (listens(a, 'shieldBreak')) fire(w, a, 'shieldBreak', { target: src ?? null, x: a.x, y: a.y, tag: 'proc', depth: 0, cause: 0, crit: false, mask: src ? statusMask(src) : 0, lifePct: src && src.maxHp > 0 ? src.hp / src.maxHp : 1, chain: 0, visited: null });
    }
  }
  a.life -= rest;
  a.lastHurtT = w.time;
  a.combatT = 0;
  a.flash = Math.max(a.flash, FLASH_SEC);
  if (a === w.hero) {
    w.tally.taken += dmg;
    w.waveHurt = true;
  }
  const angle = Math.atan2(a.y - hit.y, a.x - hit.x);
  emit(w, { e: 'heroHit', actor: a.id, x: a.x, y: a.y, amount: dmg, element: hit.element, blocked, angle });

  if (blocked) {
    a.blockGap = SH.gap;
    a.riposteLeft = SH.riposte.window;
    if (src && MELEE.has(hit.attack) && aliveEnemy(src)) {
      const dx = src.x - a.x, dy = src.y - a.y;
      knockEnemy(w, src, dx, dy, SH.push.knock, a.id);
      addPoise(w, src, SH.push.stun * d.stunMul, a.id);
    }
    if (listens(a, 'block')) fire(w, a, 'block', { target: src ?? null, x: hit.x, y: hit.y, tag: 'proc', depth: 0, cause: 0, crit: false, mask: src ? statusMask(src) : 0, lifePct: src && src.maxHp > 0 ? src.hp / src.maxHp : 1, chain: 0, visited: null });
  } else {
    if (!periodic && hit.knock !== undefined && hit.knock > 0) {
      const k = Math.min(H.heroKnockMax, hit.knock);
      const len = Math.hypot(a.x - hit.x, a.y - hit.y);
      const ux = len > 1e-4 ? (a.x - hit.x) / len : Math.cos(angle), uy = len > 1e-4 ? (a.y - hit.y) / len : Math.sin(angle);
      if (k * k > a.knockX * a.knockX + a.knockY * a.knockY) {
        a.knockX = ux * k;
        a.knockY = uy * k;
      }
    }
    if (hit.status) {
      const base = src ? src.dmg * w.enemyDmgMul : hit.amount;
      for (let i = 0; i < hit.status.length; i++) applyStatusToActor(w, a, hit.status[i], hit.source, base);
    }
    if (!periodic && dmg >= a.maxLife * H.flinchPct && a.flinchGap <= 0 && a.superArmor <= 0) flinchActor(w, a);
  }

  if (!periodic) {
    if (a === w.hero) {
      addHitstop(w, HS.heroHurt);
      shake(w, SHAKE.hurt * Math.min(1, dmg / Math.max(1, a.maxLife * H.flinchPct)));
    }
    if (d.thorns > 0 && src && MELEE.has(hit.attack)) dealFlat(w, src, d.thorns, 'physical', { by: a.id, tag: 'proc', depth: 1, cause: 0, x: a.x, y: a.y });
    if (listens(a, 'hurt')) fire(w, a, 'hurt', { target: src ?? null, x: a.x, y: a.y, tag: 'proc', depth: 0, cause: 0, crit: false, mask: src ? statusMask(src) : 0, lifePct: src && src.maxHp > 0 ? src.hp / src.maxHp : 1, chain: 0, visited: null });
    consumeBuffs(w, a, 'hurt');
  }
  if (a.life <= 0) {
    a.life = 0;
    downActor(w, a);
  }
  return blocked ? 'blocked' : 'hit';
}

/** 번쩍임 길이(연출) */
const FLASH_SEC = 0.12;

/* ───────────────────────── 4. 회복·기력·보호막 ───────────────────────── */

/** 실제로 찬 양을 돌려준다(healMul은 부르는 쪽이 곱한다) */
export function healActor(w: SimWorld, a: SimActor, amount: number, kind: HealKind): number {
  if (!isUp(a) || amount <= 0) return 0;
  const room = a.maxLife - a.life;
  if (room <= 0) return 0;
  let want = Math.min(room, amount);
  if (COUNTED.has(kind)) {
    if (kind === 'leech') want = takeFromWindow(a.leechWin, w.time, a.maxLife * D.leech.maxPerSecPct, want);
    else if (kind === 'arenaLeech') want = takeFromWindow((a.moonWin ??= newWindow()), w.time, a.maxLife * MOON_LEECH_CAP, want);
    want = takeFromWindow(a.recovery, w.time, a.maxLife * RECOVERY_RULES.perSecPct, want);
  }
  if (want <= 0) return 0;
  a.life += want;
  if (kind !== 'regen' && (want >= HEAL_EVENT_MIN || kind === 'potion' || kind === 'heart')) emit(w, { e: 'heal', actor: a.id, amount: want, x: a.x, y: a.y });
  return want;
}
export function gainMana(w: SimWorld, a: SimActor, amount: number): void {
  if (a.dead || amount <= 0) return;
  a.mana = Math.min(a.maxMana, a.mana + amount);
}
/** 보호막을 얻는다(shieldMul은 부르는 쪽이 곱한다). 이미 있으면 큰 쪽과 긴 쪽이 남는다 */
export function grantShield(w: SimWorld, a: SimActor, amount: number, duration: number): void {
  if (!isUp(a) || amount <= 0 || duration <= 0) return;
  a.shieldHp = Math.max(a.shieldHp, amount);
  a.shieldLeft = Math.max(a.shieldLeft, duration);
  emit(w, { e: 'sound', id: 'shield', x: a.x, y: a.y });
}
