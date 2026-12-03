// 장비 재질 12종 → 램프 묶음. 데이터의 art.palette 이름과 같다.
import { glow, M, RAMPS as Q, type PixelBuf, type Ramp } from '../core';

export interface Mat { /** 날·판 */ m: Ramp; /** 이음쇠·테두리 */ t: Ramp; /** 손잡이·천 */ g: Ramp; /** 보석·빛 */ j: Ramp; /** 은은한 빛 */ glow?: string }

const ramp = (...c: string[]): Ramp => c.map((h) => (parseInt(h.slice(1) + 'ff', 16)) >>> 0);
/** 푸른 강철: 쇠보다 밝고 차갑다 */
export const STEEL: Ramp = ramp('#182343', '#3a5078', '#5f82a8', '#95b9d4', '#cfe6f2', '#fff8e6');
export const VERDANT: Ramp = ramp('#14302f', '#1f5546', '#3a8560', '#6cb57c', '#aedc96', '#eefcc8');
export const ROYAL: Ramp = ramp('#2f0a24', '#6a1230', '#a51f3a', '#d8434a', '#f58a6c', '#ffd9a8');
export const EMBER: Ramp = ramp('#1c0f1c', '#3a1c24', '#63302c', '#9c4a30', '#e07a30', '#ffd25a');
export const FROSTM: Ramp = ramp('#14224a', '#245a86', '#3f95bd', '#7accdf', '#bdf0f2', '#f6ffff');
export const STORMM: Ramp = ramp('#1a1440', '#372a7a', '#5a4ab4', '#8a7fe6', '#bdb8ff', '#fff6b0');
export const BONEM: Ramp = ramp('#2d283d', '#6e5a5a', '#a68f7c', '#d3c29e', '#f0e6c8', '#fffdf2');

export const MATS: Readonly<Record<string, Mat>> = {
  iron: { m: Q.iron, t: Q.darkIron, g: Q.leather, j: Q.ice },
  steel: { m: STEEL, t: Q.bronze, g: Q.clothBlue, j: Q.lightning },
  verdant: { m: VERDANT, t: Q.gold, g: Q.clothBrown, j: Q.leaf },
  bronze: { m: Q.bronze, t: Q.darkIron, g: Q.darkLeather, j: Q.tomato },
  obsidian: { m: Q.obsidian, t: Q.iron, g: Q.clothPurple, j: Q.crystal },
  bone: { m: BONEM, t: Q.leather, g: Q.darkLeather, j: Q.poison },
  ember: { m: EMBER, t: Q.darkIron, g: Q.darkLeather, j: Q.fire, glow: '#fb892a' },
  frost: { m: FROSTM, t: STEEL, g: Q.clothBlue, j: Q.ice, glow: '#95c9fb' },
  storm: { m: STORMM, t: Q.gold, g: Q.clothPurple, j: Q.lightning, glow: '#c09bf0' },
  royal: { m: ROYAL, t: Q.gold, g: Q.darkLeather, j: Q.ice },
  gold: { m: Q.gold, t: ROYAL, g: Q.clothRed, j: Q.tomato },
  crystal: { m: Q.crystal, t: Q.gold, g: Q.clothPurple, j: Q.ice },
};
export const matOf = (name: string): Mat => MATS[name] ?? MATS.iron;

/** 가장자리 후광: 바탕이 어두운 칸에서 원소 재질을 알아보게 한다 */
export function aura(b: PixelBuf, c: string | undefined, r = 1, a = 0.45): PixelBuf { if (c) glow(b, c, { radius: r, strength: a }); return b; }
export const CREAMY = M('cream');
