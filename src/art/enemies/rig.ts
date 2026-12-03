// 적 공용 골격: 동작마다의 자세 표, 몸·얼굴·팔다리·꼭지 부품, 프레임 그리기.
// 그림은 오른쪽을 보는 3/4 각도 하나이고 왼쪽은 렌더가 뒤집는다. 바닥 그림자는 렌더가 그린다.
import {
  M, rimLight, blit, bounds, boxed, cloneBuf, createBuf, crop, distanceField, form, getPx, hash2, ink, line as drawLine, noteRamp, outline, paint, poly, rampFrom, RAMPS, rotate, setPx, shade, shape, sparkle, stepTones, strokeShape as coreStroke, tube, tubeCurve, bezier, ball, T,
  type Form, type Ink, type Mode, type PixelBuf, type Pt, type Ramp, type Shape, type ShadeOpts,
} from '@/art/core';
import type { Sprite } from '@/core/contracts';
import { squash, wave } from '@/art/registry';
import { eye, mouth, shutEye, winceEye, type EyeOpts, type MouthOpts, type ShutKind } from './face';

export const ANIMS = ['idle', 'move', 'windup', 'attack', 'hurt', 'spawn'] as const;
export type Anim = (typeof ANIMS)[number];
export const ANIM_INFO: Readonly<Record<Anim, { n: number; fps: number; loop: boolean }>> = {
  idle: { n: 4, fps: 6, loop: true },
  move: { n: 6, fps: 12, loop: true },
  windup: { n: 3, fps: 8, loop: false },
  attack: { n: 4, fps: 14, loop: false },
  hurt: { n: 2, fps: 10, loop: false },
  spawn: { n: 5, fps: 10, loop: false },
};
export type BossAnim = 'attackA' | 'attackB' | 'special' | 'enrage' | 'death';
/** 예고와 공격 자세의 종류 */
export type Style = 'bite' | 'swing' | 'throw' | 'cast' | 'leap' | 'ram' | 'puff' | 'dive' | 'butt';
/** glare: 예고·공격의 위협 표정. 눈을 좁히고 가장 밝게 달군다(놀란 눈 'wide'와 다르다) */
export type EyeState = 'open' | 'wide' | 'shut' | 'squint' | 'happy' | 'glare';

export interface Pose {
  anim: Anim | BossAnim; i: number; /** 0~1 */ t: number;
  /** 양수면 납작 */ k: number; /** 전체 배율 */ grow: number; dx: number; dy: number; /** 윗부분이 앞으로 기우는 픽셀 */ lean: number;
  /** 뒷발·앞발의 x 이동과 든 높이 */ feet: readonly [number, number, number, number];
  /** 앞손·뒷손의 이동(픽셀, 양수 y는 아래) */ lead: Pt; off: Pt;
  /** 든 물건의 각도(라디안, 0은 위) */ prop: number;
  eyes: EyeState; /** 입 벌림 0~1 */ mouth: number;
  /** 잎·날개·천의 흔들림 -1~1 */ sway: number; flap: number;
  /** 예고가 모인 정도 0~1(빛·불씨) */ power: number;
  /** 땅에 묻힌 비율 0~1 */ sink: number;
  /** 든 물건이 지난 호(라디안). 0이면 스미어 없음 */ smear: number;
}

export const REST: Pose = { anim: 'idle', i: 0, t: 0, k: 0, grow: 1, dx: 0, dy: 0, lean: 0, feet: [0, 0, 0, 0], lead: [0, 0], off: [0, 0], prop: 0, eyes: 'open', mouth: 0, sway: 0, flap: 0, power: 0, sink: 0, smear: 0 };
export type Part = Partial<Pose>;

