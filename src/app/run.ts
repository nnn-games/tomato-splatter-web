// 한 판: 세계를 만들고 단계를 돌리며, 사건을 저장·알림·안내·소리로 옮긴다. 자동 조종의 선택도 여기서 한다.
import type { Art } from '@/art';
import { itemIconId, type PreloadItem, type PreloadJob } from '@/art';
import type { GameAudio } from '@/audio';
import { WEAPON_CLASSES, type ActorState, type LabFlags, type PlayerInput, type Rng, type SaveData, type SimEvent, type World } from '@/core/contracts';
import { createRng, hashString } from '@/core/rng';
import { num } from '@/core/util';
import {
  ACTIONS, ALLY_RULES, arenaBoss, ARENAS, cardSchools, DB, DROPS, ECONOMY, FIRST_RUN, getArena, getBoss, getCard, getGem, getRune, getUltimate, LABELS, RANK_NAME, SCHOOL_DEFS, TIP_REPEAT_GAP, TIPS, WEAPON_CLASS_DEFS, type TipDef,
} from '@/data';
import { activeWeapon, applyRunEvent, beginRun, companionLine, compileHero, counter, finishRun, isFirstRun, isWeaponMaxed, itemView, lootHooks, noteRunLab, runReviveTokens, shortLevel, type RunContext, type RunEventOutcome } from '@/meta';
import { applyLab, botInput, canRevive, chooseCard, continueRun, createWorld, drainEvents, giveUp, rerollOffer, skipOffer, step, updateHero, useRevive, withdraw } from '@/sim';
import type { PortalView, QueueView, RunSummary, ScreenId } from './contract';
import type { BotSkill } from './devtools';
import { actorWarmList } from '@/render/run/actors';
import { arenaWarmIds } from '@/render/run/arena';
import { bossWarmIds } from '@/render/run/enemies';
import { ultimateBurstId } from '@/render/run/events';
import type { Trip } from './lobby';
import type { Stepper } from './loop';
import type { Persist } from './persist';
import { hurtDuck, PERFECT_SLOW, type RunSounds } from './soundMap';
import { fill, type StoreHandle } from './store';
import type { Tutorial } from './tutorial';

/** 쓰러지거나 돌아온 뒤 결과 화면까지 */
const OUTRO: Record<'withdraw' | 'dead' | 'quit', number> = { withdraw: 1.1, dead: 1.3, quit: 0.15 };
/** 보스 처치 연출. 시간은 화면 기준이다 */
const BOSS_DOWN = { hold: ACTIONS.hitstop.killBoss, slowSec: 1.1, slowMul: 0.28 } as const;
/** 카드가 날아 들어오는 동안은 그림을 만들지 않는다(초) */
const OFFER_SETTLE = 0.45;
/** 줍기를 묶어 쓰는 시간 */
export const PICKUP_SAVE_SEC = 2;

/* ───────────────────────── 1. 로딩·죽음 문구 ───────────────────────── */

const recentTips: string[] = [];
export function pickTip(rng: Rng, when: 'load' | 'death', level: number, needs: ReadonlySet<string> = new Set()): string {
  const open = TIPS.filter((t) => (t.when === when || t.when === 'both') && (t.maxLevel === undefined || level <= t.maxLevel) && !recentTips.includes(t.id));
  const fit = when === 'death' ? open.filter((t) => t.need !== undefined && needs.has(t.need)) : [];
  const rest = open.filter((t) => t.need === undefined || when === 'load');
  const pool: readonly TipDef[] = fit.length > 0 ? fit : rest.length > 0 ? rest : TIPS.filter((t) => t.when !== (when === 'load' ? 'death' : 'load'));
  const tip = rng.pick(pool);
  recentTips.push(tip.id);
  while (recentTips.length > TIP_REPEAT_GAP) recentTips.shift();
  return tip.text;
}

/* ───────────────────────── 2. 판 ───────────────────────── */

export interface RunDeps {
  save(): SaveData;
  handle: StoreHandle;
  audio: GameAudio;
  sounds: RunSounds;
  tutorial: Tutorial;
  persist: Persist;
  stepper: Stepper;
  art: Art;
  rng: Rng;
  juice(): boolean;
  hitstop(): boolean;
  rumble(events: readonly SimEvent[], heroId: number): void;
  /** 미리 만들기를 시작한 그림 목록을 렌더러에 알린다 */
  warmed(items: readonly PreloadItem[]): void;
}

export class RunSession {
  readonly world: World;
  readonly ctx: RunContext;
  readonly first: boolean;
  /** 이번 프레임에 나온 사건. 그린 뒤 비운다 */
  readonly frame: SimEvent[] = [];
  over: 'withdraw' | 'dead' | 'quit' | null = null;
  private outro = 0;
  private swapRequest = false;
  private lastX: number;
  private lastY: number;
  private chestLeft = 0;
  private talkLeft = 0;
  private readonly talkAt = new Map<string, number>();
  private talkClock = 0;
  private auto: { at: number; kind: string } = { at: 0, kind: '' };
  private slowCheck = 0;
  private bossJob: PreloadJob | null = null;
  private bossJobFor = '';
  private readonly effectJobs: PreloadJob[] = [];
  /** 카드 제시가 열려 있은 시간 */
  private offerT = 0;
  private shortTold = false;
  private idleTold = 0;
  private toldFull = -99;
  private readonly seenElite = new Set<number>();

