// 로고 "토마토 스플래터"(224×104, 4프레임)와 앱 아이콘 64×64. 글자는 획 다각형으로 직접 그린다.
import { blit, cloneBuf, createBuf, form, getPx, glow, ink, M, mix, noteRamp, outline, paint, setPx, shade, shape, stepTones, type PixelBuf, type Pt, type Ramp, type Shape } from '../core';
import { lazySprite } from '../enemies/rig';
import { wave, type ArtRegistry } from '../registry';
import { leaf, seed, tomatoFace } from '../icons/motifParts';
import { CREAM, limitColors, Pen, RAMPS as Q, T } from '../icons/pen';

const hex = (...c: string[]): Ramp => c.map((h) => parseInt(h.slice(1) + 'ff', 16) >>> 0);
const JUICE = hex('#3a0820', '#7c1229', '#b81f2e', '#e23a2c', '#fb7448', '#ffd9a4');
const EDGE = hex('#141c40', '#2a4478', '#5580b4', '#9cc4de', '#dceff6', '#ffffff');
const W = 224, H = 108;

/** 100×100 칸의 획. 끝이 비스듬히 잘린 붓 막대다 */
type Stroke = readonly [x0: number, y0: number, x1: number, y1: number, w0: number, w1?: number];
interface Glyph { x: number; y: number; w: number; h: number; rot?: number; strokes: readonly Stroke[] }

/** 획 하나 → 사각 붓. 가로획은 오른쪽 끝이 처지고 세로획은 아래 끝이 비스듬하다 */
function strokePoly(s: Stroke, g: Glyph): Shape {
  const [x0, y0, x1, y1, w0, w1 = w0] = s, kx = g.w / 100, ky = g.h / 100;
  const ax = x0 * kx, ay = y0 * ky, bx = x1 * kx, by = y1 * ky, dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L, ux = dx / L, uy = dy / L, sl = 0.28;
  const pts: Pt[] = [
    [ax + nx * -w0 / 2 - ux * w0 * sl, ay + ny * -w0 / 2 - uy * w0 * sl], [bx + nx * -w1 / 2 + ux * w1 * (0.5 - sl), by + ny * -w1 / 2 + uy * w1 * (0.5 - sl)],
    [bx + nx * w1 / 2 + ux * w1 * (0.5 + sl) * 0.6, by + ny * w1 / 2 + uy * w1 * (0.5 + sl) * 0.6], [ax + nx * w0 / 2 - ux * w0 * (0.5 - sl), ay + ny * w0 / 2 - uy * w0 * (0.5 - sl)],
  ];
  const r = ((g.rot ?? 0) * Math.PI) / 180, c = Math.cos(r), n = Math.sin(r), cx = g.w / 2, cy = g.h / 2;
  return shape.poly(pts.map(([x, y]): Pt => [g.x + cx + (x - cx) * c - (y - cy) * n, g.y + cy + (x - cx) * n + (y - cy) * c]));
}
const glyphShape = (g: Glyph): Shape => shape.union(...g.strokes.map((s) => strokePoly(s, g)));

/* 획 굵기는 픽셀이다 */
const TO: readonly Stroke[] = [[12, 2, 12, 58, 8], [10, 4, 92, 2, 7.4, 6.4], [12, 30, 84, 29, 5.6], [10, 57, 94, 56, 7.4, 6.6], [50, 60, 50, 86, 8.4], [-2, 92, 103, 91, 9, 8]];
const MA: readonly Stroke[] = [[6, 13, 8, 82, 7.4], [3, 15, 60, 13, 7], [57, 11, 56, 83, 7.4], [3, 82, 61, 80, 7.6], [79, -4, 80, 104, 10, 9], [82, 44, 103, 43, 9, 7]];
const SEU: readonly Stroke[] = [[52, 2, 6, 58, 8, 10], [50, 14, 96, 58, 8, 10], [-2, 88, 103, 87, 10, 9]];
const PEUL: readonly Stroke[] = [[6, 2, 95, 1, 4.4], [31, 3, 32, 25, 6.4], [69, 3, 68, 25, 6.4], [1, 27, 99, 26, 4.4], [-4, 46, 105, 45, 4.8], [8, 64, 92, 63, 4], [90, 63, 89, 81, 5.4], [8, 82, 92, 81, 4], [11, 82, 11, 99, 5.4], [8, 100, 97, 99, 4.4]];
const RAE: readonly Stroke[] = [[0, 10, 50, 9, 8], [46, 8, 46, 46, 8], [2, 46, 48, 45, 8], [6, 46, 6, 86, 8.4], [2, 87, 52, 84, 8.6], [68, 4, 68, 98, 8], [70, 47, 92, 46, 7.4], [95, -3, 95, 104, 9]];
const TEO: readonly Stroke[] = [[6, 8, 6, 88, 9], [2, 10, 56, 9, 8.4], [6, 47, 50, 46, 7.4], [2, 88, 60, 85, 9], [66, 47, 88, 46, 8], [90, -3, 90, 104, 10, 9]];

