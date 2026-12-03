// 특수 자세: 웅크린 구르기 공과 바닥에 누운 몸을 부위 덩어리로 다시 그린다. 선 몸을 돌리지 않으므로 빛·외곽선·단축이 맞다.
//
// 누운 몸은 3D 좌표 (X 화면 오른쪽, F 화면 앞=아래, Z 위)를 x = X, y = F·0.6 − Z·0.8 로 비춘다(3/4 탑다운).
// 구르기 공은 단계마다 손으로 놓은 화면 배치다.
import { createBuf, form, getPx, offsetRamp, rotate, setPx, shade, shape, solid, T, type PixelBuf, type Ramp } from '../core';
import { CX, GROUND, RIG, stamp, type BodySpec, type RigOut, type V2 } from './rig';
import { drawHead, type View } from './heads';

type V3 = readonly [number, number, number];
const FY = 0.6, ZY = 0.8;
const add = (...v: V3[]): V3 => [v.reduce((s, p) => s + p[0], 0), v.reduce((s, p) => s + p[1], 0), v.reduce((s, p) => s + p[2], 0)];
const mul = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k];
const depth = (v: V3): number => v[1] * FY + v[2] * ZY;

interface Part { d: number; draw: (b: PixelBuf) => void }
interface Stage { ox: number; oy: number }
const toScreen = (s: Stage, v: V3): V2 => [s.ox + v[0], s.oy + v[1] * FY - v[2] * ZY];

function sphere(st: Stage, c: V3, r: number, ramp: Ramp, o: { gloss?: number; ry?: number } = {}): Part {
  return {
    d: depth(c),
    draw: (b) => {
      const [x, y] = toScreen(st, c), ry = o.ry ?? r;
      shade(b, shape.ellipse(x, y, r, ry), ramp, form.sphere(x - 0.3, y - 0.3, r + 0.5, ry + 0.5), { gloss: o.gloss ?? 0, bounce: 0.4 });
    },
  };
}
function capsule(st: Stage, a: V3, z: V3, r0: number, r1: number, ramp: Ramp): Part {
  return {
    d: depth(mul(add(a, z), 0.5)),
    draw: (b) => {
      const [x0, y0] = toScreen(st, a), [x1, y1] = toScreen(st, z);
      shade(b, shape.capsule(x0, y0, x1, y1, r0, r1), ramp, form.tube(x0, y0, x1, y1, r0 + 0.3, r1 + 0.3), { gloss: 0, tidy: false });
    },
  };
}
/** 소매가 덮는 팔: 어깨~손 중 len만큼 소매, 나머지 살, 끝에 손 */
function arm(st: Stage, spec: BodySpec, sh: V3, hand: V3, far: boolean): Part {
  const dim = (r: Ramp): Ramp => (far ? offsetRamp(r, -1) : r), { sleeve } = spec.top;
  const mid = add(sh, mul(add(hand, mul(sh, -1)), sleeve.len));
  return {
    d: depth(mul(add(sh, hand), 0.5)),
    draw: (b) => {
      const l = createBuf(RIG, RIG);
      capsule(st, sh, hand, 1.9, 1.7, dim(spec.skin)).draw(l);
      capsule(st, sh, mid, 2.3, 2.1, dim(sleeve.ramp)).draw(l);
      if (sleeve.cuff) { const c0 = add(sh, mul(add(hand, mul(sh, -1)), Math.max(0, sleeve.len - 0.18))); capsule(st, c0, mid, 2.35, 2.2, dim(sleeve.cuff)).draw(l); }
      sphere(st, hand, 1.9, dim(spec.top.glove ?? spec.skin), { gloss: 0.4 }).draw(l);
      stamp(b, l);
    },
  };
}
/** 부위를 앞뒤 순서로 얹는다. 겹친 경계는 stamp가 어둡게 누른다. */
function compose(parts: Part[]): PixelBuf {
  const b = createBuf(RIG, RIG);
  for (const p of [...parts].sort((a, z) => a.d - z.d)) { const l = createBuf(RIG, RIG); p.draw(l); stamp(b, l); }
  return b;
}
/** 머리칼 덩어리에 정수리에서 퍼지는 굵은 홈 세 줄 */
function hairGrooves(b: PixelBuf, ramp: Ramp, cx: number, cy: number, crx: number, cry: number, r: number): void {
  let dx = cx - crx, dy = cy - cry;
  const n = Math.hypot(dx, dy);
  if (n < 0.6) { dx = 0.3; dy = 1; } else { dx /= n; dy /= n; }
  for (const deg of [-50, -6, 40]) {
    const a = (deg * Math.PI) / 180, ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a);
    for (let t = 1.4; t < r * 1.6; t += 0.5) {
      const x = Math.floor(crx + ux * t), y = Math.floor(cry + uy * t);
      if (Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.1) > r - 1.2) { if (t > 3) break; continue; }
      const i = ramp.indexOf(getPx(b, x, y));
      if (solid(b, x, y) && i >= 2) setPx(b, x, y, ramp[Math.max(1, i - 2)]);
    }
  }
}

