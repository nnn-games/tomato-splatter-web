// 바닥 장식 덮개(전장마다 6종)와 바깥(공허) 배경 타일.

import type { PixelBuf } from '@/core/contracts';
import { alpha, ball, blendPx, createBuf, dot, ellipse, fbm, form, hash2, line, M, mix, noteRamp, outline, paint, poly, polyline, RAMPS, rect, setPx, shade, shape, solid, strokeShape, T, type Pt, type Ramp, type Shape } from '../core';
import { bone, bottle, gear, gem, inlay, rock, skull } from '../props/parts';
import { kitOf, type ArenaKit } from './kit';
import { coralSandTones, dune, duneTones, forestMossTones, mossMass, type Lobe, type Pen } from './mounds';

const TAU = Math.PI * 2;
type Deco = (b: PixelBuf, k: ArenaKit, s: number) => void;

/* ───────────── 공용 장식 ───────────── */

/** 뻗어 나간 금 */
const cracks = (c?: (k: ArenaKit) => number): Deco => (b, k, s) => {
  const dark = c ? c(k) : k.tone[1], lite = k.tone[6]; // 금은 바닥에서 두세 단 아래(검은 금은 구멍처럼 읽힌다), 아래 턱 빛은 불투명
  const walk = (x: number, y: number, a: number, n: number, w: number): void => {
    let px = x, py = y, ang = a;
    for (let i = 0; i < n; i++) {
      if (i % 4 === 0) ang += (hash2(i, Math.round(x * 3 + y), s) - 0.5) * 1.5;
      px += Math.cos(ang); py += Math.sin(ang);
      const X = Math.round(px), Y = Math.round(py);
      if (!solid(b, X, Y + 1)) setPx(b, X, Y + 1, lite);
      setPx(b, X, Y, dark);
      if (w > 1 && i < n * 0.4) setPx(b, X + 1, Y, dark);
      if (i > 5 && hash2(i, Math.round(y), s + 2) < 0.12) walk(px, py, ang + (hash2(i, 3, s) < 0.5 ? 1 : -1), Math.round(n * 0.4), 1);
    }
  };
  const n = 3 + (s % 3);
  for (let i = 0; i < n; i++) walk(b.w / 2, b.h / 2, (i / n) * TAU + s, 10 + hash2(i, 1, s) * 10, 2);
};
/**
 * 테두리가 뜯긴 얼룩(물·약물·먼지). 불투명 두 단: 가장자리 단과 안쪽 단. 색은 바닥 바탕(tone 4)에 얼룩색을 a만큼 섞어 미리 정한다
 * (반투명으로 겹치면 색이 수십 개로 번지고 흐린 스티커가 된다).
 */
const blotch = (col: (k: ArenaKit) => readonly [number, number, number], a = 0.5, flat = 0.7): Deco => (b, k, s) => {
  const [c0, c1, c2] = col(k), cx = b.w / 2, cy = b.h / 2, under = k.tone[4];
  const outer = mix(under, mix(c0, c1, 0.5), Math.min(1, a * 0.8)), inner = mix(under, mix(c1, c2, 0.5), Math.min(1, a * 1.05));
  const d = (x: number, y: number): number => Math.hypot((x - cx) / (cx - 1), (y - cy) / ((cy - 1) * (flat / 0.7))) + (fbm(x / 6, y / 6, s, 2) - 0.5) * 0.75;
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) { const v = d(x, y); if (v < 0.86) setPx(b, x, y, v < 0.55 ? inner : outer); }
  // 한 줄짜리 가닥과 외톨이 점은 지운다
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) if (solid(b, x, y) && ((!solid(b, x - 1, y) && !solid(b, x + 1, y)) || (!solid(b, x, y - 1) && !solid(b, x, y + 1)))) setPx(b, x, y, 0);
};
/**
 * 고인 웅덩이(납골성 진액 등): 불투명. 바깥 1px 짙은 테, 위쪽 안벽 그늘 띠, 바탕, 아래·오른쪽 물가에 빛 테, 왼쪽 위에 반사 두 줄과 거품.
 * 얼룩처럼 바닥색에 섞지 않아서 안개가 아니라 고인 액체로 읽힌다.
 */
