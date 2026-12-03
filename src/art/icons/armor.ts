// 방어구·장신구 아이콘(24×24): 6부위 × 5계통, 목걸이·반지 3계통, 세트 15벌의 전용 색·문양·특별 부위.
import { ascii, blit, bounds, cloneBuf, createBuf, outline, setPx, shape, shiftColor, type PixelBuf, type Pt, type Ramp, type Shape } from '../core';
import { aura, BONEM, EMBER, FROSTM, MATS, matOf, STORMM, VERDANT, type Mat } from './materials';
import { bolt, flame, leaf, shard } from './motifParts';
import { fillHoles, limitOpaque, M, Pen, RAMPS as Q, T } from './pen';
import { QUALITY_INK, qualityPip } from './qualityMark';

interface Arm extends Mat { /** 천·가죽·짚 같은 부드러운 감 */ s: Ramp }
type Draw = (p: Pen, m: Arm) => void;
const SOFT: Readonly<Record<string, Ramp>> = { iron: Q.sand, steel: Q.leather, verdant: Q.clothGreen, bronze: Q.leather, obsidian: Q.clothPurple, bone: BONEM, ember: Q.clothRed, frost: Q.clothBlue, storm: Q.clothPurple, royal: Q.clothRed, gold: Q.clothWhite, crystal: Q.clothPink };
const armOf = (palette: string): Arm => ({ ...matOf(palette), s: SOFT[palette] ?? Q.leather });

const gem = (p: Pen, r: Ramp, x: number, y: number, s = 1.5): void => { p.tone(p.poly([[x, y - s * 1.2], [x + s, y], [x, y + s * 1.2], [x - s, y]]), r, T.BASE); p.tone(p.poly([[x, y - s * 1.2], [x, y], [x - s, y]]), r, T.SHINE); };
const dots = (p: Pen, r: Ramp, pts: readonly Pt[], k: number = T.SHINE): void => { for (const [x, y] of pts) p.dot(x, y, r[k]); };
const both = (pts: readonly Pt[], f: number): Pt[] => pts.map(([x, y]) => [x * f, y]);
/** 오른쪽 절반을 한 칸 어둡게: 대칭 그림에 빛 방향을 준다 */
const rightShade = (p: Pen, s: Shape, r: Ramp): void => { p.tone(shape.and(s, p.local((x) => x > 3.4)), r, T.SHADE); };

/* ── 투구 ── */
const helms: Record<string, Draw> = {
  helm_a: (p, m) => {
    p.fill(p.curve([[-6, 2], [-5.6, -5], [-2, -8.4], [2, -8.4], [5.6, -5], [6, 2]], 5), m.s, { w: 4 });
    p.fill(p.curve([[-11, 4], [-8, 0.6], [0, -0.8], [8, 0.6], [11, 4], [7, 7], [0, 8], [-7, 7]], 5), m.s, { w: 2.6 });
    p.tone(p.stroke([[-6, 0.4], [0, 2.6], [6, 0.4]], 2), m.m, T.BASE); p.tone(p.stroke([[-6, 0], [-3, 1.4], [0, 1.6]], 1), m.m, T.LIGHT);
    for (const [x, y, u, v] of [[-8, 4, -5, 5.6], [-2, 5.4, -1, 7], [4, 5.6, 6, 5]] as const) p.tone(p.path([[x, y], [u, v]], 0.9), m.s, T.SHADE);
    for (const x of [-3, 1]) p.tone(p.path([[x, -6], [x - 0.8, -1.6]], 0.9), m.s, T.SHADE);
  },
  helm_b: (p, m) => {
    const s = p.curve([[-8, 8], [-8.4, -2], [-5, -8.4], [0, -10], [5, -8.4], [8.4, -2], [8, 8], [4, 10], [-4, 10]], 5);
    p.fill(s, m.m, { w: 4, gloss: 0.8 }); rightShade(p, s, m.m);
    p.fill(p.box(-1.2, -10, 2.4, 20), m.t, { w: 1.2, gloss: 1 }); p.fill(p.box(-8, -2.6, 16, 2.2), m.t, { w: 1.1 });
    p.flat(p.box(-6.4, 0.4, 5, 2), M('ink')); p.flat(p.box(1.4, 0.4, 5, 2), M('ink'));
    for (const x of [-5, -3, 3, 5]) p.tone(p.box(x - 0.5, 5, 1, 3), m.m, T.DEEP);
    dots(p, m.t, [[-6.6, -2], [6, -2]]);
  },
  helm_c: (p, m) => {
    for (const f of [-1, 1]) p.fill(p.stroke([[f * 5, -4], [f * 11, -5], [f * 10, -11]], 3.6, 1), m.m, { w: 1.4 });
    const s = p.curve([[-8, 6], [-8, -3], [-4, -8], [4, -8], [8, -3], [8, 6], [4, 4], [2, 8], [-2, 8], [-4, 4]], 4);
    p.fill(s, m.m, { w: 3.6 }); rightShade(p, s, m.m);
    for (const x of [-5, -1, 3]) p.tone(p.stroke([[x, -7], [x + 1, -3], [x - 0.4, 1]], 1), m.m, T.SHADE);
    p.fill(p.stroke([[-8.4, -1], [0, 2.6], [8.4, -1]], 2.6), Q.vine, { w: 1.2 }); leaf(p, Q.leaf, -1, 0, -6, -4, 1.9); leaf(p, Q.leaf, 1, 0, 6, -4.4, 1.9); gem(p, m.j, 0, 0.6, 1.5);
  },
  helm_d: (p, m) => {
    const s = p.curve([[-9.6, 10], [-9, 0], [-6, -6], [1, -11], [3, -9], [7, -5], [9, 0], [9.6, 10], [5, 8.6], [-5, 8.6]], 5);
    p.fill(s, m.s, { w: 4 }); rightShade(p, s, m.s);
    p.flat(p.curve([[-5.4, 8.6], [-5.8, 1], [-3, -3.6], [3, -3.6], [5.8, 1], [5.4, 8.6]], 5), M('ink'));
    p.tone(shape.sub(p.curve([[-6.8, 9], [-7, 0], [-3.6, -5.2], [3.6, -5.2], [7, 0], [6.8, 9]], 5), p.curve([[-5.4, 9.6], [-5.8, 1], [-3, -3.6], [3, -3.6], [5.8, 1], [5.4, 9.6]], 5)), m.m, T.LIGHT);
    for (const f of [-1, 1]) { p.flat(p.oval(f * 2.4, 2.6, 1.2, 0.9), m.j[T.LIGHT]); p.dot(f * 2.4, 2.4, m.j[T.SHINE]); }
    gem(p, m.j, 0, -6.4, 1.6);
  },
  helm_e: (p, m) => {
    p.tone(p.oval(0, 2, 9, 3), m.s, T.DEEP); p.fill(p.curve([[-6.4, 4], [-5, -3], [0, -5], [5, -3], [6.4, 4]], 5), m.s, { w: 4, bias: -0.1 });
    p.fill(p.poly([[-9.4, 7], [-10.6, -8], [-6.6, 1.4], [-3.4, -8.6], [0, 1.8], [3.4, -8.6], [6.6, 1.4], [10.6, -8], [9.4, 7], [0, 9]]), m.m, { w: 1.8, gloss: 1 });
    p.fill(p.poly([[-9.6, 3.4], [0, 5.4], [9.6, 3.4], [9.4, 7.4], [0, 9.4], [-9.4, 7.4]]), m.t, { w: 1.3 });
    for (const [x, y] of [[-10.4, -7.6], [-3.4, -9], [3.4, -9], [10.4, -7.6]] as Pt[]) p.ball(x, y, 1.5, 1.5, m.t, { gloss: 1 });
    gem(p, m.j, 0, 7, 1.7); gem(p, m.j, -6, 5.6, 1.1); gem(p, m.j, 6, 5.6, 1.1);
  },
};

