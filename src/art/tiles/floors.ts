// 전장 15곳의 바닥 무늬와 재질. floor.ts의 생성기에 넣을 사양이다.

import { alpha, hash2, M, mix, RAMPS, T, type Ramp } from '../core';
import { checks, cover, crackLine, diamonds, eachCell, herring, layFloor, octagons, scales, slabs, starCross, voronoi, type Cell, type Floor, type FloorSpec } from './floor';
import { kitOf, type ArenaKit } from './kit';
import { coralSandTones, dune, duneTones, floorPen, forestMossTones, groutLobes, mossMass } from './mounds';
import { boltDisc, cloudMist, colorAt, crystalCluster, gearInlay, glyphTablet, riftFissure, boltStrip, boneMosaic, caustic, constellation, floorBook, glassShards, glyph, grate, lavaChannel, paper, place, rootPath, snowDrift, spill, stainedLight, tint } from './marks';

/** 줄눈 가운데 무늬값이 높은 곳만 빛나는 색으로 */
function litGrout(f: Floor, level: number, colors: readonly number[], salt: number, grout: number, scale = 22): void {
  const n = f.noise(scale, salt, 2);
  f.each((x, y, i) => {
    if (f.tone[i] > grout || f.ext[i]) return;
    const v = n(x, y) - level;
    if (v > 0) f.ext[i] = colors[Math.min(colors.length - 1, Math.floor(v * 22))];
    else if (v > -0.03) f.ext[i] = mix(f.kit.tone[f.tone[i]], colors[0], 0.45);
  });
}
const rivet = (f: Floor, x: number, y: number): void => { f.add(x, y, 2); f.add(x + 1, y + 1, -2); f.add(x + 1, y, -1); f.add(x, y + 1, -1); };
function corners(f: Floor, c: Cell, m: number, fn: (x: number, y: number) => void): void {
  fn(c.x0 + m, c.y0 + m); fn(c.x1 - m - 2, c.y0 + m); fn(c.x0 + m, c.y1 - m - 2); fn(c.x1 - m - 2, c.y1 - m - 2);
}
/** 칸 안쪽에 홈을 판 테두리 */
function groove(f: Floor, c: Cell, m: number): void {
  for (let x = c.x0 + m; x <= c.x1 - 1 - m; x++) { f.add(x, c.y0 + m, -1); f.add(x, c.y1 - 1 - m, -1); f.add(x, c.y0 + m + 1, 1); }
  for (let y = c.y0 + m + 1; y < c.y1 - 1 - m; y++) { f.add(c.x0 + m, y, -1); f.add(c.x1 - 1 - m, y, -1); f.add(c.x0 + m + 1, y, 1); }
}
/** 반복하지 않는 바닥은 오른쪽·아래 끝의 격자점까지 그린다 */
const pad = (f: Floor): number => (f.periodic ? 0 : 32);
const inner = (f: Floor, x: number, y: number, m = 3): boolean => f.mask(x, y, m) > 0.9;
/** 눈에 띄는 칸 장식은 변형끼리 나누는 테두리 칸에 두지 않는다(64칸마다 같은 자리에 되풀이되므로) */
const own = (f: Floor, c: Cell): boolean => !(f.sharedEdges && c.fixed);
/** 풀 한 포기 */
function tuft(f: Floor, x: number, y: number, r: Ramp, big: boolean): void {
  if (!inner(f, x, y, 4)) return;
  f.color(x, y, r[T.SHADE]); f.color(x - 1, y - 1, r[T.BASE]); f.color(x + 1, y - 1, r[T.BASE]); f.color(x, y - 1, r[T.SHADE]);
  f.color(x + 1, y - 2, r[T.LIGHT]);
  if (big) { f.color(x - 2, y - 2, r[T.LIGHT]); f.color(x, y - 2, r[T.BASE]); f.color(x + 2, y - 3, r[T.LIGHT]); f.color(x + 2, y - 1, r[T.SHADE]); f.color(x, y - 3, r[T.LIGHT]); }
}
const grassRamp = (k: ArenaKit): Ramp => [k.tone[0], mix(k.tone[1], k.acc[0][T.DEEP], 0.6), mix(k.tone[3], k.acc[0][T.SHADE], 0.38), mix(k.tone[5], k.acc[0][T.SHADE], 0.36), mix(k.tone[7], k.acc[0][T.BASE], 0.42), k.acc[2][T.BASE]];
const count = (f: Floor, per10k: number): number => Math.round((f.W * f.H * per10k) / 10000);

