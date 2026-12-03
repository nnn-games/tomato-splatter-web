// 룬 24종, 보석 6×5, 물약 13종, 골드, 부활 씨앗, 수확 상자와 줍는 것들(24×24).
import { GEMS } from '@/data/gems';
import { POTIONS } from '@/data/potions';
import { RUNES } from '@/data/runes';
import { asciiRows, createBuf, glow, M, outline, setPx, shade, form, shape, sparkle, type PixelBuf, type Pt, type Ramp } from '../core';
import { animate, sprite, wave, type ArtRegistry } from '../registry';
import { leaf, seed, tomatoFace } from './motifParts';
import { fillHoles, Pen, RAMPS as Q, T } from './pen';

const icon = (draw: (p: Pen, b: PixelBuf) => void, w = 24, h = 24): PixelBuf => { const b = createBuf(w, h); draw(new Pen(b), b); return outline(fillHoles(b)); };

/* ── 룬 ── */

/** 텃밭의 한 해를 적는 글자. 9×9 안의 획. 뜻 그림을 세 획 안팎으로 줄였다 */
const GLYPHS: Readonly<Record<string, string>> = {
  R01: `.........\n.........\n....#....\n...###...\n..#####..\n...###...\n....#....\n.........\n#########`,
  R02: `#########\n.........\n.###.###.\n.........\n#########\n.........\n.#.#.#.#.\n.........\n#########`,
  R03: `....#....\n....#....\n...#.#...\n..#...#..\n.#.....#.\n.#..#..#.\n.#.....#.\n..#...#..\n...###...`,
  R04: `#.......#\n##.....##\n.##...##.\n..##.##..\n....#....\n....#....\n....#....\n....#....\n..#####..`,
  R05: `#########\n....#....\n....#....\n...###...\n..#.#.#..\n.#..#..#.\n#...#...#\n....#....\n....#....`,
  R06: `....#....\n.#..#..#.\n..#...#..\n...###...\n##.###.##\n...###...\n..#...#..\n.#..#..#.\n....#....`,
  R07: `#########\n.........\n.#..#..#.\n.#..#..#.\n...#..#..\n#..#..#..\n#....#...\n..#..#...\n..#......`,
  R08: `......###\n....####.\n..###..#.\n..#...##.\n.#...##..\n.#.###...\n.###.....\n.#.......\n#........`,
  R09: `....#....\n....#.##.\n....##...\n.##.#....\n...##....\n....#.##.\n....##...\n....#....\n...###...`,
  R10: `....#....\n...##....\n..#.#....\n.#..#....\n....#..#.\n....#.#..\n....##...\n....#....\n....#....`,
  R11: `..####...\n.#....#..\n.#.##.#..\n.#.#..#..\n.#..##...\n..#......\n...###...\n......#..\n...###...`,
  R12: `.##...##.\n#..#.#..#\n#..#.#..#\n.#######.\n...###...\n..#####..\n...###...\n..#####..\n....#....`,
  R13: `...###...\n..#...#..\n.##.#.##.\n#..###..#\n#.#####.#\n#..###..#\n.##.#.##.\n..#...#..\n...###...`,
  R14: `.....##..\n....#..#.\n.......#.\n#######..\n.........\n#####....\n.....#...\n..#..#...\n...##....`,
  R15: `#########\n..#...#..\n..##.##..\n...#.#...\n.###.###.\n...#.#...\n..##.##..\n..#...#..\n#########`,
  R16: `......##.\n....##...\n..##.....\n.######..\n....##...\n...##....\n..##..#..\n.##..#...\n#...#....`,
  R17: `....##...\n....#....\n..##.##..\n.#.....#.\n#.......#\n#...#...#\n#.......#\n.#.....#.\n..#####..`,
  R18: `..#####..\n.#.....#.\n........#\n........#\n.......#.\n.....##..\n...##....\n..#......\n.#.......`,
  R19: `....#....\n.#..#..#.\n..#.#.#..\n...###...\n#########\n...###...\n..#.#.#..\n.#..#..#.\n....#....`,
  R20: `..#...#..\n..#...#..\n.###.###.\n..#...#..\n.........\n...###...\n..#####..\n...###...\n#########`,
  R21: `.#######.\n.#.....#.\n..#...#..\n..#####..\n.#.....#.\n#..#.#..#\n#.#...#.#\n#..#.#..#\n.#######.`,
  R22: `...#.....\n....#....\n...#..#..\n......#..\n.....#...\n.........\n...###...\n..#####..\n#########`,
  R23: `....#....\n...#.#...\n..#...#..\n.#..#..#.\n#..#.#..#\n..#...#..\n.#.....#.\n#.......#\n#########`,
  R24: `....#....\n..#.#.#..\n.#..#..#.\n.#..#..#.\n..#.#.#..\n...###...\n.#######.\n.#.....#.\n.#######.`,
};
/** 철마다 다른 돌판과 빛: 봄 둥근 조약돌 · 여름 육각 · 가을 방패꼴 · 겨울 깨진 조각 */
const SEASONS: readonly { pts: Pt[]; stone: Ramp; light: Ramp; glow: string }[] = [
  { pts: [[-7, -8], [0, -10], [7, -8], [9.4, 0], [7.4, 8], [0, 10], [-7.4, 8], [-9.4, 0]], stone: Q.stone, light: Q.leaf, glow: '#90c04c' },
  { pts: [[0, -10.6], [9, -6], [9, 6], [0, 10.6], [-9, 6], [-9, -6]], stone: Q.leather, light: Q.gold, glow: '#fcd34f' },
  { pts: [[-9, -9], [0, -10], [9, -9], [8.6, 2], [5, 7.6], [0, 10.6], [-5, 7.6], [-8.6, 2]], stone: Q.darkStone, light: Q.fire, glow: '#fb892a' },
  { pts: [[-5, -10], [3, -10.6], [9.4, -5], [8, 2], [9, 7], [2, 10.6], [-4, 9], [-9.4, 8], [-8, 0], [-9, -6]], stone: Q.obsidian, light: Q.ice, glow: '#a6e7e6' },
];
/** 철 안에서 돌을 조금씩 돌려 실루엣도 갈리게 한다 */
export function runeIcon(id: string, order: number): PixelBuf {
  const k = order <= 6 ? 0 : order <= 16 ? 1 : order <= 20 ? 2 : 3, S = SEASONS[k], step = k === 0 ? order - 1 : k === 1 ? order - 7 : k === 2 ? order - 17 : order - 21;
  const b = createBuf(24, 24), p = new Pen(b, { s: 0.94 }), tilt = [0, 1, -1, 0.5, -0.5, 1.4][step % 6];
  const pts = S.pts.map(([x, y], i): Pt => [x + (i % 3 === step % 3 ? -tilt * 0.6 : 0), y + (i % 2 === step % 2 ? tilt * 0.5 : 0)]);
  const s = k === 0 ? p.curve(pts, 5) : p.poly(pts);
  // 판의 두께: 아래로 한 칸 어두운 옆면
  p.tone(shape.move(s, 0, 1), S.stone, T.DEEP);
  p.fill(s, S.stone, { w: 2.2, sharp: true, gloss: 0.4, texture: (x, y) => (((x * 7 + y * 13 + order * 5) % 11) - 5) * 0.012 });
  // 새김: 획마다 오른쪽 아래에 깎인 그늘, 획은 빛
  const rows = asciiRows(GLYPHS[id] ?? GLYPHS.R01);
  const on = (x: number, y: number): boolean => rows[y]?.[x] === '#';
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    const X = 7 + x, Y = 7 + y;
    if (on(x, y)) setPx(b, X, Y, S.light[k >= 1 && !on(x, y - 1) ? T.SHINE : on(x, y + 1) ? T.LIGHT : T.BASE]);
    else if (on(x - 1, y) || on(x, y - 1) || on(x - 1, y - 1)) setPx(b, X, Y, S.stone[T.DEEP]);
  }
  fillHoles(b);
  outline(b);
  const glyphInks = [S.light[T.SHINE], S.light[T.LIGHT], S.light[T.BASE]];
  if (k >= 1) glow(b, S.glow, { radius: k === 1 ? 1 : k === 2 ? 2 : 2, strength: 0.28 + k * 0.1 });
  if (k >= 2) glow(b, S.light[T.BASE], { radius: 1, strength: 0.35, only: glyphInks, mode: 'screen' });
  if (k === 3) { sparkle(b, 3 + (step * 5) % 4, 4, 1, S.light[T.LIGHT]); sparkle(b, 20, 18 - step, 1, S.light[T.LIGHT]); }
  return b;
}

