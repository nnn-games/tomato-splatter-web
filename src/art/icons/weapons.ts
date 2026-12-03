// 무기 아이콘(24×24): 왼쪽 아래 손잡이에서 오른쪽 위로 뻗는다. 유형 6 × 계통 5의 실루엣과 재질, 고유 30종의 전용 장식.
import { blit, boxed, bounds, cloneBuf, createBuf, getPx, mix, outline, rampFrom, setPx, shape, sparkle, type PixelBuf, type Pt, type Ramp, type Shape } from '../core';
import { aura, BONEM, EMBER, FROSTM, MATS, matOf, ROYAL, STEEL, STORMM, VERDANT, type Mat } from './materials';
import { bolt, drop, flame, leaf, shard } from './motifParts';
import { fillHoles, limitColors, M, Pen, RAMPS as Q, T } from './pen';
import { QUALITY_INK, qualityMark } from './qualityMark';

type Draw = (p: Pen, m: Mat) => void;
/** [y, 왼폭, 오른폭]. y는 위로 갈수록 작다 */
type Prof = readonly (readonly [number, number, number?])[];
const at = (pr: Prof, y: number): [number, number] => {
  const q = pr[0][0] > pr[pr.length - 1][0] ? [...pr].reverse() : pr;
  if (y < q[0][0] || y > q[q.length - 1][0]) return [-1, -1];
  for (let i = 1; i < q.length; i++) if (y <= q[i][0]) { const a = q[i - 1], c = q[i], t = c[0] === a[0] ? 1 : (y - a[0]) / (c[0] - a[0]); return [a[1] + (c[1] - a[1]) * t, (a[2] ?? a[1]) + ((c[2] ?? c[1]) - (a[2] ?? a[1])) * t]; }
  return [-1, -1];
};
const prof = (p: Pen, pr: Prof, off: (y: number) => number = () => 0): Shape => {
  const ys = pr.map((v) => v[0]);
  return p.local(boxed((x, y) => { const [l, r] = at(pr, y), o = off(y); return l >= 0 && x - o >= -l - 0.01 && x - o <= r + 0.01; }, -9, Math.min(...ys), 9, Math.max(...ys)));
};
/** 날: 왼쪽 위 면이 밝고 오른 면이 어둡다. 왼 모서리는 광택, 가운데는 홈 또는 능선 */
function edge(p: Pen, pr: Prof, r: Ramp, o: { core?: 'fuller' | 'ridge' | 'none'; coreRamp?: Ramp; off?: (y: number) => number; coreTo?: number } = {}): void {
  const s = prof(p, pr, o.off), off = o.off ?? (() => 0);
  const side = (f: (x: number, l: number, rr: number, y: number) => boolean): Shape => shape.and(s, p.local((x, y) => { const [l, rr] = at(pr, y); return f(x - off(y), l, rr, y); }));
  p.tone(s, r, T.BASE);
  p.tone(side((x) => x < -0.3), r, T.LIGHT);
  p.tone(side((x, _l, rr) => x > Math.max(0.6, rr - 0.95)), r, T.SHADE);
  p.tone(side((x, l) => l > 1 && x < -l + 0.75), r, T.SHINE);
  if (o.core === 'fuller') p.tone(side((x, l, _rr, y) => l > 1.3 && Math.abs(x) < 0.4 && y < 3 && y > (o.coreTo ?? -8)), o.coreRamp ?? r, o.coreRamp ? T.LIGHT : T.SHADE);
  if (o.core === 'ridge') p.tone(side((x, l) => l > 0.6 && Math.abs(x) < 0.4), o.coreRamp ?? r, o.coreRamp ? T.LIGHT : T.SHINE);
}
function grip(p: Pen, m: Mat, y0: number, y1: number, w = 1.25, r: Ramp = m.g): void {
  const s = p.box(-w, y0, w * 2, y1 - y0);
  p.tone(s, r, T.BASE);
  p.tone(shape.and(s, p.local((x) => x < -0.3)), r, T.LIGHT);
  p.tone(shape.and(s, p.local((x, y) => Math.floor((y - y0 + x * 0.5) / 1.42) % 2 === 1)), r, T.SHADE);
}
const haft = (p: Pen, r: Ramp, y0: number, y1: number, w = 1.2): void => {
  const s = p.box(-w, y0, w * 2, y1 - y0);
  p.tone(s, r, T.BASE); p.tone(shape.and(s, p.local((x) => x < -0.3)), r, T.LIGHT); p.tone(shape.and(s, p.local((x) => x > 0.6)), r, T.SHADE);
};
const guard = (p: Pen, r: Ramp, w: number, y: number, h = 1.5, droop = 0): void => { p.fill(p.poly([[-w, y + droop], [-w * 0.5, y], [w * 0.5, y], [w, y + droop], [w, y + h + droop], [w * 0.4, y + h + 0.4], [-w * 0.4, y + h + 0.4], [-w, y + h + droop]]), r, { w: 1.2, gloss: 0.8 }); };
const knob = (p: Pen, r: Ramp, y: number, s: number): void => { p.ball(0, y, s, s, r, { gloss: 1 }); };
const gem = (p: Pen, r: Ramp, x: number, y: number, s = 1.5): void => { p.tone(p.poly([[x, y - s * 1.2], [x + s, y], [x, y + s * 1.2], [x - s, y]]), r, T.BASE); p.tone(p.poly([[x, y - s * 1.2], [x, y], [x - s, y]]), r, T.SHINE); };
const rivet = (p: Pen, r: Ramp, x: number, y: number): void => { p.dot(x, y, r[T.SHINE]); };
/** 도끼머리: 왼쪽(화면 왼쪽 위)으로 날이 선다. 날 끝 한 줄이 밝다 */
function axeHead(p: Pen, pts: readonly Pt[], r: Ramp, cut: Shape, curve = true): void {
  const s = curve ? p.curve(pts, 5) : p.poly(pts);
  p.fill(s, r, { w: 2.2, sharp: true, gloss: 0.4 });
  p.tone(shape.and(s, cut), r, T.SHINE);
}
/** 날 끝 띠: x가 왼쪽 경계에서 w 안쪽 */
const arcCut = (p: Pen, cx: number, cy: number, rx: number, ry: number, w = 1): Shape => shape.sub(p.local(() => true), p.oval(cx, cy, rx - w, ry - w));

/* ── 유형 × 계통 ── */

