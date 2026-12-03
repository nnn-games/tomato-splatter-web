// 로비 살림: 상점 천막 4종, 허수아비(가만히·맞음), 울타리, 깃발, 랜턴, 화로, 나무, 덤불, 화단, 의자, 수레, 우물, 과녁 등.

import type { PixelBuf, Sprite } from '@/core/contracts';
import { alpha, ball, createBuf, dot, ellipse, form, glow, hash2, line, M, mix, noteRamp, outline, pad, paint, poly, RAMPS, rect, rowShift, setPx, shade, shadow, shape, stretch, strokeShape, tube, type Pt, type Ramp } from '../core';
import { tomatoFruit } from '../tiles/overlays';
import { animate, still, wave } from '../registry';
import { barrel, bookRow, bottle, box, candle, cloth, crate, cyl, finish, flame, foliage, hangingVine, inlay, limitColors, mossPatch, planks, rock, root, rubble, seat } from '../props/parts';
import { LOBBY_STONE } from './ground';

const S = LOBBY_STONE, W0 = RAMPS.wood, DW = RAMPS.leather, AU = RAMPS.gold, DI = RAMPS.darkIron, LEAF = RAMPS.leaf, SAND = RAMPS.sand;
const TAU = Math.PI * 2;

/* ───────────── 상점 천막 96×104 ───────────── */

type Goods = (b: PixelBuf, g: number) => void;
/** 줄무늬 차양과 진열대. 차양 아래 끝은 반달 모양 */
function stall(a: Ramp, c: Ramp, sign: (b: PixelBuf, x: number, y: number) => void, goods: Goods, o: { roof?: 'awning' | 'peak' } = {}): PixelBuf {
  const b = createBuf(104, 116), g = 108;
  for (const x of [10, 88]) { shade(b, shape.rect(x, g - 78, 5, 78), DW, form.column(x, 5)); box(b, x - 3, g - 5, 11, 5, 2, S); }
  // 뒷판
  planks(b, 15, g - 62, 73, 34, DW, { size: 6, seed: 4, base: 2 }); rect(b, 15, g - 62, 73, 8, DW[1]);
  goods(b, g);
  // 진열대
  box(b, 8, g - 34, 88, 34, 10, W0, { seed: 5 }); planks(b, 8, g - 24, 88, 24, W0, { size: 8, vertical: true, seed: 3 }); rect(b, 8, g - 24, 88, 1, W0[1]); rect(b, 8, g - 25, 88, 1, W0[5]); rect(b, 6, g - 34, 92, 2, W0[5]);
  // 진열대를 덮은 천
  for (let i = 0; i < 88; i++) { const h = 9 + (Math.floor(i / 11) % 2 ? 0 : 0) + Math.round(Math.sin(((i % 11) / 11) * Math.PI) * 4), r = Math.floor(i / 11) % 2 ? c : a; for (let j = 0; j < h; j++) setPx(b, 8 + i, g - 24 + j, r[j === h - 1 ? 2 : i % 11 === 10 ? 2 : j === 0 ? 4 : 3]); }
  noteRamp(b, a, c);
  // 차양
  const top = g - 98, bot = g - 72;
  for (let y = top; y < bot + 14; y++) for (let x = 1; x < 103; x++) {
    const u = Math.min(1, (y - top) / (bot - top)), q = (x + 0.5 - 52) / (44 + 6 * u);
    if (Math.abs(q) > 1) continue;
    const s = (q + 1) * 4, k = Math.min(7, Math.floor(s)), m = s - k, r = k % 2 ? c : a;
    if (y < top + (o.roof === 'peak' ? Math.abs(q) * 15 : Math.abs(q) ** 6 * 4)) continue;
    const hang = 5 + Math.sin(m * Math.PI) * 6, y0 = y - (o.roof === 'peak' ? Math.abs(q) * 12 : 0);
    if (y >= bot + hang) continue;
    let t = y >= bot ? (y > bot + hang - 2 ? 1 : 2) : y0 < top + 2 ? 5 : u < 0.5 ? 4 : u < 0.9 ? 3 : 4;
    if (m > 0.88 && t > 2) t--;
    if (q > 0.7 && t > 2) t--;
    setPx(b, x, y, r[t]);
  }
  rect(b, 3, bot, 98, 1, mix(a[1], M('ink'), 0.3));
  // 간판
  rect(b, 34, top - 3, 36, 17, DW[1]); planks(b, 35, top - 2, 34, 15, W0, { size: 5 }); rect(b, 35, top - 2, 34, 1, W0[5]); sign(b, 52, top + 5);
  return finish(b, { ground: g, shadow: 48, cx: 52 });
}
const coin = (b: PixelBuf, x: number, y: number): void => { ellipse(b, x, y, 2.4, 2.2, AU[3]); dot(b, x - 1, y - 1, AU[5]); dot(b, x, y - 1, AU[5]); dot(b, x + 1, y + 1, AU[2]); };
const basket = (b: PixelBuf, x: number, by: number, w: number, h: number): void => { const s = shape.poly([[x - w / 2, by - h], [x + w / 2, by - h], [x + w * 0.4, by], [x - w * 0.4, by]]); shade(b, s, SAND, form.column(x - w / 2, w), { gloss: 0, texture: (px, py) => (((px >> 1) + (py >> 1)) % 2 ? -0.16 : 0.06) }); rect(b, x - w / 2 - 1, by - h - 1, w + 2, 2, SAND[4]); };
const tomato = (b: PixelBuf, x: number, y: number, r: number): void => { ball(b, x, y, r, r * 0.9, RAMPS.tomato, { bounce: 0.6 }); rect(b, x - 1, y - r - 0.6, 3, 1, LEAF[3]); dot(b, x, y - r - 1, LEAF[4]); };
const corn = (b: PixelBuf, x: number, y: number): void => { const s = shape.ellipse(x, y, 2.6, 6); shade(b, s, RAMPS.seed, form.sphere(x, y, 3, 7), { texture: (px, py) => ((px + py) % 2 ? -0.12 : 0) }); paint(b, strokeShape([[x - 3, y - 1], [x - 3, y + 5], [x, y + 7]], 2.4, 1), LEAF[3]); paint(b, strokeShape([[x + 3, y], [x + 3, y + 5], [x, y + 7]], 2, 1), LEAF[2]); };

