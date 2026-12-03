// 전장마다 고유한 바닥 자국: 용암 홈·쇠살, 눈 더미, 상형 판석, 결정 판, 뿌리, 스테인드 빛, 물빛, 번개 상감, 뼈 모자이크, 별자리, 책, 시약 얼룩.
// floors.ts의 사양이 부른다. 큰 바닥에는 넓이에 비례해 흩고, 64 반복 블록에는 특징 변형(4·5)에만 가운데 하나를 둔다.

import { hash2, M, mix, RAMPS, T, type Ramp } from '../core';
import type { Floor } from './floor';

/** 지금 칸의 실제 색 */
export const colorAt = (f: Floor, x: number, y: number): number => { const i = f.at(Math.round(x), Math.round(y)); return i < 0 ? 0 : f.ext[i] || f.kit.tone[f.tone[i]]; };
/** 지금 색에 c를 k만큼 섞는다 */
export const tint = (f: Floor, x: number, y: number, c: number, k: number): void => { const i = f.at(Math.round(x), Math.round(y)); if (i >= 0) f.ext[i] = mix(f.ext[i] || f.kit.tone[f.tone[i]], c, k); };

/**
 * 자국 놓기. 큰 바닥: 1만 픽셀당 per10k개를 가장자리 margin 안쪽에 흩는다.
 * 반복 블록: 변형 4·5에만 가운데 근처에 하나(테두리 띠 12px은 변형끼리 나누므로 건드리지 않는다).
 */
export function place(f: Floor, per10k: number, margin: number, fn: (x: number, y: number, i: number) => void): void {
  if (f.periodic) {
    const v = f.variant ?? 0;
    if (v === 4 || v === 5) fn(32 + f.rng.int(-3, 3), 32 + f.rng.int(-3, 3), v);
    return;
  }
  const n = Math.round((f.W * f.H * per10k) / 10000);
  for (let k = 0; k < n; k++) fn(f.rng.int(margin, f.W - margin - 1), f.rng.int(margin, f.H - margin - 1), k);
}

/* ───────────── 용광로: 용암 홈과 쇠살 ───────────── */

/** 바닥을 판 용암 홈(폭 5). 위(또는 왼쪽) 벽은 그늘, 가운데는 용암, 아래 턱은 빛을 받는다. 끝은 쇠 마개 */
export function lavaChannel(f: Floor, x: number, y: number, len: number, horiz: boolean): void {
  const t = f.kit.tone, a = f.kit.acc[0], b = f.kit.acc[1], iron = RAMPS.darkIron;
  for (let i = -1; i <= len; i++) for (let j = 0; j < 5; j++) {
    const px = horiz ? x + i : x + j, py = horiz ? y + j : y + i;
    if (i < 0 || i === len) { f.color(px, py, j === 0 ? iron[2] : j === 4 ? iron[1] : iron[3]); continue; }
    const h = hash2(px >> 1, py, 7), w = hash2(Math.floor((horiz ? px : py) / 3), 5, 9);
    let c: number;
    if (j === 0) c = t[0];
    else if (j === 1) c = w < 0.3 ? a[T.DEEP] : a[T.SHADE];
    else if (j === 2) c = h < 0.16 ? b[T.LIGHT] : w > 0.7 ? a[T.LIGHT] : a[T.BASE];
    else if (j === 3) c = w > 0.55 ? a[T.BASE] : a[T.SHADE];
    else c = mix(t[7], a[T.LIGHT], 0.35);
    f.color(px, py, c);
  }
  // 홈 둘레가 달아올라 붉게 물든다
  for (let i = 0; i < len; i += 1) for (const j of [-1, 5]) { const px = horiz ? x + i : x + j, py = horiz ? y + j : y + i; if (hash2(px, py, 3) < 0.55) tint(f, px, py, a[T.SHADE], 0.3); }
}
/** 쇠살 덮개(w×h): 굵은 테 안쪽에 살, 살 사이로 아래의 불빛 */
export function grate(f: Floor, x0: number, y0: number, w: number, h: number): void {
  // 바닥보다 꺼진 불구멍: 테는 바닥과 같은 높이(위·왼쪽 안벽은 그늘, 아래·오른쪽 턱은 빛)라 솟은 상자로 읽히지 않는다.
  // 가로 쇠살 사이로 아래의 숯불이 보인다
  const a = f.kit.acc[0], b = f.kit.acc[1], iron = RAMPS.darkIron, t = f.kit.tone;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i, y = y0 + j;
    let c: number;
    if (i === 0 || j === 0 || i === w - 1 || j === h - 1) c = t[0];
    else if (j === h - 2 || i === w - 2) c = t[6]; // 앞턱 빛(바닥 돌)
    else if (j <= 2 || i <= 1) c = j <= 2 && i > 1 ? (j === 1 ? iron[1] : t[0]) : iron[1]; // 안벽 그늘
    else if ((j - 3) % 5 === 0) c = iron[2];
    else if ((j - 3) % 5 === 1) c = iron[1];
    else { const d = (j - 3) / (h - 5), q = Math.abs(i - w / 2) / (w / 2); c = d - q * 0.4 < 0.1 ? a[T.DEEP] : d - q * 0.4 < 0.45 ? a[T.SHADE] : hash2(x, y, 4) < 0.1 ? b[T.BASE] : a[T.BASE]; } // 아래·가운데로 갈수록 붉다
    f.color(x, y, c);
  }
}

