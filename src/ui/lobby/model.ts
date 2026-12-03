// 로비 화면의 순수 계산: 가방 정리·거르기, 값과 비용, 룬워드 맞춤, 업적·도감 진행, 순위판, 다음 목표, 실험실 묶음.
// 저장과 데이터만 읽는다. 저장을 바꾸는 일은 언제나 AppActions가 한다.
import type { PanelId } from '@/app/contract';
import type { ItemBase, ItemInstance, LabFlags, Quality, RunRecord, RunewordDef, SaveData, WeaponClass } from '@/core/contracts';
import { QUALITIES } from '@/core/contracts';
import {
  ACHIEVEMENTS, ARENAS, BOSSES, CARDS, DB, ECONOMY, LAB_PRESETS, LOBBY, POTIONS, RANK_NAME, RUNEWORDS, SET_PIECES, START_WAVE, TRAINING, ULTIMATES, UNIQUES, UNLOCK, WEAPON_MAX_LEVEL,
  arenaUnlockLevel, punchCost, rankUnlockLevel, rosterCount, runewordOf, sellPrice, startWaveOptions, unsocketCost, weaponXpToNext, xpToNext,
  type AchievementDef, type LabPreset,
} from '@/data';

/* ───────────────────────── 장비 ───────────────────────── */

export const baseOf = (item: Pick<ItemInstance, 'base'>): ItemBase | undefined => DB.bases.get(item.base);
export const isWeapon = (item: Pick<ItemInstance, 'base'>): boolean => baseOf(item)?.slot === 'weapon';
export const classOf = (item: Pick<ItemInstance, 'base'>): WeaponClass | undefined => baseOf(item)?.weaponClass;
export const isTwoHanded = (item: Pick<ItemInstance, 'base'>): boolean => {
  const cls = classOf(item);
  return cls !== undefined && DB.weaponClasses[cls].hands === 2;
};
export const itemPrice = (item: ItemInstance): number => sellPrice(item.ilvl, item.quality, baseOf(item)?.slot ?? 'ring', item.sockets);
/** 팔기 전에 다시 묻는가. 박힌 것이 있으면 언제나 묻는다 */
export const needsSellConfirm = (item: ItemInstance): boolean => item.socketed.length > 0 || ECONOMY.sell.confirm.includes(item.quality);

export const weaponMaxLevel = (item: Pick<ItemInstance, 'quality'>): number => WEAPON_MAX_LEVEL[item.quality];
/** 무기 경험치의 이번 레벨 진행(0~1). 다 자랐으면 1 */
export function weaponProgress(item: ItemInstance): number {
  const max = weaponMaxLevel(item);
  if (item.level >= max) return 1;
  const need = weaponXpToNext(item.level, baseOf(item)?.qlvl ?? 1);
  return need > 0 ? Math.min(1, Math.max(0, item.xp / need)) : 0;
}
/** 칸에 그릴 무기 진행. 무기가 아니면 없음 */
export const slotProgress = (item: ItemInstance): number | undefined => (isWeapon(item) ? (item.level >= weaponMaxLevel(item) ? 1 : (item.level - 1 + weaponProgress(item)) / Math.max(1, weaponMaxLevel(item) - 1)) : undefined);

/** 한꺼번에 팔 것: 가방의 일반·매직. 잠근 것, 박힌 것, 키우던 무기는 남긴다 */
export function junkOf(bag: readonly ItemInstance[]): { items: ItemInstance[]; gold: number } {
  const items = bag.filter((i) => ECONOMY.sell.junk.includes(i.quality) && !i.locked && i.socketed.length === 0 && !(isWeapon(i) && i.level >= ECONOMY.sell.junkKeepsWeaponLevelFrom));
  return { items, gold: items.reduce((s, i) => s + itemPrice(i), 0) };
}

export type BagSort = 'recent' | 'quality' | 'slot' | 'level' | 'price';
export type BagFilter = 'all' | 'weapon' | 'armor' | 'jewelry' | 'new' | 'usable';
const SLOT_ORDER = ['weapon', 'shield', 'helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring'] as const;
const slotRank = (item: ItemInstance): number => SLOT_ORDER.indexOf(baseOf(item)?.slot ?? 'ring');
const qualityRank = (q: Quality): number => QUALITIES.indexOf(q);

