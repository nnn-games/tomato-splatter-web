// 터치 조작 층. 왼쪽 떠 있는 스틱과 오른쪽 버튼 군을 DOM으로 그리고 손가락을 추적한다.
import { followBase, radialDeadzone, type Stick } from './math';
import { iconUrl } from './touchIcons';
import {
  TOUCH_BUTTONS,
  cooldownStep,
  cooldownText,
  dragAim,
  paintKey,
  planTouch,
  type Insets,
  type TouchButtonId,
  type TouchButtonState,
  type TouchPlan,
  type TouchState,
} from './touchLayout';

export interface TouchLayout {
  /** 이 화면에서 터치 조작을 쓰는지. 제목·결과 화면은 false */
  enabled: boolean;
  /** lobby는 이동·기본 공격·구르기·상호작용만 보인다 */
  mode: 'combat' | 'lobby';
  hand: 'right' | 'left';
  scale: number;
  opacity: number;
}
export const DEFAULT_TOUCH: TouchLayout = { enabled: true, mode: 'combat', hand: 'right', scale: 1, opacity: 0.85 };

export interface TouchHooks {
  press(id: TouchButtonId): void;
  release(id: TouchButtonId): void;
  /** 0~3 */
  potion(slot: number): void;
  touched(): void;
  uiScale(): number;
  haptic(ms: number): void;
}

const LOBBY: readonly TouchButtonId[] = ['basic', 'evade', 'interact', 'pause'];
const NAMES: Record<TouchButtonId, string> = {
  basic: '기본 공격', heavy: '강공격', whirl: '휠윈드', evade: '구르기', skill: '전장 기술', ultimate: '궁극',
  swap: '무기 교체', potion: '물약', interact: '상호작용', pause: '일시정지',
};
const HOLD_MS = 240;
const ZERO: Stick = { x: 0, y: 0, mag: 0 };

const CSS = `
.ts-touch{position:fixed;inset:0;z-index:5;pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent;font-family:var(--font-pixel,Galmuri11),Galmuri9,sans-serif;color:#f4efe2}
.ts-touch[hidden]{display:none}
.ts-touch *{box-sizing:border-box}
.ts-touch-probe{position:absolute;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
.ts-touch-zone,.ts-touch-btn{position:absolute;pointer-events:auto;touch-action:none}
.ts-touch-base,.ts-touch-knob{position:absolute;border-radius:50%;transform:translate(-50%,-50%);pointer-events:none}
.ts-touch-base{background:rgba(20,8,12,.38);border:3px solid rgba(244,239,226,.28);opacity:.55}
.ts-touch-knob{background:rgba(244,239,226,.5);border:3px solid rgba(20,8,12,.55);opacity:.55}
.ts-touch-base.on,.ts-touch-knob.on{opacity:1}
.ts-touch-btn{transform:translate(-50%,-50%);border-radius:50%;background:rgba(28,14,22,.66);border:3px solid rgba(244,239,226,.38);box-shadow:inset 0 3px 0 rgba(255,255,255,.12),inset 0 -4px 0 rgba(0,0,0,.3);padding:0;margin:0;display:block}
.ts-touch-btn[data-id=basic]{background:rgba(92,22,28,.7);border-color:rgba(255,150,130,.6)}
.ts-touch-btn.down{background:rgba(120,62,58,.88);border-color:#ffd268}
.ts-touch-btn.active{border-color:#7fc4ff;box-shadow:0 0 0 3px rgba(127,196,255,.4),inset 0 -4px 0 rgba(0,0,0,.3)}
.ts-touch-btn.ready{border-color:#ffd268;box-shadow:0 0 0 4px rgba(255,210,104,.45),inset 0 -4px 0 rgba(0,0,0,.3)}
.ts-touch-btn.off{opacity:.45}
.ts-touch-btn i{position:absolute;inset:22%;background-position:center;background-size:contain;background-repeat:no-repeat;image-rendering:pixelated;pointer-events:none}
.ts-touch-btn.off i,.ts-touch-btn.cool i{opacity:.55}
.ts-touch-cd{position:absolute;inset:0;border-radius:50%;pointer-events:none}
.ts-touch-sec{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:16px;text-shadow:0 2px 0 #14080c,2px 0 0 #14080c,-2px 0 0 #14080c,0 -2px 0 #14080c;pointer-events:none}
.ts-touch-num{position:absolute;right:-4px;bottom:-4px;min-width:18px;height:18px;line-height:18px;padding:0 3px;border-radius:9px;background:#14080c;border:1px solid rgba(244,239,226,.5);font-size:11px;text-align:center;pointer-events:none}
.ts-touch-label{position:absolute;left:50%;top:100%;transform:translate(-50%,2px);white-space:nowrap;font-size:11px;text-shadow:0 1px 0 #14080c,1px 0 0 #14080c,-1px 0 0 #14080c;pointer-events:none}
.ts-touch-aim{position:absolute;height:4px;z-index:1;transform-origin:0 50%;background:linear-gradient(90deg,rgba(255,210,104,.9),rgba(255,210,104,0));pointer-events:none}
.ts-touch.fan .ts-touch-btn[data-id]:not([data-id=potion]){opacity:.15}
.ts-touch-slot{pointer-events:none;background:rgba(28,14,22,.95);z-index:1}
.ts-touch [hidden]{display:none}
`;

