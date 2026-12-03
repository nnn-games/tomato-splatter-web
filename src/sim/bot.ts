// 자동 조종(pilot): 위험 읽기(적 예고·적 탄·적 장판·전장 위험물), 걸어서·굴러서 피하기, 표적과 싸움 거리, 연속기·강공격·휠윈드·전장 기술·궁극, 기력 관리, 물약, 쓰러진 사람 일으키기.
// 영웅의 자동 시험(botInput)과 동료(allies.allyInput)가 같은 조종을 쓰고 성향 값(PilotTune)만 다르다. 봇의 난수는 w.rngs.bot만 쓴다(전투 결과를 바꾸지 않는다).
import type { Ability, Effect, PlayerInput, Rng, World } from '@/core/contracts';
import { DT, num } from '@/core/util';
import { ACTIONS, getPotion, swingTiming } from '@/data/index';
import { ext } from './actors';
import { GEAR, VENT } from './arenaRules';
import type { SimActor, SimEnemy, SimWorld } from './internal';
import { hittable, isEliteLike, isUp, sim } from './internal';
import { countEnemies, densestEnemy, enemiesInCircle, giveBuf, nearestEnemy, takeBuf } from './spatial';
import { abilityMana, derived, moves } from './stats';
import { hasStatus } from './status';

export type BotSkill = 'novice' | 'average' | 'expert';

/* ───────────────────────── 1. 성향 ───────────────────────── */

/** 사람 하나의 손버릇. 봇 세 수준과 동료 세 성격이 이 값만 다르다 */
export interface PilotTune {
  /** 예고·탄을 보고 움직이기까지(초) */ react: number;
  /** 예고·탄 하나를 알아차릴 확률 */ notice: number;
  /** 피해야 할 때 구르기를 쓰는 비율. 나머지는 걷는다 */ rollShare: number;
  /** 예고가 끝나는 순간에 맞춰 굴러 완벽 구르기를 노린다 */ perfect: boolean;
  /** 조준 오차의 최대 각(라디안) */ aimError: number;
  /** 표적·조준·버튼을 다시 정하는 간격(초) */ think: number;
  /** 휘두름마다 손을 떼어 연속기를 놓칠 확률과 뗀 시간(그 무기 comboReset의 배율) */ comboDrop: number; dropMul: number;
  /** 강공격·기술·궁극을 쓸 수 있을 때 판단마다 실제로 누를 확률 */ useChance: number;
  /** 강공격·휠윈드가 남겨 두는 기력(최대 기력 비율). 기술·궁극 몫이다 */ manaReserve: number;
  /** 휠윈드를 시작하는 둘레 적 수 */ whirlAt: number;
  /** 물약을 마시는 생명력 비율(0이면 마시지 않는다) */ potionAt: number;
  /** 이 생명력 비율 아래면 물러서며 싸운다 */ retreatAt: number;
  /** 싸우는 거리(기본 공격 사거리 배율) */ reach: number;
  /** 쓰러진 사람에게 가기 시작하는 거리 */ reviveSeek: number;
  /** 치고 빠지기: 이만큼 붙어 싸우면 잠깐 물러선다(초, 0이면 없음) */ kite: number;
  /** 표적 고르기: near 가까운 적 · elite 정예·보스 먼저 · guard 지킬 사람을 노리는 적 먼저 */ focus: 'near' | 'elite' | 'guard';
  /** 위험 모양에 더하는 여유(스터드) */ margin: number;
  /** 걸어 나갈 시간에 더 두는 여유(초). 클수록 일찍 싸움을 멈추고 피한다 */ slack: number;
}

export const BOT_TUNES: Readonly<Record<BotSkill, PilotTune>> = {
  novice: {
    react: 0.45, notice: 0.55, rollShare: 0.35, perfect: false, aimError: 0.3, think: 0.28, comboDrop: 0.22, dropMul: 1.4, useChance: 0.35, manaReserve: 0,
    whirlAt: 2, potionAt: 0.22, retreatAt: 0, reach: 0.95, reviveSeek: 12, kite: 0, focus: 'near', margin: 0.2, slack: 0.5,
  },
  average: {
    react: 0.26, notice: 0.8, rollShare: 0.7, perfect: false, aimError: 0.12, think: 0.16, comboDrop: 0.06, dropMul: 1.2, useChance: 0.7, manaReserve: 0.15,
    whirlAt: 3, potionAt: 0.35, retreatAt: 0.22, reach: 0.9, reviveSeek: 20, kite: 0, focus: 'elite', margin: 0.4, slack: 0.3,
  },
  expert: {
    react: 0.12, notice: 0.97, rollShare: 1, perfect: true, aimError: 0.03, think: 0.08, comboDrop: 0, dropMul: 1, useChance: 1, manaReserve: 0.25,
    whirlAt: 3, potionAt: 0.45, retreatAt: 0.3, reach: 0.85, reviveSeek: 28, kite: 0, focus: 'elite', margin: 0.6, slack: 0.15,
  },
};

/** 조종의 기억. 영웅 봇은 w._bot, 동료는 allies의 상태가 들고 있다 */
export interface PilotState {
  thinkLeft: number; target: number; aimErr: number;
  /** 걸어서 피하는 중: 남은 시간과 방향, 고른 곳까지의 거리와 그곳이 안전한가 */ dodgeLeft: number; dodgeX: number; dodgeY: number; escDist: number; escSafe: boolean;
  /** 지난 단계에 누른 순간 버튼(같은 버튼을 두 단계 이어 누르지 않는다) */ last: number;
  /** 손을 뗀 남은 시간, 지난 단계에 본 휘두름의 진행(휘두르지 않으면 -1) */ dropLeft: number; swingT: number;
  /** 붙어 싸운 시간, 물러서는 남은 시간, 다음 물러서기까지 */ engagedT: number; kiteLeft: number; fleeCd: number;
  /** 이번 판단에서 정한 것 */ moveX: number; moveY: number; wantBasic: boolean; wantWhirl: boolean; press: number; potion: number;
  /** 알아차림 굴림의 소금(판마다 다르다) */ salt: number;
  out: PlayerInput;
}

