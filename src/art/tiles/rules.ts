// 전장 규칙 물체: 분출구·얼음 금·모래바람·자수정·씨앗 싹·톱니판·달빛·바람 결정·조수·피뢰침·뼈 무더기·균열·마도서·별자리·탕약 웅덩이.
// id는 prop/rule_*. 크기는 1스터드 = 8픽셀로 규칙의 반지름에 맞췄다.

import type { PixelBuf, Sprite } from '@/core/contracts';
import { alpha, ball, blendPx, blit, createBuf, dot, ellipse, form, glow, hash2, line, M, mix, noise2, noteRamp, outline, paint, poly, polyline, RAMPS, rect, setPx, shade, shape, sparkle, strokeShape, type Pt, type Ramp } from '../core';
import { animate, still, wave, type ArtRegistry } from '../registry';
import { bone, box, cyl, finish, flame, gear, gem, inlay, rock, skull, tone } from '../props/parts';
import { kitOf } from './kit';

const TAU = Math.PI * 2;
const polar = (cx: number, cy: number, r: number, a: number, sy = 1): Pt => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy];
const center = (s: number): { ax: number; ay: number } => ({ ax: s >> 1, ay: s >> 1 });

/* ───────────── T01 분출구(반경 5 → 지름 80) ───────────── */

function ventBase(b: PixelBuf, heat: number): void {
  // 바닥에 묻힌 쇠 맨홀: 리벳 박은 쇠테, 안은 한 단 꺼진 구덩이에 가로 쇠살(윗면 빛·앞면 그늘)이 걸치고 그 사이로 숯불이 보인다.
  // 동심원·방사 살은 쓰지 않는다(1배에서 과녁·조준경으로 읽힌다)
  const k = kitOf('forge'), c = 44, f = k.floor, hot = k.acc[0], glowR = RAMPS.fire, ir = RAMPS.darkIron;
  noteRamp(b, ir, f);
  paint(b, shape.ellipse(c, c, 40, 40), (x, y) => {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), lit = -(Math.cos(a) * 0.63 + Math.sin(a) * 0.77);
    if (d > 39) return ir[0];
    // 쇠테: 바깥 모서리 빛, 안쪽 모서리 그늘, 몸은 두 단
    if (d > 31) { if (d > 38) return tone(ir, lit > 0 ? 4 : 2); if (d < 32) return tone(ir, lit > 0 ? 1 : 3); const seg = Math.floor(((a + TAU) / TAU) * 12); return tone(ir, lit > 0.3 ? 3 : hash2(seg, 3, 2) < 0.3 ? 3 : 2); }
    if (d > 30) return ir[0];
    // 구덩이 위 벽: 테 밑으로 꺼진 깊이(위쪽 안벽이 보인다)
    if (Math.hypot(dx, dy + 4) > 30) return dy < 0 ? tone(f, 1) : ir[0];
    // 가로 쇠살 다섯: 윗면 1px 빛, 몸 1px, 앞면 1px 그늘
    const row = ((y - c + 26) % 11 + 11) % 11;
    if (row < 3 && Math.abs(dx) < 29) { const under = heat > 0.6 ? mix(ir[2], hot[2], (heat - 0.6) * 1.6) : ir[2]; return row === 0 ? ir[4] : row === 1 ? under : ir[1]; }
    // 숯불: 살 바로 밑은 그늘, 가운데로 갈수록 뜨겁다
    const n = noise2(x / 4, y / 4, 7), v = heat * 1.1 - d / 52 + (n - 0.5) * 0.3 - (row < 5 ? 0.14 : 0);
    return v > 0.72 ? glowR[5] : v > 0.5 ? glowR[4] : v > 0.3 ? glowR[3] : v > 0.12 ? hot[2] : v > -0.1 ? hot[1] : tone(f, 1);
  });
  // 테의 리벳
  for (let i = 0; i < 10; i++) { const [x, y] = polar(c, c, 35, (i / 10) * TAU + 0.2); setPx(b, Math.round(x), Math.round(y), ir[5]); setPx(b, Math.round(x) + 1, Math.round(y) + 1, ir[1]); if (heat > 0.45) setPx(b, Math.round(x) + 1, Math.round(y), mix(ir[3], hot[4], heat)); }
}
const ventIdle = (): PixelBuf => { const b = createBuf(88, 88); ventBase(b, 0.16); return b; };
const ventWarn = (): Sprite => animate(4, (t) => { const b = createBuf(88, 88); ventBase(b, 0.62 + 0.2 * wave(t)); for (let i = 0; i < 6; i++) { const u = (t + i / 6) % 1, [x, y] = polar(44, 44, 8 + i * 3, i * 2.4); dot(b, x, y - u * 18, alpha(RAMPS.fire[u < 0.5 ? 4 : 2], 1)); } return b; }, { fps: 8, ...center(88) });
const ventFire = (): Sprite => animate(8, (t) => {
  const b = createBuf(96, 144), base = createBuf(88, 88);
  ventBase(base, 1);
  blit(b, base, 4, 52);
  const by = 100;
  for (const [dx, dy, w, h, ph] of [[-20, -8, 18, 46, 0.1], [20, -8, 18, 44, 0.55], [0, -14, 22, 66, 0.3], [-25, 8, 16, 34, 0.7], [25, 8, 16, 36, 0.2], [-11, 2, 22, 60, 0.85], [12, 3, 22, 58, 0.45], [0, 12, 28, 78, 0]] as const) flame(b, 48 + dx, by + dy, w, h, (t + ph) % 1, RAMPS.fire);
  for (let i = 0; i < 10; i++) { const u = (t + i * 0.1) % 1, x = 48 + (hash2(i, 1, 3) - 0.5) * 62 + Math.sin(u * 7 + i) * 3, y = 96 - u * 88; rect(b, Math.round(x), Math.round(y), u < 0.4 ? 2 : 1, u < 0.4 ? 2 : 1, RAMPS.fire[u < 0.35 ? 5 : u < 0.7 ? 3 : 2]); }
  return b;
}, { fps: 12, ax: 48, ay: 96 });

/* ───────────── T02 얼음 금(반경 6 → 지름 96) ───────────── */

