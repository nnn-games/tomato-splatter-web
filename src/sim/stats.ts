// 능력치 계산: 빌드 + 유형 고유 성질 + 궁극 + 카드 + 공명 + 버프 → 유효 StatSheet, 자주 쓰는 파생값, 행동 변형 묶음.
// ActorBuild의 규약: sheet에는 장비·소켓·세트·찍은 능력치가 원래 값 그대로(힘 1점 = strength flat 1) 들어 있고 환산은 여기서 한 번만 한다.
// triggers·moves에는 장비(고유·세트·룬워드)의 것만 있다. 무기 유형·궁극·카드·공명의 것은 여기서 더한다.
import type { Ability, CardDef, Effect, Element, HitTag, ModKind, MoveId, MoveMod, School, StatId, StatSheet, StatusApply, Trigger } from '@/core/contracts';
import { ELEMENTS, SCHOOLS } from '@/core/contracts';
import { addMods, addStat, clamp, num, pct, stat } from '@/core/util';
import {
  ACTIONS, ARMOR_CAP, ATTRIBUTE, DB, RESIST_CAP, SCHOOL_STAT, STRENGTH_ELEMENT_DMG, WEAPON_CLASS_DEFS, WEAPON_LEVEL_DAMAGE, armorK, cardSchools, damageStatsFor, getCard, heroLife, heroMana, resonancesAt, ultimateDurationMul,
} from '@/data/index';
import type { BuildSource, SimActor, SimWorld, SourceCtx } from './internal';

/* ───────────────────────── 1. 파생값 ───────────────────────── */

/** 상한을 적용한 값. 이름이 Mul이면 곱하는 배율이다 */
export interface Derived {
  maxLife: number; maxMana: number; lifeRegen: number; manaRegen: number;
  /** 무기 한 타(물리). 타격마다 이 사이를 굴린다 */ dmgMin: number; dmgMax: number; weaponAvg: number;
  /** 타격마다 더하는 원소 피해(그 원소의 증가를 받는다) */ addFire: number; addCold: number; addLight: number; addPoison: number; hasAdded: boolean;
  /** hit.crit·표식을 더한 뒤 critMax로 자른다 */ crit: number; /** 치명 추가 피해(0.5 = +50%) */ critBonus: number;
  /** 자르기 전의 증가 합. swingTiming에 그대로 넣는다 */ attackSpeedInc: number;
  moveMul: number; moveSpeed: number;
  cooldownMul: number; areaMul: number; /** 상한을 적용한 지속 증가(0~1) */ durationInc: number; manaCostMul: number;
  evadeCharges: number; evadeRecharge: number; evadeDistance: number;
  projectiles: number; pierce: number; knockMul: number; stunMul: number; statusChanceMul: number; executeBelow: number;
  armor: number; /** 막기 확률(방패가 없으면 0). rootedMul을 곱한 뒤 blockMax로 자른다 */ block: number; evasion: number; res: Record<Element, number>; damageTakenMul: number; thorns: number; shieldMul: number; healMul: number;
  lifeOnHit: number; lifeOnKill: number; leech: number; manaOnHit: number; manaOnKill: number;
  goldFind: number; magicFind: number; xpGain: number; weaponXp: number; pickup: number; harvest: number; cardLuck: number; rerolls: number; runeFind: number; potionPower: number;
  /** 카드 없이 장비만으로 정한 계열 등급(schoolAll 포함) */ school: Record<School, number>;
}

/* ───────────────────────── 2. 행동 변형 ───────────────────────── */

export interface MoveEffects { effects: readonly Effect[]; src: BuildSource }
export interface MoveStatus { apply: StatusApply; src: BuildSource }
/**
 * 한 행동에 걸린 변형의 합. 타격 몫(damageMul·stunMul·knockAdd·convert·statuses·onHit)은 combat.dealHit이 hit의 행동 꼬리표로 찾아 적용하고,
 * 모양 몫(areaMul·rangeAdd·angleAddDeg·maxAdd·speedMul·manaMul·cooldownMul·moveMul·extraCombo·onUse·onFinisher)은 행동을 실행하는 쪽이 적용한다.
 */
