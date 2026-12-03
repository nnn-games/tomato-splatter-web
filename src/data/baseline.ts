// 모든 수치의 기준 곡선. 데이터는 이 곡선에 맞춰 값을 고르고, 시뮬레이션은 이 함수를 쓴다.
import { clamp } from '@/core/util';

export const LEVEL_CAP = 60;
export const POINTS_PER_LEVEL = 5;
export const RANK_LEVEL = [0, 20, 40] as const;
export const RANK_NAME = ['풋', '완숙', '과숙'] as const;
/** 웨이브당 구간 레벨 증가 */
export const LEVEL_PER_WAVE = 0.5;

/** 그 레벨의 평범한 무기 한 타(능력치·옵션 포함, 카드 제외) */
export const expectedHit = (level: number): number => 6 * 1.075 ** (level - 1) * (1 + 0.05 * (level - 1));
/** 무기 베이스만의 평균 피해 기준(옵션이 나머지를 채운다) */
export const baseWeaponAvg = (qlvl: number): number => 5.2 * 1.066 ** (qlvl - 1);
/** 일반 적 생명력. 같은 레벨 무기로 두세 타 */
export const enemyLife = (level: number): number => 2.4 * expectedHit(level);
/** 일반 적 한 타. 같은 레벨 영웅이 열 번 안팎을 버틴다. 레벨 30부터 오름을 늦춘다: 영웅 생명력은 레벨에 곧게 오르므로 같은 속도면 후반이 한두 방이 된다(docs/13-balance.md) */
export const enemyHit = (level: number): number => 6 * 1.062 ** (Math.min(level, 30) - 1) * 1.042 ** Math.max(0, level - 30);
/** 깊이에 따른 추가 배율(레벨과 별개로 무한히 오른다) */
export const depthLife = (wave: number): number => 1.035 ** Math.max(0, wave - 1) * (wave > 40 ? 1.03 ** (wave - 40) : 1);
export const depthHit = (wave: number): number => 1.018 ** Math.max(0, wave - 1);
export const areaLevel = (baseLevel: number, rank: number, wave: number): number => Math.floor(baseLevel + RANK_LEVEL[rank] + (wave - 1) * LEVEL_PER_WAVE);
/** 프로젝트의 웨이브 적 수 식 */
export const waveBudget = (wave: number): number => Math.min(34, 4 + wave + Math.floor(wave / 3));
export const bandOf = (wave: number): 1 | 2 | 3 | 4 | 5 => clamp(Math.ceil(wave / 10), 1, 5) as 1 | 2 | 3 | 4 | 5;

/** 다음 레벨까지 필요한 경험치. 레벨 25까지는 덜어(1시간 레벨 20), 그 뒤는 조금 더해(4시간 34, 만렙 15~20시간) 시간표를 맞춘다(docs/13-balance.md) */
export const xpToNext = (level: number): number =>
  Math.round(60 * level ** 1.75 * 1.028 ** (level - 1) * (level <= 25 ? 0.45 + (0.55 * (level - 1)) / 24 : 1 + 0.015 * (level - 25)));
export const enemyXp = (level: number): number => 2.2 * level ** 1.22;
/** 레벨 차에 따른 경험치 비율: 너무 낮거나 높은 적은 적게 준다 */
export const xpScale = (heroLevel: number, enemyLevel: number): number => {
  const gap = enemyLevel - heroLevel;
  if (gap >= 0) return clamp(1 - Math.max(0, gap - 4) * 0.12, 0.05, 1);
  return clamp(1 + (gap + 5) * 0.12, 0.05, 1);
};

/** 무기 레벨 */
export const WEAPON_MAX_LEVEL = { normal: 10, magic: 15, rare: 20, unique: 25, set: 20, runeword: 25 } as const;
export const WEAPON_LEVEL_DAMAGE = 0.012;
/** 레벨 13.5까지 가파르고 그 뒤는 한 레벨에 10씩만 더한다. 9까지 ×1.15, 10부터 ×1.1(9 → 10도 오른다).
 *  매직(10~14)은 일반보다 충분히 길게, 고유·룬워드(20~24)는 희귀보다 덜 길게: 그 무기를 들고 싸운 시간으로
 *  일반 10 · 매직 15 · 희귀 20 · 고유 25가 약 20~30 · 50 · 80 · 105분(docs/13-balance.md 2회차) */
export const weaponXpToNext = (level: number, qlvl: number): number =>
  Math.round((22 + 6.8 * Math.min(level, 13.5) ** 1.5 + 10 * Math.max(0, level - 13.5)) * (level < 10 ? 1.15 : 1.1) * (1 + qlvl * 0.12));

export const heroLife = (level: number): number => 70 + 11 * (level - 1);
export const heroMana = (level: number): number => 60 + 1.5 * (level - 1);
/** 방어도 감쇠 상수. armor / (armor + K) */
export const armorK = (level: number): number => 60 + 26 * level;
export const RESIST_CAP = 0.75;
export const ARMOR_CAP = 0.75;

/** 능력치 1점의 효과 */
export const ATTRIBUTE = {
  strength: { physDmg: 0.004, armor: 1 },
  dexterity: { attackSpeed: 0.0015, critChance: 0.0008, evasion: 0.0005 },
  vitality: { life: 4, lifeRegen: 0.02 },
  spirit: { mana: 1, skillDmg: 0.004, ultimateDmg: 0.004, resAll: 0.0005 },
} as const;
