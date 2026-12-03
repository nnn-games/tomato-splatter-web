// NPC 그림: 로비의 여덟 사람(data/lobby.ts의 npc/{id})과 예비 두 사람, 돌아다니는 마을 사람. 영웅 리그를 쓰되 옷차림·소품·동작이 다르다.
//
// id: npc/{id} 앞모습 대기 · npc/{id}/side 옆모습 대기(오른쪽을 봄) · npc/{id}/talk 말하는 손짓(앞모습) · npc/villager_{0..7}/{idle|run}/{down|up|side}
import type { Look, PixelBuf, Sprite } from '@/core/contracts';
import { ball, block, createBuf, form, glowPx, hairRamp, line, M, noteRamp, outline, paint, rampFrom, RAMPS, rect, setPx, shade, shape, skinRamp, sparkle, tube, tubeCurve, type Ramp } from '../core';
import { sprite, wave, type ArtRegistry } from '../registry';
import { BOTTOMS, type BottomDef } from '../hero/outfits';
import { basePose, DEG, type Dir } from '../hero/poses';
import { limitColors, lookSpec, NPC_COLORS, personHair, specSprite } from '../hero/hero';
import { CX, GROUND, handPos, renderRig, RIG, stamp, type BodySpec, type RigPose } from '../hero/rig';
import { all, apron, beard, blush, cornHat, glasses, headband, hood, kerchief, mustache, plainTop, scar, scholarHat, strawHat, wrinkles, type Extra } from './wear';

const R = RAMPS;
type Mode = 'idle' | 'talk';
interface Scene { pose: RigPose; spec: BodySpec }
interface Npc { frames: number; fps: number; make: (view: 'down' | 'side', mode: Mode, i: number, t: number) => Scene }

/* ───────────────────────── 소품 ───────────────────────── */

const layer = (): PixelBuf => createBuf(RIG, RIG);
/** 소품을 한 층에 그려 경계를 만들며 얹는다. */
const onto = (b: PixelBuf, draw: (c: PixelBuf) => void): void => { const c = layer(); draw(c); stamp(b, c); };
const stick = (b: PixelBuf, x0: number, y0: number, x1: number, y1: number, r: number, ramp: Ramp): void => tube(b, x0, y0, x1, y1, r, r, ramp, { gloss: 0.4, tidy: false });
const coin = (b: PixelBuf, x: number, y: number, phase: number): void => { const w = [2, 1.4, 0.7, 1.4][phase % 4]; ball(b, x, y, w, 2, R.gold, { gloss: 1, tidy: false }); };
function book(b: PixelBuf, x: number, y: number, open: boolean, ramp: Ramp, page: number): void {
  if (!open) { block(b, x, y, 8, 9, 2, ramp); rect(b, x + 1, y + 1, 6, 1, M('bone3')); return; }
  noteRamp(b, ramp, R.bone);
  rect(b, x - 1, y + 1, 14, 8, ramp[2]); rect(b, x - 1, y + 1, 1, 8, ramp[4]);
  for (const s of [0, 6]) { rect(b, x + s, y + (s ? 0 : 0), 6, 7, R.bone[s ? 3 : 4]); rect(b, x + s, y, 6, 1, R.bone[5]); for (let j = 2; j < 6; j += 2) rect(b, x + s + 1, y + j, 4, 1, R.bone[2]); }
  rect(b, x + 5, y, 1, 7, R.bone[1]);
  if (page > 0) { rect(b, x + 6 - page * 2 + 2, y - 2, 2, 7, R.bone[5]); }
}
function runeStone(b: PixelBuf, x: number, y: number, lit: number): void {
  const s = shape.poly([[x, y + 11], [x + 1, y + 2], [x + 5, y], [x + 11, y + 1], [x + 13, y + 5], [x + 12, y + 11]]);
  shade(b, s, R.darkStone, form.bevel(s, b.w, b.h, 3, true), { gloss: 0.3 });
  const c = [R.lightning[2], R.lightning[3], R.lightning[4]][lit];
  for (const [i, j] of [[6, 3], [6, 4], [6, 5], [6, 6], [6, 7], [5, 4], [4, 5], [7, 5], [8, 4], [7, 8], [5, 8]]) setPx(b, x + i, y + j, c);
  if (lit === 2) glowPx(b, x + 6, y + 5, R.lightning[4], 2);
}
function anvil(b: PixelBuf, x: number, y: number): void {
  block(b, x + 3, y + 7, 8, 6, 0, R.wood);
  const s = shape.poly([[x - 2, y + 1], [x + 3, y], [x + 14, y], [x + 14, y + 4], [x + 10, y + 5], [x + 11, y + 8], [x + 3, y + 8], [x + 4, y + 5], [x, y + 4]]);
  shade(b, s, R.darkIron, form.bevel(s, b.w, b.h, 2.4, true), { gloss: 1 });
  rect(b, x + 5, y, 6, 1, R.fire[4]); rect(b, x + 6, y - 1, 4, 1, R.fire[3]);
}
const flask = (b: PixelBuf, x: number, y: number, ramp: Ramp, k: number): void => {
  ball(b, x, y, 3.6, 3.4, rampFrom('#bfe6e0'), { gloss: 1 }); paint(b, shape.and(shape.ellipse(x, y, 2.8, 2.6), shape.rect(x - 4, y - 0.6, 8, 5)), ramp[3]); setPx(b, Math.floor(x - 2), Math.floor(y - 1), M('cream'));
  rect(b, Math.round(x) - 1, Math.round(y) - 6, 2, 3, R.ice[4]); rect(b, Math.round(x) - 2, Math.round(y) - 7, 4, 1, R.leather[4]);
  if (k > 0) for (let i = 0; i < 3; i++) setPx(b, Math.round(x - 1 + ((i * 2 + k) % 4)), Math.round(y - 8 - ((i * 3 + k * 2) % 7)), ramp[4]);
};

