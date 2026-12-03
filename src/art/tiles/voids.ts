// 바깥(공허) 배경 타일: 128×128, 가로·세로로 끝없이 이어진다. 프레임은 처음과 끝이 이어지는 반복이다.
//
// 이음매 규칙: 픽셀 함수는 모두 128 주기(주기 노이즈·주기 세포·128의 약수 주기 사인)만 쓰고,
// 물체는 wrapPut/wrapBlit으로 감아 찍는다. 움직임은 한 바퀴(t 0→1)에 제자리로 돌아오게 한다
// (128칸을 통째로 흘러가거나, 수명 동안 잠깐 움직였다 사라지거나, 사인으로 흔들린다).

import type { PixelBuf } from '@/core/contracts';
import { blendPx, createBuf, fbm, getPx, hash2, M, mix, noteRamp, RAMPS, setPx, T, type Ramp } from '../core';
import { gem } from '../props/parts';
import { kitOf, type ArenaKit } from './kit';

export const VOID_SIZE = 128;
const W = VOID_SIZE, TAU = Math.PI * 2;
const wrap = (v: number): number => ((Math.round(v) % W) + W) % W;
/** 감기는 부드러운 노이즈. cell은 덩어리 크기(픽셀). 128의 약수 주기로 맞춘다 */
const N = (x: number, y: number, cell: number, seed: number, oct = 3): number => { const p = Math.max(1, Math.round(W / cell)); return fbm((wrap(x) / W) * p, (wrap(y) / W) * p, seed, oct, p); };
const step = (v: number, cuts: readonly number[], cols: readonly number[]): number => { let i = 0; while (i < cuts.length && v > cuts[i]) i++; return cols[i]; };
/** 감기는 세포 무늬: 가장 가까운 두 중심까지 거리와 그 칸 번호 */
function cells(x: number, y: number, n: number, seed: number): [d1: number, d2: number, id: number] {
  const c = W / n, ci = Math.floor(x / c), cj = Math.floor(y / c);
  let a = 1e9, b = 1e9, id = 0;
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const pi = ((i % n) + n) % n, pj = ((j % n) + n) % n;
    const d = Math.hypot((i + 0.15 + 0.7 * hash2(pi, pj, seed)) * c - x, (j + 0.15 + 0.7 * hash2(pi, pj, seed + 1)) * c - y);
    if (d < a) { b = a; a = d; id = pj * n + pi; } else if (d < b) b = d;
  }
  return [a, b, id];
}
/** 가장 가까운 감김 거리(-64~64) */
const wd = (d: number): number => d - Math.round(d / W) * W;
const fill = (b: PixelBuf, f: (x: number, y: number) => number): void => { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) setPx(b, x, y, f(x, y)); };
const wrapPut = (b: PixelBuf, x: number, y: number, c: number): void => setPx(b, wrap(x), wrap(y), c);
const wrapBlend = (b: PixelBuf, x: number, y: number, c: number): void => blendPx(b, wrap(x), wrap(y), c);
/** 작은 버퍼를 감아 얹는다(불투명 픽셀만) */
function wrapBlit(dst: PixelBuf, src: PixelBuf, x: number, y: number): void {
  for (let j = 0; j < src.h; j++) for (let i = 0; i < src.w; i++) { const v = getPx(src, i, j); if (v) wrapBlend(dst, x + i, y + j, v); }
}
/** 반짝임 세기 0~1(점마다 위상이 다르다) */
const twinkle = (x: number, y: number, t: number, density: number, seed: number): number => { const h = hash2(x, y, seed); if (h > density) return 0; return 0.3 + 0.7 * Math.max(0, Math.sin((t + hash2(y, x, seed + 1)) * TAU)); };
/** 수명 동안 위로 떠오르는 점들: 위치 u(0~1)와 세기 */
const life = (t: number, i: number, seed: number): number => (t + hash2(i, 9, seed)) % 1;

type VoidFn = (b: PixelBuf, k: ArenaKit, t: number) => void;

