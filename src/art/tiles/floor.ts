// 바닥 생성기: 무늬(판석·조약돌·육각·비늘·마루 …)로 칸을 나누고, 칸마다 명도와 모서리 빛·줄눈·흠·금·얼룩을 입힌다.
// 64×64 반복 블록과 반복 없는 큰 바닥을 같은 코드로 만든다.
// 반복 블록은 두 방식이다. 'wrap'(기본)은 변형마다 칸 배치·무늬·장식이 모두 mod 64로 감겨 혼자 이어진다(경계에 같은 띠가 생기지 않는다).
// 'shared'는 테두리 칸과 무늬를 모든 변형이 나눠 가져 서로 섞어 깔 수 있다(로비 풀밭·흙처럼 변형을 섞어 까는 곳).

import type { PixelBuf, Rng } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { createBuf, hash2 } from '../core';
import type { ArenaKit } from './kit';

export const BLOCK = 64;

/** 칸의 경계와 난수 씨. 반복 블록에서 테두리에 걸친 칸(fixed)은 모든 변형이 같다. */
export interface Cell { x0: number; y0: number; x1: number; y1: number; h: number; fixed: boolean; kind: number }

const clampTone = (t: number): number => (t < 0 ? 0 : t > 8 ? 8 : t);

/** fbm과 같은 무늬를 배열로. k는 픽셀당 격자 수 */
function noiseField(W: number, H: number, k: number, seed: number, oct: number, period: number): Float32Array {
  const out = new Float32Array(W * H);
  let amp = 0.5, total = 0;
  for (let o = 0; o < oct; o++) {
    const f = k * 2 ** o, p = period * 2 ** o, gw = Math.ceil(W * f) + 2, gh = Math.ceil(H * f) + 2, lat = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) lat[j * gw + i] = hash2(p ? i % p : i, p ? j % p : j, seed + o * 31);
    for (let y = 0; y < H; y++) {
      const fy = y * f, j = Math.floor(fy), ty = fy - j, v = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < W; x++) {
        const fx = x * f, i = Math.floor(fx), tx = fx - i, u = tx * tx * (3 - 2 * tx), q = j * gw + i;
        out[y * W + x] += ((lat[q] + (lat[q + 1] - lat[q]) * u) * (1 - v) + (lat[q + gw] + (lat[q + gw + 1] - lat[q + gw]) * u) * v) * amp;
      }
    }
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