interface ButtonNode { el: HTMLDivElement; icon: HTMLElement; cd: HTMLElement; sec: HTMLElement; num: HTMLElement; label: HTMLElement; painted: string; iconUrl: string }

export class TouchPad {
  readonly root: HTMLDivElement;
  move: Stick = ZERO;
  /** 기본 공격을 누른 채 끌고 있을 때의 방향 */
  aim: { angle: number; mag: number } | null = null;

  private layout: TouchLayout = { ...DEFAULT_TOUCH };
  private state: TouchState = {};
  private plan: TouchPlan | null = null;
  private nodes = {} as Record<TouchButtonId, ButtonNode>;
  private style: HTMLStyleElement;
  private probe: HTMLDivElement;
  private zone: HTMLDivElement;
  private base: HTMLDivElement;
  private knob: HTMLDivElement;
  private aimLine: HTMLDivElement;
  private slots: HTMLDivElement[] = [];
  private stickId: number | null = null;
  private stickBase = { x: 0, y: 0 };
  private pointers = new Map<number, { id: TouchButtonId; x: number; y: number }>();
  private fanTimer: ReturnType<typeof setTimeout> | null = null;
  private fanOpen = false;
  private shown = false;
  private observer: ResizeObserver | null = null;
  private cleanup: (() => void)[] = [];

  constructor(private doc: Document, parent: HTMLElement, private hooks: TouchHooks) {
    this.style = doc.createElement('style');
    this.style.textContent = CSS;
    doc.head.appendChild(this.style);

    this.root = this.div('ts-touch', parent);
    this.root.hidden = true;
    this.root.setAttribute('aria-hidden', 'true');
    this.probe = this.div('ts-touch-probe', this.root);
    this.zone = this.div('ts-touch-zone', this.root);
    this.base = this.div('ts-touch-base', this.root);
    this.knob = this.div('ts-touch-knob', this.root);
    this.aimLine = this.div('ts-touch-aim', this.root);
    this.aimLine.hidden = true;
    for (const id of TOUCH_BUTTONS) this.nodes[id] = this.makeButton(id);
    for (let i = 0; i < 4; i++) {
      const s = this.div('ts-touch-btn ts-touch-slot', this.root);
      s.hidden = true;
      this.slots.push(s);
    }
    this.bindStick();

    // 브라우저의 확대·스크롤·흉내 마우스 신호를 막는다.
    const block = (e: Event): void => {
      if (e.cancelable) e.preventDefault();
    };
    for (const type of ['touchstart', 'touchmove', 'touchend', 'contextmenu', 'gesturestart'] as const) {
      this.root.addEventListener(type, block, { passive: false });
    }
    const win = doc.defaultView;
    if (win) {
      const relayout = (): void => this.relayout();
      win.addEventListener('resize', relayout);
      win.addEventListener('orientationchange', relayout);
      this.cleanup.push(() => {
        win.removeEventListener('resize', relayout);
        win.removeEventListener('orientationchange', relayout);
      });
      if (typeof ResizeObserver !== 'undefined') {
        this.observer = new ResizeObserver(relayout);
        this.observer.observe(this.root);
      }
    }
  }

