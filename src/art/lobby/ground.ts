// 로비 바닥: 광장 판석(이끼)·훈련장 흙·풀밭 반복 블록과, 전체를 미리 그린 한 장(lobbyFloor). 광장 문양·시작 원판·대기 구역 테두리.

import type { PixelBuf } from '@/core/contracts';
import { LOBBY } from '@/data/lobby';
import { alpha, blit, createBuf, dot, fbm, getPx, hash2, M, mix, noteRamp, paint, poly, RAMPS, rampFrom, setPx, shape, T, type Pt, type Ramp } from '../core';
import { inlay, tone } from '../props/parts';
import { crackLine, eachCell, layFloor, octagons, slabs, voronoi, type Floor, type FloorSpec } from '../tiles/floor';
import type { GroundSheet } from '../tiles/ground';
import { kitOf, type ArenaKit } from '../tiles/kit';
import { floorPen, groutLobes, mossMass, type Lobe, type MossTones } from '../tiles/mounds';

const hex = (c: readonly string[]): number[] => c.map((s) => (parseInt(s.slice(1), 16) * 256 + 255) >>> 0);
function lobbyKit(floor: readonly string[], deepHex: string): ArenaKit {
  const f = hex(floor), v = hex([deepHex])[0], base = kitOf('crypt');
  return { ...base, id: 'LOBBY', set: 'lobby', order: 3, tone: [mix(f[0], v, 0.5), f[0], f[1], mix(f[1], f[2], 0.55), f[2], mix(f[2], f[3], 0.45), f[3], mix(f[3], f[4], 0.5), f[4]], floor: [mix(f[0], v, 0.6), ...f], wall: [v, f[0], f[1], f[2], f[3], f[4]], acc: [rampFrom('#d9a441'), rampFrom('#b5473c'), rampFrom('#4f7fb8')], void: v };
}
/** 광장 돌: 따뜻한 회색에 보랏빛 그늘 */
export const PLAZA = lobbyKit(['#453d4b', '#5d5360', '#776c74', '#918589', '#b0a5a1'], '#211a2b');
/** 단상 윗면 돌: 광장보다 한 단 밝고 따뜻하다(걸을 수 있는 면) */
export const DAIS = lobbyKit(['#5d5360', '#776c74', '#918589', '#ab9f9c', '#cbbfb4'], '#2a2232');
const DIRT = lobbyKit(['#4a3330', '#62453a', '#7b5944', '#946f52', '#b38d68'], '#2a1b1d');
export const GRASS = lobbyKit(['#26402f', '#325237', '#41693f', '#578347', '#7aa153'], '#16241f');
export const LOBBY_STONE: Ramp = PLAZA.wall;
export const MOSS: Ramp = [M('pine'), M('leaf1'), mix(M('olive1'), M('leaf1'), 0.35), mix(M('olive2'), M('leaf2'), 0.35), M('olive3'), M('leaf4')];

/**
 * 방석 이끼: 석판 줄눈에서 자라 줄눈을 따라 끊기는 작은 덩어리(tiles/mounds의 전장 이끼와 같은 규칙).
 * 덩어리 하나는 석판 두 칸보다 작고, 가장자리는 3~5px 둥근 방석이 돌기로 튀어나온다. 방석마다 빛·바탕·그늘 세 단,
 * 아래 1px 짙은 테와 돌 위 그림자 한 단, 위 가장자리 2px 잎끝. 깔개처럼 매끈한 큰 덩어리는 만들지 않는다. share는 덮는 비율.
 */
