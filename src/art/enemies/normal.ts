// 일반 등급 9종의 그림.
import { ball, boxed, createBuf, form, hash2, M, mix, noiseTexture, outline, paint, poly, RAMPS, rampFrom, rimLight, setPx, shade, shape, sparkle, stepTones, T, tube, tubeCurve, type PixelBuf, type Pt } from '@/art/core';
import { strokeShape } from './rig';
import { wave } from '@/art/registry';
import { club } from './props';
import { crack, leaf, ramps, setIf, spike, type Rig, type Species, type ArtRow } from './rig';

export type Rows = (id: string) => ArtRow;
/** 소품 조각: 여백 1과 외곽선을 더한다. */
export const bit = (buf: PixelBuf): PixelBuf => {
  const b = createBuf(buf.w + 2, buf.h + 2);
  for (let y = 0; y < buf.h; y++) for (let x = 0; x < buf.w; x++) { const i = (y * buf.w + x) * 4; if (buf.data[i + 3]) setPx(b, x + 1, y + 1, ((buf.data[i] << 24) | (buf.data[i + 1] << 16) | (buf.data[i + 2] << 8) | buf.data[i + 3]) >>> 0); }
  return outline(b);
};
/** 크기를 정해 그리고 외곽선을 두른다. */
export const drawn = (w: number, h: number, fn: (b: PixelBuf) => void): PixelBuf => { const b = createBuf(w, h); fn(b); return outline(b); };

/** 위로 올라가는 연기 뭉치 */
export function puffs(r: Rig, x: number, y: number, n: number, ramp: readonly number[], rise = 12, size = 3): void {
  r.part((b) => {
    for (let k = 0; k < n; k++) {
      const t = (r.p.t * (r.p.anim === 'move' ? 1 : 1) + k / n) % 1, px = x + Math.sin(t * 5 + k * 2) * 2.2 - r.p.lean * t * 1.5, py = y - t * rise, rr = size * (0.55 + Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.1)) * 0.6);
      if (t < 0.93) ball(b, px, py, rr, rr * 0.9, ramp, { gloss: 0 });
    }
  });
}