/** 보기 순서. 가방의 실제 순서는 바꾸지 않는다. 같으면 얻은 순(뒤가 최근)이다 */
export function sortItems(items: readonly ItemInstance[], sort: BagSort): ItemInstance[] {
  const order = new Map(items.map((it, i) => [it.uid, i]));
  const recent = (a: ItemInstance, b: ItemInstance): number => (order.get(b.uid) ?? 0) - (order.get(a.uid) ?? 0);
  const by: Record<BagSort, (a: ItemInstance, b: ItemInstance) => number> = {
    recent,
    quality: (a, b) => qualityRank(b.quality) - qualityRank(a.quality) || slotRank(a) - slotRank(b) || b.ilvl - a.ilvl,
    slot: (a, b) => slotRank(a) - slotRank(b) || qualityRank(b.quality) - qualityRank(a.quality) || b.ilvl - a.ilvl,
    level: (a, b) => b.ilvl - a.ilvl || qualityRank(b.quality) - qualityRank(a.quality),
    price: (a, b) => itemPrice(b) - itemPrice(a),
  };
  return [...items].sort((a, b) => by[sort](a, b) || recent(a, b));
}
/** canUse는 화면이 조회(itemView)로 넘긴다 */
export function filterItems(items: readonly ItemInstance[], filter: BagFilter, canUse: (item: ItemInstance) => boolean): ItemInstance[] {
  switch (filter) {
    case 'all': return [...items];
    case 'weapon': return items.filter(isWeapon);
    case 'armor': return items.filter((i) => ['shield', 'helm', 'armor', 'gloves', 'belt', 'boots'].includes(baseOf(i)?.slot ?? ''));
    case 'jewelry': return items.filter((i) => ['amulet', 'ring'].includes(baseOf(i)?.slot ?? ''));
    case 'new': return items.filter((i) => i.isNew);
    case 'usable': return items.filter(canUse);
  }
}

/* ───────────────────────── 소켓과 룬워드 ───────────────────────── */

/** 한 칸씩 뚫을 수 있는 상한(meta socketCap과 같은 규칙) */
export function socketCap(item: Pick<ItemInstance, 'base' | 'quality'>): number {
  const max = baseOf(item)?.sockets ?? 0;
  return item.quality === 'normal' ? max : item.quality === 'runeword' ? 0 : Math.min(max, item.quality === 'magic' ? 2 : 1);
}
export const nextPunchCost = (item: ItemInstance): number | null => (item.sockets >= socketCap(item) ? null : punchCost(item.ilvl, item.sockets));
export const unsocketCostOf = (item: ItemInstance): number => unsocketCost(item.ilvl, item.socketed.length);
/** 소켓을 다룰 수 있는 장비: 소켓이 있거나 더 뚫을 수 있다 */
export const socketable = (item: ItemInstance): boolean => item.quality !== 'runeword' && (item.sockets > 0 || socketCap(item) > 0);

/** 이 룬을 박으면 완성되는 룬워드 */
export function wouldForge(item: ItemInstance, rune: string): RunewordDef | undefined {
  const cls = classOf(item);
  if (!cls || item.quality !== 'normal' || item.socketed.length + 1 !== item.sockets) return undefined;
  return runewordOf([...item.socketed, rune], cls);
}
/** 일반 무기에 이 룬을 박아도 아직 어떤 룬워드의 앞부분인가. 아니면 화면이 한 번 묻는다 */
export function keepsRunewordPath(item: ItemInstance, rune: string): boolean {
  const cls = classOf(item);
  if (!cls || item.quality !== 'normal' || !DB.runes.has(rune)) return true;
  const seq = [...item.socketed, rune];
  return RUNEWORDS.some((rw) => rw.classes.includes(cls) && rw.runes.length === item.sockets && seq.every((id, i) => rw.runes[i] === id));
}

