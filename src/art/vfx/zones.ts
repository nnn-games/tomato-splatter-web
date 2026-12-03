// 장판: 안쪽 무늬(이어지는 타일), 울퉁불퉁한 가장자리, 위에 선 소품(불꽃·고드름·가시·거품)을 합친 반복 그림.
//
// id: vfx/zone/<종류>/<팔레트|->/r<반지름px>   전체 원판(8프레임 반복, 기준점은 가운데)
//     …/r<반지름>e  가장자리와 소품만   …/r<반지름>g  바닥만(소품 없음, 몸 아래에 깐다)   …/r<반지름>p  소품만(몸과 y정렬)
//     …/tile  32×32 안쪽 타일 8프레임
import type { Sprite } from '@/core/contracts';
import { hash2, shape, strokeShape } from '../core';
import { sprite, type ArtRegistry } from '../registry';
import { vfxPal } from './palette';
import { BASE, CORE, DEEP, GY, groundK, dimTone, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, sat, seq, sheetSprite, toneMemo, type ToneSheet, len2, noise2, wrapA } from './raster';

const N = 8;
/** 이어지는 애니메이션 노이즈. 원을 그리며 움직여 한 바퀴에 제자리로 온다. */
const loopNoise = (x: number, y: number, p: number, seed: number, scale: number, drift: number, period: number): number =>
  noiseWarp(x + 2.4 * Math.sin((y * TAU) / 16) + 1.4 * Math.sin((y * TAU) / 32 + seed), y + 2.4 * Math.sin((x * TAU) / 16 + 1.3) + 1.4 * Math.sin((x * TAU) / 32 + seed * 2), p, seed, scale, drift, period);
/** 격자가 비치지 않게 좌표를 휘고 두 겹을 섞는다. */
const noiseWarp = (x: number, y: number, p: number, seed: number, scale: number, drift: number, period: number): number => {
  const per = period ? Math.round(period / scale) : 0, u = x / scale + Math.cos(p * TAU) * drift + 64, v = y / scale + Math.sin(p * TAU) * drift + 64;
  return noise2(u, v, seed, per) * 0.72 + noise2(u * 2, v * 2, seed + 50, per * 2) * 0.28;
};

export interface ZoneDef {
  pal: string; extra?: readonly string[];
  /** 안쪽 픽셀. d는 가운데 0 → 가장자리 1(타일은 0.5). 0이면 비움 */
  pat: (x: number, y: number, p: number, d: number, tile: number, a: number) => number;
  /** 소품을 한 덩어리로 합쳐 외곽선을 한 번만 두른다(연기) */ merge?: boolean;
  /** 안쪽 무늬가 움직이지 않는다(한 번만 칠한다) */ still?: boolean;
  /** 가장자리 흔들림(0~0.2) */ wob: number; /** 테두리 [바깥 칸, 안쪽 칸] */ rim?: readonly [number, number];
  /** 소품 하나를 (x,y) 발밑에 그린다. 밀도는 개수 ÷ (반지름²/100) */
  prop?: (t: Tones, x: number, y: number, p: number, s: number, i: number) => void; density?: number; /** 테두리에도 소품 */ ringProps?: boolean;
  /** 안쪽을 이 비율(0~1)만 반투명 얼룩으로 덮는다. 위에 선 몸과 그림자가 묻히지 않게 하고 테두리를 두껍게 한다 */ open?: number;
}
/** 소용돌이 무늬 값 0~1 */
const spiral = (a: number, d: number, p: number, arms: number, twist: number): number => ((((a / TAU) * arms + d * twist - p) % 1) + 1) % 1;

