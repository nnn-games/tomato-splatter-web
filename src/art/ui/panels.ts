// UI 틀: 9-슬라이스 패널·버튼·탭·슬롯·막대·게이지. 가장자리와 가운데가 이어 붙도록 주기 무늬만 쓴다.
import type { Quality, School } from '@/core/contracts';
import { QUALITIES, SCHOOLS } from '@/core/contracts';
import { ascii, blit, createBuf, getPx, glow, hash2, ink, M, mix, noise2, outline, rect, setPx, type Ink, type PixelBuf, type Ramp } from '../core';
import { Pen, RAMPS as Q, T } from '../icons/pen';
import { leaf, tomatoFace } from '../icons/motifParts';
import { schoolPip } from '../icons/crests';
import type { ArtRegistry } from '../registry';

const hex = (...c: string[]): Ramp => c.map((h) => parseInt(h.slice(1) + 'ff', 16) >>> 0);
/** 어두운 나무(글씨 바탕): 명암 폭이 좁다 */
const DARKWOOD = hex('#120b18', '#1c1220', '#251827', '#2e1f2c', '#3a2832', '#4a343a');
const IRONR = hex('#120d1e', '#2a2a44', '#464a66', '#6c738c', '#9aa5b6', '#d6dfe4');
const GOLDR = hex('#2c1420', '#6a3020', '#a85c1e', '#dc9a2c', '#fcd34f', '#fff2a4');
const PAPER = hex('#4a2c2a', '#8a5f48', '#b98f62', '#dcc08c', '#ecd9ac', '#f8ecca');

const dist = (x: number, y: number, w: number, h: number): number => Math.min(x, y, w - 1 - x, h - 1 - y);
/** 모서리를 n픽셀 비스듬히 깎는다 */
const chamfer = (b: PixelBuf, n: number): void => {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const cx = Math.min(x, b.w - 1 - x), cy = Math.min(y, b.h - 1 - y); if (cx + cy < n) setPx(b, x, y, 0); }
};
/** 테두리 띠: 바깥에서 안쪽으로 색을 준다. 위·왼쪽은 밝게(tl), 아래·오른쪽은 어둡게(br) */
function border(b: PixelBuf, tl: readonly Ink[], br: readonly Ink[]): void {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const d = dist(x, y, b.w, b.h);
      if (d >= tl.length) continue;
      const lit = Math.min(x, y) <= Math.min(b.w - 1 - x, b.h - 1 - y);
      setPx(b, x, y, ink(lit ? tl[d] : br[d]));
    }
}
function fillWood(b: PixelBuf, r: Ramp = DARKWOOD, plank = 8): void {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const row = Math.floor(y / plank), j = y % plank;
      const n = noise2(x / 6 + row * 4, y / 1.2, 3 + row, 0) * 0.6 + noise2((x % 24) / 3, j, 11 + (row % 3), 8) * 0.4;
      let k = n > 0.68 ? 4 : n < 0.34 ? 2 : 3;
      if (j === 0) k = 4; if (j === plank - 1) k = 1;
      setPx(b, x, y, r[k]);
    }
}
const rivet = (b: PixelBuf, x: number, y: number, r: Ramp): void => { rect(b, x, y, 3, 3, r[2]); rect(b, x, y, 2, 2, r[4]); setPx(b, x, y, r[5]); setPx(b, x + 2, y + 2, r[1]); };

/** 나무 + 철 테두리. 네 귀에 징 박은 쇠판 */
function panelWood(plain = false): PixelBuf {
  const b = createBuf(48, 48);
  fillWood(b);
  // 안쪽 그늘
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const d = dist(x, y, 48, 48); if (d === 5 && Math.min(x, y) === 5) setPx(b, x, y, DARKWOOD[1]); if (d === 6 && Math.min(x, y) === 6) setPx(b, x, y, DARKWOOD[2]); }
  border(b, [IRONR[0], IRONR[4], IRONR[3], IRONR[2], IRONR[0]], [IRONR[0], IRONR[2], IRONR[2], IRONR[3], IRONR[0]]);
  if (!plain) {
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const c = createBuf(12, 12);
      // ㄱ자 쇠판: 안쪽이 계단으로 깎였다
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { if (x + y > 15) continue; const inner = x + y === 15 || (x === 11 && y <= 4) || (y === 11 && x <= 4); const edge0 = x === 0 || y === 0; setPx(c, x, y, edge0 || inner ? IRONR[0] : x === 1 || y === 1 ? IRONR[4] : x + y >= 13 ? IRONR[1] : IRONR[3]); }
      rivet(c, 3, 3, IRONR); rivet(c, 8, 2, IRONR); rivet(c, 2, 8, IRONR);
      blit(b, c, fx ? 36 : 0, fy ? 36 : 0, { flipX: !!fx, flipY: !!fy });
    }
  }
  chamfer(b, 2);
  return b;
}
function panelParchment(): PixelBuf {
  const b = createBuf(48, 48);
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const n = noise2((x % 24) / 4, (y % 24) / 4, 5, 6);
      setPx(b, x, y, PAPER[n > 0.72 ? 5 : n < 0.24 ? 3 : 4]);
    }
  // 그을린 가장자리: 24칸 주기로 들쭉날쭉
  for (let y = 0; y < 48; y++)
    for (let x = 0; x < 48; x++) {
      const along = Math.min(x, 47 - x) < Math.min(y, 47 - y) ? y : x, d = dist(x, y, 48, 48);
      const wob = Math.round(noise2((along % 24) / 3, 0, along === x ? (y < 24 ? 1 : 2) : x < 24 ? 3 : 4, 8) * 2);
      if (d < wob) setPx(b, x, y, 0);
      else if (d === wob) setPx(b, x, y, PAPER[0]);
      else if (d === wob + 1) setPx(b, x, y, PAPER[1]);
      else if (d === wob + 2) setPx(b, x, y, PAPER[2]);
      else if (d === wob + 3) setPx(b, x, y, PAPER[3]);
    }
  return b;
}
/** 품질 색. 룬워드는 희귀(밝은 노랑)와 떨어지도록 낡고 어두운 금에 청록 각인을 쓴다 */
const QUALITY_RAMP: Readonly<Record<Quality, Ramp>> = { normal: hex('#191622', '#3f3f52', '#63657a', '#8f93a2', '#bcc0c6', '#f0eee6'), magic: hex('#141a44', '#22357e', '#345fb8', '#5a9aec', '#97cbfc', '#eaf6ff'), rare: hex('#2c1a18', '#7a4a14', '#b9821c', '#eec23c', '#fde67c', '#fffbdc'), unique: hex('#2c0f18', '#7a2a14', '#c1541c', '#f4862e', '#ffb868', '#ffecc8'), set: hex('#0f2622', '#1e5a36', '#328a3e', '#62bc4c', '#a6e070', '#eeffc8'), runeword: hex('#1e1218', '#4e2e1c', '#7e5426', '#ad8040', '#d8b26a', '#f6e2b0') };
const RUNE_INK = hex('#0e1c26', '#123848', '#1f6a80', '#3aa8c0', '#7fe0ee', '#d4fbff');
/** 품질마다 다른 테두리 모양: 민테 · 모서리 점 · 이중선 · 사슬 모서리 · 가시 모서리 · 각인 띠. 색을 못 읽어도 갈린다 */
type Trim = 'plain' | 'dots' | 'double' | 'chain' | 'thorn' | 'rune';
const TRIM: Readonly<Record<Quality, Trim>> = { normal: 'plain', magic: 'dots', rare: 'double', set: 'chain', unique: 'thorn', runeword: 'rune' };

