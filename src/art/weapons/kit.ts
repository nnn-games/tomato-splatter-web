// 무기 그림 도구: 재질 팔레트 12종, 날·자루·코등이·머리 같은 부품, 빛나는 픽셀 층.
//
// 무기는 날이 위로 선 한 장이다. 외곽선은 여기서 긋지 않는다(회전한 뒤에 두른다).
import {
  ball, createBuf, form, getPx, M, noteRamp, offsetRamp, rampFrom, RAMPS, setPx, shade, shape, solid, T, tube, type PixelBuf, type Pt, type Ramp, type Shape,
} from '../core';

export const PALETTE_IDS = ['iron', 'bronze', 'steel', 'obsidian', 'verdant', 'crystal', 'gold', 'bone', 'ember', 'frost', 'storm', 'royal'] as const;
export type PaletteId = (typeof PALETTE_IDS)[number];

export interface Pal {
  metal: Ramp; /** 코등이·머리 테두리 */ guard: Ramp; /** 손잡이 감개 */ grip: Ramp; /** 나무 자루 */ haft: Ramp; gem: Ramp; /** 빛나는 결의 램프 */ accent: Ramp; /** 결이 빛나는 색. 없으면 안 빛난다 */ glow?: number;
}
const R = RAMPS;
export const PALETTES: Readonly<Record<PaletteId, Pal>> = {
  iron: { metal: rampFrom('#727b8a', 6, { contrast: 1.05 }), guard: R.darkIron, grip: R.leather, haft: R.wood, gem: R.iron, accent: R.darkIron },
  bronze: { metal: R.bronze, guard: R.copper, grip: R.darkLeather, haft: R.darkLeather, gem: R.leaf, accent: R.copper },
  steel: { metal: R.iron, guard: R.gold, grip: R.clothBlue, haft: R.leather, gem: R.lightning, accent: R.darkIron },
  obsidian: { metal: R.obsidian, guard: R.darkIron, grip: R.clothPurple, haft: rampFrom('#3d3550'), gem: R.crystal, accent: R.dark, glow: M('plum3') },
  verdant: { metal: rampFrom('#86b06c', 6, { contrast: 1.1 }), guard: R.moss, grip: R.vine, haft: rampFrom('#6d5a3c'), gem: R.poison, accent: R.leaf },
  crystal: { metal: R.crystal, guard: R.iron, grip: R.clothPurple, haft: R.darkIron, gem: R.ice, accent: rampFrom('#ffb7e6'), glow: M('rose4') },
  gold: { metal: R.gold, guard: R.bone, grip: R.clothRed, haft: R.darkLeather, gem: R.tomato, accent: R.bronze },
  bone: { metal: R.bone, guard: R.leather, grip: R.darkLeather, haft: rampFrom('#8d7563'), gem: R.tomato, accent: R.leather },
  ember: { metal: R.darkIron, guard: rampFrom('#4a3440'), grip: R.darkLeather, haft: rampFrom('#4a3238'), gem: R.fire, accent: R.fire, glow: M('ember2') },
  frost: { metal: R.ice, guard: R.iron, grip: R.clothTeal, haft: rampFrom('#6f86a8'), gem: R.ice, accent: rampFrom('#d8f6ff'), glow: M('teal4') },
  storm: { metal: rampFrom('#4f66ad', 6, { contrast: 1.1 }), guard: R.gold, grip: R.clothPurple, haft: rampFrom('#3b4168'), gem: R.lightning, accent: R.lightning, glow: M('blue4') },
  royal: { metal: rampFrom('#c9cedd', 6, { contrast: 1.25 }), guard: R.gold, grip: R.clothRed, haft: R.clothRed, gem: R.tomato, accent: R.tomato, glow: M('red4') },
};
export const palOf = (id: string): Pal => PALETTES[(PALETTE_IDS as readonly string[]).includes(id) ? (id as PaletteId) : 'iron'];

/** 그림판 하나. base는 몸, lum은 빛나는 픽셀만 담은 같은 크기의 층. */
export interface Board { b: PixelBuf; lum: PixelBuf; p: Pal; w: number; h: number; cx: number }
export const board = (w: number, h: number, p: Pal): Board => ({ b: createBuf(w, h), lum: createBuf(w, h), p, w, h, cx: w / 2 });

