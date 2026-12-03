// 전리품 규칙: 처치 드랍, 품질 가중치, 고유·세트 자격, 룬·보석·물약·골드, 수확 게이지와 상자, 운 보정, 첫 판 보장.
import type { EnemyDef, ItemSlot, Quality, WeaponClass } from '@/core/contracts';
import { LEVEL_CAP, RANK_LEVEL, waveBudget } from '@/data/baseline';
import { bossTimeGoal } from '@/data/bosses';
import { goldUnit } from '@/data/economy';
import { clamp } from '@/core/util';

type Role = EnemyDef['role'];
type Band5 = readonly [number, number, number, number, number];
/** 정예 속성이 붙은 일반·원거리 적은 'elite' 행을, 보스는 'boss' 행을 쓴다(killRow) */
export interface KillRow {
  /** 장비: rolls번 각각 chance */ item: { chance: number; rolls: number };
  /** 골드: 확률과 goldUnit 배수의 범위 */ gold: { chance: number; min: number; max: number };
  rune: number; gem: number; potion: number;
  /** 하트(닿으면 생명력 회복). DropSpec에 없으므로 시뮬레이션이 떨어뜨린다 */ heart: number;
  /** 품질 확률 배율 */ luck: number;
}
export interface QualityRule { base: number; band: Band5; soft: number; cap: number }
export interface ChestTier {
  id: string; name: string; /** 수확 게이지가 이 값 이상 */ from: number; items: number; /** 첫 장비의 최소 품질 */ floor: Quality; luck: number;
  /** 장비 굴림과 별개로 한 번씩 굴리는 고유·세트 확률 */ unique: number; set: number;
  /** 확정 룬 수와 하나 더 나올 확률 */ runes: number; runeExtra: number; gems: number; potions: number; /** goldUnit 배수 */ gold: number; text: string;
}
export interface DropRules {
  kill: Record<Role, KillRow>;
  /** 확률 = min(cap, base × luck × band × (1 + mf ÷ (1 + mf × soft))). mf는 전리품 품질(magicFind). 고유 → 세트 → 희귀 → 매직 순으로 굴리고 모두 실패하면 일반 */
  quality: Record<'unique' | 'set' | 'rare' | 'magic', QualityRule>;
  /** 일반·원거리 적의 장비·골드·룬과 무기 경험치에 clamp(EnemyDef.hp, min, max)^pow를 곱한다(lifeWeight). 작은 떼 전장이 답이 되지 않게 한다. 정예·보스·특별은 제 행 그대로 */
  life: { min: number; max: number; pow: number };
  /** 최근 windowSec 안에 직접 한 일(직접 맞힘·맞음·구르기·전장 기술이나 궁극 사용)이 없으면 처치 전리품은 idleMul 확률로만 굴리고 경험치·무기 경험치·수확 게이지·카드 게이지에 idleMul을 곱한다. 상자는 줄지 않는다(게이지로 이미 줄었다) */
  participation: { windowSec: number; idleMul: number };
  /** 깊은 구간은 적이 많다. 처치 장비·골드를 줄여 개수보다 품질이 오르게 한다 */
  itemBandMul: Band5; goldBandMul: Band5;
  item: {
    /** ilvl = min(구간 레벨, 캐릭터 레벨 + heroAhead). 후보 베이스와 옵션은 docs/04-items.md가 소유 */ heroAhead: number;
    /** 부위를 먼저 고른다. 무기는 순환의 중심이라 가장 흔하다 */ slot: Record<ItemSlot, number>;
    /** 무기 유형 무게: 지금 낀 두 벌의 유형과 나머지 */ weaponClass: { equipped: number; other: number };
    /** 구간 레벨이 캐릭터 레벨보다 from 넘게 낮으면 희귀 확률을 줄인다. exemptRank 등급 이상에서는 줄이지 않는다. 고유·세트·매직에는 쓰지 않는다 */ shallow: { from: number; perLevel: number; min: number; exemptRank: 0 | 1 | 2 };
  };
  /** 고유·세트: 같은 전장, 그 구간부터(구간 5는 41웨이브부터 끝없이), arenaQlvl ≤ min(구간 레벨, 캐릭터 레벨 + 2). arenaEligible이 본다. 정확한 구간의 후보는 굴린 확률 그대로, 얕은 구간의 후보는 deeperMul을 곱한 확률로 따로 나온다(arenaChances) */
  arenaOnly: {
    /** 정확한 구간의 후보가 없을 때 굴림이 성공하고 얕은 후보로도 가지 않으면 이 품질로 바뀐다(버려지지 않는다) */ fallback: Quality; deeperMul: number; /** 아직 도감에 없는 것의 무게 배율 */ unseenMul: number;
    /** 캐릭터 레벨만 이 값 이하로 모자라 막혔으면 판에 한 번 "레벨 N부터" 알림 */ tellWhenShort: number;
  };
  /** 정확한 구간의 후보가 있는 전장·구간의 상자에서 그 종류가 안 나올 때마다 1 쌓이고, 그 전장·구간의 것을 어디서든 얻으면 0 */
  pity: {
    /** 저장: save.achievements[`${key}.${arena}.${band}`] */ keyUnique: string; keySet: string; /** 이 횟수까지는 보정 없음 */ grace: number; /** 그 뒤 상자마다 더하는 확률과 상한 */ step: number; max: number;
    /** 그 구간의 것을 이미 다 가졌으면 보정 배율 */ ownedMul: number; /** 게이지가 이보다 낮은 상자는 세지 않는다 */ minHarvest: number;
  };
  /** 룬 후보: RuneDef.qlvl ≤ min(구간 레벨, 캐릭터 레벨 + 2). 무게 = weight ^ flatten[구간](깊을수록 귀한 룬의 몫이 커진다). 구간 레벨보다 below 넘게 낮으면 × mul. 처치 확률에 (1 + runeFind) */
  rune: { flatten: Band5; stale: { below: number; mul: number }; perKillMax: number; /** 게이지 from 이상 상자의 첫 룬은 후보 가운데 순서가 높은 top개에서 무게로 뽑는다 */ chest: { from: number; top: number } };
  /** 보석 후보: GemDef.qlvl ≤ 구간 레벨 */
  gem: { stale: { below: number; mul: number } };
  /** 물약 후보: 종류마다 PotionDef.qlvl ≤ 구간 레벨인 것 중 높은 tiers단계. 소지 상한이면 값의 overflowGold를 골드로. 생명력 35% 아래면 생명·잔 무게 × lowLifeMul */
  potion: { tiers: number; overflowGold: number; lowLifeMul: number };
  heart: { healPct: number; /** 생명력이 이 비율 아래면 확률 × lowMul */ low: number; lowMul: number; maxOnGround: number };
  gold: { /** 떨어진 골드의 이 몫은 구간 골드로 쌓였다가 보스를 잡으면 들어온다. 쓰러지면 잃는 것은 이 몫뿐 */ bandShare: number };
  /** 황금 토마토·알록달록이의 수명과 타격 보상 눈금은 enemyAi.ts가 소유한다. 거기서 말하는 "일반 적 골드 하나"는 goldUnit × normalGold다 */
  special: { normalGold: number; /** 알록달록이의 눈금에 닿을 때마다 수확 게이지 */ prismHarvest: number };
  /** 수확 게이지 0~1. 구간마다 0에서 시작한다. 더하는 값 전부에 (1 + harvest 능력치)를 곱한다 */
  harvest: {
    /** 그 구간 열 웨이브의 적을 모두 잡으면 쌓이는 몫 */ killsTotal: number; elite: number; golden: number;
    /** 웨이브를 base + perEnemy × 적 수 초 안에 끝냄 */ quick: { base: number; perEnemy: number; gain: number };
    /** 한 대도 맞지 않고 웨이브를 끝냄 */ clean: number; /** 완벽 구르기(웨이브마다 최대 perfectPerWave번) */ perfectEvade: number; perfectPerWave: number;
    /** 보스를 bossLimit(wave, 인원)초 안에. 혼자의 목표는 bosses.ts의 bossTimeGoal(wave) */ boss: { gain: number }; /** 빠른 웨이브와 보스의 제한 시간에 곱한다. 적을 강하게 하는 값이 아니라 덤의 눈금이다. 파티 1·2·3·4명. 적 수는 인원으로 늘지 않으므로 저절로 채워지지 않게 한다 */ partyTime: readonly [number, number, number, number]; /** 맞아도 줄지 않는다. 판이 끝나게 쓰러지면 그 구간 게이지를 잃는다 */ lostOnDeath: boolean;
  };
  chests: ChestTier[];
  /** 새 캐릭터가 처음 겪는 사건. 안내가 기다린다 */
  first: {
    /** 첫 판 2웨이브의 마지막 처치: 든 유형의 무기 */ wave2: { quality: Quality; slot: ItemSlot };
    /** 첫 수확 상자: 들지 않은 유형의 무기와 룬을 더한다 */ chest1: { quality: Quality; slot: ItemSlot; runes: string[] };
    /** 두 번째 수확 상자: 소켓 2칸 일반 한손둔기와 룬. chest1의 룬과 합쳐 첫 룬워드(첫삽)가 된다 */ chest2: { quality: Quality; weaponClass: WeaponClass; sockets: number; runes: string[] };
  };
  roblox: string;
}