const IDLE: readonly Part[] = [
  { k: 0.02, sway: 0, lead: [0, 0], off: [0, 0] },
  { k: 0.09, sway: 0.6, lead: [0, 1], off: [0, 1], prop: 0.06 },
  { k: 0.01, sway: 0.2, lead: [0, 0], off: [0, 0], prop: 0.03 },
  { k: -0.06, sway: -0.7, dy: 0, lead: [1, -1], off: [-1, -1], prop: -0.06 },
];
const MOVE: readonly Part[] = [
  { k: 0.13, dy: 0, lean: 1, feet: [-3, 0, 4, 0], lead: [-1, 1], off: [1, 1], sway: 0.9, prop: 0.1, mouth: 0.15 },
  { k: -0.07, dy: -2, lean: 2, feet: [-4, 1, 2, 0], lead: [-2, 0], off: [2, -1], sway: 0.2, prop: 0, mouth: 0.15 },
  { k: -0.03, dy: -4, lean: 2, feet: [-1, 3, 0, 1], lead: [0, -2], off: [0, -2], sway: -0.9, prop: -0.12, mouth: 0.3 },
  { k: 0.13, dy: 0, lean: 1, feet: [4, 0, -3, 0], lead: [1, 1], off: [-1, 1], sway: 0.9, prop: 0.1, mouth: 0.15 },
  { k: -0.07, dy: -2, lean: 2, feet: [2, 0, -4, 1], lead: [2, -1], off: [-2, 0], sway: 0.2, prop: 0, mouth: 0.15 },
  { k: -0.03, dy: -4, lean: 2, feet: [0, 1, -1, 3], lead: [0, -2], off: [0, -2], sway: -0.9, prop: -0.12, mouth: 0.3 },
];
const HURT: readonly Part[] = [
  { k: 0.26, dx: -3, lean: -3, feet: [-1, 0, 2, 0], lead: [2, -5], off: [-2, -5], eyes: 'shut', mouth: 0.9, sway: -1, flap: -1, prop: -0.5 },
  { k: -0.08, dx: -2, dy: -1, lean: -2, feet: [0, 0, 1, 0], lead: [1, -2], off: [-1, -2], eyes: 'shut', mouth: 0.6, sway: 0.6, flap: 0.5, prop: -0.25 },
];
const SPAWN: readonly Part[] = [
  { sink: 0.8, k: 0.05, eyes: 'squint', sway: 0.6, lead: [0, 3], off: [0, 3] },
  { sink: 0.5, k: -0.05, eyes: 'squint', sway: -0.6, lead: [0, 1], off: [0, 1], dx: 0 },
  { sink: 0.18, k: -0.12, eyes: 'open', mouth: 0.4, sway: -1, lead: [2, -5], off: [-2, -5] },
  { sink: 0, k: -0.14, dy: -4, eyes: 'glare', mouth: 0.8, sway: -0.8, feet: [-1, 1, 1, 1], lead: [2, -6], off: [-2, -6], prop: -0.3 },
  { sink: 0, k: 0.17, eyes: 'open', mouth: 0.2, sway: 1, feet: [-1, 0, 2, 0], lead: [1, 2], off: [-1, 2] },
];
/** 나는 종은 땅이 아니라 공중의 연기 뭉치에서 내려온다 */
const SPAWN_AIR: readonly Part[] = [
  { grow: 0.5, dy: -12, k: 0, eyes: 'shut', sway: 0.6, lead: [0, -1], off: [0, -1] },
  { grow: 0.74, dy: -10, k: -0.06, eyes: 'squint', sway: -0.6, lead: [1, -3], off: [-1, -3] },
  { grow: 0.94, dy: -6, k: -0.12, eyes: 'glare', mouth: 0.7, sway: -1, lead: [2, -5], off: [-2, -5] },
  { grow: 1, dy: -2, k: 0.12, eyes: 'open', mouth: 0.3, sway: 0.8, lead: [1, 1], off: [-1, 1] },
  { k: -0.03, eyes: 'open', mouth: 0.1, sway: 0.2 },
];
const STYLES: Readonly<Record<Style, { windup: readonly Part[]; attack: readonly Part[] }>> = {
  // 물기: 팔은 몸 곁에 두고 몸 전체가 앞으로 쏠려 입을 크게 벌렸다가 2~3픽셀 돌진하며 다문다.
  bite: {
    windup: [
      { k: 0.12, dx: -1, lean: -2, eyes: 'open', mouth: 0.2, lead: [-1, 0], off: [1, 0], prop: -0.1 },
      { k: 0.2, dx: -2, lean: -3, eyes: 'glare', mouth: 0.55, lead: [-1, -1], off: [1, -1], sway: 0.6, prop: -0.2, power: 0.5 },
      { k: 0.26, dx: -3, lean: -4, eyes: 'glare', mouth: 0.85, lead: [-2, -1], off: [1, -1], sway: 1, prop: -0.25, power: 1 },
    ],
    attack: [
      { k: -0.18, dx: 3, dy: -1, lean: 6, feet: [-4, 0, 3, 1], eyes: 'glare', mouth: 1, lead: [1, -1], off: [-1, -1], sway: -1, prop: 0.15 },
      { k: 0.2, dx: 5, lean: 5, feet: [-4, 0, 3, 0], eyes: 'squint', mouth: 0.12, lead: [1, 1], off: [-1, 1], sway: -0.6, prop: 0.2 },
      { k: 0.08, dx: 3, lean: 2, feet: [-2, 0, 2, 0], eyes: 'squint', mouth: 0.25, lead: [0, 1], off: [0, 1], sway: 0.9, prop: 0.1 },
      { k: 0.02, dx: 1, lean: 0, feet: [-1, 0, 1, 0], eyes: 'open', mouth: 0.1, sway: 0.2 },
    ],
  },
  // 휘두르기(곤봉·칼·홀): 무기를 45°→수직→머리 뒤로 들어 올렸다가, 위→앞 45°→바닥으로 내려친다.
  // 이 동작에서 prop은 무기의 절대 각도다(0 위, 양수 앞). 바닥을 치는 프레임에만 과즙빛 휘두름 자국.
  swing: {
    windup: [
      { k: 0.05, dx: -1, lean: -1, lead: [-3, -6], off: [1, 0], prop: 0.6, eyes: 'squint', mouth: 0.35, sway: 0.3 },
      { k: 0.1, dx: -1, lean: -3, lead: [-8, -12], off: [1, 1], prop: -0.1, eyes: 'glare', mouth: 0.65, sway: 0.7, power: 0.5 },
      { k: 0.16, dx: -2, lean: -5, feet: [-1, 0, 1, 0], lead: [-10, -13], off: [2, 1], prop: -1.45, eyes: 'glare', mouth: 0.9, sway: 1, power: 1 },
    ],
    attack: [
      { k: -0.12, dx: 1, dy: -1, lean: 1, feet: [-2, 0, 2, 1], eyes: 'glare', mouth: 1, lead: [-6, -14], off: [-1, 0], sway: -1, prop: -0.35, power: 1 },
      { k: -0.02, dx: 3, lean: 5, feet: [-3, 0, 3, 0], eyes: 'glare', mouth: 1, lead: [3, -8], off: [-2, -1], sway: -0.7, prop: 0.8 },
      { k: 0.18, dx: 4, lean: 7, feet: [-4, 0, 3, 0], eyes: 'squint', mouth: 0.75, lead: [7, 2], off: [-2, 0], sway: 0.8, prop: 1.98, smear: 1.5 },
      { k: 0.04, dx: 2, lean: 2, feet: [-1, 0, 1, 0], mouth: 0.25, lead: [3, 1], prop: 1.75, sway: 0.2 },
    ],
  },
  // 이마 찧기: 뒤로 젖혔다가 앞으로 숙여 찧는다
  butt: {
    windup: [
      { k: 0.08, dx: -1, lean: -2, eyes: 'squint', lead: [-1, 0], off: [1, 0] },
      { k: -0.04, dx: -2, dy: -1, lean: -5, eyes: 'glare', mouth: 0.3, lead: [-1, -1], off: [1, -1], sway: 0.6, power: 0.5 },
      { k: -0.08, dx: -3, dy: -2, lean: -7, eyes: 'glare', mouth: 0.45, lead: [-2, -2], off: [1, -2], sway: 1, power: 1 },
    ],
    attack: [
      { k: 0.04, dx: 2, lean: 7, feet: [-3, 0, 3, 0], eyes: 'squint', mouth: 0.6, lead: [1, 0], off: [-1, 0], sway: -1 },
      { k: 0.24, dx: 4, lean: 9, feet: [-4, 0, 3, 0], eyes: 'shut', mouth: 0.8, lead: [1, 2], off: [-1, 2], sway: -0.6 },
      { k: 0.1, dx: 2, lean: 4, eyes: 'squint', mouth: 0.25, sway: 0.8 },
      { k: 0.02, dx: 1, lean: 1, eyes: 'open', mouth: 0.1, sway: 0.2 },
    ],
  },
  throw: {
    windup: [
      { k: 0.07, dx: -1, lean: -1, lead: [-2, -3], off: [-1, 0], prop: -0.2 },
      { k: 0.12, dx: -2, lean: -2, eyes: 'glare', mouth: 0.3, lead: [-4, -8], off: [-1, 1], sway: 0.5, prop: -0.4, power: 0.5 },
      { k: 0.18, dx: -3, lean: -4, eyes: 'glare', mouth: 0.6, lead: [-6, -11], off: [-1, 2], sway: 1, prop: -0.5, power: 1 },
    ],
    attack: [
      { k: -0.1, dx: 2, dy: -1, lean: 3, feet: [-3, 0, 2, 1], mouth: 1, lead: [4, -8], off: [-3, 1], sway: -1, prop: 0.6, power: 0.4 },
      { k: 0.04, dx: 3, lean: 4, feet: [-4, 0, 2, 0], mouth: 0.8, lead: [6, 0], off: [-3, 1], sway: -0.6, prop: 1.1 },
      { k: 0.12, dx: 2, lean: 2, feet: [-2, 0, 1, 0], eyes: 'happy', mouth: 0.5, lead: [3, 4], sway: 0.6, prop: 0.8 },
      { k: 0.02, mouth: 0.1, lead: [1, 1], prop: 0.2 },
    ],
  },
  cast: {
    windup: [
      { k: 0.08, lean: 0, lead: [0, -3], off: [0, -2], mouth: 0.15, power: 0.2, prop: -0.1 },
      { k: 0.02, dy: -1, eyes: 'glare', mouth: 0.35, lead: [0, -7], off: [0, -6], sway: -0.6, power: 0.6, prop: 0 },
      { k: 0.14, eyes: 'glare', mouth: 0.6, lead: [1, -9], off: [-1, -8], sway: 0.8, power: 1, prop: 0.08 },
    ],
    attack: [
      { k: -0.14, dy: -2, eyes: 'glare', mouth: 1, lead: [3, -10], off: [-3, -10], sway: -1, power: 1, prop: 0.2 },
      { k: -0.04, dx: 1, lean: 2, mouth: 1, lead: [4, -3], off: [-3, -4], sway: -0.5, power: 0.7, prop: 0.7 },
      { k: 0.13, dx: 1, lean: 1, mouth: 0.6, lead: [3, 1], off: [-2, 0], sway: 0.8, power: 0.3, prop: 0.5 },
      { k: 0.03, mouth: 0.1, prop: 0.15 },
    ],
  },
  leap: {
    windup: [
      { k: 0.14, dx: -1, lead: [-1, 1], off: [1, 1] },
      { k: 0.26, dx: -1, lean: 0, eyes: 'glare', mouth: 0.1, lead: [-2, 2], off: [1, 2], sway: 0.6, feet: [-2, 0, 2, 0], power: 0.5 },
      { k: 0.34, dx: -2, lean: 1, eyes: 'glare', mouth: 0.2, lead: [-3, 3], off: [2, 3], sway: 1, feet: [-3, 0, 3, 0], power: 1 },
    ],
    attack: [
      { k: -0.22, dy: -7, lean: 3, feet: [-3, 2, -1, 3], eyes: 'glare', mouth: 1, lead: [2, -7], off: [-3, -7], sway: -1 },
      { k: -0.1, dx: 2, dy: -9, lean: 2, feet: [-2, 6, 2, 7], mouth: 1, lead: [3, -6], off: [-3, -6], sway: -0.8 },
      { k: 0.32, dx: 3, feet: [-4, 0, 4, 0], eyes: 'shut', mouth: 0.5, lead: [3, 3], off: [-3, 3], sway: 1 },
      { k: -0.04, dx: 2, feet: [-1, 0, 1, 0], eyes: 'open', mouth: 0.2, sway: -0.3 },
    ],
  },
  ram: {
    windup: [
      { k: 0.08, dx: -1, lean: 2, feet: [-2, 0, 1, 0], lead: [-2, 1], off: [-1, 1], eyes: 'squint' },
      { k: 0.13, dx: -3, lean: 4, feet: [-4, 0, 2, 2], eyes: 'glare', lead: [-4, 1], off: [-2, 1], sway: 0.6, power: 0.5 },
      { k: 0.18, dx: -4, lean: 5, feet: [-3, 2, 3, 0], eyes: 'glare', mouth: 0.2, lead: [-5, 0], off: [-3, 0], sway: 1, power: 1 },
    ],
    attack: [
      { k: -0.12, dx: 3, dy: -2, lean: 8, feet: [-6, 1, 1, 1], eyes: 'squint', mouth: 0.6, lead: [-5, -1], off: [-6, -1], sway: -1 },
      { k: -0.04, dx: 5, dy: -1, lean: 8, feet: [2, 1, -6, 0], eyes: 'squint', mouth: 0.6, lead: [-6, 0], off: [-6, 0], sway: -1 },
      { k: 0.16, dx: 4, lean: 5, feet: [-4, 0, 3, 0], eyes: 'shut', mouth: 0.8, lead: [2, 1], off: [-3, 1], sway: 0.9 },
      { k: 0.03, dx: 1, lean: 1, eyes: 'open', mouth: 0.1, sway: 0.2 },
    ],
  },
  puff: {
    windup: [
      { k: 0.1, grow: 0.97, eyes: 'open', power: 0.25 },
      { k: 0.0, grow: 1.08, eyes: 'glare', mouth: 0.2, lead: [2, -2], off: [-2, -2], sway: 0.7, power: 0.6 },
      { k: -0.02, grow: 1.17, dx: 1, eyes: 'glare', mouth: 0.35, lead: [3, -4], off: [-3, -4], sway: 1, power: 1 },
    ],
    attack: [
      { k: -0.08, grow: 1.2, dy: -2, eyes: 'glare', mouth: 1, lead: [4, -5], off: [-4, -5], sway: -1, power: 1 },
      { k: 0.24, grow: 1.02, eyes: 'shut', mouth: 1, lead: [4, 0], off: [-4, 0], sway: 1, power: 0.6 },
      { k: 0.1, grow: 0.94, eyes: 'squint', mouth: 0.5, lead: [1, 2], off: [-1, 2], sway: -0.4 },
      { k: 0.0, grow: 0.98, mouth: 0.1 },
    ],
  },
  dive: {
    windup: [
      { k: 0.06, dy: -2, lean: -1, flap: -0.8, lead: [-1, -1] },
      { k: 0.12, dy: -4, dx: -2, lean: -3, eyes: 'glare', mouth: 0.3, flap: -1, sway: 0.6, power: 0.5 },
      { k: 0.16, dy: -5, dx: -3, lean: -4, eyes: 'glare', mouth: 0.5, flap: -1.2, sway: 1, power: 1 },
    ],
    attack: [
      { k: -0.14, dx: 3, dy: 1, lean: 5, eyes: 'glare', mouth: 1, flap: 0.8, sway: -1 },
      { k: -0.1, dx: 5, dy: 4, lean: 6, eyes: 'glare', mouth: 1, flap: 1, sway: -1 },
      { k: 0.18, dx: 3, dy: 3, lean: 2, eyes: 'squint', mouth: 0.3, flap: 0.2, sway: 0.8 },
      { k: 0.02, dx: 1, dy: 1, mouth: 0.1, flap: -0.5, sway: 0 },
    ],
  },
};