export const WEAPON_SHAPES: Readonly<Record<string, Draw>> = {
  sword_a: (p, m) => { edge(p, [[5, 1.9], [0, 2.1], [-7, 2.6], [-10, 2.4], [-14.4, 0]], m.m, { core: 'ridge' }); grip(p, m, 6, 12); guard(p, m.t, 4.2, 4.4); knob(p, m.t, 13, 1.6); },
  sword_b: (p, m) => { edge(p, [[5, 2.9], [-10.6, 2.9], [-14.2, 0.2]], m.m, { core: 'fuller' }); grip(p, m, 6.4, 12); guard(p, m.t, 6.4, 4, 2, 1.2); knob(p, m.t, 13, 2.1); rivet(p, m.t, 0, 5); },
  sword_c: (p, m) => {
    edge(p, [[5, 1.7], [1.6, 1.7], [0.6, 4.4, 1.7], [-1.4, 1.8], [-3, 1.8], [-4, 1.8, 4.4], [-6, 1.8], [-7.4, 1.8], [-8.4, 4, 1.8], [-10.2, 1.7], [-14.6, 0]], m.m, { core: 'none' });
    grip(p, m, 6, 12); for (const f of [-1, 1]) p.fill(p.poly([[0, 4.2], [f * 6, 2], [f * 3, 6.4], [0, 6]]), m.t, { w: 1.2 }); knob(p, m.j, 13, 1.5);
  },
  sword_d: (p, m) => { edge(p, [[5, 2], [0, 2.5], [-9, 2.2], [-14.4, 0]], m.m, { core: 'ridge', coreRamp: m.j, off: (y) => Math.sin(y * 0.75) * 0.9 }); grip(p, m, 6.6, 12); p.fill(shape.sub(p.oval(0, 2.6, 5.4, 4.2), p.oval(0, 0.6, 4.6, 3.6)), m.t, { w: 1.2 }); gem(p, m.j, 0, 5.4, 1.6); knob(p, m.t, 13, 1.5); },
  sword_e: (p, m) => {
    edge(p, [[4, 1.8], [2, 2.9], [-1, 2], [-8, 2.4], [-10.4, 3.4], [-14.6, 0]], m.m, { core: 'fuller', coreRamp: m.t, coreTo: -10 }); grip(p, m, 6.4, 11.6);
    for (const f of [-1, 1]) p.fill(p.poly([[0, 3.6], [f * 3, 4.4], [f * 6.6, 1], [f * 6, 5], [f * 3, 7], [0, 6.6]]), m.t, { w: 1.3, gloss: 1 }); gem(p, m.j, 0, 5.2, 1.5); knob(p, m.t, 12.8, 1.9); p.dot(0, 12.8, m.j[T.LIGHT]);
  },

  great_a: (p, m) => { edge(p, [[4.6, 2.6], [2, 3.3], [-9.6, 3.3], [-14.6, 0]], m.m, { core: 'fuller' }); grip(p, m, 5.8, 13, 1.3); guard(p, m.t, 5.6, 4.2, 1.6); knob(p, m.t, 14, 1.5); },
  great_b: (p, m) => { edge(p, [[4.4, 2.6], [3, 4.4], [-11.4, 4.4], [-13.4, 1.6]], m.m, { core: 'fuller', coreTo: -9 }); p.tone(p.box(-4.4, -2.6, 8.8, 0.9), m.m, T.SHADE); grip(p, m, 6, 12.6, 1.4); guard(p, m.t, 6.6, 4, 2.2); knob(p, m.t, 13.6, 1.9); },
  great_c: (p, m) => {
    edge(p, [[4.6, 2.2], [3, 2.6], [2, 4.8, 2.6], [0, 2.7], [-1, 2.7, 4.8], [-3, 2.8], [-4, 4.8, 2.8], [-6, 2.8], [-7, 2.8, 4.6], [-9, 2.7], [-14.6, 0]], m.m, { core: 'fuller' });
    grip(p, m, 5.8, 13, 1.3); for (const f of [-1, 1]) p.fill(p.poly([[0, 4.2], [f * 7, 5.6], [f * 4, 3.4], [f * 6, 1], [f * 1.4, 4]]), m.t, { w: 1.2 }); p.fill(p.poly([[-1.8, 12.6], [1.8, 12.6], [0, 15]]), m.t, { w: 1 });
  },
  great_d: (p, m) => { edge(p, [[4.6, 2.6], [0, 3.4], [-9, 3], [-14.6, 0]], m.m, { core: 'ridge', coreRamp: m.j, off: (y) => Math.sin(y * 0.62) * 1.2 }); grip(p, m, 6, 13, 1.3); for (const f of [-1, 1]) p.fill(p.stroke([[0, 5], [f * 4, 6], [f * 6.6, 2]], 2.2, 1.2), m.t, { w: 1.2 }); gem(p, m.j, 0, 5, 1.7); knob(p, m.j, 14, 1.5); },
  great_e: (p, m) => {
    edge(p, [[4, 2.2], [1.6, 4.4], [-0.6, 3], [-9, 3.6], [-11, 4.6], [-12, 3.4], [-14.6, 0]], m.m, { core: 'fuller', coreRamp: m.t, coreTo: -11 }); grip(p, m, 6, 12.6, 1.4);
    for (const f of [-1, 1]) p.fill(p.poly([[0, 3.2], [f * 4, 3.6], [f * 8, -0.4], [f * 7, 4.4], [f * 4, 7], [0, 6.6]]), m.t, { w: 1.4, gloss: 1 }); gem(p, m.j, 0, 5, 1.9); knob(p, m.t, 13.6, 1.9);
  },

  axe_a: (p, m) => { haft(p, Q.wood, -11, 13.6); axeHead(p, [[1.4, -10], [-3, -11], [-7, -12.4], [-7.6, -8], [-7, -3.4], [-3, -5.4], [1.4, -5.4]], m.m, p.box(-9, -14, 2.4, 12)); grip(p, m, 8.6, 13.6, 1.3); },
  axe_b: (p, m) => { haft(p, Q.wood, -12, 13.6, 1.3); axeHead(p, [[3.4, -11], [-2, -11.6], [-8.2, -13.2], [-8.2, -2], [-2, -4.4], [3.4, -4.6]], m.m, p.box(-10, -14, 2.8, 14), false); p.tone(p.box(-2, -11, 1.2, 6.6), m.m, T.SHADE); grip(p, m, 8.4, 13.6, 1.4); rivet(p, m.t, 0.6, -8); },
  axe_c: (p, m) => { haft(p, Q.darkLeather, -11, 13.6); axeHead(p, [[1.4, -10], [-3, -11.4], [-8, -10.4], [-9.4, -5], [-8, 1.4], [-6.8, -3.6], [-4, -6], [1.4, -6]], m.m, arcCut(p, -2, -5, 8, 7.4, 1.1)); p.fill(p.poly([[1, -10], [6, -11.6], [2, -7]]), m.m, { w: 1.2 }); grip(p, m, 8.6, 13.6, 1.3); },
  axe_d: (p, m) => { haft(p, Q.darkIron, -12.4, 13.6); axeHead(p, [[1, -9.6], [-2, -10], [-5, -14], [-8.6, -8], [-7.6, -2], [-5, 0.4], [-4, -4], [1, -5.6]], m.m, arcCut(p, -1.6, -7, 7.2, 8, 1.2)); gem(p, m.j, -2.4, -7.4, 1.7); p.fill(p.poly([[-1.2, -12], [0, -15], [1.2, -12]]), m.t, { w: 1 }); grip(p, m, 8.6, 13.6, 1.3); },
  axe_e: (p, m) => { haft(p, m.g, -12, 12.6); axeHead(p, [[1.4, -10], [-3, -10.6], [-6, -13.4], [-9.4, -8], [-8.6, -1], [-6, 1.6], [-4.6, -3], [1.4, -5.2]], m.m, arcCut(p, -1.6, -6.4, 8, 8.2, 1.2)); p.tone(p.stroke([[-2, -8.4], [-5, -8.4], [-6, -5]], 1), m.t, T.LIGHT); p.fill(p.poly([[1, -10], [6.4, -8], [1, -5.6]]), m.t, { w: 1.3 }); gem(p, m.j, 0, -7.8, 1.4); knob(p, m.t, 13, 1.8); },

  gaxe_a: (p, m) => { haft(p, Q.wood, -13, 14.4, 1.3); axeHead(p, [[1.6, -11], [-3, -11.6], [-8, -14], [-10, -8], [-9.6, -1], [-7, 2.4], [-5, -3], [1.6, -5.4]], m.m, arcCut(p, -1.4, -6, 9, 9.4, 1.2)); grip(p, m, 5, 13.6, 1.4); rivet(p, m.t, -2, -8); },
  gaxe_b: (p, m) => { haft(p, Q.wood, -13.6, 14.4, 1.4); for (const f of [1, -1]) { const s = p.poly([[f * 1, -11.4], [f * 5, -12], [f * 9, -14], [f * 9, -1.4], [f * 5, -4], [f * 1, -4.6]]); p.fill(s, m.m, { w: 2.2, sharp: true, gloss: 0.4 }); p.tone(shape.and(s, p.local((x) => f * x > 7.8)), m.m, f < 0 ? T.SHINE : T.LIGHT); } p.fill(p.box(-2.2, -12, 4.4, 8), m.t, { w: 1.3 }); rivet(p, m.t, 0, -10); rivet(p, m.t, 0, -6); grip(p, m, 6, 13.6, 1.5); },
  gaxe_c: (p, m) => { haft(p, Q.darkLeather, -13, 14.4, 1.3); axeHead(p, [[1.6, -11], [-3, -13], [-9, -11.6], [-11, -5], [-8, 3.4], [-7.4, -2], [-4.6, -5.6], [1.6, -6]], m.m, arcCut(p, -2, -5, 9, 8.6, 1.2)); for (const [x, y] of [[-10, -8], [-10.4, -3]] as Pt[]) p.tone(p.poly([[x + 1.6, y - 1.4], [x - 1.8, y + 0.4], [x + 1.6, y + 1.6]]), m.m, T.LIGHT); p.fill(p.poly([[1, -11.6], [7, -13], [3.6, -9], [6.4, -5], [1, -6.6]]), m.m, { w: 1.3 }); grip(p, m, 6, 13.6, 1.4); },
  gaxe_d: (p, m) => { haft(p, Q.darkIron, -13, 14.4, 1.3); for (const f of [1, -1]) { const s = p.curve([[f, -10], [f * 4, -10.6], [f * 7.6, -14], [f * 10, -8], [f * 7.6, -1.6], [f * 4, -5], [f, -5.6]], 5); p.fill(s, m.m, { w: 2, sharp: true, gloss: 0.4 }); p.tone(shape.sub(s, p.oval(0, -7.8, 8.6, 8.6)), m.m, f < 0 ? T.SHINE : T.LIGHT); } p.ball(0, -7.8, 2.6, 2.6, m.j, { gloss: 1 }); p.fill(p.poly([[-1.4, -12], [0, -15.2], [1.4, -12]]), m.t, { w: 1 }); grip(p, m, 6, 13.6, 1.4); },
  gaxe_e: (p, m) => { haft(p, m.g, -12, 13.6, 1.3); for (const f of [1, -1]) { const s = p.curve([[f, -9.6], [f * 4, -10], [f * 6, -13.4], [f * 10.4, -9], [f * 9.6, -2], [f * 6, 1], [f * 4.4, -4], [f, -5]], 5); p.fill(s, m.m, { w: 2.2, sharp: true, gloss: 0.4 }); p.tone(shape.sub(s, p.oval(0, -6.4, 9, 9)), m.m, f < 0 ? T.SHINE : T.LIGHT); p.tone(p.stroke([[f * 3, -7], [f * 6, -8], [f * 6.4, -5]], 1), m.t, T.LIGHT); } p.fill(p.poly([[-3, -10], [-3.6, -14], [-1.4, -12], [0, -15], [1.4, -12], [3.6, -14], [3, -10]]), m.t, { w: 1.2, gloss: 1 }); gem(p, m.j, 0, -7.2, 1.9); grip(p, m, 6, 12.6, 1.4); knob(p, m.t, 13.6, 1.7); },

  mace_a: (p, m) => { p.fill(p.poly([[-1.2, 12], [1.2, 12], [1.8, 1], [3.6, -3], [4, -11], [2.4, -13.4], [-2.4, -13.4], [-4, -11], [-3.6, -3], [-1.8, 1]]), Q.wood, { w: 2.4 }); for (const y of [-9.8, -5]) p.fill(p.box(-4.2, y, 8.4, 1.9, 0.6), m.m, { w: 1.1, gloss: 0.8 }); grip(p, m, 6, 13.4, 1.4); },
  mace_b: (p, m) => { haft(p, Q.wood, -6, 13.6, 1.3); p.fill(p.poly([[-6, -12.6], [6, -12.6], [7.4, -10], [7.4, -6], [6, -3.4], [-6, -3.4], [-7.4, -6], [-7.4, -10]]), m.m, { w: 2.4, sharp: true, gloss: 0.6 }); p.fill(p.box(-2.2, -13, 4.4, 10), m.t, { w: 1.3 }); rivet(p, m.t, 0, -11); grip(p, m, 8, 13.6, 1.4); },
  mace_c: (p, m) => { haft(p, Q.darkLeather, -4, 13.6, 1.2); for (let i = 0; i < 9; i++) { const a = ((i * 40 - 90) * Math.PI) / 180; p.tone(p.poly([[Math.cos(a) * 8.4, -8 + Math.sin(a) * 8.4], [Math.cos(a - 0.36) * 4.4, -8 + Math.sin(a - 0.36) * 4.4], [Math.cos(a + 0.36) * 4.4, -8 + Math.sin(a + 0.36) * 4.4]]), m.m, i > 4 || i === 0 ? T.SHINE : T.SHADE); } { const [x, y] = p.p(0, -8); new Pen(p.b, { x, y }).ball(0, 0, 4.9, 4.9, m.m, { bounce: 0.4, gloss: 0.8 }); } grip(p, m, 8, 13.6, 1.3); knob(p, m.t, 14, 1.3); },
  mace_d: (p, m) => { haft(p, Q.darkIron, -5, 13.6, 1.2); for (const f of [-1, 1]) p.fill(p.poly([[f * 1.6, -13.4], [f * 5.8, -10.4], [f * 6.4, -6.6], [f * 1.6, -3.4], [f * 3, -8.4]]), m.m, { w: 1.4, sharp: true }); p.ball(0, -8.6, 3, 3.2, m.j, { gloss: 1 }); p.fill(p.box(-2.6, -4, 5.2, 2, 0.8), m.t, { w: 1.1 }); grip(p, m, 7, 13.6, 1.3); knob(p, m.j, 14, 1.3); },
  mace_e: (p, m) => { haft(p, m.t, -5, 12.6, 1.2); p.fill(p.curve([[0, -13], [4.4, -11.4], [5.2, -7.6], [3, -4], [0, -3], [-3, -4], [-5.2, -7.6], [-4.4, -11.4]], 5), m.m, { w: 3.4, gloss: 0.8 }); p.tone(p.stroke([[0, -13], [-3, -8], [0, -3.4]], 0.9), m.t, T.LIGHT); p.tone(p.stroke([[0, -13], [3, -8], [0, -3.4]], 0.9), m.t, T.BASE); p.fill(p.poly([[-2.6, -12], [-3, -15], [-1, -13.6], [0, -15.6], [1, -13.6], [3, -15], [2.6, -12]]), m.t, { w: 1.1 }); p.fill(p.poly([[-3.4, -3.4], [3.4, -3.4], [1.6, -1], [-1.6, -1]]), m.t, { w: 1.1 }); grip(p, m, 6, 12, 1.3); knob(p, m.t, 13, 1.8); },

  maul_a: (p, m) => { haft(p, Q.wood, -5, 14.4, 1.3); p.fill(p.poly([[-8.6, -12.4], [8.6, -12.4], [9.4, -8], [8.6, -3.4], [-8.6, -3.4], [-9.4, -8]]), Q.wood, { w: 2.8 }); for (const x of [-6.4, 4.6]) p.fill(p.box(x, -12.8, 1.9, 9.8), m.m, { w: 1.1, gloss: 0.8 }); grip(p, m, 7, 14, 1.4); },
  maul_b: (p, m) => { haft(p, Q.wood, -4, 14.4, 1.4); p.fill(p.poly([[-9, -13.6], [9, -13.6], [9, -2.4], [-9, -2.4]]), m.m, { w: 2.6, sharp: true, gloss: 0.4 }); p.fill(p.box(-3, -14, 6, 12), m.t, { w: 1.4 }); for (const y of [-12, -8, -4]) rivet(p, m.t, -0.4, y); p.tone(p.path([[5, -12.6], [6.4, -9], [5.4, -7]], 0.9), m.m, T.DEEP); grip(p, m, 8, 14, 1.5); },
  maul_c: (p, m) => { haft(p, Q.darkLeather, -4, 14.4, 1.3); for (const x of [-5.6, 0, 5.6]) { p.tone(p.poly([[x - 2, -11], [x, -16], [x + 2, -11]]), m.m, T.SHINE); p.tone(p.poly([[x - 2, -5], [x, -0.4], [x + 2, -5]]), m.m, T.SHADE); } for (const f of [-1, 1]) p.tone(p.poly([[f * 7, -10], [f * 13, -8], [f * 7, -6]]), m.m, f < 0 ? T.SHINE : T.SHADE); p.fill(p.poly([[-8, -12], [8, -12], [9, -8], [8, -4], [-8, -4], [-9, -8]]), m.m, { w: 2.6 }); p.tone(p.stroke([[-6, -10], [0, -9], [6, -10]], 0.9), m.m, T.SHADE); p.tone(p.stroke([[-6, -6.6], [0, -7.4], [6, -6.6]], 0.9), m.m, T.SHADE); grip(p, m, 8, 14, 1.4); },
  maul_d: (p, m) => { haft(p, Q.darkIron, -4, 14.4, 1.4); p.fill(p.poly([[-9, -13], [-4, -11.6], [4, -11.6], [9, -13], [9, -3], [4, -4.4], [-4, -4.4], [-9, -3]]), m.m, { w: 2.2, sharp: true, gloss: 0.6 }); p.tone(p.poly([[-7.6, -10.4], [-6, -9.6], [-6, -6.4], [-7.6, -5.6]]), m.j, T.LIGHT); p.tone(p.poly([[7.6, -10.4], [6, -9.6], [6, -6.4], [7.6, -5.6]]), m.j, T.BASE); p.ball(0, -8, 2.8, 2.8, m.j, { gloss: 1 }); grip(p, m, 8, 14, 1.4); knob(p, m.t, 14.2, 1.4); },
  maul_e: (p, m) => { haft(p, m.g, -3, 13.4, 1.4); p.fill(p.curve([[-9.6, -8], [-8.4, -13], [8.4, -13], [9.6, -8], [8.4, -3], [-8.4, -3]], 5), m.m, { w: 3, gloss: 0.6 }); for (const x of [-7, 5.2]) p.fill(p.box(x, -13.6, 2, 11), m.t, { w: 1.1, gloss: 1 }); p.fill(p.poly([[-3.4, -12], [-4, -15.4], [-1.4, -13.6], [0, -15.8], [1.4, -13.6], [4, -15.4], [3.4, -12]]), m.t, { w: 1.2 }); gem(p, m.j, 0, -8, 2.3); p.fill(p.poly([[-3.4, -3.4], [3.4, -3.4], [1.8, -0.4], [-1.8, -0.4]]), m.t, { w: 1.1 }); grip(p, m, 7, 13, 1.4); knob(p, m.t, 13.8, 1.8); },
};

