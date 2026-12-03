// 장비·능력치·세트·소켓·룬워드·무기 레벨을 모아 전투 빌드(ActorBuild)를 만들고 화면의 능력치 표를 준다.
//
// 시뮬레이션(sim/stats.ts)과의 약속
// · sheet에는 장비·소켓·세트와 찍은 능력치가 원래 값 그대로 들어 있다(힘 1점 = strength flat 1). 파생 능력치로의 환산은 시뮬레이션이 한 번 한다.
// · 캐릭터 레벨의 기본값(heroLife·heroMana), 무기 유형의 기본 치명·고유 성질, 궁극의 mods·triggers는 넣지 않는다. 시뮬레이션이 더한다.
// · weapon.dmg에는 무기 레벨과 다시 익기가 곱해져 있다. weaponDmg·dmgMin·dmgMax는 sheet에 남고 시뮬레이션이 적용한다.
import type { SheetRow } from '@/app/contract';
import type { ActorBuild, EquipSlot, HeroSetup, ItemBase, ItemInstance, ModKind, MoveMod, PotionSlot, SaveData, StatId, StatSheet, Trigger, WeaponRuntime } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { addMods, addStat, clamp, cloneSheet, pct, stat } from '@/core/util';
import {
  ACTIONS, ARMOR_CAP, ATTRIBUTE, DB, ECONOMY, RESIST_CAP, START, STAT_TEXT, STRENGTH_ELEMENT_DMG, WEAPON_CLASS_DEFS, WEAPON_LEVEL_DAMAGE, armorK, damageStatsFor, getRuneword, getUnique, heroLife, heroMana, swingTiming, weaponGrowthMul, xpToNext, LEVEL_CAP,
} from '@/data';
import { createPlain, isTwoHanded, itemBase, itemName, itemStatLines, maxWeaponLevel, socketMods, ultimateOpen, unmetReq, type HeroNumbers } from './items';

