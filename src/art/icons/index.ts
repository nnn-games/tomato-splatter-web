// 아이콘 묶음 등록과 그림 id 규칙. 통합(src/art/index.ts)은 registerIcons 하나만 부르면 된다.
import type { ArtRegistry } from '../registry';
import { register as cards } from './cards';
import { register as crests } from './crests';
import { register as inputs } from './inputGlyphs';
import { register as items } from './items';
import { register as loot } from './loot';
import { register as motifs } from './motifSheet';
import { register as small } from './small';

export function registerIcons(reg: ArtRegistry): void {
  for (const f of [motifs, cards, items, loot, small, crests, inputs]) f(reg);
}
export { duplicateIcons, SCHOOL_BACK } from './cards';
export { inputGlyphId, keyGlyph, PAD_GLYPHS } from './inputGlyphs';
export { itemIconId } from './items';
export { STAT_GLYPH } from './small';

/** 전리품 종류 → 그림 id(DropState.kind·DropSpec와 짝) */
export function lootIconId(kind: 'gold' | 'rune' | 'gem' | 'potion' | 'heart' | 'xp' | 'chest', ref?: string, amount = 1): string {
  if (kind === 'gold') return `icon/gold/${amount >= 200 ? 4 : amount >= 60 ? 3 : amount >= 15 ? 2 : 1}`;
  if ((kind === 'rune' || kind === 'gem' || kind === 'potion') && ref) return `icon/${kind}/${ref}`;
  return `icon/loot/${kind === 'chest' ? 'chest1_closed' : kind}`;
}
