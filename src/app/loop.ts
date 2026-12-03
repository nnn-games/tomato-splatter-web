// 화면 프레임과 60Hz 고정 단계를 잇는다: 누적, 멈춤·슬로모션, 위치 보간, 탭 숨김.
import type { World } from '@/core/contracts';
import { clamp, DT } from '@/core/util';
import { ACTIONS } from '@/data/actions';

/** 한 프레임에 인정하는 최대 시간. 탭에서 돌아왔을 때 몰아서 돌지 않는다 */
const MAX_FRAME = 0.1;
/** 단계를 몰아 돌 때 쓰는 최대 시간(ms). 느린 기기에서 점점 밀리는 것을 막는다 */
const STEP_BUDGET_MS = 24;

/* ───────────────────────── 1. 고정 단계 ───────────────────────── */

/** 시뮬레이션 시간은 그대로 두고 다음 단계를 미루는 방식으로 멈춤과 느려짐을 만든다. */
export class Stepper {
  private acc = 0;
  private holdLeft = 0;
  private slowLeft = 0;
  private slowMul = 1;
  /** 멈춤 예산. 초당 budgetPerSec만큼 돌아온다 */
  private budget: number = ACTIONS.hitstop.budgetPerSec;

  /** 다음 단계를 seconds만큼 미룬다. force면 예산을 보지 않는다(보스 처치처럼 드문 장면) */
  hold(seconds: number, force = false): void {
    if (seconds <= 0) return;
    const want = force ? seconds : Math.min(seconds, Math.max(0, this.budget + this.holdLeft));
    if (want <= this.holdLeft) return;
    if (!force) this.budget -= want - this.holdLeft;
    this.holdLeft = want;
  }
  /** 화면 시간 seconds 동안 mul배로 흐른다. 더 센 느려짐이 남아 있으면 그대로 둔다 */
  slow(seconds: number, mul: number): void {
    if (this.slowLeft > 0 && this.slowMul < mul && this.slowLeft > seconds) return;
    this.slowLeft = seconds;
    this.slowMul = mul;
  }
  reset(): void {
    this.acc = 0;
    this.holdLeft = 0;
    this.slowLeft = 0;
    this.budget = ACTIONS.hitstop.budgetPerSec;
  }
  get holding(): boolean {
    return this.holdLeft > 0;
  }
  get slowing(): boolean {
    return this.slowLeft > 0;
  }
  /** 다음 단계까지의 비율(보간) */
  get alpha(): number {
    return clamp(this.acc / DT, 0, 1);
  }

  /** step이 false를 주면 이번 프레임을 그만둔다. 돌린 단계 수를 준다 */
  advance(dt: number, scale: number, maxSteps: number, step: () => boolean): number {
    this.budget = Math.min(ACTIONS.hitstop.budgetPerSec, this.budget + dt * ACTIONS.hitstop.budgetPerSec);
    let left = dt;
    if (this.holdLeft > 0) {
      const used = Math.min(this.holdLeft, left);
      this.holdLeft -= used;
      left -= used;
    }
    if (this.slowLeft > 0 && left > 0) {
      const used = Math.min(this.slowLeft, left);
      this.slowLeft -= used;
      this.acc += used * this.slowMul * scale;
      left -= used;
    }
    this.acc += left * scale;
    let n = 0;
    const until = performance.now() + STEP_BUDGET_MS;
    while (this.acc >= DT - 1e-9 && n < maxSteps) {
      this.acc -= DT;
      n++;
      if (!step() || this.holdLeft > 0) break;
      if (performance.now() > until) break;
    }
    // 못 따라간 몫은 버린다. 게임이 느려질 뿐 건너뛰지는 않는다.
    if (this.acc > DT) this.acc = DT;
    if (this.acc < 0) this.acc = 0;
    return n;
  }
}

/* ───────────────────────── 2. 위치 보간 ───────────────────────── */

interface Spot { x: number; y: number; z?: number }
/** 한 단계에 이보다 멀리 움직였으면 순간 이동으로 보고 보간하지 않는다 */
const JUMP2 = 3 * 3;

/** 그리는 동안만 위치를 직전 단계와 섞고 바로 되돌린다. 시뮬레이션은 달라지지 않는다. */
export class Lerper {
  private refs: Spot[] = [];
  private px = new Float64Array(512);
  private py = new Float64Array(512);
  private pz = new Float64Array(512);
  private cx = new Float64Array(512);
  private cy = new Float64Array(512);
  private cz = new Float64Array(512);
  private n = 0;
  private applied = false;

