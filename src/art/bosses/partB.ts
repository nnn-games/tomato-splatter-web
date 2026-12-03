// 보스 T06~T10: 태엽 전하, 밤백작, 기사왕, 산호 대공, 번개 성하.
import { ball, boxed, createBuf, form, hash2, M, paint, poly, RAMPS, rampFrom, setPx, shade, shape, sparkle, tube, tubeCurve, type PixelBuf, type Pt, type Ramp } from '@/art/core';
import { strokeShape } from '../enemies/rig';
import { wave } from '@/art/registry';
import { batWing, featherWing } from '../enemies/silver';
import { leaf, ramps, setIf, spike } from '../enemies/rig';
import { band, chip, H, W, type BossRows } from './partA';
import { kingBody, type BossArt } from './rig';

/** 톱니바퀴 도형 */
export const gearShape = (cx: number, cy: number, R: number, n: number, rot: number, hole = 0.3) => boxed((x, y) => { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / R, a = ((((Math.atan2(dy, dx) + rot) * n) / (Math.PI * 2)) % 1 + 2) % 1; return d >= hole && (d <= 0.8 || (d <= 1 && Math.abs(a - 0.5) < 0.27)); }, cx - R, cy - R, cx + R, cy + R);
const gear = (b: PixelBuf, cx: number, cy: number, R: number, n: number, rot: number, m: Ramp, hole = 0.3): void => shade(b, gearShape(cx, cy, R, n, rot, hole), m, form.sphere(cx, cy, R * 1.2, R * 1.2), { gloss: 1, contrast: 1.2, metal: true });