/* ───────────────────────── 구르기 공 ───────────────────────── */

// 공 자세는 단계마다 손으로 놓은 배치다(화면 좌표, 땅 y=43). 마지막 수(z)가 큰 부위가 앞에 온다.
type Blob = readonly ['shell' | 'hips' | 'knee' | 'hand' | 'boot', number, number, number, number, number];
type Rod = readonly ['arm' | 'shin', number, number, number, number, number, number];
/** 머리: 중심·반지름·z·정수리 점, 얼굴 [x, y, rx, ry, 눈 x, 눈 y, 두 눈 사이(0이면 한 눈)] */
type Head = readonly ['head', number, number, number, number, number, number, number, (readonly number[])?];
type TuckPart = Blob | Rod | Head;
/** 옆 구르기 공의 기본 배치(머리가 앞아래). 좌표는 공 가운데(24, 35)에서의 밀림 */
const BALL_C: V2 = [24, 35.2];
const SIDE_BALL: readonly TuckPart[] = [
  ['hips', -5.2, -4.6, 4.2, 3.8, 0], ['shell', 0, 0, 7.4, 6.8, 1], ['boot', 2.8, -7, 2.3, 1.7, 4], ['knee', 5.4, -2.8, 2.7, 2.6, 1.5],
  ['head', 3.8, 3.6, 5.2, 5, 2, 7, 6.6], ['arm', -0.6, -1.6, 3, -4.4, 2.1, 3], ['hand', 3.2, -4.8, 1.9, 1.9, 3.5],
];
/** 기본 배치를 가운데 둘레로 시계 방향 k×90° 돌려 화면 좌표로 */
function spinPart(t: TuckPart, k: number): TuckPart {
  const r = (x: number, y: number): V2 => { let a = x, b = y; for (let i = 0; i < k; i++) [a, b] = [-b, a]; return [BALL_C[0] + a, BALL_C[1] + b]; };
  if (t[0] === 'arm' || t[0] === 'shin') { const [p, q] = [r(t[1], t[2]), r(t[3], t[4])]; return [t[0], p[0], p[1], q[0], q[1], t[5], t[6]]; }
  if (t[0] === 'head') {
    const c = r(t[1], t[2]), cr = r(t[6], t[7]);
    // 마지막 단계(앞위)에서만 고개를 들어 얼굴이 보인다
    const face = k === 3 ? [c[0] + 2.4, c[1] + 1.2, 2.8, 2.6, c[0] + 3.4, c[1] + 0.6, 0] : undefined;
    return ['head', c[0], c[1], t[3], t[4], t[5], cr[0], cr[1], face];
  }
  const c = r(t[1], t[2]), swap = k % 2 === 1;
  return [t[0], c[0], c[1], swap ? t[4] : t[3], swap ? t[3] : t[4], t[5]];
}
const TUCK: Record<View, readonly (readonly TuckPart[])[]> = {
  // 앞으로 구른다: 정수리가 앞장서고(등이 위) → 다리가 머리 위로 넘어가며 눌림 → 무릎을 껴안은 앞모습 → 고개를 들며 풀림
  down: [
    [['hips', 24, 28.6, 5, 3.4, 0], ['shell', 24, 33, 8, 6.4, 1], ['arm', 17.4, 31.5, 18.4, 38, 2.2, 2], ['arm', 30.6, 31.5, 29.6, 38, 2.2, 2], ['knee', 19.6, 41, 2.6, 2.2, 1.5], ['knee', 28.4, 41, 2.6, 2.2, 1.5], ['hand', 18.6, 38.8, 1.9, 1.9, 3], ['hand', 29.4, 38.8, 1.9, 1.9, 3], ['head', 24, 38, 5.6, 5, 4, 24, 41.6]],
    [['shin', 20.8, 31.6, 20.2, 29.4, 2.2, -1], ['shin', 27.2, 31.6, 27.8, 29.4, 2.2, -1], ['shell', 24, 36.6, 9, 5.4, 0], ['hips', 24, 32, 6.6, 4, 1], ['arm', 18.4, 34.6, 16.6, 37.6, 2.1, 2], ['arm', 29.6, 34.6, 31.4, 37.6, 2.1, 2], ['hand', 16.4, 38, 1.8, 1.8, 3], ['hand', 31.6, 38, 1.8, 1.8, 3], ['head', 24, 41.2, 4.4, 2.4, 2, 24, 43.6]],
    [['shell', 24, 34, 7.6, 6.6, 0], ['head', 24, 30.4, 5.4, 5, 1, 24, 25.4, [24, 33.2, 3.4, 1.8, 24, 33.2, 4]], ['shin', 20.6, 37, 21, 41.4, 2.4, 1.5], ['shin', 27.4, 37, 27, 41.4, 2.4, 1.5], ['knee', 20.8, 36, 3, 2.8, 2], ['knee', 27.2, 36, 3, 2.8, 2], ['arm', 16.8, 32, 19.4, 38.4, 2.1, 2.5], ['arm', 31.2, 32, 28.6, 38.4, 2.1, 2.5], ['hand', 19.8, 38.8, 1.9, 1.9, 3], ['hand', 28.2, 38.8, 1.9, 1.9, 3]],
    [['boot', 20.4, 42.2, 2.3, 1.5, 0.5], ['boot', 27.6, 42.2, 2.3, 1.5, 0.5], ['shell', 24, 35.2, 7.6, 6, 0], ['knee', 20.6, 39.6, 2.8, 2.5, 1], ['knee', 27.4, 39.6, 2.8, 2.5, 1], ['head', 24, 28.6, 5.6, 5.2, 2, 24, 23.4, [24, 31.4, 3.8, 2, 24, 31, 4]], ['arm', 17, 31.4, 19.8, 37.2, 2.1, 2.5], ['arm', 31, 31.4, 28.2, 37.2, 2.1, 2.5], ['hand', 20.2, 37.6, 1.9, 1.9, 3], ['hand', 27.8, 37.6, 1.9, 1.9, 3]],
  ],
  // 화면 위로 구른다: 뒷머리가 앞장서고 → 엉덩이가 넘어가며 눌림 → 정수리가 아래로 → 등을 보이며 풀림
  up: [
    [['head', 24, 29, 5.6, 5, 0, 24, 24.2], ['shell', 24, 35, 8, 6.4, 1], ['arm', 17.2, 34, 18.4, 30, 2.2, 2], ['arm', 30.8, 34, 29.6, 30, 2.2, 2], ['hand', 18.6, 29.6, 1.9, 1.9, 3], ['hand', 29.4, 29.6, 1.9, 1.9, 3], ['hips', 24, 40.4, 5.4, 3, 2]],
    [['shin', 20.8, 31.6, 20.2, 29.4, 2.2, -1], ['shin', 27.2, 31.6, 27.8, 29.4, 2.2, -1], ['shell', 24, 36.6, 9, 5.4, 0], ['hips', 24, 32, 6.6, 4, 1], ['arm', 18.4, 34.6, 16.6, 37.6, 2.1, 2], ['arm', 29.6, 34.6, 31.4, 37.6, 2.1, 2], ['hand', 16.4, 38, 1.8, 1.8, 3], ['hand', 31.6, 38, 1.8, 1.8, 3]],
    [['knee', 20.6, 28.6, 2.6, 2.4, -1], ['knee', 27.4, 28.6, 2.6, 2.4, -1], ['shell', 24, 33.6, 8, 6.2, 0], ['arm', 17, 32, 18.6, 38, 2.1, 1], ['arm', 31, 32, 29.4, 38, 2.1, 1], ['hand', 18.8, 38.6, 1.9, 1.9, 1.5], ['hand', 29.2, 38.6, 1.9, 1.9, 1.5], ['head', 24, 39, 5.4, 4.4, 2, 24, 43]],
    [['hips', 24, 40.6, 5.4, 3, 0], ['shell', 24, 35, 7.8, 6.2, 1], ['head', 24, 28.6, 5.6, 5.2, 2, 24, 24], ['arm', 17, 31.6, 18.4, 38.4, 2.1, 2.5], ['arm', 31, 31.6, 29.6, 38.4, 2.1, 2.5], ['hand', 18.6, 38.8, 1.9, 1.9, 3], ['hand', 29.4, 38.8, 1.9, 1.9, 3]],
  ],
  // 오른쪽으로 구른다(시계 방향): 같은 공 배치를 단계마다 90°씩 돌린다. 갈색 머리 덩어리가 앞아래 → 뒤아래 → 뒤위 → 앞위로 돌고
  // 흰 신이 반대편 테두리에 점으로 남아 도는 방향을 보인다
  side: [0, 1, 2, 3].map((k) => SIDE_BALL.map((t) => spinPart(t, k))),
};

