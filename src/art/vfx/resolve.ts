// vfx 힌트(이름) + 원소 + 효과 종류 → 그릴 그림. 데이터에 적힌 이름은 모두 표에 있고, 모르는 이름은 낱말·원소로 고른다.
//
// 쓰는 법: const pick = resolveVfx('juice', 'physical', 'explode'); art.get(vfxId(pick, { radius: 5 * 8 }))
// 크기는 모두 픽셀(스터드 × 8)로 넣는다. 반지름은 4px, 각도는 15도로 묶어 캐시가 불어나지 않게 한다.
import type { Effect, Element, EnemyAttack, SwingDef, WeaponClass, HitTag } from '@/core/contracts';
import { palFromColor } from './palette';
import { PROJ, PROJ_ALIAS } from './projectiles';
import { dirOf } from './slash';
import { ZONES, ZONE_ALIAS } from './zones';

/** 효과 종류. 시뮬레이션의 ProjectileState는 'shot', ZoneState는 'zone', OrbitState는 'orbit'으로 부른다. */
export type VfxKind = Effect['k'] | EnemyAttack['k'];
export type VfxFamily = 'slash' | 'thrust' | 'whirl' | 'crescent' | 'surge' | 'dash' | 'nova' | 'boom' | 'crack' | 'juice' | 'proj' | 'zone' | 'strike' | 'beam' | 'link' | 'hit' | 'heal' | 'buff' | 'shield' | 'dust';
export interface VfxPick {
  /** 데이터에 적힌 이름(없으면 '') */ name: string; family: VfxFamily;
  /** 크기·방향을 붙이기 전의 그림 id. link는 그림이 아니라 boltBuf/linkBuf로 그린다 */ id: string; pal: string;
  /** floor 바닥(몸 아래) · body 몸과 y정렬 · over 몸 위 · air 가장 위 */ layer: 'floor' | 'body' | 'over' | 'air';
  /** 붙일 수 있는 매개 */ params: readonly ('r' | 'a' | 'd' | 'w' | 'n' | 'l' | 'f')[];
  /** 밝은 빛이면 캔버스 'lighter'로 얹어도 좋다 */ add: boolean;
  /** 떨어지는 물체(strike·lob): 하늘에서 내려온다 */ fall?: string;
  /** 끝나거나 닿을 때 이어 그릴 그림 */ impact?: VfxPick;
  /** 바닥에 함께 깔 균열·고리 */ floor?: VfxPick;
  /** 튀는 조각 */ bits: readonly { id: string; n: number }[];
  /** 사슬의 모양 */ link?: 'bolt' | 'vine' | 'juice' | 'light';
  /** 권장 흔들림 0~1 */ shake: number;
}

/* ───────────────────────── 주제 ───────────────────────── */

interface Theme {
  el: Element; pal: string; /** 원소가 달라도 제 색을 지킨다 */ keep?: boolean;
  cls: WeaponClass; nova: string; boom: string; zone: string; proj: string; strike: string; fall?: string; surge: string | null; dash: string; beam: string; link: NonNullable<VfxPick['link']>; crack: string;
  /** 원형 효과의 기본 모양 */ circle: 'nova' | 'boom' | 'crack' | 'juice'; bits: readonly (readonly [string, number])[];
}
const T = (o: Partial<Theme> & Pick<Theme, 'el' | 'pal'>): Theme => ({ cls: 'sword2h', nova: 'plain', boom: o.el, zone: 'sanctuary', proj: 'orb', strike: 'pillar', surge: null, dash: 'plain', beam: 'ray', link: 'light', crack: 'rock', circle: 'boom', bits: [['spark', 6]], ...o });

