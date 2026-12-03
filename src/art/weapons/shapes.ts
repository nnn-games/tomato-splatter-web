// 무기 모양 30종(sword·great·axe·gaxe·mace·maul × a~e)과 방패 5종. 날이 위로 선 한 장이고 손잡이가 기준점이다.
import { form, hash2, noiseTexture, RAMPS, setPx, shade, shape, type Pt, type Shape } from '../core';
import { bar, blade, board, edge, gem, guard, haft, leaf, lum, mass, orb, palOf, pommel, px, ringBand, rivet, spike, vein, wrap, type Board, type Pal } from './kit';

export interface Drawn { c: Board; /** 손잡이(오른손) 모서리 좌표 */ gx: number; gy: number }
type Draw = (p: Pal) => Drawn;

/* ── 공통 손잡이 ── */
const hilt1 = (c: Board, y: number, len = 6): void => { wrap(c, y, y + len, 3); };

/* ───────────────────────── 한손검 17×38 ───────────────────────── */
const SW = 17, SH = 38;
const SWORDS: Draw[] = [
  // a 이랑검: 곧고 단정한 장검, 긴 홈
  (p) => {
    const c = board(SW, SH, p);
    blade(c, [[1, 0.5], [5, 2.5], [26, 2.5]], p.metal, { fuller: [9, 23] });
    guard(c, 26, 11, 3, -1); hilt1(c, 29); pommel(c, 35.2, 2);
    return { c, gx: 8.5, gy: 32 };
  },
  // b 문지기검: 등이 곧고 날 쪽 배가 불룩한 외날 넓은칼(끝이 비스듬히 잘림), 네모난 코등이와 쇠못
  (p) => {
    const c = board(SW, SH, p);
    blade(c, [[1, 0.4], [3, 1.6], [25, 1.6]], p.metal, { cx: 7.5, right: [[1, 0.4], [3, 3], [6, 5.6], [13, 6], [20, 4.6], [25, 3.4]], fuller: [6, 22], fullerRamp: p.accent });
    guard(c, 25, 13, 4); for (const x of [3, 12]) rivet(c, x, 26); gem(c, 8.5, 27, 1.2, p.gem, false);
    hilt1(c, 29); ringBand(c, 35, 5, 2);
    return { c, gx: 8.5, gy: 32 };
  },
  // c 가시날: 휘고 가시 돋친 외날
  (p) => {
    const c = board(SW, SH, p);
    const bend = (y: number): number => Math.round(3.2 * Math.sin(((26 - y) / 26) * 1.5) ** 2 - 0.4);
    blade(c, [[1, 0.5], [6, 1.8], [18, 2.6], [26, 2]], p.metal, { bend, right: [[1, 0.5], [6, 1.6], [26, 1.6]] });
    for (const [y, x] of [[8, 8.2], [14, 6.4], [20, 5.6]]) spike(c, x, y + 1, 215, 4.4, 3.4);
    guard(c, 26, 9, 2, 2); leaf(c, 4, 25, -1); leaf(c, 12, 25, 1); hilt1(c, 28); spike(c, 8.5, 33.5, 90, 4, 4, p.guard);
    return { c, gx: 8.5, gy: 31 };
  },
  // d 원소: 갈라진 날 사이로 결이 빛난다
  (p) => {
    const c = board(SW, SH, p);
    blade(c, [[1, 0.5], [4, 2], [7, 4], [10, 1.9], [13, 4], [16, 1.9], [19, 4], [22, 2.2], [26, 3.2]], p.metal, { flat: true });
    vein(c, [[8, 4], [8, 9], [9, 12], [7, 16], [8, 20], [8, 25]]); vein(c, [[9, 12], [10, 10]]); vein(c, [[7, 16], [6, 14]]);
    guard(c, 26, 11, 2, 3); gem(c, 8.5, 27, 1.5); hilt1(c, 29); spike(c, 8.5, 34.5, 90, 3, 3.4, p.guard);
    return { c, gx: 8.5, gy: 32 };
  },
  // e 과즙검: 잎 모양 날, 왕관 코등이와 큰 보석
  (p) => {
    const c = board(SW, SH, p);
    blade(c, [[0.5, 0.3], [5, 3], [10, 5], [15, 4.4], [20, 2.4], [22, 1.6], [25, 2]], p.metal, { fuller: [9, 21], fullerRamp: p.accent });
    if (p.glow) vein(c, [[8, 13], [8, 22]], p.accent, 3);
    guard(c, 25, 13, 2, 3); for (const x of [2, 14]) { px(c, x, 21, p.guard, 5); }
    gem(c, 8.5, 26, 2); hilt1(c, 29, 5); pommel(c, 35, 2.2, p.guard); px(c, 8, 34, p.gem, 4);
    return { c, gx: 8.5, gy: 31.5 };
  },
];

