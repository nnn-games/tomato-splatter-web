// 타이틀 배경(가로 640 × 세로 270, 가운데 480이 안전 영역)과 로비 북쪽 원경 세 겹.
// 타이틀 순서: sky → clouds(가로 반복) → king(8프레임) → castle → fog(가로 반복) → road → embers(8프레임).

import type { PixelBuf, Sprite } from '@/core/contracts';
import { alpha, ball, bezier, blendPx, blit, createBuf, dot, fbm, form, getPx, hash2, ink, line, M, mix, noteRamp, outline, paint, poly, RAMPS, rect, rowShift, setPx, shade, shape, solid, stepTones, strokeShape, tubeCurve, type Pt, type Ramp } from '../core';
const getPxOf = getPx;
import { lazySprite } from '../enemies/rig';
import { animate, still, wave } from '../registry';
import { archShape, cloth, hangingVine, inlay, ivy, masonry, recess, rock, seat, tone } from '../props/parts';

export const TITLE_W = 640, TITLE_H = 270;
const W = TITLE_W, H = TITLE_H, CX = W / 2;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const ramp = (...c: string[]): Ramp => c.map((s) => ink(s));

/** 세로 색띠. 이웃한 단 사이만 격자로 섞는다 */
function bands(b: PixelBuf, stops: readonly (readonly [number, string])[], steps: number, warp: (x: number) => number = () => 0): void {
  const cols = Array.from({ length: steps + 1 }, (_, i) => { const y = (i / steps) * stops[stops.length - 1][0]; let k = 1; while (k < stops.length - 1 && stops[k][0] < y) k++; const [y0, c0] = stops[k - 1], [y1, c1] = stops[k]; return mix(ink(c0), ink(c1), Math.max(0, Math.min(1, (y - y0) / (y1 - y0)))); });
  const end = stops[stops.length - 1][0];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    const v = Math.max(0, Math.min(steps - 0.001, ((y + warp(x)) / end) * steps)), f = v - Math.floor(v), d = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    setPx(b, x, y, cols[Math.floor(v) + (f > 0.32 + d * 0.36 ? 1 : 0)]);
  }
}

/* ───────────── 하늘과 구름 ───────────── */

function sky(): PixelBuf {
  const b = createBuf(W, H);
  bands(b, [[0, '#131035'], [48, '#241a52'], [92, '#4a2166'], [128, '#83295f'], [158, '#bf3d55'], [184, '#e8674a'], [206, '#f99a4c'], [228, '#fecb6e'], [270, '#ffe09a']], 15, (x) => 12 * (1 - Math.min(1, Math.abs(x - CX) / 300)) ** 1.4 * 1.6);
  for (let i = 0; i < 150; i++) { const x = Math.floor(hash2(i, 1, 4) * W), y = Math.floor(hash2(i, 2, 4) ** 1.6 * 110), k = hash2(i, 3, 4); setPx(b, x, y, k > 0.8 ? M('cream') : k > 0.4 ? mix(M('lilac'), M('plum2'), 0.35) : M('plum2')); if (k > 0.94) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) blendPx(b, x + dx, y + dy, alpha(M('lilac'), 0.4)); }
  // 왕 뒤로 퍼지는 빛줄기
  for (let y = 20; y < 215; y++) for (let x = 0; x < W; x++) { const dx = x - CX, dy = y - 190, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy); const s = Math.sin(a * 22 + 1) + Math.sin(a * 9); if (s > 0.9 && d > 90 && d < 330) blendPx(b, x, y, alpha(M('gold3'), 0.1 * (1 - d / 330))); }
  return b;
}
/** 가로 640 주기로 이어지는 구름 두 줄 */
function clouds(): PixelBuf {
  const b = createBuf(W, 190);
  const puff = (y0: number, thick: number, seed: number, level: number, cols: readonly [string, string, string, string]): void => {
    const c = cols.map((s) => ink(s)), n = (x: number, y: number): number => fbm((x / W) * 8, y / 26, seed, 4, 8) * 0.72 + fbm((x / W) * 20, y / 9, seed + 7, 2, 20) * 0.28;
    const at = (x: number, y: number): number => n(x, y) - Math.abs(y - y0) / thick;
    for (let y = Math.max(0, y0 - thick); y < Math.min(b.h, y0 + thick); y++) for (let x = 0; x < W; x++) {
      const v = at(x, y) - level;
      if (v <= 0) continue;
      const below = at(x, y + 5) - level, above = at(x, y - 3) - level;
      setPx(b, x, y, below <= 0 ? c[3] : above <= 0 ? c[1] : v > 0.16 ? c[0] : at(x, y + 10) - level <= 0 ? c[2] : c[1]);
    }
  };
  puff(34, 46, 5, 0.3, ['#2b1c52', '#37215c', '#5a2c6a', '#93406f']);
  puff(86, 50, 11, 0.32, ['#4a2160', '#5e2866', '#a23f68', '#e06a5e']);
  puff(136, 40, 17, 0.33, ['#8d2f5a', '#a83a58', '#e2674f', '#fba65c']);
  return b;
}

