// 투사체와 하늘에서 떨어지는 것들. 오른쪽을 보는 그림을 칸 버퍼로 그리고, 방향형은 24방향, 회전형은 8프레임으로 돌린다.
//
// id: vfx/proj/<이름>/<팔레트>[/r<몸 반지름px>d<방향>]. 기본 반지름은 표의 r. 팔레트 '-'는 이름의 기본 팔레트.
import type { Sprite } from '@/core/contracts';
import { glow, hash2, outline, rotate, shape, strokeShape, type PixelBuf } from '../core';
import { sprite, type ArtRegistry } from '../registry';
import { vfxPal } from './palette';
import { BASE, CORE, DEEP, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, len2 } from './raster';
import { DIRS, dirAngle, parseParams } from './slash';

/** dir 진행 방향으로 돈다 · spin 스스로 돈다 · up 늘 똑바로 선다 */
export type ProjMode = 'dir' | 'spin' | 'up';
interface Ctx { t: Tones; /** 가운데 */ c: number; /** 크기 배율(1 = 기본 반지름) */ k: number; /** 프레임 */ i: number; /** 0~1 반복 위상 */ p: number }
export interface ProjDef {
  /** 기본 몸 반지름(픽셀) */ r: number; /** 캔버스 반폭 ÷ r */ pad: number; mode: ProjMode; frames: number; fps: number; pal: string; /** 은행 1~3 팔레트 */ extra?: readonly string[];
  draw: (x: Ctx) => void; /** 후광 반지름 */ glow?: number; /** 외곽선 없음(빛·가스) */ bare?: boolean;
}
const wave = (p: number, o = 0): number => Math.sin((p + o) * TAU);

/** 빛나는 구슬 몸: 심과 테두리 */
const orb = ({ t, c, k, p }: Ctx, r: number): void => {
  const q = r * k * (1 + wave(p) * 0.06);
  t.hot(c, c, q, q, [0.42, 0.62, 0.8, 1], CORE);
  t.fill(shape.sub(shape.ellipse(c, c, q, q), shape.ellipse(c - q * 0.12, c - q * 0.12, q * 0.86, q * 0.86)), BASE, 'atop');
  for (let j = 0; j < 2; j++) for (let m = 0; m < 9; m++) { const a = p * TAU + j * Math.PI + m * 0.22, r2 = q * (0.82 - m * 0.05); t.set(c + Math.cos(a) * r2, c + Math.sin(a) * r2, m < 4 ? CORE : SHINE); }
};
/** 뒤로 흘리는 불꼬리 */
const tail = ({ t, c, k, i }: Ctx, r: number, len: number, n: number, tones: readonly number[] = [LIGHT, BASE, SHADE]): void => {
  for (let j = 0; j < n; j++) {
    const s = ((j + 0.5) / n - 0.5) * 1.7 * r * k, l = len * k * (0.6 + hash2(j, i, 4) * 0.55) * (1 - Math.abs(s) / (r * k * 2.2));
    t.spike(c - r * k * 0.1, c + s * 0.8, c - r * k * 0.4 - l, c + s * 0.55 + (hash2(i, j, 7) - 0.5) * 2, r * k * 0.95, (u) => tones[Math.min(tones.length - 1, Math.floor(u * tones.length * 1.05))]);
  }
};
const facet = (u: number, sd: number): number => (u > 0.82 ? CORE : sd < -0.35 ? SHINE : sd < 0.05 ? LIGHT : sd < 0.55 ? BASE : SHADE);