/** 동작과 프레임 번호의 자세. float면 걷기가 둥실거림이 된다. */
export function poseOf(anim: Anim, i: number, style: Style, float: boolean): Pose {
  const info = ANIM_INFO[anim], t = info.loop ? i / info.n : i / Math.max(1, info.n - 1);
  const table = anim === 'idle' ? IDLE : anim === 'move' ? MOVE : anim === 'hurt' ? HURT : anim === 'spawn' ? (float ? SPAWN_AIR : SPAWN) : STYLES[style][anim];
  let p: Pose = { ...REST, ...table[i], anim, i, t };
  // 예고는 입을 점점 벌려 톱니를 드러낸다
  if (anim === 'windup') p = { ...p, mouth: Math.max(p.mouth, 0.3 + i * 0.3) };
  if (float && anim === 'idle') p = { ...p, k: p.k * 0.5, dy: [0, -1, -2, -1][i], flap: wave(t) };
  if (float && anim === 'move') p = { ...p, k: wave(t, 0.25) * 0.04, dy: Math.round(wave(t) * 1.6) - 1, lean: 3, feet: [0, 0, 0, 0], flap: wave(i / 3), sway: wave(t), lead: [-1, Math.round(wave(t))], off: [-1, Math.round(wave(t, 0.5))] };
  return p;
}

/* ───────────────────────── 종 정의 ───────────────────────── */

export type Gut = 'flesh' | 'rock' | 'ice' | 'metal' | 'smoke' | 'lava' | 'gem' | 'snow' | 'paper' | 'gold' | 'bone' | 'goo' | 'prism';
export interface Species {
  id: string; w: number; h: number; /** 발밑 아래 여백 */ pad?: number; rx: number; ry: number; /** 다리 길이(떠 있으면 바닥까지 높이) */ leg: number; float?: boolean; style: Style; gut: Gut;
  body: Ramp; leaf: Ramp; accent: Ramp; limb: Ramp;
  draw(r: Rig): void;
  /** 죽을 때 튀는 소품 조각(외곽선까지 그린 그림) */ props?: () => PixelBuf[];
}

/** 얼굴 성격(데이터 art.face와 역할에서 고른다) */
export type Persona = 'brute' | 'fume' | 'sly' | 'dumb' | 'sleepy' | 'grin' | 'calm' | 'royal' | 'hollow';
/** 입 모양: 톱니·꽉 문 사각 이·한쪽 올린 비웃음·처져 벌린 이 빠진 입·주걱턱 송곳니·가로 균열·찢어진 웃음·송곳니 둘·뾰로통·꿰맨 이. 뻐드렁니(buck)·놀란 입은 쓰지 않는다 */
export type MouthKind = 'jag' | 'grit' | 'smirk' | 'slack' | 'tusks' | 'crack' | 'wide' | 'fangs' | 'pout' | 'stitch' | 'none';
const DEFAULT_MOUTH: Readonly<Record<Persona, MouthKind>> = { brute: 'jag', fume: 'grit', sly: 'smirk', dumb: 'tusks', sleepy: 'crack', grin: 'wide', calm: 'fangs', royal: 'pout', hollow: 'stitch' };
/** 눈빛 계열: 노랑(기본)·주황(불)·청록(얼음)·연두(풀·독)·보라(어둠). 같은 찡그린 규칙 안의 변주 */
export type EyeInk = 'gold' | 'ember' | 'ice' | 'venom' | 'void';
const EYE_INK: Readonly<Record<EyeInk, { glow: Ink; hot: Ink; shade: Ink }>> = {
  gold: { glow: M('gold4'), hot: M('lemon'), shade: M('ember2') },
  ember: { glow: M('ember2'), hot: M('gold4'), shade: M('ember1') },
  ice: { glow: M('teal4'), hot: M('frost'), shade: M('teal3') },
  venom: { glow: M('acid2'), hot: M('sprout'), shade: M('acid1') },
  void: { glow: M('plum4'), hot: M('lilac'), shade: M('plum3') },
};
export interface FaceOpts {
  w?: number; h?: number; gap?: number; y?: number; x?: number; slant?: number; ink?: EyeInk; mouth?: MouthKind; /** 눈은 따로 그린다 */ noEyes?: boolean;
  mw?: number; my?: number; rest?: number; open?: number; pitch?: number; bite?: number; line?: Ink; glow?: Ink; hot?: Ink; shade?: Ink; toothInk?: Ink; toothShade?: Ink; ember?: Ramp; lower?: boolean; hurt?: ShutKind;
}
export interface CrownOpts { ramp?: Ramp; n?: number; len?: number; width?: number; spread?: number; droop?: number; stem?: number; y?: number; x?: number; curl?: number; stemRamp?: Ramp; seed?: number; rise?: number; turn?: number }
/** 먼 눈만 바꾸는 값(짝눈·치켜든 눈썹). dw·dh는 크기 차, dy는 세로 어긋남 */
export type FarEye = Partial<EyeOpts> & { dw?: number; dh?: number; dy?: number };

/* ───────────────────────── 골격 ───────────────────────── */

export interface BodyOpts {
  ramp?: Ramp; /** 초타원 지수(2 원, 4 네모) */ n?: number; /** 양수면 아래가 넓다 */ pear?: number; ribs?: number; rib?: number; gloss?: boolean; shade?: ShadeOpts; /** 어깨가 파인 정도 */ dimple?: number;
  /** 꼭지가 드리우는 그늘 크기. 0이면 없음 */ cap?: number; /** 직접 만든 윤곽(몸 좌표가 아닌 버퍼 좌표) */ shape?: Shape; form?: Form; /** 몸을 칠한 뒤 얼굴 앞에 부른다 */ skin?: (b: PixelBuf, s: Shape) => void; face?: (b: PixelBuf, s: Shape) => void; ink?: Ink;
  /** 어두운 몸이 바닥에 묻히지 않게 왼쪽 위 가장자리 1픽셀을 이 색으로 */ rim?: Ink;
}

/**
 * 입 크기. 아픔(hurt)은 벌린 'O'가 아니라 이를 악문 찡그림이다: 양 끝이 처지고 위아래 이가 맞물린 낮은 입.
 * 보스의 흘러내리는 빛줄기도 같은 값을 쓴다.
 */
export function mouthGeom(p: Pose, o: { w: number; rest?: number; open?: number; curve?: number }): { w: number; h: number; curve: number; hurt: boolean } {
  const k = p.mouth, hurt = p.anim === 'hurt', rest = o.rest ?? 2, open = o.open ?? 7, h = rest + (open - rest) * k;
  return hurt ? { w: o.w * 0.86, h: Math.max(rest * 1.15, open * 0.46), curve: -1.8, hurt } : { w: o.w * (1 - k * 0.06), h, curve: o.curve ?? 2, hurt };
}
/** 찡그린 입의 이: 종의 이 모양은 두되 웃음기(비웃음·뻐드렁니)는 빼고 아랫니까지 맞문다 */
export function hurtTeeth(o: MouthOpts): MouthOpts {
  const t = o.teeth ?? 'jag';
  return { curve: -1.8, smirk: 0, teeth: t === 'buck' || t === 'one' ? 'square' : t, lower: t !== 'none', tongue: 0 };
}

export class Rig {
  readonly b: PixelBuf;
  readonly rx: number; readonly ry: number; readonly cx: number; readonly cy: number; readonly top: number; readonly bot: number; readonly ground: number;
  /** 얼굴 가운데(정수) */ readonly fx: number; readonly fy: number;
  readonly u: number;
  constructor(readonly s: Species, readonly p: Pose) {
    this.b = createBuf(s.w, s.h);
    const q = squash(p.k);
    this.rx = s.rx * p.grow * q.sx;
    this.ry = s.ry * p.grow * q.sy;
    this.u = s.rx / 12;
    this.ground = s.h - 3 - (s.pad ?? 0);
    this.bot = this.ground - s.leg * (s.float ? 1 : 1 - Math.max(0, p.k) * 1.1) + p.dy;
    this.cx = s.w / 2 + p.dx;
    this.cy = this.bot - this.ry;
    this.top = this.bot - this.ry * 2;
    this.fx = Math.round(this.cx + this.rx * 0.17 + this.shear(this.cy));
    this.fy = Math.round(this.cy);
  }
  /** 높이 y에서 기울기로 밀리는 픽셀 */
  shear(y: number): number { return (this.p.lean * (this.bot - y)) / Math.max(1, this.ry * 2); }
  /** 몸 좌표(-1~1) → 버퍼 좌표 */
  at(u: number, v: number): [number, number] { const y = this.cy + v * this.ry; return [this.cx + u * this.rx + this.shear(y), y]; }
  sheared(f: Shape): Shape {
    const m = Math.abs(this.p.lean) + 2, g: Shape = (x, y) => f(x - this.shear(y), y);
    if (f.box) g.box = [f.box[0] - m, f.box[1], f.box[2] + m, f.box[3]];
    return g;
  }
  /** 따로 그려 외곽선을 두른 뒤 얹는다. */
  part(draw: (b: PixelBuf) => void, opts: { line?: Ink; under?: boolean; outline?: boolean } = {}): void {
    const b = createBuf(this.s.w, this.s.h);
    draw(b);
    // 그려진 부분만 잘라 외곽선을 두른다(큰 보스에서 크게 빨라진다).
    const box = bounds(b);
    if (!box) return;
    const c = crop(b, box.x - 1, box.y - 1, box.w + 2, box.h + 2);
    if (opts.outline ?? true) outline(c, opts.line !== undefined ? { color: opts.line } : {});
    blit(this.b, c, box.x - 1, box.y - 1, { mode: opts.under ? 'under' : 'over' });
  }
  /** 몸 윤곽 */
  bodyShape(o: BodyOpts = {}): Shape {
    const { cx, cy, rx, ry } = this, n = o.n ?? 2.35, pear = o.pear ?? 0, dimple = o.dimple ?? 0.06;
    return this.sheared(boxed((x, y) => {
      const v = (y - cy) / ry;
      if (v < -1.05 || v > 1.05) return false;
      const u = (x - cx) / (rx * (1 + pear * v));
      const dip = v < 0 ? dimple * Math.exp(-(u * u) * 9) * 1.6 : 0;
      return Math.abs(u) ** n + Math.abs(v < 0 ? v - dip : v) ** n <= 1;
    }, cx - rx * (1 + Math.abs(pear)) - 1, cy - ry - 1, cx + rx * (1 + Math.abs(pear)) + 1, cy + ry + 1));
  }
  /** 호박처럼 세로로 파인 골. shade의 texture에 넣는다. */
  ribs(count = 5, depth = 0.16): (x: number, y: number) => number {
    const { cx, cy, rx, ry } = this;
    return (px, py) => {
      const y = py + 0.5, v = (y - cy) / ry, hw = rx * Math.sqrt(Math.max(0.05, 1 - v * v)), u = Math.max(-1, Math.min(1, (px + 0.5 - cx - this.shear(y)) / hw));
      const lon = Math.asin(u) - 0.36, c = Math.abs((((lon * count) / Math.PI) % 1 + 1) % 1 - 0.5) * 2;
      const fade = v < 0 ? 1 : Math.max(0, 1 - v * 1.1) * 0.7 + 0.15;
      return (c > 0.78 ? -depth * (c - 0.78) * 4.5 : c > 0.5 && c < 0.7 ? depth * 0.18 : 0) * fade;
    };
  }
  /** 왼쪽 위의 모양 있는 하이라이트 */
  gloss(b: PixelBuf, ramp: Ramp, k = 1): void {
    const [x0, y0] = this.at(-0.66, -0.28), [x1, y1] = this.at(-0.6, -0.72), [x2, y2] = this.at(-0.2, -0.78);
    const w = Math.max(1.4, 2.3 * this.u * k);
    paint(b, strokeShape([[x0, y0], [x1, y1], [x2, y2]], w, w * 0.55), ramp[T.LIGHT], { mode: 'atop' });
    paint(b, strokeShape([[x0 + 0.4, y0 - this.ry * 0.14], [x1 + 0.6, y1 + 0.6], [x2 - this.rx * 0.2, y2 + 0.4]], w * 0.62, w * 0.4), ramp[T.SHINE], { mode: 'atop' });
    const [dx, dy] = this.at(-0.7, -0.06);
    setIf(b, Math.floor(dx), Math.floor(dy), ramp[T.LIGHT]);
  }
  /** 몸 한 덩이: 명암 → skin → 얼굴 → 외곽선 */
  body(o: BodyOpts = {}): Shape {
    const ramp = o.ramp ?? this.s.body, s = o.shape ?? this.bodyShape(o), ribs = o.ribs ?? 5;
    const f = o.form ?? ((): Form => { const g = form.sphere(this.cx, this.cy, this.rx * 1.02, this.ry * 1.02); return (x, y, l) => g(x - this.shear(y), y, l); })();
    this.part((b) => {
      shade(b, s, ramp, f, { gloss: 0, bounce: 0.8, contrast: 1.08, ...(ribs ? { texture: this.ribs(ribs, o.rib ?? 0.16) } : {}), ...o.shade });
      o.skin?.(b, s);
      if (o.rim !== undefined) rimLight(b, o.rim, { dir: [-1, -0.9], strength: 1 });
      if (o.gloss ?? true) this.gloss(b, ramp);
      const cap = o.cap ?? 8.5;
      if (cap > 0) { const [tx, ty] = this.at(0.06, -1); stepTones(b, shape.and(s, shape.ellipse(tx, ty + cap * 0.42 * this.u, cap * 0.95 * this.u, cap * 0.44 * this.u)), -1, { ramps: [ramp] }); }
      o.face?.(b, s);
    }, o.ink !== undefined ? { line: o.ink } : {});
    return s;
  }

