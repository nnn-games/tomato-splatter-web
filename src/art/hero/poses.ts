// 자세표: 동작·방향·프레임마다의 몸 자세와 무기 손 위치. 렌더러의 앵커도 같은 표에서 나온다.
import type { ActorAnim, SwingDef } from '@/core/contracts';
import { CX, GROUND, handPos, shoulders, type RigPose, type V2 } from './rig';
import { lieHands } from './puppet';
import type { Face } from './heads';

export type Dir = 'down' | 'up' | 'side';
export type Pose = SwingDef['pose'];
export const POSES: readonly Pose[] = ['slashR', 'slashL', 'thrust', 'overhead', 'spin', 'smash'];

/** 동작별 프레임 수·빠르기·반복 */
export const ANIMS: Readonly<Record<ActorAnim, { n: number; fps: number; loop: boolean }>> = {
  idle: { n: 4, fps: 5, loop: true }, run: { n: 6, fps: 12, loop: true }, attack: { n: 5, fps: 14, loop: false }, heavy: { n: 6, fps: 12, loop: false }, whirl: { n: 8, fps: 20, loop: true },
  evade: { n: 6, fps: 16, loop: false }, cast: { n: 5, fps: 10, loop: false }, hurt: { n: 2, fps: 10, loop: false }, down: { n: 4, fps: 8, loop: false }, dead: { n: 1, fps: 1, loop: false },
};

export interface PoseOpts { /** 공격 모양. 기본 slashR */ pose?: Pose; /** 1 한손 · 2 양손. 기본 1 */ hands?: 1 | 2; /** 왼손에 방패 */ shield?: boolean }

export const DEG = Math.PI / 180;
const D = DEG;
const FACE_ANGLE: Record<Dir, number> = { down: 90, up: 270, side: 0 };
/** 오른팔이 화면에서 놓이는 쪽 */
const armSide = (p: RigPose): number => (p.view === 'side' ? 0 : p.view === 'down' ? -1 : 1);

export function basePose(dir: Dir): RigPose {
  return { view: dir, hip: [0, 0], lean: 0, neck: 0, head: [0, 0], face: 'calm', footR: [0, 0], footL: [0, 0], handR: [0, 7], handL: [0, 7], sway: 0, lift: 0, angle: -100 * D, behind: false };
}
/** 화면 좌표의 손 목표를 어깨 기준으로 바꾸고 팔 길이를 넘지 않게 당긴다. */
function reach(p: RigPose, which: 'r' | 'l', x: number, y: number, max = 8.6): V2 {
  const s = shoulders(p)[which], dx = x - s[0], dy = y - s[1], d = Math.hypot(dx, dy), k = d > max ? max / d : 1;
  return [dx * k, dy * k];
}
/** 뒷손을 자루 아래쪽(날 반대)으로 보낸다. gap이 음수면 날 쪽. */
function grip2(p: RigPose, gap = 4): void {
  const h = handPos(p).r;
  p.handL = reach(p, 'l', h[0] - Math.cos(p.angle) * gap, h[1] - Math.sin(p.angle) * gap, 9.5);
  p.two = true;
}
/** 칼끝이 화면 뒤쪽(위)을 향하면 몸 뒤에 그린다. */
function layerBy(p: RigPose): void {
  const s = Math.sin(p.angle);
  p.behind = p.view === 'down' ? s < -0.75 : p.view === 'up' ? s < 0.35 : s < -0.2 && Math.cos(p.angle) < -0.15;
}
const at = <X>(list: readonly X[], i: number): X => list[Math.min(list.length - 1, Math.max(0, i))];
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/* ───────────────────────── 휘두르기 ───────────────────────── */

