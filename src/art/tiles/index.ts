// 타일 등록: tile/{tileset}/{이름}과 전장 규칙 물체(prop/rule_*).

import { lazySprite } from '../enemies/rig';
import { still, type ArtRegistry } from '../registry';
import { deco, voidTile, VOID_FRAMES } from './decos';
import { emblem } from './emblems';
import { floorBlock } from './floors';
import { TILESETS } from './kit';
import { registerRules } from './rules';
import { floorEdge, wallCorner, wallSide, wallSouth, wallTile } from './walls';

export { arenaGround, GROUND_MARGIN, type GroundSheet } from './ground';
export { kitOf, TILESETS } from './kit';

const TL = { ax: 0, ay: 0 };
export function registerTiles(reg: ArtRegistry): void {
  for (const set of TILESETS) {
    const p = `tile/${set}/`;
    for (let i = 0; i < 8; i++) reg.add(`${p}floor_${i}`, () => still(floorBlock(set, i).toBuf(), TL));
    for (let i = 0; i < 6; i++) reg.add(`${p}deco_${i}`, () => still(deco(set, i), { ax: 24, ay: 20 }));
    for (let i = 0; i < 4; i++) reg.add(`${p}wall_${i}`, () => still(wallTile(set, i), TL));
    reg.add(`${p}wall_w`, () => still(wallSide(set, 'w'), TL)).add(`${p}wall_e`, () => still(wallSide(set, 'e'), TL)).add(`${p}wall_s`, () => still(wallSouth(set), TL));
    for (const c of ['nw', 'ne', 'sw', 'se'] as const) reg.add(`${p}wall_${c}`, () => still(wallCorner(set, c), TL));
    for (const c of ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const) reg.add(`${p}edge_${c}`, () => still(floorEdge(set, c), TL));
    reg.add(`${p}emblem`, () => still(emblem(set), { ax: 64, ay: 64 }));
    const n = VOID_FRAMES[set] ?? 1;
    reg.add(`${p}void`, () => lazySprite(n, (i) => voidTile(set, i / n), { fps: n > 8 ? 6 : 5, loop: n > 1, ...TL }));
  }
  registerRules(reg);
}
export { registerTiles as register };
