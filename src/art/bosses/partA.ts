// 보스 T01~T05: 무쇠왕, 빙결 여제, 한낮 대왕, 메아리 대공, 고집왕.
import { ball, boxed, createBuf, form, hash2, M, outline, paint, poly, RAMPS, rampFrom, rect, setPx, shade, shape, sparkle, stepTones, tube, tubeCurve, type PixelBuf, type Pt } from '@/art/core';
import { strokeShape } from '../enemies/rig';
import { wave } from '@/art/registry';
import { shardShape } from '../enemies/gold';
import { crack, leaf, ramps, setIf, spike, type ArtRow } from '../enemies/rig';
import { kingBody, type Boss, type BossArt } from './rig';

export type BossRow = ArtRow & { juice: string };
export type BossRows = (id: string) => BossRow;
export const W = 184, H = 152;
export const chip = (w: number, h: number, fn: (b: PixelBuf) => void): PixelBuf => { const b = createBuf(w, h); fn(b); return outline(b); };
/** 몸을 가로지르는 쇠띠 */
export function band(r: Boss, b: PixelBuf, s: ReturnType<Boss['bodyShape']>, v: number, h: number, m: readonly number[], rivets = 7): void {
  const y = r.at(0, v)[1], bow = (x: number): number => (1 - ((x - r.cx) / r.rx) ** 2) * 4 * Math.sign(v || 1);
  paint(b, shape.and(s, boxed((x, yy) => yy > y + bow(x) - h / 2 && yy < y + bow(x) + h / 2, 0, 0, b.w, b.h)), (px, py) => { const u = (px - r.cx) / r.rx, q = (py + 0.5 - y - bow(px)) / (h / 2); return m[q < -0.6 ? (u < 0.3 ? 5 : 4) : q > 0.6 ? 1 : u < -0.5 ? 4 : u < 0.35 ? 3 : 2]; }, { mode: 'atop' });
  for (let i = 0; i < rivets; i++) { const u = -0.86 + (i / (rivets - 1)) * 1.72, x = Math.round(r.at(u, v)[0]), yy = Math.round(y + bow(x)); for (const [dx, dy, c] of [[0, 0, 4], [-1, -1, 5], [0, -1, 4], [-1, 0, 4], [1, 1, 1], [1, 0, 1], [0, 1, 1]] as const) setIf(b, x + dx, yy + dy, m[c]); }
}

