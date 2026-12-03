// NPC 옷차림 부품: 모자·두건·수염·안경 같은 머리 장식과 전용 상의.
import { asciiRows, form, noteRamp, RAMPS, setPx, shade, shape, solid, stepTones, tubeCurve, type PixelBuf, type Ramp } from '../core';
import type { HeadSpec, View } from '../hero/heads';
import type { TopDef } from '../hero/outfits';

export type Extra = NonNullable<HeadSpec['extra']>;
const R = RAMPS;
/** 여러 장식을 차례로. */
export const all = (...list: readonly Extra[]): Extra => (b, v, ox, oy, s, f) => { for (const e of list) e(b, v, ox, oy, s, f); };
const put = (b: PixelBuf, x: number, y: number, r: Ramp, k: number): void => { noteRamp(b, r); setPx(b, Math.round(x), Math.round(y), r[k]); };
const rowsOf = (b: PixelBuf, x: number, y: number, art: string | readonly string[], r: Ramp): void => { noteRamp(b, r); asciiRows(art).forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') setPx(b, x + i, y + j, r[Number(ch)]); })); };

/** 밀짚모자: 챙 + 둥근 춤 + 띠 */
export const strawHat = (ramp: Ramp = R.clothYellow, band: Ramp = R.tomato, lift = 1): Extra => (b, _v, ox, y0) => {
  // 챙이 눈썹(oy+9) 위에서 끝나도록 올려 쓴다
  const oy = y0 - lift;
  const brim = shape.ellipse(ox + 10, oy + 6.6, 11.4, 3.9);
  shade(b, brim, ramp, form.gradient(ox, oy + 2, ox + 19, oy + 11, 0.95, 0.3), { gloss: 0, texture: (x, y) => ((x + y * 2) % 4 === 0 ? -0.14 : 0) });
  stepTones(b, shape.and(brim, shape.ellipse(ox + 11, oy + 5.6, 7.6, 2.4)), -1);
  const crown = shape.union(shape.ellipse(ox + 10, oy + 2, 6.4, 4.6), shape.rect(ox + 3.6, oy + 2, 12.8, 3));
  shade(b, crown, ramp, form.sphere(ox + 10, oy + 3, 7.4, 6), { gloss: 0.2, texture: (x, y) => (y % 2 === 0 && (x + (y >> 1)) % 3 === 0 ? -0.2 : 0) });
  for (let x = 4; x < 16; x++) { put(b, ox + x, oy + 4, band, x < 7 ? 4 : x > 12 ? 2 : 3); put(b, ox + x, oy + 5, band, x < 7 ? 3 : 2); }
  for (const x of [0, 3, 18]) setPx(b, ox + x, oy + 10, 0);
};
/** 머릿수건: 머리를 감싸고 턱 밑이나 뒤에서 묶는다 */
export const kerchief = (ramp: Ramp, dot?: Ramp): Extra => (b, v, ox, oy, sway) => {
  const art: Record<View, string> = {
    down: `
....................
......##########....
....##############..
...################.
..##################
..##################
..##################
..#######....#######
..####..........####
..###............###
..##..............##
..##..............##
...#..............#.
....................
....................`,
    up: `
....................
......##########....
....##############..
...################.
..##################
..##################
..##################
..##################
..##################
..##################
..##################
...################.
....##############..
......##########....
........######......`,
    side: `
....................
......##########....
....#############...
...###############..
..################..
..################..
..##############....
..############......
..###########.......
..##########........
..#########.........
...########.........
....########........
.....########.......
......####..........`,
  };
  const rows = asciiRows(art[v]), mask: [number, number][] = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === '#') mask.push([x, y]); }));
  const set = new Set(mask.map(([x, y]) => x + y * 32));
  shade(b, (x, y) => set.has(Math.floor(x - ox + 1) + Math.floor(y - oy + 1) * 32), ramp, form.sphere(ox + 8.6, oy + 8, 11, 10), { gloss: 0.1, bounce: 0.4 });
  for (const [x, y] of mask) if (dot && (x * 3 + y * 5) % 11 === 0 && y > 1 && y < 11) put(b, ox + x - 1, oy + y - 1, dot, 4);
  // 이마에 삐져나온 흰 머리와 볼 옆 매듭
  if (v === 'down') { for (const [x, y] of [[7, 7], [8, 6], [9, 7], [12, 6], [13, 7], [6, 8]]) put(b, ox + x, oy + y, R.hairWhite, x < 9 ? 5 : 3); rowsOf(b, ox + 16, oy + 12, '32.|433|.21|..2'.split('|'), ramp); }
  if (v === 'up') { rowsOf(b, ox + 7, oy + 12, '432211\n.3..2.', ramp); put(b, ox + 8 + Math.round(sway), oy + 14, ramp, 2); }
};
/** 두건 달린 겉옷의 머리 부분 */
export const hood = (ramp: Ramp, trim: Ramp): Extra => (b, v, ox, oy) => {
  const outer = v === 'side' ? shape.union(shape.ellipse(ox + 9.5, oy + 8, 9, 9), shape.poly([[ox + 1, oy + 5], [ox - 2, oy + 2], [ox + 6, oy]])) : shape.union(shape.ellipse(ox + 10, oy + 8.4, 9.4, 9.2), shape.poly([[ox + 7, oy + 1], [ox + 10, oy - 3], [ox + 13, oy + 1]]));
  const hole = v === 'up' ? shape.rect(-9, -9, 0, 0) : v === 'side' ? shape.ellipse(ox + 14, oy + 11.6, 6, 5.6) : shape.ellipse(ox + 10, oy + 11.6, 6.2, 5.4);
  const s = shape.sub(outer, hole);
  shade(b, s, ramp, form.sphere(ox + 9.5, oy + 8, 10.4, 10), { gloss: 0, bounce: 0.4 });
  // 안쪽 그늘과 테
  for (let y = 0; y < 22; y++) for (let x = -2; x < 24; x++) {
    const px = ox + x + 0.5, py = oy + y + 0.5;
    if (hole(px, py) && (s(px, py - 1) || s(px - 1, py))) stepTones(b, shape.rect(ox + x, oy + y, 1, 1), -1);
    if (s(px, py) && (hole(px + 1, py) || hole(px - 1, py) || hole(px, py + 1))) put(b, ox + x, oy + y, trim, x < 8 ? 4 : 3);
  }
};
/** 넓은 갓 모양 학자 모자 */
export const scholarHat = (ramp: Ramp, trim: Ramp): Extra => (b, _v, ox, oy) => {
  shade(b, shape.ellipse(ox + 10, oy + 5.4, 11, 2.6), ramp, form.gradient(ox, oy + 2, ox + 19, oy + 9, 0.9, 0.3), { gloss: 0.3 });
  shade(b, shape.poly([[ox + 5.4, oy - 4], [ox + 14.6, oy - 4], [ox + 15.6, oy + 5], [ox + 4.4, oy + 5]]), ramp, form.column(ox + 4.4, 11.2), { gloss: 0.3 });
  for (let x = 5; x < 15; x++) put(b, ox + x, oy + 3, trim, x < 8 ? 5 : x > 12 ? 2 : 3);
  for (const [x, y] of [[4, 9], [4, 11], [15, 9], [15, 11]]) put(b, ox + x, oy + y, trim, y > 10 ? 2 : 4);
};
/** 머리띠: 이마에 두르고 뒤로 매듭이 날린다 */
export const headband = (ramp: Ramp): Extra => (b, v, ox, oy, sway) => {
  // 옆모습은 이마 앞 3열을 비운다: 띠 끝이 이마 앞에서 보이면 부리처럼 읽힌다. 띠는 뒤통수 매듭으로 넘어간다
  const front = v === 'side' ? Math.max(...[7, 8].map((y) => { let f = 0; for (let x = 0; x < 20; x++) if (solid(b, ox + x, oy + y)) f = x; return f; })) : 0;
  const x0 = 3, x1 = v === 'side' ? Math.min(17, front - 2) : 17;
  // 띠는 머리 위에만 감는다(머리 윤곽 밖으로 튀어나오면 옆모습에서 부리처럼 읽힌다)
  for (let x = x0; x < x1; x++) for (const [y, k] of [[7, x < 7 ? 5 : x > 13 ? 2 : 4], [8, x < 7 ? 4 : x > 13 ? 1 : 3]] as const) if (solid(b, ox + x, oy + y)) put(b, ox + x, oy + y, ramp, k);
  // 옆모습 매듭: 뒤통수에 작은 매듭, 끈 두 가닥은 아래로 늘어진다
  if (v === 'side') { tubeCurve(b, [[ox + 3, oy + 8], [ox + 1.6, oy + 10], [ox + 1 + sway * 0.6, oy + 14]], 1.6, 1, ramp, { gloss: 0, tidy: false }); tubeCurve(b, [[ox + 3, oy + 8.5], [ox + 3.4, oy + 11], [ox + 3 + sway * 0.6, oy + 13]], 1.4, 0.9, ramp, { gloss: 0, tidy: false }); put(b, ox + 3, oy + 8, ramp, 4); put(b, ox + 2, oy + 8, ramp, 3); }
  if (v === 'up') { tubeCurve(b, [[ox + 10, oy + 8], [ox + 8 + sway, oy + 11], [ox + 7 + sway, oy + 15]], 2.4, 1.6, ramp, { gloss: 0, tidy: false }); tubeCurve(b, [[ox + 10, oy + 8], [ox + 13 + sway, oy + 11], [ox + 13 + sway, oy + 14]], 2.2, 1.4, ramp, { gloss: 0, tidy: false }); }
};
/** 옥수수 껍질 모자: 알갱이 머리 위로 잎이 벌어진다 */
export const cornHat: Extra = (b, v, ox, oy, sway) => {
  const s = shape.union(shape.ellipse(ox + 10, oy + 2, 6, 6), shape.rect(ox + 4, oy + 2, 12, 5));
  shade(b, s, R.seed, form.sphere(ox + 10, oy + 3, 7, 7), { gloss: 0.4, texture: (x, y) => ((x + (y >> 1)) % 3 === 0 || y % 3 === 0 ? -0.24 : 0) });
  for (const [m, l] of [[-1, 1], [1, 0.9]] as const) {
    const leafS = shape.poly([[ox + 10 + m * 1, oy + 8], [ox + 10 + m * 7, oy + 9], [ox + 10 + m * 10 * l + sway * 0.5, oy + 2], [ox + 10 + m * 5, oy + 4]]);
    shade(b, leafS, R.leaf, form.gradient(ox, oy, ox + 20, oy + 10, 0.95, 0.35), { gloss: 0.2 });
  }
  if (v !== 'up') for (let x = 4; x < 16; x++) put(b, ox + x, oy + 8, R.leaf, x < 8 ? 4 : x > 12 ? 2 : 3);
  for (const [x, y] of [[9, -5], [10, -6], [11, -5], [8, -4], [12, -4]]) put(b, ox + x + Math.round(sway * 0.5), oy + y, R.hairBlond, 3 + (x % 2));
};
/** 동그란 안경 */
export const glasses = (ramp: Ramp = R.gold): Extra => (b, v, ox, oy) => {
  if (v === 'up') return;
  const ring = (x: number, y: number): void => { for (const [i, j] of [[0, 0], [1, 0], [2, 0], [3, 0], [0, 1], [3, 1], [0, 2], [3, 2], [0, 3], [1, 3], [2, 3], [3, 3]]) if (!((i === 0 || i === 3) && (j === 0 || j === 3))) put(b, ox + x + i, oy + y + j, ramp, j === 0 ? 3 : 1); };
  if (v === 'down') { ring(5, 10); ring(11, 10); put(b, ox + 9, oy + 11, ramp, 3); put(b, ox + 10, oy + 11, ramp, 3); }
  else { ring(12, 10); for (let x = 9; x < 12; x++) put(b, ox + x, oy + 11, ramp, 3); }
};
/** 긴 수염 */
export const beard = (ramp: Ramp, len: number, chin = false): Extra => (b, v, ox, oy, sway) => {
  if (v === 'up') return;
  // 수염은 광대(눈 아래 oy+13)부터 시작해 눈을 가리지 않는다. 입 자리는 비운다.
  // chin이면 입 아래(oy+15)에서 시작하는 턱수염: 챙 넓은 모자와 함께 쓰면 눈·코·입이 드러나야 얼굴로 읽힌다
  const cx = v === 'side' ? 13 : 10, w = v === 'side' ? 3.5 : 6, top = chin ? 15 : 13, k = chin ? 0.7 : 1;
  const s = shape.union(shape.poly([[ox + cx - w * k, oy + top], [ox + cx + w * k, oy + top], [ox + cx + w * k - 1, oy + top + 3], [ox + cx + 1 + sway, oy + 15 + len], [ox + cx - 1 + sway, oy + 15 + len], [ox + cx - w * k + 1, oy + top + 3]]));
  const mouth = shape.rect(ox + cx - 2, oy + 13.5, 4, 1.6);
  shade(b, chin ? s : shape.sub(s, mouth), ramp, form.sphere(ox + cx - 1, oy + top, w + 2, len + 5), { gloss: 0.3, bounce: 0.4 });
  for (let y = top + 2; y < 14 + len; y += 2) put(b, ox + cx - 1 + (y % 4 ? 1 : 0), oy + y, ramp, 2);
};
/** 콧수염 */
export const mustache = (ramp: Ramp): Extra => (b, v, ox, oy) => {
  if (v === 'down') rowsOf(b, ox + 5, oy + 13, '.443.3222.\n43.....221', ramp);
  if (v === 'side') rowsOf(b, ox + 12, oy + 13, '.4332\n43...', ramp);
};
/** 주름·홍조 */
export const wrinkles = (skin: Ramp): Extra => (b, v, ox, oy) => {
  if (v === 'down') for (const [x, y] of [[5, 13], [14, 13], [6, 14], [13, 14], [8, 9], [11, 9]]) put(b, ox + x, oy + y, skin, 2);
  if (v === 'side') for (const [x, y] of [[12, 13], [11, 14], [14, 9]]) put(b, ox + x, oy + y, skin, 2);
};
/** 눈 위 흉터 */
export const scar: Extra = (b, v, ox, oy) => { if (v === 'down') for (const [x, y] of [[12, 9], [13, 10], [13, 12], [14, 13]]) put(b, ox + x, oy + y, R.flesh, 2); if (v === 'side') for (const [x, y] of [[13, 9], [12, 13]]) put(b, ox + x, oy + y, R.flesh, 2); };
/** 불그스레한 볼 */
export const blush: Extra = (b, v, ox, oy) => { if (v === 'down') for (const x of [5, 6, 13, 14]) put(b, ox + x, oy + 13, R.flesh, 4); if (v === 'side') for (const x of [11, 12]) put(b, ox + x, oy + 13, R.flesh, 4); };

