// 그림 라이브러리 통합: 모든 묶음을 등록하고 ArtLibrary(지연 생성·캐시)와 미리 만들기를 준다.
//
//   const art = createArt();
//   art.get('enemy/N_Pluck/idle')                       처음 부를 때 만든다
//   const job = art.preload(art.sets.arena('T01'));     장면에 필요한 것을
//   job.step(() => performance.now(), 8)                프레임마다 8ms어치씩. 다 만들면 true
//
// 렌더러와 화면은 그림에 관한 것을 이 파일 하나에서 가져온다.
import type { ActorAnim, ArtLibrary, EnemyAttack, EnemyDef, ItemBase, ItemInstance, Look, PixelBuf, Sprite, WeaponClass } from '@/core/contracts';
import { DB, getArena, getBoss } from '@/data';
import { registerBosses } from './bosses';
import { bounds, createBuf, crop, type Ink } from './core';
import { registerEnemies } from './enemies';
import { ANIMS, ARMED, armedFrame, gearKey, heroCached, heroPortrait, lookKey, lookSpec, registerHero, type Dir, type HeroGear, type PoseOpts } from './hero';
import { classShape, registerExtras } from './icons/extras';
import { itemIconId, registerIcons } from './icons/index';
import { lobbyGround, registerLobby } from './lobby/index';
import { registerNpcs } from './npc';
import { registerProps } from './props/index';
import { createRegistry, sprite, type ArtRegistry } from './registry';
import { arenaGround, registerTiles, type GroundSheet } from './tiles/index';
import { registerUi } from './ui/index';
import { collectVfxIds, DIRS as VFX_DIRS, hitVfx, killVfx, registerVfx, swingVfx, whirlVfx } from './vfx';
import { PALETTES, registerWeapons, SHIELD_SHAPES, UNIQUE_ART, WEAPON_SHAPES, weaponKey, weaponSprite, type WeaponLook } from './weapons';

/* ───────────────────────── 다시 내보내기 ───────────────────────── */

export { alpha, blit, createBuf, M, MASTER, RAMPS, T, tint } from './core';
export { bump, ease, frameAt, frameAtProgress, keys, squash, wave, type ArtRegistry } from './registry';
export { ANIMS, ARMED, DEFAULT_LOOK, heroAnchors, LOOK_COUNTS, POSES, SWING_ARC, type Dir, type HeroAnchor, type HeroGear, type Pose, type PoseOpts } from './hero';
export { heldShield, TURN_STEPS, weaponArt, weaponIcon, weaponTurn, type TurnedWeapon, type WeaponLook } from './weapons';
export { VILLAGER_COUNT } from './npc';
export { charFrame, iceFrame, juiceRamp, STATUS_SIZES, statusSize } from './enemies';
export { GROUND_MARGIN, kitOf, TILESETS, type GroundSheet } from './tiles/index';
export { duplicateIcons, inputGlyphId, itemIconId, lootIconId, PAD_GLYPHS, SCHOOL_BACK, STAT_GLYPH } from './icons/index';
export { BUFF_ICONS, buffIconId } from './icons/extras';
export { CURSOR_HOT, UI_SLICES, type Slice } from './ui/index';
export {
  AMBIENT, afterimageInk, beamBuf, BITS, boltBuf, boltPath, collectVfxIds, dirAngle, dirOf, DIRS, hatchTile, hitVfx, isPal, killVfx, knownVfx, linkBuf, palFromColor, resolveVfx, SUMMON_UNITS, swingVfx, telegraphBuf, telegraphPal, vfxId, vfxPal, whirlVfx, ZONES,
  type PlacedBuf, type VfxKind, type VfxMeasure, type VfxPick,
} from './vfx';

/* ───────────────────────── 계약보다 넓은 창구 ───────────────────────── */

/** 무기 그림 인자. 고유 무기와 룬워드의 빛까지 그리려면 unique·aura를 더한다. */
export type WeaponArtRef = ItemBase['art'] & { unique?: string; aura?: Ink | null };
export interface ArtStats { /** 캐시된 스프라이트 수 */ sprites: number; /** 만들어진 프레임 수(아직 그리지 않은 지연 프레임은 빼고) */ frames: number; bytes: number }
/** 그림 id, 또는 만들 일(스프라이트를 돌려주면 지연 프레임까지 그린다) */
export type PreloadItem = string | (() => unknown);

