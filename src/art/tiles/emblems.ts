// 전장 중앙 문양: 128×128 바닥 문장(돌 고리 + 상징)과 상징만 담은 80×80 소품. 모두 바닥에 박힌 돋을새김이라 밟고 지나갈 수 있다.

import type { PixelBuf } from '@/core/contracts';
import { ball, createBuf, dot, ellipse, form, hash2, line, M, mix, noteRamp, paint, poly, RAMPS, rect, shade, shape, solid, strokeShape, type Pt, type Shape } from '../core';
import { bone, box, cyl, finish, flame, inlay, skull, tone } from '../props/parts';
import { kitOf, type ArenaKit } from './kit';

const TAU = Math.PI * 2;
const polar = (cx: number, cy: number, r: number, a: number): Pt => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
/** 중심에서 뻗는 뾰족한 조각 n개 */
function rays(cx: number, cy: number, r0: number, r1: number, n: number, half: number, rot = -Math.PI / 2): Shape {
  return shape.union(...Array.from({ length: n }, (_, i) => { const a = rot + (i * TAU) / n; return shape.poly([polar(cx, cy, r0, a - half), polar(cx, cy, r1, a), polar(cx, cy, r0, a + half)]); }));
}
type MotifFn = (b: PixelBuf, cx: number, cy: number, k: ArenaKit, drop: number) => void;