export class Floor {
  readonly ids: Int32Array;
  readonly tone: Int8Array;
  /** 0이 아니면 tone 대신 쓰는 색 */
  readonly ext: Uint32Array;
  readonly cells: Cell[] = [];
  readonly rng: Rng;
  constructor(readonly W: number, readonly H: number, readonly kit: ArenaKit, readonly seed: number, /** 반복 블록의 변형 번호. null이면 반복하지 않는다 */ readonly variant: number | null, /** 반복 블록이 테두리를 다른 변형과 나누는지 */ readonly shared = false) {
    this.ids = new Int32Array(W * H);
    this.tone = new Int8Array(W * H).fill(4);
    this.ext = new Uint32Array(W * H);
    this.rng = createRng(seed * 977 + (variant ?? 77) * 31 + 5);
  }
  get periodic(): boolean { return this.variant !== null; }
  /** 변형끼리 테두리를 나누는 반복 블록 */
  get sharedEdges(): boolean { return this.variant !== null && this.shared; }
  at(x: number, y: number): number {
    if (this.variant !== null) return (((y % this.H) + this.H) % this.H) * this.W + (((x % this.W) + this.W) % this.W);
    return x < 0 || y < 0 || x >= this.W || y >= this.H ? -1 : y * this.W + x;
  }
  id(x: number, y: number): number { const i = this.at(x, y); return i < 0 ? -1 : this.ids[i]; }
  get(x: number, y: number): number { const i = this.at(x, y); return i < 0 ? 4 : this.tone[i]; }
  set(x: number, y: number, t: number): void { const i = this.at(x, y); if (i >= 0) { this.tone[i] = clampTone(t); this.ext[i] = 0; } }
  add(x: number, y: number, d: number): void { const i = this.at(x, y); if (i >= 0 && !this.ext[i]) this.tone[i] = clampTone(this.tone[i] + d); }
  color(x: number, y: number, c: number): void { const i = this.at(x, y); if (i >= 0) this.ext[i] = c; }
  /** 테두리를 나누는 반복 블록의 테두리에서 0, 안쪽에서 1. 감기는 블록과 큰 바닥은 늘 1 */
  mask(x: number, y: number, m = 12): number {
    if (!this.sharedEdges) return 1;
    return Math.max(0, Math.min(1, (Math.min(x, y, this.W - 1 - x, this.H - 1 - y) - 1) / m));
  }
  /** 부드러운 무늬 0~1(정수 픽셀). 반복 블록에서는 이어진다. 격자값을 한 번만 구해 빠르다. */
  noise(scale: number, salt: number, oct = 2): (x: number, y: number) => number {
    const { W, H } = this;
    let arr: Float32Array;
    if (this.variant === null) arr = noiseField(W, H, 1 / scale, this.seed + salt, oct, 0);
    else if (!this.shared) { const n = Math.max(1, Math.round(W / scale)); arr = noiseField(W, H, n / W, salt + 1 + (this.variant + 1) * 101 + this.seed * 7, oct, n); }
    else {
      const n = Math.max(1, Math.round(W / scale)), v = this.variant;
      arr = noiseField(W, H, n / W, salt + 1, oct, n);
      const own = noiseField(W, H, n / W, salt + 1 + (v + 1) * 101, oct, n);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, m = this.mask(x, y); if (m > 0) arr[i] += (own[i] - arr[i]) * m; }
    }
    return (x, y) => { const i = this.at(x, y); return i < 0 ? 0.5 : arr[i]; };
  }
  each(f: (x: number, y: number, i: number) => void): void { for (let y = 0; y < this.H; y++) for (let x = 0; x < this.W; x++) f(x, y, y * this.W + x); }
  /** 칸 난수. 테두리 칸은 변형과 무관하다. */
  rand(c: Cell, salt: number): number { return hash2(c.h, salt, c.fixed && this.sharedEdges ? 7 : this.seed + (this.variant ?? 0) * 53); }
  toBuf(): PixelBuf {
    const b = createBuf(this.W, this.H), d = b.data, t = this.kit.tone;
    for (let i = 0; i < this.ids.length; i++) {
      const c = this.ext[i] || t[this.tone[i]];
      d[i * 4] = c >>> 24; d[i * 4 + 1] = (c >>> 16) & 255; d[i * 4 + 2] = (c >>> 8) & 255; d[i * 4 + 3] = 255;
    }
    return b;
  }
}

/* ───────────────────────── 무늬 ───────────────────────── */

export type Pattern = (f: Floor) => void;
/** 점이 어느 칸에 속하는지. 대표점(cx,cy)이 같으면 같은 칸이다. */
type Locate = (x: number, y: number) => readonly [cx: number, cy: number, kind?: number];

function byLocate(f: Floor, locate: Locate, reach: number): void {
  const map = new Map<number, number>();
  const wrapQ = (v: number, size: number): number => (f.periodic ? ((Math.round(v * 4) % (size * 4)) + size * 4) % (size * 4) : Math.round(v * 4));
  f.each((x, y, i) => {
    const [cx, cy, kind = 0] = locate(x + 0.5, y + 0.5);
    const kx = wrapQ(cx, f.W), ky = wrapQ(cy, f.H), key = ((kx + 512) * 16384 + ky + 512) * 4 + kind;
    let id = map.get(key);
    if (id === undefined) {
      id = f.cells.length;
      map.set(key, id);
      const px = kx / 4, py = ky / 4;
      f.cells.push({ x0: 1e9, y0: 1e9, x1: -1, y1: -1, h: (kx * 7919 + ky * 104729 + kind * 13) | 0, fixed: f.sharedEdges && (px < reach || py < reach || px > f.W - reach || py > f.H - reach), kind });
    }
    f.ids[i] = id;
    const c = f.cells[id];
    if (x < c.x0) c.x0 = x; if (y < c.y0) c.y0 = y; if (x > c.x1) c.x1 = x; if (y > c.y1) c.y1 = y;
  });
}

