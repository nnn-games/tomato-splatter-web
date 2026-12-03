// 다른 그림에서 만드는 아이콘: 버프 · 정예 변형 · 무기 유형(12~24px), 적 얼굴(32/48px, portraits.ts), 전장 미리보기(160×90).
// 적·타일·소품 그림을 레지스트리에서 가져오므로 통합(src/art/index.ts)이 다른 묶음과 함께 등록한다.
import type { BuffSpec, StatId, WeaponClass } from '@/core/contracts';
import { WEAPON_CLASSES } from '@/core/contracts';
import { ARENAS } from '@/data/arenas';
import { BOSSES } from '@/data/bosses';
import { ELITE_MODS } from '@/data/eliteMods';
import { ENEMIES } from '@/data/enemies';
import { ascii, blit, bounds, createBuf, crop, frameRect, ink, M, mix, outline, rampFrom, rect, setPx, type PixelBuf, type Pt } from '../core';
import type { ArtRegistry } from '../registry';
import { kitOf } from '../tiles/kit';

import { twoHanded } from './items';
import { buffIcon, STAT_GLYPH, type StatGlyph } from './small';
import { leaf, tomatoFace } from './motifParts';
import { enemyFace } from './portraits';
import { limitColors, Pen, RAMPS as Q, T } from './pen';

/* ── 버프 ── */

/** BuffSpec.icon에 적힌 이름 → 버프 틀 안의 그림 */
const BUFFS: Readonly<Record<string, StatGlyph>> = {
  thorn: 'thorns', ember: 'fire', frost: 'cold', slash: 'swords', spark: 'spark', bolt: 'light', spore: 'venom', fist: 'fist', momentum: 'speed', brace: 'shield',
  crescent: 'crescent', quake: 'quake', juice: 'juice', boon: 'star',
};
export const BUFF_ICONS: readonly string[] = Object.keys(BUFFS);
/** 버프 → 그림 id. icon이 없으면 첫 능력치, 그것도 없으면 별. */
export function buffIconId(b: Pick<BuffSpec, 'icon' | 'mods'>): string {
  if (b.icon && b.icon in BUFFS) return `icon/buff/${b.icon}`;
  const stat: StatId | undefined = b.mods?.[0]?.stat;
  return stat ? `icon/stat/${stat}` : 'icon/buff/boon';
}

/* ── 정예 변형: 1픽셀 테의 방패 배지(16×16) 안에 10×10 두 색 실루엣 하나. 바탕·테 색은 계열(몸 · 무리와 죽은 뒤 · 공격)마다 다르다.
   버프(둥근 네모 판)와 틀이 갈리도록 위가 평평하고 아래가 뾰족한 방패에, 윗변 가운데 작은 별 징을 단다 ── */

