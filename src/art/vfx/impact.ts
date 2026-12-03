// 타격과 폭발: 무기 타격 불꽃, 원소 타격, 과즙 폭발과 바닥 얼룩, 원소 폭발, 충격 고리, 지면 균열, 먼지.
import type { Sprite } from '@/core/contracts';
import { hash2, shape, strokeShape } from '../core';
import { sprite, type ArtRegistry } from '../registry';
import { VFX_PALS, vfxPal, type VfxRamp } from './palette';
import { BASE, CORE, DEEP, GY, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, cropSheet, dimTone, groundK, mixN, sat, seq, sheetSprite, toneMemo, type ToneSheet, len2, noise2 } from './raster';
import { dirAngle, elementBit, garnishOf, parseParams, type Garnish } from './slash';

/* ───────────────────────── 무기 타격 불꽃 ───────────────────────── */

/** 베기: 대각으로 가르는 빛줄기. 찍기: 쐐기와 파편. 둔기: 별 모양 충격. 치명: 크게 터지는 별. */
export function hitSheet(kind: string, d: number, juicy = false, g: Garnish = ''): ToneSheet {
  const big = kind === 'crit', size = big ? 128 : 64, c = size / 2, rot = dirAngle(d), rnd0 = seq(kind.length * 3 + 1);
  const shards = Array.from({ length: big ? 14 : 9 }, () => ({ a: rnd0() * TAU, v: 0.5 + rnd0() * 0.5, l: 2 + rnd0() * 4, spread: rnd0() - 0.5 }));
  const frames = Array.from({ length: 6 }, (_, fi) => {
    const t = new Tones(size, size), k = fi / 5;
    if (kind === 'slash' || kind === 'thrust') {
      const L = [15, 24, 25, 22, 17, 11][fi], w = [7, 6, 4, 2.6, 1.6, 1][fi], off = kind === 'thrust' ? 0 : -0.62;
      const top = fi < 3 ? CORE : fi < 5 ? SHINE : LIGHT, drift = [0, 0, 2, 4, 6, 7][fi];
      for (const s of [-1, 1]) {
        const a = rot + off + (s < 0 ? Math.PI : 0), len = kind === 'thrust' && s < 0 ? L * 0.5 : L, x0 = c + Math.cos(a) * drift * 0.6, y0 = c + Math.sin(a) * drift * 0.6;
        t.spike(x0, y0, c + Math.cos(a) * (len + drift * 0.4), c + Math.sin(a) * (len + drift * 0.4), w, (u, sd) => Math.max(SHADE, Math.round(top - u * 2.4 - Math.abs(sd) * 1.4)));
      }
      if (kind === 'slash' && fi < 3) for (const s of [-1, 1]) { const a = rot - 0.62 + (Math.PI / 2) * s, l = [5, 8, 5][fi]; t.spike(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, w * 0.7, (u) => (u > 0.6 ? LIGHT : SHINE)); }
      if (fi < 2) t.hot(c, c, 5 - fi, 5 - fi);
      shards.forEach((s, j) => {
        const a = rot + (kind === 'thrust' ? s.spread * 0.9 : -0.62 + s.spread * 1.1 + (s.a > Math.PI ? Math.PI : 0)), dist = 6 + (1 - (1 - k) ** 2) * 22 * s.v, len = Math.max(0.5, s.l * (1 - k));
        if (fi >= 4) { if (j % 2 === 0) chip(t, c + Math.cos(a) * dist, c + Math.sin(a) * dist, fi < 5 ? LIGHT : BASE); return; }
        if (fi > 0 && s.v > k * 0.9) t.line(c + Math.cos(a) * dist, c + Math.sin(a) * dist, c + Math.cos(a) * (dist + len), c + Math.sin(a) * (dist + len), fi < 3 ? SHINE : LIGHT, 'max');
      });
    } else if (kind === 'chop') {
      // 위에서 찍어 내린 쐐기: 짧고 굵은 세로 빛 + 양옆으로 벌어지는 파편
      const L = [13, 20, 19, 15, 10, 6][fi], w = [12, 11, 8, 5, 3, 1.5][fi], top = fi < 2 ? CORE : fi < 4 ? SHINE : BASE;
      t.spike(c - Math.cos(rot) * L * 0.5, c - Math.sin(rot) * L * 0.5 - (fi < 2 ? 3 : 0), c + Math.cos(rot) * L, c + Math.sin(rot) * L, w, (u, sd) => Math.max(SHADE, Math.round(top - Math.abs(sd) * 2 - u * 1.2)), 0.3);
      for (const [j, s] of shards.entries()) {
        const side = s.a > Math.PI ? 1 : -1, a = rot + side * (0.55 + s.v * 0.8), dist = (1 - (1 - k) ** 2) * 25 * s.v + 3, x = c + Math.cos(a) * dist, y = c + Math.sin(a) * dist + k * k * 6, r = (1.2 + s.l * 0.45) * (1 - k * 0.8);
        if (fi >= 4) { if (j % 2 === 0) chip(t, x, y, fi < 5 ? LIGHT : BASE); continue; }
        if (fi > 0) t.spike(x + Math.cos(a) * r * 1.6, y + Math.sin(a) * r * 1.6, x - Math.cos(a) * r * 2.4, y - Math.sin(a) * r * 2.4, Math.max(1, r * 1.5), fi < 3 ? SHINE : fi < 5 ? LIGHT : SHADE);
      }
      if (fi < 2) t.hot(c, c, 7 - fi * 2, 7 - fi * 2);
    } else if (kind === 'blunt') {
      const n = 9, R = [9, 18, 22, 25, 27, 28][fi], th = [9, 10, 7, 4, 2.4, 1.2][fi];
      if (fi < 2) {
        for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU, l = R * (i % 2 ? 0.72 : 1.1); t.spike(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, 9, (u) => (u < 0.5 ? CORE : u < 0.72 ? SHINE : u < 0.88 ? LIGHT : BASE)); }
        t.hot(c, c, R * 0.6, R * 0.6, [0.7, 0.85, 1]);
      } else if (fi < 4) {
        // 3~4프레임: 바닥에 눌린 충격파. 쐐기와 고리가 모두 바닥 타원(GY)에 눕는다(공중의 해 아이콘처럼 읽히지 않게).
        // 앞쪽(아래) 반은 두껍고 밝으며 뒤쪽(위) 반은 가늘고 한 단 어둡다
        for (let i = 0; i < n; i++) {
          // 쐐기는 앞쪽(화면 아래) 반에만 남아 바닥을 따라 밀려 나간다. 뒤쪽은 고리만
          const a = rot + (i / n) * TAU + 0.12, r0 = R * (i % 2 ? 0.62 : 0.78), l = Math.max(2.5, th * (i % 2 ? 0.8 : 1.3)), back = Math.sin(a) < 0.15;
          if (back) continue;
          const x0 = c + Math.cos(a) * (r0 + l), y0 = c + Math.sin(a) * (r0 + l) * GY, x1 = c + Math.cos(a) * r0 * 0.9, y1 = c + Math.sin(a) * r0 * 0.9 * GY;
          t.spike(x0, y0, x1, y1, Math.max(2, th * (back ? 0.7 : 0.95)), (u) => { const k = fi < 3 ? (u < 0.6 ? CORE : SHINE) : u < 0.5 ? SHINE : LIGHT; return back ? k - 1 : k; });
        }
        const rr = R * 0.66;
        t.each((px, py) => {
          const dx = px - c, dy = (py - c) / GY, r = len2(dx, dy), front = dy > 0, tw = front ? 3.4 - (fi - 2) * 0.9 : 1.6;
          if (r > rr || r < rr - tw / groundK(Math.atan2(dy, dx))) return 0;
          return hash2(Math.floor(((Math.atan2(dy, dx) + Math.PI) / TAU) * 12), 3, 5) > (fi - 2) * 0.25 ? (front ? (fi < 3 ? SHINE : LIGHT) : BASE) : 0;
        });
      }
      // 튀는 돌 조각: 1~4프레임은 둥근 덩이로 날고, 5~6프레임은 가장 멀리 난 4~5개만 3~4px 덩어리로 남아 바닥 쪽으로 떨어진다.
      // 화면에서 푸른 점으로 흩어지지 않게 충격점 가까이(반지름 약 20px 안)에 두고, 끝 두 프레임은 어두운 외곽선을 두른다(아래)
      const keep = shards.map((s, j) => ({ s, j })).sort((p, q) => q.s.v - p.s.v).slice(0, fi === 4 ? 5 : 4).map((e) => e.j);
      shards.forEach((s, j) => {
        const dist = 5 + (1 - (1 - k) ** 2) * 15 * s.v, x = c + Math.cos(s.a) * dist, y = c + Math.sin(s.a) * dist * (fi >= 2 ? 0.8 : 1) - Math.sin(k * Math.PI) * 5 + k * 3 + (fi >= 4 ? (fi - 3) * 1.5 : 0), r = (1 + s.l * 0.4) * (1 - k * 0.75);
        if (fi >= 4) { if (keep.includes(j)) lump(t, x, y, j % 2 === 0, fi < 5 ? LIGHT : BASE); }
        else if (fi > 0) t.ball(x, y, Math.max(1.2, r), Math.max(1.2, r), fi < 3 ? 1 : 0);
      });
    } else {
      // 치명: 네 갈래 큰 별 + 어긋난 작은 별 + 깨진 고리
      const L = [18, 38, 42, 34, 24, 14][fi], w = [12, 13, 9, 6, 3.4, 1.6][fi], top = fi < 3 ? CORE : fi < 5 ? SHINE : BASE, tilt = rot + 0.2 - k * 0.1;
      if (juicy) {
        // 과즙 치명: 제각각인 물살 혀가 한쪽으로 쏠려 튄다
        const rj = seq(9);
        const jt = (u: number, sd: number): number => Math.max(SHADE, Math.round(top - u * 2.2 - Math.abs(sd) * 1.2));
        for (let i = 0; i < 7; i++) {
          const a = rot + (i / 7) * TAU + (rj() - 0.5) * 0.8, l = L * (0.4 + rj() * 0.45) * (1 + 0.3 * Math.cos(a - rot)), ww = w * (0.7 + rj() * 0.7), ex = c + Math.cos(a) * l, ey = c + Math.sin(a) * l * 0.9;
          t.spike(c, c, ex, ey, ww, jt, 0.25);
          if (i % 2 === 0 && fi < 5) t.fill(shape.ellipse(ex, ey, ww * 0.38 + 0.6, ww * 0.34 + 0.6), fi < 3 ? LIGHT : BASE);
        }
        if (fi < 4) t.fill(shape.splat(c, c, [6, 11, 10, 7][fi], [5, 9, 8, 6][fi], 5 + fi, 0.6), (x, y) => (x + y < c * 2 - 3 ? SHINE : LIGHT));
      } else {
        for (let i = 0; i < 4; i++) { const a = tilt + (i * TAU) / 4, l = L * (i % 2 ? 0.72 : 1); t.spike(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, w, (u, sd) => Math.max(SHADE, Math.round(top - u * 2.6 - Math.abs(sd) * 1.6))); }
        for (let i = 0; i < 4; i++) { const a = tilt + Math.PI / 4 + (i * TAU) / 4, l = L * 0.42; t.spike(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, w * 0.8, (u) => Math.max(SHADE, Math.round(top - 1 - u * 2.6))); }
      }
      if (fi < 3) t.hot(c, c, [9, 10, 6][fi], [9, 10, 6][fi]);
      if (fi > 0) {
        const R = 16 + (1 - (1 - k) ** 2) * 24, th = 4 * (1 - k) + 0.8;
        t.each((px, py) => { const dx = px - c, dy = py - c, r = len2(dx, dy); if (r > R || r < R - th) return 0; const sg = (((Math.atan2(dy, dx) + Math.PI) / TAU) * 9) % 9; return hash2(Math.floor(sg), 1, 3) > 0.24 + k * 0.3 && sg % 1 < 0.86 ? (r > R - th * 0.4 ? (fi < 4 ? SHINE : LIGHT) : BASE) : 0; });
        if (!juicy) for (const s of shards) { const dist = 8 + (1 - (1 - k) ** 2) * 36 * s.v, x = c + Math.cos(s.a) * dist, y = c + Math.sin(s.a) * dist, l = s.l * (1 - k) * 1.6; t.spike(x, y, x + Math.cos(s.a) * (l + 2), y + Math.sin(s.a) * (l + 2), 3 * (1 - k) + 1, fi < 4 ? CORE : LIGHT); }
        else shards.slice(0, 8).forEach((s, j) => {
          // 포물선으로 떨어지며 줄어드는 과즙 방울과 씨앗
          const at = (kk: number): [number, number] => { const dist = 7 + (1 - (1 - kk) ** 1.6) * 34 * s.v, z = 16 * (0.5 + s.v * 0.5) * (2.4 * kk - 3 * kk * kk); return [c + Math.cos(s.a) * dist, c + Math.sin(s.a) * dist * 0.8 - z]; };
          const [x, y] = at(k), [px, py] = at(Math.max(0, k - 0.12)), r = (1.4 + s.l * 0.35) * (1 - k * 0.45) - (fi > 3 ? (fi - 3) * 0.6 : 0);
          if (r < 0.8) return;
          if (j % 4 === 3) { t.set(x, y, bank(1, SHINE)); t.set(x + 1, y, bank(1, LIGHT)); return; }
          t.spike(x, y, x + (px - x) * 1.3, y + (py - y) * 1.3, r * 1.7, fi < 3 ? LIGHT : BASE, 0, 'over');
          t.ball(x, y, r, r, fi < 3 ? 0.5 : -0.2, 0, 'over');
        });
      }
    }
    // 원소 모양을 얹는다(색만 바꾼 복제가 되지 않게): 가르는 선을 따라 불꽃·결정·번개 줄기·거품
    if (g && fi >= 1 && fi <= 4) {
      const age = (fi - 1) / 3, la = rot + (kind === 'slash' ? -0.62 : 0), along = kind === 'slash' || kind === 'thrust' ? 20 : 8;
      for (let j = 0; j < 5; j++) {
        if (fi === 4 && j % 2) continue;
        const u = (j / 4) * 2 - 1, side = j % 2 ? 1 : -1, pa = la + side * (Math.PI / 2), off = 3 + age * (g === 'ice' ? 9 : 5) + (kind === 'blunt' || kind === 'chop' ? 8 : 0);
        const x = c + Math.cos(la) * u * along + Math.cos(pa) * off, y = c + Math.sin(la) * u * along + Math.sin(pa) * off - (g === 'ember' || g === 'drip' ? age * 6 : 0);
        elementBit(t, g, x, y, pa, age, j * 7 + fi, 1);
      }
    }
    if (fi < 4) t.outline(fi < 2 ? SHADE : DEEP);
    else if (kind === 'blunt') t.outline(LINE);
    return t;
  });
  return cropSheet(frames, c, c, big ? 3 : 2);
}
/** 3~4px 돌 덩어리: 가로로 누운 4×3 또는 세운 3×4, 한 모서리를 깎는다. 왼쪽 위가 한 단 밝고 오른쪽 아래가 한 단 어둡다 */
function lump(t: Tones, x: number, y: number, wide: boolean, tone: number): void {
  const px = Math.floor(x - (wide ? 2 : 1.5)), py = Math.floor(y - (wide ? 1.5 : 2)), w = wide ? 4 : 3, h = wide ? 3 : 4, hi = (tone & 7) < SHINE ? tone + 1 : tone;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (i === w - 1 && j === 0) continue;
    t.set(px + i, py + j, i === w - 1 || j === h - 1 ? dimTone(tone) : i + j === 0 ? hi : tone);
  }
}
/** 끝 프레임의 조각은 1px 점 대신 2×2 덩이로: 잡티가 아니라 조각으로 읽힌다. */
function chip(t: Tones, x: number, y: number, tone: number): void { const px = Math.floor(x), py = Math.floor(y); t.set(px, py, tone); t.set(px + 1, py, tone); t.set(px, py + 1, dimTone(tone)); t.set(px + 1, py + 1, dimTone(tone)); }

