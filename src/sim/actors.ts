// 영웅·동료의 행동: 이동과 가속, 조준, 선입력, 기본 연속기, 강공격, 휠윈드, 구르기·완벽 구르기, 전장 기술·궁극, 무기 세트 교체, 물약, 쓰러짐과 일으키기, 재사용·재생 시계.
// a.moving과 a.stillT(제자리 시간)는 여기서 정하고 triggers는 읽기만 한다. 제자리는 이동 입력과 구르기·돌진으로만 깨진다(공격 전진·밀림은 세지 않는다).
import type { Ability, Effect, Hit, HitTag, PlayerInput, SwingDef, WeaponClass } from '@/core/contracts';
import { deg, num } from '@/core/util';
import type { WhirlShape } from '@/data/actions';
import { ACTIONS, ULTIMATE_RULES, getPotion, heavyTiming, swingTiming, ultimateMinCycle } from '@/data/index';
import { strikeArc, strikeCircle, terrainAt } from './arenaRules';
import { PERFECT_BUFF, commitPending, dealHit, gainMana, healActor } from './combat';
import { cancelCast, castAbility, clearOwned, runEffects, stepMotion } from './effects';
import type { ActionKind, BufferedAction, EnemyHit, SimActor, SimEnemy, SimWorld, SourceCtx } from './internal';
import { actionCtx, addHitstop, blankEvent, emit, isUp, listens, newCause, newTerrain, sourceCtx, takeFromWindow } from './internal';
import { clampBody, enemiesInArc, enemiesInCircle, freeAdvance, giveBuf, nearestEnemy, sortNearest, takeBuf } from './spatial';
import type { Derived, MoveAgg, MoveEffects } from './stats';
import { abilityCooldown, abilityMana, derived, moves, refreshBuild } from './stats';
import { actorDisabled, actorSlowMul, consumeBuffs, hasStatus, removeBuff } from './status';
import { fire } from './triggers';

/** 이 모듈만 쓰는 액터 값. world의 makeActor가 모르는 값이라 선택 필드 하나에 묶는다 */
export interface ActorExt {
  /** 구르기가 시작된 것으로 치는 시각. 실험실 입력 지연이 있으면 요청 시각(rewindMax 안)으로 당긴다 */ evadeFrom: number;
  /** 지연 보정으로 확정을 미룬 피해(combat.commitPending) */ pending: { hit: EnemyHit; at: number; commit: number }[];
  /** 강공격·궁극의 남은 횟수(Ability.charges). 기술은 skillCharges */ heavyCharges: number; ultCharges: number;
  /** 지금 E칸 기술(바뀌면 횟수를 채운다) */ _skillSeen: Ability | null;
  /** 이 휘두름이 되받아치기인가 */ riposteSwing: boolean;
  /** 휠윈드를 멈춘 뒤·마지막 타 뒤 행동을 시작하지 못하는 시간 */ restLeft: number;
  /** 물약을 마시는 중(potion.lock): 그동안 새 행동이 없고 이동은 potion.moveMul */ drinkLeft: number;
  /** 실제로 걷는 속도가 났는가(달리기 그림). a.moving은 이동 의도다 */ walking: boolean;
}
declare module './internal' {
  interface SimActor {
    /** actors의 값(ext로 읽는다) */ ax?: ActorExt;
  }
}
/** 액터의 actors 값. initActors가 만들고 없으면 지금 만든다 */
export function ext(a: SimActor): ActorExt {
  return (a.ax ??= {
    evadeFrom: -99, pending: [], heavyCharges: chargesOf(a._cls.heavy, 1), ultCharges: chargesOf(a._ultimate?.ability ?? null, 1), _skillSeen: a._skill, riposteSwing: false, restLeft: 0, drinkLeft: 0, walking: false,
  });
}

/* ───────────────────────── 0. 상수와 캐시 ───────────────────────── */

const A = ACTIONS;
const BASIC_TAGS: readonly HitTag[] = ['basic'];
const WHIRL_TAGS: readonly HitTag[] = ['whirl'];
const TERRAIN = newTerrain();
const AIM_MIN = 0.05;
/** 입력 막대가 이보다 작으면 멈춘 것으로 본다 */
const MOVE_DEAD = 0.15;
/** 이 속도 아래면 제자리 */
const STILL_SPEED = 0.5;

interface SwingHits { plain: Hit; riposte: Hit }
const SWING_HITS = new WeakMap<SwingDef, SwingHits>();
function swingHits(s: SwingDef): SwingHits {
  let h = SWING_HITS.get(s);
  if (!h) {
    const plain: Hit = { mul: s.mul, tags: BASIC_TAGS, stun: s.stun, knock: s.knock, ...(s.status ? { status: s.status } : {}) };
    h = { plain, riposte: { ...plain, stun: s.stun + A.shield.riposte.stun } };
    SWING_HITS.set(s, h);
  }
  return h;
}
interface WhirlHits { plain: Hit; status: Hit }
const WHIRL_HITS = new WeakMap<WhirlShape, WhirlHits>();
function whirlHits(s: WhirlShape): WhirlHits {
  let h = WHIRL_HITS.get(s);
  if (!h) {
    const plain: Hit = { mul: s.mul, tags: WHIRL_TAGS, stun: s.stun, knock: s.knock };
    h = { plain, status: s.status ? { ...plain, status: s.status } : plain };
    WHIRL_HITS.set(s, h);
  }
  return h;
}

/** 효과 목록에서 화면용 모양(첫 호·선·원)을 찾는다 */
interface Shape { range: number; arcDeg: number }
const SHAPES = new WeakMap<readonly Effect[], Shape>();
function shapeOf(list: readonly Effect[]): Shape {
  let s = SHAPES.get(list);
  if (s) return s;
  const find = (l: readonly Effect[]): Shape | null => {
    for (const e of l) {
      if (e.k === 'arc') return { range: num(e.range), arcDeg: num(e.angleDeg) };
      if (e.k === 'line' || e.k === 'wave') return { range: num(e.length), arcDeg: 0 };
      if (e.k === 'circle' || e.k === 'spin') return { range: num(e.radius), arcDeg: 360 };
      if (e.k === 'dash') return { range: num(e.distance), arcDeg: 0 };
      const inner = e.k === 'seq' ? e.steps.flatMap((x) => x.do) : e.k === 'repeat' ? e.do : e.k === 'leap' ? e.land : null;
      const got = inner ? find(inner) : null;
      if (got) return got;
    }
    return null;
  };
  s = find(list) ?? { range: 0, arcDeg: 0 };
  SHAPES.set(list, s);
  return s;
}
/** 첫 효과(seq의 첫 단계 포함)가 걸으며 도는 spin인가 */
function walkingSpin(list: readonly Effect[]): boolean {
  const first = list[0];
  if (!first) return false;
  if (first.k === 'spin') return first.moveMul !== undefined;
  if (first.k === 'seq') return first.steps.length > 0 && walkingSpin(first.steps[0].do);
  return false;
}