  constructor(private readonly d: RunDeps, readonly trip: Trip, seed: number, lab: LabFlags) {
    const save = d.save();
    this.first = isFirstRun(save);
    // first는 첫 판의 느린 예고와 적 수를 시뮬레이션에 알린다(RunConfig 확장 요청).
    const cfg = {
      seed, arena: trip.arena, rank: trip.rank, startWave: trip.startWave, hero: compileHero(save), allies: trip.party, lab, loot: lootHooks(d.save), reviveTokens: runReviveTokens(save), lastSchools: save.lastSchools, first: this.first, autoPickup: save.settings.autoPickup,
    };
    this.world = createWorld(cfg);
    this.ctx = beginRun(save, this.world, Date.now());
    const h = this.world.hero;
    this.lastX = h.x;
    this.lastY = h.y;
    const arena = getArena(trip.arena);
    d.handle.banner({ title: arena.name, sub: lab.arenaRules ? `${arena.ruleName} · ${arena.ruleText}` : arena.title, tone: 'wave', hold: 2.6 });
    if (trip.party.length > 0) this.talk('start', 1);
    // 첫 판 여부는 meta.isFirstRun 하나로 정한다. 끝내지 못한 첫 판을 다시 하면 첫 판 안내도 다시 1번 판이다.
    d.tutorial.startRun(this.first ? 1 : Math.max(2, counter(save, 'runs')));
    // 로비(허수아비)에서 다 자란 무기의 궁극 안내는 쓸 수 있는 판에서 한다.
    const held = activeWeapon(save);
    if (held && isWeaponMaxed(held)) d.tutorial.event('ultimateOpen');
    d.sounds.start(this.world);
    this.preloadBoss();
  }

  get lab(): LabFlags {
    return this.world.cfg.lab;
  }
  /** 고르기를 기다리는 중이다(시뮬레이션이 스스로 멈춘다) */
  get choosing(): boolean {
    const w = this.world;
    return w.offer !== null || w.phase === 'checkpoint' || w.phase === 'dead' || w.phase === 'downed' || this.over !== null;
  }
  requestSwap(): void {
    this.swapRequest = true;
  }
  /** 장비·레벨이 바뀐 뒤. 벨트는 지금 수를 지킨다 */
  rebuild(): void {
    updateHero(this.world, { ...compileHero(this.d.save()), potions: this.world.hero.potions });
  }
  setLab(lab: LabFlags): void {
    applyLab(this.world, lab);
    // applyLab은 cfg.lab을 바꾸지 않으므로 기록 제외 판정을 meta에 따로 알린다.
    noteRunLab(this.world, lab);
  }

  /* ── 선택 ── */

  choose(index: number): void {
    const offer = this.world.offer;
    if (!offer || index < 0 || index >= Math.max(offer.cards.length, offer.schools.length)) return;
    chooseCard(this.world, index);
    this.drain();
  }
  reroll(): boolean {
    const ok = rerollOffer(this.world);
    this.drain();
    return ok;
  }
  skip(): void {
    skipOffer(this.world);
    this.drain();
  }
  deeper(): void {
    if (this.world.phase !== 'checkpoint') return;
    continueRun(this.world);
    this.d.tutorial.did('checkpointChosen');
    this.talk('goOn', 0.6);
    this.drain();
  }
  leave(): void {
    if (this.world.phase !== 'checkpoint') return;
    this.d.tutorial.did('checkpointChosen');
    withdraw(this.world);
    this.drain();
  }
  revive(): boolean {
    const ok = useRevive(this.world);
    if (ok) {
      this.d.tutorial.did('revived');
      this.drain();
      this.d.persist.schedule(0.2);
    }
    return ok;
  }
  quit(): void {
    giveUp(this.world);
    this.drain();
  }

  /* ── 한 단계 ── */

  step(input: PlayerInput): boolean {
    if (this.swapRequest) {
      input.swap = true;
      this.swapRequest = false;
    }
    step(this.world, input);
    if (this.world.hitstop > 0) {
      if (this.d.hitstop() && this.world.offer === null) this.d.stepper.hold(this.world.hitstop);
      this.world.hitstop = 0;
    }
    this.drain();
    this.track();
    return this.over === null;
  }
  bot(skill: BotSkill): PlayerInput {
    return botInput(this.world, skill);
  }

  private drain(): void {
    const list = drainEvents(this.world);
    if (list.length === 0) return;
    this.d.sounds.events(list, this.world);
    this.d.rumble(list, this.world.hero.id);
    for (const ev of list) {
      const out = applyRunEvent(this.d.save(), ev, this.ctx);
      this.onEvent(ev, out);
      this.frame.push(ev);
    }
  }