/* ── 갑옷 ── */
const torso: Pt[] = [[-7, -8], [-3.4, -9], [0, -6.4], [3.4, -9], [7, -8], [10, -4], [8.6, 0], [6.6, -1], [7, 10], [0, 11], [-7, 10], [-6.6, -1], [-8.6, 0], [-10, -4]];
/** 로브 실루엣: 어깨 → 허리에서 2픽셀 좁아짐 → 자락이 퍼지고 가운데 V로 갈라진다 */
const smoothRobe: Pt[] = [[-4.6, -8.8], [0, -7.4], [4.6, -8.8], [6.2, -4], [5.6, 0], [4.6, 2.4], [6.4, 6], [9, 10.6], [5, 10], [1.4, 11], [0, 7.2], [-1.4, 11], [-5, 10], [-9, 10.6], [-6.4, 6], [-4.6, 2.4], [-5.6, 0], [-6.2, -4]];
const armors: Record<string, Draw> = {
  armor_a: (p, m) => {
    const s = p.poly(torso); p.fill(s, m.s, { w: 4 }); rightShade(p, s, m.s);
    for (let i = -3; i <= 3; i++) { p.tone(shape.and(p.poly(torso), p.box(-6, -3, 12, 13), p.path([[i * 4 - 8, 10], [i * 4 + 6, -4]], 0.9)), m.s, T.SHADE); p.tone(shape.and(p.poly(torso), p.box(-6, -3, 12, 13), p.path([[i * 4 - 6, -4], [i * 4 + 8, 10]], 0.9)), m.s, T.SHADE); }
    p.flat(p.poly([[-3, -8.6], [0, -2.6], [3, -8.6], [0, -6.4]]), m.s[T.LINE]); p.tone(p.path([[-3.4, -8.6], [0, -2.6], [3.4, -8.6]], 1.2), m.m, T.LIGHT);
    p.fill(p.box(-7.2, 5, 14.4, 2.4), m.m, { w: 1.1 }); p.fill(p.box(-1.6, 4.6, 3.2, 3.2, 0.8), m.t, { w: 1 });
  },
  armor_b: (p, m) => {
    const s = p.curve([[-6.6, -8], [0, -6.4], [6.6, -8], [7.4, -2], [6, 4], [7, 10.6], [-7, 10.6], [-6, 4], [-7.4, -2]], 4);
    p.fill(s, m.m, { w: 4, gloss: 0.8 }); rightShade(p, s, m.m); p.tone(p.box(-0.5, -6, 1, 10), m.m, T.SHINE);
    p.tone(p.stroke([[-6, -0.4], [-3, 2.6], [0, 0.6], [3, 2.6], [6, -0.4]], 1), m.m, T.SHADE);
    for (const y of [4.4, 7.4]) { p.fill(p.box(-6.6, y, 13.2, 2.2), m.m, { w: 1 }); p.tone(p.box(-6.6, y + 1.6, 13.2, 0.9), m.m, T.DEEP); }
    for (const f of [-1, 1]) { p.fill(p.curve([[f * 5, -9.6], [f * 10, -9], [f * 11, -4], [f * 9, -1], [f * 6, -4]], 5), m.t, { w: 2.2, gloss: 0.8 }); }
    p.fill(p.poly([[-3.6, -9.4], [0, -7], [3.6, -9.4], [3.6, -7], [0, -4.6], [-3.6, -7]]), m.t, { w: 1.1 }); dots(p, m.t, [[-8, -6], [7, -6], [-5, 6], [4, 6]]);
  },
  armor_c: (p, m) => {
    for (const f of [-1, 1]) { for (const [x, y, u, v] of [[6, -8, 8.6, -12], [8.6, -6, 11.6, -8]] as const) p.tone(p.poly([[f * (x - 1.6), y + 1], [f * u, v], [f * (x + 1.6), y + 2.6]]), m.m, T.LIGHT); p.fill(p.curve([[f * 4, -9], [f * 9, -8], [f * 10, -3], [f * 7, -1], [f * 4, -4]], 5), m.m, { w: 2.2 }); }
    const s = p.curve([[-6.4, -7], [0, -5.6], [6.4, -7], [7.4, 0], [6.4, 8], [0, 11], [-6.4, 8], [-7.4, 0]], 4); p.fill(s, m.m, { w: 4, bounce: 0.3 }); rightShade(p, s, m.m);
    for (const [y, w] of [[-3, 6], [0.6, 6.4], [4.2, 6], [7.6, 4.4]] as const) { p.tone(p.stroke([[-w, y - 1], [0, y + 2.4], [w, y - 1]], 1.1), m.m, T.DEEP); p.tone(p.stroke([[-w, y - 2], [-2, y + 0.4]], 0.9), m.m, T.SHINE); }
    p.fill(p.stroke([[-6, -6], [2, -2], [-2, 4], [5, 9]], 1.8), Q.vine, { w: 1 }); leaf(p, Q.leaf, 1, -2, 5, -4.6, 1.6); leaf(p, Q.leaf, -1, 4, -5.6, 6, 1.6);
  },
  armor_d: (p, m) => {
    for (const f of [-1, 1]) { p.fill(p.curve([[f * 4, -9], [f * 8, -7], [f * 11, 2], [f * 10, 6], [f * 6.6, 4], [f * 5, -2]], 4), m.s, { w: 2.6 }); p.tone(p.path([[f * 10.6, 4], [f * 7, 3.6]], 1.6), m.m, f < 0 ? T.LIGHT : T.BASE); }
    const s = p.curve([[-5, -9], [0, -7], [5, -9], [6, -2], [8, 11], [0, 11.6], [-8, 11], [-6, -2]], 4); p.fill(s, m.s, { w: 4 }); rightShade(p, s, m.s);
    for (const x of [-4.4, 4]) p.tone(p.stroke([[x * 0.8, -2], [x, 4], [x * 1.3, 10]], 1), m.s, T.DEEP);
    p.tone(p.poly([[-1.6, -7], [1.6, -7], [2.2, 11.4], [-2.2, 11.4]]), m.m, T.BASE); p.tone(p.poly([[-1.6, -7], [-0.6, -7], [-1, 11.4], [-2.2, 11.4]]), m.m, T.LIGHT);
    p.fill(p.curve([[-5.4, -9.4], [0, -11], [5.4, -9.4], [3, -5.4], [0, -4], [-3, -5.4]], 5), m.m, { w: 1.8 }); gem(p, m.j, 0, -6.6, 1.8); for (const y of [-1, 3, 7]) p.dot(0, y, m.j[T.SHINE]);
  },
  // 로브: 잘록한 허리에서 퍼져 가운데가 갈라진 자락, 깊은 V 목둘레, 둥근 어깨 받침. 금 장식은 옷깃과 어깨 테에만(가운데 십자 띠 없음 → 상자와 갈린다)
  armor_e: (p, m) => {
    for (const f of [-1, 1]) p.fill(p.curve([[f * 5, -4], [f * 8.6, -3], [f * 10, 5], [f * 7, 5.6]], 4), m.s, { w: 1.6, bias: -0.12 });
    const robe = p.poly(smoothRobe);
    p.fill(robe, m.s, { w: 4 }); rightShade(p, robe, m.s);
    for (const x of [-4.4, 4.2]) p.tone(p.stroke([[x * 0.6, 3.4], [x, 7], [x * 1.4, 10.4]], 0.9), m.s, T.DEEP);
    // V 목둘레(3픽셀 깊이)와 금 옷깃
    p.flat(p.poly([[-3.4, -8.6], [0, -2.4], [3.4, -8.6], [0, -6.6]]), m.s[T.LINE]);
    p.tone(p.path([[-3.8, -8.8], [0, -2], [3.8, -8.8]], 1.2), m.t, T.LIGHT); p.tone(p.path([[0.4, -2.6], [3.8, -8.8]], 0.7), m.t, T.BASE);
    // 잘록한 허리: 가는 끈 매듭(가로 띠 대신)
    p.tone(p.stroke([[-4.4, 1.4], [0, 2.2], [4.4, 1.4]], 1.1), m.t, T.SHADE); p.dot(-0.4, 2, m.t[T.LIGHT]);
    // 자락 끝의 금 단
    p.tone(p.stroke([[-8.8, 10.2], [-4, 9.6], [-1.2, 10.4]], 1), m.t, T.BASE); p.tone(p.stroke([[1.2, 10.4], [4, 9.6], [8.8, 10.2]], 1), m.t, T.SHADE);
    for (const f of [-1, 1]) { p.fill(p.curve([[f * 3, -9.4], [f * 8, -10.2], [f * 10.4, -6.6], [f * 9.4, -3], [f * 5.6, -4.4]], 5), m.m, { w: 2, gloss: 1 }); p.tone(p.stroke([[f * 4.4, -9.6], [f * 8.4, -10], [f * 10.2, -6.4], [f * 9.4, -3.4]], 0.9), m.t, f < 0 ? T.LIGHT : T.BASE); }
    gem(p, m.j, -0.2, -7.6, 1.1);
  },
};

