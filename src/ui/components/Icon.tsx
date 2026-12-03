// 그림 부품: 아이콘, 아이템 그림, 얼굴, 별, 조작 그림, 나눔 장식, 기다림.
import type { ItemInstance, Look, School } from '@/core/contracts';
import { actionLabel, keyOf, keyShort, type ActionId } from '@/input/actions';
import { padAction, padLabel } from '@/input/pad';
import { inputGlyphId, PAD_GLYPHS } from '@/art/icons/inputGlyphs';
import { useEnv, useStore, type ImageScale } from '../context';
import { cx } from '../format';
import { UI_KEYS } from './focus';

export interface IconProps {
  /** 그림 id(icon/…, ui/…) */
  id: string;
  /** --px의 배수 또는 'slot' */
  scale?: ImageScale;
  /** 읽어 줄 이름. 없으면 장식으로 본다 */
  label?: string;
  class?: string;
  dim?: boolean;
}
export function Icon({ id, scale = 1, label, class: cls, dim }: IconProps) {
  const img = useEnv().image(id, scale);
  return <img class={cx('ts-icon', dim && 'ts-dim', cls)} src={img.src} width={img.w} height={img.h} alt={label ?? ''} aria-hidden={label ? undefined : 'true'} draggable={false} />;
}
export interface ItemIconProps { item: ItemInstance; scale?: ImageScale; class?: string; dim?: boolean; label?: string }
export function ItemIcon({ item, scale = 'slot', class: cls, dim, label }: ItemIconProps) {
  const img = useEnv().itemImage(item, scale);
  return <img class={cx('ts-icon', dim && 'ts-dim', cls)} src={img.src} width={img.w} height={img.h} alt={label ?? ''} aria-hidden={label ? undefined : 'true'} draggable={false} />;
}
export interface PortraitProps { look: Look; scale?: ImageScale; label?: string; /** 테 없이 */ bare?: boolean; class?: string; level?: number }
export function Portrait({ look, scale = 1, label, bare, class: cls, level }: PortraitProps) {
  const img = useEnv().portraitImage(look, scale);
  return (
    <span class={cx('ts-portrait', bare && 'ts-portrait-bare', cls)}>
      <img class="ts-icon" src={img.src} width={img.w} height={img.h} alt={label ?? ''} aria-hidden={label ? undefined : 'true'} draggable={false} />
      {level !== undefined && <span class="ts-portrait-lv">{level}</span>}
    </span>
  );
}
export function SchoolPip({ school, scale = 1, label }: { school: School; scale?: ImageScale; label?: string }) {
  return <Icon id={`icon/schoolpip/${school}`} scale={scale} label={label} />;
}

/* ── 별 ── */

export interface StarsProps { value: number; max?: number; /** 있으면 눌러서 매긴다 */ onChange?: (value: number) => void; label?: string; scale?: ImageScale }
export function Stars({ value, max = 5, onChange, label = '별점', scale = 1 }: StarsProps) {
  const art = (i: number): string => (value >= i + 1 ? 'ui/star/full' : value >= i + 0.5 ? 'ui/star/half' : 'ui/star/empty');
  if (!onChange) return <span class="ts-stars" role="img" aria-label={`${label} ${value} / ${max}`}>{Array.from({ length: max }, (_, i) => <Icon key={i} id={art(i)} scale={scale} />)}</span>;
  return (
    <span class="ts-stars" role="radiogroup" aria-label={label}>
      {Array.from({ length: max }, (_, i) => (
        <button key={i} type="button" role="radio" class="ts-star" aria-checked={Math.round(value) === i + 1} aria-label={`${i + 1}점`} onClick={() => onChange(i + 1)}><Icon id={art(i)} scale={scale} /></button>
      ))}
    </span>
  );
}

/* ── 조작 그림 ── */

const GLYPHS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'Tab', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'Enter', 'NumpadEnter', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown', 'CapsLock', 'Minus', 'Equal', 'BracketLeft', 'BracketRight', 'Semicolon', 'Quote', 'Comma', 'Period', 'Slash', 'Backslash', 'Backquote', 'NumpadAdd', 'NumpadSubtract', 'NumpadDivide', 'NumpadDecimal']);
const hasGlyph = (code: string): boolean => GLYPHS.has(code) || /^(Key[A-Z]|Digit\d|Numpad\d|F([1-9]|1[0-2])|Mouse[0-4])$/.test(code);

/** 패드에서 이 행동을 하는 단추의 그림 */
export function padGlyph(action: ActionId): string | null {
  if (action === 'up' || action === 'down' || action === 'left' || action === 'right') return 'icon/input/pad_LS';
  if (action === 'uiUp' || action === 'uiDown' || action === 'uiLeft' || action === 'uiRight') return 'icon/input/pad_dpad';
  if (action === 'card1' || action === 'card2' || action === 'card3') return 'icon/input/pad_A';
  for (const captured of action.startsWith('ui') ? [true, false] : [false, true]) for (let i = 0; i < PAD_GLYPHS.length; i++) if (padAction(i, captured) === action) return PAD_GLYPHS[i];
  return null;
}

export interface KeyHintProps {
  action?: ActionId;
  /** 키 코드를 직접 준다(KeyboardEvent.code 또는 Mouse0~4) */
  code?: string;
  /** 그림 옆 글 */
  label?: string;
  /** 터치일 때 보일 손짓. 없으면 터치에서는 숨는다 */
  touch?: 'tap' | 'hold' | 'drag' | 'stick';
  scale?: ImageScale;
}
/** 지금 쓰는 장치의 단추 그림 */
export function KeyHint({ action, code, label, touch, scale = 1 }: KeyHintProps) {
  const store = useStore(), device = store.device.value;
  const name = action ? actionLabel(action) : '';
  let glyph: string | null = null, text = '';
  if (device === 'touch') glyph = touch ? `icon/input/touch_${touch}` : null;
  else if (device === 'pad' && action) {
    glyph = padGlyph(action);
    // 패드에 버튼이 없는 행동(캐릭터·도감 등)은 '없음'을 띄우지 않고 숨긴다(B40)
    const pad = glyph ? '' : padLabel(action);
    if (pad && pad !== '없음') text = pad;
  } else if (device === 'kbm') {
    const key = code ?? (action ? (UI_KEYS[action] ?? keyOf(store.settings.value.keys, action)) : '');
    if (key && hasGlyph(key)) glyph = inputGlyphId(key);
    else if (key) text = keyShort(key);
  }
  if (!glyph && !text && !label) return null;
  return (
    <span class="ts-key">
      {glyph ? <Icon id={glyph} scale={scale} label={label ? undefined : name} /> : text ? <kbd class="ts-keycap">{text}</kbd> : null}
      {label && <span>{label}</span>}
    </span>
  );
}

/* ── 장식 ── */

export function Divider({ label }: { label?: string }) {
  return label ? <div class="ts-divider ts-divider-label" role="separator"><span>{label}</span></div> : <div class="ts-divider" role="separator" />;
}
export function Spinner({ label = '불러오는 중' }: { label?: string }) {
  return <span class="ts-spinner" role="status" aria-label={label} />;
}