interface Slab { i: number; j: number; w: number; h: number; id: number }
/** 크기가 다른 직사각 판석. sizes = [가로칸, 세로칸, 무게] */
export const slabs = (unit: number, sizes: readonly (readonly [number, number, number])[]): Pattern => (f) => {
  const gw = Math.ceil(f.W / unit), gh = Math.ceil(f.H / unit);
  const pack = (rng: Rng, grid: Int32Array, start: number, wrap: boolean): Slab[] => {
    const out: Slab[] = [];
    let id = start;
    const fits = (i: number, j: number, w: number, h: number): boolean => {
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
        if (!wrap && (i + a >= gw || j + b >= gh)) { if (f.periodic) return false; continue; }
        if (grid[((j + b) % gh) * gw + ((i + a) % gw)] >= 0) return false;
      }
      return true;
    };
    const put = (i: number, j: number, w: number, h: number): void => {
      for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) if (wrap || (i + a < gw && j + b < gh)) grid[((j + b) % gh) * gw + ((i + a) % gw)] = id;
      out.push({ i, j, w, h, id: id++ });
    };
    if (wrap && f.periodic) {
      // 감기는 블록: 아무 자리에나 먼저 놓고, 남은 틈은 들어가는 가장 큰 판으로 메운다. 자투리가 한 줄로 모이지 않는다.
      for (let k = 0; k < gw * gh * 3; k++) { const z = rng.weighted(sizes, (q) => q[2]), i = rng.int(0, gw - 1), j = rng.int(0, gh - 1); if (fits(i, j, z[0], z[1])) put(i, j, z[0], z[1]); }
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        if (grid[j * gw + i] >= 0) continue;
        let bw = 1, bh = 1;
        for (const [w, h] of [[3, 2], [2, 3], [2, 2], [3, 1], [1, 3], [2, 1], [1, 2]] as const) if (w * h > bw * bh && fits(i, j, w, h)) { bw = w; bh = h; }
        put(i, j, bw, bh);
      }
      return out;
    }
    for (let j = 0; j < gh; j++)
      for (let i = 0; i < gw; i++) {
        if (grid[j * gw + i] >= 0) continue;
        let w = 1, h = 1;
        for (let k = 0; k < 9; k++) { const z = rng.weighted(sizes, (q) => q[2]); if (fits(i, j, z[0], z[1])) { w = z[0]; h = z[1]; break; } }
        put(i, j, w, h);
      }
    return out;
  };
  let grid = new Int32Array(gw * gh).fill(-1);
  // 감기는 블록은 변형마다 칸을 mod 64로 감아 배치한다. 시작 칸도 변형마다 옮겨 경계가 늘 같은 자리에서 끊기지 않게 한다.
  const own = f.periodic && !f.sharedEdges, rot = own ? createRng(500 + f.variant! * 31 + f.seed) : null;
  const oi = rot ? rot.int(0, gw - 1) : 0, oj = rot ? rot.int(0, gh - 1) : 0;
  let list = pack(createRng(own ? 900 + f.variant! * 17 + f.seed * 3 : f.periodic ? 4242 : f.seed + 11), grid, 0, f.periodic);
  const keep = new Set<number>();
  if (own && (oi || oj)) {
    const g2 = new Int32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) g2[((j + oj) % gh) * gw + ((i + oi) % gw)] = grid[j * gw + i];
    grid = g2;
    list = list.map((s) => ({ ...s, i: (s.i + oi) % gw, j: (s.j + oj) % gh }));
  }
  if (f.sharedEdges) {
    for (const s of list) if (s.i + s.w > gw || s.j + s.h > gh) keep.add(s.id);
    const kept = list.filter((s) => keep.has(s.id));
    grid = grid.map((g) => (keep.has(g) ? g : -1));
    list = [...kept, ...pack(createRng(900 + f.variant! * 17), grid, 10000, false)];
  }
  const index = new Map<number, number>();
  for (const s of list) {
    index.set(s.id, f.cells.length);
    f.cells.push({ x0: s.i * unit, y0: s.j * unit, x1: (s.i + s.w) * unit - 1, y1: (s.j + s.h) * unit - 1, h: s.i * 7919 + s.j * 104729 + s.w * 31 + s.h * 17, fixed: keep.has(s.id), kind: 0 });
  }
  f.each((x, y, i) => { f.ids[i] = index.get(grid[Math.floor(y / unit) * gw + Math.floor(x / unit)])!; });
};

