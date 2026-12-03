// 시뮬레이션 내부 계약: 런타임 상태 타입, 발동 컨텍스트, 사건 방출, id, 재사용 풀, 여러 모듈이 함께 쓰는 작은 함수.
// 모듈만 쓰는 필드는 이 파일을 고치지 말고 그 모듈에서 붙인다.
//   declare module './internal' { interface SimWorld { waves: WavesRt } interface SimEnemy { orbitT: number } }
// SimWorld·SimActor에 붙인 값은 그 모듈의 init*(w)가 채운다. 개체(적·투사체 등)는 만드는 모듈만 필수 필드를 붙이고, 다른 모듈은 선택 필드(x?: number)로 붙인다.
// worldHash는 개체의 수·문자열·논리값과 그 안의 배열·Map·순수 객체를 모두 읽는다. `_`로 시작하는 이름은 정의 참조·캐시로 보고 건너뛴다.
import type {
  Ability, ActorBuild, ActorState, ArenaDef, ArenaObjectState, BuffSpec, BuffState, DropSpec, DropState, Effect, EliteModDef, Element, EnemyAttack, EnemyDef, EnemyState, Hit, HitTag, LabFlags, Modifier, MoveId, MoveMod,
  OrbitState, PlayerInput, ProjectileState, Rng, RunConfig, RunPhase, SimEvent, StatSheet, StatusApply, StatusId, StatusState, SummonState, TelegraphState, Trigger, TriggerOn, UltimateDef, WeaponClassDef, World, ZoneState,
} from '@/core/contracts';
import { STATUSES } from '@/core/contracts';
import { clamp } from '@/core/util';
import type { AiTuning, TokenKind } from '@/data/enemyAi';
import { AI_RULES } from '@/data/enemyAi';
import type { SummonDef } from '@/data/summons';
import type { SpatialGrid } from './spatial';
import type { Derived, MoveAgg } from './stats';

/* ───────────────────────── 1. 비트 ───────────────────────── */

/** 상태 이상 비트. status.statusMask와 TriggerEvent.mask에 쓴다 */
export const STATUS_BIT = Object.fromEntries(STATUSES.map((s, i) => [s, 1 << i])) as Record<StatusId, number>;

const TRIGGER_ONS: readonly TriggerOn[] = [
  'interval', 'basicUse', 'heavyUse', 'whirlTick', 'skillUse', 'ultimateUse', 'basicHit', 'heavyHit', 'whirlHit', 'skillHit', 'ultimateHit', 'anyHit', 'crit',
  'whirlEnd', 'shieldBreak', 'kill', 'eliteKill', 'evade', 'evadeEnd', 'perfectEvade', 'hurt', 'block', 'lowLife', 'waveStart', 'waveEnd', 'pickup', 'still',
];
/** 발동 종류 비트. 듣는 발동이 없는 사건을 값싸게 거른다(listens) */
export const TRIGGER_BIT = Object.fromEntries(TRIGGER_ONS.map((t, i) => [t, 1 << i])) as Record<TriggerOn, number>;

/** 적이 영웅에게 주는 피해의 종류. dot는 상태 이상, arena는 전장 규칙, contact는 몸 접촉 */
export type AttackKind = EnemyAttack['k'] | 'dot' | 'arena' | 'contact';

/* ───────────────────────── 2. 발동 컨텍스트 ───────────────────────── */

export type SourceKind = 'weapon' | 'gear' | 'ultimate' | 'card' | 'resonance' | 'buff' | 'arena';

/** 능력치·발동·변형을 주는 한 출처. stats.refreshBuild가 만든다 */
export interface BuildSource {
  /** weapon:sword1h · gear · gear:<uid>#0 · gear:t<n>#0 · ULT_… · C_… · reso:blade:2 · buff:… */ id: string;
  kind: SourceKind;
  /** 효과 등급(계열 등급 반영) */ rank: number;
  /** 이 출처의 피해·회복에 곱한다(계열 등급의 남은 몫) */ mul: number;
  /** 지속 능력치를 받는 비율. 궁극 0.5 또는 0, 그 밖 1 */ durShare: number;
  mods: readonly Modifier[];
  triggers: readonly Trigger[];
  moves: readonly MoveMod[];
}

/**
 * 효과 하나가 실행될 때 함께 다니는 정보. 지연·투사체·장판은 만들 때 forkCtx로 복사해 들고 있는다(원본을 나중에 고치지 않는다).
 * 무기 피해는 실행하는 순간 owner의 derived를 읽는다.
 */
