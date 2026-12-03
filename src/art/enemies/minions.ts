// 소환물 9종의 그림. 작으니 실루엣과 눈 하나로 읽힌다.
import { ball, boxed, form, M, noteRamp, paint, poly, RAMPS, rampFrom, rect, setPx, shade, shape, sparkle, tube, tubeCurve, type Pt, type Shape } from '@/art/core';
import { strokeShape } from './rig';
import { wave } from '@/art/registry';
import { drawn, type Rows } from './normal';
import { shardShape } from './gold';
import { crack, leaf, ramps, setIf, type Rig, type Species } from './rig';

/** 구 명암 세 단(빛은 왼쪽 위). 작은 토마토 핵을 칠할 때 쓴다 */
const sphereTone = (ramp: readonly number[], cx: number, cy: number, R: number) => (px: number, py: number): number => {
  const u = (px + 0.5 - cx) / R, v = (py + 0.5 - cy) / R, z = Math.sqrt(Math.max(0, 1 - u * u - v * v)), l = -u * 0.5 - v * 0.6 + z * 0.55;
  return ramp[l > 0.75 ? 5 : l > 0.42 ? 4 : l > -0.05 ? 3 : 2];
};
/** 소환물 가운데의 작은 토마토 핵과 세 갈래 꼭지 */
function tomatoCore(r: Rig, x: number, y: number, R: number, o: { leaves?: boolean } = {}): void {
  r.part((b) => {
    paint(b, shape.ellipse(x, y, R, R * 0.92), sphereTone(RAMPS.tomato, x, y, R));
    noteRamp(b, RAMPS.tomato);
    if (o.leaves ?? true) for (const a of [-2.6, -1.57, -0.55]) leaf(b, [x + 0.5, y - R * 0.8], a + r.p.sway * 0.1, R * 0.95, R * 0.62, a < -2 ? -0.5 : a > -1 ? 0.5 : 0, RAMPS.leaf);
  });
}

