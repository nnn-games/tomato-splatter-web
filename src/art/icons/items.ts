// 장비 아이콘 등록: 베이스·고유·세트·룬워드. 그림 선택 규칙(itemIconId)도 여기 있다.
import type { ItemInstance } from '@/core/contracts';
import { ITEM_BASES } from '@/data/bases';
import { RUNEWORDS } from '@/data/runes';
import { SETS_A, UNIQUES_A } from '@/data/uniques/a';
import { SETS_B, UNIQUES_B } from '@/data/uniques/b';
import { blit, createBuf, type PixelBuf } from '../core';
import { limitOpaque } from './pen';
import type { ArtRegistry } from '../registry';
import { hashStr } from './hash';
import { hasShape } from '../weapons/shapes';
import { PALETTES, SHIELD_SHAPES, UNIQUE_ART, WEAPON_SHAPES, weaponIcon } from '../weapons';
import { armorIcon, ARMOR_SHAPES, setPieceIcon } from './armor';
import { runewordIcon } from './weapons';
import { MATS } from './materials';
import { qualityMark } from './qualityMark';

const byCode = new Map(ITEM_BASES.map((b) => [b.code, b]));
/** 무기와 방패는 손에 드는 그림에서 만든다. 칸에서 본 것과 손에 든 것이 같아야 한다 */
/** 테두리 한 줄에 불투명한 픽셀이 있는가(빛무리 같은 반투명은 빼고) */
export function touchesEdge(b: PixelBuf): boolean {
  for (let i = 0; i < b.w; i++) for (const y of [0, b.h - 1]) if (b.data[(y * b.w + i) * 4 + 3] >= 200) return true;
  for (let j = 0; j < b.h; j++) for (const x of [0, b.w - 1]) if (b.data[(j * b.w + x) * 4 + 3] >= 200) return true;
  return false;
}
/** 1픽셀 투명 여백을 지킨다: 테두리에 닿으면 덜 키워 다시 그리고, 끝내 닿으면 등록 단계에서 실패시킨다 */
export function fitIcon(make: (least: number, size: number) => PixelBuf, what: string, size = 24): PixelBuf {
  for (const least of [0.6, 0.54, 0.48]) { const b = make(least, size); if (!touchesEdge(b)) return b; }
  // 외곽선까지 size-2칸 안에 다 넣고 사방 1픽셀을 비운다
  const out = createBuf(size, size);
  blit(out, make(0, size - 2), 1, 1);
  if (touchesEdge(out)) throw new Error(`아이콘이 칸 테두리에 닿는다: ${what}`);
  return out;
}
/** 양손 무기 모양인가(양손검·양손도끼·양손둔기) */
export const twoHanded = (shapeId: string): boolean => /^(great|gaxe|maul)_/.test(shapeId);
/**
 * 칸 안의 무기 크기로 한손·양손을 가른다: 양손은 24칸 대각선을 끝까지(자루 끝 왼쪽 아래 → 머리 오른쪽 위),
 * 한손은 18칸으로 줄여 가운데에 둔다. 방패는 칸을 채운다.
 */
export function weaponFit(make: (least: number, size: number) => PixelBuf, shapeId: string, what = shapeId, inset = 0): PixelBuf {
  const full = shapeId.startsWith('shield') || twoHanded(shapeId), n = full ? 24 - inset * 2 : 18 - Math.min(inset, 1) * 2;
  if (n === 24) return fitIcon(make, what);
  const out = createBuf(24, 24);
  blit(out, fitIcon(make, what, n), (24 - n) / 2, (24 - n) / 2);
  return out;
}
/** 장비 칸 아이콘은 20색 안(시트 점검·caps 표). 무기 그림은 손에 든 그림과 같은 것을 줄이기만 한다 */
const itemArt = (shapeId: string, palette: string): PixelBuf => (hasShape(shapeId) ? limitOpaque(weaponFit((k, n) => weaponIcon({ shape: shapeId, palette }, n, k), shapeId), 20) : armorIcon(shapeId, palette));
/** 고유 무기도 바탕 무기의 한손·양손 크기 규칙을 따른다 */
const uniqueArt = (id: string, base: string): PixelBuf => weaponFit((k, n) => weaponIcon({ shape: '', palette: '', unique: id }, n, k), byCode.get(base)?.art.shape ?? 'great_a', id);
const baseArt = (code: string, inset = 0): PixelBuf => {
  const b = byCode.get(code);
  if (!b) throw new Error(`베이스 없음: ${code}`);
  return inset && hasShape(b.art.shape) ? weaponFit((k, n) => weaponIcon({ shape: b.art.shape, palette: b.art.palette }, n, k), b.art.shape, code, inset) : itemArt(b.art.shape, b.art.palette);
};
/** 룬워드가 기본으로 보여 줄 바탕 무기(목록·도감용) */
const rwDefaultBase = (rw: (typeof RUNEWORDS)[number]): string => `${rw.classes[0]}_${1 + (hashStr(rw.id) % 5)}_2`;
/** 같은 기본 바탕을 쓰는 룬워드끼리 손잡이 장식이 겹치지 않게 순번을 준다 */
const rwOrnament = (i: number): number => {
  const base = rwDefaultBase(RUNEWORDS[i]);
  return RUNEWORDS.slice(0, i).filter((r) => rwDefaultBase(r) === base).length + (hashStr(base) % 6);
};

/** 아이템 → 그림 id. 세트 부위는 setPiece가 있으면 전용 그림을 쓴다 */
export function itemIconId(item: Pick<ItemInstance, 'base' | 'quality' | 'unique' | 'runeword'> & { setPiece?: string }): string {
  if (item.unique && UNIQUE_ART[item.unique]) return `icon/unique/${item.unique}`;
  if (item.setPiece) return `icon/set/${item.setPiece}`;
  if (item.runeword) return `icon/runeword/${item.runeword}/${item.base}`;
  return `icon/base/${item.base}`;
}

export function register(reg: ArtRegistry): void {
  for (const b of ITEM_BASES) reg.add(`icon/base/${b.code}`, () => baseArt(b.code));
  // 재질을 바꿔 부르는 규칙: icon/item/<shape>/<palette>
  const shapes = [...WEAPON_SHAPES, ...SHIELD_SHAPES, ...Object.keys(ARMOR_SHAPES)];
  reg.prefix('icon/item/', (rest) => { const [s, p] = rest.split('/'); return itemArt(s, p); }, { match: (rest) => { const [s, p] = rest.split('/'); return shapes.includes(s) && (hasShape(s) ? p in PALETTES : p in MATS); }, ids: () => [] });
  for (const u of [...UNIQUES_A, ...UNIQUES_B]) reg.add(`icon/unique/${u.id}`, () => qualityMark(limitOpaque(UNIQUE_ART[u.id] ? uniqueArt(u.id, u.base) : baseArt(u.base), 16), 'unique'));
  for (const s of [...SETS_A, ...SETS_B]) for (const q of s.pieces) reg.add(`icon/set/${q.id}`, () => setPieceIcon(s.id, q.id, byCode.get(q.base)!.art.shape));
  reg.prefix('icon/runeword/', (rest) => { const [rw, base] = rest.split('/'); const i = RUNEWORDS.findIndex((r) => r.id === rw); return runewordIcon(baseArt(base, 2), i, RUNEWORDS[i]?.runes, rwOrnament(i)); }, { match: (rest) => { const [rw, base] = rest.split('/'); return RUNEWORDS.some((r) => r.id === rw) && byCode.has(base ?? ''); }, ids: () => RUNEWORDS.map((r) => `${r.id}/${rwDefaultBase(r)}`) });
}
