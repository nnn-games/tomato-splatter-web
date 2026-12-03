// 적의 생성·판단·이동·공격. AI 16종, 8방향 공격 자리·간격·부채꼴 분산, 공격권과 공정성, 공격 14종의 예고·실행·빈틈,
// 정예 승격·변형·오라·막·명령, 밀림·벽꽝, 분열·소환·자폭·잠복·순간이동, 황금 토마토·알록달록이, 죽은 자리 공격. 보스의 순서는 bosses.ts가 정한다.
import type { EliteModDef, Element, EnemyAttack, StatusApply } from '@/core/contracts';
import { angleDiff, clamp } from '@/core/util';
import type { AiTuning, TokenKind } from '@/data/enemyAi';
import {
  ACTIONS, AI_RULES, AI_TUNING, BOSS_HEAL_MUL, BOSS_TUNING, DROPS, ELITE_MODS, ELITE_RULES, FIRST_RUN, aiTuning, bossLife, bossWindup, canTakeMod, depthLife, dropGold, eliteDmgMul,
  eliteModCount, eliteResist, enemyDamage, enemyLife, getEliteMod, getEnemy, isBoss, promotedHp, promotedXp, tokensAt,
} from '@/data/index';
import { blastObjects, terrainAt } from './arenaRules';
import { onBossRecover, stepBoss } from './bosses';
import { dealFlat, hurtActor, killEnemy } from './combat';
import { dropSpec } from './drops';
import type { AttackKind, KillInfo, SimActor, SimEnemy, SimTelegraph, SimWorld, SpawnOpts } from './internal';
import { actorById, addEnemy, addTelegraph, aliveEnemy, emit, enemyById, isCommitted, isEliteLike, isUp, newCause, newTerrain, nextId, shake } from './internal';
import { spawnEnemyShot, spawnHazard } from './projectiles';
import { actorInArc, actorInCircle, actorOnSegment, clampBody, distToSegment, enemiesInCircle, giveBuf, nearestActor, sortNearest, takeBuf, wallDistance } from './spatial';
import { derived } from './stats';
import { addPoise, enemySlowMul, findStatus, hasStatus } from './status';
import { onEnemyGone } from './waves';

/* ───────────────────────── 0. 모듈이 붙이는 필드 ───────────────────────── */

type Atk<K extends EnemyAttack['k']> = Extract<EnemyAttack, { k: K }>;

/** 공격이 끝난 뒤에도 남는 착탄·고리·파도. 적이 죽어도 끝까지 간다 */
export type FxKind = 'land' | 'ring' | 'wall';
export interface FoeFx {
  kind: FxKind; at: number; src: number; level: number; x: number; y: number; r0: number; r1: number; dmg: number; element: Element; attack: AttackKind; knock: number;
  _status: readonly StatusApply[] | null; leaves: Atk<'lob'>['leaves'] | null; leavesDmg: number; vfx: string;
  tele: number; _tele: SimTelegraph | null;
  /** 파도: 나아가는 축(0 x · 1 y)·방향·지금 자리·끝·속도·두께·틈 가운데·맞힌 액터·조각 예고 */
  axis: number; sign: number; pos: number; end: number; speed: number; width: number; gaps: number[]; hits: number[]; segIds: number[]; _segs: SimTelegraph[];
  gone: boolean;
}
/** 영웅 한 명을 향한 공격권과 8방향 자리 */
export interface ActorFoes { used: number[]; last: number[]; waiting: number; waitingNext: number; melee: number[]; ranged: number[] }
export interface FoesRt {
  fx: FoeFx[]; _pool: FoeFx[];
  /** 죽은 자리에서 실행 중인 공격(죽은 적의 사본) */ ghosts: SimEnemy[];
  actors: Map<number, ActorFoes>;
  /** 카드·부활 뒤 공격 금지가 새로 켜졌는지 보려고 남긴 값 */ graceSeen: number;
  /** 남은 적(세는 것)·특별이 아닌 살아 있는 적 */ counted: number; others: number;
  /** 몸 간격을 풀 때 x로 정렬해 이어 쓰는 목록 */ _order: SimEnemy[];
}

declare module './internal' {
  interface SimWorld { foes: FoesRt }
  interface SimEnemy {
    /** 가려는 자리, 속도 배율, 옆걸음 세기·방향 */ goalX: number; goalY: number; goalMul: number; strafe: number; strafeDir: number;
    /** 막힘: 돌아가는 남은 시간·방향, 검사 시계·자리·횟수 */ sideT: number; sideDir: number; stuckT: number; stuckX: number; stuckY: number; stuckN: number;
    /** 자리 종류(0 없음 · 1 근접 · 2 원거리), 다시 고르기까지, 근접 닿는 거리와 자리 반경 */ slotKind: number; slotT: number; reach: number; slotR: number;
    /** 궤도 */ orbitA: number; orbitR: number; orbitDir: number; orbitT: number; lowT: number;
    /** 잠복: 0 땅 위 · 1 파는 중 · 2 땅속 이동. 단계 시간, 땅 위에 남을 시간 */ dig: number; digT: number; aboveT: number;
    /** 황금·알록달록이: 달림(1)·쉼(0), 남은 시간, 골드 흘리기 시계, 남은 수명, 혼자 남았는가 */ run: number; runT: number; trickleT: number; lifeLeft: number; alone: boolean;
    dodgeCd: number; dodgeT: number; dodgeX: number; dodgeY: number; dodgeSeen: number; settleT: number;
    /** 공격 진행: 단계 수·다음 시각·시작점·목적지·각도·회전량·이동량·자국 수·표적·맞힌 액터·정해 둔 자리(x, y 쌍) */
    atkN: number; atkNext: number; atkX0: number; atkY0: number; atkX1: number; atkY1: number; atkAng: number; atkSweep: number; atkDist: number; atkTrail: number; atkTarget: number; atkHits: number[]; atkPts: number[];
    /** 지금 단계의 예고 id와 객체(id가 같을 때만 쓴다: 풀에서 다시 쓰일 수 있다) */ teleIds: number[]; _teles: SimTelegraph[];
    /** 벽에 박아 어질어질(강인함과 별개), 묶인 시간, 앞 단계의 밀림 */ dazed: number; disT: number; knockSeen: number;
    /** 때린 뒤 양보, 막이 사라지기까지, 받는 누적 배율이 돌아오기까지, 앞 단계 생명력, 표적 아닌 영웅에게 받은 피해의 기준 */ yieldT: number; shieldLeft: number; poiseMulT: number; lastHp: number; hurtBase: number;
    /** 오라에서 받는 값(가장 큰 것 하나) */ auraSpeed: number; auraDmg: number; auraRegen: number;
    /** 죽을 때 쓰는 공격(종 + 변형) */ _deaths: readonly EnemyAttack[];
    /** 죽은 자리에서 공격만 실행하는 사본 */ ghost: boolean; /** 자폭·폭발의 귀속 */ blastBy: number;
    /** 몸 간격 목록(FoesRt._order)에 들어 있다 */ sepIn: boolean;
    /** 표적이 없던 시간(다시 잡을 때 놀람) */ lostT: number;
    /** 알록달록이가 떠날 때가 됐다고 알렸다 */ warned: boolean;
  }
}

/* ───────────────────────── 1. 상수 ───────────────────────── */

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
/** 문서가 정했으나 데이터 표에 없는 값(docs/06-bosses.md 공격 읽는 법, docs/06-enemies.md 특별 규칙) */
const RULE = {
  /** 물기 전진에 쓰는 시간 */ biteAct: 0.12, /** 한 번에 끝나는 공격의 실행 시간 */ instantAct: 0.12,
  /** 벽 파도의 틈 하나 폭 */ wallGap: 7, /** 첫 틈은 표적의 옆 자리에서 이 거리 안 */ wallGapNear: 14,
  /** 돌진 자국: 2 × 반지름 간격, 최대 수 */ trailMax: 6, /** 소환 자리 표시 반지름 */ summonMark: 1.2, /** 총구 빛 반지름 */ muzzle: 1.2, /** 탄 예고 선 길이 상한 */ shotLine: 12,
  /** 부글이 폭발이 정예·보스에게 주는 몫 */ blastToughMul: 0.25, /** 순간이동이 사라져 있는 최소 시간 */ vanishMin: 0.1,
  /** 막힌 몸을 풀 때 한 단계에 겹침을 지우는 비율 */ pushShare: 0.8,
} as const;
/** 공격 종류마다 쓰는 공격권 */
const TOKEN_OF: Record<EnemyAttack['k'], TokenKind> = {
  bite: 'melee', cone: 'melee', nova: 'melee', shot: 'ranged', spiral: 'ranged', lob: 'ranged', beam: 'ranged', hazard: 'ranged', wall: 'ranged', charge: 'heavy', leap: 'heavy', blink: 'heavy', summon: 'support', buff: 'support',
};
const TOKEN_INDEX: Record<TokenKind, number> = { melee: 0, ranged: 1, heavy: 2, support: 3, none: -1 };
const SLOTS = AI_RULES.crowd.slots;
const BX = Array.from({ length: SLOTS }, (_, i) => Math.cos((i * TAU) / SLOTS));
const BY = Array.from({ length: SLOTS }, (_, i) => Math.sin((i * TAU) / SLOTS));
const TERRAIN = newTerrain();
/** 공격 고르기의 후보 표시(할당 없이 두 번 훑는다) */
const PICK = new Uint8Array(32);

/** Math.hypot보다 빠른 두 성분 길이 */
export const len = (x: number, y: number): number => Math.sqrt(x * x + y * y);
const elementOf = (a: EnemyAttack): Element => ('element' in a ? a.element : a.k === 'hazard' ? a.spec.element : 'physical');
const tokenOf = (e: SimEnemy, a: EnemyAttack): TokenKind => (e._tuning.token === 'none' || e.boss ? 'none' : TOKEN_OF[a.k]);

/* ───────────────────────── 2. 시작 ───────────────────────── */

export function initEnemies(w: SimWorld): void {
  w.foes = { fx: [], _pool: [], ghosts: [], actors: new Map(), graceSeen: 0, counted: 0, others: 0, _order: [] };
}

function actorFoes(w: SimWorld, id: number): ActorFoes {
  let r = w.foes.actors.get(id);
  if (!r) {
    r = { used: [0, 0, 0, 0], last: [-99, -99, -99, -99], waiting: 0, waitingNext: 0, melee: new Array<number>(SLOTS).fill(0), ranged: new Array<number>(SLOTS).fill(0) };
    w.foes.actors.set(id, r);
  }
  return r;
}

/** 종 + 보스 예외를 합친 판단 값 */
function tuningOf(id: string, ai: SimEnemy['_data']['ai']): AiTuning {
  if (ai === 'boss') {
    const over = BOSS_TUNING[id];
    return over ? { ...AI_TUNING.boss, ...over } : AI_TUNING.boss;
  }
  return aiTuning(id, ai);
}

function pickMods(w: SimWorld, def: SimEnemy['_data'], fixed: readonly string[] | undefined): EliteModDef[] {
  if (fixed) return fixed.map(getEliteMod);
  const out: EliteModDef[] = [];
  const want = eliteModCount(w.wave, w.cfg.rank);
  for (let n = 0; n < want; n++) {
    const pool = ELITE_MODS.filter((m) => canTakeMod(def.ai, m, out, w.wave, def));
    if (pool.length === 0) break;
    out.push(w.rngs.wave.pick(pool));
  }
  return out;
}

/** 적 하나를 만든다. 보스도 이것으로 만들고 생명력은 bossLife를 쓴다 */
export function spawnEnemy(w: SimWorld, defId: string, x: number, y: number, opts: SpawnOpts): SimEnemy {
  const def = getEnemy(defId);
  const boss = isBoss(def);
  const tuning = tuningOf(def.id, def.ai);
  const canElite = !ELITE_RULES.neverAi.includes(def.ai) && !ELITE_RULES.neverRole.includes(def.role);
  const roleElite = def.role === 'elite';
  const elite = canElite && (roleElite || opts.elite === true);
  const promoted = elite && !roleElite;
  const mods = elite ? pickMods(w, def, opts.mods) : [];
  const p = ELITE_RULES.promote;
  const level = opts.level ?? w.areaLevel;
  let hpMul = promoted ? promotedHp(def) : def.hp;
  let speed = def.speed * (promoted ? p.speed : 1);
  for (const m of mods) {
    hpMul *= m.hp ?? 1;
    speed *= m.speed ?? 1;
  }
  const maxHp = Math.max(1, boss ? bossLife(def, level, w.wave) : enemyLife(level) * hpMul * depthLife(w.wave));
  const attacks: EnemyAttack[] = [...def.attacks];
  const deaths: EnemyAttack[] = def.onDeath ? [def.onDeath] : [];
  for (const m of mods) {
    if (m.attack) attacks.push(m.attack);
    if (m.onDeath) deaths.push(m.onDeath);
  }
  let reach = tuning.band[1];
  for (const a of attacks) if (a.k === 'bite' && !boss) reach = Math.min(reach, a.maxRange);
  const birth = Math.max(0, opts.birth ?? 0, elite ? ELITE_RULES.introSec : 0);
  const radius = def.radius * (promoted ? p.scale : 1);
  const rng = w.rngs.ai;
  const first = rng.range(tuning.firstAttack[0], tuning.firstAttack[1]);
  const lifeLeft = tuning.flee?.life ?? tuning.prism?.life ?? 0;
  const id = nextId(w);
  const e: SimEnemy = {
    id, def: def.id, x, y, vx: 0, vy: 0, face: Math.PI / 2, radius, hp: maxHp, maxHp, dmg: enemyDamage(level, w.wave) * def.dmg, level,
    elite: mods.map((m) => m.id), boss, state: birth > 0 ? 'spawn' : 'idle', stateT: 0, stateDur: birth, attack: -1, statuses: [], stagger: 0, flash: 0, phase: 0, z: 0, hitBy: {}, spawnT: w.time,
    dir: 1, shield: 0, telegraph: undefined, owner: opts.owner ?? 0, barren: opts.barren ?? false,
    _data: def, _tuning: tuning, _mods: mods, role: def.role, promoted,
    baseSpeed: speed, mass: def.mass * (promoted ? p.mass : 1), poiseMax: promoted ? Math.max(def.poise, p.poiseMin) : def.poise, resist: elite ? eliteResist(def, mods) : { ...def.resist },
    poiseGrow: 1, poiseIdle: 0, poiseReset: 0, poiseMul: 1, control: [], chillCapLeft: 0, burstGap: 0, shockGap: 0, wallGap: 0, flinchGap: 0, shatterGap: 0, vulnerable: 0,
    target: 0, targetHold: 0, alert: 0, think: (id % 10) * AI_RULES.thinkEvery * 0.1, _attack: null, _attacks: attacks, attackCds: attacks.map(() => 0),
    aimX: x, aimY: y + 1, aimAngle: Math.PI / 2, aimLocked: false, token: '', slot: -1,
    noAttack: birth + (boss ? 0 : Math.max(AI_RULES.fair.spawnGrace, first)) + (opts.noAttack ?? 0),
    knockX: 0, knockY: 0, knockLeft: 0, knockBy: 0, untargetable: birth > 0, invuln: elite ? ELITE_RULES.introSec : 0,
    boost: { left: 0, speed: 0, damage: 0 }, shieldMax: 0, healGap: 0, lastHitBy: 0, lastHitTag: 'proc', idleT: 0,
    counted: opts.counted ?? (def.role !== 'special' && (tuning.prism ? tuning.prism.countsAsRemaining : true) && opts.origin !== 'boss'), origin: opts.origin,
    xpMul: (opts.xpMul ?? 1) * (promoted ? promotedXp(def) / Math.max(1e-6, def.xp) : 1), lootMul: opts.lootMul ?? 1, summoned: 0, witherLeft: 0, paidHits: 0, _boss: null, age: 0, gone: false,
    goalX: x, goalY: y, goalMul: 0, strafe: 0, strafeDir: rng.chance(0.5) ? 1 : -1, sideT: 0, sideDir: 1, stuckT: 0, stuckX: x, stuckY: y, stuckN: 0,
    slotKind: 0, slotT: 0, reach, slotR: Math.max(radius + ACTIONS.hero.radius + AI_RULES.crowd.gap, reach - AI_RULES.crowd.inset),
    orbitA: rng.range(0, TAU), orbitR: tuning.orbit ? rng.range(tuning.orbit.radius[0], tuning.orbit.radius[1]) : 0, orbitDir: rng.chance(0.5) ? 1 : -1,
    orbitT: tuning.orbit ? rng.range(tuning.orbit.turnEvery[0], tuning.orbit.turnEvery[1]) : 0, lowT: 0,
    dig: 0, digT: 0, aboveT: def.ai === 'burrower' && opts.origin === 'summon' ? 0 : tuning.burrow ? rng.range(tuning.burrow.aboveSec[0], tuning.burrow.aboveSec[1]) : 0,
    run: 1, runT: tuning.flee ? rng.range(tuning.flee.run[0], tuning.flee.run[1]) : 0, trickleT: tuning.flee?.trickleEvery ?? 0, lifeLeft, alone: false,
    dodgeCd: 0, dodgeT: 0, dodgeX: 0, dodgeY: 0, dodgeSeen: 0, settleT: 0,
    atkN: 0, atkNext: 0, atkX0: x, atkY0: y, atkX1: x, atkY1: y, atkAng: 0, atkSweep: 0, atkDist: 0, atkTrail: 0, atkTarget: 0, atkHits: [], atkPts: [],
    teleIds: [], _teles: [], dazed: 0, disT: 0, knockSeen: 0, yieldT: 0, shieldLeft: 0, poiseMulT: 0, lastHp: maxHp, hurtBase: 0, auraSpeed: 0, auraDmg: 0, auraRegen: 0,
    _deaths: deaths, ghost: false, blastBy: 0, sepIn: false, lostT: AI_RULES.target.alertResetSec, warned: false,
  };
  if (opts.popX !== undefined || opts.popY !== undefined) {
    // 튀어나오는 조각: 0.25초 동안 밀려 나간다(벽꽝 없음)
    e.knockX = (opts.popX ?? 0) / 0.25;
    e.knockY = (opts.popY ?? 0) / 0.25;
    e.knockLeft = 0.25;
    e.knockSeen = 0.25;
  }
  clampBody(w, e);
  addEnemy(w, e);
  return e;
}