/** 모서리 하나(왼쪽 위)를 그려 네 귀에 뒤집어 찍는다 */
function corners(b: PixelBuf, n: number, draw: (c: PixelBuf) => void): void {
  const c = createBuf(n, n);
  draw(c);
  for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) blit(b, c, fx ? b.w - n : 0, fy ? b.h - n : 0, { flipX: !!fx, flipY: !!fy });
}
const put = (c: PixelBuf, pts: readonly (readonly [number, number])[], v: Ink): void => { for (const [x, y] of pts) setPx(c, x, y, ink(v)); };
/** 계단 3단 바탕: 가운데로 갈수록 한 단씩 밝다(부드러운 방사 그라데이션 대신) */
function stepFill(b: PixelBuf, base: number, lift: number, from: number): void {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const d = dist(x, y, b.w, b.h); if (d >= from) setPx(b, x, y, mix(base, lift, d >= from + 6 ? 0.5 : d >= from + 3 ? 0.25 : 0)); }
}

/**
 * 품질 테두리. size 48(카드, 슬라이스 12) · 28(아이템 칸) · 24(툴팁, 슬라이스 7).
 * 띠 두께와 장식 크기만 바뀌고 규칙은 같다.
 */
function trimFrame(size: number, r: Ramp, trim: Trim, fillC: number): PixelBuf {
  const b = createBuf(size, size, fillC), big = size >= 40, slotSize = size === 28, inkC = M('ink');
  // 띠: 0 먹, 1 밝은 테, (큰 틀은 2 중간 테), 그 안쪽 먹 한 줄
  const bands: [Ink, Ink][] = [[inkC, inkC], [r[4], r[2]]];
  if (trim === 'double') bands.push([inkC, inkC], [r[3], r[1]]);
  else if (trim === 'rune') { bands.push(...Array.from({ length: big ? 3 : 2 }, (): [Ink, Ink] => [r[0], r[0]])); bands.push([r[3], r[1]]); }
  else if (big) bands.push([r[3], r[2]]);
  bands.push([inkC, inkC]);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = dist(x, y, size, size), lit = Math.min(x, y) <= Math.min(size - 1 - x, size - 1 - y);
      if (d < bands.length) setPx(b, x, y, ink(lit ? bands[d][0] : bands[d][1]));
    }
  if (trim === 'rune') {
    // 각인: 6칸 주기의 룬 획(가운데 늘어나는 변에서도 이어진다)
    const g0 = 2, g1 = big ? 4 : 3, pat = big ? ['1..', '11.', '.1.', '1.1', '.11', '..1'] : ['1.', '11', '.1', '1.', '11', '.1'];
    for (let i = 0; i < size; i++)
      for (let k = g0; k <= g1; k++) {
        const col = pat[i % 6], on = col[(k - g0) % col.length] === '1';
        if (!on) continue;
        const c = (k === g0 ? RUNE_INK[4] : RUNE_INK[3]) as number;
        for (const [x, y] of [[i, k], [i, size - 1 - k], [k, i], [size - 1 - k, i]] as const) if (dist(x, y, size, size) === k) setPx(b, x, y, c);
      }
  }
  // 모서리 장식
  const n = big ? 12 : slotSize ? 7 : 6;
  if (trim === 'dots') corners(b, n, (c) => {
    if (big) { put(c, [[4, 3], [3, 4], [5, 4], [4, 5]], r[3]); put(c, [[4, 4]], r[5]); put(c, [[4, 2], [2, 4], [6, 4], [4, 6], [3, 3], [5, 3], [3, 5], [5, 5]], inkC); put(c, [[8, 1], [1, 8]], r[5]); }
    else { put(c, [[2, 2]], r[5]); put(c, [[3, 2], [2, 3]], r[3]); put(c, [[3, 3]], inkC); }
  });
  if (trim === 'chain') corners(b, n, (c) => {
    // 고리 둘이 모서리에서 엇걸린다
    const ring = (x: number, y: number, w: number, h: number, hi: number, lo: number): void => {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const edge = i === 0 || j === 0 || i === w - 1 || j === h - 1, cornerPx = (i === 0 || i === w - 1) && (j === 0 || j === h - 1); if (edge && !cornerPx) setPx(c, x + i, y + j, ink(i + j < (w + h) / 2 ? hi : lo)); }
    };
    if (big) { ring(1, 1, 7, 5, r[5], r[3]); ring(5, 3, 5, 7, r[4], r[2]); put(c, [[5, 4], [6, 4]], inkC); }
    else { ring(1, 1, 5, 4, r[5], r[3]); ring(3, 2, 4, 5, r[4], r[2]); }
  });
  if (trim === 'thorn') corners(b, n, (c) => {
    // 안쪽으로 휘어 든 가시: 큰 가시 하나와 양쪽 잔가시
    const spike = big ? [[3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [4, 3], [3, 4], [5, 4], [4, 5], [6, 5], [5, 6], [8, 8]] : [[2, 2], [3, 3], [4, 4], [3, 2], [2, 3]];
    put(c, spike as [number, number][], r[4]);
    if (big) { put(c, [[8, 8], [7, 8], [8, 7]], r[5]); put(c, [[9, 3], [10, 3], [3, 9], [3, 10], [9, 4], [4, 9]], r[3]); put(c, [[11, 3], [3, 11]], r[5]); }
    else put(c, [[4, 4]], r[5]);
    put(c, [[0, 0], [1, 0], [0, 1]], 0);
  });
  if (trim === 'rune') corners(b, n, (c) => {
    // 모서리 판에 청록 보석
    const m = big ? 6 : 4;
    for (let j = 1; j < m; j++) for (let i = 1; i < m; i++) setPx(c, i, j, ink(i === 1 || j === 1 ? r[4] : i === m - 1 || j === m - 1 ? r[1] : r[2]));
    put(c, big ? [[3, 3], [4, 3], [3, 4]] : [[2, 2]], RUNE_INK[4]); put(c, big ? [[4, 4]] : [[2, 2]], RUNE_INK[5]);
  });
  // 둥근 귀
  for (const [x, y] of [[0, 0], [size - 1, 0], [0, size - 1], [size - 1, size - 1]] as const) setPx(b, x, y, 0);
  return b;
}
/** 카드 틀(아이템 품질): 어두운 속 + 품질 테두리 */
function cardFrame(q: Quality): PixelBuf {
  const r = QUALITY_RAMP[q], fill = mix(M('ink'), r[1], 0.2), b = trimFrame(48, r, TRIM[q], fill), speck = mix(M('ink'), r[1], 0.3);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (getPx(b, x, y) === fill && hash2(x % 24, y % 24, 7) > 0.92) setPx(b, x, y, speck);
  return b;
}
/** 계열 테 램프: 테두리를 계열 색으로 물들인다 */
const SCHOOL_RIM: Readonly<Record<School, Ramp>> = { blade: IRONR, splat: Q.tomato, fire: Q.fire, frost: Q.ice, storm: Q.clothPurple, vine: Q.leaf };
/**
 * 계열 카드 틀: 계열 색으로 물든 3픽셀 금속 베벨 한 겹 + 판 이음 + 네 귀 징 판 + 계열 바탕색 속,
 * 윗변 가운데에 테를 끊고 박은 계열 문장. 품질 틀(색 금속 테 + 모서리 보석·가시·사슬)과는 문장과 모서리 장식으로 갈린다.
 */