/* ───────────── 용광로: 식은 껍질 판 사이 용암 ───────────── */
const forge: VoidFn = (b, k, t) => {
  const L = RAMPS.fire, crust = [mix(k.void, M('ink'), 0.3), k.void, mix(k.void, k.wall[1], 0.6), mix(k.wall[1], k.wall[2], 0.45), mix(k.wall[2], k.wall[3], 0.45)];
  noteRamp(b, L);
  const spots = Array.from({ length: 7 }, (_, i) => { const u = (t + i / 7) % 1, a = hash2(i, 3, 5) * TAU; return { x: hash2(i, 1, 5) * W + Math.cos(a) * u * 22, y: hash2(i, 2, 5) * W + Math.sin(a) * u * 22, a: Math.sin(u * Math.PI) }; });
  const edge = (X: number, Y: number): number => { const [d1, d2] = cells(((X % W) + W) % W, ((Y % W) + W) % W, 6, 11); return (d2 - d1) / 2; };
  fill(b, (x, y) => {
    const X = x + 0.5, Y = y + 0.5, e = edge(X, Y), heatN = N(x, y, 13, 3);
    const w = 0.55 + heatN * 1.25, pulse = 0.5 + 0.5 * Math.sin((t + N(x, y, 32, 17, 2) * 2) * TAU);
    let hot = 0;
    for (const s of spots) hot = Math.max(hot, s.a * Math.max(0, 1 - Math.hypot(wd(X - s.x), wd(Y - s.y)) / 5));
    if (e < w) { const warm = heatN > 0.45, core = e < w * 0.5 && warm; return core ? (hot > 0.5 ? M('cream') : pulse > 0.55 ? L[5] : L[4]) : warm ? (pulse + hot > 0.9 ? L[4] : L[3]) : pulse + hot > 0.8 ? L[3] : L[2]; }
    if (e < w + 1) return heatN > 0.5 && pulse + hot > 0.6 ? L[1] : mix(L[1], crust[1], 0.5);
    const up = edge(X - 1, Y - 1), dn = edge(X + 1.5, Y + 1.5), tex = hash2(wrap(x) >> 1, wrap(y) >> 1, 9);
    let c = up < e - 0.5 && e < w + 2.6 ? crust[4] : up < e - 0.3 && e < w + 4 ? crust[3] : dn < e - 0.5 && e < w + 2.6 ? crust[0] : tex < 0.1 ? crust[1] : tex > 0.94 ? crust[3] : crust[2];
    if (hot > 0.35 && e < w + 2) c = mix(c, L[1], 0.6);
    return c;
  });
};

/* ───────────── 빙결: 검은 물 위 얼음 조각 ───────────── */
const ice: VoidFn = (b, k, t) => {
  const water = mix(k.void, M('navy'), 0.3), deep = mix(k.void, M('ink'), 0.35), glint = mix(k.void, k.wall[2], 0.55);
  const top = [mix(k.wall[2], k.wall[3], 0.3), k.wall[3], mix(k.wall[3], M('frost'), 0.55), M('frost')], face = [mix(k.wall[1], k.void, 0.3), k.wall[1], k.wall[2]];
  const floe = (x: number, y: number): number => { const [d1, d2, id] = cells(wrap(x) + 0.5, wrap(y) + 0.5, 7, 23); if (hash2(id, 1, 4) < 0.3) return 0; return (d2 - d1) / 2 > 1.6 + hash2(id, 2, 4) * 1.6 ? id + 1 : 0; };
  const F = new Int32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F[y * W + x] = floe(x, y);
  const at = (x: number, y: number): number => F[wrap(y) * W + wrap(x)];
  fill(b, (x, y) => {
    const id = at(x, y);
    if (id) {
      if (!at(x, y - 1) || !at(x - 1, y)) return top[3];
      if (!at(x, y + 1)) return face[2];
      const snow = N(x, y, 10, 31 + id) > 0.55;
      if (snow) return !at(x, y - 2) ? top[3] : top[2];
      return hash2(wrap(x) >> 2, wrap(y), id) < 0.08 ? top[0] : (x + y) % 9 === 0 && N(x, y, 20, 3) > 0.5 ? top[2] : top[1];
    }
    // 얼음 아랫면(두께): 위쪽 얼음 바로 아래 두 줄
    if (at(x, y - 1)) return face[1];
    if (at(x, y - 2)) return face[0];
    if (at(x, y - 3)) return deep;
    // 물: 짧은 물결이 숨 쉬듯 반짝인다
    const r = Math.sin((y / W) * TAU * 16 + N(x, y, 32, 5) * 6), s = Math.sin((t + hash2(wrap(x) >> 3, wrap(y) >> 2, 7)) * TAU);
    return r > 0.94 && s > 0.2 ? glint : N(x, y, 40, 9) > 0.6 ? water : k.void;
  });
};

/* ───────────── 사막: 저 아래 모래 언덕 ───────────── */
const desert: VoidFn = (b, k) => {
  const c = [mix(k.void, M('ink'), 0.25), k.void, mix(k.void, k.wall[1], 0.45), mix(k.void, k.wall[1], 0.8), mix(k.wall[1], k.wall[2], 0.5)];
  fill(b, (x, y) => {
    const warp = Math.sin((x / W) * TAU * 2 + N(x, y, 64, 3) * 4) * 6 + N(x, y, 40, 4) * 16;
    const p = (((y + warp) % 16) + 16) % 16;
    // 능선(밝은 볕) → 볕 받는 비탈 → 그늘 비탈 → 골
    const grain = hash2(wrap(x), wrap(y), 3) < 0.05 ? 1 : 0;
    return p < 1 ? c[4] : p < 4 ? c[3 - grain] : p < 7 ? c[2] : p < 13 ? c[1 + grain] : c[0];
  });
};