export const FLOOR_SPECS: Readonly<Record<string, FloorSpec>> = {
  forge: {
    pattern: slabs(16, [[2, 2, 4], [2, 1, 3], [1, 2, 2], [3, 2, 2], [1, 1, 1], [2, 3, 1]]),
    spread: [[0, 6], [1, 2], [-1, 3]], grout: 0, deep: 0, worn: 0.06, hi: 2, lo: 2, pits: 10, cracks: 1.3, stain: 0.64, mottle: 12,
    after: (f) => {
      eachCell(f, 14, 14, (c, w, h) => {
        const r = f.rand(c, 9);
        if (r < 0.38) { corners(f, c, 3, (x, y) => rivet(f, x, y)); if (w > 20 && h > 20 && r < 0.2) groove(f, c, 6); }
        else if (r > (f.periodic ? 0.8 : 0.968) && w === 32 && h === 32 && own(f, c)) grate(f, c.x0 + 5, c.y0 + 5, w - 10, h - 10); // 불구멍 쇠살: 네모난 큰 판에만 드물게(작은 쇠살이 흩어지면 기계 상자처럼 보인다)
      });
      litGrout(f, 0.62, [f.kit.acc[0][T.DEEP], f.kit.acc[0][T.SHADE], f.kit.acc[0][T.BASE], f.kit.acc[1][T.BASE]], 91, 0);
      // 줄눈을 따라 판 용암 홈
      place(f, 0.14, 48, (x, y, i) => {
        const horiz = f.periodic ? i === 4 : f.rng.chance(0.55), len = f.periodic ? 34 : f.rng.int(3, 9) * 16;
        if (f.periodic) { if (horiz) lavaChannel(f, x - 17, y - 2, len, true); else lavaChannel(f, x - 2, y - 17, len, false); return; }
        if (horiz) lavaChannel(f, x - (x % 16), y - (y % 16) - 3, len, true); else lavaChannel(f, x - (x % 16) - 3, y - (y % 16), len, false);
      });
    },
  },
  ice: {
    pattern: slabs(16, [[2, 2, 4], [3, 2, 2], [2, 3, 2], [1, 2, 1], [2, 1, 1], [3, 3, 2]]),
    // 판 안쪽의 흐린 두 단 얼룩(mottle)은 두지 않는다: 경계가 매끈한 큰 그늘이 얼음판 위에 엷게 번져 보였다. 명도 차는 칸 단위로만 준다
    spread: [[0, 5], [1, 3], [-1, 2]], grout: 2, deep: 1, worn: 0.06, hi: 2, lo: 2, stain: 0.64, stainCells: true,
    after: (f) => {
      // 비친 빛: 칸마다 비스듬한 띠
      eachCell(f, 20, 20, (c, w, h) => {
        if (f.rand(c, 8) < 0.45) return;
        const o = Math.floor(f.rand(c, 5) * w * 0.8) + 8;
        for (let y = 3; y < h - 4; y++) for (let x = 3; x < w - 4; x++) { const s = x + y - o; if ((s >= 0 && s < 5) || s === 7) f.add(c.x0 + x, c.y0 + y, 1); if (s === 2) f.add(c.x0 + x, c.y0 + y, 1); }
      });
      for (let k = 0; k < count(f, 2.2); k++) crackLine(f, f.rng.int(6, f.W - 7), f.rng.int(6, f.H - 7), f.rng.int(7, 18), f.rng.range(0, 6.28), 2, f.kit.tone[8]);
      // 서리 덮개: 경계가 분명한 불투명 세 단. 큰 바닥에서는 문턱을 올려 화면마다 몇 덩이만 남긴다(수십 개 흩어지면 위장 무늬가 된다)
      const n = f.noise(38, 12, 3);
      cover(f, n, f.periodic ? 0.71 : 0.765, [f.kit.tone[5], mix(f.kit.tone[8], f.kit.acc[0][3], 0.55), M('frost')], { grain: 0.03, share: 0.14 });
      place(f, 0.24, 32, (x, y, i) => snowDrift(f, x, y, f.periodic ? 13 : f.rng.range(10, 22), f.periodic ? 7 : f.rng.range(5.5, 9), i * 13 + 5));
    },
  },
  desert: {
    pattern: slabs(8, [[4, 3, 4], [3, 3, 3], [5, 3, 2], [2, 2, 2], [3, 4, 2], [4, 4, 1], [2, 3, 2]]),
    spread: [[0, 6], [1, 2], [-1, 3]], grout: 1, deep: 1, worn: 0.8, pits: 12, cracks: 1.6, stain: 0.62, stainCells: true,
    after: (f) => {
      eachCell(f, 22, 22, (c, w, h) => { const r = f.rand(c, 4); if (r < 0.2) groove(f, c, 4); else if (r > 0.62 && own(f, c)) { groove(f, c, 2); glyph(f, c.x0 + (w >> 1) - 3, c.y0 + (h >> 1) - 4, Math.floor(f.rand(c, 6) * 7)); if (w >= 36) { glyph(f, c.x0 + (w >> 1) - 11, c.y0 + (h >> 1) - 4, Math.floor(f.rand(c, 7) * 7)); glyph(f, c.x0 + (w >> 1) + 5, c.y0 + (h >> 1) - 4, Math.floor(f.rand(c, 8) * 7)); } } });
      // 모래 더미: 가장자리가 끊긴 불투명 더미가 화면(640×360)마다 네댓 개. 벽 쪽에 더 많고 가운데 판석은 드러난다.
      // 넓게 깐 연한 모래 덮개는 판석 무늬를 지우고 흐린 필터처럼 보여서 두지 않는다
      sandDrifts(f);
      // 모래에 반쯤 묻힌 상형 판석
      place(f, 0.07, 30, (x, y, i) => glyphTablet(f, x - 12, y - 8, 23, 13, i * 5 + 3));
    },
  },
  crystal: {
    pattern: voronoi(16, 0.62), spread: [[0, 5], [1, 2], [-1, 3]], grout: 1, deep: 0, worn: 0.35, pits: 5, cracks: 0.8, stain: 0.6,
    after: (f) => {
      const a = f.kit.acc[0];
      litGrout(f, 0.58, [a[T.DEEP], a[T.SHADE], a[T.BASE], a[T.LIGHT]], 52, 1, 18);
      // 결정 판: 칸 하나가 통째로 자수정. 왼쪽 위 면은 밝고 오른쪽 아래 면은 어둡다
      f.cells.forEach((c, id) => {
        const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1;
        if (w < 9 || h < 9 || w >= f.W || h >= f.H || !own(f, c) || f.rand(c, 14) > (f.periodic ? 0.2 : 0.035)) return;
        const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
        for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) {
          const i = f.at(x, y);
          if (i < 0 || f.ids[i] !== id || f.tone[i] <= 1) continue;
          const up = f.id(x, y - 1) !== id || f.id(x - 1, y) !== id, dn = f.id(x, y + 2) !== id || f.id(x + 2, y) !== id, s = (x - cx) / w + (y - cy) / h, q = (x - cx) / w - (y - cy) / h;
          f.ext[i] = up ? a[T.SHINE] : dn ? a[T.DEEP] : Math.abs(s + 0.12) < 0.05 ? a[T.LIGHT] : s < -0.12 ? (q < 0 ? a[T.LIGHT] : a[T.BASE]) : q > 0.05 ? a[T.SHADE] : a[T.BASE];
        }
      });
      place(f, 0.12, 24, (x, y, i) => crystalCluster(f, x, y, f.periodic ? 1.2 : f.rng.range(0.9, 1.5), i * 23 + 9));
      for (let k = 0; k < count(f, 3); k++) { // 박힌 수정 조각
        const x = f.rng.int(6, f.W - 8), y = f.rng.int(8, f.H - 6);
        if (!inner(f, x, y, 6)) continue;
        f.color(x, y, a[T.DEEP]); f.color(x + 1, y, a[T.SHADE]); f.color(x, y - 1, a[T.BASE]); f.color(x + 1, y - 1, a[T.SHADE]); f.color(x, y - 2, a[T.LIGHT]); f.color(x - 1, y, f.kit.tone[1]); f.color(x + 2, y, f.kit.tone[2]);
      }
    },
  },
  forest: {
    pattern: voronoi(13, 0.85, { sy: 0.85, sizes: 1 }), spread: [[0, 6], [1, 2], [-1, 3]], grout: 1, deep: 0, worn: 0.04, hi: 3, lo: 2, pits: 2, stain: 0.66, stainCells: true,
    after: (f) => {
      forestMoss(f);
      place(f, 0.13, 40, (x, y, i) => rootPath(f, f.periodic ? (i === 4 ? x - 20 : x) : x, f.periodic ? (i === 4 ? y : y - 20) : y, f.periodic ? (i === 4 ? 0.1 : 1.45) : f.rng.range(0, 6.28), f.periodic ? 40 : f.rng.range(60, 140), f.periodic ? 6 : f.rng.range(5, 8.5), i * 31 + 7));
    },
  },
  brass: {
    pattern: checks(16), kind: [4, 6], spread: [[0, 9], [-1, 1]], grout: 1, deep: 0, worn: 0.35, pits: 4, lo: 0,
    after: (f) => { eachCell(f, 14, 14, (c) => {
      const r = f.rand(c, 9);
      if (c.kind === 0) {
        for (let x = c.x0 + 2; x <= c.x1 - 3; x += 4) { rivet(f, x, c.y0 + 1); rivet(f, x, c.y1 - 3); }
        if (r < 0.14) ringMark(f, c.x0 + 7.5, c.y0 + 7.5, 5.2);
        else if (r < 0.26) for (let i = 4; i < 12; i++) for (const j of [5, 8, 11]) { f.add(c.x0 + i, c.y0 + j - 1, -2); f.add(c.x0 + i, c.y0 + j, 1); }
      } else if (r < 0.45) groove(f, c, 3);
      else if (r < 0.6) for (let i = 3; i < 12; i++) { f.add(c.x0 + i, c.y0 + i, 1); f.add(c.x0 + 14 - i, c.y0 + i, 1); }
    });
    // 바닥에 박은 큰 황동 톱니
    place(f, 0.08, 30, (x, y, i) => gearInlay(f, x, y, f.periodic ? 11 : f.rng.int(9, 16), 10 + (i % 3) * 2));
    },
  },
  gothic: {
    pattern: starCross(32), kind: [4, 3], spread: [[0, 6], [-1, 2], [1, 1]], grout: 1, deep: 0, worn: 0.4, pits: 5, cracks: 1.4, stain: 0.58, stainCells: true,
    after: (f) => {
      for (let gy = 0; gy < f.H + pad(f); gy += 32) for (let gx = 0; gx < f.W + pad(f); gx += 32) {
        // 별 안의 여덟 잎과 십자 가운데 마름모. 마름모는 붉은 빛이 아니라 바랜 놋쇠(붉은색은 창으로 든 빛과 적·공격 예고 몫이다)
        petals(f, gx + 16, gy + 16);
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const d = Math.abs(i) + Math.abs(j); if (d <= 3) f.color(gx + i, gy + j, d === 3 ? f.kit.tone[1] : i + j < 0 ? mix(M('gold3'), f.kit.tone[7], 0.5) : mix(M('gold2'), f.kit.tone[3], 0.55)); }
      }
      // 창으로 든 붉은 빛
      if (f.periodic) place(f, 0, 0, (x, y, i) => glassShards(f, x, y, i * 7 + 3));
      else place(f, 0.12, 70, (x, y, i) => stainedLight(f, x - 20, y - 18, f.rng.range(1.6, 2.1), i * 7 + 3));
    },
  },
  sky: {
    // 따뜻한 사암 팔각 판(kit의 FLOOR_ART). 줄눈은 1px 짙은 그림자 줄이라 판이 한 장씩 떨어져 보인다
    pattern: octagons(32, 7), kind: [4, 3], spread: [[0, 6], [1, 2], [-1, 2]], grout: 0, deep: 0, hi: 2, lo: 1, worn: 0.3, pits: 4, cracks: 1, stain: 0.72,
    after: (f) => {
      eachCell(f, 24, 24, (c) => { if (c.kind === 0 && f.rand(c, 6) < 0.18) ringMark(f, (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2, 9.4); });
      // 하늘색 마름모 상감은 네 칸에 하나(64px마다). 나머지 모퉁이는 바닥 돌 마름모로 둔다
      const a = f.kit.acc[0], t = f.kit.tone;
      for (let gy = 0; gy < f.H + pad(f); gy += 64) for (let gx = 0; gx < f.W + pad(f); gx += 64)
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.abs(i) + Math.abs(j); if (d <= 4) f.color(gx + i, gy + j, d === 4 ? t[0] : d === 3 ? (i + j < 0 ? M('gold3') : M('gold2')) : i + j <= -1 ? a[T.LIGHT] : i + j >= 2 ? a[T.SHADE] : a[T.BASE]); }
      // 판 위로 낮게 깔린 구름 조각(드물게)과 바람 결
      place(f, 0.08, 30, (x, y, i) => cloudMist(f, x, y, f.periodic ? 1 : f.rng.range(0.9, 1.4), i * 19 + 2));
      if (!f.periodic) place(f, 0.22, 12, (x, y, i) => { const len = 8 + (i % 4) * 3; for (let q = 0; q < len; q++) { const yy = y + Math.round(Math.sin(q * 0.4 + i) * 1.2); if (f.tone[f.at(x + q, yy)] > 2) f.color(x + q, yy, mix(colorAt(f, x + q, yy), M('cream'), q < 2 || q > len - 3 ? 0.18 : 0.32)); } });
    },
  },
  coral: {
    pattern: scales(16), spread: [[0, 5], [1, 2], [-1, 3]], grout: 1, deep: 1, worn: 0.3, pits: 3, stain: 0.6, stainCells: true,
    after: (f) => {
      // 물빛 그물: 물 아래 비친 빛이 판 위에 밝은 줄로 어른거린다(모래톱보다 먼저 그려 모래 위로는 비치지 않는다)
      const per = f.periodic ? 64 : 0, lite = f.kit.acc[1][T.LIGHT];
      f.each((x, y, i) => {
        if (f.tone[i] <= 1) return;
        const e = caustic(x, y, per, 81);
        if (e < 0.8) f.ext[i] = f.ext[i] ? mix(f.ext[i], M('frost'), 0.3) : mix(f.kit.tone[Math.min(8, f.tone[i] + 2)], lite, 0.35);
        else if (e < 1.7 && !f.ext[i]) f.add(x, y, 1);
      });
      // 모래톱: 넓게 깐 민트 덮개(경계가 흐리고 물빛 그물이 비쳐 반투명 위장 무늬로 읽혔다) 대신
      // 밝은 윗면·능선·아래 1px 그늘이 있는 불투명 모래톱을 화면(640×360)마다 예닐곱 개만 둔다. 벽 쪽에 더 많고 가운데 판은 드러난다
      sandShoals(f);
      for (let k = 0; k < count(f, 4); k++) {
        const x = f.rng.int(6, f.W - 7), y = f.rng.int(6, f.H - 7), r = f.kit.acc[f.rng.int(0, 2)];
        if (!inner(f, x, y, 5)) continue;
        if (f.rng.chance(0.5)) { f.color(x, y, r[T.LIGHT]); f.color(x + 1, y, r[T.BASE]); f.color(x, y + 1, r[T.BASE]); f.color(x + 1, y + 1, r[T.SHADE]); f.color(x + 2, y + 1, f.kit.tone[2]); }
        else for (const [i, j] of [[0, -1], [0, 0], [-1, 0], [1, 0], [-1, 1], [1, 1]] as const) f.color(x + i, y + j, j < 1 ? r[T.BASE] : r[T.SHADE]);
      }
    },
  },
  storm: {
    pattern: herring(8, 4), spread: [[0, 6], [1, 2], [-1, 3]], grout: 1, deep: 0, worn: 0.45, pits: 6, cracks: 0.8, stain: 0.6,
    after: (f) => {
      // 젖은 자리: 하늘빛이 비친 얇은 물
      const n = f.noise(26, 63, 3), c = f.kit.tone;
      const wet = mix(c[5], f.kit.acc[1][T.SHADE], 0.25);
      f.each((x, y, i) => { const v = n(x, y); if (v > 0.7 && !f.ext[i]) { f.ext[i] = v > 0.71 ? (f.tone[i] <= 1 ? c[2] : wet) : c[2]; const q = (x + y * 3) % 23; if (v > 0.74 && q < 4 && y % 3 === 0) f.ext[i] = c[7]; } });
      for (let k = 0; k < count(f, 1); k++) { const x = f.rng.int(10, f.W - 12), y = f.rng.int(10, f.H - 12); if (inner(f, x, y, 8)) [[0, 0], [1, 1], [2, 2], [1, 3], [0, 3], [-1, 4], [1, 4], [2, 5], [3, 6]].forEach(([i, j]) => { f.add(x + i, y + j, -2); f.add(x + i + 1, y + j, 1); }); }
      // 번개 상감: 구리 원판과 판을 가로지른 금빛 줄
      place(f, 0.14, 24, (x, y) => boltDisc(f, x, y));
      if (!f.periodic) place(f, 0.14, 40, (x, y, i) => boltStrip(f, x, y, f.rng.int(16, 26), i));
    },
  },
  crypt: {
    pattern: slabs(8, [[3, 2, 4], [2, 2, 3], [4, 2, 3], [2, 3, 2], [3, 5, 1.2], [4, 4, 0.8], [2, 1, 1]]),
    spread: [[0, 6], [1, 2], [-1, 3]], grout: 1, deep: 0, worn: 0.6, pits: 9, cracks: 2, stain: 0.58,
    after: (f) => { eachCell(f, 22, 22, (c, w, h) => {
      if (h < 38) { if (own(f, c) && f.rand(c, 15) < 0.4) boneMosaic(f, c.x0 + 3, c.y0 + 3, w - 7, h - 7, c.h); return; }
      groove(f, c, 3);
      const cx = c.x0 + (w >> 1) - 1, cy = c.y0 + 9;
      const art = ['.xxxxx.', 'xxxxxxx', 'x..x..x', 'x..x..x', 'xxx.xxx', '.xxxxx.', '.x.x.x.'];
      art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === 'x') f.add(cx - 3 + i, cy + j, -2); else f.add(cx - 3 + i, cy + j, 1); }));
      for (let j = cy + 10; j < c.y1 - 6; j += 3) for (let i = -5; i <= 5; i++) if (hash2(i, j, c.h) < 0.75) f.add(cx + i, j, -1);
    });
    // 뼈 모자이크 판: 테두리 돌 안에 뼈 조각을 깔았다
    place(f, 0.14, 30, (x, y, i) => {
      const w = f.periodic ? 31 : 38 + f.rng.int(0, 2) * 7, h = f.periodic ? 23 : 27 + f.rng.int(0, 2) * 4, x0 = x - (w >> 1), y0 = y - (h >> 1), t = f.kit.tone;
      for (let j = -2; j < h + 2; j++) for (let q = -2; q < w + 2; q++) f.color(x0 + q, y0 + j, j === -2 || q === -2 ? t[7] : j === h + 1 || q === w + 1 ? t[1] : j === -1 || q === -1 ? t[5] : t[3]);
      boneMosaic(f, x0, y0, w, h, i);
    });
    },
  },
  rift: {
    pattern: voronoi(17, 1, { taxi: true }), spread: [[0, 5], [1, 3], [-1, 3], [2, 1]], grout: 0, deep: 0, worn: 0.15, hi: 2, pits: 2, stain: 0.6,
    after: (f) => {
      const a = f.kit.acc[0];
      litGrout(f, 0.57, [mix(f.kit.tone[1], a[T.DEEP], 0.7), a[T.DEEP], a[T.SHADE], a[T.BASE], f.kit.acc[1][T.BASE]], 37, 0, 24);
      f.each((x, y, i) => { if (!f.ext[i] && f.tone[i] >= 6 && hash2(x, y, 4) < 0.05) f.tone[i] = 8; });
      place(f, 0.07, 40, (x, y, i) => riftFissure(f, x - (f.periodic ? 16 : 0), y, f.periodic ? 32 : f.rng.int(30, 70), f.periodic ? 0.3 : f.rng.range(0, 6.28), i * 7 + 1));
      // 흑요석 유리 광택: 칸을 비스듬히 지나는 밝은 띠
      f.cells.forEach((c, id) => {
        const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1;
        if (w < 10 || h < 10 || w >= f.W || h >= f.H || !own(f, c) || f.rand(c, 16) > 0.3) return;
        const o = Math.floor(f.rand(c, 17) * (w - 6)) + 2;
        for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) {
          const i = f.at(x, y);
          if (i < 0 || f.ids[i] !== id || f.ext[i] || f.tone[i] <= 2) continue;
          const s = x - c.x0 + (y - c.y0) * 0.5 - o;
          if (s >= 0 && s < 1.5) f.tone[i] = Math.min(8, f.tone[i] + 3); else if (s >= 3 && s < 4) f.tone[i] = Math.min(8, f.tone[i] + 1);
        }
      });
    },
  },
  library: {
    pattern: herring(8, 4), kind: [4, 4], spread: [[0, 5], [1, 3], [-1, 3]], grout: 1, deep: 0, worn: 0.3, stain: 0.62,
    after: (f) => {
      eachCell(f, 5, 5, (c, w, h) => { // 나뭇결
        const along = w > h;
        for (let k = 0; k < 2; k++) {
          const off = 2 + Math.floor(f.rand(c, 20 + k) * 4), s = Math.floor(f.rand(c, 30 + k) * 12), len = 6 + Math.floor(f.rand(c, 40 + k) * 12);
          for (let i = s; i < s + len && i < (along ? w : h) - 3; i++) if (along) f.add(c.x0 + 2 + i, c.y0 + off, -1); else f.add(c.x0 + off, c.y0 + 2 + i, -1);
        }
        if (f.rand(c, 50) < 0.1) { const x = c.x0 + (w >> 1), y = c.y0 + (h >> 1); f.add(x, y, -2); f.add(x + 1, y, -2); f.add(x, y + 1, -1); f.add(x + 1, y - 1, 1); }
      });
      // 바닥에 떨어진 책과 종이
      const covers = [RAMPS.clothRed, RAMPS.clothBlue, RAMPS.clothGreen, RAMPS.leather, RAMPS.clothPurple];
      place(f, 0.4, 16, (x, y, i) => {
        if (!f.periodic && hash2(i, y, 4) < 0.4) { paper(f, x, y, i); if (hash2(i, 2, 4) < 0.5) paper(f, x + 5, y + 3, i + 9); return; }
        floorBook(f, x - 5, y, covers[Math.floor(hash2(i, x, 3) * covers.length)], 12);
        if (hash2(i, 1, 5) < 0.6) floorBook(f, x - 3, y - 5, covers[Math.floor(hash2(i, 7, 3) * covers.length)], 10);
        if (f.periodic) { paper(f, x - 12, y + 6, i); paper(f, x + 7, y - 8, i + 3); }
      });
    },
  },
  astral: {
    pattern: diamonds(32), kind: [4, 3], spread: [[0, 6], [1, 2], [-1, 2]], grout: 1, deep: 0, worn: 0.3, pits: 2, stain: 0.6,
    after: (f) => {
      const g = f.kit.acc[0];
      for (let k = 0; k < count(f, 22); k++) { const x = f.rng.int(4, f.W - 5), y = f.rng.int(4, f.H - 5); if (f.get(x, y) > 1 && inner(f, x, y, 2)) f.color(x, y, f.rng.chance(0.3) ? mix(g[T.BASE], f.kit.tone[5], 0.3) : f.kit.tone[7]); }
      for (let k = 0; k < count(f, 2.4); k++) { const x = f.rng.int(8, f.W - 9), y = f.rng.int(8, f.H - 9); if (!inner(f, x, y, 5)) continue; f.color(x, y, g[T.SHINE]); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { f.color(x + i, y + j, g[T.BASE]); f.color(x + i * 2, y + j * 2, mix(g[T.SHADE], f.kit.tone[4], 0.4)); } }
      place(f, 0.22, 24, (x, y, i) => constellation(f, x, y, i * 17 + 3));
      f.each((x, y, i) => { // 마름모 꼭짓점에 금 장식
        if (f.tone[i] > 1 || f.ext[i]) return;
        const u = (x + y) % 32, v = (((x - y) % 32) + 32) % 32;
        const du = Math.min(u, 31 - u), dv = Math.min(v, 31 - v);
        if (du < 4 && dv < 4) f.ext[i] = du + dv < 3 ? g[T.LIGHT] : g[T.SHADE];
      });
    },
  },
  alchemy: {
    pattern: checks(16), kind: [3, 6], spread: [[0, 6], [-1, 2], [1, 1]], grout: 1, deep: 0, worn: 0.4, pits: 5, cracks: 1.6, stain: 0.6, stainScale: 24,
    after: (f) => {
      eachCell(f, 14, 14, (c) => { if (c.kind === 0 && f.rand(c, 2) < 0.28) for (let k = -3; k <= 3; k++) { const a = 3 - Math.abs(k); f.add(c.x0 + 7 + k, c.y0 + 7 - a, 1); f.add(c.x0 + 7 + k, c.y0 + 7 + a, 1); } });
      // 흘린 시약: 초록·보라·주황 웅덩이와 튄 방울
      place(f, 0.8, 14, (x, y, i) => spill(f, x, y, f.periodic ? 7 : f.rng.range(3.5, 7.5), f.kit.acc[(i + (f.periodic ? 0 : f.rng.int(0, 2))) % 3], i * 11 + 1));
    },
  },
};

