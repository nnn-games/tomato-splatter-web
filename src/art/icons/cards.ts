// 카드·궁극 아이콘(32×32): 계열(원소) 색 바탕 위에 모티프를 조합한다. 같은 그림이 생기지 않는지 스스로 검사한다.
import type { CardDef, Element, School, UltimateDef } from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { hashStr } from './hash';
import { BLADE_CARDS } from '@/data/cards/blade';
import { FIRE_CARDS } from '@/data/cards/fire';
import { FROST_CARDS } from '@/data/cards/frost';
import { FUSION_CARDS } from '@/data/cards/fusion';
import { SPLAT_CARDS } from '@/data/cards/splat';
import { STORM_CARDS } from '@/data/cards/storm';
import { VINE_CARDS } from '@/data/cards/vine';
import { ARENA_ULTIMATES_A } from '@/data/ultimates/arenaA';
import { ARENA_ULTIMATES_B } from '@/data/ultimates/arenaB';
import { COMMON_ULTIMATES } from '@/data/ultimates/common';
import { RUNEWORD_ULTIMATES } from '@/data/ultimates/runeword';
import { blit, createBuf, crop, dot, frameRect, getPx, ink, line, M, mix, paint, rect, setPx, shape, shiftColor, toLch, type PixelBuf } from '../core';
import { schoolCrest } from './crests';
import type { ArtRegistry } from '../registry';
import { CARD_RECIPES, TAG_MOTIFS, ULTIMATE_RECIPES } from './cardRecipes';
import { drawMotif, MOTIFS, type MotifName } from './motifsC';
import { motifRamps } from './motifSheet';
import { layer, limitColors, Pen, R } from './pen';

/** 바탕 네 단(어두움 → 빛)과 무늬색 */
type Back = readonly [string, string, string, string];
export const SCHOOL_BACK: Readonly<Record<School, Back>> = {
  blade: ['#0f0e14', '#1a1a22', '#2a2b36', '#3d424f'],
  splat: ['#170514', '#28081f', '#3d0c2a', '#561232'],
  fire: ['#1a0812', '#2e0e15', '#4a1814', '#672614'],
  frost: ['#080f26', '#0e1c3c', '#142e56', '#1c4570'],
  storm: ['#100a26', '#1c1342', '#2c1f62', '#40308a'],
  vine: ['#071419', '#0c2420', '#123726', '#1c4c2c'],
};
const ELEMENT_BACK: Readonly<Record<Element, Back>> = {
  physical: ['#120c1c', '#21162e', '#36243e', '#523a52'],
  fire: SCHOOL_BACK.fire, cold: SCHOOL_BACK.frost, lightning: SCHOOL_BACK.storm, poison: SCHOOL_BACK.vine,
};