export const PROJ: Readonly<Record<string, ProjDef>> = {
  blade: { r: 8, pad: 1.6, mode: 'dir', frames: 2, fps: 16, pal: 'physical', glow: 1, draw: ({ t, c, k, i }) => {
    const R = 8 * k;
    t.each((x, y) => { const f = x - c, s = (y - c) / R; if (Math.abs(s) > 1) return 0; const fr = Math.sqrt(1 - s * s) * R * 1.05 - R * 0.35, th = (1 - s * s) * R * 0.55, rho = fr - f; return rho < 0 || rho > th ? 0 : rho < th * 0.28 ? CORE : rho < th * 0.5 ? SHINE : rho < th * 0.75 ? LIGHT : BASE; });
    for (const [s, l] of [[-0.35, 7], [0.2, 9], [0.5, 5]] as const) t.line(c - R * 0.15, c + s * R, c - R * 0.15 - l * k * (i ? 0.75 : 1), c + s * R, (u) => (u < 0.4 ? BASE : SHADE), 'under');
  } },
  fireball: { r: 7, pad: 3, mode: 'dir', frames: 4, fps: 12, pal: 'fire', glow: 2, draw: (x) => {
    tail(x, 7, 15, 5); const { t, c, k } = x; t.hot(c, c, 7 * k, 6.6 * k, [0.4, 0.62, 0.82, 1]);
    for (let j = 0; j < 3; j++) { const q = (x.p + j / 3) % 1; t.max(c - (6 + q * 13) * k, c + (j - 1) * 4 * k + wave(q, j) * 1.5, q < 0.5 ? SHINE : BASE); }
  } },
  orb: { r: 6, pad: 1.9, mode: 'up', frames: 4, fps: 10, pal: 'lightning', glow: 2, draw: (x) => {
    orb(x, 6); const { t, c, k, p } = x;
    for (let j = 0; j < 3; j++) { const a = p * TAU + (j * TAU) / 3, r = 8.5 * k; t.max(c + Math.cos(a) * r, c + Math.sin(a) * r * 0.6, SHINE); t.max(c + Math.cos(a - 0.3) * r, c + Math.sin(a - 0.3) * r * 0.6, BASE); }
  } },
  emberOrb: { r: 6, pad: 2, mode: 'up', frames: 4, fps: 10, pal: 'fire', glow: 2, draw: ({ t, c, k, p, i }) => {
    for (let j = 0; j < 7; j++) { const a = (j / 7) * TAU + p * 0.9, l = (8 + hash2(j, i, 3) * 3) * k; t.spike(c + Math.cos(a) * 4 * k, c + Math.sin(a) * 4 * k, c + Math.cos(a + 0.35) * l, c + Math.sin(a + 0.35) * l - 1, 5 * k, (u) => (u < 0.45 ? LIGHT : u < 0.75 ? BASE : SHADE)); }
    t.hot(c, c, 5.6 * k, 5.6 * k, [0.36, 0.6, 0.82, 1]);
  } },
  icicle: { r: 6, pad: 2.1, mode: 'dir', frames: 2, fps: 6, pal: 'cold', glow: 1, draw: ({ t, c, k, i }) => {
    t.spike(c - 9 * k, c, c + 11 * k, c, 9 * k, facet, 0.4);
    t.spike(c - 8 * k, c - 1 * k, c - 1 * k, c - 5.4 * k, 4 * k, facet, 0.2, 'under'); t.spike(c - 8 * k, c + 1 * k, c - 2 * k, c + 5 * k, 4 * k, (u, s) => Math.max(DEEP, facet(u, s) - 1), 0.2, 'under');
    t.glint(c + (i ? 2 : -3) * k, c - 1.5 * k, i ? 1 : 2);
  } },
  iceNeedle: { r: 4, pad: 3.4, mode: 'dir', frames: 2, fps: 8, pal: 'cold', glow: 1, draw: ({ t, c, k, i }) => {
    t.spike(c - 9 * k, c, c + 11 * k, c, 4.6 * k, facet, 0.3);
    for (const s of [-1, 1]) t.line(c - 5 * k, c + s * 2.5 * k, c - (9 + i * 2) * k, c + s * 2.5 * k, SHADE, 'under');
  } },
  shard: { r: 6, pad: 1.9, mode: 'dir', frames: 2, fps: 8, pal: 'crystal', glow: 1, draw: ({ t, c, k, i }) => {
    t.fill(shape.poly([[c - 7 * k, c + 1 * k], [c - 1 * k, c - 5 * k], [c + 9 * k, c], [c, c + 4.6 * k]]), BASE);
    t.fill(shape.poly([[c - 7 * k, c + 1 * k], [c - 1 * k, c - 5 * k], [c + 9 * k, c], [c - 1 * k, c - 0.6 * k]]), LIGHT);
    t.fill(shape.poly([[c - 1 * k, c - 5 * k], [c + 9 * k, c], [c + 1 * k, c - 2 * k]]), SHINE);
    t.fill(shape.poly([[c - 1 * k, c - 0.6 * k], [c + 9 * k, c], [c, c + 4.6 * k]]), SHADE);
    t.glint(c + (i ? 4 : 0) * k, c - 2 * k, 1);
  } },
  spark: { r: 6, pad: 2.2, mode: 'dir', frames: 4, fps: 18, pal: 'lightning', glow: 2, draw: ({ t, c, k, i }) => {
    for (let j = 0; j < 4; j++) { let x = c, y = c; const a0 = Math.PI + (j - 1.5) * 0.75; for (let s = 0; s < 3; s++) { const a = a0 + (hash2(j * 5 + s, i, 3) - 0.5) * 2, l = (3.6 - s * 0.5) * k, nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l; t.line(x, y, nx, ny, s === 0 ? SHINE : s === 1 ? LIGHT : BASE, 'max'); x = nx; y = ny; } }
    t.spike(c - 2 * k, c, c + 8 * k, c, 6 * k, (u) => (u < 0.6 ? CORE : SHINE), 0.3);
    t.hot(c, c, 4.4 * k, 4.4 * k, [0.55, 0.8, 1]);
  } },
  seed: { r: 5, pad: 1.8, mode: 'dir', frames: 2, fps: 8, pal: 'seed', draw: ({ t, c, k, i }) => {
    t.fill(shape.poly([[c - 6 * k, c - 1.6 * k], [c - 2 * k, c - 4 * k], [c + 3 * k, c - 2.6 * k], [c + 6.5 * k, c], [c + 3 * k, c + 2.6 * k], [c - 2 * k, c + 4 * k], [c - 6 * k, c + 1.6 * k]]), (_x, y) => (y < c - 2 * k ? SHINE : y < c - 0.2 ? LIGHT : y < c + 2 * k ? BASE : SHADE));
    t.line(c - 4 * k, c, c + 3 * k, c, SHADE); t.line(c - 8 * k, c - i, c - (10 + i) * k, c - i, SHADE, 'under');
  } },
  thorn: { r: 5, pad: 2.6, mode: 'dir', frames: 2, fps: 8, pal: 'vine', draw: ({ t, c, k, i }) => {
    t.spike(c - 8 * k, c, c + 11 * k, c, 6 * k, (u, s) => (u > 0.75 ? SHINE : s < -0.2 ? LIGHT : s < 0.4 ? BASE : SHADE), 0.18);
    t.spike(c - 3 * k, c, c - 8 * k, c - 5 * k, 3 * k, LIGHT, 0, 'under'); t.spike(c - 1 * k, c, c - 6 * k, c + 5 * k, 3 * k, SHADE, 0, 'under');
    t.line(c - 9 * k, c + (i ? 1 : -1), c - 12 * k, c + (i ? 2 : -2), SHADE, 'under');
  } },
  bubble: { r: 7, pad: 1.5, mode: 'up', frames: 4, fps: 6, pal: 'water', bare: true, draw: ({ t, c, k, p }) => {
    const rx = (7 + wave(p) * 0.5) * k, ry = (7 - wave(p) * 0.5) * k;
    t.fill(shape.ellipse(c, c, rx, ry), BASE | HALF);
    t.fill(shape.sub(shape.ellipse(c, c, rx, ry), shape.ellipse(c, c, rx - 1.1, ry - 1.1)), (x, y) => (x + y < c * 2 - 2 ? SHINE : x + y > c * 2 + 5 * k ? SHADE : LIGHT));
    t.fill(shape.sector(c, c, rx - 3.2 * k, rx - 2 * k, 3.4, 4.6), CORE); t.set(c + 2.5 * k, c + 3 * k, SHINE); t.set(c + 3.5 * k, c + 2 * k, LIGHT);
  } },
  gear: { r: 8, pad: 1.5, mode: 'spin', frames: 8, fps: 14, pal: 'darkIron', draw: ({ t, c, k }) => {
    const R = 8 * k;
    for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU; t.fill(shape.capsule(c + Math.cos(a) * R * 0.6, c + Math.sin(a) * R * 0.6, c + Math.cos(a) * R, c + Math.sin(a) * R, 1.5 * k, 1.2 * k), BASE); }
    t.fill(shape.ellipse(c, c, R * 0.78, R * 0.78), BASE); t.bevel(2.2 * k); t.fill(shape.ring(c, c, R * 0.34, R * 0.5), SHADE, 'atop'); t.erase(shape.ellipse(c, c, R * 0.26, R * 0.26)); t.glint(c - R * 0.4, c - R * 0.45, 0);
  } },
  page: { r: 7, pad: 1.7, mode: 'spin', frames: 8, fps: 12, pal: 'bone', draw: ({ t, c, k, p }) => {
    // 펄럭이는 종이 한 장
    const w = 6.4 * k, h = 7.4 * k, bend = wave(p) * 2 * k;
    t.fill(shape.poly([[c - w, c - h * 0.9], [c, c - h - bend * 0.4], [c + w, c - h * 0.8], [c + w * 0.92 + bend * 0.3, c + h * 0.9], [c, c + h + bend * 0.4], [c - w * 0.92, c + h * 0.85]]), (x) => (x < c - w * 0.5 ? SHINE : x < c + w * 0.45 ? LIGHT : BASE));
    for (let j = 0; j < 4; j++) t.line(c - w * 0.55, c - h * 0.5 + j * 3.1 * k, c + w * (j === 3 ? 0.05 : 0.5), c - h * 0.5 + j * 3.1 * k, SHADE, 'atop');
    t.fill(shape.poly([[c + w * 0.3, c + h], [c + w, c + h * 0.2], [c + w * 1.05, c + h]]), DEEP, 'atop');
  } },
  star: { r: 8, pad: 1.5, mode: 'spin', frames: 8, fps: 12, pal: 'light', glow: 2, draw: ({ t, c, k }) => {
    const R = 8.6 * k;
    t.fill(shape.star(c, c, R, R * 0.46, 5), (x, y) => { const a = Math.atan2(y - c, x - c) + Math.PI / 2, f = ((((a / TAU) * 5) % 1) + 1) % 1; return f < 0.5 ? (len2(x - c, y - c) > R * 0.5 ? BASE : LIGHT) : SHINE; });
    t.hot(c, c, R * 0.26, R * 0.26, [0.7, 1]);
  } },
  bone: { r: 7, pad: 1.7, mode: 'spin', frames: 8, fps: 14, pal: 'bone', draw: ({ t, c, k }) => {
    t.fill(shape.capsule(c - 6 * k, c, c + 6 * k, c, 1.9 * k), BASE);
    for (const s of [-1, 1]) for (const q of [-1, 1]) t.fill(shape.ellipse(c + s * 7 * k, c + q * 2.1 * k, 2.6 * k, 2.4 * k), BASE);
    t.bevel(2.4 * k, 0.4); t.line(c - 1 * k, c + 1, c + 3 * k, c + 1, SHADE, 'atop');
  } },
  ray: { r: 7, pad: 2.4, mode: 'dir', frames: 2, fps: 20, pal: 'light', glow: 2, draw: ({ t, c, k, i }) => {
    t.spike(c - 15 * k, c, c + 12 * k, c, (9 + i) * k, (u, s) => (Math.abs(s) < 0.35 ? CORE : Math.abs(s) < 0.6 ? SHINE : u > 0.7 ? LIGHT : BASE), 0.62); t.glint(c + 5 * k, c, 3 + i);
  } },
  juice: { r: 6, pad: 2, mode: 'dir', frames: 4, fps: 10, pal: 'splat', draw: ({ t, c, k, p }) => {
    const q = wave(p) * 0.6 * k;
    t.fill(shape.ellipse(c + 1 * k, c, 6 * k + q, 5.6 * k - q), BASE); t.spike(c + 1 * k, c, c - 10 * k, c + q, 9 * k, BASE); t.fill(shape.ellipse(c - 9 * k - q, c + 2 * k, 1.5 * k, 1.4 * k), BASE); t.bevel(3 * k);
    t.fill(shape.ellipse(c + 0.5 * k, c - 2.4 * k, 1.8 * k, 1.1 * k), CORE, 'atop');
  } },
  vine: { r: 6, pad: 2.6, mode: 'dir', frames: 4, fps: 12, pal: 'vine', draw: ({ t, c, k, p }) => {
    const pts: [number, number][] = Array.from({ length: 5 }, (_, j) => [c + (-14 + j * 5.6) * k, c + wave(p, j * 0.24) * (4.6 - j * 0.7) * k]);
    for (let j = 1; j < 5; j++) t.fill(shape.capsule(pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], (2.5 - j * 0.3) * k, (2.2 - j * 0.3) * k), BASE);
    t.bevel(1.8 * k);
    for (let j = 0; j < 4; j++) { const [x, yy] = pts[j], s = j % 2 ? 1 : -1; t.spike(x, yy + s * k, x - 3 * k, yy + s * 5.4 * k, 2.6 * k, s < 0 ? SHINE : SHADE, 0, 'over'); }
    const [tx, ty] = pts[4]; t.spike(tx - 2 * k, ty, tx + 6 * k, ty - 1, 5.6 * k, (u, s) => (u > 0.75 ? CORE : s < 0 ? SHINE : BASE), 0.3, 'over');
  } },
  spirit: { r: 8, pad: 2, mode: 'dir', frames: 2, fps: 10, pal: 'physical', glow: 2, draw: ({ t, c, k, i }) => {
    t.spike(c - 4 * k, c, c + 14 * k, c, 6.4 * k, (u, s) => (Math.abs(s) < 0.2 ? CORE : s < 0 ? SHINE : u > 0.8 ? LIGHT : BASE), 0.12);
    t.fill(shape.capsule(c - 4 * k, c - 4.4 * k, c - 4 * k, c + 4.4 * k, 1.2 * k), LIGHT); t.fill(shape.capsule(c - 5 * k, c, c - 10 * k, c, 1.2 * k), SHADE); t.fill(shape.ellipse(c - 11 * k, c, 1.6 * k, 1.6 * k), LIGHT);
    for (const s of [-1, 1]) t.line(c - 6 * k, c + s * 3 * k, c - (12 + i * 2) * k, c + s * 3 * k, BASE | HALF, 'under');
  } },
  meteor: { r: 10, pad: 2.6, mode: 'dir', frames: 4, fps: 14, pal: 'fire', extra: ['lava', 'darkStone'], glow: 2, draw: (x) => {
    tail(x, 9, 17, 6, [SHINE, LIGHT, BASE, SHADE]); const { t, c, k } = x;
    t.hot(c + 1 * k, c, 11 * k, 10 * k, [0.8, 0.9, 1], LIGHT);
    t.fill(shape.poly([[c - 6 * k, c - 5 * k], [c - 1 * k, c - 8 * k], [c + 6 * k, c - 6 * k], [c + 9 * k, c], [c + 6 * k, c + 6 * k], [c - 1 * k, c + 7 * k], [c - 7 * k, c + 3 * k]]), bank(2, BASE));
    for (const [a, b, r] of [[1, -2, 4.4], [3, 2, 3]] as const) t.fill(shape.ellipse(c + a * k, c + b * k, r * k, r * k * 0.8), bank(2, LIGHT), 'atop');
    for (const [a, b, r] of [[-3, 2, 2.4], [5, -3, 1.8], [2, 4, 1.6]] as const) { t.fill(shape.ellipse(c + a * k, c + b * k, r * k, r * k), bank(2, DEEP)); t.set(c + a * k, c + b * k, SHINE); }
    t.line(c - 4 * k, c - 3 * k, c + 3 * k, c, LIGHT); t.line(c + 3 * k, c, c + 5 * k, c + 4 * k, BASE);
  } },
  axe: { r: 9, pad: 1.6, mode: 'spin', frames: 8, fps: 18, pal: 'iron', extra: ['wood'], draw: ({ t, c, k }) => {
    t.fill(shape.capsule(c - 9 * k, c + 2 * k, c + 8 * k, c + 2 * k, 1.5 * k), (_x, y) => bank(1, y < c + 2 * k ? LIGHT : SHADE));
    t.fill(shape.poly([[c + 2 * k, c + 4 * k], [c + 1 * k, c - 2 * k], [c - 2 * k, c - 8 * k], [c + 6 * k, c - 9.5 * k], [c + 11 * k, c - 5 * k], [c + 8 * k, c], [c + 8 * k, c + 4 * k]]), (_x, y) => (y < c - 6.5 * k ? SHINE : y < c - 4 * k ? LIGHT : y < c ? BASE : SHADE));
    t.line(c - 1 * k, c - 8 * k, c + 9 * k, c - 7 * k, CORE, 'atop');
  } },
  moonAxe: { r: 10, pad: 1.5, mode: 'spin', frames: 8, fps: 18, pal: 'moon', glow: 2, draw: ({ t, c, k }) => {
    const R = 10 * k;
    for (const s of [-1, 1]) t.fill(shape.sub(shape.ellipse(c, c + s * R * 0.28, R * 0.92, R * 0.72), shape.ellipse(c, c - s * R * 0.12, R * 0.86, R * 0.7)), (x, y) => { const d = len2((x - c) / (R * 0.92), (y - c - s * R * 0.28) / (R * 0.72)); return d > 0.88 ? CORE : d > 0.76 ? SHINE : d > 0.62 ? LIGHT : BASE; });
    t.fill(shape.capsule(c, c - R * 0.5, c, c + R * 0.5, 1.4 * k), SHADE); t.hot(c, c, 2.6 * k, 2.6 * k, [0.6, 1]);
  } },
  tornadoAxe: { r: 10, pad: 1.6, mode: 'spin', frames: 8, fps: 22, pal: 'wind', extra: ['iron'], draw: ({ t, c, k, i }) => {
    const R = 10 * k;
    for (let j = 0; j < 3; j++) for (let q = 0; q < 26; q++) { const a = (j * TAU) / 3 + q * 0.07 + i * 0.3, r = R * (0.9 - q * 0.012); t.set(c + Math.cos(a) * r, c + Math.sin(a) * r, q < 6 ? SHADE : q < 14 ? BASE : q < 21 ? LIGHT : SHINE); }
    for (const s of [-1, 1]) t.fill(shape.poly([[c, c], [c + s * R * 0.62, c - s * R * 0.4], [c + s * R * 0.7, c + s * R * 0.3]]), bank(1, s < 0 ? SHINE : BASE));
    t.fill(shape.ellipse(c, c, 2 * k, 2 * k), bank(1, LIGHT));
  } },
  wave: { r: 9, pad: 1.9, mode: 'dir', frames: 4, fps: 10, pal: 'water', draw: ({ t, c, k, i }) => {
    const R = 10 * k;
    t.each((x, y) => { const f = x - c, s = (y - c) / R; if (Math.abs(s) > 1) return 0; const lobe = Math.abs(Math.sin(s * 5 + i * 0.8)), fr = (1 - s * s) * R * 0.8 + lobe * 1.6 - R * 0.2, rho = fr - f, th = R * 0.95 * Math.sqrt(1 - s * s); return rho < 0 || rho > th ? 0 : rho < 2 + lobe ? (rho < 1 ? CORE : SHINE) : rho < 4 ? LIGHT : rho < th * 0.65 ? BASE : SHADE; });
    t.set(c + R * 0.8, c - 3 * k + i, SHINE); t.set(c + R * 0.9, c + 3 * k - i, LIGHT);
  } },
  leaf: { r: 6, pad: 1.8, mode: 'spin', frames: 8, fps: 10, pal: 'vine', draw: ({ t, c, k }) => {
    t.fill(shape.and(shape.ellipse(c, c - 3.2 * k, 8.4 * k, 7 * k), shape.ellipse(c, c + 3.2 * k, 8.4 * k, 7 * k)), (_x, y) => (y < c - 0.5 ? LIGHT : SHADE));
    t.line(c - 10 * k, c, c + 6 * k, c, DEEP); for (let j = 0; j < 3; j++) t.line(c + (-3 + j * 3) * k, c, c + (-1 + j * 3) * k, c - 3 * k, SHINE, 'atop');
  } },
  feather: { r: 6, pad: 2, mode: 'dir', frames: 2, fps: 8, pal: 'snow', draw: ({ t, c, k, i }) => {
    t.fill(shape.and(shape.ellipse(c + 1 * k, c - 4 * k, 11 * k, 7.6 * k), shape.ellipse(c + 1 * k, c + 4 * k, 11 * k, 7.6 * k)), (_x, y) => (y < c - 1 * k ? SHINE : y < c ? LIGHT : BASE));
    t.line(c - 12 * k, c, c + 9 * k, c, SHADE); t.erase(shape.poly([[c + 1 * k, c - 4 * k], [c + (3 + i) * k, c - 1.4 * k], [c + 4 * k, c - 4 * k]])); t.erase(shape.poly([[c - 3 * k, c + 4 * k], [c - 1 * k, c + 1.4 * k], [c, c + 4 * k]]));
  } },
  bat: { r: 8, pad: 1.8, mode: 'up', frames: 4, fps: 12, pal: 'dark', extra: ['fire'], draw: ({ t, c, k, i }) => {
    const up = [-1, 0.1, 1, 0.1][i] * 5 * k;
    for (const s of [-1, 1]) { t.fill(shape.poly([[c, c - 1 * k], [c + s * 5 * k, c - 3 * k - up * 0.7], [c + s * 12 * k, c - 1 * k - up], [c + s * 9 * k, c + 2 * k - up * 0.4], [c + s * 7 * k, c + 1 * k], [c + s * 4 * k, c + 4 * k], [c, c + 2 * k]]), s < 0 ? BASE : SHADE); t.line(c, c - 1, c + s * 11 * k, c - 1 * k - up, LIGHT, 'atop'); }
    t.ball(c, c, 3.6 * k, 4 * k); for (const s of [-1, 1]) { t.spike(c + s * 2 * k, c - 2 * k, c + s * 3.2 * k, c - 7 * k, 2.6 * k, BASE, 0, 'over'); t.set(c + s * 1.6 * k, c - 0.5 * k, bank(1, LIGHT)); }
  } },
  coin: { r: 6, pad: 1.6, mode: 'up', frames: 6, fps: 12, pal: 'gold', draw: ({ t, c, k, i }) => {
    const w = Math.abs(Math.cos((i / 6) * Math.PI)) * 6 * k;
    t.fill(shape.ellipse(c + 1, c, Math.max(1.4, w), 6 * k), SHADE); t.fill(shape.ellipse(c, c, Math.max(1.2, w), 6 * k), (x, y) => (len2((x - c) / Math.max(1, w), (y - c) / (6 * k)) > 0.74 ? (x + y < c * 2 ? SHINE : BASE) : LIGHT));
    if (w > 3 * k) { t.fill(shape.rect(c - 0.8 * k, c - 3 * k, 1.8 * k, 6 * k), SHADE, 'atop'); t.set(c - w * 0.5, c - 3 * k, CORE); }
  } },
  snowball: { r: 7, pad: 1.8, mode: 'spin', frames: 8, fps: 12, pal: 'snow', draw: ({ t, c, k }) => {
    t.fill(shape.blob(c, c, 7 * k, 7 * k, 6, 0.05), BASE); t.bevel(5 * k, 0.5); for (const [a, b] of [[3, 2], [-2, 3], [1, -4]]) t.fill(shape.ellipse(c + a * k, c + b * k, 1.3 * k, 1 * k), BASE, 'atop');
    t.set(c - 9 * k, c + 3, SHINE); t.set(c + 8 * k, c - 5 * k, LIGHT);
  } },
  smoke: { r: 8, pad: 1.7, mode: 'up', frames: 4, fps: 8, pal: 'smoke', draw: ({ t, c, k, p }) => {
    for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + p * TAU * 0.2, r = (4.4 + wave(p, j / 5) * 0.8) * k; t.ball(c + Math.cos(a) * 4 * k, c + Math.sin(a) * 3.6 * k, r, r * 0.95); }
    t.ball(c - 1 * k, c - 1 * k, 4.6 * k, 4.4 * k, 0.4);
  } },
  ghost: { r: 8, pad: 1.8, mode: 'up', frames: 4, fps: 8, pal: 'moon', extra: ['ink'], glow: 2, draw: ({ t, c, k, p }) => {
    t.fill(shape.ellipse(c, c - 1 * k, 7 * k, 7 * k), BASE); for (let j = 0; j < 3; j++) { const x = c + (j - 1) * 4.4 * k; t.spike(x, c + 2 * k, x + wave(p, j / 3) * 2 * k, c + (9 + wave(p, j / 2)) * k, 5.4 * k, BASE); }
    t.bevel(4 * k, 0.7); for (const s of [-1, 1]) t.fill(shape.ellipse(c + s * 2.7 * k, c - 1.6 * k, 1.5 * k, 2.1 * k), bank(1, LINE)); t.fill(shape.ellipse(c, c + 2.6 * k, 1.8 * k, 1.3 * k), bank(1, LINE));
  } },
  glass: { r: 6, pad: 1.9, mode: 'spin', frames: 8, fps: 12, pal: 'snow', draw: ({ t, c, k }) => {
    t.fill(shape.poly([[c - 7 * k, c + 3 * k], [c - 2 * k, c - 6 * k], [c + 8 * k, c - 1 * k], [c + 1 * k, c + 5 * k]]), LIGHT | HALF);
    t.line(c - 7 * k, c + 3 * k, c - 2 * k, c - 6 * k, CORE); t.line(c - 2 * k, c - 6 * k, c + 8 * k, c - 1 * k, CORE); t.line(c + 8 * k, c - 1 * k, c + 1 * k, c + 5 * k, BASE); t.line(c + 1 * k, c + 5 * k, c - 7 * k, c + 3 * k, BASE); t.line(c - 3 * k, c + 1 * k, c + 1 * k, c - 3 * k, CORE);
  }, bare: true },
  obsidian: { r: 7, pad: 1.8, mode: 'dir', frames: 2, fps: 8, pal: 'obsidian', draw: ({ t, c, k, i }) => {
    t.fill(shape.poly([[c - 9 * k, c + 2 * k], [c - 5 * k, c - 4 * k], [c + 2 * k, c - 5 * k], [c + 11 * k, c], [c, c + 5 * k]]), SHADE); t.fill(shape.poly([[c - 5 * k, c - 4 * k], [c + 2 * k, c - 5 * k], [c + 11 * k, c], [c - 1 * k, c - 1 * k]]), BASE); t.line(c - 5 * k, c - 4 * k, c + 2 * k, c - 5 * k, SHINE); t.line(c + 2 * k, c - 5 * k, c + 11 * k, c, LIGHT); t.set(c + (i ? 3 : -2) * k, c - 2 * k, SHINE);
  } },
  glyph: { r: 8, pad: 1.7, mode: 'up', frames: 4, fps: 8, pal: 'dark', glow: 2, draw: ({ t, c, k, p }) => {
    const o = wave(p) * 0.6;
    t.fill(shape.ring(c, c, 6.4 * k, 8 * k), (x, y) => (hash2(Math.floor(Math.atan2(y - c, x - c) * 2.2 + p * 6.28), 2, 3) > 0.25 ? LIGHT : BASE));
    for (const [x0, y0, x1, y1] of [[0, -5, 0, 5], [0, -5, 4, -1], [0, 0, -4, 3], [-3, -3, 3, -3 + o]] as const) { t.line(c + x0 * k, c + y0 * k, c + x1 * k, c + y1 * k, CORE); t.line(c + x0 * k + 1, c + y0 * k, c + x1 * k + 1, c + y1 * k, SHINE, 'under'); }
  } },
  spore: { r: 6, pad: 1.9, mode: 'up', frames: 4, fps: 8, pal: 'poison', draw: ({ t, c, k, p }) => {
    for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU + p * 0.8, l = (8 + wave(p, j / 8)) * k; t.line(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, SHADE); t.fill(shape.ellipse(c + Math.cos(a) * l, c + Math.sin(a) * l, 1.2 * k, 1.2 * k), LIGHT); }
    t.ball(c, c, 5 * k, 5 * k, 0.3); for (const [a, b] of [[-1, 1], [2, -1], [1, 3]]) t.set(c + a * k, c + b * k, SHADE);
  } },
  acorn: { r: 6, pad: 1.7, mode: 'spin', frames: 8, fps: 10, pal: 'leather', extra: ['wood'], draw: ({ t, c, k }) => {
    t.fill(shape.ellipse(c, c + 1.6 * k, 5 * k, 6 * k), BASE); t.spike(c, c + 6 * k, c, c + 9.4 * k, 3 * k, BASE); t.bevel(4 * k, 0.6); t.fill(shape.and(shape.ellipse(c, c - 2.4 * k, 6.2 * k, 4 * k), shape.rect(0, 0, 99, c - 0.6 * k)), (x, y) => bank(1, (Math.floor(x) + (Math.floor(y) % 2) * 2) % 4 === 0 ? SHADE : y < c - 3.4 * k ? LIGHT : BASE)); t.fill(shape.rect(c - 0.9, c - 8 * k, 1.8 * k, 2.6 * k), bank(1, DEEP));
  } },
  book: { r: 8, pad: 1.6, mode: 'spin', frames: 8, fps: 10, pal: 'splat', extra: ['bone', 'gold'], draw: ({ t, c, k }) => {
    t.fill(shape.round(c - 8 * k, c - 6 * k, 16 * k, 13 * k, 1.5), BASE); t.bevel(2 * k); t.fill(shape.rect(c - 6 * k, c + 4.4 * k, 13 * k, 2 * k), bank(1, LIGHT)); t.fill(shape.rect(c - 8 * k, c - 6 * k, 2.6 * k, 13 * k), SHADE); t.fill(shape.star(c + 1.4 * k, c - 1 * k, 4 * k, 1.8 * k, 4), bank(2, LIGHT)); t.set(c + 1 * k, c - 1 * k, bank(2, CORE));
  } },
  crystal: { r: 8, pad: 1.7, mode: 'spin', frames: 8, fps: 8, pal: 'crystal', glow: 2, draw: ({ t, c, k }) => {
    t.fill(shape.poly([[c, c - 10 * k], [c + 5 * k, c - 4 * k], [c + 5 * k, c + 4 * k], [c, c + 10 * k], [c - 5 * k, c + 4 * k], [c - 5 * k, c - 4 * k]]), BASE); t.fill(shape.poly([[c, c - 10 * k], [c - 5 * k, c - 4 * k], [c - 5 * k, c + 4 * k], [c - 1 * k, c + 2 * k], [c - 1 * k, c - 4 * k]]), LIGHT); t.fill(shape.poly([[c + 5 * k, c - 4 * k], [c + 5 * k, c + 4 * k], [c, c + 10 * k], [c + 2 * k, c]]), SHADE); t.fill(shape.poly([[c, c - 10 * k], [c - 5 * k, c - 4 * k], [c - 2 * k, c - 4 * k]]), CORE); t.glint(c - 2 * k, c - 4 * k, 2);
  } },
  flask: { r: 7, pad: 1.7, mode: 'spin', frames: 8, fps: 12, pal: 'poison', extra: ['snow', 'wood'], draw: ({ t, c, k }) => {
    t.fill(shape.ellipse(c, c + 2 * k, 6.4 * k, 6 * k), bank(1, BASE)); t.fill(shape.rect(c - 2 * k, c - 8 * k, 4 * k, 6 * k), bank(1, LIGHT)); t.fill(shape.and(shape.ellipse(c, c + 2 * k, 5.2 * k, 5 * k), shape.rect(0, c, 99, 99)), BASE); t.fill(shape.ellipse(c, c + 0.4 * k, 5 * k, 1.2 * k), SHINE, 'atop'); t.fill(shape.rect(c - 2.4 * k, c - 10 * k, 4.8 * k, 3 * k), bank(2, BASE)); t.line(c - 4 * k, c - 1 * k, c - 4 * k, c + 2 * k, bank(1, CORE)); t.set(c + 2 * k, c + 4 * k, SHINE);
  } },
  screw: { r: 6, pad: 2, mode: 'spin', frames: 8, fps: 16, pal: 'iron', draw: ({ t, c, k }) => {
    t.spike(c - 5 * k, c, c + 10 * k, c, 5 * k, (u, s) => (Math.floor(u * 9) % 2 ? SHADE : s < 0 ? SHINE : BASE)); t.fill(shape.round(c - 9 * k, c - 5 * k, 4 * k, 10 * k, 1), (_x, y) => (y < c - 1 ? LIGHT : SHADE)); t.line(c - 8 * k, c, c - 6 * k, c, DEEP);
  } },
  salt: { r: 6, pad: 1.8, mode: 'spin', frames: 8, fps: 10, pal: 'snow', draw: ({ t, c, k }) => {
    for (const [a, b, r] of [[-3, 2, 4.6], [3, -2, 5], [2, 4, 3]] as const) { t.fill(shape.rect(c + (a - r / 2) * k, c + (b - r / 2) * k, r * k, r * k), (x, y) => (y < c + (b - r * 0.18) * k ? SHINE : x < c + a * k ? LIGHT : BASE)); }
  } },
  sand: { r: 7, pad: 1.8, mode: 'up', frames: 4, fps: 10, pal: 'sand', draw: ({ t, c, k, p }) => { for (let j = 0; j < 4; j++) { const a = (j / 4) * TAU + p * TAU * 0.25; t.ball(c + Math.cos(a) * 3.4 * k, c + Math.sin(a) * 3 * k, 4.6 * k, 4.2 * k); } for (let j = 0; j < 8; j++) { const a = j * 0.8 + p * TAU, r = (8 + (j % 3)) * k; t.set(c + Math.cos(a) * r, c + Math.sin(a) * r, j % 2 ? LIGHT : BASE); } } },
  stardust: { r: 5, pad: 2.2, mode: 'up', frames: 4, fps: 10, pal: 'moon', glow: 2, draw: ({ t, c, k, i, p }) => {
    t.glint(c, c, Math.round((4 + (i % 2)) * k)); for (let j = 0; j < 4; j++) { const a = p * TAU * 0.5 + (j * TAU) / 4 + 0.6; t.glint(c + Math.cos(a) * 6 * k, c + Math.sin(a) * 6 * k, (i + j) % 2); }
  } },
  dot: { r: 3, pad: 2, mode: 'up', frames: 2, fps: 8, pal: 'cold', glow: 1, draw: ({ t, c, k, i }) => { t.hot(c, c, (3.4 + i * 0.4) * k, (3.4 + i * 0.4) * k, [0.5, 0.8, 1]); } },
  needle: { r: 4, pad: 3.4, mode: 'dir', frames: 1, fps: 1, pal: 'iron', draw: ({ t, c, k }) => { t.spike(c - 10 * k, c, c + 12 * k, c, 3.4 * k, (_u, s) => (s < -0.1 ? SHINE : s < 0.4 ? LIGHT : BASE), 0.12); t.fill(shape.ellipse(c - 9 * k, c, 2.4 * k, 1.8 * k), LIGHT); t.set(c - 9 * k, c, DEEP); } },
  sun: { r: 11, pad: 1.6, mode: 'spin', frames: 8, fps: 8, pal: 'fire', glow: 3, draw: ({ t, c, k }) => {
    for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU, l = (j % 2 ? 13 : 16) * k; t.spike(c + Math.cos(a) * 7 * k, c + Math.sin(a) * 7 * k, c + Math.cos(a) * l, c + Math.sin(a) * l, 6 * k, (u, s) => (u > 0.75 ? SHADE : s < 0 ? LIGHT : BASE)); } t.hot(c, c, 10 * k, 10 * k, [0.5, 0.72, 0.88, 1]);
  } },
  cloud: { r: 10, pad: 1.7, mode: 'up', frames: 4, fps: 8, pal: 'smoke', extra: ['lightning'], draw: ({ t, c, k, i }) => {
    for (const [a, b, r] of [[-7, 1, 5], [7, 1, 5], [0, 2, 6], [-3, -3, 6], [4, -2, 5.4]] as const) t.ball(c + a * k, c + b * k, r * k, r * 0.85 * k, 0.2); if (i % 2) { t.line(c - 1 * k, c + 6 * k, c + 2 * k, c + 9 * k, bank(1, CORE)); t.line(c + 2 * k, c + 9 * k, c - 1 * k, c + 10 * k, bank(1, SHINE)); t.line(c - 1 * k, c + 10 * k, c + 1 * k, c + 14 * k, bank(1, LIGHT)); }
  } },
  rock: { r: 9, pad: 1.5, mode: 'spin', frames: 8, fps: 10, pal: 'stone', draw: ({ t, c, k }) => { t.fill(shape.poly([[c - 9 * k, c + 2 * k], [c - 6 * k, c - 6 * k], [c + 1 * k, c - 9 * k], [c + 8 * k, c - 4 * k], [c + 9 * k, c + 4 * k], [c + 2 * k, c + 9 * k], [c - 5 * k, c + 7 * k]]), BASE); t.bevel(6 * k); t.line(c - 2 * k, c - 5 * k, c + 2 * k, c + 1 * k, DEEP, 'atop'); t.line(c + 2 * k, c + 1 * k, c + 1 * k, c + 5 * k, DEEP, 'atop'); } },
  slab: { r: 10, pad: 1.6, mode: 'up', frames: 1, fps: 1, pal: 'stone', draw: ({ t, c, k }) => { t.fill(shape.rect(c - 10 * k, c - 8 * k, 20 * k, 7 * k), LIGHT); t.fill(shape.rect(c - 10 * k, c - 1 * k, 20 * k, 9 * k), BASE); t.fill(shape.rect(c + 7 * k, c - 1 * k, 3 * k, 9 * k), SHADE); t.fill(shape.rect(c - 10 * k, c + 6 * k, 20 * k, 2 * k), SHADE); t.line(c - 10 * k, c - 2 * k, c + 8 * k, c - 2 * k, SHINE); t.line(c - 4 * k, c, c - 1 * k, c + 4 * k, DEEP); t.line(c - 1 * k, c + 4 * k, c - 2 * k, c + 7 * k, DEEP); } },
  seedBomb: { r: 8, pad: 1.7, mode: 'spin', frames: 8, fps: 8, pal: 'splat', extra: ['vine', 'seed'], draw: ({ t, c, k }) => { t.fill(shape.ellipse(c, c + 1 * k, 7.4 * k, 7 * k), BASE); t.bevel(5.5 * k); t.fill(shape.star(c, c - 5.4 * k, 6 * k, 2 * k, 5, Math.PI / 2, 0.6), bank(1, BASE)); t.line(c, c - 6 * k, c + 2 * k, c - 10 * k, bank(1, LIGHT)); for (const [a, b] of [[-3, 1], [2, 0], [0, 4], [4, 4]]) { t.set(c + a * k, c + b * k, bank(2, LIGHT)); t.set(c + a * k + 1, c + b * k, bank(2, BASE)); } } },
  dark: { r: 6, pad: 1.9, mode: 'up', frames: 4, fps: 8, pal: 'dark', glow: 2, draw: ({ t, c, k, p }) => { for (let j = 0; j < 6; j++) { const a = (j / 6) * TAU + p * TAU * 0.25; t.spike(c + Math.cos(a) * 3 * k, c + Math.sin(a) * 3 * k, c + Math.cos(a + 0.7) * 9 * k, c + Math.sin(a + 0.7) * 9 * k, 4 * k, (u) => (u < 0.5 ? SHADE : BASE)); } t.ball(c, c, 5.4 * k, 5.4 * k, -0.6); t.set(c - 2 * k, c - 2 * k, SHINE); t.set(c - 1 * k, c - 2 * k, LIGHT); } },
  lavaBlob: { r: 7, pad: 1.9, mode: 'up', frames: 4, fps: 8, pal: 'lava', glow: 2, draw: ({ t, c, k, p }) => { t.fill(shape.blob(c, c, 7 * k, 6.6 * k, 3, 0.08, p * TAU), BASE); t.bevel(5 * k, 0.8); for (const [a, b, r] of [[2, 2, 1.8], [-3, 2, 1.3], [1, -3, 1.4]]) t.fill(shape.ellipse(c + a * k, c + b * k, r * k, r * k * 0.8), SHADE, 'atop'); t.fill(shape.ellipse(c - 2 * k, c - 3 * k, 1.6 * k, 1 * k), CORE, 'atop'); } },
  // 하늘에서 떨어지는 것(아래를 향해 선다)
  bigSword: { r: 12, pad: 2.6, mode: 'up', frames: 2, fps: 12, pal: 'moon', glow: 2, draw: ({ t, c, k, i }) => { t.spike(c, c - 14 * k, c, c + 26 * k, 11 * k, (u, s) => (Math.abs(s) < 0.18 ? CORE : s > 0 ? SHINE : u > 0.8 ? LIGHT : BASE), 0.14, 'over'); t.fill(shape.capsule(c - 9 * k, c - 14 * k, c + 9 * k, c - 14 * k, 1.8 * k), (_x, y) => (y < c - 14 * k ? SHINE : SHADE)); t.fill(shape.capsule(c, c - 15 * k, c, c - 22 * k, 1.5 * k), SHADE); t.fill(shape.ellipse(c, c - 24 * k, 2.4 * k, 2.4 * k), LIGHT); t.glint(c, c + (i ? 4 : 10) * k, 3); } },
  anchor: { r: 13, pad: 1.8, mode: 'up', frames: 1, fps: 1, pal: 'darkIron', draw: ({ t, c, k }) => { t.fill(shape.capsule(c, c - 12 * k, c, c + 12 * k, 2.4 * k), BASE); t.fill(shape.capsule(c - 7 * k, c - 8 * k, c + 7 * k, c - 8 * k, 1.8 * k), BASE); t.fill(shape.sub(shape.ellipse(c, c + 5 * k, 13 * k, 11 * k), shape.ellipse(c, c + 1 * k, 10.4 * k, 9.4 * k), shape.rect(0, 0, 99, c + 3 * k)), BASE); for (const s of [-1, 1]) t.fill(shape.poly([[c + s * 14 * k, c + 8 * k], [c + s * 12.6 * k, c - 1 * k], [c + s * 7 * k, c + 6 * k]]), BASE); t.fill(shape.ring(c, c - 16 * k, 2.2 * k, 4.4 * k), BASE); t.bevel(2.6 * k, 0.3); } },
  fist: { r: 12, pad: 1.5, mode: 'up', frames: 1, fps: 1, pal: 'splat', extra: ['vine'], draw: ({ t, c, k }) => { t.fill(shape.round(c - 10 * k, c - 5 * k, 20 * k, 15 * k, 5 * k), BASE); t.fill(shape.capsule(c, c - 13 * k, c, c - 4 * k, 6 * k), BASE); t.bevel(4 * k); for (const x of [-5, 0, 5]) { t.line(c + x * k, c + 2 * k, c + x * k, c + 9 * k, DEEP, 'atop'); } t.fill(shape.capsule(c - 9 * k, c + 0 * k, c + 3 * k, c + 1 * k, 2.2 * k), LIGHT); t.line(c - 9 * k, c + 2.6 * k, c + 4 * k, c + 3.4 * k, DEEP); t.fill(shape.capsule(c - 6 * k, c - 9 * k, c + 6 * k, c - 10 * k, 1.4 * k), bank(1, BASE)); t.spike(c + 5 * k, c - 10 * k, c + 11 * k, c - 14 * k, 4 * k, bank(1, LIGHT), 0.3, 'over'); } },
  bill: { r: 9, pad: 1.6, mode: 'up', frames: 4, fps: 8, pal: 'bone', extra: ['splat'], draw: ({ t, c, k, p }) => { const b = wave(p) * 1.5 * k; t.fill(shape.poly([[c - 7 * k + b, c - 10 * k], [c + 7 * k + b, c - 9 * k], [c + 7 * k - b, c + 10 * k], [c - 7 * k - b, c + 9 * k]]), (x) => (x < c - 3 * k ? SHINE : x < c + 4 * k ? LIGHT : BASE)); for (let j = 0; j < 4; j++) t.line(c - 4 * k, c - 6 * k + j * 3 * k, c + (j % 2 ? 2 : 4) * k, c - 6 * k + j * 3 * k, SHADE); t.fill(shape.ring(c + 1.5 * k, c + 5 * k, 2 * k, 3.4 * k), bank(1, BASE)); t.set(c + 1 * k, c + 5 * k, bank(1, SHADE)); } },
  bell: { r: 10, pad: 1.6, mode: 'up', frames: 4, fps: 8, pal: 'gold', draw: ({ t, c, k, p }) => { const s = wave(p) * 1.6 * k; t.fill(shape.poly([[c - 3 * k, c - 10 * k], [c + 3 * k, c - 10 * k], [c + 6 * k, c - 3 * k], [c + 7 * k + s, c + 5 * k], [c + 10 * k + s, c + 9 * k], [c - 10 * k + s, c + 9 * k], [c - 7 * k + s, c + 5 * k], [c - 6 * k, c - 3 * k]]), BASE); t.bevel(4 * k, 0.3); t.line(c - 8 * k + s, c + 6 * k, c + 8 * k + s, c + 6 * k, SHADE, 'atop'); t.fill(shape.ellipse(c - s, c + 11 * k, 2.2 * k, 2 * k), SHADE); t.fill(shape.ring(c, c - 12 * k, 1.2 * k, 2.6 * k), SHADE); } },
};

