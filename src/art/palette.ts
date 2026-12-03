// 공유 팔레트: 색 표현과 OKLCH 색 계산, 마스터 팔레트, 색조 이동 램프.
//
// 색(Ink)은 '#rgb' · '#rrggbb' · '#rrggbbaa' 문자열이거나 0xRRGGBBAA 숫자다. 내부 계산은 모두 숫자로 한다.
// 램프(Ramp)는 어두운 색에서 밝은 색으로 가는 숫자 배열이다. 0번은 외곽선 전용, 1번부터가 명암이다.
//   6단: [LINE, DEEP, SHADE, BASE, LIGHT, SHINE]   5단: DEEP 없음   4단: DEEP·SHINE 없음
// 그림자는 보라 쪽, 밝은 면은 노랑 쪽으로 색조가 움직인다. 순검정은 쓰지 않는다.

import type { Element, Quality, School } from '@/core/contracts';

export type Ink = number | string;
export type Ramp = readonly number[];

/** 6단 램프의 칸 이름. 5·4단 램프에는 `toneOf(ramp, 'base')`를 쓴다. */
export const T = { LINE: 0, DEEP: 1, SHADE: 2, BASE: 3, LIGHT: 4, SHINE: 5 } as const;
export type ToneName = 'line' | 'deep' | 'shade' | 'base' | 'light' | 'shine';

/* ───────────────────────── 색 변환 ───────────────────────── */

const inkCache = new Map<string, number>();

/** 문자열·숫자 색을 0xRRGGBBAA 숫자로. 잘못된 문자열은 예외를 던진다. */
export function ink(c: Ink): number {
  if (typeof c === 'number') return c >>> 0;
  const hit = inkCache.get(c);
  if (hit !== undefined) return hit;
  let h = c.startsWith('#') ? c.slice(1) : c;
  if (h.length === 3 || h.length === 4) h = [...h].map((ch) => ch + ch).join('');
  if (h.length === 6) h += 'ff';
  if (!/^[0-9a-fA-F]{8}$/.test(h)) throw new Error(`잘못된 색: ${c}`);
  const v = parseInt(h, 16) >>> 0;
  inkCache.set(c, v);
  return v;
}
/** 0~255 성분으로 색을 만든다. */
export const rgba = (r: number, g: number, b: number, a = 255): number =>
  ((Math.round(r) << 24) | (Math.round(g) << 16) | (Math.round(b) << 8) | Math.round(a)) >>> 0;
/** 같은 색에 불투명도(0~1)를 준다. */
export const alpha = (c: Ink, a: number): number => ((ink(c) & 0xffffff00) | Math.round(Math.min(1, Math.max(0, a)) * 255)) >>> 0;
export const redOf = (c: number): number => c >>> 24;
export const greenOf = (c: number): number => (c >>> 16) & 255;
export const blueOf = (c: number): number => (c >>> 8) & 255;
export const alphaOf = (c: number): number => c & 255;
/** '#rrggbb'(불투명) 또는 '#rrggbbaa'. CSS에 그대로 쓸 수 있다. */
export function toHex(c: Ink): string {
  const s = ink(c).toString(16).padStart(8, '0');
  return '#' + (s.endsWith('ff') ? s.slice(0, 6) : s);
}

/** OKLCH. l 0~1, c 대략 0~0.33, h 도(0~360). */
export interface Lch { l: number; c: number; h: number }

const toLin = (v: number): number => {
  const n = v / 255;
  return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
};
const toByte = (lin: number): number => {
  const v = Math.max(0, lin);
  return Math.min(255, (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055) * 255);
};