/** 곡선 덩굴의 바깥쪽에 가시를 세운다. side는 바깥 방향 */
function thorns(b: PixelBuf, ctrl: readonly Pt[], w0: number, w1: number, n: number, side: number, r: Ramp, len: number): void {
  const pts = bezier(ctrl, 60);
  for (let k = 0; k < n; k++) {
    const u = (k + 0.7) / n, i = Math.min(59, Math.max(1, Math.round(u * 60))), [x, y] = pts[i], [px, py] = pts[i - 1], l = Math.hypot(x - px, y - py) || 1, tx = (x - px) / l, ty = (y - py) / l, nx = ty * side, ny = -tx * side, w = (w0 + (w1 - w0) * u) / 2, L = len * (1 - u * 0.4);
    const bx = x + nx * (w - 1.5), by = y + ny * (w - 1.5), p: Pt[] = [[bx - tx * L * 0.36, by - ty * L * 0.36], [bx + nx * L + tx * L * 0.35, by + ny * L + ty * L * 0.35], [bx + tx * L * 0.36, by + ty * L * 0.36]];
    poly(b, p, r[3]); line(b, p[0][0], p[0][1], p[1][0], p[1][1], r[4]);
  }
}
/* ───────────── 왕 토마토 ───────────── */

const KING = ramp('#1e0817', '#3a0c22', '#5e1226', '#86192a', '#b5322f', '#ec6a40');
const KLEAF = ramp('#0d1418', '#14231f', '#1e3826', '#2f522b', '#5a7431', '#c08a3f');
const KX = CX, KY = 138;
/** 몸·잎·덩굴 팔. 프레임마다 다시 그리지 않는다 */
function kingBody(): PixelBuf {
  const b = createBuf(W, H), cx = KX, cy = KY, rx = 112, ry = 86;
  // 덩굴 팔(뒤)
  const arm = (s: number, pts: readonly (readonly [number, number])[], w0: number, w1: number): void => { tubeCurve(b, pts.map(([x, y]) => [cx + s * x, y] as Pt), w0, w1, KLEAF, { gloss: 0.1 }, 26); };
  for (const s of [-1, 1]) {
    const sw = s * 1.2;
    arm(s, [[88, 186], [150, 120], [196, 96 + sw], [226, 150 + sw], [212, 214]], 34, 9);
    arm(s, [[96, 196], [168, 168], [214, 170 + sw], [250, 206], [244, 232]], 22, 6);
    arm(s, [[84, 150], [128, 78], [176, 62 + sw], [188, 100 + sw], [166, 112]], 15, 4);
    thorns(b, [[88, 186], [150, 120], [196, 96 + sw], [226, 150 + sw], [212, 214]].map(([x, y]) => [cx + s * x, y] as Pt), 34, 9, 9, s > 0 ? 1 : -1, KLEAF, 10);
    thorns(b, [[96, 196], [168, 168], [214, 170 + sw], [250, 206], [244, 232]].map(([x, y]) => [cx + s * x, y] as Pt), 22, 6, 7, s > 0 ? 1 : -1, KLEAF, 8);
    thorns(b, [[84, 150], [128, 78], [176, 62 + sw], [188, 100 + sw], [166, 112]].map(([x, y]) => [cx + s * x, y] as Pt), 15, 4, 7, s > 0 ? 1 : -1, KLEAF, 7);
  }
  // 몸
  const sil = shape.union(shape.blob(cx, cy, rx, ry, 7, 0.022, 0.4), shape.ellipse(cx, cy + 24, rx * 0.97, ry * 0.74));
  // 몸: 다섯 단 딱 끊긴 명암(빛은 왼쪽 위). 골 네 줄은 한 단 어둡게
  shade(b, sil, KING, form.sphere(cx - 10, cy - 8, rx * 1.12, ry * 1.18), { gloss: 0, contrast: 1.05, cuts: [0.3, 0.52, 0.74, 0.93], tidy: true });
  for (const [x, w] of [[-74, 5], [-36, 4], [36, 4], [74, 5]] as const) stepTones(b, shape.and(sil, strokeShape([[cx + x * 0.25, cy - ry], [cx + x * 1.1, cy - ry * 0.4], [cx + x * 1.08, cy + 50]], w, 1.4)), -1, { ramps: [KING] });
  // 왼쪽 위 윤기 덩어리: 테두리가 딱 떨어지는 두 단
  const gl = shape.and(sil, shape.ellipse(cx - 58, cy - 46, 26, 14, -0.5)), gl2 = shape.and(sil, shape.ellipse(cx - 62, cy - 50, 13, 6, -0.5));
  paint(b, gl, KING[5]); paint(b, gl2, ink('#ffb07a')); paint(b, shape.and(sil, shape.ellipse(cx - 30, cy - 64, 6, 3, -0.3)), KING[5]);
  // 용암 금 셋: 어두운 가장자리 안에 주황·금 속. 둘레 한 줄이 달아오른다
  // 꺾인 직선 마디로 그어 지렁이처럼 보이지 않게 한다. 마디마다 굵기가 줄고 끝에 잔금이 갈라진다
  const zig = (pts: readonly Pt[], w: number): ReturnType<typeof shape.union> => shape.union(...pts.slice(1).map((p, i) => { const k = 1 - i / pts.length; return shape.capsule(pts[i][0], pts[i][1], p[0], p[1], (w * k) / 2, (w * (k - 1 / pts.length)) / 2); }));
  const CRACKS: readonly (readonly Pt[])[] = [
    [[cx - 100, cy - 2], [cx - 88, cy + 10], [cx - 93, cy + 22], [cx - 78, cy + 34], [cx - 82, cy + 46], [cx - 70, cy + 56]], [[cx - 93, cy + 22], [cx - 104, cy + 30]],
    [[cx + 84, cy - 44], [cx + 94, cy - 30], [cx + 87, cy - 18], [cx + 99, cy - 4], [cx + 94, cy + 10]], [[cx + 87, cy - 18], [cx + 76, cy - 12]],
    [[cx + 40, cy + 64], [cx + 28, cy + 72], [cx + 32, cy + 80], [cx + 18, cy + 86]],
  ];
  for (const P of CRACKS) paint(b, shape.and(sil, zig(P, 11)), KING[4]);
  for (const P of CRACKS) paint(b, shape.and(sil, zig(P, 7)), KING[0]);
  for (const P of CRACKS) paint(b, shape.and(sil, zig(P, 4.4)), M('ember1'));
  for (const P of CRACKS) paint(b, shape.and(sil, zig(P, 2)), M('gold4'));
  // 1px 짙은 포도주 외곽선(몸 둘레). 배경에 밝은 테가 생기지 않게
  paint(b, shape.sub(shape.union(shape.move(sil, 1, 0), shape.move(sil, -1, 0), shape.move(sil, 0, 1), shape.move(sil, 0, -1)), sil), KING[0]);
  // 잎 왕관(작은 판에 그려 얹는다)
  const crown = createBuf(280, 150), ox = cx - 140, top = cy - ry + 12;
  const leaf = (x0: number, y0: number, x1: number, y1: number, bend: number, w: number, k: number): void => {
    const mx = (x0 + x1) / 2 + bend, my = (y0 + y1) / 2 - Math.abs(bend) * 0.3, P: Pt[] = [[x0 - ox, y0], [mx - ox, my], [x1 - ox, y1]], s = strokeShape(P, w, 1.4, 20);
    seat(crown, s, [KLEAF[0], KLEAF[0]]);
    shade(crown, s, KLEAF, form.bevel(s, 280, 150, w * 0.32), { bias: k, gloss: 0 });
    paint(crown, strokeShape(P, 1.4, 0.8, 20), KLEAF[1], { mode: 'atop' });
  };
  for (const [x1, y1, bend, w, k] of [[-118, top - 4, -34, 17, -0.14], [118, top - 4, 34, 17, -0.14], [-92, top - 38, -30, 19, -0.1], [92, top - 38, 30, 19, -0.1], [-50, top - 54, -20, 20, -0.04], [52, top - 52, 20, 20, -0.04], [4, top - 60, 8, 22, 0]] as const) leaf(cx + x1 * 0.16, top + 8, cx + x1, y1, bend, w, k);
  for (const [x1, y1, bend] of [[-72, 34, -24], [-34, 44, -12], [38, 42, 14], [74, 32, 26], [4, 50, 10]] as const) leaf(cx + x1 * 0.18, top + 2, cx + x1, top + y1, bend, 19, 0.04);
  ball(crown, cx - ox, top - 2, 17, 10, KLEAF, { gloss: 0 });
  blit(b, crown, ox, 0);
  // 톱니 입: 속에서 불빛
  const up: Pt[] = [], lo: Pt[] = [];
  for (let k = 0; k <= 14; k++) { const u = k / 14 - 0.5, base = cy + 32 - u * u * 88; up.push([cx + u * 164, base - 6 + (k % 2 ? 11 : 0) + Math.abs(u) * -6]); lo.push([cx + u * 156, base + 18 - u * u * 22 + (k % 2 ? -9 : 3)]); }
  const mouth = shape.poly([...up, ...lo.slice().reverse()]);
  for (const [dx, dy] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, 2], [2, -2], [-2, -2]] as const) paint(b, shape.move(mouth, dx, dy), KING[0], { mode: 'atop' });
  paint(b, mouth, (x, y) => { const v = (y - cy - 8) / 44 + (fbm(x / 8, y / 6, 3, 2) - 0.5) * 0.5+ 0.06, k = Math.abs(x - cx) / 84; const q = v - k * 0.45; return q > 0.62 ? M('gold4') : q > 0.42 ? M('gold3') : q > 0.2 ? M('ember2') : q > 0 ? M('ember1') : M('red2'); });
  return b;
}
let kingBase: PixelBuf | null = null;
/** 눈만 프레임마다. 0·1번 프레임에서 눈이 번쩍인다 */
function king(t: number, i: number): PixelBuf {
  kingBase ??= kingBody();
  const cx = KX, cy = KY, flash = i < 2 ? 1 : 0.45 + 0.25 * wave(t);
  const b = rowShift(kingBase, (y) => (y < 60 ? (wave(t) * (60 - y)) / 46 : 0));
  const ey = cy - 10;
  // 눈: 치켜뜬 칼눈. 번쩍일 때 빛이 샌다
  const hot = flash > 0.9, eyeC = hot ? M('cream') : mix(M('gold3'), M('gold4'), flash), eyeIn = hot ? M('lemon') : M('ember2');
  for (const s of [-1, 1]) {
    const E = (x: number, y: number): Pt => [cx + s * x, y];
    poly(b, [E(16, ey - 2), E(38, ey - 18), E(72, ey - 32), E(70, ey - 8), E(52, ey + 8), E(26, ey + 8)], KING[0]);
    poly(b, [E(21, ey - 1), E(40, ey - 12), E(67, ey - 25), E(65, ey - 8), E(50, ey + 4), E(28, ey + 5)], M('ember1'));
    poly(b, [E(25, ey), E(42, ey - 9), E(63, ey - 19), E(61, ey - 8), E(49, ey + 1), E(30, ey + 3)], eyeIn);
    poly(b, [E(31, ey), E(44, ey - 6), E(58, ey - 13), E(57, ey - 7), E(48, ey - 1), E(34, ey + 1)], eyeC);
    paint(b, shape.and(shape.ellipse(cx + s * 45, ey - 5, 4.4, 8), shape.poly([E(25, ey), E(42, ey - 9), E(63, ey - 19), E(61, ey - 8), E(49, ey + 1), E(30, ey + 3)])), KING[0]);
    // 눈썹 같은 주름
    paint(b, strokeShape([E(12, ey - 8), E(34, ey - 26), E(76, ey - 42)], 6, 3), KING[1], { mode: 'atop' }); paint(b, strokeShape([E(14, ey - 13), E(36, ey - 30), E(74, ey - 46)], 2, 1), KING[4], { mode: 'atop' });
    // 새는 빛: 두 단 단색 줄기(번쩍일 때만)
    if (hot) for (let k = 0; k < 40; k++) { const x = cx + s * (64 + k), y = ey - 22 - k * 0.42, w = Math.round(Math.max(0, 2.6 - k * 0.07)); for (let j = -w; j <= w; j++) setPx(b, Math.round(x), Math.round(y + j), Math.abs(j) < w || w === 0 ? M('gold4') : M('ember2')); }
    // 눈가 달아오름: 몸 위에만 한 단 밝힌 고리(알파 없이)
    const halo = shape.sub(shape.ellipse(cx + s * 46, ey - 6, 40 + flash * 6, 22 + flash * 4), shape.ellipse(cx + s * 46, ey - 6, 34, 17));
    for (let y = ey - 40; y <= ey + 26; y++) for (let x = cx + s * 46 - 50; x <= cx + s * 46 + 50; x++) if (halo(x + 0.5, y + 0.5) && solid(b, x, y) && KING.includes(getPxOf(b, x, y)) && flash > 0.6) stepTones(b, shape.rect(x, y, 1, 1), 1, { ramps: [KING] });
  }
  return b;
}

