// 전장 카메라: 조준 쪽 미리보기, 보스 연출, 흔들림(설정 배율), 벽 경계, 정수 픽셀 스냅. DOM 없이 계산만 한다.
import type { Vec } from '@/core/contracts';
import { clamp, PX_PER_STUD } from '@/core/util';

/** 조준점 쪽으로 미리 보는 비율과 상한(스터드) */
const LOOK_SHARE = 0.22;
const LOOK_MAX = 3.2;
/** 따라가는 빠르기(초당 남은 거리의 몫). 높을수록 단단하다 */
const FOLLOW = 9;
/** 보스를 함께 담을 때 보스 쪽으로 끌리는 비율 */
const BOSS_PULL = 0.32;
/** 흔들림: 트라우마가 초당 줄어드는 양과 최대 진폭(px) */
const TRAUMA_DECAY = 1.6;
const SHAKE_MAX_PX = 7;
const KICK_DECAY = 14;
/** 벽 밖으로 보여 줄 여유(스터드) */
const WALL_MARGIN = 3;
/** 큰 보스를 보스 막대 아래로 내리려고 카메라를 북쪽으로 옮기는 상한(스터드)과, 그때도 영웅 발밑 아래로 남길 화면 몫 */
const CEILING_SHIFT = 3.5;
const CEILING_HERO_ROOM = 0.3;

/** 영웅 그림의 보이는 키(내부 픽셀, 머리 끝~발끝) */
export const HERO_PX = 34;
/** 터치·작은 화면에서 영웅이 차지할 화면 높이 몫 */
export const COMPACT_HERO_SHARE = { lo: 0.1, hi: 0.12 } as const;
/** 터치·작은 화면에서 남기는 내부 가로 픽셀(16스터드) */
export const COMPACT_MIN_W = 128;

/**
 * 기기 픽셀 크기에서 정수 배율을 고른다. 넓은 화면은 세로 baseH를 넘지 않는 가장 큰 배율(가로 minW 보장).
 * compact(터치·작은 화면)는 영웅이 화면 높이의 10~12%가 되는 배율을 고른다. 그 안에 드는 배율이 여럿이면 시야가 넓은 쪽,
 * 하나도 없으면 띠에 가장 가까운 쪽이다(정수 배율만 써서 점 크기가 고르게 남는다). 가로는 COMPACT_MIN_W를 남긴다.
 */
export function viewZoom(devW: number, devH: number, compact: boolean, baseH = 270, minW = 240): number {
  const wide = Math.max(1, Math.floor(Math.min(devH / baseH, devW / minW)));
  if (!compact) return wide;
  const { lo, hi } = COMPACT_HERO_SHARE;
  const zMax = Math.max(1, Math.floor(devW / COMPACT_MIN_W));
  let best = 1;
  let bestScore = Infinity;
  for (let z = 1; z <= zMax; z++) {
    const share = HERO_PX / Math.ceil(devH / z);
    // 띠 안: 음수(시야가 넓을수록 작다). 띠 밖: 가까운 끝까지의 로그 거리
    const score = share >= lo && share <= hi ? -1 + (share - lo) : Math.abs(Math.log(share / (share < lo ? lo : hi)));
    if (score < bestScore) {
      bestScore = score;
      best = z;
    }
  }
  return best;
}

export interface CameraFocus { x: number; y: number; /** 0~1. 1이면 그 자리로 완전히 옮긴다 */ weight: number }

export class RunCamera {
  /** 보는 가운데(스터드). 흔들림을 뺀 값 */
  x = 0;
  y = 0;
  /** 화면 픽셀 배율(기기 픽셀 / 내부 픽셀) */
  zoom = 1;
  /** 내부 버퍼 크기(px) */
  viewW = 480;
  viewH = 270;
  /** 기기 픽셀 비율. screenToWorld가 CSS 픽셀을 받기 때문이다 */
  dpr = 1;
  /** 이번 프레임에 그릴 왼쪽 위 세계 픽셀(정수) */
  originX = 0;
  originY = 0;
  private trauma = 0;
  private kickX = 0;
  private kickY = 0;
  private shakeT = 0;
  private focus: CameraFocus | null = null;
  private focusLeft = 0;
  private focusTotal = 0;
  /** 보여도 되는 세계 영역(스터드). 없으면 경계 없음 */
  private rect: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
  /**
   * 화면 위쪽 가림(보스 막대): 세계 y(스터드)를 화면 위에서 px(내부 픽셀) 아래에 두고 싶다. 장면이 프레임마다 채우고, 없으면 null.
   * 카메라는 북쪽으로 CEILING_SHIFT 스터드까지만, 영웅이 화면 아래 CEILING_HERO_ROOM 몫 안으로 밀리지 않는 데까지만 옮긴다.
   */
  ceiling: { y: number; px: number } | null = null;

