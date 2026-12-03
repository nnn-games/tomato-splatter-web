// 전장 벽: 북쪽 앞면(32×56, 윗면 16 + 앞면 40), 옆·남쪽 윗면(16폭), 모서리. 변형 0·1은 벽면, 2·3은 전장 상징이 붙은 칸이다.

import type { PixelBuf } from '@/core/contracts';
import { alpha, ball, blit, createBuf, dot, ellipse, form, hash2, line, M, mix, noteRamp, outline, paint, poly, RAMPS, rect, setPx, shade, shape, stepTones, strokeShape, T, tube, tubeCurve, type Pt, type Ramp } from '../core';
import { archShape, bookRow, bottle, box, candle, chain, cloth, column, flame, foliage, gear, gem, hangingVine, inlay, mossPatch, recess, root, skull, tone } from '../props/parts';
import { layFloor, slabs, voronoi, scales, octagons, type FloorSpec } from './floor';
import { kitOf, type ArenaKit } from './kit';
import { tomatoBanner } from './overlays';

export const WALL_W = 32, WALL_CAP = 16, WALL_FACE = 40, WALL_H = WALL_CAP + WALL_FACE;

/** 벽 램프를 바닥 생성기의 9단 톤으로 */
function wallKit(k: ArenaKit): ArenaKit {
  const w = k.wall;
  return { ...k, tone: [w[0], mix(w[0], w[1], 0.6), w[1], mix(w[1], w[2], 0.55), w[2], mix(w[2], w[3], 0.4), w[3], mix(w[3], w[4], 0.5), w[4]] };
}
const BRICK: FloorSpec = { edges: 'shared', pattern: slabs(8, [[2, 1, 4], [1, 1, 1], [3, 1, 1]]), spread: [[0, 5], [1, 2], [-1, 2]], grout: 1, deep: 0, worn: 0.4, pits: 8, stain: 0.6 };
const BIG: FloorSpec = { edges: 'shared', pattern: slabs(8, [[2, 2, 3], [3, 2, 2], [2, 1, 2], [4, 2, 1]]), spread: [[0, 5], [1, 2], [-1, 2]], grout: 1, deep: 0, worn: 0.4, pits: 6, cracks: 1, stain: 0.6 };
const FACES: Readonly<Record<string, FloorSpec>> = {
  forge: { ...BIG, pits: 9 }, ice: { ...BIG, worn: 0.2, stain: 0.66, pits: 2 }, desert: { ...BIG, worn: 0.7 }, crystal: { ...BRICK, pattern: voronoi(10, 0.7) }, forest: { ...BRICK, pattern: voronoi(9, 0.8, { sy: 0.8 }) },
  brass: { ...BIG, pattern: slabs(8, [[4, 1, 2], [2, 1, 2], [2, 2, 1]]), pits: 3, hi: 2 }, gothic: { ...BRICK, pattern: slabs(8, [[2, 2, 3], [1, 2, 2], [2, 1, 1]]) }, sky: { ...BIG, worn: 0.5, pits: 3 }, coral: { ...BRICK, pattern: scales(16), pits: 2 },
  storm: { ...BIG, pattern: slabs(8, [[4, 2, 2], [2, 2, 2], [4, 1, 1]]) }, crypt: BRICK, rift: { ...BIG, pattern: voronoi(11, 1, { taxi: true, sy: 1.5 }), hi: 2, pits: 1 }, library: { ...BIG, pattern: slabs(8, [[1, 5, 2]]), pits: 1, stain: 0.7 }, astral: { ...BIG, pattern: octagons(16, 4), kind: [4, 6] }, alchemy: { ...BRICK, pattern: slabs(8, [[1, 1, 1], [2, 1, 2]]) },
};

/** 윗면: 앞면보다 밝은 돌. 안쪽 가장자리(lip)에 빛 한 줄과 그늘 */
function capFill(b: PixelBuf, k: ArenaKit, x: number, y: number, w: number, h: number, vertical: boolean, seed: number): void {
  const r = k.wall;
  noteRamp(b, r);
  const MID = mix(r[3], r[4], 0.45);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const a = vertical ? j : i, c = vertical ? i : j, seg = Math.floor(a / 16), m = a % 16, cl = vertical ? w : h;
    let v = MID;
    if (m === 15) v = tone(r, 2); else if (m === 0 && c > 1) v = tone(r, 4);
    if (c === 0) v = tone(r, 1); else if (c === 1) v = tone(r, 2);
    if (c === cl - 1) v = tone(r, 5); else if (c === cl - 2) v = tone(r, 4);
    else if (c > 2 && c < cl - 3 && m > 1 && m < 14 && hash2((x + i) >> 1, y + j, seed + 2 + seg) < 0.035) v = tone(r, 3);
    setPx(b, x + i, y + j, v);
  }
}

type Motif = (b: PixelBuf, k: ArenaKit) => void;
const niche = (b: PixelBuf, k: ArenaKit, x: number, by: number, w: number, h: number, pointed = false, dark = k.wall[0]): void => {
  const outer = archShape(x - 2, by + 1, w + 4, h + 3, pointed);
  paint(b, outer, (px, py) => tone(k.wall, px < x ? 5 : py < by - h * 0.6 ? 5 : 3));
  paint(b, shape.sub(outer, shape.move(outer, -1, -1)), tone(k.wall, 2));
  recess(b, archShape(x, by, w, h, pointed), dark, mix(dark, k.wall[1], 0.3));
};
const pilaster = (b: PixelBuf, k: ArenaKit, x: number, w: number, r: Ramp = k.wall): void => {
  shade(b, shape.rect(x, 20, w, 30), r, form.column(x, w), { gloss: 0.2, bias: 0.06 });
  for (let i = 2; i < w - 2; i += 3) stepTones(b, shape.rect(x + i, 24, 1, 24), -1);
  box(b, x - 2, 14, w + 4, 8, 3, r); box(b, x - 1, 21, w + 2, 3, 1, r); box(b, x - 1, 47, w + 2, 3, 1, r); box(b, x - 2, 49, w + 4, 7, 2, r);
  for (let y = 18; y < 55; y++) stepTones(b, shape.rect(x + w + (y > 47 || y < 24 ? 2 : 0), y, 1, 1), -1);
};

