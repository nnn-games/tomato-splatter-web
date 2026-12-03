// 정예 변형 18종과 정예가 되는 규칙. 종류별 수치는 enemies.ts가 소유하고 여기서는 덧붙이는 것만 정한다.
// hp·dmg·speed는 곱하는 배율이다. aura.speed·damage는 증가율, aura.regen은 초당 최대 생명력 비율이다. attack은 원래 공격에 더해 하나 더 쓴다.
// 공격 변형은 모두 예고 0.7초 이상, 재사용 6초 이상이고 한 번에 투사체 8개 이하다.
import type { EliteModDef, Element, EnemyAi, EnemyAttack, EnemyDef } from '@/core/contracts';
import { ELEMENTS } from '@/core/contracts';
import { clamp } from '@/core/util';

export const ELITE_MODS: EliteModDef[] = [
  /* 몸 */
  {
    id: 'EM_RIND', name: '껍질 두꺼운', color: '#b08a5a', minWave: 4, hp: 1.6, speed: 0.92,
    desc: '생명력이 60% 많고 8% 느립니다. 천천히 오래 잡으세요.',
  },
  {
    id: 'EM_LANKY', name: '웃자란', color: '#9fe06a', minWave: 4, speed: 1.22,
    desc: '22% 빠릅니다. 등을 보이고 달아나면 따라잡힙니다.',
  },
  {
    id: 'EM_KNOT', name: '옹이 박힌', color: '#c7b7a0', minWave: 10, hp: 1.15, resist: { physical: 0.35, fire: -0.2, cold: -0.2, lightning: -0.2, poison: -0.2 },
    desc: '생명력이 15% 많고 물리 피해를 35% 덜 받는 대신 원소 피해를 20% 더 받습니다.',
  },
  {
    id: 'EM_WAXED', name: '왁스 먹인', color: '#e8e2b0', minWave: 10, hp: 1.15, resist: { physical: -0.15, fire: 0.35, cold: 0.35, lightning: 0.35, poison: 0.35 },
    desc: '생명력이 15% 많고 원소 피해를 35% 덜 받는 대신 물리 피해를 15% 더 받습니다.',
  },
  {
    id: 'EM_RAGEFUL', name: '약 오른', color: '#ff5a4a', minWave: 8, hp: 0.85, dmg: 1.3,
    desc: '피해가 30% 높고 생명력은 15% 낮습니다. 먼저 치는 쪽이 이깁니다.',
  },

  /* 무리 */
  {
    id: 'EM_FOREMAN', name: '밭일 감독', color: '#f2c84a', minWave: 6, hp: 1.1, aura: { radius: 9, speed: 0.15, damage: 0.15 },
    desc: '9스터드 안의 다른 토마토가 15% 빠르고 15% 아픕니다. 감독부터 떼어 내세요.',
  },
  {
    id: 'EM_WETROOT', name: '뿌리 젖은', color: '#5fd08a', minWave: 8, hp: 1.1, aura: { radius: 8, regen: 0.03 },
    desc: '8스터드 안의 다른 토마토가 초당 생명력 3%를 되찾습니다. 중독되면 절반만 되찾습니다.',
  },

  /* 죽은 뒤 */
  {
    id: 'EM_SEEDY', name: '씨 많은', color: '#d8b060', minWave: 6,
    onDeath: { k: 'summon', name: '씨 쏟기', cooldown: 0, maxRange: 99, windup: 0.4, recover: 0, enemy: 'M_Seed', count: 3, radius: 3.5, cap: 9 },
    desc: '터지면 씨앗 셋을 흘립니다. 씨앗은 새싹이 되기 전에 베세요.',
  },
  {
    id: 'EM_FERMENT', name: '발효된', color: '#c45ad0', minWave: 8,
    onDeath: { k: 'nova', name: '뒤늦게 펑', cooldown: 0, maxRange: 99, windup: 1.2, recover: 0, radius: 6, rings: 1, ringGap: 0, dmg: 1.5, element: 'poison' },
    desc: '터진 자리가 1.2초 뒤 반경 6스터드로 한 번 더 터집니다. 전리품보다 발밑을 먼저.',
  },
  {
    id: 'EM_MOLDY', name: '곰팡 핀', color: '#8fa86a', minWave: 5,
    onDeath: { k: 'hazard', name: '곰팡이 밭', cooldown: 0, maxRange: 99, windup: 0, recover: 0, at: 'self', count: 1, spread: 0, delay: 0.6, spec: { radius: 4, duration: 5, tick: 0.5, dmg: 0.2, element: 'poison', slow: 0.2, vfx: 'mold' } },
    desc: '터진 자리에 5초 동안 독 곰팡이가 남습니다. 길목에서 터뜨리지 마세요.',
  },

  /* 공격 하나 더 */
  {
    id: 'EM_PEPPERED', name: '매콤한', color: '#ff8a2b', minWave: 8, resist: { fire: 0.4 },
    attack: { k: 'hazard', name: '매운 방울', cooldown: 7, maxRange: 18, windup: 0.7, recover: 0.4, at: 'target', count: 3, spread: 5, delay: 0.8, spec: { radius: 2.4, duration: 3, tick: 0.5, dmg: 0.25, element: 'fire', vfx: 'fire' } },
    desc: '내 주위에 불방울 셋을 뿌리고 화염 저항이 40%입니다. 예고 원에서 나오세요.',
  },
  {
    id: 'EM_FROSTBIT', name: '서리 맞은', color: '#7fd3ff', minWave: 8, resist: { cold: 0.4 },
    attack: { k: 'nova', name: '서리 숨', cooldown: 7, maxRange: 6, windup: 0.9, recover: 0.5, radius: 6, rings: 1, ringGap: 0, dmg: 0.8, element: 'cold', status: [{ id: 'chill', chance: 1, duration: 3, power: 0.3, stacks: 2 }] },
    desc: '반경 6스터드로 찬 숨을 퍼뜨려 느리게 하고 냉기 저항이 40%입니다. 원 밖으로 물러나세요.',
  },
  {
    id: 'EM_CRACKLE', name: '찌릿한', color: '#ffe45c', minWave: 10, resist: { lightning: 0.4 },
    attack: { k: 'shot', name: '정전기 털기', cooldown: 6, maxRange: 14, windup: 0.75, recover: 0.4, count: 6, spreadDeg: 360, speed: 10, radius: 0.5, life: 1.6, dmg: 0.7, element: 'lightning', vfx: 'spark' },
    desc: '여섯 방향으로 불꽃을 털고 번개 저항이 40%입니다. 불꽃 사이가 넓으니 사이로 지나가세요.',
  },
  {
    id: 'EM_THORNRING', name: '가시 둘러친', color: '#7fcb58', minWave: 12,
    attack: { k: 'nova', name: '가시 고리', cooldown: 8, maxRange: 8, windup: 1, recover: 0.6, radius: 8, rings: 1, ringGap: 0, dmg: 1.1, element: 'physical', safeInner: 3.4 },
    desc: '고리 모양으로 가시가 솟습니다. 몸 가까이 3.4스터드 안은 안전합니다.',
  },
  {
    id: 'EM_WHIRLSEED', name: '씨 도는', color: '#e0a0ff', minWave: 16,
    attack: { k: 'spiral', name: '씨 돌개', cooldown: 8, maxRange: 16, windup: 0.9, recover: 0.6, arms: 2, shots: 4, gap: 0.25, turnDeg: 32, speed: 9, radius: 0.5, life: 2, dmg: 0.7, element: 'physical', vfx: 'seed' },
    desc: '씨앗 여덟 개를 두 갈래로 돌려 뿌립니다. 도는 방향과 같이 걸으세요.',
  },
  {
    id: 'EM_CATAPULT', name: '씨포 멘', color: '#c88a5a', minWave: 12,
    attack: { k: 'lob', name: '씨포 세 발', cooldown: 7, minRange: 5, maxRange: 24, windup: 0.8, recover: 0.5, count: 3, spread: 5, delay: 0.9, radius: 2.8, dmg: 1, element: 'physical', vfx: 'seedBomb' },
    desc: '멀리서 씨포 세 발을 던집니다. 가까이 붙으면 쓰지 않습니다.',
  },
  {
    id: 'EM_VINESTEP', name: '덩굴 타는', color: '#4fa860', minWave: 14,
    attack: { k: 'blink', name: '덩굴 타기', cooldown: 7, minRange: 7, maxRange: 22, windup: 0.7, recover: 0.5, toward: 'player', distance: 4 },
    desc: '덩굴을 타고 내 곁에 나타납니다. 발밑에 초록 원이 뜨면 그쪽을 보세요.',
  },
  {
    id: 'EM_BARKCOAT', name: '나무 두른', color: '#a07a4a', minWave: 14,
    attack: { k: 'buff', name: '껍질 두르기', cooldown: 9, maxRange: 30, windup: 1.1, recover: 0.4, radius: 7, duration: 5, shieldPct: 0.15 },
    desc: '자신과 7스터드 안의 토마토에게 생명력 15%의 막을 5초 동안 씌웁니다. 기절로 끊으세요.',
  },
];