/** 흩어진 점의 세력권. jit 0이면 반듯하다. stagger면 육각, taxi면 각진 조각. */
export const voronoi = (cell: number, jit: number, o: { stagger?: boolean; sy?: number; taxi?: boolean; /** 0~1: 칸마다 무게를 달리해 큰 돌·작은 돌을 섞는다 */ sizes?: number } = {}): Pattern => (f) => {
  const n = Math.round(f.W / cell), m = Math.round(f.H / cell), c = f.periodic ? f.W / n : cell, sy = o.sy ?? 1;
  const site = (i: number, j: number): [number, number, number] => {
    const pi = f.periodic ? ((i % n) + n) % n : i, pj = f.periodic ? ((j % m) + m) % m : j;
    const edge = pi < 2 || pj < 2 || pi >= n - 2 || pj >= m - 2;
    const s = f.periodic ? (edge && f.sharedEdges ? 31 : 60 + f.variant! * 7 + f.seed * 13) : f.seed;
    // 세 단계 크기: 큰 돌·보통·작은 돌
    const z = hash2(pi, pj, s + 2), wgt = o.sizes ? (z < 0.25 ? 1 : z < 0.7 ? 0.45 : 0) * o.sizes * c * c * 0.55 : 0;
    return [(i + 0.5 + (hash2(pi, pj, s) - 0.5) * jit + (o.stagger && (j & 1) ? 0.5 : 0)) * c, (j + 0.5 + (hash2(pi, pj, s + 1) - 0.5) * jit) * c, wgt];
  };
  const cache = new Map<number, [number, number, number]>();
  const get = (i: number, j: number): [number, number, number] => { const k = (i + 8) * 4096 + j + 8; let v = cache.get(k); if (!v) cache.set(k, (v = site(i, j))); return v; };
  byLocate(f, (x, y) => {
    const ci = Math.floor(x / c), cj = Math.floor(y / c);
    let best = 1e9, out: [number, number] = [0, 0];
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 2; i <= ci + 1; i++) {
      const p = get(i, j), dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y) / sy;
      const d = (o.taxi ? dx + dy + Math.max(dx, dy) * 0.6 : dx * dx + dy * dy) - p[2];
      if (d < best) { best = d; out = [p[0], p[1]]; }
    }
    return out;
  }, cell * 1.6);
};
/** 45도 돌린 격자 */
export const diamonds = (s: number): Pattern => (f) => byLocate(f, (x, y) => {
  const u = Math.floor((x + y) / s), v = Math.floor((x - y) / s), cu = (u + 0.5) * s, cv = (v + 0.5) * s;
  return [(cu + cv) / 2, (cu - cv) / 2, (u + v) & 1];
}, s);
/** 물고기 비늘 */
export const scales = (s: number): Pattern => (f) => byLocate(f, (x, y) => {
  const r = s * 0.56;
  for (let j = Math.floor((y - r) / (s / 2)); j <= Math.ceil((y + r) / (s / 2)); j++) {
    const off = j & 1 ? s / 2 : 0, cx = (Math.floor((x - off) / s) + 0.5) * s + off, cy = j * (s / 2);
    if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) return [cx, cy];
  }
  return [0, 0];
}, s);
/** 헤링본 마루. 널 길이 n칸 × 1칸 */
export const herring = (u: number, n: number): Pattern => (f) => byLocate(f, (x, y) => {
  const i = Math.floor(x / u), j = Math.floor(y / u), m = (((i - j) % (n * 2)) + n * 2) % (n * 2);
  if (m < n) return [(i - m + n / 2) * u, (j + 0.5) * u, 0];
  const top = j - (n * 2 - 1 - m);
  return [(i + 0.5) * u, (top + n / 2) * u, 1];
}, u * n * 0.6);
/** 팔각 판과 모퉁이 작은 마름모(kind 1) */
export const octagons = (s: number, r: number): Pattern => (f) => byLocate(f, (x, y) => {
  const gx = Math.round(x / s) * s, gy = Math.round(y / s) * s;
  if (Math.abs(x - gx) + Math.abs(y - gy) < r) return [gx, gy, 1];
  return [(Math.floor(x / s) + 0.5) * s, (Math.floor(y / s) + 0.5) * s, 0];
}, s);
/** 여덟모 별(kind 0)과 십자(kind 1) */
export const starCross = (s: number): Pattern => (f) => byLocate(f, (x, y) => {
  const cx = (Math.floor(x / s) + 0.5) * s, cy = (Math.floor(y / s) + 0.5) * s, dx = Math.abs(x - cx), dy = Math.abs(y - cy), r = s * 0.36;
  if (Math.max(dx, dy) < r || dx + dy < r * 1.45) return [cx, cy, 0];
  return [Math.round(x / s) * s, Math.round(y / s) * s, 1];
}, s);
/** 바둑판. kind가 번갈아 0·1 */
export const checks = (s: number): Pattern => (f) => byLocate(f, (x, y) => {
  const i = Math.floor(x / s), j = Math.floor(y / s);
  return [(i + 0.5) * s, (j + 0.5) * s, (i + j) & 1];
}, s * 0.6);