const MOTIFS: Readonly<Record<string, readonly [Motif, Motif]>> = {
  forge: [
    (b, k) => { niche(b, k, 8, 52, 16, 24); const f = k.acc[0]; paint(b, archShape(9, 52, 14, 22), (x, y) => mix(k.wall[0], f[T.SHADE], Math.max(0, (y - 32) / 26))); flame(b, 16, 52, 11, 15, 0.2, RAMPS.fire); for (let x = 10; x < 24; x += 4) rect(b, x, 31, 1, 21, k.wall[0]); rect(b, 8, 40, 16, 1, k.wall[0]); rect(b, 8, 51, 16, 2, tone(RAMPS.darkIron, 3)); rect(b, 8, 51, 16, 1, tone(RAMPS.darkIron, 5)); },
    (b, k) => { pilaster(b, k, 10, 12, RAMPS.darkIron); for (const y of [28, 40]) { rect(b, 8, y, 16, 3, tone(k.acc[1], 2)); rect(b, 8, y, 16, 1, tone(k.acc[1], 3)); for (const x of [10, 15, 20]) { setPx(b, x, y, tone(k.acc[1], 5)); setPx(b, x + 1, y + 1, tone(k.acc[1], 1)); } } },
  ],
  ice: [
    (b, k) => { niche(b, k, 8, 52, 16, 32, true, mix(k.acc[1][2], k.wall[1], 0.5)); paint(b, archShape(9, 52, 14, 30, true), (x, y) => { const s = (x + y) % 11; return s < 3 ? tone(k.acc[1], 4) : s === 4 ? tone(k.acc[0], 4) : tone(k.acc[1], y > 40 ? 2 : 3); }); rect(b, 15, 24, 2, 28, tone(k.wall, 5)); rect(b, 9, 37, 14, 2, tone(k.wall, 4)); },
    (b, k) => pilaster(b, k, 11, 10),
  ],
  desert: [
    (b, k) => { const g = k.acc[0]; inlay(b, shape.star(16, 36, 11, 7, 12), k.wall, 3, k.wall[0]); inlay(b, shape.ellipse(16, 36, 6, 6), g, 3, k.wall[0]); dot(b, 13, 35, g[1]); dot(b, 18, 35, g[1]); rect(b, 14, 38, 4, 1, g[1]); dot(b, 13, 33, g[5]); dot(b, 14, 32, g[5]); rect(b, 4, 50, 24, 2, tone(k.acc[1], 3)); rect(b, 4, 50, 24, 1, tone(k.acc[1], 4)); },
    (b, k) => { pilaster(b, k, 9, 14); const a = k.acc[2], t = k.acc[1]; for (let i = 0; i < 4; i++) { const y = 26 + i * 5; if (i % 2) { rect(b, 12, y, 8, 2, tone(a, 2)); rect(b, 12, y, 8, 1, tone(a, 3)); } else { poly(b, [[12, y + 3], [16, y - 1], [20, y + 3]], tone(t, 2)); } } },
  ],
  crystal: [
    (b, k) => { const a = k.acc[0]; ellipse(b, 16, 53, 13, 4, tone(k.wall, 1)); gem(b, 9, 54, 6, 18, -5, a); gem(b, 23, 54, 6, 15, 5, a); gem(b, 14, 55, 8, 27, -1, a); gem(b, 19, 55, 6, 17, 3, a); },
    (b, k) => { niche(b, k, 9, 46, 14, 20, true); for (const [x, h] of [[11, 7], [15, 10], [19, 6]]) candle(b, x, 46, h, x * 0.1, { fire: k.acc[0] }); box(b, 7, 46, 18, 4, 1, k.wall); },
  ],
  forest: [
    (b) => { const g = RAMPS.moss; for (const [x, l] of [[4, 20], [10, 30], [17, 16], [22, 34], [28, 22]]) hangingVine(b, x, 12, l, g, x); foliage(b, 8, 15, 8, 4, g, 3, 3); foliage(b, 24, 14, 8, 4, g, 5, 3); },
    (b) => { const w = RAMPS.earth; root(b, [[6, 16], [14, 26], [8, 40], [2, 56]], 5, 8, w, 2); root(b, [[26, 16], [18, 28], [24, 42], [29, 56]], 4, 7, w, 3); root(b, [[10, 30], [18, 36], [22, 44]], 3, 3, w, 4); mossPatch(b, 2, 22, 28, 34, RAMPS.moss, 4, 0.62); },
  ],
  brass: [
    (b, k) => { niche(b, k, 5, 52, 22, 30, false); gear(b, 13, 38, 9.5, 10, 0.1, k.acc[1], { spokes: 4, holeInk: k.wall[0] }); gear(b, 22, 47, 6, 8, 0.2, k.acc[0], {}); rect(b, 4, 52, 24, 3, tone(k.wall, 4)); },
    (b, k) => { for (const [x, w, r] of [[5, 7, k.acc[1]], [14, 5, k.acc[0]], [21, 7, k.acc[1]]] as const) { shade(b, shape.rect(x, 16, w, 40), r, form.column(x, w), { metal: true }); for (const y of [22, 40]) { shade(b, shape.rect(x - 1, y, w + 2, 4), r, form.column(x - 1, w + 2), { metal: true }); rect(b, x - 1, y + 3, w + 2, 1, tone(r, 1)); } } },
  ],
  gothic: [
    (b, k) => { niche(b, k, 7, 52, 18, 34, true); const cs = [k.acc[0], RAMPS.clothPurple, RAMPS.clothBlue, k.acc[1]]; paint(b, archShape(8, 51, 16, 32, true), (x, y) => { const i = Math.floor((x + y) / 6), j = Math.floor((x - y + 200) / 6); if ((x + y) % 6 === 0 || (x - y + 198) % 6 === 0) return k.wall[0]; return tone(cs[Math.floor(hash2(i, j, 3) * 3.4)], 3 + (hash2(j, i, 2) < 0.4 ? 1 : 0)); }); inlay(b, shape.ellipse(16, 28, 4, 4), k.acc[0], 4); rect(b, 15, 33, 2, 19, k.wall[0]); },
    (b, k) => { pilaster(b, k, 11, 10); candle(b, 14, 34, 6, 0.3, { fire: k.acc[0] }); box(b, 10, 34, 12, 3, 1, RAMPS.bronze); },
  ],
  sky: [
    (b, k) => { cloth(b, 9, 20, 14, 30, k.acc[0], { end: 'swallow', trim: k.acc[1] }); rect(b, 7, 18, 18, 2, tone(RAMPS.gold, 3)); rect(b, 7, 18, 18, 1, tone(RAMPS.gold, 4)); inlay(b, shape.star(16, 32, 5, 2, 4), k.acc[1], 4); },
    (b, k) => pilaster(b, k, 10, 12),
  ],
  coral: [
    (b, k) => { const c = k.acc[0]; for (const [p, w] of [[[[16, 56], [14, 44], [6, 40], [5, 28]], 4], [[[16, 56], [18, 46], [26, 40], [27, 30]], 4], [[[16, 56], [16, 44], [14, 34], [16, 24]], 5]] as const) root(b, p as never, w, 2.2, c, 2); for (const [x, y] of [[5, 28], [27, 30], [16, 24], [9, 36], [23, 38]]) ball(b, x, y, 2.4, 2.2, c); },
    (b, k) => { const p = k.acc[1]; for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) * (Math.PI / 7); poly(b, [[16, 46], [16 + Math.cos(a - 0.24) * 13, 44 + Math.sin(a - 0.24) * 16], [16 + Math.cos(a) * 14, 44 + Math.sin(a) * 18], [16 + Math.cos(a + 0.24) * 13, 44 + Math.sin(a + 0.24) * 16]], tone(p, i % 2 ? 3 : 4)); } noteRamp(b, p); line(b, 16, 45, 16, 30, tone(p, 2)); ball(b, 16, 44, 4, 3.4, RAMPS.clothWhite, { gloss: 1 }); rect(b, 6, 48, 20, 3, tone(k.wall, 3)); rect(b, 6, 48, 20, 1, tone(k.wall, 4)); },
  ],
  storm: [
    (b, k) => { const c = k.acc[2]; pilaster(b, k, 12, 8, c); for (let y = 24; y < 47; y += 4) { rect(b, 9, y, 14, 2, tone(c, 3)); rect(b, 9, y, 14, 1, tone(c, 4)); rect(b, 21, y, 2, 2, tone(c, 2)); } ball(b, 16, 16, 5, 5, k.acc[0], { gloss: 1 }); },
    (b, k) => { niche(b, k, 8, 48, 16, 26); const y = k.acc[0]; inlay(b, shape.poly([[18, 24], [11, 37], [15, 37], [12, 47], [21, 33], [17, 33], [20, 24]]), y, 4, k.wall[0]); box(b, 6, 48, 20, 4, 1, k.wall); },
  ],
  crypt: [
    (b, k) => { rect(b, 2, 24, 28, 28, k.wall[0]); for (let j = 0; j < 3; j++) { for (let i = 0; i < 3; i++) skull(b, 2 + i * 10, 25 + j * 9, false, k.wall[0]); rect(b, 1, 33 + j * 9, 30, 1, tone(k.wall, 4)); } rect(b, 1, 22, 30, 2, tone(k.wall, 4)); rect(b, 1, 23, 30, 1, tone(k.wall, 2)); },
    (b, k) => { pilaster(b, k, 11, 10); skull(b, 10, 26, true, k.acc[1][3]); },
  ],
  rift: [
    (b, k) => { const a = k.acc[0]; for (const [x, w, h] of [[5, 8, 26], [26, 8, 30], [12, 9, 38], [20, 8, 22]]) gem(b, x, 56, w, h, x < 16 ? -2 : 2, k.wall); line(b, 12, 50, 13, 30, tone(a, 4)); line(b, 13, 30, 11, 24, tone(a, 3)); },
    (b, k) => { const a = k.acc[0], s = strokeShape([[10, 20], [22, 28], [10, 40], [18, 54]], 2, 6); paint(b, s, tone(a, 2)); paint(b, strokeShape([[10, 21], [22, 28], [10, 40], [18, 54]], 1, 4), tone(a, 3)); paint(b, strokeShape([[11, 23], [21, 29], [11, 40], [18, 53]], 0.8, 2), tone(k.acc[1], 5)); },
  ],
  library: [
    (b, k) => shelf(b, k, 3), (b, k) => shelf(b, k, 9),
  ],
  astral: [
    (b, k) => { niche(b, k, 7, 52, 18, 34, false, mix(k.void, k.wall[1], 0.4)); const g = k.acc[0]; for (const [x, y, z] of [[11, 30, 0], [19, 27, 1], [14, 39, 1], [21, 42, 0], [12, 47, 0]]) { dot(b, x, y, g[5]); if (z) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(b, x + i, y + j, g[3]); } line(b, 11, 30, 19, 27, alpha(g[3], 0.6)); line(b, 19, 27, 14, 39, alpha(g[3], 0.6)); line(b, 14, 39, 21, 42, alpha(g[3], 0.6)); },
    (b, k) => { pilaster(b, k, 10, 12); const g = k.acc[0]; paint(b, shape.sub(shape.ellipse(16, 34, 5, 5), shape.ellipse(18.4, 33, 4.2, 4.2)), tone(g, 4)); dot(b, 19, 34, g[5]); },
  ],
  alchemy: [
    (b, k) => { niche(b, k, 4, 52, 24, 32); for (const y of [33, 51]) { rect(b, 4, y, 24, 2, tone(RAMPS.wood, 3)); rect(b, 4, y, 24, 1, tone(RAMPS.wood, 4)); } bottle(b, 9, 51, 'flask', k.acc[0]); bottle(b, 17, 51, 'jar', k.acc[1], 0.9); bottle(b, 24, 51, 'tube', k.acc[2]); bottle(b, 9, 33, 'tube', k.acc[2], 0.8); bottle(b, 15, 33, 'tube', k.acc[0], 0.9); bottle(b, 22, 33, 'jar', k.acc[1], 0.7); },
    (b) => { const c = RAMPS.copper; for (const [x, w] of [[6, 6], [20, 6]]) { shade(b, shape.rect(x, 16, w, 40), c, form.column(x, w), { metal: true }); for (const y of [26, 42]) { shade(b, shape.rect(x - 1, y, w + 2, 3), c, form.column(x - 1, w + 2), { metal: true }); } } shade(b, shape.rect(10, 33, 12, 5), c, form.barrel(33, 5), { metal: true }); ball(b, 16, 35, 5, 5, RAMPS.bone, { gloss: 0.4 }); line(b, 16, 35, 18, 32, M('red2')); dot(b, 16, 35, M('umber')); },
  ],
};
/** 따로 그려 외곽선을 두른 뒤 벽에 붙인다(돋을새김이 벽돌과 섞이지 않게). 오른쪽 아래로 1px 그늘이 진다 */
function relief(b: PixelBuf, k: ArenaKit, draw: (t: PixelBuf) => void, line0: number = k.wall[0]): void {
  const t = createBuf(WALL_W, WALL_H);
  draw(t);
  outline(t, { color: line0 });
  const on = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < WALL_W && y < WALL_H && t.data[(y * WALL_W + x) * 4 + 3] > 127;
  for (let y = 1; y < WALL_H; y++) for (let x = 1; x < WALL_W; x++) if (on(x - 1, y - 1) && !on(x, y)) stepTones(b, shape.rect(x, y, 1, 1), -1);
  blit(b, t, 0, 0);
}
/** 변형 0: 생태계마다 다른 벽 장식. 토마토 깃발은 변형 1만 쓴다 */
const ACCENTS: Readonly<Record<string, Motif>> = {
  // 가지 아치: 두 가지가 밑동에서 휘어 올라 위에서 엉키고, 아치 안은 그늘, 위에 잎 갓
  forest: (b, k) => {
    recess(b, archShape(8, 51, 16, 27), mix(k.wall[0], M('pine'), 0.35), k.wall[1]);
    relief(b, k, (t) => {
      const w = RAMPS.wood;
      root(t, [[4, 55], [4, 40], [8, 27], [18, 20]], 5, 2.2, w, 1);
      root(t, [[28, 55], [28, 41], [24, 28], [13, 21]], 4.4, 2, w, 2);
      root(t, [[5, 36], [2, 31], [1, 27]], 2.2, 1, w, 3);
      root(t, [[27, 44], [30, 40]], 2, 1, w, 4);
      foliage(t, 16, 19, 10, 4.2, RAMPS.leaf, 7, 2.8);
      foliage(t, 4, 27, 3.6, 2.6, RAMPS.leaf, 3, 2.2); foliage(t, 29, 38, 3.2, 2.4, RAMPS.leaf, 5, 2.2);
    }, M('umber'));
  },
  // 가고일 돋을새김: 받침돌 위 뿔 달린 머리, 붉게 빛나는 눈, 송곳니 입. 입 아래로 물 자국
  gothic: (b, k) => {
    const s = k.wall, eye = k.acc[0];
    for (let y = 44; y < 52; y++) setPx(b, 16 + (y % 3 === 0 ? 1 : 0), y, tone(s, 1));
    relief(b, k, (t) => {
      poly(t, [[11, 41], [21, 41], [18, 47], [14, 47]], tone(s, 3)); rect(t, 11, 41, 10, 1, tone(s, 5)); rect(t, 18, 42, 3, 4, tone(s, 2));
      for (const d of [-1, 1]) { const x = 16 + d * 5; poly(t, [[x - d * 2, 28], [x + d * 3, 19], [x + d * 1, 29]], tone(s, d < 0 ? 4 : 2)); setPx(t, x + d * 3, 19, tone(s, 5)); }
      ball(t, 16, 31, 7.5, 6.5, s, { gloss: 0.4, bias: 0.12 });
      stepTones(t, shape.ellipse(16, 28, 6, 1.2), -1);
      ball(t, 16, 35, 4.6, 3, s, { gloss: 0.4, bias: 0.05 });
      for (const x of [12, 18]) { rect(t, x, 29, 3, 2, M('wine')); rect(t, x + (x < 16 ? 1 : 0), 29, 2, 1, eye[4]); }
      rect(t, 12, 38, 9, 3, mix(k.wall[0], M('ink'), 0.4)); for (const x of [12, 14, 18, 20]) setPx(t, x, 38, M('bone3')); setPx(t, 13, 40, M('bone2')); setPx(t, 19, 40, M('bone2'));
      for (const [x, y] of [[13, 33], [19, 33]]) setPx(t, x, y, tone(s, 1));
    });
  },
  // 사슬 도르래: 쇠 들보에 매단 도르래, 두 가닥 사슬 끝에 갈고리와 달군 쇳물 바가지
  forge: (b, k) => relief(b, k, (t) => {
    const iron = RAMPS.darkIron, ir = RAMPS.iron;
    box(t, 1, 18, 30, 5, 2, iron, { seed: 2 }); for (const x of [4, 15, 27]) { setPx(t, x, 21, tone(iron, 5)); setPx(t, x + 1, 22, tone(iron, 1)); }
    rect(t, 15, 23, 2, 3, tone(iron, 2));
    const wheel = shape.sub(shape.ellipse(16, 29, 4.5, 4.5), shape.ellipse(16, 29, 1.4, 1.4));
    shade(t, wheel, ir, form.sphere(15, 28, 4.5, 4.5), { gloss: 0.5 }); setPx(t, 16, 29, tone(iron, 1));
    chain(t, 12, 29, 15, ir); chain(t, 21, 29, 9, ir);
    tubeCurve(t, [[12, 44], [12, 49], [16, 49], [16, 46]], 2.2, 1.6, ir, { gloss: 0.6 });
    const pot = shape.poly([[17, 38], [26, 38], [25, 45], [18, 45]]);
    shade(t, pot, iron, form.column(17, 9), { gloss: 0.3 });
    rect(t, 18, 38, 8, 2, k.acc[0][4]); rect(t, 19, 38, 5, 1, k.acc[1][5]); setPx(t, 24, 37, k.acc[0][3]);
  }),
  // 벽감 관: 돌 상인방 아래 깊은 벽감, 그 안에 선 육각 관. 뚜껑에 청동 띠와 토마토 꼭지 문양
  crypt: (b, k) => {
    const s = k.wall;
    recess(b, shape.rect(7, 21, 18, 31), mix(k.void, k.wall[0], 0.45), tone(s, 1));
    relief(b, k, (t) => {
      box(t, 5, 17, 22, 5, 2, s, { seed: 4 }); rect(t, 5, 22, 2, 30, tone(s, 4)); rect(t, 25, 22, 2, 30, tone(s, 2));
      const coffin = shape.poly([[12, 23], [20, 23], [23, 29], [21, 51], [11, 51], [9, 29]]);
      shade(t, coffin, RAMPS.darkLeather, form.bevel(coffin, WALL_W, WALL_H, 2.2), { gloss: 0.2 });
      const lid = shape.poly([[13, 25], [19, 25], [21, 30], [19.5, 49], [12.5, 49], [11, 30]]);
      stepTones(t, lid, 1, { ramps: [RAMPS.darkLeather] });
      for (const y of [31, 44]) { rect(t, 11, y, 11, 1, tone(RAMPS.bronze, 4)); rect(t, 11, y + 1, 11, 1, tone(RAMPS.bronze, 2)); }
      for (const [x, y] of [[15, 36], [17, 36], [16, 35], [14, 37], [18, 37], [16, 37], [16, 38], [16, 39]]) setPx(t, x, y, tone(RAMPS.bronze, y < 37 ? 5 : 3));
    });
  },
  // 얼어붙은 물줄기: 윗단에서 흘러내리다 굳은 얼음, 끝에 고드름 술
  ice: (b, k) => relief(b, k, (t) => {
    const flow = (x: number, y: number): boolean => y >= 15 && y < 50 + Math.round(Math.sin(x * 1.7) * 2) && Math.abs(x - 16 - Math.sin(y * 0.28) * 1.5) < 3.5 + (y - 15) * 0.13;
    shade(t, flow, RAMPS.ice, form.column(10, 12), { gloss: 0.7 });
    for (const [x0, y0, l] of [[14, 20, 12], [17, 30, 10], [13, 38, 8]]) for (let j = 0; j < l; j++) setPx(t, Math.round(x0 + Math.sin((y0 + j) * 0.28) * 1.5), y0 + j, M('frost'));
    ellipse(t, 16, 51, 8, 1.6, tone(RAMPS.ice, 3)); rect(t, 11, 50, 7, 1, M('frost'));
  }),
  // 사암 띠 부조: 해와 토마토 문양이 번갈아 도는 띠, 아래에 금 간 항아리
  desert: (b, k) => {
    const s = k.wall, g = k.acc[0], r = RAMPS.tomato;
    rect(b, 0, 24, 32, 10, tone(s, 2)); rect(b, 0, 24, 32, 1, tone(s, 5)); rect(b, 0, 25, 32, 1, tone(s, 4)); rect(b, 0, 33, 32, 1, k.wall[0]);
    for (let i = 0; i < 4; i++) {
      const cx = 4 + i * 8;
      if (i % 2) { inlay(b, shape.ellipse(cx, 29, 2.6, 2.6), g, 3, k.wall[0]); for (const [dx, dy] of [[-3.6, 0], [3.6, 0], [0, -3.2], [0, 3.2]]) dot(b, cx + dx - 0.5, 29 + dy - 0.5, tone(g, 4)); }
      else { inlay(b, shape.ellipse(cx, 29.5, 2.8, 2.4), r, 3, k.wall[0]); dot(b, cx - 1, 27, tone(RAMPS.leaf, 4)); dot(b, cx, 26.5, tone(RAMPS.leaf, 3)); }
    }
    relief(b, k, (t) => { const jar = shape.union(shape.ellipse(16, 44, 6, 6), shape.rect(13, 36, 6, 3)); shade(t, jar, RAMPS.copper, form.sphere(15, 43, 6.5, 6.5), { gloss: 0.3 }); rect(t, 12, 36, 8, 1, tone(RAMPS.copper, 4)); line(t, 18, 40, 20, 46, tone(RAMPS.copper, 1)); line(t, 20, 46, 19, 49, tone(RAMPS.copper, 1)); });
  },
  // 수정 맥: 벽을 비스듬히 가르는 빛나는 수정 줄기와 밑동의 수정 무리
  crystal: (b, k) => {
    const a = k.acc[0], path: readonly Pt[] = [[3, 18], [12, 26], [9, 34], [20, 42], [27, 52]], vein = strokeShape(path, 3, 2);
    paint(b, shape.move(vein, 1, 1), k.wall[0]); paint(b, vein, tone(a, 3)); paint(b, strokeShape(path, 1, 0.8), tone(a, 5));
    relief(b, k, (t) => { gem(t, 22, 52, 5, 13, 2, a); gem(t, 27, 52, 4, 9, 4, a); gem(t, 6, 30, 4, 8, -3, a); });
  },
  // 관과 밸브: 굵은 구리관이 내려와 오른쪽으로 꺾이고, 붉은 밸브 바퀴가 달렸다
  brass: (b, k) => relief(b, k, (t) => {
    const c = RAMPS.copper;
    shade(t, shape.rect(9, 15, 7, 31), c, form.column(9, 7), { metal: true });
    shade(t, shape.rect(9, 39, 23, 7), c, form.barrel(39, 7), { metal: true });
    for (const [x, y, w, h] of [[7, 22, 11, 3], [24, 37, 3, 11]] as const) shade(t, shape.rect(x, y, w, h), k.acc[1], w > h ? form.column(x, w) : form.barrel(y, h), { metal: true });
    // 밸브 바퀴: 붉은 고리와 십자 살, 가운데 금 축
    const wheel = shape.union(shape.ring(12.5, 31, 3.4, 5), shape.rect(12, 26.5, 1, 9), shape.rect(8, 30.5, 9, 1));
    shade(t, wheel, RAMPS.clothRed, form.sphere(11.5, 30, 5.5, 5.5), { gloss: 0.6, tidy: false });
    ball(t, 12.5, 31, 1.6, 1.6, RAMPS.gold, { gloss: 1 });
  }),
  // 둥근 창: 금테 안에 맑은 하늘과 구름, 십자 창살
  sky: (b, k) => {
    const sky = shape.ellipse(16, 33, 9, 9);
    paint(b, sky, (_x, y) => (y < 30 ? M('blue3') : M('blue4')));
    ellipse(b, 13, 37, 5, 2.2, M('cream')); ellipse(b, 19, 36, 3.6, 2, M('frost')); ellipse(b, 12, 38, 3.4, 1.4, M('frost'));
    relief(b, k, (t) => { const rim = shape.sub(shape.ellipse(16, 33, 11, 11), sky); shade(t, rim, RAMPS.gold, form.sphere(15, 32, 11, 11), { metal: true }); rect(t, 15, 23, 2, 20, tone(RAMPS.gold, 3)); rect(t, 6, 32, 20, 2, tone(RAMPS.gold, 3)); rect(t, 15, 23, 1, 20, tone(RAMPS.gold, 4)); rect(t, 6, 32, 20, 1, tone(RAMPS.gold, 4)); });
  },
  // 잠긴 둥근 창: 놋쇠 테 안에 물빛, 작은 물고기 그림자와 거품
  coral: (b, k) => {
    const win = shape.ellipse(16, 33, 8, 8);
    paint(b, win, (_x, y) => (y < 29 ? M('teal3') : y < 36 ? M('teal2') : M('teal1')));
    for (const [x, y] of [[11, 29], [12, 31], [20, 27]]) dot(b, x, y, M('frost'));
    poly(b, [[14, 35], [19, 33], [21, 35], [19, 37]], M('navy')); poly(b, [[13, 33], [14, 35], [13, 37]], M('navy'));
    relief(b, k, (t) => { const rim = shape.sub(shape.ellipse(16, 33, 11, 11), win); shade(t, rim, RAMPS.bronze, form.sphere(15, 32, 11, 11), { metal: true }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; dot(t, 16 + Math.cos(a) * 9.6 - 0.5, 33 + Math.sin(a) * 9.6 - 0.5, tone(RAMPS.bronze, 5)); } });
  },
  // 구리 전선과 애자: 처진 전선이 하얀 애자 사이에 걸리고, 그 아래 벼락 그을음과 불꽃
  storm: (b, k) => {
    const y = k.acc[0];
    for (const [x0, y0, x1, y1] of [[17, 32, 13, 38], [13, 38, 18, 42], [18, 42, 14, 50]]) line(b, x0, y0, x1, y1, mix(k.wall[0], M('ink'), 0.3), { w: 2 });
    relief(b, k, (t) => {
      tubeCurve(t, [[0, 25], [8, 30], [24, 30], [32, 25]], 2, 2, RAMPS.copper, { metal: true });
      for (const x of [6, 26]) { tube(t, x, 22, x, 27, 1.6, 1.6, RAMPS.bone, { gloss: 0.8 }); ball(t, x, 22, 2.2, 1.4, RAMPS.bone, { gloss: 0.8 }); }
      for (const [px, py] of [[16, 31], [18, 33], [15, 34]]) setPx(t, px, py, y[5]);
      setPx(t, 17, 32, y[4]);
    });
  },
  // 균열: 벽을 세로로 찢은 틈 속에서 빛이 새고, 부서진 조각이 떠 있다
  rift: (b, k) => {
    const a = k.acc[0], crack = shape.poly([[15, 17], [18, 24], [16, 30], [20, 37], [17, 44], [19, 52], [13, 52], [14, 44], [11, 37], [14, 30], [12, 24]]);
    paint(b, shape.move(crack, -1, 0), k.wall[0]); paint(b, crack, tone(a, 2)); paint(b, shape.and(crack, shape.move(crack, 1, 0), shape.move(crack, -1, 0)), tone(a, 4));
    paint(b, shape.and(crack, shape.move(crack, 2, 0), shape.move(crack, -2, 0)), tone(k.acc[1], 5));
    relief(b, k, (t) => { gem(t, 6, 30, 4, 7, -2, RAMPS.obsidian); gem(t, 26, 24, 3, 6, 3, RAMPS.obsidian); gem(t, 25, 42, 4, 6, 1, RAMPS.obsidian); });
  },
  // 액자 초상: 금테 안에 왕관 쓴 토마토 초상
  library: (b, k) => relief(b, k, (t) => {
    box(t, 7, 18, 18, 28, 0, RAMPS.gold, { face: 'panel' });
    rect(t, 9, 20, 14, 24, M('plum1')); rect(t, 9, 36, 14, 8, mix(M('plum1'), M('wine'), 0.5));
    ball(t, 16, 33, 5.5, 5, RAMPS.tomato, { gloss: 0.6 });
    for (const [x, y] of [[14, 32], [18, 32]]) setPx(t, x, y, M('gold4'));
    rect(t, 14, 35, 5, 1, M('wine'));
    poly(t, [[12, 28], [12, 24], [14, 26], [16, 23], [18, 26], [20, 24], [20, 28]], tone(RAMPS.gold, 4)); rect(t, 12, 27, 9, 1, tone(RAMPS.gold, 2));
  }),
  // 초승달 부조: 별빛 고리를 두른 초승달
  astral: (b, k) => {
    const g = k.acc[0];
    paint(b, shape.ring(16, 33, 11, 12, 0.9), alpha(g[3], 0.7));
    relief(b, k, (t) => { inlay(t, shape.sub(shape.ellipse(16, 33, 8, 8), shape.ellipse(19.5, 31, 7, 7)), g, 3); for (const [x, y] of [[24, 26], [22, 41], [7, 40]]) { setPx(t, x, y, g[5]); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) setPx(t, x + i, y + j, g[3]); } });
  },
  // 말린 약초: 나무 막대에 약초 묶음 셋
  alchemy: (b, k) => relief(b, k, (t) => {
    tube(t, 3, 20, 29, 20, 1.3, 1.3, RAMPS.wood, { gloss: 0.3 });
    for (const [x, r, l] of [[8, RAMPS.leaf, 14], [16, RAMPS.vine, 18], [24, RAMPS.moss, 12]] as const) {
      const bundle = shape.poly([[x - 1, 22], [x + 1, 22], [x + 4, 22 + l], [x - 4, 22 + l]]);
      shade(t, bundle, r, form.column(x - 4, 8), { gloss: 0 });
      for (let j = 24; j < 22 + l; j += 3) setPx(t, x + ((j / 3) % 2 ? 1 : -1), j, tone(r, 2));
      rect(t, x - 1, 23, 3, 1, tone(RAMPS.bronze, 4));
    }
  }),
};
function shelf(b: PixelBuf, k: ArenaKit, seed: number): void {
  const w = k.wall;
  noteRamp(b, w);
  rect(b, 0, 16, 32, 40, tone(w, 1)); rect(b, 0, 16, 32, 2, tone(w, 3)); rect(b, 0, 16, 32, 1, tone(w, 5));
  for (let j = 0; j < 3; j++) { const y = 18 + j * 12; bookRow(b, 2, y + 1, 28, 9, seed + j * 7); rect(b, 0, y + 10, 32, 2, tone(w, 3)); rect(b, 0, y + 10, 32, 1, tone(w, 4)); }
  for (const x of [0, 30]) { rect(b, x, 18, 2, 38, tone(w, 3)); rect(b, x, 18, 1, 38, tone(w, 4)); }
  rect(b, 0, 54, 32, 2, tone(w, 2));
}

