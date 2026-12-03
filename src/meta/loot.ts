// 전리품 훅: 처치와 수확 상자의 장비·룬·보석·물약·골드, 전장 고유·세트의 자격과 운 보정, 첫 판 보장, 오늘의 장터.
import type { DropSpec, GemDef, ItemInstance, LootHooks, PotionDef, Quality, Rng, RuneDef, SaveData, UniqueDef, WeaponClass } from '@/core/contracts';
import { QUALITIES, WEAPON_CLASSES } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { clamp } from '@/core/util';
import { ARENAS, DB, DROPS, ECONOMY, GEMS, POTIONS, RUNES, chestTier, dropGold, itemLevel, killRow, lifeWeight, pityBonus, shallowMul, waveBudget, type SetPieceRef } from '@/data';
import {
  createSetPiece, createUnique, effectiveQlvl, generateItem, pickSetPiece, pickUnique, rollArenaOnly, rollQuality, setCandidates, setPieceQlvl, uniqueCandidates, weaponClassOf, type ArenaOnlyCtx, type Rank, type Seen, type Split,
} from './items';
import { featuredMul } from './portals';
import { nextUid } from './save';

/** 계약에 없는 선택 값. 시뮬레이션이 주면 쓰고 없으면 기본으로 본다 */
interface CtxExtra { /** 0~1. 낮으면 생명·잔 물약의 무게가 오른다 */ lifePct?: number; /** 이 웨이브의 마지막 적인가. 첫 판 보장이 쓴다 */ lastOfWave?: boolean }
type KillCtx = Parameters<LootHooks['kill']>[0] & CtxExtra;
type ChestCtx = Parameters<LootHooks['chest']>[0] & CtxExtra;
export interface LootPlace { arena: string; band: number; rank: Rank; areaLevel: number; heroLevel: number; rng: Rng }

/* ───────────────────────── 1. 저장과 만나는 곳 ───────────────────────── */

/** 낀 두 벌의 무기 유형 */
export function equippedClasses(save: SaveData): WeaponClass[] {
  const out: WeaponClass[] = [];
  for (const item of [save.equip.weapon1, save.equip.weapon2]) {
    const cls = item && weaponClassOf(item);
    if (cls) out.push(cls);
  }
  return out;
}
const seenOf = (save: SaveData): Seen => ({ uniques: save.codex.uniques, sets: save.codex.sets });

export type PityKind = 'unique' | 'set';
export const pityKey = (kind: PityKind, arena: string, band: number): string => `${kind === 'unique' ? DROPS.pity.keyUnique : DROPS.pity.keySet}.${arena}.${clamp(band, 1, 5)}`;
export const pityMisses = (save: SaveData, kind: PityKind, arena: string, band: number): number => save.luck[pityKey(kind, arena, band)] ?? 0;
/** 어디서든 얻으면 그것이 사는 구간의 보정이 처음으로 돌아간다 */
export function clearPity(save: SaveData, item: ItemInstance): void {
  if (item.unique !== undefined) {
    const u = DB.uniques.get(item.unique);
    if (u) delete save.luck[pityKey('unique', u.arena, u.band)];
  } else if (item.setPiece !== undefined) {
    const p = DB.setPieces.get(item.setPiece);
    if (p) delete save.luck[pityKey('set', p.set.arena, p.piece.band)];
  }
}

/** 줍는 순간 확정할 저장 표시. 훅이 만든 장비라도 실험실 전리품 끄기 등으로 버려질 수 있어 만들 때 적지 않는다 */
const ON_PICKUP = new WeakMap<ItemInstance, { flag: string; value: number }>();
/**
 * 장비를 실제로 받았을 때(줍기 사건) 부른다. 그 구간의 운 보정을 처음으로 돌리고, 첫 판 보장이면 받았다고 적는다.
 * 같은 장비로 두 번 불러도 한 번만 듣는다
 */
export function confirmPickup(save: SaveData, item: ItemInstance): void {
  clearPity(save, item);
  const mark = ON_PICKUP.get(item);
  if (!mark) return;
  ON_PICKUP.delete(item);
  save.luck[mark.flag] = Math.max(save.luck[mark.flag] ?? 0, mark.value);
}

/** "레벨 N부터" 알림: 캐릭터 레벨만 조금 모자라 막힌 전장 전용이 요구하는 레벨. 없으면 null */
export function shortLevel(p: Omit<LootPlace, 'rng'>): number | null {
  const cap = p.heroLevel + DROPS.item.heroAhead;
  let best: number | null = null;
  const look = (arena: string, band: number, qlvl: number): void => {
    const q = effectiveQlvl(qlvl, p.rank);
    if (arena !== p.arena || band !== p.band || q > p.areaLevel || q <= cap || q - cap > DROPS.arenaOnly.tellWhenShort) return;
    best = Math.min(best ?? 99, q - DROPS.item.heroAhead);
  };
  for (const u of DB.uniques.values()) look(u.arena, u.band, u.qlvl);
  for (const s of DB.setPieces.values()) look(s.set.arena, s.piece.band, setPieceQlvl(s));
  return best;
}

