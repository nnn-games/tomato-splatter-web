// 로비의 움직이지 않는 배치: 데이터(LOBBY)를 그릴 목록으로 편다. 바닥에 붙는 것, 앞뒤를 가리는 것, 빛, 둘레 숲.
import { createRng, hashString } from '@/core/rng';
import { PX_PER_STUD } from '@/core/util';
import { LOBBY, type LobbyData } from '@/data/lobby';

const P = PX_PER_STUD;

export type PropKind = 'decor' | 'object' | 'dummy' | 'portal' | 'banner' | 'fence' | 'border';
export interface Prop {
  kind: PropKind;
  /** 그림 id */
  art: string;
  /** 세계 픽셀 */
  x: number;
  y: number;
  flip: boolean;
  /** 흔들리는 나무·덩굴: 프레임을 돌린다 */
  sway: boolean;
  /** 같은 그림끼리 박자가 겹치지 않게 */
  phase: number;
  /** 영웅을 가리면 반투명해진다 */
  occluder: boolean;
  /** 시설 id(강조와 보관함 뚜껑), 포탈 번호, 허수아비 번호 */
  ref: string;
  index: number;
}
export type LightKind = 'lantern' | 'brazier' | 'portal' | 'altar';
export interface Light { kind: LightKind; x: number; y: number; /** 발밑(바닥에 번지는 빛 자리) */ floor: number; /** 세계 픽셀 */ r: number; color: string; phase: number; /** 포탈 빛이면 포탈 번호, 아니면 -1 */ portal: number }
/** 해가 지면 반딧불이 모이는 자리(세계 픽셀) */
export interface Nook { x: number; y: number; spread: number }
export interface LobbyScene {
  /** 바닥에 붙어 사람보다 먼저 그리는 것 */
  flat: Prop[];
  /** 발밑 y로 앞뒤를 정하는 것 */
  standing: Prop[];
  lights: Light[];
  /** 잎이 떨어지는 나무 */
  trees: Prop[];
  /** 불씨가 오르는 화로 */
  braziers: Prop[];
  nooks: Nook[];
  /** 북쪽 지평선(세계 픽셀 y). 이 위로 원경이 보인다 */
  horizon: number;
  /** 바닥 한 장이 덮는 세계 범위(스터드) */
  sheet: { minX: number; maxX: number; minY: number; maxY: number };
}

/** 사람 키보다 낮아 앞뒤를 가리지 않고 바닥에 깔리는 그림 */
const FLAT = new Set(['lobby/platform', 'lobby/stairs', 'lobby/stairs_down', 'lobby/start_disc', 'lobby/splat_old']);
/** 사람을 가릴 만큼 큰 그림 */
const TALL = /lobby\/(statue|stall_|tree|board|greenhouse|well|portal|banner|vine_wall|cart|scarecrow_old|altar|weapon_rack|dummy_)/;
/** 빛의 높이(발밑에서 불꽃까지, 픽셀). 그림의 불꽃 자리를 따른다 */
const FLAME_UP: Readonly<Record<string, number>> = { 'lobby/lantern': 53, 'lobby/brazier': 34 };
const LIGHT_COLOR: Readonly<Record<LightKind, string>> = { lantern: '#ffc860', brazier: '#ff8a3c', portal: '#ffd27a', altar: '#a68bff' };
/** 포탈 소용돌이 빛(구조물 그림의 세 색) */
export const PORTAL_GLOW = ['#ff6a3c', '#ffd15c', '#a8e05a'] as const;
/** 포탈 그림에서 소용돌이 가운데까지(발밑 기준, 픽셀) */
export const PORTAL_EYE = { up: 60, rx: 42, ry: 54 } as const;
/** 바닥 한 장(art/lobby/ground)의 범위 */
const SHEET = { minX: -64, maxX: 64, minY: -72, maxY: 68 } as const;

const phaseOf = (art: string, x: number, y: number): number => (hashString(`${art}|${Math.round(x)}|${Math.round(y)}`) % 1000) / 1000;

function prop(kind: PropKind, art: string, xs: number, ys: number, o: Partial<Pick<Prop, 'flip' | 'sway' | 'ref' | 'index'>> = {}): Prop {
  const x = xs * P, y = ys * P;
  return { kind, art, x, y, flip: o.flip ?? false, sway: o.sway ?? false, phase: phaseOf(art, x, y), occluder: TALL.test(art), ref: o.ref ?? '', index: o.index ?? -1 };
}