/**
 * 수목 유적 이끼: 줄눈을 따라 자란 방석 덩어리(mounds.mossMass). 바닥의 13% 남짓만 덮어 돌길이 주인공이 된다.
 * 방석마다 빛·바탕·그늘 세 단, 아래 1px 짙은 테와 돌 위 그림자, 위 가장자리 2px 잎끝. 덩어리 안에 돌 윤곽은 비치지 않는다.
 * 이끼 위에는 2~3송이 꽃무리, 돌 위에는 조약돌 무리(외톨이 점은 두지 않는다).
 */
function forestMoss(f: Floor): void {
  const t = forestMossTones(f.kit), on = new Uint8Array(f.W * f.H);
  const lobes = groutLobes(f, f.periodic ? 0.1 : 0.12, { grout: 1, r: [3.4, 5.4], len: [6, 18], branches: 1, region: 90, gate: 0.58, salt: 33 });
  const pen = floorPen(f);
  mossMass(lobes, t, f.seed + 7, { put: (x, y, c) => { pen.put(x, y, c); const i = f.at(x, y); if (i >= 0) on[i] = 1; }, under: pen.under }, (x, y) => f.at(x, y), f.W * f.H);
  const M0 = (x: number, y: number): boolean => { const i = f.at(x, y); return i >= 0 && on[i] === 1; };
  const dark = t.dark;
  // 꽃무리: 이끼 안쪽에 2~3송이(십자 꽃잎 + 노란 속)
  const flower = (x: number, y: number, petal: readonly [number, number], heart: number): void => {
    f.color(x, y, heart); f.color(x - 1, y, petal[0]); f.color(x, y - 1, petal[0]); f.color(x + 1, y, petal[1]); f.color(x, y + 1, petal[1]); f.color(x + 1, y + 1, dark);
  };
  for (let k = 0; k < count(f, 7); k++) {
    const x = f.rng.int(6, f.W - 8), y = f.rng.int(6, f.H - 7);
    if (!M0(x - 3, y - 2) || !M0(x + 4, y + 3) || !M0(x, y) || !M0(x - 2, y + 4) || !inner(f, x, y, 6)) continue;
    const white = f.rng.chance(0.55), petal: [number, number] = white ? [M('cream'), M('bone2')] : [M('gold4'), M('gold3')], heart = white ? M('gold3') : M('brown3');
    flower(x, y, petal, heart); flower(x + 3, y + 2, petal, heart);
    if (f.rng.chance(0.6)) flower(x - 2, y + 3, petal, heart);
  }
  // 조약돌 무리: 돌 위에 2~3알. 왼쪽 위 빛, 오른쪽 아래 그늘
  const tn = f.kit.tone;
  for (let k = 0; k < count(f, 6); k++) {
    const x = f.rng.int(5, f.W - 7), y = f.rng.int(5, f.H - 6);
    if (M0(x, y) || M0(x + 3, y + 2) || f.get(x, y) <= 2 || !inner(f, x, y, 5)) continue;
    const peb = (px: number, py: number, big: boolean): void => {
      f.color(px, py, tn[8]); f.color(px + 1, py, tn[6]);
      if (big) { f.color(px, py + 1, tn[6]); f.color(px + 1, py + 1, tn[4]); f.color(px + 2, py + 1, tn[1]); f.color(px, py + 2, tn[1]); f.color(px + 1, py + 2, tn[1]); }
      else { f.color(px, py + 1, tn[1]); f.color(px + 1, py + 1, tn[1]); }
    };
    peb(x, y, true); peb(x + 3, y + 2, false); if (f.rng.chance(0.5)) peb(x - 2, y + 3, false);
  }
}