/* ── 보석 ── */

const MOON: Ramp = ['#2a2a5a', '#5a62a6', '#8f98d2', '#c3caf0', '#e8ecff', '#fffdf6'].map((h) => parseInt(h.slice(1) + 'ff', 16) >>> 0);
const GEM_RAMPS: Readonly<Record<string, Ramp>> = { ruby: Q.clothRed, sapphire: Q.lightning, topaz: Q.gold, emerald: Q.leaf, garnet: Q.tomato, moon: MOON };
const RUBY: Ramp = ['#3a0620', '#850d3a', '#c21650', '#ee3a66', '#ff8a96', '#ffe0dc'].map((h) => parseInt(h.slice(1) + 'ff', 16) >>> 0);
const ngon = (n: number, r: number, rot: number, sy = 1): Pt[] => Array.from({ length: n }, (_, i) => { const a = ((rot + (i * 360) / n) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r * sy]; });
const OUTLINE: Readonly<Record<string, (r: number, grade: number) => Pt[]>> = {
  ruby: (r) => ngon(8, r, 22.5), sapphire: (r) => ngon(6, r, -90, 1.06), topaz: (r) => [[-r, -r * 0.62], [-r * 0.6, -r], [r * 0.6, -r], [r, -r * 0.62], [0, r * 1.05]], emerald: (r) => [[-r * 0.5, -r], [r * 0.5, -r], [r * 0.82, -r * 0.6], [r * 0.82, r * 0.6], [r * 0.5, r], [-r * 0.5, r], [-r * 0.82, r * 0.6], [-r * 0.82, -r * 0.6]],
  garnet: (r) => [[0, -r * 1.1], [r * 0.55, -r * 0.3], [r * 0.85, r * 0.35], [r * 0.5, r * 0.9], [-r * 0.5, r * 0.9], [-r * 0.85, r * 0.35], [-r * 0.55, -r * 0.3]], moon: (r) => ngon(12, r, 15),
};
export function gemIcon(family: string, grade: number): PixelBuf {
  const r = family === 'ruby' ? RUBY : GEM_RAMPS[family] ?? Q.crystal, size = [4.2, 5.6, 7, 8.6, 9.8][grade - 1], b = createBuf(24, 24), p = new Pen(b);
  const o = (OUTLINE[family] ?? OUTLINE.ruby)(size, grade), table = o.map(([x, y]): Pt => [x * 0.52 - size * 0.04, y * 0.5 - size * 0.06]);
  if (family === 'moon') {
    p.ball(0, 0, size, size, r, { bounce: 0.6, gloss: 1 });
    if (grade >= 2) { p.tone(shape.sub(p.oval(0, 0, size * 0.62, size * 0.62), p.oval(size * 0.28, -size * 0.12, size * 0.5, size * 0.5)), r, T.SHINE); p.tone(p.oval(size * 0.36, size * 0.36, size * 0.16, size * 0.16), r, T.SHADE); }
    if (grade >= 4) for (const [x, y] of [[0.4, -0.5], [0.62, 0]] as Pt[]) p.dot(x * size, y * size, r[T.SHINE]);
  } else {
    // 깎은 면마다 왼쪽 위를 향한 정도로 밝기를 고른다
    o.forEach((a, i) => {
      const n = (i + 1) % o.length, mx = (a[0] + o[n][0]) / 2, my = (a[1] + o[n][1]) / 2, l = (-mx * 0.6 - my * 0.8) / Math.hypot(mx, my);
      p.tone(p.poly([a, o[n], table[n], table[i]]), r, l > 0.75 ? T.LIGHT : l > 0.1 ? T.BASE : l > -0.6 ? T.SHADE : T.DEEP);
    });
    if (grade === 1) p.tone(p.poly(table), r, T.LIGHT);
    if (grade >= 2) { p.tone(p.poly(table), r, T.BASE); const c: Pt = [0, 0]; p.tone(p.poly([table[0], ...table.slice(Math.floor(o.length / 2)), c]), r, T.LIGHT); }
    if (grade >= 3) p.tone(p.path([[-size * 0.34, -size * 0.1], [-size * 0.08, -size * 0.4]], 1.1), r, T.SHINE);
    if (grade >= 4) { p.tone(p.path([[size * 0.1, size * 0.62], [size * 0.5, size * 0.3]], 0.9), r, T.LIGHT); p.dot(-size * 0.62, -size * 0.3, r[T.SHINE]); }
    if (family === 'garnet' && grade >= 3) { seed(p, size * 0.12, size * 0.2, size * 0.16, 0.3); }
  }
  if (grade === 1) { p.dot(-1.4, -1.6, r[T.SHINE]); p.dot(2.6, 3, r[T.LIGHT]); }
  fillHoles(b); outline(b);
  if (grade >= 4) glow(b, r[T.BASE], { radius: grade - 3, strength: 0.4 });
  if (grade === 5) { sparkle(b, 6, 5, 2, r[T.LIGHT]); sparkle(b, 18, 17, 1, r[T.LIGHT]); }
  return b;
}