export interface MoveAgg {
  damageMul: number; areaMul: number; rangeAdd: number; angleAddDeg: number; maxAdd: number; speedMul: number; manaMul: number; cooldownMul: number; stunMul: number; knockAdd: number;
  convert: Element | null; statuses: MoveStatus[]; onUse: MoveEffects[]; onHit: MoveEffects[]; onFinisher: MoveEffects[];
  /** 행동 중 이동 배율. 0이면 발이 멈춘다 */ moveMul: number; extraCombo: number;
}
export const MOVE_IDS: readonly MoveId[] = ['basic', 'heavy', 'whirl', 'evade', 'ultimate'];
const newMove = (): MoveAgg => ({ damageMul: 1, areaMul: 1, rangeAdd: 0, angleAddDeg: 0, maxAdd: 0, speedMul: 1, manaMul: 1, cooldownMul: 1, stunMul: 1, knockAdd: 0, convert: null, statuses: [], onUse: [], onHit: [], onFinisher: [], moveMul: 0, extraCombo: 0 });
export const newMoves = (): Record<MoveId, MoveAgg> => ({ basic: newMove(), heavy: newMove(), whirl: newMove(), evade: newMove(), ultimate: newMove() });
const isMove = (tag: HitTag): tag is MoveId => tag === 'basic' || tag === 'heavy' || tag === 'whirl' || tag === 'evade' || tag === 'ultimate';

function addMove(all: Record<MoveId, MoveAgg>, m: MoveMod, src: BuildSource, times: number): void {
  const a = all[m.move];
  const v = (n: MoveMod['damagePct']): number => num(n, src.rank) * times;
  a.damageMul += v(m.damagePct);
  a.areaMul += v(m.areaPct);
  a.rangeAdd += v(m.rangeAdd);
  a.angleAddDeg += v(m.angleAddDeg);
  a.maxAdd += v(m.maxAdd);
  a.speedMul += v(m.speedPct);
  a.manaMul += v(m.manaPct);
  a.cooldownMul += v(m.cooldownPct);
  a.stunMul += v(m.stunPct);
  a.knockAdd += v(m.knockAdd);
  a.extraCombo += v(m.extraCombo);
  if (m.convert) a.convert = m.convert;
  if (m.moveMul !== undefined) a.moveMul = Math.max(a.moveMul, num(m.moveMul, src.rank));
  if (m.status) for (const apply of m.status) a.statuses.push({ apply, src });
  if (m.onUse) a.onUse.push({ effects: m.onUse, src });
  if (m.onHit) a.onHit.push({ effects: m.onHit, src });
  if (m.onFinisher) a.onFinisher.push({ effects: m.onFinisher, src });
}
function rebuildMoves(a: SimActor): void {
  const all = a._moves;
  for (const id of MOVE_IDS) {
    const m = all[id];
    m.damageMul = m.areaMul = m.speedMul = m.manaMul = m.cooldownMul = m.stunMul = 1;
    m.rangeAdd = m.angleAddDeg = m.maxAdd = m.knockAdd = m.moveMul = m.extraCombo = 0;
    m.convert = null;
    m.statuses.length = m.onUse.length = m.onHit.length = m.onFinisher.length = 0;
  }
  for (const s of a._sources) for (const m of s.moves) addMove(all, m, s, 1);
  for (const b of a.buffs) for (const m of b._src.moves) addMove(all, m, b._src, b.stacks);
  const floor = 1 - ACTIONS.damage.cooldownMax;
  for (const id of MOVE_IDS) {
    const m = all[id];
    m.cooldownMul = Math.max(floor, m.cooldownMul);
    m.manaMul = Math.max(ACTIONS.damage.manaCostMin, m.manaMul);
    m.areaMul = Math.max(0.2, m.areaMul);
  }
  a.movesDirty = false;
}
/** 지금 걸린 변형. 바뀌었으면 다시 모은다 */
export function moves(a: SimActor): Record<MoveId, MoveAgg> {
  if (a.movesDirty) rebuildMoves(a);
  return a._moves;
}
/** 그 행동 꼬리표에 걸린 변형. 행동이 아니면(skill·proc·summon) null */
export const moveOf = (a: SimActor, tag: HitTag): MoveAgg | null => (isMove(tag) ? moves(a)[tag] : null);

/* ───────────────────────── 3. 출처 ───────────────────────── */

