// 눌림 상태. 장치(source)별로 누름을 모아 행동의 유지와 순간 입력을 만든다(DOM 없음).
import type { ActionId } from './actions';

/** 이보다 오래 읽히지 않은 순간 입력은 버린다(초). 로딩 뒤 엉뚱한 구르기를 막는다. */
export const EDGE_LIFE = 0.25;

export class ActionState {
  private sources = new Map<string, readonly ActionId[]>();
  private suppressed = new Set<string>();
  private edges = new Map<ActionId, number>();

  /** 새로 눌렸으면 true. 같은 source의 반복은 무시한다. live가 아니면 뗄 때까지 효과가 없다. */
  press(source: string, actions: readonly ActionId[], now: number, live = true): boolean {
    if (this.sources.has(source)) return false;
    this.sources.set(source, actions);
    if (live) for (const a of actions) this.edges.set(a, now);
    else this.suppressed.add(source);
    return true;
  }
  release(source: string): boolean {
    this.suppressed.delete(source);
    return this.sources.delete(source);
  }
  releaseWhere(match: (source: string) => boolean): void {
    for (const s of [...this.sources.keys()]) if (match(s)) this.release(s);
  }
  isDown(source: string): boolean {
    return this.sources.has(source);
  }
  held(action: ActionId): boolean {
    for (const [source, actions] of this.sources) if (!this.suppressed.has(source) && actions.includes(action)) return true;
    return false;
  }
  /** 마지막으로 읽은 뒤 눌렸는지. 읽으면 지워진다. */
  take(action: ActionId, now: number): boolean {
    const at = this.edges.get(action);
    if (at === undefined) return false;
    this.edges.delete(action);
    return now - at <= EDGE_LIFE;
  }
  dropEdges(): void {
    this.edges.clear();
  }
  /** 지금 누르고 있는 것을 모두 뗀 것으로 본다. 실제로 떼었다 다시 눌러야 살아난다. */
  suppressAll(): void {
    this.edges.clear();
    for (const s of this.sources.keys()) this.suppressed.add(s);
  }
  /** 누르고 있던 것 중 일부(이동)만 되살린다. 순간 입력은 만들지 않는다. */
  resume(actions: readonly ActionId[]): void {
    for (const [source, list] of this.sources) if (list.length > 0 && list.every((a) => actions.includes(a))) this.suppressed.delete(source);
  }
  clear(): void {
    this.sources.clear();
    this.suppressed.clear();
    this.edges.clear();
  }
}
