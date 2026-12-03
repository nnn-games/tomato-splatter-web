// 모든 전장이 함께 쓰는 덧씌움: 벽 윗단에 걸치는 덩굴과 열매, 토마토 얼굴 깃발, 작은 토마토 열매.

import type { PixelBuf } from '@/core/contracts';
import { drawAscii, hash2, M, noteRamp, RAMPS, setPx, solid, type Ramp } from '../core';
import { cloth, hangingVine, tone } from '../props/parts';

/** 작은 토마토 열매(5×5)와 초록 꼭지. (x,y)는 열매 가운데 */
export function tomatoFruit(b: PixelBuf, x: number, y: number, big = false): void {
  const r = RAMPS.tomato, g = RAMPS.leaf;
  noteRamp(b, r, g);
  const key = { o: r[1], s: r[2], b: r[3], l: r[4], h: r[5], g: g[3], G: g[2] };
  if (big) drawAscii(b, x - 3, y - 4, `
    ..GgG..
    .sGgGs.
    sbllbbs
    sbhlbbs
    sbbbbbs
    .sbbbs.
    ..sss..`, key);
  else drawAscii(b, x - 2, y - 3, `
    .GgG.
    sblbs
    sbhbs
    sbbbs
    .sss.`, key);
}

/** 벽 윗단 앞턱(y)에 걸친 덩굴. x0~x1 사이에 줄기가 물결치고 가닥이 늘어진다. fruit면 토마토가 달린다. */
export function vineDrape(b: PixelBuf, x0: number, x1: number, y: number, seed: number, fruit = true, ramp: Ramp = RAMPS.leaf): void {
  const v = RAMPS.vine;
  noteRamp(b, ramp, v);
  // 앞턱을 따라 기는 줄기(2px)와 잎
  for (let x = x0; x <= x1; x++) {
    const yy = Math.round(y + Math.sin(x * 0.45 + seed) * 1.2);
    setPx(b, x, yy, tone(v, 2)); setPx(b, x, yy + 1, tone(v, 1));
    if ((x + seed) % 3 === 0) { const up = hash2(x, seed, 2) < 0.5; setPx(b, x, yy + (up ? -1 : 2), tone(ramp, up ? 4 : 3)); setPx(b, x + 1, yy + (up ? -1 : 2), tone(ramp, 3)); setPx(b, x + 1, yy + (up ? -2 : 3), tone(ramp, up ? 5 : 2)); }
  }
  // 늘어진 가닥
  let fruits = 0;
  for (let x = x0 + 1 + (seed % 3); x < x1; x += 4 + Math.floor(hash2(x, seed, 4) * 4)) {
    const len = 5 + Math.floor(hash2(x, seed, 5) * 14);
    hangingVine(b, x, y + 1, len, ramp, seed + x, 0);
    if (fruit && fruits < 2 && hash2(x, seed, 6) < 0.55) { tomatoFruit(b, x, y + len + 2, hash2(x, seed, 7) < 0.4); fruits++; }
  }
}

/** 토마토 얼굴 깃발(폭 13, 높이 h). 가로대에 매달린 제비꼬리 천 위에 사악하게 웃는 토마토. */
export function tomatoBanner(b: PixelBuf, x: number, y: number, h: number, ramp: Ramp = RAMPS.clothRed, trim: Ramp = RAMPS.gold): void {
  const w = 13;
  cloth(b, x, y + 2, w, h - 2, ramp, { end: 'swallow', trim, seed: 3 });
  // 가로대와 고리
  for (let i = -2; i <= w + 1; i++) { setPx(b, x + i, y, tone(RAMPS.darkIron, i < 0 || i > w - 1 ? 2 : 4)); setPx(b, x + i, y + 1, tone(RAMPS.darkIron, 1)); }
  setPx(b, x - 2, y - 1, tone(RAMPS.darkIron, 3)); setPx(b, x + w + 1, y - 1, tone(RAMPS.darkIron, 3));
  const r = RAMPS.tomato, g = RAMPS.leaf;
  noteRamp(b, r, g);
  drawAscii(b, x + 1, y + 4, `
    ....g.g....
    ...GgGgG...
    ..sbbGbbs..
    .sblbbbbbs.
    sblyybbyybs
    sbkyybyykbs
    sbbbbbbbbbs
    sbkwkwkwkbs
    .skkkkkkks.
    ..ssbbbss..`, { s: r[1], b: r[3], l: r[5], y: M('gold4'), k: M('wine'), w: M('cream'), g: g[4], G: g[2] });
}

/** 위가 비어 있는 곳까지 칠했는지(덮개가 벽 밖으로 나가지 않게) */
export const onWall = (b: PixelBuf, x: number, y: number): boolean => solid(b, x, y);