export interface SourceCtx {
  /** 시전 액터 id. 환경이면 0 */ owner: number;
  /** 발동한 카드·무기·궁극·버프의 id. 장판·소환·덫의 수량 묶음에 쓴다 */ id: string;
  kind: SourceKind;
  rank: number;
  /** 발동 깊이. 행동에서 직접 나온 것 0, 발동이 부를 때마다 +1. limits.triggerDepth를 넘으면 실행하지 않는다 */ depth: number;
  /** 이 발동을 일으킨 행동 꼬리표(actionTag). 조건 {c:'tag'}가 본다 */ tag: HitTag;
  /** 피해·회복 배율(계열 등급의 남은 몫 × finisherEffectMul 등) */ mul: number;
  durShare: number;
  /** 행동 하나마다 다른 번호(newCause). 같은 행동의 중복 판정, 시전 끊기, 투사체 묶음에 쓴다 */ cause: number;
  /** 발동의 대상 적 id. 없으면 0 */ target: number;
  /** 발동의 자리(맞은 적·처치 자리·투사체 끝). hasSpot이 false면 시전자 자리 */ tx: number; ty: number; hasSpot: boolean;
  /** 시작 순간에 고정한 조준점과 방향 */ aimX: number; aimY: number; angle: number;
  /** 폭발 연쇄: 지금 깊이와 이미 맞은 적 */ chain: number; visited: number[] | null;
  /** 발동을 일으킨 타격이 치명이었는가 */ crit: boolean;
}

export function makeCtx(owner: number, id: string, kind: SourceKind, tag: HitTag): SourceCtx {
  return { owner, id, kind, rank: 1, depth: 0, tag, mul: 1, durShare: 1, cause: 0, target: 0, tx: 0, ty: 0, hasSpot: false, aimX: 0, aimY: 0, angle: 0, chain: 0, visited: null, crit: false };
}
export const forkCtx = (c: SourceCtx): SourceCtx => ({ ...c });
/** 행동(기본·강공격·기술·궁극·구르기)의 컨텍스트. 새 원인 번호를 받고 조준을 지금 값으로 고정한다 */
export function actionCtx(w: SimWorld, a: SimActor, id: string, kind: SourceKind, tag: HitTag): SourceCtx {
  const c = makeCtx(a.id, id, kind, tag);
  c.cause = newCause(w);
  c.aimX = a.aimX;
  c.aimY = a.aimY;
  c.angle = a.aimAngle;
  c.tx = a.x;
  c.ty = a.y;
  return c;
}
/** 카드·장비·버프 출처가 부르는 컨텍스트. 등급·배율·지속 몫을 옮긴다 */
export function sourceCtx(w: SimWorld, a: SimActor, src: BuildSource, tag: HitTag): SourceCtx {
  const c = actionCtx(w, a, src.id, src.kind, tag);
  c.rank = src.rank;
  c.mul = src.mul;
  c.durShare = src.durShare;
  return c;
}

/** triggers.fire에 넘기는 사건 */
export interface TriggerEvent {
  /** 대상 적. 없으면 null */ target: SimEnemy | null;
  /** 대상 자리. 처치면 처치 자리 */ x: number; y: number;
  /** 일으킨 타격의 행동 꼬리표 */ tag: HitTag;
  /** 일으킨 것의 깊이와 원인 번호 */ depth: number; cause: number;
  crit: boolean;
  /** 타격 직전 대상의 상태 이상 비트(targetHas) */ mask: number;
  /** 타격 직전 대상의 생명력 비율(targetBelow) */ lifePct: number;
  /** 폭발 연쇄의 깊이와 방문한 적(처치가 폭발에서 나왔을 때) */ chain: number; visited: number[] | null;
}

/* ───────────────────────── 3. 액터 ───────────────────────── */

export interface TriggerState { cd: number; count: number; every: number; /** 0.1초 창의 시작과 횟수 */ winT: number; winN: number; /** 이번 단계의 횟수 */ tick: number; tickN: number }
export interface TriggerRt { key: string; def: Trigger; src: BuildSource; st: TriggerState }

export interface SimStatus extends StatusState {
  /** 지속 피해: 건 순간의 초당 기준 피해(증가 포함). 적이 영웅에게 걸었으면 그 적의 기준 피해 */ base: number;
  /** 걸린 전체 시간 */ dur: number;
  /** 발동 깊이와 행동 꼬리표(피해 집계·처치 귀속) */ depth: number; tag: HitTag;
  /** 건 출처 id(집계용) */ src: string;
}
export interface SimBuff extends BuffState {
  /** 이 버프의 발동·변형이 쓰는 출처. id는 `buff:${spec.id}` */ _src: BuildSource;
  /** 걸 때의 지속 시간(화면 비율) */ dur: number;
}

