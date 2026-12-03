// 보스 골격: 적 골격을 큰 몸으로 쓰고, 보스 동작 자세·가시 덩굴 팔·망토·불기둥 같은 큰 부품과 죽음 장면을 더한다.
import {
  ink, mix, rotate, flipX, ball, blit, bounds, boxed, cloneBuf, createBuf, form, getPx, hash2, M, noteRamp, outline, paint, poly, RAMPS, rampFrom, rect, rimLight, setPx, shade, shape, solid, sparkle, stepTones, T, tube, tubeCurve, bezier,
  type Ink, type PixelBuf, type Pt, type Ramp, type Shape,
} from '@/art/core';
import { wave } from '@/art/registry';
import { leaf, mouthGeom, REST, Rig, sepal, setIf, spike, strokeShape, type CrownOpts, type Gut, type Part, type Pose, type Species } from '../enemies/rig';
import { bossEyeOf, bossInksOf, drawBossEyes, type BossEye, type EyeInks, type EyeSlots } from './faces';
import { juiceRamp } from '../enemies/gore';

export const BOSS_ANIMS = ['idle', 'move', 'windup', 'attackA', 'attackB', 'special', 'hurt', 'enrage', 'death'] as const;
export type BossAnimName = (typeof BOSS_ANIMS)[number];
export const BOSS_INFO: Readonly<Record<BossAnimName, { n: number; fps: number; loop: boolean }>> = {
  idle: { n: 6, fps: 7, loop: true }, move: { n: 6, fps: 9, loop: true }, windup: { n: 4, fps: 8, loop: false }, attackA: { n: 5, fps: 12, loop: false }, attackB: { n: 5, fps: 12, loop: false },
  special: { n: 6, fps: 10, loop: false }, hurt: { n: 2, fps: 8, loop: false }, enrage: { n: 6, fps: 9, loop: false }, death: { n: 8, fps: 8, loop: false },
};

/** 자세 표. 손·발 이동은 몸 크기(u) 배율이라 작은 값으로 적는다. */
const TABLE: Readonly<Record<BossAnimName, readonly Part[]>> = {
  idle: [
    { k: 0.0, sway: 0 },
    { k: 0.025, sway: 0.5, lead: [0, 0.5], off: [0, 0.4], prop: 0.03 },
    { k: 0.05, sway: 0.8, lead: [0, 1], off: [0, 0.9], prop: 0.06 },
    { k: 0.03, sway: 0.3, lead: [0, 0.5], off: [0, 0.6], prop: 0.03 },
    { k: -0.005, sway: -0.4, lead: [0.2, -0.3], off: [-0.2, -0.2], prop: -0.02 },
    { k: -0.03, sway: -0.8, lead: [0.4, -0.8], off: [-0.4, -0.7], prop: -0.05 },
  ],
  move: [
    { k: 0.06, lean: 2, feet: [-2, 0, 3, 0], lead: [-1, 0.6], off: [1, 0.6], sway: 0.8, prop: 0.05 },
    { k: 0.0, dy: -2, lean: 4, feet: [-2, 0.6, 1.5, 0], lead: [-1, 0], off: [1.2, -0.6], sway: 0.1, prop: 0 },
    { k: -0.04, dy: -4, lean: 4, feet: [0, 1.6, -0.5, 0], lead: [0, -0.8], off: [0, -1], sway: -0.7, prop: -0.08 },
    { k: 0.06, lean: 2, feet: [3, 0, -2, 0], lead: [1, 0.6], off: [-1, 0.6], sway: 0.8, prop: 0.05 },
    { k: 0.0, dy: -2, lean: 4, feet: [1.5, 0, -2, 0.6], lead: [1.2, -0.6], off: [-1, 0], sway: 0.1, prop: 0 },
    { k: -0.04, dy: -4, lean: 4, feet: [-0.5, 0, 0, 1.6], lead: [0, -0.8], off: [0, -1], sway: -0.7, prop: -0.08 },
  ],
  // 예고: 웅크려 몸을 뒤로 젖히고 두 팔을 머리 위로 치켜든다. 마지막 두 프레임은 부풀어 실루엣이 한 단계 커진다
  windup: [
    { k: 0.1, dx: -1, lean: -3, lead: [-1, -4], off: [-0.6, -2.4], prop: -0.3, mouth: 0.35, eyes: 'squint', power: 0.2, feet: [-0.5, 0, 0.5, 0] },
    { k: 0.18, dx: -3, lean: -8, eyes: 'glare', lead: [-2.6, -10], off: [-1.6, -7], prop: -0.7, mouth: 0.6, power: 0.5, sway: 0.6, feet: [-1, 0, 1.4, 0] },
    { k: 0.2, grow: 1.04, dx: -5, lean: -11, eyes: 'glare', lead: [-3.6, -13.5], off: [-2.4, -10], prop: -1, mouth: 0.85, power: 0.85, sway: 1, feet: [-1.6, 0, 2, 0] },
    { k: 0.22, grow: 1.06, dx: -6, lean: -12, eyes: 'glare', lead: [-4, -14.5], off: [-2.8, -11], prop: -1.1, mouth: 1, power: 1, sway: 1, feet: [-2, 0, 2.2, 0] },
  ],
  // 앞손을 뒤로 크게 뺐다가(2) 몸을 앞으로 기울이며 바닥에 내리찍고(3) 되돌아온다(4·5)
  attackA: [
    { k: 0.06, dx: -2, lean: -3, lead: [-1, -7], off: [0.6, -1], prop: -0.5, mouth: 0.6, eyes: 'glare', power: 0.7, sway: 0.4 },
    { k: 0.11, dx: -6, lean: -9, lead: [-5, -16], off: [1.6, -2], prop: -1.2, mouth: 0.85, eyes: 'glare', power: 1, sway: 1, feet: [-1, 0, 1, 0.6] },
    { k: 0.17, dx: 6, dy: 1, lean: 6, lead: [5, 8], off: [-1.6, 1], prop: 1.72, mouth: 1, eyes: 'squint', sway: -1, feet: [-2, 0, 3, 0] },
    { k: 0.08, dx: 4, lean: 4, lead: [4, 6], off: [-1, 0.6], prop: 1.6, mouth: 0.6, sway: 0.6, feet: [-1, 0, 2, 0] },
    { k: 0.02, dx: 1, lean: 1, lead: [1, 1.5], off: [0, 0.4], prop: 0.6, mouth: 0.2 },
  ],
  // 두 손을 앞으로 뻗어 뱉거나 쏜다
  // 웅크려 숨을 들이켰다가(1) 몸을 앞으로 길게 뻗으며 두 손을 내밀고 과즙을 뱉는다(2·3)
  attackB: [
    { k: 0.16, dx: -4, lean: -8, lead: [-2, -5], off: [-1.6, -4], prop: -0.5, mouth: 0.75, eyes: 'glare', power: 1, feet: [-1, 0, 1.6, 0] },
    { k: -0.16, dx: 6, dy: -3, lean: 11, lead: [6, -3], off: [6.5, -2.2], prop: 0.7, mouth: 1, sway: -1, power: 1, feet: [-3, 0, 3.4, 1] },
    { k: -0.08, dx: 8, dy: -1, lean: 12, lead: [7, -1.6], off: [7.4, -0.8], prop: 0.85, mouth: 1, eyes: 'glare', sway: -0.8, power: 0.8, feet: [-4, 0, 4, 0] },
    { k: 0.12, dx: 5, lean: 5, lead: [3, 0.4], off: [2.6, 0.6], prop: 0.45, mouth: 0.6, sway: 0.6, power: 0.3, feet: [-2, 0, 2.4, 0] },
    { k: 0.03, dx: 1, lean: 1, lead: [0.5, 0.4], off: [0.3, 0.3], prop: 0.1, mouth: 0.1, sway: 0.2 },
  ],
  // 온몸으로 모았다가 터뜨린다
  // 납작 웅크렸다가(1·2) 두 팔을 벌리고 높이 솟구쳐(3·4) 내려앉으며 땅을 울린다(5: 충격 고리)
  special: [
    { k: 0.18, lean: 0, lead: [-1.4, 2], off: [1.4, 2], eyes: 'squint', mouth: 0.15, power: 0.3, prop: 0, feet: [-1, 0, 1, 0] },
    { k: 0.3, grow: 1.02, lead: [-2.4, 3], off: [2.4, 3], eyes: 'glare', mouth: 0.3, power: 0.7, sway: 0.8, prop: 0.05, feet: [-2, 0, 2, 0] },
    { k: -0.2, dy: -13, lead: [3, -12], off: [-3, -12], eyes: 'glare', mouth: 1, power: 1, sway: -1, feet: [0, 1.4, 0, 2], prop: -0.2 },
    { k: -0.1, dy: -11, lead: [4, -10], off: [-4, -10], eyes: 'glare', mouth: 1, power: 1, sway: -0.6, feet: [0, 1, 0, 1.4], prop: -0.25 },
    { k: 0.3, dy: 1, lead: [4.6, 3], off: [-4.6, 3], eyes: 'squint', mouth: 0.9, power: 0.6, sway: 1, prop: 0.3, feet: [-2.4, 0, 2.4, 0] },
    { k: 0.04, lead: [0.6, 0.6], off: [-0.6, 0.6], mouth: 0.2, power: 0.1, sway: 0.2 },
  ],
  hurt: [
    { k: 0.09, dx: -5, lean: -7, lead: [1, -3], off: [-1, -3], eyes: 'shut', mouth: 0.8, sway: -1, prop: -0.3, feet: [-0.6, 0, 1, 0] },
    { k: -0.03, dx: -3, lean: -4, lead: [0.6, -1.4], off: [-0.6, -1.4], eyes: 'shut', mouth: 0.5, sway: 0.6, prop: -0.15 },
  ],
  enrage: [
    { k: 0.1, lead: [-1, 1], off: [1, 1], eyes: 'squint', mouth: 0.05, power: 0.2 },
    { k: 0.15, dx: 1, lead: [-1.4, 1.4], off: [1.4, 1.4], eyes: 'squint', mouth: 0.1, power: 0.5, sway: 0.8 },
    { k: -0.07, dy: -3, lead: [1.6, -5], off: [-1.6, -5], eyes: 'glare', mouth: 0.8, power: 0.8, sway: -1 },
    { k: -0.03, dy: -1, dx: 1, lead: [2.4, -4.4], off: [-2.4, -4.4], eyes: 'glare', mouth: 1, power: 1, sway: -0.7 },
    { k: 0.0, dx: -1, lead: [2.4, -4], off: [-2.4, -4], eyes: 'glare', mouth: 1, power: 1, sway: 0.8 },
    { k: 0.05, lead: [1, -0.6], off: [-1, -0.6], eyes: 'glare', mouth: 0.5, power: 0.7, sway: 0.3 },
  ],
  // 맞고 젖혔다가(1) 휘청이고(2) 부풀어(3) 몸이 찢어져 터지고(4·5) 얼룩과 껍질만 남는다(6~8).
  // 최후까지 노려본다: 놀란 흰 눈·감은 눈 대신 눈빛이 깜박이며 꺼지고(Boss.dying), 입 안의 빛은 오히려 새어 흘러내린다
  death: [
    { k: 0.1, dx: -4, lean: -6, lead: [1, -4], off: [-1, -4], eyes: 'glare', mouth: 1, sway: -1 },
    { k: 0.04, dx: 3, lean: 4, lead: [-1, -3], off: [1, -5], eyes: 'squint', mouth: 0.9, sway: 1 },
    { k: -0.04, grow: 1.08, lead: [1.4, -5], off: [-1.4, -5], eyes: 'glare', mouth: 0.7, power: 0.6, sway: -0.6 },
    { k: -0.06, grow: 1.12, lead: [2, -6], off: [-2, -6], eyes: 'squint', mouth: 0.9, power: 1, sway: -1 },
    { k: -0.06, grow: 1.12, lead: [2, -6], off: [-2, -6], eyes: 'shut', mouth: 0.9, power: 1, sway: 1 },
    { k: 0.3, grow: 0.9, eyes: 'shut', mouth: 0.4 },
    { k: 0.5, grow: 0.85, eyes: 'shut', mouth: 0.3 },
    { k: 0.7, grow: 0.8, eyes: 'shut', mouth: 0.2 },
  ],
};