function flame(t: Tones, x: number, y: number, p: number, s: number, seed: number): void {
  const h = (7 + s * 9) * (0.82 + 0.18 * Math.sin(p * TAU)), sway = Math.sin(p * TAU + seed) * 1.6, w = 4.4 + s * 3.4;
  t.spike(x, y + 1, x + sway, y - h, w, (u) => (u > 0.75 ? DEEP : u > 0.5 ? SHADE : BASE), 0.28, 'over');
  t.spike(x + w * 0.35, y + 1, x + w * 0.55 + sway * 0.6, y - h * 0.55, w * 0.55, (u) => (u > 0.6 ? SHADE : BASE), 0.25, 'over');
  t.spike(x - w * 0.12, y + 1, x + sway * 0.5, y - h * 0.62, w * 0.62, (u) => (u > 0.6 ? LIGHT : SHINE), 0.3, 'over');
  t.spike(x - w * 0.1, y + 1, x + sway * 0.25, y - h * 0.3, w * 0.36, CORE, 0.3, 'over');
  const q = (p + s) % 1; t.set(x + sway + (s - 0.5) * 5, y - h - q * 7, q < 0.5 ? LIGHT : BASE);
}
function iceSpike(t: Tones, x: number, y: number, p: number, s: number, i: number): void {
  const h = 6 + s * 9, lean = (hash2(i, 3, 9) - 0.5) * 4;
  t.spike(x + 2.4, y + 0.5, x + 4 + lean, y - h * 0.5, 3.4, (u, sd) => (sd < 0 ? LIGHT : SHADE), 0.1, 'over');
  t.spike(x, y + 1, x + lean, y - h, 4.6, (u, sd) => (u > 0.8 ? CORE : sd < -0.1 ? SHINE : sd < 0.35 ? LIGHT : SHADE), 0.1, 'over');
  // 결정 위를 훑고 지나가는 반짝임: 소품마다 박자가 달라 장판 전체가 조금씩 반짝인다
  const q = (p * 2 + s * 0.7) % 1;
  if (q < 0.25) t.glint(x + lean * (1 - q * 2), y - h * (1 - q * 2), q < 0.12 ? 2 : 1);
}
function bubble(t: Tones, x: number, y: number, p: number, s: number): void {
  const q = (p + s * 3.7) % 1, r = 0.8 + q * (1.6 + s * 2.2);
  if (q < 0.78) { t.fill(shape.ellipse(x, y - r * 0.5, r, r), LIGHT); t.fill(shape.ellipse(x + 0.6, y - r * 0.5 + 0.6, Math.max(0.5, r - 1), Math.max(0.5, r - 1)), BASE); if (r > 1.6) t.set(x - r * 0.4, y - r, CORE); }
  else for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, rr = r + (q - 0.78) * 12; t.set(x + Math.cos(a) * rr, y - r * 0.5 + Math.sin(a) * rr * 0.8, SHINE); }
}
function thornRoot(t: Tones, x: number, y: number, p: number, s: number, i: number): void {
  const dir = hash2(i, 1, 5) > 0.5 ? 1 : -1, h = 5 + s * 7, sway = Math.sin(p * TAU + i) * 0.8, L = 7 + s * 6;
  const q = new Tones(t.w, t.h);
  q.fill(strokeShape([[x - dir * L * 0.5, y + 1], [x - dir * L * 0.2, y - h], [x + dir * L * 0.3 + sway, y - h * 1.1], [x + dir * L * 0.6 + sway, y - h * 0.2]], 3.6, 1.4, 10), BASE);
  q.bevel(1.8);
  for (const u of [0.25, 0.5, 0.75]) { const tx = x + dir * L * (u - 0.45) + sway * u, ty = y - h * (0.45 + Math.sin(u * Math.PI) * 0.42); q.spike(tx, ty, tx + dir * 1.4, ty - 3.2, 2.2, SHINE, 0, 'over'); }
  t.stamp(q, 0, 0);
}