/* ───────────────────────── 3. 한 단계 ───────────────────────── */

export function stepEnemies(w: SimWorld, dt: number): void {
  const rt = w.foes;
  prepare(w, dt);
  const n = w.enemies.length;
  for (let i = 0; i < n; i++) {
    const e = w.enemies[i];
    if (e.gone || e.hp <= 0) continue;
    if (e.boss) stepBoss(w, e, dt);
    else stepFoe(w, e, dt);
  }
  for (let i = 0; i < rt.ghosts.length; i++) {
    const g = rt.ghosts[i];
    if (stepAttack(w, g, dt)) g.gone = true;
  }
  let k = 0;
  for (let i = 0; i < rt.ghosts.length; i++) if (!rt.ghosts[i].gone) rt.ghosts[k++] = rt.ghosts[i];
  rt.ghosts.length = k;
  stepFx(w, dt);
  separate(w, dt);
}

/** 단계 앞: 공격권 세기, 공격 금지 감지, 남은 적, 오라 */
function prepare(w: SimWorld, dt: number): void {
  const rt = w.foes;
  for (const r of rt.actors.values()) {
    r.used[0] = r.used[1] = r.used[2] = r.used[3] = 0;
    r.waiting = r.waitingNext;
    r.waitingNext = 0;
  }
  // 카드·계속·부활 직후: 켜 둔 예고를 지우고 재사용을 돌려준다
  if (w.attackGrace > rt.graceSeen + 0.25) {
    for (const e of w.enemies) if (e.state === 'windup' && !e.gone) cancelAttack(w, e, 0);
    for (const g of rt.ghosts) {
      clearOwn(g);
      g.gone = true;
    }
  }
  rt.graceSeen = w.attackGrace;
  let counted = 0, others = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    e.auraSpeed = 0;
    e.auraDmg = 0;
    e.auraRegen = 0;
    if (!aliveEnemy(e)) continue;
    if (e.counted) counted++;
    if (e.role !== 'special' && e.role !== 'prism') others++;
    if (e.token !== '' && isCommitted(e) && e.atkTarget !== 0) {
      const ti = TOKEN_INDEX[e.token];
      if (ti >= 0) actorFoes(w, e.atkTarget).used[ti]++;
    }
  }
  rt.counted = counted;
  rt.others = others;
  // 오라: 자신은 빼고 같은 종류는 가장 큰 것 하나
  for (let i = 0; i < w.enemies.length; i++) {
    const s = w.enemies[i];
    if (!aliveEnemy(s) || s._mods.length === 0 || s.state === 'spawn') continue;
    for (const m of s._mods) {
      const aura = m.aura;
      if (!aura) continue;
      const r2 = aura.radius * aura.radius;
      for (let j = 0; j < w.enemies.length; j++) {
        const o = w.enemies[j];
        if (o === s || !aliveEnemy(o) || (o.x - s.x) ** 2 + (o.y - s.y) ** 2 > r2) continue;
        if (aura.speed !== undefined && aura.speed > o.auraSpeed) o.auraSpeed = aura.speed;
        if (aura.damage !== undefined && aura.damage > o.auraDmg) o.auraDmg = aura.damage;
        if (aura.regen !== undefined && aura.regen > o.auraRegen) o.auraRegen = aura.regen;
      }
    }
  }
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    if (e.auraRegen > 0 && aliveEnemy(e) && e.hp < e.maxHp) healEnemy(w, e, e.maxHp * e.auraRegen * dt);
  }
}

/** 모든 적이 함께 쓰는 시계. 사라졌으면 false */
export function tickCommon(w: SimWorld, e: SimEnemy, dt: number): boolean {
  e.age += dt;
  if (e.noAttack > 0) e.noAttack = Math.max(0, e.noAttack - dt);
  if (e.invuln > 0) e.invuln = Math.max(0, e.invuln - dt);
  if (e.targetHold > 0) e.targetHold -= dt;
  if (e.target === 0) e.lostT += dt;
  if (e.alert > 0) e.alert -= dt;
  if (e.yieldT > 0) e.yieldT -= dt;
  if (e.healGap > 0) e.healGap -= dt;
  if (e.dodgeCd > 0) e.dodgeCd -= dt;
  if (e.wallGap > 0) e.wallGap -= dt;
  if (e.lowT > 0) e.lowT -= dt;
  for (let i = 0; i < e.attackCds.length; i++) if (e.attackCds[i] > 0) e.attackCds[i] -= dt;
  if (e.boost.left > 0) {
    e.boost.left -= dt;
    if (e.boost.left <= 0) e.boost.speed = e.boost.damage = 0;
  }
  if (e.shieldLeft > 0) {
    e.shieldLeft -= dt;
    if (e.shieldLeft <= 0) e.shield = e.shieldMax = 0;
  }
  if (e.poiseMulT > 0) {
    e.poiseMulT -= dt;
    if (e.poiseMulT <= 0) e.poiseMul = 1;
  }
  // 피해를 주고받지 않은 시간(생명력이 바뀌면 처음으로)
  if (e.hp !== e.lastHp) {
    e.idleT = 0;
    e.lastHp = e.hp;
  } else e.idleT += dt;
  if (e.witherLeft > 0) {
    e.witherLeft -= dt;
    if (e.witherLeft <= 0) {
      removeEnemy(w, e);
      return false;
    }
  }
  return true;
}

function stepFoe(w: SimWorld, e: SimEnemy, dt: number): void {
  if (!tickCommon(w, e, dt)) return;
  const t = e._tuning;
  if (e.state === 'spawn') {
    e.stateT += dt;
    if (e.stateT >= e.stateDur) {
      e.state = 'idle';
      e.stateT = 0;
      e.untargetable = false;
    }
    return;
  }
  if (lifeClock(w, e, dt)) return;
  checkKnockBreak(w, e);
  if (applyKnock(w, e, dt) || e.gone) return;
  if (disabled(w, e, dt)) return;
  if (t.flee && e.lifeLeft <= t.flee.exitWarn) {
    // 땅을 파며 떠날 준비(맞을 수는 있다)
    e.state = 'burrow';
    e.vx = e.vy = 0;
    return;
  }
  if (hasStatus(e.statuses, 'fear') && !(ACTIONS.exceptions.specialFearImmune && e.role === 'special')) {
    if (e._attack) cancelAttack(w, e, AI_RULES.interrupt.cooldownShare);
    flee(w, e, dt);
    return;
  }
  if (e.dodgeT > 0) {
    e.dodgeT -= dt;
    moveBy(w, e, e.dodgeX * dt, e.dodgeY * dt);
    return;
  }
  if (t.prism) {
    stepPrism(w, e, dt);
    return;
  }
  if (t.orbit) {
    const low = e.lowT > 0 ? 0.35 : 1;
    e.z = e._attack && e.state === 'act' ? 0.3 : t.orbit.bobHeight * low * (0.85 + 0.15 * Math.sin(e.age * 4));
  }
  if (e._attack) {
    const done = stepAttack(w, e, dt);
    if (!done && e.state === 'windup') windupMove(w, e, dt);
    if (!done || e.gone) return;
  }
  if (e.dig > 0 && stepDig(w, e, dt)) return;
  if (t.burrow && e.aboveT > 0) e.aboveT -= dt;
  e.think -= dt;
  if (e.think <= 0) {
    e.think += AI_RULES.thinkEvery;
    think(w, e);
    if (e._attack) return;
  }
  if (e.settleT > 0) e.settleT -= dt;
  followGoal(w, e, dt);
}

/** 황금 토마토·알록달록이의 수명과 골드. 사라졌으면 true */
function lifeClock(w: SimWorld, e: SimEnemy, dt: number): boolean {
  const t = e._tuning;
  const life = t.flee ?? t.prism;
  if (!life) return false;
  if (!e.alone && w.foes.others === 0) {
    e.alone = true;
    e.lifeLeft = Math.min(e.lifeLeft, life.aloneLife);
  }
  e.lifeLeft -= dt;
  if (t.prism && !e.warned && e.lifeLeft <= t.prism.warn) {
    // 떠나기 전 반짝임(그림이 깜빡인다)
    e.warned = true;
    emit(w, { e: 'vfx', name: 'prismWarn', x: e.x, y: e.y, radius: e.radius, dur: t.prism.warn, element: 'lightning' });
  }
  if (t.flee && w.lab.loot && e.state !== 'burrow') {
    e.trickleT -= dt;
    if (e.trickleT <= 0) {
      e.trickleT += t.flee.trickleEvery;
      dropSpec(w, { kind: 'gold', amount: dropGold(w.areaLevel, DROPS.special.normalGold * t.flee.trickleGold, w.band, derived(w, w.hero).goldFind) }, e.x, e.y);
    }
  }
  if (e.lifeLeft <= 0) {
    emit(w, { e: 'vfx', name: t.prism ? 'prismLeave' : 'goldenDig', x: e.x, y: e.y, radius: e.radius, element: 'physical' });
    removeEnemy(w, e);
    return true;
  }
  return false;
}

/* ───────────────────────── 4. 밀림·묶임·공포 ───────────────────────── */

/** 새 밀침이 외우기(돕기·소환)를 끊을 만큼 큰가 */
function checkKnockBreak(w: SimWorld, e: SimEnemy): void {
  if (e.knockLeft > e.knockSeen + 1e-9) {
    const dist = len(e.knockX, e.knockY) * e.knockLeft;
    const a = e._attack;
    if (a && e.state === 'windup' && (a.k === 'buff' || a.k === 'summon') && dist >= AI_RULES.interrupt.knockBreaks) interruptEnemy(w, e);
  }
}

/** 밀리는 중이면 옮기고 true. 빠르게 벽에 닿으면 벽꽝 */
export function applyKnock(w: SimWorld, e: SimEnemy, dt: number): boolean {
  if (e.knockLeft <= 0) {
    e.knockSeen = 0;
    return false;
  }
  const t = Math.min(dt, e.knockLeft);
  const speed = len(e.knockX, e.knockY);
  e.x += e.knockX * t;
  e.y += e.knockY * t;
  e.knockLeft -= t;
  if (clampBody(w, e)) {
    const wall = ACTIONS.poise.wall;
    const by = actorById(w, e.knockBy);
    if (speed >= wall.minSpeed && e.wallGap <= 0 && by) {
      e.wallGap = wall.gap;
      emit(w, { e: 'vfx', name: 'wallBump', x: e.x, y: e.y, radius: e.radius, element: 'physical' });
      shake(w, 0.25);
      addPoise(w, e, wall.stun, by.id);
      if (aliveEnemy(e)) dealFlat(w, e, derived(w, by).weaponAvg * wall.mul, 'physical', { by: by.id, tag: 'proc', depth: 1, cause: newCause(w), x: e.x, y: e.y });
    }
    e.knockLeft = 0;
    endFearAtWall(e);
  }
  if (e.knockLeft <= 0) e.knockX = e.knockY = 0;
  e.knockSeen = e.knockLeft;
  return e.knockLeft > 0 && !e.gone;
}

function endFearAtWall(e: SimEnemy): void {
  if (!ACTIONS.status.fear.wallStops) return;
  const f = findStatus(e.statuses, 'fear');
  if (f) f.left = 0;
}

/** 기절·빙결(상태 모듈)과 벽에 박은 어질어질. 묶였으면 true */
export function disabled(w: SimWorld, e: SimEnemy, dt: number): boolean {
  if (e.dazed > 0) {
    e.dazed -= dt;
    e.vx = e.vy = 0;
    drift(w, e, dt);
    if (e.dazed <= 0 && e.state === 'stunned') setIdle(e);
    return true;
  }
  const byStatus = hasStatus(e.statuses, 'stun') || hasStatus(e.statuses, 'freeze');
  if (byStatus || e.state === 'stunned' || e.state === 'frozen') {
    if (e._attack) cancelAttack(w, e, AI_RULES.interrupt.cooldownShare);
    e.disT += dt;
    e.vx = e.vy = 0;
    drift(w, e, dt);
    // 상태 모듈이 되돌리지 않았으면 걸린 시간이 다한 뒤 일어난다
    if (!byStatus && (e.stateDur > 0 ? e.disT >= e.stateDur + 0.05 : e.disT >= 4)) setIdle(e);
    return e.state === 'stunned' || e.state === 'frozen' || byStatus;
  }
  e.disT = 0;
  return false;
}

/** 스스로 움직이지 못하는 적도 톱니·바람·모래에는 밀린다(07 전장 공통) */
function drift(w: SimWorld, e: SimEnemy, dt: number): void {
  terrainAt(w, e.x, e.y, 'enemy', TERRAIN);
  if (TERRAIN.pushX !== 0 || TERRAIN.pushY !== 0) moveBy(w, e, TERRAIN.pushX * dt, TERRAIN.pushY * dt);
}

/** 모래 커튼의 시야(1 − 어둠). 원거리 공격의 사거리와 원거리 적의 거리 띠에 곱한다 */
const sight = (w: SimWorld): number => clamp(1 - w.darkness, 0.2, 1);
const RANGED_KIND: ReadonlySet<EnemyAttack['k']> = new Set(['shot', 'spiral', 'lob', 'beam']);
const reachOf = (w: SimWorld, a: EnemyAttack): number => (RANGED_KIND.has(a.k) ? a.maxRange * sight(w) : a.maxRange);

function setIdle(e: SimEnemy): void {
  e.state = 'idle';
  e.stateT = 0;
  e.stateDur = 0;
  e.disT = 0;
}

/** 공포: 가장 가까운 영웅에게서 달아난다. 벽에 닿으면 끝난다 */
function flee(w: SimWorld, e: SimEnemy, dt: number): void {
  const a = nearestActor(w, e.x, e.y);
  if (!a) return;
  const dx = e.x - a.x, dy = e.y - a.y, d = len(dx, dy) || 1;
  const sp = moveSpeed(w, e) * ACTIONS.status.fear.speedMul;
  e.state = 'move';
  if (moveBy(w, e, (dx / d) * sp * dt, (dy / d) * sp * dt)) endFearAtWall(e);
  turnFace(e, Math.atan2(dy, dx), dt);
}

/* ───────────────────────── 5. 이동 ───────────────────────── */

/** 웨이브의 마지막 몇 마리(세는 적이 endgame.remaining 이하). 보스는 빼고, 세지 않는 적(보스 소환물·특별)도 뺀다 */
const lastFew = (w: SimWorld, e: SimEnemy): boolean => !e.boss && e.counted && w.foes.counted <= AI_RULES.endgame.remaining;

/** 둔화·바닥·강화·오라·남은 적을 반영한 속도 */
export function moveSpeed(w: SimWorld, e: SimEnemy): number {
  terrainAt(w, e.x, e.y, 'enemy', TERRAIN);
  if (e._data.float) {
    // 떠다니는 적은 바닥(얼음·모래·톱니판)을 타지 않고 바람에만 밀린다
    TERRAIN.moveMul = 1;
    TERRAIN.friction = 1;
    TERRAIN.turn = 0;
  }
  const end = lastFew(w, e) ? AI_RULES.endgame.speedMul : 1;
  const phase = e._boss ? (e._boss._phases[e._boss.phaseIndex]?.speedMul ?? 1) : 1;
  return e.baseSpeed * enemySlowMul(e) * TERRAIN.moveMul * (1 + e.boost.speed + e.auraSpeed) * end * phase;
}

/** 몸을 옮긴다. 벽에 닿으면 true */
export function moveBy(w: SimWorld, e: SimEnemy, dx: number, dy: number): boolean {
  e.x += dx;
  e.y += dy;
  return clampBody(w, e);
}