/** 정예가 되는 규칙. role이 'elite'인 종은 승격 배율 없이 변형만 받는다 */
export interface EliteRules {
  /** 이 웨이브부터 일반 무리에서 정예가 나온다 */ fromWave: number;
  /** 웨이브 적 순번에서 이 배수마다 정예(프로젝트의 역할 규칙) */ everyNth: number;
  /** 승격. 생명력은 promotedHp, 피해는 eliteDmgMul로 구한다. 큰 종일수록 덜 커져 역할 정예를 앞지르지 않는다 */
  promote: {
    /** 생명력 배율 = max(종의 hp × hpMul, hpMin), 상한 hpMax. hpMulBy는 이미 큰 종의 예외 */ hpMul: number; hpMin: number; hpMax: number; hpMulBy: Readonly<Record<string, number>>;
    /** 한 타 배율. 승격한 종의 한 타(def.dmg × attackTotal)는 hitMax에서 잘린다 */ dmg: number; hitMax: number;
    speed: number; scale: number; mass: number; /** max(종의 xp × xpMul, xpMin) */ xpMul: number; xpMin: number; poiseMin: number;
  };
  /** 변형 피해 배율까지 곱한 정예의 한 타 상한. 오라·명령 같은 잠깐의 강화는 그 뒤에 곱한다 */ hitMaxFinal: number;
  /** 종과 변형의 저항을 더한 뒤의 상한 */ resistMax: { physical: number; element: number };
  /** 비율(share)로 나온 elite 무리에서 실제로 정예가 되는 수. 나머지는 일반으로 나온다. 고정 수(count) 무리는 적은 대로 나온다 */ shareGroupElites: { default: number; by: Readonly<Record<string, number>> };
  /** wave 이상이면 count개. 아래에서 위로 찾는다 */ modCount: readonly { wave: number; count: number }[];
  /** 전장 등급마다 변형 수를 더한다(풋·완숙·과숙). 합계 상한 max */ rankBonus: readonly [number, number, number]; max: number;
  /** 같은 정예에 함께 붙지 않는 짝 */ exclusive: readonly (readonly [string, string])[];
  /** 공격을 더하는 변형은 정예 하나에 이만큼까지 */ maxAttackMods: number;
  /** 이 AI는 해당 변형을 받지 않는다 */ forbid: Partial<Record<EnemyAi, readonly string[]>>;
  /** 정예가 되지 않는 AI와 역할 */ neverAi: readonly EnemyAi[]; neverRole: readonly string[];
  /** 한 화면에 동시에 살아 있는 정예 상한. 넘치면 대기열 */ maxAlive: number;
  /** 등장 예고와 무적(초) */ introSec: number;
}