function schoolCard(s: School): PixelBuf {
  // 테는 윗변만 DROP픽셀 내려 그리고, 비운 위쪽까지 걸치는 둥근 문장 메달을 윗변 가운데에 박는다(테 위로 솟는다).
  const f = schoolCardBody(s), out = createBuf(f.w, f.h + DROP);
  blit(out, f, 0, DROP);
  const r = SCHOOL_RIM[s], inkC = M('ink'), cx = f.w / 2, R = 7.6;
  // 메달: 먹 테 · 계열 색 금속 고리(위 왼쪽 밝게) · 어두운 속. 16×16, 위 여백 0
  for (let y = 0; y < 16; y++) for (let x = -8; x < 8; x++) {
    const dx = x + 0.5, dy = y - 7.5, d = Math.hypot(dx, dy);
    if (d > R) continue;
    const lit = dx + dy < 0;
    setPx(out, cx + x, y, d > R - 1 ? inkC : d > R - 2.2 ? (lit ? r[5] : r[2]) : d > R - 3 ? (lit ? r[3] : r[1]) : d > R - 3.8 ? inkC : SCHOOL_FILL[s]);
  }
  blit(out, schoolPip(s), cx - 6, 2);
  return out;
}
/** 계열 카드 윗변을 내리는 폭(메달이 테 위로 솟을 자리). slices의 윗변은 12 + DROP */
const DROP = 4;
function schoolCardBody(s: School): PixelBuf {
  // 가로 가운데 변을 카드 폭보다 넓게(360) 잡는다. border-image의 repeat는 한 장을 가운데에 맞춰 깔므로
  // 윗변 한가운데 박은 문장이 카드 폭과 상관없이 늘 윗변 가운데에 한 번만 보인다(양 끝은 잘린다)
  const W = CARD_W, H = 48, b = createBuf(W, H), r = SCHOOL_RIM[s], inkC = M('ink'), base = SCHOOL_FILL[s];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setPx(b, x, y, hash2(x % 24, y % 24, 3) > 0.94 ? mix(base, r[2], 0.25) : base);
  // 계열 색으로 물든 한 겹 금속 베벨(3픽셀): 위·왼쪽 밝고 아래·오른쪽 어둡다. 안쪽은 먹 한 줄과 그늘 한 줄
  border(b, [inkC, r[5], r[4], r[3], inkC, mix(base, inkC, 0.5)], [inkC, r[3], r[2], r[1], inkC, mix(base, inkC, 0.5)]);
  // 이음매: 12칸 주기의 판 이음(늘어나는 변에서도 이어진다)과 그 옆 징
  for (let i = 6; i < W; i += 12) for (const y of [1, 2, 3]) { setPx(b, i, y, r[1]); setPx(b, i, H - 1 - y, r[0]); }
  for (let i = 6; i < H; i += 12) for (const x of [1, 2, 3]) { setPx(b, x, i, r[1]); setPx(b, W - 1 - x, i, r[0]); }
  // 네 귀: 테 위에 박은 사각 징 판
  corners(b, 12, (c) => { rect(c, 1, 1, 6, 6, inkC); rect(c, 2, 2, 4, 4, r[3]); rect(c, 2, 2, 3, 1, r[5]); rect(c, 2, 2, 1, 3, r[5]); rect(c, 3, 5, 3, 1, r[1]); rect(c, 5, 3, 1, 3, r[1]); setPx(c, 3, 3, r[4]); });
  chamfer(b, 1);
  return b;
}
/** 계열 카드 그림의 폭(카드보다 넓게. slices의 가운데 변이 이 폭-24다) */
export const CARD_W = 384;
/** 계열 카드 속 색(카드 아이콘 바탕보다 한 단 어둡다) */
const SCHOOL_FILL: Readonly<Record<School, number>> = { blade: ink('#15141c'), splat: ink('#1e0818'), fire: ink('#220c14'), frost: ink('#0c1630'), storm: ink('#160f30'), vine: ink('#0a1c1c') };
/** 얇은 테 두 줄 + 어두운 속(툴팁·어두운 판) */
function thin(size: number, outer: Ink, hi: Ink, lo: Ink, fillC: Ink, opts: { corner?: Ink; cut?: number; inner?: Ink } = {}): PixelBuf {
  const b = createBuf(size, size, fillC);
  border(b, [outer, hi, opts.inner ?? outer], [outer, lo, opts.inner ?? outer]);
  if (opts.corner !== undefined) for (const [x, y] of [[2, 2], [size - 5, 2], [2, size - 5], [size - 5, size - 5]] as const) { rect(b, x, y, 3, 3, outer); rect(b, x, y, 2, 2, opts.corner); }
  chamfer(b, opts.cut ?? 2);
  return b;
}
/** 어두운 판: 불투명한 속, 쇠테(위·왼쪽 밝다), 네 귀 징 */
const panelDark = (): PixelBuf => thin(24, M('ink'), IRONR[4], IRONR[2], ink('#1b1322'), { corner: IRONR[3] });
/** 움푹한 판(구획): 바깥 밝은 테 없이 위·왼쪽 안쪽에 두 줄 그늘, 아래·오른쪽 가장자리만 밝다 */
function panelInset(): PixelBuf {
  const b = createBuf(24, 24, ink('#120b18'));
  border(b, [IRONR[1], M('ink'), ink('#0c0812')], [IRONR[3], IRONR[2], ink('#120b18')]);
  chamfer(b, 1);
  return b;
}
/** 유리 판(전투 화면 위): 반투명 속, 가는 밝은 테, 왼쪽 위 모서리에 비스듬한 반사 두 줄 */
function panelGlass(): PixelBuf {
  const b = thin(24, ink('#0d0816d0'), ink('#e8f4ff70'), ink('#e8f4ff24'), ink('#140d1bb0'), { inner: ink('#0d081680') });
  for (const [x, y] of [[2, 4], [3, 3], [4, 2], [2, 3], [3, 2]] as const) setPx(b, x, y, ink('#e8f4ff40'));
  return b;
}
/**
 * 일반 툴팁(설명·안내 말풍선, 슬라이스 7): 품질이 없는 글이라 회색 품질 테를 쓰지 않는다.
 * 먹 바깥선 안에 따뜻한 양피지빛 한 줄 테(위·왼쪽 밝다), 밤색 속, 네 귀의 작은 금점. 귀는 2픽셀 깎아 둥글다.
 */