const THEMES = {
  blade: T({ el: 'physical', pal: 'physical', nova: 'slash', zone: 'wind', proj: 'blade', strike: 'pillar', fall: 'bigSword', dash: 'slash', circle: 'nova', bits: [['spark', 8]] }),
  chop: T({ el: 'physical', pal: 'physical', cls: 'axe2h', nova: 'slash', zone: 'wind', proj: 'axe', dash: 'slash', circle: 'nova', bits: [['spark', 5], ['dropTail', 4]] }),
  smash: T({ el: 'physical', pal: 'physical', cls: 'mace2h', proj: 'rock', fall: 'slab', surge: 'quake', circle: 'crack', bits: [['stoneBit', 10], ['puff', 4]] }),
  quake: T({ el: 'physical', pal: 'light', cls: 'mace2h', zone: 'sand', proj: 'rock', strike: 'crystal', fall: 'rock', surge: 'quake', circle: 'crack', bits: [['stoneBit', 12], ['puff', 5]] }),
  fire: T({ el: 'fire', pal: 'fire', nova: 'fire', zone: 'fire', proj: 'fireball', strike: 'flame', fall: 'meteor', surge: 'fire', beam: 'breath', circle: 'boom', bits: [['flame', 5], ['ember', 8]] }),
  lava: T({ el: 'fire', pal: 'lava', cls: 'mace2h', nova: 'fire', boom: 'fire', zone: 'lava', proj: 'lavaBlob', strike: 'flame', fall: 'lavaBlob', surge: 'fire', beam: 'breath', bits: [['flame', 6], ['stoneBit', 4]] }),
  frost: T({ el: 'cold', pal: 'cold', nova: 'frost', zone: 'frost', proj: 'icicle', strike: 'icicle', fall: 'icicle', surge: 'frost', crack: 'frost', circle: 'boom', bits: [['iceBit', 9], ['snow', 6]] }),
  snow: T({ el: 'cold', pal: 'snow', cls: 'mace2h', nova: 'frost', boom: 'cold', zone: 'frost', proj: 'snowball', strike: 'icicle', fall: 'snowball', surge: 'frost', crack: 'frost', circle: 'boom', bits: [['snow', 10], ['puff', 4]] }),
  storm: T({ el: 'lightning', pal: 'lightning', nova: 'bolt', zone: 'shock', proj: 'spark', strike: 'bolt', dash: 'bolt', beam: 'bolt', link: 'bolt', circle: 'boom', bits: [['arc', 6], ['spark', 5]] }),
  spore: T({ el: 'poison', pal: 'poison', nova: 'leaf', zone: 'mold', proj: 'spore', strike: 'geyser', fall: 'seedBomb', link: 'vine', circle: 'boom', bits: [['bubble', 6], ['pollen', 5]] }),
  toxic: T({ el: 'poison', pal: 'poison', nova: 'leaf', zone: 'poison', proj: 'spore', strike: 'geyser', fall: 'flask', link: 'juice', circle: 'boom', bits: [['bubble', 8], ['drop', 4]] }),
  vine: T({ el: 'poison', pal: 'vine', keep: true, cls: 'axe2h', nova: 'leaf', boom: 'poison', zone: 'vine', proj: 'thorn', strike: 'root', fall: 'seedBomb', link: 'vine', crack: 'root', circle: 'crack', bits: [['leafBit', 8]] }),
  juice: T({ el: 'physical', pal: 'splat', cls: 'mace2h', nova: 'plain', boom: 'fire', zone: 'juice', proj: 'juice', strike: 'geyser', fall: 'seedBomb', surge: 'water', link: 'juice', circle: 'juice', bits: [['drop', 8], ['seed', 4], ['pulp', 3]] }),
  water: T({ el: 'cold', pal: 'water', keep: true, nova: 'sound', boom: 'cold', zone: 'water', proj: 'wave', strike: 'geyser', fall: 'anchor', surge: 'water', link: 'juice', circle: 'boom', bits: [['drop', 8], ['rainSplash', 3]] }),
  wind: T({ el: 'physical', pal: 'wind', nova: 'slash', zone: 'wind', proj: 'blade', surge: 'gust', circle: 'nova', bits: [['windLine', 4], ['leafBit', 5]] }),
  light: T({ el: 'fire', pal: 'light', keep: true, nova: 'rune', boom: 'light', zone: 'light', proj: 'ray', strike: 'pillar', fall: 'sun', circle: 'boom', bits: [['glow', 7], ['mote', 6]] }),
  dark: T({ el: 'physical', pal: 'dark', keep: true, nova: 'rune', boom: 'dark', zone: 'gravity', proj: 'dark', strike: 'pillar', circle: 'boom', bits: [['mote', 8]] }),
  moon: T({ el: 'cold', pal: 'moon', keep: true, nova: 'slash', boom: 'light', zone: 'light', proj: 'moonAxe', strike: 'pillar', fall: 'bigSword', circle: 'boom', bits: [['starTwinkle', 5], ['glow', 5]] }),
  star: T({ el: 'lightning', pal: 'light', keep: true, nova: 'rune', boom: 'light', zone: 'light', proj: 'star', strike: 'pillar', fall: 'star', circle: 'boom', bits: [['star', 5], ['glow', 5]] }),
  crystal: T({ el: 'lightning', pal: 'crystal', keep: true, nova: 'frost', boom: 'cold', zone: 'shock', proj: 'shard', strike: 'crystal', fall: 'crystal', crack: 'frost', circle: 'boom', bits: [['iceBit', 9], ['glow', 4]] }),
  bone: T({ el: 'physical', pal: 'bone', keep: true, nova: 'plain', zone: 'dark', proj: 'bone', strike: 'hand', fall: 'bone', circle: 'crack', bits: [['boneBit', 8]] }),
  paper: T({ el: 'physical', pal: 'bone', keep: true, nova: 'rune', boom: 'light', zone: 'sanctuary', proj: 'page', strike: 'pillar', fall: 'book', circle: 'nova', bits: [['paperBit', 8]] }),
  ink: T({ el: 'physical', pal: 'ink', keep: true, nova: 'plain', boom: 'dark', zone: 'dark', proj: 'glyph', circle: 'boom', bits: [['drop', 6]] }),
  sound: T({ el: 'physical', pal: 'gold', nova: 'sound', zone: 'sanctuary', proj: 'bell', fall: 'bell', circle: 'nova', bits: [['ring', 2], ['glow', 4]] }),
  iron: T({ el: 'physical', pal: 'darkIron', keep: true, cls: 'mace2h', nova: 'plain', zone: 'smoke', proj: 'gear', strike: 'crystal', fall: 'anchor', circle: 'crack', bits: [['metalBit', 8], ['spark', 6]] }),
  forge: T({ el: 'fire', pal: 'fire', cls: 'mace2h', nova: 'sound', boom: 'fire', zone: 'fire', proj: 'fireball', strike: 'flame', fall: 'slab', circle: 'crack', bits: [['spark', 10], ['ember', 6]] }),
  coin: T({ el: 'physical', pal: 'gold', keep: true, nova: 'sound', boom: 'light', proj: 'coin', fall: 'bill', zone: 'sanctuary', circle: 'nova', bits: [['coinBit', 8]] }),
  sand: T({ el: 'physical', pal: 'sand', keep: true, nova: 'plain', zone: 'sand', proj: 'sand', surge: 'gust', circle: 'boom', bits: [['sandGrain', 8], ['puff', 5]] }),
  smoke: T({ el: 'physical', pal: 'smoke', keep: true, nova: 'plain', zone: 'smoke', proj: 'smoke', fall: 'smoke', circle: 'boom', bits: [['puff', 8]] }),
  obsidian: T({ el: 'physical', pal: 'obsidian', keep: true, cls: 'axe2h', nova: 'frost', boom: 'dark', zone: 'dark', proj: 'obsidian', strike: 'crystal', fall: 'obsidian', crack: 'rock', circle: 'crack', bits: [['stoneBit', 8]] }),
  time: T({ el: 'physical', pal: 'gold', keep: true, nova: 'rune', boom: 'light', zone: 'sanctuary', proj: 'gear', fall: 'gear', circle: 'nova', bits: [['metalBit', 5], ['glow', 4]] }),
  heal: T({ el: 'poison', pal: 'heal', keep: true, nova: 'leaf', boom: 'poison', zone: 'bloom', proj: 'seed', link: 'vine', circle: 'nova', bits: [['petal', 6], ['pollen', 6]] }),
} as const;
export type ThemeName = keyof typeof THEMES;
const BY_ELEMENT: Readonly<Record<Element, ThemeName>> = { physical: 'blade', fire: 'fire', cold: 'frost', lightning: 'storm', poison: 'spore' };