/** 24×24 버퍼에 그린 뒤 외곽선을 두른다 */
export function weaponIcon(draw: Draw, m: Mat, opts: { glow?: string; after?: (b: PixelBuf) => void } = {}): PixelBuf {
  // 크게 그려 경계를 재고 22×22에 들어오도록 자리와 배율을 맞춘다. 축이 픽셀 중심을 지나게 반 칸으로 맞춘다.
  const probe = createBuf(64, 64);
  draw(new Pen(probe, { x: 32, y: 32, rot: 45 }), m);
  const q = bounds(probe)!, k = Math.min(1, 21.6 / Math.max(q.w, q.h));
  const x = 12 - (q.x + q.w / 2 - 32) * k, y = 12 - (q.y + q.h / 2 - 32) * k;
  const b = createBuf(24, 24), rx = Math.round(x * 2) / 2, ry = Math.round(x + y) - rx;
  draw(new Pen(b, { x: rx, y: ry, s: k, rot: 45 }), m);
  fillHoles(b);
  // 외곽선 자리 1픽셀을 지킨다
  for (let i = 0; i < 24; i++) { setPx(b, i, 0, 0); setPx(b, i, 23, 0); setPx(b, 0, i, 0); setPx(b, 23, i, 0); }
  outline(b);
  opts.after?.(b);
  return aura(b, opts.glow ?? m.glow);
}
export const baseWeapon = (shapeId: string, palette: string): PixelBuf => { const d = WEAPON_SHAPES[shapeId]; if (!d) throw new Error(`무기 모양 없음: ${shapeId}`); return weaponIcon(d, matOf(palette)); };