function iceCrack(level: number, flash = 0): PixelBuf {
  const b = createBuf(104, 104), c = 52, w = M('frost'), dk = mix(M('teal1'), M('blue1'), 0.4);
  const walk = (x: number, y: number, a: number, len: number, depth: number, s: number): void => {
    let px = x, py = y, ang = a;
    for (let i = 0; i < len; i++) {
      if (i % 5 === 0) ang += (hash2(i, s, 3) - 0.5) * 1.1;
      px += Math.cos(ang); py += Math.sin(ang);
      if (Math.hypot(px - c, py - c) > 48) return;
      setPx(b, Math.round(px), Math.round(py), w);
      if (depth > 0) { blendPx(b, Math.round(px), Math.round(py) + 1, dk); blendPx(b, Math.round(px) + 1, Math.round(py) + 1, alpha(dk, 0.6)); }
      if (depth > 0 && i > 5 && i % 7 === s % 7 && hash2(i, s, 8) < 0.55) walk(px, py, ang + (hash2(i, s, 9) < 0.5 ? 0.8 : -0.8), len * 0.42, depth - 1, s * 7 + i);
    }
  };
  if (level >= 2) paint(b, shape.ellipse(c, c, 48, 48), (x, y) => { const n = noise2(x / 9, y / 9, 4), d = Math.hypot(x - c, y - c); return alpha(M(flash > 0.5 ? 'frost' : 'blue4'), (n > 0.5 ? 0.34 : 0.18) + (d > 45 ? 0.35 : 0) + flash * 0.25); });
  else if (level === 1) paint(b, shape.ring(c, c, 46.4, 48), alpha(w, 0.55));
  const n = level === 0 ? 4 : level === 1 ? 7 : 10;
  for (let i = 0; i < n; i++) walk(c, c, (i / n) * TAU + 0.3, level === 0 ? 18 : level === 1 ? 34 : 50, Math.min(1, level), i + 1);
  if (level >= 2) for (const r of [17, 32]) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, rr = r + (hash2(i >> 2, r, 2) - 0.5) * 8; if (hash2(i >> 1, r, 5) < 0.75) line(b, ...polar(c, c, rr, a) as [number, number], ...polar(c, c, rr, a + TAU / 44) as [number, number], w); }
  return b;
}
const iceBreak = (): Sprite => animate(6, (t) => {
  const b = createBuf(120, 120), c = 60, k = kitOf('ice');
  paint(b, shape.ellipse(c, c, 46, 46), alpha(M('navy'), 0.55 * (1 - t))); paint(b, shape.ellipse(c, c, 46, 46), (x, y) => (noise2(x / 4, y / 4, 3) > 0.45 + t * 0.4 ? alpha(M('teal2'), 0.6) : 0));
  for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 8 + (i / 18) * 30 + t * 16, [x, y] = polar(c, c, r, a), h = Math.sin(t * Math.PI) * (16 + hash2(i, 1, 2) * 20), s = (7 + hash2(i, 2, 2) * 6) * (1 - t * 0.6), rot = t * 5 + i; const p: Pt[] = [0, 1, 2, 3].map((q) => { const z = rot + q * 1.57 + hash2(q, i, 3) * 0.7; return [x + Math.cos(z) * s * 0.8, y - h + Math.sin(z) * s * 0.5] as Pt; }); inlay(b, shape.poly(p), k.acc[1], 4); }
  outline(b);
  return b;
}, { fps: 12, loop: false, ...center(120) });

/* ───────────── T03 모래바람 결(128×64, 가로로 이어짐) ───────────── */

const sandWind = (): Sprite => animate(8, (t) => {
  const b = createBuf(128, 64), hi = M('brown5'), lo = M('bone1');
  for (let i = 0; i < 26; i++) {
    const sp = 1 + (i % 3), y0 = hash2(i, 1, 4) * 64, len = 12 + hash2(i, 2, 4) * 34, x0 = hash2(i, 3, 4) * 128 + t * 128 * sp, a = 0.25 + hash2(i, 4, 4) * 0.4;
    for (let j = 0; j < len; j++) { const x = ((Math.round(x0 + j) % 128) + 128) % 128, u = j / len, y = Math.round(y0 + Math.sin((x / 128) * TAU + i) * 2.4); const e = Math.sin(u * Math.PI); blendPx(b, x, ((y % 64) + 64) % 64, alpha(u > 0.7 ? hi : lo, a * e)); if (i % 3 === 0 && e > 0.6) blendPx(b, x, (((y + 1) % 64) + 64) % 64, alpha(lo, a * 0.6)); }
  }
  for (let i = 0; i < 22; i++) { const x = ((hash2(i, 7, 4) * 128 + t * 128 * 2) % 128), y = (hash2(i, 8, 4) * 64 + Math.sin(t * TAU + i) * 2 + 64) % 64; setPx(b, Math.floor(x), Math.floor(y), alpha(hi, 0.85)); }
  return b;
}, { fps: 14, ax: 0, ay: 0 });

/* ───────────── T04 공명 수정 ───────────── */

