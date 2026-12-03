// 키보드·마우스·게임패드·터치를 한 PlayerInput으로 모은다.
import { clamp } from '@/core/util';
import type { PlayerInput, Settings, SimEvent, Vec } from '@/core/contracts';
import { KeyTable, MOVE_ACTIONS, actionGroup, isBindable, type ActionId } from './actions';
import { DeviceTracker, type Device } from './device';
import { mergeRumble } from './feedback';
import { neutralInput } from './frame';
import { dirVector, resolveAim, strongest, type AimTarget } from './math';
import { NavRepeat, choosePad, padAction, readPad, type PadFrame } from './pad';
import { ActionState } from './state';
import { TouchPad, type TouchLayout } from './touch';
import type { TouchState } from './touchLayout';

/** renderer.camera. screenToWorld는 캔버스 왼쪽 위를 0으로 하는 CSS 픽셀을 받는다. */
export interface Camera { x: number; y: number; screenToWorld(px: number, py: number): Vec }

export interface PollContext {
  /** 조준 기준점. 없으면 카메라 가운데 */
  hero?: Vec;
  /** 조준 보정 대상. world.enemies를 그대로 넘긴다 */
  targets?: readonly AimTarget[];
  /** 기본 공격이 닿는 거리(스터드). 기본 8 */
  reach?: number;
}

export interface CreateInputOptions {
  /** 조준 보정 세기 0~1. 기본 1 */
  aimAssist?: () => number;
  /** 터치 층을 붙일 곳. 기본 body */
  touchRoot?: HTMLElement;
}

export interface InputApi {
  /** 시뮬레이션 단계마다 한 번 부른다. 순간 입력은 읽으면 사라진다. */
  poll(camera: Camera, ctx?: PollContext): PlayerInput;
  /** 눌린 순간의 system·card·ui 행동과 interact. 돌려준 함수로 끊는다. */
  onAction(cb: (action: ActionId, device: Device) => void): () => void;
  readonly device: Device;
  /** 장치가 바뀔 때. 처음 값은 부르지 않는다. */
  onDevice(cb: (device: Device) => void): () => void;
  /** 패널·카드·제목 화면이 조작을 가져갔는지. 켜질 때 모든 눌림을 뗀다. */
  setCaptured(captured: boolean): void;
  readonly captured: boolean;
  setTouch(layout: Partial<TouchLayout>): void;
  setTouchState(state: TouchState): void;
  /** 설정(터치 표시·크기)이 바뀐 뒤 부른다. */
  refresh(): void;
  /** 다음에 누른 키·마우스 코드를 받는다. Esc로 취소하면 null. allowEscape면 Esc도 값으로 받는다. */
  captureKey(allowEscape?: boolean): Promise<string | null>;
  cancelCapture(): void;
  /** 세기 0~1, 초. Settings.shake에 비례한다. */
  rumble(strong: number, weak: number, seconds: number): void;
  /** 이번 프레임 사건에서 진동을 만든다. */
  feedback(events: readonly SimEvent[], heroId: number): void;
  releaseAll(): void;
  dispose(): void;
}

const TEXT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', '']);
function isTextTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return true;
  return t instanceof HTMLInputElement && TEXT_TYPES.has(t.type);
}
const UI_TARGET = 'button,a,input,select,textarea,label,[data-ui],[data-input-ignore]';
const ARROWS: Record<string, ActionId> = { ArrowUp: 'uiUp', ArrowDown: 'uiDown', ArrowLeft: 'uiLeft', ArrowRight: 'uiRight' };
const PAD_IDLE: PadFrame = { move: { x: 0, y: 0, mag: 0 }, aim: { x: 0, y: 0, mag: 0 }, down: [], active: false };

type HapticPad = Gamepad & { vibrationActuator?: { playEffect?: (type: string, p: Record<string, number>) => Promise<unknown> } | null };

