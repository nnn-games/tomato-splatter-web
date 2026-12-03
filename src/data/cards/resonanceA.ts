// 참격·파열·화염의 2·4·6장 공명. vals가 없으므로 설명의 숫자를 효과 값과 직접 맞춘다.
import type { Effect, ResonanceDef } from '@/core/contracts';

// 파열 6장: 처치와 강공격이 같은 폭발을 부른다. 보스만 남아도 강공격으로 돈다.
const BOUNTY: readonly Effect[] = [
  { k: 'pull', at: 'densest', radius: 9, strength: 5 },
  { k: 'circle', at: 'densest', radius: 7.5, delay: 0.6, hit: { mul: 3.2, tags: ['proc', 'area'] }, vfx: 'juice_burst' },
];

export const RESONANCE_A: ResonanceDef[] = [
  /* 참격: 치명이 구르기를 돌리고, 연속기 끝을 겹치고, 빨라진다 */
  {
    school: 'blade', count: 2, name: '첫 결',
    desc: '치명 확률이 8% 오릅니다. 치명타가 나면 구르기 재사용이 0.2초 줄어듭니다(0.25초마다 한 번).',
    mods: [{ stat: 'critChance', kind: 'flat', value: 0.08 }],
    triggers: [{ on: 'crit', cooldown: 0.25, do: [{ k: 'cooldown', which: 'evade', seconds: 0.2 }] }],
  },
  {
    school: 'blade', count: 4, name: '이어진 결',
    desc: '기본 연속기의 마지막 타를 휘두르면 앞쪽을 한 번 더 베어 무기 피해의 100%를 줍니다. 이 베기는 치명 확률이 15% 높습니다. 공격 속도가 10% 오릅니다.',
    mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.1 }],
    moves: [{ move: 'basic', onFinisher: [{ k: 'arc', range: 7, angleDeg: 160, max: 8, hit: { mul: 1, crit: 0.15, tags: ['proc', 'area'] }, vfx: 'slash' }] }],
  },
  {
    school: 'blade', count: 6, name: '끊기지 않는 결',
    desc: '치명타가 4번 날 때마다 둘레를 무기 피해의 140%로 베고 4초 동안 공격 속도가 6% 오릅니다. 공격 속도는 4번까지 겹칩니다(2초마다 한 번).',
    triggers: [{
      on: 'crit', nth: 4, cooldown: 2,
      do: [
        { k: 'circle', at: 'self', radius: 6.5, hit: { mul: 1.4, tags: ['proc', 'area'] }, vfx: 'slash_ring' },
        { k: 'buff', buff: { id: 'reso_blade6', name: '끊기지 않는 결', duration: 4, maxStacks: 4, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.06 }] } },
      ],
    }],
  },

  /* 파열: 흘리고, 표식이 번지고, 한꺼번에 터진다 */
  {
    school: 'splat', count: 2, name: '흘러넘침',
    desc: '적이 쓰러지거나 강공격에 맞으면 반경 3.5스터드에 무기 피해의 35%를 주고 과즙 흘림을 1중첩 겁니다(처치는 0.5초, 강공격은 1.5초마다 한 번).',
    triggers: [
      { on: 'kill', cooldown: 0.5, do: [{ k: 'explode', radius: 3.5, hit: { mul: 0.35, tags: ['proc', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }] }, vfx: 'juice_pop' }] },
      { on: 'heavyHit', cooldown: 1.5, do: [{ k: 'explode', radius: 3.5, hit: { mul: 0.35, tags: ['proc', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }] }, vfx: 'juice_pop' }] },
    ],
  },
  {
    school: 'splat', count: 4, name: '번지는 표식',
    desc: '적이 쓰러지면 반경 6스터드의 적 3명까지 4초 동안 표식이 옮겨 갑니다(0.5초마다 한 번). 표식이 있는 적이 쓰러지거나 강공격에 맞으면 크게 터져 무기 피해의 80%를 주고, 쓰러져 터진 것은 2번까지 이어집니다(처치는 0.8초, 강공격은 1.5초마다 한 번).',
    triggers: [
      { on: 'kill', cooldown: 0.5, do: [{ k: 'status', at: 'killSpot', radius: 6, max: 3, apply: [{ id: 'mark', chance: 1, duration: 4 }] }] },
      { on: 'kill', cooldown: 0.8, if: [{ c: 'targetHas', status: 'mark' }], do: [{ k: 'explode', radius: 5, chain: 2, hit: { mul: 0.8, tags: ['proc', 'area'] }, vfx: 'juice_burst' }] },
      { on: 'heavyHit', cooldown: 1.5, if: [{ c: 'targetHas', status: 'mark' }], do: [{ k: 'explode', radius: 5, hit: { mul: 0.8, tags: ['proc', 'area'] }, vfx: 'juice_burst' }] },
    ],
  },
  {
    school: 'splat', count: 6, name: '대풍년',
    desc: '적 12마리를 쓰러뜨릴 때마다, 또 반경 14스터드 안에 적이 있을 때 강공격을 4번 쓸 때마다 가장 붐비는 곳이 부풀어 올라 적을 끌어들이고 0.6초 뒤 무기 피해의 320%로 터집니다.',
    triggers: [{ on: 'kill', nth: 12, do: BOUNTY }, { on: 'heavyUse', nth: 4, if: [{ c: 'enemiesNear', radius: 14, atLeast: 1 }], do: BOUNTY }],
  },

  /* 화염: 불길을 남기고, 불타는 적을 밀고 들어가고, 터뜨린다 */
  {
    school: 'fire', count: 2, name: '남은 불씨',
    desc: '화염 피해가 8% 곱으로 늘어납니다. 불타던 적이 쓰러진 자리 반경 2.8스터드에 불길이 2초 동안 남아 0.5초마다 무기 피해의 12%를 주고, 30% 확률로 3초 동안 초당 30%의 화상을 입힙니다(1초마다 한 번).',
    mods: [{ stat: 'fireDmg', kind: 'more', value: 0.08 }],
    triggers: [{ on: 'kill', cooldown: 1, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'zone', id: 'reso_fire2', at: 'killSpot', radius: 2.8, duration: 2, tick: 0.5, max: 2, hit: { mul: 0.12, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.3 }] }, vfx: 'fire_ground' }] }],
  },
  {
    school: 'fire', count: 4, name: '앞선 불길',
    desc: '기본 공격은 0.6스터드, 강공격은 1스터드 더 밀어내고 둘 다 10% 확률로 3초 동안 초당 30%의 화상을 입힙니다. 불타는 적을 때리면 2초 동안 이동 속도가 10% 오르고 받는 피해가 8% 줄어듭니다.',
    moves: [
      { move: 'basic', knockAdd: 0.6, status: [{ id: 'burn', chance: 0.1, duration: 3, power: 0.3 }] },
      { move: 'heavy', knockAdd: 1, status: [{ id: 'burn', chance: 0.1, duration: 3, power: 0.3 }] },
    ],
    triggers: [{
      on: 'anyHit', cooldown: 0.25, if: [{ c: 'targetHas', status: 'burn' }],
      do: [{ k: 'buff', buff: { id: 'reso_fire4', name: '앞선 불길', duration: 2, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.1 }, { stat: 'damageTaken', kind: 'inc', value: -0.08 }] } }],
    }],
  },
  {
    school: 'fire', count: 6, name: '온 밭에 불',
    desc: '강공격이나 전장 기술이 불타는 적에게 맞으면 그 자리 반경 4.5스터드가 폭발해 무기 피해의 85%를 주고 2번까지 이어집니다. 폭발에 맞은 적은 3초 동안 초당 30%의 화상을 입습니다(강공격과 기술 각각 1초마다 한 번).',
    triggers: [
      { on: 'heavyHit', cooldown: 1, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'explode', radius: 4.5, chain: 2, hit: { mul: 0.85, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }] }, vfx: 'fire_burst' }] },
      { on: 'skillHit', cooldown: 1, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'explode', radius: 4.5, chain: 2, hit: { mul: 0.85, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }] }, vfx: 'fire_burst' }] },
    ],
  },
];