const LOBBY_MOSS: MossTones = { deep: MOSS[1], dark: MOSS[2], base: MOSS[3], lite: MOSS[4], tip: MOSS[5] };
const mossOver = (f: Floor, share: number): void => {
  const lobes = groutLobes(f, share, { grout: 1, r: [3, 4.8], len: [5, 12], branches: 1, region: 120, salt: 33 });
  mossMass(lobes, LOBBY_MOSS, f.seed + 41, floorPen(f), (x, y) => f.at(x, y), f.W * f.H);
};
const PLAZA_SPEC: FloorSpec = {
  pattern: slabs(8, [[4, 3, 5], [3, 3, 4], [5, 3, 2], [3, 2, 3], [4, 4, 2], [2, 2, 2], [2, 3, 2], [6, 4, 1]]),
  spread: [[0, 6], [1, 3], [-1, 3]], grout: 1, deep: 0, worn: 0.55, pits: 7, cracks: 1.6, stain: 0.6,
  after: (f) => { mossOver(f, 0.04); eachCell(f, 30, 22, (c, w, h) => { if (f.rand(c, 4) < 0.07) for (let k = -4; k <= 4; k++) { const a = 4 - Math.abs(k); f.add(c.x0 + (w >> 1) + k, c.y0 + (h >> 1) - a, -1); f.add(c.x0 + (w >> 1) + k, c.y0 + (h >> 1) + a, -1); } }); },
};
const DIRT_SPEC: FloorSpec = {
  pattern: voronoi(22, 0.9), edges: 'shared', spread: [[0, 8], [-1, 1]], grout: 4, hi: 0, lo: 0, worn: 1, pits: 26, stain: 0.55, stainScale: 20,
  after: (f) => {
    const n = f.noise(18, 8, 2);
    f.each((x, y, i) => { if (f.tone[i] < 3) f.tone[i] = 3; const v = n(x, y); if (v > 0.64) f.ext[i] = mix(f.kit.tone[4], f.kit.tone[6], 0.6); });
    for (let k = 0; k < (f.W * f.H) / 420; k++) { const x = f.rng.int(3, f.W - 4), y = f.rng.int(3, f.H - 4); if (f.mask(x, y, 3) < 0.9) continue; const s = f.rng.int(0, 5); if (s < 2) { f.color(x, y, f.kit.tone[7]); f.color(x + 1, y, f.kit.tone[6]); f.color(x, y + 1, f.kit.tone[2]); f.color(x + 1, y + 1, f.kit.tone[2]); } else if (s < 5) { f.color(x, y, RAMPS.sand[3]); f.color(x + 1, y - 1, RAMPS.sand[4]); f.color(x + 2, y - 1, RAMPS.sand[4]); f.color(x + 3, y - 2, RAMPS.sand[2]); } }
    for (let k = 0; k < (f.W * f.H) / 2600; k++) crackLine(f, f.rng.int(6, f.W - 7), f.rng.int(6, f.H - 7), 9, f.rng.range(0, 6.28), 1, f.kit.tone[2]);
  },
};
const GRASS_SPEC: FloorSpec = {
  pattern: voronoi(16, 0.9), edges: 'shared', spread: [[0, 1]], grout: 4, hi: 0, lo: 0, worn: 1,
  after: (f) => {
    const n = f.noise(20, 5, 3);
    f.each((x, y, i) => { const v = n(x, y); f.tone[i] = v < 0.4 ? 3 : v > 0.62 ? 5 : 4; });
    // 잔 풀잎은 드물게(얼룩이 되지 않게), 대신 3~4px 풀포기 덤불 두세 개
    for (let k = 0; k < (f.W * f.H) / 240; k++) { const x = f.rng.int(2, f.W - 4), y = f.rng.int(4, f.H - 2); if (f.mask(x, y, 3) < 0.9) continue; const t = f.get(x, y); f.color(x, y, f.kit.tone[Math.max(1, t - 2)]); f.color(x, y - 1, f.kit.tone[Math.min(8, t + 1)]); f.color(x + 1, y - 2, f.kit.tone[Math.min(8, t + 2)]); }
    const CLUMPS = [['.L...L.', '.BL.LB.', 'LBBLBBS', 'SBBBBSD', '.DDDDD.'], ['..L.L..', '.LBLBS.', 'LBBBBBS', '.DSSSD.'], ['.L..L', 'LBLBS', 'SBBBD', '.DDD.']];
    const nC = 2 + ((f.variant ?? 0) % 2);
    for (let k = 0, tries = 0; k < nC && tries < 40; tries++) {
      const art = CLUMPS[f.rng.int(0, CLUMPS.length - 1)], x = f.rng.int(10, f.W - 18), y = f.rng.int(12, f.H - 10);
      if (f.mask(x, y, 6) < 0.95 || f.mask(x + 8, y - 6, 6) < 0.95) continue;
      const g = f.kit.tone, key: Record<string, number> = { L: g[8], B: g[6], S: g[4], D: g[2] };
      art.forEach((row, j) => [...row].forEach((ch, i) => { const c = key[ch]; if (c) f.color(x + i, y - art.length + 1 + j, c); }));
      for (let i = 0; i < art[0].length; i++) f.add(x + i, y + 1, -1);
      k++;
    }
    // 꽃무리: 두세 송이가 모여 핀다(외톨이 점은 없다)
    for (let k = 0, tries = 0; k < 2 && tries < 30; tries++) {
      const x = f.rng.int(8, f.W - 10), y = f.rng.int(8, f.H - 8);
      if (f.mask(x, y, 6) < 0.95) continue;
      const c = [RAMPS.clothWhite, RAMPS.clothYellow, RAMPS.clothPink, RAMPS.clothPurple][f.rng.int(0, 3)];
      for (const [dx, dy] of [[0, 0], [3, 2], [-2, 3]].slice(0, 2 + (k % 2))) { const px = x + dx, py = y + dy; f.color(px - 1, py, c[T.LIGHT]); f.color(px, py - 1, c[T.SHINE]); f.color(px + 1, py, c[T.BASE]); f.color(px, py + 1, c[T.SHADE]); f.color(px, py, M('gold4')); f.color(px + 1, py + 1, f.kit.tone[2]); }
      k++;
    }
  },
};
export const plazaBlock = (k: number): PixelBuf => layFloor(PLAZA_SPEC, PLAZA, 64, 64, 2, k).toBuf();
export const plazaSheet = (w: number, h: number, seed: number): PixelBuf => layFloor(PLAZA_SPEC, PLAZA, w, h, seed, null).toBuf();
/** 큰 팔각 판과 작은 마름모: 서 있는 벽돌과 달리 바닥으로 읽힌다 */
const octagonsDais = octagons(24, 7);
const DAIS_SPEC: FloorSpec = {
  ...PLAZA_SPEC, pattern: octagonsDais, hi: 2, kind: [5, 3], worn: 0.2, cracks: 1, pits: 3, stain: undefined,
  after: (f) => {
    // 같은 팔각이 고르게 반복되지 않게: 몇 칸마다 한 단 밝거나 어두운 돌(램프 안에서만), 모서리가 깨진 판
    eachCell(f, 14, 14, (c, w, h) => {
      if (c.kind !== 0) return;
      const r = f.rand(c, 21);
      const id = f.ids[f.at((c.x0 + c.x1) >> 1, (c.y0 + c.y1) >> 1)];
      if (r < 0.22) { for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (f.id(x, y) === id && f.tone[f.at(x, y)] >= 2) f.add(x, y, r < 0.11 ? 1 : -1); }
      else if (r < 0.34) { // 깨진 모서리: 오른쪽 아래 귀가 떨어져 줄눈 빛으로 꺼지고 부스러기
        const cx = c.x1 - 2, cy = c.y1 - 2, s = 5 + Math.floor(f.rand(c, 22) * 4);
        for (let y = cy - s; y <= cy + 2; y++) for (let x = cx - s; x <= cx + 2; x++) if (f.id(x, y) === id && (x - (cx - s)) + (y - (cy - s)) > s) f.set(x, y, (x - (cx - s)) + (y - (cy - s)) === s + 1 ? 7 : 1);
        f.color(cx - 1, cy + 3, f.kit.tone[6]); f.color(cx, cy + 3, f.kit.tone[2]);
      }
      void w; void h;
    });
    mossOver(f, 0.025);
    // 판 단위 명도 구성(칸이 반쯤 밝아지는 얼룩을 만들지 않는다): 세 포탈 앞 3×3 판은 한 단 밝게 닳았고,
    // 바깥 테두리(위아래 한 줄, 양 끝 두 줄)는 한 단 어둡다. 줄눈은 그대로라 닳은 판도 바닥으로 읽힌다
    const S = 24, cols = Math.round(f.W / S), rows = Math.round(f.H / S), mid = (rows - 1) / 2;
    const pads = [0.208, 0.5, 0.792].map((u) => Math.floor((f.W * u) / S));
    const shift = f.cells.map((c) => {
      const gi = Math.floor((c.x0 + c.x1 + 1) / 2 / S), gj = Math.floor((c.y0 + c.y1 + 1) / 2 / S);
      if (gj <= 0 || gj >= rows - 1 || gi <= 1 || gi >= cols - 2) return -1;
      return pads.some((p) => Math.abs(gi - p) <= 1) && Math.abs(gj - mid) <= 1.5 ? 1 : 0;
    });
    f.each((x, y, i) => { const s = shift[f.ids[i]]; if (s && !f.ext[i] && f.tone[i] > 1) f.tone[i] = Math.max(2, Math.min(8, f.tone[i] + s)); });
  },
};
/** 단상 윗면(반복 없음) */
export const daisSheet = (w: number, h: number, seed: number): PixelBuf => layFloor(DAIS_SPEC, DAIS, w, h, seed, null).toBuf();
export const trainingBlock = (k: number): PixelBuf => layFloor(DIRT_SPEC, DIRT, 64, 64, 4, k).toBuf();
export const grassBlock = (k: number): PixelBuf => layFloor(GRASS_SPEC, GRASS, 64, 64, 6, k).toBuf();