const at = (r: Ramp, k: number): number => r[Math.max(0, Math.min(r.length - 1, k))];
export const px = (c: Board, x: number, y: number, r: Ramp, k: number): void => { noteRamp(c.b, r); setPx(c.b, Math.round(x), Math.round(y), at(r, k)); };
/** 빛나는 점: 몸에도 찍고 빛 층에도 남긴다. */
export function lum(c: Board, x: number, y: number, color: number): void { const X = Math.round(x), Y = Math.round(y); setPx(c.b, X, Y, color); setPx(c.lum, X, Y, color); }
/** 빛나는 선(정수 점 목록). 짝수 번째는 조금 어둡다. */
export function vein(c: Board, pts: readonly Pt[], r: Ramp = c.p.accent, hot = 4): void {
  noteRamp(c.b, r);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const X = Math.round(x0 + ((x1 - x0) * k) / n), Y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (solid(c.b, X, Y)) lum(c, X, Y, at(r, hot - ((k + i) % 3 === 0 ? 1 : 0)));
    }
  }
}

/* ───────────────────────── 날 ───────────────────────── */

export interface BladeOpts {
  /** 가운데 홈 */ fuller?: readonly [number, number]; fullerRamp?: Ramp; /** y마다 중심 밀림 */ bend?: (y: number) => number; /** 오른쪽 폭을 따로 */ right?: readonly Pt[]; /** 톱니: 왼쪽·오른쪽에 주기와 깊이 */ teeth?: { every: number; depth: number; left?: boolean; right?: boolean };
  /** 가운데 능선 없음 */ flat?: boolean; cx?: number;
}
const widthAt = (prof: readonly Pt[], y: number): number => {
  if (y <= prof[0][0]) return prof[0][1];
  for (let i = 1; i < prof.length; i++) if (y <= prof[i][0]) { const [y0, w0] = prof[i - 1], [y1, w1] = prof[i]; return w0 + ((w1 - w0) * (y - y0)) / Math.max(0.001, y1 - y0); }
  return prof[prof.length - 1][1];
};
/** 양날. prof는 [y, 반폭] 목록(위에서 아래). 왼쪽 면은 밝고 오른쪽 면은 어둡다. */
export function blade(c: Board, prof: readonly Pt[], ramp: Ramp = c.p.metal, o: BladeOpts = {}): void {
  noteRamp(c.b, ramp);
  const cx0 = o.cx ?? c.cx, y0 = Math.round(prof[0][0]), y1 = Math.round(prof[prof.length - 1][0]);
  for (let y = y0; y < y1; y++) {
    const cx = cx0 + (o.bend?.(y) ?? 0);
    let l = widthAt(prof, y + 0.5), r = o.right ? widthAt(o.right, y + 0.5) : l;
    if (o.teeth) { const k = (y - y0) % o.teeth.every, cut = (o.teeth.depth * k) / o.teeth.every; if (o.teeth.left ?? true) l -= cut; if (o.teeth.right ?? true) r -= cut; }
    const xs: number[] = [];
    for (let x = Math.floor(cx - l); x < Math.ceil(cx + r); x++) if (x + 0.5 >= cx - l && x + 0.5 <= cx + r) xs.push(x);
    xs.forEach((x, i) => {
      const u = x + 0.5 - cx, first = i === 0, last = i === xs.length - 1, n = xs.length;
      let k = u < -0.3 ? 4 : u > 0.3 ? 2 : o.flat ? 3 : 5;
      if (n >= 5 && first) k = 5;
      if (n >= 5 && last) k = 3;
      if (n >= 7 && !first && !last && Math.abs(u) > 0.5) k = u < 0 ? (i === 1 ? 3 : 4) : i === n - 2 ? 1 : 2;
      if (n <= 2) k = first ? 4 : 2;
      // 비스듬한 윤기
      if (((x + y) % 13 === 0 || (x + y) % 13 === 1) && k > 1 && u < 0 && !first) k = Math.min(5, k + 1);
      let rr = ramp;
      if (o.fuller && y >= o.fuller[0] && y < o.fuller[1] && Math.abs(u) < 0.6) { rr = o.fullerRamp ?? ramp; k = 1; }
      setPx(c.b, x, y, at(rr, k));
      if (rr !== ramp) noteRamp(c.b, rr);
    });
  }
}

