// 그림 공통 도구: 픽셀 버퍼, 도형, 명암, 외곽선, 변형, 노이즈, 효과. DOM을 쓰지 않는다.
//
// 좌표 약속
//   - 점·선·사각·ASCII·blit 좌표는 정수 픽셀이다. 왼쪽 위가 (0,0), y는 아래로 는다.
//   - 도형(shape)·명암(form)·타원·다각형·회전축의 좌표는 픽셀 "모서리" 기준 실수다. 픽셀 (x,y)의 중심은 (x+0.5, y+0.5)다.
//     폭이 짝수인 원은 중심이 정수, 홀수인 원은 중심이 .5다. 예: 16폭 캔버스를 채우는 원은 ellipse(b, 8, 8, 8, 8).
//   - 각도는 라디안. 0은 오른쪽, 양수는 화면에서 시계 방향(아래).
//   - 버퍼 밖은 조용히 무시한다.
//
// 그리는 순서(권장)
//   1) createBuf  2) shade/ball/tube/block으로 큰 덩어리  3) paint·drawAscii로 세부({ mode: 'atop' }이면 몸 안에만)
//   4) stepTones로 겹친 곳 그늘, rimLight  5) 회전·찌그러뜨리기  6) outline(마지막에 한 번)  7) glow·shadow
//   외곽선은 1픽셀 밖으로 나가므로 사방에 1픽셀 여백을 둔다(contact-sheet가 잘린 그림을 알려 준다).
//
// 램프는 palette.ts의 RAMPS·rampFrom. 0번은 외곽선이고 shade는 1번부터 쓴다. 빛은 왼쪽 위다.
// shade 계열로 그린 램프는 버퍼가 기억하므로 outline·stepTones가 알맞은 색을 스스로 고른다.

import type { PixelBuf } from '@/core/contracts';
import { alpha, alphaOf, blueOf, greenOf, ink, mix, outlineInkOf, redOf, rgba, shiftColor, M, type Ink, type Ramp } from './palette';

export type { PixelBuf } from '@/core/contracts';
export * from './palette';

/* ───────────────────────── 버퍼 ───────────────────────── */

const rampNotes = new WeakMap<PixelBuf, Ramp[]>();
/** 이 버퍼가 쓴 램프를 기록한다. shade 계열은 스스로 부른다. paint로만 그렸을 때 직접 부르면 outline 색이 정확해진다. */
export function noteRamp(buf: PixelBuf, ...ramps: Ramp[]): void {
  const list = rampNotes.get(buf) ?? [];
  for (const r of ramps) if (!list.includes(r)) list.push(r);
  rampNotes.set(buf, list);
}
export const rampsOf = (buf: PixelBuf): readonly Ramp[] => rampNotes.get(buf) ?? [];

/** 투명한 새 버퍼. fill을 주면 그 색으로 채운다. */
export function createBuf(w: number, h: number, fill?: Ink): PixelBuf {
  const buf: PixelBuf = { w: Math.max(1, Math.round(w)), h: Math.max(1, Math.round(h)), data: new Uint8ClampedArray(Math.max(1, Math.round(w)) * Math.max(1, Math.round(h)) * 4) };
  if (fill !== undefined) clear(buf, fill);
  return buf;
}
/** 크기만 다른 파생 버퍼. 램프 기록을 물려받는다. */
function derive(src: PixelBuf, w: number, h: number): PixelBuf {
  const out = createBuf(w, h);
  noteRamp(out, ...rampsOf(src));
  return out;
}
export function cloneBuf(src: PixelBuf): PixelBuf {
  const out = derive(src, src.w, src.h);
  out.data.set(src.data);
  return out;
}
/** 전체를 한 색으로 덮는다(기본 투명). */
export function clear(buf: PixelBuf, c: Ink = 0): void {
  const v = ink(c);
  for (let i = 0; i < buf.data.length; i += 4) { buf.data[i] = v >>> 24; buf.data[i + 1] = (v >>> 16) & 255; buf.data[i + 2] = (v >>> 8) & 255; buf.data[i + 3] = v & 255; }
}
/** 픽셀 색(0xRRGGBBAA). 밖이거나 투명하면 0. */
export function getPx(buf: PixelBuf, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return 0;
  const i = (y * buf.w + x) * 4, d = buf.data;
  return d[i + 3] === 0 ? 0 : ((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]) >>> 0;
}
/** 섞지 않고 그대로 쓴다. */
export function setPx(buf: PixelBuf, x: number, y: number, v: number): void {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return;
  const i = (y * buf.w + x) * 4, d = buf.data;
  d[i] = v >>> 24; d[i + 1] = (v >>> 16) & 255; d[i + 2] = (v >>> 8) & 255; d[i + 3] = v & 255;
}
/** 불투명(알파 128 이상)한가. 외곽선·충돌 판단의 기준이다. */
export const solid = (buf: PixelBuf, x: number, y: number): boolean => x >= 0 && y >= 0 && x < buf.w && y < buf.h && buf.data[(y * buf.w + x) * 4 + 3] >= 128;

/**
 * 합성 방식.
 * over 알파 위에 · set 덮어쓰기(투명 포함) · atop 이미 그려진 픽셀 안에만 · under 비어 있는 곳 뒤에 ·
 * mul 곱(어둡게) · add 더하기(빛, 빈 곳에도 그려진다) · screen 부드러운 더하기(그려진 곳에만) · erase 지우기
 */
export type Mode = 'over' | 'set' | 'atop' | 'under' | 'mul' | 'add' | 'screen' | 'erase';

/** 픽셀 하나를 합성 방식에 따라 찍는다. 정수 좌표. */
export function blendPx(buf: PixelBuf, x: number, y: number, v: number, mode: Mode = 'over'): void {
  if (x < 0 || y < 0 || x >= buf.w || y >= buf.h) return;
  const d = buf.data, i = (y * buf.w + x) * 4;
  const sa = (v & 255) / 255;
  if (mode === 'set') { d[i] = v >>> 24; d[i + 1] = (v >>> 16) & 255; d[i + 2] = (v >>> 8) & 255; d[i + 3] = v & 255; return; }
  if (sa === 0) return;
  const sr = v >>> 24, sg = (v >>> 16) & 255, sb = (v >>> 8) & 255;
  const da = d[i + 3] / 255;
  switch (mode) {
    case 'over': {
      if (sa === 1 || da === 0) { d[i] = sr; d[i + 1] = sg; d[i + 2] = sb; d[i + 3] = v & 255; return; }
      const a = sa + da * (1 - sa), k = sa / a;
      d[i] += (sr - d[i]) * k; d[i + 1] += (sg - d[i + 1]) * k; d[i + 2] += (sb - d[i + 2]) * k; d[i + 3] = a * 255;
      return;
    }
    case 'atop':
      if (da === 0) return;
      d[i] += (sr - d[i]) * sa; d[i + 1] += (sg - d[i + 1]) * sa; d[i + 2] += (sb - d[i + 2]) * sa;
      return;
    case 'under': {
      if (da === 1) return;
      const a = da + sa * (1 - da), k = da / a;
      d[i] = sr + (d[i] - sr) * k; d[i + 1] = sg + (d[i + 1] - sg) * k; d[i + 2] = sb + (d[i + 2] - sb) * k; d[i + 3] = a * 255;
      return;
    }
    case 'mul':
      if (da === 0) return;
      d[i] *= 1 + (sr / 255 - 1) * sa; d[i + 1] *= 1 + (sg / 255 - 1) * sa; d[i + 2] *= 1 + (sb / 255 - 1) * sa;
      return;
    case 'screen':
      if (da === 0) return;
      d[i] += (255 - d[i]) * (sr / 255) * sa; d[i + 1] += (255 - d[i + 1]) * (sg / 255) * sa; d[i + 2] += (255 - d[i + 2]) * (sb / 255) * sa;
      return;
    case 'add': {
      if (da === 0) { d[i] = sr; d[i + 1] = sg; d[i + 2] = sb; d[i + 3] = v & 255; return; }
      d[i] += sr * sa; d[i + 1] += sg * sa; d[i + 2] += sb * sa; d[i + 3] = Math.max(d[i + 3], v & 255);
      return;
    }
    case 'erase':
      d[i + 3] *= 1 - sa;
      return;
  }
}