/* ── 고유 무기: 베이스와 다른 실루엣·재질·장식 ── */

const W = WEAPON_SHAPES;
const mat = (base: string, over: Partial<Mat>): Mat => ({ ...MATS[base], ...over });
interface UniqueArt { mat: Mat; draw: Draw; glow?: string }
export const UNIQUE_WEAPONS: Readonly<Record<string, UniqueArt>> = {
  U_T01_1: { mat: mat('ember', { g: Q.leather }), glow: '#fb892a', draw: (p, m) => { haft(p, Q.darkIron, -10, 13.6); for (const x of [-7, -3.2, 0.6]) p.fill(p.stroke([[0, -6], [x - 1, -7], [x, -14]], 2, 1.1), m.m, { w: 1.2 }); for (const x of [-7, -3.2, 0.6]) p.dot(x, -13.4, Q.fire[T.SHINE]); p.fill(p.box(-7, -6.6, 9, 2.2, 1), Q.darkIron, { w: 1.1 }); flame(p, Q.fire, -4, -6, 2.6, 5, 0.6); grip(p, m, 8, 13.6, 1.3); } },
  U_T01_2: { mat: mat('bronze', { m: EMBER, t: Q.darkIron }), glow: '#f46f4d', draw: (p, m) => { haft(p, Q.darkIron, -3, 14.4, 1.4); p.fill(p.poly([[-11, -11], [-6, -13.6], [8, -13.6], [8, -9.6], [4, -7.4], [4, -5], [7, -2.6], [-7, -2.6], [-4, -5], [-4, -7.4], [-8, -8.6]]), m.m, { w: 2, gloss: 0.4 }); p.tone(p.poly([[-9, -11.4], [-6, -13], [7, -13], [7, -12]]), Q.fire, T.LIGHT); p.tone(p.path([[-2, -9], [0, -6], [3, -4]], 1), Q.fire, T.BASE); grip(p, m, 8, 14, 1.4); } },
  U_T02_1: { mat: mat('frost', { t: Q.clothWhite }), glow: '#95c9fb', draw: (p, m) => { edge(p, [[4.6, 1.5], [-4, 1.7], [-15, 0]], FROSTM, { core: 'none' }); p.tone(p.stroke([[1.6, 4], [-2.6, 0], [2.2, -4], [0, -9]], 0.9), STEEL, T.SHADE); grip(p, m, 6, 12); p.fill(p.star(0, 4.8, 5.4, 2, 6), Q.clothWhite, { w: 1.2 }); gem(p, Q.ice, 0, 4.8, 1.4); knob(p, m.t, 13, 1.6); } },
  U_T02_2: { mat: mat('frost', {}), glow: '#95c9fb', draw: (p, m) => { haft(p, STEEL, -4, 14.4, 1.4); p.fill(p.curve([[-3, -14], [3, -14], [4.6, -9], [8.6, -4.6], [8.6, -2.4], [-8.6, -2.4], [-8.6, -4.6], [-4.6, -9]], 5), m.m, { w: 3.4, gloss: 0.8 }); p.fill(p.box(-9, -4.4, 18, 2.2, 1), STEEL, { w: 1.1 }); for (const x of [-6, 0, 6]) p.tone(p.poly([[x - 1.2, -2.2], [x + 1.2, -2.2], [x, 1.4]]), Q.ice, T.SHINE); grip(p, m, 8, 14, 1.4); } },
  U_T03_1: { mat: mat('gold', { m: Q.gold, t: Q.bronze, j: Q.fire }), glow: '#fcd34f', draw: (p, m) => { W.sword_a(p, { ...m, t: Q.bronze }); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.tone(p.poly([[Math.cos(a) * 6, 5 + Math.sin(a) * 6], [Math.cos(a + 0.4) * 2.4, 5 + Math.sin(a + 0.4) * 2.4], [Math.cos(a - 0.4) * 2.4, 5 + Math.sin(a - 0.4) * 2.4]]), Q.gold, i > 3 ? T.LIGHT : T.SHADE); } p.ball(0, 5, 2.8, 2.8, Q.fire, { gloss: 1 }); } },
  U_T03_2: { mat: mat('bone', { m: Q.sand, t: Q.gold }), draw: (p, m) => { haft(p, Q.leather, -13, 14.4, 1.3); for (const f of [1, -1]) { const s = p.curve([[f, -10], [f * 4, -12], [f * 10, -13], [f * 8, -7], [f * 10, -1], [f * 4, -4], [f, -5.6]], 4); p.fill(s, m.m, { w: 2, sharp: true }); p.tone(p.stroke([[f * 3, -8], [f * 6, -9.4], [f * 8, -8]], 0.9), m.m, T.SHADE); } p.ball(0, -7.8, 2.4, 2.4, Q.gold, { gloss: 1 }); grip(p, m, 6, 13.6, 1.4); } },
  U_T04_1: { mat: mat('crystal', {}), glow: '#e06db6', draw: (p, m) => { haft(p, STEEL, -6, 13.6, 1.2); for (const f of [-1, 1]) p.fill(p.stroke([[0, -4], [f * 6, -5], [f * 5, -14]], 2.2, 1.6), STEEL, { w: 1.2 }); shard(p, Q.crystal, 0, -4, 2.6, 9.4); grip(p, m, 7, 13.6, 1.3); } },
  U_T04_2: { mat: mat('crystal', {}), glow: '#e06db6', draw: (p, m) => { edge(p, [[4, 2], [1, 4.2], [-2, 3], [-4, 4.6, 3], [-8, 3, 4.2], [-14.6, 0]], Q.crystal, { core: 'none' }); p.tone(p.path([[0.4, 3], [-1, -2], [1.2, -6], [-0.2, -11]], 1.2), Q.crystal, T.DEEP); grip(p, m, 6, 13, 1.3); guard(p, Q.gold, 6, 4.2, 1.8); gem(p, Q.ice, 0, 5, 1.6); } },
  U_T05_1: { mat: mat('verdant', { m: STEEL }), draw: (p, m) => { haft(p, Q.wood, -13, 14.4, 1.5); axeHead(p, [[2, -11], [-3, -11.6], [-8, -14], [-10, -8], [-9.6, -1], [-7, 2.4], [-5, -3], [2, -5.4]], Q.wood, p.local(() => false)); for (const d of [8.6, 6, 3.6]) p.tone(shape.and(p.curve([[2, -11], [-3, -11.6], [-8, -14], [-10, -8], [-9.6, -1], [-7, 2.4], [-5, -3], [2, -5.4]], 5), p.ring(0, -7, d - 0.9, d)), Q.leather, T.BASE); p.tone(shape.and(p.curve([[2, -11], [-3, -11.6], [-8, -14], [-10, -8], [-9.6, -1], [-7, 2.4], [-5, -3], [2, -5.4]], 5), arcCut(p, -1.4, -6, 9, 9.4, 1.6)), STEEL, T.LIGHT); leaf(p, Q.leaf, 2, -11, 6, -14, 1.6); grip(p, m, 6, 13.6, 1.5); } },
  U_T05_2: { mat: mat('verdant', {}), draw: (p, m) => { p.fill(p.poly([[-1.4, 12], [1.4, 12], [2, 2], [5, -3], [5.4, -8], [3, -12], [-2, -13], [-5.4, -9], [-4.6, -3], [-2, 2]]), Q.leather, { w: 3 }); for (const [x, y, s] of [[-2, -9, 1.6], [2.4, -5, 1.4]] as const) { p.tone(p.oval(x, y, s, s), Q.leather, T.DEEP); p.tone(p.oval(x, y, s * 0.5, s * 0.5), Q.leather, T.LIGHT); } leaf(p, Q.leaf, 3, -11, 7, -14, 1.8); leaf(p, Q.leaf, -3, -12, -7, -13, 1.6); grip(p, m, 6, 13.4, 1.5, Q.moss); } },
  U_T06_1: { mat: mat('bronze', { m: STEEL, t: Q.bronze }), draw: (p, m) => { edge(p, [[5, 1.2], [-6, 1.4], [-8, 2.8], [-10, 2.8], [-15, 0]], STEEL, { core: 'none' }); p.fill(p.ring(0, -3, 1.4, 3), Q.bronze, { w: 1 }); grip(p, m, 8.4, 12.6); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; p.tone(p.oval(Math.cos(a) * 4.2, 5.4 + Math.sin(a) * 4.2, 1.1, 1.1), Q.bronze, i > 3 ? T.LIGHT : T.SHADE); } p.fill(p.oval(0, 5.4, 3.8, 3.8), Q.bronze, { w: 1.4, gloss: 1 }); p.dot(0, 5.4, M('ink')); knob(p, m.t, 13.4, 1.4); } },
  U_T06_2: { mat: mat('bronze', {}), draw: (p, m) => { haft(p, Q.darkIron, -2, 14.4, 1.4); p.fill(p.box(-7, -14, 14, 11, 1), Q.bronze, { w: 2.4, gloss: 0.8 }); for (const y of [-11.6, -8.4, -5.2]) p.tone(p.box(-7, y, 14, 1), Q.bronze, T.SHADE); p.fill(p.box(-3, -3.4, 6, 3), Q.iron, { w: 1.2 }); p.tone(p.oval(8, -13, 1.4, 1.4), Q.clothWhite, T.LIGHT); p.ball(0, -8.6, 2, 2, Q.iron, { gloss: 1 }); grip(p, m, 8, 14, 1.4); } },
  U_T07_1: { mat: mat('royal', { m: Q.tomato }), glow: '#dc3b2e', draw: (p, m) => { haft(p, Q.clothBlack, -11, 13.6); const s = shape.sub(p.oval(-4, -6, 7.4, 8), p.oval(-1, -5.4, 5.6, 6.4)); p.fill(s, Q.tomato, { w: 1.8, sharp: true, gloss: 1 }); p.fill(p.poly([[-2, -9.6], [2, -10], [2, -6], [-2, -6]]), Q.darkIron, { w: 1.2 }); grip(p, m, 8, 13.6, 1.3); knob(p, Q.bone, 14, 1.4); } },
  U_T07_2: { mat: mat('obsidian', { t: Q.darkIron, g: Q.clothRed }), draw: (p, m) => { edge(p, [[4, 3], [-11, 3], [-14.6, 0]], Q.darkStone, { core: 'fuller', coreRamp: Q.tomato, coreTo: -11 }); grip(p, m, 6, 13, 1.3); guard(p, Q.darkIron, 7.4, 3.4, 2.4); p.fill(p.box(-2, 3, 4, 3.4), Q.bone, { w: 1.2 }); p.tone(p.box(-0.5, 3.4, 1, 2.6), Q.tomato, T.SHADE); drop(p, Q.tomato, 0, -14, 0.9, 1.6); knob(p, Q.tomato, 14, 1.5); } },
  U_T08_1: { mat: mat('steel', { g: Q.clothTeal }), draw: (p, m) => { edge(p, [[4.4, 2], [0, 3.2, 2.4], [-6, 3.8, 2.4], [-11, 2.4, 2], [-14.6, 0]], STEEL, { core: 'none', off: (y) => -Math.max(0, 4 - y) * 0.06 + 0.6 }); for (const y of [-9, -5, -1]) p.tone(p.path([[-2.4, y], [1, y + 1.4]], 0.9), STEEL, T.SHADE); grip(p, m, 6, 13, 1.3); for (const f of [-1, 1]) leaf(p, Q.clothWhite, f, 5, f * 7, 2.4, 1.6); knob(p, m.t, 14, 1.4); } },
  U_T08_2: { mat: mat('steel', { m: Q.clothWhite, t: Q.gold }), draw: (p, m) => { haft(p, Q.wood, -13, 14.4, 1.3); const s = shape.union(p.oval(-5, -11, 4, 3.4), p.oval(-8, -6.4, 3.6, 4), p.oval(-5.4, -2.4, 3.6, 3.4), p.box(-6, -11, 7, 8)); p.fill(s, Q.clothWhite, { w: 2.2 }); p.tone(shape.and(s, p.local((x) => x < -10)), STEEL, T.SHINE); p.fill(p.box(-1.8, -11, 3.6, 8), Q.gold, { w: 1.2 }); leaf(p, Q.bone, 1, -9, 7, -13, 1.8); leaf(p, Q.bone, 1, -6, 7, -7, 1.6); grip(p, m, 6, 13.6, 1.4); } },
  U_T09_1: { mat: mat('verdant', { m: Q.copper }), draw: (p, m) => { haft(p, Q.wood, -5, 13.6, 1.3); p.fill(p.curve([[-6, -12], [0, -14], [6, -12], [6.6, -6], [3, -3], [-3, -3], [-6.6, -6]], 5), VERDANT, { w: 3 }); for (const y of [-10.6, -6.2]) p.tone(p.stroke([[-6, y], [0, y + 2], [6, y]], 1.2), Q.copper, T.BASE); p.tone(p.oval(-3, -8, 1.2, 1.2), Q.clothWhite, T.LIGHT); p.tone(p.oval(3, -10.6, 1, 1), Q.clothWhite, T.LIGHT); drop(p, Q.water, 5, -1, 1.3, 2.6); grip(p, m, 8, 13.6, 1.3); } },
  U_T09_2: { mat: mat('iron', { m: Q.darkIron }), draw: (p, m) => { haft(p, Q.darkIron, -13, 14, 1.4); p.fill(shape.sub(p.oval(0, -7, 10, 9.4), p.oval(0, -5, 7, 7.4), p.box(-12, -7.6, 24, 14)), Q.darkIron, { w: 1.4 }); p.fill(p.poly([[-11.4, -4], [-9, -11], [-5, -8]]), Q.iron, { w: 1.2 }); p.fill(p.poly([[11.4, -4], [9, -11], [5, -8]]), Q.iron, { w: 1.2 }); p.fill(p.box(-4.4, 1.4, 8.8, 1.9, 0.8), Q.darkIron, { w: 1 }); p.fill(p.ring(0, 12.4, 1, 2.6), Q.iron, { w: 1 }); for (const [x, y] of [[-3, -10], [3, -1]] as Pt[]) p.tone(p.oval(x, y, 1, 0.9), Q.clothWhite, T.BASE); grip(p, m, 5, 10, 1.4, Q.clothTeal); } },
  U_T10_1: { mat: mat('storm', { t: Q.copper }), glow: '#fff2a4', draw: (p, m) => { const z: Pt[] = [[-1.6, 4], [2, -1], [-0.6, -1.6], [2.6, -8], [0, -8], [1.4, -15], [-3, -6], [-0.6, -6], [-3, 0], [-0.6, 0.4], [-3, 4]]; p.tone(p.poly(z.map(([x, y]): Pt => [x * 1.3, y])), STORMM, T.LIGHT); p.tone(p.path([[-0.6, 3], [0.4, -1], [-0.2, -3], [0.6, -6], [0, -8], [0.6, -13]], 0.9), STORMM, T.SHINE); grip(p, m, 6, 12); guard(p, Q.copper, 5, 4.2, 1.6); knob(p, Q.gold, 13, 1.7); } },
  U_T10_2: { mat: mat('storm', { t: Q.gold }), glow: '#c09bf0', draw: (p, m) => { haft(p, Q.wood, -5, 14.4, 1.3); p.fill(p.poly([[-8, -13.4], [8, -13.4], [9.4, -8], [8, -2.6], [-8, -2.6], [-9.4, -8]]), Q.clothPurple, { w: 2.8 }); for (const f of [-1, 1]) p.fill(p.oval(f * 8, -8, 2.2, 5.6), Q.bone, { w: 1.4 }); bolt(p, Q.lightning, [[-3, -11], [1, -9], [-1.4, -7], [3, -4.6]], 1.1); grip(p, m, 8, 14, 1.3); knob(p, Q.gold, 14.2, 1.3); } },
  U_T11_1: { mat: mat('iron', { m: Q.darkStone }), draw: (p, m) => { haft(p, Q.darkLeather, -11, 13.6, 1.3); axeHead(p, [[1.6, -11], [-3, -12], [-6, -13.6], [-8.6, -11], [-8.6, -4], [-6, -2.4], [-2, -4], [1.6, -5]], Q.stone, p.box(-10, -14, 2.2, 14)); for (const y of [-9.6, -7.6, -5.6]) p.tone(p.box(-5.6, y, 3.4, 0.9), Q.stone, T.DEEP); p.fill(p.poly([[1, -10], [5, -8], [1, -6]]), Q.bone, { w: 1.1 }); grip(p, m, 8, 13.6, 1.3); } },
  U_T11_2: { mat: mat('bone', {}), draw: (p, m) => { edge(p, [[3, 2], [1, 3.4], [-1, 2.4], [-8, 2.8], [-11, 3.8], [-12.6, 3], [-13.6, 1.2]], BONEM, { core: 'fuller', coreTo: -10 }); p.ball(-2, -12.6, 2, 2, BONEM); p.ball(2, -12.6, 2, 2, BONEM); grip(p, m, 6, 12.6, 1.3); guard(p, Q.darkIron, 6, 3.6, 2); p.fill(p.poly([[-3, 1.6], [-4, -1], [-1.6, 0.4], [0, -1.6], [1.6, 0.4], [4, -1], [3, 1.6]]), Q.gold, { w: 1.1 }); knob(p, BONEM, 13.8, 1.8); } },
  U_T12_1: { mat: mat('obsidian', {}), glow: '#9162cd', draw: (p, m) => { haft(p, Q.darkIron, -13, 14.4, 1.3); axeHead(p, [[1.6, -11], [-3, -12], [-8, -14], [-10.4, -8], [-9.6, -1], [-7, 2.4], [-5, -3], [1.6, -5.4]], Q.obsidian, arcCut(p, -1.4, -6, 9, 9.4, 1.2)); p.tone(p.path([[-9, -10], [-6, -8], [-7, -5], [-4, -4]], 1.8), Q.dark, T.SHINE); p.flat(p.path([[-9, -10], [-6, -8], [-7, -5], [-4, -4]], 0.8), M('cream')); grip(p, m, 6, 13.6, 1.4); } },
  U_T12_2: { mat: mat('obsidian', { t: Q.gold }), glow: '#c09bf0', draw: (p, m) => { haft(p, Q.gold, -4, 12.8, 1.2); p.fill(p.oval(0, -8, 6.4, 6.8), Q.gold, { w: 1.6, gloss: 1 }); p.tone(p.oval(0, -8, 4.6, 5), Q.obsidian, T.BASE); p.tone(p.poly([[-3.6, -10], [0, -12.6], [-3, -5]]), Q.obsidian, T.SHINE); p.flat(p.oval(-1.6, -8.4, 0.8, 1), M('cream')); p.flat(p.oval(1.8, -8.4, 0.8, 1), M('cream')); p.tone(p.path([[1, -12], [2, -9], [0.6, -6], [2, -3.6]], 0.8), Q.ice, T.SHINE); grip(p, m, 6, 12, 1.3); knob(p, Q.gold, 13, 1.7); } },
  U_T13_1: { mat: mat('royal', { t: Q.gold }), draw: (p, m) => { edge(p, [[4, 1.8], [-10, 2], [-14.8, 0]], STEEL, { core: 'none' }); p.fill(p.poly([[-2, 2], [-7.4, 0.6], [-6.6, -7], [-2, -5]]), Q.bone, { w: 1.2 }); p.fill(p.poly([[2, 2], [7.4, 0.6], [6.6, -7], [2, -5]]), Q.bone, { w: 1.2, bias: -0.1 }); for (const y of [-3.6, -1.4]) { p.tone(p.path([[-5.6, y - 0.6], [-3, y]], 0.8), Q.darkStone, T.BASE); p.tone(p.path([[5.6, y - 0.6], [3, y]], 0.8), Q.darkStone, T.BASE); } grip(p, m, 5, 12, 1.2); guard(p, ROYAL, 5, 2.6, 1.8); p.tone(p.path([[0, 12], [3, 14.4], [5, 12]], 1.2), Q.tomato, T.BASE); knob(p, m.t, 12.6, 1.6); } },
  U_T13_2: { mat: mat('iron', { m: Q.iron }), draw: (p, m) => { haft(p, Q.wood, -12, 13.6, 1.2); axeHead(p, [[1.4, -10], [-3, -10.6], [-6, -13.4], [-9.4, -8], [-8.6, -1], [-6, 1.6], [-4.6, -3], [1.4, -5.2]], Q.iron, arcCut(p, -1.6, -6.4, 8, 8.2, 1.2)); p.fill(p.poly([[-7, -10], [-3, -10], [-3, -4], [-7, -4]]), Q.bone, { w: 0.8 }); p.tone(p.box(-6.2, -9, 2.4, 0.9), Q.tomato, T.BASE); p.tone(p.box(-6.2, -7, 2.4, 0.9), Q.tomato, T.BASE); p.tone(p.oval(-4, -4.6, 1.1, 1.1), Q.tomato, T.SHADE); grip(p, m, 8, 13.6, 1.3); } },
  U_T14_1: { mat: mat('frost', { t: Q.gold }), glow: '#fff2a4', draw: (p, m) => { edge(p, [[4.6, 1.6], [2, 2.4], [-8, 3.4], [-14.6, 0]], FROSTM, { core: 'none' }); p.tone(p.stroke([[-1, 3], [1, -2], [-1, -8]], 1), FROSTM, T.SHINE); p.fill(p.star(0, -9.6, 5, 2.2, 5), Q.gold, { w: 1.4, gloss: 1 }); grip(p, m, 6, 13, 1.3); guard(p, Q.gold, 5.4, 4.2, 1.5, -1); knob(p, m.t, 14, 1.4); } },
  U_T14_2: { mat: mat('storm', { t: Q.gold }), glow: '#fff2a4', draw: (p, m) => { haft(p, STEEL, -5, 13.6, 1.2); p.fill(p.star(0, -8.4, 7.6, 3.6, 8), Q.gold, { w: 1.6, gloss: 1 }); { const [x, y] = p.p(0, -8.4); new Pen(p.b, { x, y }).ball(0, 0, 3, 3, STORMM, { gloss: 1 }); } p.fill(p.poly([[-1.4, -14], [1.4, -14], [0, -16]]), STEEL, { w: 1 }); grip(p, m, 8, 13, 1.3); p.fill(p.poly([[-1.6, 12.6], [1.6, 12.6], [0, 15.4]]), STEEL, { w: 1 }); } },
  U_T15_1: { mat: mat('bone', { m: STEEL }), glow: '#a5d72b', draw: (p, m) => { haft(p, Q.wood, -11, 13.6); axeHead(p, [[1.4, -10], [-3, -11], [-7.6, -13], [-8.8, -8], [-8, -2.4], [-3, -5], [1.4, -5]], STEEL, p.local(() => false)); p.tone(p.curve([[-6.4, -12], [-8.8, -8], [-7.8, -3], [-6, -5], [-6.6, -8], [-5.4, -10]], 4), Q.poison, T.BASE); p.tone(p.stroke([[-7.4, -11], [-8.2, -8], [-7.4, -4]], 0.9), Q.poison, T.SHINE); drop(p, Q.poison, -6.6, 0.4, 1.4, 2.6); p.fill(p.poly([[1.4, -10.4], [5, -11], [6, -6.6], [1.4, -6]]), Q.ice, { w: 1.2 }); p.tone(p.oval(3.6, -7.6, 1.6, 1.2), Q.poison, T.LIGHT); grip(p, m, 8, 13.6, 1.3); } },
  U_T15_2: { mat: mat('bone', { m: Q.stone, t: Q.copper }), glow: '#a5d72b', draw: (p, m) => { p.fill(p.poly([[-1.6, 13], [1.6, 13], [2.2, 0], [4, -2], [6.4, -8], [5, -13], [-5, -13], [-6.4, -8], [-4, -2], [-2.2, 0]]), Q.stone, { w: 3 }); p.fill(p.box(-4, -2.6, 8, 2, 0.8), Q.copper, { w: 1 }); p.tone(p.poly([[-5, -13], [5, -13], [5.8, -10], [3, -9], [1, -10.4], [-1.4, -8.4], [-3.4, -10], [-5.8, -9.6]]), Q.poison, T.BASE); p.tone(p.oval(-2.4, -12, 1.6, 0.9), Q.poison, T.SHINE); for (const [x, y, r] of [[0, -6, Q.fire], [-2.6, -4, Q.ice], [2.6, -4.4, Q.crystal]] as [number, number, Ramp][]) gem(p, r, x, y, 1.1); grip(p, m, 6, 13, 1.6); } },
};