const B_HEAVY = 1, B_SKILL = 2, B_ULT = 4, B_EVADE = 8;
/** 완벽 구르기를 노릴 때 구르는 순간(예고가 이만큼 남았을 때). 예고는 실제 타격보다 0.05초 길다 */
const PERFECT_AT = 0.2;

export function newPilot(seed: number): PilotState {
  return {
    thinkLeft: 0, target: 0, aimErr: 0, dodgeLeft: 0, dodgeX: 0, dodgeY: 0, escDist: 0, escSafe: true, last: 0, dropLeft: 0, swingT: -1, engagedT: 0, kiteLeft: 0, fleeCd: 0,
    moveX: 0, moveY: 0, wantBasic: false, wantWhirl: false, press: 0, potion: -1, salt: seed >>> 0,
    out: { moveX: 0, moveY: 0, aimX: 0, aimY: 0, basic: false, heavy: false, whirl: false, evade: false, skill: false, ultimate: false, swap: false, interact: false, potion: -1 },
  };
}

/** 조종에 덧붙이는 사정. 동료는 곁에 둘 사람과 거리, 지킬 사람을 준다 */
export interface PilotOpts {
  /** 이 사람에게서 leash 넘게 떨어지지 않는다 */ anchor: SimActor | null; leash: number;
  /** focus 'guard'가 지키는 사람 */ protect: SimActor | null;
  /** 다른 액터와 몸이 겹치지 않게 벌린다 */ spacing: number;
  /** 밟지 않을 전장 물체(영웅이 줍게 양보) */ yieldPickups: boolean;
}
const NO_OPTS: PilotOpts = { anchor: null, leash: Infinity, protect: null, spacing: 1.6, yieldPickups: false };

/* ───────────────────────── 2. 위험 ───────────────────────── */

const enum Shape { Circle, Arc, Line, Ring }
/** 위험 하나. left는 맞기까지 남은 시간, lasting이면 머무는 동안 계속 아프다(장판·물체) */
interface Threat {
  shape: Shape; x: number; y: number; angle: number; half: number; r: number; inner: number; len: number; hw: number; left: number; lasting: boolean;
  /** 방향의 단위 벡터와 감싸는 원(빠른 거르기). seal이 채운다 */ ux: number; uy: number; bx: number; by: number; br: number;
}
const THREATS: Threat[] = [];
let threatN = 0;
function pushThreat(shape: Shape, x: number, y: number, left: number, lasting: boolean): Threat {
  const t = THREATS[threatN] ?? (THREATS[threatN] = { shape, x, y, angle: 0, half: 0, r: 0, inner: 0, len: 0, hw: 0, left, lasting, ux: 1, uy: 0, bx: x, by: y, br: 0 });
  threatN++;
  t.shape = shape; t.x = x; t.y = y; t.angle = 0; t.half = 0; t.r = 0; t.inner = 0; t.len = 0; t.hw = 0; t.left = left; t.lasting = lasting;
  return t;
}
/** 모양 값을 다 채운 뒤 방향과 감싸는 원을 계산한다 */
function seal(): void {
  for (let i = 0; i < threatN; i++) {
    const t = THREATS[i];
    t.ux = Math.cos(t.angle);
    t.uy = Math.sin(t.angle);
    if (t.shape === Shape.Line) {
      t.bx = t.x + (t.ux * t.len) / 2;
      t.by = t.y + (t.uy * t.len) / 2;
      t.br = t.len / 2 + t.hw;
    } else {
      t.bx = t.x;
      t.by = t.y;
      t.br = t.r;
    }
  }
}

/** 지금 몸으로 맞기 시작할 만큼 남은 시간 안의 위험만 본다 */
const HORIZON = 1.6;
/** 피할 곳을 찾는 거리(가장 먼 후보 + 여유). 이보다 먼 위험은 모으지 않는다 */
const ESCAPE_REACH = 9;
/** 탄을 앞으로 내다보는 시간 */
const SHOT_AHEAD = 0.7;

function inside(t: Threat, x: number, y: number, m: number): boolean {
  const bx = x - t.bx, by = y - t.by, br = t.br + m;
  if (bx * bx + by * by > br * br) return false;
  const dx = x - t.x, dy = y - t.y;
  switch (t.shape) {
    case Shape.Circle:
      return true;
    case Shape.Ring: {
      const r = Math.max(0, t.inner - m);
      return dx * dx + dy * dy >= r * r;
    }
    case Shape.Arc: {
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= m + 0.6) return true;
      // 가운데 방향과의 각도는 cos로 견준다(atan2를 피한다)
      const cos = (dx * t.ux + dy * t.uy) / d;
      const half = t.half + m / d;
      return half >= Math.PI || cos >= Math.cos(half);
    }
    case Shape.Line: {
      const along = dx * t.ux + dy * t.uy;
      if (along < -m || along > t.len + m) return false;
      return Math.abs(dy * t.ux - dx * t.uy) <= t.hw + m;
    }
  }
}

