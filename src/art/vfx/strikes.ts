// 번개 줄기·광선(절차적 그리기)과 하늘·땅에서 솟는 내려치기 그림.
//
// id: vfx/strike/<종류>/<팔레트>   한 번 재생, 기준점은 땅에 닿는 곳
//     vfx/beam/<모양>/<팔레트>/w<두께>[b|h]   몸통(가로로 이어지는 32픽셀 타일)·b 뿌리·h 끝. 왼쪽에서 오른쪽
import type { PixelBuf, Sprite } from '@/core/contracts';
import { hash2, shape, strokeShape, type Pt } from '../core';
import type { ArtRegistry } from '../registry';
import { vfxPal } from './palette';
import { BASE, CORE, DEEP, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, cropSheet, mixN, sat, seq, sheetSprite, toneMemo, type ToneSheet, len2, noise2 } from './raster';
import { parseParams } from './slash';

/** 그릴 곳의 왼쪽 위를 정하는 기준점이 딸린 버퍼. (ax,ay)가 시작점이다. */
export interface PlacedBuf { buf: PixelBuf; ax: number; ay: number }

/* ───────────────────────── 번개 줄기 ───────────────────────── */

export interface BoltPath { main: Pt[]; branches: Pt[][] }
/** 두 점을 잇는 지그재그. 같은 seed면 같은 모양이다. jag는 흔들림(길이 비율). */
export function boltPath(x0: number, y0: number, x1: number, y1: number, seed: number, jag = 0.2): BoltPath {
  let pts: Pt[] = [[x0, y0], [x1, y1]];
  let amp = len2(x1 - x0, y1 - y0) * jag, k = 0;
  while (pts.length < 64 && len2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) > 7) {
    const next: Pt[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = len2(bx - ax, by - ay) || 1, o = (hash2(i, k, seed) - 0.5) * 2 * amp, t = 0.35 + hash2(i, k + 9, seed) * 0.3;
      next.push([mixN(ax, bx, t) - ((by - ay) / len) * o, mixN(ay, by, t) + ((bx - ax) / len) * o], pts[i]);
    }
    pts = next; amp *= 0.56; k++;
  }
  const branches: Pt[][] = [], L = len2(x1 - x0, y1 - y0), dir = Math.atan2(y1 - y0, x1 - x0);
  for (let i = 2; i < pts.length - 2; i++)
    if (hash2(i, 77, seed) > 0.82 && branches.length < 4) {
      const a = dir + (hash2(i, 78, seed) > 0.5 ? 1 : -1) * (0.5 + hash2(i, 79, seed) * 0.5), br: Pt[] = [pts[i]];
      let [x, y] = pts[i];
      for (let j = 0; j < 4; j++) { const aa = a + (hash2(i * 9 + j, 80, seed) - 0.5) * 1.5, l = L * 0.06 + 2; x += Math.cos(aa) * l; y += Math.sin(aa) * l; br.push([x, y]); }
      branches.push(br);
    }
  return { main: pts, branches };
}
/** step 0 갓 친 흰 줄기 → 3 사라지는 잔광. 굵기 w(픽셀). */
export function drawBolt(t: Tones, path: BoltPath, step: number, w = 2): void {
  const lines: [Pt[], number][] = [[path.main, w], ...path.branches.map((b) => [b, 1] as [Pt[], number])];
  const core = [CORE, CORE, SHINE, LIGHT][Math.min(3, step)], body = [SHINE, LIGHT, BASE, SHADE][Math.min(3, step)];
  for (const [pts, width] of lines)
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
      if (step >= 2 && hash2(i, step, 5) < 0.2 * (step - 1)) continue;
      if (step < 3 && width > 1) t.fill(shape.capsule(ax + 0.5, ay + 0.5, bx + 0.5, by + 0.5, width / 2 + 1.3), step < 2 ? BASE : SHADE, 'max');
      if (width > 1) t.fill(shape.capsule(ax + 0.5, ay + 0.5, bx + 0.5, by + 0.5, width / 2 + 0.4 - step * 0.2), body, 'max');
      t.line(ax, ay, bx, by, core, 'max');
    }
}
/** 시작점 기준 (dx,dy)까지의 번개 한 장. 사슬 번개·감전 연결. 프레임마다 seed를 바꿔 부르면 떨린다. */
export function boltBuf(dx: number, dy: number, pal = 'lightning', seed = 1, step = 0, w = 2): PlacedBuf {
  const m = 12 + len2(dx, dy) * 0.18, x0 = Math.min(0, dx) - m, y0 = Math.min(0, dy) - m, t = new Tones(Math.ceil(Math.abs(dx) + m * 2), Math.ceil(Math.abs(dy) + m * 2));
  const ox = Math.round(-x0), oy = Math.round(-y0);
  drawBolt(t, boltPath(ox, oy, ox + dx, oy + dy, seed), step, w);
  if (step < 2) { t.hot(ox + dx + 0.5, oy + dy + 0.5, 4 - step, 4 - step, [0.5, 0.8, 1]); t.halo(1, DEEP); }
  return { buf: t.toBuf(vfxPal(pal)), ax: ox, ay: oy };
}
/** 같은 방식의 덩굴·과즙 사슬: 휘는 줄 하나. style vine|juice|light */
export function linkBuf(dx: number, dy: number, style: string, pal: string, seed = 1): PlacedBuf {
  const m = 14 + len2(dx, dy) * 0.2, t = new Tones(Math.ceil(Math.abs(dx) + m * 2), Math.ceil(Math.abs(dy) + m * 2)), ox = Math.round(m - Math.min(0, dx)), oy = Math.round(m - Math.min(0, dy)), L = len2(dx, dy) || 1, nx = -dy / L, ny = dx / L, b = (hash2(seed, 1, 3) - 0.5) * L * 0.4;
  t.fill(strokeShape([[ox, oy], [ox + dx * 0.33 + nx * b, oy + dy * 0.33 + ny * b], [ox + dx * 0.66 - nx * b, oy + dy * 0.66 - ny * b], [ox + dx, oy + dy]], style === 'light' ? 2 : 4, style === 'juice' ? 2 : 2.4, 18), style === 'light' ? SHINE : BASE);
  if (style !== 'light') t.bevel(2);
  if (style === 'vine') for (let i = 1; i < L / 9; i++) { const u = (i * 9) / L, px = ox + dx * u + nx * b * 0.55 * Math.sin(u * TAU), py = oy + dy * u + ny * b * 0.55 * Math.sin(u * TAU), sd = i % 2 ? 1 : -1; t.spike(px, py, px + nx * sd * 5 + dx / L * 2, py + ny * sd * 5 + dy / L * 2, i % 3 ? 2.4 : 4, i % 3 ? SHINE : LIGHT, 0.2, 'over'); }
  t.outline(style === 'light' ? SHADE : LINE);
  return { buf: t.toBuf(vfxPal(pal)), ax: ox, ay: oy };
}