/** 계약의 ArtLibrary에 선택 인자와 미리 만들기를 더한 것. 계약만 아는 코드도 그대로 쓸 수 있다. */
export interface Art extends ArtLibrary {
  /** 무기 없는 몸. 공격 자세·양손·방패는 opts로 준다 */
  hero(look: Look, anim: ActorAnim, dir: Dir, opts?: PoseOpts): Sprite;
  /** 무기·방패를 든 합성본. 투명한 둘레를 잘라 두므로 스프라이트의 ax·ay(발밑)로 놓는다. 왼쪽은 side를 뒤집는다 */
  armed(look: Look, anim: ActorAnim, dir: Dir, gear: HeroGear, opts?: PoseOpts): Sprite;
  /** 24×24 얼굴 */
  portrait(look: Look): Sprite;
  weapon(art: WeaponArtRef, cls: WeaponClass): Sprite;
  itemIcon(item: Pick<ItemInstance, 'base' | 'quality' | 'unique' | 'runeword'> & { setPiece?: string }): Sprite;
  /** 전장 바닥 한 장(만드는 데 0.3~1초). 최근 세 장을 캐시한다 */
  ground(arena: string, seed?: number): GroundSheet;
  lobbyGround(): GroundSheet;
  /** 나눠서 미리 만든다. priority는 작업자에게 맡길 때의 순서(작을수록 먼저, 불러오기 화면 0) */
  preload(items: readonly PreloadItem[], priority?: number): PreloadJob;
  /** 그림을 대신 만들어 줄 곳. null이면 모두 여기서 만든다 */
  setRemote(remote: ArtRemote | null): void;
  readonly remote: ArtRemote | null;
  /** 미리 만들기 항목의 설명(작업자에게 넘길 수 있는 것만) */
  specOf(item: PreloadItem): ArtSpec | null;
  /** 설명의 캐시 열쇠. 같은 그림이면 같다 */
  keyOf(spec: ArtSpec): string;
  /** 다 그려 캐시에 있다 */
  isMade(spec: ArtSpec): boolean;
  /** 설명대로 끝까지 그린다(작업자 쪽). 없는 id면 null */
  make(spec: ArtSpec): ArtMade | null;
  /** 다른 곳에서 만든 결과를 캐시에 넣는다. 이미 다 그려진 것이 있으면 그대로 둔다 */
  adopt(spec: ArtSpec, made: ArtMade): void;
  /** 열쇠 하나만 캐시에서 버린다 */
  forgetKey(key: string): void;
  /** 작업자에게 맡겨 기다리는 수 */
  readonly flying: number;
  /** 장면별 미리 만들 목록 */
  readonly sets: PreloadSets;
  /** 접두사로 캐시를 버린다. 다시 부르면 다시 만든다. ''는 전부, 'ground'는 바닥 */
  release(prefix: string): void;
  /** 오래 쓰지 않은 그림부터 버려 bytes 아래로 줄인다. keep으로 시작하는 것과 keepKeys(열쇠 그대로)는 남긴다. 버린 수를 준다 */
  sweep(maxBytes: number, keep?: readonly string[], keepKeys?: ReadonlySet<string>): number;
  stats(): ArtStats;
  /** 찾지 못했거나 만들다 실패한 id와 이유 */
  readonly missing: ReadonlyMap<string, string>;
}

/** 아직 그리지 않은 지연 프레임(getter)이 있는가. getter를 부르지 않고 본다 */
const pending = (frames: readonly PixelBuf[]): boolean => Object.values(Object.getOwnPropertyDescriptors(frames)).some((d) => typeof d.get === 'function');

/* ───────────────────────── 다른 곳에서 만들기 ───────────────────────── */

/** 그림 한 건의 설명. 함수가 없어 작업자에게 그대로 넘길 수 있고, 같은 설명이면 어디서 만들어도 픽셀이 같다 */
export type ArtSpec =
  | { k: 'get'; id: string }
  | { k: 'armed'; look: Look; anim: ActorAnim; dir: Dir; gear: HeroGear; opts: PoseOpts }
  | { k: 'ground'; arena: string; seed: number }
  | { k: 'lobbyGround' };
