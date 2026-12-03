// 골드의 쓰임과 식: 판매가, 소켓, 합성, 물약 판매, 부활 씨앗, 일일 지급, 시작 물품, 전장 열림.
import type { EquipSlot, ItemSlot, Quality } from '@/core/contracts';
import { areaLevel } from '@/data/baseline';
import { clamp } from '@/core/util';

/** 그 레벨의 골드 한 덩이. 모든 가격과 드랍이 이 값의 몇 배인지로 적는다. 레벨 70에서 멈춘다(수요는 60에서 멈춘다) */
export const goldUnit = (level: number): number => 4 * 1.08 ** (clamp(level, 1, 70) - 1) + 0.5 * clamp(level, 1, 70);
/** 화면에 좋은 수로 다듬는다 */
const pretty = (v: number): number => (v < 100 ? Math.max(1, Math.round(v)) : v < 1000 ? Math.round(v / 5) * 5 : Math.round(v / 50) * 50);

export interface EconomyRules {
  bag: number; stash: number; /** 소지 상한. 넘치는 골드는 들어오지 않는다 */ goldMax: number;
  sell: {
    /** 판매가 = goldUnit(ilvl) × (unit × 품질 × 부위 + perSocket × 소켓) */ unit: number; quality: Record<Quality, number>; slot: Record<ItemSlot, number>; perSocket: number;
    /** 무기 레벨은 값에 넣지 않는다. 방치로 키워 파는 돈벌이를 막는다 */ perWeaponLevel: number;
    /** 이 품질은 팔기 전에 다시 묻는다. 박힌 것이 있으면 언제나 묻는다(함께 사라진다) */ confirm: readonly Quality[];
    /** 한꺼번에 팔기 대상. 잠금·장착·박힌 것이 있거나 무기 레벨이 이 값 이상이면 뺀다 */ junk: readonly Quality[]; junkKeepsWeaponLevelFrom: number;
  };
  socket: {
    /** 한 칸 뚫기 = goldUnit(max(punchMinLevel, ilvl)) × punch[지금 칸 수] */ punch: readonly number[]; punchMinLevel: number;
    /** 박힌 것을 모두 빼기 = goldUnit(ilvl) × 개수 × out. 뺀 룬과 보석은 부서지고 칸만 돌아온다. 룬워드는 뺄 수 없다 */ out: number; outReturns: boolean;
  };
  potion: {
    /** 종류마다 소지 상한(로비에 두는 몫까지) */ carry: number;
    /** 판에서 쓰는 것은 벨트뿐이다. 한 칸 slotStack병 × 네 칸. 같은 물약을 여러 칸에 놓을 수 있다. 판에서 주운 것은 벨트의 빈자리를 먼저 채우고 남으면 소지로 간다 */ slotStack: number;
    /** 보스를 잡으면 소지에서 모두 이만큼 벨트를 채운다(많이 빈 칸부터) */ bossRefill: number;
    /** 한 병을 마신 뒤 다음 병까지. ACTIONS.potion.sharedCooldown이 이 값을 그대로 쓴다 */ gapSec: number;
    /** 상인은 qlvl ≤ 캐릭터 레벨 + 이 값인 물약만 판다 */ shopLevelAhead: number; bulk: readonly number[]; beltSlots: number;
  };
  /** 이 레벨까지 무료. 그 뒤 goldUnit(레벨) × cost */
  respec: { freeUntil: number; cost: number };
  /** 부활 씨앗. 골드로 사거나 전장에서 줍지 못한다(부활 희망을 재기 위해). max를 넘는 지급은 사라진다 */
  seed: { start: number; max: number; perRun: number };
  daily: {
    /** 하루가 바뀌는 현지 시각(시). 접속한 날만 받고 밀린 날과 연속 출석은 세지 않는다 */ resetHour: number;
    seeds: number; /** 씨앗은 가진 수가 이보다 적을 때만 준다 */ seedsBelow: number; /** goldUnit(레벨) 배수 */ gold: number;
    /** 지금 살 수 있는 가장 좋은 단계의 물약 */ lifePotions: number; manaPotions: number;
  };
  /** 가방이 차면 바닥에 둔다. 바닥 장비가 groundMax를 넘으면 정산 묶음으로 옮긴다. 보스 뒤 갈림길과 판이 끝난 뒤 정산 창에서 가방·보관함·판매를 고른다. 자동으로 팔거나 보관함에 넣지 않는다. settleSec은 본 게임의 창 시간이고 웹은 제한이 없다 */
  leftover: { groundMax: number; settleSec: number };
  roblox: string;
}