export const ELITE_RULES: EliteRules = {
  fromWave: 8, everyNth: 9,
  promote: { hpMul: 1.8, hpMin: 3.5, hpMax: 5, hpMulBy: { G_Metal: 1.6, D_Lava: 1.6 }, dmg: 1.6, hitMax: 2.4, speed: 1.1, scale: 1.2, mass: 1.6, xpMul: 1.8, xpMin: 3, poiseMin: 90 },
  hitMaxFinal: 3,
  resistMax: { physical: 0.35, element: 0.75 },
  shareGroupElites: { default: 2, by: { G_Metal: 1, D_Lava: 1 } },
  modCount: [{ wave: 1, count: 1 }, { wave: 21, count: 2 }, { wave: 41, count: 3 }],
  rankBonus: [0, 1, 1], max: 3,
  exclusive: [
    // 살아 있는 시간을 늘리는 다섯은 서로 겹치지 않는다
    ['EM_RIND', 'EM_KNOT'], ['EM_RIND', 'EM_WAXED'], ['EM_RIND', 'EM_WETROOT'], ['EM_RIND', 'EM_BARKCOAT'], ['EM_KNOT', 'EM_WAXED'],
    ['EM_KNOT', 'EM_WETROOT'], ['EM_KNOT', 'EM_BARKCOAT'], ['EM_WAXED', 'EM_WETROOT'], ['EM_WAXED', 'EM_BARKCOAT'], ['EM_WETROOT', 'EM_BARKCOAT'],
    // 성격이 부딪치거나 죽은 자리가 겹쳐 읽히지 않는 짝
    ['EM_RIND', 'EM_RAGEFUL'], ['EM_FERMENT', 'EM_MOLDY'], ['EM_FERMENT', 'EM_SEEDY'], ['EM_LANKY', 'EM_VINESTEP'],
  ],
  maxAttackMods: 1,
  forbid: {
    turret: ['EM_LANKY', 'EM_VINESTEP', 'EM_FOREMAN'],
    ranged: ['EM_VINESTEP', 'EM_THORNRING'],
    kiter: ['EM_VINESTEP', 'EM_THORNRING', 'EM_LANKY'],
    orbiter: ['EM_VINESTEP', 'EM_LANKY'],
    healer: ['EM_WETROOT', 'EM_BARKCOAT', 'EM_VINESTEP'],
    summoner: ['EM_SEEDY', 'EM_VINESTEP'],
    splitter: ['EM_SEEDY', 'EM_FERMENT'],
    trickster: ['EM_VINESTEP'],
    charger: ['EM_LANKY'],
    shielder: ['EM_KNOT', 'EM_RIND'],
  },
  neverAi: ['bomber', 'burrower', 'prism', 'boss'], neverRole: ['minion', 'special', 'prism', 'boss'],
  maxAlive: 4, introSec: 0.8,
};

