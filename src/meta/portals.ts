// 포탈 후보와 열림, 시작 웨이브, 오늘의 장터, 하루의 바뀜과 새참, 투표 결과.
import type { PortalView } from '@/app/contract';
import type { Rng, SaveData } from '@/core/contracts';
import { createRng, hashString } from '@/core/rng';
import {
  ARENAS, DB, ECONOMY, FEATURED, LABELS, LOBBY, POTIONS, arenaUnlockLevel, dailyGold, featuredArenas, rankUnlockLevel, rankUnlocked, recommendedLevel, startWaveOptions, UNLOCK,
} from '@/data';
import { addCount, addGold, addSeeds, bossBest, bossBestRow, counter } from './achievements';

type Rank = 0 | 1 | 2;
/** 본 게임의 서버 시각과 같은 UTC+9. 앱이 현지 시차를 넘기면 그것을 쓴다 */
export const DEFAULT_TZ_MIN = 540;
/** 실험실의 "모든 전장 열기" */
export const ALL_ARENAS_KEY = 'lab.allArenas';

/* ── 하루 ── */

/** 05시에 바뀌는 날짜 번호 */
export const dayNumber = (now: number, tzMin = DEFAULT_TZ_MIN): number => Math.floor((now / 3_600_000 + tzMin / 60 - ECONOMY.daily.resetHour) / 24);
/** 다음 05시까지 남은 초 */
export const nextDayIn = (now: number, tzMin = DEFAULT_TZ_MIN): number => Math.max(0, Math.ceil(((dayNumber(now, tzMin) + 1) * 24 + ECONOMY.daily.resetHour - tzMin / 60) * 3600 - now / 1000));
/** 시각으로 정하는 오늘의 장터 두 곳. 화면용 */
export const marketToday = (now: number, tzMin = DEFAULT_TZ_MIN): string[] => featuredArenas(Math.max(0, dayNumber(now, tzMin)));

/** 저장에 적힌 날의 장터. 전리품은 이 값을 쓴다 */
export const savedMarket = (save: SaveData): string[] => {
  const day = Number(save.lastDaily);
  return save.lastDaily !== '' && Number.isInteger(day) && day >= 0 ? featuredArenas(day) : [];
};
export const featuredMul = (save: SaveData, arena: string): { gold: number; rune: number } => (savedMarket(save).includes(arena) ? { gold: FEATURED.goldMul, rune: FEATURED.runeMul } : { gold: 1, rune: 1 });

export interface DailyGift { seeds: number; gold: number; potions: Record<string, number>; text: string }
/** 시계를 뒤로 돌리면 받지 못한다 */
export function dailyReady(save: SaveData, now: number, tzMin = DEFAULT_TZ_MIN): boolean {
  if (save.lastDaily === '') return true;
  const last = Number(save.lastDaily);
  return !Number.isInteger(last) || dayNumber(now, tzMin) > last;
}
/** 지금 살 수 있는 가장 좋은 단계 */
export function bestPotion(level: number, kind: 'life' | 'mana'): string {
  let best = POTIONS[0].id;
  let tier = -1;
  for (const p of POTIONS) {
    if (p.kind === kind && p.qlvl <= level + ECONOMY.potion.shopLevelAhead && p.tier > tier) {
      best = p.id;
      tier = p.tier;
    }
  }
  return best;
}
export function claimDaily(save: SaveData, now: number, tzMin = DEFAULT_TZ_MIN): DailyGift | null {
  if (!dailyReady(save, now, tzMin)) return null;
  save.lastDaily = String(dayNumber(now, tzMin));
  const d = ECONOMY.daily;
  const seeds = save.reviveTokens < d.seedsBelow ? addSeeds(save, d.seeds) : 0;
  const gold = addGold(save, dailyGold(save.level));
  const potions: Record<string, number> = {};
  for (const [kind, want] of [['life', d.lifePotions], ['mana', d.manaPotions]] as const) {
    const id = bestPotion(save.level, kind);
    const room = Math.max(0, Math.min(want, ECONOMY.potion.carry - (save.potions[id] ?? 0)));
    if (room > 0) {
      addCount(save.potions, id, room);
      potions[id] = room;
    }
  }
  const life = potions[bestPotion(save.level, 'life')] ?? 0;
  const mana = potions[bestPotion(save.level, 'mana')] ?? 0;
  const text = LABELS.daily.text.replace('{seeds}', String(seeds)).replace('{gold}', String(gold)).replace('{life}', String(life)).replace('{mana}', String(mana));
  return { seeds, gold, potions, text: seeds > 0 ? text : `${text} ${LABELS.daily.noSeed}` };
}

/* ── 열림 ── */

