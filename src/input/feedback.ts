// 시뮬레이션 사건 → 진동 세기, 영웅 상태 → 터치 버튼 표시(DOM 없음).
import { clamp } from '@/core/util';
import type { ActorState, SimEvent } from '@/core/contracts';
import type { TouchState } from './touchLayout';

/** strong 저주파, weak 고주파. 0~1 */
export interface Rumble { strong: number; weak: number; seconds: number }

/** 영웅에게 일어난 일만 손에 전한다. 동료의 타격은 울리지 않는다. */
export function rumbleFor(ev: SimEvent, heroId: number): Rumble | null {
  switch (ev.e) {
    case 'hit':
      if (ev.by !== heroId) return null;
      if (ev.heavy) return { strong: 0.35, weak: 0.5, seconds: 0.09 };
      return ev.crit ? { strong: 0.12, weak: 0.4, seconds: 0.06 } : { strong: 0, weak: 0.18, seconds: 0.035 };
    case 'kill':
      if (ev.boss) return { strong: 1, weak: 1, seconds: 0.5 };
      return ev.elite ? { strong: 0.5, weak: 0.4, seconds: 0.15 } : null;
    case 'heroHit':
      if (ev.actor !== heroId) return null;
      return ev.blocked ? { strong: 0.2, weak: 0.25, seconds: 0.08 } : { strong: 0.6, weak: 0.3, seconds: 0.16 };
    case 'evade':
      return ev.actor === heroId && ev.perfect ? { strong: 0, weak: 0.45, seconds: 0.08 } : null;
    case 'ultimate':
      return ev.actor === heroId ? { strong: 0.8, weak: 0.7, seconds: 0.3 } : null;
    case 'down':
      return ev.actor === heroId ? { strong: 0.9, weak: 0.2, seconds: 0.4 } : null;
    case 'bossIntro':
    case 'bossPhase':
      return { strong: 0.5, weak: 0.2, seconds: 0.3 };
    default:
      return null;
  }
}

/** 한 프레임의 사건을 하나로 합친다. */
export function mergeRumble(events: readonly SimEvent[], heroId: number): Rumble | null {
  let out: Rumble | null = null;
  for (const ev of events) {
    const r = rumbleFor(ev, heroId);
    if (!r) continue;
    out = out ? { strong: Math.max(out.strong, r.strong), weak: Math.max(out.weak, r.weak), seconds: Math.max(out.seconds, r.seconds) } : r;
  }
  return out;
}

const ratio = (left: number, max: number): number => (max > 0 ? clamp(left / max, 0, 1) : left > 0 ? 1 : 0);

/** 전투 버튼의 재사용 대기·활성 표시. 물약 그림과 수는 app이 potions로 더한다. */
export function heroTouchState(hero: ActorState, opts: { hasSkill?: boolean; interact?: string | null } = {}): TouchState {
  const { cds, cdMax } = hero;
  const ultimate = hero.build.weapon.ultimateOpen && !!hero.build.weapon.ultimate;
  return {
    heavy: { cooldown: ratio(cds.heavy, cdMax.heavy), seconds: cds.heavy, active: hero.anim === 'heavy' },
    whirl: { active: hero.whirling, enabled: hero.whirling || hero.mana > 1 },
    evade: { cooldown: hero.evadeCharges > 0 ? 0 : ratio(cds.evade, cdMax.evade), seconds: cds.evade, charges: hero.evadeCharges > 1 ? hero.evadeCharges : undefined },
    skill: {
      enabled: opts.hasSkill ?? cdMax.skill > 0,
      cooldown: hero.skillCharges > 0 ? 0 : ratio(cds.skill, cdMax.skill),
      seconds: cds.skill,
      charges: hero.skillCharges > 1 ? hero.skillCharges : undefined,
    },
    ultimate: { enabled: ultimate, ready: ultimate && cds.ultimate <= 0, cooldown: ultimate ? ratio(cds.ultimate, cdMax.ultimate) : 0, seconds: cds.ultimate },
    swap: { active: hero.activeSet === 1, cooldown: cds.swap > 0 ? clamp(cds.swap, 0, 1) : 0 },
    potion: { cooldown: cds.potion > 0 ? clamp(cds.potion, 0, 1) : 0, seconds: cds.potion },
    interact: { visible: !!opts.interact, label: opts.interact ?? undefined },
  };
}