function tooltipPlain(): PixelBuf {
  const b = thin(24, M('ink'), PAPER[3], PAPER[1], ink('#1f1619'), { inner: ink('#130c10') });
  for (const [x, y] of [[3, 3], [20, 3], [3, 20], [20, 20]] as const) setPx(b, x, y, PAPER[4]);
  return b;
}
/** 알림: 무쇠 테에 토마토색 왼쪽 띠(품질 금테와 겹치지 않는다) */
function toast(): PixelBuf {
  const b = thin(24, M('ink'), IRONR[4], IRONR[2], ink('#1d1524f2'));
  for (let y = 3; y < 21; y++) { setPx(b, 2, y, Q.tomato[T.BASE]); setPx(b, 3, y, Q.tomato[T.SHADE]); }
  setPx(b, 2, 3, Q.tomato[T.LIGHT]);
  return b;
}
type BtnState = 'normal' | 'hover' | 'pressed' | 'disabled';
/**
 * 단추: 윗면 + 두께. hover는 윗면 하이라이트 두 줄과 밝은 테두리, pressed는 내용이 1픽셀 내려앉고 위쪽에 어두운 안쪽 그늘,
 * disabled는 채도를 빼고 테두리를 점선으로 끊는다. 징은 네 귀 1픽셀
 */