/** 조준 방향 기준 무기 각도(도)의 시작과 끝. 양수는 화면 시계 방향. 렌더러의 베기 자국과 맞출 때 쓴다. */
export const SWING_ARC: Readonly<Record<Pose, { from: number; to: number }>> = {
  slashR: { from: -125, to: 100 }, slashL: { from: 125, to: -100 }, thrust: { from: -8, to: 0 }, overhead: { from: -150, to: 35 }, spin: { from: -120, to: 240 }, smash: { from: -165, to: 25 },
};
/** rel 무기 각 · reach 손 거리 · wrist 손목 · crouch 웅크림(음수면 발끝으로 솟음) · push 체중(음수 예비동작, 양수 타격) · smear 잔상 */
interface SwingKey { rel: number; reach: number; wrist: number; crouch: number; push: number; face: Face; lift: number; smear: boolean }
const K = (rel: number, r: number, wrist: number, crouch: number, push: number, face: Face = 'calm', lift = 0, smear = false): SwingKey => ({ rel, reach: r, wrist, crouch, push, face, lift, smear });
/** 잔상 프레임: 앞 프레임에서 여기까지 휘두른 자취를 남긴다 */
const S = (rel: number, r: number, wrist: number, crouch: number, push: number, face: Face = 'shout'): SwingKey => K(rel, r, wrist, crouch, push, face, -1, true);
const ATTACK: Record<Pose, readonly SwingKey[]> = {
  slashR: [K(-95, 7.5, -25, 0, -1), K(-128, 8.5, -40, 0, -2.5, 'grit'), S(20, 10.5, 0, 1, 2), K(92, 9.5, 22, 2, 3, 'grit'), K(72, 7.5, 10, 1, 1)],
  slashL: [K(95, 7.5, 25, 0, -1), K(126, 8.5, 40, 0, -2.5, 'grit'), S(-20, 10.5, 0, 1, 2), K(-92, 9.5, -22, 2, 3, 'grit'), K(-112, 7.5, -10, 1, 1)],
  thrust: [K(40, 5, -40, 0, -1), K(62, 2.5, -62, 1, -2.5, 'grit'), S(4, 11.5, 0, 1, 3), K(0, 11, 0, 2, 3.5, 'grit'), K(15, 7.5, -10, 1, 1)],
  overhead: [K(-110, 8, -20, 0, -1), K(-140, 8.5, -35, -1, -2.5, 'grit'), S(-15, 10.5, 10, 1, 2), K(44, 9.5, 10, 3, 3, 'grit'), K(52, 8, 5, 1, 1)],
  spin: [],
  smash: [K(-125, 8, -20, 0, -1), K(-150, 9, -35, -1, -2.5, 'grit'), S(-20, 10.5, 5, 1, 2), K(38, 9.5, 10, 3.5, 3, 'shout'), K(48, 8, 10, 2, 1, 'grit')],
};
/** 강공격 6장: 준비 · 예비 · 가장 깊이 젖힘(발끝으로 솟음) · 잔상 · 내려찍기(앞발·숙임) · 거두기 */
const HEAVY: Record<Pose, readonly SwingKey[]> = {
  slashR: [K(-90, 7.5, -20, 1, -1), K(-118, 8.5, -30, 1, -2, 'grit'), K(-142, 7.5, -33, -1, -3, 'grit', -1), S(-10, 11, 0, 1, 3), K(100, 10, 25, 3, 4, 'shout'), K(118, 7.5, 32, 1, 1.5, 'grit')],
  slashL: [K(90, 7.5, 20, 1, -1), K(118, 8.5, 30, 1, -2, 'grit'), K(142, 7.5, 33, -1, -3, 'grit', -1), S(10, 11, 0, 1, 3), K(-100, 10, -25, 3, 4, 'shout'), K(-118, 7.5, -32, 1, 1.5, 'grit')],
  thrust: [K(40, 5, -40, 1, -1), K(66, 3, -66, 2, -2, 'grit'), K(80, 1.5, -80, -1, -3.5, 'grit', -1), S(2, 12, 0, 2, 4), K(0, 12, 0, 3, 4.5, 'shout'), K(12, 8, -6, 1, 1.5, 'grit')],
  overhead: [K(-85, 7.5, -15, 1, -1), K(-115, 9, -25, -1, -2, 'grit'), K(-140, 8, -32, -2, -3, 'grit', -1), S(-30, 11, 8, 0, 3), K(45, 9.5, 12, 4, 4, 'shout'), K(62, 7.5, 18, 1, 1.5, 'grit')],
  spin: [],
  smash: [K(-75, 7.5, -15, 1, -1), K(-105, 9, -20, -1, -2, 'grit'), K(-140, 8.5, -30, -2, -3, 'grit', -1), S(-35, 11, 8, -1, 3), K(36, 10, 12, 4.5, 4, 'shout'), K(60, 7.5, 20, 1.5, 1.5, 'grit')],
};

/** 뒤를 볼 때는 예비동작이 몸 앞(화면 아래)으로 넘어오지 않게 젖힌 각을 줄인다. 호는 같은 방향으로 이어진다. */
const relFor = (dir: Dir, rel: number): number => (dir !== 'up' ? rel : rel < -90 ? -90 - (-rel - 90) * 0.3 : rel > 90 ? 90 + (rel - 90) * 0.3 : rel);