/** 1 밝은 단, 2 어두운 단(변형 색 램프), w 흰빛 */
const ELITE: Readonly<Record<string, string>> = {
  EM_RIND: '........../........../...1111.../.11222211./.12....21./12......21/12......21/22......22/........../..........',
  EM_LANKY: '....11..../...1221.../...1221.../....22..../...2..2.../..2....2../..2....2../.22....22./........../..........',
  EM_KNOT: '........../..111111../.12222221./1221111221/1212..2121/1212..2121/1221111221/.12222221./..222222../..........',
  EM_WAXED: '....1...../...121..../...1221.../..122221../.1w222221./.12222221./.12222222./..122222../...2222.../..........',
  EM_RAGEFUL: '.1..1..1../.12.12.12./..2..2..2./..21.21.21/...2..2..2/...2..2..2/....2..2../........../........../..........',
  EM_FOREMAN: '........../...1111.../..122221../.12222221./.12222221./1111111111/2222222222/........../........../..........',
  EM_WETROOT: '....1...../...121..../...1221.../....22..../....2...../...2.2..../..2..2.2../.2..2...2./........../..........',
  EM_SEEDY: '..11....../.1221...../.1221..11./..22..1221/......1221/...11..22./..1221..../..1221..../...22...../..........',
  EM_FERMENT: '.....11.../....1221../....1221../.11..22.../1221....1./1221...121/.22.....2./...111..../..12221.../...222....',
  EM_MOLDY: '...1111.../.11222211./1222122221/1221222122/.22222222./...1221.../...1221.../...1221.../..222222../..........',
  EM_PEPPERED: '.......2../......2.../.....11.../....1221../...12221../..12221.../.12221..../1222....../22......../..........',
  EM_FROSTBIT: '........../1111111111/2122212221/.12..12.1./.12..12.../..2...2.../..2......./........../........../..........',
  EM_CRACKLE: '.....111../....122.../...122..../..1222222./.....221../....221.../...221..../..22....../.2......../..........',
  EM_THORNRING: '....11..../.1.1221.1./..12..21../.12....21./112....211/.12....21./..12..21../.1.1221.1./....22..../..........',
  EM_WHIRLSEED: '..111111../.12....21./12..111.21/12.12.21.2/12.12..2.2/12..22.2.2/.12....2.2/..2222..2./........../..........',
  EM_CATAPULT: '.......111/......1222/......1222/.....2.22./....2...../...2....../..2......./1111111.../2222222.../..........',
  EM_VINESTEP: '.......11./.....1122./....12222./...12222../..1222.2../..122.2.../...2.2..../..2......./.2......../..........',
  EM_BARKCOAT: '........../.11111111./1212212212/1212212212/1222122122/1212212212/1212212212/1221222122/.22222222./..........',
};
/** 그림이 정해진 정예 변형인가(시험용) */
export const knownElite = (id: string): boolean => id in ELITE;
type EliteFamily = 'body' | 'swarm' | 'attack';
const ELITE_FAMILY = (id: string): EliteFamily => (['EM_RIND', 'EM_LANKY', 'EM_KNOT', 'EM_WAXED', 'EM_RAGEFUL'].includes(id) ? 'body' : ['EM_FOREMAN', 'EM_WETROOT', 'EM_SEEDY', 'EM_FERMENT', 'EM_MOLDY'].includes(id) ? 'swarm' : 'attack');
/** 계열 배지: [테 밝은 단, 테 어두운 단, 속] */
const BADGE: Readonly<Record<EliteFamily, readonly [string, string, string]>> = { body: ['#d6a466', '#8a5a30', '#21160f'], swarm: ['#b596ff', '#5a3aa0', '#170f26'], attack: ['#f4605a', '#97142e', '#200a14'] };
/** 공통 배지: 방패 판(x 1~14, y 2~14). 위 두 귀만 1픽셀 깎고, 아래 3분의 1에서 끝이 한 점으로 모인다. 1픽셀 테(위·왼쪽 밝다)와 어두운 속, 윗변 가운데 별 징 */
function eliteBadge(fam: EliteFamily): PixelBuf {
  const b = createBuf(16, 16), [hi, lo, fill] = BADGE[fam].map((c) => ink(c));
  // 줄마다 방패 폭의 반(가운데 8 기준). 9줄까지 곧고, 그 아래로 좁아져 14줄에서 끝난다
  const half = (y: number): number => (y <= 9 ? 6.5 : 6.5 * Math.max(0, (14.6 - y) / 5.6) ** 0.85);
  const inside = (x: number, y: number): boolean => y >= 2 && y <= 14 && Math.abs(x + 0.5 - 8) <= half(y) + 0.01 && !(y === 2 && (x === 1 || x === 14));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (!inside(x, y)) continue;
    const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
    setPx(b, x, y, rim ? (y === 2 || (x < 8 && y < 11) ? hi : lo) : fill);
  }
  // 별 징: 윗변 가운데 마름모(가운데 두 점은 흰빛)
  for (const [x, y, c] of [[7, 1, hi], [8, 1, hi], [6, 2, hi], [9, 2, hi], [7, 2, M('cream')], [8, 2, M('cream')], [7, 3, hi], [8, 3, hi]] as const) setPx(b, x, y, c);
  return b;
}
function eliteIcon(id: string, color: string): PixelBuf {
  const art = ELITE[id] ?? ELITE.EM_RAGEFUL, ramp = rampFrom(color), b = eliteBadge(ELITE_FAMILY(id));
  const pic = ascii(art.split('/'), { 1: ramp[4], 2: ramp[2], w: M('cream') });
  blit(b, pic, 3, 3);
  return outline(b);
}

/* ── 무기 유형 ── */

const CLASS_SHAPE: Readonly<Record<WeaponClass, string>> = { sword1h: 'sword_b', sword2h: 'great_b', axe1h: 'axe_b', axe2h: 'gaxe_b', mace1h: 'mace_b', mace2h: 'maul_b' };
/** 모르는 무기 모양이 왔을 때 쓸 유형별 기본 모양 */
export const classShape = (cls: WeaponClass): string => CLASS_SHAPE[cls];

