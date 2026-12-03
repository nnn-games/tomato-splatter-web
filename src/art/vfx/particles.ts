// 파티클 조각: 과즙 방울·씨앗·과육·껍질, 파편, 빛 조각, 환경 입자(먼지·불씨·눈·비·모래·꽃가루·재…).
//
// id: vfx/bit/<이름>/<팔레트|->   프레임은 크기 변화·회전·종류다(BITS의 frames 뜻 참고). 기준점은 가운데.
import type { Sprite } from '@/core/contracts';
import { hash2, shape } from '../core';
import type { ArtRegistry } from '../registry';
import { vfxPal } from './palette';
import { BASE, CORE, DEEP, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, sheetSprite, toneMemo, len2 } from './raster';

export interface BitDef {
  size: number; n: number; fps: number; pal: string; extra?: readonly string[];
  /** life 수명에 따라 0→n-1 · spin 돌며 반복 · pick 아무 프레임이나 골라 고정 · loop 반복 */ use: 'life' | 'spin' | 'pick' | 'loop';
  draw: (t: Tones, c: number, i: number, p: number) => void; line?: boolean;
  /** 움직임 권장값: 중력(px/s²), 저항, 흔들림(px), 수명(초), 초기 속력(px/s) */
  move: { g: number; drag: number; sway: number; life: number; speed: number };
}
const M = (g: number, drag: number, sway: number, life: number, speed: number): BitDef['move'] => ({ g, drag, sway, life, speed });
const P4 = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