/* ───────────────────────── 자세 ───────────────────────── */

const breathe = (p: RigPose, t: number): number => { const k = wave(t) > 0.2 ? 1 : 0; p.neck += k; p.lift = k ? -0.6 : 0; p.sway = wave(t, 0.2) * 0.8; return k; };
/** 앞모습 기본 서기. 팔은 가볍게 벌린다. */
function stand(view: 'down' | 'side', t: number): RigPose {
  const p = basePose(view), k = breathe(p, t);
  if (view === 'side') { p.handR = [1.4, 6.2 - k]; p.handL = [2.4, 5.8 - k]; p.backL = true; p.footR = [-1.2, 0]; p.footL = [1.2, 0]; }
  else { p.handR = [-1.2, 6.4 - k]; p.handL = [1.2, 6.4 - k]; }
  return p;
}
const X = (view: 'down' | 'side', down: number, side: number): number => (view === 'down' ? down : side);

const body = (o: { skin: number; hair: number | null; hairRamp: Ramp; brow?: Ramp; extra?: Extra; top: BodySpec['top']; bottom: BottomDef; wide?: number; overTorso?: BodySpec['overTorso'] }): BodySpec => {
  const skin = skinRamp(o.skin);
  return { skin, head: { skin, hair: o.hair, hairRamp: o.hairRamp, brow: o.brow, extra: o.extra }, top: o.top, bottom: o.bottom, wide: o.wide, overTorso: o.overTorso };
};
const boots = (ramp: Ramp, boot: Ramp = R.leather): BottomDef => ({ ramp, boot, bootH: 2 });
const quince = rampFrom('#d8b340'), scarfTeal = rampFrom('#3d7468'), mud = rampFrom('#7c6a3f'), reed = rampFrom('#5f8a86');

/* ───────────────────────── 여덟 사람 ───────────────────────── */