  /** 전장: 반폭 half의 정사각. 북쪽 벽은 높게 서 있으므로 위쪽 여유를 더 준다 */
  setBounds(half: number): void {
    this.rect = half > 0 ? { minX: -half - WALL_MARGIN, maxX: half + WALL_MARGIN, minY: -half - WALL_MARGIN - 4, maxY: half + WALL_MARGIN } : null;
  }
  /** 임의의 사각(로비) */
  setRect(minX: number, maxX: number, minY: number, maxY: number): void {
    this.rect = { minX, maxX, minY, maxY };
  }
  /** 다음 프레임에 그 자리로 바로 옮긴다 */
  snap(x: number, y: number): void {
    this.x = x;
    this.y = y;
    this.trauma = 0;
    this.kickX = 0;
    this.kickY = 0;
    this.focus = null;
    this.focusLeft = 0;
  }
  /** amount 0~1을 더한다. 흔들림 세기는 트라우마의 제곱이다 */
  addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + Math.max(0, amount));
  }
  /** 한 방향으로 툭 미는 반동(px) */
  kick(angle: number, px: number): void {
    this.kickX += Math.cos(angle) * px;
    this.kickY += Math.sin(angle) * px;
  }
  /** seconds 동안 그 자리를 본다(보스 등장·보스 처치) */
  hold(focus: CameraFocus, seconds: number): void {
    this.focus = { ...focus };
    this.focusLeft = seconds;
    this.focusTotal = seconds;
  }
  get holding(): boolean {
    return this.focusLeft > 0;
  }

  /**
   * 한 프레임 움직인다. hero는 영웅 자리, aim은 조준점, boss는 함께 담을 보스(없으면 null).
   * shakeScale은 설정의 흔들림 배율(0이면 흔들리지 않는다).
   */
  update(dt: number, hero: Vec, aim: Vec | null, boss: Vec | null, shakeScale: number): void {
    let tx = hero.x;
    let ty = hero.y;
    if (aim) {
      const dx = aim.x - hero.x;
      const dy = aim.y - hero.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001) {
        const k = Math.min(LOOK_MAX, d * LOOK_SHARE) / d;
        tx += dx * k;
        ty += dy * k;
      }
    }
    if (boss) {
      // 둘이 한 화면에 들어갈 때만 보스 쪽으로 끌린다
      const spanX = (this.viewW / PX_PER_STUD) * 0.42;
      const spanY = (this.viewH / PX_PER_STUD) * 0.42;
      if (Math.abs(boss.x - hero.x) < spanX * 2 && Math.abs(boss.y - hero.y) < spanY * 2) {
        tx += (boss.x - hero.x) * BOSS_PULL;
        ty += (boss.y - hero.y) * BOSS_PULL;
      }
    }
    if (this.focus && this.focusLeft > 0) {
      this.focusLeft -= dt;
      // 들어갈 때 빠르게, 끝에서 부드럽게 돌아온다
      const p = 1 - this.focusLeft / Math.max(0.001, this.focusTotal);
      const w = this.focus.weight * (p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2);
      tx += (this.focus.x - tx) * w;
      ty += (this.focus.y - ty) * w;
      if (this.focusLeft <= 0) this.focus = null;
    }
    const c = this.ceiling;
    if (c) {
      const want = c.y + (this.viewH / 2 - c.px) / PX_PER_STUD;
      if (ty > want) {
        const heroFloor = hero.y - (this.viewH * (0.5 - CEILING_HERO_ROOM)) / PX_PER_STUD;
        ty = Math.min(ty, Math.max(want, ty - CEILING_SHIFT, heroFloor));
      }
    }
    const k = 1 - Math.exp(-FOLLOW * dt);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    this.clampToWalls();

    this.trauma = Math.max(0, this.trauma - TRAUMA_DECAY * dt);
    const kd = Math.exp(-KICK_DECAY * dt);
    this.kickX *= kd;
    this.kickY *= kd;
    this.shakeT += dt;
    const amp = this.trauma * this.trauma * SHAKE_MAX_PX * shakeScale;
    // 매끄러운 흔들림: 서로 다른 주파수의 사인 합
    const t = this.shakeT;
    const sx = amp * (Math.sin(t * 61.3) * 0.6 + Math.sin(t * 37.1 + 1.7) * 0.4) + this.kickX * shakeScale;
    const sy = amp * (Math.sin(t * 53.9 + 0.4) * 0.6 + Math.sin(t * 29.7 + 2.9) * 0.4) + this.kickY * shakeScale;
    this.originX = Math.round(this.x * PX_PER_STUD - this.viewW / 2 + sx);
    this.originY = Math.round(this.y * PX_PER_STUD - this.viewH / 2 + sy);
  }

  /** 영역이 화면보다 크면 밖을 보이지 않게, 작으면 가운데에 둔다 */
  clampToWalls(): void {
    const r = this.rect;
    if (!r) return;
    const hw = this.viewW / PX_PER_STUD / 2;
    const hh = this.viewH / PX_PER_STUD / 2;
    const left = r.minX + hw;
    const right = r.maxX - hw;
    const top = r.minY + hh;
    const bottom = r.maxY - hh;
    this.x = left < right ? clamp(this.x, left, right) : (r.minX + r.maxX) / 2;
    this.y = top < bottom ? clamp(this.y, top, bottom) : (r.minY + r.maxY) / 2;
  }

  /** 세계 좌표(스터드) → 내부 버퍼 픽셀(정수) */
  sx(wx: number): number {
    return Math.round(wx * PX_PER_STUD) - this.originX;
  }
  sy(wy: number): number {
    return Math.round(wy * PX_PER_STUD) - this.originY;
  }
  /** 화면에 (여유 m px 안으로) 보이는가 */
  visible(wx: number, wy: number, m = 32): boolean {
    const x = wx * PX_PER_STUD - this.originX;
    const y = wy * PX_PER_STUD - this.originY;
    return x > -m && y > -m && x < this.viewW + m && y < this.viewH + m;
  }
  /** 캔버스 왼쪽 위를 0으로 하는 CSS 픽셀 → 세계 좌표 */
  screenToWorld(px: number, py: number): Vec {
    const ix = (px * this.dpr) / this.zoom;
    const iy = (py * this.dpr) / this.zoom;
    return { x: (ix + this.originX) / PX_PER_STUD, y: (iy + this.originY) / PX_PER_STUD };
  }
}
