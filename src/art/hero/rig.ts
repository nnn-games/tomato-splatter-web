// 사람 리그: 자세(RigPose)와 옷차림(BodySpec)으로 블록 장난감 몸을 부위별로 그려 겹친다. 외곽선은 부르는 쪽이 마지막에 두른다.
//
// 캔버스 48×48. 발 기준점은 (24,42), 땅의 모서리 y=43. 옆모습은 오른쪽을 본다.
// 부위를 얹을 때 아래에 깔린 픽셀의 둘레를 어둡게 하므로 팔다리가 몸과 구분된다.
import {
  asciiRows, blit, createBuf, form, getPx, noteRamp, offsetRamp, outlineInkOf, rampsOf, setPx, shade, shape, solid, stepTones, tubeCurve,
  type PixelBuf, type Ramp,
} from '../core';
import { drawHead, type Face, type HeadSpec, type View } from './heads';
import type { BottomDef, TopDef } from './outfits';

export type { Face, View } from './heads';
export type V2 = readonly [number, number];
export const RIG = 48, CX = 24, GROUND = 43;

export interface RigPose {
  view: View;
  /** 엉덩이 밀림(y가 양수면 웅크림) */ hip: V2; /** 어깨가 옆으로 기운 정도 */ lean: number; /** 윗몸이 눌린 정도(양수면 낮아짐) */ neck: number; head: V2; headView?: View; /** 머리만 좌우 반전 */ headFlip?: boolean; face: Face;
  /** 발의 중립 자리에서 밀림. y가 음수면 든다 */ footR: V2; footL: V2; /** 옆모습 발끝 각도(양수면 발끝이 아래) */ toeR?: number; toeL?: number;
  /** 어깨에서 손까지 */ handR: V2; handL: V2; /** 팔을 몸 뒤에 */ backR?: boolean; backL?: boolean; /** 팔을 머리 위에 겹쳐 */ overR?: boolean; overL?: boolean;
  /** 늘어진 것의 밀림(+면 오른쪽) */ sway: number; /** 들썩임(-면 위로) */ lift: number;
  /** 무기 방향(라디안, 0 오른쪽, 시계 방향) */ angle: number; behind: boolean; hide?: boolean;
  /** 두 손으로 쥔다 */ two?: boolean;
  /** 윗몸 비틀림(-1~1, 앞뒤 모습만). 양수면 가슴(등) 가운데 선이 화면 오른쪽으로 돌고 오른쪽 어깨가 바깥·아래로 나온다 */ twist?: number;
  /** 눕거나 구르는 자세: 화면 시계 방향 회전(라디안)과 회전축, 축이 놓일 자리(기본은 누운 자세) */ roll?: number; pivot?: readonly [number, number, number, number];
  /** 웅크린 구르기 공(0~3 단계). 있으면 부위 입체로 따로 그린다 */ tuck?: number;
  /** 하늘을 보고 누운 몸. 있으면 따로 그린다 */ lie?: { bounce?: boolean; dead?: boolean };
  /** 휘두른 자취(라디안). 무기를 든 합성본이 이만큼 앞선 각도들로 잔상을 깐다 */ smear?: number; /** 자취 두께 배율(기본 1, 맞는 순간) */ smearW?: number; /** 찌르기: 호 대신 날을 따라 뒤로 끌리는 빛줄기 */ streak?: boolean;
}

export interface BodySpec {
  skin: Ramp; head: HeadSpec; top: TopDef; bottom: BottomDef;
  /** 몸통이 더 넓다(px) */ wide?: number;
  /** 몸통 위 덧그리기(앞치마·가방끈). 몸통 격자 왼쪽 위 좌표 */ overTorso?: (b: PixelBuf, view: View, x: number, y: number) => void;
  /** 전체를 그린 뒤(외곽선 전) */ front?: (b: PixelBuf, pose: RigPose) => void;
  /** 모든 부위보다 뒤 */ back?: (b: PixelBuf, pose: RigPose) => void;
}

/* ───────────────────────── 겹치기 ───────────────────────── */