/** 웅크린 공. k는 0~3 구르기 단계. 발은 실루엣 안에 숨는다. */
export function drawTuck(spec: BodySpec, view: View, k: number): RigOut {
  const list = TUCK[view][((k % 4) + 4) % 4], { top, bottom } = spec, grip = top.glove ?? spec.skin;
  const parts: Part[] = list.map((t) => ({
    d: t[0] === 'arm' || t[0] === 'shin' ? t[6] : t[5],
    draw: (b: PixelBuf) => {
      if (t[0] === 'arm' || t[0] === 'shin') {
        const [, x0, y0, x1, y1, r] = t, ramp = t[0] === 'arm' ? top.sleeve.ramp : bottom.short ? spec.skin : bottom.ramp;
        shade(b, shape.capsule(x0, y0, x1, y1, r), ramp, form.tube(x0, y0, x1, y1, r + 0.4), { gloss: 0, tidy: false });
        return;
      }
      if (t[0] === 'head') { drawBallHead(b, spec, t); return; }
      const [kind, x, y, rx, ry] = t;
      const ramp = kind === 'shell' ? top.main : kind === 'hand' ? grip : kind === 'boot' ? bottom.boot : bottom.ramp;
      shade(b, shape.ellipse(x, y, rx, ry), ramp, form.sphere(x - 0.3, y - 0.3, rx + 0.6, ry + 0.6), { gloss: kind === 'shell' ? 0.35 : kind === 'hand' ? 0.4 : 0, bounce: 0.5 });
      // 등에는 척추 골 한 줄
      if (kind === 'shell' && view !== 'side') for (let j = -2; j <= 2; j++) { const yy = Math.floor(y + j), xx = Math.floor(x); if (solid(b, xx, yy)) setPx(b, xx, yy, top.main[Math.abs(j) > 1 ? T.SHADE : T.DEEP]); }
    },
  }));
  return { body: compose(parts), hands: createBuf(RIG, RIG) };
}
function drawBallHead(b: PixelBuf, spec: BodySpec, t: Head): void {
  const [, x, y, rx, ry, , kx, ky, face] = t, hair = spec.head.hairRamp, skin = spec.skin;
  shade(b, shape.ellipse(x, y, rx, ry), hair, form.sphere(x - 0.4, y - 0.4, rx + 0.5, ry + 0.5), { gloss: 0.7, bounce: 0.5 });
  hairGrooves(b, hair, x, y, kx, ky, Math.max(rx, ry));
  if (!face) return;
  const [fx, fy, frx, fry, ex, ey, gap] = face;
  shade(b, shape.and(shape.ellipse(x, y, rx, ry), shape.ellipse(fx, fy, frx, fry)), skin, form.sphere(fx - 0.5, fy - 0.8, frx + 1.2, fry + 1.4), { gloss: 0, tidy: false });
  const ink = skin[0];
  for (const e of gap ? [-gap / 2, gap / 2] : [0]) { const X = Math.floor(ex + e), Y = Math.floor(ey); setPx(b, X, Y, ink); setPx(b, X + (e < 0 || !gap ? -1 : 1), Y, ink); }
}