/** 다 그린 결과(지연 프레임 없음) */
export type ArtMade = { k: 'sprite'; sprite: Sprite } | { k: 'ground'; sheet: GroundSheet };
/** 그림을 대신 만들어 주는 곳(앱이 작업자로 채운다). art는 작업자·시계를 모른다 */
export interface ArtRemote {
  /** 맡긴다. 결과는 나중에 done으로 온다(못 만들었으면 null: 부른 쪽이 직접 만든다). 맡지 못하면 false. priority는 작을수록 먼저 */
  submit(spec: ArtSpec, key: string, priority: number, done: (made: ArtMade | null) => void): boolean;
}
/** 설명이 붙은 만들 일. 설명이 있으면 작업자에게 맡길 수 있다 */
type SpecFn = (() => unknown) & { spec?: ArtSpec };
const withSpec = (fn: () => unknown, spec: ArtSpec): SpecFn => Object.assign(fn, { spec });

/** 미리 만들기가 기대는 라이브러리 쪽 창구 */
interface JobHost {
  get(id: string): Sprite;
  specOf(item: PreloadItem): ArtSpec | null;
  keyOf(spec: ArtSpec): string;
  /** 다 그려 캐시에 있다 */
  isMade(spec: ArtSpec): boolean;
  adopt(spec: ArtSpec, made: ArtMade): void;
  remote(): ArtRemote | null;
  /** 작업자에게 맡겨 아직 돌아오지 않은 열쇠를 센다 */
  flying(key: string, on: boolean): void;
}

/**
 * 미리 만들기 한 건. 스스로 시계를 읽지 않는다(art는 결정적이어야 한다).
 * 라이브러리에 작업자(remote)가 있으면 설명이 있는 것은 처음 부를 때 모두 맡기고, 나머지만 여기서 나눠 만든다.
 */
export class PreloadJob {
  private readonly queue: PreloadItem[];
  private frames: { list: readonly PixelBuf[]; i: number } | null = null;
  /** 작업자에게 맡겨 아직 돌아오지 않은 것 */
  private readonly away = new Set<PreloadItem>();
  private sent = false;
  readonly total: number;
  constructor(items: readonly PreloadItem[], private readonly host: JobHost, readonly priority = 0) {
    this.queue = [...new Set(items)].reverse();
    this.total = this.queue.length;
  }
  get done(): number { return this.total - this.queue.length - (this.frames ? 1 : 0) - this.away.size; }
  get progress(): number { return this.total === 0 ? 1 : this.done / this.total; }
  get finished(): boolean { return this.queue.length === 0 && this.frames === null && this.away.size === 0; }
  /** 여기서 만들 것이 남았는가(작업자를 기다리는 것은 빼고) */
  get local(): boolean { this.send(); return this.queue.length > 0 || this.frames !== null; }
  /** 작업자에게 맡길 수 있는 것을 한 번에 맡긴다. 이미 다 그려진 것은 끝난 것으로 센다 */
  private send(): void {
    if (this.sent) return;
    this.sent = true;
    const remote = this.host.remote();
    if (!remote) return;
    const keep: PreloadItem[] = [];
    // queue는 뒤집혀 있다. 앞의 것이 먼저 맡겨지도록 뒤에서부터 본다
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const item = this.queue[i], spec = this.host.specOf(item);
      if (!spec) { keep.push(item); continue; }
      if (this.host.isMade(spec)) continue;
      this.away.add(item);
      const key = this.host.keyOf(spec);
      this.host.flying(key, true);
      const ok = remote.submit(spec, key, this.priority, (made) => {
        this.host.flying(key, false);
        if (made) this.host.adopt(spec, made);
        if (this.away.delete(item) && !made) this.queue.unshift(item);
      });
      if (!ok) { this.host.flying(key, false); this.away.delete(item); keep.push(item); }
    }
    this.queue.length = 0;
    for (let i = keep.length - 1; i >= 0; i--) this.queue.push(keep[i]);
  }
  /** 맡길 것을 맡기기만 한다(본 스레드에서는 만들지 않는다). 다 끝났으면 true */
  pump(): boolean { this.send(); return this.finished; }
  /** 다음 조각 하나(스프라이트 하나 또는 지연 프레임 하나)를 만든다. 여기서 만들 것이 없으면 false */
  next(): boolean {
    this.send();
    if (this.frames) {
      const { list, i } = this.frames;
      void list[i];
      this.frames = i + 1 < list.length ? { list, i: i + 1 } : null;
      return true;
    }
    const item = this.queue.pop();
    if (item === undefined) return false;
    const made = (typeof item === 'string' ? this.host.get(item) : item()) as Partial<Sprite> | undefined;
    if (made && typeof made === 'object' && Array.isArray(made.frames) && pending(made.frames)) this.frames = { list: made.frames, i: 0 };
    return true;
  }
  /** now()가 budgetMs만큼 흐를 때까지 만든다. 조각 하나는 나누지 못하므로 조금 넘을 수 있다. 다 만들었으면 true */
  step(now: () => number, budgetMs = 8): boolean {
    const until = now() + budgetMs;
    while (!this.finished && now() < until) if (!this.next()) break;
    return this.finished;
  }
  /** 남은 것을 한 번에(작업자를 기다리던 것도 여기서 만든다) */
  finish(): void {
    for (const item of this.away) this.queue.unshift(item);
    this.away.clear();
    while (this.next());
  }
  /** 중간에 화면을 그릴 틈을 주며 끝까지. pause는 requestAnimationFrame 같은 기다림 */
  async run(now: () => number, pause: () => Promise<unknown>, budgetMs = 8, onProgress?: (p: number) => void): Promise<void> {
    while (!this.step(now, budgetMs)) { onProgress?.(this.progress); await pause(); }
    onProgress?.(1);
  }
}