function button(r: Ramp, st: BtnState): PixelBuf {
  const w = 32, h = 24, b = createBuf(w, h), down = st === 'pressed' ? 1 : 0, up = st === 'hover' ? 1 : 0;
  const face = st === 'disabled' ? r.map((c) => mix(mix(c, M('stone2'), 0.7), M('ink'), 0.25)) : r;
  const body = face[st === 'pressed' ? 2 : 3], rim = st === 'hover' ? M('cream') : M('ink');
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (y < down) { setPx(b, x, y, 0); continue; }
      const thick = 3 - down * 2, yy = y - down, H = h - down, c = dist(x, yy, w, H), fh = H - 1 - thick;
      if (c === 0) {
        // 점선 테: 2칸마다 끊는다(가운데 늘어나는 칸에서도 이어지도록 짝수 주기)
        if (st === 'disabled' && ((x + yy) >> 1) % 2 === 1) { setPx(b, x, y, face[1]); continue; }
        setPx(b, x, y, st === 'hover' && yy < fh ? mix(rim, face[4], 0.4) : M('ink')); continue;
      }
      if (yy >= H - 1 - thick) { setPx(b, x, y, yy === H - 1 - thick ? face[0 + up] : face[1 + up]); continue; }
      let col: number = body;
      if (st === 'pressed') col = yy <= 2 ? face[1] : yy === 3 ? face[2] : x === 1 ? face[2] : body;
      else if (yy === 1) col = face[5];
      else if (yy === 2 && up) col = face[5];
      else if (x === 1) col = face[4 + up > 5 ? 5 : 4 + up];
      else if (x === w - 2 || yy === fh - 1) col = face[2 + up];
      else if (yy < 4 + up) col = face[4];
      else if (yy >= fh - 4 && ((x * 3 + yy) & 7) !== 0) col = mix(body, face[2], 0.45);
      setPx(b, x, y, col);
    }
  for (const [x, y] of [[0, down], [w - 1, down], [0, h - 1], [w - 1, h - 1]] as const) setPx(b, x, y, 0);
  if (st !== 'disabled') for (const [x, y] of [[2, down * 2 + 2], [w - 3, down * 2 + 2], [2, h - 6], [w - 3, h - 6]] as const) setPx(b, x, y, face[st === 'pressed' ? 3 : 5]);
  return b;
}
/** 탭: on은 금테가 붙어 솟고, hover는 밝은 쇠테와 덜 어두운 속, off는 어둡게 가라앉아 테도 흐리다 */
function tab(st: 'on' | 'off' | 'hover'): PixelBuf {
  const w = 28, h = 22, b = createBuf(w, h), y0 = st === 'on' ? 0 : st === 'hover' ? 1 : 3;
  const base = st === 'on' ? DARKWOOD : DARKWOOD.map((c) => mix(c, st === 'hover' ? IRONR[3] : M('ink'), st === 'hover' ? 0.22 : 0.55));
  const hi = st === 'on' ? GOLDR[4] : st === 'hover' ? IRONR[5] : IRONR[2], side = st === 'on' ? GOLDR[3] : st === 'hover' ? IRONR[4] : IRONR[1], lo = st === 'on' ? GOLDR[2] : st === 'hover' ? IRONR[3] : IRONR[1];
  for (let y = y0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.min(x, w - 1 - x, y - y0);
      let c: number = base[(y - y0) % 8 === 7 ? 2 : 3];
      if (d === 0) c = M('ink'); else if (d === 1) c = y - y0 === 1 ? hi : x === 1 ? side : lo; else if (d === 2) c = M('ink');
      if (st !== 'on' && y >= h - 2) c = y === h - 1 ? M('ink') : IRONR[st === 'hover' ? 3 : 1];
      // hover: 바닥 위 1픽셀 밝은 밑줄(off와 윗테 밝기만 다르지 않게)
      if (st === 'hover' && y === h - 3 && x >= 3 && x < w - 3) c = M('cream');
      setPx(b, x, y, c);
    }
  for (const [x, y] of [[0, y0], [w - 1, y0], [1, y0], [0, y0 + 1], [w - 2, y0], [w - 1, y0 + 1]] as const) setPx(b, x, y, 0);
  return b;
}
/** 작은 자물쇠(잠긴 칸 가운데) */
function miniLock(b: PixelBuf, cx: number, cy: number): void {
  const art = ['..AAA..', '.A...A.', '.A...A.', 'BBBBBBB', 'BCCCCCD', 'BCCkCCD', 'BCCkCCD', 'BDDDDDD'];
  blit(b, outline(ascii(art, { A: IRONR[4], B: GOLDR[4], C: GOLDR[3], D: GOLDR[2], k: M('umber') }), { color: M('ink') }), cx - 4, cy - 5);
}
/** 아이템 칸 28×28: 움푹한 3단 바닥 + 품질 테두리 모양. 24×24 아이콘이 (2,2)에 놓인다 */
function slot(kind: 'empty' | Quality | 'hover' | 'selected' | 'locked'): PixelBuf {
  const inkC = M('ink');
  if (kind === 'hover' || kind === 'selected') {
    // 겹쳐 쓰는 테(속은 비워 아이템이 보인다). hover는 1픽셀 밝은 테, selected는 2픽셀 금테 + 모서리 꺾쇠(ui/focus와 같은 말)
    const b = createBuf(28, 28);
    for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
      const d = dist(x, y, 28, 28), near = Math.min(x, 27 - x) + Math.min(y, 27 - y);
      if (kind === 'hover') { if (d === 0) setPx(b, x, y, M('cream')); continue; }
      if (d === 0) setPx(b, x, y, near < 7 ? M('lemon') : GOLDR[4]);
      else if (d === 1) setPx(b, x, y, near < 7 ? GOLDR[4] : GOLDR[2]);
      else if (d === 2) setPx(b, x, y, near < 7 ? GOLDR[1] : inkC);
      else if (d === 3 && near < 7) setPx(b, x, y, inkC);
    }
    for (const [x, y] of [[0, 0], [27, 0], [0, 27], [27, 27]] as const) setPx(b, x, y, 0);
    return b;
  }
  if (kind === 'empty') {
    // 빈 칸: 품질 테 없이 움푹 꺼진 바닥과 점선 테. 무엇이든 놓일 자리
    const b = createBuf(28, 28, ink('#120c18'));
    for (let y = 0; y < 28; y++) for (let x = 0; x < 28; x++) {
      const d = dist(x, y, 28, 28);
      if (d === 0) setPx(b, x, y, inkC);
      else if (d === 1) setPx(b, x, y, ((x + y) >> 1) % 2 ? IRONR[1] : IRONR[3]);
      else if (d === 2) setPx(b, x, y, Math.min(x, y) === 2 ? inkC : ink('#120c18'));
    }
    for (const [x, y] of [[0, 0], [27, 0], [0, 27], [27, 27]] as const) setPx(b, x, y, 0);
    return b;
  }
  const plain = kind === 'locked', r = plain ? IRONR : QUALITY_RAMP[kind];
  const dark = mix(inkC, r[1], plain || kind === 'normal' ? 0.22 : 0.34);
  const b = trimFrame(28, plain ? hex('#120d1e', '#1c1828', '#2a2a44', '#3a3c56', '#464a66', '#6c738c') : r, plain ? 'plain' : TRIM[kind], dark);
  stepFill(b, dark, mix(dark, r[2], 0.5), TRIM[plain ? 'normal' : kind] === 'double' || TRIM[plain ? 'normal' : kind] === 'rune' ? 5 : 3);
  // 움푹한 안쪽 그늘: 위·왼쪽 한 줄
  const d0 = TRIM[plain ? 'normal' : kind] === 'double' || TRIM[plain ? 'normal' : kind] === 'rune' ? 5 : 3;
  for (let i = d0; i < 28 - d0; i++) { setPx(b, i, d0, mix(inkC, dark, 0.4)); setPx(b, d0, i, mix(inkC, dark, 0.4)); }
  if (kind === 'locked') miniLock(b, 14, 14);
  return b;
}
/** 빈 장비 칸의 흐린 실루엣은 ui가 아이콘을 흐리게 겹쳐 그린다 */