/* ── 물약 ── */

const LIQ: Readonly<Record<string, Ramp>> = { life: Q.tomato, mana: ['#10243f', '#1c4a7a', '#2a78b4', '#46a8e0', '#8ad4f6', '#eafaff'].map((h) => parseInt(h.slice(1) + 'ff', 16) >>> 0), rejuv: Q.clothPurple };
export function potionIcon(kind: string, tier: number): PixelBuf {
  const L = LIQ[kind] ?? Q.tomato;
  return icon((p0) => {
    // 5단 왕관 병은 꼭대기가 칸을 넘지 않게 조금 줄여 내린다
    const p = tier === 5 ? p0.sub(0, 1.2, 0.9) : p0;
    if (kind === 'rejuv') {
      // 잔: 1 나무잔 · 2 은술잔 · 3 금잔
      const c = [Q.wood, Q.iron, Q.gold][tier - 1] ?? Q.gold, w = [5.6, 6.2, 7][tier - 1] ?? 7;
      p.fill(p.poly([[-4, 10.4], [4, 10.4], [4.6, 8.4], [1.4, 7], [1.4, 2.4], [-1.4, 2.4], [-1.4, 7], [-4.6, 8.4]]), c, { w: 1.4, gloss: 1 });
      p.fill(p.curve([[-w, -6.4], [w, -6.4], [w * 0.92, -1], [2, 3.4], [-2, 3.4], [-w * 0.92, -1]], 5), c, { w: 3, gloss: 1 });
      p.tone(p.oval(0, -6.4, w, 2.4), c, T.LIGHT); p.tone(p.oval(0, -6.2, w - 1.4, 1.6), L, T.LIGHT); p.tone(p.oval(-1.4, -6.4, w * 0.3, 0.7), L, T.SHINE);
      if (tier >= 2) { p.ball(0, -1.4, 1.6, 1.6, Q.tomato, { gloss: 1 }); for (const f of [-1, 1]) p.fill(p.stroke([[f * w, -5], [f * (w + 3.4), -3], [f * (w - 1), 1]], 1.4), c, { w: 1 }); }
      if (tier >= 3) { for (const x of [-4, 4]) p.ball(x, -2.4, 1.1, 1.1, Q.ice, { gloss: 1 }); leaf(p, Q.leaf, 2, -7, 8, -11, 2.2); }
      for (const [x, y] of [[-2, -9.4], [1.6, -10.6]] as Pt[]) if (tier > 1) p.tone(p.oval(x, y, 0.9, 0.9), L, T.SHINE);
      return;
    }
    const bodies: Pt[][] = [
      [[-2.6, -2], [2.6, -2], [3.4, 1], [3.4, 7], [2, 9], [-2, 9], [-3.4, 7], [-3.4, 1]],
      [[-2, -4], [2, -4], [5.4, 1], [5.4, 5.6], [3, 9.4], [-3, 9.4], [-5.4, 5.6], [-5.4, 1]],
      [[-2, -5], [2, -5], [3, 0], [7, 7.4], [6, 10], [-6, 10], [-7, 7.4], [-3, 0]],
      [[-2.2, -5], [2.2, -5], [6.6, -2.6], [6.6, 8], [4.8, 10], [-4.8, 10], [-6.6, 8], [-6.6, -2.6]],
      [[-2.4, -5], [2.4, -5], [7.6, 0], [8.4, 4.4], [5, 10], [-5, 10], [-8.4, 4.4], [-7.6, 0]],
    ];
    const pts = bodies[tier - 1] ?? bodies[0], s = tier === 4 ? p.poly(pts) : p.curve(pts, 5), top = [0.4, -0.6, 0.6, -3, -1][tier - 1];
    const neckY = pts[0][1] - 3.4;
    p.tone(p.box(-2, neckY, 4, 4.4), Q.ice, T.LIGHT); p.tone(p.box(-2, neckY, 1.2, 4.4), Q.ice, T.SHINE);
    p.tone(s, Q.ice, T.LIGHT);
    const liquid = shape.and(s, p.local((_x, y) => y > top));
    shade(p.b, liquid, L, form.bevel(liquid, 24, 24, 3), { gloss: 0.4, bounce: 0.6 });
    p.tone(shape.and(s, p.local((x, y) => y > top && y < top + 1.1)), L, T.LIGHT);
    p.tone(shape.and(s, p.path([[pts[pts.length - 1][0] + 1.6, pts[pts.length - 1][1] + 1], [pts[pts.length - 2][0] + 2, pts[pts.length - 2][1] - 1]], 1)), L, T.SHINE);
    for (const [x, y, r] of [[1, 4, 0.9], [-0.6, 6.4, 0.7], [2.4, 6.6, 0.6]] as const) p.tone(p.oval(x, y, r, r), L, T.LIGHT);
    p.fill(p.box(-2.6, neckY + 1.4, 5.2, 1.6, 0.6), tier >= 4 ? Q.gold : Q.leather, { w: 1 });
    if (tier <= 3) p.fill(p.box(-1.8, neckY - 2.4, 3.6, 3, 1), Q.wood, { w: 1.1 });
    if (tier === 4) { p.ball(0, neckY - 1, 2.2, 2, Q.gold, { gloss: 1 }); p.tone(p.box(-6.6, 5, 13.2, 1.2), Q.gold, T.BASE); }
    if (tier === 5) { p.fill(p.poly([[-3, neckY + 1], [-3.6, neckY - 3.4], [-1.4, neckY - 1.4], [0, neckY - 4], [1.4, neckY - 1.4], [3.6, neckY - 3.4], [3, neckY + 1]]), Q.gold, { w: 1.2, gloss: 1 }); for (const f of [-1, 1]) p.fill(p.stroke([[f * 4, -3], [f * 10, -1], [f * 8.4, 5]], 1.3), Q.gold, { w: 1 }); }
    if (kind === 'life') { if (tier >= 2) leaf(p, Q.leaf, 2, neckY + 2, 6, neckY, 1.4); } else p.tone(p.star(tier >= 3 ? -1.6 : -1, 5, tier >= 3 ? 2 : 1.4, 0.6, 4), L, T.SHINE);
  });
}