/* ───────────────────────── 장면별 목록 ───────────────────────── */

/** ActorBuild를 그대로 넣어도 된다. shieldArt가 없으면 방패 없이 그린다 */
export interface HeroBuildRef { weapon: { weaponClass: WeaponClass; art: ItemBase['art'] }; unique?: string; shieldArt?: ItemBase['art'] }
export interface PreloadSets {
  /** 첫 화면: 로고·커서·타이틀 배경(title_king 하나가 0.5초), 이어서 화면 부품 전부 */
  boot(): PreloadItem[];
  /** 로비: 바닥(0.8초)·구조물·NPC. 내 모습은 hero로 */
  lobby(): PreloadItem[];
  /** 판을 시작하기 전: 바닥·소품·그 전장의 적과 효과. 보스는 뺀다 */
  arena(arenaId: string): PreloadItem[];
  /** 보스의 모든 동작과 조각(1~3초). 웨이브 쉬는 시간에 나눠 만든다 */
  boss(bossId: string): PreloadItem[];
  /** 한 사람의 든 모습. 앞에 오는 것이 먼저 필요하다 */
  hero(look: Look, build: HeroBuildRef): PreloadItem[];
  /** 무기 유형 하나의 휘두름·타격 궤적 24방향 */
  swings(cls: WeaponClass): string[];
  /** 카드·궁극·빌드 하나를 얻었을 때 쓸 효과 */
  effects(def: unknown, rank?: number): string[];
}

/** 작업자를 기다리는 동안 빈 그림으로 대신해도 되는 id(그리는 쪽이 매 프레임 다시 묻는다) */
const SKIPPABLE = /^(?:vfx|boss)\//;
/** 그리다가 처음 만난 것을 맡길 때의 순서(불러오기 다음, 카드 효과와 같이) */
const MISS_PRIORITY = 1;
const TINTED = /^vfx\/foe\/(?:char|ice|flash)\/(.+)$/;
const ANIM_LIST: readonly ActorAnim[] = ['idle', 'run', 'attack', 'evade', 'heavy', 'whirl', 'hurt', 'cast', 'down', 'dead'];
const DIR_LIST: readonly Dir[] = ['down', 'side', 'up'];