export interface BlitOpts { mode?: Mode; /** 0~1 */ alpha?: number; flipX?: boolean; flipY?: boolean }
/** src를 dst의 (x,y)에 합성한다. 좌표는 정수로 반올림한다. */
export function blit(dst: PixelBuf, src: PixelBuf, x: number, y: number, opts: BlitOpts = {}): void {
  const ox = Math.round(x), oy = Math.round(y), a = opts.alpha ?? 1, mode = opts.mode ?? 'over';
  noteRamp(dst, ...rampsOf(src));
  for (let sy = 0; sy < src.h; sy++)
    for (let sx = 0; sx < src.w; sx++) {
      let v = getPx(src, opts.flipX ? src.w - 1 - sx : sx, opts.flipY ? src.h - 1 - sy : sy);
      if (v === 0) continue;
      if (a < 1) v = alpha(v, (alphaOf(v) / 255) * a);
      blendPx(dst, ox + sx, oy + sy, v, mode);
    }
}
/** 여러 장을 차례로 얹은 새 버퍼. null은 건너뛴다. */
export function compose(w: number, h: number, layers: readonly (readonly [PixelBuf, number, number, BlitOpts?] | null | undefined | false)[]): PixelBuf {
  const out = createBuf(w, h);
  for (const l of layers) if (l) blit(out, l[0], l[1], l[2], l[3]);
  return out;
}