export const ZONES: Readonly<Record<string, ZoneDef>> = {
  fire: { pal: 'fire', extra: ['lava'], wob: 0.1, rim: [DEEP, BASE], density: 0, ringProps: true, prop: flame, open: 0.5,
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 3, 8, 0.35, tile), m = loopNoise(x, y, 0, 8, 4, 0, tile); if (n > 0.68) return bank(1, n > 0.78 ? LIGHT : n > 0.72 ? BASE : SHADE); if (Math.abs(n - 0.5) < 0.035) return bank(1, SHADE); return m > 0.34 + d * 0.12 ? bank(1, m > 0.72 ? SHADE : DEEP) | HALF : bank(1, LINE) | HALF; } },
  lava: { pal: 'lava', wob: 0.08, rim: [LINE, SHADE], density: 0.35, prop: (t, x, y, p, s) => bubble(t, x, y, p, s),
    pat: (x, y, p, _d, tile) => { const n = loopNoise(x, y, p, 5, 8, 0.3, tile), c = loopNoise(x, y, 0, 17, 8, 0, tile), e = Math.abs(c - 0.5); if (c > 0.6 && n < 0.6) return c > 0.68 ? DEEP : SHADE; return e < 0.05 ? LIGHT : n > 0.62 ? SHINE : n > 0.5 ? LIGHT : n > 0.34 ? BASE : SHADE; } },
  frost: { pal: 'cold', still: true, wob: 0.06, rim: [SHINE, LIGHT], density: 0.3, ringProps: true, prop: (t, x, y, p, s, i) => iceSpike(t, x, y, p, s, i),
    pat: (x, y, p, d, tile) => { const s = tile || 64, gx = x + noise2(x / 5 + 40, y / 5 + 40, 3) * 3; const k1 = Math.abs((((gx * 0.75 + y) % (s / 2)) + s) % (s / 2) - s / 4), k2 = Math.abs((((gx * 0.6 - y) % (s / 2)) + s) % (s / 2) - s / 4); if (k1 < 0.55 || k2 < 0.5) return hash2(Math.floor(x / 5), Math.floor(y / 5), 4) > 0.3 ? SHINE : LIGHT | HALF; const n = loopNoise(x, y, 0, 9, 8, 0, tile), gl = (x + y + p * s) % s; if (Math.abs(gl - s / 2) < 1.4 && n > 0.5) return CORE | HALF; return n > 0.62 ? LIGHT | HALF : n > 0.36 ? BASE | HALF : d > 0.8 ? LIGHT | HALF : SHADE | HALF; } },
  poison: { pal: 'poison', wob: 0.16, rim: [DEEP, BASE], density: 0.7, prop: (t, x, y, p, s) => bubble(t, x, y, p, s),
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 11, 8, 0.3, tile); if (n > 0.7) return LIGHT; if (n > 0.6) return BASE; if (n > 0.34) return SHADE; return d > 0.85 ? SHADE : DEEP; } },
  vine: { pal: 'vine', still: true, extra: ['earth', 'rose'], wob: 0.12, density: 0.5, ringProps: true, prop: thornRoot,
    pat: (x, y, _p, d, tile) => { const a = loopNoise(x, y, 0, 21, 8, 0, tile), b = loopNoise(x, y, 0, 37, 8, 0, tile); if (Math.abs(a - 0.5) < 0.045) return a > 0.5 ? BASE : SHADE; if (Math.abs(b - 0.48) < 0.03) return SHADE; if (b > 0.74) return LIGHT; return hash2(Math.floor(x / 2), Math.floor(y / 2), 5) > 0.55 + d * 0.2 ? DEEP | HALF : bank(1, SHADE) | HALF; } },
  shock: { pal: 'lightning', wob: 0.03, rim: [LIGHT, SHADE | HALF], density: 0.3,
    prop: (t, x, y, p, s, i) => { const f = Math.floor(p * N); if ((f + i) % 3) return; let px = x, py = y; for (let k = 0; k < 4; k++) { const a = hash2(i, k, f) * TAU, nx = px + Math.cos(a) * (4 + s * 3), ny = py + Math.sin(a) * (3 + s * 2) - 1; t.line(px, py, nx, ny, k < 2 ? CORE : SHINE); t.line(px, py + 1, nx, ny + 1, SHADE | HALF, 'under'); px = nx; py = ny; } t.glint(px, py, 1); },
    // 바닥에 깔린 빛은 엷게 비우고(청색은 몇 군데 얼룩에만), 그 위를 기는 가는 금빛 전기 줄만 또렷하다
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 13, 8, 0.4, tile), m = loopNoise(x, y, (p + 0.5) % 1, 71, 11, 0.5, tile); if (Math.abs(n - 0.5) < 0.016) return SHINE; if (Math.abs(m - 0.5) < 0.013) return LIGHT; if (tile) return SHADE | HALF; return d > 0.84 ? SHADE | HALF : d > 0.7 && m > 0.6 ? DEEP | HALF : 0; } },
  juice: { pal: 'pool', extra: ['seed'], wob: 0.16, rim: [LINE, SHADE], density: 0.22, open: 0.55, prop: (t, x, y, p, s) => bubble(t, x, y, p, s),
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 19, 8, 0.22, tile); const sx = Math.floor(x / 7), sy = Math.floor(y / 6), h = hash2(tile ? ((sx % 4) + 4) % 4 : sx, tile ? ((sy % 5) + 5) % 5 : sy, 6), fx = ((x % 7) + 7) % 7, fy = ((y % 6) + 6) % 6; if (h > 0.72 && fx >= 2 && fx < 4 && fy >= 2 && fy < 3) return bank(1, fx < 3 ? LIGHT : BASE); return n > 0.74 ? SHINE : n > 0.68 ? LIGHT : n > 0.38 ? BASE : d > 0.82 ? DEEP : SHADE; } },
  sanctuary: { pal: 'light', wob: 0, rim: [CORE, LIGHT], density: 0.28,
    prop: (t, x, y, p, s) => { const q = (p + s * 5.3) % 1; t.line(x, y - q * 12, x, y - q * 12 - 3 * (1 - q), q < 0.5 ? CORE : LIGHT); if (s > 0.6) t.glint(x, y - q * 12 - 3, q < 0.4 ? 2 : 1); },
    pat: (x, y, p, d, tile, a) => { if (tile) return (Math.floor(x) + Math.floor(y)) % 8 === 0 ? LIGHT | HALF : SHADE | HALF; const sp = ((((a + p * (TAU / 8)) / TAU) * 8) % 1 + 1) % 1; if (Math.abs(d - 0.82) < 0.014) return SHINE; if (d > 0.84 && d < 0.95 && sp > 0.36 && sp < 0.64 && Math.abs(sp - 0.5) > (d - 0.84) * 0.9) return LIGHT; const star = ((((a - p * (TAU / 6)) / TAU) * 6) % 1 + 1) % 1, edge = 0.34 + Math.abs(star - 0.5) * 0.62; if (Math.abs(d - edge) < 0.022) return LIGHT; return d < edge ? BASE | HALF : d < 0.82 ? SHADE | HALF : DEEP | HALF; } },
  gravity: { pal: 'dark', wob: 0.02, rim: [LIGHT, SHADE | HALF], density: 0.3,
    prop: (t, x, y, p, s, i) => { const q = (p + s * 3) % 1; t.set(x + (hash2(i, 2, 2) - 0.5) * 2, y - q * 4, q < 0.6 ? SHINE : LIGHT); },
    pat: (_x, _y, p, d, tile, a) => { if (tile) { const g = loopNoise(_x, _y, p, 61, 8, 0.3, tile); return Math.abs(g - 0.5) < 0.03 ? BASE : g > 0.6 ? SHADE | HALF : DEEP | HALF; } if (d < 0.2) return d < 0.14 ? LINE : d < 0.17 ? SHINE : LIGHT; const s = spiral(a, Math.pow(d, 0.6), p, 3, 2.2); if (s < 0.1) return SHINE; if (s < 0.2) return LIGHT; if (s < 0.36) return BASE; if (s < 0.55) return SHADE | HALF; return d < 0.45 ? LINE | HALF : DEEP | HALF; } },
  sand: { pal: 'sand', wob: 0.08, rim: [SHADE, BASE], density: 0.4,
    prop: (t, x, y, p, s) => { const q = (p + s * 4.1) % 1; if (q < 0.7) t.ball(x + q * 6 - 3, y - q * 5, 2.4 * (1 - q), 2 * (1 - q), 0.4); },
    pat: (x, y, p, d, tile, a) => { if (tile) { const n = loopNoise(x, y + Math.sin(x / 5.09) * 2, p, 4, 8, 0.2, tile); return n > 0.6 ? LIGHT : n > 0.42 ? BASE : SHADE; } const s = spiral(a, d, p, 2, 3.4), n = noise2(x / 4 + 30, y / 4 + 30, 7); return s < 0.16 ? (n > 0.5 ? SHINE : LIGHT) : s < 0.5 ? (n > 0.6 ? LIGHT : BASE) : s < 0.78 ? BASE : SHADE; } },
  water: { pal: 'water', wob: 0.06, rim: [SHINE, LIGHT], density: 0.22, prop: (t, x, y, p, s) => { const q = (p + s * 4.1) % 1, r = 1 + q * 5; for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; if (q < 0.8) t.set(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, q < 0.4 ? SHINE : LIGHT); } },
    pat: (x, y, p, _d, tile) => { const n = loopNoise(x, y, p, 23, 8, 0.4, tile), m = loopNoise(x, y, (p + 0.5) % 1, 29, 8, 0.3, tile); if (Math.abs(n - m) < 0.035 && n > 0.36) return n > 0.5 ? SHINE : LIGHT; return n > 0.64 ? LIGHT | HALF : n > 0.4 ? BASE | HALF : SHADE | HALF; } },
  whirlpool: { pal: 'water', wob: 0.04, rim: [SHINE, BASE], density: 0.15, prop: (t, x, y, p, s) => { const q = (p + s * 4) % 1; t.set(x, y - q * 5, SHINE); },
    pat: (x, y, p, d, tile, a) => { if (tile) { const g = loopNoise(x, y, p, 67, 8, 0.4, tile); return Math.abs(g - 0.5) < 0.035 ? SHINE : g > 0.58 ? LIGHT : BASE; } if (d < 0.14) return DEEP; const s = spiral(a, Math.pow(d, 0.7), p, 3, 2.4), n = noise2(x / 5 + 9, y / 5 + 9, 5); return s < 0.12 ? (n > 0.35 ? CORE : SHINE) : s < 0.26 ? LIGHT : s < 0.55 ? BASE : d < 0.4 ? DEEP : SHADE; } },
  // 어둠: 매끈한 타원 테두리 안을 남보라 2단으로 채우고, 테두리에서 안으로 감기는 그림자 촉수 넷이 천천히 꿈틀댄다. 위로는 작은 빛 티끌만 오른다
  dark: { pal: 'dark', wob: 0.02, rim: [LINE, BASE], density: 0.12,
    prop: (t, x, y, p, s, i) => { const q = (p + s * 3) % 1; if (q < 0.8) { t.set(x + (hash2(i, 2, 2) - 0.5) * 3, y - 2 - q * 9, q < 0.4 ? SHINE : LIGHT); if (s > 0.5) t.set(x + (hash2(i, 2, 2) - 0.5) * 3 + 1, y - 2 - q * 9, BASE); } },
    pat: (x, y, p, d, tile, a) => {
      const n = loopNoise(x, y, p, 31, 9, 0.3, tile);
      if (tile) return Math.abs(n - 0.5) < 0.04 ? LINE : n > 0.56 ? SHADE : DEEP;
      const r = len2(x, y / GY);
      if (d < 0.16) return LINE;
      for (let i = 0; i < 4; i++) {
        // 촉수 축: 바깥에서 안으로 갈수록 한 방향으로 감긴다. 끝(안쪽)으로 갈수록 가늘다
        const phi = (i / 4) * TAU + 0.5 + (1 - d) * 2.3 + Math.sin(p * TAU + i * 1.7) * 0.14, taper = sat((d - 0.2) / 0.75), hw = 0.6 + 3.2 * taper, da = wrapA(a - phi) * r;
        if (Math.abs(da) < hw) return LINE;
        if (da > 0 && da < hw + 1.2 && d > 0.3) return BASE;
      }
      return n > 0.58 || d < 0.3 ? SHADE : DEEP;
    } },
  light: { pal: 'light', wob: 0.02, rim: [CORE, SHINE], density: 0.3, prop: (t, x, y, p, s) => { const q = (p + s * 3.3) % 1; t.glint(x, y - q * 14, q < 0.5 ? 2 : 1); },
    pat: (_x, _y, p, d, tile, a) => { if (tile) return (Math.floor(_x) * 3 + Math.floor(_y) * 5 + Math.floor(p * 8) * 4) % 32 === 0 ? CORE : (Math.floor(_x) + Math.floor(_y)) % 16 < 4 ? SHINE | HALF : LIGHT | HALF; const ray = Math.abs(Math.sin(a * 6 + p * Math.PI)); return d < 0.16 ? SHINE : d < 0.24 ? LIGHT : ray > 0.75 && d < 0.9 ? (d < 0.5 ? LIGHT : LIGHT | HALF) : d < 0.6 ? BASE | HALF : SHADE | HALF; } },
  smoke: { pal: 'smoke', merge: true, wob: 0.14, density: 1.9, prop: (t, x, y, p, s) => { const r = (6.6 + s * 5.4) * (0.9 + 0.12 * Math.sin((p + s) * TAU)); t.ball(x, y - 2 - Math.sin((p + s) * TAU), r, r * 0.9, 0.2); },
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 41, 8, 0.3, tile); return n > 0.35 + d * 0.2 ? SHADE | HALF : 0; } },
  mold: { pal: 'poison', still: true, extra: ['bone', 'vine'], wob: 0.16, density: 0.6,
    prop: (t, x, y, p, s) => { const h = 3 + s * 4, r = 2.2 + s * 1.8; t.fill(shape.rect(Math.floor(x) - 1, y - h, 2, h + 1), bank(1, LIGHT)); t.fill(shape.and(shape.ellipse(x, y - h, r, r * 0.8), shape.rect(0, 0, 999, y - h + 0.6)), BASE); t.set(x - 1, y - h - r * 0.4, SHINE); const q = (p + s) % 1; if (q < 0.6) t.set(x + Math.sin(q * 9) * 2, y - h - 3 - q * 8, LIGHT); },
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 43, 8, 0.1, tile); return n > 0.66 ? bank(2, BASE) : n > 0.5 ? bank(2, SHADE) : n > 0.3 + d * 0.15 ? bank(2, DEEP) | HALF : 0; } },
  // 꽃밭: 꽃이 두 무리로 번갈아 봉오리 → 활짝 → 오므림을 되풀이하고, 활짝 핀 꽃에서 2px 꽃가루가 떠오른다
  bloom: { pal: 'vine', still: true, extra: ['rose', 'seed'], wob: 0.08, rim: [LIGHT, BASE | HALF], density: 0.8,
    prop: (t, x, y, p, s, i) => {
      const b = Math.sin((p + s) * TAU) * 0.7, bk = i % 3 === 0 ? 2 : 1, q = (p + (i % 2) * 0.5 + s * 0.15) % 1, open = q < 0.4 ? q / 0.4 : q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3, fy = y - 4.5 - open;
      t.line(x, y, x + b, fy + 1, SHADE); t.spike(x, y - 1, x + 3, y - 2.4, 2, LIGHT, 0.4, 'over');
      if (open < 0.3) { t.fill(shape.ellipse(x + b, fy, 1.1, 1.6), bank(bk, BASE)); t.set(x + b, fy - 1, bank(bk, LIGHT)); return; }
      const r = 0.9 + (1.3 + s) * open;
      for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU - Math.PI / 2, pr = 0.8 + open * 0.6; t.fill(shape.ellipse(x + b + Math.cos(a) * r, fy + Math.sin(a) * r * 0.85, pr, pr * 0.92), bank(bk, k < 2 || k === 4 ? LIGHT : BASE)); }
      t.set(x + b, fy, bank(2, SHINE));
      if (open > 0.85 && q >= 0.4) { const u = (q - 0.4) / 0.3, px = x + b + Math.sin(u * 5 + i) * 1.5, py = fy - 3 - u * 7; t.set(px, py, bank(2, SHINE)); t.set(px + 1, py, bank(2, LIGHT)); t.set(px, py + 1, bank(2, LIGHT)); t.set(px + 1, py + 1, bank(2, BASE)); }
    },
    pat: (x, y, p, d, tile) => { const n = loopNoise(x, y, p, 47, 8, 0.15, tile); const bl = hash2(Math.floor(x / 2), Math.floor(y / 3), 8); if (n > 0.5 && bl > 0.7) return bl > 0.86 ? LIGHT : BASE; return n > 0.28 + d * 0.12 ? SHADE | HALF : DEEP | HALF; } },
  brew: { pal: 'poison', wob: 0.1, rim: [SHINE, LIGHT], density: 0.8, prop: (t, x, y, p, s) => bubble(t, x, y, p, s),
    pat: (x, y, p, d, tile, a) => { const s = tile ? 0.5 : spiral(a, d, p, 2, 1.6), n = loopNoise(x, y, p, 53, 8, 0.3, tile); return s < 0.14 ? SHINE : s < 0.26 ? LIGHT : n > 0.6 ? LIGHT : n > 0.36 ? BASE : SHADE; } },
  wind: { pal: 'wind', wob: 0.02, density: 0.25, prop: (t, x, y, p, s, i) => { const q = (p + s * 3) % 1, bk = i % 2 ? LIGHT : BASE; t.set(x + Math.sin(q * TAU) * 4, y - q * 8, bk); t.set(x + Math.sin(q * TAU) * 4 + 1, y - q * 8, SHADE); },
    pat: (x, y, p, d, tile, a) => { if (tile) { const g = (((x + Math.sin(y / 5.09) * 3 + p * 32) % 32) + 32) % 32, r = Math.floor(y) % 8; return r === 2 && g < 12 ? (g > 9 ? SHINE : LIGHT) : r === 6 && (g + 14) % 32 < 8 ? BASE | HALF : 0; } const s = spiral(a, Math.pow(d, 0.6), p, 4, 1.8), n = noise2(a * 3 + 20, d * 6, 3); if (s < 0.06 && n > 0.3) return CORE; if (s < 0.14 && n > 0.24) return LIGHT; if (s < 0.24) return BASE | HALF; if (s < 0.4) return SHADE | HALF; return 0; } },
};
/** 다른 이름 → 장판 종류 */
export const ZONE_ALIAS: Readonly<Record<string, string>> = { cold: 'frost', ice: 'frost', snow: 'frost', lightning: 'shock', static: 'shock', holy: 'sanctuary', splat: 'juice', tornado: 'wind', voidRift: 'gravity', thorn: 'vine', roots: 'vine', spore: 'mold', shadow: 'dark' };