/**
 * 보스마다 다른 근접 공격(attackA) 동선. 3프레임째(i=2)가 맞는 순간이고, 모두 몸을 앞으로 크게 기울이며 뒷발을 들어 체중을 싣는다.
 * slam 내려찍기 · sweep 옆으로 휘감아 후려치기 · dash 어깨로 돌진 · throw 소품 던지기 · spin 한 바퀴 돌며 후려치기(2프레임째는 등을 돌린 거울 자세)
 */
export type BossStrike = 'slam' | 'sweep' | 'dash' | 'throw' | 'spin';
const STRIKES: Readonly<Record<BossStrike, readonly Part[]>> = {
  slam: [
    { k: 0.06, dx: -2, lean: -3, lead: [-1, -7], off: [0.6, -1], prop: -0.5, mouth: 0.6, eyes: 'glare', power: 0.7, sway: 0.4 },
    { k: 0.11, dx: -6, lean: -9, lead: [-5, -16], off: [1.6, -2], prop: -1.2, mouth: 0.85, eyes: 'glare', power: 1, sway: 1, feet: [-1, 0, 1, 0.6] },
    { k: 0.17, dx: 7, dy: 1, lean: 11, lead: [6, 8], off: [-1.6, 1], prop: 1.72, mouth: 1, eyes: 'squint', sway: -1, feet: [-4, 2.6, 3, 0] },
    { k: 0.08, dx: 5, lean: 6, lead: [5, 6], off: [-1, 0.6], prop: 1.6, mouth: 0.6, sway: 0.6, feet: [-2, 0.6, 2, 0] },
    { k: 0.02, dx: 1, lean: 1, lead: [1, 1.5], off: [0, 0.4], prop: 0.6, mouth: 0.2 },
  ],
  sweep: [
    { k: 0.05, dx: -2, lean: -2, lead: [-6, -2], off: [2, -1], prop: -1, mouth: 0.5, eyes: 'glare', power: 0.6, sway: 0.6, feet: [-1, 0, 1, 0] },
    { k: 0.1, dx: -5, lean: -6, lead: [-11, -4], off: [3, -2], prop: -1.4, mouth: 0.8, eyes: 'glare', power: 1, sway: 1, feet: [-1.5, 0, 1.5, 0.8] },
    { k: -0.04, dx: 6, lean: 10, lead: [11, 0], off: [-4, 0], prop: 1.45, mouth: 1, eyes: 'squint', sway: -1, feet: [-4, 2.6, 3.4, 0] },
    { k: 0.06, dx: 4, lean: 5, lead: [9, 3], off: [-2, 1], prop: 1.6, mouth: 0.6, sway: 0.6, feet: [-1.5, 0.6, 2, 0] },
    { k: 0.02, dx: 1, lean: 1, lead: [2, 1], prop: 0.5, mouth: 0.2 },
  ],
  dash: [
    { k: 0.2, dx: -4, lean: 2, lead: [-3, 1], off: [-2, 1], prop: -0.3, mouth: 0.5, eyes: 'glare', power: 0.7, feet: [-3, 0, 1, 0] },
    { k: 0.27, dx: -7, lean: 4, lead: [-5, 2], off: [-4, 2], prop: 0.2, mouth: 0.7, eyes: 'glare', power: 1, sway: 1, feet: [-4, 0, 1, 1] },
    { k: -0.1, dx: 12, dy: -1, lean: 11, lead: [-3, -1], off: [-5, -1], prop: 1.4, mouth: 1, eyes: 'glare', sway: -1, feet: [-5, 2.8, 4, 0] },
    { k: 0.14, dx: 10, lean: 6, lead: [4, 2], off: [-2, 2], prop: 1.1, mouth: 0.6, eyes: 'squint', sway: 0.7, feet: [-2, 0.6, 3, 0] },
    { k: 0.03, dx: 3, lean: 1, lead: [1, 1], prop: 0.3, mouth: 0.2 },
  ],
  throw: [
    { k: 0.07, dx: -2, lean: -3, lead: [-3, -8], off: [1, -1], prop: -0.6, mouth: 0.5, eyes: 'glare', power: 0.6 },
    { k: 0.12, dx: -5, lean: -8, lead: [-6, -15], off: [2, 0], prop: -1.2, mouth: 0.8, eyes: 'glare', power: 1, sway: 1, feet: [-1, 0, 1, 0.6] },
    { k: -0.08, dx: 6, dy: -1, lean: 11, lead: [9, -6], off: [-3, 1], prop: 1.2, mouth: 1, eyes: 'squint', sway: -1, feet: [-4, 2.6, 3, 0] },
    { k: 0.06, dx: 4, lean: 5, lead: [7, 3], off: [-2, 1], prop: 1.5, mouth: 0.6, sway: 0.5, feet: [-1.5, 0.6, 2, 0] },
    { k: 0.02, dx: 1, lean: 1, lead: [1, 1], prop: 0.4, mouth: 0.2 },
  ],
  spin: [
    { k: 0.1, dx: -2, lean: -3, lead: [-4, -3], off: [3, -3], prop: -0.6, mouth: 0.5, eyes: 'glare', power: 0.7, sway: 0.5, feet: [-1, 0, 1, 0] },
    { k: 0.02, lean: 3, lead: [8, -3], off: [-8, -3], prop: 0.3, mouth: 0.8, eyes: 'glare', power: 1, sway: -1, feet: [-2, 1.5, 2, 0] },
    { k: -0.04, dx: 5, lean: 10, lead: [10, -1], off: [-9, -1], prop: 1.3, mouth: 1, eyes: 'squint', sway: 1, feet: [-4, 2.6, 3, 0] },
    { k: 0.1, dx: 3, lean: 5, lead: [6, 2], off: [-5, 2], prop: 1.5, mouth: 0.6, sway: 0.5, feet: [-1.5, 0.6, 2, 0] },
    { k: 0.02, dx: 1, lean: 1, lead: [1, 1], prop: 0.4, mouth: 0.2 },
  ],
};

export function bossPose(anim: BossAnimName, i: number, float: boolean, strike: BossStrike = 'slam'): Pose {
  const info = BOSS_INFO[anim], t = info.loop ? i / info.n : i / (info.n - 1);
  let p: Pose = { ...REST, ...(anim === 'attackA' ? STRIKES[strike] : TABLE[anim])[i], anim, i, t };
  if (float && anim === 'idle') p = { ...p, k: p.k * 0.5, dy: Math.round(wave(t) * 2), flap: wave(t) };
  if (float && anim === 'move') p = { ...p, k: wave(t, 0.2) * 0.02, dy: Math.round(wave(t) * 3) - 2, lean: 6, feet: [0, 0, 0, 0], flap: wave(t), sway: wave(t, 0.15), lead: [-0.4, wave(t) * 0.5], off: [-0.4, wave(t, 0.4) * 0.5] };

  return p;
}

/** 보스 정의. 적과 같은 골격을 쓴다. */
export interface BossArt extends Omit<Species, 'draw' | 'style' | 'gut'> {
  gut: Gut; draw(r: Boss): void; /** 죽은 뒤 남는 웅덩이 색 */ juice: string;
  /** 근접 공격 동선(기본 내려찍기) */ strike?: BossStrike;
  /** 등 뒤 가시 덩굴 촉수 수(기본 0: 보스 셋 중 하나만 쓴다)와 덩굴 램프 */ vines?: number; vineRamp?: Ramp;
}
/** 보스 몸의 기본 램프: 모든 보스는 붉은 토마토다. 전장 색은 옷과 소품, 균열로만 입힌다 */
export const kingBody = (hex = '#c8242c'): Ramp => rampFrom(hex, 6, { sat: 1.05 });
const THORN_VINE = rampFrom('#3f6e2c');

