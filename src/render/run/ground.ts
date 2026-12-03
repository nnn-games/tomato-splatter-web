// 전장 바닥: 미리 그린 바닥 한 장을 256px 청크 캔버스로 나눠 보일 때만 만든다. 시드로 묵은 얼룩·덮개를 굽고 소품·횃불을 벽 가까이에 놓는다. 바깥 공허는 패럴랙스로 흐른다.
import type { ArenaDef, Sprite } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { PX_PER_STUD } from '@/core/util';
import { getArena } from '@/data';
import type { Art, GroundSheet } from '@/art';
import type { RunCamera } from '../camera';
import { ctx2d, makeCanvas, type Ctx, type Gfx, type Surface } from './gfx';

const CHUNK = 256;
/** 공허가 카메라를 따라가는 비율(멀리 있는 느낌) */
const VOID_PARALLAX = 0.55;

export interface PropPlace { id: string; x: number; y: number; flip: boolean; sprite: Sprite; phase: number; torch: boolean }

export class Ground {
  arena: ArenaDef | null = null;
  private sheet: GroundSheet | null = null;
  private chunks: (Surface | null)[] = [];
  private cols = 0;
  private rows = 0;
  private seed = 1;
  readonly props: PropPlace[] = [];
  private voidSprite: Sprite | null = null;
  private patterns = new WeakMap<Surface, CanvasPattern>();
  /** 공허 바탕색 */
  voidColor = '#0d0816';
  /** 이번 프레임에 만든 청크 수(계측) */
  built = 0;

  constructor(private readonly art: Art, private readonly gfx: Gfx) {}

  load(arenaId: string, seed: number): void {
    const a = getArena(arenaId);
    this.arena = a;
    this.seed = seed;
    // 판을 시작할 때 미리 만든 바닥(기본 시드)을 그대로 쓴다. 판마다 다른 모습은 아래에서 시드로 더한다.
    this.sheet = this.art.ground(arenaId);
    this.cols = Math.ceil(this.sheet.buf.w / CHUNK);
    this.rows = Math.ceil(this.sheet.buf.h / CHUNK);
    this.chunks = new Array(this.cols * this.rows).fill(null);
    this.voidColor = a.palette.void;
    const voidId = `tile/${a.tileset}/void`;
    this.voidSprite = this.art.has(voidId) ? this.art.get(voidId) : null;
    this.placeProps(a);
  }

