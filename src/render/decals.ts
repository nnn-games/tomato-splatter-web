// 바닥 얼룩: 몇 개의 큰 과즙 웅덩이와 잠깐 남는 작은 자국. 쌓아 그리는 캔버스 대신 낱개로 들고 매 프레임 그린다.
// 웅덩이는 처치 순간 선명하게 번졌다가(0.25초) 바닥 색에 섞여 마르고(채도·명도가 바닥 쪽으로) 시간이 지나면 사라진다.
// 가까운 자리에 또 터지면 새로 깔지 않고 있던 웅덩이를 되살린다. 수와 덮은 넓이에 상한이 있고, 넘치면 오래된 것부터 빨리 마른다.
import { PX_PER_STUD } from '@/core/util';
import type { RunCamera } from './camera';
import { ctx2d, makeCanvas, rgba, type Ctx, type Surface } from './run/gfx';

/** 얼룩의 종류. pool 처치 웅덩이, mark 과육 조각이 남긴 작은 자국, scar 전장 규칙의 자국(구덩이 등, 바닥색에 섞지 않는다) */
export type DecalKind = 'pool' | 'mark' | 'scar';

/** 종류별 수명(초), 선명하게 있는 시간, 바닥에 섞이는 데 걸리는 시간, 끝에 옅어지는 시간, 마른 뒤의 불투명도 */
const LOOK: Readonly<Record<DecalKind, { life: number; fresh: number; dry: number; fade: number; dried: number }>> = {
  pool: { life: 11, fresh: 0.35, dry: 1.4, fade: 4, dried: 0.62 },
  mark: { life: 1.6, fresh: 0.2, dry: 0.6, fade: 0.8, dried: 0.5 },
  scar: { life: 18, fresh: 0, dry: 0, fade: 4, dried: 0.9 },
};
/** 한 번에 남는 수의 상한 */
export const DECAL_CAP = 40;
const KIND_CAP: Readonly<Record<DecalKind, number>> = { pool: 18, mark: 14, scar: 8 };
/** 웅덩이가 덮을 수 있는 넓이(세계 픽셀²). 화면(480×270)의 약 8% */
const AREA_CAP = 10500;
/** 이 거리(스터드) 안의 웅덩이에 또 터지면 새로 깔지 않고 합친다 */
const MERGE = 1.6;
/** 웅덩이가 번지는 시간(초) */
const GROW = 0.25;
/** 바닥 색에 섞는 몫 */
const TINT = 0.55;

interface Decal {
  on: boolean; kind: DecalKind;
  /** 세계 픽셀(가운데) */
  x: number; y: number; w: number; h: number;
  /** 번지는 프레임들(마지막이 다 번진 모양). 하나면 번지지 않는다 */
  frames: readonly Surface[]; flip: boolean;
  alpha: number; age: number; life: number; seq: number;
}

export interface StampOpts {
  kind?: DecalKind;
  alpha?: number;
  flip?: boolean;
  /** 번지는 순서대로의 프레임(src 대신). 마지막 프레임 크기로 자리를 잡는다 */
  grow?: readonly Surface[];
  /** false면 가까운 웅덩이와 합치지 않는다(원소 자국처럼 웅덩이 위에 겹치는 것) */
  merge?: boolean;
}

export class Decals {
  /** 끄면 새 얼룩을 남기지 않는다(실험실 '타격 연출' 꺼짐, 과즙 양 0) */
  enabled = true;
  private readonly list: Decal[] = [];
  private seq = 0;
  private floor = '#3d2a2e';
  /** 바닥 색에 섞은 면(원본 면 → 섞은 면). 전장이 바뀌면 새로 만든다 */
  private tinted = new WeakMap<Surface, Surface>();
  private readonly mirrored = new WeakMap<Surface, Surface>();

  constructor() {
    for (let i = 0; i < DECAL_CAP; i++) this.list.push({ on: false, kind: 'pool', x: 0, y: 0, w: 0, h: 0, frames: [], flip: false, alpha: 1, age: 0, life: 1, seq: 0 });
  }

  /** 새 판. floor는 마른 얼룩이 섞여 들 바닥의 어두운 색 */
  reset(_half: number, floor?: string): void {
    for (const d of this.list) d.on = false;
    if (floor && floor !== this.floor) {
      this.floor = floor;
      this.tinted = new WeakMap();
    }
  }
  /** 남아 있는 얼룩 수(계측) */
  get load(): number {
    let n = 0;
    for (const d of this.list) if (d.on) n++;
    return n;
  }

