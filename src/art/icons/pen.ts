// 아이콘용 붓: 중심·배율·회전·반전을 가진 국소 좌표에서 도형을 그린다. 같은 모티프를 크기와 방향만 바꿔 다시 쓴다.
import {
  alpha, bezier, boxed, createBuf, dot, form, ink, line, M, noteRamp, outline, paint, RAMPS, rampOf, setPx, shade, shape, T,
  type Form, type Ink, type Mode, type PixelBuf, type Pt, type Ramp, type ShadeOpts, type Shape,
} from '../core';

export interface PenAt { x?: number; y?: number; s?: number; /** 도 */ rot?: number; flip?: boolean }
export interface FillOpts extends ShadeOpts { /** 깎는 폭(국소 단위) */ w?: number; sharp?: boolean; form?: Form }

/** 닫힌 곡선(캣멀롬)을 다각형으로 */
export function smooth(pts: readonly Pt[], n = 6): Pt[] {
  const out: Pt[] = [], L = pts.length;
  for (let i = 0; i < L; i++) {
    const a = pts[(i + L - 1) % L], b = pts[i], c = pts[(i + 1) % L], d = pts[(i + 2) % L];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

export class Pen {
  readonly x: number; readonly y: number; readonly s: number;
  private readonly c: number; private readonly n: number; private readonly fx: number;
  constructor(readonly b: PixelBuf, private readonly at: PenAt = {}) {
    this.x = at.x ?? b.w / 2; this.y = at.y ?? b.h / 2; this.s = at.s ?? 1; this.fx = at.flip ? -1 : 1;
    const r = ((at.rot ?? 0) * Math.PI) / 180;
    this.c = Math.cos(r); this.n = Math.sin(r);
  }
  /** 이 붓의 국소 좌표 (x,y)를 중심으로 한 작은 붓 */
  sub(x: number, y: number, s = 1, rot = 0): Pen {
    const [px, py] = this.p(x, y);
    return new Pen(this.b, { x: px, y: py, s: this.s * s, rot: (this.at.rot ?? 0) + rot * this.fx, flip: this.at.flip });
  }
  /** 같은 자리의 붓을 다른 버퍼에 */
  on(b: PixelBuf): Pen { return new Pen(b, { ...this.at, x: this.x, y: this.y, s: this.s }); }
  /** 국소 → 픽셀 모서리 좌표 */
  p(x: number, y: number): Pt {
    const u = x * this.s * this.fx, v = y * this.s;
    return [this.x + u * this.c - v * this.n, this.y + u * this.n + v * this.c];
  }
  /** 국소 좌표로 만든 도형을 화면으로 옮긴다 */
  local(sh: Shape): Shape {
    const f = (px: number, py: number): boolean => {
      const dx = px - this.x, dy = py - this.y;
      return sh(((dx * this.c + dy * this.n) / this.s) * this.fx, (dy * this.c - dx * this.n) / this.s);
    };
    if (!sh.box) return f;
    const [x0, y0, x1, y1] = sh.box, q = [this.p(x0, y0), this.p(x1, y0), this.p(x0, y1), this.p(x1, y1)];
    return boxed(f, Math.min(...q.map((v) => v[0])) - 1, Math.min(...q.map((v) => v[1])) - 1, Math.max(...q.map((v) => v[0])) + 1, Math.max(...q.map((v) => v[1])) + 1);
  }
  poly(pts: readonly Pt[]): Shape { return this.local(shape.poly(pts)); }
  curve(pts: readonly Pt[], n = 6): Shape { return this.local(shape.poly(smooth(pts, n))); }
  oval(x: number, y: number, rx: number, ry = rx, rot = 0): Shape { return this.local(shape.ellipse(x, y, rx, ry, rot)); }
  box(x: number, y: number, w: number, h: number, r = 0): Shape { return this.local(r ? shape.round(x, y, w, h, r) : shape.rect(x, y, w, h)); }
  /** 굵기가 변하는 곡선. 굵기는 지름(최소 1픽셀) */
  stroke(ctrl: readonly Pt[], w0: number, w1 = w0): Shape {
    const pts = bezier(ctrl.map(([x, y]) => this.p(x, y)), 18), n = pts.length - 1;
    const r = (i: number): number => Math.max(0.55, ((w0 + ((w1 - w0) * i) / n) * this.s) / 2);
    return shape.union(...pts.slice(1).map((q, i) => shape.capsule(pts[i][0], pts[i][1], q[0], q[1], r(i), r(i + 1))));
  }
  /** 꺾은선 */
  path(pts: readonly Pt[], w0: number, w1 = w0): Shape {
    const q = pts.map(([x, y]) => this.p(x, y)), n = q.length - 1, r = (i: number): number => Math.max(0.55, ((w0 + ((w1 - w0) * i) / n) * this.s) / 2);
    return shape.union(...q.slice(1).map((v, i) => shape.capsule(q[i][0], q[i][1], v[0], v[1], r(i), r(i + 1))));
  }
  ring(x: number, y: number, r0: number, r1: number, sy = 1): Shape { return this.local(shape.ring(x, y, r0, r1, sy)); }
  slash(x: number, y: number, r: number, a0: number, a1: number, thick: number, sy = 1, taper: 'both' | 'head' = 'both'): Shape {
    return this.local(shape.slash(x, y, r, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180, { thick, sy, taper }));
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, thick: number, sy = 1): Shape {
    return this.local(shape.sector(x, y, r - thick, r, (a0 * Math.PI) / 180, (a1 * Math.PI) / 180, sy));
  }
  star(x: number, y: number, r1: number, r0: number, n: number, rot = -90, sy = 1): Shape { return this.local(shape.star(x, y, r1, r0, n, (rot * Math.PI) / 180, sy)); }
  /** 깎은 면 명암으로 채운다 */
  fill(s: Shape, ramp: Ramp, o: FillOpts = {}): this {
    const f = o.form ?? form.bevel(s, this.b.w, this.b.h, Math.max(1.2, (o.w ?? 3) * this.s), o.sharp);
    shade(this.b, s, ramp, f, o);
    return this;
  }
  /** 구 명암 타원 */
  ball(x: number, y: number, rx: number, ry: number, ramp: Ramp, o: ShadeOpts = {}): this {
    const [px, py] = this.p(x, y);
    shade(this.b, this.oval(x, y, rx, ry), ramp, form.sphere(px, py, rx * this.s, ry * this.s), o);
    return this;
  }
  /** 한 색 */
  flat(s: Shape, c: Ink, mode?: Mode): this { paint(this.b, s, c, { mode }); return this; }
  /** 램프의 한 칸. 외곽선이 색을 고르도록 램프를 기억한다 */
  tone(s: Shape, ramp: Ramp, k: number, mode?: Mode): this { noteRamp(this.b, ramp); paint(this.b, s, ramp[Math.min(k, ramp.length - 1)], { mode }); return this; }
  dot(x: number, y: number, c: Ink, mode?: Mode): this { const [px, py] = this.p(x, y); dot(this.b, Math.floor(px), Math.floor(py), c, mode); return this; }
  line(x0: number, y0: number, x1: number, y1: number, c: Ink, mode?: Mode): this {
    const a = this.p(x0, y0), q = this.p(x1, y1);
    line(this.b, Math.floor(a[0]), Math.floor(a[1]), Math.floor(q[0]), Math.floor(q[1]), c, { mode });
    return this;
  }
}

export type RampLike = string | Ramp;
export const R = (r: RampLike): Ramp => (typeof r === 'string' ? rampOf(r) : r);

/** 한 겹을 따로 그려 외곽선을 두른다. false면 외곽선 없음 */
export function layer(w: number, h: number, draw: (b: PixelBuf) => void, line0: Ink | null | false = null): PixelBuf {
  const b = createBuf(w, h);
  draw(b);
  if (line0 === false) return b;
  return outline(fillHoles(b), line0 === null ? {} : { color: line0 });
}

/** 사방이 막힌 한 점 구멍을 아래 색으로 메운다 */
export function fillHoles(b: PixelBuf): PixelBuf {
  const at = (x: number, y: number): number => b.data[(y * b.w + x) * 4 + 3];
  for (let y = 1; y < b.h - 1; y++)
    for (let x = 1; x < b.w - 1; x++)
      if (at(x, y) === 0 && at(x - 1, y) && at(x + 1, y) && at(x, y - 1) && at(x, y + 1)) {
        const i = ((y + 1) * b.w + x) * 4, d = b.data;
        setPx(b, x, y, ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | 255) >>> 0);
      }
  return b;
}

/** 색을 n개로 줄인다: 많이 쓰인 색을 남기고 나머지는 가장 가까운 색으로 */
export function limitColors(b: PixelBuf, n: number): PixelBuf {
  const count = new Map<number, number>();
  for (let i = 0; i < b.data.length; i += 4) if (b.data[i + 3]) { const c = (b.data[i] << 16) | (b.data[i + 1] << 8) | b.data[i + 2]; count.set(c, (count.get(c) ?? 0) + 1); }
  if (count.size <= n) return b;
  const keep = [...count.entries()].sort((a, c) => c[1] - a[1] || a[0] - c[0]).slice(0, n).map(([c]) => c);
  for (let i = 0; i < b.data.length; i += 4) {
    if (!b.data[i + 3]) continue;
    const r = b.data[i], g = b.data[i + 1], bl = b.data[i + 2];
    let best = keep[0], bd = Infinity;
    for (const c of keep) { const d = (r - (c >> 16)) ** 2 * 3 + (g - ((c >> 8) & 255)) ** 2 * 4 + (bl - (c & 255)) ** 2 * 2; if (d < bd) { bd = d; best = c; } }
    b.data[i] = best >> 16; b.data[i + 1] = (best >> 8) & 255; b.data[i + 2] = best & 255; b.data[i + 3] = 255;
  }
  return b;
}

/** 불투명 픽셀의 색만 n개로 줄인다(반투명 빛무리는 그대로 둔다) */
export function limitOpaque(b: PixelBuf, n: number): PixelBuf {
  const count = new Map<number, number>();
  for (let i = 0; i < b.data.length; i += 4) if (b.data[i + 3] === 255) { const c = (b.data[i] << 16) | (b.data[i + 1] << 8) | b.data[i + 2]; count.set(c, (count.get(c) ?? 0) + 1); }
  if (count.size <= n) return b;
  const keep = [...count.entries()].sort((a, c) => c[1] - a[1] || a[0] - c[0]).slice(0, n).map(([c]) => c);
  for (let i = 0; i < b.data.length; i += 4) {
    if (b.data[i + 3] !== 255) continue;
    const r = b.data[i], g = b.data[i + 1], bl = b.data[i + 2];
    let best = keep[0], bd = Infinity;
    for (const c of keep) { const d = (r - (c >> 16)) ** 2 * 3 + (g - ((c >> 8) & 255)) ** 2 * 4 + (bl - (c & 255)) ** 2 * 2; if (d < bd) { bd = d; best = c; } }
    b.data[i] = best >> 16; b.data[i + 1] = (best >> 8) & 255; b.data[i + 2] = best & 255;
  }
  return b;
}

export const CREAM = M('cream');
export { alpha, ink, M, RAMPS, T };