  /** 벽에서 8스터드 안에 소품, 벽을 따라 횃불. props[0]은 바닥 문장으로 이미 그려져 있다 */
  private placeProps(a: ArenaDef): void {
    this.props.length = 0;
    const rng = createRng((this.seed ^ 0x51ed27) >>> 0);
    const h = a.halfSize;
    const torchId = `prop/torch_${a.tileset}`;
    if (this.art.has(torchId)) {
      const torch = this.art.get(torchId);
      const step = 14;
      for (let x = -h + 6; x <= h - 6; x += step) this.props.push({ id: torchId, x, y: -h + 0.6, flip: false, sprite: torch, phase: rng.next(), torch: true });
      for (let y = -h + 12; y <= h - 6; y += step * 1.5) {
        this.props.push({ id: torchId, x: -h + 0.9, y, flip: false, sprite: torch, phase: rng.next(), torch: true });
        this.props.push({ id: torchId, x: h - 0.9, y, flip: true, sprite: torch, phase: rng.next(), torch: true });
      }
    }
    const names = a.props.slice(1).filter((p) => this.art.has(`prop/${p}`));
    if (names.length === 0) return;
    const want = Math.round(6 + h / 5);
    const spots: { x: number; y: number }[] = [];
    for (let tries = 0; tries < 400 && spots.length < want; tries++) {
      const side = rng.int(0, 3);
      const along = rng.range(-h + 5, h - 5);
      const inset = rng.range(2.5, 8);
      const x = side === 0 ? along : side === 1 ? h - inset : side === 2 ? along : -h + inset;
      const y = side === 0 ? -h + inset + 1 : side === 1 ? along : side === 2 ? h - inset : along;
      if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < 7)) continue;
      // 횃불 바로 앞은 비운다
      if (this.props.some((p) => p.torch && Math.hypot(p.x - x, p.y - y) < 3)) continue;
      spots.push({ x, y });
      const name = names[rng.int(0, names.length - 1)];
      const broken = rng.chance(0.22) && this.art.has(`prop/${name}_broken`);
      const id = broken ? `prop/${name}_broken` : `prop/${name}`;
      this.props.push({ id, x, y, flip: rng.chance(0.5), sprite: this.art.get(id), phase: rng.next(), torch: false });
    }
  }

  private chunk(cx: number, cy: number): Surface | null {
    const i = cy * this.cols + cx;
    const hit = this.chunks[i];
    if (hit) return hit;
    const sheet = this.sheet;
    if (!sheet) return null;
    const x0 = cx * CHUNK;
    const y0 = cy * CHUNK;
    const w = Math.min(CHUNK, sheet.buf.w - x0);
    const h = Math.min(CHUNK, sheet.buf.h - y0);
    if (w <= 0 || h <= 0) return null;
    const c = makeCanvas(w, h);
    const g = ctx2d(c);
    const img = g.createImageData(w, h);
    const src = sheet.buf.data;
    for (let y = 0; y < h; y++) {
      const from = ((y0 + y) * sheet.buf.w + x0) * 4;
      img.data.set(src.subarray(from, from + w * 4), y * w * 4);
    }
    g.putImageData(img, 0, 0);
    this.bake(g, x0, y0, w, h);
    this.chunks[i] = c;
    this.built++;
    return c;
  }
  /** 판마다 다른 묵은 얼룩과 바닥 덮개(청크 경계를 넘어도 같은 자리에 같은 것이 오도록 전역 격자로 고른다) */
  private bake(g: Ctx, x0: number, y0: number, w: number, h: number): void {
    const a = this.arena;
    const sheet = this.sheet;
    if (!a || !sheet) return;
    const cell = 96;
    const half = a.halfSize * PX_PER_STUD;
    const set = a.tileset;
    for (let gy = Math.floor((y0 - 48) / cell); gy <= Math.floor((y0 + h + 48) / cell); gy++)
      for (let gx = Math.floor((x0 - 48) / cell); gx <= Math.floor((x0 + w + 48) / cell); gx++) {
        const rng = createRng(((gx * 73856093) ^ (gy * 19349663) ^ this.seed) >>> 0);
        if (!rng.chance(0.42)) continue;
        const px = gx * cell + rng.range(10, cell - 10);
        const py = gy * cell + rng.range(10, cell - 10);
        // 바닥 안쪽만(벽·가운데 문장 제외)
        const wx = px - sheet.ox;
        const wy = py - sheet.oy;
        if (Math.abs(wx) > half - 20 || Math.abs(wy) > half - 20 || Math.hypot(wx, wy) < 80) continue;
        // 세 칸 중 하나는 예전에 묵은 과즙 얼룩(22% 불투명)을 깔던 자리다. 반투명 붉은 덩어리가 이끼·석판 위에 비쳐 지금은 비워 둔다.
        // 난수 순서는 그대로 두어 바닥 덮개의 자리는 바뀌지 않는다. 처치 웅덩이(render/decals.ts)가 과즙 자국을 맡는다
        const kind = rng.int(0, 5);
        if (kind >= 4) continue;
        const id = `tile/${set}/deco_${rng.int(0, 5)}`;
        if (!this.art.has(id)) continue;
        const s = this.art.get(id);
        const f = s.frames[rng.int(0, s.frames.length - 1)];
        // 바닥 덮개(deco)는 불투명 픽셀 그림이라 그대로 깐다(반쯤 비치면 웅덩이·구름이 바닥 위 유리처럼 보인다)
        g.drawImage(this.gfx.canvas(f, rng.chance(0.5)), Math.round(px - x0 - f.w / 2), Math.round(py - y0 - f.h / 2));
      }
  }

  /** 공허(패럴랙스)와 바닥 청크 */
  draw(g: Ctx, cam: RunCamera, t: number): void {
    this.built = 0;
    g.fillStyle = this.voidColor;
    g.fillRect(0, 0, cam.viewW, cam.viewH);
    const vs = this.voidSprite;
    if (vs) {
      const f = vs.frames[Math.floor(t * vs.fps) % vs.frames.length];
      const c = this.gfx.canvas(f);
      let pat = this.patterns.get(c);
      if (!pat) {
        pat = g.createPattern(c, 'repeat') ?? undefined;
        if (pat) this.patterns.set(c, pat);
      }
      if (pat) {
        const ox = -Math.round(cam.originX * VOID_PARALLAX);
        const oy = -Math.round(cam.originY * VOID_PARALLAX);
        g.save();
        g.translate(ox, oy);
        g.fillStyle = pat;
        g.fillRect(-ox, -oy, cam.viewW, cam.viewH);
        g.restore();
      }
    }
    const sheet = this.sheet;
    if (!sheet) return;
    // 화면 왼쪽 위의 바닥 버퍼 좌표
    const bx = cam.originX + sheet.ox;
    const by = cam.originY + sheet.oy;
    const c0 = Math.max(0, Math.floor(bx / CHUNK));
    const r0 = Math.max(0, Math.floor(by / CHUNK));
    const c1 = Math.min(this.cols - 1, Math.floor((bx + cam.viewW) / CHUNK));
    const r1 = Math.min(this.rows - 1, Math.floor((by + cam.viewH) / CHUNK));
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const ch = this.chunk(c, r);
        if (ch) g.drawImage(ch, c * CHUNK - bx, r * CHUNK - by);
      }
  }
  /** 다음 판을 위해 청크를 비운다 */
  release(): void {
    this.chunks.fill(null);
  }
}