export function uniqueWeapon(id: string): PixelBuf | null {
  const u = UNIQUE_WEAPONS[id];
  if (!u) return null;
  return weaponIcon(u.draw, u.mat, { glow: u.glow ?? '#fb892a' });
}
/** 고유 표식: 왼쪽 위 빈자리의 주황 별 */
export const uniqueSpark = (b: PixelBuf): PixelBuf => { sparkle(b, 4, 4, 1, M('ember2'), M('lemon')); return b; };

/** 룬워드마다 다른 테마색(1픽셀 테·룬 상감·손잡이 보석) */
const RW_THEME: readonly string[] = ['#c08a4a', '#7fe0ee', '#d89a52', '#ffe07a', '#6dbb48', '#a6e070', '#f4e4b0', '#b07a3a', '#ff8ab8', '#ffb030', '#f4d89a', '#5ce0ff', '#d0a050', '#a08ae0', '#c8b088', '#fcd34f', '#ffb0e0', '#d8f4ff', '#c87a5a', '#fff060', '#ff5a2a', '#9ad0ff', '#e0c070', '#9ef0a0'];
/**
 * 룬워드 주제 모티프: 날 끝(머리)에 크게 얹는다. q의 국소 좌표에서 -y가 날 끝 쪽이다(약 ±4픽셀).
 * 첫삽 삽날 · 이슬받이 이슬 · 버팀목 덧댄 나무 · 여우비 해와 빗방울 · 김매기 새싹 · 잎새비 잎 · 당산 금줄 · 밤가시 밤송이 ·
 * 찔레울 가시 덩굴 · 성난 벌집 벌집 · 보리물결 이삭 · 도깨비불 푸른 불 · 마른논 갈라진 흙 · 먹장구름 구름과 번개 · 디딜방아 공이 ·
 * 새경 엽전 · 꽃그늘 꽃 · 상강 서릿발 · 땅술 술단지 · 벽조 벼락 · 화전 불꽃 · 겨울잠 눈모자 · 허재비 밀짚모자 · 사철 네 철 구슬
 */