export const DROPS: DropRules = {
  kill: {
    normal: { item: { chance: 0.022, rolls: 1 }, gold: { chance: 0.2, min: 0.6, max: 1.2 }, rune: 0.013, gem: 0.006, potion: 0.028, heart: 0.03, luck: 1 },
    ranged: { item: { chance: 0.026, rolls: 1 }, gold: { chance: 0.24, min: 0.7, max: 1.3 }, rune: 0.015, gem: 0.007, potion: 0.034, heart: 0.035, luck: 1.1 },
    elite: { item: { chance: 0.32, rolls: 1 }, gold: { chance: 1, min: 2.5, max: 4 }, rune: 0.16, gem: 0.08, potion: 0.22, heart: 0.35, luck: 1.4 },
    special: { item: { chance: 0.7, rolls: 1 }, gold: { chance: 1, min: 8, max: 14 }, rune: 0.3, gem: 0.16, potion: 0.2, heart: 0, luck: 3 },
    // 알록달록이: 눈금의 보상이 item·gem·potion이면 이 행을 한 번 굴려 그 종류와 룬만 준다. 골드와 하트는 눈금이 정한다
    prism: { item: { chance: 1, rolls: 1 }, gold: { chance: 0, min: 0, max: 0 }, rune: 0.08, gem: 1, potion: 1, heart: 0, luck: 2 },
    boss: { item: { chance: 1, rolls: 2 }, gold: { chance: 1, min: 14, max: 20 }, rune: 1, gem: 0.5, potion: 1, heart: 0, luck: 3 },
    // 소환물은 하트 말고 주지 않는다. 일부러 불러내는 반복을 막는다
    minion: { item: { chance: 0, rolls: 0 }, gold: { chance: 0, min: 0, max: 0 }, rune: 0, gem: 0, potion: 0, heart: 0.004, luck: 0 },
  },
  quality: {
    unique: { base: 0.0043, band: [1, 1.25, 1.5, 1.8, 2.2], soft: 0.5, cap: 0.3 },
    set: { base: 0.0015, band: [1, 1.2, 1.4, 1.7, 2], soft: 0.4, cap: 0.3 },
    rare: { base: 0.0145, band: [1, 1.15, 1.3, 1.45, 1.6], soft: 0.2, cap: 0.6 },
    magic: { base: 0.14, band: [1, 1.05, 1.1, 1.15, 1.2], soft: 0, cap: 0.75 },
  },
  life: { min: 0.4, max: 3, pow: 0.6 },
  participation: { windowSec: 8, idleMul: 0.2 },
  itemBandMul: [1, 0.85, 0.72, 0.64, 0.6],
  goldBandMul: [1, 0.95, 0.9, 0.85, 0.85],
  item: {
    heroAhead: 2,
    slot: { weapon: 38, shield: 7, helm: 9, armor: 9, gloves: 9, belt: 8, boots: 9, amulet: 5, ring: 6 },
    weaponClass: { equipped: 1.4, other: 1 },
    shallow: { from: 8, perLevel: 0.06, min: 0.2, exemptRank: 2 },
  },
  arenaOnly: { fallback: 'rare', deeperMul: 0.5, unseenMul: 1.6, tellWhenShort: 4 },
  pity: { keyUnique: 'pity.u', keySet: 'pity.s', grace: 3, step: 0.02, max: 0.3, ownedMul: 0.5, minHarvest: 0.45 },
  rune: { flatten: [1, 0.94, 0.88, 0.82, 0.76], stale: { below: 24, mul: 0.4 }, perKillMax: 1, chest: { from: 0.7, top: 8 } },
  gem: { stale: { below: 22, mul: 0.4 } },
  potion: { tiers: 2, overflowGold: 0.25, lowLifeMul: 1.8 },
  heart: { healPct: 0.08, low: 0.35, lowMul: 1.7, maxOnGround: 6 },
  gold: { bandShare: 0.5 },
  special: { normalGold: 0.9, prismHarvest: 0.01 },
  harvest: {
    killsTotal: 0.5, elite: 0.03, golden: 0.07, quick: { base: 10, perEnemy: 0.9, gain: 0.02 }, clean: 0.02, perfectEvade: 0.005, perfectPerWave: 2, boss: { gain: 0.06 }, partyTime: [1, 0.85, 0.72, 0.62], lostOnDeath: true,
  },
  chests: [
    { id: 'basket', name: '헐렁한 바구니', from: 0, items: 1, floor: 'magic', luck: 1.3, unique: 0.02, set: 0.008, runes: 1, runeExtra: 0, gems: 0, potions: 1, gold: 10, text: '바닥이 보이지만 빈손은 아닙니다.' },
    { id: 'crate', name: '넉넉한 광주리', from: 0.45, items: 2, floor: 'magic', luck: 1.6, unique: 0.045, set: 0.016, runes: 1, runeExtra: 0.5, gems: 1, potions: 1, gold: 16, text: '손이 가는 것이 두엇은 있습니다.' },
    { id: 'cart', name: '묵직한 달구지', from: 0.7, items: 2, floor: 'magic', luck: 2, unique: 0.08, set: 0.028, runes: 2, runeExtra: 0, gems: 1, potions: 2, gold: 24, text: '바퀴가 흙에 푹 들어갑니다.' },
    { id: 'granary', name: '터질 듯한 곳간', from: 0.95, items: 3, floor: 'rare', luck: 2.6, unique: 0.13, set: 0.045, runes: 2, runeExtra: 0.7, gems: 2, potions: 2, gold: 36, text: '문을 열자 쏟아집니다.' },
  ],
  first: {
    wave2: { quality: 'magic', slot: 'weapon' },
    chest1: { quality: 'rare', slot: 'weapon', runes: ['R01'] },
    chest2: { quality: 'normal', weaponClass: 'mace1h', sockets: 2, runes: ['R02'] },
  },
  roblox: '서버가 때린 사람마다 따로 굴린다(시드 = 판 시드 + 사람 + 처치 번호). 한 처치의 결과를 묶음 하나로 본인에게만 보내고 바닥 모델은 클라이언트가 만든다. 참여 시각은 서버가 사람마다 하나만 기억한다. 새 모션은 없다.',
};

