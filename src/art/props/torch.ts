// 전장별 횃불·등불(4프레임). 실루엣과 불빛 색이 전장마다 다르다. 32×60, 기준점은 발밑. 빛 번짐은 렌더러의 빛 층이 맡는다.

import type { Sprite } from '@/core/contracts';
import { ball, createBuf, ellipse, form, line, M, mix, paint, poly, RAMPS, rect, setPx, shade, shape, strokeShape, tube, tubeCurve, type PixelBuf, type Ramp } from '../core';
import { animate } from '../registry';
import { kitOf } from '../tiles/kit';
import { box, candle, column, cyl, finish, flame, gem, rock, skull, tone } from './parts';

type Kind = 'brazier' | 'pole' | 'lantern' | 'candles' | 'gem' | 'bowl' | 'skull' | 'ring' | 'lectern' | 'chime' | 'spikes' | 'shards' | 'still' | 'shell' | 'jar' | 'rod';
const STYLE: Readonly<Record<string, readonly [Kind, Ramp, Ramp]>> = {
  forge: ['brazier', RAMPS.fire, RAMPS.darkIron], ice: ['spikes', RAMPS.ice, RAMPS.iron], desert: ['jar', RAMPS.fire, RAMPS.copper], crystal: ['gem', RAMPS.crystal, RAMPS.darkStone], forest: ['pole', RAMPS.fire, RAMPS.leather],
  brass: ['lantern', RAMPS.seed, RAMPS.bronze], gothic: ['candles', RAMPS.tomato, RAMPS.darkIron], sky: ['chime', RAMPS.ice, RAMPS.gold], coral: ['shell', RAMPS.water, RAMPS.crystal], storm: ['rod', RAMPS.lightning, RAMPS.copper],
  crypt: ['skull', RAMPS.poison, RAMPS.bone], rift: ['shards', RAMPS.dark, RAMPS.obsidian], library: ['lectern', RAMPS.seed, RAMPS.wood], astral: ['ring', RAMPS.seed, RAMPS.gold], alchemy: ['still', RAMPS.poison, RAMPS.copper],
};
const TAU = Math.PI * 2;
/** 별자리: 낮은 받침 위에 떠서 오르내리는 빛 구슬과 그 둘레를 도는 기운 고리 둘 */
function ringLantern(b: PixelBuf, g: number, t: number, fire: Ramp, r: Ramp, wall: Ramp): void {
  const cx = 16, oy = g - 30 + Math.round(Math.sin(t * TAU) * 1.5);
  box(b, 9, g - 6, 14, 6, 2, wall);
  for (let y = g - 8; y > oy + 8; y -= 3) setPx(b, cx, y, tone(fire, 3 + ((y + Math.round(t * 12)) % 2)));
  const ring = (rx: number, ry: number, rot: number): ReturnType<typeof shape.ring> => shape.rotate(shape.ring(cx, oy, rx - 1.4, rx, ry / rx), rot, cx, oy);
  const a = ring(11, 4, 0.35 + Math.sin(t * TAU) * 0.08), c = ring(9, 3.2, -0.5 + Math.cos(t * TAU) * 0.08);
  const back = shape.rect(0, 0, 32, oy), front = shape.rect(0, oy, 32, 60);
  paint(b, shape.and(a, back), tone(r, 2)); paint(b, shape.and(c, back), tone(r, 2));
  ball(b, cx, oy, 5, 5, fire, { gloss: 1 });
  paint(b, shape.and(a, front), tone(r, 4)); paint(b, shape.and(c, front), tone(r, 3));
  setPx(b, cx - 2, oy - 2, M('cream'));
}
/** 서재: 비스듬한 독서대 위에 펼친 책, 그 위 촛대 하나. 밑동에 책 두 권 */
function lectern(b: PixelBuf, g: number, t: number, fire: Ramp): void {
  const w = RAMPS.wood, cx = 16;
  box(b, 6, g - 4, 20, 4, 1, RAMPS.clothRed); box(b, 8, g - 7, 15, 3, 1, RAMPS.clothBlue);
  tube(b, cx, g - 7, cx, g - 26, 2, 1.6, w); rect(b, cx - 4, g - 26, 8, 2, tone(w, 3));
  const top = shape.poly([[5, g - 30], [27, g - 35], [27, g - 31], [5, g - 26]]);
  shade(b, top, w, form.barrel(g - 35, 9), { gloss: 0.3 });
  poly(b, [[7, g - 31], [16, g - 33], [16, g - 30], [7, g - 28]], M('bone3')); poly(b, [[16, g - 33], [25, g - 35], [25, g - 32], [16, g - 30]], M('bone2'));
  for (let i = 0; i < 3; i++) { setPx(b, 9 + i * 2, g - 31 - (i >> 1), M('bone1')); setPx(b, 18 + i * 2, g - 33 - (i >> 1), M('bone1')); }
  rect(b, 22, g - 37, 4, 1, tone(RAMPS.bronze, 4));
  candle(b, 22, g - 37, 7, t, { fire });
}
/** 하늘 정원: 높은 장대 끝에 매단 등과 그 아래서 흔들리는 풍경(관 셋), 장대 꼭대기 리본 */
function chimeLantern(b: PixelBuf, g: number, t: number, fire: Ramp, r: Ramp, wall: Ramp): void {
  const cx = 10, ph = t * TAU;
  box(b, 3, g - 5, 14, 5, 2, wall);
  tube(b, cx, g - 4, cx, g - 50, 1.6, 1.3, RAMPS.wood);
  paint(b, strokeShape([[cx, g - 46], [18, g - 47], [24, g - 45]], 1.6, 1.2), tone(r, 3));
  const sw = Math.round(Math.sin(ph) * 1.2), lx = 24 + sw;
  line(b, 24, g - 45, lx, g - 41, tone(r, 2));
  rect(b, lx - 3, g - 41, 7, 2, tone(r, 4)); rect(b, lx - 2, g - 39, 5, 7, fire[(Math.floor(t * 4) % 2) ? 3 : 4]); rect(b, lx - 1, g - 38, 3, 5, fire[5]); rect(b, lx - 3, g - 32, 7, 2, tone(r, 3));
  for (let i = 0; i < 3; i++) { const x = lx - 2 + i * 2 + Math.round(Math.sin(ph + i * 1.7) * 1), l = [7, 10, 6][i]; line(b, lx - 1 + i, g - 30, x, g - 29, tone(r, 2)); rect(b, x, g - 29, 1, l, M('steel4')); setPx(b, x, g - 29, M('frost')); setPx(b, x, g - 30 + l, M('steel2')); }
  const fl = Math.round(Math.sin(ph * 2) * 1.5);
  poly(b, [[cx + 1, g - 51], [cx + 9, g - 50 + fl], [cx + 6, g - 48], [cx + 9, g - 46 + fl], [cx + 1, g - 47]], tone(RAMPS.clothBlue, 4));
}
/** 얼음 성: 눈더미에서 솟은 고드름 셋 위로 떠 있는 차가운 도깨비불 */
function iceSpikes(b: PixelBuf, g: number, t: number, fire: Ramp): void {
  const cx = 16;
  ellipse(b, cx, g - 2, 12, 3.4, M('teal3')); ellipse(b, cx - 1, g - 3, 10, 2.6, M('teal4')); ellipse(b, cx - 3, g - 4, 5, 1.4, M('frost'));
  gem(b, cx - 6, g - 2, 6, 17, -4, RAMPS.ice); gem(b, cx + 6, g - 2, 5, 13, 5, RAMPS.ice); gem(b, cx, g - 3, 8, 24, 0, RAMPS.ice);
  const fy = g - 30 + Math.round(Math.sin(t * TAU) * 1.5);
  flame(b, cx, fy, 12, 19, t, fire);
  ball(b, cx, fy - 3, 2.6, 2.6, fire, { gloss: 1 });
}
/** 균열: 흑요석 받침 돌 위, 보랏빛 어둠 불덩이 둘레를 조각 셋이 돈다 */
function riftShards(b: PixelBuf, g: number, t: number, fire: Ramp, r: Ramp): void {
  const cx = 16, oy = g - 26;
  rock(b, cx, g, 16, 7, r, 4);
  const at = (i: number): [number, number] => { const a = t * TAU + (i * TAU) / 3; return [cx + Math.cos(a) * 10, oy + Math.sin(a) * 4]; };
  for (let i = 0; i < 3; i++) { const [x, y] = at(i); if (y < oy) gem(b, x, y + 4, 4, 8, i - 1, r); }
  ball(b, cx, oy, 6, 6, fire, { gloss: 1, bounce: 0.6 });
  paint(b, shape.ring(cx, oy, 6, 7.2), mix(tone(fire, 4), M('lilac'), 0.3));
  ball(b, cx - 1, oy - 1, 2.4, 2.4, [fire[0], fire[3], fire[4], fire[5], M('lilac'), M('cream')]);
  for (let i = 0; i < 3; i++) { const [x, y] = at(i); if (y >= oy) gem(b, x, y + 4, 4, 8, i - 1, r); }
}
/** 연금술: 작은 화덕의 초록 불 위 구리 솥, 굽은 관이 옆의 받이 플라스크로 이어진다(플라스크 속 약이 빛난다) */
function alchemyStill(b: PixelBuf, g: number, t: number, fire: Ramp, r: Ramp, wall: Ramp): void {
  const px = 12;
  box(b, 3, g - 5, 26, 5, 2, wall);
  for (const s of [-1, 1]) tube(b, px + s * 5, g - 13, px + s * 6, g - 4, 1.2, 1, RAMPS.darkIron);
  flame(b, px, g - 6, 10, 11, t, fire);
  ball(b, px, g - 19, 7.5, 6.5, r, { gloss: 0.9 });
  rect(b, px - 7, g - 15, 15, 1, tone(r, 1));
  tube(b, px, g - 25, px, g - 30, 2, 1.8, r);
  tubeCurve(b, [[px, g - 30], [px + 2, g - 38], [px + 11, g - 38], [px + 14, g - 27]], 1.6, 1.2, r, { gloss: 0.4 });
  // 받이 플라스크: 유리 테 안에 빛나는 약, 위로 오르는 거품
  const fx = 26, fy = g - 13;
  // 유리는 쇠 램프 두 단(테)과 흰 반사 한 점으로만: 색 수를 늘리지 않는다
  rect(b, fx - 1, fy - 13, 3, 9, tone(RAMPS.iron, 4)); rect(b, fx + 1, fy - 13, 1, 9, tone(RAMPS.iron, 2));
  ball(b, fx, fy, 5, 5, fire, { gloss: 0.6 });
  paint(b, shape.ring(fx, fy, 4.2, 5.2), tone(RAMPS.iron, 4));
  setPx(b, fx - 2, fy - 3, M('frost')); setPx(b, fx - 3, fy - 2, M('frost'));
  for (let k = 0; k < 2; k++) { const u = (t + k * 0.5) % 1; setPx(b, fx - 1 + k * 2, Math.round(fy + 2 - u * 6), fire[5]); }
}
/** 산호 궁전: 산호 가지 받침 위에 세운 가리비 껍데기, 그 품에 물빛 진주 불 */
function coralShell(b: PixelBuf, g: number, t: number, fire: Ramp, r: Ramp): void {
  const cx = 16, sy = g - 22;
  for (const [x0, x1, y1] of [[cx, cx - 6, g - 14], [cx, cx + 7, g - 13], [cx, cx, g - 18]] as const) tube(b, x0, g - 2, x1, y1, 2, 1.3, RAMPS.flesh, { gloss: 0 });
  ellipse(b, cx, g - 2, 9, 2.4, tone(RAMPS.sand, 3)); ellipse(b, cx - 1, g - 3, 6, 1.6, tone(RAMPS.sand, 4));
  // 뒤 껍데기: 부채꼴과 골
  const fan = shape.and(shape.ellipse(cx, sy, 13, 12), shape.rect(0, 0, 32, sy + 1));
  shade(b, fan, r, form.sphere(cx, sy - 4, 14, 13), { gloss: 0.3 });
  for (let k = -3; k <= 3; k++) { const a = -Math.PI / 2 + k * 0.38; line(b, cx + Math.cos(a) * 3, sy + Math.sin(a) * 3, cx + Math.cos(a) * 12, sy + Math.sin(a) * 11, tone(r, k < 0 ? 2 : 1), { mode: 'atop' }); }
  rect(b, cx - 4, sy, 9, 2, tone(r, 2)); rect(b, cx - 3, sy + 2, 7, 2, tone(r, 3));
  // 진주와 물빛 불꽃
  const fy = sy - 3 + Math.round(Math.sin(t * TAU));
  flame(b, cx, fy - 2, 8, 12, t, fire);
  ball(b, cx, fy, 3.4, 3.4, fire, { gloss: 1 });
  setPx(b, cx - 1, fy - 1, M('frost'));
}
/** 사막: 모래에 반쯤 묻힌 배부른 흙항아리, 아가리에서 불이 솟는다. 어깨에 금띠와 톱니 무늬 */
function desertJar(b: PixelBuf, g: number, t: number, fire: Ramp, r: Ramp): void {
  const cx = 16, cy = g - 13;
  flame(b, cx, g - 26, 14, 24, t, fire);
  const body = shape.ellipse(cx, cy, 11, 10.5);
  shade(b, body, r, form.sphere(cx - 3, cy - 4, 12, 11), { gloss: 0.15 });
  cyl(b, cx, g - 27, 9, 5, r, { cap: 1.6 });
  rect(b, cx - 6, g - 28, 13, 2, tone(r, 4)); rect(b, cx - 6, g - 28, 13, 1, tone(r, 5));
  for (let x = cx - 9; x <= cx + 9; x++) { const y = cy - 6 + Math.round((Math.abs(x - cx) / 9) ** 2 * 2); setPx(b, x, y, tone(RAMPS.gold, x < cx ? 4 : 3)); setPx(b, x, y + 1, tone(RAMPS.gold, 2)); if ((x & 3) === 0) setPx(b, x, y + 2, tone(r, 1)); }
  // 모래 둔덕이 밑동을 덮는다
  const dune = shape.and(shape.ellipse(cx + 1, g - 1, 14, 5), shape.rect(0, g - 5, 32, 8));
  shade(b, dune, RAMPS.sand, form.sphere(cx - 2, g - 4, 14, 6), { gloss: 0 });
}
/** 폭풍 신전: 돌 받침에 박은 구리 피뢰침, 감긴 코일 다섯 바퀴, 꼭대기 구슬에서 불꽃이 튄다 */
function stormRod(b: PixelBuf, g: number, t: number, i: number, fire: Ramp, r: Ramp, wall: Ramp): void {
  const cx = 16, top = g - 38;
  box(b, 8, g - 6, 16, 6, 3, wall);
  // 코일: 뒤 반바퀴(그늘) → 막대 → 앞 반바퀴(두 줄, 왼쪽이 밝다)
  const turns = [0, 1, 2, 3, 4].map((k) => ({ y: g - 13 - k * 5, rx: 6.5 - k * 0.5 }));
  const arc = (y: number, rx: number, front: boolean): void => { for (let x = -Math.floor(rx); x <= Math.floor(rx); x++) { const d = 1.8 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)), py = Math.round(front ? y + d : y - d); if (front) { setPx(b, cx + x, py, tone(r, x < 0 ? 5 : x < 3 ? 4 : 3)); setPx(b, cx + x, py + 1, tone(r, 2)); } else setPx(b, cx + x, py, tone(r, 1)); } };
  for (const { y, rx } of turns) arc(y, rx, false);
  tube(b, cx, g - 5, cx, top + 4, 1.8, 1.3, r);
  for (const { y, rx } of turns) arc(y, rx, true);
  ball(b, cx, top, 3.4, 3.4, fire, { gloss: 1 });
  // 튀는 번개: 프레임마다 다른 갈래 둘
  const arcs = [[[-1, -2], [-5, -6], [-3, -9], [-8, -13]], [[1, -2], [5, -5], [4, -9], [9, -12]], [[0, -3], [-2, -8], [2, -11], [0, -15]], [[2, -1], [7, -3], [6, -7], [11, -8]]];
  for (const a of [arcs[i % 4], arcs[(i + 2) % 4]]) for (let q = 0; q < a.length - 1; q++) line(b, cx + a[q][0], top + a[q][1], cx + a[q + 1][0], top + a[q + 1][1], q === 0 ? fire[5] : fire[4]);
  void t;
}
export function torch(set: string): Sprite {
  const [kind, fire, r] = STYLE[set], k = kitOf(set);
  return animate(4, (t, i) => {
    const b = createBuf(32, 60), g = 56, cx = 16;
    const only: number[] = [fire[4], fire[5]];
    if (kind === 'brazier') { for (const s of [-1, 1]) tube(b, cx + s * 2, g - 18, cx + s * 8, g - 1, 1.6, 1.3, r); tube(b, cx, g - 18, cx, g, 1.5, 1.3, r); flame(b, cx, g - 24, 15, 24, t, fire); const s = shape.poly([[5, g - 27], [27, g - 27], [22, g - 17], [10, g - 17]]); shade(b, s, r, form.column(5, 22), { metal: true }); rect(b, 4, g - 28, 24, 2, r[4]); rect(b, 4, g - 28, 24, 1, r[5]); for (let x = 7; x < 26; x += 5) rect(b, x, g - 25, 1, 5, r[1]); }
    else if (kind === 'pole') { box(b, 9, g - 5, 14, 5, 2, k.wall); shade(b, shape.rect(cx - 2, g - 34, 4, 30), r, form.column(cx - 2, 4)); for (const y of [g - 30, g - 14]) rect(b, cx - 3, y, 6, 2, RAMPS.darkIron[3]); flame(b, cx, g - 33, 11, 20, t, fire); const s = shape.poly([[cx - 5, g - 39], [cx + 5, g - 39], [cx + 3, g - 31], [cx - 3, g - 31]]); shade(b, s, RAMPS.darkIron, form.column(cx - 5, 10)); }
    else if (kind === 'lantern') { box(b, 8, g - 5, 14, 5, 2, k.wall); tube(b, 12, g - 4, 12, g - 46, 1.7, 1.5, r); paint(b, strokeShape([[12, g - 46], [14, g - 52], [22, g - 50], [21, g - 44]], 2, 1.6), r[3]); const ly = g - 43; rect(b, 17, ly, 9, 2, r[4]); poly(b, [[18, ly], [21.5, ly - 4], [25, ly]], r[3]); rect(b, 18, ly + 2, 7, 9, fire[i % 2 ? 3 : 4]); rect(b, 20, ly + 4, 3, 6, fire[5]); rect(b, 18, ly + 2, 1, 9, r[4]); rect(b, 24, ly + 2, 1, 9, r[2]); rect(b, 17, ly + 11, 9, 2, r[3]); rect(b, 17, ly + 11, 9, 1, r[5]); only.push(fire[3]); }
    else if (kind === 'candles') { cyl(b, cx, g - 6, 16, 6, r, { cap: 2 }); tube(b, cx, g - 6, cx, g - 32, 1.5, 1.4, r); for (const s of [-1, 1]) paint(b, strokeShape([[cx, g - 24], [cx + s * 9, g - 22], [cx + s * 9, g - 31]], 1.8, 1.8), r[s < 0 ? 4 : 2]); for (const [x, y] of [[cx - 10, g - 32], [cx - 1, g - 34], [cx + 8, g - 32]]) { rect(b, x - 1, y, 5, 2, r[4]); candle(b, x, y, 7, t + x * 0.2, { fire }); } }
    else if (kind === 'gem') { column(b, cx, g, 8, 26, k.wall, { flutes: false }); const y = g - 28 + Math.round(Math.sin(t * 6.28)); for (const s of [-1, 1]) paint(b, strokeShape([[cx + s * 4, g - 25], [cx + s * 9, g - 30], [cx + s * 6, g - 38]], 2, 1), r[s < 0 ? 4 : 2]); gem(b, cx, y, 9, 20, 0, fire); only.length = 0; only.push(fire[3], fire[4], fire[5]); }
    else if (kind === 'bowl') { cyl(b, cx, g - 7, 18, 7, k.wall, { cap: 2.4 }); cyl(b, cx, g - 22, 7, 17, r, { cap: 1, metal: true }); flame(b, cx, g - 24, 13, 22, t, fire); const s = shape.and(shape.ellipse(cx, g - 27, 11, 8), shape.rect(0, g - 27, 32, 12)); shade(b, s, r, form.sphere(cx, g - 27, 12, 10), { gloss: 0.4 }); rect(b, cx - 11, g - 28, 22, 2, r[4]); rect(b, cx - 11, g - 28, 22, 1, r[5]); }
    else if (kind === 'ring') ringLantern(b, g, t, fire, r, k.wall);
    else if (kind === 'still') { alchemyStill(b, g, t, fire, r, k.wall); only.push(fire[3]); }
    else if (kind === 'shell') coralShell(b, g, t, fire, r);
    else if (kind === 'jar') desertJar(b, g, t, fire, r);
    else if (kind === 'rod') stormRod(b, g, t, i, fire, r, k.wall);
    else if (kind === 'lectern') lectern(b, g, t, fire);
    else if (kind === 'chime') chimeLantern(b, g, t, fire, r, k.wall);
    else if (kind === 'spikes') { iceSpikes(b, g, t, fire); only.length = 0; only.push(fire[4], fire[5]); }
    else if (kind === 'shards') { riftShards(b, g, t, fire, r); only.length = 0; only.push(fire[4], fire[5]); }
    else { box(b, 8, g - 6, 16, 6, 3, k.wall); tube(b, cx, g - 5, cx, g - 26, 2, 1.7, r); for (const y of [g - 12, g - 20]) ball(b, cx, y, 3, 2, r); flame(b, cx, g - 34, 11, 18, t, fire); skull(b, cx - 6, g - 38, true, fire[i % 2 ? 4 : 3], RAMPS.bone); line(b, cx - 5, g - 38, cx + 4, g - 38, M('brown2')); }
    finish(b, { ground: g - 1 });
    // 빛 번짐은 그리지 않는다: 렌더러가 횃불 자리마다 깜박이는 빛(light.add)을 따로 얹는다. 몸통은 불투명이고 반투명은 바닥 그림자뿐이다
    void only;
    return b;
  }, { fps: 8, ax: 16, ay: 54 });
}