/* ── 장갑: 한 쌍을 벌려 놓는다 ── */
/** 엄지가 안쪽을 보는 장갑 한 짝의 실루엣 */
const mitt = (p: Pen, r: Ramp, f: number): Shape => {
  const s = p.curve(both([[-3, 9], [-3.4, 2], [-4.4, -2], [-4.2, -8], [-2, -9.6], [2, -9.4], [4, -6], [4, -2], [3.2, 3], [3, 9]], f), 4);
  p.fill(p.stroke([[f * 2, 2], [f * 6.4, -0.4], [f * 5.6, -4]], 3, 2.2), r, { w: 1.4 });
  p.fill(s, r, { w: 2.6 });
  for (const x of [-2.2, 0, 2.2]) p.tone(p.path([[x * f, -8.4], [x * f, -4]], 0.8), r, T.SHADE);
  return s;
};
/** 앞짝을 뒷짝 위에 얹고 겹친 곳에만 외곽선을 남긴다 */
function over(p: Pen, draw: (q: Pen) => void): void {
  const body = createBuf(p.b.w, p.b.h);
  draw(p.on(body));
  blit(p.b, outline(cloneBuf(body)), 0, 0, { mode: 'atop' });
  blit(p.b, body, 0, 0);
}
const pair = (p: Pen, one: (q: Pen, f: number) => void): void => { one(p.sub(5.8, 1.6, 0.94, 14), -1); over(p, (q) => one(q.sub(-5.4, 0, 1, -10), 1)); };
const gloves: Record<string, Draw> = {
  gloves_a: (p, m) => pair(p, (q, f) => { mitt(q, m.s, f); q.fill(q.box(-4, 6, 8, 3.8, 1), m.m, { w: 1.2 }); q.tone(q.path([[-3, 2], [0, 4], [3, 2]], 0.9), m.s, T.DEEP); }),
  gloves_b: (p, m) => pair(p, (q, f) => { mitt(q, m.m, f); q.tone(q.box(-4, -4.6, 8, 1), m.m, T.DEEP); q.fill(q.poly([[-5, 10], [-4, 3], [4, 3], [5, 10]]), m.t, { w: 1.6, gloss: 0.8 }); q.tone(q.box(-4, 5.6, 8, 0.9), m.t, T.DEEP); dots(q, m.m, [[-2, -2.4], [1, -2.4]]); }),
  gloves_c: (p, m) => pair(p, (q, f) => { mitt(q, m.m, f); for (const y of [-3, 1, 5]) q.tone(q.poly([[f * -3.4, y], [f * -7, y - 2], [f * -3.6, y + 2.2]]), m.m, T.SHINE); q.fill(q.stroke([[-4, 5], [0, 7.4], [4, 5]], 2.2), Q.vine, { w: 1.1 }); leaf(q, Q.leaf, 0, 6, f * 3.6, 1.6, 1.6); }),
  gloves_d: (p, m) => pair(p, (q, f) => { mitt(q, m.s, f); q.fill(q.poly([[-6, 10], [-3.6, 4], [3.6, 4], [6, 10]]), m.m, { w: 1.4 }); q.ball(0, -0.6, 2, 2, m.j, { gloss: 1 }); q.tone(q.ring(0, -0.6, 2, 3.2), m.m, T.LIGHT); }),
  gloves_e: (p, m) => pair(p, (q, f) => { mitt(q, m.s, f); q.fill(q.poly([[-5.4, 10], [-4.6, 3], [0, 5], [4.6, 3], [5.4, 10]]), m.t, { w: 1.5, gloss: 1 }); gem(q, m.j, 0, 7.4, 1.6); q.tone(q.box(-4, -4.4, 8, 1.2), m.m, T.LIGHT); }),
};