export type FitState = 'ready' | 'runes' | 'punch' | 'level' | 'blocked';
export interface RunewordFit { item: ItemInstance; state: FitState; /** 모자란 룬(중복 포함) */ missing: string[]; punches: number }
/** 이 룬워드를 만들 수 있는 무기. 가방·보관함·낀 것에서 찾는다. 만들 수 있는 것부터 */
export function runewordFits(save: SaveData, rw: RunewordDef): RunewordFit[] {
  const pool = [save.equip.weapon1, save.equip.weapon2, ...save.bag, ...save.stash].filter((i): i is ItemInstance => i !== undefined);
  const out: RunewordFit[] = [];
  for (const item of pool) {
    const cls = classOf(item), base = baseOf(item);
    if (!cls || !base || item.quality !== 'normal' || !rw.classes.includes(cls) || base.sockets < rw.runes.length || item.sockets > rw.runes.length) continue;
    const prefix = item.socketed.every((id, i) => rw.runes[i] === id);
    const left: Record<string, number> = {};
    const missing = rw.runes.slice(item.socketed.length).filter((id) => {
      left[id] = (left[id] ?? save.runes[id] ?? 0) - 1;
      return left[id] < 0;
    });
    const punches = rw.runes.length - item.sockets;
    const state: FitState = !prefix ? 'blocked' : punches > 0 ? 'punch' : missing.length > 0 ? 'runes' : save.level < rw.reqLevel ? 'level' : 'ready';
    out.push({ item, state, missing, punches });
  }
  const rank: Record<FitState, number> = { ready: 0, level: 1, runes: 2, punch: 3, blocked: 4 };
  return out.sort((a, b) => rank[a.state] - rank[b.state] || a.missing.length - b.missing.length || b.item.ilvl - a.item.ilvl);
}
/** 가진 룬으로 채울 수 있는 글자 수 */
export function runesOwned(save: SaveData, rw: RunewordDef): number {
  const left: Record<string, number> = {};
  let n = 0;
  for (const id of rw.runes) {
    left[id] = (left[id] ?? save.runes[id] ?? 0) - 1;
    if (left[id] >= 0) n++;
  }
  return n;
}

/* ───────────────────────── 업적·도감·기록 ───────────────────────── */

export const counter = (save: SaveData, id: string): number => save.achievements[`n.${id}`] ?? 0;
/** 그 전장·등급에서 보스를 잡은 가장 깊은 웨이브(meta bossBest와 같은 규칙) */
export function bossBest(save: SaveData, arena: string, rank: number): number {
  const reached = save.arenas[arena]?.best[rank] ?? 0;
  return Math.max(save.achievements[`boss.${arena}.${rank}`] ?? 0, Math.max(0, Math.floor((reached - 1) / 10)) * 10);
}
export function achievementValue(save: SaveData, def: AchievementDef): number {
  const cond = def.cond;
  switch (cond.c) {
    case 'counter': return counter(save, cond.id);
    case 'level': return save.level;
    case 'wave': {
      let best = 0;
      for (const a of Object.values(save.arenas)) for (let r: number = cond.rank ?? 0; r < 3; r++) best = Math.max(best, a.best[r] ?? 0);
      return best;
    }
    case 'arenas': {
      let n = 0;
      for (const a of ARENAS) {
        let hit = false;
        for (let r: number = cond.rank; r < 3; r++) if (bossBest(save, a.id, r) >= 10) hit = true;
        if (hit) n++;
      }
      return n;
    }
    case 'codex':
      if (cond.kind === 'enemies') return rosterCount(save.codex.enemies);
      if (cond.kind === 'cards') return Object.values(save.codex.cards).filter((n) => n > 0).length;
      return save.codex[cond.kind].length;
  }
}
export interface AchievementRow { def: AchievementDef; value: number; done: boolean; got: boolean }
export const achievementRows = (save: SaveData): AchievementRow[] =>
  ACHIEVEMENTS.map((def) => {
    const value = achievementValue(save, def);
    return { def, value: Math.min(value, def.goal), done: value >= def.goal, got: (save.achievements[`got.${def.id}`] ?? 0) > 0 };
  });
export function rewardText(def: AchievementDef): string {
  const out: string[] = [];
  if (def.reward.gold) out.push(`골드 ${def.reward.gold.toLocaleString('en-US')}`);
  if (def.reward.seeds) out.push(`부활 씨앗 ${def.reward.seeds}`);
  for (const [id, n] of Object.entries(def.reward.runes ?? {})) out.push(`${DB.runes.get(id)?.name ?? id} 룬 ${n}`);
  return out.join(' · ');
}

