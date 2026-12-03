// 몸을 감싸는 빛과 화면 연출: 보호막, 버프 고리, 레벨업, 카드 획득, 궁극 문양, 전리품 빛, 예고 도형, 상태 이상 표시.
import type { Element, PixelBuf, Quality, School, Sprite, TelegraphState } from '@/core/contracts';
import { hash2, shape, strokeShape } from '../core';
import type { ArtRegistry } from '../registry';
import { vfxPal } from './palette';
import { BASE, CORE, DEEP, GY, groundK, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, cropSheet, sat, seq, sheetSprite, toneMemo, type ToneSheet, len2, noise2, wrapA } from './raster';
import { parseParams } from './slash';
import type { PlacedBuf } from './strikes';

/* ───────────────────────── 보호막 · 버프 ───────────────────────── */

/** 육각 무늬가 흐르는 거품. 6프레임 반복. 기준점은 발밑. part b/t로 뒤·앞을 나눈다. */
export function shieldSheet(R: number, part: '' | 'b' | 't'): ToneSheet {
  const w = Math.ceil(R * 2) + 8, h = Math.ceil(R * 2.1) + 8, cx = w / 2, cy = h / 2, ry = R * 1.04;
  const frames = Array.from({ length: 6 }, (_, fi) => {
    const t = new Tones(w, h), p = fi / 6;
    t.each((x, y) => {
      const u = (x - cx) / R, v = (y - cy) / ry, q = len2(u, v);
      if (q > 1) return 0;
      // 구면을 펴서 육각 격자를 그린다
      const k = 1 / Math.max(0.35, Math.sqrt(1 - q * q * 0.82)), hx = u * k * 2.1, hy = v * k * 2.4, row = Math.floor(hy + 100), ox = hx + (row % 2 ? 0.5 : 0) + 100, fx = ox - Math.floor(ox) - 0.5, fy = hy + 100 - row - 0.5;
      // 대각 빛띠는 늘 구 위에 있으며 프레임마다 한 칸씩 내려가고, 테두리 하이라이트는 둘레를 한 바퀴 돈다
      const line = Math.abs(fx) > 0.45 || Math.abs(fy) > 0.43, sweep = Math.abs((u + v) * 0.5 - (-0.62 + p * 1.5));
      const ang = Math.atan2(v, u), lead = part === 'b' ? -Math.PI + 0.35 + p * 2.9 : p * TAU - 2.4, spin = Math.abs(((ang - lead) % TAU + TAU + Math.PI) % TAU - Math.PI);
      if (q > 0.955) return spin < 0.32 ? CORE : spin < 0.7 ? SHINE : u + v < -0.35 ? LIGHT : u + v < 0.5 ? BASE : SHADE;
      if (q > 0.9) return spin < 0.5 ? LIGHT : u + v < -0.5 ? SHINE | HALF : BASE | HALF;
      if (line && sweep < 0.1) return SHINE;
      if (line && q > 0.45) return BASE | HALF;
      return q > 0.74 ? SHADE | HALF : sweep < 0.16 ? SHADE | HALF : 0;
    });
    t.fill(shape.sector(cx, cy, R * 0.66, R * 0.78, 3.5, 4.35, 1.04), (x, y) => (hash2(Math.floor(x), Math.floor(y), 3) > 0.08 ? CORE : SHINE));
    t.fill(shape.ellipse(cx + R * 0.45, cy + ry * 0.5, 1.6, 1.2), SHINE);
    if (part === 'b') t.cut((x, y) => len2((x - cx) / R, (y - cy) / ry) < 0.9 || y > cy);
    if (part === 't') t.cut((x, y) => len2((x - cx) / R, (y - cy) / ry) >= 0.9 && y <= cy);
    return t;
  });
  return { frames, ax: Math.floor(cx), ay: Math.round(cy + ry * 0.78) };
}
/** 보호막이 깨지는 6프레임. */
export function shieldBreakSheet(R: number): ToneSheet {
  const size = Math.ceil(R * 3.2), c = size / 2, rnd = seq(4), sh = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * TAU + rnd() * 0.3, s: 2.5 + rnd() * 4, v: 0.6 + rnd() * 0.7, r: rnd() * TAU }));
  return cropSheet(Array.from({ length: 6 }, (_, fi) => {
    const t = new Tones(size, size), k = fi / 5;
    for (const s of sh) { const d = R * (0.9 + (1 - (1 - k) ** 2) * 0.55 * s.v), x = c + Math.cos(s.a) * d, y = c + Math.sin(s.a) * d + k * k * 8, q = s.s * (1.12 - k * 0.9), r = s.r + k * 3; if (q > 1.4) t.fill(shape.poly([0, 1, 2].map((j) => [x + Math.cos(r + j * 2.1) * q, y + Math.sin(r + j * 2.1) * q] as const)), (px) => (px < x ? SHINE : LIGHT)); else if (s.s > 3.5) t.set(x, y, fi === 5 ? BASE : LIGHT); }
    if (fi === 0) t.each((x, y) => { const q = len2(x - c, y - c) / R; return q < 1 && q > 0.86 ? CORE : 0; });
    return t.outline(SHADE);
  }), Math.floor(c), Math.floor(c + R * 0.8));
}
/** 발밑에서 도는 버프 고리. 8프레임. style plain|rune|thorn|flame|snow|spark|drop */
export function buffRingSheet(style: string, R: number): ToneSheet {
  const w = Math.ceil(R * 2) + 14, sy = 0.5, h = Math.ceil(R * 2 * sy) + 26, cx = w / 2, cy = h - R * sy - 6;
  return { frames: Array.from({ length: 8 }, (_, fi) => {
    const t = new Tones(w, h), p = fi / 8, n = 6;
    t.each((x, y) => { const dx = x - cx, dy = (y - cy) / sy, r = len2(dx, dy), a = Math.atan2(dy, dx); if (r > R || r < R - 4.5) return r < R && r > R - 8 ? SHADE | HALF : 0; const s = ((((a - p * (TAU / n)) / TAU) * n) % 1 + 1) % 1; if (r > R - 1.6) return s < 0.72 ? (s > 0.55 ? CORE : LIGHT) : SHADE; return s > 0.2 && s < 0.5 && r > R - 3.6 ? BASE : 0; });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + p * (TAU / n), x = cx + Math.cos(a) * (R - 3), y = cy + Math.sin(a) * (R - 3) * sy, q = (p + i * 0.37) % 1, up = q * 16;
      if (style === 'flame') t.spike(x, y + 1, x, y - 6 - (i % 2) * 2, 4, (u) => (u < 0.35 ? SHINE : u < 0.7 ? LIGHT : BASE), 0.3, 'over');
      else if (style === 'thorn') t.spike(x, y + 1, x + Math.cos(a) * 5, y - 4, 3, (u) => (u > 0.6 ? SHINE : BASE), 0.2, 'over');
      else if (style === 'spark') { if ((fi + i) % 3 === 0) { t.line(x, y, x + 2, y - 4, CORE); t.line(x + 2, y - 4, x - 1, y - 6, SHINE); t.line(x - 1, y - 6, x + 1, y - 10, LIGHT); } }
      else if (style === 'snow') t.glint(x, y - up, q < 0.6 ? 1 : 0);
      else if (style === 'drop') t.ball(x, y - up, 1.8 * (1 - q * 0.5), 2 * (1 - q * 0.5), 0.3);
      else if (style === 'rune') for (let j = 0; j < 5; j++) t.set(x + (hash2(i, j, 3) > 0.5 ? 1 : 0) - (hash2(i, j, 5) > 0.5 ? 1 : 0), y - 6 + j - Math.sin(p * TAU + i) * 1.5, j % 2 ? SHINE : LIGHT);
      else t.max(x, y - up, q < 0.5 ? SHINE : LIGHT);
    }
    return t;
  }), ax: Math.floor(cx), ay: Math.floor(cy) };
}