/** 모과 할멈: 등받이 없는 의자에 앉아 지팡이를 짚고 꾸벅인다 */
const GUIDE: Npc = { frames: 8, fps: 5, make: (view, mode, i, t) => {
  const p = stand(view, t), nod = mode === 'idle' ? [0, 0, 0, 1, 2, 2, 1, 0][i] : [0, -1, 0, 0, -1, 0, 0, 0][i];
  p.hip = [0, 3.4]; p.neck += 1; p.head = [view === 'side' ? 1 : 0, nod]; p.lift = nod > 1 ? -1 : 0;
  p.face = mode === 'talk' ? (i % 2 ? 'smile' : 'calm') : nod > 0 ? 'blink' : 'calm';
  if (view === 'down') { p.footR = [-1.4, 0]; p.footL = [1.4, 0]; p.handR = [-2.6, 4.6]; p.handL = mode === 'talk' ? [3.4, 1 - (i % 4 < 2 ? 2 : 0)] : [-1, 5]; p.overR = true; if (mode === 'talk') p.overL = true; }
  else { p.footR = [4, 0]; p.footL = [5, 0]; p.handR = [7.4, 4.6]; p.handL = mode === 'talk' ? [6, -1 - (i % 4 < 2 ? 2 : 0)] : [6, 3]; p.overR = true; p.lean = 1; }
  const spec = body({ skin: 1, hair: null, hairRamp: R.hairWhite, extra: all(wrinkles(skinRamp(1)), kerchief(scarfTeal, quince)), top: plainTop(rampFrom('#7a4a68'), R.bone, R.gold, { skirt: { ramp: rampFrom('#7a4a68'), len: 5, trim: R.bone } }), bottom: boots(R.clothBrown) });
  spec.back = (b) => { const x = X(view, 17, 15); block(b, x, 33, X(view, 14, 11), 9, 3, R.wood); rect(b, x + 3, 38, X(view, 8, 5), 4, R.wood[1]); };
  spec.front = (b, q) => { const h = handPos(q).r; onto(b, (c) => { stick(c, h[0] + 0.5, h[1] - 4, h[0] + X(view, 0, 1), GROUND - 1, 1, R.wood); tubeCurve(c, [[h[0] + 0.5, h[1] - 4], [h[0] + 0.5, h[1] - 8], [h[0] + 4, h[1] - 8], [h[0] + 4, h[1] - 5]], 2, 1.8, R.wood, { tidy: false }); }); onto(b, (c) => { const s = skinRamp(1); rect(c, Math.round(h[0]) - 2, Math.round(h[1]) - 2, 4, 3, s[4]); rect(c, Math.round(h[0]) - 1, Math.round(h[1]) + 1, 2, 1, s[2]); rect(c, Math.round(h[0]) + 1, Math.round(h[1]) - 1, 1, 2, s[3]); }); };
  return { pose: p, spec };
} };

/** 두엄 아재: 배 나온 장사꾼. 손을 흔들어 부르고 자루를 두드린다 */
const MERCHANT: Npc = { frames: 8, fps: 6, make: (view, mode, i, t) => {
  const p = stand(view, t), w = [0, 1, 0, -1][i % 4];
  p.face = i % 8 < 4 ? 'smile' : mode === 'talk' && i % 2 ? 'shout' : 'smile';
  if (view === 'down') { p.handL = i >= 2 ? [6 + w * 1.2, -5.4 + Math.abs(w)] : [2.6, 5]; p.overL = i >= 2; p.handR = [-2.6, 5.4]; p.head = [w > 0 ? 1 : 0, 0]; }
  else { p.handR = i >= 2 ? [8.4 + w, -2.4] : [3, 5]; p.overR = i >= 2; }
  const spec = body({ skin: 1, hair: null, hairRamp: hairRamp(1), extra: all(blush, mustache(R.hairBrown), strawHat()), top: plainTop(R.clothOrange, R.clothWhite, R.gold, { sleeve: { ramp: R.clothWhite, len: 0.55, cuff: R.clothOrange } }), bottom: boots(mud, R.darkLeather), wide: 1, overTorso: apron(R.clothWhite) });
  spec.back = (b) => { const x = X(view, 33, 10); onto(b, (c) => { const s = shape.union(shape.ellipse(x + 4, 38, 5.4, 5), shape.rect(x + 2, 31, 4, 4)); shade(c, s, R.sand, form.sphere(x + 3.6, 37, 6.4, 7), { gloss: 0 }); rect(c, x + 2, 33, 4, 1, R.leather[2]); ball(c, x + 3, 30.6, 1.8, 1.6, R.tomato); ball(c, x + 6, 31, 1.6, 1.5, R.tomato); setPx(c, x + 3, 29, R.leaf[3]); setPx(c, x + 6, 29, R.leaf[4]); }); };
  return { pose: p, spec };
} };