/* ───────────────────────── 원소 타격 ───────────────────────── */

export function elementHitSheet(el: string): ToneSheet {
  const size = 46, c = size / 2, N = 6, rnd0 = seq(el.length * 11 + el.charCodeAt(0));
  const bits = Array.from({ length: 10 }, (_, i) => ({ a: (i + rnd0() * 0.8) * (TAU / 10), v: 0.45 + rnd0() * 0.55, s: rnd0() }));
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(size, size), k = fi / (N - 1), out = 1 - (1 - k) ** 2;
    if (el === 'fire') {
      for (const b of bits.slice(0, 7)) {
        const dist = out * 13 * b.v, x = c + Math.cos(b.a) * dist, y = c + Math.sin(b.a) * dist * 0.7 - out * 7 * b.s, r = (5.4 - k * 4.6) * (0.6 + b.s * 0.5);
        if (r > 0.7) t.spike(x, y + r, x + Math.cos(b.a) * 2, y - r * 2.2, r * 2, (u) => Math.max(DEEP, Math.round((fi < 2 ? 7.4 : fi < 4 ? 6.2 : 4.4) - u * 3.4)), 0.35);
      }
      if (fi < 2) t.hot(c, c, 8 - fi * 2, 8 - fi * 2);
    } else if (el === 'cold') {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.26, len = [7, 15, 17, 17, 18, 18][fi] * (i % 2 ? 0.7 : 1), inner = fi < 3 ? 0 : (fi - 2) * 4.5, w = [6, 6, 5, 4, 3, 1.6][fi];
        if (inner < len) t.spike(c + Math.cos(a) * inner, c + Math.sin(a) * inner, c + Math.cos(a) * len, c + Math.sin(a) * len, w, (u, sd) => (fi < 2 && u < 0.35 ? CORE : sd > 0.1 ? (fi < 4 ? BASE : SHADE) : fi < 4 ? SHINE : LIGHT));
      }
      if (fi < 2) t.hot(c, c, 6, 6, [0.5, 0.8, 1]);
      for (const b of bits) if (fi > 1 && b.v > k * 0.8) { const x = c + Math.cos(b.a + 0.3) * (6 + out * 15 * b.v), y = c + Math.sin(b.a + 0.3) * (6 + out * 15 * b.v); t.set(x, y, SHINE); if (b.s > 0.6) t.glint(x, y, 1); }
    } else if (el === 'lightning') {
      for (let i = 0; i < 5; i++) {
        if (fi > 3 && i % 2) continue;
        const a0 = (i / 5) * TAU + fi * 1.1; let x = c, y = c;
        const segs = 4, len = [9, 18, 20, 17, 13, 9][fi] / segs;
        for (let j = 0; j < segs; j++) { const a = a0 + (hash2(i * 7 + j, fi, 3) - 0.5) * 1.7, nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len; t.line(x, y, nx, ny, fi < 3 ? (j < 1 ? CORE : j < 2 ? SHINE : LIGHT) : j < 2 ? LIGHT : BASE, 'max'); if (fi < 3 && j < 2) t.line(x + 1, y, nx + 1, ny, LIGHT, 'max'); x = nx; y = ny; }
        if (fi > 0 && fi < 4) t.glint(x, y, 1);
      }
      if (fi < 3) t.hot(c, c, 6 - fi * 1.6, 6 - fi * 1.6, [0.4, 0.75, 1]);
    } else if (el === 'poison') {
      for (const b of bits) {
        const dist = out * 15 * b.v, x = c + Math.cos(b.a) * dist, y = c + Math.sin(b.a) * dist * 0.8 + k * k * 5, r = (4.6 - k * 3.6) * (0.55 + b.s * 0.5);
        if (fi < 2) t.spike(c, c, c + Math.cos(b.a) * (6 + dist), c + Math.sin(b.a) * (5 + dist), 5, (u) => (u > 0.75 ? SHADE : BASE));
        if (r > 0.6) { t.ball(x, y, r, r, fi < 2 ? 0.6 : 0); if (b.s > 0.5 && r > 2 && fi > 1) t.erase(shape.ellipse(x + 0.4, y + 0.4, r - 1.3)); }
      }
      if (fi < 2) t.ball(c, c, 7 - fi, 6 - fi, 1);
    } else {
      for (const b of bits) { const a = b.a, r0 = 3 + out * 8, r1 = r0 + (1 - k) * 12 * b.v + 1; t.spike(c + Math.cos(a) * r0, c + Math.sin(a) * r0, c + Math.cos(a) * r1, c + Math.sin(a) * r1, 4 * (1 - k) + 1, (u) => (fi < 3 ? (u < 0.5 ? CORE : SHINE) : u < 0.5 ? LIGHT : BASE)); }
      if (fi < 2) t.hot(c, c, 8 - fi * 3, 8 - fi * 3, [0.6, 0.85, 1]);
    }
    // 번개는 금색 테 + 청색 반투명 가장자리 1px(청색은 바깥에만)
    if (el === 'lightning') { if (fi < 5) t.outline(SHADE); return fi < 3 ? t.halo(1, DEEP) : t; }
    if (fi < 5) t.outline(el === 'fire' ? DEEP : LINE);
    return t;
  });
  return cropSheet(frames, c, c, 2);
}

/* ───────────────────────── 과즙 폭발 ───────────────────────── */

interface Flier { a: number; v: number; r: number; up: number }
/** 튀는 방울의 τ(0~1) 자리: 바닥 위 거리는 점점 느려지고 높이는 포물선이라 끝에는 아래로 떨어진다. */
function flight(f: Flier, R: number, tau: number, c: number, cy: number): [number, number] {
  const d = R * (0.3 + f.v * 1.25 * (1 - (1 - tau) ** 1.5)), z = R * f.up * 0.9 * (2.4 * tau - 3 * tau * tau);
  return [c + Math.cos(f.a) * d, cy + Math.sin(f.a) * d * 0.74 - z];
}

