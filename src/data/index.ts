// 데이터 레지스트리. 모든 정의 배열을 한곳에 모으고 id로 찾는 Map과 조회 함수를 준다. 값은 각 데이터 파일이 소유한다.
import type {
  AffixDef, ArenaDef, BossDef, CardDef, EliteModDef, EnemyDef, GemDef, ItemBase, ItemSlot, PotionDef, Quality, ResonanceDef, RuneDef, RunewordDef, School, SetDef, StatId, UltimateDef, UniqueDef, WeaponClass,
} from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { num } from '@/core/util';
import type { AchievementDef } from './achievements';
import { ACHIEVEMENTS } from './achievements';
import { AFFIXES, affixTargets } from './affixes';
import { ARENAS } from './arenas';
import { ITEM_BASES } from './bases';
import { BOSSES } from './bosses';
import { BLADE_CARDS } from './cards/blade';
import { FIRE_CARDS } from './cards/fire';
import { FROST_CARDS } from './cards/frost';
import { FUSION_CARDS } from './cards/fusion';
import { RESONANCE_A } from './cards/resonanceA';
import { RESONANCE_B } from './cards/resonanceB';
import { SPLAT_CARDS } from './cards/splat';
import { STORM_CARDS } from './cards/storm';
import { VINE_CARDS } from './cards/vine';
import type { CompanionDef } from './companions';
import { COMPANIONS } from './companions';
import { ELITE_MODS } from './eliteMods';
import { ENEMIES } from './enemies';
import { GEMS } from './gems';
import { POTIONS } from './potions';
import { RUNES, RUNEWORDS } from './runes';
import { SCHOOL_DEFS } from './schools';
import { STATUS_DEFS } from './statuses';
import type { SummonDef } from './summons';
import { SUMMON_DEFS } from './summons';
import type { TipDef } from './tips';
import { TIPS } from './tips';
import type { TutorialStep } from './tutorial';
import { TUTORIAL } from './tutorial';
import { ARENA_ULTIMATES_A } from './ultimates/arenaA';
import { ARENA_ULTIMATES_B } from './ultimates/arenaB';
import { COMMON_ULTIMATES } from './ultimates/common';
import { RUNEWORD_ULTIMATES } from './ultimates/runeword';
import { SETS_A, UNIQUES_A } from './uniques/a';
import { SETS_B, UNIQUES_B } from './uniques/b';
import { WEAPON_CLASS_DEFS } from './weaponClasses';

export * from './achievements';
export * from './actions';
export * from './affixes';
export * from './arenas';
export * from './baseline';
export * from './bases';
export * from './bosses';
export * from './companions';
export * from './drops';
export * from './economy';
export * from './eliteMods';
export * from './enemies';
export * from './enemyAi';
export * from './gems';
export * from './labels';
export * from './lobby';
export * from './names';
export * from './potions';
export * from './runes';
export * from './schools';
export * from './statText';
export * from './statuses';
export * from './summons';
export * from './tips';
export * from './training';
export * from './tutorial';
export * from './weaponClasses';
export type { MotionSlot, UltimateMotion } from './ultimates/common';
export { COMMON_ULTIMATE_MOTIONS, ULTIMATE_CLIPS, ULTIMATE_RULES, ultimateDurationMul, ultimateMinCycle, ultimateSteps, ultimateUpkeep } from './ultimates/common';
export { UNIQUE_RANK_WEAPON_DMG } from './uniques/a';

/* ───────────────────────── 1. 모은 배열 ───────────────────────── */

