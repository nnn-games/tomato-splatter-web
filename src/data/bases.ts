// 장비 베이스 198종(무기 90, 방어구 90, 장신구 18)의 이름·기본 수치·암시 옵션.
import type { ItemBase, ItemSlot, ModKind, RollMod, StatId, WeaponClass } from '@/core/contracts';
import { armorK, baseWeaponAvg } from '@/data/baseline';

type Range = readonly [number, number];
type ByGrade<T> = readonly [T, T, T];

/** 계통 1~5 × 급 1~3 의 아이템 레벨 */
export const BASE_QLVL: ByGrade<readonly number[]> = [
  [1, 5, 9, 13, 17],
  [21, 25, 29, 33, 37],
  [41, 45, 49, 53, 57],
];
export const JEWELRY_QLVL: ByGrade<readonly number[]> = [
  [1, 7, 14],
  [21, 27, 34],
  [41, 47, 54],
];
const SHAPE = ['a', 'b', 'c', 'd', 'e'] as const;
/** 앞 계통일수록 자주 떨어진다 */
const LINE_WEIGHT = [100, 92, 84, 70, 54] as const;

/**
 * 숙성: 같은 베이스도 아이템 레벨이 높으면 기본 피해·방어가 오른다. 앞 계통의 성격을 만렙까지 쓸 수 있게 하되
 * 높은 베이스를 앞지르지 못하도록 85%만 따라가고 20레벨에서 멈춘다.
 */
export const RIPEN = { rate: 0.85, maxLevels: 20 } as const;
const ripeLevel = (qlvl: number, ilvl: number): number => qlvl + Math.max(0, Math.min(RIPEN.maxLevels, ilvl - qlvl)) * RIPEN.rate;
export const ripeWeapon = (qlvl: number, ilvl: number): number => baseWeaponAvg(ripeLevel(qlvl, ilvl)) / baseWeaponAvg(qlvl);
export const ripeArmor = (qlvl: number, ilvl: number): number => armorK(ripeLevel(qlvl, ilvl)) / armorK(qlvl);

const roll = (stat: StatId, kind: ModKind, [min, max]: Range, step?: number): RollMod => ({ stat, kind, min, max, ...(step === undefined ? {} : { step }) });
/** 주운 물건은 능력치만 맞으면 바로 낀다(드랍 자격이 캐릭터 레벨 + 2라서 2를 뺀다) */
const reqLevelOf = (qlvl: number): number => Math.max(1, qlvl - 2);
/** 요구 능력치: 레벨당 5점 가운데 주 능력치에 쓰는 몫. 5 미만은 없는 것으로 본다 */
const need = (perLevel: number, reqLevel: number): number | undefined => {
  const value = Math.round(perLevel * (reqLevel - 1));
  return value >= 5 ? value : undefined;
};
const reqs = (str: number, dex: number, reqLevel: number): Pick<ItemBase, 'reqStr' | 'reqDex'> => {
  const s = need(str, reqLevel);
  const d = need(dex, reqLevel);
  return { ...(s === undefined ? {} : { reqStr: s }), ...(d === undefined ? {} : { reqDex: d }) };
};

/* ── 무기 ── */