/* ───────────────────────── 레벨업 · 카드 · 치유 ───────────────────────── */

export function levelUpSheet(): ToneSheet {
  const W = 80, H = 120, cx = W / 2, gy = H - 18, N = 12;
  return cropSheet(Array.from({ length: N }, (_, fi) => {
    const t = new Tones(W, H), k = fi / (N - 1), rnd = seq(21), hw = [4, 12, 17, 18, 17, 16, 14, 12, 9, 6, 4, 2][fi];
    t.each((x, y) => {
      const v = Math.abs(x - cx) / hw, up = (gy - y) / (gy - 6);
      if (v > 1 || up > 1 || (up < 0 && v * v + ((y - gy) / (hw * 0.4)) ** 2 > 1)) return 0;
      const ray = noise2((x + 50) / 2.6, fi * 0.35, 5), fadeTop = up > 0.45 + ray * 0.5 - (fi > 8 ? 0.2 : 0);
      if (fadeTop) return 0;
      const h = 1 - v * 0.8 - up * 0.45 + (ray - 0.5) * 0.35 - (fi > 6 ? (fi - 6) * 0.06 : 0);
      return h > 0.82 ? CORE : h > 0.66 ? SHINE : h > 0.46 ? LIGHT : h > 0.25 ? BASE | HALF : SHADE | HALF;
    });
    const R = 10 + (1 - (1 - k) ** 3) * 26;
    t.each((x, y) => { const r = len2(x - cx, (y - gy) / 0.5); if (r > R || r < R - 4.5 * (1 - k) - 1) return 0; return r > R - 1.6 ? CORE : fi < 7 ? LIGHT : BASE; });
    // 솟아오르는 잎 화살과 별
    for (let i = 0; i < 7; i++) { const q = k * 1.35 - i * 0.09; if (q < 0 || q > 1) continue; const x = Math.round(cx + (i - 3) * 8 + Math.sin(i * 3) * 2), y = Math.round(gy - 8 - q * 74), L = i === 3 ? 9 : 7; for (let j = 0; j < L; j++) { const ww = j < 4 ? j : 1; for (let m = -ww; m <= ww; m++) t.set(x + m, y + j, m < 0 ? CORE : m === 0 ? SHINE : LIGHT); } }
    for (let i = 0; i < 14; i++) { const q = (rnd() + k * 1.2) % 1, x = cx + (rnd() - 0.5) * 56, y = gy - q * 84; if (fi > 1 && fi < 11) t.glint(x, y, rnd() > 0.6 ? 2 : rnd() > 0.5 ? 1 : 0); }
    return t.outline(SHADE);
  }), Math.floor(cx), gy);
}
/** 카드 획득: 카드 실루엣이 빛으로 풀려 몸으로 들어온다. 10프레임. */
export function cardSheet(): ToneSheet {
  const W = 84, H = 84, c = W / 2, N = 10;
  return cropSheet(Array.from({ length: N }, (_, fi) => {
    const t = new Tones(W, H), k = fi / (N - 1), sp = [0.5, 1, 1, 0.85, 0.45, 0.12, 0.45, 0.7, 0, 0][fi], w = 12 * sp, h = [14, 17, 17, 17, 17, 17, 13, 8, 0, 0][fi];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + k * 0.8, l = [14, 26, 34, 36, 34, 30, 26, 22, 34, 38][fi] * (i % 2 ? 0.66 : 1), i0 = fi > 7 ? l - 10 : 8; t.spike(c + Math.cos(a) * i0, c + Math.sin(a) * i0, c + Math.cos(a) * l, c + Math.sin(a) * l, fi > 7 ? 2 : 5 - k * 3, (u) => (u < 0.4 ? LIGHT | HALF : BASE | HALF), 0, 'under'); }
    if (w > 0.6) {
      t.fill(shape.round(c - w, c - h, w * 2, h * 2, Math.min(3, w)), (x, y) => (Math.abs(x - c) > w - 1.6 || Math.abs(y - c) > h - 1.6 ? CORE : y < c - h * 0.3 ? SHINE : y < c + h * 0.4 ? LIGHT : BASE));
      if (w > 6) { t.fill(shape.star(c, c - 2, 7 * sp, 3 * sp, 5), CORE); t.fill(shape.star(c, c - 2, 4 * sp, 1.8 * sp, 5), LIGHT); t.line(c - w + 4, c + h * 0.62, c + w - 4, c + h * 0.62, DEEP); t.line(c - w + 4, c + h * 0.78, c + w - 7, c + h * 0.78, DEEP); }
    }
    if (fi >= 7) t.hot(c, c, [0, 0, 0, 0, 0, 0, 0, 9, 12, 6][fi], [0, 0, 0, 0, 0, 0, 0, 9, 12, 6][fi], [0.5, 0.78, 1]);
    const rnd = seq(8); for (let i = 0; i < 12; i++) { const a = rnd() * TAU, d = fi < 7 ? 16 + rnd() * 16 - k * 10 : 8 + (k - 0.6) * 70 * rnd(); t.glint(c + Math.cos(a + k) * d, c + Math.sin(a + k) * d, (i + fi) % 3 ? 0 : 2); }
    return t.outline(SHADE);
  }), Math.floor(c), Math.floor(c));
}
/** 치유: 떠오르는 잎과 십자. 10프레임. */
export function healSheet(): ToneSheet {
  const W = 44, H = 56, N = 10;
  return cropSheet(Array.from({ length: N }, (_, fi) => {
    const t = new Tones(W, H), k = fi / (N - 1);
    for (let i = 0; i < 7; i++) { const q = k * 1.4 - hash2(i, 1, 2) * 0.4; if (q < 0 || q > 1) continue; const x = Math.round(6 + hash2(i, 2, 7) * 32 + Math.sin(q * 6 + i) * 2), y = Math.round(H - 8 - q * 38), s = q > 0.75 ? 1 : 2; if (i % 2) { for (let j = -s; j <= s; j++) { t.set(x + j, y, j === 0 ? CORE : SHINE); t.set(x, y + j, j < 0 ? CORE : SHINE); t.set(x + j, y + 1, t.get(x + j, y + 1) || LIGHT); } } else { t.spike(x - s, y + s, x + s + 1, y - s - 1, s + 2, (_u, sd) => (sd < 0 ? SHINE : BASE), 0.4, 'over'); } }
    const R = 8 + (1 - (1 - k) ** 2) * 12; t.each((x, y) => { const r = len2(x - W / 2, (y - H + 8) / 0.45); return r < R && r > R - 2.4 * (1 - k) - 0.6 ? (fi < 5 ? SHINE : LIGHT) : 0; });
    return t.outline(LINE);
  }), W / 2, H - 8);
}