/** 상징(반지름 32 안) */
const MOTIF: Readonly<Record<string, MotifFn>> = {
  forge: (b, x, y, k, d) => {
    inlay(b, rays(x, y, 22, 32, 16, 0.12), k.acc[0], 2, d);
    const iron = RAMPS.darkIron;
    // 모루
    const anvil = shape.union(shape.poly([[x - 23, y - 2], [x - 10, y - 4], [x + 19, y - 4], [x + 19, y + 4], [x + 8, y + 6], [x + 6, y + 13], [x + 13, y + 16], [x + 13, y + 20], [x - 13, y + 20], [x - 13, y + 16], [x - 6, y + 13], [x - 8, y + 5], [x - 17, y + 3]]));
    inlay(b, anvil, iron, 3, d); rect(b, x - 9, y - 3, 27, 2, tone(iron, 5)); rect(b, x - 6, y + 6, 12, 2, tone(iron, 1));
    // 망치
    inlay(b, shape.rotate(shape.rect(x - 2, y - 26, 4, 22), 0.7, x, y - 8), RAMPS.wood, 2, d);
    inlay(b, shape.rotate(shape.round(x - 8, y - 30, 16, 9, 1.5), 0.7, x, y - 8), iron, 4, d);
    for (const [i, j] of [[-4, -8], [-9, -12], [1, -11], [-14, -7], [5, -8]]) { dot(b, x + i, y + j, k.acc[1][5]); dot(b, x + i, y + j - 1, k.acc[1][3]); }
  },
  ice: (b, x, y, k, d) => {
    const c = k.acc[1];
    ball(b, x, y, 20, 20, RAMPS.ice, { gloss: 1, bounce: 0.6 });
    paint(b, shape.ring(x, y, 19, 20.4), tone(RAMPS.ice, 5));
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 6, p = polar(x, y, 31, a);
      const arm = shape.union(shape.capsule(x, y, p[0], p[1], 1.6, 1), ...[12, 20, 26].flatMap((r) => [-1, 1].map((s) => { const q = polar(x, y, r, a), e = polar(q[0], q[1], r > 22 ? 5 : 8, a + s * 0.8); return shape.capsule(q[0], q[1], e[0], e[1], 1.1, 0.8); })));
      inlay(b, arm, k.acc[0], 4, i < 3 ? d : undefined);
    }
    inlay(b, shape.star(x, y, 7, 4, 6), c, 4); dot(b, x - 2, y - 2, M('cream')); ellipse(b, x - 8, y - 9, 4, 2.4, M('frost'));
  },
  desert: (b, x, y, k, d) => {
    const g = k.acc[0];
    inlay(b, rays(x, y, 19, 32, 8, 0.24), g, 3, d); inlay(b, rays(x, y, 18, 27, 8, 0.2, -Math.PI / 2 + Math.PI / 8), k.acc[2], 3, d);
    shade(b, shape.ellipse(x, y, 19, 19), g, form.sphere(x, y, 26, 26), { gloss: 0.3 }); inlay(b, shape.ring(x, y, 17, 19), g, 2, d);
    // 능글맞은 해의 얼굴
    const L = g[1];
    for (const s of [-1, 1]) { const ex = x + s * 7 - (s < 0 ? 3 : 2); rect(b, ex, y - 4, 5, 1, L); rect(b, ex + 1, y - 3, 3, 2, L); rect(b, ex + (s < 0 ? 1 : 3) - (s > 0 ? 1 : 0), y - 3, 1, 1, g[5]); poly(b, [[x + s * 3, y - 6], [x + s * 10, y - 9], [x + s * 11, y - 7.5], [x + s * 4, y - 5]], L); }
    paint(b, shape.poly([[x - 1.5, y - 2], [x + 2, y - 2], [x + 3, y + 3.5], [x - 2.5, y + 3.5]]), g[4]); line(b, x + 2, y - 1, x + 3, y + 3, g[2]);
    paint(b, shape.and(shape.ellipse(x, y + 6, 8.5, 6), shape.rect(x - 10, y + 7, 20, 8)), L); rect(b, x - 5, y + 7, 3, 2, M('cream')); rect(b, x + 2, y + 7, 3, 2, M('cream')); rect(b, x - 2, y + 10, 5, 1, k.acc[2][3]);
  },
  crystal: (b, x, y, k, d) => {
    const c = k.acc[0];
    inlay(b, rays(x, y, 20, 32, 6, 0.14), c, 2, d);
    // 자수정 심장: 깎인 면
    const heart: Pt[] = [[x, y - 12], [x + 9, y - 21], [x + 19, y - 18], [x + 23, y - 8], [x + 19, y + 4], [x, y + 25], [x - 19, y + 4], [x - 23, y - 8], [x - 19, y - 18], [x - 9, y - 21]];
    inlay(b, shape.poly(heart), c, 3, d);
    const f = (pts: Pt[], t: number): void => poly(b, pts, tone(c, t));
    f([[x, y - 12], [x - 9, y - 21], [x - 13, y - 8], [x, y - 3]], 4); f([[x - 9, y - 21], [x - 19, y - 18], [x - 23, y - 8], [x - 13, y - 8]], 5); f([[x - 23, y - 8], [x - 13, y - 8], [x - 10, y + 5], [x - 19, y + 4]], 4);
    f([[x - 13, y - 8], [x, y - 3], [x, y + 8], [x - 10, y + 5]], 3); f([[x, y - 12], [x + 9, y - 21], [x + 13, y - 8], [x, y - 3]], 3); f([[x + 9, y - 21], [x + 19, y - 18], [x + 23, y - 8], [x + 13, y - 8]], 4);
    f([[x, y - 3], [x + 13, y - 8], [x + 10, y + 5], [x, y + 8]], 2); f([[x + 23, y - 8], [x + 13, y - 8], [x + 10, y + 5], [x + 19, y + 4]], 1); f([[x - 19, y + 4], [x - 10, y + 5], [x, y + 8], [x, y + 25]], 3); f([[x + 19, y + 4], [x + 10, y + 5], [x, y + 8], [x, y + 25]], 1);
    line(b, x - 18, y - 15, x - 14, y - 17, M('cream')); dot(b, x - 20, y - 12, M('cream')); line(b, x - 3, y - 11, x - 7, y - 15, c[5]);
  },
  forest: (b, x, y, k, d) => {
    const g = k.acc[1], l = RAMPS.leaf;
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8 + 0.2, p = polar(x, y, 22, a); inlay(b, shape.ellipse(p[0], p[1], 11, 4.6, a), l, 2, d); const q = polar(x, y, 31, a), o = polar(x, y, 12, a); line(b, o[0], o[1], q[0], q[1], l[1]); }
    for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6 - Math.PI / 2, p = polar(x, y, 13, a); inlay(b, shape.ellipse(p[0], p[1], 11, 6.4, a), g, 3, l[1]); const o = polar(x, y, 8, a), q = polar(x, y, 19, a); line(b, o[0], o[1], q[0], q[1], g[2]); }
    ball(b, x, y, 8, 8, RAMPS.seed, { gloss: 0.4 });
    for (let i = 0; i < 14; i++) { const p = polar(x, y, 2 + (i % 3) * 2.2, i * 2.4); dot(b, p[0], p[1], i % 2 ? RAMPS.seed[2] : RAMPS.seed[1]); }
  },
  brass: (b, x, y, k, d) => {
    const g = k.acc[1];
    inlay(b, shape.ring(x, y, 28, 31), k.acc[0], 3, d);
    for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; const p = polar(x, y, 25.5, a); inlay(b, shape.ellipse(p[0], p[1], i % 3 ? 1.4 : 2.4, i % 3 ? 1.4 : 2.4), g, 4); }
    // 큰 태엽
    const spiral: Shape = (px, py) => { const dx = px - x, dy = py - y, r = Math.hypot(dx, dy); if (r > 22 || r < 3) return false; const a = (Math.atan2(dy, dx) + TAU) % TAU, v = (r - (a / TAU) * 6) % 6; return v > 0.4 && v < 3.2; };
    spiral.box = [x - 22, y - 22, x + 22, y + 22];
    inlay(b, spiral, g, 3, d);
    inlay(b, shape.round(x - 4, y - 4, 8, 8, 2), k.acc[2], 3, d); dot(b, x - 2, y - 2, k.acc[2][5]); inlay(b, shape.capsule(x + 20, y + 3, x + 27, y + 9, 2.4), g, 4, d);
  },
  gothic: (b, x, y, k, d) => {
    // 성배 뒤의 달은 차가운 보랏빛 돌(붉은 원판은 공격 예고·붉은 적과 겹친다). 성배 안의 술만 붉다
    const r = k.acc[2], wine = k.acc[0], g = RAMPS.gold;
    paint(b, shape.ellipse(x, y, 29, 29), mix(k.wall[1], k.acc[2][1], 0.4));
    inlay(b, shape.ellipse(x, y - 5, 22, 22), r, 3, d); ellipse(b, x - 8, y - 12, 3.6, 3, tone(r, 2)); ellipse(b, x + 7, y - 4, 4.4, 4, tone(r, 2)); ellipse(b, x + 2, y - 19, 2.4, 2, tone(r, 2)); ellipse(b, x - 14, y - 3, 2, 2, tone(r, 2));
    // 성배
    const cup = shape.union(shape.poly([[x - 11, y - 8], [x + 11, y - 8], [x + 9, y + 3], [x + 3, y + 8], [x - 3, y + 8], [x - 9, y + 3]]), shape.rect(x - 2, y + 7, 4, 10), shape.poly([[x - 9, y + 23], [x - 5, y + 17], [x + 5, y + 17], [x + 9, y + 23]]));
    inlay(b, cup, g, 3, r[1]); ellipse(b, x, y - 8, 11, 2.6, g[5]); ellipse(b, x, y - 7.6, 9, 1.8, wine[2]); rect(b, x - 6, y - 5, 2, 8, g[5]); ellipse(b, x, y + 12, 3.6, 2, g[4]); inlay(b, shape.poly([[x, y - 4], [x + 3, y], [x, y + 4], [x - 3, y]]), r, 4);
  },
  sky: (b, x, y, k, d) => {
    const c = k.acc[0], g = k.acc[1];
    inlay(b, shape.ring(x, y, 25, 27), g, 3, d);
    for (const [n, r, w, rot, ramp] of [[4, 27, 6, Math.PI / 4, RAMPS.iron], [4, 32, 7, 0, c]] as const)
      for (let i = 0; i < n; i++) { const a = rot + (i * TAU) / n - Math.PI / 2, p = polar(x, y, r, a), q1 = polar(x, y, w, a - Math.PI / 4), q2 = polar(x, y, w, a + Math.PI / 4); poly(b, [[p[0] + 1, p[1] + 1], [q1[0] + 1, q1[1] + 1], [x, y], [q2[0] + 1, q2[1] + 1]], d); poly(b, [p, q1, [x, y]], tone(ramp, 4)); poly(b, [p, q2, [x, y]], tone(ramp, 2)); }
    ball(b, x, y, 5, 5, g, { gloss: 0.6 }); noteRamp(b, c);
  },
  coral: (b, x, y, k, d) => {
    const p = k.acc[1], s = k.acc[0];
    inlay(b, rays(x, y + 6, 24, 33, 5, 0.12, Math.PI * 0.15), s, 3, d);
    for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) * (Math.PI / 9), e = polar(x, y + 15, 34 - Math.abs(i - 4) * 1.6, a), q1 = polar(x, y + 15, 32 - Math.abs(i - 4) * 1.6, a - 0.15), q2 = polar(x, y + 15, 32 - Math.abs(i - 4) * 1.6, a + 0.15); inlay(b, shape.poly([[x, y + 18], q1, e, q2]), p, i % 2 ? 4 : 3, d); line(b, x, y + 15, e[0], e[1], tone(p, 2)); }
    inlay(b, shape.poly([[x - 11, y + 14], [x + 11, y + 14], [x + 7, y + 21], [x - 7, y + 21]]), p, 3, d);
    for (let r = 14; r < 28; r += 6) paint(b, shape.sector(x, y + 15, r, r + 1, Math.PI * 1.08, Math.PI * 1.92), tone(p, 2), { mode: 'atop' });
    ball(b, x, y + 9, 7.5, 7.5, RAMPS.clothWhite, { gloss: 1, bounce: 0.6 }); ellipse(b, x - 2.5, y + 6.5, 2, 1.6, M('cream')); paint(b, shape.sub(shape.ellipse(x, y + 9, 7.5, 7.5), shape.ellipse(x - 1, y + 8, 7.2, 7.2)), k.acc[2][4]);
  },
  storm: (b, x, y, k, d) => {
    const c = k.acc[2], yel = k.acc[0];
    for (let i = 0; i < 3; i++) { inlay(b, shape.ring(x, y, 13 + i * 6.5, 16.2 + i * 6.5), c, 3, d); }
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8, p = polar(x, y, 30, a); inlay(b, shape.ellipse(p[0], p[1], 2.4, 2.4), k.acc[1], 3, d); }
    paint(b, shape.ellipse(x, y, 12.4, 12.4), k.tone[0]);
    for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + Math.PI / 4; const dir = (r: number, o: number): Pt => [x + Math.cos(a) * r - Math.sin(a) * o, y + Math.sin(a) * r + Math.cos(a) * o]; inlay(b, shape.poly([dir(10, -2), dir(19, -4), dir(18, 0), dir(31, 1.5), dir(20, 4.5), dir(21, 1), dir(10, 2)]), yel, 4, d); }
    ball(b, x, y, 8, 8, k.acc[1], { gloss: 1 }); poly(b, [[x + 2, y - 7], [x - 4, y + 1], [x, y + 1], [x - 2, y + 7], [x + 4, y - 1], [x, y - 1]], M('lemon'));
  },
  crypt: (b, x, y, k, d) => {
    const r = RAMPS.bone;
    paint(b, shape.ellipse(x, y, 30, 30), mix(k.tone[0], k.tone[1], 0.4));
    for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10, p = polar(x, y, 26, a - 0.22), q = polar(x, y, 26, a + 0.22); bone(b, p[0] + 1, p[1] + 1, q[0] + 1, q[1] + 1, [d, d, d, d, d, d]); bone(b, p[0], p[1], q[0], q[1], r); }
    // 왕관 쓴 해골
    for (const s of [-1, 1]) bone(b, x - s * 17, y + 15, x + s * 14, y - 2 + 12, r);
        shade(b, shape.union(shape.ellipse(x, y + 1, 13, 11), shape.round(x - 8, y + 6, 16, 12, 3)), r, form.sphere(x - 1, y + 2, 17, 16), { gloss: 0.2 });
    for (const s of [-1, 1]) { paint(b, shape.ellipse(x + s * 5.5, y + 3, 4, 4), r[1]); paint(b, shape.ellipse(x + s * 5.5 + 0.5, y + 3.5, 2.4, 2.4), k.acc[1][3]); dot(b, x + s * 5.5 - 1, y + 2, k.acc[1][5]); }
    poly(b, [[x, y + 7], [x + 2, y + 11], [x - 2, y + 11]], r[1]); for (let i = -6; i <= 6; i += 3) line(b, x + i, y + 14, x + i, y + 17, r[2]); line(b, x - 8, y + 13, x + 7, y + 13, r[2]);
    inlay(b, shape.poly([[x - 12, y - 7], [x - 14, y - 17], [x - 7, y - 11], [x, y - 20], [x + 7, y - 11], [x + 14, y - 17], [x + 12, y - 7]]), RAMPS.gold, 3, d); for (const i of [-8, 0, 8]) ellipse(b, x + i + 0.5, y - 9, 1.5, 1.5, k.acc[2][3]);
  },
  rift: (b, x, y, k, d) => {
    const c = k.acc[0], p = k.acc[1];
    for (let i = 0; i < 9; i++) { const a = (i * TAU) / 9 + 0.3, l = 24 + 8 * hash2(i, 1, 4), e = polar(x, y, l, a), q1 = polar(x, y, 15, a - 0.28), q2 = polar(x, y, 15, a + 0.28); inlay(b, shape.poly([q1, e, q2]), RAMPS.obsidian, 2 + (i % 2), d); }
    paint(b, shape.blob(x, y, 17, 17, 7, 0.07, 1), k.wall[0]); paint(b, shape.blob(x, y, 15, 15, 7, 0.08, 1.4), tone(c, 1)); paint(b, shape.blob(x + 0.5, y + 0.5, 12, 12, 5, 0.1, 0.7), tone(c, 2)); paint(b, shape.blob(x + 0.5, y + 0.5, 8.4, 8.4, 5, 0.12, 2.1), tone(c, 3));
    paint(b, shape.ellipse(x + 0.5, y + 0.5, 4.6, 7), k.wall[0]); paint(b, shape.ellipse(x + 0.5, y + 0.5, 2.2, 5), tone(p, 5)); dot(b, x - 4, y - 5, M('cream')); dot(b, x - 3, y - 5, M('cream'));
    for (let i = 0; i < 4; i++) paint(b, strokeShape([polar(x, y, 11, i * 1.57 + 0.4), polar(x, y, 14, i * 1.57 + 0.9), polar(x, y, 14.5, i * 1.57 + 1.5)], 2, 0.6), tone(p, 4));
  },
  library: (b, x, y, k, d) => {
    const pg = k.acc[1], cv = k.acc[0];
    inlay(b, shape.ring(x, y, 28.5, 31.5), k.acc[2], 2, d);
    inlay(b, shape.poly([[x - 27, y - 15], [x, y - 11], [x + 27, y - 15], [x + 27, y + 17], [x, y + 21], [x - 27, y + 17]]), cv, 2, d);
    for (const s of [-1, 1]) { const pgS = shape.poly([[x, y - 12], [x + s * 10, y - 17], [x + s * 24, y - 15], [x + s * 24, y + 13], [x + s * 10, y + 12], [x, y + 17]]); inlay(b, pgS, pg, s < 0 ? 4 : 3, cv[1]); for (let i = 0; i < 6; i++) { const yy = y - 9 + i * 4; if (i === 2 && s > 0) continue; for (let t = 4; t < 20; t++) if (hash2(t >> 1, i, s + 3) < 0.85) dot(b, x + s * t, yy - Math.round((Math.sin((t / 24) * Math.PI)) * 3), tone(pg, s < 0 ? 2 : 1)); } }
    line(b, x, y - 11, x, y + 17, tone(pg, 1)); inlay(b, shape.star(x + 13, y - 3, 5, 2.2, 5), k.acc[0], 4); rect(b, x - 1, y + 16, 3, 9, RAMPS.clothRed[3]); rect(b, x - 1, y + 16, 1, 9, RAMPS.clothRed[4]);
  },
  astral: (b, x, y, k, d) => {
    const g = k.acc[0];
    paint(b, shape.ellipse(x, y, 30, 30), mix(k.void, k.tone[1], 0.4));
    for (let i = 0; i < 26; i++) { const p = polar(x, y, 28 * Math.sqrt(hash2(i, 1, 6)), hash2(i, 2, 6) * TAU); dot(b, p[0], p[1], i % 4 ? k.tone[6] : g[5]); }
    inlay(b, shape.ring(x, y, 28, 31), g, 3, d);
    const band = (rx: number, ry: number, rot: number): Shape => shape.sub(shape.ellipse(x, y, rx, ry, rot), shape.ellipse(x, y, rx - 2.6, ry - 2.6, rot));
    inlay(b, band(24, 24, 0), RAMPS.bronze, 3, d); inlay(b, band(24, 8, -0.45), g, 3, d); inlay(b, band(9, 23, -0.45), RAMPS.bronze, 4, d);
    inlay(b, shape.capsule(x - 24, y + 20, x + 22, y - 18, 1.1), k.acc[2], 3, d); inlay(b, shape.poly([[x + 28, y - 23], [x + 24, y - 13], [x + 18, y - 20]]), g, 4, d); inlay(b, shape.poly([[x - 29, y + 21], [x - 22, y + 16], [x - 20, y + 20], [x - 25, y + 26]]), k.acc[2], 4, d);
    ball(b, x, y, 8, 8, k.acc[2], { gloss: 0.6, bounce: 0.4 }); paint(b, strokeShape([[x - 7, y + 1], [x, y + 4], [x + 7, y]], 1.6, 1.6), tone(k.acc[2], 2)); ellipse(b, x - 3, y - 4, 2, 1.4, M('cream'));
  },
  alchemy: (b, x, y, k, d) => {
    const g = k.acc[1], l = k.acc[0];
    inlay(b, shape.sub(shape.poly([[x, y - 32], [x + 29, y + 18], [x - 29, y + 18]]), shape.poly([[x, y - 27], [x + 24.5, y + 15.4], [x - 24.5, y + 15.4]])), g, 3, d); inlay(b, shape.ring(x, y + 2, 17, 19), g, 3, d);
    for (const [px, py] of [[x, y - 30], [x + 27, y + 17], [x - 27, y + 17]]) { ball(b, px, py, 4, 4, k.acc[2], { gloss: 0.7 }); }
    // 작은 얼굴이 든 식물
    inlay(b, shape.ellipse(x, y + 7, 10, 9), RAMPS.bone, 3, d); for (const s of [-1, 1]) { inlay(b, shape.ellipse(x + s * 9, y - 8, 8, 4.2, s * -0.6), l, 3, d); inlay(b, shape.ellipse(x + s * 12, y + 4, 5, 2, s * 0.5), RAMPS.bone, 2); }
    inlay(b, shape.ellipse(x, y - 13, 4, 8), l, 4, d); line(b, x, y - 18, x, y - 4, l[1]);
    rect(b, x - 5, y + 5, 2, 3, M('umber')); rect(b, x + 4, y + 5, 2, 3, M('umber')); dot(b, x - 5, y + 5, M('cream')); dot(b, x + 4, y + 5, M('cream')); rect(b, x - 3, y + 11, 7, 1, M('umber')); rect(b, x - 2, y + 12, 5, 1, M('red2')); dot(b, x - 4, y + 10, M('umber')); dot(b, x + 4, y + 10, M('umber'));
  },
};