interface WeaponLine { names: ByGrade<string>; imp: { stat: StatId; kind: ModKind; step?: number; at: ByGrade<Range> } | 'element' }
interface WeaponFamily {
  cls: WeaponClass; shape: string; /** baseWeaponAvg 배수. 전투의 ACTIONS.damage.assumedBaseMul과 같아야 한다 */ mul: number; /** 최소·최대 피해가 평균에서 벌어지는 폭 */ spread: number;
  reqStr: number; reqDex: number; sockets: ByGrade<readonly number[]>; /** 원소 계통의 추가 피해 */ element: ByGrade<Range>; lines: readonly [WeaponLine, WeaponLine, WeaponLine, WeaponLine, WeaponLine];
}
/** 계통별 기본 피해 배수·요구치 배수·재질. 1 텃밭(가벼움) 2 성벽(무거움) 3 가시(치명·상태) 4 원소 5 수확왕(처치·대물) */
const WEAPON_LINE = [
  { mul: 0.97, str: 0.9, dex: 0.95, palette: ['iron', 'steel', 'verdant'] },
  { mul: 1.07, str: 1.15, dex: 0.85, palette: ['bronze', 'steel', 'obsidian'] },
  { mul: 0.98, str: 0.85, dex: 1.2, palette: ['bone', 'verdant', 'obsidian'] },
  { mul: 0.93, str: 0.9, dex: 0.9, palette: ['ember', 'frost', 'storm'] },
  { mul: 1.0, str: 1.0, dex: 1.0, palette: ['royal', 'gold', 'crystal'] },
] as const;
const ELEMENT_BY_GRADE: ByGrade<StatId> = ['addFire', 'addCold', 'addLight'];
const SOCKETS_1H: WeaponFamily['sockets'] = [[3, 2, 2, 2, 3], [4, 3, 3, 3, 4], [4, 4, 4, 4, 4]];
const SOCKETS_2H: WeaponFamily['sockets'] = [[4, 3, 3, 3, 4], [5, 4, 4, 4, 5], [5, 5, 5, 5, 5]];

