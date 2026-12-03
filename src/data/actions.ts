// 영웅 행동과 전투 규칙의 상수. 시뮬레이션은 이 값과 아래 순수 함수를 쓰고 숫자를 코드에 다시 적지 않는다.
// 단위: 스터드, 초, 비율(0.1 = 10%). 이름이 Deg로 끝나면 도, Mul이면 곱하는 배율이다.
import type { Effect, HeavyDef, HitTag, StatusApply, SwingDef, TriggerOn, WeaponClass } from '@/core/contracts';
import { num } from '@/core/util';
import { ECONOMY } from '@/data/economy';

/** 적 강인함(EnemyDef.poise)의 기준 눈금 */
interface PoiseScale { minion: number; small: number; normal: number; ranged: number; heavy: number; elite: number; boss: number }

/** 유형별 휠윈드. 한 바퀴는 언제나 0.5초이고 period는 판정 사이의 시간이다 */
export interface WhirlShape {
  period: number; firstHit: number; radius: number; max: number; moveMul: number; manaPerTick: number; mul: number; stun: number; knock: number;
  /** 판정 하나가 부르는 whirlTick 방아쇠 수(바퀴 수). 한 바퀴에 한 번이 1 */ ticksPerHit: number;
  /** statusEvery가 있으면 같은 적을 그 횟수 맞힐 때마다, 없으면 매번 */ status?: readonly StatusApply[]; statusEvery?: number;
  /** 판정마다 반경이 커지고 멈추면 처음으로 */ grow?: { perTick: number; max: number };
  /** 도는 동안에도 조준 앞 이 각도는 막는다(방패가 있을 때) */ blockArcDeg?: number;
  /** minTicks번 이상 돌고 멈추면 실행 */ end?: { minTicks: number; do: readonly Effect[] };
}

/** 이동을 겸하는 행동의 공용 눈금. 서버가 { id, from, dir, distance, duration, slack }을 발급하고 끝 위치만 검사한다 */
export interface MotionBand { maxDistance: number; maxSpeed: number; maxTime: number }