/** 사막 모래 더미: 1만 픽셀당 0.2개(화면마다 네댓 개). 벽 가까이 더 많이 쌓이고 가운데 문장 둘레와 서로의 곁은 비운다 */
function sandDrifts(f: Floor): void {
  const t = duneTones(f.kit), pen = floorPen(f, (x, y) => tint(f, x, y, f.kit.tone[1], 0.4));
  if (f.periodic) { place(f, 0, 0, (x, y, i) => dune(x, y, 20, 7, i * 11 + 3, t, pen)); return; }
  const want = Math.round((f.W * f.H * 0.17) / 10000), cx = f.W / 2, cy = f.H / 2, put: [number, number][] = [];
  for (let tries = 0; tries < 600 && put.length < want; tries++) {
    const x = f.rng.range(40, f.W - 40), y = f.rng.range(36, f.H - 30), wall = Math.min(x, y, f.W - x, f.H - y);
    if (Math.hypot(x - cx, y - cy) < 112 || f.rng.next() > 0.3 + 0.7 * Math.max(0, 1 - wall / 220) || put.some(([px, py]) => Math.hypot(px - x, (py - y) * 1.4) < 110)) continue;
    put.push([x, y]);
    const rx = f.rng.range(22, 38);
    dune(Math.round(x), Math.round(y), rx, rx * f.rng.range(0.3, 0.4), put.length * 37 + f.seed, t, pen);
  }
}