/* ───────────────────────── 광선 ───────────────────────── */

const beamTone = (v: number, style: string, n: number): number => {
  if (style === 'breath') return v > 1 ? 0 : v < 0.3 ? (n > 0.5 ? CORE : SHINE) : v < 0.55 ? (n > 0.45 ? SHINE : LIGHT) : v < 0.8 ? (n > 0.5 ? LIGHT : BASE) : n > 0.5 ? BASE : SHADE;
  return v > 1 ? 0 : v < 0.36 ? CORE : v < 0.56 ? SHINE : v < 0.74 ? LIGHT : v < 0.9 ? BASE : SHADE;
};
/** 가로로 이어지는 몸통 타일(32픽셀 주기) 4프레임, 뿌리(b)·끝(h). style ray|breath|bolt|drain */
export function beamSheet(style: string, w: number, part: '' | 'b' | 'h'): ToneSheet {
  const len = part ? Math.max(20, Math.round(w * 1.6)) : 32, h = w + 14, cy = h / 2;
  const frames = Array.from({ length: 4 }, (_, fi) => {
    const t = new Tones(len, h);
    t.each((x, y) => {
      const s = y - cy, flow = noise2(((x - fi * 8 + 64) % 32) / 4, (s + 40) / 3, 7, 8), edge = noise2(((x - fi * 8 + 64) % 32) / 4, s > 0 ? 3 : 11, 9, 8);
      let half = (w / 2) * (0.8 + 0.28 * edge) * (1 + (fi % 2 ? 0.05 : -0.03));
      if (part === 'h') { const u = x / len; half *= u < 0.5 ? 1 + Math.sin(u * Math.PI) * 0.25 : 1.25 * Math.sqrt(Math.max(0, 1 - ((u - 0.5) / 0.5) ** 2)); }
      if (part === 'b') { const u = x / len; half *= u < 0.35 ? 0.4 + Math.sin((u / 0.35) * Math.PI * 0.5) * 0.9 : 1.3 - (u - 0.35) * 0.46; }
      if (half < 0.5) return 0;
      const v = Math.abs(s) / half;
      if (style === 'bolt') { const z = (Math.abs((((x + fi * 11 + s * 0.2) % 16) + 16) % 16 - 8) / 8 - 0.5) * w * 0.55, q = Math.abs(s - z), q2 = Math.abs(s + z * 0.8); return q < 1.1 || q2 < 0.8 ? CORE : v < 0.85 ? (flow > 0.6 ? LIGHT | HALF : BASE | HALF) : v < 1 ? SHADE | HALF : 0; }
      return beamTone(v + (flow - 0.5) * 0.22, style, flow);
    });
    // 바깥에서 감기는 실
    if (!part) for (let x = 0; x < len; x++) { const a = ((x + fi * 8) / 32) * TAU, y = cy + Math.sin(a) * (w / 2 + 2); if (Math.cos(a) > -0.2) t.under(x, y, LIGHT); else t.under(x, y, SHADE); }
    if (part === 'h') for (let k = 0; k < 7; k++) { const a = (k / 7 - 0.5) * 2.6, r = w * 0.5 + ((fi * 3 + k * 5) % 9), x = len * 0.55 + Math.cos(a) * r, y = cy + Math.sin(a) * r; t.under(x, y, SHINE); t.under(x - Math.cos(a), y - Math.sin(a), BASE); }
    return t.halo(1, DEEP);
  });
  return { frames, ax: 0, ay: Math.floor(cy) };
}
/** 임의의 각도·길이 광선을 통째로(타일을 돌려 붙이기 싫을 때). phase는 프레임 번호. */
export function beamBuf(length: number, width: number, angle: number, pal: string, phase: number, style = 'ray'): PlacedBuf {
  const c = Math.cos(angle), s = Math.sin(angle), m = width * 0.8 + 6, ex = c * length, ey = s * length, w = Math.ceil(Math.abs(ex) + m * 2), h = Math.ceil(Math.abs(ey) + m * 2), ox = Math.round(m - Math.min(0, ex)), oy = Math.round(m - Math.min(0, ey)), t = new Tones(w, h);
  t.each((px, py) => {
    const dx = px - ox, dy = py - oy, u = dx * c + dy * s, v = dy * c - dx * s;
    if (u < -width * 0.2 || u > length + width * 0.3 || v > width * 0.75 || v < -width * 0.75) return 0;
    const fx = (((u - phase * 8) % 32) + 64) % 32, flow = noise2(fx / 4, (v + 40) / 3, 7, 8), edge = noise2(fx / 4, v > 0 ? 3 : 11, 9, 8);
    let half = (width / 2) * (0.8 + 0.28 * edge);
    if (u < width * 0.5) half *= 0.45 + 0.8 * sat((u + width * 0.2) / (width * 0.7)); else if (u > length - width * 0.4) half *= Math.sqrt(sat((length + width * 0.3 - u) / (width * 0.7)));
    return beamTone(Math.abs(v) / Math.max(0.5, half) + (flow - 0.5) * 0.22, style, flow);
  });
  t.halo(1, DEEP);
  return { buf: t.toBuf(vfxPal(pal)), ax: ox, ay: oy };
}