type ShardList = readonly (readonly [x: number, w: number, h: number, lean: number, dy: number])[];
const SHARDS: ShardList = [[14, 7, 22, -8, -4], [36, 8, 24, 8, -4], [20, 9, 34, -4, -3], [31, 9, 36, 4, -3], [25, 11, 44, 0, -1], [12, 6, 14, -5, 0], [39, 6, 15, 5, 0], [19, 7, 19, -3, 1], [32, 7, 21, 3, 1]];
function crystalBody(b: PixelBuf, list: ShardList, dim: number): void {
  const a = kitOf('crystal').acc[0];
  for (const x of [9, 17, 26, 34, 42]) rock(b, x, 60, 11, 6, kitOf('crystal').wall, x);
  for (const [x, w, h, l, dy] of list) gem(b, x, 57 + dy, w, h, l, dim ? [a[0], a[1], a[1], a[2], a[3], a[4]] : a);
  for (const [x, z] of [[6, 8], [14, 6], [38, 7], [46, 8], [26, 9]]) rock(b, x, 62, z, 5, kitOf('crystal').wall, x + 9);
}
const crystalFull = (): Sprite => animate(6, (t) => { const b = createBuf(52, 66); crystalBody(b, SHARDS, 0); finish(b, { ground: 62 }); const k = Math.round(t * 6) % 6; for (const [x, y, i] of [[24, 20, 0], [15, 30, 2], [37, 32, 4]]) if (k === i || k === i + 1) sparkle(b, x, y, k === i ? 2 : 1, M('lilac')); return b; }, { fps: 6, ax: 26, ay: 61 });
function crystalCracked(hits: number): PixelBuf {
  const b = createBuf(52, 66), list = hits > 1 ? SHARDS.filter((_, i) => i !== 0 && i !== 3 && i !== 8) : SHARDS;
  crystalBody(b, list, 0);
  const w = M('lilac'), d = kitOf('crystal').acc[0][1];
  const cr = (pts: Pt[]): void => { polyline(b, pts.map(([x, y]) => [x + 1, y] as Pt), d, { mode: 'atop' }); polyline(b, pts, w, { mode: 'atop' }); };
  cr([[25, 18], [22, 25], [27, 30], [24, 38], [28, 46]]); cr([[18, 30], [21, 36], [18, 42]]);
  if (hits > 1) { cr([[27, 30], [32, 27], [33, 22]]); cr([[24, 38], [19, 41], [17, 48]]); cr([[33, 36], [30, 42], [34, 48]]); for (const [x, y] of [[6, 59], [45, 61], [40, 64]]) gem(b, x, y, 4, 6, x < 20 ? -3 : 3, kitOf('crystal').acc[0]); }
  return finish(b, { ground: 62 });
}
const crystalBroken = (): PixelBuf => { const b = createBuf(52, 66), a = kitOf('crystal').acc[0]; crystalBody(b, [[17, 8, 9, -3, 0], [26, 11, 12, 0, 0], [34, 8, 8, 3, 0]], 1); for (const [x, y, l] of [[9, 60, -5], [15, 62, 4], [40, 62, 5], [46, 58, -4], [28, 64, 6]]) gem(b, x, y, 4, 7, l, a); return finish(b, { ground: 62 }); };
const crystalGrow = (): Sprite => animate(6, (t) => { const b = createBuf(52, 66), k = 0.2 + 0.8 * t; crystalBody(b, SHARDS.map(([x, w, h, l, dy]) => [x, Math.max(3, w * (0.5 + k * 0.5)), h * k, l * k, dy] as const), 0); finish(b, { ground: 62 }); for (let i = 0; i < 4; i++) sparkle(b, Math.round(12 + i * 9), Math.round(52 - t * 34 - (i % 2) * 6), i % 2, M('lilac')); return b; }, { fps: 10, loop: false, ax: 26, ay: 61 });

/* ───────────── T05 씨앗 싹 세 단계 ───────────── */

function sproutFrame(stage: number, t: number): PixelBuf {
  const b = createBuf(36, 40), g = RAMPS.leaf, s = Math.round(wave(t) * (stage === 2 ? 1.2 : 0.8)), e = RAMPS.earth, tom = RAMPS.tomato, cx = 18, by = 36;
  ball(b, cx, by - 1, 11, 4.4, e, { gloss: 0 }); for (const [x, y] of [[9, by - 2], [26, by - 1], [14, by + 1]]) dot(b, x, y, e[5]);
  if (stage === 0) { ball(b, cx, by - 5, 4.4, 5.2, RAMPS.seed, { gloss: 0.4 }); paint(b, strokeShape([[cx, by - 9], [cx + s, by - 13]], 2, 1.4), g[3]); ball(b, cx + s + 2, by - 14, 2.4, 1.6, g); }
  else if (stage === 1) { paint(b, strokeShape([[cx, by - 3], [cx - 1, by - 10], [cx + s, by - 16]], 2.6, 2), g[2]); for (const q of [-1, 1]) { const leaf = shape.ellipse(cx + s + q * 6, by - 18 + (q * s) / 2, 6, 3, q * -0.45); shade(b, leaf, g, form.bevel(leaf, 36, 40, 2.2), {}); line(b, cx + s + q, by - 16, cx + s + q * 9, by - 20, g[1], { mode: 'atop' }); } ball(b, cx + s, by - 18, 2.6, 2.6, tom, {}); }
  else { // 거의 다 자란 싹: 속에 작은 토마토가 노려본다
    for (const q of [-1, 1]) { const leaf = shape.ellipse(cx + q * 11, by - 10, 7, 3.6, q * -0.7); shade(b, leaf, g, form.bevel(leaf, 36, 40, 2.4), { bias: -0.08 }); }
    paint(b, strokeShape([[cx, by - 3], [cx + s, by - 10]], 4, 3), g[2]);
    ball(b, cx + s, by - 18, 9.5, 8.6, tom, { bounce: 0.8 });
    const fx = cx + s - 6, fy = by - 21;
    for (const [x, w] of [[0, 4], [8, 4]]) { rect(b, fx + x, fy, w, 4, M('wine')); rect(b, fx + x + 1, fy + 1, 2, 2, M('gold4')); }
    dot(b, fx + 3, fy + 2, M('wine')); dot(b, fx + 8, fy + 2, M('wine')); line(b, fx - 1, fy - 2, fx + 3, fy, M('wine')); line(b, fx + 12, fy - 2, fx + 8, fy, M('wine')); rect(b, fx + 3, fy + 6, 6, 1, M('wine')); dot(b, fx + 4, fy + 7, M('cream')); dot(b, fx + 7, fy + 7, M('cream'));
    const crown = shape.star(cx + s, by - 25.5, 8, 2.8, 5, Math.PI / 2, 0.6); shade(b, crown, g, form.bevel(crown, 36, 40, 2), {}); rect(b, cx + s - 4, by - 24, 2, 1, tom[5]);
  }
  return finish(b, { ground: by + 1 });
}
const sprout = (stage: number): Sprite => animate(4, (t) => sproutFrame(stage, t), { fps: 5 + stage * 2, ax: 18, ay: 36 });

/* ───────────── T06 톱니판(반경 7 → 지름 112, 이빨 바깥 1.2) ───────────── */

