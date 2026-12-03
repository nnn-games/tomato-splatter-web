// 적의 판단 규칙: 공통 규칙(표적·자리·공격권·공정성)과 EnemyAi별 움직임 매개변수, 종별 예외.
// 실제 프로젝트의 값(RaidConfig·RaidCrowd): 표적 42, 몸 간격 0.2, 공격 자리 8방향, 근접 3.3/1.2초, 원거리 9~15 유지·사거리 30·투사체 0.7초·간격 2.3초, 속도 일반 9·정예 10·보스 7.
// 거리는 스터드(중심 사이), 시간은 초. 판단은 10Hz로 나눠 돌고 이동과 예고·타격 시각은 매 단계 계산한다.
import type { EnemyAi } from '@/core/contracts';
import { depthHit, enemyHit } from '@/data/baseline';

/* ───────────────────────── 1. 공통 규칙 ───────────────────────── */

/** 공격권 종류. 근접·원거리·몸을 던지는 공격(돌진·도약·순간이동)·아군 돕기는 동시에 예고할 수 있는 수가 따로 있다 */
export type TokenKind = 'melee' | 'ranged' | 'heavy' | 'support' | 'none';

export interface AiRules {
  /** 판단 주기. 적 id로 나눠 같은 프레임에 몰리지 않게 한다 */ thinkEvery: number;
  base: { speed: { normal: number; elite: number; boss: number }; melee: { range: number; interval: number }; ranged: { near: number; far: number; range: number; projectileSec: number; interval: number } };
  target: {
    range: number; /** 새 표적을 잡고 움직이기까지 */ alertSec: number; alertResetSec: number;
    /** 잡은 표적은 이 시간 동안 바꾸지 않는다 */ holdSec: number; /** 그 뒤 다른 영웅이 이 비율보다 가까우면 바꾼다(0.6 = 거리의 60%) */ switchCloser: number;
    /** 표적이 아닌 영웅에게 최대 생명력의 이 비율을 잃으면 바꾼다 */ switchOnHurtPct: number; /** 표적이 쓰러지거나 사라지면 바로 */ dropDowned: boolean;
    /** 표적이 없으면 전장 가운데로 걷는다 */ idleToCenter: boolean;
  };
  crowd: {
    gap: number; slots: number; /** 근접 자리 = 닿는 거리 − inset */ inset: number; /** 이 거리 안에 들어와야 자리를 잡는다: 자리 반경 + 2 × 반지름 + claimExtra */ claimExtra: number;
    /** 자리가 없을 때 기다리는 거리: 자리 반경 + 2 × 반지름 + waitExtra */ waitExtra: number; /** 기다리며 옆으로 도는 속도 비율 */ waitStrafe: number;
    /** 자리를 새로 고르는 간격 */ reclaimSec: number; /** 겹쳤을 때 밀어내는 속도와 질량 반영 */ pushSpeed: number; pushByMass: boolean;
    /** 길이 막히면 좌우로 돌아가는 각도와 시간 */ sidestepDeg: number; sidestepSec: number; /** 멈춤 검사: 간격·이동량·횟수 */ stuck: { every: number; minMove: number; times: number };
    /** 같은 표적을 향한 무리를 부채꼴로 벌리는 세기(0~1) */ spreadBias: number;
  };
  /** 영웅 한 명을 향해 동시에 예고·실행 중일 수 있는 공격 수. wave 이상에서 그 행을 쓴다 */
  tokens: readonly { wave: number; melee: number; ranged: number; heavy: number; support: number }[];
  token: { /** 같은 종류의 공격 시작 사이 최소 간격 */ gap: number; /** 표적에서 이만큼 멀어지면 공격권을 돌려준다 */ releaseDist: number; /** 마지막으로 때린 적이 다음 차례를 양보하는 시간 */ courtesySec: number; /** 정예는 공격권을 하나 더 쓸 수 있다 */ eliteExtra: number };
  fair: {
    /** 화면 밖에서 시작하지 않는 공격. 화면 반폭(스터드) 안에 시전자나 착탄 예고가 있어야 한다 */ offscreenHalf: { x: number; y: number }; offscreenBlocked: readonly string[];
    /** 나타난 직후 공격 금지 */ spawnGrace: number; /** 영웅이 일어나거나 카드·계속을 고른 직후 공격 금지 */ resumeGrace: number;
    /** 같은 자리에 겹치는 예고의 최소 간격(착탄 시각 차) */ telegraphGap: number; /** 예고를 이 비율까지 진행하면 방향과 착탄점을 고정한다(AI별 lockAt이 없을 때) */ lockAt: number;
    /** 어떤 경우에도 예고가 이보다 짧아지지 않는다 */ minWindup: number; /** 영웅 생명력이 낮을 때 공격권을 하나 줄인다 */ mercy: { below: number; melee: number; ranged: number };
  };
  /** 적이 영웅에게 주는 피해의 완충. 생명력과 보상은 구간 레벨을 그대로 쓰고 피해만 softFrom 뒤로 softRate만큼 오른다 */
  danger: { softFrom: number; softRate: number; /** 한 타(방어·막기 뒤, 보호막 앞)가 최대 생명력의 이 비율을 넘지 못한다. untilWave 뒤로 웨이브마다 perWave씩 오르고 max에서 멈춘다 */ hitCap: { pct: number; untilWave: number; perWave: number; max: number } };
  /** 본 게임(서버 판정)으로 옮길 때의 예고 환산. 웹 시뮬레이션은 쓰지 않는다 */
  net: { windupAdd: number; min: { normal: number; heavy: number; death: number; boss: number }; heavyKinds: readonly string[]; /** 방향을 고정한 뒤 남는 시간의 하한 */ lockRemain: number; /** 예고가 0인 장판은 delay에 더한다 */ delayAdd: number };
  /** 예고 중 기절·밀치기를 맞으면 끊긴다. 재사용은 이 비율만 돌아간다 */ interrupt: { by: readonly string[]; cooldownShare: number; /** 이 거리 이상 밀리면 외우기(buff·summon)가 끊긴다 */ knockBreaks: number };
  /** 남은 적이 적을 때 숨바꼭질을 막는다 */ endgame: { remaining: number; speedMul: number; bandMul: number; /** 남은 적이 이 시간 넘게 피해를 주고받지 않으면 표적에게 모인다 */ idleSec: number };
  /** 자폭·해골·씨앗 등 처치 보상 규칙 */ reward: { selfDestructXp: number; summonedXpMax: number; summonedLoot: boolean };
}