/** 벼리: 룬돌에 정을 대고 망치질한다 */
const RUNEKEEPER: Npc = { frames: 8, fps: 9, make: (view, mode, i, t) => {
  const p = stand(view, mode === 'talk' ? t : 0), swing = mode === 'talk' ? -1 : [0, 1, 2, 3, 4, 4, 5, 5][i];
  // 0 들기 시작 ~ 3 치켜듦, 4 타격
  const up = [1, 4, 7, 8, 0, 0, 0.5, 0.5][Math.max(0, i)];
  p.hip = [0, 1]; p.head = [view === 'side' ? 1 : 0, swing === 4 ? 1 : 0]; p.face = swing === 4 ? 'grit' : mode === 'talk' && i % 4 < 2 ? 'smile' : 'calm';
  if (mode === 'talk') { if (view === 'down') { p.handL = [3, -2 + (i % 4 < 2 ? 0 : 1)]; p.handR = [-1.4, 6]; p.overL = true; } else p.handR = [5, -1 + (i % 4 < 2 ? 0 : 1)]; }
  else if (view === 'down') { p.handR = [-1.6 + up * 0.1, 5 - up * 1.3]; p.handL = [-2.4, 5]; p.overR = up > 4; }
  else { p.handR = [4.6 - up * 1.15, 5 - up * 1.3]; p.handL = [6.4, 5]; p.overR = true; p.backL = false; p.lean = 1; }
  const robe = rampFrom('#46538f');
  const spec = body({ skin: 0, hair: 2, hairRamp: hairRamp(6), extra: hood(robe, R.gold), top: plainTop(robe, R.gold, R.gold, { skirt: { ramp: robe, len: 6, trim: R.gold } }), bottom: boots(R.clothBlack, R.darkLeather) });
  const hit = swing === 4 && i === 4, lit = hit ? 2 : i === 5 || i === 6 ? 1 : 0;
  spec.front = (b, q) => {
    const h = handPos(q);
    if (mode === 'talk') { for (let k = 0; k < 3; k++) { const a = (t + k / 3) * Math.PI * 2, x = CX + Math.cos(a) * 13, y = 24 + Math.sin(a) * 4; if (Math.sin(a) > -0.2) onto(b, (c) => { block(c, Math.round(x) - 2, Math.round(y) - 2, 4, 5, 1, R.darkStone); setPx(c, Math.round(x) - 1, Math.round(y) + 1, R.lightning[4]); setPx(c, Math.round(x), Math.round(y), R.lightning[4]); }); } return; }
    const sx = X(view, 18, 31), sy = X(view, 33, 32);
    onto(b, (c) => runeStone(c, sx, sy, lit));
    onto(b, (c) => { const x = X(view, 26, 34); stick(c, x + 1, sy - 4, x, sy + 2, 0.9, R.iron); });
    onto(b, (c) => { const x = h.r[0], y = h.r[1], a = up > 3 ? -100 : 10 - up * 25, dx = Math.cos(a * DEG) * 6, dy = Math.sin(a * DEG) * 6; stick(c, x, y, x + dx, y + dy, 1, R.wood); block(c, Math.round(x + dx) - 2, Math.round(y + dy) - 2, 5, 5, 2, R.darkIron); });
    if (hit) { sparkle(b, sx + 8, sy - 2, 2, R.lightning[4]); setPx(b, sx + 3, sy - 4, M('lemon')); setPx(b, sx + 12, sy - 5, M('lemon')); }
  };
  return { pose: p, spec };
} };

/** 호미 교관: 팔짱을 끼고 발을 구르다 호미를 어깨에 멘다 */
const TRAINER: Npc = { frames: 8, fps: 6, make: (view, mode, i, t) => {
  const p = stand(view, t), tap = i % 4 === 1;
  p.face = mode === 'talk' ? (i % 4 < 2 ? 'shout' : 'grit') : 'grit';
  if (view === 'down') {
    p.footR = [-1.6, 0]; p.footL = [1.6, tap ? -1 : 0];
    if (mode === 'talk') { p.handL = [5, -1 + (i % 2)]; p.handR = [2.4, 2]; p.overL = true; } else { p.handR = [3.6, 2.4]; p.handL = [-1.4, 3.4]; p.overR = true; }
  } else { p.handR = mode === 'talk' ? [7, 1 - (i % 2)] : [3, 1.6]; p.handL = [4, 2.4]; p.footL = [2.4, 0]; p.toeL = tap ? -0.5 : 0; p.overR = true; }
  const spec = body({ skin: 3, hair: 5, hairRamp: hairRamp(0), extra: all(scar, headband(R.tomato)), top: plainTop(R.leather, R.darkLeather, R.gold, { sleeve: { ramp: R.leather, len: 0.2 }, pauldron: R.darkIron, glove: R.darkLeather }), bottom: BOTTOMS[3], wide: 1 });
  spec.back = (b) => { onto(b, (c) => { const x0 = X(view, 33, 19), x1 = X(view, 15, 24); stick(c, x0, 37, x1 - 3, 12, 1.1, R.wood); const s = shape.poly([[x1 - 4, 13], [x1 - 9, 10], [x1 - 11, 16], [x1 - 8, 20], [x1 - 6, 15]]); shade(c, s, R.iron, form.bevel(s, RIG, RIG, 2, true), { gloss: 1 }); }); };
  return { pose: p, spec };
} };