const stalls: Readonly<Record<string, () => Sprite>> = {
  stall_merchant: () => still(limitColors(stall(RAMPS.clothRed, RAMPS.clothWhite, (b, x, y) => { coin(b, x - 7, y); tomato(b, x + 1, y + 1, 4); coin(b, x + 9, y); }, (b, g) => { for (const [x, k, r] of [[22, 'flask', RAMPS.tomato], [32, 'tube', RAMPS.ice], [40, 'flask', RAMPS.seed], [66, 'jar', RAMPS.leaf], [78, 'tube', RAMPS.clothPurple]] as const) bottle(b, x, g - 44, k, r, 0.9); rect(b, 15, g - 44, 73, 2, W0[4]); rect(b, 50, g - 60, 3, 18, RAMPS.iron[4]); rect(b, 47, g - 46, 9, 2, AU[4]); for (const [x, w] of [[24, 18], [46, 16], [76, 20]]) basket(b, x, g - 32, w, 8); for (const [x, y] of [[18, 41], [24, 43], [30, 41], [21, 44], [27, 45]]) tomato(b, x, g - y, 3.6); for (const [x, y] of [[71, 41], [77, 43], [82, 41]]) ball(b, x, g - y, 3.4, 3, RAMPS.leaf); for (const [x, y] of [[42, 41], [48, 42]]) ball(b, x, g - y, 3.2, 2.8, RAMPS.clothOrange); }), 32), { ax: 52, ay: 92 }),
  stall_steward: () => still(limitColors(stall(RAMPS.clothYellow, RAMPS.clothGreen, (b, x, y) => { corn(b, x, y); coin(b, x - 8, y); coin(b, x + 9, y); }, (b, g) => { for (let i = 0; i < 8; i++) corn(b, 20 + i * 9, g - 54 + (i % 2) * 3); rect(b, 15, g - 61, 73, 1, W0[4]); basket(b, 26, g - 32, 22, 9); for (let i = 0; i < 5; i++) corn(b, 18 + i * 4, g - 44 - (i % 2) * 2); basket(b, 74, g - 32, 20, 7); for (let i = 0; i < 9; i++) coin(b, 67 + (i % 4) * 4.4, g - 40 - Math.floor(i / 4) * 3); rect(b, 46, g - 42, 13, 8, M('bone3')); rect(b, 46, g - 42, 13, 1, M('cream')); for (let j = 0; j < 3; j++) rect(b, 48, g - 40 + j * 2, 8, 1, M('brown3')); }, { roof: 'peak' }), 32), { ax: 52, ay: 92 }),
  stall_scholar: () => still(limitColors(stall(RAMPS.clothBlue, RAMPS.clothPurple, (b, x, y) => { poly(b, [[x, y - 2], [x - 10, y - 4], [x - 10, y + 4], [x, y + 6]], M('cream')); poly(b, [[x, y - 2], [x + 10, y - 4], [x + 10, y + 4], [x, y + 6]], M('bone3')); line(b, x, y - 2, x, y + 5, M('bone1')); }, (b, g) => { bookRow(b, 17, g - 60, 34, 14, 3); rect(b, 16, g - 46, 72, 2, W0[4]); bookRow(b, 60, g - 60, 26, 14, 8); bottle(b, 55, g - 46, 'jar', RAMPS.tomato, 0.8); for (const [x, y, r] of [[18, 40, RAMPS.clothRed], [19, 44, RAMPS.clothGreen], [20, 47, RAMPS.clothBlue]] as const) { rect(b, x, g - y, 16, 4, r[3]); rect(b, x, g - y, 16, 1, r[4]); rect(b, x + 1, g - y + 2, 14, 1, M('bone3')); } candle(b, 44, g - 34, 9, 0.2); ball(b, 72, g - 41, 7, 7, RAMPS.ice, { gloss: 1 }); rect(b, 67, g - 36, 11, 3, AU[3]); paint(b, strokeShape([[56, g - 33], [60, g - 42], [62, g - 47]], 3, 0.8), M('cream')); }), 32), { ax: 52, ay: 92 }),
  stall_apothecary: () => still(limitColors(stall(RAMPS.clothTeal, RAMPS.clothWhite, (b, x, y) => { bottle(b, x, y + 6, 'flask', RAMPS.ice, 0.9); dot(b, x - 9, y, RAMPS.ice[4]); dot(b, x + 9, y + 1, RAMPS.ice[4]); }, (b, g) => { for (const [x, r] of [[21, RAMPS.ice], [33, RAMPS.leaf], [45, RAMPS.clothPink], [57, RAMPS.water], [69, RAMPS.seed], [81, RAMPS.ice]] as const) bottle(b, x, g - 46, 'flask', r, 0.95); rect(b, 15, g - 46, 73, 2, W0[4]); cyl(b, 26, g - 44, 18, 13, RAMPS.copper, { cap: 3, hollow: M('teal2') }); ellipse(b, 25, g - 41.4, 5, 1, M('teal4')); for (let i = 0; i < 4; i++) bottle(b, 46 + i * 8, g - 33, i % 2 ? 'tube' : 'jar', [RAMPS.ice, RAMPS.leaf, RAMPS.clothPurple, RAMPS.tomato][i], 0.8); for (let i = 0; i < 5; i++) { line(b, 18 + i * 16, g - 62, 18 + i * 16, g - 57, LEAF[2]); ball(b, 18 + i * 16, g - 55, 2.6, 3, i % 2 ? LEAF : RAMPS.moss); } }, { roof: 'peak' }), 32), { ax: 52, ay: 92 }),
};