export const AI_RULES: AiRules = {
  thinkEvery: 0.1,
  base: { speed: { normal: 9, elite: 10, boss: 7 }, melee: { range: 3.3, interval: 1.2 }, ranged: { near: 9, far: 15, range: 30, projectileSec: 0.7, interval: 2.3 } },
  target: { range: 42, alertSec: 0.15, alertResetSec: 0.5, holdSec: 3, switchCloser: 0.6, switchOnHurtPct: 0.25, dropDowned: true, idleToCenter: true },
  crowd: {
    gap: 0.2, slots: 8, inset: 0.15, claimExtra: 4, waitExtra: 0.5, waitStrafe: 0.35, reclaimSec: 0.5, pushSpeed: 5, pushByMass: true,
    sidestepDeg: 55, sidestepSec: 0.5, stuck: { every: 0.6, minMove: 0.3, times: 3 }, spreadBias: 0.35,
  },
  tokens: [
    { wave: 1, melee: 2, ranged: 1, heavy: 1, support: 1 },
    { wave: 6, melee: 3, ranged: 2, heavy: 1, support: 1 },
    { wave: 16, melee: 4, ranged: 2, heavy: 2, support: 2 },
    { wave: 31, melee: 4, ranged: 3, heavy: 2, support: 2 },
    { wave: 51, melee: 5, ranged: 3, heavy: 3, support: 2 },
  ],
  token: { gap: 0.22, releaseDist: 8, courtesySec: 0.8, eliteExtra: 1 },
  fair: {
    offscreenHalf: { x: 28, y: 16 }, offscreenBlocked: ['charge', 'beam', 'shot', 'spiral', 'leap'],
    spawnGrace: 0.9, resumeGrace: 1, telegraphGap: 0.3, lockAt: 0.6, minWindup: 0.4, mercy: { below: 0.3, melee: 1, ranged: 1 },
  },
  danger: { softFrom: 60, softRate: 0.4, hitCap: { pct: 0.5, untilWave: 50, perWave: 0.01, max: 1 } },
  net: { windupAdd: 0.15, min: { normal: 0.6, heavy: 0.7, death: 0.55, boss: 0.65 }, heavyKinds: ['charge', 'beam', 'leap', 'cone'], lockRemain: 0.3, delayAdd: 0.15 },
  interrupt: { by: ['stun', 'freeze', 'fear'], cooldownShare: 0.5, knockBreaks: 1.5 },
  endgame: { remaining: 3, speedMul: 1.15, bandMul: 0.6, idleSec: 6 },
  reward: { selfDestructXp: 0, summonedXpMax: 12, summonedLoot: false },
};