export function turnFace(e: SimEnemy, angle: number, dt: number): void {
  const max = e._tuning.turnDeg * RAD * dt;
  const d = angleDiff(e.face, angle);
  e.face += clamp(d, -max, max);
  if (e.face > Math.PI) e.face -= TAU;
  else if (e.face < -Math.PI) e.face += TAU;
  const c = Math.cos(e.face);
  if (Math.abs(c) > 0.2) e.dir = c >= 0 ? 1 : -1;
}

/** 정해 둔 자리로 걷는다. 옆걸음·막힘 돌아가기·바닥 미끄러짐·바람을 함께 쓴다 */
export function followGoal(w: SimWorld, e: SimEnemy, dt: number): void {
  if (e.alert > 0 || e.goalMul <= 0 || (hasStatus(e.statuses, 'root') && !e.boss)) {
    e.vx = e.vy = 0;
    if (e.state === 'move') e.state = 'idle';
    faceTarget(w, e, dt);
    return;
  }
  const speed = moveSpeed(w, e) * e.goalMul;
  const fr = TERRAIN.friction;
  let dx = e.goalX - e.x, dy = e.goalY - e.y;
  const d = len(dx, dy);
  let wx = 0, wy = 0;
  if (d > 0.25) {
    dx /= d;
    dy /= d;
    const k = Math.min(1, d / 0.8);
    wx = dx * k;
    wy = dy * k;
  }
  if (e.strafe !== 0) {
    const tgt = actorById(w, e.target);
    if (tgt) {
      const ox = e.x - tgt.x, oy = e.y - tgt.y, od = len(ox, oy) || 1;
      wx += (-oy / od) * e.strafe * e.strafeDir;
      wy += (ox / od) * e.strafe * e.strafeDir;
    }
  }
  if (e.sideT > 0) {
    e.sideT -= dt;
    const a = e.sideDir * AI_RULES.crowd.sidestepDeg * RAD;
    const c = Math.cos(a), s = Math.sin(a);
    const rx = wx * c - wy * s, ry = wx * s + wy * c;
    wx = rx;
    wy = ry;
  }
  const mag = len(wx, wy);
  if (mag > 1) {
    wx /= mag;
    wy /= mag;
  }
  // 얼음에서는 늦게 따라온다
  const blend = Math.min(1, dt * 20 * fr);
  e.vx += (wx * speed - e.vx) * blend;
  e.vy += (wy * speed - e.vy) * blend;
  const hitWall = moveBy(w, e, (e.vx + TERRAIN.pushX) * dt, (e.vy + TERRAIN.pushY) * dt);
  if (hitWall && e.strafe !== 0) e.strafeDir = -e.strafeDir;
  const moving = len(e.vx, e.vy) > 0.3;
  if (e.state === 'idle' || e.state === 'move') e.state = moving ? 'move' : 'idle';
  if (moving && !(e._data.guard && actorById(w, e.target))) turnFace(e, Math.atan2(e.vy, e.vx), dt);
  else faceTarget(w, e, dt);
  if (TERRAIN.turn !== 0) e.face += TERRAIN.turn * dt;
  checkStuck(e, dt, mag > 0.3);
}

function faceTarget(w: SimWorld, e: SimEnemy, dt: number): void {
  const t = actorById(w, e.target);
  if (t) turnFace(e, Math.atan2(t.y - e.y, t.x - e.x), dt);
}

/** 0.6초마다 0.3스터드도 못 갔으면 55도로 돌아가고, 세 번이면 반대로 돈다 */
function checkStuck(e: SimEnemy, dt: number, wanting: boolean): void {
  const s = AI_RULES.crowd.stuck;
  e.stuckT += dt;
  if (e.stuckT < s.every) return;
  e.stuckT = 0;
  const moved = len(e.x - e.stuckX, e.y - e.stuckY);
  e.stuckX = e.x;
  e.stuckY = e.y;
  if (!wanting || moved >= s.minMove || len(e.goalX - e.x, e.goalY - e.y) < 1) {
    e.stuckN = 0;
    return;
  }
  e.stuckN++;
  if (e.stuckN >= s.times) {
    e.sideDir = -e.sideDir;
    e.strafeDir = -e.strafeDir;
    e.stuckN = 0;
  }
  e.sideT = AI_RULES.crowd.sidestepSec;
}

/** 예고 중 이동(부글이 도화선·방패 적). 도화선은 시작 자리에서 끈 길이까지만 */
function windupMove(w: SimWorld, e: SimEnemy, dt: number): void {
  const mul = e._tuning.windupMove;
  const t = actorById(w, e.target);
  if (mul <= 0 || !t || hasStatus(e.statuses, 'root') || e.untargetable) return;
  const dx = t.x - e.x, dy = t.y - e.y, d = len(dx, dy);
  const stop = e.radius + t.radius + 0.2;
  if (d <= stop) return;
  const step = Math.min(d - stop, moveSpeed(w, e) * mul * dt);
  const leash = e._tuning.bomb?.fuseLeash ?? Infinity;
  const nx = e.x + (dx / d) * step, ny = e.y + (dy / d) * step;
  if (len(nx - e.atkX0, ny - e.atkY0) > leash) return;
  moveBy(w, e, nx - e.x, ny - e.y);
}

/* ───────────────────────── 6. 판단(10Hz) ───────────────────────── */

/**
 * 표적을 정한다: 42 안의 가장 가까운 영웅. 3초 유지, 그 뒤 더 가까운 영웅·피해 준 영웅으로 바꾼다.
 * 웨이브의 마지막 몇 마리는 거리 제한 없이 찾는다. 42 밖에 영웅만 있으면 가운데에 서서 웨이브가 끝나지 않았다
 */
export function pickTarget(w: SimWorld, e: SimEnemy, hold: number): SimActor | null {
  const tr = AI_RULES.target;
  const range = lastFew(w, e) ? Infinity : tr.range;
  let cur = actorById(w, e.target);
  if (cur && (!isUp(cur) || len(cur.x - e.x, cur.y - e.y) > range)) cur = undefined;
  if (!cur) {
    const best = nearestActor(w, e.x, e.y, range, true);
    if (best) {
      // 표적을 잃은 지 alertResetSec가 지났으면 다시 놀란다
      if (!e.boss && e.lostT >= tr.alertResetSec) e.alert = tr.alertSec;
      e.lostT = 0;
      setTarget(e, best, hold);
    } else e.target = 0;
    return best;
  }
  if (e.targetHold <= 0) {
    const best = nearestActor(w, e.x, e.y, range, true);
    const dc = len(cur.x - e.x, cur.y - e.y) * cur.aggroMul;
    if (best && best !== cur && len(best.x - e.x, best.y - e.y) * best.aggroMul < dc * tr.switchCloser) {
      setTarget(e, best, hold);
      return best;
    }
    if (e.boss) e.targetHold = hold;
  }
  // 표적이 아닌 영웅에게 많이 맞았으면 그쪽으로
  let other = 0, top = 0, topId = 0;
  for (const key in e.hitBy) {
    const id = Number(key);
    if (id === cur.id) continue;
    const v = e.hitBy[id];
    other += v;
    if (v > top) {
      top = v;
      topId = id;
    }
  }
  if (other - e.hurtBase >= tr.switchOnHurtPct * e.maxHp) {
    const a = actorById(w, topId);
    if (a && isUp(a)) {
      setTarget(e, a, hold);
      return a;
    }
    e.hurtBase = other;
  }
  return cur;
}

function setTarget(e: SimEnemy, a: SimActor, hold: number): void {
  if (e.target !== a.id) e.slot = -1;
  e.target = a.id;
  e.targetHold = hold;
  let other = 0;
  for (const key in e.hitBy) if (Number(key) !== a.id) other += e.hitBy[Number(key)];
  e.hurtBase = other;
}

function think(w: SimWorld, e: SimEnemy): void {
  const t = e._tuning;
  const tgt = pickTarget(w, e, AI_RULES.target.holdSec);
  footprints(w, e);
  if (!tgt) {
    e.slot = -1;
    e.strafe = 0;
    e.goalMul = AI_RULES.target.idleToCenter ? 0.6 : 0;
    e.goalX = 0;
    e.goalY = 0;
    return;
  }
  const d = len(tgt.x - e.x, tgt.y - e.y);
  if (t.dodge && tryDodge(w, e, t.dodge)) return;
  if (e.alert <= 0 && tryAttack(w, e, tgt, d)) return;
  plan(w, e, tgt, d);
}

/** 예고가 0인 공격(발자국): 이동을 멈추지 않고 따로 재사용을 센다 */
function footprints(w: SimWorld, e: SimEnemy): void {
  if (w.attackGrace > 0 || e.noAttack > 0) return;
  const tgt = actorById(w, e.target);
  for (let i = 0; i < e._attacks.length; i++) {
    const a = e._attacks[i];
    if (a.windup > 0 || e.attackCds[i] > 0) continue;
    const d = tgt ? len(tgt.x - e.x, tgt.y - e.y) : Infinity;
    if (d > a.maxRange || (a.minRange !== undefined && d < a.minRange)) continue;
    e.attackCds[i] = a.cooldown;
    if (a.k === 'hazard') placeHazards(w, e, a, e.x, e.y, true);
  }
}

/** 지금 쓸 수 있는 공격 하나를 골라 시작한다 */
function tryAttack(w: SimWorld, e: SimEnemy, tgt: SimActor, d: number): boolean {
  if (e.noAttack > 0 || w.attackGrace > 0 || e.untargetable || e.dig > 0 || e.settleT > 0) return false;
  const rooted = hasStatus(e.statuses, 'root');
  const off = offscreen(w, e.x, e.y);
  const n = Math.min(PICK.length, e._attacks.length);
  let total = 0;
  let wanted = false;
  for (let i = 0; i < n; i++) {
    PICK[i] = 0;
    const a = e._attacks[i];
    if (a.windup <= 0 || e.attackCds[i] > 0 || d > reachOf(w, a) || (a.minRange !== undefined && d < a.minRange)) continue;
    if (rooted && (a.k === 'charge' || a.k === 'leap' || a.k === 'blink')) continue;
    if (off && AI_RULES.fair.offscreenBlocked.includes(a.k)) continue;
    if (!usable(w, e, a, tgt)) continue;
    wanted = true;
    if (!tokenFree(w, e, tokenOf(e, a), tgt)) continue;
    PICK[i] = 1;
    total += a.weight ?? 1;
  }
  if (total <= 0) {
    if (wanted) actorFoes(w, tgt.id).waitingNext++;
    return false;
  }
  let roll = w.rngs.ai.next() * total;
  for (let i = 0; i < n; i++) {
    if (PICK[i] === 0) continue;
    const a = e._attacks[i];
    roll -= a.weight ?? 1;
    if (roll < 0 || i === n - 1) {
      beginAttack(w, e, a, i);
      return true;
    }
  }
  for (let i = n - 1; i >= 0; i--) if (PICK[i] === 1) {
    beginAttack(w, e, e._attacks[i], i);
    return true;
  }
  return false;
}

function offscreen(w: SimWorld, x: number, y: number): boolean {
  const h = w.hero, o = AI_RULES.fair.offscreenHalf;
  return Math.abs(x - h.x) > o.x || Math.abs(y - h.y) > o.y;
}

/** 공격권: 종류마다 동시 수·간격·양보 */
function tokenFree(w: SimWorld, e: SimEnemy, kind: TokenKind, tgt: SimActor): boolean {
  const i = TOKEN_INDEX[kind];
  if (i < 0) return true;
  const r = actorFoes(w, tgt.id);
  const row = tokensAt(w.wave);
  let limit = kind === 'melee' ? row.melee : kind === 'ranged' ? row.ranged : kind === 'heavy' ? row.heavy : row.support;
  if (isEliteLike(e)) limit += AI_RULES.token.eliteExtra;
  const m = AI_RULES.fair.mercy;
  if (tgt.life < tgt.maxLife * m.below) limit -= kind === 'melee' ? m.melee : kind === 'ranged' ? m.ranged : 0;
  if (r.used[i] >= Math.max(1, limit)) return false;
  if (w.time - r.last[i] < AI_RULES.token.gap) return false;
  return !(e.yieldT > 0 && r.waiting > 0);
}

function takeToken(w: SimWorld, e: SimEnemy, kind: TokenKind): void {
  const i = TOKEN_INDEX[kind];
  e.token = kind === 'none' ? '' : kind;
  if (i < 0 || e.target === 0) return;
  const r = actorFoes(w, e.target);
  r.used[i]++;
  r.last[i] = w.time;
}

/** 공격마다의 조건(소환 상한·돕기 대상·돌진 길) */
function usable(w: SimWorld, e: SimEnemy, a: EnemyAttack, tgt: SimActor): boolean {
  switch (a.k) {
    case 'summon': {
      const alive = summonsAlive(w, summonOwner(e), a.enemy);
      const refill = e._tuning.summon?.refillBelow;
      return alive < a.cap && (refill === undefined || alive < refill);
    }
    case 'buff':
      return buffRecipients(w, e, a, false) > 0;
    case 'charge': {
      const c = e._tuning.charge;
      const dx = tgt.x - e.x, dy = tgt.y - e.y, d = len(dx, dy) || 1;
      const reach = Math.min(a.distance, wallDistance(w, e.x, e.y, dx / d, dy / d, e.radius));
      if (reach < Math.min(a.distance, d) * 0.5) return false;
      if (!c) return true;
      return alliesOnPath(w, e, e.x + (dx / d) * reach, e.y + (dy / d) * reach) <= c.clearAllies;
    }
    default:
      return true;
  }
}

function alliesOnPath(w: SimWorld, e: SimEnemy, x1: number, y1: number): number {
  let n = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const o = w.enemies[i];
    if (o === e || !aliveEnemy(o) || o.untargetable) continue;
    if (distToSegment(o.x, o.y, e.x, e.y, x1, y1) < e.radius + o.radius) n++;
  }
  return n;
}

/* ───────────────────────── 7. 자리 ───────────────────────── */

/** AI별로 가려는 자리를 정한다 */
function plan(w: SimWorld, e: SimEnemy, tgt: SimActor, d: number): void {
  const t = e._tuning;
  const endgame = lastFew(w, e);
  const converge = e.idleT >= AI_RULES.endgame.idleSec;
  const bandMul = (endgame ? AI_RULES.endgame.bandMul : 1) * (e.role === 'ranged' ? sight(w) : 1);
  let lo = t.band[0] * bandMul, hi = t.band[1] * bandMul;
  if (converge) {
    lo = 0;
    hi = Math.min(hi, e.reach);
  }
  e.strafe = 0;
  e.goalMul = 1;
  if (t.flee) return planGolden(w, e, tgt);
  if (t.orbit && e.dig === 0) return planOrbit(w, e, tgt, converge);
  if (t.burrow) {
    if (e.aboveT <= 0 && d < moveSpeed(w, e) * t.burrow.speedMul * (t.burrow.maxUnder - 0.75) + 6 && !hasStatus(e.statuses, 'root')) {
      startDig(e);
      return;
    }
    return planMelee(w, e, tgt, d, converge);
  }
  if (t.turret) {
    if (d > t.turret.relocateBeyond && e.baseSpeed > 0) {
      e.goalX = tgt.x;
      e.goalY = tgt.y;
      e.settleT = t.turret.settleSec;
    } else {
      e.goalX = e.x;
      e.goalY = e.y;
      e.goalMul = 0;
    }
    return;
  }
  if (t.bomb) {
    e.goalX = tgt.x;
    e.goalY = tgt.y;
    e.goalMul = d > hi ? 1 : 0.4;
    return;
  }
  if (t.command && !converge) {
    let allies = 0;
    const r2 = t.command.within * t.command.within;
    for (const o of w.enemies) if (o !== e && aliveEnemy(o) && !o.boss && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= r2) allies++;
    if (allies > t.command.alliesAbove) return planBand(w, e, tgt, d, t.command.band[0], t.command.band[1], 2);
  }
  if (t.heal && !converge) {
    const ally = injuredAlly(w, e, t.heal.below);
    if (ally) {
      // 다친 동족의 등 뒤, 영웅에게서는 band 안쪽보다 멀리
      const ax = ally.x - tgt.x, ay = ally.y - tgt.y, ad = len(ax, ay) || 1;
      const back = Math.max(lo - ad, 0) + Math.min(t.heal.stayNear * 0.5, 3);
      e.goalX = ally.x + (ax / ad) * back;
      e.goalY = ally.y + (ay / ad) * back;
      return;
    }
  }
  if (t.slot === 'melee') return planMelee(w, e, tgt, d, converge);
  if (converge) return planGather(w, e, tgt, d, hi, endgame);
  if (t.slot === 'ranged') return planBand(w, e, tgt, d, lo, hi, 2);
  return planBand(w, e, tgt, d, lo, hi, 0);
}

/** 공격을 낼 수 있는 가장 가까운 거리(예고가 있는 공격의 최소 사거리 중 가장 짧은 것) */
function nearestReach(e: SimEnemy): number {
  let near = Infinity;
  for (const a of e._attacks) if (a.windup > 0) near = Math.min(near, a.minRange ?? 0);
  return near === Infinity ? 0 : near;
}

