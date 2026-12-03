// 장비 끌어 놓기: 마우스와 손가락을 같은 포인터 길로 다룬다. 끄는 동안 그림이 따라오고 놓은 자리의 data-drop을 읽는다.
import { signal, useComputed } from '@preact/signals';
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { ItemInstance } from '@/core/contracts';
import { ItemIcon, Portal } from '../components';
import { useEnv } from '../context';
import { cx } from '../format';
import { uiFocus } from '../hooks';

export interface DragState { item: ItemInstance; from: string; x: number; y: number; over: string | null }
/** 지금 끄는 것. 한 번에 하나뿐이다 */
export const dragging = signal<DragState | null>(null);

/** 이만큼 움직여야 끌기로 본다(누르기와 가른다) */
const START_PX = 8;
/** 글을 적는 중인가(가리키기만으로 포커스를 빼앗지 않는다) */
const typing = (el: Element | null): boolean => el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(el.type));
/**
 * 마우스로 가리킨 칸에 포커스를 준다. 툴팁의 'R 잠금'·'F 끼기'처럼 키보드 보조 행동은 포커스 받은 칸으로 가므로(focus.ts uiAlt),
 * 가리키기만 해도 그 칸이 받게 한다. 키보드·패드로 움직이는 중에는 포커스를 옮기지 않는다.
 */
export function focusOnHover(host: HTMLElement): void {
  if (uiFocus.nav.peek() || typing(document.activeElement)) return;
  const target = host.matches('button') ? host : host.querySelector<HTMLElement>('button');
  if (target && document.activeElement !== target) target.focus({ preventScroll: true });
}
const dropAt = (x: number, y: number): string | null => {
  const el = document.elementFromPoint(x, y);
  return el instanceof Element ? (el.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null) : null;
};

export interface DragSourceProps {
  item: ItemInstance;
  /** 어디서 끌었는가(bag · stash · equip:슬롯) */
  from: string;
  /** 놓은 자리의 data-drop과 함께 부른다. 같은 자리면 부르지 않는다 */
  onDrop: (target: string, item: ItemInstance) => void;
  /** 손을 대면(마우스를 올리거나 누르면) */
  onTouch?: () => void;
  disabled?: boolean;
  class?: string;
  children: ComponentChildren;
}
/** 아이템 칸을 감싸 끌 수 있게 한다. 누르기·오른쪽 클릭·키보드는 안쪽 칸이 그대로 받는다 */
export function DragSource({ item, from, onDrop, onTouch, disabled, class: cls, children }: DragSourceProps) {
  const { sfx } = useEnv(), state = useRef({ id: -1, x: 0, y: 0, moved: false });
  // 포인터가 움직일 때마다 모든 칸이 다시 그려지지 않게, 이 칸이 끌리는지만 구독한다
  const lifted = useComputed(() => dragging.value?.item.uid === item.uid);
  const latest = useRef(onDrop);
  latest.current = onDrop;
  useEffect(() => () => {
    if (dragging.peek()?.item.uid === item.uid) dragging.value = null;
  }, []);
  const down = (e: JSX.TargetedPointerEvent<HTMLDivElement>): void => {
    onTouch?.();
    if (disabled || e.button !== 0) return;
    const s = state.current;
    s.id = e.pointerId;
    s.x = e.clientX;
    s.y = e.clientY;
    s.moved = false;
    const move = (ev: PointerEvent): void => {
      if (ev.pointerId !== s.id) return;
      if (!s.moved && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) < START_PX) return;
      if (!s.moved) {
        s.moved = true;
        sfx('ui.move');
      }
      dragging.value = { item, from, x: ev.clientX, y: ev.clientY, over: dropAt(ev.clientX, ev.clientY) };
    };
    const end = (ev: PointerEvent): void => {
      if (ev.pointerId !== s.id) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      s.id = -1;
      const was = dragging.peek();
      dragging.value = null;
      if (!s.moved || ev.type === 'pointercancel' || !was) return;
      const target = dropAt(ev.clientX, ev.clientY);
      if (target && target !== from) latest.current(target, item);
      else sfx('ui.back');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };
  return (
    <div class={cx('lb-drag', lifted.value && 'lb-drag-src', cls)} onPointerDown={down} onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return;
        onTouch?.();
        focusOnHover(e.currentTarget);
      }}
      onClickCapture={(e) => {
        // 끌기로 끝난 손짓은 누르기가 아니다.
        if (!state.current.moved) return;
        state.current.moved = false;
        e.stopPropagation();
        e.preventDefault();
      }}>
      {children}
    </div>
  );
}

/** 끄는 그림. 화면 뿌리에 하나 둔다 */
export function DragGhost() {
  const d = dragging.value;
  if (!d) return null;
  return (
    <Portal>
      <div class={cx('lb-ghost', d.over && 'lb-ghost-over')} style={{ transform: `translate(${Math.round(d.x)}px, ${Math.round(d.y)}px)` }} aria-hidden="true">
        <ItemIcon item={d.item} />
      </div>
    </Portal>
  );
}

/** 놓을 자리. 지금 끄는 것을 받을 수 있으면 밝힌다 */
export function DropZone({ id, accept, label, class: cls, children }: { id: string; accept?: (item: ItemInstance, from: string) => boolean; label?: string; class?: string; children?: ComponentChildren }) {
  // 끌기 상태가 바뀔 때만 다시 그린다(포인터 좌표에는 반응하지 않는다)
  const latest = useRef(accept);
  latest.current = accept;
  const mode = useComputed((): '' | 'ok' | 'no' | 'hot' => {
    const d = dragging.value;
    if (!d) return '';
    const ok = d.from !== id && (latest.current?.(d.item, d.from) ?? true);
    return !ok ? 'no' : d.over === id ? 'hot' : 'ok';
  }).value;
  return (
    <div class={cx('lb-drop', mode && (mode === 'no' ? 'lb-drop-no' : 'lb-drop-ok'), mode === 'hot' && 'lb-drop-hot', cls)} data-drop={mode !== 'no' ? id : undefined} aria-label={label}>
      {children}
    </div>
  );
}
