// 상태 이상 11종(적·액터), 강인함과 기절, 제어 저항, 버프의 걸기·중첩·소모·만료.
// 적의 기절·빙결은 statuses의 항목과 e.state('stunned'·'frozen')로 함께 나타낸다. 항목이 끝날 때 여기서 state를 'idle'로 되돌린다.
// 간격 시계 가운데 chillCapLeft·burstGap·shockGap·flinchGap·shatterGap은 여기서 줄인다(wallGap은 적 모듈의 것).
import type { BuffSpec, Element, HitTag, StatusApply, StatusId } from '@/core/contracts';
import { num } from '@/core/util';
import { ACTIONS, STATUS_DEFS, chillSlow, controlDuration } from '@/data/index';
import type { StatusDef } from '@/data/statuses';
import { interruptActor } from './actors';
import { dealFlat, hurtActor } from './combat';
import { interruptEnemy } from './enemies';
import type { BuildSource, SimActor, SimBuff, SimEnemy, SimStatus, SimWorld, SourceCtx } from './internal';
import { STATUS_BIT, actorById, addHitstop, aliveEnemy, emit, enemyById, isEliteLike, isUp } from './internal';
import { enemiesInCircle, giveBuf, sortNearest, takeBuf } from './spatial';
import { VS, damageMul, derived, durationMul, markBuffs } from './stats';

/* ───────────────────────── 0. 상수 ───────────────────────── */

const S = ACTIONS.status;
const C = ACTIONS.control;
const P = ACTIONS.poise;
/** 지속 피해의 원소 */
const DOT_ELEMENT: Partial<Record<StatusId, Element>> = { bleed: 'physical', burn: 'fire', poison: 'poison' };
/** 빙결 대신 걸린 취약의 출처 표시(보스 파쇄 규칙이 본다) */
export const FREEZE_SRC = 'boss:freeze';
const WORLD_SRC = 'world';
/** 0.5초 틱이 60Hz 누적 오차로 한 단계 밀리지 않게 */
const TICK_EPS = 1e-6;
const CONTROLS: readonly StatusId[] = ['freeze', 'root', 'fear', 'stun'];
const TAG_LIST = new Map<HitTag, readonly HitTag[]>();
const tagList = (tag: HitTag): readonly HitTag[] => {
  let t = TAG_LIST.get(tag);
  if (!t) TAG_LIST.set(tag, (t = [tag]));
  return t;
};

export function initStatus(w: SimWorld): void {
  for (const a of w.actors) {
    a.statuses.length = 0;
    a.buffs.length = 0;
    a.controlImmune = 0;
  }
}

/* ───────────────────────── 1. 조회 ───────────────────────── */