const pool = (col: (k: ArenaKit) => Ramp): Deco => (b, k, s) => {
  const r = col(k), cx = b.w / 2, cy = b.h / 2 + 1;
  noteRamp(b, r);
  const on = (x: number, y: number): boolean => Math.hypot((x + 0.5 - cx) / (cx - 6), (y + 0.5 - cy) / (cy - 9)) + (fbm(x / 7, y / 7, s, 2) - 0.5) * 0.55 < 0.86;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (!on(x, y)) { if (on(x, y - 1) || on(x - 1, y - 1)) setPx(b, x, y, mix(k.tone[2], r[T.DEEP], 0.3)); continue; }
    const edge = !on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1);
    setPx(b, x, y, edge ? mix(k.tone[1], r[T.DEEP], 0.5) : !on(x, y - 2) || !on(x, y - 3) ? r[T.DEEP] : !on(x, y + 2) || !on(x + 2, y) ? r[T.LIGHT] : r[T.SHADE]);
  }
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) if (solid(b, x, y) && !solid(b, x - 1, y) && !solid(b, x + 1, y)) setPx(b, x, y, 0);
  // 반사: 왼쪽 위 짧은 두 줄, 거품 둘
  const hx = Math.round(cx - (cx - 6) * 0.45), hy = Math.round(cy - (cy - 9) * 0.25);
  for (const [dx, dy, n] of [[0, 0, 5], [2, 2, 3]] as const) for (let q = 0; q < n; q++) if (on(hx + dx + q, hy + dy) && on(hx + dx + q, hy + dy - 2)) setPx(b, hx + dx + q, hy + dy, q === 0 ? r[T.LIGHT] : r[T.SHINE]);
  for (let i = 0; i < 2; i++) { const x = Math.round(cx + (hash2(i, 4, s) - 0.2) * (cx - 10)), y = Math.round(cy + (hash2(i, 5, s) - 0.3) * (cy - 12)); if (on(x - 2, y) && on(x + 3, y) && on(x, y - 3) && on(x, y + 3)) { setPx(b, x, y, r[T.SHINE]); setPx(b, x + 1, y, r[T.LIGHT]); setPx(b, x, y + 1, r[T.BASE]); setPx(b, x + 1, y + 1, r[T.DEEP]); } }
};
/** 바닥에 내려앉은 구름 뭉치: 불투명 세 단(위 크림·바탕 서리·아래 푸른 그늘)에 돌 위 그림자 한 단. 반투명 안개가 아니다 */
const cloudPuff: Deco = (b, k, s) => {
  noteRamp(b, RAMPS.clothWhite);
  const n = 3 + (s % 2), cx = b.w / 2, base = b.h / 2 + 7;
  const puffs = Array.from({ length: n }, (_, i) => [cx + (i - (n - 1) / 2) * 9 + (hash2(i, 1, s) - 0.5) * 3, base - 4 - Math.sin(((i + 0.5) / n) * Math.PI) * 5, 5 + hash2(i, 2, s) * 3] as const);
  const on = (x: number, y: number): boolean => y <= base && puffs.some(([px, py, r]) => Math.hypot(x + 0.5 - px, (y + 0.5 - py) * 1.15) < r);
  const top = M('cream'), mid = M('frost'), low = mix(M('frost'), M('blue4'), 0.5), rim = mix(M('blue4'), M('steel3'), 0.4);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (!on(x, y)) { if (on(x - 1, y - 1) || on(x - 2, y - 1)) setPx(b, x, y, mix(k.tone[2], M('blue2'), 0.2)); continue; }
    setPx(b, x, y, !on(x, y + 1) ? rim : !on(x, y - 1) || !on(x, y - 2) ? top : !on(x, y + 2) || !on(x + 1, y) ? low : mid);
  }
  // 덩이 사이 골
  for (let i = 0; i < n - 1; i++) { const x = Math.round((puffs[i][0] + puffs[i + 1][0]) / 2), y0 = Math.round(Math.max(puffs[i][1], puffs[i + 1][1])); for (let y = y0; y < base - 1; y++) if (on(x, y) && on(x, y - 1) && on(x + 1, y)) setPx(b, x, y, low); }
};
/** 장식 버퍼에 그리는 펜: 바닥 밖 그림자는 바닥 바탕보다 두 단 짙은 불투명 한 단 */
const decoPen = (b: PixelBuf, k: ArenaKit): Pen => ({ put: (x, y, c) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h) setPx(b, x, y, c); }, under: (x, y) => { if (x >= 0 && y >= 0 && x < b.w && y < b.h && !solid(b, x, y)) setPx(b, x, y, k.tone[2]); } });
/** 이끼 방석: 바닥 이끼(mounds.mossMass)와 같은 규칙. 둥근 방석 예닐곱이 두 줄로 겹쳐 세 단 명암과 잎끝을 갖는다 */
const mossPad: Deco = (b, k, s) => {
  const lobes: Lobe[] = [], n = 5 + (s % 3);
  for (let i = 0; i < n; i++) lobes.push({ x: 24 + (i - (n - 1) / 2) * 5 + (hash2(i, 1, s) - 0.5) * 2, y: 22 + (hash2(i, 2, s) - 0.5) * 4 - Math.sin(((i + 0.5) / n) * Math.PI) * 3, r: 3.6 + hash2(i, 3, s) * 1.6 });
  for (let i = 0; i < n - 2; i++) lobes.push({ x: 26 + (i - (n - 3) / 2) * 5 + (hash2(i, 4, s) - 0.5) * 2, y: 27 + hash2(i, 5, s) * 2, r: 3.2 + hash2(i, 6, s) * 1.4 });
  noteRamp(b, RAMPS.leaf);
  mossMass(lobes, forestMossTones(k), s, decoPen(b, k), (x, y) => (x < 1 || y < 1 || x >= b.w - 1 || y >= b.h - 1 ? -1 : y * b.w + x), b.w * b.h);
};
/** 모래 더미: 바닥 모래 더미(mounds.dune)와 같은 규칙의 작은 더미 */
const sandPile: Deco = (b, k, s) => dune(24, 21, 15 + (s % 5), 6.5 + (s % 3) * 0.6, s, duneTones(k), decoPen(b, k));
/** 흩어진 작은 물건 */
const scatter = (n: number, item: (b: PixelBuf, x: number, y: number, i: number, k: ArenaKit, s: number) => void, edge = true): Deco => (b, k, s) => {
  const list = Array.from({ length: n }, (_, i) => [b.w / 2 + (hash2(i, 1, s) + hash2(i, 11, s) - 1) * (n < 3 ? 6 : b.w / 2 - 6), b.h / 2 + 2 + (hash2(i, 2, s) + hash2(i, 12, s) - 1) * (b.h / 2 - 6)] as const).sort((p, q) => p[1] - q[1]);
  list.forEach(([x, y], i) => item(b, Math.round(x), Math.round(y), i, k, s + i));
  if (edge) outline(b, {});
};
const pebble = (r: (k: ArenaKit) => Ramp, big = 6): Deco => scatter(8, (b, x, y, i, k, s) => { const z = i % 3 === 0 ? big + 2 : 2.5 + hash2(i, 5, s) * (big * 0.5); rock(b, x, y, z, z * 0.75, r(k), s + i * 5); if (z > 6) rock(b, x + z * 0.7, y + 1, z * 0.5, z * 0.4, r(k), s + i); });
/** 깨진 판석: 들린 조각 */
const brokenSlab: Deco = (b, k, s) => {
  const f = k.tone, cx = b.w / 2, cy = b.h / 2;
  const hole: Pt[] = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU, r = 0.75 + 0.25 * hash2(i, 4, s); return [cx + Math.cos(a) * 17 * r, cy + Math.sin(a) * 12 * r] as Pt; });
  const h = shape.poly(hole);
  // 얕게 꺼진 자리: 바닥에서 두 단만 내리고 먼 쪽 벽 그늘 한 단. 검게 뚫린 구멍으로 읽히지 않게 한다
  paint(b, h, f[2]); paint(b, shape.and(h, shape.not(shape.move(h, 0, 2))), f[1]);
  paint(b, shape.sub(shape.move(h, 1, 1), h), f[6]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + s, x = cx + Math.cos(a) * (9 + hash2(i, 1, s) * 5), y = cy + Math.sin(a) * (6 + hash2(i, 2, s) * 4), w = 8 + hash2(i, 3, s) * 5, t = (hash2(i, 6, s) - 0.5) * 5;
    const p: Pt[] = [[x - w / 2, y - 2 + t * 0.4], [x - w * 0.1, y - 4 - t * 0.3], [x + w / 2, y - 2], [x + w * 0.38, y + 3 + t * 0.3], [x - w * 0.3, y + 2.6]];
    paint(b, shape.move(shape.poly(p), 1, 2), f[1]);
    inlay(b, shape.poly(p), [f[0], f[1], f[2], f[4], f[6], f[8]], 3);
  }
};
/** 휘갈긴 원형 문양 */
const sigil = (col: (k: ArenaKit) => number): Deco => (b, k, s) => {
  // 3/4 시점으로 눌린 원. 선은 2px(1배에서도 보인다), 둘레에 옅은 빛 번짐, 꼭짓점마다 밝은 점. 닳은 자리는 2×2로 빠진다
  const c = col(k), cx = b.w / 2, cy = b.h / 2, r = Math.min(cx, cy * 1.25) - 3, sy = 0.78;
  const lines = createBuf(b.w, b.h);
  paint(lines, shape.ring(cx, cy, r - 2, r, sy), c); paint(lines, shape.ring(cx, cy, r - 6.5, r - 5, sy), c);
  const n = 3 + (s % 4), step = n > 4 ? 2 : 1, R = r - 5.5;
  const pt = (a: number): Pt => [cx + Math.cos(a) * R, cy + Math.sin(a) * R * sy];
  for (let i = 0; i < n; i++) { const a = -1.57 + (i * TAU) / n, e = -1.57 + (((i + step) % n) * TAU) / n; const [x0, y0] = pt(a), [x1, y1] = pt(e); line(lines, x0, y0, x1, y1, c, { w: 2 }); }
  for (let y = 0; y < b.h; y += 2) for (let x = 0; x < b.w; x += 2) if (hash2(x >> 1, y >> 1, s) < 0.07) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) setPx(lines, x + i, y + j, 0);
  // 번짐: 선 둘레 1px 옅게. 선은 위·왼쪽이 열린 쪽만 밝은 단
  // 번짐도 불투명: 바닥 바탕에 선 색을 조금 섞은 한 단
  const glowC = mix(k.tone[4], mix(c, k.glow, 0.4), 0.3), core = mix(c, M('cream'), 0.35);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (solid(lines, x, y)) { setPx(b, x, y, solid(lines, x, y - 1) && solid(lines, x - 1, y) ? c : core); continue; }
    if (solid(lines, x - 1, y) || solid(lines, x + 1, y) || solid(lines, x, y - 1) || solid(lines, x, y + 1)) setPx(b, x, y, glowC);
  }
  for (let i = 0; i < n; i++) { const a = -1.57 + (i * TAU) / n, x = cx + Math.cos(a) * (r - 1), y = cy + Math.sin(a) * (r - 1) * sy; rect(b, Math.round(x) - 1, Math.round(y) - 1, 2, 2, mix(c, M('cream'), 0.6)); }
};
/** 마른 과즙 자국 */
const juice: Deco = (b, k, s) => {
  const cx = b.w / 2, cy = b.h / 2;
  // 불투명 두 단: 바깥은 바닥에 과즙을 반쯤 섞은 색, 안쪽 고인 자리는 더 짙다
  paint(b, shape.splat(cx, cy, cx - 2, cy - 4, s, 0.7), mix(k.tone[4], M('red1'), 0.45)); paint(b, shape.splat(cx, cy, cx * 0.6, cy * 0.5, s + 4, 0.5), mix(k.tone[2], M('wine'), 0.5));
  for (let i = 0; i < 4; i++) { const x = cx + (hash2(i, 1, s) - 0.5) * cx, y = cy + (hash2(i, 2, s) - 0.5) * cy; dot(b, x, y, M('brown5')); dot(b, x, y + 1, M('brown3')); }
};
const leafBit = (b: PixelBuf, x: number, y: number, r: Ramp, flip: boolean): void => { const d = flip ? -1 : 1; for (const [i, j, t] of [[0, 0, 3], [1, 0, 4], [1, -1, 4], [2, -1, 3], [2, 0, 2], [0, 1, 2], [3, -2, 2]] as const) setPx(b, x + i * d, y + j, r[t]); };
const grass = (r: (k: ArenaKit) => Ramp): Deco => (b, k, s) => {
  const g = r(k);
  noteRamp(b, g);
  for (let i = 0; i < 22; i++) { const x = 5 + hash2(i, 1, s) * (b.w - 10), y = b.h * 0.35 + hash2(i, 2, s) * (b.h * 0.6 - 2), h = 3 + hash2(i, 3, s) * 6, l = (hash2(i, 4, s) - 0.5) * 6; polyline(b, [[x, y], [x + l * 0.3, y - h * 0.6], [x + l, y - h]], g[2 + (i % 3)]); dot(b, x + l, y - h, g[4]); dot(b, x, y, g[1]); }
};
/** 바닥에 늘어진 사슬: 정면 고리(2px 테, 가운데 구멍)와 옆으로 선 고리(막대)를 번갈아 놓는다. 세 단 명암 */
const chainItem = (b: PixelBuf, x: number, y: number, seed = 0): void => {
  const r = RAMPS.iron;
  noteRamp(b, r);
  const n = 7, sag = 3 + hash2(seed, 2, 5) * 3;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), X = x - 18 + i * 6, Y = y - 4 + Math.sin(u * Math.PI) * sag + (u - 0.5) * (hash2(seed, 3, 5) - 0.5) * 8;
    if (i % 2 === 0) { const ring = shape.sub(shape.ellipse(X, Y, 4, 3), shape.ellipse(X, Y, 1.7, 1)); shade(b, ring, r, form.sphere(X - 0.5, Y - 0.8, 4, 3), { gloss: 0.6, tidy: false }); }
    else shade(b, shape.capsule(X - 3.2, Y, X + 3.2, Y, 1.4), r, form.tube(X - 3.2, Y, X + 3.2, Y, 1.4), { gloss: 0.6, tidy: false });
  }
};

