// 모티프 하나를 32×32 투명 바탕 아이콘으로 등록한다(도움말·토스트·업적에서 그대로 쓴다).
import type { ArtRegistry } from '../registry';
import { layer, Pen, RAMPS as Q } from './pen';
import { drawMotif, MOTIF_NAMES, MOTIFS_C, type MotifName } from './motifsC';
import { MOTIFS_A } from './motifsA';
import type { Ramp } from '../core';

/** 모티프가 가장 자연스러운 기본 색 */
export function motifRamps(name: MotifName): [Ramp, Ramp] {
  const one: Partial<Record<MotifName, [Ramp, Ramp]>> = {
    tomato: [Q.tomato, Q.leaf], peeled: [Q.tomato, Q.leaf], mushy: [Q.tomato, Q.leaf], bubbles: [Q.tomato, Q.tomato], squashed: [Q.tomato, Q.tomato], iceBreak: [Q.ice, Q.ice], seed: [Q.seed, Q.leaf], seedMine: [Q.leather, Q.leaf], seeds: [Q.seed, Q.seed], jar: [Q.leather, Q.tomato], sugar: [Q.clothWhite, Q.tomato], target: [Q.tomato, Q.gold], eyeMark: [Q.crystal, Q.tomato],
    shield: [Q.iron, Q.clothBlue], guardDome: [Q.ice, Q.ice], cracked: [Q.stone, Q.darkStone], cloak: [Q.clothBlue, Q.clothWhite], hull: [Q.leather, Q.flesh], uturn: [Q.gold, Q.gold], cauldron: [Q.darkIron, Q.tomato], boot: [Q.leather, Q.gold], gauntlet: [Q.iron, Q.leather], fist: [Q.iron, Q.leather], palm: [Q.skin, Q.gold], heart: [Q.tomato, Q.tomato],
    roll: [Q.clothBlue, Q.ice], wings: [Q.bone, Q.bone], footsteps: [Q.lightning, Q.lightning], furnace: [Q.fire, Q.stone], coal: [Q.fire, Q.darkStone], meteor: [Q.fire, Q.darkStone], lava: [Q.fire, Q.darkStone], ladle: [Q.fire, Q.darkIron], bellows: [Q.fire, Q.leather], chimney: [Q.fire, Q.copper], fireGround: [Q.fire, Q.earth], wisp: [Q.ice, Q.ice], sun: [Q.gold, Q.gold],
    axe: [Q.iron, Q.wood], axeSpin: [Q.iron, Q.wood], twinAxe: [Q.iron, Q.wood], hammer: [Q.stone, Q.wood], mace: [Q.iron, Q.wood], anvil: [Q.darkIron, Q.fire], needle: [Q.iron, Q.ice], thrust: [Q.iron, Q.iron], spiritBlade: [Q.lightning, Q.darkIron], sword: [Q.iron, Q.gold], greatsword: [Q.iron, Q.gold], whetstone: [Q.iron, Q.stone],
    thunder: [Q.lightning, Q.darkStone], cloud: [Q.stone, Q.stone], stake: [Q.lightning, Q.wood], coil: [Q.lightning, Q.darkStone], feather: [Q.clothWhite, Q.bone], magnet: [Q.lightning, Q.clothRed], drum: [Q.lightning, Q.clothRed], rain: [Q.water, Q.water], iceBlock: [Q.ice, Q.tomato],
    roots: [Q.wood, Q.wood], sprout: [Q.leaf, Q.earth], spore: [Q.crystal, Q.poison], poisonCloud: [Q.poison, Q.poison], bite: [Q.vine, Q.gold], golem: [Q.moss, Q.vine], vineling: [Q.leaf, Q.leaf], sprite: [Q.gold, Q.leaf], vine: [Q.vine, Q.leaf], thorns: [Q.leaf, Q.bone], tree: [Q.leaf, Q.wood], fallTree: [Q.leaf, Q.wood], stump: [Q.leather, Q.wood], bee: [Q.gold, Q.darkLeather], hive: [Q.gold, Q.gold], flower: [Q.crystal, Q.gold], petals: [Q.crystal, Q.crystal], wheat: [Q.gold, Q.moss], scarecrow: [Q.clothBlue, Q.sand], burr: [Q.leaf, Q.leather], plow: [Q.iron, Q.wood], shovel: [Q.iron, Q.wood], dew: [Q.ice, Q.leaf], bowl: [Q.ice, Q.copper], leafBig: [Q.leaf, Q.leaf], leaves: [Q.leaf, Q.leaf], bell: [Q.gold, Q.darkIron], bellRing: [Q.gold, Q.gold],
    quake: [Q.stone, Q.gold], crackGround: [Q.earth, Q.fire], ripple: [Q.gold, Q.gold], swirl: [Q.dark, Q.dark], pullIn: [Q.crystal, Q.crystal], burstLines: [Q.gold, Q.gold], arrowsUp: [Q.leaf, Q.leaf], hourglass: [Q.sand, Q.wood], clock: [Q.tomato, Q.gold], gear: [Q.bronze, Q.darkIron], piston: [Q.bronze, Q.iron], crown: [Q.gold, Q.tomato], moon: [Q.gold, Q.gold], eclipse: [Q.fire, Q.obsidian], star: [Q.gold, Q.gold], stars: [Q.gold, Q.gold], comet: [Q.ice, Q.gold], tornado: [Q.stone, Q.stone], wind: [Q.clothWhite, Q.clothWhite], sand: [Q.sand, Q.sand], tide: [Q.water, Q.water], anchor: [Q.darkIron, Q.iron], page: [Q.bone, Q.darkStone], pages: [Q.bone, Q.darkStone], book: [Q.clothPurple, Q.darkStone], stamp: [Q.tomato, Q.gold], ink: [Q.obsidian, Q.clothWhite], flask: [Q.poison, Q.leather], flasks: [Q.fire, Q.ice], mortar: [Q.stone, Q.wood], mirror: [Q.obsidian, Q.gold], rift: [Q.dark, Q.dark], crystal: [Q.crystal, Q.crystal], boneHand: [Q.bone, Q.bone], grave: [Q.stone, Q.earth], gate: [Q.stone, Q.wood], net: [Q.vine, Q.vine], horn: [Q.bone, Q.gold], swallow: [Q.clothBlue, Q.clothWhite], seasons: [Q.gold, Q.gold], nail: [Q.iron, Q.gold], thread: [Q.ice, Q.wood], chain: [Q.iron, Q.iron],
  };
  if (one[name]) return one[name]!;
  if (name in MOTIFS_A) return /fire|flame|ember|breath/.test(name) ? [Q.fire, Q.fire] : /splat|pop|drop|pool|pulp|chain|tomato/.test(name) ? [Q.tomato, Q.tomato] : [Q.iron, Q.iron];
  if (name in MOTIFS_C) return [Q.iron, Q.gold];
  return /bolt|orb/.test(name) ? [Q.lightning, Q.lightning] : [Q.ice, Q.ice];
}

export function register(reg: ArtRegistry): void {
  for (const n of MOTIF_NAMES) reg.add(`icon/motif/${n}`, () => layer(32, 32, (b) => { const [r, k] = motifRamps(n); drawMotif(n, new Pen(b), r, k); }));
}