const gearPlate = (ramp: Ramp, dir: 1 | -1): Sprite => animate(8, (t) => {
  const b = createBuf(132, 132), k = kitOf('brass'), c = 66, n = 16, rot = dir * (t / n) * TAU;
  paint(b, shape.ellipse(c, c + 2, 63, 63), alpha(k.wall[0], 0.75));
  gear(b, c, c, 61, n, rot, ramp, { hole: 7, spokes: 8, depth: 3, toothLen: 9, holeInk: k.wall[0] });
  // 가운데 축과 리벳은 함께 돈다
  inlay(b, shape.ring(c, c, 12, 22), k.acc[2], 2); ball(b, c, c, 10, 10, RAMPS.iron, { gloss: 0.8 }); paint(b, shape.rotate(shape.rect(c - 7, c - 1.4, 14, 2.8), rot * n / 4, c, c), RAMPS.iron[1]); paint(b, shape.rotate(shape.rect(c - 1.4, c - 7, 2.8, 14), rot * n / 4, c, c), RAMPS.iron[1]);
  paint(b, shape.ring(c, c, 43, 44.4), alpha(k.wall[0], 0.55), { mode: 'atop' });
  for (let i = 0; i < n; i++) { const [x, y] = polar(c, c, 47, rot + ((i + 0.5) / n) * TAU); ball(b, x, y, 1.9, 1.9, RAMPS.bronze); }
  outline(b, { color: k.wall[0] });
  return b;
}, { fps: 12, ...center(132) });

/* ───────────── T07 붉은 달빛 창 ───────────── */

const moonlight = (): Sprite => animate(6, (t) => {
  const b = createBuf(112, 144), red = M('red4'), hot = M('red5'), p = 0.5 + 0.5 * wave(t);
  // 바닥에 떨어진 고딕 창 모양의 빛
  const win = (x: number, y: number): boolean => {
    const u = Math.abs(x - 56 - (y - 72) * 0.1), v = y - 8;
    if (v < 0 || v > 128 || u > 34) return false;
    if (v >= 52) return true;
    const d = 52 - v;
    return Math.hypot(u + 24, d) <= 58;
  };
  for (let y = 0; y < 144; y++) for (let x = 0; x < 112; x++) {
    if (!win(x, y)) continue;
    const u = x - 56 - (y - 72) * 0.1, frame = (Math.abs(u) < 1.6 && y > 58) || (y > 58 && (y - 60) % 26 < 3) || Math.abs(Math.hypot(u, y - 44) - 13) < 1.4;
    if (frame || !win(x - 2, y) || !win(x + 2, y) || !win(x, y - 2)) { if (frame) continue; blendPx(b, x, y, alpha(red, 0.18 + 0.08 * p)); continue; }
    const cell = y < 60 ? hash2(Math.floor((Math.atan2(y - 44, u) + 4) * 1.3), Math.hypot(u, y - 44) < 12 ? 1 : 2, 3) : hash2(Math.floor(u / 17), Math.floor((y - 60) / 13), 3);
    blendPx(b, x, y, alpha(cell < 0.22 ? hot : cell < 0.4 ? M('rose2') : red, 0.3 + 0.12 * p + (cell - 0.5) * 0.1));
  }
  for (let i = 0; i < 10; i++) { const x = 56 + (hash2(i, 1, 2) - 0.5) * 70, u = (hash2(i, 2, 2) + t) % 1, y = 130 - u * 110; if (win(x, y)) dot(b, x, y, alpha(M('peach'), 0.75 * Math.sin(u * Math.PI))); }
  return b;
}, { fps: 6, ax: 56, ay: 72 });
/** 하늘에 뜨는 붉은 달(뜨는 동안 HUD·배경에 쓴다) */
const redMoon = (): Sprite => animate(4, (t) => { const b = createBuf(72, 72), r: Ramp = [M('wine'), M('red1'), M('red2'), M('red3'), M('red4'), M('red5')]; ball(b, 36, 36, 26, 26, r, { gloss: 0.2, contrast: 0.8 }); for (const [x, y, z] of [[28, 28, 5], [42, 40, 6], [32, 46, 3.4], [46, 26, 3], [24, 38, 2.4]]) { paint(b, shape.ellipse(x, y, z, z * 0.9), r[2], { mode: 'atop' }); paint(b, shape.sub(shape.ellipse(x, y, z, z * 0.9), shape.ellipse(x - 1, y - 1, z, z * 0.9)), r[4], { mode: 'atop' }); } rect(b, 26, 37, 6, 1, r[1]); rect(b, 40, 35, 6, 1, r[1]); outline(b); glow(b, M('red3'), { radius: 6 + Math.round(wave(t)), strength: 0.5 }); return b; }, { fps: 4, ...center(72) });

/* ───────────── T08 바람 결정과 돌풍 ───────────── */

const windCrystal = (active: boolean): Sprite => animate(6, (t) => {
  const b = createBuf(44, 68), k = kitOf('sky'), a = k.acc[0], lift = Math.round(wave(t) * 1.6), cx = 22;
  cyl(b, cx, 50, 24, 13, k.wall, { cap: 4 }); cyl(b, cx, 46, 16, 8, k.wall, { cap: 3 }); inlay(b, shape.ring(cx, 49, 4.4, 6.4, 0.4), k.acc[1], 4);
  const y = 40 + lift;
  poly(b, [[cx, y - 32], [cx + 9, y - 17], [cx, y - 1], [cx - 9, y - 17]], a[3]); noteRamp(b, a);
  poly(b, [[cx, y - 32], [cx - 9, y - 17], [cx - 2, y - 15]], a[5]); poly(b, [[cx - 9, y - 17], [cx - 2, y - 15], [cx, y - 1]], a[4]); poly(b, [[cx, y - 32], [cx + 9, y - 17], [cx + 4, y - 15]], a[3]); poly(b, [[cx + 9, y - 17], [cx + 4, y - 15], [cx, y - 1]], a[1]); poly(b, [[cx - 2, y - 15], [cx + 4, y - 15], [cx, y - 1]], a[2]);
  outline(b);
  for (let i = 0; i < 2; i++) { const ph = t + i * 0.5; for (let j = 0; j < 26; j++) { const ang = ph * TAU + j * 0.11, [x, yy] = polar(cx, y - 14 + i * 6 - 3, 16 - i * 3, ang, 0.3); if (Math.sin(ang) > -0.75 || active) blendPx(b, Math.round(x), Math.round(yy), alpha(M('frost'), (j / 26) * (active ? 1 : 0.6))); } }
  if (active) glow(b, M('blue4'), { radius: 4, strength: 0.5, only: [a[3], a[4], a[5]] });
  finish(b, { color: undefined, shadow: 13, cx, ground: 63 });
  return b;
}, { fps: active ? 14 : 7, ax: 22, ay: 61 });
const gust = (): Sprite => animate(8, (t) => {
  const b = createBuf(128, 48), c = M('frost');
  for (let i = 0; i < 9; i++) {
    const y0 = 6 + hash2(i, 1, 6) * 36, sp = 1 + (i & 1), len = 22 + hash2(i, 2, 6) * 30, x0 = hash2(i, 3, 6) * 128 + t * 128 * sp;
    for (let j = 0; j < len; j++) { const x = Math.round(x0 + j) % 128, u = j / len, y = Math.round(y0 + Math.sin(u * 3 + i) * 2.5), a = Math.sin(u * Math.PI) * 0.75; blendPx(b, x, y, alpha(c, a)); if (u > 0.5 && i % 3 === 0) blendPx(b, x, y + 1, alpha(M('blue4'), a * 0.7)); }
    if (i % 3 === 0) { const hx = Math.round(x0 + len) % 128, hy = Math.round(y0 + Math.sin(3 + i) * 2.5); for (const [dx, dy] of [[0, -1], [0, -2], [-1, -3], [-2, -3], [-3, -2]]) setPx(b, (hx + dx + 128) % 128, hy + dy, alpha(c, 0.6)); }
  }
  return b;
}, { fps: 16, ax: 0, ay: 0 });

