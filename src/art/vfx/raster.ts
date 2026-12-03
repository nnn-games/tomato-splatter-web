// 효과용 색조 버퍼: 픽셀마다 색 대신 칸 번호를 담아 같은 모양을 여러 팔레트로 빠르게 칠한다.
//
// 값 = 칸(1~7) | HALF(반투명) | 은행번호<<4. 은행 0은 주 팔레트, 1~ 은 toBuf에 함께 준 팔레트다.
import type { Sprite } from '@/core/contracts';
import { createBuf, hash2, noteRamp, type PixelBuf, type Shape } from '../core';
import { sprite, type SpriteOpts } from '../registry';
import { palRamp, type VfxRamp } from './palette';

export const LINE = 1, DEEP = 2, SHADE = 3, BASE = 4, LIGHT = 5, SHINE = 6, CORE = 7, HALF = 8;
export const bank = (n: number, tone: number): number => tone | (n << 4);
export const TAU = Math.PI * 2;
/** 3/4 탑다운에서 바닥에 누운 원의 세로 비율. 고리·문양·장판·폭발 먼지가 모두 같은 원근을 쓴다. */
export const GY = 0.6;
/** 바닥 원 위 각 a에서 반지름 방향 1단위가 화면에서 몇 픽셀인가(세로가 눌린 만큼 짧다). */
export const groundK = (a: number): number => { const c = Math.cos(a), s = Math.sin(a) * GY; return Math.sqrt(c * c + s * s); };
/** 칸 하나를 한 단 어둡게(외곽선·DEEP은 그대로). */
export const dimTone = (t: number, n = 1): number => ((t & 7) > DEEP ? (t & 0xf8) | Math.max(DEEP, (t & 7) - n) : t);
export const wrapA = (a: number): number => { const k = ((a % TAU) + TAU) % TAU; return k > Math.PI ? k - TAU : k; };
export const sat = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mixN = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Math.hypot보다 훨씬 빠른 두 인자 길이. */
export const len2 = (x: number, y: number): number => Math.sqrt(x * x + y * y);
const VALS = Float32Array.from({ length: 4096 }, (_, i) => hash2(i, 17, 5));
const cell = (x: number, y: number, s: number): number => { const k = Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca6b) ^ Math.imul(s, 0xc2b2ae35); return VALS[((k ^ (k >>> 15)) >>> 3) & 4095]; };
/** core.noise2의 빠른 판(값표). 픽셀마다 부르는 곳에 쓴다. period면 이어진다. */
export function noise2(x: number, y: number, seed = 0, period = 0): number {
  let x0 = Math.floor(x), y0 = Math.floor(y), x1 = x0 + 1, y1 = y0 + 1;
  const fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  if (period) { x0 = ((x0 % period) + period) % period; x1 = ((x1 % period) + period) % period; y0 = ((y0 % period) + period) % period; y1 = ((y1 % period) + period) % period; }
  const a = cell(x0, y0, seed), b = cell(x1, y0, seed), c = cell(x0, y1, seed), d = cell(x1, y1, seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
/** 시드 하나로 0~1 난수를 차례로 꺼낸다. */
export function seq(seed: number): () => number { let i = 0; return () => hash2(i++, seed * 7 + 3, seed); }

export type Put = 'over' | 'atop' | 'under' | 'max';

export class Tones {
  readonly d: Uint8Array;
  constructor(readonly w: number, readonly h: number) { this.d = new Uint8Array(w * h); }
  get(x: number, y: number): number { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
  set(x: number, y: number, t: number): void {
    const px = Math.floor(x), py = Math.floor(y);
    if (px >= 0 && py >= 0 && px < this.w && py < this.h) this.d[py * this.w + px] = t;
  }
  /** 비었거나 더 어두울 때만. 겹치는 빛줄기용. */
  max(x: number, y: number, t: number): void {
    const o = this.get(Math.floor(x), Math.floor(y));
    if (!o || (o & 8) || ((t & 8) === 0 && (t & 7) > (o & 7))) this.set(x, y, t);
  }
  under(x: number, y: number, t: number): void { if (!this.get(Math.floor(x), Math.floor(y))) this.set(x, y, t); }
  put(x: number, y: number, t: number, mode: Put): void {
    if (mode === 'over') this.set(x, y, t);
    else if (mode === 'max') this.max(x, y, t);
    else if (mode === 'under') this.under(x, y, t);
    else if (this.get(Math.floor(x), Math.floor(y))) this.set(x, y, t);
  }
  /** 모든 픽셀 중심(x+.5)에서 fn. 0이면 건너뛴다. */
  each(fn: (x: number, y: number) => number): this {
    for (let y = 0, i = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, i++) { const t = fn(x + 0.5, y + 0.5); if (t) this.d[i] = t; }
    return this;
  }
  /** 도형을 칸(또는 함수)으로 칠한다. */
  fill(s: Shape, t: number | ((x: number, y: number) => number), mode: Put = 'over'): this {
    const b = s.box, x0 = b ? Math.max(0, Math.floor(b[0])) : 0, y0 = b ? Math.max(0, Math.floor(b[1])) : 0, x1 = b ? Math.min(this.w, Math.ceil(b[2])) : this.w, y1 = b ? Math.min(this.h, Math.ceil(b[3])) : this.h;
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (!s(x + 0.5, y + 0.5)) continue;
        const k = typeof t === 'number' ? t : t(x + 0.5, y + 0.5);
        if (k) this.put(x, y, k, mode);
      }
    return this;
  }
  erase(s: Shape): this {
    const b = s.box ?? [0, 0, this.w, this.h];
    for (let y = Math.max(0, Math.floor(b[1])); y < Math.min(this.h, Math.ceil(b[3])); y++)
      for (let x = Math.max(0, Math.floor(b[0])); x < Math.min(this.w, Math.ceil(b[2])); x++) if (s(x + 0.5, y + 0.5)) this.d[y * this.w + x] = 0;
    return this;
  }
  /** 왼쪽 위에서 빛 받는 둥근 덩어리. heat는 전체 칸을 민다(+밝게). */
  ball(cx: number, cy: number, rx: number, ry = rx, heat = 0, bk = 0, mode: Put = 'over'): this {
    for (let y = Math.floor(cy - ry); y < Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x < Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, q = nx * nx + ny * ny;
        if (q > 1) continue;
        const l = (-0.51 * nx - 0.62 * ny + 0.597 * Math.sqrt(1 - q)) * 0.5 + 0.5;
        const t = l < 0.26 ? 2 : l < 0.52 ? 3 : l < 0.82 ? 4 : l < 0.965 ? 5 : 6;
        this.put(x, y, bank(bk, Math.min(7, Math.max(2, Math.round(t + heat)))), mode);
      }
    return this;
  }
  /**
   * 채워진 실루엣(은행 bk)을 가장자리에서 width픽셀 둥글린 입체로 다시 칠한다. 액체·살·덩굴처럼 모양이 제멋대로인 덩어리에 쓴다.
   * heat는 전체를 민다. 다른 은행의 픽셀은 건드리지 않는다.
   */
  bevel(width: number, heat = 0, bk = 0, bias?: (x: number, y: number) => number): this {
    const { w, h, d } = this, f = new Float32Array(w * h), inside = (i: number): boolean => d[i] !== 0 && !(d[i] & 8) && d[i] >> 4 === bk;
    for (let i = 0; i < f.length; i++) f[i] = inside(i) ? 1e3 : 0;
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : f[y * w + x]);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (f[i]) f[i] = Math.min(f[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41);
    for (let y = h - 1, i = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) if (f[i]) f[i] = Math.min(f[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
    const H = new Float32Array(w * h);
    for (let i = 0; i < f.length; i++) { const t = Math.min(1, f[i] / width); H[i] = Math.sqrt(1 - (1 - t) * (1 - t)) * width; }
    const hi = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : H[y * w + x]);
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        if (!f[i]) continue;
        const gx = (hi(x + 1, y - 1) + 2 * hi(x + 1, y) + hi(x + 1, y + 1) - hi(x - 1, y - 1) - 2 * hi(x - 1, y) - hi(x - 1, y + 1)) / 8;
        const gy = (hi(x - 1, y + 1) + 2 * hi(x, y + 1) + hi(x + 1, y + 1) - hi(x - 1, y - 1) - 2 * hi(x, y - 1) - hi(x + 1, y - 1)) / 8;
        const k = 1 / Math.sqrt(gx * gx + gy * gy + 1), l = (gx * 0.51 * k + gy * 0.62 * k + 0.597 * k) * 0.5 + 0.5 + (bias ? bias(x, y) : 0);
        const t = l < 0.3 ? 2 : l < 0.56 ? 3 : l < 0.86 ? 4 : l < 0.955 ? 5 : 6;
        d[i] = bank(bk, Math.min(7, Math.max(2, Math.round(t + heat))));
      }
    return this;
  }
  /** 가운데가 뜨거운 덩어리(불·섬광). cuts는 중심에서 바깥으로 칸이 바뀌는 반지름 비율 */
  hot(cx: number, cy: number, rx: number, ry = rx, cuts: readonly number[] = [0.3, 0.5, 0.68, 0.85, 1], top = CORE, bk = 0): this {
    for (let y = Math.floor(cy - ry); y < Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x < Math.ceil(cx + rx); x++) {
        const q = len2((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
        if (q > 1) continue;
        let k = 0;
        while (k < cuts.length - 1 && q > cuts[k]) k++;
        this.max(x, y, bank(bk, Math.max(1, top - k)));
      }
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, t: number | ((u: number) => number), mode: Put = 'over'): this {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
      const u = i / n, k = typeof t === 'number' ? t : t(u);
      if (k) this.put(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, k, mode);
    }
    return this;
  }
  /** 끝으로 갈수록 가늘어지는 살(불꽃·가시). 뿌리 굵기 w, 색은 u(0 뿌리~1 끝). tail을 주면 뿌리도 가늘다(0~1 위치가 가장 두껍다) */
  spike(x0: number, y0: number, x1: number, y1: number, w: number, t: number | ((u: number, side: number) => number), tail = 0, mode: Put = 'max'): this {
    const dx = x1 - x0, dy = y1 - y0, len = len2(dx, dy) || 1e-6, ux = dx / len, uy = dy / len, reach = w / 2 + 1;
    for (let y = Math.floor(Math.min(y0, y1) - reach); y <= Math.ceil(Math.max(y0, y1) + reach); y++)
      for (let x = Math.floor(Math.min(x0, x1) - reach); x <= Math.ceil(Math.max(x0, x1) + reach); x++) {
        const px = x + 0.5 - x0, py = y + 0.5 - y0, u = (px * ux + py * uy) / len, s = py * ux - px * uy;
        if (u < 0 || u > 1) continue;
        const hw = Math.max(0.5, (w / 2) * (tail && u < tail ? Math.sqrt(u / tail) : 1 - (u - tail) / (1 - tail)));
        if (Math.abs(s) > hw) continue;
        const k = typeof t === 'number' ? t : t(u, s / hw);
        if (k) this.put(x, y, k, mode);
      }
    return this;
  }
  /** 네 갈래 별빛. */
  glint(x: number, y: number, size: number, bk = 0): this {
    const px = Math.floor(x), py = Math.floor(y);
    for (let i = size; i >= 0; i--) {
      const t = bank(bk, Math.max(BASE, CORE - Math.floor((i / Math.max(1, size)) * 3)));
      for (const [a, b] of [[i, 0], [-i, 0], [0, i], [0, -i]]) this.max(px + a, py + b, t);
    }
    if (size >= 3) for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) this.max(px + a, py + b, bank(bk, SHINE));
    return this;
  }
  /** 바깥 1픽셀 외곽선. 은행은 닿은 픽셀을 따른다. */
  outline(tone = LINE, diag = false): this {
    const src = this.d.slice(), w = this.w, h = this.h;
    const ok = (v: number): boolean => v !== 0 && (v & 8) === 0;
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i++) {
        if (ok(src[i])) continue;
        let hit = 0;
        if (y > 0 && ok(src[i - w])) hit = src[i - w];
        else if (x > 0 && ok(src[i - 1])) hit = src[i - 1];
        else if (x < w - 1 && ok(src[i + 1])) hit = src[i + 1];
        else if (y < h - 1 && ok(src[i + w])) hit = src[i + w];
        else if (diag) for (const o of [-w - 1, -w + 1, w - 1, w + 1]) { const j = i + o; if (j >= 0 && j < src.length && Math.abs((j % w) - x) === 1 && ok(src[j])) { hit = src[j]; break; } }
        if (hit) this.d[i] = (hit & 0xf0) | tone;
      }
    return this;
  }
  /** 반투명 테두리 빛. */
  halo(r: number, tone = DEEP): this {
    for (let k = 0; k < r; k++) {
      const src = this.d.slice(), w = this.w, h = this.h;
      for (let y = 0, i = 0; y < h; y++)
        for (let x = 0; x < w; x++, i++) {
          if (src[i]) continue;
          const near = (x > 0 && src[i - 1]) || (x < w - 1 && src[i + 1]) || (y > 0 && src[i - w]) || (y < h - 1 && src[i + w]);
          if (near) this.d[i] = (near & 0xf0) | tone | HALF;
        }
    }
    return this;
  }
  /** 이웃이 거의 없는 외톨이 픽셀을 지우고 한 칸 구멍을 메운다. min은 남기려면 필요한 8방향 이웃 수 */
  tidy(min = 2, fillHoles = true): this {
    const src = this.d.slice(), w = this.w, h = this.h;
    for (let y = 1; y < h - 1; y++)
      for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
        const me = src[i], l = src[i - 1], r = src[i + 1];
        if (!me && (!fillHoles || !(l && r))) continue;
        if (me && l && r && min <= 2) continue;
        const n = (l ? 1 : 0) + (r ? 1 : 0) + (src[i - w] ? 1 : 0) + (src[i + w] ? 1 : 0) + (src[i - w - 1] ? 1 : 0) + (src[i - w + 1] ? 1 : 0) + (src[i + w - 1] ? 1 : 0) + (src[i + w + 1] ? 1 : 0);
        if (me) { if (n < min) this.d[i] = 0; } else if (n >= 7) this.d[i] = l;
      }
    return this;
  }
  /** 바닥 고리의 뒤쪽 절반(y가 cy보다 위, 몸 뒤라 멀다)을 한 단 어둡게. fn이 있으면 그 픽셀만. */
  dimBack(cy: number, n = 1, fn?: (x: number, y: number) => boolean): this {
    for (let y = 0, i = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, i++) { const o = this.d[i]; if (o && y + 0.5 < cy && (!fn || fn(x + 0.5, y + 0.5))) this.d[i] = dimTone(o, n); }
    return this;
  }
  /** 모든 칸을 n만큼 어둡게/밝게. */
  step(n: number): this { for (let i = 0; i < this.d.length; i++) { const o = this.d[i]; if (o) this.d[i] = (o & 0xf8) | Math.min(7, Math.max(1, (o & 7) + n)); } return this; }
  cut(fn: (x: number, y: number) => boolean): this { for (let y = 0, i = 0; y < this.h; y++) for (let x = 0; x < this.w; x++, i++) if (this.d[i] && fn(x + 0.5, y + 0.5)) this.d[i] = 0; return this; }
  stamp(src: Tones, ox: number, oy: number, mode: Put = 'over'): this {
    if (mode === 'over') {
      const dx = Math.round(ox), dy = Math.round(oy), x0 = Math.max(0, -dx), x1 = Math.min(src.w, this.w - dx);
      for (let y = Math.max(0, -dy); y < Math.min(src.h, this.h - dy); y++) for (let x = x0; x < x1; x++) { const t = src.d[y * src.w + x]; if (t) this.d[(y + dy) * this.w + x + dx] = t; }
      return this;
    }
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const t = src.d[y * src.w + x]; if (t) this.put(x + Math.round(ox), y + Math.round(oy), t, mode); }
    return this;
  }
  clone(): Tones { const t = new Tones(this.w, this.h); t.d.set(this.d); return t; }
  flipX(): Tones { const t = new Tones(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) t.d[y * this.w + x] = this.d[y * this.w + this.w - 1 - x]; return t; }
  flipY(): Tones { const t = new Tones(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) t.d[y * this.w + x] = this.d[(this.h - 1 - y) * this.w + x]; return t; }
  /** 칸을 색으로. HALF는 half 불투명도. */
  toBuf(pals: VfxRamp | readonly VfxRamp[], half = 0.5): PixelBuf {
    const list = (typeof pals[0] === 'number' ? [pals] : pals) as readonly VfxRamp[];
    const b = createBuf(this.w, this.h);
    const lut = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      const p = list[Math.min(list.length - 1, i >> 4)], t = i & 7;
      if (t) lut[i] = i & 8 ? ((p[t] & 0xffffff00) | Math.round((p[t] & 255) * half)) >>> 0 : p[t] >>> 0;
    }
    // RGBA 바이트 순서를 DataView 없이 맞추려고 뒤집어 한 번에 쓴다(리틀 엔디언).
    for (let i = 0; i < 256; i++) { const c = lut[i]; lut[i] = ((c >>> 24) | ((c >>> 8) & 0xff00) | ((c << 8) & 0xff0000) | (c << 24)) >>> 0; }
    const out = new Uint32Array(b.data.buffer, b.data.byteOffset, this.d.length);
    for (let i = 0; i < this.d.length; i++) { const t = this.d[i]; if (t) out[i] = lut[t]; }
    for (const p of list) noteRamp(b, palRamp(p));
    return b;
  }
}