/* ───────────── 자수정: 어두운 동굴 벽과 빛나는 결정 무리 ───────────── */
const crystal: VoidFn = (b, k, t) => {
  const a = k.acc[0], rock = [mix(k.void, M('ink'), 0.4), k.void, mix(k.void, k.wall[1], 0.45), mix(k.void, k.wall[2], 0.4)];
  fill(b, (x, y) => {
    const [d1, d2, id] = cells(wrap(x) + 0.5, wrap(y) + 0.5, 8, 41), e = (d2 - d1) / 2;
    if (e < 0.9) return rock[0];
    const [u1, u2] = cells(wrap(x - 1) + 0.5, wrap(y - 1) + 0.5, 8, 41);
    if ((u2 - u1) / 2 < 0.9 && e < 2.4) return rock[3];
    const s = twinkle(wrap(x), wrap(y), t, 0.004, 5);
    if (s > 0.6) return mix(rock[2], k.glow, s);
    return hash2(id, 3, 8) < 0.35 ? rock[2] : rock[1];
  });
  // 결정 무리: 밑동이 그늘에 묻힌 뾰족한 결정. 빛이 한 무리씩 숨 쉰다
  for (let i = 0; i < 7; i++) {
    const x = hash2(i, 1, 13) * W, y = hash2(i, 2, 13) * W, glow = 0.5 + 0.5 * Math.sin((t + i / 7) * TAU);
    const tmp = createBuf(28, 26);
    const n = 2 + Math.floor(hash2(i, 3, 13) * 3);
    for (let q = 0; q < n; q++) gem(tmp, 9 + q * 4 + hash2(q, i, 4) * 3, 24, 5 - q * 0.6, 10 + hash2(q, i, 5) * 10, (q - n / 2) * 2, a);
    if (glow > 0.7) for (let j = 0; j < tmp.h; j++) for (let q = 0; q < tmp.w; q++) { const v = getPx(tmp, q, j); if (v && hash2(q, j, i) < 0.08) setPx(tmp, q, j, a[T.SHINE]); }
    wrapBlit(b, tmp, x - 14, y - 22);
    for (let q = -8; q <= 8; q++) wrapBlend(b, x + q, y + 3, (mix(rock[0], a[T.SHADE], 0.3) & 0xffffff00) | 0xb0);
  }
};

/* ───────────── 수목: 짙은 청록 낭떠러지와 뿌리, 흐르는 안개 ───────────── */
const forest: VoidFn = (b, _k, t) => {
  const deep = mix(M('ink'), M('pine'), 0.45), abyss = mix(M('pine'), M('navy'), 0.55), haze = mix(abyss, M('teal1'), 0.16);
  const fogLo = mix(M('teal1'), M('leaf1'), 0.4), fogHi = mix(M('teal2'), M('leaf2'), 0.5), rim = mix(M('teal3'), M('leaf3'), 0.45);
  const bark = [mix(M('ink'), M('pine'), 0.15), mix(M('ink'), M('pine'), 0.5), mix(M('pine'), M('leaf1'), 0.5)] as const;
  const sx = Math.round(t * W);
  fill(b, (x, y) => { const n = N(x + (sx >> 1), y, 41, 4); return n > 0.62 ? haze : n < 0.38 ? deep : abyss; });
  // 늘어진 뿌리: 위아래로 감긴다(사인 주기가 128의 약수)
  const trunk = (y: number, x0: number, amp: number, ph: number): number => x0 + Math.sin((y / W) * TAU + ph) * amp + Math.sin((y / W) * TAU * 3 + ph * 2) * 2;
  const roots: readonly (readonly [number, number, number, number])[] = [[14, 5, 6, 0.4], [50, 3.2, 8, 2.1], [83, 4.4, 5, 4.2], [112, 2.6, 7, 1.1]];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const X = x + 0.5;
    for (const [x0, w, amp, ph] of roots) {
      const cx = trunk(y, x0, amp, ph), hw = w * (0.85 + 0.2 * Math.sin((y / W) * TAU * 2 + ph));
      const dx = wd(X - cx);
      let c = 0;
      if (Math.abs(dx) < hw) c = dx < -hw + 1 ? bark[2] : (y + Math.round(dx * 0.6) + Math.round(x0)) % 7 === 0 && Math.abs(dx) < hw - 1.2 ? bark[1] : bark[0];
      for (const [by, dir, len] of [[10 + x0 * 0.3, 1, 16], [70 + x0 * 0.2, -1, 13]] as const) {
        const u = (((y - by) % W) + W) % W;
        if (u >= len) continue;
        const tx = trunk(by, x0, amp, ph) + dir * (u * 0.8 + u * u * 0.03), tw = 1.6 - (u / len) * 1.1, d2 = wd(X - tx);
        if (Math.abs(d2) < tw) c = d2 < -tw + 1 ? bark[2] : bark[0];
      }
      if (c) setPx(b, x, y, c);
    }
  }
  const on = new Uint8Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let s = 0; for (const d of [-10, -5, 0, 5, 10]) s += N(x + d + sx, y, 29, 4); on[y * W + x] = s / 5 > 0.585 ? 1 : 0; }
  const at = (x: number, y: number): number => on[wrap(y) * W + wrap(x)];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (!at(x, y) || !(at(x - 1, y) || at(x + 1, y))) continue;
    let d = 0; while (d < 8 && at(x, y - d - 1)) d++;
    if (d === 0) setPx(b, x, y, rim); else if (d < 2) setPx(b, x, y, fogHi); else if (d < 5) setPx(b, x, y, fogLo); // 디더 없이 단색 단으로 끝낸다
  }
};

