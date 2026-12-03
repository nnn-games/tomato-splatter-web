// 화면 공용 훅: 저장 구독, 화면 배율, 포커스 범위, 옮겨 다니는 탭 멈춤, 툴팁, 단축키.
import { useSignal, useSignalEffect, type ReadonlySignal } from '@preact/signals';
import type { JSX, RefObject } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { SaveData } from '@/core/contracts';
import type { ActionId } from '@/input/actions';
import { measure, type Metrics } from './components/metrics';
import { tabbables, uiFocus } from './components/focus';
import type { TipContent } from './components/tip';
import { useEnv, useStore } from './context';

export { uiFocus } from './components/focus';

/* ── 상태 ── */

/** 저장은 제자리에서 바뀐다. rev를 읽어 바뀔 때마다 다시 그린다 */
export function useSave(): SaveData | null {
  const s = useStore();
  void s.rev.value;
  return s.save.value;
}
/** 10Hz로 다시 그린다(판 중 표시) */
export function useHudTick(): number {
  return useStore().hudTick.value;
}
export const useMetrics = (): Metrics => useEnv().metrics.value;

/** 창 크기·물리 배율·설정 크기에서 배율을 정한다. Provider 하나만 쓴다 */
export function useMeasured(uiScale: () => number): ReadonlySignal<Metrics> {
  const read = (): Metrics => measure(window.innerWidth, window.innerHeight, window.devicePixelRatio, uiScale());
  const out = useSignal<Metrics>(useMemo(read, []));
  useSignalEffect(() => {
    uiScale();
    out.value = read();
  });
  useEffect(() => {
    let query: MediaQueryList | null = null;
    const update = (): void => { out.value = read(); };
    // 배율이 다른 모니터로 옮기면 크기가 그대로여도 물리 배율이 바뀐다.
    const watch = (): void => {
      query?.removeEventListener('change', onDpr);
      query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      query.addEventListener('change', onDpr);
    };
    const onDpr = (): void => { update(); watch(); };
    watch();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      query?.removeEventListener('change', onDpr);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);
  return out;
}

/* ── 포커스 ── */

export interface FocusScopeOptions {
  /** 꺼 두면 범위를 만들지 않는다 */
  active?: boolean;
  onCancel?: () => void;
  onAction?: (action: ActionId) => boolean;
  /** 뜰 때 포커스를 옮길지. 기본 true */
  autoFocus?: boolean;
}
/** 요소를 포커스 범위로 만든다. 뜰 때 포커스를 들이고 닫힐 때 돌려준다 */
export function useFocusScope<T extends HTMLElement>(ref: RefObject<T>, options: FocusScopeOptions): void {
  const latest = useRef(options);
  latest.current = options;
  const active = options.active !== false, cancels = options.onCancel !== undefined;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const remove = uiFocus.push({
      el,
      onCancel: cancels ? () => latest.current.onCancel?.() : undefined,
      onAction: (a) => latest.current.onAction?.(a) ?? false,
    });
    if (latest.current.autoFocus !== false && !el.contains(document.activeElement)) {
      const wanted = el.querySelector<HTMLElement>('[data-autofocus]');
      // 마우스로 열었을 때는 창만 잡아 둔다. 스페이스가 첫 단추를 누르지 않게 하기 위해서다.
      const target = wanted ?? (uiFocus.nav.peek() ? tabbables(el)[0] : undefined) ?? el;
      target.focus({ preventScroll: true });
    }
    return () => {
      const inside = el.contains(document.activeElement) || document.activeElement === document.body;
      remove();
      if (inside && before?.isConnected && before !== document.body) before.focus({ preventScroll: true });
    };
  }, [active, cancels]);
}

