// 소품·벽·로비가 함께 쓰는 부품 그리기: 돌 상자, 벽돌, 원통, 기둥, 바위, 수정, 불, 잎, 책, 병, 초, 해골, 톱니, 천, 사슬.
// 모든 함수는 외곽선을 두르지 않는다. 마지막에 finish()가 외곽선과 바닥 그림자를 한 번에 낸다.

import type { PixelBuf } from '@/core/contracts';
import {
  alpha, ball, blendPx, blit, bounds, createBuf, dot, drawAscii, ellipse, form, getPx, hash2, line, M, mix, noise2, noteRamp, outline, paint, poly, RAMPS, rect, setPx, shade, shadow, shape, solid, stepTones, strokeShape, T, tube, type Ink, type Pt, type Ramp, type Shape,
} from '../core';

/** 램프 칸(1~5). 범위를 넘으면 끝으로 */
export const tone = (r: Ramp, k: number): number => r[Math.max(1, Math.min(r.length - 1, Math.round(k)))];

export interface FinishOpts { /** 바닥 그림자 반폭. 0이면 없음. 기본은 그림 폭에서 잰다 */ shadow?: number; cx?: number; /** 바닥선(픽셀 y, 기본 맨 아래-2) */ ground?: number; color?: Ink }
/** 외곽선 한 번과 바닥 그림자. 그림자는 빛 반대(오른쪽)로 조금 밀린다. */
export function finish(b: PixelBuf, o: FinishOpts = {}): PixelBuf {
  outline(b, o.color !== undefined ? { color: o.color } : {});
  if (o.shadow !== 0) {
    const bx = bounds(b);
    if (bx) {
      const g = o.ground ?? Math.min(b.h - 2, bx.y + bx.h - 1);
      // 바닥에 닿는 폭: 아래 6줄에서 잰다
      let x0 = b.w, x1 = 0;
      for (let y = Math.max(0, g - 5); y <= g && y < b.h; y++) for (let x = 0; x < b.w; x++) if (solid(b, x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      const cx = o.cx ?? (x0 + x1 + 1) / 2, rx = o.shadow ?? Math.max(3, (x1 - x0 + 1) / 2 + 1);
      shadow(b, cx + 1.5, g - 0.2, rx + 0.5, Math.min(5, 1.4 + rx * 0.16), 0.36);
    }
  }
  return b;
}

/** 벽돌·돌 쌓기. 줄마다 어긋난다. */
export function masonry(b: PixelBuf, x: number, y: number, w: number, h: number, ramp: Ramp, seed = 1, bw = 8, bh = 5, base = 3): void {
  noteRamp(b, ramp);
  for (let j = 0; j < h; j++) {
    const row = Math.floor(j / bh), jy = j % bh, off = (row & 1 ? bw >> 1 : 0) + Math.floor(hash2(row, 3, seed) * 3);
    for (let i = 0; i < w; i++) {
      const k = Math.floor((i + off) / bw), ix = (i + off) % bw, r = hash2(k, row, seed);
      let t = base + (r < 0.2 ? -1 : r > 0.88 ? 1 : 0);
      if (jy === bh - 1 || ix === bw - 1) t = base - 2;
      else if (jy === 0) t += 1;
      else if (ix === bw - 2 && r < 0.5) t -= 1;
      if (i === w - 1) t = Math.min(t, base - 1);
      if (hash2(x + i, y + j, seed + 4) < 0.02) t -= 1;
      setPx(b, x + i, y + j, tone(ramp, t));
    }
  }
}
export interface BoxOpts { seed?: number; /** 앞면 무늬 */ face?: 'plain' | 'brick' | 'plank' | 'panel'; bw?: number; bh?: number; /** 윗면 명도 */ topTone?: number }
/** 3/4 상자. (x,y) 왼쪽 위, h는 윗면 포함 전체 높이, top은 윗면 높이. */
export function box(b: PixelBuf, x: number, y: number, w: number, h: number, top: number, ramp: Ramp, o: BoxOpts = {}): void {
  noteRamp(b, ramp);
  const seed = o.seed ?? 1, tt = o.topTone ?? 4;
  for (let j = 0; j < top; j++) for (let i = 0; i < w; i++) {
    let t = tt;
    if (i === w - 1 || (j === 0 && i > w * 0.6)) t--;
    if (hash2(x + i, y + j, seed) < 0.05) t--;
    if (j === top - 1 && i < w - 1 && hash2(i >> 1, j, seed + 2) < 0.8) t = tt + 1;
    setPx(b, x + i, y + j, tone(ramp, t));
  }
  const fy = y + top, fh = h - top;
  if (o.face === 'brick') { masonry(b, x, fy, w, fh, ramp, seed, o.bw ?? 7, o.bh ?? 4); }
  else for (let j = 0; j < fh; j++) for (let i = 0; i < w; i++) {
    let t = 3;
    if (o.face === 'plank') { const k = Math.floor(j / (o.bh ?? 4)), jy = j % (o.bh ?? 4); t = jy === (o.bh ?? 4) - 1 ? 1 : jy === 0 ? 4 : 3; if (hash2(Math.floor((i + k * 5) / 5), j, seed) < 0.16) t--; }
    if (i === w - 1) t = Math.min(t, 2); if (j === fh - 1) t = Math.min(t, 2);
    if (i === 0 && t === 3) t = 4;
    if (j === 0 && top > 0) t = Math.min(t, 2);
    if (o.face !== 'plank' && hash2(x + i, fy + j, seed + 7) < 0.035) t--;
    if (i === w - 1 && j === fh - 1) t = 1;
    setPx(b, x + i, fy + j, tone(ramp, t));
  }
  if (o.face === 'panel' && w > 8 && fh > 6) {
    const X = x + 2, Y = fy + 2, W = w - 4, H = fh - 4;
    rect(b, X, Y, W, 1, tone(ramp, 1)); rect(b, X, Y, 1, H, tone(ramp, 1)); rect(b, X, Y + H - 1, W, 1, tone(ramp, 4)); rect(b, X + W - 1, Y, 1, H, tone(ramp, 4));
    rect(b, X + 1, Y + 1, W - 2, H - 2, tone(ramp, 2));
  }
}
/** 판자 묶음(가로 또는 세로) */
export function planks(b: PixelBuf, x: number, y: number, w: number, h: number, ramp: Ramp, o: { size?: number; vertical?: boolean; seed?: number; base?: number } = {}): void {
  noteRamp(b, ramp);
  const s = o.size ?? 4, seed = o.seed ?? 1, bs = o.base ?? 3;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = o.vertical ? i : j, c = o.vertical ? j : i, k = Math.floor(a / s), m = a % s;
    let t = bs + (hash2(k, 1, seed) < 0.3 ? -1 : 0);
    if (m === s - 1) t = bs - 2; else if (m === 0) t = bs + 1;
    else if (hash2(Math.floor((c + k * 7) / 6), a, seed) < 0.2) t--;
    setPx(b, x + i, y + j, tone(ramp, t));
  }
}
export interface CylOpts { cap?: number; capTone?: number; hollow?: Ink; bands?: readonly number[]; band?: Ramp; foot?: number; texture?: (x: number, y: number) => number; metal?: boolean; /** 위가 좁다(+)·넓다(-) 픽셀 */ taper?: number }
/** 세운 원통. cx 중심, y 윗면 꼭대기, w 폭, h 전체 높이. cap은 윗면 타원의 세로 반지름. */
export function cyl(b: PixelBuf, cx: number, y: number, w: number, h: number, ramp: Ramp, o: CylOpts = {}): void {
  const ry = o.cap ?? Math.max(1.5, w * 0.16), foot = o.foot ?? ry * 0.7, tp = o.taper ?? 0, r = w / 2;
  const half = (py: number): number => r - tp * (1 - (py - y) / h);
  const body: Shape = (px, py) => {
    if (py < y + ry) return false;
    const hw = half(py), n = (px - cx) / hw;
    return Math.abs(n) <= 1 && py <= y + h - foot + foot * Math.sqrt(Math.max(0, 1 - n * n));
  };
  body.box = [cx - r, y, cx + r, y + h + 1];
  shade(b, body, ramp, (px, py, l) => form.column(cx - half(py), half(py) * 2)(px, py, l), { gloss: 0.2, texture: o.texture, metal: o.metal });
  const rt = half(y + ry);
  for (const at of o.bands ?? []) {
    const bandShape = (px: number, py: number): boolean => { const hw = half(py) + 0.6, n = (px - cx) / hw; if (Math.abs(n) > 1) return false; const c = y + at + foot * Math.sqrt(Math.max(0, 1 - n * n)); return py >= c && py < c + 2; };
    shade(b, bandShape, o.band ?? ramp, form.column(cx - r, w), { metal: true });
  }
  if (ry > 0) {
    paint(b, shape.ellipse(cx, y + ry, rt, ry), tone(ramp, o.capTone ?? 4));
    noteRamp(b, ramp);
    // 앞모서리 빛
    paint(b, shape.sub(shape.ellipse(cx, y + ry, rt, ry), shape.ellipse(cx, y + ry - 1, rt, ry)), tone(ramp, (o.capTone ?? 4) + 1));
    if (o.hollow !== undefined) { paint(b, shape.ellipse(cx, y + ry + 0.2, rt - 1.5, Math.max(0.8, ry - 1)), o.hollow); }
  }
}
/** 주춧돌과 머리가 있는 기둥. by는 바닥 y. */
export function column(b: PixelBuf, cx: number, by: number, w: number, h: number, ramp: Ramp, o: { flutes?: boolean; broken?: boolean; seed?: number } = {}): void {
  const seed = o.seed ?? 1, x = Math.round(cx - w / 2);
  box(b, x - 2, by - 5, w + 4, 5, 1, ramp, { seed });
  box(b, x - 1, by - 7, w + 2, 3, 1, ramp, { seed });
  const top = by - h;
  shade(b, shape.rect(x, top + 4, w, h - 10), ramp, form.column(x, w), { gloss: 0.1 });
  if (o.flutes ?? true) for (let i = 1; i < w - 1; i += 3) stepTones(b, shape.rect(x + i, top + 4, 1, h - 11), -1);
  for (let k = 0; k < 4; k++) if (hash2(k, 2, seed) < 0.6) { const cy = top + 8 + Math.floor(hash2(k, 1, seed) * (h - 20)); for (let i = 0; i < w; i++) if (hash2(i, k, seed) < 0.7) stepTones(b, shape.rect(x + i, cy + Math.floor(hash2(i >> 2, k, seed + 3) * 2), 1, 1), -1); }
  if (o.broken) { for (let i = 0; i < w; i++) { const d = Math.floor(hash2(i >> 1, 9, seed) * 6 + (i / w) * 5); for (let j = 0; j < d; j++) setPx(b, x + i, top + 4 + j, 0); if (hash2(i, 3, seed) < 0.8) setPx(b, x + i, top + 4 + d, tone(ramp, 4)); } }
  else { box(b, x - 1, top + 3, w + 2, 3, 0, ramp, { seed }); box(b, x - 3, top, w + 6, 5, 2, ramp, { seed }); }
}
/** 각진 바위. 왼쪽 위 밝은 면, 가운데 면, 오른쪽 아래 어두운 면. by는 바닥 y */
export function rock(b: PixelBuf, cx: number, by: number, w: number, h: number, ramp: Ramp, seed = 1): void {
  noteRamp(b, ramp);
  const r = (k: number): number => hash2(k, 17, seed) - 0.5, x0 = cx - w / 2, x1 = cx + w / 2, top = by - h;
  const hull: Pt[] = [[x0, by - 1], [x0 + w * (0.03 + 0.06 * (r(1) + 0.5)), by - h * (0.45 + r(2) * 0.2)], [x0 + w * (0.22 + r(3) * 0.14), top + h * (0.1 + 0.1 * r(4))], [cx + w * (0.06 + r(5) * 0.2), top], [x1 - w * (0.14 + r(6) * 0.1), top + h * (0.22 + r(7) * 0.2)], [x1, by - h * (0.28 + r(8) * 0.2)], [x1 - w * 0.06, by - 1], [cx + w * 0.2, by], [cx - w * 0.25, by]];
  const s = shape.poly(hull), ridge: Pt = [cx + w * (r(9) * 0.2 - 0.02), top + h * (0.42 + r(10) * 0.14)];
  paint(b, s, tone(ramp, 3));
  const inside = (p: Pt[], k: number): void => paint(b, shape.and(s, shape.poly(p)), tone(ramp, k));
  inside([hull[1], hull[2], hull[3], ridge], 4);
  inside([hull[3], hull[4], hull[5], ridge], 3);
  inside([hull[5], hull[6], hull[7], ridge], 2);
  inside([hull[7], hull[8], [ridge[0] - w * 0.05, ridge[1]], ridge], 2);
  inside([hull[0], hull[1], ridge, hull[8]], 3);
  // 위 모서리 빛과 바닥 그늘, 흠
  for (let y = Math.floor(top) - 1; y <= by; y++) for (let x = Math.floor(x0) - 1; x <= x1 + 1; x++) {
    if (!s(x + 0.5, y + 0.5)) continue;
    if (!s(x + 0.5, y - 0.5) && x < cx + w * 0.15) setPx(b, x, y, tone(ramp, 5));
    if (y >= by - 1.5 && hash2(x, 1, seed) < 0.8) setPx(b, x, y, tone(ramp, 1));
    else if (hash2(x, y, seed + 3) < 0.04) stepTones(b, shape.rect(x, y, 1, 1), -1);
  }
  // 큰 바위는 면마다 결을 준다
  if (w > 34) for (let y = Math.floor(top); y < by; y++) for (let x = Math.floor(x0); x < x1; x++) { if (!s(x + 0.5, y + 0.5)) continue; const v = noise2((x + y * 0.6) / 9, (y - x * 0.25) / 5, seed) * 0.7 + noise2(x / 3, y / 3, seed + 2) * 0.3; if (v < 0.3) stepTones(b, shape.rect(x, y, 1, 1), -1); else if (v > 0.72) stepTones(b, shape.rect(x, y, 1, 1), 1); }
  if (w > 9) for (let k = 0; k < Math.min(6, w / 9); k++) { let x = cx + (hash2(k, 5, seed) - 0.5) * w * 0.6, y = by - h * (0.75 - 0.2 * k); for (let i = 0; i < h * 0.4; i++) { if (s(Math.round(x) + 0.5, Math.round(y) + 0.5)) setPx(b, Math.round(x), Math.round(y), tone(ramp, 1)); y += 1; x += (hash2(i, k, seed + 8) - 0.5) * 1.6; } }
}
/** 부스러기 돌 무리 */
export function rubble(b: PixelBuf, x: number, by: number, w: number, ramp: Ramp, seed = 1, big = 7): void {
  const n = Math.max(2, Math.round(w / 6));
  for (let k = 0; k < n; k++) { const s = 3 + hash2(k, 1, seed) * (big - 3); rock(b, x + ((k + 0.5 + (hash2(k, 2, seed) - 0.5) * 0.6) / n) * w, by - Math.floor(hash2(k, 3, seed) * 3), s, s * 0.75, ramp, seed + k); }
}
/** 수정 기둥. 밑변 가운데 (x,by), lean은 꼭대기의 가로 밀림. */
export function gem(b: PixelBuf, x: number, by: number, w: number, h: number, lean: number, ramp: Ramp, o: { glow?: boolean } = {}): void {
  noteRamp(b, ramp);
  const tx = x + lean, ty = by - h, sh = h * 0.24, hw = w / 2;
  const L: Pt = [x - hw, by], R: Pt = [x + hw, by], TL: Pt = [tx - hw * 0.92 - lean * 0.2, ty + sh * 1.25], TR: Pt = [tx + hw * 0.9 - lean * 0.2, ty + sh], TP: Pt = [tx, ty];
  const mB: Pt = [x - hw * 0.15, by], mT: Pt = [tx - hw * 0.2 - lean * 0.2, ty + sh * 1.7], nB: Pt = [x + hw * 0.5, by], nT: Pt = [tx + hw * 0.42 - lean * 0.2, ty + sh * 1.4];
  poly(b, [L, TL, TP, TR, R], tone(ramp, 3));
  poly(b, [L, TL, mT, mB], tone(ramp, 4));
  poly(b, [nB, nT, TR, R], tone(ramp, 1)); poly(b, [mB, mT, nT, nB], tone(ramp, 3));
  poly(b, [nB, nT, TR, R], tone(ramp, 2));
  poly(b, [TL, TP, mT], tone(ramp, 5)); poly(b, [TP, TR, nT], tone(ramp, 3)); poly(b, [TP, nT, mT], tone(ramp, 4));
  // 밑은 짙고 안쪽에 빛 한 줄
  for (let y = Math.floor(by - h * 0.22); y < by; y++) for (let px = Math.floor(x - hw - 2); px <= x + hw + 2; px++) { const c = getPx(b, px, y); if (ramp.includes(c) && (y >= by - Math.max(2, h * 0.07) || (y >= by - h * 0.13 && (px + y) % 2 === 0))) stepTones(b, shape.rect(px, y, 1, 1), -1); }
  if (h > 12) line(b, Math.round(x - hw * 0.5), Math.round(by - h * 0.3), Math.round(tx - hw * 0.55 - lean * 0.2), Math.round(ty + sh * 2), tone(ramp, 5));
  if (o.glow) { setPx(b, Math.round(TL[0]) + 1, Math.round(TL[1]) + 1, M('cream')); }
}
/** 수정 무더기: [x, w, h, lean] 뒤에서 앞으로 */
export function gems(b: PixelBuf, by: number, list: readonly (readonly [number, number, number, number, number?])[], ramp: Ramp): void {
  for (const [x, w, h, lean, dy] of list) {
    // 겹친 수정 사이에 어두운 틈
    gem(b, x + 0.0, by + (dy ?? 0), w, h, lean, ramp);
  }
}

/** 흔들리는 불. t는 0~1(반복), by는 밑동 y */
export function flame(b: PixelBuf, cx: number, by: number, w: number, h: number, t: number, ramp: Ramp = RAMPS.fire): void {
  const ph = t * Math.PI * 2;
  const tongue = (k: number, c: number, seed: number): void => {
    const W = (w / 2) * k, H = h * (0.35 + 0.65 * k) * (0.92 + 0.08 * Math.sin(ph + seed));
    const sway = (u: number): number => Math.sin(ph + u * 4.2 + seed) * w * 0.11 * u;
    const s: Shape = (px, py) => {
      const u = (by - py) / H;
      if (u < 0 || u > 1) return false;
      const body = Math.sin(Math.min(1, u * 1.5 + 0.34) * Math.PI * 0.94);
      const lick = u > 0.45 ? Math.max(0, 1 - (u - 0.45) / 0.55) ** 0.9 : 1;
      return Math.abs(px - cx - sway(u)) <= W * Math.max(u < 0.18 ? 0.62 + u * 1.6 : body, 0) * lick;
    };
    s.box = [cx - w, by - H, cx + w, by + 1];
    paint(b, s, c);
    // 갈라진 혀
    for (const q of [-1, 1]) {
      const hh = H * (0.5 + 0.16 * Math.sin(ph * 1 + q * 1.7 + seed)), ox = cx + q * W * 0.62;
      const s2: Shape = (px, py) => { const u = (by - 1 - py) / hh; return u >= 0 && u <= 1 && Math.abs(px - ox - q * u * W * 0.15 - Math.sin(ph + q + u * 3) * 0.8 * u) <= W * 0.44 * (1 - u) ** 0.7; };
      s2.box = [cx - w, by - hh - 1, cx + w, by];
      if (k > 0.5) paint(b, s2, c);
    }
  };
  noteRamp(b, ramp);
  tongue(1, tone(ramp, 2), 0); tongue(0.78, tone(ramp, 3), 0.5); tongue(0.52, tone(ramp, 4), 1); tongue(0.28, tone(ramp, 5), 1.4);
  // 불티 둘
  for (let k = 0; k < 2; k++) { const u = (t + k * 0.5) % 1, x = Math.round(cx + (k ? 1 : -1) * w * 0.28 + Math.sin(u * 6 + k) * 1.4), y = Math.round(by - h * (0.75 + u * 0.42)); if (u < 0.85 && y > 0) dot(b, x, y, u < 0.45 ? tone(ramp, 4) : tone(ramp, 2)); }
}

/** 잎 덩어리: 작은 잎 뭉치를 겹쳐 왼쪽 위가 밝은 나무갓을 만든다. */
export function foliage(b: PixelBuf, cx: number, cy: number, rx: number, ry: number, ramp: Ramp, seed = 1, size = 4): void {
  noteRamp(b, ramp);
  const n = Math.round((rx * ry) / (size * 1.5)) + 8;
  const pts: { x: number; y: number; v: number }[] = [];
  for (let k = 0; k < n; k++) {
    const a = hash2(k, 1, seed) * 6.283, d = Math.sqrt(hash2(k, 2, seed)) * 0.92;
    pts.push({ x: cx + Math.cos(a) * rx * d, y: cy + Math.sin(a) * ry * d, v: 0 });
  }
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283 + hash2(k, 7, seed) * 0.3; pts.push({ x: cx + Math.cos(a) * rx * 0.9, y: cy + Math.sin(a) * ry * 0.9, v: 0 }); }
  for (const p of pts) p.v = ((p.x - cx) / rx) * -0.5 + ((p.y - cy) / ry) * -0.8;
  ellipse(b, cx, cy, rx * 0.9, ry * 0.9, tone(ramp, 1));
  pts.sort((p, q) => p.v - q.v);
  for (const p of pts) {
    const k = p.v < -0.45 ? 1 : p.v < 0.05 ? 2 : p.v < 0.52 ? 3 : 4, s = size * (0.8 + 0.4 * hash2(Math.round(p.x), Math.round(p.y), seed));
    ellipse(b, p.x, p.y + 0.8, s, s * 0.8, tone(ramp, k - 1));
    ellipse(b, p.x, p.y, s, s * 0.78, tone(ramp, k));
    // 잎 끝 톱니
    for (let e = 0; e < 4; e++) { const a = hash2(e, Math.round(p.x * 3), seed) * 6.28; dot(b, p.x + Math.cos(a) * s, p.y + Math.sin(a) * s * 0.8, tone(ramp, k)); }
    if (k >= 3) { const x = Math.round(p.x - s * 0.4), y = Math.round(p.y - s * 0.4); rect(b, x, y, 2, 1, tone(ramp, k + 1)); setPx(b, x - 1, y + 1, tone(ramp, k + 1)); }
  }
}
/** 매달린 덩굴. 잎이 번갈아 난다. */
export function hangingVine(b: PixelBuf, x: number, y: number, len: number, ramp: Ramp, seed = 1, sway = 0): void {
  noteRamp(b, ramp);
  y = Math.round(y);
  for (let j = 0; j < len; j++) {
    const px = Math.round(x + Math.sin(j * 0.35 + seed) * 1.2 + (sway * j) / len);
    setPx(b, px, y + j, tone(ramp, 1));
    if (j % 3 === 1) { const s = (Math.floor(j / 3) + seed) & 1 ? 1 : -1; setPx(b, px + s, y + j, tone(ramp, 3)); setPx(b, px + s, y + j - 1, tone(ramp, 4)); setPx(b, px + s * 2, y + j, tone(ramp, 2)); if (hash2(j, seed, 5) < 0.4) setPx(b, px + s * 2, y + j - 1, tone(ramp, 3)); }
  }
}
/**
 * 이끼·덤불 안쪽의 작은 방석(폭 cw·높이 ch, 흔들린 격자): 방석마다 왼쪽 위 빛(4)·가운데 바탕(3)·오른쪽 아래 그늘(2).
 * 이웃 방석과 만나는 아래·오른쪽 골은 그늘이라 덩어리가 한 장의 단색 스티커가 되지 않는다. 바닥 이끼와 소품 이끼가 함께 쓴다.
 */