const NO_MODS: BuildSource['mods'] = [];
const NO_TRIGGERS: BuildSource['triggers'] = [];
const NO_MOVES: BuildSource['moves'] = [];
const RANK_CAP = 2;

/**
 * 카드의 효과 등급과 배율. 등급 + min(계열 등급, 2)(docs/02-cards-a.md 표, 판정집 27). 넘친 몫은 쓰지 않으므로 배율은 1이다.
 * 융합은 두 계열 중 높은 쪽을 쓴다
 */
export function cardRank(a: SimActor, card: CardDef, rank: number): { rank: number; mul: number } {
  let bonus = 0;
  for (const s of cardSchools(card)) bonus = Math.max(bonus, a._d.school[s]);
  return { rank: rank + Math.min(bonus, RANK_CAP), mul: 1 };
}
/** 공명을 세는 그 계열 카드 수(융합은 두 계열에 한 장씩) */
export function schoolCount(a: SimActor, school: School): number {
  let n = 0;
  for (const c of a.cards) if (cardSchools(getCard(c.id)).includes(school)) n++;
  return n;
}

/** 발동 정의(데이터의 같은 객체)마다 붙이는 번호. 두 벌이 같은 장비를 끼면 같은 정의라 상태를 함께 쓴다 */
const TRIGGER_TAGS = new WeakMap<Trigger, number>();
let triggerTagNext = 1;
function triggerTag(t: Trigger): number {
  let n = TRIGGER_TAGS.get(t);
  if (n === undefined) {
    n = triggerTagNext++;
    TRIGGER_TAGS.set(t, n);
  }
  return n;
}

function collectSources(w: SimWorld, a: SimActor): void {
  const out = a._sources;
  out.length = 0;
  const { build } = a;
  const cls = a._cls;
  out.push({ id: `weapon:${cls.id}`, kind: 'weapon', rank: 1, mul: 1, durShare: 1, mods: cls.passive.mods ?? NO_MODS, triggers: cls.passive.triggers ?? NO_TRIGGERS, moves: NO_MOVES });
  // 능력치는 build.sheet에 이미 합쳐져 있으므로 장비는 변형과 발동만 준다. 발동은 하나씩 나누어 수량 묶음이 섞이지 않게 한다
  out.push({ id: 'gear', kind: 'gear', rank: 1, mul: 1, durShare: 1, mods: NO_MODS, triggers: NO_TRIGGERS, moves: build.moves });
  // 출처 id는 빌드 안의 순번이 아니라 아이템(uid) 또는 발동 정의로 정한다. 순번이면 세트를 바꿀 때 다른 장비의 재사용·nth를 물려받는다(판정집 21)
  const srcs = build.triggerSources;
  const seen = new Map<string, number>();
  for (let i = 0; i < build.triggers.length; i++) {
    const t = build.triggers[i];
    const owner = srcs?.[i];
    const base = owner !== undefined && owner !== '' ? `gear:${owner}` : `gear:t${triggerTag(t)}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.push({ id: `${base}#${n}`, kind: 'gear', rank: 1, mul: 1, durShare: 1, mods: NO_MODS, triggers: [t], moves: NO_MOVES });
  }

  const weapon = build.weapon;
  const u = weapon.ultimate !== undefined && w.lab.ultimates && (weapon.ultimateOpen || !w.lab.weaponLevels) ? DB.ultimates.get(weapon.ultimate) : undefined;
  a._ultimate = u ?? null;
  // 지속 증가에 곱하는 몫. 지키는 궁극은 0이다
  a.ultShare = u ? ultimateDurationMul(u, 1) - 1 : 0;
  if (u) out.push({ id: u.id, kind: 'ultimate', rank: 1, mul: 1, durShare: a.ultShare, mods: u.mods ?? NO_MODS, triggers: u.triggers ?? NO_TRIGGERS, moves: NO_MOVES });

  // 계열 등급은 장비만 센다. 카드의 능력치가 다시 카드 등급을 올리면 순환한다
  const all = stat(build.sheet, 'schoolAll');
  for (const s of SCHOOLS) a._d.school[s] = Math.max(0, Math.floor(stat(build.sheet, SCHOOL_STAT[s]) + all));
  a._skill = null;
  a.skillRank = 1;
  a.skillMul = 1;
  for (const held of a.cards) {
    const card = getCard(held.id);
    const { rank, mul } = cardRank(a, card, held.rank);
    const slotted = card.kind !== 'skill' || card.id === a.skillCard;
    out.push({ id: card.id, kind: 'card', rank, mul, durShare: 1, mods: card.mods ?? NO_MODS, triggers: slotted ? card.triggers ?? NO_TRIGGERS : NO_TRIGGERS, moves: slotted ? card.moves ?? NO_MOVES : NO_MOVES });
    if (card.kind === 'skill' && slotted && card.ability) {
      a._skill = card.ability;
      a.skillRank = rank;
      a.skillMul = mul;
    }
  }
  if (a.cards.length > 0) {
    for (const s of SCHOOLS) {
      for (const r of resonancesAt(s, schoolCount(a, s))) out.push({ id: `reso:${s}:${r.count}`, kind: 'resonance', rank: 1, mul: 1, durShare: 1, mods: r.mods ?? NO_MODS, triggers: r.triggers ?? NO_TRIGGERS, moves: r.moves ?? NO_MOVES });
    }
  }
}