/**
 * 모이는 중에 서 있는 자리에서 공격할 수 없는가. 그대로 서 있으면 웨이브가 끝나지 않는다.
 * - 영웅 화면 밖이라 예고가 있는 공격이 모두 막혔다(동료를 겨눈 돌진·사격 적이 화면 밖에 선 경우)
 * - 마지막 몇 마리인데 준비된 공격이 있어도 이번 판단에서 쓰지 못했다(길이 막힌 돌진·공격권)
 * 공격 금지·놀람 중에는 기다린다
 */
function stalled(w: SimWorld, e: SimEnemy, endgame: boolean): boolean {
  if (e.noAttack > 0 || w.attackGrace > 0 || e.alert > 0) return false;
  const off = offscreen(w, e.x, e.y);
  let open = false, ready = false;
  for (let i = 0; i < e._attacks.length; i++) {
    const a = e._attacks[i];
    if (a.windup <= 0) continue;
    if (!off || !AI_RULES.fair.offscreenBlocked.includes(a.k)) open = true;
    if (e.attackCds[i] <= 0) ready = true;
  }
  return !open || (endgame && ready);
}

/**
 * 모이기(근접이 아닌 적, 6초 무피해): 줄어든 유지 거리(hi: 남은 적이 적으면 60%, 닿는 거리 이하)까지 곧장 다가가 선다.
 * 근접 자리는 쓰지 않는다(자리 반경이 유지 거리 그대로라 줄인 거리보다 멀리 섰다).
 * 서도 공격할 수 없거나 마지막 몇 마리인데 두 배 시간 동안 피해가 없으면 더 다가간다.
 * 그때도 최소 사거리(돌진 2스터드)보다는 붙지 않는다. 화면 밖이라 어차피 공격할 수 없으면 몸이 닿을 때까지 간다
 */
function planGather(w: SimWorld, e: SimEnemy, tgt: SimActor, d: number, hi: number, endgame: boolean): void {
  releaseSlot(w, e);
  const near = offscreen(w, e.x, e.y) ? 0 : nearestReach(e);
  if (d < near) {
    // 너무 붙었다: 최소 사거리 밖으로 물러나 공격할 거리를 잡는다
    const ox = e.x - tgt.x, oy = e.y - tgt.y, od = len(ox, oy) || 1;
    e.goalX = tgt.x + (ox / od) * (near + 0.6);
    e.goalY = tgt.y + (oy / od) * (near + 0.6);
    e.goalMul = e._tuning.backMul;
    return;
  }
  e.goalX = tgt.x;
  e.goalY = tgt.y;
  const press = (endgame && e.idleT >= AI_RULES.endgame.idleSec * 2) || stalled(w, e, endgame);
  if (d <= (press ? near + 0.3 : hi)) e.goalMul = 0;
}

/** 8방향 근접 자리. 자리가 없으면 그 바깥에서 옆으로 돌며 기다린다 */
function planMelee(w: SimWorld, e: SimEnemy, tgt: SimActor, d: number, converge: boolean): void {
  const c = AI_RULES.crowd;
  const r = e.slotR;
  const claim = r + 2 * e.radius + c.claimExtra;
  const slots = actorFoes(w, tgt.id).melee;
  e.slotT -= AI_RULES.thinkEvery;
  if (e.slot >= 0 && (e.slotKind !== 1 || slots[e.slot] !== e.id)) e.slot = -1;
  if (d <= claim && (e.slot < 0 || e.slotT <= 0)) claimSlot(w, e, tgt, slots, r, 1);
  if (e.slot >= 0) {
    const p = slotPoint(w, e, tgt, e.slot, r);
    e.goalX = p.x;
    e.goalY = p.y;
    return;
  }
  if (d > claim || converge) {
    e.goalX = tgt.x;
    e.goalY = tgt.y;
    if (converge && d <= e.reach) e.goalMul = 0;
    return;
  }
  const wait = r + 2 * e.radius + c.waitExtra;
  const ox = e.x - tgt.x, oy = e.y - tgt.y, od = len(ox, oy) || 1;
  e.goalX = tgt.x + (ox / od) * wait;
  e.goalY = tgt.y + (oy / od) * wait;
  e.strafe = c.waitStrafe;
}

/** 거리를 지키는 적. kind 2면 원거리 8방향 자리를 쓴다 */
function planBand(w: SimWorld, e: SimEnemy, tgt: SimActor, d: number, lo: number, hi: number, kind: number): void {
  const t = e._tuning;
  if (kind === 2) {
    const slots = actorFoes(w, tgt.id).ranged;
    const r = (lo + hi) / 2;
    e.slotT -= AI_RULES.thinkEvery;
    if (e.slot >= 0 && (e.slotKind !== 2 || slots[e.slot] !== e.id)) e.slot = -1;
    if (e.slot < 0 || e.slotT <= 0) claimSlot(w, e, tgt, slots, r, 2);
    if (e.slot >= 0 && d >= lo * 0.8) {
      const p = slotPoint(w, e, tgt, e.slot, r);
      e.goalX = p.x;
      e.goalY = p.y;
      e.goalMul = d < lo ? t.backMul : 1;
      if (len(p.x - e.x, p.y - e.y) < 1.5) e.strafe = t.strafeMul * 0.5;
      return;
    }
  }
  let bear = Math.atan2(e.y - tgt.y, e.x - tgt.x);
  bear += spreadOffset(w, e, tgt, bear);
  let want = d;
  if (d < lo) {
    want = lo + 0.5;
    e.goalMul = t.backMul;
  } else if (d > hi) want = hi - 0.5;
  else e.strafe = t.strafeMul;
  e.goalX = tgt.x + Math.cos(bear) * want;
  e.goalY = tgt.y + Math.sin(bear) * want;
  // 구석에 몰리면 벽을 따라 옆으로 빠진다
  if (d < lo && wallDistance(w, e.x, e.y, Math.cos(bear), Math.sin(bear), e.radius) < 2) {
    e.goalX = e.x - Math.sin(bear) * 4 * e.strafeDir;
    e.goalY = e.y + Math.cos(bear) * 4 * e.strafeDir;
  }
}

/** 같은 표적을 향한 동족과 방향을 벌린다(spreadBias) */
function spreadOffset(w: SimWorld, e: SimEnemy, tgt: SimActor, bear: number): number {
  let push = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const o = w.enemies[i];
    if (o === e || o.target !== tgt.id || !aliveEnemy(o)) continue;
    const ob = Math.atan2(o.y - tgt.y, o.x - tgt.x);
    const diff = angleDiff(ob, bear);
    if (Math.abs(diff) < 0.6) push += (diff >= 0 ? 1 : -1) * (0.6 - Math.abs(diff));
  }
  return clamp(push, -0.6, 0.6) * AI_RULES.crowd.spreadBias;
}

const PT = { x: 0, y: 0 };
function slotPoint(w: SimWorld, e: SimEnemy, tgt: SimActor, slot: number, r: number): { x: number; y: number } {
  const lim = w.halfSize - e.radius;
  PT.x = clamp(tgt.x + BX[slot] * r, -lim, lim);
  PT.y = clamp(tgt.y + BY[slot] * r, -lim, lim);
  return PT;
}

/** 빈 자리 가운데 가까운 것. 옆·뒤(flank)와 뒤의 원거리 동족 가리기(coverAllies)를 무게로 더한다 */
function claimSlot(w: SimWorld, e: SimEnemy, tgt: SimActor, slots: number[], r: number, kind: number): void {
  const t = e._tuning;
  const backX = -Math.cos(tgt.aimAngle), backY = -Math.sin(tgt.aimAngle);
  let coverX = 0, coverY = 0;
  if (t.guard && t.guard.coverAllies > 0) {
    let best = Infinity;
    for (const o of w.enemies) {
      if (o === e || !aliveEnemy(o) || o._tuning.slot !== 'ranged') continue;
      const dd = (o.x - tgt.x) ** 2 + (o.y - tgt.y) ** 2;
      if (dd < best && dd < 400) {
        best = dd;
        const l = Math.sqrt(dd) || 1;
        coverX = (o.x - tgt.x) / l;
        coverY = (o.y - tgt.y) / l;
      }
    }
  }
  let bestI = -1, bestCost = Infinity;
  for (let i = 0; i < SLOTS; i++) {
    const occ = slots[i];
    if (occ !== 0 && occ !== e.id) {
      const o = enemyById(w, occ);
      if (o && aliveEnemy(o) && o.target === tgt.id && o.slot === i && o.slotKind === kind) continue;
      slots[i] = 0;
    }
    const p = slotPoint(w, e, tgt, i, r);
    const px = p.x, py = p.y;
    // 벽에 잘려 닿지 않는 자리는 쓰지 않는다
    if (kind === 1 && len(px - tgt.x, py - tgt.y) > e.reach) continue;
    // 이웃 자리의 몸과 겹치면 쓰지 않는다
    let clash = false;
    for (let k = -1; k <= 1; k += 2) {
      const j = (i + k + SLOTS) % SLOTS;
      const nb = slots[j] !== 0 && slots[j] !== e.id ? enemyById(w, slots[j]) : undefined;
      if (nb && len(tgt.x + BX[j] * r - px, tgt.y + BY[j] * r - py) < (e.radius + nb.radius + AI_RULES.crowd.gap) * 0.85) clash = true;
    }
    if (clash) continue;
    let cost = (px - e.x) ** 2 + (py - e.y) ** 2;
    cost -= t.flank * ((BX[i] * backX + BY[i] * backY + 1) / 2) * r * r * 2;
    if (coverX !== 0 || coverY !== 0) cost -= t.guard!.coverAllies * ((BX[i] * coverX + BY[i] * coverY + 1) / 2) * r * r * 2;
    if (cost < bestCost) {
      bestCost = cost;
      bestI = i;
    }
  }
  if (e.slot >= 0 && slots[e.slot] === e.id) slots[e.slot] = 0;
  e.slotT = AI_RULES.crowd.reclaimSec;
  if (bestI < 0) {
    e.slot = -1;
    e.slotKind = 0;
    return;
  }
  slots[bestI] = e.id;
  e.slot = bestI;
  e.slotKind = kind;
}

function releaseSlot(w: SimWorld, e: SimEnemy): void {
  if (e.slot < 0 || e.target === 0) return;
  const r = w.foes.actors.get(e.target);
  if (r) {
    const arr = e.slotKind === 2 ? r.ranged : r.melee;
    if (arr[e.slot] === e.id) arr[e.slot] = 0;
  }
  e.slot = -1;
  e.slotKind = 0;
}

/** 궤도: 표적 둘레를 돌다 방향을 바꾼다 */
function planOrbit(w: SimWorld, e: SimEnemy, tgt: SimActor, converge: boolean): void {
  const o = e._tuning.orbit!;
  e.orbitT -= AI_RULES.thinkEvery;
  if (e.orbitT <= 0) {
    e.orbitDir = -e.orbitDir;
    e.orbitT = w.rngs.ai.range(o.turnEvery[0], o.turnEvery[1]);
  }
  const r = converge ? Math.min(e.orbitR, 4) : e.orbitR;
  const cur = Math.atan2(e.y - tgt.y, e.x - tgt.x);
  const ahead = cur + e.orbitDir * Math.min(1.2, (moveSpeed(w, e) * 0.5) / Math.max(1, r));
  e.goalX = tgt.x + Math.cos(ahead) * r;
  e.goalY = tgt.y + Math.sin(ahead) * r;
  e.orbitA = cur;
}

/** 알록달록이: 영웅 둘레 반경 4를 초당 1.8라디안으로 돈다. 멀면 속도 안에서 따라붙는다 */
function stepPrism(w: SimWorld, e: SimEnemy, dt: number): void {
  const p = e._tuning.prism!;
  const h = isUp(w.hero) ? w.hero : nearestActor(w, e.x, e.y);
  if (!h) {
    e.vx = e.vy = 0;
    e.state = 'idle';
    return;
  }
  e.target = h.id;
  e.orbitA += p.turnPerSec * dt * e.orbitDir;
  const gx = h.x + Math.cos(e.orbitA) * p.radius, gy = h.y + Math.sin(e.orbitA) * p.radius;
  const dx = gx - e.x, dy = gy - e.y, d = len(dx, dy);
  // 영웅이 달려도 놓치지 않도록 둘레 속도 + 영웅 걸음까지 낸다
  const max = (p.turnPerSec * p.radius + ACTIONS.hero.walkSpeed * ACTIONS.hero.moveMulMax) * dt;
  const k = d > max ? max / d : 1;
  e.vx = (dx * k) / dt;
  e.vy = (dy * k) / dt;
  moveBy(w, e, dx * k, dy * k);
  e.state = 'move';
  turnFace(e, Math.atan2(e.vy, e.vx), dt);
}

/** 황금: 2.2~3.2초 달리고 0.8~1.2초 쉰다. 벽에 몰리면 표적 옆으로 빠진다 */
function planGolden(w: SimWorld, e: SimEnemy, tgt: SimActor): void {
  const f = e._tuning.flee!;
  const rng = w.rngs.ai;
  e.runT -= AI_RULES.thinkEvery;
  if (e.runT <= 0) {
    e.run = e.run === 1 ? 0 : 1;
    e.runT = e.run === 1 ? rng.range(f.run[0], f.run[1]) : rng.range(f.rest[0], f.rest[1]);
  }
  if (e.run === 0) {
    e.goalMul = 0;
    return;
  }
  const d = len(e.x - tgt.x, e.y - tgt.y) || 1;
  const ax = (e.x - tgt.x) / d, ay = (e.y - tgt.y) / d;
  if (f.slipWall && wallDistance(w, e.x, e.y, ax, ay, e.radius) < 4) {
    // 벽에 몰렸다: 벽을 따라 옆으로 빠진다. 그쪽도 막혔으면 반대쪽(표적 옆)으로
    if (wallDistance(w, e.x, e.y, -ay * e.strafeDir, ax * e.strafeDir, e.radius) < 3) e.strafeDir = -e.strafeDir;
    e.goalX = e.x - ay * e.strafeDir * 6;
    e.goalY = e.y + ax * e.strafeDir * 6;
    return;
  }
  e.goalX = e.x + ax * 6;
  e.goalY = e.y + ay * 6;
}

function injuredAlly(w: SimWorld, e: SimEnemy, below: number): SimEnemy | null {
  let best: SimEnemy | null = null, bestD = Infinity;
  const skip = e._tuning.heal?.skipSameKind === true;
  for (const o of w.enemies) {
    if (o === e || !aliveEnemy(o) || o.untargetable || (skip && o.def === e.def) || o.hp >= o.maxHp * below) continue;
    const dd = (o.x - e.x) ** 2 + (o.y - e.y) ** 2;
    if (dd < bestD && dd < 900) {
      bestD = dd;
      best = o;
    }
  }
  return best;
}

/* ───────────────────────── 8. 회피·잠복 ───────────────────────── */

/** 자신을 겨눈 강공격·투사체·장판을 옆으로 피한다 */
function tryDodge(w: SimWorld, e: SimEnemy, dg: NonNullable<AiTuning['dodge']>): boolean {
  if (e.dodgeCd > 0 || e._attack || hasStatus(e.statuses, 'root')) return false;
  let threat = 0, fx = 0, fy = 0;
  if (dg.against.includes('heavy')) {
    for (const a of w.actors) {
      if (!isUp(a) || a.action.kind !== 'heavy' || a.action.fired) continue;
      const dx = e.x - a.x, dy = e.y - a.y, d = len(dx, dy);
      if (d < 9 && Math.abs(angleDiff(a.action.angle, Math.atan2(dy, dx))) < 0.9) {
        threat = a.action.cause;
        fx = Math.cos(a.action.angle);
        fy = Math.sin(a.action.angle);
      }
    }
  }
  if (threat === 0 && dg.against.includes('projectile')) {
    for (const p of w.projectiles) {
      if (p.team !== 'hero' || p.gone) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = len(dx, dy), v = len(p.vx, p.vy);
      if (d < 6 && v > 0 && (dx * p.vx + dy * p.vy) / (d * v) > 0.85) {
        threat = -p.id;
        fx = p.vx / v;
        fy = p.vy / v;
      }
    }
  }
  if (threat === 0 && dg.against.includes('area')) {
    for (const t of w.telegraphs) {
      if (t.team !== 'hero' || t.gone || t.shape !== 'circle') continue;
      const dx = e.x - t.x, dy = e.y - t.y, d = len(dx, dy);
      if (d < t.radius + e.radius) {
        threat = 1e6 + t.id;
        fx = d > 0.01 ? -dy / d : 1;
        fy = d > 0.01 ? dx / d : 0;
      }
    }
  }
  if (threat === 0 || threat === e.dodgeSeen) return false;
  e.dodgeSeen = threat;
  if (!w.rngs.ai.chance(dg.chance)) return false;
  const side = w.rngs.ai.chance(0.5) ? 1 : -1;
  let sx = -fy * side, sy = fx * side;
  if (wallDistance(w, e.x, e.y, sx, sy, e.radius) < dg.distance) {
    sx = -sx;
    sy = -sy;
  }
  e.dodgeT = dg.time;
  e.dodgeX = (sx * dg.distance) / dg.time;
  e.dodgeY = (sy * dg.distance) / dg.time;
  e.dodgeCd = dg.cooldown;
  e.state = 'move';
  return true;
}