export class Boss extends Rig {
  readonly seed: number;
  constructor(readonly art: BossArt, pose: Pose) { super(art as unknown as Species, pose); this.seed = art.id.charCodeAt(art.id.length - 1); }
  /** 마지막으로 그린 앞손 위치(내리찍기의 바닥 균열 자리) */
  leadHand: Pt | null = null;
  /** 무너지는 중인가(장식을 낮게 그린다) */
  get fallen(): boolean { return this.p.anim === 'death' && this.p.i >= 4; }
  /** 죽음 1~4프레임에서 눈빛이 꺼진 정도(0 그대로 ~ 1 꺼짐). 마지막에 한 번 되살아났다 꺼진다 */
  get dying(): number { return this.p.anim === 'death' && this.p.i < 4 ? [0.12, 0.5, 0.3, 0.82][this.p.i] : 0; }
  /** 꺼져 가는 눈빛 색: 검붉은 숯빛으로 식는다 */
  dim(c: Ink): number { const k = this.dying; return k ? mix(ink(c), ink(M('rust')), k) : ink(c); }
  /** 입에서 흘러내리는 빛줄기 끝(분노의 용암 방울이 여기서 떨어진다) */
  readonly drips: Pt[] = [];
  /** 보스 등급의 얼굴: 눈 속을 주황 불빛으로 채운다(잭오랜턴) */
  /** 이 보스의 눈 모양과 눈빛(faces.ts). 초상도 같은 값을 쓴다 */
  get eyeKind(): BossEye { return bossEyeOf(this.art.id); }
  get eyeInks(): EyeInks { return bossInksOf(this.art.id); }
  /** 두 눈 자리: Rig.eyes와 같은 배치이고 큰 눈은 한 칸 키운다 */
  eyeSlots(o: { w: number; h: number; gap?: number; y?: number; x?: number; far?: number }): EyeSlots {
    const big = o.w >= 9 ? 1 : 0;
    let w = o.w + big, h = o.h + big;
    if (this.p.eyes === 'wide') { w += w >= 5 ? 1 : 0; h += h >= 6 ? 2 : 1; }
    const gap = o.gap ?? 3, cx = this.fx + (o.x ?? 0), cy = this.fy + (o.y ?? -2);
    return { lx: cx - Math.ceil(gap / 2) - w, rx: cx + Math.floor(gap / 2), y: Math.round(cy - h / 2), w, h, far: Math.max(2, w - (o.far ?? (w >= 5 ? 1 : 0))) };
  }
  /** 보스 등급의 얼굴: 보스마다 다른 눈 모양(BOSS_EYES)과 눈빛. 속에서 빛나는 잭오랜턴 눈은 모두 같다 */
  override eyes(b: PixelBuf, o: Parameters<Rig['eyes']>[1]): void {
    const F = RAMPS.fire, at = this.eyeSlots(o), I = this.eyeInks, v = this.eyeKind;
    drawBossEyes(b, at, v, this.p.eyes, { line: o.line ?? this.s.body[0], inks: I, brow: Math.max(1, (o.brow ?? 3) / 1.5), ...(o.browInk !== undefined ? { browInk: o.browInk } : {}), dim: (c) => this.dim(c), on: b }, o);
    // 분노: 눈 속 빛이 아래 눈꺼풀을 넘어 2~3픽셀 녹아 흐른다(몸 위에만). 흉터로 감긴 눈은 흐르지 않는다
    if (this.p.anim === 'enrage' && this.p.power > 0.4 && this.p.eyes !== 'shut') {
      const bot = at.y + at.h, L = 2 + Math.round(this.p.power) + (this.p.i % 2), hot = ink(v === 'hollow' ? I.pupil ?? M('blue4') : I.glow), mid = ink(I.shade);
      for (const x of v === 'scar' ? [at.lx + Math.round(at.w * 0.55)] : [at.lx + Math.round(at.w * 0.55), at.rx + Math.round(at.far * 0.4)]) for (let j = 0; j <= L; j++) { setIf(b, x, bot + j, j === L ? F[2] : j < L * 0.5 ? hot : mid); if (j < L - 1) setIf(b, x + 1, bot + j, mid); }
    }
  }
  /** 입 속은 불빛으로 채우고, 아랫입술 아래로 빛이 녹아 흘러내린다 */
  override mouth(b: PixelBuf, o: Parameters<Rig['mouth']>[1]): void {
    const F = RAMPS.fire;
    // 보스 입은 일반 적보다 크게 찢어진다
    // 이는 짧게, 입은 높게 벌려 속의 불빛이 넓게 보이게 한다
    o = { ...o, w: o.w * 1.12, rest: (o.rest ?? 2) * 1.3, open: (o.open ?? 7) * 1.1, bite: (o.bite ?? 3) * 0.62 };
    super.mouth(b, { ...o, ember: F, tongue: 0 });
    const { w, h, curve } = mouthGeom(this.p, o), cx = this.fx + (o.x ?? 0) + 0.5, y = this.fy + (o.y ?? 4);
    const step = (this.p.i + (this.p.anim === 'idle' ? 0 : 1)) % 3;
    for (const [q, u, len] of [[0, -0.42, 4], [1, 0.08, 7], [2, 0.38, 3]] as const) {
      const x = Math.round(cx + u * w * 0.5), bot = Math.round(y + curve * (0.5 - u * u * 0.25) + h * Math.max(0, 1 - u * u * 0.25) ** 0.55 + 1.5);
      // 분노와 죽음에서는 빛이 더 길게 녹아 흐른다
      const extra = this.p.anim === 'enrage' ? 3 * this.p.power : this.p.anim === 'death' ? 2 + this.p.i * 1.5 : 0;
      const L = Math.round((len + ((step + q) % 3) * 1.5) * Math.min(1.4, this.u / 2.4) + extra), wd = q === 1 ? 2 : 1;
      for (let j = 0; j < L; j++) for (let d = 0; d < wd; d++) { const X = x + d, Y = bot + j; if (getPx(b, X, Y)) setPx(b, X, Y, j < L * 0.34 ? F[5] : j < L * 0.7 ? F[4] : F[3]); }
      if (getPx(b, x, bot + L)) setPx(b, x, bot + L, F[2]);
      let e = L; while (e > 0 && !getPx(b, x, bot + e)) e--;
      this.drips.push([x, bot + e]);
    }
  }

