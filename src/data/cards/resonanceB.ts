// 서리·천둥·덩굴 공명(2·4·6장). 계열의 동사를 강화한다.
import type { ResonanceDef } from '@/core/contracts';

export const RESONANCE_B: ResonanceDef[] = [
  {
    school: 'frost', count: 2, name: '하얀 입김',
    desc: '냉기 피해가 5% 곱으로 늘고, 기본 공격 4번째 적중마다 맞은 적에게 한기 2중첩(3초, 둔화 30%)을 줍니다.',
    mods: [{ stat: 'coldDmg', kind: 'more', value: 0.05 }],
    triggers: [{ on: 'basicHit', nth: 4, do: [{ k: 'status', at: 'target', radius: 1, max: 1, apply: [{ id: 'chill', duration: 3, power: 0.3, stacks: 2 }] }] }],
  },
  {
    school: 'frost', count: 4, name: '맺히는 얼음',
    desc: '한기에 걸린 적을 기본 공격으로 6번 맞힐 때마다 맞은 적을 포함해 반경 3스터드 안의 적 3명까지 0.9초 동안 얼립니다.',
    triggers: [{ on: 'basicHit', nth: 6, if: [{ c: 'targetHas', status: 'chill' }], do: [{ k: 'status', at: 'target', radius: 3, max: 3, apply: [{ id: 'freeze', duration: 0.9 }] }] }],
  },
  {
    school: 'frost', count: 6, name: '산산이 겨울',
    desc: '얼어붙은 적이 쓰러지면 반경 7스터드에 무기 피해의 100% 냉기 피해를 주고 0.7초 동안 얼립니다(0.8초마다 한 번).',
    triggers: [{ on: 'kill', cooldown: 0.8, if: [{ c: 'targetHas', status: 'freeze' }], do: [{ k: 'circle', at: 'killSpot', radius: 7, hit: { mul: 1, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: 0.7 }] }, vfx: 'frost_shatter' }] }],
  },
  {
    school: 'storm', count: 2, name: '저릿한 발',
    desc: '구르기를 마치면 1.6초 동안 이동 속도가 18%, 번개 피해가 25% 늘어납니다.',
    triggers: [{ on: 'evadeEnd', do: [{ k: 'buff', buff: { id: 'storm_heat', name: '저릿한 발', duration: 1.6, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.18 }, { stat: 'lightDmg', kind: 'inc', value: 0.25 }] } }] }],
  },
  {
    school: 'storm', count: 4, name: '이어지는 손끝',
    desc: '저릿한 발이 켜진 동안 기본 공격이 맞으면 맞은 적에서 번개가 거리 9스터드 안의 적 3명까지 이어지며 무기 피해의 55% 번개 피해와 감전 1중첩(2초)을 줍니다(0.4초마다 한 번).',
    triggers: [{ on: 'basicHit', cooldown: 0.4, if: [{ c: 'hasBuff', id: 'storm_heat' }], do: [{ k: 'chain', from: 'target', jumps: 3, range: 9, hit: { mul: 0.55, element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_chain' }] }],
  },
  {
    school: 'storm', count: 6, name: '구름의 배꼽',
    desc: '구르기를 1번 더 모아 둡니다. 구르면 적이 가장 붐빈 곳에 벼락이 0.2초 간격으로 3번 떨어져 반경 5스터드에 무기 피해의 65% 번개 피해를 줍니다(3초마다 한 번).',
    mods: [{ stat: 'evadeCharges', kind: 'flat', value: 1 }],
    triggers: [{ on: 'evade', cooldown: 3, do: [{ k: 'strike', target: 'densest', count: 3, radius: 5, delay: 0.35, interval: 0.2, hit: { mul: 0.65, element: 'lightning', tags: ['proc', 'area'] }, vfx: 'storm_bolt' }] }],
  },
  {
    school: 'vine', count: 2, name: '뿌리 사이',
    desc: '독 피해가 12% 곱으로 늘고, 기본 공격이 35% 확률로 3초의 중독(초당 무기 피해의 12%)을 줍니다.',
    mods: [{ stat: 'poisonDmg', kind: 'more', value: 0.12 }],
    moves: [{ move: 'basic', status: [{ id: 'poison', chance: 0.35, duration: 3, power: 0.12 }] }],
  },
  {
    school: 'vine', count: 4, name: '밭의 벗',
    desc: '소환물 피해가 20% 늘고, 중독된 적을 6번 처치할 때마다 덩굴손 하나가 8초 동안 돋아납니다(최대 3기, 무기 피해의 25% 독 피해).',
    mods: [{ stat: 'summonDmg', kind: 'inc', value: 0.2 }],
    triggers: [{ on: 'kill', nth: 6, if: [{ c: 'targetHas', status: 'poison' }], do: [{ k: 'summon', unit: 'vineling', count: 1, life: 8, max: 3, hit: { mul: 0.25, element: 'poison', tags: ['summon'] } }] }],
  },
  {
    school: 'vine', count: 6, name: '만개',
    desc: '제자리에서 적을 맞히며 2.5초 버틸 때마다(마지막 적중에서 1.2초까지) 발밑에 반경 8스터드의 꽃밭이 3초 동안 핍니다. 0.5초마다 적에게 무기 피해의 14% 독 피해를 주고 아군은 최대 생명력의 0.8%를 회복합니다. 생명력이 35% 아래로 내려가면 25%를 회복하고 반경 8스터드 안의 적을 1.5초 속박합니다(40초마다 한 번).',
    triggers: [
      { on: 'still', every: 2.5, if: [{ c: 'recentHit', within: 1.2 }], do: [{ k: 'zone', id: 'vine_bloom', at: 'self', radius: 8, duration: 3, tick: 0.5, hit: { mul: 0.14, element: 'poison', tags: ['proc', 'area'] }, healPct: 0.008, vfx: 'vine_bloom' }] },
      { on: 'lowLife', cooldown: 40, do: [{ k: 'heal', pctLife: 0.25 }, { k: 'status', at: 'self', radius: 8, apply: [{ id: 'root', duration: 1.5 }] }] },
    ],
  },
];
