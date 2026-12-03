// 장비 생성과 읽기: 베이스·품질·옵션·소켓·궁극 굴림, 전장 고유·세트·룬워드 만들기, 이름과 요구치, 능력치 줄.
import type { AffixDef, ItemBase, ItemInstance, ItemSlot, ModKind, Modifier, Quality, Rng, RollMod, RunewordDef, StatId, UniqueDef, WeaponClass } from '@/core/contracts';
import { WEAPON_CLASSES } from '@/core/contracts';
import { clamp } from '@/core/util';
import {
  AFFIX_RULES, DB, DROPS, ITEM_BASES, LEVEL_CAP, RANK_LEVEL, RARE_PREFIX, RARE_SUFFIX, RUNEWORDS, SET_PIECES, SOCKETED_PREFIX, STAT_TEXT, UNIQUES, UNIQUE_RANK_WEAPON_DMG, WEAPON_CLASS_DEFS, WEAPON_MAX_LEVEL,
  affixesFor, arenaChances, baseAtGrade, getAffix, getArena, getBase, getRuneword, getSetPiece, getUnique, itemLevel, qualityChance, ripeArmor, ripeWeapon, ultimatePool, type SetPieceRef,
} from '@/data';

export type Rank = 0 | 1 | 2;
type Grade = 1 | 2 | 3;

/* ───────────────────────── 1. 읽기 ───────────────────────── */

export const itemBase = (item: Pick<ItemInstance, 'base'>): ItemBase => getBase(item.base);
export const itemSlot = (item: Pick<ItemInstance, 'base'>): ItemSlot => getBase(item.base).slot;
export const isWeapon = (item: Pick<ItemInstance, 'base'>): boolean => getBase(item.base).slot === 'weapon';
export const weaponClassOf = (item: Pick<ItemInstance, 'base'>): WeaponClass | undefined => getBase(item.base).weaponClass;
export function isTwoHanded(item: Pick<ItemInstance, 'base'>): boolean {
  const cls = getBase(item.base).weaponClass;
  return cls !== undefined && WEAPON_CLASS_DEFS[cls].hands === 2;
}
export const maxWeaponLevel = (item: Pick<ItemInstance, 'quality'>): number => WEAPON_MAX_LEVEL[item.quality];
/** 무기를 끝까지 키워 궁극이 열렸는가 */
export const ultimateOpen = (item: ItemInstance): boolean => item.ultimate !== undefined && item.level >= maxWeaponLevel(item);

/** 고유·세트의 실제 등급 레벨 */
export const effectiveQlvl = (qlvl: number, rank: Rank): number => Math.min(LEVEL_CAP, qlvl + RANK_LEVEL[rank]);
export const setPieceQlvl = (ref: SetPieceRef): number => getArena(ref.set.arena).baseLevel + (ref.piece.band - 1) * 5;

export interface ItemReq { level: number; str: number; dex: number }
export function itemReq(item: ItemInstance): ItemReq {
  const base = getBase(item.base);
  const rank = (base.grade - 1) as Rank;
  let level = base.reqLevel;
  for (const a of item.affixes) level = Math.max(level, getAffix(a.id).reqLevel);
  if (item.unique !== undefined) level = Math.max(level, effectiveQlvl(getUnique(item.unique).qlvl, rank) - DROPS.item.heroAhead);
  if (item.setPiece !== undefined) level = Math.max(level, effectiveQlvl(setPieceQlvl(getSetPiece(item.setPiece)), rank) - DROPS.item.heroAhead);
  if (item.runeword !== undefined) level = Math.max(level, getRuneword(item.runeword).reqLevel);
  for (const id of item.socketed) level = Math.max(level, (DB.runes.get(id) ?? DB.gems.get(id))?.reqLevel ?? 1);
  return { level: clamp(level, 1, LEVEL_CAP), str: base.reqStr ?? 0, dex: base.reqDex ?? 0 };
}

export interface HeroNumbers { level: number; attributes: { strength: number; dexterity: number; vitality: number; spirit: number } }
/** 요구 능력치는 찍은 점수만 본다. 장비가 서로의 요구를 떠받치는 고리를 만들지 않는다 */
export function unmetReq(item: ItemInstance, hero: HeroNumbers): { what: 'level' | 'str' | 'dex'; need: number } | null {
  const req = itemReq(item);
  if (hero.level < req.level) return { what: 'level', need: req.level };
  if (hero.attributes.strength < req.str) return { what: 'str', need: req.str };
  if (hero.attributes.dexterity < req.dex) return { what: 'dex', need: req.dex };
  return null;
}