/** 연속기의 idx번째 휘두름. 늘어난 타(extraCombo)는 마지막 타 앞의 휘두름을 되풀이하고 마지막 타는 언제나 끝에 온다 */
function swingAt(combo: readonly SwingDef[], idx: number, total: number): SwingDef {
  const n = combo.length;
  if (idx >= total - 1) return combo[n - 1];
  if (idx < n - 1) return combo[idx];
  return combo[(idx - (n - 1)) % Math.max(1, n - 1)];
}
const comboTotal = (a: SimActor): number => a._cls.combo.length + Math.max(0, Math.floor(moves(a).basic.extraCombo));
const weaponId = (cls: WeaponClass): string => `weapon:${cls}`;
const shapeOfClass = (cls: WeaponClass): WhirlShape => A.whirl.byClass[cls];
const chargesOf = (ab: Ability | null, rank: number): number => (ab ? Math.max(1, Math.floor(num(ab.charges, rank, 1))) : 0);

/* ───────────────────────── 1. 생성 ───────────────────────── */

export function initActors(w: SimWorld): void {
  for (const a of w.actors) {
    a.ax = undefined;
    ext(a);
    a.skillCharges = chargesOf(a._skill, a.skillRank);
    syncCdMax(w, a);
  }
}

/* ───────────────────────── 2. 한 단계 ───────────────────────── */

/** 한 단계. 쓰러진 액터도 불린다(쓰러짐 시간이 다하면 dead = true, 일으키기 진행) */
export function stepActor(w: SimWorld, a: SimActor, input: PlayerInput, dt: number): void {
  a.animT += dt;
  if (a.flash > 0) a.flash = Math.max(0, a.flash - dt);
  if (a.dead) {
    setAnim(a, 'dead', 1);
    return;
  }
  if (a.downLeft > 0) {
    stepDown(w, a, dt);
    return;
  }
  const d = derived(w, a);
  syncAbilities(a);
  a.cdMax.evade = Math.max(A.evade.rechargeMin, d.evadeRecharge * moves(a).evade.cooldownMul);
  tickClocks(w, a, d, dt);
  commitPending(w, a);
  if (!isUp(a)) return;
  regen(w, a, d, dt);
  aim(a, input);
  readPresses(a, input, dt);

  const disabled = actorDisabled(a);
  const feared = hasStatus(a.statuses, 'fear');
  if ((disabled || feared) && a.action.kind !== 'none') interruptActor(w, a);
  progress(w, a, d, input, dt);
  if (!disabled && !feared && isUp(a) && ext(a).drinkLeft <= 0) {
    tryStart(w, a, d, input);
    if (input.potion >= 0) drinkPotion(w, a, d, input.potion);
  }
  move(w, a, d, input, dt, disabled, feared);
  a.channelMoveMul = 1;
  updateAnim(a);
}

/* ───────────────────────── 3. 시계·재생 ───────────────────────── */

function syncCdMax(w: SimWorld, a: SimActor): void {
  const d = derived(w, a);
  const m = moves(a);
  a.cdMax.heavy = abilityCooldown(w, a, a._cls.heavy) * m.heavy.cooldownMul;
  a.cdMax.evade = Math.max(A.evade.rechargeMin, d.evadeRecharge * m.evade.cooldownMul);
  if (a._skill) a.cdMax.skill = abilityCooldown(w, a, a._skill, a.skillRank);
  if (a._ultimate) a.cdMax.ultimate = abilityCooldown(w, a, a._ultimate.ability) * m.ultimate.cooldownMul;
}

/** E칸 기술이 바뀌었거나 무기 유형이 바뀌어 횟수의 상한이 달라졌으면 맞춘다 */
function syncAbilities(a: SimActor): void {
  if (a._skill !== ext(a)._skillSeen) {
    ext(a)._skillSeen = a._skill;
    a.skillCharges = chargesOf(a._skill, a.skillRank);
    a.cds.skill = 0;
  }
  ext(a).heavyCharges = Math.min(ext(a).heavyCharges, chargesOf(a._cls.heavy, 1));
  if (a._ultimate) ext(a).ultCharges = Math.min(ext(a).ultCharges, chargesOf(a._ultimate.ability, 1));
}

/** 횟수가 있는 재사용: 모자라는 동안 시계가 돌고 다 차면 하나 더한다. 남은 시간을 돌려주고 횟수는 RC에 둔다(배열을 만들지 않는다) */
let RC = 0;
function recharge(left: number, charges: number, max: number, full: number, dt: number): number {
  if (charges >= max) {
    RC = max;
    return 0;
  }
  left -= dt;
  while (left <= 0 && charges < max) {
    charges++;
    if (charges < max) left += Math.max(0.05, full);
    else left = 0;
  }
  RC = charges;
  return Math.max(0, left);
}

/** 강공격·기술·궁극의 재사용을 sec만큼 돌린다 */
function cutCooldowns(a: SimActor, which: 'heavy' | 'skill' | 'ultimate' | 'all', sec: number): void {
  const x = ext(a);
  const cds = a.cds;
  if (which === 'all' || which === 'heavy') {
    cds.heavy = recharge(cds.heavy, x.heavyCharges, chargesOf(a._cls.heavy, 1), a.cdMax.heavy, sec);
    x.heavyCharges = RC;
  }
  if (which === 'all' || which === 'skill') {
    if (a._skill) {
      cds.skill = recharge(cds.skill, a.skillCharges, chargesOf(a._skill, a.skillRank), a.skillRecharge > 0 ? a.skillRecharge : a.cdMax.skill, sec);
      a.skillCharges = RC;
    } else cds.skill = Math.max(0, cds.skill - sec);
  }
  if (which === 'all' || which === 'ultimate') {
    if (a._ultimate) {
      cds.ultimate = recharge(cds.ultimate, x.ultCharges, chargesOf(a._ultimate.ability, 1), a.cdMax.ultimate, sec);
      x.ultCharges = RC;
    } else cds.ultimate = Math.max(0, cds.ultimate - sec);
  }
}

function tickClocks(w: SimWorld, a: SimActor, d: Derived, dt: number): void {
  const cds = a.cds;
  cutCooldowns(a, 'all', dt);
  if (cds.swap > 0) cds.swap = Math.max(0, cds.swap - dt);
  if (cds.potion > 0) cds.potion = Math.max(0, cds.potion - dt);

  // 구르기 횟수
  const maxCharges = d.evadeCharges;
  if (a.evadeCharges > maxCharges) a.evadeCharges = maxCharges;
  if (a.evadeCharges < maxCharges) {
    if (a.evadeRecharge <= 0) a.evadeRecharge = a.cdMax.evade;
    a.evadeRecharge -= dt;
    if (a.evadeRecharge <= 0) {
      a.evadeCharges++;
      a.evadeRecharge = a.evadeCharges < maxCharges ? a.evadeRecharge + a.cdMax.evade : 0;
    }
  } else a.evadeRecharge = 0;
  cds.evade = Math.max(0, a.evadeRecharge);
  a.evadeT = w.time - ext(a).evadeFrom;
  if (a.evadeGap > 0) a.evadeGap = Math.max(0, a.evadeGap - dt);
  if (a.perfectCd > 0) a.perfectCd = Math.max(0, a.perfectCd - dt);

  if (a.invuln > 0) a.invuln = Math.max(0, a.invuln - dt);
  if (a.hurtLeft > 0) a.hurtLeft = Math.max(0, a.hurtLeft - dt);
  if (a.flinchGap > 0) a.flinchGap = Math.max(0, a.flinchGap - dt);
  if (a.superArmor > 0) a.superArmor = Math.max(0, a.superArmor - dt);
  if (a.blockGap > 0) a.blockGap = Math.max(0, a.blockGap - dt);
  if (a.riposteLeft > 0) a.riposteLeft = Math.max(0, a.riposteLeft - dt);
  const x = ext(a);
  if (x.restLeft > 0) x.restLeft = Math.max(0, x.restLeft - dt);
  if (x.drinkLeft > 0) x.drinkLeft = Math.max(0, x.drinkLeft - dt);
  if (a.shieldLeft > 0) {
    a.shieldLeft -= dt;
    if (a.shieldLeft <= 0) {
      a.shieldLeft = 0;
      a.shieldHp = 0;
    }
  }
  if (a.action.kind === 'none' && a.comboLeft > 0) {
    a.comboLeft = Math.max(0, a.comboLeft - dt);
    if (a.comboLeft <= 0) a.combo = 0;
  }
  a.combatT += dt;
}