export function buffStacks(a: SimActor, id: string): number {
  for (let i = 0; i < a.buffs.length; i++) if (a.buffs[i].spec.id === id) return a.buffs[i].stacks;
  return 0;
}
export function findStatus(list: readonly SimStatus[], id: StatusId): SimStatus | null {
  for (let i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}
export const hasStatus = (list: readonly SimStatus[], id: StatusId): boolean => findStatus(list, id) !== null;
/** STATUS_BIT의 합. 강인함 기절·빙결의 state도 함께 본다 */
export function statusMask(e: SimEnemy): number {
  let m = e.state === 'stunned' ? STATUS_BIT.stun : e.state === 'frozen' ? STATUS_BIT.freeze : 0;
  for (let i = 0; i < e.statuses.length; i++) m |= STATUS_BIT[e.statuses[i].id];
  return m;
}
/** 한기를 반영한 적의 이동·행동 속도 배율(0~1) */
export function enemySlowMul(e: SimEnemy): number {
  const c = findStatus(e.statuses, 'chill');
  return c ? 1 - chillSlow(c.power, c.stacks) : 1;
}
/** 한기(적 장판의 둔화도 한기로 건다)를 반영한 액터의 이동 배율 */
export function actorSlowMul(a: SimActor): number {
  const c = findStatus(a.statuses, 'chill');
  return c ? 1 - Math.min(S.hero.chillSlowMax, chillSlow(c.power, c.stacks)) : 1;
}
/** 기절·빙결로 아무것도 못 하는가 */
export const actorDisabled = (a: SimActor): boolean => hasStatus(a.statuses, 'stun') || hasStatus(a.statuses, 'freeze');
/** 취약의 합(상한 weakMax) */
export function weakOf(list: readonly SimStatus[]): number {
  const s = findStatus(list, 'weak');
  return s ? Math.min(ACTIONS.damage.weakMax, s.power) : 0;
}
/** 표식이 더하는 치명 확률 */
export function markOf(e: SimEnemy): number {
  const s = findStatus(e.statuses, 'mark');
  return s ? s.power : 0;
}

/* ───────────────────────── 2. 적: 항목 관리 ───────────────────────── */

function newStatus(id: StatusId, source: number, base: number, depth: number, tag: HitTag, src: string): SimStatus {
  return { id, left: 0, power: 0, stacks: 0, tick: STATUS_DEFS[id].tick ?? 0, source, base, dur: 0, depth, tag, src };
}

/** 칸이 모자라면 남은 시간이 가장 짧은 약화부터 밀어낸다. 밀어낼 것이 없으면 false */
function makeRoom(list: SimStatus[], kind: StatusDef['kind']): boolean {
  if (list.length < S.perEnemyMax) return true;
  let pick = -1;
  for (let pass = 0; pass < 2 && pick < 0; pass++) {
    for (let i = 0; i < list.length; i++) {
      const k = STATUS_DEFS[list[i].id].kind;
      if (pass === 0 ? k !== 'debuff' : k !== 'dot') continue;
      if (pick < 0 || list[i].left < list[pick].left) pick = i;
    }
  }
  // 제어는 언제나 들어간다(밀어낼 약화가 없으면 칸을 넘긴다)
  if (pick < 0) return kind === 'control';
  list.splice(pick, 1);
  return true;
}

function slot(e: SimEnemy, id: StatusId, source: number, base: number, depth: number, tag: HitTag, src: string): SimStatus | null {
  const have = findStatus(e.statuses, id);
  if (have) return have;
  if (!makeRoom(e.statuses, STATUS_DEFS[id].kind)) return null;
  const s = newStatus(id, source, base, depth, tag, src);
  e.statuses.push(s);
  return s;
}
function removeAt(list: SimStatus[], s: SimStatus): void {
  const i = list.indexOf(s);
  if (i >= 0) list.splice(i, 1);
}
function resetState(e: SimEnemy): void {
  if (e.state !== 'stunned' && e.state !== 'frozen') return;
  if (hasStatus(e.statuses, 'freeze')) e.state = 'frozen';
  else if (hasStatus(e.statuses, 'stun') || e.dazed > 0) e.state = 'stunned';
  else {
    // 벽에 박은 어질어질(enemies의 dazed)은 상태 이상과 따로 끝난다
    e.state = 'idle';
    e.stateT = 0;
    e.stateDur = 0;
  }
}
/** 상태 하나를 지운다(공포가 벽에 닿음·빙결 깨짐 등). 제어면 state도 되돌린다 */
export function clearStatus(w: SimWorld, e: SimEnemy, id: StatusId): void {
  const s = findStatus(e.statuses, id);
  if (!s) return;
  removeAt(e.statuses, s);
  if (id === 'freeze') e.chillCapLeft = S.chill.afterFreezeSec;
  if (CONTROLS.includes(id)) {
    const r = controlEntry(e, id);
    r.immune = C.immuneAfterSec;
  }
  resetState(e);
}

function controlEntry(e: SimEnemy, id: StatusId): SimEnemy['control'][number] {
  for (let i = 0; i < e.control.length; i++) if (e.control[i].id === id) return e.control[i];
  const r = { id, repeats: 0, reset: 0, immune: 0 };
  e.control.push(r);
  return r;
}

/* ───────────────────────── 3. 적: 걸기 ───────────────────────── */

interface ApplyArgs {
  rank: number; durMul: number; base: number; source: number; depth: number; tag: HitTag; src: string;
  /** 보스 대체 효과: 보스 배율과 제어 저항을 거치지 않는다 */ replacement: boolean;
}

/** 제어(빙결·속박·공포·즉시 기절)를 건다. 저항과 정예 시간을 거친다 */
function applyControl(w: SimWorld, e: SimEnemy, id: StatusId, baseDur: number, g: ApplyArgs): boolean {
  if (e.role === 'special' && id === 'fear' && ACTIONS.exceptions.specialFearImmune) return false;
  const r = controlEntry(e, id);
  if (r.immune > 0) return false;
  let dur = controlDuration(baseDur, r.repeats, isEliteLike(e));
  if (e.role === 'special' && id === 'root') dur = Math.min(dur, ACTIONS.exceptions.specialRootMax);
  if (dur <= 0) return false;
  const s = slot(e, id, g.source, 0, g.depth, g.tag, g.src);
  if (!s) return false;
  const fresh = s.left <= 0;
  s.left = Math.max(s.left, dur);
  s.dur = Math.max(s.dur, s.left);
  r.repeats++;
  r.reset = C.repeatResetSec;
  if (id === 'freeze') e.state = 'frozen';
  else if (id === 'stun' && e.state !== 'frozen') e.state = 'stunned';
  if (id === 'freeze' || id === 'stun') {
    e.stateT = 0;
    e.stateDur = s.left;
  }
  if (id !== 'root') interruptEnemy(w, e);
  if (fresh) emit(w, { e: 'status', target: e.id, id, x: e.x, y: e.y });
  return true;
}

/** 보스의 대체 효과. 남은 시간이 긴 쪽으로 새로 찬다 */
function applyReplacement(w: SimWorld, e: SimEnemy, rep: StatusApply, src: string, g: ApplyArgs): boolean {
  return applyCore(w, e, rep, { ...g, replacement: true, rank: 1, durMul: 1, src });
}

/** 모든 경로가 거치는 본체. 확률은 이미 굴렸다 */
function applyCore(w: SimWorld, e: SimEnemy, apply: StatusApply, g: ApplyArgs): boolean {
  if (!aliveEnemy(e)) return false;
  const id = apply.id;
  const def = STATUS_DEFS[id];
  const boss = e.boss && !g.replacement;
  const dur = num(apply.duration, g.rank, def.duration) * g.durMul;
  if (boss && def.bossMul === 0) {
    const rep = C.boss[id as 'freeze' | 'root' | 'fear'];
    return applyReplacement(w, e, rep, id === 'freeze' ? FREEZE_SRC : g.src, g);
  }
  const bossMul = boss ? def.bossMul : 1;

  if (id === 'stun') {
    const power = apply.power !== undefined ? num(apply.power, g.rank) : def.power;
    if (power > 0) return addPoise(w, e, power * bossMul, g.source) || true;
    if (e.boss) return addPoise(w, e, S.stun.bossInstantAsPoise, g.source) || true;
    return applyControl(w, e, 'stun', Math.min(S.stun.instantDurationMax, dur), g);
  }
  if (id === 'freeze' || id === 'root' || id === 'fear') {
    if (g.replacement) return false;
    if (id === 'freeze') {
      const chill = findStatus(e.statuses, 'chill');
      if (chill) removeAt(e.statuses, chill);
    }
    return applyControl(w, e, id, dur, g);
  }

  const s = slot(e, id, g.source, g.base, g.depth, g.tag, g.src);
  if (!s) return false;
  const fresh = s.left <= 0;
  const prevStacks = s.stacks;
  s.left = Math.max(s.left, dur);
  s.dur = Math.max(s.dur, s.left);
  s.source = g.source;
  s.depth = g.depth;
  s.tag = g.tag;
  // 집계는 마지막으로 건 출처를 따른다. 빙결 대신 걸린 취약의 표시는 직접 건 취약이 덮지 않는다
  if (g.src !== '' && (g.replacement || s.src !== FREEZE_SRC)) s.src = g.src;

  if (def.kind === 'dot') {
    s.base = Math.max(s.base, g.base * bossMul);
    if (apply.power !== undefined) s.power = Math.max(s.power, num(apply.power, g.rank));
    const add = apply.stacks !== undefined ? Math.max(0, Math.floor(num(apply.stacks, g.rank))) : apply.power !== undefined ? 0 : 1;
    if (add > 0) {
      if (id === 'bleed' && s.stacks >= def.maxStacks) bleedBurst(w, e, s);
      else s.stacks = Math.min(def.maxStacks, s.stacks + add);
    }
    if (s.tick <= 0) s.tick = def.tick ?? 0.5;
  } else if (id === 'chill') {
    s.power = Math.max(s.power, num(apply.power, g.rank, def.power) * bossMul);
    const add = Math.max(1, Math.floor(num(apply.stacks, g.rank, 1)));
    const cap = e.chillCapLeft > 0 ? S.chill.afterFreezeStackCap : def.maxStacks;
    s.stacks = Math.min(cap, s.stacks + add);
    if (s.stacks >= S.chill.freezeAt) {
      // 한기가 다 차면 빙결로 바뀐다. 빙결이 막히면(면역) 한 칸 아래에 머문다
      removeAt(e.statuses, s);
      const frozen = applyCore(w, e, FREEZE_APPLY, { ...g, rank: 1, replacement: false });
      if (!frozen) {
        s.stacks = S.chill.freezeAt - 1;
        if (!findStatus(e.statuses, 'chill')) e.statuses.push(s);
      }
      return true;
    }
  } else if (id === 'shock') {
    s.power = Math.max(s.power, num(apply.power, g.rank, def.power) * bossMul);
    s.stacks = Math.min(def.maxStacks, s.stacks + Math.max(1, Math.floor(num(apply.stacks, g.rank, 1))));
  } else {
    // weak·mark: 가장 센 것 하나
    s.power = Math.max(s.power, num(apply.power, g.rank, def.power) * bossMul);
    s.stacks = 1;
  }
  if (fresh || s.stacks > prevStacks) emit(w, { e: 'status', target: e.id, id, x: e.x, y: e.y });
  return true;
}

const FREEZE_APPLY: StatusApply = { id: 'freeze' };

/** 5중첩에서 더 걸면 왈칵: 본인 burstMul, 둘레 다른 적 burstAreaMul. 2중첩이 남는다 */
function bleedBurst(w: SimWorld, e: SimEnemy, s: SimStatus): void {
  const b = S.bleed;
  if (e.burstGap > 0) return;
  e.burstGap = b.gap;
  s.stacks = b.leaveStacks;
  const by = s.source;
  emit(w, { e: 'vfx', name: 'juiceBurst', x: e.x, y: e.y, radius: b.burstRadius, element: 'physical' });
  const buf = takeBuf();
  enemiesInCircle(w, e.x, e.y, b.burstRadius, buf);
  sortNearest(buf, e.x, e.y);
  let n = 0;
  for (let i = 0; i < buf.length && n < b.burstMax; i++) {
    const o = buf[i];
    if (o === e) continue;
    n++;
    dealFlat(w, o, s.base * b.burstAreaMul, 'physical', { by, tag: s.tag, depth: s.depth, cause: 0, label: 'bleed', silent: true, x: e.x, y: e.y });
  }
  giveBuf(buf);
  dealFlat(w, e, s.base * b.burstMul, 'physical', { by, tag: s.tag, depth: s.depth, cause: 0, label: 'bleed', silent: true });
}

/** 액터가 적에게 건다. 확률을 굴리고 실제로 걸렸으면 true */
export function applyStatus(w: SimWorld, ctx: SourceCtx, e: SimEnemy, apply: StatusApply): boolean {
  if (!aliveEnemy(e)) return false;
  const a = actorById(w, ctx.owner);
  const chance = Math.min(S.chanceMax, num(apply.chance, ctx.rank, 1) * (a ? derived(w, a).statusChanceMul : 1));
  if (chance <= 0 || (chance < 1 && !w.rngs.combat.chance(chance))) return false;
  return applyCore(w, e, apply, {
    rank: ctx.rank, durMul: a ? durationMul(w, a, ctx, true) : 1, base: a ? dotBase(w, a, e, apply.id, ctx) : 0, source: ctx.owner, depth: ctx.depth, tag: ctx.tag, src: ctx.id, replacement: false,
  });
}

/** 지속 피해의 초당 기준(무기 평균 × 그 원소 증가 × 출처 배율) */
function dotBase(w: SimWorld, a: SimActor, e: SimEnemy, id: StatusId, ctx: SourceCtx): number {
  const el = DOT_ELEMENT[id];
  if (el === undefined) return 0;
  const vs = (isEliteLike(e) ? VS.elite : 0) | (e.boss ? VS.boss : 0);
  return derived(w, a).weaponAvg * damageMul(w, a, el, tagList(ctx.tag), true, vs) * ctx.mul;
}

/** 전장 규칙이 적에게 건다. weapon은 지속 피해의 기준(expectedHit(구간 레벨)) */
export function applyStatusFromWorld(w: SimWorld, e: SimEnemy, apply: StatusApply, weapon: number): boolean {
  if (!aliveEnemy(e)) return false;
  const chance = Math.min(S.chanceMax, num(apply.chance, 1, 1));
  if (chance <= 0 || (chance < 1 && !w.rngs.arena.chance(chance))) return false;
  return applyCore(w, e, apply, { rank: 1, durMul: 1, base: DOT_ELEMENT[apply.id] !== undefined ? weapon : 0, source: 0, depth: 0, tag: 'proc', src: WORLD_SRC, replacement: false });
}

/* ───────────────────────── 4. 적: 상호작용 ───────────────────────── */

/** 빙결을 깬다(파쇄). 깼으면 true */
export function breakFreeze(w: SimWorld, e: SimEnemy): boolean {
  if (!hasStatus(e.statuses, 'freeze')) return false;
  clearStatus(w, e, 'freeze');
  return true;
}

/** 감전된 적이 직접 타격을 받았다: 중첩 하나를 써서 가장 가까운 다른 적 targets에게 옮긴다(다시 옮지 않는다) */
export function shockTransfer(w: SimWorld, e: SimEnemy, amount: number, by: number): void {
  if (e.shockGap > 0 || amount <= 0) return;
  const s = findStatus(e.statuses, 'shock');
  if (!s) return;
  const buf = takeBuf();
  enemiesInCircle(w, e.x, e.y, S.shock.range, buf);
  sortNearest(buf, e.x, e.y);
  const power = s.power, depth = s.depth;
  let n = 0;
  for (let i = 0; i < buf.length && n < S.shock.targets; i++) {
    const o = buf[i];
    if (o === e) continue;
    if (n === 0) {
      e.shockGap = S.shock.gap;
      s.stacks--;
      if (s.stacks <= 0) removeAt(e.statuses, s);
    }
    n++;
    emit(w, { e: 'vfx', name: 'shockArc', x: e.x, y: e.y, x2: o.x, y2: o.y, element: 'lightning' });
    dealFlat(w, o, amount * power, 'lightning', { by, tag: 'proc', depth, cause: 0, label: 'shock', silent: true, x: e.x, y: e.y });
  }
  giveBuf(buf);
}

/** 화상인 채 죽으면 둘레의 화상 없는 적에게 남은 시간의 일부를 옮긴다. killEnemy가 부른다 */
export function spreadEmbers(w: SimWorld, e: SimEnemy): void {
  const s = findStatus(e.statuses, 'burn');
  if (!s || s.left <= 0) return;
  const b = S.burn;
  const buf = takeBuf();
  enemiesInCircle(w, e.x, e.y, b.emberRadius, buf);
  sortNearest(buf, e.x, e.y);
  let n = 0;
  for (let i = 0; i < buf.length && n < b.emberTargets; i++) {
    const o = buf[i];
    if (o === e || hasStatus(o.statuses, 'burn')) continue;
    const t = slot(o, 'burn', s.source, s.base, s.depth, s.tag, s.src);
    if (!t) continue;
    n++;
    t.left = s.left * b.emberDurationMul;
    t.dur = t.left;
    t.power = s.power;
    t.stacks = s.stacks;
    t.base = s.base;
    t.tick = STATUS_DEFS.burn.tick ?? 0.5;
    emit(w, { e: 'vfx', name: 'ember', x: e.x, y: e.y, x2: o.x, y2: o.y, element: 'fire' });
    emit(w, { e: 'status', target: o.id, id: 'burn', x: o.x, y: o.y });
  }
  giveBuf(buf);
}

/* ───────────────────────── 5. 강인함 ───────────────────────── */

const stunSecOf = (e: SimEnemy): number => (e.boss ? P.stunSec.boss : isEliteLike(e) ? P.stunSec.elite : P.stunSec.normal);
const growthOf = (e: SimEnemy): number => (e.boss ? P.growth.boss : isEliteLike(e) ? P.growth.elite : P.growth.normal);

/** 기절 누적. amount에는 때린 쪽의 stunMul이 이미 들어 있고 받는 쪽 배율(poiseMul)은 여기서 곱한다. 넘치면 기절시키고 true */
export function addPoise(w: SimWorld, e: SimEnemy, amount: number, by: number): boolean {
  if (amount <= 0 || !aliveEnemy(e) || e.poiseMax <= 0) return false;
  if (!P.gainWhileStunned && e.state === 'stunned') return false;
  e.stagger += amount * e.poiseMul;
  e.poiseIdle = 0;
  if (e.stagger < e.poiseMax * e.poiseGrow) return false;
  e.stagger = 0;
  e.poiseGrow = Math.min(P.growthMax, e.poiseGrow * growthOf(e));
  e.poiseReset = P.growthResetSec;
  const dur = stunSecOf(e);
  const s = slot(e, 'stun', by, 0, 0, 'proc', '');
  if (s) {
    s.left = Math.max(s.left, dur);
    s.dur = s.left;
  }
  if (e.state !== 'frozen') e.state = 'stunned';
  e.stateT = 0;
  e.stateDur = dur;
  interruptEnemy(w, e);
  emit(w, { e: 'stagger', target: e.id, x: e.x, y: e.y });
  const a = actorById(w, by);
  if (a && a === w.hero) addHitstop(w, ACTIONS.hitstop.stun);
  return true;
}

/* ───────────────────────── 6. 액터 ───────────────────────── */

const heroControlSec = (id: StatusId): number => {
  const h = S.hero;
  return id === 'freeze' ? h.freezeSec : id === 'stun' ? h.stunSec : id === 'root' ? h.rootSec : h.fearSec;
};

/** 영웅·동료에게 건다. base는 그 적의 기준 피해, source는 적 id(환경 0) */
export function applyStatusToActor(w: SimWorld, a: SimActor, apply: StatusApply, source: number, base: number): boolean {
  if (!isUp(a) || w.lab.god) return false;
  const chance = Math.min(S.chanceMax, num(apply.chance, 1, 1));
  if (chance <= 0 || (chance < 1 && !w.rngs.combat.chance(chance))) return false;
  const id = apply.id;
  const def = STATUS_DEFS[id];
  const control = id === 'freeze' || id === 'stun' || id === 'root' || id === 'fear';
  // 기절의 누적치(power)는 영웅에게 쓰지 않는다. 영웅은 즉시 정해진 시간만 멈춘다
  if (control && a.controlImmune > 0) return false;
  let s = findStatus(a.statuses, id);
  const fresh = s === null;
  if (!s) {
    s = newStatus(id, source, 0, 0, 'proc', WORLD_SRC);
    a.statuses.push(s);
  }
  const dur = control ? heroControlSec(id) : num(apply.duration, 1, def.duration);
  s.left = Math.max(s.left, dur);
  s.dur = Math.max(s.dur, s.left);
  s.source = source;
  if (def.kind === 'dot') {
    s.base = Math.max(s.base, base);
    if (apply.power !== undefined) s.power = Math.max(s.power, num(apply.power));
    const add = apply.stacks !== undefined ? Math.max(0, Math.floor(num(apply.stacks))) : apply.power !== undefined ? 0 : 1;
    s.stacks = Math.min(def.maxStacks, s.stacks + add);
    if (s.tick <= 0) s.tick = def.tick ?? 0.5;
  } else if (id === 'chill' || id === 'shock') {
    s.power = Math.max(s.power, num(apply.power, 1, def.power));
    // stacks 0은 중첩을 더하지 않고 시간만 채운다(장판의 둔화가 틱마다 쌓이지 않게). 새로 걸리면 한 중첩
    const want = apply.stacks !== undefined ? Math.floor(num(apply.stacks, 1, 1)) : 1;
    const add = want > 0 ? want : fresh ? 1 : 0;
    s.stacks = Math.min(id === 'chill' ? S.chill.freezeAt - 1 : def.maxStacks, s.stacks + add);
  } else if (!control) {
    s.power = Math.max(s.power, num(apply.power, 1, def.power));
    s.stacks = 1;
  }
  if (id === 'stun' || id === 'freeze') interruptActor(w, a);
  if (fresh) emit(w, { e: 'status', target: a.id, id, x: a.x, y: a.y });
  return true;
}

/* ───────────────────────── 7. 버프 ───────────────────────── */

const NO_TRIGGERS: BuildSource['triggers'] = [];
const NO_MOVES: BuildSource['moves'] = [];
const NO_MODS: BuildSource['mods'] = [];

/** 같은 id를 다시 걸면 남은 시간을 새로 채우고 중첩을 더한다. 지속 능력치는 받지 않는다(판정집 6) */
export function addBuff(w: SimWorld, a: SimActor, spec: BuffSpec, rank: number, ctx: SourceCtx | null): void {
  if (a.dead) return;
  const dur = num(spec.duration, rank);
  if (dur <= 0) return;
  const max = Math.max(1, Math.floor(num(spec.maxStacks, rank, 1)));
  for (let i = 0; i < a.buffs.length; i++) {
    const b = a.buffs[i];
    if (b.spec.id !== spec.id) continue;
    b.left = dur;
    b.dur = dur;
    const before = b.stacks;
    b.stacks = Math.min(max, b.stacks + 1);
    const rankChanged = b.rank !== rank;
    b.rank = rank;
    b.spec = spec;
    b._src.rank = rank;
    if (ctx) b._src.mul = ctx.mul;
    if (b.stacks !== before || rankChanged) markBuffs(a, spec);
    return;
  }
  const src: BuildSource = {
    id: `buff:${spec.id}`, kind: 'buff', rank, mul: ctx ? ctx.mul : 1, durShare: 1, mods: spec.mods ?? NO_MODS, triggers: spec.triggers ?? NO_TRIGGERS, moves: spec.moves ?? NO_MOVES,
  };
  const b: SimBuff = { spec, left: dur, stacks: 1, rank, source: ctx ? ctx.owner : 0, _src: src, dur };
  a.buffs.push(b);
  markBuffs(a, spec);
}
/** 버프를 없애고 사라진 중첩 수를 돌려준다 */
export function removeBuff(w: SimWorld, a: SimActor, id: string): number {
  for (let i = 0; i < a.buffs.length; i++) {
    const b = a.buffs[i];
    if (b.spec.id !== id) continue;
    a.buffs.splice(i, 1);
    markBuffs(a, b.spec);
    return b.stacks;
  }
  return 0;
}
/** 그 행동이 끝났다. consumeOn이 같은 버프를 지운다 */
export function consumeBuffs(w: SimWorld, a: SimActor, on: NonNullable<BuffSpec['consumeOn']>): void {
  for (let i = a.buffs.length - 1; i >= 0; i--) {
    const b = a.buffs[i];
    if (b.spec.consumeOn !== on) continue;
    a.buffs.splice(i, 1);
    markBuffs(a, b.spec);
  }
}

/* ───────────────────────── 8. 한 단계 ───────────────────────── */

export function stepStatuses(w: SimWorld, dt: number): void {
  const list = w.enemies;
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!aliveEnemy(e)) continue;
    stepEnemy(w, e, dt);
  }
  for (let i = 0; i < w.actors.length; i++) stepActorStatuses(w, w.actors[i], dt);
}

