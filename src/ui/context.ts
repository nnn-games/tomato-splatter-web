// 화면이 앱에서 받는 것: 저장소 신호, 행동, 순수 조회, 화면 환경(배율·그림·툴팁·소리).
import type { ReadonlySignal } from '@preact/signals';
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { AppActions, AppQueries, AppStore } from '@/app/contract';
import type { ItemInstance, Look } from '@/core/contracts';
import type { Metrics } from './components/metrics';
import type { TipController } from './components/tip';
import type { ViewCamera } from './run/view';

/** 물리 픽셀에 맞춰 키운 그림. 폭과 높이는 CSS 픽셀 */
export interface UiImage { src: string; w: number; h: number }
/** --px의 배수. 'slot'이면 아이템 칸 배율 */
export type ImageScale = number | 'slot';
/** audio/ids.ts의 ui 묶음 가운데 부품이 스스로 내는 것 */
export type UiSound = 'ui.move' | 'ui.ok' | 'ui.back' | 'ui.open' | 'ui.close' | 'ui.tab' | 'ui.toggle' | 'ui.slider' | 'ui.error';

export interface UiEnv {
  metrics: ReadonlySignal<Metrics>;
  image(id: string, scale?: ImageScale): UiImage;
  itemImage(item: ItemInstance, scale?: ImageScale): UiImage;
  portraitImage(look: Look, scale?: ImageScale): UiImage;
  tip: TipController;
  sfx(id: UiSound): void;
  /** 창·툴팁이 붙는 층. 첫 그리기 뒤에 생긴다 */
  layer: ReadonlySignal<HTMLElement | null>;
  /** 전장 렌더 카메라(선택). 있으면 판 화면이 영웅·보스의 화면 자리를 그대로 읽고, 없으면 같은 식으로 어림한다(run/view.ts) */
  camera?: ViewCamera | null;
}
export interface UiContextValue { store: AppStore; actions: AppActions; queries: AppQueries; env: UiEnv }

export const UiContext = createContext<UiContextValue | null>(null);

export function useUi(): UiContextValue {
  const v = useContext(UiContext);
  if (!v) throw new Error('UiProvider 안에서만 쓸 수 있습니다');
  return v;
}
export const useStore = (): AppStore => useUi().store;
export const useActions = (): AppActions => useUi().actions;
export const useQueries = (): AppQueries => useUi().queries;
export const useEnv = (): UiEnv => useUi().env;
