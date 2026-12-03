// 모티프 2: 얼음, 번개, 덩굴과 텃밭.
import { shape, type Pt } from '../core';
import { CREAM, M, RAMPS as Q, T } from './pen';
import { bolt, drop, leaf, polar, rad, seed, shard, streak, tomatoFace, type Motif } from './motifParts';

const cloud: Motif = (p, r) => {
  const s = shape.union(p.oval(-6, 2, 6.4, 5.4), p.oval(0, -3, 7, 6.6), p.oval(7, 2, 6, 5), p.box(-9, 2, 18, 5.6, 2));
  p.fill(s, r, { w: 5 }); p.tone(p.slash(0, -3, 6.4, 200, 290, 1.8), r, T.SHINE);
};
const bell: Motif = (p, r, k) => {
  p.ball(0, 10.4, 2.6, 2.6, k); p.fill(p.curve([[-11, 8], [-8.6, 4], [-7, -5], [-3, -10], [3, -10], [7, -5], [8.6, 4], [11, 8]], 5), r, { w: 4.4, gloss: 1 });
  p.fill(p.box(-11.6, 6.6, 23.2, 3.2, 1.4), r, { w: 1.4 }); p.tone(p.box(-7.4, 2.4, 14.8, 1.2), r, T.SHADE); p.fill(p.ring(0, -11, 1.2, 3), r, { w: 1 });
};
const tree: Motif = (p, r, k) => {
  p.fill(p.curve([[-3, 12], [-2, 2], [-5, -1], [5, -1], [2.4, 3], [4, 12], [8, 13], [-7, 13]], 4), k, { w: 2 });
  const s = shape.union(p.oval(-6, -3, 6, 5), p.oval(0, -8, 7, 5.6), p.oval(7, -3, 6, 5)); p.fill(s, r, { w: 4 });
  for (const [x, y] of [[-6, -5], [1, -9], [6, -4]] as Pt[]) p.tone(p.slash(x, y, 4, 190, 300, 1.2), r, T.SHINE);
};

export const snowflake: Motif = (p, r) => {
  if (p.s < 0.56) {
    for (let i = 0; i < 6; i++) p.tone(p.path([[0, 0], polar(i * 60 - 90, 13)], 2, 1.6), r, T.LIGHT);
    for (let i = 0; i < 6; i++) { const q = polar(i * 60 - 60, 7); p.tone(p.oval(q[0], q[1], 1.6, 1.6), r, T.BASE); }
    p.tone(p.oval(0, 0, 3, 3), r, T.SHINE);
    return;
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 60 - 90, m = polar(a, 7);
    p.tone(p.path([[0, 0], polar(a, 12.5)], 2.6, 1.4), r, i < 2 || i === 5 ? T.LIGHT : T.BASE);
    for (const d of [-32, 32]) p.tone(p.path([m, polar(a + d * 0.62, 11)], 1.7, 1), r, T.LIGHT);
  }
  p.tone(p.star(0, 0, 4.4, 3.4, 6), r, T.LIGHT); p.tone(p.oval(0, 0, 1.8, 1.8), r, T.SHINE);
};