export function itemName(item: ItemInstance): string {
  const base = getBase(item.base);
  switch (item.quality) {
    case 'magic': {
      const defs = item.affixes.map((a) => getAffix(a.id));
      return [...defs.filter((d) => d.kind === 'prefix'), ...defs.filter((d) => d.kind === 'suffix'), base].map((d) => d.name).join(' ');
    }
    case 'rare': return item.rareName ?? base.name;
    case 'unique': return item.unique !== undefined ? getUnique(item.unique).name : base.name;
    case 'set': return item.setPiece !== undefined ? getSetPiece(item.setPiece).piece.name : base.name;
    case 'runeword': return item.runeword !== undefined ? getRuneword(item.runeword).name : base.name;
    default: return item.sockets > 0 ? `${SOCKETED_PREFIX} ${base.name}` : base.name;
  }
}

/** 능력치 한 줄(옵션 하나가 두 능력치를 줄 수 있다) */
export interface ItemStatLine { from: 'implicit' | 'affix' | 'unique' | 'set' | 'runeword'; id: string; mods: { stat: StatId; kind: ModKind; value: number; min: number; max: number }[] }

/** 고유 무기의 등급 보정. 굴림에는 넣지 않고 읽을 때 더한다 */
export const uniqueRankBonus = (item: ItemInstance): number => (item.unique === undefined ? 0 : UNIQUE_RANK_WEAPON_DMG[getUnique(item.unique).band][getBase(item.base).grade - 1]);

const statLine = (from: ItemStatLine['from'], id: string, defs: readonly RollMod[], rolls: readonly number[], bonus = 0): ItemStatLine => ({
  from, id,
  mods: defs.map((m, i) => {
    const add = m.stat === 'weaponDmg' ? bonus : 0;
    return { stat: m.stat, kind: m.kind, value: tidy((rolls[i] ?? m.min) + add), min: tidy(m.min + add), max: tidy(m.max + add) };
  }),
});
/** 소켓을 뺀 장비 자신의 능력치 줄. 화면 순서와 같다 */
export function itemStatLines(item: ItemInstance): ItemStatLine[] {
  const base = getBase(item.base);
  const out: ItemStatLine[] = [];
  if (base.implicit?.length) out.push(statLine('implicit', base.code, base.implicit, item.implicit));
  for (const a of item.affixes) out.push(statLine('affix', a.id, getAffix(a.id).mods, a.rolls));
  const each = (from: ItemStatLine['from'], id: string, mods: readonly RollMod[], bonus = 0): void => {
    mods.forEach((m, i) => out.push(statLine(from, id, [m], [item.rolls?.[i] ?? m.min], bonus)));
  };
  if (item.unique !== undefined) each('unique', item.unique, getUnique(item.unique).mods, uniqueRankBonus(item));
  if (item.setPiece !== undefined) each('set', item.setPiece, getSetPiece(item.setPiece).piece.mods);
  if (item.runeword !== undefined) each('runeword', item.runeword, getRuneword(item.runeword).mods);
  return out;
}
/** 박힌 것 하나가 이 부위에서 주는 능력치 */
export function socketMods(slot: ItemSlot, id: string): readonly Modifier[] {
  const def = DB.runes.get(id) ?? DB.gems.get(id);
  if (!def) return [];
  return slot === 'weapon' ? def.weapon : slot === 'shield' ? def.shield : def.armor;
}

/* ───────────────────────── 2. 굴림 ───────────────────────── */

/** 저장할 값의 소수 꼬리를 잘라 같은 굴림이 언제나 같은 수가 되게 한다 */
function tidy(v: number): number {
  return Math.round(v * 1e6) / 1e6;
}
export const rollStep = (m: RollMod): number => m.step ?? (m.kind !== 'flat' || STAT_TEXT[m.stat].fmt === 'pct' ? 0.01 : 1);
export function rollMod(rng: Rng, m: RollMod): number {
  const step = rollStep(m);
  return tidy(m.min + step * rng.int(0, Math.round((m.max - m.min) / step)));
}
export const rollMods = (rng: Rng, mods: readonly RollMod[] | undefined): number[] => (mods ?? []).map((m) => rollMod(rng, m));

