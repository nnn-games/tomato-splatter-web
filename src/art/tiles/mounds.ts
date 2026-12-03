// 바닥에 얹히는 덩어리 둘: 모래 더미와 이끼 덩어리. 큰 바닥(Floor)과 바닥 장식(PixelBuf)이 같은 규칙으로 그린다.
// 둘 다 불투명이다. 가장자리는 1px 단으로 끊기고, 덩어리 밑 바닥에 그림자 한 단을 남긴다(반투명 얼룩으로 번지지 않는다).

import { fbm, hash2, M, mix, RAMPS, T } from '../core';
import type { Floor } from './floor';
import type { ArenaKit } from './kit';

/** 칠하기. put은 덩어리 색, under는 덩어리가 바닥에 드리운 그림자 자리 */
export interface Pen { put(x: number, y: number, c: number): void; under(x: number, y: number): void }

/* ───────────── 모래 더미 ───────────── */

/** 더미 색: 아래 테(짙음) · 그늘 비탈 맨 아래 · 그늘 비탈 · 물결 골 · 바탕 · 빛 비탈 · 능선(가장 밝음). 모래는 판석보다 한 단 희고 밝다 */
export interface DuneTones { rim: number; low: number; shade: number; ripple: number; body: number; lit: number; crest: number }
export const duneTones = (k: ArenaKit): DuneTones => {
  const pale = RAMPS.sand[4];
  return { rim: k.tone[2], low: k.tone[6], shade: k.tone[7], ripple: k.tone[8], body: mix(k.tone[8], pale, 0.32), lit: mix(k.tone[8], pale, 0.66), crest: mix(pale, M('cream'), 0.5) };
};

/** 심해 모래톱 색: 산호 모래(전장 둘째 강조색)를 비늘 판보다 두세 단 밝게. 능선은 크림, 아래 테는 짙은 물빛 */
export const coralSandTones = (k: ArenaKit): DuneTones => {
  const pale = k.acc[1][T.BASE];
  return { rim: k.tone[1], low: mix(k.tone[5], pale, 0.3), shade: mix(k.tone[6], pale, 0.45), ripple: mix(k.tone[7], pale, 0.55), body: mix(k.tone[8], pale, 0.66), lit: mix(k.tone[8], pale, 0.86), crest: mix(pale, M('cream'), 0.55) };
};

/**
 * 모래 더미 하나(가운데 cx,cy, 반지름 rx·ry). 둔덕 두세 개가 가로로 이어진 바람 더미다.
 * 가운데를 가로지르는 1px 능선(가장 밝음)이 있고, 능선 위 바람 맞는 비탈은 빛·바탕에 능선을 따라 휘는 물결(4px마다 끊긴 한 단 어두운 줄),
 * 능선 아래 가파른 비탈은 그늘, 맨 아래 1px은 짙은 테, 그 밑 바닥은 그림자. 왼쪽 위 가장자리 1px은 빛.
 */
export function dune(cx: number, cy: number, rx: number, ry: number, seed: number, t: DuneTones, pen: Pen): void {
  const n = 2 + Math.floor(hash2(seed, 1, 9) * 2), lobes: [number, number, number, number][] = [[cx, cy, rx * 0.72, ry]];
  for (let i = 1; i < n; i++) { const s = i % 2 ? 1 : -1, k = hash2(seed, i, 4); lobes.push([cx + s * rx * (0.42 + k * 0.12), cy + ry * (0.12 + k * 0.25), rx * (0.5 - k * 0.12), ry * (0.75 - k * 0.15)]); }
  const raw = (x: number, y: number): boolean => {
    const w = (fbm(x / 7, y / 5, seed, 2) - 0.5) * 0.7;
    return lobes.some(([lx, ly, lrx, lry]) => ((x + 0.5 - lx) / lrx) ** 2 + ((y + 0.5 - ly) / lry) ** 2 + w < 1);
  };
  // 1px 가닥은 지운다(1배에서 점 노이즈가 된다)
  const inside = (x: number, y: number): boolean => raw(x, y) && (raw(x, y - 1) || raw(x, y + 1)) && (raw(x - 1, y) || raw(x + 1, y));
  // 능선: 가운데가 아래로 처지고 양끝이 올라가는 활 모양
  const crest = (x: number): number => { const u = (x + 0.5 - cx) / rx; return Math.round(cy + ry * 0.28 - u * u * ry * 0.55 + Math.sin(x * 0.13 + seed) * ry * 0.08); };
  const x0 = Math.floor(cx - rx * 1.3), x1 = Math.ceil(cx + rx * 1.3), y0 = Math.floor(cy - ry * 1.4), y1 = Math.ceil(cy + ry * 1.6);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!inside(x, y)) { if (inside(x, y - 1) || (inside(x - 1, y - 1) && inside(x - 1, y))) pen.under(x, y); continue; }
    const cr = crest(x), low = !inside(x, y + 1);
    let c: number;
    if (low) c = t.rim;
    else if (y === cr) c = t.crest;
    else if (y > cr) c = !inside(x, y + 2) && y > cr + 1 ? t.low : t.shade; // 그늘 비탈: 아래로 한 단 더 짙다
    else if (!inside(x, y - 1) || !inside(x - 1, y)) c = t.lit;
    else if (cr - y <= 2) c = t.lit;
    else {
      c = t.body;
      // 물결: 능선과 나란히 4px마다
      const p = cr - y;
      if (p % 4 === 0 && hash2(x >> 2, p >> 2, seed) < 0.75) c = t.ripple;
      else if (p % 4 === 1 && hash2(x >> 2, p >> 2, seed) < 0.75 && hash2(x, p, seed + 3) < 0.5) c = t.lit;
    }
    pen.put(x, y, c);
  }
}

