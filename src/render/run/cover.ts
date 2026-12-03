// 가림 판정: 앞에 선 적의 불투명 몸이 사람 그림의 어느 칸을 덮었는지 CPU 칸판으로 계산하고, 덮인 몸 칸을 사각형 조각으로 낸다.
// 투시 그림은 미리 만든 그림(Gfx.xray)에서 이 조각만 잘라 그린다. 프레임마다 캔버스를 새로 칠하지 않는다
// (예전 방식은 작업 캔버스에 가림막을 찍고 합성해 화면 캔버스를 프레임 중간에 비우게 해 부하 장면에서 2~6ms를 썼다).
import type { PixelBuf } from '@/core/contracts';

/** 알파 128 이상(불투명 몸)인 칸이 1인 판. 그림마다 한 번 만든다 */
const SOLID = new WeakMap<PixelBuf, Uint8Array>();
export function solidBits(buf: PixelBuf): Uint8Array {
  let b = SOLID.get(buf);
  if (b) return b;
  const n = buf.w * buf.h;
  b = new Uint8Array(n);
  const d = buf.data;
  for (let i = 0; i < n; i++) if (d[i * 4 + 3] >= 128) b[i] = 1;
  SOLID.set(buf, b);
  return b;
}

/** 한 사람 그림 크기의 가림 칸판. 돌려써서 프레임마다 할당하지 않는다 */
export class CoverMask {
  private m = new Uint8Array(64 * 64);
  w = 0;
  h = 0;
  /** 덮인 칸이 하나라도 있는가 */
  any = false;
  /** 조각 [x, y, w, h]를 잇달아 담는 판(rects 수 × 4) */
  readonly rects: number[] = [];
  private open: number[] = [];
  private next: number[] = [];

  begin(w: number, h: number): void {
    const n = w * h;
    if (this.m.length < n) this.m = new Uint8Array(Math.max(n, this.m.length * 2));
    else this.m.fill(0, 0, n);
    this.w = w;
    this.h = h;
    this.any = false;
  }
  /**
   * 사람 그림의 화면 왼쪽 위가 (left, top)일 때, 적 그림(bits: buf.w × buf.h 판)이 화면 (dx, dy)에 (dw, dh) 크기로 그려지면 덮는 칸을 표시한다.
   * flip이면 좌우를 뒤집어 그린 것이다. 늘림은 캔버스의 최근접 표본(칸 가운데)과 같다
   */
  stamp(left: number, top: number, bits: Uint8Array, bw: number, bh: number, flip: boolean, dx: number, dy: number, dw: number, dh: number): void {
    const x0 = Math.max(left, dx);
    const x1 = Math.min(left + this.w, dx + dw);
    const y0 = Math.max(top, dy);
    const y1 = Math.min(top + this.h, dy + dh);
    if (x0 >= x1 || y0 >= y1) return;
    const kx = bw / dw;
    const ky = bh / dh;
    const m = this.m;
    for (let y = y0; y < y1; y++) {
      const sy = Math.min(bh - 1, Math.floor((y - dy + 0.5) * ky));
      const row = sy * bw;
      const mo = (y - top) * this.w - left;
      for (let x = x0; x < x1; x++) {
        let sx = Math.min(bw - 1, Math.floor((x - dx + 0.5) * kx));
        if (flip) sx = bw - 1 - sx;
        if (bits[row + sx] === 1) {
          m[mo + x] = 1;
          this.any = true;
        }
      }
    }
  }
  /**
   * 덮였고 사람 몸(body: 사람 그림의 불투명 판, flip이면 좌우를 뒤집어 그린 것)인 칸을 사각형으로 묶어 rects에 담고 그 수를 돌려준다.
   * 한 줄 안에서는 몸 밖(투명) 칸을 건너 이어 붙이고, 윗줄과 같은 조각은 아래로 늘린다(그리기 수를 줄인다)
   */
  runs(body: Uint8Array, flip: boolean): number {
    const out = this.rects;
    out.length = 0;
    if (!this.any) return 0;
    const w = this.w;
    const m = this.m;
    let open = this.open;
    let next = this.next;
    open.length = 0;
    for (let y = 0; y < this.h; y++) {
      next.length = 0;
      const row = y * w;
      let x = 0;
      while (x < w) {
        const inside = body[row + (flip ? w - 1 - x : x)] === 1;
        if (!inside || m[row + x] !== 1) {
          x++;
          continue;
        }
        const x0 = x;
        let last = x;
        for (x++; x < w; x++) {
          const b = body[row + (flip ? w - 1 - x : x)] === 1;
          if (b && m[row + x] !== 1) break;
          if (b) last = x;
        }
        const len = last - x0 + 1;
        let k = -1;
        for (let j = 0; j < open.length; j++) {
          const r = open[j];
          if (out[r] === x0 && out[r + 2] === len) {
            k = r;
            break;
          }
        }
        if (k >= 0) out[k + 3]++;
        else {
          k = out.length;
          out.push(x0, y, len, 1);
        }
        next.push(k);
      }
      const t = open;
      open = next;
      next = t;
    }
    this.open = open;
    this.next = next;
    return out.length >> 2;
  }
}