/* ───────────── T09 조수 ───────────── */

/** 물 안쪽(64×64, 사방으로 이어짐, 반투명) */
const tideFill = (): Sprite => animate(8, (t) => {
  const b = createBuf(64, 64), deep = alpha(M('teal1'), 0.46), mid = alpha(M('teal2'), 0.5), hi = alpha(M('teal4'), 0.72);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const v = Math.sin((x / 64) * TAU * 2 + Math.sin((y / 64) * TAU + t * TAU) * 1.6) + Math.sin((y / 64) * TAU * 3 + Math.sin((x / 64) * TAU + 1) * 1.4 - t * TAU) * 0.9;
    setPx(b, x, y, v > 1.62 ? hi : v > 0.35 ? mid : deep);
  }
  return b;
}, { fps: 8, ax: 0, ay: 0 });
/** 물 앞선(가로로 이어짐 64×24). 위가 물, 아래가 마른 바닥. 돌려서 네 방향에 쓴다 */
const tideEdge = (): Sprite => animate(8, (t) => {
  const b = createBuf(64, 24), foam = M('frost'), mid = alpha(M('teal2'), 0.5), hi = M('teal4');
  for (let x = 0; x < 64; x++) {
    const e = 13 + Math.sin((x / 64) * TAU * 2 + t * TAU) * 2.4 + Math.sin((x / 64) * TAU * 5 - t * TAU) * 1.2 + Math.sin(t * TAU) * 2;
    for (let y = 0; y < 24; y++) {
      const d = e - y;
      if (d < -3.5) continue;
      if (d < -0.5) { if (hash2(x >> 1, y, Math.floor(t * 8)) < 0.35) setPx(b, x, y, alpha(foam, 0.6)); } else if (d < 1.6) setPx(b, x, y, foam); else if (d < 2.6) setPx(b, x, y, hi); else if (d < 5 + Math.sin(x * 0.4 + t * TAU) * 1.5) setPx(b, x, y, alpha(M('teal3'), 0.7)); else setPx(b, x, y, d < 8.4 && d > 7.4 && Math.sin(x * 0.3 - t * TAU) > 0 ? alpha(foam, 0.7) : mid);
    }
  }
  return b;
}, { fps: 8, ax: 0, ay: 13 });

/* ───────────── T10 피뢰침 ───────────── */

const rod = (state: 'idle' | 'charged'): Sprite => animate(state === 'idle' ? 4 : 6, (t, i) => {
  const b = createBuf(44, 92), k = kitOf('storm'), c = k.acc[2], cx = 22;
  box(b, 8, 76, 28, 12, 5, k.wall, { face: 'brick', seed: 2 }); box(b, 13, 70, 18, 9, 3, k.wall, { seed: 3 });
  shade(b, shape.poly([[cx - 4, 72], [cx - 1.6, 16], [cx + 1.6, 16], [cx + 4, 72]]), c, form.column(cx - 4, 8), { metal: true });
  for (const [y, w] of [[60, 14], [52, 13], [44, 12], [36, 11]]) { shade(b, shape.ellipse(cx, y, w / 2, 2.4), c, form.sphere(cx, y, w / 2, 3), { gloss: 0.8 }); }
  for (const s of [-1, 1]) paint(b, strokeShape([[cx + s * 3, 62], [cx + s * 15, 58], [cx + s * 12, 72], [cx + s * 10, 78]], 1.6, 1.6), c[2]);
  ball(b, cx, 20, 5, 5, c, { gloss: 1 }); poly(b, [[cx - 2, 16], [cx, 3], [cx + 2, 16]], c[4]); line(b, cx, 6, cx, 15, c[5]);
  finish(b, { ground: 87, shadow: 16, cx });
  const y = k.acc[0], bl = k.acc[1];
  if (state === 'idle') { if (i % 4 === 1) { dot(b, cx + 5, 18, y[5]); dot(b, cx + 6, 17, bl[4]); } if (i % 4 === 3) { dot(b, cx - 6, 22, y[5]); dot(b, cx - 7, 23, bl[4]); } }
  else {
    for (let s = 0; s < 4; s++) { const a = (s / 4) * TAU + i * 1.1; let px = cx, py = 20; for (let q = 0; q < 4; q++) { const nx = px + Math.cos(a + (hash2(q, s + i * 5, 2) - 0.5) * 1.8) * 4, ny = py + Math.sin(a + (hash2(q, s + i * 5, 3) - 0.5) * 1.8) * 4; line(b, px, py, nx, ny, q < 2 ? M('cream') : y[4]); px = nx; py = ny; } }
    const zy = 30 + ((i * 9) % 40); line(b, cx - 8, zy, cx - 3, zy + 4, bl[5]); line(b, cx + 3, zy + 6, cx + 9, zy + 2, y[5]);
    glow(b, y[3], { radius: 5, strength: 0.5, only: [M('cream'), y[4]] });
  }
  return b;
}, { fps: state === 'idle' ? 5 : 12, ax: 22, ay: 86 });

/* ───────────── T11 뼈 무더기 ───────────── */

