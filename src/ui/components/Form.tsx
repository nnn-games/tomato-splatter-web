// 입력 부품: 고르기, 밀대, 스위치, 글 칸.
import { useSignal } from '@preact/signals';
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useId, useLayoutEffect, useRef } from 'preact/hooks';
import { useEnv } from '../context';
import { cx } from '../format';
import { useFocusScope, useMetrics } from '../hooks';
import { Icon } from './Icon';
import { place } from './place';
import { Portal } from './UiRoot';

/** 이름표와 설명이 붙은 한 줄 */
export function Field({ label, hint, error, id, stack, children }: { label: string; hint?: string; error?: string; id?: string; stack?: boolean; children: ComponentChildren }) {
  return (
    <div class={cx('ts-field', stack && 'ts-field-stack')}>
      <label class="ts-field-label" for={id}>{label}{hint && <small>{hint}</small>}</label>
      <div class="ts-field-control">{children}{error && <p class="ts-field-error" role="alert">{error}</p>}</div>
    </div>
  );
}

/* ── 고르기 ── */

export interface SelectOption<T extends string | number> { value: T; label: string; icon?: string; disabled?: string }
export interface SelectProps<T extends string | number> { value: T; options: readonly SelectOption<T>[]; onChange: (value: T) => void; label: string; /** step은 좌우 화살표로 넘긴다. 고를 것이 적을 때 */ variant?: 'menu' | 'step'; disabled?: boolean; id?: string }
export function Select<T extends string | number>(props: SelectProps<T>) {
  return props.variant === 'step' ? <StepSelect {...props} /> : <MenuSelect {...props} />;
}

function StepSelect<T extends string | number>({ value, options, onChange, label, disabled, id }: SelectProps<T>) {
  const { sfx } = useEnv(), open = options.filter((o) => !o.disabled), i = open.findIndex((o) => o.value === value), now = options.find((o) => o.value === value);
  const go = (d: -1 | 1): void => {
    const next = open[i + d];
    sfx(next ? 'ui.slider' : 'ui.error');
    if (next) onChange(next.value);
  };
  const arrow = (d: -1 | 1, name: string) => {
    const off = disabled || !open[i + d];
    return <button type="button" class="ts-step-btn" aria-label={`${label} ${name}`} aria-disabled={off || undefined} onClick={() => !off && go(d)}><Icon id={`ui/arrow/${d < 0 ? 'left' : 'right'}${off ? '_off' : ''}`} /></button>;
  };
  return (
    <div class={cx('ts-step', disabled && 'ts-off')} role="group" aria-label={label} id={id}>
      {arrow(-1, '이전')}
      <span class="ts-step-value" aria-live="polite">{now?.icon && <Icon id={now.icon} />}<span>{now?.label ?? ''}</span></span>
      {arrow(1, '다음')}
    </div>
  );
}