/* ───────────────────────── 궁극 문양 ───────────────────────── */

/**
 * 과즙 궁극 10프레임: 문양 자리에 바닥 과즙 웅덩이 하나가 번진다. 가장자리는 둥근 혀 모양으로 문양보다 조금 넓게 퍼지고,
 * 안쪽은 바닥으로 스며 어두운 칸과 구멍이 섞인다(사라지는 중). 앞 가장자리에 밝은 테 1px, 둘레에 2~3px 방울 몇 개.
 */
function juicePuddle(t: Tones, c: number, R: number): Tones {
  const polar = (x: number, y: number): [number, number] => { const gy = (y - c) / GY; return [len2(x - c, gy) / R, Math.atan2(gy, x - c)]; };
  // 둥근 혀 다섯 개로 부푼 바깥 가장자리, 가운데는 먼저 스며 마른 자리(가장자리가 출렁이는 큰 구멍)
  const outer = (a: number): number => 0.86 + Math.sin(a * 5 + 0.7) * 0.06 + Math.sin(a * 3 - 1.1) * 0.04;
  const inner = (a: number): number => 0.36 + Math.sin(a * 4 + 2.1) * 0.07 + Math.sin(a * 2 + 0.4) * 0.05;
  const holes = [[0.62, 0.9, 0.07], [0.58, 3.6, 0.06], [0.66, 5.2, 0.05]] as const;
  t.each((x, y) => {
    const [d, a] = polar(x, y), o = outer(a), i = inner(a);
    if (d > o || d < i) return 0;
    for (const [hd, ha, hr] of holes) { const hx = c + Math.cos(ha) * hd * R, hy = c + Math.sin(ha) * hd * R * GY; if (len2((x - hx) / (hr * R), (y - hy) / (hr * R * GY)) < 1) return 0; }
    // 안쪽(마르는 쪽)일수록 어둡게 스민다
    const k = (d - i) / (o - i);
    return k < 0.22 ? DEEP : k < 0.8 ? SHADE : BASE;
  });
  // 빛을 받는 위쪽 테: 바로 위가 빈 픽셀은 밝게(바깥 테만 LIGHT, 마른 구멍 쪽 테는 한 단 낮게)
  const src = t.clone();
  for (let y = 1; y < t.h; y++) for (let x = 0; x < t.w; x++) if (src.get(x, y) && !src.get(x, y - 1)) t.set(x, y, polar(x, y + 1)[0] > 0.7 && y < c ? LIGHT : BASE);
  // 번져 나간 방울(문양 안쪽에 머문다)
  const rnd = seq(19);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * TAU, d = 0.93 + rnd() * 0.06, r = 1.1 + rnd() * 1.1, x = c + Math.cos(a) * d * R, y = c + Math.sin(a) * d * R * GY;
    t.fill(shape.ellipse(x, y, r * 1.3, r), SHADE); t.set(x - r * 0.5, y - r * 0.5, LIGHT);
  }
  // 웅덩이는 한 덩어리 액체라 뒤쪽 절반을 따로 어둡게 하지 않는다(가로 이음매가 생긴다)
  t.tidy(3);
  return t.outline(DEEP);
}
/** 여섯 계열의 바닥 문양 10프레임: 0~4 그려지고 5~8 돌며 빛나고 9 터진다. 바닥에 누워 세로가 GY로 눌리고, 몸 뒤쪽 절반은 한 단 어둡다. */
export function ultimateSheet(school: School, R: number): ToneSheet {
  const size = Math.ceil(R * 2) + 18, c = size / 2, N = 10;
  return cropSheet(Array.from({ length: N }, (_, fi) => {
    const t = new Tones(size, size), draw = sat((fi + 1) / 5), turn = fi * 0.05, hot = fi >= 5 && fi < 9, burst = fi === 9 ? 1.08 : 1, hi = hot ? CORE : SHINE, md = hot ? SHINE : LIGHT;
    const at = (a: number, r: number): [number, number] => [c + Math.cos(a) * R * r * burst, c + Math.sin(a) * R * r * burst * GY];
    /** 바닥 좌표의 반지름 비율과 각 */
    const polar = (x: number, y: number): [number, number] => { const gy = (y - c) / GY; return [len2(x - c, gy) / (R * burst), Math.atan2(gy, x - c)]; };
    // 띠 두께는 화면 픽셀로 재서 위·아래에서도 끊기지 않는다(최소 1px)
    const ring = (r0: number, r1: number, tone: number, n = 0, duty = 0.7, dir = 1): void => { t.each((x, y) => { const [d, a] = polar(x, y), kA = groundK(a) * R * burst, off = (d - r0) * kA; if (off < 0 || off > Math.max(1.05, (r1 - r0) * kA)) return 0; const prog = (((a + Math.PI / 2) / TAU) % 1 + 1) % 1; if (prog > draw) return 0; if (n) { const s = (((a * dir + turn * 2) / TAU) * n % 1 + 1) % 1; if (s > duty) return 0; } return tone; }); };
    const seg = (a0: number, r0: number, a1: number, r1: number, tone: number, w = 2): void => { if (hash2(Math.round(a0 * 50), Math.round(r0 * 50), 3) > draw * 1.15) return; const [x0, y0] = at(a0 + turn, r0), [x1, y1] = at(a1 + turn, r1); t.fill(shape.capsule(x0, y0, x1, y1, w / 2), tone); };
    const spikeAt = (a: number, r0: number, r1: number, w: number, fn: (u: number, s: number) => number): void => { const [x0, y0] = at(a + turn, r0), [x1, y1] = at(a + turn, r0 + (r1 - r0) * draw); t.spike(x0, y0, x1, y1, w, fn, 0.2, 'over'); };
    // 과즙 문양의 마지막 프레임: 문양이 깨진 접시 조각으로 갈라지지 않고, 녹아 과즙 웅덩이로 번지며 스며 사라진다
    if (school === 'splat' && fi === 9) return juicePuddle(t, c, R);
    ring(0.965, 1, hi); ring(0.9, 0.925, md); ring(0.925, 0.965, BASE, 36, 0.34);
    ring(0.68, 0.695, md);
    // 바깥 띠 안쪽은 한 색 반투명 바탕(체크 디더 없이). 번개는 청색 DEEP 대신 가장 어두운 남색 칸이라 금빛 문양만 떠 보인다
    if (fi < 9) t.each((x, y) => { const [d, a] = polar(x, y), prog = (((a + Math.PI / 2) / TAU) % 1 + 1) % 1; return d < 0.9 && d > 0.7 && prog <= draw && !t.get(Math.floor(x), Math.floor(y)) ? (school === 'storm' ? LINE : DEEP) | HALF : 0; });
    if (school === 'blade') {
      // 여섯 자루 칼이 가운데로 모인다
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; spikeAt(a, 0.86, 0.14, 9, (u, s) => (u > 0.75 ? CORE : s < 0 ? SHINE : LIGHT)); const [gx, gy] = at(a + turn, 0.74), nx = -Math.sin(a + turn), ny = Math.cos(a + turn) * GY; if (draw > 0.3) t.fill(shape.capsule(gx - nx * 6, gy - ny * 6, gx + nx * 6, gy + ny * 6, 1.4), BASE); }
      ring(0.4, 0.425, md, 6, 0.62);
    } else if (school === 'splat') {
      // 토마토 단면 하나: 명도 3단을 나눈다. 바깥 띠는 와인 단색(가장 어둠)에 금색 룬 점, 과육은 중간, 껍질·심은 밝다.
      // 씨방은 셋(콩팥 모양 젤리 + 안쪽 벽을 따라 박힌 씨앗)이라 원판 다섯 개를 얹은 피자처럼 읽히지 않는다.
      t.each((x, y) => { const [d, a] = polar(x, y), prog = (((a + Math.PI / 2) / TAU) % 1 + 1) % 1; return d > 0.705 && d < 0.895 && prog <= draw ? LINE : 0; });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU - turn * 2, [x, y] = at(a, 0.8);
        if ((i / 16 + 0.25) % 1 > draw) continue;
        // 점 셋 중 하나는 작은 룬(세로 3px + 곁가지), 나머지는 2px 금 점
        if (i % 3 === 0) { for (let j = -2; j <= 1; j++) t.set(x, y + j, bank(2, j < 0 ? SHINE : LIGHT)); t.set(x + (i % 2 ? 1 : -1), y - 1, bank(2, SHINE)); t.set(x + (i % 2 ? -1 : 1), y + 1, bank(2, BASE)); }
        else { t.set(x, y, bank(2, hot ? SHINE : LIGHT)); t.set(x + 1, y, bank(2, LIGHT)); t.set(x, y + 1, bank(2, BASE)); t.set(x + 1, y + 1, bank(2, BASE)); }
      }
      const disc = 0.6 * Math.min(1, 0.35 + draw * 0.65), loc = (i: number, d: number, a: number): number => { const da = wrapA(a - turn - ((i / 3) * TAU - Math.PI / 2)); return (da / 0.8) ** 2 + ((d / disc - 0.56) / 0.27) ** 2; };
      t.each((x, y) => {
        const [d, a] = polar(x, y);
        if (d > disc + 0.06) return 0;
        if (d > disc) return SHINE;
        if (d > disc - 0.08) return LIGHT;
        if (d < disc * 0.2) return d < disc * 0.1 ? SHINE : LIGHT;
        for (let i = 0; i < 3; i++) { const v = loc(i, d, a); if (v < 1) return v > 0.7 ? DEEP : SHADE; }
        return BASE;
      });
      // 씨앗: 씨방 안쪽 벽(가운데 쪽)을 따라 넷씩
      if (draw > 0.6) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const a = (i / 3) * TAU - Math.PI / 2 + (j - 1) * 0.36, [sx, sy] = at(a + turn, disc * 0.44); t.set(sx, sy, bank(1, SHINE)); t.set(sx + 1, sy, bank(1, LIGHT)); t.set(sx, sy + 1, bank(1, BASE)); t.set(sx + 1, sy + 1, bank(1, SHADE)); }
    } else if (school === 'fire') {
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; spikeAt(a, 0.3, i % 2 ? 0.66 : 0.54, 11, (u, s) => (u < 0.3 ? CORE : u < 0.55 ? (s < 0 ? SHINE : LIGHT) : u < 0.8 ? BASE : SHADE)); spikeAt(a + 0.13, 0.7, 0.86, 5, (u) => (u < 0.5 ? LIGHT : BASE)); }
      ring(0.24, 0.3, hi); if (draw > 0.5) t.hot(c, c, R * 0.17, R * 0.17, [0.5, 0.75, 1]);
    } else if (school === 'frost') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU - Math.PI / 2; seg(a, 0.05, a, 0.84, hi, 3); for (const [r, l] of [[0.34, 0.2], [0.54, 0.18], [0.7, 0.1]] as const) for (const s of [-1, 1]) { const [x0, y0] = at(a + turn, r), aa = a + turn + s * 0.95; if (draw > r) t.line(x0, y0, x0 + Math.cos(aa) * R * l, y0 + Math.sin(aa) * R * l * GY, md), t.line(x0 + 1, y0, x0 + 1 + Math.cos(aa) * R * l, y0 + Math.sin(aa) * R * l * GY, LIGHT, 'under'); } const [dx, dy] = at(a + TAU / 12 + turn, 0.78); if (draw > 0.6) t.fill(shape.star(dx, dy, 4.5, 2, 4), SHINE); }
      t.fill(shape.star(c, c, R * 0.16 * draw, R * 0.08 * draw, 6), CORE);
    } else if (school === 'storm') {
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; let [px, py] = at(a + turn, 0.1); for (let j = 1; j <= 6; j++) { if (j / 6 > draw + 0.1) break; const r = 0.1 + j * 0.125, [x, y] = at(a + turn + (j % 2 ? 0.2 : -0.2) * (1 - r * 0.5), r); t.fill(shape.capsule(px, py, x, y, 2.6 - j * 0.28), j < 3 ? CORE : j < 5 ? SHINE : LIGHT); px = x; py = y; } }
      ring(0.45, 0.47, md, 8, 0.5, -1); ring(0.3, 0.33, BASE, 4, 0.5, 1); for (let i = 0; i < 8; i++) { const [x, y] = at((i / 8) * TAU - turn, 0.79); if (draw > i / 8) t.glint(x, y, 3); }
      if (draw > 0.5) t.hot(c, c, R * 0.12, R * 0.12, [0.5, 0.8, 1]);
    } else {
      // 덩굴: 휘감는 줄기와 잎, 가운데 꽃
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + turn, b = new Tones(size, size), [x0, y0] = at(a, 0.16), [x1, y1] = at(a + 0.75, 0.42), [x2, y2] = at(a + 0.5, 0.68), [x3, y3] = at(a + 1.25, 0.8); b.fill(strokeShape([[x0, y0], [x1, y1], [x2, y2], [x3, y3]], 5, 2, 18), BASE); b.bevel(2.2); if (draw < 1) b.cut((x, y) => polar(x, y)[0] > draw * 0.9); t.stamp(b, 0, 0); for (const [u, s] of [[0.36, 1], [0.56, -1], [0.72, 1]] as const) { const [lx, ly] = at(a + 0.2 + u * 0.8, u), la = a + u * 2 + s * 1.2; if (draw > u) t.spike(lx, ly, lx + Math.cos(la) * 9, ly + Math.sin(la) * 9 * GY, 6, (_u, sd) => (sd < 0 ? SHINE : LIGHT), 0.4, 'over'); } }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU - turn * 2; t.fill(shape.ellipse(c + Math.cos(a) * R * 0.1 * draw, c + Math.sin(a) * R * 0.1 * draw * GY, R * 0.075, R * 0.075 * 0.8), bank(1, i % 2 ? LIGHT : BASE)); } t.fill(shape.ellipse(c, c, R * 0.06, R * 0.06 * 0.8), bank(1, CORE));
    }
    // 터지는 마지막 프레임: 잘게 부서진 잡티가 아니라 큰 판 조각으로 갈라진다(방사 균열 + 굵은 얼룩), 홀로 남은 점은 지운다
    if (fi === 9) { t.cut((x, y) => { const [d, a] = polar(x, y), sp = ((((a / TAU) * 11 + d * 1.3) % 1) + 1) % 1; return sp < 0.11 || Math.abs(d - 0.55) < 0.035 || noise2(x / 10, y / 7, 7) < 0.4; }); t.tidy(4); t.tidy(3); }
    // 몸 뒤쪽 절반을 한 단 어둡게. 토마토 단면 원판은 한 덩어리라 가로 이음매가 생기지 않게 띠에만
    t.dimBack(c, 1, school === 'splat' ? (x, y) => polar(x, y)[0] > 0.66 : undefined);
    t.outline(hot ? SHADE : DEEP);
    return hot ? t.halo(1, SHADE) : t;
  }), Math.floor(c), Math.floor(c), 1);
}