function regen(w: SimWorld, a: SimActor, d: Derived, dt: number): void {
  if (d.lifeRegen > 0 && a.life < a.maxLife) healActor(w, a, d.lifeRegen * dt, 'regen');
  const ooc = a.combatT >= A.hero.outOfCombatSec ? A.mana.regenOutOfCombat - A.mana.regen : 0;
  gainMana(w, a, (d.manaRegen + ooc) * dt);
  // 물약의 나머지 몫은 over 동안 고르게
  const list = a.potionOver;
  if (list.length === 0) return;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const k = Math.min(1, dt / Math.max(dt, p.left));
    if (p.life > 0) {
      const give = p.life * k;
      healActor(w, a, give, 'potion');
      p.life -= give;
    }
    if (p.mana > 0) {
      const give = p.mana * k;
      gainMana(w, a, give);
      p.mana -= give;
    }
    p.left -= dt;
    if (p.left > 0 && (p.life > 1e-6 || p.mana > 1e-6)) list[n++] = p;
  }
  list.length = n;
}

/* ───────────────────────── 4. 조준·선입력 ───────────────────────── */

const AIM_OUT = { x: 0, y: 0 };
function aim(a: SimActor, input: PlayerInput): void {
  const dx = input.aimX - a.x, dy = input.aimY - a.y, dist = Math.hypot(dx, dy);
  if (dist > AIM_MIN) a.aimAngle = Math.atan2(dy, dx);
  // 조준점 효과는 aimMax 안으로 자른다(조준 해석)
  const max = A.input.aimMax;
  const k = dist > max ? max / dist : 1;
  AIM_OUT.x = a.x + dx * k;
  AIM_OUT.y = a.y + dy * k;
  a.aimX = AIM_OUT.x;
  a.aimY = AIM_OUT.y;
}

function buffer(a: SimActor, what: BufferedAction): void {
  a.buffered = what;
  a.bufferLeft = A.input.bufferSec;
}
function readPresses(a: SimActor, input: PlayerInput, dt: number): void {
  if (a.bufferLeft > 0) {
    a.bufferLeft = Math.max(0, a.bufferLeft - dt);
    if (a.bufferLeft <= 0) a.buffered = 'none';
  }
  const p = a.prev;
  // 같은 단계에 여럿을 누르면 뒤에 적은 것이 앞선다(구르기가 가장 강하다)
  if (input.basic && !p.basic) buffer(a, 'basic');
  if (input.swap) buffer(a, 'swap');
  if (input.heavy && !p.heavy) buffer(a, 'heavy');
  if (input.skill && !p.skill) buffer(a, 'skill');
  if (input.ultimate && !p.ultimate) buffer(a, 'ultimate');
  if (input.evade && !p.evade) buffer(a, 'evade');
}

/* ───────────────────────── 5. 행동 시작 ───────────────────────── */

type StartResult = 'ok' | 'wait' | 'fail';

function tryStart(w: SimWorld, a: SimActor, d: Derived, input: PlayerInput): void {
  if (a.buffered !== 'none' && a.bufferLeft > 0) {
    const r = start(w, a, d, a.buffered, input);
    if (r !== 'wait') {
      a.buffered = 'none';
      a.bufferLeft = 0;
    }
    if (r === 'ok') return;
  }
  if (input.basic && start(w, a, d, 'basic', input) === 'ok') return;
  if (input.whirl && a.action.kind === 'none') startWhirl(w, a);
}

/** 지금 하는 행동 위에서 what을 시작할 수 있는가. 끊어야 하면 끊는다 */
function free(w: SimWorld, a: SimActor, what: BufferedAction): boolean {
  const act = a.action;
  const k = act.kind;
  if (k === 'none') return what === 'evade' || ext(a).restLeft <= 0;
  if (what === 'evade') {
    if (k === 'basic') return act.fired ? A.attack.evadeAfterHit : A.attack.evadeBeforeHit;
    if (k === 'heavy') return act.fired;
    if (k === 'skill') return A.skill.evadeCancels;
    if (k === 'whirl') return true;
    if (k === 'evade') return act.t >= act.cancelAt;
    return false;
  }
  if (k === 'basic') return act.fired && what !== 'basic';
  if (k === 'evade') return act.t >= act.cancelAt && what !== 'swap';
  return false;
}

function start(w: SimWorld, a: SimActor, d: Derived, what: BufferedAction, input: PlayerInput): StartResult {
  switch (what) {
    case 'evade':
      return startEvade(w, a, d, input);
    case 'basic':
      if (!free(w, a, 'basic')) return 'wait';
      endCurrent(w, a);
      startBasic(w, a, d);
      return 'ok';
    case 'heavy':
      return startHeavy(w, a, d);
    case 'skill':
      return startSkill(w, a);
    case 'ultimate':
      return startUltimate(w, a, d);
    case 'swap':
      return startSwap(w, a);
    default:
      return 'fail';
  }
}

function newActionCtx(w: SimWorld, a: SimActor, id: string, kind: SourceCtx['kind'], tag: HitTag): SourceCtx {
  const c = actionCtx(w, a, id, kind, tag);
  a.action.cause = c.cause;
  return c;
}
function begin(a: SimActor, kind: ActionKind, dur: number, hitAt: number, cancelAt: number): void {
  const act = a.action;
  act.kind = kind;
  act.t = 0;
  act.dur = dur;
  act.hitAt = hitAt;
  act.fired = false;
  act.angle = a.aimAngle;
  act.aimX = a.aimX;
  act.aimY = a.aimY;
  act.combo = 0;
  act.damageMul = 1;
  act.cancelAt = cancelAt;
  act.rooted = true;
  act.hits = 0;
}
/** 행동의 컨텍스트를 시작에 고정한 방향·조준점으로 맞춘다 */
function fixCtx(a: SimActor, c: SourceCtx): SourceCtx {
  c.angle = a.action.angle;
  c.aimX = a.action.aimX;
  c.aimY = a.action.aimY;
  c.cause = a.action.cause;
  return c;
}
/** 변형의 onUse·onFinisher 묶음을 실행한다. 발동이 부른 것이므로 깊이 1 */
function runMoveEffects(w: SimWorld, a: SimActor, list: readonly MoveEffects[], tag: HitTag, mul: number, target: SimEnemy | null): void {
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    const c = fixCtx(a, sourceCtx(w, a, m.src, tag));
    c.depth = 1;
    c.mul *= mul;
    if (target) {
      c.target = target.id;
      c.tx = target.x;
      c.ty = target.y;
      c.hasSpot = true;
    }
    runEffects(w, c, m.effects);
  }
}
function fireSimple(w: SimWorld, a: SimActor, on: Parameters<typeof fire>[2], tag: HitTag): void {
  if (!listens(a, on)) return;
  const ev = blankEvent(a, tag);
  ev.cause = a.action.cause;
  fire(w, a, on, ev);
}
function noMana(w: SimWorld, a: SimActor): void {
  if (a === w.hero) emit(w, { e: 'sound', id: 'nomana', x: a.x, y: a.y });
}