  setLayout(patch: Partial<TouchLayout>): void {
    Object.assign(this.layout, patch);
    this.relayout();
  }
  get enabled(): boolean {
    return this.layout.enabled;
  }
  setShown(shown: boolean): void {
    if (shown === this.shown) return;
    this.shown = shown;
    if (!shown) this.releaseAll();
    this.root.hidden = !shown;
    if (shown) this.relayout();
  }
  setState(patch: TouchState): void {
    for (const id of TOUCH_BUTTONS) {
      const s = patch[id];
      if (!s) continue;
      this.state[id] = { ...this.state[id], ...s };
      this.paint(id);
    }
    if (patch.potions) this.state.potions = patch.potions;
    if (patch.potionSlot !== undefined) this.state.potionSlot = patch.potionSlot;
    if ((patch.potions || patch.potionSlot !== undefined) && !patch.potion) this.paint('potion');
  }
  releaseAll(): void {
    for (const [pid, p] of [...this.pointers]) {
      this.pointers.delete(pid);
      this.nodes[p.id].el.classList.remove('down');
      this.hooks.release(p.id);
    }
    this.closeFan();
    this.endStick();
    this.aim = null;
    this.aimLine.hidden = true;
  }
  dispose(): void {
    this.releaseAll();
    this.observer?.disconnect();
    for (const f of this.cleanup) f();
    this.root.remove();
    this.style.remove();
  }

  /* ── 배치와 그리기 ── */

  private div(cls: string, parent: HTMLElement): HTMLDivElement {
    const d = this.doc.createElement('div');
    d.className = cls;
    parent.appendChild(d);
    return d;
  }
  private insets(): Insets {
    const s = this.doc.defaultView?.getComputedStyle(this.probe);
    const px = (v: string | undefined): number => Number.parseFloat(v ?? '') || 0;
    return { top: px(s?.paddingTop), right: px(s?.paddingRight), bottom: px(s?.paddingBottom), left: px(s?.paddingLeft) };
  }
  relayout(): void {
    if (!this.shown) return;
    const w = this.root.clientWidth;
    const h = this.root.clientHeight;
    if (w <= 0 || h <= 0) return;
    const plan = planTouch(w, h, this.insets(), this.layout.scale * this.hooks.uiScale(), this.layout.hand);
    this.plan = plan;
    this.root.style.opacity = String(this.layout.opacity);
    const place = (el: HTMLElement, x: number, y: number, r: number): void => {
      el.style.left = `${Math.round(x)}px`;
      el.style.top = `${Math.round(y)}px`;
      el.style.width = el.style.height = `${Math.round(r * 2)}px`;
    };
    for (const id of TOUCH_BUTTONS) {
      const c = plan.buttons[id];
      place(this.nodes[id].el, c.x, c.y, c.r);
      this.nodes[id].painted = '';
      this.paint(id);
    }
    plan.potions.forEach((c, i) => place(this.slots[i], c.x, c.y, c.r));
    Object.assign(this.zone.style, { left: `${plan.zone.x}px`, top: `${plan.zone.y}px`, width: `${plan.zone.w}px`, height: `${plan.zone.h}px` });
    this.base.style.width = this.base.style.height = `${Math.round(plan.stickRadius * 2)}px`;
    this.knob.style.width = this.knob.style.height = `${Math.round(plan.stickRadius * 0.9)}px`;
    if (this.stickId === null) this.drawStick(plan.home.x, plan.home.y, plan.home.x, plan.home.y, false);
  }
  private makeButton(id: TouchButtonId): ButtonNode {
    const el = this.div('ts-touch-btn', this.root);
    el.dataset.id = id;
    el.setAttribute('aria-label', NAMES[id]);
    const icon = this.doc.createElement('i');
    el.appendChild(icon);
    const url = iconUrl(this.doc, id);
    if (url) icon.style.backgroundImage = `url(${url})`;
    const node: ButtonNode = {
      el,
      icon,
      cd: this.div('ts-touch-cd', el),
      sec: this.div('ts-touch-sec', el),
      num: this.div('ts-touch-num', el),
      label: this.div('ts-touch-label', el),
      painted: '',
      iconUrl: url,
    };
    el.addEventListener('pointerdown', (e) => this.buttonDown(id, e));
    el.addEventListener('pointermove', (e) => this.buttonMove(e));
    const up = (e: PointerEvent): void => this.buttonUp(e, e.type === 'pointerup');
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    return node;
  }
  private effective(id: TouchButtonId): TouchButtonState {
    const s: TouchButtonState = { ...this.state[id] };
    if (s.visible === undefined) s.visible = id !== 'interact';
    if (this.layout.mode === 'lobby' && !LOBBY.includes(id)) s.visible = false;
    if (id === 'potion' && this.state.potions) {
      const slot = this.state.potions[this.state.potionSlot ?? 0];
      s.charges ??= slot?.count;
      s.icon ??= slot?.icon;
      s.enabled ??= !!slot && slot.count !== 0;
    }
    return s;
  }
  private paint(id: TouchButtonId): void {
    const n = this.nodes[id];
    const s = this.effective(id);
    const key = paintKey(s);
    if (key === n.painted) return;
    n.painted = key;
    n.el.hidden = s.visible === false;
    if (n.el.hidden) this.dropButton(id);
    const step = cooldownStep(s);
    n.el.classList.toggle('off', s.enabled === false);
    n.el.classList.toggle('active', !!s.active);
    n.el.classList.toggle('ready', !!s.ready && step === 0);
    n.el.classList.toggle('cool', step > 0);
    n.cd.style.background = step > 0 ? `conic-gradient(rgba(10,4,8,.72) ${(step / 48) * 360}deg, transparent 0)` : '';
    n.sec.textContent = step > 0 ? cooldownText(s) : '';
    n.num.hidden = s.charges === undefined;
    n.num.textContent = s.charges === undefined ? '' : String(s.charges);
    n.label.hidden = !s.label;
    n.label.textContent = s.label ?? '';
    const url = s.icon || n.iconUrl;
    n.icon.style.backgroundImage = url ? `url("${url}")` : '';
  }