/** 윗면 앞턱에 매달린 것(눈·덩굴·모래·이끼) */
function drape(b: PixelBuf, k: ArenaKit, seed: number): void {
  if (k.set === 'ice') for (let x = 0; x < 32; x++) { const d = 2 + Math.round(1.6 * Math.sin(x * 0.4) + hash2(x >> 2, 3, 1) * 3); for (let j = 0; j < d; j++) setPx(b, x, 14 + j, j < d - 1 ? M('frost') : tone(k.acc[0], 2)); if (x % 5 === 2) { const l = 2 + Math.floor(hash2(x, seed, 4) * 6); for (let j = 0; j < l; j++) setPx(b, x, 14 + d + j, j < l - 1 ? tone(k.acc[1], 4) : M('frost')); } }
  if (k.set === 'forest') { for (let x = 1; x < 32; x += 3) if (hash2(x, seed, 8) < 0.6) hangingVine(b, x, 14, 4 + Math.floor(hash2(x, seed, 9) * 12), RAMPS.moss, x); mossPatch(b, 0, 0, 32, 18, RAMPS.moss, seed + 2, 0.42); }
  if (k.set === 'desert') for (let x = 0; x < 32; x++) { const d = Math.round(1.5 + 1.5 * Math.sin(x * 0.39 + 1) + hash2(x >> 1, seed, 3)); for (let j = -3; j < d; j++) if (hash2(x, j, seed) < 0.9) setPx(b, x, 15 + j, k.tone[j === d - 1 ? 5 : 7]); }
  if (k.set === 'sky' || k.set === 'storm' || k.set === 'crypt') mossPatch(b, 0, 8, 32, 14, k.set === 'storm' ? RAMPS.clothTeal : RAMPS.moss, seed + 5, 0.68);
  if (k.set === 'coral') for (let x = 2; x < 32; x += 5) if (hash2(x, seed, 2) < 0.6) { hangingVine(b, x, 15, 6 + Math.floor(hash2(x, seed, 3) * 10), RAMPS.moss, x); }
  if (k.set === 'gothic') for (let x = 4; x < 32; x += 8) { rect(b, x - 1, 11, 3, 4, tone(k.wall, 5)); poly(b, [[x - 2, 11], [x + 0.5, 3], [x + 3, 11]], tone(k.wall, 4)); rect(b, x + 1, 6, 1, 9, tone(k.wall, 2)); }
  if (k.set === 'brass') for (let x = 2; x < 32; x += 6) { dot(b, x, 13, tone(k.wall, 5)); dot(b, x + 1, 14, tone(k.wall, 1)); }
  if (k.set === 'forge' && seed % 2) chain(b, 5 + (seed % 3) * 9, 16, 14);
  if (k.set === 'crystal' && seed % 2 === 0) { const x = 6 + (seed % 5) * 5; for (const [dx, h] of [[-3, 6], [3, 5], [0, 9]]) { poly(b, [[x + dx - 2, 15], [x + dx + 2, 15], [x + dx, 15 + h]], tone(k.acc[0], 3)); line(b, x + dx - 1, 16, x + dx, 15 + h - 2, tone(k.acc[0], 5)); } }
}

