// 보스: 등장과 싸움 시작, 국면(bossPhases)·순서·onEnter·앙코르, 재등장 규칙의 쉬는 시간과 예고, 쫓기와 건너뛰기, 국면 전환 포효(무적)와 대사,
// 전장 규칙의 한 수(BOSS_RULE_MOVES → arenaRules.callRule), 벽·구석 끼임 방지, 여러 표적, 쓰러진 뒤 정리. 공격 자체는 enemies.ts가 실행한다.
import type { BossPhase, EnemyAttack } from '@/core/contracts';
import { AI_RULES, BOSS_RULE_MOVES, arenaBoss, bossPhases, bossRest, getBoss } from '@/data/index';
import { callRule } from './arenaRules';
import { applyKnock, beginAttack, clearFoeFx, disabled, followGoal, len, removeEnemy, spawnEnemy, stepAttack, tickCommon, turnFace } from './enemies';
import type { SimActor, SimEnemy, SimWorld } from './internal';
import { actorById, aliveEnemy, emit, enemyById, isUp, shake } from './internal';
import { clearEnemyOwned } from './projectiles';
import { nearestActor, wallDistance } from './spatial';

declare module './internal' {
  interface BossRt {
    /** 이 웨이브의 국면(재등장 규칙을 반영한 bossPhases) */ _phases: BossPhase[];
    /** 국면 전환 포효의 남은 시간, 표적을 다시 고르기까지 */ roar: number; retargetT: number;
  }
}

/** 문서가 정했으나 데이터 표에 없는 값(docs/06-bosses.md 진행 2·5) */
const BOSS_RULE = {
  /** 표적이 maxRange 밖이면 이만큼 쫓은 뒤 그 공격을 건너뛴다 */ chaseMax: 1.6,
  /** 국면이 바뀔 때 포효하며 피해를 받지 않는 시간 */ roar: 1,
  /** 쉬는 동안 벽에서 이만큼(몸 반지름에 더해) 떨어지려 한다 */ wallRoom: 4,
  /** 등장 자리: 전장 가운데에서 위쪽으로 */ spawnAhead: 14,
} as const;

/** 전장의 보스 정의가 모두 있는지 판 시작에 확인한다(10웨이브에서 처음 터지지 않게) */
export function initBosses(w: SimWorld): void {
  for (const id of w._arena.bosses) getBoss(id);
  w.bossId = null;
}

/** 10웨이브마다: 보스를 불러 등장 연출을 시작한다(맞지 않고 공격하지 않는다) */
export function enterIntro(w: SimWorld): void {
  const def = arenaBoss(w._arena, w.wave);
  const y = -Math.min(BOSS_RULE.spawnAhead, w.halfSize * 0.4);
  const e = spawnEnemy(w, def.id, 0, y, { origin: 'boss', birth: Number.MAX_SAFE_INTEGER, counted: false });
  e._boss = { phaseIndex: 0, orderIndex: 0, enterQueue: [], restLeft: 0, chaseT: 0, fightT: 0, _phases: bossPhases(def, w.wave), roar: 0, retargetT: 0 };
  e.phase = 0;
  e.face = Math.PI / 2;
  w.bossId = e.id;
  w.bossDown = false;
  emit(w, { e: 'bossIntro', boss: def.id });
}

/** 등장 연출이 끝났다: 첫 국면의 대사와 onEnter, 그다음 순서 */
export function beginFight(w: SimWorld): void {
  const e = w.bossId !== null ? enemyById(w, w.bossId) : undefined;
  if (!e || !e._boss || !aliveEnemy(e)) {
    w.bossDown = true;
    return;
  }
  const b = e._boss;
  e.state = 'idle';
  e.stateT = 0;
  e.stateDur = 0;
  e.untargetable = false;
  e.noAttack = 0;
  b.fightT = 0;
  b.restLeft = w.rngs.ai.range(e._tuning.firstAttack[0], e._tuning.firstAttack[1]);
  enterPhase(w, e, 0, false);
}