/** 도감 묶음마다 (가진 수, 전체). 토마토는 소환물·보스를 뺀 족보다 */
export const ROSTER = [...DB.enemies.values()].filter((e) => !e.id.startsWith('M_') && !e.id.startsWith('B_'));
export function codexCounts(save: SaveData): Record<'enemies' | 'cards' | 'ultimates' | 'uniques' | 'sets' | 'runewords' | 'weapons', { have: number; total: number }> {
  const c = save.codex;
  return {
    enemies: { have: rosterCount(c.enemies) + BOSSES.filter((b) => (c.enemies[b.id] ?? 0) > 0).length, total: ROSTER.length + BOSSES.length },
    cards: { have: CARDS.filter((d) => (c.cards[d.id] ?? 0) > 0).length, total: CARDS.length },
    ultimates: { have: c.ultimates.length, total: ULTIMATES.length },
    uniques: { have: c.uniques.length, total: UNIQUES.length },
    sets: { have: c.sets.length, total: SET_PIECES.length },
    runewords: { have: c.runewords.length, total: RUNEWORDS.length },
    weapons: { have: c.completed.length, total: c.completed.length },
  };
}

/** 기록 화면에 보이는 판. 실험실 판(다치지 않음·배속, extra.excluded)은 실험실 내보내기에만 남는다(meta.recordedRun과 같은 뜻) */
export const shownRecord = (r: RunRecord): boolean => !r.extra?.excluded;
/** 기록 화면의 최근 판. 새것부터 */
export const recentRecords = (save: SaveData, n = 20): RunRecord[] => save.records.filter(shownRecord).reverse().slice(0, n);
/** 순위에 드는 판(받음·섞임·실험실 판이 아님) */
export const rankedRecord = (r: RunRecord): boolean => !(r.extra?.excluded || r.extra?.mixed || r.extra?.granted);
export type BoardTab = 'depth' | 'arena' | 'speed';
export interface BoardRow { name: string; mine: boolean; sample: boolean; arena: string; rank: number; wave: number; seconds: number; at: number; look?: SaveData['look'] }
const SPEED_WAVES = 10;
/** 순위판 한 쪽. 내 기록과 견본을 함께 줄 세운다 */
export function boardRows(save: SaveData, tab: BoardTab): BoardRow[] {
  const mine: BoardRow[] = save.records.filter(rankedRecord).map((r) => ({ name: save.name, mine: true, sample: false, arena: r.arena, rank: r.rank, wave: r.wave, seconds: r.time, at: r.at, look: save.look }));
  const samples: BoardRow[] = LOBBY.board.samples.map((s) => ({ name: s.name, mine: false, sample: true, arena: s.arena, rank: 0, wave: s.wave, seconds: s.seconds, at: 0, look: s.look }));
  const all = [...mine, ...samples];
  let rows: BoardRow[];
  if (tab === 'depth') rows = [...all].sort((a, b) => b.rank - a.rank || b.wave - a.wave || a.seconds - b.seconds);
  else if (tab === 'arena') {
    const best = new Map<string, BoardRow>();
    for (const r of all) {
      const was = best.get(r.arena);
      if (!was || r.rank > was.rank || (r.rank === was.rank && (r.wave > was.wave || (r.wave === was.wave && r.seconds < was.seconds)))) best.set(r.arena, r);
    }
    rows = ARENAS.map((a) => best.get(a.id)).filter((r): r is BoardRow => r !== undefined);
  } else {
    const fromStart = new Set(save.records.filter((r) => rankedRecord(r) && (START_WAVE.countsForSpeedBoard || r.startWave === 1)).map((r) => r.at));
    rows = all.filter((r) => r.wave >= SPEED_WAVES && (r.sample || fromStart.has(r.at))).sort((a, b) => a.seconds / a.wave - b.seconds / b.wave);
  }
  return rows.slice(0, LOBBY.board.rows);
}

/* ───────────────────────── 포탈 ───────────────────────── */

/**
 * 모집 창의 후보 전장으로 떠나면 실제로 적용될 등급과 시작 웨이브(app/lobby.ts resolve와 같은 계산).
 * 그 전장에 열리지 않은 등급이면 풋, 고른 웨이브가 그 전장에서 허용되지 않으면 그 아래에서 가장 깊은 것. 첫 판은 언제나 1웨이브.
 */