export function cushionTone(x: number, y: number, seed: number, cw = 5, ch = 4): 2 | 3 | 4 {
  const gx = Math.floor(x / cw), gy = Math.floor(y / ch);
  let d1 = 1e9, d2 = 1e9, cx = 0, cy = 0;
  for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
    const px = (i + 0.2 + 0.6 * hash2(i, j, seed)) * cw, py = (j + 0.2 + 0.6 * hash2(j, i, seed + 1)) * ch, d = Math.hypot((x + 0.5 - px) / cw, (y + 0.5 - py) / ch);
    if (d < d1) { d2 = d1; d1 = d; cx = px; cy = py; } else if (d < d2) d2 = d;
  }
  const s = (x + 0.5 - cx) / cw + (y + 0.5 - cy) / ch;
  if (d2 - d1 < 0.16) return s > -0.1 ? 2 : 3;
  return s < -0.3 ? 4 : s > 0.4 ? 2 : 3;
}
/**
 * 이끼 방석: 이미 그려진 곳 위에만. 세 단 명암 덩어리다.
 * 아래 가장자리 1px 짙은 단과 그 위 그늘 단, 위·왼쪽 가장자리 빛, 안쪽은 작은 둔덕마다 위 빛·아래 그늘·가운데 바탕.
 * 위 가장자리에는 2~3px 잎끝 덩어리가 솟고 끝 한 점이 가장 밝다. 밑 돌에는 그림자 한 단. 1px 가닥과 외톨이 점은 지운다.
 */