  /** 두 눈. y는 얼굴 가운데에서의 세로 거리 */
  eyes(b: PixelBuf, o: EyeOpts & { w: number; h: number; gap?: number; y?: number; x?: number; hurt?: ShutKind; far?: number; thick?: number; wideBrow?: boolean; farEye?: FarEye }): void {
    const st = this.p.eyes, gap = o.gap ?? 3, line = o.line ?? this.s.body[T.LINE];
    let w = o.w, h = o.h;
    const cx = this.fx + (o.x ?? 0), cy = this.fy + (o.y ?? -2);
    if (st === 'wide') { w += w >= 5 ? 1 : 0; h += h >= 6 ? 2 : 1; }
    const far = Math.max(2, w - (o.far ?? (w >= 5 ? 1 : 0)));
    const lx = cx - Math.ceil(gap / 2) - w, rx = cx + Math.floor(gap / 2), y = Math.round(cy - h / 2);
    if (st === 'shut' && (o.hurt ?? 'hurt') !== 'sleep' && o.hurt !== 'happy') {
      // 아픔·충격: 감은 꺾쇠('><') 대신 짓눌린 틈으로 노려보는 찡그림
      const fe = o.farEye ?? {}, fw = Math.max(2, far + (fe.dw ?? 0)), fh = Math.max(2, h + (fe.dh ?? 0));
      const W: EyeOpts = { ...o, line, glow: o.glow ?? M('gold4'), hot: o.hot ?? M('lemon'), shade: o.shade ?? M('ember2') };
      winceEye(b, lx, y, w, h, true, W);
      winceEye(b, rx, y + (fe.dy ?? 0) + Math.round((h - fh) / 2), fw, fh, false, W);
      return;
    }
    if (st === 'shut' || st === 'happy') {
      const kind: ShutKind = st === 'happy' ? 'happy' : o.hurt ?? 'hurt', hh = Math.max(3, Math.min(h, 5));
      shutEye(b, lx, y + Math.max(0, Math.floor((h - hh) / 2)), w, hh, kind, true, line, o.thick ?? (w >= 7 ? 2 : 1));
      shutEye(b, rx, y + Math.max(0, Math.floor((h - hh) / 2)), far, hh, kind, false, line, o.thick ?? (w >= 7 ? 2 : 1));
      return;
    }
    const fe = o.farEye ?? {}, fh = Math.max(2, h + (fe.dh ?? 0)), fy = y + (fe.dy ?? 0) + Math.round((h - fh) / 2);
    let e: EyeOpts = { ...o, line };
    const { dw: _dw, dh: _dh, dy: _dy, ...feo } = fe;
    void _dw; void _dh; void _dy;
    if (st === 'wide') { const pw = o.pupil?.[0] ?? 2; e = { ...e, lid: 0, low: 0, slant: (o.slant ?? 0) * 0.45, pupil: pw > 0 ? [Math.max(1, pw - 1), Math.max(1, (o.pupil?.[1] ?? 2) - 1)] : [0, 0], n: 2.2 }; }
    if (st === 'squint') e = { ...e, lid: Math.max(o.lid ?? 0, 0.34), low: 0.12 };
    if (st === 'glare') { const pw = o.pupil?.[0] ?? 2, ph = o.pupil?.[1] ?? 2; e = { ...e, lid: Math.max(o.lid ?? 0, 0.4), low: 0.14, slant: (o.slant ?? 0) + 2, glow: o.hot ?? M('lemon'), hot: M('cream'), pupil: pw > 0 ? [Math.max(1, pw - 1), Math.max(1, ph - 1)] : [0, 0], glint: false }; }
    eye(b, lx, y, w, h, true, e);
    // 먼 눈만 다르게(짝눈·치켜든 눈썹). 위협 표정(glare)에서는 두 눈이 같이 좁혀진다
    const ef: EyeOpts = st === 'glare' || st === 'squint' ? { ...e, ...(feo.look ? { look: feo.look } : {}) } : { ...e, ...feo };
    eye(b, rx, fy, Math.max(2, far + (fe.dw ?? 0)), fh, false, ef);
  }
  /**
   * 악당 얼굴 규칙: 모든 적이 같은 그리기 규칙을 쓴다(몸 선 색 외곽선, 빛나는 눈알 = 흰자 크기는 종의 w×h, 작은 눈동자, 톱니 계열 이빨).
   * 종의 성격은 눈 모양·입 모양·눈빛 계열로 준다(Persona·EyeInk). 금지: 선글라스·고글·흰 동그라미 눈·혀·분홍 볼.
   * 예고·공격(glare)에서는 어떤 성격이든 눈을 좁히고 가장 밝게 달군다.
   */
  face(b: PixelBuf, kind: Persona, o: FaceOpts = {}): void {
    const w = o.w ?? 6, h = o.h ?? w, line = o.line ?? this.s.body[T.LINE], fam = EYE_INK[o.ink ?? 'gold'];
    const ink3 = { glow: o.glow ?? fam.glow, hot: o.hot ?? fam.hot, shade: o.shade ?? fam.shade };
    const base = { w, h, gap: o.gap ?? 4, y: o.y ?? -2, ...(o.x !== undefined ? { x: o.x } : {}), line, n: 2.8, ...ink3, ...(o.hurt ? { hurt: o.hurt } : {}) };
    const small = w <= 4;
    const E: Readonly<Record<Persona, Parameters<Rig['eyes']>[1]>> = {
      // 화남: 안쪽으로 기운 V자 눈썹
      brute: { ...base, slant: o.slant ?? Math.max(2.5, w * 0.84), lid: 0.16, pupil: [2, 2], look: [0.5, 0.5], brow: 1 },
      // 부글부글: 무겁게 내리깐 눈꺼풀, 먼 눈이 더 감겨 씰룩인다
      fume: { ...base, slant: o.slant ?? w * 0.9, lid: 0.36, low: 0.16, pupil: [2, small ? 1 : 2], look: [0.4, 0.2], brow: small ? 1 : 2, farEye: { lid: 0.5, slant: w * 1.1 } },
      // 교활: 가늘게 뜬 곁눈질, 먼 눈썹 하나만 치켜든다
      sly: { ...base, slant: o.slant ?? w * 0.6, lid: 0.42, low: 0.08, pupil: [2, small ? 1 : 2], look: [1.6, 0.2], brow: 1, farEye: { lid: 0.18, slant: -w * 0.25, browLift: small ? 0 : 1, look: [1.4, 0] } },
      // 둔함: 짝눈. 찡그린 큰 눈과 처진 작은 눈이 서로 다른 데를 본다
      dumb: { ...base, n: 2.2, slant: o.slant ?? w * 0.45, lid: 0.1, pupil: [2, 2], look: [-0.9, 0.6], brow: 1, farEye: { dw: small ? -1 : -2, dh: small ? -1 : -2, dy: 1, slant: -w * 0.4, lid: 0.04, brow: 0, look: [1, -0.6] } },
      // 졸림: 반쯤 덮은 평평한 눈꺼풀과 다크서클, 아래를 노려보는 눈
      sleepy: { ...base, slant: o.slant ?? w * 0.25, lid: 0.52, pupil: [2, 1], look: [0.4, 0.9], brow: 0 },
      // 미친 웃음: 위는 V자로 찡그리고 아래가 솟은 반달 눈
      grin: { ...base, slant: o.slant ?? w * 0.85, lid: 0.12, arch: small ? 0.3 : 0.34, pupil: [small ? 1 : 2, small ? 1 : 2], look: [0.5, -0.2], brow: 1 },
      // 음흉한 여유: 위아래로 좁은 렌즈 눈, 앞을 똑바로
      calm: { ...base, slant: o.slant ?? w * 0.2, lid: 0.42, arch: 0.22, pupil: [2, 2], look: [0.9, 0.2], brow: 0 },
      // 왕족: 내리깐 눈으로 내려다보고, 눈썹은 높이 치켜든다
      royal: { ...base, n: 3, slant: o.slant ?? w * 0.1, lid: 0.34, pupil: [2, 2], look: [0.6, 1], brow: 2, browLift: small ? 0 : 1 },
      // 빈 눈: 어두운 눈구멍 속에 빛 한 점만
      hollow: { ...base, slant: o.slant ?? w * 0.7, lid: 0.12, glow: M('umber'), hot: M('umber'), shade: M('ink'), pupil: [2, 2], look: [0.5, 0.3], pupilInk: ink3.glow, glint: false, brow: 1 },
    };
    if (!o.noEyes) this.eyes(b, E[kind]);
    if (!o.noEyes && kind === 'sleepy' && this.p.eyes !== 'shut' && this.p.eyes !== 'happy') {
      // 다크서클: 눈 아래 한 줄을 몸 그늘색으로
      const g = o.gap ?? 4, cx = this.fx + (o.x ?? 0), y = Math.round(this.fy + (o.y ?? -2) - h / 2) + h + 1, far = Math.max(2, w - (w >= 5 ? 1 : 0));
      for (const [x0, n] of [[cx - Math.ceil(g / 2) - w, w], [cx + Math.floor(g / 2), far]] as const) for (let i = 1; i < n - 1; i++) setIf(b, x0 + i, y, this.s.body[T.SHADE]);
    }
    const mw = o.mw ?? w * 2.6, my = o.my ?? 3, X = o.x !== undefined ? { x: o.x } : {};
    const T0 = { line, ...(o.toothInk !== undefined ? { toothInk: o.toothInk } : {}), ...(o.toothShade !== undefined ? { toothShade: o.toothShade } : {}), ...(o.ember ? { ember: o.ember } : {}) };
    const pitch = o.pitch ?? Math.max(2, Math.round(mw / 4)), bite = o.bite ?? Math.max(1.4, mw * 0.19), rest = o.rest ?? Math.max(2, mw * 0.25);
    const M0 = { w: mw, y: my, ...X, rest, open: o.open ?? Math.max(4, mw * 0.5), ...T0 };
    const m: MouthKind = o.mouth ?? DEFAULT_MOUTH[kind];
    if (m === 'none') return;
    if (m === 'crack' && this.p.mouth < 0.28 && this.p.anim !== 'hurt') { this.crackMouth(b, mw * 0.82, my, line, o.x ?? 0); return; }
    const M1: Readonly<Record<Exclude<MouthKind, 'none'>, Parameters<Rig['mouth']>[1]>> = {
      jag: { ...M0, curve: Math.max(1.5, mw * 0.19), teeth: 'jag', pitch, bite, turn: 0.14, lower: o.lower ?? true },
      grit: { ...M0, rest: Math.max(rest, mw * 0.3), curve: -0.6, teeth: 'square', pitch: Math.max(2, pitch - 1), bite: Math.max(1.2, bite * 0.8), turn: 0.1, tongue: 0, lower: true },
      smirk: { ...M0, w: mw * 0.8, rest: Math.max(1.6, rest * 0.7), curve: 1.4, smirk: small ? 1.5 : 3, teeth: 'fangs', bite: Math.max(1.6, bite), lower: false, tongue: 0 },
      slack: { ...M0, w: mw * 0.82, curve: -1.2, teeth: 'sparse', pitch, bite: Math.max(1.6, bite * 1.1), turn: 0.32, lower: true, tongue: 0 },
      tusks: { ...M0, curve: -1.6, teeth: 'tusks', bite: Math.max(2, bite * 1.2), turn: 0.14, tongue: 0 },
      crack: { ...M0, curve: 0.5, teeth: 'sparse', pitch, bite, turn: 0.14, lower: true, tongue: 0 },
      wide: { ...M0, w: mw * 1.12, rest: Math.max(rest, mw * 0.28), curve: Math.max(2.4, mw * 0.3), teeth: 'jag', pitch: Math.max(2, pitch - 1), bite: bite * 0.9, turn: 0.12, lower: true, tongue: 0 },
      fangs: { ...M0, w: mw * 0.78, rest: Math.max(1.4, rest * 0.6), curve: 2, teeth: 'fangs', bite: Math.max(1.8, bite * 1.1), lower: false, tongue: 0 },
      pout: { ...M0, w: mw * 0.6, rest: Math.max(1.4, rest * 0.6), curve: -1.2, teeth: 'fangs', bite: Math.max(1.4, bite * 0.8), lower: false, tongue: 0 },
      stitch: { ...M0, curve: 0, teeth: 'square', pitch: Math.max(2, pitch - 1), bite, turn: 0.1, tongue: 0 },
    };
    this.mouth(b, M1[m]);
  }
  /** 가로로 갈라진 금 같은 다문 입(졸린 얼굴). 지그재그 1픽셀 선, 아래에 이빨 끝 두 점 */
  crackMouth(b: PixelBuf, w: number, y: number, line: Ink, dx = 0): void {
    const n = Math.max(3, Math.round(w)), x0 = Math.round(this.fx + dx - n / 2 + 0.5), yy = this.fy + Math.round(y) + 1;
    for (let i = 0; i < n; i++) { const j = (i % 4 === 1 ? -1 : i % 4 === 3 ? 1 : 0) + (i === 0 || i === n - 1 ? -1 : 0); setIf(b, x0 + i, yy + j, line); }
    for (const q of [0.3, 0.72]) setIf(b, x0 + Math.round((n - 1) * q), yy + 1, M('cream'));
  }
  /** 예전 이름: 화난 얼굴(brute) */
  villain(b: PixelBuf, o: FaceOpts = {}): void { this.face(b, 'brute', o); }
  /** 입. 다문 높이 rest에서 벌린 높이 open까지 */
  mouth(b: PixelBuf, o: MouthOpts & { w: number; rest?: number; open?: number; y?: number; x?: number }): void {
    const g = mouthGeom(this.p, o);
    mouth(b, this.fx + (o.x ?? 0) + 0.5, this.fy + (o.y ?? 4), g.w, g.h, { line: this.s.body[T.LINE], ...o, ...(g.hurt ? hurtTeeth(o) : {}) });
  }