/* ───────────────────────── 양손검 23×54 ───────────────────────── */
const GW = 23, GH = 54;
const grip2 = (c: Board, y: number, len = 10): void => { wrap(c, y, y + len, 3); };
const GREATS: Draw[] = [
  // a 보릿대: 가늘고 긴 날, 이삭 코등이
  (p) => {
    const c = board(GW, GH, p);
    blade(c, [[1, 0.5], [6, 2.6], [38, 2.8]], p.metal, { fuller: [12, 35] });
    guard(c, 38, 15, 2, 3); for (const [x, y] of [[3, 33], [5, 35], [18, 35], [20, 33]]) { px(c, x, y, p.guard, 5); px(c, x, y + 1, p.guard, 3); }
    grip2(c, 40); pommel(c, 51, 2.2);
    return { c, gx: 11.5, gy: 43 };
  },
  // b 성문 대검: 넓고 곧은 날이 뾰족한 끝으로 모이고, 가운데 홈 옆에 밝은 줄 하나. 날 밑동에 쇠띠와 못
  (p) => {
    const c = board(GW, GH, p);
    blade(c, [[0.5, 0.3], [7, 4.6], [10, 5.5], [36, 5.5], [38, 4.5]], p.metal, { fuller: [9, 33] });
    for (let y = 9; y < 33; y++) px(c, 10, y, p.metal, 5);
    ringBand(c, 31, 11, 3, p.accent === p.metal ? p.guard : p.accent); rivet(c, 8, 32); rivet(c, 14, 32);
    guard(c, 38, 15, 3); grip2(c, 41, 9); ringBand(c, 50, 5, 3);
    return { c, gx: 11.5, gy: 44 };
  },
  // c 가시숲: 양쪽 톱니
  (p) => {
    const c = board(GW, GH, p);
    blade(c, [[1, 0.6], [8, 4.2], [24, 5], [37, 3.4]], p.metal, { teeth: { every: 6, depth: 2.2 } });
    for (let y = 10; y < 36; y++) px(c, 11, y, p.accent, (y % 5 === 0) ? 4 : 2);
    leaf(c, 8, 36, -1); leaf(c, 14, 36, 1);
    spike(c, 8, 39, 200, 7, 4, p.guard); spike(c, 15, 39, -20, 7, 4, p.guard); ringBand(c, 37, 7, 3);
    grip2(c, 40); spike(c, 11.5, 50, 90, 3.4, 4, p.guard);
    return { c, gx: 11.5, gy: 43 };
  },
  // d 원소 대검: 두 갈래로 갈라진 날 사이의 빛기둥
  (p) => {
    const c = board(GW, GH, p);
    blade(c, [[3, 0.6], [8, 2], [34, 2.2]], p.metal, { cx: 8 }); blade(c, [[1, 0.6], [7, 2], [34, 2.2]], p.metal, { cx: 15 });
    for (let y = 9; y < 36; y++) for (const x of [10, 11, 12]) lum(c, x, y, p.accent[x === 11 ? (hash2(x, y >> 1, 3) < 0.7 ? 5 : 4) : hash2(x, y >> 1, 3) < 0.5 ? 3 : 2]);
    mass(c, shape.poly([[4, 33], [19, 33], [17, 38], [6, 38]]), { ramp: p.metal, width: 3 });
    gem(c, 11.5, 36, 1.8); guard(c, 38, 17, 2, 4); grip2(c, 40); pommel(c, 51, 2);
    return { c, gx: 11.5, gy: 43 };
  },
  // e 왕관가름: 어깨 넓은 날 밑동에 양옆으로 뻗은 받이 뿔(패링 훅), 왕관 코등이
  (p) => {
    const c = board(GW, GH, p);
    blade(c, [[1, 0.5], [7, 3], [24, 3.6], [32, 5.4], [36, 4]], p.metal, { fuller: [10, 33], fullerRamp: p.accent });
    spike(c, 7.5, 29, 200, 6, 2.6); spike(c, 15.5, 29, -20, 6, 2.6);
    if (p.glow) vein(c, [[11, 12], [11, 30]], p.accent, 3);
    guard(c, 37, 17, 3, 2); for (const x of [3, 7, 15, 19]) { px(c, x, 34 + (x === 7 || x === 15 ? 1 : 0), p.guard, 5); px(c, x, 35 + (x === 7 || x === 15 ? 1 : 0), p.guard, 4); }
    gem(c, 11.5, 38, 2.2); grip2(c, 41, 9); pommel(c, 51.2, 2.4); px(c, 11, 50, p.gem, 4);
    return { c, gx: 11.5, gy: 44 };
  },
];

