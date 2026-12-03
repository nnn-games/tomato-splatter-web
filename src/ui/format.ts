// 화면 글자 만들기: 수·비율·시간, 자리 채우기, 조사, 비교 값.
import type { StatDelta } from '@/app/contract';
import type { Quality, School, StatId } from '@/core/contracts';
import { LOWER_IS_BETTER, STAT_TEXT } from '@/data/statText';

const trim = (v: number, digits: number): string => String(Number(v.toFixed(digits)));

/** 1234567 → 1,234,567 */
export function fmtInt(v: number): string {
  const n = Math.round(v);
  return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

const UNITS: readonly (readonly [number, string])[] = [[1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
/** 좁은 자리용. 만 아래는 그대로, 위는 유효 숫자 셋 안팎 */
export function fmtShort(v: number): string {
  const a = Math.abs(v);
  if (a < 9999.5) return fmtInt(v);
  // 9999.9만은 1억으로 올린다
  for (const [size, unit] of UNITS) {
    const n = a / size;
    if (n < 0.99995) continue;
    return (v < 0 ? '-' : '') + (n >= 100 ? fmtInt(n) : trim(n, n >= 10 ? 1 : 2)) + unit;
  }
  return fmtInt(v);
}
/** 피해·생명력처럼 작은 값은 소수 한 자리까지 */
export const fmtNum = (v: number): string => (Math.abs(v) < 100 ? trim(v, 1) : fmtShort(v));
/** 0.125 → 12.5% */
export const fmtPct = (v: number, digits = 1): string => `${trim(v * 100, digits)}%`;
const signed = (text: string, v: number): string => (v > 0 && !/^0%?$/.test(text) ? `+${text}` : text);
export const fmtSigned = (v: number): string => signed(fmtNum(v), v);
export const fmtSignedPct = (v: number, digits = 1): string => signed(fmtPct(v, digits), v);

const two = (n: number): string => String(n).padStart(2, '0');
/** 185 → 3:05 · 3725 → 1:02:05 */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
/** 3900 → 1시간 5분. 큰 단위 둘까지 */
export function fmtSpan(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const parts: [number, string][] = [[Math.floor(s / 86400), '일'], [Math.floor((s % 86400) / 3600), '시간'], [Math.floor((s % 3600) / 60), '분'], [s % 60, '초']];
  const first = parts.findIndex(([n]) => n > 0);
  if (first < 0) return '0초';
  return parts.slice(first, first + 2).filter(([n]) => n > 0).map(([n, u]) => n + u).join(' ');
}
/** 재사용 남은 시간. 10초 아래는 소수 한 자리 */
export const fmtCooldown = (sec: number): string => (sec <= 0 ? '' : sec < 9.95 ? sec.toFixed(1) : String(Math.ceil(sec)));
/** 기록 시각(밀리초) */
export function fmtDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/* ── 문구 ── */

/** 영일이삼사오육칠팔구의 받침 번호 */
const DIGIT_FINAL = [21, 8, 0, 16, 0, 0, 1, 8, 8, 0];
const TRAILING = new RegExp('[\\s"\'\\u201c\\u201d\\u2018\\u2019\\u300d\\u300f)\\]>.,!?\\u00b7]+$');
/** 받침 번호(0 없음, 8 ㄹ). 글자를 모르면 null */
function finalOf(text: string): number | null {
  const t = text.replace(TRAILING, '');
  if (t === '') return null;
  const c = t.charCodeAt(t.length - 1);
  if (c >= 0xac00 && c <= 0xd7a3) return (c - 0xac00) % 28;
  if (c >= 48 && c <= 57) return DIGIT_FINAL[c - 48];
  const ch = t[t.length - 1].toLowerCase();
  if (ch === 'l' || ch === 'r') return 8;
  if (ch === 'm' || ch === 'n') return 16;
  return ch === '%' || /[a-z]/.test(ch) ? 0 : null;
}
const PAIRS: readonly (readonly [marker: string, closed: string, open: string])[] = [
  ['을(를)', '을', '를'], ['를(을)', '을', '를'], ['은(는)', '은', '는'], ['는(은)', '은', '는'], ['이(가)', '이', '가'], ['가(이)', '이', '가'],
  ['과(와)', '과', '와'], ['와(과)', '과', '와'], ['(으)로', '으로', '로'], ['(이)', '이', ''],
];
/** '검을(를)' → '검을', '전장(으)로' → '전장으로'. 앞 글자를 모르면 표기를 그대로 둔다 */
export function josa(text: string): string {
  let out = text;
  for (const [marker, closed, open] of PAIRS) {
    for (let i = out.indexOf(marker); i >= 0; i = out.indexOf(marker, i + 1)) {
      const f = finalOf(out.slice(0, i));
      if (f === null) continue;
      const pick = f === 0 || (marker === '(으)로' && f === 8) ? open : closed;
      out = out.slice(0, i) + pick + out.slice(i + marker.length);
    }
  }
  return out;
}
/** {이름} 자리를 채우고 조사를 고른다. 없는 이름은 그대로 남겨 눈에 띄게 한다 */
export const fill = (template: string, vars: Readonly<Record<string, string | number>> = {}): string =>
  josa(template.replace(/\{(\w+)\}/g, (all, name: string) => {
    const v = vars[name];
    return v === undefined ? all : typeof v === 'number' ? fmtNum(v) : v;
  }));

/* ── 비교 ── */

export type Tone = 'good' | 'bad' | 'same';
export interface DeltaText { label: string; before: string; after: string; change: string; tone: Tone }
export function deltaText(d: StatDelta): DeltaText {
  const f = d.fmt === 'pct' ? (v: number): string => fmtPct(v) : fmtNum, diff = d.after - d.before;
  const lower = LOWER_IS_BETTER.includes(d.stat as StatId);
  const change = d.fmt === 'pct' ? fmtSignedPct(diff) : fmtSigned(diff);
  const same = /^-?0%?$/.test(change);
  return { label: d.label, before: f(d.before), after: f(d.after), change: same ? '=' : change, tone: same ? 'same' : diff > 0 !== lower ? 'good' : 'bad' };
}
/** 능력치 한 칸의 표시값. flat은 fmt를, inc·more는 언제나 %를 쓴다 */
export function statValue(stat: StatId, kind: 'flat' | 'inc' | 'more', v: number): string {
  const fmt = kind === 'flat' ? STAT_TEXT[stat].fmt : 'pct';
  if (fmt === 'pct') return fmtSignedPct(v);
  return fmt === 'sec' ? `${fmtSigned(v)}초` : fmtSigned(v);
}

/* ── 색과 클래스 ── */

export const qualityVar = (q: Quality): string => `var(--q-${q})`;
export const schoolVar = (s: School): string => `var(--s-${s})`;
/** 조건 있는 클래스 이름을 잇는다 */
export const cx = (...names: (string | false | null | undefined)[]): string => names.filter(Boolean).join(' ');