  /** 그림 가운데를 세계 자리(스터드)에 남긴다 */
  stamp(src: Surface, w: number, h: number, wx: number, wy: number, o: StampOpts = {}): void {
    const kind = o.kind ?? 'pool';
    if (!this.enabled && kind !== 'scar') return;
    const x = wx * PX_PER_STUD;
    const y = wy * PX_PER_STUD;
    const frames = o.grow && o.grow.length > 0 ? o.grow : [src];
    const last = frames[frames.length - 1];
    const fw = o.grow ? last.width : w;
    const fh = o.grow ? last.height : h;
    if (kind === 'pool' && o.merge !== false) {
      // 가까운 웅덩이가 있으면 합친다: 더 큰 쪽 모양으로 다시 선명하게 번지고 수명을 처음부터
      const near = this.nearPool(x, y, Math.max(fw, MERGE * PX_PER_STUD * 2) * 0.5);
      if (near) {
        if (fw * fh >= near.w * near.h) {
          near.frames = frames;
          near.w = fw;
          near.h = fh;
          near.flip = o.flip ?? false;
        }
        near.x = (near.x * 2 + x) / 3;
        near.y = (near.y * 2 + y) / 3;
        near.alpha = Math.max(near.alpha, o.alpha ?? 1);
        near.age = Math.min(near.age, 0.12);
        near.life = LOOK.pool.life;
        near.seq = ++this.seq;
        return;
      }
    }
    const d = this.slot(kind);
    if (!d) return;
    d.on = true;
    d.kind = kind;
    d.x = x;
    d.y = y;
    d.w = fw;
    d.h = fh;
    d.frames = frames;
    d.flip = o.flip ?? false;
    d.alpha = o.alpha ?? 1;
    d.age = 0;
    d.life = LOOK[kind].life;
    d.seq = ++this.seq;
  }
  private nearPool(x: number, y: number, r: number): Decal | null {
    let best: Decal | null = null;
    let bd = r * r;
    for (const d of this.list) {
      if (!d.on || d.kind !== 'pool' || d.age > d.life - LOOK.pool.fade) continue;
      const dx = d.x - x;
      const dy = (d.y - y) * 1.4;
      const q = dx * dx + dy * dy;
      if (q < bd) {
        bd = q;
        best = d;
      }
    }
    return best;
  }
  /** 빈 칸. 종류 상한에 닿았으면 그 종류의 가장 오래된 것을 덮는다 */
  private slot(kind: DecalKind): Decal | null {
    let free: Decal | null = null;
    let same = 0;
    let oldest: Decal | null = null;
    let oldestAny: Decal | null = null;
    for (const d of this.list) {
      if (!d.on) {
        free ??= d;
        continue;
      }
      if (!oldestAny || d.seq < oldestAny.seq) oldestAny = d;
      if (d.kind !== kind) continue;
      same++;
      if (!oldest || d.seq < oldest.seq) oldest = d;
    }
    if (same >= KIND_CAP[kind]) return oldest;
    return free ?? oldestAny;
  }

  update(dt: number): void {
    let area = 0;
    for (const d of this.list) {
      if (!d.on) continue;
      d.age += dt;
      if (d.age >= d.life) {
        d.on = false;
        continue;
      }
      if (d.kind === 'pool') area += d.w * d.h * 0.6;
    }
    // 넓이가 넘치면 가장 오래된 웅덩이를 빨리 말린다(한 프레임에 하나씩)
    if (area > AREA_CAP) {
      let oldest: Decal | null = null;
      for (const d of this.list) if (d.on && d.kind === 'pool' && d.life - d.age > 0.9 && (!oldest || d.seq < oldest.seq)) oldest = d;
      if (oldest) oldest.life = oldest.age + 0.9;
    }
  }

  draw(dst: Ctx, cam: RunCamera): void {
    const ox = cam.originX;
    const oy = cam.originY;
    for (const d of this.list) {
      if (!d.on) continue;
      const x = Math.round(d.x - d.w / 2) - ox;
      const y = Math.round(d.y - d.h / 2) - oy;
      if (x > cam.viewW || y > cam.viewH || x + d.w < 0 || y + d.h < 0) continue;
      const L = LOOK[d.kind];
      const left = d.life - d.age;
      const out = left < L.fade ? left / L.fade : 1;
      // 번지는 프레임: 마지막 프레임 크기의 가운데에 맞춘다
      const fi = d.frames.length > 1 ? Math.min(d.frames.length - 1, Math.floor((d.age / GROW) * d.frames.length)) : 0;
      const src = d.frames[fi];
      const sx = x + Math.round((d.w - src.width) / 2);
      const sy = y + Math.round((d.h - src.height) / 2);
      if (d.kind === 'scar') {
        this.blit(dst, src, sx, sy, d.flip, d.alpha * L.dried * out);
        continue;
      }
      // 선명 → 바닥에 섞임
      const k = L.dry > 0 ? Math.max(0, Math.min(1, (d.age - L.fresh) / L.dry)) : 1;
      const base = d.alpha * out;
      if (k < 1) this.blit(dst, src, sx, sy, d.flip, base * (1 - k) * 0.92);
      if (k > 0) this.blit(dst, this.tint(src), sx, sy, d.flip, base * k * L.dried);
    }
    dst.globalAlpha = 1;
  }
  private blit(dst: Ctx, src: Surface, x: number, y: number, flip: boolean, a: number): void {
    if (a <= 0.01) return;
    dst.globalAlpha = Math.min(1, a);
    dst.drawImage(flip ? this.mirror(src) : src, x, y);
  }
  private mirror(src: Surface): Surface {
    let m = this.mirrored.get(src);
    if (!m) {
      m = makeCanvas(src.width, src.height);
      const g = ctx2d(m);
      g.setTransform(-1, 0, 0, 1, src.width, 0);
      g.drawImage(src, 0, 0);
      this.mirrored.set(src, m);
    }
    return m;
  }
  /** 바닥의 어두운 색을 덮어 채도와 명도를 바닥 쪽으로 끌어내린 면 */
  private tint(src: Surface): Surface {
    let t = this.tinted.get(src);
    if (!t) {
      t = makeCanvas(src.width, src.height);
      const g = ctx2d(t);
      g.drawImage(src, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = rgba(this.floor, TINT);
      g.fillRect(0, 0, t.width, t.height);
      g.globalCompositeOperation = 'source-over';
      this.tinted.set(src, t);
    }
    return t;
  }
}