export const killRow = (role: Role, elite: boolean, boss: boolean): KillRow =>
  boss ? DROPS.kill.boss : elite && (role === 'normal' || role === 'ranged') ? DROPS.kill.elite : DROPS.kill[role];

/** luck: 처치 행 또는 상자의 배율. shallow: shallowMul의 값(희귀에만 곱한다) */
export function qualityChance(q: keyof DropRules['quality'], luck: number, band: number, magicFind: number, shallow = 1): number {
  const s = DROPS.quality[q];
  const mf = Math.max(0, magicFind);
  return Math.min(s.cap, s.base * luck * s.band[clamp(band, 1, 5) - 1] * (1 + mf / (1 + mf * s.soft)) * (q === 'rare' ? shallow : 1));
}
/** 캐릭터보다 많이 낮은 구간의 감쇠. 과숙은 만렙까지 쓰는 등급이라 줄이지 않는다 */
export const shallowMul = (areaLevel: number, heroLevel: number, rank: 0 | 1 | 2): number =>
  rank >= DROPS.item.shallow.exemptRank ? 1 : clamp(1 - Math.max(0, heroLevel - areaLevel - DROPS.item.shallow.from) * DROPS.item.shallow.perLevel, DROPS.item.shallow.min, 1);
/** 고유(세트) 확률 p를 나눈다. 하나의 난수를 exact → shallow → fallback 순서로 견준다. exact·shallow: 그 후보가 있는지 */
export const arenaChances = (p: number, exact: boolean, shallow: boolean): { exact: number; shallow: number; fallback: number } => {
  const deep = shallow ? p * DROPS.arenaOnly.deeperMul : 0;
  return { exact: exact ? p : 0, shallow: deep, fallback: exact ? 0 : p - deep };
};
/** 처치 보상의 생명력 몫. hp는 EnemyDef.hp */
export const lifeWeight = (role: Role, hp: number): number => (role === 'normal' || role === 'ranged' ? clamp(hp, DROPS.life.min, DROPS.life.max) ** DROPS.life.pow : 1);
/** 빠른 웨이브의 제한 시간 */
export const quickLimit = (enemies: number, party: number): number => (DROPS.harvest.quick.base + DROPS.harvest.quick.perEnemy * enemies) * DROPS.harvest.partyTime[clamp(party, 1, 4) - 1];
export const bossLimit = (wave: number, party: number): number => bossTimeGoal(wave) * DROPS.harvest.partyTime[clamp(party, 1, 4) - 1];
/** 그 등급에서의 고유·세트 레벨. 요구 레벨도 이 값을 쓴다. 만렙에서 자르지 않으면 과숙에서 자격(캐릭터 레벨 + 2)을 채울 수 없는 것이 생긴다 */
export const arenaQlvl = (qlvl: number, rank: 0 | 1 | 2): number => Math.min(LEVEL_CAP, qlvl + RANK_LEVEL[rank]);
/** 세트 조각의 qlvl(풋). 고유는 UniqueDef.qlvl이 이 값이다 */
export const setPieceQlvl = (baseLevel: number, band: number): number => baseLevel + (band - 1) * 5;
/** 고유·세트가 나올 자격. at.band는 지금 구간이고, 같은 전장인지는 부르는 쪽이 본다 */
export const arenaEligible = (def: { band: number; qlvl: number }, at: { band: number; areaLevel: number; heroLevel: number; rank: 0 | 1 | 2 }): boolean =>
  at.band >= def.band && arenaQlvl(def.qlvl, at.rank) <= Math.min(at.areaLevel, at.heroLevel + DROPS.item.heroAhead);