  private onEvent(ev: SimEvent, out: RunEventOutcome | null): void {
    const { handle, tutorial, persist, audio } = this.d;
    const w = this.world;
    const save = this.d.save();
    const heroId = w.hero.id;
    switch (ev.e) {
      case 'swing':
        if (ev.actor === heroId && ev.move === 'heavy') tutorial.did('use:heavy');
        if (ev.actor === heroId && ev.move === 'whirl') tutorial.did('use:whirl');
        break;
      case 'hit':
        if (ev.by === heroId && (ev.tag === 'basic' || ev.tag === 'heavy' || ev.tag === 'whirl')) tutorial.did(`hits:${ev.tag}`);
        break;
      case 'kill':
        tutorial.did('kills');
        if (ev.boss) break;
        if (this.d.rng.chance(0.05)) this.talk('kill');
        break;
      case 'evade':
        if (ev.actor !== heroId) break;
        tutorial.did('use:evade');
        if (ev.perfect && this.d.juice() && this.d.hitstop()) this.d.stepper.slow(PERFECT_SLOW.sec, PERFECT_SLOW.timeMul);
        break;
      case 'heroHit':
        if (ev.actor === heroId) {
          if (!ev.blocked) hurtDuck(audio, ev.amount, w.hero.maxLife);
          if (w.hero.life < w.hero.maxLife * ACTIONS.hero.lowLife) this.talk('heroLow');
        } else if (this.d.rng.chance(0.06)) this.talk('hurt', ALLY_RULES.talkChance, ev.actor);
        break;
      case 'skill':
        if (ev.actor === heroId) tutorial.did('use:skill');
        break;
      case 'ultimate':
        if (ev.actor === heroId) tutorial.did('use:ultimate');
        break;
      case 'potion':
        if (ev.actor === heroId) tutorial.did('use:potion');
        handle.touch();
        break;
      case 'cardOffer':
        tutorial.event('cardOffer');
        // 고르는 동안 세 장의 그림을 모두 만들어 둔다(고른 뒤 싸우는 중에 만들면 끊긴다)
        if (w.offer) this.effectJobs.push(this.preload(w.offer.cards.flatMap((c) => this.d.art.sets.effects(getCard(c.id), c.rank))));
        this.talk('card', 0.4);
        persist.schedule(PICKUP_SAVE_SEC);
        break;
      case 'cardTaken': {
        tutorial.did('cardTaken');
        const def = getCard(ev.id);
        this.effectJobs.push(this.preload(this.d.art.sets.effects(def, ev.rank)));
        if (w.tally.cardsTaken.length === 1) handle.banner({ title: fill(LABELS.run.schoolPick, { school: SCHOOL_DEFS[def.school].name }), sub: SCHOOL_DEFS[def.school].blurb, tone: 'school' });
        else if (def.kind === 'fusion') handle.banner({ title: def.name, sub: LABELS.cards.fusion, tone: 'school' });
        handle.touch();
        break;
      }
      case 'resonance':
        handle.banner({ title: fill(LABELS.cards.resonance, { school: SCHOOL_DEFS[ev.school].name, n: ev.count }), sub: DB.resonances.get(`${ev.school}:${ev.count}`)?.name, tone: 'school' });
        break;
      case 'wave':
        tutorial.wave(ev.wave);
        tutorial.bossFight(false);
        if (ev.wave % 10 !== 0) {
          const named = DB.arenas.get(w.cfg.arena)?.patterns.find((p) => p.id === ev.pattern);
          handle.banner({ title: fill(LABELS.run.wave, { n: ev.wave }), sub: ev.hint ?? named?.hint ?? (ev.wave % 10 >= 7 ? fill(LABELS.run.bossSoon, { n: 10 - (ev.wave % 10) }) : undefined), tone: 'wave', hold: 1.6 });
          if (ev.wave > w.cfg.startWave) this.talk('wave');
        }
        if (ev.wave % 10 === 5) this.preloadBoss();
        break;
      case 'waveClear':
        if (ev.wave % 10 !== 0) handle.banner({ title: LABELS.run.cleared, tone: 'clear', hold: 1.1 });
        // 웨이브를 끝낼 때마다 쓴다. 갑자기 닫아도 여기까지는 남는다.
        persist.schedule(0.1);
        handle.touch();
        break;
      case 'bossIntro': {
        const boss = getBoss(ev.boss);
        tutorial.bossFight(true);
        tutorial.event('bossIntro');
        handle.banner({ title: boss.name, sub: boss.title, tone: 'boss' });
        this.talk('boss', 0.8, undefined, { boss: boss.name });
        break;
      }
      case 'bossPhase': {
        const phase = DB.bosses.get(ev.boss)?.phases[ev.phase];
        if (ev.say ?? phase?.say) handle.banner({ title: phase?.name ?? '', sub: ev.say ?? phase?.say, tone: 'boss', hold: 1.8 });
        break;
      }
      case 'bossDown':
        tutorial.bossFight(false);
        if (this.d.juice()) {
          if (this.d.hitstop()) this.d.stepper.hold(BOSS_DOWN.hold, true);
          this.d.stepper.slow(BOSS_DOWN.slowSec, BOSS_DOWN.slowMul);
        }
        handle.banner({ title: `${getBoss(ev.boss).name} 처치`, tone: 'clear', hold: 2.2 });
        this.talk('bossDown', 0.8);
        persist.schedule(0.1);
        break;
      case 'checkpoint':
        tutorial.event('checkpoint');
        this.chestLeft = 1.4;
        persist.schedule(0.1);
        this.talk('goOn', 0.5);
        break;
      case 'drop':
        if (ev.quality) tutorial.event('itemDrop');
        break;
      case 'pickup':
        this.onPickup(ev, out);
        break;
      case 'down':
        if (ev.actor === heroId) {
          tutorial.event('down');
          this.talk('heroDown', 1);
        } else {
          const a = w.actors.find((x) => x.id === ev.actor);
          if (a) handle.toast(fill(LABELS.run.allyDown, { name: a.name }), 'bad');
          this.talk('down', 0.8, ev.actor);
        }
        break;
      case 'revive':
        if (ev.actor !== heroId) {
          const a = w.actors.find((x) => x.id === ev.actor);
          if (a) handle.toast(fill(LABELS.run.raised, { name: a.name }), 'good');
          this.talk('raised', 0.7, ev.actor);
        } else this.talk('raising', 0.5);
        break;
      case 'dead':
        handle.toast(pickTip(this.d.rng, 'death', save.level, this.deathNeeds()), 'info');
        tutorial.event('down');
        persist.schedule(0.1);
        break;
      case 'ended':
        tutorial.bossFight(false);
        if (this.over === null) {
          this.over = ev.reason;
          this.outro = OUTRO[ev.reason];
          if (ev.reason === 'withdraw') this.talk('leave', 0.8);
        }
        break;
      case 'xp':
        if (out) this.onGrowth(out);
        handle.touch();
        break;
      case 'arena':
        if (ev.what === 'golden') handle.toast(LABELS.run.golden, 'loot');
        else if (ev.what === 'goldenGone') handle.toast(LABELS.run.goldenGone, 'info');
        else if (ev.what === 'prism') handle.toast(LABELS.run.prism, 'loot');
        break;
      case 'toast':
        handle.toast(ev.text, 'info');
        break;
      default:
        break;
    }
    if (out?.refilled) handle.toast(fill(LABELS.run.beltRefill, { n: out.refilled }), 'good');
    if (out?.rank) handle.banner({ title: `${getArena(w.cfg.arena).name} ${RANK_NAME[out.rank]}`, sub: '새 등급이 열렸습니다', tone: 'level', hold: 2.2 });
    if (out?.seedSpent) handle.touch();
  }