/** 마름 영감: 두루마리에 붓으로 적는다 */
const RECORDER: Npc = { frames: 8, fps: 6, make: (view, mode, i, t) => {
  const p = stand(view, t), w = mode === 'idle' ? [0, 1, 2, 3, 2, 1, 0, 0][i] : 0;
  p.face = mode === 'talk' ? (i % 4 < 2 ? 'smile' : 'calm') : i === 6 || i === 7 ? 'calm' : 'blink'; p.head = [0, mode === 'idle' && i < 6 ? 1 : 0];
  if (view === 'down') { p.handL = [-3, 4]; p.handR = mode === 'talk' ? [-3, -2 - (i % 4 < 2 ? 1 : 0)] : [5 + w * 0.9, 5.4 + (i % 2) * 0.6]; p.overR = true; }
  else { p.handL = [6, 3.6]; p.backL = false; p.handR = mode === 'talk' ? [6, -3 - (i % 4 < 2 ? 1 : 0)] : [6.4 + w * 0.5, 4.6 + (i % 2) * 0.6]; p.overR = true; }
  const robe = rampFrom('#8d8a78');
  const spec = body({ skin: 1, hair: null, hairRamp: R.hairWhite, brow: R.hairWhite, extra: all(beard(R.hairWhite, 5), scholarHat(R.clothBlack, R.gold)), top: plainTop(robe, R.clothBlack, R.gold, { skirt: { ramp: robe, len: 6, trim: R.clothBlack } }), bottom: boots(R.clothBlack) });
  spec.front = (b, q) => {
    const h = handPos(q), x = X(view, 20, Math.round(h.l[0]) - 1), y = X(view, 29, Math.round(h.l[1]) - 4);
    if (mode === 'idle' || view === 'side') onto(b, (c) => { noteRamp(c, R.bone); rect(c, x, y, 9, 10, R.bone[4]); rect(c, x, y, 9, 1, R.bone[5]); rect(c, x + 8, y + 1, 1, 9, R.bone[3]); for (let k = 0; k < 4; k++) rect(c, x + 1, y + 2 + k * 2, Math.max(1, k * 2 < i ? 6 : 2), 1, R.darkIron[2]); ball(c, x + 4.5, y + 10.4, 5.4, 1.3, R.bone); });
    onto(b, (c) => { const g = handPos(q).r; stick(c, g[0], g[1] + 2, g[0] + 2, g[1] - 2, 0.7, R.wood); tubeCurve(c, [[g[0] + 2, g[1] - 1], [g[0] + 5, g[1] - 3], [g[0] + 8, g[1] - 7]], 2.6, 1, R.clothWhite, { tidy: false }); });
    onto(b, (c) => { const s = skinRamp(1), g = handPos(q).r; rect(c, Math.round(g[0]) - 1, Math.round(g[1]) - 1, 3, 3, s[4]); setPx(c, Math.round(g[0]) + 1, Math.round(g[1]) + 1, s[2]); });
  };
  return { pose: p, spec };
} };