export function departure(save: SaveData, arena: { id: string; rankMax: 0 | 1 | 2 }, rank: 0 | 1 | 2, want: number): { rank: 0 | 1 | 2; wave: number } {
  const r: 0 | 1 | 2 = arena.rankMax >= rank ? rank : 0;
  const waves = counter(save, 'runs') === 0 ? [1] : startWaveOptions(bossBest(save, arena.id, r));
  let wave = 1;
  for (const w of waves) if (w <= want && w > wave) wave = w;
  return { rank: r, wave };
}

/* ───────────────────────── 다음 목표 ───────────────────────── */

export interface GoalContext {
  /** 지금 든 무기 */
  weapon: ItemInstance | null;
  weaponName: string;
  /** 지금 만들 수 있는 룬워드 이름 */
  runeword: string | null;
  training: boolean;
  trainingCapped: boolean;
}
export type GoalKind = 'points' | 'reward' | 'runeword' | 'ultimate' | 'bag' | 'potion' | 'boss' | 'rank' | 'arena' | 'training';
export interface Goal { kind: GoalKind; vars: Record<string, string | number> }
/** 목표를 누르면 여는 창. 품삯은 옥수에게 걸어가지 않아도 메뉴의 품삯 창에서 받는다 */
export const GOAL_PANEL: Readonly<Record<GoalKind, PanelId>> = {
  points: 'character', reward: 'achievements', runeword: 'altar', ultimate: 'inventory', bag: 'inventory', potion: 'merchant', boss: 'portal', rank: 'portal', arena: 'portal', training: 'training',
};
const COMPASS = ['동쪽', '남동쪽', '남쪽', '남서쪽', '서쪽', '북서쪽', '북쪽', '북동쪽'] as const;
/** 로비에서 그 사람이 있는 쪽. 처음 서는 자리(스폰들의 가운데)에서 본 여덟 방위. 화면 아래(+y)가 남쪽이다 */
export function lobbyDirection(x: number, y: number): (typeof COMPASS)[number] {
  const sx = LOBBY.spawns.reduce((a, p) => a + p.x, 0) / Math.max(1, LOBBY.spawns.length), sy = LOBBY.spawns.reduce((a, p) => a + p.y, 0) / Math.max(1, LOBBY.spawns.length);
  const turn = Math.atan2(y - sy, x - sx) / (Math.PI / 4);
  return COMPASS[((Math.round(turn) % 8) + 8) % 8];
}
/** 그 창을 여는 로비 사람(이름·방향) */
export function npcFor(panel: PanelId): { name: string; dir: string } | null {
  const npc = LOBBY.npcs.find((n) => n.panel === panel);
  return npc ? { name: npc.name, dir: lobbyDirection(npc.x, npc.y) } : null;
}
/** 로비 HUD의 다음 목표. 손에 잡히는 것부터 셋 */
export function nextGoals(save: SaveData, ctx: GoalContext, max = 3): Goal[] {
  const out: Goal[] = [];
  if (save.points > 0) out.push({ kind: 'points', vars: { n: save.points } });
  if (achievementRows(save).some((r) => r.done && !r.got)) {
    const npc = npcFor('achievements');
    out.push({ kind: 'reward', vars: { name: npc?.name ?? '', dir: npc?.dir ?? '' } });
  }
  if (ctx.runeword) out.push({ kind: 'runeword', vars: { name: ctx.runeword } });
  const w = ctx.weapon;
  if (w?.ultimate) {
    const left = weaponMaxLevel(w) - w.level;
    if (left > 0) out.push({ kind: 'ultimate', vars: { weapon: ctx.weaponName, n: left } });
  }
  if (save.bag.length >= ECONOMY.bag - 6) out.push({ kind: 'bag', vars: { n: save.bag.length, max: ECONOMY.bag } });
  if (save.belt.every((p) => p === null || (save.potions[p] ?? 0) <= 0)) out.push({ kind: 'potion', vars: {} });
  // 가장 깊이 간 열린 전장의 다음 보스
  let deep: { arena: string; wave: number; rank: number } | null = null;
  for (const a of ARENAS) {
    for (let r = 0; r < 3; r++) {
      const b = bossBest(save, a.id, r);
      if (b > 0 && (!deep || r > deep.rank || (r === deep.rank && b > deep.wave))) deep = { arena: a.id, wave: b, rank: r };
    }
  }
  const first = ARENAS[0];
  const target = deep ?? { arena: first.id, wave: 0, rank: 0 };
  const arena = DB.arenas.get(target.arena) ?? first;
  out.push({ kind: 'boss', vars: { arena: `${arena.name}${target.rank > 0 ? ` ${RANK_NAME[target.rank]}` : ''}`, wave: Math.min(50, target.wave + 10) } });
  // 다음 등급
  for (const a of ARENAS) {
    const rank = (save.arenas[a.id]?.unlockedRank ?? 0) + 1;
    if (rank > 2) continue;
    const level = rankUnlockLevel(rank as 1 | 2, a.baseLevel), wave = UNLOCK.rankBossWave[rank];
    if (level - save.level <= 6 && bossBest(save, a.id, rank - 1) < wave) {
      out.push({ kind: 'rank', vars: { arena: a.name, rank: RANK_NAME[rank], level, wave } });
      break;
    }
  }
  const locked = ARENAS.filter((a) => arenaUnlockLevel(a.baseLevel) > save.level).sort((a, b) => a.baseLevel - b.baseLevel)[0];
  if (locked && (save.achievements['lab.allArenas'] ?? 0) <= 0) out.push({ kind: 'arena', vars: { arena: locked.name, level: arenaUnlockLevel(locked.baseLevel) } });
  if (!ctx.training && w && !ctx.trainingCapped && w.level < Math.floor(weaponMaxLevel(w) * TRAINING.capShare)) out.push({ kind: 'training', vars: {} });
  return out.slice(0, max);
}