/* ───────────────────────── 2. 룬·보석·물약 ───────────────────────── */

const runeWeight = (r: RuneDef, p: LootPlace): number => r.weight ** DROPS.rune.flatten[clamp(p.band, 1, 5) - 1] * (p.areaLevel - r.qlvl > DROPS.rune.stale.below ? DROPS.rune.stale.mul : 1);
/** top이 있으면 자격이 되는 글자 가운데 순서가 높은 top개에서만 뽑는다 */
export function rollRune(p: LootPlace, top = 0): string {
  const cap = Math.min(p.areaLevel, p.heroLevel + DROPS.item.heroAhead);
  const open = RUNES.filter((r) => r.qlvl <= Math.max(1, cap));
  return p.rng.weighted(top > 0 ? open.slice(-top) : open, (r) => runeWeight(r, p)).id;
}
export function rollGem(p: LootPlace): string {
  const weight = (g: GemDef): number => g.weight * (p.areaLevel - g.qlvl > DROPS.gem.stale.below ? DROPS.gem.stale.mul : 1);
  return p.rng.weighted(GEMS.filter((g) => g.qlvl <= Math.max(1, p.areaLevel)), weight).id;
}
const POTION_KINDS = ['life', 'mana', 'rejuv'] as const;
export function rollPotion(p: LootPlace, lifePct = 1): PotionDef {
  const level = Math.max(1, p.areaLevel), low = lifePct < DROPS.heart.low ? DROPS.potion.lowLifeMul : 1;
  const open = POTION_KINDS.flatMap((kind) => POTIONS.filter((x) => x.kind === kind && x.qlvl <= level).slice(-DROPS.potion.tiers));
  return p.rng.weighted(open, (x) => x.weight * (x.kind === 'mana' ? 1 : low));
}

/* ───────────────────────── 3. 훅 ───────────────────────── */

/** 첫 판 보장의 표시. save.luck에 둔다 */
const FLAG_WAVE2 = 'first.wave2';
const FLAG_CHEST = 'first.chest';
const better = (a: Quality, b: Quality): Quality => (QUALITIES.indexOf(a) >= QUALITIES.indexOf(b) ? a : b);

let warmed = false;
/** 첫 처치가 멈칫하지 않게 판을 열 때 생성 경로를 한 번 돌려 둔다. 따로 만든 난수를 쓰고 결과는 버린다 */
function warmUp(): void {
  if (warmed) return;
  warmed = true;
  const rng = createRng(0x5eed);
  const p: LootPlace = { arena: ARENAS[0].id, band: 1, rank: 0, areaLevel: 10, heroLevel: 10, rng };
  for (const quality of QUALITIES) generateItem({ rng, ilvl: p.areaLevel, heroLevel: p.heroLevel, quality, arena: p.arena, band: p.band, uid: 'warm' });
  rollRune(p);
  rollGem(p);
  rollPotion(p);
}