function enterPhase(w: SimWorld, e: SimEnemy, index: number, roar: boolean): void {
  const b = e._boss!;
  const phase = b._phases[index];
  b.phaseIndex = index;
  b.orderIndex = 0;
  b.chaseT = 0;
  b.enterQueue.length = 0;
  for (const atk of phase.onEnter ?? []) {
    const i = e._attacks.indexOf(atk);
    if (i >= 0) b.enterQueue.push(i);
  }
  e.phase = index;
  emit(w, { e: 'bossPhase', boss: e.def, phase: index, ...(phase.say ? { say: phase.say } : {}) });
  if (!roar) return;
  b.roar = BOSS_RULE.roar;
  e.invuln = Math.max(e.invuln, BOSS_RULE.roar);
  e.vx = e.vy = 0;
  emit(w, { e: 'vfx', name: 'roar', x: e.x, y: e.y, radius: e.radius * 2, element: 'physical' });
  shake(w, 0.5);
}

/** 생명력이 다음 국면의 문턱 이하면 그 국면. 둘 이상을 넘었으면 마지막 것 */
function phaseDue(e: SimEnemy): number {
  const b = e._boss!;
  const ratio = e.hp / Math.max(1, e.maxHp);
  let j = b.phaseIndex;
  for (let k = b.phaseIndex + 1; k < b._phases.length; k++) if (ratio <= b._phases[k].below) j = k;
  return j;
}

export function stepBoss(w: SimWorld, e: SimEnemy, dt: number): void {
  const b = e._boss;
  if (!b) return;
  if (!tickCommon(w, e, dt)) return;
  if (e.state === 'spawn') {
    e.vx = e.vy = 0;
    return;
  }
  b.fightT += dt;
  if (applyKnock(w, e, dt) || e.gone) return;
  // 강인함 기절: 진행 중 공격은 취소되고 다음 공격부터 잇는다
  if (disabled(w, e, dt)) return;
  const tgt = retarget(w, e, dt);
  if (b.roar > 0) {
    b.roar -= dt;
    if (tgt) turnFace(e, Math.atan2(tgt.y - e.y, tgt.x - e.x), dt);
    return;
  }
  if (e._attack) {
    if (!stepAttack(w, e, dt) || e.gone) return;
    b.restLeft = bossRest(getBoss(e.def), w.wave, b._phases[b.phaseIndex].speedMul ?? 1);
  }
  // 국면은 공격과 공격 사이에만 바뀐다
  const due = phaseDue(e);
  if (due > b.phaseIndex) {
    enterPhase(w, e, due, true);
    return;
  }
  if (!tgt) {
    hover(w, e, null, dt);
    return;
  }
  if (b.restLeft > 0 || w.attackGrace > 0 || e.noAttack > 0) {
    if (b.restLeft > 0) b.restLeft -= dt;
    hover(w, e, tgt, dt);
    return;
  }
  const phase = b._phases[b.phaseIndex];
  const idx = b.enterQueue.length > 0 ? b.enterQueue[0] : phase.order[b.orderIndex % phase.order.length];
  const atk = e._attacks[idx];
  const d = len(tgt.x - e.x, tgt.y - e.y);
  if (inRange(atk, d)) {
    advance(b);
    b.chaseT = 0;
    beginAttack(w, e, atk, idx);
    return;
  }
  // 멀면 쫓고, 그래도 멀면 그 공격을 건너뛴다
  b.chaseT += dt;
  chase(w, e, tgt, atk, d, dt);
  if (b.chaseT >= BOSS_RULE.chaseMax) {
    advance(b);
    b.chaseT = 0;
  }
}

const inRange = (a: EnemyAttack, d: number): boolean => d <= a.maxRange && (a.minRange === undefined || d >= a.minRange);

function advance(b: NonNullable<SimEnemy['_boss']>): void {
  if (b.enterQueue.length > 0) b.enterQueue.shift();
  else b.orderIndex++;
}

/** 3초마다 가장 가까운 서 있는 영웅(동료의 눈길 배율 반영). 쓰러진 사람은 노리지 않는다 */
function retarget(w: SimWorld, e: SimEnemy, dt: number): SimActor | null {
  const b = e._boss!;
  b.retargetT -= dt;
  let t = actorById(w, e.target);
  if (!t || !isUp(t) || b.retargetT <= 0) {
    const best = nearestActor(w, e.x, e.y, Infinity, true);
    if (best && (!e._attack || !t || !isUp(t))) {
      if (best.id !== e.target) e.slot = -1;
      e.target = best.id;
      t = best;
    }
    b.retargetT = AI_RULES.target.holdSec;
  }
  return t && isUp(t) ? t : null;
}