/* ───────────── 빙결: 눈 더미 ───────────── */

/** 3/4로 본 눈 더미: 윗면은 밝고, 아래 가장자리는 푸른 그늘, 더미 밑 얼음에 그림자 */
export function snowDrift(f: Floor, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  const blue = f.kit.acc[1], hi = M('frost'), mid = mix(M('frost'), blue[T.LIGHT], 0.3), sh = mix(M('frost'), blue[T.BASE], 0.55), deep = mix(blue[T.SHADE], f.kit.tone[4], 0.4);
  const inside = (x: number, y: number): boolean => { const e = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 + (hash2(x >> 1, y >> 1, seed) - 0.5) * 0.35; return e < 1; };
  for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 3; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
    if (inside(x, y)) {
      const top = !inside(x, y - 1), low = !inside(x, y + 1), low2 = !inside(x, y + 2), left = !inside(x - 1, y), v = (y - cy) / ry, u = (x - cx) / rx;
      f.color(x, y, low ? deep : low2 ? sh : top || left ? hi : v + u * 0.5 < -0.2 ? hi : v > 0.25 ? sh : mid);
    } else if (inside(x, y - 1) || inside(x - 1, y - 2)) tint(f, x, y, f.kit.tone[1], 0.45);
  }
  // 반짝이 두셋
  for (let k = 0; k < 3; k++) { const x = Math.round(cx - rx * 0.4 + hash2(k, 1, seed) * rx * 0.6), y = Math.round(cy - ry * 0.4 + hash2(k, 2, seed) * ry * 0.3); if (inside(x, y)) f.color(x, y, M('cream')); }
}

/* ───────────── 사막: 상형 문자 ───────────── */

export const GLYPHS: readonly (readonly string[])[] = [
  ['..x..', '.xxx.', 'xx.xx', '.xxx.', '..x..', '.x.x.', 'x...x'], // 해
  ['xxxxx', 'x...x', 'x.x.x', 'x...x', 'xxxxx', '..x..', '..x..'], // 문
  ['.xxx.', 'x...x', '.xxx.', '..x..', 'xxxxx', '..x..', '..x..'], // 앙크
  ['x...x', 'xx.xx', 'x.x.x', '.....', 'xxxxx', '.x.x.', '.x.x.'], // 왕관
  ['.xx..', 'x.xx.', 'xxxxx', '..xx.', '..x..', '.xx..', 'xx...'], // 새
  ['.....', 'xxxxx', 'x.x.x', 'xxxxx', '.....', 'x.x.x', '.x.x.'], // 물결 눈
  ['..x..', '.x.x.', 'x.x.x', '.x.x.', 'xx.xx', '.xxx.', '..x..'], // 토마토 꼭지
];
/** 판석에 새긴 문자: 홈은 두 단 어둡고, 홈 아래 한 줄은 빛 */
export function glyph(f: Floor, x: number, y: number, k: number): void {
  const g = GLYPHS[k % GLYPHS.length];
  g.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') { f.add(x + i, y + j, -2); if (g[j + 1]?.[i] !== 'x') f.add(x + i, y + j + 1, 1); } }));
}

/* ───────────── 자수정: 바닥을 뚫고 솟은 결정 무리 ───────────── */

