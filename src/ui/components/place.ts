// 떠 있는 창(툴팁·목록)의 자리 계산. 대상과 겹치지 않고 화면 밖으로 나가지 않는다(DOM 없음).
import { clamp } from '@/core/util';

export interface Rect { x: number; y: number; w: number; h: number }
export interface Size { w: number; h: number }
export type Side = 'right' | 'left' | 'top' | 'bottom';
export interface View extends Rect { /** 화면 가장자리 여백 */ margin: number }
export interface Placement { x: number; y: number; side: Side; /** 한쪽에 다 들어갔는가. 아니면 대상을 덮을 수 있다 */ fits: boolean }

const ORDER: Readonly<Record<Side, readonly Side[]>> = {
  right: ['right', 'left', 'top', 'bottom'], left: ['left', 'right', 'top', 'bottom'],
  top: ['top', 'bottom', 'right', 'left'], bottom: ['bottom', 'top', 'right', 'left'],
};

export function place(anchor: Rect, size: Size, view: View, prefer: Side = 'right', gap = 6, align: 'start' | 'center' = 'start'): Placement {
  const x0 = view.x + view.margin, y0 = view.y + view.margin, x1 = view.x + view.w - view.margin, y1 = view.y + view.h - view.margin;
  const room: Record<Side, number> = {
    right: x1 - (anchor.x + anchor.w + gap) - size.w, left: anchor.x - gap - x0 - size.w,
    bottom: y1 - (anchor.y + anchor.h + gap) - size.h, top: anchor.y - gap - y0 - size.h,
  };
  const across = (s: Side): boolean => (s === 'left' || s === 'right' ? size.h <= y1 - y0 : size.w <= x1 - x0);
  let side = ORDER[prefer].find((s) => room[s] >= 0 && across(s));
  const fits = side !== undefined;
  if (side === undefined) {
    side = prefer;
    for (const s of ORDER[prefer]) if (room[s] > room[side]) side = s;
  }
  let x: number, y: number;
  if (side === 'right' || side === 'left') {
    x = side === 'right' ? anchor.x + anchor.w + gap : anchor.x - gap - size.w;
    y = align === 'center' ? anchor.y + anchor.h / 2 - size.h / 2 : anchor.y;
  } else {
    y = side === 'bottom' ? anchor.y + anchor.h + gap : anchor.y - gap - size.h;
    x = align === 'center' ? anchor.x + anchor.w / 2 - size.w / 2 : anchor.x;
  }
  return { x: Math.round(clamp(x, x0, Math.max(x0, x1 - size.w))), y: Math.round(clamp(y, y0, Math.max(y0, y1 - size.h))), side, fits };
}

/** 비교 툴팁 두 장을 옆으로 놓을지 위아래로 쌓을지 */
export const pairLayout = (cardW: number, viewW: number, margin: number, gap: number): 'row' | 'column' => (cardW * 2 + gap <= viewW - margin * 2 ? 'row' : 'column');