export type ActionKind = 'none' | 'basic' | 'heavy' | 'whirl' | 'evade' | 'skill' | 'ultimate' | 'swap' | 'hurt';
/** 액터가 하고 있는 행동. 이동을 겸하면 motion도 함께 돈다 */
export interface ActionRt {
  kind: ActionKind; t: number; dur: number; /** 판정(효과 시작) 시각 */ hitAt: number; fired: boolean;
  /** 시작에 고정한 방향과 조준점 */ angle: number; aimX: number; aimY: number;
  cause: number; /** 기본 공격 단수 */ combo: number; /** swingTiming.damageMul */ damageMul: number;
  /** 이 시각부터 구르기로 끊을 수 있다 */ cancelAt: number; /** 발이 멈춘다 */ rooted: boolean; /** 이 행동이 맞힌 수 */ hits: number;
}
export type MotionKind = 'none' | 'evade' | 'dash' | 'leap' | 'lunge' | 'knock';
/** 스스로 정한 이동. 한 번에 하나이며 겹치면 긴 것만 남는다(판정집 15) */
export interface MotionRt {
  kind: MotionKind; t: number; dur: number; dirX: number; dirY: number; speed: number; dist: number; moved: number; x0: number; y0: number; x1: number; y1: number;
  invuln: boolean; /** 적 몸을 지난다 */ ghost: boolean; width: number; _hit: Hit | null; hitIds: number[]; _end: readonly Effect[] | null; ctx: SourceCtx | null; vfx: string;
}
export type BufferedAction = 'basic' | 'heavy' | 'evade' | 'skill' | 'ultimate' | 'swap' | 'none';
/** 1초 이동 창의 회복량. 흡수 상한과 RECOVERY_RULES에 쓴다 */
export interface RecoveryWindow { t: number[]; amount: number[]; sum: number }

export interface SimActor extends ActorState {
  sets: [ActorBuild, ActorBuild | null];
  _cls: WeaponClassDef;
  /** 파생값. 읽을 때는 stats.derived(w, a)를 쓴다(바뀌었으면 다시 계산한다) */ _d: Derived;
  _base: StatSheet; statsDirty: boolean; movesDirty: boolean; trigDirty: boolean;
  _sources: BuildSource[]; _moves: Record<MoveId, MoveAgg>;
  _triggers: TriggerRt[]; /** key → 재사용·횟수. 버프가 사라졌다 다시 걸려도 이어진다 */ trigState: Map<string, TriggerState>; trigMask: number;
  /** 든 무기의 궁극. 열리지 않았거나 실험실에서 껐으면 null */ _ultimate: UltimateDef | null; ultShare: number;
  /** E칸 카드. 가장 나중에 고른 기술 */ skillCard: string | null; _skill: Ability | null; skillRank: number; skillMul: number;
  statuses: SimStatus[]; buffs: SimBuff[];

  /** 이 단계의 입력과 앞 단계의 입력. 누른 순간은 둘을 견준다(swap·potion은 입력 자체가 순간값) */ input: PlayerInput; prev: PlayerInput;
  buffered: BufferedAction; bufferLeft: number;
  aimX: number; aimY: number; aimAngle: number;
  action: ActionRt; motion: MotionRt;
  /** spin 효과가 정한 이동 배율. actors가 단계마다 쓰고 1로 되돌린다 */ channelMoveMul: number;
  moving: boolean; stillT: number; lowLifeArmed: boolean;

  /** 구르기 시작 뒤 시간(구르지 않으면 큰 값), 충전 시계, 최소 간격 */ evadeT: number; evadeRecharge: number; evadeGap: number; perfectCd: number;
  skillRecharge: number;
  /** 이 시각(w.time) 전에는 궁극을 다시 쓸 수 없다(ultimateMinCycle) */ ultReadyAt: number;
  /** 초 단위 단축의 1초 창(ULTIMATE_RULES.flatCut) */ cutWin: RecoveryWindow;
  whirlT: number; whirlTicks: number; whirlNext: number; /** 적 id → 맞은 횟수 또는 시각 */ whirlMap: Map<number, number>;

