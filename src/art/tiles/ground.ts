// 전장 바닥 한 장: 반복 없는 바닥 + 중앙 문장 + 장식 + 가장자리 + 네 벽을 한 버퍼로 미리 그린다.

import type { PixelBuf } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { blit, createBuf } from '../core';
import { deco } from './decos';
import { emblem } from './emblems';
import { floorSheet } from './floors';
import { kitOf } from './kit';
import { floorEdge, WALL_H, wallCorner, wallSide, wallSouth, wallTile } from './walls';

export interface GroundSheet { buf: PixelBuf; /** 버퍼 안에서 세계 원점(0,0)의 픽셀 위치 */ ox: number; oy: number }
/** 바깥으로 튀어나온 벽 두께(픽셀) */
export const GROUND_MARGIN = { left: 16, right: 16, top: WALL_H, bottom: 16 } as const;

/** 전장 하나의 바닥과 벽 전체. 판을 시작할 때 한 번 만들어 쓴다. */
export function arenaGround(idOrSet: string, seed = 1): GroundSheet {
  const k = kitOf(idOrSet), set = k.set, size = k.half * 16, m = GROUND_MARGIN, rng = createRng(seed * 131 + k.order);
  const out = createBuf(size + m.left + m.right, size + m.top + m.bottom);
  const X = m.left, Y = m.top, c = size / 2;
  blit(out, floorSheet(set, size, size, seed * 17 + k.order).toBuf(), X, Y, { mode: 'set' });
  // 장식: 가운데와 서로를 피해 흩는다. 벽 쪽에 더 많다.
  const decos = Array.from({ length: 24 }, (_, i) => deco(set, i % 6, Math.floor(i / 6))), placed: [number, number][] = [];
  for (let tries = 0; tries < 400 && placed.length < Math.round(size / 26); tries++) {
    const x = rng.range(40, size - 40), y = rng.range(36, size - 36), d = Math.hypot(x - c, y - c);
    if (d < 92 || rng.next() > 0.25 + (d / size) * 1.4 || placed.some(([px, py]) => Math.hypot(px - x, py - y) < 78)) continue;
    placed.push([x, y]);
    blit(out, decos[rng.int(0, 23)], X + x - 24, Y + y - 20, { flipX: rng.chance(0.5) });
  }
  blit(out, emblem(set), X + c - 64, Y + c - 64);
  const edge = { n: floorEdge(set, 'n'), s: floorEdge(set, 's'), w: floorEdge(set, 'w'), e: floorEdge(set, 'e') };
  for (let i = 16; i < size - 16; i += 16) { blit(out, edge.n, X + i, Y); blit(out, edge.s, X + i, Y + size - 16); blit(out, edge.w, X, Y + i); blit(out, edge.e, X + size - 16, Y + i); }
  blit(out, floorEdge(set, 'nw'), X, Y); blit(out, floorEdge(set, 'ne'), X + size - 16, Y); blit(out, floorEdge(set, 'sw'), X, Y + size - 16); blit(out, floorEdge(set, 'se'), X + size - 16, Y + size - 16);
  // 북쪽 벽: 상징 칸은 네 칸에 두 번
  const walls = [0, 1, 2, 3].map((i) => wallTile(set, i));
  for (let i = 0, n = 0; i < size; i += 32, n++) blit(out, walls[n % 4 === 2 ? 2 : n % 4 === 0 ? 3 : rng.chance(0.35) ? 1 : 0], X + i, 0);
  const w = wallSide(set, 'w'), e = wallSide(set, 'e'), s = wallSouth(set);
  for (let i = 0; i < size; i += 32) blit(out, s, X + i, Y + size);
  for (let y = 16; y < out.h - 16; y += 32) { blit(out, w, 0, y); blit(out, e, X + size, y); }
  blit(out, wallCorner(set, 'nw'), 0, 0); blit(out, wallCorner(set, 'ne'), X + size, 0); blit(out, wallCorner(set, 'sw'), 0, Y + size); blit(out, wallCorner(set, 'se'), X + size, Y + size);
  return { buf: out, ox: X + c, oy: Y + c };
}