/** 양손 표식: 오른쪽 아래 먹 바탕 금 숫자 2 */
const TWO = ['kkkkk', 'kyyyk', 'kkkyk', 'kyyyk', 'kykkk', 'kyyyk', 'kkkkk'];
/**
 * 무기 유형 아이콘은 손으로 그린다(세운 무기를 45도 눕힘, 머리가 오른쪽 위).
 * 한손: 짧은 자루에 손잡이 감개 하나, 칸 가운데 18칸 안. 양손: 칸 대각선을 끝까지 쓰는 긴 자루에 금 고리로 나뉜 감개 둘,
 * 머리는 1.5배(양날 도끼 · 큰 망치 머리 · 넓은 가드의 긴 날).
 */
/** 손잡이 감개: 어두운 가죽에 비스듬한 밝은 줄(감은 끈) */
function wrap(p: Pen, y0: number, len: number, w: number): void {
  p.tone(p.box(-w / 2 - 0.3, y0, w + 0.6, len), Q.clothRed, T.SHADE);
  p.tone(p.box(-w / 2 - 0.3, y0, w * 0.45, len), Q.clothRed, T.BASE);
  for (let y = y0 + 1; y < y0 + len - 0.6; y += 2) p.tone(p.box(-w / 2 - 0.3, y, w + 0.6, 0.8), Q.clothRed, T.DEEP);
}
const ring = (p: Pen, y: number, w: number): void => { p.tone(p.box(-w / 2 - 0.6, y, w + 1.2, 1.6), Q.gold, T.LIGHT); };
const CLASS_DRAW: Readonly<Record<WeaponClass, (p: Pen) => void>> = {
  // 한손검: 짧은 날, 좁은 가드, 감개 하나
  sword1h: (p) => {
    p.fill(p.poly([[0, -10.4], [1.8, -8.2], [1.8, 3], [-1.8, 3], [-1.8, -8.2]]), Q.iron, { w: 1.4, gloss: 1 });
    p.tone(p.box(-0.5, -8, 0.9, 10), Q.iron, T.SHINE);
    p.fill(p.box(-3.8, 3, 7.6, 1.9, 0.6), Q.gold, { w: 1, gloss: 1 });
    wrap(p, 4.9, 4, 2);
    p.ball(0, 10.2, 1.5, 1.5, Q.gold, { gloss: 1 });
  },
  // 양손검: 칸 끝까지 닿는 넓은 날과 홈, 가드 끝이 둥글고, 금 고리로 나뉜 감개 둘
  sword2h: (p) => {
    p.fill(p.poly([[0, -15.4], [2.8, -12.4], [2.8, 0.8], [-2.8, 0.8], [-2.8, -12.4]]), Q.iron, { w: 1.8, gloss: 1 });
    p.tone(p.box(-0.45, -12, 0.9, 12.2), Q.iron, T.SHADE);
    p.tone(p.box(-1.4, -12, 0.8, 12.2), Q.iron, T.SHINE);
    p.fill(p.poly([[-4.6, 0.6], [4.6, 0.6], [4, 2.6], [-4, 2.6]]), Q.gold, { w: 1, gloss: 1 });
    for (const x of [-4.8, 4.8]) p.ball(x, 1.6, 1.2, 1.2, Q.gold, { gloss: 1 });
    wrap(p, 2.8, 4, 2.4); ring(p, 6.8, 2.4); wrap(p, 8.1, 4, 2.4);
    p.ball(0, 13.8, 1.9, 1.9, Q.gold, { gloss: 1 });
  },
  // 한손도끼: 짧은 자루 위 외날
  axe1h: (p) => {
    p.fill(p.box(-0.95, -9.4, 1.9, 18, 0.6), Q.wood, { w: 0.9 });
    wrap(p, 4.4, 4.2, 2.2);
    p.fill(p.curve([[-0.6, -9.6], [-3.6, -11], [-6.8, -11.4], [-6.4, -6.6], [-6.6, -2.6], [-3.6, -3.8], [-0.6, -5.2]], 3), Q.iron, { w: 1.4, gloss: 1 });
    p.tone(p.path([[-6.2, -10.4], [-6, -6.6], [-6.2, -3.4]], 0.9), Q.iron, T.SHINE);
    p.fill(p.poly([[0.8, -9], [2.8, -7.6], [0.8, -6]]), Q.iron, { w: 0.8 });
  },
  // 양손도끼: 긴 자루 위 양날, 감개 둘
  axe2h: (p) => {
    p.fill(p.box(-1.3, -14, 2.6, 27.6, 0.8), Q.wood, { w: 1 });
    for (const f of [-1, 1]) {
      p.fill(p.curve([[f * 0.8, -14.6], [f * 4.2, -16.2], [f * 7.6, -16.4], [f * 7, -11], [f * 7.4, -5.6], [f * 4.2, -6.8], [f * 0.8, -8.4]], 3), Q.iron, { w: 1.6, gloss: 1 });
      p.tone(p.path([[f * 7, -15.4], [f * 6.6, -11], [f * 6.8, -6.6]], 1), Q.iron, T.SHINE);
    }
    p.fill(p.box(-1.8, -13.4, 3.6, 4.4, 0.6), Q.gold, { w: 0.8, gloss: 1 });
    wrap(p, 0.6, 4.2, 2.8); ring(p, 4.8, 2.8); wrap(p, 6.1, 4.2, 2.8);
    p.ball(0, 12.8, 1.8, 1.8, Q.gold, { gloss: 1 });
  },
  // 한손둔기: 짧은 자루에 날개 달린 둥근 머리
  mace1h: (p) => {
    p.fill(p.box(-0.95, -6, 1.9, 15, 0.6), Q.wood, { w: 0.9 });
    wrap(p, 4.4, 4.2, 2.2);
    for (const a of [0, 90, 180, 270]) { const q = p.sub(0, -8.4, 1, a); q.fill(q.poly([[-1.3, -2.4], [0, -4.8], [1.3, -2.4]]), Q.iron, { w: 0.8 }); }
    p.ball(0, -8.4, 3.2, 3.2, Q.iron, { gloss: 1 });
    p.ball(0, 10.2, 1.3, 1.3, Q.gold, { gloss: 1 });
  },
  // 양손둔기: 긴 자루 위 큰 네모 망치 머리(쇠 띠 두 줄), 감개 둘
  mace2h: (p) => {
    p.fill(p.box(-1.3, -10, 2.6, 23.6, 0.8), Q.wood, { w: 1 });
    p.fill(p.box(-6.8, -16, 13.6, 7.6, 1.2), Q.iron, { w: 1.8, gloss: 1 });
    for (const x of [-6.8, 4.6]) p.fill(p.box(x, -16.6, 2.2, 8.8, 0.6), Q.darkIron, { w: 0.8 });
    ring(p, -8.6, 2.6);
    wrap(p, 0.6, 4.2, 2.8); ring(p, 4.8, 2.8); wrap(p, 6.1, 4.2, 2.8);
    p.ball(0, 12.8, 1.8, 1.8, Q.gold, { gloss: 1 });
  },
};
function classIcon(c: WeaponClass): PixelBuf {
  const two = twoHanded(CLASS_SHAPE[c]);
  // 양손은 24칸 대각선을 끝까지, 한손은 가운데 18칸 안. 칸 테두리에 닿지 않을 때까지 줄여 그린다
  let b = createBuf(24, 24);
  for (let s = two ? 1 : 0.8; s > 0.4; s -= 0.02) {
    b = createBuf(24, 24);
    CLASS_DRAW[c](new Pen(b, { x: 12, y: 12, s, rot: 45 }));
    outline(b);
    const box = bounds(b)!, lim = two ? 22 : 16;
    if (box.x >= 1 && box.y >= 1 && box.x + box.w <= 23 && box.y + box.h <= 23 && Math.max(box.w, box.h) <= lim) break;
  }
  if (!two) return b;
  // 표식 둘레 한 칸을 비워 무기와 떼어 놓는다
  for (let y = 15; y < 24; y++) for (let x = 17; x < 24; x++) setPx(b, x, y, 0);
  blit(b, ascii(TWO, { k: M('ink'), y: M('gold4') }), 18, 16);
  return b;
}