/** 이 적의 모든 공격(죽을 때·단계가 바뀔 때 쓰는 것 포함) */
export const attacksOf = (d: EnemyDef): readonly EnemyAttack[] => [...d.attacks, ...(d.onDeath ? [d.onDeath] : []), ...(DB.bosses.get(d.id)?.phases.flatMap((p) => p.onEnter ?? []) ?? [])];
/** 이 적들이 갈라지거나 부르는 적까지 */
function withMinions(ids: Iterable<string>): string[] {
  const out = new Set<string>();
  const visit = (id: string): void => {
    const d = DB.enemies.get(id);
    if (!d || out.has(id)) return;
    out.add(id);
    if (d.split) visit(d.split.into);
    for (const a of attacksOf(d)) if (a.k === 'summon') visit(a.enemy);
  };
  for (const id of ids) visit(id);
  return [...out];
}
/** 전장에 나올 수 있는 적(보스를 빼고, 부르는 적 포함) */
export function arenaEnemies(arenaId: string): string[] {
  const a = getArena(arenaId), ids = new Set(a.patterns.flatMap((p) => p.groups.map((g) => g.enemy)));
  if (a.rule.r === 'regrowth' || a.rule.r === 'bones') ids.add(a.rule.enemy);
  return withMinions(ids).filter((id) => DB.enemies.get(id)?.role !== 'boss');
}

function createSets(art: () => Art, reg: ArtRegistry): PreloadSets {
  let list: string[] | null = null;
  const all = (prefix: string): string[] => (list ??= reg.ids()).filter((id) => id.startsWith(prefix));
  const killIds = (id: string): string[] => {
    const d = DB.enemies.get(id);
    if (!d) return [];
    const k = killVfx({ juice: d.juice, radius: d.radius, overkill: 0, crit: false });
    return [k.id, k.stain, ...k.bits.map((b) => b.id)];
  };
  return {
    boot: () => ['ui/logo', 'ui/cursor/normal', ...['sky', 'castle', 'road', 'clouds', 'fog', 'embers', 'king'].map((n) => `lobby/title_${n}`), ...all('ui/button/'), ...all('ui/panel/'), ...all('ui/')],
    lobby: () => [withSpec(() => art().lobbyGround(), { k: 'lobbyGround' }),...all('lobby/').filter((id) => !/lobby\/(title_|plaza_|training_|grass_|sky|far_|queue|portal$)/.test(id)), 'lobby/queue', ...all('npc/').filter((id) => !/\/(talk|up)$/.test(id))],
    arena(arenaId) {
      const a = getArena(arenaId), foes = arenaEnemies(arenaId);
      return [
        withSpec(() => art().ground(arenaId), { k: 'ground', arena: arenaId, seed: 1 }), `tile/${a.tileset}/void`, `prop/torch_${a.tileset}`, ...a.props.flatMap((p) => [`prop/${p}`, `prop/${p}_broken`]).filter((id) => reg.has(id)),
        ...foes.flatMap((id) => all(`enemy/${id}/`)), ...foes.flatMap(killIds), ...foes.flatMap((id) => all(`vfx/gore/${id}/`)),
        ...collectVfxIds([foes.map((id) => DB.enemies.get(id)), a.rule]), ...all('vfx/loot/'), ...all('icon/loot/'), ...all('icon/gold/'), 'vfx/foe/mound',
      ];
    },
    boss: (bossId) => [
      ...['idle', 'move', 'windup', 'attackA', 'attackB', 'special', 'hurt', 'enrage', 'death'].map((x) => `boss/${bossId}/${x}`), ...withMinions([bossId]).flatMap((id) => all(`enemy/${id}/`)),
      ...all(`vfx/gore/${bossId}/`), ...killIds(bossId), ...collectVfxIds(getBoss(bossId)),
    ],
    hero(look, build) {
      const cls = build.weapon.weaponClass, def = DB.weaponClasses[cls], gear: HeroGear = { weapon: { ...build.weapon.art, unique: build.unique }, shield: def.hands === 1 ? build.shieldArt : undefined };
      const poses = [...new Set(def.combo.map((s) => s.pose))], out: PreloadItem[] = [];
      for (const anim of ANIM_LIST) for (const dir of DIR_LIST) for (const pose of anim === 'attack' ? poses : anim === 'heavy' ? [def.heavy.pose] : [undefined]) {
        const opts: PoseOpts = { pose, hands: def.hands };
        out.push(withSpec(() => art().armed(look, anim, dir, gear, opts), { k: 'armed', look, anim, dir, gear, opts }));
      }
      return out;
    },
    swings(cls) {
      const def = DB.weaponClasses[cls], out: string[] = [];
      for (let d = 0; d < VFX_DIRS; d++) {
        const angle = (d / VFX_DIRS) * Math.PI * 2;
        def.combo.forEach((s, i) => out.push(swingVfx({ cls, pose: s.pose, range: s.range, arcDeg: s.arcDeg, angle, element: 'physical', finisher: i === def.combo.length - 1 })));
        out.push(...hitVfx({ impact: def.impact, element: 'physical', crit: true, angle }));
      }
      return [...new Set([...out, whirlVfx(cls, 'physical', def.combo[0].range, 'b'), whirlVfx(cls, 'physical', def.combo[0].range, 't'), ...collectVfxIds([def.heavy, def.passive])])];
    },
    effects: (def, rank = 1) => collectVfxIds(def, rank),
  };
}

