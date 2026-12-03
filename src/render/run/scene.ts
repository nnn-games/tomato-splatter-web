// 전장 장면: 사건을 연출로 바꾸고 층 순서대로 그린다. 바닥 → 얼룩 → 바닥 물체·장판·예고 → y정렬(소품·사람·적·전리품·투사체) → 위 효과 → 날씨 → 빛 → 글자 → 화면 덮개.
import type { ActorState, ArenaObjectState, DropState, Element, EnemyState, PixelBuf, ProjectileState, Settings, SimEvent, SummonState, World } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { ACTIONS, getArena } from '@/data';
import type { Art, PreloadItem, PreloadJob } from '@/art';
import { RunCamera } from '../camera';
import { Decals } from '../decals';
import { Lighting } from '../light';
import { Particles, type Particle } from '../particles';
import type { PixelText } from '../text';
import { UiRects } from '../uiRects';
import { ActorDrawer } from './actors';
import { ArenaDrawer, objectLook, type ObjectLook } from './arena';
import { EnemyDrawer } from './enemies';
import { CoverMask, solidBits } from './cover';
import { consume } from './events';
import { FxPool, Layer, type FxItem } from './fx';
import { lumOf, type Ctx, type Gfx } from './gfx';
import { Ground, type PropPlace } from './ground';
import { DamageNumbers, Overlay } from './hud';
import { KillFx } from './kills';
import { LootDrawer } from './loot';
import { ELEMENT_LIGHT, ShapeDrawer } from './shapes';

const K = { Prop: 0, Actor: 1, Enemy: 2, Summon: 3, Drop: 4, Proj: 5, Object: 6, Fx: 7 } as const;
type K = (typeof K)[keyof typeof K];
interface DrawItem { y: number; k: K; o: unknown; look: ObjectLook | null }
interface FlashLight { on: boolean; x: number; y: number; r: number; color: string; a: number; t: number }

/** 미리 만들기에 쓰는 프레임당 시간(ms) */
const WARM_MS = 2;
/** 이 거리 안의 전리품은 이름표를 늘 보인다(스터드) */
const NAME_NEAR = 7;
/**
 * 영웅을 묻는 보스 그림: 겹치면 영웅을 윤곽과 함께 몸 위에 다시 그린다(아트 비평 6회차가 받아들인 규칙).
 * 보스가 아닌 적은 크기와 상관없이 가린 픽셀에만 투시 그림을 그린다(xrayActor). bigBody의 키 조건은 보스에 쓰지 않는다
 */
const BIG_BODY_PX = 46;
/** 묻혔는지 보는 영웅 몸의 점(발밑 기준 px): 발·몸통·머리 */
const HERO_PROBE: readonly (readonly [number, number])[] = [[0, -3], [0, -11], [0, -19], [0, -27], [-5, -14], [5, -14], [-5, -25], [5, -25]];
/** 묻힌 영웅의 윤곽 색(발밑 고리와 같은 푸른 계열을 밝게) */
const HERO_RIM = '#c4ecff';
/** 가린 적을 찾는 거리(스터드). 가장 큰 보스 그림도 이 안에 든다 */
const XRAY_REACH = 12;
/** 적 뒤에 가려진 몸의 투시 그림: 밝은 1픽셀 윤곽과 제 색을 옅게 둔 속. 영웅은 발밑 고리와 같은 푸른 계열 윤곽, 동료는 베이지 윤곽에 전체를 약하게 */
const XRAY_HERO = { edge: '#d8f2ff', fill: null, fillA: 0.5, alpha: 1 } as const;
const XRAY_ALLY = { edge: '#f0e4c8', fill: null, fillA: 0.35, alpha: 0.6 } as const;
/** 영웅 몸 위로 몰린 탄·조각을 세는 상자(발밑 기준 스터드)와 그 수. 이 이상이면 영웅 투시 그림을 맨 위에 그린다 */
const CROWD_BOX = { half: 1.3, up: 4.2, down: 0.4 } as const;
const CROWD_COUNT = 6;
/** 맨 위에 그리는 영웅 투시 그림의 속 불투명도(밑의 탄이 비친다) */
const CROWD_FILL_A = 0.7;
/** 한 프레임에 그리는 입자(과즙 조각·불꽃 등) 수의 상한(화면에 보이는 것 기준). 넘으면 수명이 많이 지난 것부터 뺀다 */
const PARTS_DRAWN = 360;
/** 그 판정의 수명 칸 수 */
const AGE_BINS = 16;
/** 화면 밖이어도 공격 준비를 화살표로 알리는 거리(스터드, 가로·세로 각각) */
const DANGER_NEAR = 18;
/** 보스 막대(UI)의 자리 */
const BOSS_BAR = '[data-target="hud:bossBar"]';

export class RunScene {
  world: World | null = null;
  settings!: Settings;
  /** 연출 시계(초). 멈춤 중에도 화면이 숨쉬도록 앱의 그리기 시간으로 흐른다 */
  t = 0;
  /** 조각 수 배율(설정·실험실) */
  amount = 1;
  amountRaw = 1;
  torchFlare = 0;
  xpSpark = 0;
  deadAt = -1;
  ended: 'withdraw' | 'dead' | 'quit' | null = null;
  endedAt = 0;