interface Spec { t: ThemeName; pal?: string; keep?: boolean; proj?: string; zone?: string; fall?: string; strike?: string; cls?: WeaponClass; arc?: 'slash' | 'thrust' | 'crack' | 'cone'; circle?: Theme['circle']; nova?: string; big?: boolean; line?: 'thrust' | 'beam' | 'surge' | 'crack'; surge?: string }
const S = (t: ThemeName, o: Omit<Spec, 't'> = {}): Spec => ({ t, ...o });

/** 데이터에서 쓰는 이름 전부(2026-12 기준). */
export const VFX_NAMES: Readonly<Record<string, Spec>> = {
  // 무기
  slash: S('blade'), slashBig: S('blade', { big: true }), slash_trail: S('blade'), slash_ring: S('blade', { circle: 'nova' }), blade_wave: S('blade'), crescent: S('blade'), dashSlash: S('blade'), redSlash: S('blade', { pal: 'splat', keep: true }), riftSlash: S('dark', { pal: 'dark' }), galeSlash: S('wind'), windBlade: S('wind'), windDash: S('wind'), gust: S('wind'), tornado: S('wind'), tornadoAxe: S('wind', { proj: 'tornadoAxe' }),
  thrust: S('blade', { arc: 'thrust' }), thrustBig: S('blade', { arc: 'thrust', big: true }), needle: S('frost', { pal: 'snow', proj: 'needle', line: 'thrust', arc: 'thrust' }), needleBig: S('frost', { pal: 'snow', proj: 'needle', line: 'thrust', arc: 'thrust', big: true }), inkThrust: S('ink', { arc: 'thrust' }), boltLance: S('storm', { line: 'thrust' }),
  chop: S('chop'), chopBig: S('chop', { big: true }), chopFire: S('fire', { cls: 'axe2h' }), chopFrost: S('frost', { cls: 'axe2h' }), chopBolt: S('storm', { cls: 'axe2h' }), chopPoison: S('toxic', { cls: 'axe2h' }), leapChop: S('chop', { circle: 'crack' }), axe: S('chop', { circle: 'nova' }), moonAxe: S('moon', { proj: 'moonAxe' }), grind: S('iron', { pal: 'physical', cls: 'axe2h' }), sweepBig: S('chop', { big: true }),
  smashBig: S('smash', { big: true }), groundSmash: S('quake', { big: true }), shieldBash: S('smash', { pal: 'light' }), stamp: S('coin', { pal: 'splat', circle: 'crack' }), piston: S('iron', { circle: 'crack' }), anvil: S('forge', { circle: 'crack' }), bellows: S('fire', { arc: 'cone' }), fist: S('juice', { fall: 'fist', strike: 'geyser' }),
  quake: S('quake'), aftershock: S('quake'), tideSlam: S('water', { circle: 'crack' }), rootSlam: S('vine', { circle: 'crack' }), treeFall: S('vine', { line: 'crack', pal: 'wood' }), treeRing: S('vine', { circle: 'nova', nova: 'sound', pal: 'wood' }),
  anchorSweep: S('water', { cls: 'mace2h', circle: 'nova' }), anchorFall: S('iron', { fall: 'anchor', pal: 'water' }), cometSweep: S('moon'), cometLand: S('moon', { circle: 'boom' }), cometRide: S('moon'),
  // 불
  ember: S('fire'), emberOrb: S('fire', { proj: 'emberOrb' }), fire: S('fire'), fire_burst: S('fire', { circle: 'boom' }), fire_nova: S('fire', { circle: 'nova' }), fire_wave: S('fire'), fire_ground: S('fire'), fire_breath: S('fire'), lava: S('lava'), lavaPour: S('lava', { line: 'surge' }), magma: S('lava'), fissure: S('lava'), steamBurst: S('smoke', { pal: 'snow' }), sun: S('light', { proj: 'sun', pal: 'fire' }), sunbeam: S('light'), sunfall: S('light', { pal: 'fire', strike: 'pillar', fall: 'sun' }), mirage: S('sand', { pal: 'fire' }),
  // 서리
  frost: S('frost'), frost_burst: S('frost'), frost_shatter: S('frost'), frost_ring: S('frost', { circle: 'nova' }), frost_shard: S('frost'), frost_pond: S('frost'), frost_lance: S('frost', { proj: 'iceNeedle' }), frost_husk: S('frost'), frost_gust: S('frost', { arc: 'cone' }), frostPatch: S('frost'), frostNova: S('frost', { circle: 'nova' }), icicle: S('frost', { circle: 'crack', line: 'crack' }), iceNeedle: S('frost', { proj: 'iceNeedle' }), iceShatter: S('frost'), ice: S('frost'), snowball: S('snow'), snowBoulder: S('snow'), snowPatch: S('snow'), glass: S('snow', { proj: 'glass', pal: 'snow', keep: true }),
  // 번개
  bolt: S('storm'), spark: S('storm'), storm_bolt: S('storm'), storm_chain: S('storm'), storm_step: S('storm'), storm_stake: S('storm'), stormPillar: S('storm', { strike: 'pillar' }), static: S('storm'), orb: S('storm', { proj: 'orb' }), orbBig: S('storm', { proj: 'orb' }), cloud: S('storm', { proj: 'cloud', fall: 'cloud' }), meteor: S('fire', { proj: 'meteor', fall: 'meteor', circle: 'boom' }),
  // 독 · 덩굴
  spore: S('spore'), toxic: S('toxic'), mold: S('spore', { zone: 'mold' }), brew: S('toxic', { zone: 'brew' }), flask: S('toxic', { proj: 'flask', fall: 'flask' }), flaskBurst: S('toxic'), thorn: S('vine'), roots: S('vine'), leaf: S('vine', { proj: 'leaf' }), seed: S('vine', { proj: 'seed', pal: 'seed' }), seedBomb: S('juice', { proj: 'seedBomb', fall: 'seedBomb' }), seed_mine: S('juice', { proj: 'seedBomb' }), darkSeed: S('dark', { proj: 'dark' }), acorn: S('vine', { proj: 'acorn', fall: 'acorn', pal: 'wood' }), vine_seed: S('vine', { proj: 'seedBomb' }), vine_sprout: S('vine'), vine_thicket: S('vine'), vine_spore: S('spore'), vine_bloom: S('heal'),
  // 과즙
  juice: S('juice'), juice_burst: S('juice'), juiceBurst: S('juice', { big: true }), juice_pop: S('juice'), juice_spray: S('juice', { arc: 'cone' }), juice_pool: S('juice'), juice_swirl: S('juice', { zone: 'whirlpool', pal: 'splat', keep: true }),
  // 물 · 바람 · 모래
  tideWave: S('water'), whirlpool: S('water', { zone: 'whirlpool' }), bubble: S('water', { proj: 'bubble' }), sand: S('sand'), sandstorm: S('sand'), salt: S('snow', { proj: 'salt', fall: 'salt', keep: true }), feather: S('wind', { proj: 'feather', pal: 'snow' }),
  // 별 · 달 · 빛 · 어둠
  star: S('star'), stardust: S('star', { proj: 'stardust', pal: 'moon' }), starTap: S('star', { cls: 'mace2h' }), starNail: S('star', { circle: 'boom' }), fallingStar: S('star', { fall: 'star', pal: 'moon' }), moonSword: S('moon', { fall: 'bigSword', strike: 'pillar' }), eclipse: S('moon', { cls: 'sword2h', big: true, pal: 'dark' }), midnight: S('dark', { pal: 'moon', circle: 'boom' }), voidRift: S('dark', { zone: 'gravity' }), rift: S('dark', { line: 'crack' }), riftClose: S('dark', { circle: 'boom' }), ghostOrb: S('moon', { proj: 'ghost' }), dot: S('frost', { proj: 'dot' }), echo: S('sound', { proj: 'bell', pal: 'lightning', keep: true }), resonance: S('sound'), resonanceArc: S('sound', { pal: 'gold' }),
  // 소리 · 종이 · 시간 · 쇠 · 뼈
  bell: S('sound', { circle: 'nova' }), drumRing: S('sound', { circle: 'nova', pal: 'lightning' }), page: S('paper'), page_burst: S('paper', { circle: 'boom' }), pageTurn: S('paper'), book: S('paper', { proj: 'book', fall: 'book' }), glyph: S('ink', { proj: 'glyph', pal: 'dark' }), tick: S('time', { circle: 'nova' }), gear: S('iron', { proj: 'gear' }), screw: S('iron', { proj: 'screw', fall: 'screw', pal: 'iron' }), slab: S('smash', { proj: 'slab', fall: 'slab', pal: 'stone' }), coin: S('coin'), billDrop: S('coin', { fall: 'bill', pal: 'splat', circle: 'crack' }), bone: S('bone'), boneHand: S('bone', { strike: 'hand' }), boneGate: S('bone', { circle: 'crack' }), bat: S('dark', { proj: 'bat' }), smoke: S('smoke'), smokeBall: S('smoke'),
  // 수정 · 흑요석 · 거울
  shard: S('crystal', { proj: 'shard' }), crystal: S('crystal', { proj: 'crystal', fall: 'crystal' }), crystalBurst: S('crystal'), crystalRise: S('crystal', { strike: 'crystal' }), crystalTrap: S('crystal', { proj: 'crystal' }), obsidianShard: S('obsidian'), obsidianCrack: S('obsidian', { line: 'crack' }), mirrorTap: S('crystal', { pal: 'snow', circle: 'nova', cls: 'mace2h' }),
};