/** 솔가리: 큰 책을 넘기며 안경을 올린다 */
const SCHOLAR: Npc = { frames: 8, fps: 6, make: (view, mode, i, t) => {
  const p = stand(view, t), page = mode === 'idle' ? [0, 1, 2, 3, 0, 0, 0, 0][i] : 0, push = mode === 'idle' && i >= 5;
  p.face = mode === 'talk' ? (i % 2 ? 'shout' : 'smile') : 'calm'; p.lift = mode === 'talk' && i % 2 ? -1 : p.lift;
  if (mode === 'talk') p.hip = [0, i % 4 === 1 ? -1 : 0];
  if (view === 'down') { p.handL = [-1.4, 4.6]; p.handR = push ? [3.4, -4] : mode === 'talk' ? [-3, -5 + (i % 2)] : [1.4, 4.6]; p.overR = push || mode === 'talk'; }
  else { p.handL = [6.4, 4]; p.backL = false; p.handR = push ? [5.4, -5] : mode === 'talk' ? [5, -6 + (i % 2)] : [5.4, 4.4]; p.overR = true; }
  const spec = body({ skin: 1, hair: 5, hairRamp: personHair(2), extra: all(blush, glasses()), top: plainTop(R.clothGreen, R.clothWhite, R.gold), bottom: boots(R.clothBrown) });
  spec.back = (b) => { if (view === 'side') onto(b, (c) => { block(c, 11, 25, 9, 11, 3, R.leather); rect(c, 12, 30, 6, 1, R.leather[1]); block(c, 13, 23, 5, 3, 1, R.clothRed); }); else onto(b, (c) => { block(c, 15, 21, 5, 4, 1, R.clothRed); block(c, 28, 20, 5, 5, 1, R.bone); tube(c, 30, 22, 33, 15, 1.4, 1.4, R.bone); }); };
  spec.front = (b, q) => {
    const h = handPos(q), x = view === 'down' ? 18 : Math.round(h.l[0]) - 4, y = view === 'down' ? 29 : Math.round(h.l[1]) - 4;
    onto(b, (c) => book(c, x, y, true, R.clothRed, page));
    if (view === 'side') onto(b, (c) => { const s = skinRamp(1); rect(c, x, y + 6, 4, 3, s[4]); rect(c, x + 1, y + 8, 3, 1, s[3]); });
    if (page === 0 && !push && mode === 'idle' && view === 'down') { for (const g of [h.r, h.l]) onto(b, (c) => { const s = skinRamp(1); rect(c, Math.round(g[0]) - 1, Math.round(g[1]), 3, 2, s[4]); }); }
  };
  return { pose: p, spec };
} };

/** 옥수: 품삯 동전을 튕겨 받으며 센다 */
const STEWARD: Npc = { frames: 8, fps: 8, make: (view, mode, i, t) => {
  const p = stand(view, t), h = [0, 6, 10, 12, 12, 10, 6, 1][i];
  p.face = mode === 'talk' ? (i % 4 < 2 ? 'smile' : 'shout') : i < 2 || i > 6 ? 'calm' : 'smile'; p.head = [0, i > 1 && i < 6 ? -1 : 0];
  if (view === 'down') { p.handR = mode === 'talk' ? [-4, 1] : [-2.6, i === 0 || i === 7 ? 3 : 1.6]; p.handL = mode === 'talk' ? [4, 1 - (i % 2)] : [-1.6, 5]; p.overL = mode === 'talk'; p.overR = true; }
  else { p.handR = [8.2, i === 0 || i === 7 ? 3 : 1.6]; p.handL = [5, 5]; p.overR = true; }
  const spec = body({ skin: 2, hair: 6, hairRamp: hairRamp(3), extra: all(blush, cornHat), top: plainTop(R.clothYellow, R.clothGreen, R.gold, { skirt: { ramp: R.clothGreen, len: 5, trim: R.clothYellow } }), bottom: boots(R.clothOlive) });
  spec.front = (b, q) => {
    const g = handPos(q).r;
    onto(b, (c) => { const x = X(view, 26, 26), y = 31; ball(c, x + 3, y + 3.6, 4, 3.8, R.leather, { gloss: 0 }); rect(c, x + 1, y - 1, 4, 1, R.gold[4]); setPx(c, x + 3, y + 3, R.gold[4]); setPx(c, x + 3, y + 4, R.gold[3]); });
    if (mode === 'idle') onto(b, (c) => coin(c, g[0], g[1] - 3 - h, i));
    if (mode === 'idle' && i === 4) sparkle(b, Math.round(g[0]), Math.round(g[1] - 3 - h), 2, R.gold[4]);
  };
  return { pose: p, spec };
} };