const WEAPONS: readonly WeaponFamily[] = [
  {
    cls: 'sword1h', shape: 'sword', mul: 0.96, spread: 0.2, reqStr: 0.7, reqDex: 1.1, sockets: SOCKETS_1H, element: [[1, 2], [4, 6], [13, 18]],
    lines: [
      { names: ['이랑검', '단비검', '새벽이랑'], imp: { stat: 'attackSpeed', kind: 'inc', at: [[0.03, 0.05], [0.05, 0.07], [0.07, 0.09]] } },
      { names: ['문지기검', '성벽검', '폐성의 검'], imp: { stat: 'basicDmg', kind: 'inc', at: [[0.06, 0.1], [0.1, 0.15], [0.15, 0.2]] } },
      { names: ['가시날', '덩굴칼날', '검은 가시'], imp: { stat: 'critDamage', kind: 'flat', at: [[0.1, 0.15], [0.15, 0.22], [0.22, 0.3]] } },
      { names: ['잿불검', '서릿날', '벼락줄기'], imp: 'element' },
      { names: ['과즙검', '붉은 서약', '수확왕의 검'], imp: { stat: 'lifeOnKill', kind: 'flat', at: [[2, 3], [5, 7], [9, 13]] } },
    ],
  },
  {
    cls: 'sword2h', shape: 'great', mul: 1.48, spread: 0.24, reqStr: 1.3, reqDex: 0.8, sockets: SOCKETS_2H, element: [[2, 3], [6, 9], [20, 28]],
    lines: [
      { names: ['보릿대검', '긴이랑 대검', '들판가름'], imp: { stat: 'moveSpeed', kind: 'inc', at: [[0.02, 0.03], [0.03, 0.04], [0.04, 0.06]] } },
      { names: ['성문 대검', '주춧돌 대검', '첨탑 대검'], imp: { stat: 'heavyDmg', kind: 'inc', at: [[0.08, 0.12], [0.12, 0.18], [0.18, 0.25]] } },
      { names: ['덤불가름', '가시숲 대검', '밤가시 대검'], imp: { stat: 'critChance', kind: 'flat', step: 0.005, at: [[0.02, 0.03], [0.03, 0.04], [0.04, 0.05]] } },
      { names: ['화덕 대검', '빙벽 대검', '뇌운 대검'], imp: 'element' },
      { names: ['추수 대검', '선홍 대검', '왕관가름'], imp: { stat: 'vsElite', kind: 'inc', at: [[0.08, 0.12], [0.12, 0.17], [0.17, 0.24]] } },
    ],
  },
  {
    cls: 'axe1h', shape: 'axe', mul: 1.02, spread: 0.36, reqStr: 1.1, reqDex: 0.7, sockets: SOCKETS_1H, element: [[1, 2], [4, 6], [14, 19]],
    lines: [
      { names: ['가지치기 도끼', '솎음 도끼', '들매 도끼'], imp: { stat: 'attackSpeed', kind: 'inc', at: [[0.02, 0.04], [0.04, 0.06], [0.06, 0.08]] } },
      { names: ['장작 도끼', '쐐기 도끼', '성문쪼개'], imp: { stat: 'heavyDmg', kind: 'inc', at: [[0.07, 0.11], [0.11, 0.16], [0.16, 0.22]] } },
      { names: ['낫도끼', '덩굴낫', '까마귀낫'], imp: { stat: 'statusDmg', kind: 'inc', at: [[0.1, 0.15], [0.16, 0.22], [0.24, 0.32]] } },
      { names: ['숯 도끼', '고드름 도끼', '번개쐐기'], imp: 'element' },
      { names: ['단물 도끼', '과육 도끼', '첫수확'], imp: { stat: 'lifeOnHit', kind: 'flat', step: 0.5, at: [[0.5, 1], [1, 2], [2, 3]] } },
    ],
  },
  {
    cls: 'axe2h', shape: 'gaxe', mul: 1.55, spread: 0.38, reqStr: 1.7, reqDex: 0.3, sockets: SOCKETS_2H, element: [[2, 3], [6, 9], [21, 29]],
    lines: [
      { names: ['벌목 도끼', '숲지기 도끼', '큰가지베기'], imp: { stat: 'whirlDmg', kind: 'inc', at: [[0.08, 0.12], [0.12, 0.17], [0.17, 0.24]] } },
      { names: ['쟁기 도끼', '철쟁기', '대지쪼개'], imp: { stat: 'vsLow', kind: 'inc', at: [[0.1, 0.14], [0.14, 0.2], [0.2, 0.28]] } },
      { names: ['갈고리 도끼', '뿌리뽑개', '고목의 턱'], imp: { stat: 'statusChance', kind: 'inc', at: [[0.08, 0.12], [0.13, 0.18], [0.19, 0.26]] } },
      { names: ['가마 도끼', '눈사태 도끼', '폭풍날개'], imp: 'element' },
      { names: ['풍년 도끼', '붉은 쟁기', '수확제'], imp: { stat: 'manaOnKill', kind: 'flat', step: 0.5, at: [[1, 1.5], [1.5, 2.5], [2.5, 3.5]] } },
    ],
  },
  {
    cls: 'mace1h', shape: 'mace', mul: 1.06, spread: 0.26, reqStr: 1.4, reqDex: 0.2, sockets: SOCKETS_1H, element: [[1, 2], [4, 7], [14, 20]],
    lines: [
      { names: ['절굿공이', '참나무 망치', '종지기 망치'], imp: { stat: 'block', kind: 'flat', at: [[0.02, 0.03], [0.03, 0.04], [0.04, 0.06]] } },
      { names: ['돌망치', '주철 망치', '성벽 망치'], imp: { stat: 'stunPower', kind: 'inc', at: [[0.1, 0.15], [0.16, 0.22], [0.24, 0.32]] } },
      { names: ['옹이 철퇴', '밤송이 철퇴', '가시쇠 철퇴'], imp: { stat: 'vsFull', kind: 'inc', at: [[0.1, 0.15], [0.16, 0.22], [0.23, 0.32]] } },
      { names: ['부지깽이', '서리추', '천둥추'], imp: 'element' },
      { names: ['으깸추', '붉은 왕홀', '과즙 왕홀'], imp: { stat: 'shieldPower', kind: 'inc', at: [[0.08, 0.12], [0.13, 0.18], [0.19, 0.26]] } },
    ],
  },
  {
    cls: 'mace2h', shape: 'maul', mul: 1.64, spread: 0.28, reqStr: 2.0, reqDex: 0, sockets: SOCKETS_2H, element: [[2, 3], [7, 10], [22, 30]],
    lines: [
      { names: ['떡메', '말뚝메', '큰종 망치'], imp: { stat: 'area', kind: 'inc', at: [[0.04, 0.06], [0.06, 0.08], [0.08, 0.11]] } },
      { names: ['바위메', '공성메', '무너뜨림'], imp: { stat: 'stunPower', kind: 'inc', at: [[0.15, 0.2], [0.22, 0.3], [0.32, 0.42]] } },
      { names: ['뿌리메', '가시통나무', '고목메'], imp: { stat: 'vsBoss', kind: 'inc', at: [[0.06, 0.1], [0.1, 0.14], [0.14, 0.2]] } },
      { names: ['대장간메', '빙하메', '천둥북'], imp: 'element' },
      { names: ['압착메', '선홍 압착메', '수확왕의 메'], imp: { stat: 'ultimateDmg', kind: 'inc', at: [[0.1, 0.15], [0.16, 0.23], [0.24, 0.34]] } },
    ],
  },
];