/** 3/4로 본 육각 결정 기둥 서넛: 왼쪽 면은 밝고 오른쪽 면은 어둡다. 밑동 둘레 바닥이 깨지고 보랏빛이 번진다 */
export function crystalCluster(f: Floor, x: number, y: number, s: number, seed: number): void {
  const a = f.kit.acc[0], n = 3 + Math.floor(hash2(seed, 1, 3) * 2);
  for (let j = -4; j <= 4; j++) for (let i = -9; i <= 9; i++) if ((i / 9) ** 2 + (j / 4) ** 2 < 1 && hash2(x + i, y + j, seed) < 0.7) tint(f, x + i, y + j, a[T.SHADE], 0.35);
  for (let q = 0; q < n; q++) {
    const cx = x + Math.round((q - (n - 1) / 2) * 4 * s + (hash2(q, 2, seed) - 0.5) * 2), h = Math.round((6 + hash2(q, 3, seed) * 9) * s * (q === Math.floor(n / 2) ? 1.4 : 1)), w = Math.max(2, Math.round(2 * s)), lean = Math.round((q - (n - 1) / 2) * 0.8);
    const by = y + Math.round(hash2(q, 4, seed) * 3) - 1;
    for (let j = 0; j < h; j++) {
      const k = j / h, dx = Math.round(lean * k), tip = j > h - 3, hw = tip ? Math.max(0, w - (j - (h - 3))) : w;
      for (let i = -hw; i <= hw; i++) f.color(cx + i + dx, by - j, i === -hw ? a[T.SHINE] : i < 0 ? a[T.LIGHT] : i === 0 ? a[T.BASE] : i === hw ? a[T.DEEP] : a[T.SHADE]);
    }
    f.color(cx - w + 1, by - Math.round(h * 0.5), a[T.SHINE]);
  }
}

/* ───────────── 수목: 뿌리 ───────────── */

/** 바닥을 가로지르는 굵은 뿌리. 윗변은 빛, 아랫변은 그늘, 밑에 그림자, 껍질 홈과 이끼 */
export function rootPath(f: Floor, x: number, y: number, a: number, len: number, w: number, seed: number): void {
  const bark = RAMPS.wood, moss = RAMPS.leaf, own = new Map<number, number>();
  let px = x, py = y, ang = a;
  const pts: [number, number, number][] = [];
  for (let s = 0; s < len; s += 0.5) {
    ang += (hash2(Math.floor(s / 6), 1, seed) - 0.5) * 0.09;
    px += Math.cos(ang) * 0.5; py += Math.sin(ang) * 0.5;
    pts.push([px, py, ang]);
  }
  pts.forEach(([cx, cy, an], k) => {
    const r = (w / 2) * (1 - (k / pts.length) * 0.55), nx = -Math.sin(an), ny = Math.cos(an), up = ny > 0 ? -1 : 1;
    for (let j = Math.floor(cy - r - 1); j <= cy + r + 1; j++) for (let i = Math.floor(cx - r - 1); i <= cx + r + 1; i++) {
      const dx = i + 0.5 - cx, dy = j + 0.5 - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const idx = f.at(i, j);
      if (idx < 0) continue;
      own.set(idx, ((dx * nx + dy * ny) * up) / Math.max(1, r) + 2 + (k / pts.length) * 0); // -1 위 … 1 아래, +2로 0을 피한다
      own.set(-idx - 1, k);
    }
  });
  for (const [idx, v] of own) {
    if (idx < 0) continue;
    const u = v - 2, k = own.get(-idx - 1) ?? 0, x0 = idx % f.W, y0 = Math.floor(idx / f.W);
    let c = u < -0.45 ? bark[4] : u < 0.35 ? bark[3] : bark[2];
    if (Math.abs(u) < 0.3 && (k + Math.floor(hash2(x0, y0, 2) * 3)) % 9 === 0) c = bark[2];
    if (u < -0.2 && hash2(Math.floor(k / 5), 3, seed) < 0.35) c = u < -0.6 ? moss[4] : moss[3];
    f.ext[idx] = c;
  }
  // 그림자: 뿌리 바로 아래 두 줄
  for (const [idx] of own) {
    if (idx < 0) continue;
    const x0 = idx % f.W, y0 = Math.floor(idx / f.W);
    for (const d of [1, 2]) { const q = f.at(x0, y0 + d); if (q >= 0 && !own.has(q)) { if (d === 1) f.ext[q] = mix(colorAt(f, x0, y0 + d), f.kit.tone[0], 0.55); else tint(f, x0, y0 + d, f.kit.tone[0], 0.25); } }
  }
}