  /** 가시 덩굴 팔과 갈퀴 손. 손 위치를 돌려준다. */
  vineArm(side: 'lead' | 'off', o: { ramp?: Ramp; w?: number; reach?: number; y?: number; thorns?: boolean; claw?: Ramp | null; fist?: number; from?: Pt; leaves?: boolean; drop?: number } = {}): [number, number] {
    const k = side === 'lead' ? 1 : -1, ramp = o.ramp ?? this.s.limb, u = this.u, w = (o.w ?? 3.6) * u, d = side === 'lead' ? this.p.lead : this.p.off;
    const [sx, sy] = o.from ?? this.at(k * 0.98, side === 'lead' ? 0.24 : 0.12), [bx, by] = this.at(k, 0.2), reach = (o.reach ?? 6) * u;
    const hx = bx + k * reach + d[0] * u, hy = Math.min(this.ground - (o.fist ?? 3) * u * 0.7, by + (o.y ?? 4) * u + d[1] * u);
    // 어깨에서 위로 솟았다가 내려오는 팔꿈치
    const ex = (sx + hx) / 2 + k * (o.drop ?? 2.2) * u, ey = Math.min(sy, hy) - (side === 'lead' ? 2 : 2.6) * u - Math.max(0, hy - sy) * 0.15;
    const bias = side === 'off' ? -0.07 : 0;
    this.part((b) => {
      tubeCurve(b, [[sx, sy], [ex, ey], [hx, hy]], w * 1.05, w * 0.82, ramp, { gloss: 0, bias }, 18);
      const pts = bezier([[sx, sy], [ex, ey], [hx, hy]], 18);
      // 감긴 덩굴 줄무늬
      for (let q = 3; q < 17; q += 3) { const [px, py] = pts[q], [nx, ny] = pts[q + 1], a = Math.atan2(ny - py, nx - px); paint(b, strokeShape([[px - Math.sin(a) * w * 0.5 - Math.cos(a), py + Math.cos(a) * w * 0.5], [px + Math.cos(a) * 2, py + Math.sin(a) * 2], [px + Math.sin(a) * w * 0.5 + Math.cos(a) * 2, py - Math.cos(a) * w * 0.5]], 1.2, 1.2), ramp[2], { mode: 'atop' }); }
      if (o.thorns ?? true) for (let q = 2; q < 17; q += 3) { const [px, py] = pts[q], [nx, ny] = pts[q + 1], a = Math.atan2(ny - py, nx - px) - Math.PI / 2 * k, sgn = q % 2 ? 1 : -1; spike(b, px + Math.cos(a) * w * 0.38 * sgn, py + Math.sin(a) * w * 0.38 * sgn, sgn > 0 ? a : a + Math.PI, 3.6 + u * 0.6, 3.4, o.claw ?? this.s.leaf); }
      if (o.leaves) { const [px, py] = pts[9]; leaf(b, [px, py - w * 0.3], -1.2 * k + (k < 0 ? Math.PI : 0) - 0.2, 9, 5, 0.5 * k, this.s.leaf); }
    });
    const fr = (o.fist ?? 3) * u;
    if (fr > 0) this.part((b) => {
      ball(b, hx, hy, fr, fr * 0.92, ramp, { gloss: 0, bias: bias + 0.04 });
      if (o.claw !== null) for (let q = 0; q < 3; q++) { const a = (k > 0 ? 0.2 : Math.PI - 0.2) + k * (q * 0.62 - 0.1 + (hy > this.cy ? 0.5 : 0)); spike(b, hx + Math.cos(a) * fr * 0.62, hy + Math.sin(a) * fr * 0.62, a + k * 0.25, fr * 1.15, fr * 0.72, o.claw ?? this.s.leaf); }
      for (let q = 0; q < 2; q++) { const x = Math.round(hx - fr * 0.2 + q * fr * 0.5), y = Math.round(hy + fr * 0.1); setIf(b, x, y, ramp[1]); setIf(b, x, y + 1, ramp[1]); }
    });
    if (side === 'lead') this.leadHand = [hx, hy];
    return [hx, hy];
  }
  /** 큰 발. 떠 있는 보스는 발이 없다 */
  bigFeet(o: { ramp?: Ramp; kind?: 'boot' | 'claw' | 'root'; spread?: number } = {}): void {
    if (this.s.float) return;
    const ramp = o.ramp ?? this.s.limb, sp = (o.spread ?? 0.5) * this.s.rx;
    for (const i of [0, 1] as const) {
      const k = i ? 1 : -1, x = this.cx - this.p.dx * 0.6 + k * sp + this.p.feet[i * 2] * this.u * 0.8 + 1, y = this.ground - this.p.feet[i * 2 + 1] * this.u + Math.min(0, this.p.dy * 0.4);
      this.part((b) => {
        tube(b, this.cx + k * sp * 0.9, this.bot - 8, x, y - 5, 6, 5.4, ramp, { gloss: 0, bias: i ? 0 : -0.1 });
        if (o.kind === 'root') { for (const a of [2.7, 2.1, 1.4, 0.8, 0.35]) tubeCurve(b, [[x, y - 6], [x + Math.cos(a) * 7, y - 3], [x + Math.cos(a) * 13, y - 0.5 - Math.abs(Math.cos(a)) * 0.6]], 5, 1.6, ramp, { gloss: 0, bias: i ? 0 : -0.08 }, 6); return; }
        shade(b, shape.and(shape.union(shape.ellipse(x + 2, y - 4, 9.4, 5), shape.ellipse(x - 2, y - 5, 7, 5.4)), shape.rect(0, 0, 999, y)), ramp, form.sphere(x, y - 5, 10.5, 7), { gloss: 0, bias: i ? 0.03 : -0.08 });
        if (o.kind === 'claw') for (const dx of [-3, 3, 9]) spike(b, x + dx, y - 3, 0.5, 6, 4, RAMPS.bone);
        else { paint(b, shape.and(shape.ellipse(x + 2, y - 4, 9.4, 5), shape.rect(0, y - 2, 999, 2)), ramp[1], { mode: 'atop' }); }
      });
    }
  }
  /** 뒤로 늘어진 망토. 바닥을 끈다 */
  cape(ramp: Ramp, o: { w?: number; lining?: Ramp; hem?: Ramp; top?: number; tatter?: number; trail?: number } = {}): void {
    const w = (o.w ?? 1.25) * this.s.rx, top = this.at(0, o.top ?? -0.35)[1], g = this.ground, trail = (this.p.anim === 'move' ? 10 : 3) + (o.trail ?? 0) + this.p.dx * 0.4, sw = this.p.sway * 3, cx = this.cx;
    this.part((b) => {
      const pts: Pt[] = [[cx - this.rx * 0.8, top], [cx - w, top + (g - top) * 0.45], [cx - w - trail - sw, g - 3]];
      const n = 9, x0 = cx - w - trail - sw, x1 = cx + w * 0.96 - sw * 0.5;
      for (let i = 1; i < n; i++) pts.push([x0 + ((x1 - x0) * i) / n, g - (i % 2 ? 0 : o.tatter ?? 3)]);
      pts.push([x1, g - 3], [cx + w * 0.95, top + (g - top) * 0.45], [cx + this.rx * 0.8, top]);
      const s = shape.poly(pts);
      shade(b, s, ramp, (x, y) => 0.5 - (x - cx) / (w * 2.6) + Math.sin((x - cx) * 0.22 + (y - top) * 0.03) * 0.17 - ((y - top) / (g - top)) * 0.1, { gloss: 0 });
      if (o.hem) paint(b, shape.and(s, boxed((x, y) => y > g - 7 - Math.sin(x * 0.5) * 1, 0, 0, b.w, b.h)), (px, py) => o.hem![py > g - 4 ? 3 : (px * 7 + py * 3) % 13 === 0 ? 1 : 5], { mode: 'atop' });
    });
  }
  /** 목 뒤로 솟은 깃 */
  collar(ramp: Ramp, lining: Ramp, h = 14): void {
    const { cx } = this, [, y] = this.at(0, -0.2), L = this.p.lean * 0.6;
    this.part((b) => { const s = shape.poly([[cx - this.rx * 0.7, y + 18], [cx - this.rx * 1.16, y], [cx - this.rx * 1.34 + L, y - h - 8], [cx - this.rx * 0.8 + L, y - h + 4], [cx + L, y - h * 0.2], [cx + this.rx * 0.8 + L, y - h + 4], [cx + this.rx * 1.34 + L, y - h - 8], [cx + this.rx * 1.16, y], [cx + this.rx * 0.7, y + 18]]); paint(b, s, (px) => lining[px < cx - 14 ? 4 : px < cx + 14 ? 2 : 3]); const e = shape.sub(s, shape.poly([[cx - this.rx * 1.06, y + 4], [cx - this.rx * 1.22 + L, y - h - 1], [cx + L, y], [cx + this.rx * 1.22 + L, y - h - 1], [cx + this.rx * 1.06, y + 4], [cx, y + 40]])); paint(b, e, (px) => ramp[px < cx ? 4 : 3], { mode: 'atop' }); noteRamp(b, ramp, lining); });
  }
  /** 이글거리는 불꽃 줄 */
  flames(x: number, y: number, w: number, h: number, n: number, L: Ramp = RAMPS.fire): void {
    const t = this.p.t, f = (b: PixelBuf, k: number, ww: number, c: number): void => { for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, q = wave(t, i * 0.37), H = h * (1 - u * u * 0.45) * (0.82 + 0.18 * q) * k, X = x + u * w * 0.5, W = (w / n) * ww, lean = q * 2 - this.p.lean * 0.5 * k; poly(b, [[X - W, y], [X - W * 0.92, y - H * 0.4], [X - W * 0.2 + lean * 0.4, y - H * 0.66], [X + lean, y - H], [X + W * 0.5 + lean * 0.4, y - H * 0.6], [X + W, y - H * 0.34], [X + W, y]], c); } };
    this.part((b) => { f(b, 1, 0.95, L[2]); f(b, 0.8, 0.8, L[3]); f(b, 0.52, 0.6, L[4]); f(b, 0.3, 0.4, L[5]); }, { line: L[1] });
  }
  /** 오르는 연기·김 */
  steam(x: number, y: number, n: number, rise: number, size: number, ramp: Ramp, sway = 3): void {
    if (this.fallen) return;
    for (let k = 0; k < n; k++) { const t = (this.p.t + k / n) % 1, r = size * (0.5 + Math.sin(Math.PI * Math.min(1, t + 0.12)) * 0.65); if (t < 0.94) this.part((b) => ball(b, x + Math.sin(t * 5 + k * 2.1) * sway - this.p.lean * t, y - t * rise, r, r * 0.88, ramp, { gloss: 0 })); }
  }
  /** 가시 돋친 별 꽃받침 왕관: 길고 날카로운 꽃받침이 위로 솟았다가 끝이 말린다. 터진 뒤에는 그리지 않는다 */
  override crown(o: CrownOpts = {}): void {
    if (this.p.anim === 'death' && this.p.i >= 5) return;
    const n = Math.max(6, Math.min(8, o.n ?? 7));
    this.sepalCrown({ ...o, n, len: (o.len ?? 9) * 1.45, width: (o.width ?? 4) * 1.0, rise: o.rise ?? 0.45, curl: o.curl ?? 0.9, stem: o.stem ?? 3.4, turn: o.turn ?? Math.PI / n });
    const [cx, cy] = this.at(o.x ?? 0.02, -1), oy = cy + (o.y ?? 1.4) * this.u * 0.8, u = this.u;
    this.part((b) => { for (const k of [-1, 1]) spike(b, cx + k * 4.2 * u, oy + 0.6 * u, -Math.PI / 2 + k * 1.2, 3 * u, 1.8 * u, RAMPS.bone); });
  }
  /** 등 뒤에서 솟아 휘감기는 가시 덩굴 촉수 */
  tentacles(n = 2, ramp: Ramp = THORN_VINE): void {
    if (n <= 0 || this.fallen) return;
    const u = this.u, t = this.p.t;
    const sides: readonly (1 | -1)[] = n === 1 ? [-1] : [-1, 1];
    for (const k of sides)
      this.part((b) => {
        const [x, y] = this.at(k * 0.62, -0.42), sw = Math.sin((t + (k > 0 ? 0.5 : 0)) * Math.PI * 2) * 2.2 * u + (k > 0 ? this.p.lead[1] : this.p.off[1]) * u * 0.6;
        const pts: Pt[] = [[x, y], [x + k * this.rx * 0.75, y - this.ry * 1.05 + sw * 0.4], [x + k * this.rx * 1.45, y - this.ry * 0.55 + sw], [x + k * this.rx * 1.25, y + this.ry * 0.05 + sw]];
        tubeCurve(b, pts, 4.2 * u, 1.3 * u, ramp, { gloss: 0, bias: -0.08 }, 22);
        const c = bezier(pts, 22);
        // 끝이 안으로 말린다
        const [ex, ey] = c[22];
        tubeCurve(b, [[ex, ey], [ex - k * 2.4 * u, ey + 2.2 * u], [ex - k * 3.6 * u, ey + 0.4 * u]], 1.4 * u, 0.8 * u, ramp, { gloss: 0 }, 6);
        for (let q = 3; q < 21; q += 3) {
          const [px, py] = c[q], [nx, ny] = c[q + 1], a = Math.atan2(ny - py, nx - px), side = q % 2 ? 1 : -1, w = 4.2 * u * (1 - q / 26) * 0.45;
          spike(b, px + Math.sin(a) * w * side, py - Math.cos(a) * w * side, a - (Math.PI / 2) * side, (2.6 + (1 - q / 22) * 2) * u * 0.8, 1.8 * u, RAMPS.bone);
        }
        const [lx, ly] = c[8]; leaf(b, [lx, ly], -Math.PI / 2 - k * 0.6, 6 * u, 3 * u, k * 0.5, this.s.leaf);
      }, { under: false });
  }
  /** 눈두덩이 달아오른 빛: 눈을 그리기 전에 깐다 */
  eyeHalo(b: PixelBuf, x: number, y: number, w: number, h: number, c: Ink = RAMPS.fire[3]): void {
    paint(b, shape.ellipse(x, y, w, h), (px, py) => mix(getPx(b, px, py) || ink(c), ink(c), 0.42), { mode: 'atop' });
  }
  /** 위협적인 호박 눈과 입을 한 번에 */
  scowl(b: PixelBuf, o: { w?: number; h?: number; gap?: number; slant?: number; y?: number; glow?: Ink; hot?: Ink; shade?: Ink; pupil?: readonly [number, number]; brow?: number; lid?: number; line?: Ink; iris?: Ink; halo?: Ink | false } = {}): void {
    if (o.halo !== false) { const w = o.w ?? 13, h = o.h ?? 11, gap = o.gap ?? 9, cy = this.fy + (o.y ?? -5); for (const k of [-1, 1]) this.eyeHalo(b, this.fx + k * (gap / 2 + w / 2) - (k > 0 ? 1 : 0), cy + 1, w * 0.68 + 2, h * 0.62 + 2, o.halo ?? this.eyeInks.shade); }
    this.eyes(b, { w: o.w ?? 13, h: o.h ?? 11, gap: o.gap ?? 9, y: o.y ?? -5, slant: o.slant ?? 9, lid: o.lid ?? 0.16, pupil: o.pupil ?? [3, 5], look: [1, 0.5], brow: o.brow ?? 3, n: 2.6, far: 2, thick: 3, slit: true, glow: o.glow, hot: o.hot, shade: o.shade, line: o.line, iris: o.iris });
  }
}