/* ───────────── 폐허 성 ───────────── */

const FAR = ramp('#24112f', '#331a3f', '#47224c', '#5f2c56', '#8a3d5c', '#e0705a');
const MID = ramp('#150d22', '#221531', '#30203f', '#433050', '#5f4461', '#c0655c');
/** 총안이 있는 탑. lit: 빛이 오는 쪽(-1 왼쪽, 1 오른쪽) */
function tower(b: PixelBuf, x: number, by: number, w: number, h: number, r: Ramp, seed: number, lit: number, o: { broken?: boolean; win?: number } = {}): void {
  masonry(b, x, by - h, w, h, r, seed, 11, 6);
  for (let j = 0; j < h; j++) { const k = lit < 0 ? 0 : w - 1; setPx(b, x + k, by - h + j, hash2(j >> 2, 1, seed) < 0.85 ? r[5] : r[4]); setPx(b, x + (lit < 0 ? 1 : w - 2), by - h + j, r[4]); for (let i = 0; i < w * 0.34; i++) { const px = lit < 0 ? x + w - 1 - i : x + i; if (hash2(px >> 1, j, seed) < 0.9) stepTones(b, shape.rect(px, by - h + j, 1, 1), -1); } }
  rect(b, x - 3, by - h - 3, w + 6, 5, r[3]); rect(b, x - 3, by - h - 3, w + 6, 1, r[5]); rect(b, x - 3, by - h + 1, w + 6, 1, r[1]);
  for (let i = 0; i * 9 < w + 2; i++) { if (o.broken && hash2(i, 3, seed) < 0.4) continue; const mx = x - 3 + i * 9; rect(b, mx, by - h - 10, 6, 8, r[3]); rect(b, mx, by - h - 10, 6, 1, r[5]); rect(b, mx + (lit < 0 ? 0 : 5), by - h - 10, 1, 8, r[5]); rect(b, mx + (lit < 0 ? 5 : 0), by - h - 9, 1, 7, r[2]); }
  if (o.broken) { const d = shape.poly([[x + w * 0.4, by - h - 12], [x + w + 8, by - h - 12], [x + w + 8, by - h * 0.72], [x + w * 0.8, by - h * 0.8], [x + w * 0.62, by - h * 0.9]]); paint(b, d, 0, { mode: 'set' }); }
  for (let k = 0; k < (o.win ?? 2); k++) { const wx = x + w / 2 - 4, wy = by - h + 24 + k * 34; if (wy > by - 8) break; recess(b, archShape(wx, wy, 8, 15, true), ink(hash2(k, 8, seed) < 0.4 ? '#f58b45' : '#1a0f26'), r[1]); }
  noteRamp(b, r);
}
/** 무너진 아치 회랑 */
function arcade(b: PixelBuf, x: number, by: number, n: number, w: number, h: number, r: Ramp, seed: number): void {
  masonry(b, x, by - h, n * w, h, r, seed, 10, 6);
  for (let i = 0; i < n; i++) paint(b, archShape(x + i * w + 5, by, w - 10, h - 12, true), 0, { mode: 'set' });
  for (let i = 0; i < n; i++) { const a = archShape(x + i * w + 5, by, w - 10, h - 12, true), o = archShape(x + i * w + 2, by, w - 4, h - 9, true); paint(b, shape.and(o, shape.not(a)), r[4], { mode: 'atop' }); }
  rect(b, x, by - h, n * w, 2, r[5]);
}
function castle(): PixelBuf {
  const b = createBuf(W, H), base = 236;
  // 먼 성: 왕의 발치
  for (const [x, w, h, s] of [[150, 22, 58, 1], [186, 16, 44, 2], [214, 26, 60, 3], [400, 26, 62, 4], [438, 16, 46, 5], [466, 22, 60, 6], [120, 18, 38, 7], [500, 18, 40, 8]] as const) tower(b, x, base, w, h, FAR, s, x < CX ? 1 : -1, { broken: s % 3 === 1, win: 1 });
  masonry(b, 110, base - 34, 420, 34, FAR, 5, 12, 6); rect(b, 110, base - 34, 420, 1, FAR[5]); for (let x = 112; x < 528; x += 12) { rect(b, x, base - 41, 7, 7, FAR[3]); rect(b, x, base - 41, 7, 1, FAR[5]); }
  // 문과 용암
  tower(b, 272, base, 24, 46, FAR, 11, 1, { win: 1 }); tower(b, 344, base, 24, 46, FAR, 12, -1, { win: 1 });
  masonry(b, 294, base - 40, 52, 40, FAR, 6, 10, 6); rect(b, 294, base - 40, 52, 1, FAR[5]);
  paint(b, archShape(303, base, 34, 36, true), FAR[0]); paint(b, archShape(306, base, 28, 32, true), (x, y) => { const v = (y - base + 32) / 32 + (hash2(x >> 1, y >> 1, 4) - 0.5) * 0.14; return v > 0.8 ? M('cream') : v > 0.55 ? M('gold4') : v > 0.32 ? M('gold3') : v > 0.14 ? M('ember2') : M('ember1'); }); for (let x = 310; x < 334; x += 6) rect(b, x, base - 28 + Math.abs(x - 320) * 0.5, 1, 14, FAR[0]);
  for (const [x, y, l] of [[232, base - 34, 34], [412, base - 34, 34], [176, base - 34, 28], [470, base - 34, 30]]) for (let j = 0; j < l; j++) { const w = 3 + Math.floor(hash2(j >> 2, x, 3) * 2); for (let i = 0; i < w; i++) setPx(b, x + i, y + j, i === 0 ? M('ember1') : i === w - 1 ? M('red3') : j % 7 < 2 ? M('gold4') : M('ember2')); }
  // 가까운 폐허: 왼쪽
  tower(b, 8, H, 64, 196, MID, 21, 1, { broken: true, win: 3 }); tower(b, 92, H, 40, 138, MID, 22, 1, { win: 2 }); arcade(b, 72, H, 2, 40, 76, MID, 23); arcade(b, 132, H, 2, 34, 62, MID, 25);
  tower(b, 568, H, 64, 204, MID, 31, -1, { win: 3 }); tower(b, 508, H, 40, 150, MID, 32, -1, { broken: true, win: 2 }); arcade(b, 488, H, 2, 40, 74, MID, 33); arcade(b, 432, H, 2, 32, 58, MID, 35);
  // 깃발
  for (const [x, y, w, h] of [[26, 92, 28, 78], [586, 84, 28, 78]]) { rect(b, x - 4, y - 3, w + 8, 3, RAMPS.gold[2]); rect(b, x - 4, y - 3, w + 8, 1, RAMPS.gold[4]); cloth(b, x, y, w, h, [M('ink'), M('wine'), M('wine'), M('red1'), M('red2'), M('red3')], { end: 'torn', seed: x, trim: [M('umber'), M('gold1'), M('gold1'), M('gold2'), M('gold3'), M('gold4')] }); const cy = y + 32, cx = x + w / 2; ball(b, cx, cy, 9, 8.4, RAMPS.gold, { gloss: 0.3 }); inlay(b, shape.star(cx, cy - 8, 8, 3, 5, Math.PI / 2, 0.6), RAMPS.gold, 4); for (const s of [-1, 1]) poly(b, [[cx + s * 1.4, cy - 1], [cx + s * 6, cy - 4], [cx + s * 5, cy + 1]], M('wine')); poly(b, [[cx - 6, cy + 2], [cx + 6, cy + 2], [cx + 4, cy + 6], [cx + 1, cy + 3], [cx, cy + 6], [cx - 1, cy + 3], [cx - 4, cy + 6]], M('wine')); }
  const iv = ramp('#0b1418', '#12211f', '#1b3323', '#294a28', '#42642e', '#7f7a38');
  for (const [x, y, w, h, s] of [[4, 78, 70, 120, 3], [88, 130, 48, 100, 5], [564, 70, 70, 130, 7], [504, 130, 46, 100, 9], [130, 206, 70, 60, 11], [430, 208, 66, 60, 13]] as const) ivy(b, x, y, w, h, s, 0.56, iv);
  for (const [x, y, l] of [[18, 80, 60], [64, 88, 44], [104, 136, 46], [620, 72, 70], [576, 74, 40], [520, 150, 50]]) hangingVine(b, x, y, l, iv, x);
  // 성벽 아래 낭떠러지(아치 사이로도 보인다)
  for (let y = base - 10; y < H; y++) for (let x = 0; x < W; x++) { if (y < base - 10 + fbm(x / 7, 2, 3, 2) * 22) continue; const n = fbm(x / 13, y / 26, 8, 3) + (y - base) * 0.004; blendPx(b, x, y, n > 0.6 ? ink('#1d1029') : n > 0.5 ? ink('#2c1738') : n > 0.42 ? ink('#401f45') : ink('#5a2c52'), 'under'); }
  return b;
}
/** 가로로 이어지는 안개 */
function fog(): PixelBuf {
  const b = createBuf(W, 110);
  for (let y = 0; y < 110; y++) for (let x = 0; x < W; x++) {
    const v = fbm((x / W) * 6, y / 22, 5, 4, 6) - Math.abs(y - 62) / 92;
    if (v > 0.3) setPx(b, x, y, alpha(ink('#b04c62'), 0.42)); else if (v > 0.22) setPx(b, x, y, alpha(ink('#a84866'), 0.36)); else if (v > 0.14) setPx(b, x, y, alpha(ink('#7a3668'), 0.22));
  }
  return b;
}