/* ───────────── 이끼 덩어리 ───────────── */

/** 둥근 이끼 방석 하나 */
export interface Lobe { x: number; y: number; r: number }
/** 이끼 색: 아래 테 · 그늘 · 바탕 · 빛 · 잎끝 */
export interface MossTones { deep: number; dark: number; base: number; lite: number; tip: number }

/** 전장 이끼: 잎 램프를 바닥 돌 쪽으로 한 단 눅인다(넓은 면이 적·덩굴 적보다 먼저 보이지 않게) */
export function forestMossTones(k: ArenaKit): MossTones {
  const g = RAMPS.leaf;
  return { deep: mix(g[T.DEEP], k.tone[1], 0.25), dark: mix(g[T.SHADE], k.tone[2], 0.3), base: mix(g[T.BASE], k.tone[4], 0.35), lite: mix(g[T.LIGHT], k.tone[6], 0.3), tip: mix(g[T.SHINE], k.tone[8], 0.2) };
}

/**
 * 이끼 덩어리: 둥근 방석(lobe) 여럿을 위에서 아래로 겹쳐 그린다. 방석마다 왼쪽 위는 빛, 가운데는 바탕, 오른쪽 아래는 그늘(세 단)이라
 * 아래 방석의 빛 테두리가 위 방석의 그늘에 겹쳐 덩어리가 부푼다. 덩어리 아래 1px은 짙은 테, 그 밑 바닥은 그림자.
 * 위 가장자리에는 2px 잎끝(가장 밝은 면)이 3~5px마다 솟는다. idx는 좌표를 칸 번호로(밖이면 -1), size는 칸 수.
 * 칠한 픽셀 수를 돌려준다.
 */
export function mossMass(lobes: readonly Lobe[], t: MossTones, seed: number, pen: Pen, idx: (x: number, y: number) => number, size: number): number {
  // 높이: 방석마다 둥근 돔, 겹치면 높은 쪽. 명암은 높이의 기울기로 정한다(빛은 왼쪽 위) — 방석이 만나는 골은 저절로 그늘·빛으로 갈린다
  const hgt = new Float32Array(size);
  const box = (l: Lobe, fn: (x: number, y: number) => void): void => { for (let y = Math.floor(l.y - l.r - 2); y <= Math.ceil(l.y + l.r + 2); y++) for (let x = Math.floor(l.x - l.r - 2); x <= Math.ceil(l.x + l.r + 2); x++) fn(x, y); };
  for (const l of lobes) box(l, (x, y) => { const d = Math.hypot(x + 0.5 - l.x, (y + 0.5 - l.y) * 1.2) / l.r; if (d < 1) { const i = idx(x, y); if (i >= 0) hgt[i] = Math.max(hgt[i], (1 - d * d) * l.r * 0.5 + 0.01); } });
  const h = (x: number, y: number): number => { const i = idx(x, y); return i < 0 ? 0 : hgt[i]; };
  const on = (x: number, y: number): boolean => h(x, y) > 0;
  // 1px 가닥은 지운다
  for (let pass = 0; pass < 2; pass++) for (const l of lobes) box(l, (x, y) => { const i = idx(x, y); if (i >= 0 && hgt[i] > 0 && ((!on(x, y - 1) && !on(x, y + 1)) || (!on(x - 1, y) && !on(x + 1, y)))) hgt[i] = 0; });
  const done = new Uint8Array(size);
  let painted = 0;
  for (const l of lobes) box(l, (x, y) => {
    const i = idx(x, y);
    if (i < 0 || done[i]) return;
    if (!hgt[i]) { if (on(x, y - 1)) { done[i] = 1; pen.under(x, y); } return; }
    done[i] = 1; painted++;
    let c: number;
    if (!on(x, y + 1)) c = t.deep;
    else if (!on(x, y - 1) || !on(x - 1, y)) c = t.lite;
    else {
      const slope = (h(x + 1, y) - h(x - 1, y)) * 0.45 + (h(x, y + 1) - h(x, y - 1)) * 0.9;
      c = slope > 0.32 ? t.lite : slope < -0.42 ? t.dark : t.base;
    }
    if (c === t.lite && on(x, y - 1) && hash2(x, y, seed + 5) < 0.06) c = t.tip;
    pen.put(x, y, c);
  });
  const at = (x: number, y: number): number => (on(x, y) ? 1 : -1);
  // 잎끝: 위 가장자리에서 솟는 2px 덩어리
  for (const l of lobes) box(l, (x, y) => {
    if (at(x, y) < 0 || at(x, y - 1) >= 0 || at(x + 1, y) < 0 || at(x + 1, y - 1) >= 0) return;
    const h = hash2(x, y, seed + 71);
    if (h > 0.22 || idx(x, y - 1) < 0 || idx(x + 1, y - 1) < 0) return;
    pen.put(x, y - 1, t.tip); pen.put(x + 1, y - 1, t.lite);
    if (h < 0.07 && idx(x, y - 2) >= 0) pen.put(x, y - 2, t.tip);
  });
  return painted;
}

