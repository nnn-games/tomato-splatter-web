// 픽셀 버퍼를 그릴 수 있는 면으로 바꿔 두는 캐시, 계단 빛 무늬, 글자 그림. 로비와 타이틀이 함께 쓴다.
import type { PixelBuf, Sprite } from '@/core/contracts';

export type Surface = HTMLCanvasElement | OffscreenCanvas;
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function makeSurface(w: number, h: number): Surface {
  const W = Math.max(1, Math.ceil(w)), H = Math.max(1, Math.ceil(h));
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    return c;
  }
  return new OffscreenCanvas(W, H);
}
/** read: 픽셀을 읽는 면(글자). 그래픽 카드에서 다시 읽어 오는 지연을 피하려 CPU 쪽에 둔다 */
export function ctxOf(s: Surface, read = false): Ctx2D {
  const g = s.getContext('2d', read ? { willReadFrequently: true } : undefined) as Ctx2D | null;
  if (!g) throw new Error('2D 그리기를 만들지 못했습니다');
  g.imageSmoothingEnabled = false;
  return g;
}

/* ───────────── 버퍼 → 면 ───────────── */

const plain = new WeakMap<PixelBuf, Surface>();
const mirrored = new WeakMap<PixelBuf, Surface>();
const dimmed = new WeakMap<PixelBuf, Surface>();

function fromData(buf: PixelBuf, map: (src: Uint8ClampedArray, dst: Uint8ClampedArray) => void): Surface {
  const s = makeSurface(buf.w, buf.h), g = ctxOf(s), img = g.createImageData(buf.w, buf.h);
  map(buf.data, img.data);
  g.putImageData(img, 0, 0);
  return s;
}
export function surfaceOf(buf: PixelBuf): Surface {
  let s = plain.get(buf);
  if (!s) plain.set(buf, (s = fromData(buf, (src, dst) => dst.set(src))));
  return s;
}
/** 좌우를 뒤집은 면. 프레임마다 변환을 바꾸지 않으려고 따로 둔다 */
export function mirroredOf(buf: PixelBuf): Surface {
  let s = mirrored.get(buf);
  if (!s) {
    const w = buf.w;
    s = fromData(buf, (src, dst) => {
      for (let y = 0; y < buf.h; y++) {
        const row = y * w * 4;
        for (let x = 0; x < w; x++) {
          const a = row + x * 4, b = row + (w - 1 - x) * 4;
          dst[b] = src[a]; dst[b + 1] = src[a + 1]; dst[b + 2] = src[a + 2]; dst[b + 3] = src[a + 3];
        }
      }
    });
    mirrored.set(buf, s);
  }
  return s;
}
/** 닫힌 포탈처럼 꺼진 것: 채도를 빼고 어둡게 */
export function dimmedOf(buf: PixelBuf): Surface {
  let s = dimmed.get(buf);
  if (!s)
    dimmed.set(buf, (s = fromData(buf, (src, dst) => {
      for (let i = 0; i < src.length; i += 4) {
        const l = src[i] * 0.3 + src[i + 1] * 0.55 + src[i + 2] * 0.15;
        dst[i] = (src[i] * 0.3 + l * 0.7) * 0.5; dst[i + 1] = (src[i + 1] * 0.3 + l * 0.7) * 0.5; dst[i + 2] = (src[i + 2] * 0.3 + l * 0.7) * 0.58; dst[i + 3] = src[i + 3];
      }
    })));
  return s;
}