/* ── 허리띠: 위에서 비스듬히 본 고리. 뒤쪽 띠는 윗면만 얇게, 앞쪽 띠는 바깥면이 두껍게 보이고 앞 가운데에 큰 버클 ── */
const BR = { rx: 10.6, ry: 6.6, w: 3.8 };
/** 고리 띠. 안쪽 구멍은 비워 둔다 */
const band = (p: Pen, r: Ramp, w = BR.w): Shape => {
  const outer = p.oval(0, 0, BR.rx, BR.ry), hole = p.oval(0, -w * 0.42, BR.rx - w * 0.5, BR.ry - w * 0.78);
  const s = shape.sub(outer, hole);
  p.fill(s, r, { w: 1.4 });
  // 뒤쪽 띠(구멍 위)는 안쪽 면이 보이므로 어둡다
  p.tone(shape.and(s, p.local((_x, y) => y < -w * 0.42 - 0.8)), r, T.SHADE);
  // 앞쪽 띠 윗선에 빛
  p.tone(shape.and(shape.sub(p.oval(0, -w * 0.42 + 0.9, BR.rx - w * 0.5, BR.ry - w * 0.78), hole), p.local((_x, y) => y > 0)), r, T.LIGHT);
  p.tone(shape.and(s, p.local((_x, y) => y > BR.ry - 1.2)), r, T.DEEP);
  return s;
};
/** 앞쪽 띠 위의 점(x에서 띠 가운데 높이) */
const front = (x: number, w = BR.w): Pt => [x, BR.ry * Math.sqrt(Math.max(0, 1 - (x / BR.rx) ** 2)) - w * 0.5];
/** 앞 가운데의 큰 버클: 네모 고리와 혀 */
const buckle = (p: Pen, r: Ramp, y: number, w: number, h: number): void => {
  p.fill(shape.sub(p.box(-w / 2, y - h / 2, w, h, 1), p.box(-w / 2 + 1.4, y - h / 2 + 1.3, w - 2.8, h - 2.6)), r, { w: 1.2, gloss: 1 });
  p.tone(p.box(-0.6, y - h / 2 + 1, 1.2, h - 2), r, T.SHINE);
};
/** 앞 가운데의 네모 쇠 버클(속이 찬 판 + 가운데 홈과 혀). 목걸이의 펜던트와 달리 띠 위에 얹혀 아래로 처지지 않는다 */
const plate = (p: Pen, r: Ramp, y: number, w = 6, h = 5.2): void => {
  p.fill(p.box(-w / 2, y - h / 2, w, h, 0.8), r, { w: 1.3, gloss: 1 });
  p.tone(p.box(-w / 2 + 1.3, y - h / 2 + 1.2, w - 2.6, h - 2.4), r, T.DEEP);
  p.tone(p.box(-0.6, y - h / 2 + 1.2, 1.2, h - 2.4), r, T.SHINE);
};
// 허리띠 공통: 3픽셀 이상 일정한 폭의 띠 + 앞 가운데 큰 금속 버클. 아래로 늘어진 술·자락은 두지 않는다(목걸이와 갈린다)
const belts: Record<string, Draw> = {
  // 천 띠: 사선 결과 무쇠 네모 버클
  belt_a: (p, m) => { band(p, m.s); for (let x = -9; x <= 9; x += 2.4) { if (Math.abs(x) < 3.6) continue; const [fx, fy] = front(x); p.tone(p.path([[fx - 0.8, fy + 1.2], [fx + 0.8, fy - 1.2]], 0.8), m.s, T.SHADE); } plate(p, Q.iron, 4.4, 6.4, 5.6); },
  // 가죽에 쇠판, 큰 고리 버클
  belt_b: (p, m) => { band(p, m.g); for (const x of [-8, -5, 5, 8]) { const [fx, fy] = front(x); p.fill(p.box(fx - 1.2, fy - 1.3, 2.4, 2.6, 0.5), m.m, { w: 1, gloss: 0.8 }); p.dot(fx - 0.4, fy - 0.6, m.m[T.SHINE]); } buckle(p, m.t, 4.4, 8, 6.6); },
  // 덩굴을 감은 띠: 잎은 띠 위에 두 장만, 가운데 보석 박은 둥근 쇠 걸쇠
  belt_c: (p, m) => { band(p, m.m); p.tone(p.stroke([[-10, 0.6], [-6, 4.4], [-3, 3.4]], 1.1), Q.vine, T.BASE); p.tone(p.stroke([[3, 3.4], [6, 4.4], [10, 0.6]], 1.1), Q.vine, T.BASE); leaf(p, Q.leaf, -6.4, 3.6, -9, 0.4, 1.6); leaf(p, Q.leaf, 6.4, 3.6, 9, 0.4, 1.6); plate(p, m.t, 4.4, 6, 5.4); gem(p, m.j, 0, 4.4, 1.4); },
  // 징 박은 띠와 별 새김 버클
  belt_d: (p, m) => { band(p, m.s); for (let x = -9; x <= 9; x += 2.2) { if (Math.abs(x) < 4) continue; const [fx, fy] = front(x); p.dot(fx, fy, m.m[T.SHINE]); } plate(p, m.m, 4.4, 7, 6); p.tone(p.star(0, 4.4, 2.4, 1, 4), m.j, T.LIGHT); },
  // 물약 병을 꽂은 띠
  belt_e: (p, m) => { band(p, m.s); for (const [x, r] of [[-7.4, Q.tomato], [7.4, Q.ice]] as [number, Ramp][]) { const [fx, fy] = front(x); p.fill(p.box(fx - 1.5, fy - 1.6, 3, 4.4, 1.3), r, { w: 1.4, gloss: 1 }); p.tone(p.box(fx - 1, fy - 2.6, 2, 1.2), Q.wood, T.LIGHT); } buckle(p, m.m, 4.4, 7.6, 6.2); gem(p, m.j, 0, 4.4, 1.2); },
};

/* ── 장화: 앞짝과 뒷짝 ── */
const bootPts = (h: number, toe: number): Pt[] => [[-3.4, -h], [2.6, -h], [2.4, 0], [4, 3.4], [7.6 + toe, 5], [8 + toe, 8.6], [-4, 8.6], [-4.4, 4], [-3.4, 0]];
const bootPair = (p: Pen, one: (q: Pen) => void): void => { one(p.sub(5, -2.4, 0.94)); over(p, (q) => one(q.sub(-2.4, 1.6))); };
const sole = (p: Pen, r: Ramp, toe = 0): void => { p.tone(p.poly([[-4.6, 8], [8.6 + toe, 8], [8.4 + toe, 9.8], [3.4, 9.8], [3.4, 9], [0, 9], [0, 9.8], [-4.6, 9.8]]), r, T.SHADE); };
const boots: Record<string, Draw> = {
  boots_a: (p, m) => bootPair(p, (q) => { q.fill(q.curve(bootPts(6, 0)), m.s, { w: 2.6 }); for (const y of [-4, -1.4, 1.4]) q.tone(q.path([[-3, y], [2, y + 0.8]], 0.9), m.s, T.SHADE); q.fill(q.box(-4, -7.4, 7, 2.6, 1), m.m, { w: 1.1 }); sole(q, m.s); }),
  boots_b: (p, m) => bootPair(p, (q) => { q.fill(q.curve(bootPts(9, 0)), m.m, { w: 2.4, gloss: 0.8 }); q.tone(q.path([[-3, -3], [2.4, -2.4]], 1), m.m, T.DEEP); q.tone(q.path([[-4, 1.6], [3, 1.6]], 1), m.m, T.DEEP); q.tone(q.path([[4.4, 4], [4, 8]], 1), m.m, T.DEEP); q.fill(q.box(-4.4, -10, 7.8, 2.6, 0.6), m.t, { w: 1.1 }); sole(q, m.t); q.dot(-1, -5, m.m[T.SHINE]); }),
  boots_c: (p, m) => bootPair(p, (q) => { q.fill(q.curve(bootPts(7, 0.4)), m.m, { w: 2.6 }); q.tone(q.stroke([[-2, -6], [-0.4, 0], [-2, 6]], 1), m.m, T.DEEP); q.tone(q.stroke([[0.8, -6], [1.4, 1], [4, 5]], 1), m.m, T.SHADE); for (const [x, y] of [[-4, 9], [0, 9.4], [4, 9.2], [8, 8.6]] as Pt[]) q.tone(q.path([[x, y - 1], [x + 1, y + 0.8]], 1.2), m.m, T.BASE); q.fill(q.stroke([[-4, -6.4], [0, -4.6], [3, -6.8]], 2), Q.vine, { w: 1 }); leaf(q, Q.leaf, -2, -6, -6, -9, 1.8); }),
  boots_d: (p, m) => bootPair(p, (q) => { q.fill(q.curve([[-3.4, -8], [2.6, -8], [2.2, 0], [4, 3], [8, 4], [10.4, 0.6], [10, 5.4], [8, 8.6], [-4, 8.6], [-4.4, 4], [-3.2, 0]]), m.s, { w: 2.6 }); q.fill(q.poly([[-4.6, -6], [-3.6, -10], [0, -8], [3, -10], [3, -6]]), m.m, { w: 1.2 }); sole(q, m.m); q.dot(-0.6, -2, m.j[T.SHINE]); q.tone(q.path([[-3.4, 2.4], [3, 2]], 1.1), m.m, T.LIGHT); gem(q, m.j, 0, 2.2, 1.1); }),
  boots_e: (p, m) => bootPair(p, (q) => { q.fill(q.curve(bootPts(9, 0)), m.s, { w: 2.6, gloss: 0.4 }); q.fill(q.poly([[-5.2, -10], [0, -8.6], [4.4, -10], [3.8, -5], [0, -3.6], [-4.4, -5]]), m.t, { w: 1.4, gloss: 1 }); q.tone(q.stroke([[2.4, 0], [4, 3.4], [7.4, 5]], 1.1), m.t, T.LIGHT); sole(q, m.t); gem(q, m.j, -0.4, -6.6, 1.3); }),
};