  hurtLeft: number; hurtAmount: number; flinchGap: number; superArmor: number; blockGap: number; riposteLeft: number; controlImmune: number;
  lastHitT: number; lastHurtT: number; combatT: number;
  potionOver: { id: string; left: number; life: number; mana: number }[];
  recovery: RecoveryWindow; leechWin: RecoveryWindow;
  knockX: number; knockY: number;
  /** 보호막이 사라지기까지 */ shieldLeft: number;
  downs: number;
  /** 적이 표적을 고를 때 거리에 곱한다 */ aggroMul: number;
}

/* ───────────────────────── 4. 적 ───────────────────────── */

/** 적이 다른 적에게서 받은 잠깐의 강화(명령·축복) */
export interface EnemyBoost { left: number; speed: number; damage: number }
export interface BossRt { phaseIndex: number; orderIndex: number; enterQueue: number[]; restLeft: number; chaseT: number; fightT: number }
export type SpawnOrigin = 'wave' | 'summon' | 'rule' | 'split' | 'boss';
export interface SimEnemy extends EnemyState {
  _data: EnemyDef; _tuning: AiTuning; _mods: EliteModDef[];
  role: EnemyDef['role']; /** 승격한 정예(역할 정예가 아닌 종) */ promoted: boolean;
  statuses: SimStatus[];
  /** 변형·승격을 반영한 기본값 */ baseSpeed: number; mass: number; poiseMax: number; resist: Partial<Record<Element, number>>;
  /** 기절할 때마다 커지는 배율, 마지막 누적 뒤 시간, 한 단계 풀리기까지, 받는 누적 배율 */ poiseGrow: number; poiseIdle: number; poiseReset: number; poiseMul: number;
  /** 제어 저항: 되풀이 횟수, 되돌림까지, 면역까지 */ control: { id: StatusId; repeats: number; reset: number; immune: number }[];
  /** 간격 시계(초) */ chillCapLeft: number; burstGap: number; shockGap: number; wallGap: number; flinchGap: number; shatterGap: number;
  /** 넘어진 동안 더 받는 피해(착지 빈틈). 0이면 없음 */ vulnerable: number;
  target: number; targetHold: number; alert: number; think: number;
  /** 지금 공격의 정의(원래 공격·변형 공격). 없으면 null */ _attack: EnemyAttack | null;
  /** 원래 공격 + 변형 공격. attack·attackCds의 번호는 이 목록을 따른다 */ _attacks: readonly EnemyAttack[]; attackCds: number[];
  aimX: number; aimY: number; aimAngle: number; aimLocked: boolean;
  token: TokenKind | ''; slot: number; /** 이 시간 동안 공격을 시작하지 않는다 */ noAttack: number;
  /** 밀리는 중: 속도(스터드/초)와 남은 시간, 민 액터 */ knockX: number; knockY: number; knockLeft: number; knockBy: number;
  /** 땅속·공중·등장 중. 질의에서 빠지고 맞지 않는다 */ untargetable: boolean; /** 무적 남은 시간(국면 전환) */ invuln: number;
  boost: EnemyBoost; shieldMax: number; healGap: number;
  /** 마지막으로 때린 액터·꼬리표, 피해를 주고받지 않은 시간 */ lastHitBy: number; lastHitTag: HitTag; idleT: number;
  /** 남은 적에 세는가(특별·무지개는 세지 않는다) */ counted: boolean;
  /** wave 패턴이 부름 · summon 주인이 부름 · rule 전장 규칙 · split 조각 · boss */ origin: SpawnOrigin;
  xpMul: number; lootMul: number;
  /** 소환한 수, 시들기까지(0이면 없음), 값을 치른 타격 수(황금·무지개) */ summoned: number; witherLeft: number; paidHits: number;
  _boss: BossRt | null; age: number;
  gone: boolean;
}
export interface SpawnOpts {
  origin: SpawnOrigin; /** 부른 적 id */ owner?: number; elite?: boolean; /** 정해진 변형. 없으면 무작위 */ mods?: readonly string[]; /** 등장 예고(초). 그동안 untargetable */ birth?: number;
  barren?: boolean; counted?: boolean; level?: number; xpMul?: number; lootMul?: number; /** 튀어나오는 방향과 거리 */ popX?: number; popY?: number; noAttack?: number;
}

/* ───────────────────────── 5. 투사체·장판·덫·소환·궤도·예고·지연 ───────────────────────── */