const solid = [new WeakMap<PixelBuf, Surface>(), new WeakMap<PixelBuf, Surface>()];
/** 불투명한 몸통만 남긴 가림막(반투명 그림자·빛 번짐은 빠진다). flip이면 거울 */
export function solidMaskOf(buf: PixelBuf, flip: boolean): Surface {
  const map = solid[flip ? 1 : 0];
  let s = map.get(buf);
  if (!s) {
    const w = buf.w;
    map.set(buf, (s = fromData(buf, (src, dst) => {
      for (let y = 0; y < buf.h; y++)
        for (let x = 0; x < w; x++) {
          const a = (y * w + x) * 4, b = (y * w + (flip ? w - 1 - x : x)) * 4;
          dst[b] = dst[b + 1] = dst[b + 2] = 255;
          dst[b + 3] = src[a + 3] >= 200 ? 255 : 0;
        }
    })));
  }
  return s;
}
const xrays = new Map<string, WeakMap<PixelBuf, Surface>>();
/** 투시 그림의 속(어두운 단색)과 기본 테두리(크림) */
export const XRAY_FILL = '#2a2034', XRAY_EDGE = '#fff4dc';
/**
 * 가려진 사람의 투시 그림: 그 사람 그림의 알파 모양 그대로 어두운 단색으로 채우고, 모양 가장자리 1픽셀을 밝은 edge 색으로 긋는다.
 * 반투명·유리판처럼 보이지 않게 둘 다 불투명이다. 둘레 1픽셀만큼 큰 면이다(원래 그림은 (1, 1)에서 시작하고 둘레는 비어 있다).
 */
export function xrayOf(buf: PixelBuf, flip: boolean, edge: string = XRAY_EDGE): Surface {
  const key = `${flip ? 1 : 0}|${edge}`;
  let map = xrays.get(key);
  if (!map) xrays.set(key, (map = new WeakMap()));
  let s = map.get(buf);
  if (s) return s;
  const w = buf.w, h = buf.h, W = w + 2, H = h + 2;
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && buf.data[(y * w + (flip ? w - 1 - x : x)) * 4 + 3] >= 128;
  const [er, eg, eb] = hexRgb(edge), [fr, fg, fb] = hexRgb(XRAY_FILL);
  s = makeSurface(W, H);
  const g = ctxOf(s), img = g.createImageData(W, H), d = img.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1), i = ((y + 1) * W + x + 1) * 4;
      d[i] = rim ? er : fr; d[i + 1] = rim ? eg : fg; d[i + 2] = rim ? eb : fb; d[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  map.set(buf, s);
  return s;
}

/** 스프라이트 한 프레임을 발밑 기준점 (x, y)에 정수 픽셀로 놓는다. flip이면 기준점도 거울로 옮긴다 */
export function blitFrame(g: Ctx2D, s: Sprite, f: PixelBuf, x: number, y: number, flip = false): void {
  const dx = Math.round(x) - (flip ? f.w - 1 - s.ax : s.ax), dy = Math.round(y) - s.ay;
  g.drawImage(flip ? mirroredOf(f) : surfaceOf(f), dx, dy);
}

/* ───────────── 계단 빛 ───────────── */