export function createInput(el: HTMLElement, getSettings: () => Settings, options: CreateInputOptions = {}): InputApi {
  const doc = el.ownerDocument;
  const win = doc.defaultView as Window & typeof globalThis;
  const now = (): number => win.performance.now() / 1000;

  const coarse = typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches && !win.matchMedia('(any-pointer: fine)').matches;
  const tracker = new DeviceTracker(coarse ? 'touch' : 'kbm');
  const state = new ActionState();
  const keyTable = new KeyTable();
  const nav = new NavRepeat();
  const actionCbs = new Set<(a: ActionId, d: Device) => void>();

  let captured = false;
  let disposed = false;
  let waiting: { resolve: (code: string | null) => void; allowEscape: boolean } | null = null;
  let mouse: { x: number; y: number } | null = null;
  let lastAngle = 0;
  let sticky: number | null = null;
  let padFrame: PadFrame = PAD_IDLE;
  let padIndex: number | null = null;
  let rafId = 0;
  let rumbleUntil = 0;
  let rumbleLevel = 0;

  const emit = (a: ActionId): void => {
    for (const cb of [...actionCbs]) cb(a, tracker.device);
  };
  const codesOf = (code: string): readonly ActionId[] => keyTable.get(getSettings().keys ?? {}).get(code) ?? [];
  const isPlay = (a: ActionId): boolean => actionGroup(a) === 'play';

  /* ── 터치 ── */

  const touch = new TouchPad(doc, options.touchRoot ?? doc.body, {
    press: (id) => {
      if (id === 'pause') return emit('pause');
      state.press(`touch:${id}`, [id === 'potion' ? 'potion1' : id], now(), !captured);
      if (id === 'interact') emit('interact');
    },
    release: (id) => void state.release(`touch:${id}`),
    potion: (slot) => {
      const id = (['potion1', 'potion2', 'potion3', 'potion4'] as const)[slot];
      if (!id) return;
      state.press('touch:potion', [id], now(), !captured);
      state.release('touch:potion');
    },
    touched: () => tracker.touch(now()),
    uiScale: () => clamp(getSettings().uiScale || 1, 0.7, 1.6),
    haptic: (ms) => {
      if (getSettings().shake > 0) vibrate(ms);
    },
  });
  function syncTouch(): void {
    const mode = getSettings().touch;
    touch.setShown(!disposed && touch.enabled && !captured && (mode === 'on' || (mode !== 'off' && tracker.device === 'touch')));
  }
  function vibrate(ms: number): void {
    try {
      win.navigator.vibrate?.(ms);
    } catch {
      // 진동을 막아 둔 환경이다.
    }
  }
  tracker.onChange(syncTouch);

  /* ── 눌림 해제 ── */

  function releaseAll(): void {
    touch.releaseAll();
    state.clear();
    // 물리적으로 눌려 있는 패드 버튼은 뗐다가 눌러야 다시 동작한다.
    padFrame.down.forEach((d, i) => d && state.press(`pad:${i}`, [], 0, false));
    nav.hold(padFrame.move.x, padFrame.move.y);
  }
  function setCaptured(next: boolean): void {
    if (next === captured) return;
    captured = next;
    touch.releaseAll();
    state.suppressAll();
    if (captured) {
      const p = padNav();
      nav.hold(p.x, p.y);
    } else {
      state.resume(MOVE_ACTIONS);
      // 남은 포커스가 스페이스·엔터로 화면 버튼을 누르지 않게 한다.
      const a = doc.activeElement;
      if (a instanceof HTMLElement && a !== doc.body && a !== el) a.blur();
    }
    syncTouch();
  }

  /* ── 키보드 ── */

  function finishCapture(code: string | null): void {
    const w = waiting;
    waiting = null;
    w?.resolve(code);
  }
  // captureKey는 창(window) 붙잡기 단계에서 누구보다 먼저 받는다.
  function onCaptureKeyDown(e: KeyboardEvent): void {
    if (!waiting) return;
    const code = e.code;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    state.press(code, [], now(), false);
    if (code === 'Escape' && !waiting.allowEscape) finishCapture(null);
    else if (isBindable(code)) finishCapture(code);
  }
  // 게임 키는 문서(document) 붙잡기 단계에서 받는다. 창 단계의 다른 가로채기(설정의 키 바꾸기 등)가
  // 먼저 돌고 stopPropagation하면 여기 오지 않아, Esc·I·Tab이 창을 닫거나 바꾸지 않는다.
  function onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (waiting) return;
    if (isTextTarget(e.target)) {
      if (code === 'Escape' && captured && !e.isComposing) emit('uiCancel');
      return;
    }
    if (!code || e.ctrlKey || e.metaKey || e.altKey) return;
    const actions = codesOf(code);
    if (e.repeat) {
      if (!captured && actions.length > 0) e.preventDefault();
      else if (captured) arrowNav(e);
      return;
    }
    tracker.key();
    const t = now();
    const play = actions.filter(isPlay);
    const wasCaptured = captured;
    if (play.length > 0) state.press(code, play, t, !captured);
    if (!wasCaptured) {
      if (actions.length > 0) e.preventDefault();
      for (const a of actions) if (actionGroup(a) === 'system' || a === 'interact') emit(a);
      // Esc를 다른 곳에 묶지 않았다면 언제나 빠져나갈 길로 남긴다.
      if (code === 'Escape' && !actions.includes('pause')) emit('pause');
      return;
    }
    if (code === 'Escape') {
      e.preventDefault();
      emit('uiCancel');
      return;
    }
    if (arrowNav(e)) return;
    if (code === 'Enter' || code === 'NumpadEnter') {
      const a = doc.activeElement;
      if (!a || a === doc.body || a === el) emit('uiConfirm');
      return;
    }
    // 패널 안의 탭·스페이스는 브라우저의 포커스 조작에 맡긴다.
    if (code === 'Tab' || code === 'Space') return;
    for (const a of actions) {
      const g = actionGroup(a);
      // 무기 교체는 창(가방 등)이 열린 동안에도 보낸다. 받을지는 app이 정한다
      if (g === 'card' || g === 'system' || a === 'swap') emit(a);
    }
  }
  function arrowNav(e: KeyboardEvent): boolean {
    const a = ARROWS[e.code];
    if (!a) return false;
    if (e.target instanceof HTMLInputElement && e.target.type === 'range' && (a === 'uiLeft' || a === 'uiRight')) return true;
    e.preventDefault();
    emit(a);
    return true;
  }
  function onKeyUp(e: KeyboardEvent): void {
    state.release(e.code);
    // macOS는 Command를 누른 동안 다른 키의 keyup을 보내지 않는다.
    if (e.code.startsWith('Meta')) state.releaseWhere((s) => !s.includes(':'));
  }

  /* ── 마우스 ── */

  const setMouse = (e: MouseEvent): void => {
    mouse = { x: e.clientX, y: e.clientY };
  };
  const inGame = (t: EventTarget | null): boolean => t instanceof Node && el.contains(t) && !(t instanceof Element && t.closest(UI_TARGET));
  function onMouseDown(e: MouseEvent): void {
    const t = now();
    const code = `Mouse${e.button}`;
    if (waiting && !tracker.isGhostMouse(t)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      swallowClick();
      finishCapture(code);
      return;
    }
    if (tracker.isGhostMouse(t)) return;
    tracker.mouseButton(t);
    setMouse(e);
    if (!inGame(e.target) || captured) return;
    if (e.button !== 0) e.preventDefault();
    const a = doc.activeElement;
    if (a instanceof HTMLElement && a !== doc.body && a !== el) a.blur();
    const actions = codesOf(code);
    const play = actions.filter(isPlay);
    if (play.length > 0) state.press(code, play, t);
    for (const id of actions) if (actionGroup(id) === 'system' || id === 'interact') emit(id);
  }
  // 키 지정에 쓴 클릭이 그 아래 버튼까지 누르지 않게 한다.
  function swallowClick(): void {
    const eat = (e: Event): void => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const types = ['mouseup', 'click', 'auxclick'] as const;
    for (const type of types) win.addEventListener(type, eat, true);
    const off = (): void => {
      for (const type of types) win.removeEventListener(type, eat, true);
    };
    win.setTimeout(off, 350);
    cleanup.push(off);
  }
  function onMouseUp(e: MouseEvent): void {
    if (state.release(`Mouse${e.button}`) && e.button >= 3) e.preventDefault();
  }
  function onMouseMove(e: MouseEvent): void {
    const t = now();
    if (tracker.isGhostMouse(t)) return;
    if (mouse) tracker.mouseMove(Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y), t);
    setMouse(e);
    // 창 밖에서 떼어 mouseup을 놓친 버튼을 맞춘다. buttons 비트: 왼 1, 오른 2, 휠 4, 뒤 8, 앞 16.
    const bits = [1, 4, 2, 8, 16];
    for (let i = 0; i < bits.length; i++) if (!(e.buttons & bits[i])) state.release(`Mouse${i}`);
  }
  function onContextMenu(e: Event): void {
    if (!isTextTarget(e.target)) e.preventDefault();
  }
  function onWheel(e: WheelEvent): void {
    if (e.ctrlKey) e.preventDefault();
  }
  const prevent = (e: Event): void => {
    if (e.cancelable) e.preventDefault();
  };
  function onTouchStart(): void {
    tracker.touch(now());
  }
  function onTouchEnd(): void {
    // 흉내 마우스는 손을 뗀 뒤에 온다.
    tracker.touch(now());
  }

  /* ── 포커스 ── */

  function onBlur(): void {
    releaseAll();
  }
  function onVisibility(): void {
    if (doc.visibilityState === 'hidden') releaseAll();
  }

  /* ── 게임패드 ── */

  function currentPad(): HapticPad | null {
    try {
      return choosePad([...(win.navigator.getGamepads?.() ?? [])]) as HapticPad | null;
    } catch {
      // 권한 정책으로 막힌 틀 안이다.
      return null;
    }
  }
  function padNav(): Vec {
    const d = padFrame.down;
    const x = (d[15] ? 1 : 0) - (d[14] ? 1 : 0);
    const y = (d[13] ? 1 : 0) - (d[12] ? 1 : 0);
    return x || y ? { x, y } : { x: padFrame.move.x, y: padFrame.move.y };
  }
  function samplePad(): void {
    const p = currentPad();
    const t = now();
    if (!p) {
      if (padIndex !== null) {
        padIndex = null;
        padFrame = PAD_IDLE;
        state.releaseWhere((s) => s.startsWith('pad:'));
        // 연결이 끊기면 싸움을 멈춰 준다.
        if (tracker.device === 'pad' && !captured) emit('pause');
      }
      return;
    }
    if (padIndex !== p.index) {
      padIndex = p.index;
      state.releaseWhere((s) => s.startsWith('pad:'));
      padFrame = PAD_IDLE;
    }
    const prev = padFrame.down;
    padFrame = readPad(p, prev);
    if (padFrame.active && !doc.hidden && doc.hasFocus()) tracker.pad();
    for (let i = 0; i < padFrame.down.length; i++) {
      const source = `pad:${i}`;
      if (padFrame.down[i] && !prev[i]) {
        const a = padAction(i, captured);
        if (!doc.hasFocus()) {
          state.press(source, [], t, false);
          continue;
        }
        state.press(source, a && isPlay(a) ? [a] : [], t, !captured);
        if (a && (!isPlay(a) || a === 'interact')) emit(a);
      } else if (!padFrame.down[i] && prev[i]) state.release(source);
    }
    if (captured) {
      const n = padNav();
      const a = nav.step(n.x, n.y, t);
      if (a && doc.hasFocus()) emit(a);
    }
  }
  function loop(): void {
    rafId = 0;
    if (disposed) return;
    samplePad();
    if (padIndex !== null) rafId = win.requestAnimationFrame(loop);
  }
  function startLoop(): void {
    if (!rafId && !disposed) rafId = win.requestAnimationFrame(loop);
  }

  function rumble(strong: number, weak: number, seconds: number): void {
    const s = getSettings();
    const k = clamp(s.shake, 0, 1);
    if (k <= 0 || seconds <= 0 || captured) return;
    const t = now();
    const level = strong + weak * 0.5;
    // 센 진동이 끝나기 전에 약한 진동으로 끊지 않는다.
    if (t < rumbleUntil && level < rumbleLevel) return;
    rumbleUntil = t + seconds;
    rumbleLevel = level;
    if (tracker.device === 'pad') {
      const act = currentPad()?.vibrationActuator;
      try {
        act?.playEffect?.('dual-rumble', { startDelay: 0, duration: seconds * 1000, strongMagnitude: clamp(strong * k, 0, 1), weakMagnitude: clamp(weak * k, 0, 1) })?.catch?.(() => undefined);
      } catch {
        // 진동을 지원하지 않는 패드다.
      }
    } else if (tracker.device === 'touch' && level >= 0.35) vibrate(Math.round(seconds * 1000 * Math.min(1, level) * k));
  }

  /* ── 읽기 ── */

  function aimAt(camera: Camera, ctx: PollContext, move: Vec, attacking: boolean): Vec {
    const origin = ctx.hero ?? { x: camera.x, y: camera.y };
    if (tracker.device === 'kbm' && mouse) {
      const r = el.getBoundingClientRect();
      const p = camera.screenToWorld(mouse.x - r.left, mouse.y - r.top);
      if (Math.hypot(p.x - origin.x, p.y - origin.y) > 0.01) lastAngle = Math.atan2(p.y - origin.y, p.x - origin.x);
      sticky = null;
      return p;
    }
    const manual =
      tracker.device === 'touch' ? touch.aim : padFrame.aim.mag > 0 ? { angle: Math.atan2(padFrame.aim.y, padFrame.aim.x), mag: padFrame.aim.mag } : null;
    const r = resolveAim({
      origin,
      manual,
      move: Math.hypot(move.x, move.y) > 0.15 ? Math.atan2(move.y, move.x) : null,
      lastAngle,
      attacking,
      targets: ctx.targets ?? [],
      sticky,
      assist: clamp(options.aimAssist?.() ?? 1, 0, 1),
      reach: ctx.reach ?? 8,
      device: tracker.device === 'touch' ? 'touch' : 'pad',
    });
    lastAngle = r.angle;
    sticky = r.target;
    return { x: r.x, y: r.y };
  }

  function poll(camera: Camera, ctx: PollContext = {}): PlayerInput {
    if (padIndex !== null) samplePad();
    const t = now();
    if (captured || disposed) {
      state.dropEdges();
      const a = aimAt(camera, ctx, { x: 0, y: 0 }, false);
      return neutralInput(a.x, a.y);
    }
    const hold = getSettings().holdToAttack;
    const move = strongest([dirVector(state.held('up'), state.held('down'), state.held('left'), state.held('right')), padFrame.move, touch.move]);
    const press = (a: ActionId): boolean => state.take(a, t);
    const attack = (a: ActionId): boolean => {
      const edge = press(a);
      return edge || (hold && state.held(a));
    };
    const keep = (a: ActionId): boolean => {
      const edge = press(a);
      return edge || state.held(a);
    };
    let potion = -1;
    (['potion1', 'potion2', 'potion3', 'potion4'] as const).forEach((id, i) => {
      if (press(id) && potion < 0) potion = i;
    });
    const out: PlayerInput = {
      moveX: move.x,
      moveY: move.y,
      aimX: 0,
      aimY: 0,
      basic: attack('basic'),
      heavy: attack('heavy'),
      whirl: keep('whirl'),
      evade: press('evade'),
      skill: press('skill'),
      ultimate: press('ultimate'),
      swap: press('swap'),
      interact: keep('interact'),
      potion,
    };
    const aim = aimAt(camera, ctx, move, out.basic || out.heavy || out.skill || out.ultimate || state.held('basic'));
    out.aimX = aim.x;
    out.aimY = aim.y;
    return out;
  }

  /* ── 연결 ── */

  const cleanup: (() => void)[] = [];
  function on(target: EventTarget, type: string, fn: (e: never) => void, opts: AddEventListenerOptions = {}): void {
    target.addEventListener(type, fn as EventListener, opts);
    cleanup.push(() => target.removeEventListener(type, fn as EventListener, opts));
  }
  on(win, 'keydown', onCaptureKeyDown, { capture: true });
  on(doc, 'keydown', onKeyDown, { capture: true });
  on(win, 'keyup', onKeyUp, { capture: true });
  on(win, 'mousedown', onMouseDown, { capture: true });
  on(win, 'mouseup', onMouseUp, { capture: true });
  on(win, 'mousemove', onMouseMove, { capture: true, passive: true });
  on(win, 'touchstart', onTouchStart, { capture: true, passive: true });
  on(win, 'touchend', onTouchEnd, { capture: true, passive: true });
  on(win, 'blur', onBlur);
  on(win, 'pagehide', onBlur);
  on(doc, 'visibilitychange', onVisibility);
  on(doc, 'contextmenu', onContextMenu, { capture: true });
  on(doc, 'gesturestart', prevent, { passive: false });
  on(doc, 'gesturechange', prevent, { passive: false });
  on(el, 'touchmove', prevent, { passive: false });
  on(el, 'dblclick', prevent);
  on(el, 'dragstart', prevent);
  on(el, 'selectstart', prevent);
  on(el, 'wheel', onWheel, { passive: false });
  on(win, 'gamepadconnected', startLoop);
  startLoop();

  // 화면이 손가락에 끌리거나 두 번 눌러 확대되지 않게 한다. 패널의 스크롤은 건드리지 않는다.
  const root = doc.documentElement;
  const saved = { el: el.style.touchAction, sel: el.style.userSelect, over: root.style.overscrollBehavior, action: root.style.touchAction };
  el.style.touchAction = 'none';
  el.style.userSelect = 'none';
  root.style.overscrollBehavior = 'none';
  root.style.touchAction = 'manipulation';
  syncTouch();

  return {
    poll,
    onAction(cb) {
      actionCbs.add(cb);
      return () => void actionCbs.delete(cb);
    },
    get device() {
      return tracker.device;
    },
    onDevice: (cb) => tracker.onChange(cb),
    setCaptured,
    get captured() {
      return captured;
    },
    setTouch(layout) {
      touch.setLayout(layout);
      syncTouch();
    },
    setTouchState: (s) => touch.setState(s),
    refresh() {
      syncTouch();
      touch.relayout();
    },
    captureKey(allowEscape = false) {
      finishCapture(null);
      return new Promise((resolve) => {
        waiting = { resolve, allowEscape };
      });
    },
    cancelCapture: () => finishCapture(null),
    rumble,
    feedback(events, heroId) {
      const r = mergeRumble(events, heroId);
      if (r) rumble(r.strong, r.weak, r.seconds);
    },
    releaseAll,
    dispose() {
      if (disposed) return;
      disposed = true;
      finishCapture(null);
      if (rafId) win.cancelAnimationFrame(rafId);
      for (const f of cleanup) f();
      touch.dispose();
      state.clear();
      actionCbs.clear();
      tracker.clear();
      el.style.touchAction = saved.el;
      el.style.userSelect = saved.sel;
      root.style.overscrollBehavior = saved.over;
      root.style.touchAction = saved.action;
    },
  };
}