/* ── 방패 ── */
const heater: Pt[] = [[-8.6, -9], [0, -10.6], [8.6, -9], [8.8, 0], [5.6, 6.6], [0, 11], [-5.6, 6.6], [-8.8, 0]];
const shields: Record<string, Draw> = {
  shield_a: (p, m) => { p.fill(p.oval(0, 0, 10.6, 10.6), m.m, { w: 2, gloss: 0.8 }); p.fill(p.oval(0, 0, 8, 8), m.s, { w: 4 }); for (const a of [0, 60, 120]) { const c = Math.cos((a * Math.PI) / 180) * 7.4, s = Math.sin((a * Math.PI) / 180) * 7.4; p.tone(p.path([[-c, -s], [c, s]], 0.9), m.s, T.SHADE); } p.ball(0, 0, 3, 3, m.m, { gloss: 1 }); dots(p, m.m, [[-9, -3], [-3, -9.4], [5, -8.4], [8.4, 3], [-7, 6], [1, 9]]); },
  shield_b: (p, m) => { const s = p.poly([[-8, -11], [8, -11], [8, 8], [4, 11], [-4, 11], [-8, 8]]); p.fill(s, m.m, { w: 2.2, sharp: true, gloss: 0.6 }); for (const x of [-2.8, 2.6]) p.tone(p.box(x, -10, 0.9, 19), m.m, T.DEEP); for (const y of [-7.6, 4]) p.fill(p.box(-8, y, 16, 2.8), m.t, { w: 1.2, gloss: 0.8 }); p.ball(0, -1, 2.6, 2.6, m.t, { gloss: 1 }); dots(p, m.t, [[-6, -6.6], [5, -6.6], [-6, 5], [5, 5]]); },
  shield_c: (p, m) => { for (let i = 0; i < 10; i++) { const a = (i * 36 * Math.PI) / 180; p.tone(p.poly([[Math.cos(a) * 11, Math.sin(a) * 11.4], [Math.cos(a - 0.2) * 8, Math.sin(a - 0.2) * 8.6], [Math.cos(a + 0.2) * 8, Math.sin(a + 0.2) * 8.6]]), m.m, i > 4 ? T.SHINE : T.SHADE); } const s = p.curve([[0, -9.6], [6, -7.4], [8.4, 0], [6, 7], [0, 10], [-6, 7], [-8.4, 0], [-6, -7.4]]); p.fill(s, m.m, { w: 4 }); for (const x of [-4.4, 0, 4]) p.tone(p.stroke([[x, -7], [x + 1.4, 0], [x, 7]], 1.1), m.m, T.SHADE); p.tone(p.stroke([[-5.6, -5], [-4.6, 0]], 1), m.m, T.SHINE); p.fill(p.stroke([[-7, 4], [-1, 0], [3, 4], [7, -5]], 2.2), Q.vine, { w: 1.1 }); leaf(p, Q.leaf, 3, 1, 4, -5, 2); leaf(p, Q.leaf, -3, 2, -2, 7, 2); },
  shield_d: (p, m) => { const s = p.poly([[0, -11], [8.6, -4], [8.6, 4], [0, 11], [-8.6, 4], [-8.6, -4]]); p.fill(s, m.m, { w: 2.2, sharp: true, gloss: 1 }); p.tone(p.poly([[0, -7.4], [5.6, -2.8], [5.6, 2.8], [0, 7.4], [-5.6, 2.8], [-5.6, -2.8]]), m.j, T.SHADE); p.tone(p.poly([[0, -7.4], [-5.6, -2.8], [-5.6, 2.8], [0, 0]]), m.j, T.LIGHT); p.tone(p.poly([[0, 0], [-5.6, 2.8], [0, 7.4], [5.6, 2.8]]), m.j, T.BASE); p.tone(p.path([[-4.4, -1], [-1, -4.6]], 1.2), m.j, T.SHINE); dots(p, m.t, [[0, -9.4], [0, 9]]); },
  shield_e: (p, m) => { p.fill(p.curve(heater, 4), m.t, { w: 1.8, gloss: 1 }); const i = heater.map(([x, y]): Pt => [x * 0.78, y * 0.8]); p.fill(p.curve(i, 4), m.m, { w: 4 }); p.tone(shape.and(p.curve(i, 4), p.local((x, y) => (x > 0) !== (y > -0.6))), m.s, T.BASE); p.tone(shape.and(p.curve(i, 4), p.local((x, y) => x < -4 && y < -4)), m.m, T.LIGHT); p.fill(p.poly([[-4, 1.6], [-4.6, -4], [-2, -1.6], [0, -5], [2, -1.6], [4.6, -4], [4, 1.6]]), m.t, { w: 1.2, gloss: 1 }); gem(p, m.j, 0, 4.6, 1.6); },
};

/* ── 장신구 ── */
const cord = (p: Pen, r: Ramp): void => { p.tone(shape.sub(p.oval(0, -3, 8.4, 7.4), p.oval(0, -3.4, 7, 6.2), p.box(-5, 1, 10, 6)), r, T.BASE); p.tone(shape.and(p.slash(0, -3, 8.4, 180, 280, 1.3, 0.88), p.local(() => true)), r, T.LIGHT); p.ball(0, -10, 1.3, 1.3, r, { gloss: 1 }); };
const band2 = (p: Pen, r: Ramp, w = 2.6): void => { p.fill(shape.sub(p.oval(0, 3, 8, 7.4), p.oval(0, 3.4, 8 - w, 7.2 - w)), r, { w: 1.6, gloss: 1 }); };
const jewels: Record<string, Draw> = {
  amulet_a: (p, m) => { cord(p, m.g); p.fill(p.box(-2, 2, 4, 2.4, 1), m.m, { w: 1.1, gloss: 1 }); p.fill(p.curve([[0, 3], [3.2, 6], [2.4, 9.6], [0, 11], [-2.4, 9.6], [-3.2, 6]], 5), m.j, { w: 3, bounce: 0.5 }); p.tone(p.oval(-1, 6.6, 0.8, 1.2), m.j, T.SHINE); p.tone(p.stroke([[-3, 4], [0, 7], [3, 4]], 1), m.m, T.LIGHT); for (const x of [-6, 6]) p.ball(x, 1, 1.2, 1.2, m.m, { gloss: 1 }); },
  amulet_b: (p, m) => { cord(p, m.t); p.fill(p.oval(0, 6, 5, 5), m.m, { w: 1.5, gloss: 1 }); p.tone(p.oval(0, 6, 3.4, 3.4), m.j, T.SHADE); p.tone(p.star(0, 6, 3.6, 1.1, 4), m.j, T.SHINE); p.tone(p.slash(0, 6, 3.4, 190, 270, 1), m.j, T.LIGHT); },
  amulet_c: (p, m) => { cord(p, m.g); for (const x of [-6.4, -3.6, 3.6, 6.4]) p.ball(x, 2.4 - Math.abs(x) * 0.34, 1.2, 1.2, Q.wood); p.fill(p.poly([[-4, 2], [4, 2], [4.6, 8], [0, 11.4], [-4.6, 8]]), m.m, { w: 1.6 }); p.tone(p.path([[0, 3.4], [0, 9]], 1), m.m, T.DEEP); p.tone(p.path([[0, 7], [-2.4, 4.6]], 1), m.m, T.DEEP); p.tone(p.path([[0, 6], [2.4, 3.8]], 1), m.m, T.DEEP); leaf(p, Q.leaf, 0, 2, 4, -1.6, 1.4); },
  ring_a: (p, m) => { band2(p, m.m, 2.6); p.fill(p.poly([[-3.4, -5], [3.4, -5], [4, -2.6], [2, -0.6], [-2, -0.6], [-4, -2.6]]), m.m, { w: 1.2, gloss: 1 }); gem(p, m.j, 0, -3, 1.5); },
  ring_b: (p, m) => { band2(p, m.m, 2.2); p.fill(p.poly([[-4, -3], [-5, -6], [-2.4, -9.6], [2.4, -9.6], [5, -6], [4, -3], [0, -1]]), m.j, { w: 2.4, sharp: true, gloss: 1 }); p.tone(p.poly([[-2.4, -9.6], [2.4, -9.6], [1, -6.8], [-1.6, -6.8]]), m.j, T.SHINE); for (const x of [-4.4, 4.4]) p.ball(x, -2.6, 1.2, 1.2, m.m, { gloss: 1 }); },
  ring_c: (p, m) => { band2(p, m.m, 2.6); for (let i = 0; i < 9; i++) { const a = ((i * 40 + 20) * Math.PI) / 180; p.tone(p.path([[Math.cos(a) * 8, 3 + Math.sin(a) * 7.4], [Math.cos(a + 0.3) * 5.4, 3.4 + Math.sin(a + 0.3) * 4.8]], 1), m.m, T.DEEP); } leaf(p, Q.leaf, 0, -3, -6, -8, 2.4); leaf(p, Q.leaf, 0, -3, 6, -8.4, 2.4); p.ball(0, -4, 2.2, 2.2, m.j, { gloss: 1 }); },
};