/* ───────────────────────── 만들기 ───────────────────────── */

/** 모든 묶음을 레지스트리에 등록한다(그리지는 않는다). */
export function registerAll(reg: ArtRegistry): ArtRegistry {
  for (const f of [registerHero, registerWeapons, registerNpcs, registerEnemies, registerBosses, registerTiles, registerProps, registerLobby, registerIcons, registerUi, registerVfx, registerExtras]) f(reg);
  return reg;
}
/** 만들어진 프레임만 센다(지연 프레임을 깨우지 않는다) */
function weigh(s: Sprite): { n: number; bytes: number } {
  let n = 0, bytes = 0;
  for (const d of Object.values(Object.getOwnPropertyDescriptors(s.frames))) { const b: unknown = d.value; if (b && typeof b === 'object') { n++; bytes += (b as PixelBuf).data.length; } }
  return { n, bytes };
}
const knownShape = (shape: string): boolean => WEAPON_SHAPES.includes(shape) || SHIELD_SHAPES.includes(shape);

/** 무기를 든 동작 한 벌을 그려 모든 프레임에 공통인 빈 둘레를 잘라 낸다(148×136 그대로면 한 사람이 20MB 안팎이다). */
function armedTrimmed(look: Look, anim: ActorAnim, dir: Dir, gear: HeroGear, o: PoseOpts): Sprite {
  const spec = lookSpec(look), def = ANIMS[anim], frames = Array.from({ length: def.n }, (_, i) => armedFrame(spec, anim, dir, i, gear, o));
  let x0: number = ARMED.w, y0: number = ARMED.h, x1 = 0, y1 = 0;
  for (const f of frames) { const b = bounds(f); if (b) { x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h); } }
  if (x1 <= x0) { x0 = 0; y0 = 0; x1 = ARMED.w; y1 = ARMED.h; }
  return sprite(frames.map((f) => crop(f, x0, y0, x1 - x0, y1 - y0)), { fps: def.fps, loop: def.loop, ax: ARMED.ax - x0, ay: ARMED.ay - y0 });
}

