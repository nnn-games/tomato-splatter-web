// 모티프 3: 땅과 힘, 하늘과 바다, 기계와 시간, 책과 시약, 무덤과 균열. 전체 목록을 모은다.
import { shape, type Pt, type Ramp } from '../core';
import { CREAM, RAMPS as Q, T, type Pen } from './pen';
import { drop, flame, leaf, polar, shard, spiral, type Motif } from './motifParts';
import { MOTIFS_A } from './motifsA';
import { MOTIFS_B, snowflake } from './motifsB';

const page: Motif = (p, r, k) => {
  p.fill(p.poly([[-8, -12], [5, -12], [9, -8], [9, 12], [-8, 12]]), r, { w: 2 }); p.tone(p.poly([[5, -12], [9, -8], [5, -8]]), r, T.SHADE);
  for (const [y, w] of [[-7, 9], [-3.6, 12], [-0.2, 11], [3.2, 12], [6.6, 7]] as const) p.tone(p.box(-5.6, y, w, 1.1), k, T.BASE);
};
const flask: Motif = (p, r, k) => {
  p.tone(p.poly([[-2.6, -12], [2.6, -12], [2.6, -4], [9.6, 8], [7.6, 12], [-7.6, 12], [-9.6, 8], [-2.6, -4]]), Q.ice, T.SHINE);
  p.fill(p.poly([[-5, 0], [5, 0], [9, 8], [7, 11.4], [-7, 11.4], [-9, 8]]), r, { w: 3 }); p.tone(p.oval(0, 0.4, 4.6, 1.4), r, T.SHINE);
  for (const [x, y, s] of [[-3, 6, 1.3], [2, 8, 1.6], [3, 3.4, 1]] as const) p.tone(p.oval(x, y, s, s), r, T.LIGHT);
  p.fill(p.box(-3.8, -13.4, 7.6, 3, 1), k, { w: 1.2 }); p.tone(p.path([[-6, 5], [-3, -1]], 1), Q.ice, T.SHINE);
};