/* ───────────── 전장별 여섯 ───────────── */

/**
 * 그을음: 불투명 두 단(가장자리는 바닥보다 한 단, 안쪽은 두 단 어둡다)에 재 얼룩과 식지 않은 불씨 셋.
 * 검정에 가까운 덩어리는 바닥 구멍처럼 읽히므로 바닥 램프 안에서 어둡게만 한다.
 */
const scorch: Deco = (b, k, s) => {
  const cx = b.w / 2, cy = b.h / 2, soot = mix(k.tone[1], M('ink'), 0.2), outer = mix(k.tone[4], soot, 0.4), inner = mix(k.tone[3], soot, 0.5), ash = mix(k.tone[5], M('stone3'), 0.3);
  const d = (x: number, y: number): number => Math.hypot((x - cx) / (cx - 2), (y - cy) / (cy - 3)) + (fbm(x / 6, y / 6, s, 2) - 0.5) * 0.7;
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) {
    const v = d(x, y);
    if (v >= 0.84) continue;
    setPx(b, x, y, v < 0.5 ? inner : outer);
  }
  for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) if (solid(b, x, y) && ((!solid(b, x - 1, y) && !solid(b, x + 1, y)) || (!solid(b, x, y - 1) && !solid(b, x, y + 1)))) setPx(b, x, y, 0);
  // 재: 2px 덩어리 몇 개(바닥 위에 얹힌 것이라 구멍으로 읽히지 않는다)
  for (let i = 0; i < 4; i++) { const x = Math.round(cx + (hash2(i, 5, s) - 0.5) * cx * 0.8), y = Math.round(cy + (hash2(i, 6, s) - 0.5) * cy * 0.7); if (d(x, y) < 0.6) { setPx(b, x, y, ash); setPx(b, x + 1, y, ash); setPx(b, x, y + 1, outer); } }
  const e = k.set === 'forge' || k.set === 'alchemy' ? k.acc[0] : RAMPS.fire;
  for (let i = 0; i < 3; i++) { const x = Math.round(cx + (hash2(i, 1, s) - 0.5) * cx * 0.9), y = Math.round(cy + (hash2(i, 2, s) - 0.5) * cy * 0.8); setPx(b, x, y, e[5]); setPx(b, x + 1, y, e[3]); setPx(b, x, y + 1, e[2]); if (i === 0) setPx(b, x - 1, y, e[4]); }
};
/** 눈 더미: 둥근 무더기 2~3개. 1px 어두운 외곽선, 위쪽은 SHINE, 아래는 푸른 그늘 */
const snowPile: Deco = (b, _k, s) => {
  const snow: Ramp = [M('navy'), M('teal1'), M('teal3'), M('teal4'), M('frost'), M('frost')];
  const list: [number, number, number, number][] = [[18, 26, 10, 7], [31, 27, 9, 6], [24, 21, 8, 6]];
  for (const [x, y, rx, ry] of list) ball(b, x + (hash2(x, 1, s) - 0.5) * 4, y, rx, ry, snow, { gloss: 0.2, bounce: 0.3 });
  for (const [x, y, rx] of list) for (let i = -2; i <= 2; i++) setPx(b, Math.round(x - rx * 0.3 + i), Math.round(y - 4 - Math.abs(i) * 0.5), M('frost'));
  outline(b);
};
/**
 * 숲 바닥 돌무더기: 회색 돌 두셋(왼쪽 위 빛·오른쪽 아래 그늘·바닥 그림자), 그 사이를 지나는 뿌리 한 가닥, 낙엽 서넛과 풀잎 한두 포기.
 * 진갈색 둥근 덩어리를 쌓으면 배설물로 읽혀서 돌·뿌리·잎처럼 모양이 다른 것을 섞는다.
 */