/* ───────────── 생태계마다 다른 벽면과 윗단 실루엣 ───────────── */

/** 용광로: 리벳 박은 철판 벽. 판마다 위·왼쪽 빛, 아래·오른쪽 그늘, 녹물 줄 */
function ironPlates(b: PixelBuf, k: ArenaKit, seed: number): void {
  const r = RAMPS.darkIron.map((c, i) => (i ? mix(c, k.wall[Math.min(4, i)], 0.45) : c)), rust = k.acc[0];
  noteRamp(b, r);
  const cols = seed % 2 ? [0, 14, 32] : [0, 18, 32], rows = [WALL_CAP + 2, WALL_CAP + 20, WALL_H - 5];
  for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
    const x0 = cols[c], x1 = cols[c + 1] - 1, y0 = rows[a], y1 = rows[a + 1] - 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let t = 3;
      if (x === x1 || y === y1) t = 1; else if (y === y0 || x === x0) t = 4; else if (x === x1 - 1 || y === y1 - 1) t = 2;
      else { const n = hash2(x >> 1, (y + x0) >> 2, seed + c * 3 + a); if (n < 0.14) t = 2; else if (n > 0.93) t = 4; }
      setPx(b, x, y, tone(r, t));
    }
    // 리벳: 빛 한 점과 오른쪽 아래 그늘
    for (const [x, y] of [[x0 + 2, y0 + 2], [x1 - 3, y0 + 2], [x0 + 2, y1 - 3], [x1 - 3, y1 - 3]]) { setPx(b, x, y, tone(r, 5)); setPx(b, x + 1, y + 1, tone(r, 1)); setPx(b, x + 1, y, tone(r, 3)); }
    // 녹물 줄
    const rx = x0 + 4 + Math.floor(hash2(c, a, seed) * (x1 - x0 - 8));
    for (let y = y0 + 4; y < y0 + 4 + 5 + Math.floor(hash2(a, c, seed + 1) * 8) && y < y1 - 1; y++) setPx(b, rx, y, mix(tone(r, 2), rust[2], 0.55));
  }
}
/** 산호: 혹이 난 산호 기둥 두 개가 벽을 받친다 */
function coralPillars(b: PixelBuf, k: ArenaKit, seed: number): void {
  const c = k.acc[0];
  for (const cx of seed % 2 ? [6, 25] : [9, 26]) {
    const s: (x: number, y: number) => boolean = (x, y) => { const hw = 3.4 + Math.sin(y * 0.42 + cx) * 1.1 + (y > WALL_H - 9 ? (y - WALL_H + 9) * 0.5 : 0); return y >= WALL_CAP - 2 && y < WALL_H - 1 && Math.abs(x - cx) < hw; };
    shade(b, s, c, form.column(cx - 4.5, 9), { gloss: 0.1, bias: 0.05 });
    for (let y = WALL_CAP + 2; y < WALL_H - 4; y += 4) { const x = Math.round(cx - 1 + Math.sin(y + seed) * 1.5); setPx(b, x, y, tone(c, 1)); setPx(b, x + 1, y + 1, tone(c, 4)); }
    for (const [dx, y0, y1] of [[-1, 32, 24], [1, 40, 30]] as const) root(b, [[cx + dx * 2, y0], [cx + dx * 5, y0 - 3], [cx + dx * 6, y1]], 2.2, 1.2, c, seed);
    for (const [dx, dy] of [[-6, 23], [6, 29]]) ball(b, cx + dx, dy + (seed % 3), 1.8, 1.8, c, { gloss: 0.3 });
  }
}
/** 납골당: 무너진 아치. 쐐기돌이 빠지고 오른쪽 어깨가 내려앉았다 */
function brokenArch(b: PixelBuf, k: ArenaKit, seed: number): void {
  const dark = mix(k.void, k.wall[1], 0.25);
  const hole = archShape(7, WALL_H - 5, 18, 26, false);
  paint(b, shape.sub(archShape(5, WALL_H - 5, 22, 29, false), hole), (x, y) => tone(k.wall, x < 8 || y < WALL_H - 28 ? 4 : 3));
  paint(b, hole, dark);
  paint(b, shape.and(hole, shape.move(hole, 1, 1)), mix(k.void, M('ink'), 0.4));
  // 빠진 쐐기돌 자리와 내려앉은 오른쪽
  paint(b, shape.poly([[14, WALL_H - 33], [19, WALL_H - 33], [18, WALL_H - 27], [15, WALL_H - 27]]), dark);
  for (let i = 0; i < 6; i++) setPx(b, 19 + i, WALL_H - 30 + Math.floor(i / 2), tone(k.wall, 1));
  // 아치 아래 무너진 돌 두 덩이
  box(b, 9 + (seed % 3), WALL_H - 10, 6, 5, 2, k.wall, { seed });
  box(b, 17, WALL_H - 8, 5, 3, 1, k.wall, { seed: seed + 3 });
}
const FACE_STYLE: Readonly<Record<string, (b: PixelBuf, k: ArenaKit, seed: number) => void>> = { forge: ironPlates, coral: coralPillars, crypt: brokenArch };