function startDig(e: SimEnemy): void {
  e.dig = 1;
  e.digT = e._tuning.burrow!.downSec;
  e.state = 'burrow';
  e.vx = e.vy = 0;
  releaseToken(e);
}

/** 잠복 진행. 이번 단계를 썼으면 true */
function stepDig(w: SimWorld, e: SimEnemy, dt: number): boolean {
  const b = e._tuning.burrow!;
  e.digT -= dt;
  if (e.dig === 1) {
    if (e.digT > 0) return true;
    e.dig = 2;
    e.digT = Math.max(0.2, b.maxUnder - leapWindup(w, e));
    e.untargetable = b.untargetable;
    e.z = -1;
    return true;
  }
  if (e.dig === 3) {
    // 공격 없이 솟는 중
    if (e.digT > 0) return true;
    e.dig = 0;
    surface(e);
    return true;
  }
  const tgt = pickTarget(w, e, AI_RULES.target.holdSec);
  const close = tgt ? len(tgt.x - e.x, tgt.y - e.y) < 1.5 : false;
  if (tgt && !close && e.digT > 0) {
    const dx = tgt.x - e.x, dy = tgt.y - e.y, d = len(dx, dy) || 1;
    const sp = moveSpeed(w, e) * b.speedMul;
    moveBy(w, e, (dx / d) * Math.min(d, sp * dt), (dy / d) * Math.min(d, sp * dt));
    e.state = 'burrow';
    // 흙더미 자취(0.2초마다)
    if (b.trail && w.tick % 12 === e.id % 12) emit(w, { e: 'vfx', name: 'dirtTrail', x: e.x, y: e.y, radius: e.radius, element: 'physical' });
    return true;
  }
  // 발밑에서 멈췄다: 솟는 공격(도약)을 땅속에서 예고한다
  e.dig = 0;
  e.aboveT = w.rngs.ai.range(b.aboveSec[0], b.aboveSec[1]);
  const li = e._attacks.findIndex((a) => a.k === 'leap');
  if (li >= 0 && tgt && e.attackCds[li] <= 0 && w.attackGrace <= 0) {
    beginAttack(w, e, e._attacks[li], li);
    return true;
  }
  e.dig = 3;
  e.digT = b.upSec;
  return true;
}

function leapWindup(w: SimWorld, e: SimEnemy): number {
  const a = e._attacks.find((x) => x.k === 'leap');
  return a ? windupTime(w, e, a) : 0;
}

function surface(e: SimEnemy): void {
  e.untargetable = false;
  e.z = 0;
  if (e.state === 'burrow') setIdle(e);
}

/* ───────────────────────── 9. 공격 ───────────────────────── */

/** 그 공격의 한 타 피해(정예·강화·오라·전장 배율 포함) */
export function attackDamage(w: SimWorld, e: SimEnemy, attack: EnemyAttack): number {
  const mul = attack.k === 'hazard' ? attack.spec.dmg : 'dmg' in attack ? attack.dmg : 0;
  return e.dmg * mul * eliteMul(e, attack) * (1 + e.boost.damage + e.auraDmg) * w.enemyDmgMul;
}
/** 남기는 장판(leaves·trail)의 한 틱 */
function leavesDamage(w: SimWorld, e: SimEnemy, attack: EnemyAttack, spec: { dmg: number }): number {
  return e.dmg * spec.dmg * eliteMul(e, attack) * (1 + e.boost.damage + e.auraDmg) * w.enemyDmgMul;
}
function eliteMul(e: SimEnemy, attack: EnemyAttack): number {
  return isEliteLike(e) ? eliteDmgMul(e._data, attack, e._mods) : 1;
}

export function windupTime(w: SimWorld, e: SimEnemy, a: EnemyAttack): number {
  if (a.windup <= 0) return 0;
  const min = AI_RULES.fair.minWindup;
  if (e.boss) return Math.max(min, bossWindup(a.windup, w.wave));
  // 죽은 자리 예고도 같은 하한을 지킨다(docs/06-enemies.md 공격 규칙 1)
  const slow = w.firstRun && w.wave <= FIRST_RUN.windupUntilWave ? FIRST_RUN.windupMul : 1;
  return Math.max(min, a.windup * slow);
}

/** 공격 하나를 시작한다(예고부터). 보스와 AI가 함께 쓴다 */
export function beginAttack(w: SimWorld, e: SimEnemy, attack: EnemyAttack, index: number): void {
  clearOwn(e);
  e._attack = attack;
  e.attack = index;
  e.state = 'windup';
  e.stateT = 0;
  e.stateDur = windupTime(w, e, attack);
  e.aimLocked = false;
  e.atkN = 0;
  e.atkNext = 0;
  e.atkX0 = e.x;
  e.atkY0 = e.y;
  e.atkDist = 0;
  e.atkTrail = 0;
  e.atkSweep = 0;
  e.atkHits.length = 0;
  e.atkPts.length = 0;
  e.atkTarget = e.target;
  e.vx = e.vy = 0;
  if (index >= 0 && index < e.attackCds.length) {
    const j = e._tuning.jitter;
    e.attackCds[index] = attack.cooldown * (1 + (j > 0 ? (w.rngs.ai.next() * 2 - 1) * j : 0));
  }
  if (!e.ghost) takeToken(w, e, tokenOf(e, attack));
  trackAim(w, e, attack);
  prepareWindup(w, e, attack);
  placeTeles(w, e, attack);
}

/** 진행 중인 공격을 한 단계. 빈틈까지 끝났으면 true */
export function stepAttack(w: SimWorld, e: SimEnemy, dt: number): boolean {
  const a = e._attack;
  if (!a) return true;
  const t = dt * (e.ghost ? 1 : enemySlowMul(e));
  switch (e.state) {
    case 'windup': {
      e.stateT += t;
      if (!e.aimLocked) {
        trackAim(w, e, a);
        if (e.stateT >= e.stateDur * e._tuning.lockAt) lockAim(w, e, a);
      }
      if (releaseFar(w, e, a)) return true;
      if (a.k === 'charge' && e._tuning.charge && !e.ghost) chargeShake(w, e, e._tuning.charge.shake * Math.sin(e.stateT * 60));
      if (e.stateT >= e.stateDur) {
        if (!e.aimLocked) lockAim(w, e, a);
        startAct(w, e, a);
        if (e._attack !== a) return true;
      } else {
        faceAim(e, dt);
        placeTeles(w, e, a);
      }
      return false;
    }
    case 'act':
      e.stateT += t;
      actStep(w, e, a, t);
      if (e._attack !== a) return true;
      if (e.state === 'act' && e.stateT >= e.stateDur) startRecover(w, e, a);
      else if (e.state === 'act') placeTeles(w, e, a);
      return e._attack !== a;
    case 'recover':
      e.stateT += t;
      if (e.stateT >= e.stateDur) {
        endAttack(e);
        return true;
      }
      return false;
    default:
      return true;
  }
}

/** 표적이 너무 멀어진 근접 예고는 공격권을 돌려주고 접는다 */
function releaseFar(w: SimWorld, e: SimEnemy, a: EnemyAttack): boolean {
  if (e.boss || e.ghost || e.token !== 'melee') return false;
  const t = actorById(w, e.atkTarget);
  if (t && isUp(t) && len(t.x - e.x, t.y - e.y) <= a.maxRange + AI_RULES.token.releaseDist) return false;
  cancelAttack(w, e, 0);
  if (e.attack >= 0 && e.attack < e.attackCds.length) e.attackCds[e.attack] = Math.min(e.attackCds[e.attack], AI_RULES.thinkEvery * 3);
  return true;
}

function faceAim(e: SimEnemy, dt: number): void {
  turnFace(e, e.aimAngle, dt);
}

/** 예고 동안 조준점이 표적을 따라간다(움직이는 표적 앞을 lead만큼) */
function trackAim(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  const t = actorById(w, e.atkTarget) ?? actorById(w, e.target);
  if (!t || !isUp(t)) return;
  const d = len(t.x - e.x, t.y - e.y);
  const travel = a.k === 'lob' ? a.delay : a.k === 'leap' ? a.time : a.k === 'shot' || a.k === 'spiral' ? d / a.speed : a.k === 'charge' ? d / a.speed : a.k === 'hazard' ? a.delay : 0;
  const lead = e._tuning.lead * Math.min(1, travel);
  e.aimX = t.x + t.vx * lead;
  e.aimY = t.y + t.vy * lead;
  const lim = w.halfSize - 0.5;
  e.aimX = clamp(e.aimX, -lim, lim);
  e.aimY = clamp(e.aimY, -lim, lim);
  if (len(e.aimX - e.x, e.aimY - e.y) > 0.05) e.aimAngle = Math.atan2(e.aimY - e.y, e.aimX - e.x);
}

/** 방향과 착탄점을 고정한다 */
function lockAim(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  e.aimLocked = true;
  switch (a.k) {
    case 'beam':
      e.atkAng = e.aimAngle - (a.sweepDeg * RAD) / 2;
      e.atkSweep = a.sweepDeg * RAD;
      return;
    case 'charge': {
      const cx = Math.cos(e.aimAngle), cy = Math.sin(e.aimAngle);
      e.atkDist = Math.min(a.distance, wallDistance(w, e.x, e.y, cx, cy, e.radius));
      return;
    }
    case 'leap':
      landSpot(w, e);
      return;
    case 'blink':
      // 등 뒤는 고정 순간의 등을 본다. 멀리·무작위는 예고를 시작할 때 정한 자리 그대로
      if (a.toward === 'player') blinkSpot(w, e, a);
      return;
    default:
  }
}

/** 예고를 시작할 때 미리 정해 둘 것(소환 자리) */
function prepareWindup(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  if (a.k === 'summon') {
    const n = Math.max(0, Math.min(a.count, a.cap - summonsAlive(w, summonOwner(e), a.enemy)));
    const rng = w.rngs.ai;
    for (let i = 0; i < n; i++) {
      const ang = rng.range(0, TAU), r = a.radius > 0 ? rng.range(a.radius * 0.5, a.radius) : 0;
      const lim = w.halfSize - 1.5;
      e.atkPts.push(clamp(e.x + Math.cos(ang) * r, -lim, lim), clamp(e.y + Math.sin(ang) * r, -lim, lim));
    }
  } else if (a.k === 'wall') {
    wallPlan(w, e, a);
  } else if (a.k === 'blink') {
    blinkSpot(w, e, a);
  } else if (a.k === 'leap') {
    landSpot(w, e);
  }
}

function startAct(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  clearOwn(e);
  if (a.k === 'charge') chargeShake(w, e, 0);
  e.state = 'act';
  e.stateT = 0;
  e.atkN = 0;
  e.atkNext = 0;
  e.atkX0 = e.x;
  e.atkY0 = e.y;
  e.face = e.aimAngle;
  switch (a.k) {
    case 'bite': {
      e.stateDur = RULE.biteAct;
      const reach = a.range + (a.lunge ?? 0);
      const arc = a.arcDeg * RAD;
      for (const t of w.actors) if (actorInArc(t, e.x, e.y, e.aimAngle, arc, reach)) hurt(w, e, t, attackDamage(w, e, a), 'physical', 'bite', e.x, e.y, 0, a.status);
      emitVfx(w, 'bite', e.x, e.y, e.aimAngle, reach, 'physical');
      e.atkDist = lungeRoom(w, e, a.lunge ?? 0);
      return;
    }
    case 'shot':
      e.stateDur = Math.max(RULE.instantAct, ((a.bursts ?? 1) - 1) * (a.burstGap ?? 0) + 0.05);
      return;
    case 'spiral':
      e.stateDur = Math.max(RULE.instantAct, (a.shots - 1) * a.gap + 0.05);
      return;
    case 'lob':
      e.stateDur = RULE.instantAct;
      throwLobs(w, e, a);
      return;
    case 'charge':
      e.stateDur = Math.max(0.05, e.atkDist / a.speed);
      e.untargetable = false;
      addTele(w, e, 'line', e.x, e.y, elementOf(a));
      emitLine(w, 'dash', e.x, e.y, e.x + Math.cos(e.aimAngle) * e.atkDist, e.y + Math.sin(e.aimAngle) * e.atkDist, a.width, e.stateDur, 'physical');
      return;
    case 'nova': {
      e.stateDur = 0.1 + Math.max(0, a.rings - 1) * a.ringGap;
      novaRings(w, e, a, e.x, e.y);
      return;
    }
    case 'leap':
      e.stateDur = a.time;
      e.untargetable = e.untargetable || (e._tuning.leap?.airborneImmune ?? false);
      addTele(w, e, 'circle', e.atkX1, e.atkY1, 'physical');
      return;
    case 'beam':
    case 'cone':
      e.stateDur = a.duration;
      addTele(w, e, a.k === 'beam' ? 'line' : 'arc', e.x, e.y, a.element);
      return;
    case 'hazard':
      e.stateDur = RULE.instantAct;
      placeHazards(w, e, a, e.aimX, e.aimY, false);
      return;
    case 'summon':
      e.stateDur = RULE.instantAct;
      doSummon(w, e, a);
      return;
    case 'buff':
      e.stateDur = RULE.instantAct;
      buffRecipients(w, e, a, true);
      emitVfx(w, 'buff', e.x, e.y, 0, a.radius, buffElement(a));
      return;
    case 'wall':
      e.stateDur = RULE.instantAct;
      startWall(w, e, a);
      return;
    case 'blink': {
      // 나타날 자리 예고가 markSec 이상 보이도록, 예고 뒤에 모자란 만큼 사라져 있는다
      const markSec = e._tuning.blink?.markSec ?? RULE.vanishMin;
      const seen = windupTime(w, e, a) * (1 - e._tuning.lockAt);
      e.stateDur = Math.max(RULE.vanishMin, markSec - seen);
      e.untargetable = true;
      emitVfx(w, 'blink', e.x, e.y, 0, e.radius, 'physical');
      addTele(w, e, 'circle', e.atkX1, e.atkY1, 'physical');
      return;
    }
  }
}

function actStep(w: SimWorld, e: SimEnemy, a: EnemyAttack, dt: number): void {
  switch (a.k) {
    case 'bite': {
      // 물기 전진: 영웅 몸 앞에서 멈춘다
      if (e.atkDist > 0) {
        const step = Math.min(e.atkDist, (e.atkDist / RULE.biteAct) * dt + 1e-6);
        moveBy(w, e, Math.cos(e.aimAngle) * step, Math.sin(e.aimAngle) * step);
        e.atkDist -= step;
      }
      return;
    }
    case 'shot': {
      const bursts = a.bursts ?? 1, gap = a.burstGap ?? 0;
      while (e.atkN < bursts && e.stateT >= e.atkN * gap) {
        if (e.atkN > 0) {
          // 매번 다시 겨눈다
          const t = actorById(w, e.atkTarget);
          if (t && isUp(t)) e.aimAngle = Math.atan2(t.y - e.y, t.x - e.x);
        }
        fireVolley(w, e, a, e.aimAngle);
        e.atkN++;
      }
      return;
    }
    case 'spiral': {
      while (e.atkN < a.shots && e.stateT >= e.atkN * a.gap) {
        const base = e.aimAngle + e.atkN * a.turnDeg * RAD;
        for (let k = 0; k < a.arms; k++) shoot(w, e, a, base + (k * TAU) / a.arms, a.speed, a.radius, a.life, attackDamage(w, e, a), a.element, a.vfx ?? 'spiral', 0, undefined);
        e.atkN++;
      }
      return;
    }
    case 'charge':
      chargeStep(w, e, a, dt);
      return;
    case 'leap': {
      const k = clamp(e.stateT / Math.max(1e-6, e.stateDur), 0, 1);
      const nx = e.atkX0 + (e.atkX1 - e.atkX0) * k, ny = e.atkY0 + (e.atkY1 - e.atkY0) * k;
      e.x = nx;
      e.y = ny;
      clampBody(w, e);
      e.z = e.dig === 0 && e._tuning.burrow ? 0 : 4 * k * (1 - k) * Math.min(4, 1 + a.time * 3);
      if (e.stateT >= e.stateDur) land(w, e, a);
      return;
    }
    case 'beam': {
      const n = Math.max(1, Math.round(a.duration / a.tick));
      while (e.atkN < n && e.stateT >= e.atkN * a.tick) {
        const ang = e.atkAng + e.atkSweep * clamp(e.stateT / a.duration, 0, 1);
        const x1 = e.x + Math.cos(ang) * a.length, y1 = e.y + Math.sin(ang) * a.length;
        for (const t of w.actors) if (actorOnSegment(t, e.x, e.y, x1, y1, a.width / 2)) hurt(w, e, t, attackDamage(w, e, a), a.element, 'beam', e.x, e.y, 0, undefined);
        emitLine(w, 'beam', e.x, e.y, x1, y1, a.width, a.tick, a.element);
        e.atkN++;
      }
      e.face = e.atkAng + e.atkSweep * clamp(e.stateT / a.duration, 0, 1);
      return;
    }
    case 'cone': {
      const n = Math.max(1, Math.round(a.duration / a.tick));
      while (e.atkN < n && e.stateT >= e.atkN * a.tick) {
        for (const t of w.actors) if (actorInArc(t, e.x, e.y, e.aimAngle, a.arcDeg * RAD, a.range)) hurt(w, e, t, attackDamage(w, e, a), a.element, 'cone', e.x, e.y, 0, a.status);
        emitVfx(w, 'breath', e.x, e.y, e.aimAngle, a.range, a.element);
        e.atkN++;
      }
      return;
    }
    case 'blink':
      if (e.stateT >= e.stateDur) appear(w, e);
      return;
    default:
  }
}