const stoneRoot: Deco = (b, _k, s) => {
  const st = RAMPS.stone, wood = RAMPS.wood, h = (i: number, j: number): number => hash2(i, j, s), fl = s % 2 ? 1 : -1, X = (x: number): number => (fl > 0 ? x : b.w - 1 - x);
  noteRamp(b, st, wood, RAMPS.leaf, RAMPS.clothOrange, RAMPS.moss);
  // 뿌리: 한쪽 아래에서 반대쪽 위로 굽이치며 가늘어지고, 가운데에서 잔뿌리 하나가 갈라진다(곧은 막대·판자로 읽히지 않게)
  const w = (i: number): number => (h(i, 3) - 0.5) * 3;
  const main: Pt[] = [[X(3), 33 + w(1)], [X(11), 28 + w(2)], [X(19), 29 + w(3)], [X(26), 23 + w(4)], [X(34), 21 + w(5)], [X(44), 13 + w(6)]];
  const fork: Pt[] = [main[2], [X(27), 30 + w(7)], [X(35), 31], [X(41), 29]];
  for (const [p, r0, r1] of [[main, 3.2, 0.8], [fork, 1.8, 0.6]] as const) {
    paint(b, strokeShape(p as Pt[], r0, r1), wood[2]);
    paint(b, strokeShape((p as Pt[]).map(([x, y]) => [x, y - 0.9] as Pt), r0 * 0.45, r1 * 0.5), wood[4]);
  }
  // 돌: 큰 돌은 뿌리 위쪽, 작은 돌은 아래쪽 갈래 곁에(뿌리에 올려놓은 모양이 되지 않게)
  rock(b, X(13) + (h(4, 1) - 0.5) * 3, 24, 12, 9, st, s);
  rock(b, X(29) + (h(6, 1) - 0.5) * 3, 37, 8, 6, st, s + 3);
  outline(b);
  // 큰 돌 윗면에 이끼 한 줌
  for (let i = -2; i <= 2; i++) { setPx(b, Math.round(X(13) + i), 16 + Math.abs(i) / 2, RAMPS.moss[i === 0 ? 5 : 4]); if (Math.abs(i) < 2) setPx(b, Math.round(X(13) + i), 17 + Math.abs(i) / 2, RAMPS.moss[3]); }
  // 낙엽 셋: 주황·올리브 잎이 뿌리 둘레에 흩어진다
  for (let i = 0; i < 3; i++) leafBit(b, Math.round(X(8 + i * 13 + h(i, 9) * 4)), Math.round(20 + h(i, 10) * 16), i % 2 ? RAMPS.moss : RAMPS.clothOrange, (i % 2 > 0) !== fl < 0);
  // 풀잎 두 포기: 돌 틈에서 솟는다
  const g = RAMPS.leaf;
  for (const [x, y] of [[X(20), 25], [X(24), 36]] as const) { polyline(b, [[x, y], [x - 1, y - 3], [x - 2, y - 5]], g[3]); polyline(b, [[x + 1, y], [x + 2, y - 4]], g[4]); }
};
/**
 * 성당 바닥 상감: 마름모 테 안의 네잎 무늬. 바랜 놋쇠 선을 돌에 판 홈(위 그늘·아래 빛)으로만 그리고 빛나지 않는다.
 * 공격 예고(붉은 원·빗금)와 색도 모양도 겹치지 않게 둥근 고리를 쓰지 않는다.
 */
