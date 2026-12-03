// 시뮬레이션 사건 → 화면 연출. SimEvent의 모든 종류를 여기서 받는다(빠지면 컴파일이 막힌다).
import type { ActorState, Element, EnemyState, School, SimEvent, StatusId, World } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { DB, QUALITY_COLOR, SCHOOL_DEFS, WEAPON_CLASS_DEFS } from '@/data';
import { dirOf, hitVfx, palFromColor, resolveVfx, swingVfx, type VfxKind } from '@/art';
import { Layer } from './fx';
import type { RunScene } from './scene';

/** 계열 → 효과 팔레트 */
export const SCHOOL_PAL: Readonly<Record<School, string>> = { blade: 'physical', splat: 'splat', fire: 'fire', frost: 'cold', storm: 'lightning', vine: 'vine' };
const ELEMENT_SCHOOL: Readonly<Record<Element, School>> = { physical: 'blade', fire: 'fire', cold: 'frost', lightning: 'storm', poison: 'vine' };
/** 궁극을 쓸 때 터지는 그림(한 장 0.2초 넘게 걸려 판 중 처음 쓰면 크게 멈춘다). 무기에 궁극이 있으면 불러오기에서 만든다 */
export const ultimateBurstId = (ultimate: string): string => `vfx/ult/${ELEMENT_SCHOOL[DB.ultimates.get(ultimate)?.element ?? 'physical']}/-/r72`;
/** 상태 → 걸릴 때 튀는 그림 */
const STATUS_POP: Readonly<Record<StatusId, { id: string; bits?: string }>> = {
  bleed: { id: 'vfx/ehit/physical/splat', bits: 'vfx/bit/drop/splat' },
  burn: { id: 'vfx/ehit/fire', bits: 'vfx/bit/ember/-' },
  chill: { id: 'vfx/ehit/cold', bits: 'vfx/bit/snow/-' },
  freeze: { id: 'vfx/ehit/cold', bits: 'vfx/bit/iceBit/cold' },
  shock: { id: 'vfx/ehit/lightning', bits: 'vfx/bit/arc/lightning' },
  poison: { id: 'vfx/ehit/poison', bits: 'vfx/bit/bubble/poison' },
  stun: { id: 'vfx/status/stun' },
  weak: { id: 'vfx/status/weak' },
  mark: { id: 'vfx/status/mark' },
  root: { id: 'vfx/status/root' },
  fear: { id: 'vfx/status/fear' },
};
const KINDS: ReadonlySet<string> = new Set(['arc', 'circle', 'line', 'wave', 'shot', 'orbit', 'zone', 'chain', 'strike', 'pull', 'push', 'dash', 'leap', 'spin', 'beam', 'trap', 'summon', 'explode', 'execute', 'status', 'buff', 'shield', 'heal', 'mana', 'cooldown', 'bite', 'spiral', 'lob', 'charge', 'nova', 'cone', 'hazard', 'wall', 'blink']);

const actorOf = (w: World, id: number): ActorState | undefined => (w.hero.id === id ? w.hero : w.actors.find((a) => a.id === id));
const enemyOf = (w: World, id: number): EnemyState | undefined => w.enemies.find((e) => e.id === id);

/** vfx 사건의 이름에서 효과 종류와 힌트를 읽는다. 'kind:hint', 종류 이름, 힌트 이름을 모두 받는다 */
export function readVfxName(name: string, hasEnd: boolean, hasAngle: boolean, hasRadius: boolean, element: Element): { kind: VfxKind; hint: string | undefined } {
  const colon = name.indexOf(':');
  if (colon > 0) {
    const k = name.slice(0, colon);
    if (KINDS.has(k)) return { kind: k as VfxKind, hint: name.slice(colon + 1) || undefined };
  }
  if (KINDS.has(name)) return { kind: name as VfxKind, hint: undefined };
  const hint = name || undefined;
  if (hasEnd) return { kind: /beam|ray|breath|sunbeam/i.test(name) ? 'beam' : /chain|link|bolt|spark|static|storm|vine|root/i.test(name) || element === 'lightning' ? 'chain' : 'line', hint };
  if (hasAngle && hasRadius) return { kind: 'arc', hint };
  if (hasRadius) return { kind: 'circle', hint };
  return { kind: 'status', hint };
}