const RW_MOTIF: readonly ((q: Pen) => void)[] = [
  (q) => { q.fill(q.poly([[-2.8, -1.4], [2.8, -1.4], [2.4, 2.2], [0, 4.2], [-2.4, 2.2]]), Q.iron, { w: 1.2, gloss: 1 }); q.tone(q.box(-0.6, -3.6, 1.2, 2.4), Q.wood, T.BASE); leaf(q, Q.leaf, 0.4, -3, 3, -5.4, 1.2); },
  (q) => drop(q, Q.ice, 0, -1.6, 2.6, 4.8),
  (q) => { for (const y of [-2.6, 1.2]) { q.fill(q.box(-3.6, y - 0.9, 7.2, 1.8, 0.4), Q.wood, { w: 1 }); q.tone(q.box(-0.6, y - 1.1, 1.2, 2.2), Q.sand, T.LIGHT); } },
  (q) => { q.ball(-2.4, -2.4, 1.8, 1.8, Q.gold, { gloss: 1 }); drop(q, Q.water, 2, -0.6, 1.2, 2.4); drop(q, Q.water, 0.6, 3, 1.2, 2.4); },
  (q) => { leaf(q, Q.leaf, 0, 0, -4.4, -3.4, 1.6); leaf(q, Q.leaf, 0, 1.6, 4.4, -1.6, 1.6); },
  (q) => { leaf(q, Q.leaf, -1, -1, -4.6, -4, 1.4); leaf(q, Q.moss, 1, 0, 4.6, -2.6, 1.4); leaf(q, Q.leaf, 0, 2, -3, 4.6, 1.3); },
  (q) => { q.fill(q.stroke([[-3.8, -1], [0, -0.2], [3.8, -1]], 1.6), Q.sand, { w: 1 }); for (const x of [-2, 1.6]) q.tone(q.box(x - 0.6, 0, 1.2, 2.6), Q.clothWhite, T.LIGHT); },
  (q) => { q.fill(q.star(0, -1, 4, 2.4, 11), Q.moss, { w: 1, sharp: true }); q.ball(0, -1, 2, 2, Q.leather, { gloss: 0.6 }); },
  (q) => { q.fill(q.stroke([[-3, 3], [2.6, 1], [-2.6, -1.6], [2.4, -4]], 1.1), Q.vine, { w: 1 }); for (const [x, y] of [[-3.4, 1.6], [3.2, 0], [-3.2, -2.4]] as const) q.tone(q.box(x - 0.5, y - 0.5, 1, 1), Q.bone, T.LIGHT); },
  (q) => { q.fill(q.oval(0, -1, 3.2, 3.8), Q.gold, { w: 2, gloss: 0.6 }); for (const y of [-2.4, 0]) q.tone(q.box(-2.8, y, 5.6, 0.9), Q.gold, T.SHADE); q.flat(q.box(-0.5, 1, 1, 1.2), M('ink')); },
  (q) => { for (const f of [-1, 1]) { q.tone(q.path([[f * 1.6, 3], [f * 2.6, -3.6]], 0.8), Q.moss, T.BASE); for (const y of [-4, -2.4, -0.8]) q.fill(q.oval(f * 3.2, y, 0.9, 1.1), Q.gold, { w: 0.8 }); } },
  (q) => flame(q, Q.ice, 0, 2.6, 2.8, 7.4, 0.8),
  (q) => { q.fill(q.poly([[0, -3.6], [3.2, -0.6], [0, 2.4], [-3.2, -0.6]]), Q.sand, { w: 1.4 }); q.flat(q.path([[0, -3.4], [0.6, -0.6], [-1, 1.6]], 0.7), M('ink')); q.flat(q.path([[0.6, -0.6], [2.6, -0.4]], 0.7), M('ink')); },
  (q) => { for (const [x, y, r] of [[-1.8, -1, 2], [1.4, -1.6, 2.2], [0, 0.4, 2]] as const) q.ball(x, y, r, r * 0.8, Q.darkStone, { gloss: 0 }); q.tone(q.path([[0.6, 1.4], [-0.6, 3], [0.8, 3.4], [-0.4, 5.2]], 0.9), Q.lightning, T.SHINE); },
  (q) => { q.fill(q.box(-3.6, -3.4, 7.2, 3.2, 0.6), Q.wood, { w: 1.2, gloss: 0.4 }); q.tone(q.box(-3.6, -1, 7.2, 0.9), Q.wood, T.DEEP); },
  (q) => { for (const [x, y] of [[-1.2, -2], [1.4, 0.4]] as const) { q.fill(q.oval(x, y, 2.2, 2.2), Q.gold, { w: 1.2, gloss: 1 }); q.tone(q.box(x - 0.5, y - 0.5, 1, 1), Q.gold, T.DEEP); } },
  (q) => { for (let i = 0; i < 5; i++) { const a = (i * 72 - 90) * (Math.PI / 180); q.ball(Math.cos(a) * 2, -1 + Math.sin(a) * 2, 1.4, 1.4, Q.crystal, { gloss: 0.4 }); } q.ball(0, -1, 1, 1, Q.gold, { gloss: 1 }); },
  (q) => { shard(q, Q.ice, 0, 0.6, 1.4, 5); shard(q, Q.ice, -2.6, 2, 1, 3.4, -0.8); shard(q, Q.ice, 2.6, 2.2, 1, 3, 0.8); },
  (q) => { q.fill(q.curve([[-2.2, -3.6], [2.2, -3.6], [3, -1], [2.4, 2.4], [-2.4, 2.4], [-3, -1]], 4), Q.leather, { w: 1.6, gloss: 0.6 }); q.tone(q.box(-1.2, -4.6, 2.4, 1.2), Q.clothWhite, T.LIGHT); q.tone(q.box(1.6, 0, 0.9, 2.6), Q.tomato, T.BASE); },
  (q) => { q.fill(q.path([[1.6, -4.6], [-1.2, -1], [1.2, -0.4], [-1.6, 3.6]], 1.4, 1), Q.lightning, { w: 1, gloss: 1 }); q.tone(q.path([[1.6, -4.6], [-1.2, -1], [1.2, -0.4], [-1.6, 3.6]], 0.6), Q.lightning, T.SHINE); },
  (q) => flame(q, Q.fire, 0, 2.6, 3, 7.4, 1),
  (q) => { q.fill(q.curve([[-3.6, 0.6], [-2.6, -2.6], [0, -3.6], [2.6, -2.6], [3.6, 0.6], [0, 1.2]], 4), Q.clothWhite, { w: 1.6 }); q.tone(q.path([[2.6, -5.6], [4, -5.6], [2.6, -4.2], [4, -4.2]], 0.6), Q.ice, T.LIGHT); },
  (q) => { q.fill(q.oval(0, 0.6, 4.2, 1.4), Q.sand, { w: 1 }); q.fill(q.curve([[-2, 0.4], [-1.6, -2.6], [1.6, -2.6], [2, 0.4]], 4), Q.sand, { w: 1.4 }); q.tone(q.box(-2, -0.6, 4, 0.8), Q.clothRed, T.BASE); },
  (q) => { for (const [x, y, r] of [[-1.8, -2.4, Q.leaf], [1.8, -2.4, Q.fire], [1.8, 1.2, Q.gold], [-1.8, 1.2, Q.ice]] as const) q.ball(x, y, 1.6, 1.6, r, { gloss: 1 }); },
];
/** 룬 번호 → 날 가운데 1픽셀 선 무늬(축을 따라 3칸, 양옆으로 가지) */
function runeMark(rune: string): readonly (readonly [number, number])[] {
  const n = Math.max(1, Number(rune.replace(/\D/g, '')) || 1);
  const out: [number, number][] = [[0, 0], [1, 0], [2, 0]];
  if (n & 1) out.push([0, -1]);
  if (n & 2) out.push([2, 1]);
  if (n & 4) out.push([1, -1]);
  if (n & 8) out.push([1, 1]);
  if (n & 16) out.push([2, -1]);
  return out;
}
/** 룬워드 아이콘에서 바탕 무기를 누르는 정도(모티프가 가장 밝은 덩어리가 되게) */
const RW_DIM = 0.3;
/**
 * 룬워드: 바탕 무기의 날 끝에 주제 모티프 하나를 크게 얹고, 그 룬워드의 룬 2~3개를 날 가운데에 1픽셀 선으로 새긴다.
 * 시선은 모티프 하나로 모은다. 손잡이에는 덩굴·날개 같은 장식을 달지 않고 1픽셀 룬워드 금테만 두르며(자루 쪽 30%),
 * 바탕 무기는 한 단 어둡게 눌러 모티프가 아이콘에서 가장 밝다. 왼쪽 위에는 룬 판 핍.
 * ornament는 예전 손잡이 장식 순번이다. 지금은 쓰지 않지만 부르는 쪽을 위해 시그니처에 남긴다.
 */
