// 무기 성장과 허수아비 훈련: 전투·훈련의 무기 경험치, 다시 익기, 훈련 상한, 오프라인 규칙, 방치 보상 문구.
import type { EnemyDef } from '@/core/contracts';
import { WEAPON_LEVEL_DAMAGE, weaponXpToNext } from '@/data/baseline';
import { ripeWeapon } from '@/data/bases';

/** 키운 무기가 새로 주운 무기에 밀리지 않게 하는 규칙. 요구 경험치와 레벨 피해의 곡선은 baseline이 소유한다 */
export interface WeaponGrowthRules {
  /** 전투로 얻은 무기 경험치 배율. 든 무기의 베이스 qlvl이 below 미만인 첫 행. 훈련에는 곱하지 않는다 */ battleXp: readonly { below: number; mul: number }[];
  /** 다시 익기: 무기 레벨 every마다 ilvl을 gain만큼 높은 것으로 보고 숙성을 다시 계산한다. 상한은 캐릭터 레벨 + heroAhead(드랍 자격과 같다) */ ripen: { every: number; gain: number; heroAhead: number };
  roblox: string;
}
export const WEAPON_GROWTH: WeaponGrowthRules = {
  battleXp: [{ below: 20, mul: 0.6 }, { below: 40, mul: 0.8 }, { below: 999, mul: 0.7 }],
  ripen: { every: 5, gain: 3, heroAhead: 2 },
  roblox: '서버가 장착·무기 레벨·캐릭터 레벨이 바뀔 때 무기 피해를 한 번 다시 계산한다. 저장은 원래 ilvl과 무기 레벨뿐이다. 새 모션은 없다.',
};
export const battleXpMul = (qlvl: number): number => (WEAPON_GROWTH.battleXp.find((r) => qlvl < r.below) ?? WEAPON_GROWTH.battleXp[WEAPON_GROWTH.battleXp.length - 1]).mul;
/** 다시 익은 ilvl. 저장된 ItemInstance.ilvl은 그대로다(판매가·옵션 단계에 쓰지 않는다) */
export const ripenedIlvl = (ilvl: number, weaponLevel: number, heroLevel: number): number =>
  Math.max(ilvl, Math.min(heroLevel + WEAPON_GROWTH.ripen.heroAhead, ilvl + Math.floor(weaponLevel / WEAPON_GROWTH.ripen.every) * WEAPON_GROWTH.ripen.gain));
/** 저장된 무기 피해(ItemInstance.dmg)에 곱한다. 레벨 피해 × 다시 익기 */
export const weaponGrowthMul = (qlvl: number, ilvl: number, weaponLevel: number, heroLevel: number): number =>
  (1 + WEAPON_LEVEL_DAMAGE * (weaponLevel - 1)) * (ripeWeapon(qlvl, ripenedIlvl(ilvl, weaponLevel, heroLevel)) / ripeWeapon(qlvl, ilvl));

export interface TrainingRules {
  /** 초당 단위. 무기 경험치 한 단위 = 1 + qlvl × qlvlScale. 무기 레벨 요구량이 같은 식이라 qlvl과 상관없이 걸리는 시간이 같다 */ unitsPerSec: number; qlvlScale: number;
  /** 최대 레벨의 이 비율까지. 실험실 trainingCap이 덮어쓴다(0 = 훈련 없음, 1 = 끝까지) */ capShare: number;
  /** 게임을 꺼 둔 동안. minNoticeSec보다 짧으면 알리지 않는다 */ offline: { capHours: number; efficiency: number; minNoticeSec: number };
  /** 로비에 있는 동안(창을 열어 두거나 돌아다녀도). 전장에 있는 동안에는 멈춘다 */ online: { tickSec: number; efficiency: number; pausedInRun: boolean };
  /** 지금 든 무기가 훈련한다. 바꿔 들면 그때까지를 정산하고 새 무기가 이어받는다 */ target: 'activeWeapon';
  /** 직접 쳐도 경험치는 같다. 손맛과 궁극 시연을 위한 자리다 */ manualXpMul: number;
  roblox: string;
}
export const TRAINING: TrainingRules = {
  unitsPerSec: 0.1,
  qlvlScale: 0.12,
  capShare: 0.8,
  offline: { capHours: 8, efficiency: 0.5, minNoticeSec: 120 },
  online: { tickSec: 1, efficiency: 1, pausedInRun: true },
  target: 'activeWeapon',
  manualXpMul: 1,
  roblox: '훈련장 프롬프트는 시작과 멈춤만 보낸다. 서버가 시작 시각과 무기 uid를 저장하고 접속·종료·장착 때 한 번에 정산한다. 허수아비 앞 모션은 클라이언트가 무기 그래프 A·B를 되풀이한다.',
};