  readonly cam = new RunCamera();
  readonly parts = new Particles();
  readonly decals = new Decals();
  readonly light = new Lighting();
  readonly fx: FxPool;
  readonly kills: KillFx;
  readonly ground: Ground;
  readonly actors: ActorDrawer;
  readonly enemies: EnemyDrawer;
  readonly shapes: ShapeDrawer;
  readonly loot: LootDrawer;
  readonly arena: ArenaDrawer;
  readonly numbers = new DamageNumbers();
  readonly overlay = new Overlay();
  /** HUD 패널 자리(세계 위 이름표를 그 뒤에 그리지 않는다) */
  readonly ui = new UiRects();

  private readonly items: DrawItem[] = [];
  private readonly order: DrawItem[] = [];
  private nItems = 0;
  private readonly flashes: FlashLight[] = [];
  private readonly byActor = new Map<number, ActorState>();
  private readonly byEnemy = new Map<number, EnemyState>();
  private darkBase = 0;
  private warm: PreloadJob | null = null;
  private readonly aim = { x: 0, y: 0 };
  private readonly actorList: ActorState[] = [];
  private readonly land = (p: Particle): void => this.stainDrop(p);
  private readonly onLand = (f: FxItem): void => {
    if (f.land && f.landM) this.fx.pick(f.land, f.landM, f.x, f.y, f.landEl);
    if (this.world?.cfg.lab.juice) this.trauma(f.land?.shake ?? 0.3);
  };
  private readonly onBurst = (trauma: number, flash: number): void => {
    if (this.world?.cfg.lab.juice) this.trauma(trauma);
    if (flash > 0) this.overlay.addFlash('#ffffff', flash);
  };

  constructor(readonly art: Art, readonly gfx: Gfx, readonly text: PixelText) {
    this.fx = new FxPool(art, this.parts);
    this.kills = new KillFx(art, gfx, this.fx, this.parts, this.decals, this.cam);
    this.ground = new Ground(art, gfx);
    this.actors = new ActorDrawer(art, gfx, text);
    this.enemies = new EnemyDrawer(art, gfx, text);
    this.shapes = new ShapeDrawer(art, gfx);
    this.loot = new LootDrawer(art, gfx, text);
    this.arena = new ArenaDrawer(art, gfx, this.parts);
    for (let i = 0; i < 24; i++) this.flashes.push({ on: false, x: 0, y: 0, r: 0, color: '#fff', a: 0, t: 0 });
  }

  /** 새 판: 바닥·얼룩·연출을 처음부터 */
  private start(w: World): void {
    this.world = w;
    const a = getArena(w.cfg.arena);
    this.ground.load(a.id, w.cfg.seed);
    this.decals.reset(w.halfSize, a.palette.floor[0]);
    this.parts.clear();
    this.fx.clear();
    this.kills.clear();
    this.actors.clear();
    this.enemies.clear();
    this.shapes.clear();
    this.loot.clear();
    this.numbers.clear();
    this.overlay.clear();
    this.arena.reset(a);
    this.cam.setBounds(w.halfSize);
    this.cam.snap(w.hero.x, w.hero.y);
    this.deadAt = -1;
    this.ended = null;
    // 동료의 든 모습·휘두름을 프레임마다 조금씩 미리 만든다(처음 보이는 순간 끊기지 않게)
    const warm: PreloadItem[] = [];
    for (const x of w.actors.includes(w.hero) ? w.actors : [w.hero, ...w.actors]) warm.push(...this.actors.warmList(x));
    this.warm = this.art.preload(warm, 1);
    this.fx.know(warm);
    // 어두운 바닥의 전장은 기본 어둠이 있다(횃불이 걷는다)
    this.darkBase = Math.max(0, Math.min(0.34, (0.2 - lumOf(a.palette.floor[2])) * 2.2));
  }

  trauma(amount: number): void {
    this.cam.addTrauma(amount);
  }
  elementLight(el: Element): string {
    return ELEMENT_LIGHT[el];
  }
  /** 잠깐 번쩍이는 빛 */
  flashLight(x: number, y: number, r: number, color: string, a: number): void {
    let f = this.flashes.find((q) => !q.on);
    if (!f) f = this.flashes.reduce((m, q) => (q.t > m.t ? q : m));
    f.on = true;
    f.x = x;
    f.y = y;
    f.r = r;
    f.color = color;
    f.a = a;
    f.t = 0;
  }
  /**
   * 과즙을 묻힌 조각이 땅에 닿았다. 방울(작은 조각)은 자국을 남기지 않고 곧 스민다(바닥을 붉은 점 카펫으로 덮지 않게).
   * 과육 조각(gore)만 아래에 작은 자국을 잠깐 남기고, 누운 조각도 오래 두지 않는다.
   */
  private stainDrop(p: Particle): void {
    if (!p.stain) return;
    if (p.stainSize <= 0) {
      p.life = Math.min(p.life, p.age + (p.sprite && p.sprite.frames[0].w > 10 ? 0.45 : 0.25));
      return;
    }
    p.life = Math.min(p.life, p.age + 1.1);
    const hex = p.stain.startsWith('#') ? p.stain.slice(1) : p.stain;
    const id = `vfx/foe/splat/1/${Math.floor(Math.random() * 8)}/${hex}`;
    if (!this.art.has(id)) return;
    const f = this.art.get(id).frames[0];
    this.decals.stamp(this.gfx.canvas(f), f.w, f.h, p.x, p.y, { kind: 'mark', alpha: 0.8, flip: Math.random() < 0.5 });
  }