function stepEnemy(w: SimWorld, e: SimEnemy, dt: number): void {
  if (e.chillCapLeft > 0) e.chillCapLeft = Math.max(0, e.chillCapLeft - dt);
  if (e.burstGap > 0) e.burstGap = Math.max(0, e.burstGap - dt);
  if (e.shockGap > 0) e.shockGap = Math.max(0, e.shockGap - dt);
  if (e.flinchGap > 0) e.flinchGap = Math.max(0, e.flinchGap - dt);
  if (e.shatterGap > 0) e.shatterGap = Math.max(0, e.shatterGap - dt);

  // 강인함: 마지막 누적 뒤 decayDelay가 지나면 줄고, 단단해짐은 growthResetSec마다 한 단계 풀린다
  e.poiseIdle += dt;
  if (e.stagger > 0 && e.poiseIdle >= P.decayDelay) e.stagger = Math.max(0, e.stagger - e.poiseMax * e.poiseGrow * P.decayPerSec * dt);
  if (e.poiseGrow > 1) {
    e.poiseReset -= dt;
    if (e.poiseReset <= 0) {
      e.poiseGrow = Math.max(1, e.poiseGrow / growthOf(e));
      e.poiseReset = P.growthResetSec;
    }
  }
  for (let k = 0; k < e.control.length; k++) {
    const r = e.control[k];
    if (r.immune > 0) r.immune = Math.max(0, r.immune - dt);
    if (r.reset > 0) {
      r.reset -= dt;
      if (r.reset <= 0) r.repeats = 0;
    }
  }

  const sts = e.statuses;
  for (let k = 0; k < sts.length; k++) {
    const s = sts[k];
    const def = STATUS_DEFS[s.id];
    if (def.kind === 'dot') {
      s.tick -= dt;
      while (s.tick <= TICK_EPS && s.left > 0 && aliveEnemy(e)) {
        const period = def.tick ?? 0.5;
        s.tick += period;
        const amount = s.base * (s.power + s.stacks * def.power) * period;
        if (amount > 0) dealFlat(w, e, amount, DOT_ELEMENT[s.id] ?? 'physical', { by: s.source, tag: s.tag, depth: s.depth, cause: 0, label: s.id, silent: true });
      }
      if (!aliveEnemy(e)) return;
    }
    s.left -= dt;
  }
  // 끝난 것을 걷는다(순서를 지킨다)
  let n = 0;
  let ended = false;
  for (let k = 0; k < sts.length; k++) {
    const s = sts[k];
    if (s.left > 0) {
      sts[n++] = s;
      continue;
    }
    ended = true;
    if (s.id === 'freeze') e.chillCapLeft = S.chill.afterFreezeSec;
    if (CONTROLS.includes(s.id)) controlEntry(e, s.id).immune = C.immuneAfterSec;
  }
  sts.length = n;
  if (ended) resetState(e);
}

