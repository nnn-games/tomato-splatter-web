// 전장 고유 무기 30종의 전용 그림. 이름과 사연(src/data/uniques)을 모양으로 옮긴다. 새 고유 무기는 UNIQUE_ART에 한 줄 더하면 된다.
import { form, hash2, line, M, noiseTexture, rampFrom, RAMPS, setPx, shade, shape, tubeCurve, type Pt, type Ramp } from '../core';
import { bar, blade, board, edge, gem, guard, haft, leaf, lum, mass, orb, palOf, pommel, px, ringBand, rivet, spike, vein, wrap, type Board, type Pal } from './kit';
import type { Drawn } from './shapes';

export interface UniqueArt { /** 후광 색 */ aura: number; draw: () => Drawn }
const R = RAMPS;
const pal = (id: string, o: Partial<Pal> = {}): Pal => ({ ...palOf(id), ...o });
const at = (c: Board, gx: number, gy: number): Drawn => ({ c, gx, gy });

const b1 = (p: Pal): Board => board(19, 40, p);
const hilt = (c: Board, y: number, len = 5): void => wrap(c, y, y + len, 3);
const haft1 = (c: Board, top: number, cx = c.cx): void => { haft(c, top, 32, 3, c.p.haft, cx); wrap(c, 24, 31, 3, c.p.grip, cx); ringBand(c, 31, 5, 3, c.p.guard, cx); };
const haft2 = (c: Board, top: number, cx = c.cx): void => { haft(c, top, 46, 3, c.p.haft, cx); wrap(c, 31, 43, 3, c.p.grip, cx); ringBand(c, 29, 5, 2, c.p.guard, cx); ringBand(c, 43, 5, 2, c.p.guard, cx); ringBand(c, 46, 5, 3, c.p.guard, cx); };
/** 방울져 흐르는 액체 */
const drip = (c: Board, x: number, y: number, len: number, r: Ramp): void => { for (let i = 0; i < len; i++) lum(c, x, y + i, r[i === 0 ? 3 : i === len - 1 ? 5 : 4]); };

