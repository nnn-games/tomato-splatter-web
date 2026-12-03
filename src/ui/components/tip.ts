// 툴팁의 상태. 한 번에 하나만 뜬다. 누가 무엇을 띄웠는지와 언제 띄울지를 정한다.
import { signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import type { Side } from './place';

export interface TipContent {
  body: () => ComponentChildren;
  /** 견줄 두 번째 장 */
  compare?: () => ComponentChildren;
  side?: Side;
  /** 테두리를 스스로 그리는 내용(아이템 툴팁) */
  bare?: boolean;
}
export type TipSource = 'mouse' | 'touch' | 'focus';
/** get이 null을 주면 뜨지 않는다 */
export interface TipState { owner: object; anchor: Element; get: () => TipContent | null; source: TipSource }

const DELAY = 140;
/** 방금 닫혔으면 바로 다시 띄운다(칸을 훑을 때) */
const WARM = 260;

export class TipController {
  readonly current = signal<TipState | null>(null);
  /** 내용이 바뀌었으니 다시 그리라는 신호 */
  readonly rev = signal(0);
  private timer = 0;
  private waiting: object | null = null;
  private closedAt = -Infinity;

  show(state: TipState, delay = DELAY): void {
    this.cancel();
    const wait = performance.now() - this.closedAt < WARM || this.current.peek() ? 0 : delay;
    if (wait === 0) this.set(state);
    else {
      this.waiting = state.owner;
      this.timer = window.setTimeout(() => this.set(state), wait);
    }
  }
  /** owner를 주면 자기가 띄웠거나 띄우려던 것만 닫는다 */
  hide(owner?: object): void {
    if (!owner || this.waiting === owner) this.cancel();
    const cur = this.current.peek();
    if (!cur || (owner && cur.owner !== owner)) return;
    this.closedAt = performance.now();
    this.current.value = null;
  }
  refresh(owner: object): void {
    // 띄운 쪽의 렌더 중에 불릴 수 있다(preact가 밀린 효과를 렌더 안에서 비운다). value로 읽으면 그 부품이 rev를 구독해
    // 쓰기 → 다시 그리기 → 다시 쓰기가 끝없이 돈다. 그래서 peek로 읽는다.
    if (this.current.peek()?.owner === owner) this.rev.value = this.rev.peek() + 1;
  }
  private set(state: TipState): void {
    this.waiting = null;
    this.timer = 0;
    if (state.anchor.isConnected && state.get() !== null) this.current.value = state;
  }
  private cancel(): void {
    window.clearTimeout(this.timer);
    this.timer = 0;
    this.waiting = null;
  }
}