export const ARMOR_SHAPES: Readonly<Record<string, Draw>> = { ...helms, ...armors, ...gloves, ...belts, ...boots, ...shields, ...jewels };

function finish(draw: (p: Pen) => void, glowC?: string, room = 22, ring?: number): PixelBuf {
  const probe = createBuf(40, 40);
  draw(new Pen(probe, { x: 20, y: 20 }));
  const q = bounds(probe)!, b = createBuf(24, 24);
  // 가운데로 옮긴다(정수 이동이라 대칭이 깨지지 않는다)
  const dx = Math.round(20 - (q.x + q.w / 2)), dy = Math.round(20 - (q.y + q.h / 2)), k = Math.min(1, room / Math.max(q.w, q.h));
  draw(new Pen(b, { x: 12 + dx * k, y: 12 + dy * k, s: k }));
  fillHoles(b);
  const m = (24 - room) / 2;
  for (let i = 0; i < 24; i++) for (let j = 0; j < m; j++) { setPx(b, i, j, 0); setPx(b, i, 23 - j, 0); setPx(b, j, i, 0); setPx(b, 23 - j, i, 0); }
  outline(b);
  // 세트: 반투명 후광 대신 불투명한 1픽셀 색 테를 한 겹 더 두른다
  if (ring !== undefined) return outline(b, { color: ring });
  return aura(b, glowC);
}
export function armorIcon(shapeId: string, palette: string): PixelBuf {
  const d = ARMOR_SHAPES[shapeId];
  if (!d) throw new Error(`방어구 모양 없음: ${shapeId}`);
  return finish((p) => d(p, armOf(palette)), MATS[palette]?.glow);
}

/* ── 세트 15벌 ── */