/* ───────────────────────── 전리품 빛 ───────────────────────── */

export const LOOT: Readonly<Record<Quality, { h: number; w: number; stars: number; ring: boolean }>> = {
  normal: { h: 12, w: 2, stars: 0, ring: false }, magic: { h: 26, w: 3, stars: 1, ring: false }, rare: { h: 40, w: 4, stars: 2, ring: true }, set: { h: 58, w: 5, stars: 4, ring: true }, unique: { h: 72, w: 6, stars: 5, ring: true }, runeword: { h: 84, w: 7, stars: 7, ring: true },
};
export function lootSheet(q: Quality): ToneSheet {
  const L = LOOT[q], W = 44, H = L.h + 20, cx = W / 2, gy = H - 9;
  return { frames: Array.from({ length: 8 }, (_, fi) => {
    const t = new Tones(W, H), p = fi / 8, pulse = 1 + 0.12 * Math.sin(p * TAU);
    t.each((x, y) => {
      const up = (gy - y) / L.h; if (up < 0 || up > 1) return 0;
      const hw = L.w * pulse * (1 - up * 0.75) + (up < 0.1 ? (0.1 - up) * 40 : 0), v = Math.abs(x - cx) / Math.max(0.6, hw);
      if (v > 1.9) return 0;
      const band = noise2(up * L.h / 6 + p * 8, 3, 5, 8);
      if (v > 1) return up < 0.75 ? SHADE | HALF : 0;
      const h = 1 - v * 0.75 - up * 0.6 + (band - 0.5) * 0.3, tone = h > 0.62 ? CORE : h > 0.42 ? SHINE : h > 0.22 ? LIGHT : h > 0 ? BASE : SHADE | HALF;
      // 위로 갈수록 가장자리가 반투명하게 엷어진다(체크 디더 없이)
      return up > 0.55 && v > 0.4 ? tone | HALF : tone;
    });
    if (L.ring) { const R = 9 + L.w; t.each((x, y) => { const r = len2(x - cx, (y - gy) / 0.45), a = Math.atan2(y - gy, x - cx); if (r > R || r < R - 1.8) return 0; return (((a / TAU) * 6 - p) % 1 + 1) % 1 < 0.6 ? LIGHT : SHADE; }); }
    t.hot(cx, gy, 5 + L.w * 0.6, 2.6 + L.w * 0.25, [0.4, 0.7, 1]);
    for (let i = 0; i < L.stars; i++) { const k = (p + i / L.stars) % 1, x = cx + Math.sin(i * 2.4 + k * 4) * (6 + L.w), y = gy - k * L.h * 0.9; t.glint(x, y, k < 0.15 || k > 0.8 ? 0 : i % 2 ? 1 : 2); }
    if (q === 'unique') for (const s of [-1, 1]) for (let j = 0; j < 14; j++) { const a = j * 0.45 + p * TAU; t.max(cx + s * Math.sin(a) * (4 + L.w), gy - j * 4, Math.cos(a) * s > 0 ? SHINE : SHADE); }
    if (q === 'runeword') for (let i = 0; i < 4; i++) { const k = (p + i / 4) % 1, x = cx + Math.cos(k * TAU + i) * 13, y = gy - 8 - i * 14 - k * 8; for (let j = 0; j < 5; j++) { t.set(x, y + j, SHINE); if (hash2(i, j, 6) > 0.5) t.set(x + (j % 2 ? 1 : -1), y + j, LIGHT); } }
    return t;
  }), ax: Math.floor(cx), ay: gy };
}