  /* ── 버튼 ── */

  private local(e: PointerEvent): { x: number; y: number } {
    const r = this.root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private capture(el: HTMLElement, e: PointerEvent): void {
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // 이미 사라진 포인터면 잡을 것이 없다.
    }
  }
  private buttonDown(id: TouchButtonId, e: PointerEvent): void {
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // 한 버튼에는 손가락 하나만.
    for (const p of this.pointers.values()) if (p.id === id) return;
    const at = this.local(e);
    this.capture(this.nodes[id].el, e);
    this.pointers.set(e.pointerId, { id, x: at.x, y: at.y });
    this.nodes[id].el.classList.add('down');
    this.hooks.touched();
    this.hooks.haptic(8);
    if (id === 'potion') this.fanTimer = setTimeout(() => this.openFan(), HOLD_MS);
    else this.hooks.press(id);
  }
  private buttonMove(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    if (!p || !this.plan) return;
    const at = this.local(e);
    if (p.id === 'basic') {
      const c = this.plan.buttons.basic;
      this.aim = dragAim(at.x - p.x, at.y - p.y, c.r);
      this.drawAim(c.x, c.y, c.r);
    } else if (p.id === 'potion') {
      const c = this.plan.buttons.potion;
      if (!this.fanOpen && Math.hypot(at.x - c.x, at.y - c.y) > c.r * 1.25) this.openFan();
      if (this.fanOpen) {
        const pick = this.slotAt(at.x, at.y);
        this.slots.forEach((s, i) => s.classList.toggle('down', i === pick));
      }
    }
  }
  private buttonUp(e: PointerEvent, clean: boolean): void {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    this.nodes[p.id].el.classList.remove('down');
    if (p.id === 'potion') {
      if (clean) {
        const at = this.local(e);
        const slot = this.fanOpen ? this.slotAt(at.x, at.y) : this.state.potionSlot ?? 0;
        if (slot >= 0) this.hooks.potion(slot);
      }
      this.closeFan();
      return;
    }
    if (p.id === 'basic') {
      this.aim = null;
      this.aimLine.hidden = true;
    }
    this.hooks.release(p.id);
  }
  private dropButton(id: TouchButtonId): void {
    for (const [pid, p] of [...this.pointers]) {
      if (p.id !== id) continue;
      this.pointers.delete(pid);
      this.nodes[id].el.classList.remove('down');
      if (id === 'potion') this.closeFan();
      this.hooks.release(id);
    }
  }
  private drawAim(x: number, y: number, r: number): void {
    this.aimLine.hidden = !this.aim;
    if (!this.aim) return;
    const len = r * (1.2 + this.aim.mag);
    Object.assign(this.aimLine.style, { left: `${x}px`, top: `${y - 2}px`, width: `${len}px`, transform: `rotate(${this.aim.angle}rad)` });
  }