function startRecover(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  clearOwn(e);
  e.state = 'recover';
  e.stateT = 0;
  e.stateDur = a.recover;
  e.untargetable = e.dig === 2 ? e.untargetable : false;
  if (e.z > 0 && !e._tuning.orbit) e.z = 0;
  // 돌진은 지나친 뒤 표적을 다시 보기까지 더 멈춘다
  if (a.k === 'charge' && e._tuning.charge) e.alert = Math.max(e.alert, a.recover + e._tuning.charge.overshootSec);
  if (e._tuning.orbit) e.lowT = e._tuning.orbit.lowSec;
  if (e.boss && !e.ghost) onBossRecover(w, e, a);
  const bomb = e._tuning.bomb;
  if (bomb && bomb.selfDestruct && !e.ghost && (a.k === 'nova' || a.k === 'summon')) selfDestruct(w, e, bomb.skipOnDeath);
  else if (e.ghost && e.stateDur <= 0) endAttack(e);
}

function endAttack(e: SimEnemy): void {
  clearOwn(e);
  e._attack = null;
  e.token = '';
  e.vulnerable = 0;
  if (e.state === 'windup' || e.state === 'act' || e.state === 'recover') setIdle(e);
}

function releaseToken(e: SimEnemy): void {
  e.token = '';
}

/** 공격을 접는다. share: 재사용에서 돌아가는 비율(0이면 재사용을 그대로 둔다) */
export function cancelAttack(_w: SimWorld, e: SimEnemy, share: number): void {
  const a = e._attack;
  if (!a) return;
  if (share > 0 && e.attack >= 0 && e.attack < e.attackCds.length) e.attackCds[e.attack] = a.cooldown * share;
  if (share === 0 && e.state === 'windup' && e.attack >= 0 && e.attack < e.attackCds.length) e.attackCds[e.attack] = Math.min(e.attackCds[e.attack], 0.5);
  clearOwn(e);
  e._attack = null;
  e.token = '';
  e.vulnerable = 0;
  if (e.state === 'act' && a.k === 'leap') {
    e.z = 0;
    e.untargetable = false;
  }
  if (a.k === 'blink' && e.state === 'act') appearHere(e);
  if (e.state === 'windup' || e.state === 'act' || e.state === 'recover') setIdle(e);
  if (e.dig === 0 && e.z < 0) surface(e);
}

/** 기절·빙결·공포·밀치기로 공격이 끊긴다. 공중·땅속이면 끊기지 않는다 */
export function interruptEnemy(w: SimWorld, e: SimEnemy): void {
  if (e.gone || !e._attack) return;
  if (e.state === 'act' && (e._attack.k === 'leap' || e._attack.k === 'blink') && e.untargetable) return;
  cancelAttack(w, e, AI_RULES.interrupt.cooldownShare);
}

/* ───────────────────────── 10. 공격의 실행 ───────────────────────── */

function hurt(w: SimWorld, src: SimEnemy, a: SimActor, amount: number, element: Element, kind: AttackKind, x: number, y: number, knock: number, status: readonly StatusApply[] | undefined): void {
  if (!(amount > 0) && !status) return;
  const out = hurtActor(w, a, { amount, element, attack: kind, source: src.id, x, y, level: src.level, knock: knock > 0 ? knock : undefined, status });
  if (out === 'hit' || out === 'blocked') {
    src.idleT = 0;
    src.yieldT = AI_RULES.token.courtesySec;
  }
}

function emitVfx(w: SimWorld, name: string, x: number, y: number, angle: number, radius: number, element: Element): void {
  emit(w, { e: 'vfx', name, x, y, angle, radius, element });
}
/** 선 모양 연출(광선·돌진): 두 끝과 이어지는 시간 */
function emitLine(w: SimWorld, name: string, x: number, y: number, x2: number, y2: number, width: number, dur: number, element: Element): void {
  emit(w, { e: 'vfx', name, x, y, x2, y2, angle: Math.atan2(y2 - y, x2 - x), radius: width / 2, dur, element });
}

/** 물기 전진: 영웅 몸 앞과 벽까지 */
function lungeRoom(w: SimWorld, e: SimEnemy, lunge: number): number {
  if (lunge <= 0 || hasStatus(e.statuses, 'root')) return 0;
  const cx = Math.cos(e.aimAngle), cy = Math.sin(e.aimAngle);
  let room = Math.min(lunge, wallDistance(w, e.x, e.y, cx, cy, e.radius));
  for (const a of w.actors) {
    if (!isUp(a)) continue;
    const dx = a.x - e.x, dy = a.y - e.y, along = dx * cx + dy * cy;
    if (along <= 0) continue;
    const side = Math.abs(dx * cy - dy * cx), reach = a.radius + e.radius;
    if (side >= reach) continue;
    room = Math.min(room, Math.max(0, along - Math.sqrt(reach * reach - side * side) - 0.1));
  }
  return room;
}

function fireVolley(w: SimWorld, e: SimEnemy, a: Atk<'shot'>, base: number): void {
  const dmg = attackDamage(w, e, a);
  const homing = (a.homingDeg ?? 0) * RAD;
  for (let i = 0; i < a.count; i++) shoot(w, e, a, shotAngle(a, base, i), a.speed, a.radius, a.life, dmg, a.element, a.vfx ?? 'shot', homing, a.status);
}

function shotAngle(a: Atk<'shot'>, base: number, i: number): number {
  if (a.count <= 1) return base;
  if (a.spreadDeg >= 360) return base + (i * TAU) / a.count;
  return base + (i - (a.count - 1) / 2) * ((a.spreadDeg * RAD) / (a.count - 1));
}

function shoot(w: SimWorld, e: SimEnemy, a: EnemyAttack, ang: number, speed: number, radius: number, life: number, dmg: number, element: Element, vfx: string, homing: number, status: readonly StatusApply[] | undefined): void {
  const off = e.radius * 0.8;
  spawnEnemyShot(w, {
    owner: e.id, x: e.x + Math.cos(ang) * off, y: e.y + Math.sin(ang) * off, angle: ang, speed, radius, life, element, vfx, dmg, attack: a.k === 'spiral' ? 'spiral' : 'shot',
    homing: homing > 0 ? homing : undefined, target: homing > 0 ? e.atkTarget : undefined, status,
  });
}

/** 포물선: 첫 발은 조준점, 나머지는 spread 안. delay 뒤 떨어진다 */
function throwLobs(w: SimWorld, e: SimEnemy, a: Atk<'lob'>): void {
  const rng = w.rngs.ai;
  const lim = w.halfSize - 0.5;
  const dmg = attackDamage(w, e, a);
  const leavesDmg = a.leaves ? leavesDamage(w, e, a, a.leaves) : 0;
  for (let i = 0; i < a.count; i++) {
    let x = e.aimX, y = e.aimY;
    if (i > 0 && a.spread > 0) {
      const ang = rng.range(0, TAU), r = rng.range(a.spread * 0.35, a.spread);
      x = clamp(x + Math.cos(ang) * r, -lim, lim);
      y = clamp(y + Math.sin(ang) * r, -lim, lim);
    }
    const at = spacedTime(w, x, y, a.radius, w.time + a.delay);
    const fx = newFx(w, 'land', e, x, y, at);
    fx.r1 = a.radius;
    fx.dmg = dmg;
    fx.element = a.element;
    fx.attack = 'lob';
    fx._status = a.status ?? null;
    fx.leaves = a.leaves ?? null;
    fx.leavesDmg = leavesDmg;
    fx.vfx = a.vfx ?? 'lob';
    fxTele(w, fx, 'circle', a.radius, 0, at - w.time);
  }
  emitVfx(w, a.vfx ?? 'lob', e.x, e.y, e.aimAngle, len(e.aimX - e.x, e.aimY - e.y), a.element);
}

/** 같은 자리에 겹치는 착탄 예고는 0.3초 이상 벌린다 */
function spacedTime(w: SimWorld, x: number, y: number, r: number, at: number): number {
  const gap = AI_RULES.fair.telegraphGap;
  let t = at;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const tg of w.telegraphs) {
      if (tg.gone || tg.team !== 'enemy' || (tg.shape !== 'circle' && tg.shape !== 'ring')) continue;
      if (len(tg.x - x, tg.y - y) >= tg.radius + r) continue;
      const end = w.time + (tg.dur - tg.t);
      if (Math.abs(end - t) < gap) {
        t = end + gap;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return t;
}

/** 파동: safeInner부터 radius까지 rings개 띠를 안에서 밖으로 ringGap마다 */
function novaRings(w: SimWorld, e: SimEnemy, a: Atk<'nova'>, x: number, y: number): void {
  const inner = a.safeInner ?? 0;
  const rings = Math.max(1, a.rings);
  const width = (a.radius - inner) / rings;
  const dmg = attackDamage(w, e, a);
  for (let k = 0; k < rings; k++) {
    const r0 = inner + k * width, r1 = inner + (k + 1) * width;
    if (k === 0) {
      ringHit(w, e, x, y, r0, r1, dmg, a.element, a.status ?? null);
      continue;
    }
    const fx = newFx(w, 'ring', e, x, y, w.time + k * a.ringGap);
    fx.r0 = r0;
    fx.r1 = r1;
    fx.dmg = dmg;
    fx.element = a.element;
    fx.attack = 'nova';
    fx._status = a.status ?? null;
    fxTele(w, fx, 'ring', r1, r0, k * a.ringGap);
  }
  if (e._tuning.bomb && e._tuning.bomb.blastEnemyPct > 0) bomberBlast(w, e, x, y, a.radius, a.element);
}

function ringHit(w: SimWorld, src: SimEnemy, x: number, y: number, r0: number, r1: number, dmg: number, element: Element, status: readonly StatusApply[] | null): void {
  for (const t of w.actors) {
    if (!isUp(t)) continue;
    const d = len(t.x - x, t.y - y), half = t.radius * 0.5;
    if (d + half >= r0 && d - half <= r1) hurt(w, src, t, dmg, element, 'nova', x, y, 0, status ?? undefined);
  }
  emitVfx(w, 'nova', x, y, 0, r1, element);
  if (r1 >= 8) shake(w, 0.3);
}

/** 부글이의 폭발: 다른 적 6까지 최대 생명력 40%(정예·보스 1/4), 전장 물체 */
function bomberBlast(w: SimWorld, e: SimEnemy, x: number, y: number, radius: number, element: Element): void {
  const b = e._tuning.bomb!;
  blastObjects(w, x, y, radius);
  const buf = takeBuf();
  enemiesInCircle(w, x, y, radius, buf);
  sortNearest(buf, x, y);
  const by = e.lastHitBy !== 0 ? e.lastHitBy : e.blastBy !== 0 ? e.blastBy : (nearestActor(w, x, y)?.id ?? 0);
  const cause = newCause(w);
  let n = 0;
  for (let i = 0; i < buf.length && n < b.blastEnemyMax; i++) {
    const o = buf[i];
    if (o === e || o.id === e.id || !aliveEnemy(o)) continue;
    n++;
    const tough = o.boss || isEliteLike(o) ? RULE.blastToughMul : 1;
    dealFlat(w, o, o.maxHp * b.blastEnemyPct * tough, element, { by, tag: 'proc', depth: 1, cause, x, y });
  }
  giveBuf(buf);
}

/** 도약의 착지점: 고정한 조준점, 동족과 landGap만큼 비켜 앉는다 */
function landSpot(w: SimWorld, e: SimEnemy): void {
  let x = e.aimX, y = e.aimY;
  const gap = e._tuning.leap?.landGap ?? 0;
  if (gap > 0) {
    for (const o of w.enemies) {
      if (o === e || !aliveEnemy(o) || o.untargetable) continue;
      const dx = x - o.x, dy = y - o.y, d = len(dx, dy), need = gap + o.radius;
      if (d < need) {
        const k = d > 0.01 ? need / d : 0;
        x = o.x + (d > 0.01 ? dx * k : need);
        y = o.y + (d > 0.01 ? dy * k : 0);
      }
    }
  }
  const lim = w.halfSize - e.radius;
  e.atkX1 = clamp(x, -lim, lim);
  e.atkY1 = clamp(y, -lim, lim);
}

function land(w: SimWorld, e: SimEnemy, a: Atk<'leap'>): void {
  e.z = 0;
  e.untargetable = false;
  const dmg = attackDamage(w, e, a);
  for (const t of w.actors) if (actorInCircle(t, e.x, e.y, a.radius, 0.5)) hurt(w, e, t, dmg, 'physical', 'leap', e.x, e.y, 0, undefined);
  if (a.leaves) spawnHazard(w, e.id, e.x, e.y, a.leaves, leavesDamage(w, e, a, a.leaves), 0, 'hazard');
  emitVfx(w, 'land', e.x, e.y, 0, a.radius, 'physical');
  if (a.radius >= 4) shake(w, 0.35);
  e.vulnerable = e._tuning.leap?.landVulnerable ?? 0;
  e.stateT = e.stateDur;
}

/** 돌진 예고 중 옆으로 떤다(charge.shake). 지난 단계의 흔들림(atkSweep)을 빼고 새 흔들림을 더한다 */
function chargeShake(w: SimWorld, e: SimEnemy, off: number): void {
  const delta = off - e.atkSweep;
  e.atkSweep = off;
  if (delta !== 0) moveBy(w, e, -Math.sin(e.aimAngle) * delta, Math.cos(e.aimAngle) * delta);
}

function chargeStep(w: SimWorld, e: SimEnemy, a: Atk<'charge'>, dt: number): void {
  const cx = Math.cos(e.aimAngle), cy = Math.sin(e.aimAngle);
  const left = e.atkDist - len(e.x - e.atkX0, e.y - e.atkY0);
  // 물에 잠긴 바닥에서는 돌진도 느려진다. 정한 거리는 끝까지 간다
  terrainAt(w, e.x, e.y, 'enemy', TERRAIN);
  const speed = a.speed * (e._data.float ? 1 : TERRAIN.moveMul);
  const step = Math.min(Math.max(0, left), speed * dt);
  const x0 = e.x, y0 = e.y;
  const wallHit = moveBy(w, e, cx * step, cy * step) || (left - step <= 1e-3 && wallDistance(w, e.x, e.y, cx, cy, e.radius) < 0.05);
  e.vx = cx * speed;
  e.vy = cy * speed;
  const dmg = attackDamage(w, e, a);
  for (const t of w.actors) {
    if (e.atkHits.includes(t.id) || !actorOnSegment(t, x0, y0, e.x, e.y, a.width / 2)) continue;
    e.atkHits.push(t.id);
    hurt(w, e, t, dmg, 'physical', 'charge', x0, y0, a.knock ?? 0, undefined);
  }
  if (a.trail) {
    const gap = 2 * e.radius;
    const moved = len(e.x - e.atkX0, e.y - e.atkY0);
    while (e.atkTrail < RULE.trailMax && moved >= e.atkTrail * gap) {
      const k = e.atkTrail * gap;
      spawnHazard(w, e.id, e.atkX0 + cx * k, e.atkY0 + cy * k, a.trail, leavesDamage(w, e, a, a.trail), 0, 'hazard');
      e.atkTrail++;
    }
  }
  const done = left - step <= 1e-3 || step <= 0 || wallHit;
  if (!done) {
    // 느린 바닥에서 남은 거리를 마저 간다. 늘리는 길이는 그 속도로 전체 거리를 가는 시간까지다
    if (speed < a.speed) e.stateDur = Math.max(e.stateDur, Math.min(e.atkDist / speed, e.stateT + (left - step) / speed) + dt);
    return;
  }
  e.vx = e.vy = 0;
  if (wallHit && a.stunSelfOnWall !== undefined && a.stunSelfOnWall > 0) {
    // 벽에 박았다: 강인함과 별개로 어질어질
    emitVfx(w, 'crash', e.x, e.y, e.aimAngle, e.radius * 2, 'physical');
    shake(w, e.boss ? 0.6 : 0.3);
    const stun = a.stunSelfOnWall;
    clearOwn(e);
    e._attack = null;
    e.token = '';
    e.state = 'stunned';
    e.stateT = 0;
    e.stateDur = stun;
    e.dazed = stun;
    if (e.boss && !e.ghost) onBossRecover(w, e, a);
    return;
  }
  e.stateT = e.stateDur;
}

/** 장판: 첫 장판은 at 자리, 나머지는 spread 안. 예고 0이면 걷는 자리에 바로 */
function placeHazards(w: SimWorld, e: SimEnemy, a: Atk<'hazard'>, ax: number, ay: number, instant: boolean): void {
  const rng = w.rngs.ai;
  const lim = w.halfSize - a.spec.radius * 0.5;
  let x0 = ax, y0 = ay;
  if (a.at === 'self') {
    x0 = e.x;
    y0 = e.y;
  } else if (a.at === 'random') {
    x0 = rng.range(-lim, lim);
    y0 = rng.range(-lim, lim);
  }
  const dmg = attackDamage(w, e, a);
  for (let i = 0; i < a.count; i++) {
    let x = x0, y = y0;
    if (i > 0) {
      if (a.at === 'random') {
        x = rng.range(-lim, lim);
        y = rng.range(-lim, lim);
      } else {
        const ang = rng.range(0, TAU), r = rng.range(a.spread * 0.4, a.spread);
        x = x0 + Math.cos(ang) * r;
        y = y0 + Math.sin(ang) * r;
      }
    }
    x = clamp(x, -lim, lim);
    y = clamp(y, -lim, lim);
    const delay = instant ? a.delay : spacedTime(w, x, y, a.spec.radius, w.time + a.delay) - w.time;
    spawnHazard(w, e.id, x, y, a.spec, dmg, delay, 'hazard');
    if (delay > 0) {
      const t = addTelegraph(w, 'enemy', 0, 'circle', x, y, delay, a.spec.element);
      t.radius = a.spec.radius;
    }
  }
}

/** 소환: 살아 있는 같은 종(같은 주인)이 cap을 넘지 않는다 */
function doSummon(w: SimWorld, e: SimEnemy, a: Atk<'summon'>): void {
  const owner = summonOwner(e);
  const boss = e.boss || enemyById(w, owner)?.boss === true;
  const host = enemyById(w, owner);
  const birth = e._tuning.summon?.birthSec ?? 0.6;
  const room = Math.max(0, a.cap - summonsAlive(w, owner, a.enemy));
  const n = Math.min(room, e.atkPts.length / 2);
  for (let i = 0; i < n; i++) {
    const over = host !== undefined && host.summoned >= AI_RULES.reward.summonedXpMax;
    const s = spawnEnemy(w, a.enemy, e.atkPts[i * 2], e.atkPts[i * 2 + 1], {
      origin: 'summon', owner, birth, counted: !boss && w.flow !== 'boss' && (host?.counted ?? e.counted), barren: over, lootMul: AI_RULES.reward.summonedLoot ? 1 : 0,
    });
    if (host) host.summoned++;
    emit(w, { e: 'summon', unit: s.def, x: s.x, y: s.y });
  }
}

/** 소환물의 주인: 소환물이 부르면 그 주인 몫이다(씨앗 → 새싹) */
function summonOwner(e: SimEnemy): number {
  return e.role === 'minion' && e.owner !== 0 ? e.owner : e.id;
}
function summonsAlive(w: SimWorld, owner: number, def: string): number {
  let n = 0;
  for (const o of w.enemies) if (o.owner === owner && o.def === def && aliveEnemy(o)) n++;
  return n;
}

function buffElement(a: Atk<'buff'>): Element {
  return a.healPct !== undefined ? 'poison' : a.shieldPct !== undefined ? 'cold' : 'lightning';
}

/** 돕기의 대상 수. apply면 실제로 건다. 회복은 같은 종을, 강화는 자신을 뺀다(보스는 자신도) */
function buffRecipients(w: SimWorld, e: SimEnemy, a: Atk<'buff'>, apply: boolean): number {
  const heal = e._tuning.heal;
  const r2 = a.radius * a.radius;
  let n = 0;
  for (const o of w.enemies) {
    if (!aliveEnemy(o) || (o.x - e.x) ** 2 + (o.y - e.y) ** 2 > r2 || (o.untargetable && o !== e)) continue;
    const self = o === e;
    let took = false;
    // 치유 적의 막은 동족 수를 셀 때 자신을 빼고, 걸 때는 자신도 받는다
    const shieldable = apply || (o.shield <= 0 && !(heal && self));
    if (a.healPct !== undefined && !self && !(heal?.skipSameKind && o.def === e.def) && o.healGap <= 0 && o.hp < o.maxHp * (heal?.below ?? 1)) {
      took = true;
      if (apply) {
        healEnemy(w, o, o.maxHp * a.healPct);
        o.healGap = heal?.perTargetSec ?? 0;
        emitVfx(w, 'heal', o.x, o.y, 0, o.radius, 'poison');
      }
    }
    if ((a.speed !== undefined || a.damage !== undefined) && (!self || e.boss)) {
      took = true;
      if (apply) {
        o.boost.left = Math.max(o.boost.left, a.duration);
        o.boost.speed = Math.max(o.boost.speed, a.speed ?? 0);
        o.boost.damage = Math.max(o.boost.damage, a.damage ?? 0);
      }
    }
    if (a.shieldPct !== undefined && shieldable) {
      took = true;
      if (apply) {
        const amount = o.maxHp * a.shieldPct * (o.boss && !e.boss ? BOSS_HEAL_MUL : 1);
        if (amount > o.shield) {
          o.shield = amount;
          o.shieldMax = amount;
        }
        o.shieldLeft = Math.max(o.shieldLeft, a.duration);
      }
    }
    if (took) n++;
  }
  // 치유 적은 대상이 atLeast 이상일 때만 외운다
  if (!apply && heal && n < heal.atLeast) return 0;
  return n;
}

/** 순간이동의 나타날 자리. player: 표적 등 뒤 · away: 표적에서 멀리 · random: 전장 안 */
function blinkSpot(w: SimWorld, e: SimEnemy, a: Atk<'blink'>): void {
  const t = actorById(w, e.atkTarget) ?? actorById(w, e.target);
  const rng = w.rngs.ai;
  const margin = e.radius + 1;
  const lim = w.halfSize - margin;
  let x = e.x, y = e.y;
  if (a.toward === 'player' && t) {
    const bias = e._tuning.blink?.behindBias ?? 0.8;
    const side = (1 - bias) * (Math.PI / 2) * (rng.chance(0.5) ? 1 : -1);
    const ang = t.aimAngle + Math.PI + side;
    x = t.x + Math.cos(ang) * a.distance;
    y = t.y + Math.sin(ang) * a.distance;
    if (Math.abs(x) > lim || Math.abs(y) > lim) {
      // 벽 너머면 반대쪽 옆으로
      x = t.x + Math.cos(ang + Math.PI / 2) * a.distance;
      y = t.y + Math.sin(ang + Math.PI / 2) * a.distance;
    }
  } else {
    const base = a.toward === 'away' && t ? Math.atan2(e.y - t.y, e.x - t.x) : rng.range(0, TAU);
    let found = false;
    for (let i = 0; i < 9 && !found; i++) {
      const ang = base + (i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6));
      const px = e.x + Math.cos(ang) * a.distance, py = e.y + Math.sin(ang) * a.distance;
      if (Math.abs(px) <= lim && Math.abs(py) <= lim) {
        x = px;
        y = py;
        found = true;
      }
    }
    if (!found) {
      x = e.x * 0.5;
      y = e.y * 0.5;
    }
  }
  x = clamp(x, -lim, lim);
  y = clamp(y, -lim, lim);
  // 영웅 몸과 겹치면 바깥으로
  for (const o of w.actors) {
    if (!isUp(o)) continue;
    const dx = x - o.x, dy = y - o.y, d = len(dx, dy), need = o.radius + e.radius + 0.3;
    if (d < need) {
      x = o.x + (d > 0.01 ? (dx / d) * need : need);
      y = o.y + (d > 0.01 ? (dy / d) * need : 0);
    }
  }
  e.atkX1 = clamp(x, -lim, lim);
  e.atkY1 = clamp(y, -lim, lim);
}