function swing(dir: Dir, k: SwingKey, o: PoseOpts, prev?: SwingKey): RigPose {
  const p = basePose(dir), a = (FACE_ANGLE[dir] + relFor(dir, k.rel)) * D, two = o.hands === 2, s = armSide(p), low = Math.max(0, k.crouch);
  const wind = k.push < 0, hit = k.push > 0, pw = Math.abs(k.push);
  p.face = k.face;
  p.lift = k.lift;
  if (dir === 'side') {
    // 예비동작은 윗몸을 뒤로 젖히고 뒷발을 뺀다. 타격은 앞발을 내딛고 숙인다.
    p.sway = -k.push;
    p.lean = clamp(k.push * 1.3, -3, 4);
    p.hip = [k.push * 0.6, k.crouch < 0 ? -1 : low * 0.8];
    p.neck = low * 0.5 + (hit ? 0.6 : 0);
    p.head = [hit ? 1 : wind ? -1 : 0, hit ? 1 : 0];
    p.footR = wind ? [-4 - pw * 0.4, 0] : hit ? [-4 - pw * 0.3, 0] : [-3, 0];
    p.footL = wind ? [2, 0] : hit ? [3 + pw, 0] : [3, 0];
    p.toeR = hit ? 0.7 : 0.3;
  } else {
    // 앞뒤 모습: 예비동작은 무기 반대쪽으로 기울고 뒷발을 뺀다. 타격은 왼발을 화면 앞으로 내딛는다.
    const fwd = dir === 'down' ? 1 : -1, side = Math.cos(a);
    p.sway = -Math.sign(k.rel || 1) * Math.min(2, pw);
    p.lean = clamp(Math.round(wind ? -side * (1.4 + pw * 0.6) : side * (0.8 + pw * 0.5)), -3, 3);
    p.hip = [Math.round(p.lean * 0.4), k.crouch < 0 ? -1 : low * 0.9];
    p.neck = low * 0.4 + (hit ? 0.5 : 0);
    p.footR = wind ? [s * 1.8, -fwd * Math.min(1.5, pw * 0.6)] : [s * 1.6, 0];
    p.footL = hit ? [-s * 2.2, fwd * Math.min(2, pw * 0.7)] : [-s * 1.6, 0];
    // 윗몸은 무기가 있는 쪽으로 비튼다(예비동작은 깊게 감고, 타격은 따라 돈다). 어깨가 함께 돌아 손이 무기 쪽으로 더 나간다
    p.twist = clamp(side * (wind ? 0.95 + pw * 0.12 : hit ? 0.8 + pw * 0.1 : 0.5), -1, 1);
    const ws = Math.abs(side) < 0.3 ? 0 : Math.sign(side), near = (sg: number): 'R' | 'L' => (sg === s ? 'R' : 'L');
    if (ws !== 0) {
      const put = (sg: number, v: V2): void => { if (near(sg) === 'R') p.footR = v; else p.footL = v; };
      if (wind) {
        // 무기 쪽 발에 체중을 싣고 반대 발은 뒤꿈치를 든다
        put(ws, [ws * (2.6 + pw * 0.3), 0]); put(-ws, [-ws * 1.2, -1]);
      } else if (hit) {
        // 무기 쪽 발을 바깥 앞으로 크게 내딛고 반대 발은 뒤로 버틴다
        put(ws, [ws * (3 + pw * 0.3), fwd * Math.min(2.5, 1 + pw * 0.4)]); put(-ws, [-ws * 2.2, -fwd * 1]);
      }
      p.hip = [p.hip[0] + Math.round(ws * (hit ? 1 : 0.6)), p.hip[1]];
    }
    p.head = [Math.round(p.lean * 0.3 + p.twist * 0.8), dir === 'down' ? (hit ? 1 : wind ? -1 : 0) : 0];
  }
  // 손은 몸 가운데를 축으로 돈다(세로는 눌린 원). 옆모습에서 치켜든 손은 얼굴을 가리지 않게 머리 뒤로
  const cx = CX + p.hip[0] + p.lean * 0.6 + (dir === 'side' ? 1 : s * 1.2), cy = 27.5 + p.hip[1] + p.neck + (two ? 2 : 0);
  const ha = dir === 'side' && k.rel < -60 ? a - 38 * D : a;
  p.handR = reach(p, 'r', cx + Math.cos(ha) * k.reach, cy + Math.sin(ha) * k.reach * (hit && dir !== 'side' ? 0.95 : 0.8), two ? 8.6 : 9.6);
  // 뒷모습의 예비동작은 손목도 덜 꺾는다(날이 다리 앞을 가로지르지 않게)
  p.angle = a + k.wrist * (dir === 'up' && k.push < 0 ? 0.3 : 1) * D;
  if (k.smear && prev) {
    // 휘두른 양은 손 경로(rel)로 잰다. 손목까지 더하면 반 바퀴를 넘어 반대쪽으로 감긴다
    const d = clamp((relFor(dir, k.rel) - relFor(dir, prev.rel)) * D, -Math.PI * 0.9, Math.PI * 0.9);
    if (o.pose === 'thrust') p.streak = true; else p.smear = d * 0.85;
  } else if (prev?.smear && hit && o.pose !== 'thrust') {
    // 맞은 다음 장: 지나온 자취가 가늘고 끊긴 꼬리로 남는다
    p.smear = clamp((relFor(dir, k.rel) - relFor(dir, prev.rel)) * D, -Math.PI * 0.9, Math.PI * 0.9) * 0.7;
    p.smearW = 0.4;
  }
  layerBy(p);
  const hr = handPos(p).r;
  if (dir === 'down') p.overR = hr[1] > 28 && Math.abs(hr[0] - CX) < 6;
  if (dir === 'up') p.backR = Math.sin(a) < -0.2;
  if (dir === 'side') p.overR = true;
  if (two) {
    grip2(p, 4);
    if (dir === 'up') p.backL = p.backR;
    if (dir === 'down') p.overL = p.overR;
  } else if (dir === 'side') { p.handL = o.shield ? (hit ? [3.8, 4.6] : [5.4, 4.2]) : [k.push > 0 ? -4 : 4, 5]; p.backL = true; }
  else p.handL = o.shield ? [-s, 6] : [-s * 2.5, 5.5 - Math.max(0, k.push)];
  return p;
}
const swingAt = (dir: Dir, list: readonly SwingKey[], i: number, o: PoseOpts): RigPose => swing(dir, at(list, i), o, i > 0 ? at(list, i - 1) : undefined);