function stepActorStatuses(w: SimWorld, a: SimActor, dt: number): void {
  if (a.controlImmune > 0) a.controlImmune = Math.max(0, a.controlImmune - dt);
  const sts = a.statuses;
  if (sts.length > 0) {
    if (!isUp(a)) sts.length = 0;
    let n = 0;
    for (let k = 0; k < sts.length; k++) {
      const s = sts[k];
      const def = STATUS_DEFS[s.id];
      if (def.kind === 'dot') {
        s.tick -= dt;
        while (s.tick <= TICK_EPS && s.left > 0 && isUp(a)) {
          const period = def.tick ?? 0.5;
          s.tick += period;
          const amount = s.base * (s.power + s.stacks * def.power) * period;
          const src = enemyById(w, s.source);
          if (amount > 0) hurtActor(w, a, { amount, element: DOT_ELEMENT[s.id] ?? 'physical', attack: 'dot', source: s.source, x: src ? src.x : a.x, y: src ? src.y : a.y, level: src ? src.level : w.areaLevel, periodic: true });
        }
      }
      s.left -= dt;
      if (s.left > 0) sts[n++] = s;
      else if (CONTROLS.includes(s.id)) a.controlImmune = Math.max(a.controlImmune, S.hero.controlImmuneSec);
    }
    if (isUp(a)) sts.length = n;
  }
  const buffs = a.buffs;
  if (buffs.length > 0) {
    let n = 0;
    for (let k = 0; k < buffs.length; k++) {
      const b = buffs[k];
      b.left -= dt;
      if (b.left > 0) buffs[n++] = b;
      else markBuffs(a, b.spec);
    }
    buffs.length = n;
  }
}
