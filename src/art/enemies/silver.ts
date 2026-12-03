// 은 등급 5종의 그림.
import { ball, boxed, form, M, paint, poly, RAMPS, rampFrom, rect, setPx, shade, shape, strokeShape, tube, tubeCurve, type PixelBuf, type Pt } from '@/art/core';

import { wave } from '@/art/registry';
import { bit, drawn, type Rows } from './normal';
import { mace, staff } from './props';
import { crack, leaf, ramps, setIf, spike, type Rig, type Species } from './rig';

/** 부채처럼 펼친 큰 잎(모자·숄) */
export function bigLeaf(b: PixelBuf, pts: readonly Pt[], ramp: readonly number[], veins: readonly (readonly [Pt, Pt])[]): void {
  const s = shape.poly(pts);
  shade(b, s, ramp, form.bevel(s, b.w, b.h, 5), { gloss: 0 });
  for (const [a, c] of veins) crack(b, [[Math.round(a[0]), Math.round(a[1])], [Math.round(c[0]), Math.round(c[1])]], ramp[2], ramp[4]);
}

/** 박쥐 날개. (x,y) 어깨, dir 바깥 방향, flap -1(위)~1(아래) */
export function batWing(r: Rig, x: number, y: number, dir: 1 | -1, flap: number, size: number, skin: readonly number[], bone: readonly number[], under = false): void {
  r.part((b) => {
    const up = -0.55 + flap * 0.75, k = size;
    const elbow: Pt = [x + dir * k * 0.55, y + Math.sin(up) * k * 0.75 - k * 0.18], tip: Pt = [x + dir * k * (1.18 - Math.abs(flap) * 0.12), y + Math.sin(up) * k * 1.15 + k * 0.05];
    const f1: Pt = [x + dir * k * 0.98, y + k * (0.5 + flap * 0.3)], f2: Pt = [x + dir * k * 0.62, y + k * (0.62 + flap * 0.22)], f3: Pt = [x + dir * k * 0.28, y + k * 0.52];
    const web = (a: Pt, c: Pt): Pt => [(a[0] + c[0]) / 2 + (elbow[0] - (a[0] + c[0]) / 2) * 0.28, (a[1] + c[1]) / 2 + (elbow[1] - (a[1] + c[1]) / 2) * 0.28];
    const s = shape.poly([[x, y - 1], elbow, tip, web(tip, f1), f1, web(f1, f2), f2, web(f2, f3), f3, [x, y + k * 0.28]]);
    paint(b, s, (px, py) => { const v = (py - elbow[1]) / k; return skin[v < 0.12 ? 4 : v < 0.48 ? 3 : 2]; });
    for (const f of [f1, f2, f3]) paint(b, shape.capsule(elbow[0], elbow[1], f[0], f[1], 0.75, 0.45), bone[2]);
    paint(b, shape.capsule(x, y, elbow[0], elbow[1], 1.5, 1.2), bone[3]);
    paint(b, shape.capsule(elbow[0], elbow[1], tip[0], tip[1], 1.2, 0.6), bone[3]);
    setPx(b, Math.round(elbow[0]), Math.round(elbow[1] - 2), bone[5]);
  }, { under });
}
/** 깃털 날개. 겹친 깃 세 줄 */
export function featherWing(r: Rig, x: number, y: number, dir: 1 | -1, flap: number, size: number, ramp: readonly number[], n = 6): void {
  r.part((b) => {
    for (let k = n - 1; k >= 0; k--) {
      const t = k / (n - 1), a = -0.95 + t * 1.75 + flap * (0.5 - t * 0.2), l = size * (1.05 - t * 0.42), sx = x + dir * size * 0.16 * (1 - t), sy = y - size * 0.1 + t * size * 0.35;
      leaf(b, [sx, sy], dir > 0 ? a : Math.PI - a, l, size * 0.34, dir * 0.45, ramp, t > 0.7 ? -1 : 0);
    }
    for (let k = 2; k >= 0; k--) { const t = k / 2, a = -0.8 + t * 1.3 + flap * 0.4; leaf(b, [x, y + t * size * 0.25], dir > 0 ? a : Math.PI - a, size * 0.58, size * 0.26, dir * 0.3, ramp, 1); }
    ball(b, x + dir * 1, y + 0.5, size * 0.15, size * 0.19, ramp, { gloss: 0 });
  });
}

