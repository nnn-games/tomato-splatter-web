// 단추와 탭 줄.
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { ActionId } from '@/input/actions';
import { useEnv, type UiSound } from '../context';
import { cx } from '../format';
import { uiFocus, useHotkey } from '../hooks';
import { Icon, KeyHint } from './Icon';
import { Tooltip } from './Tooltip';
import type { TipContent } from './tip';

export interface ButtonProps {
  kind?: 'normal' | 'primary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  /** 단축키(KeyboardEvent.code). 맨 위 창에 있을 때만 듣고 그림을 보인다 */
  hotkey?: string;
  /** 패드·ui 행동 단축 */
  action?: ActionId;
  /** 글을 주면 못 누르는 까닭으로 보여 준다 */
  disabled?: boolean | string;
  busy?: boolean;
  /** 켜짐 상태가 있는 단추 */
  pressed?: boolean;
  block?: boolean;
  /** 그림만 있는 단추의 이름 */
  label?: string;
  tip?: ComponentChildren | (() => TipContent | null);
  autoFocus?: boolean;
  /** null이면 조용하다 */
  sound?: UiSound | null;
  class?: string;
  /** 안내 강조 이름(docs/09) */
  target?: string;
  onClick?: (e: MouseEvent | null) => void;
  children?: ComponentChildren;
}
export function Button({ kind = 'normal', size = 'md', icon, hotkey, action, disabled = false, busy, pressed, block, label, tip, autoFocus, sound, class: cls, target, onClick, children }: ButtonProps) {
  const { sfx } = useEnv(), ref = useRef<HTMLButtonElement>(null);
  const off = disabled !== false || busy === true, reason = typeof disabled === 'string' ? disabled : undefined;
  const run = (e: MouseEvent | null): void => {
    if (off) { if (!busy) sfx('ui.error'); return; }
    if (sound !== null) sfx(sound ?? 'ui.ok');
    onClick?.(e);
  };
  useHotkey(ref, hotkey, action, () => run(null));
  const hint = (hotkey || action) && <span class="ts-btn-key" aria-hidden="true"><KeyHint action={action} code={hotkey} /></span>;
  const body = (
    // 못 누르는 단추도 포커스를 받아 까닭을 읽을 수 있어야 하므로 disabled 속성을 쓰지 않는다.
    <button ref={ref} type="button" class={cx('ts-btn', `ts-btn-${kind}`, `ts-btn-${size}`, block && 'ts-btn-block', !children && 'ts-btn-icon', cls)} aria-disabled={off || undefined} aria-busy={busy || undefined} aria-pressed={pressed} aria-label={label} data-autofocus={autoFocus ? '' : undefined} data-target={target} onClick={run}>
      {busy ? <span class="ts-spinner" aria-hidden="true" /> : icon && <Icon id={icon} />}
      {children !== undefined && <span class="ts-btn-text">{children}</span>}
      {hint}
    </button>
  );
  const why = reason ? <span class="ts-bad">{reason}</span> : undefined;
  return tip || why || label ? <Tooltip tip={why ?? tip ?? label} side="top">{body}</Tooltip> : body;
}

/* ── 탭 ── */

export interface TabDef<T extends string> { id: T; label: string; icon?: string; /** 새 것 표시 */ dot?: boolean; count?: number; disabled?: string }
export interface TabsProps<T extends string> { tabs: readonly TabDef<T>[]; value: T; onChange: (id: T) => void; label: string; /** 딸린 내용의 id. 패널에 aria-labelledby로 되돌려 준다 */ panelId?: string; small?: boolean; /** Q/E 그림. 작은 탭은 바깥 탭이 쓰므로 기본으로 숨긴다 */ keys?: boolean }
/** 탭 줄. 좌우 화살표·Q/E·패드 어깨 단추로 넘긴다 */
export function Tabs<T extends string>({ tabs, value, onChange, label, panelId, small, keys = !small }: TabsProps<T>) {
  const { sfx } = useEnv(), ref = useRef<HTMLDivElement>(null);
  const pick = (t: TabDef<T>): void => {
    if (t.disabled) { sfx('ui.error'); return; }
    if (t.id === value) return;
    sfx('ui.tab');
    onChange(t.id);
  };
  const step = (dir: -1 | 1): void => {
    const open = tabs.filter((t) => !t.disabled), i = open.findIndex((t) => t.id === value);
    if (open.length > 1) pick(open[(i + dir + open.length) % open.length]);
  };
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => (ref.current ? uiFocus.addTabs({ el: ref.current, step: (d) => latest.current(d) }) : undefined), []);
  useEffect(() => {
    // 줄이 넘쳐도 고른 탭이 보이게 한다.
    const strip = ref.current, on = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !on) return;
    const box = strip.getBoundingClientRect(), r = on.getBoundingClientRect();
    if (r.left < box.left) strip.scrollBy({ left: r.left - box.left, behavior: 'smooth' });
    else if (r.right > box.right) strip.scrollBy({ left: r.right - box.right, behavior: 'smooth' });
  }, [value]);
  return (
    <div class={cx('ts-tabs', small && 'ts-tabs-sm')}>
      {keys && <span class="ts-tabs-key" aria-hidden="true"><KeyHint action="uiPrev" /></span>}
      <div ref={ref} class="ts-tabs-strip" role="tablist" aria-label={label}>
        {tabs.map((t) => {
          const b = (
            <button type="button" role="tab" class="ts-tab" id={panelId ? `${panelId}-tab-${t.id}` : undefined} aria-selected={t.id === value} aria-controls={t.id === value ? panelId : undefined} aria-disabled={t.disabled ? true : undefined} tabIndex={t.id === value ? 0 : -1} onClick={() => pick(t)}>
              {t.icon && <Icon id={t.icon} />}
              <span>{t.label}</span>
              {t.count !== undefined && <span class="ts-tab-count">{t.count}</span>}
              {t.dot && <Icon id="ui/icon/newdot" label="새것" class="ts-tab-dot" />}
            </button>
          );
          return t.disabled ? <Tooltip key={t.id} tip={t.disabled} side="bottom">{b}</Tooltip> : <span key={t.id} class="ts-contents">{b}</span>;
        })}
      </div>
      {keys && <span class="ts-tabs-key" aria-hidden="true"><KeyHint action="uiNext" /></span>}
    </div>
  );
}