function weaponBases(f: WeaponFamily): ItemBase[] {
  const out: ItemBase[] = [];
  for (let g = 0; g < 3; g++) {
    f.lines.forEach((line, i) => {
      const L = WEAPON_LINE[i];
      const qlvl = BASE_QLVL[g][i];
      const reqLevel = reqLevelOf(qlvl);
      const avg = baseWeaponAvg(qlvl) * f.mul * L.mul;
      const lo = Math.max(1, Math.round(avg * (1 - f.spread)));
      const implicit = line.imp === 'element' ? roll(ELEMENT_BY_GRADE[g], 'flat', f.element[g]) : roll(line.imp.stat, line.imp.kind, line.imp.at[g], line.imp.step);
      out.push({
        code: `${f.cls}_${i + 1}_${g + 1}`, name: line.names[g], slot: 'weapon', weaponClass: f.cls, grade: (g + 1) as 1 | 2 | 3, line: `${f.cls}_${i + 1}`,
        qlvl, reqLevel, ...reqs(f.reqStr * L.str, f.reqDex * L.dex, reqLevel), dmg: [lo, Math.max(lo + 1, Math.round(avg * 2) - lo)],
        sockets: f.sockets[g][i], weight: LINE_WEIGHT[i], implicit: [implicit], art: { shape: `${f.shape}_${SHAPE[i]}`, palette: L.palette[g] },
      });
    });
  }
  return out;
}

/* ── 방어구 ── */

interface ArmorLine { names: ByGrade<string>; stat: StatId; kind: ModKind; at: ByGrade<Range>; step?: number; block?: ByGrade<number> }
interface ArmorFamily { slot: ItemSlot; /** armorK(qlvl+1)에 대한 몫. 다섯 부위 합 0.56, 방패 0.22 */ share: number; /** 요구치 배수 */ heft: number; sockets: ByGrade<number>; lines: readonly [ArmorLine, ArmorLine, ArmorLine, ArmorLine, ArmorLine] }
/** 1 텃밭(민첩·기동) 2 성벽(방어·체력) 3 껍질(재생·가시) 4 예복(저항·기력) 5 왕실(수확) */
const ARMOR_LINE = [
  { mul: 0.94, str: 0, dex: 0.8, palette: ['iron', 'steel', 'verdant'] },
  { mul: 1.08, str: 1.4, dex: 0, palette: ['bronze', 'steel', 'obsidian'] },
  { mul: 1.0, str: 0.6, dex: 0.4, palette: ['bone', 'verdant', 'obsidian'] },
  { mul: 0.96, str: 0.4, dex: 0.2, palette: ['ember', 'frost', 'storm'] },
  { mul: 1.02, str: 0.7, dex: 0.5, palette: ['royal', 'gold', 'crystal'] },
] as const;