/* ───────────── 고딕: 스테인드글라스 빛 ───────────── */

/**
 * 창으로 든 붉은 빛이 바닥에 비스듬히 눕는다: 뾰족 아치 두 개와 위의 둥근 장미창.
 * 색은 진홍 한 색조뿐이고 바닥 램프 안에서 처리한다(유리 칸은 바닥보다 1~2단 밝은 진홍, 납 줄은 바닥 한 단 아래). 사탕 노이즈가 되지 않게 색 수를 묶는다.
 */
export function stainedLight(f: Floor, x: number, y: number, s: number, seed: number): void {
  const red = f.kit.acc[0], t = f.kit.tone;
  // 칸의 밝기 두 가지 × 바닥 명도 두 단 = 유리빛 네 색. 납 줄은 바닥 색 그대로 한 단 내린다
  const lit = [[mix(t[5], red[T.BASE], 0.34), mix(t[7], red[T.LIGHT], 0.34)], [mix(t[6], red[T.LIGHT], 0.4), mix(t[8], red[T.SHINE], 0.4)]] as const;
  const W = Math.round(8 * s), H = Math.round(20 * s), R = Math.round(5 * s), gap = Math.max(2, Math.round(2 * s)), band = Math.max(4, Math.round(5 * s));
  const top = R * 2 + 2, total = W * 2 + gap;
  for (let j = 0; j < top + H; j++) for (let i = -2; i < total + Math.ceil((top + H) * 0.4) + 2; i++) {
    const v = j, u = i - j * 0.4;
    let isLead = false, pane = -1;
    // 장미창
    const ru = u - total / 2, rv = v - R, rd = Math.hypot(ru, rv);
    if (rd <= R) { const a = Math.atan2(rv, ru); isLead = rd > R - 1 || rd < 1.5 || Math.abs(Math.sin(a * 3)) < 0.18; pane = 100 + Math.floor(((a + Math.PI) / (Math.PI * 2)) * 6); }
    else for (const ox of [0, W + gap]) {
      const lu = u - ox, lv = v - top;
      if (lu < 0 || lu >= W || lv >= H) continue;
      // 뾰족 아치 머리: 두 원호가 만난다
      if (lv < W / 2 && (lv < -W * 0.45 || Math.hypot(lu - W, lv - W / 2) > W || Math.hypot(lu, lv - W / 2) > W)) continue;
      const mull = Math.floor(lu) === (W >> 1), row = lv > 0 && Math.floor(lv) % band === 0, rim = Math.floor(lu) === 0 || Math.floor(lu) === W - 1;
      isLead = mull || row || rim;
      pane = ox * 10 + Math.floor(lv / band) * 2 + (lu < W / 2 ? 0 : 1);
      break;
    }
    if (pane < 0) continue;
    const px = x + i, py = y + j, k = f.at(px, py);
    if (k < 0 || f.tone[k] <= 1) continue; // 줄눈은 그대로 두어 판 모양이 빛 아래로 비친다
    if (isLead) { f.add(px, py, -1); continue; }
    // 아래로 갈수록 빛이 옅어진다: 위쪽 칸만 밝은 단
    const strong = hash2(pane, 3, seed) < 0.45 && j < (top + H) * 0.7 ? 1 : 0;
    f.ext[k] = lit[strong][f.tone[k] >= 5 ? 1 : 0];
  }
}
/** 깨진 유리 조각 서넛(진홍 한 색조, 3~4px). 바닥 램프의 밝은 단을 빛 테로 쓴다 */
export function glassShards(f: Floor, x: number, y: number, seed: number): void {
  const red = f.kit.acc[0], t = f.kit.tone;
  const SH: readonly (readonly string[])[] = [['.ab', 'abb', 'bbc'], ['ab', 'bb', 'bc'], ['aab.', '.bbc'], ['a..', 'bb.', 'bbc'], ['.aa', 'abc']];
  const n = 3 + Math.floor(hash2(seed, 1, 5) * 2);
  for (let q = 0; q < n; q++) {
    const a = (q / n) * Math.PI * 2 + hash2(q, 2, seed) * 1.2, r = 3 + hash2(q, 3, seed) * 6;
    const px = Math.round(x + Math.cos(a) * r * 1.3), py = Math.round(y + Math.sin(a) * r * 0.8), art = SH[Math.floor(hash2(q, 4, seed) * SH.length)];
    art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') f.color(px + i, py + j, ch === 'a' ? red[T.SHINE] : ch === 'b' ? red[T.BASE] : red[T.DEEP]); }));
    f.color(px + art[0].length, py + art.length, t[1]); // 조각 그림자 한 점
  }
}