/* ── 기본 공격 ── */

function startBasic(w: SimWorld, a: SimActor, d: Derived): void {
  const m = moves(a).basic;
  const total = comboTotal(a);
  const idx = a.comboLeft > 0 || a.combo > 0 ? a.combo % total : 0;
  const swing = swingAt(a._cls.combo, idx, total);
  const tm = swingTiming(swing, d.attackSpeedInc + (m.speedMul - 1));
  begin(a, 'basic', tm.duration, tm.hit, tm.hit);
  const act = a.action;
  act.combo = idx;
  act.damageMul = tm.damageMul;
  act.rooted = m.moveMul <= 0;
  act.cause = 0;
  a.combo = idx;
  a.comboLeft = 0;
  ext(a).riposteSwing = a.riposteLeft > 0;
  if (ext(a).riposteSwing) a.riposteLeft = 0;
  if (swing.lunge > 0 && !hasStatus(a.statuses, 'root')) {
    const mo = a.motion;
    if (mo.kind === 'none' || mo.kind === 'lunge') {
      mo.kind = 'lunge';
      mo.t = 0;
      mo.dur = Math.max(1e-3, tm.hit * A.attack.lungeWindow);
      mo.dirX = Math.cos(act.angle);
      mo.dirY = Math.sin(act.angle);
      mo.dist = swing.lunge;
      mo.moved = 0;
      mo.speed = swing.lunge / mo.dur;
      mo.x0 = a.x;
      mo.y0 = a.y;
      mo.invuln = false;
      mo.ghost = false;
    }
  }
  const range = (swing.range + m.rangeAdd) * m.areaMul;
  emit(w, { e: 'swing', actor: a.id, cls: a._cls.id, pose: swing.pose, x: a.x, y: a.y, angle: act.angle, range, arcDeg: swing.arcDeg + m.angleAddDeg, move: 'basic', element: m.convert ?? 'physical', finisher: idx === total - 1 });
}

function basicImpact(w: SimWorld, a: SimActor): void {
  const act = a.action;
  const m = moves(a).basic;
  const total = comboTotal(a);
  const finisher = act.combo >= total - 1;
  const swing = swingAt(a._cls.combo, act.combo, total);
  const ctx = fixCtx(a, newActionCtx(w, a, weaponId(a._cls.id), 'weapon', 'basic'));
  const range = (swing.range + m.rangeAdd) * m.areaMul;
  const arc = deg(Math.min(360, swing.arcDeg + m.angleAddDeg));
  const max = Math.max(1, Math.floor(swing.max + m.maxAdd));
  const hits = swingHits(swing);
  const hit = ext(a).riposteSwing ? hits.riposte : hits.plain;
  const mul = act.damageMul * (ext(a).riposteSwing ? 1 + A.shield.riposte.basicMore : 1);
  strikeArc(w, a.id, ctx.cause, a.x, a.y, act.angle, arc, range);
  const buf = takeBuf();
  enemiesInArc(w, a.x, a.y, act.angle, arc, range, buf);
  sortNearest(buf, a.x, a.y, max);
  let landed = 0;
  let first: SimEnemy | null = null;
  for (let i = 0; i < buf.length; i++) {
    const e = buf[i];
    if (dealHit(w, ctx, e, hit, { mul, finisher }) !== null) {
      landed++;
      if (first === null) first = e;
    }
  }
  giveBuf(buf);
  act.hits = landed;
  a.lastAct = w.time;
  if (landed > 0) {
    const extra = Math.min(A.attack.manaExtraMax, A.attack.manaPerExtraTarget * (landed - 1));
    gainMana(w, a, swing.manaGain * (1 + extra) * m.manaMul);
  }
  runMoveEffects(w, a, m.onUse, 'basic', 1, first);
  fireSimple(w, a, 'basicUse', 'basic');
  // 마지막 타 효과: 빗나가도 나간다. 대상은 맞은 적 가운데 가장 가까운 적(판정집 17)
  if (finisher && (landed > 0 || !A.attack.finisherNeedsHit)) runMoveEffects(w, a, m.onFinisher, 'basic', A.attack.finisherEffectMul[a._cls.id], first);
  if (landed > 0) {
    consumeBuffs(w, a, 'basicHit');
    if (A.evade.perfect.buff.consumedBy.includes('basic')) removeBuff(w, a, PERFECT_BUFF.id);
  }
}

/* ── 강공격 ── */

function startHeavy(w: SimWorld, a: SimActor, d: Derived): StartResult {
  if (!free(w, a, 'heavy')) return 'wait';
  if (ext(a).heavyCharges <= 0) return 'fail';
  const def = a._cls.heavy;
  const m = moves(a).heavy;
  const cost = abilityMana(w, a, def) * m.manaMul;
  if (a.mana < cost) {
    if (A.heavy.refuseWithoutMana) {
      noMana(w, a);
      return 'fail';
    }
  }
  endCurrent(w, a);
  a.mana = Math.max(0, a.mana - cost);
  const cd = abilityCooldown(w, a, def) * m.cooldownMul;
  a.cdMax.heavy = cd;
  if (ext(a).heavyCharges >= chargesOf(def, 1)) a.cds.heavy = cd;
  ext(a).heavyCharges--;
  const tm = heavyTiming(def, d.attackSpeedInc + (m.speedMul - 1));
  begin(a, 'heavy', Math.max(tm.duration, tm.start), tm.start, tm.start);
  a.action.rooted = m.moveMul <= 0;
  a.action.cause = 0;
  a.superArmor = A.heavy.superArmorSec;
  if (!A.heavy.keepsCombo) {
    a.combo = 0;
    a.comboLeft = 0;
  }
  const sh = shapeOf(def.effects);
  emit(w, { e: 'swing', actor: a.id, cls: a._cls.id, pose: def.pose, x: a.x, y: a.y, angle: a.action.angle, range: sh.range, arcDeg: sh.arcDeg, move: 'heavy', element: m.convert ?? 'physical', finisher: false });
  return 'ok';
}

function heavyImpact(w: SimWorld, a: SimActor): void {
  const ctx = fixCtx(a, newActionCtx(w, a, weaponId(a._cls.id), 'weapon', 'heavy'));
  a.lastAct = w.time;
  castAbility(w, a, a._cls.heavy, ctx);
  runMoveEffects(w, a, moves(a).heavy.onUse, 'heavy', 1, null);
  fireSimple(w, a, 'heavyUse', 'heavy');
}

/* ── 휠윈드 ── */