/** 목록·격자에서 Tab은 한 번만 멈추고 화살표로 안을 다닌다 */
export function useRoving<T extends HTMLElement>(ref: RefObject<T>, selector: string): void {
  useLayoutEffect(() => {
    const items = ref.current ? [...ref.current.querySelectorAll<HTMLElement>(selector)] : [];
    if (items.length === 0) return;
    const keep = items.find((i) => i === document.activeElement) ?? items.find((i) => i.dataset.roving === 'on') ?? items.find((i) => i.getAttribute('aria-selected') === 'true' || i.getAttribute('aria-pressed') === 'true') ?? items[0];
    for (const i of items) setRoving(i, i === keep);
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onFocus = (e: FocusEvent): void => {
      const hit = (e.target as HTMLElement).closest<HTMLElement>(selector);
      if (!hit) return;
      for (const i of el.querySelectorAll<HTMLElement>(selector)) setRoving(i, i === hit);
    };
    el.addEventListener('focusin', onFocus);
    return () => el.removeEventListener('focusin', onFocus);
  }, []);
}
function setRoving(el: HTMLElement, on: boolean): void {
  el.tabIndex = on ? 0 : -1;
  if (on) el.dataset.roving = 'on';
  else delete el.dataset.roving;
}

/** 단추의 단축키. 맨 위 창 안에 있고 보일 때만 듣는다 */
export function useHotkey<T extends HTMLElement>(ref: RefObject<T>, code: string | undefined, action: ActionId | undefined, run: () => void): void {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!code && !action) return;
    return uiFocus.addHotkey({ el: () => ref.current, code, action, run: () => latest.current() });
  }, [code, action]);
}

/* ── 툴팁 ── */

const HOLD_MS = 380;
const SLOP = 10;
type HostProps = Pick<JSX.HTMLAttributes<HTMLElement>, 'onPointerEnter' | 'onPointerLeave' | 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onClickCapture' | 'onContextMenu' | 'onFocusIn' | 'onFocusOut'>;

/** 마우스는 올리면, 손가락은 길게 누르면, 키보드·패드는 포커스가 오면 뜬다. 돌려준 속성을 요소에 펼친다 */
export function useTip(get: () => TipContent | null): HostProps {
  const { tip } = useEnv();
  const latest = useRef(get);
  latest.current = get;
  const hold = useRef({ timer: 0, x: 0, y: 0, fired: false });
  const owner = hold.current;
  useEffect(() => () => {
    window.clearTimeout(owner.timer);
    tip.hide(owner);
  }, []);
  useEffect(() => tip.refresh(owner));
  return useMemo<HostProps>(() => {
    const anchorOf = (e: Event): Element => {
      const host = e.currentTarget as HTMLElement;
      return host.dataset.tipHost !== undefined ? (host.firstElementChild ?? host) : host;
    };
    const content = (): TipContent | null => latest.current();
    const stop = (): void => window.clearTimeout(owner.timer);
    return {
      onPointerEnter: (e) => { if (e.pointerType === 'mouse') tip.show({ owner, anchor: anchorOf(e), get: content, source: 'mouse' }); },
      onPointerLeave: (e) => {
        stop();
        if (e.pointerType === 'mouse') tip.hide(owner);
      },
      onPointerDown: (e) => {
        owner.fired = false;
        if (e.pointerType === 'mouse') return;
        owner.x = e.clientX;
        owner.y = e.clientY;
        stop();
        const anchor = anchorOf(e);
        owner.timer = window.setTimeout(() => {
          if (!content()) return;
          owner.fired = true;
          tip.show({ owner, anchor, get: content, source: 'touch' }, 0);
        }, HOLD_MS);
      },
      onPointerMove: (e) => { if (Math.hypot(e.clientX - owner.x, e.clientY - owner.y) > SLOP) stop(); },
      onPointerUp: stop,
      onPointerCancel: stop,
      // 길게 눌러 설명을 본 손가락이 떨어지며 누르기까지 하지 않게 한다.
      onClickCapture: (e) => {
        if (!owner.fired) return;
        owner.fired = false;
        e.preventDefault();
        e.stopPropagation();
      },
      onContextMenu: (e) => { if (owner.fired) e.preventDefault(); },
      onFocusIn: (e) => { if (uiFocus.nav.peek()) tip.show({ owner, anchor: anchorOf(e), get: content, source: 'focus' }); },
      onFocusOut: () => tip.hide(owner),
    };
  }, []);
}