/** 한가운데 조금 위에 빛이 고인 바탕. 밴드 경계는 매끈한 원이다 */
function glowField(b: PixelBuf, c: Back, cx = 15, cy = 14): void {
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      const d = Math.hypot(x - cx, (y - cy) * 1.06);
      setPx(b, x, y, ink(d < 7.5 ? c[3] : d < 12 ? c[2] : d < 16.5 ? c[1] : c[0]));
    }
}
/** 계열마다 다른 배경 무늬. 네 모서리 쪽에만 약하게 */
function pattern(b: PixelBuf, school: School, c: Back, clip?: (x: number, y: number) => boolean): void {
  const ok = (x: number, y: number): boolean => Math.hypot(x - 15, y - 14) > 8 && (!clip || clip(x, y));
  const px = (x: number, y: number, v: string): void => { if (x >= 0 && y >= 0 && x < 32 && y < 32 && ok(x, y)) setPx(b, x, y, ink(v)); };
  const up = (x: number, y: number): void => { if (x < 0 || y < 0 || x > 31 || y > 31 || !ok(x, y)) return; const i = c.findIndex((v) => ink(v) === getPx(b, x, y)); if (i >= 0) setPx(b, x, y, ink(c[Math.min(3, i + 1)])); };
  switch (school) {
    case 'blade': for (const [x0, y0, n] of [[2, 11, 9], [4, 29, 12], [21, 10, 8], [23, 30, 8], [13, 6, 5]] as const) for (let i = 0; i < n; i++) up(x0 + i, y0 - i); break;
    case 'splat': for (const [x, l] of [[3, 9], [6, 4], [9, 2], [23, 3], [26, 7], [28, 11]] as const) { for (let y = 1; y < l; y++) { up(x, y); up(x + 1, y); } up(x, l + 1); } for (const [x, y] of [[5, 26], [27, 24], [9, 29], [24, 28]] as const) { up(x, y); up(x + 1, y); up(x, y + 1); up(x + 1, y + 1); } break;
    case 'fire': for (let x = 0; x < 32; x++) { const h = 5 + Math.round(3 * Math.abs(Math.sin(x * 0.55)) + (x % 5)); for (let y = 31 - h; y < 32; y++) up(x, y); } for (const [x, y] of [[4, 8], [27, 6], [7, 4], [25, 13]] as const) px(x, y, c[3]); break;
    case 'frost': for (const [x, y, s] of [[5, 5, 3], [27, 7, 3], [4, 26, 3], [27, 26, 4]] as const) { for (let i = -s; i <= s; i++) { up(x + i, y); up(x, y + i); if (Math.abs(i) < s) { up(x + i, y + i); up(x + i, y - i); } } } break;
    case 'storm': for (const z of [[[2, 2], [7, 7], [4, 9], [10, 15]], [[30, 3], [25, 9], [28, 11], [22, 17]], [[3, 30], [8, 25], [6, 23], [10, 19]], [[29, 30], [25, 26], [28, 24], [24, 20]]]) for (let i = 1; i < z.length; i++) { const n = 8; for (let k = 0; k <= n; k++) up(Math.round(z[i - 1][0] + ((z[i][0] - z[i - 1][0]) * k) / n), Math.round(z[i - 1][1] + ((z[i][1] - z[i - 1][1]) * k) / n)); } break;
    case 'vine': for (const [x0, y0, f] of [[3, 30, 1], [28, 2, -1]] as const) for (let i = 0; i < 24; i++) { const x = x0 + f * Math.round(Math.sin(i * 0.5) * 2), y = y0 - f * i; up(x, y); if (i % 5 === 2) { up(x + f, y); up(x + 2 * f, y - f); up(x + 2 * f, y); up(x + 3 * f, y - f); } } break;
  }
}
/** 1픽셀 어두운 테 + 왼쪽 위가 밝은 안쪽 테 */
function frame(b: PixelBuf, hi: string, lo: string, edge: string): void {
  frameRect(b, 0, 0, 32, 32, edge);
  rect(b, 1, 1, 30, 1, hi); rect(b, 1, 2, 1, 29, hi); rect(b, 2, 30, 29, 1, lo); rect(b, 30, 2, 1, 28, lo);
  dot(b, 30, 1, mix(hi, lo, 0.5)); dot(b, 1, 30, mix(hi, lo, 0.5));
  for (const [x, y] of [[0, 0], [31, 0], [0, 31], [31, 31]]) setPx(b, x, y, 0);
}

/** 기술은 네 귀에 밝은 못, 반응은 좌우 점, 변형은 위아래 점, 성장은 아래 화살촉 — 작은 그림에서도 종류가 갈린다 */
function kindMark(b: PixelBuf, kind: CardDef['kind'], c: string): void {
  const v = ink(c);
  const put = (...p: [number, number][]): void => { for (const [x, y] of p) setPx(b, x, y, v); };
  if (kind === 'skill') put([1, 1], [2, 1], [1, 2], [30, 1], [29, 1], [30, 2], [1, 30], [2, 30], [1, 29], [30, 30], [29, 30], [30, 29]);
  else if (kind === 'auto') put([1, 14], [1, 15], [1, 16], [1, 17], [2, 15], [2, 16], [30, 14], [30, 15], [30, 16], [30, 17], [29, 15], [29, 16]);
  else if (kind === 'boon') put([14, 1], [15, 1], [16, 1], [17, 1], [15, 2], [16, 2], [14, 30], [15, 30], [16, 30], [17, 30], [15, 29], [16, 29]);
  else if (kind === 'growth') put([12, 30], [13, 30], [14, 30], [15, 30], [16, 30], [17, 30], [18, 30], [19, 30], [14, 29], [15, 29], [16, 29], [17, 29], [15, 28], [16, 28]);
}

