// 보석 6계열 × 5등급과 합성 규칙. 무기·방어구(투구와 갑옷)·방패에서 다르게 작동한다. 설계는 docs/05-runes.md.
import type { GemDef, Modifier, StatId } from '@/core/contracts';

/** 같은 보석 이만큼으로 다음 등급 하나 */
export const GEM_COMBINE_COUNT = 3;
/** 합성 비용(골드). grade는 재료 보석의 등급 1~4. 5등급은 합성할 수 없다 */
export const gemCombineCost = (grade: number): number => [0, 40, 160, 640, 2400][grade] ?? 0;

/** 등급은 크기로 부른다 */
const SIZE = ['좁쌀', '콩알', '앵두', '자두', '주먹'] as const;
const QLVL = [1, 12, 25, 38, 50] as const;
const WEIGHT = [100, 60, 34, 17, 8] as const;

type Five = readonly [number, number, number, number, number];
type Spec = readonly [stat: StatId, kind: Modifier['kind'], values: Five];
interface Family { id: string; name: string; weapon: readonly Spec[]; armor: readonly Spec[]; shield: readonly Spec[] }

const FAMILIES: readonly Family[] = [
  {
    id: 'ruby', name: '루비',
    weapon: [['addFire', 'flat', [1, 2, 4, 7, 12]], ['heavyDmg', 'inc', [0.03, 0.05, 0.07, 0.1, 0.13]]],
    armor: [['potionPower', 'inc', [0.04, 0.06, 0.09, 0.12, 0.16]], ['resFire', 'flat', [0.02, 0.03, 0.04, 0.05, 0.06]]],
    shield: [['thorns', 'flat', [2, 5, 13, 30, 65]], ['resFire', 'flat', [0.03, 0.05, 0.07, 0.09, 0.12]]],
  },
  {
    id: 'sapphire', name: '사파이어',
    weapon: [['addCold', 'flat', [1, 2, 4, 7, 11]], ['statusChance', 'inc', [0.02, 0.04, 0.06, 0.08, 0.11]]],
    armor: [['evadeCooldown', 'inc', [-0.02, -0.03, -0.04, -0.05, -0.06]], ['resCold', 'flat', [0.02, 0.03, 0.04, 0.05, 0.06]]],
    shield: [['block', 'flat', [0.005, 0.01, 0.015, 0.02, 0.025]], ['resCold', 'flat', [0.03, 0.05, 0.07, 0.09, 0.12]]],
  },
  {
    id: 'topaz', name: '토파즈',
    weapon: [['addLight', 'flat', [1, 3, 5, 9, 15]], ['attackSpeed', 'inc', [0.01, 0.02, 0.03, 0.04, 0.05]]],
    armor: [['moveSpeed', 'inc', [0.01, 0.015, 0.02, 0.025, 0.03]], ['resLight', 'flat', [0.02, 0.03, 0.04, 0.05, 0.06]]],
    shield: [['manaRegen', 'flat', [0.1, 0.2, 0.3, 0.4, 0.5]], ['resLight', 'flat', [0.03, 0.05, 0.07, 0.09, 0.12]]],
  },
  {
    id: 'emerald', name: '에메랄드',
    weapon: [['addPoison', 'flat', [1, 2, 4, 8, 13]], ['summonDmg', 'inc', [0.04, 0.07, 0.1, 0.14, 0.18]]],
    armor: [['healPower', 'inc', [0.02, 0.04, 0.06, 0.08, 0.1]], ['resPoison', 'flat', [0.02, 0.03, 0.04, 0.05, 0.06]]],
    shield: [['lifeRegen', 'flat', [0.2, 0.4, 0.7, 1.1, 1.6]], ['resPoison', 'flat', [0.03, 0.05, 0.07, 0.09, 0.12]]],
  },
  {
    id: 'garnet', name: '과즙석',
    weapon: [['physDmg', 'inc', [0.04, 0.06, 0.09, 0.13, 0.17]], ['statusDmg', 'inc', [0.03, 0.05, 0.07, 0.1, 0.13]]],
    armor: [['lifeOnKill', 'flat', [1, 2, 3, 4, 5]], ['life', 'flat', [2, 5, 9, 14, 20]]],
    shield: [['lifePct', 'inc', [0.01, 0.015, 0.02, 0.03, 0.04]], ['stunPower', 'inc', [0.02, 0.03, 0.05, 0.07, 0.09]]],
  },
  {
    id: 'moon', name: '달빛석',
    weapon: [['skillDmg', 'inc', [0.04, 0.07, 0.1, 0.14, 0.18]], ['ultimateDmg', 'inc', [0.04, 0.07, 0.1, 0.14, 0.18]]],
    armor: [['manaPct', 'inc', [0.01, 0.02, 0.03, 0.04, 0.05]], ['cardLuck', 'inc', [0.01, 0.02, 0.03, 0.04, 0.05]]],
    shield: [['resAll', 'flat', [0.01, 0.02, 0.03, 0.04, 0.05]], ['shieldPower', 'inc', [0.02, 0.04, 0.06, 0.08, 0.1]]],
  },
];

const at = (specs: readonly Spec[], i: number): Modifier[] => specs.map(([stat, kind, values]) => ({ stat, kind, value: values[i] }));

export const GEMS: GemDef[] = FAMILIES.flatMap((f) => SIZE.map((size, i): GemDef => ({
  id: `GEM_${f.id}_${i + 1}`, family: f.id, grade: (i + 1) as GemDef['grade'], name: `${size} ${f.name}`, qlvl: QLVL[i], weight: WEIGHT[i], reqLevel: Math.max(1, QLVL[i] - 2),
  weapon: at(f.weapon, i), armor: at(f.armor, i), shield: at(f.shield, i),
})));