export function runewordIcon(base: PixelBuf, index: number, runes: readonly string[] = [], ornament = index): PixelBuf {
  void ornament;
  const i = Math.max(0, index) % RW_THEME.length, r = rampFrom(RW_THEME[i]), b = cloneBuf(base);
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 24 && y < 24 && b.data[(y * 24 + x) * 4 + 3] >= 200;
  // 날의 축: 오른쪽 위 끝(tip)과 왼쪽 아래 끝(grip)
  let tip: Pt = [12, 12], grip: Pt = [12, 12];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (solid(x, y)) { if (x - y > tip[0] - tip[1]) tip = [x, y]; if (y - x > grip[1] - grip[0]) grip = [x, y]; }
  const along = (t: number): Pt => [Math.round(grip[0] + (tip[0] - grip[0]) * t), Math.round(grip[1] + (tip[1] - grip[1]) * t)];
  const dx = tip[0] - grip[0], dy = tip[1] - grip[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
  // 바탕 무기를 한 단 누른다(금 가드·자루가 모티프와 밝기를 다투지 않게). 먹 외곽선은 그대로
  const dark = M('ink');
  for (let k = 0; k < b.data.length; k += 4) {
    if (b.data[k + 3] < 200 || b.data[k] * 0.3 + b.data[k + 1] * 0.59 + b.data[k + 2] * 0.11 < 40) continue;
    const c = mix(((b.data[k] << 24) | (b.data[k + 1] << 16) | (b.data[k + 2] << 8) | 255) >>> 0, dark, RW_DIM);
    b.data[k] = c >>> 24; b.data[k + 1] = (c >>> 16) & 255; b.data[k + 2] = (c >>> 8) & 255;
  }
  // 룬 상감: 축을 따라 놓인 짧은 1픽셀 획
  const list = (runes.length ? runes : ['R01', 'R02']).slice(0, 3);
  list.forEach((rn, k) => {
    const [cx, cy] = along(0.42 + k * 0.13);
    for (const [u, v] of runeMark(rn)) { const X = Math.round(cx + ux * u + nx * v), Y = Math.round(cy + uy * u + ny * v); if (solid(X, Y)) setPx(b, X, Y, k % 2 ? r[T.SHINE] : r[T.LIGHT]); }
  });
  const clip = (buf: PixelBuf, m: number): void => { for (let k = 0; k < 24; k++) for (let j = 0; j < m; j++) for (const [x, y] of [[k, j], [k, 23 - j], [j, k], [23 - j, k]] as const) setPx(buf, x, y, 0); };
  // 주제 모티프: 날 끝 쪽에 크게 얹고 따로 외곽선을 두른다
  const mot = createBuf(24, 24), [hx, hy] = along(0.8);
  RW_MOTIF[i](new Pen(mot, { x: hx + 0.5, y: hy + 0.5, s: RW_MOTIF_SCALE, rot: (Math.atan2(ux, -uy) * 180) / Math.PI }));
  fillHoles(mot); clip(mot, 2); outline(mot);
  const out = createBuf(24, 24);
  blit(out, b, 0, 0); blit(out, mot, 0, 0);
  // 손잡이 보석: 테마색 2×2
  const [jx, jy] = along(0.2);
  for (const [x, y, c] of [[jx, jy, r[4]], [jx + 1, jy, r[3]], [jx, jy + 1, r[3]], [jx + 1, jy + 1, r[2]]] as const) if (solid(x, y)) setPx(out, x, y, c);
  // 품질(룬워드) 금테: 자루 쪽(축의 아래 30%)에만 1픽셀. 가드·날·모티프는 진한 외곽선 그대로라 2배에서 '금 막대'로 뭉개지지 않는다
  const ring = QUALITY_INK.runeword.ring, filled = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 24 && y < 24 && out.data[(y * 24 + x) * 4 + 3] >= 200;
  const gold: Pt[] = [];
  for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) {
    if (filled(x, y) || !(filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) continue;
    if (((x - grip[0]) * ux + (y - grip[1]) * uy) / L < 0.3) gold.push([x, y]);
  }
  for (const [x, y] of gold) setPx(out, x, y, ring);
  // 룬워드 아이콘도 카드·궁극처럼 24색 안: 핍 몫 3색을 남기고 줄인다
  for (let k = 3; k < out.data.length; k += 4) if (out.data[k] < 200) out.data[k - 3] = out.data[k - 2] = out.data[k - 1] = out.data[k] = 0;
  return qualityMark(limitColors(out, 21), 'runeword', false);
}
/** 모티프 배율(날 끝에서 가장 큰 덩어리) */
const RW_MOTIF_SCALE = 1.7;