/* ── 옵션 ── */

interface AffixPool { prefix: readonly AffixDef[]; suffix: readonly AffixDef[]; core: readonly AffixDef[] }
const ladderOf = (id: string): string => id.replace(/_\d+$/, '');
const poolCache = new Map<string, AffixPool>();
/** 부위·품질마다 단계표를 한 번만 묶어 둔다(높은 단계 먼저). 새 레벨의 풀은 자르기만 한다 */
const ladderCache = new Map<string, readonly (readonly AffixDef[])[]>();
function laddersFor(base: ItemBase, rare: boolean): readonly (readonly AffixDef[])[] {
  const key = `${base.slot}:${base.weaponClass ?? ''}:${rare ? 1 : 0}`;
  const hit = ladderCache.get(key);
  if (hit) return hit;
  const ladders = new Map<string, AffixDef[]>();
  for (const a of affixesFor(base)) {
    if (a.rareOnly && !rare) continue;
    const id = ladderOf(a.id);
    const list = ladders.get(id);
    if (list) list.push(a);
    else ladders.set(id, [a]);
  }
  const out = [...ladders.values()].map((l) => l.sort((a, b) => b.qlvl - a.qlvl));
  ladderCache.set(key, out);
  return out;
}
/** 부위·레벨에 맞는 옵션. 단계표마다 높은 tierWindow단계만 남긴다 */
export function affixPool(base: ItemBase, ilvl: number, rare: boolean): AffixPool {
  const key = `${base.slot}:${base.weaponClass ?? ''}:${ilvl}:${rare ? 1 : 0}`;
  const hit = poolCache.get(key);
  if (hit) return hit;
  const open: AffixDef[] = [];
  for (const ladder of laddersFor(base, rare)) {
    let taken = 0;
    for (const a of ladder) {
      if (a.qlvl > ilvl) continue;
      open.push(a);
      if (++taken >= AFFIX_RULES.tierWindow) break;
    }
  }
  const core: readonly string[] = AFFIX_RULES.weaponCore;
  const pool: AffixPool = { prefix: open.filter((a) => a.kind === 'prefix'), suffix: open.filter((a) => a.kind === 'suffix'), core: base.slot === 'weapon' ? open.filter((a) => a.kind === 'prefix' && core.includes(a.group)) : [] };
  poolCache.set(key, pool);
  return pool;
}

const offenseGroups: readonly string[] = AFFIX_RULES.offenseGroups;
const offenseSlots: readonly string[] = AFFIX_RULES.offenseSlots;

const countTable = (rules: { min: number; counts: readonly number[] }): readonly { weight: number; n: number }[] => rules.counts.map((weight, i) => ({ weight, n: rules.min + i }));
const COUNTS = { rare: countTable(AFFIX_RULES.rare), magic: countTable(AFFIX_RULES.magic) } as const;

function rollAffixDefs(rng: Rng, base: ItemBase, ilvl: number, rare: boolean): AffixDef[] {
  const rules = rare ? AFFIX_RULES.rare : AFFIX_RULES.magic;
  const pool = affixPool(base, ilvl, rare);
  const want = rng.weighted(rare ? COUNTS.rare : COUNTS.magic, (s) => s.weight).n;
  const picked: AffixDef[] = [];
  const groups = new Set<string>();
  const left: Record<'prefix' | 'suffix', number> = { prefix: rules.maxPrefix, suffix: rules.maxSuffix };
  const take = (list: readonly AffixDef[]): boolean => {
    const open = list.filter((a) => !groups.has(a.group));
    if (open.length === 0) return false;
    const a = rng.weighted(open, (x) => x.weight);
    picked.push(a);
    groups.add(a.group);
    left[a.kind]--;
    return true;
  };
  if (rare && pool.core.length > 0) take(pool.core);
  while (picked.length < want && (left.prefix > 0 || left.suffix > 0)) {
    const first = left.prefix <= 0 ? 'suffix' : left.suffix <= 0 ? 'prefix' : rng.chance(0.5) ? 'prefix' : 'suffix';
    if (take(pool[first])) continue;
    const other = first === 'prefix' ? 'suffix' : 'prefix';
    if (left[other] <= 0 || !take(pool[other])) break;
  }
  return picked;
}
export function rollAffixes(rng: Rng, base: ItemBase, ilvl: number, quality: 'magic' | 'rare'): ItemInstance['affixes'] {
  let defs = rollAffixDefs(rng, base, ilvl, quality === 'rare');
  if (quality === 'rare' && offenseSlots.includes(base.slot)) {
    for (let i = 0; i < AFFIX_RULES.offenseRerolls && !defs.some((d) => offenseGroups.includes(d.group)); i++) defs = rollAffixDefs(rng, base, ilvl, true);
  }
  return defs.map((d) => ({ id: d.id, rolls: rollMods(rng, d.mods) }));
}

