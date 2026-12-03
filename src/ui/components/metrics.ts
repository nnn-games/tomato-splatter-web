// 화면 크기에서 픽셀 배율과 글꼴 크기를 정한다. 그림과 글꼴 점이 물리 픽셀의 정수배가 되게 한다(DOM 없음).
import { clamp } from '@/core/util';

export type FontId = 'Galmuri7' | 'Galmuri9' | 'Galmuri11' | 'Galmuri14';
/** 글꼴마다 점 하나가 1픽셀이 되는 크기 */
export const FONT_EM: Readonly<Record<FontId, number>> = { Galmuri7: 8, Galmuri9: 10, Galmuri11: 12, Galmuri14: 15 };
/** num은 개수·재사용 같은 숫자(Galmuri7은 한글이 뭉개져 글에는 쓰지 않는다), input은 글 적는 칸 */
export const TEXT_ROLES = ['num', 'sm', 'md', 'lg', 'xl', 'title', 'input'] as const;
export type TextRole = (typeof TEXT_ROLES)[number];
export interface TextSize { font: FontId; /** CSS 픽셀 */ size: number; line: number }
export interface Metrics {
  w: number; h: number; dpr: number; uiScale: number;
  /** 그림 1점 = 물리 픽셀 몇 개 */
  k: number;
  /** 그림 1점 = CSS 픽셀 몇 개(--px) */
  px: number;
  /** 아이템 칸의 배율. 손가락으로 누를 크기를 지킨다 */
  slotK: number; slotPx: number;
  text: Readonly<Record<TextRole, TextSize>>;
  form: 'phone' | 'tablet' | 'desktop';
  portrait: boolean;
}

/** 누를 수 있는 것의 최소 크기(CSS 픽셀) */
export const MIN_TOUCH = 40;
/** 글자 최소 크기(CSS 픽셀) */
export const MIN_TEXT = 11;
export const UI_SCALE = { min: 0.8, max: 1.5 } as const;

const ROLE: Readonly<Record<TextRole, { mul: number; fonts: readonly FontId[] }>> = {
  num: { mul: 0.8, fonts: ['Galmuri7', 'Galmuri9', 'Galmuri11'] },
  sm: { mul: 0.82, fonts: ['Galmuri9', 'Galmuri11', 'Galmuri14'] },
  md: { mul: 1, fonts: ['Galmuri9', 'Galmuri11', 'Galmuri14'] },
  lg: { mul: 1.25, fonts: ['Galmuri11', 'Galmuri14', 'Galmuri9'] },
  xl: { mul: 1.6, fonts: ['Galmuri11', 'Galmuri14'] },
  title: { mul: 2.4, fonts: ['Galmuri11', 'Galmuri14'] },
  input: { mul: 1, fonts: ['Galmuri9', 'Galmuri11', 'Galmuri14'] },
};
const lineOf = (size: number, dpr: number): number => Math.round(size * 1.42 * dpr) / dpr;

/** 원하는 크기에 가장 가까운, 점이 깨지지 않는 글꼴과 크기 */
export function pickText(target: number, dpr: number, k: number, fonts: readonly FontId[], min = MIN_TEXT): TextSize {
  let best: TextSize | null = null, bestScore = Infinity;
  for (const font of fonts) {
    const em = FONT_EM[font];
    const from = Math.max(1, Math.ceil((min * dpr) / em - 0.01)), to = Math.max(from, Math.ceil((target * 2 * dpr) / em));
    for (let n = from; n <= to; n++) {
      const size = (em * n) / dpr;
      // 그림과 점 크기가 다르면 조금 멀게 보고, 같은 크기면 점이 고운 글꼴을 고른다.
      const score = Math.abs(Math.log(size / target)) + (n === k ? 0 : 0.07) + n * 0.001;
      if (score < bestScore) { bestScore = score; best = { font, size, line: lineOf(size, dpr) }; }
    }
  }
  return best!;
}

export function measure(w: number, h: number, dprIn: number, uiScaleIn: number): Metrics {
  const dpr = clamp(Number.isFinite(dprIn) && dprIn > 0 ? dprIn : 1, 0.5, 4);
  const uiScale = clamp(Number.isFinite(uiScaleIn) ? uiScaleIn : 1, UI_SCALE.min, UI_SCALE.max);
  // 세로 화면은 폭에, 가로 화면은 높이에 맞춘다. 1280×720에서 2배, 1920×1080에서 3배다(가로 640점·세로 360점으로 같은 판짜임).
  // 1920×1080을 2배로 두면 HUD와 카드 글이 화면에 비해 작았다. 2배를 넘는 단계는 0.3 일찍 올린다(2.1 이상이면 3배). 2배까지는 그대로다(1024×768은 1배).
  const s = Math.min(w / 860, h / 500);
  const v = s * uiScale * dpr;
  // 고밀도 화면에서도 그림 1점이 CSS 1픽셀보다 작아지지 않게 한다.
  const k = Math.max(1, Math.ceil(dpr - 0.01), Math.floor(v + (v >= 2 ? 0.9 : 0.6)));
  const px = k / dpr;
  const slotK = Math.max(k, Math.ceil((MIN_TOUCH * dpr) / 28 - 0.01));
  // 큰 화면(s > 1.6, 1600×900 넘게)은 글을 한 단 더 키운다. 창 모드의 1920×950 안팎처럼 3배에 못 미치는 화면도 글은 커진다
  const base = Math.max(12, 12 + (s - 0.6) * 5.2 + Math.max(0, s - 1.6) * 6) * uiScale;
  const text = {} as Record<TextRole, TextSize>;
  for (const role of TEXT_ROLES) {
    const { mul, fonts } = ROLE[role];
    text[role] = pickText(Math.max(MIN_TEXT, base * mul), dpr, k, fonts, role === 'input' ? 12 : MIN_TEXT);
  }
  // 후보가 성긴 배율에서 크기 순서가 뒤집히는 것을 막는다.
  if (text.sm.size > text.md.size) text.sm = text.md;
  if (text.lg.size < text.md.size) text.lg = text.md;
  if (text.xl.size < text.lg.size) text.xl = text.lg;
  const short = Math.min(w, h);
  return { w, h, dpr, uiScale, k, px, slotK, slotPx: slotK / dpr, text, form: short < 520 || w < 640 ? 'phone' : short < 700 || w < 1000 ? 'tablet' : 'desktop', portrait: h > w };
}

/** CSS 변수로 내보낸다 */
export function metricVars(m: Metrics): Record<string, string> {
  const out: Record<string, string> = { '--px': `${m.px}px`, '--slot-px': `${m.slotPx}px`, '--dot': `${1 / m.dpr}px` };
  for (const r of TEXT_ROLES) {
    const t = m.text[r];
    out[`--ff-${r}`] = `${t.font}, Galmuri11, sans-serif`;
    out[`--fs-${r}`] = `${t.size}px`;
    out[`--lh-${r}`] = `${t.line}px`;
  }
  return out;
}