/* ───────────────────────── 예고 도형 ───────────────────────── */

/** 예고 안쪽을 채우는 16×16 빗금 타일 4프레임(흐른다). 캔버스 패턴용. */
export function hatchTile(pal: string): PixelBuf[] {
  return Array.from({ length: 4 }, (_, fi) => new Tones(16, 16).each((x, y) => { const k = (Math.floor(x) + Math.floor(y) + fi * 2) % 8; return k === 0 ? LIGHT | HALF : k === 1 ? BASE | HALF : SHADE | HALF; }).toBuf(vfxPal(pal), 0.4));
}
export type TelegraphShape = Pick<TelegraphState, 'shape' | 'angle' | 'arcDeg' | 'radius' | 'inner' | 'length' | 'width'>;
/** 예고 한 장. progress 0~1로 안쪽이 차오르고 끝에서 하얗게 깜빡인다. 길이는 스터드가 아니라 픽셀로 넣는다. 기준점은 (x,y). */
export function telegraphBuf(s: TelegraphShape, progress: number, pal: string, phase = 0): PlacedBuf {
  const reach = s.shape === 'line' ? s.length : s.radius, m = s.shape === 'line' ? s.width / 2 + 4 : 4, size = Math.ceil((reach + m) * 2), c = size / 2, t = new Tones(size, size), ca = Math.cos(s.angle), sa = Math.sin(s.angle), half = ((s.arcDeg || 360) * Math.PI) / 360, flash = progress > 0.88 && Math.floor(phase) % 2 === 0;
  t.each((px, py) => {
    const dx = px - c, dy = py - c, u = dx * ca + dy * sa, v = dy * ca - dx * sa, r = len2(dx, dy);
    let edge: number, fill: number;
    if (s.shape === 'line') { edge = Math.min(u, s.length - u, s.width / 2 - Math.abs(v)); fill = u / s.length; }
    else if (s.shape === 'ring') { edge = Math.min(s.radius - r, r - s.inner); fill = (r - s.inner) / Math.max(1, s.radius - s.inner); }
    else if (s.shape === 'arc') { const a = Math.abs(Math.atan2(v, u)); edge = Math.min(s.radius - r, (half - a) * r, r - 3); fill = r / s.radius; }
    else { edge = s.radius - r; fill = r / s.radius; }
    if (edge < 0) return 0;
    // 끊어진 테두리: 흐르는 점선 바깥, 실선 안쪽
    const along = s.shape === 'line' ? u + v : Math.atan2(dy, dx) * reach;
    if (edge < 1.1) return flash ? CORE : (((along + phase * 2) % 12) + 12) % 12 < 8.5 ? SHINE : SHADE;
    if (edge < 2.1) return LINE | HALF;
    if (Math.abs(fill - progress) * reach < 1) return flash ? CORE : LIGHT;
    const hatch = (((Math.floor(px) + Math.floor(py) + phase) % 8) + 8) % 8 < 1.6;
    if (fill < progress) return flash ? SHINE | HALF : hatch ? LIGHT | HALF : BASE | HALF;
    return hatch ? SHADE | HALF : DEEP | HALF;
  });
  const cut = cropSheet([t], Math.floor(c), Math.floor(c));
  return { buf: cut.frames[0].toBuf(vfxPal(pal), 0.4), ax: cut.ax, ay: cut.ay };
}
/** 예고의 기본 색: 적은 붉은 경고, 아군은 원소색. 적 번개는 바탕(DEEP)이 따뜻한 금 램프라 청색 아군 효과와 헷갈리지 않는다. */
const ENEMY_TELEGRAPH: Readonly<Partial<Record<Element, string>>> = { physical: 'splat', fire: 'lava', lightning: 'light' };
export const telegraphPal = (team: 'hero' | 'enemy', element: Element): string => (team === 'enemy' ? ENEMY_TELEGRAPH[element] ?? element : element);