/** 시간당 무기 경험치 */
export const trainingPerHour = (qlvl: number, efficiency = 1): number => 3600 * TRAINING.unitsPerSec * (1 + qlvl * TRAINING.qlvlScale) * efficiency;
/** 훈련으로 닿는 최대 레벨. 0이면 훈련 불가 */
export const trainingCapLevel = (maxLevel: number, share: number = TRAINING.capShare): number => (share <= 0 ? 0 : Math.max(1, Math.floor(maxLevel * Math.min(1, share) + 1e-6)));
/** 꺼 둔 초를 인정하는 초로. 시계가 뒤로 갔으면 0 */
export const offlineSeconds = (elapsedSec: number): number => Math.max(0, Math.min(elapsedSec, TRAINING.offline.capHours * 3600));
/** 레벨 1에서 그 레벨까지 필요한 경험치 */
export function weaponXpTotal(level: number, qlvl: number): number {
  let sum = 0;
  for (let l = 1; l < level; l++) sum += weaponXpToNext(l, qlvl);
  return sum;
}

/** 전투 처치의 무기 경험치 단위. 시뮬레이션이 weaponXp를 정할 때의 기준값 */
export const WEAPON_XP_UNITS: Record<EnemyDef['role'], number> = { normal: 1.2, ranged: 1.4, elite: 6, special: 8, prism: 0.6, boss: 60, minion: 0.2 };
/** 처치 하나의 전투 무기 경험치. 정예 속성이 붙은 적은 role을 'elite'로 넘긴다. qlvl은 든 무기의 베이스, life는 drops.ts의 lifeWeight. weaponXp 능력치·참여 몫은 따로 곱한다 */
export const weaponKillXp = (enemyLevel: number, role: EnemyDef['role'], qlvl: number, life = 1): number => WEAPON_XP_UNITS[role] * (1 + enemyLevel * TRAINING.qlvlScale) * battleXpMul(qlvl) * life;

/** 자리표시자: {weapon} {xp} {levels} {level} {cap} {max} */
export const TRAINING_TEXT: Record<'title' | 'start' | 'stop' | 'perHour' | 'levelUp' | 'capped' | 'full' | 'noWeapon' | 'hint' | 'offlineHint' | 'runPaused' | 'swapped' | 'labOff' | 'resume' | 'ripened', string> = {
  title: '허수아비 훈련장',
  start: '{weapon}의 훈련을 시작했습니다.',
  stop: '훈련을 멈췄습니다.',
  perHour: '시간당 경험치 {xp}',
  levelUp: '훈련: {weapon} 레벨 {level}',
  capped: '훈련은 여기까지입니다. {cap}레벨부터는 전장에서만 자랍니다.',
  full: '이 무기는 이미 다 자랐습니다.',
  noWeapon: '든 무기가 없습니다.',
  hint: '허수아비는 최대 레벨 {max}의 {cap}레벨까지 키웁니다. 나머지와 궁극은 전장에서 엽니다.',
  offlineHint: '게임을 꺼도 8시간까지 절반 속도로 자랍니다.',
  runPaused: '전장에 있는 동안 훈련은 쉽니다.',
  swapped: '이제 {weapon} 차례입니다.',
  labOff: '실험실에서 훈련이 꺼져 있습니다.',
  resume: '훈련을 이어 갑니다.',
  ripened: '{weapon}이(가) 한 번 더 익었습니다.',
};

/** 돌아왔을 때의 문구. 오른 레벨 수로 위에서부터 고른다. 모든 줄이 {time}을 담는다(얼마나 비웠는지가 보고의 머리다). 자리표시자: {time} {weapon} {levels} {xp} */
export const IDLE_REPORT: { minLevels: number; lines: string[] }[] = [
  { minLevels: 5, lines: ['{time} 사이 허수아비 하나가 은퇴를 선언했습니다. {weapon} +{levels}레벨.', '{time} 사이 {weapon} +{levels}레벨. 지푸라기가 마당을 덮었습니다.', '{time} 동안 쉬지 않았습니다. 허수아비가요. {weapon} +{levels}레벨.'] },
  { minLevels: 2, lines: ['{time} 동안 {weapon} +{levels}레벨.', '{time} 동안 허수아비가 {levels}레벨만큼 얇아졌습니다. {weapon} +{levels}레벨.', '{time} 지나 호미 교관이 고개를 끄덕입니다. {weapon} +{levels}레벨.'] },
  { minLevels: 1, lines: ['{time} 동안 {weapon} +1레벨.', '{time} 사이 {weapon} +1레벨. 허수아비는 할 말이 많은 얼굴입니다.'] },
  { minLevels: 0, lines: ['{time} 동안 무기 경험치 +{xp}.', '허수아비가 {time}을 버텼습니다. 무기 경험치 +{xp}.'] },
];