export function rollRareName(rng: Rng): string {
  const prefix = rng.pick(RARE_PREFIX);
  const words = prefix.split(' ');
  const free = RARE_SUFFIX.filter((s) => !words.some((w) => w === s || w.includes(s) || s.includes(w)));
  return `${prefix} ${rng.pick(free)}`;
}

/* ── 소켓과 궁극 ── */

function rollSockets(rng: Rng, max: number, quality: Quality): number {
  if (max <= 0) return 0;
  switch (quality) {
    case 'normal': return rng.chance(0.4) ? 0 : rng.int(1, max);
    case 'magic': return rng.chance(0.25) ? Math.min(max, rng.int(1, 2)) : 0;
    case 'rare': return rng.chance(0.15) ? 1 : 0;
    case 'runeword': return 0;
    default: return rng.chance(0.1) ? 1 : 0;
  }
}
/** 한 칸씩 뚫을 수 있는 상한 */
export const socketCap = (item: Pick<ItemInstance, 'base' | 'quality'>): number => {
  const max = getBase(item.base).sockets;
  return item.quality === 'normal' ? max : item.quality === 'runeword' ? 0 : Math.min(max, item.quality === 'magic' ? 2 : 1);
};
export function rollUltimate(rng: Rng, cls: WeaponClass, quality: Quality): string | undefined {
  const pool = ultimatePool(cls, quality);
  return pool.length > 0 ? rng.weighted(pool, (u) => u.weight).id : undefined;
}

/* ───────────────────────── 3. 만들기 ───────────────────────── */

/** uid를 주지 않은 임시 이름. 저장에 들어갈 때 ops.addItem이 정식 uid로 바꾼다 */
const tempUid = (rng: Rng): string => `x${rng.fork(0x51ed).state().toString(36)}${rng.fork(0x9c37).state().toString(36)}`;

interface Forge { sockets?: number; uid?: string; unique?: UniqueDef; piece?: SetPieceRef }
/** 난수 순서: 기본 수치 → 암시 옵션 → 옵션 → 이름 → 고유·세트 굴림 → 소켓 → 궁극 */
function forge(rng: Rng, base: ItemBase, quality: Quality, ilvl: number, f: Forge): ItemInstance {
  const item: ItemInstance = { uid: f.uid ?? tempUid(rng), base: base.code, quality, ilvl, affixes: [], implicit: [], sockets: 0, socketed: [], level: 1, xp: 0, isNew: true };
  if (base.dmg) {
    const ripe = ripeWeapon(base.qlvl, ilvl);
    const lo = Math.max(1, Math.round(base.dmg[0] * ripe));
    item.dmg = [lo, Math.max(lo + 1, Math.round(base.dmg[1] * ripe))];
  }
  if (base.armor) item.armor = Math.round(rng.int(base.armor[0], base.armor[1]) * ripeArmor(base.qlvl, ilvl));
  if (base.block !== undefined) item.block = base.block;
  item.implicit = rollMods(rng, base.implicit);
  if (quality === 'magic' || quality === 'rare') item.affixes = rollAffixes(rng, base, ilvl, quality);
  if (quality === 'rare') item.rareName = rollRareName(rng);
  if (f.unique) {
    item.unique = f.unique.id;
    item.rolls = rollMods(rng, f.unique.mods);
  }
  if (f.piece) {
    item.set = f.piece.set.id;
    item.setPiece = f.piece.piece.id;
    item.rolls = rollMods(rng, f.piece.piece.mods);
  }
  item.sockets = f.sockets !== undefined ? clamp(f.sockets, 0, base.sockets) : rollSockets(rng, base.sockets, quality);
  if (base.weaponClass) {
    const ultimate = f.unique?.ultimate ?? rollUltimate(rng, base.weaponClass, f.unique ? 'rare' : quality);
    if (ultimate !== undefined) item.ultimate = ultimate;
  }
  return item;
}