/* ───────────── 태엽: 어둠 속에서 맞물려 도는 톱니바퀴 ───────────── */
const brass: VoidFn = (b, k, t) => {
  const dk = mix(k.void, M('ink'), 0.45), back = mix(k.void, k.wall[1], 0.55), mid = mix(k.wall[1], k.acc[0][T.SHADE], 0.5), front = [k.acc[0][T.DEEP], k.acc[0][T.SHADE], k.acc[0][T.BASE], k.acc[0][T.LIGHT]];
  // [x, y, 반지름, 톱니 수, 방향, 앞(1)/뒤(0)]
  const G: readonly (readonly [number, number, number, number, number, number])[] = [[22, 26, 18, 14, 1, 0], [62, 20, 11, 9, -1, 1], [100, 44, 24, 18, -1, 0], [40, 82, 15, 12, -1, 1], [92, 100, 13, 10, 1, 1], [8, 112, 20, 16, 1, 0]];
  fill(b, (x, y) => (N(x, y, 32, 6) > 0.6 ? mix(dk, back, 0.4) : dk));
  for (const [gx, gy, r, n, dir, near] of G) {
    for (let j = -r - 4; j <= r + 4; j++) for (let i = -r - 4; i <= r + 4; i++) {
      const q = Math.hypot(i, j), a = Math.atan2(j, i) + dir * t * (TAU / n);
      const tooth = q >= r && q < r + 3 && Math.cos(a * n) > 0.1;
      if (!(tooth || (q < r && q >= r * 0.28))) continue;
      const spoke = q < r - 3 && q > r * 0.4 && Math.abs(Math.sin(a * 2)) > 0.22;
      if (spoke) continue;
      const lit = -(i * 0.7 + j * 0.7) / (q + 0.01);
      let c: number;
      if (!near) c = lit > 0.5 && q > r - 1.2 ? mix(back, mid, 0.6) : back;
      else c = q > r + 2 || q < r * 0.28 + 1 ? front[0] : lit > 0.45 ? front[3] : lit > -0.3 ? front[2] : front[1];
      wrapPut(b, gx + i, gy + j, c);
    }
    if (near) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j <= 4) wrapPut(b, gx + i, gy + j, i + j < 0 ? front[3] : front[1]);
  }
};

/* ───────────── 고딕: 겹겹이 흐르는 안개 아래 깊은 어둠 ───────────── */
const gothic: VoidFn = (b, k) => {
  const deep = mix(k.void, M('ink'), 0.6), v = k.void, fog = mix(k.wall[1], k.acc[2][2], 0.3), rim = mix(k.wall[2], k.acc[2][3], 0.35);
  const on = new Uint8Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let s = 0; for (const d of [-9, -5, -2, 0, 2, 5, 9]) s += N(x + d, y, 23, 8); on[y * W + x] = s / 7 > 0.55 ? 1 : 0; }
  const at = (x: number, y: number): number => on[wrap(y) * W + wrap(x)];
  fill(b, (x, y) => {
    if (at(x, y) && (at(x, y + 1) || at(x, y - 1)) && (at(x - 1, y) || at(x + 1, y))) {
      let d = 0; while (d < 12 && at(x, y - d - 1)) d++;
      return d === 0 ? rim : d < 3 ? fog : d < 7 ? mix(fog, v, 0.5) : v; // 디더 없이 단색 단
    }
    if (at(x, y - 1) || at(x, y - 2)) return mix(deep, M('ink'), 0.4);
    // 먼 첨탑 창의 붉은 불빛
    if (hash2(x >> 1, y >> 2, 6) < 0.006) return mix(k.acc[0][T.SHADE], deep, 0.4);
    return deep;
  });
};

