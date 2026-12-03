// 안내 진행: 시작 조건에 맞는 단계를 줄 세우고, 행동을 세어 끝내고, 완료를 저장에 적는다.
import type { LabFlags, SaveData, Settings } from '@/core/contracts';
import { TUTORIAL, TUTORIAL_RULES, type TutorialDone, type TutorialStart, type TutorialStep } from '@/data/tutorial';
import type { TutorialView } from './contract';

export type TutorialEvent = Extract<TutorialStart, { s: 'event' }>['e'];

/** 행동을 세는 이름. 끝나는 조건과 같은 글자를 쓴다 */
function doneKey(d: TutorialDone): string {
  switch (d.d) {
    case 'hits':
      return `hits:${d.move}`;
    case 'use':
      return `use:${d.action}`;
    case 'openPanel':
      return `panel:${d.panel}`;
    default:
      return d.d;
  }
}
const doneNeed = (d: TutorialDone): number => (d.d === 'move' ? d.studs : 'count' in d ? d.count : 1);

const BY_ID = new Map(TUTORIAL.map((t) => [t.id, t]));
const FOLLOWERS = new Map<string, TutorialStep[]>();
for (const t of TUTORIAL) {
  if (t.start.s !== 'after') continue;
  const list = FOLLOWERS.get(t.start.id);
  if (list) list.push(t);
  else FOLLOWERS.set(t.start.id, [t]);
}
const LOBBY_FROM = TUTORIAL.findIndex((t) => t.start.s === 'lobby');
/** 첫 판의 전투 안내. 익숙한 사람에게는 모두 끝낸 것으로 본다 */
const COMBAT_IDS = new Set(TUTORIAL.slice(0, LOBBY_FROM).map((t) => t.id));
/** 포탈로 먼저 걸어가면 조용히 접는 첫 로비의 순서 안내 */
const LOBBY_CHAIN = ['lobbyEquip', 'lobbyPoints', 'lobbyTrain', 'lobbyPortal'] as const;

/** 실험실에서 껐거나 조작이 없는 것의 안내 */
function blockedBy(step: TutorialStep, lab: LabFlags): boolean {
  switch (step.id) {
    case 'card':
      return !lab.cards;
    case 'evade':
      return !lab.evade;
    case 'loot':
    case 'bag':
    case 'rune':
      return !lab.loot;
    case 'ultimate':
      return !lab.ultimates;
    case 'growWeapon':
      return !lab.weaponLevels;
    case 'lobbyTrain':
      return !lab.weaponLevels || lab.trainingCap <= 0;
    default:
      return false;
  }
}

export interface TutorialHooks {
  save(): SaveData | null;
  settings(): Settings;
  lab(): LabFlags;
  touch(): boolean;
  show(view: TutorialView | null): void;
  /** 완료가 저장에 적혔다 */
  changed(): void;
}

/** base: 시작 조건이 맞은 때의 행동 수. 그 뒤에 한 일은 안내가 보이기 전이어도 센다. left: 밀려난 안내의 남은 시간 */
interface Waiting { step: TutorialStep; delay: number; base: number; age: number; left?: number }
/** 화면(카드·쓰러짐·갈림길)을 여는 안내. 떠 있는 다른 안내를 밀어낸다 */
const SCREEN_STEPS: ReadonlySet<string> = new Set(['card', 'down', 'choose']);
/** 사건 안내가 앞지르지 못하는 순서 안내. 첫 판의 움직이기·베기는 예고·기력 안내보다 먼저 익힌다 */
const HOLD_STEPS: ReadonlySet<string> = new Set(['move', 'basic']);
/** 판 안에서만 할 수 있는 안내. 다른 곳에서 일어난 사건은 다음 판을 시작할 때 다시 알린다 */
const RUN_ONLY: ReadonlySet<string> = new Set(['ultimate']);
/** 클수록 먼저다. 떠 있는 안내보다 큰 것만 그 안내를 밀어낸다 */
function rankOf(step: TutorialStep): number {
  if (SCREEN_STEPS.has(step.id)) return 4;
  if (HOLD_STEPS.has(step.id)) return 3;
  if (step.start.s === 'event') return 2;
  return step.start.s === 'wave' ? 1 : 0;
}
/** 사건 안내가 이만큼 기다리고도 보이지 못하면 버린다. 다음 사건에서 다시 시작한다 */
const STALE_SEC = 10;