/** 은행: 0 과즙, 1 씨앗, 2 잎. 크기 R(픽셀). 8프레임. 한쪽으로 쏠려 터지고, 조각 크기와 각도가 제각각이며, 방울은 포물선으로 떨어지며 줄어든다. */
export function juiceSheet(R: number, seed = 1): ToneSheet {
  const rnd = seq(seed * 13 + Math.round(R)), N = 8;
  // 시드마다 혀·방울 수가 2~3개씩 달라 여러 종이 함께 터져도 같은 모양이 반복되지 않는다
  const nT = (R < 14 ? 6 : R < 26 ? 9 : 12) + (seed % 3) - 1, nD = (R < 14 ? 7 : R < 26 ? 13 : 22) + ((seed * 7) % 5) - 2, nS = R < 14 ? 3 : R < 26 ? 6 : 10;
  // 맞은 쪽 반대로 쏠린다: 시드마다 방향이 다르다
  const bias = seed * 2.39996 + 0.7 + rnd() * 0.6, pull = (a: number): number => 1 + 0.42 * Math.cos(a - bias);
  const tongues = Array.from({ length: nT }, (_, i) => { const a = ((i + 0.5) / nT) * TAU + (rnd() - 0.5) * 0.87, size = 0.5 + rnd(); return { a, size, l: (0.55 + rnd() * 0.4) * pull(a) * (0.8 + size * 0.25), w: 0.13 + 0.12 * size, bend: (rnd() - 0.5) * 0.5 }; });
  const drops: Flier[] = Array.from({ length: nD }, (_, i) => { const a = i % 3 === 2 ? rnd() * TAU : bias + (rnd() - 0.5) * 2.6; return { a, v: (0.45 + rnd() * 0.7) * pull(a), r: (0.05 + rnd() * 0.09) * R + 1.2, up: 0.35 + rnd() * 0.8 }; });
  const seeds: Flier[] = Array.from({ length: nS }, () => { const a = bias + (rnd() - 0.5) * 3.4; return { a, v: (0.35 + rnd() * 0.6) * pull(a), r: 1, up: 0.5 + rnd() * 0.8 }; });
  // 가장 빠른 방울 셋은 2~4프레임에 진행 방향으로 길게 늘어난다(꼬리는 지나온 쪽)
  const fast = new Set(drops.map((d, i) => [d.v * (1 + d.r / R), i] as const).sort((p, q) => q[0] - p[0]).slice(0, 3).map(([, i]) => i));
  // 가장 멀리 가는 방울 + 4px이 들어가게 넉넉히 잡고 나중에 잘라 낸다
  const size = Math.ceil(R * 2 * (0.3 + 1.25 * 1.42) + R * 1.2) + 16, c = size / 2, cy = size / 2;
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(size, size), tau = fi / (N - 1);
    if (fi === 0) {
      // 터지는 순간: 껍질이 한쪽으로 부풀며 찢어진다
      // 뾰족한 가시 대신 둥근 혹으로 부푼다(1px 끝이 삐져나오지 않게)
      t.ball(c, cy, R * 0.6, R * 0.54, 0.3);
      for (const g of tongues) if (g.size > 0.9) { const l = (R * 0.45 * g.l + R * 0.25) * 0.62, q = Math.max(1.8, R * g.w * 1.25); t.fill(shape.ellipse(c + Math.cos(g.a) * l, cy + Math.sin(g.a) * l * 0.88, q, q * 0.9), BASE); }
      t.tidy(3);
      t.bevel(Math.max(2.5, R * 0.24), 0.2);
      t.hot(c - R * 0.12, cy - R * 0.12, R * 0.3, R * 0.27, [0.5, 0.8, 1]);
      return t.outline(LINE);
    }
    if (fi < 5) {
      const reach = R * [0, 0.95, 1.25, 1.42, 1.5][fi];
      for (const g of tongues) {
        const l = reach * g.l, a1 = g.a + g.bend * 0.4, ex = c + Math.cos(a1) * l, ey = cy + Math.sin(a1) * l * 0.88, w = R * g.w;
        if (fi < 3) {
          t.spike(c, cy, ex, ey, w * [0, 2.8, 2.1][fi], BASE);
          if (g.size > 0.8) { const q = Math.max(1.3, w * 0.62 * g.size); t.fill(shape.ellipse(ex, ey, q, q * 0.9), BASE); }
        } else {
          // 혀가 끊어져 크기가 다른 눈물방울이 된다
          const i0 = l * [0, 0, 0, 0.42, 0.66][fi], q = w * [0, 0, 0, 0.75, 0.6][fi] * (0.7 + g.size * 0.4);
          if (fi === 4 && g.size < 0.75) continue;
          // 바깥쪽이 둥글고 안쪽으로 꼬리가 끌리는 물방울
          const tx2 = ex - Math.cos(a1) * q * 0.5, ty2 = ey - Math.sin(a1) * q * 0.5 * 0.88;
          t.spike(c + Math.cos(g.a) * i0, cy + Math.sin(g.a) * i0 * 0.88, tx2, ty2, Math.max(2, q * 1.5), BASE, 0.95);
          t.fill(shape.ellipse(tx2, ty2, Math.max(1.2, q * 0.72), Math.max(1.1, q * 0.66)), BASE);
        }
      }
      if (fi < 4) {
        const br = R * [0, 0.72, 0.7, 0.6][fi];
        t.fill(shape.splat(c + Math.cos(bias) * R * 0.08 * fi, cy + Math.sin(bias) * R * 0.06 * fi, br, br * 0.86, seed + fi, 0.55), BASE);
        if (fi === 3) t.erase(shape.splat(c, cy + 0.5, br * 0.7, br * 0.58, seed + 9, 0.8));
      }
    }
    drops.forEach((d, i) => {
      // 6~8프레임은 한 프레임에 1px씩 줄어든다. 큰 방울 셋은 마지막까지 점으로 남는다
      let r = fi < 5 ? d.r * (1.05 - tau * 0.15) : d.r - (fi - 4);
      if (r < 0.8 && i < 3) r = 0.8;
      if (r < 0.8) return;
      const [x, y] = flight(d, R, tau, c, cy);
      t.fill(shape.ellipse(x, y, r, r), BASE);
      // 지나온 길을 따라 짧게 끌린다
      const long = fast.has(i) && fi >= 1 && fi <= 3;
      if ((fi >= 1 && fi < 6 && r > 1.2) || long) { const [px, py] = flight(d, R, Math.max(0, tau - 0.07), c, cy), k = long ? [0, 3.6, 3, 2.2][fi] : 1.6; t.spike(x, y, x + (px - x) * k, y + (py - y) * k, Math.max(2, r * (long ? 1.8 : 1.6)), BASE, 0, 'over'); }
    });
    t.bevel(Math.max(2.2, R * 0.2), 0, 0, (x, y) => (((x - c) * -0.5 + (y - cy) * -0.62) / R) * 0.14 + (fi === 1 ? 0.05 : -0.05));
    // 3프레임 가운데: 어두운 속살과 젤리 속 씨앗(과육 질감)
    if (fi === 2) {
      const ir = R * 0.42, ox = c + Math.cos(bias) * R * 0.16, oy = cy + Math.sin(bias) * R * 0.12;
      // 얼룩진 어두운 속살 위에 씨앗이 흩어진다(규칙적인 무늬를 피한다)
      t.fill(shape.splat(ox, oy, ir, ir * 0.82, seed + 4, 0.45), (x, y) => { const n = noise2(x * 0.32 + seed, y * 0.32, 61); return n > 0.6 ? DEEP : n > 0.3 ? SHADE : BASE; }, 'atop');
      const rs = seq(seed + 41), nSeed = Math.round(3 + R / 5);
      for (let j = 0; j < nSeed; j++) {
        const a = rs() * TAU, d = Math.sqrt(rs()) * ir * 0.8, sx = ox + Math.cos(a) * d, sy2 = oy + Math.sin(a) * d * 0.82;
        if ((t.get(Math.floor(sx), Math.floor(sy2)) & 0xf0) !== 0 || !t.get(Math.floor(sx), Math.floor(sy2))) continue;
        t.set(sx, sy2, bank(1, LIGHT)); t.set(sx + (rs() > 0.5 ? 1 : 0), sy2 + 1, bank(1, BASE));
      }
    }
    // 젖은 윤기: 큰 덩어리의 왼쪽 위에 흰 점
    if (fi > 0 && fi < 4) for (const g of tongues) { const q = [0, 0.5, 0.75, 1][fi] * R * g.l, x = Math.floor(c + Math.cos(g.a) * q - 1), y = Math.floor(cy + Math.sin(g.a) * q * 0.88 - 1); if (g.size > 0.9 && t.get(x, y) && t.get(x - 1, y - 1) && (t.get(x, y) & 0xf0) === 0) { t.set(x, y, SHINE); if (R > 16) t.set(x + 1, y, SHINE); } }
    if (fi === 1) t.hot(c, cy, R * 0.34, R * 0.3, [0.45, 0.72, 1]);
    for (const s of seeds) {
      const [x, y] = flight(s, R, tau * 0.95, c, cy);
      t.set(x, y, bank(1, SHINE)); t.set(x + 1, y, bank(1, LIGHT)); if (R > 16) t.set(x, y + 1, bank(1, BASE));
    }
    return t.outline(LINE);
  });
  return cropSheet(frames, Math.floor(c), Math.floor(cy), 2);
}

/** 바닥에 남는 얼룩. 반투명 가장자리와 굳은 윤기. 종류 0~7. */
export function stainTones(n: number, R: number): Tones {
  const w = Math.ceil(R * 2.5) + 4, h = Math.ceil(R * 2) + 4, t = new Tones(w, h), cx = w / 2, cy = h / 2, rnd = seq(n * 17 + 5);
  const main = shape.splat(cx, cy, R, R * 0.76, n * 3 + 2, 0.35 + rnd() * 0.5);
  t.fill(main, SHADE);
  t.fill(shape.splat(cx - 0.5, cy - 0.5, R * 0.74, R * 0.54, n * 3 + 3, 0.5), BASE, 'atop');
  // 튄 방울
  for (let i = 0; i < 5 + n; i++) { const a = rnd() * TAU, d = R * (0.8 + rnd() * 0.42), r = 0.8 + rnd() * R * 0.12; t.fill(shape.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.76, r, r * 0.85), SHADE); }
  // 아래쪽 어두운 가장자리, 왼쪽 위 윤기
  const src = t.clone();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (src.get(x, y) && !src.get(x, y + 1)) t.set(x, y, DEEP);
  for (let i = 0; i < Math.max(1, R / 6); i++) { const x = cx - R * (0.15 + rnd() * 0.35), y = cy - R * (0.1 + rnd() * 0.25); t.fill(shape.ellipse(x, y, 1 + R * 0.09, 0.8), LIGHT, 'atop'); }
  for (let i = 0; i < Math.round(R / 5); i++) { const x = cx + (rnd() - 0.5) * R, y = cy + (rnd() - 0.5) * R * 0.7; if (t.get(Math.floor(x), Math.floor(y))) { t.set(x, y, bank(1, LIGHT)); t.set(x + 1, y, bank(1, BASE)); } }
  return t;
}