/* ───────────── 천공: 발아래 하늘과 흘러가는 뭉게구름 ───────────── */
function cloudBuf(seed: number, w: number, h: number, far: boolean): PixelBuf {
  const out = createBuf(w, h);
  const puffs = Array.from({ length: 5 + Math.floor(hash2(seed, 1, 2) * 3) }, (_, i) => { const u = (i + 0.5) / 6; return [w * (0.12 + u * 0.76) + (hash2(i, 2, seed) - 0.5) * 6, h * 0.62 - Math.sin(u * Math.PI) * h * (0.18 + hash2(i, 3, seed) * 0.2), h * (0.2 + Math.sin(u * Math.PI) * 0.22)] as const; });
  const inside = (x: number, y: number): boolean => y < h * 0.8 && puffs.some(([px, py, r]) => Math.hypot(x - px, (y - py) * 1.15) < r);
  const C = far ? [mix(M('blue3'), M('blue4'), 0.5), M('blue4'), mix(M('blue4'), M('frost'), 0.5)] : [mix(M('blue4'), M('steel3'), 0.45), mix(M('frost'), M('blue4'), 0.3), M('frost'), M('cream')];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const top = !inside(x, y - 1) || !inside(x - 1, y - 1), low = !inside(x, y + 1) || !inside(x, y + 2), mid = !inside(x, y + 4);
    setPx(out, x, y, far ? (top ? C[2] : low ? C[0] : C[1]) : top ? C[3] : low ? C[0] : mid ? C[1] : C[2]);
  }
  return out;
}
const sky: VoidFn = (b, k, t) => {
  const s0 = mix(k.void, M('blue3'), 0.25), s1 = mix(k.void, M('blue3'), 0.4);
  fill(b, (x, y) => (N(x, y, 64, 8, 2) > 0.55 ? s1 : s0));
  // 먼 구름(가만히), 가까운 구름(한 바퀴에 128칸 흐른다)
  for (let i = 0; i < 4; i++) wrapBlit(b, cloudBuf(i + 20, 26, 12, true), hash2(i, 1, 3) * W, hash2(i, 2, 3) * W);
  const sx = t * W;
  for (let i = 0; i < 4; i++) wrapBlit(b, cloudBuf(i, 46 + Math.floor(hash2(i, 4, 3) * 16), 22, false), hash2(i, 5, 3) * W + sx, (i + hash2(i, 6, 3) * 0.6) * (W / 4));
};

/* ───────────── 산호: 깊은 물, 어른거리는 빛, 흔들리는 해초, 떠오르는 거품 ───────────── */
const coral: VoidFn = (b, k, t) => {
  const v = k.void, light = mix(v, k.wall[2], 0.55), lite2 = mix(v, k.wall[3], 0.5), dk = mix(v, M('ink'), 0.3);
  fill(b, (x, y) => {
    const ph = t * TAU, wx = x + Math.sin((y / W) * TAU * 2 + ph) * 3, wy = y + Math.cos((x / W) * TAU * 2 + ph) * 3;
    const [d1, d2] = cells(((wx % W) + W) % W, ((wy % W) + W) % W, 8, 4), e = d2 - d1;
    return e < 1 ? lite2 : e < 2.4 ? light : N(x, y, 40, 3) > 0.62 ? dk : v;
  });
  // 해초: 아래위로 감긴 줄기가 사인으로 흔들린다
  const kelp = [mix(k.wall[2], M('leaf1'), 0.55), mix(k.wall[3], M('leaf2'), 0.5)];
  for (const [x0, ph] of [[18, 0], [58, 2], [97, 4.1]] as const) for (let y = 0; y < W; y++) {
    const cx = x0 + Math.sin((y / W) * TAU * 2 + ph + Math.sin(t * TAU) * 0.8) * 4;
    for (let i = -1; i <= 1; i++) wrapPut(b, cx + i, y, i < 0 ? kelp[1] : kelp[0]);
    if (y % 9 === 0) { const s = (y / 9) % 2 ? 1 : -1; for (let q = 1; q < 5; q++) wrapPut(b, cx + s * q, y - Math.floor(q / 2), kelp[q < 3 ? 1 : 0]); }
  }
  // 거품: 떠오르다 사라진다
  for (let i = 0; i < 12; i++) {
    const u = life(t, i, 61), x = hash2(i, 1, 61) * W + Math.sin((u + i) * TAU * 2) * 1.5, y = hash2(i, 2, 61) * W - u * 40, r = hash2(i, 3, 61) < 0.3 ? 2 : 1;
    if (u > 0.9) continue;
    if (r === 1) { wrapPut(b, x, y, M('frost')); wrapPut(b, x + 1, y + 1, light); }
    else { for (const [p, q] of [[0, -1], [1, -1], [-1, 0], [2, 0], [-1, 1], [2, 1], [0, 2], [1, 2]] as const) wrapPut(b, x + p, y + q, lite2); wrapPut(b, x, y, M('frost')); }
  }
};