/** 상징 소품(88×104): 계단 받침 위에 선 둥근 비석. 앞면에 상징을 새겼고 오른쪽으로 두께가 보인다. 기준점은 발밑 */
export const EMBLEM_PROP = { w: 88, h: 104, ax: 44, ay: 99 } as const;
export function emblemProp(set: string): PixelBuf {
  const k = kitOf(set), { w: W, h: H } = EMBLEM_PROP, b = createBuf(W, H), cx = 44, g = H - 5, r = k.wall;
  // 받침 두 단
  box(b, 8, g - 15, 72, 15, 7, r, { seed: 2, face: 'brick', bw: 9, bh: 4 });
  box(b, 17, g - 24, 54, 11, 5, r, { seed: 5 });
  const cy = g - 24 - 31;
  // 비석 두께(오른쪽 아래로 보이는 옆면)와 받침에 꽂힌 발
  paint(b, shape.ellipse(cx + 4, cy + 2, 36, 36), tone(r, 1));
  paint(b, shape.ellipse(cx + 2.5, cy + 1, 36, 36), tone(r, 2));
  box(b, cx - 12, g - 30, 24, 8, 2, r, { seed: 7 });
  disc(b, cx, cy, 36, k);
  // 비석 테두리: 위쪽 빛, 아래쪽 그늘
  paint(b, shape.sub(shape.ellipse(cx, cy, 36, 36), shape.ellipse(cx + 0.6, cy + 0.8, 35.4, 35.4)), tone(r, 5));
  MOTIF[set](b, cx, cy, k, k.tone[0]);
  // 받침 앞의 작은 불꽃 그릇 둘
  for (const s of [-1, 1]) { flame(b, cx + s * 31, g - 22, 6, 9, 0.3 + s * 0.2, k.glowRamp); cyl(b, cx + s * 31, g - 23, 9, 6, RAMPS.darkIron, { cap: 1.6, hollow: k.glowRamp[3], metal: true }); }
  finish(b, { ground: g });
  return b;
}
function disc(b: PixelBuf, cx: number, cy: number, r: number, k: ArenaKit): void {
  const f = k.tone;
  noteRamp(b, k.floor);
  paint(b, shape.ellipse(cx, cy, r, r), (x, y) => {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx), seg = ((a + TAU) / TAU) * 20, sf = seg - Math.floor(seg), lit = -(Math.cos(a) * 0.63 + Math.sin(a) * 0.77);
    if (d > r - 1) return f[0];
    if (d > r - 5) return sf < 0.06 ? f[0] : f[d > r - 2 ? (lit > 0 ? 6 : 2) : d < r - 4 ? (lit > 0 ? 2 : 6) : 4 + (hash2(Math.floor(seg), 1, 3) < 0.3 ? -1 : 0)];
    if (d > r - 6) return f[lit > 0 ? 0 : 1];
    return f[hash2(x, y, 8) < 0.04 ? 1 : d > r - 9 && lit > 0 ? 1 : 2];
  });
}
/** 바깥 고리의 윤곽 반지름(각도 a, 라디안). 생태계마다 톱니·파도·가시·잎·구름 같은 다른 실루엣 */
const tri = (v: number): number => 1 - Math.abs(((v % 1) + 1) % 1 * 2 - 1);
const OUTER: Readonly<Record<string, (a: number) => number>> = {
  forge: (a) => (tri((a / TAU) * 20) > 0.5 ? 63 : 58.5), // 각진 톱니
  brass: (a) => 59 + Math.min(1, Math.max(0, (tri((a / TAU) * 32) - 0.35) * 4)) * 4,
  ice: (a) => 55.5 + Math.pow(tri((a / TAU) * 12), 3) * 8, // 얼음 가시
  desert: (a) => 56 + Math.pow(tri((a / TAU) * 16), 2) * (Math.floor((a / TAU) * 16 + 0.5) % 2 ? 4 : 7.5), // 긴·짧은 햇살
  coral: (a) => 59.5 + Math.sin(a * 14) * 2 + Math.sin(a * 28 + 1) * 0.8, // 파도
  gothic: (a) => 58 + Math.abs(Math.cos(a * 6)) * 5, // 장미창 꽃잎
  storm: (a) => 58 + tri((a / TAU) * 18 + (Math.floor((a / TAU) * 9) % 2) * 0.3) * 5, // 번개 톱날
  rift: (a) => 56 + hash2(Math.floor((a / TAU) * 23), 1, 4) * 7,
  library: (a) => { const n = 8, q = ((a / TAU) * n) % 1 - 0.5; return 62 * Math.cos(Math.PI / n) / Math.cos((q * TAU) / n); }, // 팔각
  alchemy: (a) => { const n = 6, q = ((a / TAU) * n) % 1 - 0.5; return 62.5 * Math.cos(Math.PI / n) / Math.cos((q * TAU) / n); }, // 육각
  astral: (a) => 56 + Math.pow(tri((a / TAU) * 8), 4) * 7.5, // 여덟 별끝
  crystal: (a) => { const n = 12, q = ((a / TAU) * n) % 1 - 0.5; return 61 * Math.cos(Math.PI / n) / Math.cos((q * TAU) / n); },
  crypt: () => 56, forest: () => 55, sky: () => 55, // 덧붙임(뼈·잎·구름)이 윤곽을 만든다
};
/**
 * 판의 거리 재기: 둥근 판이 아닌 전장. 용광로는 모서리를 깎은 쇠 판(네모), 사막은 네모 판석, 빙결은 육각 얼음판.
 * 고리·글자띠가 이 거리를 따라 돌아 판 모양 자체가 달라진다(가운데 원판은 그대로 둥글다).
 */