/* ───────────── 천공: 판 위에 깔린 구름 ───────────── */

/** 낮게 깔린 뭉게구름: 윗가는 밝고 밑은 푸른 그늘, 아래 판에 옅은 그림자 */
export function cloudMist(f: Floor, x: number, y: number, s: number, seed: number): void {
  const puffs = Array.from({ length: 4 }, (_, i) => [x + (i - 1.5) * 6 * s + (hash2(i, 1, seed) - 0.5) * 3, y - Math.sin(((i + 0.5) / 4) * Math.PI) * 3 * s, (4 + hash2(i, 2, seed) * 2.5) * s] as const);
  const inside = (px: number, py: number): boolean => py <= y + 3 * s && puffs.some(([cx, cy, r]) => Math.hypot(px + 0.5 - cx, (py + 0.5 - cy) * 1.2) < r);
  const hi = M('cream'), mid = M('frost'), lo = mix(M('frost'), M('blue4'), 0.55);
  for (let j = Math.floor(y - 12 * s); j <= y + 6 * s; j++) for (let i = Math.floor(x - 18 * s); i <= x + 18 * s; i++) {
    if (inside(i, j)) f.color(i, j, !inside(i, j - 1) ? hi : !inside(i, j + 1) || !inside(i, j + 2) ? lo : mid);
    else if (inside(i - 1, j - 2) || inside(i, j - 1)) tint(f, i, j, f.kit.tone[0], 0.3);
  }
}

/* ───────────── 산호: 물빛 ───────────── */

/** 물 아래 비치는 빛의 그물(64 감김이면 반복 블록에서도 이어진다) */
export function caustic(x: number, y: number, period: number, seed: number): number {
  const n = 6, c = period ? period / n : 11;
  const wx = x + Math.sin((y / (period || 64)) * Math.PI * 4) * 2, wy = y + Math.cos((x / (period || 64)) * Math.PI * 4) * 2;
  const ci = Math.floor(wx / c), cj = Math.floor(wy / c);
  let a = 1e9, b = 1e9;
  for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
    const pi = period ? ((i % n) + n) % n : i, pj = period ? ((j % n) + n) % n : j;
    const d = Math.hypot((i + 0.2 + 0.6 * hash2(pi, pj, seed)) * c - wx, (j + 0.2 + 0.6 * hash2(pi, pj, seed + 1)) * c - wy);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return b - a;
}

/* ───────────── 폭풍: 번개 상감 ───────────── */

/** 구리 고리 안에 금빛 번개를 박은 원판(지름 15) */
export function boltDisc(f: Floor, cx: number, cy: number): void {
  const cu = RAMPS.copper, y = f.kit.acc[0];
  for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
    const d = Math.hypot(i, j * 1.0), lit = i + j < 0;
    if (d <= 7.5 && d > 6) f.color(cx + i, cy + j, d > 7 ? cu[1] : lit ? cu[4] : cu[2]);
    else if (d <= 6) f.color(cx + i, cy + j, mix(f.kit.tone[2], f.kit.acc[1][T.SHADE], 0.3));
  }
  const bolt = ['...yy', '..yy.', '.yyy.', 'yyyyy', '..yy.', '.yy..', '.y...'];
  bolt.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'y') { f.color(cx - 2 + i, cy - 3 + j, j < 3 ? y[T.SHINE] : y[T.LIGHT]); if (bolt[j + 1]?.[i] !== 'y') f.color(cx - 2 + i, cy - 2 + j, y[T.SHADE]); } }));
}
/** 판석에 박은 금빛 번개(높이 약 20). 홈은 어둡고 왼쪽 위 날은 밝다 */
export function boltStrip(f: Floor, x: number, y: number, size: number, seed: number): void {
  const g = f.kit.acc[0], k = size / 20, flip = hash2(seed, 1, 5) < 0.5 ? -1 : 1;
  const P: [number, number][] = [[0, 0], [7, 0], [4, 7], [9, 7], [-1, 20], [2, 11], [-3, 11]].map(([px, py]) => [px * k * flip, py * k]);
  const inside = (px: number, py: number): boolean => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c; } return c; };
  for (let j = -2; j <= Math.ceil(22 * k); j++) for (let i = Math.floor(-6 * k) - 2; i <= Math.ceil(10 * k) + 2; i++) {
    const px = i + 0.5, py = j + 0.5;
    if (inside(px, py)) f.color(x + i, y + j, !inside(px - 1, py - 1) ? g[T.SHINE] : !inside(px + 1, py + 1) ? g[T.SHADE] : g[T.LIGHT]);
    else if (inside(px - 1, py - 1) || inside(px, py - 1)) tint(f, x + i, y + j, f.kit.tone[0], 0.55);
  }
}