/** 그 레벨에서 나올 수 있는 가장 높은 등급 */
const rankFor = (qlvl: number, base: string, ilvl: number): Rank => {
  for (const r of [2, 1] as const) if (effectiveQlvl(qlvl, r) <= ilvl && baseAtGrade(base, (r + 1) as Grade).qlvl <= ilvl) return r;
  return 0;
};
export function createUnique(rng: Rng, u: UniqueDef, ilvl: number, rank: Rank = rankFor(u.qlvl, u.base, ilvl), uid?: string): ItemInstance {
  const base = baseAtGrade(u.base, (rank + 1) as Grade);
  return forge(rng, base, 'unique', Math.max(ilvl, base.qlvl), { unique: u, uid });
}
export function createSetPiece(rng: Rng, ref: SetPieceRef, ilvl: number, rank: Rank = rankFor(setPieceQlvl(ref), ref.piece.base, ilvl), uid?: string): ItemInstance {
  const base = baseAtGrade(ref.piece.base, (rank + 1) as Grade);
  return forge(rng, base, 'set', Math.max(ilvl, base.qlvl), { piece: ref, uid });
}
/** 재료 무기의 기본 수치를 이어받은 새 무기. 레벨·경험치·궁극은 이어지지 않는다 */
export function createRuneword(rng: Rng, material: ItemInstance, rw: RunewordDef, uid: string): ItemInstance {
  const out: ItemInstance = {
    uid, base: material.base, quality: 'runeword', ilvl: material.ilvl, affixes: [], implicit: [...material.implicit], runeword: rw.id, rolls: rollMods(rng, rw.mods),
    sockets: rw.runes.length, socketed: [...rw.runes], ultimate: rw.ultimate, level: 1, xp: 0, isNew: true,
  };
  if (material.dmg) out.dmg = [material.dmg[0], material.dmg[1]];
  return out;
}
/** 시작 장비처럼 소켓 없이 베이스를 그대로 만든다 */
export function createPlain(rng: Rng, code: string, quality: 'normal' | 'magic' | 'rare', ilvl: number, uid: string): ItemInstance {
  const item = forge(rng, getBase(code), quality, Math.max(ilvl, getBase(code).qlvl), { uid, sockets: 0 });
  delete item.isNew;
  return item;
}

/* ── 후보 ── */

/** 급을 건너뛴 물건을 막는 창: ilvl − BASE_SPAN ≤ qlvl ≤ ilvl */
const BASE_SPAN = 24;
const baseCache = new Map<string, readonly ItemBase[]>();
export function baseCandidates(slot: ItemSlot, ilvl: number, cls?: WeaponClass): readonly ItemBase[] {
  const key = `${slot}:${cls ?? ''}:${ilvl}`;
  let list = baseCache.get(key);
  if (!list) {
    list = ITEM_BASES.filter((b) => b.slot === slot && (cls === undefined || b.weaponClass === cls) && b.qlvl <= ilvl && b.qlvl >= ilvl - BASE_SPAN);
    baseCache.set(key, list);
  }
  return list;
}
const SLOT_WEIGHTS = Object.entries(DROPS.item.slot) as [ItemSlot, number][];
export const rollSlot = (rng: Rng): ItemSlot => rng.weighted(SLOT_WEIGHTS, (s) => s[1])[0];
export const rollWeaponClass = (rng: Rng, equipped: readonly WeaponClass[] = []): WeaponClass =>
  rng.weighted(WEAPON_CLASSES, (c) => (equipped.includes(c) ? DROPS.item.weaponClass.equipped : DROPS.item.weaponClass.other));

