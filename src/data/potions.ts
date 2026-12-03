// 물약 13종. 회복량은 최대치 비율이라 레벨이 올라도 낮은 물약이 쓸모를 잃지 않는다.
import type { PotionDef } from '@/core/contracts';

export const POTIONS: PotionDef[] = [
  { id: 'P_LIFE_1', name: '풋 과즙병', kind: 'life', tier: 1, qlvl: 1, price: 12, pct: 0.26, over: 4, weight: 100 },
  { id: 'P_LIFE_2', name: '맑은 과즙병', kind: 'life', tier: 2, qlvl: 12, price: 45, pct: 0.32, over: 3.5, weight: 90 },
  { id: 'P_LIFE_3', name: '진한 과즙병', kind: 'life', tier: 3, qlvl: 24, price: 130, pct: 0.38, over: 3, weight: 80 },
  { id: 'P_LIFE_4', name: '졸인 과즙병', kind: 'life', tier: 4, qlvl: 38, price: 320, pct: 0.44, over: 2.5, weight: 70 },
  { id: 'P_LIFE_5', name: '왕의 과즙병', kind: 'life', tier: 5, qlvl: 50, price: 700, pct: 0.5, over: 2, weight: 60 },
  { id: 'P_MANA_1', name: '풋잎 우린 물', kind: 'mana', tier: 1, qlvl: 1, price: 10, pct: 0.3, over: 4, weight: 70 },
  { id: 'P_MANA_2', name: '이슬 모은 물', kind: 'mana', tier: 2, qlvl: 12, price: 38, pct: 0.36, over: 3.5, weight: 62 },
  { id: 'P_MANA_3', name: '박하 우린 물', kind: 'mana', tier: 3, qlvl: 24, price: 110, pct: 0.42, over: 3, weight: 55 },
  { id: 'P_MANA_4', name: '달빛 우린 물', kind: 'mana', tier: 4, qlvl: 38, price: 270, pct: 0.48, over: 2.5, weight: 48 },
  { id: 'P_MANA_5', name: '별 우린 물', kind: 'mana', tier: 5, qlvl: 50, price: 600, pct: 0.55, over: 2, weight: 42 },
  { id: 'P_REJUV_1', name: '수확 첫 잔', kind: 'rejuv', tier: 1, qlvl: 8, price: 90, pct: 0.22, over: 0, weight: 14 },
  { id: 'P_REJUV_2', name: '잔치 술잔', kind: 'rejuv', tier: 2, qlvl: 26, price: 380, pct: 0.32, over: 0, weight: 10 },
  { id: 'P_REJUV_3', name: '풍년 축배', kind: 'rejuv', tier: 3, qlvl: 46, price: 1100, pct: 0.45, over: 0, weight: 7 },
];