/** 분노 때 몸을 한 단계 어둡게 내려 균열의 빛이 도드라지게 한다 */
const darker = (ramp: Ramp): Ramp => ramp.map((c, i) => (i === 0 ? c : mix(c, ramp[i - 1], 0.85)));

/** 보스 한 프레임 */
export function drawBoss(art: BossArt, anim: BossAnimName, i: number): PixelBuf {
  const strike = art.strike ?? 'slam', p = bossPose(anim, i, !!art.float, strike);
  const r = new Boss(anim === 'enrage' ? { ...art, body: darker(art.body) } : art, p);
  // 터진 뒤(6~8)는 몸이 없다: 얼룩과 껍질, 씨앗, 떨어진 꽃받침, 전장 소품 조각만 남는다
  if (anim === 'death' && i >= 5) { remains(r, i - 5); return r.b; }
  // 터지는 두 번째 순간은 몸 없이 과육 덩이가 흩어진다
  if (anim === 'death' && i === 4) return scatter(r);
  // 내려앉는 충격 고리의 뒤쪽 반은 몸 뒤에 깔린다
  if (anim === 'special' && i === 4) shockRing(r, 'back');
  r.tentacles(art.vines ?? 0, art.vineRamp);
  art.draw(r);
  let out = r.b;
  if (anim === 'special' && i === 4) shockRing(r, 'front');
  if (anim === 'special' && (i === 2 || i === 3) && !art.float) liftDust(r, i - 2);
  if (anim === 'attackA') out = strikeFx(out, r, strike, i);
  if (anim === 'attackB' && (i === 1 || i === 2)) spit(out, r, i - 1);
  if (anim === 'windup' && i >= 2) gather(out, r, i - 2);
  if (anim === 'enrage') out = enraged(out, r, i);
  if (anim === 'death' && i === 2) ooze(out, r);
  if (anim === 'death' && i === 3) out = rupture(out, r);
  return out;
}
/** 공격 동선마다 맞는 순간의 흔적 */
function strikeFx(out: PixelBuf, r: Boss, strike: BossStrike, i: number): PixelBuf {
  const hand = r.leadHand ?? r.hand('lead');
  if (strike === 'slam') { if (i === 2) slamCrack(out, r, hand[0]); if (i === 3) groundDust(out, r, hand[0], 1); return out; }
  if (strike === 'sweep') { if (i === 2 || i === 3) sweepArc(out, r, hand, i - 2); return out; }
  if (strike === 'dash') { if (i === 2 || i === 3) { speedLines(out, r, i - 2); groundDust(out, r, r.cx - r.rx * 0.9, i - 2); } return out; }
  if (strike === 'throw') { if (i === 2 || i === 3) thrown(out, r, hand, i - 2); return out; }
  // spin: 2프레임째는 등을 돌린 반 바퀴(거울), 3·4프레임째는 몸을 감는 납작한 회전 고리
  if (i === 1) return flipX(out);
  if (i === 2 || i === 3) spinRing(out, r, i - 2);
  return out;
}
/** 적과 같은 과즙빛 휘두름 자국 색: 바깥 가장자리가 가장 밝다 */
const SMEAR = (): [number, number, number] => [ink(M('peach')), ink(M('red4')), ink(M('red3'))];
/**
 * 바닥과 나란한 납작한 타원 호(3/4 시점, 세로 0.38). a는 타원 위의 각(아래쪽 = 앞쪽).
 * 앞쪽(sin>0)은 몸 위에, 뒤쪽은 몸 뒤에 깔린다. thick(t)은 t(0 꼬리 ~ 1 머리)에서의 두께(픽셀).
 */
function flatArc(out: PixelBuf, ox: number, oy: number, R: number, sy: number, aFrom: number, aTo: number, thick: (t: number) => number): void {
  // 앞쪽 호가 버퍼 아래 가장자리에 닿지 않게 세로 반지름을 줄인다(외곽선 1px + 여백 2px)
  const Ry = Math.min(R * sy, out.h - 4 - oy), span = aFrom - aTo, [hi, mid, lo] = SMEAR();
  const layers = { back: createBuf(out.w, out.h), front: createBuf(out.w, out.h) };
  for (let y = Math.floor(oy - Ry - 8); y <= oy + Ry + 8; y++)
    for (let x = Math.floor(ox - R - 8); x <= ox + R + 8; x++) {
      const u = (x + 0.5 - ox) / R, v = (y + 0.5 - oy) / Ry, d = Math.hypot(u, v);
      if (d > 1.02 || d < 0.45) continue;
      let a = Math.atan2(v, u);
      const rad = 1 / Math.hypot(Math.cos(a) / R, Math.sin(a) / Ry);
      while (a < aTo) a += Math.PI * 2;
      const t = (aFrom - a) / span;
      if (t < 0 || t > 1) continue;
      const th = thick(t), px = (1.02 - d) * rad;
      if (th <= 0.4 || px > th) continue;
      setPx(v > 0 ? layers.front : layers.back, x, y, px < 1.4 ? hi : px < th * 0.6 ? mid : lo);
    }
  for (const [k, lay] of [['back', layers.back], ['front', layers.front]] as const) { outline(lay, { color: M('wine') }); blit(out, lay, 0, 0, { mode: k === 'back' ? 'under' : 'over' }); }
}
/** 옆으로 휘감아 후려친 자국: 몸 뒤에서 앞을 돌아 손끝까지 */
function sweepArc(out: PixelBuf, r: Boss, [hx, hy]: Pt, n: number): void {
  const ox = r.cx - r.rx * 0.1, oy = hy - 1, R = Math.max(r.rx * 1.25, hx - ox + 2);
  const head = Math.atan2((hy - oy) / (R * 0.38), (hx - ox) / R);
  flatArc(out, ox, oy, R, 0.38, Math.PI + 0.25, head - 0.05, n ? (t) => (t > 0.5 ? 1.5 + (t - 0.5) * 6 : 0) : (t) => 1.2 + 7.5 * t * t);
}
/** 회전 고리: 몸통 높이를 한 바퀴 가까이 감는다 */
function spinRing(out: PixelBuf, r: Boss, n: number): void {
  const ox = r.cx, oy = r.cy + r.ry * 0.78, R = r.rx * 1.6;
  flatArc(out, ox, oy, R, 0.36, Math.PI * 2.45, 0.35, n ? (t) => (t > 0.55 ? 1.5 + (t - 0.55) * 7 : 0) : (t) => 1.5 + 6 * t * t);
}
/** 돌진: 몸 뒤로 끌리는 속도선(불투명 두 색) */
function speedLines(out: PixelBuf, r: Boss, n: number): void {
  const top = Math.round(r.top + r.ry * 0.25), bot = Math.round(r.bot - 2), c0 = ink(M('cream')), c1 = ink(RAMPS.clothGrey[4]), c2 = ink(RAMPS.clothGrey[3]);
  for (let y = top, k = 0; y <= bot; y += 3 + (k % 2), k++) {
    let x0 = 0;
    while (x0 < out.w && !solid(out, x0, y)) x0++;
    if (x0 >= out.w) continue;
    const L = Math.round((8 + hash2(k, 3, r.seed) * 16) * (n ? 0.55 : 1)), gap = 2 + n * 3;
    for (let j = 0; j < L; j++) { const x = x0 - gap - j; if (x < 0) break; if (!solid(out, x, y)) setPx(out, x, y, j < 2 ? c0 : j < L * 0.6 ? c1 : c2); }
  }
}
/** 발밑에서 튀는 흙먼지 덩이 */
function groundDust(out: PixelBuf, r: Boss, x: number, n: number): void {
  if (r.s.float) return;
  const g = r.ground - 2, d = RAMPS.earth, puff = RAMPS.clothGrey, lay = createBuf(out.w, out.h);
  for (let k = 0; k < 5; k++) { const s = k % 2 ? 1 : -1, px = x + s * (4 + k * 3 + n * 4), py = g - (k % 3) * 2 - n * 2, q = 3.2 - n * 1 - (k % 3) * 0.5; ball(lay, px, py, Math.max(1.2, q * 1.25), Math.max(1, q), k % 3 ? puff : d, { gloss: 0 }); }
  noteRamp(lay, d, puff);
  outline(lay, { color: puff[1] });
  blit(out, lay, 0, 0, { mode: 'under' });
}
/** 던진 소품: 손을 막 떠난 것(n=0)과 멀리 날아간 것(n=1). 지나온 길에 작은 방울 셋 */
function thrown(out: PixelBuf, r: Boss, [hx, hy]: Pt, n: number): void {
  const chip = r.art.props?.()[0], J = juiceRamp(r.art.juice);
  const tx = Math.min(out.w - 14, hx + (n ? 34 : 10)), ty = hy - (n ? 4 : 12);
  const lay = createBuf(out.w, out.h);
  for (let k = 1; k <= 3; k++) { const q = k / 4, x = hx + (tx - hx) * q, y = hy + (ty - hy) * q - Math.sin(q * Math.PI) * 4; ball(lay, x, y, 1.2 + q, 1.1 + q, J, { gloss: 1 }); }
  noteRamp(lay, J);
  outline(lay, { color: J[1] });
  blit(out, lay, 0, 0);
  if (chip) { const t = rotate(chip, n ? 1.9 : 0.6, {}); blit(out, t, Math.round(Math.min(out.w - t.w - 1, tx - t.w / 2)), Math.round(Math.max(1, ty - t.h / 2))); }
  else { const g = createBuf(out.w, out.h); ball(g, tx, ty, 5, 4.4, J, { gloss: 1 }); noteRamp(g, J); outline(g, { color: J[1] }); blit(out, g, 0, 0); }
}
/**
 * 분노: 만화식 핏줄 대신 몸이 속에서부터 녹아내린다. 어두워진 껍질에 용암 균열이 가지를 치며 번지고(몸 위에만),
 * 실루엣 위쪽 가장자리에 불테가 일렁이며 불티가 튄다(불투명). 눈·입의 빛이 흘러내리는 것은 Boss.eyes·mouth가 그린다.
 */
