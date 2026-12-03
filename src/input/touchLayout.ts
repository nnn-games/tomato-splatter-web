// 터치 버튼 배치 계산. 화면 크기·방향·안전 영역에 맞춘다(DOM 없음). 단위 CSS 픽셀.
import { clamp } from '@/core/util';

export const TOUCH_BUTTONS = ['basic', 'heavy', 'whirl', 'evade', 'skill', 'ultimate', 'swap', 'potion', 'interact', 'pause'] as const;
export type TouchButtonId = (typeof TOUCH_BUTTONS)[number];

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Circle { x: number; y: number; r: number }
export interface TouchPlan {
  buttons: Record<TouchButtonId, Circle>;
  /** 물약을 길게 누르면 나오는 네 칸. 물약 버튼에서 안쪽으로 늘어선다 */
  potions: Circle[];
  zone: { x: number; y: number; w: number; h: number };
  stickRadius: number;
  /** 스틱을 놓았을 때 보이는 자리 */
  home: { x: number; y: number };
}

/** 손가락이 누를 수 있는 최소 반지름 */
export const MIN_R = 22;
// 기본 공격 버튼 반지름을 1로 한 거리와 크기.
const D1 = 1.95;
const D2 = 3.4;
const R1 = 0.66;
const R2 = 0.6;
const SPAN = D2 + R2 + 1;

export function planTouch(w: number, h: number, safe: Insets, scale = 1, hand: 'right' | 'left' = 'right'): TouchPlan {
  const left = safe.left;
  const top = safe.top;
  const aw = Math.max(1, w - safe.left - safe.right);
  const ah = Math.max(1, h - safe.top - safe.bottom);
  const edge = clamp(Math.min(aw, ah) * 0.035, 8, 22);
  const want = clamp(Math.min(aw, ah) * 0.108, 37, 54) * clamp(scale, 0.7, 1.6);
  // 화면을 넘거나 스틱 자리를 없애지 않는 한도에서만 커진다.
  const fit = Math.min((aw - edge * 2) * 0.64, ah - edge * 2 - 56) / SPAN;
  const R = clamp(want, 30, Math.max(30, fit));
  const r1 = Math.max(R * R1, Math.min(MIN_R, R * 0.7));
  const r2 = Math.max(R * R2, Math.min(MIN_R, R * 0.7));
  const cx = left + aw - edge - R;
  const cy = top + ah - edge - R;
  const polar = (degrees: number, d: number, r: number): Circle => {
    const a = (degrees * Math.PI) / 180;
    return { x: cx + Math.cos(a) * d * R, y: cy - Math.sin(a) * d * R, r };
  };
  const pr = clamp(R * 0.5, MIN_R, 26);
  const buttons: Record<TouchButtonId, Circle> = {
    basic: { x: cx, y: cy, r: R },
    evade: polar(180, D1, r1),
    whirl: polar(135, D1, r1),
    heavy: polar(90, D1, r1),
    swap: polar(180, D2, r2),
    skill: polar(150, D2, r2),
    ultimate: polar(120, D2, r2),
    potion: polar(90, D2, r2),
    interact: polar(135, 4.72, r2),
    pause: { x: left + aw - edge - pr, y: top + edge + pr, r: pr },
  };
  const potions: Circle[] = [];
  const pitch = r2 * 2 + 6;
  for (let i = 0; i < 4; i++) potions.push({ x: buttons.potion.x - pitch * (i + 1), y: buttons.potion.y, r: r2 });

  const blockLeft = cx - D2 * R - r2;
  const zoneW = Math.max(60, Math.min(blockLeft - 8 - left, aw * 0.5));
  const zoneH = ah > aw ? ah * 0.5 : ah * 0.72;
  const zone = { x: left, y: top + ah - zoneH, w: zoneW, h: zoneH };
  const stickRadius = clamp(R * 1.15, 30, Math.max(30, zoneW * 0.42));
  const home = {
    x: left + clamp(edge + stickRadius * 1.15, stickRadius, Math.max(stickRadius, zoneW - stickRadius)),
    y: top + ah - edge - stickRadius * 1.25,
  };
  const plan: TouchPlan = { buttons, potions, zone, stickRadius, home };
  return hand === 'left' ? mirror(plan, left * 2 + aw) : plan;
}

// 안전 영역 안에서 좌우를 뒤집는다. 일시정지만 제자리에 둔다.
function mirror(p: TouchPlan, sum: number): TouchPlan {
  const flip = (c: Circle): Circle => ({ ...c, x: sum - c.x });
  const buttons = { ...p.buttons };
  for (const id of TOUCH_BUTTONS) if (id !== 'pause') buttons[id] = flip(p.buttons[id]);
  return {
    buttons,
    potions: p.potions.map(flip),
    zone: { ...p.zone, x: sum - p.zone.x - p.zone.w },
    stickRadius: p.stickRadius,
    home: { x: sum - p.home.x, y: p.home.y },
  };
}

/** 기본 공격 버튼에서 끈 거리로 조준을 만든다. 짧은 끌기는 누르기로 본다. */
export function dragAim(dx: number, dy: number, buttonR: number): { angle: number; mag: number } | null {
  const len = Math.hypot(dx, dy);
  const start = Math.max(10, buttonR * 0.3);
  if (len < start) return null;
  return { angle: Math.atan2(dy, dx), mag: clamp((len - start) / (buttonR * 1.3), 0.15, 1) };
}

export interface TouchButtonState {
  visible?: boolean;
  /** 쓸 수 있는지(기력 부족·미보유면 false). 흐려지지만 눌리기는 한다 */
  enabled?: boolean;
  /** 지금 켜져 있음(휠윈드 회전 중, 세트 2 등) */
  active?: boolean;
  /** 준비 완료 강조(궁극) */
  ready?: boolean;
  /** 남은 재사용 대기 비율 0~1 */
  cooldown?: number;
  /** 남은 초. 1초 이상이면 숫자로 보인다 */
  seconds?: number;
  /** 구르기 충전, 물약 수 */
  charges?: number;
  label?: string;
  /** 그림 dataURL. 없으면 기본 그림 */
  icon?: string | null;
}
export type PotionSlotState = { icon?: string; count?: number; label?: string } | null;
export type TouchState = Partial<Record<TouchButtonId, TouchButtonState>> & {
  /** 물약 칸. null은 빈 칸 */
  potions?: readonly PotionSlotState[];
  /** 짧게 눌렀을 때 쓸 칸. 기본 0 */
  potionSlot?: number;
};

/** 그릴 때 달라지는 값만 비교하도록 반올림한 표현. */
export function paintKey(s: TouchButtonState): string {
  return [s.visible ?? '', s.enabled ?? true, s.active ?? false, s.ready ?? false, cooldownStep(s), cooldownText(s), s.charges ?? '', s.label ?? '', s.icon ?? ''].join('|');
}
export const cooldownStep = (s: TouchButtonState): number => Math.ceil(clamp(s.cooldown ?? 0, 0, 1) * 48);
export const cooldownText = (s: TouchButtonState): string => (s.seconds !== undefined && s.seconds >= 1 ? String(Math.ceil(s.seconds)) : '');
