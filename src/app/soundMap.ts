// 판의 사건과 상태 변화를 소리로 낸다: 거리·좌우, 한 프레임의 과다 억제, 반복음, 음악의 긴장도.
import { runIntensity, soundsFor, type GameAudio, type SoundContext, type SoundCue } from '@/audio';
import type { ActorState, Element, EnemyAttack, EnemyState, School, SimEvent, World } from '@/core/contracts';
import { clamp } from '@/core/util';
import { ACTIONS, DB, getArena, getBoss } from '@/data';

/** 소리를 재는 화면의 절반 크기(스터드). 이보다 멀면 작아지다 들리지 않는다 */
const EAR = { x: 30, y: 17, far: 46 };
/** 한 프레임에 내는 소리의 상한과 같은 소리의 상한 */
const PER_FRAME = 9;
const PER_ID = 2;
const SCHOOL_OF: Record<Element, School> = { physical: 'splat', fire: 'fire', cold: 'frost', lightning: 'storm', poison: 'vine' };
const STEP_OF: Record<string, string> = {
  forge: 'metal', ice: 'ice', desert: 'sand', crystal: 'stone', forest: 'grass', brass: 'metal', gothic: 'stone', sky: 'stone', coral: 'water', storm: 'stone', crypt: 'stone', rift: 'stone', library: 'wood', astral: 'stone', alchemy: 'wood',
};
/** 적 공격이 실제로 나가는 순간의 소리 */
const ATTACK_SOUND: Record<EnemyAttack['k'], string> = {
  bite: 'enemy.bite', shot: 'enemy.shot', spiral: 'enemy.shot', lob: 'enemy.lob', charge: 'enemy.charge', nova: 'enemy.nova', leap: 'enemy.leap', beam: 'enemy.beam', cone: 'enemy.beam', hazard: 'enemy.lob', summon: 'enemy.summon', buff: 'enemy.buff', wall: 'enemy.nova', blink: 'enemy.blink',
};
/** 겹칠 때 먼저 내는 순서. 없으면 1 */
function priority(id: string): number {
  if (id.startsWith('hero.') || id.startsWith('boss.') || id.startsWith('ult.')) return 5;
  if (id.startsWith('drop.') || id.startsWith('wave.') || id.startsWith('card.') || id.startsWith('dodge.') || id.startsWith('level.')) return 4;
  if (id.startsWith('hit.crit') || id.startsWith('pop.') || id.startsWith('heavy.')) return 3;
  if (id.startsWith('hit.') || id.startsWith('swing.') || id.startsWith('arena.')) return 2;
  if (id.startsWith('status.') || id.startsWith('seed.') || id.startsWith('juice.') || id.startsWith('enemy.spawn')) return 0;
  return 1;
}

interface Cue extends SoundCue { pri: number; seq: number }

export class RunSounds {
  private readonly cues: Cue[] = [];
  private readonly perId = new Map<string, number>();
  private readonly enemyState = new Map<number, EnemyState['state']>();
  private whirling = false;
  private whirlLoop = 0;
  private beamLoop = 0;
  private heart = 0;
  private stepLeft = 3;
  private lastX = 0;
  private lastY = 0;
  private ultReady = true;
  private skillReady = true;
  private swapSet: 0 | 1 = 0;
  private cardFull = false;
  private harvestFull = false;
  private telegraphs = 0;
  private world: World | null = null;
  private musicId: string | null = null;
  private tense = 0;
  private prune = 0;
  private readonly ctx: SoundContext;

  constructor(private readonly audio: GameAudio) {
    this.ctx = {
      weaponOf: (id) => this.actor(id)?.build.weapon.weaponClass,
      hero: 0,
      maxLife: 1,
      cardOf: (id) => DB.cards.get(id),
      ultimateElement: (id) => DB.ultimates.get(id)?.element,
      isBoss: (id) => this.world?.bossId === id,
    };
  }