export interface Box { x: number; y: number; w: number; h: number }
/** 투명하지 않은 픽셀의 경계. 비었으면 null. */
export function bounds(buf: PixelBuf): Box | null {
  let x0 = buf.w, y0 = buf.h, x1 = -1, y1 = -1;
  for (let y = 0; y < buf.h; y++)
    for (let x = 0; x < buf.w; x++)
      if (buf.data[(y * buf.w + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export function crop(src: PixelBuf, x: number, y: number, w: number, h: number): PixelBuf {
  const out = derive(src, w, h);
  blit(out, src, -x, -y);
  return out;
}
/** 사방에 여백을 더한다. */
export function pad(src: PixelBuf, l: number, t = l, r = l, b = t): PixelBuf {
  const out = derive(src, src.w + l + r, src.h + t + b);
  blit(out, src, l, t);
  return out;
}
/** 빈 가장자리를 잘라 낸다. */
export function trim(src: PixelBuf): PixelBuf {
  const b = bounds(src);
  return b ? crop(src, b.x, b.y, b.w, b.h) : cloneBuf(src);
}
/** 내용물을 (dx,dy)만큼 옮긴 같은 크기의 새 버퍼. */
export function shift(src: PixelBuf, dx: number, dy: number): PixelBuf {
  const out = derive(src, src.w, src.h);
  blit(out, src, dx, dy);
  return out;
}
/** 쓰인 색의 수(투명 제외). */
export function colorsOf(buf: PixelBuf): Map<number, number> {
  const out = new Map<number, number>();
  for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++) { const v = getPx(buf, x, y); if (v) out.set(v, (out.get(v) ?? 0) + 1); }
  return out;
}

/* ───────────────────────── 도형(shape) ───────────────────────── */

/**
 * 픽셀 중심 좌표(실수)가 안에 있는지 답하는 함수. paint·shade·stepTones에 넘긴다.
 * box는 [x0,y0,x1,y1] 경계(있으면 그 안만 훑어 빨라진다). 직접 만든 함수는 boxed로 경계를 달아 주면 좋다.
 */
export interface Shape { (x: number, y: number): boolean; box?: readonly [number, number, number, number] }
/** 함수 도형에 경계를 단다(경계 밖은 검사하지 않는다). */
export function boxed(f: (x: number, y: number) => boolean, x0: number, y0: number, x1: number, y1: number): Shape {
  const s = ((x: number, y: number) => f(x, y)) as Shape;
  s.box = [x0, y0, x1, y1];
  return s;
}
/** 버퍼에서 이 도형을 훑을 정수 범위 [x0,y0,x1,y1) */
function span(buf: { w: number; h: number }, s: Shape): [number, number, number, number] {
  const b = s.box;
  return b ? [Math.max(0, Math.floor(b[0])), Math.max(0, Math.floor(b[1])), Math.min(buf.w, Math.ceil(b[2])), Math.min(buf.h, Math.ceil(b[3]))] : [0, 0, buf.w, buf.h];
}
export type Pt = readonly [number, number];

const TAU = Math.PI * 2;
const wrap = (a: number): number => ((a % TAU) + TAU) % TAU;

export interface SlashOpts { /** 가장 두꺼운 곳의 두께 */ thick: number; /** 세로 눌림(3/4 시점 0.6~0.7) */ sy?: number; /** 'both' 양끝이 가늘다 · 'head' a1 쪽이 두껍고 a0 꼬리가 가늘다. 기본 both */ taper?: 'both' | 'head' }

export const shape = {
  all: (() => true) as Shape,
  rect: (x: number, y: number, w: number, h: number): Shape => boxed((px, py) => px >= x && py >= y && px < x + w && py < y + h, x, y, x + w, y + h),
  /** 모서리를 r만큼 둥글린 사각형 */
  round: (x: number, y: number, w: number, h: number, r: number): Shape => {
    const rr = Math.min(r, w / 2, h / 2);
    return boxed((px, py) => {
      if (px < x || py < y || px >= x + w || py >= y + h) return false;
      const dx = Math.max(x + rr - px, 0, px - (x + w - rr)), dy = Math.max(y + rr - py, 0, py - (y + h - rr));
      return dx * dx + dy * dy <= rr * rr + 0.01;
    }, x, y, x + w, y + h);
  },
  /** rot은 라디안 */
  ellipse: (cx: number, cy: number, rx: number, ry = rx, rot = 0): Shape => {
    const c = Math.cos(rot), s = Math.sin(rot), ex = Math.hypot(rx * c, ry * s) + 0.01, ey = Math.hypot(rx * s, ry * c) + 0.01;
    return boxed((px, py) => { const dx = px - cx, dy = py - cy; const u = (dx * c + dy * s) / rx, v = (dy * c - dx * s) / ry; return u * u + v * v <= 1.0001; }, cx - ex, cy - ey, cx + ex, cy + ey);
  },
  /** 짝홀 규칙 다각형 */
  poly: (pts: readonly Pt[]): Shape => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return boxed((px, py) => {
      if (px < x0 || px > x1 || py < y0 || py > y1) return false;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[j];
        if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    }, x0, y0, x1, y1);
  },
  /** 두 점을 잇는 둥근 막대. 끝마다 반지름이 다를 수 있다(팔다리·줄기). */
  capsule: (x0: number, y0: number, x1: number, y1: number, r0: number, r1 = r0): Shape => {
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1e-9;
    return boxed((px, py) => {
      const t = Math.min(1, Math.max(0, ((px - x0) * dx + (py - y0) * dy) / len));
      const r = r0 + (r1 - r0) * t, ex = px - x0 - dx * t, ey = py - y0 - dy * t;
      return ex * ex + ey * ey <= r * r;
    }, Math.min(x0 - r0, x1 - r1), Math.min(y0 - r0, y1 - r1), Math.max(x0 + r0, x1 + r1), Math.max(y0 + r0, y1 + r1));
  },
  /** 부채꼴 고리. r0=0이면 부채꼴. a0에서 a1까지(a1 > a0) */
  sector: (cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, sy = 1): Shape => boxed((px, py) => {
    const dx = px - cx, dy = (py - cy) / sy, d = Math.hypot(dx, dy);
    return d >= r0 && d <= r1 && (a1 - a0 >= TAU || wrap(Math.atan2(dy, dx) - a0) <= a1 - a0);
  }, cx - r1, cy - r1 * sy, cx + r1, cy + r1 * sy),
  ring: (cx: number, cy: number, r0: number, r1: number, sy = 1): Shape =>
    boxed((px, py) => { const d = Math.hypot(px - cx, (py - cy) / sy); return d >= r0 && d <= r1; }, cx - r1, cy - r1 * sy, cx + r1, cy + r1 * sy),
  /** 칼자국처럼 끝이 가늘어지는 호. r은 바깥 반지름 */
  slash: (cx: number, cy: number, r: number, a0: number, a1: number, o: SlashOpts): Shape => {
    const sy = o.sy ?? 1, arcLen = a1 - a0;
    return boxed((px, py) => {
      const dx = px - cx, dy = (py - cy) / sy, d = Math.hypot(dx, dy);
      if (d > r) return false;
      const t = wrap(Math.atan2(dy, dx) - a0) / arcLen;
      if (t > 1) return false;
      const k = o.taper === 'head' ? Math.pow(t, 0.7) * (t > 0.82 ? Math.sqrt((1 - t) / 0.18) : 1) : Math.pow(Math.sin(Math.PI * t), 0.75);
      return d >= r - o.thick * k;
    }, cx - r, cy - r * sy, cx + r, cy + r * sy);
  },
  /** 물결치는 원. lobes번 울룩불룩하고 amp(0~0.4)만큼 튄다. */
  blob: (cx: number, cy: number, rx: number, ry: number, lobes: number, amp: number, phase = 0): Shape => {
    const k = 1 + Math.abs(amp);
    return boxed((px, py) => {
      const u = (px - cx) / rx, v = (py - cy) / ry;
      return Math.hypot(u, v) <= 1 + amp * Math.cos(lobes * Math.atan2(v, u) + phase);
    }, cx - rx * k, cy - ry * k, cx + rx * k, cy + ry * k);
  },
  /** 시드마다 다른 얼룩. spike(0~1)가 클수록 혀처럼 튀어나온다(과즙·웅덩이). 바깥 반지름이 대략 rx,ry다. */
  splat: (cx: number, cy: number, rx: number, ry: number, seed: number, spike = 0.5): Shape => {
    const n = 6 + Math.floor(hash2(1, 2, seed) * 4);
    const tongues = Array.from({ length: n }, (_, i) => ({ a: ((i + hash2(i, 3, seed) * 0.7) / n) * TAU, l: 0.35 + 0.65 * hash2(i, 5, seed), w: 0.16 + 0.2 * hash2(i, 7, seed) }));
    const core = 1 - 0.45 * spike;
    return boxed((px, py) => {
      const u = (px - cx) / rx, v = (py - cy) / ry, d = Math.hypot(u, v), a = Math.atan2(v, u);
      let r = core * (0.9 + 0.06 * Math.sin(a * 3 + seed));
      for (const t of tongues) { const da = Math.abs(wrap(a - t.a + Math.PI) - Math.PI); if (da < t.w * 2) r = Math.max(r, core * 0.9 + (1 - core * 0.9) * t.l * Math.cos((da / (t.w * 2)) * (Math.PI / 2)) ** 1.5); }
      return d <= r;
    }, cx - rx, cy - ry, cx + rx, cy + ry);
  },
  /** n각 별. 잎 꼭지·반짝임·톱니. */
  star: (cx: number, cy: number, rOut: number, rIn: number, points: number, rot = -Math.PI / 2, sy = 1): Shape => {
    const pts: Pt[] = [];
    for (let i = 0; i < points * 2; i++) { const a = rot + (i * Math.PI) / points, r = i % 2 ? rIn : rOut; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy]); }
    return shape.poly(pts);
  },
  /** 버퍼의 불투명한 부분. (x,y)는 버퍼를 놓을 위치 */
  from: (buf: PixelBuf, x = 0, y = 0): Shape => boxed((px, py) => solid(buf, Math.floor(px - x), Math.floor(py - y)), x, y, x + buf.w, y + buf.h),
  union: (...list: readonly Shape[]): Shape => {
    const f: Shape = (x, y) => {
      for (const s of list) { const b = s.box; if ((!b || (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3])) && s(x, y)) return true; }
      return false;
    };
    const boxes = list.map((s) => s.box);
    if (list.length && boxes.every((b) => b !== undefined)) f.box = [Math.min(...boxes.map((b) => b![0])), Math.min(...boxes.map((b) => b![1])), Math.max(...boxes.map((b) => b![2])), Math.max(...boxes.map((b) => b![3]))];
    return f;
  },
  and: (...list: readonly Shape[]): Shape => {
    const f: Shape = (x, y) => list.every((g) => g(x, y));
    for (const { box: b } of list) if (b) f.box = f.box ? [Math.max(f.box[0], b[0]), Math.max(f.box[1], b[1]), Math.min(f.box[2], b[2]), Math.min(f.box[3], b[3])] : b;
    return f;
  },
  /** a에서 나머지를 뺀다 */
  sub: (a: Shape, ...cut: readonly Shape[]): Shape => {
    const f: Shape = (x, y) => a(x, y) && !cut.some((g) => g(x, y));
    f.box = a.box;
    return f;
  },
  not: (a: Shape): Shape => (x, y) => !a(x, y),
  move: (a: Shape, dx: number, dy: number): Shape => {
    const f: Shape = (x, y) => a(x - dx, y - dy);
    if (a.box) f.box = [a.box[0] + dx, a.box[1] + dy, a.box[2] + dx, a.box[3] + dy];
    return f;
  },
  /** 세로축 x=cx에 거울로 겹친다(좌우 대칭 그림의 절반만 만들 때) */
  mirror: (a: Shape, cx: number): Shape => {
    const f: Shape = (x, y) => a(x, y) || a(2 * cx - x, y);
    if (a.box) f.box = [Math.min(a.box[0], 2 * cx - a.box[2]), a.box[1], Math.max(a.box[2], 2 * cx - a.box[0]), a.box[3]];
    return f;
  },
  /** 점 (cx,cy) 둘레로 시계 방향으로 돌린다 */
  rotate: (a: Shape, rad: number, cx: number, cy: number): Shape => {
    const c = Math.cos(rad), s = Math.sin(rad);
    const f: Shape = (x, y) => a(cx + (x - cx) * c + (y - cy) * s, cy + (y - cy) * c - (x - cx) * s);
    if (a.box) {
      const [x0, y0, x1, y1] = a.box;
      const pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
      f.box = [Math.min(...pts.map((q) => q[0])), Math.min(...pts.map((q) => q[1])), Math.max(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[1]))];
    }
    return f;
  },
} as const;

export interface PaintOpts { mode?: Mode }
/** 도형을 한 색으로 칠한다. c에 함수를 주면 픽셀(정수 좌표)마다 색을 고른다(0이면 건너뜀). */
export function paint(buf: PixelBuf, s: Shape, c: Ink | ((x: number, y: number) => number), opts: PaintOpts = {}): void {
  const fn = typeof c === 'function' ? c : null, v = fn ? 0 : ink(c as Ink), mode = opts.mode ?? 'over';
  const [x0, y0, x1, y1] = span(buf, s);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++)
      if (s(x + 0.5, y + 0.5)) { const p = fn ? fn(x, y) : v; if (p !== 0 || mode === 'set') blendPx(buf, x, y, p, mode); }
}

/* ───────────────────────── 직접 그리기 ───────────────────────── */

