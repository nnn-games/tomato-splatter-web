// 전장 팔레트를 그림용 램프로 바꾼다. 타일·소품·규칙 물체가 함께 쓴다.

import type { ArenaDef } from '@/core/contracts';
import { ARENAS } from '@/data/arenas';
import { ink, mix, rampFrom, shiftColor, toLch, fromLch, type Ramp } from '../core';

export interface ArenaKit {
  id: string; set: string; order: number; half: number; props: readonly string[];
  /** 바닥 9단: 0 줄눈 바닥 · 1 f0 · 2 f1 · 3 · 4 넓은 면 · 5 · 6 f3 · 7 · 8 f4 */
  tone: readonly number[];
  /** [외곽선, f0..f4] */ floor: Ramp;
  /** [외곽선, w0..w3, 빛] */ wall: Ramp;
  acc: readonly [Ramp, Ramp, Ramp];
  glow: number; glowRamp: Ramp; fog: number; void: number;
}

const kits = new Map<string, ArenaKit>();
/** 그림에서만 고친 바닥색. 수목 유적의 올리브 돌은 이끼와 한 덩어리로 흐려져서 따뜻한 회갈색으로 띄운다(그늘은 보라 쪽). */
/** 천공 바람 요새는 흰 날개 적·구름·청색 장판이 모두 밝은 회청이라 바닥에 묻혔다. 바닥만 따뜻하고 한 단 진한 사암으로 내린다(벽·공허는 그대로 희고 푸르다). */
/** 붉은달 성당은 바닥·마법진·웅덩이·창 빛이 모두 붉어 붉은 토마토가 묻혔다. 바닥은 차가운 보라·회청 석재로 내리고 붉은색은 창으로 든 빛줄기에만 남긴다. */
const FLOOR_ART: Readonly<Record<string, readonly string[]>> = {
  forest: ['#3a3140', '#5c5058', '#857563', '#ab9677', '#d2bc92'],
  sky: ['#4d3c45', '#6f5a5c', '#8b7369', '#a68b7a', '#c2a78e'],
  gothic: ['#262534', '#363447', '#47465b', '#5b5b71', '#76788e'],
};
/** 줄눈 바닥색. 공허가 밝은 하늘이면 공허와 섞은 줄눈이 판보다 밝아져서 따로 준다 */
const FLOOR_DEEP: Readonly<Record<string, string>> = { sky: '#2e2329' };
function build(a: ArenaDef): ArenaKit {
  const p = a.palette, f = (FLOOR_ART[a.tileset] ?? p.floor).map((c) => ink(c)), w = p.wall.map((c) => ink(c)), v = ink(p.void);
  const fixedDeep = FLOOR_DEEP[a.tileset], deep = fixedDeep ? ink(fixedDeep) : mix(f[0], v, 0.5);
  const k = toLch(w[0]);
  return {
    id: a.id, set: a.tileset, order: a.order, half: a.halfSize, props: a.props,
    // 태엽 성채의 넷째 색은 밝기 단계가 아니라 청록 타일이다
    tone: a.tileset === 'brass' ? [deep, f[0], f[1], mix(f[1], f[2], 0.5), f[2], mix(f[2], f[4], 0.6), f[3], shiftColor(f[3], { l: 0.07 }), f[4]] : [deep, f[0], f[1], mix(f[1], f[2], 0.55), f[2], mix(f[2], f[3], 0.45), f[3], mix(f[3], f[4], 0.5), f[4]],
    floor: [fixedDeep ? deep : mix(f[0], v, 0.6), ...f],
    wall: [fromLch(Math.max(0.15, k.l * 0.62), Math.max(0.025, k.c), k.h), ...w, shiftColor(w[3], { l: 0.1, h: 6 })],
    acc: [rampFrom(p.accent[0]), rampFrom(p.accent[1]), rampFrom(p.accent[2])],
    glow: ink(p.glow), glowRamp: rampFrom(p.glow, 6, { contrast: 1.1 }), fog: ink(p.fog), void: v,
  };
}
for (const a of ARENAS) kits.set(a.tileset, build(a));

export const TILESETS: readonly string[] = ARENAS.map((a) => a.tileset);
/** 전장 id(T01)나 타일셋 이름(forge)으로 찾는다. */
export function kitOf(idOrSet: string): ArenaKit {
  const direct = kits.get(idOrSet);
  if (direct) return direct;
  for (const k of kits.values()) if (k.id === idOrSet) return k;
  throw new Error(`모르는 전장: ${idOrSet}`);
}