function whirlSpeed(a: SimActor): number {
  // 적마다 맞는 최소 간격(주기 × perTargetGapMul)이 속도 변형의 천장이다
  return Math.max(0.1, Math.min(moves(a).whirl.speedMul, 1 / A.whirl.perTargetGapMul));
}
function startWhirl(w: SimWorld, a: SimActor): void {
  if (ext(a).restLeft > 0) return;
  if (a.mana < A.whirl.startManaMin) {
    if (!a.prev.whirl) noMana(w, a);
    return;
  }
  const shape = shapeOfClass(a._cls.id);
  begin(a, 'whirl', Infinity, 0, 0);
  a.action.rooted = false;
  a.action.cause = 0;
  a.whirling = true;
  a.whirlT = 0;
  a.whirlTicks = 0;
  a.whirlNext = shape.firstHit / whirlSpeed(a);
  a.whirlMap.clear();
  runMoveEffects(w, a, moves(a).whirl.onUse, 'whirl', 1, null);
}

function whirlTick(w: SimWorld, a: SimActor, d: Derived): boolean {
  const shape = shapeOfClass(a._cls.id);
  const m = moves(a).whirl;
  const cost = shape.manaPerTick * d.manaCostMul * m.manaMul;
  if (a.mana < cost) return false;
  a.mana -= cost;
  const grow = shape.grow ? Math.min(shape.grow.max - shape.radius, shape.grow.perTick * a.whirlTicks) : 0;
  const radius = (shape.radius + grow + m.rangeAdd) * m.areaMul * d.areaMul;
  const max = Math.max(1, Math.floor(shape.max + m.maxAdd));
  const ctx = newActionCtx(w, a, weaponId(a._cls.id), 'weapon', 'whirl');
  const hits = whirlHits(shape);
  strikeCircle(w, a.id, ctx.cause, a.x, a.y, radius);
  const buf = takeBuf();
  enemiesInCircle(w, a.x, a.y, radius, buf);
  sortNearest(buf, a.x, a.y, max);
  let landed = 0;
  for (let i = 0; i < buf.length; i++) {
    const e = buf[i];
    let hit = hits.status;
    if (shape.statusEvery !== undefined) {
      const n = (a.whirlMap.get(e.id) ?? 0) + 1;
      a.whirlMap.set(e.id, n);
      hit = n % shape.statusEvery === 0 ? hits.status : hits.plain;
    }
    if (dealHit(w, ctx, e, hit) !== null) landed++;
  }
  giveBuf(buf);
  a.whirlTicks++;
  if (landed > 0) a.lastAct = w.time;
  emit(w, { e: 'swing', actor: a.id, cls: a._cls.id, pose: 'spin', x: a.x, y: a.y, angle: a.aimAngle, range: radius, arcDeg: 360, move: 'whirl', element: m.convert ?? 'physical', finisher: false });
  for (let i = 0; i < shape.ticksPerHit; i++) fireSimple(w, a, 'whirlTick', 'whirl');
  return true;
}

function stopWhirl(w: SimWorld, a: SimActor, rest: boolean): void {
  if (a.action.kind !== 'whirl') return;
  const shape = shapeOfClass(a._cls.id);
  const ticks = a.whirlTicks;
  a.action.kind = 'none';
  a.whirling = false;
  a.whirlMap.clear();
  if (shape.end && ticks >= shape.end.minTicks && isUp(a)) {
    const c = newActionCtx(w, a, weaponId(a._cls.id), 'weapon', 'whirl');
    runEffects(w, c, shape.end.do);
  }
  fireSimple(w, a, 'whirlEnd', 'whirl');
  consumeBuffs(w, a, 'whirlEnd');
  a.whirlTicks = 0;
  a.whirlT = 0;
  if (rest) ext(a).restLeft = Math.max(ext(a).restLeft, A.whirl.stopRecover);
}

/* ── 구르기 ── */

function startEvade(w: SimWorld, a: SimActor, d: Derived, input: PlayerInput): StartResult {
  if (!w.lab.evade || (hasStatus(a.statuses, 'root') && !A.evade.breaksRoot)) return 'fail';
  if (!free(w, a, 'evade')) return 'wait';
  if (a.evadeCharges <= 0 || a.evadeGap > 0) return a.evadeCharges <= 0 ? 'fail' : 'wait';
  endCurrent(w, a);
  const max = d.evadeCharges;
  if (a.evadeCharges >= max) a.evadeRecharge = a.cdMax.evade;
  a.evadeCharges--;
  a.evadeGap = A.evade.minGap;
  const lag = a === w.hero && w.lab.inputLag > 0 ? Math.min(w.lab.inputLag, A.evade.lag.rewindMax) : 0;
  ext(a).evadeFrom = w.time - lag;
  a.evadeT = lag;
  let dx = input.moveX, dy = input.moveY;
  const len = Math.hypot(dx, dy);
  if (len < MOVE_DEAD) {
    dx = -Math.cos(a.aimAngle);
    dy = -Math.sin(a.aimAngle);
  } else {
    dx /= len;
    dy /= len;
  }
  const E = A.evade;
  const dist = Math.min(E.distanceMax, A.motion.evade.maxDistance, d.evadeDistance);
  const time = Math.max(E.time, dist / A.motion.evade.maxSpeed);
  begin(a, 'evade', time + E.recover, 0, E.attackAfter);
  a.action.rooted = false;
  a.action.angle = Math.atan2(dy, dx);
  const mo = a.motion;
  mo.kind = 'evade';
  mo.t = 0;
  mo.dur = time;
  mo.dirX = dx;
  mo.dirY = dy;
  mo.speed = dist / time;
  mo.dist = dist;
  mo.moved = 0;
  mo.x0 = a.x;
  mo.y0 = a.y;
  mo.invuln = false;
  mo.ghost = E.passEnemies;
  a.knockX = 0;
  a.knockY = 0;
  a.lastAct = w.time;
  a.action.cause = newCause(w);
  for (const id of A.status.hero.evadeClears) {
    for (let i = a.statuses.length - 1; i >= 0; i--) if (a.statuses[i].id === id) a.statuses.splice(i, 1);
  }
  emit(w, { e: 'evade', actor: a.id, x: a.x, y: a.y, perfect: false });
  runMoveEffects(w, a, moves(a).evade.onUse, 'evade', 1, null);
  fireSimple(w, a, 'evade', 'evade');
  consumeBuffs(w, a, 'evade');
  return 'ok';
}

/* ── 전장 기술·궁극 ── */

function startSkill(w: SimWorld, a: SimActor): StartResult {
  const ab = a._skill;
  if (!ab || a.skillCard === null) return 'fail';
  if (!free(w, a, 'skill')) return 'wait';
  if (a.skillCharges <= 0) return 'fail';
  const cost = abilityMana(w, a, ab, a.skillRank);
  if (a.mana < cost) {
    noMana(w, a);
    return 'fail';
  }
  endCurrent(w, a);
  a.mana -= cost;
  const cd = abilityCooldown(w, a, ab, a.skillRank);
  a.cdMax.skill = cd;
  a.skillRecharge = cd;
  if (a.skillCharges >= chargesOf(ab, a.skillRank)) a.cds.skill = cd;
  a.skillCharges--;
  const lock = num(ab.lock, a.skillRank, A.skill.defaultLock);
  begin(a, 'skill', lock, 0, 0);
  const ctx = fixCtx(a, newActionCtx(w, a, a.skillCard, 'card', 'skill'));
  ctx.rank = a.skillRank;
  ctx.mul = a.skillMul;
  a.action.fired = true;
  a.lastAct = w.time;
  emit(w, { e: 'skill', actor: a.id, id: a.skillCard, x: a.x, y: a.y });
  castAbility(w, a, ab, ctx);
  fireSimple(w, a, 'skillUse', 'skill');
  if (lock <= 0) endCurrent(w, a);
  return 'ok';
}