export function mossPatch(b: PixelBuf, x: number, y: number, w: number, h: number, ramp: Ramp, seed = 1, level = 0.5): void {
  noteRamp(b, ramp);
  x = Math.round(x); y = Math.round(y);
  const field = (i: number, j: number): number => noise2((x + i) / 7, (y + j) / 5, seed) * 0.8 + noise2((x + i) / 2.6, (y + j) / 2.6, seed + 3) * 0.2 - (Math.abs(i - w / 2) / w) * 0.16 - (j / h) * 0.3 + 0.13;
  const on = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) on[j * w + i] = field(i, j) > level && solid(b, x + i, y + j) ? 1 : 0;
  const at = (i: number, j: number): boolean => i >= 0 && j >= 0 && i < w && j < h && on[j * w + i] === 1;
  // 두 번 깎는다: 가로·세로 1px 가닥, 이웃이 하나뿐인 점
  for (let pass = 0; pass < 2; pass++) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!on[j * w + i]) continue;
    const nb = (at(i - 1, j) ? 1 : 0) + (at(i + 1, j) ? 1 : 0) + (at(i, j - 1) ? 1 : 0) + (at(i, j + 1) ? 1 : 0);
    if (nb <= 1 || (!at(i - 1, j) && !at(i + 1, j)) || (!at(i, j - 1) && !at(i, j + 1))) on[j * w + i] = 0;
  }
  const shadowUnder: [number, number][] = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!at(i, j)) continue;
    let k: number;
    if (!at(i, j + 1)) { k = 1; shadowUnder.push([i, j + 1]); }
    else if (!at(i, j + 2)) k = 2;
    else if (!at(i, j - 1) || !at(i - 1, j)) k = 4;
    else if (!at(i + 1, j)) k = 2;
    else k = cushionTone(x + i, y + j, seed + 7);
    setPx(b, x + i, y + j, tone(ramp, k));
  }
  for (const [i, j] of shadowUnder) if (!at(i, j) && solid(b, x + i, y + j)) stepTones(b, shape.rect(x + i, y + j, 1, 1), -1);
  // 위 가장자리 잎끝: 3~5px마다 폭 2~3 덩어리가 1px 솟고, 가끔 2px 끝이 가장 밝다
  for (let j = 1; j < h; j++) for (let i = 0; i < w - 1; i++) {
    if (!at(i, j) || at(i, j - 1) || !at(i + 1, j)) continue;
    const r = hash2(x + i, y + j, seed + 71);
    if (r > 0.42) continue;
    const n = r < 0.16 ? 3 : 2;
    for (let q = 0; q < n; q++) if (!at(i + q, j - 1) && solid(b, x + i + q, y + j - 1)) setPx(b, x + i + q, y + j - 1, tone(ramp, q === n - 1 ? 3 : 4));
    if (r < 0.24 && solid(b, x + i, y + j - 2)) setPx(b, x + i, y + j - 2, tone(ramp, 5));
    i += 2;
  }
}
/**
 * 담쟁이: 잎 덩어리(3~5px)가 겹쳐 벽을 덮는다. level이 낮을수록 빽빽하다.
 * 덩어리마다 왼쪽 위 빛·가운데 바탕·오른쪽 아래 그늘, 겹친 아래 덩어리와의 경계는 그늘, 덮개 밑 1px 짙은 단. 위 가장자리 잎끝은 가장 밝다.
 */
