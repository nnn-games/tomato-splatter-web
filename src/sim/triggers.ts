// 방아쇠: 출처·버프의 Trigger를 모아 두고, 사건마다 깊이·폭주 제한·재사용·조건·nth·확률을 판정해 효과를 실행한다.
// 판정집 12(깊이 3, 0.1초에 5회), 13(대기 중의 사건은 세지 않는다), 14(still·interval은 every, 제자리 0.6초 뒤부터). lowLife는 문턱을 내려갈 때 한 번.
import type { Condition, TriggerOn } from '@/core/contracts';
import { num } from '@/core/util';
import { ACTIONS, ULTIMATE_RULES } from '@/data/index';
import type { HealKind } from './combat';
import { runEffects } from './effects';
import type { BuildSource, SimActor, SimWorld, TriggerEvent, TriggerRt, TriggerState } from './internal';
import { STATUS_BIT, TRIGGER_BIT, blankEvent, isUp, listens, sourceCtx } from './internal';
import { countEnemies } from './spatial';
import { buffStacks } from './status';

declare module './internal' {
  interface SimActor {
    /** 발동 종류 번호 → 방아쇠. 다시 모을 때마다 새 배열이라 도는 중에 바뀌어도 안전하다 */ _trigOn?: TriggerRt[][];
    /** key → 방아쇠(다시 모을 때 재사용) */ _trigCache?: Map<string, TriggerRt>;
  }
}

const ONS = Object.keys(TRIGGER_BIT) as TriggerOn[];
const ON_INDEX = Object.fromEntries(ONS.map((on) => [on, 31 - Math.clz32(TRIGGER_BIT[on])])) as Record<TriggerOn, number>;
const SLOTS = ONS.length;
/** 타격이 부르는 방아쇠. proc·summon 타격은 이것을 부르지 않는다(판정집 12) */
const HIT_ONS = TRIGGER_BIT.basicHit | TRIGGER_BIT.heavyHit | TRIGGER_BIT.whirlHit | TRIGGER_BIT.skillHit | TRIGGER_BIT.ultimateHit | TRIGGER_BIT.crit;
/** 적중·처치에서 나온 회복은 1초 상한을 함께 쓴다(RECOVERY_RULES) */
const HIT_FAMILY = HIT_ONS | TRIGGER_BIT.anyHit | TRIGGER_BIT.kill | TRIGGER_BIT.eliteKill;
const KILL_ONS = TRIGGER_BIT.kill | TRIGGER_BIT.eliteKill;
const PERIODIC = TRIGGER_BIT.interval | TRIGGER_BIT.still;

export function initTriggers(w: SimWorld): void {
  for (const a of w.actors) {
    a._trigCache = new Map();
    a.trigDirty = true;
  }
}

const newState = (): TriggerState => ({ cd: 0, count: 0, every: 0, winT: -1, winN: 0, tick: -1, tickN: 0 });

/** 출처와 버프에서 방아쇠 목록을 다시 만든다. trigDirty면 fire·stepTriggers가 스스로 부른다 */
export function compileTriggers(w: SimWorld, a: SimActor): void {
  const cache = (a._trigCache ??= new Map());
  const buckets: TriggerRt[][] = [];
  for (let i = 0; i < SLOTS; i++) buckets.push([]);
  a._triggers.length = 0;
  let mask = 0;
  const add = (src: BuildSource): void => {
    for (let i = 0; i < src.triggers.length; i++) {
      const def = src.triggers[i];
      const key = `${src.id}#${i}`;
      let rt = cache.get(key);
      let st = a.trigState.get(key);
      if (!st) {
        st = newState();
        a.trigState.set(key, st);
      }
      if (!rt) {
        rt = { key, def, src, st };
        cache.set(key, rt);
      } else {
        rt.def = def;
        rt.src = src;
        rt.st = st;
      }
      a._triggers.push(rt);
      buckets[ON_INDEX[def.on]].push(rt);
      mask |= TRIGGER_BIT[def.on];
    }
  };
  for (let i = 0; i < a._sources.length; i++) add(a._sources[i]);
  for (let i = 0; i < a.buffs.length; i++) add(a.buffs[i]._src);
  a._trigOn = buckets;
  a.trigMask = mask;
  a.trigDirty = false;
}

/* ───────────────────────── 조건 ───────────────────────── */

function passes(w: SimWorld, a: SimActor, c: Condition, ev: TriggerEvent, on: TriggerOn): boolean {
  switch (c.c) {
    case 'targetHas': {
      if ((ev.mask & STATUS_BIT[c.status]) !== 0) return true;
      // 보스의 처치(과육 조각)는 빙결 조건을 대신 걸린 취약으로 본다
      return c.status === 'freeze' && ev.target !== null && ev.target.boss && (TRIGGER_BIT[on] & KILL_ONS) !== 0 && (ev.mask & STATUS_BIT.weak) !== 0;
    }
    case 'targetBelow': return ev.target !== null && ev.lifePct < c.life;
    case 'lifeBelow': return a.life < a.maxLife * c.life;
    case 'lifeAbove': return a.life > a.maxLife * c.life;
    case 'weapon': return c.classes.includes(a.build.weapon.weaponClass);
    case 'enemiesNear': return countEnemies(w, a.x, a.y, c.radius) >= c.atLeast;
    case 'hasBuff': return buffStacks(a, c.id) >= (c.stacks ?? 1);
    case 'moving': return a.moving;
    case 'recentHit': return w.time - a.lastHitT <= c.within;
    case 'tag': return ev.tag === c.tag;
  }
}