const TAU = Math.PI * 2;
/** 광장 가운데 원형 문양(동상 둘레, 지름 272). 동상 받침이 가운데를 덮는다. */
export function plazaEmblem(): PixelBuf {
  const S = 288, c = S / 2, b = createBuf(S, S), f = PLAZA.tone, au = RAMPS.bronze, red = RAMPS.clothRed, bl = RAMPS.clothBlue;
  noteRamp(b, PLAZA.floor);
  paint(b, shape.ellipse(c, c, 142, 142), (x, y) => {
    const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), lit = -(Math.cos(a) * 0.63 + Math.sin(a) * 0.77);
    const ringOf = (r0: number, r1: number, n: number, base: number, off = 0): number | null => {
      if (d < r0 || d >= r1) return null;
      const s = ((a + TAU) / TAU) * n + off, sf = (s - Math.floor(s)) * d * (TAU / n), h = hash2(Math.floor(s) % n, r0, 5);
      if (sf < 1 || d < r0 + 1) return f[0];
      let t = base + (h < 0.25 ? -1 : h > 0.8 ? 1 : 0);
      if (d > r1 - 1.6) t += lit > 0 ? 1 : -1; else if (d < r0 + 2) t += lit > 0 ? -1 : 1; else if (sf < 2) t += 1;
      if (hash2(x, y, 9) < 0.02) t -= 1;
      return f[Math.max(0, Math.min(8, t))];
    };
    if (d > 141) return f[0];
    const r = ringOf(122, 141, 56, 4) ?? ringOf(96, 118, 32, 5, 0.5) ?? ringOf(56, 92, 20, 4);
    if (r !== null) {
      // 가운데 고리의 잎 무늬
      if (d > 58 && d < 90) { const s = (((a + TAU) / TAU) * 10) % 1, u = (s - 0.5) * d * (TAU / 10), v = (d - 74) / 13, k = Math.abs(u) / (6 * Math.max(0.01, 1 - v * v)); if (Math.abs(v) < 1 && k < 1) { const col = Math.floor(((a + TAU) / TAU) * 10) % 2 ? red : bl; return k > 0.82 ? f[0] : Math.abs(u) < 0.8 ? col[1] : u < 0 === Math.sin(a) > 0 ? mix(col[3], f[4], 0.35) : mix(col[2], f[4], 0.3); } }
      return r;
    }
    if (d >= 118) return d > 120.6 || d < 119 ? f[0] : tone(au, lit > 0 ? 4 : 2);
    if (d >= 92) return d > 95 || d < 93 ? f[0] : tone(au, lit > 0 ? 4 : 2);
    return f[3 - (hash2(x >> 2, y >> 2, 4) < 0.3 ? 1 : 0)];
  });
  // 문양 틈의 이끼 방석(광장 이끼와 같은 규칙): 고리 사이 줄눈에서 자란 작은 덩어리. 무늬가 모인 자리에만 둔다
  const lobes: Lobe[] = [], joint = f[0];
  for (let y = 4; y < S - 4; y += 3) for (let x = 4; x < S - 4; x += 3) {
    const jx = x + Math.floor(hash2(x, y, 81) * 3), jy = y + Math.floor(hash2(y, x, 81) * 3);
    if (Math.hypot(jx - c, jy - c) > 138 || fbm(jx / 22, jy / 22, 8, 3) < 0.68 || getPx(b, jx, jy) !== joint || hash2(jx, jy, 82) > 0.5) continue;
    lobes.push({ x: jx + 0.5, y: jy, r: 3 + hash2(jx, jy, 83) * 1.6 });
  }
  mossMass(lobes, LOBBY_MOSS, 43, { put: (x, y, col) => dot(b, x, y, col, 'atop'), under: (x, y) => dot(b, x, y, f[1], 'atop') }, (x, y) => (x < 1 || y < 1 || x >= S - 1 || y >= S - 1 ? -1 : y * S + x), S * S);
  return b;
}
/** 시작 원판(지름 108): 나침 문양 */
export function startDisc(): PixelBuf {
  const S = 116, c = S / 2, b = createBuf(S, S), f = PLAZA.tone, au = RAMPS.bronze;
  noteRamp(b, PLAZA.floor);
  paint(b, shape.ellipse(c, c, 54, 54), (x, y) => { const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), lit = -(Math.cos(a) * 0.63 + Math.sin(a) * 0.77), s = ((a + TAU) / TAU) * 24, sf = (s - Math.floor(s)) * d * (TAU / 24); if (d > 53) return f[0]; if (d > 42) return sf < 1 ? f[0] : f[d > 51.6 ? (lit > 0 ? 7 : 3) : d < 44 ? (lit > 0 ? 3 : 7) : 5 + (hash2(Math.floor(s), 2, 2) < 0.3 ? -1 : 0)]; if (d > 41) return f[0]; if (d > 38.6) return tone(au, lit > 0 ? 4 : 2); if (d > 37.6) return f[0]; return f[hash2(x, y, 3) < 0.04 ? 2 : 3]; });
  for (const [n, r, w, rot, ramp] of [[4, 26, 6, Math.PI / 4, PLAZA.wall], [4, 35, 8, 0, RAMPS.clothRed]] as const) for (let i = 0; i < n; i++) { const a = rot + (i * TAU) / n - Math.PI / 2, p: Pt = [c + Math.cos(a) * r, c + Math.sin(a) * r], q1: Pt = [c + Math.cos(a - 0.785) * w, c + Math.sin(a - 0.785) * w], q2: Pt = [c + Math.cos(a + 0.785) * w, c + Math.sin(a + 0.785) * w]; poly(b, [p, q1, [c, c]], tone(ramp, 4)); poly(b, [p, q2, [c, c]], tone(ramp, 2)); }
  inlay(b, shape.ellipse(c, c, 6, 6), au, 4, f[0]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; inlay(b, shape.ellipse(c + Math.cos(a) * 31, c + Math.sin(a) * 31, 1.8, 1.8), au, 3); }
  return b;
}
/** 대기 구역 금색 테두리(11×9 스터드 = 88×72). active면 더 밝고 안쪽이 빛난다. */
export function queueFrame(t: number, active: boolean): PixelBuf {
  const b = createBuf(104, 88), au = RAMPS.gold, X = 8, Y = 8, W = 88, H = 72;
  if (active) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, W - 1 - x, H - 1 - y); blendIn(b, X + x, Y + y, alpha(M('gold4'), e < 4 ? 0.34 : e < 9 ? 0.2 : e < 15 ? 0.1 : 0.05)); } else paint(b, shape.rect(X, Y, W, H), alpha(M('gold4'), 0.06));
  const run = (x: number, y: number, k: number): void => {
    const phase = (((k / 40 - t) % 1) + 1) % 1, hot = phase < 0.16;
    setPx(b, x, y, hot ? au[5] : active ? au[4] : au[3]);
  };
  // 두 줄 테두리와 흐르는 빛
  for (let i = 0; i < W; i++) for (const [dy, s] of [[0, 1], [H - 1, -1]] as const) { if (i > 13 && i < W - 14) { run(X + i, Y + dy, s * i); setPx(b, X + i, Y + dy + 1, au[2]); if ((i & 7) < 5) setPx(b, X + i, Y + dy - s * 3 + s * 6, alpha(au[3], 0.55)); } }
  for (let j = 0; j < H; j++) for (const [dx, s] of [[0, -1], [W - 1, 1]] as const) { if (j > 13 && j < H - 14) { run(X + dx, Y + j, s * j); setPx(b, X + dx + 1, Y + j, au[2]); if ((j & 7) < 5) setPx(b, X + dx - s * 3, Y + j, alpha(au[3], 0.55)); } }
  // 모서리 장식: 꺾쇠와 씨앗
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const cx = sx < 0 ? X : X + W - 1, cy = sy < 0 ? Y : Y + H - 1;
    for (let k = 0; k < 14; k++) for (let w = 0; w < 3; w++) { setPx(b, cx - sx * k, cy - sy * w, au[w === 0 ? 4 : w === 1 ? 3 : 1]); setPx(b, cx - sx * w, cy - sy * k, au[w === 0 ? 4 : w === 1 ? 3 : 1]); }
    inlay(b, shape.poly([[cx - sx * 1 + 0.5, cy - sy * 6 + 0.5], [cx + sx * 4 + 0.5, cy + 0.5], [cx - sx * 1 + 0.5, cy + sy * 5 + 0.5], [cx - sx * 6 + 0.5, cy + 0.5]]), au, 4); dot(b, cx - 1, cy - 1, M('cream'));
  }
  return b;
}
function blendIn(b: PixelBuf, x: number, y: number, c: number): void { dot(b, x, y, c); }

