// 로비의 큰 구조물: 기사 동상, 포탈 세 개, 단상, 계단, 덩굴 벽, 순위판, 잠긴 온실, 룬 제단, 보관함.

import type { PixelBuf, Sprite } from '@/core/contracts';
import { alpha, ball, blit, createBuf, dot, ellipse, fbm, form, getPx, glow, hash2, line, M, mix, noteRamp, outline, paint, poly, polyline, RAMPS, rect, setPx, shade, shadow, shape, stepTones, strokeShape, tube, type Ramp } from '../core';
import { animate, still, wave } from '../registry';
import { archShape, box, cloth, cyl, finish, foliage, gem, hangingVine, inlay, ivy, limitColors, masonry, mossPatch, planks, recess, rubble, seat, tone } from '../props/parts';
import { DAIS, daisSheet, GRASS, LOBBY_STONE, MOSS, plazaSheet } from './ground';

const S = LOBBY_STONE, IR = RAMPS.iron, DI = RAMPS.darkIron, AU = RAMPS.gold, BR = RAMPS.bronze, ST = RAMPS.stone;
const TAU = Math.PI * 2;

/* ───────────── 기사 동상: 받침 128×112, 전체 높이 200 ───────────── */

/** 칼끝에 새 둥지가 있는 정원 기사(돌). 발밑 가운데 (cx, by) */
function knight(b: PixelBuf, cx: number, by: number, broken = false): void {
  const r = ST;
  const part = (s: ReturnType<typeof shape.poly>, w = 5, bias = 0, ramp: Ramp = r): void => { seat(b, s, [r[0], r[0]]); shade(b, s, ramp, form.bevel(s, b.w, b.h, w), { gloss: 0.15, bias, texture: (x, y) => (hash2(x >> 1, y >> 1, 4) < 0.05 ? -0.16 : 0) }); };
  // 망토
  part(shape.poly([[cx - 17, by - 66], [cx + 17, by - 66], [cx + 24, by - 30], [cx + 28, by - 3], [cx + 18, by - 1], [cx - 20, by - 1], [cx - 28, by - 4], [cx - 24, by - 32]]), 6, -0.16);
  for (const [a, e] of [[-20, -24], [-13, -15], [14, 17], [20, 24]]) line(b, cx + a, by - 44, cx + e, by - 4, r[1], { mode: 'atop' });
  // 다리
  for (const s of [-1, 1]) {
    part(shape.poly([[cx + s * 3, by - 32], [cx + s * 13, by - 32], [cx + s * 13, by - 8], [cx + s * 4, by - 8]]), 4, s > 0 ? -0.06 : 0);
    part(shape.poly([[cx + s * 2, by - 9], [cx + s * 14, by - 9], [cx + s * 17, by], [cx + s * 1, by]]), 3);
    part(shape.ellipse(cx + s * 8.4, by - 22, 6, 5.4), 3, 0.06);
  }
  // 치마 갑옷
  part(shape.poly([[cx - 15, by - 44], [cx + 15, by - 44], [cx + 19, by - 27], [cx + 9, by - 24], [cx, by - 29], [cx - 9, by - 24], [cx - 19, by - 27]]), 4);
  for (const x of [-9, 0, 9]) line(b, cx + x, by - 42, cx + x * 1.2, by - 28, r[1], { mode: 'atop' });
  // 가슴
  const chest = shape.poly([[cx - 17, by - 68], [cx - 8, by - 72], [cx + 8, by - 72], [cx + 17, by - 68], [cx + 15, by - 48], [cx + 12, by - 42], [cx - 12, by - 42], [cx - 15, by - 48]]);
  part(chest, 8, 0.05);
  // 가슴의 잎 문장
  inlay(b, shape.union(shape.ellipse(cx - 4, by - 57, 5, 2.8, -0.7), shape.ellipse(cx + 4, by - 57, 5, 2.8, 0.7), shape.rect(cx - 1, by - 60, 2, 11)), r, 4, r[1]);
  rect(b, cx - 13, by - 45, 26, 3, r[2]); rect(b, cx - 13, by - 45, 26, 1, r[4]); rect(b, cx - 3, by - 46, 6, 5, r[4]); rect(b, cx - 1, by - 45, 2, 3, r[1]);
  // 왼팔: 방패
  part(shape.capsule(cx - 18, by - 64, cx - 23, by - 48, 5.4, 4.6), 4);
  part(shape.ellipse(cx - 18, by - 66, 8, 7), 4, 0.08);
  const sh = shape.poly([[cx - 37, by - 58], [cx - 24, by - 62], [cx - 11, by - 58], [cx - 12, by - 38], [cx - 18, by - 28], [cx - 24, by - 23], [cx - 30, by - 28], [cx - 36, by - 38]]);
  part(sh, 4, 0.06); inlay(b, shape.sub(sh, shape.move(shape.poly([[cx - 35, by - 56], [cx - 24, by - 59], [cx - 13, by - 56], [cx - 14, by - 39], [cx - 24, by - 26], [cx - 34, by - 39]]), 0, 0)), r, 4);
  // 방패의 토마토 문장(얼굴이 금 가 있다)
  ball(b, cx - 24, by - 43, 8, 7.4, r, { gloss: 0.3 }); inlay(b, shape.star(cx - 24, by - 50, 6, 2.2, 5, Math.PI / 2, 0.6), r, 4, r[1]); for (const x of [-28, -23]) rect(b, cx + x, by - 45, 3, 2, r[0]); rect(b, cx - 28, by - 40, 8, 1, r[0]); polyline(b, [[cx - 20, by - 50], [cx - 23, by - 44], [cx - 19, by - 38]], r[0]);
  // 오른팔을 치켜들어 검
  part(shape.ellipse(cx + 18, by - 66, 8, 7), 4);
  part(shape.capsule(cx + 20, by - 66, cx + 30, by - 80, 5.2, 4.8), 4);
  part(shape.capsule(cx + 30, by - 80, cx + 27, by - 94, 4.8, 4.2), 4);
  if (!broken) {
    part(shape.poly([[cx + 23, by - 104], [cx + 24, by - 140], [cx + 27.5, by - 148], [cx + 31, by - 140], [cx + 32, by - 104]]), 3, 0.06, IR);
    line(b, cx + 27, by - 142, cx + 27, by - 106, IR[5]);
  }
  part(shape.round(cx + 17, by - 105, 21, 4, 2), 2, 0, AU); part(shape.ellipse(cx + 27.5, by - 96, 5.4, 5), 3); rect(b, cx + 26, by - 91, 3, 4, r[2]); ball(b, cx + 27.5, by - 86, 2.6, 2.6, AU);
  // 투구
  const helm = shape.union(shape.ellipse(cx, by - 82, 10.4, 11.6), shape.poly([[cx - 10, by - 82], [cx + 10, by - 82], [cx + 8, by - 70], [cx, by - 67], [cx - 8, by - 70]]));
  part(helm, 7, 0.05);
  rect(b, cx - 8, by - 84, 16, 3, r[0]); rect(b, cx - 8, by - 81, 16, 1, r[4]); line(b, cx, by - 81, cx, by - 69, r[4]); line(b, cx + 1, by - 81, cx + 1, by - 69, r[1]); for (const x of [-5, -3, 4, 6]) for (const y of [-76, -73]) dot(b, cx + x, by + y, r[0]);
  // 볏 대신 잎사귀 장식
  for (const [a, l] of [[-0.9, 9], [-0.3, 12], [0.35, 11], [0.95, 8]] as const) { const lf = strokeShape([[cx, by - 92], [cx + Math.sin(a) * l * 0.5, by - 92 - l * 0.8], [cx + Math.sin(a) * l, by - 92 - l]], 5, 1.2); part(lf, 2, 0.04); }
}
function statue(): PixelBuf {
  const W = 148, H = 268, b = createBuf(W, H), cx = 74, base = H - 6;
  // 받침: 128×112 발자국, 세 단. 단마다 윗면 테두리·앞면 돌·오른쪽 그늘을 둔다
  const tier = (x: number, y: number, w: number, h: number, face: number, ramp: Ramp, mid: number): void => {
    const top = h - face;
    noteRamp(b, ramp);
    for (let j = 0; j < top; j++) for (let i = 0; i < w; i++) { const e = Math.min(i, j, w - 1 - i, top - 1 - j); let c = tone(ramp, mid); const sg = e < 9 ? (i < 9 || i > w - 10 ? Math.floor(j / 18) : Math.floor(i / 22)) : 99; if (e < 9 && hash2(sg, i < 9 ? 1 : 2, w) < 0.3) c = mix(tone(ramp, mid), tone(ramp, mid - 1), 0.5); if (e < 9 && (i < 9 || i > w - 10 ? j % 18 === 0 : i % 22 === 0)) c = tone(ramp, 2); if (e === 9) c = tone(ramp, 2); if (e === 10 && (j === 10 || i === 10)) c = tone(ramp, mid - 1); if (e > 10) c = mix(tone(ramp, mid), tone(ramp, mid - 1), 0.35); if (j === top - 1 || i === 0) c = tone(ramp, 5); if (j === 0 || i === w - 1) c = tone(ramp, 2); if (hash2(x + i, y + j, 8) < 0.012) c = tone(ramp, 2); setPx(b, x + i, y + j, c); }
    masonry(b, x, y + top, w, face, ramp, w, 18, face > 20 ? 10 : face, 3);
    rect(b, x, y + top, w, 1, tone(ramp, 1)); rect(b, x, y + h - 1, w, 1, tone(ramp, 1));
  };
  tier(10, base - 124, 128, 124, 13, S, 4);
  paint(b, shape.rect(25, base - 106, 100, 92), alpha(M('ink'), 0.3));
  tier(22, base - 112, 100, 94, 15, S, 4);
  paint(b, shape.rect(37, base - 90, 78, 70), alpha(M('ink'), 0.34));
  tier(36, base - 100, 76, 78, 36, ST, 4);
  rect(b, 34, base - 60, 80, 4, ST[4]); rect(b, 34, base - 60, 80, 1, ST[5]); rect(b, 34, base - 57, 80, 1, ST[1]); rect(b, 34, base - 28, 80, 6, ST[3]); rect(b, 34, base - 28, 80, 1, ST[5]); rect(b, 34, base - 23, 80, 1, ST[1]);
  mossPatch(b, 10, base - 122, 60, 70, RAMPS.moss, 4, 0.6); mossPatch(b, 90, base - 118, 48, 60, RAMPS.moss, 14, 0.64);
  // 비문 판
  rect(b, 51, base - 53, 46, 22, BR[1]); rect(b, 52, base - 52, 44, 20, BR[2]); rect(b, 53, base - 51, 42, 18, BR[3]); rect(b, 53, base - 51, 42, 1, BR[5]); rect(b, 53, base - 51, 1, 18, BR[4]); for (let j = 0; j < 4; j++) for (let x = 0; x < 34; x += 1) if (hash2(x >> 1, j, 9) < 0.7) setPx(b, 57 + x, base - 47 + j * 4, BR[1]); for (const [x, y] of [[54, -50], [93, -50], [54, -35], [93, -35]]) dot(b, x, base + y, BR[5]);
  // 물뿌리개
  const feet = base - 72;
  paint(b, shape.ellipse(cx + 5, feet - 2, 30, 8), alpha(M('ink'), 0.36));
  knight(b, cx, feet);
  const wx = cx + 26, wy = feet + 6; cyl(b, wx, wy - 13, 11, 13, ST, { cap: 2 }); tube(b, wx + 5, wy - 5, wx + 13, wy - 12, 1.4, 1.2, ST); ellipse(b, wx + 13.5, wy - 13, 3, 2, ST[4]); paint(b, strokeShape([[wx - 5, wy - 4], [wx - 12, wy - 8], [wx - 4, wy - 14]], 1.8, 1.8), ST[3]);
  // 새 둥지와 새
  const nx = cx + 27.5, ny = feet - 147; const nest = shape.union(shape.ellipse(nx, ny, 10, 5), shape.ellipse(nx, ny - 2, 9, 3)); shade(b, nest, RAMPS.leather, form.sphere(nx, ny, 11, 6), { texture: (x, y) => (hash2(x, y, 4) - 0.5) * 0.5, gloss: 0 }); ellipse(b, nx, ny - 3, 7, 2, M('umber')); for (const [x, y] of [[-10, 1], [9, 2], [-6, 4], [6, 5]]) line(b, nx + x, ny + y, nx + x * 1.25, ny + y - 2, RAMPS.leather[4]); ball(b, nx - 1, ny - 6, 4.6, 4, RAMPS.clothBlue, { gloss: 0.3 }); ball(b, nx + 2.4, ny - 9, 3, 2.8, RAMPS.clothBlue); poly(b, [[nx + 5, ny - 10], [nx + 8, ny - 9], [nx + 5, ny - 8]], M('gold3')); dot(b, nx + 3, ny - 10, M('ink')); poly(b, [[nx - 5, ny - 7], [nx - 9, ny - 9], [nx - 5, ny - 4]], RAMPS.clothBlue[2]); dot(b, nx - 4, ny - 3, M('cream'));
  mossPatch(b, 84, base - 30, 54, 30, RAMPS.moss, 9, 0.58); ivy(b, 100, base - 58, 14, 34, 3, 0.4); ivy(b, 10, base - 40, 26, 40, 6, 0.52); hangingVine(b, 112, base - 52, 34, RAMPS.leaf, 3); hangingVine(b, 34, base - 24, 14, RAMPS.leaf, 2);
  outline(b);
  shadow(b, cx + 5, base - 4, 70, 7, 0.36);
  return b;
}
/** 부서진 동상(받침과 발목, 떨어진 투구) */
function statueBroken(): PixelBuf {
  const b = createBuf(96, 84), g = 78;
  box(b, 14, g - 34, 64, 34, 16, ST, { seed: 4, face: 'brick', bw: 12, bh: 6 });
  for (const s of [-1, 1]) { const x = 46 + s * 10; shade(b, shape.poly([[x - 6, g - 28], [x - 5, g - 50 - s * 5], [x + 1, g - 46 - s * 4], [x + 6, g - 52], [x + 7, g - 28]]), ST, form.column(x - 6, 13), { gloss: 0.1 }); box(b, Math.round(x - 8), g - 32, 17, 8, 4, ST); }
  const hx = 76, hy = g - 10; const h = shape.ellipse(hx, hy, 11, 11, 0.6); shade(b, h, ST, form.bevel(h, 96, 84, 6), { gloss: 0.15 }); const slit = shape.rotate(shape.rect(hx - 8, hy - 2, 15, 3), 0.7, hx, hy); paint(b, slit, ST[0]); paint(b, shape.rotate(shape.rect(hx - 8, hy + 1, 15, 1), 0.7, hx, hy), ST[4]);
  const bl = shape.rotate(shape.poly([[4, g - 6], [40, g - 8], [44, g - 5], [40, g - 2], [4, g - 1]]), -0.12, 20, g); shade(b, bl, IR, form.bevel(bl, 96, 84, 2), {});
  mossPatch(b, 8, g - 50, 82, 50, RAMPS.moss, 5, 0.56); rubble(b, 4, g + 1, 20, ST, 3, 7); hangingVine(b, 30, g - 24, 18, RAMPS.leaf, 4);
  return finish(b, { ground: g });
}