  private onPickup(ev: Extract<SimEvent, { e: 'pickup' }>, out: RunEventOutcome | null): void {
    const { handle, tutorial, persist, audio } = this.d;
    const save = this.d.save();
    const spec = ev.spec;
    persist.schedule(PICKUP_SAVE_SEC);
    handle.touch();
    if (spec.kind === 'item') {
      tutorial.did('pickup');
      if (out?.bagFull) {
        if (this.world.time - this.toldFull > 12) {
          this.toldFull = this.world.time;
          handle.toast(LABELS.run.bagFull, 'bad');
          audio.sfx('ui.error');
        }
        tutorial.event('bagNearlyFull');
        return;
      }
      const view = itemView(spec.item, save);
      const great = view.quality === 'unique' || view.quality === 'set' || view.quality === 'runeword';
      if (great) {
        handle.banner({ title: view.name, sub: view.ultimateName ? `${LABELS.item.ultimate} · ${view.ultimateName}` : view.baseName, tone: 'loot', hold: 2.2 });
        this.talk('loot', 0.7);
      }
      if (great || view.quality === 'rare' || (view.quality === 'magic' && save.level < 8)) {
        handle.toast(view.ultimateName ? `${view.name} · ${view.ultimateName}` : view.name, 'loot', { quality: view.quality, icon: itemIconId(spec.item) });
      }
      if (save.bag.length >= ECONOMY.bag - 6) tutorial.event('bagNearlyFull');
    } else if (spec.kind === 'rune') handle.toast(`${getRune(spec.ref).name} 룬${spec.amount > 1 ? ` ${spec.amount}` : ''}`, 'loot', { icon: `icon/rune/${spec.ref}` });
    else if (spec.kind === 'gem') handle.toast(getGem(spec.ref).name, 'loot', { icon: `icon/gem/${spec.ref}` });
  }

  private onGrowth(out: RunEventOutcome): void {
    const { handle, tutorial, audio, persist } = this.d;
    const save = this.d.save();
    if (out.rebuild) this.rebuild();
    if (out.levels) {
      handle.banner({ title: `${LABELS.common.level} ${save.level}`, sub: fill(LABELS.character.points, { n: save.points }), tone: 'level' });
      audio.sfx('level.hero');
      tutorial.event('levelUp');
      persist.schedule(PICKUP_SAVE_SEC);
    }
    if (out.weaponLevels) {
      const weapon = activeWeapon(save);
      if (weapon) handle.toast(`${itemView(weapon, save).name} ${LABELS.common.level} ${weapon.level}`, 'level');
      audio.sfx('level.weapon');
      if (out.ultimateOpened !== undefined) {
        const ult = DB.ultimates.get(out.ultimateOpened);
        handle.banner({ title: fill(LABELS.result.ultOpen, { name: ult?.name ?? '' }), sub: ult?.flavor, tone: 'level', hold: 2.8 });
        audio.sfx('ult.unlock');
        audio.duck(0.6, 1.2);
        if (ult) this.effectJobs.push(this.preload([ultimateBurstId(ult.id), ...this.d.art.sets.effects(ult)]));
        tutorial.event('ultimateOpen');
        persist.schedule(0.1);
      }
    }
  }