export interface ActionRules {
  hero: {
    /** 몸 반지름 */ radius: number; walkSpeed: number; accelTime: number; stopTime: number; /** 이동 속도 배율의 상한과 하한 */ moveMulMax: number; moveMulMin: number;
    /** still 방아쇠: 이 시간 이상 제자리 */ stillSec: number; lowLife: number; outOfCombatSec: number;
  };
  input: {
    /** 행동 중 누른 입력을 기억하는 시간 */ bufferSec: number;
    /** 조준 보정 각도. 이 안의 가장 가까운 적으로 방향만 맞춘다 */ aimAssistDeg: { mouse: number; pad: number; touch: number };
    /** 조준점이 없는 입력의 조준점. 탭: searchRange 안에서 clusterRadius에 적이 가장 많은 곳(동률이면 가까운 곳), 없으면 바라보는 쪽 fallback. 끌기: 그 방향 dragDistance */
    touchAim: { searchRange: number; clusterRadius: number; fallback: number; dragDistance: number; dragDeadzone: number };
    /** 조준점 효과(at: 'aim')의 최대 거리. 넘으면 그 방향 이 거리로 자른다 */ aimMax: number;
  };
  attack: {
    /** 공격 속도 증가의 상한 */ speedIncMax: number; /** 클립 재생 배속의 상한 */ playbackMax: number; /** 한 타의 최소 길이. 배속 상한이나 이 길이에 잘린 만큼은 그 타의 피해로 바뀐다(swingTiming.damageMul) */ minSwing: number;
    /** 전진은 타격 전 이 비율의 시간 동안 */ lungeWindow: number; /** 적 몸 앞에서 멈추는 간격 */ lungeGap: number;
    /** 추가 대상마다 기력 획득 증가와 그 상한 */ manaPerExtraTarget: number; manaExtraMax: number;
    /** 대상이 많으면 가까운 순서로 자른다 */ targetOrder: 'nearest';
    /** 타격 전 구르기 허용 여부 / 타격 뒤 허용 여부 */ evadeBeforeHit: boolean; evadeAfterHit: boolean;
    /** 마지막 타 뒤 다음 연속기 첫 타까지 더 쉬는 시간 */ finisherRest: number;
    /** onFinisher 효과 안의 타격 피해에 곱한다. 한손 무기의 긴 연속기를 메운다 */ finisherEffectMul: Record<WeaponClass, number>;
    /** false: 마지막 휘두름의 타격 순간에 빗나가도 onFinisher가 나간다. target이 필요한 효과만 맞힌 적이 없으면 건너뛰고, target은 맞은 적 가운데 가장 가까운 적 */ finisherNeedsHit: boolean;
  };
  heavy: {
    /** 강공격을 구르기로 끊으면 남은 seq·repeat 단계를 취소 */ evadeCancelsSteps: boolean; /** 기력이 모자라면 시작하지 않고 알림만 */ refuseWithoutMana: boolean;
    /** 강공격 시작 뒤 이 시간 안의 피격은 경직 없음 */ superArmorSec: number; /** 강공격 뒤 연속기 단수 유지 여부 */ keepsCombo: boolean;
    /** 공격 속도는 시작까지의 준비 동작에만 듣는다(heavyTiming). 시작한 뒤의 seq·dash·leap 시각과 재사용은 그대로다 */ speedAffects: 'windup';
  };
  whirl: {
    /** 한 바퀴 */ period: number; startManaMin: number; stopRecover: number; hitStopMul: number;
    /** 적마다 실제로 맞을 수 있는 최소 간격(그 유형의 period에 곱함). 속도 변형의 천장이다 */ perTargetGapMul: number; /** 터치·패드에서 도는 동안 몸의 방향 */ faceWhenNoAim: 'move';
    byClass: Record<WeaponClass, WhirlShape>;
  };
  evade: {
    distance: number; time: number; /** 시작 뒤 무적이 켜지는 시각과 길이 */ invulnFrom: number; invulnTime: number; recover: number; charges: number; chargesMax: number; rechargeSec: number; minGap: number;
    rechargeMin: number; distanceMax: number; /** 입력이 없으면 조준 반대쪽으로 */ neutralDir: 'awayFromAim'; passEnemies: boolean; breaksRoot: boolean; attackAfter: number;
    perfect: {
      /** 구르기를 시작한 뒤 이 시간 안에 무적으로 흘린 공격 */ window: number; cooldown: number; mana: number; refundCharge: number; healPct: number;
      buff: { id: string; name: string; duration: number; damageMore: number; critFlat: number; consumedBy: readonly HitTag[] };
      /** 화면 연출만. 시뮬레이션 시간은 느려지지 않는다 */ slow: { sec: number; timeMul: number };
    };
    /** 지연 보정: 예고형 공격의 영웅 피해를 min(측정 편도 지연, commitDelayMax)까지 늦게 확정하고, 구르기 요청 시각을 rewindMax 안으로 잘라 무적을 소급 평가한다. 재사용·횟수는 서버 시각 */
    lag: { commitDelayMax: number; rewindMax: number; labOneWaySec: readonly number[] };
  };
  shield: {
    /** 조준 방향을 가운데 둔 전체 각도 */ arcDeg: number; blockMax: number; reduce: number; gap: number;
    /** 막을 수 있는 공격 */ blocks: readonly ('bite' | 'shot' | 'spiral' | 'charge' | 'leap' | 'lob' | 'nova' | 'beam' | 'cone' | 'hazard' | 'wall')[];
    /** 기본 공격으로 발이 멈춘 동안 확률 배율 */ rootedMul: number; noBlockWhile: readonly ('whirl' | 'evade' | 'cast' | 'stunned')[];
    /** 근접 공격을 막았을 때 공격한 적에게 */ push: { knock: number; stun: number };
    /** 막은 뒤 되받아치기 */ riposte: { window: number; basicMore: number; stun: number };
  };
  damage: {
    critBase: number; critMax: number; critDamageBase: number; critDamageMax: number; /** vsFull·vsLow의 기준 생명력 */ fullAt: number; lowAt: number; evasionMax: number; evadeRoll: readonly ('bite' | 'shot' | 'spiral')[];
    cooldownMax: number; areaMax: number; durationMax: number; manaCostMin: number; /** 받는 피해 감소의 바닥 */ damageTakenMin: number; weakMax: number; /** 양손 무기 기본 피해가 한손의 이만큼이라는 전제(베이스 표가 소유). 배율은 이 전제로 맞췄다 */ assumedBaseMul: Record<WeaponClass, number>; pctMaxHpBossMul: number; resistMin: number;
    leech: { maxPerHitPct: number; maxPerSecPct: number };
    /** 한 발동의 여러 발이 한 적을 칠 때 두 번째부터. 부메랑은 나갈 때와 돌아올 때를 따로 센다 */ volleyRepeatMul: number;
  };
  /** 장비의 lifeOnHit·manaOnHit·leech에만 곱하는 계수. 꼬리표가 여럿이면 가장 작은 값. hit.status의 확률과 방아쇠 확률에는 곱하지 않는다 */
  procCoef: Record<HitTag, number>;
  /** 꼬리표를 읽는 자리. action = actionTag(), any = 모든 꼬리표 */
  tags: { condition: 'action'; moveMod: 'action'; guard: 'action'; damageStats: 'any'; shatter: 'any'; /** proc·summon 행동이 부르는 방아쇠 */ indirectCalls: readonly TriggerOn[] };
  /** 버프: 지속 능력치를 받지 않는다. 같은 id를 다시 걸면 남은 시간을 새로 채우고 중첩을 더하며, 버프 안 방아쇠의 대기와 횟수 셈은 이어진다 */
  buff: {
    durationStat: boolean;
    /** consumeOn의 버프는 그 행동이 낸 타격과 방아쇠까지 듣고 사라진다: Use는 그 행동(lock)이 끝날 때, basicHit은 그 휘두름의 적중을 모두 처리한 뒤, whirlEnd·evade·hurt는 그 사건의 방아쇠를 모두 부른 뒤 */ consumeAt: 'actionEnd';
    /** consume.perStack의 최대 실행 수 */ perStackMax: number;
  };
  /** 시뮬레이션이 강제하는 수량. 넘으면 오래된 것부터 지운다 */
  limits: {
    /** zone.max를 적지 않은 장판의 같은 시전자·같은 id 동시 수 */ zonesPerId: number; /** 한 사람의 덫(카드·장비·궁극 합계) */ trapsPerActor: number; /** 덫을 밟는 거리(trap.trigger를 적지 않으면) */ trapTrigger: number; projectiles: number; zones: number;
    summonsPerActor: number; summonsWorld: number; triggerDepth: number; /** explode.chain의 상한 */ explodeChain: number; /** 같은 발동은 sec 동안 count회까지 */ triggerBurst: { count: number; sec: number };
  };
  mana: { regen: number; regenOutOfCombat: number; startPct: number; waveClearPct: number };
  life: { regen: number; waveClearPct: number };
  hurt: {
    /** 맞은 뒤 무적. 더 큰 피해는 차액만 들어온다 */ invulnSec: number; strongerPassesDiff: boolean; dotsIgnore: boolean; /** 최대 생명력 대비 이 비율 이상이면 경직 */ flinchPct: number; flinchSec: number; flinchGap: number; heroKnockMax: number;
  };
  poise: {
    scale: PoiseScale; /** 마지막 누적 뒤 이 시간이 지나면 초당 이 비율로 준다 */ decayDelay: number; decayPerSec: number;
    stunSec: { normal: number; elite: number; boss: number }; /** 기절할 때마다 강인함에 곱하고 상한까지, 이 시간이 지나면 한 단계 풀린다 */ growth: { normal: number; elite: number; boss: number }; growthMax: number; growthResetSec: number;
    /** 기절 중 누적치를 받지 않음 */ gainWhileStunned: boolean; /** 기절 중인 적이 더 받는 피해 */ stunnedMore: number;
    /** 벽에 밀려 부딪힘 */ wall: { stun: number; mul: number; minSpeed: number; gap: number };
    /** 기절하지 않아도 움찔: 질량 이하의 적은 예비 동작이 이만큼 밀린다 */ flinch: { maxMass: number; minStun: number; delay: number; gap: number };
  };
  knock: { speed: number; eliteMul: number; bossMul: number; maxDistance: number };
  control: {
    /** 같은 제어를 다시 걸 때 남는 시간 배율. 이 시간이 지나면 처음으로 */ repeatMul: readonly number[]; repeatResetSec: number; immuneAfterSec: number; eliteDurationMul: number;
    /** 보스는 빙결·속박·공포에 걸리지 않고 대신. 상태의 bossMul을 다시 곱하지 않는다 */ boss: { freeze: StatusApply; root: StatusApply; fear: StatusApply };
  };
  status: {
    chanceMax: number; perEnemyMax: number; /** 지속 피해 초당 배율 = 가장 센 power + 중첩 × 기본 power. stacks를 적으면 중첩을 더하고 power만 적으면 중첩을 더하지 않는다 */ dotModel: 'strongestPlusStacks';
    bleed: { burstMul: number; burstAreaMul: number; burstRadius: number; burstMax: number; leaveStacks: number; gap: number };
    burn: { /** 화상인 채 죽으면 */ emberRadius: number; emberTargets: number; emberDurationMul: number };
    chill: { perStack: number; slowMax: number; freezeAt: number; afterFreezeStackCap: number; afterFreezeSec: number };
    freeze: {
      /** 꼬리표 가운데 하나라도 있거나 shatterElement 타격이면 깬다. 치명과 기절 누적은 깨지 않는다 */ shatterTags: readonly HitTag[]; shatterElement: 'fire'; /** 이 꼬리표가 있으면 깨지 않고 파쇄 피해도 없다 */ shatterIgnores: readonly HitTag[]; hitMore: number; pctMaxHp: number;
      nova: { radius: number; mul: number; max: number; chillStacks: number };
      /** 빙결 대신 걸린 취약이 남은 보스를 이 행동으로 치면 그 타격에 hitMore. 취약은 남고 고정 피해·파편은 없다 */ boss: { tags: readonly HitTag[]; hitMore: number; gap: number };
    };
    shock: { range: number; gap: number; targets: number; /** 전이 피해는 다시 전이하지 않음 */ chainDepth: number };
    poison: { healMul: number };
    stun: { instantDurationMax: number; /** 보스에게는 즉시 기절 대신 이만큼 누적 */ bossInstantAsPoise: number };
    fear: { wallStops: boolean; speedMul: number };
    /** 영웅이 걸렸을 때. dot의 power는 그 적 기준 피해의 초당 배율 */ hero: { freezeSec: number; stunSec: number; rootSec: number; fearSec: number; chillSlowMax: number; controlImmuneSec: number; evadeClears: readonly ('root' | 'chill')[] };
  };
  exceptions: {
    /** 정면 방어 적: 강공격에는 감소율에 곱함. 아래 상태에서는 방어 없음 */ guardHeavyMul: number; guardOffWhile: readonly ('stun' | 'freeze' | 'root')[];
    /** special 적(황금 토마토) */ specialFearImmune: boolean; specialRootMax: number; /** prism이 세지 않는 피해 */ prismIgnores: readonly ('dot' | 'shock' | 'proc')[];
  };
  potion: { /** 모든 칸이 함께 쓰는 대기. 값은 ECONOMY.potion.gapSec 하나다 */ sharedCooldown: number; /** 회복량 가운데 즉시 들어오는 몫. 나머지는 PotionDef.over 동안 */ instantShare: number; lock: number; moveMul: number; usableWhile: readonly ('move' | 'whirl' | 'basic' | 'heavy' | 'evade')[]; stopAtFull: boolean };
  swap: { cooldown: number; lock: number; resetsCombo: boolean; keepsHeavyCooldown: boolean; keepsBuffs: boolean; allowedDuring: readonly ('idle' | 'move' | 'basicRecover')[] };
  ultimate: { defaultLock: number; /** lock을 적지 않았고 첫 효과(seq의 첫 단계 포함)에 moveMul이 있는 spin이 있으면 */ spinLock: number; castInvuln: number; interruptible: boolean; keepsCombo: boolean };
  skill: { defaultLock: number; evadeCancels: boolean; /** E칸 기술을 바꾸면 그 카드의 triggers도 멈춘다 */ triggersFollowSlot: boolean };
  down: {
    /** 동료가 있을 때 쓰러짐 시간. 쓰러질 때마다 준다 */ sec: number; secStep: number; secMin: number; reviveRange: number; reviveSec: number; reviveLifePct: number; decayPerSec: number;
    /** 부활 씨앗 */ seed: { perRun: number; lifePct: number; manaPct: number; invuln: number; pushRadius: number; pushStrength: number; offerSec: number };
  };
  motion: Record<'evade' | 'dashShort' | 'dashLong' | 'leap', MotionBand> & { slackSec: number; wallCut: boolean };
  /** 서버 접수. 다음 허용 시각 = max(지금, 이전 허용 시각) + 주기. earlySec만큼 이른 요청은 받아 두었다 제때 실행 */
  net: { earlySec: number };
  /** 화면 연출의 길이. 시뮬레이션과 서버 시각은 멈추지 않는다 */
  hitstop: { affects: 'render'; basic: number; finisher: number; crit: number; heavy: number; whirl: number; skill: number; ultimate: number; killElite: number; killBoss: number; stun: number; shatter: number; heroHurt: number; perfectEvade: number; budgetPerSec: number };
  hitRoll: { base: number; perLevelGap: number; perDexterity: number; min: number; max: number; /** 빗맞음: 피해 배율 */ grazeMul: number; grazeProcs: boolean; heavyIgnores: boolean };
  roblox: Record<'move' | 'basic' | 'heavy' | 'whirl' | 'evade' | 'shield' | 'poise' | 'status' | 'potion' | 'swap' | 'down' | 'hitstop' | 'motion', string>;
}

