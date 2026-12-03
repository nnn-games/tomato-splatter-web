// 다이아·무지개 등급 6종의 그림.
import { ball, blit, boxed, form, hash2, line, M, noiseTexture, paint, poly, RAMPS, rampFrom, rimLight, setPx, shade, shape, sparkle, stepTones, tube, tubeCurve, type Pt } from '@/art/core';
import { strokeShape } from './rig';
import { wave } from '@/art/registry';
import { bit, drawn, puffs, type Rows } from './normal';
import { featherWing } from './silver';
import { crownHat, kite, skullCharm, staff, sword } from './props';
import { leaf, ramps, setIf, type Rig, type Species } from './rig';

/** 마법사 고깔(끝이 꺾임) */
export function wizardHat(r: Rig, x: number, y: number, w: number, h: number, cloth: readonly number[], band: readonly number[], bend = 1): void {
  r.part((b) => {
    const s = r.p.sway, cone = shape.union(shape.poly([[x - w * 0.36, y], [x - w * 0.16, y - h * 0.62], [x + w * 0.06, y - h * 0.84], [x + w * 0.3, y - h * 0.6], [x + w * 0.36, y]]), strokeShape([[x + w * 0.02, y - h * 0.62], [x + w * 0.2, y - h * 1.02], [x + w * (0.52 * bend) + s * 1.6, y - h * 0.82 + s]], w * 0.32, 1.6));
    shade(b, cone, cloth, form.gradient(x - w * 0.4, y - h * 0.7, x + w * 0.42, y - h * 0.1, 0.95, 0.15), { gloss: 0 });
    stepTones(b, shape.and(cone, strokeShape([[x - w * 0.1, y - h * 0.42], [x + w * 0.08, y - h * 0.34], [x + w * 0.26, y - h * 0.44]], 1.1, 0.8)), -1);
    paint(b, shape.and(cone, shape.rect(0, y - 4.4, 999, 3)), (px) => band[px < x - w * 0.12 ? 4 : px < x + w * 0.16 ? 3 : 2]);
  });
  r.part((b) => { shade(b, shape.ellipse(x, y, w * 0.6, w * 0.17), cloth, form.sphere(x, y - 1, w * 0.64, w * 0.3), { gloss: 0 }); paint(b, shape.ellipse(x, y - w * 0.055, w * 0.37, w * 0.075), cloth[1]); paint(b, shape.ellipse(x, y - w * 0.09, w * 0.36, w * 0.08), band[3]); paint(b, shape.ellipse(x - 1, y - w * 0.13, w * 0.33, w * 0.07), cloth[2]); });
}

/** 무지개 띠 넷: 빨강·금·청록·보라. 1배에서도 띠가 읽히게 넓게 쓴다 */
const RAINBOW = [RAMPS.tomato, RAMPS.gold, RAMPS.ice, RAMPS.clothPurple];
export const rainbowRamp = (u: number): readonly number[] => RAINBOW[(((Math.floor(u * 4) % 4) + 4) % 4)];