/**
 * 몸만 다른 방향으로 돌린 자세: 손과 무기는 화면의 같은 자리에 둔 채 몸통·머리 방향을 바꾼다.
 * view가 up이면 등을 보이고 머리는 옆으로 돌려 어깨 너머로 조준 쪽을 본다.
 */
function turnBody(p: RigPose, view: Dir, headFlip: boolean): RigPose {
  const h = handPos(p), q: RigPose = { ...p, view, twist: 0, headView: view === 'up' ? 'side' : undefined, headFlip: view === 'up' ? headFlip : undefined };
  q.handR = reach(q, 'r', h.r[0], h.r[1], 9.6);
  q.handL = reach(q, 'l', h.l[0], h.l[1], 9.5);
  layerBy(q);
  if (view === 'up') { q.overR = q.overL = false; q.backR = q.behind; q.backL = q.two ? q.behind : true; }
  else { q.overR = true; q.backR = false; q.overL = !!q.two; q.backL = !q.two; }
  return q;
}
/**
 * 강공격의 몸 회전(찌르기·한 바퀴 베기 제외, 앞·옆 모습): 2·3장(예비동작)은 몸통을 끝까지 감아 등을 보이고,
 * 4장(잔상)은 풀리며 옆을 지난다(앞모습만). 무기와 손은 원래 자리라 앵커·휘두름 자국은 그대로다.
 */
function heavyTurn(dir: Dir, p: RigPose, i: number, o: PoseOpts): RigPose {
  if (dir === 'up' || o.pose === 'thrust' || o.pose === 'spin') return p;
  if (i === 1 || i === 2) return turnBody(p, 'up', dir === 'down' ? handPos(p).r[0] < CX : false);
  if (i === 3 && dir === 'down') return turnBody(p, 'side', false);
  return p;
}

/* ───────────────────────── 동작 ───────────────────────── */

function idle(dir: Dir, i: number, o: PoseOpts): RigPose {
  const p = basePose(dir), breath = at([0, 0, 1, 1], i), late = at([1, 0, 0, 1], i), s = armSide(p);
  p.neck = breath; p.lift = breath ? -0.6 : 0; p.sway = at([0, 0.6, 0, -0.6], i);
  if (dir === 'side') { p.handR = [6.8, 5.2 + late * 0.6 - breath]; p.handL = [2.4, 5.6 + late * 0.6 - breath]; p.backL = true; p.footR = [-1.2, 0]; p.footL = [1.2, 0]; p.angle = -46 * D; }
  else { p.handR = [s * 1.2, 6.6 + late * 0.6 - breath]; p.handL = [-s * 1.2, 6.6 + late * 0.6 - breath]; p.angle = (dir === 'down' ? -112 : -68) * D; }
  if (o.hands === 2) {
    if (dir === 'side') { p.handR = [6.2, 5.4 - breath + late * 0.5]; p.angle = -48 * D; p.overR = true; p.backL = false; }
    else { p.handR = [-s * 2.2, 6.4 - breath + late * 0.5]; p.angle = (dir === 'down' ? -136 : -44) * D; p.overR = p.overL = dir === 'down'; p.backR = p.backL = dir === 'up'; }
    grip2(p, 4);
  } else if (o.shield && dir === 'side') { p.handL = [6.6, 5 - breath]; p.overL = true; p.backL = false; }
  layerBy(p);
  if (o.hands === 2) p.behind = dir === 'up';
  return p;
}