/** 예전 이름·데이터 이름 → 그림 이름. resolve에서도 쓴다. */
export const PROJ_ALIAS: Readonly<Record<string, string>> = { slash: 'blade', crescent: 'blade', ember: 'fireball', fire: 'fireball', frost: 'icicle', ice: 'icicle', frost_lance: 'iceNeedle', bolt: 'spark', glassShard: 'glass', obsidianShard: 'obsidian', ghostOrb: 'ghost', orbBig: 'orb', snowBoulder: 'snowball', smokeBall: 'smoke', darkSeed: 'dark', magma: 'lavaBlob', lava: 'lavaBlob', fallingStar: 'star', echo: 'bell', tideWave: 'wave', moonSword: 'bigSword', anchorFall: 'anchor', billDrop: 'bill' };

const artCache = new Map<string, PixelBuf[]>();
/** 외곽선 전의 원본 프레임(오른쪽을 봄). */
function rawFrames(name: string, pal: string, r: number): PixelBuf[] {
  const key = `${name}/${pal}/${r}`;
  let hit = artCache.get(key);
  if (hit) return hit;
  const d = PROJ[name], k = r / d.r, half = Math.ceil(r * d.pad) + 3, pals = [pal === '-' ? d.pal : pal, ...(d.extra ?? [])].map(vfxPal), n = d.mode === 'spin' ? Math.min(d.frames, name === 'page' || name === 'tornadoAxe' ? d.frames : 1) : d.frames;
  hit = Array.from({ length: n }, (_, i) => { const t = new Tones(half * 2 + 1, half * 2 + 1); d.draw({ t, c: half + 0.5, k, i, p: i / d.frames }); return t.toBuf(pals); });
  artCache.set(key, hit);
  if (artCache.size > 60) artCache.delete(artCache.keys().next().value as string);
  return hit;
}
export function projSprite(nameIn: string, pal = '-', params?: string): Sprite {
  const name = nameIn in PROJ ? nameIn : PROJ_ALIAS[nameIn] ?? 'orb', d = PROJ[name], p = parseParams(params, { r: d.r }), r = Math.max(3, p.r), raw = rawFrames(name, pal, r), main = vfxPal(pal === '-' ? d.pal : pal);
  const finish = (b: PixelBuf): PixelBuf => { if (!d.bare) outline(b, { color: name === 'cloud' || d.extra ? undefined : main[LINE] }); if (d.glow) glow(b, main[BASE], { radius: d.glow, strength: 0.4 }); return b; };
  const turn = (b: PixelBuf, a: number): PixelBuf => { const c = b.w / 2; return a === 0 ? { ...b, data: b.data.slice() } : rotate(b, a, { px: c, py: c, w: b.w, h: b.h, ox: c, oy: c }); };
  let frames: PixelBuf[];
  if (d.mode === 'spin') frames = Array.from({ length: d.frames }, (_, i) => finish(turn(raw[i % raw.length], (i / d.frames) * TAU)));
  else if (d.mode === 'dir') frames = raw.map((b) => finish(turn(b, dirAngle(p.d % DIRS))));
  else frames = raw.map((b) => finish(turn(b, 0)));
  const c = Math.floor(raw[0].w / 2);
  return sprite(frames, { fps: d.fps, loop: true, ax: c, ay: c });
}
export function registerProjectiles(reg: ArtRegistry): void {
  reg.prefix('vfx/proj/', (rest) => { const [name, pal, params] = rest.split('/'); return projSprite(name, pal ?? '-', params); }, {
    match: (rest) => { const n = rest.split('/')[0]; return n in PROJ || n in PROJ_ALIAS; },
    ids: () => [...Object.keys(PROJ).map((n) => `${n}/-`), 'fireball/cold/d4', 'icicle/-/d15', 'orb/fire/r12', 'meteor/-/r16d5', 'blade/fire/d20', 'juice/8a4fd0/d9'],
  });
}