/* ───────────────────────── 상태 이상 표시 ───────────────────────── */

/** 머리 위·몸에 겹치는 작은 반복 그림. 기준점은 몸 가운데(얼음·속박) 또는 머리 위. */
export function statusSheet(id: string): ToneSheet {
  const W = 32, H = 32, c = 16;
  return { frames: Array.from({ length: 8 }, (_, fi) => {
    const t = new Tones(W, H), p = fi / 8;
    if (id === 'stun') for (let i = 0; i < 3; i++) { const a = (i / 3 + p / 3) * TAU, x = c + Math.cos(a) * 9, y = 12 + Math.sin(a) * 3.4; t.fill(shape.star(x, y, Math.sin(a) > -0.2 ? 3.6 : 2.8, 1.5, 5), Math.sin(a) > -0.2 ? SHINE : LIGHT); }
    else if (id === 'freeze') { t.fill(shape.poly([[6, 28], [4, 14], [10, 5], [19, 3], [27, 10], [28, 24], [22, 30], [10, 30]]), (x, y) => (x + y < 22 ? LIGHT | HALF : BASE | HALF)); t.line(6, 14, 12, 6, CORE); t.line(12, 6, 19, 4, SHINE); t.line(8, 24, 8, 16, SHINE); t.line(20, 8, 24, 20, LIGHT); t.line(24, 20, 20, 28, LIGHT); t.glint(10 + fi, 10 + fi, fi < 4 ? 2 : 1); }
    else if (id === 'burn') for (let i = 0; i < 3; i++) { const q = (p + i / 3) % 1, x = c + (i - 1) * 7 + Math.sin(q * 7) * 1.5, y = 26 - q * 14; t.spike(x, y, x, y - 8 * (1 - q * 0.7), 5 * (1 - q * 0.6), (u) => (u < 0.3 ? SHINE : u < 0.6 ? LIGHT : BASE), 0.35, 'over'); }
    else if (id === 'chill') for (let i = 0; i < 4; i++) { const q = (p + i / 4) % 1, x = 6 + i * 6.5 + Math.sin(q * 6 + i) * 2, y = 6 + q * 20; t.glint(x, y, q < 0.8 ? 2 : 1); }
    else if (id === 'shock') { if (fi % 4 === 3) { const x = 10 + hash2(fi, 7, 3) * 12, y = 8 + hash2(7, fi, 4) * 6; t.line(x, y, x + 2, y + 2, SHINE); t.line(x + 2, y + 2, x + 1, y + 4, LIGHT); t.glint(x, y, 1); } else for (let i = 0; i < 2; i++) { let x = 8 + hash2(fi, i, 3) * 16, y = 5 + hash2(i, fi, 4) * 8; for (let j = 0; j < 4; j++) { const nx = x + (hash2(j, fi, i) - 0.5) * 9, ny = y + 4; t.line(x, y, nx, ny, j < 2 ? CORE : SHINE); x = nx; y = ny; } } }
    else if (id === 'poison') for (let i = 0; i < 4; i++) { const q = (p + i / 4) % 1, r = 1 + (1 - q) * 2; t.ball(7 + i * 6 + Math.sin(q * 5 + i) * 2, 26 - q * 18, r, r, 0.4); }
    else if (id === 'bleed') for (let i = 0; i < 4; i++) { const q = (p + i / 4) % 1, x = 7 + i * 6, y = 12 + q * q * 16; t.spike(x, y + 1, x, y - 4, 3.4, (u) => (u < 0.4 ? LIGHT : SHADE), 0.3, 'over'); t.set(x, y, SHINE); }
    else if (id === 'weak') { const y = 6 + Math.sin(p * TAU) * 1.2; t.fill(shape.poly([[10, y + 2], [16, y], [22, y + 2], [21, y + 9], [16, y + 14], [11, y + 9]]), (x) => (x < 16 ? LIGHT : BASE)); t.line(16, y + 1, 14, y + 6, LINE); t.line(14, y + 6, 18, y + 8, LINE); t.line(18, y + 8, 16, y + 13, LINE); }
    else if (id === 'mark') { const r = 8 + Math.sin(p * TAU) * 0.8; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + p * (TAU / 4); t.spike(c + Math.cos(a) * (r + 3), c + Math.sin(a) * (r + 3), c + Math.cos(a) * (r - 5), c + Math.sin(a) * (r - 5), 4, (u) => (u > 0.5 ? SHINE : LIGHT)); } t.fill(shape.ring(c, c, r - 1.4, r), BASE); t.set(c, c, CORE); }
    else if (id === 'root') { const b = new Tones(W, H), s = Math.sin(p * TAU) * 0.6; for (const [x0, x1, y] of [[3, 29, 27], [6, 27, 22], [4, 26, 18]] as const) b.fill(strokeShape([[x0, y], [x0 + 8, y - 7 + s], [x1 - 8, y + 6], [x1, y - 3]], 3.4, 2, 10), BASE); b.bevel(1.8); for (const [x, y] of [[9, 20], [18, 22], [23, 25], [13, 17]] as const) b.spike(x, y, x + 1, y - 5, 2.4, SHINE, 0, 'over'); t.stamp(b, 0, 0); }
    else { const s = fi % 2; t.fill(shape.round(13, 4, 6, 12, 3), (x) => (x < 16 ? SHINE : LIGHT)); t.fill(shape.ellipse(16, 20.5, 2.6, 2.4), LIGHT); for (const d of [-1, 1]) { t.line(16 + d * (8 + s), 8, 16 + d * (11 + s), 5, BASE); t.line(16 + d * (9 + s), 14, 16 + d * (12 + s), 14, BASE); } }
    return id === 'freeze' ? t : t.outline(LINE);
  }), ax: c, ay: c };
}