const LINE1: readonly Glyph[] = [{ x: 33, y: 12, w: 44, h: 38, rot: -5, strokes: TO }, { x: 85, y: 4, w: 54, h: 44, strokes: MA }, { x: 148, y: 12, w: 44, h: 38, rot: 5, strokes: TO }];
const LINE2: readonly Glyph[] = [{ x: 9, y: 60, w: 44, h: 35, rot: -2, strokes: SEU }, { x: 61, y: 54, w: 49, h: 47, strokes: PEUL }, { x: 118, y: 59, w: 43, h: 37, strokes: RAE }, { x: 170, y: 59, w: 44, h: 37, rot: 2, strokes: TEO }];

/** [x, y0, 최대길이, 굵기, 위상] 글자 아래에서 흘러내리는 과즙 */
const DRIPS: readonly (readonly [number, number, number, number, number])[] = [[38, 49, 10, 4, 0], [52, 49, 6, 3.2, 0.4], [70, 48, 6, 3.2, 0.75], [113, 41, 9, 3.8, 0.55], [129, 48, 12, 4.2, 0.1], [156, 48, 7, 3.4, 0.65], [171, 49, 11, 4, 0.3], [187, 50, 6, 3.2, 0.9]];
function dripShape(t: number): Shape {
  return shape.union(...DRIPS.flatMap(([x, y, len, w, ph]) => {
    const k = 0.62 + 0.38 * ((t + ph) % 1), l = len * k;
    return [shape.poly([[x - w * 0.9, y - 3], [x + w * 0.9, y - 3], [x + w * 0.32, y + 3], [x - w * 0.32, y + 3]] as Pt[]), shape.capsule(x, y - 2, x, y + l, w * 0.4, w * 0.42), shape.ellipse(x, y + l + w * 0.25, w * 0.62, w * 0.8)];
  }));
}

/** 글자 덩어리: 세로 그라데이션 + 깎은 가장자리 + 위쪽 광택 */
function letters(b: PixelBuf, s: Shape, r: Ramp, y0: number, y1: number, gloss: number): void {
  const bevel = form.bevel(s, W, H, 3.2);
  noteRamp(b, r);
  shade(b, s, r, form.add(form.gradient(0, y0, 0, y1, 0.84, 0.4), bevel, 0.8), { gloss: 0.4, cuts: [0.3, 0.46, 0.8, 1.06] });
  // 획의 왼쪽 위 모서리 한 줄을 밝힌다
  const src = cloneBuf(b);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!s(x + 0.5, y + 0.5)) continue;
      if (!s(x + 0.5, y - 0.5) && s(x + 0.5, y + 1.5)) setPx(b, x, y, r[(y - y0) / (y1 - y0) < gloss ? T.SHINE : T.LIGHT]);
      else if (!s(x - 0.5, y + 0.5) && s(x + 1.5, y + 0.5)) setPx(b, x, y, r[T.LIGHT]);
      else if (!s(x + 0.5, y + 1.5) || !s(x + 1.5, y + 0.5)) setPx(b, x, y, r[T.DEEP]);
      else setPx(b, x, y, getPx(src, x, y));
    }
}
/** 아래로 두께를 밀어낸다 */
function extrude(b: PixelBuf, depth: number, c: number): void {
  const src = cloneBuf(b);
  for (let k = 1; k <= depth; k++) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (getPx(src, x, y - k) && !getPx(b, x, y)) setPx(b, x, y, c);
}