export const MOTIFS_B = {
  /* 얼음 */
  snowflake,
  icicle: (p, r) => { shard(p.sub(0, 0, 1, 135), r, 0, 12, 4.4, 25); },
  icicles: (p, r) => { shard(p, r, -7, 12, 3.4, 15, -2); shard(p, r, 7.5, 12, 3.2, 14, 2); shard(p, r, 0, 12.5, 4.6, 25, 0); },
  iceBlock: (p, r, k) => {
    p.tone(p.poly([[-10, -6], [-3, -11], [11, -8], [11, 7], [3, 12], [-10, 8]]), r, T.SHADE);
    p.tone(p.poly([[-10, -6], [-3, -11], [11, -8], [3, -3]]), r, T.SHINE); p.tone(p.poly([[-10, -6], [3, -3], [3, 12], [-10, 8]]), r, T.BASE);
    tomatoFace(p.sub(-3, 3.4, 0.5), k, 0, 0, 8.4, 'ouch');
    p.tone(p.path([[-8, -4], [-8, 3]], 1.2), r, T.SHINE); p.tone(p.path([[-8, 6], [-5, 7]], 1), r, T.SHINE);
  },
  pond: (p, r, k) => {
    p.fill(p.oval(0, 3, 13, 9), r, { w: 1.6 }); p.tone(p.oval(0, 3, 11, 7), r, T.SHADE); p.tone(p.oval(-1, 2, 8, 4.6), r, T.BASE);
    p.tone(p.path([[-9, 3], [-3, 1], [0, 5], [6, 3], [9, 6]], 1), r, T.SHINE); p.tone(p.path([[-3, 1], [-1, -3]], 0.9), r, T.SHINE); p.tone(p.path([[0, 5], [-2, 9]], 0.9), r, T.SHINE);
    shard(p, k, -8, 2, 2, 9, -1); shard(p, k, 8, 1, 2.2, 11, 1); shard(p, k, 4, -2, 1.8, 8, 0);
  },
  blizzard: (p, r) => {
    for (const [a, rr, t] of [[150, 12.6, T.SHADE], [330, 12.6, T.SHADE], [170, 8.6, T.BASE], [350, 8.6, T.BASE], [200, 5, T.LIGHT], [20, 5, T.LIGHT]] as const) p.tone(p.slash(0, 0, rr, a, a + 165, 3.4, 0.9, 'head'), r, t);
    for (const [x, y] of [[-9, -9], [10, 8], [0, 0]] as Pt[]) p.tone(p.star(x, y, 3.6, 1, 6), r, T.SHINE);
  },
  frostRing: (p, r) => {
    for (let i = 0; i < 10; i++) { const a = i * 36, t = polar(a, 13.6), v = polar(a + 13, 8); p.tone(p.poly([t, polar(a - 13, 8), v]), r, i > 4 ? T.LIGHT : T.BASE); p.tone(p.poly([t, polar(a, 8), v]), r, T.SHADE); }
    p.tone(p.ring(0, 0, 6, 8.6), r, T.LIGHT); p.tone(p.slash(0, 0, 8.6, 180, 300, 1.2), r, T.SHINE);
  },
  shatter: (p, r) => {
    for (let i = 0; i < 9; i++) { const a = i * 40 + (i % 2) * 9, d = 5 + (i % 3) * 2.4, c = polar(a, d), t = polar(a, d + 6), u = polar(a - 24, d + 1), v = polar(a + 20, d + 2); p.tone(p.poly([t, u, c, v]), r, i % 3 === 0 ? T.SHINE : i % 3 === 1 ? T.LIGHT : T.BASE); p.tone(p.poly([t, c, v]), r, T.SHADE); }
    p.tone(p.star(0, 0, 4.4, 1.4, 6), r, T.SHINE);
  },
  whetstone: (p, r, k) => {
    p.tone(p.poly([[-12, 3], [5, -6], [12, -2], [-5, 8]]), k, T.LIGHT); p.tone(p.poly([[-12, 3], [-5, 8], [-5, 12], [-12, 7]]), k, T.BASE); p.tone(p.poly([[-5, 8], [12, -2], [12, 2], [-5, 12]]), k, T.SHADE);
    p.tone(p.path([[-8, 4], [4, -3]], 1.2), k, T.SHINE); p.tone(p.poly([[-2, -13], [1, -13], [7, 1], [4, 3]]), r, T.BASE); p.tone(p.poly([[-2, -13], [0, -13], [5, 2], [4, 3]]), r, T.SHINE);
    p.tone(p.star(6, 4, 4.4, 1.2, 4, 0), Q.gold, T.SHINE);
  },
  snowWall: (p, r) => {
    for (const [x, y, w, h] of [[-12, 4, 12, 8], [0, 4, 12, 8], [-8, -4, 10, 8], [2, -4, 9, 8], [-4, -11, 10, 7]] as const) p.fill(p.box(x, y, w, h, 1.6), r, { w: 1.8 });
    p.tone(p.box(-3, -11, 8, 1.4), r, T.SHINE); p.tone(p.box(-7, -4, 4, 1.2), r, T.SHINE); p.tone(p.box(-11, 4, 5, 1.2), r, T.SHINE);
  },
  winterSleep: (p, r, k) => {
    p.fill(p.curve([[-12, 12], [-10, 2], [-3, -3], [6, -2], [12, 5], [12, 12]], 5), r, { w: 4 }); p.tone(p.stroke([[-9, 4], [-2, -1], [6, 0]], 1.6), r, T.SHINE);
    for (const [x, y, s] of [[0, -6, 2.6], [8, -10, 2]] as const) p.tone(p.path([[x - s, y - s], [x + s, y - s], [x - s, y + s], [x + s, y + s]], 1.3), k, T.LIGHT);
  },
  /* 번개 */
  bolt: (p, r) => {
    p.tone(p.poly([[3, -13], [-6, 1], [-1, 1], [-4, 13], [8, -3], [2, -3], [8, -13]]), r, T.BASE); p.tone(p.poly([[3, -13], [-6, 1], [-1, 1], [-4, 13], [1, 2], [-2, 0], [5, -13]]), r, T.SHINE); p.tone(p.poly([[8, -3], [2, -3], [5, -8], [4, -4]]), r, T.LIGHT);
  },
  chainBolt: (p, r) => {
    bolt(p, r, [[-10, 8], [-7, 1], [-4, 3], [-1, -6]], 2.4); bolt(p, r, [[-1, -6], [3, -3], [5, -5], [10, 3]], 2.2);
    for (const [x, y] of [[-10, 8], [-1, -6], [10, 3]] as Pt[]) { p.ball(x, y, 3, 3, r, { gloss: 1 }); p.tone(p.oval(x, y, 1.4, 1.4), r, T.SHINE); }
  },
  thunder: (p, r, k) => {
    cloud(p.sub(0, -5, 0.85), k, k);
    p.tone(p.poly([[1, 0], [-4, 7], [-1, 7], [-3, 13.5], [5, 5], [1.6, 5], [5, 0]]), r, T.BASE); p.tone(p.poly([[1, 0], [-4, 7], [-1, 7], [-3, 13.5], [1, 6], [0, 5], [3, 0]]), r, T.SHINE);
  },
  cloud,
  stake: (p, r, k) => {
    p.fill(p.poly([[-2.6, -6], [2.6, -6], [1.6, 10], [0, 13], [-1.6, 10]]), k, { w: 1.6 }); p.fill(p.box(-4, -7.5, 8, 3, 1), Q.gold, { w: 1.2 });
    p.ball(0, -10, 3.2, 3.2, r, { gloss: 1 });
    bolt(p, r, [[2, -9], [7, -11], [8, -6], [13, -7]], 1.4); bolt(p, r, [[-2, -9], [-6, -6], [-8, -9], [-13, -4]], 1.4); p.tone(p.ring(0, 11, 5, 7, 0.4), r, T.LIGHT);
  },
  coil: (p, r, k) => {
    p.fill(p.box(-3, -11, 6, 23, 1), k, { w: 2 });
    for (const y of [-8, -4, 0, 4, 8]) { p.tone(p.path([[-5.5, y + 1.6], [5.5, y - 1.4]], 2.4), Q.copper, T.BASE); p.tone(p.path([[-5.5, y + 1.2], [2, y - 0.8]], 1), Q.copper, T.SHINE); }
    bolt(p, r, [[5, -10], [9, -7], [8, -3], [13, 0]], 1.4); bolt(p, r, [[-5, 0], [-9, 3], [-8, 6], [-13, 9]], 1.4);
  },
  orbStorm: (p, r) => {
    for (const a of [20, 140, 260]) bolt(p, r, [polar(a, 5), polar(a + 14, 8.6), polar(a - 6, 10.4), polar(a + 8, 13.6)], 1.4);
    p.ball(0, 0, 7.6, 7.6, r, { bounce: 0.6, gloss: 1 });
    p.tone(p.path([[-3, 1], [0, -2], [1, 2], [4, -1]], 1.4), r, T.SHINE);
  },
  feather: (p, r) => {
    leaf(p, r, -8, 11, 9, -12, 5); p.tone(p.stroke([[-11, 13], [-4, 5], [7, -9]], 1.2), r, T.SHINE);
    for (const [x, y] of [[-3, 1], [1, -4], [4, 0]] as Pt[]) p.tone(p.path([[x, y], [x + 3, y + 1]], 0.9), r, T.DEEP);
  },
  magnet: (p, r, k) => {
    p.fill(shape.sub(p.oval(0, 1, 10.5, 11), p.oval(0, 1, 5, 5.6), p.box(-14, -14, 28, 14)), k, { w: 2.4, gloss: 0.6 });
    p.fill(p.box(-10.5, -9, 5.5, 10.4), k, { w: 2 }); p.fill(p.box(5, -9, 5.5, 10.4), k, { w: 2 });
    p.fill(p.box(-10.5, -12, 5.5, 4), Q.iron, { w: 1.4 }); p.fill(p.box(5, -12, 5.5, 4), Q.iron, { w: 1.4 });
    bolt(p, r, [[-4, -11], [-1.5, -8], [1.5, -11], [4, -8]], 1.2);
  },
  drum: (p, r, k) => {
    p.fill(p.poly([[-10, -4], [10, -4], [8.5, 10], [0, 12.4], [-8.5, 10]]), k, { w: 3 });
    for (const x of [-9, -4.5, 0, 4.5, 9]) p.tone(p.path([[x, -2], [x * 0.8 + 2, 10]], 0.9), Q.gold, T.BASE);
    p.fill(p.oval(0, -5, 10.8, 4.6), Q.bone, { w: 1.6 }); p.tone(p.ring(0, -5, 9, 10.8, 0.43), k, T.DEEP); p.tone(p.oval(-2, -5.6, 5, 1.8), Q.bone, T.SHINE);
    p.tone(p.slash(0, -6, 13, 200, 340, 1.4, 0.55), r, T.LIGHT);
    p.tone(p.path([[6, -6], [13, -13]], 2, 1.2), Q.wood, T.LIGHT); p.ball(5.4, -5.8, 2, 2, Q.leather);
  },
  rain: (p, r) => {
    for (const [x, y, l] of [[-10, -8, 7], [-4, -12, 8], [3, -9, 8], [9, -12, 7], [-8, 3, 7], [0, 1, 9], [7, 3, 8]] as const) p.tone(p.path([[x, y], [x - 2, y + l]], 0.9, 2), r, T.LIGHT);
    p.tone(p.ring(-9, 12, 1.6, 3, 0.5), r, T.SHINE); p.tone(p.ring(6, 12.6, 1.6, 3, 0.5), r, T.SHINE);
  },
  /* 덩굴과 텃밭 */
  vine: (p, r, k) => {
    p.fill(p.stroke([[-10, 13], [-12, -2], [4, 6], [3, -5]], 4.6, 3), r, { w: 1.6 }); p.fill(p.stroke([[3, -5], [2, -13], [12, -12], [10, -5]], 3, 1.4), r, { w: 1.4 }); p.tone(p.stroke([[10, -5], [8, -2], [6, -6]], 1.4, 1), r, T.BASE);
    leaf(p, k, -8, 4, -13, -4, 2.6); leaf(p, k, 0, 2, 9, 5, 3); leaf(p, k, -6, 9, 4, 12, 2.4);
    for (const [x, y] of [[-9, 8], [-2, 0], [3, -8]] as Pt[]) p.tone(p.poly([[x - 2, y], [x - 4, y - 3], [x, y - 1]]), k, T.SHINE);
  },
  thorns: (p, r, k) => {
    for (const [x0, y0, x1, y1] of [[-13, 11, 13, -5], [-13, -5, 13, 11]] as const) {
      for (const t of [0.2, 0.5, 0.8]) { const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - 2 * Math.sin(t * Math.PI); p.tone(p.poly([[x - 2.2, y], [x + 0.4, y - 7], [x + 2.2, y]]), k, T.LIGHT); p.tone(p.poly([[x - 2.2, y], [x + 1.4, y + 6.4], [x + 2, y]]), k, T.BASE); }
      p.fill(p.stroke([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - 4], [x1, y1]], 4.4, 3.4), r, { w: 2 });
    }
  },
  leafBig: (p, r) => {
    leaf(p, r, -9, 12, 9, -12, 7);
    for (const t of [0.3, 0.5, 0.7]) { const x = -9 + 18 * t, y = 12 - 24 * t; p.tone(p.path([[x, y], [x + 4, y + 1]], 0.9), r, T.DEEP); p.tone(p.path([[x, y], [x - 1, y - 5]], 0.9), r, T.SHADE); }
  },
  leaves: (p, r) => { leaf(p, r, -1, 2, -11, -7, 3.6); leaf(p, r, 1, 1, 11, -9, 3.4); leaf(p, r, 0, 4, 9, 10, 3.2); leaf(p, r, -1, 5, -9, 12, 3); leaf(p, r, 0, 0, 1, -13, 2.8); },
  roots: (p, r) => {
    for (const [x, b, w] of [[-8.5, -11, 4], [-3.5, -6, 5], [3, -12.5, 5.4], [8.5, -7, 4]] as const) { p.fill(p.stroke([[x, 12], [x - 4, 4], [x + 4, 0], [x * 1.1 - 1, b]], w, 1.2), r, { w: 1.8 }); p.tone(p.stroke([[x - 1, 12], [x - 4.6, 4], [x + 2, 1]], 0.9), r, T.SHADE); }
    p.tone(p.poly([[-13, 10], [13, 10], [12, 13], [-12, 13]]), Q.earth, T.BASE); p.tone(p.poly([[-13, 10], [13, 10], [12, 11], [-12, 11]]), Q.earth, T.LIGHT);
  },
  sprout: (p, r, k) => {
    p.fill(p.curve([[-12, 12], [-8, 7], [0, 5.4], [8, 7], [12, 12]], 5), k, { w: 3 });
    p.fill(p.stroke([[0, 7], [-1, 0], [0, -5]], 2.6, 2), r, { w: 1.2 }); leaf(p, r, 0, -4, -11, -10, 4); leaf(p, r, 0, -4, 10, -12, 4.4);
  },
  spore: (p, r, k) => {
    p.fill(p.curve([[-2.6, 12], [3.6, 12], [2.6, 2], [-2, 2]], 4), Q.bone, { w: 2 });
    p.fill(p.curve([[-11, 2], [-9, -6], [0, -10.5], [9, -6], [11, 2], [0, 4]], 6), r, { w: 5 });
    for (const [x, y, s] of [[-5, -3, 2], [2, -6, 1.6], [6, -1, 1.8]] as const) p.tone(p.oval(x, y, s, s * 0.8), k, T.SHINE);
    for (const [x, y] of [[-10, -10], [10, -10], [-12, 7], [11, 8]] as Pt[]) p.tone(p.oval(x, y, 1.4, 1.4), k, T.LIGHT);
  },
  poisonCloud: (p, r, k) => {
    cloud(p, r, k);
    for (const sg of [-1, 1]) p.flat(p.oval(sg * 3, 0, 1.7, 2.1), M('pine'));
    p.flat(p.box(-2, 4.4, 4.4, 1.2), M('pine')); for (const [x, y, s] of [[-9, 11, 1.6], [4, 12, 1.8], [11, -8, 1.3]] as const) p.tone(p.oval(x, y, s, s), k, T.LIGHT);
  },
  bite: (p, r, k) => {
    p.fill(p.curve([[-11, -4], [-4, -11], [6, -11], [12, -4], [7, -2], [0, 0], [-6, -1]], 5), r, { w: 3 }); p.fill(p.curve([[-11, 4], [-6, 2], [0, 1.5], [7, 3], [12, 6], [6, 12], [-4, 12]], 5), r, { w: 3, bias: -0.08 });
    for (const x of [-6, -2, 2.4, 6.6]) { p.flat(p.poly([[x - 1.6, -1.6], [x + 1.8, -1.8], [x + 0.2, 2.2]]), CREAM); p.flat(p.poly([[x - 0.4, 4.6], [x + 2.6, 4.6], [x + 1, 1]]), Q.bone[T.BASE]); }
    p.ball(3, -7, 1.8, 1.8, k, { gloss: 1 }); drop(p, Q.tomato, -2, 8, 1.8, 4);
  },
  // 덩굴로 감은 초록 과육 몸체, 붉게 빛나는 눈
  golem: (p, r, k) => {
    p.fill(p.curve([[-12, 12], [-12, 3], [-7, 0], [7, 0], [12, 3], [12, 12]], 4), r, { w: 3 });
    p.fill(p.curve([[-8, 4], [-9, -6], [-5, -11], [5, -11], [9, -6], [8, 4], [4, 7], [-4, 7]], 5), r, { w: 4, bounce: 0.5 });
    for (const z of [[[-12, 9], [-4, 5], [3, 11], [12, 6]], [[-9, -1], [-2, -7], [4, -5], [9, -8]]] as Pt[][]) p.fill(p.stroke(z, 1.8), Q.leaf, { w: 1, gloss: 0.5 });
    p.flat(p.box(-6, -3.6, 4, 2.8), M('wine')); p.flat(p.box(2, -3.6, 4, 2.8), M('wine'));
    p.flat(p.box(-5.4, -3, 2.8, 1.8), M('red4')); p.flat(p.box(2.6, -3, 2.8, 1.8), M('red4')); p.flat(p.box(-5, -3, 1.2, 1), CREAM); p.flat(p.box(3, -3, 1.2, 1), CREAM);
    p.flat(p.box(-3.4, 2, 6.8, 1.4), M('wine'));
    leaf(p, Q.leaf, 0, -10, 7, -13.5, 2); leaf(p, Q.leaf, 0, -10, -6, -13.5, 2); leaf(p, Q.leaf, -10, 8, -13, 3, 1.6);
  },
  vineling: (p, r, k) => {
    p.fill(p.stroke([[-4, 13], [-9, 4], [5, 2], [0, -6]], 5, 3.4), r, { w: 1.8 }); p.ball(0, -6, 5.6, 5, r, { bounce: 0.4 });
    p.flat(p.oval(-2, -6.4, 1, 1.5), M('ink')); p.flat(p.oval(2.2, -6.4, 1, 1.5), M('ink')); p.flat(p.stroke([[-2, -3.4], [0, -2.4], [2.4, -3.4]], 0.9), M('ink'));
    leaf(p, k, 0, -10, -8, -13, 2.2); leaf(p, k, 0, -10, 8, -13, 2.4); leaf(p, k, -4, 6, -13, 4, 2.4); leaf(p, k, 1, 5, 11, 3, 2.6);
  },
  sprite: (p, r, k) => {
    for (const f of [-1, 1]) { leaf(p, k, f * 3, 0, f * 12, -8, 3.4); leaf(p, k, f * 3, 2, f * 11, 6, 2.6); }
    p.ball(0, 1, 6, 6.6, r, { gloss: 1, bias: 0.1 }); p.flat(p.oval(-2, 0.4, 0.9, 1.5), M('ink')); p.flat(p.oval(2, 0.4, 0.9, 1.5), M('ink')); p.flat(p.stroke([[-1.6, 3.4], [0, 4.4], [1.6, 3.4]], 0.8), M('ink'));
    p.tone(p.stroke([[0, -5], [1, -10], [4, -11]], 1.2), k, T.BASE); p.ball(4, -11, 1.6, 1.6, r, { gloss: 1 });
  },
  bell,
  bellRing: (p, r, k) => {
    for (const f of [-1, 1]) for (const [d, t] of [[11, T.LIGHT], [13.6, T.BASE]] as const) p.tone(p.arc(0, 0, d, f > 0 ? -35 : 145, f > 0 ? 35 : 215, 1.4), k, t);
    bell(p.sub(0, 0, 0.74, 12), r, r);
  },
  tree,
  // 쓰러지는 나무: 땅에 남은 부러진 밑동과 들린 뿌리, 비스듬히 넘어가는 줄기, 끝의 잎뭉치와 넘어가는 궤적
  fallTree: (p, r, k) => {
    p.tone(p.box(-13, 10.4, 26, 1.6), Q.earth, T.BASE);
    for (const [x, y] of [[-12, 12], [-4, 12.4], [-11, 8]] as Pt[]) p.fill(p.stroke([[-8, 9], [x, y]], 1.6, 0.8), k, { w: 1 });
    p.fill(p.poly([[-11, 11], [-11, 4], [-9, 2], [-8, 4.6], [-6.4, 2.4], [-5, 11]]), k, { w: 2 });
    p.fill(p.stroke([[-7, 3], [-1, -3], [5, -7]], 3.6, 2.8), k, { w: 1.6 });
    const crown = shape.union(p.oval(6, -9, 5.4, 4.2, -0.5), p.oval(10, -4, 4.4, 4, -0.5), p.oval(3, -4.4, 3.6, 3));
    p.fill(crown, r, { w: 3 });
    p.tone(p.slash(6, -9, 4.4, 190, 290, 1.2), r, T.SHINE);
    for (const [rr, t] of [[14.6, T.LIGHT], [12, T.BASE]] as const) p.tone(p.slash(-7, 4, rr, 235, 280, 1.3), Q.clothWhite, t);
  },
  stump: (p, r, k) => {
    p.fill(p.poly([[-10, -4], [10, -4], [11, 8], [13.5, 12], [5, 11], [0, 13], [-6, 11], [-13.5, 12], [-11, 8]]), r, { w: 3 }); p.fill(p.oval(0, -4.5, 10.2, 4.8), k, { w: 1.4 });
    for (const d of [7, 4.4, 2]) p.tone(p.ring(0, -4.5, d - 0.9, d, 0.46), r, T.SHADE);
    p.tone(p.path([[-6, 0], [-7, 8]], 1), r, T.DEEP); p.tone(p.path([[5, 1], [6, 9]], 1), r, T.DEEP);
  },
  bee: (p, r, k) => {
    for (const f of [-1, 1]) p.tone(p.oval(f * 4, -7, 3.4, 5.4, f * 0.6), Q.ice, T.SHINE);
    p.ball(0, 2, 7.4, 6.2, r, { gloss: 0.6 });
    for (const x of [-2, 2.6]) p.tone(shape.and(p.oval(0, 2, 7.4, 6.2), p.box(x - 1, -6, 2, 16)), k, T.DEEP);
    p.tone(p.poly([[7, 0.6], [12, 2], [7, 3.6]]), k, T.BASE); p.ball(-7.4, 1, 3.6, 3.6, k); p.flat(p.oval(-8.4, 0, 1, 1.4), CREAM);
  },
  hive: (p, r, k) => {
    for (const [y, w] of [[-9, 5], [-5.4, 8.4], [-1.4, 10.4], [2.8, 10.8], [7, 8.4], [10.4, 5]] as const) p.fill(p.box(-w, y - 2.4, w * 2, 4.8, 2.2), r, { w: 1.8 });
    p.flat(p.oval(0, 5, 3, 3), M('umber')); for (const [x, y] of [[-12, -8], [12, -5], [11, 10]] as Pt[]) { p.tone(p.oval(x, y, 1.6, 1.2), k, T.LIGHT); p.dot(x, y, M('ink')); }
  },
  flower: (p, r, k) => {
    for (let i = 0; i < 6; i++) { const a = i * 60 - 90, c = polar(a, 7); p.fill(p.oval(c[0], c[1], 4.8, 3.8, rad(a)), r, { w: 2.4 }); }
    p.ball(0, 0, 4, 4, k, { gloss: 1 }); for (const [x, y] of [[-1, -1], [1.4, 0.4], [-0.4, 1.8]] as Pt[]) p.dot(x, y, k[T.SHADE]);
  },
  petals: (p, r) => { for (const [x, y, a] of [[-8, -8, 30], [3, -9, 80], [9, -2, 140], [-3, 0, 10], [-10, 5, 100], [4, 7, 50], [-2, 11, 160]] as const) { const q = polar(a, 3.6); leaf(p, r, x - q[0], y - q[1], x + q[0], y + q[1], 2.3); } },
  wheat: (p, r, k) => {
    for (const f of [-1, 1, 0]) { p.tone(p.stroke([[f * 1.5, 13], [f * 3, 2], [f * 8, -5]], 1.3), k, T.BASE); for (let i = 0; i < 4; i++) { const t = i / 4, x = f * (4 + t * 4.5), y = -1 - t * 10; leaf(p, r, x, y + 2, x - 3, y - 2, 1.5); leaf(p, r, x, y + 2, x + 3, y - 2, 1.5); } }
    p.fill(p.box(-4, 4, 8, 3, 1), Q.leather, { w: 1 });
  },
  scarecrow: (p, r, k) => {
    p.tone(p.path([[0, 13], [0, -2]], 2), Q.wood, T.BASE); p.tone(p.path([[-13, 2], [13, 2]], 2), Q.wood, T.LIGHT); p.fill(p.poly([[-9, 0], [9, 0], [8, 4], [4, 4], [6, 11], [2, 9], [0, 12], [-3, 9], [-6, 11], [-4, 4], [-8, 4]]), r, { w: 2 });
    p.ball(0, -4, 4.8, 4.6, Q.sand); p.flat(p.path([[-3, -5], [-1, -3.6]], 0.9), M('umber')); p.flat(p.path([[3, -5], [1, -3.6]], 0.9), M('umber')); p.flat(p.path([[-2, -1.6], [0, -1], [2, -1.8]], 0.8), M('umber'));
    p.fill(p.poly([[-9, -7], [-3.6, -8], [-2, -13], [3, -13], [3.6, -8], [9, -7], [5, -5.6], [-5, -5.6]]), k, { w: 1.6 });
  },
  // 벌어진 밤송이: 가시 돋은 초록 껍질이 갈라지고 반들한 밤 두 톨
  // 벌어진 밤송이: 사방으로 가시 돋은 초록 껍질이 위쪽으로 갈라지고 반들한 밤 두 톨이 보인다
  burr: (p, r, k) => {
    for (let i = 0; i < 18; i++) { const a = i * 20 + 10, o = polar(a, 13), l = polar(a - 9, 8.6), m = polar(a + 9, 8.6); p.tone(p.poly([[o[0], o[1] + 1], [l[0], l[1] + 1], [m[0], m[1] + 1]]), r, a > 110 && a < 290 ? T.LIGHT : T.SHADE); }
    p.fill(p.oval(0, 1, 9.4, 9.4), r, { w: 3 });
    p.flat(p.poly([[-7, -3], [-3, -7.6], [0, -5], [3, -7.6], [7, -3], [4, 1], [-4, 1]]), M('ink'));
    for (const [x, y] of [[-2.8, -2.6], [2.8, -2.6]] as const) { p.fill(p.curve([[x, y - 4], [x + 3, y - 0.6], [x + 2.6, y + 2.6], [x - 2.6, y + 2.6], [x - 3, y - 0.6]], 4), k, { w: 3, gloss: 1 }); p.tone(p.box(x - 2.2, y + 1.6, 4.4, 1), Q.sand, T.LIGHT); }
  },
  plow: (p, r, k) => {
    p.tone(p.stroke([[-13, -10], [-4, -8], [2, 0]], 2.4), k, T.BASE); p.tone(p.stroke([[-12, -4], [-6, -4], [0, 2]], 2), k, T.SHADE); p.fill(p.curve([[-2, -3], [5, -3], [13, 7], [6, 9], [-3, 8]], 4), r, { w: 2.4, sharp: true, gloss: 1 });
    for (const x of [-9, -3, 4, 9]) p.fill(p.curve([[x - 4, 13], [x, 8.4], [x + 4, 13]], 4), Q.earth, { w: 1.6 });
  },
  shovel: (p, r, k) => {
    p.fill(p.path([[10, -10], [-1, 1]], 2.6), k, { w: 1.2 }); p.tone(p.path([[7, -13], [13, -7]], 2.2), k, T.LIGHT);
    p.fill(p.curve([[-3, -3], [3, 3], [0, 9], [-12, 12], [-9, 0]], 5), r, { w: 2.4, gloss: 0.8 }); p.tone(p.path([[-9, 9], [-2, 2]], 1), r, T.SHADE);
  },
  dew: (p, r, k) => { leaf(p, k, -12, 12, 12, -10, 8); drop(p, r, -2, 3, 4.6, 8); drop(p, r, 6, -5, 3, 6); drop(p, r, 8, 9, 2.4, 5); },
  bowl: (p, r, k) => {
    p.fill(p.curve([[-12, 0], [12, 0], [9, 8], [5, 11], [-5, 11], [-9, 8]], 5), k, { w: 3, gloss: 0.6 }); p.tone(p.oval(0, -1, 11.6, 3.8), k, T.LIGHT); p.tone(p.oval(0, -0.6, 9.8, 2.7), r, T.BASE); p.tone(p.oval(-3, -1, 4, 1.1), r, T.SHINE);
    for (const x of [-4, 1, 6]) p.tone(p.stroke([[x, -5], [x + 2, -8], [x - 1, -10], [x + 1, -13]], 1.2, 0.8), r, T.SHINE);
  },
} satisfies Record<string, Motif>;
