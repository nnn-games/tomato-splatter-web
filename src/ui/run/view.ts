// 판 화면에서 영웅과 보스가 화면 어디에 그려지는지 CSS 픽셀로 어림한다. 안내 쪽지·보스 대사·강조 상자가 둘의 머리를 덮지 않게 자리를 고르는 데 쓴다(DOM 없음).
// 렌더 카메라를 받으면 그 자리를 그대로 쓰고, 없으면 render/camera.ts·renderer.ts와 같은 식으로 카메라 가운데를 다시 셈한다(따라가는 지연·흔들림은 뺀다).
import type { World } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';

export interface ScreenBox { x: number; y: number; w: number; h: number }
/** 렌더 카메라의 읽기 쪽. screenToWorld는 캔버스(화면) 왼쪽 위 기준 CSS 픽셀을 받는다 */
export interface ViewCamera { screenToWorld(px: number, py: number): { x: number; y: number } }
export interface ScreenActors {
  /** 영웅의 그림 상자(발이 아래 변 근처, 머리와 든 무기까지) */
  hero: ScreenBox;
  /** 살아 있는 보스의 그림 상자. 없으면 null */
  boss: ScreenBox | null;
  /** 1스터드의 CSS 픽셀 */
  stud: number;
}
export interface ViewInput {
  w: number; h: number; dpr: number;
  /** 보스 등장 연출(카메라가 보스 쪽을 잠깐 본다) */
  intro?: boolean;
  camera?: ViewCamera | null;
}

// render 쪽과 맞춘 값(renderer.ts BASE_HEIGHT·MIN_VIEW_W, camera.ts LOOK_SHARE×조준 거리·BOSS_PULL·WALL_MARGIN, events.ts bossIntro 무게)
const BASE_HEIGHT = 270;
const MIN_VIEW_W = 240;
const LOOK = 2.2;
const BOSS_PULL = 0.32;
const WALL = 3;
const INTRO_WEIGHT = 0.85;
/** 영웅 그림: 발 기준 위로 4.6스터드(머리·든 무기), 옆으로 1.8스터드 */
const HERO = { up: 4.6, down: 0.6, half: 1.8 };
/** 보스 그림: 반지름 배수. 큰 머리 장식과 팔·무기까지 */
const BOSS = { up: 4.3, down: 0.6, half: 2.4 };

/** 렌더러와 같은 정수 배율과 내부 버퍼 크기 */
export function viewScale(w: number, h: number, dprIn: number): { zoom: number; viewW: number; viewH: number; dpr: number } {
  const dpr = Math.max(1, Math.min(4, dprIn || 1));
  const devW = Math.max(1, Math.round(w * dpr)), devH = Math.max(1, Math.round(h * dpr));
  const zoom = Math.max(1, Math.floor(Math.min(devH / BASE_HEIGHT, devW / MIN_VIEW_W)));
  return { zoom, viewW: Math.ceil(devW / zoom), viewH: Math.ceil(devH / zoom), dpr };
}