export function ivy(b: PixelBuf, x: number, y: number, w: number, h: number, seed = 1, level = 0.5, ramp: Ramp = RAMPS.leaf): void {
  noteRamp(b, ramp);
  const all: [number, number][] = [];
  for (let j = 0; j < h; j += 3) for (let i = 0; i < w; i += 4) {
    const px = x + i + Math.floor(hash2(i, j, seed) * 3), py = y + j + Math.floor(hash2(j, i, seed) * 2);
    const v = noise2(px / 11, py / 9, seed) * 0.75 + noise2(px / 4, py / 4, seed + 5) * 0.25 - (j / h) * 0.18 + 0.06;
    if (v < level + 0.02 || !solid(b, px, py)) continue;
    all.push([px, py]);
  }
  // 이웃 덩어리가 둘 미만인 외톨이는 버린다(1배에서 흩어진 점이 된다)
  const spots = all.filter(([px, py]) => all.filter(([qx, qy]) => Math.abs(qx - px) <= 5 && Math.abs(qy - py) <= 4).length >= 3);
  if (!spots.length) return;
  const blobs = spots.map(([px, py]) => ({ cx: px + 2.5, cy: py + 2, rx: 2.4 + hash2(px, py, seed + 1) * 1.1, ry: 1.9 + hash2(py, px, seed + 2) * 0.8 }));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const o of blobs) { x0 = Math.min(x0, Math.floor(o.cx - o.rx) - 1); y0 = Math.min(y0, Math.floor(o.cy - o.ry) - 1); x1 = Math.max(x1, Math.ceil(o.cx + o.rx) + 1); y1 = Math.max(y1, Math.ceil(o.cy + o.ry) + 2); }
  const W = x1 - x0 + 1, H = y1 - y0 + 1, own = new Int32Array(W * H).fill(-1);
  // 아래(앞)에 있는 덩어리가 위 덩어리를 덮는다
  const order = blobs.map((_, i) => i).sort((p, q) => blobs[p].cy - blobs[q].cy);
  for (const k of order) { const o = blobs[k]; for (let py = Math.floor(o.cy - o.ry); py <= Math.ceil(o.cy + o.ry); py++) for (let px = Math.floor(o.cx - o.rx); px <= Math.ceil(o.cx + o.rx); px++) if (Math.hypot((px + 0.5 - o.cx) / o.rx, (py + 0.5 - o.cy) / o.ry) < 1 && solid(b, px, py)) own[(py - y0) * W + (px - x0)] = k; }
  const who = (px: number, py: number): number => (px < x0 || py < y0 || px > x1 || py > y1 ? -1 : own[(py - y0) * W + (px - x0)]);
  // 덩어리를 잇는 짧은 줄기(덮개 밖에서만 보인다)
  for (const o of blobs) { const up = blobs.find((q) => q.cy < o.cy - 1 && q.cy >= o.cy - 7 && Math.abs(q.cx - o.cx) < 6); if (up) line(b, Math.round(o.cx), Math.round(o.cy), Math.round(up.cx), Math.round(up.cy), tone(ramp, 1), { mode: 'atop' }); }
  for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
    const k = who(px, py);
    if (k < 0) { if (who(px, py - 1) >= 0 && solid(b, px, py)) setPx(b, px, py, tone(ramp, 1)); continue; }
    const o = blobs[k], u = (px + 0.5 - o.cx) / o.rx, v = (py + 0.5 - o.cy) / o.ry;
    const below = who(px, py + 1), above = who(px, py - 1);
    let t = u + v < -0.55 ? 4 : u + v > 0.6 ? 2 : 3;
    if (below >= 0 && below !== k && blobs[below].cy > o.cy) t = 2; // 앞 덩어리 바로 위: 그늘
    if (above < 0 && u + v < 0.2) t = 4;
    setPx(b, px, py, tone(ramp, t));
  }
  // 위 가장자리 잎끝: 덩어리 꼭대기에 가장 밝은 점 한두 개
  for (const o of blobs) { const tx = Math.round(o.cx - o.rx * 0.35), ty = Math.floor(o.cy - o.ry); if (who(tx, ty) >= 0 && who(tx, ty - 1) < 0 && hash2(tx, ty, seed + 9) < 0.6) { setPx(b, tx, ty, tone(ramp, 5)); if (who(tx + 1, ty) >= 0) setPx(b, tx + 1, ty, tone(ramp, 4)); } }
}