/** 웨이브에 맞는 공격권 */
export function tokensAt(wave: number): AiRules['tokens'][number] {
  let row = AI_RULES.tokens[0];
  for (const t of AI_RULES.tokens) if (wave >= t.wave) row = t;
  return row;
}

/** 피해용 구간 레벨. 만렙(60)까지는 구간 레벨 그대로다 */
export const dangerLevel = (areaLevel: number): number => Math.min(areaLevel, AI_RULES.danger.softFrom + Math.max(0, areaLevel - AI_RULES.danger.softFrom) * AI_RULES.danger.softRate);
/** 적(보스 포함)과 전장 규칙이 쓰는 기준 피해. 시뮬레이션은 enemyHit × depthHit 대신 이것을 쓴다 */
export const enemyDamage = (areaLevel: number, wave: number): number => enemyHit(dangerLevel(areaLevel)) * depthHit(wave);
/** 한 타가 깎을 수 있는 최대 생명력 비율 */
export const hitCapPct = (wave: number): number => {
  const c = AI_RULES.danger.hitCap;
  return Math.min(c.max, c.pct + Math.max(0, wave - c.untilWave) * c.perWave);
};

/* ───────────────────────── 2. AI별 매개변수 ───────────────────────── */

export interface AiTuning {
  /** 한 줄 성격 */ style: string;
  /** 유지하려는 거리. 근접은 [0, 닿는 거리]로 자리 규칙을 쓴다 */ band: readonly [number, number];
  slot: 'melee' | 'ranged' | 'none'; token: TokenKind;
  /** 물러날 때 / 옆으로 돌 때 속도 배율 */ backMul: number; strafeMul: number;
  /** 초당 회전. guard가 있는 적은 이 값이 빈틈이 된다 */ turnDeg: number;
  /** 등장 뒤 첫 공격까지(초) */ firstAttack: readonly [number, number]; /** 재사용 흔들림 비율 */ jitter: number;
  /** 예고 중 이동 배율 / 조준 고정 시점(0~1) / 움직이는 표적 앞을 겨누는 비율 */ windupMove: number; lockAt: number; lead: number;
  /** 동족 사이 추가 간격 */ spacing: number; /** 표적의 옆·뒤로 돌아가려는 세기(0~1) */ flank: number;
  /** 회피. 자신을 겨눈 강공격·투사체를 옆으로 피할 확률과 재사용 */ dodge?: { chance: number; distance: number; time: number; cooldown: number; against: readonly ('heavy' | 'projectile' | 'area')[] };