function MenuSelect<T extends string | number>({ value, options, onChange, label, disabled, id }: SelectProps<T>) {
  const { sfx } = useEnv(), open = useSignal(false), ref = useRef<HTMLButtonElement>(null), listId = useId(), now = options.find((o) => o.value === value);
  return (
    <>
      <button ref={ref} id={id} type="button" class="ts-select" role="combobox" aria-haspopup="listbox" aria-expanded={open.value} aria-controls={open.value ? listId : undefined} aria-label={`${label}: ${now?.label ?? ''}`} aria-disabled={disabled || undefined}
        onClick={() => { if (!disabled) { sfx('ui.ok'); open.value = true; } }}>
        {now?.icon && <Icon id={now.icon} />}<span class="ts-select-text">{now?.label ?? ''}</span><Icon id="ui/chevron/down" />
      </button>
      {open.value && <SelectMenu id={listId} anchor={ref} value={value} options={options} label={label} onClose={() => { open.value = false; }} onPick={(v) => { open.value = false; sfx('ui.ok'); if (v !== value) onChange(v); }} />}
    </>
  );
}
interface MenuProps<T extends string | number> { id: string; anchor: RefObject<HTMLButtonElement>; value: T; options: readonly SelectOption<T>[]; label: string; onClose: () => void; onPick: (v: T) => void }
function SelectMenu<T extends string | number>(props: MenuProps<T>) {
  return <Portal><SelectPopup {...props} /></Portal>;
}
function SelectPopup<T extends string | number>({ id, anchor, value, options, label, onClose, onPick }: MenuProps<T>) {
  const ref = useRef<HTMLDivElement>(null), m = useMetrics(), { sfx } = useEnv();
  useFocusScope(ref, { onCancel: () => { sfx('ui.back'); onClose(); } });
  useLayoutEffect(() => {
    const el = ref.current, a = anchor.current?.getBoundingClientRect();
    if (!el || !a) return;
    el.style.minWidth = `${a.width}px`;
    const p = place({ x: a.left, y: a.top, w: a.width, h: a.height }, { w: el.offsetWidth, h: el.offsetHeight }, { x: 0, y: 0, w: m.w, h: m.h, margin: 4 * m.px }, 'bottom', m.px);
    el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    el.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [m]);
  useEffect(() => {
    const out = (e: Event): void => { if (!ref.current?.contains(e.target as Node)) onClose(); };
    document.addEventListener('pointerdown', out, true);
    window.addEventListener('wheel', out, { capture: true, passive: true });
    return () => {
      document.removeEventListener('pointerdown', out, true);
      window.removeEventListener('wheel', out, { capture: true });
    };
  }, []);
  return (
    <div ref={ref} id={id} class="ts-menu" role="listbox" aria-label={label} tabIndex={-1} data-noring data-ui>
      {options.map((o) => (
        <button key={o.value} type="button" role="option" class="ts-menu-row" aria-selected={o.value === value} aria-disabled={o.disabled ? true : undefined} data-autofocus={o.value === value ? '' : undefined} onClick={() => (o.disabled ? sfx('ui.error') : onPick(o.value))}>
          <span class="ts-menu-check">{o.value === value && <Icon id="ui/icon/check" />}</span>{o.icon && <Icon id={o.icon} />}<span>{o.label}{o.disabled && <small>{o.disabled}</small>}</span>
        </button>
      ))}
    </div>
  );
}

/* ── 밀대 ── */

export interface SliderProps { value: number; min?: number; max?: number; step?: number; onChange: (value: number) => void; label: string; /** 오른쪽에 보일 글 */ format?: (value: number) => string; disabled?: boolean; id?: string }
export function Slider({ value, min = 0, max = 1, step = 0.05, onChange, label, format, disabled, id }: SliderProps) {
  const { sfx } = useEnv(), text = format ? format(value) : `${Math.round(((value - min) / (max - min || 1)) * 100)}%`;
  // step을 더해 생기는 0.30000000000000004 같은 값을 다듬는다.
  const digits = (String(step).split('.')[1] ?? '').length;
  const set = (raw: string): void => {
    const v = Number(Number(raw).toFixed(digits));
    if (v !== value) { sfx('ui.slider'); onChange(v); }
  };
  return (
    <div class={cx('ts-slider', disabled && 'ts-off')}>
      <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-label={label} aria-valuetext={text} style={{ '--v': `${((value - min) / (max - min || 1)) * 100}%` }} onInput={(e) => set(e.currentTarget.value)} />
      <output class="ts-slider-text">{text}</output>
    </div>
  );
}

/* ── 스위치 ── */

export interface ToggleProps { value: boolean; onChange: (value: boolean) => void; label: string; /** 글 없이 스위치만 */ bare?: boolean; variant?: 'switch' | 'check'; hint?: string; disabled?: boolean | string; id?: string }
export function Toggle({ value, onChange, label, bare, variant = 'switch', hint, disabled, id }: ToggleProps) {
  const { sfx } = useEnv(), off = disabled !== undefined && disabled !== false;
  return (
    <button id={id} type="button" role={variant === 'switch' ? 'switch' : 'checkbox'} class={cx('ts-toggle', bare && 'ts-toggle-bare')} aria-checked={value} aria-label={bare ? label : undefined} aria-disabled={off || undefined} onClick={() => {
      sfx(off ? 'ui.error' : 'ui.toggle');
      if (!off) onChange(!value);
    }}>
      <Icon id={`ui/${variant === 'switch' ? 'toggle' : 'check'}/${value ? 'on' : 'off'}`} />
      {!bare && <span class="ts-toggle-text">{label}{(hint || typeof disabled === 'string') && <small>{typeof disabled === 'string' ? disabled : hint}</small>}</span>}
    </button>
  );
}

/* ── 글 칸 ── */

export interface TextInputProps { value: string; onChange: (value: string) => void; label: string; placeholder?: string; maxLength?: number; error?: string; /** 엔터 */ onSubmit?: () => void; multiline?: boolean; rows?: number; readOnly?: boolean; autoFocus?: boolean; id?: string }
export function TextInput({ value, onChange, label, placeholder, maxLength, error, onSubmit, multiline, rows = 5, readOnly, autoFocus, id }: TextInputProps) {
  const errId = useId(), length = [...value].length;
  const common = {
    id, value, placeholder, readOnly, 'aria-label': label, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? errId : undefined, 'data-autofocus': autoFocus ? '' : undefined, spellcheck: false, autocomplete: 'off',
    // 한글을 조합하는 동안에도 글자 수는 화면 글자로 센다(maxlength 속성은 조합 중 글자를 잘라 먹는다).
    onInput: (e: Event) => {
      const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement, composing = (e as InputEvent).isComposing;
      const chars = [...el.value];
      if (maxLength !== undefined && chars.length > maxLength && !composing) el.value = chars.slice(0, maxLength).join('');
      onChange(el.value);
    },
    onCompositionEnd: (e: Event) => {
      const el = e.currentTarget as HTMLInputElement | HTMLTextAreaElement, chars = [...el.value];
      if (maxLength !== undefined && chars.length > maxLength) { el.value = chars.slice(0, maxLength).join(''); onChange(el.value); }
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (!multiline && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); onSubmit?.(); }
    },
  };
  return (
    <div class={cx('ts-input', error && 'ts-input-bad')}>
      {multiline ? <textarea class="ts-input-box" rows={rows} {...common} /> : <input class="ts-input-box" type="text" enterkeyhint="done" {...common} />}
      {maxLength !== undefined && <span class={cx('ts-input-count', length > maxLength && 'ts-bad')} aria-hidden="true">{length}/{maxLength}</span>}
      {error && <p class="ts-field-error" id={errId} role="alert">{error}</p>}
    </div>
  );
}