/* ───────────── 폭풍: 굴러가는 먹구름, 비, 번쩍이는 번개 ───────────── */
const storm: VoidFn = (b, k, t) => {
  const dk = mix(k.void, M('ink'), 0.45), v = k.void, c1 = mix(v, k.wall[2], 0.42), c2 = mix(v, k.wall[3], 0.32), rain = mix(v, k.wall[3], 0.6);
  const flash = t >= 0.5 && t < 0.56 ? 1 : t >= 0.56 && t < 0.6 ? 0.5 : 0;
  const sx = t * W;
  fill(b, (x, y) => {
    const n = N(x + sx, y, 26, 2) * 0.6 + N(x - sx, y, 42, 4) * 0.4, up = N(x + sx, y - 2, 26, 2) * 0.6 + N(x - sx, y - 2, 42, 4) * 0.4;
    let c = step(n, [0.42, 0.5, 0.58], [dk, v, c1, c2]);
    if (n > 0.58 && up <= 0.58) c = mix(c2, k.wall[3], 0.4); // 구름 윗가 빛
    return flash && n > 0.5 ? mix(c, k.glow, 0.3 * flash) : c;
  });
  // 비: 비스듬한 짧은 줄이 수명 동안 떨어진다
  for (let i = 0; i < 46; i++) {
    const u = life(t, i, 71), x = hash2(i, 1, 71) * W + u * 10, y = hash2(i, 2, 71) * W + u * 36;
    for (let q = 0; q < 4; q++) wrapPut(b, x + q * 0.35, y + q, q === 3 ? mix(rain, M('frost'), 0.3) : rain);
  }
  // 번개
  if (flash) {
    let x = 70, y = 0;
    const g = k.acc[0];
    for (let i = 0; i < 26; i++) { x += (hash2(i, 3, 72) - 0.5) * 5; y += 4; for (let q = 0; q < 4; q++) { wrapPut(b, x + (q * (hash2(i, 4, 72) - 0.5)), y + q, flash > 0.6 ? M('cream') : g[T.LIGHT]); wrapPut(b, x + 1, y + q, g[T.BASE]); } if (i === 9 || i === 17) for (let q = 0; q < 10; q++) wrapPut(b, x - q * (i === 9 ? 1 : -1), y + q, g[T.BASE]); }
  }
};

/* ───────────── 납골당: 뼈 더미가 쌓인 구덩이, 떠도는 혼불 ───────────── */
const crypt: VoidFn = (b, k, t) => {
  const v = k.void, dk = mix(v, M('ink'), 0.45), b0 = mix(v, k.wall[2], 0.35), b1 = mix(v, k.wall[3], 0.4), b2 = mix(v, k.wall[4], 0.45);
  fill(b, (x, y) => {
    const n = N(x, y, 18, 5), [d1, d2] = cells(wrap(x) + 0.5, wrap(y) + 0.5, 10, 7), e = d2 - d1;
    if (n > 0.57) { // 뼈 더미: 짧은 뼈 조각이 엇갈려 쌓였다
      const h = hash2(wrap(x) >> 2, wrap(y) >> 1, 4), dir = hash2(wrap(x) >> 3, wrap(y) >> 2, 5) < 0.5;
      const along = dir ? wrap(x) % 8 : wrap(y) % 4;
      if (e < 1) return dk;
      return h < 0.35 ? (along === 0 ? b2 : b1) : h < 0.6 ? b0 : mix(v, b0, 0.5);
    }
    return e < 1 ? dk : n > 0.5 ? mix(v, b0, 0.35) : v;
  });
  // 흩어진 뼈와 해골
  const bones = [mix(v, M('bone1'), 0.45), mix(v, M('bone2'), 0.5), mix(v, M('bone3'), 0.45)];
  for (let i = 0; i < 16; i++) {
    const x = hash2(i, 1, 83) * W, y = hash2(i, 2, 83) * W, h = hash2(i, 3, 83) < 0.5;
    for (let q = 0; q < 6; q++) { wrapPut(b, h ? x + q : x, h ? y : y + q, bones[1]); wrapPut(b, h ? x + q : x + 1, h ? y + 1 : y + q, bones[0]); }
    for (const [p, r] of h ? [[-1, -1], [-1, 1], [6, -1], [6, 1]] : [[-1, -1], [2, -1], [-1, 6], [2, 6]]) wrapPut(b, x + p, y + r, bones[2]);
  }
  for (let i = 0; i < 5; i++) {
    const x = Math.round(hash2(i, 4, 83) * W), y = Math.round(hash2(i, 5, 83) * W);
    ['.xxx.', 'xxxxx', 'x.x.x', 'xxxxx', '.x.x.'].forEach((row, j) => [...row].forEach((ch, q) => wrapPut(b, x + q, y + j, ch === 'x' ? (j < 2 ? bones[2] : bones[1]) : mix(v, M('ink'), 0.5))));
  }
  // 혼불: 제자리에서 오르내리며 깜박인다
  const wisp = [mix(k.acc[1][T.SHADE], v, 0.3), k.acc[1][T.BASE], k.acc[1][T.LIGHT], M('frost')];
  for (let i = 0; i < 4; i++) {
    const x = hash2(i, 1, 81) * W, y = hash2(i, 2, 81) * W + Math.sin((t + i / 4) * TAU) * 3, fl = Math.sin((t * 2 + i / 3) * TAU) > 0;
    for (let j = -4; j <= 2; j++) for (let q = -2; q <= 2; q++) {
      const r = j < 0 ? 1.4 + (j + 4) * 0.2 : 2.2 - j * 0.4;
      if (Math.abs(q) > r) continue;
      wrapPut(b, x + q, y + j, j < -2 ? wisp[1] : Math.abs(q) < 1 && j > -2 ? (fl ? wisp[3] : wisp[2]) : wisp[1]);
    }
    for (let q = 1; q < 5; q++) if ((q + Math.floor(t * 8)) % 2) wrapPut(b, x + Math.sin(q + t * TAU) * 1.2, y - 4 - q, wisp[0]);
  }
};