/* ───────────────────────── 4. 능력치 합산 ───────────────────────── */

function resetSheet(s: StatSheet): void {
  for (const k in s) {
    const v = s[k as StatId]!;
    v.flat = 0;
    v.inc = 0;
    v.more = 1;
  }
}
function mergeSheet(dst: StatSheet, src: StatSheet): void {
  for (const k in src) {
    const v = src[k as StatId]!;
    const d = dst[k as StatId] ?? (dst[k as StatId] = { flat: 0, inc: 0, more: 1 });
    d.flat += v.flat;
    d.inc += v.inc;
    d.more *= v.more;
  }
}
const put = (s: StatSheet, id: StatId, kind: ModKind, v: number): void => {
  if (v !== 0) addStat(s, id, kind, v);
};
/** 기본 능력치를 파생 능력치로 바꾼다. 카드·버프가 올린 능력치도 함께 바뀌도록 맨 끝에 한 번 한다 */
function applyAttributes(s: StatSheet): void {
  const str = stat(s, 'strength'), dex = stat(s, 'dexterity'), vit = stat(s, 'vitality'), spi = stat(s, 'spirit');
  put(s, 'physDmg', 'inc', str * ATTRIBUTE.strength.physDmg);
  put(s, 'fireDmg', 'inc', str * STRENGTH_ELEMENT_DMG);
  put(s, 'coldDmg', 'inc', str * STRENGTH_ELEMENT_DMG);
  put(s, 'lightDmg', 'inc', str * STRENGTH_ELEMENT_DMG);
  put(s, 'poisonDmg', 'inc', str * STRENGTH_ELEMENT_DMG);
  put(s, 'armor', 'flat', str * ATTRIBUTE.strength.armor);
  put(s, 'attackSpeed', 'inc', dex * ATTRIBUTE.dexterity.attackSpeed);
  put(s, 'critChance', 'flat', dex * ATTRIBUTE.dexterity.critChance);
  put(s, 'evasion', 'flat', dex * ATTRIBUTE.dexterity.evasion);
  put(s, 'life', 'flat', vit * ATTRIBUTE.vitality.life);
  put(s, 'lifeRegen', 'flat', vit * ATTRIBUTE.vitality.lifeRegen);
  put(s, 'mana', 'flat', spi * ATTRIBUTE.spirit.mana);
  put(s, 'skillDmg', 'inc', spi * ATTRIBUTE.spirit.skillDmg);
  put(s, 'ultimateDmg', 'inc', spi * ATTRIBUTE.spirit.ultimateDmg);
  put(s, 'resAll', 'flat', spi * ATTRIBUTE.spirit.resAll);
}

const RES_STAT: readonly (readonly [Element, StatId])[] = [['fire', 'resFire'], ['cold', 'resCold'], ['lightning', 'resLight'], ['poison', 'resPoison']];

