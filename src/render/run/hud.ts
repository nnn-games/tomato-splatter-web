// 세계 위 글자와 화면 덮개: 피해 숫자(묶음·치명·원소 색·상한), 화면 밖 화살표, 저체력 비네트, 번쩍임, 보스 등장 띠.
// 보스 이름과 말은 UI(보스 막대·배너)가 보인다. 캔버스에 또 쓰면 같은 글이 세 번 겹치므로 여기서는 띠만 내린다.
import type { Element } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import type { RunCamera } from '../camera';
import { formatAmount, type FontSize, type PixelText } from '../text';
import { ctx2d, makeCanvas, rgba, type Ctx, type Surface } from './gfx';

export const NUMBER_COLOR: Readonly<Record<Element, string>> = { physical: '#f4ead6', fire: '#ffa24a', cold: '#86e4ff', lightning: '#e3d2ff', poison: '#a6e85a' };
export type NumberKind = 'hit' | 'crit' | 'hurt' | 'heal' | 'gold' | 'block';
/** 같은 대상·원소의 타격을 하나로 묶는 시간 */
const MERGE_SEC = 0.16;
const LIFE: Readonly<Record<NumberKind, number>> = { hit: 0.7, crit: 0.95, hurt: 0.85, heal: 0.9, gold: 0.8, block: 0.7 };

interface Num {
  on: boolean; kind: NumberKind; x: number; y: number; dx: number; t: number; life: number; amount: number; text: string; target: number; element: Element;
  color: string; outline: string; size: FontSize; seq: number;
}

export class DamageNumbers {
  readonly list: Num[] = [];
  /** 한 화면 상한(좁은 화면은 docs/06-enemies.md의 모바일 상한 24) */
  cap = 48;
  private seq = 0;
  constructor(size = 48) {
    for (let i = 0; i < size; i++)
      this.list.push({ on: false, kind: 'hit', x: 0, y: 0, dx: 0, t: 0, life: 1, amount: 0, text: '', target: 0, element: 'physical', color: '#fff', outline: '#000', size: 's', seq: 0 });
  }
  clear(): void {
    for (const n of this.list) n.on = false;
  }
  get count(): number {
    let k = 0;
    for (const n of this.list) if (n.on) k++;
    return k;
  }
  add(kind: NumberKind, amount: number, x: number, y: number, element: Element, target: number): void {
    if (kind === 'hit' || kind === 'hurt' || kind === 'heal' || kind === 'gold') {
      for (const n of this.list) {
        if (!n.on || n.kind !== kind || n.target !== target || n.element !== element || n.t > MERGE_SEC) continue;
        n.amount += amount;
        n.text = this.textOf(kind, n.amount);
        n.t = Math.min(n.t, 0.04);
        return;
      }
    }
    const limit = Math.min(this.cap, this.list.length);
    let slot: Num | null = null;
    let oldest: Num | null = null;
    for (let i = 0; i < limit; i++) {
      const n = this.list[i];
      if (!n.on) {
        slot = n;
        break;
      }
      if (!oldest || n.seq < oldest.seq) oldest = n;
    }
    const n = slot ?? oldest;
    if (!n) return;
    n.on = true;
    n.kind = kind;
    n.x = x;
    n.y = y;
    n.dx = (Math.random() - 0.5) * 0.9;
    n.t = 0;
    n.life = LIFE[kind];
    n.amount = amount;
    n.text = this.textOf(kind, amount);
    n.target = target;
    n.element = element;
    n.seq = ++this.seq;
    n.size = kind === 'crit' ? 'l' : kind === 'hurt' ? 'm' : 's';
    n.color = kind === 'crit' ? '#ffd84a' : kind === 'hurt' ? '#ff5a4a' : kind === 'heal' ? '#8fe06a' : kind === 'gold' ? '#ffd34f' : kind === 'block' ? '#c8d8ff' : NUMBER_COLOR[element];
    n.outline = kind === 'crit' ? '#5a1408' : '#1a0d14';
  }
  private textOf(kind: NumberKind, amount: number): string {
    const s = formatAmount(amount);
    return kind === 'crit' ? `${s}!` : kind === 'heal' || kind === 'gold' ? `+${s}` : s;
  }
  update(dt: number): void {
    for (const n of this.list) if (n.on && (n.t += dt) >= n.life) n.on = false;
  }
  draw(g: Ctx, cam: RunCamera, text: PixelText): void {
    for (const n of this.list) {
      if (!n.on) continue;
      const p = n.t / n.life;
      const rise = (1 - (1 - Math.min(1, p * 1.6)) ** 3) * (n.kind === 'crit' ? 16 : 12);
      const x = Math.round((n.x + n.dx * p) * PX_PER_STUD) - cam.originX;
      const y = Math.round(n.y * PX_PER_STUD) - cam.originY - 22 - Math.round(rise);
      if (x < -40 || x > cam.viewW + 40 || y < -30 || y > cam.viewH + 30) continue;
      g.globalAlpha = p > 0.7 ? Math.max(0, (1 - p) / 0.3) : 1;
      if (n.kind === 'block') {
        const lab = text.label('막음', 's', n.color, n.outline);
        g.drawImage(lab, x - (lab.width >> 1), y);
      } else {
        // 치명은 처음에 두 배로 튀었다 돌아온다
        const scale = n.kind === 'crit' && n.t < 0.08 ? 2 : 1;
        text.number(g, n.text, x, y - (scale - 1) * 6, n.size, n.color, n.outline, scale);
      }
    }
    g.globalAlpha = 1;
  }
}