const bonePile = (rattle: number): Sprite => animate(4, (t, i) => {
  const b = createBuf(44, 36), j = (s: number): number => (rattle ? Math.round((hash2(i, s, 5) - 0.5) * 3 * rattle) : 0);
  // 뼈마다 따로 외곽선을 둘러 겹쳐도 읽히게 한다
  const put = (f: (q: PixelBuf) => void): void => { const q = createBuf(44, 36); f(q); outline(q, { color: M('brown1') }); blit(b, q, 0, 0); };
  put((q) => ellipse(q, 22, 29, 15, 3.4, M('brown2')));
  put((q) => bone(q, 7, 27 + j(1), 17, 20 + j(2))); put((q) => bone(q, 37, 26 + j(3), 28, 18 + j(4)));
  for (let k = 0; k < 3; k++) put((q) => paint(q, strokeShape([[32 + k * 3, 30], [37 + k * 2, 24 + j(k + 5)], [31 + k, 19 + k * 2]], 2.2, 1.4), RAMPS.bone[4 - (k % 2)]));
  put((q) => skull(q, 16 + j(6), 13 + j(7) - (rattle ? Math.round(Math.abs(wave(t)) * 2) : 0), true, rattle ? M('teal3') : M('umber')));
  put((q) => bone(q, 9, 31, 22, 29 + j(8))); put((q) => bone(q, 24, 30 + j(9), 36, 31));
  noteRamp(b, RAMPS.bone); dot(b, 30, 33, M('red2')); finish(b, { ground: 33 });
  if (rattle) { for (let k = 0; k < 3; k++) { const u = (t + k / 3) % 1; dot(b, 12 + k * 10, 14 - u * 10, M('teal4')); } glow(b, M('teal3'), { radius: 3, strength: 0.35, only: [M('teal3')], mode: 'add' }); }
  return b;
}, { fps: rattle ? 12 : 2, ax: 22, ay: 32 });

/* ───────────── T12 균열 문(반경 2.2) 세 쌍 ───────────── */

const RIFT_RAMPS: readonly Ramp[] = [RAMPS.crystal, RAMPS.ice, RAMPS.fire];
const rift = (pair: number, open: boolean): Sprite => animate(8, (t) => {
  const b = createBuf(56, 68), r = RIFT_RAMPS[pair], cx = 28, cy = 34, ob = RAMPS.obsidian;
  // 땅을 가르고 선 흑요석 이빨
  for (const [x, w, h, l] of [[12, 8, 26, -5], [44, 8, 24, 5], [17, 8, 38, -4], [39, 8, 36, 4]] as const) gem(b, x, 60, w, h, l, ob);
  const amp = open ? 1 : 0.28;
  const rip = (s: number): ((px: number, py: number) => boolean) => (px, py) => { const u = (py - cy) / (27 * s); if (Math.abs(u) > 1) return false; const j = Math.sin(py * 0.7 + pair) * 1.3 + Math.sin(py * 1.9 + t * TAU) * 0.7; return Math.abs(px - cx - j) < (1 - u * u) * 11 * s * amp + 0.6; };
  paint(b, rip(1), r[2]); paint(b, rip(0.9), r[4]); paint(b, rip(0.8), r[1]);
  if (open) for (let y = 8; y < 62; y++) for (let x = 12; x < 44; x++) if (rip(0.8)(x + 0.5, y + 0.5)) { const dx = x + 0.5 - cx, dy = (y + 0.5 - cy) / 2.1, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); const v = Math.sin(a * 2 + d * 0.9 - t * TAU * 2); setPx(b, x, y, d < 2.2 ? M('cream') : v > 0.55 ? r[4] : v > -0.1 ? r[3] : v > -0.7 ? r[2] : r[1]); }
  for (const [x, w, h, l] of [[9, 7, 14, -3], [47, 7, 15, 3], [21, 7, 12, -2], [35, 7, 11, 2]] as const) gem(b, x, 63, w, h, l, ob);
  outline(b);
  // 짝을 알리는 표식
  const marks = [[[24, 4], [21, 7], [27, 7], [24, 10]], [[24, 4], [24, 10], [21, 7], [27, 7], [22, 5], [26, 9]], [[22, 4], [26, 4], [22, 10], [26, 10], [24, 7]]][pair]; for (const [x, y] of marks) rect(b, x + 3, y, 2, 2, open ? r[5] : r[3]);
  for (let i = 0; i < 5; i++) { const u = (t + i / 5) % 1, a = i * 2.5 + u * 2; const [x, y] = polar(cx, cy, 20 - u * 16, a, 1.2); if (open) dot(b, x, y, r[u > 0.6 ? 5 : 4]); }
  if (open) glow(b, r[3], { radius: 4, strength: 0.42, only: [r[2], r[4]] });
  finish(b, { shadow: 19, cx, ground: 63 });
  return b;
}, { fps: 10, ax: 28, ay: 61 });

/* ───────────── T13 마도서 ───────────── */