  charge?: { /** 시작 조건: 길이 벽에 막히지 않고 동족이 이 수 이하 */ clearAllies: number; /** 지나친 뒤 표적을 다시 보기까지 */ overshootSec: number; /** 예고 중 흔들림 */ shake: number };
  leap?: { /** 착지점에서 비켜 앉는 동족 간격 */ landGap: number; /** 공중에서는 맞지 않는다 */ airborneImmune: boolean; /** 착지 뒤 넘어져 받는 피해 증가 */ landVulnerable: number };
  blink?: { /** 사라진 뒤 나타날 자리 예고 */ markSec: number; /** 나타난 뒤 공격 금지 */ appearHold: number; /** 나타난 직후 이 시간 안에 맞으면 누적치 배율 */ appearStunMul: number; appearStunSec: number; behindBias: number };
  orbit?: { radius: readonly [number, number]; turnEvery: readonly [number, number]; bobHeight: number; /** 공격 뒤 낮게 떠 있는 시간 */ lowSec: number };
  burrow?: { downSec: number; upSec: number; maxUnder: number; speedMul: number; /** 흙더미 자취 표시 */ trail: boolean; aboveSec: readonly [number, number]; untargetable: boolean };
  bomb?: { /** 공격 뒤 스스로 사라진다 */ selfDestruct: boolean; /** 자폭하면 onDeath를 부르지 않는다 */ skipOnDeath: boolean; /** 터질 때 다른 적에게 주는 최대 생명력 비율과 대상 수(보스·정예 1/4) */ blastEnemyPct: number; blastEnemyMax: number; /** 도화선이 타는 동안 달려드는 거리 제한 */ fuseLeash: number };
  guard?: { /** 이 상태에서는 앞이 열린다 */ openIn: readonly ('windup' | 'act' | 'recover')[]; openWhile: readonly string[]; /** 막을 때마다 밀려나는 거리 */ pushback: number; /** 뒤의 원거리 동족을 가리려는 세기 */ coverAllies: number };
  heal?: { /** 이 비율보다 다친 동족이 있어야 외운다 */ below: number; atLeast: number; /** 다친 동족 곁에 머무는 거리 */ stayNear: number; /** 같은 종끼리는 회복하지 않는다 */ skipSameKind: boolean; /** 한 대상이 다시 회복받기까지 */ perTargetSec: number };
  summon?: { /** 남은 소환물이 이보다 적으면 부른다 */ refillBelow: number; /** 주인이 죽으면 소환물이 이 시간 뒤 시든다(0이면 남는다) */ witherSec: number; /** 소환물 등장 예고 */ birthSec: number };
  split?: { /** 조각이 튀어나오는 거리와 무해 시간 */ popDist: number; graceSec: number; /** 강공격·궁극·빙결 파쇄로 터지면 조각이 이만큼 줄어든다 */ cleanBreakMinus: number };
  turret?: { /** 표적이 이보다 멀면 천천히 다가간다 */ relocateBeyond: number; settleSec: number };
  flee?: { /** 전장에 머무는 시간 */ life: number; exitWarn: number; run: readonly [number, number]; rest: readonly [number, number]; /** 벽에 몰리면 표적 옆으로 빠진다 */ slipWall: boolean; aloneLife: number; /** 골드: 그 레벨 일반 적 골드에 대한 배율 */ trickleEvery: number; trickleGold: number; goldPerHit: number; hitGap: number; maxPaidHits: number; contact: boolean };
  command?: { /** 부하가 이 수보다 많으면 뒤에서 지휘 */ alliesAbove: number; within: number; band: readonly [number, number] };
  prism?: { life: number; radius: number; turnPerSec: number; hitGap: number; goldPerHit: number; xpPerHit: number; warn: number; aloneLife: number; milestones: readonly { hits: number; reward: 'heart' | 'gold' | 'potion' | 'gem' | 'item'; amount: number }[]; countsAsRemaining: boolean };
}

