// 캔버스 위 픽셀 글자: Galmuri 글꼴을 내부 해상도로 찍고 알파를 잘라 또렷하게 한다. 숫자는 글자표에서 이어 붙여 프레임마다 글자를 다시 그리지 않는다.
import { ctx2d, makeCanvas, type Ctx, type Surface } from './run/gfx';

export type FontSize = 's' | 'm' | 'l';
/** 글꼴 이름과 그 글꼴이 픽셀에 맞는 크기 */
const FONTS: Readonly<Record<FontSize, { family: string; px: number }>> = {
  s: { family: 'Galmuri7', px: 8 },
  m: { family: 'Galmuri9', px: 10 },
  l: { family: 'Galmuri11', px: 12 },
};
const NUMBER_CHARS = '0123456789.,+-!%만억조x';
const LABEL_CACHE = 240;

/** 피해 숫자 표기: 1만 앞은 그대로, 그 뒤는 만·억·조에 유효 숫자 셋(docs/06-enemies.md 생명력 값) */
export function formatAmount(n: number): string {
  const v = Math.abs(n);
  if (v < 10000) return String(Math.max(v > 0 ? 1 : 0, Math.round(v)));
  const [unit, base] = v >= 1e12 ? ['조', 1e12] : v >= 1e8 ? ['억', 1e8] : ['만', 1e4];
  const k = v / (base as number);
  const s = k >= 100 ? String(Math.round(k)) : k >= 10 ? k.toFixed(1) : k.toFixed(2);
  return `${s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s}${unit as string}`;
}

interface Atlas { canvas: Surface; x: Int16Array; w: Int8Array; h: number; adv: Int8Array }

export class PixelText {
  private readonly labels = new Map<string, Surface>();
  private readonly atlases = new Map<string, Atlas>();
  private fontsReady = false;
  /** 글꼴이 늦게 들어오면 캐시를 버리고 다시 찍는다 */
  constructor() {
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    if (!fonts) {
      this.fontsReady = true;
      return;
    }
    const loads = (Object.keys(FONTS) as FontSize[]).map((k) => fonts.load(`${FONTS[k].px}px ${FONTS[k].family}`, '0가'));
    void Promise.all(loads)
      .catch(() => undefined)
      .then(() => {
        this.fontsReady = true;
        this.labels.clear();
        this.atlases.clear();
      });
  }
  get ready(): boolean {
    return this.fontsReady;
  }

  /** 테두리를 두른 글자 한 줄(캐시). 기준점은 왼쪽 위 */
  label(text: string, size: FontSize, color: string, outline = '#1a0d14'): Surface {
    const key = `${size}|${color}|${outline}|${text}`;
    const hit = this.labels.get(key);
    if (hit) {
      // 최근 쓴 것을 뒤로 보낸다
      this.labels.delete(key);
      this.labels.set(key, hit);
      return hit;
    }
    const c = renderLine(text, size, color, outline);
    this.labels.set(key, c);
    if (this.labels.size > LABEL_CACHE) this.labels.delete(this.labels.keys().next().value as string);
    return c;
  }

  private atlas(size: FontSize, color: string, outline: string): Atlas {
    const key = `${size}|${color}|${outline}`;
    let a = this.atlases.get(key);
    if (a) return a;
    const f = FONTS[size];
    const probe = ctx2d(makeCanvas(4, 4));
    probe.font = `${f.px}px ${f.family}`;
    const w = new Int8Array(NUMBER_CHARS.length);
    const adv = new Int8Array(NUMBER_CHARS.length);
    const x = new Int16Array(NUMBER_CHARS.length);
    let total = 0;
    for (let i = 0; i < NUMBER_CHARS.length; i++) {
      const m = Math.ceil(probe.measureText(NUMBER_CHARS[i]).width);
      adv[i] = m;
      w[i] = m + 2;
      x[i] = total;
      total += m + 3;
    }
    const h = f.px + 3;
    const canvas = makeCanvas(total, h);
    const g = ctx2d(canvas, true);
    for (let i = 0; i < NUMBER_CHARS.length; i++) stamp(g, NUMBER_CHARS[i], x[i] + 1, 1, f, color, outline);
    crisp(g, canvas.width, canvas.height);
    a = { canvas, x, w, h, adv };
    this.atlases.set(key, a);
    return a;
  }
  /** 글자표로 숫자 줄의 폭(px) */
  measure(text: string, size: FontSize): number {
    const a = this.atlas(size, '#ffffff', '#000000');
    let n = 0;
    for (let i = 0; i < text.length; i++) {
      const k = NUMBER_CHARS.indexOf(text[i]);
      n += k < 0 ? 4 : a.adv[k];
    }
    return n + 2;
  }
  /** 숫자 줄을 가운데 x, 위 y에 그린다. scale은 정수 배율(치명 숫자) */
  number(g: Ctx, text: string, cx: number, y: number, size: FontSize, color: string, outline: string, scale = 1): void {
    const a = this.atlas(size, color, outline);
    let wsum = 0;
    for (let i = 0; i < text.length; i++) {
      const k = NUMBER_CHARS.indexOf(text[i]);
      wsum += k < 0 ? 4 : a.adv[k];
    }
    let x = Math.round(cx - ((wsum + 2) * scale) / 2);
    for (let i = 0; i < text.length; i++) {
      const k = NUMBER_CHARS.indexOf(text[i]);
      if (k < 0) {
        x += 4 * scale;
        continue;
      }
      g.drawImage(a.canvas, a.x[k], 0, a.w[k], a.h, x, y, a.w[k] * scale, a.h * scale);
      x += a.adv[k] * scale;
    }
  }
}

function stamp(g: Ctx, text: string, x: number, y: number, f: { family: string; px: number }, color: string, outline: string): void {
  g.font = `${f.px}px ${f.family}`;
  g.textBaseline = 'top';
  g.fillStyle = outline;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) g.fillText(text, x + dx, y + dy);
  g.fillStyle = color;
  g.fillText(text, x, y);
}
/** 글꼴의 부드러운 가장자리를 잘라 픽셀처럼 만든다 */
function crisp(g: Ctx, w: number, h: number): void {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0;
  g.putImageData(img, 0, 0);
}
function renderLine(text: string, size: FontSize, color: string, outline: string): Surface {
  const f = FONTS[size];
  const probe = ctx2d(makeCanvas(4, 4));
  probe.font = `${f.px}px ${f.family}`;
  const w = Math.ceil(probe.measureText(text).width) + 3;
  const c = makeCanvas(w, f.px + 3);
  const g = ctx2d(c, true);
  stamp(g, text, 1, 1, f, color, outline);
  crisp(g, c.width, c.height);
  return c;
}