/** 달리기 6장: 0 오른발 착지 · 1 눌림 · 2 공중 · 3 왼발 착지 · 4 눌림 · 5 공중 */
const RUN_BOB = [0, 1, -2, 0, 1, -2];
const RUN_AIR = [0, 0, -1, 0, 0, -1];
/** 오른발의 [앞뒤, 들림]. 왼발은 반 바퀴 늦다 */
const STRIDE: readonly V2[] = [[5, 0], [1, 0], [-5, -1], [-5, -2.5], [-1.5, -4.5], [3.5, -3]];
function run(dir: Dir, i: number, o: PoseOpts): RigPose {
  const p = basePose(dir), a = armSide(p), R = STRIDE[i], L = STRIDE[(i + 3) % 6], bob = RUN_BOB[i], air = RUN_AIR[i];
  p.hip = [0, bob]; p.lift = bob > 0 ? 0 : bob < 0 ? -1.4 : -0.6;
  p.neck = bob > 0 ? 1 : 0;
  if (dir === 'side') {
    p.lean = 3; p.head = [0.8, 0]; p.hip = [0.6, bob];
    p.footR = [R[0], R[1] + air]; p.footL = [L[0], L[1] + air];
    const toe = (f: V2): number => (f[1] < -1 && f[0] < 0 ? 0.9 : f[0] > 3 ? -0.35 : f[1] < -2 ? 0.5 : 0);
    p.toeR = toe(R); p.toeL = toe(L);
    // 팔은 다리와 반대로 흔든다
    p.handR = [-R[0] * 0.85 + 0.5, 5.2 - Math.abs(R[0]) * 0.2]; p.handL = [-L[0] * 0.85 + 1.5, 5 - Math.abs(L[0]) * 0.2]; p.backL = true;
    p.sway = -2.5 - (bob < 0 ? 0.6 : 0); p.angle = (196 - R[0] * 2.6) * D;
    if (o.shield) { p.handL = [6.4 + L[0] * 0.15, 4.8]; p.overL = true; p.backL = false; }
  } else {
    const fwd = dir === 'down' ? 1 : -1, near = (f: V2): number => (f[0] > 2 ? fwd : 0);
    p.footR = [a * 0.4, R[1] + air + near(R)]; p.footL = [-a * 0.4, L[1] + air + near(L)];
    p.lean = R[0] > 0 ? 0.6 : -0.6; p.head = [0, dir === 'down' ? 1 : 0];
    // 다리와 반대 위상: 앞으로 나간 손은 화면에서 진행 쪽으로 2~3px
    p.handR = [a * (1.8 + (L[0] > 0 ? 0.6 : 0)), 5.6 + fwd * L[0] * 0.5]; p.handL = [-a * (1.8 + (R[0] > 0 ? 0.6 : 0)), 5.6 + fwd * R[0] * 0.5];
    p.sway = (R[0] > 0 ? 1 : -1) * 1.2; p.angle = (dir === 'down' ? -128 : -52) * D + R[0] * 1.2 * D;
  }
  if (o.hands === 2) {
    if (dir === 'side') { p.handR = [1.5, 5 - R[0] * 0.1]; p.angle = (205 + R[0]) * D; p.overR = true; p.backL = false; }
    else { p.handR = [-a * 1.8, 6.2 + bob * 0.5]; p.angle = (dir === 'down' ? -142 : -38) * D; p.overR = p.overL = dir === 'down'; p.backR = p.backL = dir === 'up'; }
    grip2(p, dir === 'side' ? -4 : 4);
  }
  layerBy(p);
  if (o.hands === 2 && dir !== 'side') p.behind = dir === 'up';
  return p;
}

/** 8방향 → 몸 방향·머리 방향·반전. 정면 · 3/4 · 옆 · 3/4 뒤 · 뒤를 고르게 지난다. */
const OCTANT: readonly { view: Dir; head?: Dir; hf?: boolean; flip: boolean }[] = [
  { view: 'side', flip: false }, { view: 'down', head: 'side', flip: false }, { view: 'down', flip: false }, { view: 'down', head: 'side', hf: true, flip: false },
  { view: 'side', flip: true }, { view: 'up', head: 'side', hf: true, flip: false }, { view: 'up', flip: false }, { view: 'up', head: 'side', flip: false },
];
/** 한 바퀴 베기의 네 방향 몸(0° 오른쪽 · 90° 정면 · 180° 왼쪽 · 270° 등) */
const SPIN_BODY: readonly (typeof OCTANT)[number][] = [OCTANT[0], OCTANT[2], OCTANT[4], OCTANT[6]];
/** 휠윈드: 프레임마다 45°씩 시계 방향으로 돈다. flip이면 왼쪽을 본다. */
function whirl(dir: Dir, i: number, o: PoseOpts): { p: RigPose; flip: boolean } {
  const deg = (FACE_ANGLE[dir] + i * 45) % 360;
  return spinBody(OCTANT[Math.round(deg / 45) % 8], deg * D, i, o);
}
/** 도는 몸 한 장: t가 몸·머리 방향, a가 무기의 화면 각도 */
function spinBody(t: (typeof OCTANT)[number], a: number, i: number, o: PoseOpts): { p: RigPose; flip: boolean } {
  const view = t.view, flip = t.flip;
  const p = basePose(view), local = flip ? Math.PI - a : a, s = armSide(p), turn = t.head ? (t.hf ? -1 : 1) : 0;
  if (t.head) { p.headView = t.head; p.headFlip = t.hf; }
  p.hip = [turn, 1.4]; p.neck = 0.6; p.face = i % 2 ? 'grit' : 'shout'; p.lift = -1;
  p.sway = view === 'side' ? -2.4 : turn ? -turn * 2.2 : view === 'down' ? 2.2 : -2.2;
  p.lean = view === 'side' ? 1 : Math.round(Math.cos(a) * 1.6) + turn;
  if (view === 'side') { p.footR = [-4.5, 0]; p.footL = [4.5, -1]; p.toeR = 0.4; } else { p.footR = [s * 2.6 + turn, 0]; p.footL = [-s * 2.6 + turn, i % 2 ? -1 : 0]; }
  const cx = CX + p.lean, cy = o.hands === 2 ? 31 : 28.5;
  p.handR = reach(p, 'r', cx + Math.cos(local) * 10, cy + Math.sin(local) * 7, 9.4);
  p.angle = local; p.overR = view !== 'up'; p.backR = view === 'up';
  if (o.hands === 2) { grip2(p, 4); p.overL = p.overR; p.backL = p.backR; }
  else if (view === 'side') { p.handL = reach(p, 'l', cx - 8, cy + 1, 8); p.backL = true; }
  else p.handL = [-s * 5, 3.5];
  p.behind = Math.sin(local) < -0.15;
  return { p, flip };
}