export const AI_TUNING: Record<EnemyAi, AiTuning> = {
  chaser: {
    style: '곧장 다가와 자리를 잡고 문다. 자리가 없으면 둘레를 돌며 기다린다.',
    band: [0, 3.3], slot: 'melee', token: 'melee', backMul: 0.6, strafeMul: 0.5, turnDeg: 540, firstAttack: [0.2, 0.6], jitter: 0.15, windupMove: 0, lockAt: 0.6, lead: 0, spacing: 0, flank: 0.25,
  },
  charger: {
    style: '길이 트인 거리를 잡고 겨눈 뒤 일직선으로 달린다. 벽에 박으면 어질어질하다.',
    band: [7, 13], slot: 'none', token: 'heavy', backMul: 0.8, strafeMul: 0.7, turnDeg: 300, firstAttack: [0.8, 1.6], jitter: 0.2, windupMove: 0, lockAt: 0.7, lead: 0.2, spacing: 2, flank: 0.2,
    charge: { clearAllies: 1, overshootSec: 0.5, shake: 0.12 },
  },
  ranged: {
    style: '9~15스터드를 지키며 쏜다. 다가오면 물러나되 등을 돌리지는 않는다.',
    band: [9, 15], slot: 'ranged', token: 'ranged', backMul: 0.75, strafeMul: 0.55, turnDeg: 420, firstAttack: [0.8, 1.8], jitter: 0.2, windupMove: 0, lockAt: 0.7, lead: 0.35, spacing: 1.5, flank: 0.1,
  },
  kiter: {
    style: '가까워지면 달아나고 멀어지면 따라온다. 구석에 몰리면 옆으로 빠진다.',
    band: [10, 14], slot: 'ranged', token: 'ranged', backMul: 1, strafeMul: 0.8, turnDeg: 540, firstAttack: [1, 2], jitter: 0.2, windupMove: 0, lockAt: 0.8, lead: 0.2, spacing: 2, flank: 0.15,
    dodge: { chance: 0.35, distance: 3.5, time: 0.35, cooldown: 4, against: ['heavy', 'projectile'] },
  },
  bomber: {
    style: '곁에 붙어 도화선을 태운다. 죽이든 놔두든 터질 자리를 고르는 것은 영웅이다.',
    band: [0, 2.6], slot: 'none', token: 'none', backMul: 1, strafeMul: 0.6, turnDeg: 540, firstAttack: [0.3, 0.6], jitter: 0.1, windupMove: 0.35, lockAt: 1, lead: 0, spacing: 1, flank: 0.1,
    bomb: { selfDestruct: true, skipOnDeath: true, blastEnemyPct: 0.4, blastEnemyMax: 6, fuseLeash: 3 },
  },
  leaper: {
    style: '조금 떨어져 앉았다가 착지점을 정해 뛴다. 착지하면 넘어진다.',
    band: [5, 9], slot: 'none', token: 'heavy', backMul: 0.8, strafeMul: 0.6, turnDeg: 420, firstAttack: [0.6, 1.4], jitter: 0.25, windupMove: 0, lockAt: 0.5, lead: 0.4, spacing: 1.2, flank: 0.3,
    leap: { landGap: 2.5, airborneImmune: true, landVulnerable: 0.15 },
  },
  orbiter: {
    style: '머리 위를 돌다 멈춰 겨누고 내리꽂는다. 공격 뒤 낮게 떠서 숨을 고른다.',
    band: [8, 11], slot: 'none', token: 'heavy', backMul: 1, strafeMul: 1, turnDeg: 720, firstAttack: [1, 2.2], jitter: 0.25, windupMove: 0, lockAt: 0.7, lead: 0.15, spacing: 1.5, flank: 0.5,
    orbit: { radius: [8, 11], turnEvery: [2, 4], bobHeight: 1.4, lowSec: 0.8 },
  },
  burrower: {
    style: '땅속으로 다가와 발밑에서 멈추고 솟는다. 나온 뒤에는 한동안 땅 위에 있다.',
    band: [0, 3], slot: 'none', token: 'heavy', backMul: 1, strafeMul: 0.5, turnDeg: 420, firstAttack: [0.5, 1.2], jitter: 0.25, windupMove: 0, lockAt: 0.3, lead: 0.3, spacing: 2, flank: 0.2,
    burrow: { downSec: 0.5, upSec: 0.2, maxUnder: 1.6, speedMul: 1.5, trail: true, aboveSec: [3, 4], untargetable: true },
    leap: { landGap: 2, airborneImmune: false, landVulnerable: 0.15 },
  },
  summoner: {
    style: '무리 뒤에서 부르고 물러난다. 부르는 동안 끊을 수 있다.',
    band: [11, 16], slot: 'ranged', token: 'support', backMul: 0.85, strafeMul: 0.5, turnDeg: 360, firstAttack: [1.2, 2], jitter: 0.15, windupMove: 0, lockAt: 0.7, lead: 0.3, spacing: 4, flank: 0,
    summon: { refillBelow: 2, witherSec: 1.5, birthSec: 0.6 },
  },
  shielder: {
    style: '앞을 가리고 천천히 다가와 뒤의 동족을 지킨다. 휘두르고 나면 앞이 열린다.',
    band: [0, 3.5], slot: 'melee', token: 'melee', backMul: 0.7, strafeMul: 0.6, turnDeg: 100, firstAttack: [0.4, 0.9], jitter: 0.15, windupMove: 0.2, lockAt: 0.5, lead: 0, spacing: 0.5, flank: 0,
    guard: { openIn: ['recover'], openWhile: ['stun', 'freeze', 'root'], pushback: 0.3, coverAllies: 0.6 },
  },
  healer: {
    style: '다친 동족 곁에 머물며 외운다. 다친 동족이 없으면 멀찍이서 쏜다.',
    band: [10, 16], slot: 'ranged', token: 'support', backMul: 0.9, strafeMul: 0.6, turnDeg: 420, firstAttack: [1.5, 2.5], jitter: 0.1, windupMove: 0, lockAt: 0.8, lead: 0.2, spacing: 4, flank: 0,
    heal: { below: 0.75, atLeast: 1, stayNear: 6, skipSameKind: true, perTargetSec: 4 },
    dodge: { chance: 0.2, distance: 3, time: 0.35, cooldown: 6, against: ['projectile'] },
  },
  splitter: {
    style: '느리게 다가와 문다. 터지면 조각이 사방으로 튄다.',
    band: [0, 3.6], slot: 'melee', token: 'melee', backMul: 0.6, strafeMul: 0.5, turnDeg: 360, firstAttack: [0.4, 0.9], jitter: 0.15, windupMove: 0, lockAt: 0.6, lead: 0, spacing: 0.5, flank: 0.1,
    split: { popDist: 3, graceSec: 0.9, cleanBreakMinus: 1 },
  },
  turret: {
    style: '자리를 정하면 움직이지 않고 쏜다. 너무 멀어지면 뒤뚱뒤뚱 옮긴다.',
    band: [0, 18], slot: 'none', token: 'ranged', backMul: 0, strafeMul: 0, turnDeg: 240, firstAttack: [1, 2], jitter: 0.2, windupMove: 0, lockAt: 0.7, lead: 0.25, spacing: 5, flank: 0,
    turret: { relocateBeyond: 20, settleSec: 0.6 },
  },
  trickster: {
    style: '멀리서 사라져 등 뒤에 나타난다. 나타난 직후가 가장 약하다.',
    band: [5, 9], slot: 'melee', token: 'heavy', backMul: 1, strafeMul: 0.9, turnDeg: 720, firstAttack: [0.8, 1.6], jitter: 0.3, windupMove: 0, lockAt: 0.6, lead: 0, spacing: 1.5, flank: 0.8,
    blink: { markSec: 0.55, appearHold: 0.35, appearStunMul: 2, appearStunSec: 0.5, behindBias: 0.8 },
    dodge: { chance: 0.25, distance: 3, time: 0.3, cooldown: 5, against: ['heavy'] },
  },
  prism: {
    style: '영웅 둘레를 돌다 18초 뒤 사라진다. 해치지 않는다.',
    band: [4, 4], slot: 'none', token: 'none', backMul: 1, strafeMul: 1, turnDeg: 720, firstAttack: [99, 99], jitter: 0, windupMove: 1, lockAt: 1, lead: 0, spacing: 0, flank: 0,
    prism: {
      life: 18, radius: 4, turnPerSec: 1.8, hitGap: 0.25, goldPerHit: 0.4, xpPerHit: 0.15, warn: 4, aloneLife: 6, countsAsRemaining: false,
      milestones: [
        { hits: 6, reward: 'heart', amount: 1 },
        { hits: 14, reward: 'gold', amount: 4 },
        { hits: 24, reward: 'potion', amount: 1 },
        { hits: 34, reward: 'item', amount: 1 },
        { hits: 44, reward: 'gem', amount: 1 },
      ],
    },
  },
  boss: {
    style: '국면 순서대로 공격하고 쉰다. 자리 경쟁에서 먼저 고르고 밀리지 않는다.',
    band: [0, 6], slot: 'melee', token: 'none', backMul: 0.5, strafeMul: 0.4, turnDeg: 220, firstAttack: [1.2, 1.6], jitter: 0, windupMove: 0, lockAt: 0.6, lead: 0.2, spacing: 3, flank: 0,
  },
};