function enraged(src: PixelBuf, r: Boss, i: number): PixelBuf {
  const out = cloneBuf(src), k = [0.15, 0.45, 0.8, 1, 0.85, 0.6][i], F = RAMPS.fire;
  const skin = new Set(r.s.body.slice(1).map((c) => ink(c)));
  const onSkin = (x: number, y: number): boolean => skin.has(getPx(src, x, y));
  // 용암 균열: 가장자리에서 가운데로 파고드는 갈래 9개(보스마다 자리가 다르다)
  const glow = (x: number, y: number, c: number): void => { if (onSkin(x, y)) setPx(out, x, y, c); };
  for (let q = 0; q < 9; q++) {
    const a = (q / 9) * Math.PI * 2 + hash2(q, 1, r.seed) * 0.5, L = (0.35 + hash2(q, 2, r.seed) * 0.35) * k;
    let u = Math.cos(a) * 0.98, v = Math.sin(a) * 0.98;
    let [px, py] = r.at(u, v);
    for (let s = 0; s < 4 && L > 0.05; s++) {
      const ju = (hash2(q, s + 3, r.seed) - 0.5) * 0.5, nu = u - Math.cos(a + ju) * L / 3, nv = v - Math.sin(a + ju) * L / 3, [nx, ny] = r.at(nu, nv);
      const steps = Math.max(1, Math.round(Math.hypot(nx - px, ny - py)));
      for (let t = 0; t <= steps; t++) { const x = Math.round(px + ((nx - px) * t) / steps), y = Math.round(py + ((ny - py) * t) / steps); glow(x + 1, y, F[2]); glow(x, y + 1, F[2]); glow(x, y, k > 0.7 && s < 2 ? F[5] : F[4]); }
      // 곁가지
      if (s === 1 && hash2(q, 9, r.seed) > 0.4) { const b = a + (hash2(q, 8, r.seed) > 0.5 ? 0.9 : -0.9); for (let t = 1; t < 5 * k + 1; t++) glow(Math.round(nx - Math.cos(b) * t), Math.round(ny - Math.sin(b) * t * 0.8), F[3]); }
      u = nu; v = nv; px = nx; py = ny;
    }
  }
  if (k > 0.3) {
    // 실루엣 바깥 1픽셀 불테: 위쪽 절반에서 불꽃처럼 들쭉날쭉
    for (let y = 1; y < out.h - 1; y++)
      for (let x = 1; x < out.w - 1; x++) {
        if (solid(src, x, y)) continue;
        if (!(solid(src, x - 1, y) || solid(src, x + 1, y) || solid(src, x, y + 1) || solid(src, x, y - 1))) continue;
        if (y > r.cy + r.ry * 0.4) continue;
        // 이어진 검붉은 불테(밝은 점이 흩어지면 반짝이로 읽힌다)
        const flick = hash2(x >> 1, (y >> 1) + i * 7, 5);
        if (flick < 0.4 * k) continue;
        setPx(out, x, y, flick > 0.8 ? F[3] : F[2]);
      }
  }
  // 입에서 녹은 빛이 방울져 떨어진다: 빛줄기 끝 아래로 2~3픽셀 방울이 프레임마다 내려간다
  if (i >= 1) r.drips.forEach(([x, y], q) => {
    if (q % 3 === 2 && i % 2) return;
    const fall = ((i * 4 + q * 5) % 11) + 2, X = Math.round(x), Y = Math.round(y + fall), big = q % 3 === 1 ? 3 : 2;
    for (let j = 0; j < big; j++) for (let d = 0; d < 2; d++) if (!(j === big - 1 && d === 1)) setPx(out, X + d, Y + j, ink(j === 0 ? F[4] : F[3]));
    setPx(out, X, Y + big, ink(F[2]));
    if (!solid(out, X, Y - 1)) setPx(out, X, Y - 1, ink(F[2]));
  });
  return out;
}
/** 과육 덩이 하나: 바깥쪽(날아가는 쪽)에 붉은 껍질 초승달, 안은 3단 과육(빛은 왼쪽 위), 껍질 안쪽에 연한 젤리 띠와 노란 씨앗 */
function chunk(b: PixelBuf, r: Boss, x: number, y: number, R: number, a: number, seeds: number, k: number): void {
  const F = RAMPS.flesh, S = RAMPS.seed, B = r.s.body, ox = Math.cos(a), oy = Math.sin(a);
  const s = shape.blob(x, y, R, R * 0.84, 3, 0.07, k * 1.7 + a);
  const lit = (px: number, py: number): number => -((px + 0.5 - x) / R) * 0.6 - ((py + 0.5 - y) / R) * 0.8;
  paint(b, s, (px, py) => { const l = lit(px, py); return F[l > 0.55 ? 4 : l > -0.35 ? 3 : 2]; });
  const inner = shape.ellipse(x - ox * R * 0.42, y - oy * R * 0.38, R * 1.0, R * 0.86);
  paint(b, shape.sub(s, inner), (px, py) => { const l = lit(px, py); return B[l > 0.35 ? 4 : l > -0.35 ? 3 : 2]; }, { mode: 'atop' });
  paint(b, shape.and(s, shape.sub(inner, shape.ellipse(x - ox * R * 0.6, y - oy * R * 0.54, R * 0.94, R * 0.8))), F[5], { mode: 'atop' });
  for (let q = 0; q < seeds; q++) {
    const t = (q - (seeds - 1) / 2) * 1.1, sx = Math.round(x - ox * R * 0.2 + Math.cos(a + Math.PI / 2) * t * R * 0.38), sy = Math.round(y - oy * R * 0.2 + Math.sin(a + Math.PI / 2) * t * R * 0.38);
    setIf(b, sx, sy, S[4]); setIf(b, sx + 1, sy, S[4]); setIf(b, sx, sy + 1, S[3]); setIf(b, sx + 1, sy + 1, S[2]);
  }
  noteRamp(b, F, S, B);
}
/** 터지기 직전(death 4): 부푼 몸에 과육빛 금이 가고 가운데서 과즙이 뿜는다. 가장자리의 덩이가 막 떨어져 나온다 */
function rupture(src: PixelBuf, r: Boss): PixelBuf {
  const out = cloneBuf(src), F = RAMPS.flesh, J = juiceRamp(r.art.juice), cx = r.cx, cy = r.cy + r.ry * 0.05, sd = r.seed;
  // 찢어지는 금: 가운데에서 가장자리로. 어두운 금 선 옆에 과육빛이 벌어진다
  const N = 5 + (sd % 3);
  for (let q = 0; q < N; q++) {
    const a = (q / N) * Math.PI * 2 + hash2(q, 1, sd) * 0.6;
    for (let t = 0.12; t < 1; t += 0.03) {
      const w = Math.sin(t * 7 + q) * 0.06, [x, y] = r.at(Math.cos(a + w) * t, Math.sin(a + w) * t), X = Math.round(x), Y = Math.round(y);
      if (t > 0.94) continue;
      for (const [dx, dy, c] of [[0, 0, M('wine')], [1, 0, F[4]], [-1, 0, F[3]], [0, 1, F[5]]] as const) if (solid(src, X + dx, Y + dy)) setPx(out, X + dx, Y + dy, ink(c));
    }
  }
  const lay = createBuf(out.w, out.h);
  // 가운데에서 뿜는 과즙: 혀처럼 튀는 얼룩 세 겹(바깥 어둡게, 속 밝게)
  paint(lay, shape.splat(cx, cy, r.rx * 0.62, r.ry * 0.58, sd, 0.85), J[3]);
  paint(lay, shape.splat(cx - 1, cy - 1, r.rx * 0.38, r.ry * 0.34, sd + 3, 0.6), J[4]);
  paint(lay, shape.ellipse(cx - 2, cy - 2, r.rx * 0.12, r.ry * 0.1), J[5]);
  for (let q = 0; q < 6; q++) { const a = (q / 6) * Math.PI * 2 + sd, d = r.rx * (0.7 + hash2(q, 2, sd) * 0.25); ball(lay, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.75, 1.8, 1.6, J, { gloss: 1 }); }
  noteRamp(lay, J);
  outline(lay, { color: J[1] });
  // 가장자리에서 막 떨어지는 덩이 넷
  const bits = createBuf(out.w, out.h);
  for (let q = 0; q < 4; q++) { const a = -Math.PI / 2 + (q - 1.5) * 0.9 + hash2(q, 4, sd) * 0.3, [x, y] = r.at(Math.cos(a) * 1.08, Math.sin(a) * 1.08); chunk(bits, r, x + Math.cos(a) * 3, y + Math.sin(a) * 3, Math.max(4, r.rx * 0.15), a, q % 2 ? 1 : 0, q + sd); }
  outline(bits, { color: r.s.body[1] });
  blit(out, lay, 0, 0);
  blit(out, bits, 0, 0);
  return out;
}
/**
 * 터지는 순간(death 5): 몸은 없고 둥근 과육 덩이가 사방으로 흩어진다. 덩이 수·방향·크기는 보스마다 다르다.
 * 위로 튄 덩이는 높이, 아래로 튄 덩이는 바닥에 닿기 전이다. 전장 소품 조각과 꼬리 달린 과즙 방울, 씨앗이 함께 난다.
 */