export const BITS: Readonly<Record<string, BitDef>> = {
  // 과즙
  drop: { size: 9, n: 4, fps: 10, pal: 'splat', use: 'life', line: true, move: M(520, 0.6, 0, 0.6, 150), draw: (t, c, i) => { const r = [2.6, 2.1, 1.6, 1.1][i]; t.ball(c, c, r, r, 0.2); if (r > 1.5) t.set(c - r * 0.5, c - r * 0.6, CORE); } },
  dropBig: { size: 13, n: 4, fps: 10, pal: 'splat', use: 'life', line: true, move: M(480, 0.5, 0, 0.8, 120), draw: (t, c, i) => { const r = [4.6, 4, 3.1, 2][i], w = i % 2 ? 0.5 : -0.4; t.ball(c, c, r + w, r - w, 0.1); t.fill(shape.ellipse(c - r * 0.35, c - r * 0.4, r * 0.28, r * 0.2), CORE); } },
  dropTail: { size: 13, n: 3, fps: 10, pal: 'splat', use: 'life', line: true, move: M(520, 0.4, 0, 0.5, 190), draw: (t, c, i) => { const k = 1 - i * 0.22; t.spike(c + 1, c, c - 6 * k, c, 5 * k, (u) => (u < 0.4 ? BASE : SHADE), 0.05); t.ball(c + 1.5, c, 2.8 * k, 2.6 * k, 0.2); t.set(c + 1, c - 1.4, CORE); } },
  splash: { size: 19, n: 5, fps: 16, pal: 'splat', use: 'life', move: M(0, 1, 0, 0.3, 0), draw: (t, c, i) => { const R = [2, 4.4, 6.4, 7.6, 8.2][i]; if (i < 2) t.fill(shape.ellipse(c, c + 2, R, R * 0.55), BASE); else t.fill(shape.sub(shape.ellipse(c, c + 2, R, R * 0.55), shape.ellipse(c, c + 2, R - 1.8 + i * 0.22, R * 0.55 - 1.3 + i * 0.14)), i < 4 ? BASE : SHADE); for (let k = 0; k < 5; k++) { const a = -Math.PI + (k / 4) * Math.PI, h = [3, 6, 7, 5, 2][i]; if (i < 4) { t.set(c + Math.cos(a) * R, c + 1 + Math.sin(a) * h, LIGHT); t.set(c + Math.cos(a) * R, c + 2 + Math.sin(a) * h, SHADE); } } } },
  seed: { size: 8, n: 4, fps: 12, pal: 'seed', use: 'spin', line: true, move: M(520, 0.4, 0, 0.9, 170), draw: (t, c, i) => { const [x, y] = P4[i]; t.fill(shape.capsule(c - x * 1.3, c - y * 1.3, c + x * 1, c + y * 1, 1.5, 0.9), LIGHT); t.set(c - x * 1.4 - 0.5, c - y * 1.4 - 0.5, SHINE); t.set(c + (y ? 0.8 : 0), c + (x ? 0.8 : 0), BASE); } },
  pulp: { size: 13, n: 4, fps: 8, pal: 'flesh', extra: ['seed'], use: 'pick', line: true, move: M(500, 0.5, 0, 1, 130), draw: (t, c, i) => { const pts = [[[-4, 1], [-1, -4], [3, -3], [4, 2], [0, 4]], [[-4, -2], [1, -4], [4, 0], [2, 4], [-3, 3]], [[-4, 2], [-3, -3], [2, -4], [4, -1], [1, 3]], [[-3, -3], [3, -3], [4, 2], [-1, 4], [-4, 1]]][i]; t.fill(shape.poly(pts.map(([x, y]) => [c + x, c + y] as const)), BASE); t.bevel(2.4, 0.2); t.set(c - 1, c, bank(1, LIGHT)); t.set(c + 1.6, c + 1, bank(1, BASE)); t.set(c, c - 2, SHINE); } },
  skin: { size: 13, n: 4, fps: 8, pal: 'splat', extra: ['flesh'], use: 'spin', line: true, move: M(420, 1.2, 1, 1.1, 120), draw: (t, c, i) => { const a = (i / 4) * TAU; t.fill(shape.sub(shape.ellipse(c, c, 4.6, 4.6), shape.ellipse(c + Math.cos(a) * 2.6, c + Math.sin(a) * 2.6, 4, 4)), (x, y) => (len2(x - c, y - c) > 3.4 ? (x + y < c * 2 ? LIGHT : BASE) : bank(1, LIGHT))); } },
  calyx: { size: 13, n: 4, fps: 8, pal: 'vine', use: 'spin', line: true, move: M(300, 1.6, 4, 1.2, 100), draw: (t, c, i) => { t.fill(shape.star(c, c, 5.2, 1.8, 5, i * 0.31 - 1.57), (x, y) => (x + y < c * 2 - 1 ? LIGHT : x + y < c * 2 + 2 ? BASE : SHADE)); t.set(c, c, DEEP); } },
  leafBit: { size: 9, n: 4, fps: 8, pal: 'vine', use: 'spin', line: true, move: M(90, 2.2, 8, 1.4, 70), draw: (t, c, i) => { const a = (i / 4) * Math.PI; t.spike(c - Math.cos(a) * 3.4, c - Math.sin(a) * 3.4, c + Math.cos(a) * 3.6, c + Math.sin(a) * 3.6, i % 2 ? 3.6 : 4, (_u, s) => (s < 0 ? LIGHT : SHADE), 0.4); } },
  // 파편
  stoneBit: { size: 9, n: 4, fps: 8, pal: 'stone', use: 'pick', line: true, move: M(560, 0.3, 0, 0.9, 140), draw: (t, c, i) => { const q = [3.4, 2.6, 2, 1.5][i]; t.fill(shape.poly([[c - q, c + q * 0.4], [c - q * 0.3, c - q], [c + q, c - q * 0.4], [c + q * 0.5, c + q]]), (x, y) => (x + y < c * 2 - 1 ? LIGHT : x + y < c * 2 + 1.4 ? BASE : SHADE)); } },
  boneBit: { size: 9, n: 4, fps: 10, pal: 'bone', use: 'spin', line: true, move: M(560, 0.3, 0, 0.9, 140), draw: (t, c, i) => { const a = (i / 4) * Math.PI; t.line(c - Math.cos(a) * 2.6, c - Math.sin(a) * 2.6, c + Math.cos(a) * 2.6, c + Math.sin(a) * 2.6, LIGHT); t.set(c - Math.cos(a) * 3, c - Math.sin(a) * 3 + 1, BASE); t.set(c + Math.cos(a) * 2.6, c + Math.sin(a) * 2.6 + 1, SHINE); } },
  iceBit: { size: 9, n: 4, fps: 8, pal: 'cold', use: 'pick', line: true, move: M(520, 0.4, 0, 0.8, 150), draw: (t, c, i) => { const a = i * 0.8; t.spike(c - Math.cos(a) * 3, c - Math.sin(a) * 3, c + Math.cos(a) * 3.8, c + Math.sin(a) * 3.8, 3.4, (u, s) => (u > 0.75 ? CORE : s < 0 ? SHINE : BASE), 0.4); } },
  metalBit: { size: 7, n: 4, fps: 12, pal: 'iron', use: 'spin', line: true, move: M(600, 0.3, 0, 0.7, 180), draw: (t, c, i) => { t.fill(shape.rect(c - 1.5, c - 1 - (i % 2), 3, 2 + (i % 2) * 2), i % 2 ? LIGHT : SHINE); t.set(c + 0.6, c + 0.6, SHADE); } },
  clothBit: { size: 9, n: 4, fps: 8, pal: 'leather', use: 'spin', line: true, move: M(260, 1.6, 4, 1, 90), draw: (t, c, i) => { t.fill(shape.poly([[c - 3, c - 2 + (i % 2)], [c + 2, c - 3], [c + 3, c + 1 - (i % 2)], [c - 1, c + 3]]), (x) => (x < c ? LIGHT : BASE)); } },
  paperBit: { size: 11, n: 4, fps: 8, pal: 'bone', use: 'spin', line: true, move: M(70, 2.4, 10, 1.6, 70), draw: (t, c, i) => { const w = [4, 2.4, 1, 2.4][i]; t.fill(shape.rect(c - w, c - 3.5, w * 2, 7), i === 2 ? BASE : LIGHT); if (w > 2) for (const y of [-2, 0, 2]) t.line(c - w + 1, c + y, c + w - 2, c + y, SHADE); } },
  coinBit: { size: 9, n: 4, fps: 12, pal: 'gold', use: 'spin', line: true, move: M(560, 0.4, 0, 1, 130), draw: (t, c, i) => { const w = [3.4, 2.4, 0.9, 2.4][i]; t.fill(shape.ellipse(c, c, w, 3.4), (x, y) => (x + y < c * 2 - 1.5 ? SHINE : LIGHT)); if (w > 2) t.line(c, c - 1.5, c, c + 1, SHADE); } },
  // 빛 조각
  spark: { size: 11, n: 4, fps: 16, pal: 'physical', use: 'life', move: M(260, 1.2, 0, 0.28, 240), draw: (t, c, i) => { const l = [4.5, 3.6, 2.4, 1][i]; t.line(c - l, c, c + l, c, (u) => (u > 0.55 ? (i < 2 ? CORE : SHINE) : u > 0.25 ? LIGHT : BASE)); if (i === 0) t.set(c + 2, c - 1, SHINE); } },
  glow: { size: 11, n: 5, fps: 12, pal: 'light', use: 'life', move: M(-30, 2, 3, 0.6, 50), draw: (t, c, i) => { if (i < 4) t.glint(c, c, [3, 2, 1, 1][i]); else t.set(c, c, LIGHT); } },
  star: { size: 11, n: 4, fps: 10, pal: 'light', use: 'spin', line: true, move: M(120, 1, 0, 0.8, 110), draw: (t, c, i) => t.fill(shape.star(c, c, 4.6, 2, 5, i * 0.31 - 1.57), (x, y) => (x + y < c * 2 ? CORE : LIGHT)) },
  mote: { size: 5, n: 4, fps: 8, pal: 'light', use: 'life', move: M(-40, 1.5, 4, 0.9, 30), draw: (t, c, i) => { t.set(c, c, [CORE, SHINE, LIGHT, BASE][i]); if (i < 2) for (const [x, y] of P4) t.set(c + x, c + y, BASE | HALF); } },
  arc: { size: 13, n: 4, fps: 20, pal: 'lightning', use: 'pick', move: M(0, 3, 0, 0.16, 40), draw: (t, c, i) => { let x = c - 5, y = c; for (let k = 0; k < 4; k++) { const nx = x + 2.6, ny = c + (hash2(i, k, 4) - 0.5) * 8; t.line(x, y, nx, ny, k % 2 ? SHINE : CORE); x = nx; y = ny; } } },
  flame: { size: 13, n: 5, fps: 12, pal: 'fire', use: 'life', move: M(-120, 2, 4, 0.5, 40), draw: (t, c, i) => { const r = [4, 3.6, 2.9, 2, 1.2][i]; t.spike(c, c + r, c + (i % 2 ? 1 : -1), c - r * 1.7, r * 2, (u) => Math.max(SHADE, (i < 2 ? CORE : i < 3 ? SHINE : LIGHT) - Math.floor(u * 3.4)), 0.35); } },
  puff: { size: 15, n: 5, fps: 12, pal: 'dust', use: 'life', line: true, move: M(-25, 2.6, 2, 0.55, 45), draw: (t, c, i) => { const r = [3, 4.6, 5, 4, 2.4][i]; t.ball(c - r * 0.2, c, r * 0.8, r * 0.72, 0.1); t.ball(c + r * 0.5, c + r * 0.2, r * 0.5, r * 0.46, 0); t.ball(c - r * 0.1, c - r * 0.4, r * 0.5, r * 0.45, 0.4); if (i > 2) t.erase(shape.ellipse(c + r * 0.3, c + r * 0.4, r * 0.5, r * 0.45)); } },
  bubble: { size: 9, n: 4, fps: 8, pal: 'poison', use: 'life', move: M(-60, 2, 5, 0.8, 30), draw: (t, c, i) => { const r = [1.6, 2.4, 3.2, 3.8][i]; if (i < 3) { t.fill(shape.sub(shape.ellipse(c, c, r, r), shape.ellipse(c, c, r - 1, r - 1)), LIGHT); t.set(c - r * 0.5, c - r * 0.5, CORE); t.set(c + r * 0.5, c + r * 0.5, SHADE); } else for (let k = 0; k < 6; k++) t.set(c + Math.cos(k * 1.05) * r, c + Math.sin(k * 1.05) * r, SHINE); } },
  heart: { size: 11, n: 4, fps: 8, pal: 'rose', use: 'life', line: true, move: M(-50, 1.5, 4, 0.9, 30), draw: (t, c, i) => { const k = [1, 1.1, 0.9, 0.6][i]; for (const s of [-1, 1]) t.fill(shape.ellipse(c + s * 1.7 * k, c - 1.2 * k, 2 * k, 1.9 * k), s < 0 ? LIGHT : BASE); t.fill(shape.poly([[c - 3.6 * k, c - 0.6 * k], [c + 3.6 * k, c - 0.6 * k], [c, c + 3.8 * k]]), (x) => (x < c ? LIGHT : BASE)); t.set(c - 2 * k, c - 2 * k, CORE); } },
  ring: { size: 21, n: 5, fps: 16, pal: 'physical', use: 'life', move: M(0, 0, 0, 0.3, 0), draw: (t, c, i) => { const r = [3, 5.6, 7.6, 9, 9.8][i], th = [3, 2.4, 1.8, 1.2, 0.8][i]; t.fill(shape.ring(c, c, r - th, r), i < 2 ? CORE : i < 3 ? SHINE : i < 4 ? LIGHT : BASE); } },
  // 환경
  dustMote: { size: 5, n: 4, fps: 4, pal: 'dust', use: 'loop', move: M(0, 0.2, 10, 5, 8), draw: (t, c, i) => { t.set(c, c, [LIGHT, SHINE, LIGHT, BASE][i]); if (i === 1) t.set(c + 1, c, BASE | HALF); } },
  ember: { size: 5, n: 4, fps: 8, pal: 'fire', use: 'loop', move: M(-18, 0.3, 14, 3, 14), draw: (t, c, i) => { t.set(c, c, [SHINE, LIGHT, BASE, LIGHT][i]); if (i < 2) { t.set(c, c + 1, SHADE); if (i === 0) t.set(c - 1, c, SHADE | HALF); } } },
  snow: { size: 5, n: 4, fps: 4, pal: 'snow', use: 'pick', move: M(0, 0, 12, 6, 22), draw: (t, c, i) => { t.set(c, c, CORE); if (i === 1) for (const [x, y] of P4) t.set(c + x, c + y, LIGHT); if (i === 2) { t.set(c + 1, c, SHINE); t.set(c, c + 1, SHINE); t.set(c + 1, c + 1, LIGHT); } if (i === 3) t.set(c - 1, c, LIGHT | HALF); } },
  rain: { size: 15, n: 3, fps: 1, pal: 'water', use: 'pick', move: M(0, 0, 0, 0.7, 320), draw: (t, c, i) => { const l = [5, 7, 4][i]; t.line(c + 1.6, c - l, c - 1.6, c + l, (u) => (u > 0.7 ? SHINE | HALF : u > 0.3 ? LIGHT | HALF : BASE | HALF)); } },
  rainSplash: { size: 11, n: 4, fps: 14, pal: 'water', use: 'life', move: M(0, 0, 0, 0.28, 0), draw: (t, c, i) => { const r = [1, 2.4, 3.8, 4.8][i]; for (let k = 0; k < 16; k++) if (i < 3 || k % 2) t.set(c + Math.cos(k * 0.393) * r, c + 2 + Math.sin(k * 0.393) * r * 0.45, i < 2 ? SHINE : LIGHT | HALF); if (i < 2) { t.set(c - 2 - i, c - i, SHINE); t.set(c + 2 + i, c - 1 - i, SHINE); } } },
  sandGrain: { size: 11, n: 4, fps: 8, pal: 'sand', use: 'pick', move: M(0, 0, 6, 1.4, 190), draw: (t, c, i) => { const l = [3, 4, 1, 2][i]; t.line(c - l, c, c + l, c, (u) => (u > 0.6 ? SHINE : u > 0.3 ? LIGHT : BASE | HALF)); } },
  pollen: { size: 7, n: 4, fps: 5, pal: 'seed', use: 'loop', move: M(-3, 0.3, 16, 6, 10), draw: (t, c, i) => { t.set(c, c, SHINE); for (const [x, y] of P4) if ((x + y + i) % 2 === 0 || i === 1) t.set(c + x, c + y, LIGHT | HALF); if (i === 2) t.set(c + 1, c - 1, BASE); } },
  ash: { size: 5, n: 4, fps: 6, pal: 'smoke', use: 'spin', move: M(6, 0.4, 14, 5, 12), draw: (t, c, i) => { t.set(c, c, i % 2 ? SHADE : BASE); t.set(c + (i < 2 ? 1 : 0), c + (i < 2 ? 0 : 1), DEEP); if (i === 3) t.set(c - 1, c, LIGHT); } },
  petal: { size: 7, n: 4, fps: 6, pal: 'rose', use: 'spin', move: M(10, 0.6, 18, 5, 16), draw: (t, c, i) => { t.fill(shape.ellipse(c, c, [2.4, 1.6, 2.2, 1.2][i], [1.4, 1.8, 1, 2][i]), (x) => (x < c ? LIGHT : BASE)); t.set(c - 1, c - 0.6, SHINE); } },
  firefly: { size: 9, n: 6, fps: 6, pal: 'poison', use: 'loop', move: M(0, 0.4, 20, 6, 12), draw: (t, c, i) => { const g = [0, 1, 2, 3, 2, 1][i]; if (g > 1) t.fill(shape.ellipse(c, c, g + 0.6, g + 0.6), SHADE | HALF); if (g > 0) t.set(c, c, g > 1 ? CORE : LIGHT); if (g === 3) for (const [x, y] of P4) t.set(c + x, c + y, LIGHT); if (g === 0) t.set(c, c, DEEP); } },
  // 안개 결: 불투명한 1px 가로 물결 두 줄(반투명 디더 덩어리는 바닥 전체를 흐린 필터처럼 덮었다). 수명을 줄여 화면에 떠 있는 수도 줄인다
  mist: { size: 31, n: 3, fps: 1, pal: 'smoke', use: 'pick', move: M(0, 0, 4, 4, 10), draw: (t, c, i) => { const L = [22, 18, 26][i]; for (const [dy, dx, l, top] of [[-1, 0, L, true], [2, 5 + i, Math.round(L * 0.55), false]] as const) { const x0 = Math.round(c - L / 2 + dx); for (let x = 0; x < l; x++) t.set(x0 + x, c + dy + Math.round(Math.sin((x + i * 3 + (top ? 0 : 4)) / 3.2) * 1.1), top ? (x > l * 0.3 && x < l * 0.75 ? CORE : SHINE) : LIGHT); } } },
  starTwinkle: { size: 9, n: 6, fps: 6, pal: 'moon', use: 'loop', move: M(0, 0, 0, 4, 0), draw: (t, c, i) => { const s = [0, 0, 1, 2, 3, 1][i]; t.glint(c, c, s); } },
  windLine: { size: 33, n: 4, fps: 10, pal: 'wind', use: 'life', move: M(0, 0, 0, 0.5, 260), draw: (t, c, i) => { const x0 = c - 14 + i * 2, l = [10, 22, 20, 9][i]; for (let x = 0; x < l; x++) t.set(x0 + x + i * 3, c + Math.sin((x + i * 4) / 5) * 1.6, x > l * 0.7 ? SHINE : x > l * 0.3 ? LIGHT : BASE | HALF); } },
};