/* ───────────────────────── 누운 몸 ───────────────────────── */

export interface LieOpts { /** 바닥에 닿고 튀어 오른 순간(팔다리가 들림) */ bounce?: boolean; dead?: boolean }
/**
 * 쓰러지는 방향: 앞(down)은 뒤로 넘어가 하늘을 보고 머리가 왼쪽 위, 뒤(up)는 앞으로 엎어져 등과 뒤통수가 보이고 머리가 왼쪽 아래,
 * 옆(오른쪽)은 뒤로 넘어가 머리가 왼쪽. 앞뒤도 비스듬히 눕혀 선 몸과 실루엣이 겹치지 않게 한다.
 */
const prone = (view: View): boolean => view === 'up';
function lieFrame(view: View): { u: V3; r: V3; ox: number; oy: number } {
  if (view === 'down') return { u: [0.8, 0.6, 0], r: [-0.6, 0.8, 0], ox: CX + 1, oy: GROUND - 6.5 };
  if (view === 'up') return { u: [0.8, -0.6, 0], r: [-0.6, -0.8, 0], ox: CX + 1, oy: GROUND - 7.5 };
  return { u: [1, 0, 0], r: [0, 1, 0], ox: CX + 1, oy: GROUND - 5 };
}
/** 몸 길이 축(정수리 −6.6 ~ 발끝 29)에서 가운데 */
const MID = 12;
const HEAD_R = 6.6;
function lieAt(view: View, s: number, t: number, z: number): V3 {
  const f = lieFrame(view);
  return add(mul(f.u, s - MID), mul(f.r, t), [0, 0, z]);
}
const handAt = (view: View, side: number, o: LieOpts): V3 => lieAt(view, o.bounce ? 5 : 2.5, side * (o.bounce ? 9.6 : 11.5), o.bounce ? 4.6 : 1.4);
/** 누운 몸의 오른손·왼손 화면 위치와 무기를 내려놓을 각도 */
export function lieHands(view: View, o: LieOpts = {}): { r: V2; l: V2; angle: number } {
  const f = lieFrame(view), st: Stage = { ox: f.ox, oy: f.oy };
  const r = toScreen(st, handAt(view, 1, o)), l = toScreen(st, handAt(view, -1, o));
  const dir = add(mul(f.r, 0.85), mul(f.u, 0.5));
  return { r, l, angle: Math.atan2(dir[1] * FY, dir[0]) };
}