export function minionSpecies(row: Rows): Species[] {
  return [
    {
      // 삐죽 씨앗: 납작한 눈물형 토마토 씨. 연노랑 씨앗을 젤리 막이 감싸고, 정수리에 붉은 과육 조각이 들러붙었다. 사악한 실눈
      id: 'M_Seed', w: 32, h: 36, rx: 8.6, ry: 10.4, leg: 2, style: 'puff', gut: 'goo', ...ramps(row('M_Seed')), body: rampFrom('#e2c45e', 6, { sat: 1.05 }), accent: rampFrom('#c9e070'),
      draw(r) {
        const g = r.s.body, gel = r.s.accent, jit = r.p.anim === 'windup' ? (r.p.i % 2 ? 1 : -1) : 0;
        // 오른쪽 위로 끝이 기운 눈물형(3/4 시점이라 납작하다)
        const drop = (grow: number): Shape => r.sheared(boxed((x, y) => {
          const v = (y - r.cy) / (r.ry * grow), xx = x - r.cx - jit - (v < 0 ? -v * 2.2 : 0);
          const w = v < 0.15 ? Math.max(0, 1 - ((0.15 - v) / 1.15) ** 1.5) : Math.sqrt(Math.max(0, 1 - ((v - 0.15) / 0.85) ** 2));
          return Math.abs(v) <= 1 && Math.abs(xx) <= r.rx * grow * w;
        }, r.cx - r.rx * 1.6 - 4, r.cy - r.ry * 1.3, r.cx + r.rx * 1.6 + 4, r.cy + r.ry * 1.3));
        // 짧은 뿌리 다리
        r.part((b) => { for (const k of [-1, 1]) tubeCurve(b, [[r.cx + k * 3, r.bot - 2], [r.cx + k * 5.5 + r.p.feet[k < 0 ? 0 : 2] * 0.5, r.ground - 2], [r.cx + k * 7 + r.p.feet[k < 0 ? 0 : 2] * 0.5, r.ground - 0.6 - r.p.feet[k < 0 ? 1 : 3]]], 2.2, 1.2, RAMPS.vine, { gloss: 0 }, 5); });
        // 젤리 막: 씨앗보다 1~2픽셀 큰 연둣빛 테
        r.part((b) => { paint(b, drop(1.2), (px, py) => { const u = (px + 0.5 - r.cx) / r.rx, v = (py + 0.5 - r.cy) / r.ry; return gel[u + v < -0.7 ? 5 : u + v < 0.4 ? 4 : 3]; }); noteRamp(b, gel); }, { line: gel[1] });
        r.body({
          shape: drop(1), ribs: 0, cap: 0, gloss: false, form: form.sphere(r.cx - 1, r.cy + 1, r.rx * 1.15, r.ry * 1.05),
          skin: (b) => {
            // 씨앗 솜털 결
            for (const u of [-0.5, 0.05, 0.55]) { const [x, y] = r.at(u, 0); paint(b, strokeShape([[x * 0.5 + r.cx * 0.5 + 1, r.top + 3], [x, y], [x * 0.8 + r.cx * 0.2, r.bot - 2]], 0.9, 0.9), g[u < 0 ? 4 : 2], { mode: 'atop' }); }
            const [hx, hy] = r.at(-0.55, -0.05); paint(b, shape.capsule(hx, hy, hx + 0.5, hy + 3.5, 0.9), g[5], { mode: 'atop' });
          },
          face: (b) => {
            const L = M('umber');
            // 씨앗(sleepy): 처진 실눈, 다문 입은 가로 균열
            r.face(b, 'sleepy', { w: 4, h: 3, gap: 2, y: 0, ink: 'ember', shade: M('red3'), line: L, mw: 8, my: 4, rest: 1.4, open: 4, pitch: 2, bite: 1.4 });
          },
        });
        // 정수리에 들러붙은 붉은 과육 조각(과즙이 한 방울 흐른다)
        const [x, y] = r.at(0.1, -0.9), up = r.p.power;
        r.part((b) => {
          const t = RAMPS.tomato, f = RAMPS.flesh, s0 = shape.union(shape.ellipse(x, y - 0.5 - up, 5.2, 3.2, -0.25), shape.ellipse(x + 3.5, y + 0.8 - up, 2.6, 2.2));
          shade(b, s0, t, form.sphere(x - 1, y - 2, 6, 4), { gloss: 0.6 });
          paint(b, shape.and(s0, shape.ellipse(x + 0.5, y + 0.6 - up, 3.4, 1.4)), f[4], { mode: 'atop' });
          for (const dx of [-1.5, 1.5]) setIf(b, Math.round(x + dx), Math.round(y + 0.5 - up), RAMPS.seed[4]);
          paint(b, shape.capsule(x + 4.4, y + 1.6 - up, x + 4.6, y + 3.6 - up + r.p.t * 1.5, 0.8), t[3]);
        });
      },
      props: () => [drawn(10, 13, (b) => { paint(b, shape.ellipse(5, 7, 3.6, 5), rampFrom('#c9e070')[4]); ball(b, 5, 7, 2.6, 3.8, rampFrom('#e2c45e')); })],
    },
    {
      // 깔깔 새싹: 뿌리내린 새싹. 잎 두 장이 귀처럼 벌어지고 큰 입으로 웃는다
      id: 'M_Sprout', w: 38, h: 42, rx: 9.2, ry: 8.8, leg: 3.4, style: 'throw', gut: 'flesh', ...ramps(row('M_Sprout')),
      draw(r) {
        const s = r.p.sway;
        r.part((b) => { for (const [dx, l] of [[-7, 1], [-3, 0], [3, 0], [7.5, 1]] as const) tubeCurve(b, [[r.cx + dx * 0.3, r.bot - 2], [r.cx + dx * 0.8, r.ground - 3 - l], [r.cx + dx, r.ground - 0.7]], 2.6, 1, RAMPS.vine, { gloss: 0 }, 5); });
        const [x, y] = r.at(0, -0.86);
        r.part((b) => { for (const k of [-1, 1]) leaf(b, [x + k * 1.2, y + 1], k > 0 ? -0.75 - s * 0.14 : Math.PI + 0.75 - s * 0.14, 14, 7.2, k * 0.95, r.s.leaf, k > 0 ? -1 : 0, { vein: true }); });
        r.body({
          n: 2.2, ribs: 0, cap: 4,
          face: (b) => {
            // 깔깔 새싹(grin): 연두 반달 눈과 찢어진 웃음
            r.face(b, 'grin', { w: 4, h: 4, gap: 2, y: -2, ink: 'venom', line: M('pine'), mw: 10, my: 3, rest: 3, open: 6, pitch: 2, bite: 1.6 });
          },
        });
        r.part((b) => leaf(b, [x, y + 1.6], -1.6 + s * 0.2, 6, 3.6, 0.5, r.s.leaf, 1));
      },
      props: () => [drawn(14, 10, (b) => leaf(b, [2, 7], -0.3, 11, 6, -0.3, RAMPS.leaf, 0, { vein: true }))],
    },
    {
      // 딱딱 해골: 바싹 마른 붉은 토마토가 뼈 가면을 썼다. 딸깍이는 뼈 턱
      id: 'M_Skull', w: 38, h: 40, rx: 9.8, ry: 8.8, leg: 3.6, style: 'leap', gut: 'flesh', ...ramps(row('M_Skull')), body: rampFrom('#b22c34'), leaf: RAMPS.leaf,
      draw(r) {
        const g = RAMPS.bone, jaw = 2 + r.p.mouth * 4;
        r.feet({ ramp: g, kind: 'stick', len: 4, h: 2, spread: 0.46 });
        // 뼈 턱
        r.part((b) => { const [x, y] = r.at(0.14, 0.62); shade(b, shape.round(x - 5, y + jaw - 2.4, 10, 4.6, 2), g, form.column(x - 5, 10), { gloss: 0, bias: -0.08 }); for (let k = 0; k < 4; k++) rect(b, Math.round(x - 4 + k * 2.4), Math.round(y + jaw - 3), 1, 2, g[5]); });
        r.body({
          n: 2.3, ribs: 5, rib: 0.16, cap: 4, shade: { contrast: 1.15 },
          face: (b) => {
            // 얼굴 앞의 뼈 가면(몸의 절반 아래)
            const mx = r.fx, my = r.fy;
            paint(b, shape.union(shape.ellipse(mx, my, 7.8, 5.4), shape.round(mx - 5, my + 1, 10, 5.4, 1.8)), (px, py) => g[py < my - 2 ? 5 : px < mx ? 4 : 3], { mode: 'atop' });
            const wide = r.p.eyes === 'wide' || r.p.eyes === 'glare', shut = r.p.eyes === 'shut', y = my - 0.5;
            for (const k of [-1, 1]) {
              const x = mx + k * 3.8, R = k < 0 ? 2.6 : 2.3;
              // 눈구멍: 안쪽 위가 깎인 V자, 속에 찢어진 노란 불빛
              if (shut) paint(b, shape.ellipse(x, y, R, R * 0.45), M('umber'), { mode: 'atop' });
              else paint(b, shape.poly([[x + k * R * 1.1, y - R * 1.1], [x - k * R * 1.05, y - R * 0.1], [x - k * R * 0.7, y + R * 0.95], [x + k * R * 0.9, y + R * 0.8]]), M('umber'), { mode: 'atop' });
              if (!shut) { const gx = Math.round(x - 0.5), gy = Math.round(y + 0.4); setPx(b, gx, gy, wide ? M('lemon') : M('gold4')); setPx(b, gx - k, gy, M('ember2')); }
            }
            poly(b, [[mx + 0.5, y + 2], [mx + 1.6, y + 3.6], [mx - 0.6, y + 3.6]], M('umber'), 'atop');
            for (let k = 0; k < 3; k++) setIf(b, Math.round(mx - 2 + k * 2), Math.round(my + 4.6), M('umber'));
          },
        });
        r.crown({ n: 5, len: 7, width: 3.6, stem: 4, droop: 1.6 });
      },
      props: () => [drawn(13, 8, (b) => { tube(b, 3, 4, 10, 4, 1.2, 1.2, RAMPS.bone); for (const x of [3, 10]) { ball(b, x, 2.8, 1.6, 1.5, RAMPS.bone); ball(b, x, 5.2, 1.6, 1.5, RAMPS.bone); } })],
    },
    {
      // 동글 거품: 얇은 거품 막 속에 떠 있는 토마토. 노란 찢어진 눈으로 터질 때를 노린다
      id: 'M_Bubble', w: 38, h: 44, rx: 7.6, ry: 7.2, leg: 11, float: true, style: 'puff', gut: 'goo', ...ramps(row('M_Bubble')), body: RAMPS.tomato,
      draw(r) {
        const wob = wave(r.p.t) * 0.05, R = r.rx + 4.6 + r.p.power * 1.4, bx = r.cx + r.shear(r.cy), by = r.cy - 1.5;
        r.body({
          ribs: 4, rib: 0.12, n: 2.15, cap: 4,
          face: (b) => {
            // 동글 거품(sleepy): 처진 청록 실눈과 가로 균열 입
            r.face(b, 'sleepy', { w: 4, h: 4, gap: 2, y: -1, ink: 'ice', mw: 8, my: 3, rest: 1.6, open: 4.4, pitch: 2, bite: 1.4 });
          },
        });
        r.crown({ len: 6, width: 3.6, stem: 3 });
        // 1픽셀 거품 막: 왼쪽 위는 밝게, 오른쪽 아래는 물빛. 속은 비어 있다
        r.part((b) => {
          const ring = shape.ring(bx, by, R - 1, R, 1 - wob);
          paint(b, ring, (px, py) => { const u = px + 0.5 - bx, v = py + 0.5 - by, d = (u + v) / R; return d < -0.9 ? M('cream') : d < 0.2 ? M('teal4') : d < 0.95 ? M('teal3') : M('teal2'); });
          // 반짝이는 창
          paint(b, shape.and(shape.ring(bx, by, R - 3, R - 2, 1 - wob), boxed((x, y) => x - bx < -R * 0.3 && y - by < -R * 0.35, bx - R, by - R, bx, by)), M('cream'));
          setPx(b, Math.round(bx + R * 0.55), Math.round(by + R * 0.5), M('frost'));
        }, { outline: false });
        for (const [dx, dy, q] of [[-R - 2.5, 5, 1.4], [R + 1.5, -6, 1.8]] as const) r.part((b) => { paint(b, shape.ring(bx + dx, by + dy + wave(r.p.t, dx * 0.1), q - 1, q + 0.2), M('teal3')); setPx(b, Math.round(bx + dx - 0.6), Math.round(by + dy - 0.6 + wave(r.p.t, dx * 0.1)), M('cream')); }, { outline: false });
      },
      props: () => [drawn(10, 10, (b) => { paint(b, shape.ring(5, 5, 2.8, 4), M('teal3')); setPx(b, 3, 3, M('cream')); })],
    },
    {
      // 데굴 톱니: 굴러가는 황동 톱니. 가운데 성난 얼굴
      id: 'M_Gear', w: 40, h: 40, rx: 11, ry: 11, leg: 1.2, style: 'ram', gut: 'metal', ...ramps(row('M_Gear')), body: RAMPS.bronze,
      draw(r) {
        const g = r.s.body, rot = r.p.anim === 'move' ? r.p.i * 0.262 : r.p.anim === 'attack' ? r.p.i * 0.4 : r.p.anim === 'windup' ? r.p.i * -0.3 : wave(r.p.t) * 0.1, n = 8, { cx, cy } = r;
        const gear = r.sheared(boxed((x, y) => { const dx = (x - cx) / r.rx, dy = (y - cy) / r.ry, d = Math.hypot(dx, dy), a = ((((Math.atan2(dy, dx) + rot) * n) / (Math.PI * 2)) % 1 + 1) % 1; return d <= 0.82 || (d <= 1.06 && Math.abs(a - 0.5) < 0.27 - (d - 0.8) * 0.3); }, cx - r.rx * 1.2 - 2, cy - r.ry * 1.2 - 2, cx + r.rx * 1.2 + 2, cy + r.ry * 1.2 + 2));
        r.body({
          shape: gear, ribs: 0, cap: 0, gloss: false, form: form.bevel(gear, r.s.w, r.s.h, 3), shade: { gloss: 1, contrast: 1.25 },
          skin: (b) => {
            paint(b, shape.ring(cx + r.shear(cy), cy, r.rx * 0.68, r.rx * 0.78), g[2], { mode: 'atop' });
            for (let k = 0; k < 4; k++) { const a = rot * 1 + k * 1.57 + 0.4, x = cx + Math.cos(a) * r.rx * 0.73 + r.shear(cy), y = cy + Math.sin(a) * r.ry * 0.73; setIf(b, Math.floor(x), Math.floor(y), g[5]); setIf(b, Math.floor(x) + 1, Math.floor(y) + 1, g[1]); }
            // 톱니 바퀴 속에 갇힌 토마토 핵
            paint(b, shape.ellipse(cx + r.shear(cy), cy, r.rx * 0.62, r.ry * 0.62), sphereTone(RAMPS.tomato, cx + r.shear(cy), cy, r.rx * 0.62), { mode: 'atop' });
            noteRamp(b, RAMPS.tomato);
          },
          face: (b) => {
            // 톱니(brute): 주황 V자 눈과 꽉 문 사각 이
            r.face(b, 'brute', { w: 4, h: 4, gap: 2, x: -1, y: -1, slant: 3, ink: 'ember', mouth: 'grit', mw: 7, my: 2, rest: 2, open: 4, pitch: 2, bite: 1.5 });
          },
        });
        r.crown({ n: 5, len: 5.4, width: 3.2, stem: 3, y: 1.6, spread: 1.15, ramp: RAMPS.leaf });
      },
      props: () => [drawn(12, 12, (b) => { paint(b, boxed((x, y) => { const d = Math.hypot(x - 6, y - 6), a = ((Math.atan2(y - 6, x - 6) * 6) / 6.283 + 9) % 1; return (d < 3.6 || (d < 5 && Math.abs(a - 0.5) < 0.28)) && d > 1.2; }, 0, 0, 12, 12), (px, py) => RAMPS.bronze[px + py < 11 ? 4 : 3]); })],
    },
    {
      // 팔랑 책장: 접힌 종이 새. 글줄과 잉크 눈
      id: 'M_Page', w: 40, h: 42, rx: 8, ry: 8, leg: 10, float: true, style: 'throw', gut: 'paper', ...ramps(row('M_Page')),
      draw(r) {
        const g = r.s.body, f = r.p.anim === 'move' ? wave(r.p.i / 3) : r.p.anim === 'idle' ? wave(r.p.t) : r.p.flap - r.p.power, ink = r.s.accent;
        const fold = r.p.anim === 'windup' ? 1 - r.p.power * 0.5 : 1;
        const side = (k: 1 | -1): void => r.part((b) => {
          const [x, y] = r.at(k * 0.1, 0), w = 13 * fold, up = f * 4;
          const P: readonly Pt[] = [[x, y - 6], [x + k * w * 0.6, y - 8 + up * 0.6], [x + k * w, y - 5 + up], [x + k * w * 0.94, y + 5 + up * 0.8], [x + k * w * 0.5, y + 5 + up * 0.3], [x, y + 8]];
          poly(b, P, g[k < 0 ? 4 : 3]);
          poly(b, [P[0], P[1], P[4], P[5]], g[k < 0 ? 5 : 4]);
          for (let q = 0; q < 3; q++) { const yy = Math.round(y - 2 + q * 3); for (let i = 3; i < w - 3; i++) if ((i * 7 + q * 5) % 6 !== 0) setIf(b, Math.round(x + k * i), Math.round(yy + (up * i) / w), ink[k < 0 ? 4 : 3]); }
          // 말린 귀퉁이
          poly(b, [P[3], [P[3][0] - k * 3, P[3][1]], [P[3][0], P[3][1] - 3]], g[2]);
        });
        side(1); side(-1);
        // 책장 사이에 끼인 토마토 핵과 얼굴
        const [px, py] = r.at(0, 0.05), R = 6.2;
        tomatoCore(r, px, py, R);
        r.part((b) => {
          const X = Math.round(px), yy = Math.round(py), st = r.p.eyes, L = M('wine');
          if (st === 'shut') { rect(b, X - 3, yy - 1, 2, 1, L); rect(b, X + 1, yy - 1, 2, 1, L); }
          else { for (const k of [-1, 1]) { const ex = X + (k < 0 ? -3 : 1); rect(b, ex, yy - 2, 2, st === 'wide' ? 3 : 2, M('gold4')); setPx(b, ex + (k < 0 ? 1 : 0), yy - 1, L); setPx(b, ex + (k < 0 ? 0 : 1), yy - 3, L); } }
          rect(b, X - 2, yy + 2, 4, 1 + Math.round(r.p.mouth * 2), L); setPx(b, X - 1, yy + 2, M('cream')); setPx(b, X + 1, yy + 2, M('cream'));
        }, { outline: false });
        r.part((b) => { const [x, y] = r.at(0, 0.9); poly(b, [[x - 1, y], [x + 1.6, y], [x + 1 + r.p.sway, y + 6], [x, y + 4.6], [x - 1 + r.p.sway, y + 6]], RAMPS.clothRed[3]); });
      },
      props: () => [drawn(14, 12, (b) => { poly(b, [[2, 3], [11, 2], [12, 9], [3, 10]], RAMPS.bone[4]); for (const y of [4, 6, 8]) rect(b, 4, y, 7, 1, RAMPS.dark[4]); })],
    },
    {
      // 삐침 별: 통통한 별. 꼬리 달린 성난 얼굴
      id: 'M_Star', w: 44, h: 46, rx: 10.6, ry: 10.6, leg: 10, float: true, style: 'leap', gut: 'gold', ...ramps(row('M_Star')),
      draw(r) {
        const tl = RAMPS.clothYellow, spin = r.p.anim === 'attack' ? r.p.i * 0.5 : wave(r.p.t) * 0.12, x = r.cx + r.shear(r.cy), y = r.cy;
        r.part((b) => { for (let k = 3; k > 0; k--) { const t = k / 3, q = wave(r.p.t, t * 0.4); ball(b, x - 6 - t * 8 - r.p.lean, y - 1 + q * 1.4 + t * 2 - r.p.dy * 0.3, 3.4 - t * 2, 2.8 - t * 1.6, tl, { gloss: 0.5 }); } });
        // 금빛 별 꼭짓점 위에 앉은 토마토
        r.part((b) => { const st = shape.star(x, y, r.rx * 1.3, r.rx * 0.62, 5, -Math.PI / 2 + spin + 0.63, r.ry / r.rx); shade(b, st, RAMPS.gold, form.bevel(st, b.w, b.h, 3), { gloss: 0.8 }); });
        const soft = shape.ellipse(x, y, r.rx * 0.8, r.ry * 0.76);
        r.body({
          shape: soft, ribs: 0, cap: 4, gloss: true, ramp: RAMPS.tomato, shade: { contrast: 1.1 },
          face: (b) => {
            // 삐침 별(brute): 주황 V자 눈과 톱니 입
            r.face(b, 'brute', { w: 4, h: 4, gap: 2, x: -1, y: 0, slant: 3.4, ink: 'ember', mw: 6, my: 4, rest: 1.6, open: 4, pitch: 2, bite: 1.5, lower: false });
          },
        });
        r.crown({ n: 5, len: 5, width: 3, stem: 2.6, y: 2.4, ramp: RAMPS.leaf });
        if (r.p.power > 0.3 || r.p.i === 2) sparkle(r.b, Math.round(x + 7), Math.round(y - 8), 1, M('cream'));
      },
      props: () => [drawn(11, 11, (b) => paint(b, shape.star(5.5, 5.5, 4.6, 2, 5), RAMPS.seed[3]))],
    },
    {
      // 통통 불씨: 불꽃 방울. 불 속 토마토 핵이 노려본다
      id: 'M_Ember', w: 36, h: 46, rx: 9.2, ry: 9, leg: 1.8, style: 'leap', gut: 'lava', ...ramps(row('M_Ember')), body: RAMPS.fire,
      draw(r) {
        const L = RAMPS.fire, t = r.p.t, x = r.cx, big = 1 + r.p.power * 0.25;
        r.part((b) => { for (const k of [-1, 1]) ball(b, x + k * 3.6 + r.p.feet[k < 0 ? 0 : 2] * 0.5, r.ground - 1.4 - r.p.feet[k < 0 ? 1 : 3], 2.2, 1.6, RAMPS.darkLeather, { gloss: 0 }); });
        const flame = (k: number, w: number, ph: number): Pt[] => { const q = wave(t, ph) * 1.6 - r.p.lean * 0.6, H = r.ry * 2 * k * big; return [[x - w, r.bot - 4], [x - w * 1.04, r.bot - H * 0.42], [x - w * 0.62 + q * 0.3, r.bot - H * 0.66], [x - w * 0.5 + q * 0.5, r.bot - H * 0.86], [x - w * 0.12, r.bot - H * 0.72], [x + w * 0.2 + q, r.bot - H * 1.16], [x + w * 0.46, r.bot - H * 0.74], [x + w * 0.9 - q * 0.4, r.bot - H * 0.82], [x + w * 1.02, r.bot - H * 0.4], [x + w * 0.96, r.bot - 4], [x + w * 0.5, r.bot], [x - w * 0.5, r.bot]]; };
        r.part((b) => { poly(b, flame(1.2, r.rx * big, 0), L[2]); poly(b, flame(1.02, r.rx * 0.86 * big, 0.2), L[3]); poly(b, flame(0.78, r.rx * 0.6 * big, 0.5), L[4]); }, { line: M('wine') });
        // 불길 속의 토마토 핵(얼굴은 핵에)
        const R = 7, cy = r.bot - R - 0.5;
        tomatoCore(r, x, cy, R);
        r.part((b) => {
          // 3픽셀 높이 눈은 ^^로 읽혀서 4픽셀 눈과 V자 눈썹을 쓴다
          // 불씨(grin): 반달 눈으로 깔깔대며 찢어진 웃음
          r.face(b, 'grin', { w: 4, h: 4, gap: 1, y: cy - r.fy - 1, x: -1, glow: M('lemon'), hot: M('cream'), shade: M('gold4'), line: M('wine'), mw: 7, my: cy - r.fy + 3, rest: 1.8, open: 3.6, pitch: 2, bite: 1.2, lower: false });
        }, { outline: false });
        for (let k = 0; k < 2; k++) { const q = (t + k * 0.5) % 1; setPx(r.b, Math.round(x + (k ? 6 : -6) + wave(q) * 1.4), Math.round(r.top - 1 - q * 8), L[q < 0.5 ? 5 : 3]); }
      },
      props: () => [drawn(9, 11, (b) => { poly(b, [[2, 8], [3, 3], [5, 1], [7, 5], [6, 9], [3, 9]], RAMPS.fire[3]); poly(b, [[3.4, 8], [4.6, 4], [5.8, 8]], RAMPS.fire[5]); })],
    },
    {
      // 콕콕 얼음: 세로로 선 얼음 가시. 성난 눈
      id: 'M_Shard', w: 36, h: 48, rx: 8, ry: 11.4, leg: 7, float: true, style: 'dive', gut: 'gem', ...ramps(row('M_Shard')),
      draw(r) {
        const g = r.s.body, P = (u: number, v: number): Pt => r.at(u, v);
        r.part((b) => { const [x, y] = P(-0.4, 0.1), [x2, y2] = P(0.5, 0.2); shardShape(b, x, y, -2.5, 10, 5, g); shardShape(b, x2, y2, -0.7, 9, 5, g); });
        r.part((b) => {
          poly(b, [P(-0.1, -1.05), P(0.85, -0.3), P(0.6, 0.4), P(0.05, 1.12), P(-0.72, 0.36), P(-0.86, -0.34)], g[3]);
          poly(b, [P(-0.1, -1.05), P(-0.2, -0.1), P(0.05, 1.12), P(-0.72, 0.36), P(-0.86, -0.34)], g[4]);
          poly(b, [P(-0.1, -1.05), P(-0.4, -0.3), P(-0.86, -0.34)], g[5]);
          poly(b, [P(0.85, -0.3), P(0.6, 0.4), P(0.05, 1.12), P(0.3, 0.1)], g[2]);
          poly(b, [P(0.1, 0.6), P(0.05, 1.12), P(0.5, 0.5)], g[1]);
          // 얼음 속에 갇힌 토마토 핵
          const [kx, ky] = P(-0.05, 0.1); paint(b, shape.ellipse(kx, ky, r.rx * 0.86, r.ry * 0.6), (px, py) => sphereTone(RAMPS.tomato, kx, ky, r.rx * 0.86)(px, py), { mode: 'atop' }); noteRamp(b, RAMPS.tomato);
          // 콕콕 얼음(brute): 청록 V자 눈과 톱니 입
          r.face(b, 'brute', { w: 4, h: 4, gap: 2, y: -1, x: -1, slant: 3.4, ink: 'ice', line: M('navy'), mw: 6, my: 3, rest: 1.6, open: 4, pitch: 2, bite: 1.4 });
        });
        const [x, y] = P(-0.1, -1.05);
        r.part((b) => { for (const a of [-2.5, -1.57, -0.64]) leaf(b, [x, y + 1.6], a, 4.2, 2.8, a < -2 ? -0.5 : a > -1 ? 0.5 : 0, RAMPS.leaf); });
        if (r.p.power > 0.3) sparkle(r.b, Math.round(x + 4), Math.round(y + 2), 3, M('frost'));
      },
      props: () => [drawn(8, 14, (b) => shardShape(b, 4, 12, -1.57, 10, 5, rampFrom('#b8e8ff')))],
    },
  ];
}