export function bitSprite(name: string, pal = '-'): Sprite {
  const d = BITS[name] ?? BITS.spark;
  const sheet = toneMemo(`bit/${name}`, () => ({ frames: Array.from({ length: d.n }, (_, i) => { const t = new Tones(d.size, d.size); d.draw(t, d.size / 2, i, i / d.n); return d.line ? t.outline(LINE) : t; }), ax: Math.floor(d.size / 2), ay: Math.floor(d.size / 2) }));
  return sheetSprite(sheet, [pal === '-' ? d.pal : pal, ...(d.extra ?? [])].map(vfxPal), { fps: d.fps, loop: d.use === 'loop' || d.use === 'spin' });
}
/** 전장 분위기 → 떠다닐 입자. 모르면 먼지. */
export const AMBIENT: Readonly<Record<string, readonly string[]>> = {
  dust: ['dustMote'], ember: ['ember', 'ash'], ash: ['ash', 'ember'], snow: ['snow', 'mist'], rain: ['rain', 'rainSplash'], sand: ['sandGrain', 'dustMote'], pollen: ['pollen', 'leafBit'], petal: ['petal', 'pollen'], night: ['firefly', 'starTwinkle'], wind: ['windLine', 'leafBit'], fog: ['mist', 'dustMote'], star: ['starTwinkle', 'mote'], page: ['paperBit', 'dustMote'],
};
export function registerParticles(reg: ArtRegistry): void {
  reg.prefix('vfx/bit/', (rest) => { const [n, pal] = rest.split('/'); return bitSprite(n, pal); }, { match: (r) => r.split('/')[0] in BITS, ids: () => [...Object.keys(BITS).map((n) => `${n}/-`), 'drop/8a4fd0', 'spark/fire'] });
}