const quatrefoil: Deco = (b, k, s) => {
  const cx = b.w / 2, cy = b.h / 2, sy = 0.78, R = 17 - (s % 3);
  const dia = (r: number): Shape => shape.poly([[cx, cy - r * sy], [cx + r, cy], [cx, cy + r * sy], [cx - r, cy]]);
  // 바랜 놋쇠: 금 램프를 돌빛 쪽으로 눅여 주황·붉은 기를 뺀다
  const brass: Ramp = [k.tone[0], mix(M('gold2'), k.tone[1], 0.6), mix(M('gold2'), k.tone[4], 0.5), mix(M('gold3'), k.tone[6], 0.45), mix(M('gold4'), k.tone[8], 0.4), mix(M('gold4'), M('cream'), 0.4)];
  // 받침 판: 바닥보다 한 단 밝은 마름모 석판, 테두리 홈
  inlay(b, dia(R + 2), [k.tone[0], k.tone[1], k.tone[3], k.tone[5], k.tone[6], k.tone[7]], 3, k.tone[1]);
  const lines = shape.union(shape.sub(dia(R), dia(R - 1.6)), ...[[0, -1], [1, 0], [0, 1], [-1, 0]].map(([i, j]) => shape.ring(cx + i * 5, cy + j * 5 * sy, 3.4, 5, sy)), shape.sub(dia(3), dia(1.4)));
  inlay(b, lines, brass, 3);
  // 닳은 자리: 2×2로 빠진 놋쇠(돌색이 드러난다)
  for (let y = 0; y < b.h; y += 2) for (let x = 0; x < b.w; x += 2) if (hash2(x >> 1, y >> 1, s) < 0.06 && lines(x + 0.5, y + 0.5)) rect(b, x, y, 2, 2, k.tone[4]);
};
/** 성당 촛농 웅덩이: 흘러내린 흰 촛농과 쓰러진 초 토막. 바닥보다 밝은 상아색 두 단, 아래 1px 그늘 */
const waxPool: Deco = (b, k, s) => {
  const cx = b.w / 2, cy = b.h / 2 + 2, body = shape.splat(cx, cy, 10, 5, s, 0.45), core = shape.splat(cx - 1, cy - 1, 6, 3, s + 3, 0.3);
  paint(b, shape.move(body, 0, 1), k.tone[1]);
  paint(b, body, M('bone2')); paint(b, core, M('bone3'));
  paint(b, shape.and(body, shape.not(shape.move(body, 0, -1))), M('bone1'));
  dot(b, cx - 4, cy - 2, M('cream')); dot(b, cx - 3, cy - 2, M('cream'));
  const x = cx + 2 + (s % 3), y = cy - 3;
  rect(b, x, y - 2, 7, 3, M('bone3')); rect(b, x, y - 2, 7, 1, M('cream')); rect(b, x, y + 1, 7, 1, M('bone1')); rect(b, x + 7, y - 2, 1, 3, M('bone2')); dot(b, x + 7, y - 1, M('umber'));
};

