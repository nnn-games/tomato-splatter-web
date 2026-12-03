// 모티프 1: 칼과 궤적, 방어와 몸, 토마토와 과즙, 불.
import { shape, type Pt, type Shape } from '../core';
import { CREAM, M, RAMPS as Q, T } from './pen';
import { blade, burst, calyx, drop, flame, leaf, polar, rad, seed, spiral, streak, tomatoFace, type Motif } from './motifParts';
import type { Pen } from './pen';

const calyxLeaf = (p: Pen, x: number, y: number): void => calyx(p, Q.leaf, x, y, 7);

const axe: Motif = (p, r, k) => {
  p.fill(p.path([[-1, 12], [1, -10]], 2.6), k, { w: 1.4 });
  p.fill(p.curve([[0, -9.5], [6, -11.5], [11, -8], [12, -2], [9.5, 3.5], [5, 4], [4, 0], [0, -1.5]], 5), r, { w: 2.6, sharp: true, gloss: 1 });
  p.tone(shape.sub(p.oval(5, -3.6, 7.6, 7.6), p.oval(3.2, -3.8, 8, 8), p.box(-14, -14, 14, 28)), r, T.SHINE);
  p.fill(p.poly([[-1, -8], [-5.5, -10], [-5.5, -1], [-1, -3]]), r, { w: 1.6, sharp: true });
};
const gauntlet: Motif = (p, r, k) => {
  p.fill(p.curve([[-7, 12], [5, 12], [6, 4], [9, 0], [9, -6], [5, -9], [-5, -9], [-9, -5], [-9, 1], [-6, 5]], 5), r, { w: 3 });
  for (const x of [-5.5, -1.5, 2.5, 6]) p.fill(p.box(x - 1.9, -10, 3.7, 6.4, 1.6), r, { w: 1.4, gloss: 0.8 });
  p.tone(p.path([[-9, 0], [-3, -1]], 2.6), r, T.SHADE);
  p.fill(p.poly([[-8, 8], [7, 8], [8, 13], [-9, 13]]), k, { w: 1.5 });
};

