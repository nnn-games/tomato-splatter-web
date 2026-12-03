// 막대와 장식 게이지.
import type { ComponentChildren } from 'preact';
import { clamp } from '@/core/util';
import { cx, fmtShort } from '../format';
import { Icon } from './Icon';

export type BarKind = 'life' | 'mana' | 'xp' | 'weaponxp' | 'shield' | 'stagger' | 'elite' | 'boss' | 'card' | 'harvest' | 'train';
export interface BarProps {
  kind: BarKind;
  value: number;
  max?: number;
  /** 읽어 줄 이름 */
  label: string;
  /** 막대 위의 글. true면 '값 / 최대' */
  text?: ComponentChildren | true;
  size?: 'sm' | 'md' | 'lg';
  gold?: boolean;
  /** 줄어든 만큼 뒤늦게 따라온다 */
  ghost?: boolean;
  /** 겹쳐 보일 보호막(값과 같은 단위) */
  shield?: number;
  /** 눈금 수 */
  ticks?: number;
  /** 표시선(0~1). 훈련 상한처럼 */
  mark?: number;
  /** 낮을 때 깜박인다 */
  pulse?: boolean;
  class?: string;
}
const part = (v: number, max: number): number => (max > 0 ? clamp(v / max, 0, 1) : 0);
const cut = (p: number): string => `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0)`;

export function Bar({ kind, value, max = 1, label, text, size = 'md', gold, ghost, shield = 0, ticks, mark, pulse, class: cls }: BarProps) {
  const p = part(value, max), shown = text === true ? `${fmtShort(Math.ceil(value))} / ${fmtShort(max)}` : text;
  return (
    <div class={cx('ts-bar', `ts-bar-${size}`, gold && 'ts-bar-gold', pulse && 'ts-bar-pulse', cls)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} aria-valuetext={typeof shown === 'string' ? shown : undefined}>
      <div class="ts-bar-in">
        {ghost && <div class="ts-fill ts-fill-ghost" style={{ clipPath: cut(p) }} />}
        <div class={cx('ts-fill', `ts-fill-${kind}`)} style={{ clipPath: cut(p) }} />
        {shield > 0 && <div class="ts-fill ts-fill-shield ts-fill-over" style={{ clipPath: cut(part(shield, max)) }} />}
        {ticks !== undefined && ticks > 1 && Array.from({ length: ticks - 1 }, (_, i) => <i key={i} class="ts-bar-tick" style={{ left: `${((i + 1) / ticks) * 100}%` }} />)}
        {mark !== undefined && mark > 0 && mark < 1 && <i class="ts-bar-mark" style={{ left: `${mark * 100}%` }} />}
      </div>
      {shown !== undefined && shown !== null && <span class={cx('ts-bar-text', typeof shown === 'string' && /[가-힣]/.test(shown) && 'ts-bar-words')}>{shown}</span>}
    </div>
  );
}

export interface GaugeProps { kind: 'card' | 'harvest' | 'boss'; /** 0~1 */ value: number; label: string; text?: ComponentChildren; /** 가득 찼을 때 빛난다 */ full?: boolean; /** 단계 선(0~1). 보스 국면 */ marks?: readonly number[]; ghost?: boolean; class?: string }
/** 머리 장식이 있는 게이지. 카드·수확·보스 */
export function Gauge({ kind, value, label, text, full, marks, ghost, class: cls }: GaugeProps) {
  const p = clamp(value, 0, 1);
  return (
    <div class={cx('ts-gauge', `ts-gauge-${kind}`, (full ?? (kind !== 'boss' && p >= 1)) && 'ts-gauge-full', cls)} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)}>
      <div class="ts-gauge-in">
        {ghost && <div class="ts-fill ts-fill-ghost" style={{ clipPath: cut(p) }} />}
        <div class={cx('ts-fill', `ts-fill-${kind}`)} style={{ clipPath: cut(p) }} />
        {marks?.map((m) => <i key={m} class="ts-bar-mark" style={{ left: `${m * 100}%` }} />)}
      </div>
      {text !== undefined && <span class="ts-gauge-text">{text}</span>}
    </div>
  );
}

/** 골드 표시. short면 만·억으로 줄인다 */
export function Gold({ amount, short, poor }: { amount: number; short?: boolean; poor?: boolean }) {
  return <span class={cx('ts-gold', poor && 'ts-bad')}><Icon id="ui/icon/coin" label="골드" /><span>{short ? fmtShort(amount) : Math.floor(amount).toLocaleString('en-US')}</span></span>;
}