export function createArt(): Art {
  const reg = registerAll(createRegistry());
  // 맵의 순서가 곧 쓴 순서다(뒤가 최근). 같은 그림을 잇달아 부르면 옮기지 않는다
  const used = new Map<string, Sprite>(), grounds = new Map<string, GroundSheet>();
  let last = '', lobby: GroundSheet | null = null;
  const cached = (key: string, make: () => Sprite): Sprite => {
    const s = used.get(key) ?? make();
    if (key !== last) { used.delete(key); used.set(key, s); last = key; }
    return s;
  };
  const drop = (prefix: string): void => {
    reg.forget(prefix);
    for (const k of [...used.keys()]) if (k.startsWith(prefix)) used.delete(k);
    last = '';
  };
  const poseKey = (o: PoseOpts): string => `${o.pose ?? ''}|${o.hands ?? 1}|${o.shield ? 1 : 0}`;
  const armedOpts = (gear: HeroGear, opts: PoseOpts): PoseOpts => ({ ...opts, shield: opts.shield ?? !!gear.shield });
  const armedKey = (look: Look, anim: ActorAnim, dir: Dir, gear: HeroGear, o: PoseOpts): string => `armed|${lookKey(look)}|${gearKey(gear)}|${anim}|${dir}|${poseKey(o)}`;
  /** 바닥은 판마다 하나라 세션 동안 여러 전장을 들고 있는다(한 장 1~3MB) */
  const GROUND_KEEP = 8;
  const keepGround = (key: string, g: GroundSheet): void => {
    grounds.delete(key);
    grounds.set(key, g);
    if (grounds.size > GROUND_KEEP) grounds.delete(grounds.keys().next().value as string);
  };
  let remote: ArtRemote | null = null;
  const ready = (s: Sprite | undefined): boolean => s !== undefined && !pending(s.frames);
  /**
   * 작업자가 만들고 있는 열쇠(같은 열쇠가 여러 일에 있으면 그 수). 판 중에 이것을 그리려 하면 여기서 다시 만들지 않고(수십 ms 멈춤)
   * 잠깐 대신할 것을 준다: 든 모습은 같은 방향의 서 있는 모습, 효과·보스는 빈 그림(매 프레임 다시 묻는 것만). 캐시에는 넣지 않으므로 받으면 바로 제 그림이 나온다.
   * 아이콘처럼 받은 그림을 오래 들고 있는 것은 대신하지 않고 여기서 만든다.
   */
  const flying = new Map<string, number>();
  const blank = sprite([createBuf(1, 1)], { fps: 1, loop: false, ax: 0, ay: 0 });
  /** 미리 만들기가 여기서 만들 때: 작업자로 돌리지 않고 바로 만든다 */
  const direct = (id: string): Sprite => cached(id, () => reg.get(id));
  /** 미리 만들지 않은 효과·보스를 처음 그리려 할 때: 작업자가 있으면 맡기고 이번에는 빈 그림을 준다(판 중 수십 ms 멈춤 대신 첫 한 번이 빠진다) */
  const ask = (id: string): Sprite => {
    const r = remote;
    if (!r) return direct(id);
    const spec: ArtSpec = { k: 'get', id };
    flying.set(id, (flying.get(id) ?? 0) + 1);
    const ok = r.submit(spec, id, MISS_PRIORITY, (made) => {
      host.flying(id, false);
      if (made) art.adopt(spec, made);
    });
    if (ok) return blank;
    host.flying(id, false);
    return direct(id);
  };
  const host: JobHost = {
    get: direct,
    specOf: (item) => (typeof item === 'string' ? { k: 'get', id: item } : (item as SpecFn).spec ?? null),
    keyOf: (spec) => art.keyOf(spec),
    isMade: (spec) => art.isMade(spec),
    adopt: (spec, made) => art.adopt(spec, made),
    remote: () => remote,
    flying(key, on) {
      const n = (flying.get(key) ?? 0) + (on ? 1 : -1);
      if (n > 0) flying.set(key, n);
      else flying.delete(key);
    },
  };

  const art: Omit<Art, 'sets'> = {
    get(id) {
      if (used.has(id) || !SKIPPABLE.test(id) || !remote) return direct(id);
      if (!flying.has(id)) {
        if (ready(reg.peek(id))) return direct(id);
        const sub = ask(id);
        if (sub !== blank) return sub;
      }
      // 물든 적 동작(그을림·얼음·번쩍임)은 기다리는 동안 물들지 않은 동작으로 그린다
      const base = TINTED.exec(id)?.[1], plain = base !== undefined ? used.get(base) : undefined;
      return plain ?? blank;
    },
    has: (id) => reg.has(id),
    ids: () => reg.ids(),
    hero: (look, anim, dir, opts = {}) => cached(`hero|${lookKey(look)}|${anim}|${dir}|${poseKey(opts)}`, () => heroCached(reg, look, anim, dir, opts)),
    armed(look, anim, dir, gear, opts = {}) {
      const o = armedOpts(gear, opts), key = armedKey(look, anim, dir, gear, o);
      if (flying.size > 0 && flying.has(key) && !used.has(key)) {
        const stand = used.get(armedKey(look, 'idle', dir, gear, armedOpts(gear, { hands: opts.hands, shield: opts.shield })));
        if (stand) return stand;
      }
      return cached(key, () => armedTrimmed(look, anim, dir, gear, o));
    },
    portrait: (look) => cached(`portrait|${lookKey(look)}`, () => reg.memo(`portrait|${lookKey(look)}`, () => heroPortrait(look))),
    weapon(a, cls) {
      const w: WeaponLook = (a.unique && UNIQUE_ART[a.unique]) || (knownShape(a.shape) && a.palette in PALETTES) ? a : { ...a, shape: knownShape(a.shape) ? a.shape : classShape(cls), palette: a.palette in PALETTES ? a.palette : 'iron' };
      return cached(`held|${weaponKey(w)}`, () => weaponSprite(w));
    },
    itemIcon(item) {
      const id = itemIconId(item);
      return art.get(reg.has(id) ? id : `icon/base/${item.base}`);
    },
    ground(arena, seed = 1) {
      const key = `${arena}|${seed}`, g = grounds.get(key) ?? arenaGround(arena, seed);
      keepGround(key, g);
      return g;
    },
    lobbyGround: () => (lobby ??= lobbyGround()),
    preload: (items, priority = 0) => new PreloadJob(items, host, priority),
    setRemote(r) { remote = r; },
    get remote() { return remote; },
    get flying() { return flying.size; },
    specOf: (item) => host.specOf(item),
    keyOf(spec) {
      switch (spec.k) {
        case 'get': return spec.id;
        case 'armed': return armedKey(spec.look, spec.anim, spec.dir, spec.gear, armedOpts(spec.gear, spec.opts));
        case 'ground': return `ground|${spec.arena}|${spec.seed}`;
        default: return 'ground|lobby';
      }
    },
    isMade(spec) {
      switch (spec.k) {
        case 'get': return ready(used.get(spec.id) ?? reg.peek(spec.id));
        case 'armed': return ready(used.get(art.keyOf(spec)));
        case 'ground': return grounds.has(`${spec.arena}|${spec.seed}`);
        default: return lobby !== null;
      }
    },
    make(spec) {
      const whole = (s: Sprite): ArtMade => { for (let i = 0; i < s.frames.length; i++) void s.frames[i]; return { k: 'sprite', sprite: s }; };
      switch (spec.k) {
        case 'get': { const s = direct(spec.id); return reg.missing.has(spec.id) ? null : whole(s); }
        case 'armed': return whole(art.armed(spec.look, spec.anim, spec.dir, spec.gear, spec.opts));
        case 'ground': return { k: 'ground', sheet: art.ground(spec.arena, spec.seed) };
        default: return { k: 'ground', sheet: art.lobbyGround() };
      }
    },
    adopt(spec, made) {
      if (made.k === 'ground') {
        if (spec.k === 'ground') { const key = `${spec.arena}|${spec.seed}`; if (!grounds.has(key)) keepGround(key, made.sheet); }
        else if (spec.k === 'lobbyGround') lobby ??= made.sheet;
        return;
      }
      if (spec.k !== 'get' && spec.k !== 'armed') return;
      const key = art.keyOf(spec), s = made.sprite;
      if (ready(used.get(key) ?? (spec.k === 'get' ? reg.peek(key) : undefined))) return;
      if (spec.k === 'get') reg.put(key, s);
      // 쓴 순서의 맨 뒤(최근)에 넣는다. 미리 만든 것이 곧 쓰일 것이다
      used.delete(key);
      used.set(key, s);
      last = '';
    },
    forgetKey(key) {
      used.delete(key);
      reg.drop(key);
      if (key.startsWith('ground|')) { const k = key.slice(7); if (k === 'lobby') lobby = null; else grounds.delete(k); }
      last = '';
    },
    release(prefix) {
      drop(prefix);
      if (prefix === '' || prefix === 'ground') { grounds.clear(); lobby = null; }
    },
    sweep(maxBytes, keep = ['ui/', 'icon/'], keepKeys) {
      let bytes = art.stats().bytes, n = 0;
      for (const [k, s] of [...used]) {
        if (bytes <= maxBytes) break;
        if (keep.some((p) => k.startsWith(p)) || keepKeys?.has(k)) continue;
        bytes -= weigh(s).bytes;
        used.delete(k);
        reg.forget(k);
        n++;
      }
      if (n) last = '';
      return n;
    },
    stats() {
      let frames = 0, bytes = 0;
      for (const s of new Set(used.values())) { const f = weigh(s); frames += f.n; bytes += f.bytes; }
      for (const g of [...grounds.values(), ...(lobby ? [lobby] : [])]) bytes += g.buf.data.length;
      return { sprites: used.size, frames, bytes };
    },
    missing: reg.missing,
  };
  const full: Art = Object.assign(art, { sets: createSets(() => full, reg) });
  return full;
}