  private actor(id: number): ActorState | undefined {
    const w = this.world;
    if (!w) return undefined;
    if (w.hero.id === id) return w.hero;
    for (const a of w.actors) if (a.id === id) return a;
    return undefined;
  }

  start(world: World): void {
    this.world = world;
    this.enemyState.clear();
    this.whirling = false;
    this.ultReady = true;
    this.skillReady = true;
    this.swapSet = world.hero.activeSet;
    this.cardFull = false;
    this.harvestFull = false;
    this.telegraphs = 0;
    this.lastX = world.hero.x;
    this.lastY = world.hero.y;
    this.musicId = getArena(world.cfg.arena).music;
    this.audio.music(this.musicId);
    this.audio.setIntensity(0.2, 0.5);
  }
  stop(): void {
    this.world = null;
    this.enemyState.clear();
  }

  private push(cue: SoundCue): void {
    this.cues.push({ ...cue, pri: priority(cue.id), seq: this.cues.length });
  }
  private at(id: string, x: number, y: number, volume = 1, rate?: number): void {
    this.push({ id: id as SoundCue['id'], x, y, volume, rate });
  }
  private ui(id: string, volume = 1): void {
    this.push({ id: id as SoundCue['id'], volume });
  }

  /** 계약의 사건 변환에 없는 것을 채운다 */
  private extra(ev: SimEvent, w: World): void {
    switch (ev.e) {
      case 'vfx':
        // 크기가 있는 폭발·장판은 원소의 타격음, 작은 장식은 소리가 없다.
        if ((ev.radius ?? 0) >= 1.8) this.at(`impact.${SCHOOL_OF[ev.element]}`, ev.x, ev.y, clamp(0.3 + (ev.radius ?? 0) * 0.06, 0.3, 0.8));
        else if (ev.x2 !== undefined && ev.y2 !== undefined && ev.element === 'lightning') this.at('status.shock', ev.x, ev.y, 0.5);
        break;
      case 'drop': {
        if (ev.quality) break;
        const d = w.drops.find((x) => x.id === ev.drop);
        if (!d) break;
        if (d.kind === 'chest') this.at('chest.land', ev.x, ev.y);
        else if (d.kind === 'rune' || d.kind === 'gem' || d.kind === 'potion' || d.kind === 'gold') this.at(`drop.${d.kind}`, ev.x, ev.y, d.kind === 'gold' ? 0.5 : 0.9);
        break;
      }
      case 'xp':
        if (ev.amount > 0) this.ui('pick.xp', 0.28);
        break;
      case 'potion':
        this.at('hero.potion', w.hero.x, w.hero.y, ev.actor === w.hero.id ? 1 : 0.4);
        break;
      case 'summon':
        this.at('summon.spawn', ev.x, ev.y, 0.8);
        break;
      case 'shieldBreak':
        this.at('hero.shieldBreak', ev.x, ev.y, ev.actor === w.hero.id ? 1 : 0.5);
        break;
      case 'stagger':
        this.at('status.stun', ev.x, ev.y, 0.9);
        break;
      case 'checkpoint':
        this.ui('chest.open');
        break;
      case 'cardTaken':
        if (w.tally.cardsTaken.length <= 1) this.ui('card.school');
        break;
      case 'shake':
        if (ev.amount >= 0.8) this.ui('boss.slam', clamp(ev.amount * 0.4, 0.2, 0.7));
        break;
      case 'toast':
        this.ui('ui.toast', 0.6);
        break;
      default:
        break;
    }
  }

  events(list: readonly SimEvent[], w: World): void {
    this.ctx.hero = w.hero.id;
    this.ctx.maxLife = Math.max(1, w.hero.maxLife);
    for (const ev of list) {
      for (const cue of soundsFor(ev, this.ctx)) {
        // 휠윈드의 휘두름은 아래의 반복음이 대신한다.
        if (cue.id === 'whirl.loop') continue;
        this.push(cue);
      }
      this.extra(ev, w);
      if (ev.e === 'bossIntro') {
        this.musicId = getBoss(ev.boss).music ?? 'boss';
        this.audio.music(this.musicId);
        this.audio.duck(0.6, 1.2);
      } else if (ev.e === 'bossDown') {
        this.audio.duck(0.85, 1.6);
        this.musicId = getArena(w.cfg.arena).music;
        this.audio.music(this.musicId);
      } else if (ev.e === 'ultimate' && ev.actor === w.hero.id) this.audio.duck(0.5, 0.7);
    }
  }