export interface SimProjectile extends ProjectileState {
  /** 영웅 편: 액터 id. 적 편: 적 id */ owner: number; ctx: SourceCtx | null; _hit: Hit | null; _onHit: readonly Effect[] | null; _onEnd: readonly Effect[] | null;
  speed: number; pierce: number; /** 라디안/초 */ homing: number; boomerang: boolean; returning: boolean; bounce: number; target: number; hitIds: number[]; maxHits: number;
  /** 한 발동의 묶음. 같은 묶음이 같은 적을 두 번째 맞히면 volleyRepeatMul */ volley: number;
  /** 파동(wave): 나아가는 선의 폭. 0이면 원 */ width: number;
  /** 적 편 */ dmg: number; attack: AttackKind; _status: readonly StatusApply[] | null; gone: boolean;
}
export interface SimZone extends ZoneState {
  key: string; owner: number; ctx: SourceCtx | null; tick: number; tickLeft: number; _hit: Hit | null; _status: readonly StatusApply[] | null; pull: number; follow: boolean; _onEnd: readonly Effect[] | null;
  healPct: number; _buff: BuffSpec | null; /** 적 장판 */ dmg: number; slow: number; attack: AttackKind; gone: boolean;
}
export interface SimOrbit extends OrbitState { key: string; owner: number; ctx: SourceCtx; angle: number; radius: number; speed: number; _hit: Hit; hitEvery: number; left: number; total: number; /** 적 id → 다음 타격 시각(같은 궤도의 낱개가 함께 쓴다) */ hitAt: Map<number, number>; gone: boolean }
/** w.traps와 w.objects에 같은 객체를 함께 넣는다(kind 'trap', data는 ELEMENTS 번호, phase 0 설치 중 · 1 준비) */
export interface SimTrap extends ArenaObjectState { owner: number; ctx: SourceCtx; arm: number; left: number; trigger: number; _hit: Hit; _onTrigger: readonly Effect[] | null; vfx: string; gone: boolean }
export interface SimSummon extends SummonState { _def: SummonDef; owner: number; ctx: SourceCtx; _hit: Hit; /** 수량 묶음: `${ctx.id}:${unit}` */ key: string; cd: number; target: number; vx: number; vy: number; radius: number; gone: boolean }
export interface SimTelegraph extends TelegraphState { /** 적 예고면 적 id, 영웅 예고면 액터 id */ owner: number; gone: boolean }
export interface SimDrop extends DropState { spec: DropSpec | null; magnet: boolean; gone: boolean }
export interface SimObject extends ArenaObjectState { /** 전장 규칙 모듈이 쓰는 값 */ t: number; x2: number; y2: number; element: Element; /** 같은 행동의 두 번째 타격을 거른다 */ lastCause: number; gone: boolean }

/** 예약된 실행. effects.schedule·scheduleHit가 만든다 */
export interface DelayedRt {
  /** 실행 시각(w.time) */ at: number; ctx: SourceCtx; shape: 'effects' | 'circle' | 'line'; _effects: readonly Effect[] | null;
  _hit: Hit | null; x: number; y: number; radius: number; angle: number; length: number; width: number; max: number; _onHit: readonly Effect[] | null; vfx: string; telegraph: number;
  /** 구르기로 끊기거나 쓰러지면 사라진다 */ cancelable: boolean; gone: boolean;
}
/** 시전이 이어지는 동안 액터를 따라다니는 판정(spin·beam) */
export interface ChannelRt { k: 'spin' | 'beam'; owner: number; ctx: SourceCtx; _hit: Hit; left: number; tick: number; next: number; radius: number; length: number; width: number; angle: number; /** 라디안/초 */ turn: number; pull: number; moveMul: number; vfx: string; gone: boolean }

/* ───────────────────────── 6. 피해 ───────────────────────── */

/** 영웅 → 적 타격의 덧붙임. 생략하면 액터 자리에서 친 것으로 본다 */
export interface HitOpts {
  /** 밀침·그림의 원점 */ x?: number; y?: number;
  /** 그 한 번에만 곱하는 배율(투사체 되풀이 0.5 등) */ mul?: number;
  critAdd?: number; knockMul?: number; knockAngle?: number;
  /** 발동을 부르지 않는다(파쇄 파편·전이·왈칵) */ silent?: boolean;
  /** 변형(MoveAgg)의 타격 몫을 적용하지 않는다 */ noMove?: boolean;
  /** 연속기 마지막 타(화면 멈춤) */ finisher?: boolean;
}
export interface HitResult { amount: number; crit: boolean; killed: boolean; grazed: boolean; shattered: boolean }
/** 적·전장 → 영웅 */
export interface EnemyHit {
  /** 방어·저항 앞의 피해 */ amount: number; element: Element; attack: AttackKind; /** 적 id. 환경이면 0 */ source: number; x: number; y: number; level: number; knock?: number; status?: readonly StatusApply[];
  /** 무적·회피와 관계없는 주기 피해(장판·지속 피해) */ periodic?: boolean;
}
export type HurtOutcome = 'hit' | 'blocked' | 'evaded' | 'immune' | 'none';
export interface KillInfo {
  by: number; tag: HitTag; depth: number; cause: number; crit: boolean; element: Element; overkill: number; angle: number; mask: number; lifePct: number; chain: number; visited: number[] | null;
  /** 스스로 터짐(보상·발동 없음) */ self: boolean; /** 깨끗이 깨짐(강공격·궁극·파쇄): 조각이 준다 */ clean: boolean;
}