/** 하늘을 보고 누운 몸. 몸통은 단축되고 팔다리는 바닥에 펼친다. */
export function drawLying(spec: BodySpec, view: View, o: LieOpts = {}): RigOut {
  const f = lieFrame(view), st: Stage = { ox: f.ox, oy: f.oy }, up = o.bounce ? 1 : 0;
  const P = (s: number, t: number, z: number): V3 => lieAt(view, s, t, z + up * 0.8);
  const { bottom } = spec, pants = bottom.ramp;
  const nearSide = (side: number): boolean => (view === 'side' ? side > 0 : true);
  const parts: Part[] = [];
  const torsoD = depth(P(12, 0, 3.4));
  // 다리와 신(발끝이 하늘로)
  for (const side of [-1, 1]) {
    const far = !nearSide(side), dim = (r: Ramp): Ramp => (far ? offsetRamp(r, -1) : r);
    // 한쪽 무릎은 바깥으로 꺾여 세워진다(좌우가 같은 차렷 자세로 읽히지 않게)
    const bent = side === 1 && !o.bounce;
    const hip = P(17.6, side * 2.7, 2.6), knee = bent ? P(21, side * 6.4, prone(view) ? 3 : 5.4) : P(22.2, side * (3.8 + up * 0.4), 2.6 + up * 1.6);
    const ankle = bent ? P(25.4, side * 4.4, 2.2) : P(26, side * (6 + up * 0.6), 2.2 + up * 2.2);
    parts.push({
      d: far ? torsoD - 2 : depth(knee) - 0.5,
      draw: (b) => {
        const l = createBuf(RIG, RIG);
        capsule(st, knee, ankle, 2.4, 2.2, dim(bottom.short ? spec.skin : pants)).draw(l);
        capsule(st, hip, knee, 2.7, 2.5, dim(pants)).draw(l);
        if (bottom.bootH > 2) capsule(st, bent ? P(24.4, side * 4.8, 2.3) : P(24.6, side * (4.5 + up * 0.6), 2.4 + up * 2.2), ankle, 2.3, 2.2, dim(bottom.boot)).draw(l);
        sphere(st, bent ? P(26.8, side * 4, 2.6) : P(27.2, side * (6.4 + up * 0.6), (prone(view) ? 1.8 : 3.4) + up * 2.2), 2.2, dim(bottom.boot), { gloss: 0.5, ry: 2.6 }).draw(l);
        stamp(b, l);
      },
    });
  }
  // 몸통: 상의 앞모습 도트를 바닥 면에 펴서 붙인다(단축)
  parts.push({ d: torsoD, draw: (b) => drawTorsoFlat(b, spec, st, view, up) });
  // 팔은 어깨에서 바닥으로 펼친다
  for (const side of [-1, 1]) {
    const far = !nearSide(side), a = arm(st, spec, P(7.6, side * 5.6, 3), handAt(view, side, o), far);
    a.d = far ? torsoD - 1 : torsoD + 0.5;
    parts.push(a);
  }
  // 머리와 얼굴
  parts.push({ d: torsoD + 1, draw: (b) => drawLyingHead(b, spec, st, view, f.u, P(0, 0, 4.4), !!o.dead) });
  const body = compose(parts);
  // 몸 길이에 맞춘 바닥 그림자
  const a = toScreen(st, lieAt(view, -5, 0, 0)), z = toScreen(st, lieAt(view, 29, 0, 0));
  const cx = (a[0] + z[0]) / 2, cy = (a[1] + z[1]) / 2 + 1.5, rx = Math.abs(a[0] - z[0]) / 2 + 4, ry = Math.abs(a[1] - z[1]) / 2 + 3.4;
  return { body, hands: createBuf(RIG, RIG), shadow: { cx, cy: Math.min(GROUND - 1, cy), rx, ry: Math.min(ry, 10) } };
}