const BOOK_RAMPS = [RAMPS.clothRed, RAMPS.clothBlue, RAMPS.clothGreen, RAMPS.clothBrown, RAMPS.clothPurple, RAMPS.clothOrange, RAMPS.clothTeal];
/** 책꽂이 한 칸의 책. h는 칸 높이 */
export function bookRow(b: PixelBuf, x: number, y: number, w: number, h: number, seed = 1): void {
  let i = 0, k = 0;
  while (i < w) {
    const r = hash2(k, 1, seed), bw = Math.min(w - i, 2 + Math.floor(r * 3)), bh = Math.round(h * (0.68 + 0.32 * hash2(k, 2, seed))), c = BOOK_RAMPS[Math.floor(hash2(k, 3, seed) * BOOK_RAMPS.length)];
    if (hash2(k, 4, seed) < 0.08) { i += bw; k++; continue; }
    rect(b, x + i, y + h - bh, bw, bh, c[3]); rect(b, x + i, y + h - bh, 1, bh, c[4]); if (bw > 2) rect(b, x + i + bw - 1, y + h - bh, 1, bh, c[2]);
    rect(b, x + i, y + h - bh, bw, 1, c[5]);
    if (bw >= 3) { rect(b, x + i, y + h - bh + 2, bw, 1, M('gold3')); rect(b, x + i, y + h - 3, bw, 1, M('gold2')); }
    i += bw; k++;
  }
}
/** 병. kind: flask 둥근 병 · tube 긴 병 · jar 단지 */
export function bottle(b: PixelBuf, cx: number, by: number, kind: 'flask' | 'tube' | 'jar', liquid: Ramp, s = 1): void {
  const glass = M('steel4'), glassHi = M('frost');
  if (kind === 'flask') {
    const r = 4 * s;
    rect(b, cx - 1, by - r * 2 - 4, 2, 4, M('steel3')); rect(b, cx - 2, by - r * 2 - 5, 4, 1, M('brown4'));
    ball(b, cx, by - r, r, r, liquid, { gloss: 0.6 });
    paint(b, shape.and(shape.ellipse(cx, by - r, r, r), shape.rect(cx - r, by - r * 2, r * 2, r * 0.75)), glass);
    dot(b, cx - r * 0.5, by - r * 1.2, glassHi); dot(b, cx - r * 0.5, by - r * 1.2 - 1, glassHi);
  } else if (kind === 'tube') {
    const h = Math.round(9 * s), w = Math.round(4 * s);
    rect(b, cx - w / 2, by - h, w, h, liquid[3]); rect(b, cx - w / 2, by - h, 1, h, liquid[4]); rect(b, cx + w / 2 - 1, by - h, 1, h, liquid[2]);
    rect(b, cx - w / 2, by - h, w, 2, glass); rect(b, cx - 1, by - h - 3, 2, 3, M('steel3')); rect(b, cx - 1, by - h - 4, 2, 1, M('brown4')); dot(b, cx - w / 2, by - h + 3, glassHi);
  } else {
    const w = Math.round(8 * s), h = Math.round(9 * s), x = Math.round(cx - w / 2);
    shade(b, shape.round(x, by - h, w, h, 2), liquid, form.column(x, w), { gloss: 0.5 });
    rect(b, x + 1, by - h - 1, w - 2, 2, M('brown4')); rect(b, x + 1, by - h - 1, w - 2, 1, M('brown5')); rect(b, x + 1, by - h + 2, 1, h - 5, glassHi);
  }
}
export function candle(b: PixelBuf, x: number, by: number, h: number, t: number, o: { lit?: boolean; fire?: Ramp } = {}): void {
  noteRamp(b, RAMPS.bone);
  rect(b, x, by - h, 3, h, M('bone3')); rect(b, x, by - h, 1, h, M('cream')); rect(b, x + 2, by - h + 1, 1, h - 1, M('bone2')); setPx(b, x + 1, by - h + 3, M('cream')); rect(b, x, by - 1, 3, 1, M('bone1'));
  if (o.lit ?? true) { const f = o.fire ?? RAMPS.fire, k = Math.floor(t * 4) % 4; setPx(b, x + 1, by - h - 1, f[5]); setPx(b, x + 1, by - h - 2, f[4]); setPx(b, x + (k === 1 ? 2 : k === 3 ? 0 : 1), by - h - 3, f[3]); if (k % 2 === 0) setPx(b, x + 1, by - h - 4, f[2]); }
}
/** 정면 해골. 폭 9(작은 것) 또는 13(큰 것). 왼쪽 위 좌표 */
export function skull(b: PixelBuf, x: number, y: number, big = false, eye: Ink = M('umber'), ramp: Ramp = RAMPS.bone): void {
  const key = { o: ramp[4], h: ramp[5], s: ramp[3], d: ramp[2], e: eye, n: ramp[1] };
  noteRamp(b, ramp);
  if (big) drawAscii(b, x, y, `
    ...hhhhoo....
    .hhhhoooooo..
    hhhooooooooss
    hhoooooooooss
    hoeeeooeeeoss
    ooeeeooeeeosd
    ooeeeonoeeesd
    .oooooonooss.
    ..ooonnooss..
    ..oooooossd..
    ..honohnosd..
    ...nonnond...`, key);
  else drawAscii(b, x, y, `
    ..hhoo...
    .hhoooos.
    hooooooss
    heeooeess
    oeeoneesd
    .oooooss.
    ..ononsd.
    ..nonond.`, key);
}
/** 뼈 하나 */
export function bone(b: PixelBuf, x0: number, y0: number, x1: number, y1: number, ramp: Ramp = RAMPS.bone): void {
  tube(b, x0, y0, x1, y1, 1.2, 1.2, ramp, { gloss: 0 });
  for (const [x, y] of [[x0, y0], [x1, y1]] as const) { ball(b, x - 1, y, 1.6, 1.5, ramp, { gloss: 0 }); ball(b, x + 1.2, y + 0.8, 1.6, 1.5, ramp, { gloss: 0 }); }
}
export interface GearOpts { sy?: number; hole?: number; spokes?: number; depth?: number; holeInk?: Ink; toothLen?: number }
/** 톱니바퀴. rot 라디안, sy 눌림. depth는 아래로 보이는 두께. */
export function gear(b: PixelBuf, cx: number, cy: number, r: number, teeth: number, rot: number, ramp: Ramp, o: GearOpts = {}): void {
  const sy = o.sy ?? 1, hole = o.hole ?? r * 0.28, tl = o.toothLen ?? Math.max(2, r * 0.2), body = r - tl;
  const sil = (ox: number, oy: number): Shape => {
    const s: Shape = (px, py) => { const dx = px - cx - ox, dy = (py - cy - oy) / sy, d = Math.hypot(dx, dy); if (d < hole) return false; if (d <= body) return true; if (d > r) return false; const a = ((Math.atan2(dy, dx) - rot) / (Math.PI * 2)) * teeth; const u = Math.abs(a - Math.round(a)); return u < 0.27 - ((d - body) / tl) * 0.09; };
    s.box = [cx + ox - r, cy + oy - r * sy, cx + ox + r, cy + oy + r * sy];
    return s;
  };
  noteRamp(b, ramp);
  for (let k = o.depth ?? 0; k > 0; k--) paint(b, sil(0, k), tone(ramp, 1));
  const top = sil(0, 0);
  shade(b, top, ramp, form.bevel(top, b.w, b.h, Math.max(1.5, r * 0.12)), { gloss: 0.4 });
  // 안쪽 홈 고리와 살
  const ring0 = body * 0.82, ring1 = body * 0.5;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / sy, d = Math.hypot(dx, dy);
    if (d > ring0 || d < ring1 || !top(x + 0.5, y + 0.5)) continue;
    if (o.spokes) {
      const a = (((Math.atan2(dy, dx) - rot) / (Math.PI * 2)) * o.spokes), u = Math.abs(a - Math.round(a)) * ((Math.PI * 2) / o.spokes) * d;
      if (u > Math.max(1.4, r * 0.09)) { if (o.holeInk !== undefined) setPx(b, x, y, d > ring0 - 3 && dy + dx < 0 ? tone(ramp, 1) : (o.holeInk as number)); else setPx(b, x, y, tone(ramp, d > ring0 - 1.2 && dx + dy < 0 ? 1 : 2)); }
    } else setPx(b, x, y, tone(ramp, d > ring0 - 1.2 ? (dx + dy < 0 ? 1 : 4) : 3));
  }
}
/** 벽에 걸린 천. 아래 끝 모양: 'swallow' 제비꼬리 · 'point' 뾰족 · 'torn' 찢김 · 'flat'. 주름은 sway 위상 */
export function cloth(b: PixelBuf, x: number, y: number, w: number, h: number, ramp: Ramp, o: { end?: 'swallow' | 'point' | 'torn' | 'flat'; phase?: number; amp?: number; trim?: Ramp; seed?: number } = {}): void {
  noteRamp(b, ramp);
  const end = o.end ?? 'point', ph = (o.phase ?? 0) * Math.PI * 2, amp = o.amp ?? 0, seed = o.seed ?? 1;
  for (let i = 0; i < w; i++) {
    const u = (i + 0.5) / w - 0.5;
    let len = h;
    if (end === 'swallow') len = h - Math.round((0.5 - Math.abs(u)) * w * 0.7);
    else if (end === 'point') len = h - Math.round(Math.abs(u) * w * 0.8);
    else if (end === 'torn') len = h - Math.floor(hash2(i >> 1, 3, seed) * h * 0.22) - (i % 3 === 0 ? 1 : 0);
    for (let j = 0; j < len; j++) {
      const k = j / h, dx = Math.round(Math.sin(ph + k * 3.2) * amp * k), fold = Math.sin(i * 0.95 + Math.sin(ph + k * 2) * 0.8 * (amp ? 1 : 0) + seed);
      let t = fold > 0.55 ? 4 : fold < -0.5 ? 2 : 3;
      if (j === 0) t = 2; if (i === w - 1) t = 2;
      if (o.trim && (i === 0 || i === w - 1 || j >= len - 2)) setPx(b, x + i + dx, y + j, tone(o.trim, i === w - 1 ? 2 : j >= len - 1 ? 3 : 4));
      else setPx(b, x + i + dx, y + j, tone(ramp, t));
    }
  }
}
/** 세로 사슬 */
export function chain(b: PixelBuf, x: number, y: number, len: number, ramp: Ramp = RAMPS.darkIron): void {
  noteRamp(b, ramp);
  for (let j = 0; j < len; j++) { const m = j % 4; if (m === 3) { setPx(b, x, y + j, tone(ramp, 2)); continue; } if (m === 1) { setPx(b, x - 1, y + j, tone(ramp, 4)); setPx(b, x + 1, y + j, tone(ramp, 2)); } else { setPx(b, x, y + j, tone(ramp, 3)); if (m === 0) setPx(b, x - 1, y + j, tone(ramp, 4)); } }
}
/** 나무통. cx, by 바닥 */
export function barrel(b: PixelBuf, cx: number, by: number, w: number, h: number, ramp: Ramp = RAMPS.leather, band: Ramp = RAMPS.darkIron): void {
  const y = by - h, half = (py: number): number => (w / 2) * (0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, Math.max(0, (py - y) / h))));
  const s: Shape = (px, py) => { const hw = half(py), n = (px - cx) / hw; return Math.abs(n) <= 1 && py >= y + 2 && py <= by - 2 + 2 * Math.sqrt(1 - n * n); };
  s.box = [cx - w / 2 - 1, y, cx + w / 2 + 1, by + 1];
  shade(b, s, ramp, (px, py, l) => form.column(cx - half(py), half(py) * 2)(px, py, l), { gloss: 0.1 });
  for (let i = -2; i <= 2; i++) for (let py = y + 4; py < by; py++) stepTones(b, shape.rect(Math.round(cx + (i / 2.5) * half(py)), py, 1, 1), -1);
  paint(b, shape.ellipse(cx, y + 2.5, w * 0.41, 2.5), tone(ramp, 4)); paint(b, shape.ellipse(cx, y + 2.8, w * 0.33, 1.6), tone(ramp, 2));
  for (const at of [0.24, 0.72]) { const py = y + h * at; shade(b, (px, q) => { const n = (px - cx) / (half(q) + 0.3); if (Math.abs(n) > 1) return false; const c = py + 1.4 * Math.sqrt(1 - n * n); return q >= c && q < c + 2; }, band, form.column(cx - w / 2, w), { metal: true }); }
}
/** 나무 상자(3/4): 밝은 윗면(앞뒤로 놓인 널, 테두리 틀)과 그늘진 앞면(틀과 빗장) */
export function crate(b: PixelBuf, x: number, y: number, w: number, h: number, ramp: Ramp = RAMPS.wood, seed = 1, side = 0): void {
  // 3/4 시점 상자: 밝은 윗면(높이의 1/3)과 한두 단 어두운 정면. 두 면 사이에 밝은 턱과 짙은 그늘 줄이 있어 평판으로 읽히지 않는다.
  // side>0이면 오른쪽 옆면(side px)이 뒤로 비스듬히 보인다: 윗면은 위로 갈수록 오른쪽으로 밀린 평행사변형, 옆면은 가장 어둡다
  const top = Math.max(6, Math.round(h * 0.32)), fw = w - side;
  noteRamp(b, ramp);
  const shift = (j: number): number => (side > 0 ? Math.round((side * (top - 1 - j)) / Math.max(1, top - 1)) : 0);
  // 윗면: 앞뒤로 놓인 널 5px마다 틈. 뒤 가장자리는 한 단 어둡고 앞 턱은 가장 밝다
  for (let j = 0; j < top; j++) for (let i = 0; i < fw; i++) {
    let t = hash2(((i - 1) / 5) | 0, 2, seed) < 0.35 ? 4 : 5;
    if (j === 0) t = 3; else if (i === 0) t = 4; else if (i === fw - 1) t = side > 0 ? 4 : 3; else if (j === top - 1) t = 5; else if ((i - 1) % 5 === 4) t = 3; else if (hash2(x + i, y + j, seed) < 0.06) t = 4;
    setPx(b, x + i + shift(j), y + j, tone(ramp, t));
  }
  const fy = y + top, fh = h - top;
  // 옆면: 앞면 오른쪽 모서리에서 뒤로 올라간다. 널 줄은 앞면과 이어지고, 앞 모서리는 한 단 밝은 기둥
  for (let c = 1; c <= side; c++) {
    const up = Math.round((c * (top - 1)) / side), X = x + fw - 1 + c;
    for (let Y = fy - up; Y < y + h - up; Y++) { const j = Y - (fy - up); let t = j % 4 === 3 ? 1 : 2; if (c === 1) t = 3; if (j === 0) t = 3; if (Y === y + h - up - 1) t = 1; setPx(b, X, Y, tone(ramp, t)); }
  }
  planks(b, x, fy, fw, fh, ramp, { size: 4, seed: seed + 2, base: 2 });
  rect(b, x, fy, fw, 1, tone(ramp, 1));
  // 정면 틀: 위·아래 가로대와 양 기둥은 정면보다 한 단 밝고, 안쪽 모서리는 그늘
  rect(b, x, fy + 1, fw, 2, tone(ramp, 4)); rect(b, x, fy + 1, fw, 1, tone(ramp, 5)); rect(b, x + 2, fy + 3, fw - 4, 1, tone(ramp, 1));
  rect(b, x, fy + fh - 3, fw, 2, tone(ramp, 3)); rect(b, x, fy + fh - 3, fw, 1, tone(ramp, 4)); rect(b, x, fy + fh - 1, fw, 1, tone(ramp, 1));
  for (const X of [x, x + fw - 3]) { rect(b, X, fy + 1, 3, fh - 2, tone(ramp, X === x ? 4 : 3)); rect(b, X + 2, fy + 1, 1, fh - 2, tone(ramp, 2)); }
  // 대각 버팀대(왼쪽 위→오른쪽 아래) 한 줄: 위 빛, 아래 그늘
  const inW = fw - 6, inH = fh - 6;
  for (let k = 0; k <= inW; k++) { const px = x + 3 + k, py = fy + 4 + Math.round((k * (inH - 1)) / Math.max(1, inW)); setPx(b, px, py, tone(ramp, 4)); setPx(b, px, py + 1, tone(ramp, 3)); if (py + 2 < fy + fh - 3) setPx(b, px, py + 2, tone(ramp, 1)); }
  for (const [px, py] of [[x + 1, fy + 2], [x + fw - 2, fy + 2], [x + 1, fy + fh - 2], [x + fw - 2, fy + fh - 2]]) setPx(b, px, py, M('steel3'));
}
/** 굵기가 변하는 뿌리·가지 */
export function root(b: PixelBuf, ctrl: readonly Pt[], w0: number, w1: number, ramp: Ramp, seed = 1): void {
  const s = strokeShape(ctrl, w0, w1);
  shade(b, s, ramp, form.bevel(s, b.w, b.h, Math.max(1.6, w0 * 0.5)), { gloss: 0.1, contrast: 1.15, texture: (x, y) => (hash2(x >> 1, y >> 2, seed) - 0.5) * 0.22 });
}
/** 돋을새김: 도형을 금속·보석으로 박고 왼쪽 위 빛, 오른쪽 아래 그늘, 바닥에 1픽셀 그림자. */
export function inlay(b: PixelBuf, s: Shape, ramp: Ramp, base = 3, drop?: Ink): void {
  noteRamp(b, ramp);
  if (drop !== undefined) paint(b, shape.move(s, 1, 1), drop, { mode: 'atop' });
  paint(b, s, (x, y) => {
    const X = x + 0.5, Y = y + 0.5, hi = !s(X, Y - 1) || !s(X - 1, Y), lo = !s(X, Y + 1) || !s(X + 1, Y);
    return tone(ramp, base + (hi && !lo ? 1 : lo && !hi ? -1 : 0));
  });
}
/** 바닥 쪽(minY 아래)에 이어지지 않은 부스러기를 지운다. */
function dropCrumbs(b: PixelBuf, minY: number): void {
  const seen = new Uint8Array(b.w * b.h), stack: number[] = [];
  for (let y = Math.max(0, minY); y < b.h; y++) for (let x = 0; x < b.w; x++) if (solid(b, x, y)) { seen[y * b.w + x] = 1; stack.push(y * b.w + x); }
  while (stack.length) {
    const i = stack.pop()!, x = i % b.w, y = (i - x) / b.w;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = (y + dy) * b.w + x + dx; if (solid(b, x + dx, y + dy) && !seen[j]) { seen[j] = 1; stack.push(j); } }
  }
  for (let i = 0; i < seen.length; i++) if (!seen[i]) setPx(b, i % b.w, Math.floor(i / b.w), 0);
}
/** 같은 색 덩어리가 겹칠 때 먼저 두르는 어두운 테두리 */
export function seat(b: PixelBuf, s: Shape, ramp: Ramp): void { for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1]] as const) paint(b, shape.move(s, dx, dy), ramp[1], { mode: 'atop' }); }
/** 부서진 조각의 재질 */
export type Debris = 'stone' | 'wood' | 'clay' | 'metal' | 'shard' | 'bone' | 'plant';
/** 나무: 길쭉한 판자 조각과 가시. 윗면이 밝고 끝에 나이테 면 */
function plankBit(b: PixelBuf, x: number, by: number, len: number, a: number, ramp: Ramp, seed: number): void {
  const dx = Math.cos(a), dy = Math.sin(a) * 0.5, w = 2 + (seed % 2);
  for (let i = 0; i < len; i++) {
    const px = Math.round(x + dx * i), py = Math.round(by + dy * i);
    for (let j = 0; j < w; j++) setPx(b, px, py - j, tone(ramp, j === w - 1 ? 4 : j === 0 ? 2 : 3));
    if (hash2(i, seed, 3) < 0.15) setPx(b, px, py - 1, tone(ramp, 2));
  }
  const ex = Math.round(x + dx * len), ey = Math.round(by + dy * len);
  for (let j = 0; j < w; j++) setPx(b, ex, ey - j, tone(ramp, 5)); // 쪼개진 끝: 밝은 속살
  setPx(b, ex + 1, ey - w + 1, tone(ramp, 4)); setPx(b, ex + 2, ey - w, tone(ramp, 4)); // 가시
}
/** 도기: 곡면 조각. 바깥 면은 밝고 안쪽 면은 어둡게 보인다 */
function sherd(b: PixelBuf, x: number, by: number, r: number, a0: number, ramp: Ramp): void {
  const outer = shape.and(shape.sector(x, by, r * 0.55, r, a0, a0 + 1.9), shape.rect(0, 0, b.w, by + 1));
  const s = shape.sector(x, by, r * 0.55, r, a0, a0 + 1.9);
  paint(b, s, tone(ramp, 3));
  paint(b, shape.and(s, shape.ellipse(x - r * 0.15, by - r * 0.25, r * 0.95, r * 0.7)), tone(ramp, 4));
  paint(b, shape.and(shape.sector(x, by, r * 0.55, r * 0.75, a0 + 0.2, a0 + 1.7), shape.rect(0, 0, b.w, by + 1)), tone(ramp, 1)); // 안쪽 어두운 면
  void outer;
}
/** 쇠: 육각 볼트와 작은 톱니, 휜 띠쇠 */
function boltBit(b: PixelBuf, x: number, by: number, ramp: Ramp, k: number): void {
  noteRamp(b, ramp);
  if (k % 3 === 0) { rect(b, x - 1, by - 3, 3, 3, tone(ramp, 3)); setPx(b, x - 1, by - 3, tone(ramp, 5)); setPx(b, x + 1, by - 1, tone(ramp, 1)); rect(b, x + 2, by - 2, 3, 1, tone(ramp, 2)); rect(b, x + 2, by - 3, 3, 1, tone(ramp, 4)); }
  else if (k % 3 === 1) gear(b, x, by - 3, 3.4, 6, k, ramp, { sy: 0.7, depth: 1, hole: 1 });
  else { for (let i = 0; i < 7; i++) { const py = by - 1 - Math.round(Math.sin(i * 0.5) * 2); setPx(b, x - 3 + i, py, tone(ramp, 4)); setPx(b, x - 3 + i, py + 1, tone(ramp, 2)); } }
}
/** 부서진 모습: 위쪽을 들쭉날쭉 잘라 내고 밑에 재질에 맞는 조각을 놓는다. 외곽선 전 그림에 쓴다. keep 0~1 남길 높이 */
export function crumble(src: PixelBuf, ramp: Ramp, seed = 1, keep = 0.5, mat: Debris = 'stone'): PixelBuf {
  const bx = bounds(src);
  const b = createBuf(src.w, src.h);
  if (!bx) return b;
  blit(b, src, 0, 0);
  const cut0 = bx.y + bx.h * (1 - keep), slope = (hash2(1, 1, seed) - 0.5) * bx.h * 0.4;
  for (let x = bx.x; x < bx.x + bx.w; x++) {
    const jag = mat === 'wood' ? (hash2(x, 2, seed) - 0.5) * 7 : mat === 'metal' ? Math.sin(x * 0.7) * 1.5 : (hash2(Math.floor(x / 3), 2, seed) - 0.5) * 6 + (hash2(x, 3, seed) - 0.5) * 2;
    const cy = Math.round(cut0 + slope * ((x - bx.x) / bx.w - 0.5) * 2 + jag);
    for (let y = bx.y; y < cy; y++) setPx(b, x, y, 0);
    if (solid(b, x, cy)) { setPx(b, x, cy, tone(ramp, mat === 'wood' ? 5 : 4)); if (solid(b, x, cy + 1)) setPx(b, x, cy + 1, tone(ramp, 1)); }
  }
  dropCrumbs(b, bx.y + bx.h - 9);
  // 떨어져 나간 조각
  const by = bx.y + bx.h;
  noteRamp(b, ramp);
  const n = Math.max(3, Math.round(bx.w / 8));
  for (let k = 0; k < n; k++) {
    const s = 4 + hash2(k, 5, seed) * Math.min(6, bx.w * 0.16);
    const x = Math.max(s + 5, Math.min(b.w - s / 2 - 5, bx.x + ((k + 0.5) / n) * bx.w + (hash2(k, 6, seed) - 0.5) * 6)), y = by - (hash2(k, 7, seed) < 0.4 ? 2 : 0);
    if (mat === 'wood') plankBit(b, Math.round(x - s), Math.round(y), Math.round(6 + s), (hash2(k, 8, seed) - 0.5) * 1.2, ramp, seed + k);
    else if (mat === 'clay') sherd(b, x, y, s * 0.8 + 1.5, -Math.PI + hash2(k, 8, seed) * 1.4, ramp);
    else if (mat === 'metal') boltBit(b, Math.round(x), Math.round(y), ramp, k + seed);
    else if (mat === 'shard') gem(b, x, y, 2.4 + s * 0.3, s * 0.9, (hash2(k, 8, seed) - 0.5) * 6, ramp);
    else if (mat === 'bone') bone(b, x - s * 0.6, y - 1, x + s * 0.6, y - 2 - hash2(k, 8, seed) * 2, ramp);
    else if (mat === 'plant') { for (let i = 0; i < 3; i++) { setPx(b, Math.round(x) + i, Math.round(y) - 1 - (i === 1 ? 1 : 0), tone(ramp, 3 + (i === 1 ? 1 : 0))); setPx(b, Math.round(x) + i, Math.round(y), tone(ramp, 2)); } }
    else rock(b, x, y, s, s * 0.8, ramp, seed + k * 3);
  }
  return b;
}
/** 짙은 그늘 안쪽(아치·구멍) */
export const recess = (b: PixelBuf, s: Shape, c: Ink, rim: Ink): void => { paint(b, s, rim); paint(b, shape.and(s, shape.move(s, 1, 1)), c); };
/** 아치 구멍 도형. x 왼쪽, by 바닥, pointed면 뾰족 */
export function archShape(x: number, by: number, w: number, h: number, pointed = false): Shape {
  const r = w / 2, cx = x + r, spring = by - h + (pointed ? r * 1.35 : r);
  const s: Shape = (px, py) => {
    if (px < x || px > x + w || py > by || py < by - h) return false;
    if (py >= spring) return true;
    if (pointed) { const R = r * 1.9; return Math.hypot(px - (cx + R - r), (py - spring)) <= R && Math.hypot(px - (cx - R + r), (py - spring)) <= R; }
    return Math.hypot(px - cx, py - spring) <= r;
  };
  s.box = [x, by - h, x + w, by];
  return s;
}
export const softShadow = (b: PixelBuf, cx: number, cy: number, rx: number, ry: number, a = 0.3): void => paint(b, shape.ellipse(cx, cy, rx, ry), alpha(M('ink'), a), { mode: 'under' });
export const blendTone = (a: number, c: number, t: number): number => mix(a, c, t);