/* ───────────────────────── 7. 전장의 바닥 ───────────────────────── */

/** arenaRules.terrainAt이 채운다 */
export interface Terrain { /** 이동 속도 배율 */ moveMul: number; /** 가속·감속 배율(얼음) */ friction: number; /** 초당 밀리는 양 */ pushX: number; pushY: number; /** 적의 바라보는 방향이 도는 양(라디안/초) */ turn: number }
export const newTerrain = (): Terrain => ({ moveMul: 1, friction: 1, pushX: 0, pushY: 0, turn: 0 });

/* ───────────────────────── 8. 세계 ───────────────────────── */

/** 쓰러짐과 별개로 흐르는 판의 단계. World.phase는 여기에 checkpoint·downed·dead·ended를 덮어 보인다 */
export type Flow = 'intro' | 'wave' | 'clear' | 'bossIntro' | 'boss';
/** 분야마다 난수를 나눈다. 전리품 훅이나 봇이 난수를 더 써도 전투 결과가 달라지지 않는다 */
export interface RngSet { combat: Rng; ai: Rng; wave: Rng; arena: Rng; card: Rng; loot: Rng; bot: Rng }

export interface SimWorld extends World {
  /** actors[0]은 언제나 hero다 */
  hero: SimActor; actors: SimActor[]; enemies: SimEnemy[]; projectiles: SimProjectile[]; zones: SimZone[]; orbits: SimOrbit[]; summons: SimSummon[]; telegraphs: SimTelegraph[]; drops: SimDrop[];
  /** 전장 물체와 덫. 덫은 kind가 'trap'이다 */ objects: (SimObject | SimTrap)[];
  traps: SimTrap[]; delayed: DelayedRt[]; channels: ChannelRt[];
  _arena: ArenaDef; lab: LabFlags; rngs: RngSet;
  /** 멈춰 있어도 흐르는 연출 시계 */ clock: number;
  /** 이번 단계의 영웅 입력(실험실 지연·조준 규칙 적용 뒤) */ input: PlayerInput; _lag: PlayerInput[]; inputSeq: number;
  /** 처음 하는 사람의 첫 판(FIRST_RUN) */ firstRun: boolean;
  flow: Flow; flowT: number; /** 보스가 쓰러진 단계에 bosses.onBossDeath가 켠다 */ bossDown: boolean;
  /** 전투 전에 받을 카드 제시 수. cards.stepCards가 줄인다 */ pendingOffers: number;
  /** 카드·계속·부활 직후 적이 공격을 시작하지 못하는 시간 */ attackGrace: number;
  /** 이 웨이브의 기록(수확 게이지): 시작 시각, 영웅이 맞았는가, 완벽 구르기 수, 보스전 시작 */ waveStartT: number; waveHurt: boolean; wavePerfects: number; bossStartT: number;
  /** 전장 규칙이 정하는 전역 값: 적 피해 배율, 영웅 흡수(비율) */ enemyDmgMul: number; arenaLeech: number;
  ids: number; causes: number;
  _byId: Map<number, SimEnemy>; _actorById: Map<number, SimActor>; _grid: SpatialGrid;
  /** world.cleanup이 되돌려 주는 빈 객체. 만들 때 먼저 꺼내 모든 값을 채운다 */ _free: { projectiles: SimProjectile[]; zones: SimZone[]; telegraphs: SimTelegraph[]; delayed: DelayedRt[] };
}

/** 계약의 World를 내부 타입으로 본다. 모든 World는 createWorld가 만든다 */
export const sim = (w: World): SimWorld => w as SimWorld;

/* ───────────────────────── 9. 작은 공용 함수 ───────────────────────── */

export const nextId = (w: SimWorld): number => ++w.ids;
export const newCause = (w: SimWorld): number => ++w.causes;

