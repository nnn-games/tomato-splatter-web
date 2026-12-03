// 업적(옥수의 품삯) 40개와 그것을 세는 누적 수의 이름. 보상은 옥수에게 말을 걸어 받는다.

/** 누적 수. save.achievements['n.' + 이름]에 저장한다. 최댓값형은 max로 표시 */
export const COUNTERS = {
  kills: '처치한 토마토', eliteKills: '처치한 정예', bossKills: '처치한 보스', goldenKills: '잡은 황금 토마토', prismSteps: '알록달록이에게서 받은 보상',
  shatters: '깨뜨린 빙결', perfectEvades: '완벽 구르기', blocks: '방패로 막음', ultimates: '쓴 궁극',
  cards: '고른 카드', resonance6: '6장 공명', fusions: '고른 융합 카드',
  runs: '시작한 판', withdraws: '귀환한 판', chests: '연 수확 상자', granaries: '연 곳간 상자', heroRevives: '동료를 일으킴', partyRuns: '동료와 함께 시작한 판',
  itemsSold: '판 장비', punches: '뚫은 소켓', runeCombines: '합친 룬', gemCombines: '합친 보석', runewordsMade: '만든 룬워드', trainingLevels: '훈련으로 오른 무기 레벨', weaponsMaxed: '끝까지 키운 무기', weaponTypesMaxed: '끝까지 키운 무기 유형의 수',
} as const;
export type CounterId = keyof typeof COUNTERS;

export type AchievementCond =
  | { c: 'counter'; id: CounterId }
  /** 캐릭터 레벨 */ | { c: 'level' }
  /** 아무 전장에서 닿은 가장 깊은 웨이브(rank가 있으면 그 등급 이상에서) */ | { c: 'wave'; rank?: 0 | 1 | 2 }
  /** 10웨이브 보스를 잡은 전장 수(rank 이상에서) */ | { c: 'arenas'; rank: 0 | 1 | 2 }
  /** 도감 수. enemies는 rosterCount가 센다(소환물·보스 제외) */ | { c: 'codex'; kind: 'enemies' | 'cards' | 'uniques' | 'sets' | 'runewords' | 'ultimates' };
export interface AchievementReward { gold?: number; seeds?: number; runes?: Record<string, number> }
export interface AchievementDef { id: string; group: '전투' | '깊이' | '카드' | '무기' | '수집' | '살림'; name: string; desc: string; cond: AchievementCond; goal: number; reward: AchievementReward }