/* ───────────────────────── 자루와 쇠붙이 ───────────────────────── */

/** 감긴 손잡이. 두 줄마다 어두운 감개가 비스듬히 지난다. */
export function wrap(c: Board, y0: number, y1: number, w: number, ramp: Ramp = c.p.grip, cx = c.cx): void {
  noteRamp(c.b, ramp);
  const x0 = Math.round(cx - w / 2);
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const t = (y * 1 + x) % 3 === 0 ? 1 : x === 0 ? 4 : x === w - 1 ? 2 : 3; setPx(c.b, x0 + x, y, at(ramp, t)); }
}
/** 나무·쇠 자루. 왼쪽이 밝은 원통, 가끔 나뭇결. */
export function haft(c: Board, y0: number, y1: number, w: number, ramp: Ramp = c.p.haft, cx = c.cx): void {
  noteRamp(c.b, ramp);
  const x0 = Math.round(cx - w / 2);
  for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { let t = x === 0 ? 4 : x === w - 1 ? 2 : 3; if ((y * 7 + x * 3) % 11 === 0) t -= 1; setPx(c.b, x0 + x, y, at(ramp, Math.max(1, t))); }
}
/** 가로 고리. */
export function ringBand(c: Board, y: number, w: number, h: number, ramp: Ramp = c.p.guard, cx = c.cx): void {
  noteRamp(c.b, ramp);
  const x0 = Math.round(cx - w / 2);
  for (let j = 0; j < h; j++) for (let x = 0; x < w; x++) { let k = x === 0 ? 4 : x === w - 1 ? 1 : x >= w * 0.6 ? 2 : 3; if (j === 0 && x < w - 1) k += 1; if (j === h - 1 && h > 1) k -= 1; setPx(c.b, x0 + x, y + j, at(ramp, Math.max(1, Math.min(5, k)))); }
}
/** 코등이. tip이 양수면 양끝이 올라가고 음수면 처진다. */
export function guard(c: Board, y: number, w: number, h: number, tip = 0, ramp: Ramp = c.p.guard, cx = c.cx): void {
  noteRamp(c.b, ramp);
  const x0 = Math.round(cx - w / 2), half = (w - 1) / 2;
  for (let x = 0; x < w; x++) {
    const u = Math.abs(x - half) / half, dy = -Math.round(tip * u * u), end = x === 0 || x === w - 1;
    for (let j = 0; j < h; j++) { let k = j === 0 ? 4 : j === h - 1 ? 2 : 3; if (x > half + 1) k -= 1; if (end && h > 2 && (j === 0)) continue; if (x < half - 1 && j === 0) k = 5; setPx(c.b, x0 + x, y + j + dy, at(ramp, Math.max(1, k))); }
  }
}
export const pommel = (c: Board, y: number, r: number, ramp: Ramp = c.p.guard, cx = c.cx): void => ball(c.b, cx, y, r, r, ramp, { gloss: 1, tidy: false });
/** 박힌 보석: 위 왼쪽에 하이라이트. glow가 있으면 빛 층에 남는다. */
export function gem(c: Board, x: number, y: number, r: number, ramp: Ramp = c.p.gem, shine = !!c.p.glow): void {
  const s = shape.ellipse(x, y, r, r);
  shade(c.b, shape.ellipse(x, y, r + 1, r + 1), c.p.guard, form.sphere(x + 0.5, y + 0.5, r + 1.2, r + 1.2), { bias: -0.15, tidy: false });
  shade(c.b, s, ramp, form.sphere(x, y, r + 0.4, r + 0.4), { gloss: 1, tidy: false, bounce: 0.6 });
  setPx(c.b, Math.floor(x - r * 0.5), Math.floor(y - r * 0.5), at(ramp, 5));
  if (shine) for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (s(i + 0.5, j + 0.5)) setPx(c.lum, i, j, getPx(c.b, i, j));
}