/** 얼룩이 세 프레임 동안 퍼진 뒤 마지막 프레임에서 멈춘다(반복하지 않는다). 기준점은 가운데 아래. */
export function stainSheet(n: number, R: number): Tones[] {
  const full = stainTones(n, R), w = full.w, h = full.h;
  return [0.5, 0.8, 1, 1].map((k) => { if (k === 1) return full; const s = stainTones(n, R * k); return new Tones(w, h).stamp(s, Math.round((w - s.w) / 2), Math.round((h - s.h) / 2)); });
}

/* ───────────────────────── 폭발 ───────────────────────── */

interface Puff { a: number; d: number; r: number; delay: number; s: number }

/**
 * 불덩이 2~5프레임: 송이들을 한 덩어리로 합쳐 칠한다. 송이마다 둥근 하이라이트를 주면 빵·콜리플라워로 읽히므로
 * 열(가운데가 뜨겁고 아래·가장자리가 식음)은 덩어리 전체로 재고, 밝은 면은 덩어리 위쪽에 하나만 둔다.
 * 송이 경계는 앞 송이 아래 가장자리에 한 단 어두운 홈만 남긴다. 연기는 여기서 그리지 않는다(smokeColumn이 불 뒤에 깐다).
 */
function fireMass(t: Tones, sorted: readonly Puff[], fi: number, k: number, R: number, c: number, rise: number): void {
  const fire = new Tones(t.w, t.h);
  let discs = 0;
  for (const p of sorted) {
    const age = sat((k - p.delay * 0.5) / (1 - p.delay * 0.5)), dist = R * (0.25 + p.d * 0.75) * (1 - (1 - age) ** 2.6);
    const x = c + Math.cos(p.a) * dist, y = c + Math.sin(p.a) * dist * GY - age * age * R * rise;
    const grow = age < 0.35 ? 0.95 + age * 0.9 : 1.26 - (age - 0.35) * (0.7 + p.s * 0.75), r = R * p.r * grow * 1.15;
    if (r < 1) continue;
    fire.fill(shape.ellipse(x, y, r, r * 0.95), BASE);
    discs++;
  }
  // 덩어리의 경계 상자로 열을 잰다
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < t.h; y++) for (let x = 0; x < t.w; x++, i++) if (fire.d[i]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0 || !discs) return;
  const mx = (x0 + x1 + 1) / 2, my = (y0 + y1 + 1) / 2, hw = (x1 - x0 + 1) / 2, hh = (y1 - y0 + 1) / 2;
  const base = [0, 6.3, 5.7, 5, 4.2][fi], span = [0, 2, 2.4, 2.6, 2.4][fi];
  // 하나뿐인 밝은 면: 덩어리 윗부분 왼쪽에 누운 타원
  const hiX = mx - hw * 0.18, hiY = y0 + hh * 0.42, hiRx = hw * 0.42, hiRy = hh * 0.24;
  for (let y = 0, i = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++, i++) {
      if (!fire.d[i]) continue;
      const nx = (x + 0.5 - mx) / hw, ny = (y + 0.5 - my) / hh, q = Math.min(1, len2(nx, ny));
      // 덩어리 안 열의 얼룩: 큰 잡음 한 겹으로 동심 띠를 깨서 뭉게뭉게 끓는 면으로 만든다
      let v = base - span * q ** 1.6 - Math.max(0, ny) * 0.9 + (noise2((x + 0.5) / (R * 0.2), (y + 0.5) / (R * 0.2), fi * 5 + 1) - 0.5) * 1.3;
      if (((x + 0.5 - hiX) / hiRx) ** 2 + ((y + 0.5 - hiY) / hiRy) ** 2 < 1) v += 0.9;
      // 5프레임: 꼭대기가 식어 연기 쪽으로 어두워진다
      if (fi === 4 && ny < -0.35) v -= (-0.35 - ny) * 2.2;
      fire.d[i] = Math.min(CORE, Math.max(DEEP, Math.round(v)));
    }
  t.stamp(fire, 0, 0);
}
/**
 * 불 폭발 5~8프레임의 연기(은행 1): 외곽선 없는 어두운 기둥 하나. 5프레임에 불 꼭대기(fireTop) 뒤에서 솟기 시작해
 * 프레임마다 2~3px(큰 폭발은 조금 더) 위로 오르고, 위로 갈수록 엷어져(반투명 → 바람에 뜯긴 듯 성긴 점) 사라진다.
 * 명암은 세 단뿐이다: 몸 SHADE, 빛 받는 왼쪽 위 가장자리 BASE, 오른쪽 아래 가장자리 DEEP. 불 뒤에 깔리므로 'under'로 찍는다.
 */