/** 심해 모래톱: 1만 픽셀당 0.27개(화면마다 예닐곱 개). 사막 모래 더미와 같은 규칙(불투명·분명한 경계·적은 개수), 색은 산호 모래 */
function sandShoals(f: Floor): void {
  const t = coralSandTones(f.kit), pen = floorPen(f, (x, y) => tint(f, x, y, f.kit.tone[0], 0.45));
  if (f.periodic) { place(f, 0, 0, (x, y, i) => dune(x, y, 18, 6.5, i * 13 + 5, t, pen)); return; }
  const want = Math.round((f.W * f.H * 0.27) / 10000), cx = f.W / 2, cy = f.H / 2, put: [number, number][] = [];
  for (let tries = 0; tries < 800 && put.length < want; tries++) {
    const x = f.rng.range(36, f.W - 36), y = f.rng.range(32, f.H - 28), wall = Math.min(x, y, f.W - x, f.H - y);
    if (Math.hypot(x - cx, y - cy) < 104 || f.rng.next() > 0.35 + 0.65 * Math.max(0, 1 - wall / 200) || put.some(([px, py]) => Math.hypot(px - x, (py - y) * 1.4) < 86)) continue;
    put.push([x, y]);
    const rx = f.rng.range(16, 30);
    dune(Math.round(x), Math.round(y), rx, rx * f.rng.range(0.32, 0.42), put.length * 41 + f.seed, t, pen);
  }
}