export class Tutorial {
  private readonly counts = new Map<string, number>();
  private pending: Waiting[] = [];
  private active: { step: TutorialStep; base: number; left: number } | null = null;
  private doneLeft = 0;
  private gap = 0;
  private run = 0;
  private place: 'none' | 'run' | 'lobby' = 'none';
  private boss = false;

  constructor(private readonly hooks: TutorialHooks) {}

  /* ── 앱이 알리는 일 ── */

  startRun(index: number): void {
    this.place = 'run';
    this.run = index;
    this.boss = false;
    this.reset();
    const save = this.hooks.save();
    if (save && save.level > TUTORIAL_RULES.veteranLevel) for (const id of COMBAT_IDS) this.mark(id, false);
    for (const t of TUTORIAL) if (t.start.s === 'runStart' && t.start.run === index) this.trigger(t);
  }
  wave(n: number): void {
    for (const t of TUTORIAL) if (t.start.s === 'wave' && t.start.run === this.run && t.start.wave === n) this.trigger(t);
  }
  bossFight(on: boolean): void {
    this.boss = on;
  }
  event(e: TutorialEvent): void {
    for (const t of TUTORIAL) {
      if (t.start.s !== 'event' || t.start.e !== e || (t.start.run !== undefined && t.start.run !== this.run)) continue;
      if (RUN_ONLY.has(t.id) && this.place !== 'run') continue;
      this.trigger(t);
    }
  }
  enterLobby(visit: number): void {
    this.place = 'lobby';
    // 보스전에서 끝난 판이어도 로비의 안내는 보스전 거름을 받지 않는다.
    this.boss = false;
    this.reset();
    for (const t of TUTORIAL) {
      if (t.start.s !== 'lobby' || visit < t.start.visit) continue;
      if (t.id === 'rune' && !Object.values(this.hooks.save()?.runes ?? {}).some((n) => n > 0)) continue;
      this.trigger(t);
    }
  }
  leave(): void {
    this.place = 'none';
    this.boss = false;
    this.reset();
  }
  /** 행동을 센다. 안내가 보이지 않아도 센다 */
  did(key: string, amount = 1): void {
    this.counts.set(key, (this.counts.get(key) ?? 0) + amount);
    if (key === 'queueJoined') for (const id of LOBBY_CHAIN) this.fold(id);
    const a = this.active;
    if (a && this.doneLeft <= 0 && doneKey(a.step.done) === key && this.met(a.step, a.base)) this.finish();
  }
  /** "알겠어요"를 눌렀다 */
  next(): void {
    if (this.active && this.doneLeft <= 0) this.finish();
  }
  hide(): void {
    this.reset();
  }

  /* ── 진행 ── */