function scatter(r: Boss): PixelBuf {
  const out = r.b, sd = r.seed, cx = r.cx, cy = r.cy, J = juiceRamp(r.art.juice), S = RAMPS.seed;
  puddleOn(out, r, 0);
  const lay = createBuf(out.w, out.h), kind = burstOf(r.art), N = 5 + (sd % 5);
  for (let q = 0; q < N; q++) {
    const { a, d, lift } = burstDir(kind, q, N, sd, r.rx), R = Math.max(4, Math.min(11, r.rx * (q === 0 ? 0.3 : 0.12 + hash2(q, 4, sd) * 0.16)));
    const x = Math.max(R + 2, Math.min(out.w - R - 2, cx + Math.cos(a) * d * 1.2)), y = Math.max(R + 2, Math.min(r.ground - R * 0.8, cy + Math.sin(a) * d * (Math.sin(a) < 0 ? 0.95 : 0.45) + lift));
    chunk(lay, r, x, y, R, a, R > 7 ? 2 : R > 4.5 ? 1 : 0, q + sd);
  }
  outline(lay, { color: r.s.body[1] });
  // 꼬리 달린 과즙 방울과 낱 씨앗(덩이와 같은 쪽으로 튄다)
  const drops = createBuf(out.w, out.h);
  for (let q = 0; q < 9; q++) {
    const { a, d: d0, lift } = burstDir(kind, q + 11, 9, sd, r.rx), d = d0 * 1.15 + r.rx * 0.2, x = cx + Math.cos(a) * d * 1.2, y = Math.max(3, Math.min(r.ground - 2, cy + Math.sin(a) * d * 0.7 + lift));
    if (q % 3 === 2) { paint(drops, shape.ellipse(x, y, 2, 1.3, a), S[3]); paint(drops, shape.ellipse(x - 0.4, y - 0.4, 1.2, 0.8, a), S[4]); continue; }
    ball(drops, x, y, 2, 1.8, J, { gloss: 1 });
    paint(drops, shape.capsule(x - Math.cos(a) * 6, y - Math.sin(a) * 6, x, y, 0.5, 1.2), J[3]);
  }
  noteRamp(drops, J, S);
  outline(drops, { color: J[1] });
  flingProps(drops, r, cx, cy, 0);
  blit(out, drops, 0, 0);
  blit(out, lay, 0, 0);
  return out;
}
/**
 * 터지는 모양(보스마다 다르다): 떠 있는 보스는 위로 솟는 분수, 내려찍기·돌진하는 무거운 보스는 아래로 주저앉아 옆으로 무너지고,
 * 휘감기·회전 보스는 좌우 두 덩이로 갈라지며, 던지기 보스는 뒤쪽으로 쏠려 뿜는다.
 */
type Burst = 'fountain' | 'slump' | 'split' | 'spray';
function burstOf(art: BossArt): Burst {
  if (art.float) return 'fountain';
  const s = art.strike ?? 'slam';
  return s === 'slam' || s === 'dash' ? 'slump' : s === 'throw' ? 'spray' : 'split';
}
/** q번째 덩이의 방향 a(라디안, 아래가 양수)·거리 d·추가 세로 이동 lift */
function burstDir(kind: Burst, q: number, n: number, sd: number, rx: number): { a: number; d: number; lift: number } {
  const h = hash2(q, 2, sd), g = hash2(q, 3, sd);
  if (q === 0 && kind !== 'fountain') return { a: Math.PI / 2, d: rx * 0.1, lift: rx * 0.35 };
  switch (kind) {
    case 'fountain': return { a: -Math.PI / 2 + (h - 0.5) * 2.4, d: rx * (0.5 + g * 1.1), lift: 0 };
    case 'slump': { const side = q % 2 ? 1 : -1; return { a: side > 0 ? 0.15 + h * 0.6 : Math.PI - 0.15 - h * 0.6, d: rx * (0.55 + g * 0.9), lift: rx * (0.25 + hash2(q, 5, sd) * 0.3) }; }
    case 'split': { const side = q % 2 ? 1 : -1; return { a: (side > 0 ? 0 : Math.PI) + (h - 0.5) * 1.3, d: rx * (0.75 + g * 0.6), lift: 0 }; }
    default: { const back = q % 4 !== 3; return { a: back ? Math.PI + (h - 0.55) * 1.8 : -0.3 + (h - 0.5) * 0.8, d: rx * (back ? 0.7 + g * 0.9 : 0.5 + g * 0.4), lift: 0 }; }
  }
}
/** 바닥 위 납작한 타원 고리(3/4 시점: 세로 0.42). 뒤쪽 반은 한 단계 어둡고 1픽셀 얇다 */
function shockRing(r: Boss, half: 'back' | 'front'): void {
  const cx = r.s.w / 2, g = r.ground - 1, R = r.s.rx * 1.75, ry = Math.min(R * 0.42, (r.s.pad ?? 16) + 1), d = RAMPS.earth;
  r.part((b) => {
    const ring = boxed((x, y) => {
      const back = y < g;
      if ((half === 'back') !== back) return false;
      const q = Math.hypot((x - cx) / R, (y - g) / ry), th = (back ? 1.6 : 2.6) / ry;
      // 흙먼지 고리는 군데군데 끊긴다
      const seg = Math.floor(((Math.atan2((y - g) / ry, (x - cx) / R) + Math.PI) / (Math.PI * 2)) * 22);
      return q <= 1 && q >= 1 - th && hash2(seg, 1, r.seed) > 0.16;
    }, cx - R - 1, g - ry - 1, cx + R + 1, g + ry + 1);
    paint(b, ring, (px, py) => (py < g ? d[4] : hash2(px >> 1, py, 4) > 0.6 ? d[5] : d[4]));
    if (half === 'front') for (let k = 0; k < 9; k++) {
      const a = 0.15 + (k / 8) * (Math.PI - 0.3), x = cx + Math.cos(a) * R * (1.02 + hash2(k, 2, 5) * 0.1), y = g + Math.sin(a) * ry - 2 - hash2(k, 3, 5) * 4;
      ball(b, x, y, 1.6 + (k % 2) * 0.8, 1.3 + (k % 2) * 0.5, d, { gloss: 0 });
    }
    noteRamp(b, d);
  }, { line: d[2], under: half === 'back' });
}
/** 솟구칠 때 발밑에서 튀는 흙먼지 */
function liftDust(r: Boss, n: number): void {
  const cx = r.s.w / 2, g = r.ground - 1, d = RAMPS.earth, puff = RAMPS.clothGrey;
  r.part((b) => {
    for (let k = 0; k < 7; k++) {
      const s = k % 2 ? 1 : -1, x = cx + s * (r.s.rx * (0.4 + k * 0.12 + n * 0.25)), y = g - 2 - (k % 3) * 2 - n * 3, q = 3.4 - n * 1.2 - (k % 3) * 0.5;
      ball(b, x, y, Math.max(1.2, q * 1.3), Math.max(1, q), k % 3 ? puff : d, { gloss: 0 });
    }
    noteRamp(b, d, puff);
  }, { line: puff[1] });
}
/**
 * 뱉는 과즙 덩이. 혀나 코로 읽히지 않게 입에서 떨어진 덩이로 그린다.
 * n=0: 입 앞에서 막 떨어진 덩이와 입에 걸린 물보라. n=1: 멀리 날아가며 앞으로 늘어난 덩이와 뒤로 줄어드는 꼬리 방울.
 */