/** 계열 카드 78장(계열마다 13장) */
export const SCHOOL_CARDS: readonly CardDef[] = [...BLADE_CARDS, ...SPLAT_CARDS, ...FIRE_CARDS, ...FROST_CARDS, ...STORM_CARDS, ...VINE_CARDS];
export { FUSION_CARDS };
export const CARDS: readonly CardDef[] = [...SCHOOL_CARDS, ...FUSION_CARDS];
export const RESONANCES: readonly ResonanceDef[] = [...RESONANCE_A, ...RESONANCE_B];
export { COMMON_ULTIMATES, RUNEWORD_ULTIMATES };
export const ARENA_ULTIMATES: readonly UltimateDef[] = [...ARENA_ULTIMATES_A, ...ARENA_ULTIMATES_B];
export const ULTIMATES: readonly UltimateDef[] = [...COMMON_ULTIMATES, ...ARENA_ULTIMATES, ...RUNEWORD_ULTIMATES];
export const UNIQUES: readonly UniqueDef[] = [...UNIQUES_A, ...UNIQUES_B];
export const SETS: readonly SetDef[] = [...SETS_A, ...SETS_B];
export type SetPieceDef = SetDef['pieces'][number];
export interface SetPieceRef { set: SetDef; piece: SetPieceDef }
export const SET_PIECES: readonly SetPieceRef[] = SETS.flatMap((set) => set.pieces.map((piece) => ({ set, piece })));
/** 적 35종과 보스 15종 */
export const ALL_ENEMIES: readonly EnemyDef[] = [...ENEMIES, ...BOSSES];

/* ───────────────────────── 2. id → 정의 ───────────────────────── */

const index = <T>(list: readonly T[], id: (v: T) => string): ReadonlyMap<string, T> => new Map(list.map((v) => [id(v), v]));
const byId = <T extends { id: string }>(list: readonly T[]): ReadonlyMap<string, T> => index(list, (v) => v.id);

export const DB = {
  cards: byId(CARDS),
  resonances: index(RESONANCES, (r) => `${r.school}:${r.count}`),
  ultimates: byId(ULTIMATES),
  bases: index(ITEM_BASES, (b) => b.code),
  affixes: byId(AFFIXES),
  uniques: byId(UNIQUES),
  sets: byId(SETS),
  setPieces: index(SET_PIECES, (p) => p.piece.id),
  runes: byId(RUNES),
  runewords: byId(RUNEWORDS),
  gems: byId(GEMS),
  potions: byId(POTIONS),
  /** 보스를 포함한다 */
  enemies: byId(ALL_ENEMIES),
  bosses: byId(BOSSES),
  eliteMods: byId(ELITE_MODS),
  arenas: byId(ARENAS),
  summons: new Map(Object.entries(SUMMON_DEFS)) as ReadonlyMap<string, SummonDef>,
  companions: byId<CompanionDef>(COMPANIONS),
  achievements: byId<AchievementDef>(ACHIEVEMENTS),
  tutorial: byId<TutorialStep>(TUTORIAL),
  tips: byId<TipDef>(TIPS),
  schools: SCHOOL_DEFS,
  statuses: STATUS_DEFS,
  weaponClasses: WEAPON_CLASS_DEFS,
} as const;

/* ───────────────────────── 3. 있어야 하는 정의(없으면 예외) ───────────────────────── */

function must<T>(map: ReadonlyMap<string, T>, kind: string, id: string): T {
  const v = map.get(id);
  if (v === undefined) throw new Error(`데이터에 없는 ${kind}: ${id}`);
  return v;
}
export const getCard = (id: string): CardDef => must(DB.cards, '카드', id);
export const getUltimate = (id: string): UltimateDef => must(DB.ultimates, '궁극', id);
export const getBase = (code: string): ItemBase => must(DB.bases, '베이스', code);
export const getAffix = (id: string): AffixDef => must(DB.affixes, '옵션', id);
export const getUnique = (id: string): UniqueDef => must(DB.uniques, '전장 고유', id);
export const getSet = (id: string): SetDef => must(DB.sets, '전장 세트', id);
export const getSetPiece = (id: string): SetPieceRef => must(DB.setPieces, '세트 조각', id);
export const getRune = (id: string): RuneDef => must(DB.runes, '룬', id);
export const getRuneword = (id: string): RunewordDef => must(DB.runewords, '룬워드', id);
export const getGem = (id: string): GemDef => must(DB.gems, '보석', id);
export const getPotion = (id: string): PotionDef => must(DB.potions, '물약', id);
export const getEnemy = (id: string): EnemyDef => must(DB.enemies, '적', id);
export const getBoss = (id: string): BossDef => must(DB.bosses, '보스', id);
export const getEliteMod = (id: string): EliteModDef => must(DB.eliteMods, '정예 변형', id);
export const getArena = (id: string): ArenaDef => must(DB.arenas, '전장', id);
export const getSummon = (id: string): SummonDef => must(DB.summons, '소환 유닛', id);
export const isBoss = (def: EnemyDef): def is BossDef => def.role === 'boss';