/** 낱말로 주제를 짐작한다(앞이 먼저). 표에 없는 새 이름용. */
const GUESS: readonly (readonly [RegExp, Spec])[] = [
  [/lava|magma|molten/i, S('lava')], [/fire|flame|ember|burn|blaze|scorch/i, S('fire')], [/snow/i, S('snow')], [/frost|ice|icicle|cold|chill|freez/i, S('frost')], [/bolt|spark|storm|thunder|lightning|shock|static|volt/i, S('storm')], [/toxic|poison|venom|brew|acid/i, S('toxic')], [/spore|mold|fung|mush/i, S('spore')], [/bloom|heal|petal|flower/i, S('heal')], [/vine|thorn|root|leaf|seed|tree|sprout|bramble/i, S('vine')], [/juice|splat|pulp|tomato|burst_red|puree/i, S('juice')],
  [/tide|water|wave|whirl|rain|sea/i, S('water')], [/wind|gale|gust|tornado|air|feather/i, S('wind')], [/moon|comet|lunar/i, S('moon')], [/star|meteor/i, S('star')], [/sun|holy|light|ray|sanct/i, S('light')], [/dark|void|rift|shadow|gravity|eclipse|night/i, S('dark')], [/crystal|shard|mirror|prism|glass/i, S('crystal')], [/obsidian/i, S('obsidian')], [/bone|skull/i, S('bone')], [/page|book|tome|paper|scroll/i, S('paper')], [/ink|glyph|rune/i, S('ink')], [/bell|drum|echo|reson|sound|song/i, S('sound')], [/gear|iron|anchor|piston|screw|metal|chain/i, S('iron')], [/coin|gold|bill/i, S('coin')], [/sand|dune/i, S('sand')], [/smoke|fog|mist|steam/i, S('smoke')], [/tick|clock|time/i, S('time')],
  [/thrust|stab|pierce|lance|spear/i, S('blade', { arc: 'thrust' })], [/chop|axe|cleave|sweep/i, S('chop')], [/quake|crack|fissure|ground/i, S('quake')], [/smash|slam|bash|mace|hammer|anvil|fist|stamp/i, S('smash')], [/slash|blade|sword|cut|crescent/i, S('blade')],
];