export const MOTIFS_A = {
  /* 칼과 궤적 */
  // 베기 궤적: 거의 곧은 대각선. 앞(오른쪽 위)이 두껍고 뾰족하며, 꼬리는 두 토막으로 끊긴다(초승달과 다른 실루엣)
  slash: (p, r) => {
    // 거의 곧은 칼자국: 꼬리에서 머리로 두꺼워지다 뾰족하게 끝난다. 꼬리 쪽은 두 토막으로 끊긴다
    const at = (t: number): Pt => [-12 + 24.6 * t, 11 - 22.6 * t - Math.sin(t * Math.PI) * 3.8];
    const run = (t0: number, t1: number, n = 8): Pt[] => Array.from({ length: n }, (_, i) => at(t0 + ((t1 - t0) * i) / (n - 1)));
    const lens = (t0: number, t1: number, w: number, d = 0): Shape => {
      const a = run(t0, t1, 12), side = (sg: number): Pt[] => a.map(([x, y], i) => { const u = i / 11, k = (u < 0.58 ? (u / 0.58) ** 0.8 : ((1 - u) / 0.42) ** 0.9) * w * 0.5 * sg; return [x + k * 0.707 - d, y + k * 0.707 - d]; });
      return p.poly([...side(1), ...side(-1).reverse()]);
    };
    p.tone(lens(0.3, 1.06, 8.4), r, T.SHADE);
    p.tone(lens(0.33, 1.03, 6.2), r, T.BASE);
    p.tone(lens(0.4, 1, 3.4, 0.8), r, T.LIGHT);
    p.tone(lens(0.5, 0.96, 1.4, 1.2), r, T.SHINE);
    p.tone(p.path(run(0.14, 0.25, 4), 2, 2.8), r, T.BASE); p.tone(p.path(run(0.16, 0.24, 3).map(([x, y]): Pt => [x - 0.5, y - 0.5]), 0.8, 1), r, T.LIGHT);
    p.tone(p.path(run(0.01, 0.09, 3), 1.4, 1.8), r, T.SHADE);
  },
  crossSlash: (p, r) => {
    for (const f of [1, -1]) {
      p.tone(p.poly([[-12.5 * f, -12.5], [2.4 * f, -1.8], [12.5 * f, 12.5], [-2.4 * f, 1.8]]), r, T.SHADE);
      p.tone(p.poly([[-12 * f, -12], [1.7 * f, -1.4], [12 * f, 12], [-1.7 * f, 1.4]]), r, T.LIGHT);
      p.tone(p.poly([[-9 * f, -9], [0.9 * f, -0.9], [9 * f, 9], [-0.9 * f, 0.9]]), r, T.SHINE);
    }
    for (const [x, y] of [[0, -10], [10, 0], [0, 10], [-10, 0]] as Pt[]) p.tone(p.poly([[x, y - 2], [x + 1.4, y], [x, y + 2], [x - 1.4, y]]), r, T.LIGHT);
  },
  crescent: (p, r) => {
    p.fill(shape.sub(p.oval(0, 0, 10.5, 11.5), p.oval(-6, 0, 9.5, 10)), r, { w: 3.2, sharp: true, gloss: 1 });
    p.tone(shape.sub(p.oval(0, 0, 10.5, 11.5), p.oval(-1.6, 0, 10.4, 11.2)), r, T.SHINE);
    streak(p, r, -12, -6, -4, -6, 1.2); streak(p, r, -13, 0, -2, 0, 1.6); streak(p, r, -12, 6, -4, 6, 1.2);
  },
  thrust: (p, r, k) => {
    p.tone(p.poly([[-13, -5.5], [2, -2.2], [2, 2.2], [-13, 5.5], [-6, 1.6], [-6, -1.6]]), r, T.SHADE);
    p.tone(p.poly([[-12, -2.6], [4, -1.6], [4, 1.6], [-12, 2.6]]), r, T.BASE);
    p.tone(p.poly([[2, -4.2], [13.5, 0], [2, 4.2], [5, 0]]), k, T.LIGHT);
    p.tone(p.poly([[2, -4.2], [13.5, 0], [4.6, 0]]), k, T.SHINE);
    p.tone(p.poly([[-8, -0.8], [5, -0.6], [5, 0.6], [-8, 0.8]]), r, T.SHINE);
  },
  sword: (p, r, k) => blade(p, r, k),
  greatsword: (p, r, k) => blade(p, r, k, 13.5, 4),
  spiritBlade: (p, r, k) => {
    p.tone(p.curve([[0, -13.5], [4, -9], [3.4, 2], [5, 8], [2.4, 7.4], [1, 13.5], [-1.6, 8.6], [-5, 11], [-3.4, 2], [-4, -9]], 5), r, T.SHADE);
    p.tone(p.poly([[0, -12.6], [2.6, -9], [2.2, 6], [0, 9], [-2.2, 6], [-2.6, -9]]), r, T.BASE);
    p.tone(p.poly([[0, -12.6], [-2.6, -9], [-2.2, 4], [0, 4]]), r, T.LIGHT);
    p.tone(p.poly([[-0.6, -11], [0.5, -9], [0.4, 0], [-0.6, 0]]), r, T.SHINE);
    p.fill(p.poly([[-8, 1], [-6.5, 5], [6.5, 5], [8, 1], [3, 2.6], [-3, 2.6]]), k, { w: 1.4 });
    p.ball(0, 3.6, 1.7, 1.7, r, { gloss: 1 });
  },
  // 바늘: 눈이 뚫린 굵은 몸(3픽셀)과 뾰족한 끝, 눈에 꿴 2픽셀 실이 몸을 한 번 감는다
  needle: (p, r, k) => {
    p.fill(p.path([[-10, 10.5], [11.4, -11.4]], 1.2, 3.6), r, { w: 1.4, gloss: 1 });
    p.tone(p.path([[-8, 7.6], [9.6, -10.2]], 0.6, 1), r, T.SHINE);
    p.tone(p.oval(8.6, -8.6, 0.9, 1.9, Math.PI / 4), r, T.DEEP);
    p.fill(p.stroke([[9, -9], [13, -2], [2, 2], [-6, -6], [-12, -2], [-10, 8]], 2, 1.6), k, { w: 1.2 });
  },
  sickle: (p, r) => {
    p.fill(shape.sub(p.oval(1, -2, 10.5, 10), p.oval(-1.5, 0.5, 9.2, 8.6), p.poly([[-14, -4], [-3, -2], [0, 14], [-14, 14]])), r, { w: 2, sharp: true, gloss: 1 });
    p.tone(p.slash(1, -2, 10.4, 225, 390, 1.4), r, T.SHINE);
    p.tone(p.path([[2, 7], [-4, 13]], 3), Q.leather, T.BASE); p.tone(p.path([[1, 7], [-4.6, 12.6]], 1), Q.leather, T.LIGHT);
  },
  axe,
  axeSpin: (p, r, k) => {
    p.tone(p.slash(0, 0, 13, 20, 170, 4, 1, 'head'), r, T.SHADE); p.tone(p.slash(0, 0, 13, 200, 350, 4, 1, 'head'), r, T.SHADE);
    p.tone(p.slash(0, 0, 13, 40, 170, 2, 1, 'head'), r, T.LIGHT); p.tone(p.slash(0, 0, 13, 220, 350, 2, 1, 'head'), r, T.LIGHT);
    axe(p.sub(0, 0, 0.72, 40), r, k);
  },
  twinAxe: (p, r, k) => {
    p.fill(p.path([[0, 13], [0, -11]], 2.4), k, { w: 1.4 });
    for (const f of [1, -1]) p.fill(p.curve([[0, -8], [f * 6, -10], [f * 10.5, -10], [f * 12, -3], [f * 10.5, 4], [f * 6, 2], [0, 1]], 5), r, { w: 2.4, sharp: true, gloss: 1 });
    p.ball(0, -3.5, 2.2, 2.2, k, { gloss: 1 });
  },
  hammer: (p, r, k) => {
    p.fill(p.path([[0, 13], [0, -4]], 2.8), k, { w: 1.4 });
    p.fill(p.poly([[-10, -11], [10, -11], [11, -9], [11, -3], [10, -1], [-10, -1], [-11, -3], [-11, -9]]), r, { w: 2.4, sharp: true, gloss: 0.8 });
    p.tone(p.box(-5, -11, 1.4, 10), r, T.SHADE); p.tone(p.box(3.6, -11, 1.4, 10), r, T.SHADE);
    p.tone(p.box(-9.6, -10.4, 4, 1.2), r, T.SHINE);
  },
  mace: (p, r, k) => {
    p.fill(p.path([[-9, 12], [1, 0]], 2.6), k, { w: 1.4 });
    for (let i = 0; i < 8; i++) { const a = polar(i * 45 + 20, 10.5), q = polar(i * 45 + 2, 5.6), w = polar(i * 45 + 38, 5.6); p.tone(p.poly([[4 + a[0], -4 + a[1]], [4 + q[0], -4 + q[1]], [4 + w[0], -4 + w[1]]]), r, i > 3 ? T.LIGHT : T.SHADE); }
    p.ball(4, -4, 6.6, 6.6, r, { bounce: 0.5, gloss: 0.8 });
  },
  anvil: (p, r, k) => {
    p.fill(p.poly([[-13, -5], [-7, -8], [10, -8], [10, -3], [5, -1], [3, 2], [4, 6], [8, 8], [8, 11], [-8, 11], [-8, 8], [-4, 6], [-3, 2], [-6, -2], [-10, -2]]), r, { w: 2.2, gloss: 0.6 });
    p.tone(p.poly([[-12, -5], [-7, -8], [10, -8], [10, -6.4], [-6, -6.4]]), r, T.SHINE);
    p.tone(p.poly([[-4, -8], [5, -8], [3, -6], [-2, -6]]), k, T.LIGHT);
    for (const [x, y] of [[-2, -12], [4, -13], [8, -11], [-6, -11]] as Pt[]) p.tone(p.poly([[x, y - 1.4], [x + 1.1, y], [x, y + 1.4], [x - 1.1, y]]), k, T.LIGHT);
  },
  whirl: (p, r) => {
    for (const a of [10, 130, 250]) {
      p.tone(p.slash(0, 0, 13, a, a + 150, 9, 0.86, 'head'), r, T.SHADE);
      p.tone(p.slash(0, 0, 13, a + 20, a + 148, 6, 0.86, 'head'), r, T.BASE);
      p.tone(p.slash(0, 0, 13, a + 45, a + 146, 3, 0.86, 'head'), r, T.SHINE);
    }
    p.tone(p.oval(0, 0, 2.4, 2.2), r, T.LIGHT);
  },
  wave: (p, r) => {
    for (const [x, k, t] of [[-7, T.SHADE, 3.4], [-1.5, T.BASE, 4], [5, T.LIGHT, 4.6]] as const) p.tone(shape.sub(p.oval(x, 0, 6, 12), p.oval(x - t, 0, 6, 11.4)), r, k);
    p.tone(shape.sub(p.oval(5, 0, 6, 12), p.oval(3.8, 0, 6, 11.8)), r, T.SHINE);
  },
  dash: (p, r, k) => {
    for (const [y, l, w] of [[-8, 14, 1.4], [-4, 22, 2.2], [0.5, 25, 3], [5, 20, 2], [9, 12, 1.4]] as const) p.tone(p.path([[-13, y + 2], [-13 + l, y]], 0.6, w), r, y === 0.5 ? T.LIGHT : T.BASE);
    p.tone(p.poly([[4, -6.5], [13.5, 0], [4, 6.5], [7, 0]]), k, T.LIGHT); p.tone(p.poly([[4, -6.5], [13.5, 0], [7, 0]]), k, T.SHINE);
  },
  // 발자국 둘: 안쪽이 오목한 맨발 자국(앞꿈치·뒤꿈치가 이어진 땅콩 모양)과 발가락 넷. 왼발·오른발이 엇갈려 찍힌다
  footsteps: (p, r) => {
    const sole: Pt[] = [[-1.6, -6.4], [1.4, -6.8], [3.2, -5.2], [3.4, -2.4], [2.4, 0.8], [2.6, 3.6], [1.8, 6.2], [0, 7.2], [-1.8, 6.4], [-2.4, 3.8], [-1.2, 0.6], [-2.6, -2.6], [-2.9, -5]];
    for (const [x, y, f, a] of [[-4.8, 3.6, -1, -8], [4.8, -3.6, 1, 10]] as const) {
      const q = p.sub(x, y, 1, a), m = (pt: readonly [number, number]): Pt => [pt[0] * f, pt[1]];
      q.fill(q.curve(sole.map(m), 4), r, { w: 1.8, gloss: 0.5 });
      for (const [tx, ty, ts] of [[-1.7, -8.8, 1.35], [0.4, -9.4, 1.1], [2.2, -8.8, 0.95], [3.5, -7.4, 0.85]] as const) q.fill(q.oval(tx * f, ty, ts, ts), r, { w: 1 });
    }
  },
  boot: (p, r, k) => {
    p.fill(p.curve([[-5, -11], [3, -11], [3, -2], [5, 3], [11, 5], [11.5, 9.5], [-6, 9.5], [-6, 2], [-5, -4]], 6), r, { w: 3, gloss: 0.3 });
    p.tone(p.poly([[-6.5, 9], [12, 9], [12, 11.5], [4, 11.5], [4, 10.4], [0, 10.4], [0, 11.5], [-6.5, 11.5]]), r, T.DEEP);
    p.fill(p.box(-6.4, -12, 10.4, 3.4, 1), k, { w: 1.2 });
    p.tone(p.path([[-5, 2], [3, 1]], 1.4), k, T.BASE);
    leaf(p, Q.bone, -4, -2, -13, -9, 2.6); leaf(p, Q.bone, -4, 1, -13, -2, 2.2);
  },
  roll: (p, r, k) => {
    for (const [x, t] of [[-11, T.DEEP], [-6.5, T.SHADE], [-2, T.BASE]] as const) p.tone(shape.sub(p.oval(x + 3, 0, 6, 8.6), p.oval(x + 5, 0, 6, 8.6)), r, t);
    p.ball(5, 0, 8, 8.4, r, { bounce: 0.5 });
    const c = p.sub(5, 0);
    c.tone(c.path(spiral(1.2, 6, -40, 1.3), 1.5), k, T.LIGHT);
    streak(p, k, -13, 11, 4, 11.4, 1.8); streak(p, k, -12, -11, 0, -11, 1.4);
  },
  wings: (p, r) => {
    for (const f of [1, -1]) for (const [x, y, w] of [[13, -9, 2.8], [13, -3, 2.6], [11, 3, 2.4], [7, 8, 2]] as const) leaf(p, r, f * 1.5, y < 0 ? 1 : 3, f * x, y, w);
  },
  /* 방어와 몸 */
  shield: (p, r, k) => {
    const o: Pt[] = [[0, -12], [5, -10], [11, -9.5], [10.5, 1], [7, 7.5], [0, 13], [-7, 7.5], [-10.5, 1], [-11, -9.5], [-5, -10]];
    p.fill(p.poly(o), r, { w: 2.6, sharp: true, gloss: 1 });
    const i = o.map(([x, y]): Pt => [x * 0.72, y * 0.72]);
    p.fill(p.poly(i), k, { w: 5 });
    p.tone(shape.and(p.poly(i), p.poly([[0, -14], [14, -14], [14, 14], [0, 14]])), k, T.SHADE);
    p.tone(p.box(-1.1, -8, 2.2, 16), r, T.LIGHT); p.tone(p.box(-6.6, -2.4, 13.2, 2.2), r, T.LIGHT);
    p.ball(0, -1.3, 2.4, 2.4, r, { gloss: 1 });
  },
  guardDome: (p, r) => {
    p.tone(p.oval(0, 2, 12, 11), r, T.DEEP); p.flat(p.oval(0, 2, 10.4, 9.4), r[T.SHADE]);
    p.tone(p.ring(0, 2, 10.2, 12, 0.92), r, T.LIGHT);
    for (const a of [-60, 0, 60]) p.tone(p.stroke([polar(a - 90, 10.5), [0, 0], polar(a + 90, 8)], 0.9), r, T.BASE);
    p.tone(p.slash(0, 2, 10, 190, 280, 2.4, 0.92), r, T.SHINE);
  },
  // 금 간 돌판: 모서리가 떨어져 나가고 가운데로 갈라진 금, 금의 왼쪽 위 가장자리에 빛
  cracked: (p, r, k) => {
    const s = shape.sub(p.poly([[-10, -11], [9, -12], [11, -2], [10, 11], [-9, 12], [-11, 1]]), p.poly([[5, -13], [12, -13], [12, -5]]));
    p.fill(s, r, { w: 3.4, sharp: true });
    p.tone(p.poly([[5, -12], [11, -5.4], [9, -4], [4.4, -10]]), k, T.SHADE);
    const crack: Pt[] = [[1, -12], [-1.6, -5], [3, -1], [-2, 5], [1.4, 12]];
    p.flat(p.path(crack, 1.8, 1.2), r[T.LINE]);
    p.tone(p.path(crack.map(([x, y]): Pt => [x - 1.2, y - 0.4]), 0.7), r, T.SHINE);
    p.flat(p.path([[3, -1], [8, 1], [10, -1]], 1), r[T.LINE]); p.flat(p.path([[-2, 5], [-7, 7]], 1), r[T.LINE]);
    for (const [x, y] of [[-7, -8], [6, 7], [-6, 8]] as Pt[]) p.tone(p.box(x, y, 1.4, 1.4), r, T.DEEP);
  },
  cloak: (p, r, k) => {
    p.fill(p.curve([[-4, -11], [4, -11], [9, -3], [11, 11], [6, 9], [3, 12], [0, 9], [-3, 12], [-6, 9], [-11, 11], [-9, -3]], 5), r, { w: 5 });
    for (const x of [-4.5, 0, 4.5]) p.tone(p.stroke([[x * 0.5, -5], [x, 2], [x * 1.5, 9]], 1.1), r, T.SHADE);
    p.fill(p.curve([[-6, -9], [0, -12.5], [6, -9], [4.5, -6], [0, -7.5], [-4.5, -6]], 5), k, { w: 2 });
    p.ball(0, -6.6, 1.6, 1.6, Q.gold, { gloss: 1 });
  },
  // 등껍질: 육각 판 세 칸이 덮인 둥근 등과, 잘린 아래 면의 두꺼운 껍질 겹(겉 띠 · 속 띠)
  hull: (p, r, k) => {
    const dome = shape.and(p.oval(0, 5, 13, 15.4), p.box(-14, -12, 28, 17));
    p.fill(dome, r, { w: 4, gloss: 0.4 });
    const hex = (cx: number, cy: number, rr: number): Pt[] => Array.from({ length: 6 }, (_, i): Pt => { const [u, v] = polar(i * 60 - 90, rr); return [cx + u, cy + v]; });
    for (const [cx, cy, rr, t] of [[0, -4, 4.8, T.LIGHT], [-8.4, 1, 4.2, T.BASE], [8.4, 1, 4.2, T.SHADE]] as const) {
      const h = shape.and(p.poly(hex(cx, cy, rr)), dome);
      p.tone(h, r, t); p.tone(shape.sub(h, p.poly(hex(cx, cy, rr - 1.2))), r, T.DEEP);
    }
    p.tone(p.path([[-3, -6.6], [-0.6, -8.2]], 1), r, T.SHINE);
    p.fill(p.box(-13, 4.4, 26, 3.4, 1.2), r, { w: 1.4 });
    p.fill(p.box(-11, 7.8, 22, 2.6, 1), k, { w: 1.2, bias: 0.15 });
  },
  gauntlet,
  fist: (p, r, k) => {
    gauntlet(p, r, k);
    for (const [x, y, x1, y1] of [[-11, -9, -13, -12], [11, -9, 13, -12], [0, -12, 0, -14]] as const) p.tone(p.path([[x, y], [x1, y1]], 1.6, 0.8), Q.gold, T.LIGHT);
  },
  palm: (p, r, k) => {
    for (const [x, y] of [[-7, -7], [-2.6, -11], [2.4, -11.4], [6.8, -8]] as Pt[]) p.fill(p.path([[x * 0.7, 3], [x, y]], 3.8, 3), r, { w: 1.4 });
    p.fill(p.path([[4, 6], [10.5, 1]], 4, 3), r, { w: 1.4 });
    p.fill(p.curve([[-6.4, 0], [5.4, 0], [6, 7], [3, 11], [-4, 11], [-7, 6]], 5), r, { w: 3 });
    p.tone(p.star(-0.6, 5, 3.6, 1.2, 4, 0), k, T.LIGHT);
  },
  heart: (p, r) => {
    p.fill(p.curve([[0, 12], [-8, 5], [-11.5, -2], [-9.5, -8.6], [-4, -9.4], [0, -5], [4, -9.4], [9.5, -8.6], [11.5, -2], [8, 5]], 6), r, { w: 6, bounce: 0.6 });
    p.tone(p.oval(-5.6, -4.6, 2.4, 1.6, -0.6), r, T.SHINE);
  },
  /* 토마토와 과즙 */
  tomato: (p, r) => tomatoFace(p, r, 0, 1.5, 10.5),
  tomatoOuch: (p, r) => tomatoFace(p, r, 0, 1.5, 10.5, 'ouch'),
  tomatoSlice: (p, r) => {
    p.fill(p.oval(0, 0, 11.5, 11.5), r, { w: 1.6 });
    p.tone(p.oval(0, 0, 9.6, 9.6), Q.flesh, T.LIGHT);
    for (let i = 0; i < 5; i++) {
      const a = i * 72 - 90;
      p.tone(p.curve([polar(a, 2.6), polar(a - 26, 6.6), polar(a - 18, 8.6), polar(a + 18, 8.6), polar(a + 26, 6.6)], 5), Q.flesh, T.SHADE);
      for (const d of [-10, 12]) { const s = polar(a + d, d < 0 ? 5.2 : 6.8); seed(p, s[0], s[1], 1, rad(a + 90)); }
    }
    p.tone(p.slash(0, 0, 11.4, 195, 280, 1.2), r, T.SHINE);
  },
  splat: (p, r) => burst(p, r, 13, 5),
  pop: (p, r) => {
    burst(p, r, 12, 11);
    for (const [x, y, s] of [[-11, -9, 1.8], [11, -8, 1.5], [10, 10, 1.8], [-9, 11, 1.3]] as const) p.ball(x, y, s, s, r);
    seed(p, 3, 4, 1.6, 0.6); seed(p, -4, 2, 1.4, -0.5); seed(p, 1, -4, 1.4, 2.3);
  },
  drop: (p, r) => { drop(p, r, 0, 4, 7, 14); },
  drops: (p, r) => { drop(p, r, -5, 6, 4.6, 10); drop(p, r, 6, 0, 3.8, 9); drop(p, r, 2, 10, 2.4, 5); },
  pool: (p, r) => {
    p.fill(p.local(shape.splat(0, 3, 13, 8, 21, 0.4)), r, { w: 2.4, gloss: 0.8 });
    p.tone(p.oval(-3, 1.5, 5, 2), r, T.LIGHT); p.tone(p.oval(-5, 1, 2, 0.9), r, T.SHINE);
    drop(p, r, 5, -6, 2.4, 6); p.tone(p.ring(5, 3, 2, 3.4, 0.5), r, T.LIGHT);
  },
  pulpHand: (p, r) => {
    p.fill(p.curve([[-6, 13], [6, 13], [7, 6], [9, 1], [5, -2], [-5, -2], [-9, 1], [-7, 6]], 5), r, { w: 4 });
    for (const [x, y, c] of [[-9, -6, -3], [-3.5, -11, -1], [3.5, -11, 1], [9, -6, 3]] as const) p.fill(p.stroke([[x * 0.75, 2], [x * 1.25, y], [x * 0.5 + c, y + 2]], 4.4, 2.4), r, { w: 1.8, gloss: 0.6 });
    for (const [x, y] of [[-4, 4], [4, 6], [0, 9]] as Pt[]) seed(p, x, y, 1.2, x);
  },
  seed: (p, r, k) => {
    seed(p, 0, 2, 7.6, 0.25, r);
    p.tone(p.stroke([[-1, -6], [2, 0], [0, 8]], 1), r, T.SHADE);
    leaf(p, k, 1, -8, 10, -12, 2.6); leaf(p, k, 0, -8, -7, -12.5, 2.2);
  },
  seedMine: (p, r, k) => {
    for (let i = 0; i < 9; i++) { const a = i * 40 - 90; p.tone(p.poly([polar(a, 12.5), polar(a - 12, 7), polar(a + 12, 7)]), k, i > 4 ? T.LIGHT : T.BASE); }
    p.ball(0, 0, 7.8, 7.8, r, { bounce: 0.6 });
    p.tone(p.path([[-4, -1], [-1, 1], [1, -1], [4, 1]], 1.2), r, T.DEEP);
    p.ball(0, -4, 1.4, 1.2, Q.fire, { gloss: 1 });
  },
  seeds: (p, r) => { for (const [x, y, s, a] of [[0, 0, 3.4, 0.3], [-8, 5, 2.6, -0.8], [8, 4, 2.6, 1], [-6, -7, 2.3, -2.4], [7, -7, 2.4, 2.2], [0, 10, 2, 3]] as const) seed(p, x, y, s, a, r); },
  // 연쇄 터짐: 굵은 과즙 띠 하나가 S자로 이어지고, 그 위 세 자리에서 차례로 부푼다(따로 떨어진 구슬이 아니다)
  chainPop: (p, r, k) => {
    p.fill(p.stroke([[-11, 9], [-4, 8], [0, -1], [4, -6], [11, -8]], 3.2, 4.6), r, { w: 1.6 });
    for (const [x, y, s] of [[-8, 7.4, 3.6], [0, -1, 5.2], [9, -7.6, 4]] as const) burst(p.sub(x, y, s / 9), r, 10, Math.round(s * 10));
    p.tone(p.stroke([[-10, 7.6], [-4, 6.6], [-0.6, -2.4]], 0.9), r, T.SHINE);
    for (const [x, y] of [[-12, 3], [5, 3], [12, -2]] as Pt[]) p.tone(p.oval(x, y, 1, 1), k, T.LIGHT);
  },
  jar: (p, r, k) => {
    p.fill(p.curve([[-4, -8], [4, -8], [9, -2], [9, 6], [5, 12], [-5, 12], [-9, 6], [-9, -2]], 6), r, { w: 5, gloss: 0.5 });
    p.fill(p.box(-5.4, -11, 10.8, 3.6, 1), r, { w: 1.4 });
    p.tone(p.poly([[2, -7], [0, -2], [3, 1], [1, 6], [4, 10], [4.8, 4], [5.4, 0]]), k, T.BASE);
    p.tone(p.path([[2, -7], [0, -2], [3, 1], [1, 6], [4, 10]], 1.2), k, T.LIGHT);
    drop(p, k, 9, 9, 2, 4); drop(p, k, 12, 5, 1.4, 3);
  },
  sugar: (p, r, k) => {
    p.tone(p.poly([[-9, -1], [0, -6], [9, -1], [0, 4]]), r, T.SHINE); p.tone(p.poly([[-9, -1], [0, 4], [0, 13], [-9, 8]]), r, T.LIGHT); p.tone(p.poly([[0, 4], [9, -1], [9, 8], [0, 13]]), r, T.SHADE);
    drop(p, k, 0, -6, 3.2, 7);
  },
  target: (p, r, k) => {
    p.tone(p.ring(0, 0, 8.4, 10.6), r, T.BASE); p.tone(p.slash(0, 0, 10.6, 190, 280, 1.4), r, T.SHINE);
    for (const a of [0, 90, 180, 270]) p.tone(p.path([polar(a, 13.4), polar(a, 5)], 2.6, 1), r, T.LIGHT);
    p.ball(0, 0, 2.6, 2.6, k, { gloss: 1 });
  },
  eyeMark: (p, r, k) => {
    p.tone(p.curve([[-13, 0], [-6, -7], [0, -8.4], [6, -7], [13, 0], [6, 6], [0, 7], [-6, 6]], 6), r, T.SHADE);
    p.flat(p.curve([[-10, 0], [-5, -4.6], [0, -5.6], [5, -4.6], [10, 0], [5, 4], [0, 4.8], [-5, 4]], 6), CREAM);
    p.ball(0, -0.4, 4.6, 4.6, k); p.flat(p.oval(0, -0.4, 1.5, 3.2), M('ink')); p.flat(p.oval(-1.8, -2.2, 1, 1), CREAM);
    p.tone(p.stroke([[-12, -2], [0, -14], [12, -2]], 1.6), r, T.LIGHT);
  },
  /* 불 */
  flame: (p, r) => flame(p, r, 0, 12, 10, 25, 2),
  flames: (p, r) => { flame(p, r, -7, 12, 5, 15, -1); flame(p, r, 7, 12, 5, 16, 2); flame(p, r, 0, 12.5, 7, 23, 1); },
  fireball: (p, r) => {
    p.tone(p.curve([[12, 5], [7, 11], [0, 10], [-6, 3], [-13, -11], [-4, -6], [-7, -13], [3, -6], [10, -2]], 5), r, T.SHADE);
    p.tone(p.curve([[10, 5], [6, 9], [1, 8], [-3, 3], [-8, -7], [-1, -3], [-1, -8], [5, -3], [9, 1]], 5), r, T.BASE);
    p.tone(p.oval(5, 4, 4.6, 4.4), r, T.LIGHT); p.tone(p.oval(5.6, 4.6, 2.4, 2.2), r, T.SHINE);
  },
  fireWave: (p, r) => { for (const [x, h, w] of [[-9, 12, 3.6], [-3.4, 17, 4.2], [3, 22, 5], [9.4, 16, 4]] as const) flame(p, r, x, 11, w, h, 2); p.tone(p.poly([[-13, 11], [13, 11], [11, 13], [-11, 13]]), r, T.SHADE); },
  fireGround: (p, r, k) => { p.fill(p.poly([[-13, 8], [-6, 5], [5, 6], [13, 4], [12, 11], [-11, 13]]), k, { w: 2 }); for (const [x, h, w] of [[-8, 11, 3], [0, 18, 4.4], [7.5, 12, 3.4]] as const) flame(p, r, x, 8, w, h, 1); },
  embers: (p, r) => {
    for (const [x, y, s] of [[-7, 7, 3.2], [1, 2, 4.4], [8, 8, 2.6], [7, -6, 3], [-5, -5, 2.4], [0, -11, 1.8], [-11, -9, 1.4]] as const) { p.tone(p.poly([[x, y - s * 1.5], [x + s, y], [x, y + s], [x - s, y]]), r, T.BASE); p.tone(p.poly([[x, y - s * 0.8], [x + s * 0.5, y], [x, y + s * 0.5], [x - s * 0.5, y]]), r, T.SHINE); }
  },
  fireNova: (p, r) => {
    for (let i = 0; i < 8; i++) { const a = i * 45; p.tone(p.poly([polar(a, 13.5), polar(a - 20, 7.5), polar(a + 20, 7.5)]), r, T.SHADE); p.tone(p.poly([polar(a + 6, 11), polar(a - 14, 7), polar(a + 16, 7)]), r, T.BASE); }
    p.tone(p.ring(0, 0, 5.6, 8.6), r, T.LIGHT); p.tone(p.ring(0, 0, 4.6, 6.4), r, T.SHINE); p.tone(p.oval(0, 0, 4.6, 4.6), r, T.DEEP);
  },
  furnace: (p, r, k) => {
    p.fill(p.poly([[-11, 12], [-11, -3], [-7, -10], [0, -12], [7, -10], [11, -3], [11, 12]]), k, { w: 2.2 });
    for (const [x, y, w] of [[-10, -2, 6], [4, -2, 6], [-10, 4, 4], [6, 4, 4], [-6, -8, 5], [2, -8, 5]] as const) p.tone(p.box(x, y, w, 0.9), k, T.DEEP);
    p.flat(p.curve([[-6, 12], [-6, 3], [0, -3], [6, 3], [6, 12]], 5), M('wine'));
    flame(p, r, 0, 12, 5, 13, 1);
  },
  breath: (p, r) => {
    p.tone(p.poly([[-13, -1.6], [2, -8], [8, -10], [13, -9], [12, 0], [13, 9], [8, 9], [2, 8], [-13, 1.6]]), r, T.SHADE);
    p.tone(p.poly([[-12, -1.2], [1, -5.5], [8, -7], [10, 0], [8, 6], [1, 5.5], [-12, 1.2]]), r, T.BASE);
    p.tone(p.poly([[-11, -0.9], [2, -3], [7, -2], [7, 2], [2, 3], [-11, 0.9]]), r, T.LIGHT); p.tone(p.poly([[-11, -0.7], [1, -1.2], [1, 1.2], [-11, 0.7]]), r, T.SHINE);
    for (const [x, y] of [[10, -4], [11, 3], [6, 0]] as Pt[]) p.tone(p.oval(x, y, 1.4, 1.4), r, T.LIGHT);
  },
  bellows: (p, r, k) => {
    p.fill(p.poly([[-11, -8], [4, -2], [4, 2], [-11, 8], [-13, 5], [-13, -5]]), k, { w: 2.4 });
    for (const x of [-10, -7, -4, -1]) p.tone(p.path([[x, -8 + (x + 11) * 0.4], [x, 8 - (x + 11) * 0.4]], 1), k, T.DEEP);
    p.tone(p.path([[-13, -7], [-6, -11]], 2), Q.wood, T.BASE); p.tone(p.path([[-13, 7], [-6, 11]], 2), Q.wood, T.SHADE);
    p.fill(p.poly([[3, -2.4], [8, -1.2], [8, 1.2], [3, 2.4]]), Q.iron, { w: 1 });
    p.tone(p.poly([[8, -1], [13, -5], [12, 0], [13, 5], [8, 1]]), r, T.BASE); p.tone(p.poly([[8, -0.7], [12, -2], [12, 2], [8, 0.7]]), r, T.SHINE);
  },
  coal: (p, r, k) => {
    for (const [x, y, s] of [[-5, 5, 6], [6, 6, 5.4], [1, -3, 6.4]] as const) {
      p.fill(p.poly([[x - s, y + s * 0.2], [x - s * 0.5, y - s * 0.8], [x + s * 0.5, y - s * 0.9], [x + s, y], [x + s * 0.6, y + s * 0.8], [x - s * 0.5, y + s * 0.9]]), k, { w: 2.2, sharp: true });
      p.tone(p.path([[x - s * 0.5, y + s * 0.1], [x, y - s * 0.2], [x + s * 0.1, y + s * 0.4], [x + s * 0.6, y + s * 0.1]], 1.3), r, T.BASE); p.tone(p.path([[x - s * 0.1, y - s * 0.1], [x + s * 0.1, y + s * 0.3]], 1), r, T.SHINE);
    }
  },
  meteor: (p, r, k) => {
    p.tone(p.poly([[-13, -13], [-3, -8], [6, -1], [-1, 6], [-8, -3]]), r, T.SHADE); p.tone(p.poly([[-12, -11], [-2, -6], [5, 0], [0, 5], [-7, -2]]), r, T.BASE); p.tone(p.poly([[-10, -9], [0, -3], [4, 2], [1, 4], [-5, -2]]), r, T.LIGHT);
    p.fill(p.poly([[0, 1], [5, -2], [11, 1], [13, 7], [9, 12], [3, 11], [0, 7]]), k, { w: 3, sharp: true }); p.tone(p.oval(8, 7, 1.5, 1.3), k, T.DEEP); p.tone(p.oval(4, 5, 1, 1), k, T.DEEP);
  },
  sun: (p, r) => {
    for (let i = 0; i < 12; i++) { const a = i * 30; p.tone(p.poly([polar(a, i % 2 ? 11 : 13.5), polar(a - 9, 7), polar(a + 9, 7)]), r, i % 2 ? T.BASE : T.LIGHT); }
    p.ball(0, 0, 7.4, 7.4, r, { gloss: 1, bias: 0.1 });
  },
  lava: (p, r, k) => {
    p.fill(p.poly([[-13, -8], [-6, -12], [4, -10], [8, -12], [13, -6], [12, 5], [13, 10], [4, 12], [-5, 10], [-12, 12]]), k, { w: 2 });
    p.tone(p.path([[-12, -2], [-6, 0], [-3, -5], [3, -3], [5, 3], [11, 2]], 3.4), r, T.SHADE); p.tone(p.path([[-3, -5], [-2, -10]], 2.2), r, T.SHADE); p.tone(p.path([[5, 3], [3, 11]], 2.6), r, T.SHADE);
    p.tone(p.path([[-12, -2], [-6, 0], [-3, -5], [3, -3], [5, 3], [11, 2]], 1.8), r, T.LIGHT); p.tone(p.path([[5, 3], [3, 11]], 1.2), r, T.LIGHT); p.tone(p.path([[-6, 0], [-3, -5], [3, -3]], 0.8), r, T.SHINE);
  },
  ladle: (p, r, k) => {
    p.fill(p.path([[-12, -11], [-2, 0]], 2.4), k, { w: 1.2 });
    p.fill(p.curve([[-6, 0], [8, -5], [10, 2], [6, 8], [-2, 8]], 5), k, { w: 2.6, gloss: 0.8 });
    p.tone(p.oval(2, -2, 6.6, 2.4, -0.35), r, T.LIGHT); p.tone(p.oval(1, -2, 3.4, 1.2, -0.35), r, T.SHINE);
    p.tone(p.stroke([[8, -2], [12, 2], [11, 13]], 3.4, 2), r, T.BASE); p.tone(p.stroke([[8, -2], [11, 3], [11, 12]], 1.4, 1), r, T.SHINE);
  },
  wisp: (p, r) => {
    p.tone(p.curve([[0, 12], [7, 8], [8, 0], [4, -4], [6, -13], [-2, -8], [-8, -1], [-7, 8]], 6), r, T.SHADE); p.tone(p.curve([[0, 10], [5, 7], [5, 1], [2, -2], [3, -8], [-2, -4], [-5, 1], [-5, 7]], 6), r, T.BASE); p.tone(p.oval(0, 4, 3.6, 4.2), r, T.LIGHT);
    p.flat(p.oval(-1.7, 3, 0.9, 1.5), M('ink')); p.flat(p.oval(1.9, 3, 0.9, 1.5), M('ink')); p.flat(p.stroke([[-1.4, 6.4], [0.2, 7.6], [1.8, 6.4]], 0.8), M('ink'));
  },
  chimney: (p, r, k) => {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = -6 + j * 4.4 - (i % 2 ? 1.5 : 0), y = 12 - i * 3.6; p.fill(p.box(x, y - 3.4, 4, 3.2), k, { w: 1 }); }
    p.fill(p.box(-9, -7.6, 18, 3), k, { w: 1 }); flame(p, r, 0, -6, 6, 8, 2);
    for (const [x, y] of [[-9, -10], [9, -11]] as Pt[]) p.tone(p.oval(x, y, 1, 1), r, T.LIGHT);
  },
  /** 껍질이 벗겨져 속살이 드러난 토마토. 벗겨진 띠가 오른쪽으로 말린다 */
  peeled: (p, r) => {
    const body = p.local(shape.blob(-1, 2, 9.6, 8.8, 5, 0.025, 1.2));
    p.fill(body, Q.flesh, { w: 8, bounce: 0.6 });
    p.fill(shape.and(body, p.local((x, y) => x < -2 + y * 0.45)), r, { w: 7, gloss: 0.3 });
    p.tone(shape.and(body, p.local((x, y) => x >= -2 + y * 0.45 && x < -0.8 + y * 0.45)), Q.flesh, T.SHINE);
    for (const [x, y] of [[4, 1], [6, 5], [2, 7], [5, 9]] as Pt[]) seed(p, x, y, 1.1, x);
    p.fill(p.stroke([[-1.6, -6.4], [5, -10.4], [10.6, -8.6], [12, -3], [9, 0]], 3.4, 1.6), r, { w: 1.4, gloss: 0.6 });
    p.tone(p.stroke([[-1, -7.4], [5, -11], [10, -9.4]], 0.9), r, T.SHINE);
    p.tone(p.stroke([[12, -3], [9, 0]], 1.2, 0.8), Q.flesh, T.LIGHT);
    calyxLeaf(p, -3, -6.6);
  },
  /** 물러 터진 토마토: 주저앉은 몸, 갈라진 틈과 흘러내리는 즙, 김 */
  mushy: (p, r) => {
    p.fill(p.local(shape.splat(1, 11.6, 12, 2.6, 9, 0.3)), r, { w: 1.4, gloss: 0.8 });
    p.fill(p.local(shape.blob(0, 3.6, 11, 7.6, 6, 0.07, 1.7)), r, { w: 6, bounce: 0.4, bias: -0.12 });
    p.tone(p.path([[1.4, -3.4], [-0.8, 0.6], [1.6, 4], [-0.4, 8], [0.8, 11.4]], 3, 1.8), Q.flesh, T.LIGHT);
    p.flat(p.path([[1.2, -2.6], [-0.6, 0.8], [1.4, 4], [-0.2, 7.6]], 0.9), M('wine'));
    for (const [x, y] of [[-8, 6], [6, 7.6], [-5, 9]] as Pt[]) p.tone(p.stroke([[x, y], [x + 2.4, y + 0.6]], 0.8), r, T.DEEP);
    p.tone(p.oval(-6, -0.6, 2.4, 1), r, T.SHINE);
    for (const f of [-1, 1]) p.fill(p.poly([[0, -3.6], [f * 4.4, -2.6], [f * 6.4, 0.4], [f * 2, -1.6]]), Q.moss, { w: 1.2 });
    for (const [x, y] of [[-3, 7], [4, 2]] as Pt[]) seed(p, x, y, 1, x);
  },
  /** 터지는 과즙 거품: 큰 거품 하나가 별 모양으로 터지고 작은 거품이 따라 오른다 */
  bubbles: (p, r) => {
    p.fill(p.oval(-3, 3, 7, 7), r, { w: 4, gloss: 1, bounce: 0.6 }); p.tone(p.oval(-5.4, 0.4, 2, 1.6), r, T.SHINE); p.tone(p.slash(-3, 3, 6, 20, 80, 0.9), r, T.LIGHT);
    p.fill(p.star(7, -6, 6, 2.2, 8, -90), r, { w: 1.6, sharp: true, gloss: 0.8 }); p.tone(p.star(7, -6, 3.2, 1.2, 8, -90), Q.flesh, T.SHINE);
    for (const [x, y, s] of [[8, 6, 2.6], [5, 11, 1.6], [-10, -6, 1.8], [-6, -11, 1.2]] as const) { p.fill(p.oval(x, y, s, s), r, { w: s, gloss: 1 }); p.dot(x - s * 0.4, y - s * 0.4, M('cream')); }
    for (const a of [-150, -110, 20, 60]) { const u = polar(a, 6.6), v = polar(a, 9.4); p.tone(p.path([[u[0] + 7, u[1] - 6], [v[0] + 7, v[1] - 6]], 0.8), Q.gold, T.LIGHT); }
  },
  /** 손바닥에 눌려 납작해진 토마토와 옆으로 튀는 즙 */
  squashed: (p, r) => {
    p.fill(p.local(shape.blob(0, 8, 12.6, 4.2, 5, 0.03, 1.2)), r, { w: 3.4, gloss: 0.4, bounce: 0.6 });
    p.tone(p.oval(-6, 6.4, 3, 0.9), r, T.SHINE);
    for (const f of [-1, 1]) { burst(p.sub(f * 12, 6, 0.32), r, 10, 7 + f); for (const [x, y] of [[13.4, 1.6], [11, -1]] as Pt[]) p.ball(f * x, y, 1.2, 1.2, r); }
    for (const x of [-3.6, 0.4, 4]) p.flat(p.path([[x - 0.8, 7.8], [x + 0.8, 7.8]], 0.9), M('wine'));
  },
  /** 금이 가 갈라지는 얼음덩이와 튀는 파편 */
  iceBreak: (p, r) => {
    const L = p.poly([[-10, -4], [-3, -9], [-0.6, -1], [-2.4, 10], [-11, 7]]), R = p.poly([[0.6, -9.4], [10, -6], [11.6, 6], [2, 10.6], [1.4, 0]]);
    p.fill(L, r, { w: 4, sharp: true, gloss: 1 }); p.fill(p.sub(1.2, -0.6).poly([[0.6, -9.4], [10, -6], [11.6, 6], [2, 10.6], [1.4, 0]]), r, { w: 4, sharp: true, gloss: 1, bias: -0.08 }); void R;
    p.tone(p.path([[-8, -2], [-4, -6]], 0.9), r, T.SHINE); p.tone(p.path([[4, -6], [8, -4.6]], 0.9), r, T.SHINE);
    for (const [x, y, a] of [[-1, -13, 20], [12, -11, 70], [-13, -10, -30], [14, 3, 100], [-13, 12, -120]] as const) { const q = p.sub(x, y, 0.5, a); q.fill(q.poly([[0, -3], [2.4, 0], [0, 3], [-1.6, 0]]), r, { w: 1.4, sharp: true, gloss: 1 }); }
    for (const a of [-80, -40, 200, 240]) p.tone(p.path([polar(a, 9.6), polar(a, 13)], 0.8, 0.4), Q.ice, T.SHINE);
  },
} satisfies Record<string, Motif>;
