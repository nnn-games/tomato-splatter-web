// 조명: 어둠은 반 해상도 캔버스 하나에 칠하고 빛 자리를 지워 얹는다. 횃불·투사체·용암의 빛은 같은 원판을 가산 합성한다. 프레임마다 할당하지 않는다.
import { PX_PER_STUD } from '@/core/util';
import type { RunCamera } from './camera';
import { ctx2d, makeCanvas, type Ctx, type Gfx, type Surface } from './run/gfx';

const MAX_LIGHTS = 160;
/** 가산 빛을 그대로 더해도 되는 수 */
const LIGHT_BUDGET = 28;

interface Light { x: number; y: number; r: number; color: string; add: number; cut: number }

export class Lighting {
  private readonly lights: Light[] = [];
  private n = 0;
  private dark: Surface | null = null;
  private dg: Ctx | null = null;
  private darkness = 0;
  private tint = '#000000';
  /** 이번 프레임에 그린 빛 수(계측) */
  drawn = 0;

  constructor() {
    for (let i = 0; i < MAX_LIGHTS; i++) this.lights.push({ x: 0, y: 0, r: 0, color: '#ffffff', add: 0, cut: 0 });
  }
  /** darkness 0~1, color는 어둠의 색(전장의 공허색) */
  begin(darkness: number, color: string): void {
    this.n = 0;
    this.darkness = Math.max(0, Math.min(0.92, darkness));
    this.tint = color;
  }
  /**
   * 빛 하나. 자리는 스터드, 반경은 px. add는 가산 세기(0~1), cut은 어둠을 걷는 세기(0~1).
   * 넘치면 버린다(앞에 넣은 것이 중요한 빛이다).
   */
  add(wx: number, wy: number, radiusPx: number, color: string, add: number, cut = add): void {
    if (this.n >= MAX_LIGHTS || radiusPx <= 1) return;
    const l = this.lights[this.n++];
    l.x = wx;
    l.y = wy;
    l.r = radiusPx;
    l.color = color;
    l.add = add;
    l.cut = cut;
  }
  get active(): boolean {
    return this.darkness > 0.01 || this.n > 0;
  }

  render(g: Ctx, cam: RunCamera, gfx: Gfx): void {
    this.drawn = 0;
    if (this.darkness > 0.01) {
      const w = Math.ceil(cam.viewW / 2);
      const h = Math.ceil(cam.viewH / 2);
      if (!this.dark || this.dark.width !== w || this.dark.height !== h) {
        this.dark = makeCanvas(w, h);
        this.dg = ctx2d(this.dark);
      }
      const dg = this.dg as Ctx;
      dg.globalCompositeOperation = 'source-over';
      dg.clearRect(0, 0, w, h);
      dg.globalAlpha = this.darkness;
      dg.fillStyle = this.tint;
      dg.fillRect(0, 0, w, h);
      dg.globalAlpha = 1;
      dg.globalCompositeOperation = 'destination-out';
      const white = gfx.glow('#ffffff');
      for (let i = 0; i < this.n; i++) {
        const l = this.lights[i];
        if (l.cut <= 0) continue;
        const x = (l.x * PX_PER_STUD - cam.originX) / 2;
        const y = (l.y * PX_PER_STUD - cam.originY) / 2;
        const r = l.r / 2;
        if (x + r < 0 || y + r < 0 || x - r > w || y - r > h) continue;
        dg.globalAlpha = Math.min(1, l.cut);
        dg.drawImage(white, x - r, y - r, r * 2, r * 2);
      }
      dg.globalAlpha = 1;
      dg.globalCompositeOperation = 'source-over';
      g.imageSmoothingEnabled = true;
      g.drawImage(this.dark as Surface, 0, 0, w * 2, h * 2);
      g.imageSmoothingEnabled = false;
    }
    if (this.n === 0) return;
    // 빛이 많으면 하나하나를 줄여 화면이 하얗게 타지 않게 한다
    let adds = 0;
    for (let i = 0; i < this.n; i++) if (this.lights[i].add > 0) adds++;
    const k = adds > LIGHT_BUDGET ? LIGHT_BUDGET / adds : 1;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.n; i++) {
      const l = this.lights[i];
      if (l.add <= 0) continue;
      const x = l.x * PX_PER_STUD - cam.originX;
      const y = l.y * PX_PER_STUD - cam.originY;
      if (x + l.r < 0 || y + l.r < 0 || x - l.r > cam.viewW || y - l.r > cam.viewH) continue;
      g.globalAlpha = Math.min(1, l.add * k);
      g.drawImage(gfx.glow(l.color), x - l.r, y - l.r, l.r * 2, l.r * 2);
      this.drawn++;
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
}