  private grow(): void {
    const up = (a: Float64Array): Float64Array => {
      const b = new Float64Array(a.length * 2);
      b.set(a);
      return b;
    };
    this.px = up(this.px);
    this.py = up(this.py);
    this.pz = up(this.pz);
    this.cx = up(this.cx);
    this.cy = up(this.cy);
    this.cz = up(this.cz);
  }
  private add(o: Spot): void {
    if (this.n >= this.px.length) this.grow();
    const i = this.n++;
    this.refs[i] = o;
    this.px[i] = o.x;
    this.py[i] = o.y;
    this.pz[i] = o.z ?? 0;
  }
  private addAll(list: readonly Spot[]): void {
    for (let i = 0; i < list.length; i++) this.add(list[i]);
  }
  clear(): void {
    this.n = 0;
    this.refs.length = 0;
    this.applied = false;
  }
  /** 단계를 돌리기 직전에 부른다 */
  capture(w: World): void {
    this.n = 0;
    this.addAll(w.actors);
    if (!w.actors.includes(w.hero)) this.add(w.hero);
    this.addAll(w.enemies);
    this.addAll(w.projectiles);
    this.addAll(w.zones);
    this.addAll(w.orbits);
    this.addAll(w.summons);
    this.addAll(w.drops);
    // 지난번보다 줄었으면 남은 참조를 놓아 준다.
    if (this.refs.length > this.n) this.refs.length = this.n;
  }
  apply(alpha: number): void {
    if (this.applied || alpha >= 1) return;
    this.applied = true;
    for (let i = 0; i < this.n; i++) {
      const o = this.refs[i];
      const x = o.x;
      const y = o.y;
      this.cx[i] = x;
      this.cy[i] = y;
      const dx = x - this.px[i];
      const dy = y - this.py[i];
      if (dx * dx + dy * dy <= JUMP2) {
        o.x = this.px[i] + dx * alpha;
        o.y = this.py[i] + dy * alpha;
      }
      if (o.z !== undefined) {
        this.cz[i] = o.z;
        o.z = this.pz[i] + (o.z - this.pz[i]) * alpha;
      }
    }
  }
  restore(): void {
    if (!this.applied) return;
    this.applied = false;
    for (let i = 0; i < this.n; i++) {
      const o = this.refs[i];
      o.x = this.cx[i];
      o.y = this.cy[i];
      if (o.z !== undefined) o.z = this.cz[i];
    }
  }
}

/* ───────────────────────── 3. 프레임 ───────────────────────── */

export interface LoopHooks {
  /** dt는 잘라 낸 화면 시간 */
  frame(dt: number): void;
  hidden(): void;
  shown(): void;
  error(err: unknown): void;
  fps(value: number): void;
}
export interface Loop { start(): void; stop(): void; readonly running: boolean; /** 마지막 1초의 프레임 처리 시간(ms): 평균과 최대 */ stats(): { avg: number; max: number } }

export function createLoop(hooks: LoopHooks): Loop {
  let raf = 0;
  let last = 0;
  let running = false;
  let frames = 0;
  let span = 0;
  let cost = 0;
  let worst = 0;
  let stats = { avg: 0, max: 0 };

  function tick(now: number): void {
    raf = 0;
    if (!running) return;
    const raw = last > 0 ? (now - last) / 1000 : DT;
    last = now;
    const t0 = performance.now();
    try {
      hooks.frame(clamp(raw, 0, MAX_FRAME));
    } catch (err) {
      running = false;
      hooks.error(err);
      return;
    }
    const spent = performance.now() - t0;
    cost += spent;
    worst = Math.max(worst, spent);
    frames++;
    span += raw;
    if (span >= 0.5) {
      hooks.fps(Math.round(frames / span));
      stats = { avg: cost / frames, max: worst };
      frames = 0;
      span = 0;
      cost = 0;
      worst = 0;
    }
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => {
    if (!running) return;
    if (document.visibilityState === 'hidden') hooks.hidden();
    else {
      last = 0;
      hooks.shown();
    }
  });
  return {
    start() {
      if (running) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(tick);
    },
    stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
    get running() {
      return running;
    },
    stats: () => stats,
  };
}