export interface ArenaOnlyCtx { arena?: string; band?: number; rank?: Rank; /** min(구간 레벨, 캐릭터 레벨 + 2) */ ilvl: number; slot?: ItemSlot }
/** 정확한 구간의 후보와 더 얕은 구간의 후보 */
export interface Split<T> { exact: T[]; shallow: T[] }
function split<T>(list: readonly T[], ctx: ArenaOnlyCtx, read: (v: T) => { arena: string; band: number; qlvl: number; base: string }): Split<T> {
  const out: Split<T> = { exact: [], shallow: [] };
  for (const v of list) {
    const d = read(v);
    if (ctx.arena !== undefined && d.arena !== ctx.arena) continue;
    if (ctx.slot !== undefined && getBase(d.base).slot !== ctx.slot) continue;
    if (ctx.band !== undefined && d.band > ctx.band) continue;
    if (effectiveQlvl(d.qlvl, ctx.rank ?? 0) > ctx.ilvl) continue;
    if (baseAtGrade(d.base, ((ctx.rank ?? 0) + 1) as Grade).qlvl > ctx.ilvl) continue;
    (ctx.band === undefined || d.band === ctx.band ? out.exact : out.shallow).push(v);
  }
  return out;
}
export const uniqueCandidates = (ctx: ArenaOnlyCtx): Split<UniqueDef> => split(UNIQUES, ctx, (u) => u);
export const setCandidates = (ctx: ArenaOnlyCtx): Split<SetPieceRef> => split(SET_PIECES, ctx, (p) => ({ arena: p.set.arena, band: p.piece.band, qlvl: setPieceQlvl(p), base: p.piece.base }));

/** 도감에 없는 것이 더 잘 나온다 */
export interface Seen { uniques: readonly string[]; sets: readonly string[] }
export const pickUnique = (rng: Rng, list: readonly UniqueDef[], seen?: Seen): UniqueDef => rng.weighted(list, (u) => u.weight * (seen && !seen.uniques.includes(u.id) ? DROPS.arenaOnly.unseenMul : 1));
export const pickSetPiece = (rng: Rng, list: readonly SetPieceRef[], seen?: Seen): SetPieceRef => rng.weighted(list, (p) => (seen && !seen.sets.includes(p.piece.id) ? DROPS.arenaOnly.unseenMul : 1));

/** 하나의 난수를 정확한 구간 → 얕은 구간 → 대신 나오는 품질 순으로 견준다 */
export function rollArenaOnly<T>(rng: Rng, p: number, cand: Split<T>): readonly T[] | 'fallback' | null {
  const c = arenaChances(p, cand.exact.length > 0, cand.shallow.length > 0);
  const roll = rng.next();
  if (roll < c.exact) return cand.exact;
  if (roll < c.exact + c.shallow) return cand.shallow;
  return roll < c.exact + c.shallow + c.fallback ? 'fallback' : null;
}

export interface QualityCtx { luck: number; band: number; magicFind: number; /** 희귀에만 곱하는 얕은 구간 감쇠 */ shallow: number }
export type QualityRoll = { quality: Quality; uniques?: readonly UniqueDef[]; sets?: readonly SetPieceRef[] };
/** 희귀 → 매직 → 일반 */
const rollCommon = (rng: Rng, q: QualityCtx): Quality =>
  rng.chance(qualityChance('rare', q.luck, q.band, q.magicFind, q.shallow)) ? 'rare' : rng.chance(qualityChance('magic', q.luck, q.band, q.magicFind)) ? 'magic' : 'normal';
/** 고유 → 세트 → 희귀 → 매직 순. 모두 실패하면 일반 */
export function rollQuality(rng: Rng, q: QualityCtx, uniques: Split<UniqueDef>, sets: Split<SetPieceRef>): QualityRoll {
  const u = rollArenaOnly(rng, qualityChance('unique', q.luck, q.band, q.magicFind), uniques);
  if (u === 'fallback') return { quality: DROPS.arenaOnly.fallback };
  if (u) return { quality: 'unique', uniques: u };
  const s = rollArenaOnly(rng, qualityChance('set', q.luck, q.band, q.magicFind), sets);
  if (s === 'fallback') return { quality: DROPS.arenaOnly.fallback };
  if (s) return { quality: 'set', sets: s };
  return { quality: rollCommon(rng, q) };
}

/* ───────────────────────── 4. 생성 ───────────────────────── */