export function screenActors(world: World, input: ViewInput): ScreenActors {
  const hero = world.hero;
  const boss = world.bossId !== null ? world.enemies.find((e) => e.id === world.bossId && e.hp > 0) ?? null : null;
  let toX: (wx: number) => number, toY: (wy: number) => number, stud: number;
  const cam = input.camera;
  if (cam) {
    const o = cam.screenToWorld(0, 0), u = cam.screenToWorld(100, 100);
    const sx = 100 / Math.max(1e-6, u.x - o.x), sy = 100 / Math.max(1e-6, u.y - o.y);
    stud = sx;
    toX = (wx) => (wx - o.x) * sx;
    toY = (wy) => (wy - o.y) * sy;
  } else {
    const { zoom, viewW, viewH, dpr } = viewScale(input.w, input.h, input.dpr);
    let cx = hero.x + Math.cos(hero.face) * LOOK, cy = hero.y + Math.sin(hero.face) * LOOK;
    if (boss) {
      const spanX = (viewW / PX_PER_STUD) * 0.42, spanY = (viewH / PX_PER_STUD) * 0.42;
      if (Math.abs(boss.x - hero.x) < spanX * 2 && Math.abs(boss.y - hero.y) < spanY * 2) {
        cx += (boss.x - hero.x) * BOSS_PULL;
        cy += (boss.y - hero.y) * BOSS_PULL;
      }
      if (input.intro) {
        cx += (boss.x - cx) * INTRO_WEIGHT;
        cy += (boss.y - cy) * INTRO_WEIGHT;
      }
    }
    // 벽 경계(camera.ts setBounds·clampToWalls)
    const half = world.halfSize, hw = viewW / PX_PER_STUD / 2, hh = viewH / PX_PER_STUD / 2;
    const minX = -half - WALL, maxX = half + WALL, minY = -half - WALL - 4, maxY = half + WALL;
    cx = minX + hw < maxX - hw ? Math.min(maxX - hw, Math.max(minX + hw, cx)) : (minX + maxX) / 2;
    cy = minY + hh < maxY - hh ? Math.min(maxY - hh, Math.max(minY + hh, cy)) : (minY + maxY) / 2;
    const ox = Math.round(cx * PX_PER_STUD - viewW / 2), oy = Math.round(cy * PX_PER_STUD - viewH / 2);
    const k = zoom / dpr;
    stud = PX_PER_STUD * k;
    toX = (wx) => (wx * PX_PER_STUD - ox) * k;
    toY = (wy) => (wy * PX_PER_STUD - oy) * k;
  }
  const box = (x: number, y: number, up: number, down: number, half: number): ScreenBox => {
    const left = toX(x - half), top = toY(y - up);
    return { x: left, y: top, w: toX(x + half) - left, h: toY(y + down) - top };
  };
  return {
    hero: box(hero.x, hero.y, HERO.up, HERO.down, HERO.half),
    boss: boss ? box(boss.x, boss.y, boss.radius * BOSS.up, boss.radius * BOSS.down, boss.radius * BOSS.half) : null,
    stud,
  };
}

/** 두 상자가 겹치는 넓이(pad만큼 넉넉히) */
export function overlapArea(a: ScreenBox, b: ScreenBox, pad = 0): number {
  const w = Math.min(a.x + a.w + pad, b.x + b.w) - Math.max(a.x - pad, b.x);
  const h = Math.min(a.y + a.h + pad, b.y + b.h) - Math.max(a.y - pad, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

export type TutSlot = 'top' | 'mid' | 'low' | 'bottom' | 'side';
/** 영웅을 덮는 것은 보스를 덮는 것보다 몇 배 나쁘게 친다(모두 겹칠 때 영웅을 먼저 비운다) */
const HERO_WEIGHT = 4;
/** 터치 단추를 덮는 것(누르기를 가로챈다). 보스보다 나쁘고 영웅보다 덜하다 */
const KEY_WEIGHT = 2;
/**
 * 안내 쪽지 자리를 고른다. 자리마다 쪽지가 놓일 상자(cands)를 받아, 영웅·보스 상자와 겹치지 않는 첫 자리를 고른다.
 * avoid의 첫 상자는 영웅이다. pad는 영웅·보스와 둘 틈이다. keys는 덮지 말아야 할 단추(틈 없이 본다).
 * 지금 자리(current)가 비어 있으면 그대로 둔다(자주 옮겨 다니지 않게). 모두 겹치면 가장 덜 겹치는 자리다.
 */
export function pickSlot(cands: readonly { slot: TutSlot; box: ScreenBox }[], avoid: readonly ScreenBox[], current: TutSlot | null, pad = 6, keys: readonly ScreenBox[] = []): TutSlot | null {
  if (cands.length === 0) return null;
  const cost = (b: ScreenBox): number =>
    avoid.reduce((s, a, i) => s + overlapArea(b, a, pad) * (i === 0 ? HERO_WEIGHT : 1), 0) + keys.reduce((s, k) => s + overlapArea(b, k) * KEY_WEIGHT, 0);
  const now = current ? cands.find((c) => c.slot === current) : undefined;
  if (now && cost(now.box) === 0) return now.slot;
  let best = cands[0], bestCost = Infinity;
  for (const c of cands) {
    const v = cost(c.box);
    if (v === 0) return c.slot;
    if (v < bestCost) { best = c; bestCost = v; }
  }
  return best.slot;
}