export const dot = (buf: PixelBuf, x: number, y: number, c: Ink, mode: Mode = 'over'): void => blendPx(buf, Math.round(x), Math.round(y), ink(c), mode);
/** 여러 점을 한 색으로. dots(b, '#fff', [3,4], [5,6]) */
export function dots(buf: PixelBuf, c: Ink, ...pts: readonly Pt[]): void { for (const [x, y] of pts) dot(buf, x, y, c); }
/** 정수 픽셀 사각형 */
export function rect(buf: PixelBuf, x: number, y: number, w: number, h: number, c: Ink, mode: Mode = 'over'): void {
  const v = ink(c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) blendPx(buf, Math.round(x) + i, Math.round(y) + j, v, mode);
}
/** 1픽셀 테두리 사각형 */
export function frameRect(buf: PixelBuf, x: number, y: number, w: number, h: number, c: Ink): void {
  rect(buf, x, y, w, 1, c); rect(buf, x, y + h - 1, w, 1, c); rect(buf, x, y + 1, 1, h - 2, c); rect(buf, x + w - 1, y + 1, 1, h - 2, c);
}
/** 1픽셀 선(끝점 포함, 정수 좌표). w를 주면 둥근 끝의 두꺼운 선. 1픽셀 선은 꺾인 모서리에 겹 픽셀이 생기지 않는다. */
export function line(buf: PixelBuf, x0: number, y0: number, x1: number, y1: number, c: Ink, opts: { w?: number; mode?: Mode } = {}): void {
  if ((opts.w ?? 1) > 1) { paint(buf, shape.capsule(x0 + 0.5, y0 + 0.5, x1 + 0.5, y1 + 0.5, opts.w! / 2), c, opts); return; }
  const v = ink(c);
  let x = Math.round(x0), y = Math.round(y0);
  const ex = Math.round(x1), ey = Math.round(y1);
  const dx = Math.abs(ex - x), dy = -Math.abs(ey - y), sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
  for (let err = dx + dy; ; ) {
    blendPx(buf, x, y, v, opts.mode);
    if (x === ex && y === ey) return;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
export function polyline(buf: PixelBuf, pts: readonly Pt[], c: Ink, opts: { w?: number; mode?: Mode } = {}): void {
  for (let i = 1; i < pts.length; i++) line(buf, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, opts);
}
export const ellipse = (buf: PixelBuf, cx: number, cy: number, rx: number, ry: number, c: Ink, mode?: Mode): void => paint(buf, shape.ellipse(cx, cy, rx, ry), c, { mode });
/** 채운 다각형(모서리 좌표) */
export const poly = (buf: PixelBuf, pts: readonly Pt[], c: Ink, mode?: Mode): void => paint(buf, shape.poly(pts), c, { mode });
/** 호. thick은 안쪽으로의 두께, sy는 세로 눌림 */
export const arc = (buf: PixelBuf, cx: number, cy: number, r: number, a0: number, a1: number, c: Ink, opts: { thick?: number; sy?: number; mode?: Mode } = {}): void =>
  paint(buf, shape.sector(cx, cy, r - (opts.thick ?? 1), r, a0, a1, opts.sy), c, opts);

/** 2·3·4개 점의 베지에를 n+1개 점으로 */
export function bezier(pts: readonly Pt[], n = 24): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    let level = pts.map(([x, y]) => [x, y] as [number, number]);
    const t = i / n;
    while (level.length > 1) level = level.slice(1).map((p, k) => [level[k][0] + (p[0] - level[k][0]) * t, level[k][1] + (p[1] - level[k][1]) * t]);
    out.push(level[0]);
  }
  return out;
}
/** 굵기가 변하는 곡선 도형(덩굴·꼬리·번개·리본). 모서리 좌표의 베지에 조절점, 굵기는 지름. paint·shade에 넘긴다. */
export function strokeShape(ctrl: readonly Pt[], w0: number, w1 = w0, n = 24): Shape {
  const pts = bezier(ctrl, n);
  return shape.union(...pts.slice(1).map((p, i) => shape.capsule(pts[i][0], pts[i][1], p[0], p[1], (w0 + ((w1 - w0) * i) / n) / 2, (w0 + ((w1 - w0) * (i + 1)) / n) / 2)));
}
/** 같은 색으로 이어진 영역을 채운다(4방향). */
export function flood(buf: PixelBuf, x: number, y: number, c: Ink): void {
  const to = ink(c), from = getPx(buf, x, y);
  if (from === to || x < 0 || y < 0 || x >= buf.w || y >= buf.h) return;
  const stack: [number, number][] = [[x, y]];
  while (stack.length) {
    const [px, py] = stack.pop()!;
    if (px < 0 || py < 0 || px >= buf.w || py >= buf.h || getPx(buf, px, py) !== from) continue;
    setPx(buf, px, py, to);
    stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
}

/* ───────────────────────── ASCII 픽셀맵 ───────────────────────── */

export type AsciiKey = Readonly<Record<string, Ink | null>>;
/** 문자열을 줄로 나눈다. 앞뒤 빈 줄과 공통 들여쓰기를 지운다. 빈칸은 투명이므로 왼쪽 여백은 '.'로 적는다. */
export function asciiRows(art: string | readonly string[]): string[] {
  if (typeof art !== 'string') return [...art];
  const rows = art.replace(/\r/g, '').split('\n').map((r) => r.replace(/\s+$/, ''));
  while (rows.length && rows[0] === '') rows.shift();
  while (rows.length && rows[rows.length - 1] === '') rows.pop();
  const indent = Math.min(...rows.filter((r) => r !== '').map((r) => r.length - r.trimStart().length));
  return rows.map((r) => r.slice(indent));
}
/** 숫자 '0'~'5'에 램프 칸을 붙인 키. 다른 문자와 합치려면 { ...rampKey(RAMPS.iron), x: '#fff' }. letters를 주면 그 문자들을 쓴다. */
export const rampKey = (ramp: Ramp, letters = '012345'): Record<string, number> => Object.fromEntries([...letters].slice(0, ramp.length).map((ch, i) => [ch, ramp[i]]));

export interface AsciiOpts { mode?: Mode; flipX?: boolean; /** 왼쪽 절반만 적고 거울로 편다. 'even' 가운데 열 두 번, 'odd' 가운데 열 한 번 */ mirror?: 'even' | 'odd' }
/** 문자 그림 → 버퍼. '.'과 빈칸, 키 값 null은 투명. 키에 없는 문자는 예외. */
export function ascii(art: string | readonly string[], key: AsciiKey, opts: AsciiOpts = {}): PixelBuf {
  const rows = asciiRows(art).map((r) => (opts.mirror ? r + [...r].reverse().slice(opts.mirror === 'odd' ? 1 : 0).join('') : r));
  const half = Math.max(...asciiRows(art).map((r) => r.length));
  const w = opts.mirror ? half * 2 - (opts.mirror === 'odd' ? 1 : 0) : half;
  const buf = createBuf(w, rows.length);
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.' || ch === ' ') return;
    const c = key[ch];
    if (c === undefined) throw new Error(`ASCII 키에 없는 문자 '${ch}' (줄 ${y + 1})`);
    if (c !== null) setPx(buf, opts.flipX ? w - 1 - x : x, y, ink(c));
  }));
  return buf;
}
/** 문자 그림을 버퍼 위에 바로 그린다. mode 'atop'이면 몸 안에만. mirror를 쓸 때는 모든 줄의 길이를 맞춘다. */
export function drawAscii(buf: PixelBuf, x: number, y: number, art: string | readonly string[], key: AsciiKey, opts: AsciiOpts = {}): void {
  blit(buf, ascii(art, key, opts), x, y, { mode: opts.mode });
}

/* ───────────────────────── 명암 ───────────────────────── */

export type Light = readonly [number, number, number];
/** 왼쪽 위 앞에서 오는 빛(정규화). */
export const LIGHT: Light = [-0.51, -0.62, 0.597];
/** 픽셀 중심의 밝기 0~1을 답하는 함수. 0.5가 빛과 직각이다. */
export type Form = (x: number, y: number, light: Light) => number;

