// 시뮬레이션 사건을 소리로 옮기는 순수 함수. 화면 위치·소리 크기는 부르는 쪽이 정한다.
import type { Element, Quality, School, SimEvent, WeaponClass, World } from '@/core/contracts';
import { clamp } from '@/core/util';
import { resolveSfx, type SfxId } from './ids';

export interface SoundCue { id: SfxId; x?: number; y?: number; volume?: number; rate?: number }
export interface SoundContext {
  /** 그 행위자가 든 무기 */
  weaponOf(actor: number): WeaponClass | undefined;
  /** 주인공 id. 남의 휘두르기·타격은 작게 낸다 */
  hero: number;
  /** 주인공 최대 생명력(맞은 크기 판단) */
  maxLife: number;
  /** 카드의 계열과 종류(있으면 시전 소리를 고른다) */
  cardOf?(id: string): { school: School; kind: string } | undefined;
  /** 궁극의 원소 */
  ultimateElement?(id: string): Element | undefined;
  isBoss?(target: number): boolean;
}

export const impactOf = (cls: WeaponClass | undefined): 'slash' | 'chop' | 'smash' => (cls === 'axe1h' || cls === 'axe2h' ? 'chop' : cls === 'mace1h' || cls === 'mace2h' ? 'smash' : 'slash');
const SCHOOL_OF: Record<Element, School> = { physical: 'blade', fire: 'fire', cold: 'frost', lightning: 'storm', poison: 'vine' };
const DROP: Record<Quality, SfxId> = { normal: 'drop.normal', magic: 'drop.magic', rare: 'drop.rare', unique: 'drop.unique', set: 'drop.set', runeword: 'drop.runeword' };