/** 구르기: 0 뛰어들기(다리 뻗음) · 1~4 웅크린 공 · 5 일어서기(다리 뻗음) */
function evade(dir: Dir, i: number): RigPose {
  const p = basePose(dir), s = armSide(p);
  if (i >= 1 && i <= 4) { p.tuck = i - 1; p.hide = true; p.face = 'blink'; return p; }
  const start = i === 0;
  p.face = start ? 'grit' : 'calm';
  if (dir === 'side') {
    if (start) { p.lean = 5; p.hip = [2, 4]; p.neck = 2; p.head = [2, 2]; p.footR = [-8, -2]; p.toeR = 1; p.footL = [3, 0]; p.handR = [7, 5]; p.handL = [8, 4]; p.sway = -3; p.lift = -1; }
    else { p.lean = 2; p.hip = [0, 3]; p.neck = 1; p.head = [1, 1]; p.footR = [-4, 0]; p.toeR = 0.6; p.footL = [6, 0]; p.toeL = -0.3; p.handR = [3, 5]; p.handL = [5, 4]; p.sway = -1.5; }
    p.backL = true; p.angle = 190 * D;
  } else {
    const fwd = dir === 'down' ? 1 : -1;
    if (start) {
      p.hip = [0, 4]; p.neck = 2; p.lift = -1; p.head = [0, dir === 'down' ? 3 : -1];
      if (dir === 'down') p.headView = 'up';
      p.footR = [s * 2.2, 0]; p.footL = [-s * 2, -3]; p.handR = [s * 1.2, dir === 'down' ? 9 : -3]; p.handL = [-s * 1.2, dir === 'down' ? 9 : -3];
      if (dir === 'up') p.backR = p.backL = true;
    } else { p.hip = [0, 3]; p.neck = 1; p.head = [0, dir === 'down' ? 1 : 0]; p.footR = [s * 2.6, 0]; p.footL = [-s * 2.4, fwd * 1.5]; p.handR = [s * 3.4, 4]; p.handL = [-s * 3.4, 4.5]; }
    p.angle = (dir === 'down' ? -130 : -50) * D;
  }
  layerBy(p);
  return p;
}

function cast(dir: Dir, i: number, o: PoseOpts): RigPose {
  const p = basePose(dir), s = armSide(p), up = at([0.2, -0.2, 1, 1, 0.5], i);
  p.hip = [0, at([1, 1.6, 0, 0, 0], i)]; p.neck = at([1, 1, 0, 0, 0], i); p.face = at<Face>(['calm', 'blink', 'shout', 'shout', 'calm'], i); p.lift = at([0, 0, -1, -1, 0], i); p.sway = at([0, 0, 1, -1, 0], i);
  if (dir === 'side') {
    p.lean = at([-1, -2, 2, 2, 1], i); p.handL = [3 + up * 4.5, 4 - up * 5]; p.overL = true; p.handR = [1 + up, 6 - up]; p.angle = (-60 + up * 10) * D; p.footR = [-3, 0]; p.footL = [3, 0];
  } else {
    p.handR = [s * (1 + up * 2), 6.4 - up * 11]; p.handL = [-s * (1 + up * 2), 6.4 - up * 11]; p.footR = [s, 0]; p.footL = [-s, 0];
    p.angle = (dir === 'down' ? -105 : -75) * D; p.backR = p.backL = dir === 'up' && up > 0.8; p.head = [0, up > 0.8 ? -1 : 1];
    if (o.hands === 2) { p.handR = [-s * 4, 4 - up * 8]; p.angle = -90 * D; grip2(p, 4); p.overR = p.overL = dir === 'down'; p.backR = p.backL = dir === 'up'; }
  }
  layerBy(p);
  return p;
}