  /** 사건으로 오지 않는 것: 이동 거리, 예고, 기력, 정예, 낮은 생명력, 교체 */
  private track(): void {
    const { tutorial, handle } = this.d;
    const w = this.world;
    const h = w.hero;
    const save = this.d.save();
    if (save.activeSet !== h.activeSet) {
      save.activeSet = h.activeSet;
      tutorial.did('use:swap');
      handle.touch();
    }
    const moved = Math.hypot(h.x - this.lastX, h.y - this.lastY);
    if (moved > 0.001 && moved < 2) tutorial.did('move', moved);
    this.lastX = h.x;
    this.lastY = h.y;
    this.slowCheck -= 1 / 60;
    if (this.slowCheck > 0) return;
    this.slowCheck = 0.2;
    for (const t of w.telegraphs) {
      if (t.team !== 'enemy') continue;
      tutorial.event('telegraph');
      break;
    }
    const heavy = WEAPON_CLASS_DEFS[h.build.weapon.weaponClass].heavy;
    if (h.cds.heavy <= 0 && h.mana >= num(heavy.mana) && w.remaining > 0) tutorial.event('manaHeavy');
    if (h.life > 0 && h.life < h.maxLife * ACTIONS.hero.lowLife && h.potions.some((p) => p && p.count > 0)) tutorial.event('lifeLow');
    for (const e of w.enemies) {
      if (e.boss || e.elite.length === 0 || this.seenElite.has(e.id)) continue;
      this.seenElite.add(e.id);
      tutorial.event('eliteSpawn');
      this.talk('elite', 0.5);
    }
    // 구경만 하면 전리품이 준다는 것을 판마다 두 번까지 알린다.
    if (w.phase === 'wave' && w.time - h.lastAct > DROPS.participation.windowSec + 4 && w.enemies.length > 0 && this.idleTold < 2) {
      this.idleTold++;
      handle.toast(LABELS.run.idle, 'bad');
    }
    if (!this.shortTold && this.lab.loot && w.phase === 'wave') {
      const level = shortLevel({ arena: w.cfg.arena, band: w.band, rank: w.cfg.rank, areaLevel: w.areaLevel, heroLevel: save.level });
      if (level !== null && level > save.level) {
        this.shortTold = true;
        handle.toast(fill(LABELS.run.short, { level }), 'info');
      }
    }
  }

  private deathNeeds(): Set<string> {
    const w = this.world;
    const out = new Set<string>();
    if (w.bossId !== null) out.add('boss');
    if (w.enemies.length >= 12) out.add('swarm');
    if (w.projectiles.some((p) => p.team === 'enemy')) out.add('ranged');
    if (w.hero.potions.some((p) => p && p.count > 0) && this.ctx.potionsUsed === 0) out.add('noPotionUsed');
    if (this.ctx.evades < Math.max(2, w.wave)) out.add('noEvadeUsed');
    if (w.harvest < 0.4) out.add('lowHarvest');
    if (w.hero.cards.length >= 6) out.add('manyCards');
    return out;
  }

  /* ── 매 프레임 ── */

  /** 결과 화면으로 넘어갈 때가 되면 true */
  update(dt: number, paused: boolean): boolean {
    this.talkClock += dt;
    this.offerT = this.world.offer !== null ? this.offerT + dt : 0;
    this.talkLeft -= dt;
    if (this.chestLeft > 0 && (this.chestLeft -= dt) <= 0) this.d.tutorial.did('chestOpened');
    this.d.sounds.frame(this.world, dt, !paused && this.world.offer === null && this.over === null);
    this.work();
    if (this.over === null) return false;
    this.outro -= dt;
    return this.outro <= 0;
  }
  /**
   * 조용한 때에만 보스와 카드 그림을 만든다. 한 조각이 0.1초를 넘기도 해서 싸우는 중에는 만들지 않는다.
   * 카드 제시는 카드가 날아 들어온 뒤부터, 갈림길·쓰러짐은 바로. 보스는 웨이브 사이에도 만들지 않는다(직전 웨이브만 예외).
   */
  private work(): void {
    const w = this.world;
    const now = (): number => performance.now();
    // 작업자에게 맡기고 받는 것은 싸우는 중에도 한다(본 스레드는 캐시에 넣기만 한다). 여기서 직접 만들 것만 조용한 때를 기다린다
    for (let i = this.effectJobs.length - 1; i >= 0; i--) if (this.effectJobs[i].pump()) this.effectJobs.splice(i, 1);
    if (this.bossJob?.pump()) this.bossJob = null;
    const still = (w.offer !== null && this.offerT > OFFER_SETTLE) || w.phase === 'checkpoint' || w.phase === 'dead';
    // 웨이브가 막 시작해 적이 아직 없는 순간은 곧 싸움이라 넣지 않는다(장판 한 장이 60ms를 넘기도 한다)
    const between = w.phase === 'clear';
    if (!still && !between) return;
    const job = this.effectJobs.find((j) => j.local);
    if (job) {
      if (job.step(now, still ? 10 : 3)) this.effectJobs.splice(this.effectJobs.indexOf(job), 1);
      return;
    }
    if (this.bossJob?.local && (still || w.wave % 10 === 9) && this.bossJob.step(now, still ? 10 : 4)) this.bossJob = null;
  }
  private preload(items: readonly PreloadItem[], priority: number = PRIORITY.effects): PreloadJob {
    this.d.warmed(items);
    return this.d.art.preload(items, priority);
  }
  private preloadBoss(): void {
    const boss = arenaBoss(getArena(this.trip.arena), Math.ceil(Math.max(1, this.world.wave) / 10) * 10).id;
    if (boss === this.bossJobFor) return;
    this.bossJobFor = boss;
    this.bossJob = this.preload(bossLoadList(this.d.art, boss), PRIORITY.boss);
    this.bossJob.pump();
  }