function logoFrame(t: number): PixelBuf {
  const out = createBuf(W, H);
  /* 뒤: 과즙 얼룩과 튄 방울 */
  const splash = createBuf(W, H), ps = new Pen(splash, { x: 0, y: 0 });
  const big = shape.union(shape.splat(112, 46, 108, 45, 41, 0.34), shape.splat(66, 62, 60, 34, 12, 0.5), shape.splat(160, 40, 60, 34, 23, 0.5));
  paint(splash, big, ink('#3e0a18'));
  paint(splash, shape.union(shape.splat(112, 44, 98, 38, 41, 0.3), shape.splat(66, 60, 50, 28, 12, 0.45), shape.splat(160, 38, 50, 28, 23, 0.45)), ink('#5a1220'));
  for (const [x, y, r] of [[8, 34, 3.4], [16, 22, 2], [216, 60, 3.2], [209, 22, 2.6], [218, 40, 1.8], [24, 92, 2.4], [200, 95, 2.8], [6, 62, 2.2], [112, 2.5, 1.6]] as const) { paint(splash, shape.ellipse(x, y + wave(t, x / 50) * 0.8, r, r), ink('#9c2226')); paint(splash, shape.ellipse(x - r * 0.3, y - r * 0.3 + wave(t, x / 50) * 0.8, r * 0.4, r * 0.4), ink('#f46f4d')); }
  outline(splash, { color: '#2a0a1c' });
  for (const [x, y, a] of [[22, 46, 0.4], [204, 48, -0.6], [30, 78, 1], [196, 18, 2]] as const) seed(ps, x, y, 1.9, a);
  blit(out, splash, 0, 0);

  /* 글자 */
  const face = createBuf(W, H);
  const one = shape.union(...LINE1.map(glyphShape)), red = shape.union(one, dripShape(t));
  const two = shape.union(...LINE2.map(glyphShape));
  const bodyB = createBuf(W, H);
  letters(bodyB, two, EDGE, 56, 100, 0.5);
  // 칼빛 글자에 묻은 과즙: 위쪽에서 흘러내린다
  stepTones(bodyB, shape.and(two, shape.rect(0, 86, W, 12)), -1);
  const bodyA = createBuf(W, H);
  letters(bodyA, red, JUICE, 2, 48, 0.6);
  // 과즙 속 씨앗
  for (const [x, y, a] of [[46, 45, 0.5], [182, 45, -0.4], [134, 20, 1.2], [131, 34, 0.2]] as const) seed(new Pen(bodyA, { x: 0, y: 0 }), x, y, 1.5, a);
  for (const [layer, deep, line0, depth] of [[bodyB, '#182650', '#0f1030', 2], [bodyA, '#5a0f24', '#24071c', 3]] as const) {
    outline(layer, { color: line0 });
    extrude(layer, depth, ink(deep));
    outline(layer, { color: line0, diag: true });
    if (layer === bodyA) outline(layer, { color: '#ffe9c4' });
    blit(face, layer, 0, 0);
  }
  /* 칼자국: 2~3번째 장에만. 오른쪽 위에서 왼쪽 아래로, 아래쪽 조각이 어긋난다 */
  const slashOn = t > 0.2 && t < 0.6;
  const A: Pt = [218, 6], Z: Pt = [4, 82], dx = Z[0] - A[0], dy = Z[1] - A[1], LEN = Math.hypot(dx, dy);
  const side = (x: number, y: number): number => ((x - A[0]) * dy - (y - A[1]) * dx) / LEN;
  const cut = createBuf(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // 어긋난 조각: 위쪽은 왼쪽 위로, 아래쪽은 오른쪽 아래로 1픽셀
      const v = !slashOn ? getPx(face, x, y) : side(x, y) < 0 ? getPx(face, x - 1, y - 1) : getPx(face, x + 1, y);
      if (v) setPx(cut, x, y, v);
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const s = side(x, y), u = ((x - A[0]) * dx + (y - A[1]) * dy) / (LEN * LEN);
      if (!slashOn || u < 0 || u > 1) continue;
      const w = 2 * Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.7;
      if (Math.abs(s) <= w * 0.75 && getPx(cut, x, y)) setPx(cut, x, y, ink(Math.abs(s) <= w * 0.34 ? '#12081a' : s < 0 ? '#12081a' : '#ffe9c4'));
    }
  blit(out, cut, 0, 0);

  /* 마의 ㅁ 속 눈과 이빨 */
  const pe = new Pen(out, { x: 0, y: 0 }), open = t < 0.74 ? 1 : 0.35, ex = 102, ey = 25;
  for (const sg of [-1, 1]) {
    pe.flat(pe.poly([[ex + sg * 7.6, ey - 4.6 * open], [ex + sg * 1, ey - 0.6 * open], [ex + sg * 2, ey + 1.8], [ex + sg * 6.6, ey + 1.6]]), M('gold4'));
    if (open === 1) { pe.flat(pe.box(ex + sg * 4 - 0.5, ey - 1, 1, 2.6), M('red1')); }
  }
  pe.flat(pe.poly([[ex - 7, ey + 3.6], [ex - 2, ey + 4.6], [ex + 2, ey + 4.6], [ex + 7, ey + 3.6], [ex + 3.6, ey + 8.4], [ex - 3.6, ey + 8.4]]), M('ember2'));
  for (const x of [-3.5, 0.5, 4.5]) pe.flat(pe.poly([[ex + x - 1.5, ey + 4], [ex + x + 1.5, ey + 4], [ex + x, ey + 7]]), M('wine'));

  /* 마의 꼭지 잎관 */
  const top = createBuf(W, H), pt = new Pen(top, { x: 102, y: 9 }), sw = wave(t) * 0.8;
  leaf(pt, Q.leaf, 0, 0, -17, 4 + sw, 3.6); leaf(pt, Q.leaf, 0, 0, 16, 5 - sw, 3.6); leaf(pt, Q.leaf, 0, 0, -11, -7 - sw * 0.5, 3); leaf(pt, Q.leaf, 0, 0, 10, -8 + sw * 0.5, 3); leaf(pt, Q.leaf, 0, -1, 0.6, 5, 2.2);
  pt.fill(pt.stroke([[0, 0], [0.6, -5], [4 + sw, -8]], 3.4, 2.6), Q.leaf, { w: 1.4 });
  outline(top); blit(out, top, 0, 0);

  /* 칼날 빛: 자국을 따라 달린다 */
  const gp = (t - 0.25) * 2.4, gx = A[0] + dx * gp, gy = A[1] + dy * gp, pg = new Pen(out, { x: gx, y: gy, rot: (Math.atan2(dy, dx) * 180) / Math.PI });
  if (slashOn) pg.flat(pg.poly([[-20, 0], [0, -1.5], [16, 0], [0, 1.5]]), ink('#bfe8ff'));
  if (slashOn) pg.flat(pg.poly([[-13, 0], [0, -0.9], [11, 0], [0, 0.9]]), M('cream'));
  if (slashOn) pg.flat(pg.poly([[0, -6], [1, 0], [0, 6], [-1, 0]]), M('cream'));
  /* 떨어지는 방울 */
  for (const [x, y, ph] of [[113, 58, 0.55], [38, 64, 0], [171, 66, 0.3]] as const) { const k = (t + ph) % 1; if (k < 0.5) { const yy = Math.round(y + k * 22), q = new Pen(out, { x, y: yy }); q.flat(q.oval(0, 0, 1.7, 2.1), ink('#24071c')); q.flat(q.oval(0, 0.1, 1.1, 1.5), JUICE[T.BASE]); q.dot(-0.6, -0.8, JUICE[T.SHINE]); } }
  return out;
}