/* ───────────── 바위 길 ───────────── */

const ROCK = ramp('#120b1e', '#1f1430', '#31203f', '#4a3350', '#6e4c60', '#d98062');
/** 톱니 있는 큰 잎 */
function bigLeaf(b: PixelBuf, x: number, y: number, a: number, len: number, r: Ramp): void {
  const c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number): Pt => [x + c * u * len - s * v * len, y + s * u * len + c * v * len];
  const half = [[0, 0.06], [0.2, 0.26], [0.3, 0.22], [0.45, 0.34], [0.55, 0.26], [0.72, 0.26], [0.8, 0.14], [1, 0]] as const;
  const L = shape.poly([...half.map(([u, v]) => at(u, -v)), ...half.slice().reverse().map(([u, v]) => at(u, v))]);
  seat(b, L, [r[0], r[0]]);
  paint(b, L, r[3]); paint(b, shape.poly([...half.map(([u, v]) => at(u, -v)), at(0, 0)]), r[c < 0 ? 2 : 4]);
  for (const u of [0.22, 0.45, 0.66]) for (const q of [-1, 1]) { const p = at(u, 0), e = at(u + 0.16, q * 0.2); line(b, p[0], p[1], e[0], e[1], r[2]); }
  const p0 = at(0, 0), p1 = at(0.94, 0); line(b, p0[0], p0[1], p1[0], p1[1], r[1]);
}
function road(): PixelBuf {
  const b = createBuf(W, H);
  // 굽은 길: 위로 갈수록 좁다
  const center = (v: number): number => CX + Math.sin(v * 4.4 + 0.5) * 34 * (1 - v) * (0.3 + v), half = (v: number): number => 13 + v * v * 120 + v * 30;
  const y0 = 222;
  // 절벽 바닥
  for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (y - y0) / (H - y0), c = center(v), hw = half(v), dx = Math.abs(x - c), edge = hw + (fbm(x / 9, y / 5, 4, 2) - 0.5) * 8;
    if (dx < edge) {
      const row = Math.floor(Math.pow(v, 0.62) * 9), fr = Math.pow(v, 0.62) * 9 - row, size = 12 + v * 44, k = Math.floor((x - c) / size + row * 0.37 + 50), m = (((x - c) / size + row * 0.37 + 50) % 1) * size, h = hash2(k, row, 5);
      let t = 3 + (h < 0.3 ? -1 : 0);
      if (fr < 0.14) t = 1; else if (fr < 0.28) t = 4; if (m < 1) t = 1; else if (m < 2 && t === 3) t = 4;
      if (dx > edge - 3) t = 4; if (dx > edge - 1.4) t = 5;
      if (hash2(x, y, 3) < 0.03) t--;
      let col = tone(ROCK, t);
      // 문에서 새는 빛
      const gl = Math.max(0, 1 - v * 2.4) * Math.max(0, 1 - dx / (hw + 4)); if (gl > 0.08 && t > 1) col = mix(col, M('ember2'), Math.round(gl * 4) / 4 * 0.55);
      setPx(b, x, y, col);
    } else if (dx < edge + 7 + v * 12) setPx(b, x, y, hash2(x >> 1, y >> 2, 6) < 0.2 ? ROCK[2] : ROCK[1]);
  }
  noteRamp(b, ROCK);
  // 길가 돌기둥
  for (const [v, s] of [[0.1, -1], [0.14, 1], [0.34, -1], [0.4, 1]] as const) { const x = center(v) + s * (half(v) + 8 + v * 12), y = y0 + v * (H - y0) + 4, z = 8 + v * 20; rock(b, x, y, z, z * 1.3, ROCK, Math.round(x)); }
  // 앞쪽 판석 턱
  for (let y = 252; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (y - 252) / 18, top = 252 + Math.sin(x / 60) * 2 + Math.abs(x - CX) * -0.02 + 6;
    if (y < top) continue;
    const k = Math.floor((x + 13) / 58), m = (x + 13) % 58, h = hash2(k, 2, 8);
    let t = y < top + 1.5 ? 5 : y < top + 3 ? 4 : 2 + (h > 0.6 ? 1 : 0); if (m < 2 && y > top + 1) t = 1; else if (m < 3) t = Math.max(t, 3); if (hash2(x, y, 9) < 0.03) t = Math.max(1, t - 1);
    void v; setPx(b, x, y, tone(ROCK, t));
  }
  // 양쪽 바위 더미와 덩굴
  for (const [x, y, w, h] of [[34, 262, 120, 74], [104, 266, 78, 44], [-4, 268, 60, 50], [156, 268, 48, 24], [606, 262, 124, 80], [532, 266, 82, 46], [646, 268, 60, 48], [478, 268, 46, 22]] as const) { seat(b, shape.ellipse(x, y - h / 2, w / 2, h / 2), ROCK); rock(b, x, y, w, h, ROCK, x + 7); }
  const vr = ramp('#0d1416', '#15241f', '#213b25', '#34562c', '#567a33', '#b98f45');
  for (const s of [-1, 1]) { const X = (x: number): number => CX + s * x; tubeCurve(b, [[X(330), 256], [X(300), 176], [X(236), 190], [X(226), 250]], 13, 6, vr, { gloss: 0.1 }, 22); tubeCurve(b, [[X(320), 268], [X(262), 228], [X(214), 232], [X(196), 262]], 9, 4, vr, {}, 20); thorns(b, [[X(330), 256], [X(300), 176], [X(236), 190], [X(226), 250]], 13, 6, 6, -s, vr, 9); thorns(b, [[X(320), 268], [X(262), 228], [X(214), 232], [X(196), 262]], 9, 4, 5, -s, vr, 7); for (const [x, y, a, l] of [[312, 244, -2.2, 22], [300, 252, -1.2, 20], [318, 258, -2.9, 24], [290, 262, -0.6, 18], [304, 264, -1.7, 20], [226, 258, -2.0, 15], [218, 264, -0.9, 14], [232, 266, -2.7, 14]] as const) bigLeaf(b, X(x), y, s > 0 ? a : Math.PI - a, l, vr); }
  // 버려진 검
  const sw: Ramp = [M('navy'), M('steel1'), M('steel2'), M('steel3'), M('steel4'), M('frost')]; poly(b, [[196, 258], [198, 216], [200, 214], [202, 216], [203, 258]], sw[3]); rect(b, 198, 216, 2, 42, sw[4]); rect(b, 190, 214, 20, 3, RAMPS.gold[3]); rect(b, 190, 214, 20, 1, RAMPS.gold[4]); rect(b, 198, 204, 4, 10, RAMPS.leather[2]); ball(b, 200, 202, 3, 3, RAMPS.gold, { gloss: 1 }); noteRamp(b, sw);
  for (const [x, y] of [[238, 264], [250, 266], [392, 265]]) { ball(b, x, y, 3.4, 3, RAMPS.tomato); dot(b, x, y - 3, RAMPS.leaf[3]); }
  outline(b, { color: ROCK[0], skip: (_x, y) => y > 268 });
  return b;
}
const embers = (): Sprite => animate(8, (t) => {
  const b = createBuf(W, H);
  for (let i = 0; i < 70; i++) {
    const loops = 1, u = (t * loops + hash2(i, 4, 6)) % 1, x = hash2(i, 1, 6) * W + Math.sin(u * 5 + i) * 10, y = 262 - hash2(i, 5, 6) * 60 - u * 34 * (0.6 + hash2(i, 3, 6)), k = Math.sin(u * Math.PI), big = hash2(i, 2, 6) > 0.82;
    if (k < 0.15) continue;
    const c = k > 0.75 ? M('lemon') : k > 0.5 ? M('gold3') : M('ember1');
    setPx(b, Math.round(x), Math.round(y), c); if (big) { setPx(b, Math.round(x) + 1, Math.round(y), M('ember2')); setPx(b, Math.round(x), Math.round(y) + 1, M('ember1')); }
  }
  return b;
}, { fps: 8, ax: 0, ay: 0 });