/* ───────────────────────── 한손도끼 23×36 ───────────────────────── */
const AW = 23, AH = 36;
const axeHaft = (c: Board, top: number, cx = 9.5): void => { haft(c, top, 31, 3, c.p.haft, cx); wrap(c, 23, 30, 3, c.p.grip, cx); ringBand(c, 31, 5, 2, c.p.guard, cx); };
const AXES: Draw[] = [
  // a 가지치기: 수염 달린 작은 도끼
  (p) => {
    const c = board(AW, AH, p); axeHaft(c, 2);
    const s = shape.poly([[7, 4], [12, 3], [17, 2], [20, 6], [20, 13], [17, 17], [15, 13], [11, 11], [7, 11]]);
    mass(c, s); edge(c, s, 1, 0, 2); ringBand(c, 11, 5, 2, p.guard, 9.5);
    return { c, gx: 9.5, gy: 27 };
  },
  // b 쐐기: 두꺼운 장작 도끼, 등이 망치
  (p) => {
    const c = board(AW, AH, p); axeHaft(c, 2);
    const s = shape.poly([[3, 4], [13, 3], [20, 1], [21, 8], [20, 15], [13, 12], [3, 11]]);
    mass(c, s, { width: 4 }); edge(c, s, 1, 0, 2);
    for (let y = 4; y < 11; y++) px(c, 4, y, p.metal, y < 6 ? 5 : 4);
    ringBand(c, 2, 5, 2, p.guard, 9.5); ringBand(c, 12, 5, 2, p.guard, 9.5); rivet(c, 9, 7);
    return { c, gx: 9.5, gy: 27 };
  },
  // c 낫도끼: 위는 곧고 아래로 길게 처진 수염날, 등에 뒤로 굽은 갈고리 가시
  (p) => {
    const c = board(AW, AH, p); axeHaft(c, 2);
    const s = shape.sub(crescent(11, 18.5, 6.5, 2.5, 3.5, 11, 2.6, 2), shape.ellipse(11.5, 18.5, 3.4, 3.6));
    bit(c, s, [11, 3, 20.5, 17.5]);
    spike(c, 8, 6, 165, 5, 3.4); ringBand(c, 3, 5, 2, p.guard, 9.5); ringBand(c, 10, 5, 2, p.guard, 9.5); leaf(c, 7, 13, -1);
    return { c, gx: 9.5, gy: 27 };
  },
  // d 원소 도끼: 금 간 머리에서 빛이 샌다
  (p) => {
    const c = board(AW, AH, p); axeHaft(c, 3);
    const s = shape.poly([[7, 5], [12, 4], [15, 1], [21, 4], [19, 9], [22, 13], [17, 17], [13, 12], [7, 12]]);
    mass(c, s); edge(c, s, 1, 0, 1);
    vein(c, [[10, 8], [13, 7], [15, 9], [18, 7], [19, 5]]); vein(c, [[15, 9], [16, 12], [18, 14]]); vein(c, [[13, 7], [14, 4]]);
    gem(c, 9.5, 8.5, 1.6); spike(c, 7, 8.5, 180, 4.5, 4); spike(c, 9.5, 4, -90, 3.4, 3);
    return { c, gx: 9.5, gy: 27 };
  },
  // e 단물 도끼: 부채꼴 날과 작은 뒷날, 보석
  (p) => {
    const c = board(AW, AH, p); axeHaft(c, 2);
    const s = shape.and(shape.ellipse(10, 9, 11, 9), shape.poly([[8, 7], [16, 0], [23, 0], [23, 18], [16, 18], [8, 11]]));
    mass(c, s); edge(c, s, 1, 0, 2);
    const back = shape.poly([[9, 7], [4, 4], [2, 9], [4, 14], [9, 11]]);
    mass(c, back, { width: 2 });
    gem(c, 9.5, 9, 2); ringBand(c, 2, 5, 3, p.guard, 9.5); ringBand(c, 13, 5, 2, p.guard, 9.5);
    if (p.glow) vein(c, [[14, 9], [18, 9]], p.accent, 3);
    return { c, gx: 9.5, gy: 27 };
  },
];

/* ───────────────────────── 양손도끼 35×54 ───────────────────────── */
// 긴 자루 위에 비대칭 반달날 하나(오른쪽)와 작은 뒷가시(왼쪽). 날머리는 주인공 머리의 0.7배 안팎(폭 11~13, 높이 13~16).
const XW = 35, XH = 54;
const bigHaft = (c: Board, top: number): void => { haft(c, top, 45, 3); wrap(c, 30, 42, 3); ringBand(c, 28, 5, 2); ringBand(c, 42, 5, 2); pommel(c, 46, 2.2); };
/**
 * 도끼날 칠하기: 날 쪽(dirX) 가장자리 1px은 밝은 날선(SHINE), 그 안은 왼쪽 위에서 오른쪽 아래로 LIGHT·BASE·SHADE 세 단.
 * 자루 쪽 목은 한 칸 어둡게 눌러 날과 자루가 나뉘게 한다.
 */
function bit(c: Board, s: Shape, box: readonly [number, number, number, number], ramp = c.p.metal, dirX = 1): void {
  const [x0, y0, x1, y1] = box;
  for (let y = Math.floor(y0); y <= y1; y++)
    for (let x = Math.floor(x0); x <= x1; x++) {
      if (!s(x + 0.5, y + 0.5)) continue;
      const out = (dx: number, dy: number): boolean => !s(x + 0.5 + dx, y + 0.5 + dy);
      let k: number;
      if (out(dirX, 0) || (out(dirX, -1) && out(0, -1)) || (out(dirX, 1) && out(0, 1))) k = 5;
      else {
        const t = ((x - x0) / Math.max(1, x1 - x0)) * 0.35 + ((y - y0) / Math.max(1, y1 - y0)) * 0.65;
        k = t < 0.36 ? 4 : t < 0.68 ? 3 : 2;
        if (out(0, -1) && k < 4) k += 1;
        if (out(0, 1) || out(-dirX, 0)) k = Math.max(1, k - 1);
        // 날선 바로 안쪽의 숫돌 자국: 한 단 어두운 줄이 밝은 날선을 띄운다
        else if (out(dirX * 2, 0) || out(dirX * 2, -1) || out(dirX * 2, 1)) k = y < y0 + (y1 - y0) * 0.3 ? 3 : 2;
      }
      px(c, x, y, ramp, k);
    }
  // 왼쪽 위 면의 작은 반짝임(2px)
  const gx = Math.round(x0 + (x1 - x0) * 0.45), gy = Math.round(y0 + (y1 - y0) * 0.3);
  if (s(gx + 0.5, gy + 0.5) && s(gx + 1.5, gy + 0.5)) { px(c, gx, gy, ramp, 5); px(c, gx + 1, gy, ramp, 4); }
}
/** 날 자리 공통: 자루 위 쇠고리 두 개와 못 */
const socket = (c: Board, y0: number, y1: number): void => { ringBand(c, y0, 5, 2); ringBand(c, y1, 5, 2); rivet(c, 17, Math.round((y0 + y1) / 2)); };
/**
 * 반달날 하나: 자루(x0)에서 날끝(xE)으로 갈수록 위아래로 벌어진다(p가 클수록 목이 가늘고 뿔이 길다).
 * up·down은 날끝에서 위·아래 반높이(다르면 수염날), bulge는 날선이 바깥으로 부푼 정도.
 */