function startUltimate(w: SimWorld, a: SimActor, d: Derived): StartResult {
  const u = a._ultimate;
  if (!u) return 'fail';
  if (!free(w, a, 'ultimate')) return 'wait';
  if (ext(a).ultCharges <= 0 || w.time < a.ultReadyAt) return 'fail';
  const m = moves(a).ultimate;
  const ab = u.ability;
  const cost = abilityMana(w, a, ab) * m.manaMul;
  if (a.mana < cost) {
    noMana(w, a);
    return 'fail';
  }
  endCurrent(w, a);
  a.mana -= cost;
  const cd = abilityCooldown(w, a, ab) * m.cooldownMul;
  a.cdMax.ultimate = cd;
  if (ext(a).ultCharges >= chargesOf(ab, 1)) a.cds.ultimate = cd;
  ext(a).ultCharges--;
  a.ultReadyAt = w.time + ultimateMinCycle(u, d.durationInc);
  const baseLock = ab.lock !== undefined ? num(ab.lock) : walkingSpin(ab.effects) ? A.ultimate.spinLock : A.ultimate.defaultLock;
  const lock = baseLock / Math.max(0.1, m.speedMul);
  begin(a, 'ultimate', lock, 0, lock);
  a.invuln = Math.max(a.invuln, A.ultimate.castInvuln);
  if (!A.ultimate.keepsCombo) {
    a.combo = 0;
    a.comboLeft = 0;
  }
  const ctx = fixCtx(a, newActionCtx(w, a, u.id, 'ultimate', 'ultimate'));
  ctx.durShare = a.ultShare;
  a.action.fired = true;
  a.lastAct = w.time;
  emit(w, { e: 'ultimate', actor: a.id, id: u.id, x: a.x, y: a.y });
  emit(w, { e: 'swing', actor: a.id, cls: a._cls.id, pose: a._cls.heavy.pose, x: a.x, y: a.y, angle: a.action.angle, range: shapeOf(ab.effects).range, arcDeg: shapeOf(ab.effects).arcDeg, move: 'ultimate', element: u.element, finisher: false });
  if (a === w.hero) addHitstop(w, A.hitstop.ultimate);
  castAbility(w, a, ab, ctx);
  runMoveEffects(w, a, m.onUse, 'ultimate', 1, null);
  fireSimple(w, a, 'ultimateUse', 'ultimate');
  if (lock <= 0) endCurrent(w, a);
  return 'ok';
}

/* ── 교체 ── */

function startSwap(w: SimWorld, a: SimActor): StartResult {
  const other = a.sets[a.activeSet === 0 ? 1 : 0];
  if (!other) return 'fail';
  const act = a.action;
  const ok = act.kind === 'none' || (act.kind === 'basic' && act.fired && A.swap.allowedDuring.includes('basicRecover'));
  if (!ok) return act.kind === 'basic' || act.kind === 'evade' ? 'wait' : 'fail';
  if (a.cds.swap > 0) return 'fail';
  endCurrent(w, a);
  a.activeSet = a.activeSet === 0 ? 1 : 0;
  a.build = other;
  a.level = other.level;
  if (!A.swap.keepsBuffs) a.buffs.length = 0;
  refreshBuild(w, a);
  if (!A.swap.keepsHeavyCooldown) {
    a.cds.heavy = 0;
    ext(a).heavyCharges = chargesOf(a._cls.heavy, 1);
  }
  a.evadeCharges = Math.min(a.evadeCharges, derived(w, a).evadeCharges);
  syncAbilities(a);
  syncCdMax(w, a);
  if (A.swap.resetsCombo) {
    a.combo = 0;
    a.comboLeft = 0;
  }
  a.cds.swap = A.swap.cooldown;
  begin(a, 'swap', A.swap.lock, A.swap.lock, A.swap.lock);
  emit(w, { e: 'sound', id: 'swap', x: a.x, y: a.y });
  return 'ok';
}

/* ── 물약 ── */

function drinkPotion(w: SimWorld, a: SimActor, d: Derived, index: number): void {
  const slot = a.potions[index];
  if (!slot || slot.count <= 0 || a.cds.potion > 0) return;
  const k = a.action.kind;
  const usable = A.potion.usableWhile as readonly string[];
  if (k !== 'none' && !usable.includes(k)) return;
  const def = getPotion(slot.id);
  const lifeFull = a.life >= a.maxLife - 1e-6;
  const manaFull = a.mana >= a.maxMana - 1e-6;
  if (A.potion.stopAtFull) {
    const full = def.kind === 'life' ? lifeFull : def.kind === 'mana' ? manaFull : lifeFull && manaFull;
    if (full) return;
  }
  slot.count--;
  a.cds.potion = A.potion.sharedCooldown;
  ext(a).drinkLeft = A.potion.lock;
  const power = 1 + d.potionPower;
  const life = def.kind === 'mana' ? 0 : def.pct * a.maxLife * power * d.healMul;
  const mana = def.kind === 'life' ? 0 : def.pct * a.maxMana * power;
  const now = def.over > 0 ? A.potion.instantShare : 1;
  if (life > 0) healActor(w, a, life * now, 'potion');
  if (mana > 0) gainMana(w, a, mana * now);
  if (now < 1) a.potionOver.push({ id: def.id, left: def.over, life: life * (1 - now), mana: mana * (1 - now) });
  emit(w, { e: 'potion', actor: a.id, slot: index, id: def.id });
}

/* ───────────────────────── 6. 행동 진행·끝 ───────────────────────── */

function progress(w: SimWorld, a: SimActor, d: Derived, input: PlayerInput, dt: number): void {
  const act = a.action;
  switch (act.kind) {
    case 'none':
      return;
    case 'whirl': {
      if (!input.whirl || actorDisabled(a)) {
        stopWhirl(w, a, true);
        return;
      }
      a.whirlT += dt;
      act.t += dt;
      while (a.whirlT >= a.whirlNext && a.action.kind === 'whirl') {
        if (!whirlTick(w, a, d)) {
          stopWhirl(w, a, true);
          return;
        }
        a.whirlNext += shapeOfClass(a._cls.id).period / whirlSpeed(a);
      }
      return;
    }
    default:
      act.t += dt;
      if (!act.fired && act.t >= act.hitAt) {
        act.fired = true;
        if (act.kind === 'basic') basicImpact(w, a);
        else if (act.kind === 'heavy') heavyImpact(w, a);
      }
      if (act.t >= act.dur) endCurrent(w, a);
  }
}