  /** 발 하나(0 뒤, 1 앞) */
  foot(i: 0 | 1, o: { ramp?: Ramp; spread?: number; len?: number; h?: number; kind?: 'boot' | 'root' | 'claw' | 'stick' } = {}): void {
    const { p, u } = this, ramp = o.ramp ?? this.s.limb, sp = (o.spread ?? 0.46) * this.s.rx;
    const ox = p.feet[i * 2] * u * 0.8, lift = p.feet[i * 2 + 1] * u + (p.dy < 0 ? Math.max(0, -p.dy - 2) * 0.7 : 0);
    const x = this.cx - p.dx * 0.7 + (i === 0 ? -sp : sp) + ox + (i === 0 ? -0.5 : 1), y = this.ground - lift, len = (o.len ?? 3.6) * u, hh = (o.h ?? 2.3) * Math.max(0.8, u), kind = o.kind ?? 'boot';
    this.part((b) => {
      const hipX = this.cx + (i === 0 ? -sp : sp) * 0.85, hipY = this.bot - this.ry * 0.25;
      tube(b, hipX, hipY, x - 0.5, y - hh * 1.1, (kind === 'stick' ? 1.1 : 1.8) * u, (kind === 'stick' ? 1 : 1.6) * u, ramp, { gloss: 0, bias: i === 0 ? -0.18 : -0.04 });
      const s = kind === 'claw'
        ? shape.union(shape.ellipse(x, y - hh * 0.7, len * 0.75, hh * 0.75), shape.poly([[x + len * 0.1, y - hh], [x + len * 1.25, y], [x - len * 0.2, y]]), shape.poly([[x - len * 0.6, y - hh * 0.8], [x - len * 1.1, y], [x, y]]))
        : shape.and(shape.union(shape.ellipse(x + len * 0.25, y - hh * 0.75, len, hh), shape.ellipse(x - len * 0.25, y - hh, len * 0.7, hh * 1.05)), shape.rect(0, 0, 999, y));
      shade(b, s, ramp, form.sphere(x, y - hh, len * 1.15, hh * 1.25), { gloss: 0, bias: i === 0 ? -0.12 : 0.04 });
      if (kind === 'boot') stepTones(b, shape.and(s, shape.rect(0, y - 1, 999, 1)), -1);
    });
  }
  feet(o: Parameters<Rig['foot']>[1] = {}): void { this.foot(0, o); this.foot(1, o); }