/** 앱 아이콘 64×64: 화면의 70%를 차지하는 사악한 토마토 얼굴이 덩굴 받침 위에 앉는다. 칼자국은 얼굴 밖 오른쪽 위에만. 32색 이하 */
export function appIcon(): PixelBuf {
  const b = createBuf(64, 64), p0 = new Pen(b, { x: 0, y: 0 });
  // 바탕: 3단 노을(계단) + 폐허 실루엣 둘
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const d = Math.hypot(x - 32, y - 30); setPx(b, x, y, ink(d < 22 ? '#7d2552' : d < 31 ? '#482054' : '#2a1848')); }
  for (const [x, w, h] of [[2, 8, 26], [54, 8, 30]] as const) { p0.flat(p0.box(x, 64 - h, w, h), ink('#1c1030')); for (let i = 0; i < w; i += 3) p0.flat(p0.box(x + i, 61 - h, 2, 3), ink('#1c1030')); }
  // 덩굴 받침: 아래에서 감아 올라 얼굴을 받친다
  const vine = createBuf(64, 64), pv = new Pen(vine, { x: 32, y: 52 });
  for (const f of [-1, 1]) {
    pv.fill(pv.stroke([[f * 2, 12], [f * 10, 6], [f * 20, 4], [f * 25, -4], [f * 21, -10]], 5, 2.4), Q.vine, { w: 2 });
    leaf(pv, Q.leaf, f * 14, 5, f * 19, 11, 3.2); leaf(pv, Q.leaf, f * 23, -3, f * 28, 2, 2.6);
    pv.tone(pv.poly([[f * 19, 3], [f * 23, 0.6], [f * 20.6, 4.6]]), Q.bone, T.LIGHT);
  }
  pv.fill(pv.local(shape.ellipse(0, 6, 15, 4.6)), Q.vine, { w: 3 });
  outline(vine); blit(b, vine, 0, 0);
  // 얼굴: 반지름 22(지름 44 ≈ 70%)
  const t = createBuf(64, 64), pt = new Pen(t, { x: 32, y: 31 });
  tomatoFace(pt, Q.tomato, 0, 0, 22);
  stepTones(t, shape.and(shape.from(t), shape.union(...[-1, 1].map((f) => pt.stroke([[f * 4.4, -16.6], [f * 14.4, -9], [f * 15.4, 6.6]], 1.8, 0.9)))), -1);
  for (const f of [-1, 1]) { pt.flat(pt.box(f * 8.2 - 1.2, -4.8, 2.6, 5), M('ember1')); pt.dot(f * 8.8 - 1, -4.4, CREAM); }
  outline(t, { diag: true }); blit(b, t, 0, 0);
  // 칼자국: 오른쪽 위 구석, 얼굴과 겹치지 않는다
  const s = createBuf(64, 64), ps = new Pen(s, { x: 53, y: 9, rot: -45, s: 0.5 });
  ps.flat(ps.poly([[-20, 0], [0, -3.4], [20, 0], [0, 3.4]]), ink('#2a5fc0')); ps.flat(ps.poly([[-18, 0], [0, -2], [18, 0], [0, 2]]), ink('#8fd0ff')); ps.flat(ps.poly([[-14, 0], [0, -1], [14, 0], [0, 1]]), M('cream'));
  for (const [x, y] of [[44, 4], [60, 17]] as const) setPx(s, x, y, ink('#8fd0ff'));
  blit(b, s, 0, 0);
  for (const [x, y, r] of [[9, 12, 2.4], [56, 40, 2], [8, 44, 1.8]] as const) { const q = new Pen(b, { x, y }); q.flat(q.oval(0, 0, r + 1, r + 1), M('wine')); q.ball(0, 0, r, r, Q.tomato, { gloss: 1 }); }
  // 둥근 사각 테
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const cx = Math.max(10 - x, x - 53, 0), cy = Math.max(10 - y, y - 53, 0), d = cx && cy ? Math.hypot(cx, cy) : Math.max(cx, cy), e = 10.4 - d; if (e < 0) setPx(b, x, y, 0); else if (e < 1.3) setPx(b, x, y, ink('#150e22')); else if (e < 2.4) setPx(b, x, y, x + y < 62 ? M('gold4') : M('gold1')); else if (e < 3.3) setPx(b, x, y, mix(getPx(b, x, y), M('ink'), 0.55)); }
  return limitColors(b, 32);
}

export function register(reg: ArtRegistry): void {
  // 한 장이 0.2초라 볼 때 그린다
  reg.add('ui/logo', () => lazySprite(4, (i) => logoFrame(i / 4), { fps: 5, loop: true, ax: W / 2, ay: H - 1 }));
  reg.add('ui/appicon', appIcon);
}