function crescent(x0: number, xE: number, yc: number, neck: number, up: number, down: number, p: number, bulge: number): Shape {
  return (x, y) => {
    if (x < x0) return false;
    const t = Math.min(1, (x - x0) / (xE - x0)), f = t ** p;
    const top = yc - neck - (up - neck) * f, bot = yc + neck + (down - neck) * f;
    if (y < top || y > bot) return false;
    const v = (y - yc) / (y < yc ? up : down);
    return x <= xE + bulge * Math.max(0, 1 - v * v);
  };
}
const GAXES: Draw[] = [
  // a 벌목: 가는 목에서 위아래 뿔이 활짝 벌어지는 전투 반달날
  (p) => {
    const c = board(XW, XH, p); bigHaft(c, 3);
    const s = crescent(19, 29.5, 12.5, 2.6, 10, 10, 3.2, 3.4);
    bit(c, s, [19, 2.5, 32.9, 22.5]);
    spike(c, 15.5, 12.5, 180, 4, 3.4, p.guard); socket(c, 7, 17);
    return { c, gx: 17.5, gy: 39 };
  },
  // b 쟁기: 위는 짧고 아래로 길게 처진 수염날, 끝이 자루 쪽으로 갈고리처럼 감긴다
  (p) => {
    const c = board(XW, XH, p); bigHaft(c, 3);
    const s = shape.sub(crescent(19, 30, 9.5, 3, 5, 15, 2.8, 2.2), shape.ellipse(19.5, 25.5, 5.2, 4.6));
    bit(c, s, [19, 4.5, 32.2, 24.5]);
    spike(c, 15.5, 9.5, 190, 3.6, 3, p.guard); socket(c, 6, 13);
    return { c, gx: 17.5, gy: 39 };
  },
  // c 고목의 턱: 네모난 도살날에 이빨 세 개, 등은 뭉툭한 망치
  (p) => {
    const c = board(XW, XH, p); bigHaft(c, 3);
    const teeth = [7, 12.5, 18].map((y) => shape.poly([[32.6, y - 2.2], [29.6, y], [32.6, y + 2.2]]));
    const s = shape.sub(shape.poly([[19, 6], [24, 4.5], [31.5, 2.5], [32.5, 4], [32.5, 21], [31.5, 22.5], [24, 20.5], [19, 19]]), ...teeth);
    bit(c, s, [19, 2.5, 32.5, 22.5]);
    mass(c, shape.round(11.5, 8.5, 5, 8, 1), { ramp: p.guard, width: 2 });
    for (const y of [9, 15]) px(c, 12, y, p.guard, 5);
    socket(c, 6, 19); leaf(c, 20, 21, 1);
    return { c, gx: 17.5, gy: 39 };
  },
  // d 폭풍날개: 위 뿔이 뒤로 젖혀 올라간 날개꼴, 날선에 깃 홈 두 개, 긴 뒷가시
  (p) => {
    const c = board(XW, XH, p); bigHaft(c, 5);
    const wing = shape.poly([[19, 8], [22, 5], [25, 2], [27.5, 0.5], [29, 1.5], [31.5, 5], [33, 10], [32.6, 15], [31, 19.5], [28, 22], [25, 20], [22, 17.5], [19, 15.5]]);
    const s = shape.sub(wing, shape.ellipse(33.4, 8.6, 1.8, 1.1), shape.ellipse(33, 14.6, 1.8, 1.1));
    bit(c, s, [19, 0.5, 33, 22]);
    if (p.glow) vein(c, [[22, 9], [26, 6], [28, 3]], p.accent, 3); else for (const [x, y] of [[23, 9], [25, 7]]) px(c, x, y, p.metal, 1);
    spike(c, 15.5, 11, 195, 7, 3.4, p.guard); socket(c, 7, 16); gem(c, 17.5, 11.5, 1.2);
    return { c, gx: 17.5, gy: 39 };
  },
  // e 풍년: 통통한 보름달 날에 금테, 등에 작은 뿔
  (p) => {
    const c = board(XW, XH, p); bigHaft(c, 3);
    const all = crescent(19, 28, 12.5, 5, 9, 9, 1.2, 4);
    bit(c, all, [19, 3.5, 32, 21.5]);
    // 금테: 날선 바로 안쪽 반원
    for (let y = 4; y <= 21; y++) for (let x = 21; x <= 32; x++) if (all(x + 0.5, y + 0.5) && !all(x + 2.5, y + 0.5) && all(x + 1.5, y + 0.5)) px(c, x, y, p.guard, y < 12 ? 4 : 3);
    spike(c, 15.5, 12.5, 180, 3, 3, p.guard); socket(c, 7, 18); gem(c, 24, 12.5, 1.6);
    return { c, gx: 17.5, gy: 39 };
  },
];