const lit = (nx: number, ny: number, nz: number, l: Light): number => (nx * l[0] + ny * l[1] + nz * l[2]) * 0.5 + 0.5;

export const form = {
  /** 방향 없는 일정한 밝기 */
  flat: (v: number): Form => () => v,
  /** 구·달걀. 도형보다 조금 크게 주면 가장자리 어둠이 줄어 납작해진다. */
  sphere: (cx: number, cy: number, rx: number, ry = rx): Form => (x, y, l) => {
    let nx = (x - cx) / rx, ny = (y - cy) / ry;
    const d = nx * nx + ny * ny;
    if (d >= 1) { const k = 1 / Math.sqrt(d); nx *= k; ny *= k; return lit(nx, ny, 0, l); }
    return lit(nx, ny, Math.sqrt(1 - d), l);
  },
  /** 두 점을 잇는 원통. 끝은 둥글다(capsule과 짝). */
  tube: (x0: number, y0: number, x1: number, y1: number, r0: number, r1 = r0): Form => {
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1e-9;
    return (x, y, l) => {
      const t = Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / len));
      const r = Math.max(0.5, r0 + (r1 - r0) * t);
      let nx = (x - x0 - dx * t) / r, ny = (y - y0 - dy * t) / r;
      const d = nx * nx + ny * ny;
      if (d > 1) { nx /= Math.sqrt(d); ny /= Math.sqrt(d); }
      return lit(nx, ny, Math.sqrt(Math.max(0, 1 - d)), l);
    };
  },
  /** 서 있는 원통(기둥·통·몸통). x에서 폭 w */
  column: (x0: number, w: number): Form => (x, _y, l) => { const n = Math.max(-1, Math.min(1, (x - x0) / (w / 2) - 1)); return lit(n, -0.15, Math.sqrt(1 - n * n), l); },
  /** 누운 원통(통나무·칼날). y에서 높이 h */
  barrel: (y0: number, h: number): Form => (_x, y, l) => { const n = Math.max(-1, Math.min(1, (y - y0) / (h / 2) - 1)); return lit(-0.15, n, Math.sqrt(1 - n * n), l); },
  /** 한 점에서 다른 점으로 변하는 밝기 */
  gradient: (x0: number, y0: number, x1: number, y1: number, v0: number, v1: number): Form => {
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1e-9;
    return (x, y) => v0 + (v1 - v0) * Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / len));
  },
  /** 가운데 v0에서 반지름 r의 v1까지(불·빛·구멍) */
  radial: (cx: number, cy: number, rx: number, ry: number, v0: number, v1: number): Form => (x, y) => v0 + (v1 - v0) * Math.min(1, Math.hypot((x - cx) / rx, (y - cy) / ry)),
  /**
   * 임의의 도형을 가장자리부터 width 픽셀 깎아 입체로 만든다(날·보석·돌·머리칼·글자).
   * 안쪽은 평평하다. w,h는 버퍼 크기. sharp이면 깎인 면이 평면(다이아몬드·쇠), 아니면 둥글다.
   */
  bevel: (s: Shape, w: number, h: number, width: number, sharp = false): Form => {
    const d = distanceField(s, w, h);
    const H = new Float64Array(w * h);
    for (let i = 0; i < H.length; i++) { const t = Math.min(1, d[i] / width); H[i] = sharp ? t * width * 0.9 : Math.sqrt(1 - (1 - t) * (1 - t)) * width; }
    const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : H[y * w + x]);
    return (px, py, l) => {
      const x = Math.floor(px), y = Math.floor(py);
      const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) / 8;
      const gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) / 8;
      const k = 1 / Math.sqrt(gx * gx + gy * gy + 1);
      return lit(-gx * k, -gy * k, k, l);
    };
  },
  /** a에 b의 굴곡을 k배로 더한다 */
  add: (a: Form, b: Form, k = 1): Form => (x, y, l) => a(x, y, l) + (b(x, y, l) - 0.5) * k,
} as const;

/** 도형 안쪽 픽셀마다 가장자리까지의 거리(바깥 0). w*h 배열. */
export function distanceField(s: Shape, w: number, h: number): Float64Array {
  const d = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = s(x + 0.5, y + 0.5) ? 1e6 : 0;
  const get = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  const D = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + D, get(x + 1, y - 1) + D);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (d[y * w + x]) d[y * w + x] = Math.min(d[y * w + x], get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + D, get(x - 1, y + 1) + D);
  return d;
}

export interface ShadeOpts {
  mode?: Mode; light?: Light;
  /** 밝기에 더한다(-0.3~0.3). 뒤쪽 부위는 음수 */ bias?: number;
  /** 0.5를 중심으로 명암 폭을 키운다. 기본 1 */ contrast?: number;
  /** 0 무광(천·가죽: 하이라이트 없음) · 0.5 보통 · 1 넓은 하이라이트. 기본 0.5 */ gloss?: number;
  /** 오른쪽 아래 가장자리에 들어오는 반사광 0~1. 기본 0 */ bounce?: number;
  /** 금속처럼 밝고 어두운 띠를 번갈아 낸다 */ metal?: boolean;
  /** 명암 경계를 체크로 섞는 폭 0~1. 기본 0. 큰 면·천·돌에만 조금 */ dither?: number;
  /** 정수 픽셀의 밝기에 더할 무늬(노이즈·결). -0.2~0.2 */ texture?: (x: number, y: number) => number;
  /** 단계 경계값(오름차순). 램프 길이-2개. 기본은 램프 길이에 따라 정해진다 */ cuts?: readonly number[];
  /** 외톨이 픽셀 정리. 기본 true */ tidy?: boolean;
}
const CUTS: Record<number, readonly number[]> = { 2: [], 3: [0.5], 4: [0.46, 0.88], 5: [0.46, 0.86, 0.975], 6: [0.27, 0.53, 0.86, 0.975] };
const metalCurve = (v: number): number => (v < 0.3 ? 0.2 + v * 0.4 : v < 0.46 ? 0.7 : v < 0.62 ? 0.4 : v < 0.8 ? 0.7 : v < 0.93 ? 0.93 : 1);

/**
 * 도형을 form의 밝기로 램프 칸에 양자화해 칠한다(램프 1번부터). 명암은 매끈한 덩어리로 나뉘고 외톨이 픽셀은 이웃에 붙는다.
 * 예: shade(b, shape.ellipse(16,18,12,11), RAMPS.tomato, form.sphere(16,18,12,11), { bounce: 0.6 })
 */