function labOf(c: number): [number, number, number] {
  const r = toLin(redOf(c)), g = toLin(greenOf(c)), b = toLin(blueOf(c));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function labToLin(L: number, A: number, B: number): [number, number, number] {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
export function toLch(c: Ink): Lch {
  const [l, a, b] = labOf(ink(c));
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}
/** 색역을 벗어나면 채도를 줄여 맞춘다. a는 0~255. */
export function fromLch(l: number, c: number, h: number, a = 255): number {
  const L = Math.min(1, Math.max(0, l));
  const rad = (h * Math.PI) / 180;
  let chroma = Math.max(0, c);
  for (let i = 0; i < 40; i++) {
    const [r, g, b] = labToLin(L, Math.cos(rad) * chroma, Math.sin(rad) * chroma);
    const e = 0.0015;
    if (r > -e && g > -e && b > -e && r < 1 + e && g < 1 + e && b < 1 + e) return rgba(toByte(r), toByte(g), toByte(b), a);
    chroma *= 0.92;
  }
  const grey = toByte(L ** 3);
  return rgba(grey, grey, grey, a);
}
/** 두 색을 OKLab에서 섞는다. t=0이면 a. 불투명도도 섞는다. */
export function mix(a: Ink, b: Ink, t: number): number {
  const x = ink(a), y = ink(b);
  if (t <= 0) return x;
  if (t >= 1) return y;
  const p = labOf(x), q = labOf(y);
  const [r, g, bl] = labToLin(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t);
  return rgba(toByte(r), toByte(g), toByte(bl), alphaOf(x) + (alphaOf(y) - alphaOf(x)) * t);
}
/** 명도(더하기)·채도(곱)·색조(도, 더하기)를 바꾼다. */
export function shiftColor(c: Ink, d: { l?: number; c?: number; h?: number }): number {
  const v = ink(c), k = toLch(v);
  return fromLch(k.l + (d.l ?? 0), k.c * (d.c ?? 1), k.h + (d.h ?? 0), alphaOf(v));
}
const turnToward = (h: number, target: number, amount: number): number => {
  const d = ((target - h + 540) % 360) - 180;
  return (h + Math.sign(d) * Math.min(Math.abs(d) * 0.55, amount) + 360) % 360;
};
const SHADOW_HUE = 292;
const LIGHT_HUE = 98;

/** 어떤 색의 외곽선 색: 어둡고 보라 쪽으로 기운 같은 계열. 순검정이 되지 않는다. */
export function lineColor(c: Ink): number {
  const k = toLch(c);
  return fromLch(Math.min(0.3, Math.max(0.2, k.l * 0.42)), Math.max(k.c * 0.62, 0.025), k.c < 0.02 ? SHADOW_HUE : turnToward(k.h, SHADOW_HUE, 28));
}

/* ───────────────────────── 마스터 팔레트 ───────────────────────── */

/** 모든 그림이 함께 쓰는 색. 이름 붙은 램프는 모두 여기서 고른다. */
export const MASTER = {
  // 어두운 외곽선(계열별)
  ink: '#150e22', dusk: '#26183f', navy: '#182343', pine: '#14302f', umber: '#2c1925', wine: '#470e28', ash: '#2d283d', rust: '#57201c',
  // 공유 하이라이트
  cream: '#fff8e6', frost: '#eaf9ff', lemon: '#fff2a4', peach: '#ffdcb4', sprout: '#e2f79c', lilac: '#f5dbff',
  // 토마토 빨강
  red1: '#7c1229', red2: '#b21f30', red3: '#dc3b2e', red4: '#f46f4d', red5: '#ffac84',
  // 자홍 · 보라
  rose1: '#6d1f63', rose2: '#a83a92', rose3: '#e06db6', rose4: '#faaed2',
  plum1: '#3e2168', plum2: '#63389c', plum3: '#9162cd', plum4: '#c09bf0',
  // 파랑 · 청록
  blue1: '#233777', blue2: '#3460b7', blue3: '#5796e8', blue4: '#95c9fb',
  teal1: '#1b4f69', teal2: '#2d84a2', teal3: '#5abbcd', teal4: '#a6e7e6',
  // 잎 · 산성 초록 · 올리브
  leaf1: '#1c4836', leaf2: '#2e6c3a', leaf3: '#539540', leaf4: '#90c04c',
  acid1: '#4a7a1d', acid2: '#a5d72b',
  olive1: '#4b4a2e', olive2: '#747042', olive3: '#a59b5d',
  // 갈색 · 살
  brown1: '#482730', brown2: '#6c3e35', brown3: '#945b3f', brown4: '#bd8553', brown5: '#dfb47b',
  skin1: '#a55b50', skin2: '#d98f6c', skin3: '#f4bf94',
  // 주황 · 금
  gold1: '#93401c', gold2: '#cb701e', gold3: '#efa62d', gold4: '#fcd34f', ember1: '#df501f', ember2: '#fb892a',
  // 쇠 · 돌 · 뼈 · 흑요석
  steel1: '#343d5a', steel2: '#556581', steel3: '#8497ac', steel4: '#b9c9d3',
  stone1: '#464159', stone2: '#676279', stone3: '#8f8b99', stone4: '#bab6b8',
  bone1: '#998476', bone2: '#cebc9a', bone3: '#ede3c4',
  coal1: '#1f1a2e', coal2: '#302848', coal3: '#4b4278',
} as const;
export type MasterName = keyof typeof MASTER;

/** 마스터 색을 숫자로. `M('red3')` */
export const M = (name: MasterName): number => ink(MASTER[name]);
const masterList: readonly number[] = Object.values(MASTER).map((c) => ink(c));
const masterLab = masterList.map((c) => labOf(c));

/** 마스터 팔레트에서 OKLab으로 가장 가까운 색. 불투명도는 유지한다. */
export function nearest(c: Ink): number {
  const v = ink(c), p = labOf(v);
  let best = 0, score = Infinity;
  masterLab.forEach((q, i) => {
    const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
    if (d < score) { score = d; best = i; }
  });
  return ((masterList[best] & 0xffffff00) | alphaOf(v)) >>> 0;
}

const R = (...names: MasterName[]): Ramp => Object.freeze(names.map((n) => M(n)));

/** 이름 붙은 6단 램프 [LINE, DEEP, SHADE, BASE, LIGHT, SHINE]. */
export const RAMPS = {
  // 생물
  tomato: R('wine', 'red1', 'red2', 'red3', 'red4', 'red5'),
  /** 토마토 속살·과육 */
  flesh: R('wine', 'red2', 'red3', 'red4', 'red5', 'peach'),
  leaf: R('pine', 'leaf1', 'leaf2', 'leaf3', 'leaf4', 'sprout'),
  /** 마른 덩굴·줄기 */
  vine: R('pine', 'leaf1', 'olive1', 'olive2', 'leaf4', 'sprout'),
  skin: R('rust', 'brown3', 'skin1', 'skin2', 'skin3', 'peach'),
  seed: R('rust', 'gold1', 'gold3', 'gold4', 'lemon', 'cream'),
  // 재료
  leather: R('umber', 'brown1', 'brown2', 'brown3', 'brown4', 'brown5'),
  darkLeather: R('ink', 'umber', 'brown1', 'brown2', 'brown3', 'brown4'),
  wood: R('umber', 'brown1', 'brown2', 'brown4', 'brown5', 'peach'),
  iron: R('navy', 'steel1', 'steel2', 'steel3', 'steel4', 'frost'),
  darkIron: R('ink', 'coal1', 'steel1', 'steel2', 'steel3', 'steel4'),
  bronze: R('umber', 'rust', 'gold1', 'brown4', 'brown5', 'lemon'),
  copper: R('umber', 'rust', 'brown3', 'gold2', 'skin3', 'peach'),
  gold: R('rust', 'gold1', 'gold2', 'gold3', 'gold4', 'lemon'),
  bone: R('ash', 'brown2', 'bone1', 'bone2', 'bone3', 'cream'),
  obsidian: R('ink', 'coal1', 'coal2', 'coal3', 'plum3', 'lilac'),
  crystal: R('dusk', 'rose1', 'rose2', 'rose3', 'rose4', 'lilac'),
  stone: R('ash', 'stone1', 'stone2', 'stone3', 'stone4', 'bone3'),
  darkStone: R('ink', 'ash', 'stone1', 'stone2', 'stone3', 'stone4'),
  sand: R('umber', 'brown3', 'bone1', 'brown5', 'bone3', 'cream'),
  earth: R('ink', 'umber', 'brown1', 'brown2', 'brown3', 'brown4'),
  moss: R('pine', 'leaf1', 'olive1', 'olive2', 'olive3', 'leaf4'),
  // 원소
  fire: R('wine', 'red2', 'ember1', 'ember2', 'gold4', 'lemon'),
  ice: R('navy', 'teal1', 'teal2', 'teal3', 'teal4', 'frost'),
  lightning: R('dusk', 'blue1', 'blue2', 'blue3', 'blue4', 'lemon'),
  poison: R('pine', 'leaf1', 'acid1', 'acid2', 'sprout', 'lemon'),
  dark: R('ink', 'dusk', 'plum1', 'plum2', 'plum3', 'plum4'),
  water: R('navy', 'blue1', 'teal1', 'teal2', 'teal3', 'frost'),
  // 천
  clothRed: R('wine', 'wine', 'red1', 'red2', 'red3', 'red5'),
  clothOrange: R('rust', 'gold1', 'ember1', 'ember2', 'gold3', 'peach'),
  clothYellow: R('rust', 'gold1', 'gold2', 'gold4', 'lemon', 'cream'),
  clothGreen: R('pine', 'pine', 'leaf1', 'leaf2', 'leaf3', 'leaf4'),
  clothOlive: R('umber', 'umber', 'olive1', 'olive2', 'olive3', 'bone3'),
  clothTeal: R('navy', 'pine', 'teal1', 'teal2', 'teal3', 'teal4'),
  clothBlue: R('navy', 'navy', 'blue1', 'blue2', 'blue3', 'blue4'),
  clothPurple: R('dusk', 'dusk', 'plum1', 'plum2', 'plum3', 'plum4'),
  clothPink: R('dusk', 'rose1', 'rose2', 'rose3', 'rose4', 'lilac'),
  clothWhite: R('ash', 'stone2', 'stone4', 'bone3', 'cream', 'cream'),
  clothGrey: R('ink', 'ash', 'stone1', 'stone2', 'stone3', 'stone4'),
  clothBlack: R('ink', 'ink', 'coal1', 'ash', 'stone1', 'stone2'),
  clothBrown: R('umber', 'umber', 'brown1', 'brown2', 'brown3', 'brown4'),
  // 머리카락
  hairBlack: R('ink', 'ink', 'coal1', 'coal2', 'steel1', 'steel3'),
  hairBrown: R('ink', 'umber', 'brown1', 'brown2', 'brown3', 'brown5'),
  hairAuburn: R('umber', 'wine', 'rust', 'gold1', 'gold2', 'skin3'),
  hairBlond: R('rust', 'brown3', 'brown4', 'brown5', 'lemon', 'cream'),
  hairRed: R('wine', 'red1', 'ember1', 'ember2', 'gold3', 'peach'),
  hairWhite: R('ash', 'steel2', 'steel3', 'steel4', 'frost', 'cream'),
  hairBlue: R('navy', 'blue1', 'blue2', 'blue3', 'blue4', 'frost'),
  hairPink: R('dusk', 'rose1', 'rose2', 'rose3', 'rose4', 'lilac'),
  hairGreen: R('pine', 'leaf1', 'leaf2', 'leaf3', 'leaf4', 'sprout'),
} as const satisfies Record<string, Ramp>;
export type RampName = keyof typeof RAMPS;

const pickFrom = (list: readonly Ramp[]) => (i: number): Ramp => list[((Math.floor(i) % list.length) + list.length) % list.length];
/** Look 숫자가 고르는 램프 목록. skinRamp(n) 등은 범위를 넘으면 돌아간다. */
export const SKIN_RAMPS: readonly Ramp[] = [
  R('rust', 'skin1', 'skin2', 'skin3', 'peach', 'cream'),
  RAMPS.skin,
  R('umber', 'brown2', 'brown3', 'brown4', 'brown5', 'peach'),
  R('umber', 'brown1', 'brown2', 'brown3', 'brown4', 'brown5'),
  R('ink', 'umber', 'brown1', 'brown2', 'brown3', 'skin2'),
];
export const HAIR_RAMPS: readonly Ramp[] = [RAMPS.hairBlack, RAMPS.hairBrown, RAMPS.hairAuburn, RAMPS.hairBlond, RAMPS.hairRed, RAMPS.hairWhite, RAMPS.hairBlue, RAMPS.hairPink, RAMPS.hairGreen];
export const CLOTH_RAMPS: readonly Ramp[] = [RAMPS.clothBlue, RAMPS.clothRed, RAMPS.clothGreen, RAMPS.clothBlack, RAMPS.clothWhite, RAMPS.clothPurple, RAMPS.clothTeal, RAMPS.clothOlive, RAMPS.clothBrown, RAMPS.clothOrange, RAMPS.clothYellow, RAMPS.clothPink, RAMPS.clothGrey];
export const skinRamp = pickFrom(SKIN_RAMPS);
export const hairRamp = pickFrom(HAIR_RAMPS);
export const clothRamp = pickFrom(CLOTH_RAMPS);

/** 피해 계열 → 램프. */
export const ELEMENT_RAMPS: Readonly<Record<Element, Ramp>> = { physical: RAMPS.iron, fire: RAMPS.fire, cold: RAMPS.ice, lightning: RAMPS.lightning, poison: RAMPS.poison };
/** 카드 계열 → 램프. */
export const SCHOOL_RAMPS: Readonly<Record<School, Ramp>> = { blade: RAMPS.iron, splat: RAMPS.tomato, fire: RAMPS.fire, frost: RAMPS.ice, storm: RAMPS.lightning, vine: RAMPS.leaf };
/** 아이템 품질 → 대표색(테두리·빛줄기). */
export const QUALITY_INK: Readonly<Record<Quality, number>> = { normal: M('bone3'), magic: M('blue3'), rare: M('gold4'), unique: M('ember2'), set: M('leaf4'), runeword: M('gold3') };

/** 이름 붙은 램프에 든 색의 외곽선 색. 램프를 모르는 색은 lineColor로 계산한다. */
const namedLine = new Map<number, number>();
for (const ramp of Object.values(RAMPS)) ramp.forEach((c, i) => { if (i > 1 && !namedLine.has(c)) namedLine.set(c, ramp[0]); });
export const outlineInkOf = (c: number): number => namedLine.get((c | 255) >>> 0) ?? lineColor(c);

/* ───────────────────────── 램프 생성 ───────────────────────── */

export interface RampOpts {
  /** 색조 이동 세기. 0이면 단색 명암. 기본 1 */ shift?: number;
  /** 명암 폭. 기본 1. 돌·천은 0.8, 금속·보석은 1.2 안팎 */ contrast?: number;
  /** 채도 배율. 기본 1 */ sat?: number;
  /** 마스터 팔레트의 가까운 색으로 맞춘다. 기본 false */ snap?: boolean;
}
const rampCache = new Map<string, Ramp>();

/**
 * 색 하나에서 4·5·6단 색조 이동 램프를 만든다. 준 색이 BASE 칸이 된다(0번은 외곽선).
 * 같은 인자는 같은 배열을 돌려준다(고치지 말 것).
 */
export function rampFrom(base: Ink, steps: 4 | 5 | 6 = 6, opts: RampOpts = {}): Ramp {
  const key = `${ink(base)}/${steps}/${opts.shift ?? 1}/${opts.contrast ?? 1}/${opts.sat ?? 1}/${opts.snap ? 1 : 0}`;
  const hit = rampCache.get(key);
  if (hit) return hit;
  const shift = opts.shift ?? 1, con = opts.contrast ?? 1, sat = opts.sat ?? 1;
  const k = toLch(base);
  const grey = k.c < 0.025;
  const lineL = Math.min(0.3, Math.max(0.17, k.l * 0.42));
  const down = (t: number): number => k.l - Math.max(0.03, k.l - lineL) * Math.min(0.96, t * con);
  // 무채색은 그림자만 차갑게 기울이고, 밝은 쪽은 어두운 바탕이면 차갑게·밝은 바탕이면 따뜻하게 둔다.
  const greyLight = k.l < 0.45 ? SHADOW_HUE : LIGHT_HUE;
  const dim = (l: number, cMul: number, amount: number, tint: number): number =>
    fromLch(l, (grey ? Math.max(k.c, tint) : k.c) * sat * cMul, grey ? SHADOW_HUE : turnToward(k.h, SHADOW_HUE, amount * shift));
  const bright = (l: number, cMul: number, amount: number, tint: number): number =>
    fromLch(l, (grey ? Math.min(Math.max(k.c, 0.006), tint) : k.c) * sat * cMul, grey ? greyLight : turnToward(k.h, LIGHT_HUE, amount * shift));
  const pale = k.l > 0.86 ? 0.72 : 1;
  const full = [
    dim(Math.min(lineL, Math.max(0.15, k.l - 0.05)), 0.6, 30, 0.045),
    dim(down(0.66 * pale), 0.76, 22, 0.035),
    dim(down(0.34 * pale), 0.92, 12, 0.025),
    sat === 1 ? alpha(base, 1) : fromLch(k.l, k.c * sat, k.h),
    bright(k.l + Math.min(0.12, (0.97 - k.l) * 0.55) * con, 0.94, 14, 0.02),
    bright(Math.min(0.99, k.l + Math.min(0.3, (0.99 - k.l) * 0.85) * con), 0.5, 24, 0.02),
  ];
  const picked = steps === 6 ? full : steps === 5 ? [full[0], full[2], full[3], full[4], full[5]] : [full[0], full[2], full[3], full[4]];
  const ramp: Ramp = Object.freeze(opts.snap ? picked.map((c) => nearest(c)) : picked);
  rampCache.set(key, ramp);
  return ramp;
}

/** 이름 붙은 램프면 그대로, '#'로 시작하면 rampFrom. 데이터의 palette·color 문자열을 바로 넣을 때 쓴다. */
export function rampOf(nameOrColor: string, steps: 4 | 5 | 6 = 6): Ramp {
  const named = (RAMPS as Record<string, Ramp>)[nameOrColor];
  if (named) return named;
  if (nameOrColor.startsWith('#')) return rampFrom(nameOrColor, steps);
  throw new Error(`모르는 램프: ${nameOrColor}`);
}
/** 길이가 다른 램프에서도 같은 뜻의 칸을 고른다. 없는 칸은 가장 가까운 칸. */
export function toneOf(ramp: Ramp, tone: ToneName): number {
  const n = ramp.length;
  const at: Record<ToneName, number> =
    n >= 6 ? { line: 0, deep: 1, shade: 2, base: 3, light: 4, shine: 5 }
    : n === 5 ? { line: 0, deep: 1, shade: 1, base: 2, light: 3, shine: 4 }
    : { line: 0, deep: 1, shade: 1, base: 2, light: 3, shine: 3 };
  return ramp[Math.min(n - 1, at[tone])];
}
/** 램프 전체를 다른 색으로 기울인다(밤 전장, 정예 물들이기 등). */
export const tintRamp = (ramp: Ramp, toward: Ink, t: number): Ramp => ramp.map((c) => mix(c, alpha(toward, alphaOf(c) / 255), t));
/** 밝은 쪽(+)·어두운 쪽(-)으로 n칸 민 램프. 뒤쪽 팔다리를 한 단계 어둡게(-1) 그릴 때 쓴다. 외곽선 칸은 그대로. */
export const offsetRamp = (ramp: Ramp, n: number): Ramp => ramp.map((c, i) => (i === 0 ? c : ramp[Math.min(ramp.length - 1, Math.max(1, i + n))]));