  /* ── 동료의 말 ── */

  private talk(key: Parameters<typeof companionLine>[2], chance: number = ALLY_RULES.talkChance, speaker?: number, values: { boss?: string } = {}): void {
    if (this.talkLeft > 0 || !this.lab.allies || this.trip.party.length === 0 || !this.d.rng.chance(chance)) return;
    const allies: ActorState[] = this.world.actors.filter((a) => a.kind === 'ally' && (speaker === undefined ? !a.dead : a.id === speaker));
    const open = allies.filter((a) => this.talkClock - (this.talkAt.get(a.name) ?? -99) >= ALLY_RULES.talkGap);
    if (open.length === 0) return;
    const a = this.d.rng.pick(open);
    this.talkLeft = ALLY_RULES.partyTalkGap;
    this.talkAt.set(a.name, this.talkClock);
    const line = companionLine(this.d.rng, a.style ?? 'careful', key, { hero: this.world.hero.name, arena: getArena(this.trip.arena).name, ...values });
    this.d.handle.toast(`${a.name}: ${line}`, 'info', { icon: 'ui/icon/party' });
  }

  /* ── 끝 ── */

  finish(): RunSummary {
    const summary = finishRun(this.d.save(), this.world, Date.now());
    this.d.sounds.stop();
    this.d.tutorial.leave();
    return summary;
  }

  /* ── 자동 조종 ── */

  /** 고르는 화면에서 봇이 할 일. 사람이 읽을 만큼 쉬었다 고른다 */
  autoChoose(skill: BotSkill, dt: number): void {
    const w = this.world;
    const kind = w.offer ? `offer${w.tally.cardsTaken.length}` : w.phase === 'checkpoint' || w.phase === 'dead' ? w.phase : '';
    if (kind !== this.auto.kind) this.auto = { kind, at: 0 };
    if (!kind) return;
    this.auto.at += dt;
    if (this.auto.at < (w.phase === 'checkpoint' ? 1.2 : 0.5)) return;
    this.auto = { kind: '', at: 0 };
    if (w.offer) this.choose(this.bestCard(skill));
    else if (w.phase === 'checkpoint') {
      const limit = skill === 'novice' ? 20 : skill === 'average' ? 40 : 80;
      if (w.wave >= limit) this.leave();
      else this.deeper();
    } else if (!(canRevive(w) && this.revive())) this.quit();
  }
  private bestCard(skill: BotSkill): number {
    const offer = this.world.offer;
    if (!offer || offer.cards.length === 0) return 0;
    if (skill === 'novice') return this.d.rng.int(0, offer.cards.length - 1);
    const main = this.world.school;
    let best = 0;
    let top = -1;
    offer.cards.forEach((c, i) => {
      const def = getCard(c.id);
      const score = (c.fusion ? 5 : 0) + (main !== null && cardSchools(def).includes(main) ? 3 : 0) + (c.isNew ? 0 : 1.5) + (def.kind === 'skill' && this.world.hero.cards.length === 0 ? 2 : 0) + this.d.rng.next() * (skill === 'expert' ? 0.4 : 2);
      if (score > top) {
        top = score;
        best = i;
      }
    });
    return best;
  }
}

/* ───────────────────────── 3. 불러오기와 미리 만들기 ───────────────────────── */

/** 작업자에게 맡기는 순서(작을수록 먼저) */
export const PRIORITY = { loading: 0, effects: 1, boss: 2, title: 2, lobby: 3, icons: 4 } as const;
/** 다음 판을 미리 만들다가 이만큼 그림을 들고 있으면 멈춘다(바이트). 판 사이의 정리는 app의 ART_BUDGET이 한다 */
const PREP_BYTES = 200_000_000;
/** 로비에서 미리 만들 전장 수 */
const PREP_ARENAS = 3;
/** 작업자가 없을 때 쉬는 틈에 직접 만드는 시간(ms)과 그 틈이 이만큼은 남아 있어야 한다 */
const IDLE_MS = 4;
const IDLE_NEED_MS = 8;