/** 판마다 다른 소금으로 id 하나를 0~1로 굴린다(난수 줄기를 쓰지 않아 상태가 늘지 않는다) */
function roll01(id: number, salt: number): number {
  let h = (Math.imul(id, 0x9e3779b1) + Math.imul(salt, 0x85ebca77)) | 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** 영웅에게 양보하는 줍는 물체(펼친 책·별 부스러기, docs/07-arenas.md 동료) */
const PICKUP_PREFIX: readonly string[] = ['tome_', 'star_shard'];
const YIELD_RANGE = 5;

/** a가 알아차린 위험을 THREATS에 모은다 */
function gather(w: SimWorld, a: SimActor, tune: PilotTune, st: PilotState, opts: PilotOpts): void {
  threatN = 0;
  const reach = ESCAPE_REACH;
  for (let i = 0; i < w.telegraphs.length; i++) {
    const t = w.telegraphs[i];
    if (t.gone || t.team !== 'enemy') continue;
    if (t.t < tune.react || roll01(t.id, st.salt) >= tune.notice) continue;
    const left = t.dur - t.t;
    if (left > HORIZON || left < -0.05) continue;
    if (t.shape !== 'line') {
      const size = Math.max(t.radius, t.inner) + reach;
      if (Math.abs(t.x - a.x) > size || Math.abs(t.y - a.y) > size) continue;
    }
    let th: Threat;
    switch (t.shape) {
      case 'circle':
        if (t.radius <= 0) continue;
        th = pushThreat(Shape.Circle, t.x, t.y, left, false);
        th.r = t.radius;
        break;
      case 'ring':
        if (t.radius <= 0) continue;
        th = pushThreat(Shape.Ring, t.x, t.y, left, false);
        th.r = t.radius;
        th.inner = t.inner;
        break;
      case 'arc':
        if (t.radius <= 0) continue;
        th = pushThreat(Shape.Arc, t.x, t.y, left, false);
        th.r = t.radius;
        th.angle = t.angle;
        th.half = (Math.min(360, t.arcDeg) * Math.PI) / 360;
        break;
      case 'line': {
        if (t.length <= 0) continue;
        const ux = Math.cos(t.angle), uy = Math.sin(t.angle);
        const ax = a.x - t.x, ay = a.y - t.y;
        const along = Math.max(0, Math.min(t.length, ax * ux + ay * uy));
        if (Math.hypot(ax - ux * along, ay - uy * along) > t.width / 2 + reach) continue;
        th = pushThreat(Shape.Line, t.x, t.y, left, false);
        th.angle = t.angle;
        th.len = t.length;
        th.hw = Math.max(0.3, t.width / 2);
        break;
      }
    }
  }
  for (let i = 0; i < w.projectiles.length; i++) {
    const p = w.projectiles[i];
    if (p.gone || p.team !== 'enemy' || p.age < tune.react * 0.6 || roll01(p.id, st.salt ^ 0x5bd1) >= tune.notice) continue;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp < 0.1) continue;
    const ahead = Math.min(SHOT_AHEAD, Math.max(0, p.life - p.age));
    const dx = a.x - p.x, dy = a.y - p.y;
    const along = (dx * p.vx + dy * p.vy) / sp;
    if (along < -1 || along > sp * ahead + 2) continue;
    // 지나가는 길에서 멀면 피할 곳을 고를 때도 상관없다
    const hw = p.radius + Math.max(0, p.width / 2);
    if (Math.abs(dx * p.vy - dy * p.vx) / sp > hw + reach) continue;
    const th = pushThreat(Shape.Line, p.x, p.y, Math.max(0, along) / sp, false);
    th.angle = Math.atan2(p.vy, p.vx);
    th.len = sp * ahead;
    th.hw = hw;
  }
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.gone || z.team !== 'enemy') continue;
    if (Math.abs(z.x - a.x) > z.radius + reach || Math.abs(z.y - a.y) > z.radius + reach) continue;
    const th = pushThreat(Shape.Circle, z.x, z.y, Math.max(0, z.delay), true);
    th.r = z.radius;
  }
  for (let i = 0; i < w.objects.length; i++) {
    const o = w.objects[i];
    if (o.gone || o.kind === 'trap') continue;
    // 위험물로 보는 전장 물체: 분출구는 달아오르는 동안(phase 0~1)과 켜진 동안, 톱니판은 바깥 이빨 테두리
    if (o.kind === 'vent' && (o.active || o.phase > 0)) {
      const th = pushThreat(Shape.Circle, o.x, o.y, o.active ? 0 : (1 - o.phase) * VENT.warm, true);
      th.r = o.radius;
    } else if (o.kind === 'gear') {
      const th = pushThreat(Shape.Ring, o.x, o.y, 0, true);
      th.r = o.radius;
      th.inner = Math.max(0, o.radius - GEAR.teethWidth);
    }
    if (opts.yieldPickups && a !== w.hero && Math.hypot(w.hero.x - o.x, w.hero.y - o.y) <= YIELD_RANGE + o.radius) {
      for (let k = 0; k < PICKUP_PREFIX.length; k++) {
        if (!o.kind.startsWith(PICKUP_PREFIX[k])) continue;
        const th = pushThreat(Shape.Circle, o.x, o.y, 0, true);
        th.r = o.radius + 0.6;
      }
    }
  }
  seal();
}

/** (x, y)에 걸린 한 번 맞는 위험 가운데 가장 급한 것의 남은 시간(없으면 Infinity). 오래 머무는 위험에 들어 있으면 LASTING이 켜진다 */
let LASTING = false;
function urgency(x: number, y: number, m: number): number {
  let best = Infinity;
  LASTING = false;
  for (let i = 0; i < threatN; i++) {
    const t = THREATS[i];
    if (!inside(t, x, y, m)) continue;
    if (t.lasting) LASTING = true;
    else if (t.left < best) best = t.left;
  }
  return best;
}
/** 지나가는 길의 위험 수(끝점과 가운데) */
function pathRisk(x0: number, y0: number, x1: number, y1: number, m: number): number {
  let n = 0;
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  for (let i = 0; i < threatN; i++) {
    const t = THREATS[i];
    if (inside(t, x1, y1, m)) n += 2;
    else if (inside(t, mx, my, m)) n += t.lasting ? 0.5 : 1;
  }
  return n;
}