  /* ── 물약 펼침 ── */

  private openFan(): void {
    this.fanTimer = null;
    if (this.fanOpen) return;
    this.fanOpen = true;
    this.root.classList.add('fan');
    this.slots.forEach((el, i) => {
      const s = this.state.potions ? this.state.potions[i] ?? null : { count: undefined, icon: undefined, label: undefined };
      el.hidden = false;
      el.classList.toggle('off', !s || s.count === 0);
      el.textContent = '';
      const icon = this.doc.createElement('i');
      const url = s?.icon ?? (s ? this.nodes.potion.iconUrl : '');
      if (url) icon.style.backgroundImage = `url("${url}")`;
      el.appendChild(icon);
      const num = this.div('ts-touch-num', el);
      num.textContent = s?.count !== undefined ? String(s.count) : s ? String(i + 1) : '-';
      if (s?.label) this.div('ts-touch-label', el).textContent = s.label;
    });
  }
  private closeFan(): void {
    if (this.fanTimer !== null) clearTimeout(this.fanTimer);
    this.fanTimer = null;
    this.fanOpen = false;
    this.root.classList.remove('fan');
    for (const s of this.slots) {
      s.hidden = true;
      s.classList.remove('down');
    }
  }
  private slotAt(x: number, y: number): number {
    if (!this.plan) return -1;
    return this.plan.potions.findIndex((c, i) => Math.hypot(x - c.x, y - c.y) <= c.r * 1.15 && (!this.state.potions || !!this.state.potions[i]));
  }

  /* ── 스틱 ── */

  private bindStick(): void {
    this.zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.stickId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      this.capture(this.zone, e);
      this.stickId = e.pointerId;
      this.stickBase = this.local(e);
      this.hooks.touched();
      this.drawStick(this.stickBase.x, this.stickBase.y, this.stickBase.x, this.stickBase.y, true);
    });
    this.zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId || !this.plan) return;
      const at = this.local(e);
      const R = this.plan.stickRadius;
      this.stickBase = followBase(this.stickBase.x, this.stickBase.y, at.x, at.y, R * 1.25);
      const dx = at.x - this.stickBase.x;
      const dy = at.y - this.stickBase.y;
      this.move = radialDeadzone(dx / R, dy / R, 0.16, 0.85);
      const len = Math.hypot(dx, dy);
      const k = len > R ? R / len : 1;
      this.drawStick(this.stickBase.x, this.stickBase.y, this.stickBase.x + dx * k, this.stickBase.y + dy * k, true);
    });
    const end = (e: PointerEvent): void => {
      if (e.pointerId === this.stickId) this.endStick();
    };
    this.zone.addEventListener('pointerup', end);
    this.zone.addEventListener('pointercancel', end);
    this.zone.addEventListener('lostpointercapture', end);
  }
  private endStick(): void {
    this.stickId = null;
    this.move = ZERO;
    if (this.plan) this.drawStick(this.plan.home.x, this.plan.home.y, this.plan.home.x, this.plan.home.y, false);
  }
  private drawStick(bx: number, by: number, kx: number, ky: number, on: boolean): void {
    this.base.style.left = `${bx}px`;
    this.base.style.top = `${by}px`;
    this.knob.style.left = `${kx}px`;
    this.knob.style.top = `${ky}px`;
    this.base.classList.toggle('on', on);
    this.knob.classList.toggle('on', on);
  }
}