export interface GenerateOpts {
  rng: Rng; /** 구간 레벨. 캐릭터 레벨 + 2에서 자른다 */ ilvl: number; heroLevel: number; quality?: Quality; slot?: ItemSlot; base?: string; weaponClass?: WeaponClass;
  arena?: string; band?: number; rank?: Rank; magicFind?: number; /** 품질 확률 배율 */ luck?: number; /** 희귀의 얕은 구간 감쇠 */ shallow?: number;
  unique?: string; setPiece?: string; sockets?: number; /** 낀 두 벌의 유형(무게가 조금 높다) */ equipped?: readonly WeaponClass[]; seen?: Seen; uid?: string;
}
export function generateItem(o: GenerateOpts): ItemInstance {
  const { rng } = o;
  const ilvl = itemLevel(Math.floor(o.ilvl), o.heroLevel);
  if (o.unique !== undefined) return createUnique(rng, getUnique(o.unique), ilvl, o.rank, o.uid);
  if (o.setPiece !== undefined) return createSetPiece(rng, getSetPiece(o.setPiece), ilvl, o.rank, o.uid);

  const ctx: ArenaOnlyCtx = { arena: o.arena, band: o.band, rank: o.rank, ilvl, slot: o.slot };
  let quality = o.quality;
  if (quality === undefined) {
    const q: QualityCtx = { luck: o.luck ?? 1, band: o.band ?? 1, magicFind: o.magicFind ?? 0, shallow: o.shallow ?? 1 };
    // 베이스나 유형을 정해 부르면 그것을 무시하는 고유·세트는 굴리지 않는다
    const r = o.base !== undefined || o.weaponClass !== undefined ? { quality: rollCommon(rng, q) } : rollQuality(rng, q, uniqueCandidates(ctx), setCandidates(ctx));
    quality = r.quality;
  }
  if (quality === 'unique') {
    const c = uniqueCandidates(ctx), list = c.exact.length > 0 ? c.exact : c.shallow;
    if (list.length > 0) return createUnique(rng, pickUnique(rng, list, o.seen), ilvl, o.rank, o.uid);
    quality = DROPS.arenaOnly.fallback;
  } else if (quality === 'set') {
    const c = setCandidates(ctx), list = c.exact.length > 0 ? c.exact : c.shallow;
    if (list.length > 0) return createSetPiece(rng, pickSetPiece(rng, list, o.seen), ilvl, o.rank, o.uid);
    quality = DROPS.arenaOnly.fallback;
  } else if (quality === 'runeword') {
    const made = generateRuneword(o, ilvl);
    if (made) return made;
    quality = DROPS.arenaOnly.fallback;
  }
  const base = rollBase(o, ilvl);
  // 베이스를 정해 부른 장비는 적어도 그 베이스의 레벨이다
  return forge(rng, base, quality, Math.max(ilvl, base.qlvl), { sockets: o.sockets, uid: o.uid });
}
function rollBase(o: GenerateOpts, ilvl: number): ItemBase {
  if (o.base !== undefined) return getBase(o.base);
  const slot = o.weaponClass !== undefined ? 'weapon' : o.slot ?? rollSlot(o.rng);
  const cls = slot === 'weapon' ? o.weaponClass ?? rollWeaponClass(o.rng, o.equipped) : undefined;
  const all = baseCandidates(slot, ilvl, cls);
  const fit = o.sockets === undefined ? all : all.filter((b) => b.sockets >= (o.sockets ?? 0));
  return o.rng.weighted(fit.length > 0 ? fit : all, (b) => b.weight);
}
function generateRuneword(o: GenerateOpts, ilvl: number): ItemInstance | null {
  if (o.slot !== undefined && o.slot !== 'weapon') return null;
  const open: { rw: RunewordDef; bases: ItemBase[] }[] = [];
  for (const rw of RUNEWORDS) {
    if (rw.reqLevel > ilvl) continue;
    const bases = rw.classes.flatMap((c) => (o.weaponClass !== undefined && c !== o.weaponClass ? [] : baseCandidates('weapon', ilvl, c).filter((b) => b.sockets >= rw.runes.length && (o.base === undefined || b.code === o.base))));
    if (bases.length > 0) open.push({ rw, bases });
  }
  if (open.length === 0) return null;
  const { rw, bases } = o.rng.pick(open);
  const material = forge(o.rng, o.rng.weighted(bases, (b) => b.weight), 'normal', ilvl, { sockets: rw.runes.length, uid: o.uid });
  return createRuneword(o.rng, material, rw, material.uid);
}