function ringMark(f: Floor, cx: number, cy: number, r: number): void {
  for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) {
    const x = Math.round(cx + i), y = Math.round(cy + j), d = Math.hypot(x - cx, y - cy);
    if (d <= r && d > r - 1) f.add(x, y, -1); else if (d <= r - 1 && d > r - 2 && x + y < cx + cy) f.add(x, y, 1); else if (d > r && d <= r + 1 && x + y > cx + cy) f.add(x, y, 1);
  }
}
function petals(f: Floor, cx: number, cy: number): void {
  for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) {
    const d = Math.hypot(i + 0.5, j + 0.5), a = Math.atan2(j + 0.5, i + 0.5), p = Math.abs(Math.cos(a * 4));
    if (d < 1.6) f.add(cx + i, cy + j, 2); else if (d < 7.4 && d > 2.4 && p > 0.45 + d * 0.05) f.add(cx + i, cy + j, i + j < 0 ? 1 : -1);
  }
}

/**
 * 뚜렷한 특징 변형: 금 간 판(깊은 금이 사방으로) 또는 들린 판(한쪽이 솟아 왼쪽 위 모서리가 빛나고 오른쪽 아래로 그림자, 부스러기).
 * 바닥 타일에는 구멍을 내지 않는다. 걸을 수 없는 곳은 공허 타일만 맡는다.
 */