  /** 사건이 없는 변화: 예고, 적의 공격, 반복음, 준비됨, 발소리 */
  frame(w: World, dt: number, live: boolean): void {
    const h = w.hero;
    if (live) {
      this.watchEnemies(w);
      this.watchHero(w, h, dt);
    } else this.whirling = false;
    this.tense -= dt;
    if (this.tense <= 0) {
      this.tense = 0.25;
      this.audio.setIntensity(runIntensity(w), 1.4);
    }
    this.prune -= dt;
    if (this.prune <= 0) {
      this.prune = 2;
      if (this.enemyState.size > w.enemies.length + 40) {
        const alive = new Set(w.enemies.map((e) => e.id));
        for (const id of this.enemyState.keys()) if (!alive.has(id)) this.enemyState.delete(id);
      }
    }
    this.flush(h);
  }

  private watchEnemies(w: World): void {
    for (const e of w.enemies) {
      const prev = this.enemyState.get(e.id);
      if (prev === e.state) continue;
      this.enemyState.set(e.id, e.state);
      const boss = e.boss;
      if (prev === undefined) {
        const def = DB.enemies.get(e.def);
        if (def?.role === 'prism') this.at('enemy.prism', e.x, e.y);
        else if (def?.role === 'special') this.at('enemy.laugh', e.x, e.y);
        else if (e.elite.length > 0 || def?.role === 'elite') this.at('enemy.elite', e.x, e.y);
        else if (!boss) this.at('enemy.spawn', e.x, e.y, 0.4);
        if (e.state !== 'windup') continue;
      }
      if (e.state === 'windup') this.at(boss ? 'boss.roar' : DB.enemies.get(e.def)?.ai === 'bomber' ? 'enemy.fuse' : 'enemy.windup', e.x, e.y, boss ? 0.55 : 0.6);
      else if (e.state === 'act') {
        const atk = DB.enemies.get(e.def)?.attacks[e.attack];
        if (!atk) continue;
        if (boss && (atk.k === 'leap' || atk.k === 'nova' || atk.k === 'wall')) this.at('boss.slam', e.x, e.y, 0.9);
        else this.at(ATTACK_SOUND[atk.k], e.x, e.y, boss ? 1 : 0.75);
      } else if (e.state === 'burrow') this.at('enemy.burrow', e.x, e.y, 0.7);
    }
    // 적의 지연 타격이 새로 예고되면 바닥을 보라는 소리를 한 번 낸다.
    let hostile = 0;
    for (const t of w.telegraphs) if (t.team === 'enemy') hostile++;
    if (hostile > this.telegraphs + 2) this.ui('enemy.windup', 0.45);
    this.telegraphs = hostile;
  }