/* ───────────── 납골당: 뼈 모자이크 ───────────── */

const BONE_H = ['x....x', 'xxxxxx', 'x....x'];
/** 칸 안쪽을 뼈 조각으로 메운다: 가로·세로 뼈가 번갈아 놓이고, 가운데에 해골 */
export function boneMosaic(f: Floor, x0: number, y0: number, w: number, h: number, seed: number): void {
  const gap = mix(f.kit.tone[1], M('umber'), 0.3), bone = [mix(M('bone1'), f.kit.tone[4], 0.35), mix(M('bone2'), f.kit.tone[6], 0.3), mix(M('bone3'), f.kit.tone[8], 0.25)];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) f.color(x0 + i, y0 + j, gap);
  for (let by = 0; by + 3 <= h; by += 4) for (let bx = 0; bx + 6 <= w; bx += 7) {
    const flip = ((bx / 7) + (by / 4)) % 2 === 1;
    BONE_H.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch !== 'x') return;
      const X = x0 + bx + (flip ? 5 - i : i) + (by / 4) % 2 * 3, Y = y0 + by + j;
      if (X >= x0 + w) return;
      f.color(X, Y, j === 0 ? bone[2] : j === 2 ? bone[0] : bone[1]);
    }));
  }
  // 가운데 해골
  const sk = ['.xxxxx.', 'xxxxxxx', 'x..x..x', 'xxx.xxx', '.xxxxx.', '.x.x.x.'];
  const sx = x0 + (w >> 1) - 3, sy = y0 + (h >> 1) - 3;
  if (w >= 13 && h >= 12) {
    for (let j = -1; j <= 6; j++) for (let i = -1; i <= 7; i++) f.color(sx + i, sy + j, gap);
    sk.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') f.color(sx + i, sy + j, j < 2 ? bone[2] : bone[1]); else if (j >= 2 && j <= 3) f.color(sx + i, sy + j, M('ink')); }));
  }
  void seed;
}

/* ───────────── 도서관: 바닥의 책과 종이 ───────────── */

/** 바닥에 누운 책: 표지 윗면, 아래로 종이 단면, 등은 진한 띠 */
export function floorBook(f: Floor, x: number, y: number, r: Ramp, w: number): void {
  const h = 5;
  for (let j = 0; j < h + 2; j++) for (let i = 0; i < w; i++) {
    let c: number;
    if (j < h) c = i === 0 ? r[T.DEEP] : i === 1 ? r[T.SHADE] : j === 0 ? r[T.LIGHT] : r[T.BASE];
    else if (j === h) c = i === 0 ? r[T.DEEP] : M('bone3');
    else c = f.kit.tone[0];
    if (j === h + 1) tint(f, x + i + 1, y + j, f.kit.tone[0], 0.5);
    else f.color(x + i, y + j, c);
  }
  f.color(x + 3, y + 1, M('gold3')); f.color(x + 4, y + 1, M('gold3'));
}
/** 흩어진 종이 한 장(줄 글씨) */
export function paper(f: Floor, x: number, y: number, seed: number): void {
  const sk = 0; void seed;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
    const X = x + i + Math.floor((j * sk) / 3), Y = y + j;
    f.color(X, Y, j === 0 || i === 0 ? M('cream') : (j === 2 || j === 4) && i > 1 && i < 6 ? M('bone1') : M('bone3'));
  }
  for (let i = 1; i < 8; i++) tint(f, x + i + Math.floor((6 * sk) / 3), y + 6, f.kit.tone[0], 0.4);
}