export interface ToneSheet { frames: readonly Tones[]; ax: number; ay: number }
/** 여러 프레임의 쓰인 경계로 함께 잘라 낸다(기준점 유지). */
export function cropSheet(frames: readonly Tones[], ax: number, ay: number, margin = 0): ToneSheet {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const f of frames) for (let y = 0, i = 0; y < f.h; y++) for (let x = 0; x < f.w; x++, i++) if (f.d[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { frames, ax, ay };
  x0 -= margin; y0 -= margin; x1 += margin; y1 += margin;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { frames: frames.map((f) => new Tones(w, h).stamp(f, -x0, -y0)), ax: ax - x0, ay: ay - y0 };
}

/** 모양 캐시. 같은 모양의 다른 팔레트가 나눠 쓴다. 오래된 것부터 버린다. */
const sheets = new Map<string, ToneSheet>();
export function toneMemo(key: string, make: () => ToneSheet): ToneSheet {
  let s = sheets.get(key);
  if (s) sheets.delete(key); else s = make();
  sheets.set(key, s);
  if (sheets.size > 160) sheets.delete(sheets.keys().next().value as string);
  return s;
}
export function sheetSprite(s: ToneSheet, pals: VfxRamp | readonly VfxRamp[], opts: SpriteOpts & { half?: number } = {}): Sprite {
  const { half, ...rest } = opts;
  return sprite(s.frames.map((f) => f.toBuf(pals, half)), { ax: s.ax, ay: s.ay, ...rest });
}
