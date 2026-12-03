// 패드·화살표로 패널 안의 버튼 사이를 움직인다. 고르기 계산은 DOM 없이 시험한다.
import type { ActionId } from './actions';

export interface Box { x: number; y: number; w: number; h: number }
export type NavDir = 'up' | 'down' | 'left' | 'right';

const DIRS: Partial<Record<ActionId, NavDir>> = { uiUp: 'up', uiDown: 'down', uiLeft: 'left', uiRight: 'right' };

/**
 * 누른 방향에 있는 가장 가까운 칸. 없으면 -1.
 * 교차축이 겹치는 칸(같은 줄·같은 칸)을 먼저 고르고, 겹치는 칸이 없을 때만 옆으로 벗어난 칸을 본다.
 * 키 큰 카드 옆의 카드가 아래로 비켜 난 가까운 단추에 밀리지 않게 하려는 것이다.
 */
export function nextBox(boxes: readonly Box[], from: number, dir: NavDir): number {
  const a = boxes[from];
  if (!a) return boxes.length > 0 ? 0 : -1;
  const vertical = dir === 'up' || dir === 'down';
  const sign = dir === 'down' || dir === 'right' ? 1 : -1;
  let best = -1;
  let bestScore = Infinity;
  let bestInBeam = false;
  boxes.forEach((b, i) => {
    if (i === from) return;
    const main = vertical ? b.y + b.h / 2 - (a.y + a.h / 2) : b.x + b.w / 2 - (a.x + a.w / 2);
    const along = main * sign;
    if (along <= 1) return;
    // 교차축으로 겹치는 폭. 음수면 그만큼 벌어져 있다.
    const overlap = vertical
      ? Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      : Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    // 모서리만 닿거나 반올림으로 1픽셀 겹친 것은 같은 줄로 보지 않는다.
    const inBeam = overlap > 1;
    const gap = Math.max(0, -overlap);
    const center = vertical ? Math.abs(b.x + b.w / 2 - a.x - a.w / 2) : Math.abs(b.y + b.h / 2 - a.y - a.h / 2);
    const score = along + gap * 2.5 + center * 0.15;
    if (inBeam !== bestInBeam ? inBeam : score < bestScore) {
      bestScore = score;
      best = i;
      bestInBeam = inBeam;
    }
  });
  return best;
}

const FOCUSABLE = 'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function candidates(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if (el.closest('[inert],[aria-hidden="true"]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

/**
 * ui 행동을 포커스 이동과 클릭으로 바꾼다. 처리했으면 true.
 * getRoot는 가장 위에 뜬 패널(없으면 null)을 돌려준다.
 */
export function focusNavigate(action: ActionId, root: ParentNode | null): boolean {
  if (!root || typeof document === 'undefined') return false;
  const active = document.activeElement as HTMLElement | null;
  const inside = !!active && active !== document.body && root.contains(active);
  if (action === 'uiConfirm') {
    if (inside) active!.click();
    else candidates(root)[0]?.focus({ preventScroll: false });
    return true;
  }
  const dir = DIRS[action];
  if (!dir) return false;
  const list = candidates(root);
  if (list.length === 0) return false;
  // 슬라이더는 좌우로 값을 바꾼다.
  if (inside && active instanceof HTMLInputElement && active.type === 'range' && (dir === 'left' || dir === 'right')) {
    if (dir === 'left') active.stepDown();
    else active.stepUp();
    active.dispatchEvent(new Event('input', { bubbles: true }));
    active.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  const boxes = list.map((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  });
  const i = nextBox(boxes, inside ? list.indexOf(active!) : -1, dir);
  if (i >= 0) {
    list[i].focus({ preventScroll: true });
    list[i].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  return true;
}