/* ── 전장 미리보기 ── */

/** 모든 전장에 공통으로 거는 토마토 문장 깃발(세로 천 + 갈라진 끝) */
function tomatoBanner(out: PixelBuf, x: number, y: number, h = 22): void {
  const b = createBuf(14, h + 6), p = new Pen(b, { x: 7, y: 0 });
  p.fill(p.poly([[-5, 2], [5, 2], [5, h], [0, h - 3.6], [-5, h]]), Q.clothRed, { w: 2, bias: -0.06 });
  p.tone(p.box(-5, 2, 10, 1.4), Q.gold, T.LIGHT); p.fill(p.box(-6.4, 0.4, 12.8, 2), Q.wood, { w: 1 });
  tomatoFace(p, Q.tomato, 0, h * 0.42, 3.6);
  outline(b); blit(out, b, x - 7, y);
}
/** 벽 위에서 늘어진 덩굴 한 줄기 */
function hangingVine(out: PixelBuf, x: number, y: number, len: number, flip = 1): void {
  const b = createBuf(16, len + 6), p = new Pen(b, { x: 8, y: 0 });
  p.fill(p.stroke([[0, 0], [flip * 3, len * 0.35], [-flip * 2, len * 0.7], [flip, len]], 1.6, 1), Q.vine, { w: 1 });
  for (let k = 1; k < 4; k++) { const t = k / 4, sx = k % 2 ? 1 : -1; leaf(p, Q.leaf, sx * 0.5, len * t, sx * 4.6, len * t + 2.4, 2); }
  outline(b); blit(out, b, x - 8, y);
}
type Layout = 'altar' | 'corridor' | 'ring';
/** 전장마다 구도 셋 중 하나: 정면 제단 · 비스듬한 통로 · 내려다보는 원형 */
const LAYOUT = (order: number): Layout => (['altar', 'corridor', 'ring'] as const)[order % 3];