interface Part { name: MotifName; r?: string; k?: string; x: number; y: number; s: number; rot: number; flip: boolean }
const PART = /^(\w+?)(?::(\w+)(?:\/(\w+))?)?(?:@(-?[\d.]+),(-?[\d.]+))?(?:\*([\d.]+))?(?:\^(-?[\d.]+))?(~)?$/;
export function parseRecipe(text: string): Part[] {
  return text.trim().split(/\s+/).map((t) => {
    const m = PART.exec(t);
    if (!m || !(m[1] in MOTIFS)) throw new Error(`잘못된 그림 조합: ${t}`);
    return { name: m[1] as MotifName, r: m[2], k: m[3], x: Number(m[4] ?? 0), y: Number(m[5] ?? 0), s: Number(m[6] ?? 1), rot: Number(m[7] ?? 0), flip: m[8] === '~' };
  });
}
function drawParts(b: PixelBuf, text: string, edge: number): void {
  for (const q of parseRecipe(text)) {
    const [r0, k0] = motifRamps(q.name), r = q.r ? R(q.r) : r0, k = q.k ? R(q.k) : k0;
    // 외곽선은 바탕 색조의 가장 어두운 단으로 두른다(바탕과 떼어 놓는다)
    const l = layer(32, 32, (c) => drawMotif(q.name, new Pen(c, { x: 16 + q.x, y: 16 + q.y, s: q.s, rot: q.rot, flip: q.flip }), r, k), edge);
    // 아래에 깔린 모티프와 떼어 놓는 그늘 한 줄(불투명)
    paint(b, shape.sub(shape.from(l, 1, 1), shape.from(l)), edge);
    blit(b, l, 0, 0);
  }
}
/** 표에 없으면 꼬리표·효과에서 두 개를 고른다. id 해시로 자리와 크기를 바꾼다 */
function fallback(id: string, keys: readonly string[]): string {
  const found = [...new Set(keys.map((k) => TAG_MOTIFS[k]).filter((v) => v !== undefined))];
  const h = hashStr(id), names = Object.keys(MOTIFS);
  const a = found[0] ?? names[h % names.length], c = found[1] ?? names[(h >>> 8) % names.length];
  return `${c}@${((h >>> 3) % 9) - 4},${((h >>> 7) % 7) - 2}*0.75 ${a}@${((h >>> 11) % 7) - 3},${((h >>> 15) % 7) - 3}*0.8^${((h >>> 19) % 5) * 15 - 30}`;
}
const effectKinds = (o: unknown, out: string[] = []): string[] => {
  if (Array.isArray(o)) o.forEach((v) => effectKinds(v, out));
  else if (o && typeof o === 'object') { const k = (o as { k?: unknown }).k; if (typeof k === 'string') out.push(k); Object.values(o).forEach((v) => effectKinds(v, out)); }
  return out;
};

/** 카드 바탕(계열 색 + 무늬, 융합은 대각선으로 나눈다) */
function cardBackground(def: CardDef): PixelBuf {
  const b = createBuf(32, 32), c = SCHOOL_BACK[def.school];
  glowField(b, c);
  pattern(b, def.school, c);
  if (def.school2) {
    // 융합: 오른쪽 아래 절반이 둘째 계열
    const d = SCHOOL_BACK[def.school2], o = createBuf(32, 32);
    glowField(o, d); pattern(o, def.school2, d);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (x + y > 31) setPx(b, x, y, getPx(o, x, y));
    line(b, 31, 0, 0, 31, c[3]);
  }
  return b;
}
/** 모티프 외곽선 색: 두 계열 바탕 중 더 어두운 가장 어두운 단보다 한 단 더 어둡게 */
const cardEdge = (def: CardDef): number => shiftColor(SCHOOL_BACK[def.school][0], { l: -0.03 });