  update(dt: number, paused: boolean): void {
    if (!this.hooks.settings().showTutorial) {
      if (this.active) this.reset();
      return;
    }
    if (this.doneLeft > 0) {
      this.doneLeft -= dt;
      if (this.doneLeft <= 0) {
        this.active = null;
        this.gap = TUTORIAL_RULES.gap;
        this.hooks.show(null);
      }
      return;
    }
    if (this.active && this.place === 'run') {
      // 더 급한 안내가 떠 있는 안내를 앞지른다. 밀린 안내는 남은 시간을 들고 다시 줄을 선다.
      const at = this.pick(rankOf(this.active.step));
      if (at >= 0) {
        this.pending.push({ step: this.active.step, delay: TUTORIAL_RULES.gap, base: this.active.base, age: 0, left: this.active.left });
        this.active = null;
        this.gap = 0;
        this.hooks.show(null);
      }
    }
    if (this.active) {
      // 창을 열어 둔 동안에는 시간이 지나도 접지 않는다.
      if (paused && this.place === 'run' && this.active.step.id !== 'card' && this.active.step.id !== 'choose') return;
      this.active.left -= dt;
      if (this.active.left <= 0) this.finish();
      return;
    }
    for (const w of this.pending) {
      w.delay -= dt;
      w.age += dt;
    }
    if (this.place === 'run' && !paused) this.pending = this.pending.filter((w) => w.step.start.s !== 'event' || w.age < STALE_SEC || w.step.id === 'card');
    this.gap -= dt;
    if (this.gap > 0) return;
    const at = this.pick();
    if (at < 0) return;
    const { step, base, left } = this.pending.splice(at, 1)[0];
    if (this.isDone(step.id)) return;
    // 밀려났다 돌아온 안내는 이미 보였으므로 건너뛰기 검사를 다시 하지 않는다.
    if (blockedBy(step, this.hooks.lab()) || this.met(step, step.skipIfDone && left === undefined ? 0 : base)) {
      this.mark(step.id);
      this.follow(step.id);
      return;
    }
    this.active = { step, base, left: left ?? step.maxSec };
    this.publish(false);
  }
  /** 기다리는 것 가운데 가장 급한 것. above가 있으면 그보다 급한 것만 본다 */
  private pick(above = -1): number {
    let best = -1;
    let bestRank = above;
    this.pending.forEach((w, i) => {
      if (w.delay > 0) return;
      if (this.boss && !(TUTORIAL_RULES.allowedInBoss as readonly string[]).includes(w.step.id)) return;
      const rank = rankOf(w.step);
      // 앞지를 때는 실제로 보일 것만 본다. 건너뛸 안내가 떠 있는 안내를 깜박 지우지 않게 한다.
      if (above >= 0 && (this.isDone(w.step.id) || blockedBy(w.step, this.hooks.lab()) || this.met(w.step, w.step.skipIfDone && w.left === undefined ? 0 : w.base))) return;
      if (rank > bestRank) {
        bestRank = rank;
        best = i;
      }
    });
    return best;
  }
  private met(step: TutorialStep, base: number): boolean {
    if (step.done.d === 'ack') return false;
    return (this.counts.get(doneKey(step.done)) ?? 0) - base >= doneNeed(step.done);
  }
  private trigger(step: TutorialStep, delay = 0): void {
    if (this.isDone(step.id)) {
      // 앞 단계를 예전에 끝냈으면 이어지는 단계가 시작된다.
      this.follow(step.id);
      return;
    }
    if (this.active?.step === step || this.pending.some((w) => w.step === step)) return;
    this.pending.push({ step, delay, base: this.counts.get(doneKey(step.done)) ?? 0, age: 0 });
  }
  private follow(id: string): void {
    for (const f of FOLLOWERS.get(id) ?? []) this.trigger(f, f.start.s === 'after' ? f.start.delay ?? 0 : 0);
  }
  private finish(): void {
    const a = this.active;
    if (!a) return;
    this.mark(a.step.id);
    this.publish(true);
    this.doneLeft = 0.7;
    this.follow(a.step.id);
  }
  private fold(id: string): void {
    if (this.isDone(id)) return;
    this.pending = this.pending.filter((w) => w.step.id !== id);
    if (this.active?.step.id === id) {
      this.active = null;
      this.doneLeft = 0;
      this.gap = TUTORIAL_RULES.gap;
      this.hooks.show(null);
    }
    this.mark(id, false);
    this.hooks.changed();
    if (id === 'lobbyPortal') this.follow(id);
  }
  private isDone(id: string): boolean {
    return this.hooks.save()?.tutorial[id] === true;
  }
  private mark(id: string, notify = true): void {
    const save = this.hooks.save();
    if (!save || save.tutorial[id] || !BY_ID.has(id)) return;
    save.tutorial[id] = true;
    if (notify) this.hooks.changed();
  }
  private publish(done: boolean): void {
    const s = this.active?.step;
    if (!s) return;
    this.hooks.show({ id: s.id, text: this.hooks.touch() && s.touch ? s.touch : s.text, keys: s.keys, target: s.target, done });
  }
  private reset(): void {
    this.pending = [];
    this.gap = 0.4;
    this.doneLeft = 0;
    if (this.active) {
      this.active = null;
      this.hooks.show(null);
    }
  }
}