export function shade(buf: PixelBuf, s: Shape, ramp: Ramp, f: Form, opts: ShadeOpts = {}): void {
  const n = ramp.length;
  noteRamp(buf, ramp);
  const light = opts.light ?? LIGHT, bias = opts.bias ?? 0, con = opts.contrast ?? 1, gloss = opts.gloss ?? 0.5, bounce = opts.bounce ?? 0, dither = opts.dither ?? 0;
  const base = opts.cuts ?? CUTS[Math.min(6, n)] ?? CUTS[6];
  const cuts = base.slice();
  // 광택이 하이라이트 넓이를 정한다. 4단 램프에는 하이라이트 칸이 없다.
  if (!opts.cuts && n >= 5) cuts[cuts.length - 1] = gloss <= 0 ? 9 : 1.0 - 0.05 * gloss;
  const [x0, y0, x1, y1] = span(buf, s), w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  const idx = new Int8Array(w * h).fill(-1);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!s(x + 0.5, y + 0.5)) continue;
      let v = f(x + 0.5, y + 0.5, light);
      if (opts.metal) v = metalCurve(v);
      const raw = v;
      v = (v - 0.5) * con + 0.5 + bias;
      if (opts.texture) v += opts.texture(x, y);
      if (dither) v += ((x + y) & 1 ? 0.5 : -0.5) * dither * 0.16;
      let k = 0;
      while (k < cuts.length && v >= cuts[k]) k++;
      if (bounce > 0 && raw < 0.1 + 0.1 * bounce && k === 0) k = 1;
      idx[(y - y0) * w + x - x0] = k + 1;
    }
  if (opts.tidy ?? true) tidyIndex(idx, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = idx[y * w + x]; if (k > 0) blendPx(buf, x0 + x, y0 + y, ramp[Math.min(n - 1, k)], opts.mode); }
}
/** 8방향에 같은 칸이 없는 외톨이를 가장 흔한 이웃으로 바꾼다. */
function tidyIndex(idx: Int8Array, w: number, h: number): void {
  const src = idx.slice();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const me = src[y * w + x];
      if (me < 0 || (x > 0 && src[y * w + x - 1] === me) || (x < w - 1 && src[y * w + x + 1] === me)) continue;
      const count = new Map<number, number>();
      let same = false;
      for (let j = -1; j <= 1 && !same; j++)
        for (let i = -1; i <= 1; i++) {
          if ((!i && !j) || x + i < 0 || y + j < 0 || x + i >= w || y + j >= h) continue;
          const o = src[(y + j) * w + x + i];
          if (o === me) { same = true; break; }
          if (o >= 0) count.set(o, (count.get(o) ?? 0) + (i && j ? 1 : 2));
        }
      if (same || count.size === 0) continue;
      // 가장 밝은 칸의 한 점짜리 하이라이트는 일부러 둔 것으로 본다.
      const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0][0];
      if (me - best < 2) idx[y * w + x] = best;
    }
}

/** 구 명암 타원. shade + shape.ellipse + form.sphere */
export const ball = (buf: PixelBuf, cx: number, cy: number, rx: number, ry: number, ramp: Ramp, opts?: ShadeOpts): void =>
  shade(buf, shape.ellipse(cx, cy, rx, ry), ramp, form.sphere(cx, cy, rx, ry), opts);
/** 원통 명암 막대(팔다리·자루). 반지름. */
export const tube = (buf: PixelBuf, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, ramp: Ramp, opts?: ShadeOpts): void =>
  shade(buf, shape.capsule(x0, y0, x1, y1, r0, r1), ramp, form.tube(x0, y0, x1, y1, r0, r1), opts);
/** 굵기가 변하는 곡선 막대(덩굴·꼬리). 조절점은 모서리 좌표, 굵기는 지름. */
export function tubeCurve(buf: PixelBuf, ctrl: readonly Pt[], w0: number, w1: number, ramp: Ramp, opts?: ShadeOpts, n = 16): void {
  const pts = bezier(ctrl, n);
  for (let i = 1; i < pts.length; i++) tube(buf, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], (w0 + ((w1 - w0) * (i - 1)) / n) / 2, (w0 + ((w1 - w0) * i) / n) / 2, ramp, { tidy: false, ...opts });
}
/**
 * 3/4 시점 상자. (x,y)는 왼쪽 위 정수 픽셀, h는 윗면을 포함한 전체 높이, top은 윗면 높이.
 * 윗면 LIGHT, 앞면 BASE, 오른쪽 1열과 아래 1줄 SHADE, 윗면 앞모서리에 SHINE 한 줄. 무늬는 위에 덧그린다.
 */
export function block(buf: PixelBuf, x: number, y: number, w: number, h: number, top: number, ramp: Ramp, opts: { edge?: boolean; texture?: (x: number, y: number) => number } = {}): void {
  noteRamp(buf, ramp);
  const n = ramp.length, at = (k: number): number => ramp[Math.min(n - 1, Math.max(1, n >= 6 ? k : k - 1))];
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let k = j < top ? 4 : 3;
      if (j >= top && (i === w - 1 || j === h - 1)) k = 2;
      if (j < top && i === w - 1) k = 3;
      if (j >= top && j === h - 1 && i === w - 1) k = 1;
      if ((opts.edge ?? true) && top > 0 && j === top - 1 && i < w - 1) k = 5;
      if (opts.texture) k += Math.round(opts.texture(x + i, y + j));
      setPx(buf, x + i, y + j, at(k));
    }
}

const rampAt = (buf: PixelBuf, c: number, extra?: readonly Ramp[]): [Ramp, number] | null => {
  for (const list of [extra ?? [], rampsOf(buf)]) for (const r of list) { const i = r.lastIndexOf(c); if (i >= 1) return [r, i]; }
  return null;
};
/** 이미 그려진 픽셀을 제 램프에서 n칸 어둡게(-)·밝게(+) 옮긴다. 턱 아래 그늘, 겹친 팔의 그림자, 홈. 램프를 모르는 색은 명도만 바꾼다. */
export function stepTones(buf: PixelBuf, s: Shape, n: number, opts: { ramps?: readonly Ramp[] } = {}): void {
  const [x0, y0, x1, y1] = span(buf, s);
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!s(x + 0.5, y + 0.5)) continue;
      const c = getPx(buf, x, y);
      if (c === 0) continue;
      const hit = rampAt(buf, c, opts.ramps);
      setPx(buf, x, y, hit ? hit[0][Math.min(hit[0].length - 1, Math.max(1, hit[1] + n))] : shiftColor(c, { l: n * 0.09 }));
    }
}

/* ───────────────────────── 외곽선·빛 ───────────────────────── */

export interface OutlineOpts {
  /** 정해진 색. 없으면 닿은 색의 램프 0번(모르면 어둡게 계산)을 픽셀마다 고른다 */ color?: Ink;
  /** outside 바깥 1픽셀(기본) · inside 가장자리 픽셀을 덮는다(타일·작은 아이콘) */ side?: 'outside' | 'inside';
  /** 대각선까지 막아 두껍게 */ diag?: boolean;
  /** 안쪽 오른쪽·아래 가장자리를 램프에서 n칸 어둡게. 덩어리감을 더한다 */ inner?: number;
  /** 빛 받는 왼쪽 위 외곽선을 한 칸 밝게(부드러운 인상). 배경이 어두우면 쓰지 않는다 */ soft?: boolean;
  /** 이 도형 안에는 외곽선을 긋지 않는다(땅에 붙는 발밑 등) */ skip?: Shape;
  /** 색을 고를 때 먼저 볼 램프 */ ramps?: readonly Ramp[];
}
const N4: readonly Pt[] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const N8: readonly Pt[] = [...N4, [1, 1], [-1, 1], [1, -1], [-1, -1]];

/** 1픽셀 외곽선. 바깥에 그리므로 버퍼에 1픽셀 여백이 있어야 한다. 반투명 픽셀(알파 128 미만)에는 두르지 않는다. */
export function outline(buf: PixelBuf, opts: OutlineOpts = {}): PixelBuf {
  const src = cloneBuf(buf), near = opts.diag ? N8 : N4, fixed = opts.color === undefined ? null : ink(opts.color);
  const colorFor = (c: number, light: boolean): number => {
    if (fixed !== null) return fixed;
    const hit = rampAt(src, c, opts.ramps);
    if (hit) return hit[0][light && hit[0].length > 4 ? 1 : 0];
    const l = outlineInkOf(c);
    return light ? mix(l, c, 0.35) : l;
  };
  if (opts.inner)
    stepTones(buf, (px, py) => { const x = Math.floor(px), y = Math.floor(py); return solid(src, x, y) && (!solid(src, x + 1, y) || !solid(src, x, y + 1)); }, -opts.inner, opts);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      if (opts.skip && opts.skip(x + 0.5, y + 0.5)) continue;
      if (opts.side === 'inside') {
        if (solid(src, x, y) && near.some(([i, j]) => !solid(src, x + i, y + j))) setPx(buf, x, y, colorFor(getPx(src, x, y), false));
        continue;
      }
      if (solid(src, x, y)) continue;
      // 닿은 색 중 가장 어두운 색의 외곽선을 쓴다. 왼쪽 위로만 열린 변은 soft일 때 밝다.
      let best = 0, bestL = 1e9, lower = false, upper = false;
      for (const [i, j] of near) {
        if (!solid(src, x + i, y + j)) continue;
        if (j > 0 || i > 0) lower = true; else upper = true;
        const c = getPx(src, x + i, y + j), l = redOf(c) * 2 + greenOf(c) * 3 + blueOf(c);
        if (l < bestL) { bestL = l; best = c; }
      }
      if (best !== 0) setPx(buf, x, y, colorFor(best, !!opts.soft && lower && !upper));
    }
  return buf;
}