export const ACTIONS: ActionRules = {
  hero: { radius: 1, walkSpeed: 12, accelTime: 0.08, stopTime: 0.06, moveMulMax: 1.6, moveMulMin: 0.35, stillSec: 0.6, lowLife: 0.35, outOfCombatSec: 4 },
  input: { bufferSec: 0.2, aimAssistDeg: { mouse: 0, pad: 18, touch: 35 }, touchAim: { searchRange: 12, clusterRadius: 4, fallback: 6, dragDistance: 8, dragDeadzone: 0.3 }, aimMax: 14 },
  attack: {
    speedIncMax: 0.6, playbackMax: 3, minSwing: 0.35, lungeWindow: 0.8, lungeGap: 0.5, manaPerExtraTarget: 0.2, manaExtraMax: 1, targetOrder: 'nearest',
    evadeBeforeHit: false, evadeAfterHit: true, finisherRest: 0,
    finisherEffectMul: { sword1h: 1.5, sword2h: 1, axe1h: 1.5, axe2h: 1, mace1h: 1.5, mace2h: 1 }, finisherNeedsHit: false,
  },
  heavy: { evadeCancelsSteps: true, refuseWithoutMana: true, superArmorSec: 0.5, keepsCombo: false, speedAffects: 'windup' },
  whirl: {
    period: 0.5, startManaMin: 10, stopRecover: 0.15, hitStopMul: 0.5, perTargetGapMul: 0.8, faceWhenNoAim: 'move',
    byClass: {
      sword1h: {
        period: 0.5, firstHit: 0.225, radius: 4.5, max: 8, moveMul: 1, manaPerTick: 5, mul: 0.52, stun: 2, knock: 0.2, ticksPerHit: 1,
        end: { minTicks: 3, do: [{ k: 'line', length: 7, width: 2.4, hit: { mul: 0.7, tags: ['whirl'], stun: 6, knock: 1 }, vfx: 'thrust' }] },
      },
      sword2h: { period: 0.5, firstHit: 0.225, radius: 7, max: 12, moveMul: 0.6, manaPerTick: 5, mul: 0.37, stun: 4, knock: 0.3, ticksPerHit: 1 },
      axe1h: { period: 0.5, firstHit: 0.225, radius: 4.5, max: 8, moveMul: 0.85, manaPerTick: 5, mul: 0.46, stun: 2, knock: 0.2, ticksPerHit: 1, status: [{ id: 'bleed', chance: 1, stacks: 1 }], statusEvery: 3 },
      axe2h: { period: 0.5, firstHit: 0.225, radius: 5.5, max: 12, moveMul: 0.5, manaPerTick: 5, mul: 0.38, stun: 4, knock: 0.3, ticksPerHit: 1, status: [{ id: 'bleed', chance: 0.2, stacks: 1 }], grow: { perTick: 0.5, max: 7.5 } },
      mace1h: { period: 0.5, firstHit: 0.225, radius: 5, max: 10, moveMul: 0.75, manaPerTick: 5, mul: 0.5, stun: 5, knock: 0.5, ticksPerHit: 1, blockArcDeg: 120 },
      mace2h: { period: 1, firstHit: 0.45, radius: 6, max: 12, moveMul: 0.7, manaPerTick: 10, mul: 0.8, stun: 20, knock: 1, ticksPerHit: 2 },
    },
  },
  evade: {
    distance: 7.5, time: 0.34, invulnFrom: 0.02, invulnTime: 0.24, recover: 0.06, charges: 2, chargesMax: 4, rechargeSec: 2.2, minGap: 0.12, rechargeMin: 0.9, distanceMax: 12,
    neutralDir: 'awayFromAim', passEnemies: true, breaksRoot: false, attackAfter: 0.3,
    perfect: {
      window: 0.18, cooldown: 1.5, mana: 8, refundCharge: 1, healPct: 0,
      buff: { id: 'perfect_evade', name: '빈틈', duration: 2, damageMore: 0.25, critFlat: 0.25, consumedBy: ['basic', 'heavy'] },
      slow: { sec: 0.18, timeMul: 0.35 },
    },
    lag: { commitDelayMax: 0.15, rewindMax: 0.35, labOneWaySec: [0, 0.05, 0.1] },
  },
  shield: {
    arcDeg: 150, blockMax: 0.5, reduce: 0.65, gap: 0.3, blocks: ['bite', 'shot', 'spiral', 'charge'], rootedMul: 1.25, noBlockWhile: ['whirl', 'evade', 'cast', 'stunned'],
    push: { knock: 1.5, stun: 12 }, riposte: { window: 1.2, basicMore: 0.3, stun: 10 },
  },
  damage: {
    critBase: 0, critMax: 0.75, critDamageBase: 0.5, critDamageMax: 2.5, fullAt: 0.9, lowAt: 0.35, evasionMax: 0.35, evadeRoll: ['bite', 'shot', 'spiral'], cooldownMax: 0.5, areaMax: 1, durationMax: 1, manaCostMin: 0.5,
    damageTakenMin: 0.4, weakMax: 0.4, assumedBaseMul: { sword1h: 0.96, sword2h: 1.48, axe1h: 1.02, axe2h: 1.55, mace1h: 1.06, mace2h: 1.64 }, pctMaxHpBossMul: 0.1, resistMin: -0.5, leech: { maxPerHitPct: 0.03, maxPerSecPct: 0.1 }, volleyRepeatMul: 0.5,
  },
  procCoef: { basic: 1, heavy: 0.6, whirl: 0.4, skill: 0.5, ultimate: 0.3, summon: 0.25, evade: 0.5, area: 1, projectile: 1, proc: 0 },
  tags: { condition: 'action', moveMod: 'action', guard: 'action', damageStats: 'any', shatter: 'any', indirectCalls: ['anyHit', 'kill', 'eliteKill'] },
  buff: { durationStat: false, consumeAt: 'actionEnd', perStackMax: 5 },
  limits: { zonesPerId: 1, trapsPerActor: 8, trapTrigger: 1.6, projectiles: 160, zones: 40, summonsPerActor: 12, summonsWorld: 24, triggerDepth: 3, explodeChain: 4, triggerBurst: { count: 5, sec: 0.1 } },
  mana: { regen: 1.5, regenOutOfCombat: 4, startPct: 1, waveClearPct: 0.15 },
  life: { regen: 0.2, waveClearPct: 0.04 },
  hurt: { invulnSec: 0.35, strongerPassesDiff: true, dotsIgnore: true, flinchPct: 0.12, flinchSec: 0.16, flinchGap: 1.2, heroKnockMax: 4 },
  poise: {
    scale: { minion: 8, small: 12, normal: 26, ranged: 20, heavy: 50, elite: 120, boss: 520 }, decayDelay: 1.5, decayPerSec: 0.2,
    stunSec: { normal: 1.1, elite: 0.9, boss: 2 }, growth: { normal: 1.25, elite: 1.35, boss: 1.4 }, growthMax: 2.5, growthResetSec: 8, gainWhileStunned: false, stunnedMore: 0.1,
    wall: { stun: 15, mul: 0.4, minSpeed: 12, gap: 1 }, flinch: { maxMass: 1.2, minStun: 3, delay: 0.12, gap: 0.6 },
  },
  knock: { speed: 26, eliteMul: 0.5, bossMul: 0, maxDistance: 9 },
  control: {
    repeatMul: [1, 0.7, 0.4], repeatResetSec: 8, immuneAfterSec: 0.8, eliteDurationMul: 0.6,
    boss: { freeze: { id: 'weak', duration: 2.5, power: 0.25 }, root: { id: 'chill', duration: 2, power: 0.2, stacks: 1 }, fear: { id: 'weak', duration: 2, power: 0.15 } },
  },
  status: {
    chanceMax: 1, perEnemyMax: 6, dotModel: 'strongestPlusStacks',
    bleed: { burstMul: 0.8, burstAreaMul: 0.3, burstRadius: 3, burstMax: 6, leaveStacks: 2, gap: 1.5 },
    burn: { emberRadius: 4, emberTargets: 1, emberDurationMul: 0.5 },
    chill: { perStack: 0.05, slowMax: 0.6, freezeAt: 5, afterFreezeStackCap: 4, afterFreezeSec: 3 },
    freeze: {
      shatterTags: ['heavy', 'skill', 'ultimate'], shatterElement: 'fire', shatterIgnores: ['summon'], hitMore: 0.5, pctMaxHp: 0.04,
      nova: { radius: 3, mul: 0.35, max: 5, chillStacks: 1 }, boss: { tags: ['heavy'], hitMore: 0.5, gap: 5 },
    },
    shock: { range: 6, gap: 0.4, targets: 1, chainDepth: 1 },
    poison: { healMul: 0.5 },
    stun: { instantDurationMax: 1.5, bossInstantAsPoise: 60 },
    fear: { wallStops: true, speedMul: 1.1 },
    hero: { freezeSec: 0.8, stunSec: 0.6, rootSec: 1, fearSec: 0.7, chillSlowMax: 0.4, controlImmuneSec: 4, evadeClears: ['chill'] },
  },
  exceptions: { guardHeavyMul: 0.5, guardOffWhile: ['stun', 'freeze', 'root'], specialFearImmune: true, specialRootMax: 1, prismIgnores: ['dot', 'shock', 'proc'] },
  potion: { sharedCooldown: ECONOMY.potion.gapSec, instantShare: 0, lock: 0, moveMul: 1, usableWhile: ['move', 'whirl', 'basic', 'heavy', 'evade'], stopAtFull: true },
  swap: { cooldown: 1.5, lock: 0.45, resetsCombo: true, keepsHeavyCooldown: true, keepsBuffs: true, allowedDuring: ['idle', 'move', 'basicRecover'] },
  ultimate: { defaultLock: 0.5, spinLock: 0, castInvuln: 0.35, interruptible: false, keepsCombo: true },
  skill: { defaultLock: 0.3, evadeCancels: true, triggersFollowSlot: true },
  down: {
    sec: 20, secStep: 4, secMin: 8, reviveRange: 5, reviveSec: 2.5, reviveLifePct: 0.4, decayPerSec: 0.5,
    seed: { perRun: 1, lifePct: 0.6, manaPct: 1, invuln: 2.5, pushRadius: 9, pushStrength: 6, offerSec: 10 },
  },
  motion: {
    evade: { maxDistance: 12, maxSpeed: 36, maxTime: 0.34 }, dashShort: { maxDistance: 7, maxSpeed: 80, maxTime: 0.25 }, dashLong: { maxDistance: 18, maxSpeed: 80, maxTime: 0.45 }, leap: { maxDistance: 18, maxSpeed: 30, maxTime: 0.7 },
    slackSec: 0.15, wallCut: true,
  },
  net: { earlySec: 0.1 },
  hitstop: {
    affects: 'render', basic: 0.03, finisher: 0.06, crit: 0.05, heavy: 0.07, whirl: 0.015, skill: 0.03, ultimate: 0.1, killElite: 0.09, killBoss: 0.22, stun: 0.06, shatter: 0.06, heroHurt: 0.05, perfectEvade: 0.08, budgetPerSec: 0.25,
  },
  hitRoll: { base: 0.88, perLevelGap: 0.015, perDexterity: 0.0006, min: 0.6, max: 0.97, grazeMul: 0.35, grazeProcs: false, heavyIgnores: true },
  roblox: {
    move: 'WalkSpeed 12 유지. 이동 속도 능력치는 서버가 WalkSpeed에 쓰고 상한 19.2를 검증 기준으로 쓴다.',
    basic: '그래프 A/B를 번갈아 쓰고 서버는 clip.hit/배속에 판정한다. 이동 금지 검사에 그 타격의 lunge+0.5를 허용한다.',
    heavy: '그래프 H 한 번. 공격 속도는 시작까지의 준비 구간 배속에만 쓰고 그 뒤는 원래 배속이라 Hit 마커와 서버 본 타격이 언제나 맞는다. 재사용은 공격 속도와 무관하다. 한손검만 새 찌르기 클립 1종을 쓴다.',
    whirl: '시작·정지 두 요청의 서버 세션. 서버가 유형별 주기로 AreaTargets 판정과 기력을 돌리고 끝날 때 결과 하나를 보낸다. 그래프 Whirlwind는 0.5초 한 바퀴 그대로.',
    evade: '그래프 React의 Dodge. 서버가 AllowedMove를 발급하고, 요청 시각을 0.35초 안으로 잘라 무적을 소급 평가한 뒤 피해를 확정한다.',
    shield: '버튼 없음. 피해 확정 시 서버가 바라보는 방향과 공격 방향의 각도로 판정하고 HitReact 대신 방패 반동을 보낸다.',
    poise: '적마다 누적치 하나. 서버 피해 파이프라인에서 더하고 넘으면 적의 상태를 Stunned로 바꾼다.',
    status: '적 하나에 최대 6칸. 지속 피해는 0.5초 공용 주기 한 번에 모아 계산하고 아이콘만 복제한다.',
    potion: '벨트 사용 요청을 재사용한다. 서버 공유 재사용 8초(ECONOMY.potion.gapSec).',
    swap: '기존 무기 세트 교체 요청을 쓴다. 왕복 지연과 장착 페이드 0.25초가 잠금 0.45초에 든다. 두 벌의 그래프를 판 시작에 Preload한다.',
    down: 'CombatState.Downed(생명력 1, 대상 아님). 같은 세션을 유지하고 서버가 시간과 부활 진행도를 소유한다. 모바일은 상호작용 버튼 하나를 길게 누른다.',
    motion: '구르기·짧은 돌진·긴 돌진·도약 넷. 서버가 AllowedMove를 발급하고 클라이언트 LinearVelocity가 따르며 끝 위치만 검사한다.',
    hitstop: '클라이언트 연출 전용. 공격자의 애니메이션 배속과 카메라만 잠깐 멈추고 서버 시각은 멈추지 않는다.',
  },
};