/** 피격 2장: 0 맞은 반대로 윗몸을 3~4px 젖히고 팔을 벌리며 앞발끝이 들림 · 1 절반쯤 돌아옴 */
function hurt(dir: Dir, i: number): RigPose {
  const p = basePose(dir), s = armSide(p), k = i === 0 ? 1 : 0.5;
  p.face = 'hurt'; p.lift = -1; p.neck = 1; p.hip = [0, 1 * k];
  if (dir === 'side') {
    // 골반은 버티고 윗몸만 뒤(왼쪽)로 젖힌다. 앞팔은 앞위로, 뒷팔은 뒤로 펼쳐진다
    p.lean = -4 * k; p.head = [-2 * k, k > 0.6 ? -1 : 0]; p.hip = [-1.5 * k, 1];
    p.footR = [-3, 0]; p.footL = [3 + k, k > 0.6 ? -1 : 0]; p.toeL = -0.7 * k; p.toeR = 0.2;
    p.handR = [3 + 5 * k, 2 - 4 * k]; p.handL = [-2 - 5 * k, 2 - 2 * k]; p.backL = true; p.sway = 3 * k; p.angle = (-20 - 30 * k) * D;
  } else {
    // 앞뒤 모습: 맞은 쪽(바라보던 쪽)의 반대로 젖힌다. 앞모습은 머리가 화면 위로, 뒷모습은 아래로 밀린다
    const back = dir === 'down' ? -1 : 1;
    p.head = [0, back * (k > 0.6 ? 3 : 1.5)]; p.neck = dir === 'down' ? 0 : 2 * k; p.lift = -1;
    p.hip = [0, k > 0.6 ? 1.5 : 1];
    p.handR = [s * (3 + 3.5 * k), 4 - 6 * k]; p.handL = [-s * (3 + 3.5 * k), 4.5 - 6 * k];
    p.footR = [s * 1.8, 0]; p.footL = [-s * (1.6 + k), k > 0.6 ? -2 : -1];
    p.lean = Math.round(s * k); p.sway = -back * 2 * k; p.angle = (dir === 'down' ? -150 - 20 * k : -30 + 20 * k) * D;
  }
  layerBy(p);
  return p;
}

/** 쓰러짐: 0 뒤로 휘청 · 1 무릎이 꺾임 · 2 바닥에 닿아 튐 · 3 누움. 바라보던 방향의 반대로 넘어간다. */
function down(dir: Dir, i: number, dead = false): RigPose {
  if (i >= 2 || dead) {
    const p = basePose(dir);
    p.lie = { bounce: i === 2 && !dead, dead }; p.face = 'out'; p.angle = 0; p.behind = true;
    return p;
  }
  const p = basePose(dir), s = armSide(p);
  p.face = 'hurt'; p.hip = [0, i === 0 ? 1.6 : 4.5]; p.neck = i === 0 ? 1 : 2; p.lift = -1;
  if (dir === 'side') { p.lean = i === 0 ? -2 : -3; p.head = [i === 0 ? -1 : -2, i === 0 ? 0 : 1]; p.handR = [i === 0 ? -1 : -3, i === 0 ? 3 : 5]; p.handL = [1, 3]; p.backL = true; p.footR = [-3, 0]; p.footL = [3.5, i === 0 ? -1 : 0]; p.angle = 60 * D; p.sway = 2; }
  else {
    const back = dir === 'down' ? -1 : 1;
    p.head = [0, i === 0 ? back : back * 2 + 1]; p.handR = [s * (i === 0 ? 4 : 3), i === 0 ? 2 : 5]; p.handL = [-s * (i === 0 ? 4 : 3), i === 0 ? 2.5 : 5]; p.footR = [s * 2, 0]; p.footL = [-s * 2, i === 0 ? back : 0];
    p.angle = (dir === 'down' ? 150 : 30) * D;
  }
  layerBy(p);
  return p;
}

