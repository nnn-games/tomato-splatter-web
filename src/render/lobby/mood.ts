// 로비의 하루: 한낮에서 노을로, 다시 한낮으로. 빛깔과 등불 세기, 잎과 반딧불의 양을 정한다(순수 계산).
import { clamp, lerp } from '@/core/util';

/** 한 바퀴(초). 로비에 오래 머물면 노을이 내려앉는 것을 본다 */
export const DAY_CYCLE_SEC = 300;
/** 바퀴 안의 자리(0~1): 한낮 → 노을 내려앉음 → 노을 → 걷힘 */
const KEYS: readonly (readonly [number, number])[] = [[0, 0], [0.4, 0], [0.55, 1], [0.85, 1], [1, 0]];

export interface Mood {
  /** 0 한낮, 1 노을 */
  dusk: number;
  /** 전체에 곱할 빛깔 */
  multiply: [number, number, number];
  /** 북쪽(위)에서 내려오는 노을빛과 세기 */
  sky: [number, number, number];
  skyAlpha: number;
  /** 왼쪽 위 햇살 세기 */
  sun: number;
  /** 등불·화로 빛 세기 */
  lamp: number;
  /** 낙엽(0~1)과 반딧불(0~1)의 양 */
  leaves: number;
  fireflies: number;
  /** 바람(스터드/초, 동쪽 +) */
  wind: number;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);
export function duskAt(cycle: number): number {
  const u = ((cycle % 1) + 1) % 1;
  for (let i = 1; i < KEYS.length; i++) {
    const [t0, v0] = KEYS[i - 1], [t1, v1] = KEYS[i];
    if (u <= t1) return lerp(v0, v1, smooth((u - t0) / (t1 - t0)));
  }
  return 0;
}
const DAY_MUL: [number, number, number] = [255, 247, 232];
const DUSK_MUL: [number, number, number] = [196, 146, 150];
const DAY_SKY: [number, number, number] = [255, 236, 190];
const DUSK_SKY: [number, number, number] = [255, 122, 74];

/** 시각(초)과 이번 방문의 시작 자리(0~1)로 분위기를 계산한다. out을 다시 쓴다 */
export function moodAt(t: number, offset: number, out: Mood): Mood {
  const d = duskAt(t / DAY_CYCLE_SEC + offset);
  out.dusk = d;
  for (let i = 0; i < 3; i++) {
    out.multiply[i] = Math.round(lerp(DAY_MUL[i], DUSK_MUL[i], d));
    out.sky[i] = Math.round(lerp(DAY_SKY[i], DUSK_SKY[i], d));
  }
  out.skyAlpha = lerp(0.1, 0.26, d);
  out.sun = clamp(1 - d * 1.6, 0, 1) * 0.16;
  out.lamp = lerp(0.22, 0.9, d);
  out.leaves = clamp(1 - d * 1.3, 0, 1);
  out.fireflies = clamp((d - 0.35) / 0.5, 0, 1);
  // 바람은 몇십 초마다 잦아들었다 분다
  out.wind = 0.9 + Math.sin(t * 0.13) * 0.7 + Math.sin(t * 0.37 + 1) * 0.3;
  return out;
}
export const createMood = (): Mood => ({ dusk: 0, multiply: [255, 255, 255], sky: [255, 255, 255], skyAlpha: 0, sun: 0, lamp: 0, leaves: 0, fireflies: 0, wind: 0 });
export const rgb = (c: readonly [number, number, number]): string => `rgb(${c[0]},${c[1]},${c[2]})`;