/* ───────────────────────── 내려치기 · 솟아오르기 ───────────────────────── */

export function strikeSheet(kind: string): ToneSheet {
  const W = kind === 'pillar' || kind === 'geyser' || kind === 'flame' ? 84 : 64, H = kind === 'bolt' || kind === 'pillar' ? 150 : 108, cx = W / 2, gy = H - 16, N = kind === 'bolt' ? 6 : 8;
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(W, H), k = fi / (N - 1), rnd = seq(kind.length * 9);
    const splash = (r: number, tone: number, n = 10): void => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2, l = r * (0.7 + hash2(i, fi, 2) * 0.5); t.spike(cx + Math.cos(a) * r * 0.3, gy + Math.sin(a) * r * 0.14, cx + Math.cos(a) * l, gy + Math.sin(a) * l * 0.5, r * 0.26, (u) => Math.max(SHADE, tone - Math.floor(u * 3))); } };
    if (kind === 'bolt') {
      if (fi < 5) { drawBolt(t, boltPath(cx + (hash2(fi, 1, 4) - 0.5) * 12, -6, cx, gy, 11 + (fi < 2 ? 0 : fi), 0.11), Math.max(0, fi - 1), fi < 2 ? 4 : 2); }
      if (fi === 1) drawBolt(t, boltPath(cx + 9, -4, cx, gy, 33, 0.13), 2, 1);
      if (fi < 4) { splash([14, 22, 24, 22][fi], [CORE, CORE, SHINE, LIGHT][fi]); t.hot(cx, gy, [9, 11, 7, 4][fi], [6, 7, 4, 2.5][fi], [0.5, 0.78, 1]); }
      if (fi > 1) for (let i = 0; i < 7; i++) { const a = rnd() * TAU, d = 8 + k * 18 * rnd(), x = cx + Math.cos(a) * d, y = gy + Math.sin(a) * d * 0.5 - Math.sin(k * 3) * 8; t.line(x, y, x + (rnd() - 0.5) * 5, y - 2, fi < 4 ? SHINE : BASE, 'max'); }
      return fi < 4 ? t.halo(1, DEEP) : t;
    }
    if (kind === 'pillar') {
      const hw = [3, 13, 16, 14, 11, 7, 4, 2][fi];
      t.each((x, y) => {
        if (y > gy + 5) return 0;
        const flare = y > gy - 14 ? 1 + ((y - gy + 14) / 19) ** 2 * 0.7 : 1, half = hw * flare * (0.86 + 0.22 * noise2(y / 9 - fi * 1.3, x > cx ? 2 : 8, 5)), v = Math.abs(x - cx) / half;
        if (v > 1) return 0;
        if (y > gy && v * v + ((y - gy) / 5) ** 2 > 1) return 0;
        const top = sat((y - 4) / 60 + (fi < 4 ? 0.6 : 0.25 - (fi - 4) * 0.2));
        if (noise2(x / 3, y / 12 - fi, 6) > top + 0.35) return 0;
        const streak = noise2((x + 40) / 2.2, y / 26 + fi * 0.9, 12), h = 1.06 - v * 0.85 + (streak - 0.5) * 0.3 - (fi > 4 ? (fi - 4) * 0.14 : 0);
        return h > 0.82 ? CORE : h > 0.62 ? SHINE : h > 0.42 ? LIGHT : h > 0.22 ? BASE : SHADE | HALF;
      });
      if (fi < 5) splash([8, 24, 28, 28, 26][fi], [SHINE, CORE, SHINE, LIGHT, BASE][fi], 12);
      for (let i = 0; i < 10; i++) { const q = (rnd() + k) % 1, x = cx + (rnd() - 0.5) * 40, y = gy - q * 80 * (0.4 + rnd()); if (fi > 0) t.max(x, y, q < 0.5 ? SHINE : LIGHT); }
      return t;
    }
    if (kind === 'geyser' || kind === 'flame') {
      const rise = [0.3, 0.8, 1, 1, 0.86, 0.62, 0.36, 0.16][fi], Hh = 78 * rise;
      if (kind === 'flame') {
        // 겹겹의 불혀: 바깥은 붉고 안은 희다
        for (const [w, hk, top, seedK] of [[30, 1, SHADE, 1], [24, 0.86, BASE, 2], [17, 0.68, LIGHT, 3], [10, 0.5, SHINE, 4], [6, 0.34, CORE, 5]] as const)
          for (let j = -2; j <= 2; j++) { const bend = Math.sin(fi * 1.7 + j * 1.9 + seedK) * 4, len = Hh * hk * (1 - Math.abs(j) * 0.2) * (0.86 + hash2(j + 9, fi, seedK) * 0.24), ww = (w * 0.62) * (fi > 4 ? 1 - (fi - 4) * 0.2 : 1); t.spike(cx + j * w * 0.2, gy + 3, cx + j * w * 0.26 + bend, gy - len, Math.max(1.5, ww), top, 0.2, 'over'); }
        if (fi > 4) t.cut((x, y) => noise2(x / 5, y / 7 + fi, 8) < (fi - 4) * 0.17 + (gy - y) / 400);
        for (let i = 0; i < 16; i++) { const q = (rnd() + k) % 1, x = cx + (rnd() - 0.5) * 50 * (0.5 + q), y = gy - q * 88; if (fi > 0) t.set(x, y, q < 0.4 ? SHINE : q < 0.7 ? LIGHT : BASE); }
        if (fi < 3) splash([16, 28, 30][fi], [CORE, SHINE, LIGHT][fi], 12);
        return t.outline(DEEP);
      }
      // 과즙 분수: 포물선 물줄기가 갈라져 떨어지고 끝에 방울이 맺힌다
      const b = new Tones(W, H), fall = Math.max(0, fi - 2) / 5, cut0 = fall * 0.8;
      for (let i = 0; i < 8; i++) {
        const dir = (i / 7) * 2 - 1 + (hash2(i, 8, 2) - 0.5) * 0.16, reach = dir * (14 + 24 * sat((fi + 1) / 4)), top = Hh * (0.92 - Math.abs(Math.abs(dir) - 0.35) * 0.55) * (0.82 + hash2(i, 3, 3) * 0.22), w0 = 11 - Math.abs(dir) * 3.4, pts: Pt[] = [];
        for (let j = 0; j <= 12; j++) { const u = cut0 + (1 - cut0) * (j / 12) * [0.5, 0.75, 0.95, 1, 1, 1, 1, 1][fi]; pts.push([cx + reach * u, gy - top * Math.sin(u * Math.PI * 0.86) / 0.98 + (fall * fall * 14) * u]); }
        for (let j = 1; j < pts.length; j++) { const u = j / 12, w = Math.max(1.4, w0 * (1 - u * 0.62) * (1 - fall * 0.35) * (0.8 + 0.35 * noise2(j * 0.9 + fi, i * 3, 5))); if (fi > 3 && hash2(i, Math.floor(j / 2), 5) < fall * 0.6) continue; b.fill(shape.capsule(pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], w / 2), BASE); }
        const e = pts[12], r = Math.max(1.4, 3.8 - hash2(i, 4, 6) * 1.8 - fall * 1.2); b.fill(shape.ellipse(e[0], e[1], r, r * 1.1), BASE);
      }
      if (fi < 5) { b.fill(shape.capsule(cx, gy - 2, cx, gy - Hh * 0.5, 11 - fi, 6 - fi * 0.6), BASE); b.fill(shape.splat(cx, gy + 1, 20 + fi * 2, 8, 3, 0.5), BASE); }
      if (fi > 0 && fi < 5) for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i / 8 - 0.5) * 2.4, py = gy - Hh * 0.72, l = (12 + hash2(i, fi, 6) * 14) * (1 - fall * 0.5); b.spike(cx + Math.cos(a) * 3, py + 4, cx + Math.cos(a) * l * 1.2, py + Math.sin(a) * l * 0.9, 7, BASE, 0.2, 'over'); if (i % 2) b.fill(shape.ellipse(cx + Math.cos(a) * (l * 1.2 + 4 + fi), py + Math.sin(a) * (l * 0.9 + 3), 1.7, 1.7), BASE); }
      b.bevel(3.6, 0, 0, (x, y) => ((cx - x) / W) * 0.26 + ((gy - Hh * 0.5 - y) / H) * 0.12 - 0.02);
      // 물살의 결
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (b.get(x, y) === BASE && b.get(x - 1, y) && b.get(x + 1, y)) { const n = noise2((x - cx) / (2.4 + Math.abs(x - cx) * 0.06) + 50, y / 13 + fi * 1.1, 9); if (n > 0.66) b.set(x, y, n > 0.82 ? SHINE : LIGHT); else if (n < 0.3) b.set(x, y, SHADE); }
      t.stamp(b, 0, 0);
      for (let i = 0; i < 12; i++) { const a = rnd() * TAU, v = 0.4 + rnd(), q = k * 1.1, x = cx + Math.cos(a) * v * 34 * q, y = gy - Math.sin(q * Math.PI) * 60 * v * rnd() + q * 4, r = (1.1 + rnd() * 1.4) * (1.1 - k * 0.5); if (fi > 0 && y < gy + 8) { if (i % 3 === 0) { t.set(x, y, bank(1, SHINE)); t.set(x + 1, y, bank(1, BASE)); } else t.ball(x, y, r, r, 0.3); } }
      return t.outline(LINE);
    }
    if (kind === 'crystal' || kind === 'icicle' || kind === 'thorn' || kind === 'root') {
      const up = [0.3, 0.95, 1.12, 1, 1, 1, 0.8, 0.4][fi], set: readonly (readonly [number, number, number])[] = [[-15, -2, 0.55], [14, -3, 0.62], [-8, -4, 0.8], [8, 0, 0.74], [0, 1, 1], [-4, 4, 0.5], [17, 4, 0.36], [-18, 4, 0.34]];
      for (const [ox, oy, s] of set) {
        const x = cx + ox, y = gy + oy, h = 52 * s * up, lean = ox * 0.5, w = 13 * (0.6 + s * 0.4);
        if (fi > 5 && hash2(ox + 40, 7, 2) < (fi - 5) * 0.34) continue;
        if (kind === 'root') { const b = new Tones(W, H); b.fill(strokeShape([[x, y + 2], [x - lean * 0.3, y - h * 0.5], [x + lean * 0.9, y - h * 0.8], [x + lean * 1.8, y - h * 0.5]], w * 0.6, 1.6, 12), BASE); b.bevel(2.4); for (const u of [0.3, 0.55, 0.8]) b.spike(x + lean * u, y - h * u * 0.9, x + lean * u - 4, y - h * u * 0.9 - 3, 3, SHINE, 0, 'over'); t.stamp(b, 0, 0); continue; }
        t.spike(x, y + 2, x + lean, y - h, kind === 'thorn' ? w * 0.75 : w, (u, sd) => (kind === 'thorn' ? (u > 0.82 ? CORE : sd < -0.2 ? LIGHT : sd < 0.4 ? BASE : SHADE) : u > 0.9 ? CORE : sd < -0.45 ? SHINE : sd < 0 ? LIGHT : sd < 0.55 ? BASE : SHADE), kind === 'crystal' ? 0.72 : 0.06, 'over');
      }
      if (fi < 3) splash([16, 24, 24][fi], [CORE, SHINE, LIGHT][fi]);
      for (let i = 0; i < 9; i++) { const a = rnd() * TAU, d = (6 + rnd() * 24) * (0.4 + k), x = cx + Math.cos(a) * d, y = gy + Math.sin(a) * d * 0.4 - Math.sin(sat(k * 1.4) * Math.PI) * 24 * rnd(); if (fi > 0 && fi < 7) { t.set(x, y, SHINE); t.set(x + 1, y + 1, BASE); } }
      if (fi > 1 && fi < 6 && (kind === 'crystal' || kind === 'icicle')) t.glint(cx - 3 + fi * 2, gy - 30 + fi * 3, 3);
      return t.outline(LINE);
    }
    // 뼈 손
    const up = [0.3, 0.85, 1.1, 1, 1, 0.95, 0.7, 0.3][fi], close = [0, 0, 0.1, 0.5, 1, 1, 1, 1][fi], b = new Tones(W, H), py = gy - 24 * up;
    b.fill(shape.capsule(cx - 3, gy + 2, cx - 3, py, 2.6), BASE); b.fill(shape.capsule(cx + 3, gy + 2, cx + 3, py, 2.2), BASE); b.fill(shape.ellipse(cx, py + 4, 6.4, 4), BASE); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.42; b.fill(shape.capsule(cx + (i - 2) * 1.2, py + 4, cx + Math.cos(a) * 8, py + Math.sin(a) * 7, 1.9, 1.6), BASE); }
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.46, l1 = (i === 0 || i === 4 ? 9 : 13) * up, x0 = cx + Math.cos(a) * 9, y0 = py + Math.sin(a) * 8, x1 = x0 + Math.cos(a) * l1, y1 = y0 + Math.sin(a) * l1, a2 = a - (i - 2) * close * 0.55 + (i < 2 ? 1 : -1) * close * 0.8, x2 = x1 + Math.cos(a2) * l1 * (0.9 - close * 0.3), y2 = y1 + Math.sin(a2) * l1 * (0.9 - close * 0.7); b.fill(shape.capsule(x0, y0, x1, y1, 2, 1.7), BASE); b.fill(shape.ellipse(x1, y1, 2.5, 2.3), BASE); b.fill(shape.capsule(x1, y1, x2, y2, 1.7, 1.1), BASE); }
    b.bevel(2.4, 0.3); b.erase(shape.rect(cx - 0.8, py + 7, 1.6, 40)); t.stamp(b, 0, 0);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = 10 + k * 8; if (fi < 6) t.ball(cx + Math.cos(a) * r, gy + 2 + Math.sin(a) * r * 0.4, 3.6 - k * 2, 3 - k * 2, 0, 1, Math.sin(a) < 0 ? 'under' : 'over'); }
    if (fi > 5) t.cut((x, y) => hash2(Math.floor(x / 3), Math.floor(y / 3), 4) < (fi - 5) * 0.32);
    return t.outline(LINE);
  });
  return cropSheet(frames, Math.floor(cx), gy);
}