/* ───────────────────────── 한손둔기 21×36 ───────────────────────── */
const MW = 21, MH = 36;
const maceHaft = (c: Board, top: number): void => { haft(c, top, 30, 3); wrap(c, 23, 30, 3); ringBand(c, 30, 5, 3); };
const MACES: Draw[] = [
  // a 절굿공이: 나무 공이에 쇠테
  (p) => {
    const c = board(MW, MH, p); maceHaft(c, 10);
    const s = shape.union(shape.ellipse(10.5, 5.5, 5, 4.5), shape.poly([[5.5, 5], [15.5, 5], [13.5, 14], [12, 19], [9, 19], [7.5, 14]]));
    shade(c.b, s, p.haft, form.column(5.5, 10), { gloss: 0, texture: (x, y) => (hash2(x, y >> 2, 5) - 0.5) * 0.22 });
    ringBand(c, 4, 11, 2, p.metal); ringBand(c, 12, 8, 2, p.metal);
    return { c, gx: 10.5, gy: 27 };
  },
  // b 돌망치: 네모 망치 머리, 쇠띠 매듭
  (p) => {
    const c = board(MW, MH, p); maceHaft(c, 3);
    const s = shape.poly([[2, 4], [5, 2], [16, 2], [19, 4], [19, 11], [16, 13], [5, 13], [2, 11]]);
    mass(c, s, { width: 2.6, texture: noiseTexture(5, 3, 0.12) });
    for (const x of [8, 12]) for (let y = 2; y < 13; y++) px(c, x, y, p.grip, y < 4 ? 4 : y > 10 ? 1 : 3);
    ringBand(c, 13, 5, 2); rivet(c, 4, 5); rivet(c, 16, 9);
    return { c, gx: 10.5, gy: 27 };
  },
  // c 밤송이: 사방으로 가시 돋은 공
  (p) => {
    const c = board(MW, MH, p); maceHaft(c, 10);
    for (const d of [-90, -135, -45, 180, 0, 135, 45]) spike(c, 10.5 + Math.cos((d * Math.PI) / 180) * 4, 8 + Math.sin((d * Math.PI) / 180) * 4, d, 5, 4);
    orb(c, 10.5, 8, 5.4, 5.4);
    for (const [x, y] of [[8, 6], [12, 6], [10, 9], [13, 10], [7, 10]]) { px(c, x, y, p.metal, 5); px(c, x + 1, y + 1, p.metal, 1); }
    ringBand(c, 14, 5, 2);
    return { c, gx: 10.5, gy: 27 };
  },
  // d 원소추: 날개판 사이에 빛나는 심
  (p) => {
    const c = board(MW, MH, p); maceHaft(c, 12);
    for (let y = 2; y < 14; y++) for (let x = 8; x < 13; x++) lum(c, x, y, p.accent[x === 10 ? 5 : x === 8 || x === 12 ? 2 : 4]);
    for (const m of [-1, 1]) { const s = shape.poly([[10.5 + m * 1, 1], [10.5 + m * 5, 2], [10.5 + m * 8, 7], [10.5 + m * 5, 13], [10.5 + m * 2, 14], [10.5 + m * 3.4, 8]]); mass(c, s, { width: 2, bias: m > 0 ? -0.1 : 0.05 }); }
    ringBand(c, 1, 5, 2); ringBand(c, 13, 7, 2); spike(c, 10.5, 2, -90, 2.2, 3); ringBand(c, 18, 5, 1, p.accent);
    return { c, gx: 10.5, gy: 27 };
  },
  // e 왕홀: 왕관을 쓴 보석
  (p) => {
    const c = board(MW, MH, p); maceHaft(c, 12);
    orb(c, 10.5, 7, 4.6, 4.6, p.gem, 1);
    if (p.glow) for (const [x, y] of [[8, 5], [9, 5], [8, 6], [11, 9], [12, 8]]) lum(c, x, y, p.gem[4]);
    for (const x of [5, 10, 15]) { spike(c, x + 0.5, 9, x === 10 ? -90 : x < 10 ? -100 : -80, x === 10 ? 3 : 8, 3.4, p.guard); }
    const s = shape.poly([[4, 8], [7, 10.5], [10.5, 9], [14, 10.5], [17, 8], [15, 14], [6, 14]]);
    mass(c, s, { ramp: p.guard, width: 2, sharp: false });
    ringBand(c, 14, 7, 2, p.metal); px(c, 10, 12, p.gem, 4); ringBand(c, 20, 5, 1, p.metal);
    return { c, gx: 10.5, gy: 27 };
  },
];