/** 웨이브와 전장 등급(0~2)으로 변형 수를 정한다 */
export function eliteModCount(wave: number, rank: 0 | 1 | 2): number {
  let count = 0;
  for (const row of ELITE_RULES.modCount) if (wave >= row.wave) count = row.count;
  return Math.min(ELITE_RULES.max, count + ELITE_RULES.rankBonus[rank]);
}

/** 이 적이 이 변형을 더 받을 수 있는가. taken은 이미 붙은 변형. def를 주면 종의 저항과 겹치는 변형(물리 저항 종의 옹이)도 거른다 */
export function canTakeMod(ai: EnemyAi, mod: EliteModDef, taken: readonly EliteModDef[], wave: number, def?: Pick<EnemyDef, 'resist'>): boolean {
  if ((mod.resist?.physical ?? 0) > 0 && (def?.resist?.physical ?? 0) > 0) return false;
  if (wave < mod.minWave || ELITE_RULES.neverAi.includes(ai) || ELITE_RULES.forbid[ai]?.includes(mod.id)) return false;
  if (taken.some((t) => t.id === mod.id)) return false;
  if (mod.attack && taken.filter((t) => t.attack).length >= ELITE_RULES.maxAttackMods) return false;
  return !ELITE_RULES.exclusive.some(([a, b]) => (a === mod.id && taken.some((t) => t.id === b)) || (b === mod.id && taken.some((t) => t.id === a)));
}

/* ───────────────────────── 승격 계산 ───────────────────────── */

/** 승격한 종의 생명력 배율(enemyLife에 곱한다). role이 elite인 종은 그대로다. 변형의 hp는 이 뒤에 곱한다 */
export function promotedHp(def: Pick<EnemyDef, 'id' | 'role' | 'hp'>): number {
  if (def.role === 'elite') return def.hp;
  const p = ELITE_RULES.promote;
  return clamp(def.hp * (p.hpMulBy[def.id] ?? p.hpMul), p.hpMin, p.hpMax);
}
export function promotedXp(def: Pick<EnemyDef, 'role' | 'xp'>): number {
  return def.role === 'elite' ? def.xp : Math.max(def.xp * ELITE_RULES.promote.xpMul, ELITE_RULES.promote.xpMin);
}
/** 공격 하나가 전부 맞았을 때의 배율. 광선과 원뿔은 틱의 합이다 */
export function attackTotal(attack: EnemyAttack): number {
  if (attack.k === 'beam' || attack.k === 'cone') return attack.dmg * Math.round(attack.duration / attack.tick);
  if (attack.k === 'hazard') return attack.spec.dmg;
  return 'dmg' in attack ? attack.dmg : 0;
}
/** 정예의 공격 배율. 그 공격의 피해와 남기는 장판에 함께 곱한다. role이 elite인 종은 승격 없이 변형만 받는다 */
export function eliteDmgMul(def: Pick<EnemyDef, 'role' | 'dmg'>, attack: EnemyAttack, mods: readonly EliteModDef[]): number {
  const hit = def.dmg * attackTotal(attack);
  if (hit <= 0) return 1;
  const promote = def.role === 'elite' ? 1 : clamp(ELITE_RULES.promote.hitMax / hit, 1, ELITE_RULES.promote.dmg);
  return Math.min(promote * mods.reduce((m, mod) => m * (mod.dmg ?? 1), 1), Math.max(1, ELITE_RULES.hitMaxFinal / hit));
}
/** 종과 변형의 저항을 더하고 상한에서 자른다. 종이 원래 더 높으면 종의 값을 지킨다 */
export function eliteResist(def: Pick<EnemyDef, 'resist'>, mods: readonly EliteModDef[]): Partial<Record<Element, number>> {
  const out: Partial<Record<Element, number>> = {};
  for (const el of ELEMENTS) {
    const own = def.resist?.[el] ?? 0;
    const sum = mods.reduce((v, mod) => v + (mod.resist?.[el] ?? 0), own);
    const max = Math.max(own, el === 'physical' ? ELITE_RULES.resistMax.physical : ELITE_RULES.resistMax.element);
    if (sum !== 0) out[el] = Math.min(sum, max);
  }
  return out;
}