/** 둘레 숲: 바닥 한 장 밖과 북쪽 지평선을 따라 나무와 덤불을 세운다. 결정적이다 */
function border(data: LobbyData): Prop[] {
  const out: Prop[] = [], rng = createRng(hashString(data.name) ^ 0x51ed);
  const tooClose = (x: number, y: number, d: number): boolean => out.some((p) => Math.hypot(p.x / P - x, (p.y / P - y) * 1.3) < d);
  // 지평선: 단상 양옆으로 나무줄. 단상 뒤(가운데)는 비워 원경을 보인다
  for (let x = -100; x <= 100; x += 6.5) {
    const xs = x + rng.range(-1.5, 1.5);
    if (Math.abs(xs) < 50) continue;
    out.push(prop('border', 'lobby/tree', xs, SHEET.minY + rng.range(0.5, 4), { sway: true, flip: rng.chance(0.5) }));
  }
  // 동서와 남쪽 바깥
  for (let i = 0; i < 400 && out.length < 90; i++) {
    const side = rng.int(0, 2), x = side === 2 ? rng.range(-100, 100) : (side === 0 ? -1 : 1) * rng.range(SHEET.maxX + 1, 100), y = side === 2 ? rng.range(SHEET.maxY + 1, 92) : rng.range(SHEET.minY + 6, 92);
    const tree = rng.chance(0.62);
    if (tooClose(x, y, tree ? 8 : 5)) continue;
    out.push(prop('border', tree ? 'lobby/tree' : 'lobby/bush', x, y, { sway: true, flip: rng.chance(0.5) }));
  }
  return out;
}

export function buildLobbyScene(data: LobbyData = LOBBY): LobbyScene {
  const flat: Prop[] = [], standing: Prop[] = [], lights: Light[] = [];
  const put = (p: Prop): void => void (FLAT.has(p.art) ? flat : standing).push(p);
  for (const d of data.decor) {
    const p = prop('decor', d.art, d.x, d.y, { flip: d.flip, sway: d.sway });
    put(p);
    if (d.light) {
      const kind: LightKind = d.art === 'lobby/brazier' ? 'brazier' : 'lantern';
      lights.push({ kind, x: p.x, y: p.y - (FLAME_UP[d.art] ?? 40), floor: p.y, r: d.light * P, color: LIGHT_COLOR[kind], phase: p.phase, portal: -1 });
    }
  }
  for (const o of data.objects) {
    if (o.kind === 'dummy') standing.push(prop('dummy', o.art, o.x, o.y, { ref: o.id, index: o.index ?? 0 }));
    else put(prop('object', o.art, o.x, o.y, { ref: o.id }));
    if (o.kind === 'altar') lights.push({ kind: 'altar', x: o.x * P, y: o.y * P - 40, floor: o.y * P, r: 44, color: LIGHT_COLOR.altar, phase: 0.3, portal: -1 });
  }
  for (const p of data.portals) {
    standing.push(prop('portal', p.art, p.x, p.y, { ref: `portal${p.portal}`, index: p.portal }));
    // 깃발은 아치 두 기둥 앞에 한 쌍. 천이 바깥으로 날린다
    for (const s of [-1, 1]) standing.push(prop('banner', p.banner, p.x + s * 7, p.y + 1.5, { flip: s < 0, index: p.portal }));
    lights.push({ kind: 'portal', x: p.x * P, y: p.y * P - PORTAL_EYE.up, floor: p.y * P, r: 92, color: PORTAL_GLOW[p.portal] ?? LIGHT_COLOR.portal, phase: p.portal / 3, portal: p.portal });
  }
  // 울타리: 막는 자리('fence') 그대로 가로 울타리를 잇고 끝에 기둥
  for (const b of data.blockers) {
    if (b.kind !== 'rect' || b.for !== 'fence') continue;
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2;
    for (let x = x0 + 2; x < x1 - 1; x += 4) standing.push(prop('fence', 'lobby/fence_h', x, b.y + 0.5));
    for (const x of [x0, x1]) standing.push(prop('fence', 'lobby/fence_post', x, b.y + 0.5));
  }
  // 훈련장 동서 울타리: 바닥 가장자리를 따라
  const yard = data.floors.find((f) => f.tile === 'training');
  if (yard)
    for (const s of [-1, 1]) {
      const x = yard.x + (s * yard.w) / 2;
      for (let y = yard.y - yard.h / 2 + 3; y < yard.y + yard.h / 2; y += 4) standing.push(prop('fence', 'lobby/fence_v', x, y));
    }
  standing.push(...border(data));
  const trees = standing.filter((p) => p.sway && p.art === 'lobby/tree');
  const braziers = standing.filter((p) => p.art === 'lobby/brazier');
  const nooks: Nook[] = standing
    .filter((p) => p.art === 'lobby/bush' || p.art === 'lobby/tree' || p.art === 'lobby/hay' || p.art === 'lobby/flowerbed' || p.art === 'lobby/well')
    .map((p) => ({ x: p.x, y: p.y - (p.art === 'lobby/tree' ? 24 : 8), spread: p.art === 'lobby/tree' ? 40 : 22 }));
  return { flat, standing, lights, trees, braziers, nooks, horizon: SHEET.minY * P, sheet: SHEET };
}