export interface RimOpts { /** 빛이 오는 쪽. 기본 오른쪽 아래 [1, 0.4](뒤에서 오는 반사광) */ dir?: Pt; /** 0~1. 기본 1 */ strength?: number; /** 이 안에서만 */ clip?: Shape }
/** 빛 쪽으로 열린 가장자리 픽셀을 물들인다. outline보다 먼저 부른다. */
export function rimLight(buf: PixelBuf, c: Ink, opts: RimOpts = {}): void {
  const [dx, dy] = opts.dir ?? [1, 0.4], src = cloneBuf(buf), v = ink(c), t = opts.strength ?? 1;
  const ix = Math.abs(dx) > 0.38 ? Math.sign(dx) : 0, iy = Math.abs(dy) > 0.38 ? Math.sign(dy) : 0;
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++)
      if (solid(src, x, y) && (!opts.clip || opts.clip(x + 0.5, y + 0.5)) && !solid(src, x + ix, y + iy) && (ix === 0 || iy === 0 || !solid(src, x + ix, y) || !solid(src, x, y + iy)))
        setPx(buf, x, y, mix(getPx(src, x, y), v, t));
}
/** 그려진 것 둘레에 계단식 후광을 뒤에 깐다. only를 주면 그 색들만 빛난다. */
export function glow(buf: PixelBuf, c: Ink, opts: { radius?: number; /** 가장 안쪽 불투명도 0~1 */ strength?: number; only?: readonly Ink[]; mode?: 'under' | 'add' | 'screen' } = {}): void {
  const r = opts.radius ?? 3, a = opts.strength ?? 0.5, only = opts.only?.map((o) => ink(o)), src = cloneBuf(buf);
  const reach = Math.ceil(r), dist = new Float32Array(src.w * src.h).fill(1e9);
  const source = (x: number, y: number): boolean => { const v = getPx(src, x, y); return alphaOf(v) >= 128 && (!only || only.includes(v)); };
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      if (!source(x, y)) continue;
      dist[y * src.w + x] = 0;
      if (source(x - 1, y) && source(x + 1, y) && source(x, y - 1) && source(x, y + 1)) continue;
      for (let j = Math.max(-reach, -y); j <= reach && y + j < src.h; j++)
        for (let i = Math.max(-reach, -x); i <= reach && x + i < src.w; i++) { const k = (y + j) * src.w + x + i, d = Math.sqrt(i * i + j * j); if (d < dist[k]) dist[k] = d; }
    }
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const d = dist[y * src.w + x];
      if (d > 0 && d <= r + 0.3) blendPx(buf, x, y, alpha(c, a * (1 - (Math.ceil(d - 0.3) - 1) / r)), opts.mode ?? 'under');
    }
}
/** 빛나는 점: 밝은 중심과 십자 번짐. 눈빛·불티·룬. r은 번짐 길이 */
export function glowPx(buf: PixelBuf, x: number, y: number, c: Ink, r = 1, core: Ink = mix(c, M('cream'), 0.6)): void {
  for (let i = r; i >= 1; i--) for (const [dx, dy] of N4) blendPx(buf, x + dx * i, y + dy * i, alpha(c, 0.75 - (0.5 * (i - 1)) / r), 'over');
  blendPx(buf, x, y, ink(core));
}
/** 네 갈래 반짝임. size 0이면 점, 1 이상이면 가지 길이 */
export function sparkle(buf: PixelBuf, x: number, y: number, size: number, c: Ink, core: Ink = M('cream')): void {
  for (let i = 1; i <= size; i++) for (const [dx, dy] of N4) blendPx(buf, x + dx * i, y + dy * i, i < size || size === 1 ? ink(c) : alpha(c, 0.6));
  blendPx(buf, x, y, ink(core));
}
/** 바닥 그림자 타원을 뒤에 깐다. */
export function shadow(buf: PixelBuf, cx: number, cy: number, rx: number, ry: number, a = 0.35, c: Ink = M('ink')): void {
  paint(buf, shape.ellipse(cx, cy, rx, ry), alpha(c, a), { mode: 'under' });
}

/* ───────────────────────── 변형 ───────────────────────── */

export function flipX(src: PixelBuf): PixelBuf { const out = derive(src, src.w, src.h); blit(out, src, 0, 0, { flipX: true }); return out; }
export function flipY(src: PixelBuf): PixelBuf { const out = derive(src, src.w, src.h); blit(out, src, 0, 0, { flipY: true }); return out; }
/** 시계 방향 90도 × n. 손실이 없다. */
export function turn90(src: PixelBuf, n = 1): PixelBuf {
  const k = ((n % 4) + 4) % 4;
  if (k === 0) return cloneBuf(src);
  const out = derive(src, k === 2 ? src.w : src.h, k === 2 ? src.h : src.w);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const v = getPx(src, x, y);
      if (k === 1) setPx(out, src.h - 1 - y, x, v); else if (k === 2) setPx(out, src.w - 1 - x, src.h - 1 - y, v); else setPx(out, y, src.w - 1 - x, v);
    }
  return out;
}
/** 정수 배 확대(최근접). */
export function upscale(src: PixelBuf, k: number): PixelBuf {
  const out = derive(src, src.w * k, src.h * k);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) setPx(out, x, y, getPx(src, Math.floor(x / k), Math.floor(y / k)));
  return out;
}
/** 모서리를 살리는 3배 확대(scale3x). 회전의 밑그림이다. */
export function scale3x(src: PixelBuf): PixelBuf {
  const out = derive(src, src.w * 3, src.h * 3);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const p = (i: number, j: number): number => getPx(src, x + i, y + j);
      const a = p(-1, -1), b = p(0, -1), c = p(1, -1), d = p(-1, 0), e = p(0, 0), f = p(1, 0), g = p(-1, 1), h = p(0, 1), i = p(1, 1);
      const db = d === b && d !== h && b !== f, bf = b === f && b !== d && f !== h, hd = h === d && h !== f && d !== b, fh = f === h && f !== b && h !== d;
      const cell = [db ? d : e, (db && e !== c) || (bf && e !== a) ? b : e, bf ? f : e, (hd && e !== a) || (db && e !== g) ? d : e, e, (bf && e !== i) || (fh && e !== c) ? f : e, hd ? d : e, (fh && e !== g) || (hd && e !== i) ? h : e, fh ? f : e];
      for (let k = 0; k < 9; k++) setPx(out, x * 3 + (k % 3), y * 3 + Math.floor(k / 3), cell[k]);
    }
  return out;
}

export interface RotateOpts { /** 회전축(원본, 모서리 좌표). 기본 가운데 */ px?: number; py?: number; /** 결과 크기. 기본은 어떤 각도에서도 잘리지 않는 홀수 정사각 */ w?: number; h?: number; /** 결과에서 축이 놓일 곳. 기본 결과의 가운데 */ ox?: number; oy?: number; /** 가로·세로 배율(회전 전에 적용) */ sx?: number; sy?: number }
/**
 * rotsprite 방식 회전(3배 확대 → 회전 → 다수결 축소). 양수는 시계 방향. 원본 색만 쓴다.
 * 1픽셀 외곽선이 끊기지 않게 외곽선은 회전한 뒤에 두른다. 프레임마다 ox,oy가 같으므로 손 위치를 맞추기 쉽다.
 */
