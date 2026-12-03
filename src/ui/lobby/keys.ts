// 로비 단추의 키 그림: 지금 장치에 그 행동이 묶여 있지 않으면 키 그림을 숨긴다(패드에서 '캐릭터 [없음]' 같은 표시를 막는다).
import type { ActionId } from '@/input/actions';
import { padAction } from '@/input/pad';

const PAD_BUTTONS = 16;
/** 패드에서 이 행동을 누를 단추가 있는가. captured는 창이 열려 패드가 ui 배치를 쓰는 때 */
export function padBound(action: ActionId, captured: boolean): boolean {
  for (let i = 0; i < PAD_BUTTONS; i++) if (padAction(i, captured) === action) return true;
  return false;
}
/** 단추에 붙일 클래스. 패드인데 묶인 단추가 없으면 키 그림을 숨긴다(lobby.css .lb-nokey) */
export const keyClass = (device: 'kbm' | 'pad' | 'touch', action: ActionId | undefined, captured: boolean): string | undefined =>
  device === 'pad' && action !== undefined && !padBound(action, captured) ? 'lb-nokey' : undefined;