/** 물꼬: 시험관을 흔들고 손 위로 물방울을 띄운다 */
const APOTHECARY: Npc = { frames: 8, fps: 6, make: (view, mode, i, t) => {
  const p = stand(view, t), w = wave(t);
  p.face = mode === 'talk' ? (i % 4 < 2 ? 'smile' : 'calm') : i > 5 ? 'blink' : 'calm'; p.head = [w > 0.4 ? 1 : w < -0.4 ? -1 : 0, 0]; p.sway = w * 1.6;
  if (view === 'down') { p.handR = [-2.6 + w * 0.8, 2.6]; p.handL = [3.2, mode === 'talk' ? -1 : 1.4]; p.overL = p.overR = true; }
  else { p.handR = [7.4 + w * 0.6, 4.4]; p.handL = [6, mode === 'talk' ? -2 : 3]; p.overR = true; }
  const spec = body({ skin: 0, hair: 6, hairRamp: hairRamp(6), extra: blush, top: plainTop(reed, R.clothWhite, R.ice, { skirt: { ramp: reed, len: 5, trim: R.ice } }), bottom: boots(R.clothTeal) });
  spec.front = (b, q) => {
    const h = handPos(q);
    onto(b, (c) => flask(c, h.r[0], h.r[1] - 3, R.ice, 1 + (i % 4)));
    if (view === 'down' || mode === 'talk') {
      const x = h.l[0] + 0.5, y = h.l[1] - 6 + Math.round(wave(t, 0.25));
      onto(b, (c) => { ball(c, x, y, 2.6 + (i % 2) * 0.3, 2.8, R.water, { gloss: 1 }); setPx(c, Math.floor(x - 1), Math.floor(y - 1), M('cream')); });
      for (let k = 0; k < 3; k++) { const a = (t + k / 3) * Math.PI * 2; setPx(b, Math.round(x + Math.cos(a) * 5), Math.round(y + Math.sin(a) * 3), R.water[4]); }
    }
  };
  return { pose: p, spec };
} };

/* ───────────────────────── 예비: 보관인·대장장이 ───────────────────────── */

/** 보관인: 열쇠 꾸러미를 돌린다 */
const KEEPER: Npc = { frames: 8, fps: 8, make: (view, mode, i, t) => {
  const p = stand(view, t), a = t * Math.PI * 2;
  p.face = mode === 'talk' ? 'smile' : 'calm';
  if (view === 'down') { p.handR = [-3.4, 3]; p.handL = mode === 'talk' ? [4, 0] : [1, 6]; p.overR = true; } else { p.handR = [5, 3]; p.overR = true; }
  const spec = body({ skin: 2, hair: 4, hairRamp: hairRamp(5), extra: mustache(R.hairWhite), top: plainTop(R.clothGrey, R.gold, R.gold, { pauldron: R.darkIron }), bottom: BOTTOMS[3], wide: 1 });
  spec.front = (b, q) => { const h = handPos(q).r; onto(b, (c) => { const x = h[0] + Math.cos(a) * 4, y = h[1] + 2 + Math.sin(a) * 3; for (const [dx, dy] of [[0, 0], [2, 2], [-2, 2]]) { line(c, Math.round(h[0]), Math.round(h[1]), Math.round(x + dx), Math.round(y + dy), R.gold[3]); rect(c, Math.round(x + dx), Math.round(y + dy), 2, 3, R.gold[dx ? 2 : 4]); setPx(c, Math.round(x + dx) + 2, Math.round(y + dy) + 2, R.gold[3]); } }); };
  return { pose: p, spec };
} };
/** 대장장이: 모루에 망치질 */
const SMITH: Npc = { frames: 8, fps: 10, make: (view, mode, i, t) => {
  const p = stand(view, 0), up = mode === 'talk' ? 2 : [2, 5, 8, 9, 0, 0, 1, 1][i];
  p.hip = [0, up < 1 ? 1.6 : 0.6]; p.face = up < 1 ? 'grit' : mode === 'talk' && i % 4 < 2 ? 'smile' : 'calm'; p.head = [0, up < 1 ? 1 : 0];
  if (view === 'down') { p.handR = [0.6, 5 - up * 1.25]; p.handL = [-1, 6]; p.overR = up > 4; } else { p.handR = [5.4 - up * 1.1, 5 - up * 1.25]; p.handL = [6, 5]; p.overR = true; }
  const spec = body({ skin: 1, hair: 5, hairRamp: personHair(2), extra: all(beard(personHair(2), 3), headband(R.clothBlue)), top: plainTop(R.darkLeather, R.leather, R.gold, { sleeve: { ramp: R.darkLeather, len: 0.15 }, glove: R.leather }), bottom: boots(R.clothBlack, R.darkLeather), wide: 1, overTorso: apron(R.leather) });
  spec.front = (b, q) => {
    const h = handPos(q).r;
    onto(b, (c) => anvil(c, X(view, 18, 30), 34));
    onto(b, (c) => { const a = (up > 3 ? -100 : -10) * DEG, x = h[0] + Math.cos(a) * 7, y = h[1] + Math.sin(a) * 7; stick(c, h[0], h[1], x, y, 1, R.wood); block(c, Math.round(x) - 3, Math.round(y) - 2, 6, 6, 2, R.iron); });
    if (i === 4 && mode === 'idle') { const x = X(view, 26, 38); sparkle(b, x, 31, 2, R.fire[4]); for (const [dx, dy] of [[-5, -2], [5, -3], [-3, -6], [4, -7]]) setPx(b, x + dx, 31 + dy, M('lemon')); }
  };
  return { pose: p, spec };
} };