function appear(w: SimWorld, e: SimEnemy): void {
  e.x = e.atkX1;
  e.y = e.atkY1;
  clampBody(w, e);
  appearHere(e);
  const b = e._tuning.blink;
  if (b) {
    e.noAttack = Math.max(e.noAttack, b.appearHold);
    e.poiseMul = b.appearStunMul;
    e.poiseMulT = b.appearStunSec;
  }
  const t = actorById(w, e.atkTarget);
  if (t) e.face = Math.atan2(t.y - e.y, t.x - e.x);
  emitVfx(w, 'blink', e.x, e.y, 0, e.radius, 'physical');
  e.stateT = e.stateDur;
}

function appearHere(e: SimEnemy): void {
  e.untargetable = false;
  e.vx = e.vy = 0;
  e.slot = -1;
}

/* ───────────────────────── 11. 벽 파도 ───────────────────────── */

/** 표적을 본 방향에 가장 가까운 변의 반대에서 출발한다. 첫 틈은 표적 옆 자리 가까이 */
function wallPlan(w: SimWorld, e: SimEnemy, a: Atk<'wall'>): void {
  const t = actorById(w, e.atkTarget) ?? actorById(w, e.target);
  const dx = (t ? t.x : 0) - e.x, dy = (t ? t.y : 0) - e.y;
  const axis = Math.abs(dx) >= Math.abs(dy) ? 0 : 1;
  const sign = (axis === 0 ? dx : dy) >= 0 ? 1 : -1;
  const half = w.halfSize, gh = RULE.wallGap / 2;
  const lat = t ? (axis === 0 ? t.y : t.x) : 0;
  const rng = w.rngs.ai;
  e.atkPts.length = 0;
  e.atkPts.push(axis, sign);
  const gaps: number[] = [];
  for (let i = 0; i < a.gaps; i++) {
    let c = 0;
    for (let tries = 0; tries < 12; tries++) {
      c = i === 0 ? lat + rng.range(-RULE.wallGapNear, RULE.wallGapNear) : rng.range(-half + gh, half - gh);
      c = clamp(c, -half + gh, half - gh);
      if (gaps.every((g) => Math.abs(g - c) >= RULE.wallGap + 4)) break;
    }
    gaps.push(c);
  }
  gaps.sort((p, q) => p - q);
  for (const g of gaps) e.atkPts.push(g);
}

/** 틈 사이의 막힌 조각(시작·끝 쌍)을 out에 담는다 */
function wallSegments(half: number, gaps: readonly number[], from: number, out: number[]): void {
  out.length = 0;
  const gh = RULE.wallGap / 2;
  let s = -half;
  for (let i = from; i < gaps.length; i++) {
    const g = gaps[i];
    if (g - gh > s) out.push(s, g - gh);
    s = g + gh;
  }
  if (s < half) out.push(s, half);
}
const SEGS: number[] = [];

function startWall(w: SimWorld, e: SimEnemy, a: Atk<'wall'>): void {
  const fx = newFx(w, 'wall', e, 0, 0, w.time);
  fx.axis = e.atkPts[0];
  fx.sign = e.atkPts[1];
  fx.gaps.length = 0;
  for (let i = 2; i < e.atkPts.length; i++) fx.gaps.push(e.atkPts[i]);
  fx.pos = -fx.sign * w.halfSize;
  fx.end = fx.sign * (w.halfSize + a.width);
  fx.speed = a.speed;
  fx.width = a.width;
  fx.dmg = attackDamage(w, e, a);
  fx.element = a.element;
  fx.attack = 'wall';
  const life = (w.halfSize * 2 + a.width) / a.speed;
  wallSegments(w.halfSize, fx.gaps, 0, SEGS);
  for (let i = 0; i < SEGS.length; i += 2) {
    const t = addTelegraph(w, 'enemy', 0, 'line', 0, 0, life, a.element);
    fx._segs.push(t);
    fx.segIds.push(t.id);
  }
  placeWall(w, fx);
  emitVfx(w, 'wave', 0, 0, fx.axis === 0 ? (fx.sign > 0 ? 0 : Math.PI) : fx.sign > 0 ? Math.PI / 2 : -Math.PI / 2, w.halfSize, a.element);
}

function placeWall(w: SimWorld, fx: FoeFx): void {
  wallSegments(w.halfSize, fx.gaps, 0, SEGS);
  for (let i = 0; i < fx._segs.length; i++) {
    const t = fx._segs[i];
    if (t.id !== fx.segIds[i] || t.gone) continue;
    const s0 = SEGS[i * 2], s1 = SEGS[i * 2 + 1];
    if (fx.axis === 0) {
      t.x = fx.pos;
      t.y = s0;
      t.angle = Math.PI / 2;
    } else {
      t.x = s0;
      t.y = fx.pos;
      t.angle = 0;
    }
    t.length = s1 - s0;
    t.width = fx.width;
  }
}

/* ───────────────────────── 12. 남는 착탄·고리·파도 ───────────────────────── */

function newFx(w: SimWorld, kind: FxKind, src: SimEnemy, x: number, y: number, at: number): FoeFx {
  const rt = w.foes;
  const fx: FoeFx = rt._pool.pop() ?? {
    kind, at, src: 0, level: 1, x, y, r0: 0, r1: 0, dmg: 0, element: 'physical', attack: 'lob', knock: 0, _status: null, leaves: null, leavesDmg: 0, vfx: '', tele: 0, _tele: null,
    axis: 0, sign: 1, pos: 0, end: 0, speed: 0, width: 0, gaps: [], hits: [], segIds: [], _segs: [], gone: false,
  };
  fx.kind = kind;
  fx.at = at;
  fx.src = src.id;
  fx.level = src.level;
  fx.x = x;
  fx.y = y;
  fx.r0 = fx.r1 = fx.dmg = fx.leavesDmg = fx.knock = 0;
  fx.element = 'physical';
  fx.attack = 'lob';
  fx._status = null;
  fx.leaves = null;
  fx.vfx = '';
  fx.tele = 0;
  fx._tele = null;
  fx.axis = fx.pos = fx.end = fx.speed = fx.width = 0;
  fx.sign = 1;
  fx.gaps.length = fx.hits.length = fx.segIds.length = fx._segs.length = 0;
  fx.gone = false;
  rt.fx.push(fx);
  return fx;
}

function fxTele(w: SimWorld, fx: FoeFx, shape: 'circle' | 'ring', radius: number, inner: number, dur: number): void {
  const t = addTelegraph(w, 'enemy', 0, shape, fx.x, fx.y, Math.max(0.05, dur), fx.element);
  t.radius = radius;
  t.inner = inner;
  fx.tele = t.id;
  fx._tele = t;
}

function stepFx(w: SimWorld, dt: number): void {
  const rt = w.foes;
  for (let i = 0; i < rt.fx.length; i++) {
    const fx = rt.fx[i];
    if (fx.gone) continue;
    if (fx.kind === 'wall') {
      stepWall(w, fx, dt);
      continue;
    }
    if (w.time < fx.at) continue;
    const who = enemyById(w, fx.src);
    if (fx.kind === 'land') {
      for (const t of w.actors) if (actorInCircle(t, fx.x, fx.y, fx.r1, 0.5)) hurtFx(w, who, t, fx);
      if (fx.leaves) spawnHazard(w, fx.src, fx.x, fx.y, fx.leaves, fx.leavesDmg, 0, 'hazard');
      emitVfx(w, fx.vfx, fx.x, fx.y, 0, fx.r1, fx.element);
    } else {
      for (const t of w.actors) {
        if (!isUp(t)) continue;
        const d = len(t.x - fx.x, t.y - fx.y), half = t.radius * 0.5;
        if (d + half >= fx.r0 && d - half <= fx.r1) hurtFx(w, who, t, fx);
      }
      emitVfx(w, 'nova', fx.x, fx.y, 0, fx.r1, fx.element);
    }
    fx.gone = true;
  }
  let k = 0;
  for (let i = 0; i < rt.fx.length; i++) {
    const fx = rt.fx[i];
    if (!fx.gone) rt.fx[k++] = fx;
    else if (rt._pool.length < 128) rt._pool.push(fx);
  }
  rt.fx.length = k;
}

function hurtFx(w: SimWorld, who: SimEnemy | undefined, t: SimActor, fx: FoeFx): void {
  const out = hurtActor(w, t, { amount: fx.dmg, element: fx.element, attack: fx.attack, source: fx.src, x: fx.x, y: fx.y, level: fx.level, status: fx._status ?? undefined });
  if ((out === 'hit' || out === 'blocked') && who && !who.gone) {
    who.idleT = 0;
    who.yieldT = AI_RULES.token.courtesySec;
  }
}