/** 지금 행동을 정리한다. 다음 행동이 끊고 들어올 때도 부른다 */
function endCurrent(w: SimWorld, a: SimActor): void {
  const act = a.action;
  const k = act.kind;
  if (k === 'none') return;
  if (k === 'whirl') {
    stopWhirl(w, a, false);
    return;
  }
  act.kind = 'none';
  switch (k) {
    case 'basic': {
      const total = comboTotal(a);
      const last = act.combo >= total - 1;
      a.combo = last ? 0 : act.combo + 1;
      a.comboLeft = a._cls.comboReset;
      if (last && A.attack.finisherRest > 0) ext(a).restLeft = Math.max(ext(a).restLeft, A.attack.finisherRest);
      ext(a).riposteSwing = false;
      if (a.motion.kind === 'lunge') a.motion.kind = 'none';
      break;
    }
    case 'heavy':
      if (act.t < act.dur && act.fired && act.cause > 0 && A.heavy.evadeCancelsSteps) cancelCast(w, a.id, act.cause);
      consumeBuffs(w, a, 'heavyUse');
      if (A.evade.perfect.buff.consumedBy.includes('heavy')) removeBuff(w, a, PERFECT_BUFF.id);
      break;
    case 'skill':
      if (act.t < act.dur && act.cause > 0) cancelCast(w, a.id, act.cause);
      consumeBuffs(w, a, 'skillUse');
      break;
    case 'ultimate':
      consumeBuffs(w, a, 'ultimateUse');
      break;
    case 'evade':
      // 구르기 이동은 끝까지 간다(끝나기 직전부터 공격이 나간다)
      fireSimple(w, a, 'evadeEnd', 'evade');
      break;
    default:
      break;
  }
}

/** 기절·빙결·공포가 행동을 끊는다(궁극은 끊기지 않는다). status가 부른다 */
export function interruptActor(w: SimWorld, a: SimActor): void {
  const k = a.action.kind;
  if ((k === 'ultimate' && !A.ultimate.interruptible) || k === 'none') {
    a.buffered = 'none';
    return;
  }
  if (k === 'basic' && !a.action.fired) {
    // 타격 전이면 휘두름이 없던 것이 된다
    a.action.kind = 'none';
    if (a.motion.kind === 'lunge') a.motion.kind = 'none';
  } else if ((k === 'heavy' || k === 'skill') && a.action.t < a.action.dur) {
    if (a.action.cause > 0) cancelCast(w, a.id, a.action.cause);
    endCurrent(w, a);
  } else endCurrent(w, a);
  a.buffered = 'none';
  a.bufferLeft = 0;
}

/** 큰 피해의 경직. 강공격 시작 뒤 superArmor 동안과 궁극 시전은 combat이 거른다 */
export function flinchActor(w: SimWorld, a: SimActor): void {
  if (a.action.kind === 'ultimate' && !A.ultimate.interruptible) return;
  interruptActor(w, a);
  a.flinchGap = A.hurt.flinchGap;
  begin(a, 'hurt', A.hurt.flinchSec, A.hurt.flinchSec, A.hurt.flinchSec);
}

/* ───────────────────────── 7. 이동 ───────────────────────── */

function actionMoveMul(a: SimActor, m: Record<'basic' | 'heavy' | 'whirl', MoveAgg>): number {
  const act = a.action;
  switch (act.kind) {
    case 'none':
      return 1;
    case 'basic':
      return m.basic.moveMul;
    case 'heavy':
      return m.heavy.moveMul;
    case 'whirl':
      return Math.max(shapeOfClass(a._cls.id).moveMul, m.whirl.moveMul);
    case 'evade':
      return act.t >= a.motion.dur ? 0 : 1;
    default:
      return 0;
  }
}

function move(w: SimWorld, a: SimActor, d: Derived, input: PlayerInput, dt: number, disabled: boolean, feared: boolean): void {
  const mo = a.motion;
  const rooted = hasStatus(a.statuses, 'root');
  if (mo.kind === 'dash' || mo.kind === 'leap') {
    const moving = stepMotion(w, a, dt);
    a.vx = 0;
    a.vy = 0;
    finishMove(a, true, moving, dt);
    return;
  }
  let moved = false;
  if (mo.kind === 'evade') {
    mo.t += dt;
    const step = Math.min(mo.dist - mo.moved, mo.speed * dt);
    if (step > 0) {
      a.x += mo.dirX * step;
      a.y += mo.dirY * step;
      mo.moved += step;
      moved = true;
    }
    if (mo.t >= mo.dur || mo.moved >= mo.dist - 1e-6) mo.kind = 'none';
    a.vx = mo.dirX * mo.speed;
    a.vy = mo.dirY * mo.speed;
    clampBody(w, a);
    finishMove(a, true, moved, dt);
    return;
  }
  if (mo.kind === 'lunge') {
    mo.t += dt;
    const want = Math.min(mo.dist - mo.moved, mo.speed * dt);
    const step = rooted ? 0 : freeAdvance(w, a, mo.dirX, mo.dirY, want, A.attack.lungeGap);
    if (step > 0) {
      a.x += mo.dirX * step;
      a.y += mo.dirY * step;
      moved = true;
    }
    mo.moved += want;
    if (mo.t >= mo.dur || mo.moved >= mo.dist - 1e-6) mo.kind = 'none';
  }

  terrainAt(w, a.x, a.y, 'hero', TERRAIN);
  let tx = 0, ty = 0;
  if (!disabled && !rooted) {
    let mx = input.moveX, my = input.moveY;
    let mul = actionMoveMul(a, moves(a)) * a.channelMoveMul * (ext(a).drinkLeft > 0 ? A.potion.moveMul : 1);
    if (feared) {
      // 공포: 가장 가까운 적에게서 달아난다
      const e = nearestEnemy(w, a.x, a.y);
      if (e) {
        const dx = a.x - e.x, dy = a.y - e.y, l = Math.hypot(dx, dy) || 1;
        mx = dx / l;
        my = dy / l;
      }
      mul = 1;
    }
    const len = Math.hypot(mx, my);
    if (len > MOVE_DEAD) {
      const k = Math.min(1, len) / len;
      const speed = d.moveSpeed * mul * actorSlowMul(a) * TERRAIN.moveMul;
      tx = mx * k * speed;
      ty = my * k * speed;
    }
  }
  // 가속·감속(얼음은 friction으로 느려진다)
  const H = A.hero;
  const fr = Math.max(0.05, TERRAIN.friction);
  const accelling = tx * a.vx + ty * a.vy > 0 || Math.hypot(tx, ty) > Math.hypot(a.vx, a.vy);
  const rate = (H.walkSpeed / (accelling ? H.accelTime : H.stopTime)) * fr * dt;
  const ddx = tx - a.vx, ddy = ty - a.vy, dl = Math.hypot(ddx, ddy);
  if (dl <= rate) {
    a.vx = tx;
    a.vy = ty;
  } else {
    a.vx += (ddx / dl) * rate;
    a.vy += (ddy / dl) * rate;
  }
  if (rooted || disabled) {
    a.vx = 0;
    a.vy = 0;
  }
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  // 맞아서 밀림
  const kl = Math.hypot(a.knockX, a.knockY);
  if (kl > 1e-4) {
    const step = Math.min(kl, A.knock.speed * dt);
    a.x += (a.knockX / kl) * step;
    a.y += (a.knockY / kl) * step;
    a.knockX -= (a.knockX / kl) * step;
    a.knockY -= (a.knockY / kl) * step;
  } else {
    a.knockX = 0;
    a.knockY = 0;
  }
  a.x += TERRAIN.pushX * dt;
  a.y += TERRAIN.pushY * dt;
  if (clampBody(w, a)) {
    // 벽에 막힌 쪽의 속도는 버린다
    const lim = w.halfSize - a.radius;
    if (Math.abs(a.x) >= lim - 1e-6) a.vx = 0;
    if (Math.abs(a.y) >= lim - 1e-6) a.vy = 0;
  }
  moved = moved || a.vx * a.vx + a.vy * a.vy > STILL_SPEED * STILL_SPEED;
  finishMove(a, Math.hypot(input.moveX, input.moveY) > MOVE_DEAD, moved, dt);
}