export function lootHooks(getSave: () => SaveData): LootHooks {
  warmUp();
  // 처치마다 다시 거르지 않도록 같은 자리의 후보를 기억한다
  let candKey = '';
  let uniques: Split<UniqueDef> = { exact: [], shallow: [] };
  let sets: Split<SetPieceRef> = { exact: [], shallow: [] };
  let wave2Kills = 0;
  // 이 판에서 이미 내놓은 보장. 줍기 전이라 저장에는 아직 없다
  let wave2Offered = false;
  let chestOfferedAt = -1;

  const ilvlOf = (p: LootPlace): number => itemLevel(p.areaLevel, p.heroLevel);
  const loadCandidates = (p: LootPlace): void => {
    const key = `${p.arena}:${p.band}:${p.rank}:${ilvlOf(p)}`;
    if (key === candKey) return;
    candKey = key;
    const ctx: ArenaOnlyCtx = { arena: p.arena, band: p.band, rank: p.rank, ilvl: ilvlOf(p) };
    uniques = uniqueCandidates(ctx);
    sets = setCandidates(ctx);
  };
  // 운 보정은 줍는 순간(confirmPickup) 처음으로 돌아간다
  const makeUnique = (save: SaveData, p: LootPlace, from: readonly UniqueDef[]): ItemInstance => createUnique(p.rng, pickUnique(p.rng, from, seenOf(save)), ilvlOf(p), p.rank, nextUid(save));
  const makeSet = (save: SaveData, p: LootPlace, from: readonly SetPieceRef[]): ItemInstance => createSetPiece(p.rng, pickSetPiece(p.rng, from, seenOf(save)), ilvlOf(p), p.rank, nextUid(save));
  const makeCommon = (save: SaveData, p: LootPlace, quality: Quality, extra: { slot?: 'weapon'; weaponClass?: WeaponClass; sockets?: number } = {}): ItemInstance =>
    generateItem({ rng: p.rng, ilvl: p.areaLevel, heroLevel: p.heroLevel, quality, equipped: equippedClasses(save), uid: nextUid(save), ...extra });
  const rollItem = (save: SaveData, p: LootPlace, luck: number, magicFind: number, floor: Quality = 'normal'): ItemInstance => {
    const r = rollQuality(p.rng, { luck, band: p.band, magicFind, shallow: shallowMul(p.areaLevel, p.heroLevel, p.rank) }, uniques, sets);
    if (r.uniques) return makeUnique(save, p, r.uniques);
    if (r.sets) return makeSet(save, p, r.sets);
    return makeCommon(save, p, better(r.quality, floor));
  };
  const pushGold = (out: DropSpec[], p: LootPlace, units: number, goldFind: number, mul: number): void => {
    out.push({ kind: 'gold', amount: Math.max(1, Math.round(dropGold(p.areaLevel, units, p.band, goldFind) * mul)) });
  };
  /** 더 가질 수 없는 물약은 값의 일부가 골드가 된다 */
  const pushPotion = (out: DropSpec[], save: SaveData, p: LootPlace, lifePct: number | undefined): void => {
    const def = rollPotion(p, lifePct);
    if ((save.potions[def.id] ?? 0) >= ECONOMY.potion.carry) out.push({ kind: 'gold', amount: Math.max(1, Math.round(def.price * DROPS.potion.overflowGold)) });
    else out.push({ kind: 'potion', ref: def.id, amount: 1 });
  };
  const runeMul = (p: { runeFind: number }, today: number): number => (1 + Math.max(0, p.runeFind)) * today;
  // 오늘의 장터는 날과 전장이 바뀔 때만 다시 구한다(처치마다 배열을 만들지 않는다)
  let todayDay = '', todayArena = '', todayMul = { gold: 1, rune: 1 };
  const todayFor = (save: SaveData, arena: string): { gold: number; rune: number } => {
    if (save.lastDaily !== todayDay || arena !== todayArena) {
      todayDay = save.lastDaily;
      todayArena = arena;
      todayMul = featuredMul(save, arena);
    }
    return todayMul;
  };

  return {
    kill(ctx: KillCtx): DropSpec[] {
      const save = getSave();
      const { rng } = ctx;
      const out: DropSpec[] = [];
      const row = killRow(ctx.role, ctx.elite, ctx.boss);
      const swarm = (ctx.role === 'normal' || ctx.role === 'ranged') && !ctx.elite && !ctx.boss;
      const life = swarm ? lifeWeight(ctx.role, DB.enemies.get(ctx.enemy)?.hp ?? 1) : 1;
      // 보스와 무지개는 깊어져도 수가 늘지 않으므로 개수를 줄이지 않는다
      const bandMul = row === DROPS.kill.boss || row === DROPS.kill.prism ? 1 : DROPS.itemBandMul[clamp(ctx.band, 1, 5) - 1];
      const today = todayFor(save, ctx.arena);

      for (let i = 0; i < row.item.rolls; i++) {
        if (!rng.chance(row.item.chance * bandMul * life)) continue;
        loadCandidates(ctx);
        out.push({ kind: 'item', item: rollItem(save, ctx, row.luck, ctx.magicFind) });
      }
      if (row.gold.chance > 0 && rng.chance(row.gold.chance * life)) pushGold(out, ctx, rng.range(row.gold.min, row.gold.max), ctx.goldFind, today.gold);
      for (let i = 0; i < DROPS.rune.perKillMax; i++) if (row.rune > 0 && rng.chance(row.rune * life * runeMul(ctx, today.rune))) out.push({ kind: 'rune', ref: rollRune(ctx), amount: 1 });
      if (row.gem > 0 && rng.chance(row.gem)) out.push({ kind: 'gem', ref: rollGem(ctx), amount: 1 });
      if (row.potion > 0 && rng.chance(row.potion)) pushPotion(out, save, ctx, ctx.lifePct);

      if (save.luck[FLAG_WAVE2] === undefined && !wave2Offered && ctx.role !== 'minion' && ctx.wave >= 2) {
        if (ctx.wave === 2) wave2Kills++;
        if (ctx.wave > 2 || (ctx.lastOfWave ?? wave2Kills >= waveBudget(2))) {
          wave2Offered = true;
          const first = DROPS.first.wave2, held = (save.activeSet === 1 ? save.equip.weapon2 : undefined) ?? save.equip.weapon1;
          const item = makeCommon(save, ctx, first.quality, { slot: 'weapon', weaponClass: held && weaponClassOf(held) });
          ON_PICKUP.set(item, { flag: FLAG_WAVE2, value: 1 });
          out.push({ kind: 'item', item });
        }
      }
      return out;
    },

    chest(ctx: ChestCtx): DropSpec[] {
      const save = getSave();
      const { rng } = ctx;
      const out: DropSpec[] = [];
      const tier = chestTier(ctx.harvest);
      const today = todayFor(save, ctx.arena);
      loadCandidates(ctx);

      let gotUnique = false, gotSet = false;
      const add = (item: ItemInstance): void => {
        if (item.unique !== undefined && uniques.exact.some((u) => u.id === item.unique)) gotUnique = true;
        if (item.setPiece !== undefined && sets.exact.some((s) => s.piece.id === item.setPiece)) gotSet = true;
        out.push({ kind: 'item', item });
      };
      // 보정은 이 상자를 열기 전에 쌓인 횟수로 정한다
      const bonusU = uniques.exact.length > 0 ? pityBonus(pityMisses(save, 'unique', ctx.arena, ctx.band), uniques.exact.every((u) => save.codex.uniques.includes(u.id))) : 0;
      const bonusS = sets.exact.length > 0 ? pityBonus(pityMisses(save, 'set', ctx.arena, ctx.band), sets.exact.every((s) => save.codex.sets.includes(s.piece.id))) : 0;
      for (let i = 0; i < tier.items; i++) add(rollItem(save, ctx, tier.luck, ctx.magicFind, i === 0 ? tier.floor : 'normal'));
      const u = rollArenaOnly(rng, Math.min(1, tier.unique + bonusU), uniques);
      if (u === 'fallback') add(makeCommon(save, ctx, DROPS.arenaOnly.fallback));
      else if (u) add(makeUnique(save, ctx, u));
      const s = rollArenaOnly(rng, Math.min(1, tier.set + bonusS), sets);
      if (s === 'fallback') add(makeCommon(save, ctx, DROPS.arenaOnly.fallback));
      else if (s) add(makeSet(save, ctx, s));

      const miss = (kind: PityKind, got: boolean, exact: number): void => {
        if (exact === 0 || got || ctx.harvest < DROPS.pity.minHarvest) return;
        const key = pityKey(kind, ctx.arena, ctx.band);
        save.luck[key] = (save.luck[key] ?? 0) + 1;
      };
      miss('unique', gotUnique, uniques.exact.length);
      miss('set', gotSet, sets.exact.length);

      const runes = tier.runes + (rng.chance(tier.runeExtra * runeMul(ctx, today.rune)) ? 1 : 0);
      for (let i = 0; i < runes; i++) out.push({ kind: 'rune', ref: rollRune(ctx, i === 0 && ctx.harvest >= DROPS.rune.chest.from ? DROPS.rune.chest.top : 0), amount: 1 });
      for (let i = 0; i < tier.gems; i++) out.push({ kind: 'gem', ref: rollGem(ctx), amount: 1 });
      for (let i = 0; i < tier.potions; i++) pushPotion(out, save, ctx, ctx.lifePct);
      pushGold(out, ctx, tier.gold, ctx.goldFind, today.gold);

      // 같은 단계의 보장을 이 판에서 이미 내놓았으면(아직 줍지 않았으면) 다시 내지 않는다. 다음 판에 다시 나온다
      const opened = save.luck[FLAG_CHEST] ?? 0;
      if (opened < 2 && chestOfferedAt !== opened) {
        chestOfferedAt = opened;
        const { chest1, chest2 } = DROPS.first;
        const held = equippedClasses(save);
        const item = opened === 0
          ? makeCommon(save, ctx, chest1.quality, { slot: 'weapon', weaponClass: rng.pick(WEAPON_CLASSES.filter((c) => !held.includes(c))) })
          : makeCommon(save, ctx, chest2.quality, { slot: 'weapon', weaponClass: chest2.weaponClass, sockets: chest2.sockets });
        ON_PICKUP.set(item, { flag: FLAG_CHEST, value: opened + 1 });
        add(item);
        for (const ref of (opened === 0 ? chest1 : chest2).runes) out.push({ kind: 'rune', ref, amount: 1 });
      }
      return out;
    },
  };
}