/** 이름·원소로 명세를 고른다. */
function specOf(name: string | undefined, element: Element): Spec {
  if (!name) return S(BY_ELEMENT[element]);
  const hit = VFX_NAMES[name];
  if (hit) return hit;
  for (const [re, s] of GUESS) if (re.test(name)) return s;
  return S(BY_ELEMENT[element]);
}
/** 이 이름이 표에 적혀 있는가(시험용). */
export const knownVfx = (name: string): boolean => name in VFX_NAMES;

const NEUTRAL = new Set<ThemeName>(['blade', 'chop', 'smash', 'quake', 'juice', 'wind', 'sound', 'snow']);
function palOf(s: Spec, th: Theme, element: Element): string {
  if (s.keep) return s.pal ?? th.pal;
  if (element !== 'physical' && element !== th.el && NEUTRAL.has(s.t) && !th.keep) return element;
  return s.pal ?? th.pal;
}
const mk = (name: string, family: VfxFamily, id: string, pal: string, layer: VfxPick['layer'], params: VfxPick['params'], o: Partial<VfxPick> = {}): VfxPick => ({ name, family, id, pal, layer, params, add: false, bits: [], shake: 0, ...o });

/** vfx 이름(없어도 됨)·원소·효과 종류에서 그릴 그림을 고른다. 언제나 그릴 수 있는 값을 준다. */
export function resolveVfx(nameIn: string | undefined, element: Element, kind: VfxKind): VfxPick {
  const name = nameIn ?? '', s = specOf(nameIn, element), th: Theme = THEMES[s.t], pal = palOf(s, th, element), bits = th.bits.map(([b, n]) => ({ id: `vfx/bit/${b}/${/^(drop|spark|glow|iceBit|arc|flame|bubble|ring|mote)/.test(b) ? pal : '-'}`, n })), big = s.big ?? false;
  const proj = s.proj ?? (name in PROJ ? name : name in PROJ_ALIAS && !(name in VFX_NAMES) ? PROJ_ALIAS[name] : th.proj), projPal = s.pal || (pal !== th.pal && pal !== '') ? pal : '-';
  const boomEl = th.boom;
  const nova = (st = s.nova ?? th.nova): VfxPick => mk(name, 'nova', `vfx/nova/${st}/${pal}`, pal, 'floor', ['r'], { bits, add: true, shake: 0.25 });
  const boom = (): VfxPick => mk(name, 'boom', `vfx/boom/${boomEl}`, pal, 'over', ['r'], { bits, shake: 0.45, add: boomEl === 'lightning' || boomEl === 'light' });
  const crack = (): VfxPick => mk(name, 'crack', `vfx/crack/${th.crack}/${pal}`, pal, 'floor', ['r'], { bits, shake: 0.6 });
  const juice = (): VfxPick => mk(name, 'juice', 'vfx/juice', pal, 'over', ['r'], { bits, shake: 0.35 });
  const disc = (): VfxPick => { const c = s.circle ?? th.circle; return c === 'nova' ? nova() : c === 'crack' ? crack() : c === 'juice' ? juice() : boom(); };
  const zoneKind = s.zone ?? (name in ZONES ? name : name in ZONE_ALIAS && !(name in VFX_NAMES) ? ZONE_ALIAS[name] : th.zone);
  const zonePal = s.keep || (pal !== th.pal && NEUTRAL.has(s.t)) ? pal : element !== 'physical' && s.t === 'toxic' && element !== 'poison' ? element : '-';
  const shot = (layer: VfxPick['layer'] = 'body'): VfxPick => mk(name, 'proj', `vfx/proj/${proj}/${projPal}`, pal, layer, ['r', 'd'], { impact: mk(name, 'hit', `vfx/ehit/${element}/${pal}`, pal, 'over', []), bits: bits.map((b) => ({ ...b, n: Math.ceil(b.n / 3) })) });
  const slash = (): VfxPick => mk(name, 'slash', `vfx/slash/${s.cls ?? th.cls}/${pal}`, pal, 'over', ['r', 'a', 'd', 'l', 'f'], { bits, shake: big ? 0.35 : 0.15 });
  const thrust = (): VfxPick => mk(name, 'thrust', `vfx/thrust/${pal}`, pal, 'over', ['n', 'w', 'd', 'f'], { bits, shake: big ? 0.3 : 0.1 });
  const surge = (st = s.surge ?? th.surge ?? 'quake'): VfxPick => mk(name, 'surge', `vfx/surge/${st}/${pal}`, pal, 'body', ['w', 'd'], { bits });

  switch (kind) {
    case 'arc': case 'cone': case 'bite':
      if (kind === 'cone' || s.arc === 'cone') return { ...slash(), bits: bits.map((b) => ({ ...b, n: b.n * 2 })) };
      return s.arc === 'thrust' ? thrust() : slash();
    case 'circle': return disc();
    case 'explode': return s.t === 'juice' ? juice() : boom();
    case 'nova': return nova();
    case 'line': return s.line === 'beam' ? mk(name, 'beam', `vfx/beam/${th.beam}/${pal}`, pal, 'over', ['w'], { add: true, bits }) : s.line === 'surge' ? surge() : s.line === 'crack' || (th.circle === 'crack' && !s.line && s.arc !== 'thrust') ? { ...mk(name, 'strike', `vfx/strike/${s.strike ?? (th.strike === 'pillar' || th.strike === 'bolt' ? 'crystal' : th.strike)}/${pal}`, pal, 'body', [], { bits, shake: 0.4 }) } : thrust();
    case 'wave': case 'wall': return (s.surge ?? th.surge) ? surge() : mk(name, 'crescent', `vfx/crescent/${pal}`, pal, 'body', ['w', 'd'], { bits });
    case 'shot': case 'spiral': return shot();
    case 'orbit': return shot('over');
    case 'zone': case 'hazard': return mk(name, 'zone', `vfx/zone/${zoneKind}/${zonePal}`, pal, 'floor', ['r'], { bits: bits.map((b) => ({ ...b, n: Math.ceil(b.n / 2) })) });
    case 'chain': return mk(name, 'link', '', pal, 'over', [], { link: th.link, bits, impact: mk(name, 'hit', `vfx/ehit/${element}/${pal}`, pal, 'over', []), add: th.link === 'bolt' });
    case 'strike': case 'lob': {
      const fall = s.fall ?? (kind === 'lob' ? (name in PROJ ? name : s.proj) : undefined) ?? (s.strike ? undefined : th.fall);
      const impact = kind === 'lob' ? disc() : mk(name, 'strike', `vfx/strike/${s.strike ?? th.strike}/${pal}`, pal, 'body', [], { bits, shake: 0.5, floor: disc(), add: th.strike === 'bolt' || th.strike === 'pillar' });
      return { ...impact, fall: fall && fall !== 'icicle' ? `vfx/proj/${fall}/${s.pal && s.t !== 'coin' ? s.pal : '-'}` : fall ? `vfx/proj/icicle/${pal}/d6` : undefined };
    }
    case 'dash': case 'charge': case 'blink': return mk(name, 'dash', `vfx/dash/${th.dash}/${pal}`, pal, 'floor', ['n', 'w', 'd'], { bits });
    case 'leap': return { ...disc(), bits };
    case 'spin': return mk(name, 'whirl', `vfx/whirl/${s.cls ?? th.cls}/${pal}`, pal, 'over', ['r'], { bits, shake: 0.1 });
    case 'beam': return mk(name, 'beam', `vfx/beam/${th.beam}/${pal}`, pal, 'over', ['w'], { add: true, bits });
    case 'trap': return mk(name, 'proj', `vfx/proj/${proj}/${projPal}`, pal, 'floor', ['r'], { impact: disc(), bits });
    case 'pull': return mk(name, 'zone', `vfx/zone/gravity/-`, 'dark', 'floor', ['r']);
    case 'push': return mk(name, 'nova', `vfx/nova/sound/${pal}`, pal, 'floor', ['r'], { bits });
    case 'execute': return mk(name, 'hit', `vfx/hit/crit/${pal}`, pal, 'over', ['d'], { bits, shake: 0.3 });
    case 'status': return mk(name, 'hit', `vfx/ehit/${element}/${pal}`, pal, 'over', []);
    case 'summon': return mk(name, 'dust', 'vfx/dust/land/dust', 'dust', 'floor', []);
    case 'heal': return mk(name, 'heal', 'vfx/heal/heal', 'heal', 'over', []);
    case 'shield': return mk(name, 'shield', `vfx/shield/${pal}`, pal, 'over', ['r']);
    case 'mana': case 'cooldown': case 'buff': return mk(name, 'buff', `vfx/buff/${{ physical: 'rune', fire: 'flame', cold: 'snow', lightning: 'spark', poison: 'thorn' }[element]}/${pal}`, pal, 'floor', []);
    default: return disc(); // repeat·seq·random은 안의 효과를 다시 부른다
  }
}

