// 금 등급 6종의 그림.
import { ball, blit, boxed, form, hash2, M, paint, poly, RAMPS, rampFrom, rect, rotate, setPx, shade, shape, sparkle, stepTones, tube, tubeCurve, type PixelBuf, type Pt } from '@/art/core';
import { strokeShape } from './rig';
import { wave } from '@/art/registry';
import { eye } from './face';
import { bit, drawn, puffs, type Rows } from './normal';
import { crownHat, sack, sceptre, snowball } from './props';
import { crack, leaf, ramps, setIf, spike, type Species } from './rig';

/** 각진 수정 하나(밑이 (x,y), ang 방향) */
export function shardShape(b: PixelBuf, x: number, y: number, ang: number, len: number, w: number, ramp: readonly number[]): void {
  const c = Math.cos(ang), s = Math.sin(ang), P = (a: number, d: number): Pt => [x + c * a - s * d, y + s * a + c * d];
  const L = s < -0.2 || c < 0 ? -1 : 1;
  poly(b, [P(0, -w * 0.42), P(len * 0.55, -w * 0.5), P(len * 1.05, 0), P(len * 0.55, w * 0.5), P(0, w * 0.42)], ramp[3]);
  poly(b, [P(0, 0), P(len * 0.5, 0), P(len * 1.05, 0), P(len * 0.55, w * 0.5 * L), P(0, w * 0.42 * L)], ramp[2]);
  poly(b, [P(0, -w * 0.42 * L), P(len * 0.55, -w * 0.5 * L), P(len * 0.5, -w * 0.1 * L), P(0, -w * 0.1 * L)], ramp[4]);
  poly(b, [P(len * 0.55, -w * 0.5 * L), P(len * 1.05, 0), P(len * 0.5, 0)], ramp[5]);
}

