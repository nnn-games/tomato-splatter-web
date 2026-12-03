// PlayerInput을 다루는 작은 순수 함수와 장치별 조작 이름(DOM 없음).
import type { PlayerInput } from '@/core/contracts';
import { actionLabel, keyLabel, keyOf, keyShort, type ActionId, type KeyMap } from './actions';
import type { Device } from './device';
import { padLabel } from './pad';

export function neutralInput(aimX = 0, aimY = 0): PlayerInput {
  return {
    moveX: 0, moveY: 0, aimX, aimY,
    basic: false, heavy: false, whirl: false, evade: false, skill: false, ultimate: false, swap: false, interact: false, potion: -1,
  };
}

/** 시뮬레이션이 돌지 않은 프레임의 입력을 다음 프레임에 합친다. 순간 입력을 잃지 않는다. */
export function mergeInput(pending: PlayerInput | null, next: PlayerInput): PlayerInput {
  if (!pending) return next;
  return {
    ...next,
    basic: pending.basic || next.basic,
    heavy: pending.heavy || next.heavy,
    whirl: pending.whirl || next.whirl,
    evade: pending.evade || next.evade,
    skill: pending.skill || next.skill,
    ultimate: pending.ultimate || next.ultimate,
    swap: pending.swap !== next.swap,
    interact: pending.interact || next.interact,
    potion: next.potion >= 0 ? next.potion : pending.potion,
  };
}

/** 한 프레임에 여러 단계를 돌릴 때 둘째 단계부터 쓴다. 누르고 있는 것만 남긴다. */
export function withoutEdges(input: PlayerInput): PlayerInput {
  return { ...input, evade: false, skill: false, ultimate: false, swap: false, potion: -1 };
}

/** 안내 문구에 넣을 조작 이름. 예: "스페이스", "A", "구르기 버튼" */
export function bindingLabel(action: ActionId, keys: KeyMap, device: Device, short = false): string {
  if (device === 'pad') return padLabel(action);
  if (device === 'touch') {
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') return '왼쪽 스틱';
    if (action.startsWith('potion')) return '물약 버튼';
    if (action.startsWith('card') || action.startsWith('ui')) return '누르기';
    return `${actionLabel(action)} 버튼`;
  }
  const code = keyOf(keys, action);
  return short ? keyShort(code) : keyLabel(code);
}