/* ───────────── 천문: 별자리 상감 ───────────── */

/** 금줄로 이은 별 4~6개 */
export function constellation(f: Floor, cx: number, cy: number, seed: number): void {
  const g = f.kit.acc[0], n = 4 + Math.floor(hash2(seed, 1, 2) * 3), pts: [number, number][] = [];
  let a = hash2(seed, 2, 2) * 6.28;
  let x = cx - 12, y = cy - 6;
  for (let i = 0; i < n; i++) { pts.push([Math.round(x), Math.round(y)]); a += (hash2(i, 3, seed) - 0.5) * 2.2; const l = 6 + hash2(i, 4, seed) * 7; x += Math.cos(a) * l; y += Math.sin(a) * l * 0.8; }
  const line = (x0: number, y0: number, x1: number, y1: number): void => {
    const n2 = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 1; k < n2; k++) { const X = Math.round(x0 + ((x1 - x0) * k) / n2), Y = Math.round(y0 + ((y1 - y0) * k) / n2); f.color(X, Y, mix(g[T.SHADE], f.kit.tone[2], 0.25)); if (k % 2 === 0) tint(f, X, Y + 1, f.kit.tone[0], 0.3); }
  };
  for (let i = 1; i < n; i++) line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
  if (n > 4) line(pts[n - 1][0], pts[n - 1][1], pts[1][0], pts[1][1]);
  pts.forEach(([px, py], i) => {
    const big = i % 2 === 0;
    f.color(px, py, g[T.SHINE]);
    for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) f.color(px + p, py + q, big ? g[T.LIGHT] : g[T.BASE]);
    if (big) for (const [p, q] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) f.color(px + p, py + q, g[T.SHADE]);
  });
}

/* ───────────── 연금: 시약 얼룩 ───────────── */

/** 흘린 시약: 가장자리가 진하고, 가운데는 묽고, 거품 두셋과 튄 방울 */
export function spill(f: Floor, x: number, y: number, r: number, a: Ramp, seed: number): void {
  for (let j = -9; j <= 9; j++) for (let i = -11; i <= 11; i++) {
    const d = Math.hypot(i, j * 1.35) + (hash2(x + i, y + j, seed) - 0.5) * 1.4 + Math.sin(Math.atan2(j, i) * 3 + seed) * 0.8;
    if (d >= r) continue;
    f.ext[f.at(x + i, y + j)] = mix(colorAt(f, x + i, y + j), d > r - 1.2 ? a[T.SHADE] : d < r * 0.45 ? a[T.LIGHT] : a[T.BASE], d > r - 1.2 ? 0.75 : 0.55);
  }
  for (let k = 0; k < 3; k++) { const bx = x + Math.round((hash2(k, 1, seed) - 0.5) * r), by = y + Math.round((hash2(k, 2, seed) - 0.5) * r * 0.6); f.color(bx, by, a[T.SHINE]); f.color(bx + 1, by + 1, a[T.SHADE]); }
  for (let k = 0; k < 4; k++) { const ang = hash2(k, 5, seed) * 6.28, d = r + 2 + hash2(k, 6, seed) * 4; f.color(Math.round(x + Math.cos(ang) * d), Math.round(y + Math.sin(ang) * d * 0.75), a[T.BASE]); }
}

/* ───────────── 태엽: 바닥에 박은 큰 톱니 ───────────── */

/** 황동 톱니 상감(반지름 r): 톱니 끝은 밝고, 살 사이는 파였고, 가운데 축에 리벳 */
export function gearInlay(f: Floor, cx: number, cy: number, r: number, teeth: number): void {
  const g = f.kit.acc[1], t = f.kit.tone;
  for (let j = -r - 3; j <= r + 3; j++) for (let i = -r - 3; i <= r + 3; i++) {
    const d = Math.hypot(i + 0.5, j + 0.5), a = Math.atan2(j + 0.5, i + 0.5), lit = -(i + j) / (d + 0.01);
    const tooth = d >= r && d < r + 2.6 && Math.cos(a * teeth) > 0;
    const body = d < r && d >= r * 0.3;
    const hole = d < r - 2.5 && d > r * 0.45 && Math.abs(Math.sin(a * 2.5)) > 0.55;
    if (hole) f.color(cx + i, cy + j, t[1]);
    else if (tooth || body) f.color(cx + i, cy + j, (tooth && d > r + 1.6) || d > r - 0.8 ? (lit > 0.3 ? g[T.LIGHT] : g[T.SHADE]) : lit > 0.4 ? g[T.LIGHT] : lit > -0.4 ? g[T.BASE] : g[T.SHADE]);
    else if (d < r * 0.3) f.color(cx + i, cy + j, d < 1.5 ? g[T.SHINE] : g[T.DEEP]);
    else if (d < r + 3.6 && (tooth || d < r + 0.6)) tint(f, cx + i + 1, cy + j + 1, t[0], 0.4);
  }
}