const ARMORS: readonly ArmorFamily[] = [
  {
    slot: 'helm', share: 0.112, heft: 0.8, sockets: [1, 1, 2],
    lines: [
      { names: ['밀짚모', '가죽 두건', '그늘 두건'], stat: 'critChance', kind: 'flat', step: 0.005, at: [[0.01, 0.015], [0.015, 0.02], [0.02, 0.03]] },
      { names: ['철투구', '성문 투구', '흑철 투구'], stat: 'life', kind: 'flat', at: [[6, 9], [16, 22], [28, 36]] },
      { names: ['덩굴관', '이끼 투구', '옹이 투구'], stat: 'lifeRegen', kind: 'flat', step: 0.1, at: [[0.3, 0.5], [1, 1.5], [2, 3]] },
      { names: ['등불 두건', '서리 두건', '별빛 두건'], stat: 'resAll', kind: 'flat', at: [[0.02, 0.03], [0.03, 0.05], [0.05, 0.07]] },
      { names: ['구리관', '은빛 관', '수확왕의 관'], stat: 'xpGain', kind: 'inc', at: [[0.02, 0.03], [0.03, 0.04], [0.04, 0.06]] },
    ],
  },
  {
    slot: 'armor', share: 0.19, heft: 1, sockets: [1, 2, 3],
    lines: [
      { names: ['누비옷', '가죽 조끼', '바람막이 갑옷'], stat: 'evasion', kind: 'flat', step: 0.005, at: [[0.02, 0.03], [0.03, 0.04], [0.04, 0.05]] },
      { names: ['쇠사슬옷', '철판 갑옷', '성벽 갑옷'], stat: 'armorPct', kind: 'inc', at: [[0.03, 0.05], [0.05, 0.07], [0.07, 0.09]] },
      { names: ['껍질 갑옷', '덩굴 갑옷', '고목 갑옷'], stat: 'thorns', kind: 'flat', at: [[2, 4], [15, 22], [70, 95]] },
      { names: ['재단 예복', '서리 예복', '뇌문 예복'], stat: 'mana', kind: 'flat', at: [[5, 8], [10, 14], [16, 22]] },
      { names: ['시종 갑옷', '근위 갑옷', '과즙왕 갑옷'], stat: 'lifePct', kind: 'inc', at: [[0.02, 0.03], [0.04, 0.05], [0.06, 0.08]] },
    ],
  },
  {
    slot: 'gloves', share: 0.084, heft: 0.65, sockets: [0, 0, 0],
    lines: [
      { names: ['밭일 장갑', '무두질 장갑', '바람 장갑'], stat: 'attackSpeed', kind: 'inc', at: [[0.02, 0.03], [0.03, 0.04], [0.04, 0.06]] },
      { names: ['쇠장갑', '문지기 손갑', '성벽 손갑'], stat: 'stunPower', kind: 'inc', at: [[0.06, 0.09], [0.1, 0.14], [0.15, 0.2]] },
      { names: ['덩굴 장갑', '가시 장갑', '옹이 손갑'], stat: 'critDamage', kind: 'flat', at: [[0.05, 0.08], [0.08, 0.12], [0.13, 0.18]] },
      { names: ['그을린 장갑', '서리 장갑', '번개 장갑'], stat: 'skillDmg', kind: 'inc', at: [[0.05, 0.08], [0.09, 0.13], [0.14, 0.2]] },
      { names: ['과즙 장갑', '선홍 장갑', '왕의 손길'], stat: 'goldFind', kind: 'inc', at: [[0.06, 0.1], [0.1, 0.14], [0.15, 0.2]] },
    ],
  },
  {
    slot: 'belt', share: 0.084, heft: 0.65, sockets: [0, 0, 0],
    lines: [
      { names: ['새끼줄 띠', '씨앗주머니 띠', '나그네 띠'], stat: 'pickup', kind: 'flat', step: 0.5, at: [[0.5, 1], [1, 1.5], [1.5, 2.5]] },
      { names: ['쇠고리 띠', '철판 띠', '성벽 띠'], stat: 'vitality', kind: 'flat', at: [[2, 3], [5, 7], [9, 12]] },
      { names: ['덩굴띠', '뿌리띠', '고목띠'], stat: 'lifeOnKill', kind: 'flat', at: [[1, 2], [3, 4], [5, 7]] },
      { names: ['향낭 띠', '서리매듭 띠', '뇌문 띠'], stat: 'manaRegen', kind: 'flat', step: 0.1, at: [[0.2, 0.3], [0.4, 0.5], [0.6, 0.8]] },
      { names: ['물약띠', '은장 띠', '왕의 띠'], stat: 'potionPower', kind: 'inc', at: [[0.08, 0.12], [0.13, 0.18], [0.2, 0.27]] },
    ],
  },
  {
    slot: 'boots', share: 0.09, heft: 0.65, sockets: [0, 0, 0],
    lines: [
      { names: ['밭일 신', '가죽 장화', '바람 장화'], stat: 'moveSpeed', kind: 'inc', at: [[0.03, 0.04], [0.04, 0.05], [0.05, 0.07]] },
      { names: ['쇠장화', '철판 장화', '성벽 장화'], stat: 'damageTaken', kind: 'inc', step: 0.005, at: [[-0.015, -0.01], [-0.025, -0.015], [-0.035, -0.025]] },
      { names: ['껍질 신', '덩굴 장화', '뿌리 장화'], stat: 'resPoison', kind: 'flat', at: [[0.06, 0.09], [0.1, 0.14], [0.15, 0.2]] },
      { names: ['재투성이 신', '서리 신', '구름 신'], stat: 'evadeCooldown', kind: 'inc', at: [[-0.05, -0.03], [-0.08, -0.05], [-0.11, -0.08]] },
      { names: ['행차 신', '근위 장화', '왕의 걸음'], stat: 'harvest', kind: 'inc', at: [[0.03, 0.05], [0.05, 0.07], [0.08, 0.11]] },
    ],
  },
  {
    slot: 'shield', share: 0.22, heft: 1, sockets: [1, 2, 3],
    lines: [
      { names: ['솥뚜껑', '버들 방패', '깃털 방패'], stat: 'evasion', kind: 'flat', step: 0.005, at: [[0.015, 0.02], [0.02, 0.03], [0.03, 0.04]], block: [0.13, 0.15, 0.17] },
      { names: ['널문 방패', '철문 방패', '성벽 방패'], stat: 'lifePct', kind: 'inc', at: [[0.02, 0.03], [0.03, 0.05], [0.05, 0.07]], block: [0.17, 0.2, 0.23] },
      { names: ['껍질 방패', '덩굴 방패', '고목 방패'], stat: 'thorns', kind: 'flat', at: [[3, 5], [20, 28], [80, 110]], block: [0.15, 0.17, 0.2] },
      { names: ['화로 방패', '얼음 거울', '뇌문 방패'], stat: 'resAll', kind: 'flat', at: [[0.03, 0.04], [0.05, 0.06], [0.07, 0.09]], block: [0.12, 0.14, 0.16] },
      { names: ['문장 방패', '선홍 방패', '왕의 문장'], stat: 'shieldPower', kind: 'inc', at: [[0.08, 0.12], [0.13, 0.18], [0.19, 0.26]], block: [0.15, 0.18, 0.21] },
    ],
  },
];