/** 화면 덮개: 비네트·번쩍임·띠 */
export class Overlay {
  private vignette: Surface | null = null;
  private vw = 0;
  private vh = 0;
  flash = 0;
  flashColor = '#ffffff';
  /** 보스 등장 띠(0~1)와 남은 시간 */
  bars = 0;
  barsLeft = 0;

  addFlash(color: string, amount: number): void {
    if (amount > this.flash) {
      this.flash = amount;
      this.flashColor = color;
    }
  }
  /** 보스 등장: 위아래 띠를 seconds 동안 내린다 */
  intro(seconds: number): void {
    this.barsLeft = seconds;
  }
  clear(): void {
    this.flash = 0;
    this.bars = 0;
    this.barsLeft = 0;
  }
  update(dt: number): void {
    this.flash = Math.max(0, this.flash - dt * 4);
    this.barsLeft = Math.max(0, this.barsLeft - dt);
    this.bars += ((this.barsLeft > 0 ? 1 : 0) - this.bars) * Math.min(1, dt * 6);
  }
  private vig(w: number, h: number): Surface {
    if (this.vignette && this.vw === w && this.vh === h) return this.vignette;
    const c = makeCanvas(w, h);
    const g = ctx2d(c);
    const grad = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    grad.addColorStop(0, 'rgba(120,0,10,0)');
    grad.addColorStop(0.6, 'rgba(150,10,20,0.45)');
    grad.addColorStop(1, 'rgba(90,0,12,0.95)');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    this.vignette = c;
    this.vw = w;
    this.vh = h;
    return c;
  }
  /** life는 생명력 비율, low는 저체력 기준. dim은 쓰러짐·죽음의 회색 */
  draw(g: Ctx, cam: RunCamera, life: number, low: number, dim: number, t: number, flashScale: number): void {
    const w = cam.viewW;
    const h = cam.viewH;
    if (dim > 0) {
      g.globalCompositeOperation = 'saturation';
      g.globalAlpha = Math.min(1, dim);
      g.fillStyle = '#808080';
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = dim * 0.35;
      g.fillStyle = '#10060c';
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 1;
    }
    if (life < low && life > 0) {
      const k = 1 - life / low;
      const beat = 0.75 + 0.25 * Math.sin(t * (4 + k * 5));
      g.globalAlpha = Math.min(1, (0.25 + 0.65 * k) * beat);
      g.drawImage(this.vig(w, h), 0, 0);
      g.globalAlpha = 1;
    }
    if (this.flash > 0.01 && flashScale > 0) {
      g.fillStyle = rgba(this.flashColor, Math.min(0.85, this.flash) * flashScale);
      g.fillRect(0, 0, w, h);
    }
    if (this.bars > 0.01) {
      const bh = Math.round(h * 0.1 * this.bars);
      g.fillStyle = '#07030a';
      g.fillRect(0, 0, w, bh);
      g.fillRect(0, h - bh, w, bh);
    }
  }
  /** 화면 밖 대상 방향 화살표(가장자리) */
  arrow(g: Ctx, cam: RunCamera, wx: number, wy: number, color: string, big: boolean): void {
    const x = wx * PX_PER_STUD - cam.originX;
    const y = wy * PX_PER_STUD - cam.originY;
    const m = 10;
    if (x >= 0 && y >= 0 && x <= cam.viewW && y <= cam.viewH) return;
    const cx = cam.viewW / 2;
    const cy = cam.viewH / 2;
    const a = Math.atan2(y - cy, x - cx);
    const kx = (cam.viewW / 2 - m) / Math.max(0.001, Math.abs(Math.cos(a)));
    const ky = (cam.viewH / 2 - m) / Math.max(0.001, Math.abs(Math.sin(a)));
    const r = Math.min(kx, ky);
    const px = Math.round(cx + Math.cos(a) * r);
    const py = Math.round(cy + Math.sin(a) * r);
    const s = big ? 6 : 4;
    g.save();
    g.translate(px, py);
    g.rotate(a);
    g.beginPath();
    g.moveTo(s, 0);
    g.lineTo(-s, -s * 0.8);
    g.lineTo(-s * 0.4, 0);
    g.lineTo(-s, s * 0.8);
    g.closePath();
    g.fillStyle = '#1a0d14';
    g.lineWidth = 3;
    g.strokeStyle = '#1a0d14';
    g.stroke();
    g.fillStyle = color;
    g.fill();
    g.restore();
  }
}