/* ───────────────────────── id 조립 ───────────────────────── */

export interface VfxMeasure { /** px */ radius?: number; /** 호 사거리 px */ range?: number; arcDeg?: number; angle?: number; width?: number; length?: number; left?: boolean; finisher?: boolean; /** 같은 그림이 겹칠 때 변종(과즙 1~4) */ variant?: number }
/** 장판·고리는 클수록 성긴 칸으로 묶는다. */
const stepR = (v: number, lo: number, hi: number): number => step(v, v > 44 ? 8 : 4, lo, hi);
const step = (v: number, q: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.round(v / q) * q));
/** 그릴 그림의 완전한 id. 크기를 정해진 칸으로 묶는다. family가 link이면 빈 문자열. */
export function vfxId(p: VfxPick, m: VfxMeasure = {}): string {
  if (p.family === 'link') return '';
  if (p.family === 'boom') return `${p.id}/r${stepR(m.radius ?? 30, 12, 112)}/${p.pal}`;
  if (p.family === 'juice') return `vfx/juice/r${step(m.radius ?? 18, 4, 8, 80)}/${p.pal}/v${m.variant ?? 1}`;
  let q = '';
  if (p.params.includes('r')) { const r = m.radius ?? m.range; if (r !== undefined) q += `r${p.family === 'proj' ? step(r, 1, 3, 32) : p.family === 'slash' ? step(r, 4, 24, 120) : stepR(r, 10, 176)}`; }
  if (p.params.includes('a') && m.arcDeg !== undefined) q += `a${step(m.arcDeg, 10, 40, 350)}`;
  if (p.params.includes('n') && m.length !== undefined) q += `n${step(m.length, 8, 24, 288)}`;
  if (p.params.includes('w') && m.width !== undefined) q += `w${step(m.width, 4, 8, 96)}`;
  if (p.params.includes('d') && m.angle !== undefined) q += `d${dirOf(m.angle)}`;
  if (p.params.includes('l') && m.left) q += 'l';
  if (p.params.includes('f') && m.finisher) q += 'f';
  return q ? `${p.id}/${q}` : p.id;
}