/* ───────────────────────── 3. 피할 곳 ───────────────────────── */

const DIRS = 16;
const DIR_X = Array.from({ length: DIRS }, (_, i) => Math.cos((i / DIRS) * Math.PI * 2));
const DIR_Y = Array.from({ length: DIRS }, (_, i) => Math.sin((i / DIRS) * Math.PI * 2));
const ESCAPE_STEPS: readonly number[] = [2.5, 4.5, 7];
const WALL_KEEP = 2;
/** 고른 곳: 방향, 거리, 위험 수 */
const PICK = { x: 0, y: 0, dist: 0, risk: 0 };

/** 위험 밖으로 나갈 방향. prefX·prefY 쪽(가려던 곳)을 조금 더 좋아한다 */
function escape(w: SimWorld, a: SimActor, m: number, prefX: number, prefY: number, fixed: number): boolean {
  enemiesInCircle(w, a.x, a.y, ESCAPE_REACH + CROWD_R, NEAR);
  const lim = w.halfSize - a.radius - WALL_KEEP;
  let best = Infinity;
  PICK.risk = Infinity;
  for (let s = 0; s < ESCAPE_STEPS.length; s++) {
    const dist = fixed > 0 ? fixed : ESCAPE_STEPS[s];
    for (let i = 0; i < DIRS; i++) {
      let x = a.x + DIR_X[i] * dist, y = a.y + DIR_Y[i] * dist;
      const wall = Math.max(0, Math.abs(x) - lim, Math.abs(y) - lim);
      if (x > lim) x = lim;
      else if (x < -lim) x = -lim;
      if (y > lim) y = lim;
      else if (y < -lim) y = -lim;
      const risk = pathRisk(a.x, a.y, x, y, m);
      const crowd = crowdAt(x, y);
      const score = risk * 10 + dist * 0.35 + wall * 2 + crowd * 0.8 - (DIR_X[i] * prefX + DIR_Y[i] * prefY) * 0.6;
      if (score < best) {
        best = score;
        PICK.x = DIR_X[i];
        PICK.y = DIR_Y[i];
        PICK.dist = dist;
        PICK.risk = risk;
      }
    }
    if (fixed > 0 || PICK.risk === 0) break;
  }
  return PICK.risk === 0;
}
/** 피할 곳 둘레의 적 수. 후보마다 격자를 다시 뒤지지 않도록 escape 앞에서 가까운 적을 한 번 모은다 */
const NEAR: SimEnemy[] = [];
const CROWD_R = 2.5;
function crowdAt(x: number, y: number): number {
  let n = 0;
  for (let i = 0; i < NEAR.length; i++) {
    const e = NEAR[i];
    const dx = e.x - x, dy = e.y - y, r = CROWD_R + e.radius;
    if (dx * dx + dy * dy <= r * r) n++;
  }
  return n;
}

/** 가려던 쪽이 오래 머무는 위험(장판·물체)으로 들어가면 가장 가까운 안전한 쪽으로 튼다 */
function steer(a: SimActor, gx: number, gy: number, m: number): void {
  const len = Math.hypot(gx, gy);
  if (len < 1e-3) {
    STEER.x = 0;
    STEER.y = 0;
    return;
  }
  const ux = gx / len, uy = gy / len;
  STEER.x = ux;
  STEER.y = uy;
  const look = 1.8;
  if (!blocked(a.x + ux * look, a.y + uy * look, a.x, a.y, m)) return;
  let best = -Infinity;
  for (let i = 0; i < DIRS; i++) {
    const dot = DIR_X[i] * ux + DIR_Y[i] * uy;
    if (dot <= best || blocked(a.x + DIR_X[i] * look, a.y + DIR_Y[i] * look, a.x, a.y, m)) continue;
    best = dot;
    STEER.x = DIR_X[i];
    STEER.y = DIR_Y[i];
  }
}
const STEER = { x: 0, y: 0 };
/** 지금 있는 곳은 빼고, 새로 들어가는 오래 머무는 위험이 있는가 */
function blocked(x: number, y: number, fromX: number, fromY: number, m: number): boolean {
  for (let i = 0; i < threatN; i++) {
    const t = THREATS[i];
    if (t.lasting && inside(t, x, y, m) && !inside(t, fromX, fromY, 0)) return true;
  }
  return false;
}

/* ───────────────────────── 4. 행동 모양 ───────────────────────── */

interface Reach { range: number; hasHit: boolean }
const REACH = new WeakMap<readonly Effect[], Reach>();
/** 효과 목록이 닿는 거리와 피해를 주는가(생존형 판정) */
function reachOf(list: readonly Effect[]): Reach {
  let r = REACH.get(list);
  if (r) return r;
  let range = 0, hasHit = false;
  const walk = (l: readonly Effect[], base: number): void => {
    for (const e of l) {
      switch (e.k) {
        case 'arc': range = Math.max(range, base + num(e.range)); hasHit = true; break;
        case 'line': case 'wave': range = Math.max(range, base + num(e.length)); hasHit = true; break;
        case 'beam': range = Math.max(range, base + num(e.length)); hasHit = true; break;
        case 'circle': case 'spin': case 'explode': range = Math.max(range, base + num(e.radius)); hasHit = true; break;
        case 'shot': range = Math.max(range, base + num(e.speed) * num(e.life)); hasHit = true; break;
        case 'chain': range = Math.max(range, base + num(e.range)); hasHit = true; break;
        case 'strike': case 'trap': range = Math.max(range, base + num(e.radius) + 6); hasHit = true; break;
        case 'orbit': range = Math.max(range, base + num(e.radius) + num(e.size)); hasHit = true; break;
        case 'zone': range = Math.max(range, base + num(e.radius)); if (e.hit || e.status) hasHit = true; break;
        case 'summon': range = Math.max(range, base + 8); hasHit = true; break;
        case 'execute': case 'status': case 'push': case 'pull': range = Math.max(range, base + num(e.radius)); if (e.k !== 'pull') hasHit = true; break;
        case 'dash': {
          range = Math.max(range, base + num(e.distance));
          if (e.hit) hasHit = true;
          if (e.end) walk(e.end, base + num(e.distance));
          break;
        }
        case 'leap': walk(e.land, base + num(e.distance)); break;
        case 'repeat': walk(e.do, base); break;
        case 'seq': for (const s of e.steps) walk(s.do, base); break;
        case 'random': walk(e.from, base); break;
        case 'consume': if (e.do) walk(e.do, base); if (e.perStack) walk(e.perStack, base); break;
        default: break;
      }
    }
  };
  walk(list, 0);
  r = { range: Math.max(2, range), hasHit };
  REACH.set(list, r);
  return r;
}