function spit(out: PixelBuf, r: Boss, n: number): void {
  const J = juiceRamp(r.art.juice), x0 = r.fx + r.rx * 0.4, y0 = r.fy + 10, lay = createBuf(out.w, out.h), R = Math.max(5, r.rx * 0.2);
  const gx = Math.min(out.w - R * 2 - 6, x0 + (n ? R * 8 : R * 2)), gy = y0 + (n ? -2 : 1);
  // 덩이: 앞(진행 방향)이 둥글고 뒤가 뾰족한 눈물 모양
  const glob = shape.union(shape.ellipse(gx, gy, R * (n ? 1.35 : 1.1), R * (n ? 0.85 : 1)), shape.poly([[gx - R * (n ? 2.6 : 1.6), gy - R * 0.1], [gx, gy - R * 0.8], [gx, gy + R * 0.8]]));
  shade(lay, glob, J, form.sphere(gx - R * 0.2, gy - R * 0.2, R * 1.5, R * 1.2), { gloss: 1 });
  paint(lay, shape.ellipse(gx - R * 0.25, gy - R * 0.4, R * 0.4, R * 0.22), J[5], { mode: 'atop' });
  // 꼬리 방울: 입 쪽으로 갈수록 작다
  const tail = n ? 4 : 2;
  for (let k = 1; k <= tail; k++) { const q = k / (tail + 1), x = gx - (gx - x0) * q - R * 0.6, y = gy - q * 1.5 + (k % 2 ? 1 : -1), rr = Math.max(1.3, R * 0.55 * (1 - q * 0.6)); ball(lay, x, y, rr, rr * 0.9, J, { gloss: 1 }); }
  // 입가의 물보라(입에서 막 터진 자리)
  if (!n) for (let k = 0; k < 4; k++) { const a = -0.9 + k * 0.6, x = x0 + Math.cos(a) * 4, y = y0 + Math.sin(a) * 3; ball(lay, x, y, 1.6, 1.4, J, { gloss: 1 }); }
  else for (let k = 0; k < 5; k++) { const a = -0.6 + k * 0.3, d = R * 1.8 + hash2(k, 1, 3) * 4, x = gx + Math.cos(a) * d, y = gy + Math.sin(a) * d * 0.8; paint(lay, shape.capsule(x - Math.cos(a) * 3, y - Math.sin(a) * 3, x, y, 0.6, 1.2), J[4]); }
  noteRamp(lay, J);
  outline(lay, { color: J[1] });
  blit(out, lay, 0, 0);
}
/** 예고 끝: 몸 둘레의 기운이 안으로 빨려 드는 짧은 선(불투명 두 색) */
function gather(out: PixelBuf, r: Boss, n: number): void {
  const F = RAMPS.fire, cx = r.cx, cy = r.cy - r.ry * 0.2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.3 + n * 0.2, d0 = r.rx * (1.5 - n * 0.2) + 6, d1 = d0 + 6 + (k % 2) * 3;
    for (let t = d0; t < d1; t += 1) { const x = Math.round(cx + Math.cos(a) * t), y = Math.round(cy + Math.sin(a) * t * 0.7); if (!solid(out, x, y)) setPx(out, x, y, ink(t < d0 + 2 ? F[5] : F[3])); }
  }
}
/** 내리찍은 자리의 바닥 균열과 튀는 돌조각 */
function slamCrack(out: PixelBuf, r: Boss, x: number): void {
  const g = Math.round(r.ground), X = Math.round(Math.min(r.s.w - 6, Math.max(6, x))), d = RAMPS.earth, u = r.u;
  const lay = createBuf(out.w, out.h);
  for (const [a, l] of [[0.1, 16], [-0.25, 11], [Math.PI - 0.1, 14], [Math.PI + 0.3, 9], [0.55, 8], [Math.PI - 0.6, 7]] as const) {
    let px = X, py = g;
    const L = l * u * 0.55;
    for (let q = 0; q < L; q++) { px += Math.cos(a) + (hash2(q, Math.round(a * 10), 3) - 0.5) * 0.6; py += Math.sin(a) * 0.35; setPx(lay, Math.round(px), Math.round(py), d[1]); if (q < L * 0.5) setPx(lay, Math.round(px), Math.round(py) + 1, d[1]); if (q % 3 === 1) setPx(lay, Math.round(px), Math.round(py) - 1, d[4]); }
  }
  for (let k = 0; k < 8; k++) { const a = Math.PI + 0.3 + (k / 7) * (Math.PI - 0.6), q = (6 + hash2(k, 2, 7) * 8) * u * 0.6, bx = X + Math.cos(a) * q * 1.4, by = g - 2 + Math.sin(a) * q; ball(lay, bx, by, 1.6 + (k % 2) * 0.7, 1.4, d, { gloss: 0 }); }
  outline(lay, { color: d[0] });
  noteRamp(lay, d);
  blit(out, lay, 0, 0);
}
/** 부풀어 오르는 몸 가장자리에서 과즙이 배어 나온다(얼굴 위에는 긋지 않는다) */
function ooze(out: PixelBuf, r: Boss): void {
  const J = juiceRamp(r.art.juice);
  for (let k = 0; k < 9; k++) {
    const a = -0.4 + (k / 8) * (Math.PI + 0.8), x = Math.round(r.cx + Math.cos(a) * r.rx * 0.98), y = Math.round(r.cy + Math.sin(a) * r.ry * 0.98);
    if (!solid(out, x, y)) continue;
    const L = 2 + (k % 3) * 2;
    for (let j = 0; j < L; j++) { setPx(out, x, y + j, ink(j === 0 ? J[5] : J[3])); if (j > 0 && j < L - 1) setPx(out, x + 1, y + j, ink(J[2])); }
    setPx(out, x, y + L, ink(J[1]));
  }
}
/** 전장 소품 조각(뚜껑·고드름·톱니 등)을 돌려 얹는다. phase 0: 공중, 1: 바닥에 누움 */
function flingProps(b: PixelBuf, r: Boss, cx: number, cy: number, phase: 0 | 1): void {
  const list = r.art.props?.() ?? [];
  list.slice(0, 2).forEach((chip, k) => {
    const s = k ? 1 : -1, a = phase ? (s > 0 ? 1.45 : -1.6) + hash2(k, 4, r.seed) * 0.3 : (s > 0 ? 0.9 : -0.8) + hash2(k, 7, r.seed) * 0.6;
    const t = rotate(chip, a, {});
    const x = phase ? cx + s * r.s.rx * (0.9 + k * 0.25) : cx + s * r.s.rx * 1.25, y = phase ? r.ground - 4 - (k ? 2 : 0) : cy - r.ry * (0.9 + k * 0.3);
    blit(b, t, Math.round(x - t.w / 2), Math.round(y - t.h / 2));
  });
}
/** 터진 뒤 남는 것: 넓어지는 과즙 웅덩이, 찢긴 껍질 쪼가리, 과육 덩이, 씨앗, 전장 소품, 뒤집혀 떨어진 꽃받침 */
function remains(r: Boss, n: number): void {
  puddleOn(r.b, r, n + 1);
  const T0 = r.s.body, cx = r.s.w / 2, g = r.ground - 5, R = Math.max(r.s.rx, r.s.ry * 0.95), sd = r.seed, F = RAMPS.flesh;
  const lay = createBuf(r.b.w, r.b.h);
  // 껍질 쪼가리: 붉은 껍질 바깥과 과육빛 안쪽이 보이는 초승달. 보스마다 수와 자리가 다르다
  const skins = 5 + (sd % 4);
  for (let k = 0; k < skins; k++) {
    const x = cx + (hash2(k, 11, sd) - 0.5) * R * 2.4, y = g + 2 + (hash2(k, 12, sd) - 0.5) * 9, a = (hash2(k, 13, sd) - 0.5) * 1.8, L = 5 + hash2(k, 14, sd) * 6;
    paint(lay, shape.ellipse(x, y, L, 3.2, a), T0[k % 2 ? 3 : 4]);
    paint(lay, shape.ellipse(x + Math.sin(a) * 0.8, y + 0.8, L * 0.7, 1.6, a), F[4]);
    paint(lay, shape.ellipse(x - L * 0.4, y - 1, L * 0.3, 0.8, a), T0[5]);
  }
  // 과육 덩이
  for (let k = 0; k < 3; k++) { const x = cx + (hash2(k, 31, sd) - 0.5) * R * 1.6, y = g + 1 + hash2(k, 32, sd) * 4; ball(lay, x, y, 3.4 - k * 0.5, 2.4 - k * 0.3, F, { gloss: 0.6 }); }
  noteRamp(lay, T0, F);
  outline(lay, { color: T0[0] });
  flingProps(lay, r, cx, g, 1);
  blit(r.b, lay, 0, 0);
  // 씨앗
  for (let k = 0; k < 12; k++) { const x = Math.round(cx + (hash2(k, 21, sd) - 0.5) * R * 2.2), y = Math.round(g + hash2(k, 22, sd) * 7); if (getPx(r.b, x, y)) { setPx(r.b, x, y, ink(RAMPS.seed[4])); setPx(r.b, x + 1, y, ink(RAMPS.seed[3])); } }
  // 떨어진 꽃받침: 첫 프레임은 공중에서 내려오고 이후 웅덩이 위에 눕는다
  const u = r.u, cal = createBuf(Math.ceil(24 * u) + 8, Math.ceil(12 * u) + 8), mx = cal.w / 2, my = cal.h / 2;
  const nS = 5 + (sd % 3); for (let q = 0; q < nS; q++) { const a = (q / nS) * Math.PI * 2 + sd * 0.3, c = Math.cos(a), s = Math.sin(a), L = 8 * u * (0.85 + hash2(q, 41, sd) * 0.3); sepal(cal, [[mx + c * 2, my + s], [mx + c * L * 0.6, my + s * L * 0.3 - u], [mx + c * L, my + s * L * 0.45 + 2]], 3.2 * u, r.s.leaf, s < 0 ? -1 : 0); }
  tubeCurve(cal, [[mx, my], [mx + u, my - 3 * u]], 2.2 * u, 1.6 * u, r.s.leaf, { gloss: 0 }, 4);
  outline(cal);
  const y = [g - 26, g - 7, g - 6][n], x = cx + (sd % 2 ? 10 : -12);
  const turned = n === 0 ? rotate(cal, 0.6, { px: mx, py: my }) : cal;
  blit(r.b, turned, Math.round(x - turned.w / 2), Math.round(y - turned.h / 2));
}
function puddleOn(b: PixelBuf, r: Boss, n: number): void {
  const J = juiceRamp(r.art.juice), cx = r.s.w / 2, g = r.ground - 2, R = Math.max(r.s.rx, r.s.ry * 0.95) * (1.5 + n * 0.2), sd = r.seed;
  const s = shape.union(shape.splat(cx, g, R, 10 + n * 2.6, sd, 0.5), shape.ellipse(cx, g, R * 0.82, 7 + n * 2), shape.ellipse(cx + (sd % 2 ? 1 : -1) * R * 0.75, g + 2, R * 0.32, 3 + n));
  paint(b, shape.and(s, shape.rect(0, 0, r.s.w, r.s.h - 2)), (px, py) => J[py > g + 2 + n ? 2 : px < cx - R * 0.3 && py < g ? 4 : 3], { mode: 'under' });
  // 젖은 빛 한 줄
  for (let q = 0; q < 4 + n * 2; q++) { const x = Math.round(cx - R * 0.45 + q), y = Math.round(g - 3); if (getPx(b, x, y) && !getPx(b, x, y - 6)) setPx(b, x, y, ink(J[5])); }
  noteRamp(b, J);
}
export { cloneBuf, bounds, rect, T, stepTones, leaf, spike, setIf };
export type { Shape };
