// 소품 정의 형식과 등록 도우미. 소품 하나 = 크기 + 그리기 함수. 부서진 모습은 crumble로 만든다.

import type { PixelBuf, Sprite } from '@/core/contracts';
import { createBuf, pad, RAMPS, type Ramp } from '../core';
import { sprite } from '../registry';
import { kitOf, type ArenaKit } from '../tiles/kit';
import { crumble, finish, type Debris } from './parts';

export interface PropDef {
  w: number; h: number; set: string;
  /** g는 바닥선(이 y 위로 그린다), t는 0~1 반복 시각 */
  draw: (b: PixelBuf, g: number, k: ArenaKit, t: number) => void;
  /** 외곽선 뒤에 얹는 빛 */ after?: (b: PixelBuf, g: number, k: ArenaKit, t: number) => void;
  frames?: number; fps?: number;
  /** 부서진 조각의 램프. 기본 벽 램프. null이면 부서진 그림이 없다 */ ramp?: Ramp | null;
  /** 부서진 뒤 남는 높이 0~1 */ keep?: number;
  /** 부서진 조각의 재질. 기본은 램프로 짐작한다 */ mat?: Debris;
  /** 바닥 그림자 반폭(0이면 없음) */ shadow?: number;
  /** 부서진 모습을 직접 그린다(잘라 내면 실루엣이 어색한 것: 통나무 등) */ drawBroken?: (b: PixelBuf, g: number, k: ArenaKit) => void;
}
export type PropTable = Readonly<Record<string, PropDef>>;

const WOOD: readonly Ramp[] = [RAMPS.wood, RAMPS.leather, RAMPS.darkLeather, RAMPS.earth];
const METAL: readonly Ramp[] = [RAMPS.iron, RAMPS.darkIron, RAMPS.bronze, RAMPS.copper, RAMPS.gold];
const SHARD: readonly Ramp[] = [RAMPS.ice, RAMPS.crystal, RAMPS.obsidian];
/** 램프로 재질 짐작. 색만 바꾼 램프(금속 계열 변형)는 정의에서 mat으로 적는다 */
export function debrisOf(d: PropDef, k: ArenaKit): Debris {
  if (d.mat) return d.mat;
  const r = d.ramp ?? k.wall;
  if (WOOD.includes(r)) return 'wood';
  if (METAL.includes(r)) return 'metal';
  if (SHARD.includes(r)) return 'shard';
  if (r === RAMPS.bone) return 'bone';
  if (r === RAMPS.leaf || r === RAMPS.moss) return 'plant';
  return 'stone';
}

/** 위와 오른쪽 여백: 꼭대기 장식·외곽선·후광이 잘리지 않게 한다 */
const PAD = 14, SIDE = 6;

function render(d: PropDef, t: number, broken: boolean, seed: number): PixelBuf {
  const k = kitOf(d.set), g = d.h + PAD - 4;
  let b = createBuf(d.w + SIDE, d.h + PAD + 3);
  if (broken && d.drawBroken) d.drawBroken(b, g, k); else d.draw(b, g, k, t);
  // 부서진 그림은 조각이 가장자리를 넘지 않게 좌우·아래로 2px 여백을 더 둔다(기준점도 2px 민다)
  if (broken) b = pad(b, BROKEN_PAD, 0, BROKEN_PAD, BROKEN_PAD);
  if (broken && !d.drawBroken) b = crumble(b, d.ramp ?? k.wall, seed, d.keep ?? 0.45, debrisOf(d, k));
  finish(b, { ground: g, ...(d.shadow !== undefined && !broken ? { shadow: d.shadow, cx: d.w / 2 } : {}) });
  if (!broken) d.after?.(b, g, k, t);
  return b;
}
const BROKEN_PAD = 2;
const opts = (d: PropDef): { ax: number; ay: number; fps: number } => ({ ax: d.w >> 1, ay: d.h + PAD - 5, fps: d.fps ?? 6 });
export const propSprite = (d: PropDef, seed: number): Sprite => { const n = d.frames ?? 1; return sprite(Array.from({ length: n }, (_, i) => render(d, i / n, false, seed)), { ...opts(d), loop: n > 1 }); };
export const brokenSprite = (d: PropDef, seed: number): Sprite => sprite([render(d, 0, true, seed)], { ...opts(d), ax: (d.w >> 1) + BROKEN_PAD, loop: false });