export const NPCS: Readonly<Record<string, Npc>> = { guide: GUIDE, merchant: MERCHANT, runekeeper: RUNEKEEPER, trainer: TRAINER, recorder: RECORDER, scholar: SCHOLAR, steward: STEWARD, apothecary: APOTHECARY, keeper: KEEPER, smith: SMITH };

/** NPC 스프라이트(48×48, 발 기준점 (24,42)). 왼쪽을 볼 때는 옆모습을 뒤집는다. */
export function npcSprite(id: string, view: 'down' | 'side' = 'down', mode: Mode = 'idle'): Sprite {
  const n = NPCS[id];
  if (!n) throw new Error(`모르는 NPC: ${id}`);
  return sprite(limitColors(Array.from({ length: n.frames }, (_, i) => { const { pose, spec } = n.make(view, mode, i, i / n.frames); return outline(renderRig(spec, pose).body); }), NPC_COLORS), { fps: n.fps, loop: true, ax: CX, ay: GROUND - 1 });
}

/* ───────────────────────── 마을 사람 ───────────────────────── */

const FOLK: readonly (readonly [Look, Extra | undefined])[] = [
  [{ skin: 1, hair: 2, hairColor: 1, top: 7, bottom: 4 }, strawHat()],
  [{ skin: 2, hair: 6, hairColor: 2, top: 2, bottom: 5 }, undefined],
  [{ skin: 0, hair: 3, hairColor: 4, top: 4, bottom: 2 }, glasses(R.iron)],
  [{ skin: 3, hair: 4, hairColor: 2, top: 6, bottom: 1 }, undefined],
  [{ skin: 1, hair: 1, hairColor: 3, top: 5, bottom: 0 }, undefined],
  [{ skin: 2, hair: 0, hairColor: 5, top: 2, bottom: 2 }, all(beard(R.hairWhite, 4, true), strawHat(R.sand, R.clothBlue, 2))],
  [{ skin: 0, hair: 7, hairColor: 7, top: 1, bottom: 4 }, blush],
  [{ skin: 3, hair: 5, hairColor: 6, top: 0, bottom: 5 }, headband(R.clothYellow)],
];
export const VILLAGER_COUNT = FOLK.length;
export function villagerSprite(i: number, anim: 'idle' | 'run', dir: Dir): Sprite {
  const [look, extra] = FOLK[((i % FOLK.length) + FOLK.length) % FOLK.length], spec = lookSpec(look);
  spec.head.extra = extra;
  return specSprite(spec, anim, dir, {}, NPC_COLORS);
}

export function registerNpcs(reg: ArtRegistry): void {
  for (const id of Object.keys(NPCS)) {
    reg.add(`npc/${id}`, () => npcSprite(id));
    reg.add(`npc/${id}/side`, () => npcSprite(id, 'side'));
    reg.add(`npc/${id}/talk`, () => npcSprite(id, 'down', 'talk'));
  }
  FOLK.forEach((_, i) => {
    reg.add(`npc/villager_${i}`, () => villagerSprite(i, 'idle', 'down'));
    for (const anim of ['idle', 'run'] as const) for (const dir of ['down', 'up', 'side'] as const) reg.add(`npc/villager_${i}/${anim}/${dir}`, () => villagerSprite(i, anim, dir));
  });
}
export const register = registerNpcs;