/* ───────────────────────── 입히기 ───────────────────────── */

export interface FloorSpec {
  pattern: Pattern;
  /** 칸 명도 [더할 값, 무게] */ spread: readonly (readonly [number, number])[];
  /** 칸 종류별 기본 명도(기본 4) */ kind?: readonly number[];
  /** 줄눈 명도 */ grout: number;
  /** 줄눈이 만나는 곳의 명도 */ deep?: number;
  hi?: number; lo?: number;
  /** 모서리 빛이 끊기는 정도 0~1 */ worn?: number;
  /** 작은 흠(1000픽셀당) */ pits?: number;
  /** 금(100×100당) */ cracks?: number;
  /** 얼룩 문턱 0~1(낮을수록 많다) */ stain?: number;
  stainScale?: number;
  /** 얼룩을 칸 단위로 준다: 칸 가운데의 무늬값으로 칸 전체를 한 단 내리거나 올린다(경계가 줄눈과 같아 흐린 얼룩이 판을 가로지르지 않는다) */ stainCells?: boolean;
  /** 판 안쪽 두 단 얼룩(무늬 크기). 칸 가장자리 빛·그늘은 그대로 둔다 */ mottle?: number;
  /** 'shared'면 반복 블록의 테두리를 변형끼리 나눈다(섞어 깔 때) */ edges?: 'shared' | 'wrap';
  after?: (f: Floor) => void;
}