/* ───────────── 허수아비 48×72 ───────────── */

function dummyBody(b: PixelBuf, kind: number, hit: number, tilt: number): void {
  const cx = 30, g = 80, st: Ramp = SAND;
  // 말뚝(기울지 않는다)
  box(b, cx - 8, g - 6, 17, 6, 3, DW); shade(b, shape.rect(cx - 2, g - 24, 5, 20), DW, form.column(cx - 2, 5));
  const X = (y: number): number => cx + (tilt * (g - 6 - y)) / 56;
  const at = (x: number, y: number): Pt => [X(y) + x, y];
  // 팔: 가로 막대와 짚
  const ay = g - 38, armY = kind === 1 ? ay + 4 : ay;
  if (kind === 1) { // 팔짱
    const s = strokeShape([at(-15, ay - 2), at(-10, armY + 8), at(8, armY + 4)], 6, 5); seat(b, s, [st[0], st[0]]);
  } else tube(b, ...at(-20, ay + (kind === 2 ? 4 : 0)), ...at(20, ay - (kind === 2 ? 4 : 0)), 2, 2, DW);
  // 몸통: 짚단을 묶은 자루
  const body = shape.poly([at(-11, g - 46), at(11, g - 46), at(13, g - 34), at(11, g - 18), at(-11, g - 18), at(-13, g - 34)]);
  shade(b, body, st, form.sphere(X(g - 32), g - 34, 17, 20), { gloss: 0, texture: (x, y) => ((x * 3 + (y >> 2) * 5) % 7 === 0 ? -0.2 : 0) });
  for (const y of [g - 40, g - 24]) for (let i = -13; i <= 13; i++) { dot(b, X(y) + i, y, DW[2], 'atop'); dot(b, X(y) + i, y + 1, DW[3], 'atop'); dot(b, X(y) + i, y + 2, DW[1], 'atop'); }
  // 과녁 무늬
  ellipse(b, X(g - 32), g - 31.5, 6, 6, M('red2')); ellipse(b, X(g - 32), g - 31.5, 4.2, 4.2, M('cream')); ellipse(b, X(g - 32), g - 31.5, 2, 2, M('red3'));
  // 삐져나온 짚
  for (let i = 0; i < 12; i++) { const x = -12 + i * 2.2; line(b, ...at(x, g - 18), ...at(x + (hash2(i, 1, kind) - 0.5) * 4, g - 13 + hash2(i, 2, kind) * 4), st[3 + (i % 2)]); }
  if (kind !== 1) for (const s of [-1, 1]) { const y = ay - s * (kind === 2 ? 4 : 0) * 0.9; for (let i = 0; i < 6; i++) line(b, ...at(s * 17, y), ...at(s * (22 + hash2(i, s + 2, 4) * 3), y - 4 + i * 1.8), st[3 + (i % 2)]); const sl = shape.capsule(...at(s * 9, y), ...at(s * 17, y), 4, 4.4); shade(b, sl, kind === 0 ? RAMPS.clothBrown : RAMPS.clothOlive, form.bevel(sl, b.w, b.h, 3), { gloss: 0 }); }
  else { const s = strokeShape([at(-13, ay - 2), at(-9, armY + 8), at(9, armY + 5)], 5.6, 4.6); shade(b, s, RAMPS.clothRed, form.bevel(s, b.w, b.h, 2.4), { gloss: 0 }); const s2 = strokeShape([at(13, ay - 2), at(11, armY + 10), at(-8, armY + 6)], 5.6, 4.6); seat(b, s2, [RAMPS.clothRed[0], RAMPS.clothRed[0]]); shade(b, s2, RAMPS.clothRed, form.bevel(s2, b.w, b.h, 2.4), { gloss: 0 }); }
  // 머리: 천 자루
  const hy = g - 56, hx = X(hy); ball(b, hx, hy, 10, 10, SAND, { gloss: 0, bounce: 0.3 }); line(b, hx - 8, hy + 3, hx - 6, hy + 7, SAND[2]); for (let i = -6; i <= 6; i++) { dot(b, hx + i, hy + 9, DW[2]); dot(b, hx + i, hy + 10, DW[3]); }
  const ink = M('umber');
  if (hit > 0.3) { for (const s of [-1, 1]) { line(b, hx + s * 4 - 2, hy - 3, hx + s * 4 + 1, hy, ink); line(b, hx + s * 4 + 1, hy - 3, hx + s * 4 - 2, hy, ink); } ellipse(b, hx, hy + 4, 2.6, 2.2, ink); }
  else if (kind === 0) { for (const s of [-1, 1]) { rect(b, hx + s * 4 - 1, hy - 3, 3, 3, ink); dot(b, hx + s * 4, hy - 3, M('cream')); } for (let i = -5; i <= 5; i++) { dot(b, hx + i, hy + 4 + (Math.abs(i) > 3 ? -1 : 0), ink); if (i % 2 === 0) dot(b, hx + i, hy + 5, ink); } }
  else if (kind === 1) { for (const s of [-1, 1]) { rect(b, hx + s * 4 - 2, hy - 2, 4, 2, ink); line(b, hx + s * 2, hy - 3, hx + s * 6, hy - 5, ink); } rect(b, hx - 4, hy + 4, 8, 1, ink); }
  else { rect(b, hx - 6, hy - 3, 3, 3, ink); ellipse(b, hx + 4.5, hy - 1.5, 3, 3, M('cream')); dot(b, hx + 4, hy - 2, ink); dot(b, hx + 5, hy - 1, ink); poly(b, [[hx - 5, hy + 2], [hx + 6, hy + 3], [hx + 3, hy + 7], [hx - 3, hy + 6]], ink); rect(b, hx - 2, hy + 3, 2, 1, M('cream')); rect(b, hx + 2, hy + 4, 2, 1, M('cream')); }
  // 모자
  if (kind === 0) { paint(b, shape.ellipse(hx, hy - 7, 15, 4, tilt * 0.02), DW[3]); paint(b, shape.ellipse(hx, hy - 6, 15, 3), DW[2]); const c = shape.poly([[hx - 8, hy - 7], [hx - 6, hy - 17], [hx + 2, hy - 19], [hx + 7, hy - 15], [hx + 8, hy - 7]]); shade(b, c, DW, form.column(hx - 8, 16), { gloss: 0 }); rect(b, hx - 8, hy - 10, 16, 2, M('red2')); noteRamp(b, DW); paint(b, shape.sub(shape.ellipse(hx, hy - 7.4, 15, 3.6), shape.ellipse(hx, hy - 6.4, 15, 3.6)), DW[4]); }
  else if (kind === 1) { const c = shape.and(shape.ellipse(hx, hy - 4, 11, 10), shape.rect(0, 0, 99, hy - 4)); shade(b, c, RAMPS.iron, form.sphere(hx, hy - 5, 11, 10), { metal: true }); rect(b, hx - 12, hy - 5, 24, 2, RAMPS.iron[4]); rect(b, hx - 12, hy - 4, 24, 1, RAMPS.iron[2]); rect(b, hx - 1, hy - 16, 3, 12, RAMPS.iron[2]); }
  else { for (let i = 0; i < 9; i++) line(b, hx - 8 + i * 2, hy - 8, hx - 10 + i * 2.6 + hash2(i, 1, 2) * 2, hy - 14 - hash2(i, 2, 2) * 5, SAND[2 + (i % 3)]); ellipse(b, hx + 6, hy - 11, 3, 2.6, RAMPS.clothPink[3]); dot(b, hx + 6, hy - 12, M('gold4')); }
}
/** 허수아비 한 장(76×86, 좌우 8px 여유). 몸을 그린 뒤 발밑을 축으로 눌렀다 편다 */
function dummyFrame(kind: number, hit: number, tilt: number, sx: number, sy: number, bob = 0): PixelBuf {
  const raw = createBuf(60, 86);
  dummyBody(raw, kind, hit, tilt);
  let b = pad(raw, 8, 0, 8, 0);
  if (sx !== 1 || sy !== 1) b = stretch(b, sx, sy, 38, 80);
  if (bob) b = rowShift(b, (y) => (y < 60 ? bob : 0));
  return finish(b, { ground: 80, shadow: 13, cx: 38 });
}
// 가만히: 몸통이 1px 좌우로 흔들리고 머리가 한 번 끄덕인다
const dummyIdle = (kind: number): Sprite => animate(4, (_t, i) => dummyFrame(kind, 0, [0, 1.3, 0, -1.3][i], 1, i === 2 ? 0.985 : 1, [0, 1, 0, -1][i]), { fps: 4, ax: 38, ay: 79 });
// 맞음: 1~2프레임에 맞은 반대쪽으로 기울며 세로로 눌리고(0.9), 3프레임에 튀어 오른 뒤 4프레임에 돌아온다
const dummyHit = (kind: number): Sprite => animate(4, (_t, i) => {
  const tilt = [-4, -3, 1.6, 0.4][i], sx = [1.08, 1.05, 0.97, 1][i], sy = [0.9, 0.93, 1.04, 1][i];
  const b = dummyFrame(kind, i < 2 ? 1 : 0, tilt * 2.4, sx, sy);
  for (let k = 0; k < (i < 3 ? 9 : 4); k++) { const a = k * 2.3, d = 6 + i * 6 + hash2(k, 1, 3) * 6, x = Math.min(b.w - 4, Math.max(2, 40 + Math.cos(a) * d)), y = 46 + Math.sin(a) * d * 0.7 + i * i * 1.6; line(b, x, y, x + 2, y - 1 + (k % 3), k % 2 ? SAND[4] : SAND[3]); }
  if (i === 0) { for (const [dx, dy] of [[0, -9], [8, -5], [9, 4], [-8, -4], [-6, 6], [2, 9]]) line(b, 36 + dx * 0.5, 47 + dy * 0.5, 36 + dx, 47 + dy, M('cream')); ellipse(b, 36.5, 47.5, 3, 3, M('lemon')); }
  return b;
}, { fps: 14, loop: false, ax: 38, ay: 79 });