/**
 * 데이터 조각(카드·궁극·적·전장 정의)을 훑어 쓰일 그림 id를 모은다. 판을 시작하거나 카드를 집을 때 미리 get해 두면 첫 사용에서 끊기지 않는다.
 * 방향이 붙는 그림은 24방향 중 하나만 담는다(모양은 색·방향과 따로 빠르게 만들어진다).
 */
export function collectVfxIds(root: unknown, rank = 1): string[] {
  const out = new Set<string>(), seen = new Set<object>();
  const num = (v: unknown, fb: number): number => (typeof v === 'number' ? v : Array.isArray(v) && v.length ? Number(v[Math.min(v.length - 1, rank - 1)]) : fb);
  const put = (p: VfxPick | undefined, m: VfxMeasure): void => {
    if (!p) return;
    const id = vfxId(p, m);
    if (id) out.add(id);
    if (p.fall) out.add(p.fall);
    for (const b of p.bits) out.add(b.id);
    put(p.impact, m); put(p.floor, m);
  };
  const walk = (o: unknown): void => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    const e = o as Record<string, unknown>, kind = typeof e.k === 'string' && KINDS.has(e.k) ? (e.k as VfxKind) : typeof e.vfx === 'string' ? 'hazard' : null;
    if (kind) {
      const el = (e.element ?? (e.hit as { element?: Element } | undefined)?.element ?? 'physical') as Element;
      put(resolveVfx(e.vfx as string | undefined, el, kind), { radius: num(e.radius ?? e.size, 4) * 8, range: num(e.range, 6) * 8, arcDeg: num(e.angleDeg ?? e.arcDeg, 120), angle: 0, width: num(e.width, 2) * 8, length: num(e.length ?? e.distance, 8) * 8 });
      if (kind === 'summon' && typeof e.unit === 'string') for (const a of ['idle', 'move', 'attack']) out.add(`vfx/summon/${e.unit}/${a}`);
    }
    for (const v of Array.isArray(o) ? o : Object.values(o)) walk(v);
  };
  walk(root);
  return [...out];
}
const KINDS: ReadonlySet<string> = new Set<VfxKind>(['arc', 'circle', 'line', 'wave', 'shot', 'orbit', 'zone', 'chain', 'strike', 'pull', 'push', 'dash', 'leap', 'spin', 'beam', 'trap', 'summon', 'explode', 'execute', 'status', 'buff', 'shield', 'heal', 'mana', 'cooldown', 'bite', 'spiral', 'lob', 'charge', 'nova', 'cone', 'hazard', 'wall', 'blink']);

