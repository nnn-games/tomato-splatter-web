// 전리품: 흩뿌려진 아이콘(높이·그림자), 품질 빛기둥, 이름표, 자석으로 끌려오는 꼬리, 수확 상자.
import type { DropState, ItemInstance, Quality } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { DB, DROPS, QUALITY_COLOR, SOCKETED_PREFIX } from '@/data';
import { lootIconId, type Art } from '@/art';
import type { RunCamera } from '../camera';
import type { Lighting } from '../light';
import type { PixelText } from '../text';
import type { UiRects } from '../uiRects';
import type { Ctx, Gfx } from './gfx';

/** 이름표를 늘 보이는 품질 */
const ALWAYS_NAMED: ReadonlySet<Quality> = new Set(['rare', 'unique', 'set', 'runeword']);
/** 빛기둥이 있는 품질(일반은 작은 반짝임) */
const BEAM: ReadonlySet<Quality> = new Set(['magic', 'rare', 'unique', 'set', 'runeword']);

/** 화면에 보일 아이템 이름(meta의 규칙과 같은 순서로 데이터에서 읽는다) */
export function lootName(item: ItemInstance): string {
  const base = DB.bases.get(item.base);
  const baseName = base?.name ?? item.base;
  switch (item.quality) {
    case 'magic': {
      const defs = item.affixes.map((a) => DB.affixes.get(a.id)).filter((d) => !!d);
      return [...defs.filter((d) => d.kind === 'prefix').map((d) => d.name), ...defs.filter((d) => d.kind === 'suffix').map((d) => d.name), baseName].join(' ');
    }
    case 'rare':
      return item.rareName ?? baseName;
    case 'unique':
      return (item.unique && DB.uniques.get(item.unique)?.name) || baseName;
    case 'set':
      return (item.setPiece && DB.setPieces.get(item.setPiece)?.piece.name) || baseName;
    case 'runeword':
      return (item.runeword && DB.runewords.get(item.runeword)?.name) || baseName;
    default:
      return item.sockets > 0 ? `${SOCKETED_PREFIX} ${baseName}` : baseName;
  }
}
/** 수확 게이지로 정한 상자 모양(0~2) */
export function chestTier(harvest: number): 0 | 1 | 2 {
  let i = 0;
  DROPS.chests.forEach((c, k) => {
    if (harvest >= c.from) i = k;
  });
  return Math.min(2, i) as 0 | 1 | 2;
}

export class LootDrawer {
  private readonly names = new WeakMap<ItemInstance, string>();
  /** 열린 상자의 열린 시각(연출 시계) */
  private readonly opened = new Map<number, number>();
  constructor(private readonly art: Art, private readonly gfx: Gfx, private readonly text: PixelText) {}

