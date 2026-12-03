// 스크롤 영역과 고르는 목록·격자.
import { useSignal } from '@preact/signals';
import type { ComponentChildren, Key } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { useEnv } from '../context';
import { cx } from '../format';
import { useRoving } from '../hooks';

export interface ScrollProps { class?: string; id?: string; label?: string; /** 최대 높이(CSS 길이) */ max?: string; children?: ComponentChildren }
/** 넘치면 스크롤된다. 더 있는 쪽 가장자리를 어둡게 해 알린다 */
export function Scroll({ class: cls, id, label, max, children }: ScrollProps) {
  const ref = useRef<HTMLDivElement>(null), edge = useSignal({ top: false, bottom: false, over: false, inner: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = (): void => {
      const over = el.scrollHeight > el.clientHeight + 1, top = over && el.scrollTop > 1, bottom = over && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      const inner = over && el.querySelector('a[href],button,input,select,textarea,[tabindex="0"]') !== null, was = edge.peek();
      if (was.top !== top || was.bottom !== bottom || was.over !== over || was.inner !== inner) edge.value = { top, bottom, over, inner };
    };
    update();
    const ro = new ResizeObserver(update), mo = new MutationObserver(update);
    ro.observe(el);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    el.addEventListener('scroll', update, { passive: true });
    return () => {
      ro.disconnect();
      mo.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, []);
  const e = edge.value;
  return (
    <div class={cx('ts-scroll', e.top && 'ts-scroll-top', e.bottom && 'ts-scroll-bottom', cls)} style={max ? { maxHeight: max } : undefined}>
      {/* 안에 포커스 받을 것이 없으면 영역 자체를 키보드로 스크롤할 수 있게 한다 */}
      <div ref={ref} id={id} class="ts-scroll-in" role={label && e.over ? 'region' : undefined} aria-label={label && e.over ? label : undefined} tabIndex={e.over && !e.inner ? 0 : undefined}
        onKeyDown={(ev) => {
          const el = ref.current;
          if (!el || ev.target !== el) return;
          const d = ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowUp' ? -1 : 0;
          if (d === 0 || (d < 0 && !e.top) || (d > 0 && !e.bottom)) return;
          ev.preventDefault();
          ev.stopPropagation();
          el.scrollBy({ top: d * 48 });
        }}>
        {children}
      </div>
    </div>
  );
}

/* ── 목록 ── */

export interface ListProps<T> {
  items: readonly T[];
  keyOf: (item: T, index: number) => Key;
  render: (item: T, selected: boolean) => ComponentChildren;
  /** 고른 것의 열쇠 */
  selected?: Key | null;
  onSelect?: (item: T) => void;
  /** 고를 수 없는 까닭 */
  disabled?: (item: T) => boolean;
  label: string;
  empty?: ComponentChildren;
  class?: string;
}
export function List<T>({ items, keyOf, render, selected, onSelect, disabled, label, empty, class: cls }: ListProps<T>) {
  const ref = useRef<HTMLDivElement>(null), { sfx } = useEnv();
  useRoving(ref, '.ts-list-row');
  if (items.length === 0) return <p class="ts-empty">{empty}</p>;
  if (!onSelect) return <ul class={cx('ts-list', cls)} aria-label={label}>{items.map((it, i) => <li key={keyOf(it, i)} class="ts-list-item">{render(it, false)}</li>)}</ul>;
  return (
    <div ref={ref} class={cx('ts-list', cls)} role="listbox" aria-label={label}>
      {items.map((it, i) => {
        const key = keyOf(it, i), on = key === selected, off = disabled?.(it) ?? false;
        return (
          <button key={key} type="button" role="option" class="ts-list-row" aria-selected={on} aria-disabled={off || undefined} onClick={() => {
            sfx(off ? 'ui.error' : 'ui.ok');
            if (!off) onSelect(it);
          }}>{render(it, on)}</button>
        );
      })}
    </div>
  );
}

/* ── 격자 ── */

export interface GridProps {
  /** 정하지 않으면 들어가는 만큼 */
  cols?: number;
  /** 칸 하나의 폭. 'slot'은 아이템 칸 */
  cell?: 'slot' | string;
  gap?: 'sm' | 'md';
  label: string;
  /** 옮겨 다닐 칸. 기본은 아이템 칸 */
  item?: string;
  class?: string;
  children?: ComponentChildren;
}
/** 같은 크기 칸의 격자. Tab은 한 번만 멈추고 화살표로 다닌다 */
export function Grid({ cols, cell = 'slot', gap = 'sm', label, item = 'button', class: cls, children }: GridProps) {
  const ref = useRef<HTMLDivElement>(null), width = cell === 'slot' ? 'calc(28 * var(--slot-px))' : cell, space = gap === 'md' ? 'var(--gap)' : 'calc(2 * var(--px))';
  useRoving(ref, item);
  return (
    <div ref={ref} class={cx('ts-grid', gap === 'md' && 'ts-grid-md', cls)} role="group" aria-label={label} style={{
      // 열 수를 정해도 좁으면 줄을 바꾼다. 넘쳐서 이웃을 덮지 않게 하기 위해서다.
      gridTemplateColumns: `repeat(auto-fill, ${cell === 'slot' ? width : `minmax(min(100%, ${width}), 1fr)`})`,
      maxWidth: cols ? `calc(${cols} * ${width} + ${cols - 1} * ${space})` : undefined,
    }}>
      {children}
    </div>
  );
}