const glows = new Map<number, Surface>();
/** 흰 빛 원(지름 2r). 네 단으로 끊어 픽셀 그림과 어울리게 한다. 색은 그릴 때 겹쳐 입힌다 */
export function glowOf(radius: number): Surface {
  const r = Math.max(2, Math.round(radius));
  let s = glows.get(r);
  if (s) return s;
  const d = r * 2;
  s = makeSurface(d, d);
  const g = ctxOf(s), img = g.createImageData(d, d);
  for (let y = 0; y < d; y++)
    for (let x = 0; x < d; x++) {
      const q = Math.hypot(x + 0.5 - r, (y + 0.5 - r) * 1.15) / r;
      if (q >= 1) continue;
      const k = q < 0.25 ? 1 : q < 0.5 ? 0.62 : q < 0.75 ? 0.34 : 0.14, i = (y * d + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(k * 255);
    }
  g.putImageData(img, 0, 0);
  glows.set(r, s);
  return s;
}
const tinted = new Map<string, Surface>();
/** 색을 입힌 계단 빛. 반지름은 4픽셀 단위로 묶어 캐시를 작게 둔다 */
export function tintedGlow(radius: number, color: string): Surface {
  const r = Math.max(4, Math.round(radius / 4) * 4), key = `${r}|${color}`;
  let s = tinted.get(key);
  if (s) return s;
  const base = glowOf(r);
  s = makeSurface(base.width, base.height);
  const g = ctxOf(s);
  g.drawImage(base, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, s.width, s.height);
  tinted.set(key, s);
  return s;
}

/* ───────────── 글자 ───────────── */

export interface TextStyle { font: string; color: string; /** 1픽셀 테두리 색. 없으면 그리지 않는다 */ edge?: string }
interface TextEntry { s: Surface; w: number; h: number }
const texts = new Map<string, TextEntry>();
const TEXT_LIMIT = 320;
let measureCtx: Ctx2D | null = null;

const fontsReady = (font: string): boolean => {
  if (typeof document === 'undefined' || !document.fonts) return true;
  try {
    if (document.fonts.check(font)) return true;
    void document.fonts.load(font);
  } catch {
    return true;
  }
  return false;
};
export function measureText(text: string, font: string): number {
  measureCtx ??= ctxOf(makeSurface(4, 4));
  measureCtx.font = font;
  return Math.ceil(measureCtx.measureText(text).width);
}
/** 픽셀 글꼴을 반투명 없이 찍은 글자 그림. 글꼴이 아직 안 왔으면 캐시하지 않는다 */
export function textOf(text: string, st: TextStyle): TextEntry {
  const key = `${st.font}|${st.color}|${st.edge ?? ''}|${text}`;
  const hit = texts.get(key);
  if (hit) {
    texts.delete(key);
    texts.set(key, hit);
    return hit;
  }
  const size = Number(/(\d+)px/.exec(st.font)?.[1] ?? 10), pad = st.edge ? 1 : 0;
  const w = measureText(text, st.font) + pad * 2 + 1, h = size + 3 + pad * 2;
  const s = makeSurface(w, h), g = ctxOf(s, true);
  g.font = st.font;
  g.textBaseline = 'top';
  g.fillStyle = st.color;
  g.fillText(text, pad, pad + 1);
  // 글꼴의 흐린 가장자리를 끊어 점으로 만든다
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] >= 110 ? 255 : 0;
  if (st.edge) {
    const [er, eg, eb] = hexRgb(st.edge), solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] ? 1 : 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        const near = (x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w]);
        if (near) { d[i * 4] = er; d[i * 4 + 1] = eg; d[i * 4 + 2] = eb; d[i * 4 + 3] = 255; }
      }
  }
  g.putImageData(img, 0, 0);
  const out = { s, w, h };
  if (fontsReady(st.font)) {
    if (texts.size >= TEXT_LIMIT) texts.delete(texts.keys().next().value as string);
    texts.set(key, out);
  }
  return out;
}
export function hexRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/* ───────────── 점으로 찍은 도형 ───────────── */

const shapes = new Map<string, Surface>();
function pixelShape(key: string, w: number, h: number, inside: (x: number, y: number) => string | null): Surface {
  let s = shapes.get(key);
  if (s) return s;
  s = makeSurface(w, h);
  const g = ctxOf(s), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = inside(x, y);
      if (!c) continue;
      const [r, gg, b] = hexRgb(c), i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  shapes.set(key, s);
  return s;
}
/** 꽉 찬 타원(그림자). 크기는 지름 2rx × 2ry */
export const ellipseOf = (rx: number, ry: number, color: string): Surface =>
  pixelShape(`e|${rx}|${ry}|${color}`, rx * 2, ry * 2, (x, y) => (((x + 0.5 - rx) / rx) ** 2 + ((y + 0.5 - ry) / ry) ** 2 <= 1 ? color : null));
/** 두께 1~2픽셀 타원 테두리(맡긴 허수아비 표시) */
export const ringOf = (rx: number, ry: number, color: string, inner: string): Surface =>
  pixelShape(`r|${rx}|${ry}|${color}|${inner}`, rx * 2, ry * 2, (x, y) => {
    const q = ((x + 0.5 - rx) / rx) ** 2 + ((y + 0.5 - ry) / ry) ** 2;
    return q > 1 ? null : q > 0.8 ? color : q > 0.62 ? inner : null;
  });
/** 아래를 가리키는 화살 표식(9×8): 금색 몸에 짙은 테두리 */
export const chevronOf = (): Surface =>
  pixelShape('chevron', 11, 9, (x, y) => {
    const cx = 5, half = 5 - y * 0.62, edge = Math.abs(x - cx) <= half + 1 && y <= 8, body = Math.abs(x - cx) <= half - 0.4 && y >= 1 && y <= 6;
    if (body) return y <= 2 ? '#fff2b0' : y <= 4 ? '#ffd166' : '#e09a2c';
    return edge ? '#2a1a26' : null;
  });