function smokeColumn(fi: number, R: number, c: number, fireTop: number, w: number, h: number): Tones {
  const j = fi - 4, s = new Tones(w, h), step = 2 + R * 0.03;
  // 밑동은 불 꼭대기 아래(5프레임에는 불이 가린다), 기둥은 프레임마다 오르며 길어진다
  // 밑동은 불 꼭대기 아래(5프레임에는 불이 가린다), 기둥은 프레임마다 오르며 길어진다
  const foot = fireTop + R * 0.3 - j * step, H = R * [0.62, 0.7, 0.78, 0.84][j], N = 4;
  const puffs: { x: number; y: number; rx: number; ry: number }[] = [];
  for (let n = 0; n < N; n++) {
    const v = n / (N - 1), y = foot - v * H, x = c + R * 0.02 + Math.sin(v * 2.2 + j * 0.6 + n * 1.3) * R * 0.05 + v * v * j * R * 0.03;
    let r = R * (0.27 - v * 0.09 + v * v * 0.03 * j);
    if (n === 0) r *= [1, 0.95, 0.8, 0.62][j];
    if (r >= 1.2) puffs.push({ x, y, rx: r * 1.08, ry: r * 0.9 });
  }
  for (const p of puffs) s.fill(shape.ellipse(p.x, p.y, p.rx, p.ry), bank(1, SHADE));
  const top = foot - H - R * 0.22, body = s.clone();
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (!s.d[i]) continue;
      // 명암은 기둥 전체의 가장자리로 잰다(송이마다 칠하면 나사·동전 더미처럼 줄이 진다): 왼쪽 위 가장자리 2px이 밝고, 오른쪽 아래 1~2px이 어둡다
      const e = (dx: number, dy: number): boolean => !body.get(x + dx, y + dy);
      const tone = e(-1, -1) || e(0, -1) || e(-1, -2) || e(-2, -1) || e(0, -2) ? BASE : e(1, 1) || e(1, 0) || e(0, 1) || e(2, 1) || e(1, 2) ? DEEP : SHADE;
      // 엷어짐: 높이 비율 u(0 밑동~1 꼭대기). 위쪽은 반투명, 더 위는 잡음으로 뜯겨 흩어진다
      const u = sat((foot - (y + 0.5)) / Math.max(1, foot - top)), n = noise2((x + 0.5) * 0.45, (y + 0.5) * 0.45 + j * 3, 23);
      let v = bank(1, tone);
      if (u + (noise2((x + 0.5) * 0.3, (y + 0.5) * 0.3, 57) - 0.5) * 0.3 > [1.1, 0.72, 0.46, 0.2][j]) v |= HALF;
      if (u > [1.1, 0.9, 0.66, 0.42][j] && n < 0.25 + (u - 0.4) * [0, 0.6, 0.9, 1.2][j]) v = 0;
      s.d[i] = v;
    }
  return s.tidy(2, false);
}
/** 불 폭발 5프레임 불덩이의 꼭대기 y. 연기 기둥이 여기서 솟는다 */
function fireTopOf(sorted: readonly Puff[], R: number, c: number, size: number, rise: number): number {
  const t = new Tones(size, size);
  fireMass(t, sorted, 4, 4 / 7, R, c, rise);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (t.d[y * size + x]) return y;
  return c - R * 0.4;
}
/** 원소 폭발 8프레임. 은행: 0 주 팔레트, 1 연기·먼지. */
export function boomSheet(el: string, R: number): ToneSheet {
  // 불은 연기 기둥이 위로 오를 자리를 더 둔다(끝에서 쓰인 경계로 잘라 내므로 빈 자리는 남지 않는다)
  const size = Math.ceil(R * (el === 'fire' ? 3.4 : 2.5)) + 16, c = size / 2, N = 8, rnd = seq(el.length * 7 + el.charCodeAt(0) + R);
  const nP = Math.round(10 + R / 3);
  const puffs: Puff[] = Array.from({ length: nP }, (_, i) => ({ a: ((i + rnd() * 0.7) / nP) * TAU, d: i < nP * 0.3 ? rnd() * 0.4 : 0.55 + rnd() * 0.4, r: 0.2 + rnd() * 0.16, delay: rnd() * 0.12, s: rnd() }));
  const bits = Array.from({ length: Math.round(8 + R / 2.4) }, () => ({ a: rnd() * TAU, v: 0.6 + rnd() * 0.65, s: rnd(), life: 0.5 + rnd() * 0.5 }));
  let top5 = NaN;
  const fireTop = (): number => (Number.isNaN(top5) ? (top5 = fireTopOf([...puffs].sort((p, q) => Math.sin(p.a) * p.d - Math.sin(q.a) * q.d), R, c, size, 0.34)) : top5);
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(size, size), k = fi / (N - 1), out = 1 - (1 - k) ** 2.6;
    if (el === 'fire' || el === 'poison') {
      const gas = el === 'poison';
      if (fi === 0) { t.hot(c, c, R * 0.62, R * 0.62, [0.55, 0.78, 1]); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.15, l = R * (i % 2 ? 0.75 : 1); t.spike(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, R * 0.22, (u) => (u > 0.7 ? LIGHT : SHINE)); } return t.outline(gas ? SHADE : BASE); }
      // 덩이는 바닥 원(눌린 타원)을 따라 퍼지고 위로 솟는다. 몸 뒤쪽 덩이는 한 단 어둡다
      const rise = gas ? 0.16 : 0.34;
      const sorted = [...puffs].sort((p, q) => Math.sin(p.a) * p.d - Math.sin(q.a) * q.d);
      if (!gas) {
        if (fi < 5) fireMass(t, sorted, fi, k, R, c, rise);
      } else for (const p of sorted) {
        const age = sat((k - p.delay * 0.5) / (1 - p.delay * 0.5)), dist = R * (0.25 + p.d * 0.75) * (1 - (1 - age) ** 2.6), back = Math.sin(p.a) < -0.15;
        const x = c + Math.cos(p.a) * dist, y = c + Math.sin(p.a) * dist * GY - age * age * R * rise;
        if (fi < 5) {
          const grow = age < 0.35 ? 0.95 + age * 0.9 : 1.26 - (age - 0.35) * (0.7 + p.s * 0.75), r = R * p.r * grow * 1.15;
          if (r < 1) continue;
          t.ball(x, y, r, r * 0.95, [1.3, 0.8, 0.4, 0.1][fi - 1] + (0.5 - p.d) * 1.1 - (back ? 0.4 : 0), 0);
          continue;
        }
        const j = fi - 5;
        if (p.s > [0.9, 0.7, 0.5][j]) continue;
        const pull = [0.3, 0.5, 0.64][j], up = R * 0.1 + (j + 1) * (2 + R * 0.03) + p.s * 2;
        const r = R * p.r * [0.6, 0.47, 0.34][j] * (0.85 + (1 - p.s) * 0.3);
        if (r < 1) continue;
        t.ball(c + (x - c) * (1 - pull), c + (y - c) * (1 - pull) - up, r, r * 0.9, -(back ? 0.35 : 0), 0);
      }
      for (const b of bits) {
        if (k > b.life + 0.12) continue;
        const d = R * (0.4 + out * 0.78 * b.v), x = c + Math.cos(b.a) * d, y = c + Math.sin(b.a) * d * GY - (gas ? 0 : k * R * 0.3) + (gas ? k * k * R * 0.2 : 0);
        if (gas) { const r = 1 + b.s * R * 0.07; t.ball(x, y, r, r, 0.5); if (r > 2.2 && fi > 2) { t.erase(shape.ellipse(x + 0.3, y + 0.3, r - 1.2)); t.set(x - r * 0.4, y - r * 0.4, SHINE); } }
        else if (b.s > 0.55) t.line(x, y, x - Math.cos(b.a) * (4 - k * 3), y - Math.sin(b.a) * (4 - k * 3) * GY, fi < 4 ? SHINE : LIGHT, 'over');
        else t.set(x, y, fi < 5 ? LIGHT : BASE);
      }
      // 외곽선은 불덩이와 불씨에만 두른다. 연기(불 폭발 5~8프레임)는 외곽선 없이 불 뒤에 깔린다
      t.outline(fi >= 5 ? DEEP : LINE);
      if (!gas && fi >= 4) t.stamp(smokeColumn(fi, R, c, fireTop(), t.w, t.h), 0, 0, 'under');
      // 5프레임 독: 엷은 구멍
      if (gas && fi === 4) { const h = R * 0.3; t.erase(shape.splat(c + R * 0.06, c - k * R * 0.04, h, h * 0.72, fi + 3, 0.6)); }
      return t;
    }
    if (el === 'cold') {
      if (fi === 0) { t.hot(c, c, R * 0.42, R * 0.42, [0.6, 0.85, 1]); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, l = R * (i % 2 ? 0.5 : 0.75); t.spike(c, c, c + Math.cos(a) * l, c + Math.sin(a) * l, R * 0.2, (u) => (u < 0.7 ? CORE : SHINE)); } return t.outline(SHADE); }
      const n = Math.round(9 + R / 5);
      if (fi < 3) t.hot(c, c, R * [0.6, 0.42, 0.28][fi], R * [0.6, 0.42, 0.28][fi], [0.5, 0.8, 1]);
      // 바닥 서리 고리
      if (fi > 0 && fi < 7) { const rr = R * (0.55 + out * 0.42); t.each((px, py) => { const gy = (py - c) / GY, r = len2(px - c, gy), a = Math.atan2(gy, px - c), ws = Math.max(1, (R * 0.2 * (1 - k) + 1) * groundK(a) - sat(-Math.sin(a) * 1.8)); return r < rr && (rr - r) * groundK(a) < ws && noise2(a * 5 + 10, r * 0.2, 5) > 0.35 + k * 0.4 ? (fi < 4 ? (gy < 0 ? SHADE : BASE) | HALF : SHADE | HALF) : 0; }); }
      for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i < n; i++) {
          const a = ((i + (pass ? 0.5 : 0) + (hash2(i, pass, 3) - 0.5) * 0.5) / n) * TAU, full = R * (pass ? 0.72 : 1) * (0.72 + hash2(i, 5, pass) * 0.36), grow = [0.45, 0.92, 1.04, 1, 1, 1.02, 1.05, 1.08][fi];
          const len = full * grow, w = R * 0.17 * (pass ? 1.15 : 0.95) * (fi < 5 ? 1 : 1 - (fi - 4) * 0.27), inner = fi < 4 ? R * 0.06 : R * (0.06 + (fi - 3) * 0.2) * (0.7 + hash2(i, 9, pass) * 0.6);
          if (inner > len - 2 || (fi > 4 && hash2(i, pass, 77) < (fi - 4) * 0.2)) continue;
          // 결정은 바닥 타원을 따라 눕되 솟은 부피가 남게 세로를 덜 누른다
          const up = pass ? -R * 0.06 : 0, lit = -Math.sin(a) * 0.62 - Math.cos(a) * 0.5;
          t.spike(c + Math.cos(a) * inner, c + Math.sin(a) * inner * GY + up, c + Math.cos(a) * len, c + Math.sin(a) * len * 0.72 + up, Math.max(1.6, w), (u, sd) => { const face = sd * (Math.cos(a) > 0 ? 1 : -1); return u > 0.86 ? CORE : face < -0.1 ? (lit > 0 ? SHINE : LIGHT) : face < 0.45 ? (lit > 0 ? LIGHT : BASE) : SHADE; }, 0.12, 'over');
        }
      for (const b of bits) if (fi > 0 && k < b.life) { const d = R * (0.4 + out * 0.75 * b.v), x = c + Math.cos(b.a) * d, y = c + Math.sin(b.a) * d * GY - Math.sin(k * Math.PI) * R * 0.15; if (b.s > 0.6) t.glint(x, y, fi < 4 ? 2 : 1); else { t.set(x, y, SHINE); t.set(x + 1, y + 1, LIGHT); } }
      return t.outline(LINE);
    }
    if (el === 'lightning') {
      if (fi < 3) t.hot(c, c, R * [0.5, 0.4, 0.24][fi], R * [0.5, 0.4, 0.24][fi], [0.45, 0.72, 1]);
      const rr = R * (0.45 + out * 0.5), th = R * 0.1 * (1 - k) + 1;
      if (fi > 0 && fi < 7) {
        const n = 40; let px = 0, py = 0;
        // 바닥을 기는 전기 고리: 눌린 타원, 몸 뒤쪽 절반은 한 단 어둡고 얇다
        for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, jr = rr + (hash2(i % n, fi, 2) - 0.5) * R * 0.24, x = c + Math.cos(a) * jr, y = c + Math.sin(a) * jr * GY, back = Math.sin(a) < 0; if (i > 0 && hash2(i, fi, 8) > 0.12 + k * 0.5) { const tone = fi < 3 ? CORE : fi < 5 ? SHINE : LIGHT; t.line(px, py, x, y, back ? tone - 1 : tone, 'max'); if (th > 2 && !back) t.line(px, py + 1, x, y + 1, LIGHT, 'max'); } px = x; py = y; }
      }
      const arms = Math.round(6 + R / 12);
      for (let i = 0; i < arms; i++) {
        if (fi > 3 && hash2(i, fi, 5) < 0.4 + (fi - 4) * 0.15) continue;
        // 가지는 바닥을 긴다: 공중 섬광(구)만 둥글고 가지·잔해는 다른 폭발과 같은 바닥 타원(GY) 안에 눕는다
        const a0 = (i / arms) * TAU + fi * 0.7, segs = Math.max(4, Math.round(R / 6)), len = (R * [0.6, 0.95, 1.05, 1, 0.95, 0.9, 0.85, 0.8][fi]) / segs, sy = fi < 2 ? 0.72 : GY; let x = c, y = c;
        for (let j = 0; j < segs; j++) {
          const a = a0 + (hash2(i * 13 + j, fi, 4) - 0.5) * 1.9, nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len * sy;
          if (fi < 5 || j > segs * 0.4) { const core = fi < 2 ? CORE : fi < 4 ? (j < segs * 0.5 ? CORE : SHINE) : fi < 6 ? LIGHT : BASE; t.line(x, y, nx, ny, core, 'max'); if (fi < 3 && j < segs * 0.6) t.line(x + 1, y, nx + 1, ny, SHINE, 'max'); if (hash2(i + j * 3, fi, 9) > 0.75) { const b = a + (hash2(j, i, fi) > 0.5 ? 0.9 : -0.9); t.line(nx, ny, nx + Math.cos(b) * len * 1.4, ny + Math.sin(b) * len * 1.4 * sy, fi < 4 ? LIGHT : BASE, 'max'); } }
          x = nx; y = ny;
        }
        if (fi > 0 && fi < 5) t.glint(x, y, 2);
      }
      t.outline(SHADE);
      return fi < 4 ? t.halo(1, DEEP) : t;
    }
    if (el === 'dark') {
      // 안으로 빨려드는 나선 하나 → 한 점으로 꺼졌다가 바닥 고리로 터진다. 가시 별·포도송이 덩이를 쓰지 않는다.
      // 1~4프레임: 바깥 꼬리가 굵고 안으로 갈수록 가늘어지는 한 가닥 나선이 시계 방향으로 감기며 줄어든다. 가운데는 짙은 구멍과 밝은 테
      if (fi < 4) {
        const rOut = R * [1, 0.84, 0.64, 0.44][fi], turns = 1.25, a0 = -fi * 0.9, rc = R * [0.1, 0.13, 0.16, 0.18][fi], sy = 0.78;
        const at = (u: number): [number, number, number] => { const rr = rc + (rOut - rc) * (1 - u) ** 1.3, a = a0 + u * turns * TAU; return [c + Math.cos(a) * rr, c + Math.sin(a) * rr * sy, a]; };
        for (let u = 0; u <= 1; u += 0.006) {
          const [x, y] = at(u), w = R * 0.16 * (1 - u * 0.75) * (fi < 3 ? 1 : 0.8);
          t.fill(shape.ellipse(x, y, Math.max(0.8, w), Math.max(0.8, w * sy)), u < 0.2 ? SHADE : u < 0.75 ? BASE : LIGHT, 'over');
        }
        // 바깥 날: 나선의 바깥 가장자리 한 줄이 밝다(감기는 방향이 읽힌다)
        for (let u = 0.04; u <= 0.85; u += 0.004) {
          const [x, y, a] = at(u), w = R * 0.16 * (1 - u * 0.75) * (fi < 3 ? 1 : 0.8);
          t.set(x + Math.cos(a) * (w - 0.6), y + Math.sin(a) * (w - 0.6) * sy, u < 0.3 ? LIGHT : SHINE);
        }
        t.fill(shape.ellipse(c, c, rc + 1.2, (rc + 1.2) * sy), LIGHT, 'over');
        t.fill(shape.ellipse(c, c, rc, rc * sy), DEEP, 'over');
        return t.outline(LINE);
      }
      // 5프레임: 꺼진 한 점에서 섬광과 바닥 고리. 6~8프레임: 고리가 넓어지며 가늘어지고 끊긴다. 가운데에는 작은 어둠 한 줄기가 오르다 사라진다
      const age = (fi - 4) / 3, rr = R * (0.45 + (1 - (1 - age) ** 2) * 0.55), tw = Math.max(1.2, R * 0.12 * (1 - age) + 1);
      // 5프레임은 고리 없이 둥근 섬광 하나(테 두른 가운데 빛은 눈알로 읽힌다)
      if (fi === 4) { t.hot(c, c - 1, R * 0.34, R * 0.3, [0.3, 0.55, 0.8, 1]); for (const b of bits) if (b.s > 0.5) t.max(c + Math.cos(b.a) * R * 0.5 * b.v, c + Math.sin(b.a) * R * 0.5 * b.v * GY, LIGHT); return t.outline(LINE); }
      t.each((px, py) => {
        const dx = px - c, dy = (py - c) / GY, r = len2(dx, dy), a = Math.atan2(dy, dx), front = dy > 0, w = front ? tw : tw * 0.6;
        if (r > rr || (rr - r) * groundK(a) > w) return 0;
        if (hash2(Math.floor(((a + Math.PI) / TAU) * 14), fi, 6) < age * 0.55) return 0;
        return front ? (fi < 6 ? SHINE : LIGHT) : fi < 6 ? BASE : SHADE;
      });
      for (const b of bits) if (k < b.life + 0.2) { const d = R * (0.3 + out * 0.8 * b.v); t.max(c + Math.cos(b.a) * d, c + Math.sin(b.a) * d * GY - k * R * 0.2, fi < 6 ? LIGHT : BASE); }
      return t.outline(fi >= 5 ? DEEP : LINE);
    }
    if (el === 'light') {
      const n = 12;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + fi * 0.04, l = R * (i % 2 ? 0.66 : 1.05) * (0.5 + out * 0.6), i0 = R * (fi < 3 ? 0 : (fi - 2) * 0.17); if (i0 < l) t.spike(c + Math.cos(a) * i0, c + Math.sin(a) * i0, c + Math.cos(a) * l, c + Math.sin(a) * l, R * 0.16 * (1 - k * 0.75), (u) => Math.max(BASE, Math.round((fi < 3 ? 7 : fi < 5 ? 6 : 5) - u * 2)), 0.3); }
      if (fi < 4) t.hot(c, c, R * [0.5, 0.42, 0.28, 0.14][fi], R * [0.5, 0.42, 0.28, 0.14][fi], [0.6, 0.82, 1]);
      const rr = R * (0.5 + out * 0.5);
      if (fi > 0) t.each((px, py) => { const gy = (py - c) / GY, r = len2(px - c, gy), a = Math.atan2(gy, px - c); return Math.abs(r - rr) * groundK(a) < Math.max(0.5, (1 - k) * 2.2 + 0.4 - sat(-Math.sin(a) * 1.8) * 0.5) && hash2(Math.floor(a * 6), 1, 4) > k * 0.7 ? (fi < 4 ? (gy < 0 ? SHINE : CORE) : gy < 0 ? LIGHT : SHINE) : 0; });
      for (const b of bits) if (k < b.life) { const d = R * (0.3 + out * 0.8 * b.v); t.glint(c + Math.cos(b.a) * d, c + Math.sin(b.a) * d - k * R * 0.2, b.s > 0.5 && fi < 5 ? 2 : 0); }
      return t.outline(SHADE);
    }
    // 물리: 충격 별 → 먼지 고리 + 돌 조각
    if (fi < 3) {
      const n = 11;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.1, l = R * [0.7, 1, 0.95][fi] * (i % 2 ? 0.68 : 1), i0 = fi === 2 ? R * 0.35 : 0; t.spike(c + Math.cos(a) * i0, c + Math.sin(a) * i0, c + Math.cos(a) * l, c + Math.sin(a) * l, R * [0.36, 0.3, 0.14][fi], (u) => (fi < 2 ? (u < 0.5 ? CORE : u < 0.75 ? SHINE : LIGHT) : u < 0.5 ? LIGHT : BASE)); }
      if (fi < 2) t.hot(c, c, R * 0.46, R * 0.46, [0.7, 0.88, 1]);
    }
    if (fi > 0) {
      const ring = Math.round(10 + R / 3), rr = R * (0.45 + out * 0.45);
      // 먼지 고리는 바닥 타원을 따른다. 몸 뒤쪽 덩이는 작고 한 단 어둡다(앞이 가깝게 읽힌다)
      for (let i = 0; i < ring; i++) { const a = ((i + hash2(i, 3, 8) * 0.7) / ring) * TAU, q5 = hash2(i, 5, 2), back = Math.sin(a) < -0.1, r = R * (0.07 + q5 * q5 * 0.2) * (fi < 3 ? 1.1 : 1.25 - (fi - 2) * 0.17) * (back ? 0.72 : 1), r2 = rr * (0.9 + hash2(i, 8, 1) * 0.18); if (r < 1 || hash2(i, 2, 6) < (fi - 3) * 0.17) continue; t.ball(c + Math.cos(a) * r2, c + Math.sin(a) * r2 * GY - k * R * 0.14 * (0.4 + q5), r, r * 0.9, (fi < 4 ? 0.4 : -0.4) - (back ? 0.55 : 0), 1, 'under'); }
      for (const b of bits) if (k < b.life + 0.15) { const d = R * (0.3 + out * 0.85 * b.v), z = Math.sin(Math.min(1, k * 1.2) * Math.PI) * R * 0.4 * b.s, x = c + Math.cos(b.a) * d, y = c + Math.sin(b.a) * d * GY - z, r = 1 + b.s * R * 0.05; t.fill(shape.poly([[x - r, y + r * 0.3], [x - r * 0.2, y - r], [x + r, y - r * 0.2], [x + r * 0.4, y + r]]), (qx, qy) => bank(1, qx + qy < x + y ? BASE : DEEP)); }
    }
    return t.outline(LINE);
  });
  return cropSheet(frames, Math.floor(c), Math.floor(c), 2);
}