export const ECONOMY: EconomyRules = {
  bag: 60,
  stash: 160,
  goldMax: 99_999_999,
  sell: {
    unit: 1.1,
    quality: { normal: 1, magic: 2, rare: 4.5, unique: 11, set: 10, runeword: 8 },
    slot: { weapon: 1.25, shield: 1, helm: 0.9, armor: 1.2, gloves: 0.75, belt: 0.75, boots: 0.75, amulet: 1.3, ring: 1.1 },
    perSocket: 0.6,
    perWeaponLevel: 0,
    confirm: ['rare', 'unique', 'set', 'runeword'],
    junk: ['normal', 'magic'],
    junkKeepsWeaponLevelFrom: 2,
  },
  socket: { punch: [10, 20, 40, 80, 150], punchMinLevel: 5, out: 2, outReturns: false },
  potion: { carry: 20, slotStack: 3, bossRefill: 4, gapSec: 8, shopLevelAhead: 2, bulk: [1, 5, 10], beltSlots: 4 },
  respec: { freeUntil: 15, cost: 35 },
  seed: { start: 2, max: 9, perRun: 1 },
  daily: { resetHour: 5, seeds: 1, seedsBelow: 3, gold: 20, lifePotions: 3, manaPotions: 2 },
  leftover: { groundMax: 20, settleSec: 30 },
  roblox: '판매·합성·소켓·일일 지급은 요청 하나씩 서버가 확정한다. 가격은 서버가 다시 계산하고 클라이언트 값은 표시용이다. 하루의 기준은 서버 시각 UTC+9 05시다. 새 모션은 없다.',
};

export const sellPrice = (ilvl: number, quality: Quality, slot: ItemSlot, sockets = 0): number =>
  pretty(goldUnit(ilvl) * (ECONOMY.sell.unit * ECONOMY.sell.quality[quality] * ECONOMY.sell.slot[slot] + ECONOMY.sell.perSocket * sockets));
export const punchCost = (ilvl: number, sockets: number): number =>
  pretty(goldUnit(Math.max(ECONOMY.socket.punchMinLevel, ilvl)) * ECONOMY.socket.punch[clamp(sockets, 0, ECONOMY.socket.punch.length - 1)]);
export const unsocketCost = (ilvl: number, count: number): number => pretty(goldUnit(ilvl) * ECONOMY.socket.out * count);
/** 합성 개수와 비용은 룬·보석 데이터가 소유한다. 가격을 한 곳에서 찾도록 다시 내보낸다 */
export { RUNE_COMBINE_COUNT, runeCombineCost } from '@/data/runes';
export { GEM_COMBINE_COUNT, gemCombineCost } from '@/data/gems';
export const respecCost = (level: number): number => (level <= ECONOMY.respec.freeUntil ? 0 : pretty(goldUnit(level) * ECONOMY.respec.cost));
export const dailyGold = (level: number): number => pretty(goldUnit(level) * ECONOMY.daily.gold);

/** 새 캐릭터. 두 벌이 처음부터 다른 손맛이다 */
export interface StartKit {
  gold: number; seeds: number; equip: { slot: EquipSlot; base: string; quality: Quality }[]; activeSet: 0 | 1;
  attributes: { strength: number; dexterity: number; vitality: number; spirit: number }; potions: Record<string, number>; belt: (string | null)[];
}
export const START: StartKit = {
  gold: 60,
  seeds: ECONOMY.seed.start,
  equip: [
    { slot: 'weapon1', base: 'sword1h_1_1', quality: 'normal' },
    { slot: 'shield1', base: 'shield_1_1', quality: 'normal' },
    { slot: 'weapon2', base: 'axe2h_1_1', quality: 'normal' },
    { slot: 'armor', base: 'armor_1_1', quality: 'normal' },
    { slot: 'boots', base: 'boots_1_1', quality: 'normal' },
  ],
  activeSet: 0,
  attributes: { strength: 0, dexterity: 0, vitality: 0, spirit: 0 },
  potions: { P_LIFE_1: 4, P_MANA_1: 2 },
  belt: ['P_LIFE_1', 'P_MANA_1', null, null],
};