export function silverSpecies(row: Rows): Species[] {
  return [
    {
      // 잎사귀 할멈: 붉은 토마토가 잎 숄을 두르고 큰 잎 모자를 썼다. 새싹 지팡이. 몸은 붉은 토마토가 실루엣의 절반 이상이다
      id: 'S_Leaf', w: 60, h: 56, rx: 13, ry: 11.6, leg: 3, style: 'cast', gut: 'flesh', ...ramps(row('S_Leaf'), RAMPS.vine), body: rampFrom('#c63a36'),
      draw(r) {
        r.arm('off', { reach: 2.2, fist: 2.2 });
        r.feet({ len: 3.2, h: 2 });
        r.body({
          n: 2.2, pear: 0.12, ribs: 6, rib: 0.12, cap: 0,
          face: (b) => {
            // 할멈(calm): 다 안다는 듯 좁힌 연두 눈과 송곳니 둘
            r.face(b, 'calm', { w: 6, h: 5, gap: 4, y: -1, ink: 'venom', mw: 13, my: 4, rest: 2.6, open: 6, pitch: 3, bite: 2 });
            // 할멈의 주름: 입꼬리 옆 한 줄씩
            for (const k of [-1, 1]) { setIf(b, r.fx + k * 8, r.fy + 4, r.s.body[1]); setIf(b, r.fx + k * 8, r.fy + 5, r.s.body[2]); }
          },
        });
        // 잎 숄
        r.part((b) => {
          for (const [u, a] of [[-0.92, 2.05], [0.96, 1.1], [-0.6, 1.9]] as const) { const [x, y] = r.at(u, 0.3 + (Math.abs(u) < 0.7 ? 0.32 : 0)); leaf(b, [x, y], a, 7.5, 4.6, 0.2 * -Math.sign(u), r.s.leaf, Math.abs(u) > 0.7 ? -1 : 0, { vein: true }); }
        });
        // 큰 잎 모자
        const [x, y] = r.at(0, -0.9), s = r.p.sway;
        r.part((b) => {
          bigLeaf(b, [[x - 14, y + 1 + s], [x - 9, y - 4], [x - 5, y - 8], [x + 1, y - 10], [x + 7, y - 8], [x + 11, y - 4], [x + 15, y + 2 - s], [x + 10, y + 1], [x + 6, y + 2.6], [x + 1, y + 0.6], [x - 4, y + 2.6], [x - 9, y + 1]], r.s.leaf, [[[x + 1, y - 9], [x - 11, y]], [[x + 1, y - 9], [x - 3, y + 1]], [[x + 1, y - 9], [x + 5, y + 1]], [[x + 1, y - 9], [x + 12, y]]]);
        });
        r.part((b) => { tubeCurve(b, [[x + 1, y - 9], [x + 1, y - 13], [x + 5 + s, y - 14.5]], 2.4, 1.6, r.s.leaf, { gloss: 0 }, 6); ball(b, x - 8, y - 2.6, 2.2, 2.2, RAMPS.tomato, { gloss: 0.8 }); ball(b, x - 4.8, y - 4.6, 1.8, 1.8, RAMPS.tomato, { gloss: 0.8 }); });
        const [hx, hy] = r.hand('lead', { reach: 3.4 });
        r.hold(staff(r.s.accent), 6, 22, hx, hy, 0.12 + r.p.prop * 0.6);
        r.arm('lead', { reach: 3.4, fist: 2.2 });
        if (r.p.power > 0.4) r.part((b) => { for (let k = 0; k < 4; k++) { const a = k * 1.57 + r.p.i, d = 8 + r.p.power * 4; leaf(b, [hx + Math.cos(a) * d, hy - 14 + Math.sin(a) * d * 0.6], a + 1.6, 4, 2.2, 0.4, r.s.accent); } });
      },
      props: () => [bit(staff(RAMPS.poison)), drawn(26, 14, (b) => bigLeaf(b, [[2, 11], [7, 5], [13, 2], [20, 5], [24, 12], [17, 11], [13, 12], [8, 11]], RAMPS.leaf, [[[13, 3], [5, 10]], [[13, 3], [13, 11]], [[13, 3], [21, 10]]]))],
    },
    {
      // 은껍데기: 쇠처럼 번쩍이는 몸. 리벳 박힌 반투구와 사나운 눈, 가시 쇠몽둥이
      // 버퍼 폭: 쇠몽둥이 휘두름 자국(attack 3) 오른쪽 끝 + 외곽선 + 여백 2px
      id: 'S_Silver', w: 82, h: 52, rx: 14.2, ry: 12.2, leg: 3.6, style: 'swing', gut: 'flesh', ...ramps(row('S_Silver'), RAMPS.darkIron), body: rampFrom('#c8323a'),
      draw(r) {
        const st = r.s.body;
        r.arm('off', { reach: 3, fist: 3, ramp: RAMPS.darkIron, fistRamp: RAMPS.iron });
        r.wield('back', mace(), 6.5, 22, 1.1, { reach: 3.4 });
        r.feet({ ramp: RAMPS.darkIron, len: 3.8, h: 2.6 });
        r.body({
          ribs: 5, rib: 0.18, cap: 0, shade: { gloss: 0.6, contrast: 1.1, bounce: 1 },
          skin: (b, s) => {
            // 찌그러진 이음새와 리벳
            const [, y] = r.at(0, 0.62);
            paint(b, shape.and(s, boxed((x, yy) => { const u = (x - r.cx) / r.rx; return Math.abs(yy - (y + (1 - u * u) * 1.5)) < 0.6; }, 0, 0, b.w, b.h)), st[1], { mode: 'atop' });
            for (const u of [-0.75, -0.4, 0, 0.4, 0.72]) { const [rx, ry] = r.at(u, 0.78 + (1 - u * u) * 0.1); setIf(b, Math.round(rx), Math.round(ry), st[5]); setIf(b, Math.round(rx) + 1, Math.round(ry) + 1, st[1]); }
          },
          face: (b) => {
            // 쇠처럼 굳은 화남: 투구 밑 주황 눈빛과 꽉 문 쇠 이
            r.face(b, 'brute', { w: 7, h: 6, gap: 4, y: 0, slant: 5, ink: 'ember', shade: M('red2'), line: M('navy'), mouth: 'grit', mw: 15, my: 5, rest: 3, open: 7, pitch: 4, bite: 2.5, toothInk: M('steel4'), toothShade: M('steel3') });
          },
        });
        // 반투구
        const iron = rampFrom('#5c6f8c');
        r.part((b) => {
          const w = r.rx * 0.98, s = r.sheared(boxed((px, py) => { const u = (px - r.cx) / w; return Math.abs(u) <= 1 && py >= r.top + r.ry * (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 0.95 - 1.5 && py <= r.cy - r.ry * 0.42 - (1 - u * u) * 1.5; }, 0, 0, b.w, b.h));
          shade(b, s, iron, form.sphere(r.cx, r.cy - 1, w, r.ry * 1.1), { gloss: 1, contrast: 1.2 });
          // 테
          paint(b, shape.and(s, r.sheared(boxed((px, py) => { const u = (px - r.cx) / w; return py > r.cy - r.ry * 0.42 - (1 - u * u) * 1.5 - 2.6; }, 0, 0, b.w, b.h))), (px) => iron[px < r.cx - 3 ? 5 : px < r.cx + 5 ? 4 : 3], { mode: 'atop' });
          for (const u of [-0.8, -0.48, -0.1, 0.3, 0.66, 0.9]) { const [rx] = r.at(u, -0.42), yy = r.cy - r.ry * 0.42 - (1 - u * u) * 1.5 - 1.5; setIf(b, Math.round(rx), Math.round(yy), iron[1]); }
          // 코받이
          paint(b, shape.poly([[r.fx - 1.2, r.cy - r.ry * 0.5], [r.fx + 1.6, r.cy - r.ry * 0.5], [r.fx + 1.2, r.cy + 1], [r.fx + 0.2, r.cy + 2.4], [r.fx - 0.8, r.cy + 1]]), (px) => iron[px < r.fx ? 5 : 3]);
        });
        // 부러진 뿔 장식과 꼭지
        r.crown({ n: 5, len: 6.5, width: 3.4, stem: 4, y: 0.4, spread: 1.1 });
        r.part((b) => { for (const k of [-1, 1]) { const [hx, hy] = r.at(k * 0.78, -0.72); spike(b, hx, hy, -Math.PI / 2 + k * 0.85, 7, 4.4, RAMPS.bone); } });
        r.wield('front', mace(), 6.5, 22, 1.1, { reach: 3.4 });
        r.arm('lead', { reach: 3.4, fist: 3, ramp: RAMPS.darkIron, fistRamp: RAMPS.iron });
      },
      props: () => [bit(mace()), drawn(20, 14, (b) => { const s = shape.and(shape.ellipse(10, 11, 8, 9), shape.rect(0, 0, 20, 12)); shade(b, s, RAMPS.iron, form.sphere(10, 10, 9, 10), { gloss: 1 }); paint(b, shape.and(s, shape.rect(0, 9, 20, 3)), RAMPS.iron[4], { mode: 'atop' }); for (const x of [4, 8, 12, 16]) setPx(b, x, 10, RAMPS.iron[1]); })],
    },
    {
      // 따끔이: 선인장 가시가 돋은 붉은 토마토. 정수리에 분홍 꽃, 양옆에 선인장 팔
      id: 'S_Cactus', w: 58, h: 58, rx: 12.6, ry: 12.2, leg: 3.5, style: 'puff', gut: 'flesh', ...ramps(row('S_Cactus'), rampFrom('#3fae3a')), body: rampFrom('#d63a36'), leaf: RAMPS.leaf,
      draw(r) {
        const cac = r.s.limb, pale = M('cream'), flower = rampFrom('#f07aa0');
        const needle = (b: PixelBuf, x: number, y: number, dx: number, dy: number): void => { setIf(b, x, y, M('bone3')); setPx(b, x + dx, y + dy, pale); };
        // 선인장 팔: 어깨에서 옆으로 나와 위로 꺾인다
        const limb = (k: 1 | -1): void => r.part((b) => {
          const d = k > 0 ? r.p.lead : r.p.off, [x, y] = r.at(k * 0.9, 0.15), ex = x + k * 5, ey = y + 1 + d[1] * 0.2, tx = ex + k * 0.5 + d[0] * 0.2, ty = ey - 8 + d[1] * 0.5;
          tube(b, x, y, ex, ey, 2.8, 2.8, cac, { gloss: 0, bias: k < 0 ? -0.04 : -0.1 }); tube(b, ex, ey, tx, ty, 2.9, 2.5, cac, { gloss: 0, bias: k < 0 ? 0 : -0.08 });
          paint(b, shape.rect(Math.round(tx) - (k < 0 ? 1 : 0), Math.round(ty), 1, Math.round(ey - ty)), cac[4], { mode: 'atop' });
          for (let q = 0; q < 3; q++) { const nx = Math.round(tx + k * 2.4), ny = Math.round(ty + 1 + q * 3); setPx(b, nx, ny, pale); setPx(b, nx + k, ny - 1, pale); }
        });
        limb(-1);
        r.feet({ ramp: RAMPS.vine, spread: 0.45, len: 3.4, h: 2.1 });
        // 몸 둘레의 굵은 가시(부풀면 길어진다)
        r.part((b) => { const n = 11, out = 2.4 + r.p.power * 3.4; for (let k = 0; k < n; k++) { const a = Math.PI * (0.92 + (k / (n - 1)) * 1.16), x = r.cx + Math.cos(a) * r.rx * 0.96 + r.shear(r.cy + Math.sin(a) * r.ry), y = r.cy + Math.sin(a) * r.ry * 0.96; spike(b, x, y, a, out + 2.6, 2.6, RAMPS.bone); } });
        r.body({
          n: 2.3, ribs: 5, rib: 0.16, cap: 7,
          skin: (b) => {
            // 몸에 박힌 잔가시: 밝은 끝과 어두운 뿌리
            for (const [u, v] of [[-0.78, -0.12], [-0.72, 0.36], [-0.42, -0.6], [0.84, 0.06], [0.78, -0.4], [0.46, -0.66], [-0.4, 0.7], [0.18, 0.8], [0.66, 0.56], [-0.92, 0.12]] as const) { const [x, y] = r.at(u, v); needle(b, Math.round(x), Math.round(y), u < 0 ? -1 : 1, -1); setIf(b, Math.round(x), Math.round(y) + 1, r.s.body[1]); }
          },
          face: (b) => {
            // 따끔이(dumb): 서로 다른 데를 보는 짝눈과 벌어진 뻐드렁니
            r.face(b, 'dumb', { w: 5, h: 6, gap: 4, y: -2, mw: 13, my: 4, rest: 2.6, open: 7, pitch: 3, bite: 2 });
          },
        });
        r.crown({ n: 5, len: 8.4, width: 4, stem: 4.4, spread: 1.2 });
        limb(1);
        // 줄기 끝에 핀 작은 분홍 꽃
        const [fx0, fy0] = r.at(0.02, -1), fx = fx0 + 1.4 * r.u + r.p.sway * 1.1 * r.u, fy = fy0 + 1.4 * r.u - 4.4 * r.u;
        r.part((b) => {
          for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 1.1 + r.p.sway * 0.1; leaf(b, [fx, fy - 1], a, 3.6 + r.p.power, 3, 0.1 * (k - 2), flower, k % 2 ? -1 : 0); }
          ball(b, fx, fy - 1.2, 1.3, 1.2, RAMPS.gold, { gloss: 0.4 });
        });
      },
      props: () => [drawn(14, 11, (b) => { for (let k = 0; k < 5; k++) leaf(b, [7, 9], -Math.PI / 2 + (k - 2) * 0.7, 7, 4, 0.1 * (k - 2), rampFrom('#f07aa0')); }), drawn(10, 14, (b) => { tube(b, 4, 12, 4, 3, 2.4, 2.2, rampFrom('#3fae3a'), { gloss: 0 }); setPx(b, 7, 5, M('cream')); setPx(b, 7, 9, M('cream')); })],
    },
    {
      // 으스스 과육: 낡은 홑이불을 뒤집어쓴 반투명한 토마토. 구멍 난 눈, 이불 밑으로 드러난 톱니 웃음
      id: 'S_Ghost', w: 60, h: 62, rx: 13, ry: 12, leg: 11, float: true, style: 'cast', gut: 'flesh', ...ramps(row('S_Ghost')), body: rampFrom('#e04c52'), leaf: RAMPS.leaf,
      draw(r) {
        const sheet = rampFrom('#d6e4ee'), t = r.p.t, { cx, cy, rx, ry } = r;
        const hemY = (x: number): number => cy + ry * 0.12 + Math.sin((x - cx) * 0.62 + t * 6.28) * 1.4;
        const hand = (k: 1 | -1): void => r.part((b) => {
          const d = k > 0 ? r.p.lead : r.p.off, [x, y] = r.at(k * 0.92, -0.1), hx = x + k * 6 + d[0] * 0.8, hy = y + 3 + d[1] * 0.8 + wave(t, k * 0.2);
          tubeCurve(b, [[x, y], [x + k * 4, y - 1], [hx, hy]], 4.6, 3.6, sheet, { gloss: 0 }, 8);
          for (let q = 0; q < 3; q++) tube(b, hx, hy, hx + k * (1.6 - q * 0.4) + q * k * 0.5, hy + 2 + q * 1.1, 1.1, 0.7, sheet, { gloss: 0 });
        });
        hand(-1);
        // 아래로 떨어지는 과즙 방울 두 개(꼬리 대신)
        r.part((b) => { for (let k = 0; k < 2; k++) { const q = (t + k * 0.5) % 1, x = cx - 3 + k * 6 - r.p.lean * 0.5, y = r.bot + 3 + q * 6; ball(b, x, y, 1.6 - q * 0.5, 2 - q * 0.6, r.s.body, { gloss: 1 }); } });
        r.body({
          n: 2.2, ribs: 5, rib: 0.12, cap: 0, gloss: false, shade: { bounce: 1, contrast: 1.1 },
          skin: (b, s) => { paint(b, shape.and(s, r.sheared(shape.ellipse(r.cx + 2, r.bot - 1, r.rx * 0.7, 2.4))), r.s.body[4], { mode: 'atop' }); },
          face: (b) => {
            r.mouth(b, { w: 15, y: 6, rest: 3, open: 8, curve: 3, teeth: 'jag', pitch: 3, bite: 2.4, tongue: 0 });
          },
        });
        // 홑이불: 윗몸을 덮고 물결치는 단, 눈구멍 둘
        r.part((b) => {
          const s = r.sheared(boxed((x, y) => { const u = (x - cx) / (rx * 1.1), v = (y - cy) / (ry * 1.08); return Math.abs(u) ** 2.2 + Math.abs(v) ** 2.2 <= 1 && y <= hemY(x) && y > r.top - 2.5; }, cx - rx * 1.2, r.top - 3, cx + rx * 1.2, cy + ry * 0.4));
          shade(b, s, sheet, form.sphere(cx - 1, cy - 2, rx * 1.15, ry * 1.2), { gloss: 0, bounce: 0.6 });
          for (const k of [-1, 1]) { const x = cx + k * rx * 0.55, y0 = r.top + 3; paint(b, shape.and(s, strokeShape([[x, y0], [x + k * 1.5, hemY(x) - 3], [x + k * 2.6, hemY(x)]], 1, 1)), sheet[2], { mode: 'atop' }); }
          const wide = r.p.eyes === 'wide' ? 1.2 : 1, shut = r.p.eyes === 'shut' || r.p.eyes === 'happy';
          for (const k of [-1, 1]) {
            const x = r.fx + k * 5 - (k > 0 ? 0.5 : 0), y = r.fy - 3, R = (k < 0 ? 3 : 2.6) * wide;
            // 눈구멍은 안쪽 위가 깎인 V자(화난 눈썹)로, 속에서 노란 빛이 찢어진 눈처럼 샌다
            paint(b, shape.poly([[x + k * R * 1.15, y - R * 1.15], [x - k * R * 1.05, y - R * 0.05], [x - k * R * 0.8, y + R * 0.95], [x + k * R * 0.95, y + R * 0.85]]), M('navy'), { mode: 'atop' });
            if (shut) { paint(b, shape.rect(Math.round(x - 2), Math.round(y + 1), 4, 1), M('gold4'), { mode: 'atop' }); continue; }
            paint(b, shape.poly([[x + k * R * 0.7, y - R * 0.15], [x - k * R * 0.75, y + R * 0.35], [x - k * R * 0.45, y + R * 0.7], [x + k * R * 0.6, y + R * 0.55]]), M('gold4'), { mode: 'atop' });
            setPx(b, Math.round(x), Math.round(y + R * 0.3), M('lemon'));
          }
          // 정수리의 찢어진 구멍
          const [hx, hy] = r.at(0.04, -0.96); paint(b, shape.and(s, shape.ellipse(hx, hy + 1, 3.4, 1.6)), sheet[1], { mode: 'atop' });
        }, { line: M('navy') });
        r.crown({ n: 5, len: 7, width: 3.8, droop: 1.3, stem: 4.2, y: 0.4 });
        hand(1);
        // 비치는 몸: 밑동 두 줄을 성기게 지워 바닥이 내비친다
        { const y0 = Math.round(r.bot - 1); for (let y = y0; y <= y0 + 2; y++) for (let x = 0; x < r.b.w; x++) if ((x + y) % 2 === 0 || y === y0 + 2) setPx(r.b, x, y, 0); }
        if (r.p.power > 0.3) { const [x, y] = r.hand('lead', { reach: 4 }); r.part((b) => { ball(b, x + 2, y - 5, 2 + r.p.power * 2.6, 2 + r.p.power * 2.6, RAMPS.ice, { gloss: 1 }); tubeCurve(b, [[x + 1, y - 7], [x + 3, y - 12], [x + 6, y - 12 - r.p.sway]], 3, 0.8, RAMPS.ice, { gloss: 0 }, 6); }); }
      },
      props: () => [drawn(16, 14, (b) => { const s = shape.poly([[2, 2], [14, 3], [13, 9], [11, 12], [9, 9], [7, 12], [5, 9], [3, 11]]); shade(b, s, rampFrom('#d6e4ee'), form.column(2, 12)); })],
    },
    {
      // 푸드덕이: 작은 박쥐 토마토. 큰 귀와 송곳니, 커다란 날개
      id: 'S_Bat', w: 62, h: 58, rx: 10.6, ry: 9.4, leg: 13, float: true, style: 'dive', gut: 'flesh', ...ramps(row('S_Bat')), body: rampFrom('#8a1f34', 6, { sat: 1.1 }), leaf: RAMPS.leaf,
      draw(r) {
        const d = r.s.body, skin = rampFrom('#5c3a8a'), f = r.p.anim === 'idle' ? wave(r.p.t) : r.p.anim === 'move' ? wave(r.p.i / 3) : r.p.flap;
        const [lx, ly] = r.at(-0.7, -0.1), [rx, ry] = r.at(0.72, -0.15);
        batWing(r, rx, ry, 1, f, 16, skin, d);
        batWing(r, lx, ly, -1, f, 18, skin, d);
        // 귀
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.52, -0.72); poly(b, [[x - 3.2, y + 2], [x + k * 4.2, y - 7.5], [x + 3.2, y + 2]], d[k < 0 ? 4 : 3]); poly(b, [[x - 1.2, y + 1], [x + k * 3, y - 4.6], [x + 1.6, y + 1]], skin[3]); } });
        // 발톱
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.34, 0.85); tube(b, x, y, x - 0.5, y + 3, 1.1, 0.9, d, { gloss: 0 }); spike(b, x - 1.4, y + 3, 1.9, 3, 1.8, RAMPS.bone); spike(b, x + 0.6, y + 3, 1.3, 3, 1.8, RAMPS.bone); } });
        r.body({
          ribs: 4, rib: 0.1, n: 2.1, cap: 5, shade: { bias: 0.04, bounce: 1, contrast: 1.15 }, rim: M('rose4'), ink: M('ink'),
          face: (b) => {
            // 박쥐(sly): 흘기는 주황 눈과 송곳니 둘
            r.face(b, 'sly', { w: 6, h: 5, gap: 3, y: -2, slant: 4, ink: 'ember', shade: M('red3'), line: M('ink'), mouth: 'fangs', mw: 12, my: 3, rest: 2, open: 6, bite: 3 });
          },
        });
        r.crown({ n: 3, len: 5.6, width: 3.4, stem: 3, spread: 0.9 });
      },
      props: () => [drawn(20, 18, (b) => { const s = rampFrom('#7a2f44'); poly(b, [[2, 4], [10, 2], [18, 9], [13, 10], [12, 15], [8, 11], [4, 13]], s[3]); paint(b, shape.capsule(2, 4, 10, 2, 1), s[1]); paint(b, shape.capsule(10, 3, 12, 14, 0.7), s[2]); })],
    },
  ];
}