export function goldSpecies(row: Rows): Species[] {
  return [
    {
      // 금덩이 도망꾼: 번쩍이는 금 토마토. 돈 자루를 지고 노려보며 달아난다
      id: 'G_Golden', w: 64, h: 54, rx: 13, ry: 12, leg: 5, style: 'throw', gut: 'gold', ...ramps(row('G_Golden'), RAMPS.gold), body: RAMPS.gold,
      draw(r) {
        const g = r.s.body, [sx, sy] = r.at(-0.98, -0.06), sk = sack(), bounce = r.p.sway;
        r.part((b) => { const t = rotate(sk, -0.5 + bounce * 0.12, { px: 9, py: 3 }); blit(b, t, Math.round(sx - 4 - t.w / 2), Math.round(sy - 4 - t.h / 2 + bounce)); });
        r.feet({ len: 3.6, h: 2, kind: 'stick', spread: 0.42, ramp: RAMPS.bronze });
        r.body({
          ribs: 5, rib: 0.22, n: 2.2, shade: { gloss: 1, contrast: 1.35, bounce: 1 }, cap: 7,
          skin: (b) => { const [x, y] = r.at(0.5, 0.5); crack(b, [[Math.round(x), Math.round(y)], [Math.round(x + 3), Math.round(y + 2)]], g[5]); },
          face: (b) => {
            // 기본 악당 얼굴. 금빛 몸 위에서 묻히지 않게 눈은 주황 불빛, 선은 녹슨 갈색
            // 눈두덩 그늘을 한 단 깔아 금빛 위에서도 눈빛이 선다
            for (const k of [-1, 1]) paint(b, shape.ellipse(r.fx + k * 5 - (k > 0 ? 0.5 : 0), r.fy - 2, 5, 3.6), r.s.body[1], { mode: 'atop' });
            // 욕심쟁이(sly): 돈 자루를 곁눈질하는 실눈, 톱니 이를 다 드러낸 탐욕스러운 웃음(뻐드렁니 같은 앞니 둘은 쓰지 않는다)
            r.face(b, 'sly', { w: 6, h: 5, gap: 4, y: -2, slant: 5, mouth: 'wide', mw: 13, my: 4, rest: 3, open: 6, pitch: 3, bite: 2.2, line: M('ink'), glow: RAMPS.fire[4], hot: M('lemon'), shade: RAMPS.fire[3] });
          },
        });
        r.crown({ n: 5, len: 7.5, width: 4, stem: 4, ramp: RAMPS.leaf, spread: 1.15 });
        // 자루 끈을 잡은 손
        r.part((b) => { const [x, y] = r.at(-0.55, 0.06); tubeCurve(b, [[x - 4, y - 4], [x - 2, y + 2], [x + 1.5, y + 1]], 2.4, 2.4, RAMPS.bronze, { gloss: 0 }, 6); ball(b, x + 2, y + 1, 2.4, 2.3, g, { gloss: 1 }); });
        r.arm('lead', { reach: 3, fist: 2.3, ramp: RAMPS.bronze, fistRamp: g, w: 2.4 });
        const s = Math.floor(r.p.t * 4) % 4, spots: readonly Pt[] = [[-0.55, -0.6], [0.7, 0.1], [-0.2, 0.55], [0.3, -0.7]];
        const [gx, gy] = r.at(spots[s][0], spots[s][1]);
        sparkle(r.b, Math.round(gx), Math.round(gy), 2, M('lemon'));
        if (r.p.anim === 'move' || r.p.anim === 'attack') r.part((b) => { for (let k = 0; k < 2; k++) { const t = (r.p.t + k * 0.5) % 1, x = sx - 8 - t * 6, y = sy - 6 + t * t * 20; if (y < r.ground - 2) { ball(b, x, y, 1.8, 1.8, RAMPS.gold, { gloss: 1 }); } } });
      },
      props: () => [bit(sack()), drawn(8, 8, (b) => { ball(b, 4, 4, 2.8, 2.8, RAMPS.gold, { gloss: 1 }); })],
    },
    {
      // 눈싸움꾼: 털모자와 목도리를 두른 토마토. 모자 꼭대기로 꼭지가 삐져나오고 손에는 눈뭉치
      id: 'G_Snow', w: 60, h: 56, rx: 12.4, ry: 11, leg: 4, style: 'throw', gut: 'flesh', ...ramps(row('G_Snow'), RAMPS.vine), body: rampFrom('#d8404a'), leaf: RAMPS.leaf,
      draw(r) {
        const knit = rampFrom('#3a4a7a'), fur = RAMPS.hairWhite;
        r.arm('off', { reach: 2.8, fist: 2.6, fistRamp: RAMPS.clothBlue });
        r.feet({ ramp: RAMPS.leather, len: 3.6, h: 2.2 });
        r.body({
          n: 2.2, ribs: 5, rib: 0.12, cap: 0,
          skin: (b, s) => {
            // 서리 앉은 아래쪽 반점
            for (const [u, v] of [[-0.82, 0.28], [-0.5, 0.62], [0.74, 0.44], [0.2, 0.82]] as const) { const [x, y] = r.at(u, v); setIf(b, Math.round(x), Math.round(y), M('frost')); setIf(b, Math.round(x) + 1, Math.round(y), r.s.body[4]); }
            void s;
          },
          face: (b) => {
            // 모자를 눌러쓴 노란 찢어진 눈과 이를 드러낸 비웃음: 눈뭉치 속에 돌을 넣은 녀석이다
            // 눈싸움꾼(grin): 모자 밑 청록 반달 눈과 찢어진 웃음
            r.face(b, 'grin', { w: 6, h: 5, gap: 4, y: 0, ink: 'ice', mw: 13, my: 5, rest: 2.6, open: 6, pitch: 3, bite: 2.2 });
          },
        });
        // 목도리
        r.part((b) => {
          const c = RAMPS.clothTeal, [x, y] = r.at(0, 0.84);
          shade(b, strokeShape([[x - r.rx * 0.82, y - 2.4], [x, y + 1.4], [x + r.rx * 0.82, y - 2.4]], 3.8, 3.8), c, form.barrel(y - 3, 7), { gloss: 0 });
          const tail = strokeShape([[x - 7, y + 1], [x - 10 - r.p.sway, y + 4], [x - 12 - r.p.sway * 2 - (r.p.anim === 'move' ? 3 : 0), y + 8]], 4, 4.2);
          shade(b, tail, c, form.gradient(x - 12, y, x - 6, y + 10, 0.8, 0.3), { gloss: 0 });
          for (let k = -2; k <= 2; k++) paint(b, shape.rect(Math.round(x + k * 4.6), y - 5, 2, 8), M('cream'), { mode: 'atop' });
          paint(b, shape.and(tail, shape.rect(0, y + 4, 999, 2)), M('cream'), { mode: 'atop' });
        });
        // 털모자: 꼭대기가 뚫려 꼭지가 방울 대신 솟는다
        const [hx, hy] = r.at(0.02, -0.6);
        r.part((b) => {
          const s = r.sheared(shape.and(shape.ellipse(r.cx, hy + 2, r.rx * 0.9, 13.5), shape.rect(0, 0, 999, hy + 2)));
          shade(b, s, knit, form.sphere(r.cx - 1, hy - 1, r.rx, 10), { gloss: 0 });
          for (let k = -2; k <= 2; k++) stepTones(b, shape.and(s, shape.rect(Math.round(hx + k * 4.2), 0, 1, hy)), -1);
          shade(b, shape.round(hx - r.rx * 0.9, hy - 2.4, r.rx * 1.8, 4.4, 2.2), fur, form.barrel(hy - 2.4, 4.4), { gloss: 0, texture: (px, py) => (hash2(px, py, 8) - 0.5) * 0.2 });
        });
        r.crown({ n: 5, len: 5.6, width: 3.4, stem: 3.4, y: -5.2, spread: 1.2, droop: 1.4 });
        const [px, py] = r.hand('lead', { reach: 3, y: 2 });
        if (!(r.p.anim === 'attack' && r.p.i > 0)) { const q = 3 + r.p.power * 2.2; r.part((b) => blit(b, snowball(q), Math.round(px - q + 1), Math.round(py - q - 3))); }
        r.arm('lead', { reach: 3, y: 2, fist: 2.6, fistRamp: RAMPS.clothBlue });
      },
      props: () => [drawn(18, 13, (b) => { const s = shape.and(shape.ellipse(9, 9, 7, 7.5), shape.rect(0, 0, 18, 9)); shade(b, s, RAMPS.clothBlue, form.sphere(9, 8, 8, 8)); shade(b, shape.round(2, 8, 14, 3.4, 1.6), RAMPS.hairWhite, form.barrel(8, 3.4)); }), drawn(16, 10, (b) => shade(b, strokeShape([[2, 3], [8, 6], [14, 4]], 4, 3), RAMPS.clothRed, form.gradient(2, 1, 8, 9, 0.9, 0.2)))],
    },
    {
      // 꼬마 폐하: 왕관과 흰 털 망토, 왕홀. 콧대 높은 눈과 콧수염
      id: 'G_Crown', w: 80, h: 60, rx: 14, ry: 12, leg: 4, style: 'swing', gut: 'flesh', ...ramps(row('G_Crown'), RAMPS.vine),
      draw(r) {
        const sw = r.p.sway, [lx, ly] = r.at(-0.7, -0.5), fur = RAMPS.hairWhite, cl = RAMPS.clothRed;
        // 망토(뒤)
        r.part((b) => {
          const back = r.p.anim === 'move' ? 5 : 0, s = shape.poly([[lx + 2, ly], [lx - 5 - back * 0.4, r.cy + 2], [lx - 8 - back - sw * 1.5, r.ground - 3], [lx - 1 - back - sw, r.ground - 1], [r.cx, r.ground - 2.5], [r.cx + r.rx * 0.9, r.ground - 2], [r.cx + r.rx * 0.95, r.cy]]);
          shade(b, s, cl, form.gradient(lx - 8, ly, r.cx + 8, r.ground, 0.92, 0.25), { gloss: 0 });
          paint(b, shape.and(s, boxed((x, y) => y > r.ground - 5 - Math.sin(x * 0.8) * 0.8, 0, 0, b.w, b.h)), (px, py) => fur[(px * 5 + py * 3) % 11 === 0 ? 1 : py > r.ground - 3 ? 3 : 5], { mode: 'atop' });
        }, { line: M('wine') });
        r.arm('off', { reach: 2.6, fist: 2.4 });
        r.wield('back', sceptre(), 5.5, 20, 0.25, { reach: 4, k: 1 });
        r.feet({ ramp: RAMPS.clothPurple, len: 3.8, h: 2.2 });
        r.body({
          n: 2.3, cap: 0,
          face: (b) => {
            // 왕족(royal): 내리깐 눈으로 내려다보고 눈썹은 치켜든다
            r.face(b, 'royal', { w: 7, h: 6, gap: 3, y: -1, mouth: 'none' });
            // 콧수염
            for (const k of [-1, 1]) { paint(b, strokeShape([[r.fx + 0.5, r.fy + 4.4], [r.fx + k * 5, r.fy + 7], [r.fx + k * 9, r.fy + 2]], 3.6, 1.4), RAMPS.hairBlond[k < 0 ? 3 : 2], { mode: 'atop' }); setIf(b, r.fx + k * 8 - 1, r.fy + 2, RAMPS.hairBlond[4]); }
            r.mouth(b, { w: 7, y: 7, rest: 1, open: 5, curve: -1, teeth: 'square', pitch: 3, bite: 1.6 });
          },
        });
        // 털 깃
        r.part((b) => { for (let k = 0; k < 9; k++) { const a = Math.PI * (0.06 + (k / 8) * 0.88), x = r.cx + Math.cos(a) * r.rx * 0.94 + r.shear(r.cy), y = r.cy + r.ry * 0.36 + Math.sin(a) * r.ry * 0.58; ball(b, x, y, 2.5, 2.3, fur, { gloss: 0 }); if (k % 2) { setPx(b, Math.round(x), Math.round(y), M('coal2')); setPx(b, Math.round(x), Math.round(y) + 1, M('coal2')); } } ball(b, r.cx + r.p.lean * 0.4, r.cy + r.ry * 0.94, 2, 2, RAMPS.gold, { gloss: 1 }); });
        // 왕관
        const [x, y] = r.at(0.05, -0.94), c = crownHat(19, 8);
        r.part((b) => { blit(b, c, Math.round(x - c.w / 2), Math.round(y - 8 + (r.p.k < -0.04 ? -1 : 0))); });
        r.wield('front', sceptre(), 5.5, 20, 0.25, { reach: 4, k: 1 });
        r.arm('lead', { reach: 4, fist: 2.5 });
      },
      props: () => [bit(crownHat(19, 9)), bit(sceptre())],
    },
    {
      // 와장창 수정이: 깎인 수정 몸, 등에 솟은 결정 다발
      id: 'G_Crystal', w: 62, h: 60, rx: 13.4, ry: 12.2, leg: 4, style: 'bite', gut: 'gem', ...ramps(row('G_Crystal'), RAMPS.ice), body: rampFrom('#d63448', 6, { contrast: 1.15 }),
      draw(r) {
        const g = r.s.body, P = (u: number, v: number): Pt => r.at(u, v), seeds: readonly (readonly [number, number, number, number, number])[] = [[-0.7, -0.5, -2.35, 13, 6], [0.62, -0.62, -0.85, 11, 5.4], [-0.2, -0.8, -1.8, 15, 6.4], [0.24, -0.82, -1.3, 13, 5.6], [-0.96, 0.05, -2.9, 9, 5], [0.98, 0.0, -0.3, 8, 4.6]];
        r.part((b) => { for (const [u, v, a, l, w] of seeds) { const [x, y] = P(u, v); shardShape(b, x, y, a + r.p.sway * 0.04, l * (1 + r.p.power * 0.12), w, RAMPS.ice); } });
        r.feet({ ramp: RAMPS.ice, kind: 'claw', len: 4, h: 2.4 });
        const pts: readonly Pt[] = [P(-0.5, -0.98), P(0.46, -1), P(1.06, -0.3), P(0.92, 0.62), P(0.12, 1.06), P(-0.78, 0.78), P(-1.1, -0.2)], gem = shape.poly(pts);
        r.body({
          shape: gem, form: form.flat(0.6), ribs: 0, gloss: false, cap: 0,
          skin: (b) => {
            // 면 나누기: 가운데 판과 둘레의 삼각 면
            const c: readonly Pt[] = [P(-0.3, -0.56), P(0.4, -0.5), P(0.62, 0.16), P(0.2, 0.62), P(-0.46, 0.5), P(-0.64, -0.06)];
            const tone = (u: number, v: number): number => { const l = -u * 0.6 - v * 0.75; return l > 0.5 ? 5 : l > 0.12 ? 4 : l > -0.2 ? 3 : l > -0.62 ? 2 : 1; };
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i], d = pts[(i + 1) % pts.length], j = Math.round((i / pts.length) * c.length) % c.length, e = c[j], f = c[(j + 1) % c.length];
              const mu = ((a[0] + d[0]) / 2 - r.cx) / r.rx, mv = ((a[1] + d[1]) / 2 - r.cy) / r.ry;
              poly(b, [a, d, e], g[tone(mu, mv)], 'atop');
              poly(b, [d, e, f], g[tone(mu * 0.8 + 0.12, mv * 0.8 + 0.1)], 'atop');
            }
            poly(b, c, g[3], 'atop');
            poly(b, [c[0], c[1], c[5]], g[4], 'atop'); poly(b, [c[2], c[3], c[4]], g[2], 'atop');
            for (let i = 0; i < c.length; i++) crack(b, [c[i].map(Math.round) as unknown as Pt, c[(i + 1) % c.length].map(Math.round) as unknown as Pt], i < 2 || i === 5 ? g[5] : g[2]);
            const [sx, sy] = P(-0.74, -0.4); paint(b, shape.capsule(sx, sy, sx - 0.6, sy + 6, 1), M('frost'), { mode: 'atop' });
          },
          face: (b) => {
            // 와장창(grin): 청록 반달 눈과 얼음 조각 같은 이의 찢어진 웃음
            r.face(b, 'grin', { w: 6, h: 6, gap: 4, y: -1, ink: 'ice', mw: 15, my: 4, rest: 3.4, open: 7, pitch: 4, bite: 3, line: M('navy'), toothInk: M('frost'), toothShade: M('teal4') });
          },
        });
        r.crown({ n: 5, len: 6.8, width: 3.6, stem: 3.6 });
        const s = Math.floor(r.p.t * 4) % 4, q: readonly Pt[] = [[-0.25, -1.35], [0.55, -1], [-0.8, -0.95], [0.3, 0.4]], [gx, gy] = r.at(q[s][0], q[s][1]);
        sparkle(r.b, Math.round(gx), Math.round(gy), 1, M('frost'));
      },
      props: () => [drawn(12, 20, (b) => shardShape(b, 6, 18, -Math.PI / 2, 16, 8, rampFrom('#6fd2f0'))), drawn(10, 14, (b) => shardShape(b, 5, 12, -1.4, 11, 6, rampFrom('#6fd2f0')))],
    },
    {
      // 외눈 노려보미: 온몸이 눈인 부유 토마토. 핏줄, 늘어진 덩굴 다발
      id: 'G_Cyclops', w: 60, h: 64, rx: 14.4, ry: 13.4, leg: 11, float: true, style: 'puff', gut: 'flesh', ...ramps(row('G_Cyclops'), RAMPS.vine),
      draw(r) {
        const t = r.p.t;
        r.part((b) => {
          for (const [u, l, ph] of [[-0.72, 9, 0.1], [-0.36, 12, 0.4], [0.02, 10, 0.8], [0.4, 12.5, 0.2], [0.74, 8.5, 0.6]] as const) { const [x, y] = r.at(u, 0.72), q = wave(t, ph) * 2 - r.p.lean * 0.8; tubeCurve(b, [[x, y], [x + q * 0.2, y + l * 0.5], [x + q + 1, y + l]], 3.2, 1.2, r.s.limb, { gloss: 0 }, 8); }
          const [x, y] = r.at(0.4, 0.95); leaf(b, [x, y + 5], 0.5, 5, 3, 0.4, r.s.leaf);
        });
        r.body({
          n: 2.15, ribs: 6, rib: 0.12, cap: 7,
          face: (b, s) => {
            const st = r.p.eyes, cx = r.fx, cy = r.fy + 1, w = st === 'wide' ? 19 : 17, h = st === 'wide' ? 18 : 15;
            // 눈두덩 살
            paint(b, shape.and(s, shape.ellipse(cx, cy, w / 2 + 3, h / 2 + 3)), (px, py) => r.s.body[py < cy - 3 ? (px < cx ? 4 : 3) : 2], { mode: 'atop' });
            // 아픔(shut)도 감지 않는다: 짓눌린 틈 사이로 달아오른 눈알이 노려본다
            const hurt = st === 'shut';
            eye(b, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h, true, { slant: hurt ? 2 : 0, lid: hurt ? 0.5 : st === 'squint' ? 0.4 : st === 'wide' ? 0 : 0.14, low: hurt ? 0.26 : 0, glow: hurt ? M('lemon') : M('gold4'), hot: hurt ? M('cream') : M('lemon'), shade: M('ember2'), line: r.s.body[0], pupil: hurt ? [2, 3] : [st === 'wide' ? 3 : 4, st === 'wide' ? 4 : 6], look: [1, 0], slit: true, ...(hurt ? {} : { iris: r.p.power > 0.5 ? M('ember2') : r.s.accent[3], irisR: st === 'wide' ? 4.4 : 5 }), n: 2.1, glint: !hurt, brow: hurt ? 2 : 0 });
            for (const [a, d, l] of [[2.6, 8, 4], [3.5, 8, 3], [0.35, 8, 3], [-0.4, 8.2, 2], [1.9, 6.4, 2]] as const) { const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.78; crack(b, [[Math.round(x), Math.round(y)], [Math.round(x - Math.cos(a) * l), Math.round(y - Math.sin(a) * l + 1)]], M('red3')); }
            // 화난 눈꺼풀
            if (st !== 'wide') paint(b, shape.and(s, boxed((x, y) => y < cy - h * 0.36 + (x - cx) * 0.16 + 1.5 && y > cy - h * 0.36 + (x - cx) * 0.16 - 2, cx - w * 0.5, cy - h, cx + w * 0.55, cy)), (_x, py) => r.s.body[py < cy - h * 0.4 ? 3 : 1], { mode: 'atop' });
            // 작은 입
            r.mouth(b, { w: 8, y: 9, x: 1, rest: 1.6, open: 4, curve: -1.5, teeth: 'sparse', pitch: 3, bite: 1.6, lower: false });
          },
        });
        r.crown({ n: 7, len: 8, width: 4, stem: 4.4 });
        if (r.p.power > 0.3) { const x = r.fx + 2, y = r.fy + 1; for (let k = 0; k < 4; k++) { const a = k * 1.57 + r.p.i * 0.8, d = 11 - r.p.power * 3; sparkle(r.b, Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d), 1, M('gold4')); } }
      },
      props: () => [drawn(14, 14, (b) => { ball(b, 7, 7, 5.6, 5.6, RAMPS.clothWhite); ball(b, 8, 7, 3, 3, rampFrom('#ffd55a')); rect(b, 8, 5, 2, 4, M('wine')); setPx(b, 8, 5, M('cream')); })],
    },
    {
      // 무쇠통: 쇠 양동이 투구와 쇠띠를 두른 묵직한 토마토. 투구 구멍으로 꼭지가 솟고 불 새는 쇠살 입
      id: 'G_Metal', w: 66, h: 60, rx: 15.4, ry: 13.6, leg: 3.4, style: 'ram', gut: 'flesh', ...ramps(row('G_Metal'), RAMPS.darkIron), body: rampFrom('#c4302e'), leaf: RAMPS.leaf,
      draw(r) {
        const rust = r.s.accent, iron = RAMPS.iron, dk = RAMPS.darkIron, { cx } = r;
        r.arm('off', { reach: 2.6, fist: 3.2, w: 3.4, fistRamp: dk });
        r.feet({ ramp: dk, len: 3.6, h: 2.6, spread: 0.5 });
        r.body({
          n: 2.5, ribs: 6, rib: 0.14, cap: 0, shade: { contrast: 1.12, bounce: 1 },
          skin: (b, s) => {
            // 배를 두른 쇠띠와 리벳
            const [, y] = r.at(0, 0.58);
            paint(b, shape.and(s, boxed((x, yy) => { const u = (x - cx) / r.rx, c = y + (1 - u * u) * 1.6; return yy > c - 2.4 && yy < c + 2; }, 0, 0, b.w, b.h)), (px, py) => { const u = (px - cx) / r.rx, c = y + (1 - u * u) * 1.6; return iron[py + 0.5 < c - 1.2 ? (u < 0.1 ? 5 : 4) : py + 0.5 > c + 1 ? 1 : u < -0.6 || u > 0.6 ? 2 : 3]; }, { mode: 'atop' });
            for (const u of [-0.8, -0.45, -0.1, 0.25, 0.6, 0.86]) { const [x] = r.at(u, 0.58), yy = Math.round(y + (1 - u * u) * 1.6 - 0.4); setIf(b, Math.round(x), yy, iron[5]); setIf(b, Math.round(x) + 1, yy + 1, iron[1]); }
            for (const [u, q] of [[-0.6, 2.4], [0.5, 2]] as const) { const [x] = r.at(u, 0.58); paint(b, shape.and(s, shape.splat(x, y + 1, q, q * 0.7, Math.round(q * 9), 0.4)), (px, py) => (hash2(px, py, 2) > 0.4 ? rust[2] : rust[3]), { mode: 'atop' }); }
          },
          face: (b) => {
            // 무쇠통(fume): 무겁게 내리깐 주황 눈, 먼 눈이 더 감겨 씰룩인다
            r.face(b, 'fume', { w: 7, h: 5, gap: 4, y: -2, ink: 'ember', shade: RAMPS.fire[2], line: M('ink'), mouth: 'none' });
            // 쇠살 입
            const y = r.fy + 3, w = 15, h = 5 + Math.round(r.p.mouth * 2), x = r.fx - 7;
            paint(b, shape.round(x - 1, y - 1, w + 2, h + 2, 2), M('ink'), { mode: 'atop' });
            paint(b, shape.round(x, y, w, h, 1.4), (_px, py) => RAMPS.fire[py > y + h - 2 ? 5 : py > y + h - 4 ? 4 : py > y + 1 ? 3 : 2], { mode: 'atop' });
            for (let k = 2; k < w; k += 4) paint(b, shape.rect(x + k, y, 1.4, h), iron[2], { mode: 'atop' });
          },
        });
        // 쇠 양동이 투구: 윗몸 1/3만 덮는다
        r.part((b) => {
          const w = r.rx * 0.8, rimY = r.cy - r.ry * 0.46, s = r.sheared(boxed((px, py) => { const u = (px - cx) / w; return Math.abs(u) <= 1 && py >= r.top - 5 + Math.abs(u) * 2 && py <= rimY - (1 - u * u) * 1.2; }, cx - w - 1, r.top - 6, cx + w + 1, rimY + 1));
          shade(b, s, iron, form.add(form.column(cx - w, w * 2), form.sphere(cx, rimY, w * 1.2, r.ry), 0.5), { gloss: 0.6, contrast: 1.1, bias: -0.22 });
          paint(b, shape.and(s, r.sheared(boxed((px, py) => { const u = (px - cx) / w; return py > rimY - (1 - u * u) * 1.2 - 2.4; }, 0, 0, b.w, b.h))), (px) => dk[px < cx - 4 ? 5 : px < cx + 6 ? 4 : 3], { mode: 'atop' });
          for (const u of [-0.75, -0.25, 0.25, 0.75]) { const [x] = r.at(u * 0.84, -0.6); setIf(b, Math.round(x), Math.round(rimY - 1.4), iron[1]); }
          const [x, y] = r.at(0.3, -0.85); paint(b, shape.and(s, shape.splat(x, y, 2.4, 1.8, 7, 0.4)), rust[3], { mode: 'atop' });
          // 꼭대기 구멍
          const [tx, ty] = r.at(0.02, -1); paint(b, shape.and(s, shape.ellipse(tx, ty - 3.6, 4, 1.4)), dk[1], { mode: 'atop' });
        });
        r.crown({ n: 5, len: 6.4, width: 3.6, stem: 3.4, y: -4.4, spread: 1.2, droop: 1.4 });
        if (r.p.power > 0.2) { const [x, y] = r.at(-0.4, -1.1); puffs(r, x, y, 3, RAMPS.clothGrey, 10, 2 + r.p.power * 1.4); }
        r.arm('lead', { reach: 2.6, fist: 3.4, w: 3.4, fistRamp: dk });
      },
      props: () => [drawn(20, 12, (b) => { const s = shape.and(shape.ellipse(10, 11, 8, 9), shape.rect(0, 0, 20, 10)); shade(b, s, RAMPS.iron, form.sphere(10, 9, 9, 10), { gloss: 1 }); }), drawn(18, 8, (b) => { shade(b, shape.round(1, 2, 16, 4, 1.5), RAMPS.iron, form.barrel(2, 4), { gloss: 1 }); for (const x of [4, 9, 14]) setPx(b, x, 3, RAMPS.iron[5]); })],
    },
  ];
}