/** 북쪽 벽·바닥·상징·소품에 깃발과 덩굴을 얹은 작은 풍경(160×90). 아레나 램프 48색 안으로 줄인다 */
function arenaThumb(reg: ArtRegistry, set: string, layout: Layout): PixelBuf {
  const W = 160, H = 90, out = createBuf(W, H), kit = kitOf(set);
  const art = (id: string): PixelBuf => reg.get(id).frames[0];
  const stand = (id: string, x: number, y: number): void => { if (!reg.has(id)) return; const s = reg.get(id); blit(out, s.frames[0], x - s.ax, y - s.ay); };
  const props = kit.props.slice(1).filter((p) => reg.has(`prop/${p}`)).sort((p, q) => art(`prop/${q}`).h - art(`prop/${p}`).h);
  const em = art(`prop/${kit.props[0]}`);
  if (layout === 'altar') {
    // 정면 제단: 벽이 화면 위 40%, 가운데 상징을 계단 위에 세우고 왼쪽에 깃발, 오른쪽에 덩굴
    const horizon = 38;
    for (let i = 0; i < 3; i++) blit(out, art(`tile/${set}/floor_${i}`), i * 64 - 16, horizon);
    for (let i = 0; i < 5; i++) { const w = art(`tile/${set}/wall_${[0, 1, 2, 1, 0][i]}`); blit(out, w, i * 32, horizon - w.h); }
    for (let x = 0; x < W; x += 16) blit(out, art(`tile/${set}/edge_n`), x, horizon);
    for (const [dx, dy] of [[-22, 4], [-14, 0]] as const) { const st = createBuf(-dx * 2 + 2, 5, kit.void); rect(st, 1, 0, -dx * 2, 1, kit.fog); blit(out, st, W / 2 + dx - 1, horizon + 26 + dy); }
    blit(out, em, W / 2 - em.w / 2, horizon + 30 - em.h / 2);
    tomatoBanner(out, 36, horizon - 34); hangingVine(out, 122, horizon - 34, 26, -1); hangingVine(out, 18, horizon - 32, 16);
    stand(`prop/torch_${set}`, 58, horizon + 3);
    if (props[0]) stand(`prop/${props[0]}`, W - 22, horizon + 16);
    if (props[1]) stand(`prop/${props[1]}`, 18, H - 2);
  } else if (layout === 'corridor') {
    // 비스듬한 통로: 벽이 왼쪽 위에서 오른쪽 아래로 계단처럼 내려가고, 소품이 길을 따라 늘어선다
    for (let i = 0; i < 4; i++) blit(out, art(`tile/${set}/floor_${(i + 3) % 8}`), i * 48 - 8, 18);
    for (let i = 0; i < 4; i++) blit(out, art(`tile/${set}/floor_${(i + 1) % 8}`), i * 48 - 24, 56);
    for (let i = 0; i < 6; i++) {
      const w = art(`tile/${set}/wall_${i % 4}`), x = i * 22 - 8, top = 2 + i * 6;
      blit(out, w, x, top - w.h + 24);
      for (let k = 0; k < 2; k++) blit(out, art(`tile/${set}/edge_n`), x + k * 16, top + 24);
    }
    blit(out, em, W - 6 - em.w / 2, H - 14 - em.h / 2);
    tomatoBanner(out, 30, 0, 18); hangingVine(out, 74, 10, 20, -1);
    if (props[0]) stand(`prop/${props[0]}`, 26, H - 2);
    if (props[1]) stand(`prop/${props[1]}`, 70, H - 6);
    if (props[2]) stand(`prop/${props[2]}`, W - 14, 46);
    stand(`prop/torch_${set}`, 104, 48);
  } else {
    // 내려다보는 원형: 바닥이 화면 대부분, 가운데 원형 단과 둘레 소품, 위에 얇은 벽과 깃발
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) blit(out, art(`tile/${set}/floor_${(i + j * 3) % 8}`), i * 64 - 16, 14 + j * 64);
    for (let i = 0; i < 5; i++) { const w = art(`tile/${set}/wall_${(i + 2) % 4}`); blit(out, crop(w, 0, Math.max(0, w.h - 16), 32, 16), i * 32, 0); }
    for (let x = 0; x < W; x += 16) blit(out, art(`tile/${set}/edge_n`), x, 14);
    const ring = createBuf(W, H), pr = new Pen(ring, { x: W / 2, y: 54 });
    pr.tone(pr.ring(0, 0, 26, 30, 0.5), Q.darkStone, T.SHADE); pr.tone(pr.ring(0, 0, 28.4, 30, 0.5), Q.darkStone, T.BASE);
    for (let a = 0; a < 360; a += 45) { const q = polarPt(a, 28, 0.5); pr.tone(pr.box(q[0] - 1, q[1] - 1, 2, 2), Q.gold, T.BASE); }
    blit(out, ring, 0, 0);
    const floorMark = art(`tile/${set}/emblem`);
    blit(out, floorMark, W / 2 - floorMark.w / 2, 54 - floorMark.h / 2);
    tomatoBanner(out, 24, 2, 16); tomatoBanner(out, W - 24, 2, 16); hangingVine(out, W / 2 + 30, 6, 14);
    if (props[0]) stand(`prop/${props[0]}`, 22, H - 4);
    if (props[1]) stand(`prop/${props[1]}`, W - 20, H - 6);
    if (props[2]) stand(`prop/${props[2]}`, W - 34, 40);
  }
  // 안개와 아래쪽 그늘(3단), 1픽셀 테
  const fog = ink(kit.fog);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; if (out.data[i + 3] === 0) continue;
    const v = Math.max(0, (Math.abs(x - W / 2) / (W / 2)) ** 3 * 0.35 + (y > H - 14 ? ((y - H + 14) / 14) * 0.3 : 0));
    if (v < 0.06) continue;
    const c = mix(((out.data[i] << 24) | (out.data[i + 1] << 16) | (out.data[i + 2] << 8) | 255) >>> 0, fog, Math.round(v * 3) / 6);
    out.data[i] = c >>> 24; out.data[i + 1] = (c >>> 16) & 255; out.data[i + 2] = (c >>> 8) & 255; out.data[i + 3] = 255;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (out.data[i + 3] < 255) rect(out, x, y, 1, 1, kit.void); }
  frameRect(out, 0, 0, W, H, M('ink'));
  return limitColors(out, 48);
}
const polarPt = (a: number, r: number, sy = 1): Pt => [Math.cos((a * Math.PI) / 180) * r, Math.sin((a * Math.PI) / 180) * r * sy];

export function registerExtras(reg: ArtRegistry): void {
  for (const [k, v] of Object.entries(BUFFS)) reg.add(`icon/buff/${k}`, () => buffIcon(v));
  for (const e of ELITE_MODS) reg.add(`icon/elite/${e.id}`, () => eliteIcon(e.id, e.color));
  for (const c of WEAPON_CLASSES) reg.add(`icon/class/${c}`, () => classIcon(c));
  for (const e of ENEMIES) reg.add(`icon/enemy/${e.id}`, () => enemyFace(reg, e.id, false));
  for (const e of BOSSES) reg.add(`icon/enemy/${e.id}`, () => enemyFace(reg, e.id, true));
  for (const a of ARENAS) reg.add(`icon/arena/${a.id}`, () => arenaThumb(reg, a.tileset, LAYOUT(a.order)));
}
export { STAT_GLYPH };