/* ───────────────────────── 등록 ───────────────────────── */

const SCHOOL_PAL: Readonly<Record<School, string>> = { blade: 'physical', splat: 'splat', fire: 'fire', frost: 'cold', storm: 'lightning', vine: 'vine' };
const STATUS_PAL: Readonly<Record<string, string>> = { bleed: 'splat', burn: 'fire', chill: 'cold', freeze: 'cold', shock: 'lightning', poison: 'poison', stun: 'light', weak: 'dark', mark: 'rose', root: 'vine', fear: 'dark' };
const once = (s: ToneSheet, pal: string, fps: number, loop = false): Sprite => sheetSprite(s, vfxPal(pal), { fps, loop });

export function registerAuras(reg: ArtRegistry): void {
  reg.prefix('vfx/shield/', (rest) => { const [pal, params] = rest.split('/'), p = parseParams(params, { r: 20 }); return sheetSprite(toneMemo(`shield/${p.r}/${p.half}`, () => shieldSheet(p.r, p.half)), vfxPal(pal), { fps: 8, loop: true, half: 0.35 }); }, { match: () => true, ids: () => ['physical', 'cold', 'light', 'vine', 'physical/b', 'splat/r28'] });
  reg.prefix('vfx/shieldBreak/', (rest) => { const [pal, params] = rest.split('/'), r = parseParams(params, { r: 20 }).r; return once(toneMemo(`shieldBreak/${r}`, () => shieldBreakSheet(r)), pal, 18); }, { match: () => true, ids: () => ['physical'] });
  reg.prefix('vfx/buff/', (rest) => { const [style, pal, params] = rest.split('/'), r = parseParams(params, { r: 17 }).r; return once(toneMemo(`buff/${style}/${r}`, () => buffRingSheet(style, r)), pal ?? 'light', 10, true); }, { match: () => true, ids: () => ['plain/light', 'rune/physical', 'flame/fire', 'snow/cold', 'spark/lightning', 'thorn/vine', 'drop/splat'] });
  reg.prefix('vfx/levelup', (rest) => once(toneMemo('levelup', levelUpSheet), rest.slice(1) || 'light', 14), { match: (r) => r === '' || r.startsWith('/'), ids: () => ['/light', '/physical'] });
  reg.prefix('vfx/card/', (rest) => once(toneMemo('card', cardSheet), rest, 16), { match: () => true, ids: () => ['light', 'splat', 'cold'] });
  reg.prefix('vfx/heal/', (rest) => once(toneMemo('heal', healSheet), rest, 14), { match: () => true, ids: () => ['heal'] });
  reg.prefix('vfx/ult/', (rest) => { const [school, pal, params] = rest.split('/'), r = parseParams(params, { r: 60 }).r, s = (school in SCHOOL_PAL ? school : 'blade') as School; return sheetSprite(toneMemo(`ult/${s}/${r}`, () => ultimateSheet(s, r)), [vfxPal(!pal || pal === '-' ? SCHOOL_PAL[s] : pal), vfxPal(s === 'vine' ? 'rose' : 'seed'), vfxPal('gold')], { fps: 12, loop: false }); }, { match: () => true, ids: () => Object.keys(SCHOOL_PAL).map((s) => `${s}/-`) });
  reg.prefix('vfx/loot/', (rest) => once(toneMemo(`loot/${rest}`, () => lootSheet((rest in LOOT ? rest : 'normal') as Quality)), rest, 10, true), { match: () => true, ids: () => Object.keys(LOOT) });
  reg.prefix('vfx/hatch/', (rest) => hatchTile(rest), { match: () => true, ids: () => ['splat', 'lava', 'cold', 'physical', 'light', 'poison'] });
  reg.prefix('vfx/status/', (rest) => { const [id, pal] = rest.split('/'); return sheetSprite(toneMemo(`status/${id}`, () => statusSheet(id)), vfxPal(pal ?? STATUS_PAL[id] ?? 'physical'), { fps: 10, loop: true, half: 0.55 }); }, { match: () => true, ids: () => Object.keys(STATUS_PAL) });
  const T = (s: Partial<TelegraphShape>): TelegraphShape => ({ shape: 'circle', angle: 0, arcDeg: 90, radius: 34, inner: 18, length: 80, width: 22, ...s });
  for (const [n, s] of Object.entries({ circle: T({}), arc: T({ shape: 'arc', angle: 0.4 }), line: T({ shape: 'line', angle: 0.3 }), ring: T({ shape: 'ring' }) })) reg.add(`vfx/sample/telegraph-${n}`, () => [0.2, 0.6, 0.95].map((k) => telegraphBuf(s, k, n === 'line' ? 'lava' : 'splat').buf));
}