function feature(f: Floor, kind: 'crack' | 'lifted'): void {
  const list = f.cells.filter((c) => { const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1; return !c.fixed && c.x0 >= 4 && c.y0 >= 4 && c.x1 < f.W - 6 && c.y1 < f.H - 6 && w >= 10 && h >= 10 && w < 44 && h < 44; });
  if (!list.length) return;
  list.sort((p, q) => (q.x1 - q.x0) * (q.y1 - q.y0) - (p.x1 - p.x0) * (p.y1 - p.y0));
  const c = list[Math.min(list.length - 1, (f.variant ?? 0) % 3)], id = f.cells.indexOf(c), cx = (c.x0 + c.x1) >> 1, cy = (c.y0 + c.y1) >> 1, t = f.kit.tone;
  if (kind === 'crack') {
    // 얕은 금: 판은 내려앉지 않는다. 금은 바닥 명도에서 두 단만 내리고 아래 턱에 빛 한 줄, 가운데 깨진 자리는 작은 조각이 들떠 밝다.
    // 검은 금·검은 그늘은 구멍(걸을 수 없는 곳)처럼 읽히므로 쓰지 않는다
    const walk = (x0: number, y0: number, a0: number, len: number, fork: number): void => {
      let px = x0, py = y0, ang = a0;
      for (let i = 0; i < len; i++) {
        if (i % 4 === 0) ang += f.rng.range(-0.8, 0.8);
        px += Math.cos(ang); py += Math.sin(ang);
        const qx = Math.round(px), qy = Math.round(py), k = f.at(qx, qy);
        if (k < 0 || f.tone[k] <= 1 || f.ext[k]) continue;
        f.tone[k] = Math.max(1, f.tone[k] - 2);
        if (f.get(qx, qy + 1) >= 3) f.add(qx, qy + 1, 1);
        if (fork > 0 && i > 3 && f.rng.chance(0.12)) walk(qx, qy, ang + (f.rng.chance(0.5) ? 0.9 : -0.9), Math.round(len * 0.5), fork - 1);
      }
    };
    for (let i = 0; i < 4; i++) walk(cx, cy, (i / 4) * 6.28 + f.rng.range(-0.4, 0.4), 9 + f.rng.int(0, 8), 1);
    // 깨진 가운데: 들뜬 조각 두셋(위·왼쪽 빛, 아래 그늘 한 단)
    for (let k = 0; k < 3; k++) { const x = cx + f.rng.int(-3, 2), y = cy + f.rng.int(-2, 2); if (f.id(x, y) !== id) continue; f.color(x, y, t[7]); f.color(x + 1, y, t[6]); f.color(x, y + 1, t[3]); f.color(x + 1, y + 1, t[3]); }
    return;
  }
  // 들린 판: 판 전체가 한 단 밝고, 위·왼쪽 테두리 두 줄이 더 밝다. 아래·오른쪽 바깥 두 줄에 그림자가 진다
  const inC = (x: number, y: number): boolean => f.id(x, y) === id;
  for (let y = c.y0 - 1; y <= c.y1 + 3; y++) for (let x = c.x0 - 1; x <= c.x1 + 3; x++) {
    if (inC(x, y)) {
      const edge = !inC(x, y - 1) || !inC(x - 1, y), edge2 = !inC(x, y - 2) || !inC(x - 2, y), low = !inC(x, y + 1) || !inC(x + 1, y);
      f.color(x, y, low ? t[3] : edge ? t[8] : edge2 ? t[7] : t[Math.min(8, f.get(x, y) + 1)]);
    } else if (inC(x - 1, y - 1) || inC(x, y - 1) || inC(x - 1, y) || inC(x - 2, y - 2) || inC(x, y - 2)) f.color(x, y, inC(x - 1, y - 1) || inC(x, y - 1) ? t[0] : t[1]);
  }
  // 들린 틈에서 떨어진 부스러기
  for (let k = 0; k < 3; k++) { const x = c.x1 + 2 + f.rng.int(0, 3), y = f.rng.int(c.y0 + 3, c.y1); if (!inC(x, y)) { f.color(x, y, t[7]); f.color(x + 1, y, t[4]); f.color(x, y + 1, t[1]); f.color(x + 1, y + 1, t[1]); } }
}
/** 변형: 기본 넷(0~3), 전장 고유 자국(4·5), 금 간 판(6), 들린 판(7) */
/** 반복 블록(64×64) 변형 k. 변형마다 칸과 장식이 mod 64로 감겨 혼자 이어진다. */
export const floorBlock = (set: string, k: number): Floor => {
  // 테두리를 변형끼리 나눠, 아무 변형이나 옆에 붙여도 줄눈·무늬·색이 이어진다. 안쪽은 변형마다 크게 다르다.
  const spec: FloorSpec = { ...FLOOR_SPECS[set], edges: 'shared' };
  const f = layFloor(spec, kitOf(set), 64, 64, 1, k);
  if (k >= 6) feature(f, k === 7 ? 'lifted' : 'crack');
  return f;
};
/** 반복 없는 바닥. W,H는 픽셀. */
export const floorSheet = (set: string, W: number, H: number, seed: number): Floor => layFloor(FLOOR_SPECS[set], kitOf(set), W, H, seed, null);
/** 바닥에 얹을 때 쓰는 반투명 그늘색 */
export const floorShade = (set: string, a: number): number => alpha(kitOf(set).tone[0], a);