function armorBases(f: ArmorFamily): ItemBase[] {
  const out: ItemBase[] = [];
  for (let g = 0; g < 3; g++) {
    f.lines.forEach((line, i) => {
      const L = ARMOR_LINE[i];
      const qlvl = BASE_QLVL[g][i];
      const reqLevel = reqLevelOf(qlvl);
      const mid = armorK(qlvl + 1) * f.share * L.mul;
      out.push({
        code: `${f.slot}_${i + 1}_${g + 1}`, name: line.names[g], slot: f.slot, grade: (g + 1) as 1 | 2 | 3, line: `${f.slot}_${i + 1}`,
        qlvl, reqLevel, ...reqs(L.str * f.heft, L.dex * f.heft, reqLevel), armor: [Math.round(mid * 0.94), Math.round(mid * 1.06)],
        ...(line.block ? { block: line.block[g] } : {}), sockets: f.sockets[g], weight: LINE_WEIGHT[i],
        implicit: [roll(line.stat, line.kind, line.at[g], line.step)], art: { shape: `${f.slot}_${SHAPE[i]}`, palette: L.palette[g] },
      });
    });
  }
  return out;
}

/* ── 장신구 ── */

interface JewelLine { names: ByGrade<string>; stat: StatId; kind: ModKind; at: ByGrade<Range>; step?: number; palette: ByGrade<string> }
const JEWELS: readonly { slot: 'amulet' | 'ring'; lines: readonly [JewelLine, JewelLine, JewelLine] }[] = [
  {
    slot: 'amulet',
    lines: [
      { names: ['씨앗 목걸이', '송곳니 목걸이', '붉은 눈물'], stat: 'damage', kind: 'inc', at: [[0.04, 0.06], [0.07, 0.1], [0.11, 0.15]], palette: ['bronze', 'bone', 'royal'] },
      { names: ['유리 펜던트', '달빛 펜던트', '별 펜던트'], stat: 'skillDmg', kind: 'inc', at: [[0.06, 0.09], [0.1, 0.15], [0.16, 0.22]], palette: ['iron', 'frost', 'crystal'] },
      { names: ['나무 부적', '이끼 부적', '고목 부적'], stat: 'lifePct', kind: 'inc', at: [[0.02, 0.03], [0.04, 0.05], [0.06, 0.08]], palette: ['bone', 'verdant', 'gold'] },
    ],
  },
  {
    slot: 'ring',
    lines: [
      { names: ['구리 반지', '강철 반지', '흑요석 반지'], stat: 'critDamage', kind: 'flat', at: [[0.04, 0.06], [0.07, 0.1], [0.11, 0.15]], palette: ['bronze', 'steel', 'obsidian'] },
      { names: ['유리 반지', '수정 반지', '별 반지'], stat: 'mana', kind: 'flat', at: [[3, 5], [6, 9], [10, 14]], palette: ['iron', 'crystal', 'storm'] },
      { names: ['덩굴 반지', '뿌리 반지', '나이테 반지'], stat: 'resAll', kind: 'flat', at: [[0.02, 0.03], [0.03, 0.04], [0.05, 0.06]], palette: ['bone', 'verdant', 'gold'] },
    ],
  },
];

function jewelBases({ slot, lines }: (typeof JEWELS)[number]): ItemBase[] {
  const out: ItemBase[] = [];
  for (let g = 0; g < 3; g++) {
    lines.forEach((line, i) => {
      const qlvl = JEWELRY_QLVL[g][i];
      out.push({
        code: `${slot}_${i + 1}_${g + 1}`, name: line.names[g], slot, grade: (g + 1) as 1 | 2 | 3, line: `${slot}_${i + 1}`, qlvl, reqLevel: reqLevelOf(qlvl),
        sockets: 0, weight: [100, 80, 80][i], implicit: [roll(line.stat, line.kind, line.at[g], line.step)], art: { shape: `${slot}_${SHAPE[i]}`, palette: line.palette[g] },
      });
    });
  }
  return out;
}

export const ITEM_BASES: ItemBase[] = [...WEAPONS.flatMap(weaponBases), ...ARMORS.flatMap(armorBases), ...JEWELS.flatMap(jewelBases)];