const DECOS: Readonly<Record<string, readonly Deco[]>> = {
  forge: [scorch, cracks((k) => k.acc[0][T.SHADE]), scatter(9, (b, x, y, i, k) => { rock(b, x, y, 4 + (i % 3), 3 + (i % 2), RAMPS.obsidian, i); if (i % 3 === 0) dot(b, x, y - 1, k.acc[0][4]); }), (b, k, s) => { chainItem(b, 24, 20, s); outline(b); }, brokenSlab, juice],
  ice: [cracks((k) => k.tone[8]), snowPile, scatter(7, (b, x, y, i, k) => gem(b, x, y, 3, 5 + (i % 3) * 2, (i % 3) - 1, k.acc[1])), sigil((k) => k.acc[0][3]), pebble(() => RAMPS.ice, 6), pool(() => [M('teal1'), M('teal2'), mix(M('teal3'), M('teal4'), 0.4), M('teal4'), M('frost'), M('cream')]) /* 얼어붙은 웅덩이: 테가 분명한 불투명 얼음 빛(흐린 서리 얼룩 대신). 물구덩이처럼 짙지 않게 한 단 밝다 */],
  desert: [sandPile, scatter(8, (b, x, y, i) => { ellipse(b, x, y, 2, 1.6, RAMPS.copper[3]); dot(b, x - 1, y - 1, RAMPS.copper[4]); if (i % 3 === 0) rock(b, x + 4, y, 4, 3, RAMPS.copper, i); }), pebble((k) => k.wall, 7), scatter(1, (b) => { skull(b, 12, 14, true); bone(b, 26, 24, 36, 20); bone(b, 28, 29, 36, 30); }), cracks(), sigil((k) => k.acc[1][2])],
  crystal: [scatter(6, (b, x, y, i, k) => gem(b, x, y, 3.4, 6 + (i % 3) * 2, (i % 3) - 1, k.acc[0])), cracks((k) => k.acc[0][3]), pebble((k) => k.wall, 6), sigil((k) => k.acc[0][4]), blotch((k) => [k.acc[0][2], k.acc[0][2], k.acc[0][3]], 0.28), scatter(5, (b, x, y) => { rect(b, x, y - 3, 3, 3, M('bone3')); rect(b, x + 2, y - 3, 1, 3, M('bone1')); ellipse(b, x + 1.5, y + 0.5, 4, 1.5, M('bone2')); dot(b, x + 1, y - 4, M('umber')); })],
  forest: [grass(() => RAMPS.leaf), scatter(8, (b, x, y, i) => leafBit(b, x, y, i % 3 ? RAMPS.clothOrange : RAMPS.leaf, i % 2 > 0)), scatter(6, (b, x, y, i) => { const r = i % 2 ? RAMPS.clothRed : RAMPS.sand; rect(b, x, y - 2, 2, 3, M('bone3')); ellipse(b, x + 1, y - 3, 3, 2, r[3]); rect(b, x - 1, y - 5, 2, 1, r[4]); dot(b, x + 1, y - 3, M('cream')); }), mossPad, stoneRoot, (b) => { noteRamp(b, RAMPS.earth); for (const p of [[[4, 26], [16, 20], [26, 28], [44, 18]], [[12, 34], [20, 26], [34, 34]]] as const) paint(b, strokeShape(p as never, 4, 1.5), RAMPS.earth[3]); paint(b, strokeShape([[4, 25], [16, 19], [26, 27], [44, 17]], 1.4, 0.8), RAMPS.earth[5]); outline(b); }],
  brass: [scatter(4, (b, x, y, i, k) => gear(b, x, y, 4 + (i % 3), 8, i, i % 2 ? k.acc[0] : k.acc[1], { sy: 0.8, depth: 1 })), blotch((k) => [k.tone[0], k.tone[0], k.wall[0]], 0.55), scatter(9, (b, x, y, i, k) => { const r = i % 2 ? RAMPS.iron : k.acc[1]; rect(b, x, y, 3, 2, r[3]); rect(b, x, y, 3, 1, r[5]); rect(b, x + 1, y + 2, 1, 2, r[2]); }), sigil((k) => k.acc[1][3]), cracks(), scatter(1, (b, _x, _y, _i, k) => { paint(b, strokeShape([[8, 30], [18, 12], [30, 36], [42, 16]], 2.6, 2.6), k.acc[0][2]); paint(b, strokeShape([[8, 29], [18, 11], [30, 35], [42, 15]], 1, 1), k.acc[0][4]); })],
  // 붉은달 성당: 붉은색은 창으로 든 빛줄기(바닥 무늬)와 적·공격 예고에만 쓴다. 꽃잎은 시든 연보라·상아, 깨진 유리는 보라·남빛, 과즙 웅덩이 대신 촛농, 붉은 마법진 대신 놋쇠 상감
  gothic: [scatter(10, (b, x, y, i) => { const r = i % 3 ? RAMPS.clothPurple : RAMPS.clothWhite; for (const [p, q, t] of [[0, 0, 3], [1, 0, 3], [0, -1, 4], [2, 0, 2], [1, 1, 2]] as const) setPx(b, x + p, y + q, r[t]); }, false), cracks(), scatter(5, (b, x, y) => { rect(b, x, y - 4, 3, 4, M('bone3')); rect(b, x, y - 4, 1, 4, M('cream')); ellipse(b, x + 1.5, y + 0.4, 4.5, 1.7, M('bone2')); dot(b, x + 1, y - 5, M('umber')); }), waxPool, scatter(4, (b, x, y, i, k) => { const r = i % 2 ? k.acc[2] : RAMPS.clothBlue; poly(b, [[x, y], [x + 4 + (i % 2), y - 3], [x + 3, y + 2]], r[T.BASE]); line(b, x, y, x + 4 + (i % 2), y - 3, r[T.SHINE]); dot(b, x + 3, y + 1, r[T.DEEP]); }) /* 깨진 창 유리: 보라·남빛 조각 넷 */, quatrefoil],
  sky: [grass(() => RAMPS.leaf), scatter(8, (b, x, y, i, k) => { const r = i % 2 ? RAMPS.clothWhite : k.acc[0]; paint(b, strokeShape([[x, y], [x + 3, y - 3], [x + 7, y - 4]], 2.4, 0.8), r[4]); line(b, x - 1, y + 1, x + 4, y - 3, r[2]); }), cracks(), pebble((k) => k.floor, 6), sigil((k) => k.acc[1][3]), cloudPuff],
  coral: [scatter(7, (b, x, y, i, k) => { const r = k.acc[i % 3]; ellipse(b, x, y, 3, 2.4, r[3]); for (const d of [-2, 0, 2]) line(b, x, y + 1, x + d, y - 2, r[2]); dot(b, x - 1, y - 2, r[5]); }), scatter(3, (b, x, y, i, k) => inlay(b, shape.star(x, y, 6, 2.6, 5, i), k.acc[i % 2 ? 0 : 2], 3)), (b, k, s) => dune(24, 22, 13 + (s % 4), 5.5 + (s % 3) * 0.5, s, coralSandTones(k), decoPen(b, k)) /* 작은 모래톱(바닥 모래톱과 같은 규칙) */, grass((k) => [k.tone[0], k.tone[1], k.tone[2], RAMPS.moss[3], RAMPS.moss[4], RAMPS.moss[5]]), cracks(), scatter(9, (b, x, y, _i, k) => { ellipse(b, x, y, 2, 2, mix(k.tone[6], M('frost'), 0.5)); dot(b, x - 1, y - 1, M('cream')); }, false)],
  storm: [cracks((k) => k.acc[1][3]), scorch, blotch((k) => [k.tone[5], k.tone[6], k.tone[7]], 0.65), scatter(1, (b, _x, _y, _i, k) => { paint(b, strokeShape([[4, 24], [18, 14], [28, 34], [44, 22]], 2.4, 2.4), k.acc[2][2]); paint(b, strokeShape([[4, 23], [18, 13], [28, 33], [44, 21]], 1, 1), k.acc[2][4]); }), pebble((k) => k.floor, 7), sigil((k) => k.acc[0][3])],
  crypt: [scatter(5, (b, x, y, i, _k, s) => { const a = hash2(i, 1, s) * 3; bone(b, x - Math.cos(a) * 5, y - Math.sin(a) * 3, x + Math.cos(a) * 5, y + Math.sin(a) * 3); }), scatter(2, (b, x, y, i) => skull(b, Math.min(b.w - 16, x), Math.min(b.h - 14, y), i > 0)), cracks(), pebble((k) => k.floor, 7), pool((k) => k.acc[1]), brokenSlab],
  rift: [cracks((k) => k.acc[0][3]), scatter(6, (b, x, y, i) => gem(b, x, y, 4, 7 + (i % 3) * 2, (i % 3) - 1, RAMPS.obsidian)), sigil((k) => k.acc[0][3]), blotch((k) => [k.acc[0][1], k.acc[0][2], k.acc[0][2]], 0.4), brokenSlab, pebble(() => RAMPS.obsidian, 7)],
  library: [scatter(6, (b, x, y, i, _k, s) => { const p = M('bone3'), h = hash2(i, 1, s) - 0.5; poly(b, [[x - 4, y - 2 + h * 3], [x + 3, y - 4 - h * 3], [x + 5, y + 2], [x - 2, y + 4]], p); line(b, x - 2, y, x + 2, y - 1, M('bone1')); line(b, x - 1, y + 2, x + 3, y + 1, M('bone1')); }), blotch(() => [M('navy'), M('navy'), M('ink')], 0.6), scatter(3, (b, x, y, i) => { const r = [RAMPS.clothRed, RAMPS.clothBlue, RAMPS.clothGreen][i % 3]; rect(b, x - 5, y - 3, 11, 6, r[3]); rect(b, x - 5, y - 3, 11, 1, r[4]); rect(b, x - 5, y + 2, 11, 1, r[1]); rect(b, x - 4, y + 1, 10, 1, M('bone3')); rect(b, x - 3, y - 2, 1, 3, M('gold3')); }), (b, k) => { // 깔개
    const r = k.acc[0]; for (let y = 4; y < b.h - 4; y++) for (let x = 2; x < b.w - 2; x++) { const d = Math.min(x - 2, b.w - 3 - x, y - 4, b.h - 5 - y); let c = r[2]; if (d < 2) c = M('gold2'); else if (d === 3) c = M('gold3'); else { const u = Math.abs(x - b.w / 2 + 0.5), v = Math.abs(y - b.h / 2 + 0.5); if ((u + v) % 10 < 1) c = r[3]; if (u + v < 7) c = u + v < 4 ? M('gold3') : RAMPS.clothRed[3]; } if (hash2(x, y, 2) < 0.06) c = mix(c, k.tone[0], 0.3); setPx(b, x, y, c); } for (let y = 4; y < b.h - 4; y += 2) { setPx(b, 1, y, M('gold3')); setPx(b, b.w - 2, y, M('gold3')); } outline(b); }, scatter(3, (b, x, y) => { paint(b, strokeShape([[x - 4, y + 3], [x, y - 2], [x + 6, y - 6]], 3, 0.8), M('cream')); line(b, x - 5, y + 4, x + 4, y - 4, M('bone1')); }), sigil((k) => k.acc[0][3])],
  astral: [sigil((k) => k.acc[0][3]), scatter(9, (b, x, y, i, k) => { const g = k.acc[0]; setPx(b, x, y, g[5]); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) setPx(b, x + p, y + q, g[3]); if (i % 3 === 0) for (const [p, q] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) setPx(b, x + p, y + q, g[2]); }, false), scorch, pebble(() => RAMPS.obsidian, 6), (b, k) => { const g = k.acc[0], P: Pt[] = [[8, 34], [16, 18], [26, 24], [36, 10], [40, 30], [28, 38]]; polyline(b, [...P, P[2]], mix(k.tone[4], g[3], 0.6)); P.forEach(([x, y], i) => { setPx(b, x, y, g[5]); for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) setPx(b, x + p, y + q, g[i % 2 ? 3 : 4]); }); }, cracks((k) => k.acc[0][2])],
  alchemy: [blotch((k) => [k.acc[0][2], k.acc[0][3], k.acc[0][3]], 0.55), scatter(3, (b, x, y, i, k) => bottle(b, x, y, i % 2 ? 'flask' : 'tube', k.acc[i % 3], 0.8)), scorch, sigil((k) => k.acc[1][3]), scatter(8, (b, x, y, i, k) => { const r = i % 2 ? RAMPS.iron : k.acc[0]; poly(b, [[x, y], [x + 4, y - 2], [x + 2, y + 2]], r[4]); dot(b, x + 1, y, r[5]); }), juice],
};
/** 바닥 장식(48×40). 모든 픽셀이 불투명이다(바닥에 그대로 찍는다). 기준점은 가운데 */
export function deco(set: string, i: number, variant = 0): PixelBuf {
  const k = kitOf(set), b = createBuf(48, 40);
  DECOS[set][i](b, k, k.order * 7 + i * 3 + 1 + variant * 97);
  return b;
}

/* ───────────── 공허(바깥)는 voids.ts ───────────── */
export { voidTile, VOID_FRAMES } from './voids';