  /** 전장 규칙 사건('vent.burst' 같은 이름) */
  arenaEvent(what: string, x: number | undefined, y: number | undefined, radius: number | undefined): void {
    const w = this.world;
    if (!w) return;
    const [fam, act] = what.split('.');
    const px = x ?? w.hero.x;
    const py = y ?? w.hero.y;
    const r = (radius ?? 3) * PX_PER_STUD;
    const juice = w.cfg.lab.juice;
    const R = (k: number): number => Math.max(12, Math.min(112, Math.round((r * k) / 4) * 4));
    switch (fam) {
      case 'vent':
      case 'vents':
        if (act === 'warn') this.fx.spray('vfx/bit/ember/-', Math.round(6 * this.amount), px, py, 0.6);
        else {
          this.fx.sprite(`vfx/boom/fire/r${R(1)}/lava`, px, py, { layer: Layer.Over });
          this.fx.spray('vfx/bit/flame/fire', Math.round(10 * this.amount), px, py, 1.2);
          this.flashLight(px, py, r * 2, '#ff7a2e', 0.8);
          if (juice) this.trauma(0.2);
        }
        break;
      case 'ice':
      case 'crack':
        if (act === 'break') {
          this.fx.sprite('prop/rule_crack_break', px, py, { layer: Layer.Floor });
          this.fx.spray('vfx/bit/iceBit/cold', Math.round(14 * this.amount), px, py, 1.2);
          if (juice) this.trauma(0.15);
        } else this.fx.spray('vfx/bit/snow/-', Math.round(4 * this.amount), px, py, 0.4);
        break;
      case 'sand':
        this.overlay.addFlash(getArena(w.cfg.arena).palette.fog, 0.25);
        break;
      case 'crystal':
      case 'crystals':
        this.fx.spray('vfx/bit/iceBit/crystal', Math.round((act === 'break' ? 14 : 4) * this.amount), px, py - 2, act === 'break' ? 1.3 : 0.6);
        if (act === 'break') {
          this.fx.sprite(`vfx/boom/lightning/r${R(1.2)}/crystal`, px, py - 1, { layer: Layer.Over, add: true });
          this.fx.sprite(`vfx/nova/bolt/lightning/r${R(2)}`, px, py, { layer: Layer.Floor, add: true });
          this.flashLight(px, py, r * 2.4, '#c08aff', 0.8);
          if (juice) this.trauma(0.25);
        } else this.fx.sprite('vfx/ehit/lightning', px, py - 2, { layer: Layer.Over });
        break;
      case 'regrow':
      case 'regrowth':
        this.fx.sprite('vfx/dust/land/dust', px, py, { layer: Layer.Floor });
        this.fx.spray('vfx/bit/leafBit/-', Math.round((act === 'bloom' ? 10 : 4) * this.amount), px, py, 0.8);
        break;
      case 'gear':
      case 'gears':
        if (act === 'hit') this.fx.spray('vfx/bit/metalBit/-', Math.round(6 * this.amount), px, py, 0.9);
        break;
      case 'moon':
      case 'bloodmoon':
        this.arena.moonUp = act !== 'fall';
        if (act !== 'fall') this.overlay.addFlash('#ff2a40', 0.3);
        break;
      case 'gust':
      case 'gusts':
        if (act === 'warn') this.fx.spray('vfx/bit/windLine/-', Math.round(8 * this.amount), px, py, 0.8);
        else if (juice) this.trauma(0.1);
        break;
      case 'tide':
        this.fx.spray('vfx/bit/drop/water', Math.round(12 * this.amount), px, py, 1);
        this.fx.spray('vfx/bit/rainSplash/-', Math.round(6 * this.amount), px, py, 0.6);
        break;
      case 'bolt':
      case 'lightning':
        if (act === 'warn') this.fx.sprite(`vfx/nova/bolt/lightning/r${R(1)}`, px, py, { layer: Layer.Floor, add: true });
        else this.strikeFromSky(px, py, r, '#ffe45c');
        break;
      case 'bones':
        this.fx.spray('vfx/bit/boneBit/-', Math.round(10 * this.amount), px, py, 1);
        this.fx.sprite('vfx/dust/land/dust', px, py, { layer: Layer.Floor });
        break;
      case 'rift':
      case 'rifts':
        this.fx.sprite(`vfx/nova/rune/dark/r${R(1.6)}`, px, py, { layer: Layer.Floor, add: true });
        this.fx.spray('vfx/bit/mote/dark', Math.round(8 * this.amount), px, py - 1, 0.8);
        break;
      case 'tome':
      case 'tomes':
        this.fx.spray('vfx/bit/paperBit/-', Math.round((act === 'page' ? 12 : 6) * this.amount), px, py - 2, 0.8);
        if (act === 'page') this.fx.sprite('vfx/levelup/light', w.hero.x, w.hero.y, { layer: Layer.Over, add: true, follow: w.hero.id });
        this.flashLight(px, py, 60, '#ffe0a0', 0.5);
        break;
      case 'star':
      case 'stars':
        if (act === 'fall') this.fx.sprite('prop/rule_star_fall', px, py, { layer: Layer.Air, add: true });
        else {
          this.fx.sprite(`vfx/boom/light/r${R(1)}/moon`, px, py, { layer: Layer.Over, add: true });
          this.fx.spray('vfx/bit/star/-', Math.round(12 * this.amount), px, py, 1.2);
          const crater = this.art.get('prop/rule_star_crater');
          const f = crater.frames[0];
          this.decals.stamp(this.gfx.canvas(f), f.w, f.h, px, py, { kind: 'scar' });
          this.flashLight(px, py, r * 2.5, '#c7d3ff', 0.9);
          this.overlay.addFlash('#e0e8ff', 0.2);
          if (juice) this.trauma(0.45);
        }
        break;
      case 'brew':
        this.fx.spray('vfx/bit/bubble/poison', Math.round((act === 'burst' ? 14 : 5) * this.amount), px, py, act === 'burst' ? 1.2 : 0.4);
        if (act === 'burst') this.fx.sprite(`vfx/boom/poison/r${R(1)}`, px, py, { layer: Layer.Over });
        break;
      case 'golden':
        this.fx.spray('vfx/bit/coinBit/-', Math.round(14 * this.amount), px, py - 1, 1.2);
        this.flashLight(px, py, 70, '#ffd34f', 0.9);
        break;
      case 'goldenGone':
        this.fx.spray('vfx/bit/puff/smoke', Math.round(8 * this.amount), px, py - 1, 0.6);
        break;
      case 'prism':
        for (const pal of ['splat', 'fire', 'light', 'vine', 'cold', 'lightning']) this.fx.spray(`vfx/bit/glow/${pal}`, Math.round(2 * this.amount), px, py - 1, 0.9);
        break;
      default:
        this.fx.spray('vfx/bit/glow/light', Math.round(5 * this.amount), px, py - 1, 0.6);
    }
  }
  /** 하늘에서 내려꽂는 번개 */
  strikeFromSky(x: number, y: number, r: number, color: string): void {
    const pick = { name: 'bolt', family: 'link' as const, id: '', pal: 'lightning', layer: 'over' as const, params: [] as const, add: true, bits: [{ id: 'vfx/bit/arc/lightning', n: 6 }], link: 'bolt' as const, shake: 0.5 };
    this.fx.pick(pick, {}, x + (Math.random() - 0.5) * 2, y - 22, 'lightning', { x2: x, y2: y, dur: 0.3 });
    this.fx.sprite(`vfx/boom/lightning/r${Math.max(12, Math.min(112, Math.round(r / 4) * 4))}`, x, y, { layer: Layer.Over, add: true });
    this.flashLight(x, y, r * 3, color, 1);
    this.overlay.addFlash('#fffbe0', 0.3);
    if (this.world?.cfg.lab.juice) this.trauma(0.35);
  }