function derive(w: SimWorld, a: SimActor): void {
  const s = a.stats;
  const d = a._d;
  const D = ACTIONS.damage;
  const E = ACTIONS.evade;
  const weapon = a.build.weapon;
  d.maxLife = Math.max(1, stat(s, 'life', heroLife(a.level)) * (1 + pct(s, 'lifePct')));
  d.maxMana = Math.max(1, stat(s, 'mana', heroMana(a.level)) * (1 + pct(s, 'manaPct')));
  d.lifeRegen = stat(s, 'lifeRegen', ACTIONS.life.regen);
  // 비전투 재생으로 바꾸는 일은 actors가 한다(regenOutOfCombat와의 차이를 더한다)
  d.manaRegen = stat(s, 'manaRegen', ACTIONS.mana.regen);
  // weapon.dmg에는 무기 레벨과 다시 익기가 이미 곱해져 있다. 장비의 고정 피해에는 레벨 몫을 여기서 곱한다
  const growth = 1 + WEAPON_LEVEL_DAMAGE * Math.max(0, weapon.level - 1);
  const bare = w.lab.weaponLevels ? 1 : 1 / growth;
  const flat = w.lab.weaponLevels ? growth : 1;
  const wpn = Math.max(0.05, 1 + pct(s, 'weaponDmg'));
  d.dmgMin = Math.max(1, weapon.dmg[0] * bare * wpn + stat(s, 'dmgMin') * flat);
  d.dmgMax = Math.max(d.dmgMin, weapon.dmg[1] * bare * wpn + stat(s, 'dmgMax') * flat);
  d.weaponAvg = (d.dmgMin + d.dmgMax) / 2;
  d.addFire = Math.max(0, stat(s, 'addFire') * flat);
  d.addCold = Math.max(0, stat(s, 'addCold') * flat);
  d.addLight = Math.max(0, stat(s, 'addLight') * flat);
  d.addPoison = Math.max(0, stat(s, 'addPoison') * flat);
  d.hasAdded = d.addFire + d.addCold + d.addLight + d.addPoison > 0;
  d.crit = Math.max(0, D.critBase + a._cls.baseCrit + pct(s, 'critChance'));
  d.critBonus = clamp(D.critDamageBase + pct(s, 'critDamage'), 0, D.critDamageMax);
  d.attackSpeedInc = pct(s, 'attackSpeed');
  d.moveMul = clamp(1 + pct(s, 'moveSpeed'), ACTIONS.hero.moveMulMin, ACTIONS.hero.moveMulMax);
  d.moveSpeed = ACTIONS.hero.walkSpeed * d.moveMul;
  d.cooldownMul = Math.max(1 - D.cooldownMax, 1 + pct(s, 'cooldown'));
  d.areaMul = 1 + clamp(pct(s, 'area'), -0.5, D.areaMax);
  d.durationInc = clamp(pct(s, 'duration'), -0.5, D.durationMax);
  d.manaCostMul = Math.max(D.manaCostMin, 1 + pct(s, 'manaCost'));
  d.evadeCharges = clamp(Math.floor(stat(s, 'evadeCharges', E.charges)), 1, E.chargesMax);
  d.evadeRecharge = Math.max(E.rechargeMin, E.rechargeSec * (1 + pct(s, 'evadeCooldown')));
  d.evadeDistance = Math.min(E.distanceMax, stat(s, 'evadeDistance', E.distance));
  d.projectiles = Math.max(0, Math.floor(stat(s, 'projectiles')));
  d.pierce = Math.max(0, Math.floor(stat(s, 'pierce')));
  d.knockMul = Math.max(0, 1 + pct(s, 'knockback'));
  d.stunMul = Math.max(0, 1 + pct(s, 'stunPower'));
  d.statusChanceMul = Math.max(0, 1 + pct(s, 'statusChance'));
  d.executeBelow = Math.max(0, pct(s, 'executeBelow'));
  d.armor = Math.max(0, stat(s, 'armor') * (1 + pct(s, 'armorPct')));
  d.block = a.build.shield ? Math.max(0, pct(s, 'block')) : 0;
  d.evasion = clamp(pct(s, 'evasion'), 0, D.evasionMax);
  const resAll = pct(s, 'resAll');
  d.res.physical = 0;
  for (const [el, id] of RES_STAT) d.res[el] = clamp(pct(s, id) + resAll, D.resistMin, RESIST_CAP);
  d.damageTakenMul = Math.max(D.damageTakenMin, 1 + pct(s, 'damageTaken'));
  d.thorns = Math.max(0, stat(s, 'thorns'));
  d.shieldMul = Math.max(0, 1 + pct(s, 'shieldPower'));
  d.healMul = Math.max(0, 1 + pct(s, 'healPower'));
  d.lifeOnHit = stat(s, 'lifeOnHit');
  d.lifeOnKill = stat(s, 'lifeOnKill');
  d.leech = Math.max(0, pct(s, 'leech'));
  d.manaOnHit = stat(s, 'manaOnHit');
  d.manaOnKill = stat(s, 'manaOnKill');
  d.goldFind = pct(s, 'goldFind');
  d.magicFind = pct(s, 'magicFind');
  d.xpGain = pct(s, 'xpGain');
  d.weaponXp = pct(s, 'weaponXp');
  d.pickup = stat(s, 'pickup');
  d.harvest = pct(s, 'harvest');
  d.cardLuck = pct(s, 'cardLuck');
  d.rerolls = Math.max(0, Math.floor(stat(s, 'rerolls')));
  d.runeFind = pct(s, 'runeFind');
  d.potionPower = pct(s, 'potionPower');
}