/** 쓸 만한가(docs/03-ultimates.md 동료와 자동 시험): ai.range 안의 적이 minEnemies 이상이거나 정예·보스. 생존형은 생명력 60% 아래면 적 수를 보지 않는다 */
const SURVIVE_BELOW = 0.6;
function worthUsing(w: SimWorld, a: SimActor, ab: Ability, target: SimEnemy | null): boolean {
  const r = reachOf(ab.effects);
  const lifePct = a.life / Math.max(1, a.maxLife);
  if (!r.hasHit) return lifePct < SURVIVE_BELOW || (a.shieldHp <= 0 && countEnemies(w, a.x, a.y, 6) >= 3);
  const range = ab.ai?.range ?? r.range;
  const min = ab.ai?.minEnemies ?? 2;
  if (target && (target.boss || isEliteLike(target)) && Math.hypot(target.x - a.x, target.y - a.y) - target.radius <= range) return true;
  return countEnemies(w, a.x, a.y, range) >= min;
}

/* ───────────────────────── 5. 표적 ───────────────────────── */

const TARGET_RANGE = 40;
function pickTarget(w: SimWorld, a: SimActor, tune: PilotTune, opts: PilotOpts): SimEnemy | null {
  // 고르는 범위 밖에만 적이 남았으면(구석의 싹·포대) 거리와 상관없이 가장 가까운 적에게 간다. 웨이브가 끝나야 하므로
  return pickNear(w, a, tune, opts) ?? nearestEnemy(w, a.x, a.y);
}
function pickNear(w: SimWorld, a: SimActor, tune: PilotTune, opts: PilotOpts): SimEnemy | null {
  if (tune.focus === 'near') return nearestEnemy(w, a.x, a.y, TARGET_RANGE);
  const guard = tune.focus === 'guard' ? opts.protect : null;
  let best: SimEnemy | null = null;
  let bestS = Infinity;
  const g = w._grid;
  for (let i = 0; i < g.count; i++) {
    const e = g.items[i];
    if (!hittable(e)) continue;
    const d = Math.hypot(e.x - a.x, e.y - a.y) - e.radius;
    if (d > TARGET_RANGE) continue;
    let s = d;
    if (guard !== null) {
      s = Math.hypot(e.x - guard.x, e.y - guard.y) * 0.7 + d * 0.3;
      if (e.target === guard.id) s -= 4;
    }
    if (e.boss) s -= 6;
    else if (isEliteLike(e)) s -= 5;
    if (e.hp < e.maxHp * 0.3) s -= 1.5;
    // 땅속·공중·등장 중은 hittable이 걸렀다. 도망치는 황금 토마토는 가까울 때만 쫓는다
    if (e.role === 'special' && d > 8) s += 10;
    if (s < bestS) {
      bestS = s;
      best = e;
    }
  }
  return best;
}

/* ───────────────────────── 6. 조종 ───────────────────────── */

const MOVE_EPS = 0.05;
/** 생명력이 낮을 때 한 번 물러서는 시간, 다시 물러서기까지 싸우는 시간, 벽에서 이만큼 안쪽이면 가운데로 돈다 */
const FLEE_SEC = 1.6, FLEE_GAP = 3, FLEE_WALL = 7;

function setMove(st: PilotState, x: number, y: number): void {
  const l = Math.hypot(x, y);
  if (l < MOVE_EPS) {
    st.moveX = 0;
    st.moveY = 0;
  } else {
    st.moveX = x / l;
    st.moveY = y / l;
  }
}

/** 쓰러진 사람(아직 일으킬 수 있는) 가운데 가까운 쪽 */
function downedNear(w: SimWorld, a: SimActor, range: number): SimActor | null {
  let best: SimActor | null = null;
  let bestD = range;
  for (let i = 0; i < w.actors.length; i++) {
    const o = w.actors[i];
    if (o === a || o.dead || o.downLeft <= 0) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d < bestD) {
      best = o;
      bestD = d;
    }
  }
  return best;
}

function lifeSlot(a: SimActor, kinds: 'life' | 'mana'): number {
  let pick = -1, pct = -1;
  for (let i = 0; i < a.potions.length; i++) {
    const p = a.potions[i];
    if (!p || p.count <= 0) continue;
    const def = getPotion(p.id);
    const fits = kinds === 'life' ? def.kind !== 'mana' : def.kind !== 'life';
    // 생명력은 회복량이 큰 병, 기력은 기력 병을 회복 병보다 먼저
    const score = def.pct + (kinds === 'mana' && def.kind === 'mana' ? 1 : 0);
    if (fits && score > pct) {
      pct = score;
      pick = i;
    }
  }
  return pick;
}