  /** 손 위치(버퍼 좌표). side 'lead'는 앞(오른쪽) */
  hand(side: 'lead' | 'off', o: { reach?: number; y?: number } = {}): [number, number] {
    const d = side === 'lead' ? this.p.lead : this.p.off, k = side === 'lead' ? 1 : -1, reach = o.reach ?? 4.2;
    const [x, y] = this.at(k, 0.12);
    return [x + k * reach * this.u + d[0] * this.u, Math.min(this.ground - 2 * this.u, y + (o.y ?? 2) * this.u + d[1] * this.u)];
  }
  /** 덩굴 팔과 주먹. 손 위치를 돌려준다. */
  arm(side: 'lead' | 'off', o: { ramp?: Ramp; reach?: number; y?: number; w?: number; fist?: number; from?: Pt; fistRamp?: Ramp; spikes?: boolean; bias?: number } = {}): [number, number] {
    const ramp = o.ramp ?? this.s.limb, k = side === 'lead' ? 1 : -1, [hx, hy] = this.hand(side, o), w = Math.max(2.2, (o.w ?? 3) * this.u), fr = (o.fist ?? 2.5) * this.u;
    const [sx, sy] = o.from ?? this.at(k * (side === 'lead' ? 0.95 : 0.88), 0.2), mx = (sx + hx) / 2 + k * 1.6 * this.u, my = Math.max(sy, hy) + 1.2 * this.u;
    this.part((b) => {
      tubeCurve(b, [[sx, sy], [mx, my], [hx, hy]], w, w * 0.85, ramp, { gloss: 0, bias: (o.bias ?? 0) + (side === 'off' ? -0.12 : 0.02) }, 8);
      if (o.spikes) { setPx(b, Math.round(mx), Math.round(my - w * 0.5 - 1), ramp[T.LIGHT]); setPx(b, Math.round((sx + mx) / 2), Math.round((sy + my) / 2 - w * 0.5 - 1), ramp[T.LIGHT]); }
      if (fr > 0) {
        ball(b, hx, hy, fr, fr * 0.95, o.fistRamp ?? ramp, { gloss: 0, bias: side === 'off' ? -0.1 : 0.06 });
        const r = o.fistRamp ?? ramp;
        if (fr > 2) setIf(b, Math.floor(hx + k * 0.4), Math.floor(hy + fr * 0.3), r[T.DEEP]);
      }
    });
    return [hx, hy];
  }
  /** 물건을 손에 든다. 물건은 위를 보고 그려져 있고 (gx,gy)가 쥐는 곳이다. */
  hold(buf: PixelBuf, gx: number, gy: number, x: number, y: number, rad: number, line?: Ink, smear = true): void {
    if (smear && this.p.smear > 0) this.smearArc(x, y, gy * 0.92, rad - this.p.smear, rad);
    this.part((b) => {
      const turned = Math.abs(rad) < 0.02 ? null : rotate(buf, rad, { px: gx, py: gy });
      if (turned) blit(b, turned, Math.round(x - turned.w / 2), Math.round(y - turned.h / 2)); else blit(b, buf, Math.round(x - gx), Math.round(y - gy));
    }, line !== undefined ? { line } : {});
  }