export function normalSpecies(row: Rows): Species[] {
  const redLimb = RAMPS.vine;
  return [
    {
      // 또르르 방울이: 방울토마토. 길게 휜 줄기, 팔이 없다. 반달 눈으로 깔깔대는 찢어진 웃음(grin)
      id: 'N_Cherry', w: 34, h: 36, rx: 8.6, ry: 8.2, leg: 3, style: 'bite', gut: 'flesh', ...ramps(row('N_Cherry'), RAMPS.leaf),
      draw(r) {
        r.feet({ spread: 0.48, len: 4.4, h: 3 });
        r.body({
          n: 2.15, ribs: 0, dimple: 0.03,
          face: (b) => {
            r.face(b, 'grin', { w: 4, h: 4, gap: 2, y: -1, slant: 2.4, mw: 9, my: 3, rest: 2, open: 5, pitch: 2, bite: 1.6 });
          },
        });
        r.crown({ n: 5, len: 6.5, width: 4, spread: 1.15, stem: 0, droop: 1.3 });
        const [x, y] = r.at(0, -1), s = r.p.sway;
        r.part((b) => {
          tubeCurve(b, [[x, y + 1], [x - 0.5, y - 5], [x + 2 + s * 1.5, y - 7], [x + 6 + s * 2, y - 6.5]], 2.2, 1.6, r.s.leaf, { gloss: 0 }, 10);
          leaf(b, [x + 1.5 + s, y - 6], -0.9 + s * 0.2, 6, 3.4, 0.8, r.s.leaf);
        });
      },
    },
    {
      // 붉은 심술이: 기본 토마토. 호박 같은 골, 덩굴로 묶은 나뭇가지 곤봉을 머리 뒤로 들었다가 내려친다
      id: 'N_Red', w: 74, h: 50, rx: 12.4, ry: 10.6, leg: 4, style: 'swing', gut: 'flesh', ...ramps(row('N_Red'), redLimb),
      draw(r) {
        r.arm('off', { reach: 3.2 });
        r.wield('back', club(), 5, 19, 1.0, { reach: 3.6 });
        r.feet();
        r.body({
          face: (b) => {
            // 기준 얼굴(brute): V자 눈썹의 노란 눈과 톱니 입
            r.face(b, 'brute', { w: 6, h: 6, gap: 4, y: -2, slant: 5, mw: 16, my: 3, rest: 4, open: 8, pitch: 4, bite: 3 });
          },
        });
        r.crown({ n: 5, len: 8.5, width: 4.2 });
        r.wield('front', club(), 5, 19, 1.0, { reach: 3.6 });
        r.arm('lead', { reach: 3.6 });
      },
      props: () => [bit(club())],
    },
    {
      // 덜 익은 폴짝이: 윗동이 초록인 서양배 몸, 개구리 다리. 덜 익어 멍한 짝눈(연두 눈빛)과 벌어진 뻐드렁니
      id: 'N_RedGreen', w: 48, h: 54, rx: 11.5, ry: 11.4, leg: 4.5, style: 'leap', gut: 'flesh', ...ramps(row('N_RedGreen'), rampFrom('#7cb04a')),
      draw(r) {
        const air = r.p.dy < -5, g = r.s.limb;
        // 개구리 뒷다리: 접힌 허벅지
        if (!air) r.part((b) => { for (const k of [-1, 1]) { const x = r.cx + k * (r.rx * 0.82 + 1) + r.p.feet[k < 0 ? 0 : 2] * 0.5, y = r.ground - 5; shade(b, shape.ellipse(x, y, 4.2, 4.6, k * 0.5), g, form.sphere(x, y, 4.6, 5), { gloss: 0, bias: k < 0 ? -0.06 : 0 }); } });
        else r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.5, 0.8); tubeCurve(b, [[x, y], [x + k * 5 - 2, y + 3], [x + k * 3 - 5, y + 9]], 4.2, 2, g, { gloss: 0 }, 8); } });
        r.feet({ spread: 0.86, len: 5, h: 1.8, kind: 'claw' });
        r.body({
          pear: 0.16, ribs: 0, n: 2.2, dimple: 0.02,
          skin: (b) => {
            const { cy, ry, cx } = r, c = r.s.accent;
            paint(b, boxed((x, y) => y < cy - ry * 0.22 + Math.sin((x - cx) * 0.75 + 1) * 1.6 + Math.sin(x * 1.9) * 0.6, 0, 0, b.w, cy), (px, py) => {
              const u = (px + 0.5 - cx - r.shear(py)) / r.rx, v = (py + 0.5 - cy) / ry, l = -u * 0.5 - v * 0.62 + Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.55;
              return c[l > 0.94 ? 4 : l > 0.4 ? 3 : l > -0.05 ? 2 : 1];
            }, { mode: 'atop' });
            for (const [u, v] of [[-0.35, 0.02], [0.1, -0.12], [0.62, 0.05], [-0.7, 0.2]] as const) { const [x, y] = r.at(u, v); setIf(b, Math.round(x), Math.round(y), c[3]); setIf(b, Math.round(x) + 1, Math.round(y), c[2]); }
          },
          face: (b) => {
            r.face(b, 'dumb', { w: 6, h: 6, gap: 5, y: -2, ink: 'venom', mw: 15, my: 4, rest: 3, open: 8, pitch: 4, bite: 2.6, hurt: 'x' });
          },
        });
        r.crown({ n: 5, len: 7, width: 4, spread: 1.0, droop: 0.9, stem: 3.5 });
      },
    },
    {
      // 들이받는 노을이: 노을 줄무늬의 납작한 토마토. 마른 덩굴 뿔과 이마 반창고
      id: 'N_RedYellow', w: 58, h: 46, rx: 14.2, ry: 10, leg: 3.6, style: 'ram', gut: 'flesh', ...ramps(row('N_RedYellow'), RAMPS.leather),
      draw(r) {
        const horn = (k: 1 | -1, front: boolean): void => r.part((b) => {
          const [x, y] = r.at(k * (front ? 0.72 : 0.6), -0.62);
          tubeCurve(b, front ? [[x, y], [x + 7, y - 6], [x + 12, y + 3], [x + 8, y + 6]] : [[x, y], [x - 6, y - 8], [x - 10, y + 2], [x - 5, y + 4]], 5.4, 1.4, RAMPS.bone, { gloss: 0.3 }, 14);
          for (let i = 1; i < 5; i++) { const t = i / 5; stepTones(b, shape.rect(Math.round(x + k * (2 + t * 7)) , y - 6, 1, 12), -1); }
        });
        horn(-1, false);
        r.feet({ spread: 0.52, len: 3.2, h: 2.4 });
        r.body({
          n: 2.5, ribs: 0,
          skin: (b, s) => {
            for (let i = -3; i <= 3; i++) {
              const lon = i * 0.5 - 0.1, pts: Pt[] = [];
              for (let j = 0; j <= 10; j++) { const v = -0.96 + j * 0.16 - Math.abs(i) * 0.01, hw = Math.sqrt(Math.max(0, 1 - v * v)); pts.push(r.at(Math.sin(lon) * hw, v)); }
              const n = 7 + ((i + 4) % 3), path = pts.slice(0, n);
              path.forEach((q, j) => { if (j) paint(b, shape.and(s, shape.capsule(path[j - 1][0], path[j - 1][1], q[0], q[1], 1.5 * (1 - j / n) + 0.35)), (px, py) => { const u = (px - r.cx) / r.rx + (py - r.cy) / r.ry; return r.s.accent[u > 0.75 ? 2 : u > 0.2 ? 3 : 4]; }, { mode: 'atop' }); });
            }
          },
          face: (b) => {
            // 들이받는 놈: V자 눈과 아래에서 솟은 송곳니(주걱턱)
            r.face(b, 'brute', { w: 6, h: 5, gap: 4, y: -1, slant: 4, mouth: 'tusks', mw: 13, my: 4, rest: 3, open: 5, bite: 2.2 });
            // 콧김
            if (r.p.power > 0.4) { setPx(b, r.fx + 9, r.fy + 2, M('cream')); }
            const [x, y] = r.at(0.06, -0.66);
            paint(b, shape.rotate(shape.round(x - 4, y - 1.5, 9, 4, 1.4), -0.25, x, y), M('peach'), { mode: 'atop' });
            paint(b, shape.rotate(shape.rect(x - 1, y - 1, 3, 3), -0.25, x, y), M('skin2'), { mode: 'atop' });
          },
        });
        r.crown({ n: 5, len: 6, width: 3.6, stem: 3, spread: 1.2 });
        horn(1, true);
        if (r.p.power > 0.4) r.part((b) => { const k = r.p.power; for (const s of [0, 1]) { ball(b, r.fx + 12 + s * 4 * k, r.fy + 4 - s * 2, 2.2 - s * 0.5, 1.8 - s * 0.4, RAMPS.hairWhite, { gloss: 0 }); } });
      },
      props: () => [drawn(16, 14, (b) => tubeCurve(b, [[3, 10], [5, 3], [13, 2], [12, 10]], 5, 1.4, RAMPS.bone))],
    },
    {
      // 꽁꽁이: 얼음 덩이에 갇힌 토마토. 각진 얼음, 고드름, 얼음 위로 뾰족하게 솟은 꽃받침
      id: 'N_Frozen', w: 46, h: 46, rx: 12.4, ry: 11, leg: 3, style: 'bite', gut: 'ice', ...ramps(row('N_Frozen'), RAMPS.ice),
      draw(r) {
        const ice = r.s.body, { cx, cy, rx, ry } = r, P = (u: number, v: number): Pt => r.at(u, v);
        r.feet({ spread: 0.5, len: 3, h: 2.2 });
        const block = shape.poly([P(-0.62, -0.96), P(0.3, -1.02), P(0.86, -0.7), P(1.06, -0.1), P(0.98, 0.62), P(0.7, 0.95), P(-0.66, 0.98), P(-1.0, 0.6), P(-1.06, -0.2), P(-0.92, -0.66)]);
        // 고드름
        r.part((b) => { for (const [u, l] of [[-0.86, 4], [-0.45, 6], [0.06, 3.5], [0.52, 6.5], [0.86, 4]] as const) { const [x, y] = P(u, 0.8); spike(b, x, y, Math.PI / 2, l + 2, 3.4, ice); } });
        r.body({
          shape: block, form: form.bevel(block, r.s.w, r.s.h, 5, true), ribs: 0, gloss: false, shade: { gloss: 0.6, contrast: 1.15 },
          skin: (b, s) => {
            // 속에 비치는 붉은 토마토
            const t = RAMPS.tomato, inner = r.sheared(shape.ellipse(cx + 0.5, cy + 0.8, rx * 0.88, ry * 0.84));
            paint(b, shape.and(s, inner), (px, py) => { const u = (px + 0.5 - cx - r.shear(py)) / (rx * 0.88), v = (py + 0.5 - cy) / (ry * 0.84), l = -u * 0.5 - v * 0.6; return mix(t[l > 0.45 ? 4 : l > -0.1 ? 3 : 2], ice[3], 0.1); }, { mode: 'atop' });
            // 깎인 모서리와 흰 금
            for (const [a, c] of [[P(-0.62, -0.96), P(-0.7, -0.45)], [P(0.86, -0.7), P(0.5, -0.5)], [P(-1.06, -0.2), P(-0.7, -0.45)], [P(0.5, -0.5), P(-0.7, -0.45)], [P(0.5, -0.5), P(0.8, 0.5)], [P(0.7, 0.95), P(0.8, 0.5)]] as const) crack(b, [[Math.round(a[0]), Math.round(a[1])], [Math.round(c[0]), Math.round(c[1])]], ice[T.SHINE]);
            const [hx, hy] = P(-0.8, -0.1);
            paint(b, shape.capsule(hx, hy, hx + 1.5, hy + 5, 0.8), M('frost'), { mode: 'atop' });
          },
          face: (b) => {
            // 얼어서 졸린 얼굴: 처진 눈꺼풀의 청록 눈빛, 다문 입은 가로로 갈라진 금
            r.face(b, 'sleepy', { w: 6, h: 5, gap: 4, y: -1, ink: 'ice', mw: 13, my: 4, rest: 3, open: 6, pitch: 3, bite: 2.2, line: M('navy'), toothInk: M('frost'), toothShade: M('teal4') });
          },
        });
        // 얼음 위로 솟은 서리 가시 셋(둥근 서리 덩이는 브로콜리로 읽혀 뺐다)
        r.part((b) => { for (const [u, a, l] of [[-0.55, -2.1, 6], [0.62, -1.0, 5], [0.05, -1.62, 4]] as const) { const [x, y] = P(u, -0.9); spike(b, x, y, a, l, 3, ice); } });
        r.crown({ n: 5, len: 7, width: 3.4, stem: 3.4, y: -0.6, spread: 1 });
      },
      props: () => [drawn(12, 14, (b) => { spike(b, 6, 2, Math.PI / 2, 10, 6, RAMPS.ice); })],
    },
    {
      // 부글이: 까맣게 탄 폭탄 토마토. 심지와 벌건 금, 부푼 볼
      id: 'N_RedBlack', w: 52, h: 54, rx: 12, ry: 11.2, leg: 3.4, style: 'puff', gut: 'lava', ...ramps(row('N_RedBlack'), RAMPS.darkLeather),
      draw(r) {
        const glow = RAMPS.fire, hot = r.p.power > 0.5 ? 4 : 3;
        r.arm('off', { reach: 2.4, fist: 2.2, y: 1 });
        r.feet({ len: 3.4 });
        r.body({
          ribs: 5, rib: 0.1, n: 2.2,
          skin: (b, s) => {
            const K: readonly (readonly (readonly [number, number])[])[] = [[[-0.95, 0.3], [-0.7, 0.42], [-0.6, 0.7], [-0.3, 0.8]], [[0.96, -0.2], [0.78, 0.08], [0.9, 0.4], [0.66, 0.7]], [[-0.5, -0.82], [-0.62, -0.5], [-0.86, -0.36]], [[0.35, -0.85], [0.5, -0.6], [0.76, -0.52]], [[0.1, 0.96], [0.18, 0.78], [0.4, 0.72]]];
            for (const c of K) crack(b, c.map(([u, v]) => r.at(u, v).map(Math.round) as unknown as Pt), glow[hot], glow[2]);
            paint(b, shape.and(s, r.sheared(shape.ellipse(r.cx, r.bot + 1, r.rx * 0.8, r.ry * (0.28 + r.p.power * 0.4)))), (px, py) => ((px + py) % 2 || py > r.bot - 2 - r.p.power * 3 ? glow[r.p.power > 0.5 ? 3 : 2] : 0), { mode: 'atop' });
          },
          face: (b) => {
            // 부푼 볼
            for (const k of [-1, 1]) { const x = r.fx + k * 8 - 0.5, y = r.fy + 5; ball(b, x, y, 3.4 - (k > 0 ? 0.6 : 0), 3, r.s.body, { gloss: 0.6, mode: 'atop', bias: 0.16 }); }
            // 터지기 직전 부글부글(fume): 씰룩이는 짝 눈꺼풀의 주황 눈빛, 꽉 문 이 사이로 불빛이 샌다
            r.face(b, 'fume', { w: 6, h: 6, gap: 4, y: -2, ink: 'ember', line: M('ink'), mw: 10, my: 5, rest: 2.6, open: 7, pitch: 3, bite: 1.5, ember: glow });
          },
        });
        r.crown({ n: 5, len: 6.5, width: 3.6, stem: 0, spread: 1.25 });
        // 심지
        const [x, y] = r.at(0, -1), burn = r.p.power, sp: Pt = [x + 4 - burn * 3 + r.p.sway, y - 7 + burn * 3.5];
        r.part((b) => { shade(b, shape.round(x - 2.6, y - 2.4, 5.4, 3.6, 1), RAMPS.darkIron, form.column(x - 2.6, 5.4), { gloss: 0 }); tubeCurve(b, [[x, y - 2], [x - 0.6, y - 6], sp], 1.9, 1.6, RAMPS.bone, { gloss: 0 }, 8); });
        const sx = Math.round(sp[0]), sy = Math.round(sp[1]) - 1, f = (r.p.i + (r.p.anim === 'idle' ? 0 : 1)) % 2;
        r.part((b) => { poly(b, [[sx - 2, sy + 2], [sx - 2.4, sy - 1], [sx - 1 + f, sy - 4 - burn * 2], [sx + 1, sy - 1.5], [sx + 2.6 - f, sy - 3], [sx + 2.6, sy + 1], [sx + 1, sy + 2.4]], glow[3]); poly(b, [[sx - 1, sy + 2], [sx - 0.6, sy - 1.4], [sx + 1.6, sy + 0.6], [sx + 1, sy + 2]], glow[5]); }, { line: glow[2] });
        r.arm('lead', { reach: 2.4, fist: 2.2, y: 1 });
      },
      props: () => [drawn(12, 10, (b) => { tubeCurve(b, [[3, 8], [4, 3], [9, 3]], 2, 1.6, RAMPS.bone); })],
    },
    {
      // 슬쩍이: 길쭉한 그림자 도둑. 두건과 보랏빛 눈, 가시 단검, 발끝으로 걷는다
      id: 'N_Black', w: 50, h: 52, rx: 10, ry: 11.4, leg: 6, style: 'swing', gut: 'goo', ...ramps(row('N_Black'), rampFrom('#5a3c6a')), body: rampFrom('#8c1c2e', 6, { sat: 1.1 }), leaf: RAMPS.leaf,
      draw(r) {
        const cloth = rampFrom('#7a48b8'), sw = r.p.sway;
        // 두건 꼬리
        r.part((b) => { const [x, y] = r.at(-0.85, -0.34); for (const [k, l] of [[0, 11], [1, 8]] as const) { const pts: Pt[] = [[x + 2, y + k * 2], [x - 4, y - 1 + k * 3 + sw * 2], [x - l + (r.p.anim === 'move' ? -2 : 0), y + 3 + k * 4 - sw * 3]]; shade(b, strokeShape(pts, 4, 1.6), cloth, form.gradient(x, y - 4, x - 6, y + 8, 0.8, 0.2), { gloss: 0 }); } }, { line: M('ink') });
        r.arm('off', { reach: 2.6, fist: 2.1, w: 2.4 });
        r.feet({ spread: 0.42, len: 3.4, h: 1.8, kind: 'stick' });
        r.body({
          n: 2.2, pear: 0.06, ribs: 4, rib: 0.1, shade: { contrast: 1.25, bias: 0.08, bounce: 1 }, rim: M('rose4'), ink: M('ink'),
          face: (b, s) => {
            // 눈 가리개 띠
            const band = boxed((x, y) => { const v = (y - r.cy) / r.ry; return v > -0.56 && v < 0.06; }, 0, 0, b.w, b.h);
            paint(b, shape.and(s, band), (px, py) => { const v = (py + 0.5 - r.cy) / r.ry, u = (px + 0.5 - r.cx) / r.rx; return cloth[v < -0.44 ? 4 : u > 0.55 || v > -0.05 ? 2 : 3]; }, { mode: 'atop' });
            const hurt = r.p.anim === 'hurt';
            // 교활(sly): 가늘게 흘기는 보랏빛 눈, 먼 눈썹만 치켜든다
            r.face(b, 'sly', { w: 6, h: 4, gap: 3, y: -3, slant: 2.6, ink: 'void', shade: r.s.accent[3], line: hurt ? M('lilac') : M('dusk'), mouth: 'none' });
            // 아플 때는 두건 아래로 입을 꺼내 >_< 로 찡그린다(가운데 검은 구멍으로 보이지 않게)
            if (hurt) { const y = r.fy + 4; paint(b, shape.rect(r.fx - 3, y, 7, 2), M('ink'), { mode: 'atop' }); paint(b, shape.rect(r.fx - 2, y, 5, 1), M('rose3'), { mode: 'atop' }); setIf(b, r.fx - 4, y - 1, M('ink')); setIf(b, r.fx + 4, y - 1, M('ink')); }
            else r.mouth(b, { w: 9, y: 4, rest: 1.6, open: 5, curve: 2.4, teeth: 'fangs', smirk: 2, bite: 2, lower: false });
          },
        });
        r.part((b) => { const [x, y] = r.at(-0.94, -0.24); ball(b, x, y, 2.4, 2.4, cloth, { gloss: 0.3 }); });
        r.crown({ n: 5, len: 6.8, width: 3.4, stem: 4.6, droop: 1.5 });
        const dag = createBuf(7, 18);
        poly(dag, [[3.5, 0], [5.6, 4], [5, 11], [2, 11], [1.6, 5]], RAMPS.leaf[3]); poly(dag, [[3.5, 0], [3.5, 11], [2, 11], [1.6, 5]], RAMPS.leaf[4]);
        shade(dag, shape.rect(1, 11, 5, 2), RAMPS.bronze, form.barrel(11, 2), { gloss: 0 }); paint(dag, shape.rect(2.5, 13, 2, 4), RAMPS.leather[2]);
        r.wield('front', dag, 3.5, 14, 0.9, { reach: 3, k: 0.9 });
        r.arm('lead', { reach: 3, fist: 2.1, w: 2.4 });
        if (r.p.power > 0.9) sparkle(r.b, Math.round(r.fx + 5), Math.round(r.fy - 6), 1, r.s.accent[4]);
      },
      props: () => [drawn(14, 10, (b) => { shade(b, strokeShape([[2, 3], [7, 6], [12, 4]], 4, 2), RAMPS.clothPurple, form.gradient(2, 1, 8, 9, 0.9, 0.2)); })],
    },
    {
      // 뭉게이: 떠다니는 연기 토마토. 다리 대신 연기 꼬리, 속이 타는 입에서 연기가 샌다(파이프 같은 담배 소품은 쓰지 않는다)
      id: 'N_Smoke', w: 48, h: 56, rx: 11.6, ry: 10.6, leg: 9, float: true, style: 'throw', gut: 'flesh', ...ramps(row('N_Smoke'), rampFrom('#7a7a74')), body: rampFrom('#c23a3c'), leaf: RAMPS.leaf,
      draw(r) {
        // 몸은 붉은 토마토, 연기는 따뜻한 밝은 잿빛으로 몸과 바닥 모두에서 떨어진다
        const g = r.s.accent, t = r.p.t, [tx, ty] = r.at(0, 0.7);
        r.part((b) => {
          for (let k = 3; k >= 0; k--) { const q = k / 3, x = tx - q * 5 - r.p.lean * q * 0.9 + wave(t, q * 0.6) * (1 + q), y = ty + 2 + q * 8.5; ball(b, x, y, 6.6 - q * 4.6, 5 - q * 3, g, { gloss: 0, bias: -0.05 * k }); }
          for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.94, 0.5); ball(b, x, y + wave(t, k * 0.2), 3.6, 3.2, g, { gloss: 0 }); }
        });
        r.body({
          ribs: 5, rib: 0.12, n: 2.2, shade: { texture: noiseTexture(7, 6, 0.08), contrast: 1.1 },
          skin: (b, s) => { paint(b, shape.and(s, r.sheared(shape.ellipse(r.cx + 2, r.bot, r.rx * 0.9, r.ry * 0.45))), (px, py) => ((px + py) % 2 ? r.s.body[2] : 0), { mode: 'atop' }); },
          face: (b) => {
            // 속이 부글부글 타는 얼굴(fume): 무겁게 내리깐 짝눈의 잉걸불 눈빛, 꽉 깨문 이 사이로 불씨가 비친다
            r.face(b, 'fume', { w: 6, h: 5, gap: 4, y: -2, ink: 'ember', mw: 13, my: 4, rest: 2.6, open: 6, pitch: 3, bite: 2, ember: RAMPS.fire });
          },
        });
        r.crown({ n: 5, len: 6.5, width: 3.6, stem: 3.6, spread: 1.15 });
        // 입꼬리와 정수리에서 새는 연기
        puffs(r, r.fx + 7, r.fy + 4, r.p.power > 0.3 ? 4 : 2, r.s.accent, 12, 2.2 + r.p.power);
        if (r.p.anim !== 'spawn') puffs(r, r.cx - 3, r.top + 1, 2, r.s.accent, 9, 1.8);
        if (r.p.anim === 'windup' || (r.p.anim === 'attack' && r.p.i === 0)) r.part((b) => { const [x, y] = r.hand('lead', { reach: -1, y: -6 }); ball(b, x + 4, y, 2.5 + r.p.power * 2.6, 2.4 + r.p.power * 2.4, RAMPS.clothGrey, { gloss: 0 }); });
      },
      props: () => [drawn(10, 9, (b) => { ball(b, 5, 4.5, 3.6, 3.2, RAMPS.darkStone, { gloss: 0 }); paint(b, shape.ellipse(5.5, 5, 1.6, 1.1), RAMPS.fire[4]); setPx(b, 4, 4, RAMPS.fire[5]); })],
    },
    {
      // 돌머리: 각진 바위 몸. 이끼와 금, 앞을 막는 돌판
      id: 'N_Stone', w: 56, h: 48, rx: 13, ry: 11.6, leg: 3, style: 'butt', gut: 'rock', ...ramps(row('N_Stone'), RAMPS.darkStone), body: rampFrom('#ac4434', 6, { contrast: 0.95 }),
      draw(r) {
        const st = r.s.body, P = (u: number, v: number): Pt => r.at(u, v);
        r.arm('off', { reach: 3.4, w: 4, fist: 3.4, ramp: st });
        r.feet({ len: 4, h: 2.8, spread: 0.5, ramp: st });
        const rock = shape.poly([P(-0.5, -0.98), P(0.16, -1.04), P(0.74, -0.86), P(1.04, -0.36), P(1.0, 0.46), P(0.8, 0.96), P(-0.74, 1.0), P(-1.04, 0.5), P(-1.02, -0.3), P(-0.84, -0.74)]);
        r.body({
          shape: rock, form: form.bevel(rock, r.s.w, r.s.h, 6.5, true), ribs: 0, gloss: false, shade: { texture: noiseTexture(11, 4, 0.1), contrast: 1.15, gloss: 0 },
          skin: (b, s) => {
            const Q = (u: number, v: number): Pt => P(u, v).map(Math.round) as unknown as Pt;
            crack(b, [Q(-0.95, 0.1), Q(-0.7, 0.2), Q(-0.74, 0.5), Q(-0.5, 0.7)], st[1], st[4]);
            crack(b, [Q(0.5, -0.95), Q(0.42, -0.72), Q(0.66, -0.55)], st[1], st[4]);
            crack(b, [Q(0.98, 0.3), Q(0.72, 0.42), Q(0.78, 0.8)], st[1], st[4]);
            const moss = RAMPS.moss;
            paint(b, shape.and(s, boxed((x, y) => Math.abs(x - r.cx) > r.rx * 0.45 && y < P(0, -0.7)[1] + Math.sin(x * 0.9) * 1.4 + Math.abs(x - r.cx) * 0.18, 0, 0, b.w, b.h)), (px, py) => moss[hash2(px, py, 3) > 0.8 ? 5 : px < r.cx ? 4 : 3], { mode: 'atop' });
          },
          face: (b) => {
            // 튀어나온 눈두덩
            const y = r.fy - 5;
            paint(b, shape.poly([[r.fx - 11, y + 1], [r.fx - 8, y - 2], [r.fx + 8, y - 2], [r.fx + 10, y + 1], [r.fx + 9, y + 3], [r.fx - 10, y + 3]]), (px, py) => st[py < y - 0.5 ? 5 : py < y + 1.5 ? 4 : 2], { mode: 'atop' });
            // 돌머리(brute): 튀어나온 돌 눈두덩 밑에서 노려보는 잉걸불 눈, 꽉 맞문 네모 돌 이
            r.face(b, 'brute', { w: 5, h: 4, gap: 6, y: 0, slant: 3, ink: 'ember', line: M('umber'), mouth: 'grit', mw: 15, my: 5, rest: 3, open: 6, pitch: 3, bite: 2.6, toothInk: st[5], toothShade: st[4] });
          },
        });
        r.crown({ n: 5, len: 6, width: 3.6, stem: 3.6, y: 1 });
        // 돌판 방패
        const [hx, hy] = r.hand('lead', { reach: 3.2, y: 1 });
        r.part((b) => {
          const p = shape.poly([[hx - 4, hy - 8], [hx + 2, hy - 10], [hx + 5.5, hy - 6], [hx + 5.5, hy + 5], [hx + 2, hy + 8.5], [hx - 3.5, hy + 7], [hx - 5, hy]]);
          shade(b, p, RAMPS.stone, form.bevel(p, b.w, b.h, 3, true), { gloss: 0, texture: noiseTexture(5, 3, 0.1) });
          crack(b, [[Math.round(hx - 3), Math.round(hy - 2)], [Math.round(hx), Math.round(hy)], [Math.round(hx - 1), Math.round(hy + 4)]], RAMPS.stone[1], RAMPS.stone[5]);
          ball(b, hx + 1, hy - 3, 1.6, 1.6, st, { gloss: 0.5 });
        });
      },
      props: () => [drawn(14, 16, (b) => { const p = shape.poly([[2, 5], [7, 1], [12, 4], [12, 11], [6, 14], [3, 11]]); shade(b, p, RAMPS.stone, form.bevel(p, 14, 16, 3, true)); })],
    },
  ];
}