export const MOTIFS_C = {
  // 땅 갈아엎기: 비스듬히 본 돌판(윗면·두 옆면)에 금빛으로 벌어진 틈, 위로 튀는 돌 조각
  quake: (p, r, k) => {
    p.fill(p.poly([[-13, 3], [0, -2], [13, 3], [0, 8]]), r, { w: 2.4 });
    p.tone(p.poly([[-13, 3], [0, 8], [0, 12.6], [-13, 7.6]]), r, T.SHADE); p.tone(p.poly([[0, 8], [13, 3], [13, 7.6], [0, 12.6]]), r, T.DEEP);
    const z: Pt[] = [[-10, 3.6], [-5, 1.6], [-1, 5], [3, 1.6], [7, 4.4], [9, 3.4]];
    p.tone(p.path(z, 2.6, 1.6), k, T.SHADE); p.tone(p.path(z, 1.2, 0.8), k, T.SHINE);
    for (const [x, y, s] of [[-7, -5, 2.6], [1, -9, 3.2], [8, -5, 2.4], [-3, -12, 1.6], [7, -12, 1.4]] as const) p.fill(p.poly([[x - s, y], [x - s * 0.3, y - s], [x + s, y - s * 0.4], [x + s * 0.6, y + s * 0.8], [x - s * 0.5, y + s * 0.8]]), r, { w: 1.4, sharp: true });
    for (const x of [-7, 1, 8]) p.tone(p.path([[x, 0], [x, -2]], 0.8), k, T.LIGHT);
  },
  crackGround: (p, r, k) => {
    p.fill(p.poly([[-13, -11], [12, -13], [13, 11], [-12, 13]]), r, { w: 2 });
    for (const z of [[[0, 0], [5, -5], [4, -9], [9, -13]], [[0, 0], [-6, -3], [-9, -2], [-13, -6]], [[0, 0], [4, 5], [9, 4], [13, 9]], [[0, 0], [-4, 6], [-2, 9], [-6, 13]]] as Pt[][]) { p.tone(p.path(z, 3, 1.2), k, T.SHADE); p.tone(p.path(z, 1.4, 0.8), k, T.LIGHT); }
    p.tone(p.star(0, 0, 4.4, 2, 6), k, T.SHINE);
  },
  ripple: (p, r) => {
    for (const [d, t] of [[13, T.SHADE], [9.6, T.BASE], [6, T.LIGHT]] as const) { p.tone(p.ring(0, 0, d - 2, d, 0.8), r, t); p.tone(p.slash(0, 0, d, 190, 290, 1.1, 0.8), r, T.SHINE); }
    p.tone(p.oval(0, 0, 2.2, 1.8), r, T.SHINE);
  },
  swirl: (p, r) => {
    p.tone(p.oval(0, 0, 12.6, 11), r, T.DEEP); p.tone(p.path(spiral(1, 12.4, 0, 1.6, 0.86, 34), 1, 4), r, T.SHADE); p.tone(p.path(spiral(1, 11.8, 10, 1.6, 0.86, 34), 1, 2), r, T.LIGHT);
    p.tone(p.path(spiral(1, 11.8, 190, 1.4, 0.86, 30), 1, 2), r, T.BASE); p.tone(p.oval(0, 0, 1.8, 1.6), r, T.SHINE);
  },
  pullIn: (p, r) => {
    for (const a of [45, 135, 225, 315]) { p.tone(p.path([polar(a, 13.5), polar(a, 8)], 2.4), r, T.BASE); p.tone(p.poly([polar(a, 4.4), polar(a + 26, 8.6), polar(a, 7.4), polar(a - 26, 8.6)]), r, a > 180 ? T.SHINE : T.LIGHT); }
    p.ball(0, 0, 2.2, 2.2, r, { gloss: 1 });
  },
  burstLines: (p, r) => { for (let i = 0; i < 12; i++) { const a = i * 30; p.tone(p.poly([polar(a, i % 2 ? 9 : 13.6), polar(a - 11, 4.4), polar(a + 11, 4.4)]), r, i % 2 ? T.SHADE : T.BASE); } p.tone(p.oval(0, 0, 5, 5), r, T.LIGHT); p.tone(p.oval(0, 0, 2.8, 2.8), r, T.SHINE); },
  arrowsUp: (p, r) => {
    for (const [y, t] of [[8, T.SHADE], [1, T.BASE], [-6, T.LIGHT]] as const) p.tone(p.poly([[0, y - 6], [9, y + 2], [9, y + 6], [0, y - 2], [-9, y + 6], [-9, y + 2]]), r, t);
    p.tone(p.path([[-8.6, -3], [0, -11]], 1), r, T.SHINE);
  },
  hourglass: (p, r, k) => {
    p.tone(p.poly([[-7, -9], [7, -9], [1.4, 0], [7, 9], [-7, 9], [-1.4, 0]]), Q.ice, T.SHINE); p.tone(p.poly([[-4.4, -5], [4.4, -5], [0.8, 0], [4, 8], [-4, 8], [-0.8, 0]]), r, T.LIGHT); p.tone(p.poly([[-6, 9], [0, 3], [6, 9]]), r, T.BASE);
    p.fill(p.box(-9, -12, 18, 3.4, 1), k, { w: 1.2 }); p.fill(p.box(-9, 8.8, 18, 3.4, 1), k, { w: 1.2 });
  },
  clock: (p, r, k) => {
    p.fill(p.oval(0, 0, 12, 12), k, { w: 2.4, gloss: 1 }); p.tone(p.oval(0, 0, 9, 9), Q.bone, T.LIGHT); p.tone(shape.and(p.oval(0, 0, 9, 9), p.oval(3, 3, 9, 9)), Q.bone, T.BASE);
    for (let i = 0; i < 12; i += 3) { const a = polar(i * 30, 7.4); p.tone(p.oval(a[0], a[1], 0.9, 0.9), k, T.DEEP); }
    p.tone(p.path([[0, 0], [0, -6.6]], 1.6, 1), r, T.SHADE); p.tone(p.path([[0, 0], [4.4, 2.2]], 1.6, 1), r, T.SHADE); p.ball(0, 0, 1.4, 1.4, k);
  },
  gear: (p, r, k) => {
    for (let i = 0; i < 8; i++) { const a = i * 45; p.tone(p.poly([polar(a - 13, 8), polar(a - 9, 12.6), polar(a + 9, 12.6), polar(a + 13, 8)]), r, i >= 3 && i <= 6 ? T.LIGHT : T.BASE); }
    p.fill(p.oval(0, 0, 9.6, 9.6), r, { w: 2.4, gloss: 0.8 }); p.fill(p.oval(0, 0, 5, 5), k, { w: 1.4 }); p.flat(p.oval(0, 0, 2.2, 2.2), r[T.LINE]);
  },
  piston: (p, r, k) => {
    p.fill(p.box(-4, -13, 8, 13), k, { w: 2, gloss: 0.8 }); p.fill(p.box(-10, -1, 20, 6, 1), r, { w: 1.8, gloss: 0.8 }); p.tone(p.box(-11, 10, 22, 2.6), r, T.DEEP);
    for (const f of [-1, 1]) { p.tone(p.path([[f * 5, 7], [f * 12, 8]], 2, 0.8), Q.tomato, T.BASE); p.tone(p.oval(f * 12, 5, 1.2, 1.2), Q.tomato, T.LIGHT); }
    p.tone(p.oval(0, 8, 6, 1.8), Q.tomato, T.BASE);
  },
  crown: (p, r, k) => {
    p.fill(p.poly([[-11, 9], [-13, -6], [-6, 0], [0, -11], [6, 0], [13, -6], [11, 9]]), r, { w: 2.4, gloss: 1 }); p.fill(p.box(-11, 6, 22, 4.6, 1), r, { w: 1.6 });
    for (const x of [-7, 0, 7]) p.ball(x, 8.2, 1.5, 1.4, k, { gloss: 1 });
    for (const [x, y] of [[-12.4, -7], [0, -11.4], [12.4, -7]] as Pt[]) p.ball(x, y, 1.6, 1.6, k, { gloss: 1 });
  },
  moon: (p, r) => { p.fill(shape.sub(p.oval(0, 0, 12, 12), p.oval(6, -3, 10, 10)), r, { w: 4, gloss: 0.8 }); p.tone(p.star(6, -3, 3.4, 1, 4, 0), r, T.SHINE); p.tone(p.oval(-7, 3, 1.4, 1.4), r, T.SHADE); p.tone(p.oval(-3, 8, 1, 1), r, T.SHADE); },
  eclipse: (p, r, k) => { p.tone(p.oval(0, 0, 13, 13), r, T.SHADE); p.tone(p.oval(0, 0, 11.6, 11.6), r, T.LIGHT); p.tone(p.slash(0, 0, 11.6, 190, 320, 1.4), r, T.SHINE); p.fill(p.oval(0.8, 0.8, 9.8, 9.8), k, { w: 6, bias: -0.2 }); },
  star: (p, r) => {
    p.tone(p.star(0, 0.6, 13, 5.4, 5), r, T.BASE);
    for (let i = 0; i < 5; i++) { const a = i * 72 - 90, t = polar(a, 13), v = polar(a + 36, 5.4), w = polar(a - 36, 5.4); p.tone(p.poly([[0, 0.6], [t[0], t[1] + 0.6], [v[0], v[1] + 0.6]]), r, i < 1 || i > 3 ? T.BASE : T.SHADE); p.tone(p.poly([[0, 0.6], [t[0], t[1] + 0.6], [w[0], w[1] + 0.6]]), r, i < 1 || i > 2 ? T.LIGHT : T.BASE); }
    p.tone(p.path([[-0.5, -10], [-0.5, -2]], 1), r, T.SHINE);
  },
  stars: (p, r) => { for (const [x, y, s] of [[-5, 4, 6], [6, -5, 5], [8, 8, 3.4], [-8, -9, 3.2]] as const) { p.tone(p.star(x, y, s * 1.35, s * 0.36, 4, 0), r, T.LIGHT); p.tone(p.star(x, y, s * 0.7, s * 0.25, 4, 0), r, T.SHINE); } },
  comet: (p, r, k) => {
    p.tone(p.poly([[13, -13], [2, -6], [-6, 0], [0, 6], [6, -2]]), r, T.SHADE); p.tone(p.poly([[12, -12], [1, -4], [-5, 2], [-1, 5], [5, -2]]), r, T.BASE); p.tone(p.poly([[10, -10], [0, -1], [-3, 2], [1, 2]]), r, T.SHINE);
    p.fill(p.star(-5, 5, 8.4, 4.2, 5, -60), k, { w: 2.4, sharp: true, gloss: 1 });
  },
  tornado: (p, r) => {
    for (const [y, w, x] of [[-10, 12, 1], [-5.6, 9.4, -1], [-1.4, 7, 1.4], [2.8, 5, -0.4], [6.8, 3.2, 1], [10.6, 1.8, 0]] as const) { p.fill(p.oval(x, y, w, 2.8), r, { w: 2 }); p.tone(p.slash(x, y, w, 10, 170, 1.2, 0.26), r, T.SHADE); p.tone(p.oval(x - w * 0.4, y - 0.6, w * 0.4, 0.8), r, T.SHINE); }
  },
  wind: (p, r) => {
    for (const [y, x, f] of [[-7, 4, -1], [0, 8, -1], [7, 3, 1]] as const) p.tone(p.path([[-13, y], [x, y], ...spiral(3.6, 1, f < 0 ? 90 : -90, f * 0.85).map(([u, v]): Pt => [x + u, y + v + f * 3.6])], 1.4, 2.2), r, y === 0 ? T.SHINE : T.LIGHT);
  },
  // 쏟아지는 모래: 위에서 가는 줄기로 떨어져 원뿔로 쌓이고, 원뿔 꼭대기에서 알갱이가 튄다(둔덕만 있는 그림과 다르다)
  sand: (p, r) => {
    p.tone(p.poly([[-12.5, 12], [0, 0.6], [12.5, 12]]), r, T.SHADE);
    p.tone(p.poly([[-12.5, 12], [0, 0.6], [1.4, 12]]), r, T.LIGHT);
    p.tone(p.path([[-12, 11.6], [0, 0.8]], 0.9), r, T.SHINE);
    for (const [x, y] of [[4, 8], [7, 10.6], [-5, 9.4]] as Pt[]) p.tone(p.box(x, y, 1.4, 1), r, T.DEEP);
    p.fill(p.path([[0, -12.5], [0, 1.4]], 2.6, 2), r, { w: 1, gloss: 0.4 });
    p.tone(p.path([[-0.6, -11], [-0.6, 0]], 0.8), r, T.SHINE);
    for (const [x, y, s] of [[-5, -2, 1.6], [-8, 1.4, 1.4], [5, -3, 1.6], [8.4, 0.6, 1.4], [3, -8, 1.2], [-3.4, -7, 1.2]] as const) p.fill(p.box(x - s / 2, y - s / 2, s, s), r, { w: 0.8 });
  },
  tide: (p, r) => {
    p.fill(p.curve([[-13, 12], [-12, 0], [-4, -10], [5, -11], [11, -6], [10, -1], [5, -4], [0, -2], [0, 4], [6, 8], [13, 9], [13, 13]], 5), r, { w: 3, gloss: 0.6 });
    p.tone(p.stroke([[-10, 8], [-9, -4], [2, -10], [8, -6]], 1.2), r, T.LIGHT); for (const [x, y, s] of [[8, -9, 2], [11, -4, 1.8], [4, -11, 1.8], [12, -9, 1.2]] as const) p.tone(p.oval(x, y, s, s), r, T.SHINE);
  },
  anchor: (p, r) => {
    p.fill(shape.union(p.box(-1.8, -7, 3.6, 18), p.box(-6, -5.4, 12, 3, 1)), r, { w: 1.6 }); p.fill(p.ring(0, -9.4, 1.6, 4), r, { w: 1.2 });
    p.fill(shape.sub(p.oval(0, 2, 11, 10.5), p.oval(0, 0, 8, 8.4), p.box(-14, -14, 28, 16)), r, { w: 1.6 }); for (const f of [-1, 1]) p.fill(p.poly([[f * 13.4, 3], [f * 7, 2], [f * 10, 8]]), r, { w: 1.2 });
  },
  chain: (p, r) => {
    [[-8, 8], [-2.6, 2.6], [2.6, -2.6], [8, -8]].forEach(([x, y], i) => {
      const q = p.sub(x, y, 1, -45);
      if (i % 2 === 0) q.fill(shape.sub(q.oval(0, 0, 5, 3.4), q.oval(0, 0, 2.6, 1.3)), r, { w: 1.2, gloss: 1 }); else q.fill(q.box(-4.6, -1.4, 9.2, 2.8, 1.2), r, { w: 1.2, gloss: 1 });
    });
  },
  page,
  pages: (p, r, k) => { for (const [x, y, a] of [[-6, -4, -24], [7, -5, 20], [0, 6, 4]] as const) page(p.sub(x, y, 0.5, a), r, k); },
  book: (p, r, k) => {
    p.fill(p.poly([[-13, -8], [0, -5], [13, -8], [13, 9], [0, 12], [-13, 9]]), r, { w: 2 }); p.tone(p.poly([[-11, -8], [0, -5], [0, 10], [-11, 7]]), Q.bone, T.LIGHT); p.tone(p.poly([[11, -8], [0, -5], [0, 10], [11, 7]]), Q.bone, T.BASE);
    for (const y of [-3, 0, 3]) { p.tone(p.path([[-9, y - 1.6], [-2, y]], 0.9), k, T.BASE); p.tone(p.path([[9, y - 1.6], [2, y]], 0.9), k, T.SHADE); }
  },
  stamp: (p, r, k) => {
    p.tone(p.path([[-10, 11], [-4, 10], [3, 12], [10, 10.6]], 2.6), r, T.SHADE); p.fill(p.box(-2.4, -8, 4.8, 8, 1), Q.wood, { w: 1.6 }); p.ball(0, -9.6, 4, 3.6, Q.wood);
    p.fill(p.poly([[-8, -1], [8, -1], [9, 5], [-9, 5]]), k, { w: 1.6 }); p.tone(p.box(-9, 5, 18, 2), r, T.BASE);
  },
  ink: (p, r, k) => { p.fill(p.curve([[-9, 12], [-10, 2], [-5, -2], [5, -2], [10, 2], [9, 12]], 5), r, { w: 3, gloss: 1 }); p.fill(p.box(-5, -6, 10, 4.6, 1), Q.bone, { w: 1.4 }); leaf(p, k, 1, -5, 10, -13.5, 2.6); },
  flask,
  flasks: (p, r, k) => { for (const [x, y, q] of [[-7, 3, r], [7, 3, k], [0, -2, Q.poison]] as [number, number, Ramp][]) flask(p.sub(x, y, 0.62), q, Q.leather); },
  mortar: (p, r, k) => {
    p.fill(p.path([[10, -13], [2, 0]], 4, 5), k, { w: 2 }); p.tone(p.oval(0, 0, 11, 3.6), r, T.DEEP); p.tone(p.oval(-1, 0.4, 8, 2.2), Q.poison, T.BASE); p.fill(p.path([[9, -11], [3, -1]], 3.6, 4.4), k, { w: 1.8 });
    p.fill(p.curve([[-11.4, 0.4], [-4, 3.6], [4, 3.6], [11.4, 0.4], [8, 8], [5, 10], [6, 13], [-6, 13], [-5, 10], [-8, 8]], 5), r, { w: 3 });
  },
  mirror: (p, r, k) => {
    p.fill(p.oval(0, -2, 10, 11.4), k, { w: 2, gloss: 1 }); p.tone(p.oval(0, -2, 7.6, 9), r, T.SHADE); p.tone(p.poly([[-5, -8], [1, -11], [-6, 3]]), r, T.SHINE);
    p.tone(p.path([[1, -11], [-1, -4], [3, -1], [0, 3], [2, 7]], 1.2), r, T.SHINE); p.tone(p.path([[-1, -4], [-6, -2]], 1), r, T.SHINE); p.tone(p.path([[3, -1], [7, 1]], 1), r, T.SHINE); p.fill(p.box(-2, 9, 4, 5), k, { w: 1.2 });
  },
  rift: (p, r) => {
    p.tone(p.curve([[2, -13], [7, -5], [5, 2], [8, 6], [0, 13], [-6, 6], [-4, 0], [-8, -5]], 4), r, T.SHADE); p.tone(p.poly([[1, -12], [5, -5], [2, 1], [5, 6], [0, 12], [-4, 5], [-1, 0], [-5, -5]]), r, T.LIGHT);
    p.flat(p.poly([[0.6, -10], [3, -5], [0.4, 0], [3, 6], [0, 10], [-2, 5], [0, 0], [-3, -5]]), r[T.LINE]);
    for (const [x, y] of [[-10, -9], [10, -8], [11, 8], [-10, 9], [-12, 1]] as Pt[]) p.tone(p.poly([[x, y - 1.8], [x + 1.4, y], [x, y + 1.8], [x - 1.4, y]]), r, T.BASE);
  },
  crystal: (p, r) => { shard(p, r, -7, 12, 3.6, 15, -3); shard(p, r, 7.4, 12, 3.2, 12, 3); shard(p, r, 0, 12.6, 5, 25, 0.6); },
  boneHand: (p, r) => {
    for (const [x, y] of [[-7, -9], [-2.4, -12], [2.6, -12], [7, -9]] as Pt[]) { p.fill(p.path([[x * 0.62, 2], [x, y * 0.4], [x * 1.1, y]], 2.4, 1.6), r, { w: 1 }); p.tone(p.oval(x, y * 0.4, 1.4, 1.2), r, T.SHINE); }
    p.fill(p.path([[-4, 5], [-9, 2], [-11, -3]], 2.4, 1.6), r, { w: 1 }); p.fill(p.curve([[-5, 2], [5, 2], [5.6, 7], [2, 10], [-2, 10], [-5.6, 7]], 5), r, { w: 2 }); p.fill(p.box(-2.6, 9, 5.2, 4), r, { w: 1.2 });
  },
  grave: (p, r, k) => {
    p.fill(p.curve([[-8, 12], [-8, -6], [-4, -12], [4, -12], [8, -6], [8, 12]], 5), r, { w: 2.6 }); for (const [y, w] of [[-5, 7], [-1, 10], [3, 6]] as const) p.tone(p.box(-w / 2, y, w, 1.3), r, T.DEEP);
    p.fill(p.curve([[-13, 13], [-8, 9.4], [0, 8.6], [8, 9.4], [13, 13]], 5), k, { w: 2 });
  },
  gate: (p, r, k) => {
    p.fill(p.poly([[-12, 12], [-12, -4], [-7, -11], [0, -13], [7, -11], [12, -4], [12, 12]]), r, { w: 2.2 }); p.fill(p.poly([[-8, 12], [-8, -3], [-4, -8], [0, -9], [0, 12]]), k, { w: 1.6 }); p.fill(p.poly([[1, 12], [1, -9], [4, -8], [8, -3], [8, 12]]), k, { w: 1.6, bias: -0.1 });
    p.fill(p.box(-9, 1, 18, 3), Q.iron, { w: 1.2, gloss: 1 }); p.ball(0, 2.4, 2.4, 2.4, Q.gold, { gloss: 1 });
  },
  net: (p, r) => {
    for (let i = -2; i <= 2; i++) { p.tone(p.stroke([[i * 5, -12], [i * 6.4, 0], [i * 4, 12]], 1.3), r, T.BASE); p.tone(p.stroke([[-12, i * 5], [0, i * 6.4], [12, i * 5]], 1.3), r, T.LIGHT); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) p.tone(p.oval(i * 6, j * 6, 1.2, 1.2), r, T.SHINE);
  },
  horn: (p, r, k) => { p.fill(p.stroke([[10, 8], [-4, 12], [-11, 2], [-8, -10]], 8, 2), r, { w: 2.6 }); p.fill(p.oval(9.8, 7.6, 2.4, 4.4, 0.4), k, { w: 1.2 }); },
  swallow: (p, r, k) => {
    p.fill(p.curve([[13, -5], [6, -3], [2, 0], [-4, 6], [-13, 12], [-9, 5], [-13, 4], [-5, 0], [-3, -5], [-10, -12], [0, -9], [6, -6]], 4), r, { w: 2.4 }); p.tone(p.oval(4, -1.6, 4, 1.8, 0.2), k, T.LIGHT); p.flat(p.oval(8.6, -4.2, 0.8, 0.8), CREAM);
  },
  seasons: (p, r) => {
    leaf(p, Q.leaf, -6, -2, -8, -12, 4); flame(p, Q.fire, 7, -2, 4, 11, 1); drop(p, Q.tomato, -7, 8, 3.6, 7); snowflake(p.sub(6.6, 7, 0.46), Q.ice, Q.ice);
    p.tone(p.box(-0.5, -12, 1, 24), r, T.LIGHT); p.tone(p.box(-12, 0, 24, 1), r, T.LIGHT);
  },
  nail: (p, r, k) => {
    p.tone(p.star(0, -5, 9, 3, 8, -90), k, T.LIGHT); p.tone(p.star(0, -5, 5.4, 2.4, 4, -90), k, T.SHINE);
    p.fill(p.poly([[-2, -2], [2, -2], [1.4, 8], [0, 13], [-1.4, 8]]), r, { w: 1.4, gloss: 1 }); p.fill(p.box(-4.4, -4.4, 8.8, 3, 1), r, { w: 1.2 });
  },
  thread: (p, r, k) => {
    p.fill(p.box(-6, -11, 12, 3.4, 1), k, { w: 1.2 }); p.fill(p.box(-6, 8, 12, 3.4, 1), k, { w: 1.2 }); p.fill(p.box(-5, -7.6, 10, 15.6, 2), r, { w: 3 });
    for (const y of [-5, -2, 1, 4]) p.tone(p.path([[-4.6, y + 1], [4.6, y - 1]], 0.9), r, T.SHADE);
    p.tone(p.stroke([[5, 5], [12, 4], [8, 12], [13, 12]], 1.2), r, T.LIGHT);
  },
  // 되받아치기: 크게 휘어 돌아오는 화살
  uturn: (p, r) => {
    p.fill(p.stroke([[9, 10], [12, -3], [3, -11], [-6, -7]], 3.4, 2.6), r, { w: 1.6 });
    p.fill(p.poly([[-12, -9], [-3, -11.6], [-5.6, -2]]), r, { w: 1.6, sharp: true, gloss: 1 });
    p.tone(p.stroke([[9, 8], [11, -3], [3, -9.6]], 0.8), r, T.SHINE);
  },
  // 들썩이는 솥: 뚜껑이 들리고 김과 과즙 방울이 솟는다
  cauldron: (p, r, k) => {
    for (const x of [-7, 5]) p.fill(p.box(x, 9, 2.6, 4, 0.6), r, { w: 1 });
    p.fill(p.curve([[-10, -1], [10, -1], [11.4, 5], [7, 11], [-7, 11], [-11.4, 5]], 5), r, { w: 5, gloss: 0.6 });
    p.fill(p.box(-12, -3, 24, 3.2, 1.4), r, { w: 1.4, gloss: 1 });
    p.tone(p.oval(0, -2.4, 9.4, 1.2), k, T.LIGHT);
    const lid = p.sub(-1, -8, 1, -12);
    lid.fill(lid.curve([[-9, 1], [-6, -2.6], [6, -2.6], [9, 1]], 4), r, { w: 2, gloss: 1 }); lid.ball(0, -3.6, 1.6, 1.4, r, { gloss: 1 });
    for (const [x, y, s] of [[8, -6, 1.8], [10.6, -10, 1.3], [-9, -6, 1.4]] as const) p.ball(x, y, s, s, k, { gloss: 1 });
  },
} satisfies Record<string, Motif>;

export const MOTIFS = { ...MOTIFS_A, ...MOTIFS_B, ...MOTIFS_C };
export type MotifName = keyof typeof MOTIFS;
export const MOTIF_NAMES = Object.keys(MOTIFS) as MotifName[];
export const drawMotif = (name: MotifName, p: Pen, r: Ramp, k: Ramp): void => (MOTIFS[name] as Motif)(p, r, k);