export function layFloor(spec: FloorSpec, kit: ArenaKit, W: number, H: number, seed: number, variant: number | null): Floor {
  const f = new Floor(W, H, kit, seed, variant, spec.edges === 'shared');
  spec.pattern(f);
  const total = spec.spread.reduce((s, z) => s + z[1], 0);
  const base = f.cells.map((c) => {
    let r = f.rand(c, 3) * total, d = 0;
    for (const [delta, w] of spec.spread) { if (r < w) { d = delta; break; } r -= w; }
    return (spec.kind?.[c.kind] ?? 4) + d;
  });
  const wn = f.noise(7, 41, 1), worn = spec.worn ?? 0.4, hi = spec.hi ?? 1, lo = spec.lo ?? 1;
  // 이웃 좌표 표: 밖이면 자기 자신(같은 칸으로 본다)
  const ids = f.ids, side = (n: number, d: number): Int32Array => Int32Array.from({ length: n }, (_, i) => (f.periodic ? (((i + d) % n) + n) % n : i + d < 0 || i + d >= n ? i : i + d));
  const xl = side(W, -1), xr = side(W, 1), xr2 = side(W, 2), yu = side(H, -1), yd = side(H, 1), yd2 = side(H, 2);
  const mot = spec.mottle ? f.noise(spec.mottle, 57, 2) : null, mot2 = spec.mottle ? f.noise(Math.max(3, spec.mottle / 3), 58, 1) : null;
  f.each((x, y, i) => {
    const me = ids[i], b = base[me], row = y * W, n = wn(x, y);
    const r = ids[row + xr[x]] !== me, d = ids[yd[y] * W + x] !== me;
    if (r || d) { f.tone[i] = spec.deep !== undefined && ((r && d) || n > 0.62) ? spec.deep : spec.grout; return; }
    const l = ids[row + xl[x]] !== me, u = ids[yu[y] * W + x] !== me, r2 = ids[row + xr2[x]] !== me, d2 = ids[yd2[y] * W + x] !== me;
    // 모서리 한 점은 줄눈 쪽으로 닳는다
    if (n < 0.75 && ((l && u) || (r2 && u) || (d2 && l) || (r2 && d2))) { f.tone[i] = clampTone(spec.grout + (n > 0.5 ? 1 : 0)); return; }
    let t = b;
    if (u || l) { if (n > worn * 0.55) t += hi; }
    else if (r2 || d2) { if (n > worn * 0.5) t -= lo; }
    else if (mot && mot2) { // 판 안쪽: 큰 그늘 얼룩 한 단, 작은 밝은 결 한 단
      const v = mot(x, y) + (mot2(x, y) - 0.5) * 0.3;
      if (v > 0.6) t -= 1; else if (v < 0.33 && mot2(x, y) > 0.55) t += 1;
    }
    f.tone[i] = clampTone(t);
  });
  if (spec.stain !== undefined) {
    const s = f.noise(spec.stainScale ?? 30, 71, 3), level = spec.stain;
    if (spec.stainCells) {
      // 칸마다 한 값: 칸 가운데 무늬값. 줄눈·모서리 빛은 그대로 두고 칸 안쪽만 옮긴다
      const d = f.cells.map((c) => { const v = s(Math.round((c.x0 + c.x1) / 2), Math.round((c.y0 + c.y1) / 2)); return v > level ? -1 : v < 0.22 ? 1 : 0; });
      f.each((x, y, i) => { const k = d[f.ids[i]]; if (k && f.tone[i] > (spec.grout ?? 0)) f.add(x, y, k); });
    } else f.each((x, y) => { const v = s(x, y); if (v > level) f.add(x, y, -1); else if (v < 0.22) f.add(x, y, 1); });
  }
  const pits = ((spec.pits ?? 0) * W * H) / 1000;
  for (let k = 0; k < pits; k++) {
    const x = f.rng.int(0, W - 1), y = f.rng.int(0, H - 1), long = f.rng.chance(0.35), light = f.rng.chance(0.5);
    if (f.mask(x, y, 4) < 0.6 || f.get(x, y) <= spec.grout) continue;
    f.add(x, y, -1);
    if (long) f.add(x + 1, y, -1);
    if (light) f.add(x, y + 1, 1);
  }
  if (spec.cracks) {
    const count = Math.max(f.periodic ? f.variant! % 3 : 0, Math.round((W * H * spec.cracks) / 10000));
    for (let k = 0; k < count; k++) crackLine(f, f.rng.int(8, W - 9), f.rng.int(8, H - 9), f.rng.int(8, 22), f.rng.range(0, 6.28), 1);
  }
  spec.after?.(f);
  return f;
}