/* ── 막대 ── */
function barFrame(h: number, r: Ramp, studs = false): PixelBuf {
  const w = 32, b = createBuf(w, h);
  border(b, [M('ink'), r[4], M('ink')], [M('ink'), r[2], M('ink')]);
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const d = dist(x, y, w, h); if (d >= 3) setPx(b, x, y, ink('#17101fe8')); else if (d === 2) setPx(b, x, y, M('ink')); }
  for (const [x, y] of [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]] as const) setPx(b, x, y, 0);
  if (studs) for (const x of [1, w - 3]) { rect(b, x, 1, 2, h - 2, r[3]); setPx(b, x, 1, r[5]); setPx(b, x, 2, r[5]); rect(b, x, h - 3, 2, 2, r[1]); }
  return b;
}
/** 채움 8×8: 위가 밝고 아래가 어두운 액체. 가로로 이어진다 */
function barFill(c: Ramp, h = 8, wave = false, top = 4): PixelBuf {
  const b = createBuf(8, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < 8; x++) {
      const t = y / (h - 1), wob = wave ? Math.sin((x / 8) * Math.PI * 2) * 0.1 : 0;
      setPx(b, x, y, y === 0 ? c[top] : t + wob < 0.4 ? c[4 - (y === 1 ? 0 : 1)] : t + wob < 0.75 ? c[3] : c[2]);
    }
  if (h >= 7) { setPx(b, 1, 1, c[5]); setPx(b, 2, 1, c[5]); }
  return b;
}
/** 보스 막대: 왼쪽에 초상 칸(24×24, 앱이 icon/enemy/B_Txx를 반으로 줄여 얹는다), 오른쪽은 단순한 끝캡. 96×30, 슬라이스 30 */
function bossFrame(): PixelBuf {
  const w = 96, h = 30, b = createBuf(w, h), inkC = M('ink');
  // 가운데 틀(늘어나는 칸): 금 윗줄 · 어두운 아랫줄
  for (let y = 10; y < 22; y++) for (let x = 29; x < w - 8; x++) { const d = Math.min(y - 10, 21 - y); setPx(b, x, y, d === 0 ? inkC : d === 1 ? (y < 16 ? GOLDR[4] : GOLDR[1]) : d === 2 ? inkC : ink('#1a0c18f0')); }
  for (let x = 36; x < w - 30; x += 12) rect(b, x, 10, 1, 2, GOLDR[2]);
  // 초상 칸: 금테 사각(속 24×24) + 오른쪽 위 덩굴 한 줄기
  const p = new Pen(b, { x: 14, y: 15 });
  p.fill(p.poly([[-13, -14], [13, -14], [14, -13], [14, 13], [13, 14], [-13, 14], [-14, 13], [-14, -13]]), GOLDR, { w: 1.6, sharp: true, gloss: 1 });
  p.flat(p.box(-12, -12, 24, 24), ink('#1a0c18'));
  p.fill(p.stroke([[10, -13], [15, -11], [18, -6]], 1.4, 1), Q.vine, { w: 1 }); leaf(p, Q.leaf, 15, -11, 19, -14, 1.8);
  // 이음매: 초상 칸과 막대 사이 꺾쇠
  rect(b, 28, 9, 3, 14, inkC); rect(b, 28, 10, 2, 12, GOLDR[3]); setPx(b, 28, 10, GOLDR[5]);
  // 오른쪽 끝캡: 단순한 금 쐐기
  const q = new Pen(b, { x: w - 5, y: 16 });
  q.fill(q.poly([[-4, -7], [1, -7], [4, 0], [1, 7], [-4, 7]]), GOLDR, { w: 1.6, sharp: true, gloss: 1 });
  q.tone(q.poly([[-2, -3], [1, 0], [-2, 3]]), Q.tomato, T.BASE);
  return outline(b);
}
/** 카드 게이지: 카드 뭉치 머리 + 홈. 수확 게이지: 상자·이삭 머리 */
function gaugeFrame(kind: 'card' | 'harvest'): PixelBuf {
  const w = 64, h = 20, b = createBuf(w, h), r = kind === 'card' ? hex('#1a1040', '#3c247e', '#6444b8', '#9170ea', '#c6acff', '#fff4c0') : GOLDR;
  for (let y = 5; y < 15; y++) for (let x = 10; x < w - 4; x++) { const d = Math.min(y - 5, 14 - y, w - 5 - x); setPx(b, x, y, d === 0 ? M('ink') : d === 1 ? (y < 10 ? r[4] : r[2]) : d === 2 ? M('ink') : ink('#17101fe8')); }
  for (let x = 24; x < w - 6; x += 8) setPx(b, x, 6, r[5]);
  const c = createBuf(20, 20), p = new Pen(c, { x: 10, y: 10 });
  if (kind === 'card') {
    for (const [x, a, q] of [[2.4, 18, Q.clothPurple], [-1.6, -12, Q.clothWhite]] as const) { const t = p.sub(x, 0, 1, a); t.fill(t.box(-4.6, -6.6, 9.2, 13.2, 1), q, { w: 1.4 }); }
    const t = p.sub(-1.6, 0, 1, -12); tomatoFace(t, Q.tomato, 0, 0.6, 3.8);
  } else {
    p.fill(p.poly([[-7, -1], [7, -1], [6, 7], [-6, 7]]), Q.wood, { w: 1.6 }); p.tone(p.box(-6.6, 2.4, 13, 0.9), Q.wood, T.SHADE);
    tomatoFace(p.sub(-2.6, -2.6, 0.5), Q.tomato, 0, 0, 7); tomatoFace(p.sub(3.4, -2, 0.42), Q.tomato, 0, 0, 7);
    p.fill(p.box(-7.6, -1.4, 15.2, 2.4, 0.6), Q.gold, { w: 1 });
  }
  outline(c); blit(b, c, 0, 0);
  return b;
}
const CORE_FILL: Readonly<Record<string, Ramp>> = {
  life: hex('#470e28', '#7c1229', '#b21f30', '#dc3b2e', '#f46f4d', '#ffc4a0'), mana: hex('#10243f', '#173d78', '#2460b0', '#3f8fe0', '#82c4f8', '#eaf9ff'), xp: hex('#0f2622', '#1e5a36', '#3c8a3a', '#6dbb48', '#b4e070', '#f2ffd0'), weaponxp: GOLDR, shield: hex('#182343', '#37527a', '#6488ac', '#a0c4d8', '#d8eef2', '#ffffff'),
  stagger: hex('#2c1a18', '#7a4a14', '#b9821c', '#eec23c', '#fde67c', '#fffbdc'), elite: hex('#2a0a24', '#5a1244', '#8a1e5e', '#b8327a', '#e0609e', '#ffc0dc'), boss: hex('#1e0614', '#45081e', '#6e0c28', '#97142e', '#c4303e', '#ff9a8a'), bossghost: hex('#2c1a18', '#8a5a30', '#cfa25a', '#f4d89a', '#fff0cc', '#fffdf2'), card: hex('#1a1040', '#3c247e', '#6444b8', '#9170ea', '#c6acff', '#fff4c0'), harvest: hex('#470e28', '#8c1f20', '#cf4a1e', '#f4862e', '#fcc04f', '#fff2a4'), train: hex('#2a2834', '#55525e', '#85828c', '#b4b2b8', '#dcdade', '#ffffff'),
};
/** 기술 칸 테: 기술·구르기 등 34×34, 궁극 42×42(준비되면 빛). 안쪽 32×32(궁극도 32) */
function skillFrame(kind: 'skill' | 'ultimate' | 'ultimate_ready' | 'small'): PixelBuf {
  const size = kind === 'small' ? 28 : kind === 'skill' ? 36 : 44, b = createBuf(size, size), r = kind.startsWith('ultimate') ? GOLDR : IRONR, c = size / 2, p = new Pen(b);
  if (kind.startsWith('ultimate')) {
    for (const a of [0, 90, 180, 270]) { const q = p.sub(0, 0, 1, a); q.fill(q.poly([[0, -c + 1], [5, -c + 5], [0, -c + 9], [-5, -c + 5]]), kind === 'ultimate_ready' ? Q.fire : GOLDR, { w: 1.6, gloss: 1 }); }
  }
  const ins = kind === 'small' ? 1 : kind === 'skill' ? 1 : 5, s = size - ins * 2;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const d = dist(x, y, s, s); if (d > 3) continue; const lit = Math.min(x, y) <= Math.min(s - 1 - x, s - 1 - y); setPx(b, x + ins, y + ins, d === 0 ? M('ink') : d === 1 ? (lit ? r[4] : r[2]) : d === 2 ? (lit ? r[3] : r[1]) : M('ink')); }
  // 속은 비운다
  for (let y = ins + 4; y < size - ins - 4; y++) for (let x = ins + 4; x < size - ins - 4; x++) setPx(b, x, y, 0);
  for (const [x, y] of [[ins, ins], [size - 1 - ins, ins], [ins, size - 1 - ins], [size - 1 - ins, size - 1 - ins]] as const) setPx(b, x, y, 0);
  if (kind !== 'small') for (const [x, y] of [[ins + 1, ins + 1], [size - ins - 4, ins + 1], [ins + 1, size - ins - 4], [size - ins - 4, size - ins - 4]] as const) rivet(b, x, y, r);
  if (kind === 'ultimate_ready') glow(b, '#fb892a', { radius: 2, strength: 0.6 });
  return b;
}
function ribbon(): PixelBuf {
  const w = 64, h = 24, b = createBuf(w, h), p = new Pen(b, { x: 0, y: 0 });
  for (const f of [0, 1]) { const q = f ? new Pen(b, { x: w, y: 0, flip: true }) : p; q.fill(q.poly([[1, 7], [16, 7], [16, 21], [1, 21], [6, 14]]), Q.clothRed, { w: 1.6, bias: -0.12 }); q.tone(q.poly([[11, 18], [16, 18], [16, 22]]), Q.clothRed, T.LINE); }
  p.fill(p.box(11, 2, w - 22, 16), Q.clothRed, { w: 2 }); p.tone(p.box(11, 4, w - 22, 1), Q.gold, T.LIGHT); p.tone(p.box(11, 15, w - 22, 1), Q.gold, T.BASE);
  for (const x of [13, w - 16]) { rect(b, x, 8, 3, 3, M('gold3')); setPx(b, x, 8, M('lemon')); }
  return outline(b);
}
function plaque(): PixelBuf {
  const w = 48, h = 22, b = createBuf(w, h), p = new Pen(b, { x: w / 2, y: h / 2 });
  p.fill(p.poly([[-23, 0], [-18, -9], [18, -9], [23, 0], [18, 9], [-18, 9]]), IRONR, { w: 2, sharp: true, gloss: 0.6 });
  p.flat(p.poly([[-19, 0], [-15.6, -6], [15.6, -6], [19, 0], [15.6, 6], [-15.6, 6]]), ink('#1a1220'));
  return outline(b);
}
function divider(): PixelBuf {
  const b = createBuf(48, 9);
  for (let x = 4; x < 44; x++) { const t = Math.min(x - 4, 43 - x); rect(b, x, 4, 1, 1, t < 4 ? GOLDR[1] : t < 9 ? GOLDR[2] : GOLDR[3]); rect(b, x, 5, 1, 1, M('ink')); }
  for (const x of [5, 40]) { rect(b, x, 3, 3, 3, GOLDR[3]); setPx(b, x, 3, GOLDR[5]); }
  return b;
}
function scroll(kind: 'track' | 'thumb'): PixelBuf {
  if (kind === 'track') { const b = createBuf(10, 16, ink('#17101f')); border(b, [M('ink'), IRONR[1]], [M('ink'), IRONR[1]]); return b; }
  const b = createBuf(10, 20, IRONR[3]); border(b, [M('ink'), IRONR[5]], [M('ink'), IRONR[2]]); for (const y of [8, 10, 12]) rect(b, 3, y, 4, 1, IRONR[1]); for (const [x, y] of [[0, 0], [9, 0], [0, 19], [9, 19]] as const) setPx(b, x, y, 0); return b;
}
const bar9 = (r: Ramp): PixelBuf => { const b = createBuf(24, 6, M('ink')); rect(b, 1, 1, 22, 4, r[1]); rect(b, 1, 1, 22, 1, r[0]); rect(b, 1, 4, 22, 1, r[2]); return b; };
function knob(hover: boolean): PixelBuf { const b = createBuf(14, 16), p = new Pen(b); p.fill(p.poly([[-5, -6], [5, -6], [5, 2], [0, 7], [-5, 2]]), hover ? GOLDR : IRONR, { w: 2, gloss: 1 }); p.tone(p.box(-2.5, -3, 1, 4), IRONR, 1); p.tone(p.box(1.5, -3, 1, 4), IRONR, 1); return outline(b); }
function check(on: boolean): PixelBuf { const b = createBuf(14, 14, ink('#1c1426')); border(b, [M('ink'), IRONR[1], M('ink')], [M('ink'), IRONR[4], M('ink')]); if (on) { const p = new Pen(b); p.tone(p.path([[-4, 0], [-1, 3.4], [5, -5]], 2.6), Q.leaf, T.BASE); p.tone(p.path([[-4, -0.6], [-1, 2.4], [4.6, -5.4]], 1.1), Q.leaf, T.SHINE); } return b; }
function toggle(on: boolean): PixelBuf { const b = createBuf(26, 14), p = new Pen(b); p.tone(p.box(-12, -6, 24, 12, 6), IRONR, 2); p.tone(p.box(-11, -5, 22, 10, 5), on ? Q.leaf : Q.darkStone, on ? T.SHADE : T.DEEP); p.ball(on ? 6 : -6, 0, 5, 5, on ? Q.clothWhite : Q.stone); return outline(b); }
function focusRing(): PixelBuf { const b = createBuf(24, 24); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = dist(x, y, 24, 24), near = Math.min(x, 23 - x) + Math.min(y, 23 - y); if (d === 0 && near > 0 && near < 9) setPx(b, x, y, M('gold4')); if (d === 1 && near < 9) setPx(b, x, y, M('gold1')); } return b; }