/* ───────────── 균열: 성운, 별, 떠다니는 흑요석 조각 ───────────── */
const rift: VoidFn = (b, k, t) => {
  const v = k.void;
  fill(b, (x, y) => {
    const s = twinkle(wrap(x), wrap(y), t, 0.006, 3);
    if (s) return mix(v, s > 0.8 ? k.acc[1][4] : k.acc[0][3], s);
    const n = N(x + Math.sin((y / W) * TAU + t * TAU) * 3, y, 32, 2);
    return step(n, [0.5, 0.57, 0.63], [v, mix(v, k.wall[2], 0.4), mix(v, k.wall[2], 0.75), mix(v, k.acc[0][1], 0.5)]);
  });
  const rim = k.acc[0];
  for (let i = 0; i < 6; i++) {
    const tmp = createBuf(16, 18), w = 5 + hash2(i, 1, 91) * 5, h = 8 + hash2(i, 2, 91) * 8;
    gem(tmp, 8, 17, w, h, (hash2(i, 3, 91) - 0.5) * 4, RAMPS.obsidian);
    for (let j = 0; j < tmp.h; j++) for (let q = 0; q < tmp.w; q++) if (getPx(tmp, q, j) && !getPx(tmp, q - 1, j)) setPx(tmp, q, j, rim[T.LIGHT]);
    wrapBlit(b, tmp, hash2(i, 4, 91) * W, hash2(i, 5, 91) * W + Math.sin((t + i / 6) * TAU) * 2);
  }
};

/* ───────────── 도서관: 어둠 속을 떠도는 책과 종이 ───────────── */
const library: VoidFn = (b, k, t) => {
  const v = k.void, dk = mix(v, M('ink'), 0.45), w1 = k.wall[1];
  const covers: readonly Ramp[] = [RAMPS.clothRed, RAMPS.clothBlue, RAMPS.clothGreen, RAMPS.leather, RAMPS.clothPurple];
  fill(b, (x, y) => {
    const n = N(x, y, 32, 3);
    if (hash2(wrap(x), wrap(y), 8) < 0.004) return mix(v, M('bone2'), 0.35); // 먼지
    // 저 아래 가라앉은 책장: 두 줄의 책등 실루엣과 선반
    const band = y % 64, X = wrap(x + (y >= 64 ? 37 : 0));
    if (band >= 14 && band < 36) {
      const sp = Math.floor(X / 3) + (y >= 64 ? 50 : 0), top = 14 + Math.floor(hash2(sp, 1, 104) * 7);
      if (band === 35 || band === 34) return mix(v, RAMPS.wood[2], band === 34 ? 0.45 : 0.25);
      if (band >= top && X % 3 !== 2) return mix(v, covers[Math.floor(hash2(sp, 2, 104) * covers.length)][X % 3 ? T.SHADE : T.BASE], 0.3);
    }
    return step(n, [0.45, 0.58], [dk, v, mix(v, w1, 0.35)]);
  });
  // 펼친 책: 날갯짓하듯 표지가 오르내린다
  for (let i = 0; i < 6; i++) {
    const x = Math.round(hash2(i, 1, 101) * W), y = Math.round(hash2(i, 2, 101) * W + Math.sin((t + i / 6) * TAU) * 3), r = covers[i % covers.length];
    const flap = Math.round(Math.sin((t * 2 + i / 5) * TAU) * 1.5), dim = (c: number): number => mix(c, v, 0.12);
    for (let s = -1; s <= 1; s += 2) for (let q = 1; q <= 6; q++) {
      const lift = Math.round((q / 6) * flap * s * -1);
      wrapPut(b, x + s * q, y + lift - 1, dim(q === 6 ? r[T.SHADE] : M('bone3'))); wrapPut(b, x + s * q, y + lift, dim(q === 6 ? r[T.SHADE] : q % 2 ? M('bone2') : M('bone3')));
      wrapPut(b, x + s * q, y + lift + 1, dim(r[T.BASE])); wrapPut(b, x + s * q, y + lift + 2, dim(r[T.DEEP]));
    }
    for (let j = -1; j <= 2; j++) wrapPut(b, x, y + j, dim(r[T.DEEP]));
  }
  // 낱장: 수명 동안 천천히 내려앉으며 뒤집힌다
  for (let i = 0; i < 8; i++) {
    const u = life(t, i, 102), x = hash2(i, 1, 102) * W + Math.sin(u * TAU * 1.5) * 4, y = hash2(i, 2, 102) * W + u * 24, wide = Math.abs(Math.cos(u * TAU * 2)) > 0.5;
    if (u > 0.92) continue;
    const c = mix(M('bone3'), v, 0.25 + 0.4 * u);
    for (let q = 0; q < (wide ? 4 : 2); q++) for (let j = 0; j < 3; j++) wrapPut(b, x + q, y + j, j === 2 ? mix(c, v, 0.3) : c);
  }
};

