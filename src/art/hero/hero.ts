// 영웅 스프라이트: 외모(Look)를 리그 옷차림으로 바꾸고 동작 프레임을 만든다.
import type { ActorAnim, Look, PixelBuf, Sprite } from '@/core/contracts';
import { blueOf, cloneBuf, flipX, getPx, greenOf, hairRamp, ink, M, MASTER, mix, outline, redOf, rotate, setPx, skinRamp, solid, toLch, type Ramp } from '../core';
import { sprite } from '../registry';
import { BOTTOMS, pickBottom, pickTop, TOPS } from './outfits';
import { HAIR_COUNT } from './heads';
import { ANIMS, LIE, poseOf, type Dir, type PoseOpts } from './poses';
import { drawLying, drawTuck } from './puppet';
import { CX, GROUND, renderRig, RIG, type BodySpec, type RigOut, type RigPose } from './rig';

const SKINS = [0, 1, 2, 3], HAIR_COLORS = [2, 1, 0, 3, 4, 5, 6, 7];
type MasterName = Parameters<typeof M>[0];
const ramp = (...names: MasterName[]): Ramp => Object.freeze(names.map((n) => M(n)));
/**
 * 사람 머리색 램프. 팔레트의 적갈(2)·빨강(4)은 토마토 적(빨강·주황)과 같은 색역이라 뒷모습이 호박·토마토로 읽힌다.
 * 적갈은 밝은 단을 주황에서 황갈로 내려 구리빛 밤색으로, 빨강은 주황빛을 빼고 와인·자주 쪽 적포도색으로 옮긴다.
 */
const HAIR_FIX: Readonly<Record<number, Ramp>> = {
  2: ramp('umber', 'brown1', 'brown2', 'gold1', 'brown4', 'skin3'),
  4: ramp('ink', 'umber', 'wine', 'red1', 'rose2', 'rose4'),
};
/** 팔레트 머리색 번호(HAIR_RAMPS)의 사람용 램프. NPC도 이것을 쓴다. */
export const personHair = (i: number): Ramp => HAIR_FIX[i] ?? hairRamp(i);
/** 외모 선택지의 가짓수(만들기 화면용). 값은 나머지로 돈다. */
export const LOOK_COUNTS = { skin: SKINS.length, hair: HAIR_COUNT, hairColor: HAIR_COLORS.length, top: TOPS.length, bottom: BOTTOMS.length } as const;
const pick = (list: readonly number[], n: number): number => list[((Math.floor(n) % list.length) + list.length) % list.length];

export function lookSpec(look: Look): BodySpec {
  const skin = skinRamp(pick(SKINS, look.skin));
  return { skin, head: { skin, hair: ((Math.floor(look.hair) % HAIR_COUNT) + HAIR_COUNT) % HAIR_COUNT, hairRamp: personHair(pick(HAIR_COLORS, look.hairColor)) }, top: pickTop(look.top), bottom: pickBottom(look.bottom) };
}
/** 콘셉트 그림의 주인공 */
export const DEFAULT_LOOK: Look = { skin: 0, hair: 0, hairColor: 0, top: 0, bottom: 0 };
export const lookKey = (l: Look): string => `${l.skin}.${l.hair}.${l.hairColor}.${l.top}.${l.bottom}`;

/** 자세 하나를 외곽선 없이 그린다(특수 자세·반전 포함). */
export function rigFrame(spec: BodySpec, p: RigPose, flip: boolean): RigOut {
  let out: RigOut;
  if (p.tuck !== undefined) out = drawTuck(spec, p.view, p.tuck);
  else if (p.lie) out = drawLying(spec, p.view, p.lie);
  else {
    out = renderRig(spec, p);
    if (p.roll !== undefined) { const [px, py, ox, oy] = p.pivot ?? LIE; out = { ...out, body: rotate(out.body, p.roll, { px, py, w: RIG, h: RIG, ox, oy }) }; }
  }
  if (flip) out = { body: flipX(out.body), hands: flipX(out.hands), shadow: out.shadow && { ...out.shadow, cx: RIG - out.shadow.cx } };
  return out;
}