export function cardIcon(def: CardDef): PixelBuf {
  const b = cardBackground(def), c = SCHOOL_BACK[def.school];
  drawParts(b, CARD_RECIPES[def.id] ?? fallback(def.id, [...def.tags, ...effectKinds(def)]), cardEdge(def));
  const hi = mix(c[3], M('cream'), 0.25), lo = def.school2 ? SCHOOL_BACK[def.school2][2] : c[2];
  frame(b, toCss(hi), lo, '#120b1c');
  if (def.kind === 'fusion') {
    for (const [x, y] of [[1, 1], [28, 28]] as const) { rect(b, x, y, 3, 3, M('gold3')); dot(b, x + 1, y + 1, M('lemon')); }
    for (const [x, y] of [[28, 1], [1, 28]] as const) { rect(b, x, y, 3, 3, M('gold1')); dot(b, x + 1, y + 1, M('gold3')); }
  } else kindMark(b, def.kind, toCss(mix(c[3], M('lemon'), 0.75)));
  return limitColors(b, ICON_COLORS);
}
const toCss = (v: number): string => `#${(v >>> 0).toString(16).padStart(8, '0').slice(0, 6)}`;

export function ultimateIcon(def: UltimateDef): PixelBuf {
  const b = createBuf(32, 32), c = ELEMENT_BACK[def.element];
  glowField(b, c, 15.5, 15.5);
  ultRays(b, def, c);
  drawParts(b, ULTIMATE_RECIPES[def.id] ?? fallback(def.id, effectKinds(def)), ink(c[0]));
  ultFrame(b, def);
  return limitColors(b, ICON_COLORS);
}
/** 카드·궁극 한 장의 색 상한. 융합은 두 계열 바탕과 공통 테·외곽선을 나눠 쓴다 */
const ICON_COLORS = 24;
/** 궁극 바탕의 빛살 */
function ultRays(b: PixelBuf, def: UltimateDef, c: Back): void {
  // 빛살
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x - 15.5, dy = y - 15.5, d = Math.hypot(dx, dy), a = ((Math.atan2(dy, dx) / Math.PI + 1) * 8 + (def.pool === 'runeword' ? 0.5 : 0)) % 2;
      if (d > 7.5 && a < 1) { const i = c.findIndex((v) => ink(v) === getPx(b, x, y)); setPx(b, x, y, ink(c[Math.min(3, i + 1)])); }
    }
}
/** 금테: 공용은 청동, 전장은 금, 룬워드는 금에 푸른 룬 못 */
function ultFrame(b: PixelBuf, def: UltimateDef): void {
  // 금테: 공용은 청동, 전장은 금, 룬워드는 금에 푸른 룬 못
  const [hi, mid, lo, gem] = def.pool === 'common' ? ['#dfb47b', '#945b3f', '#6c3e35', '#dfb47b'] : def.pool === 'arena' ? ['#fcd34f', '#cb701e', '#93401c', '#f46f4d'] : ['#fff2a4', '#efa62d', '#93401c', '#95c9fb'];
  frame(b, hi, lo, '#120b1c');
  rect(b, 2, 2, 28, 1, mid); rect(b, 2, 3, 1, 27, mid); rect(b, 3, 29, 27, 1, '#57201c'); rect(b, 29, 3, 1, 26, '#57201c');
  for (const [x, y] of [[1, 1], [27, 1], [1, 27], [27, 27]] as const) {
    rect(b, x, y, 4, 4, lo); rect(b, x, y, 3, 3, mid); rect(b, x + 1, y + 1, 2, 2, gem); dot(b, x + 1, y + 1, '#fff8e6');
  }
  for (const [x, y] of [[0, 0], [31, 0], [0, 31], [31, 31], [1, 1], [30, 1], [1, 30], [30, 30]]) setPx(b, x, y, x === 1 || x === 30 ? ink('#120b1c') : 0);
}
/** 궁극 바탕만(대비 점검용) */
function ultBackground(def: UltimateDef): PixelBuf {
  const b = createBuf(32, 32), c = ELEMENT_BACK[def.element];
  glowField(b, c, 15.5, 15.5);
  ultRays(b, def, c);
  return b;
}