/* ───────────────────────── 4. 카드 ───────────────────────── */

export const SCHOOL_STAT: Record<School, StatId> = { blade: 'schoolBlade', splat: 'schoolSplat', fire: 'schoolFire', frost: 'schoolFrost', storm: 'schoolStorm', vine: 'schoolVine' };
const CARDS_BY_SCHOOL = Object.fromEntries(SCHOOLS.map((s) => [s, SCHOOL_CARDS.filter((c) => c.school === s)])) as unknown as Record<School, readonly CardDef[]>;
/** 그 계열의 카드 13장. 융합은 빼고 준다 */
export const cardsOf = (school: School): readonly CardDef[] => CARDS_BY_SCHOOL[school];
/** 융합 카드는 두 계열에 모두 속한다 */
export const cardSchools = (card: CardDef): readonly School[] => (card.school2 === undefined ? [card.school] : [card.school, card.school2]);
/** 가진 카드(id → 등급)로 지금 열리는 융합. 이미 가진 융합은 뺀다 */
export const openFusions = (ranks: ReadonlyMap<string, number>): readonly CardDef[] =>
  FUSION_CARDS.filter((f) => {
    const needs = f.needs;
    return needs !== undefined && !ranks.has(f.id) && needs.cards.every((id) => (ranks.get(id) ?? 0) >= needs.rank);
  });
/** 그 계열 카드가 count장일 때 열려 있는 공명(2·4·6) */
export const resonancesAt = (school: School, count: number): readonly ResonanceDef[] => RESONANCES.filter((r) => r.school === school && count >= r.count);

/* ───────────────────────── 5. 장비 ───────────────────────── */

/** 매직은 일반보다 넓고 희귀가 가장 넓다. 전장 고유·룬워드는 공용 풀을 쓰지 않는다 */
const POOL_RANK: Record<Quality, number> = { normal: 0, magic: 1, rare: 2, unique: -1, set: -1, runeword: -1 };
export const ultimatePool = (cls: WeaponClass, quality: Quality): readonly UltimateDef[] =>
  COMMON_ULTIMATES.filter((u) => u.classes.includes(cls) && POOL_RANK[u.minQuality ?? 'normal'] <= POOL_RANK[quality]);

const BASES_BY_SLOT = new Map<ItemSlot, ItemBase[]>();
for (const b of ITEM_BASES) {
  const list = BASES_BY_SLOT.get(b.slot);
  if (list) list.push(b);
  else BASES_BY_SLOT.set(b.slot, [b]);
}
export const basesOf = (slot: ItemSlot, cls?: WeaponClass): readonly ItemBase[] => {
  const list = BASES_BY_SLOT.get(slot) ?? [];
  return cls === undefined ? list : list.filter((b) => b.weaponClass === cls);
};
/** 같은 계통의 다른 급. 고유·세트가 완숙·과숙 전장에서 나올 때 쓴다 */
export const baseAtGrade = (code: string, grade: 1 | 2 | 3): ItemBase => getBase(`${getBase(code).line}_${grade}`);
/** 이 베이스에 붙을 수 있는 옵션(부위만 본다. 레벨·품질·묶음은 부르는 쪽이 거른다) */
export const affixesFor = (base: Pick<ItemBase, 'slot' | 'weaponClass'>): readonly AffixDef[] => {
  const targets = affixTargets(base);
  return AFFIXES.filter((a) => a.on.some((t) => targets.includes(t)));
};
export const uniquesOf = (arena: string, band?: number): readonly UniqueDef[] => UNIQUES.filter((u) => u.arena === arena && (band === undefined || u.band === band));
export const setPiecesOf = (arena: string, band?: number): readonly SetPieceRef[] => SET_PIECES.filter((p) => p.set.arena === arena && (band === undefined || p.piece.band === band));