export function arenaOpen(save: SaveData, arena: string): boolean {
  const def = DB.arenas.get(arena);
  return !!def && (save.level >= arenaUnlockLevel(def.baseLevel) || (save.achievements[ALL_ARENAS_KEY] ?? 0) > 0);
}
/** 고를 수 있는 가장 높은 등급. 한번 열린 등급은 닫히지 않는다 */
export function maxRank(save: SaveData, arena: string): Rank {
  const def = DB.arenas.get(arena);
  if (!def) return 0;
  const best = bossBestRow(save, arena);
  let rank: Rank = 0;
  if (rankUnlocked(1, save.level, best, def.baseLevel)) rank = 1;
  if (rank === 1 && rankUnlocked(2, save.level, best, def.baseLevel)) rank = 2;
  const kept = save.arenas[arena]?.unlockedRank ?? 0;
  return Math.max(rank, kept) as Rank;
}
/** 잠긴 등급의 조건. 열렸으면 null */
export function rankLock(save: SaveData, arena: string, rank: Rank): { wave: number; level: number } | null {
  const def = DB.arenas.get(arena);
  if (!def || rank <= maxRank(save, arena)) return null;
  return { wave: UNLOCK.rankBossWave[rank], level: rankUnlockLevel(rank, def.baseLevel) };
}
/** 열린 등급을 저장에 적는다. 새로 열린 것이 있으면 그 등급 */
export function settleRanks(save: SaveData, arena: string): Rank | null {
  const entry = save.arenas[arena];
  if (!entry) return null;
  const rank = maxRank(save, arena);
  if (rank <= entry.unlockedRank) return null;
  entry.unlockedRank = rank;
  return rank;
}
export const startWavesFor = (save: SaveData, arena: string, rank: Rank): number[] => startWaveOptions(bossBest(save, arena, rank));
/** 고른 시작 웨이브가 허용되지 않으면 그 아래에서 가장 깊은 것 */
export function clampStartWave(save: SaveData, arena: string, rank: Rank, wave: number): number {
  let best = 1;
  for (const w of startWavesFor(save, arena, rank)) if (w <= wave && w > best) best = w;
  return best;
}
/** 떠나기 전에 되물을 것인가 */
export function departAdvice(save: SaveData, arena: string, rank: Rank, startWave: number): { level: number; ask: boolean } {
  const def = DB.arenas.get(arena);
  const level = def ? recommendedLevel(def.baseLevel, rank, startWave) : 1;
  return { level, ask: level - save.level > UNLOCK.askBelow };
}

/* ── 후보 ── */

const SHUFFLE_MS = LOBBY.queue.shuffleSec * 1000;
export const shuffleSlot = (now: number): number => Math.floor(Math.max(0, now) / SHUFFLE_MS);
export const refreshIn = (now: number): number => Math.max(0, Math.ceil(((shuffleSlot(now) + 1) * SHUFFLE_MS - now) / 1000));

function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  return out;
}

/** 열린 전장을 섞어 세 문에 번갈아 나누고 남은 칸을 잠긴 전장으로 채운다. 같은 10분 안에는 언제나 같다 */
export function portalCandidates(save: SaveData, now: number): { portal: 0 | 1 | 2; arenas: string[] }[] {
  const slot = shuffleSlot(now);
  // 열린 곳이 늘어도 이미 보인 자리가 덜 흔들리게 전장 순서를 먼저 섞고 열림으로 가른다
  const order = shuffled(ARENAS, createRng(hashString(`portal:${slot}`)));
  const doors: { portal: 0 | 1 | 2; arenas: string[] }[] = [{ portal: 0, arenas: [] }, { portal: 1, arenas: [] }, { portal: 2, arenas: [] }];
  let at = slot % doors.length;
  const deal = (id: string): void => {
    for (let k = 0; k < doors.length; k++) {
      const door = doors[(at + k) % doors.length];
      if (door.arenas.length >= LOBBY.queue.perPortal) continue;
      door.arenas.push(id);
      at = (at + k + 1) % doors.length;
      return;
    }
  };
  for (const a of order) if (arenaOpen(save, a.id)) deal(a.id);
  for (const a of order) if (!arenaOpen(save, a.id)) deal(a.id);
  return doors;
}
export function portalViews(save: SaveData, now: number, tzMin = DEFAULT_TZ_MIN): PortalView[] {
  const featured = marketToday(now, tzMin);
  const left = refreshIn(now);
  return portalCandidates(save, now).map((door) => ({
    portal: door.portal,
    refreshIn: left,
    arenas: door.arenas.map((id) => {
      const def = DB.arenas.get(id);
      const baseLevel = def?.baseLevel ?? 1;
      const locked = !arenaOpen(save, id);
      const rankMax = maxRank(save, id);
      const best = save.arenas[id]?.best ?? [];
      return {
        id, locked, best: Math.max(0, best[0] ?? 0, best[1] ?? 0, best[2] ?? 0), rankMax, level: locked ? arenaUnlockLevel(baseLevel) : recommendedLevel(baseLevel, rankMax, 1), featured: featured.includes(id), startWaves: startWavesFor(save, id, rankMax),
      };
    }),
  }));
}

/* ── 모집과 투표 ── */

/** 모집 시간. 처음 몇 판은 짧다 */
export const queueSeconds = (save: SaveData): number => (counter(save, 'runs') < LOBBY.queue.firstRuns ? LOBBY.queue.firstSec : LOBBY.queue.sec);
/** 가장 많은 표. 동률은 동률 후보 가운데 무작위. 아무도 고르지 않았으면 후보 가운데 무작위 */
export function voteOutcome(rng: Rng, votes: readonly (string | null | undefined)[], candidates: readonly string[] = []): string {
  const tally = new Map<string, number>();
  let top = 0;
  for (const v of votes) {
    if (!v || (candidates.length > 0 && !candidates.includes(v))) continue;
    const n = (tally.get(v) ?? 0) + 1;
    tally.set(v, n);
    top = Math.max(top, n);
  }
  if (top === 0) return candidates.length > 0 ? rng.pick(candidates) : '';
  const tied = [...tally].filter(([, n]) => n === top).map(([id]) => id);
  return tied.length === 1 ? tied[0] : rng.pick(tied);
}