export type Equip = Partial<Record<EquipSlot, ItemInstance>>;
export type SetIndex = 0 | 1;
export const weaponSlot = (set: SetIndex): 'weapon1' | 'weapon2' => (set === 0 ? 'weapon1' : 'weapon2');
export const shieldSlot = (set: SetIndex): 'shield1' | 'shield2' => (set === 0 ? 'shield1' : 'shield2');
const SHARED: readonly EquipSlot[] = ['helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];

/** 이 장비를 놓을 수 있는 자리 */
export function slotsFor(item: Pick<ItemInstance, 'base'>): readonly EquipSlot[] {
  const slot = itemBase(item).slot;
  return slot === 'weapon' ? ['weapon1', 'weapon2'] : slot === 'shield' ? ['shield1', 'shield2'] : slot === 'ring' ? ['ring1', 'ring2'] : [slot];
}
export type Placement = { ok: true; equip: Equip; /** 자리를 내준 장비 */ removed: ItemInstance[] } | { ok: false; reason: string };
/** 자리에 놓았을 때의 착용. 양손 무기는 그 벌의 방패를 빼고, 양손 무기를 든 벌에는 방패를 끼지 못한다. 저장은 바꾸지 않는다 */
export function place(equip: Equip, item: ItemInstance, slot: EquipSlot): Placement {
  if (!slotsFor(item).includes(slot)) return { ok: false, reason: '이 자리에는 낄 수 없습니다' };
  const next: Equip = { ...equip };
  const removed: ItemInstance[] = [];
  const old = next[slot];
  if (old && old.uid !== item.uid) removed.push(old);
  next[slot] = item;
  for (const set of [0, 1] as const) {
    const weapon = next[weaponSlot(set)], shield = next[shieldSlot(set)];
    if (!weapon || !shield || !isTwoHanded(weapon)) continue;
    if (slot === shieldSlot(set)) return { ok: false, reason: '양손 무기를 든 벌에는 방패를 낄 수 없습니다' };
    removed.push(shield);
    delete next[shieldSlot(set)];
  }
  return { ok: true, equip: next, removed };
}

/* ───────────────────────── 1. 조립 ───────────────────────── */

/** 무기 레벨과 다시 익기를 곱한 기본 피해 */
export function grownDamage(item: ItemInstance, heroLevel: number): [number, number] {
  const base = itemBase(item);
  const dmg = item.dmg ?? [base.dmg?.[0] ?? 1, base.dmg?.[1] ?? 2];
  const mul = weaponGrowthMul(base.qlvl, item.ilvl, item.level, heroLevel);
  return [dmg[0] * mul, dmg[1] * mul];
}
/** 장비의 고정 피해(최소·최대·추가 원소)가 받는 무기 레벨 몫 */
export const weaponLevelMul = (level: number): number => 1 + WEAPON_LEVEL_DAMAGE * Math.max(0, level - 1);

export interface Compiled {
  build: ActorBuild;
  /** 점수와 장비를 더한 능력치 */ attributes: HeroNumbers['attributes'];
  /** 세트 id → 낀 조각 수 */ sets: ReadonlyMap<string, number>;
  /** 요구치를 못 채워 힘을 내지 못하는 장비의 uid */ idle: readonly string[];
}
/** enforce: 요구치를 못 채운 장비는 낀 채로 힘을 내지 않는다(무기는 기본 피해만 남는다). trust는 검사하지 않을 장비 */
interface AssembleOpts { enforce: boolean; trust?: string }

const ATTRS = ['strength', 'dexterity', 'vitality', 'spirit'] as const;

export function assemble(hero: HeroNumbers, equip: Equip, set: SetIndex, opts: AssembleOpts): Compiled | null {
  const weapon = equip[weaponSlot(set)];
  if (!weapon) return null;
  const weaponDef = itemBase(weapon);
  if (!weaponDef.weaponClass) return null;
  const shield = isTwoHanded(weapon) ? undefined : equip[shieldSlot(set)];
  const worn: ItemInstance[] = [weapon];
  if (shield) worn.push(shield);
  for (const slot of SHARED) {
    const item = equip[slot];
    if (item) worn.push(item);
  }

  const sheet: StatSheet = {};
  const triggers: Trigger[] = [];
  /** triggers와 같은 순서의 출처(아이템 uid, 세트 보너스는 세트 id). 두 벌의 같은 고유가 재사용을 나눠 쓰지 않게 한다(B06) */
  const sources: string[] = [];
  const moves: MoveMod[] = [];
  const pieces = new Map<string, Set<string>>();
  const idle: string[] = [];
  for (const item of worn) {
    if (opts.enforce && item.uid !== opts.trust && unmetReq(item, hero)) {
      idle.push(item.uid);
      continue;
    }
    const slot = itemBase(item).slot;
    if (item.armor) addStat(sheet, 'armor', 'flat', item.armor);
    if (item.block) addStat(sheet, 'block', 'flat', item.block);
    for (const l of itemStatLines(item)) for (const m of l.mods) addStat(sheet, m.stat, m.kind, m.value);
    for (const id of item.socketed) addMods(sheet, socketMods(slot, id));
    const special = item.unique !== undefined ? getUnique(item.unique) : item.runeword !== undefined ? getRuneword(item.runeword) : undefined;
    if (special?.triggers) for (const t of special.triggers) { triggers.push(t); sources.push(item.uid); }
    if (special?.moves) moves.push(...special.moves);
    if (item.set !== undefined && item.setPiece !== undefined) {
      const have = pieces.get(item.set);
      if (have) have.add(item.setPiece);
      else pieces.set(item.set, new Set([item.setPiece]));
    }
  }
  const sets = new Map<string, number>();
  for (const [id, have] of pieces) {
    sets.set(id, have.size);
    for (const bonus of DB.sets.get(id)?.bonuses ?? []) {
      if (bonus.count > have.size) continue;
      addMods(sheet, bonus.mods);
      if (bonus.triggers) for (const t of bonus.triggers) { triggers.push(t); sources.push(id); }
      if (bonus.moves) moves.push(...bonus.moves);
    }
  }

  const attributes = { strength: 0, dexterity: 0, vitality: 0, spirit: 0 };
  for (const a of ATTRS) {
    if (hero.attributes[a] !== 0) addStat(sheet, a, 'flat', hero.attributes[a]);
    attributes[a] = stat(sheet, a);
  }
  const runtime: WeaponRuntime = {
    uid: weapon.uid, base: weapon.base, weaponClass: weaponDef.weaponClass, dmg: grownDamage(weapon, hero.level), quality: weapon.quality, level: weapon.level, maxLevel: maxWeaponLevel(weapon), xp: weapon.xp,
    ultimateOpen: ultimateOpen(weapon) && !idle.includes(weapon.uid), art: weaponDef.art, name: itemName(weapon),
  };
  if (weapon.ultimate !== undefined) runtime.ultimate = weapon.ultimate;
  // 그리기가 든 방패와 고유 무기 그림을 알 수 있게 붙인다(계약 밖의 선택 필드. 렌더러가 읽는다)
  if (weapon.unique !== undefined) (runtime as WeaponRuntime & { unique?: string }).unique = weapon.unique;
  const build: ActorBuild & { shieldArt?: ItemBase['art'] } = { level: hero.level, sheet, weapon: runtime, shield: shield !== undefined && !idle.includes(shield.uid), triggers, triggerSources: sources, moves };
  if (shield && build.shield) build.shieldArt = itemBase(shield).art;
  return { build, attributes, sets, idle };
}

/** 한 벌의 빌드. 요구치는 보지 않는다(동료처럼 능력치를 따로 정한 빌드도 쓴다) */
export const compileSet = (save: SaveData, set: SetIndex): ActorBuild | null => assemble(save, save.equip, set, { enforce: false })?.build ?? null;

/** 벨트 네 칸. 같은 물약을 여러 칸에 놓으면 가진 것을 앞 칸부터 나눈다 */
export function beltPotions(save: SaveData): (PotionSlot | null)[] {
  const left = new Map<string, number>();
  return Array.from({ length: ECONOMY.potion.beltSlots }, (_, i) => {
    const id = save.belt[i];
    if (!id) return null;
    const have = left.get(id) ?? save.potions[id] ?? 0;
    const count = Math.min(ECONOMY.potion.slotStack, have);
    left.set(id, have - count);
    return { id, count };
  });
}

/** 판에 들어갈 영웅. 1벌이 비었으면 2벌을 첫 벌로 쓴다 */
export function compileHero(save: SaveData): HeroSetup {
  const make = (set: SetIndex): ActorBuild | null => assemble(save, save.equip, set, { enforce: true })?.build ?? null;
  const first = make(0), second = make(1);
  const main = first ?? second ?? bareHands(save);
  const other = first ? second : null;
  return { name: save.name, look: { ...save.look }, sets: [main, other], activeSet: other ? save.activeSet : 0, potions: beltPotions(save) };
}
/** 무기를 모두 잃은 저장이라도 시작 무기로 판에 들어간다 */
function bareHands(save: SaveData): ActorBuild {
  const kit = START.equip[0];
  const weapon = createPlain(createRng(1), kit.base, 'normal', 1, 'bare');
  const c = assemble(save, { ...save.equip, weapon1: weapon }, 0, { enforce: true, trust: weapon.uid });
  if (!c) throw new Error(`시작 무기를 조립할 수 없습니다: ${kit.base}`);
  return c.build;
}

/* ───────────────────────── 2. 화면에 쓰는 값 ───────────────────────── */

const trim = (v: number, digits: number): string => String(Number(v.toFixed(digits)));
const signed = (v: number, digits: number): string => `${v < 0 ? '−' : '+'}${trim(Math.abs(v), digits)}`;
/** 부호가 붙은 값. flat은 표기 규약(fmt), inc·more는 언제나 % */
export function formatStat(id: StatId, kind: ModKind, value: number): string {
  if (kind !== 'flat') return `${signed(value * 100, 1)}%${kind === 'more' ? ' (따로 곱함)' : ''}`;
  switch (STAT_TEXT[id].fmt) {
    case 'pct': return `${signed(value * 100, 1)}%`;
    case 'sec': return `${signed(value, 2)}초`;
    case 'range': return `${signed(value, 1)}스터드`;
    default: return signed(value, 1);
  }
}

export interface Derived {
  dps: number; hit: [number, number]; attacksPerSec: number; life: number; mana: number; armor: number; /** 같은 레벨 적에게 물리 피해 감소 */ armorPct: number;
  crit: number; critDamage: number; block: number; evasion: number; resist: Record<'fire' | 'cold' | 'lightning' | 'poison', number>;
}
/** 무기 유형의 고유 성질과 기본 능력치의 환산까지 더한 능력치(화면용). 판에서는 시뮬레이션이 같은 식을 쓴다 */
export function fullSheet(build: ActorBuild): StatSheet {
  const s = cloneSheet(build.sheet);
  addMods(s, WEAPON_CLASS_DEFS[build.weapon.weaponClass].passive.mods);
  const put = (id: StatId, kind: ModKind, value: number): void => {
    if (value !== 0) addStat(s, id, kind, value);
  };
  const str = stat(s, 'strength'), dex = stat(s, 'dexterity'), vit = stat(s, 'vitality'), spi = stat(s, 'spirit');
  put('physDmg', 'inc', str * ATTRIBUTE.strength.physDmg);
  put('armor', 'flat', str * ATTRIBUTE.strength.armor);
  for (const id of ['fireDmg', 'coldDmg', 'lightDmg', 'poisonDmg'] as const) put(id, 'inc', str * STRENGTH_ELEMENT_DMG);
  put('attackSpeed', 'inc', dex * ATTRIBUTE.dexterity.attackSpeed);
  put('critChance', 'flat', dex * ATTRIBUTE.dexterity.critChance);
  put('evasion', 'flat', dex * ATTRIBUTE.dexterity.evasion);
  put('life', 'flat', vit * ATTRIBUTE.vitality.life);
  put('lifeRegen', 'flat', vit * ATTRIBUTE.vitality.lifeRegen);
  put('mana', 'flat', spi * ATTRIBUTE.spirit.mana);
  put('skillDmg', 'inc', spi * ATTRIBUTE.spirit.skillDmg);
  put('ultimateDmg', 'inc', spi * ATTRIBUTE.spirit.ultimateDmg);
  put('resAll', 'flat', spi * ATTRIBUTE.spirit.resAll);
  return s;
}
const RES = { fire: 'resFire', cold: 'resCold', lightning: 'resLight', poison: 'resPoison' } as const;
const ADD = [['fire', 'addFire'], ['cold', 'addCold'], ['lightning', 'addLight'], ['poison', 'addPoison']] as const;

/** 기본 공격 연속기 한 바퀴의 평균 초당 피해(한 대상, 치명 포함)와 생존 수치 */
export function derive(build: ActorBuild): Derived {
  const D = ACTIONS.damage;
  const cls = WEAPON_CLASS_DEFS[build.weapon.weaponClass];
  const s = fullSheet(build);
  const incFor = (el: 'physical' | 'fire' | 'cold' | 'lightning' | 'poison'): number => damageStatsFor(el, ['basic']).reduce((sum, id) => sum + pct(s, id), 1);
  const level = weaponLevelMul(build.weapon.level), weaponMul = 1 + pct(s, 'weaponDmg'), physMul = incFor('physical');
  let added = 0;
  for (const [el, id] of ADD) {
    const v = stat(s, id);
    if (v > 0) added += v * level * incFor(el);
  }
  const lo = Math.max(1, build.weapon.dmg[0] * weaponMul + stat(s, 'dmgMin') * level), hi = Math.max(lo, build.weapon.dmg[1] * weaponMul + stat(s, 'dmgMax') * level);
  const hit: [number, number] = [lo * physMul + added, hi * physMul + added];
  const crit = clamp(cls.baseCrit + D.critBase + stat(s, 'critChance'), 0, D.critMax);
  const critDamage = Math.min(D.critDamageMax, D.critDamageBase + stat(s, 'critDamage'));
  let time = 0, mul = 0;
  for (const swing of cls.combo) {
    const t = swingTiming(swing, pct(s, 'attackSpeed'));
    time += t.duration;
    mul += swing.mul * t.damageMul;
  }
  const life = stat(s, 'life', heroLife(build.level)) * (1 + pct(s, 'lifePct'));
  const mana = stat(s, 'mana', heroMana(build.level)) * (1 + pct(s, 'manaPct'));
  const armor = Math.max(0, stat(s, 'armor') * (1 + pct(s, 'armorPct')));
  const all = stat(s, 'resAll');
  const res = (id: 'resFire' | 'resCold' | 'resLight' | 'resPoison'): number => clamp(stat(s, id) + all, D.resistMin, RESIST_CAP);
  return {
    dps: (((hit[0] + hit[1]) / 2) * (1 + crit * critDamage) * mul) / time, hit, attacksPerSec: cls.combo.length / time, life, mana, armor, armorPct: Math.min(ARMOR_CAP, armor / (armor + armorK(build.level))),
    crit, critDamage, block: build.shield ? clamp(stat(s, 'block'), 0, ACTIONS.shield.blockMax) : 0, evasion: clamp(stat(s, 'evasion'), 0, D.evasionMax),
    resist: { fire: res(RES.fire), cold: res(RES.cold), lightning: res(RES.lightning), poison: res(RES.poison) },
  };
}

const num = (v: number): string => Math.round(v).toLocaleString('en-US');
const percent = (v: number): string => `${trim(v * 100, 1)}%`;
/** 캐릭터 창에 값이 있을 때만 보이는 줄 */
const EXTRA_ROWS: readonly { group: string; stats: readonly StatId[] }[] = [
  { group: '공격', stats: ['damage', 'physDmg', 'basicDmg', 'heavyDmg', 'whirlDmg', 'skillDmg', 'ultimateDmg', 'summonDmg', 'vsElite', 'vsBoss', 'vsFull', 'vsLow', 'executeBelow', 'cooldown', 'area', 'duration', 'projectiles', 'pierce', 'knockback', 'stunPower'] },
  { group: '원소와 상태', stats: ['fireDmg', 'coldDmg', 'lightDmg', 'poisonDmg', 'addFire', 'addCold', 'addLight', 'addPoison', 'statusDmg', 'statusChance'] },
  { group: '방어', stats: ['lifeRegen', 'lifeOnHit', 'lifeOnKill', 'leech', 'damageTaken', 'thorns', 'shieldPower', 'healPower'] },
  { group: '기력과 움직임', stats: ['manaRegen', 'manaOnHit', 'manaOnKill', 'manaCost', 'moveSpeed', 'evadeCooldown', 'evadeCharges', 'evadeDistance'] },
  { group: '수확', stats: ['goldFind', 'magicFind', 'runeFind', 'xpGain', 'weaponXp', 'harvest', 'pickup', 'cardLuck', 'rerolls', 'potionPower'] },
  { group: '카드 계열', stats: ['schoolBlade', 'schoolSplat', 'schoolFire', 'schoolFrost', 'schoolStorm', 'schoolVine', 'schoolAll'] },
];
/** 그 능력치의 합을 한 글자로. 곱이 따로 있으면 % 하나로 모은다 */
function totalText(s: StatSheet, id: StatId): string | null {
  const v = s[id];
  if (!v || (v.flat === 0 && v.inc === 0 && v.more === 1)) return null;
  if (v.inc === 0 && v.more === 1) return formatStat(id, 'flat', v.flat);
  return STAT_TEXT[id].fmt === 'pct' ? formatStat(id, 'inc', pct(s, id)) : formatStat(id, 'flat', stat(s, id));
}

/** 캐릭터 창의 능력치 표. 그 벌에 무기가 없으면 능력치와 경험치만 준다 */
export function sheetRows(save: SaveData, set: SetIndex): SheetRow[] {
  const c = assemble(save, save.equip, set, { enforce: true });
  const rows: SheetRow[] = [];
  const row = (group: string, label: string, value: string, tip?: string): void => {
    rows.push(tip === undefined ? { group, label, value } : { group, label, value, tip });
  };
  row('캐릭터', '레벨', String(save.level));
  row('캐릭터', '경험치', save.level >= LEVEL_CAP ? '가장 높은 레벨' : `${num(save.xp)} / ${num(xpToNext(save.level))}`);
  for (const a of ATTRS) {
    const total = c ? c.attributes[a] : save.attributes[a];
    const gear = total - save.attributes[a];
    row('캐릭터', STAT_TEXT[a].label, gear === 0 ? num(total) : `${num(total)} (${signed(gear, 0)})`, STAT_TEXT[a].tooltip);
  }
  if (!c) return rows;
  const { build } = c;
  const d = derive(build);
  const s = fullSheet(build);
  row('공격', '초당 피해', num(d.dps), '기본 공격을 쉬지 않고 이을 때 한 대상에게 주는 평균 피해입니다. 치명타를 포함합니다.');
  row('공격', '한 타 피해', `${num(d.hit[0])}~${num(d.hit[1])}`, '기본 공격 배율 100%의 피해입니다. 무기 레벨과 피해 증가를 포함합니다.');
  row('공격', '초당 공격', trim(d.attacksPerSec, 2), STAT_TEXT.attackSpeed.tooltip);
  row('공격', STAT_TEXT.attackSpeed.label, formatStat('attackSpeed', 'inc', Math.min(ACTIONS.attack.speedIncMax, pct(s, 'attackSpeed'))), `${STAT_TEXT.attackSpeed.tooltip} 상한 ${percent(ACTIONS.attack.speedIncMax)}.`);
  row('공격', STAT_TEXT.critChance.label, percent(d.crit), `${STAT_TEXT.critChance.tooltip} 상한 ${percent(ACTIONS.damage.critMax)}.`);
  row('공격', STAT_TEXT.critDamage.label, formatStat('critDamage', 'flat', d.critDamage), STAT_TEXT.critDamage.tooltip);
  row('방어', '생명력', num(d.life), STAT_TEXT.life.tooltip);
  row('방어', '방어도', `${num(d.armor)} (${percent(d.armorPct)})`, `${STAT_TEXT.armor.tooltip} 괄호는 같은 레벨의 적에게 줄이는 비율입니다.`);
  if (build.shield) row('방어', STAT_TEXT.block.label, percent(d.block), `${STAT_TEXT.block.tooltip} 상한 ${percent(ACTIONS.shield.blockMax)}.`);
  row('방어', STAT_TEXT.evasion.label, percent(d.evasion), `${STAT_TEXT.evasion.tooltip} 상한 ${percent(ACTIONS.damage.evasionMax)}.`);
  row('방어', STAT_TEXT.resFire.label, percent(d.resist.fire), STAT_TEXT.resFire.tooltip);
  row('방어', STAT_TEXT.resCold.label, percent(d.resist.cold), STAT_TEXT.resCold.tooltip);
  row('방어', STAT_TEXT.resLight.label, percent(d.resist.lightning), STAT_TEXT.resLight.tooltip);
  row('방어', STAT_TEXT.resPoison.label, percent(d.resist.poison), STAT_TEXT.resPoison.tooltip);
  row('기력과 움직임', '기력', num(d.mana), STAT_TEXT.mana.tooltip);
  for (const g of EXTRA_ROWS) {
    for (const id of g.stats) {
      const text = totalText(s, id);
      if (text !== null) row(g.group, STAT_TEXT[id].label, text, STAT_TEXT[id].tooltip);
    }
  }
  return rows;
}
