// 마지막으로 쓴 장치를 판단한다. 스친 마우스나 흔들리는 스틱으로는 바뀌지 않는다(DOM 없음).

export type Device = 'kbm' | 'pad' | 'touch';

const MOUSE_PX = 14;
const MOUSE_WINDOW = 0.4;
/** 터치 뒤 브라우저가 흉내 내는 마우스 신호를 무시하는 시간(초) */
export const GHOST_MOUSE = 0.9;

export class DeviceTracker {
  private lastTouch = -Infinity;
  private moved = 0;
  private movedAt = -Infinity;
  private listeners = new Set<(d: Device) => void>();
  constructor(public device: Device) {}

  onChange(cb: (d: Device) => void): () => void {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }
  private set(d: Device): void {
    if (d === this.device) return;
    this.device = d;
    this.moved = 0;
    for (const cb of [...this.listeners]) cb(d);
  }
  key(): void {
    this.set('kbm');
  }
  isGhostMouse(now: number): boolean {
    return now - this.lastTouch < GHOST_MOUSE;
  }
  mouseButton(now: number): void {
    if (!this.isGhostMouse(now)) this.set('kbm');
  }
  mouseMove(px: number, now: number): void {
    if (this.device === 'kbm' || this.isGhostMouse(now)) return;
    if (now - this.movedAt > MOUSE_WINDOW) this.moved = 0;
    this.movedAt = now;
    this.moved += px;
    if (this.moved >= MOUSE_PX) this.set('kbm');
  }
  touch(now: number): void {
    this.lastTouch = now;
    this.set('touch');
  }
  pad(): void {
    this.set('pad');
  }
  clear(): void {
    this.listeners.clear();
  }
}