/* ───────────── 포탈: 아치 152×164, 소용돌이 8프레임 ───────────── */

const PORTAL_RAMPS: readonly Ramp[] = [
  [M('wine'), M('red1'), M('red2'), M('ember1'), M('gold3'), M('lemon')],
  [M('rust'), M('gold1'), M('gold2'), M('gold3'), M('gold4'), M('cream')],
  [M('pine'), M('leaf1'), M('leaf2'), M('leaf3'), M('acid2'), M('sprout')],
  // 번호 없는 기본 포탈: 푸른 비전
  [M('navy'), M('blue1'), M('blue2'), M('blue3'), M('blue4'), M('frost')],
];
/**
 * 소용돌이 무늬(램프 칸 1~5, 다섯 색 계단). 포탈마다 모양이 다르다.
 * 0 세 갈래 나선 · 1 반대로 감기는 네 갈래 금빛 띠 · 2 꽃잎 회오리 · 3 두 갈래 나선
 */
function swirlTone(n: number, d: number, a: number, t: number): number {
  if (d < 0.15) return 5;
  if (d < 0.24) return 4;
  if (n === 1) {
    // 금빛 나선 띠 넷이 반대 방향으로 단단히 감긴다. 가장자리로 갈수록 한 단 어둡고 가운데로 갈수록 밝다(동심원·방사 살은 과녁으로 읽힌다)
    const v = Math.sin(a * 4 + d * 11 + t * TAU);
    let k = v > 0.55 ? 4 : v > 0 ? 3 : v > -0.6 ? 2 : 1;
    if (d > 0.74) k = Math.max(1, k - 1); else if (d < 0.4 && k < 4) k++;
    return k;
  }
  if (n === 2) {
    const p = Math.cos(a * 5 - d * 7 + t * TAU), q = Math.cos(a * 5 - d * 7 + t * TAU + 0.6);
    return p > 0.82 - d * 0.3 ? 4 : p > 0.35 - d * 0.2 ? (q > p ? 3 : 4) : d > 0.72 ? 1 : 2;
  }
  const arms = n === 3 ? 2 : 3, v = Math.sin(a * arms + d * 8.5 - t * TAU) + 0.35 * Math.sin(a * 7 - d * 5 + t * TAU * 2);
  return v > 0.95 ? 4 : v > 0.5 ? 4 : v > 0 ? 3 : v > -0.55 ? 2 : 1;
}
export const portal = (n: number): Sprite => {
  const W = 168, H = 184, cx = 84, g = H - 8, rx = 42, ry = 54, cy = g - 64, r = PORTAL_RAMPS[n];
  const frame = createBuf(W, H);
  // 기단
  box(frame, 14, g - 16, 140, 16, 9, S, { face: 'brick', bw: 14, bh: 4, seed: 3 });
  box(frame, 24, g - 22, 120, 12, 8, S, { seed: 5 });
  // 아치: 쐐기돌을 하나씩 다른 명도로 쌓는다
  const outer = shape.union(shape.sub(shape.ellipse(cx, cy, rx + 22, ry + 24), shape.rect(0, cy, W, 200)), shape.rect(cx - rx - 22, cy, 22, g - 18 - cy), shape.rect(cx + rx, cy, 22, g - 18 - cy));
  const hole = shape.and(shape.union(shape.ellipse(cx, cy, rx, ry), shape.rect(cx - rx, cy, rx * 2, g - 22 - cy)), shape.rect(0, 0, W, g - 22));
  const ringS = shape.sub(outer, hole);
  shade(frame, ringS, S, form.bevel(ringS, W, H, 7), { gloss: 0.15, texture: (x, y) => { const a = Math.atan2((y - cy) / ry, (x - cx) / rx), k = y > cy ? Math.floor((y - cy) / 14) + (x < cx ? 40 : 60) : Math.floor(((a + Math.PI) / Math.PI) * 13); return (hash2(k, 3, 7) - 0.5) * 0.2 + (hash2(x >> 1, y >> 1, 4) < 0.05 ? -0.14 : 0); } });
  for (let i = 1; i < 13; i++) { const a = -Math.PI + (i / 13) * Math.PI; line(frame, cx + Math.cos(a) * (rx + 1), cy + Math.sin(a) * (ry + 1), cx + Math.cos(a) * (rx + 21), cy + Math.sin(a) * (ry + 23), S[1], { mode: 'atop' }); line(frame, cx + Math.cos(a) * (rx + 1) + 1, cy + Math.sin(a) * (ry + 1), cx + Math.cos(a) * (rx + 21) + 1, cy + Math.sin(a) * (ry + 23), S[4], { mode: 'atop' }); }
  for (let y = cy; y < g - 18; y += 14) for (const x of [cx - rx - 22, cx + rx]) { rect(frame, x, y, 22, 1, S[1]); rect(frame, x, y + 1, 22, 1, S[4]); }
  // 안쪽 테두리 금속과 룬
  const floorCut = shape.rect(0, 0, W, g - 22);
  paint(frame, shape.and(shape.sub(shape.union(shape.ellipse(cx, cy, rx + 5, ry + 5), shape.rect(cx - rx - 5, cy, rx * 2 + 10, g - 18 - cy)), hole), floorCut), (x, y) => (x + y < cx + cy - 20 ? AU[4] : x < cx ? AU[3] : AU[2]));
  paint(frame, shape.and(shape.sub(shape.union(shape.ellipse(cx, cy, rx + 1.2, ry + 1.2), shape.rect(cx - rx - 1.2, cy, rx * 2 + 2.4, g - 18 - cy)), hole), floorCut), AU[1]);
  // 머릿돌: 왕관 쓴 토마토
  inlay(frame, shape.poly([[cx - 18, cy - ry - 28], [cx + 18, cy - ry - 28], [cx + 13, cy - ry - 2], [cx - 13, cy - ry - 2]]), S, 4, S[1]);
  ball(frame, cx, cy - ry - 15, 10, 9, RAMPS.tomato, { bounce: 0.7 }); inlay(frame, shape.star(cx, cy - ry - 24, 9, 3.4, 5, Math.PI / 2, 0.55), RAMPS.leaf, 3); 
  for (const s of [-1, 1]) { rect(frame, cx + s * 4 - 2, cy - ry - 18, 4, 3, M('wine')); dot(frame, cx + s * 4 - 1, cy - ry - 17, M('gold4')); dot(frame, cx + s * 4, cy - ry - 17, M('gold4')); } rect(frame, cx - 6, cy - ry - 12, 12, 3, M('wine')); for (let i = 0; i < 4; i++) dot(frame, cx - 5 + i * 3, cy - ry - 12, M('cream'));
  // 옆 기둥 머리와 화로대
  for (const s of [-1, 1]) { const x = cx + s * (rx + 11); box(frame, x - 14, cy - 6, 28, 8, 3, S, { seed: 9 }); box(frame, x - 14, g - 32, 28, 12, 4, S, { seed: 8 }); gem(frame, x, cy - 6, 9, 19, 0, r); }
  mossPatch(frame, 14, cy - ry - 10, 46, 60, RAMPS.moss, 5 + n, 0.52); mossPatch(frame, 106, cy - ry, 48, 60, RAMPS.moss, 9 + n, 0.56); mossPatch(frame, 14, g - 30, 140, 30, RAMPS.moss, 8 + n, 0.6); ivy(frame, cx + rx + 4, cy + 2, 20, 46, 3 + n, 0.46); ivy(frame, cx - rx - 22, cy - 30, 18, 60, 7 + n, 0.56);
  for (const [x, y, l] of [[cx - rx - 16, cy - 2, 30], [cx + rx + 14, cy, 44], [cx + rx + 6, cy + 2, 20]]) hangingVine(frame, x, y, l, RAMPS.leaf, x + n);
  outline(frame);
  shadow(frame, cx + 3, g - 1, 72, 5, 0.36); // 반투명은 이 바닥 그림자뿐(기단 밖으로 나온 띠)
  // 돌 아치는 16색 안에서(소용돌이 다섯 단과 합쳐 스무 색 남짓)
  limitColors(frame, 16);
  return animate(8, (t, i) => {
    const b = createBuf(W, H);
    // 소용돌이: 세 갈래가 안으로 감긴다
    paint(b, hole, (x, y) => {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (d > 0.93 || y > g - 22) return r[1];
      return r[swirlTone(n, d, a, t)];
    });
    for (let k = 0; k < 12; k++) { const u = (t + k / 12) % 1, a = k * 2.4 + u * 4, d = 1 - u, x = cx + Math.cos(a) * d * (rx - 4), y = cy + Math.sin(a) * d * (ry - 4); if (d > 0.2) { dot(b, x, y, r[5]); if (k % 3 === 0) dot(b, x + 1, y, r[4]); } }
    blit(b, frame, 0, 0);
    // 아치 룬 여섯: 차례로 켜진다
    for (let k = 0; k < 6; k++) { const a = -Math.PI + ((k + 0.5) / 6) * Math.PI, x = Math.round(cx + Math.cos(a) * (rx + 13)), y = Math.round(cy + Math.sin(a) * (ry + 14)), on = (k + i) % 6 < 2; if (k === 2 || k === 3) continue; const c = on ? r[5] : r[3]; rect(b, x - 1, y - 3, 2, 7, c); rect(b, x - 3, y - (k % 2 ? 2 : 0), 6, 1, c); rect(b, x + (k % 3) - 2, y + 2, 2, 1, c); if (on) for (const [dx, dy] of [[-3, -4], [3, 4], [4, -3], [-4, 3]]) dot(b, x + dx, y + dy, r[4], 'atop'); }
    // 앞 기단 돌에 번지는 빛: 반투명을 겹치지 않고 돌 램프에서 한 단 밝힌다. 기단 밖 바닥의 빛은 렌더러의 포탈 빛(PORTAL_GLOW)이 맡는다.
    // 반투명은 소용돌이 안쪽(없음)과 바닥 그림자뿐이다
    for (let y = 0; y < 9; y++) for (let x = -rx; x < rx; x++) { const q = 1 - Math.abs(x) / rx, px = cx + x, py = g - 22 + y; if (q <= 0.06 + y * 0.09) continue; if (getPx(frame, px, py) >>> 0 & 255) { if (q > 0.4 + y * 0.06 && wave(t) > -0.6) stepTones(b, shape.rect(px, py, 1, 1), 1, { ramps: [S] }); } }
    return b;
  }, { fps: 10, ax: cx, ay: g - 4 });
};