export function highSpecies(row: Rows): Species[] {
  return [
    {
      // 반쯤 착한 천사: 흰 날개와 후광, 한쪽만 난 작은 뿔, 모르는 척하는 미소
      id: 'D_Angel', w: 84, h: 72, rx: 13.6, ry: 12.4, leg: 13, float: true, style: 'cast', gut: 'flesh', ...ramps(row('D_Angel'), rampFrom('#f2e6b0')), body: rampFrom('#d2343e'),
      draw(r) {
        const wing = RAMPS.hairWhite, f = r.p.anim === 'idle' ? wave(r.p.t) * 0.5 : r.p.anim === 'move' ? wave(r.p.i / 3) * 0.8 : r.p.flap * 0.6 + (r.p.power > 0 ? -r.p.power * 0.7 : 0);
        const [lx, ly] = r.at(-0.78, -0.1), [rx, ry] = r.at(0.8, -0.15);
        featherWing(r, rx, ry, 1, f, 18, wing, 5);
        featherWing(r, lx, ly, -1, f, 20, wing, 6);
        // 작은 발
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.3 - 0.1, 0.9); tube(b, x, y, x - 1.5 + k, y + 4 + wave(r.p.t, k * 0.2), 1.6, 1.8, RAMPS.vine, { gloss: 0 }); } });
        r.body({
          n: 2.15, cap: 6, ribs: 5, rib: 0.1,
          skin: (b, s) => { paint(b, shape.and(s, r.sheared(shape.ellipse(r.cx + 2, r.cy + r.ry * 0.7, r.rx * 0.62, r.ry * 0.42))), (px, py) => r.s.body[(px + py) % 2 ? 4 : 4], { mode: 'atop' }); },
          face: (b) => {
            // 착한 척 내려깐 비웃는 실눈: 눈꺼풀이 반 넘게 덮고 노란 눈이 옆으로 흘긴다
            r.face(b, 'calm', { w: 7, h: 5, gap: 4, y: -1, slant: 3, line: M('wine'), mouth: 'smirk', mw: 13, my: 4, rest: 2, open: 6, bite: 2.4 });
          },
        });
        // 뿔 하나
        r.part((b) => { const [x, y] = r.at(0.64, -0.64); tubeCurve(b, [[x, y + 1], [x + 5, y - 2], [x + 4.4, y - 7]], 4.4, 0.9, RAMPS.tomato, { gloss: 0.6 }, 8); });
        r.crown({ n: 5, len: 7, width: 3.8, stem: 3, spread: 1.1 });
        // 후광(조금 삐딱하다)
        const [hx, hy] = r.at(-0.1, -1.62);
        r.part((b) => { const ring = shape.rotate(shape.ring(hx, hy, 6.6, 9.4, 0.36), 0.16, hx, hy), y = r.s.accent; paint(b, ring, (px, py) => (py < hy - 1 ? y[3] : px < hx ? y[5] : M('gold4'))); }, { line: M('gold2') });
        for (const k of [-1, 1] as const) r.arm(k > 0 ? 'lead' : 'off', { reach: 1.2, fist: 2.1, w: 2.4, ramp: RAMPS.vine, y: 4 });
        if (r.p.power > 0.5) sparkle(r.b, Math.round(hx), Math.round(hy), 3, M('lemon'));
      },
      props: () => [drawn(10, 16, (b) => leaf(b, [4, 14], -1.5, 12, 6, 0.4, RAMPS.hairWhite)), drawn(20, 10, (b) => paint(b, shape.ring(10, 5, 6, 8.6, 0.42), M('gold4'))), drawn(9, 10, (b) => tubeCurve(b, [[2, 8], [7, 6], [6, 2]], 4, 1, RAMPS.tomato))],
    },
    {
      // 재채기 술사: 꺾인 고깔과 서리 수염, 콧물, 얼음 지팡이
      id: 'D_FrostMage', w: 66, h: 68, rx: 13.2, ry: 12, leg: 3, style: 'cast', gut: 'flesh', ...ramps(row('D_FrostMage'), RAMPS.clothBlue), body: rampFrom('#d2464c'), leaf: RAMPS.leaf,
      draw(r) {
        const cl = RAMPS.clothPurple, { cx } = r, [, sy] = r.at(0, 0.1);
        // 로브 뒷자락
        r.part((b) => {
          const back = r.p.anim === 'move' ? 4 : 1, s = shape.poly([[cx - r.rx * 0.95, sy], [cx - r.rx - 4 - back - r.p.sway, r.ground - 1], [cx + r.rx * 0.9 + 2, r.ground - 1], [cx + r.rx * 0.95, sy]]);
          shade(b, s, cl, form.column(cx - r.rx - 5, r.rx * 2 + 8), { gloss: 0, bias: -0.12 });
        });
        r.arm('off', { reach: 2.6, fist: 2.2, ramp: cl, fistRamp: RAMPS.vine, w: 4 });
        r.body({
          n: 2.2, cap: 0, ribs: 5, rib: 0.1,
          skin: (b, s) => {
            // 로브 앞섶
            paint(b, shape.and(s, boxed((x, y) => y > r.cy + r.ry * 0.36 + Math.abs(x - r.fx) * -0.16 + 2, 0, 0, b.w, b.h)), (px) => cl[px < r.cx - 5 ? 4 : px < r.cx + 5 ? 3 : 2], { mode: 'atop' });
          },
          face: (b) => {
            // 재채기 술사(sly): 흰 눈썹 하나를 치켜든 청록 실눈
            r.face(b, 'sly', { w: 6, h: 5, gap: 4, y: -1, slant: 3, ink: 'ice', mouth: 'none' });
            // 언 코와 콧물
            paint(b, shape.ellipse(r.fx + 0.5, r.fy + 3.4, 2.6, 2.2), M('blue4'), { mode: 'atop' }); setPx(b, r.fx - 1, r.fy + 2, M('frost'));
            const drip = 2 + (r.p.i % 2) + r.p.power * 4; paint(b, shape.capsule(r.fx + 1.6, r.fy + 5, r.fx + 1.8, r.fy + 5 + drip, 1, 0.8), M('teal4')); setPx(b, r.fx + 1, r.fy + 6, M('frost'));
            if (r.p.mouth > 0.3 || r.p.anim === 'hurt') r.mouth(b, { w: 9, y: 6, x: -1, rest: 2, open: 7, curve: -1, teeth: 'none', line: M('navy') });
          },
        });
        // 얼어붙은 수염
        if (r.p.mouth < 0.75 && r.p.anim !== 'hurt') r.part((b) => {
          const x = r.fx + 0.5, y = r.fy + 6 + r.p.mouth * 4, w = RAMPS.hairWhite;
          for (const [dx, l] of [[-6.4, 5], [-3.6, 8], [-0.4, 10.5], [2.8, 8], [5.4, 5]] as const) poly(b, [[x + dx - 2.2, y], [x + dx + 2.4, y], [x + dx + 0.4 + r.p.sway, Math.min(r.ground - 1, y + l)]], w[dx < -2 ? 5 : dx < 1.5 ? 4 : 3]);
          for (const k of [-1, 1]) paint(b, strokeShape([[x + 0.6, y - 1], [x + k * 4, y - 1.4], [x + k * 7.6, y + 1.6]], 2.8, 1), w[k < 0 ? 5 : 4]);
        });
        // 꼭지는 챙 밑에서 별 모양으로 펼쳐져 모자에 가리지 않는다
        const [hx0, hy0] = r.at(0, -0.74);
        wizardHat(r, hx0, hy0, 21, 17, cl, RAMPS.ice);
        r.crown({ n: 5, len: 8, width: 4, stem: 0, spread: 1.35, droop: 1.3, y: 2.6 });
        for (const [dx, dy] of [[-4, -8], [2, -13]] as const) sparkle(r.b, Math.round(hx0 + dx), Math.round(hy0 + dy), 1, RAMPS.ice[4]);
        const [hx, hy] = r.hand('lead', { reach: 4.2 });
        r.hold(staff(RAMPS.ice, RAMPS.clothGrey), 6, 22, hx, hy, 0.1 + r.p.prop * 0.6);
        r.arm('lead', { reach: 4.2, fist: 2.3, ramp: cl, fistRamp: RAMPS.vine, w: 4 });
        if (r.p.power > 0.4) for (let k = 0; k < 4; k++) { const a = k * 1.57 + r.p.i, d = 5 + r.p.power * 4; sparkle(r.b, Math.round(hx + Math.cos(a) * d), Math.round(hy - 17 + Math.sin(a) * d * 0.7), k % 2 + 1, M('teal4')); }
      },
      props: () => [bit(staff(RAMPS.ice, RAMPS.clothGrey)), drawn(22, 20, (b) => { const c = RAMPS.clothBlue; poly(b, [[5, 15], [9, 5], [17, 2], [15, 7], [17, 15]], c[3]); poly(b, [[5, 15], [9, 5], [11, 8], [10, 15]], c[4]); shade(b, shape.ellipse(11, 16, 9.5, 2.6), c, form.sphere(11, 15, 10, 4)); })],
    },
    {
      // 발바닥 용암이: 식은 껍질 사이로 끓는 큰 덩치. 큰 발, 침 흘리는 용암 입
      id: 'D_Lava', w: 74, h: 66, rx: 18, ry: 14.6, leg: 5.5, style: 'leap', gut: 'lava', ...ramps(row('D_Lava'), RAMPS.darkLeather), body: rampFrom('#8a1228', 6, { sat: 1.1 }),
      draw(r) {
        const L = RAMPS.fire, bd = r.s.body, hot = r.p.power > 0.5;
        const big = (i: 0 | 1): void => { r.foot(i, { ramp: bd, len: 4.4, h: 2.7, spread: 0.56 }); r.part((b) => { const x = r.cx + (i ? 1 : -1) * 10 + r.p.feet[i * 2], y = r.ground - 1 - r.p.feet[i * 2 + 1]; if (r.p.dy > -5) { paint(b, shape.rect(x - 5, y, 12, 1), L[3]); paint(b, shape.rect(x - 3, y, 6, 1), L[4]); } }, { outline: false }); };
        r.arm('off', { reach: 2.2, ramp: bd, w: 4, fist: 3, fistRamp: L });
        big(0); big(1);
        r.body({
          n: 2.4, ribs: 5, rib: 0.12, cap: 6, gloss: true, shade: { texture: noiseTexture(21, 6, 0.1), bounce: 1, contrast: 1.15, bias: 0.02 },
          skin: (b, s) => {
            // 거북 등처럼 갈라진 금: 보로노이 경계
            const pts: Pt[] = Array.from({ length: 15 }, (_, i) => r.at((hash2(i, 1, 8) * 2 - 1) * 0.98, (hash2(i, 2, 8) * 2 - 1) * 0.98));
            paint(b, s, (px, py) => {
              let a = 1e9, c = 1e9;
              for (const [qx, qy] of pts) { const d = Math.hypot(px + 0.5 - qx, (py + 0.5 - qy) * 1.15); if (d < a) { c = a; a = d; } else if (d < c) c = d; }
              const g = c - a, low = (py - r.cy) / r.ry;
              // 금만 주황으로 빛나고 바탕은 짙은 진홍 토마토 껍질이다
              return g < 0.8 + low * 0.25 ? L[hot ? 5 : low > 0.2 ? 4 : 3] : 0;
            }, { mode: 'atop' });
          },
          face: (b) => {
            // 얼굴 자리는 금을 메운다
            paint(b, shape.ellipse(r.fx, r.fy - 2, 11, 5), bd[3], { mode: 'atop' }); paint(b, shape.ellipse(r.fx - 2, r.fy - 3.5, 9, 3.4), bd[4], { mode: 'atop' });
            r.face(b, 'brute', { w: 8, h: 6, gap: 5, y: -3, slant: 6, glow: L[4], hot: M('cream'), shade: L[3], line: M('ink'), mw: 22, my: 4, rest: 5, open: 10, pitch: 5, bite: 3.4, ember: L, toothInk: M('cream'), toothShade: M('bone2') });
            // 흐르는 침
            const x = r.fx + 6, y = r.fy + 8; paint(b, shape.capsule(x, y, x, y + 3 + (r.p.i % 3), 1.2, 1), L[4], { mode: 'atop' });
          },
        });
        // 이글거리는 불 꼭지
        r.part((b) => {
          const [x, y] = r.at(0, -0.94);
          for (const [dx, h, w, ph] of [[-7, 7, 5, 0.1], [0, 12 + r.p.power * 3, 7, 0.4], [7, 8, 5, 0.7], [-3.4, 10, 5, 0.9], [4, 10, 5, 0.25]] as const) { const q = wave(r.p.t, ph) * 1.5; poly(b, [[x + dx - w / 2, y + 2], [x + dx - w * 0.4, y - h * 0.45], [x + dx + q - r.p.lean * 0.5, y - h], [x + dx + w * 0.36, y - h * 0.4], [x + dx + w / 2, y + 2]], L[2]); }
          for (const [dx, h, w, ph] of [[-6, 4, 3.4, 0.1], [0.3, 8 + r.p.power * 2, 4.6, 0.4], [6, 5, 3.4, 0.7]] as const) { const q = wave(r.p.t, ph); poly(b, [[x + dx - w / 2, y + 2], [x + dx + q, y - h], [x + dx + w / 2, y + 2]], L[4]); }
        }, { line: M('wine') });
        r.crown({ n: 5, len: 6, width: 3, stem: 0, ramp: r.s.leaf, spread: 1.3, y: 0 });
        r.arm('lead', { reach: 2.2, ramp: bd, w: 4, fist: 3.2, fistRamp: L });
        const [px, py] = r.at(-0.4, -1.1);
        puffs(r, px, py, 2, RAMPS.clothGrey, 10, 1.8);
      },
      props: () => [drawn(14, 12, (b) => { const s = shape.poly([[2, 5], [7, 2], [12, 5], [11, 9], [4, 10]]); shade(b, s, rampFrom('#3a1512'), form.bevel(s, 14, 12, 3, true)); paint(b, shape.capsule(4, 6, 10, 7, 0.7), RAMPS.fire[4]); })],
    },
    {
      // 꼭지 기사: 별 꽃받침이 솟은 투구, 문장 방패, 검. 갑주 장화
      id: 'D_Knight', w: 88, h: 62, rx: 13.4, ry: 11.8, leg: 5, style: 'swing', gut: 'flesh', ...ramps(row('D_Knight'), RAMPS.vine),
      draw(r) {
        const iron = RAMPS.iron, dk = RAMPS.darkIron;
        r.arm('off', { reach: 2.4, fist: 2.6, ramp: dk, fistRamp: iron });
        r.wield('back', sword(), 5.5, 24, 0.5, { reach: 3.8, k: 1 });
        r.feet({ ramp: iron, len: 3.6, h: 2.6 });
        r.body({
          n: 2.3, cap: 0,
          face: (b) => {
            // 꼭지 기사(brute): 투구 밑 V자 눈과 꽉 문 이
            r.face(b, 'brute', { w: 6, h: 5, gap: 4, y: -1, slant: 4, mouth: 'grit', mw: 15, my: 5, rest: 3, open: 6, pitch: 4, bite: 2.4 });
          },
        });
        // 반투구: 정수리에서 눈썹 위까지만 덮어 붉은 몸과 성난 눈이 드러난다
        r.part((b) => {
          const brim = (x: number): number => r.fy - 6 + Math.abs(x - r.fx) * 0.12;
          const s = r.sheared(boxed((x, yy) => { const u = (x - r.cx) / (r.rx * 1.05), v = (yy - r.cy + 0.5) / (r.ry * 1.1); return Math.abs(u) ** 2.3 + Math.abs(v) ** 2.3 <= 1 && yy < brim(x - r.shear(yy)); }, r.cx - r.rx * 1.2, r.top - 3, r.cx + r.rx * 1.2, r.cy));
          shade(b, s, iron, form.sphere(r.cx - 1, r.cy - 3, r.rx, r.ry * 1.1), { gloss: 1, contrast: 1.2 });
          // 금테와 코받이
          paint(b, shape.and(s, r.sheared(boxed((x, yy) => yy > brim(x) - 2.2, 0, 0, b.w, b.h))), (px) => RAMPS.gold[px < r.cx - 4 ? 4 : px < r.cx + 6 ? 3 : 2], { mode: 'atop' });
          paint(b, shape.poly([[r.fx - 1.2, r.fy - 7], [r.fx + 1.8, r.fy - 7], [r.fx + 1.2, r.fy - 1], [r.fx + 0.2, r.fy], [r.fx - 0.8, r.fy - 1]]), (px) => iron[px < r.fx ? 4 : 2]);
          // 이마 볏
          paint(b, shape.and(s, shape.rect(r.fx - 1, 0, 1, r.fy - 8)), iron[5], { mode: 'atop' }); paint(b, shape.and(s, shape.rect(r.fx, 0, 1, r.fy - 8)), iron[2], { mode: 'atop' });
          for (const u of [-0.86, 0.86]) { const [x, yy] = r.at(u, -0.5); ball(b, x, yy, 1.6, 1.6, RAMPS.gold, { gloss: 1 }); }
        });
        // 투구 꼭대기의 금 받침과 그 위로 뾰족하게 솟은 별 꽃받침(잎 깃은 브로콜리로 읽혀 뺐다)
        r.part((b) => { const [x, y] = r.at(-0.02, -1); shade(b, shape.round(x - 2.5, y - 2.5, 6, 3.6, 1), RAMPS.gold, form.column(x - 2.5, 6), { gloss: 1 }); });
        r.crown({ n: 5, len: 7.4, width: 3.6, stem: 3.6, y: -1.8, rise: 0.32, curl: 0.7 });
        r.wield('front', sword(), 5.5, 24, 0.5, { reach: 3.8, k: 1 });
        r.arm('lead', { reach: 3.8, fist: 2.6, ramp: dk, fistRamp: iron });
        // 방패(왼쪽 앞)
        const [sx, sy] = r.hand('off', { reach: 0.4 }), k = kite();
        r.part((b) => blit(b, k, Math.round(sx - 7), Math.round(sy - 11 + (r.p.anim === 'attack' && r.p.i > 0 ? 3 : 0))));
      },
      props: () => [bit(kite()), bit(sword()), drawn(22, 18, (b) => { const s = shape.and(shape.ellipse(11, 10, 9, 9), shape.rect(0, 0, 22, 15)); shade(b, s, RAMPS.iron, form.sphere(11, 9, 10, 10), { gloss: 1 }); poly(b, [[3, 8], [19, 8], [17, 12], [4, 12]], M('ink')); })],
    },
    {
      // 알록달록이: 무지개 유리구슬 토마토. 별 안경, 반짝이는 조각들
      id: 'R_Prism', w: 72, h: 66, rx: 18, ry: 15.6, leg: 4, style: 'puff', gut: 'prism', ...ramps(row('R_Prism')), leaf: rampFrom('#b6f07a'), limb: rampFrom('#8ff0ff'),
      draw(r) {
        // 띠는 프레임마다 움직이지 않는다(튀어 보이지 않게). 반짝임만 돈다
        r.arm('off', { reach: 2, fist: 2.2, w: 2.4, ramp: RAMPS.vine, y: -1 });
        r.feet({ len: 3, h: 2.2, ramp: RAMPS.vine });
        r.body({
          n: 2.2, ribs: 5, rib: 0.12, cap: 7, ramp: RAMPS.tomato,
          skin: (b) => {
            // 몸에 박힌 프리즘 결정 조각: 면마다 무지개 한 색, 밝은 모서리
            for (const [u, v, s, a, k] of [[-0.62, 0.18, 4.6, -2.4, 0.1], [0.55, 0.42, 4, -0.6, 0.55], [-0.15, 0.62, 3.4, 1.9, 0.8], [0.72, -0.35, 3.2, -0.9, 0.35], [-0.78, -0.4, 3, -2.7, 0.95]] as const) {
              const [x, y] = r.at(u, v), c = Math.cos(a), sn = Math.sin(a), R = rainbowRamp(k), tip: Pt = [x + c * s * 1.3, y + sn * s * 1.3], l: Pt = [x - sn * s * 0.55, y + c * s * 0.55], rr: Pt = [x + sn * s * 0.55, y - c * s * 0.55], back: Pt = [x - c * s * 0.4, y - sn * s * 0.4];
              poly(b, [back, l, tip, rr], R[3], 'atop'); poly(b, [back, l, tip], R[4], 'atop'); paint(b, shape.capsule(back[0], back[1], tip[0], tip[1], 0.5), R[5], { mode: 'atop' });
              setIf(b, Math.round(rr[0]), Math.round(rr[1]), R[1]);
            }
          },
          face: (b) => {
            // 알록달록이(grin): 보랏빛 반달 눈과 찢어진 웃음
            r.face(b, 'grin', { w: 7, h: 6, gap: 4, y: -2, ink: 'void', mw: 15, my: 5, rest: 3, open: 7, pitch: 3, bite: 2.4 });
          },
        });
        // 정수리를 뚫고 솟은 큰 결정 다발
        r.part((b) => { for (const [u, a, l, k] of [[-0.45, -2.1, 11, 0.15], [0.1, -1.45, 14, 0.6], [0.55, -0.9, 10, 0.85]] as const) { const [x, y] = r.at(u, -0.82), R = rainbowRamp(k), c = Math.cos(a), sn = Math.sin(a), w = 3.2; poly(b, [[x - sn * w, y + c * w], [x + c * l, y + sn * l], [x + sn * w, y - c * w]], R[3]); poly(b, [[x - sn * w, y + c * w], [x + c * l, y + sn * l], [x, y]], R[4]); line(b, x, y, x + c * l * 0.9, y + sn * l * 0.9, R[5]); } });
        r.crown({ n: 6, len: 7, width: 3.6, stem: 4, ramp: RAMPS.leaf, turn: 0.3 });
        r.arm('lead', { reach: 2, fist: 2.2, w: 2.4, ramp: RAMPS.vine, y: -1 });
        for (let k = 0; k < 2; k++) { const t = (r.p.t + k * 0.5) % 1, a = k * 2.6 + t * 1.2, x = r.cx + Math.cos(a) * r.rx * 1.2, y = r.cy + Math.sin(a) * r.ry * 1.05; sparkle(r.b, Math.round(x), Math.round(y), 1, M('cream'), M('cream')); }
      },
      props: () => [drawn(16, 16, (b) => { paint(b, shape.star(8, 8, 6.6, 3.4, 5), M('gold4')); paint(b, shape.star(8, 8, 4, 2, 5), M('plum1')); })],
    },
    {
      // 그늘밭 영주: 뿔과 높은 깃 망토, 해골 홀. 바닥에 닿지 않는 자락
      id: 'R_DarkLord', w: 76, h: 72, rx: 15, ry: 13.4, leg: 5, style: 'cast', gut: 'flesh', ...ramps(row('R_DarkLord'), rampFrom('#4a3a5a')), body: rampFrom('#7c1a34', 6, { sat: 1.1 }), leaf: RAMPS.leaf,
      draw(r) {
        const cl = rampFrom('#2c2240'), lin = rampFrom('#f0303c'), { cx } = r, sw = r.p.sway, back = r.p.anim === 'move' ? 4 : 0;
        // 망토 뒤: 안감이 보이는 높은 깃
        r.part((b) => {
          const s = shape.poly([[cx - r.rx * 1.06, r.top + 2], [cx - r.rx * 1.42, r.top - 5], [cx - r.rx * 1.08, r.cy + 2], [cx - r.rx * 1.2 - 4 - back - sw, r.ground - 2], [cx - r.rx * 0.8 - back, r.ground - 4], [cx - r.rx * 0.4 - back * 0.5, r.ground], [cx, r.ground - 3], [cx + r.rx * 0.5, r.ground], [cx + r.rx * 0.9, r.ground - 4], [cx + r.rx * 1.24 - sw, r.ground - 1], [cx + r.rx * 1.1, r.cy + 2], [cx + r.rx * 1.4, r.top - 5], [cx + r.rx * 0.95, r.top + 3]]);
          paint(b, s, (px, py) => { const u = (px - cx) / r.rx; return py > r.cy + 4 ? (u < -0.8 ? cl[4] : u < 0.6 ? cl[3] : cl[2]) : Math.abs(u) > 1.2 ? cl[u < 0 ? 5 : 4] : lin[u < -0.4 ? 3 : 2]; });
          rimLight(b, M('plum4'), { dir: [-1, -0.9], strength: 1 });
          for (const u of [-0.9, -0.2, 0.5, 1]) stepTones(b, shape.and(s, strokeShape([[cx + u * r.rx * 0.8, r.cy + 4], [cx + u * r.rx * 1.06, r.ground]], 1.6, 2.6)), -1);
        });
        // 뿔
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.6, -0.7); tubeCurve(b, [[x, y + 1], [x + k * 7, y - 3], [x + k * 8, y - 12], [x + k * 3.4, y - 15]], 5.6, 1, RAMPS.bone, { gloss: 0.4, bias: k > 0 ? -0.08 : 0 }, 16); for (let q = 1; q < 4; q++) stepTones(b, shape.rect(Math.min(x + k * 3, x + k * 9), y - 2 - q * 3, 8, 1), -1); } });
        r.body({
          n: 2.25, cap: 8, shade: { bounce: 1, contrast: 1.2, bias: 0.05 }, rim: M('rose4'), ink: M('ink'),
          face: (b) => {
            // 그늘밭 영주(royal): 보랏빛 눈으로 내려다보며 노려보고, 송곳니 둘을 드러낸다.
            // 윗눈꺼풀을 코 쪽으로 가파르게 내려(사선) 졸린 반눈이 아니라 노려보는 눈이 된다
            r.face(b, 'royal', { w: 8, h: 6, gap: 4, y: -2, ink: 'void', line: M('ink'), slant: 8.5, mouth: 'fangs', mw: 19, my: 4, rest: 3.4, open: 8, bite: 4 });
            for (const k of [-1, 1]) { const x = r.fx + k * 8 - (k > 0 ? 1 : 0); setIf(b, x, r.fy + 2, r.s.body[1]); setIf(b, x + k, r.fy + 3, r.s.body[1]); }
          },
        });
        // 검은 관과 꼭지
        const [x, y] = r.at(0.03, -0.96), c = crownHat(15, 7, RAMPS.crystal, RAMPS.obsidian);
        r.crown({ n: 5, len: 7.4, width: 3.6, stem: 0, spread: 1.25 });
        r.part((b) => blit(b, c, Math.round(x - c.w / 2), Math.round(y - 7)));
        // 앞깃
        r.part((b) => { for (const k of [-1, 1]) { const [gx, gy] = r.at(k * 0.95, 0.35); poly(b, [[gx, gy - 6], [gx + k * 4, gy - 9], [gx + k * 2, gy + 4], [cx + k * 3, r.bot + 1], [cx + k * 5 , gy + 5]], cl[k < 0 ? 4 : 3]); poly(b, [[gx, gy - 6], [gx + k * 1, gy + 2], [cx + k * 3, r.bot + 1], [cx + k * 5, gy + 5]], cl[2]); } ball(b, cx + r.p.lean * 0.2, r.bot - 0.5, 2.2, 2.2, RAMPS.gold, { gloss: 1 }); });
        const [hx, hy] = r.hand('lead', { reach: 4.6 });
        r.part((b) => { tube(b, hx, hy + 9, hx - 0.6, hy - 11, 1.3, 1.2, RAMPS.obsidian, { gloss: 0.5 }); for (const k of [-1, 1]) tubeCurve(b, [[hx - 0.6, hy - 10], [hx + k * 5 - 0.6, hy - 12], [hx + k * 4 - 0.6, hy - 17]], 2, 0.8, RAMPS.bone, { gloss: 0 }, 8); });
        r.part((b) => blit(b, skullCharm(), Math.round(hx - 4), Math.round(hy - 18 - r.p.power)));
        if (r.p.power > 0.3) { const g = r.s.accent; r.part((b) => { for (let k = 0; k < 3; k++) { const a = k * 2.1 + r.p.i * 0.9, d = 8; ball(b, hx + Math.cos(a) * d, hy - 15 + Math.sin(a) * d * 0.7, 1.6 + r.p.power * 0.6, 1.6 + r.p.power * 0.6, g, { gloss: 1 }); } }); }
        r.arm('lead', { reach: 4.6, fist: 2.6, w: 3 });
      },
      props: () => [bit(skullCharm()), bit(crownHat(15, 7, RAMPS.crystal, RAMPS.obsidian)), drawn(16, 20, (b) => tubeCurve(b, [[3, 17], [12, 14], [13, 6], [8, 2]], 5, 1, RAMPS.bone))],
    },
  ];
}