/**
 * 모티프와 바탕의 명도 차(OKLab L, 0~1). 모티프 픽셀(바탕과 다르고 외곽선이 아닌 곳)의 평균 밝기와,
 * 같은 자리 바탕의 평균 밝기를 견준다. 테 둘레 3칸은 뺀다. 작으면 모티프가 바탕에 묻힌다.
 */
export function motifContrast(full: PixelBuf, back: PixelBuf, edge: number): number {
  let sm = 0, sb = 0, n = 0;
  for (let y = 3; y < 29; y++) for (let x = 3; x < 29; x++) {
    const v = getPx(full, x, y), u = getPx(back, x, y);
    if (v === u || v === edge || v === 0) continue;
    sm += toLch(v).l; sb += toLch(u).l; n++;
  }
  return n ? sm / n - sb / n : 0;
}
/** 카드·궁극 아이콘의 모티프 대비. 시험과 시트 점검에서 쓴다 */
export function iconContrast(reg: { get(id: string): { frames: readonly PixelBuf[] } }, id: string): number {
  const [kind, key] = id.split('/').slice(1);
  if (kind === 'card') { const d = CARD_LIST.find((c) => c.id === key)!; return motifContrast(reg.get(id).frames[0], cardBackground(d), cardEdge(d)); }
  const d = ULTIMATE_LIST.find((u) => u.id === key)!;
  return motifContrast(reg.get(id).frames[0], ultBackground(d), ink(ELEMENT_BACK[d.element][0]));
}

/** 카드 뒷면 바탕 무늬: 계열 기호를 4×4로 줄인 것(1은 무늬, .은 비움) */
const BACK_MARK: Readonly<Record<School, readonly string[]>> = {
  blade: ['...1', '..1.', '.1..', '1...'], splat: ['.11.', '1111', '1111', '.11.'], fire: ['.1..', '.11.', '1111', '.11.'],
  frost: ['1..1', '.11.', '.11.', '1..1'], storm: ['..1.', '.11.', '.11.', '.1..'], vine: ['.1..', '111.', '.1.1', '...1'],
};
/** 카드 뒷면: 계열 기호를 엇갈려 반복한 옅은 무늬(바탕 2단 + 무늬 1단, 디더 없음) + 가운데 60% 크기의 계열 문장 + 무쇠·놋쇠 테 */
function cardBack(s: School): PixelBuf {
  const b = createBuf(32, 32), c = SCHOOL_BACK[s], mark = BACK_MARK[s];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const d = Math.max(Math.abs(x - 15.5), Math.abs(y - 15.5)), row = Math.floor(y / 7), cx = (x + (row % 2) * 3) % 7, cy = y % 7;
    const on = cx < 4 && cy < 4 && mark[cy][cx] === '1';
    setPx(b, x, y, ink(on ? c[2] : d < 9 ? c[1] : c[0]));
  }
  // 가운데 문장 뒤 어두운 원판
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const d = Math.hypot(x - 15.5, y - 15.5); if (d < 12.4) setPx(b, x, y, ink(d < 11.4 ? c[0] : c[3])); }
  const crest = schoolCrest(s, 0.84);
  blit(b, crop(crest, 3, 3, 26, 26), 3, 3);
  // 테: 무쇠 바깥띠 + 놋쇠 안줄 + 네 귀 리벳
  frameRect(b, 0, 0, 32, 32, '#120b1c');
  rect(b, 1, 1, 30, 1, M('steel4')); rect(b, 1, 2, 1, 29, M('steel4')); rect(b, 2, 30, 29, 1, M('steel1')); rect(b, 30, 2, 1, 28, M('steel1'));
  frameRect(b, 2, 2, 28, 28, '#120b1c');
  for (const [x, y] of [[1, 1], [29, 1], [1, 29], [29, 29]] as const) { rect(b, x, y, 2, 2, M('steel3')); dot(b, x, y, M('frost')); }
  for (const [x, y] of [[0, 0], [31, 0], [0, 31], [31, 31]]) setPx(b, x, y, 0);
  return b;
}