/* ───────────── 단상과 계단 ───────────── */

/** 단상 768×240: 윗면(뒤 성벽 포함)과 앞면. 기준점은 (384, 88) = 세계 (0,-60) */
function platform(): PixelBuf {
  const W = 768, H = 240, b = createBuf(W, H), wallH = 46, faceY = 196, r = S;
  noteRamp(b, r);
  // 윗면 판석: 걸을 수 있는 면이라 광장보다 한 단 밝다. 뒤 성벽 밑에 그늘
  blit(b, daisSheet(W - 8, faceY - wallH, 77), 4, wallH);
  // 성벽 밑 그늘: 반투명 대신 판석 램프에서 두 단·한 단을 내린다(색 수를 늘리지 않는다)
  for (let y = wallH; y < wallH + 9; y++) for (let x = 4; x < W - 4; x++) if (y < wallH + 4 || (y < wallH + 9 && hash2(x >> 1, y, 5) < 1 - (y - wallH - 3) * 0.2)) stepTones(b, shape.rect(x, y, 1, 1), y < wallH + 3 ? -2 : -1, { ramps: [DAIS.tone, MOSS] });
  for (let y = faceY - 16; y < faceY - 4; y++) for (let x = 4; x < W - 4; x++) { const m = x % 30, j = y - faceY + 16; setPx(b, x, y, m === 29 || j === 0 ? tone(r, 2) : j === 1 || m === 0 ? tone(r, 5) : hash2(Math.floor(x / 30), 3, 4) < 0.3 ? tone(r, 4) : mix(tone(r, 4), tone(r, 5), 0.4)); }
  // 뒤쪽 낮은 성벽과 총안
  masonry(b, 4, 12, W - 8, wallH - 12, r, 5, 14, 7);
  for (let x = 4; x < W - 12; x += 28) { const bx = Math.min(x, W - 22); box(b, bx, hash2(x, 1, 4) < 0.18 ? 10 : 2, 17, 16, 5, r, { seed: x }); }
  rect(b, 4, 14, W - 8, 1, tone(r, 5));
  // 깃발 두 가지를 고르지 않은 간격으로: 붉은 제비꼬리(해 문장)와 짙은 초록 뾰족 깃발(토마토 문장)
  for (const [x, kind] of [[108, 0], [262, 1], [506, 0], [668, 1], [724, 0]] as const) {
    if (kind === 0) { cloth(b, x - 11, 18, 22, 27, RAMPS.clothRed, { end: 'swallow', trim: BR }); inlay(b, shape.ellipse(x, 30, 5, 5), AU, 3); rect(b, x - 13, 16, 26, 2, BR[4]); }
    else { cloth(b, x - 9, 18, 18, 30, RAMPS.clothGreen, { end: 'point', trim: AU, seed: x }); ball(b, x, 31, 4.2, 3.8, RAMPS.tomato, { gloss: 0.6 }); inlay(b, shape.star(x, 27.5, 4, 1.6, 5, Math.PI / 2, 0.6), RAMPS.leaf, 4); rect(b, x - 11, 16, 22, 2, DI[3]); rect(b, x - 11, 16, 22, 1, DI[4]); }
  }
  // 앞턱: 윗면과 앞면 사이 1px 하이라이트 모서리, 그 아래부터 그늘진 앞면
  rect(b, 2, faceY - 4, W - 4, 5, tone(r, 4)); rect(b, 2, faceY - 4, W - 4, 1, tone(r, 5)); rect(b, 2, faceY, W - 4, 1, M('cream')); rect(b, 2, faceY + 1, W - 4, 1, tone(r, 1));
  for (let x = 2; x < W - 2; x++) if (hash2(x >> 2, 9, 3) < 0.25) setPx(b, x, faceY, tone(r, 5));
  masonry(b, 4, faceY + 2, W - 8, 32, r, 9, 16, 8, 2);
  // 앞면은 위에서 내려오는 그늘: 윗줄이 가장 어둡고 기둥 오른쪽에 세로 그림자
  for (let y = faceY + 2; y < faceY + 7; y++) for (let x = 4; x < W - 4; x++) stepTones(b, shape.rect(x, y, 1, 1), -1);
  rect(b, 2, faceY + 32, W - 4, 5, tone(r, 1)); rect(b, 2, faceY + 32, W - 4, 1, tone(r, 3));
  for (let x = 40; x < W - 20; x += 92) { if ([0, 1, 2].some((i) => Math.abs(x - (384 + (i - 1) * 224)) < 60)) continue; box(b, x - 8, faceY - 6, 16, 42, 5, r, { seed: x }); skullTomato(b, x, faceY + 16); for (let y = faceY + 2; y < faceY + 36; y++) for (let i = 8; i < 12; i++) stepTones(b, shape.rect(x + i, y, 1, 1), -1); }
  // 난간 기둥
  for (const x of [8, 160 - 64, 160 + 64, 384 - 64, 384 + 64, 608 - 64, 608 + 64, W - 20]) { box(b, x - 6 + (x < 20 ? 4 : 0), faceY - 18, 13, 20, 4, r, { seed: x }); }
  for (const [x, w, sd] of [[10, 70, 2], [224, 60, 4], [440, 70, 7], [660, 96, 9]]) ivy(b, x, faceY - 6, w, 40, sd, 0.5);
  for (const [x, w, sd] of [[30, 80, 3], [300, 90, 5], [560, 70, 8], [690, 60, 11]]) ivy(b, x, 4, w, 42, sd, 0.54);
  // 앞턱에 매달린 이끼: 위가 밝고 끝이 어둡다
  const moss = RAMPS.moss;
  for (let x = 4; x < W - 4; x++) {
    const n = fbm(x / 18, 3, 6, 2), h = hash2(x, 2, 7), len = n > 0.52 ? Math.max(1, Math.round((n - 0.52) * 30 * (0.3 + h) + (h > 0.85 ? 5 : 0))) : 0;
    for (let j = 0; j < len; j++) setPx(b, x, faceY + 1 + j, tone(moss, j === 0 ? 5 : j < len * 0.45 ? 4 : j < len - 1 ? 3 : 2));
    if (len > 3) setPx(b, x, faceY + 1 + len, tone(moss, 1));
  }
  for (const [x, l] of [[30, 22], [66, 30], [246, 18], [290, 26], [470, 22], [522, 28], [700, 24], [736, 32]]) { hangingVine(b, x - 5, faceY, l, RAMPS.leaf, x); hangingVine(b, x + 4, faceY, l - 7, RAMPS.leaf, x + 3); }
  outline(b);
  // 앞면이 바닥에 던지는 그림자: 모두 불투명. 광장 위(가운데 74스터드)는 돌 그늘 두 줄, 풀밭 쪽은 풀밭 램프의 가장 짙은 두 단(반투명 검정 띠를 두지 않는다)
  for (let y = 0; y < 3; y++) for (let x = 4; x < W - 4; x++) { const onPlaza = Math.abs(x - 384) < 37 * 8 - 2; setPx(b, x, faceY + 38 + y, onPlaza ? (y < 2 ? tone(r, 1) : r[0]) : GRASS.tone[y < 2 ? 1 : 2]); }
  return limitColors(b, 32);
}
function skullTomato(b: PixelBuf, x: number, y: number): void { ball(b, x, y, 6, 5.4, ST, { gloss: 0.2 }); rect(b, x - 4, y - 2, 2, 2, ST[0]); rect(b, x + 2, y - 2, 2, 2, ST[0]); rect(b, x - 3, y + 2, 6, 1, ST[0]); inlay(b, shape.star(x, y - 5, 5, 2, 5, Math.PI / 2, 0.6), ST, 4); }
/** 돌계단. 폭 w, 단 수 n */
function stairs(w: number, n: number, rise: number, tread: number, rails: boolean): PixelBuf {
  const pad = rails ? 12 : 3, W = w + pad * 2, H = n * (rise + tread) + (rails ? 26 : 8), b = createBuf(W, H), r = S;
  for (let i = 0; i < n; i++) {
    const y = H - 5 - (n - i) * (rise + tread), x = pad;
    for (let j = 0; j < tread; j++) for (let k = 0; k < w; k++) { let t = j === 0 ? 2 : j === tread - 1 ? 5 : 4; const sg = Math.floor((k + i * 13) / 22); if ((k + i * 13) % 22 === 21) t = 2; else if (hash2(sg, i, 3) < 0.3 && t === 4) t = 3; if (hash2(k, i * 9 + j, 4) < 0.03) t--; setPx(b, x + k, y + j, tone(r, t)); }
    for (let j = 0; j < rise; j++) for (let k = 0; k < w; k++) { let t = j === 0 ? 2 : 2; if ((k + i * 13) % 22 === 21) t = 1; if (j === rise - 1) t = 1; setPx(b, x + k, y + tread + j, tone(r, t)); }
    for (let k = 0; k < w; k++) if (hash2(k >> 3, i, 9) < 0.06) setPx(b, x + k, y + tread - 1, tone(r, 3));
  }
  noteRamp(b, r);
  if (rails) for (const x of [2, W - 13]) { poly(b, [[x, 10], [x + 11, 10], [x + 11, H - 16], [x, H - 16]], tone(r, 4)); rect(b, x, 10, 1, H - 26, tone(r, 5)); rect(b, x + 10, 10, 1, H - 26, tone(r, 2)); rect(b, x, H - 16, 11, 11, tone(r, 3)); rect(b, x, H - 16, 11, 1, tone(r, 5)); rect(b, x + 10, H - 16, 1, 11, tone(r, 1)); for (const y of [2, H - 24]) { box(b, x - 1, y, 13, y < 10 ? 16 : 20, 5, r, { seed: x }); ball(b, x + 5.5, y, 4, 3.6, r); } }
  mossPatch(b, 2, 2, W - 4, H - 6, RAMPS.moss, 5, 0.74);
  outline(b, { skip: (x, y) => y < 4 && x > pad && x < W - pad });
  return b;
}