/** 보스 싸움에 쓰는 그림: 모든 동작·조각·부르는 적과 장면 쪽 덧칠 */
export const bossLoadList = (art: Art, boss: string): PreloadItem[] => [...art.sets.boss(boss), ...bossWarmIds(boss).filter((id) => art.has(id))];

/** 전장 쪽(누가 가든 같은 것): 바닥·소품·적·규칙 물체 */
const arenaLoadList = (art: Art, arena: string): PreloadItem[] => [...art.sets.arena(arena), ...arenaWarmIds(art, getArena(arena))];

/** 영웅 두 벌: 렌더러가 그릴 때 쓰는 열쇠 그대로(든 방패·고유 무기까지)의 든 모습·휘두름 */
function heroLoadList(art: Art, save: SaveData): PreloadItem[] {
  const items: PreloadItem[] = [];
  for (const build of compileHero(save).sets) if (build) items.push(...actorWarmList(art, save.look, build));
  return items;
}
/** 든 세트로 판을 시작하자마자 쓰는 것(쓰러짐·기술 자세와 다른 세트는 판 초반에 받아도 된다) */
function heroFirstSeen(art: Art, save: SaveData): { now: PreloadItem[]; later: PreloadItem[] } {
  const now: PreloadItem[] = [], later: PreloadItem[] = [];
  compileHero(save).sets.forEach((build, set) => {
    if (!build) return;
    for (const it of actorWarmList(art, save.look, build)) {
      const spec = art.specOf(it);
      (set === save.activeSet && !(spec?.k === 'armed' && LATE_POSES.has(spec.anim)) ? now : later).push(it);
    }
  });
  return { now, later };
}
/** 열린 궁극의 효과와 아직 닫힌 궁극의 터짐(판 중에 열려 바로 쓰면 그 자리에서 만들게 된다: 0.2초 넘게 멈춤) */
function ultimateLoadList(art: Art, save: SaveData): PreloadItem[] {
  const items: PreloadItem[] = [];
  for (const build of compileHero(save).sets) {
    const ult = build?.weapon.ultimate;
    if (!ult) continue;
    if (build.weapon.ultimateOpen) items.push(...art.sets.effects(getUltimate(ult)));
    items.push(ultimateBurstId(ult));
  }
  return items;
}
/** 판이 열리자마자 보이는 동료의 모습(서 있기·달리기) */
const FIRST_SEEN: ReadonlySet<string> = new Set(['idle', 'run']);
/** 영웅이 판 초반에 쓰지 않는 자세 */
const LATE_POSES: ReadonlySet<string> = new Set(['down', 'dead', 'cast']);

export interface LoadPlan {
  /** 불러오기 화면이 기다리는 것 */
  items: PreloadItem[];
  /** 작업자에게 이미 맡겨 판 초반에 받는 것(작업자가 없으면 비어 있고 모두 items에 있다) */
  background: PreloadItem[];
}
/**
 * 판 하나에 필요한 그림. 작업자가 있으면 불러오기 화면은 영웅·전장·동료의 서 있는 모습만 기다리고,
 * 동료의 나머지 동작·휘두름과 궁극은 뒤에서 받는다(받기 전에 그리면 art가 서 있는 모습·빈 그림으로 잠깐 대신한다).
 * 보스는 판이 시작되면 RunSession이 맡긴다. 작업자가 없으면 예전처럼 첫 보스까지 모두 기다린다.
 */
export function runLoadList(art: Art, save: SaveData, trip: Trip): LoadPlan {
  // 전장(바닥 한 장이 0.3~1초로 가장 길다)을 먼저 맡겨야 작업자들이 고르게 끝난다
  const hero = heroFirstSeen(art, save), items = [`icon/arena/${trip.arena}`, ...arenaLoadList(art, trip.arena), ...hero.now], later = [...hero.later, ...ultimateLoadList(art, save)];
  for (const a of trip.party)
    for (const it of actorWarmList(art, a.look, a.build)) {
      const spec = art.specOf(it);
      (spec?.k === 'armed' && FIRST_SEEN.has(spec.anim) ? items : later).push(it);
    }
  if (!art.remote) {
    const boss = arenaBoss(getArena(trip.arena), Math.ceil(Math.max(1, trip.startWave) / 10) * 10).id;
    return { items: [...items, ...later, ...bossLoadList(art, boss)], background: [] };
  }
  art.preload(later, PRIORITY.effects).pump();
  return { items, background: later };
}
/** 목록의 캐시 열쇠(판 사이 정리에서 남길 것) */
export function loadKeys(art: Art, items: readonly PreloadItem[]): Set<string> {
  const out = new Set<string>();
  for (const it of items) {
    const spec = art.specOf(it);
    if (spec) out.add(art.keyOf(spec));
  }
  return out;
}