export function bossesB(row: BossRows): BossArt[] {
  return [
    {
      // T06 째깍 태엽 전하: 배에 시계판, 등에 태엽 열쇠, 톱니 관, 쇠손
      id: 'B_T06', strike: 'slam', w: W + 20, h: H, rx: 31, ry: 28, leg: 8, gut: 'flesh', juice: row('B_T06').juice, ...ramps(row('B_T06'), RAMPS.bronze), body: kingBody('#c43a2c'), leaf: RAMPS.leaf,
      draw(r) {
        const br = RAMPS.bronze, g = RAMPS.gold, cp = RAMPS.copper, t = r.p.anim === 'idle' || r.p.anim === 'move' ? r.p.t : r.p.i / 6, tick = Math.floor(t * 6) / 6;
        // 등의 태엽 열쇠
        r.part((b) => { const [x, y] = r.at(-0.86, -0.4), a = tick * Math.PI * 2; tube(b, x + 4, y + 2, x - 15, y - 7, 3, 3, RAMPS.darkIron, { gloss: 1 }); const kx = x - 19, ky = y - 9, sq = Math.max(0.25, Math.abs(Math.cos(a))); for (const k of [-1, 1]) shade(b, shape.sub(shape.ellipse(kx, ky + k * 11 * sq, 6.4, 8.6 * Math.max(0.5, sq)), shape.ellipse(kx, ky + k * 11 * sq, 2.6, 4 * Math.max(0.4, sq))), g, form.sphere(kx, ky + k * 11 * sq, 8, 10), { gloss: 1 }); });
        // 뒤 톱니
        r.part((b) => { const [x, y] = r.at(0.72, -0.72); gear(b, x, y, 14, 10, -tick * 0.63, cp); });
        r.part((b) => { const [x, y] = r.at(-0.5, -0.9); gear(b, x, y, 11, 8, tick * 0.8, g); });
        r.vineArm('off', { ramp: RAMPS.darkIron, thorns: false, claw: br, w: 2.4, fist: 2.6, reach: 4 });
        r.bigFeet({ ramp: RAMPS.darkIron });
        r.body({
          n: 2.5, ribs: 8, rib: 0.16, cap: 0, shade: { gloss: 1, contrast: 1.3, metal: false, bounce: 1 },
          skin: (b, s) => {
            band(r, b, s, -0.66, 7, cp, 9);
            // 시계판
            const [x, y] = r.at(0.16, 0.68), R = 11;
            paint(b, shape.and(s, shape.ellipse(x, y, R + 3, R + 1)), (px) => g[px < x - 5 ? 5 : px < x + 6 ? 4 : 2], { mode: 'atop' }); paint(b, shape.and(s, shape.ellipse(x, y, R + 0.4, R - 1.4)), M('umber'), { mode: 'atop' }); paint(b, shape.and(s, shape.ellipse(x, y, R - 0.6, R - 2.4)), (px, py) => (px + py < x + y - 8 ? M('cream') : px + py > x + y + 9 ? M('bone2') : M('bone3')), { mode: 'atop' });
            for (let k = 0; k < 12; k++) { const a = k * 0.5236; setIf(b, Math.round(x + Math.cos(a) * (R - 3) - 0.5), Math.round(y + Math.sin(a) * (R - 4.6) - 0.5), k % 3 ? M('brown3') : M('umber')); }
            const a1 = tick * 6.283 - 1.57, a2 = tick * 1.2 - 2.4;
            paint(b, shape.capsule(x, y, x + Math.cos(a1) * 7.4, y + Math.sin(a1) * 6.4, 1, 0.6), M('red2'), { mode: 'atop' }); paint(b, shape.capsule(x, y, x + Math.cos(a2) * 5, y + Math.sin(a2) * 4.4, 1.3, 0.9), M('umber'), { mode: 'atop' }); paint(b, shape.ellipse(x, y, 1.6, 1.6), g[3], { mode: 'atop' });
          },
          face: (b) => {
            r.scowl(b, { w: 12, h: 10, slant: 8, y: -8, lid: 0.14, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('umber'), brow: 3 });
            r.mouth(b, { w: 34, y: 2, rest: 6, open: 10, curve: 4, teeth: 'jag', pitch: 6, bite: 4, line: M('umber'), ember: RAMPS.fire, toothInk: M('bone3'), toothShade: M('bone2') });
          },
        });
        // 왼눈 확대경
        r.part((b) => { const x = r.fx - 11, y = r.fy - 8; shade(b, shape.ring(x, y, 7, 9.6), g, form.sphere(x, y, 11, 11), { gloss: 1 }); tube(b, x - 9, y - 2, x - 18, y - 8, 1.2, 1.2, cp); });
        // 톱니 왕관
        r.part((b) => { const [x, y] = r.at(0.05, -0.98); const n = 7; for (let k = 0; k < n; k++) { const u = (k / (n - 1)) * 2 - 1, xx = x + u * 19, hh = 11 + (k === 3 ? 5 : 0); poly(b, [[xx - 3, y + 4 - u * u * 1], [xx - 2.6, y - hh + u * u * 4], [xx + 2.6, y - hh + u * u * 4], [xx + 3, y + 4]], g[u < -0.3 ? 5 : u < 0.4 ? 4 : 3]); } shade(b, shape.round(x - 23, y - 3, 46, 8, 3), g, form.column(x - 23, 46), { gloss: 1, contrast: 1.2 }); for (const dx of [-14, 0, 14]) ball(b, x + dx, y + 1, 2.6, 2.6, RAMPS.tomato, { gloss: 1 }); });
        r.crown({ n: 7, len: 6, width: 3, stem: 2.6, y: -6 });
        r.steam(r.at(0.9, -0.6)[0], r.at(0, -0.7)[1], r.p.power > 0.4 ? 4 : 2, 22, 3, RAMPS.hairWhite);
        r.vineArm('lead', { ramp: RAMPS.darkIron, thorns: false, claw: br, w: 5.2, fist: 6.6, reach: 8 });
        { const [hx, hy] = r.hand('lead', { reach: 6, y: 4 }); r.part((b) => gear(b, hx, hy, 7.4, 8, tick * 1.2, g, 0.34)); }
      },
      props: () => [chip(28, 28, (b) => gear(b, 14, 14, 12, 9, 0, RAMPS.copper)), chip(22, 22, (b) => gear(b, 11, 11, 9, 8, 0.2, RAMPS.gold)), chip(14, 22, (b) => shade(b, shape.sub(shape.ellipse(7, 11, 5.4, 9), shape.ellipse(7, 11, 2, 4)), RAMPS.gold, form.sphere(7, 11, 7, 11), { gloss: 1 }))],
    },
    {
      // T07 망토 밟은 밤백작: 박쥐 망토와 높은 깃, 흔들리는 송곳니, 크라바트 보석
      id: 'B_T07', strike: 'dash', w: W + 8, h: H + 16, rx: 27, ry: 27, leg: 20, float: true, gut: 'flesh', juice: row('B_T07').juice, ...ramps(row('B_T07'), RAMPS.clothBlack), body: kingBody('#b41e38'), leaf: RAMPS.leaf, vineRamp: rampFrom('#3a4a2c'),
      draw(r) {
        const cl = rampFrom('#4b2c5c'), lin = rampFrom('#b3203c'), bone = rampFrom('#3a2440'), f = r.p.power * -0.8 + (r.p.anim === 'attackB' ? 0.4 : 0) + r.p.sway * 0.1;
        const [lx, ly] = r.at(-0.7, -0.2), [rx, ry] = r.at(0.7, -0.22);
        if (!r.fallen && (r.p.power > 0.3 || r.p.anim === 'enrage')) { batWing(r, rx, ry, 1, f, 44, lin, bone); batWing(r, lx, ly, -1, f, 46, lin, bone); }
        r.cape(cl, { w: 1.3, tatter: 5, trail: 8 });
        r.collar(cl, lin, 15);
        r.vineArm('off', { ramp: cl, thorns: false, claw: RAMPS.bone, w: 3, fist: 2.4, reach: 4 });
        r.bigFeet({ ramp: cl });
        r.body({
          n: 2.2, ribs: 5, rib: 0.12, cap: 0, shade: { bounce: 1, contrast: 1.15, gloss: 0.4 },
          skin: (b, s) => {
            // 흰 셔츠 앞섶과 조끼
            paint(b, shape.and(s, boxed((x, y) => y > r.cy + r.ry * 0.52 + Math.abs(x - r.cx) * 0.02, 0, 0, b.w, b.h)), (px) => cl[px < r.cx - 12 ? 4 : px < r.cx + 8 ? 3 : 2], { mode: 'atop' });
          },
          face: (b) => {
            // 창백한 눈가
            for (const k of [-1, 1]) paint(b, shape.ellipse(r.fx + k * 10.5 - (k > 0 ? 1 : 0), r.fy - 3, 9.4, 7.6), r.s.body[1], { mode: 'atop' });
            r.scowl(b, { w: 12, h: 9, slant: 8, y: -4, gap: 7, lid: 0.24, glow: M('ember2'), hot: M('gold4'), shade: M('red3'), line: M('ink'), brow: 3 });
            r.mouth(b, { w: 28, y: 6, rest: 5, open: 12, curve: 6, teeth: 'fangs', bite: 7, line: M('ink'), tongue: M('red3'), lower: false, smirk: 4 });
            // 흔들리는 송곳니
            const x = r.fx - 7 + Math.round(wave(r.p.t)), y = r.fy + 8; poly(b, [[x - 2, y], [x + 2, y], [x + (r.p.i % 2 ? 1 : -1), y + 7]], M('cream'), 'atop');
          },
        });
        // 빗어 넘긴 가시 꼭지(이마로 뾰족하게 내려온 잎 하나)
        r.crown({ n: 7, len: 8, width: 4, stem: 3, y: 1 });
        r.part((b) => { const [x, y] = r.at(0.04, -0.9); leaf(b, [x, y - 1], Math.PI / 2 + 0.05, 12, 6, 0, RAMPS.leaf, 0, { serrate: true }); });
        // 크라바트
        r.part((b) => { const [x, y] = r.at(0.14, 0.62), w = RAMPS.hairWhite; for (const [dx, l, ww] of [[-5, 13, 8], [5, 12, 8], [0, 17, 9]] as const) leaf(b, [x + dx * 0.4, y], Math.PI / 2 - dx * 0.09 + r.p.sway * 0.06, l, ww, 0.1, w); ball(b, x, y + 1, 3.6, 3.6, RAMPS.tomato, { gloss: 1 }); });
        // 앞자락
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.94, 0.1), g = r.ground; poly(b, [[x, y - 4], [x + k * 9, y + 6], [x + k * 8, g - 3], [x - k * 4, g - 1], [x - k * 10, r.bot + 1]], cl[k < 0 ? 4 : 3]); poly(b, [[x, y - 2], [x - k * 1, y + 8], [x - k * 4, g - 1], [x - k * 10, r.bot + 1]], lin[k < 0 ? 3 : 2]); } });
        const [hx, hy] = r.vineArm('lead', { ramp: cl, thorns: false, claw: RAMPS.bone, w: 3, fist: 2.4, reach: 5 });
        // 지팡이
        r.part((b) => { tube(b, hx - 2, hy - 12, hx + 4 + r.p.prop * 5, Math.min(hy + 22, r.ground + 3), 1.4, 1.2, RAMPS.obsidian, { gloss: 1 }); ball(b, hx - 2.4, hy - 14, 3.6, 3.4, RAMPS.bone, { gloss: 0.6 }); setPx(b, Math.round(hx - 4), Math.round(hy - 15), M('red3')); setPx(b, Math.round(hx - 1), Math.round(hy - 15), M('red3')); });
      },
      props: () => [chip(34, 24, (b) => { const s = rampFrom('#b3203c'); poly(b, [[2, 4], [18, 2], [32, 12], [26, 14], [22, 21], [15, 15], [6, 20]], s[3]); paint(b, shape.capsule(3, 4, 18, 3, 1.4), rampFrom('#3a2440')[2]); }), chip(8, 14, (b) => poly(b, [[1, 2], [7, 2], [4, 12]], M('cream')))],
    },
    {
      // T08 콧바람 기사왕: 날개 투구, 큰 콧구멍, 긴 창. 떨리는 무릎
      id: 'B_T08', strike: 'dash', w: W + 22, h: H + 6, rx: 29, ry: 26, leg: 11, gut: 'flesh', juice: row('B_T08').juice, ...ramps(row('B_T08'), rampFrom('#4a6a8f')), body: kingBody('#cc3a30'), leaf: RAMPS.leaf,
      draw(r) {
        const st = rampFrom('#8fb2d6'), wing = RAMPS.hairWhite, sc = RAMPS.clothTeal, knee = r.p.anim === 'idle' ? (r.p.i % 2 ? 1 : -1) : 0;
        // 나부끼는 목도리
        r.part((b) => { const [x, y] = r.at(-0.7, 0.2); for (const k of [0, 1]) { const pts: Pt[] = [[x + 4, y + k * 4], [x - 14, y - 4 + k * 6 + wave(r.p.t, k * 0.3) * 4], [x - 24 - r.p.lean, y + 8 + k * 6], [x - 38 - r.p.lean * 2, y + wave(r.p.t, 0.4 + k * 0.2) * 6 + k * 8]]; shade(b, strokeShape(pts, 10, 5), sc, (px, py) => 0.55 + Math.sin(px * 0.3 + py * 0.1) * 0.28, { gloss: 0 }); } });
        r.vineArm('off', { ramp: st, thorns: false, claw: null, w: 3.6, fist: 3.2 });
        r.bigFeet({ ramp: st, spread: 0.44 });
        if (knee) r.part((b) => { for (const k of [-1, 1]) { const x = r.cx + k * 15 + knee, y = r.ground - 8; paint(b, shape.rect(x + k * 11, y, 1, 4), M('frost')); paint(b, shape.rect(x + k * 14, y - 1, 1, 4), M('frost')); } }, { outline: false });
        r.body({
          n: 2.3, ribs: 6, rib: 0.14, cap: 0,
          skin: (b, s) => {
            paint(b, shape.and(s, boxed((x, y) => y > r.cy + r.ry * 0.62 + ((x - r.cx) / r.rx) ** 2 * -5, 0, 0, b.w, b.h)), (px, py) => { const u = (px - r.cx) / r.rx; return st[py < r.cy + r.ry * 0.68 ? 5 : u < -0.4 ? 4 : u < 0.3 ? 3 : 2]; }, { mode: 'atop' });
          },
          face: (b) => {
            // 치켜 올린 눈썹과 빛나는 눈으로 사악하게
            for (const k of [-1, 1]) r.eyeHalo(b, r.fx + k * 10 - (k > 0 ? 1 : 0), r.fy - 3, 10, 7, M('ember2'));
            r.eyes(b, { w: 12, h: 10, gap: 8, y: -4, slant: 7, lid: 0.2, pupil: [3, 5], look: [1, 1], far: 2, thick: 3, slit: true, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), brow: 3, n: 2.4 });
            // 큰 코
            const x = r.fx + 1, y = r.fy + 5; ball(b, x, y, 6, 4.6, r.s.body, { gloss: 0.4, bias: 0.04, mode: 'atop' });
            for (const k of [-1, 1]) paint(b, shape.ellipse(x + k * 2.6, y + 2.4, 1.4 + r.p.power * 0.8, 1.1 + r.p.power * 0.6), M('wine'), { mode: 'atop' });
            // 콧구멍 밑의 짧게 처진 입과 송곳니 둘
            r.mouth(b, { w: 18, y: 15, rest: 4, open: 9, curve: -1.4, teeth: 'fangs', bite: 6, lower: false, ember: RAMPS.fire });
          },
        });
        // 날개 투구
        const [tx, ty] = r.at(0, -0.5);
        for (const k of [-1, 1] as const) featherWing(r, tx + k * 25, ty - 2, k, -0.45 + r.p.sway * 0.14 - r.p.power * 0.4, 24, wing, 5);
        r.part((b) => {
          const s = r.sheared(boxed((x, y) => { const u = (x - r.cx) / (r.rx * 1.02), v = (y - r.cy) / (r.ry * 1.12); return Math.abs(u) ** 2.3 + Math.abs(v) ** 2.3 <= 1 && y < r.cy - r.ry * 0.44 + u * u * 4; }, 0, 0, b.w, b.h));
          shade(b, s, st, form.sphere(r.cx, r.cy, r.rx, r.ry * 1.15), { gloss: 1, contrast: 1.2 });
          paint(b, shape.and(s, boxed((x, y) => { const u = (x - r.cx) / (r.rx * 1.02); return y > r.cy - r.ry * 0.44 + u * u * 4 - 5; }, 0, 0, b.w, b.h)), (px) => RAMPS.gold[px < r.cx - 12 ? 5 : px < r.cx + 10 ? 4 : 2], { mode: 'atop' });
          const [x, y] = r.at(0.1, -0.78); ball(b, x, y + 2, 4, 4, RAMPS.lightning, { gloss: 1 });
        });
        r.part((b) => { const [x, y] = r.at(0, -1.1); shade(b, shape.round(x - 5, y - 2, 10, 6, 2), RAMPS.gold, form.column(x - 5, 10), { gloss: 1 }); for (const [a, l, c] of [[-2.1, 26, -0.9], [-2.6, 22, -0.8], [-1.6, 20, -0.9]] as const) leaf(b, [x, y], a - r.p.lean * 0.015, l, 11, c - r.p.sway * 0.15, RAMPS.leaf, 0, { vein: true, serrate: true }); });
        const [hx, hy] = r.hand('lead', { reach: 6, y: 4 });
        // 긴 창
        const lance = createBuf(20, 84); tube(lance, 10, 80, 10, 56, 2.2, 2.4, RAMPS.leather, { gloss: 0 }); poly(lance, [[10, 1], [15.5, 50], [4.5, 50]], st[3]); poly(lance, [[10, 1], [10, 50], [4.5, 50]], st[5]); poly(lance, [[10, 1], [15.5, 50], [12.6, 50]], st[2]); for (let y = 10; y < 48; y += 9) paint(lance, shape.poly([[0, y + 6], [20, y], [20, y + 3], [0, y + 9]]), sc[3], { mode: 'atop' }); shade(lance, shape.ellipse(10, 52, 8.6, 4.4), RAMPS.gold, form.sphere(10, 51, 9, 5), { gloss: 1 });
        r.hold(lance, 10, 62, hx, hy, 0.45 + r.p.prop * 0.75);
        r.vineArm('lead', { ramp: st, thorns: false, claw: null, w: 3.8, fist: 3.4 });
        // 콧바람
        if (r.p.power > 0.3 && !r.fallen) for (const k of [-1, 1]) r.part((b) => { for (let q = 0; q < 3; q++) ball(b, r.fx + 1 + k * (8 + q * 7) + r.p.i, r.fy + 12 + q * 4, 3.6 - q * 0.7, 2.8 - q * 0.5, wing, { gloss: 0 }); });
      },
      props: () => [chip(30, 22, (b) => { for (let k = 0; k < 5; k++) leaf(b, [4, 18], -1.3 + k * 0.32, 24 - k * 3, 7, 0.4, RAMPS.hairWhite); }), chip(12, 40, (b) => { poly(b, [[6, 2], [10, 36], [2, 36]], rampFrom('#8fb2d6')[3]); poly(b, [[6, 2], [6, 36], [2, 36]], rampFrom('#8fb2d6')[5]); })],
    },
    {
      // T09 짠물 든 산호 대공: 산호 관, 조개 어깨, 촉수 다리, 삼지창
      id: 'B_T09', strike: 'throw', w: W + 16, h: H + 6, rx: 35, ry: 24, leg: 11, vines: 2, gut: 'flesh', juice: row('B_T09').juice, ...ramps(row('B_T09'), rampFrom('#c0564f')), body: kingBody('#d04232'), leaf: RAMPS.leaf, vineRamp: rampFrom('#2f6a5a'),
      draw(r) {
        const coral = rampFrom('#f2a0a8'), shell = rampFrom('#e8d2b8'), sea = rampFrom('#2f7f86'), tl = RAMPS.clothTeal, { cx } = r;
        // 해초 망토
        r.part((b) => { for (let k = 0; k < 9; k++) { const x = cx - 34 + k * 7.5, [, y] = r.at(0, -0.1); leaf(b, [cx + (x - cx) * 0.6, y], Math.PI / 2 + (cx - x) * 0.012 + wave(r.p.t, k * 0.13) * 0.1, r.ground - y - 2 + (k % 2) * 3, 13, (cx - x) * -0.012, sea, k % 2 ? -1 : 0, { vein: true }); } });
        // 촉수 다리
        r.part((b) => { for (const [k, ph] of [[-1.15, 0.1], [-0.65, 0.5], [0.65, 0.8], [1.15, 0.3], [0, 0.6]] as const) { const x = cx + k * 20, w = wave(r.p.t, ph) * 3, g = r.ground - 1; tubeCurve(b, [[cx + k * 14, r.bot - 8], [x + w * 0.4, g - 8], [x + k * 5 + w, g - 2], [x + k * 14 + w, g - 5]], 12, 3, r.s.limb, { gloss: 0, bias: Math.abs(k) < 0.8 ? 0.04 : -0.08 }, 12); for (let q = 0; q < 3; q++) setIf(b, Math.round(x + k * (q * 4) + w * 0.5), Math.round(g - 4 + q * 0.4), coral[4]); } });
        r.vineArm('off', { ramp: r.s.limb, thorns: false, claw: null, w: 3.6, fist: 3.4 });
        // 뒤 산호 가지
        const [tx, ty] = r.at(0, -0.88);
        const branch = (b: PixelBuf, x: number, y: number, a: number, l: number, w: number, d: number): void => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; tube(b, x, y, ex, ey, w, w * 0.8, coral, { gloss: 0.4 }); if (d > 0) { branch(b, ex, ey, a - 0.5, l * 0.7, w * 0.8, d - 1); branch(b, ex, ey, a + 0.45, l * 0.66, w * 0.8, d - 1); } else ball(b, ex, ey, w * 1.1, w * 1.1, coral, { gloss: 0.8, bias: 0.1 }); };
        r.part((b) => { for (const [dx, a, l] of [[-20, -2.15, 11], [0, -1.57, 13], [20, -1.0, 11], [-10, -1.8, 10], [11, -1.35, 10]] as const) branch(b, tx + dx, ty + 4 + Math.abs(dx) * 0.2, a + r.p.sway * 0.03, l, 3.2, 2); });
        r.body({
          n: 2.3, ribs: 6, rib: 0.16, cap: 6,
          skin: (b, s) => {
            for (const [u, v, q] of [[-0.8, 0.3, 4], [-0.6, 0.6, 3], [0.85, 0.2, 3.4], [0.66, 0.62, 4], [-0.7, -0.5, 3]] as const) { const [x, y] = r.at(u, v); paint(b, shape.and(s, shape.ellipse(x, y, q, q * 0.85)), shell[4], { mode: 'atop' }); paint(b, shape.and(s, shape.ellipse(x + 0.6, y + 0.6, q * 0.6, q * 0.5)), shell[2], { mode: 'atop' }); paint(b, shape.ellipse(x + 0.4, y + 0.4, q * 0.3, q * 0.3), shell[1], { mode: 'atop' }); }
          },
          face: (b) => {
            r.scowl(b, { w: 13, h: 10, slant: 8, y: -5, lid: 0.22, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('navy'), brow: 3 });
            // 심해어 바늘 이: 위아래로 엇갈린 가늘고 긴 이
            r.mouth(b, { w: 34, y: 7, rest: 7, open: 14, curve: 3, teeth: 'needle', pitch: 7, bite: 10, lower: true, line: M('navy'), ember: RAMPS.fire, toothInk: M('frost'), toothShade: M('teal4') });
            // 아가미
            for (const q of [0, 1, 2]) { const [x, y] = r.at(-0.84 + q * 0.09, -0.06 + q * 0.04); paint(b, strokeShape([[x, y - 4], [x - 1.6, y], [x, y + 4]], 1.3, 1), r.s.body[1], { mode: 'atop' }); }
          },
        });
        // 조개 어깨
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.98, 0.0), s = shape.and(shape.ellipse(x, y + 5, 14, 13), shape.rect(0, 0, 999, y + 6)); shade(b, s, shell, form.sphere(x, y + 4, 15, 15), { gloss: 0.6, bias: k > 0 ? -0.06 : 0 }); for (let q = -2; q <= 2; q++) paint(b, shape.and(s, shape.capsule(x, y + 6, x + q * 6, y - 8 + Math.abs(q) * 2, 0.6)), shell[2], { mode: 'atop' }); } });
        r.crown({ n: 7, len: 6.6, width: 3.4, stem: 0, y: 0.6 });
        // 진주 관
        r.part((b) => { const s = strokeShape([[tx - 24, ty + 6], [tx, ty + 1], [tx + 24, ty + 6]], 6, 6); shade(b, s, RAMPS.gold, form.barrel(ty, 8), { gloss: 1 }); for (const dx of [-18, -9, 0, 9, 18]) ball(b, tx + dx, ty + 3.4 + Math.abs(dx) * 0.1, 2.8, 2.8, RAMPS.clothWhite, { gloss: 1 }); });
        // 불가사리
        r.part((b) => { const [x, y] = r.at(0.62, -0.56); paint(b, shape.star(x, y, 7, 3.2, 5, 0.3), RAMPS.clothOrange[3]); paint(b, shape.star(x - 0.6, y - 0.6, 4.4, 2, 5, 0.3), RAMPS.clothOrange[4]); });
        const [hx, hy] = r.hand('lead', { reach: 6, y: 4 });
        const tri = createBuf(28, 74); tube(tri, 14, 72, 14, 22, 2, 2, tl, { gloss: 0.6 }); for (const dx of [-9, 0, 9]) poly(tri, [[14 + dx - 2.2, 16], [14 + dx, dx ? 2 : 0], [14 + dx + 2.2, 16]], RAMPS.gold[4]); paint(tri, strokeShape([[5, 14], [6, 22], [14, 22], [22, 22], [23, 14]], 3.4, 3.4), RAMPS.gold[3]); ball(tri, 14, 24, 3.6, 3.2, RAMPS.ice, { gloss: 1 });
        if (!r.fallen) r.hold(tri, 14, 48, hx, hy, 0.2 + r.p.prop * 0.85);
        r.vineArm('lead', { ramp: r.s.limb, thorns: false, claw: null, w: 3.8, fist: 3.6 });
        if (r.p.power > 0.3) for (let k = 0; k < 5; k++) { const q = (r.p.t + k * 0.2) % 1; r.part((b) => ball(b, r.cx - 50 + k * 25, r.ground - 10 - q * 50, 2.4 + (k % 2), 2.4 + (k % 2), RAMPS.ice, { gloss: 1 })); }
      },
      props: () => [chip(26, 30, (b) => { tube(b, 13, 28, 13, 14, 3, 2.6, rampFrom('#f2a0a8')); tube(b, 13, 15, 5, 6, 2.6, 2, rampFrom('#f2a0a8')); tube(b, 13, 15, 21, 4, 2.6, 2, rampFrom('#f2a0a8')); }), chip(26, 18, (b) => shade(b, shape.and(shape.ellipse(13, 16, 11, 13), shape.rect(0, 0, 26, 17)), rampFrom('#e8d2b8'), form.sphere(13, 15, 12, 14)))],
    },
    {
      // T10 찌릿후광 성하: 곤두선 잎 머리, 번개 후광, 흰 성의와 날개. 떠 있다
      id: 'B_T10', strike: 'spin', w: W + 24, h: H + 22, rx: 27, ry: 25, leg: 18, float: true, gut: 'flesh', juice: row('B_T10').juice, ...ramps(row('B_T10'), rampFrom('#d8c48a')), body: kingBody('#d4483a'), leaf: RAMPS.leaf,
      draw(r) {
        const w = RAMPS.hairWhite, g = RAMPS.gold, zap = RAMPS.lightning, f = wave(r.p.t) * 0.4 - r.p.power * 0.7, { cx } = r;
        const [lx, ly] = r.at(-0.8, 0), [rx, ry] = r.at(0.8, -0.04);
        if (!r.fallen) { featherWing(r, rx, ry, 1, f, 44, w, 7); featherWing(r, lx, ly, -1, f, 46, w, 7); }
        // 후광
        const [hx, hy] = r.at(0, -0.86);
        if (!r.fallen) {
          r.part((b) => { paint(b, shape.ring(hx, hy, 30, 34), g[4]); paint(b, shape.ring(hx, hy, 31, 32.4), M('lemon')); for (let k = 0; k < 12; k++) { const a = k * 0.5236 + r.p.t * 0.5236, l = k % 2 ? 8 : 5; spike(b, hx + Math.cos(a) * 33, hy + Math.sin(a) * 33, a, l, 5, g); } });
          for (let k = 0; k < 3; k++) { const a = k * 2.1 + r.p.i * 1.1, pts: Pt[] = []; for (let q = 0; q <= 5; q++) { const aa = a + q * 0.18, d = 38 + (hash2(q, k * 5 + r.p.i, 3) - 0.5) * 10; pts.push([hx + Math.cos(aa) * d, hy + Math.sin(aa) * d]); } for (let q = 1; q < pts.length; q++) { paint(r.b, shape.capsule(pts[q - 1][0], pts[q - 1][1], pts[q][0], pts[q][1], 1.1), zap[3]); } for (let q = 1; q < pts.length; q++) paint(r.b, shape.capsule(pts[q - 1][0], pts[q - 1][1], pts[q][0], pts[q][1], 0.55), M('lemon')); }
        }
        r.vineArm('off', { ramp: w, thorns: false, claw: null, w: 4, fist: 2.6, reach: 4 });
        // 성의 자락
        r.part((b) => {
          const [, y] = r.at(0, 0.2), bt = r.bot + (r.fallen ? 3 : 12), sw = r.p.sway * 2 - r.p.lean * 0.8, s = shape.poly([[cx - r.rx * 0.95, y], [cx - r.rx * 0.8 + sw * 0.5, bt - 4], ...Array.from({ length: 7 }, (_, i): Pt => [cx - r.rx * 0.72 + sw + (r.rx * 1.44 * i) / 6, bt - (i % 2 ? 0 : 4)]), [cx + r.rx * 0.8 + sw * 0.5, bt - 4], [cx + r.rx * 0.95, y]]);
          shade(b, s, w, (x, yy) => 0.7 - (x - cx) / (r.rx * 2.6) + Math.sin((x - cx) * 0.36) * 0.17 - ((yy - y) / 40) * 0.1, { gloss: 0 });
          paint(b, shape.and(s, boxed((_x, yy) => yy > bt - 8 && yy < bt - 5, 0, 0, b.w, b.h)), g[4], { mode: 'atop' });
        });
        r.body({
          n: 2.2, ribs: 6, rib: 0.1, cap: 8, shade: { bounce: 1 },
          face: (b) => {
            // 경건한 척 반쯤 내리뜬 눈, 그 아래로 번쩍이는 노란 빛
            r.scowl(b, { w: 12, h: 10, slant: 7, y: -3, lid: r.p.eyes === 'open' && r.p.power < 0.5 ? 0.42 : 0.08, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('navy'), brow: 3, pupil: [2, 3] });
            // 자비로운 척 활짝 웃는 입: 가지런한 네모 이가 위아래로 빽빽하다
            r.mouth(b, { w: 30, y: 8, rest: 5, open: 12, curve: 7, teeth: 'square', pitch: 4, bite: 5, lower: true, line: M('umber'), ember: RAMPS.lightning, toothInk: M('cream') });
          },
        });
        // 어깨띠
        r.part((b) => { const [x, y] = r.at(0, 0.5), hang = r.fallen ? 5 : 18; for (const k of [-1, 1]) { const s = shape.poly([[x + k * r.rx * 0.9, y - 8], [x + k * r.rx * 0.62, y - 3], [x + k * 5, r.bot], [x + k * 5, r.bot + hang], [x + k * 12, r.bot + hang], [x + k * 13, r.bot - 2], [x + k * r.rx * 0.96, y]]); shade(b, s, RAMPS.clothBlue, form.gradient(x - 20, y, x + 20, y + 30, 0.85, 0.35), { gloss: 0 }); paint(b, shape.and(s, shape.rect(x + k * 6.6, r.bot + hang - 10, 4, 4)), g[4], { mode: 'atop' }); } });
        // 성하의 모자
        r.part((b) => { const [x, y] = r.at(0.02, -0.8), s = shape.poly([[x - 15, y + 5], [x - 17, y - 10], [x - 1, y - 33], [x + 15, y - 10], [x + 14, y + 5]]); shade(b, s, w, form.column(x - 18, 34), { gloss: 0 }); paint(b, shape.and(s, shape.rect(x - 3, 0, 4, y)), g[4], { mode: 'atop' }); paint(b, shape.and(s, shape.rect(0, y - 2, 999, 5)), (px) => g[px < x ? 5 : 3], { mode: 'atop' }); poly(b, [[x - 1, y - 26], [x + 4, y - 19], [x, y - 18], [x + 3, y - 10], [x - 6, y - 19], [x - 1, y - 20]], zap[3], 'atop'); });
        // 곤두선 잎
        r.part((b) => { const [x, y] = r.at(0, -0.84); for (const k of [-1, 1]) for (const [a, l] of [[0.1, 22], [0.5, 19], [-0.3, 19]] as const) leaf(b, [x + k * 15, y + 5], k > 0 ? a - 0.35 : Math.PI - a + 0.35, l + (r.p.i % 2) * 2, 7, k * -0.35, r.s.leaf, a > 0.3 ? -1 : 0); });
        const [px, py] = r.vineArm('lead', { ramp: w, thorns: false, claw: null, w: 4, fist: 2.6, reach: 4 });
        // 번개 지팡이
        r.part((b) => { tube(b, px - 2, Math.min(py + 22, r.ground + 4), px + 2 + r.p.prop * 6, py - 22, 1.7, 1.5, g, { gloss: 1 }); const tx = px + 2 + r.p.prop * 6, ty = py - 24; poly(b, [[tx + 2, ty - 15], [tx + 8, ty - 3], [tx + 3, ty - 3], [tx + 6, ty + 8], [tx - 6, ty - 4], [tx - 1, ty - 4]], M('gold4')); poly(b, [[tx + 2, ty - 15], [tx + 2, ty - 4], [tx - 6, ty - 4], [tx - 1, ty - 4]], M('lemon')); });
        if (r.p.power > 0.4) for (let k = 0; k < 5; k++) sparkle(r.b, Math.round(px + 2 + Math.cos(k * 1.26 + r.p.i) * 15), Math.round(py - 26 + Math.sin(k * 1.26 + r.p.i) * 13), 2, zap[4]);
      },
      props: () => [chip(30, 34, (b) => { const s = shape.poly([[2, 32], [3, 18], [15, 2], [27, 18], [28, 32]]); shade(b, s, RAMPS.hairWhite, form.column(2, 26)); paint(b, shape.rect(2, 26, 26, 4), RAMPS.gold[4], { mode: 'atop' }); }), chip(26, 12, (b) => paint(b, shape.sector(13, 22, 17, 21, 4, 5.4), RAMPS.gold[4]))],
    },
  ];
}
