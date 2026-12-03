// 게임패드 표준 매핑 → 행동. 패널 안에서는 같은 버튼이 화면 이동이 된다(DOM 없음).
import { radialDeadzone, triggerDown, type Stick } from './math';
import type { ActionId } from './actions';

export interface PadLike {
  connected: boolean;
  mapping: string;
  index: number;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value: number }[];
}

const PLAY: Record<number, ActionId> = {
  0: 'evade', 1: 'interact', 2: 'skill', 3: 'ultimate', 4: 'swap', 5: 'whirl', 6: 'heavy', 7: 'basic',
  8: 'map', 9: 'pause', 11: 'inventory', 12: 'potion1', 13: 'potion2', 14: 'potion3', 15: 'potion4',
};
const UI: Record<number, ActionId> = {
  0: 'uiConfirm', 1: 'uiCancel', 2: 'uiAlt', 3: 'uiAlt2', 4: 'uiPrev', 5: 'uiNext', 9: 'pause', 11: 'inventory',
};
const BUTTON_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', '보기', '메뉴', 'L3', 'R3', '십자 위', '십자 아래', '십자 왼쪽', '십자 오른쪽'];

export function padAction(button: number, captured: boolean): ActionId | undefined {
  return (captured ? UI : PLAY)[button];
}
/** 안내 문구용 패드 버튼 이름. */
export function padLabel(action: ActionId): string {
  if (action === 'up' || action === 'down' || action === 'left' || action === 'right') return '왼쪽 스틱';
  if (action === 'uiUp' || action === 'uiDown' || action === 'uiLeft' || action === 'uiRight') return '십자 버튼';
  if (action === 'card1' || action === 'card2' || action === 'card3') return 'A';
  for (const map of [PLAY, UI]) {
    for (const key of Object.keys(map)) if (map[Number(key)] === action) return BUTTON_NAMES[Number(key)];
  }
  return '없음';
}

export interface PadFrame { move: Stick; aim: Stick; down: boolean[]; active: boolean }

/** 쓸 패드를 고른다: 표준 매핑 우선, 없으면 버튼이 충분한 것. */
export function choosePad<T extends PadLike>(pads: readonly (T | null | undefined)[]): T | null {
  let fallback: T | null = null;
  for (const p of pads) {
    if (!p || !p.connected) continue;
    if (p.mapping === 'standard') return p;
    if (!fallback && p.buttons.length >= 12 && p.axes.length >= 4) fallback = p;
  }
  return fallback;
}

export function readPad(p: PadLike, prev: readonly boolean[]): PadFrame {
  const ax = (i: number): number => {
    const v = p.axes[i];
    return typeof v === 'number' && Number.isFinite(v) ? v : 0;
  };
  const move = radialDeadzone(ax(0), ax(1), 0.2, 0.92);
  const aim = radialDeadzone(ax(2), ax(3), 0.28, 0.95);
  const down: boolean[] = [];
  let active = move.mag > 0.25 || aim.mag > 0.25;
  for (let i = 0; i < Math.min(16, p.buttons.length); i++) {
    const b = p.buttons[i];
    // 방아쇠는 아주 얕게 눌러도 pressed가 되는 브라우저가 있어 값을 본다.
    down[i] = i === 6 || i === 7 ? triggerDown(b.value > 0 ? b.value : b.pressed ? 1 : 0, !!prev[i]) : b.pressed;
    if (down[i]) active = true;
  }
  return { move, aim, down, active };
}

/** 스틱·십자를 화면 이동으로. 누르고 있으면 처음은 느리게, 그다음은 빠르게 되풀이한다. */
export class NavRepeat {
  private dir: ActionId | null = null;
  private next = 0;
  static readonly DELAY = 0.38;
  static readonly RATE = 0.11;

  static direction(x: number, y: number, was: ActionId | null): ActionId | null {
    if (Math.hypot(x, y) < (was ? 0.4 : 0.6)) return null;
    if (Math.abs(x) > Math.abs(y)) return x < 0 ? 'uiLeft' : 'uiRight';
    return y < 0 ? 'uiUp' : 'uiDown';
  }
  step(x: number, y: number, now: number): ActionId | null {
    const d = NavRepeat.direction(x, y, this.dir);
    if (d !== this.dir) {
      this.dir = d;
      this.next = now + NavRepeat.DELAY;
      return d;
    }
    if (d && now >= this.next) {
      this.next = now + NavRepeat.RATE;
      return d;
    }
    return null;
  }
  /** 지금 기울어진 방향을 이미 처리한 것으로 본다. 패널이 열리는 순간의 이동을 막는다. */
  hold(x: number, y: number): void {
    this.dir = NavRepeat.direction(x, y, null);
    this.next = Infinity;
  }
}