/** 기본 공격 한 번의 길이와 타격 시각. attackSpeedInc는 공격 속도 증가의 합. 배속 상한·최소 길이에 잘린 만큼은 damageMul로 돌려준다 */
export function swingTiming(swing: Pick<SwingDef, 'clip' | 'speed'>, attackSpeedInc = 0): { duration: number; hit: number; damageMul: number } {
  const a = ACTIONS.attack;
  const want = swing.speed * (1 + Math.max(-0.5, Math.min(a.speedIncMax, attackSpeedInc)));
  const rate = Math.min(want, a.playbackMax, swing.clip.duration / a.minSwing);
  return { duration: swing.clip.duration / rate, hit: swing.clip.hit / rate, damageMul: want / rate };
}

/** 강공격의 효과 시작 시각과 이동 불가 시간. 공격 속도는 준비 동작만 줄이고 시작한 뒤의 시간은 그대로다(seq·dash가 어긋나지 않게) */
export function heavyTiming(heavy: Pick<HeavyDef, 'hitDelay' | 'speed' | 'clip' | 'lock'>, attackSpeedInc = 0): { start: number; duration: number } {
  const start = heavy.hitDelay / (1 + Math.max(-0.5, Math.min(ACTIONS.attack.speedIncMax, attackSpeedInc)));
  return { start, duration: num(heavy.lock, 1, heavy.clip.duration / heavy.speed) - heavy.hitDelay + start };
}