  /** 무기 각도. swing 동작의 예고·공격에서는 표의 절대 각도이고, 그 밖에는 rest에 흔들림을 더한다 */
  weaponAngle(rest: number, k = 0.8): number {
    const p = this.p;
    return this.s.style === 'swing' && (p.anim === 'windup' || p.anim === 'attack') ? p.prop : rest + p.prop * k;
  }
  /** 앞손에 무기를 든다. 머리 뒤로 젖힌 동안은 몸 뒤에 그려야 하므로 몸보다 먼저 'back', 몸 다음에 'front'로 두 번 부른다 */
  wield(phase: 'back' | 'front', buf: PixelBuf, gx: number, gy: number, rest: number, o: { reach?: number; y?: number; k?: number; line?: Ink } = {}): void {
    const a = this.weaponAngle(rest, o.k), behind = a < -0.4;
    if (behind !== (phase === 'back')) return;
    const [x, y] = this.hand('lead', o);
    if (this.p.smear > 0) {
      // 휘두름 자국은 어깨를 축으로 무기 끝이 지나온 길을 따른다
      const L0 = gy * 0.92, ex = x + Math.sin(a) * L0, ey = y - Math.cos(a) * L0, [sx, sy] = this.at(0.7, -0.35);
      const R = Math.hypot(ex - sx, ey - sy), th = Math.atan2(ex - sx, -(ey - sy));
      this.smearArc(sx, sy, R, th - this.p.smear * 0.42, th);
    }
    this.hold(buf, gx, gy, x, y, a, o.line, false);
    if (phase === 'front' && this.p.smear > 0) {
      // 바닥을 친 자리: 짧은 금과 튀는 흙
      const L = gy * 0.92, tx = Math.round(Math.min(this.s.w - 4, x + Math.sin(a) * L)), ty = Math.round(this.ground - 1), d = RAMPS.earth;
      this.part((b) => {
        for (const [ax, ay, bx, by] of [[0, 0, -3, 1], [0, 0, 3, 1], [-3, 1, -5, 0], [3, 1, 5, 2]] as const) drawLine(b, tx + ax, ty + ay, tx + bx, ty + by, d[1]);
        for (const [ex, ey] of [[-4, -3], [3, -4], [6, -2], [-1, -5]] as const) { setPx(b, tx + ex, ty + ey, d[4]); setPx(b, tx + ex + 1, ty + ey, d[3]); }
        noteRamp(b, d);
      }, { outline: false });
    }
  }
  /** 휘두른 물건 끝이 지난 초승달 호. 0은 위, 시계 방향이 양수 */
  smearArc(x: number, y: number, len: number, from: number, to: number): void {
    const a0 = Math.min(from, to) - Math.PI / 2, a1 = Math.max(from, to) - Math.PI / 2, mid = (a0 + a1) / 2, span = a1 - a0;
    const band = boxed((px, py) => {
      const dx = px - x, dy = py - y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      let q = a - a0; q = ((q % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (q > span) return false;
      // 앞(to) 쪽이 두껍고 뒤로 갈수록 가늘다
      const t = to >= from ? q / span : 1 - q / span, w = Math.min(5, len * (0.05 + 0.2 * t * t));
      return d <= len + 0.5 && d >= len - w;
    }, x - len - 1, y - len - 1, x + len + 1, y + len + 1);
    this.part((b) => {
      // 적의 휘두름 자국은 과즙빛이다(푸른 빛은 영웅 무기의 색)
      paint(b, band, (px, py) => { const d = Math.hypot(px + 0.5 - x, py + 0.5 - y); return d > len - 1.6 ? M('peach') : d > len - 3.4 ? M('red4') : M('red3'); });
      void mid;
    }, { line: M('wine') });
  }
  /**
   * 다섯 갈래 별 꽃받침과 짧고 굵은 줄기(모든 적 공용). 3/4 시점이라 별을 세로로 눌러 정수리에 얹는다.
   * 한 갈래는 앞(이마)으로, 둘은 옆 어깨로, 둘은 뒤로 솟아 실루엣 위에 별 끝이 보인다. 갈래 사이로 몸 색이 깊게 파여 1배에서도 별로 읽힌다.
   * len은 갈래 길이(u 배율), width는 갈래 밑동 너비, droop·curl은 옆 갈래가 어깨로 처지는 정도, rise는 끝이 위로 솟는 정도(투구 위 장식).
   */
  crown(o: CrownOpts = {}): void {
    const minion = this.s.id.startsWith('M_'), elite = /^(G_|D_|R_)/.test(this.s.id);
    const ramp = o.ramp ?? this.s.leaf, u = this.u, sway = this.p.sway, n = 5;
    const L = Math.max(minion ? 5.6 : 8, (o.len ?? 8) * u * (minion ? 1.0 : elite ? 1.3 : 1.22));
    const rin = L * Math.max(0.2, Math.min(0.3, 0.14 + (o.width ?? 4) * 0.03)), flat = 0.5;
    const curl = ((o.curl ?? 1) * (o.droop ?? 1.15)) / 1.15, rise = o.rise ?? 0;
    const [cx, cy] = this.at(o.x ?? 0.02, -1), oy = cy + (o.y ?? 1.4) * u * 0.8;
    const phase = Math.PI / 2 + (o.turn ?? 0) + sway * 0.06;
    const P = (th: number, r: number): Pt => [cx + Math.cos(th) * r, oy + Math.sin(th) * r * flat];
    const list = Array.from({ length: n }, (_, k) => {
      const th = phase + (k * Math.PI * 2) / n, c = Math.cos(th), sn = Math.sin(th), Lk = L * (sn > 0.5 ? 0.86 : 1) * (1 + (hash2(k, 3, this.s.id.charCodeAt(2)) - 0.5) * 0.12);
      // 옆·앞 갈래는 끝이 어깨로 처지고, 뒤 갈래는 위로 솟는다
      const droop = (sn > -0.3 ? curl * Lk * (0.16 + 0.14 * Math.abs(c)) : -Lk * 0.12) - rise * Lk * 0.5 + sway * 0.35 * u * c;
      const [tx, ty] = P(th, Lk);
      return { th, sn, tip: [tx, ty + droop] as Pt };
    });
    const step = Math.PI / n;
    const one = (b: PixelBuf, q: (typeof list)[number], tone: number): void => {
      const l: Pt = P(q.th - step * 0.98, rin), r: Pt = P(q.th + step * 0.98, rin), base: Pt = P(q.th, rin * 0.4), tip = q.tip;
      // 볼록한 옆선(밑동 쪽 60% 지점이 살짝 부푼다)
      const bul = (a: Pt, t: number, k: number): Pt => { const mx = a[0] + (tip[0] - a[0]) * t, my = a[1] + (tip[1] - a[1]) * t, dx = tip[0] - a[0], dy = tip[1] - a[1], d = Math.hypot(dx, dy) || 1; return [mx + (-dy / d) * k, my + (dx / d) * k]; };
      const lb = bul(l, 0.45, -0.7), rb = bul(r, 0.45, 0.7);
      const at = (k: number): number => ramp[Math.max(1, Math.min(5, k + tone))];
      poly(b, [l, lb, tip, rb, r, base], at(3));
      // 왼쪽 위를 향한 반쪽이 밝다
      const litLeft = (tip[0] - base[0]) * -0.7 + (tip[1] - base[1]) * 0.7 > 0;
      poly(b, litLeft ? [l, lb, tip, base] : [r, rb, tip, base], at(4));
      if (!minion) poly(b, litLeft ? [bul(l, 0.2, -0.3), bul(l, 0.55, -0.4), [(base[0] * 2 + tip[0]) / 3, (base[1] * 2 + tip[1]) / 3]] : [bul(r, 0.2, 0.3), bul(r, 0.55, 0.4), [(base[0] * 2 + tip[0]) / 3, (base[1] * 2 + tip[1]) / 3]], at(5));
    };
    // 뒤 갈래(몸 뒤로 솟은 끝)는 한 단 어둡게 먼저, 앞 갈래는 나중에
    this.part((b) => { for (const q of list) if (q.sn < -0.05) one(b, q, -1); noteRamp(b, ramp); });
    this.part((b) => {
      for (const q of list) if (q.sn >= -0.05) one(b, q, 0);
      paint(b, shape.ellipse(cx + 0.3, oy - 0.1, Math.max(1.3, rin * 0.62), Math.max(0.9, rin * 0.36)), ramp[T.DEEP]);
      noteRamp(b, ramp);
    });
    // 짧고 굵게 잘린 줄기
    const st = o.stem === 0 ? 0 : Math.max(2.4, Math.min(minion ? 3 : 4.6, (o.stem ?? 3.6) * u * 0.8));
    if (st > 0) this.part((b) => {
      const sr = o.stemRamp ?? ramp, w0 = Math.max(2, 1.9 * u), w1 = Math.max(1.8, 1.6 * u), tx = cx + 0.6 * u + sway * 0.6, ty = oy - st;
      tube(b, cx, oy - 0.3, tx, ty, w0, w1, sr, { gloss: 0 });
      paint(b, shape.ellipse(tx + 0.2, ty + 0.1, w1 * 0.55, w1 * 0.36), sr[T.LIGHT]);
      setIf(b, Math.floor(tx - 0.4), Math.floor(ty), sr[T.SHINE]);
    });
  }
  /** 길고 휘어 솟는 꽃받침 갈래(보스 왕관). 갈래 수 n, 위로 솟는 rise */
  protected sepalCrown(o: CrownOpts = {}): void {
    const tier = this.s.id.slice(0, 2), minion = tier === 'M_', elite = tier === 'G_' || tier === 'D_' || tier === 'R_';
    const ramp = o.ramp ?? this.s.leaf, u = this.u, sway = this.p.sway, seed = o.seed ?? (this.s.id.charCodeAt(2) % 7);
    const n = minion ? 3 : Math.max(4, Math.min(tier === 'B_' ? 8 : 6, o.n ?? 5));
    // 갈래가 길고 가늘어야 1배에서 잎 뭉치가 아니라 별로 읽힌다(갈래 사이로 몸 색이 보인다)
    const len = Math.max(minion ? 5 : 7, (o.len ?? 9) * u * (elite ? 1.5 : minion ? 0.95 : 1.25)), wid = Math.max(2.2, (o.width ?? 4) * u * (elite ? 0.6 : 0.68));
    const curl = (o.curl ?? 1) * (o.droop ?? 1.15) / 1.15 * (elite ? 1.25 : 1), rise = o.rise ?? 0;
    const [cx, cy] = this.at(o.x ?? 0.02, -1), oy = cy + (o.y ?? 1.4) * u * 0.8;
    // 한 갈래는 앞(얼굴 쪽)을 향하고 나머지가 별처럼 돈다. turn으로 종마다 돌린다.
    const phase = Math.PI / 2 + (o.turn ?? (minion ? Math.PI / 3 : 0)) + sway * 0.07;
    const list = Array.from({ length: n }, (_, k) => {
      const th = phase + (k * Math.PI * 2) / n, c = Math.cos(th), s = Math.sin(th);
      const L = len * (0.86 + hash2(k, 1, seed) * 0.26) * (s > 0.5 ? 0.62 : s < -0.5 ? 0.74 : 1);
      return { k, th, c, s, L };
    });
    const draw = (b: PixelBuf, back: boolean): void => {
      for (const q of list) {
        if ((q.s < -0.05) !== back) continue;
        const dx = q.c * q.L, dy = q.s * q.L * 0.46 - rise * q.L * 0.55;
        const base: Pt = [cx + q.c * wid * 0.35, oy + q.s * wid * 0.16];
        const mid: Pt = [cx + dx * 0.62, oy + dy * 0.62 - q.L * (0.14 + rise * 0.2)];
        const droop = curl * q.L * 0.34 * (0.35 + 0.65 * Math.abs(q.c)) * (1 - rise * 0.6) + sway * 0.4 * u * q.c;
        const tip: Pt = [cx + dx * (1 - rise * 0.1) + q.c * rise * q.L * 0.25, oy + dy + droop];
        sepal(b, [base, mid, tip], wid * (q.s > 0.5 ? 0.9 : 1), ramp, back ? -1 : 0, elite);
      }
    };
    this.part((b) => draw(b, true));
    this.part((b) => {
      draw(b, false);
      // 꽃받침 가운데
      paint(b, shape.ellipse(cx + 0.3, oy - 0.2, Math.max(1.2, wid * 0.42), Math.max(0.9, wid * 0.26)), ramp[T.DEEP]);
      noteRamp(b, ramp);
    });
    const st = (o.stem === 0 ? 0 : Math.max(o.stem ?? 4.4, 3.4)) * u * (minion ? 0.7 : elite ? 1.15 : 1);
    if (st > 0) this.part((b) => {
      const sr = o.stemRamp ?? ramp, tx = cx + 1.6 * u + sway * 0.9 * u, ty = oy - st, w0 = Math.max(2, 2.2 * u), w1 = Math.max(1.6, 1.6 * u);
      tubeCurve(b, [[cx, oy - 0.3], [cx - 0.4 * u, oy - st * 0.55], [tx, ty]], w0, w1, sr, { gloss: 0 }, 6);
      // 잘린 줄기 끝
      paint(b, shape.ellipse(tx + 0.2, ty + 0.2, w1 * 0.55, w1 * 0.4), sr[T.LIGHT]);
      setIf(b, Math.floor(tx - 0.3), Math.floor(ty), sr[T.SHINE]);
    });
  }
  /** 땅에서 솟는 흙과 잘린 아래쪽 */
  bury(): void {
    const { p, s } = this;
    if (p.sink <= 0 && !(p.anim === 'spawn' && p.i === 3)) return;
    if (p.sink > 0) {
      const down = Math.round(p.sink * (s.ry * 2 + s.leg)), src = cloneBuf(this.b);
      this.b.data.fill(0);
      blit(this.b, src, 0, down);
      for (let y = this.ground - 1; y < s.h; y++) for (let x = 0; x < s.w; x++) setPx(this.b, x, y, 0);
    }
    const dirt = RAMPS.earth, cx = s.w / 2, g = this.ground, u = this.u, w = s.rx * (p.sink > 0 ? 1.12 : 0.8);
    this.part((b) => {
      const m = boxed((x, y) => { const v = (x - cx) / w; return Math.abs(v) < 1 && y <= g && y >= g - (3.4 * u * (p.sink > 0 ? 1 : 0.6)) * (1 - v * v) - 1.2 * Math.abs(Math.sin(x * 1.3 + 1)); }, 0, 0, s.w, s.h);
      shade(b, m, dirt, form.gradient(cx - w * 0.6, g - 5 * u, cx + w * 0.8, g, 0.95, 0.2), { gloss: 0 });
      for (let k = 0; k < 6; k++) { const a = hash2(k, p.i, 5), x = Math.round(cx + (a * 2 - 1) * w * 0.8), y = Math.round(g - 1 - hash2(k, p.i, 9) * 2 * u); setIf(b, x, y, dirt[5]); }
    });
    if (p.sink > 0.1 || p.i === 3)
      this.part((b) => {
        for (let k = 0; k < 7; k++) {
          const a = -0.35 - (k / 6) * (Math.PI - 0.7), d = (6 + p.i * 4 + hash2(k, 3, 7) * 5) * u, x = cx + Math.cos(a) * (w * 0.7 + d * 0.5), y = g - 2 + Math.sin(a) * d + p.i * p.i * 0.5;
          if (y > g - 1) continue;
          paint(b, shape.ellipse(x, y, (1.1 + hash2(k, 5, 2)) * Math.min(1.2, u), 1.1 * Math.min(1.2, u)), dirt[2 + (k % 3)]);
        }
        noteRamp(b, dirt);
      });
  }
}

/** 굵기가 변하는 곡선. 마디를 줄여 빠르다(도트 크기에서는 차이가 보이지 않는다). */
export const strokeShape = (ctrl: readonly Pt[], w0: number, w1 = w0): Shape => coreStroke(ctrl, w0, w1, 9);

/** 이미 그려진 픽셀에만 찍는다. */
export function setIf(b: PixelBuf, x: number, y: number, c: Ink): void { if (getPx(b, x, y) !== 0) setPx(b, x, y, ink(c)); }

/** 끝이 뾰족한 잎 한 장. curl은 끝이 도는 각도(라디안), tone은 램프 이동 */
export function leaf(b: PixelBuf, from: Pt, ang: number, len: number, width: number, curl: number, ramp: Ramp, tone = 0, o: { vein?: boolean; serrate?: boolean } = {}): void {
  noteRamp(b, ramp);
  const p1: Pt = [from[0] + Math.cos(ang) * len * 0.55, from[1] + Math.sin(ang) * len * 0.55];
  const p2: Pt = [p1[0] + Math.cos(ang + curl) * len * 0.5, p1[1] + Math.sin(ang + curl) * len * 0.5];
  const c = bezier([from, p1, p2], 10), L: Pt[] = [], R: Pt[] = [], mid: Pt[] = [];
  c.forEach(([x, y], i) => {
    const t = i / 10, q = c[Math.min(10, i + 1)], r = c[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], d = Math.hypot(dx, dy) || 1;
    const saw = o.serrate && i % 2 === 1 ? 1.28 : 1, w = (width / 2) * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) ** 0.8 * saw;
    L.push([x + (dy / d) * w, y - (dx / d) * w]);
    R.push([x - (dy / d) * w, y + (dx / d) * w]);
    mid.push([x, y]);
  });
  const at = (k: number): number => ramp[Math.max(1, Math.min(5, k + tone))];
  // 빛은 왼쪽 위에서 온다. 위를 향한 반쪽이 밝다.
  const lUp = (Math.cos(ang + curl * 0.4) >= 0 ? 1 : -1);
  const lit = lUp > 0 ? L : R, dark = lUp > 0 ? R : L;
  poly(b, [...L, ...[...R].reverse()], at(3));
  poly(b, [...dark, ...[...mid].reverse()], at(2));
  if (width >= 3.4) poly(b, [...lit.slice(1, 8), ...mid.slice(1, 8).reverse().map(([x, y], i) => [(x + lit[7 - i][0]) / 2, (y + lit[7 - i][1]) / 2] as Pt)], at(4));
  if (o.vein && width >= 6) for (let i = 1; i < 9; i++) drawLine(b, mid[i - 1][0], mid[i - 1][1], mid[i][0], mid[i][1], at(1));
}

/**
 * 꽃받침 한 갈래: 밑동이 넓고 끝이 뾰족한 칼날 모양. 가운데 줄을 경계로 빛 받는 쪽(왼쪽 위)과 그늘 쪽을 나눈다.
 * ctrl은 밑동·가운데·끝 세 점. sharp면 가운데 잎맥을 넣는다.
 */
export function sepal(b: PixelBuf, ctrl: readonly Pt[], width: number, ramp: Ramp, tone = 0, sharp = false): void {
  noteRamp(b, ramp);
  const N = 10, c = bezier(ctrl, N), L: Pt[] = [], R: Pt[] = [];
  c.forEach(([x, y], i) => {
    const t = i / N, q = c[Math.min(N, i + 1)], r = c[Math.max(0, i - 1)], dx = q[0] - r[0], dy = q[1] - r[1], d = Math.hypot(dx, dy) || 1;
    const w = (width / 2) * (1 - t) ** 0.85 * (t < 0.12 ? 0.75 + t * 2 : 1);
    L.push([x + (dy / d) * w, y - (dx / d) * w]);
    R.push([x - (dy / d) * w, y + (dx / d) * w]);
  });
  const at = (k: number): number => ramp[Math.max(1, Math.min(5, k + tone))];
  // 왼쪽 위를 향한 쪽이 밝다
  const [x0, y0] = c[0], [x1, y1] = c[N], nx = -(y1 - y0), ny = x1 - x0, litL = -nx - ny > 0;
  const lit = litL ? R : L, dark = litL ? L : R;
  poly(b, [...L, ...[...R].reverse()], at(3));
  poly(b, [...dark, ...[...c].reverse()], at(2));
  // 빛 받는 반쪽은 밑동에서 끝까지 밝고, 밑동 가까이에 가장 밝은 결이 한 줄 선다
  poly(b, [...lit.slice(0, N), ...c.slice(0, N).reverse().map(([x, y], i) => [(x + lit[N - 1 - i][0]) / 2, (y + lit[N - 1 - i][1]) / 2] as Pt)], at(4));
  if (width >= 3.4) poly(b, [...lit.slice(1, 5), ...c.slice(1, 5).reverse().map(([x, y], i) => [(x * 3 + lit[4 - i][0]) / 4, (y * 3 + lit[4 - i][1]) / 4] as Pt)], at(5));
  if (sharp && width >= 3.4) for (let i = 1; i < N - 2; i++) drawLine(b, c[i - 1][0], c[i - 1][1], c[i][0], c[i][1], at(2));
}

/** 세로 가시(이등변) */
export function spike(b: PixelBuf, x: number, y: number, ang: number, len: number, w: number, ramp: Ramp): void {
  noteRamp(b, ramp);
  const c = Math.cos(ang), s = Math.sin(ang), tip: Pt = [x + c * len, y + s * len], a: Pt = [x - s * w * 0.5, y + c * w * 0.5], d: Pt = [x + s * w * 0.5, y - c * w * 0.5];
  poly(b, [a, tip, d], ramp[T.BASE]);
  poly(b, [c >= 0 ? d : a, tip, [x, y]], ramp[T.LIGHT]);
  poly(b, [c >= 0 ? a : d, tip, [x, y]], ramp[T.SHADE]);
}
/** 도형 가장자리에서 안쪽 d픽셀 띠 */
export function rimBand(s: Shape, w: number, h: number, d0: number, d1: number): Shape {
  const f = distanceField(s, w, h);
  return boxed((x, y) => { const v = f[Math.floor(y) * w + Math.floor(x)]; return v >= d0 && v < d1; }, 0, 0, w, h);
}
/** 꺾인 금. 점들을 1픽셀 선으로 잇고 옆에 밝은 점을 둔다 */
export function crack(b: PixelBuf, pts: readonly Pt[], c: Ink, hi?: Ink, mode: Mode = 'atop'): void {
  for (let i = 1; i < pts.length; i++) {
    if (hi !== undefined) drawLine(b, pts[i - 1][0] + 1, pts[i - 1][1] + 1, pts[i][0] + 1, pts[i][1] + 1, hi, { mode });
    drawLine(b, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, { mode });
  }
}

/** 프레임을 처음 볼 때 그리는 스프라이트. 큰 보스의 한 동작을 한꺼번에 만들며 멈추지 않게 한다. */
export function lazySprite(n: number, draw: (i: number) => PixelBuf, o: { fps: number; loop: boolean; ax: number; ay: number }): Sprite {
  const frames = new Array<PixelBuf>(n);
  for (let i = 0; i < n; i++) Object.defineProperty(frames, i, { configurable: true, enumerable: true, get: () => { const v = draw(i); Object.defineProperty(frames, i, { value: v, writable: true, enumerable: true, configurable: true }); return v; } });
  return { frames, fps: o.fps, loop: o.loop, ax: o.ax, ay: o.ay };
}
/** 색 상한: 적 한 동작 24색, 보스 한 동작 32색(외곽선 포함). 넘으면 가까운 램프 단계로 합친다 */
export const COLOR_CAP = { enemy: 24, boss: 32 } as const;
/**
 * 한 동작의 모든 프레임을 함께 그리고 색을 cap 이하로 줄인다.
 * 반투명은 반올림해 불투명 또는 투명으로 만들고, 가장 덜 쓰이면서 가까운 색부터 이웃 색으로 합친다(비용 = 픽셀 수 × 거리²).
 * 첫 프레임을 볼 때 동작 전체를 만든다(프레임끼리 팔레트가 같아야 튀지 않는다).
 */
export function cappedSprite(n: number, draw: (i: number) => PixelBuf, cap: number, o: { fps: number; loop: boolean; ax: number; ay: number }): Sprite {
  let made: PixelBuf[] | null = null;
  const all = (): PixelBuf[] => made ?? (made = limitColors(Array.from({ length: n }, (_, i) => draw(i)), cap));
  const frames = new Array<PixelBuf>(n);
  for (let i = 0; i < n; i++) Object.defineProperty(frames, i, { configurable: true, enumerable: true, get: () => { const v = all()[i]; Object.defineProperty(frames, i, { value: v, writable: true, enumerable: true, configurable: true }); return v; } });
  return { frames, fps: o.fps, loop: o.loop, ax: o.ax, ay: o.ay };
}
/** 여러 프레임의 색을 함께 cap 이하로 줄인다(제자리에서 고친다) */
export function limitColors(frames: PixelBuf[], cap: number): PixelBuf[] {
  const count = new Map<number, number>();
  for (const f of frames) {
    const d = f.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      if (d[i + 3] < 255) { if (d[i + 3] < 110) { d[i + 3] = 0; continue; } d[i + 3] = 255; }
      const c = ((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) >>> 0;
      count.set(c, (count.get(c) ?? 0) + 1);
    }
  }
  if (count.size <= cap) return frames;
  const cols = [...count.keys()], n = new Map(count), map = new Map<number, number>();
  const rgb = (c: number): [number, number, number] => [(c >>> 16) & 255, (c >>> 8) & 255, c & 255];
  // 사람 눈 기준 거리(붉은 평균 가중)
  const dist = (a: number, b: number): number => { const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b), rm = (r1 + r2) / 2, dr = r1 - r2, dg = g1 - g2, db = b1 - b2; return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db; };
  const live = new Set(cols);
  while (live.size > cap) {
    let best = Infinity, from = 0, to = 0;
    for (const a of live) {
      let nd = Infinity, nb = 0;
      for (const b of live) if (b !== a) { const d = dist(a, b); if (d < nd) { nd = d; nb = b; } }
      const cost = (n.get(a) ?? 0) * nd;
      if (cost < best) { best = cost; from = a; to = nb; }
    }
    live.delete(from);
    n.set(to, (n.get(to) ?? 0) + (n.get(from) ?? 0));
    map.set(from, to);
    for (const [k, v] of map) if (v === from) map.set(k, to);
  }
  for (const f of frames) {
    const d = f.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const c = ((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]) >>> 0, t = map.get(c);
      if (t !== undefined) { d[i] = (t >>> 16) & 255; d[i + 1] = (t >>> 8) & 255; d[i + 2] = t & 255; }
    }
  }
  return frames;
}
/** 종 하나의 한 프레임 */
export function drawFrame(s: Species, anim: Anim, i: number): PixelBuf {
  const r = new Rig(s, poseOf(anim, i, s.style, !!s.float));
  s.draw(r);
  if (s.float && anim === 'spawn') airPuff(r, i); else r.bury();
  return r.b;
}
/** 공중 등장: 몸을 감싼 연기 뭉치가 흩어지며 반짝임이 남는다 */
export function airPuff(r: Rig, i: number): void {
  if (i >= 4) return;
  const cx = r.cx, cy = r.cy + r.ry * 0.3, u = Math.max(0.8, r.u), puff = RAMPS.hairWhite, n = [9, 8, 6, 3][i], spread = [0.55, 0.95, 1.35, 1.7][i], size = [4.2, 3.6, 2.6, 1.6][i];
  r.part((b) => {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i * 0.4, d = (r.s.rx * spread) * (0.7 + hash2(k, i, 4) * 0.4), q = size * u * (0.75 + hash2(k, 2, 9) * 0.5);
      // 앞쪽 연기는 몸을 가리고, 뒤쪽은 몸 뒤로 깔린다
      ball(b, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55 - (i === 0 ? r.ry * 0.3 : 0), q, q * 0.86, puff, { gloss: 0 });
    }
    if (i === 0) ball(b, cx, cy - r.ry * 0.2, r.s.rx * 0.7, r.s.ry * 0.6, puff, { gloss: 0 });
  }, { line: M('steel2') });
  if (i >= 1) for (let k = 0; k < 3; k++) { const a = k * 2.1 + i, d = r.s.rx * (1 + i * 0.25); sparkle(r.b, Math.round(cx + Math.cos(a) * d), Math.round(cy - 4 + Math.sin(a) * d * 0.6), i === 3 ? 1 : 2, M('lemon')); }
}
export interface ArtRow { body: string; accent: string; leaf: string }
/** 데이터의 색으로 램프를 만든다. */
export const ramps = (a: ArtRow, limb?: Ramp): Pick<Species, 'body' | 'leaf' | 'accent' | 'limb'> => ({ body: rampFrom(a.body), leaf: rampFrom(a.leaf), accent: rampFrom(a.accent), limb: limb ?? RAMPS.vine });