export function soundsFor(ev: SimEvent, ctx: SoundContext): SoundCue[] {
  switch (ev.e) {
    case 'swing': {
      const at = { x: ev.x, y: ev.y, volume: ev.actor === ctx.hero ? 1 : 0.45 };
      if (ev.move === 'whirl') return [{ id: 'whirl.loop', ...at }];
      if (ev.move === 'heavy') return [{ id: `heavy.${ev.cls}`, ...at }];
      if (ev.move === 'evade' || ev.move === 'ultimate') return [];
      if (ev.finisher) return [{ id: ev.cls.endsWith('2h') ? 'swing.finish.heavy' : 'swing.finish.light', ...at }];
      return [{ id: ev.pose === 'thrust' ? 'swing.thrust' : `swing.${ev.cls}`, ...at }];
    }
    case 'hit': {
      const at = { x: ev.x, y: ev.y, volume: ev.by === ctx.hero ? 1 : 0.5 };
      const kind = impactOf(ctx.weaponOf(ev.by));
      const melee = ev.tag === 'basic' || ev.tag === 'heavy' || ev.tag === 'whirl';
      const out: SoundCue[] = [];
      if (!melee) out.push({ id: `impact.${SCHOOL_OF[ev.element]}`, ...at });
      else if (ev.tag === 'whirl') out.push({ id: 'whirl.hit', ...at });
      else if (ev.crit) out.push({ id: `hit.crit.${kind}`, ...at });
      else if (ev.heavy || ev.tag === 'heavy') out.push({ id: `hit.${kind}.heavy`, ...at });
      else out.push({ id: `hit.${kind}`, ...at });
      if (melee && ev.element !== 'physical') out.push({ id: `impact.${SCHOOL_OF[ev.element]}`, ...at, volume: at.volume * 0.5 });
      if (melee && ctx.isBoss?.(ev.target)) out.push({ id: 'hit.boss', ...at });
      return out;
    }
    case 'heroHit': {
      const volume = ev.actor === ctx.hero ? 1 : 0.35;
      if (ev.blocked) return [{ id: 'hero.block', x: ev.x, y: ev.y, volume }];
      return [{ id: ev.amount > ctx.maxLife * 0.18 ? 'hero.hurtHeavy' : 'hero.hurt', x: ev.x, y: ev.y, volume }];
    }
    case 'kill': {
      const at = { x: ev.x, y: ev.y };
      if (ev.boss) return [{ id: 'pop.boss', ...at }];
      const rate = clamp(1.45 / Math.max(0.6, ev.radius), 0.78, 1.3);
      const out: SoundCue[] = [];
      if (ev.elite) out.push({ id: 'pop.elite', ...at });
      else if (ev.element !== 'physical') out.push({ id: `pop.${ev.element}`, ...at, rate });
      else out.push({ id: ev.radius >= 1.8 ? 'pop.big' : 'pop.small', ...at, rate });
      out.push({ id: ev.crit || ev.overkill > 0.5 ? 'seed.scatter' : 'juice.splash', ...at, volume: 0.75 });
      return out;
    }
    case 'status':
      return [{ id: `status.${ev.id}`, x: ev.x, y: ev.y }];
    case 'heal':
      return ev.actor === ctx.hero && ev.amount >= ctx.maxLife * 0.04 ? [{ id: 'hero.heal', x: ev.x, y: ev.y }] : [];
    case 'evade':
      return [{ id: ev.perfect ? 'dodge.perfect' : 'dodge.roll', x: ev.x, y: ev.y, volume: ev.actor === ctx.hero ? 1 : 0.4 }];
    case 'ultimate': {
      const el = ctx.ultimateElement?.(ev.id) ?? 'physical';
      return [{ id: el === 'physical' ? 'ult.cast' : `ult.cast.${el}`, x: ev.x, y: ev.y, volume: ev.actor === ctx.hero ? 1 : 0.6 }];
    }
    case 'skill':
      return [{ id: `cast.${ctx.cardOf?.(ev.id)?.school ?? 'blade'}`, x: ev.x, y: ev.y, volume: ev.actor === ctx.hero ? 1 : 0.5 }];
    case 'cardOffer':
      return [{ id: 'card.offer' }];
    case 'cardTaken':
      return [{ id: ctx.cardOf?.(ev.id)?.kind === 'fusion' ? 'card.fusion' : ev.rank > 1 ? 'card.rankUp' : 'card.pick' }];
    case 'resonance':
      return [{ id: ev.count >= 6 ? 'card.resonance6' : ev.count >= 4 ? 'card.resonance4' : 'card.resonance2' }];
    case 'wave':
      return [{ id: 'wave.start' }];
    case 'waveClear':
      return [{ id: 'wave.clear' }];
    case 'bossIntro':
      return [{ id: 'boss.intro' }];
    case 'bossPhase':
      return [{ id: 'boss.phase' }, { id: 'boss.roar', volume: 0.8 }];
    case 'bossDown':
      return [{ id: 'boss.down', x: ev.x, y: ev.y }];
    case 'checkpoint':
      return [{ id: 'wave.checkpoint' }];
    case 'drop':
      return ev.quality ? [{ id: DROP[ev.quality], x: ev.x, y: ev.y }] : [];
    case 'pickup':
      return [{ id: `pick.${ev.spec.kind}`, x: ev.x, y: ev.y }];
    case 'down':
      return [{ id: 'hero.down', x: ev.x, y: ev.y, volume: ev.actor === ctx.hero ? 1 : 0.6 }];
    case 'revive':
      return [{ id: 'hero.revive', x: ev.x, y: ev.y, volume: ev.actor === ctx.hero ? 1 : 0.6 }];
    case 'dead':
      return [{ id: 'hero.dead' }];
    case 'ended':
      return [{ id: ev.reason === 'withdraw' ? 'run.win' : 'run.lose' }];
    case 'arena': {
      const id = resolveSfx(`arena.${ev.what}`) ?? resolveSfx(ev.what);
      return id ? [{ id, x: ev.x, y: ev.y }] : [];
    }
    case 'sound': {
      const id = resolveSfx(ev.id);
      return id ? [{ id, x: ev.x, y: ev.y }] : [];
    }
    default:
      return [];
  }
}

/** 전장의 긴장도 0~1. setIntensity에 그대로 넘긴다 */
export function runIntensity(world: Pick<World, 'phase' | 'wave' | 'enemies' | 'hero'>): number {
  switch (world.phase) {
    case 'boss':
    case 'bossIntro':
      return 1;
    case 'checkpoint':
    case 'intro':
      return 0.15;
    case 'dead':
    case 'ended':
      return 0;
    case 'downed':
      return 0.2;
    case 'clear':
      return 0.3;
    case 'wave': {
      const depth = clamp(((world.wave - 1) % 10) / 9, 0, 1) * 0.25 + clamp(world.wave / 40, 0, 1) * 0.15;
      const crowd = clamp(world.enemies.length / 18, 0, 1) * 0.3;
      const danger = world.hero.life < world.hero.maxLife * 0.3 ? 0.15 : 0;
      return clamp(0.35 + depth + crowd + danger, 0, 1);
    }
  }
}
