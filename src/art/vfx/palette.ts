// 효과 팔레트: 원소·계열·재료 이름(또는 6자리 색)을 8칸 효과 램프로 바꾼다.
// 칸: 0 비움, 1 LINE, 2 DEEP, 3 SHADE, 4 BASE, 5 LIGHT, 6 SHINE, 7 CORE(가장 뜨거운 심).
import { M, RAMPS, ink, mix, rampFrom, toHex, toLch, type Ink, type Ramp } from '../core';

export type VfxRamp = readonly number[];

const v = (line: Ink, deep: Ink, shade: Ink, base: Ink, light: Ink, shine: Ink, core: Ink): VfxRamp => [0, ...[line, deep, shade, base, light, shine, core].map((c) => ink(c))];
const fromRamp = (r: Ramp, core: Ink): VfxRamp => [0, r[0], r[1], r[2], r[3], r[4], r[5], ink(core)];

/** 이름 붙은 효과 팔레트. 원소 5, 계열 6, 재료·분위기. */
export const VFX_PALS = {
  // 원소: 물리는 흰 날에 하늘빛 청색 몸통(회색 돌바닥에서 묻히지 않는다), 냉기는 초록 쪽 청록, 번개는 크림 심과 금색 몸통에 청색 외곽 1px.
  // 보라는 어둠·중력 전용이다. 원소 표(ELEMENT_HUE와 tests/art가 대조한다): 물리 흰·하늘 · 화염 주황 · 냉기 청록 · 번개 노랑·금 · 독 연두.
  // 아이콘·상태 램프(RAMPS.lightning: 파랑 → 레몬 하이라이트)의 레몬 쪽을 몸통으로 쓴다.
  physical: v(M('navy'), '#24447e', '#3a7cc4', '#6fc0f0', '#bfe9ff', M('frost'), '#ffffff'),
  fire: v(M('wine'), M('red2'), M('ember1'), M('ember2'), M('gold4'), M('lemon'), M('cream')),
  cold: v(M('navy'), M('teal1'), M('teal2'), M('teal3'), M('teal4'), M('frost'), '#ffffff'),
  // 번개: 크림·연노랑 심에 금색 몸통. 청색은 바깥 1px(LINE·DEEP 외곽선)에만 남아 물리(흰·하늘)·냉기(청록)와 1배에서도 갈린다.
  lightning: v('#1b2763', '#3a5fc8', '#c98b22', '#f4c93c', '#ffe45c', '#fff5b0', '#fffbe6'),
  poison: v(M('pine'), M('leaf1'), M('acid1'), M('acid2'), '#c9ee58', M('sprout'), M('cream')),
  // 계열(원소와 다른 것)
  blade: v(M('navy'), M('steel1'), M('steel2'), M('steel3'), M('steel4'), M('frost'), '#ffffff'),
  splat: v(M('wine'), M('red1'), M('red2'), M('red3'), M('red4'), M('red5'), M('cream')),
  vine: v(M('pine'), M('leaf1'), M('leaf2'), M('leaf3'), M('leaf4'), M('sprout'), M('cream')),
  // 재료·분위기
  flesh: v(M('wine'), M('red2'), M('red3'), M('red4'), M('red5'), M('peach'), M('cream')),
  seed: fromRamp(RAMPS.seed, M('cream')),
  dark: v(M('ink'), M('dusk'), M('plum1'), M('plum2'), M('plum3'), M('plum4'), M('lilac')),
  light: v(M('rust'), M('gold2'), M('gold3'), M('gold4'), M('lemon'), M('cream'), '#ffffff'),
  water: v(M('navy'), M('blue1'), M('blue2'), M('teal2'), M('teal3'), M('teal4'), M('frost')),
  wind: v(M('pine'), M('teal1'), M('teal2'), '#7fcdb8', '#bfeeda', M('frost'), '#ffffff'),
  sand: fromRamp(RAMPS.sand, M('cream')),
  earth: v(M('ink'), M('umber'), M('brown1'), M('brown2'), M('brown3'), M('brown4'), M('brown5')),
  stone: fromRamp(RAMPS.stone, M('cream')),
  dust: v(M('umber'), '#5b4a52', '#7d6a66', '#a3907f', '#c8b79c', M('bone3'), M('cream')),
  smoke: v(M('ink'), M('ash'), M('stone1'), M('stone2'), M('stone3'), M('stone4'), M('bone3')),
  darkStone: fromRamp(RAMPS.darkStone, M('bone3')),
  bone: fromRamp(RAMPS.bone, '#ffffff'),
  wood: fromRamp(RAMPS.wood, M('cream')),
  iron: fromRamp(RAMPS.iron, '#ffffff'),
  darkIron: fromRamp(RAMPS.darkIron, M('frost')),
  gold: fromRamp(RAMPS.gold, M('cream')),
  leather: fromRamp(RAMPS.leather, M('cream')),
  crystal: fromRamp(RAMPS.crystal, '#ffffff'),
  obsidian: fromRamp(RAMPS.obsidian, '#ffffff'),
  moon: v(M('dusk'), M('blue1'), M('plum2'), '#8fa4ea', '#c7d3ff', M('frost'), '#ffffff'),
  lava: v(M('ink'), M('wine'), M('red2'), M('ember1'), M('ember2'), M('gold4'), M('lemon')),
  ink: v(M('ink'), M('coal1'), M('coal2'), M('coal3'), M('plum2'), M('plum4'), M('lilac')),
  rose: v(M('dusk'), M('rose1'), M('rose2'), M('rose3'), M('rose4'), M('lilac'), '#ffffff'),
  blood: v(M('wine'), M('wine'), M('red1'), M('red2'), M('red3'), M('red4'), M('peach')),
  /** 바닥에 고인 과즙: 적 몸통 빨강보다 어둡고 주황 쪽으로 기운다 */
  pool: v('#2a0f1c', '#4a1424', '#6b1d2a', '#8f3328', '#b9552d', '#e58a4c', M('peach')),
  snow: v(M('navy'), M('steel2'), M('steel3'), M('steel4'), M('frost'), M('frost'), '#ffffff'),
  /** 불빛 정령의 연두 섞인 빛 */
  sprite: v('#4b4a2e', '#8c8a2c', '#c3c23e', '#e0e25e', '#f0f58c', '#fbffc4', '#ffffff'),
  heal: v(M('pine'), M('leaf2'), M('leaf3'), M('leaf4'), M('sprout'), M('cream'), '#ffffff'),
  // 전리품 품질
  normal: fromRamp(RAMPS.bone, '#ffffff'),
  magic: v(M('navy'), M('blue1'), M('blue2'), M('blue3'), M('blue4'), M('frost'), '#ffffff'),
  rare: v(M('rust'), M('gold1'), M('gold2'), M('gold4'), M('lemon'), M('cream'), '#ffffff'),
  unique: v(M('wine'), M('gold1'), M('ember1'), M('ember2'), M('gold3'), M('peach'), M('cream')),
  set: v(M('pine'), M('leaf1'), M('leaf2'), M('leaf4'), M('acid2'), M('sprout'), M('cream')),
  runeword: v(M('umber'), M('gold1'), M('gold2'), M('gold3'), M('gold4'), M('lemon'), '#ffffff'),
} as const satisfies Record<string, VfxRamp>;
export type VfxPalName = keyof typeof VFX_PALS;