/**
 * 팔레트 줄이기: 불투명 색이 max개를 넘으면, 가장 가까운 두 색 중 적게 쓰인 쪽을 많이 쓰인 쪽으로 합치기를 되풀이한다.
 * 색상이 다른 강조색(금·붉은 천)은 멀어서 남고, 외곽선·혼합으로 생긴 거의 같은 색이 먼저 합쳐진다. 반투명 픽셀은 건드리지 않는다.
 */
export function limitColors(b: PixelBuf, max: number): PixelBuf {
  const count = new Map<number, number>(), d = b.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; count.set(c, (count.get(c) ?? 0) + 1); }
  if (count.size <= max) return b;
  const lab = (c: number): [number, number, number] => { const r = (c >> 16) & 255, g = (c >> 8) & 255, bl = c & 255; return [r * 0.3 + g * 0.59 + bl * 0.11, (r - g) * 0.5, (r + g) * 0.25 - bl * 0.5]; };
  const cols = [...count.keys()], L = new Map(cols.map((c) => [c, lab(c)])), into = new Map<number, number>();
  const live = new Set(cols);
  while (live.size > max) {
    let best = Infinity, from = 0, to = 0;
    const arr = [...live];
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
      const p = L.get(arr[i])!, q = L.get(arr[j])!, dist = (p[0] - q[0]) ** 2 * 1.4 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
      const w = dist * Math.min(count.get(arr[i])!, count.get(arr[j])!) ** 0.25;
      if (w < best) { best = w; const small = count.get(arr[i])! < count.get(arr[j])!; from = small ? arr[i] : arr[j]; to = small ? arr[j] : arr[i]; }
    }
    live.delete(from); into.set(from, to); count.set(to, count.get(to)! + count.get(from)!);
  }
  const root = (c: number): number => { let x = c; while (into.has(x)) x = into.get(x)!; return x; };
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] === 255) { const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; if (!into.has(c)) continue; const r = root(c); d[i] = (r >> 16) & 255; d[i + 1] = (r >> 8) & 255; d[i + 2] = r & 255; }
  return b;
}