/** 세트 투구의 바탕: 둥근 머리, 볼 가리개, 이마 띠, 어두운 T자 눈구멍. 세트 소재는 이 위에 장식으로만 얹는다 */
const helmBase = (p: Pen, m: Ramp, t: Ramp): void => {
  const s = p.curve([[-7.6, 8], [-8, -1], [-6, -6.6], [0, -9.6], [6, -6.6], [8, -1], [7.6, 8], [4, 9.6], [2.6, 4.6], [-2.6, 4.6], [-4, 9.6]], 5);
  p.fill(s, m, { w: 4, gloss: 0.8 }); rightShade(p, s, m);
  p.flat(p.poly([[-5.4, -0.4], [5.4, -0.4], [5.4, 1.6], [1.2, 1.6], [1.2, 6.4], [-1.2, 6.4], [-1.2, 1.6], [-5.4, 1.6]]), M('ink'));
  p.fill(p.stroke([[-7.8, -2.4], [0, -3.4], [7.8, -2.4]], 1.6), t, { w: 1, gloss: 0.8 });
  p.tone(p.path([[-0.6, -9], [-0.6, -4.4]], 1), m, T.SHINE);
};
interface SetArt { m: Ramp; t: Ramp; s: Ramp; j: Ramp; /** 5×5 문장. o 밝은 칸, x 어두운 칸 */ mark: string[]; special?: Record<string, Draw> }
const SK = { T: Q.tomato };
const SETS: Readonly<Record<string, SetArt>> = {
  SET_T01: { m: EMBER, t: Q.darkIron, s: Q.darkLeather, j: Q.fire, mark: ['..o..', '.oo..', '.ooo.', 'ooxoo', '.ooo.'], special: { helm: (p, m) => {
    // 대장간 투구: 불씨 깃 장식과 이마 리벳
    flame(p, Q.fire, 0, -8.4, 2.2, 5.4, 0.6);
    helmBase(p, m.m, Q.darkIron);
    for (const x of [-5, 5]) { p.tone(p.oval(x, -2.8, 0.8, 0.8), Q.gold, T.LIGHT); }
    for (const f of [-1, 1]) p.dot(f * 3, 0.6, Q.fire[T.SHINE]);
  } } },
  SET_T02: { m: FROSTM, t: Q.clothWhite, s: Q.clothBlue, j: Q.ice, mark: ['o.o.o', '.ooo.', 'ooxoo', '.ooo.', 'o.o.o'], special: { helm: (p, m) => { p.fill(p.curve([[-7, 2], [-6, -8], [6, -8], [7, 2]], 4), m.s, { w: 3.6 }); p.fill(p.curve([[-9.6, 3], [-8, -1], [0, 0], [8, -1], [9.6, 3], [8, 7], [0, 8], [-8, 7]], 5), Q.clothWhite, { w: 2.6 }); for (const x of [-7, -3, 1, 5]) p.tone(p.oval(x, 5, 1.2, 1), Q.clothWhite, T.SHADE); p.ball(0, -9, 2.6, 2.4, Q.clothWhite); gem(p, Q.ice, 0, -2.4, 1.7); } } },
  SET_T03: { m: Q.sand, t: Q.gold, s: Q.clothWhite, j: Q.fire, mark: ['o.o.o', '.ooo.', 'ooooo', '.ooo.', 'o.o.o'], special: { helm: (p, m) => { p.fill(p.curve([[-7, 3], [-8, -4], [-3, -9], [4, -8.6], [8, -3], [7, 3]], 5), Q.clothWhite, { w: 3 }); for (const y of [-6, -2.6]) p.tone(p.stroke([[-7, y + 1], [0, y - 2], [7, y + 2]], 1.2), Q.sand, T.BASE); p.fill(p.poly([[-10, 2], [0, -0.4], [10, 2], [7, 5.6], [0, 4], [-7, 5.6]]), m.m, { w: 1.6 }); p.fill(p.curve([[4, 2], [8, 3], [10, 11], [6, 9]], 4), Q.clothWhite, { w: 1.8, bias: -0.1 }); p.ball(0, -2, 2, 2, Q.fire, { gloss: 1 }); } } },
  SET_T04: { m: Q.darkStone, t: Q.copper, s: Q.leather, j: Q.crystal, mark: ['..o..', '.ooo.', '.oxo.', '.oxo.', '..o..'], special: { helm: (p, m) => { p.fill(p.curve([[-8, 4], [-7, -5], [0, -8.4], [7, -5], [8, 4]], 5), Q.copper, { w: 4, gloss: 0.6 }); p.fill(p.box(-9.6, 3, 19.2, 3, 1.4), m.m, { w: 1.2 }); p.tone(p.path([[-5, -5], [-3, 2]], 1), Q.copper, T.SHADE); p.tone(p.path([[5, -5], [3, 2]], 1), Q.copper, T.SHADE); p.fill(p.oval(0, -2.6, 3.8, 3.8), m.m, { w: 1.2 }); p.ball(0, -2.6, 2.6, 2.6, Q.gold, { gloss: 1 }); p.flat(p.poly([[-2, -8], [0, -14], [2, -8]]), M('lemon')); }, shield: (p, m) => {
    // 연 방패: 위가 둥글고 아래가 뾰족. 구리 테, 돌 바탕, 아래 끝에 수정. 문장은 가운데(setPieceIcon이 찍는다)
    const out = p.curve([[0, -10.8], [6.6, -9.8], [8.8, -4], [7.2, 3], [0, 11.4], [-7.2, 3], [-8.8, -4], [-6.6, -9.8]], 4);
    p.fill(out, Q.copper, { w: 1.8, gloss: 1 });
    const inner = p.curve([[0, -8.6], [5, -7.8], [6.8, -3.4], [5.4, 2.4], [0, 8.6], [-5.4, 2.4], [-6.8, -3.4], [-5, -7.8]], 4);
    p.fill(inner, m.m, { w: 4, bias: -0.06 });
    for (const [x0, y0, x1, y1] of [[-5, -5, -3, 2], [4.4, -6, 5, 0]] as const) p.tone(p.path([[x0, y0], [x1, y1]], 0.8), m.m, T.SHADE);
    shard(p, Q.crystal, 0.4, 10.4, 1.8, 4.4); shard(p, Q.crystal, -2.6, 9.4, 1.2, 2.8, -0.6);
  } } },
  SET_T05: { m: VERDANT, t: Q.leather, s: Q.clothGreen, j: Q.leaf, mark: ['...oo', '.ooo.', '.oxo.', '.oo..', 'o....'], special: { helm: (p) => {
    // 가죽 투구 위에 얼음 수정 셋과 잎 장식
    helmBase(p, Q.leather, Q.gold);
    for (const [x, h, t] of [[-3.4, 4.4, -0.8], [0.4, 6, 0], [3.8, 4, 0.8]] as const) shard(p, Q.ice, x, -7.4, 1.5, h, t);
    leaf(p, Q.leaf, -7, -1.6, -11, -5, 1.8); leaf(p, Q.leaf, 7, -1.6, 11, -5, 1.8);
  } } },
  SET_T06: { m: Q.bronze, t: Q.darkIron, s: Q.leather, j: Q.ice, mark: ['o.o.o', '.ooo.', 'oo.oo', '.ooo.', 'o.o.o'], special: { helm: (p) => {
    // 청동 투구 + 오른눈의 둥근 렌즈(외눈 안경)
    helmBase(p, Q.bronze, Q.darkIron);
    p.fill(p.ring(3, 0.6, 2.2, 3.6), Q.darkIron, { w: 1, gloss: 1 }); p.ball(3, 0.6, 2.2, 2.2, Q.ice, { gloss: 1 }); p.dot(2.2, -0.2, Q.ice[T.SHINE]);
    p.tone(p.stroke([[6.4, 1.6], [8.6, 4], [8, 8]], 0.8), Q.darkIron, T.BASE);
  } } },
  SET_T07: { m: Q.darkIron, t: Q.gold, s: Q.clothBlack, j: SK.T, mark: ['..o..', '.ooo.', 'ooxoo', '.ooo.', '..o..'], special: { shield: (p) => { p.fill(p.oval(0, 0, 10.8, 10.8), Q.darkIron, { w: 1.8, gloss: 1 }); const cols = [Q.tomato, Q.clothPurple, Q.gold, Q.clothBlue, Q.tomato, Q.clothPurple, Q.leaf, Q.clothBlue]; cols.forEach((r, i) => { const a = (i * Math.PI) / 4; p.tone(p.local(shape.sector(0, 0, 3.4, 8.6, a + 0.08, a + Math.PI / 4 - 0.08)), r, i > 3 ? T.LIGHT : T.BASE); }); p.ball(0, 0, 2.6, 2.6, Q.gold, { gloss: 1 }); p.flat(p.path([[2, -10], [4, -5], [2.4, -2], [6, 2]], 1.1), M('ink')); p.tone(p.poly([[7, 5], [11, 6], [6, 11]]), Q.darkIron, T.DEEP); }, helm: (p, m) => { helms.helm_d(p, { ...m, s: Q.clothBlack, m: Q.gold, j: SK.T }); } } },
  SET_T08: { m: Q.clothWhite, t: Q.copper, s: Q.clothTeal, j: Q.tomato, mark: ['..o..', '.oxo.', 'ooooo', '.oxo.', '..o..'] },
  SET_T09: { m: Q.copper, t: Q.bronze, s: Q.clothTeal, j: Q.crystal, mark: ['.ooo.', 'ooooo', 'oxoxo', 'oxoxo', '.ooo.'], special: { helm: (p) => { p.fill(p.oval(0, -1, 8.6, 8.8), Q.copper, { w: 4, gloss: 1 }); p.fill(p.box(-9.6, 5.4, 19.2, 4, 1.4), Q.bronze, { w: 1.4 }); p.fill(p.oval(0, -0.6, 5.2, 5.2), Q.bronze, { w: 1.2 }); p.ball(0, -0.6, 3.8, 3.8, Q.water, { gloss: 1 }); p.tone(p.box(-0.5, -4.4, 1, 7.6), Q.bronze, T.LIGHT); p.tone(p.box(-3.8, -1, 7.6, 1), Q.bronze, T.LIGHT); for (const f of [-1, 1]) p.fill(p.oval(f * 8.6, -0.6, 1.8, 2.8), Q.bronze, { w: 1 }); dots(p, Q.bronze, [[-7, 7], [-2, 7.4], [3, 7.4], [7, 7]]); p.fill(p.box(-2, -11.4, 4, 2.6, 1), Q.bronze, { w: 1 }); }, shield: (p) => { const s = p.curve([[0, 10], [-8, 6], [-11, -2], [-7, -8.6], [0, -10.4], [7, -8.6], [11, -2], [8, 6]], 5); p.fill(s, Q.crystal, { w: 4 }); for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) { p.tone(shape.and(s, p.stroke([[0, 9], [x * 0.8, 0], [x, -10]], 1)), Q.crystal, T.SHADE); } p.tone(shape.and(s, p.slash(0, 0, 10.6, 195, 300, 1.6)), Q.crystal, T.SHINE); p.fill(p.poly([[-4, 8], [4, 8], [3, 11.4], [-3, 11.4]]), Q.copper, { w: 1.1 }); p.ball(0, 3, 2.2, 2.2, Q.clothWhite, { gloss: 1 }); } } },
  SET_T10: { m: STORMM, t: Q.copper, s: Q.clothPurple, j: Q.lightning, mark: ['..oo.', '.oo..', '.ooo.', '..oo.', '.o...'], special: { helm: (p, m) => { p.fill(p.curve([[-6, 3], [-5, -4], [5, -4], [6, 3]], 4), m.s, { w: 3 }); p.fill(p.curve([[-11, 6], [-6, 2], [6, 2], [11, 6], [6, 8], [-6, 8]], 5), m.s, { w: 2 }); p.tone(p.box(-5.6, 1, 11.2, 1.8), Q.copper, T.LIGHT); p.fill(p.box(-0.9, -11, 1.8, 8), Q.copper, { w: 1 }); p.ball(0, -11, 1.8, 1.8, Q.gold, { gloss: 1 }); bolt(p, Q.lightning, [[2, -10], [5, -8], [4, -6], [8, -4]], 1); } } },
  SET_T11: { m: BONEM, t: Q.darkIron, s: Q.clothBlack, j: Q.ice, mark: ['.ooo.', 'ooooo', 'oxoxo', 'ooooo', 'ooooo'] },
  SET_T12: { m: Q.obsidian, t: Q.iron, s: Q.clothPurple, j: Q.crystal, mark: ['o...o', '.o.o.', '..o..', '.o...', 'o....'], special: { helm: (p) => { for (const f of [-1, 1]) { const s = p.curve([[f * 0.9, -9], [f * 7, -8], [f * 8.6, 0], [f * 6, 8], [f * 0.9, 10.4]], 4); p.fill(s, f < 0 ? Q.bone : Q.obsidian, { w: 3 }); p.flat(p.poly([[f * 1.8, -1], [f * 6, -3.4], [f * 6, 0], [f * 3, 1.4]]), M('ink')); p.dot(f * 4, -1, f < 0 ? M('rose4') : M('teal4')); } p.tone(p.path([[0, -9], [-0.6, -3], [0.8, 1], [0, 9]], 1), Q.crystal, T.LIGHT); p.flat(p.path([[-3.6, 5], [0, 6], [3.6, 5]], 1), M('ink')); } } },
  SET_T13: { m: Q.leather, t: Q.gold, s: Q.clothBlue, j: Q.lightning, mark: ['ooooo', 'oxxxo', 'ooooo', 'oxxxo', 'ooooo'], special: { helm: (p, m) => { helms.helm_d(p, { ...m, s: Q.clothBlue, m: Q.gold }); p.fill(p.ring(-2.6, 2.6, 1.8, 3.2), Q.gold, { w: 1 }); p.fill(p.ring(3.4, 2.6, 1.8, 3.2), Q.gold, { w: 1 }); p.tone(p.oval(-2.6, 2.6, 1.8, 1.8), Q.ice, T.SHINE); p.tone(p.oval(3.4, 2.6, 1.8, 1.8), Q.ice, T.LIGHT); } } },
  SET_T14: { m: STORMM, t: Q.gold, s: Q.clothPurple, j: Q.gold, mark: ['..o..', '..o..', 'ooooo', '.ooo.', '.o.o.'], special: { helm: (p, m) => { p.fill(p.poly([[-8, 7], [-3, -6], [1, -12], [4, -9], [4, -5], [8, 7]]), m.s, { w: 3.6 }); p.fill(p.curve([[-11, 8], [-8, 5], [0, 4.4], [8, 5], [11, 8], [6, 10.6], [-6, 10.6]], 5), m.s, { w: 2 }); p.tone(p.stroke([[-7.6, 5], [0, 7.4], [7.6, 5]], 1.4), Q.gold, T.LIGHT); for (const [x, y, s] of [[-2, 0, 2], [3, 2, 1.5], [1, -6, 1.4]] as const) { p.tone(p.star(x, y, s * 1.4, s * 0.5, 4), Q.gold, T.SHINE); } p.tone(p.path([[-2, 0], [1, -6]], 0.7), Q.gold, T.BASE); p.tone(p.path([[-2, 0], [3, 2]], 0.7), Q.gold, T.BASE); } } },
  SET_T15: { m: Q.ice, t: Q.leather, s: Q.clothWhite, j: Q.poison, mark: ['..o..', '..o..', '.ooo.', 'oxxxo', '.ooo.'], special: { helm: (p) => { p.fill(p.stroke([[-11, -3], [0, -7], [11, -3]], 3), Q.leather, { w: 1.4 }); p.fill(p.box(-10, -4, 20, 9.6, 4), Q.leather, { w: 1.8 }); for (const f of [-1, 1]) { p.fill(p.oval(f * 4.6, 0.8, 4.4, 4.2), Q.copper, { w: 1.2, gloss: 1 }); p.ball(f * 4.6, 0.8, 3, 2.9, Q.poison, { gloss: 1 }); p.tone(p.oval(f * 4.6 - 1, 0, 1, 0.8), Q.poison, T.SHINE); } for (const [x, y] of [[-3.6, 2.4], [5.6, -0.6]] as Pt[]) p.tone(p.path([[x - 1, y], [x + 1.6, y - 1]], 0.8), Q.clothWhite, T.LIGHT); flame(p, Q.poison, 0, -7, 1.6, 4, 0.4); } } },
};
/** 세트 표시: 불투명한 1픽셀 초록 테 */
const SET_RING = QUALITY_INK.set.ring;
/** 부위별 문장 자리(왼쪽 위 픽셀) */
const MARK_AT: Readonly<Record<string, Pt>> = { helm: [10, 5], armor: [9, 9], gloves: [4, 9], belt: [10, 10], boots: [7, 9], shield: [10, 9] };