  /* ───────────────────────── 프레임 ───────────────────────── */

  draw(g: Ctx, w: World, events: readonly SimEvent[], dt: number, settings: Settings): void {
    this.lap(0);
    this.settings = settings;
    if (w !== this.world) this.start(w);
    const labJuice = w.cfg.lab.juice;
    this.amountRaw = labJuice ? settings.juiceAmount : Math.min(0.3, settings.juiceAmount);
    this.amount = this.amountRaw;
    // 실험실 '타격 연출'이 꺼지거나 과즙 양이 0이면 바닥 얼룩을 남기지 않는다(docs/10-lab.md)
    this.decals.enabled = labJuice && settings.juiceAmount > 0;
    this.fx.amount = this.amount;
    this.kills.amount = this.amount;
    this.parts.cap = Math.max(60, Math.min(this.parts.list.length, Math.round(450 * this.amount)));
    this.numbers.cap = this.cam.viewW < 420 ? 24 : 48;
    this.t += dt;
    this.xpSpark -= dt;
    this.torchFlare = Math.max(0, this.torchFlare - dt);

    this.byActor.clear();
    for (const a of w.actors) this.byActor.set(a.id, a);
    this.byActor.set(w.hero.id, w.hero);
    this.byEnemy.clear();
    for (const e of w.enemies) this.byEnemy.set(e.id, e);

    for (let i = 0; i < events.length; i++) consume(this, events[i]);
    // 한 조각이 예산을 넘을 수 있으므로 싸움이 잠잠한 때(등장·웨이브 사이·선택 중)에만 만든다
    // 작업자에게 맡긴 것은 언제든 받는다. 여기서 직접 만드는 것만 조용한 때에
    if (this.warm?.pump()) this.warm = null;
    if (this.warm?.local && (w.phase === 'intro' || w.phase === 'clear' || w.phase === 'checkpoint' || w.offer !== null || w.enemies.length === 0)) {
      if (this.warm.step(() => performance.now(), WARM_MS)) this.warm = null;
    }

    // 갱신
    this.lap(1);
    const hero = w.hero;
    const boss = w.bossId !== null ? this.byEnemy.get(w.bossId) : undefined;
    this.aim.x = hero.x + Math.cos(hero.face) * 10;
    this.aim.y = hero.y + Math.sin(hero.face) * 10;
    this.cam.ceiling = boss && boss.hp > 0 ? this.bossCeiling(g, boss) : null;
    this.cam.update(dt, hero, this.aim, boss && boss.hp > 0 ? boss : null, settings.shake);
    this.actorList.length = 0;
    for (const a of this.byActor.values()) this.actorList.push(a);
    this.actors.update(this.actorList, dt);
    this.enemies.update(w.enemies, dt);
    for (const f of this.fx.list) {
      if (!f.on || f.follow === 0) continue;
      const a = this.byActor.get(f.follow);
      if (a) {
        f.x = a.x;
        f.y = a.y;
      }
    }
    this.fx.update(dt, this.onLand);
    this.parts.update(dt, w.wind.x, w.wind.y, this.land);
    this.kills.update(dt, this.onBurst);
    this.numbers.update(dt);
    this.overlay.update(dt);
    this.decals.update(dt);
    this.arena.updateWeather(dt, w, this.cam, this.amount);
    this.shapes.tick();
    for (const f of this.flashes) if (f.on && (f.t += dt) > 0.18) f.on = false;

    const cam = this.cam;
    const t = this.t;
    const flashScale = settings.flash;
    const rule = getArena(w.cfg.arena).rule;
    const rulesOn = w.cfg.lab.arenaRules;

    // 바닥
    this.lap(2);
    this.ground.draw(g, cam, t);
    this.decals.draw(g, cam);
    // 모래폭풍은 모래 그늘색으로 시야를 좁힌다
    this.light.begin(this.darkBase + w.darkness * 0.9, rule.r === 'sand' && w.darkness > 0 ? getArena(w.cfg.arena).palette.wall[1] : this.ground.voidColor);
    this.light.add(hero.x, hero.y, 70 + (1 - w.darkness) * 70, '#fff2d8', 0, 1);

    // 바닥에 눕는 것
    this.lap(3);
    if (rulesOn && rule.r === 'tide') for (const o of w.objects) if (o.kind !== 'trap') this.arena.tide(g, cam, o, rule.band, w.halfSize, t);
    this.nItems = 0;
    this.order.length = 0;
    for (const o of w.objects) {
      if (o.kind === 'trap') {
        this.shapes.trap(g, cam, o, t);
        continue;
      }
      if (!rulesOn) continue;
      const look = objectLook(rule, o, this.art, w.wave);
      if (!look) continue;
      if (look.flat) this.arena.object(g, cam, o, look, t, this.light);
      else this.push(o.y, K.Object, o, look);
    }
    for (const z of w.zones) this.shapes.zone(g, cam, z, t, this.light);
    this.fx.drawLayer(g, this.gfx, cam, Layer.Floor);
    for (const tg of w.telegraphs) this.shapes.telegraph(g, cam, tg, t);
    this.ageCut = this.partsAgeCut();
    this.drawParticles(g, true);
    for (const d of w.drops) this.loot.floor(g, cam, d);
    for (const e of w.enemies) if (e.state !== 'dead' && cam.visible(e.x, e.y, 60)) this.enemies.floor(g, cam, e, t);
    for (const a of this.actorList) if (cam.visible(a.x, a.y, 40)) this.actors.floor(g, cam, a, a === hero);
    for (const p of w.projectiles) if (p.z > 0.2 && cam.visible(p.x, p.y, 16)) this.shapes.shadowOf(g, cam, p.x, p.y, Math.max(2, p.radius * PX_PER_STUD * 0.8));

    // y정렬
    this.lap(4);
    for (const p of this.ground.props) if (cam.visible(p.x, p.y, 90)) this.push(p.y, K.Prop, p, null);
    for (const a of this.actorList) if (cam.visible(a.x, a.y, 60)) this.push(a.y, K.Actor, a, null);
    for (const e of w.enemies) if (e.state !== 'dead' && cam.visible(e.x, e.y, 90)) this.push(e.y, K.Enemy, e, null);
    for (const s of w.summons) this.push(s.y, K.Summon, s, null);
    for (const d of w.drops) this.push(d.y, K.Drop, d, null);
    for (const p of w.projectiles) this.push(p.y + 0.01, K.Proj, p, null);
    this.shapes.rings(w.projectiles, hero.dead ? undefined : hero);
    // 버프 입자는 따라가는 사람 바로 뒤(같은 y에서 먼저)에 그린다
    for (const f of this.fx.list) if (f.on && f.layer === Layer.Body) this.push(f.behind ? f.y - 0.02 : f.y, K.Fx, f, null);
    this.order.sort(byY);
    for (const it of this.order) this.drawItem(g, it, w);
    // 큰 적(보스) 그림과 겹친 영웅은 윤곽을 두르고 몸 위에 다시 그린다(보스 그림·피격 효과 안에 묻히지 않게)
    const heroOver = !hero.dead && cam.visible(hero.x, hero.y, 40) && this.heroBuried(hero, w);
    if (heroOver) this.actors.outlined(g, cam, hero, t, settings.flash, HERO_RIM);
    // 앞에 선 적(크기 무관)에 가려진 영웅·동료의 몸은 그 자리에 투시 그림(윤곽과 옅은 속)으로 보인다
    for (const a of this.actorList) if (!(a === hero && heroOver)) this.xrayActor(g, a, a === hero, w);

    // 위 효과
    this.lap(5);
    const hf = hero.dead ? null : this.actors.frameAt(cam, hero);
    const avoid = hf ? this.heroBox(hf.f, hf.left, hf.top) : undefined;
    this.actors.beginNames();
    for (const a of this.actorList) if (cam.visible(a.x, a.y, 60)) this.actors.over(g, cam, a, t, a === hero, avoid);
    for (const o of w.orbits) this.shapes.orbit(g, cam, o, t, this.light);
    this.fx.drawLayer(g, this.gfx, cam, Layer.Over);
    this.drawParticles(g, false);
    this.fx.drawLayer(g, this.gfx, cam, Layer.Air);
    // 탄막·과즙 조각이 영웅 몸 위로 몰리거나(탄이 영웅을 겨눠 모이는 장면) 보스 그림에 묻힌 영웅 위로 불·타격 효과가 겹치면
    // 영웅 투시 그림을 맨 위에 한 번 더 그린다. 속은 제 색을 옅게 두어 그 밑의 탄·효과도 비쳐 보인다
    if (!hero.dead && hero.downLeft <= 0 && cam.visible(hero.x, hero.y, 40) && (heroOver || this.heroCrowded(hero, w))) {
      const fr = this.actors.frameAt(cam, hero);
      if (fr) g.drawImage(this.gfx.xray(fr.f, fr.flip, XRAY_HERO.edge, null, CROWD_FILL_A), fr.left, fr.top);
    }
    if (rulesOn) this.arena.overlay(g, cam, w, t);

    // 빛
    this.lap(6);
    for (const p of this.ground.props) {
      if (!p.torch || !cam.visible(p.x, p.y, 120)) continue;
      const flick = 0.85 + 0.15 * Math.sin(t * 9 + p.phase * 20) + 0.08 * Math.sin(t * 23 + p.phase * 7);
      this.light.add(p.x, p.y - 5.5, 64 * flick * (1 + this.torchFlare * 0.4), getArena(w.cfg.arena).palette.glow, 0.3 * flick + this.torchFlare * 0.25, 0.9);
    }
    for (const f of this.flashes) if (f.on) this.light.add(f.x, f.y, f.r, f.color, f.a * (1 - f.t / 0.18), f.a * 0.6);
    this.light.render(g, cam, this.gfx);

    // 글자
    this.lap(7);
    this.ui.refresh(g.canvas, 1);
    for (const e of w.enemies) if (e.state !== 'dead' && cam.visible(e.x, e.y, 60)) this.enemies.over(g, cam, e, t, Math.hypot(e.x - hero.x, e.y - hero.y) < 6, this.ui, avoid);
    this.loot.beginLabels();
    for (const d of w.drops) this.loot.label(g, cam, d, Math.hypot(d.x - hero.x, d.y - hero.y) < NAME_NEAR, this.ui);
    this.numbers.draw(g, cam, this.text);

    // 화면 밖 화살표
    if (boss && boss.hp > 0) this.overlay.arrow(g, cam, boss.x, boss.y, '#ff4a3a', true);
    for (const e of w.enemies) if (!e.boss && e.elite.length > 0 && e.hp > 0) this.overlay.arrow(g, cam, e.x, e.y, '#ffb02e', false);
    // 화면 밖에서 공격을 준비하는 가까운 적. 터치 화면은 시야가 좁아 던지는 적이 화면 밖에 설 수 있다
    for (const e of w.enemies) if (!e.boss && e.elite.length === 0 && e.state === 'windup' && Math.abs(e.x - hero.x) < DANGER_NEAR && Math.abs(e.y - hero.y) < DANGER_NEAR) this.overlay.arrow(g, cam, e.x, e.y, '#ff5a4a', false);
    for (const d of w.drops) {
      const q = d.item?.quality;
      if (q === 'unique' || q === 'set' || q === 'runeword') this.overlay.arrow(g, cam, d.x, d.y, '#ff8f3d', false);
    }

    // 덮개
    this.lap(8);
    const life = hero.maxLife > 0 ? hero.life / hero.maxLife : 1;
    let dim = w.phase === 'downed' ? 0.55 : 0;
    if (w.phase === 'dead' || (this.deadAt >= 0 && w.phase === 'ended')) dim = Math.min(0.9, 0.55 + (t - Math.max(0, this.deadAt)) * 0.5);
    this.overlay.draw(g, cam, life, ACTIONS.hero.lowLife, dim, t, flashScale);
    if (this.ended) {
      const k = Math.min(1, (t - this.endedAt) / (this.ended === 'quit' ? 0.15 : 1.1));
      g.fillStyle = this.ended === 'withdraw' ? `rgba(255,246,224,${(k * 0.85).toFixed(3)})` : `rgba(8,3,8,${(k * 0.9).toFixed(3)})`;
      g.fillRect(0, 0, cam.viewW, cam.viewH);
    }
    this.lap(9);
  }