type IdleHandle = number;
const idle = (cb: (budget: () => number) => void): IdleHandle => {
  if (typeof requestIdleCallback === 'function') return requestIdleCallback((d) => cb(() => d.timeRemaining()), { timeout: 500 });
  return window.setTimeout(() => { const until = performance.now() + IDLE_NEED_MS + IDLE_MS; cb(() => until - performance.now()); }, 50);
};

/**
 * 다음 판을 미리 만든다. 제목·만들기 화면에서는 첫 판의 전장을, 로비에서는 줄 선 포탈(없으면 열린 포탈)의 전장과 내 든 모습을.
 * 작업자에게 맡기기만 하고, 작업자가 없으면 쉬는 틈(requestIdleCallback)에 조금씩 직접 만든다.
 */
export class RunPrep {
  private job: PreloadJob | null = null;
  private plan = '';
  private checkLeft = 0;
  private waiting: IdleHandle | null = null;
  private icons = false;

  constructor(private readonly art: Art, private readonly save: () => SaveData | null) {}

  frame(dt: number, screen: ScreenId, portals: readonly PortalView[], queue: QueueView | null): void {
    if (!this.icons && this.art.remote && (screen === 'title' || screen === 'lobby')) {
      // 아이콘(1100장, 합 3~4MB)은 화면이 그 자리에서 만들어 판 중 알림·카드 제시가 20~100ms씩 멈췄다. 작업자가 놀 때 모두 만들어 둔다(저장소에도 남는다)
      this.icons = true;
      idle(() => this.art.preload(this.art.ids().filter((id) => id.startsWith('icon/')), PRIORITY.icons).pump());
    }
    this.checkLeft -= dt;
    if (this.checkLeft <= 0) {
      this.checkLeft = 0.5;
      this.replan(screen, portals, queue);
    }
    const job = this.job;
    if (!job) return;
    if (job.pump()) { this.job = null; return; }
    if (!job.local || this.waiting !== null || screen === 'run' || screen === 'loading') return;
    this.waiting = idle((left) => {
      this.waiting = null;
      if (this.job !== job || left() < IDLE_NEED_MS) return;
      const until = performance.now() + Math.min(IDLE_MS, left() - 2);
      job.step(() => performance.now(), Math.max(1, until - performance.now()));
    });
  }

  private replan(screen: ScreenId, portals: readonly PortalView[], queue: QueueView | null): void {
    const save = this.save();
    let arenas: string[] = [];
    let hero = false;
    let priority: number = PRIORITY.lobby;
    let swings = false;
    if (screen === 'title' || screen === 'create') {
      // 작업자가 없으면 첫 화면에서는 미리 만들지 않는다(한 장이 0.2초를 넘기도 해 화면이 끊긴다)
      if (!this.art.remote) return;
      // 전장 그림표(포탈·불러오기 화면이 한 장에 0.15~0.25초씩 본 스레드에서 만든다)는 누구에게나 미리
      const first = !save || isFirstRun(save);
      arenas = first ? [FIRST_RUN.arena] : [];
      priority = PRIORITY.title;
      // 만들기 화면에서 고를 무기 유형은 아직 모르지만 휘두름은 생김새와 상관없어 여섯 유형 모두 미리 만든다(동료도 쓴다)
      swings = first && screen === 'create';
    } else if (screen === 'lobby' && save) {
      hero = true;
      const open = portals.flatMap((p) => p.arenas).filter((a) => !a.locked);
      const pick = queue ? [...(queue.outcome ? [queue.outcome] : []), ...queue.arenas] : [...open.filter((a) => a.featured), ...open].map((a) => a.id);
      // 작업자가 없으면 본 스레드의 쉬는 틈만 쓰므로 가장 그럴듯한 하나만
      arenas = [...new Set(pick)].slice(0, this.art.remote ? PREP_ARENAS : 1);
    } else return;
    const key = `${screen}|${hero && save ? JSON.stringify([save.look, save.equip]) : ''}|${arenas.join(',')}|${swings}`;
    if (key === this.plan) return;
    this.plan = key;
    if (this.art.stats().bytes > PREP_BYTES) return;
    const items: PreloadItem[] = arenas.map((a) => `icon/arena/${a}`);
    if (hero && save) items.push(...heroLoadList(this.art, save), ...ultimateLoadList(this.art, save));
    for (const a of arenas) items.push(...arenaLoadList(this.art, a));
    if (screen === 'lobby') for (const p of portals) for (const a of p.arenas) items.push(`icon/arena/${a.id}`);
    else for (const a of ARENAS) items.push(`icon/arena/${a.id}`);
    if (swings) for (const cls of WEAPON_CLASSES) items.push(...this.art.sets.swings(cls));
    this.job = this.art.preload(items, priority);
  }
}

/** 판의 시드. 주소로 고정했으면 판마다 한 칸씩 움직인다 */
export const runSeed = (fixed: number | null, runs: number): number => (fixed !== null ? (fixed + runs * 7919) >>> 0 : hashString(`${Date.now()}/${performance.now()}`));
export const newRng = (salt: string): Rng => createRng(hashString(`${salt}/${Date.now()}/${performance.now()}`));