export const itemLevel = (areaLevel: number, heroLevel: number): number => Math.max(1, Math.min(areaLevel, heroLevel + DROPS.item.heroAhead));
/** 상자의 고유·세트 확률에 더한다 */
export const pityBonus = (misses: number, ownedAll: boolean): number =>
  clamp((misses - DROPS.pity.grace) * DROPS.pity.step, 0, DROPS.pity.max) * (ownedAll ? DROPS.pity.ownedMul : 1);
export const chestTier = (harvest: number): ChestTier => DROPS.chests.reduce((best, c) => (harvest >= c.from ? c : best), DROPS.chests[0]);
/** 이 웨이브의 처치 하나가 채우는 게이지. 전장 패턴이 적을 늘려도 상한은 1 */
export function harvestPerKill(wave: number): number {
  const start = Math.floor((wave - 1) / 10) * 10 + 1;
  let total = 0;
  for (let w = start; w < start + 10; w++) total += waveBudget(w);
  return DROPS.harvest.killsTotal / total;
}
export const dropGold = (areaLevel: number, units: number, band: number, goldFind: number): number =>
  Math.max(1, Math.round(goldUnit(areaLevel) * units * DROPS.goldBandMul[clamp(band, 1, 5) - 1] * (1 + Math.max(0, goldFind))));
/** LootHooks에는 등급이 없어 구간 레벨에서 되돌려 구한다. 구간 5의 81웨이브부터는 한 등급 높게 보이며 깊은 곳의 보상으로 둔다 */
export const rankFromArea = (areaLevel: number, baseLevel: number, band: number): 0 | 1 | 2 =>
  clamp(Math.floor((areaLevel - baseLevel - (band - 1) * 5) / (RANK_LEVEL[1] - RANK_LEVEL[0])), 0, 2) as 0 | 1 | 2;