/* ───────────── 덩굴 벽 · 순위판 · 온실 · 제단 · 보관함 ───────────── */

const vineWall = (): Sprite => animate(4, (t) => {
  const b = createBuf(104, 124), g = 118, r = S;
  masonry(b, 6, g - 78, 34, 78, r, 3, 12, 7); masonry(b, 40, g - 54, 26, 54, r, 5, 12, 7); masonry(b, 66, g - 92, 30, 92, r, 7, 12, 7);
  for (const [x, w, y] of [[4, 38, 78], [64, 34, 92], [40, 26, 54]]) { rect(b, x, g - y - 5, w, 6, r[4]); rect(b, x, g - y - 5, w, 1, r[5]); rect(b, x, g - y, w, 1, r[1]); }
  for (const x of [5, 20, 33]) box(b, x, g - 96, 9, 15, 4, r, { seed: x }); for (const x of [65, 78, 89]) box(b, x, g - 110, 9, 15, 4, r, { seed: x });
  recess(b, archShape(72, g - 34, 16, 34, true), M('ink'), r[1]); recess(b, archShape(15, g - 30, 14, 30), M('ink'), r[1]);
  ivy(b, 6, g - 84, 34, 84, 3, 0.46); ivy(b, 38, g - 60, 30, 60, 5, 0.4); ivy(b, 64, g - 98, 34, 98, 7, 0.48);
  for (const [x, y, l] of [[10, 70, 40], [26, 70, 46], [44, 50, 34], [60, 50, 40], [80, 82, 50], [90, 80, 36], [70, 84, 24]]) hangingVine(b, x, g - y, l, RAMPS.leaf, x, wave(t, x / 40) * 1.4);
  for (const [x, y] of [[46, 40], [56, 46], [14, 64], [88, 70], [74, 88], [30, 50]]) { dot(b, x, g - y, M('gold4')); for (const [dx, dy, c] of [[-1, 0, 'lilac'], [1, 0, 'rose4'], [0, -1, 'lilac'], [0, 1, 'rose3']] as const) dot(b, x + dx, g - y + dy, M(c)); }
  foliage(b, 24, g - 4, 13, 5, RAMPS.leaf, 9, 3); foliage(b, 72, g - 3, 12, 5, RAMPS.leaf, 11, 3);
  return finish(b, { ground: g });
}, { fps: 3, ax: 52, ay: 117 });

