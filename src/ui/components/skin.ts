// 그림을 CSS 변수로: 9-슬라이스는 border-image 한 줄, 낱장은 배경 한 줄. 물리 픽셀 정수배로 미리 키운다.
import { UI_SLICES } from '@/art/ui/slices';
import type { Metrics } from './metrics';

export type IconUrl = (id: string, scale: number) => string;

/** PNG dataURL의 머리에서 크기를 읽는다. 그림이 뜨기 전에 자리를 잡기 위해서다 */
export function pngSize(url: string): { w: number; h: number } {
  const at = url.indexOf(',') + 1, head = url.slice(at, at + 40);
  try {
    const bin = atob(head.slice(0, head.length - (head.length % 4)));
    if (bin.slice(1, 4) !== 'PNG') return { w: 0, h: 0 };
    const u32 = (i: number): number => ((bin.charCodeAt(i) << 24) | (bin.charCodeAt(i + 1) << 16) | (bin.charCodeAt(i + 2) << 8) | bin.charCodeAt(i + 3)) >>> 0;
    return { w: u32(16), h: u32(20) };
  } catch {
    return { w: 0, h: 0 };
  }
}

const slug = (id: string): string => id.replace(/^ui\//, '').replace(/[/_]/g, '-');
/** 9-슬라이스 그림의 CSS 변수 이름. border-image에 그대로 쓴다 */
export const skinVar = (id: string): string => `--sk-${slug(id)}`;
/** 낱장 그림의 CSS 변수 이름. background에 그대로 쓴다 */
export const imageVar = (id: string): string => `--im-${slug(id)}`;

/** 늘이지 않고 깔기만 하는 채움 */
const TILES = ['life', 'mana', 'xp', 'weaponxp', 'shield', 'stagger', 'elite', 'boss', 'bossghost', 'card', 'harvest', 'train'].map((n) => `ui/bar/${n}`);
const IMAGES = ['ui/check/on', 'ui/check/off', 'ui/toggle/on', 'ui/toggle/off', 'ui/slider/knob', 'ui/slider/knob_hover', 'ui/spinner', 'ui/chevron/down', 'ui/chevron/up'];
/** 아이템 칸만 자기 배율을 쓴다 */
const SLOTS = ['empty', 'hover', 'selected', 'locked', 'normal', 'magic', 'rare', 'unique', 'set', 'runeword'].map((n) => `ui/slot/${n}`);
/** 커서와 짚는 자리(art의 CURSOR_HOT과 같은 값) */
const CURSORS: readonly (readonly [id: string, x: number, y: number, fallback: string])[] = [['ui/cursor/normal', 1, 1, 'default'], ['ui/cursor/hover', 7, 2, 'pointer']];

export interface Skin { vars: Record<string, string>; urls: string[] }

export function buildSkin(icon: IconUrl, m: Pick<Metrics, 'k' | 'slotK' | 'dpr'>): Skin {
  const vars: Record<string, string> = {}, urls: string[] = [];
  const css = (n: number): string => `${n / m.dpr}px`;
  const load = (id: string, k: number): string => {
    const u = icon(id, k);
    if (u) urls.push(u);
    return u;
  };
  for (const [id, slice] of Object.entries(UI_SLICES)) {
    const u = load(id, m.k);
    if (!u) continue;
    const s = slice.map((n) => n * m.k);
    vars[skinVar(id)] = `url("${u}") ${s.join(' ')} fill / ${s.map(css).join(' ')} / 0 repeat`;
  }
  const image = (id: string, k: number, repeat: string): void => {
    const u = load(id, k);
    if (!u) return;
    const { w, h } = pngSize(u);
    vars[imageVar(id)] = `url("${u}") 0 0 / ${css(w)} ${css(h)} ${repeat}`;
  };
  for (const id of TILES) image(id, m.k, 'repeat-x');
  for (const id of IMAGES) image(id, m.k, 'no-repeat');
  for (const id of SLOTS) image(id, m.slotK, 'no-repeat');
  // 브라우저는 큰 커서를 버리므로 2배를 넘기지 않는다.
  const ck = Math.min(2, Math.max(1, Math.round(m.k / m.dpr)));
  for (const [id, x, y, fallback] of CURSORS) {
    const u = load(id, ck);
    if (u) vars[imageVar(id)] = `url("${u}") ${x * ck} ${y * ck}, ${fallback}`;
  }
  return { vars, urls };
}

export const skinCss = (selector: string, vars: Readonly<Record<string, string>>): string => `${selector}{${Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';')}}`;