/* ───────────────────────── 실행 ───────────────────────── */

/** 한 방아쇠를 판정하고 통과하면 실행한다 */
function attempt(w: SimWorld, a: SimActor, rt: TriggerRt, on: TriggerOn, ev: TriggerEvent): void {
  const st = rt.st;
  const t = rt.def;
  const r = rt.src.rank;
  // cd는 다시 쓸 수 있는 시각(w.time). 대기 중의 사건은 nth도 세지 않는다
  if (w.time < st.cd) return;
  const burst = ACTIONS.limits.triggerBurst;
  if (w.time - st.winT >= burst.sec) {
    st.winT = w.time;
    st.winN = 0;
  }
  if (st.winN >= burst.count) return;
  if (t.if) for (let i = 0; i < t.if.length; i++) if (!passes(w, a, t.if[i], ev, on)) return;
  if (t.nth !== undefined) {
    const nth = Math.max(1, Math.round(num(t.nth, r)));
    if (++st.count < nth) return;
    st.count = 0;
  }
  if (t.chance !== undefined && !w.rngs.combat.chance(num(t.chance, r))) return;
  if (t.cooldown !== undefined) st.cd = w.time + num(t.cooldown, r);
  st.winN++;
  if (st.tick !== w.tick) {
    st.tick = w.tick;
    st.tickN = 0;
  }
  st.tickN++;

  const bit = TRIGGER_BIT[on];
  const ctx = sourceCtx(w, a, rt.src, ev.tag);
  ctx.depth = ev.depth + 1;
  ctx.target = ev.target !== null ? ev.target.id : 0;
  ctx.tx = ev.x;
  ctx.ty = ev.y;
  ctx.hasSpot = ev.target !== null || (bit & KILL_ONS) !== 0;
  ctx.crit = ev.crit;
  ctx.chain = ev.chain;
  ctx.visited = ev.visited;
  const kind: HealKind = (bit & HIT_FAMILY) !== 0 ? 'cardHit' : 'card';
  ctx.healKind = rt.src.kind === 'ultimate' ? 'ultimate' : kind;
  ctx.minion = (bit & KILL_ONS) !== 0 && ev.target !== null && ev.target.role === 'minion' && ULTIMATE_RULES.flatCut.ignoresMinions;
  runEffects(w, ctx, t.do);
}

/** 사건을 알린다. 부르기 전에 internal.listens로 거른다 */
export function fire(w: SimWorld, a: SimActor, on: TriggerOn, ev: TriggerEvent): void {
  if (a.trigDirty) compileTriggers(w, a);
  const bit = TRIGGER_BIT[on];
  if ((a.trigMask & bit) === 0 || !isUp(a)) return;
  // 깊이 3까지. 폭발 연쇄의 처치는 자기 연쇄 깊이(최대 4)가 따로 막는다(판정집 11·12)
  const L = ACTIONS.limits;
  if (ev.depth >= L.triggerDepth && !(ev.chain > 0 && ev.chain <= L.explodeChain && (bit & KILL_ONS) !== 0)) return;
  if ((bit & HIT_ONS) !== 0 && (ev.tag === 'proc' || ev.tag === 'summon')) return;
  const list = a._trigOn![ON_INDEX[on]];
  for (let i = 0; i < list.length; i++) {
    if (!isUp(a)) return;
    attempt(w, a, list[i], on, ev);
  }
}

/** interval·still의 주기, lowLife의 문턱. 재사용은 시각으로 들고 있으므로 따로 줄이지 않는다 */
export function stepTriggers(w: SimWorld, dt: number): void {
  const low = ACTIONS.hero.lowLife;
  const stillSec = ACTIONS.hero.stillSec;
  for (let n = 0; n < w.actors.length; n++) {
    const a = w.actors[n];
    if (!isUp(a)) continue;
    if (a.trigDirty) compileTriggers(w, a);
    if (a.life < a.maxLife * low) {
      if (a.lowLifeArmed) {
        a.lowLifeArmed = false;
        if (listens(a, 'lowLife')) fire(w, a, 'lowLife', blankEvent(a, 'proc'));
      }
    } else a.lowLifeArmed = true;
    if ((a.trigMask & PERIODIC) === 0) continue;
    const buckets = a._trigOn!;
    const intervals = buckets[ON_INDEX.interval];
    for (let i = 0; i < intervals.length; i++) {
      const rt = intervals[i];
      const every = num(rt.def.every, rt.src.rank);
      if (!(every > 0)) continue;
      rt.st.every += dt;
      if (rt.st.every + 1e-9 < every) continue;
      rt.st.every -= every;
      attempt(w, a, rt, 'interval', blankEvent(a, 'proc'));
      if (!isUp(a)) break;
    }
    const stills = buckets[ON_INDEX.still];
    const still = a.stillT >= stillSec;
    for (let i = 0; i < stills.length; i++) {
      const rt = stills[i];
      // 제자리가 깨지면 주기를 처음부터 센다. nth 셈은 이어진다
      if (!still) {
        rt.st.every = 0;
        continue;
      }
      const every = num(rt.def.every, rt.src.rank);
      if (!(every > 0)) continue;
      rt.st.every += dt;
      if (rt.st.every + 1e-9 < every) continue;
      rt.st.every -= every;
      attempt(w, a, rt, 'still', blankEvent(a, 'proc'));
      if (!isUp(a)) break;
    }
  }
}