/* ───────────────────────── 양손둔기 33×54 ───────────────────────── */
const UW = 33, UH = 54;
/**
 * 긴 자루: 머리 밑에서 손잡이(gy=42)까지 30px 안팎이 비어 보여 '긴 자루 끝의 작은 쇳덩이'로 읽힌다.
 * 감개 34~45, 쇠고리 32·45, 끝 고리 48~51.
 */
const maulHaft = (c: Board, top: number): void => { haft(c, top, 48, 3); wrap(c, 34, 45, 3); ringBand(c, 32, 5, 2); ringBand(c, 45, 5, 2); ringBand(c, 48, 5, 3); };
/** 손잡이(오른손) 자리. 자루가 길어진 만큼 머리에서 멀다 */
const MAUL_GRIP = 42;
/** 바위메의 돌 램프(팔레트와 상관없이 돌로 읽혀야 한다) */
const ROCK = RAMPS.stone;
/**
 * 머리는 영웅 몸통 폭(10~12px)의 80% 안팎(가로 9.5~11px, 세로 7~8.5px)이다. 1배 화면에서 영웅보다 무기 머리가 먼저 읽히지 않게
 * 머리는 작고 단단하게, 자루는 길게 보인다. 원래 30px 머리의 구도를 줄여 그린다: 가로 0.38배, 세로 0.4배(가운데 x=16.5, 위 y=3.5).
 */
const MS = (x: number, y: number): Pt => [16.5 + (x - 16.5) * 0.38, 3.5 + y * 0.4];
const msPoly = (pts: readonly Pt[]): Shape => shape.poly(pts.map(([x, y]) => MS(x, y)));
const MAULS: Draw[] = [
  // a 떡메: 나무 통머리, 양 끝에 쇠테
  (p) => {
    const c = board(UW, UH, p); maulHaft(c, 2);
    const s = shape.round(11, 4.5, 11, 7, 1.5);
    shade(c.b, s, p.haft, form.barrel(4.5, 7), { gloss: 0, texture: (x, y) => (hash2(x >> 2, y, 7) - 0.5) * 0.2 });
    for (const x of [12, 20]) for (let y = 4; y < 12; y++) px(c, x, y, p.metal, y < 5 ? 5 : y > 10 ? 1 : y > 9 ? 2 : x === 12 ? 4 : 3);
    for (let y = 6; y < 10; y++) px(c, 21, y, p.haft, y < 7 ? 5 : 4);
    ringBand(c, 2, 5, 2); ringBand(c, 12, 5, 2);
    return { c, gx: 16.5, gy: MAUL_GRIP };
  },
  // b 바위메: 모난 바윗덩이 하나를 쇠띠 한 줄로 비스듬히 묶음(좌우 대칭이 아니다)
  (p) => {
    const c = board(UW, UH, p); maulHaft(c, 5);
    const s = msPoly([[2, 12], [5, 4], [13, 0.5], [21, 1.5], [29, 5], [31, 12], [27, 19], [18, 21.5], [8, 20], [3, 17]]);
    // 깎인 면 네 개: 윗면이 가장 밝고 오른쪽 아래 면이 가장 어둡다(빛은 왼쪽 위)
    const tex = noiseTexture(11, 4, 0.1);
    for (const [pts, v] of [
      [[[2, 12], [5, 4], [10, 7.5], [13, 14], [8, 20], [3, 17]], 0.6], [[[29, 5], [31, 12], [27, 19], [18, 21.5], [13, 14], [22, 8]], 0.3],
      [[[5, 4], [13, 0.5], [21, 1.5], [29, 5], [22, 8], [10, 7.5]], 0.88], [[[10, 7.5], [22, 8], [13, 14]], 0.7], [[[13, 14], [18.5, 22], [7.5, 20.5]], 0.45],
    ] as const) shade(c.b, shape.and(s, msPoly(pts)), ROCK, form.flat(v), { gloss: 0, texture: tex });
    // 비스듬한 쇠띠: 바위는 늘 회색 돌이고(갈색 금속 램프면 감자처럼 읽힌다) 팔레트 색은 띠가 맡는다
    for (let y = 4; y < 13; y++) for (let k = 0; k < 2; k++) { const x = Math.round(MS(10 + ((y - 3.5) / 0.4) * 0.45, 0)[0]) + k; if (s(x + 0.5, y + 0.5)) px(c, x, y, p.metal, k === 0 ? 4 : 2); }
    rivet(c, 14, 6);
    ringBand(c, 12, 5, 2);
    return { c, gx: 16.5, gy: MAUL_GRIP };
  },
  // c 가시통나무: 뿌리와 가시가 돋은 통나무
  (p) => {
    const c = board(UW, UH, p); maulHaft(c, 9);
    for (const [x, y, d] of [[6, 5, -120], [16.5, 3, -90], [27, 5, -60], [5, 15, 140], [16.5, 18, 90], [28, 15, 40]] as const) { const [X, Y] = MS(x, y); spike(c, X, Y, d, 2, 2.4); }
    const [ex, ey] = MS(16.5, 10.5), s = shape.union(shape.ellipse(ex, ey, 4.6, 3), shape.ellipse(MS(6, 0)[0], ey, 1.7, 2.3), shape.ellipse(MS(27, 0)[0], ey, 1.7, 2.3));
    shade(c.b, s, p.haft, form.barrel(4, 6), { gloss: 0, texture: (x, y) => (hash2(x >> 3, y, 9) - 0.5) * 0.28 });
    { const x = 15, y = 8; px(c, x, y, p.haft, 1); px(c, x - 1, y, p.haft, 4); }
    px(c, 18, 7, p.metal, 5); px(c, 19, 8, p.metal, 1);
    leaf(c, 14, 5, -1, p.accent); leaf(c, 19, 5, 1, p.accent); ringBand(c, 11, 5, 2);
    return { c, gx: 16.5, gy: MAUL_GRIP };
  },
  // d 천둥북: 양쪽 얼굴이 빛나는 북 망치
  (p) => {
    const c = board(UW, UH, p); maulHaft(c, 5);
    const s = msPoly([[4, 3], [10, 1], [23, 1], [29, 3], [29, 17], [23, 19], [10, 19], [4, 17]]);
    mass(c, s, { width: 2 });
    for (const x of [12, 13, 20, 21]) for (let y = 5; y < 11; y++) if (!((x === 12 || x === 21) && (y < 6 || y > 9))) lum(c, x, y, p.accent[x === 13 || x === 20 ? 4 : 3]);
    vein(c, [[14, 8], [15, 6], [16, 8], [17, 6], [18, 8]]); vein(c, [[16, 8], [16, 10]]);
    ringBand(c, 11, 6, 2); spike(c, 16.5, 4, -90, 2, 3, p.guard);
    return { c, gx: 16.5, gy: MAUL_GRIP };
  },
  // e 수확왕의 메: 금테 두른 압착 망치, 왕관과 보석
  (p) => {
    const c = board(UW, UH, p); maulHaft(c, 7);
    const s = shape.poly(([[2, 6], [8, 6], [10, 8], [23, 8], [25, 6], [31, 6], [31, 20], [25, 20], [23, 18], [10, 18], [8, 20], [2, 20]] as const).map(([x, y]): Pt => [16.5 + (x - 16.5) * 0.38, 2.6 + y * 0.45]));
    mass(c, s, { width: 2 });
    for (const x of [13.5, 19.5]) { px(c, x, 6, p.guard, 4); px(c, x, 10, p.guard, 2); }
    for (const [x, h] of [[15, 1.5], [16.5, 2.5], [18, 1.5]] as const) spike(c, x, 6.4, -90, h, 2, p.guard);
    gem(c, 16.5, 8.6, 1.2);
    if (p.glow) { vein(c, [[12, 7], [12, 10]], p.accent, 3); vein(c, [[21, 7], [21, 10]], p.accent, 3); }
    ringBand(c, 12, 5, 2);
    return { c, gx: 16.5, gy: MAUL_GRIP };
  },
];

