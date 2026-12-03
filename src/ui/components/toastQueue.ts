// 알림 붙잡기: 창(모달)이 열린 동안 알림을 숨기고 줄에 보관했다가, 창이 닫히면 이어서 보인다(DOM 없음).
// store의 알림 수명(8~11초)이 창이 열린 동안 끝나도 보관한 것은 버리지 않는다. 창 안에서 한 일의 대답(창이 열린 뒤 새로 온 문제·성공·안내)만 창 위에 보인다.
import { signal } from '@preact/signals';
import type { Toast } from '@/app/contract';

/** 창이 열린 뒤 새로 와도 창 위에 띄우지 않고 보관하는 종류(창에서 한 일의 대답이 아니다) */
const AMBIENT: ReadonlySet<Toast['kind']> = new Set(['achievement', 'loot', 'level']);
/** 보관 상한. 넘치면 오래된 안내·전리품부터 버린다 */
export const HOLD_MAX = 6;

export interface ToastView {
  /** 지금 보일 줄(앞이 먼저). 문제 알림을 앞으로 꺼내는 것은 부르는 쪽이 한다 */
  queue: Toast[];
  /** 창이 열린 동안 창 위에 보여도 되는 대답 알림 */
  fresh: Toast[];
}

export class ToastHold {
  /** 다시 그리게 하는 표시. 보관한 것을 지우면 오른다 */
  readonly ver = signal(0);
  private held: Toast[] = [];
  private mark: number | null = null;
  private top = -1;
  private scope = '';

  /**
   * live: store의 알림. hold: 창이 열려 있다. scope: 화면(바뀌면 보관한 것을 버린다. 판에서 붙잡은 것을 결과·로비에서 보이지 않는다).
   * 렌더 중에 불러도 된다(신호를 쓰지 않는다)
   */
  view(live: readonly Toast[], hold: boolean, scope: string): ToastView {
    void this.ver.value;
    if (scope !== this.scope) {
      this.scope = scope;
      this.held = [];
      this.mark = null;
    }
    for (const t of live) if (t.id > this.top) this.top = t.id;
    if (hold) {
      if (this.mark === null) this.mark = this.top;
      const fresh: Toast[] = [];
      for (const t of live) {
        if (t.id > this.mark && !AMBIENT.has(t.kind)) fresh.push(t);
        else if (!this.held.some((h) => h.id === t.id)) this.keep(t);
      }
      return { queue: [], fresh };
    }
    this.mark = null;
    if (this.held.length === 0) return { queue: [...live], fresh: [] };
    const ids = new Set(live.map((t) => t.id));
    // store가 이미 버린 보관분은 그대로 줄에 남긴다. 둘 다 있으면 store 것을 쓴다
    const queue = [...live, ...this.held.filter((h) => !ids.has(h.id))].sort((a, b) => a.id - b.id);
    return { queue, fresh: [] };
  }
  /** 보인 뒤 닫은 알림을 보관에서도 지운다 */
  drop(id: number): void {
    const n = this.held.length;
    this.held = this.held.filter((h) => h.id !== id);
    if (this.held.length !== n) this.ver.value++;
  }
  private keep(t: Toast): void {
    this.held.push(t);
    while (this.held.length > HOLD_MAX) {
      const i = this.held.findIndex((x) => x.kind === 'info' || x.kind === 'loot');
      this.held.splice(i >= 0 ? i : 0, 1);
    }
  }
}

const holds = new WeakMap<object, ToastHold>();
/** store 하나에 붙잡기 하나. 판 화면의 알림 줄과 창 위의 대답 알림이 같은 보관을 나눠 쓴다 */
export function toastHold(store: object): ToastHold {
  let h = holds.get(store);
  if (!h) holds.set(store, (h = new ToastHold()));
  return h;
}