/** variant 0 순위판(붉은 지붕·순위 줄) · 1 알림판(푸른 지붕·핀으로 꽂은 쪽지와 현상 수배 토마토) */
function boardPanel(b: PixelBuf, x: number, g: number, seed: number, variant = 0): void {
  const w = RAMPS.leather, W = 60;
  for (const px of [x + 4, x + W - 10]) { shade(b, shape.rect(px, g - 74, 6, 74), w, form.column(px, 6)); box(b, px - 3, g - 5, 12, 5, 2, S); }
  // 지붕
  const roof = shape.poly([[x - 4, g - 70], [x + 4, g - 84], [x + W - 4, g - 84], [x + W + 4, g - 70]]); shade(b, roof, variant ? RAMPS.clothTeal : RAMPS.clothRed, form.gradient(x, g - 84, x, g - 70, 0.9, 0.36), { gloss: 0, texture: (px, py) => ((px + (((py - g) >> 2) & 1) * 4) % 8 === 0 || (py - g + 100) % 4 === 0 ? -0.24 : 0) }); rect(b, x - 4, g - 70, W + 8, 2, AU[2]); rect(b, x - 4, g - 70, W + 8, 1, AU[4]);
  planks(b, x + 2, g - 66, W - 4, 48, w, { size: 8, seed }); rect(b, x + 5, g - 63, W - 10, 42, M('umber'));
  if (variant) { noticeBoard(b, x, g, seed); return; }
  // 양피지와 줄
  rect(b, x + 7, g - 61, W - 14, 38, M('bone3')); rect(b, x + 7, g - 61, W - 14, 1, M('cream')); rect(b, x + W - 8, g - 61, 1, 38, M('bone2')); rect(b, x + 7, g - 24, W - 14, 1, M('bone1'));
  noteRamp(b, RAMPS.bone);
  for (let j = 0; j < 6; j++) { const y = g - 52 + j * 5; const md = [AU[3], IR[4], RAMPS.copper[3]][j]; if (md !== undefined) { ellipse(b, x + 12, y + 1, 2, 2, md); } else rect(b, x + 11, y, 2, 2, M('bone1')); const n = 12 + Math.floor(hash2(j, 1, seed) * 10); for (let i = 0; i < n; i++) if (i % 5 !== 4) rect(b, x + 17 + i, y, 1, 2, M('brown2')); rect(b, x + W - 18, y, 7, 2, j < 1 ? M('red3') : M('brown3')); }
  rect(b, x + 18, g - 60, 24, 4, M('red2')); rect(b, x + 18, g - 60, 24, 1, M('red3')); for (let i = 0; i < 5; i++) rect(b, x + 21 + i * 4, g - 59, 2, 2, M('gold4'));
  ball(b, x + W / 2, g - 86, 6, 5.4, RAMPS.tomato, { bounce: 0.7 }); inlay(b, shape.star(x + W / 2, g - 91, 6, 2.4, 5, Math.PI / 2, 0.6), RAMPS.leaf, 3); rect(b, x + W / 2 - 4, g - 87, 2, 2, M('wine')); rect(b, x + W / 2 + 2, g - 87, 2, 2, M('wine')); rect(b, x + W / 2 - 3, g - 83, 6, 1, M('wine'));
  poly(b, [[x + W / 2 - 5, g - 92], [x + W / 2 - 6, g - 99], [x + W / 2 - 2, g - 95], [x + W / 2, g - 101], [x + W / 2 + 2, g - 95], [x + W / 2 + 6, g - 99], [x + W / 2 + 5, g - 92]], AU[4]); noteRamp(b, AU);
}
/** 알림판 내용: 코르크 바탕에 기울어진 쪽지 넷, 붉은 핀, 가운데 현상 수배 토마토 */
function noticeBoard(b: PixelBuf, x: number, g: number, seed: number): void {
  rect(b, x + 6, g - 62, 48, 40, M('brown3')); for (let i = 0; i < 40; i++) dot(b, x + 7 + hash2(i, 1, seed) * 46, g - 61 + hash2(i, 2, seed) * 38, M('brown2'));
  const note = (nx: number, ny: number, w: number, h: number, tilt: number, c: number): void => { const p = shape.rotate(shape.rect(nx, ny, w, h), tilt, nx + w / 2, ny + h / 2); paint(b, shape.move(p, 1, 1), M('umber')); paint(b, p, c); for (let j = 3; j < h - 2; j += 3) line(b, nx + 2, ny + j, nx + w - 3, ny + j + tilt * 4, M('bone1'), { mode: 'atop' }); dot(b, nx + w / 2, ny + 1, M('red3')); dot(b, nx + w / 2, ny, M('red4')); };
  note(x + 8, g - 59, 12, 14, -0.12, M('bone3')); note(x + 40, g - 58, 12, 12, 0.15, M('cream')); note(x + 9, g - 40, 11, 13, 0.1, M('bone2')); note(x + 41, g - 41, 11, 14, -0.08, M('bone3'));
  // 현상 수배: 사악한 토마토 얼굴
  rect(b, x + 22, g - 60, 16, 22, M('bone3')); rect(b, x + 22, g - 60, 16, 1, M('cream')); rect(b, x + 37, g - 60, 1, 22, M('bone1'));
  ball(b, x + 30, g - 49, 5.4, 5, RAMPS.tomato, { gloss: 0.6 }); inlay(b, shape.star(x + 30, g - 54, 4.4, 1.8, 5, Math.PI / 2, 0.6), RAMPS.leaf, 3);
  for (const s of [-1, 1]) poly(b, [[x + 30 + s * 1, g - 50], [x + 30 + s * 4, g - 52], [x + 30 + s * 3.5, g - 49]], M('wine'));
  rect(b, x + 27, g - 46, 6, 1, M('wine')); dot(b, x + 28, g - 46, M('cream')); dot(b, x + 31, g - 46, M('cream'));
  for (let i = 0; i < 10; i++) if (i % 4 !== 3) rect(b, x + 25 + i, g - 41, 1, 2, M('brown2'));
  dot(b, x + 30, g - 61, M('red3'));
  ball(b, x + W0 / 2, g - 86, 6, 5.4, RAMPS.clothTeal, { gloss: 0.4 }); dot(b, x + W0 / 2 - 2, g - 88, M('frost'));
}
const W0 = 60;
/** 판 하나(80×116, 발밑 y 111). variant 0 순위판 · 1 알림판 */
function boardOne(variant: 0 | 1): PixelBuf {
  const b = createBuf(80, 116);
  boardPanel(b, 8, 112, variant ? 6 : 2, variant);
  return finish(b, { ground: 111, shadow: 28, cx: 38 });
}
function greenhouse(): PixelBuf {
  const b = createBuf(92, 104), g = 98, fr = RAMPS.iron, gl = RAMPS.ice;
  box(b, 6, g - 14, 80, 14, 4, S, { face: 'brick', bw: 10, bh: 5 });
  const body = shape.poly([[10, g - 13], [10, g - 56], [46, g - 84], [82, g - 56], [82, g - 13]]); paint(b, body, mix(gl[2], M('pine'), 0.45));
  // 안에서 자라는 덩굴과 눈동자
  foliage(b, 24, g - 22, 11, 10, [M('pine'), M('pine'), M('leaf1'), M('leaf1'), M('leaf2'), M('leaf3')], 3, 4); foliage(b, 66, g - 24, 12, 12, [M('pine'), M('pine'), M('leaf1'), M('leaf1'), M('leaf2'), M('leaf3')], 5, 4); ball(b, 60, g - 44, 6, 5.6, [M('wine'), M('red1'), M('red1'), M('red2'), M('red3'), M('red4')]); for (const x of [57, 62]) { rect(b, x, g - 46, 2, 2, M('gold4')); } ball(b, 28, g - 40, 5, 4.6, [M('pine'), M('leaf1'), M('leaf1'), M('leaf2'), M('leaf3'), M('leaf4')]);
  paint(b, body, (x, y) => { const s = (x + y) % 26; return s < 5 ? alpha(gl[5], 0.4) : s === 8 || s === 9 ? alpha(gl[4], 0.4) : 0; });
  noteRamp(b, fr); for (const x of [10, 28, 46, 64, 80]) { rect(b, x, g - 56 - (x === 46 ? 26 : x === 28 || x === 64 ? 13 : 0), 2, 43 + (x === 46 ? 26 : x === 28 || x === 64 ? 13 : 0), fr[3]); rect(b, x, g - 56, 1, 43, fr[4]); } for (const y of [g - 57, g - 36]) { rect(b, 9, y, 74, 2, fr[3]); rect(b, 9, y, 74, 1, fr[5]); } line(b, 9, g - 56, 46, g - 85, fr[4], { w: 3 }); line(b, 46, g - 85, 82, g - 56, fr[2], { w: 3 }); ball(b, 46, g - 88, 4, 4, AU, { gloss: 1 });
  // 문과 사슬
  rect(b, 36, g - 42, 21, 30, M('umber')); planks(b, 38, g - 40, 17, 28, RAMPS.leather, { size: 4, vertical: true }); rect(b, 36, g - 42, 21, 2, fr[4]); for (let i = 0; i < 24; i++) { for (const s of [1, -1]) { const x = 34 + i, y = g - 26 + Math.round((i - 12) * 0.6 * s); setPx(b, x, y, i % 3 === 0 ? DI[5] : DI[3]); setPx(b, x, y + 1, DI[1]); } } inlay(b, shape.round(42, g - 30, 9, 9, 2), AU, 3); rect(b, 46, g - 27, 2, 4, M('umber')); paint(b, shape.ring(46.5, g - 30, 2.4, 4), AU[2]);
  // 깨진 유리와 넝쿨
  poly(b, [[68, g - 53], [76, g - 50], [73, g - 42], [66, g - 45]], M('pine')); polyline(b, [[64, g - 54], [68, g - 48], [78, g - 46]], gl[5]); hangingVine(b, 72, g - 48, 30, RAMPS.leaf, 2); hangingVine(b, 14, g - 58, 26, RAMPS.leaf, 5); ivy(b, 6, g - 60, 20, 60, 4, 0.5); ivy(b, 62, g - 40, 24, 40, 9, 0.62); mossPatch(b, 6, g - 14, 80, 14, RAMPS.moss, 3, 0.55);
  return finish(b, { ground: g });
}
const altar = (): Sprite => animate(4, (t, i) => {
  const b = createBuf(76, 92), g = 86, cx = 38, r = RAMPS.darkStone, rn = RAMPS.lightning;
  cyl(b, cx, g - 20, 66, 20, r, { cap: 9, foot: 8, capTone: 3 }); cyl(b, cx, g - 30, 46, 14, r, { cap: 7, foot: 6, capTone: 3 }); for (let k = 0; k < 9; k++) { const x = cx - 28 + k * 7; line(b, x, g - 6, x, g + 1, r[1], { mode: 'atop' }); }
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; inlay(b, shape.ellipse(cx + Math.cos(a) * 28, g - 9.4 + Math.sin(a) * 7, 2, 1.2), rn, (k + i) % 5 === 0 ? 5 : 3); }
  paint(b, shape.ring(cx, g - 21, 15, 17, 0.36), rn[i % 2 ? 4 : 3]);
  // 선돌 셋과 떠 있는 룬돌
  for (const [x, h, l, s] of [[12, 40, -3, 3], [64, 40, 3, 5]] as const) { const st = shape.poly([[x - 8, g - 10], [x - 8 + l, g - 14 - h * 0.86], [x + l, g - 14 - h], [x + 8 + l, g - 14 - h * 0.8], [x + 9, g - 10]]); seat(b, st, [r[0], r[0]]); shade(b, st, r, form.bevel(st, 76, 92, 4), { gloss: 0.1, texture: (px, py) => (hash2(px >> 1, py >> 1, s) < 0.08 ? -0.18 : 0) }); const on = (i + s) % 4 < 2, c = on ? rn[5] : rn[3], X = x + l * 0.5, Y = g - 36; rect(b, X - 1, Y - 6, 2, 13, c); if (s === 3) { line(b, X - 4, Y - 4, X, Y, c); line(b, X, Y, X + 4, Y - 4, c); } else { line(b, X - 4, Y + 2, X + 4, Y - 4, c); line(b, X - 4, Y + 5, X + 4, Y - 1, c); } }
  const y = g - 46 + Math.round(wave(t) * 2); const slab = shape.poly([[cx - 10, y - 12], [cx + 8, y - 14], [cx + 11, y + 8], [cx + 1, y + 14], [cx - 11, y + 9]]); seat(b, slab, [r[0], r[0]]); shade(b, slab, RAMPS.stone, form.bevel(slab, 76, 92, 4), { gloss: 0.3 });
  const c = i % 2 ? rn[5] : rn[4]; rect(b, cx - 1, y - 8, 2, 17, c); line(b, cx - 6, y - 5, cx + 5, y + 5, c); line(b, cx - 6, y + 3, cx, y - 3, c); dot(b, cx + 5, y - 6, c);
  finish(b, { ground: g - 2 });
  glow(b, rn[3], { radius: 4, strength: 0.42, only: [rn[4], rn[5]] });
  for (let k = 0; k < 6; k++) { const u = (t + k / 6) % 1; dot(b, cx - 18 + k * 7, g - 22 - u * 34, alpha(rn[5], 1 - u)); }
  return b;
}, { fps: 5, ax: 38, ay: 80 });
const stash = (open: boolean): PixelBuf => {
  const b = createBuf(72, 64), g = 58, w = RAMPS.wood, bx = 8, W = 56;
  if (!open) { const lid = shape.and(shape.ellipse(36, g - 26, 29, 20), shape.rect(0, 0, 72, g - 25)); shade(b, lid, w, form.barrel(g - 46, 30), { gloss: 0.2, texture: (_x, y) => ((y - g + 60) % 6 === 0 ? -0.28 : 0) }); for (const x of [bx, 33, 58]) for (let y = g - 48; y < g - 25; y++) for (let i = 0; i < 6; i++) if (lid(x + i + 0.5, y + 0.5)) setPx(b, x + i, y, AU[i === 0 ? 5 : i === 5 ? 2 : y < g - 40 ? 4 : 3]); }
  else { poly(b, [[8, g - 26], [10, g - 50], [62, g - 50], [64, g - 26]], w[2]); rect(b, 11, g - 48, 50, 18, w[1]); for (const [x, y, c] of [[16, 30, 0], [24, 32, 1], [33, 34, 2], [42, 31, 0], [52, 33, 1], [47, 29, 2], [28, 29, 0]] as const) ball(b, x, g - y, 4, 3.4, [AU, RAMPS.clothRed, RAMPS.ice][c], { gloss: 1 }); rect(b, 8, g - 51, 56, 3, AU[4]); rect(b, 8, g - 51, 56, 1, AU[5]); }
  planks(b, bx, g - 25, W, 25, w, { size: 6, seed: 3 }); rect(b, bx - 1, g - 27, W + 2, 4, AU[3]); rect(b, bx - 1, g - 27, W + 2, 1, AU[5]); rect(b, bx - 1, g - 24, W + 2, 1, AU[1]); for (const x of [bx, 33, 58]) { rect(b, x, g - 23, 6, 23, AU[3]); rect(b, x, g - 23, 1, 23, AU[5]); rect(b, x + 5, g - 23, 1, 23, AU[1]); for (const y of [g - 20, g - 5]) { dot(b, x + 2, y, AU[5]); dot(b, x + 3, y + 1, AU[1]); } } rect(b, bx, g - 4, W, 4, AU[2]); rect(b, bx, g - 4, W, 1, AU[4]); noteRamp(b, AU);
  if (!open) { const lk = shape.round(30, g - 32, 13, 14, 3); seat(b, lk, [AU[0], AU[0]]); shade(b, lk, AU, form.bevel(lk, 72, 64, 3), { gloss: 0.8 }); ellipse(b, 36.5, g - 27, 2, 2, M('umber')); rect(b, 36, g - 26, 1, 4, M('umber')); }
  return finish(b, { ground: g });
};

export const structures: Readonly<Record<string, () => Sprite>> = {
  statue: () => still(limitColors(statue(), 32), { ax: 74, ay: 268 - 6 - 56 }),
  statue_broken: () => still(statueBroken(), { ax: 48, ay: 76 }),
  portal: () => portal(3), portal_0: () => portal(0), portal_1: () => portal(1), portal_2: () => portal(2),
  platform: () => still(platform(), { ax: 384, ay: 88 }),
  stairs: () => { const b = stairs(88, 6, 5, 6, true); return still(b, { ax: b.w >> 1, ay: b.h - 5 - 24 }); },
  stairs_down: () => { const b = stairs(72, 5, 4, 5, false); return still(b, { ax: b.w >> 1, ay: 14 }); },
  vine_wall: vineWall,
  board_rank: () => still(limitColors(boardOne(0), 24), { ax: 38, ay: 111 }),
  board_notice: () => still(limitColors(boardOne(1), 24), { ax: 38, ay: 111 }),
  greenhouse: () => still(limitColors(greenhouse(), 28), { ax: 46, ay: 84 }),
  altar, stash: () => still(stash(false), { ax: 36, ay: 48 }), stash_open: () => still(stash(true), { ax: 36, ay: 48 }),
};