/** 윗단 실루엣: 생태계마다 윗변을 다르게 깎는다. 깎인 곳 아래 한 줄은 어둡고 그 아래가 빛을 받는다 */
type Crest = (x: number, seed: number) => number;
const CRESTS: Readonly<Record<string, Crest>> = {
  crypt: (x, s) => Math.max(0, Math.round(2 + Math.sin(x * 0.5 + s) * 2 + hash2(x >> 1, 7, s) * 5 + (x > 18 && x < 28 ? 3 : 0))),
  gothic: (x) => (x % 8 < 4 ? 0 : 4), // 성가퀴
  sky: (x) => (x % 16 < 9 ? 0 : x % 16 === 9 || x % 16 === 15 ? 2 : 3),
  coral: (x, s) => Math.round(2 - Math.abs(Math.sin((x + s) * 0.35)) * 2.4 + 1),
  desert: (x, s) => Math.round(1 + Math.abs(Math.sin(x * 0.2 + s)) * 1.5 + hash2(x >> 2, 3, s) * 1.2),
  forest: (x, s) => Math.round(hash2(x >> 2, 9, s) * 3),
  rift: (x, s) => Math.round(Math.abs(((x + s * 3) % 11) - 5) * 0.8),
  storm: (x) => (x % 16 === 7 || x % 16 === 8 ? 0 : 2),
  crystal: (x, s) => Math.round(Math.abs(((x + s) % 7) - 3) * 0.9),
  brass: (x) => (x % 8 < 2 ? 2 : 0),
  library: (x) => (x % 16 < 2 ? 0 : 1),
  astral: (x) => Math.round(2 - Math.cos((x / 32) * Math.PI * 2) * 2),
  alchemy: (x) => (x % 10 < 3 ? 0 : 2),
  ice: () => 0, forge: (x) => (x % 16 === 0 || x % 16 === 1 ? 0 : 1),
};
function crest(b: PixelBuf, k: ArenaKit, seed: number): void {
  const f = CRESTS[k.set];
  if (!f) return;
  for (let x = 0; x < WALL_W; x++) {
    const d = f(x, seed);
    for (let y = 0; y < d; y++) setPx(b, x, y, 0);
    if (d > 0) { setPx(b, x, d, k.wall[0]); setPx(b, x, d + 1, tone(k.wall, 5)); }
  }
}