/** 광장 가장자리 턱돌(아래·옆). 떨어지는 쪽에 앞면이 보인다 */
function curb(b: PixelBuf, x: number, y: number, w: number, h: number): void {
  const r = PLAZA.wall;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = w > h ? i : j, c = w > h ? j : i, n = w > h ? h : w;
    let t = a % 12 === 11 ? 1 : a % 12 === 0 ? 5 : 4;
    if (c === 0) t = 5; if (c === n - 1) t = 1;
    if (hash2(x + i, y + j, 7) < 0.05) t--;
    setPx(b, x + i, y + j, tone(r, t));
  }
}

/** 로비 바닥 한 장. 풀밭 위에 광장·훈련장·턱돌·문양을 얹었다. 단상·계단·건물은 따로 그린다. */
export function lobbyFloor(): GroundSheet {
  const x0 = -64 * 8, y0 = -72 * 8, W = 128 * 8, H = 140 * 8, b = createBuf(W, H);
  const P = (v: number, o: number): number => Math.round(v * 8 - o);
  const rects = LOBBY.floors.map((r) => ({ t: r.tile, x: P(r.x - r.w / 2, x0), y: P(r.y - r.h / 2, y0), w: r.w * 8, h: r.h * 8 }));
  const grasses = [0, 1, 2, 3, 4, 5].map(grassBlock), dirts = [0, 1, 2, 3, 4, 5].map(trainingBlock);
  for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) copyRect(b, grasses[Math.floor(hash2(x, y, 5) * 6)], 0, 0, 64, 64, x, y);
  const stone = rects.filter((r) => r.t === 'plaza'), px0 = Math.min(...stone.map((r) => r.x)), py0 = Math.min(...stone.map((r) => r.y)), px1 = Math.max(...stone.map((r) => r.x + r.w)), py1 = Math.max(...stone.map((r) => r.y + r.h));
  const plaza = plazaSheet(px1 - px0, py1 - py0, 33);
  const inPlaza = (x: number, y: number): boolean => stone.some((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  const dirtAt = (x: number, y: number): void => { const d = dirts[Math.floor(hash2(x >> 6, y >> 6, 8) * 6)]; copyPx(b, d, x & 63, y & 63, x, y); };
  for (const r of rects) {
    if (r.t === 'plaza') copyRect(b, plaza, r.x - px0, r.y - py0, r.w, r.h, r.x, r.y);
    else if (r.t === 'training') for (let y = r.y - 10; y < r.y + r.h + 10; y++) for (let x = r.x - 10; x < r.x + r.w + 10; x++) { const e = Math.min(x - r.x, y - r.y, r.x + r.w - 1 - x, r.y + r.h - 1 - y); if (e > 9) { dirtAt(x, y); continue; } const q = e + (fbm(x / 9, y / 9, 5, 2) - 0.5) * 18; if (q > 0) dirtAt(x, y); else if (q > -2) setPx(b, x, y, DIRT.tone[2]); }
  }
  // 남쪽으로 떨어지는 앞면(높이 12)과 옆 턱돌
  const face = (x: number, y: number, w: number): void => { for (let i = 0; i < w; i++) for (let j = 0; j < 14; j++) { const px = x + i, py = y + j; const k = Math.floor((i + (Math.floor(j / 5) & 1) * 6) / 12), m = (i + (Math.floor(j / 5) & 1) * 6) % 12; let t = 3 + (hash2(k, Math.floor(j / 5), 4) < 0.3 ? -1 : 0); if (j % 5 === 4 || m === 11) t = 1; else if (j % 5 === 0) t = 4; if (j < 1) t = 1; if (j > 10) t = Math.min(t, 2); setPx(b, px, py, tone(PLAZA.wall, t)); } for (let i = 0; i < w; i++) for (let j = 0; j < 5; j++) dot(b, x + i, y + 14 + j, alpha(M('ink'), 0.34 - j * 0.06)); };
  const main = rects[1], north = rects[0];
  face(main.x, main.y + main.h, main.w);
  curb(b, main.x, main.y + main.h - 7, main.w, 7);
  curb(b, main.x, main.y, 7, main.h); curb(b, main.x + main.w - 7, main.y, 7, main.h);
  curb(b, main.x, main.y, north.x - main.x, 7); curb(b, north.x + north.w, main.y, main.x + main.w - north.x - north.w, 7);
  curb(b, north.x, north.y, 7, main.y - north.y + 7); curb(b, north.x + north.w - 7, north.y, 7, main.y - north.y + 7);
  // 이끼와 풀이 턱을 넘는다
  for (let y = py0; y < py1; y++) for (let x = px0; x < px1; x++) {
    if (!inPlaza(x, y)) continue;
    const near = !inPlaza(x - 10, y) ? 1 : !inPlaza(x + 10, y) ? 1 : !inPlaza(x, y - 10) ? 1 : !inPlaza(x, y + 10) ? 1 : 0;
    if (!near) continue;
    const v = fbm(x / 14, y / 10, 12, 3);
    if (v > 0.6) setPx(b, x, y, GRASS.tone[v > 0.72 ? 6 : v > 0.65 ? 4 : 3]); else if (v > 0.57) setPx(b, x, y, GRASS.tone[1]);
  }
  blit(b, plazaEmblem(), -x0 - 144, -y0 - 144);
  // 훈련장 계단 자리의 흙길
  const st = rects.find((r) => r.t === 'stairs'); if (st) for (let y = st.y + 4; y < st.y + st.h + 6; y++) for (let x = st.x; x < st.x + st.w; x++) dirtAt(x, y);
  return { buf: b, ox: -x0, oy: -y0 };
}
function copyPx(dst: PixelBuf, src: PixelBuf, sx: number, sy: number, x: number, y: number): void {
  if (x < 0 || y < 0 || x >= dst.w || y >= dst.h) return;
  const i = (y * dst.w + x) * 4, j = (sy * src.w + sx) * 4;
  for (let k = 0; k < 4; k++) dst.data[i + k] = src.data[j + k];
}
/** 불투명한 사각형을 그대로 옮긴다 */
function copyRect(dst: PixelBuf, src: PixelBuf, sx: number, sy: number, w: number, h: number, x: number, y: number): void {
  const cw = Math.min(w, src.w - sx, dst.w - x);
  for (let j = 0; j < h && y + j < dst.h && sy + j < src.h; j++) { const s = ((sy + j) * src.w + sx) * 4; dst.data.set(src.data.subarray(s, s + cw * 4), ((y + j) * dst.w + x) * 4); }
}