export function rotate(src: PixelBuf, rad: number, opts: RotateOpts = {}): PixelBuf {
  const px = opts.px ?? src.w / 2, py = opts.py ?? src.h / 2, kx = opts.sx ?? 1, ky = opts.sy ?? 1;
  const reach = Math.ceil(Math.max(Math.hypot(px * kx, py * ky), Math.hypot((src.w - px) * kx, py * ky), Math.hypot(px * kx, (src.h - py) * ky), Math.hypot((src.w - px) * kx, (src.h - py) * ky)));
  const w = opts.w ?? reach * 2 + 1, h = opts.h ?? reach * 2 + 1, ox = opts.ox ?? w / 2, oy = opts.oy ?? h / 2;
  const out = derive(src, w, h), big = scale3x(src), c = Math.cos(rad), s = Math.sin(rad);
  const cols = new Array<number>(9).fill(0), cnt = new Array<number>(9).fill(0);
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const qx = x + 0.5 - ox, qy = y + 0.5 - oy, mx = px + (qx * c + qy * s) / kx, my = py + (qy * c - qx * s) / ky;
      if (mx < -2 / kx || my < -2 / ky || mx > src.w + 2 / kx || my > src.h + 2 / ky) continue;
      let opaque = 0, kinds = 0;
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 3; i++) {
          const dx = qx + (i - 1) / 3, dy = qy + (j - 1) / 3;
          const v = getPx(big, Math.floor((px + (dx * c + dy * s) / kx) * 3), Math.floor((py + (dy * c - dx * s) / ky) * 3));
          if (v === 0) continue;
          opaque++;
          let k = 0;
          while (k < kinds && cols[k] !== v) k++;
          if (k === kinds) { cols[kinds] = v; cnt[kinds++] = 0; }
          cnt[k] += i === 1 && j === 1 ? 1.5 : 1;
        }
      if (opaque < 4) continue;
      let best = 0;
      for (let k = 1; k < kinds; k++) if (cnt[k] > cnt[best]) best = k;
      setPx(out, x, y, cols[best]);
    }
  return out;
}
/** 같은 크기에서 기준점(모서리 좌표, 보통 발밑)을 두고 늘이고 줄인다(최근접). 부피를 지키려면 sy = 1/sx. 외곽선 앞에서 쓴다. */
export function stretch(src: PixelBuf, sx: number, sy: number, ax = src.w / 2, ay = src.h): PixelBuf {
  const out = derive(src, src.w, src.h);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) setPx(out, x, y, getPx(src, Math.floor(ax + (x + 0.5 - ax) / sx), Math.floor(ay + (y + 0.5 - ay) / sy)));
  return out;
}
/** 줄마다 dx(y)픽셀 민다(펄럭임·기울기·유령). dx는 정수로 반올림한다. 넓이는 그대로다. */
export function rowShift(src: PixelBuf, dx: (y: number) => number): PixelBuf {
  const out = derive(src, src.w, src.h);
  for (let y = 0; y < src.h; y++) { const k = Math.round(dx(y)); for (let x = 0; x < src.w; x++) setPx(out, x, y, getPx(src, x - k, y)); }
  return out;
}
/** 아래 기준선 ay를 두고 위쪽이 amount 픽셀(꼭대기 기준) 기운다. */
export const lean = (src: PixelBuf, amount: number, ay = src.h): PixelBuf => rowShift(src, (y) => (amount * (ay - y)) / Math.max(1, ay));

/* ───────────────────────── 색 바꾸기 ───────────────────────── */

/** 색을 일대일로 바꾼 새 버퍼. */
export function swapColors(src: PixelBuf, pairs: readonly (readonly [Ink, Ink])[]): PixelBuf {
  const map = new Map(pairs.map(([a, b]) => [ink(a), ink(b)]));
  return mapColors(src, (v) => map.get(v) ?? v);
}
/** 램프를 통째로 바꾼 새 버퍼. 외곽선 칸도 바뀐다. 길이가 다르면 비율로 맞춘다. */
export function swapRamp(src: PixelBuf, from: Ramp, to: Ramp): PixelBuf {
  const out = swapColors(src, from.map((c, i) => [c, to[Math.round((i * (to.length - 1)) / Math.max(1, from.length - 1))]] as const));
  noteRamp(out, to);
  return out;
}
/** 투명하지 않은 픽셀마다 fn을 적용한 새 버퍼. 0을 돌려주면 지운다. */
export function mapColors(src: PixelBuf, fn: (v: number, x: number, y: number) => number): PixelBuf {
  const out = derive(src, src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const v = getPx(src, x, y); if (v !== 0) setPx(out, x, y, fn(v, x, y)); }
  return out;
}
/** 색 쪽으로 t만큼 물들인다. t=1이면 실루엣(피격 번쩍임). */
export const tint = (src: PixelBuf, c: Ink, t: number): PixelBuf => mapColors(src, (v) => mix(v, alpha(c, alphaOf(v) / 255), t));
/** 전체 불투명도를 곱한다. */
export const fade = (src: PixelBuf, a: number): PixelBuf => mapColors(src, (v) => alpha(v, (alphaOf(v) / 255) * a));
/** 회색조 + 어둡게(잠김 아이콘). */
export const desaturate = (src: PixelBuf, keep = 0, l = 0): PixelBuf => mapColors(src, (v) => shiftColor(v, { c: keep, l }));
/** 녹아 사라짐. t 0~1. 작은 덩어리 단위로 지운다. */
export function dissolve(src: PixelBuf, t: number, seed = 1, cell = 2): PixelBuf {
  return mapColors(src, (v, x, y) => (hash2(Math.floor(x / cell), Math.floor(y / cell), seed) * 0.7 + hash2(x, y, seed + 9) * 0.3 < t ? 0 : v));
}

/* ───────────────────────── 노이즈 ───────────────────────── */

/** 정수 좌표와 시드의 0~1 난수(순수 함수). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(Math.floor(x) ^ 0x27d4eb2d, 0x9e3779b1) ^ Math.imul(Math.floor(y) ^ 0x165667b1, 0x85ebca6b) ^ Math.imul(seed | 0, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** 부드러운 값 노이즈 0~1. period를 주면 그 칸 수마다 이어진다(타일: 16픽셀 타일에 scale 4면 period 4). */
export function noise2(x: number, y: number, seed = 0, period = 0): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const w = (n: number): number => (period ? ((n % period) + period) % period : n);
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(w(x0), w(y0), seed), b = hash2(w(x0 + 1), w(y0), seed), c = hash2(w(x0), w(y0 + 1), seed), d = hash2(w(x0 + 1), w(y0 + 1), seed);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
/** 겹친 노이즈 0~1. */
export function fbm(x: number, y: number, seed = 0, octaves = 3, period = 0): number {
  let sum = 0, amp = 0.5, total = 0, f = 1;
  for (let i = 0; i < octaves; i++) { sum += noise2(x * f, y * f, seed + i * 31, period ? period * f : 0) * amp; total += amp; amp *= 0.5; f *= 2; }
  return sum / total;
}
/** shade의 texture에 넣는 노이즈. scale은 덩어리 픽셀 크기, k는 세기(0.1~0.3). */
export const noiseTexture = (seed: number, scale = 4, k = 0.2, period = 0) => (x: number, y: number): number => (fbm(x / scale, y / scale, seed, 2, period) - 0.5) * 2 * k;
/** 도형 안 이미 그려진 픽셀 일부를 램프에서 n칸 옮긴다(흙·돌·천의 얼룩). density 0~1, size는 덩어리 크기. */
export function speckle(buf: PixelBuf, s: Shape, n: number, opts: { density?: number; seed?: number; size?: number } = {}): void {
  const { density = 0.1, seed = 1, size = 1 } = opts;
  stepTones(buf, shape.and(s, (x, y) => hash2(Math.floor(x / size), Math.floor(y / size), seed) < density), n);
}