/** 아래 픽셀의 어두운 색: 램프를 아는 색은 외곽선 칸, 모르면 계산. */
function darkOf(ramps: readonly Ramp[], c: number, hard: boolean): number {
  for (const r of ramps) { const i = r.lastIndexOf(c); if (i >= 1) return hard || i <= 2 ? r[0] : r[1]; }
  return outlineInkOf(c);
}
/** 부위를 얹으면서 그 둘레의 아래 픽셀을 어둡게 눌러 경계를 만든다. */
export function stamp(dst: PixelBuf, part: PixelBuf, dx = 0, dy = 0, sep = true): void {
  if (sep) {
    const ramps = rampsOf(dst);
    for (let y = -1; y <= part.h; y++)
      for (let x = -1; x <= part.w; x++) {
        if (solid(part, x, y)) continue;
        const right = solid(part, x - 1, y) || solid(part, x, y - 1), left = solid(part, x + 1, y) || solid(part, x, y + 1);
        if ((right || left) && solid(dst, x + dx, y + dy)) setPx(dst, x + dx, y + dy, darkOf(ramps, getPx(dst, x + dx, y + dy), right));
      }
  }
  blit(dst, part, dx, dy);
}

/* ───────────────────────── 부위 ───────────────────────── */

const layer = (): PixelBuf => createBuf(RIG, RIG);
function limb(b: PixelBuf, x0: number, y0: number, x1: number, y1: number, r: number, ramp: Ramp, bias = 0): void {
  shade(b, shape.capsule(x0, y0, x1, y1, r), ramp, form.tube(x0, y0, x1, y1, r + 0.3), { gloss: 0, bias, tidy: false });
}
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
function drawRows(b: PixelBuf, x: number, y: number, rows: readonly string[], ramp: Ramp): void {
  noteRamp(b, ramp);
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') setPx(b, x + i, y + j, ramp[Number(ch)]); }));
}

/** 네모 블록 손 */
export const drawHand = (b: PixelBuf, x: number, y: number, ramp: Ramp): void => drawRows(b, Math.round(x) - 2, Math.round(y) - 1, ['4443', '4433', '3322'], ramp);

function drawArm(spec: BodySpec, sx: number, sy: number, hx: number, hy: number, far: boolean): PixelBuf {
  const b = layer(), { sleeve, pauldron } = spec.top, dim = (r: Ramp): Ramp => (far ? offsetRamp(r, -1) : r);
  limb(b, sx, sy, hx, hy, 1.9, dim(spec.skin));
  const end = sleeve.len, cut = sleeve.cuff ? Math.max(0.1, end - 0.2) : end;
  if (sleeve.cuff) limb(b, sx, sy, lerp(sx, hx, end), lerp(sy, hy, end), 2.1, dim(sleeve.cuff));
  limb(b, sx, sy, lerp(sx, hx, cut), lerp(sy, hy, cut), 2.1, dim(sleeve.ramp));
  if (pauldron) shade(b, shape.ellipse(sx, sy - 0.4, 3, 2.6), dim(pauldron), form.sphere(sx, sy - 0.2, 3.2, 3), { gloss: 0.8, tidy: false });
  else drawRows(b, Math.round(sx) - 2, Math.round(sy) - 1, ['4443', '4332', '3322'], dim(sleeve.len > 0.3 ? sleeve.ramp : spec.skin));
  drawHand(b, hx, hy, dim(spec.top.glove ?? spec.skin));
  return b;
}

