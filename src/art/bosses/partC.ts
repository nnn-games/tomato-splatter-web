// 보스 T11~T15: 뼈대왕, 흑요왕, 사서 폐하, 까만 폐하, 연금 대왕.
import { ball, bezier, boxed, createBuf, form, hash2, M, noiseTexture, paint, poly, RAMPS, rampFrom, rect, setPx, shade, shape, sparkle, tube, tubeCurve, type PixelBuf, type Pt } from '@/art/core';
import { strokeShape } from '../enemies/rig';
import { wave } from '@/art/registry';
import { eye } from '../enemies/face';
import { shardShape } from '../enemies/gold';
import { crack, leaf, ramps, setIf, spike } from '../enemies/rig';
import { chip, H, W, type BossRows } from './partA';
import { kingBody, type BossArt } from './rig';

/** 둥근 끝이 있는 뼈 */
function bone(b: PixelBuf, x0: number, y0: number, x1: number, y1: number, w: number): void {
  const B = RAMPS.bone, a = Math.atan2(y1 - y0, x1 - x0);
  tube(b, x0, y0, x1, y1, w, w * 0.9, B, { gloss: 0 });
  for (const [x, y] of [[x0, y0], [x1, y1]] as const) for (const k of [-1, 1]) ball(b, x - Math.sin(a) * w * 0.8 * k, y + Math.cos(a) * w * 0.8 * k, w * 1.15, w * 1.05, B, { gloss: 0.3 });
}
/** 시약병 */
function flask(b: PixelBuf, x: number, y: number, r: number, hex: string, t = 0): void {
  const L = rampFrom(hex);
  shade(b, shape.union(shape.ellipse(x, y, r, r), shape.rect(x - r * 0.36, y - r * 1.9, r * 0.72, r * 1.2)), RAMPS.ice, form.sphere(x, y, r * 1.2, r * 1.2), { gloss: 1 });
  paint(b, shape.and(shape.ellipse(x, y, r - 0.9, r - 0.9), boxed((px, py) => py > y - r * 0.15 + Math.sin(px * 0.9 + t * 6) * 0.6, 0, 0, b.w, b.h)), (px, py) => L[py > y + r * 0.45 ? 2 : px < x - r * 0.2 ? 4 : 3], { mode: 'atop' });
  rect(b, Math.round(x - r * 0.45), Math.round(y - r * 2.1), Math.max(2, Math.round(r * 0.9)), 2, RAMPS.leather[3]);
  setPx(b, Math.round(x - r * 0.5), Math.round(y - r * 0.5), M('cream')); setPx(b, Math.round(x - r * 0.5), Math.round(y - r * 0.5) + 1, M('frost'));
}
const BREWS = ['#e03a3a', '#4a8fe8', '#f0cf3a', '#6fce4a'] as const;