/* ───────────────────────── 충격 고리 · 균열 ───────────────────────── */

/** 퍼지는 고리 6프레임. style: plain, frost(뾰족), fire(불꽃 혀), bolt(지그재그), leaf(잎), sound(겹고리), slash(베는 고리), rune */
export function novaSheet(style: string, R: number): ToneSheet {
  const size = Math.ceil(R * 2) + 24, c = size / 2, N = 6;
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(size, size), k = fi / (N - 1), rr = R * [0.35, 0.68, 0.88, 0.97, 1, 1][fi], th = Math.max(1, R * [0.3, 0.26, 0.17, 0.1, 0.06, 0.035][fi]);
    const teeth = Math.max(8, Math.round(R / 3.2));
    // 바닥에 누운 고리: 반지름은 바닥 좌표(세로를 GY로 펴서), 두께는 화면 픽셀로 잰다. 몸 뒤쪽 절반은 1px 얇다
    t.each((px, py) => {
      const dx = px - c, gy = (py - c) / GY, r = len2(dx, gy);
      if (r > R + 9 || r < rr - th * 4.6 - R * 0.16) return 0;
      // back: 몸 뒤쪽일수록 0→1. 띠가 서서히 1px 얇아지고 밝은 칸이 줄어든다(이음매 없이)
      const a = Math.atan2(gy, dx), kA = groundK(a), back = sat(-Math.sin(a) * 1.8), n = noise2(((a + Math.PI) / TAU) * teeth * 1.4, 2, 5);
      const thv = Math.max(1, th * (0.62 + 0.8 * noise2(((a + Math.PI) / TAU) * 7 + 0.5, 1, 8)) * kA - back);
      let edge = rr;
      if (style === 'fire') edge += (noise2(a * teeth * 0.4 + 20, fi * 1.6, 3) - 0.45) * R * 0.16;
      else if (style === 'frost') edge += (Math.abs(((((a / TAU) * teeth) % 1) + 1) % 1 - 0.5) * 2 - 0.5) * R * 0.14;
      else if (style === 'bolt') { const z = ((a + Math.PI) / TAU) * teeth, j = Math.floor(z), f = z - j; edge += (mixN(hash2(j % teeth, fi, 3), hash2((j + 1) % teeth, fi, 3), f) - 0.5) * R * 0.2; }
      else if (style === 'leaf') edge += Math.abs(Math.sin(a * teeth * 0.25)) * R * 0.08;
      const ds = (edge - r) * kA;
      if (style === 'sound') { const w = ((rr - r) * kA) / Math.max(3, R * 0.14 * kA); if (w < 0 || w > 3) return 0; const f = w % 1; return f < 0.34 - k * 0.1 && n > k * 0.5 - w * 0.06 ? (w < 1 ? (fi < 3 ? SHINE : LIGHT) : w < 2 ? BASE : SHADE) : 0; }
      if (style === 'slash') {
        const seg = ((((a / TAU) * 5 + fi * 0.16 + (rr - r) / R) % 1) + 1) % 1, tt = Math.max(1, th * 1.4 * kA * Math.pow(seg, 0.8) - back);
        if (ds < 0 || ds > tt || (fi > 2 && seg < (fi - 2) * 0.26)) return 0;
        const x = ds / tt + back * 0.25;
        return x < 0.3 ? (fi < 4 ? CORE : SHINE) : x < 0.55 ? LIGHT : x < 0.8 ? BASE : SHADE;
      }
      if (ds < 0) return 0;
      const x0 = ds / thv, x = x0 + back * 0.25;
      if (x0 > 1) { // 고리 안의 옅은 자국
        if (style !== 'plain' && x0 < 2.6 && n > 0.52 + k * 0.25 && fi < 5) return x0 < 1.7 ? SHADE | HALF : DEEP | HALF;
        return 0;
      }
      if (fi > 2 && n < (fi - 2) * 0.2) return 0;
      return x < 0.22 ? (fi < 3 ? CORE : fi < 5 ? SHINE : LIGHT) : x < 0.45 ? (fi < 4 ? SHINE : LIGHT) : x < 0.7 ? (fi < 4 ? LIGHT : BASE) : fi < 4 || x < 1 ? BASE : SHADE;
    });
    t.tidy(2);
    // 번개 고리: 띠 위를 각지게 꺾이며 도는 줄기와 바깥으로 튀는 갈래(둥근 띠만으로는 다른 원소와 같아 보인다)
    if (style === 'bolt' && fi >= 1 && fi <= 4) {
      const n = Math.max(14, Math.round(R / 2.6)); let px = 0, py = 0;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU, jr = rr + (i % 2 ? 1 : -1) * R * 0.07 * (0.6 + hash2(i % n, fi, 21) * 0.8), x = Math.round(c + Math.cos(a) * jr), y = Math.round(c + Math.sin(a) * jr * GY), back = Math.sin(a) < 0;
        if (i > 0 && hash2(i, fi, 23) > (fi - 1) * 0.22) t.line(px, py, x, y, back ? SHINE : CORE, 'max');
        if (i % 3 === 0 && i < n && fi < 4) { const ox = Math.round(x + Math.cos(a) * (4 + fi)), oy = Math.round(y + Math.sin(a) * (4 + fi) * GY - 1); t.line(x, y, ox, oy, LIGHT, 'max'); t.line(ox, oy, ox + (i % 2 ? 2 : -2), oy - 2, LIGHT, 'max'); }
        px = x; py = y;
      }
    }
    // 고리 위에 선 것(글자·불꽃·잎)은 크기를 유지하고 자리만 타원을 따른다
    if (style === 'rune') for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + k * 0.4, x = c + Math.cos(a) * rr * 0.8, y = c + Math.sin(a) * rr * 0.8 * GY, back = Math.sin(a) < 0; for (let j = 0; j < 5; j++) { const gx = hash2(i, j, 3) > 0.5 ? 1 : -1; t.max(x + gx * (j % 2), y - 2 + j, fi < 4 ? (back ? LIGHT : SHINE) : BASE); } t.max(x, y, back ? BASE : LIGHT); }
    const rnd = seq(Math.round(R) + style.length);
    for (let i = 0; i < Math.round(R / 3); i++) {
      const a = rnd() * TAU, v = rnd(), d = rr + v * 6 * k, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d * GY;
      if (v < k * 0.6) continue;
      if (style === 'fire') t.spike(x, y + 2, x, y - 5 * (1 - k) - 2, 3, (u) => (u < 0.4 ? SHINE : u < 0.7 ? LIGHT : BASE), 0.3);
      else if (style === 'leaf') { t.max(x, y, BASE); t.max(x + 1, y, LIGHT); t.max(x, y + 1, SHADE); }
      else t.max(x, y, fi < 4 ? SHINE : BASE);
    }
    return t.outline(DEEP);
  });
  return cropSheet(frames, Math.floor(c), Math.floor(c), 1);
}