/* ───────────── 로비 원경(가로 512 주기) ───────────── */

const LW = 512;
function lobbySky(): PixelBuf {
  const b = createBuf(LW, 200);
  bands(b, [[0, '#2b3f7a'], [60, '#4f63a3'], [110, '#8a86bd'], [150, '#d6a3ae'], [180, '#f3c9a0'], [200, '#fbe0ac']], 12);
  const c = ['#6c74b0', '#8e8dc2', '#c3aed0', '#f1d3cc'].map((s) => ink(s));
  for (const [y0, th, sd] of [[46, 34, 3], [96, 30, 9], [140, 22, 15]] as const) { const at = (x: number, y: number): number => fbm((x / LW) * 7, y / 20, sd, 4, 7) - Math.abs(y - y0) / th - 0.36; for (let y = Math.max(0, y0 - th); y < y0 + th; y++) for (let x = 0; x < LW; x++) { const v = at(x, y); if (v > 0) setPx(b, x, y, at(x, y - 3) <= 0 ? c[3] : at(x, y + 4) <= 0 ? c[0] : v > 0.12 ? c[2] : c[1]); } }
  return b;
}
/** 가로로 감기는 능선 높이 */
const ridge = (k: number, seed: number, base: number, amp: number) => (x: number): number => base + fbm((((x % LW) + LW) % LW / LW) * k, 3, seed, 3, k) * amp;
/** 능선 하나: 윗변 1px 빛, 안쪽 한 색 */
function fillRidge(b: PixelBuf, top: (x: number) => number, body: number, rim: number, from = 0): void {
  for (let x = 0; x < LW; x++) { const t = Math.round(top(x)); for (let y = Math.max(from, t); y < b.h; y++) setPx(b, x, y, y === t ? rim : body); }
}
/**
 * 먼 성: 벽돌 없이 실루엣 두세 단만. 하늘빛으로 35% 밀어 멀리 보이게 하고, 왼쪽 위 모서리에만 1px 노을 빛.
 * 밑동은 성 언덕으로 좁아지며 능선에 묻힌다.
 */
