// 모티프들이 함께 쓰는 작은 부품: 잎, 불꽃, 물방울, 번개, 수정, 칼, 씨앗, 토마토 얼굴, 과즙 폭발.
import { shape, type Pt, type Ramp, type Shape } from '../core';
import { CREAM, M, RAMPS as Q, smooth, T, type Pen } from './pen';

export type Motif = (p: Pen, r: Ramp, k: Ramp) => void;

const leafPts = (x0: number, y0: number, x1: number, y1: number, w: number): Pt[] => {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w, ny = (dx / L) * w;
  const at = (t: number, k: number): Pt => [x0 + dx * t + nx * k, y0 + dy * t + ny * k];
  return [at(0, 0), at(0.25, 0.8), at(0.5, 1), at(0.78, 0.55), at(1, 0), at(0.78, -0.55), at(0.5, -1), at(0.25, -0.8)];
};
/** 잎 한 장: 왼쪽 위 면이 밝다 */
export function leaf(p: Pen, r: Ramp, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const s = p.local(shape.poly(smooth(leafPts(x0, y0, x1, y1, w), 4)));
  const dx = x1 - x0, dy = y1 - y0;
  // 빛은 왼쪽 위에서 온다. 법선 (-dy,dx)이 그쪽이면 그 반쪽이 밝다.
  const side = -dy * -0.6 + dx * -0.8 > 0 ? 1 : -1;
  const half = (sg: number): Shape => p.local((px, py) => ((px - x0) * -dy + (py - y0) * dx) * sg > 0);
  p.tone(s, r, T.BASE);
  p.tone(shape.and(s, half(side)), r, T.LIGHT);
  p.tone(shape.and(s, half(-side)), r, T.SHADE);
  p.tone(shape.and(s, p.stroke([[x0, y0], [x0 + dx * 0.9, y0 + dy * 0.9]], 1)), r, T.BASE);
}
const flamePts = (x: number, y: number, w: number, h: number, sway: number): Pt[] => [
  [x - w * 0.55, y], [x - w, y - h * 0.22], [x - w * 0.82, y - h * 0.42], [x - w * 0.95 + sway * 0.3, y - h * 0.62], [x - w * 0.35 + sway * 0.4, y - h * 0.6],
  [x - w * 0.1 + sway, y - h], [x + w * 0.45 + sway * 0.5, y - h * 0.62], [x + w * 0.62, y - h * 0.45], [x + w * 0.95 + sway * 0.4, y - h * 0.6], [x + w, y - h * 0.22], [x + w * 0.55, y],
];
/** 겹친 불꽃. 바깥이 어둡고 속이 밝다 */
export function flame(p: Pen, r: Ramp, x: number, y: number, w: number, h: number, sway = 1): void {
  p.tone(p.curve(flamePts(x, y, w, h, sway), 4), r, T.SHADE);
  p.tone(p.curve(flamePts(x, y, w * 0.74, h * 0.76, sway * 0.8), 4), r, T.BASE);
  p.tone(p.curve(flamePts(x, y, w * 0.5, h * 0.52, sway * 0.6), 4), r, T.LIGHT);
  p.tone(p.curve(flamePts(x, y, w * 0.26, h * 0.28, 0), 4), r, T.SHINE);
}
const dropPts = (x: number, y: number, r: number, h: number): Pt[] => [[x, y - h], [x + r * 0.55, y - r * 0.75], [x + r, y + r * 0.2], [x + r * 0.62, y + r * 0.95], [x, y + r * 1.1], [x - r * 0.62, y + r * 0.95], [x - r, y + r * 0.2], [x - r * 0.55, y - r * 0.75]];
export function drop(p: Pen, r: Ramp, x: number, y: number, rad: number, h: number): void {
  p.fill(p.curve(dropPts(x, y, rad, h)), r, { w: rad * 0.9, bounce: 0.7 });
  p.tone(p.oval(x - rad * 0.4, y - rad * 0.05, Math.max(0.6, rad * 0.22), Math.max(0.8, rad * 0.4)), r, T.SHINE);
}
export function bolt(p: Pen, r: Ramp, pts: readonly Pt[], w: number): void {
  p.tone(p.path(pts, w + 2, w * 0.5 + 1), r, T.BASE);
  p.tone(p.path(pts, w * 0.8, Math.max(0.8, w * 0.35)), r, T.SHINE);
}
/** 각진 수정 하나: 왼 면이 밝다 */
export function shard(p: Pen, r: Ramp, x: number, y: number, w: number, h: number, tilt = 0): void {
  const a: Pt = [x + tilt, y - h], b: Pt = [x + w + tilt * 0.4, y - h * 0.55], c: Pt = [x + w * 0.75, y], d: Pt = [x - w * 0.75, y], e: Pt = [x - w + tilt * 0.4, y - h * 0.5];
  p.tone(p.poly([a, b, c, d, e]), r, T.BASE);
  p.tone(p.poly([a, [x + w * 0.1 + tilt * 0.4, y - h * 0.45], [x, y], d, e]), r, T.LIGHT);
  p.tone(p.poly([[x + w * 0.35 + tilt * 0.4, y - h * 0.42], b, c, [x + w * 0.2, y]]), r, T.SHADE);
  p.line(x + tilt - w * 0.25, y - h * 0.8, x - w * 0.55 + tilt * 0.4, y - h * 0.45, r[T.SHINE]);
}
/** 위를 향한 칼 */
export function blade(p: Pen, r: Ramp, k: Ramp, len = 13, w = 2.6): void {
  p.tone(p.poly([[0, -len], [w, -len + w * 1.5], [w, 4], [-w, 4], [-w, -len + w * 1.5]]), r, T.BASE);
  p.tone(p.poly([[0, -len], [0, 4], [-w, 4], [-w, -len + w * 1.5]]), r, T.LIGHT);
  p.tone(p.poly([[0, -len + 1], [w * 0.28, -len + 3], [w * 0.28, 4], [-w * 0.28, 4], [-w * 0.28, -len + 3]]), r, T.SHADE);
  p.tone(p.poly([[-w, -len + w * 1.5], [-w * 0.55, -len + w], [-w * 0.55, 3], [-w, 3]]), r, T.SHINE);
  p.fill(p.poly([[-6, 3], [-7, 5.4], [-2, 6.4], [2, 6.4], [7, 5.4], [6, 3], [2, 4], [-2, 4]]), k, { w: 1.5 });
  p.tone(p.box(-1.2, 6, 2.4, 5), Q.leather, T.BASE); p.tone(p.box(-1.2, 6, 1, 5), Q.leather, T.LIGHT);
  p.ball(0, 11.8, 1.8, 1.8, k);
}
export function seed(p: Pen, x: number, y: number, s: number, rot = 0, r: Ramp = Q.seed): void {
  const c = Math.cos(rot), n = Math.sin(rot), q = (u: number, v: number): Pt => [x + (u * c - v * n) * s, y + (u * n + v * c) * s];
  p.fill(p.curve([q(0, -1.5), q(0.75, -0.2), q(0.7, 0.8), q(0, 1.2), q(-0.7, 0.8), q(-0.75, -0.2)]), r, { w: s * 0.8 });
}
/** 꼭지 잎관 */
export function calyx(p: Pen, r: Ramp, x: number, y: number, w: number): void {
  const t = (a: number, l: number): Pt[] => leafPts(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.62, w * 0.26);
  for (const [a, l, n] of [[2.75, 1, 2], [0.4, 1, 2], [1.57, 0.8, 3], [3.5, 0.8, 4], [-0.35, 0.8, 3], [-1.57, 0.5, 4]] as const) p.tone(p.local(shape.poly(smooth(t(a, l * w), 4))), r, n);
  p.tone(p.stroke([[x, y], [x + w * 0.1, y - w * 0.35], [x + w * 0.35, y - w * 0.55]], w * 0.24, w * 0.2), r, T.SHADE);
}
/** 사악한 토마토 얼굴 */
export function tomatoFace(p: Pen, r: Ramp, x: number, y: number, rad: number, mood: 'evil' | 'ouch' = 'evil'): void {
  const u = rad / 10;
  p.fill(p.local(shape.blob(x, y, rad, rad * 0.9, 5, 0.025, 1.2)), r, { w: rad * 0.95, bounce: 0.8, gloss: 0.3 });
  p.tone(p.oval(x - rad * 0.55, y - rad * 0.45, u * 1.4, u), r, T.SHINE);
  const dark = M('wine'), eye = M('gold4');
  if (mood === 'ouch') {
    for (const sg of [-1, 1]) p.flat(p.path([[x + sg * 5.2 * u, y - 3.4 * u], [x + sg * 2.4 * u, y - 1.4 * u], [x + sg * 5.2 * u, y + 0.4 * u]], 1.4 * u), dark);
    p.flat(p.oval(x, y + 4.4 * u, 2.6 * u, 2.6 * u), dark); p.tone(p.oval(x, y + 5.6 * u, 1.6 * u, 1.1 * u), Q.flesh, T.BASE);
  } else {
    for (const sg of [-1, 1]) {
      p.flat(p.poly([[x + sg * 7 * u, y - 4.6 * u], [x + sg * 1.2 * u, y - 1.6 * u], [x + sg * 2.2 * u, y + u], [x + sg * 5.6 * u, y + 0.8 * u]]), dark);
      p.flat(p.poly([[x + sg * 6 * u, y - 3 * u], [x + sg * 2.2 * u, y - u], [x + sg * 2.8 * u, y + 0.4 * u], [x + sg * 5.2 * u, y + 0.2 * u]]), eye);
    }
    p.flat(p.poly([[x - 6.4 * u, y + 2.2 * u], [x - 3.4 * u, y + 3.2 * u], [x + 3.4 * u, y + 3.2 * u], [x + 6.4 * u, y + 2.2 * u], [x + 3.6 * u, y + 6.6 * u], [x - 3.6 * u, y + 6.6 * u]]), dark);
    if (rad >= 7) for (const tx of [-3.6, 0.2, 3.4]) p.flat(p.poly([[x + (tx - 1.3) * u, y + 3 * u], [x + (tx + 1.3) * u, y + 3 * u], [x + tx * u, y + 5 * u]]), CREAM);
  }
  calyx(p, Q.leaf, x, y - rad * 0.82, rad * 0.85);
}
/** 폭발 과즙: 튀어나온 혀와 방울 */
export function burst(p: Pen, r: Ramp, rad: number, seed0: number): void {
  p.fill(p.local(shape.splat(0, 0, rad, rad, seed0, 0.72)), r, { w: 3, gloss: 0.6 });
  p.tone(p.local(shape.splat(0, 0, rad * 0.58, rad * 0.58, seed0 + 3, 0.5)), r, T.LIGHT);
  p.tone(p.local(shape.splat(-1, -1, rad * 0.3, rad * 0.3, seed0 + 5, 0.4)), r, T.SHINE);
}
export const rad = (d: number): number => (d * Math.PI) / 180;
export const polar = (a: number, r: number, sy = 1): Pt => [Math.cos(rad(a)) * r, Math.sin(rad(a)) * r * sy];
/** 소용돌이 점들 */
export const spiral = (r0: number, r1: number, a0: number, turns: number, sy = 1, n = 22): Pt[] => Array.from({ length: n + 1 }, (_, i) => polar(a0 + (turns * 360 * i) / n, r0 + ((r1 - r0) * i) / n, sy));
/** 꼬리가 가는 속도선 */
export const streak = (p: Pen, r: Ramp, x0: number, y0: number, x1: number, y1: number, w: number): void => { p.tone(p.path([[x0, y0], [x1, y1]], 0.6, w), r, T.LIGHT); };