function stepWall(w: SimWorld, fx: FoeFx, dt: number): void {
  fx.pos += fx.sign * fx.speed * dt;
  placeWall(w, fx);
  const gh = RULE.wallGap / 2;
  for (const t of w.actors) {
    if (!isUp(t) || fx.hits.includes(t.id)) continue;
    const along = fx.axis === 0 ? t.x : t.y, lat = fx.axis === 0 ? t.y : t.x;
    if (Math.abs(along - fx.pos) > fx.width / 2 + t.radius * 0.5) continue;
    let inGap = false;
    for (const g of fx.gaps) if (Math.abs(lat - g) <= gh - t.radius * 0.5) inGap = true;
    if (inGap) continue;
    fx.hits.push(t.id);
    const out = hurtActor(w, t, { amount: fx.dmg, element: fx.element, attack: 'wall', source: fx.src, x: fx.axis === 0 ? fx.pos : t.x, y: fx.axis === 0 ? t.y : fx.pos, level: fx.level });
    if (out === 'none') fx.hits.pop();
  }
  if ((fx.sign > 0 && fx.pos >= fx.end) || (fx.sign < 0 && fx.pos <= fx.end)) {
    fx.gone = true;
    for (let i = 0; i < fx._segs.length; i++) if (fx._segs[i].id === fx.segIds[i]) fx._segs[i].gone = true;
  }
}

/** 적 편 착탄·파도와 죽은 자리 공격을 모두 지운다(보스가 쓰러졌을 때) */
export function clearFoeFx(w: SimWorld): void {
  const rt = w.foes;
  for (const fx of rt.fx) {
    fx.gone = true;
    if (fx._tele && fx._tele.id === fx.tele) fx._tele.gone = true;
    for (let i = 0; i < fx._segs.length; i++) if (fx._segs[i].id === fx.segIds[i]) fx._segs[i].gone = true;
  }
  for (const g of rt.ghosts) {
    clearOwn(g);
    g.gone = true;
  }
  rt.ghosts.length = 0;
  for (const t of w.telegraphs) if (t.team === 'enemy') t.gone = true;
}

/* ───────────────────────── 13. 예고 ───────────────────────── */

function addTele(w: SimWorld, e: SimEnemy, shape: SimTelegraph['shape'], x: number, y: number, element: Element): SimTelegraph {
  const t = addTelegraph(w, 'enemy', e.id, shape, x, y, Math.max(0.05, e.stateDur) + 0.05, element);
  e.teleIds.push(t.id);
  e._teles.push(t);
  if (e.telegraph === undefined || e.teleIds.length === 1) e.telegraph = t.id;
  return t;
}

/** 지금 단계의 예고를 지운다(풀에서 다시 쓰인 것은 건드리지 않는다) */
function clearOwn(e: SimEnemy): void {
  for (let i = 0; i < e._teles.length; i++) {
    const t = e._teles[i];
    if (t.id === e.teleIds[i]) t.gone = true;
  }
  e._teles.length = 0;
  e.teleIds.length = 0;
  e.telegraph = undefined;
}

/** 예고의 시간과 자리를 지금 공격 상태에 맞춘다 */
function syncTele(e: SimEnemy, i: number): SimTelegraph | null {
  const t = e._teles[i];
  if (!t || t.id !== e.teleIds[i] || t.gone) return null;
  t.t = Math.min(e.stateT, e.stateDur);
  t.dur = e.stateDur + 0.05;
  return t;
}

/** 예고를 만들거나(처음) 옮긴다 */
function placeTeles(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  const fresh = e._teles.length === 0 && e.state === 'windup';
  const el = elementOf(a);
  if (fresh) {
    switch (a.k) {
      case 'bite':
        addTele(w, e, a.arcDeg >= 360 ? 'circle' : 'arc', e.x, e.y, 'physical');
        break;
      case 'cone':
        addTele(w, e, 'arc', e.x, e.y, el);
        break;
      case 'beam':
        addTele(w, e, 'line', e.x, e.y, el);
        if (a.sweepDeg !== 0) addTele(w, e, 'arc', e.x, e.y, el);
        break;
      case 'shot':
        for (let i = 0; i < a.count; i++) addTele(w, e, 'line', e.x, e.y, el);
        break;
      case 'spiral':
      case 'buff':
        addTele(w, e, 'circle', e.x, e.y, a.k === 'buff' ? buffElement(a) : el);
        break;
      case 'lob':
      case 'leap':
      case 'hazard':
        addTele(w, e, 'circle', e.aimX, e.aimY, el);
        break;
      case 'charge':
        addTele(w, e, 'line', e.x, e.y, el);
        break;
      case 'nova':
        addTele(w, e, (a.safeInner ?? 0) > 0 || a.rings > 1 ? 'ring' : 'circle', e.x, e.y, el);
        break;
      case 'summon':
        for (let i = 0; i < e.atkPts.length; i += 2) addTele(w, e, 'circle', e.atkPts[i], e.atkPts[i + 1], el);
        break;
      case 'wall':
        wallSegments(w.halfSize, e.atkPts, 2, SEGS);
        for (let i = 0; i < SEGS.length; i += 2) addTele(w, e, 'line', 0, 0, el);
        break;
      case 'blink':
        addTele(w, e, 'circle', e.atkX1, e.atkY1, el);
        addTele(w, e, 'circle', e.x, e.y, el);
        break;
    }
  }
  const ang = e.aimAngle;
  for (let i = 0; i < e._teles.length; i++) {
    const t = syncTele(e, i);
    if (!t) continue;
    switch (a.k) {
      case 'bite':
        t.x = e.x;
        t.y = e.y;
        t.angle = ang;
        t.arcDeg = Math.min(360, a.arcDeg);
        t.radius = a.range + (a.lunge ?? 0);
        break;
      case 'cone':
        t.x = e.x;
        t.y = e.y;
        t.angle = ang;
        t.arcDeg = a.arcDeg;
        t.radius = a.range;
        break;
      case 'beam': {
        t.x = e.x;
        t.y = e.y;
        const start = e.aimLocked ? e.atkAng : ang - (a.sweepDeg * RAD) / 2;
        if (e.state === 'act' || i === 0) {
          t.angle = e.state === 'act' ? e.atkAng + e.atkSweep * clamp(e.stateT / a.duration, 0, 1) : start;
          t.length = a.length;
          t.width = a.width;
        } else {
          t.angle = start + (a.sweepDeg * RAD) / 2;
          t.arcDeg = Math.abs(a.sweepDeg);
          t.radius = a.length;
        }
        break;
      }
      case 'shot':
        t.x = e.x;
        t.y = e.y;
        t.angle = shotAngle(a, ang, i);
        t.length = Math.min(RULE.shotLine, a.speed * a.life);
        t.width = a.radius * 2;
        break;
      case 'spiral':
        t.x = e.x;
        t.y = e.y;
        t.radius = e.radius + RULE.muzzle;
        break;
      case 'buff':
        t.x = e.x;
        t.y = e.y;
        t.radius = a.radius;
        break;
      case 'lob':
        t.x = e.aimX;
        t.y = e.aimY;
        t.radius = a.radius;
        break;
      case 'hazard':
        t.x = a.at === 'self' ? e.x : e.aimX;
        t.y = a.at === 'self' ? e.y : e.aimY;
        t.radius = a.spec.radius;
        break;
      case 'leap':
        t.x = e.aimLocked || e.state === 'act' ? e.atkX1 : e.aimX;
        t.y = e.aimLocked || e.state === 'act' ? e.atkY1 : e.aimY;
        t.radius = a.radius;
        break;
      case 'charge': {
        t.x = e.state === 'act' ? e.atkX0 : e.x;
        t.y = e.state === 'act' ? e.atkY0 : e.y;
        t.angle = ang;
        t.length = e.aimLocked ? e.atkDist : Math.min(a.distance, wallDistance(w, e.x, e.y, Math.cos(ang), Math.sin(ang), e.radius));
        t.width = a.width;
        break;
      }
      case 'nova':
        t.x = e.x;
        t.y = e.y;
        t.radius = a.radius;
        t.inner = a.safeInner ?? 0;
        break;
      case 'summon':
        t.radius = RULE.summonMark;
        break;
      case 'wall': {
        wallSegments(w.halfSize, e.atkPts, 2, SEGS);
        const axis = e.atkPts[0], sign = e.atkPts[1], pos = -sign * (w.halfSize - a.width / 2);
        const s0 = SEGS[i * 2] ?? 0, s1 = SEGS[i * 2 + 1] ?? 0;
        t.x = axis === 0 ? pos : s0;
        t.y = axis === 0 ? s0 : pos;
        t.angle = axis === 0 ? Math.PI / 2 : 0;
        t.length = s1 - s0;
        t.width = a.width;
        break;
      }
      case 'blink':
        if (i === 0) {
          t.x = e.atkX1;
          t.y = e.atkY1;
        } else {
          t.x = e.x;
          t.y = e.y;
        }
        t.radius = e.radius + 0.5;
        break;
    }
  }
}

/* ───────────────────────── 14. 죽음·사라짐·회복 ───────────────────────── */

/** 죽은 뒤: 죽은 자리 공격·분열·소환물 시들기·예고 지우기, gone 표시. killEnemy가 부른다 */
export function onEnemyDeath(w: SimWorld, e: SimEnemy, info: KillInfo): void {
  if (e.gone) return;
  const selfBlown = info.self && e._tuning.bomb?.skipOnDeath === true;
  leave(w, e);
  if (!selfBlown) for (const d of e._deaths) deathAttack(w, e, d, info.by);
  const split = e._data.split;
  if (split && !info.self) {
    const n = Math.max(0, split.count - (info.clean ? (e._tuning.split?.cleanBreakMinus ?? 0) : 0));
    const pop = e._tuning.split?.popDist ?? 3;
    const grace = e._tuning.split?.graceSec ?? 0;
    const base = w.rngs.ai.range(0, TAU);
    for (let i = 0; i < n; i++) {
      const ang = base + (i * TAU) / Math.max(1, n);
      spawnEnemy(w, split.into, e.x, e.y, { origin: 'split', owner: 0, counted: e.counted, noAttack: grace, popX: Math.cos(ang) * pop, popY: Math.sin(ang) * pop, level: e.level });
    }
  }
}

/** 보상 없이 사라진다(도망·시듦·정리) */
export function removeEnemy(w: SimWorld, e: SimEnemy): void {
  if (e.gone) return;
  leave(w, e);
  onEnemyGone(w, e);
}

/** 죽음과 사라짐의 공통: 예고·자리·공격권을 놓고 소환물을 시들게 한다 */
function leave(w: SimWorld, e: SimEnemy): void {
  clearOwn(e);
  releaseSlot(w, e);
  e._attack = null;
  e.token = '';
  e.state = 'dead';
  e.untargetable = true;
  e.gone = true;
  const wither = e._tuning.summon?.witherSec ?? 0;
  if (wither > 0) for (const o of w.enemies) if (o.owner === e.id && aliveEnemy(o) && o.witherLeft <= 0) o.witherLeft = wither;
}

/** 죽은 자리에 예고를 남기고 공격을 실행하는 사본 */
function deathAttack(w: SimWorld, e: SimEnemy, a: EnemyAttack, by: number): void {
  const g: SimEnemy = { ...e, statuses: [], teleIds: [], _teles: [], atkHits: [], atkPts: [], attackCds: [0], hitBy: {}, boost: { ...e.boost }, control: [] };
  g.ghost = true;
  g.gone = false;
  g.hp = 0;
  g.blastBy = by;
  g.knockLeft = 0;
  g.dazed = 0;
  g.untargetable = true;
  const t = nearestActor(w, e.x, e.y);
  g.target = t?.id ?? 0;
  beginAttack(w, g, a, -1);
  if (a.windup <= 0 || g.stateDur <= 0) {
    // 예고 0인 장판: 지연(delay)이 예고다
    lockAim(w, g, a);
    startAct(w, g, a);
  }
  if (g._attack) w.foes.ghosts.push(g);
}

/** 스스로 터진다: 보상·발동 없음 */
function selfDestruct(w: SimWorld, e: SimEnemy, skipOnDeath: boolean): void {
  e.hp = 0;
  killEnemy(w, e, {
    by: e.lastHitBy, tag: 'proc', depth: 0, cause: newCause(w), crit: false, element: 'physical', overkill: 0, angle: 0, mask: 0, lifePct: 0, chain: 0, visited: null, self: true, clean: false,
  });
  // 처치 순서가 이 적을 거두지 않았으면 여기서 보상 없이 치운다
  if (!e.gone) {
    if (!skipOnDeath) for (const d of e._deaths) deathAttack(w, e, d, e.lastHitBy);
    removeEnemy(w, e);
  }
}

/** 중독 절반·보스 배율을 거친 회복 */
export function healEnemy(w: SimWorld, e: SimEnemy, amount: number): void {
  if (!aliveEnemy(e) || !(amount > 0)) return;
  let a = amount;
  if (hasStatus(e.statuses, 'poison')) a *= ACTIONS.status.poison.healMul;
  if (e.boss) a *= BOSS_HEAL_MUL;
  e.hp = Math.min(e.maxHp, e.hp + a);
  e.lastHp = e.hp;
}

/* ───────────────────────── 15. 몸 간격 ───────────────────────── */

/**
 * 몸이 겹치면 무거운 쪽이 덜 밀린다. 보스와 돌진 중인 적은 밀리지 않는다. 영웅 몸 안으로는 들어가지 않는다.
 * 겹친 몸은 그 단계에 풀고, 간격(gap)과 같은 종 사이 간격(spacing) 안쪽은 pushSpeed로 천천히 벌린다.
 */
function separate(w: SimWorld, dt: number): void {
  const list = w.enemies;
  const gap = AI_RULES.crowd.gap;
  const soft = AI_RULES.crowd.pushSpeed * dt;
  // x로 정렬해 둔 목록을 이어 쓴다(거의 정렬된 채라 삽입 정렬이 싸다). 가까운 짝만 본다
  const order = w.foes._order;
  let n = 0;
  for (let i = 0; i < order.length; i++) {
    const e = order[i];
    if (solid(e)) order[n++] = e;
    else e.sepIn = false;
  }
  order.length = n;
  let maxR = 0, maxKin = 0;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!solid(e)) continue;
    if (!e.sepIn) {
      e.sepIn = true;
      order.push(e);
    }
    if (e.radius > maxR) maxR = e.radius;
    if (e._tuning.spacing > maxKin) maxKin = e._tuning.spacing;
  }
  for (let i = 1; i < order.length; i++) {
    const e = order[i];
    let j = i - 1;
    while (j >= 0 && (order[j].x > e.x || (order[j].x === e.x && order[j].id > e.id))) {
      order[j + 1] = order[j];
      j--;
    }
    order[j + 1] = e;
  }
  // 영웅 몸 밖으로 먼저 낸 뒤 서로 풀고, 그 풀이가 영웅 쪽으로 민 것을 한 번 더 낸다
  outOfActors(w, order);
  for (let i = 0; i < order.length; i++) {
    const a = order[i];
    const reach = a.radius + maxR + gap + maxKin;
    for (let j = i + 1; j < order.length; j++) {
      const b = order[j];
      const dx = b.x - a.x;
      if (dx > reach) break;
      const body = a.radius + b.radius;
      const need = Math.max(body, body + gap + (a.def === b.def ? a._tuning.spacing : 0));
      if (dx > need || dx < -need) continue;
      const dy = b.y - a.y;
      if (dy > need || dy < -need) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= need * need) continue;
      const d = Math.sqrt(d2);
      const over = Math.max((body - d) * RULE.pushShare, Math.min(need - d, soft));
      const nx = d > 1e-4 ? dx / d : (a.id < b.id ? 1 : -1), ny = d > 1e-4 ? dy / d : 0;
      const fa = fixed(a), fb = fixed(b);
      let sa: number, sb: number;
      if (fa && fb) continue;
      else if (fa) {
        sa = 0;
        sb = 1;
      } else if (fb) {
        sa = 1;
        sb = 0;
      } else if (AI_RULES.crowd.pushByMass) {
        sa = b.mass / (a.mass + b.mass);
        sb = 1 - sa;
      } else sa = sb = 0.5;
      a.x -= nx * over * sa;
      a.y -= ny * over * sa;
      b.x += nx * over * sb;
      b.y += ny * over * sb;
    }
  }
  outOfActors(w, order);
}

function outOfActors(w: SimWorld, order: readonly SimEnemy[]): void {
  for (let i = 0; i < order.length; i++) {
    const e = order[i];
    if (!(e._attack && e.state === 'act' && (e._attack.k === 'charge' || e._attack.k === 'leap'))) {
      for (const a of w.actors) {
        if (!isUp(a)) continue;
        const dx = e.x - a.x, dy = e.y - a.y, need = e.radius + a.radius, d2 = dx * dx + dy * dy;
        if (d2 >= need * need) continue;
        const d = Math.sqrt(d2);
        e.x = a.x + (d > 1e-4 ? (dx / d) * need : need);
        e.y = a.y + (d > 1e-4 ? (dy / d) * need : 0);
      }
    }
    clampBody(w, e);
  }
}

const solid = (e: SimEnemy): boolean => !e.gone && e.hp > 0 && !e.untargetable && e.state !== 'spawn';
const fixed = (e: SimEnemy): boolean => e.boss || (e._attack !== null && e.state === 'act' && e._attack.k === 'charge') || (e.baseSpeed <= 0 && e.role === 'minion');