/** 쉬는 동안: 국면 속도로 band 안을 돌고, 벽·구석에 붙지 않는다 */
function hover(w: SimWorld, e: SimEnemy, tgt: SimActor | null, dt: number): void {
  const t = e._tuning;
  e.strafe = 0;
  e.goalMul = 1;
  if (!tgt) {
    e.goalX = 0;
    e.goalY = 0;
    e.goalMul = 0.6;
  } else {
    const dx = e.x - tgt.x, dy = e.y - tgt.y, d = len(dx, dy) || 1;
    const lo = t.band[0], hi = Math.max(t.band[1], lo + 1);
    let want = d;
    if (d > hi) want = hi - 0.5;
    else if (d < lo + e.radius * 0.5) {
      want = lo + e.radius;
      e.goalMul = t.backMul;
    } else e.strafe = t.strafeMul;
    e.goalX = tgt.x + (dx / d) * want;
    e.goalY = tgt.y + (dy / d) * want;
  }
  keepOffWalls(w, e);
  followGoal(w, e, dt);
}

function chase(w: SimWorld, e: SimEnemy, tgt: SimActor, atk: EnemyAttack, d: number, dt: number): void {
  e.strafe = 0;
  e.goalMul = 1;
  const dx = tgt.x - e.x, dy = tgt.y - e.y, n = d || 1;
  if (atk.minRange !== undefined && d < atk.minRange) {
    // 너무 가까우면 거리를 벌린다
    e.goalX = tgt.x - (dx / n) * (atk.minRange + 1);
    e.goalY = tgt.y - (dy / n) * (atk.minRange + 1);
  } else {
    e.goalX = tgt.x - (dx / n) * Math.max(0, atk.maxRange * 0.6);
    e.goalY = tgt.y - (dy / n) * Math.max(0, atk.maxRange * 0.6);
  }
  keepOffWalls(w, e);
  followGoal(w, e, dt);
}

/** 벽에 붙었으면 가운데 쪽으로 목표를 당긴다. 구석이면 두 축 모두 */
function keepOffWalls(w: SimWorld, e: SimEnemy): void {
  const room = e.radius + BOSS_RULE.wallRoom;
  const lim = w.halfSize - room;
  if (Math.abs(e.goalX) > lim) e.goalX = Math.sign(e.goalX) * lim;
  if (Math.abs(e.goalY) > lim) e.goalY = Math.sign(e.goalY) * lim;
  if (wallDistance(w, e.x, e.y, Math.sign(e.x) || 1, 0, e.radius) < BOSS_RULE.wallRoom * 0.5) e.goalX -= Math.sign(e.x) * BOSS_RULE.wallRoom;
  if (wallDistance(w, e.x, e.y, 0, Math.sign(e.y) || 1, e.radius) < BOSS_RULE.wallRoom * 0.5) e.goalY -= Math.sign(e.y) * BOSS_RULE.wallRoom;
}

/** 공격의 빈틈이 시작될 때(벽에 박은 어질어질 포함): 전장 규칙의 한 수를 부른다 */
export function onBossRecover(w: SimWorld, e: SimEnemy, a: EnemyAttack): void {
  const rule = BOSS_RULE_MOVES[e.def];
  if (!rule || rule.call === 'attack' || e._attacks[rule.attack] !== a) return;
  callRule(w, rule.call, rule.amount ?? 1);
}

/** 쓰러졌다: 'bossDown', 적 편 투사체·장판·지연 착탄·소환물을 모두 지운다 */
export function onBossDeath(w: SimWorld, e: SimEnemy): void {
  w.bossDown = true;
  emit(w, { e: 'bossDown', boss: e.def, x: e.x, y: e.y });
  clearEnemyOwned(w, 0);
  clearFoeFx(w);
  for (const o of w.enemies) if (o !== e && aliveEnemy(o)) removeEnemy(w, o);
}