export const UNIQUE_ART: Readonly<Record<string, UniqueArt>> = {
  /* T01 불갈퀴: 달궈진 세 갈래 갈퀴 도끼 */
  U_T01_1: { aura: M('ember2'), draw: () => {
    const p = pal('ember', { guard: R.copper }), c = board(25, 38, p); haft1(c, 4, 9.5);
    mass(c, shape.poly([[5, 4], [14, 3], [15, 12], [5, 12]]), { width: 2 });
    for (const [y0, y1, x1] of [[4, 2, 21], [8, 8, 22], [12, 15, 20]] as const) { tubeCurve(c.b, [[13, y0], [19, (y0 + y1) / 2 - 1], [x1, y1 + 4]], 4, 1.6, p.metal, { gloss: 0.8, tidy: false }); vein(c, [[17, Math.round((y0 + y1) / 2)], [x1 - 1, y1 + 2], [x1, y1 + 3]], R.fire, 4); }
    gem(c, 9.5, 8, 2, R.fire); vein(c, [[12, 8], [15, 8]], R.fire, 5);
    return at(c, 9.5, 28);
  } },
  /* 붉은 모루: 모루를 통째로 매단 메 */
  U_T01_2: { aura: M('red4'), draw: () => {
    const p = pal('ember', { metal: rampFrom('#6a3038', 6, { contrast: 1.15 }), guard: R.darkIron }), c = board(37, 56, p); haft2(c, 4);
    const s = shape.poly([[1, 5], [9, 3], [34, 3], [34, 9], [26, 11], [25, 14], [30, 17], [30, 21], [7, 21], [7, 17], [12, 14], [11, 11], [4, 9]]);
    mass(c, s, { width: 3 }); for (let x = 9; x < 34; x++) px(c, x, 3, p.metal, 5);
    vein(c, [[10, 6], [15, 8], [20, 6], [24, 9], [29, 6]], R.fire, 4); vein(c, [[18, 7], [18, 13], [16, 18]], R.fire, 4); vein(c, [[20, 13], [23, 18]], R.fire, 3);
    for (let x = 8; x < 30; x += 3) lum(c, x, 20, R.fire[3 + (x % 2)]);
    drip(c, 12, 22, 3, R.fire); drip(c, 26, 22, 2, R.fire);
    return at(c, 18.5, 40);
  } },
  /* T02 서리송곳: 바느질 바늘 같은 고드름, 실 구멍과 이름표 */
  U_T02_1: { aura: M('teal4'), draw: () => {
    const p = pal('frost', { guard: R.iron }), c = b1(p);
    blade(c, [[1, 0.5], [12, 1.5], [24, 2.5], [28, 2]], R.ice);
    setPx(c.b, 9, 24, 0); setPx(c.b, 9, 25, 0); setPx(c.b, 9, 23, 0);
    for (const [x, y] of [[9, 6], [9, 12], [9, 17]]) lum(c, x, y, M('frost'));
    line(c.b, 10, 24, 14, 27, M('bone3')); line(c.b, 14, 27, 15, 31, M('bone3'));
    for (const [x, y] of [[14, 31], [15, 31], [16, 31], [14, 32], [15, 32], [16, 32], [14, 33], [15, 33], [16, 33]]) setPx(c.b, x, y, M(x === 16 ? 'bone2' : 'bone3')); setPx(c.b, 15, 32, M('blue2'));
    guard(c, 28, 9, 2, -2); spike(c, 5.5, 29, 160, 4, 3, R.ice); spike(c, 13.5, 29, 20, 4, 3, R.ice); hilt(c, 30); gem(c, 9.5, 36.5, 1.6, R.ice);
    return at(c, 9.5, 33);
  } },
  /* 동토의 종추: 얼어붙은 종의 혀 */
  U_T02_2: { aura: M('teal4'), draw: () => {
    const p = pal('frost', { metal: R.bronze }), c = board(33, 56, p); haft2(c, 2);
    orb(c, 16.5, 13, 10, 9.4, R.bronze); ringBand(c, 3, 9, 3, R.gold); ringBand(c, 11, 21, 2, R.gold);
    const ice = shape.union(shape.poly([[6, 14], [27, 14], [25, 20], [22, 18], [20, 25], [17, 20], [14, 26], [11, 19], [8, 21]]), shape.poly([[5, 8], [10, 5], [9, 14], [6, 15]]));
    mass(c, ice, { ramp: R.ice, width: 2 });
    for (const [x, y] of [[8, 9], [14, 17], [19, 19], [14, 24], [20, 23], [24, 16]]) lum(c, x, y, M('frost'));
    return at(c, 16.5, 40);
  } },
  /* T03 한낮: 해시계 바늘과 햇살 코등이 */
  U_T03_1: { aura: M('gold4'), draw: () => {
    const p = pal('gold', { grip: R.clothTeal, guard: R.gold }), c = b1(p);
    blade(c, [[1, 0.5], [9, 2.2], [26, 1.6]], R.gold, { right: [[1, 0.5], [14, 4.4], [26, 2]] });
    for (let k = 0; k < 8; k++) { const a = k * 45 - 90; if (k !== 0) spike(c, 9.5 + Math.cos((a * Math.PI) / 180) * 4, 28 + Math.sin((a * Math.PI) / 180) * 4, a, 4, 3.4, R.gold); }
    orb(c, 9.5, 28, 4.6, 4.6, rampFrom('#fbe08a')); for (const [x, y] of [[9, 25], [9, 26], [9, 27], [9, 28], [10, 28], [11, 28]]) px(c, x, y, R.bronze, 1);
    for (const y of [6, 11, 16, 21]) lum(c, 9, y, M('cream'));
    hilt(c, 32, 5); ringBand(c, 37, 5, 2);
    return at(c, 9.5, 34);
  } },
  /* 사구가르개: 소용돌이 모래 물결 날 */
  U_T03_2: { aura: M('gold3'), draw: () => {
    const p = pal('gold', { metal: R.sand, guard: R.gold, haft: R.leather }), c = board(37, 56, p); haft2(c, 2);
    for (const m of [-1, 1]) {
      const s = shape.and(shape.ellipse(18.5 + m * 3, 12, 14, 11), shape.poly([[18.5, 8], [18.5 + m * 10, -2], [18.5 + m * 19, -2], [18.5 + m * 19, 24], [18.5 + m * 14, 20], [18.5 + m * 8, 17], [18.5, 16]]));
      mass(c, s, { width: 4 }); edge(c, s, m, 0, 1);
      for (let k = 0; k < 3; k++) vein(c, [[Math.round(18.5 + m * (4 + k)), 9 + k * 3], [Math.round(18.5 + m * (9 + k)), 7 + k * 3], [Math.round(18.5 + m * 14), 8 + k * 3 - 1]], R.gold, 4);
    }
    gem(c, 18.5, 12, 3, R.lightning, true); spike(c, 18.5, 7, -90, 6, 5, R.gold); ringBand(c, 18, 5, 3);
    return at(c, 18.5, 40);
  } },
  /* T04 공명추: 소리굽쇠 사이의 수정 */
  U_T04_1: { aura: M('rose4'), draw: () => {
    const p = pal('crystal', { guard: R.iron, haft: R.iron }), c = board(23, 38, p); haft1(c, 16);
    for (const m of [-1, 1]) { bar(c, 11.5 + m * 7, 2, 11.5 + m * 7, 11, 2, 2.2, R.iron); tubeCurve(c.b, [[11.5 + m * 7, 11], [11.5 + m * 6.5, 17], [11.5, 17]], 4.2, 4.2, R.iron, { gloss: 0.8, tidy: false }); }
    const s = shape.poly([[11.5, 2], [15, 7], [13.5, 14], [9.5, 14], [8, 7]]); mass(c, s, { ramp: R.crystal, width: 4 });
    for (const [x, y] of [[10, 6], [10, 7], [11, 4], [12, 10], [11, 12]]) lum(c, x, y, M('lilac'));
    for (const [x, y] of [[4, 5], [18, 5], [4, 8], [18, 8]]) lum(c, x, y, M('rose4'));
    return at(c, 11.5, 28);
  } },
  /* 보랏빛 단층: 어긋나게 갈라진 수정 대검 */
  U_T04_2: { aura: M('plum4'), draw: () => {
    const p = pal('crystal', { metal: rampFrom('#8a5fd0', 6, { contrast: 1.2 }), guard: R.iron }), c = board(27, 58, p);
    blade(c, [[14, 5], [40, 5.4], [41, 5]], p.metal, { cx: 13 }); blade(c, [[1, 0.5], [8, 4], [22, 5.4]], p.metal, { cx: 15.5 });
    for (let y = 14; y < 24; y++) for (let x = 6; x < 23; x++) if (Math.abs((x - 14) * 0.6 + (y - 19)) < 1.2) setPx(c.b, x, y, 0);
    for (let x = 8; x < 21; x++) { const y = Math.round(19 - (x - 14) * 0.6); lum(c, x, y, x % 3 ? M('rose4') : M('lilac')); }
    vein(c, [[13, 25], [11, 30], [14, 34], [12, 39]], R.crystal, 4);
    spike(c, 7, 38, 215, 6, 5, R.crystal); spike(c, 19, 37, -40, 8, 5, R.crystal); spike(c, 5, 41, 180, 4, 4, R.crystal);
    guard(c, 41, 19, 3, 1); gem(c, 13.5, 42, 2, R.crystal); wrap(c, 44, 54, 3); pommel(c, 55, 2.2);
    return at(c, 13.5, 47);
  } },
  /* T05 나이테: 나무 단면 날 */
  U_T05_1: { aura: M('leaf4'), draw: () => {
    const p = pal('verdant', { haft: rampFrom('#5c4632') }), c = board(37, 56, p); haft2(c, 1);
    const s = shape.sub(shape.ellipse(22, 12, 12.5, 11.4), shape.rect(0, 0, 13, 30)); mass(c, s, { ramp: rampFrom('#c99a5e'), width: 2, sharp: false });
    for (let y = 0; y < 26; y++) for (let x = 13; x < 36; x++) { const d = Math.hypot((x + 0.5 - 20) / 1.05, y + 0.5 - 12); if (s(x + 0.5, y + 0.5) && d < 12.6) { const k = Math.floor(d) % 3; if (k === 0 && d < 10) px(c, x, y, rampFrom('#c99a5e'), 2); if (d < 1.4) px(c, x, y, rampFrom('#c99a5e'), 1); } }
    edge(c, s, 1, 0, 2, R.iron);
    mass(c, shape.poly([[14, 8], [8, 4], [6, 12], [8, 20], [14, 16]]), { ramp: R.earth, width: 2 });
    for (const r of [4, 7]) for (let a = -1.2; a < 1.3; a += 0.24) lum(c, 20 + Math.cos(a) * r, 11.5 + Math.sin(a) * r, M(r === 4 ? 'sprout' : 'leaf4'));
    ringBand(c, 2, 5, 3, R.moss); ringBand(c, 19, 5, 3, R.moss); leaf(c, 16, 24, -1); leaf(c, 20, 26, 1);
    return at(c, 18.5, 40);
  } },
  /* 옹이 주먹: 쥔 나무 주먹 */
  U_T05_2: { aura: M('leaf4'), draw: () => {
    const wood = rampFrom('#8a6238'), p = pal('verdant', { haft: wood }), c = board(23, 38, p); haft1(c, 12);
    mass(c, shape.round(4, 5, 15, 12, 4), { ramp: wood, width: 4, sharp: false, texture: noiseTexture(3, 3, 0.12) });
    for (let k = 0; k < 4; k++) orb(c, 6.2 + k * 3.6, 5, 2.3, 3.2, wood, 0.2);
    orb(c, 5, 11, 3, 3.6, wood, 0.2); orb(c, 8, 13.4, 3.4, 2.2, wood, 0.2);
    for (const [x, y] of [[13, 10], [14, 10], [13, 12], [15, 11]]) px(c, x, y, wood, 1); lum(c, 14, 11, M('leaf4'));
    for (let k = 0; k < 3; k++) lum(c, 8 + k * 4, 8, M('leaf4'));
    leaf(c, 5, 18, -1); leaf(c, 16, 19, 1); tubeCurve(c.b, [[12, 17], [16, 20], [9, 23], [13, 26]], 1.8, 1.4, R.leaf, { gloss: 0, tidy: false });
    return at(c, 11.5, 28);
  } },
  /* T06 세 번째 바늘: 시계 초침 검 */
  U_T06_1: { aura: M('gold3'), draw: () => {
    const p = pal('bronze', { guard: R.gold, grip: R.darkLeather }), c = b1(p);
    blade(c, [[1, 0.5], [16, 1.6], [26, 2]], R.gold);
    const s = shape.ring(9.5, 14, 2.4, 4.6); mass(c, s, { ramp: R.gold, width: 2, sharp: false }); for (const [x, y] of [[9, 13], [9, 14]]) setPx(c.b, x, y, 0);
    mass(c, shape.star(9.5, 28.5, 5.6, 4.2, 8), { ramp: R.bronze, width: 2 }); orb(c, 9.5, 28.5, 2.6, 2.6, R.gold);
    for (const a of [0, 1, 2]) lum(c, 9.5 + Math.cos(a * 2.1 - 1.6) * 3.4, 28 + Math.sin(a * 2.1 - 1.6) * 3.4, M('lemon'));
    lum(c, 9, 4, M('lemon')); lum(c, 9, 8, M('lemon')); lum(c, 9, 22, M('lemon'));
    hilt(c, 33, 4); ringBand(c, 37, 3, 2);
    return at(c, 9.5, 35);
  } },
  /* 황동 공이: 피스톤과 압력계 */
  U_T06_2: { aura: M('gold4'), draw: () => {
    const p = pal('bronze', { haft: R.iron, guard: R.copper }), c = board(33, 56, p); haft2(c, 16);
    const s = shape.round(4, 8, 25, 13, 2); shade(c.b, s, R.bronze, form.barrel(8, 13), { metal: true });
    for (const x of [4, 14, 26]) for (let y = 8; y < 21; y++) for (let k = 0; k < 3; k++) px(c, x + k, y, R.copper, y < 10 ? 5 : y > 18 ? 1 : 4 - k);
    bar(c, 16.5, 2, 16.5, 8, 3, 3, R.iron); ringBand(c, 1, 11, 3, R.copper);
    orb(c, 10.5, 14.5, 3.6, 3.6, R.bone, 0.4); line(c.b, 10, 14, 12, 12, M('red3')); px(c, 10, 14, R.darkIron, 1);
    for (const [x, y] of [[21, 5], [22, 4], [23, 6], [24, 3], [23, 2]]) lum(c, x, y, M('cream')); bar(c, 21, 8, 21, 6, 1.2, 1.2, R.copper);
    for (const y of [11, 14, 17]) lum(c, 21, y, M('lemon')); for (const x of [8, 20]) rivet(c, x, 9, R.gold);
    return at(c, 16.5, 40);
  } },
  /* T07 그믐니: 이빨 박힌 그믐달 */
  U_T07_1: { aura: M('plum4'), draw: () => {
    const p = pal('bone', { haft: rampFrom('#3a3052'), guard: R.iron, grip: R.clothPurple }), c = board(25, 38, p); haft1(c, 4, 8.5);
    const s = shape.sub(shape.ellipse(12, 10, 11, 10), shape.ellipse(7.5, 10.5, 8.4, 7.6), shape.rect(0, 0, 8, 38)); mass(c, s, { ramp: rampFrom('#d9d3ee'), width: 2.6, sharp: false });
    for (const [x, y, d] of [[17, 4, 190], [19, 8, 180], [19, 12, 175], [17, 16, 165]]) spike(c, x, y, d, 4.4, 3, R.bone);
    for (const [x, y] of [[21, 6], [22, 10], [21, 14], [15, 1]]) lum(c, x, y, M('lilac'));
    ringBand(c, 4, 7, 4, R.iron, 8.5); ringBand(c, 12, 7, 4, R.iron, 8.5); lum(c, 8, 9, M('plum4'));
    return at(c, 8.5, 28);
  } },
  /* 말없는 고해: 스테인드글라스 창이 난 성당 대검과 묵주 */
  U_T07_2: { aura: M('plum3'), draw: () => {
    const p = pal('steel', { grip: R.clothPurple, guard: R.darkIron, metal: rampFrom('#5c5878', 6, { contrast: 1.2 }) }), c = board(25, 58, p);
    blade(c, [[1, 0.6], [7, 4.6], [38, 4.6], [40, 4]], p.metal, { flat: true });
    const glass = [R.tomato, R.lightning, R.gold, R.leaf, R.dark];
    const win = shape.union(shape.ellipse(12.5, 12, 2.4, 4), shape.rect(10.1, 12, 4.8, 22));
    for (let y = 8; y < 34; y++) for (let x = 9; x < 16; x++) if (win(x + 0.5, y + 0.5)) { const g = glass[Math.floor(hash2(x >> 1, y >> 2, 6) * 5)]; if (y % 4 === 0 || x === 12) px(c, x, y, p.metal, 0); else lum(c, x, y, g[x < 12 ? 4 : 3]); }
    guard(c, 40, 17, 3, -2); spike(c, 4, 41, 200, 4, 4, p.guard); spike(c, 21, 41, -20, 4, 4, p.guard); gem(c, 12.5, 41, 1.8, R.tomato, true);
    wrap(c, 43, 53, 3); pommel(c, 54.5, 2.2);
    for (const [x, y] of [[16, 44], [18, 46], [19, 49], [18, 52]]) px(c, x, y, R.bone, 4); px(c, 18, 54, R.gold, 4); px(c, 18, 55, R.gold, 3); px(c, 17, 54, R.gold, 3); px(c, 19, 54, R.gold, 2);
    return at(c, 12.5, 46);
  } },
  /* T08 높새: 깃대 대검과 나부끼는 깃발 */
  U_T08_1: { aura: M('teal4'), draw: () => {
    const p = pal('steel', { grip: R.clothTeal, guard: R.gold }), c = board(31, 58, p);
    blade(c, [[1, 0.5], [8, 3.4], [28, 2.4], [40, 2.4]], R.iron, { cx: 12.5, fuller: [12, 38] });
    tubeCurve(c.b, [[14, 34], [20, 30], [22, 37], [28, 32]], 5, 1.6, R.clothTeal, { gloss: 0, tidy: false }); tubeCurve(c.b, [[14, 37], [19, 37], [22, 42], [27, 39]], 4, 1.4, R.clothTeal, { gloss: 0, tidy: false, bias: -0.15 });
    for (const [x, y] of [[8, 14], [7, 18], [17, 9], [18, 13], [17, 20]]) { lum(c, x, y, M('teal4')); lum(c, x + 1, y - 1, M('frost')); }
    guard(c, 40, 15, 2, 4, R.gold, 12.5); gem(c, 12.5, 41, 1.8, R.ice, true); wrap(c, 42, 53, 3, p.grip, 12.5); spike(c, 12.5, 53, 90, 3.6, 4, R.gold);
    return at(c, 12.5, 45);
  } },
  /* 구름베기: 구름 덩이를 쪼개는 도끼 */
  U_T08_2: { aura: M('frost'), draw: () => {
    const cloud = rampFrom('#cfdcf2', 6, { contrast: 1.1 }), p = pal('storm', { metal: R.iron, haft: rampFrom('#7a8bb0') }), c = board(37, 56, p); haft2(c, 2);
    const s = shape.poly([[15, 6], [22, 4], [30, 0], [35, 8], [34, 18], [28, 25], [22, 16], [15, 15]]); mass(c, s, { width: 4 }); edge(c, s, 1, 0, 2);
    for (const [x, y, r] of [[13, 8, 4.4], [8, 11, 4.6], [13, 14, 4], [4.6, 13, 3], [9, 15, 3.4]]) orb(c, x, y, r, r * 0.9, cloud, 0.6);
    vein(c, [[20, 8], [23, 10], [21, 12], [26, 14], [28, 19]], R.lightning, 4); lum(c, 6, 10, M('cream')); lum(c, 11, 6, M('cream'));
    ringBand(c, 3, 5, 3); ringBand(c, 17, 5, 3);
    return at(c, 18.5, 40);
  } },
  /* T09 물때추: 눈금 새긴 납추 */
  U_T09_1: { aura: M('teal3'), draw: () => {
    const p = pal('bone', { metal: R.water, haft: R.wood, guard: R.copper }), c = board(21, 38, p); haft1(c, 16);
    const s = shape.poly([[8, 2], [13, 2], [16, 13], [15, 17], [6, 17], [5, 13]]); mass(c, s, { ramp: R.water, width: 4, sharp: false });
    for (let y = 4; y < 16; y += 2) { px(c, 10, y, R.water, 5); if (y % 4 === 0) { px(c, 11, y, R.water, 5); px(c, 12, y, R.water, 5); } }
    ringBand(c, 0, 5, 2, R.copper); ringBand(c, 12, 13, 1, R.moss); for (const [x, y] of [[6, 15], [14, 14], [12, 16], [8, 13]]) px(c, x, y, R.leaf, 3);
    tubeCurve(c.b, [[8, 18], [14, 20], [8, 23]], 1.6, 1.6, R.sand, { gloss: 0, tidy: false });
    for (const [x, y] of [[4, 8], [17, 10], [16, 5]]) lum(c, x, y, M('teal4'));
    return at(c, 10.5, 28);
  } },
  /* 주저앉은 닻: 녹슨 닻 */
  U_T09_2: { aura: M('teal3'), draw: () => {
    const p = pal('iron', { metal: rampFrom('#5a6f80', 6, { contrast: 1.1 }), haft: R.darkIron, guard: R.copper, grip: R.sand }), c = board(39, 56, p); haft2(c, 4);
    tubeCurve(c.b, [[5, 8], [9, 23], [30, 23], [34, 8]], 4.4, 4.4, p.metal, { gloss: 0.8, tidy: false }, 24); bar(c, 19.5, 3, 19.5, 20, 2.4, 2.8, p.metal);
    for (const m of [-1, 1]) { const s = shape.poly([[19.5 + m * 14, 2], [19.5 + m * 18.4, 11], [19.5 + m * 11, 10]]); mass(c, s, { width: 2 }); }
    bar(c, 12, 7, 27, 7, 1.8, 1.8, p.metal); mass(c, shape.ring(19.5, 3.4, 1.4, 3.4), { width: 1.6, sharp: false });
    for (const [x, y] of [[9, 14], [14, 19], [28, 18], [31, 13], [20, 12], [18, 16]]) { px(c, x, y, R.copper, 3); px(c, x + 1, y, R.copper, 2); }
    for (let k = 0; k < 4; k++) { px(c, 23 + k, 22 + k * 2, R.iron, 4); px(c, 24 + k, 23 + k * 2, R.iron, 2); }
    for (const [x, y] of [[6, 5], [33, 5], [12, 21], [26, 21]]) lum(c, x, y, M('teal4'));
    return at(c, 19.5, 40);
  } },
  /* T10 벼락마중: 번개 꼴 검 */
  U_T10_1: { aura: M('lemon'), draw: () => {
    const p = pal('storm', { guard: R.gold }), c = board(21, 40, p);
    const zig: Pt[] = [[13, 1], [6, 13], [10, 13], [6, 20], [10, 20], [7, 27], [13, 27], [13.5, 18], [10.5, 18], [14.5, 11], [11, 11], [15, 1]];
    mass(c, shape.poly(zig), { ramp: R.seed, width: 2 }); vein(c, [[13, 3], [10, 10], [11, 14], [9, 18], [11, 22], [10, 26]], R.lightning, 5);
    spike(c, 8, 8, 200, 4, 2, R.seed); spike(c, 14, 16, -20, 4, 2, R.seed);
    guard(c, 27, 13, 2, 3); gem(c, 10.5, 28, 1.8, R.lightning); hilt(c, 30, 6); pommel(c, 37, 2);
    return at(c, 10.5, 33);
  } },
  /* 구름북채: 북채 메 */
  U_T10_2: { aura: M('blue4'), draw: () => {
    const p = pal('storm', { haft: R.clothRed, guard: R.gold }), c = board(33, 56, p); haft2(c, 8);
    for (let y = 20; y < 30; y++) if (y % 4 < 2) for (let x = 15; x < 18; x++) px(c, x, y, R.gold, x === 15 ? 5 : 3);
    orb(c, 16.5, 11, 11, 9, rampFrom('#e9d9c0', 6)); ringBand(c, 18, 9, 3, R.gold);
    for (const [x, y, r] of [[7, 13, 4], [26, 13, 4], [10, 17, 3.4], [23, 17, 3.4], [16.5, 18, 3.6]]) orb(c, x, y, r, r * 0.85, rampFrom('#a9b8dc'), 0.5);
    for (const [cx, cy] of [[16, 9]]) { for (let a = 0; a < 5.4; a += 0.3) lum(c, cx + Math.cos(a) * (1 + a * 0.7), cy + Math.sin(a) * (1 + a * 0.55), R.lightning[a > 3 ? 3 : 4]); }
    vein(c, [[7, 14], [9, 16], [8, 18]], R.lightning, 5); vein(c, [[26, 13], [24, 15], [25, 18]], R.lightning, 5);
    return at(c, 16.5, 40);
  } },
  /* T11 이름깎이: 묘비 정 도끼 */
  U_T11_1: { aura: M('acid2'), draw: () => {
    const p = pal('iron', { haft: rampFrom('#4b5348'), guard: R.darkIron, grip: R.moss }), c = board(25, 38, p); haft1(c, 3, 10.5);
    const s = shape.union(shape.ellipse(16, 8, 6, 6.4), shape.rect(10, 8, 12, 9)); mass(c, s, { ramp: R.stone, width: 2.4, texture: noiseTexture(8, 3, 0.1) }); edge(c, s, 1, 0, 1, R.stone);
    for (const [y, a, z] of [[7, 14, 19], [10, 13, 20], [13, 14, 18]]) for (let x = a; x < z; x++) if ((x * 7 + y) % 5 !== 0) lum(c, x, y, M('acid2'));
    spike(c, 9, 6, 180, 6, 4, R.darkIron); spike(c, 9, 11, 180, 5, 4, R.darkIron); ringBand(c, 4, 5, 3, R.darkIron, 10.5); ringBand(c, 14, 5, 3, R.darkIron, 10.5);
    for (const [x, y] of [[20, 16], [12, 16], [21, 4]]) px(c, x, y, R.moss, 4);
    return at(c, 10.5, 28);
  } },
  /* 왕의 빗장뼈: 뼈 대검 */
  U_T11_2: { aura: M('bone3'), draw: () => {
    const p = pal('bone', { guard: R.gold, grip: R.clothPurple }), c = board(29, 58, p);
    blade(c, [[2, 1], [5, 3], [12, 2.6], [30, 3], [37, 4], [40, 3]], R.bone, { bend: (y) => Math.sin(y / 9) * 1.2, flat: true });
    for (const [x, y, r] of [[12, 3.4, 3], [17, 4.4, 3]]) orb(c, x, y, r, r, R.bone, 0.4);
    for (const m of [-1, 1]) { tubeCurve(c.b, [[14.5, 40], [14.5 + m * 6, 42], [14.5 + m * 9, 37], [14.5 + m * 12, 38]], 4, 2.6, R.bone, { gloss: 0.4, tidy: false }); orb(c, 14.5 + m * 12, 37, 2, 2, R.bone, 0.4); }
    ringBand(c, 39, 9, 3, R.gold); for (const x of [11, 14, 17]) px(c, x, 38, R.gold, 5); gem(c, 14.5, 41, 1.6, R.poison, true);
    for (const [x, y] of [[14, 12], [15, 18], [13, 24], [14, 30]]) { px(c, x, y, R.bone, 1); px(c, x, y + 1, R.bone, 2); }
    lum(c, 14, 15, M('sprout')); lum(c, 14, 27, M('sprout'));
    wrap(c, 43, 53, 3); orb(c, 13, 54.4, 2, 2, R.bone, 0.4); orb(c, 16, 54.4, 2, 2, R.bone, 0.4);
    return at(c, 14.5, 46);
  } },
  /* T12 벌어진 밤: 쪼개진 별하늘 도끼 */
  U_T12_1: { aura: M('plum3'), draw: () => {
    const night = rampFrom('#2c2350', 6, { contrast: 1.2 }), p = pal('obsidian', { metal: night, haft: R.darkIron, guard: R.obsidian }), c = board(37, 56, p); haft2(c, 2);
    for (const m of [-1, 1]) { const s = shape.poly([[18.5 + m * 2, 5], [18.5 + m * 8, 1], [18.5 + m * 16, 0], [18.5 + m * 17, 12], [18.5 + m * 15, 23], [18.5 + m * 8, 18], [18.5 + m * 2, 17], [18.5 + m * 4, 11]]); mass(c, s, { width: 3 }); edge(c, s, m, 0, 2, R.obsidian); }
    for (let y = 4; y < 18; y++) { const w = 1 + Math.round(1.6 * Math.sin(((y - 4) / 14) * Math.PI)); for (let x = -w; x <= w; x++) lum(c, 18 + x, y, Math.abs(x) === w ? M('plum3') : y % 5 === 0 && x === 0 ? M('cream') : M('ink')); }
    for (const [x, y] of [[7, 6], [10, 13], [28, 8], [31, 15], [25, 14], [12, 5], [5, 15], [30, 4]]) lum(c, x, y, M(x % 2 ? 'lilac' : 'plum4'));
    ringBand(c, 19, 7, 3, R.obsidian); ringBand(c, 1, 7, 3, R.obsidian);
    return at(c, 18.5, 40);
  } },
  /* 얼굴 먹은 거울: 표정이 갇힌 손거울 */
  U_T12_2: { aura: M('rose3'), draw: () => {
    const p = pal('royal', { haft: R.gold, grip: R.clothPink }), c = board(23, 38, p); haft1(c, 16);
    mass(c, shape.ellipse(11.5, 9, 9, 8.4), { ramp: R.gold, width: 2, sharp: false }); for (const [x, y, d] of [[3, 5, 200], [20, 5, -20], [11.5, 1.6, -90], [4, 14, 150], [19, 14, 30]]) spike(c, x, y, d, 3, 3.4, R.gold);
    const glass = rampFrom('#8ec6dd', 6, { contrast: 1.2 }); shade(c.b, shape.ellipse(11.5, 9, 6.6, 6.2), glass, form.gradient(5, 3, 18, 15, 0.98, 0.2), { gloss: 1 });
    for (const [x, y] of [[8, 7], [9, 8], [14, 8], [15, 7], [8, 8], [15, 8]]) lum(c, x, y, M('wine')); for (const [x, y] of [[8, 11], [9, 12], [10, 11], [11, 12], [12, 11], [13, 12], [14, 11]]) lum(c, x, y, M('red2')); for (const x of [9, 11, 13]) px(c, x, 11, R.bone, 5);
    lum(c, 7, 4, M('cream')); lum(c, 8, 4, M('cream')); lum(c, 6, 5, M('cream'));
    ringBand(c, 16, 9, 3, R.gold); gem(c, 11.5, 19.5, 1.2, R.crystal, false);
    return at(c, 11.5, 28);
  } },
  /* T13 읽던 자리: 책갈피 검 */
  U_T13_1: { aura: M('peach'), draw: () => {
    const paper = R.bone, p = pal('royal', { guard: R.leather, grip: R.darkLeather }), c = board(23, 40, p);
    blade(c, [[1, 0.6], [4, 2.6], [26, 3]], R.iron, { flat: true, cx: 11.5 });
    for (let y = 7; y < 24; y += 2) for (let x = 10; x < 13; x++) if ((x * 5 + y * 3) % 7 > 1) px(c, x, y, R.iron, 1);
    tubeCurve(c.b, [[14, 6], [18, 10], [15, 15], [19, 21]], 3, 1.6, R.tomato, { gloss: 0, tidy: false });
    const book = shape.poly([[2, 25], [10, 26], [11.5, 28], [13, 26], [21, 25], [21, 31], [12.5, 32], [10.5, 32], [2, 31]]); mass(c, book, { ramp: R.leather, width: 2 });
    for (let x = 4; x < 20; x++) if (x < 10 || x > 12) { px(c, x, 27, paper, 5); px(c, x, 28, paper, (x % 3) ? 4 : 2); px(c, x, 29, paper, 3); }
    for (const [x, y] of [[6, 28], [8, 28], [15, 28], [17, 28]]) lum(c, x, y, M('gold3'));
    hilt(c, 32, 5); pommel(c, 38, 1.8, R.gold);
    return at(c, 11.5, 34);
  } },
  /* 연체 독촉: 도장 도끼와 붙은 독촉장 */
  U_T13_2: { aura: M('red3'), draw: () => {
    const p = pal('royal', { haft: R.darkLeather, guard: R.gold }), c = board(25, 38, p); haft1(c, 2, 9.5);
    const s = shape.poly([[7, 4], [13, 3], [20, 1], [22, 8], [20, 15], [13, 12], [7, 12]]); mass(c, s); edge(c, s, 1, 0, 2);
    mass(c, shape.round(1, 4, 6, 8, 1), { ramp: R.tomato, width: 2, sharp: false }); for (const y of [6, 9]) lum(c, 2, y, M('peach'));
    for (const [x0, y0, n] of [[12, 13, 1], [14, 19, 2]] as const) { for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) px(c, x0 + x, y0 + y, R.bone, y === 0 ? 5 : x === 5 || y === 7 ? 2 : 4); for (let k = 0; k < 2; k++) for (let x = 1; x < 5 - k; x++) px(c, x0 + x, y0 + 2 + k * 2, R.darkIron, 2); lum(c, x0 + 3 + (n % 2), y0 + 5, M('red3')); lum(c, x0 + 2 + (n % 2), y0 + 6, M('red3')); lum(c, x0 + 3 + (n % 2), y0 + 6, M('red2')); }
    ringBand(c, 2, 5, 2, R.gold, 9.5); ringBand(c, 12, 5, 2, R.gold, 9.5); gem(c, 9.5, 8, 1.6, R.gold, false);
    return at(c, 9.5, 28);
  } },
  /* T14 살별꼬리: 혜성 대검 */
  U_T14_1: { aura: M('blue4'), draw: () => {
    const p = pal('storm', { guard: R.iron, metal: rampFrom('#3f5fc0', 6, { contrast: 1.25 }) }), c = board(29, 58, p);
    blade(c, [[4, 0.5], [10, 3.2], [26, 4.2], [40, 2]], p.metal, { cx: 14.5 });
    for (const [x, y0, n] of [[9, 24, 15], [20, 22, 16], [11, 32, 8], [18, 33, 7], [7, 30, 6]]) for (let k = 0; k < n; k++) if ((k + x) % 4) lum(c, x, y0 + k, k < n * 0.4 ? M('frost') : k < n * 0.75 ? M('blue4') : M('blue3'));
    mass(c, shape.star(14.5, 9, 7.4, 3, 4), { ramp: R.seed, width: 2 }); orb(c, 14.5, 9, 2.6, 2.6, R.seed, 1); lum(c, 13, 8, M('cream')); lum(c, 14, 8, M('cream')); lum(c, 14, 9, M('cream'));
    vein(c, [[14, 14], [14, 36]], R.lightning, 5);
    guard(c, 40, 15, 3, 3); gem(c, 14.5, 41, 1.8, R.lightning); wrap(c, 43, 53, 3); spike(c, 14.5, 53, 90, 3.6, 4, p.guard);
    return at(c, 14.5, 46);
  } },
  /* 하늘못: 별 박힌 큰 못 */
  U_T14_2: { aura: M('lemon'), draw: () => {
    const p = pal('steel', { haft: R.iron, guard: R.gold, grip: R.clothBlue }), c = board(23, 40, p); haft1(c, 10);
    const s = shape.poly([[2, 4], [5, 2], [18, 2], [21, 4], [20, 8], [3, 8]]); mass(c, s, { ramp: R.iron, width: 2.4 });
    mass(c, shape.poly([[7, 8], [16, 8], [14.5, 20], [8.5, 20]]), { ramp: R.iron, width: 4 });
    mass(c, shape.star(11.5, 12.5, 5, 2, 5), { ramp: R.seed, width: 2 }); lum(c, 11, 12, M('cream')); lum(c, 11, 11, M('lemon')); lum(c, 12, 12, M('lemon'));
    for (const [x, y] of [[5, 5], [10, 4], [16, 5]]) lum(c, x, y, M('lemon')); ringBand(c, 20, 7, 2, R.gold);
    spike(c, 11.5, 34, 90, 5, 4, R.iron);
    return at(c, 11.5, 28);
  } },
  /* T15 한 방울 더: 시험관 도끼 */
  U_T15_1: { aura: M('acid2'), draw: () => {
    const p = pal('ember', { guard: R.copper, haft: R.darkLeather, metal: R.iron }), c = board(25, 38, p); haft1(c, 2, 9.5);
    const s = shape.poly([[12, 4], [18, 1], [22, 6], [22, 13], [17, 18], [14, 13]]); mass(c, s); edge(c, s, 1, 0, 2);
    orb(c, 8.5, 10, 6, 6, rampFrom('#bfe6e0'), 1); shade(c.b, shape.and(shape.ellipse(8.5, 10, 4.8, 4.8), shape.rect(0, 8.5, 20, 12)), R.poison, form.sphere(8.5, 11, 6, 6), { gloss: 0.8 });
    for (let x = 4; x < 13; x++) lum(c, x, 9, M('sprout')); for (const [x, y] of [[7, 11], [10, 12], [8, 13], [6, 12]]) lum(c, x, y, M('lemon'));
    ringBand(c, 2, 5, 3, R.copper, 8.5); px(c, 5, 6, R.ice, 5); px(c, 6, 5, R.ice, 5); drip(c, 13, 16, 4, R.poison); drip(c, 21, 15, 3, R.poison); ringBand(c, 16, 5, 2, R.copper, 9.5);
    return at(c, 9.5, 28);
  } },
  /* 만물 막자: 막자와 막자사발 */
  U_T15_2: { aura: M('plum4'), draw: () => {
    const p = pal('bone', { haft: R.darkLeather, guard: R.gold, grip: R.clothPurple }), porcelain = rampFrom('#e7e2ee', 6, { contrast: 1.1 }), c = board(35, 56, p); haft2(c, 4);
    const s = shape.union(shape.poly([[4, 6], [31, 6], [28, 17], [23, 21], [12, 21], [7, 17]]), shape.round(3, 4, 29, 4, 2)); mass(c, s, { ramp: porcelain, width: 4, sharp: false });
    ringBand(c, 12, 23, 2, R.gold);
    for (const [x, r, k] of [[8, R.tomato, 3], [12, R.gold, 2.6], [17, R.crystal, 3.4], [22, R.poison, 2.8], [27, R.lightning, 2.6]] as [number, Ramp, number][]) orb(c, x, 5.4 - (k - 2.6), k, k, r, 1);
    for (const [x, y] of [[7, 4], [12, 3], [16, 3], [21, 3], [27, 4], [14, 1], [24, 1]]) lum(c, x, y, M(x % 2 ? 'cream' : 'lilac'));
    drip(c, 9, 8, 3, R.poison); drip(c, 24, 8, 4, R.tomato); drip(c, 17, 8, 2, R.crystal); ringBand(c, 21, 9, 3, R.gold);
    return at(c, 17.5, 40);
  } },
};
export const UNIQUE_IDS: readonly string[] = Object.keys(UNIQUE_ART);