export function consume(s: RunScene, ev: SimEvent): void {
  const w = s.world;
  if (!w) return;
  const juice = w.cfg.lab.juice;
  switch (ev.e) {
    case 'swing': {
      s.actors.noteSwing(ev.actor, ev.element);
      if (ev.move === 'whirl') break;
      const id = swingVfx(ev);
      s.fx.sprite(id, ev.x, ev.y, { layer: Layer.Over, follow: ev.actor });
      if (ev.finisher || ev.move === 'heavy') {
        s.fx.sprite(`vfx/dust/step/dust/d${dirOf(ev.angle)}`, ev.x, ev.y, { layer: Layer.Floor });
        if (juice) s.trauma(ev.move === 'heavy' ? 0.12 : 0.06);
      }
      break;
    }
    case 'hit': {
      const by = actorOf(w, ev.by);
      const impact = by ? WEAPON_CLASS_DEFS[by.build.weapon.weaponClass].impact : 'slash';
      for (const id of hitVfx({ impact, element: ev.element, crit: ev.crit, angle: ev.angle, tag: ev.tag })) s.fx.sprite(id, ev.x, ev.y - 0.7, { layer: Layer.Over, add: id.includes('/crit/') });
      s.enemies.hit(ev.target, ev.angle, ev.heavy);
      if (s.settings.damageNumbers) s.numbers.add(ev.crit ? 'crit' : 'hit', ev.amount, ev.x, ev.y, ev.element, ev.target);
      const def = DB.enemies.get(ev.enemy);
      const hex = def?.juice ?? '#d7262e';
      const n = Math.round((ev.heavy ? 5 : ev.crit ? 4 : 2) * s.amount);
      s.fx.spray(`vfx/bit/drop/${palFromColor(hex)}`, n, ev.x, ev.y, ev.heavy ? 1.1 : 0.7, { angle: ev.angle, spread: 1.4, stain: hex });
      s.flashLight(ev.x, ev.y, ev.crit ? 40 : 24, ev.element === 'physical' ? '#ffe2c8' : s.elementLight(ev.element), ev.crit ? 0.5 : 0.3);
      if (juice && (ev.heavy || ev.crit)) s.cam.kick(ev.angle, ev.heavy ? 2.5 : 1.2);
      break;
    }
    case 'heroHit': {
      const mine = ev.actor === w.hero.id;
      if (ev.blocked) {
        s.fx.sprite(`vfx/hit/blunt/light/d${dirOf(ev.angle + Math.PI)}`, ev.x, ev.y - 1, { layer: Layer.Over, add: true });
        if (s.settings.damageNumbers) s.numbers.add('block', 0, ev.x, ev.y, ev.element, ev.actor);
      } else {
        s.fx.sprite(`vfx/ehit/${ev.element}`, ev.x, ev.y - 1, { layer: Layer.Over });
        s.fx.spray('vfx/bit/spark/-', Math.round(4 * s.amount), ev.x, ev.y - 0.6, 0.8, { angle: ev.angle, spread: 1.2 });
      }
      if (s.settings.damageNumbers && ev.amount > 0) s.numbers.add('hurt', ev.amount, ev.x, ev.y, ev.element, ev.actor);
      if (mine) {
        if (!ev.blocked) s.overlay.addFlash('#ff2a20', 0.22);
        if (juice) {
          s.trauma(ev.blocked ? 0.12 : 0.28);
          s.cam.kick(ev.angle, 2);
        }
      }
      break;
    }
    case 'kill': {
      const shake = s.kills.kill(ev, s.amountRaw);
      if (juice) s.trauma(shake);
      s.flashLight(ev.x, ev.y, 30 + ev.radius * 12, '#ff6a4a', 0.45);
      if (ev.elite && juice) s.overlay.addFlash('#ffffff', 0.12);
      break;
    }
    case 'vfx': {
      const end = ev.x2 !== undefined && ev.y2 !== undefined;
      const { kind, hint } = readVfxName(ev.name, end, ev.angle !== undefined, ev.radius !== undefined, ev.element);
      const pick = resolveVfx(hint, ev.element, kind);
      const r = (ev.radius ?? 2) * PX_PER_STUD;
      const len = end ? Math.hypot((ev.x2 as number) - ev.x, (ev.y2 as number) - ev.y) * PX_PER_STUD : r;
      const angle = ev.angle ?? (end ? Math.atan2((ev.y2 as number) - ev.y, (ev.x2 as number) - ev.x) : 0);
      s.fx.pick(pick, { radius: r, range: r, arcDeg: 120, angle, width: Math.max(8, (ev.radius ?? 1.2) * PX_PER_STUD * 2), length: len }, ev.x, ev.y, ev.element, { x2: ev.x2, y2: ev.y2, dur: ev.dur });
      if (r > 14 || end) s.flashLight(ev.x, ev.y, Math.max(24, r * 1.4), s.elementLight(ev.element), 0.35);
      break;
    }
    case 'status': {
      const pop = STATUS_POP[ev.id];
      s.fx.sprite(pop.id, ev.x, ev.y - 1, { layer: Layer.Over, dur: pop.id.startsWith('vfx/status/') ? 0.7 : undefined, fade: true });
      if (pop.bits) s.fx.spray(pop.bits, Math.round(4 * s.amount), ev.x, ev.y - 0.5, 0.7);
      if (ev.id === 'freeze' && juice) s.trauma(0.06);
      break;
    }
    case 'heal': {
      s.fx.sprite('vfx/heal/heal', ev.x, ev.y, { layer: Layer.Over, follow: ev.actor });
      if (s.settings.damageNumbers && ev.amount >= 1) s.numbers.add('heal', ev.amount, ev.x, ev.y, 'poison', ev.actor);
      break;
    }
    case 'evade': {
      const a = actorOf(w, ev.actor);
      s.fx.sprite(`vfx/dust/roll/dust/d${dirOf(a ? a.face : 0)}`, ev.x, ev.y, { layer: Layer.Floor });
      if (ev.perfect) {
        s.fx.sprite('vfx/perfect/light', ev.x, ev.y - 1, { layer: Layer.Air, add: true, follow: ev.actor });
        if (ev.actor === w.hero.id) s.overlay.addFlash('#d8f4ff', 0.25);
        if (juice) s.trauma(0.1);
      }
      break;
    }
    case 'ultimate': {
      const def = DB.ultimates.get(ev.id);
      const school = ELEMENT_SCHOOL[def?.element ?? 'physical'];
      s.fx.sprite(ultimateBurstId(ev.id), ev.x, ev.y, { layer: Layer.Over, add: true });
      s.overlay.addFlash(SCHOOL_DEFS[school].color, 0.4);
      s.flashLight(ev.x, ev.y, 110, SCHOOL_DEFS[school].color, 0.8);
      if (juice) s.trauma(0.4);
      break;
    }
    case 'skill': {
      const card = DB.cards.get(ev.id);
      const pal = SCHOOL_PAL[card?.school ?? 'blade'];
      s.fx.sprite(`vfx/buff/rune/${pal}`, ev.x, ev.y, { layer: Layer.Floor, add: true, follow: ev.actor, dur: 0.6 });
      s.fx.sprite(`vfx/card/${pal}`, ev.x, ev.y - 1.5, { layer: Layer.Air, add: true });
      break;
    }
    case 'cardOffer':
      s.fx.sprite('vfx/card/light', w.hero.x, w.hero.y - 2, { layer: Layer.Air, add: true, follow: w.hero.id });
      s.overlay.addFlash('#fff0c0', 0.15);
      break;
    case 'cardTaken': {
      const card = DB.cards.get(ev.id);
      const pal = SCHOOL_PAL[card?.school ?? 'blade'];
      s.fx.sprite(`vfx/card/${pal}`, w.hero.x, w.hero.y - 2, { layer: Layer.Air, add: true, follow: w.hero.id });
      s.fx.sprite(`vfx/nova/rune/${pal}/r48`, w.hero.x, w.hero.y, { layer: Layer.Floor, add: true });
      break;
    }
    case 'resonance': {
      const pal = SCHOOL_PAL[ev.school];
      s.fx.sprite(`vfx/nova/rune/${pal}/r${Math.min(120, 48 + ev.count * 12)}`, w.hero.x, w.hero.y, { layer: Layer.Floor, add: true });
      s.fx.sprite(`vfx/levelup/${pal}`, w.hero.x, w.hero.y, { layer: Layer.Over, add: true, follow: w.hero.id });
      s.overlay.addFlash(SCHOOL_DEFS[ev.school].color, 0.3);
      break;
    }
    case 'wave':
      s.torchFlare = 1;
      if (juice) s.trauma(0.05);
      break;
    case 'waveClear':
      s.fx.sprite('vfx/levelup/light', w.hero.x, w.hero.y, { layer: Layer.Over, add: true, follow: w.hero.id });
      s.fx.spray('vfx/bit/mote/-', Math.round(10 * s.amount), w.hero.x, w.hero.y - 1, 0.6);
      break;
    case 'bossIntro': {
      const boss = w.enemies.find((e) => e.def === ev.boss && e.boss);
      const at = boss ?? { x: 0, y: -w.halfSize * 0.3 };
      s.cam.hold({ x: at.x, y: at.y, weight: 0.85 }, 2.4);
      // 이름과 칭호는 UI 배너가 보인다(캔버스에 또 쓰지 않는다)
      s.overlay.intro(2.6);
      s.fx.sprite('vfx/dust/land/dust', at.x, at.y, { layer: Layer.Floor });
      if (juice) s.trauma(0.3);
      break;
    }
    case 'bossPhase': {
      const boss = w.bossId !== null ? enemyOf(w, w.bossId) : w.enemies.find((e) => e.def === ev.boss);
      if (boss) {
        s.enemies.enrage(boss.id);
        s.fx.sprite('vfx/nova/rune/dark/r96', boss.x, boss.y, { layer: Layer.Floor, add: true });
        // 국면의 말은 UI 배너와 보스 막대 아래 줄이 보인다
      }
      s.overlay.addFlash('#ff3040', 0.25);
      if (juice) s.trauma(0.45);
      break;
    }
    case 'bossDown': {
      const def = DB.enemies.get(ev.boss);
      s.kills.bossDown(ev.boss, ev.x, ev.y, def?.radius ?? 3);
      s.cam.hold({ x: ev.x, y: ev.y, weight: 0.8 }, 2.2);
      s.overlay.addFlash('#ffffff', 0.45);
      break;
    }
    case 'checkpoint': {
      const chest = w.drops.find((d) => d.kind === 'chest');
      if (chest) {
        s.loot.openChest(chest.id, s.t);
        s.fx.sprite('vfx/loot/unique', chest.x, chest.y, { layer: Layer.Body, add: true, dur: 1.6, fade: true });
        s.fx.spray('vfx/bit/coinBit/-', Math.round(12 * s.amount), chest.x, chest.y - 1, 1);
      }
      s.overlay.addFlash('#ffe08a', 0.2);
      break;
    }
    case 'drop': {
      if (ev.quality && ev.quality !== 'normal') {
        const pal = ev.quality;
        s.fx.sprite(`vfx/hit/crit/${pal === 'magic' ? 'physical' : pal === 'rare' ? 'light' : 'splat'}`, ev.x, ev.y - 0.5, { layer: Layer.Air, add: true });
        s.fx.spray('vfx/bit/star/-', Math.round((pal === 'magic' ? 2 : 6) * s.amount), ev.x, ev.y - 0.5, 0.6);
        s.flashLight(ev.x, ev.y, 50, QUALITY_COLOR[ev.quality], 0.6);
        if (juice && (pal === 'unique' || pal === 'set' || pal === 'runeword')) s.trauma(0.15);
      } else s.fx.sprite('vfx/dust/land/dust', ev.x, ev.y, { layer: Layer.Floor, alpha: 0.6 });
      break;
    }
    case 'pickup': {
      const spec = ev.spec;
      if (spec.kind === 'gold') {
        if (s.settings.damageNumbers) s.numbers.add('gold', spec.amount, w.hero.x, w.hero.y - 0.5, 'physical', -1);
        s.fx.spray('vfx/bit/coinBit/-', Math.round(3 * s.amount), ev.x, ev.y, 0.4);
      } else s.fx.sprite(`vfx/hit/crit/${spec.kind === 'item' ? 'light' : 'physical'}`, ev.x, ev.y - 0.5, { layer: Layer.Air, add: true });
      break;
    }
    case 'xp':
      if (ev.amount > 0 && s.xpSpark <= 0) {
        s.xpSpark = 0.25;
        s.fx.spray('vfx/bit/mote/-', 2, w.hero.x, w.hero.y - 1.5, 0.3);
      }
      break;
    case 'down':
      s.fx.sprite('vfx/dust/land/dust', ev.x, ev.y, { layer: Layer.Floor });
      if (ev.actor === w.hero.id) s.overlay.addFlash('#ff2a20', 0.35);
      if (juice) s.trauma(0.4);
      break;
    case 'revive':
      s.fx.sprite('vfx/levelup/light', ev.x, ev.y, { layer: Layer.Over, add: true, follow: ev.actor });
      s.fx.sprite('vfx/heal/heal', ev.x, ev.y, { layer: Layer.Over, follow: ev.actor });
      s.overlay.addFlash('#ffffff', 0.3);
      // 씨앗으로 일어나면 쓰러짐의 잿빛 덮개를 걷는다.
      if (ev.actor === w.hero.id) s.deadAt = -1;
      break;
    case 'dead':
      s.deadAt = s.t;
      if (juice) s.trauma(0.5);
      break;
    case 'ended':
      s.ended = ev.reason;
      s.endedAt = s.t;
      if (ev.reason === 'withdraw') {
        s.fx.sprite('vfx/levelup/light', w.hero.x, w.hero.y, { layer: Layer.Over, add: true, follow: w.hero.id });
        s.overlay.addFlash('#fff6e0', 0.5);
      }
      break;
    case 'potion': {
      const kind = DB.potions.get(ev.id)?.kind ?? 'life';
      const a = actorOf(w, ev.actor);
      const at = a ?? w.hero;
      s.fx.sprite('vfx/heal/heal', at.x, at.y, { layer: Layer.Over, follow: ev.actor });
      s.fx.spray(`vfx/bit/bubble/${kind === 'life' ? 'splat' : kind === 'mana' ? 'physical' : 'lightning'}`, Math.round(5 * s.amount), at.x, at.y - 1, 0.5);
      break;
    }
    case 'summon':
      s.fx.sprite('vfx/dust/land/dust', ev.x, ev.y, { layer: Layer.Floor });
      s.fx.spray('vfx/bit/mote/-', Math.round(5 * s.amount), ev.x, ev.y - 0.5, 0.6);
      break;
    case 'shieldBreak':
      s.fx.sprite('vfx/shieldBreak/physical', ev.x, ev.y - 1.2, { layer: Layer.Over, add: true });
      if (ev.actor === w.hero.id && juice) s.trauma(0.15);
      break;
    case 'stagger':
      s.fx.sprite('vfx/hit/crit/light', ev.x, ev.y - 1, { layer: Layer.Air, add: true });
      s.fx.sprite('vfx/status/stun', ev.x, ev.y - 2, { layer: Layer.Air, dur: 0.6, fade: true });
      if (juice) s.trauma(0.12);
      break;
    case 'arena':
      s.arenaEvent(ev.what, ev.x, ev.y, ev.radius);
      break;
    case 'shake':
      if (juice) s.trauma(ev.amount);
      break;
    case 'sound':
      // 소리는 오디오 담당이 같은 사건을 받는다. 화면은 할 일이 없다.
      break;
    case 'toast':
      // 알림 글은 화면(UI) 담당이 띄운다.
      break;
    default: {
      const never: never = ev;
      void never;
    }
  }
}