export function newDerived(): Derived {
  return {
    maxLife: 1, maxMana: 1, lifeRegen: 0, manaRegen: 0, dmgMin: 1, dmgMax: 1, weaponAvg: 1, addFire: 0, addCold: 0, addLight: 0, addPoison: 0, hasAdded: false, crit: 0, critBonus: 0.5, attackSpeedInc: 0, moveMul: 1, moveSpeed: 12,
    cooldownMul: 1, areaMul: 1, durationInc: 0, manaCostMul: 1, evadeCharges: 2, evadeRecharge: 2.2, evadeDistance: 7.5, projectiles: 0, pierce: 0, knockMul: 1, stunMul: 1, statusChanceMul: 1, executeBelow: 0,
    armor: 0, block: 0, evasion: 0, res: { physical: 0, fire: 0, cold: 0, lightning: 0, poison: 0 }, damageTakenMul: 1, thorns: 0, shieldMul: 1, healMul: 1, lifeOnHit: 0, lifeOnKill: 0, leech: 0, manaOnHit: 0, manaOnKill: 0,
    goldFind: 0, magicFind: 0, xpGain: 0, weaponXp: 0, pickup: 0, harvest: 0, cardLuck: 0, rerolls: 0, runeFind: 0, potionPower: 0, school: { blade: 0, splat: 0, fire: 0, frost: 0, storm: 0, vine: 0 },
  };
}

/** 버프를 얹어 다시 계산한다. 최대치가 바뀌면 생명력·기력의 비율을 지킨다 */
function recompute(w: SimWorld, a: SimActor): void {
  a.statsDirty = false;
  resetSheet(a.stats);
  mergeSheet(a.stats, a._base);
  // 버프의 곱은 중첩끼리 더한 뒤 한 번 곱한다(addMods의 times)
  for (const b of a.buffs) if (b.spec.mods) addMods(a.stats, b.spec.mods, b.rank, b.stacks);
  applyAttributes(a.stats);
  derive(w, a);
  const d = a._d;
  if (d.maxLife !== a.maxLife) {
    if (a.maxLife > 0) a.life = Math.min(d.maxLife, (a.life / a.maxLife) * d.maxLife);
    a.maxLife = d.maxLife;
  }
  if (d.maxMana !== a.maxMana) {
    if (a.maxMana > 0) a.mana = Math.min(d.maxMana, (a.mana / a.maxMana) * d.maxMana);
    a.maxMana = d.maxMana;
  }
}

/** 지금의 파생값. 버프가 바뀌었으면 다시 계산한다. 값을 읽는 모든 곳이 이것을 쓴다 */
export function derived(w: SimWorld, a: SimActor): Derived {
  if (a.statsDirty) recompute(w, a);
  return a._d;
}
/** 버프의 중첩·등급이 바뀌었을 때 status가 부른다. 다음에 읽을 때 다시 계산한다 */
export function markBuffs(a: SimActor, spec: { mods?: unknown; moves?: unknown; triggers?: unknown }): void {
  if (spec.mods) a.statsDirty = true;
  if (spec.moves) a.movesDirty = true;
  if (spec.triggers) a.trigDirty = true;
}
/** 레벨·장비·무기 세트·카드·실험실이 바뀌었을 때. 출처부터 모두 다시 모은다 */
export function refreshBuild(w: SimWorld, a: SimActor): void {
  a._cls = WEAPON_CLASS_DEFS[a.build.weapon.weaponClass];
  collectSources(w, a);
  resetSheet(a._base);
  mergeSheet(a._base, a.build.sheet);
  for (const s of a._sources) if (s.mods.length > 0) addMods(a._base, s.mods, s.rank);
  a.movesDirty = true;
  a.trigDirty = true;
  recompute(w, a);
}