/* ───────────── 울타리·깃발·등불 ───────────── */

function fenceH(): PixelBuf { // 32 주기로 이어진다
  const b = createBuf(32, 34), g = 30;
  for (const y of [g - 20, g - 10]) { shade(b, shape.rect(0, y, 32, 5), DW, form.barrel(y, 5), { gloss: 0 }); for (let x = 0; x < 32; x++) if (hash2(x >> 2, y, 3) < 0.2) setPx(b, x, y + 2, DW[2]); rect(b, 0, y - 1, 32, 1, DW[0]); rect(b, 0, y + 5, 32, 1, DW[0]); }
  post(b, 12, g); return b;
}
function post(b: PixelBuf, x: number, g: number): void { rect(b, x - 1, g - 28, 10, 28, DW[0]); shade(b, shape.rect(x, g - 26, 8, 26), DW, form.column(x, 8), { gloss: 0 }); poly(b, [[x, g - 25], [x + 4, g - 29], [x + 8, g - 25]], DW[4]); rect(b, x, g - 20, 8, 1, SAND[3]); rect(b, x, g - 19, 8, 1, SAND[2]); rect(b, x, g - 10, 8, 2, SAND[3]); paint(b, shape.ellipse(x + 5, g, 7, 2), alpha(M('ink'), 0.3), { mode: 'under' }); }
function fenceV(): PixelBuf { const b = createBuf(14, 32); rect(b, 4, 0, 6, 32, DW[0]); shade(b, shape.rect(5, 0, 4, 32), DW, form.column(5, 4), { gloss: 0 }); rect(b, 2, 8, 10, 18, DW[0]); shade(b, shape.rect(3, 9, 8, 16), DW, form.column(3, 8), { gloss: 0 }); rect(b, 3, 9, 8, 4, DW[5]); rect(b, 3, 17, 8, 2, SAND[3]); return b; }
function fencePost(): PixelBuf { const b = createBuf(18, 38); post(b, 5, 34); ball(b, 9, 5, 3.4, 3.4, RAMPS.tomato, { bounce: 0.5 }); return outline(b); }