function drawTorsoFlat(b: PixelBuf, spec: BodySpec, st: Stage, view: View, up: number): void {
  const t = spec.top, rows = (prone(view) ? t.up : t.down).trim().split('\n').map((r) => r.trim()), f = lieFrame(view);
  const s0 = 6.6, s1 = 18.2, zTop = 3.8 + up * 0.8, zLow = 1.2 + up * 0.8;
  const inkOf = (ch: string): number => {
    const d = '12345'.indexOf(ch), e = 'abcde'.indexOf(ch), g = 'pqrst'.indexOf(ch);
    return d >= 0 ? t.main[d + 1] : e >= 0 ? t.sub[e + 1] : g >= 0 ? t.trim[g + 1] : 0;
  };
  const sample = (x: number, y: number, z: number): string | null => {
    const X = x - st.ox, F = (y - st.oy + z * ZY) / FY;
    const s = X * f.u[0] + F * f.u[1] + MID, tt = X * f.r[0] + F * f.r[1];
    if (s < s0 || s >= s1) return null;
    const half = 5.8 - ((s - s0) / (s1 - s0)) * 0.8;
    if (Math.abs(tt) > half) return null;
    const row = rows[Math.min(rows.length - 1, Math.floor(((s - s0) / (s1 - s0)) * rows.length))];
    const col = Math.min(9, Math.max(0, Math.floor(((prone(view) ? half + tt : half - tt) / (2 * half)) * 10)));
    const ch = row[col] ?? '.';
    return ch === '.' ? row[Math.min(8, Math.max(1, col))] : ch;
  };
  const l = createBuf(RIG, RIG);
  // 옆면(두께): 낮은 판을 어두운 천으로
  for (let y = 0; y < RIG; y++) for (let x = 0; x < RIG; x++) if (sample(x + 0.5, y + 0.5, zLow) !== null) setPx(l, x, y, t.main[T.DEEP]);
  for (let y = 0; y < RIG; y++)
    for (let x = 0; x < RIG; x++) {
      const ch = sample(x + 0.5, y + 0.5, zTop);
      if (ch === null) continue;
      const c = inkOf(ch);
      if (c) setPx(l, x, y, c);
    }
  stamp(b, l);
}