/* ───────────────────────── 5. 피해·방어 계산 조각 ───────────────────────── */

// 표는 statText.damageStatsFor가 소유한다. 타격마다 배열을 만들지 않도록 미리 편다
const ELEMENT_STATS = Object.fromEntries(ELEMENTS.map((el) => [el, damageStatsFor(el, [])])) as unknown as Record<Element, readonly StatId[]>;
const TAGS: readonly HitTag[] = ['basic', 'heavy', 'whirl', 'skill', 'ultimate', 'summon', 'evade', 'area', 'projectile', 'proc'];
const TAG_STAT = Object.fromEntries(TAGS.map((t) => [t, damageStatsFor('physical', [t]).find((id) => !ELEMENT_STATS.physical.includes(id)) ?? null])) as Record<HitTag, StatId | null>;

/** damageMul의 조건 비트 */
export const VS = { elite: 1, boss: 2, full: 4, low: 8 } as const;
const VS_STATS: readonly (readonly [number, StatId])[] = [[VS.elite, 'vsElite'], [VS.boss, 'vsBoss'], [VS.full, 'vsFull'], [VS.low, 'vsLow']];

let accInc = 1, accMore = 1;
function accumulate(s: StatSheet, id: StatId): void {
  const v = s[id];
  if (!v) return;
  accInc += v.flat + v.inc;
  accMore *= v.more;
}
/** 타격 하나의 피해 증가: (1 + 증가 합) × 곱들. 조건(vs)도 같은 합에 더한다 */
export function damageMul(w: SimWorld, a: SimActor, element: Element, tags: readonly HitTag[] | undefined, dot = false, vs = 0): number {
  if (a.statsDirty) recompute(w, a);
  const s = a.stats;
  accInc = 1;
  accMore = 1;
  const els = ELEMENT_STATS[element];
  for (let i = 0; i < els.length; i++) accumulate(s, els[i]);
  if (tags) {
    for (let i = 0; i < tags.length; i++) {
      const id = TAG_STAT[tags[i]];
      if (id !== null && tags.indexOf(tags[i]) === i) accumulate(s, id);
    }
  }
  if (dot) accumulate(s, 'statusDmg');
  if (vs !== 0) for (let i = 0; i < VS_STATS.length; i++) if ((vs & VS_STATS[i][0]) !== 0) accumulate(s, VS_STATS[i][1]);
  return Math.max(0, accInc) * accMore;
}
/** 무기 피해 한 번(물리 몫)을 굴린다. 추가 원소는 Derived.add*를 따로 더한다 */
export function rollWeapon(w: SimWorld, a: SimActor): number {
  const d = derived(w, a);
  return d.dmgMin + (d.dmgMax - d.dmgMin) * w.rngs.combat.next();
}
/** 방어도의 물리 피해 감소율. level은 때리는 적의 레벨 */
export const armorReduction = (armor: number, level: number): number => (armor <= 0 ? 0 : Math.min(ARMOR_CAP, armor / (armor + armorK(level))));
/** 장판·궤도·소환·보호막·상태 이상·덫의 시간 배율(판정집 6). 버프와 fixed에는 쓰지 않는다. 상태 이상은 궁극에서도 전부 받는다(forStatus) */
export function durationMul(w: SimWorld, a: SimActor, ctx: SourceCtx, forStatus = false): number {
  return 1 + derived(w, a).durationInc * (forStatus ? 1 : ctx.durShare);
}
/** 기술·궁극의 실제 재사용과 기력. heavy·whirl·evade는 MoveAgg의 배율을 더 곱한다 */
export const abilityCooldown = (w: SimWorld, a: SimActor, ability: Ability, rank = 1): number => num(ability.cooldown, rank) * derived(w, a).cooldownMul;
export const abilityMana = (w: SimWorld, a: SimActor, ability: Ability, rank = 1): number => num(ability.mana, rank) * derived(w, a).manaCostMul;