/* ── 골드·씨앗·상자·줍는 것 ── */

const coin = (p: Pen, x: number, y: number, s = 3.6): void => { p.tone(p.oval(x, y + 1.2, s, s * 0.7), Q.gold, T.DEEP); p.fill(p.oval(x, y, s, s * 0.7), Q.gold, { w: 1.2, gloss: 1 }); p.tone(p.oval(x, y, s * 0.45, s * 0.3), Q.gold, T.SHADE); };
function goldIcon(n: number): PixelBuf {
  const spots: Pt[][] = [[[0, 2]], [[-3, 4], [3.6, 3], [0, -0.6]], [[-6, 6], [0, 7], [6, 5.6], [-3.4, 2.4], [3.6, 1.6], [0, -2]], [[-7, 7], [-2, 8], [3.4, 8], [7.4, 6], [-5, 3.4], [0, 4], [5, 2.6], [-2.6, -0.4], [2.6, -1], [0, -4.6]]];
  const b = icon((p0) => { const p = n === 4 ? p0.sub(0, 0, 0.88) : p0; for (const [x, y] of spots[n - 1]) coin(p, x, y, n === 1 ? 6.6 : n === 2 ? 4.6 : 3.8); if (n === 1) { p.tone(p.star(0, 2, 3, 1.2, 5), Q.gold, T.LIGHT); } });
  if (n >= 3) sparkle(b, 7, 7, 1, M('lemon'));
  return b;
}
function reviveSeed(t: number): PixelBuf {
  const b = createBuf(24, 24), p = new Pen(b, { y: 13, s: 0.9 }), k = wave(t);
  seed(p, 0, 4 + k * 0.4, 4.8, 0.12, Q.seed);
  p.tone(p.stroke([[-0.6, -2], [1.4, 4], [0, 9]], 1), Q.seed, T.SHADE);
  p.fill(p.stroke([[0, -2], [-0.6, -5], [0.4, -8]], 1.6), Q.leaf, { w: 1 });
  leaf(p, Q.leaf, 0, -7, -7, -9 + k * 0.6, 2.4); leaf(p, Q.leaf, 0, -7, 7, -10 - k * 0.6, 2.6);
  p.tone(p.poly([[-1.6, 3], [0, 4.6], [1.6, 3], [0, 6.4]]), Q.tomato, T.BASE);
  outline(b);
  glow(b, '#fcd34f', { radius: 2, strength: 0.4 + k * 0.12 });
  for (const [x, y, ph] of [[4, 14, 0], [20, 10, 0.33], [18, 19, 0.66]] as const) if (wave(t, ph) > 0) sparkle(b, x, Math.round(y - 2 * t), 1, M('gold4'));
  return b;
}
/** 수확 상자. open 0 닫힘, 1 활짝. tier가 높을수록 쇠·금·보석이 붙는다 */
export function chestIcon(open: number, tier: 0 | 1 | 2 = 1): PixelBuf {
  const b = createBuf(32, 28), wood = tier === 2 ? Q.clothRed : Q.wood, band = tier === 0 ? Q.iron : Q.gold;
  const p = new Pen(b, { x: 16, y: 16 });
  const lift = Math.round(open * 5);
  if (open > 0) {
    // 열린 속: 빛과 전리품
    p.fill(p.poly([[-11, -2 - lift], [11, -2 - lift], [12, 1], [-12, 1]]), Q.darkLeather, { w: 1.4, bias: -0.2 });
    p.tone(p.poly([[-10, 0], [10, 0], [8, -3 - lift], [-8, -3 - lift]]), Q.gold, T.LIGHT); p.tone(p.poly([[-7, 0], [7, 0], [5, -2 - lift], [-5, -2 - lift]]), Q.gold, T.SHINE);
    for (const [x, y] of [[-7, 0], [-2, -1], [3, 0], [8, 0]] as Pt[]) coin(p, x, y, 3);
    if (tier >= 1) { p.tone(p.poly([[5, -4], [7.4, -1.4], [5, 1], [2.6, -1.4]]), Q.ice, T.LIGHT); p.tone(p.poly([[5, -4], [5, -1.4], [2.6, -1.4]]), Q.ice, T.SHINE); }
    tomatoFace(p.sub(-5, -2.4, 0.42), Q.tomato, 0, 0, 8, 'ouch');
  }
  // 몸통
  p.fill(p.poly([[-12, 0], [12, 0], [11, 10.6], [-11, 10.6]]), wood, { w: 2.4 });
  for (const y of [3.4, 7]) p.tone(p.box(-11.4, y, 22.8, 0.9), wood, T.SHADE);
  for (const x of [-11.6, 8.4]) p.fill(p.box(x, 0, 3.2, 11), band, { w: 1.1, gloss: 1 });
  p.fill(p.box(-12, -0.4, 24, 2.2), band, { w: 1, gloss: 1 });
  // 뚜껑
  const ly = -1 - lift * 1.4, squash = 1 - open * 0.45;
  if (open < 1) { const lid = p.curve([[-12, ly + 1], [-11, ly - 6 * squash], [-6, ly - 9 * squash], [6, ly - 9 * squash], [11, ly - 6 * squash], [12, ly + 1]], 4); p.fill(lid, wood, { w: 3 }); for (const x of [-11.6, 8.4]) p.fill(shape.and(lid, p.box(x, -20, 3.2, 24)), band, { w: 1.1, gloss: 1 }); p.fill(p.box(-12, ly - 0.6, 24, 2), band, { w: 1, gloss: 1 }); }
  else { p.fill(p.curve([[-11, -7], [-10, -13], [10, -13], [11, -7]], 4), wood, { w: 2.4, bias: -0.15 }); for (const x of [-10.6, 7.6]) p.fill(p.box(x, -13, 3, 6.4), band, { w: 1, bias: -0.1 }); p.fill(p.box(-11.4, -8, 22.8, 1.9), band, { w: 1 }); }
  // 자물쇠: 토마토 얼굴
  if (open < 1) { p.fill(p.oval(0, 2, 4, 4), band, { w: 1.4, gloss: 1 }); tomatoFace(p.sub(0, 2, 0.4), Q.tomato, 0, 0, 7); }
  else p.fill(p.oval(0, 2, 3, 3), band, { w: 1.2, gloss: 1 });
  for (let i = 0; i < 32; i++) { setPx(b, i, 0, 0); setPx(b, i, 27, 0); } for (let i = 0; i < 28; i++) { setPx(b, 0, i, 0); setPx(b, 31, i, 0); }
  outline(fillHoles(b));
  if (open >= 1) glow(b, '#fcd34f', { radius: 2, strength: 0.45 });
  return b;
}
function heartDrop(t: number): PixelBuf {
  const k = 1 + wave(t) * 0.06;
  return icon((p) => { p.fill(p.curve([[0, 7 * k], [-5, 3], [-7 * k, -1.6], [-5.6, -5.6], [-2.4, -6], [0, -3.4], [2.4, -6], [5.6, -5.6], [7 * k, -1.6], [5, 3]], 6), Q.tomato, { w: 4, bounce: 0.6 }); p.tone(p.oval(-3.4, -3, 1.5, 1), Q.tomato, T.SHINE); leaf(p, Q.leaf, 0, -3, 4, -8, 1.8); leaf(p, Q.leaf, 0, -3, -3.6, -7.4, 1.6); }, 20, 20);
}
function xpOrb(t: number): PixelBuf {
  const b = createBuf(14, 14), p = new Pen(b); p.ball(0, 0, 3.6, 3.6, Q.lightning, { gloss: 1 }); p.tone(p.oval(-1, -1, 1, 1), Q.lightning, T.SHINE); outline(b); glow(b, '#95c9fb', { radius: 2, strength: 0.35 + wave(t) * 0.15 }); return b;
}