/* ───────────── 균열: 빛이 새는 깊은 틈 ───────────── */

/** 바닥을 가른 틈: 가운데는 가장 밝은 빛, 양옆으로 빛이 번지고 틈 가장자리 돌은 들떴다 */
export function riftFissure(f: Floor, x: number, y: number, len: number, a: number, seed: number): void {
  const c = f.kit.acc[0], hot = f.kit.acc[1], near = new Map<number, [number, number, number]>();
  let px = x, py = y, ang = a;
  for (let s = 0; s < len; s += 0.5) {
    if (Math.floor(s) % 3 === 0 && s % 1 === 0) ang = a + (hash2(s, 1, seed) - 0.5) * 2.2; // 꺾이며 나아간다
    px += Math.cos(ang) * 0.5; py += Math.sin(ang) * 0.5;
    const w = Math.sin((s / len) * Math.PI) * 1.4 + 0.4;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const X = Math.round(px) + i, Y = Math.round(py) + j, d = Math.hypot(X + 0.5 - px, Y + 0.5 - py) - w, k = f.at(X, Y);
      if (k < 0 || d > 2.5) continue;
      const o = near.get(k);
      if (!o || d < o[0]) near.set(k, [d, X, Y]);
    }
  }
  // 틈 안쪽은 밝은 빛 한 줄, 그 둘레는 빛, 위 가장자리는 깨진 어둠, 아래로 빛이 번진다
  for (const [, [d, X, Y]] of near) {
    if (d < -0.9) f.color(X, Y, hot[T.SHINE]);
    else if (d < 0) f.color(X, Y, c[T.LIGHT]);
    else if (d < 1) f.color(X, Y, near.has(f.at(X, Y + 1)) && (near.get(f.at(X, Y + 1))![0] < d) ? f.kit.tone[0] : c[T.SHADE]);
    else tint(f, X, Y, c[T.BASE], 0.22);
  }
}

/* ───────────── 사막: 모래에 반쯤 묻힌 상형 판석 ───────────── */

/** 돋운 판석(w×h): 위·왼쪽 날은 밝고 아래·오른쪽은 그늘, 상형 셋, 아래쪽은 모래가 덮었다 */
export function glyphTablet(f: Floor, x0: number, y0: number, w: number, h: number, seed: number): void {
  const t = f.kit.tone;
  for (let j = -1; j <= h + 1; j++) for (let i = -1; i <= w + 1; i++) {
    const x = x0 + i, y = y0 + j;
    if (i === w + 1 || j === h + 1) { tint(f, x, y, t[0], 0.45); continue; }
    if (i < 0 || j < 0) continue;
    f.color(x, y, j === 0 || i === 0 ? t[8] : j === h || i === w ? t[2] : j === 1 || i === 1 ? t[7] : t[6]);
  }
  for (let q = 0; q < 3; q++) glyphColor(f, x0 + 3 + q * 7, y0 + 3, Math.floor(hash2(q, 1, seed) * GLYPHS.length));
  // 모래가 아래쪽을 덮는다
  for (let i = -2; i <= w + 3; i++) { const d = Math.round(2 + Math.sin(i * 0.5 + seed) * 1.5 + hash2(i, 2, seed) * 1.5); for (let j = 0; j < d; j++) f.color(x0 + i, y0 + h + 1 - j, j === d - 1 ? t[8] : t[7]); }
}
function glyphColor(f: Floor, x: number, y: number, k: number): void {
  const g = GLYPHS[k % GLYPHS.length], t = f.kit.tone;
  g.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') { f.color(x + i, y + j, t[3]); if (g[j + 1]?.[i] !== 'x') f.color(x + i, y + j + 1, t[8]); } }));
}