/** 한 바퀴 베기: 휠윈드 자세를 프레임 수에 맞춰 고르되 처음과 끝은 준비·마무리 자세다. */
function spinPose(dir: Dir, i: number, n: number, o: PoseOpts): { p: RigPose; flip: boolean } {
  if (i === 0) return { p: swing(dir, K(-120, 8.5, -10, 1, -2, 'grit'), o), flip: false };
  if (i === n - 1) return { p: swing(dir, K(60, 8, 10, 1, 1, 'grit'), o), flip: false };
  // 몸은 조준 쪽에서 시작해 시계 방향으로 90°씩 돈다: 정면 → 옆 → 등 → 반대 옆(조준이 옆이면 옆 → 정면 → 반대 옆 → 등).
  // 무기는 몸보다 45° 늦게 따라와(원심력에 끌림) 늘 몸 바깥 대각선에 있다. 등을 보일 때는 뒤통수까지 돌아간다
  const j = i - 1, body = (FACE_ANGLE[dir] + j * 90) % 360, card = SPIN_BODY[Math.round(body / 90) % 4];
  const r = spinBody(card, (body - 45) * D, j, o), p = r.p, s = armSide(p), wide = j % 2 === 0;
  p.headView = undefined; p.headFlip = undefined;
  // 원심력: 정면·등(1·3번)은 다리를 벌려 낮게 버티고, 옆(2·4번)은 다리를 모으고 회전 반대쪽 뒷발끝을 든다(축발)
  if (p.view === 'side') { p.footR = wide ? [-5.5, 0] : [-1.5, -1]; p.footL = wide ? [5, 0] : [1.5, 0]; p.toeR = wide ? 0.4 : 0.8; p.toeL = wide ? -0.2 : 0; p.lean = wide ? 1 : 2; }
  else { p.footR = [s * (wide ? 4.6 : 1.4), 0]; p.footL = [-s * (wide ? 4.6 : 1.4), wide ? 0 : -1]; }
  p.hip = [p.view === 'side' ? 0 : p.hip[0], wide ? 2.4 : 0.6];
  p.smear = Math.PI * 0.5; p.smearW = 0.75;
  return r;
}

/** 한 프레임의 자세. flip이면 그린 뒤 좌우를 뒤집는다. */
export function poseOf(anim: ActorAnim, dir: Dir, frame: number, o: PoseOpts = {}): { p: RigPose; flip: boolean } {
  const n = ANIMS[anim].n, i = ((frame % n) + n) % n;
  switch (anim) {
    case 'idle': return { p: idle(dir, i, o), flip: false };
    case 'run': return { p: run(dir, i, o), flip: false };
    case 'attack': return o.pose === 'spin' ? spinPose(dir, i, n, o) : { p: swingAt(dir, ATTACK[o.pose ?? 'slashR'], i, o), flip: false };
    case 'heavy': return o.pose === 'spin' ? spinPose(dir, i, n, o) : { p: heavyTurn(dir, swingAt(dir, HEAVY[o.pose ?? 'overhead'], i, o), i, o), flip: false };
    case 'whirl': return whirl(dir, i, o);
    case 'evade': return { p: evade(dir, i), flip: false };
    case 'cast': return { p: cast(dir, i, o), flip: false };
    case 'hurt': return { p: hurt(dir, i), flip: false };
    case 'down': return { p: down(dir, i), flip: false };
    case 'dead': return { p: down(dir, 3, true), flip: false };
  }
}

export interface HeroAnchor {
  /** 발 기준점에서 무기를 쥔 손까지(px) */ x: number; y: number; /** 날이 향하는 화면 각도(라디안, 0 오른쪽, 시계 방향) */ angle: number; /** 몸보다 먼저 그린다 */ behind: boolean; /** 무기를 감춘다(구르기) */ hide: boolean;
  /** 반대 손(방패) */ off: { x: number; y: number; behind: boolean };
}
/** 누운 몸의 회전축(x, y)과 놓일 자리(x, y). 돌린 자세(roll)를 쓰는 다른 리그용 */
export const LIE: readonly [number, number, number, number] = [CX, 28.5, CX, 35.5];

/**
 * 무기·방패 손 위치. 좌표는 발 기준점(스프라이트의 ax, ay) 기준 픽셀이고 'side'는 오른쪽을 본다.
 * 왼쪽을 볼 때는 x → -x, angle → π - angle.
 */
export function heroAnchors(anim: ActorAnim, dir: Dir, frame: number, o: PoseOpts = {}): HeroAnchor {
  const { p, flip } = poseOf(anim, dir, frame, o), h = handPos(p);
  const rot = (v: V2): V2 => {
    if (p.roll === undefined) return v;
    const [px, py, ox, oy] = p.pivot ?? LIE, c = Math.cos(p.roll), s = Math.sin(p.roll), x = v[0] - px, y = v[1] - py;
    return [ox + x * c - y * s, oy + x * s + y * c];
  };
  const lie = p.lie ? lieHands(p.view, p.lie) : null;
  const r = lie ? lie.r : rot(h.r), l = lie ? lie.l : rot(h.l), sx = flip ? -1 : 1, ball = p.hide === true, angle = lie ? lie.angle : p.angle;
  return {
    x: ball ? 0 : sx * (r[0] - CX), y: ball ? -6 : r[1] - (GROUND - 1), angle: flip ? Math.PI - angle : angle, behind: p.behind, hide: !!p.hide,
    off: { x: ball ? 0 : sx * (l[0] - CX), y: ball ? -6 : l[1] - (GROUND - 1), behind: p.view === 'up' || (p.view === 'side' && !p.overL) },
  };
}