const RIM = M('stone3');
/** 어두운 바닥에서 묻히지 않게 짙은 천의 가장자리 한 줄을 밝힌다(외곽선 바로 안쪽). outline 전에 부른다. */
export function rimDark(buf: PixelBuf): PixelBuf {
  const src = cloneBuf(buf);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      if (!solid(src, x, y)) continue;
      const open = !solid(src, x - 1, y) || !solid(src, x, y - 1) || !solid(src, x + 1, y) || !solid(src, x, y + 1);
      if (!open) continue;
      const c = getPx(src, x, y), l = redOf(c) * 0.3 + greenOf(c) * 0.55 + blueOf(c) * 0.15;
      if (l < 58) setPx(buf, x, y, mix(c, RIM, !solid(src, x - 1, y) || !solid(src, x, y - 1) ? 0.42 : 0.3));
    }
  return buf;
}
/** 사람 그림(영웅)의 색 수 상한 */
export const PERSON_COLORS = 32;
/** NPC·마을 사람의 색 수 상한: 피부·옷 중간색을 합쳐 영웅보다 단순하게(영웅이 먼저 읽힌다) */
export const NPC_COLORS = 24;
const MASTER_SET = new Set(Object.values(MASTER).map((c) => ink(c)));
const labCache = new Map<number, readonly [number, number, number]>();
const lab = (c: number): readonly [number, number, number] => {
  let v = labCache.get(c);
  if (!v) { const k = toLch(c); v = [k.l, k.c * Math.cos((k.h * Math.PI) / 180), k.c * Math.sin((k.h * Math.PI) / 180)]; labCache.set(c, v); }
  return v;
};
/**
 * 한 동작의 모든 프레임을 같은 팔레트로 묶는다. 반투명 픽셀은 불투명 한 색(알파 128 이상)이나 빈칸으로 정리하고(opaque),
 * 색이 cap을 넘으면 가장 비슷한 두 색 중 덜 쓰인 쪽(마스터 팔레트 밖 색을 먼저)을 다른 쪽으로 합친다.
 */
export function limitColors(frames: readonly PixelBuf[], cap = PERSON_COLORS, opaque = true): PixelBuf[] {
  const count = new Map<number, number>();
  for (const f of frames)
    for (let i = 0; i < f.data.length; i += 4) {
      let a = f.data[i + 3];
      if (a === 0) continue;
      if (a < 255) { if (!opaque) continue; a = a >= 128 ? 255 : 0; f.data[i + 3] = a; if (!a) { f.data[i] = f.data[i + 1] = f.data[i + 2] = 0; continue; } }
      const c = ((f.data[i] << 24) | (f.data[i + 1] << 16) | (f.data[i + 2] << 8) | 255) >>> 0;
      count.set(c, (count.get(c) ?? 0) + 1);
    }
  if (count.size <= cap) return [...frames];
  const map = new Map<number, number>(), live = [...count.keys()];
  while (live.length > cap) {
    let best = Infinity, bi = 0, bj = 1;
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) {
        const p = lab(live[i]), q = lab(live[j]), d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
        const cost = d * Math.sqrt(Math.min(count.get(live[i])!, count.get(live[j])!));
        if (cost < best) { best = cost; bi = i; bj = j; }
      }
    const a = live[bi], b = live[bj], ma = MASTER_SET.has(a), mb = MASTER_SET.has(b);
    // 남길 색: 마스터 색 > 많이 쓰인 색
    const keepA = ma !== mb ? ma : count.get(a)! >= count.get(b)!;
    const [keep, drop] = keepA ? [a, b] : [b, a];
    count.set(keep, count.get(keep)! + count.get(drop)!);
    map.set(drop, keep);
    for (const [k, v] of map) if (v === drop) map.set(k, keep);
    live.splice(keepA ? bj : bi, 1);
  }
  for (const f of frames)
    for (let i = 0; i < f.data.length; i += 4) {
      if (f.data[i + 3] !== 255) continue;
      const c = ((f.data[i] << 24) | (f.data[i + 1] << 16) | (f.data[i + 2] << 8) | 255) >>> 0, to = map.get(c);
      if (to !== undefined) { f.data[i] = to >>> 24; f.data[i + 1] = (to >>> 16) & 255; f.data[i + 2] = (to >>> 8) & 255; }
    }
  return [...frames];
}
/** 외곽선·림까지 마친 한 장. 바닥 그림자는 굽지 않는다(렌더러가 발밑에 하나만 깐다) */
export const finishFrame = (out: RigOut): PixelBuf => outline(rimDark(out.body));
export function specSprite(spec: BodySpec, anim: ActorAnim, dir: Dir, o: PoseOpts = {}, cap = PERSON_COLORS): Sprite {
  const def = ANIMS[anim];
  return sprite(limitColors(Array.from({ length: def.n }, (_, i) => { const { p, flip } = poseOf(anim, dir, i, o); return finishFrame(rigFrame(spec, p, flip)); }), cap), { fps: def.fps, loop: def.loop, ax: CX, ay: GROUND - 1 });
}
/** 맨몸 스프라이트(무기는 렌더러가 heroAnchors로 붙인다). 48×48, 발 기준점 (24,42). */
export const heroSprite = (look: Look, anim: ActorAnim, dir: Dir, o: PoseOpts = {}): Sprite => specSprite(lookSpec(look), anim, dir, o);