/* ───────────────────────── 머리 ───────────────────────── */

export interface HeadOpts { width?: number; sharp?: boolean; bias?: number; texture?: (x: number, y: number) => number; gloss?: number; ramp?: Ramp }
/** 깎은 덩어리(도끼·망치·돌). */
export function mass(c: Board, s: Shape, o: HeadOpts = {}): void {
  const ramp = o.ramp ?? c.p.metal;
  shade(c.b, s, ramp, form.bevel(s, c.w, c.h, o.width ?? 3, o.sharp ?? true), { gloss: o.gloss ?? 0.8, bias: o.bias ?? 0, texture: o.texture, tidy: true });
}
/** 도형 안에서 벼린 가장자리(near가 참인 쪽)를 밝게. depth px. */
export function edge(c: Board, s: Shape, dirX: number, dirY: number, depth = 2, ramp: Ramp = c.p.metal): void {
  noteRamp(c.b, ramp);
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      if (!s(x + 0.5, y + 0.5)) continue;
      for (let k = 1; k <= depth; k++)
        if (!s(x + 0.5 + dirX * k, y + 0.5 + dirY * k)) { setPx(c.b, x, y, at(ramp, k === 1 ? 5 : 4)); if (k === depth && depth > 1) setPx(c.b, Math.round(x - dirX), Math.round(y - dirY), at(ramp, s(x + 0.5 - dirX, y + 0.5 - dirY) ? 1 : 0) || getPx(c.b, x, y)); break; }
    }
}
export const orb = (c: Board, x: number, y: number, rx: number, ry: number, ramp: Ramp = c.p.metal, gloss = 0.8): void => ball(c.b, x, y, rx, ry, ramp, { gloss, bounce: 0.5 });
export const bar = (c: Board, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, ramp: Ramp = c.p.metal): void => tube(c.b, x0, y0, x1, y1, r0, r1, ramp, { gloss: 0.6, tidy: false });
/** 뾰족한 가시 하나: 밑동 (x,y), 방향 각도(도), 길이, 밑 폭 */
export function spike(c: Board, x: number, y: number, deg: number, len: number, w: number, ramp: Ramp = c.p.metal): void {
  const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const tip: Pt = [x + dx * len, y + dy * len];
  const l: Pt = [x + nx * w * 0.5, y + ny * w * 0.5], r: Pt = [x - nx * w * 0.5, y - ny * w * 0.5];
  noteRamp(c.b, ramp);
  // 빛(왼쪽 위)을 받는 면과 그늘 면
  const litL = -nx * 0.6 - ny * 0.75 > 0;
  shade(c.b, shape.poly([l, tip, [x, y]]), ramp, form.flat(litL ? 0.9 : 0.45), { tidy: false, gloss: 0 });
  shade(c.b, shape.poly([r, tip, [x, y]]), ramp, form.flat(litL ? 0.45 : 0.9), { tidy: false, gloss: 0 });
  shade(c.b, shape.capsule(x, y, x + dx * len * 0.6, y + dy * len * 0.6, w * 0.22, 0.3), ramp, form.flat(0.7), { tidy: false, gloss: 0 });
  const tx = Math.floor(tip[0] - dx * 0.6), ty = Math.floor(tip[1] - dy * 0.6);
  setPx(c.b, tx, ty, at(ramp, 4));
}
/** 쇠못 머리 */
export const rivet = (c: Board, x: number, y: number, ramp: Ramp = c.p.guard): void => { px(c, x, y, ramp, 5); px(c, x + 1, y + 1, ramp, 1); };
/** 잎 하나(가시·덩굴 계열 장식) */
export function leaf(c: Board, x: number, y: number, dir: 1 | -1, ramp: Ramp = RAMPS.leaf): void {
  px(c, x, y, ramp, 3); px(c, x + dir, y, ramp, 4); px(c, x + dir, y - 1, ramp, 4); px(c, x + dir * 2, y - 1, ramp, 3); px(c, x + dir * 2, y, ramp, 2);
}
export { offsetRamp, T };
export type { Pt, Ramp, Shape };