/* ───────────────────────── 3. 종별 예외 ───────────────────────── */

/** 같은 AI를 쓰지만 다르게 움직이는 종. AI_TUNING 위에 얕게 덮어쓴다 */
export const AI_OVERRIDES: Readonly<Record<string, Partial<AiTuning>>> = {
  N_Cherry: { flank: 0.5, spacing: -0.1, firstAttack: [0.1, 0.5], style: '떼로 몰려와 사방 자리를 먼저 채운다.' },
  N_Frozen: { flank: 0, style: '느릿느릿 곧장 온다.' },
  S_Silver: { flank: 0, turnDeg: 360, style: '느리게 밀고 들어와 자리를 오래 차지한다.' },
  G_Metal: { band: [9, 16], turnDeg: 160, charge: { clearAllies: 3, overshootSec: 0.8, shake: 0.2 }, style: '크게 겨누고 전장을 가로질러 굴러간다. 동족도 튕겨 낸다.' },
  G_Cyclops: { band: [10, 18], turnDeg: 200, lockAt: 0.75, lead: 0, style: '멀리서 겨누다 쏘고 오래 쉰다.' },
  G_Crown: { band: [0, 4.2], command: { alliesAbove: 3, within: 14, band: [8, 12] }, style: '부하가 넷 이상이면 뒤에서 지휘하고, 셋 이하면 직접 나선다.' },
  G_Golden: {
    band: [14, 22], token: 'none', slot: 'none', dodge: { chance: 0.5, distance: 4, time: 0.3, cooldown: 3, against: ['heavy', 'projectile', 'area'] },
    flee: { life: 20, exitWarn: 3, run: [2.2, 3.2], rest: [0.8, 1.2], slipWall: true, aloneLife: 8, trickleEvery: 1.5, trickleGold: 0.2, goldPerHit: 0.5, hitGap: 0.2, maxPaidHits: 20, contact: false },
    style: '달리고 쉬기를 되풀이하며 골드를 흘린다. 20초 뒤 땅으로 사라진다.',
  },
  D_Lava: { flank: 0.6, turnDeg: 300, style: '영웅 둘레를 크게 돌아 들어오며 불길을 긋는다.' },
  D_Angel: { heal: { below: 1, atLeast: 2, stayNear: 8, skipSameKind: true, perTargetSec: 6 }, style: '막이 없는 동족 둘 이상이 모이면 축복한다.' },
  D_Knight: { turnDeg: 170, band: [0, 4.6], flank: 0.1, style: '방패를 들고 차분히 다가와 거리를 잰다.' },
  R_DarkLord: { band: [10, 15], summon: { refillBelow: 2, witherSec: 2, birthSec: 0.8 }, style: '해골을 앞세우고 물러나며 씨를 뿌린다.' },
  M_Seed: { slot: 'none', firstAttack: [4, 5], windupMove: 0, bomb: { selfDestruct: true, skipOnDeath: true, blastEnemyPct: 0, blastEnemyMax: 0, fuseLeash: 99 }, style: '4~5초 뒤 새싹이 된다.' },
  M_Bubble: { windupMove: 0.5, flank: 0, bomb: { selfDestruct: true, skipOnDeath: true, blastEnemyPct: 0, blastEnemyMax: 0, fuseLeash: 2 }, style: '천천히 떠 와서 톡 터진다.' },
  M_Sprout: { spacing: 2.5, turret: { relocateBeyond: 99, settleSec: 0.4 }, style: '움직이지 않는다.' },
  M_Page: { band: [7, 11], dodge: { chance: 0.15, distance: 2.5, time: 0.3, cooldown: 4, against: ['area'] }, style: '바람에 날리듯 가볍게 거리를 둔다.' },
  M_Star: { orbit: { radius: [6, 9], turnEvery: [1.5, 3], bobHeight: 1.8, lowSec: 1.3 }, leap: { landGap: 2, airborneImmune: true, landVulnerable: 0.2 }, band: [6, 9], style: '둘레를 돌다 떨어져 박힌다.' },
  M_Shard: { band: [6, 10], spacing: 1, style: '조금 떨어져 겨눈다.' },
  M_Ember: { band: [3, 6], style: '종종 뛰어다닌다.' },
  M_Gear: { band: [4, 12], charge: { clearAllies: 4, overshootSec: 0.3, shake: 0.2 }, style: '겨눈 쪽으로 구른다.' },
};

/** 종의 최종 매개변수 */
export function aiTuning(enemyId: string, ai: EnemyAi): AiTuning {
  const over = AI_OVERRIDES[enemyId];
  return over ? { ...AI_TUNING[ai], ...over } : AI_TUNING[ai];
}