/** 단색 옷(주 천 + 띠 + 앞섶) */
export const plainTop = (main: Ramp, sub: Ramp, trim: Ramp, o: Partial<TopDef> = {}): TopDef => ({
  main, sub, trim, sleeve: { ramp: main, len: 0.8, cuff: sub },
  down: `
.54edc432.
554edc3332
5443dc3332
54433d3322
5443333322
eeddddcccb
4433333222
4433333222
4333333221`,
  up: `
.54433332.
5444333332
5433333332
5433333322
4433333322
eeddddcccb
4433333222
4433333222
4333333221`,
  side: `
.54433ed
5443333d
54333332
54333332
44333322
eedddccb
44333222
44333222
43333221`,
  ...o,
});
/** 앞치마를 덧그린다. */
export const apron = (ramp: Ramp) => (b: PixelBuf, v: View, x: number, y: number): void => {
  noteRamp(b, ramp);
  if (v === 'up') { for (let i = 1; i < 9; i++) setPx(b, x + i, y + 5, ramp[i < 4 ? 4 : 2]); return; }
  const [x0, x1] = v === 'down' ? [2, 8] : [6, 10];
  for (let j = 1; j < 9; j++) for (let i = x0 - (j > 4 ? 1 : 0); i < x1 + (j > 4 && v === 'down' ? 1 : 0); i++) setPx(b, x + i, y + j, ramp[i <= x0 ? 4 : i >= x1 - 1 ? 2 : j === 5 ? 2 : 3]);
};