const TOME: Readonly<Record<string, { cover: Ramp; sign: (b: PixelBuf, x: number, y: number, c: number) => void }>> = {
  tome_edge: { cover: RAMPS.clothRed, sign: (b, x, y, c) => { line(b, x - 3, y + 3, x + 3, y - 3, c); line(b, x - 3, y, x, y + 3, c); } },
  tome_echo: { cover: RAMPS.clothPurple, sign: (b, x, y, c) => { paint(b, shape.ring(x + 0.5, y + 0.5, 3, 4), c); dot(b, x, y, c); } },
  tome_feather: { cover: RAMPS.clothTeal, sign: (b, x, y, c) => { paint(b, strokeShape([[x - 4, y + 4], [x, y - 1], [x + 4, y - 4]], 1.5, 3.4), c); } },
  tome_cover: { cover: RAMPS.clothBlue, sign: (b, x, y, c) => poly(b, [[x - 3, y - 4], [x + 4, y - 4], [x + 4, y + 1], [x + 0.5, y + 5], [x - 3, y + 1]], c) },
  tome_margin: { cover: RAMPS.clothYellow, sign: (b, x, y, c) => poly(b, [[x + 2, y - 5], [x - 3, y + 1], [x, y + 1], [x - 1, y + 5], [x + 4, y - 1], [x + 1, y - 1]], c) },
};
function lectern(b: PixelBuf): void {
  const k = kitOf('library'), w = RAMPS.wood;
  box(b, 14, 53, 28, 8, 3, k.wall, { seed: 4 });
  shade(b, shape.poly([[24, 55], [25, 38], [31, 38], [32, 55]]), w, form.column(24, 8), {}); rect(b, 22, 42, 12, 2, w[4]); rect(b, 22, 44, 12, 1, w[1]);
  poly(b, [[12, 34], [44, 34], [40, 40], [16, 40]], w[3]); noteRamp(b, w); rect(b, 12, 33, 32, 2, w[4]); rect(b, 16, 39, 24, 1, w[1]);
}
const tomeOpen = (id: string): Sprite => animate(6, (t) => {
  const b = createBuf(56, 68), d = TOME[id], c = d.cover, lift = Math.round(wave(t) * 1.4), x = 28, y = 22 + lift, pg = RAMPS.bone;
  lectern(b);
  poly(b, [[x - 19, y - 6], [x, y - 2], [x + 19, y - 6], [x + 19, y + 9], [x, y + 13], [x - 19, y + 9]], c[2]); noteRamp(b, c); line(b, x - 19, y + 9, x, y + 13, c[4]); line(b, x, y + 13, x + 19, y + 9, c[3]);
  for (const s of [-1, 1]) { poly(b, [[x, y - 3], [x + s * 7, y - 8], [x + s * 17, y - 7], [x + s * 17, y + 6], [x + s * 7, y + 5], [x, y + 10]], s < 0 ? pg[5] : pg[4]); for (let i = 0; i < 3; i++) line(b, x + s * 4, y - 2 + i * 4, x + s * 14, y - 3 + i * 4, pg[2]); }
  line(b, x, y - 3, x, y + 9, pg[2]);
  const flip = (t * 2) % 1; poly(b, [[x, y - 3], [x + Math.cos(flip * Math.PI) * 13, y - 8 - Math.sin(flip * Math.PI) * 5], [x + Math.cos(flip * Math.PI) * 13, y + 4 - Math.sin(flip * Math.PI) * 6], [x, y + 9]], pg[4]);
  outline(b);
  d.sign(b, x, 8 + lift, c[4]); glow(b, c[4], { radius: 3, strength: 0.55, only: [c[4]] });
  for (let i = 0; i < 4; i++) { const u = (t + i / 4) % 1; dot(b, x - 14 + i * 9, y - 6 - u * 14, u < 0.5 ? M('lemon') : M('gold3')); }
  finish(b, { shadow: 16, cx: 28, ground: 60, color: undefined });
  return b;
}, { fps: 8, ax: 28, ay: 59 });
const tomeClosed = (id: string): PixelBuf => { const b = createBuf(56, 68), c = TOME[id].cover; lectern(b); box(b, 17, 26, 22, 9, 5, c); rect(b, 18, 32, 20, 2, M('bone3')); rect(b, 27, 26, 2, 5, M('gold3')); TOME[id].sign(b, 22, 28, M('gold3')); return finish(b, { shadow: 16, cx: 28, ground: 60 }); };

/* ───────────── T14 별자리 ───────────── */

const STARS: readonly Pt[][] = [[[20, 70], [34, 40], [54, 52], [74, 24], [80, 62], [58, 78]], [[16, 44], [38, 30], [50, 50], [70, 44], [84, 66], [52, 82]], [[26, 24], [30, 58], [50, 74], [72, 60], [76, 28], [51, 40]]];
const constellation = (n: number): Sprite => animate(6, (t, i) => {
  const b = createBuf(100, 100), g = kitOf('astral').acc[0], P = STARS[n];
  paint(b, shape.ring(50, 50, 46.6, 48), alpha(g[3], 0.5)); for (let q = 0; q < 24; q++) { const [x, y] = polar(50, 50, 44.5, (q / 24) * TAU); dot(b, x, y, alpha(g[3], q % 6 ? 0.45 : 0.9)); }
  polyline(b, [...P, P[n === 1 ? 2 : 0]], alpha(g[3], 0.55));
  P.forEach(([x, y], q) => sparkle(b, x, y, (i + q) % 6 === 0 ? 3 : q % 2 ? 2 : 1, g[4], g[5]));
  return b;
}, { fps: 5, ...center(100) });
/** 떨어질 자리(반경 4.5 → 지름 72) */
const starMark = (): Sprite => animate(6, (t) => { const b = createBuf(80, 80), g = kitOf('astral').acc[0]; paint(b, shape.ring(40, 40, 34.4, 36), alpha(g[4], 0.9)); paint(b, shape.ellipse(40, 40, 34.4, 34.4), alpha(g[3], 0.16)); const r = 34 * (1 - t) + 4; paint(b, shape.ring(40, 40, r - 1, r), alpha(g[5], 0.8)); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + t * 0.6, p = polar(40, 40, 30, a), q1 = polar(40, 40, 36, a - 0.12), q2 = polar(40, 40, 36, a + 0.12); poly(b, [p, q1, q2], g[4]); } sparkle(b, 40, 40, 4, g[4], g[5]); return b; }, { fps: 10, ...center(80) });
const starFall = (): Sprite => animate(4, (t, i) => { const b = createBuf(40, 72), g = kitOf('astral').acc[0]; for (let j = 0; j < 46; j++) { const w = (j / 46) * 7, y = 8 + j; for (let x = -w; x <= w; x++) if (hash2(Math.round(x), j, i) < 0.5 + (j / 46) * 0.45) setPx(b, Math.round(20 + x * 0.9), y, j > 34 ? g[4] : j > 18 ? g[3] : alpha(g[2], 0.8)); } const s = shape.star(20, 56, 12, 5.4, 5, -1.57 + t * 1.2); paint(b, s, g[4]); paint(b, shape.star(20, 56, 7, 3.4, 5, -1.57 + t * 1.2), g[5]); rect(b, 18, 54, 4, 4, M('cream')); outline(b, { color: g[1], skip: (_x, y) => y < 42 }); return b; }, { fps: 12, ax: 20, ay: 58 });
const starShard = (): Sprite => animate(6, (t) => { const b = createBuf(24, 28), g = kitOf('astral').acc[0], y = 13 + Math.round(wave(t) * 2), s = shape.star(12, y, 8, 3.8, 5, -1.57 + wave(t) * 0.2); shade(b, s, g, form.bevel(s, 24, 28, 3), { gloss: 1 }); dot(b, 10, y - 2, M('cream')); dot(b, 9, y - 1, M('cream')); outline(b); glow(b, g[3], { radius: 3, strength: 0.45 }); paint(b, shape.ellipse(12, 25, 5, 1.6), alpha(M('ink'), 0.3), { mode: 'under' }); return b; }, { fps: 8, ax: 12, ay: 25 });
const starCrater = (): PixelBuf => { const b = createBuf(72, 64), k = kitOf('astral'), g = k.acc[0]; paint(b, shape.blob(36, 34, 24, 18, 7, 0.08, 1), k.tone[1]); paint(b, shape.blob(36, 34, 24, 18, 7, 0.08, 1), (x, y) => (shape.blob(36, 36, 23, 17, 7, 0.08, 1)(x, y) ? 0 : k.tone[0])); paint(b, shape.blob(37, 36, 16, 11, 5, 0.1, 2), k.tone[0]); paint(b, shape.blob(37, 37, 9, 6, 5, 0.1, 2), g[1]); paint(b, shape.ellipse(37, 37, 4, 2.6), g[3]); for (let i = 0; i < 10; i++) { const [x, y] = polar(36, 35, 27, (i / 10) * TAU + 0.2, 0.75); rock(b, x, y + 3, 5 + hash2(i, 1, 2) * 4, 5, k.floor, i); } outline(b); for (let i = 0; i < 8; i++) { const [x, y] = polar(36, 35, 14 + hash2(i, 4, 2) * 10, i * 0.8, 0.7); dot(b, x, y, g[4]); } return b; };