const banner = (r: Ramp): Sprite => animate(4, (t) => {
  const b = createBuf(52, 112), g = 106; box(b, 8, g - 8, 20, 8, 4, S); tube(b, 18, g - 7, 18, g - 92, 1.9, 1.6, RAMPS.iron); tube(b, 12, g - 86, 46, g - 86, 1.5, 1.4, AU);
  cloth(b, 20, g - 85, 25, 56, r, { end: 'swallow', phase: t, amp: 2.2, trim: AU });
  const ox = Math.round(Math.sin(t * TAU + 1.0) * 0.8), y = g - 60; ball(b, 32 + ox, y, 8, 7.4, AU, { gloss: 0.4 }); inlay(b, shape.star(32 + ox, y - 7, 7, 2.6, 5, Math.PI / 2, 0.6), AU, 4, r[1]); for (const s of [-1, 1]) { poly(b, [[32 + ox + s * 1, y - 1], [32 + ox + s * 6, y - 3], [32 + ox + s * 5, y + 1]], r[1]); } poly(b, [[27 + ox, y + 2], [37 + ox, y + 2], [35 + ox, y + 5], [33 + ox, y + 3], [32 + ox, y + 5], [31 + ox, y + 3], [29 + ox, y + 5]], r[1]);
  ball(b, 18, g - 94, 3.4, 3.4, AU, { gloss: 1 }); ball(b, 46, g - 86, 2.2, 2.2, AU);
  return finish(b, { ground: g, shadow: 12, cx: 18 });
}, { fps: 5, ax: 18, ay: 104 });
const lantern = (): Sprite => animate(4, (t, i) => {
  const b = createBuf(40, 90), g = 82; box(b, 10, g - 9, 20, 9, 4, S, { seed: 2 }); box(b, 13, g - 14, 14, 7, 3, S); tube(b, 20, g - 13, 20, g - 44, 2.2, 1.8, DI); for (const y of [g - 22, g - 42]) ball(b, 20, y, 3.4, 2, DI);
  rect(b, 11, g - 47, 18, 3, DI[4]); rect(b, 11, g - 45, 18, 1, DI[1]); const f = RAMPS.fire, gl = [M('gold3'), M('gold4'), M('gold4'), M('lemon')]; rect(b, 13, g - 63, 14, 16, mix(gl[i], M('gold2'), 0.35)); flame(b, 20, g - 47, 9, 13, t, f); rect(b, 13, g - 63, 2, 16, DI[3]); rect(b, 25, g - 63, 2, 16, DI[2]); rect(b, 19, g - 63, 1, 16, alpha(DI[2], 0.7)); poly(b, [[8, g - 63], [20, g - 73], [32, g - 63]], DI[3]); poly(b, [[8, g - 63], [20, g - 73], [19, g - 63]], DI[4]); rect(b, 8, g - 64, 24, 2, DI[2]); ball(b, 20, g - 74, 2, 2, AU);
  hangingVine(b, 12, g - 44, 10, LEAF, 3);
  finish(b, { ground: g, shadow: 12, cx: 20 }); glow(b, M('gold4'), { radius: 5 + (i % 2), strength: 0.3, only: [f[4], f[5], f[3], mix(gl[i], M('gold2'), 0.35)] });
  return b;
}, { fps: 8, ax: 20, ay: 80 });
const brazier = (): Sprite => animate(4, (t, i) => {
  const b = createBuf(48, 76), g = 70, f = RAMPS.fire; cyl(b, 24, g - 10, 28, 10, S, { cap: 4 }); shade(b, shape.poly([[17, g - 8], [20, g - 24], [28, g - 24], [31, g - 8]]), S, form.column(17, 14), {}); flame(b, 24, g - 30, 24, 32, t, f);
  const s = shape.and(shape.ellipse(24, g - 32, 18, 12), shape.rect(0, g - 33, 48, 20)); shade(b, s, RAMPS.bronze, form.sphere(24, g - 32, 20, 14), { metal: true }); rect(b, 5, g - 35, 38, 3, RAMPS.bronze[4]); rect(b, 5, g - 35, 38, 1, RAMPS.bronze[5]); for (let x = 9; x < 42; x += 6) inlay(b, shape.poly([[x, g - 30], [x + 2, g - 27], [x, g - 24], [x - 2, g - 27]]), RAMPS.clothRed, 3); for (const [x, y] of [[14, 35], [22, 36], [31, 35]]) rock(b, x, g - y + 2, 7, 4, RAMPS.obsidian, x);
  finish(b, { ground: g, shadow: 16, cx: 24 }); glow(b, f[3], { radius: 5 + (i % 2), strength: 0.32, only: [f[4], f[5], f[3]] });
  return b;
}, { fps: 9, ax: 24, ay: 67 });