/** 저장: 받은 업적은 save.achievements['got.' + id] = 1. 조건을 채웠는지는 매번 계산한다 */
export const ACHIEVEMENTS: AchievementDef[] = [
  // 전투
  { id: 'A_KILL_1', group: '전투', name: '첫 즙', desc: '토마토 {goal}마리를 터뜨립니다.', cond: { c: 'counter', id: 'kills' }, goal: 50, reward: { gold: 60 } },
  { id: 'A_KILL_2', group: '전투', name: '한 수레', desc: '토마토 {goal}마리를 터뜨립니다.', cond: { c: 'counter', id: 'kills' }, goal: 1000, reward: { gold: 600, seeds: 1 } },
  { id: 'A_KILL_3', group: '전투', name: '케첩 공장', desc: '토마토 {goal}마리를 터뜨립니다.', cond: { c: 'counter', id: 'kills' }, goal: 20000, reward: { gold: 20000, seeds: 1, runes: { R15: 1 } } },
  { id: 'A_ELITE_1', group: '전투', name: '빛나는 놈부터', desc: '정예 {goal}마리를 잡습니다.', cond: { c: 'counter', id: 'eliteKills' }, goal: 25, reward: { gold: 400, runes: { R04: 1 } } },
  { id: 'A_ELITE_2', group: '전투', name: '옥에 티 고르기', desc: '정예 {goal}마리를 잡습니다.', cond: { c: 'counter', id: 'eliteKills' }, goal: 400, reward: { gold: 9000, runes: { R13: 1 } } },
  { id: 'A_BOSS_1', group: '전투', name: '큰 놈 길들이기', desc: '보스 {goal}마리를 잡습니다.', cond: { c: 'counter', id: 'bossKills' }, goal: 1, reward: { gold: 150, runes: { R03: 1 } } },
  { id: 'A_BOSS_2', group: '전투', name: '왕좌가 남아나질 않네', desc: '보스 {goal}마리를 잡습니다.', cond: { c: 'counter', id: 'bossKills' }, goal: 60, reward: { gold: 12000, seeds: 1, runes: { R14: 1 } } },
  { id: 'A_GOLDEN', group: '전투', name: '달리기는 내가 더', desc: '황금 토마토 {goal}마리를 놓치지 않고 잡습니다.', cond: { c: 'counter', id: 'goldenKills' }, goal: 10, reward: { gold: 3000 } },
  { id: 'A_PRISM', group: '전투', name: '일곱 빛 두드리기', desc: '알록달록이에게서 보상을 {goal}번 받습니다.', cond: { c: 'counter', id: 'prismSteps' }, goal: 40, reward: { gold: 2500, runes: { R09: 1 } } },
  { id: 'A_EVADE_1', group: '전투', name: '머리카락 한 올', desc: '완벽 구르기를 {goal}번 해냅니다.', cond: { c: 'counter', id: 'perfectEvades' }, goal: 20, reward: { gold: 300 } },
  { id: 'A_EVADE_2', group: '전투', name: '바람도 못 잡는', desc: '완벽 구르기를 {goal}번 해냅니다.', cond: { c: 'counter', id: 'perfectEvades' }, goal: 500, reward: { gold: 8000, seeds: 1 } },
  { id: 'A_BLOCK', group: '전투', name: '솥뚜껑 정신', desc: '방패로 공격을 {goal}번 막습니다.', cond: { c: 'counter', id: 'blocks' }, goal: 300, reward: { gold: 2000, runes: { R07: 1 } } },
  { id: 'A_SHATTER', group: '전투', name: '얼려 먹는 과일', desc: '얼어붙은 적을 {goal}번 깨뜨립니다.', cond: { c: 'counter', id: 'shatters' }, goal: 200, reward: { gold: 2500, runes: { R08: 1 } } },
  // 깊이
  { id: 'A_WAVE_10', group: '깊이', name: '첫 고랑 끝', desc: '아무 전장에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave' }, goal: 10, reward: { gold: 150 } },
  { id: 'A_WAVE_20', group: '깊이', name: '무릎까지 과즙', desc: '아무 전장에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave' }, goal: 20, reward: { gold: 800, seeds: 1 } },
  { id: 'A_WAVE_30', group: '깊이', name: '허리까지 과즙', desc: '아무 전장에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave' }, goal: 30, reward: { gold: 2500, runes: { R10: 1 } } },
  { id: 'A_WAVE_40', group: '깊이', name: '턱까지 과즙', desc: '아무 전장에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave' }, goal: 40, reward: { gold: 6000, seeds: 1, runes: { R12: 1 } } },
  { id: 'A_WAVE_50', group: '깊이', name: '과즙 바다 건너', desc: '아무 전장에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave' }, goal: 50, reward: { gold: 15000, seeds: 1, runes: { R16: 1 } } },
  { id: 'A_RIPE_20', group: '깊이', name: '완숙의 맛', desc: '완숙 등급 이상에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave', rank: 1 }, goal: 20, reward: { gold: 5000, runes: { R11: 1 } } },
  { id: 'A_OVER_30', group: '깊이', name: '과숙을 씹는 법', desc: '과숙 등급에서 {goal}웨이브에 닿습니다.', cond: { c: 'wave', rank: 2 }, goal: 30, reward: { gold: 30000, seeds: 1, runes: { R18: 1 } } },
  { id: 'A_ARENA_5', group: '깊이', name: '다섯 마을 품앗이', desc: '서로 다른 전장 {goal}곳에서 10웨이브 보스를 잡습니다.', cond: { c: 'arenas', rank: 0 }, goal: 5, reward: { gold: 1200, seeds: 1 } },
  { id: 'A_ARENA_15', group: '깊이', name: '온 나라 수확철', desc: '전장 {goal}곳 모두에서 10웨이브 보스를 잡습니다.', cond: { c: 'arenas', rank: 0 }, goal: 15, reward: { gold: 8000, seeds: 1, runes: { R13: 1 } } },
  { id: 'A_ARENA_OVER', group: '깊이', name: '무르익은 지도', desc: '과숙 등급의 전장 {goal}곳에서 10웨이브 보스를 잡습니다.', cond: { c: 'arenas', rank: 2 }, goal: 15, reward: { gold: 60000, runes: { R20: 1 } } },
  // 카드
  { id: 'A_CARD_1', group: '카드', name: '고르는 재미', desc: '카드를 {goal}장 고릅니다.', cond: { c: 'counter', id: 'cards' }, goal: 30, reward: { gold: 300 } },
  { id: 'A_CARD_ALL', group: '카드', name: '손패 농사', desc: '서로 다른 카드 {goal}종을 골라 봅니다.', cond: { c: 'codex', kind: 'cards' }, goal: 60, reward: { gold: 6000, runes: { R12: 1 } } },
  { id: 'A_RESONANCE', group: '카드', name: '한 우물', desc: '한 계열 6장 공명을 {goal}번 엽니다.', cond: { c: 'counter', id: 'resonance6' }, goal: 10, reward: { gold: 4000, seeds: 1 } },
  { id: 'A_FUSION', group: '카드', name: '접붙이기', desc: '융합 카드를 {goal}번 고릅니다.', cond: { c: 'counter', id: 'fusions' }, goal: 5, reward: { gold: 3000, runes: { R10: 1 } } },
  // 무기
  { id: 'A_MAX_1', group: '무기', name: '다 자란 첫 무기', desc: '무기 {goal}자루를 최대 레벨까지 키웁니다.', cond: { c: 'counter', id: 'weaponsMaxed' }, goal: 1, reward: { gold: 400, runes: { R05: 1 } } },
  { id: 'A_MAX_2', group: '무기', name: '무기 농장주', desc: '무기 {goal}자루를 최대 레벨까지 키웁니다.', cond: { c: 'counter', id: 'weaponsMaxed' }, goal: 12, reward: { gold: 10000, seeds: 1, runes: { R14: 1 } } },
  { id: 'A_MAX_TYPES', group: '무기', name: '여섯 손맛', desc: '여섯 유형의 무기를 하나씩 최대 레벨까지 키웁니다.', cond: { c: 'counter', id: 'weaponTypesMaxed' }, goal: 6, reward: { gold: 9000, runes: { R13: 1 } } },
  { id: 'A_ULT', group: '무기', name: '아끼면 시든다', desc: '궁극을 {goal}번 씁니다.', cond: { c: 'counter', id: 'ultimates' }, goal: 150, reward: { gold: 3000 } },
  { id: 'A_RW_1', group: '무기', name: '첫 문장', desc: '룬워드를 {goal}번 만듭니다.', cond: { c: 'counter', id: 'runewordsMade' }, goal: 1, reward: { gold: 500, seeds: 1 } },
  { id: 'A_RW_ALL', group: '무기', name: '돌에 새긴 책', desc: '서로 다른 룬워드 {goal}종을 만듭니다.', cond: { c: 'codex', kind: 'runewords' }, goal: 12, reward: { gold: 25000, runes: { R19: 1 } } },
  { id: 'A_TRAIN', group: '무기', name: '짚단 값', desc: '훈련으로 무기 레벨을 모두 {goal} 올립니다.', cond: { c: 'counter', id: 'trainingLevels' }, goal: 30, reward: { gold: 1500 } },
  // 수집
  { id: 'A_UNIQUE_1', group: '수집', name: '거기서만 나는 것', desc: '전장 고유 무기 {goal}종을 얻습니다.', cond: { c: 'codex', kind: 'uniques' }, goal: 1, reward: { gold: 500 } },
  { id: 'A_UNIQUE_ALL', group: '수집', name: '서른 자루의 이름', desc: '전장 고유 무기 {goal}종을 모두 얻습니다.', cond: { c: 'codex', kind: 'uniques' }, goal: 30, reward: { gold: 80000, runes: { R21: 1 } } },
  { id: 'A_SET', group: '수집', name: '짝 맞추기', desc: '전장 세트 조각 {goal}종을 얻습니다.', cond: { c: 'codex', kind: 'sets' }, goal: 20, reward: { gold: 9000, runes: { R15: 1 } } },
  { id: 'A_ENEMIES', group: '수집', name: '토마토 족보', desc: '소환물과 보스를 뺀 서로 다른 토마토 {goal}종을 도감에 올립니다. 알록달록이는 첫 보상을 받으면 오릅니다.', cond: { c: 'codex', kind: 'enemies' }, goal: 26, reward: { gold: 5000, seeds: 1 } },
  // 살림
  { id: 'A_GRANARY', group: '살림', name: '곳간에서 인심', desc: '터질 듯한 곳간을 {goal}번 엽니다.', cond: { c: 'counter', id: 'granaries' }, goal: 10, reward: { gold: 4000, seeds: 1 } },
  { id: 'A_RAISE', group: '살림', name: '품앗이', desc: '쓰러진 동료를 {goal}번 일으킵니다.', cond: { c: 'counter', id: 'heroRevives' }, goal: 15, reward: { gold: 1500, seeds: 1 } },
];

/** 토마토 족보가 세는 수. 처치 수가 1 이상인 것 가운데 소환물(M_)과 보스(B_)를 뺀다. R_Prism은 죽지 않으므로 한 번의 등장에서 첫 눈금 보상에 닿을 때 1을 더한다 */
export const rosterCount = (enemies: Readonly<Record<string, number>>): number => Object.entries(enemies).filter(([id, n]) => n > 0 && !id.startsWith('M_') && !id.startsWith('B_')).length;

export const ACHIEVEMENT_ROBLOX = '누적 수 26개와 받은 업적 40개를 짧은 번호 열쇠로 저장한다(JSON 약 0.6KB). 서버가 확정 사건에서만 세고 보상은 요청 하나로 준다. 전리품 확률이나 피해를 올리는 보상은 두지 않는다.';