export function register(reg: ArtRegistry): void {
  for (const r of RUNES) reg.add(`icon/rune/${r.id}`, () => runeIcon(r.id, r.order));
  for (const g of GEMS) reg.add(`icon/gem/${g.id}`, () => gemIcon(g.family, g.grade));
  for (const p of POTIONS) reg.add(`icon/potion/${p.id}`, () => potionIcon(p.kind, p.tier));
  for (const n of [1, 2, 3, 4]) reg.add(`icon/gold/${n}`, () => goldIcon(n));
  reg.add('icon/loot/seed', () => animate(6, reviveSeed, { fps: 6 }));
  reg.add('icon/loot/heart', () => animate(4, heartDrop, { fps: 6 }));
  reg.add('icon/loot/xp', () => animate(4, xpOrb, { fps: 6 }));
  for (const t of [0, 1, 2] as const) {
    reg.add(`icon/loot/chest${t}_closed`, () => chestIcon(0, t));
    reg.add(`icon/loot/chest${t}_open`, () => chestIcon(1, t));
    reg.add(`icon/loot/chest${t}_opening`, () => sprite([chestIcon(0, t), chestIcon(0.35, t), chestIcon(0.75, t), chestIcon(1, t)], { fps: 10, loop: false }));
  }
  // 이어 부르기 쉬운 이름
  reg.add('icon/loot/gold', () => goldIcon(3));
  reg.add('icon/loot/chest', () => chestIcon(0, 1));
  reg.add('icon/loot/rune', () => runeIcon('R01', 1));
}