/* ───────────────────────── 행동·사건용 지름길 ───────────────────────── */

const ELEMENT_PAL: Readonly<Record<Element, string>> = { physical: 'physical', fire: 'fire', cold: 'cold', lightning: 'lightning', poison: 'poison' };
/** 휘두름(SimEvent swing) → 궤적 id. 길이 단위는 스터드다. */
export function swingVfx(e: { cls: WeaponClass; pose: SwingDef['pose']; range: number; arcDeg: number; angle: number; element: Element; finisher: boolean }): string {
  const pal = ELEMENT_PAL[e.element], d = dirOf(e.angle), r = step(e.range * 8, 4, 24, 112);
  if (e.pose === 'thrust') return `vfx/thrust/${pal}/n${step(e.range * 8, 8, 32, 120)}w16d${d}${e.finisher ? 'f' : ''}`;
  const cls = e.pose === 'smash' && e.cls === 'mace1h' ? 'mace2h' : e.cls;
  return `vfx/slash/${cls}/${pal}/r${r}a${step(e.arcDeg, 10, 60, 350)}d${d}${e.pose === 'slashL' ? 'l' : ''}${e.finisher ? 'f' : ''}`;
}
export const whirlVfx = (cls: WeaponClass, element: Element, radiusStuds: number, half: '' | 'b' | 't' = ''): string => `vfx/whirl/${cls}/${ELEMENT_PAL[element]}/r${step(radiusStuds * 8, 4, 24, 112)}${half}`;
/** 타격(SimEvent hit) → 불꽃 id 목록(무기 불꽃 + 원소 불꽃 + 치명 별). */
export function hitVfx(e: { impact?: 'slash' | 'chop' | 'smash'; element: Element; crit: boolean; angle: number; tag?: HitTag }): string[] {
  const d = dirOf(e.angle), pal = ELEMENT_PAL[e.element], kind = e.impact === 'chop' ? 'chop' : e.impact === 'smash' ? 'blunt' : 'slash', out = [`vfx/hit/${kind}/${pal}/d${d}`];
  if (e.crit) out.push(`vfx/hit/crit/${e.element === 'physical' ? 'light' : pal}`);
  if (e.element !== 'physical') out.push(`vfx/ehit/${e.element}`);
  return out;
}
/** 처치 → 과즙 폭발 id와 튀는 조각. juice는 EnemyDef.juice, radius는 스터드. */
export function killVfx(e: { juice: string; radius: number; overkill: number; crit: boolean; variant?: number }): { id: string; bits: { id: string; n: number }[]; stain: string } {
  const pal = palFromColor(e.juice), R = step(e.radius * 8 * (1 + Math.min(0.6, e.overkill * 0.25) + (e.crit ? 0.2 : 0)), 4, 8, 64), n = Math.round(6 + R / 4);
  return { id: `vfx/juice/r${R}/${pal}/v${e.variant ?? 1}`, stain: `vfx/stain/r${step(R * 0.8, 2, 5, 40)}/${pal}`, bits: [{ id: `vfx/bit/drop/${pal}`, n }, { id: `vfx/bit/dropTail/${pal}`, n: Math.round(n / 2) }, { id: 'vfx/bit/seed/-', n: Math.round(n / 2) }, { id: `vfx/bit/pulp/${pal}`, n: Math.round(n / 3) }, { id: `vfx/bit/skin/${pal}`, n: Math.round(n / 4) }, { id: 'vfx/bit/calyx/-', n: 1 }] };
}