/** 다음 레벨까지의 진행(0~1) */
export const heroXpPct = (save: SaveData): number => (save.level >= 60 ? 1 : Math.min(1, save.xp / Math.max(1, xpToNext(save.level))));

/* ───────────────────────── 상인 ───────────────────────── */

export interface ShopRow { id: string; name: string; kind: 'life' | 'mana' | 'rejuv'; price: number; have: number; open: boolean; level: number; pct: number; over: number }
export const shopRows = (save: SaveData): ShopRow[] =>
  POTIONS.map((p) => ({ id: p.id, name: p.name, kind: p.kind, price: p.price, have: save.potions[p.id] ?? 0, open: p.qlvl <= save.level + ECONOMY.potion.shopLevelAhead, level: Math.max(1, p.qlvl - ECONOMY.potion.shopLevelAhead), pct: p.pct, over: p.over }));

/* ───────────────────────── 실험실 ───────────────────────── */

/** 실험실 기본값. meta DEFAULT_LAB과 같아야 한다(시험이 확인한다) */
export const LAB_DEFAULTS: Readonly<LabFlags> = {
  cards: true, ultimates: true, weaponLevels: true, loot: true, arenaRules: true, allies: true, evade: true, hitRoll: false, juice: true, trainingCap: TRAINING.capShare, timeScale: 1, god: false, inputLag: 0, dirAim: false,
};
/** 묶음이 건드리는 항목만 기본값으로 되돌리고 묶음 값을 얹는다 */
export function presetFlags(preset: LabPreset): Partial<LabFlags> {
  const keys = new Set<keyof LabFlags>();
  for (const p of LAB_PRESETS) for (const k of Object.keys(p.flags) as (keyof LabFlags)[]) keys.add(k);
  const out: Partial<LabFlags> = {};
  for (const k of keys) (out as Record<string, unknown>)[k] = LAB_DEFAULTS[k];
  return { ...out, ...preset.flags };
}
/** 지금 값과 맞는 묶음. 사람 대역은 따로 넘긴다 */
export function currentPreset(flags: LabFlags, proxy: boolean): LabPreset | null {
  for (const p of LAB_PRESETS) {
    if (!!p.humanProxy !== proxy) continue;
    const want = presetFlags(p);
    if ((Object.keys(want) as (keyof LabFlags)[]).every((k) => flags[k] === want[k])) return p;
  }
  return null;
}