export function bossesA(row: BossRows): BossArt[] {
  return [
    {
      // T01 뚜껑열린 무쇠왕: 용광로 솥 몸. 튀어 오른 뚜껑 밑으로 불길, 쇠띠, 쇳물 주먹
      id: 'B_T01', strike: 'slam', w: W + 16, h: H, rx: 36, ry: 25, leg: 8, gut: 'flesh', juice: row('B_T01').juice, ...ramps(row('B_T01'), RAMPS.darkIron), body: kingBody('#b8262a'), leaf: RAMPS.leaf,
      draw(r) {
        const L = RAMPS.fire, iron = RAMPS.iron, dk = RAMPS.darkIron, hot = r.p.power;
        r.vineArm('off', { ramp: dk, thorns: false, claw: dk, w: 2.6, fist: 2.8, reach: 4 });
        r.bigFeet({ ramp: dk });
        // 열린 뚜껑 속 불길
        const [tx, ty] = r.at(0, -0.9);
        if (!r.fallen) r.flames(tx, ty + 4, 44, 22 + hot * 12, 6);
        r.body({
          n: 2.6, ribs: 7, rib: 0.12, cap: 0, shade: { bounce: 1, contrast: 1.15, gloss: 0.4 },
          skin: (b, s) => {
            for (const c of [[[-0.96, -0.1], [-0.82, 0.05], [-0.86, 0.22], [-0.7, 0.3]], [[0.95, 0.2], [0.82, 0.26], [0.86, 0.4]], [[-0.5, -0.8], [-0.56, -0.62], [-0.44, -0.52]], [[0.55, -0.82], [0.5, -0.66], [0.64, -0.54]]] as const) crack(b, c.map(([u, v]) => r.at(u, v).map(Math.round) as unknown as Pt), L[hot > 0.5 ? 5 : 4], L[2]);
            band(r, b, s, 0.74, 9, dk, 9);
          },
          face: (b) => {
            r.scowl(b, { w: 13, h: 10, slant: 10, y: -5, glow: L[4], hot: M('cream'), shade: L[3], line: M('ink'), brow: 3 });
            // 꽉 깨문 무쇠 이: 네모난 쇠 이가 위아래로 맞물리고 틈으로 쇳물빛이 샌다
            r.mouth(b, { w: 40, y: 8, rest: 9, open: 16, curve: 2.4, teeth: 'square', pitch: 6, bite: 9, lower: true, ember: L, line: M('ink'), toothInk: M('steel3'), toothShade: M('steel2') });
            // 달아오른 볼
            for (const k of [-1, 1]) { const x = r.fx + k * 21 - (k > 0 ? 4 : 0); paint(b, shape.ellipse(x, r.fy + 4, 4, 2.6), (px, py) => ((px + py) % 2 ? L[2] : 0), { mode: 'atop' }); }
          },
        });
        r.crown({ n: 7, len: 7.6, width: 3.8, stem: 0, y: 2.6 });
        // 솥 전(테)
        r.part((b) => { const [x, y] = r.at(0, -0.86); shade(b, shape.sub(shape.ellipse(x, y, 25, 7), shape.ellipse(x, y - 1.4, 20.5, 4.2)), iron, form.sphere(x, y - 2, 27, 11), { gloss: 1, contrast: 1.25 }); for (let k = 0; k < 7; k++) { const a = 0.25 + k * 0.44, px = Math.round(x + Math.cos(a) * 23), py = Math.round(y + Math.sin(a) * 5.6); setIf(b, px, py, iron[1]); setIf(b, px - 1, py - 1, iron[5]); } });
        // 튀어 오른 뚜껑
        const [lx, ly] = r.at(-0.1, -1), up = r.fallen ? -2 : 16 + hot * 8 - r.p.sway * 2, tilt = -0.3 - r.p.sway * 0.06;
        r.part((b) => {
          const x = lx - 8, y = ly - up;
          shade(b, shape.and(shape.rotate(shape.ellipse(x, y, 21, 11), tilt, x, y), boxed((px, py) => (py - y) * Math.cos(tilt) - (px - x) * Math.sin(tilt) < 2, 0, 0, b.w, b.h)), iron, form.sphere(x - 1, y, 22, 13), { gloss: 1, contrast: 1.2 });
          const lip = shape.rotate(shape.ellipse(x, y + 1, 22.5, 4), tilt, x, y); shade(b, lip, dk, form.sphere(x, y, 24, 7), { gloss: 1 });
          const kx = x + Math.sin(tilt) * 12, ky = y - 11.5; ball(b, kx, ky, 4, 3.6, RAMPS.copper, { gloss: 1 });
          for (const k of [-1, 0, 1]) { const px = x + k * 11, py = y - 5 + k * -2.4; setIf(b, Math.round(px), Math.round(py), iron[1]); setIf(b, Math.round(px) - 1, Math.round(py) - 1, iron[5]); }
        });
        r.part((b) => { for (const k of [-1, 1]) leaf(b, [lx - 8 + k * 3, ly - up - 12], k > 0 ? -0.5 : Math.PI + 0.5, 11, 6, k * 0.9, r.s.leaf); });
        r.steam(tx + 18, ty - 4, 3, 26, 3.4, RAMPS.clothGrey);
        const [hx, hy] = r.vineArm('lead', { ramp: dk, thorns: false, claw: dk, w: 5.4, fist: 7, reach: 8 });
        r.part((b) => { for (const [x, y] of [[hx, hy]] as const) { paint(b, shape.ring(x, y, 8, 10.5), L[hot > 0.4 ? 4 : 3]); paint(b, shape.ellipse(x - 2, y - 2, 5, 4), L[hot > 0.4 ? 5 : 4]); } }, { outline: false });
      },
      props: () => [chip(30, 18, (b) => { shade(b, shape.and(shape.ellipse(15, 13, 13, 10), shape.rect(0, 0, 30, 14)), RAMPS.iron, form.sphere(14, 13, 14, 11), { gloss: 1 }); ball(b, 15, 3, 3, 2, RAMPS.copper); }), chip(24, 12, (b) => { shade(b, shape.round(2, 3, 20, 6, 2), RAMPS.darkIron, form.barrel(3, 6), { gloss: 1 }); for (const x of [5, 12, 19]) rect(b, x, 5, 1, 1, RAMPS.iron[5]); })],
    },
    {
      // T02 덜덜이 여제: 얼음 드레스와 털 깃, 고드름 관. 떨리는 어깨와 딱딱 부딪는 이
      id: 'B_T02', strike: 'sweep', w: W, h: H + 10, rx: 25, ry: 30, leg: 12, vines: 1, gut: 'flesh', juice: row('B_T02').juice, ...ramps(row('B_T02'), RAMPS.ice), body: kingBody('#cf3a48'), leaf: RAMPS.leaf, vineRamp: rampFrom('#3a6e5a'),
      draw(r) {
        const ice = RAMPS.ice, fur = RAMPS.hairWhite, jit = r.p.anim === 'death' ? 0 : (r.p.i % 2 ? 1 : 0), g = r.ground, cx = r.cx + jit, dress = rampFrom('#4f86c0');
        // 종 모양 얼음 치마
        r.part((b) => {
          const [, y] = r.at(0, 0.1), w = r.rx, back = r.p.anim === 'move' ? 7 : 2, s = shape.poly([[cx - w * 0.92, y], [cx - w * 1.2 - back * 0.4, y + (g - y) * 0.55], [cx - w * 1.5 - back - r.p.sway * 2, g - 3], ...Array.from({ length: 9 }, (_, i): Pt => [cx - w * 1.4 - back + ((w * 2.8 + back) * (i + 0.5)) / 9, g - (i % 2 ? 3.5 : 0)]), [cx + w * 1.45 - r.p.sway, g - 3], [cx + w * 1.15, y + (g - y) * 0.55], [cx + w * 0.92, y]]);
          shade(b, s, dress, (x, yy) => 0.62 - (x - cx) / (w * 3) + Math.sin((x - cx) * 0.3) * 0.16 - ((yy - y) / (g - y)) * 0.12, { gloss: 0.4 });
          for (let k = 0; k < 9; k++) { const x = cx - w * 1.2 + k * w * 0.3; spike(b, x, g - 2, -Math.PI / 2 + (k - 4) * 0.08, 8 + (k % 3) * 4, 5, ice); }
          for (let k = 0; k < 7; k++) sparkle(b, Math.round(cx - w + hash2(k, 1, 4) * w * 2), Math.round(y + 16 + hash2(k, 2, 4) * (g - y - 24)), 1, M('frost'));
        });
        r.vineArm('off', { ramp: dress, thorns: false, claw: null, w: 3.2, fist: 2.4, reach: 4, y: 3 });
        r.body({
          n: 2.2, ribs: 6, rib: 0.12, cap: 0, shade: { gloss: 0.6, bounce: 1, contrast: 1.1 },
          // 정수리에 앉은 서리(몸의 1/5 이하)
          skin: (b, s) => { paint(b, shape.and(s, boxed((x, y) => y < r.cy - r.ry * 0.74 + Math.sin(x * 0.5) * 2 + Math.sin(x * 0.17) * 1.6, 0, 0, b.w, b.h)), (px) => fur[px < r.cx - 8 ? 5 : px < r.cx + 10 ? 4 : 3], { mode: 'atop' }); for (let k = 0; k < 5; k++) { const [x, y] = r.at(-0.8 + k * 0.4, 0.7 + (k % 2) * 0.12); setIf(b, Math.round(x), Math.round(y), M('frost')); } },
          face: (b) => {
            // 치켜 올라간 눈썹과 빛나는 눈으로 사악하게
            for (const k of [-1, 1]) r.eyeHalo(b, r.fx + k * 10 - (k > 0 ? 1 : 0), r.fy - 1, 10, 7.4, r.s.body[1]);
            r.eyes(b, { w: 12, h: 10, gap: 8, y: -2, slant: 6, lid: r.p.eyes === 'open' ? 0.3 : 0.2, pupil: [3, 5], look: [1, 0.5], far: 2, thick: 3, slit: true, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('navy'), brow: 3, browInk: M('navy') });
            // 속눈썹과 파란 눈두덩
            for (const k of [-1, 1]) { const x = r.fx + k * 19 - (k > 0 ? 4 : 0), y = r.fy - 5; for (let q = 0; q < 3; q++) { setIf(b, x + k * q, y - q, M('navy')); setIf(b, x + k * (q + 1), y + 2 - q, M('navy')); } }
            // 고드름 이: 길이가 제각각인 가는 윗니만 드리운 차가운 입
            r.mouth(b, { w: 26, y: 10 + jit, rest: 5, open: 12, curve: 1.6, teeth: 'icicle', pitch: 4, bite: 8, line: M('navy'), ember: RAMPS.ice, toothInk: M('frost'), toothShade: M('teal4') });
            // 볼에 앉은 서리 금(볼터치·콧물 대신): 차갑게 갈라진 살
            for (const k of [-1, 1]) { const x = r.fx + k * 17 - (k > 0 ? 4 : 0), y = r.fy + 6; crack(b, [[x - 2 * k, y - 1], [x, y + 1], [x + 2 * k, y], [x + 3 * k, y + 2]], M('frost'), undefined); }
          },
        });
        // 털 깃
        r.part((b) => { for (let k = 0; k < 15; k++) { const a = Math.PI * (-0.06 + (k / 14) * 1.12), x = r.cx + jit + Math.cos(a) * r.rx * 1.02, y = r.cy + r.ry * 0.42 + Math.sin(a) * r.ry * 0.56; ball(b, x, y, 4.6 + (k % 2), 4.2 + (k % 2) * 0.6, fur, { gloss: 0, texture: (px, py) => (hash2(px, py, 6) - 0.5) * 0.2 }); } });
        r.part((b) => { const [x, y] = r.at(0.02, 0.98); shardShape(b, x + jit, y + 6, -Math.PI / 2, 12, 8, rampFrom('#86c9e6')); });
        r.crown({ n: 7, len: 7, width: 3.6, stem: 0, y: 1 });
        // 고드름 관
        const [x, y] = r.at(0, -0.86);
        r.part((b) => { for (const [dx, l, w] of [[-18, 13, 6], [-10, 20, 7], [0, 28 + r.p.power * 4, 9], [10, 20, 7], [18, 13, 6]] as const) shardShape(b, x + dx, y + Math.abs(dx) * 0.28, -Math.PI / 2 + dx * 0.018, l, w, rampFrom('#86c9e6')); });
        r.part((b) => { const s = strokeShape([[x - 22, y + 5], [x, y + 1], [x + 22, y + 5]], 5, 5); shade(b, s, RAMPS.iron, form.barrel(y, 7), { gloss: 1 }); for (const dx of [-14, 0, 14]) ball(b, x + dx, y + 3.4, 2.6, 2.6, ice, { gloss: 1 }); });
        r.part((b) => { for (const k of [-1, 1]) leaf(b, [x + k * 16, y + 6], k > 0 ? 0.6 : Math.PI - 0.6, 16, 8, k * 0.8, r.s.leaf, 0, { vein: true }); });
        const [hx, hy] = r.vineArm('lead', { ramp: dress, thorns: false, claw: null, w: 3.2, fist: 2.4, reach: 4, y: 3 });
        // 깃털 부채
        r.part((b) => { for (let k = 0; k < 6; k++) { const a = -2.3 + k * 0.36 + r.p.prop * 0.4; leaf(b, [hx, hy], a, 21, 8, 0.1, k % 2 ? ice : fur); } ball(b, hx, hy, 3, 3, RAMPS.iron, { gloss: 1 }); });
        if (r.p.power > 0.4) for (let k = 0; k < 6; k++) { const a = k * 1.05 + r.p.i, d = 34 + r.p.power * 10; sparkle(r.b, Math.round(r.cx + Math.cos(a) * d), Math.round(r.cy + Math.sin(a) * d * 0.8), 2 + (k % 2), M('frost')); }
      },
      props: () => [chip(14, 30, (b) => shardShape(b, 7, 28, -1.57, 25, 10, rampFrom('#86c9e6'))), chip(30, 18, (b) => { for (let k = 0; k < 6; k++) leaf(b, [15, 16], -2.6 + k * 0.42, 14, 6, 0.1, k % 2 ? RAMPS.ice : RAMPS.hairWhite); })],
    },
    {
      // T03 금칠한 한낮 대왕: 등 뒤의 태양판, 줄무늬 두건, 벗겨진 금칠 아래 붉은 살
      id: 'B_T03', strike: 'spin', w: W, h: H, rx: 30, ry: 27, leg: 8, gut: 'flesh', juice: row('B_T03').juice, ...ramps(row('B_T03'), RAMPS.bronze), body: kingBody('#cc3328'), leaf: RAMPS.leaf,
      draw(r) {
        const g = RAMPS.gold, red = RAMPS.tomato, spin = r.p.anim === 'idle' || r.p.anim === 'move' ? r.p.t * 0.52 : r.p.i * 0.14, [sx, sy] = r.at(0, -0.34), lapis = RAMPS.clothBlue;
        if (!r.fallen) r.part((b) => {
          const R = 40 + r.p.power * 3;
          for (let k = 0; k < 12; k++) { const a = spin + k * 0.5236, c = Math.cos(a), s = Math.sin(a); if (s > 0.6) continue; const l = k % 2 ? R + 13 : R + 7, ww = k % 2 ? 6 : 5; poly(b, [[sx + c * (R - 4) - s * ww, sy + s * (R - 4) + c * ww], [sx + c * l, sy + s * l], [sx + c * (R - 4) + s * ww, sy + s * (R - 4) - c * ww]], k % 2 ? g[4] : RAMPS.fire[3]); }
          shade(b, shape.ring(sx, sy, R - 12, R - 2), g, form.sphere(sx, sy, R + 4, R + 4), { gloss: 1, contrast: 1.2, metal: true });
          for (let k = 0; k < 16; k++) { const a = k * 0.3927, x = Math.round(sx + Math.cos(a) * (R - 7)), y = Math.round(sy + Math.sin(a) * (R - 7)); rect(b, x - 1, y - 1, 2, 2, k % 2 ? RAMPS.clothTeal[4] : red[3]); }
        });
        r.vineArm('off', { ramp: RAMPS.bronze, thorns: false, claw: g, w: 3.2, fist: 3.2 });
        r.bigFeet({ ramp: g });
        // 두건 뒷자락
        r.part((b) => { for (const k of [-1, 1]) { const [x, y] = r.at(k * 0.9, -0.3); const s = shape.poly([[x - k * 4, y - 12], [x + k * 9, y - 4], [x + k * 12 + r.p.sway, y + 26], [x - k * 2, y + 26]]); paint(b, s, (_px, py) => (Math.floor((py - y + 40) / 4) % 2 ? lapis[k < 0 ? 4 : 3] : g[k < 0 ? 4 : 3])); stepTones(b, shape.and(s, shape.rect(k > 0 ? x + 7 : x - 4, 0, 6, 999)), -1); } });
        r.body({
          n: 2.3, ribs: 6, rib: 0.2, cap: 0, shade: { gloss: 1, contrast: 1.3, bounce: 1 },
          skin: (b, s) => {
            // 붉은 살에 금칠이 벗겨지다 만 자국
            for (const [u, v, q] of [[-0.62, 0.55, 7], [0.74, 0.42, 6], [0.2, 0.86, 5], [-0.86, -0.06, 4]] as const) {
              const [x, y] = r.at(u, v), sh = shape.splat(x, y, q, q * 0.8, Math.round(q * 7), 0.4), rim = shape.splat(x, y, q + 1.3, q * 0.8 + 1.3, Math.round(q * 7), 0.4);
              paint(b, shape.and(s, rim), red[1], { mode: 'atop' }); paint(b, shape.and(s, sh), (px, py) => g[px + py < x + y - q * 0.5 ? 5 : px + py > x + y + q * 0.5 ? 3 : 4], { mode: 'atop' });
            }
          },
          face: (b) => {
            // 이집트식 눈화장
            for (const k of [-1, 1]) { const x = r.fx + k * 12 - (k > 0 ? 2 : 0); paint(b, shape.union(shape.ellipse(x, r.fy - 4, 10, 8), strokeShape([[x + k * 6, r.fy - 1], [x + k * 13, r.fy + 4]], 3, 1.4)), M('blue1'), { mode: 'atop' }); }
            r.scowl(b, { w: 13, h: 9, slant: 7, y: -4, lid: 0.22, glow: M('gold4'), hot: M('lemon'), shade: M('ember2'), line: M('navy'), brow: 3, halo: false });
            r.mouth(b, { w: 32, y: 9, rest: 7, open: 14, curve: 5, teeth: 'jag', pitch: 7, bite: 5, line: M('rust'), ember: RAMPS.fire, smirk: 3, toothInk: M('lemon'), toothShade: M('gold4') });
          },
        });
        // 두건 앞
        r.part((b) => {
          const s = r.sheared(boxed((x, y) => { const u = (x - r.cx) / (r.rx * 1.04), v = (y - r.cy) / (r.ry * 1.08); return u * u + Math.abs(v) ** 2.2 <= 1 && y < r.cy - r.ry * 0.46 + u * u * 5; }, 0, 0, b.w, b.h)), top = r.top;
          paint(b, s, (px, py) => { const u = (px - r.cx) / r.rx, k = Math.floor((Math.hypot((px - r.cx) * 0.8, py - top - 40)) / 4) % 2; return k ? lapis[u < -0.3 ? 4 : u < 0.4 ? 3 : 2] : g[u < -0.3 ? 5 : u < 0.4 ? 4 : 3]; });
          paint(b, shape.and(s, boxed((x, y) => { const u = (x - r.cx) / (r.rx * 1.04); return y > r.cy - r.ry * 0.46 + u * u * 5 - 4; }, 0, 0, b.w, b.h)), (px) => g[px < r.cx ? 5 : 4], { mode: 'atop' });
        });
        // 이마의 뱀 대신 덩굴 코브라
        r.part((b) => { const [x, y] = r.at(0.1, -0.74); tubeCurve(b, [[x, y + 4], [x - 4, y - 6], [x + 4, y - 10], [x + 5, y - 17 - r.p.power * 2]], 5, 4, RAMPS.leaf, { gloss: 0 }, 10); shade(b, shape.ellipse(x + 5, y - 17 - r.p.power * 2, 5.4, 4.6), RAMPS.leaf, form.sphere(x + 5, y - 17, 6, 5), { gloss: 0 }); setPx(b, Math.round(x + 4), Math.round(y - 18 - r.p.power * 2), red[4]); setPx(b, Math.round(x + 7), Math.round(y - 18 - r.p.power * 2), red[4]); });
        r.crown({ n: 7, len: 6, width: 3, stem: 0, spread: 1.25, y: -3 });
        const [hx, hy] = r.hand('lead', { reach: 6, y: 4 });
        // 갈고리 홀
        const hook = createBuf(26, 60); tube(hook, 13, 56, 13, 14, 2, 2, g, { gloss: 1 }); tubeCurve(hook, [[13, 15], [13, 2], [24, 2], [22, 13]], 4, 3.4, g, { gloss: 1 }); for (let y = 20; y < 54; y += 8) rect(hook, 11, y, 4, 3, lapis[3]);
        r.hold(hook, 13, 40, hx, hy, 0.12 + r.p.prop);
        r.vineArm('lead', { ramp: RAMPS.bronze, thorns: false, claw: g, w: 3.2, fist: 3.2 });
        if (r.p.power > 0.3) { const [ex, ey] = r.at(0.1, -0.5); sparkle(r.b, Math.round(ex), Math.round(ey), 4 + Math.round(r.p.power * 4), M('lemon')); }
      },
      props: () => [chip(26, 30, (b) => { poly(b, [[13, 1], [18, 15], [24, 28], [2, 28], [8, 15]], RAMPS.gold[3]); poly(b, [[13, 1], [13, 28], [2, 28], [8, 15]], RAMPS.gold[4]); }), chip(24, 24, (b) => shade(b, shape.sector(12, 22, 9, 19, 3.4, 5.6), RAMPS.gold, form.sphere(12, 16, 20, 20), { gloss: 1 }))],
    },
    {
      // T04 메아리 대공: 자수정 갑각. 배에 작은 입이 하나 더 있고 메아리 얼굴이 떠돈다
      id: 'B_T04', strike: 'throw', w: W, h: H + 14, rx: 30, ry: 27, leg: 18, float: true, gut: 'flesh', juice: row('B_T04').juice, ...ramps(row('B_T04'), rampFrom('#4a3a86')), body: kingBody('#b42a44'), leaf: RAMPS.leaf,
      draw(r) {
        const am = rampFrom('#a06be0'), pk = RAMPS.crystal, t = r.p.t;
        // 떠도는 메아리 얼굴
        if (!r.fallen) for (const [k, ph] of [[-1, 0], [1, 0.5]] as const) {
          const x = r.cx + k * (56 + wave(t, ph) * 2), y = r.cy - 22 + wave(t, ph + 0.25) * 4;
          // 메아리 얼굴: 흐릿한 토마토 머리. 꼭지와 톱니 입, 아래로 풀리는 꼬리
          const ghost = rampFrom('#c8485a');
          r.part((b) => {
            for (let q = 0; q < 3; q++) ball(b, x - k * 2 + (q - 1) * 4, y + 9 + (q === 1 ? 2 : 0), 2.2, 2.2, ghost, { gloss: 0 });
            shade(b, shape.blob(x, y, 11, 9.5, 5, 0.05, t * 6), ghost, form.sphere(x, y, 12, 11), { gloss: 0.2 });
            for (const s of [-1, 1]) { paint(b, shape.poly([[x + s * 6, y - 4.5 + (s > 0 ? 0 : 0)], [x + s * 1.5, y - 2], [x + s * 2, y + 0.5], [x + s * 6, y]]), M('dusk')); setPx(b, Math.round(x + s * 4), Math.round(y - 1.5), M('gold4')); }
            r.mouth(b, { w: 11, x: x - r.fx, y: y - r.fy + 3, rest: 2.4 + r.p.mouth * 2, open: 6, curve: 2, teeth: 'jag', pitch: 3, bite: 1.6, line: M('dusk'), tongue: 0 });
            for (const a of [-2.4, -1.57, -0.74]) leaf(b, [x, y - 8], a, 6, 3.4, a < -2 ? -0.5 : a > -1 ? 0.5 : 0, RAMPS.leaf);
          });
        }
        // 등 결정
        r.part((b) => { for (const [u, v, a, l, w] of [[-0.7, -0.5, -2.3, 30, 13], [0.66, -0.55, -0.85, 27, 12], [-0.34, -0.8, -1.85, 34, 13], [0.3, -0.82, -1.25, 31, 12], [-0.96, 0.0, -2.85, 22, 11], [0.95, 0.0, -0.28, 20, 10]] as const) { const [x, y] = r.at(u, v); shardShape(b, x, y, a + r.p.sway * 0.02, l * (1 + r.p.power * 0.12), w, u < 0 ? am : pk); } });
        r.vineArm('off', { thorns: false, claw: pk, w: 3.2, fist: 3.2 });
        r.bigFeet({ kind: 'claw' });
        r.body({
          n: 2.25, ribs: 6, rib: 0.14, cap: 8, shade: { bounce: 1, contrast: 1.15 },
          skin: (b) => { for (const [u, v, q] of [[-0.78, 0.4, 5], [0.8, 0.34, 5], [-0.6, -0.5, 4], [0.7, -0.4, 4]] as const) { const [x, y] = r.at(u, v); shardShape(b, x, y + q, -Math.PI / 2 + u * 0.5, q * 2.2, q * 1.5, am); } },
          face: (b) => {
            r.scowl(b, { w: 13, h: 10, slant: 8, y: -5, gap: 11, lid: 0.2, line: M('dusk'), brow: 3 });
            // 한쪽만 찢어 올린 비웃음과 송곳니 둘
            r.mouth(b, { w: 30, y: 4, rest: 6, open: 11, curve: 4, teeth: 'fangs', bite: 8, lower: false, line: M('dusk'), ember: RAMPS.fire, smirk: 6 });
            // 배의 메아리 입
            r.mouth(b, { w: 16, y: 18, x: 3, rest: 3 + r.p.mouth * 2, open: 7, curve: 2.4, teeth: 'sparse', pitch: 4, bite: 2.4, line: M('dusk'), ember: RAMPS.fire });
            paint(b, strokeShape([[r.fx - 6, r.fy + 16], [r.fx - 4, r.fy + 14.6], [r.fx - 1, r.fy + 15.6]], 1.4, 1), M('dusk'), { mode: 'atop' }); paint(b, strokeShape([[r.fx + 6, r.fy + 15.6], [r.fx + 9, r.fy + 14.6], [r.fx + 11, r.fy + 16]], 1.4, 1), M('dusk'), { mode: 'atop' });
          },
        });
        // 귀나팔: 메아리를 엿듣는 금 나팔이 머리 옆에서 바깥 위로 벌어진다(외눈안경은 B_T06의 것)
        r.part((b) => {
          const [x, y] = r.at(0.84, -0.46), a = -0.7, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, sx = x + 7, sy = y - 1, L = 11, ex = sx + ux * L, ey = sy + uy * L;
          tubeCurve(b, [[x, y + 2], [x + 4, y + 2], [sx, sy]], 3, 3.4, RAMPS.gold, { gloss: 1 }, 8);
          shade(b, shape.poly([[sx + nx * 1.8, sy + ny * 1.8], [ex + nx * 7, ey + ny * 7], [ex - nx * 7, ey - ny * 7], [sx - nx * 1.8, sy - ny * 1.8]]), RAMPS.gold, form.sphere(ex - ux * 4, ey - uy * 4 - 3, 9, 9), { gloss: 1 });
          shade(b, shape.rotate(shape.ellipse(ex, ey, 2.6, 7.4), a, ex, ey), RAMPS.gold, form.sphere(ex - 1, ey - 2, 7, 8), { gloss: 1 });
          paint(b, shape.rotate(shape.ellipse(ex + ux * 0.8, ey + uy * 0.8, 1.6, 5.4), a, ex + ux * 0.8, ey + uy * 0.8), M('plum1'));
        });
        r.crown({ n: 7, len: 7.6, width: 3.6, stem: 3.4 });
        // 보석 관
        r.part((b) => { const [x, y] = r.at(0, -1); for (const [dx, l] of [[-9, 10], [0, 16], [9, 10]] as const) shardShape(b, x + dx, y - 3 + Math.abs(dx) * 0.2, -Math.PI / 2 + dx * 0.03, l, 7, pk); shade(b, strokeShape([[x - 13, y - 1], [x, y - 4], [x + 13, y - 1]], 4, 4), RAMPS.gold, form.barrel(y - 5, 6), { gloss: 1 }); });
        r.vineArm('lead', { thorns: false, claw: pk, w: 3.4, fist: 3.4 });
        // 외침 고리
        if (r.p.mouth > 0.75 && !r.fallen) for (let q = 0; q < 2; q++) { const x = r.fx + 14, y = r.fy + 8, R = 26 + q * 9 + r.p.i * 2; paint(r.b, shape.sector(x, y, R, R + 1.6, -0.5, 0.6), M(q ? 'plum3' : 'plum4')); }
      },
      props: () => [chip(18, 34, (b) => shardShape(b, 9, 32, -1.57, 28, 13, rampFrom('#a06be0'))), chip(14, 26, (b) => shardShape(b, 7, 24, -1.5, 20, 10, RAMPS.crystal))],
    },
    {
      // T05 뿌리깊은 고집왕: 콘셉트의 덩굴 왕. 나뭇가지 관, 이끼 수염, 가시 덩굴 팔 네 개
      id: 'B_T05', strike: 'sweep', w: W + 16, h: H + 4, rx: 37, ry: 26, leg: 8, gut: 'flesh', juice: row('B_T05').juice, ...ramps(row('B_T05'), rampFrom('#5c7a3a')), body: kingBody('#c0302a'), leaf: RAMPS.leaf, vines: 0,
      draw(r) {
        const bark = RAMPS.leather, lf = r.s.leaf;
        // 뒤쪽 큰 덩굴 팔
        for (const k of [-1, 1] as const) r.part((b) => {
          const [x, y] = r.at(k * 0.7, -0.4), sw = r.p.sway * 3, up = (k > 0 ? r.p.lead[1] : r.p.off[1]) * 1.4, pts: Pt[] = [[x, y], [x + k * 18, y - 24 + up], [x + k * 34, y - 18 + up + sw], [x + k * 24, y + 10 + up * 0.4 + sw]];
          tubeCurve(b, pts, 11, 4, rampFrom('#46602f'), { gloss: 0, bias: -0.1 }, 20);
          for (let q = 1; q < 7; q++) { const tt = q / 7, px = (1 - tt) ** 3 * pts[0][0] + 3 * (1 - tt) ** 2 * tt * pts[1][0] + 3 * (1 - tt) * tt * tt * pts[2][0] + tt ** 3 * pts[3][0], py = (1 - tt) ** 3 * pts[0][1] + 3 * (1 - tt) ** 2 * tt * pts[1][1] + 3 * (1 - tt) * tt * tt * pts[2][1] + tt ** 3 * pts[3][1]; spike(b, px, py - 3, -Math.PI / 2 + k * (tt * 2 - 0.4), 7, 4.4, lf); }
        });
        // 나뭇가지 관(뒤)
        const [tx, ty] = r.at(0, -0.9);
        const tips: [number, number, number][] = [];
        r.part((b) => {
          for (const [dx, a, l] of [[-16, -2.25, 25], [-7, -1.85, 31], [4, -1.4, 33], [14, -0.95, 27], [21, -0.55, 18], [-22, -2.65, 18]] as const) {
            const x = tx + dx, y = ty + 4 + Math.abs(dx) * 0.2, ex = x + Math.cos(a) * l + r.p.sway, ey = y + Math.sin(a) * l, mx = x + Math.cos(a) * l * 0.55, my = y + Math.sin(a) * l * 0.55, k = dx > 0 ? 1 : -1;
            tubeCurve(b, [[x, y], [x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5], [ex, ey]], 6.4, 2, bark, { gloss: 0 }, 8);
            tubeCurve(b, [[mx, my], [mx + k * 6, my - 2], [ex + k * 8, ey + 6]], 3.2, 1.6, bark, { gloss: 0 }, 5);
            tips.push([ex, ey, a], [ex + k * 8, ey + 6, a + k * 0.7], [mx, my, a - k * 0.9]);
          }
        });
        r.part((b) => { for (const [x, y, a] of tips) leaf(b, [x, y], a + r.p.sway * 0.1, 12, 7, 0.3, lf, y > ty - 14 ? -1 : 0, { vein: true }); });
        r.vineArm('off', { w: 4.2, fist: 3.8, leaves: true, reach: 6.5 });
        r.bigFeet({ ramp: bark, kind: 'root', spread: 0.54 });
        r.body({
          n: 2.35, ribs: 7, rib: 0.18, cap: 11, shade: { bounce: 0.8 },
          skin: (b, s) => { for (const [u, v] of [[-0.75, 0.5], [0.82, 0.4], [-0.55, -0.55]] as const) { const [x, y] = r.at(u, v); paint(b, shape.and(s, shape.splat(x, y, 6, 4, Math.round(u * 20 + 30), 0.4)), (px, py) => RAMPS.moss[(px + py) % 3 ? 3 : 4], { mode: 'atop' }); } },
          face: (b) => {
            // 나무껍질 눈두덩
            r.scowl(b, { w: 14, h: 10, slant: 8, y: -5, lid: 0.36, pupil: [3, 4], brow: 4 });
            for (const k of [-1, 1]) { const x = r.fx + k * 12 - (k > 0 ? 2 : 0); paint(b, strokeShape([[x - 8, r.fy + 2.5], [x, r.fy + 4.4], [x + 8, r.fy + 2.5]], 1.4, 1), r.s.body[1], { mode: 'atop' }); }
            // 주걱턱에서 솟은 뿌리 엄니 둘: 처진 입꼬리의 고집
            r.mouth(b, { w: 34, y: 7, rest: 8, open: 15, curve: -1.6, teeth: 'tusks', bite: 10, ember: RAMPS.fire, toothInk: M('bone2'), toothShade: M('bone1') });
          },
        });
        // 이끼 수염과 콧수염
        r.part((b) => { const x = r.fx, y = r.fy + 17 + r.p.mouth * 6; for (const [dx, l] of [[-16, 8], [-10, 12], [-4, 15], [2, 16], [8, 12], [14, 8]] as const) leaf(b, [x + dx, y - Math.abs(dx) * 0.28], Math.PI / 2 + dx * -0.01 + r.p.sway * 0.08, Math.min(l, Math.max(4, r.ground + 1 - y)), 8, 0.15, RAMPS.moss, dx > 4 ? -1 : 0); });
        r.crown({ n: 7, len: 7.4, width: 3.8, stem: 0, spread: 1.3 });
        // 둥지
        r.part((b) => { const x = tx - 2, y = ty - 7; shade(b, shape.ellipse(x, y, 10, 4.6), bark, form.sphere(x, y, 11, 6), { gloss: 0, texture: (px, py) => (hash2(px, py, 3) - 0.5) * 0.4 }); for (const dx of [-4, 1, 5]) ball(b, x + dx, y - 3, 2.6, 3, RAMPS.bone, { gloss: 0.6 }); });
        r.vineArm('lead', { w: 4.6, fist: 4.2, leaves: true, reach: 6.5 });
      },
      props: () => [chip(28, 16, (b) => { tubeCurve(b, [[2, 13], [12, 8], [25, 3]], 5, 1.6, RAMPS.leather, { gloss: 0 }); leaf(b, [14, 7], -0.9, 9, 5, 0.3, RAMPS.leaf); }), chip(26, 22, (b) => { tubeCurve(b, [[3, 19], [6, 4], [22, 3], [20, 14]], 8, 3, RAMPS.vine); })],
    },
  ];
}