/** intent: 이동 입력·구르기·돌진(제자리를 깬다). walked: 실제로 움직였다(그림) */
function finishMove(a: SimActor, intent: boolean, walked: boolean, dt: number): void {
  a.moving = intent;
  ext(a).walking = walked;
  a.stillT = intent ? 0 : a.stillT + dt;
  const k = a.action.kind;
  a.face = k === 'basic' || k === 'heavy' || k === 'skill' || k === 'ultimate' ? a.action.angle : a.aimAngle;
}

/* ───────────────────────── 8. 그림 상태 ───────────────────────── */

function setAnim(a: SimActor, anim: SimActor['anim'], dur: number): void {
  if (a.anim !== anim) {
    a.anim = anim;
    a.animT = 0;
  }
  a.animDur = dur;
}
function updateAnim(a: SimActor): void {
  const act = a.action;
  const left = act.dur - act.t;
  switch (act.kind) {
    case 'basic': {
      const swing = swingAt(a._cls.combo, act.combo, comboTotal(a));
      a.swing = act.combo;
      a.pose = swing.pose;
      setAnim(a, 'attack', act.dur);
      a.animT = act.t;
      a.lock = left;
      break;
    }
    case 'heavy':
      a.pose = a._cls.heavy.pose;
      setAnim(a, 'heavy', act.dur);
      a.animT = act.t;
      a.lock = left;
      break;
    case 'whirl':
      a.pose = 'spin';
      setAnim(a, 'whirl', A.whirl.period);
      a.lock = 0;
      break;
    case 'evade':
      setAnim(a, 'evade', act.dur);
      a.animT = act.t;
      a.lock = Math.max(0, act.cancelAt - act.t);
      break;
    case 'skill':
    case 'ultimate':
      setAnim(a, 'cast', Math.max(act.dur, 1e-3));
      a.animT = act.t;
      a.lock = left;
      break;
    case 'hurt':
      setAnim(a, 'hurt', act.dur);
      a.animT = act.t;
      a.lock = left;
      break;
    case 'swap':
      setAnim(a, 'idle', act.dur);
      a.lock = left;
      break;
    default:
      setAnim(a, ext(a).walking ? 'run' : 'idle', 1);
      a.lock = 0;
  }
  a.whirling = act.kind === 'whirl';
}

/* ───────────────────────── 9. 쓰러짐 ───────────────────────── */

function stepDown(w: SimWorld, a: SimActor, dt: number): void {
  setAnim(a, 'down', 1);
  const D = A.down;
  a.downLeft -= dt;
  if (a.downLeft <= 0) {
    a.downLeft = 0;
    a.dead = true;
    a.reviveProgress = 0;
    clearOwned(w, a.id);
    setAnim(a, 'dead', 1);
    return;
  }
  // 곁에서 상호작용을 누르는 서 있는 사람이 일으킨다
  let helping = false;
  for (let i = 0; i < w.actors.length && !helping; i++) {
    const o = w.actors[i];
    if (o === a || !isUp(o) || !o.input.interact) continue;
    if (Math.hypot(o.x - a.x, o.y - a.y) <= D.reviveRange) helping = true;
  }
  if (helping) a.reviveProgress = Math.min(1, a.reviveProgress + dt / D.reviveSec);
  else a.reviveProgress = Math.max(0, a.reviveProgress - D.decayPerSec * dt);
  if (a.reviveProgress >= 1) reviveActor(w, a, D.reviveLifePct, 0, A.hurt.invulnSec);
}

/** 생명력이 0이 된 액터를 쓰러뜨린다: downLeft, 예약 효과 취소, 'down' 사건. 화면 단계(downed·dead)는 world가 정한다 */
export function downActor(w: SimWorld, a: SimActor): void {
  if (a.dead || a.downLeft > 0) return;
  const D = A.down;
  a.life = 0;
  a.shieldHp = 0;
  a.shieldLeft = 0;
  if (a.action.kind === 'whirl') {
    a.whirling = false;
    a.whirlMap.clear();
    a.whirlTicks = 0;
  }
  a.action.kind = 'none';
  a.motion.kind = 'none';
  a.buffered = 'none';
  a.bufferLeft = 0;
  a.knockX = 0;
  a.knockY = 0;
  a.vx = 0;
  a.vy = 0;
  ext(a).pending.length = 0;
  a.potionOver.length = 0;
  a.statuses.length = 0;
  a.combo = 0;
  a.comboLeft = 0;
  cancelCast(w, a.id);
  // 혼자면 world가 바로 멈추고 부활 씨앗을 묻는다. 동료가 있으면 쓰러질 때마다 짧아진다
  a.downLeft = w.actors.length > 1 ? Math.max(D.secMin, D.sec - D.secStep * a.downs) : D.seed.offerSec;
  a.downs++;
  a.reviveProgress = 0;
  setAnim(a, 'down', 1);
  emit(w, { e: 'down', actor: a.id, x: a.x, y: a.y });
}

/** 일으킨다(downLeft·dead를 푼다). 비율은 최대치 기준이고 지금보다 낮추지 않는다. 'revive' 사건 */
export function reviveActor(w: SimWorld, a: SimActor, lifePct: number, manaPct: number, invuln: number): void {
  const d = derived(w, a);
  a.dead = false;
  a.downLeft = 0;
  a.reviveProgress = 0;
  a.life = Math.max(a.life, d.maxLife * lifePct, 1);
  a.mana = Math.max(a.mana, d.maxMana * manaPct);
  a.invuln = Math.max(a.invuln, invuln);
  a.hurtLeft = 0;
  a.action.kind = 'none';
  a.motion.kind = 'none';
  setAnim(a, 'idle', 1);
  emit(w, { e: 'revive', actor: a.id, x: a.x, y: a.y });
}

/* ───────────────────────── 10. 재사용 단축 ───────────────────────── */

/** 초 단위 단축. 1초 창(cutWin)·구르기 최소 간격·궁극 바닥을 지킨다 */
export function reduceCooldown(w: SimWorld, a: SimActor, which: 'heavy' | 'evade' | 'skill' | 'ultimate' | 'all', seconds: number): void {
  if (seconds <= 0 || a.dead) return;
  const s = takeFromWindow(a.cutWin, w.time, ULTIMATE_RULES.flatCut.perSec, seconds);
  if (s <= 0) return;
  const all = which === 'all';
  // 궁극은 바닥(ultReadyAt)을 넘지 못한다: 재사용이 먼저 끝나도 바닥까지는 쓸 수 없다(startUltimate가 본다)
  if (which !== 'evade') cutCooldowns(a, which, s);
  if (all || which === 'evade') {
    const max = derived(w, a).evadeCharges;
    if (a.evadeCharges < max) {
      a.evadeRecharge -= s;
      while (a.evadeRecharge <= 0 && a.evadeCharges < max) {
        a.evadeCharges++;
        a.evadeRecharge = a.evadeCharges < max ? a.evadeRecharge + a.cdMax.evade : 0;
      }
      a.evadeRecharge = Math.max(0, a.evadeRecharge);
      a.cds.evade = a.evadeRecharge;
    }
  }
}