/**
 * 바닥 줄눈을 따라 자라는 이끼 방석 목록. 줄눈 한 점에서 한두 가지로 줄눈을 타고 뻗으며 3px마다 방석을 놓는다.
 * share는 덮을 비율(방석 넓이로 센다), len은 가지 길이(px), region은 이끼가 모이는 무늬 크기.
 */
export function groutLobes(f: Floor, share: number, o: { grout: number; r: readonly [number, number]; len: readonly [number, number]; branches?: number; region?: number; /** 무늬값이 이보다 높은 곳에서만 자란다(높을수록 몇 군데에 모인다) */ gate?: number; salt?: number; keep?: (x: number, y: number) => boolean }): Lobe[] {
  const lobes: Lobe[] = [], cover = new Uint8Array(f.W * f.H), goal = share * f.W * f.H, reg = f.noise(o.region ?? 70, o.salt ?? 61, 2);
  let covered = 0;
  const isG = (x: number, y: number): boolean => { const i = f.at(x, y); return i >= 0 && f.tone[i] <= o.grout && !f.ext[i]; };
  const ok = (x: number, y: number): boolean => f.mask(x, y, 8) >= 1 && (!o.keep || o.keep(x, y));
  const stamp = (l: Lobe): void => {
    lobes.push(l);
    for (let y = Math.floor(l.y - l.r); y <= l.y + l.r; y++) for (let x = Math.floor(l.x - l.r); x <= l.x + l.r; x++) {
      if (Math.hypot(x + 0.5 - l.x, (y + 0.5 - l.y) * 1.2) >= l.r) continue;
      const i = f.at(x, y);
      if (i >= 0 && !cover[i]) { cover[i] = 1; covered++; }
    }
  };
  const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
  for (let tries = 0; tries < 6000 && covered < goal; tries++) {
    const x0 = f.rng.int(6, f.W - 7), y0 = f.rng.int(6, f.H - 7);
    if (reg(x0, y0) < (o.gate ?? 0.5) || !ok(x0, y0)) continue;
    let gx = -1, gy = -1;
    for (let d = 0; d <= 6 && gx < 0; d++) for (let j = -d; j <= d && gx < 0; j++) for (let i = -d; i <= d; i++) if (Math.max(Math.abs(i), Math.abs(j)) === d && isG(x0 + i, y0 + j)) { gx = x0 + i; gy = y0 + j; break; }
    if (gx < 0) continue;
    const nb = 1 + (f.rng.chance(0.55) ? 1 : 0) + (o.branches && f.rng.chance(0.3) ? 1 : 0);
    for (let b = 0; b < nb; b++) {
      let x = gx, y = gy, dir = f.rng.int(0, 7);
      const len = f.rng.int(o.len[0], o.len[1]);
      for (let s = 0; s <= len; s++) {
        if (s % 3 === 0 && ok(x, y)) {
          stamp({ x: x + 0.5 + f.rng.range(-0.8, 0.8), y: y + f.rng.range(-0.6, 0.6), r: f.rng.range(o.r[0], o.r[1]) });
          // 줄눈 양옆 판 위로 번진 방석(덩어리가 줄 하나로 가늘어지지 않게)
          if (f.rng.chance(0.6)) { const [dx, dy] = DIRS[(dir + (f.rng.chance(0.5) ? 2 : 6)) % 8], d = f.rng.range(2, 3.5); if (ok(x + dx * d, y + dy * d)) stamp({ x: x + 0.5 + dx * d, y: y + dy * d, r: f.rng.range(o.r[0], o.r[1]) * 0.85 }); }
        }
        let best = -1, bs = -9;
        for (let k = 0; k < 8; k++) {
          const [dx, dy] = DIRS[k];
          if (!isG(x + dx, y + dy)) continue;
          const turn = Math.min((k - dir + 8) % 8, (dir - k + 8) % 8), sc = (turn === 0 ? 3 : turn === 1 ? 2 : turn === 2 ? 0.5 : -2) + f.rng.next();
          if (sc > bs) { bs = sc; best = k; }
        }
        if (best < 0 || bs < -1) break;
        dir = best; x += DIRS[best][0]; y += DIRS[best][1];
      }
    }
  }
  return lobes;
}

/** 큰 바닥에 그리는 펜: 덩어리 색은 덮고, 그림자는 바닥 명도를 한 단 내린다 */
export const floorPen = (f: Floor, shadow: (x: number, y: number) => void = (x, y) => f.add(x, y, -1)): Pen => ({ put: (x, y, c) => f.color(x, y, c), under: shadow });