/** 꺾이며 갈라지는 금. 아래쪽에 빛 한 줄. */
export function crackLine(f: Floor, x: number, y: number, len: number, a: number, fork: number, c?: number): void {
  let px = x, py = y, ang = a;
  for (let i = 0; i < len; i++) {
    if (i % 4 === 0) ang += f.rng.range(-0.9, 0.9);
    px += Math.cos(ang); py += Math.sin(ang);
    const qx = Math.round(px), qy = Math.round(py);
    if ((!f.periodic && (qx < 0 || qy < 0 || qx >= f.W || qy >= f.H)) || (f.sharedEdges && f.mask(qx, qy, 3) < 0.9)) return;
    if (c) f.color(qx, qy, c); else f.set(qx, qy, Math.max(0, f.get(qx, qy) - 3));
    if (f.get(qx, qy + 1) >= 3 && f.rng.chance(0.6)) f.add(qx, qy + 1, 1);
    if (fork > 0 && i > 3 && f.rng.chance(0.14)) crackLine(f, qx, qy, Math.round(len * 0.5), ang + (f.rng.chance(0.5) ? 0.9 : -0.9), fork - 1, c);
  }
}

/** 덮개(모래·눈·이끼): 무늬값이 문턱을 넘는 곳을 덩어리로 덮는다. 아래 변에 그늘, 위 변에 빛. colors = [그늘, 바탕, 빛] */
export function cover(f: Floor, field: (x: number, y: number) => number, level: number, colors: readonly [number, number, number], o: { grain?: number; shadow?: boolean; salt?: number; /** 반복 블록에서 덮는 비율(0~1). 변형마다 덮인 양이 고르게 된다 */ share?: number } = {}): void {
  const on = new Uint8Array(f.W * f.H);
  let own = level;
  if (o.share !== undefined && f.periodic) { const v: number[] = []; f.each((x, y) => v.push(field(x, y))); v.sort((p, q) => q - p); own = v[Math.min(v.length - 1, Math.floor(v.length * o.share))]; }
  // 테두리를 나누는 블록은 테두리에서 주어진 문턱을 써서 변형끼리 덮개가 이어진다
  // 테두리 띠는 모든 변형이 같아 64칸마다 되풀이되므로 덮개를 덜 둔다(격자 무늬가 드러나지 않게)
  f.each((x, y, i) => { const m = f.sharedEdges ? f.mask(x, y) : 1; on[i] = field(x, y) > level + 0.2 + (own - level - 0.2) * m ? 1 : 0; });
  const has = (x: number, y: number): boolean => { const i = f.at(x, y); return i >= 0 && on[i] === 1; };
  f.each((x, y, i) => {
    if (!on[i]) { if ((o.shadow ?? true) && (has(x, y - 1) || has(x - 1, y - 1))) f.add(x, y, -1); return; }
    let c = colors[1];
    if (!has(x, y + 1) || !has(x + 1, y)) c = colors[0];
    else if (!has(x, y - 1) || !has(x - 1, y)) c = colors[2];
    else if (hash2(x, y, (o.salt ?? 0) + 5) < (o.grain ?? 0.06)) c = hash2(x, y, 9) < 0.5 ? colors[2] : colors[0];
    f.ext[i] = c;
  });
}

/** 큰 칸만 순회 */
export function eachCell(f: Floor, minW: number, minH: number, fn: (c: Cell, w: number, h: number) => void): void {
  for (const c of f.cells) {
    const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1;
    if (w >= minW && h >= minH && !(f.periodic && (w >= f.W || h >= f.H))) fn(c, w, h);
  }
}