/** 타격의 행동 꼬리표. proc·summon이 있으면 그것, 아니면 첫 꼬리표. 꼬리표가 없으면 proc */
export function actionTag(tags: readonly HitTag[] | undefined): HitTag {
  if (!tags || tags.length === 0 || tags.includes('proc')) return 'proc';
  return tags.includes('summon') ? 'summon' : tags[0];
}

/** 이동을 겸하는 행동이 들어가는 눈금 */
export const dashBand = (distance: number): 'dashShort' | 'dashLong' => (distance <= ACTIONS.motion.dashShort.maxDistance ? 'dashShort' : 'dashLong');

/** 한기 중첩의 실제 둔화 비율 */
export const chillSlow = (power: number, stacks: number): number => Math.min(ACTIONS.status.chill.slowMax, power + ACTIONS.status.chill.perStack * Math.max(0, stacks - 1));

/** 같은 제어가 repeats번 걸린 뒤의 지속 시간 */
export function controlDuration(base: number, repeats: number, elite: boolean): number {
  const c = ACTIONS.control;
  return base * c.repeatMul[Math.min(c.repeatMul.length - 1, Math.max(0, repeats))] * (elite ? c.eliteDurationMul : 1);
}

/** 명중 굴림(실험실). 실패는 빗맞음으로 처리한다 */
export function hitChance(attackerLevel: number, targetLevel: number, dexterity: number): number {
  const h = ACTIONS.hitRoll;
  return Math.max(h.min, Math.min(h.max, h.base + (attackerLevel - targetLevel) * h.perLevelGap + dexterity * h.perDexterity));
}
