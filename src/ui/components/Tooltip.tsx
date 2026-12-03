// 툴팁: 띄우는 쪽(Tooltip)과 그리는 층(TipLayer). 화면 밖 보정과 비교 두 장을 맡는다.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { useEnv } from '../context';
import { cx } from '../format';
import { useTip } from '../hooks';
import { pairLayout, place, type Rect, type Side } from './place';
import type { TipContent } from './tip';

export interface TooltipProps {
  /** 글·그림 또는 두 장짜리 내용. 없으면 뜨지 않는다 */
  tip?: ComponentChildren | (() => TipContent | null);
  side?: Side;
  children: ComponentChildren;
}
/** 자식 하나를 감싼다. 자리를 차지하지 않는다 */
export function Tooltip({ tip, side, children }: TooltipProps) {
  const props = useTip(() => {
    if (typeof tip === 'function') return (tip as () => TipContent | null)();
    return tip === undefined || tip === null || tip === false || tip === '' ? null : { body: () => tip, side };
  });
  return <span class="ts-tip-host" data-tip-host {...props}>{children}</span>;
}

const boxOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};

export function TipLayer() {
  const { tip, metrics } = useEnv(), state = tip.current.value;
  void tip.rev.value;
  const m = metrics.value, box = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<'row' | 'column'>('row');
  const content = state?.get() ?? null, sheet = state?.source === 'touch' && m.form === 'phone';
  const second = content?.compare?.();
  const pair = second !== undefined && second !== null && second !== false;

  useLayoutEffect(() => {
    const el = box.current;
    if (!state || !content || !el) return;
    const put = (): void => {
      if (!state.anchor.isConnected) { tip.hide(); return; }
      if (sheet) { el.style.transform = ''; return; }
      const margin = 4 * m.px, card = el.firstElementChild as HTMLElement | null;
      if (pair && card) {
        const want = pairLayout(card.offsetWidth, m.w, margin, 3 * m.px);
        if (want !== layout) { setLayout(want); return; }
      }
      const anchor = boxOf(state.anchor), view = { x: 0, y: 0, w: m.w, h: m.h, margin };
      const p = place(anchor, { w: el.offsetWidth, h: el.offsetHeight }, view, content.side ?? (state.source === 'touch' ? 'top' : 'right'), 3 * m.px, state.source === 'touch' ? 'center' : 'start');
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      // 왼쪽에 뜨면 첫 장(가리킨 것)이 대상 옆에 오도록 순서를 뒤집는다.
      el.toggleAttribute('data-flip', p.side === 'left' && layout === 'row');
      for (const c of el.children as HTMLCollectionOf<HTMLElement>) {
        const inner = c.firstElementChild as HTMLElement | null, over = inner ? inner.scrollHeight - c.clientHeight : 0;
        if (over > 2) { c.dataset.over = ''; c.style.setProperty('--over', `${-over}px`); c.style.setProperty('--over-t', `${Math.max(4, over / 24)}s`); } else delete c.dataset.over;
      }
    };
    put();
    // 글꼴·그림이 늦게 자리를 잡거나 대상이 스크롤되면 다시 맞춘다.
    const ro = new ResizeObserver(put);
    ro.observe(el);
    window.addEventListener('scroll', put, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', put, true);
    };
  });
  useEffect(() => {
    if (!state) return;
    const { anchor } = state;
    const touch = (e: PointerEvent): void => {
      if (state.source === 'touch' && !box.current?.contains(e.target as Node)) tip.hide();
    };
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') tip.hide(); };
    anchor.setAttribute('aria-describedby', 'ts-tip');
    document.addEventListener('pointerdown', touch, true);
    document.addEventListener('keydown', key, true);
    return () => {
      anchor.removeAttribute('aria-describedby');
      document.removeEventListener('pointerdown', touch, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [state]);

  if (!state || !content) return null;
  return (
    <div ref={box} id="ts-tip" role="tooltip" class={cx('ts-tips', sheet && 'ts-tips-sheet')} data-layout={sheet ? 'column' : layout} data-touch={state.source === 'touch' ? '' : undefined}>
      <div class={cx('ts-tip', !content.bare && 'ts-tip-plain')}><div class="ts-tip-in">{content.body()}</div></div>
      {pair && <div class={cx('ts-tip ts-tip-second', !content.bare && 'ts-tip-plain')}><div class="ts-tip-in">{second}</div></div>}
    </div>
  );
}