/** 한 단계의 입력. st.out을 채워 돌려준다(world가 바로 복사한다) */
export function pilot(w: SimWorld, a: SimActor, tune: PilotTune, st: PilotState, rng: Rng, opts: PilotOpts = NO_OPTS, dt = DT): PlayerInput {
  const out = st.out;
  out.basic = out.heavy = out.whirl = out.evade = out.skill = out.ultimate = out.swap = out.interact = false;
  out.potion = -1;
  out.moveX = 0;
  out.moveY = 0;
  if (!isUp(a)) {
    st.last = 0;
    out.aimX = a.x + Math.cos(a.aimAngle);
    out.aimY = a.y + Math.sin(a.aimAngle);
    return out;
  }
  const d = derived(w, a);
  const m = tune.margin + a.radius;
  gather(w, a, tune, st, opts);

  // ── 위험. 싸우다가 걸어 나갈 시간(+여유)만 남으면 움직이고, 걷기로 늦으면 구른다. 완벽 구르기를 노리면 예고 끝까지 싸우다 끝에 맞춰 구른다.
  // 장판·물체는 무적이 듣지 않으므로 바로 걸어 나간다
  st.thinkLeft -= dt;
  const thinking = st.thinkLeft <= 0;
  if (thinking) st.thinkLeft = tune.think * (0.8 + 0.4 * rng.next());
  const left = urgency(a.x, a.y, m);
  let dodging = false;
  /** 새 휘두름을 시작하지 않는다(기본 공격은 타격 전에 구르기로 끊을 수 없다) */
  let hold = false;
  let press = 0;
  if (left < HORIZON || LASTING) {
    const E = ACTIONS.evade;
    const prefX = st.moveX, prefY = st.moveY;
    let safe: boolean;
    if (st.dodgeLeft > 0 && !thinking) {
      // 걸어서 피하는 중에는 판단 사이에 고른 곳을 그대로 쓴다
      PICK.x = st.dodgeX;
      PICK.y = st.dodgeY;
      PICK.dist = st.escDist;
      safe = st.escSafe;
    } else {
      safe = escape(w, a, m, prefX, prefY, 0);
      st.escDist = PICK.dist;
      st.escSafe = safe;
    }
    const stuck = a.action.kind === 'basic' || a.action.kind === 'heavy' ? Math.max(0, a.action.dur - a.action.t) : 0;
    const walkT = PICK.dist / Math.max(1, d.moveSpeed) + stuck;
    const swing = swingTiming(a._cls.combo[a.combo % a._cls.combo.length], d.attackSpeedInc).duration;
    const canRoll = w.lab.evade && a.evadeCharges > 0 && a.evadeGap <= 0 && !hasStatus(a.statuses, 'root') && a.action.kind !== 'evade';
    const wantsRoll = roll01(Math.floor(w.time * 4) ^ a.id, st.salt ^ 0x1f3) < tune.rollShare;
    if (LASTING && left >= HORIZON) {
      st.dodgeLeft = Math.max(st.dodgeLeft, Math.min(1, walkT + 0.1));
      st.dodgeX = PICK.x;
      st.dodgeY = PICK.y;
      dodging = true;
    } else if (tune.perfect && canRoll && wantsRoll) {
      if (left <= PERFECT_AT) {
        escape(w, a, m, prefX, prefY, Math.min(d.evadeDistance, E.distanceMax));
        press |= B_EVADE;
        st.dodgeLeft = 0;
        setMove(st, PICK.x, PICK.y);
        dodging = true;
      } else if (left <= PERFECT_AT + swing + stuck) hold = true;
    } else if (left <= walkT + tune.slack) {
      if (canRoll && wantsRoll && (walkT > left - 0.05 || !safe)) {
        // 구르기 끝이 안전한 쪽으로
        escape(w, a, m, prefX, prefY, Math.min(d.evadeDistance, E.distanceMax));
        press |= B_EVADE;
        st.dodgeLeft = 0;
        setMove(st, PICK.x, PICK.y);
      } else {
        st.dodgeLeft = Math.max(st.dodgeLeft, Math.min(1, walkT + 0.1));
        st.dodgeX = PICK.x;
        st.dodgeY = PICK.y;
      }
      dodging = true;
    } else if (left <= walkT + tune.slack + swing) hold = true;
  }
  if (st.dodgeLeft > 0) {
    st.dodgeLeft -= dt;
    if (!(press & B_EVADE)) setMove(st, st.dodgeX, st.dodgeY);
    dodging = true;
  }

  // ── 판단
  let target = st.target !== 0 ? w._byId.get(st.target) ?? null : null;
  if (target !== null && !hittable(target)) target = null;
  if (thinking || target === null) {
    target = pickTarget(w, a, tune, opts);
    st.target = target ? target.id : 0;
    if (thinking) st.aimErr = (rng.next() * 2 - 1) * tune.aimError;
  }
  if (st.dropLeft > 0) st.dropLeft -= dt;
  if (st.kiteLeft > 0) st.kiteLeft -= dt;

  const lifePct = a.life / Math.max(1, a.maxLife);
  const manaPct = a.mana / Math.max(1, a.maxMana);

  // ── 물약
  if (tune.potionAt > 0 && a.cds.potion <= 0 && thinking) {
    if (lifePct < tune.potionAt) st.potion = lifeSlot(a, 'life');
    else if (manaPct < 0.15 && target !== null) st.potion = lifeSlot(a, 'mana');
  }

  // ── 쓰러진 사람
  const down = dodging ? null : downedNear(w, a, tune.reviveSeek);
  let reviving = false;
  if (down !== null) {
    const dist = Math.hypot(down.x - a.x, down.y - a.y);
    const range = ACTIONS.down.reviveRange * 0.75;
    if (dist > range) setMove(st, down.x - a.x, down.y - a.y);
    else {
      st.moveX = 0;
      st.moveY = 0;
      out.interact = true;
    }
    reviving = true;
  }

  // ── 거리와 버튼
  const shape = a._cls.combo[a.combo % a._cls.combo.length];
  const mv = moves(a);
  const reach = ((shape.range + mv.basic.rangeAdd) * mv.basic.areaMul + shape.lunge * 0.5) * tune.reach;
  let wantBasic = false, wantWhirl = false;
  let gx = 0, gy = 0;
  if (target !== null) {
    const dx = target.x - a.x, dy = target.y - a.y;
    const dist = Math.hypot(dx, dy) - target.radius;
    const near = dist <= reach;
    if (near) st.engagedT += dt;
    else st.engagedT = Math.max(0, st.engagedT - dt);
    if (tune.kite > 0 && st.engagedT > tune.kite && st.kiteLeft <= 0) {
      st.kiteLeft = 0.8;
      st.engagedT = 0;
    }
    // 마실 물약이 없거나 대기 중이면 잠깐 물러선다. 물러서기는 FLEE_SEC씩, 사이에 FLEE_GAP은 다시 싸운다(벽에 붙어 끝나지 않는 웨이브를 막는다)
    if (st.fleeCd > 0) st.fleeCd -= dt;
    if (tune.retreatAt > 0 && lifePct < tune.retreatAt && st.fleeCd <= 0 && st.kiteLeft <= 0 && (a.cds.potion > 0 || tune.potionAt <= 0 || lifeSlot(a, 'life') < 0)) {
      st.kiteLeft = FLEE_SEC;
      st.fleeCd = FLEE_SEC + FLEE_GAP;
    }
    const retreat = st.kiteLeft > 0;
    if (retreat) {
      // 무리의 가운데에서 멀어지되 벽 쪽이면 가운데로 돈다. 붙은 적은 계속 친다
      const buf = takeBuf();
      const n = enemiesInCircle(w, a.x, a.y, 10, buf);
      let cx = 0, cy = 0;
      for (let i = 0; i < n; i++) {
        cx += buf[i].x;
        cy += buf[i].y;
      }
      giveBuf(buf);
      if (n > 0) {
        gx = a.x - cx / n;
        gy = a.y - cy / n;
      } else {
        gx = -dx;
        gy = -dy;
      }
      const gl = Math.hypot(gx, gy) || 1;
      gx /= gl;
      gy /= gl;
      const edge = w.halfSize - FLEE_WALL;
      if (Math.abs(a.x) > edge) gx -= Math.sign(a.x) * 1.5;
      if (Math.abs(a.y) > edge) gy -= Math.sign(a.y) * 1.5;
      wantBasic = near && dist < reach * 0.6;
    } else if (!near) {
      gx = dx;
      gy = dy;
    } else {
      wantBasic = true;
      // 너무 붙어 있으면 반 걸음 물러선다(기본 공격은 발이 멈춘다)
      if (dist < 0.4 && a.action.kind === 'none') {
        gx = -dx;
        gy = -dy;
      }
    }

    // 휠윈드: 둘레가 붐비면 돈다. 남겨 둘 기력 아래로는 돌지 않는다
    const W = ACTIONS.whirl.byClass[a._cls.id];
    const whirlR = (W.radius + mv.whirl.rangeAdd) * mv.whirl.areaMul * d.areaMul;
    const around = countEnemies(w, a.x, a.y, whirlR);
    const reserve = tune.manaReserve * a.maxMana;
    if (a.action.kind === 'whirl') {
      wantWhirl = around >= Math.max(1, tune.whirlAt - 1) && a.mana > reserve * 0.5 + W.manaPerTick;
      if (wantWhirl) {
        const c = densestEnemy(w, a.x, a.y, whirlR + 4, whirlR * 0.6);
        if (c) {
          gx = c.x - a.x;
          gy = c.y - a.y;
        }
      }
    } else if (around >= tune.whirlAt && a.mana >= ACTIONS.whirl.startManaMin + reserve && st.dropLeft <= 0 && !retreat) wantWhirl = true;

    // 강공격·기술·궁극. 기력은 궁극 > 기술 > 강공격 순으로 남긴다
    if (thinking && !reviving && st.dropLeft <= 0 && rng.next() < tune.useChance) {
      const x = ext(a);
      const u = a._ultimate;
      const sk = a._skill;
      const ultCost = u ? abilityMana(w, a, u.ability) * mv.ultimate.manaMul : Infinity;
      const skillCost = sk ? abilityMana(w, a, sk, a.skillRank) : Infinity;
      const heavyCost = abilityMana(w, a, a._cls.heavy) * mv.heavy.manaMul;
      const ultReady = u !== null && w.lab.ultimates && x.ultCharges > 0 && w.time >= a.ultReadyAt;
      const skillReady = sk !== null && a.skillCard !== null && a.skillCharges > 0;
      if (ultReady && a.mana >= ultCost && worthUsing(w, a, u.ability, target)) press |= B_ULT;
      else if (skillReady && a.mana >= skillCost && worthUsing(w, a, sk, target)) press |= B_SKILL;
      else {
        // 곧 쓸 궁극·기술 몫을 남긴다
        const keep = Math.min(a.maxMana * tune.manaReserve, (ultReady || (u !== null && a.cds.ultimate < 3) ? ultCost : 0) + (skillReady ? skillCost : 0));
        if (x.heavyCharges > 0 && a.mana >= heavyCost + keep && worthUsing(w, a, a._cls.heavy, target) && !retreat) press |= B_HEAVY;
      }
    }
    if (dodging) {
      wantBasic = false;
      // 구르기와 겹치는 시전은 하지 않는다. 휠윈드는 돌며 빠져나간다
      press &= B_EVADE;
    }
  } else {
    st.engagedT = 0;
    if (!reviving && !dodging) {
      // 적이 없다: 다칠 일이 없으면 하트를 줍고, 아니면 곁에 둘 사람이나 가운데로
      const heart = lifePct < 0.75 ? nearestDrop(w, a, 'heart', 18) : null;
      if (heart) {
        gx = heart.x - a.x;
        gy = heart.y - a.y;
      } else if (opts.anchor !== null && opts.anchor !== a) {
        const ax = opts.anchor.x - a.x, ay = opts.anchor.y - a.y;
        if (Math.hypot(ax, ay) > 4) {
          gx = ax;
          gy = ay;
        }
      } else if (Math.hypot(a.x, a.y) > 6) {
        gx = -a.x;
        gy = -a.y;
      }
    }
  }

  // 곁에 둘 사람에게서 너무 멀어지지 않는다
  if (opts.anchor !== null && opts.anchor !== a && isUp(opts.anchor)) {
    const ax = opts.anchor.x - a.x, ay = opts.anchor.y - a.y, ad = Math.hypot(ax, ay);
    if (ad > opts.leash) {
      const k = Math.min(2, (ad - opts.leash) / 4 + 0.5);
      const gl = Math.hypot(gx, gy) || 1;
      gx = gx / gl + (ax / ad) * k * 2;
      gy = gy / gl + (ay / ad) * k * 2;
      if (ad > opts.leash + 6) wantBasic = wantBasic && target !== null && Math.hypot(target.x - a.x, target.y - a.y) < 3;
    }
  }

  // 몸 겹침을 피한다
  if (opts.spacing > 0) {
    let sx = 0, sy = 0;
    for (let i = 0; i < w.actors.length; i++) {
      const o = w.actors[i];
      if (o === a || !isUp(o)) continue;
      const ox = a.x - o.x, oy = a.y - o.y, od = Math.hypot(ox, oy);
      const want = a.radius + o.radius + opts.spacing;
      if (od < want) {
        const k = (want - od) / want;
        sx += od > 1e-3 ? (ox / od) * k : DIR_X[a.id % DIRS] * k;
        sy += od > 1e-3 ? (oy / od) * k : DIR_Y[a.id % DIRS] * k;
      }
    }
    if (sx !== 0 || sy !== 0) {
      const gl = Math.hypot(gx, gy);
      gx = (gl > 0 ? gx / gl : 0) + sx * 1.5;
      gy = (gl > 0 ? gy / gl : 0) + sy * 1.5;
    }
  }

  if (!dodging && !reviving) {
    steer(a, gx, gy, m);
    setMove(st, STEER.x, STEER.y);
  }

  // 연속기 유지: 새 휘두름을 볼 때마다 손을 뗄지 굴린다
  const swinging = a.action.kind === 'basic';
  if (swinging && (st.swingT < 0 || a.action.t < st.swingT)) {
    if (tune.comboDrop > 0 && rng.next() < tune.comboDrop) st.dropLeft = a._cls.comboReset * tune.dropMul;
  }
  st.swingT = swinging ? a.action.t : -1;
  if (st.dropLeft > 0 || hold) wantBasic = false;
  if (wantWhirl) wantBasic = false;
  // 일으키러 걸어가는 동안에는 발을 묶는 기본 공격을 하지 않는다
  if (reviving && !out.interact) wantBasic = wantWhirl = false;
  if (hold) press &= ~(B_HEAVY | B_SKILL);

  // 순간 버튼: 지난 단계에 누른 것은 한 번 뗀다
  const fresh = press & ~st.last;
  out.heavy = (fresh & B_HEAVY) !== 0;
  out.skill = (fresh & B_SKILL) !== 0;
  out.ultimate = (fresh & B_ULT) !== 0;
  out.evade = (fresh & B_EVADE) !== 0;
  st.last = press;
  out.basic = wantBasic;
  out.whirl = wantWhirl;
  if (st.potion >= 0) {
    out.potion = st.potion;
    st.potion = -1;
  }
  out.moveX = st.moveX;
  out.moveY = st.moveY;

  // 조준: 표적에 판단마다 바뀌는 오차를 얹는다. 표적이 없으면 가는 쪽
  if (target !== null) {
    const ang = Math.atan2(target.y - a.y, target.x - a.x) + st.aimErr;
    const dist = Math.max(1, Math.hypot(target.x - a.x, target.y - a.y));
    out.aimX = a.x + Math.cos(ang) * dist;
    out.aimY = a.y + Math.sin(ang) * dist;
  } else if (st.moveX !== 0 || st.moveY !== 0) {
    out.aimX = a.x + st.moveX * 6;
    out.aimY = a.y + st.moveY * 6;
  } else {
    out.aimX = a.x + Math.cos(a.aimAngle) * 6;
    out.aimY = a.y + Math.sin(a.aimAngle) * 6;
  }
  return out;
}

