// 로비 바닥 한 장에 갈 수 없는 둘레의 숲을 더한다. 움직이거나 앞뒤가 바뀌는 것은 넣지 않는다.

import { createRng } from '@/core/rng';
import { LOBBY } from '@/data/lobby';
import { blit } from '../core';
import type { GroundSheet } from '../tiles/ground';
import { furniture } from './furniture';
import { lobbyFloor } from './ground';

/** 로비 전체 바닥(1024×1120)과 둘레 숲. 원점은 (ox, oy). 처음 한 번 만들어 쓴다. */
export function lobbyGround(): GroundSheet {
  const g = lobbyFloor(), rng = createRng(77);
  const trees = furniture.tree(), bush = furniture.bush(), rubble = furniture.rubble();
  const free = (x: number, y: number, m: number): boolean => Math.abs(x) > 49 + m * 0.4 || y < -71 || y > 34 ? !LOBBY.floors.some((r) => Math.abs(x - r.x) < r.w / 2 + m && Math.abs(y - r.y) < r.h / 2 + m) && !(y < -40 && Math.abs(x) < 50 + m * 0.5) : false;
  const spots: { x: number; y: number; k: number }[] = [];
  for (let i = 0; i < 900 && spots.length < 74; i++) {
    const x = rng.range(-63, 63), y = rng.range(-70, 70), k = rng.next();
    // 남쪽 나무는 훈련장을 가리므로 덤불만 둔다
    if ((k < 0.5 && y > 34 && Math.abs(x) < 38) || !free(x, y, k < 0.5 ? 7 : 4) || spots.some((s) => Math.hypot(s.x - x, (s.y - y) * 1.3) < (k < 0.5 && s.k < 0.5 ? 9 : 5))) continue;
    spots.push({ x, y, k });
  }
  for (const { x, y, k } of spots.sort((a, b) => a.y - b.y)) { const s = k < 0.5 ? trees : k < 0.92 ? bush : rubble; blit(g.buf, s.frames[0], g.ox + x * 8 - s.ax, g.oy + y * 8 - s.ay, { flipX: k * 100 % 2 < 1 }); }
  return g;
}
