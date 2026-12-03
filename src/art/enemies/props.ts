// 적이 들고 쓰는 물건. 위를 보고 그리며 외곽선은 두르지 않는다(골격이 회전 뒤에 두른다).
import { ascii, ball, createBuf, dot, form, M, paint, poly, rampKey, RAMPS, rect, setPx, shade, shape, stepTones, T, tube, tubeCurve, type PixelBuf, type Ramp } from '@/art/core';
import { leaf } from './rig';

/** 덩굴로 묶은 나뭇가지 몽둥이. 쥐는 곳 (5,19) */
export function club(): PixelBuf {
  const b = createBuf(11, 23), w = RAMPS.leather;
  tube(b, 5.5, 21, 5.5, 12, 1.5, 1.8, w, { gloss: 0 });
  paint(b, shape.poly([[2.5, 2], [8.8, 1], [9.2, 11], [7.5, 14], [3.6, 14], [1.8, 11]]), w[T.BASE]);
  for (const [x, t, y0] of [[2, 3, 3], [3, 4, 2], [4, 2, 1], [5, 4, 2], [6, 3, 1], [7, 2, 2], [8, 2, 2]] as const) rect(b, x, y0, 1, 11 - (x % 2), w[t]);
  for (const x of [2, 4, 6, 8]) setPx(b, x, 2 + (x % 4 ? 0 : 1), w[T.SHINE]);
  rect(b, 1, 8, 9, 1, RAMPS.leaf[T.BASE]); rect(b, 2, 9, 7, 1, RAMPS.leaf[T.SHADE]); rect(b, 2, 12, 6, 1, RAMPS.leaf[T.BASE]);
  setPx(b, 1, 8, RAMPS.leaf[T.LIGHT]); setPx(b, 2, 8, RAMPS.leaf[T.LIGHT]);
  leaf(b, [8, 9], 0.3, 4, 2.4, 0.6, RAMPS.leaf);
  return b;
}
/** 가시 쇠몽둥이. 쥐는 곳 (6,22) */
export function mace(head: Ramp = RAMPS.iron, haft: Ramp = RAMPS.darkLeather): PixelBuf {
  const b = createBuf(13, 25);
  tube(b, 6.5, 24, 6.5, 10, 1.4, 1.5, haft, { gloss: 0 });
  rect(b, 5, 19, 3, 1, haft[T.LIGHT]); rect(b, 5, 21, 3, 1, haft[T.LIGHT]);
  // 가시 네 개(위·양옆·앞)
  for (const [x0, y0, x1, y1] of [[6.5, 1, 6.5, 5], [1, 6.5, 4, 6.5], [12, 6.5, 9, 6.5], [6.5, 12, 6.5, 10]] as const) { const tip: [number, number] = [x0, y0], a = Math.atan2(y1 - y0, x1 - x0), w = 1.6; poly(b, [tip, [x1 - Math.sin(a) * w, y1 + Math.cos(a) * w], [x1 + Math.sin(a) * w, y1 - Math.cos(a) * w]], head[T.LIGHT]); }
  ball(b, 6.5, 6.8, 4, 4, head, { gloss: 1 });
  rect(b, 4, 9, 6, 1, head[T.SHADE]);
  return b;
}
/** 왕홀. 쥐는 곳 (5.5,21) */
export function sceptre(): PixelBuf {
  const b = createBuf(11, 26), g = RAMPS.gold;
  tube(b, 5.5, 24, 5.5, 10, 1.2, 1.2, g, { gloss: 1 });
  rect(b, 3, 10, 5, 1, g[T.SHADE]); rect(b, 4, 18, 3, 1, g[T.SHINE]);
  ball(b, 5.5, 6.2, 3.6, 3.6, RAMPS.tomato, { gloss: 1 });
  leaf(b, [5.5, 4], -2.5, 4.5, 2.4, -0.4, RAMPS.leaf); leaf(b, [5.5, 4], -0.6, 4.5, 2.4, 0.4, RAMPS.leaf); leaf(b, [5.5, 4], -1.57, 4, 2, 0, RAMPS.leaf);
  return b;
}
/** 나무 지팡이(끝에 ramp 보석과 잎). 쥐는 곳 (6,20) */
export function staff(gem: Ramp, wood: Ramp = RAMPS.wood): PixelBuf {
  const b = createBuf(13, 32);
  tubeCurve(b, [[6, 31], [7.5, 22], [5, 16], [6.5, 9]], 2.2, 2, wood, { gloss: 0 });
  tubeCurve(b, [[6.5, 10], [1.5, 8], [2, 2.5]], 2.2, 1.2, wood, { gloss: 0 });
  tubeCurve(b, [[6.5, 10], [11.5, 8], [10.5, 2.5]], 2.2, 1.2, wood, { gloss: 0 });
  ball(b, 6.4, 5, 2.9, 3.1, gem, { gloss: 1 });
  return b;
}
/** 곧은 검. 쥐는 곳 (5.5,23) */
export function sword(blade: Ramp = RAMPS.iron): PixelBuf {
  const b = createBuf(11, 28);
  poly(b, [[5.5, 0], [8, 4], [8, 19], [3, 19], [3, 4]], blade[T.BASE]);
  rect(b, 3, 4, 2, 15, blade[T.LIGHT]); rect(b, 7, 4, 1, 15, blade[T.SHADE]); rect(b, 5, 3, 1, 14, blade[T.SHINE]);
  shade(b, shape.round(0.5, 19, 10, 2.6, 1.2), RAMPS.gold, form.barrel(19, 3), { gloss: 1 });
  rect(b, 4, 22, 3, 4, RAMPS.leather[T.BASE]); rect(b, 4, 23, 3, 1, RAMPS.leather[T.SHADE]); rect(b, 4, 25, 3, 1, RAMPS.leather[T.SHADE]);
  ball(b, 5.5, 26.6, 1.6, 1.4, RAMPS.gold);
  return b;
}
/** 연 모양 방패(꼭지 문장) */
export function kite(face: Ramp = RAMPS.clothBlue, rim: Ramp = RAMPS.iron): PixelBuf {
  const b = createBuf(17, 22);
  const s = shape.mirror(shape.poly([[8.5, 1], [15.5, 3], [15, 11], [12, 16.5], [8.5, 20.5]]), 8.5);
  shade(b, s, rim, form.bevel(s, 17, 22, 2.2, true), { gloss: 1 });
  const inn = shape.mirror(shape.poly([[8.5, 3.5], [13.2, 5], [12.8, 10.5], [10.5, 14.8], [8.5, 17]]), 8.5);
  shade(b, inn, face, form.sphere(8, 9, 8, 10), { gloss: 0 });
  ball(b, 8.5, 10.5, 2.7, 2.5, RAMPS.tomato, { gloss: 0.8 });
  leaf(b, [8.5, 8.6], -2.7, 3.4, 1.8, 0.2, RAMPS.leaf); leaf(b, [8.5, 8.6], -0.4, 3.4, 1.8, -0.2, RAMPS.leaf); leaf(b, [8.5, 8.8], -1.57, 3, 1.8, 0, RAMPS.leaf);
  return b;
}
/** 왕관. 폭 w(홀수) */
export function crownHat(w: number, h: number, gem: Ramp = RAMPS.tomato, g: Ramp = RAMPS.gold): PixelBuf {
  const b = createBuf(w + 4, h + 4), x0 = 2, y0 = 3, n = w >= 17 ? 5 : 3, seg = w / (n - 1), band = Math.max(3, Math.round(h * 0.38));
  const tall = (i: number): number => (i === (n - 1) / 2 ? 0 : i % 2 === 0 ? 1.4 : 2), out = (i: number): number => (i / (n - 1) - 0.5) * 2.4;
  const zig: [number, number][] = [[x0, y0 + h]];
  for (let i = 0; i < n; i++) {
    if (i > 0) zig.push([x0 + (i - 0.5) * seg, y0 + h * 0.6]);
    zig.push([x0 + i * seg + out(i), y0 + tall(i)]);
  }
  zig.push([x0 + w, y0 + h]);
  const s = shape.poly(zig);
  shade(b, s, g, form.column(x0, w), { gloss: 1, contrast: 1.2 });
  rect(b, x0, y0 + h - band, w, 1, g[T.SHINE], 'atop');
  rect(b, x0, y0 + h - 1, w, 1, g[T.SHADE], 'atop');
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + i * seg + out(i) - 1), y = Math.round(y0 + tall(i) - 1.4), c = i % 2 === 0 ? gem : g;
    rect(b, x, y, 2, 2, c[T.BASE]); setPx(b, x, y, c[T.SHINE]); setPx(b, x + 1, y + 1, c[T.SHADE]);
  }
  const gy = y0 + h - band + 1;
  for (let i = 0; i < n - 1; i++) { const gx = Math.round(x0 + (i + 0.5) * seg - 1), c = i % 2 ? RAMPS.lightning : gem; rect(b, gx, gy, 2, Math.max(1, band - 2), c[T.BASE]); setPx(b, gx, gy, c[T.LIGHT]); }
  return b;
}
/** 돈 자루(동전이 비친다) */
export function sack(): PixelBuf {
  const b = createBuf(18, 19), r = RAMPS.clothGreen;
  const s = shape.union(shape.ellipse(9, 12.5, 7.8, 6), shape.poly([[6, 8], [5, 2], [13, 2], [12, 8]]));
  shade(b, s, r, form.sphere(8.5, 11, 8.6, 8.4), { gloss: 0 });
  rect(b, 5, 6, 8, 1, RAMPS.gold[T.BASE]); rect(b, 6, 7, 6, 1, RAMPS.gold[T.SHADE]);
  for (const [x, y] of [[6, 1], [9, 0], [11, 2]] as const) { rect(b, x, y, 3, 2, RAMPS.gold[T.LIGHT]); setPx(b, x + 2, y + 1, RAMPS.gold[T.SHADE]); setPx(b, x, y, RAMPS.gold[T.SHINE]); }
  stepTones(b, shape.rect(8, 9, 1, 7), -1); stepTones(b, shape.rect(12, 10, 1, 5), -1);
  return b;
}
/** 눈뭉치 */
export function snowball(r: number): PixelBuf {
  const b = createBuf(Math.ceil(r * 2) + 2, Math.ceil(r * 2) + 2), c = r + 1;
  ball(b, c, c, r, r, RAMPS.hairWhite, { gloss: 0.6 });
  return b;
}
/** 씨앗 폭탄(심지) */
export function seedBomb(): PixelBuf {
  return ascii(`
    ......67..
    .....5....
    ..1222....
    .123332...
    1234533...
    1234332...
    1233322...
    .12222....
    ..1111....`, { ...rampKey(RAMPS.darkStone), 6: M('gold4'), 7: M('ember2'), 5: RAMPS.darkStone[4] });
}
/** 작은 해골 장식 */
export function skullCharm(): PixelBuf {
  return ascii(`
    .34443.
    3444443
    3114113
    3114113
    .34143.
    ..323..
    ..212..`, rampKey(RAMPS.bone));
}
/** 깃털 한 장(위를 봄) */
export function feather(ramp: Ramp, len = 10): PixelBuf {
  const b = createBuf(6, len + 2);
  leaf(b, [3, len + 1], -Math.PI / 2, len, 4.4, 0.25, ramp);
  dot(b, 3, len, ramp[T.SHADE]);
  return b;
}