/* ───────────── 나무·덤불·화단 ───────────── */

const TREE: Ramp = [M('pine'), mix(M('pine'), M('leaf1'), 0.4), M('leaf1'), M('leaf2'), M('leaf3'), M('leaf4')];
/** 바람: 잎 덩어리 윗부분이 1~2px 밀렸다 돌아온다. 줄기 쪽(base 아래)은 움직이지 않는다 */
const swayFrames = (draw: (t: number) => PixelBuf, top: number, amp: number, base: number): ((t: number, i: number) => PixelBuf) => (t, i) => {
  const k = [0, 1, 0.4, -0.6][i % 4];
  return rowShift(draw(t), (y) => (y > base ? 0 : Math.round(k * amp * Math.min(1, (base - y) / Math.max(1, base - top)))));
};
const tree = (): Sprite => {
  const make = (): PixelBuf => { const b = createBuf(116, 136), g = 128; root(b, [[58, g - 60], [54, g - 30], [57, g - 10]], 13, 22, DW, 3); root(b, [[54, g - 12], [44, g - 6], [38, g]], 8, 3, DW, 4); root(b, [[62, g - 12], [72, g - 5], [78, g]], 8, 3, DW, 5); root(b, [[58, g - 46], [74, g - 58], [82, g - 70]], 6, 3, DW, 6); root(b, [[56, g - 50], [42, g - 62], [34, g - 72]], 6, 3, DW, 7); foliage(b, 30, g - 72, 22, 19, TREE, 3, 5); foliage(b, 86, g - 70, 23, 19, TREE, 5, 5); foliage(b, 58, g - 62, 26, 15, TREE, 9, 5); foliage(b, 58, g - 92, 32, 27, TREE, 7, 6); mossPatch(b, 44, g - 40, 28, 40, RAMPS.moss, 3, 0.62); for (const [x, y] of [[34, 80], [52, 108], [78, 88], [92, 66], [62, 72], [44, 62]]) tomatoFruit(b, x, g - y, x % 3 === 0); outline(b); shadow(b, 60, g - 1, 38, 7, 0.34); return b; };
  const base = make();
  return animate(4, swayFrames(() => base, 40, 2, 96), { fps: 3, ax: 58, ay: 126 });
};
const bush = (): Sprite => {
  const b = createBuf(64, 48), g = 42; foliage(b, 18, g - 11, 14, 11, TREE, 3, 4); foliage(b, 45, g - 11, 15, 11, TREE, 5, 4); foliage(b, 32, g - 15, 16, 14, TREE, 7, 4); for (const [x, y] of [[14, 14], [26, 22], [38, 16], [50, 12], [32, 8], [44, 22]]) { dot(b, x, g - y, M('rose4')); dot(b, x + 1, g - y, M('rose3')); dot(b, x, g - y - 1, M('lilac')); dot(b, x + 1, g - y + 1, M('rose2')); } outline(b); shadow(b, 33, g, 28, 5, 0.34);
  return animate(4, swayFrames(() => b, 14, 1, 30), { fps: 3, ax: 32, ay: 40 });
};
function flowerbed(): PixelBuf {
  const b = createBuf(60, 56), g = 50; box(b, 4, g - 34, 52, 34, 26, S, { seed: 4, topTone: 4 }); rect(b, 9, g - 30, 42, 19, M('umber')); rect(b, 9, g - 30, 42, 2, M('ink')); noteRamp(b, RAMPS.earth);
  const cs: Ramp[] = [RAMPS.clothRed, RAMPS.clothYellow, RAMPS.clothPink, RAMPS.clothWhite, RAMPS.clothPurple];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const x = 11 + i * 4.6 + (j & 1) * 2, y = g - 27 + j * 5, h = 4 + hash2(i, j, 3) * 4, c = cs[Math.floor(hash2(i, j, 5) * 5)]; rect(b, x, y - h, 1, h, LEAF[2]); dot(b, x - 1, y - 2, LEAF[3]); dot(b, x + 1, y - 3, LEAF[4]); if (hash2(i, j, 7) < 0.75) { const fy = y - h; dot(b, x, fy, M('gold4')); for (const [dx, dy, t] of [[-1, 0, 4], [1, 0, 3], [0, -1, 5], [0, 1, 2]]) dot(b, x + dx, fy + dy, c[t]); } }
  mossPatch(b, 4, g - 34, 52, 34, RAMPS.moss, 6, 0.62);
  return finish(b, { ground: g });
}

/* ───────────── 그 밖의 살림 ───────────── */