/* ───────────────────────── 방패 25×29 ───────────────────────── */
const DW = 25, DH = 29;
const mirrorPoly = (pts: readonly Pt[]): ReturnType<typeof shape.poly> => shape.poly([...pts, ...[...pts].reverse().map(([x, y]): Pt => [DW - x, y])]);
const SHIELDS: Draw[] = [
  // a 기사 원방패: 푸른 바탕, 금테, 토마토 십자 문장(십자 띠 가운데 토마토). 재질은 테의 못과 꼭지에 남는다
  (p) => {
    const c = board(DW, DH, p), s = shape.ellipse(12.5, 14, 11, 11), field = shape.ellipse(12.5, 14, 8.8, 8.8);
    mass(c, s, { ramp: RAMPS.gold, width: 2.4, sharp: false });
    shade(c.b, field, RAMPS.clothBlue, form.sphere(10.5, 11.5, 12, 12), { gloss: 0.3 });
    // 십자 띠(2px, 들면 1px로 준다)
    for (let y = 5; y <= 23; y++) for (let x = 3; x <= 22; x++) {
      if (!field(x + 0.5, y + 0.5)) continue;
      const v = x === 12 || x === 13, h = y === 13 || y === 14;
      if (v || h) px(c, x, y, RAMPS.gold, (v && x === 12) || (h && y === 13) ? 4 : 2);
    }
    for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4 + Math.PI / 8; rivet(c, 12 + Math.cos(a) * 9.8, 13.5 + Math.sin(a) * 9.8, p.metal); }
    // 가운데 토마토: 붉은 구슬과 초록 꼭지
    orb(c, 12.5, 14.4, 3.2, 3, RAMPS.tomato, 1);
    for (const [x, y, k] of [[12, 11, 4], [13, 11, 3], [11, 12, 3], [14, 12, 2], [12, 10, 5]] as const) px(c, x, y, RAMPS.leaf, k);
    return { c, gx: 12.5, gy: 14 };
  },
  // b 널문: 위가 둥글고 아래가 뾰족한 연꼴 나무 방패. 세로 널판 결과 쇠테, 가운데 쇠 돌기
  (p) => {
    const c = board(DW, DH, p), s = shape.union(shape.ellipse(12.5, 9.5, 10.5, 8.5), mirrorPoly([[12.5, 9], [2, 9], [3, 15], [7, 22], [12.5, 28]]));
    shade(c.b, s, p.haft, form.gradient(2, 2, 22, 28, 0.85, 0.35), { gloss: 0, texture: (x, y) => (x % 5 === 2 ? -0.32 : (hash2(x, y >> 2, 3) - 0.5) * 0.14) });
    mass(c, shape.sub(s, shape.move(shape.union(shape.ellipse(12.5, 9.5, 8.5, 6.5), mirrorPoly([[12.5, 9], [4, 9], [5, 15], [8.5, 21], [12.5, 25.5]])), 0, 0)), { ramp: p.metal, width: 2 });
    for (const [x, y] of [[5, 6], [20, 6], [4, 13], [21, 13], [8, 21], [17, 21]]) rivet(c, x, y, p.metal);
    orb(c, 12.5, 12, 2.6, 2.6, p.metal, 1);
    return { c, gx: 12.5, gy: 14 };
  },
  // c 껍질: 둥근 버클러. 짐승 가죽 바탕에 가죽끈 두 줄이 엇갈리고, 쇠테와 가운데 돌기
  (p) => {
    const c = board(DW, DH, p), s = shape.ellipse(12.5, 14, 11, 11), field = shape.ellipse(12.5, 14, 9, 9);
    mass(c, s, { ramp: p.metal, width: 2.2, sharp: false });
    shade(c.b, field, p.haft, form.sphere(10, 11, 12, 12), { gloss: 0.2, texture: (x, y) => (hash2(x >> 1, y >> 1, 9) - 0.5) * 0.18 });
    for (let t = -8; t <= 8; t += 0.5) for (const [dx, dy] of [[1, 1], [1, -1]]) for (const w of [0, 1]) {
      const x = Math.floor(12.5 + t * dx * 0.7 + w), y = Math.floor(14 + t * dy * 0.7);
      if (field(x + 0.5, y + 0.5)) px(c, x, y, p.grip, w === 0 ? 4 : 2);
    }
    orb(c, 12.5, 14, 3.2, 3.2, p.metal, 1); leaf(c, 6, 21, -1, p.accent);
    return { c, gx: 12.5, gy: 14 };
  },
  // d 원소: 깨진 거울 판에서 빛이 샌다
  (p) => {
    const c = board(DW, DH, p), s = mirrorPoly([[12.5, 1], [9, 4], [3, 5], [5, 13], [3, 18], [9, 22], [12.5, 28]]);
    mass(c, s, { width: 3 });
    vein(c, [[12, 5], [11, 10], [13, 14], [11, 19], [12, 24]]); vein(c, [[11, 10], [7, 8]]); vein(c, [[13, 14], [18, 12], [19, 9]]); vein(c, [[11, 19], [8, 17]]);
    gem(c, 12.5, 14, 2.4);
    return { c, gx: 12.5, gy: 14 };
  },
  // e 문장: 금테 연 모양 방패와 토마토 문장
  (p) => {
    const c = board(DW, DH, p), s = mirrorPoly([[12.5, 2], [3, 3], [2, 12], [5, 20], [12.5, 28]]), inner = mirrorPoly([[12.5, 5], [5, 6], [5, 12], [7, 18], [12.5, 24]]);
    mass(c, s, { ramp: p.guard, width: 2.4, sharp: false });
    shade(c.b, inner, p.metal, form.gradient(5, 5, 20, 24, 0.95, 0.3), { gloss: 0.3 });
    shade(c.b, shape.and(inner, shape.rect(12.5, 0, 13, 29)), p.metal, form.gradient(12, 5, 20, 24, 0.6, 0.2), { gloss: 0 });
    orb(c, 12.5, 14, 4, 3.6, p.gem, 0.8);
    for (const [x, y] of [[12, 9], [10, 10], [11, 10], [12, 10], [13, 10], [14, 10], [9, 11], [12, 11], [15, 11]]) px(c, x, y, RAMPS.leaf, y < 10 ? 5 : x > 12 ? 2 : 4);
    for (const x of [11, 14]) setPx(c.b, x, 14, p.gem[0]);
    for (const x of [10, 11, 12, 13, 14]) setPx(c.b, x, 16 - (x === 10 || x === 14 ? 1 : 0), p.gem[0]);
    return { c, gx: 12.5, gy: 14 };
  },
];

const LETTERS = 'abcde';
const FAMILIES: Readonly<Record<string, readonly Draw[]>> = { sword: SWORDS, great: GREATS, axe: AXES, gaxe: GAXES, mace: MACES, maul: MAULS, shield: SHIELDS };
/** 무기 모양 30종 */
export const WEAPON_SHAPES: readonly string[] = ['sword', 'great', 'axe', 'gaxe', 'mace', 'maul'].flatMap((f) => [...LETTERS].map((l) => `${f}_${l}`));
export const SHIELD_SHAPES: readonly string[] = [...LETTERS].map((l) => `shield_${l}`);
/** 모르는 모양·재질은 같은 계통의 a, iron으로 그린다. */
export function drawShape(id: string, palette: string): Drawn {
  const [fam, letter] = id.split('_'), list = FAMILIES[fam] ?? SWORDS;
  return (list[LETTERS.indexOf(letter)] ?? list[0])(palOf(palette));
}
export const hasShape = (id: string): boolean => WEAPON_SHAPES.includes(id) || SHIELD_SHAPES.includes(id);
export { bar };