  private watchHero(w: World, h: ActorState, dt: number): void {
    if (h.whirling !== this.whirling) {
      this.whirling = h.whirling;
      this.at(h.whirling ? 'whirl.start' : 'whirl.end', h.x, h.y);
      this.whirlLoop = 0.18;
    }
    if (h.whirling && (this.whirlLoop -= dt) <= 0) {
      this.whirlLoop = 0.22;
      this.at('whirl.loop', h.x, h.y, 0.9);
    }
    let beam = false;
    for (const t of w.telegraphs) if (t.team === 'hero' && t.shape === 'line' && t.dur > 0.6) beam = true;
    for (const e of w.enemies) if (e.state === 'act' && DB.enemies.get(e.def)?.attacks[e.attack]?.k === 'beam') beam = true;
    if (beam && (this.beamLoop -= dt) <= 0) {
      this.beamLoop = 0.25;
      this.ui('beam.loop', 0.6);
    }
    if (h.life > 0 && !h.dead && h.life < h.maxLife * 0.25) {
      this.heart -= dt;
      if (this.heart <= 0) {
        this.heart = 0.6 + 0.8 * (h.life / (h.maxLife * 0.25));
        this.ui('hero.lowLife', 0.8);
      }
    } else this.heart = 0;
    const moved = Math.hypot(h.x - this.lastX, h.y - this.lastY);
    this.lastX = h.x;
    this.lastY = h.y;
    if (h.anim === 'run' && moved < 2) {
      this.stepLeft -= moved;
      if (this.stepLeft <= 0) {
        this.stepLeft = 4.6;
        this.at(`step.${STEP_OF[getArena(w.cfg.arena).tileset] ?? 'stone'}`, h.x, h.y, 0.4);
      }
    }
    if (h.activeSet !== this.swapSet) {
      this.swapSet = h.activeSet;
      this.ui('hero.swap');
    }
    const ult = h.build.weapon.ultimateOpen && !!h.build.weapon.ultimate && h.cds.ultimate <= 0;
    if (ult && !this.ultReady && w.time > 1) this.ui('ult.ready');
    this.ultReady = ult || !h.build.weapon.ultimateOpen;
    const skill = h.cdMax.skill > 0 && (h.cds.skill <= 0 || h.skillCharges > 0);
    if (skill && !this.skillReady) this.ui('skill.ready', 0.7);
    this.skillReady = skill || h.cdMax.skill <= 0;
    const gauge = w.cardGauge >= 1;
    if (gauge && !this.cardFull) this.ui('wave.gauge');
    this.cardFull = gauge;
    const full = w.harvest >= 0.999;
    if (full && !this.harvestFull) this.ui('wave.harvest');
    this.harvestFull = full;
  }

  private flush(h: ActorState): void {
    if (this.cues.length === 0) return;
    this.cues.sort((a, b) => b.pri - a.pri || a.seq - b.seq);
    this.perId.clear();
    let played = 0;
    for (const c of this.cues) {
      const n = this.perId.get(c.id) ?? 0;
      if (n >= PER_ID) continue;
      this.perId.set(c.id, n + 1);
      if (c.x === undefined || c.y === undefined) this.audio.sfx(c.id, { volume: c.volume, rate: c.rate });
      else {
        const dx = c.x - h.x;
        const dy = c.y - h.y;
        const d = Math.hypot(dx / EAR.x, dy / EAR.y);
        if (Math.hypot(dx, dy) > EAR.far) continue;
        this.audio.sfxAt(c.id, clamp(dx / EAR.x, -1, 1) * 0.8, clamp(d * 0.75, 0, 1), { volume: c.volume, rate: c.rate });
      }
      if (++played >= PER_FRAME) break;
    }
    this.cues.length = 0;
  }
}

/** 로비의 소리. 주인공에서 잰 좌우와 거리 */
export function lobbySound(audio: GameAudio, hero: { x: number; y: number }, id: string, x?: number, y?: number, volume = 1): void {
  if (x === undefined || y === undefined) {
    audio.sfx(id, { volume });
    return;
  }
  const dx = x - hero.x;
  const dy = y - hero.y;
  if (Math.hypot(dx, dy) > EAR.far) return;
  audio.sfxAt(id, clamp(dx / EAR.x, -1, 1) * 0.8, clamp(Math.hypot(dx / EAR.x, dy / EAR.y) * 0.75, 0, 1), { volume });
}
/** 영웅이 맞은 정도에 따라 음악을 잠깐 낮춘다 */
export const hurtDuck = (audio: GameAudio, amount: number, maxLife: number): void => {
  if (amount > maxLife * 0.18) audio.duck(0.35, 0.35);
};
/** 완벽 구르기의 화면 느려짐 */
export const PERFECT_SLOW = ACTIONS.evade.perfect.slow;