  clear(): void {
    this.opened.clear();
  }
  openChest(id: number, t: number): void {
    if (!this.opened.has(id)) this.opened.set(id, t);
  }
  private iconId(d: DropState, harvest: number, t: number): string {
    if (d.kind === 'chest') {
      const tier = chestTier(harvest);
      const at = this.opened.get(d.id);
      if (at === undefined) return `icon/loot/chest${tier}_closed`;
      return t - at < 0.4 ? `icon/loot/chest${tier}_opening` : `icon/loot/chest${tier}_open`;
    }
    if (d.kind === 'item') return '';
    return lootIconId(d.kind, d.ref, d.amount);
  }
  quality(d: DropState): Quality | null {
    return d.beam ?? d.item?.quality ?? null;
  }
  /** 바닥: 그림자와 빛기둥 밑동 */
  floor(g: Ctx, cam: RunCamera, d: DropState): void {
    if (!cam.visible(d.x, d.y, 40)) return;
    const sh = this.gfx.shadow(d.kind === 'chest' ? 12 : 4);
    g.drawImage(sh, cam.sx(d.x) - (sh.width >> 1), cam.sy(d.y) - (sh.height >> 1));
  }
  /** 정렬된 층: 빛기둥과 아이콘 */
  body(g: Ctx, cam: RunCamera, d: DropState, t: number, harvest: number, light: Lighting): void {
    if (!cam.visible(d.x, d.y, 90)) return;
    const x = cam.sx(d.x);
    const y = cam.sy(d.y);
    const lift = Math.round(d.z * PX_PER_STUD);
    const q = this.quality(d);
    if (q && BEAM.has(q) && d.z < 0.3) {
      const beam = this.art.get(`vfx/loot/${q}`);
      const f = beam.frames[Math.floor((t + d.id * 0.37) * beam.fps) % beam.frames.length];
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = Math.min(1, d.age * 3);
      g.drawImage(this.gfx.canvas(f), x - beam.ax, y - beam.ay);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      light.add(d.x, d.y, q === 'magic' ? 22 : 34, QUALITY_COLOR[q], q === 'magic' ? 0.22 : 0.35, 0.7);
    }
    // 자석: 빠르게 끌려오면 꼬리를 남긴다
    const sp = Math.hypot(d.vx, d.vy);
    if (sp > 5 && d.kind !== 'chest') {
      const k = Math.min(1, (sp - 5) / 12);
      g.strokeStyle = q ? QUALITY_COLOR[q] : d.kind === 'gold' ? '#ffd34f' : '#f4ead6';
      g.globalAlpha = 0.6 * k;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - lift - 4);
      g.lineTo(Math.round(x - (d.vx / sp) * 10 * k), Math.round(y - lift - 4 - (d.vy / sp) * 10 * k));
      g.stroke();
      g.globalAlpha = 1;
    }
    let img: CanvasImageSource;
    let ax: number;
    let ay: number;
    if (d.kind === 'item' && d.item) {
      const s = this.art.itemIcon(d.item);
      const f = s.frames[0];
      img = this.gfx.canvas(f);
      ax = f.w >> 1;
      ay = f.h - 2;
    } else {
      const id = this.iconId(d, harvest, t);
      if (!this.art.has(id)) return;
      const s = this.art.get(id);
      const f = s.frames[s.loop ? Math.floor(t * s.fps) % s.frames.length : Math.min(s.frames.length - 1, Math.floor((t - (this.opened.get(d.id) ?? t)) * s.fps))];
      img = this.gfx.canvas(f);
      ax = s.ax;
      ay = s.ay;
    }
    // 바닥에 놓이면 살짝 떠서 숨쉰다
    const bob = d.z < 0.05 && d.kind !== 'chest' ? Math.round(Math.sin(t * 3 + d.id) * 1) - 1 : 0;
    g.drawImage(img, x - ax, y - ay - lift + bob);
  }
  /** 이번 프레임에 놓은 이름표 상자(겹치면 위로 쌓는다) */
  private readonly boxes: { x: number; y: number; w: number; h: number }[] = [];
  private nBoxes = 0;
  beginLabels(): void {
    this.nBoxes = 0;
  }
  /** 이름표(글자 층) */
  /** ui가 있으면 HUD 패널과 겹치는 이름표는 숨긴다 */
  label(g: Ctx, cam: RunCamera, d: DropState, near: boolean, ui?: UiRects): void {
    if (d.kind !== 'item' || !d.item || d.z > 0.3) return;
    const q = d.item.quality;
    if (!near && !ALWAYS_NAMED.has(q)) return;
    if (!cam.visible(d.x, d.y, 60)) return;
    let name = this.names.get(d.item);
    if (!name) {
      name = lootName(d.item);
      this.names.set(d.item, name);
    }
    const lab = this.text.label(name, 's', QUALITY_COLOR[q]);
    const w = lab.width + 2;
    const h = lab.height;
    const x = cam.sx(d.x) - (w >> 1);
    let y = cam.sy(d.y) - 30;
    // 먼저 놓인 이름표와 겹치면 그 위로 올린다
    for (let moved = true, n = 0; moved && n < 12; n++) {
      moved = false;
      for (let i = 0; i < this.nBoxes; i++) {
        const b = this.boxes[i];
        if (x < b.x + b.w && x + w > b.x && y < b.y + b.h && y + h > b.y) {
          y = b.y - h - 1;
          moved = true;
        }
      }
    }
    if (ui?.hits(x, y, w, h)) return;
    let box = this.boxes[this.nBoxes];
    if (!box) this.boxes.push((box = { x: 0, y: 0, w: 0, h: 0 }));
    this.nBoxes++;
    box.x = x;
    box.y = y;
    box.w = w;
    box.h = h;
    g.fillStyle = 'rgba(16,8,14,0.88)';
    g.fillRect(x, y, w, h);
    g.drawImage(lab, x + 1, y);
  }
}