function drawBoot(b: PixelBuf, view: View, x: number, y: number, toe: number, ramp: Ramp): void {
  if (view === 'side') {
    // 각진 블록 신: 발이 땅에 붙으면 납작한 상자, 발끝이 크게 꺾이면 기운 상자
    const X0 = Math.round(x - 2.5), Y0 = Math.round(y) - 3;
    if (toe > 0.6) drawRows(b, X0, Y0 - 1, ['443.', '4433', '3322', '.221'], ramp);
    else if (toe < -0.2) drawRows(b, X0, Y0, ['443..', '44433', '33222'], ramp);
    else drawRows(b, X0, Y0, ['4443.', '44433', '33221'], ramp);
    return;
  }
  drawRows(b, Math.round(x - 2.5), Math.round(y) - 3, view === 'down' ? ['.443.', '54433', '43322'] : ['.433.', '43332', '33221'], ramp);
}
function drawLeg(spec: BodySpec, view: View, hx: number, hy: number, fx: number, fy: number, toe: number, far: boolean, outward: number): PixelBuf {
  const b = layer(), dim = (r: Ramp): Ramp => (far ? offsetRamp(r, -1) : r), bot = spec.bottom;
  const ax = fx, ay = fy - 2, d = Math.hypot(ax - hx, ay - hy), L = 5.2;
  const slack = Math.sqrt(Math.max(0, L * L - (Math.min(d, 2 * L) / 2) ** 2));
  // 무릎은 옆모습이면 앞으로, 앞뒤 모습이면 바깥으로 굽는다
  const ux = d > 0.01 ? (ax - hx) / d : 0, uy = d > 0.01 ? (ay - hy) / d : 1;
  const kx = (hx + ax) / 2 + (view === 'side' ? uy * slack : outward * slack * 0.6), ky = (hy + ay) / 2 - (view === 'side' ? ux * slack : 0);
  const pants = dim(bot.ramp), r = view === 'side' ? 2.2 : 2.45;
  if (bot.short) {
    limb(b, kx, ky, ax, ay, 1.8, dim(spec.skin));
    limb(b, kx, ky, lerp(kx, ax, 0.2), lerp(ky, ay, 0.2), r, pants);
  } else limb(b, kx, ky, ax, ay, r - 0.2, pants);
  limb(b, hx, hy, kx, ky, r, pants);
  if (bot.knee) shade(b, shape.ellipse(kx, ky + 0.3, 1.7, 1.6), dim(bot.knee), form.sphere(kx, ky, 2, 2), { gloss: 0.8, tidy: false });
  const t = Math.max(0, 1 - (bot.bootH - 1) / 5.6);
  if (bot.bootH > 2) limb(b, lerp(kx, ax, t), lerp(ky, ay, t), ax, ay, r - 0.1, dim(bot.boot));
  if (bot.cuff) {
    const k = bot.bootH > 2 ? t : 0.55, X = lerp(kx, ax, k), Y = Math.round(lerp(ky, ay, k));
    shade(b, shape.and(shape.rect(X - 4, Y, 8, 1), shape.from(b)), dim(bot.cuff), form.column(X - 2.5, 5), { gloss: 0, tidy: false });
  }
  // 바짓단은 둥글게 닳지 않고 일직선으로 잘린다: 발목 위 한 줄의 폭을 신발 윗단까지 그대로 내린다
  if (!bot.short && !bot.cuff && bot.bootH <= 3) {
    const Y = Math.round(fy) - 4;
    let lo = Infinity, hi = -Infinity;
    for (let x = 0; x < RIG; x++) if (solid(b, x, Y - 1)) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
    if (hi >= lo) for (let x = lo; x <= hi; x++) { if (!solid(b, x, Y)) setPx(b, x, Y, pants[x === hi ? 2 : 3]); setPx(b, x, Y + 1, pants[x === hi ? 1 : 2]); }
  }
  drawBoot(b, view, fx, fy, toe, dim(bot.boot));
  return b;
}

function drawTorso(spec: BodySpec, p: RigPose): PixelBuf {
  const b = layer(), t = spec.top, rows = asciiRows(t[p.view]);
  noteRamp(b, t.main, t.sub, t.trim);
  const cut = Math.max(0, Math.round(p.neck));
  const use = rows.filter((_, i) => !(i >= 3 && i < 3 + cut));
  // 옆모습은 가운데 열을 8칸 늘려 어깨 폭을 만든다(머리 폭의 2/3에 머물지 않게 앞뒤로 1px씩 더 넓다)
  const side = p.view === 'side', w = 10, wide = spec.wide ?? 0;
  const x0 = Math.round(CX + p.hip[0] - w / 2), y0 = Math.round(33 + p.hip[1]) - use.length;
  const inkOf = (ch: string): number => {
    const d = '12345'.indexOf(ch), e = 'abcde'.indexOf(ch), f = 'pqrst'.indexOf(ch);
    return d >= 0 ? t.main[d + 1] : e >= 0 ? t.sub[e + 1] : f >= 0 ? t.trim[f + 1] : 0;
  };
  use.forEach((r, j) => {
    const sh = Math.round((p.lean * (use.length - 1 - j)) / (use.length - 1));
    const chars = [...r], half = Math.floor(chars.length / 2);
    // 어깨는 네모 블록: 첫 줄의 둥근 모서리를 채운다
    if (j === 0) { if (chars[0] === '.') chars[0] = chars[1]; if (chars[chars.length - 1] === '.') chars[chars.length - 1] = chars[chars.length - 2]; }
    // 넓은 몸: 가운데 열을 늘리고 배를 더 넓힌다
    const add = (side ? 8 : 0) + (wide <= 0 ? 0 : j === 0 ? wide : wide * 2);
    let row = [...chars.slice(0, half), ...Array<string>(add).fill(chars[half]), ...chars.slice(half)];
    if (!side && p.twist) row = twistRow(row, p.twist, j);
    const lead = Math.floor((add - (side ? 2 : 0)) / 2);
    row.forEach((ch, i) => { const c = ch === '.' ? 0 : inkOf(ch); if (c) setPx(b, x0 + sh + i - lead, y0 + j, c); });
  });
  spec.overTorso?.(b, p.view, x0, y0);
  return b;
}