export function bossesC(row: BossRows): BossArt[] {
  return [
    {
      // T11 달그락 뼈대왕: 해골 가면과 갈비 갑옷, 문장 방패, 뼈 철퇴, 푸른 혼불 눈
      id: 'B_T11', strike: 'slam', w: W + 24, h: H + 8, rx: 29, ry: 27, leg: 9, vines: 2, gut: 'flesh', juice: row('B_T11').juice, ...ramps(row('B_T11'), RAMPS.bone), body: kingBody('#b2262e'), leaf: RAMPS.leaf, vineRamp: rampFrom('#4a5a30'),
      draw(r) {
        const B = RAMPS.bone, fire = rampFrom('#8fb0d6'), cl = RAMPS.clothPurple;
        r.cape(cl, { w: 1.2, tatter: 5 });
        r.part((b) => { const [x, y] = r.at(-0.92, 0.1), [hx, hy] = r.hand('off', { reach: 5, y: 4 }); bone(b, x, y, (x + hx) / 2 - 3, (y + hy) / 2 + 3, 3); bone(b, (x + hx) / 2 - 3, (y + hy) / 2 + 3, hx, hy, 2.8); });
        r.bigFeet({ ramp: B, kind: 'claw' });
        r.body({
          n: 2.3, ribs: 6, rib: 0.14, cap: 0, gloss: false, shade: { bias: -0.08 },
          face: (b, s) => {
            // 갈비뼈 갑옷
            for (let q = 0; q < 3; q++) { const [, y] = r.at(0, 0.58 + q * 0.16); for (const k of [-1, 1]) { const st = strokeShape([[r.fx + k * 2, y + 1], [r.fx + k * r.rx * 0.55, y - 3], [r.cx + k * r.rx * 1.02, y - 8]], 4.6 - q * 0.4, 3); paint(b, shape.and(s, st), (px, py) => B[py < y - 3 ? 5 : k < 0 ? 4 : 3], { mode: 'atop' }); paint(b, shape.and(s, shape.move(st, 0, 2.6)), r.s.body[1], { mode: 'under' }); } }
            paint(b, shape.and(s, shape.round(r.fx - 2.5, r.cy + r.ry * 0.34, 6, r.ry * 0.6, 2.4)), (px) => B[px < r.fx ? 5 : 3], { mode: 'atop' });
            // 혼불처럼 빛나는 눈과 이 빠진 톱니 웃음(가면 없이 토마토 얼굴을 드러낸다)
            r.scowl(b, { w: 13, h: 10, slant: 9, y: -7, lid: 0.14, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('ink'), brow: 3 });
            r.mouth(b, { w: 30, y: 3, rest: 6, open: 12, curve: 4, teeth: 'sparse', pitch: 6, bite: 5, ember: RAMPS.fire, line: M('ink'), toothInk: M('bone3'), toothShade: M('bone2') });
          },
        });
        // 뼈 왕관
        r.part((b) => { const [x, y] = r.at(0, -0.9); for (const [dx, l] of [[-20, 13], [-10, 18], [0, 23], [10, 18], [20, 13]] as const) { spike(b, x + dx, y + 2 + Math.abs(dx) * 0.22, -Math.PI / 2 + dx * 0.016, l, 7, B); } shade(b, strokeShape([[x - 25, y + 7], [x, y + 1], [x + 25, y + 7]], 6, 6), B, form.barrel(y, 8), { gloss: 0.3 }); for (const dx of [-13, 0, 13]) ball(b, x + dx, y + 4, 2.4, 2.4, fire, { gloss: 1 }); });
        r.crown({ n: 7, len: 6, width: 3, stem: 2.4, y: 2 });
        // 뼈 철퇴
        const [hx, hy] = r.hand('lead', { reach: 9, y: 2 });
        const mace = createBuf(30, 62); bone(mace, 15, 56, 15, 22, 2.4); ball(mace, 15, 13, 11, 10.4, B, { gloss: 0.4 }); for (const a of [-1.57, -0.5, 0.5, 1.57, 2.6, -2.6]) spike(mace, 15 + Math.cos(a) * 9, 13 + Math.sin(a) * 8.6, a, 6, 5, RAMPS.darkIron); for (const k of [-1, 1]) paint(mace, shape.ellipse(15 + k * 4.4, 12, 2.6, 3), M('umber')); poly(mace, [[15, 15], [17, 18], [13, 18]], M('umber'));
        r.hold(mace, 15, 46, hx, hy, 0.3 + r.p.prop);
        r.part((b) => { const [x, y] = r.at(0.92, 0.1); bone(b, x, y, (x + hx) / 2 + 2, Math.min(y, hy) - 4, 3); bone(b, (x + hx) / 2 + 2, Math.min(y, hy) - 4, hx, hy, 2.8); ball(b, hx, hy, 5, 4.6, B, { gloss: 0.3 }); });
        // 문장 방패
        if (!r.fallen) r.part((b) => {
          const [ox, oy] = r.hand('off', { reach: 2.6, y: 4 }), x = ox, y = oy + (r.p.anim === 'attackA' && r.p.i > 0 ? 6 : 0), s = shape.mirror(shape.poly([[x, y - 22], [x + 15, y - 19], [x + 15, y + 2], [x + 9, y + 14], [x, y + 21]]), x);
          shade(b, s, RAMPS.darkIron, form.bevel(s, b.w, b.h, 4, true), { gloss: 1 });
          const q = shape.mirror(shape.poly([[x, y - 17], [x + 11, y - 15], [x + 11, y + 1], [x + 6.5, y + 10], [x, y + 15]]), x); shade(b, q, cl, form.sphere(x - 2, y - 4, 16, 20), { gloss: 0 });
          ball(b, x, y - 4, 7, 6.4, B, { gloss: 0.3 }); for (const k of [-1, 1]) paint(b, shape.ellipse(x + k * 2.8, y - 4, 1.8, 2.2), M('umber')); for (const a of [0.6, 2.54]) bone(b, x - Math.cos(a) * 8, y + 7 - Math.sin(a) * 3, x + Math.cos(a) * 8, y + 7 + Math.sin(a) * 4, 1.2);
        });
      },
      props: () => [chip(28, 12, (b) => bone(b, 5, 6, 22, 6, 2.2)), chip(22, 18, (b) => { for (let q = 0; q < 3; q++) paint(b, strokeShape([[3, 4 + q * 5], [11, 2 + q * 5], [19, 5 + q * 5]], 2.6, 2), RAMPS.bone[4]); }), chip(16, 26, (b) => spike(b, 8, 24, -1.57, 21, 9, RAMPS.bone))],
    },
    {
      // T12 바닥 꺼뜨린 흑요왕: 흑요석 덩치. 용암 금, 가시 등, 바위 주먹, 열쇠 꾸러미
      id: 'B_T12', strike: 'dash', w: W + 20, h: H + 4, rx: 38, ry: 25, leg: 7, gut: 'lava', juice: row('B_T12').juice, ...ramps(row('B_T12'), rampFrom('#2e2638')), body: kingBody('#a0202a'), leaf: RAMPS.leaf,
      draw(r) {
        const ob = rampFrom('#3b3150'), L = RAMPS.fire, hot = r.p.power > 0.5, P = (u: number, v: number): Pt => r.at(u, v);
        r.part((b) => { for (const [u, v, a, l, w] of [[-0.75, -0.5, -2.35, 30, 15], [-0.36, -0.8, -1.9, 36, 15], [0.1, -0.86, -1.52, 34, 15], [0.5, -0.74, -1.1, 34, 14], [0.84, -0.4, -0.7, 26, 13], [-0.98, -0.02, -2.9, 22, 12], [0.98, 0.06, -0.2, 18, 11]] as const) { const [x, y] = P(u, v); shardShape(b, x, y, a, l, w, rampFrom('#57467a')); } });
        const rockArm = (side: 'lead' | 'off'): void => { const [hx, hy] = r.vineArm(side, { ramp: ob, thorns: false, claw: null, w: 3.8, fist: 0 }); r.part((b) => { const p = shape.poly([[hx - 11, hy - 4], [hx - 6, hy - 11], [hx + 5, hy - 11], [hx + 12, hy - 4], [hx + 11, hy + 6], [hx + 3, hy + 11], [hx - 7, hy + 9], [hx - 12, hy + 3]]); shade(b, p, ob, form.bevel(p, b.w, b.h, 5, true), { gloss: 1, contrast: 1.2 }); crack(b, [[Math.round(hx - 7), Math.round(hy - 3)], [Math.round(hx - 2), Math.round(hy + 1)], [Math.round(hx + 3), Math.round(hy - 1)], [Math.round(hx + 6), Math.round(hy + 5)]], L[hot ? 5 : 4], L[2]); }); };
        rockArm('off');
        r.bigFeet({ ramp: ob, kind: 'claw' });
        const pts: Pt[] = [P(-0.5, -0.96), P(0.2, -1.02), P(0.74, -0.8), P(1.04, -0.24), P(0.98, 0.46), P(0.66, 0.92), P(-0.1, 1.02), P(-0.72, 0.9), P(-1.02, 0.4), P(-1.03, -0.28), P(-0.84, -0.7)], rock = shape.poly(pts);
        r.body({
          shape: rock, form: form.bevel(rock, r.s.w, r.s.h, 13, true), ribs: 0, gloss: false, cap: 0, shade: { gloss: 1, contrast: 1.2, texture: noiseTexture(13, 7, 0.08) },
          skin: (b, s) => {
            const N: Pt[] = Array.from({ length: 12 }, (_, i) => P(-0.75 + (i % 4) * 0.5 + (hash2(i, 1, 11) - 0.5) * 0.36, -0.66 + Math.floor(i / 4) * 0.66 + (hash2(i, 2, 11) - 0.5) * 0.4));
            paint(b, s, (px, py) => { let a = 1e9, c = 1e9; for (const [qx, qy] of N) { const d = Math.hypot(px + 0.5 - qx, (py + 0.5 - qy) * 1.1); if (d < a) { c = a; a = d; } else if (d < c) c = d; } const g = c - a, low = (py - r.cy) / r.ry; return g < 0.8 + Math.max(0, low) * 0.2 ? L[hot ? 5 : 4] : g < 1.7 + Math.max(0, low) * 0.3 ? L[hot ? 3 : 2] : 0; }, { mode: 'atop' });
            // 날 선 반사
            for (const [a, c] of [[P(-0.86, -0.5), P(-0.6, -0.1)], [P(-0.4, -0.86), P(-0.1, -0.74)], [P(-0.9, 0.1), P(-0.7, 0.5)]] as const) paint(b, shape.capsule(a[0], a[1], c[0], c[1], 1.4, 0.6), r.s.body[5], { mode: 'atop' });
          },
          face: (b) => {
            paint(b, shape.ellipse(r.fx, r.fy + 1, 26, 15), r.s.body[3], { mode: 'atop' });
            r.scowl(b, { w: 14, h: 10, slant: 11, y: -6, glow: L[4], hot: M('cream'), shade: L[3], line: M('ink'), brow: 4 });
            // 깨진 흑요석 조각 이: 크기가 제각각인 큰 조각 몇 개, 사이로 용암빛
            r.mouth(b, { w: 44, y: 7, rest: 10, open: 17, curve: 4, teeth: 'shard', pitch: 9, bite: 12, ember: L, line: M('ink'), toothInk: ob[4], toothShade: ob[3] });
          },
        });
        r.crown({ n: 7, len: 6.4, width: 3.2, stem: 2.6, y: 1 });
        // 안전모처럼 얹은 바위 관
        r.part((b) => { const [x, y] = P(0.04, -0.98); for (const [dx, l] of [[-11, 13], [0, 20], [11, 13]] as const) shardShape(b, x + dx, y + 1, -Math.PI / 2 + dx * 0.03, l, 9, rampFrom('#57467a')); shade(b, shape.round(x - 17, y - 2, 34, 6, 2), RAMPS.copper, form.column(x - 17, 34), { gloss: 1 }); });
        // 열쇠 꾸러미
        r.part((b) => { const [x, y] = P(-0.62, 0.74); paint(b, shape.ring(x, y, 4, 6), RAMPS.gold[4]); for (const k of [-1, 0, 1]) { tube(b, x + k * 3, y + 5, x + k * 5 + r.p.sway, y + 15, 1, 1, RAMPS.gold, { gloss: 1 }); rect(b, Math.round(x + k * 5 + r.p.sway), Math.round(y + 12), 3, 2, RAMPS.gold[3]); } });
        rockArm('lead');
        r.steam(P(-0.2, -1)[0], P(0, -1.1)[1], 2, 22, 2.8, RAMPS.clothGrey);
      },
      props: () => [chip(20, 36, (b) => shardShape(b, 10, 34, -1.57, 30, 15, rampFrom('#57467a'))), chip(20, 20, (b) => { paint(b, shape.ring(10, 7, 3, 5), RAMPS.gold[4]); tube(b, 10, 11, 10, 18, 1.2, 1.2, RAMPS.gold); rect(b, 11, 14, 3, 2, RAMPS.gold[3]); })],
    },
    {
      // T13 쉿, 사서 폐하: 외눈 사서. 사각모와 외알 안경, 책장 날개, 떠다니는 책
      id: 'B_T13', strike: 'throw', w: W + 16, h: H + 18, rx: 28, ry: 26, leg: 17, float: true, gut: 'flesh', juice: row('B_T13').juice, ...ramps(row('B_T13'), rampFrom('#3a4f8f')), body: kingBody('#bc2c3a'), leaf: RAMPS.leaf,
      draw(r) {
        const pg = RAMPS.bone, robe = RAMPS.clothBlue, g = RAMPS.gold, { cx } = r, f = wave(r.p.t) * 0.3 - r.p.power * 0.5;
        // 책장 날개
        if (!r.fallen) for (const k of [-1, 1] as const) r.part((b) => {
          const [x, y] = r.at(k * 0.75, 0);
          for (let q = 4; q >= 0; q--) { const a = -0.85 + q * 0.36 + f, l = 42 - q * 4, c = Math.cos(a) * k, s = Math.sin(a), w = 12; const P: Pt[] = [[x, y], [x + c * l - s * w * 0.4 * k, y + s * l - 8], [x + c * l + 2 * k, y + s * l + 8], [x + c * 8, y + 12]]; poly(b, P, pg[q % 2 ? 3 : 4]); for (let m = 2; m < 6; m++) { const u = m / 7, px = x + c * l * u, py = y + s * l * u + 1; rect(b, Math.round(px - 2), Math.round(py), 4, 1, RAMPS.dark[4], 'atop'); rect(b, Math.round(px - 2), Math.round(py + 3), 3, 1, RAMPS.dark[4], 'atop'); } crack(b, [[Math.round(P[0][0]), Math.round(P[0][1])], [Math.round(P[2][0]), Math.round(P[2][1])]], pg[2]); }
        });
        // 떠다니는 책
        if (!r.fallen) for (const [k, hex, ph] of [[-1, '#a83a4a', 0], [1, '#3f8f5a', 0.5]] as const) r.part((b) => { const x = cx + k * 60, y = r.cy + 14 + wave(r.p.t, ph) * 4 - r.p.power * 14, c = rampFrom(hex), o = 4 + r.p.power * 4; poly(b, [[x, y], [x - 13, y - o], [x - 14, y + 9 - o], [x, y + 11], [x + 14, y + 9 - o], [x + 13, y - o]], c[3]); poly(b, [[x, y + 1], [x - 11, y - o + 1], [x - 11, y + 7 - o], [x, y + 9]], pg[5]); poly(b, [[x, y + 1], [x + 11, y - o + 1], [x + 11, y + 7 - o], [x, y + 9]], pg[4]); for (let q = 0; q < 2; q++) { rect(b, Math.round(x - 8), Math.round(y + q * 3 - o * 0.4 + 2), 5, 1, RAMPS.dark[3]); rect(b, Math.round(x + 4), Math.round(y + q * 3 - o * 0.4 + 2), 5, 1, RAMPS.dark[3]); } });
        r.vineArm('off', { ramp: robe, thorns: false, claw: null, w: 3.8, fist: 2.6, reach: 3.6 });
        r.part((b) => { const [, y] = r.at(0, 0.3), bt = r.bot + 11, sw = r.p.sway * 2 - r.p.lean * 0.8, s = shape.poly([[cx - r.rx * 0.94, y], [cx - r.rx * 0.82 + sw, bt - 3], ...Array.from({ length: 7 }, (_, i): Pt => [cx - r.rx * 0.74 + sw + (r.rx * 1.5 * i) / 6, bt - (i % 2 ? 0 : 5)]), [cx + r.rx * 0.84 + sw, bt - 3], [cx + r.rx * 0.94, y]]); shade(b, s, rampFrom('#2a3560'), (x, yy) => 0.6 - (x - cx) / (r.rx * 2.4) + Math.sin((x - cx) * 0.34) * 0.16 - (yy - y) * 0.003, { gloss: 0 }); paint(b, shape.and(s, boxed((_x, yy) => yy > bt - 9 && yy < bt - 6, 0, 0, b.w, b.h)), g[3], { mode: 'atop' }); });
        r.body({
          n: 2.2, ribs: 6, rib: 0.12, cap: 0, shade: { bounce: 1 },
          face: (b, s) => {
            const st = r.p.eyes, x = r.fx, y = r.fy - 5, w = st === 'wide' ? 32 : 30, h = st === 'wide' ? 25 : 22;
            paint(b, shape.and(s, shape.ellipse(x, y, w / 2 + 4, h / 2 + 4)), (px, py) => r.s.body[py < y - 6 ? (px < x ? 4 : 3) : 2], { mode: 'atop' });
            // 아픔: 감지 않고 짓눌린 틈으로 노려본다(꺾쇠 '><' 대신)
            if (st === 'shut') { r.eyeHalo(b, x, y + 1, w / 2 + 4, h / 2 + 3, M('ember2')); eye(b, Math.round(x - w / 2), Math.round(y - h / 2), w, h, true, { lid: 0.56, low: 0.28, slant: 10, glow: M('lemon'), hot: M('cream'), shade: M('ember2'), line: M('navy'), pupil: [3, 4], look: [2, 0], n: 2.1, slit: true, brow: 4, glint: false }); }
            else {
              r.eyeHalo(b, x, y + 1, w / 2 + 4, h / 2 + 3, M('ember2'));
              eye(b, Math.round(x - w / 2), Math.round(y - h / 2), w, h, true, { lid: st === 'wide' ? 0 : st === 'squint' ? 0.42 : 0.28, slant: 8, glow: r.dim(M('gold4')), hot: r.dim(M('lemon')), shade: r.dim(M('ember2')), line: M('navy'), pupil: [st === 'wide' ? 4 : 5, st === 'wide' ? 5 : 9], look: [2, 0], iris: r.p.power > 0.5 ? M('red3') : M('ember1'), irisR: st === 'wide' ? 6 : 7, n: 2.1, slit: true, brow: 3 });
              for (const [a, d] of [[2.7, 13], [3.6, 13], [0.4, 13.4], [-0.5, 13]] as const) crack(b, [[Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.7)], [Math.round(x + Math.cos(a) * (d - 4)), Math.round(y + Math.sin(a) * (d - 4) * 0.7 + 1)]], M('rose2'));
            }
            r.mouth(b, { w: 30, y: 14, rest: 5, open: 11, curve: 5, teeth: 'jag', pitch: 5, bite: 4, line: M('navy'), ember: RAMPS.fire });
          },
        });
        // 큰 외알 안경
        r.part((b) => { const x = r.fx, y = r.fy - 5; shade(b, shape.ring(x, y, 17.4, 20.4, 0.84), g, form.sphere(x, y, 22, 20), { gloss: 1 }); paint(b, strokeShape([[x + 18, y + 6], [x + 24, y + 18], [x + 18, y + 28]], 1.2, 1.2), g[3]); });
        paint(r.b, shape.rotate(shape.rect(r.fx - 13, r.fy - 13, 3, 8), 0.5, r.fx - 11, r.fy - 9), M('cream'), { mode: 'atop' });
        // 사각모
        r.part((b) => { const [x, y] = r.at(0, -0.84), c = rampFrom('#2a3560'); shade(b, shape.round(x - 17, y - 4, 34, 11, 4), c, form.column(x - 17, 34), { gloss: 0 }); poly(b, [[x - 32, y - 8], [x + 1, y - 18], [x + 33, y - 7], [x, y + 3]], c[4]); poly(b, [[x - 32, y - 8], [x + 1, y - 18], [x, y - 8]], c[5]); poly(b, [[x - 32, y - 8], [x, y + 3], [x, y + 6], [x - 32, y - 5]], c[2]); poly(b, [[x + 33, y - 7], [x, y + 3], [x, y + 6], [x + 33, y - 4]], c[2]); ball(b, x, y - 9, 2.4, 1.8, g, { gloss: 1 }); paint(b, strokeShape([[x, y - 9], [x + 20, y - 8], [x + 27, y - 2], [x + 27 + r.p.sway * 2, y + 10]], 1.6, 1.6), g[4]); shade(b, shape.round(x + 24.5 + r.p.sway * 2, y + 9, 6, 9, 2), g, form.column(x + 24, 6), { gloss: 0 }); });
        r.part((b) => { const [x, y] = r.at(0, -0.78); for (const k of [-1, 1]) leaf(b, [x + k * 14, y + 4], k > 0 ? 0.5 : Math.PI - 0.5, 15, 7, k * 0.9, r.s.leaf, 0, { vein: true }); });
        // 쉿 하는 손
        const lift = r.p.anim === 'idle' ? -2 : 0;
        const [hx, hy] = r.vineArm('lead', { ramp: robe, thorns: false, claw: null, w: 3.8, fist: 2.6, reach: 3.6, y: 2 + lift });
        r.part((b) => tube(b, hx - 2, hy - 2, hx - 3, hy - 10, 1.8, 1.5, robe, { gloss: 0 }));
        // 깃펜
        r.part((b) => { leaf(b, [hx + 4, hy + 4], -1.1 + r.p.prop * 0.4, 26, 8, 0.35, RAMPS.hairWhite); tube(b, hx + 4, hy + 4, hx + 1, hy + 10, 1, 0.6, g); });
        if (r.p.power > 0.4) for (let k = 0; k < 5; k++) { const a = k * 1.26 + r.p.i * 0.6, x = Math.round(r.cx + Math.cos(a) * 46), y = Math.round(r.cy - 6 + Math.sin(a) * 32); sparkle(r.b, x, y, 2, M('gold4')); }
      },
      props: () => [chip(26, 18, (b) => { poly(b, [[2, 4], [13, 2], [24, 5], [24, 14], [13, 12], [2, 14]], rampFrom('#a83a4a')[3]); poly(b, [[4, 5], [13, 4], [13, 11], [4, 12]], RAMPS.bone[5]); poly(b, [[13, 4], [22, 6], [22, 12], [13, 11]], RAMPS.bone[4]); }), chip(36, 16, (b) => poly(b, [[2, 8], [18, 2], [34, 8], [18, 14]], rampFrom('#2a3560')[4])), chip(16, 18, (b) => { poly(b, [[2, 3], [13, 2], [14, 15], [3, 16]], RAMPS.bone[4]); for (const y of [5, 8, 11]) rect(b, 4, y, 8, 1, RAMPS.dark[4]); })],
    },
    {
      // T14 별점 보는 까만 폐하: 밤하늘 몸. 별자리 선, 초승달 관, 도는 행성, 텅 빈 빛 눈
      id: 'B_T14', strike: 'spin', w: W + 16, h: H + 20, rx: 27, ry: 33, leg: 9, gut: 'flesh', juice: row('B_T14').juice, ...ramps(row('B_T14'), rampFrom('#2f3a78')), body: kingBody('#a41e3c'), leaf: RAMPS.leaf, vineRamp: rampFrom('#2e4a3a'),
      draw(r) {
        const g = RAMPS.gold, sky = rampFrom('#2f3a78'), star = M('gold4'), { cx } = r, t = r.p.anim === 'idle' || r.p.anim === 'move' ? r.p.t : r.p.i / 6;
        const planets: readonly (readonly [number, number, string])[] = [[0, 5, '#e07a5a'], [2.1, 4, '#6fd0c8'], [4.2, 6, '#c7a0f0']];
        const orbit = (front: boolean): void => { if (r.fallen) return; for (const [a0, q, hex] of planets) { const a = a0 + t * 6.283 / 3 * 1, x = cx + Math.cos(a) * 56, y = r.cy + 4 + Math.sin(a) * 15; if (Math.sin(a) > 0 === front) r.part((b) => { ball(b, x, y, q, q, rampFrom(hex), { gloss: 0.8 }); if (q > 5) paint(b, shape.sub(shape.rotate(shape.ring(x, y, q + 1, q + 4, 0.3), -0.3, x, y), shape.and(shape.ellipse(x, y, q, q), shape.rect(0, 0, 999, y))), g[4]); }); } };
        orbit(false);
        r.cape(rampFrom('#2a3470'), { w: 1.3, tatter: 4 });
        if (!r.fallen) r.part((b) => { const [x, y] = r.at(0, -0.2); for (let k = 0; k < 9; k++) { const a = Math.PI + (k / 8) * Math.PI, d = 43; spike(b, x + Math.cos(a) * (d - 4), y + Math.sin(a) * (d - 8), a, 9 + (k % 2) * 4, 6, g); } paint(b, shape.sub(shape.sector(x, y, 34, 40, Math.PI, Math.PI * 2, 0.9), shape.rect(0, y, 999, 99)), (px) => g[px < x - 14 ? 4 : px < x + 14 ? 3 : 2]); });
        r.vineArm('off', { thorns: false, claw: g, w: 3.4, fist: 3.2 });
        r.bigFeet({ ramp: r.s.limb });
        r.body({
          n: 2.3, ribs: 0, cap: 8, gloss: false, shade: { bounce: 1, bias: 0.04, contrast: 1.15 },
          skin: (b, s) => {
            // 은하수 띠와 별
            // 붉은 몸에 금빛 별자리 문신
            for (let k = 0; k < 18; k++) { const [x, y] = r.at((hash2(k, 1, 6) * 2 - 1) * 0.9, (hash2(k, 2, 6) * 2 - 1) * 0.9); setIf(b, Math.round(x), Math.round(y), hash2(k, r.p.i, 7) > 0.75 ? M('cream') : M('gold4')); }
            const C: Pt[][] = [[[-0.86, 0.1], [-0.7, 0.42], [-0.44, 0.52], [-0.3, 0.8]], [[0.86, -0.1], [0.74, 0.3], [0.9, 0.5], [0.6, 0.76]], [[-0.5, -0.86], [-0.2, -0.7], [0.2, -0.86], [0.5, -0.7]]];
            for (const line of C) { const P = line.map(([u, v]) => r.at(u, v).map(Math.round) as unknown as Pt); crack(b, P, r.s.body[1]); for (const [x, y] of P) sparkle(b, x, y, 1, star); }
          },
          face: (b) => {
            const wide = r.p.eyes === 'wide', shut = r.p.eyes === 'shut', sq = r.p.eyes === 'squint';
            for (const k of [-1, 1]) {
              const x = r.fx + k * 12 - (k > 0 ? 1 : 0), y = r.fy - 4, R = (k < 0 ? 8.4 : 7.6) * (wide ? 1.12 : 1);
              // 아픔(shut)은 눈꼬리만 남긴 가는 쐐기 눈: 꺾쇠 대신 짓눌린 채 노려본다
              const sh = shape.poly(shut ? (k < 0 ? [[x - R, y - 1], [x + R, y + 3], [x + R * 0.7, y + 5], [x - R * 0.5, y + 3]] : [[x - R, y + 3], [x + R, y - 1], [x + R * 0.5, y + 3], [x - R * 0.7, y + 5]]) : k < 0 ? [[x - R, y - 5], [x + R, y + (wide ? -4 : 0)], [x + R * 0.8, y + 6], [x - R * 0.4, y + (sq ? 3 : 7)]] : [[x - R, y + (wide ? -4 : 0)], [x + R, y - 5], [x + R * 0.4, y + (sq ? 3 : 7)], [x - R * 0.8, y + 6]]);
              paint(b, boxed((px, py) => sh(px - 1.5, py) || sh(px + 1.5, py) || sh(px, py - 1.5) || sh(px, py + 1.5), x - R - 3, y - 10, x + R + 3, y + 12), M('ink'), { mode: 'atop' });
              paint(b, sh, (_px, py) => r.dim(py < y - 1 ? M('lemon') : py > y + 4 ? M('gold3') : star), { mode: 'atop' });
              if (shut) paint(b, shape.rect(x, y + 1.5, 2, 2), M('navy'), { mode: 'atop' }); else paint(b, shape.star(x + 1, y + 1.6, wide ? 3 : 4, wide ? 1.2 : 1.6, 4), M('navy'), { mode: 'atop' });
            }
            // 초승달 입: 이 없이 양 끝이 높이 말려 오른 가는 달(B_T15의 톱니 상어 입과 갈린다)
            r.mouth(b, { w: 34, y: 9, rest: 4, open: 12, curve: 11, teeth: 'none', line: M('ink'), ember: RAMPS.fire });
          },
        });
        r.crown({ n: 7, len: 7.4, width: 3.6, stem: 0 });
        // 초승달 관
        r.part((b) => { const [x, y] = r.at(0.02, -1.0); shade(b, shape.round(x - 19, y - 1, 38, 6, 2), g, form.column(x - 19, 38), { gloss: 1 }); shade(b, shape.sub(shape.ellipse(x, y - 14, 13, 13), shape.ellipse(x, y - 19, 11, 11)), g, form.sphere(x, y - 12, 15, 15), { gloss: 1 }); paint(b, shape.star(x, y - 19 - r.p.power * 2, 6.4, 2.6, 4), M('lemon')); for (const k of [-1, 1]) spike(b, x + k * 16, y, -Math.PI / 2 + k * 0.2, 11, 6, g); });
        orbit(true);
        const [hx, hy] = r.vineArm('lead', { thorns: false, claw: g, w: 3.4, fist: 3.2 });
        // 수정 구슬
        r.part((b) => { ball(b, hx + 1, hy - 11, 8, 8, rampFrom('#8fa0ff'), { gloss: 1 }); sparkle(b, Math.round(hx + 2), Math.round(hy - 10), 2 + Math.round(r.p.power * 2), M('lemon')); });
        if (r.p.power > 0.4) for (let k = 0; k < 6; k++) { const a = k * 1.05 + r.p.i * 0.5; sparkle(r.b, Math.round(cx + Math.cos(a) * 50), Math.round(r.cy - 10 + Math.sin(a) * 42), 2 + (k % 2), star); }
      },
      props: () => [chip(26, 22, (b) => shade(b, shape.sub(shape.ellipse(13, 11, 10, 9), shape.ellipse(13, 7, 8.4, 8)), RAMPS.gold, form.sphere(13, 11, 12, 11), { gloss: 1 })), chip(16, 16, (b) => paint(b, shape.star(8, 8, 6.4, 2.6, 4), M('gold4'))), chip(18, 18, (b) => ball(b, 9, 9, 7, 7, rampFrom('#8fa0ff'), { gloss: 1 }))],
    },
    {
      // T15 엎지른 연금 대왕: 콘셉트의 토마토 왕 그대로. 거대한 붉은 몸, 가시 꼭지 왕관, 등 뒤의 굵은 가시 덩굴 촉수,
      // 달아오른 눈과 불빛 새는 톱니 입. 연금술은 허리띠의 시약병과 손의 플라스크로만(초록은 액체에만).
      id: 'B_T15', strike: 'throw', w: W + 30, h: H + 16, rx: 35, ry: 30, leg: 8, gut: 'flesh', juice: row('B_T15').juice, ...ramps(row('B_T15'), rampFrom('#4f7a34')), body: kingBody('#c4221f'), leaf: RAMPS.leaf, vines: 2,
      draw(r) {
        const t = r.p.t, u = r.u, vine = rampFrom('#3a6a28');
        // 등 뒤의 큰 가시 덩굴 촉수 넷: 위로 솟았다가 바깥으로 말린다
        // 위 촉수 둘은 어깨 위로 높이 솟아 바깥으로 말리고, 아래 둘은 옆으로 뻗어 늘어진다
        if (!r.fallen) for (const [k, hi, ph] of [[-1, true, 0], [1, true, 0.5], [-1, false, 0.25], [1, false, 0.75]] as const)
          r.part((b) => {
            const [x, y] = r.at(k * 0.5, hi ? -0.55 : -0.1), sw = Math.sin((t + ph) * Math.PI * 2) * 2.6 * u + (k > 0 ? r.p.lead[1] : r.p.off[1]) * u * 0.5, up = hi;
            const pts: Pt[] = hi
              ? [[x, y], [x + k * r.rx * 0.25, y - r.ry * 1.55], [x + k * r.rx * 1.25, y - r.ry * 1.75 + sw], [x + k * r.rx * 1.55, y - r.ry * 0.85 + sw]]
              : [[x, y], [x + k * r.rx * 0.9, y - r.ry * 0.7], [x + k * r.rx * 1.85, y - r.ry * 0.35 + sw], [x + k * r.rx * 1.75, y + r.ry * 0.4 + sw]];
            tubeCurve(b, pts, 5.2 * u, 1.4 * u, vine, { gloss: 0, bias: -0.06 }, 24);
            const c = bezier(pts, 24), [ex, ey] = c[24];
            tubeCurve(b, [[ex, ey], [ex - k * 3 * u, ey + 3 * u], [ex - k * 4.6 * u, ey + 0.6 * u]], 1.6 * u, 0.8 * u, vine, { gloss: 0 }, 6);
            for (let q = 3; q < 23; q += 2) {
              const [px, py] = c[q], [nx, ny] = c[q + 1], a = Math.atan2(ny - py, nx - px), side = q % 4 === 1 ? 1 : -1, w = 5.2 * u * (1 - q / 28) * 0.45;
              spike(b, px + Math.sin(a) * w * side, py - Math.cos(a) * w * side, a - (Math.PI / 2) * side, (3 + (1 - q / 24) * 3) * u * 0.7, 2 * u, vine);
            }
            if (up) { const [lx, ly] = c[10]; leaf(b, [lx, ly], -Math.PI / 2 - k * 0.5, 7 * u, 3.6 * u, k * 0.5, r.s.leaf, 0, { serrate: true }); }
          });
        r.vineArm('off', { ramp: vine, w: 4.2, fist: 3.8, reach: 6, claw: RAMPS.bone });
        r.bigFeet({ ramp: vine, kind: 'root', spread: 0.5 });
        r.body({
          n: 2.25, ribs: 7, rib: 0.2, cap: 13, shade: { bounce: 1, contrast: 1.12 },
          skin: (b, s) => {
            // 불빛이 비치는 아래쪽과 과즙이 번진 금 몇 줄
            paint(b, shape.and(s, r.sheared(shape.ellipse(r.cx, r.bot + 3, r.rx * 0.9, r.ry * 0.4))), (px, py) => ((px + py) % 2 ? RAMPS.fire[2] : 0), { mode: 'atop' });
            for (const c of [[[-0.92, 0.02], [-0.78, 0.18], [-0.84, 0.36]], [[0.9, -0.3], [0.78, -0.16], [0.84, 0.0]]] as const) crack(b, c.map(([q, v]) => r.at(q, v).map(Math.round) as unknown as Pt), r.s.body[1], r.s.body[4]);
          },
          face: (b) => {
            r.scowl(b, { w: 15, h: 11, gap: 10, slant: 11, y: -7, lid: 0.12, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('wine'), brow: 4, pupil: [3, 5], halo: RAMPS.fire[3] });
            // 잭오랜턴 입: 크게 찢어진 톱니, 안에서 불이 샌다
            r.mouth(b, { w: 54, y: 6, rest: 12, open: 19, curve: 9, teeth: 'jag', pitch: 8, bite: 7, ember: RAMPS.fire, line: M('wine'), toothInk: M('bone3'), toothShade: M('bone2') });
          },
        });
        // 시약병 허리띠(초록은 병 속 액체에만)
        r.part((b) => { const [x0, y0] = r.at(-0.86, 0.66), [x1, y1] = r.at(0.86, 0.66), my = Math.max(y0, y1) + 6; paint(b, strokeShape([[x0, y0], [(x0 + x1) / 2, my], [x1, y1]], 4.4, 4.4), RAMPS.leather[3]); paint(b, strokeShape([[x0, y0 - 1.6], [(x0 + x1) / 2, my - 1.6], [x1, y1 - 1.6]], 1, 1), RAMPS.leather[4]); BREWS.forEach((h, i) => { const q = 0.18 + i * 0.21, x = x0 + (x1 - x0) * q, y = y0 + (my - y0) * Math.sin(q * Math.PI) * 1 + 5; flask(b, x, y, 3.8, h, t); }); });
        // 가시 꼭지 왕관(크게)
        r.crown({ n: 7, len: 11, width: 4, stem: 3.2, y: 2 });
        const [hx, hy] = r.vineArm('lead', { ramp: vine, w: 4.4, fist: 4, reach: 6, claw: RAMPS.bone });
        if (!r.fallen) r.part((b) => flask(b, hx + 2, hy - 14, 9, BREWS[3], t));
        r.steam(hx + 2, hy - 34, r.p.power > 0.4 ? 4 : 2, 22, 3.4, rampFrom('#b5e88a'));
      },
      props: () => BREWS.slice(0, 3).map((h) => chip(16, 24, (b) => flask(b, 8, 15, 6, h))),
    },
  ];
}