/* ───────────── 천문: 성운과 별, 희미한 별자리 ───────────── */
const astral: VoidFn = (b, k, t) => {
  const v = k.void, w1 = k.wall[1], g = k.acc[0];
  fill(b, (x, y) => {
    const s = twinkle(wrap(x), wrap(y), t, 0.012, 2);
    if (s) return mix(v, hash2(x, y, 6) < 0.3 ? g[4] : k.tone[8], s);
    const n = N(x, y, 40, 2), m = N(x + 40, y, 24, 12);
    return m > 0.66 ? mix(v, M('rose1'), 0.35) : step(n, [0.5, 0.58], [v, mix(v, w1, 0.6), mix(v, k.wall[2], 0.45)]);
  });
  // 십자 별 넷과 희미한 별자리 줄
  const stars: [number, number][] = [[18, 26], [44, 14], [61, 38], [94, 22], [110, 70], [76, 96], [30, 100]];
  for (let i = 1; i < stars.length; i++) {
    const [x0, y0] = stars[i - 1], [x1, y1] = stars[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    if (i === 4) continue;
    for (let q = 2; q < n - 1; q += 2) wrapPut(b, x0 + ((x1 - x0) * q) / n, y0 + ((y1 - y0) * q) / n, mix(v, g[T.SHADE], 0.55));
  }
  stars.forEach(([x, y], i) => {
    const c = mix(v, g[5], 0.6 + 0.4 * Math.sin((t + i / 7) * TAU));
    wrapPut(b, x, y, c);
    for (let q = 1; q <= (i % 2 ? 1 : 2); q++) for (const [p, r] of [[q, 0], [-q, 0], [0, q], [0, -q]] as const) wrapPut(b, x + p, y + r, q === 1 ? mix(c, g[3], 0.4) : mix(v, g[3], 0.6));
  });
};

/* ───────────── 연금: 끓는 초록 약물, 떠오르다 터지는 거품, 김 ───────────── */
const alchemy: VoidFn = (b, k, t) => {
  const a = k.acc[0], v = k.void, dk = mix(v, M('ink'), 0.4);
  fill(b, (x, y) => {
    const ph = t * TAU, n = N(x + Math.sin((y / W) * TAU * 2 + ph) * 4, y + Math.cos((x / W) * TAU * 2 + ph) * 4, 24, 2);
    return step(n, [0.4, 0.5, 0.6, 0.67], [dk, v, mix(v, a[T.DEEP], 0.45), mix(v, a[T.SHADE], 0.42), mix(v, a[T.BASE], 0.32)]);
  });
  // 거품: 떠오르며 커지다 터진다
  for (let i = 0; i < 14; i++) {
    const u = life(t, i, 111), x = hash2(i, 1, 111) * W, y = hash2(i, 2, 111) * W - u * 20, r = 1 + Math.floor(u * 3 * hash2(i, 3, 111) + 0.5);
    const rim = mix(a[T.LIGHT], v, 0.2);
    if (u > 0.86) { for (const [p, q] of [[-2, -1], [2, -1], [0, -3], [-1, 1], [1, 1]] as const) wrapPut(b, x + p, y + q, mix(a[T.BASE], v, 0.3)); continue; }
    for (let j = -r; j <= r; j++) for (let q = -r; q <= r; q++) { const d = Math.hypot(q, j); if (d <= r + 0.3 && d > r - 0.8) wrapPut(b, x + q, y + j, rim); }
    wrapPut(b, x - Math.max(0, r - 1), y - Math.max(0, r - 1), M('cream'));
  }
};

const VOIDS: Readonly<Record<string, VoidFn>> = { forge, ice, desert, crystal, forest, brass, gothic, sky, coral, storm, crypt, rift, library, astral, alchemy };

/** 바깥 배경 한 프레임(128×128, 사방으로 이어진다). t 0~1 */
export function voidTile(set: string, t: number): PixelBuf {
  const k = kitOf(set), b = createBuf(W, W);
  (VOIDS[set] ?? alchemy)(b, k, t);
  return b;
}
/** 움직이는 배경인지(프레임 수). 없으면 한 장 */
export const VOID_FRAMES: Readonly<Record<string, number>> = { forest: 8, forge: 8, ice: 8, crystal: 8, brass: 8, sky: 32, coral: 8, storm: 32, crypt: 8, rift: 8, library: 16, astral: 8, alchemy: 16 };