/** 북쪽 벽 한 칸(32×56). 좌우로 이어진다. 0 생태계 장식 벽면 · 1 토마토 깃발 벽면(전장 공통은 이것 하나) · 2·3 상징 */
export function wallTile(set: string, k: number): PixelBuf {
  const kit = kitOf(set), b = createBuf(WALL_W, WALL_H), r = kit.wall;
  const face = layFloor(FACES[set], wallKit(kit), WALL_W, WALL_FACE, 9, k);
  for (let y = 0; y < WALL_FACE; y++) for (let x = 0; x < WALL_W; x++) {
    if (y < 2) face.add(x, y, -3); else if (y < 5) face.add(x, y, -1); else if (y > 34) face.add(x, y, -1);
    if (y < 12 && y >= 5 && hash2(x >> 1, y >> 1, 4) < 0.15) face.add(x, y, 1);
  }
  blit(b, face.toBuf(), 0, WALL_CAP);
  noteRamp(b, r);
  capFill(b, kit, 0, 0, WALL_W, WALL_CAP, false, 5);
  FACE_STYLE[set]?.(b, kit, k + 1);
  // 벽 밑동
  rect(b, 0, WALL_H - 5, WALL_W, 4, tone(r, 2)); rect(b, 0, WALL_H - 5, WALL_W, 1, tone(r, 4)); rect(b, 0, WALL_H - 1, WALL_W, 1, r[0]);
  for (let x = 0; x < WALL_W; x++) if (hash2(x >> 1, 1, 3) < 0.3) setPx(b, x, WALL_H - 4, tone(r, 3));
  for (const x of [7, 23]) rect(b, x, WALL_H - 4, 1, 3, r[0]);
  if (k >= 2) MOTIFS[set][k - 2](b, kit);
  if (k === 0) ACCENTS[set]?.(b, kit);
  if (k === 1) tomatoBanner(b, 10, WALL_CAP + 1, 30, set === 'gothic' || set === 'crypt' ? RAMPS.clothRed : set === 'forest' ? RAMPS.clothGreen : RAMPS.clothRed, set === 'ice' || set === 'sky' ? RAMPS.iron : RAMPS.gold);
  drape(b, kit, k + 1);
  crest(b, kit, k * 3 + kit.order);
  return b;
}
/** 옆벽 윗면 16×32(위아래로 이어짐). side: 안쪽이 어느 쪽인지 */
export function wallSide(set: string, side: 'w' | 'e'): PixelBuf {
  const k = kitOf(set), b = createBuf(16, 32), r = k.wall;
  const inner = createBuf(16, 32);
  capFill(inner, k, 0, 0, 16, 32, true, 6);
  blit(b, inner, 0, 0, { flipX: side === 'e' });
  // 서쪽 벽의 안쪽(오른쪽)은 그늘, 동쪽 벽의 안쪽(왼쪽)은 빛
  const ix = side === 'w' ? 15 : 0, ix2 = side === 'w' ? 14 : 1;
  rect(b, ix, 0, 1, 32, side === 'w' ? r[0] : tone(r, 5)); rect(b, ix2, 0, 1, 32, tone(r, side === 'w' ? 2 : 4));
  noteRamp(b, r);
  decorCap(b, k, 2);
  if (set === 'sky') cloudFringe(b, side === 'w' ? 'left' : 'right');
  return b;
}
/** 천공: 구름 섬 가장자리. 벽 바깥쪽에 구름이 뭉게뭉게 걸친다(이어 붙여도 맞도록 32·16 주기) */
function cloudFringe(b: PixelBuf, side: 'bottom' | 'left' | 'right'): void {
  const long = side === 'bottom' ? b.w : b.h;
  const puffs: [number, number, number][] = [[3, 6, -1], [11, 7.5, -2], [18, 5.5, -0.5], [25, 7, -1.5], [8, 3.5, 3.5], [22, 3.2, 3]];
  const inside = (a: number, o: number): boolean => puffs.some(([p, r, c]) => { const da = Math.abs(a - (p % long)); return Math.hypot(Math.min(da, long - da), (o - c) * 1.15) < r; });
  noteRamp(b, RAMPS.clothWhite);
  for (let a = 0; a < long; a++) for (let o = 0; o < 8; o++) {
    if (!inside(a, o)) continue;
    const top = !inside(a, o + 1), edge = !inside(a, o - 1) || o === 0, c = top ? M('frost') : edge ? mix(M('blue4'), M('steel3'), 0.5) : mix(M('frost'), M('blue4'), 0.35);
    // o는 바깥 가장자리에서 안쪽으로 잰 거리
    if (side === 'bottom') setPx(b, a, b.h - 1 - o, c); else if (side === 'left') setPx(b, o, a, c); else setPx(b, b.w - 1 - o, a, c);
  }
}
/** 남쪽 벽 윗면 32×16 */
export function wallSouth(set: string): PixelBuf {
  const k = kitOf(set), b = createBuf(32, 16), r = k.wall;
  capFill(b, k, 0, 0, 32, 16, false, 7);
  rect(b, 0, 0, 32, 1, r[0]); rect(b, 0, 1, 32, 1, tone(r, 5)); rect(b, 0, 12, 32, 1, tone(r, 5)); rect(b, 0, 13, 32, 3, tone(r, 2)); rect(b, 0, 15, 32, 1, r[0]);
  decorCap(b, k, 3);
  if (set === 'sky') cloudFringe(b, 'bottom');
  return b;
}
/** 모서리 윗면 16×16: 생태계마다 다른 머릿돌 */
type Topper = (b: PixelBuf, k: ArenaKit) => void;
const TOPPERS: Readonly<Record<string, Topper>> = {
  forge: (b, k) => { box(b, 2, 2, 12, 11, 8, RAMPS.darkIron, { seed: 2 }); for (const [x, y] of [[3, 3], [11, 3], [3, 8], [11, 8]]) { setPx(b, x, y, tone(RAMPS.darkIron, 5)); setPx(b, x + 1, y + 1, tone(RAMPS.darkIron, 1)); } ball(b, 8, 6, 2, 1.6, k.acc[0], { gloss: 0.6 }); },
  ice: (b) => { ball(b, 8, 7, 6.5, 4.6, RAMPS.ice, { gloss: 0.4 }); ellipse(b, 6, 5, 3, 1.6, M('frost')); },
  desert: (b, k) => { inlay(b, shape.ellipse(8, 6.5, 5, 4), k.acc[0], 3, k.wall[0]); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; dot(b, 8 + Math.cos(a) * 6.5, 6.5 + Math.sin(a) * 5.2, tone(k.acc[0], 4)); } },
  crystal: (b, k) => { gem(b, 6, 12, 4, 10, -1, k.acc[0]); gem(b, 10, 12, 4, 8, 2, k.acc[0]); },
  forest: (b) => { ellipse(b, 8, 7, 6.5, 4.6, tone(RAMPS.moss, 2)); foliage(b, 8, 6, 6, 4, RAMPS.moss, 4, 2.4); },
  brass: (b, k) => gear(b, 8, 7, 6, 8, 0.2, k.acc[1], { sy: 0.8, depth: 1, spokes: 0 }),
  gothic: (b, k) => { inlay(b, shape.union(shape.ellipse(8, 3.6, 2.4, 2.4), shape.ellipse(8, 9.4, 2.4, 2.4), shape.ellipse(5, 6.5, 2.4, 2.4), shape.ellipse(11, 6.5, 2.4, 2.4)), k.wall, 4, k.wall[0]); dot(b, 8, 6.5, k.acc[0][4]); },
  sky: (b, k) => { ball(b, 8, 6, 4, 4, k.acc[0], { gloss: 1 }); ellipse(b, 8, 10.5, 5, 1.4, tone(k.wall, 2)); },
  coral: (b, k) => { for (let i = 0; i < 5; i++) { const a = Math.PI + (i + 0.5) * (Math.PI / 5); poly(b, [[8, 11], [8 + Math.cos(a - 0.3) * 7, 10 + Math.sin(a - 0.3) * 8], [8 + Math.cos(a + 0.3) * 7, 10 + Math.sin(a + 0.3) * 8]], tone(k.acc[1], i % 2 ? 3 : 4)); } noteRamp(b, k.acc[1]); ball(b, 8, 9, 1.8, 1.6, RAMPS.clothWhite, { gloss: 1 }); },
  storm: (b, k) => { rect(b, 7, 4, 2, 8, tone(RAMPS.copper, 3)); rect(b, 7, 4, 1, 8, tone(RAMPS.copper, 4)); ball(b, 8, 3.5, 2.4, 2.4, k.acc[0], { gloss: 1 }); },
  crypt: (b, k) => skull(b, 4, 3, false, k.acc[1][3]),
  rift: (b) => { gem(b, 8, 12, 6, 11, 1, RAMPS.obsidian); },
  library: (b) => { for (const [y, r] of [[9, RAMPS.clothRed], [6, RAMPS.clothBlue], [3, RAMPS.clothGreen]] as const) box(b, 3 + (y % 2), y, 10, 4, 2, r); },
  astral: (b, k) => { inlay(b, shape.star(8, 6.5, 6, 2.4, 4), k.acc[0], 4, k.wall[0]); },
  alchemy: (b, k) => { bottle(b, 8, 12, 'flask', k.acc[0], 1); },
};
export function wallCorner(set: string, at: 'nw' | 'ne' | 'sw' | 'se'): PixelBuf {
  const k = kitOf(set), b = createBuf(16, 16), r = k.wall;
  box(b, 0, 0, 16, 16, 13, r, { seed: 3 });
  rect(b, 2, 2, 12, 9, tone(r, 3)); rect(b, 2, 2, 12, 1, tone(r, 2)); rect(b, 2, 2, 1, 9, tone(r, 2)); rect(b, 2, 10, 12, 1, tone(r, 5));
  TOPPERS[set]?.(b, k);
  if (at[0] === 's') rect(b, 0, 15, 16, 1, r[0]);
  decorCap(b, k, at.charCodeAt(0) + at.charCodeAt(1));
  return b;
}
function decorCap(b: PixelBuf, k: ArenaKit, seed: number): void {
  if (k.set === 'forest') mossPatch(b, 0, 0, b.w, b.h, RAMPS.moss, seed, 0.5);
  if (k.set === 'ice') for (let y = 2; y < b.h - 2; y++) for (let x = 2; x < b.w - 2; x++) if (Math.sin(x * 0.5 + seed) + Math.cos(y * 0.45 + seed) > 0.5) setPx(b, x, y, M('frost'));
  if (k.set === 'desert') for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (Math.sin(x * 0.4 + seed) + Math.cos(y * 0.3 + seed * 2) > 1.0) setPx(b, x, y, k.tone[7]);
}
/** 벽 발치 테두리의 전장별 장식. d는 벽에서의 거리(0~9), along은 벽을 따라간 위치. 0이면 기본 돌 */
type Trim = (k: ArenaKit, d: number, along: number) => number;
const wave = (along: number, f: number, a: number, b0: number): number => b0 + a * (0.5 + 0.5 * Math.sin(along * f));
const EDGE_TRIM: Readonly<Record<string, Trim>> = {
  // 쇠 테와 달군 홈
  forge: (k, d, al) => { const r = RAMPS.darkIron; if (d === 6 || d === 7) return al % 16 < 2 ? r[2] : d === 6 ? k.acc[0][T.SHADE] : k.acc[0][T.BASE]; if (d < 5) return al % 8 === 3 && d === 2 ? r[5] : d === 0 ? r[1] : d === 4 ? r[1] : r[3]; return 0; },
  // 벽 발치에 쌓인 눈
  ice: (k, d, al) => { const h = wave(al, 0.55, 2.5, 2) + (al % 7 === 0 ? 1 : 0); return d < h - 1 ? M('frost') : d < h ? mix(M('frost'), k.acc[1][T.BASE], 0.4) : 0; },
  // 바람에 쓸려 온 모래
  desert: (k, d, al) => { const h = wave(al, 0.3, 4, 2); return d < h - 1 ? k.tone[d < 1 ? 8 : 7] : d < h ? k.tone[5] : 0; },
  // 줄지은 작은 수정 끝
  crystal: (k, d, al) => { const m = al % 6, a = k.acc[0]; if (d >= 2 && d <= 6 && m >= 2 && m <= 3 + (d < 4 ? 0 : -1) && Math.abs(m - 2.5) * 2 <= 6 - d) return m === 2 ? a[T.LIGHT] : a[T.SHADE]; return 0; },
  // 이끼가 덮은 발치
  forest: (_k, d, al) => { const h = wave(al, 0.7, 2, 2) + (al % 5 === 0 ? 1 : 0); return d < h - 1 ? RAMPS.leaf[3] : d < h ? RAMPS.leaf[2] : 0; },
  // 리벳 박은 황동 띠
  brass: (k, d, al) => { const a = k.acc[1]; if (d >= 4 && d <= 7) return al % 4 === 1 && d === 5 ? a[T.SHINE] : d === 4 ? a[T.LIGHT] : d === 7 ? a[T.DEEP] : a[T.BASE]; return 0; },
  // 금테 두른 붉은 깔개
  gothic: (k, d, al) => { if (d === 3 || d === 8) return M('gold3'); if (d > 3 && d < 8) return al % 6 === 0 && d === 5 ? M('gold4') : k.acc[0][d < 6 ? T.SHADE : T.DEEP]; return 0; },
  // 섬 가장자리에 걸친 구름 둑: 16px마다 두 덩이로 부풀고, 바닥 쪽 끝은 푸른 그늘과 돌 위 그림자 한 단
  sky: (k, d, al) => {
    const u = ((al % 16) + 16) % 16 + 0.5, bump = (c: number, r: number): number => { const q = Math.min(Math.abs(u - c), 16 - Math.abs(u - c)); return q < r ? Math.sqrt(r * r - q * q) : 0; };
    const h = Math.round(4.4 + Math.max(bump(4, 5.2), bump(12, 4.6))), seam = Math.abs(u - 8.5) < 1 && d > 2;
    if (d < h - 2) return seam ? mix(M('frost'), M('blue4'), 0.35) : d < 1 ? M('frost') : M('cream');
    if (d < h - 1) return M('frost');
    if (d < h) return mix(M('blue4'), M('steel3'), 0.4);
    if (d === h) return mix(k.tone[1], M('blue2'), 0.25);
    return 0;
  },
  // 파도 거품
  coral: (k, d, al) => { const h = wave(al, 0.8, 2, 1.5); return d < h ? M('frost') : d < h + 1 ? mix(M('frost'), k.acc[1][T.BASE], 0.5) : 0; },
  // 구리 띠와 번개 눈금
  storm: (k, d, al) => { const c = RAMPS.copper; if (d === 5 || d === 6) return al % 8 === 4 ? k.acc[0][T.LIGHT] : d === 5 ? c[4] : c[2]; return 0; },
  // 뼈를 줄지어 박은 띠
  crypt: (_k, d, al) => { const m = al % 8; if (d >= 4 && d <= 6) { if (d === 5) return m < 7 ? M('bone2') : 0; return m === 0 || m === 6 ? M('bone3') : 0; } return 0; },
  // 테두리를 따라 새는 균열 빛
  rift: (k, d, al) => (d === 6 + (Math.floor(al / 4) % 2) ? k.acc[0][al % 4 === 0 ? T.SHINE : T.LIGHT] : 0),
  // 나무 걸레받이
  library: (_k, d, al) => { const w = RAMPS.wood; if (d < 6) return d === 5 ? w[1] : d === 0 ? w[4] : al % 16 === 15 ? w[2] : w[3]; return 0; },
  // 금줄과 별 장식
  astral: (k, d, al) => { const g = k.acc[0], m = al % 16; if (d === 5) return g[T.SHADE]; if (m === 8 && d >= 3 && d <= 7) return d === 5 ? g[T.SHINE] : g[T.LIGHT]; if ((m === 7 || m === 9) && d === 5) return g[T.LIGHT]; return 0; },
  // 벽을 따라 지나는 구리관
  alchemy: (_k, d, al) => { const c = RAMPS.copper; if (d >= 3 && d <= 6) return al % 16 < 2 ? (d === 3 ? c[5] : c[3]) : d === 3 ? c[4] : d === 6 ? c[1] : c[3]; return 0; },
};
/** 바닥 가장자리(16×16): 벽 발치의 테두리 돌과 벽 그림자 */
export function floorEdge(set: string, at: 'n' | 's' | 'w' | 'e' | 'nw' | 'ne' | 'sw' | 'se'): PixelBuf {
  const k = kitOf(set), b = createBuf(16, 16), f = k.tone;
  const L = at.includes('w'), R = at.includes('e'), N = at.includes('n'), S = at.includes('s');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    // 바깥 가장자리에서의 거리
    const d = Math.min(L ? x : 99, R ? 15 - x : 99, N ? y : 99, S ? 15 - y : 99);
    const along = (N || S) && !(d === (L ? x : R ? 15 - x : -1)) ? x : y;
    let c = 0, raised = false;
    if (d < 10) { // 테두리 돌
      let t = 3;
      if (along % 8 === 7) t = 1; else if (along % 8 === 0) t = 4;
      if (d === 9) t = 1; else if (d === 8) t = L || N ? 2 : 4; else if (d === 0) t = 2;
      if (hash2(x, y, 5) < 0.05) t--;
      c = f[Math.max(0, t)];
      if (d === 5 && along % 8 > 2 && along % 8 < 5) c = mix(k.acc[0][T.SHADE], f[3], 0.45);
      const trim = EDGE_TRIM[set]?.(k, d, along);
      if (trim) { c = trim; raised = set === 'sky'; }
    }
    if (c) setPx(b, x, y, c);
    // 북쪽·서쪽 벽의 그림자
    const sh = N ? (y < 4 ? 0.5 : y < 8 ? 0.3 : y < 11 ? 0.14 : 0) : 0, sw = L ? (x < 2 ? 0.45 : x < 4 ? 0.25 : 0) : 0;
    const a = Math.max(sh, sw) * (raised ? 0.35 : 1); // 천공 구름 둑은 벽 그늘 위로 솟아 덜 어둡다
    if (a > 0) setPx(b, x, y, c ? mix(c, f[0], a) : alpha(f[0], a));
  }
  return b;
}