/* ───────────────────────── 6. 룬과 보석 ───────────────────────── */

const RUNEWORD_KEY: ReadonlyMap<string, RunewordDef> = new Map(RUNEWORDS.map((rw) => [rw.runes.join('+'), rw]));
/** 박힌 순서 그대로의 룬워드. 유형이 다르면 없다 */
export const runewordOf = (runes: readonly string[], cls: WeaponClass): RunewordDef | undefined => {
  const rw = RUNEWORD_KEY.get(runes.join('+'));
  return rw && rw.classes.includes(cls) ? rw : undefined;
};
export const runewordsFor = (cls: WeaponClass, sockets?: number): readonly RunewordDef[] => RUNEWORDS.filter((rw) => rw.classes.includes(cls) && (sockets === undefined || rw.runes.length === sockets));
const RUNE_BY_ORDER: ReadonlyMap<number, RuneDef> = new Map(RUNES.map((r) => [r.order, r]));
export const nextRune = (id: string): RuneDef | undefined => RUNE_BY_ORDER.get(getRune(id).order + 1);
export const gemOf = (family: string, grade: number): GemDef | undefined => DB.gems.get(`GEM_${family}_${grade}`);
export const nextGem = (id: string): GemDef | undefined => {
  const g = getGem(id);
  return gemOf(g.family, g.grade + 1);
};
/** 소켓에 박힌 것의 능력치 정의 */
export const socketable = (id: string): RuneDef | GemDef | undefined => DB.runes.get(id) ?? DB.gems.get(id);

/* ───────────────────────── 7. 전장 ───────────────────────── */

/** 10웨이브마다 나오는 보스. 전장에 보스가 여럿이면 차례로 돈다 */
export const arenaBoss = (arena: ArenaDef, wave: number): BossDef => getBoss(arena.bosses[(Math.max(1, Math.floor(wave / 10)) - 1) % arena.bosses.length]);
/** 그 웨이브에 뽑을 수 있는 패턴(직전 패턴을 빼는 일은 부르는 쪽이 한다) */
export const patternsAt = (arena: ArenaDef, wave: number): ArenaDef['patterns'] =>
  arena.patterns.filter((p) => wave >= p.from && (p.to === undefined || wave <= p.to) && (p.every === undefined || wave % p.every === 0));

/* ───────────────────────── 8. 문구 ───────────────────────── */

const short = (v: number, digits: number): string => String(Number(v.toFixed(digits)));
/** 자리표시자 하나의 글자. 이름 끝이 Sec면 초, N이면 수, X면 배율, 나머지는 %다. 끝 글자는 대문자만 본다({burn}은 %) */
export function formatVal(name: string, value: number): string {
  if (/Sec$/.test(name)) return `${short(value, 2)}초`;
  if (/N$/.test(name)) return short(value, 2);
  if (/X$/.test(name)) return `${short(value, 2)}배`;
  return `${short(value * 100, 1)}%`;
}
/** 설명문의 {이름}을 등급에 맞는 값으로 채운다 */
export const fillText = (def: { desc: string; vals?: Record<string, number | readonly number[]> }, rank = 1): string =>
  def.desc.replace(/\{(\w+)\}/g, (all, name: string) => {
    const v = def.vals?.[name];
    return v === undefined ? all : formatVal(name, num(v, rank));
  });