const EVENT_CAP = 4096;
const COSMETIC: ReadonlySet<SimEvent['e']> = new Set(['swing', 'hit', 'heroHit', 'vfx', 'status', 'heal', 'shake', 'sound', 'summon', 'stagger', 'arena']);
/** 사건을 내보낸다. 아무도 비우지 않으면(자동 시험) 연출 사건부터 버린다 */
export function emit(w: SimWorld, ev: SimEvent): void {
  if (w.events.length >= EVENT_CAP && COSMETIC.has(ev.e)) return;
  w.events.push(ev);
}

export const enemyById = (w: SimWorld, id: number): SimEnemy | undefined => w._byId.get(id);
export const actorById = (w: SimWorld, id: number): SimActor | undefined => w._actorById.get(id);
/** 새 적을 세계에 넣는다. enemies.spawnEnemy만 부른다 */
export function addEnemy(w: SimWorld, e: SimEnemy): void {
  w.enemies.push(e);
  w._byId.set(e.id, e);
}
/** 맞을 수 있는 적 */
export const hittable = (e: SimEnemy): boolean => e.hp > 0 && !e.untargetable && !e.gone;
/** 살아 있는 적(땅속 포함) */
export const aliveEnemy = (e: SimEnemy): boolean => e.hp > 0 && !e.gone;
/** 정예 규칙을 받는 적(역할 정예와 승격) */
export const isEliteLike = (e: SimEnemy): boolean => e.role === 'elite' || e.promoted;
/** 예고·실행 중인 적(공격권 세기) */
export const isCommitted = (e: SimEnemy): boolean => e.state === 'windup' || e.state === 'act';
/** 서 있는 액터. 쓰러진 사람은 표적이 아니고 행동도 못 한다 */
export const isUp = (a: SimActor): boolean => !a.dead && a.downLeft <= 0 && a.life > 0;
export function anyStandingAlly(w: SimWorld): boolean {
  for (let i = 0; i < w.actors.length; i++) if (w.actors[i] !== w.hero && isUp(w.actors[i])) return true;
  return false;
}

/** 화면 멈춤을 요청한다. 같은 단계에서는 가장 긴 것 하나. 초당 총량은 앱이 자른다(판정집 24) */
export function addHitstop(w: SimWorld, seconds: number): void {
  if (w.lab.juice && seconds > w.hitstop) w.hitstop = seconds;
}
export function shake(w: SimWorld, amount: number): void {
  if (w.lab.juice) emit(w, { e: 'shake', amount });
}
/** 카드·갈림길·부활 뒤의 공격 금지 */
export function grantGrace(w: SimWorld): void {
  w.attackGrace = Math.max(w.attackGrace, AI_RULES.fair.resumeGrace);
}
/** 지금 카드를 제시해도 되는가(제시하면 시간이 멈춘다) */
export const canOffer = (w: SimWorld): boolean => w.offer === null && w.lab.cards && (w.phase === 'intro' || w.phase === 'wave' || w.phase === 'clear' || w.phase === 'boss');
/** 시간이 멈추는 단계. 카드 제시(offer)는 따로 본다 */
export const isPaused = (phase: RunPhase): boolean => phase === 'checkpoint' || phase === 'dead' || phase === 'ended';

/** 듣는 발동이 있는가. 사건 객체를 만들기 전에 확인한다 */
export const listens = (a: SimActor, on: TriggerOn): boolean => a.trigDirty || (a.trigMask & TRIGGER_BIT[on]) !== 0;
export const blankEvent = (a: SimActor, tag: HitTag): TriggerEvent => ({ target: null, x: a.x, y: a.y, tag, depth: 0, cause: 0, crit: false, mask: 0, lifePct: 1, chain: 0, visited: null });

/** 예고를 만든다. 모양별 값(angle·arcDeg·radius·inner·length·width)은 부르는 쪽이 채운다. t가 dur에 닿으면 world가 지운다 */
export function addTelegraph(w: SimWorld, team: 'hero' | 'enemy', owner: number, shape: SimTelegraph['shape'], x: number, y: number, dur: number, element: Element): SimTelegraph {
  const t: SimTelegraph = w._free.telegraphs.pop() ?? { id: 0, team, shape, x, y, angle: 0, arcDeg: 0, radius: 0, inner: 0, length: 0, width: 0, t: 0, dur, element, owner, gone: false };
  t.id = nextId(w);
  t.team = team; t.shape = shape; t.x = x; t.y = y; t.angle = 0; t.arcDeg = 0; t.radius = 0; t.inner = 0; t.length = 0; t.width = 0;
  t.t = 0; t.dur = dur; t.element = element; t.owner = owner; t.gone = false;
  w.telegraphs.push(t);
  return t;
}
/** 적이 켠 예고를 모두 지운다(공격이 끊겼을 때) */
export function clearTelegraphs(w: SimWorld, enemyId: number): void {
  for (let i = 0; i < w.telegraphs.length; i++) {
    const t = w.telegraphs[i];
    if (t.owner === enemyId && t.team === 'enemy') t.gone = true;
  }
}