/**
 * 비튼 몸통 한 줄: 윤곽은 그대로 두고 가운데 선을 도는 쪽으로 2px 옮긴다(그쪽 반은 눌리고 반대쪽 반은 늘어난다).
 * 늘어난 쪽 가장자리 안쪽 한 열은 한 단 어둡게 눌러 옆면이 드러난 것처럼 보이게 한다.
 */
function twistRow(row: readonly string[], t: number, j: number): string[] {
  const n = row.length, c0 = (n - 1) / 2, c1 = Math.max(1, Math.min(n - 2, c0 + t * 2.8));
  const out = row.map((_, i) => row[Math.round(i <= c1 ? (i * c0) / c1 : c0 + ((i - c1) * (n - 1 - c0)) / (n - 1 - c1))]);
  const sideCol = t > 0 ? 1 : n - 2, d = '12345'.indexOf(out[sideCol]);
  if (Math.abs(t) > 0.4 && j > 0 && d > 0) out[sideCol] = '12345'[d - 1];
  return out;
}

/** 치맛자락·망토처럼 주름진 천. 위 변과 아래 변의 좌우를 준다. dim은 램프 칸 밀기. */
export function drape(b: PixelBuf, yTop: number, yBot: number, topX0: number, topX1: number, botX0: number, botX1: number, ramp: Ramp, dim: number, fold: number, trim?: Ramp): void {
  noteRamp(b, ramp);
  if (trim) noteRamp(b, trim);
  const y0 = Math.round(yTop), y1 = Math.round(yBot), h = Math.max(2, y1 - y0);
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (h - 1), e = t * t * 0.4 + t * 0.6, a = lerp(topX0, botX0, e), z = lerp(topX1, botX1, e), w = Math.max(1, z - a), last = y === y1 - 1;
    for (let x = Math.round(a); x < Math.round(z); x++) {
      const u = (x + 0.5 - a) / w, f = Math.sin((u * 2.5 + fold) * Math.PI * 2) * (0.35 + 0.65 * t);
      // 밑단은 물결친다
      if (last && Math.sin((u * 3 + fold) * Math.PI * 2) < -0.4) continue;
      let k = u < 0.25 ? 4 : u > 0.8 ? 2 : 3;
      if (f < -0.5) k -= 1; else if (f > 0.75) k += 1;
      if (last && !trim) k -= 1;
      const r = trim && y >= y1 - 2 ? trim : ramp;
      setPx(b, x, y, r[Math.max(1, Math.min(r.length - 1, k + dim))]);
    }
  }
}

/* ───────────────────────── 전체 ───────────────────────── */

/** 어깨의 화면 좌표. */
export function shoulders(p: RigPose): { r: V2; l: V2 } {
  const x = CX + p.hip[0] + p.lean, y = 26.6 + p.hip[1] + p.neck;
  if (p.view === 'side') return { r: [x - 0.6, y], l: [x + 1.2, y - 0.2] };
  const s = p.view === 'down' ? -1 : 1, t = p.twist ?? 0, k = Math.abs(t);
  // 비틀면 도는 쪽 어깨는 바깥·아래로 밀고 나오고 반대 어깨는 안쪽·위로 물러난다
  const at = (side: number): V2 => (side * t > 0 ? [x + side * (6 + k * 1.2), y + k] : [x + side * (6 - k * 1.6), y - k * 0.6]);
  return { r: at(s), l: at(-s) };
}
export function handPos(p: RigPose): { r: V2; l: V2 } {
  const s = shoulders(p);
  return { r: [s.r[0] + p.handR[0], s.r[1] + p.handR[1]], l: [s.l[0] + p.handL[0], s.l[1] + p.handL[1]] };
}

export interface RigOut { /** 외곽선 없는 몸 */ body: PixelBuf; /** 무기 위에 덮을 손(같은 크기) */ hands: PixelBuf; /** 바닥 그림자 타원(누운 몸) */ shadow?: { cx: number; cy: number; rx: number; ry: number } }