export const CARD_LIST: readonly CardDef[] = [...BLADE_CARDS, ...SPLAT_CARDS, ...FIRE_CARDS, ...FROST_CARDS, ...STORM_CARDS, ...VINE_CARDS, ...FUSION_CARDS];
export const ULTIMATE_LIST: readonly UltimateDef[] = [...COMMON_ULTIMATES, ...ARENA_ULTIMATES_A, ...ARENA_ULTIMATES_B, ...RUNEWORD_ULTIMATES];

/** 픽셀이 완전히 같은 그림의 묶음. 비어 있어야 한다(시험에서 쓴다) */
export function duplicateIcons(reg: ArtRegistry, prefixes: readonly string[] = ['icon/card/', 'icon/ultimate/']): string[][] {
  const seen = new Map<string, string[]>();
  for (const p of prefixes) for (const id of reg.ids(p)) { const f = reg.get(id).frames[0], key = `${f.w}x${f.h}:${Array.from(f.data).join(',')}`; seen.set(key, [...(seen.get(key) ?? []), id]); }
  return [...seen.values()].filter((v) => v.length > 1);
}

export function register(reg: ArtRegistry): void {
  for (const d of CARD_LIST) reg.add(`icon/card/${d.id}`, () => cardIcon(d));
  for (const d of ULTIMATE_LIST) reg.add(`icon/ultimate/${d.id}`, () => ultimateIcon(d));
  for (const s of SCHOOLS) reg.add(`icon/cardback/${s}`, () => cardBack(s));
}

/** 조합에서 가장 크게 그리는(같으면 나중에 그리는) 모티프와 배율 */
export function primaryMotif(text: string): { name: string; s: number } {
  const parts = parseRecipe(text), lead = parts.filter((q) => !BACKDROP.has(q.name));
  const p = (lead.length ? lead : parts).reduce((a, b) => (b.s >= a.s ? b : a));
  return { name: p.name, s: p.s };
}
/** 배경 테처럼 깔리는 모티프(휠윈드 고리, 질주 궤적, 바닥 불 등). 주 모티프를 고를 때 뺀다 */
const BACKDROP: ReadonlySet<string> = new Set(['whirl', 'dash', 'swirl', 'ripple', 'frostRing', 'fireGround', 'burstLines']);
/** 이 배율 이상이면 그림의 주인공으로 본다 */
const LEAD = 0.85;
/**
 * 조합표 규칙 점검. errors는 시험에서 실패, warnings는 알림.
 * - 궁극은 모티프 둘 이상을 합성한다(카드와 같은 단독 모티프 금지).
 * - 주인공 크기(0.85배 이상)로 그린 주 모티프는 카드·궁극 통틀어 한 아이콘만 쓴다.
 * - 한 모티프는 주 모티프로 두 번까지만 쓴다(넘치면 실패). 넘치는 것은 효과를 직접 그린다.
 */
export function recipeIssues(): { errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [], lead = new Map<string, string>(), count = new Map<string, string[]>();
  const all = [...Object.entries(CARD_RECIPES), ...Object.entries(ULTIMATE_RECIPES)];
  for (const [id, t] of all) {
    const m = primaryMotif(t);
    if (id.startsWith('ULT_') && parseRecipe(t).length < 2) errors.push(`${id}: 모티프 하나뿐`);
    if (m.s >= LEAD) { if (lead.has(m.name)) errors.push(`${id}: 주인공 ${m.name}를 ${lead.get(m.name)}도 쓴다`); else lead.set(m.name, id); }
    count.set(m.name, [...(count.get(m.name) ?? []), id]);
  }
  for (const [m, ids] of count) if (ids.length > 2) errors.push(`주 모티프 ${m}를 ${ids.length}번 쓴다: ${ids.join(', ')}`);
  return { errors, warnings };
}