export function zoneTile(kind: string): Tones[] {
  const z = ZONES[kind];
  return Array.from({ length: N }, (_, i) => new Tones(32, 32).each((x, y) => z.pat(x, y, i / N, 0.5, 32, Math.atan2(y - 16, x - 16))));
}
/** 원판은 바닥에 누워 세로가 GY로 눌린다. 위에 선 소품(불꽃·고드름·거품)은 크기를 그대로 두고 자리만 타원을 따른다. */
export function zoneSheet(kind: string, R: number, part: '' | 'e' | 'g' | 'p'): ToneSheet {
  const z = ZONES[kind], up = 26, side = 10, w = Math.ceil(R * 2) + side * 2, h = Math.ceil(R * 2 * GY) + up + side, cx = Math.floor(w / 2) + 0.5, cy = Math.floor(R * GY) + up + 0.5;
  const edgeAt = (a: number): number => R * (1 - z.wob * 0.55 + z.wob * (noise2(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + 9, kind.length * 3) * 2 - 1) + (z.wob > 0.04 ? 0.02 * Math.sin(a * 9) : 0));
  // 소품 자리는 해바라기 배열에 흔들림을 준다
  const rnd = seq(kind.length * 7 + Math.round(R)), count = Math.min(60, Math.round(((z.density ?? 0) * R * R) / 100)), spots: { x: number; y: number; s: number; i: number }[] = [];
  for (let i = 0; i < count; i++) { const a = i * 2.39996 + rnd() * 0.5, d = Math.sqrt((i + 0.5) / count) * 0.84 * (0.9 + rnd() * 0.15); spots.push({ x: cx + Math.cos(a) * d * R, y: cy + Math.sin(a) * d * R * GY, s: rnd(), i }); }
  if (z.ringProps) { const n = z.open ? Math.max(6, Math.min(12, Math.round((TAU * R) / 24))) : Math.round((TAU * R * 0.82) / 13); for (let i = 0; i < n; i++) { const a = ((i + rnd() * 0.6) / n) * TAU, e = edgeAt(a) * 0.95; spots.push({ x: cx + Math.cos(a) * e, y: cy + Math.sin(a) * e * GY, s: 0.25 + rnd() * 0.5, i: i + 100 }); } }
  spots.sort((p, q) => p.y - q.y);
  let first: Uint8Array | null = null;
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(w, h), p = fi / N;
    if (part !== 'p')
      if (z.still && first) t.d.set(first); else t.each((x, y) => {
        const dx = x - cx, dy = y - cy, gy = dy / GY, r = len2(dx, gy);
        if (r > R * 1.2) return 0;
        const a = Math.atan2(gy, dx), e = edgeAt(a), d = r / e;
        if (d > 1) return 0;
        // 테두리는 화면 픽셀로: 몸 뒤쪽 절반은 안쪽 띠가 1px 얇고 바깥 선이 한 단 어둡다
        const px = (e - r) * groundK(a), back = sat(-Math.sin(a) * 1.8);
        if (z.rim && px < 1.2) return back > 0.6 ? dimTone(z.rim[0]) : z.rim[0];
        if (z.rim && px < (z.open ? 3.4 : 2.6) - back) return z.rim[1];
        if (part === 'e') return 0;
        // 무늬 자체는 화면 좌표(픽셀 격자 무늬가 깨지지 않게), 소용돌이의 각·거리는 바닥 좌표
        const v = z.pat(dx, dy, p, d, 0, a);
        if (!z.open || !v) return v;
        // 얼룩 무늬만 남기고 나머지는 비운다. 테두리 쪽으로 갈수록 조금 더 찬다
        const m = loopNoise(dx, dy, p, 91, 9, 0.12, 0);
        return m < z.open * 0.86 + d * 0.16 ? v | HALF : 0;
      });
    if (z.still && fi === 0) first = t.d.slice();
    if (part !== 'g' && z.prop) {
      const heap = z.merge ? new Tones(w, h) : null;
      for (const s of spots) {
        // 소품은 작은 칸에 따로 그려 외곽선을 두른 뒤 찍는다
        const bx = Math.floor(s.x) - 24, by = Math.floor(s.y) - 34, one = new Tones(48, 44);
        z.prop(one, s.x - bx, s.y - by, (p + s.s) % 1, s.s, s.i);
        (heap ?? t).stamp(kind === 'fire' || heap ? one : one.outline(LINE), bx, by);
      }
      if (heap) t.stamp(heap.outline(LINE), 0, 0);
    }
    return t;
  });
  return { frames, ax: Math.floor(cx), ay: Math.floor(cy) };
}