/**
 * 누운 머리. 앞뒤로 쓰러지면 머리가 위에 오고 정수리가 몸 반대쪽(위)을 향하므로 선 머리를 돌리지 않고 쓴다:
 * 하늘을 본 몸은 고개를 옆으로 떨군 옆얼굴(감은 눈: 눌러 눕힌 X 눈·찡그린 눈은 1배에서 체크무늬로 뭉개진다), 엎어진 몸은 뒤통수. 옆으로 쓰러지면 앞모습 머리를 대각 뒤집기로 눕힌다.
 * 어느 쪽이든 몸 축 방향으로 조금 눌러 단축한다. 뒤집기만 쓰므로 왼쪽 위 빛이 남는다.
 */
function drawLyingHead(b: PixelBuf, spec: BodySpec, st: Stage, view: View, u: V3, hc: V3, dead: boolean): void {
  const along = Math.abs(u[0]) > 0.5;
  const src = drawHead(spec.head, prone(view) ? 'up' : along ? 'down' : 'side', 'blink', 0, 0).buf, W = src.w, H = src.h;
  // 두개골 가운데(16, 15.5)를 축으로 몸 축 방향을 눌러 단축
  const head = rotate(src, 0, { px: 16, py: 15.5, w: W, h: H, ox: 16, oy: 15.5, sy: along ? 0.84 : 0.76 });
  const [x, y] = toScreen(st, hc), l = createBuf(RIG, RIG);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const v = getPx(head, i, j);
      if (!v) continue;
      const [X, Y] = !along ? [i - 16, j - 15.5] : [u[0] > 0 ? j - 15.5 : 15.5 - j, i - 16];
      setPx(l, Math.round(x + X), Math.round(y + Y), v);
    }
  stamp(b, l);
}