/** 지면 강타: 갈라진 땅과 솟는 돌. 은행 0 빛, 1 흙(빛 없는 물리는 돌). 8프레임. style rock|frost|fire|root. glow가 아니면 틈은 빛나지 않고 돌의 어두운 색이다. */
export function crackSheet(R: number, style = 'rock', glow = true): ToneSheet {
  const size = Math.ceil(R * 2) + 30, c = size / 2, cy = c + 4, N = 8, sy = GY + 0.04, rnd = seq(Math.round(R) + style.length * 3), arms = Math.round(5 + R / 20);
  interface Seg { x0: number; y0: number; x1: number; y1: number; u: number; w: number }
  const segs: Seg[] = [];
  const grow = (x: number, y: number, a: number, len: number, u: number, w: number, depth: number): void => {
    let px = x, py = y, ang = a;
    const steps = Math.max(2, Math.round(len / 5));
    for (let j = 0; j < steps; j++) {
      ang += (rnd() - 0.5) * 0.95;
      const uu = u + (j / steps) * (len / R), l = len / steps, nx = px + Math.cos(ang) * l, ny = py + Math.sin(ang) * l * sy;
      segs.push({ x0: px, y0: py, x1: nx, y1: ny, u: uu, w: w * (1 - j / steps * 0.75) });
      // 곁가지는 한 번만, 드물게: 큰 강타에서 금이 그물처럼 엉키지 않는다
      if (depth < 1 && rnd() > 0.68) grow(nx, ny, ang + (rnd() > 0.5 ? 0.8 : -0.8), len * 0.34, uu, w * 0.55, depth + 1);
      px = nx; py = ny;
    }
  };
  for (let i = 0; i < arms; i++) grow(c, cy, ((i + rnd() * 0.5) / arms) * TAU, R * (0.78 + rnd() * 0.24), 0, 2.8 + R * 0.025, 0);
  const nSlab = Math.round((7 + R / 6) * (glow ? 1 : 0.6)), slabs = Array.from({ length: nSlab }, (_, i) => ({ a: ((i + rnd() * 0.8) / nSlab) * TAU, d: 0.32 + rnd() * 0.62, s: (0.045 + rnd() * rnd() * 0.11) * R + 1.4, tilt: rnd() - 0.5, v: rnd() })).sort((p, q) => Math.sin(p.a) * p.d - Math.sin(q.a) * q.d);
  const bits = Array.from({ length: Math.round(10 + R / 3) }, () => ({ a: rnd() * TAU, v: 0.4 + rnd() * 0.7, s: rnd() }));
  const frames = Array.from({ length: N }, (_, fi) => {
    const t = new Tones(size, size), k = fi / (N - 1), reach = [0.5, 0.95, 1.1, 1.1, 1.1, 1.1, 1.1, 1.1][fi], fadeOut = fi >= 5;
    for (const s of segs) {
      if (s.u > reach) continue;
      if (fi === 7 && s.u > 0.55) continue;
      const w = Math.max(1, s.w * (fi < 2 ? 1 : fi < 5 ? 0.85 : 0.6));
      t.fill(strokeShape([[s.x0, s.y0], [s.x1, s.y1]], w, Math.max(1, w * 0.85), 2), fadeOut ? bank(1, fi > 6 ? DEEP : LINE) | (fi > 5 ? HALF : 0) : bank(1, LINE));
    }
    const heat = [CORE, CORE, SHINE, LIGHT, BASE, SHADE, 0, 0][fi];
    if (glow && heat) for (const s of segs) if (s.u <= reach && s.w > 1) t.line(s.x0, s.y0, s.x1, s.y1, Math.max(SHADE, heat - Math.floor(s.u * 2.5)));
    // 빛 없는 틈: 가운데 깊은 선, 위 가장자리에 깨진 돌의 밝은 턱
    if (!glow && fi < 6) for (const s of segs) if (s.u <= reach && s.w > 1.6) { t.line(s.x0, s.y0, s.x1, s.y1, bank(1, DEEP)); t.line(s.x0, s.y0 - 1, s.x1, s.y1 - 1, bank(1, s.u < 0.5 ? LIGHT : BASE), 'atop'); }
    // 갈라진 판이 들렸다 가라앉는다
    for (const s of slabs) {
      // 3~5프레임에 2~4px 떠올랐다 6프레임에 내려앉는다. 떠 있는 동안 바깥으로 조금 밀리고 바닥에 그림자
      const hop = [0, 0, 2, 4, 3, 0, 0, 0][fi] * (0.6 + s.v * 0.5), drift = [0, 0, 0.5, 1.2, 2, 2.6, 2.6, 2.6][fi] * (0.5 + s.v), dd = s.d * R * sat(reach) + drift;
      const x = c + Math.cos(s.a) * dd, y = cy + Math.sin(s.a) * dd * sy, q = s.s;
      if (fi === 0 || fi > 6 || (fi === 6 && (s.v > 0.5 || style !== 'rock'))) continue;
      const z = style === 'rock' ? hop + (fi === 1 ? q * 0.6 : 0) : Math.sin(sat((fi - 0.4) / 5) * Math.PI) * (1 - s.d * 0.35) * q * 1.5, tl = s.tilt * q;
      if (style === 'rock' && hop > 0) t.fill(shape.ellipse(x, y + q * 0.4, q * 0.9, q * 0.35), bank(1, DEEP) | HALF, 'under');
      if (style === 'frost' || style === 'fire') { t.spike(x - 0, y + 1, x + Math.cos(s.a) * q * 0.9, y - z * 2 - 2, q * 1.3, (u, sd) => (style === 'fire' ? (u < 0.4 ? SHINE : u < 0.7 ? LIGHT : BASE) : sd < -0.1 ? (u > 0.7 ? CORE : SHINE) : sd < 0.4 ? LIGHT : SHADE), 0.12, 'over'); continue; }
      if (style === 'root') { t.fill(strokeShape([[x, y + 1], [x + Math.cos(s.a) * q, y - z * 1.6], [x + Math.cos(s.a) * q * 2.2 + tl, y - z * 1.2]], q * 0.8, 1, 8), (qx) => (qx < x ? LIGHT : BASE)); continue; }
      t.fill(shape.poly([[x - q, y - z + tl * 0.4], [x - q * 0.6, y - q * (0.35 + s.v * 0.3) - z], [x + q * 0.2, y - q * 0.75 - z], [x + q, y - q * 0.2 - z - tl * 0.4], [x + q * 0.4, y + q * 0.5 - z]]), (qx, qy) => bank(1, qx + qy < x + y - z - q * 0.25 ? (glow ? SHINE : LIGHT) : glow ? LIGHT : BASE));
      t.fill(shape.poly([[x - q, y - z + tl * 0.4], [x + q * 0.4, y + q * 0.5 - z], [x + q * 0.4, y + q * 0.6], [x - q, y + q * 0.25]]), bank(1, SHADE));
      t.fill(shape.poly([[x + q * 0.4, y + q * 0.5 - z], [x + q, y - q * 0.2 - z - tl * 0.4], [x + q, y + q * 0.1], [x + q * 0.4, y + q * 0.6]]), bank(1, DEEP));
    }
    if (fi < 2) { t.hot(c, cy, R * [0.34, 0.26][fi], R * [0.3, 0.2][fi], [0.6, 0.82, 1]); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + 0.2, l = R * [0.6, 0.75][fi] * (i % 2 ? 0.7 : 1); t.spike(c, cy, c + Math.cos(a) * l, cy + Math.sin(a) * l * sy, R * 0.1, (u) => (u < 0.4 ? SHINE : u < 0.7 ? LIGHT : BASE)); } }
    for (const b of bits) if (fi > 0 && k < 0.45 + b.s * 0.45) { const d = R * (0.2 + (1 - (1 - k) ** 2) * b.v), z = Math.sin(sat(k * 1.5) * Math.PI) * R * 0.55 * b.s, x = c + Math.cos(b.a) * d, y = cy + Math.sin(b.a) * d * sy - z; t.set(x, y, bank(1, LIGHT)); t.set(x + 1, y, bank(1, BASE)); if (b.s > 0.5) { t.set(x, y + 1, bank(1, SHADE)); t.set(x + 1, y + 1, bank(1, DEEP)); } }
    return fi < 6 ? t.outline(LINE) : t;
  });
  return cropSheet(frames, Math.floor(c), Math.floor(cy));
}

/* ───────────────────────── 먼지 · 회피 ───────────────────────── */