const METRIC: Readonly<Partial<Record<string, (dx: number, dy: number) => number>>> = {
  forge: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.64),
  desert: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)),
  ice: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dx) * 0.5 + Math.abs(dy) * 0.866),
  // 연금: 꼭짓점이 위아래인 육각(삼각 문양과 맞물린다)
  alchemy: (dx, dy) => Math.max(Math.abs(dy), Math.abs(dy) * 0.5 + Math.abs(dx) * 0.866),
  // 도서관: 모서리를 접은 책 표지 같은 판
  library: (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy), (Math.abs(dx) + Math.abs(dy)) * 0.72),
  // 자수정: 네 끝이 뾰족한 보석 판
  crystal: (dx, dy) => (Math.abs(dx) + Math.abs(dy)) * 0.55 + Math.max(Math.abs(dx), Math.abs(dy)) * 0.43,
};
const FLAT_RIM: Readonly<Partial<Record<string, number>>> = { forge: 62, desert: 62.5, ice: 62, alchemy: 62, library: 62, crystal: 62 };
/** 덧붙이는 윤곽: 뼈 고리, 잎 화환, 구름 */
function rim(b: PixelBuf, k: ArenaKit, c: number): void {
  if (k.set === 'crypt') {
    for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16, p = polar(c, c, 58.5, a - 0.15), q = polar(c, c, 58.5, a + 0.15); bone(b, p[0] + 1, p[1] + 1, q[0] + 1, q[1] + 1, [k.tone[0], k.tone[0], k.tone[0], k.tone[0], k.tone[0], k.tone[0]]); bone(b, p[0], p[1], q[0], q[1], RAMPS.bone); }
    for (let i = 0; i < 4; i++) { const p = polar(c, c, 58, (i * TAU) / 4 + TAU / 8); skull(b, Math.round(p[0] - 4.5), Math.round(p[1] - 4), false, k.acc[1][3]); }
  } else if (k.set === 'forest') {
    for (let i = 0; i < 22; i++) { const a = (i * TAU) / 22, p = polar(c, c, 56.5, a); inlay(b, shape.ellipse(p[0], p[1], 5.6, 2.6, a + Math.PI / 2 + 0.5), i % 2 ? RAMPS.leaf : RAMPS.moss, 3, k.tone[0]); }
    for (let i = 0; i < 6; i++) { const p = polar(c, c, 57, (i * TAU) / 6 + 0.2); tomatoFruitAt(b, p[0], p[1]); }
  } else if (k.set === 'sky') {
    for (let i = 0; i < 16; i++) { const a = (i * TAU) / 16, p = polar(c, c, 56.5, a); ball(b, p[0], p[1], 6, 5, CLOUD, { gloss: 0.6 }); }
  }
}
/** 구름 램프: 흰빛과 푸른 그늘(천 흰색은 누렇게 떠서 빵처럼 보였다) */
const CLOUD = [M('navy'), M('steel2'), M('blue4'), mix(M('frost'), M('blue4'), 0.25), M('frost'), M('cream')] as const;
const tomatoFruitAt = (b: PixelBuf, x: number, y: number): void => { ball(b, x, y + 0.5, 2.6, 2.4, RAMPS.tomato, { gloss: 0.8 }); dot(b, x, y - 2, RAMPS.leaf[3]); dot(b, x - 1, y - 2, RAMPS.leaf[2]); };
/** 바닥 문장(128×128) */
export function emblem(set: string): PixelBuf {
  // 붉은달 성당의 고리·글자는 놋쇠: 붉은 고리가 바닥 가운데에서 공격 예고처럼 보였다
  const k = kitOf(set), b = createBuf(128, 128), f = k.tone, c = 64, a0 = set === 'gothic' ? RAMPS.gold : k.acc[0], flat = FLAT_RIM[set], R = flat ? () => flat : OUTER[set] ?? (() => 62), runes = k.order % 2 === 1, dist = METRIC[set];
  noteRamp(b, k.floor);
  paint(b, dist ? shape.rect(0, 0, 128, 128) : shape.ellipse(c, c, 63.5, 63.5), (x, y) => {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = dist ? dist(dx, dy) : Math.hypot(dx, dy), a = Math.atan2(dy, dx), lit = -(Math.cos(a) * 0.63 + Math.sin(a) * 0.77), r = R(a);
    if (d > r) return 0;
    if (d > 54) { // 바깥 고리 돌: 윤곽 쪽 1px 테, 빛 받는 쪽은 밝다
      const s = ((a + TAU) / TAU) * 24, sf = s - Math.floor(s), h = hash2(Math.floor(s) % 24, 5, 3);
      if (d > r - 1) return f[1];
      if (d > r - 2.2) return f[lit > 0 ? 7 : 2];
      if (sf < 0.04 && r - d > 3) return f[1];
      if (d < 55) return f[lit > 0 ? 2 : 6];
      return f[4 + (h < 0.3 ? -1 : h > 0.8 ? 1 : 0)];
    }
    if (d > 53) return f[1];
    if (d > 51.4) return tone(a0, lit > 0 ? 3 : 2);
    if (d > 50.6) return f[1];
    if (d > 40) {
      const s = ((a + TAU) / TAU) * 24, sf = s - Math.floor(s), m = Math.floor(s) % 24, g = hash2(m, 2, k.order);
      if (runes) { // 글자 고리
        const u = (sf - 0.5) * d * (TAU / 24), v = d - 45;
        const rune = (Math.abs(u) < 0.8 && Math.abs(v) < 3) || (g < 0.35 && Math.abs(v - u * 0.8) < 0.8 && Math.abs(u) < 3) || (g > 0.3 && g < 0.7 && Math.abs(v + 2) < 0.7 && Math.abs(u) < 2.6) || (g > 0.6 && Math.abs(v + u) < 0.8 && Math.abs(u) < 3);
        if (rune && m % 2 === 0) return mix(tone(a0, 2), f[4], 0.3);
        if (m % 2 === 1 && Math.abs(u) + Math.abs(v) < 3) return tone(k.acc[1], lit > 0 ? 3 : 2);
      } else { // 부채꼴 판: 판마다 명도가 다르고 이음줄이 있다
        if (sf < 0.06) return f[1];
        if (sf < 0.12) return f[lit > 0 ? 5 : 2];
        return f[3 + (g < 0.3 ? -1 : g > 0.75 ? 1 : 0) + (d > 49 && lit > 0 ? 1 : 0)];
      }
      return f[hash2(x, y, 6) < 0.04 ? 2 : 3];
    }
    return f[1];
  });
  rim(b, k, c);
  disc(b, c, c, 40, k);
  MOTIF[set](b, c, c, k, f[0]);
  // 닳고 이 빠진 곳
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const d = Math.hypot(x - c, y - c); if (d > 40 && d < 60 && solid(b, x, y)) { const n = hash2(x >> 1, y >> 1, 21 + k.order); if (n < 0.02) dot(b, x, y, f[2]); } }
  return b;
}
