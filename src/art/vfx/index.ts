// 효과 그림 등록.
import type { ArtRegistry } from '../registry';
import { registerAuras } from './auras';
import { registerImpact } from './impact';
import { registerParticles } from './particles';
import { registerProjectiles } from './projectiles';
import { registerSlash } from './slash';
import { registerStrikes } from './strikes';
import { registerSummons } from './summons';
import { registerZones } from './zones';
export function registerVfx(reg: ArtRegistry): void { registerSlash(reg); registerImpact(reg); registerProjectiles(reg); registerZones(reg); registerStrikes(reg); registerAuras(reg); registerSummons(reg); registerParticles(reg); }
export const register = registerVfx;
export * from './resolve';
export { VFX_PALS, vfxPal, isPal, palFromColor, type VfxPalName } from './palette';
export { DIRS, dirOf, dirAngle, afterimageInk } from './slash';
export { boltPath, boltBuf, linkBuf, beamBuf, type PlacedBuf, type BoltPath } from './strikes';
export { telegraphBuf, telegraphPal, hatchTile, type TelegraphShape } from './auras';
export { PROJ, projSprite } from './projectiles';
export { ZONES } from './zones';
export { BITS, AMBIENT, bitSprite } from './particles';
export { SUMMON_UNITS, summonSprite } from './summons';