export function setPieceIcon(setId: string, pieceId: string, baseShape: string): PixelBuf {
  const art = SETS[setId], slot = pieceId.split('_').pop()!, shapeId = slot in MARK_AT && !baseShape.startsWith(slot) ? `${slot}_a` : baseShape;
  if (!art) return armorIcon(baseShape, 'verdant');
  const mat: Arm = { m: art.m, t: art.t, g: art.s, s: art.s, j: art.j };
  const sp = art.special?.[slot];
  const b = finish((p) => (sp ?? ARMOR_SHAPES[shapeId])(p, mat), undefined, 19, SET_RING);
  if (!sp || (slot === 'shield' && setId === 'SET_T04')) {
    const pos = sp ? [9, 9] : MARK_AT[slot] ?? [10, 10], hi = art.j[T.SHINE], lo = art.j[T.SHADE], bg = shiftColor(art.s[T.SHADE], { l: -0.06 });
    // 문장을 어두운 바탕 위에 새겨 어느 재질에서도 읽히게 한다
    const plate = createBuf(7, 7);
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) if (!((x === 0 || x === 6) && (y === 0 || y === 6))) setPx(plate, x, y, x === 0 || y === 0 || x === 6 || y === 6 ? art.t[T.BASE] : bg);
    for (const x of [1, 2, 3, 4]) setPx(plate, x, 0, art.t[T.LIGHT]);
    blit(plate, ascii(art.mark, { o: hi, x: lo }), 1, 1);
    blit(b, plate, pos[0] - 1, pos[1] - 1, { mode: 'atop' });
  }
  // 장비 칸 20색: 세트 핍 몫(4색)을 남긴다
  return qualityPip(limitOpaque(b, 16), 'set');
}