/* ───────────── T15 탕약 웅덩이(반경 6 → 지름 96) ───────────── */

const BREW: Readonly<Record<string, Ramp>> = { fire: RAMPS.fire, cold: RAMPS.ice, poison: RAMPS.poison, lightning: RAMPS.seed };
const brew = (el: string, excite: boolean): Sprite => animate(8, (t) => {
  const b = createBuf(108, 108), r = BREW[el], k = kitOf('alchemy'), c = 54, w = k.wall;
  noteRamp(b, w);
  paint(b, shape.ellipse(c, c, 52, 52), (x, y) => {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), lit = -(Math.cos(a) * 0.63 + Math.sin(a) * 0.77), s = ((a + TAU) / TAU) * 20, sf = s - Math.floor(s);
    if (d > 51) return w[0];
    if (d > 43) { if (sf < 0.05) return w[0]; if (d > 50) return tone(w, lit > 0 ? 5 : 2); if (d < 44) return tone(w, lit > 0 ? 1 : 4); if (Math.floor(s) % 5 === 0 && d > 45 && d < 49 && sf > 0.3 && sf < 0.7) return r[lit > 0 ? 4 : 2]; return tone(w, hash2(Math.floor(s), 1, 5) < 0.3 ? 3 : 4); }
    if (d > 42) return w[0];
    // 탕약: 벽 그늘과 소용돌이 결
    if (d > 38 && lit > 0.1) return r[1];
    const v = Math.sin(d * 0.34 - t * TAU + a * 3) + Math.sin(a * 5 + d * 0.16 + t * TAU) * 0.5 + (noise2(x / 6, y / 6, 3) - 0.5) * 0.8;
    return v > 1.15 ? r[4] : v > 0.2 ? r[3] : v > -0.75 ? mix(r[3], r[2], 0.6) : r[2];
  });
  for (let i = 0; i < (excite ? 16 : 8); i++) {
    const u = (t + hash2(i, 5, 3)) % 1, [x, y] = polar(c, c, 36 * Math.sqrt(hash2(i, 1, 3)), hash2(i, 2, 3) * TAU), z = (2 + hash2(i, 3, 3) * 4) * Math.min(1, u * 2);
    if (u < 0.8) { paint(b, shape.ellipse(x, y, z, z), r[4]); paint(b, shape.sub(shape.ellipse(x, y, z, z), shape.ellipse(x - 0.8, y - 0.8, z, z)), r[2]); dot(b, x - z * 0.4, y - z * 0.5, r[5]); dot(b, x - z * 0.4 + 1, y - z * 0.5, r[5]); } else { for (let q = 0; q < 6; q++) { const [px, py] = polar(x, y, z + (u - 0.8) * 16, (q / 6) * TAU); dot(b, px, py, r[5]); } }
  }
  return b;
}, { fps: excite ? 14 : 8, ...center(108) });

/* ───────────── 등록 ───────────── */

export function registerRules(reg: ArtRegistry): void {
  reg.addAll('prop/rule_', {
    vent: () => still(ventIdle(), center(88)), vent_warn: ventWarn, vent_fire: ventFire,
    crack_0: () => still(iceCrack(0), center(104)), crack_1: () => still(iceCrack(1), center(104)), crack_2: () => animate(4, (t) => iceCrack(2, 0.5 + 0.5 * wave(t)), { fps: 10, ...center(104) }), crack_break: iceBreak,
    sand: sandWind,
    crystal: crystalFull, crystal_hit1: () => still(crystalCracked(1), { ax: 26, ay: 61 }), crystal_hit2: () => still(crystalCracked(2), { ax: 26, ay: 61 }), crystal_broken: () => still(crystalBroken(), { ax: 26, ay: 61 }), crystal_grow: crystalGrow,
    seed_0: () => sprout(0), seed_1: () => sprout(1), seed_2: () => sprout(2),
    gear_cw: () => gearPlate(RAMPS.bronze, 1), gear_ccw: () => gearPlate(kitOf('brass').wall, -1),
    moonlight, moon: redMoon,
    wind: () => windCrystal(false), wind_active: () => windCrystal(true), gust,
    tide: tideFill, tide_edge: tideEdge,
    rod: () => rod('idle'), rod_charged: () => rod('charged'),
    bones: () => bonePile(0), bones_rattle: () => bonePile(1),
    star_mark: starMark, star_fall: starFall, star_shard: starShard, star_crater: () => still(starCrater(), { ax: 36, ay: 34 }),
  });
  for (let i = 0; i < 3; i++) { reg.add(`prop/rule_rift_${i}`, () => rift(i, true)); reg.add(`prop/rule_rift_${i}_closed`, () => rift(i, false)); reg.add(`prop/rule_constellation_${i}`, () => constellation(i)); }
  for (const id of Object.keys(TOME)) { reg.add(`prop/rule_${id}`, () => tomeOpen(id)); reg.add(`prop/rule_${id}_closed`, () => still(tomeClosed(id), { ax: 28, ay: 59 })); }
  for (const el of Object.keys(BREW)) { reg.add(`prop/rule_brew_${el}`, () => brew(el, false)); reg.add(`prop/rule_brew_${el}_shift`, () => brew(el, true)); }
}