export const STRIKES = ['bolt', 'pillar', 'geyser', 'flame', 'crystal', 'icicle', 'thorn', 'root', 'hand'] as const;
const STRIKE_PAL: Readonly<Record<string, string>> = { bolt: 'lightning', pillar: 'light', geyser: 'splat', flame: 'fire', crystal: 'crystal', icicle: 'cold', thorn: 'vine', root: 'vine', hand: 'bone' };

export function strikeSprite(kind: string, pal = '-'): Sprite {
  return sheetSprite(toneMemo(`strike/${kind}`, () => strikeSheet(kind)), [vfxPal(pal === '-' ? STRIKE_PAL[kind] ?? 'physical' : pal), vfxPal(kind === 'geyser' ? 'seed' : 'dust')], { fps: 18, loop: false });
}
export function registerStrikes(reg: ArtRegistry): void {
  reg.prefix('vfx/strike/', (rest) => { const [k, pal] = rest.split('/'); return strikeSprite(k, pal); }, { match: (r) => (STRIKES as readonly string[]).includes(r.split('/')[0]), ids: () => [...STRIKES.map((k) => `${k}/-`), 'pillar/lightning', 'pillar/fire', 'geyser/poison'] });
  reg.prefix('vfx/beam/', (rest) => { const [style, pal, params] = rest.split('/'), p = parseParams(params, { w: 16 }), part = /h$/.test(params ?? '') ? 'h' : /b$/.test(params ?? '') ? 'b' : ''; return sheetSprite(toneMemo(`beam/${style}/${p.w}/${part}`, () => beamSheet(style, p.w, part)), vfxPal(pal ?? 'light'), { fps: 14, loop: true }); }, {
    match: () => true, ids: () => ['ray/light/w16', 'ray/light/w16b', 'ray/light/w16h', 'ray/fire/w16', 'breath/fire/w24', 'breath/fire/w24h', 'bolt/lightning/w16', 'ray/cold/w10'],
  });
  // 절차적 줄기의 견본(실제로는 boltBuf·linkBuf·beamBuf를 부른다)
  reg.add('vfx/sample/bolt', () => Array.from({ length: 4 }, (_, i) => { const b = boltBuf(90, 30, 'lightning', 5 + (i < 2 ? 0 : i), i, 3); return b.buf; }));
  reg.add('vfx/sample/link', () => linkBuf(80, 24, 'vine', 'vine', 4).buf);
  reg.add('vfx/sample/beam', () => Array.from({ length: 4 }, (_, i) => beamBuf(110, 16, 0.5, 'fire', i).buf));
}