/** 먼지 6프레임. roll 길게 끌리는 · step 작은 · land 양옆으로 퍼지는 · trail 뒤로 남는 */
export function dustSheet(kind: string, d: number): ToneSheet {
  const step = kind === 'step', size = step ? 26 : 56, c = size / 2, rot = dirAngle(d), rnd = seq(kind.length * 5), n = step ? 3 : kind === 'land' ? 10 : 7, F = step ? 4 : 6;
  const puffs = Array.from({ length: n }, (_, i) => ({ u: rnd(), s: rnd(), side: rnd() - 0.5, i }));
  // 발걸음 먼지는 4프레임: 마지막까지 작은 송이가 남아 빈 프레임이 없다
  const frames = Array.from({ length: F }, (_, fi) => {
    const t = new Tones(size, size), k = fi / (F - 1), out = 1 - (1 - k) ** 2;
    for (const p of puffs) {
      let x: number, y: number;
      if (kind === 'land') { const a = (p.i / n) * TAU; x = c + Math.cos(a) * (5 + out * 17); y = c + Math.sin(a) * (3 + out * 9) - k * 3; }
      else { const back = (kind === 'step' ? 2 : 4) + p.u * (kind === 'step' ? 4 : 14) + out * (kind === 'step' ? 4 : 9), sd = p.side * (kind === 'step' ? 4 : 11); x = c - Math.cos(rot) * back - Math.sin(rot) * sd; y = c - Math.sin(rot) * back * 0.8 + Math.cos(rot) * sd * 0.6 - k * (3 + p.s * 4); }
      const r = step ? 3 * (0.55 + p.s * 0.6) * [0.85, 1.1, 0.9, 0.62][fi] : (kind === 'land' ? 5.4 : 6) * (0.55 + p.s * 0.6) * (k < 0.25 ? 0.8 + k * 1.6 : 1.3 - k * 1.05);
      if (r < 0.9) continue;
      t.ball(x, y, r, r * 0.86, fi < 2 ? 0.4 : 0.1);
    }
    // 흩어질 때는 오른쪽 아래부터 먹힌다
    if (fi > 1 && kind !== 'step') for (const p of puffs) { const h = (fi - 1) * (kind === 'step' ? 0.55 : 1) * (0.6 + p.s * 0.6), a = p.i * 2.1; t.erase(shape.ellipse(c + (kind === 'land' ? Math.cos((p.i / n) * TAU + 0.3) * (6 + out * 16) : -Math.cos(rot) * (8 + p.u * 14) + Math.cos(a) * 3) + 2, c + (kind === 'land' ? Math.sin((p.i / n) * TAU + 0.3) * (4 + out * 8) : -Math.sin(rot) * (6 + p.u * 11) + Math.sin(a) * 3) + 1, h, h)); }
    t.tidy(2, false);
    return t.outline(fi < 4 ? DEEP : SHADE);
  });
  return cropSheet(frames, Math.floor(c), Math.floor(c), 2);
}
/** 완벽한 구르기: 시간이 접히는 겹고리와 시계 눈금 8프레임. */
export function perfectSheet(): ToneSheet {
  const size = 92, c = size / 2;
  const frames = Array.from({ length: 8 }, (_, fi) => {
    const t = new Tones(size, size), k = fi / 7, out = 1 - (1 - k) ** 3;
    for (let ring = 0; ring < 2; ring++) {
      const rr = (ring ? 14 : 18) + out * (ring ? 16 : 24), th = (ring ? 1.4 : 4) * (1 - k) + 0.7;
      t.each((px, py) => { const r = len2(px - c, py - c), a = Math.atan2(py - c, px - c); if (r > rr || r < rr - th) return 0; if (fi > 3 && noise2(a * 6 + 10, ring, 4) < (fi - 3) * 0.17) return 0; const x = (rr - r) / th; return ring ? LIGHT : x < 0.3 ? (fi < 4 ? CORE : SHINE) : x < 0.6 ? LIGHT : BASE; });
    }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU - k * 0.9, r0 = 18 + out * 18, l = (i % 3 ? 3 : 6) * (1 - k * 0.7); if (fi > 5 && i % 2) continue; t.line(c + Math.cos(a) * r0, c + Math.sin(a) * r0, c + Math.cos(a) * (r0 - l), c + Math.sin(a) * (r0 - l), fi < 4 ? SHINE : BASE, 'max'); }
    if (fi < 3) for (const a of [0, 1, 2, 3]) { const an = (a * TAU) / 4 + 0.78, l = [26, 34, 24][fi]; t.spike(c, c, c + Math.cos(an) * l, c + Math.sin(an) * l, [6, 4, 2][fi], (u) => (u < 0.5 ? CORE : u < 0.8 ? SHINE : LIGHT)); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.3, d = 14 + out * 28; if (fi > 0 && fi < 7) t.glint(c + Math.cos(a) * d, c + Math.sin(a) * d, fi < 4 ? 2 : 0); }
    return t.outline(fi < 5 ? DEEP : DEEP);
  });
  return cropSheet(frames, c, c);
}

/* ───────────────────────── 등록 ───────────────────────── */

const EL5 = ['physical', 'fire', 'cold', 'lightning', 'poison'];
/** 과즙 색이면 치명타가 별 대신 과즙으로 터진다 */
/** 이 팔레트의 지면 균열은 빛나지 않는다 */
const DULL = new Set(['physical', 'stone', 'earth', 'dust', 'darkStone', 'iron', 'darkIron']);
const JUICY = /^(splat|juice|tomato|flesh|blood|#?[0-9a-f]{6})$/i;
export const BOOM_R: Readonly<Record<string, number>> = { s: 18, m: 30, l: 46 };
const JUICE_R: Readonly<Record<string, number>> = { s: 10, m: 18, l: 30 };
const radiusOf = (text: string | undefined, table: Readonly<Record<string, number>>, fb: number): number => (text && text in table ? table[text] : text?.startsWith('r') ? Number(text.slice(1)) || fb : fb);
const seedPals = (p: VfxRamp): VfxRamp[] => [p, vfxPal('seed'), vfxPal('vine')];
const strHash = (text: string): number => { let h = 7; for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) >>> 0; return h; };
/** 씨앗 반점은 토마토 과즙(빨강~주황)에만 박힌다. 보라·노랑·초록 과즙은 씨앗 자리에 제 램프의 밝은 칸을 쓴다. */
export function isTomatoJuice(pal: string): boolean {
  if (/^(splat|juice|tomato|flesh|blood|pool)$/.test(pal)) return true;
  const m = /^#?([0-9a-f]{6})$/i.exec(pal);
  if (!m) return false;
  const v = parseInt(m[1], 16), r = (v >> 16) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hi < 0.3 || hi - lo < 0.35 * hi || hi !== r) return false;
  const hue = (((g - b) / (hi - lo)) * 60 + 360) % 360;
  return hue < 36 || hue > 335;
}
const BOOM_SMOKE: Readonly<Record<string, string>> = { fire: 'smoke', physical: 'dust', cold: 'snow', poison: 'poison' };

const once = (s: ToneSheet, pals: VfxRamp | VfxRamp[], fps: number): Sprite => sheetSprite(s, pals, { fps, loop: false });

export function registerImpact(reg: ArtRegistry): void {
  reg.prefix('vfx/hit/', (rest) => { const [kind, pal, params] = rest.split('/'), d = parseParams(params).d, juicy = kind === 'crit' && JUICY.test(pal ?? ''), g = juicy ? '' : garnishOf(pal ?? ''); return once(toneMemo(`hit/${kind}/${d}/${juicy}/${g}`, () => hitSheet(kind, d, juicy, g)), juicy ? seedPals(vfxPal(pal)) : [vfxPal(pal ?? 'physical'), VFX_PALS.light], 24); }, { match: () => true, ids: () => [...['slash', 'thrust', 'chop', 'blunt'].flatMap((k) => [`${k}/physical`]), ...EL5.map((e) => `slash/${e}`).slice(1), 'chop/splat', 'blunt/earth', 'crit/light', 'crit/physical', 'crit/splat', 'slash/physical/d7'] });
  reg.prefix('vfx/ehit/', (rest) => { const [el, pal] = rest.split('/'); return once(toneMemo(`ehit/${el}`, () => elementHitSheet(el)), vfxPal(pal ?? el), 20); }, { match: () => true, ids: () => EL5 });
  reg.prefix('vfx/juice/', (rest) => {
    const [sz, palIn, n] = rest.split('/'), pal = palIn ?? 'splat', R = radiusOf(sz, JUICE_R, 18), v = Number(n?.slice(1) ?? 1) || 1, s = v + (pal === 'splat' ? 0 : 1 + (strHash(pal) % 89)), p = vfxPal(pal);
    return once(toneMemo(`juice/${R}/${s}`, () => juiceSheet(R, s)), isTomatoJuice(pal) ? seedPals(p) : [p, p, vfxPal('vine')], 20);
  }, { match: () => true, ids: () => ['s/splat', 'm/splat', 'l/splat', 'm/splat/v2', 'm/8a4fd0', 'm/e0b040', 'm/poison'] });
  reg.prefix('vfx/stain/', (rest) => { const [sz, pal] = rest.split('/'), R = radiusOf(sz, { s: 6, m: 11, l: 20 }, 11), n = (Math.round(R) * 7 + (pal ?? '').length * 3 + (pal ?? 'b').charCodeAt(0)) % 8; return sprite(stainSheet(n, R).map((t) => t.toBuf(seedPals(vfxPal(pal ?? 'blood')))), { fps: 12, loop: false }); }, { match: () => true, ids: () => ['s/blood', 'm/blood', 'l/blood', 'm/vine'] });
  reg.prefix('vfx/boom/', (rest) => { const [el, sz, pal] = rest.split('/'), R = radiusOf(sz, BOOM_R, 30); return once(toneMemo(`boom/${el}/${R}`, () => boomSheet(el, R)), [vfxPal(pal ?? el), vfxPal(BOOM_SMOKE[el] ?? 'smoke')], 18); }, { match: () => true, ids: () => [...EL5.flatMap((e) => ['s', 'm', 'l'].map((s) => `${e}/${s}`)), 'dark/m', 'light/m', 'fire/m/lava'] });
  reg.prefix('vfx/nova/', (rest) => { const [style, pal, params] = rest.split('/'), R = parseParams(params, { r: 44 }).r; return once(toneMemo(`nova/${style}/${R}`, () => novaSheet(style, R)), vfxPal(pal ?? 'physical'), 18); }, { match: () => true, ids: () => ['plain/physical', 'fire/fire', 'frost/cold', 'bolt/lightning', 'leaf/vine', 'sound/gold', 'slash/physical', 'rune/dark', 'plain/splat/r72'] });
  reg.prefix('vfx/crack/', (rest) => { const [style, pal, params] = rest.split('/'), R = parseParams(params, { r: 40 }).r, glow = !DULL.has(pal ?? 'physical'); return once(toneMemo(`crack/${style}/${R}/${glow}`, () => crackSheet(R, style, glow)), [vfxPal(pal ?? 'physical'), vfxPal(glow ? 'earth' : 'stone')], 16); }, { match: () => true, ids: () => ['rock/physical', 'rock/fire', 'frost/cold', 'root/vine', 'rock/light/r60'] });
  reg.prefix('vfx/dust/', (rest) => { const [kind, pal, params] = rest.split('/'), d = parseParams(params).d; return once(toneMemo(`dust/${kind}/${d}`, () => dustSheet(kind, d)), vfxPal(pal ?? 'dust'), 16); }, { match: () => true, ids: () => ['roll/dust', 'step/dust', 'land/dust', 'roll/sand/d6', 'land/snow'] });
  reg.prefix('vfx/perfect/', (rest) => once(toneMemo('perfect', perfectSheet), vfxPal(rest || 'physical'), 20), { match: () => true, ids: () => ['physical', 'light'] });
}