/** 외곽선 없는 몸과 손. */
export function renderRig(spec: BodySpec, p: RigPose): RigOut {
  const b = layer(), hands = layer();
  const side = p.view === 'side', up = p.view === 'up', hx = CX + p.hip[0], hy = 32 + p.hip[1], sw = p.sway;
  const neckY = 25 + p.hip[1] + p.neck, nx = hx + p.lean, { cape, scarf, skirt } = spec.top;
  spec.back?.(b, p);
  const fly = Math.min(0, p.lift) * 1.5;
  if (cape && p.view === 'down') drape(b, neckY + 1, neckY + 14 + fly, nx - 6, nx + 6, hx - 8 + sw, hx + 8 + sw, cape, -1, 0.1);
  if (cape && side) { const c = layer(); drape(c, neckY + 1, neckY + 14 + fly, nx - 4.5, nx + 1, nx - 8 + sw * 1.6, hx - 0.5 + sw * 0.6, cape, 0, 0.3); stamp(b, c); }
  if (scarf && !up) {
    const c = layer();
    if (side) tubeCurve(c, [[nx - 2, neckY + 1], [nx - 6, neckY + 1 + p.lift], [nx - 9 + sw, neckY + 5 + p.lift]], 3.4, 2.2, scarf, { gloss: 0 });
    else tubeCurve(c, [[nx + 4, neckY + 1], [nx + 8, neckY + 4 + p.lift], [nx + 9 + sw, neckY + 9 + p.lift]], 3, 2, offsetRamp(scarf, -1), { gloss: 0 });
    stamp(b, c);
  }
  // 다리와 팔
  const s2 = p.view === 'down' ? -1 : 1;
  const fr: V2 = side ? [CX - 0.6 + p.footR[0], GROUND + p.footR[1]] : [CX + s2 * 2.5 + p.footR[0], GROUND + p.footR[1]];
  const fl: V2 = side ? [CX + 1 + p.footL[0], GROUND + p.footL[1]] : [CX - s2 * 2.5 + p.footL[0], GROUND + p.footL[1]];
  const legL = drawLeg(spec, p.view, side ? hx + 0.8 : hx - s2 * 2.5, hy, fl[0], fl[1], p.toeL ?? 0, side, -s2);
  const legR = drawLeg(spec, p.view, side ? hx - 0.6 : hx + s2 * 2.5, hy, fr[0], fr[1], p.toeR ?? 0, false, s2);
  const lFirst = side || fl[1] <= fr[1];
  const sh = shoulders(p), hp = handPos(p);
  const armR = drawArm(spec, sh.r[0], sh.r[1], hp.r[0], hp.r[1], false), armL = drawArm(spec, sh.l[0], sh.l[1], hp.l[0], hp.l[1], side);
  if (p.backL) stamp(b, armL);
  if (p.backR) stamp(b, armR);
  stamp(b, lFirst ? legL : legR);
  stamp(b, lFirst ? legR : legL);
  if (skirt) {
    const c = layer(), w = side ? 4 : 5, back = side ? Math.min(0, p.footR[0], p.footL[0]) * 0.35 : 0, fore = side ? Math.max(0, p.footR[0], p.footL[0]) * 0.35 : 0;
    drape(c, 32 + p.hip[1], Math.min(GROUND - 1, 33 + skirt.len + p.hip[1]), hx - w, hx + w, hx - w - 1.4 + sw * 0.5 + back, hx + w + 1.4 + sw * 0.3 + fore, skirt.ramp, 0, 0.2 + sw * 0.05, skirt.trim);
    stamp(b, c);
  }
  const torso = drawTorso(spec, p);
  stamp(b, torso);
  if (up && cape) { const c = layer(); drape(c, neckY + 0.5, neckY + 14.5 + fly, nx - 5, nx + 5, hx - 7.5 + sw, hx + 7.5 + sw, cape, 0, 0.15 + sw * 0.03); stamp(b, c); }
  if (up && scarf) { const c = layer(); tubeCurve(c, [[nx - 1, neckY + 1], [nx - 3 + sw * 0.4, neckY + 5 + p.lift], [nx - 2 + sw, neckY + 11 + p.lift]], 3.4, 2.4, scarf, { gloss: 0 }); stamp(b, c); }
  if (!p.backL && !p.overL) stamp(b, armL);
  if (!p.backR && !p.overR) stamp(b, armR);
  // 머리
  const head = drawHead(spec.head, p.headView ?? p.view, p.face, p.headFlip ? -sw : sw, p.lift);
  const hX = Math.round(nx + p.head[0]), hY = Math.round(neckY + p.head[1]);
  if (p.headFlip) {
    const f = createBuf(head.buf.w, head.buf.h);
    blit(f, head.buf, 0, 0, { flipX: true });
    stamp(b, f, hX - (head.buf.w - head.ax), hY - head.ay);
  } else stamp(b, head.buf, hX - head.ax, hY - head.ay);
  stepTones(b, shape.and(shape.rect(hX - 4, hY, 8, 1), shape.from(torso)), -1);
  if (p.overL) stamp(b, armL);
  if (p.overR) stamp(b, armR);
  const grip = spec.top.glove ?? spec.skin;
  drawHand(hands, hp.r[0], hp.r[1], grip);
  if (p.two) drawHand(hands, hp.l[0], hp.l[1], side ? offsetRamp(grip, -1) : grip);
  spec.front?.(b, p);
  return { body: b, hands };
}