export function register(reg: ArtRegistry): void {
  reg.addAll('ui/panel/', {
    wood: () => panelWood(), wood_plain: () => panelWood(true), parchment: panelParchment,
    dark: panelDark, inset: panelInset, glass: panelGlass,
    // 일반 툴팁(설명 말풍선)과 보통 품질 아이템 툴팁(tooltip_normal)은 다른 그림이다: 품질 없는 안내는 양피지 금빛 테, 아이템은 품질 테
    tooltip: tooltipPlain, toast, ribbon, plaque,
  });
  for (const q of QUALITIES) {
    const r = QUALITY_RAMP[q];
    reg.add(`ui/panel/card_${q}`, () => cardFrame(q));
    reg.add(`ui/panel/tooltip_${q}`, () => trimFrame(24, r, TRIM[q], mix(ink('#171020'), r[1], 0.14)));
    reg.add(`ui/slot/${q}`, () => slot(q));
  }
  for (const s of SCHOOLS) reg.add(`ui/panel/card_${s}`, () => schoolCard(s));
  reg.add('ui/panel/card_hover', () => { const b = createBuf(24, 24); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = dist(x, y, 24, 24); if (d < 4) setPx(b, x, y, d === 3 ? M('cream') : d === 2 ? ink('#fff8e6a0') : d === 1 ? ink('#eaf9ff60') : ink('#eaf9ff28')); } return b; });
  reg.add('ui/panel/card_selected', () => { const b = createBuf(24, 24); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) { const d = dist(x, y, 24, 24); if (d < 4) setPx(b, x, y, d === 3 ? M('cream') : d === 2 ? M('cream') : d === 1 ? M('ink') : ink('#eaf9ff40')); } return b; });
  // 보통은 나무, 확인(primary)은 금·주황, 위험(danger)만 빨강. 경고 표식은 라벨 앞 글리프(ui/icon/warn)가 맡는다
  const kinds: [string, Ramp][] = [['', hex('#1a1020', '#3a2430', '#5c3a3c', '#80543f', '#b07c50', '#e8c088')], ['primary_', hex('#2c1420', '#6a3020', '#b0601c', '#e0952a', '#fcc84a', '#fff2a4')], ['danger_', hex('#2e0a20', '#6a1230', '#a51f3a', '#d23e3a', '#f47a56', '#ffd0a8')]];
  for (const [k, r] of kinds) for (const s of ['normal', 'hover', 'pressed', 'disabled'] as const) reg.add(`ui/button/${k}${s}`, () => button(r, s));
  for (const s of ['on', 'off', 'hover'] as const) reg.add(`ui/tab/${s}`, () => tab(s));
  for (const s of ['empty', 'hover', 'selected', 'locked'] as const) reg.add(`ui/slot/${s}`, () => slot(s));
  reg.addAll('ui/bar/', { frame: () => barFrame(12, IRONR, true), frame_small: () => barFrame(9, IRONR), frame_gold: () => barFrame(12, GOLDR, true), back: () => createBuf(8, 8, ink('#17101f')) });
  for (const [k, r] of Object.entries(CORE_FILL)) reg.add(`ui/bar/${k}`, () => barFill(r, 8, k === 'life' || k === 'boss' || k === 'harvest', k === 'boss' ? 5 : 4));
  reg.add('ui/boss/frame', bossFrame);
  reg.add('ui/gauge/card_frame', () => gaugeFrame('card')); reg.add('ui/gauge/harvest_frame', () => gaugeFrame('harvest'));
  for (const k of ['skill', 'ultimate', 'ultimate_ready', 'small'] as const) reg.add(`ui/skill/${k}`, () => skillFrame(k));
  reg.add('ui/divider', divider); reg.add('ui/scroll/track', () => scroll('track')); reg.add('ui/scroll/thumb', () => scroll('thumb')); reg.add('ui/slider/track', () => bar9(IRONR)); reg.add('ui/slider/knob', () => knob(false)); reg.add('ui/slider/knob_hover', () => knob(true));
  reg.add('ui/check/on', () => check(true)); reg.add('ui/check/off', () => check(false)); reg.add('ui/toggle/on', () => toggle(true)); reg.add('ui/toggle/off', () => toggle(false)); reg.add('ui/focus', focusRing);
  reg.add('ui/input', () => thin(16, IRONR[1], M('ink'), IRONR[3], ink('#100a17'), { cut: 1 }));
}