/** 전장과 등급이 열리는 조건 */
export interface UnlockRules {
  arenaAhead: number; rankBossWave: readonly [number, number, number]; /** 완숙·과숙에 더하는 값. 여는 레벨 = 이 값 + 전장 baseLevel. 1웨이브의 구간 레벨보다 3 낮다. 풋은 전장의 열림만 본다 */ rankLevel: readonly [number, number, number];
  /** 권장 레벨 = 시작 웨이브의 구간 레벨 − recommendSlack. 캐릭터가 권장보다 askBelow 넘게 낮으면 출발 전에 되묻는다 */ recommendSlack: number; askBelow: number;
}
export const UNLOCK: UnlockRules = {
  /** 전장: 캐릭터 레벨 ≥ 전장 baseLevel − arenaAhead. T01~T03은 처음부터, T15는 레벨 13 */
  arenaAhead: 2,
  /** 등급: 그 전장의 바로 앞 등급에서 이 웨이브의 보스를 잡고 캐릭터 레벨을 채운다. [풋, 완숙, 과숙] */
  rankBossWave: [0, 20, 30],
  rankLevel: [1, 17, 37],
  recommendSlack: 2,
  askBelow: 8,
};
export const arenaUnlockLevel = (baseLevel: number): number => Math.max(1, baseLevel - UNLOCK.arenaAhead);
/** 완숙 = 17 + baseLevel(T01 18, T15 32), 과숙 = 37 + baseLevel(T01 38, T15 52) */
export const rankUnlockLevel = (rank: 0 | 1 | 2, baseLevel: number): number => (rank === 0 ? 1 : UNLOCK.rankLevel[rank] + baseLevel);
/** best: 그 전장에서 등급별로 보스를 잡은 가장 깊은 웨이브 */
export const rankUnlocked = (rank: 0 | 1 | 2, heroLevel: number, best: readonly number[], baseLevel: number): boolean =>
  rank === 0 || (heroLevel >= rankUnlockLevel(rank, baseLevel) && (best[rank - 1] ?? 0) >= UNLOCK.rankBossWave[rank]);
export const recommendedLevel = (baseLevel: number, rank: 0 | 1 | 2, startWave: number): number => clamp(areaLevel(baseLevel, rank, startWave) - UNLOCK.recommendSlack, 1, 60);

/** 깊은 곳에서 시작하기. 그 전장·등급에서 보스를 잡은 구간의 다음 구간부터 고를 수 있다 */
export interface StartWaveRules {
  /** 고를 수 있는 시작 웨이브 */ waves: readonly number[]; /** 건너뛴 구간마다 전투 전에 받는 카드 제시 수(계열 고르기 포함). 카드가 꺼져 있으면 0 */ cardsPerBand: number;
  /** 건너뛴 구간의 상자·골드·게이지·경험치는 없다. 빠른 수확 순위에도 들지 않는다 */ countsForSpeedBoard: boolean;
}
export const START_WAVE: StartWaveRules = { waves: [1, 11, 21, 31], cardsPerBand: 4, countsForSpeedBoard: false };
/** bossBest: 그 전장·등급에서 보스를 잡은 가장 깊은 웨이브 */
export const startWaveOptions = (bossBest: number): number[] => START_WAVE.waves.filter((w) => w === 1 || bossBest >= w - 1);
export const startWaveCards = (startWave: number): number => Math.max(0, Math.floor((startWave - 1) / 10)) * START_WAVE.cardsPerBand;

/** 오늘의 장터: 하루에 두 전장의 골드와 룬이 조금 는다. 만렙의 답이 한 전장으로 굳지 않게 한다 */
export interface FeaturedRules { count: number; /** 떨어진 골드와 상자 골드 */ goldMul: number; /** 처치 룬 확률과 상자의 추가 룬 확률(확정 룬은 그대로) */ runeMul: number }
export const FEATURED: FeaturedRules = { count: 2, goldMul: 1.25, runeMul: 1.25 };
/** day: 05시에 바뀌는 날짜 번호. 걸음 7로 돌아 여드레 안에 열다섯 곳이 모두 한 번 온다. 아직 열리지 않은 전장이 걸려도 바꾸지 않는다 */
export const featuredArenas = (day: number): string[] =>
  Array.from({ length: FEATURED.count }, (_, i) => `T${String(((day * FEATURED.count + i) * 7) % 15 + 1).padStart(2, '0')}`);

/** 저장이 끝없이 자라지 않게 하는 상한. 넘으면 오래된 것부터 지운다. 도감의 수와 전장 최고 기록은 지우지 않는다 */
export const SAVE_LIMITS = { completed: 200, records: 50 } as const;