function lobbyCastle(): PixelBuf {
  const b = createBuf(LW, 150), H = 150;
  const skyC = ink('#a9a3cc'), far = ink('#b4afd6'), farRim = ink('#dccfe2');
  const shadeC = mix(ink('#5e5b8e'), skyC, 0.35), litC = mix(ink('#7a77a8'), skyC, 0.35), rimC = ink('#ecd0c6'), winOn = ink('#f2b06a'), winOff = mix(ink('#4a4778'), skyC, 0.3);
  // 아주 먼 능선(가장 밝고 푸르다)
  fillRidge(b, ridge(5, 4, 58, 34), far, farRim);
  // 성 언덕: 성 아래로 넓게 퍼지며 능선과 이어진다
  const mound = (x: number): number => { const d = Math.abs(x - 244) / 150; return d >= 1 ? 999 : 108 + d * d * 36 + fbm(x / 9, 1, 6, 2) * 4; };
  for (let x = 0; x < LW; x++) { const t = Math.round(mound(x)); for (let y = t; y < H; y++) setPx(b, x, y, y === t ? mix(litC, rimC, 0.4) : x < 200 ? litC : shadeC); }
  const lit = (x: number, y: number, w: number, h: number): void => { rect(b, x, y, w, h, shadeC); rect(b, x, y, Math.max(1, Math.round(w * 0.38)), h, litC); rect(b, x, y, w, 1, rimC); rect(b, x, y, 1, h, rimC); };
  // 성벽: 언덕 위에서 아래로 좁아진다
  for (let y = 104; y < 128; y++) { const inset = Math.max(0, y - 116) * 1.6; rect(b, Math.round(140 + inset), y, Math.round(208 - inset * 2), 1, y === 104 ? rimC : shadeC); }
  rect(b, 140, 105, 70, 10, litC);
  for (let x = 142; x < 346; x += 12) { rect(b, x, 99, 7, 5, shadeC); rect(b, x, 99, 7, 1, rimC); if (x < 210) { rect(b, x, 100, 3, 4, litC); rect(b, x, 99, 1, 5, rimC); } }
  // 탑: 몸·그늘 두 단과 빛 테, 창 몇 개만 켜진다
  for (const [x, w, h, k] of [[150, 18, 66, 1], [176, 26, 92, 2], [210, 14, 58, 3], [228, 34, 118, 4], [270, 16, 70, 5], [292, 24, 84, 6], [324, 14, 50, 7]] as const) {
    const top = H - h - 10;
    lit(x, top, w, 112 - top);
    for (let i = 0; i * 6 < w; i++) if (k !== 5 || i % 2) { rect(b, x - 1 + i * 6, top - 4, 3, 4, i === 0 ? litC : shadeC); rect(b, x - 1 + i * 6, top - 4, 3, 1, rimC); }
    if (k === 4 || k === 2) { poly(b, [[x - 3, top], [x + w / 2, top - 26], [x + w + 3, top]], shadeC); poly(b, [[x - 3, top], [x + w / 2, top - 26], [x + w / 2, top]], litC); line(b, x - 3, top, x + w / 2, top - 26, rimC); }
    for (let j = 0; j < 2; j++) { const wy = top + 14 + j * 26; if (wy > 104) break; const on = (k + j) % 3 === 0; rect(b, x + Math.round(w / 2) - 1, wy, 3, 5, on ? winOn : winOff); setPx(b, x + Math.round(w / 2), wy - 1, on ? winOn : winOff); }
  }
  return b;
}
/** 언덕 세 겹: 멀수록 푸르고 밝다. 가장 가까운 겹에만 침엽수 실루엣 */
function lobbyHills(): PixelBuf {
  const b = createBuf(LW, 96);
  const L = [
    { top: ridge(4, 11, 22, 24), body: ink('#86a89f'), rim: ink('#bcd3c4') },
    { top: ridge(6, 9, 40, 24), body: ink('#5b876f'), rim: ink('#8db38c') },
    { top: ridge(7, 13, 58, 26), body: ink('#2f5b41'), rim: ink('#56865a') },
  ];
  for (const r of L) fillRidge(b, r.top, r.body, r.rim);
  const pine = (x: number, by: number, h: number, body: number, litE: number): void => {
    for (let j = 0; j < h; j++) { const w = (j / h) * 4.4 + ((j % 4) / 4) * 1.6; for (let q = -Math.round(w); q <= Math.round(w); q++) setPx(b, (((x + q) % LW) + LW) % LW, Math.round(by - h + j), q === -Math.round(w) ? litE : body); }
    setPx(b, ((x % LW) + LW) % LW, Math.round(by - h - 1), litE);
  };
  for (let i = 0; i < 26; i++) { const x = Math.round(hash2(i, 1, 5) * LW), by = L[1].top(x) + 6 + hash2(i, 2, 5) * 10; pine(x, by, 9 + Math.round(hash2(i, 3, 5) * 6), ink('#4b7a61'), ink('#79a07f')); }
  for (let i = 0; i < 34; i++) { const x = Math.round(hash2(i, 1, 3) * LW), by = L[2].top(x) + 8 + hash2(i, 2, 3) * 18; pine(x, by, 14 + Math.round(hash2(i, 3, 3) * 12), ink('#22452f'), ink('#3e6b45')); }
  return b;
}

const full = { ax: 0, ay: 0 };
export const titles: Readonly<Record<string, () => Sprite>> = {
  title_sky: () => still(sky(), full), title_clouds: () => still(clouds(), full), title_king: () => lazySprite(8, (i) => king(i / 8, i), { fps: 5, loop: true, ...full }), title_castle: () => still(castle(), full),
  title_fog: () => still(fog(), full), title_road: () => still(road(), full), title_embers: embers,
  sky: () => still(lobbySky(), full), far_castle: () => still(lobbyCastle(), full), far_hills: () => still(lobbyHills(), full),
};