export function zoneSprite(nameIn: string, pal = '-', params = 'r40'): Sprite {
  const kind = nameIn in ZONES ? nameIn : ZONE_ALIAS[nameIn] ?? 'sanctuary', z = ZONES[kind], pals = [pal === '-' ? z.pal : pal, ...(z.extra ?? [])].map(vfxPal);
  if (params === 'tile') return sprite(zoneTile(kind).map((t) => t.toBuf(pals)), { fps: 8, loop: true, ax: 0, ay: 0 });
  const R = Math.max(8, Math.min(128, Number(params.match(/r(\d+)/)?.[1] ?? 40))), part = (params.match(/[egp]$/)?.[0] ?? '') as '' | 'e' | 'g' | 'p';
  return sheetSprite(toneMemo(`zone/${kind}/${R}/${part}`, () => zoneSheet(kind, R, part)), pals, { fps: 8, loop: true, half: 0.55 });
}
export function registerZones(reg: ArtRegistry): void {
  reg.prefix('vfx/zone/', (rest) => { const [k, pal, params] = rest.split('/'); return zoneSprite(k, pal, params); }, {
    match: (rest) => { const k = rest.split('/')[0]; return k in ZONES || k in ZONE_ALIAS; },
    ids: () => [...Object.keys(ZONES).flatMap((k) => [`${k}/-/r40`, `${k}/-/tile`]), 'fire/-/r24g', 'fire/-/r24p', 'vine/-/r24e', 'brew/fire/r24'],
  });
}