  /** 구간별 시간(ms, 지수 평균). 0 사건 1 갱신 2 바닥 3 바닥 물체 4 정렬 층 5 위 효과 6 빛 7 글자 8 덮개 */
  readonly phaseMs = new Float64Array(9);
  private lapAt = 0;
  private lapIdx = -1;
  private lap(i: number): void {
    const now = performance.now();
    if (this.lapIdx >= 0 && i > this.lapIdx) this.phaseMs[this.lapIdx] += (now - this.lapAt - this.phaseMs[this.lapIdx]) * 0.1;
    this.lapIdx = i < 9 ? i : -1;
    this.lapAt = now;
  }

  /** 영웅 몸(머리·몸통·발)의 몇 점이 보스 그림의 불투명한 곳 위에 있는가 */
  private heroBuried(hero: ActorState, w: World): boolean {
    const cam = this.cam;
    const hx = cam.sx(hero.x);
    const hy = cam.sy(hero.y);
    for (const e of w.enemies) {
      if (!e.boss || Math.abs(e.x - hero.x) > 16 || Math.abs(e.y - hero.y) > 16) continue;
      const b = this.enemies.bigBody(e, this.t, cam, BIG_BODY_PX);
      if (!b) continue;
      for (const [dx, dy] of HERO_PROBE) {
        let fx = Math.floor((hx + dx - b.left) / b.scale);
        const fy = Math.floor((hy + dy - b.top) / b.scale);
        if (fx < 0 || fy < 0 || fx >= b.f.w || fy >= b.f.h) continue;
        if (b.flip) fx = b.f.w - 1 - fx;
        if (b.f.data[(fy * b.f.w + fx) * 4 + 3] > 100) return true;
      }
    }
    return false;
  }
  /** 영웅 몸 상자(발밑 기준 스터드) 안에 떠 있는 입자·적 탄이 CROWD_COUNT개 이상인가 */
  private heroCrowded(hero: ActorState, w: World): boolean {
    const x0 = hero.x - CROWD_BOX.half, x1 = hero.x + CROWD_BOX.half;
    const y0 = hero.y - CROWD_BOX.up, y1 = hero.y + CROWD_BOX.down;
    let n = 0;
    for (const p of w.projectiles) {
      if (p.team === 'hero') continue;
      const sy = p.y - p.z;
      if (p.x > x0 && p.x < x1 && sy > y0 && sy < y1 && ++n >= CROWD_COUNT) return true;
    }
    const list = this.parts.list;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.on || p.flat || p.add) continue;
      const sy = p.y - p.z;
      if (p.x > x0 && p.x < x1 && sy > y0 && sy < y1 && ++n >= CROWD_COUNT) return true;
    }
    return false;
  }
  /**
   * 정렬 층에서 사람보다 뒤에(앞쪽 y에) 그려진 적이 그 사람의 몸을 덮었으면, 덮인 픽셀에만 그 사람 그림의 알파 모양으로
   * 1픽셀 윤곽과 옅은 속을 그린다(로비 가림 표시와 같은 방식). 적 몸은 반투명하게 만들지 않는다. 동료는 영웅보다 약하게.
   * 덮인 칸은 CPU 칸판(cover.ts, 그림마다 한 번 만든 불투명 판)으로 셈하고, 미리 만든 투시 그림에서 그 조각만 잘라 그린다(작업 캔버스·합성 없음)
   */
  private xrayActor(g: Ctx, a: ActorState, isHero: boolean, w: World): void {
    if (a.dead || a.downLeft > 0) return;
    const cam = this.cam;
    if (!cam.visible(a.x, a.y, 40)) return;
    const fr = this.actors.frameAt(cam, a);
    if (!fr) return;
    const { f, flip, left, top } = fr;
    const right = left + f.w;
    const bottom = top + f.h;
    const mask = this.mask;
    let begun = false;
    for (const e of w.enemies) {
      // 같은 y면 적이 나중에 그려진다(정렬 층에 사람을 먼저 넣는다)
      if (e.y < a.y || e.y - a.y > XRAY_REACH || Math.abs(e.x - a.x) > XRAY_REACH || e.state === 'dead' || e.state === 'burrow') continue;
      const q = this.enemies.place(e, this.t, cam);
      if (!q) continue;
      // EnemyDrawer.cover(drawScaled)와 같은 자리·크기
      const x = q.x + q.jitter;
      const one = q.sx === 1 && q.sy === 1;
      const dw = one ? q.f.w : Math.max(1, Math.round(q.f.w * q.sx));
      const dh = one ? q.f.h : Math.max(1, Math.round(q.f.h * q.sy));
      const dx = one ? x - q.ax : Math.round(x - q.ax * q.sx);
      const dy = one ? q.y - q.s.ay : Math.round(q.y - q.s.ay * q.sy);
      if (dx >= right || dx + dw <= left || dy >= bottom || dy + dh <= top) continue;
      if (!begun) {
        mask.begin(f.w, f.h);
        begun = true;
      }
      mask.stamp(left, top, solidBits(q.f), q.f.w, q.f.h, q.flip, dx, dy, dw, dh);
    }
    if (!begun) return;
    const n = mask.runs(solidBits(f), flip);
    if (n === 0) return;
    const look = isHero ? XRAY_HERO : XRAY_ALLY;
    // 미리 만든 투시 그림(그림마다 한 번)에서 덮인 조각만 잘라 그린다
    const img = this.gfx.xray(f, flip, look.edge, look.fill, look.fillA);
    const r = mask.rects;
    g.globalAlpha = look.alpha;
    for (let i = 0; i < n * 4; i += 4) g.drawImage(img, r[i], r[i + 1], r[i + 2], r[i + 3], left + r[i], top + r[i + 1], r[i + 2], r[i + 3]);
    g.globalAlpha = 1;
  }
  private readonly mask = new CoverMask();
  private readonly box: [number, number, number, number] = [0, 0, 0, 0];
  /** 영웅 그림의 화면 상자(투명한 위 여백은 뺀다) */
  private heroBox(f: PixelBuf, left: number, top: number): readonly [number, number, number, number] {
    this.box[0] = left;
    this.box[1] = top + this.enemies.top(f);
    this.box[2] = left + f.w;
    this.box[3] = top + f.h;
    return this.box;
  }
  /** 보스 그림 꼭대기를 보스 막대(HUD) 아래 끝보다 조금 밑에 두라는 카메라 천장. 막대가 없으면 null */
  private bossCeiling(g: Ctx, boss: EnemyState): { y: number; px: number } | null {
    const bar = this.ui.bottomOf(g.canvas, BOSS_BAR);
    if (bar === null || bar <= 0 || bar > this.cam.viewH * 0.5) return null;
    const top = this.enemies.topWorldY(boss, this.t);
    return top === null ? null : { y: top, px: Math.round(bar) + 6 };
  }

  private push(y: number, k: K, o: unknown, look: ObjectLook | null): void {
    let it = this.items[this.nItems];
    if (!it) this.items.push((it = { y: 0, k: K.Prop, o: null, look: null }));
    this.nItems++;
    it.y = y;
    it.k = k;
    it.o = o;
    it.look = look;
    this.order.push(it);
  }
  private drawItem(g: Ctx, it: DrawItem, w: World): void {
    const cam = this.cam;
    const t = this.t;
    switch (it.k) {
      case K.Prop: {
        const p = it.o as PropPlace;
        const s = p.sprite;
        const f = s.frames[Math.floor((t + p.phase * 3) * s.fps) % s.frames.length];
        const x = cam.sx(p.x);
        const y = cam.sy(p.y);
        g.drawImage(this.gfx.canvas(f, p.flip), x - (p.flip ? f.w - 1 - s.ax : s.ax), y - s.ay);
        break;
      }
      case K.Actor:
        this.actors.body(g, cam, it.o as ActorState, t, this.settings.flash);
        break;
      case K.Enemy:
        this.enemies.body(g, cam, it.o as EnemyState, t, this.settings.flash);
        break;
      case K.Summon:
        this.shapes.summon(g, cam, it.o as SummonState);
        break;
      case K.Drop:
        this.loot.body(g, cam, it.o as DropState, t, w.harvest, this.light);
        break;
      case K.Proj:
        this.shapes.projectile(g, cam, it.o as ProjectileState, this.light, w.hero.dead ? undefined : w.hero);
        break;
      case K.Object:
        if (it.look) this.arena.object(g, cam, it.o as ArenaObjectState, it.look, t, this.light);
        break;
      case K.Fx:
        this.fx.drawOne(g, this.gfx, cam, it.o as FxItem);
        break;
    }
  }
  /**
   * 이번 프레임에 그릴 입자의 나이 상한(수명 비율). 화면에 보이는 입자가 PARTS_DRAWN을 넘으면 수명이 많이 지난(옅어지는) 것부터 그리지 않는다.
   * 과즙 양을 올린 부하 장면에서 조각 600개를 다 그리면 그리기만 1ms 남짓이고 영웅 둘레가 조각으로 덮인다(아트 비평 6회차의 동시 수 상한)
   */
  private partsAgeCut(): number {
    const cam = this.cam;
    const list = this.parts.list;
    const hist = this.ageHist;
    hist.fill(0);
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.on) continue;
      const x = p.x * PX_PER_STUD - cam.originX;
      const y = (p.y - p.z) * PX_PER_STUD - cam.originY;
      if (x < -24 || y < -24 || x > cam.viewW + 24 || y > cam.viewH + 24) continue;
      hist[Math.min(AGE_BINS - 1, Math.floor((p.age / p.life) * AGE_BINS))]++;
      n++;
    }
    if (n <= PARTS_DRAWN) return 2;
    let sum = 0;
    for (let b = 0; b < AGE_BINS; b++) {
      sum += hist[b];
      if (sum > PARTS_DRAWN) return Math.max(1, b) / AGE_BINS;
    }
    return 2;
  }
  private readonly ageHist = new Uint16Array(AGE_BINS);
  private ageCut = 2;
  /** flat이면 땅에 누운 입자(몸 아래), 아니면 떠 있는 입자(몸 위) */
  private drawParticles(g: Ctx, flat: boolean): void {
    const cam = this.cam;
    const list = this.parts.list;
    const cut = this.ageCut;
    for (let pass = 0; pass < 2; pass++) {
      const add = pass === 1;
      if (add) g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.on || p.add !== add || p.flat !== flat || p.age >= p.life * cut) continue;
        const x = Math.round(p.x * PX_PER_STUD) - cam.originX;
        const y = Math.round((p.y - p.z) * PX_PER_STUD) - cam.originY;
        if (x < -24 || y < -24 || x > cam.viewW + 24 || y > cam.viewH + 24) continue;
        const a = this.parts.alphaOf(p);
        if (a < 1) g.globalAlpha = a;
        if (p.sprite) {
          const s = p.sprite;
          const f = s.frames[this.parts.frameOf(p)];
          if (f && f.w > 0) g.drawImage(this.gfx.canvas(f, p.flip), x - s.ax, y - s.ay);
        } else {
          g.fillStyle = p.color;
          g.fillRect(x, y, p.size, p.size);
        }
        if (a < 1) g.globalAlpha = 1;
      }
      if (add) g.globalCompositeOperation = 'source-over';
    }
  }
  /** 계측용 수 */
  counts(): { particles: number; fx: number; numbers: number; lights: number; decals: number; phases: number[] } {
    let fx = 0;
    for (const f of this.fx.list) if (f.on) fx++;
    return { particles: this.parts.count, fx, numbers: this.numbers.count, lights: this.light.drawn, decals: Math.round(this.decals.load), phases: Array.from(this.phaseMs, (v) => Math.round(v * 100) / 100) };
  }
}

const byY = (a: DrawItem, b: DrawItem): number => a.y - b.y;