/* ───────────────────────── 10. 1초 이동 창 ───────────────────────── */

export const newWindow = (): RecoveryWindow => ({ t: [], amount: [], sum: 0 });
/** 1초 이동 창에서 limit까지 허용되는 양을 돌려주고 기록한다 */
export function takeFromWindow(win: RecoveryWindow, now: number, limit: number, want: number): number {
  let drop = 0;
  while (drop < win.t.length && now - win.t[drop] >= 1) win.sum -= win.amount[drop++];
  if (drop > 0) {
    win.t.splice(0, drop);
    win.amount.splice(0, drop);
    if (win.t.length === 0) win.sum = 0;
  }
  const got = clamp(limit - win.sum, 0, want);
  if (got > 0) {
    // 같은 단계의 양은 한 칸에 모은다
    const last = win.t.length - 1;
    if (last >= 0 && win.t[last] === now) win.amount[last] += got;
    else {
      win.t.push(now);
      win.amount.push(got);
    }
    win.sum += got;
  }
  return got;
}

/* ───────────────────────── 11. 상태 해시 ───────────────────────── */

const F64 = new Float64Array(1);
const U32 = new Uint32Array(F64.buffer);
/** 설정·정의·출력처럼 상태가 아닌 것 */
const HASH_SKIP: ReadonlySet<string> = new Set(['cfg', 'events', 'look', 'sets', 'build', 'stats', 'spec', 'hitstop', 'lab', 'clock']);

function hashNumber(h: number, v: number): number {
  // -0과 0을 같게 본다
  F64[0] = v === 0 ? 0 : v;
  h = Math.imul(h ^ U32[0], 16777619);
  h = Math.imul(h ^ (h >>> 15) ^ U32[1], 16777619);
  return h;
}
function hashText(h: number, v: string): number {
  for (let i = 0; i < v.length; i++) h = Math.imul(h ^ v.charCodeAt(i), 16777619);
  return Math.imul(h ^ 0xff, 16777619);
}
function hashValue(h: number, v: unknown, depth: number): number {
  if (typeof v === 'number') return hashNumber(h, v);
  if (typeof v === 'string') return hashText(h, v);
  if (typeof v === 'boolean') return Math.imul(h ^ (v ? 3 : 5), 16777619);
  if (typeof v !== 'object') return h;
  if (v === null) return Math.imul(h ^ 11, 16777619);
  if (depth <= 0) return h;
  if (Array.isArray(v)) {
    h = hashNumber(h, v.length);
    for (let i = 0; i < v.length; i++) h = hashValue(h, v[i], depth - 1);
    return h;
  }
  if (v instanceof Map) {
    h = hashNumber(h, v.size);
    for (const [k, x] of v) h = hashValue(hashValue(h, k, 1), x, depth - 1);
    return h;
  }
  if (v instanceof Set) {
    for (const x of v) h = hashValue(h, x, depth - 1);
    return h;
  }
  if (typeof (v as Rng).state === 'function') return hashNumber(h, (v as Rng).state());
  // 키 순서는 만든 순서를 따르므로 이름순으로 고정한다
  const obj = v as Record<string, unknown>;
  for (const key of Object.keys(obj).sort()) {
    if (key.charCodeAt(0) === 95 || HASH_SKIP.has(key)) continue;
    const x = obj[key];
    if (x === undefined || typeof x === 'function') continue;
    h = hashValue(hashText(h, key), x, depth - 1);
  }
  return h;
}
/** 같은 시드와 입력이면 같은 값. 시험과 되감기 검사에 쓴다(한 번에 수 ms, 매 프레임 부르지 않는다) */
export const worldHash = (world: World): number => hashValue(2166136261, world, 6) >>> 0;

/* ───────────────────────── 12. 구성 ───────────────────────── */

/** 계약에 아직 없는 선택 필드를 함께 읽는다(확장 요청 중) */
export type RunConfigExt = RunConfig & { /** 처음 하는 사람의 첫 판 */ first?: boolean };