/**
 * 원소-색 대조표(OKLCH 색상각 범위, 도). 몸통(BASE)이 이 안에 있어야 하고, 아이콘·상태 이상 색도 같은 표를 따른다.
 * 물리 하늘 · 화염 주황 · 냉기 청록 · 번개 노랑·금 · 독 연두. 시트 점검이나 시험에서 elementHueIssues()로 확인한다.
 */
export const ELEMENT_HUE: Readonly<Record<'physical' | 'fire' | 'cold' | 'lightning' | 'poison', readonly [number, number]>> = {
  physical: [215, 260], fire: [25, 68], cold: [175, 214], lightning: [80, 105], poison: [106, 150],
};
/** 대조표를 벗어난 원소 팔레트. 빈 배열이면 통과. */
export function elementHueIssues(): string[] {
  const out: string[] = [];
  for (const [el, [lo, hi]] of Object.entries(ELEMENT_HUE)) for (const tone of [4]) {
    const h = toLch(VFX_PALS[el as keyof typeof ELEMENT_HUE][tone]).h;
    if (h < lo || h > hi) out.push(`${el} 칸${tone} 색상각 ${h.toFixed(0)}° (기준 ${lo}~${hi}°)`);
  }
  return out;
}

/** 다른 이름 → 같은 팔레트. */
const ALIAS: Readonly<Record<string, VfxPalName>> = { frost: 'cold', storm: 'lightning', juice: 'splat', holy: 'light', shock: 'lightning', ice: 'cold', tomato: 'splat', leaf: 'vine' };

const custom = new Map<string, VfxRamp>();
/** 팔레트 이름 또는 'ff4f63'·'#ff4f63'. 모르면 물리. */
export function vfxPal(name: string): VfxRamp {
  const hex = name.startsWith('#') ? name.slice(1) : name;
  if (!/^[0-9a-f]{6}$/i.test(hex)) return (VFX_PALS as Record<string, VfxRamp>)[name] ?? VFX_PALS[ALIAS[name] ?? 'physical'];
  let hit = custom.get(hex);
  if (!hit) { const r = rampFrom('#' + hex, 6); custom.set(hex, (hit = [0, ...r, mix(r[5], M('cream'), 0.6)])); }
  return hit;
}
/** 색을 팔레트 이름으로 쓸 수 있는 6자리 문자열로. 토마토 juice·카드 색 등. */
export const palFromColor = (c: Ink): string => toHex(c).slice(1, 7);
/** 이 문자열이 팔레트로 읽히는가. */
export const isPal = (name: string): boolean => name in VFX_PALS || name in ALIAS || /^[0-9a-f]{6}$/i.test(name);
/** core의 shade가 쓰는 6단 램프로. */
export const palRamp = (p: VfxRamp): Ramp => p.slice(1, 7);
