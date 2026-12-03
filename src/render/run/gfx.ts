// 그리기 공용 도구: 픽셀 버퍼 → 캔버스 캐시(뒤집기·실루엣), 그림자·빛 원판, 색 변환, 스프라이트 프레임 고르기.
import type { PixelBuf, Sprite } from '@/core/contracts';

export type Ctx = CanvasRenderingContext2D;
export type Surface = HTMLCanvasElement;

export function makeCanvas(w: number, h: number): Surface {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}
/** read: 픽셀을 읽어 고치는 캔버스. 그래픽 카드에서 다시 읽어 오는 지연(수십 ms)을 피하려 CPU 쪽에 둔다 */
export function ctx2d(c: Surface, read = false): Ctx {
  const g = c.getContext('2d', read ? { willReadFrequently: true } : undefined);
  if (!g) throw new Error('캔버스를 그릴 수 없습니다');
  g.imageSmoothingEnabled = false;
  return g;
}

/** 0xRRGGBBAA → CSS 색 */
export function cssOf(c: number, alpha?: number): string {
  const r = (c >>> 24) & 255;
  const g = (c >>> 16) & 255;
  const b = (c >>> 8) & 255;
  const a = alpha ?? (c & 255) / 255;
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}
/** '#rrggbb' → [r, g, b] */
export function rgbOf(hex: string): [number, number, number] {
  const h = hex.startsWith('#') ? hex.slice(1) : hex;
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex: string, a: number): string {
  const [r, g, b] = rgbOf(hex);
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}
/** 0~1 밝기(대략) */
export function lumOf(hex: string): number {
  const [r, g, b] = rgbOf(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/** 반복이면 지난 시간으로, 아니면 끝에서 멈춘다 */
export function frameIndex(s: Sprite, seconds: number): number {
  const n = s.frames.length;
  const i = Math.floor(Math.max(0, seconds) * s.fps);
  return s.loop ? i % n : Math.min(i, n - 1);
}
/** 진행률(0~1)의 프레임 번호 */
export const progressIndex = (s: Sprite, p: number): number => Math.min(s.frames.length - 1, Math.max(0, Math.floor(p * s.frames.length)));

/** 픽셀 버퍼를 캔버스로 바꿔 둔다. 그림이 버려지면(WeakMap) 함께 사라진다. */
export class Gfx {
  private readonly plain = new WeakMap<PixelBuf, Surface>();
  private readonly mirror = new WeakMap<PixelBuf, Surface>();
  private readonly ghosts = new WeakMap<PixelBuf, Map<string, Surface>>();
  private readonly shadows = new Map<number, Surface>();
  private readonly glows = new Map<string, Surface>();
  private readonly discs = new Map<string, Surface>();
  /** 이번 프레임에 새로 만든 캔버스 수(계측) */
  made = 0;

  canvas(buf: PixelBuf, flip = false): Surface {
    const map = flip ? this.mirror : this.plain;
    let c = map.get(buf);
    if (c) return c;
    c = makeCanvas(buf.w, buf.h);
    if (buf.w > 0 && buf.h > 0) {
      const g = ctx2d(c);
      if (flip) {
        g.setTransform(-1, 0, 0, 1, buf.w, 0);
        g.drawImage(this.canvas(buf, false), 0, 0);
        g.setTransform(1, 0, 0, 1, 0, 0);
      } else g.putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.w, buf.h), 0, 0);
    }
    map.set(buf, c);
    this.made++;
    return c;
  }
  /** 같은 모양의 한 색 그림(번쩍임·잔상·정예 테두리) */
  silhouette(buf: PixelBuf, color: string, flip = false): Surface {
    let m = this.ghosts.get(buf);
    if (!m) this.ghosts.set(buf, (m = new Map()));
    const key = flip ? `${color}|f` : color;
    let c = m.get(key);
    if (c) return c;
    c = makeCanvas(buf.w, buf.h);
    const g = ctx2d(c);
    g.drawImage(this.canvas(buf, flip), 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, buf.w, buf.h);
    m.set(key, c);
    this.made++;
    return c;
  }
  /** 둘레 1픽셀 바깥 윤곽(color)을 두른 그림. 크기는 (w+2, h+2)이고 원래 그림은 (1, 1)에서 시작한다 */
  rimmed(buf: PixelBuf, color: string): Surface {
    let m = this.ghosts.get(buf);
    if (!m) this.ghosts.set(buf, (m = new Map()));
    const key = `#rim|${color}`;
    let c = m.get(key);
    if (c) return c;
    c = makeCanvas(buf.w + 2, buf.h + 2);
    if (buf.w > 0 && buf.h > 0) {
      const g = ctx2d(c);
      const sil = this.silhouette(buf, color);
      for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]] as const) g.drawImage(sil, dx, dy);
      g.drawImage(this.canvas(buf), 1, 1);
    }
    m.set(key, c);
    this.made++;
    return c;
  }
  /** 불투명한 몸통만 남긴 흰 가림막(알파 128 이상만). 반투명 빛 번짐·그림자는 빠진다 */
  solid(buf: PixelBuf, flip = false): Surface {
    let m = this.ghosts.get(buf);
    if (!m) this.ghosts.set(buf, (m = new Map()));
    const key = flip ? '#solid|f' : '#solid';
    let c = m.get(key);
    if (c) return c;
    c = makeCanvas(buf.w, buf.h);
    if (buf.w > 0 && buf.h > 0) {
      const img = new ImageData(buf.w, buf.h);
      const d = img.data;
      for (let y = 0; y < buf.h; y++)
        for (let x = 0; x < buf.w; x++) {
          if (buf.data[(y * buf.w + x) * 4 + 3] < 128) continue;
          const o = (y * buf.w + (flip ? buf.w - 1 - x : x)) * 4;
          d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 255;
        }
      ctx2d(c).putImageData(img, 0, 0);
    }
    m.set(key, c);
    this.made++;
    return c;
  }
  /**
   * 가려진 사람의 투시 그림: 그 그림의 알파 모양 그대로, 가장자리 1픽셀은 edge 색(불투명), 속은 fill 색(fillA 불투명도)으로 칠한다.
   * fill이 null이면 속은 그 그림 자신의 색을 fillA로 옅게 둔다(누구인지 색으로 알아본다). 크기와 기준점은 원래 프레임과 같다(가장자리는 모양 안쪽 1픽셀).
   */
  xray(buf: PixelBuf, flip: boolean, edge: string, fill: string | null, fillA: number): Surface {
    let m = this.ghosts.get(buf);
    if (!m) this.ghosts.set(buf, (m = new Map()));
    const key = `#xray|${edge}|${fill}|${fillA}|${flip ? 'f' : ''}`;
    let c = m.get(key);
    if (c) return c;
    c = makeCanvas(buf.w, buf.h);
    const w = buf.w;
    const h = buf.h;
    if (w > 0 && h > 0) {
      const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && buf.data[(y * w + x) * 4 + 3] >= 128;
      const [er, eg, eb] = rgbOf(edge);
      const [fr, fg, fb] = fill ? rgbOf(fill) : [0, 0, 0];
      const fa = Math.round(Math.max(0, Math.min(1, fillA)) * 255);
      const img = new ImageData(w, h);
      const d = img.data;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (!inside(x, y)) continue;
          const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
          const o = (y * w + (flip ? w - 1 - x : x)) * 4;
          const i = (y * w + x) * 4;
          d[o] = rim ? er : fill ? fr : buf.data[i];
          d[o + 1] = rim ? eg : fill ? fg : buf.data[i + 1];
          d[o + 2] = rim ? eb : fill ? fb : buf.data[i + 2];
          d[o + 3] = rim ? 255 : fa;
        }
      ctx2d(c).putImageData(img, 0, 0);
    }
    m.set(key, c);
    this.made++;
    return c;
  }
  /** 바닥 그림자 타원(반폭 rx px). 3/4 시점이라 세로는 0.45배 */
  shadow(rx: number): Surface {
    const r = Math.max(2, Math.min(64, Math.round(rx)));
    let c = this.shadows.get(r);
    if (c) return c;
    const ry = Math.max(1, Math.round(r * 0.45));
    c = makeCanvas(r * 2 + 1, ry * 2 + 1);
    const g = ctx2d(c);
    const img = g.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const dx = (x - r) / (r + 0.5);
        const dy = (y - ry) / (ry + 0.5);
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const o = (y * c.width + x) * 4;
        img.data[o] = 18;
        img.data[o + 1] = 8;
        img.data[o + 2] = 20;
        img.data[o + 3] = d < 0.55 ? 110 : 70;
      }
    g.putImageData(img, 0, 0);
    this.shadows.set(r, c);
    return c;
  }
  /** 가운데가 밝고 가장자리가 사라지는 빛 원판(64px). 가산 합성·어둠 걷기에 쓴다 */
  glow(color: string): Surface {
    let c = this.glows.get(color);
    if (c) return c;
    c = makeCanvas(64, 64);
    const g = ctx2d(c);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    const [r, gg, b] = rgbOf(color);
    grad.addColorStop(0, `rgba(${r},${gg},${b},1)`);
    grad.addColorStop(0.35, `rgba(${r},${gg},${b},0.55)`);
    grad.addColorStop(0.7, `rgba(${r},${gg},${b},0.16)`);
    grad.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    this.glows.set(color, c);
    return c;
  }
  /** 픽셀 경계가 또렷한 채운 타원(반폭 r, 세로 비율 sy) */
  disc(r: number, color: string, sy = 0.5, ring = 0): Surface {
    const R = Math.max(1, Math.min(160, Math.round(r)));
    const key = `${R}|${color}|${sy}|${ring}`;
    let c = this.discs.get(key);
    if (c) return c;
    const ry = Math.max(1, Math.round(R * sy));
    c = makeCanvas(R * 2 + 1, ry * 2 + 1);
    const g = ctx2d(c);
    const img = g.createImageData(c.width, c.height);
    const [cr, cg, cb] = rgbOf(color);
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++) {
        const dx = (x - R) / (R + 0.5);
        const dy = (y - ry) / (ry + 0.5);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d > 1 || (ring > 0 && d < 1 - ring / R)) continue;
        const o = (y * c.width + x) * 4;
        img.data[o] = cr;
        img.data[o + 1] = cg;
        img.data[o + 2] = cb;
        img.data[o + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    if (this.discs.size > 400) this.discs.clear();
    this.discs.set(key, c);
    return c;
  }
}

/** 스프라이트 프레임을 발 기준점에 맞춰 그린다. flip이면 기준점도 뒤집는다. */
export function drawFrame(g: Ctx, gfx: Gfx, s: Sprite, i: number, x: number, y: number, flip = false): void {
  const f = s.frames[i];
  if (!f || f.w === 0) return;
  const ax = flip ? f.w - 1 - s.ax : s.ax;
  g.drawImage(gfx.canvas(f, flip), x - ax, y - s.ay);
}
/** 비율을 곱해 그린다(찌그러짐·부풀기). 발 기준점이 고정된다 */
export function drawScaled(g: Ctx, src: CanvasImageSource, w: number, h: number, ax: number, ay: number, x: number, y: number, sx: number, sy: number): void {
  if (sx === 1 && sy === 1) {
    g.drawImage(src, x - ax, y - ay);
    return;
  }
  const dw = Math.max(1, Math.round(w * sx));
  const dh = Math.max(1, Math.round(h * sy));
  g.drawImage(src, Math.round(x - ax * sx), Math.round(y - ay * sy), dw, dh);
}
