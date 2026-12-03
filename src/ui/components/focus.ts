// 포커스 관리: 뜬 창의 쌓임, Tab 순환, 화살표·패드 이동, 탭 넘기기, 닫기.
import { signal } from '@preact/signals';
import type { ActionId } from '@/input/actions';
import { focusNavigate } from '@/input/focusNav';

export interface FocusScope {
  el: HTMLElement;
  /** Esc·패드 B. 없으면 app이 처리한다 */
  onCancel?: () => void;
  /** 창이 먼저 받을 행동. true면 여기서 끝난다 */
  onAction?: (action: ActionId) => boolean;
}
export interface TabStrip { el: HTMLElement; step(dir: -1 | 1): void }
/** 단추의 단축키. 맨 위 창 안에 있을 때만 듣는다 */
export interface Hotkey { el(): HTMLElement | null; code?: string; action?: ActionId; run(): void }

const FOCUSABLE = 'a[href],button,input,select,textarea,[tabindex]';
/** 숨지 않았고 Tab으로 갈 수 있는 것 */
export function tabbables(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => {
    if (el.tabIndex < 0 || el.hasAttribute('disabled') || el.closest('[inert],[aria-hidden="true"]')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

/** 창이 떠 있을 때 키보드로 쓰는 ui 행동. 입력 모듈은 화살표·Esc·Enter만 보낸다 */
export const UI_KEYS: Readonly<Partial<Record<ActionId, string>>> = { uiConfirm: 'Enter', uiCancel: 'Escape', uiPrev: 'KeyQ', uiNext: 'KeyE', uiAlt: 'KeyF', uiAlt2: 'KeyR', uiUp: 'ArrowUp', uiDown: 'ArrowDown', uiLeft: 'ArrowLeft', uiRight: 'ArrowRight' };
const EXTRA: readonly ActionId[] = ['uiPrev', 'uiNext', 'uiAlt', 'uiAlt2'];
const OWN_KEYS: Readonly<Record<string, ActionId>> = { ArrowUp: 'uiUp', ArrowDown: 'uiDown', ArrowLeft: 'uiLeft', ArrowRight: 'uiRight', Escape: 'uiCancel' };
const isRange = (t: EventTarget | null): boolean => t instanceof HTMLInputElement && t.type === 'range';
const isTyping = (t: EventTarget | null): boolean =>
  t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button'].includes(t.type));

export class FocusManager {
  private scopes: FocusScope[] = [];
  private strips = new Set<TabStrip>();
  private hot = new Set<Hotkey>();
  /** 사용자가 다른 시스템 행동에 묶은 키인가 */
  taken: (code: string) => boolean = () => false;
  /** 창이 하나도 없을 때(제목·결과 화면) 움직일 범위 */
  root: HTMLElement | null = null;
  /** 키보드·패드로 움직이는 중인가. 포커스 테와 포커스 툴팁은 이때만 보인다 */
  readonly nav = signal(false);

  push(scope: FocusScope): () => void {
    this.scopes.push(scope);
    return () => { this.scopes = this.scopes.filter((s) => s !== scope); };
  }
  addTabs(strip: TabStrip): () => void {
    this.strips.add(strip);
    return () => void this.strips.delete(strip);
  }
  addHotkey(key: Hotkey): () => void {
    this.hot.add(key);
    return () => void this.hot.delete(key);
  }
  private runHotkey(match: (k: Hotkey) => boolean): boolean {
    const root = this.top()?.el ?? this.root;
    if (!root) return false;
    for (const k of this.hot) {
      const el = k.el();
      if (!el || !match(k) || !root.contains(el) || el.closest('[inert]') || el.getBoundingClientRect().width === 0) continue;
      k.run();
      return true;
    }
    return false;
  }
  /** 가장 위에 뜬 창 */
  top(): FocusScope | null {
    for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].el.isConnected) return this.scopes[i];
    return null;
  }
  isTop(el: HTMLElement): boolean { return this.top()?.el === el; }
  get open(): boolean { return this.top() !== null; }

  /** app이 입력 모듈의 onAction에서 부른다. 처리했으면 true */
  handle(action: ActionId): boolean {
    const scope = this.top(), root = scope?.el ?? this.root;
    if (!root) return false;
    if (scope?.onAction?.(action)) return true;
    if (this.runHotkey((k) => k.action === action)) return true;
    if (action === 'uiCancel') {
      if (!scope?.onCancel) return false;
      scope.onCancel();
      return true;
    }
    if (action === 'uiPrev' || action === 'uiNext') {
      const strip = [...this.strips].filter((s) => root.contains(s.el)).sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
      strip?.step(action === 'uiPrev' ? -1 : 1);
      return strip !== undefined;
    }
    const el = document.activeElement;
    if (action === 'uiAlt' || action === 'uiAlt2') {
      if (!el || !root.contains(el)) return false;
      return !el.dispatchEvent(new CustomEvent('ts-alt', { bubbles: true, cancelable: true, detail: action === 'uiAlt' ? 1 : 2 }));
    }
    if (action.startsWith('ui')) this.nav.value = true;
    return focusNavigate(action, root);
  }

  /** 문서 전체 듣기. 돌려준 함수로 끊는다. ownKeys면 입력 모듈 없이 화살표·Esc까지 맡는다(견본 화면) */
  attach(doc: Document, ownKeys = false): () => void {
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Tab') {
        this.nav.value = true;
        this.cycle(e, doc);
        return;
      }
      if (/^Arrow/.test(e.key) && !isTyping(e.target) && (this.top() || ownKeys)) this.nav.value = true;
      if (e.defaultPrevented) return;
      if (!e.repeat && !isTyping(e.target) && (this.top() || ownKeys) && !this.taken(e.code)) {
        const extra = EXTRA.find((a) => UI_KEYS[a] === e.code);
        if (this.runHotkey((k) => k.code === e.code) || (extra && this.handle(extra))) {
          e.preventDefault();
          return;
        }
      }
      if (!ownKeys) return;
      const action = OWN_KEYS[e.key];
      if (!action || (isTyping(e.target) && action !== 'uiCancel')) return;
      if (isRange(e.target) && (action === 'uiLeft' || action === 'uiRight')) return;
      if (this.handle(action)) e.preventDefault();
    };
    const onPointer = (): void => { this.nav.value = false; };
    doc.addEventListener('keydown', onKey);
    doc.addEventListener('pointerdown', onPointer, true);
    return () => {
      doc.removeEventListener('keydown', onKey);
      doc.removeEventListener('pointerdown', onPointer, true);
    };
  }

  /** Tab을 맨 위 창 안에서 돌린다 */
  private cycle(e: KeyboardEvent, doc: Document): void {
    const scope = this.top();
    if (!scope || e.defaultPrevented) return;
    const list = tabbables(scope.el), active = doc.activeElement as HTMLElement | null;
    if (list.length === 0) {
      e.preventDefault();
      scope.el.focus();
      return;
    }
    const i = active ? list.indexOf(active) : -1, last = list.length - 1;
    const outside = !active || active === scope.el || !scope.el.contains(active);
    let next = -1;
    if (outside) next = e.shiftKey ? last : 0;
    else if (e.shiftKey && i === 0) next = last;
    else if (!e.shiftKey && i === last) next = 0;
    if (next < 0) return;
    e.preventDefault();
    list[next].focus();
  }
}

/** 화면은 하나이므로 포커스 관리자도 하나다 */
export const uiFocus = new FocusManager();