function nearestDrop(w: SimWorld, a: SimActor, kind: 'heart', range: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = range;
  for (let i = 0; i < w.drops.length; i++) {
    const dr = w.drops[i];
    if (dr.gone || dr.kind !== kind) continue;
    const dd = Math.hypot(dr.x - a.x, dr.y - a.y);
    if (dd < bestD) {
      bestD = dd;
      best = dr;
    }
  }
  return best;
}

/* ───────────────────────── 7. 영웅 봇 ───────────────────────── */

interface BotRt { skill: BotSkill; st: PilotState }
declare module './internal' {
  interface SimWorld {
    /** 영웅 봇의 기억. 입력을 만드는 쪽의 상태라 해시에서 뺀다 */ _bot?: BotRt;
  }
}

/** 자동 시험·데모가 영웅을 조종한다. 같은 세계·같은 실력이면 같은 입력 */
export function botInput(world: World, skill: BotSkill): PlayerInput {
  const w = sim(world);
  let rt = w._bot;
  if (!rt || rt.skill !== skill) {
    rt = { skill, st: newPilot(Math.floor(w.rngs.bot.next() * 4294967296)) };
    w._bot = rt;
  }
  return pilot(w, w.hero, BOT_TUNES[skill], rt.st, w.rngs.bot, NO_OPTS);
}