const misc: Readonly<Record<string, () => Sprite>> = {
  bench: () => { const b = createBuf(56, 46), g = 40; for (const x of [6, 42]) box(b, x, g - 12, 8, 12, 2, S); planks(b, 3, g - 20, 50, 8, W0, { size: 4 }); planks(b, 3, g - 12, 50, 3, W0, { size: 3, base: 2 }); planks(b, 5, g - 33, 46, 4, W0, { size: 4 }); planks(b, 5, g - 27, 46, 4, W0, { size: 4 }); for (const x of [8, 44]) rect(b, x, g - 34, 3, 15, DI[3]); return still(finish(b, { ground: g }), { ax: 28, ay: 36 }); },
  barrel: () => { const b = createBuf(32, 40); barrel(b, 16, 34, 24, 29, DW, DI); return still(finish(b, { ground: 34 }), { ax: 16, ay: 31 }); },
  crate: () => { const b = createBuf(36, 40); crate(b, 3, 6, 30, 28, W0, 3, 5); return still(finish(b, { ground: 34 }), { ax: 18, ay: 31 }); },
  cart: () => { const b = createBuf(84, 60), g = 54; for (const [x, y] of [[26, 34], [36, 37], [46, 35], [31, 39], [41, 41], [54, 34]]) tomato(b, x, g - y, 5.4); planks(b, 16, g - 30, 48, 16, W0, { size: 5 }); for (const x of [16, 38, 61]) { rect(b, x, g - 32, 4, 19, W0[4]); rect(b, x + 3, g - 32, 1, 19, W0[2]); } tube(b, 62, g - 17, 80, g - 6, 2, 1.6, W0); for (const x of [26, 54]) { ball(b, x, g - 9, 10, 10, DW, { gloss: 0 }); ellipse(b, x, g - 9, 7.4, 7.4, M('umber')); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI + 0.3; line(b, x - Math.cos(a) * 7, g - 9 - Math.sin(a) * 7, x + Math.cos(a) * 7, g - 9 + Math.sin(a) * 7, DW[4]); } ball(b, x, g - 9, 2.4, 2.4, DI); } return still(finish(b, { ground: g }), { ax: 42, ay: 50 }); },
  well: () => { const b = createBuf(64, 84), g = 78; for (const x of [12, 48]) shade(b, shape.rect(x, g - 58, 4, 44), DW, form.column(x, 4)); tube(b, 13, g - 46, 51, g - 46, 1.8, 1.8, DW); rect(b, 31, g - 45, 2, 18, SAND[3]); const roof = shape.poly([[4, g - 54], [32, g - 72], [60, g - 54], [56, g - 50], [8, g - 50]]); shade(b, roof, RAMPS.clothRed, form.gradient(8, g - 72, 56, g - 50, 0.95, 0.3), { gloss: 0, texture: (x, y) => ((y - g + 100) % 4 === 0 || (x + (((y - g + 100) >> 2) & 1) * 4) % 8 === 0 ? -0.22 : 0) }); cyl(b, 32, g - 28, 48, 28, S, { cap: 8, foot: 7, hollow: M('ink') }); paint(b, shape.and(shape.ellipse(32, g - 18, 18, 4), shape.ellipse(32, g - 20, 21, 6.4)), M('teal1')); for (let j = 0; j < 3; j++) { for (let x = 9; x < 56; x++) { const n = (x - 32) / 24; dot(b, x, g - 13 + j * 6 + Math.sqrt(Math.max(0, 1 - n * n)) * 5 - 3, S[1], 'atop'); } } cyl(b, 32, g - 33, 10, 9, DW, { cap: 2, hollow: M('teal2') }); mossPatch(b, 8, g - 24, 48, 24, RAMPS.moss, 5, 0.58); return still(finish(b, { ground: g }), { ax: 32, ay: 72 }); },
  rubble: () => { const b = createBuf(72, 52), g = 46; rock(b, 26, g - 5, 32, 27, S, 4); rock(b, 50, g - 2, 26, 20, S, 7); rock(b, 13, g, 18, 12, S, 9); rock(b, 37, g, 18, 11, S, 12); box(b, 44, g - 32, 18, 14, 4, S, { seed: 4 }); rubble(b, 4, g + 1, 62, S, 5, 7); mossPatch(b, 6, g - 34, 60, 34, RAMPS.moss, 7, 0.56); return still(finish(b, { ground: g }), { ax: 36, ay: 43 }); },
  scarecrow_old: () => { const b = createBuf(64, 84), g = 78; tube(b, 32, g, 29, g - 52, 2, 1.8, DW); tube(b, 10, g - 34, 52, g - 46, 1.8, 1.6, DW); const coat = shape.poly([[21, g - 44], [40, g - 48], [46, g - 18], [40, g - 22], [36, g - 14], [30, g - 20], [24, g - 13], [18, g - 22]]); shade(b, coat, RAMPS.clothOlive, form.bevel(coat, 64, 84, 5), { gloss: 0 }); rect(b, 28, g - 36, 5, 5, RAMPS.clothBrown[4]); line(b, 28, g - 33, 33, g - 33, M('bone3')); for (const [x, y, d] of [[11, 34, -1], [52, 46, 1]] as const) for (let i = 0; i < 5; i++) line(b, x, g - y, x + d * 6, g - y - 4 + i * 2, SAND[2 + (i % 3)]); ball(b, 28, g - 58, 9, 8.6, RAMPS.clothOrange, { gloss: 0.1, bounce: 0.4 }); for (const x of [21, 25, 32]) line(b, x + 1, g - 64, x, g - 53, RAMPS.clothOrange[2]); poly(b, [[22, g - 59], [27, g - 61], [26, g - 56]], M('umber')); poly(b, [[35, g - 61], [30, g - 62], [31, g - 57]], M('umber')); poly(b, [[22, g - 54], [35, g - 55], [32, g - 51], [30, g - 53], [28, g - 50], [26, g - 53], [24, g - 51]], M('umber')); paint(b, shape.ellipse(28, g - 66, 13, 3, -0.15), DW[2]); poly(b, [[21, g - 67], [26, g - 77], [33, g - 74], [35, g - 68]], DW[3]); const crow: Pt = [52, g - 52]; ball(b, crow[0], crow[1], 5, 4, RAMPS.obsidian); ball(b, crow[0] + 4, crow[1] - 4, 3, 2.8, RAMPS.obsidian); poly(b, [[crow[0] + 6, crow[1] - 5], [crow[0] + 11, crow[1] - 3], [crow[0] + 6, crow[1] - 2]], M('gold3')); dot(b, crow[0] + 5, crow[1] - 5, M('cream')); return still(finish(b, { ground: g }), { ax: 32, ay: 76 }); },
  hay: () => { const b = createBuf(60, 52), g = 46; const bale = (x: number, y: number, w: number, h: number): void => { box(b, x, y, w, h, 9, SAND, { seed: x }); for (let i = 0; i < w * 2; i++) { const px = x + hash2(i, 1, y) * w, py = y + hash2(i, 2, y) * h; line(b, px, py, px + 3, py + (i % 3) - 1, SAND[2 + (i % 4)], { mode: 'atop' }); } for (const s of [0.25, 0.72]) { rect(b, x + w * s, y, 2, h, DW[3]); rect(b, x + w * s, y, 1, h, DW[4]); } }; bale(4, g - 24, 28, 24); bale(29, g - 22, 28, 22); bale(15, g - 42, 28, 24); for (let i = 0; i < 10; i++) line(b, 6 + i * 5, g, 8 + i * 5, g + 1 - (i % 2), SAND[4]); return still(finish(b, { ground: g }), { ax: 30, ay: 43 }); },
  weapon_rack: () => { const b = createBuf(72, 60), g = 54; for (const x of [6, 60]) { shade(b, shape.rect(x, g - 42, 5, 42), DW, form.column(x, 5)); box(b, x - 3, g - 5, 12, 5, 2, DW); } planks(b, 4, g - 42, 64, 5, DW, { size: 5 }); planks(b, 4, g - 18, 64, 5, DW, { size: 5 }); const ir = RAMPS.iron; noteRamp(b, ir); for (const [x, h] of [[15, 38], [25, 34]]) { poly(b, [[x - 2, g - 12], [x - 2, g - h], [x + 0.5, g - h - 6], [x + 3, g - h], [x + 3, g - 12]], ir[3]); rect(b, x - 2, g - h, 2, h - 12, ir[4]); rect(b, x - 5, g - 14, 11, 2, AU[4]); rect(b, x - 1, g - 12, 3, 7, DW[2]); } shade(b, shape.rect(43, g - 46, 3, 42), DW, form.column(43, 3)); const ax = shape.sub(shape.ellipse(42, g - 38, 9, 9), shape.ellipse(40, g - 48, 7, 5), shape.ellipse(40, g - 28, 7, 5), shape.rect(47, g - 50, 10, 30)); shade(b, ax, ir, form.bevel(ax, 72, 60, 2, true), {}); shade(b, shape.rect(55, g - 44, 3, 40), W0, form.column(55, 3)); const mc = shape.round(49, g - 49, 15, 10, 2); shade(b, mc, DI, form.bevel(mc, 72, 60, 2.4), {}); return still(finish(b, { ground: g }), { ax: 36, ay: 51 }); },
  target: () => { const b = createBuf(48, 64), g = 58; for (const [a, c] of [[10, 18], [38, 30]]) tube(b, a, g - 1, c, g - 44, 1.7, 1.5, DW); tube(b, 24, g - 2, 24, g - 44, 1.5, 1.4, DW); shade(b, shape.ellipse(24, g - 28, 18, 18), SAND, form.sphere(24, g - 28, 22, 22), { gloss: 0, texture: (x, y) => ((Math.round(Math.hypot(x - 24, y - g + 28)) % 3) ? 0 : -0.14) }); for (const [r, c] of [[14, 'red2'], [10.6, 'cream'], [7.2, 'red3'], [3.6, 'gold4']] as const) ellipse(b, 24, g - 28, r, r, M(c)); tomatoFace(b, 24, g - 28); tube(b, 33, g - 36, 42, g - 42, 0.9, 0.9, W0); poly(b, [[41, g - 44], [46, g - 45], [43, g - 40]], M('red3')); tube(b, 16, g - 22, 8, g - 24, 0.9, 0.9, W0); poly(b, [[9, g - 26], [4, g - 25], [8, g - 22]], M('cream')); return still(finish(b, { ground: g }), { ax: 24, ay: 55 }); },
  splat_old: () => { const b = createBuf(48, 36); paint(b, shape.splat(24, 18, 21, 13, 5, 0.7), alpha(M('red1'), 0.55)); paint(b, shape.splat(23, 17, 14, 8, 9, 0.5), alpha(M('red2'), 0.45)); for (const [x, y] of [[18, 16], [27, 19], [31, 14], [22, 22]]) { dot(b, x, y, M('brown5')); dot(b, x, y + 1, M('brown3')); } return still(b, { ax: 24, ay: 18 }); },
  fence_h: () => still(fenceH(), { ax: 16, ay: 29 }), fence_v: () => still(fenceV(), { ax: 7, ay: 31 }), fence_post: () => still(fencePost(), { ax: 9, ay: 33 }),
  banner_red: () => banner(RAMPS.clothRed), banner_gold: () => banner(RAMPS.clothPurple), banner_green: () => banner(RAMPS.clothGreen),
  lantern, brazier, tree, bush, flowerbed: () => still(limitColors(flowerbed(), 28), { ax: 30, ay: 34 }),
};
function tomatoFace(b: PixelBuf, x: number, y: number): void { for (const s of [-1, 1]) { rect(b, x + s * 6 - 2, y - 4, 4, 2, M('wine')); } rect(b, x - 5, y + 5, 10, 1, M('wine')); dot(b, x - 6, y + 4, M('wine')); dot(b, x + 5, y + 4, M('wine')); }

export const furniture: Readonly<Record<string, () => Sprite>> = {
  ...stalls, ...misc,
  dummy_0: () => dummyIdle(0), dummy_1: () => dummyIdle(1), dummy_2: () => dummyIdle(2),
  dummy_0_hit: () => dummyHit(0), dummy_1_hit: () => dummyHit(1), dummy_2_hit: () => dummyHit(2),
};
