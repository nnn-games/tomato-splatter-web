// 천둥 계열 카드 13장. 움직이며(구르기·돌진) 감전을 잇는다. 4번째 값부터는 장신구의 계열 등급 몫이다(성장은 6번째부터).
import type { CardDef } from '@/core/contracts';

export const STORM_CARDS: CardDef[] = [
  /* ── 기술 ── */
  {
    id: 'C_STORM_STEP', school: 'storm', kind: 'skill', name: '벼락 걸음', maxRank: 3, weight: 12,
    desc: '조준 방향으로 {distN}스터드 내달려 지나간 적에게 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다. 멈춘 자리에서 번개가 거리 {rangeN}스터드 안의 적 {jumpN}명까지 이어지며 {arcDmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다. {chargeN}번까지 모아 두며, 이미 감전된 적을 지나가면 재사용이 {cutSec} 줄어듭니다({gapSec}마다 한 번).',
    vals: { distN: [14, 15, 16, 16.5, 17], dmg: [1.9, 2.5, 3.2, 3.7, 4.2], shockN: 1, shockSec: 3, rangeN: 10, jumpN: [3, 4, 5, 5, 6], arcDmg: [0.9, 1.15, 1.5, 1.75, 1.99], chargeN: 2, cutSec: 1, gapSec: 0.5 },
    ability: {
      cooldown: [5.6, 5.3, 5, 4.8, 4.6], mana: 14, charges: 2,
      effects: [
        {
          k: 'dash', toward: 'aim', distance: [14, 15, 16, 16.5, 17], speed: 70, width: 4,
          hit: { mul: [1.9, 2.5, 3.2, 3.7, 4.2], element: 'lightning', tags: ['skill'], status: [{ id: 'shock', duration: 3, stacks: 1 }] },
          end: [{ k: 'chain', from: 'self', jumps: [3, 4, 5, 5, 6], range: 10, hit: { mul: [0.9, 1.15, 1.5, 1.75, 1.99], element: 'lightning', tags: ['skill', 'proc'], status: [{ id: 'shock', duration: 3, stacks: 1 }] }, vfx: 'storm_chain' }],
          vfx: 'storm_step',
        },
      ],
      ai: { range: 12, minEnemies: 2 },
    },
    triggers: [
      { on: 'skillHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'shock' }], do: [{ k: 'cooldown', which: 'skill', seconds: 1 }] },
    ],
    tags: ['기술', '돌진', '감전', '연쇄'], flavor: '소리가 닿았을 때는 이미 지나간 뒤입니다.',
    roblox: '서버가 이동 예외 구간을 열고(무적 없음) 경로 캡슐 판정 1회, 지나간 적의 감전 여부로 재사용 단축, 끝점 연쇄(최대 6)를 확정한다. 모션은 Dodge 앞부분에 A 1타를 잇는다.',
  },
  {
    id: 'C_STORM_STAKE', school: 'storm', kind: 'skill', name: '벼락 말뚝', maxRank: 3, weight: 10,
    desc: '조준한 자리에 {durSec} 동안 말뚝을 박습니다. {tickSec}마다 반경 {rangeN}스터드 안의 적에게 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다. 안에 있는 아군은 이동 속도가 {move} 늘고, 구르기를 마칠 때 번개가 거리 {chainRangeN}스터드 안의 적 {jumpN}명까지 이어지며 {arcDmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다({gapSec}마다 한 번). 이 효과는 벗어난 뒤에도 {buffSec} 남습니다.',
    vals: { durSec: 6, tickSec: 1, rangeN: [7, 7.5, 8, 8.4, 8.7], dmg: [0.7, 0.9, 1.2, 1.41, 1.62], shockN: 1, shockSec: 2, move: 0.15, chainRangeN: 9, jumpN: [3, 4, 4, 5, 5], arcDmg: [0.7, 0.9, 1.2, 1.41, 1.62], buffSec: 1.2, gapSec: 1.5 },
    ability: {
      cooldown: [9, 8.5, 8, 7.7, 7.3], mana: 20, lock: 0.25,
      effects: [
        {
          k: 'zone', id: 'storm_stake', at: 'aim', radius: [7, 7.5, 8, 8.4, 8.7], duration: 6, tick: 1,
          hit: { mul: [0.7, 0.9, 1.2, 1.41, 1.62], element: 'lightning', tags: ['skill', 'area'], status: [{ id: 'shock', duration: 2, stacks: 1 }] },
          buff: {
            id: 'storm_stake', name: '말뚝 곁', duration: 1.2, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.15 }],
            triggers: [{ on: 'evadeEnd', cooldown: 1.5, do: [{ k: 'chain', from: 'self', jumps: [3, 4, 4, 5, 5], range: 9, hit: { mul: [0.7, 0.9, 1.2, 1.41, 1.62], element: 'lightning', tags: ['proc', 'evade'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_chain' }] }],
          },
          vfx: 'storm_stake',
        },
      ],
      ai: { range: 14, minEnemies: 3 },
    },
    tags: ['기술', '장판', '구르기', '감전'], flavor: '맑은 날에도 여기만 천둥이 칩니다.',
    roblox: '서버 장판 1개(1초 주기)와 장판 안 여부 속성. 구르기 종료 이벤트에서 연쇄 판정(최대 5). 설치 모션은 H 앞 절반.',
  },
  /* ── 자동·반응 ── */
  {
    id: 'C_STORM_SOLES', school: 'storm', kind: 'auto', name: '정전기 발끝', maxRank: 3, weight: 10,
    desc: '구르기를 마치면 번개가 거리 {rangeN}스터드 안의 적 {jumpN}명까지 이어지며 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다({gapSec}마다 한 번).',
    vals: { rangeN: 8, jumpN: [2, 3, 4, 4, 5], dmg: [0.75, 1, 1.4, 1.68, 1.96], shockN: 2, shockSec: 3, gapSec: 1.5 },
    triggers: [
      { on: 'evadeEnd', cooldown: 1.5, do: [{ k: 'chain', from: 'self', jumps: [2, 3, 4, 4, 5], range: 8, hit: { mul: [0.75, 1, 1.4, 1.68, 1.96], element: 'lightning', tags: ['proc', 'evade'], status: [{ id: 'shock', duration: 3, stacks: 2 }] }, vfx: 'storm_chain' }] },
    ],
    tags: ['구르기', '연쇄', '감전'], flavor: '성의 양탄자는 겨울에 위험합니다.',
    roblox: '서버 구르기 종료 시 가까운 적부터 연쇄 판정(최대 5, 1.5초에 한 번). 모션 Dodge 끝에 이펙트만.',
  },
  {
    id: 'C_STORM_CLOUD', school: 'storm', kind: 'auto', name: '따라오는 먹구름', maxRank: 3, weight: 10,
    desc: '구르면 {durSec} 동안 먹구름이 따라옵니다. {everySec}마다 가장 가까운 적에게 벼락이 떨어져 반경 {rangeN}스터드에 무기 피해의 {dmg} 번개 피해를 줍니다. {waitSec}마다 한 번 부릅니다.',
    vals: { durSec: [3, 3.3, 3.6, 3.8, 4], everySec: 0.8, rangeN: 3, dmg: [0.5, 0.6, 0.72, 0.81, 0.9], waitSec: 5 },
    triggers: [
      { on: 'evade', cooldown: 5, do: [{ k: 'buff', buff: {
        id: 'storm_cloud', name: '먹구름', duration: [3, 3.3, 3.6, 3.8, 4],
        triggers: [{ on: 'interval', every: 0.8, do: [{ k: 'strike', target: 'nearest', count: 1, radius: 3, delay: 0.3, hit: { mul: [0.5, 0.6, 0.72, 0.81, 0.9], element: 'lightning', tags: ['proc', 'area'] }, vfx: 'storm_bolt' }] }],
      } }] },
    ],
    tags: ['구르기', '벼락', '지속'], flavor: '우산은 소용없습니다. 임자가 있는 구름입니다.',
    roblox: '서버가 버프 종료 시각을 저장하고 0.8초마다 가장 가까운 적 좌표에 0.3초 뒤 원 판정. 모션 추가 없음.',
  },
  {
    id: 'C_STORM_RELAY', school: 'storm', kind: 'auto', name: '번개 이어받기', maxRank: 3, weight: 10,
    desc: '감전된 적이 쓰러지면 그 자리에서 번개가 거리 {rangeN}스터드 안의 적 {jumpN}명까지 이어지며 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다({gapSec}마다 한 번).',
    vals: { rangeN: 9, jumpN: [2, 3, 4, 4, 5], dmg: [0.5, 0.65, 0.9, 1.08, 1.25], shockN: 1, shockSec: 2, gapSec: 0.5 },
    triggers: [
      { on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'shock' }], do: [{ k: 'chain', from: 'target', jumps: [2, 3, 4, 4, 5], range: 9, hit: { mul: [0.5, 0.65, 0.9, 1.08, 1.25], element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_chain' }] },
    ],
    tags: ['처치', '연쇄', '감전'], flavor: '꼭지에서 꼭지로, 짜릿한 유언입니다.',
    roblox: '서버 처치 처리에서 감전 여부를 확인해 연쇄 판정(최대 5). 원인 ID로 재발동을 막는다.',
  },
  /* ── 변형 ── */
  {
    id: 'C_STORM_RUNNING', school: 'storm', kind: 'boon', name: '달리는 칼끝', maxRank: 3, weight: 12,
    desc: '구르기를 마치면 {durSec} 동안 기본 공격 중에도 이동 속도의 {move}로 걸을 수 있습니다. 그동안 기본 공격 {hitN}번째 적중마다 맞은 적에서 번개가 거리 {rangeN}스터드 안의 적 {jumpN}명까지 이어지며 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다.',
    vals: { durSec: [1.8, 2, 2.2, 2.3, 2.4], move: [0.75, 0.85, 0.95, 1, 1], hitN: 3, rangeN: 8, jumpN: 2, dmg: [0.5, 0.65, 0.85, 0.99, 1.13], shockN: 1, shockSec: 2 },
    triggers: [
      { on: 'evadeEnd', do: [{ k: 'buff', buff: {
        id: 'storm_running', name: '달리는 칼끝', duration: [1.8, 2, 2.2, 2.3, 2.4], moves: [{ move: 'basic', moveMul: [0.75, 0.85, 0.95, 1, 1] }],
        triggers: [{ on: 'basicHit', nth: 3, do: [{ k: 'chain', from: 'target', jumps: 2, range: 8, hit: { mul: [0.5, 0.65, 0.85, 0.99, 1.13], element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_chain' }] }],
      } }] },
    ],
    tags: ['기본', '구르기', '이동', '연쇄'], flavor: '발을 멈추라는 법은 어디에도 없습니다.',
    roblox: '서버가 버프 종료 시각까지 기본 공격의 이동 잠금 속도를 카드 값으로 바꾸고 명중 수를 센다. A/B를 상체 레이어로 재생하고 하체는 걷기.',
  },
  {
    id: 'C_STORM_BREACH', school: 'storm', kind: 'boon', name: '뇌광 돌파', maxRank: 3, weight: 12,
    desc: '강공격을 쓰면 먼저 조준 방향으로 {distN}스터드 내달려 지나간 적에게 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다. 강공격 재사용이 {cut} 줄어듭니다.',
    vals: { distN: [6, 8, 10, 10.5, 11], dmg: [0.7, 0.95, 1.3, 1.55, 1.79], shockN: 1, shockSec: 2, cut: [0.08, 0.12, 0.16, 0.19, 0.22] },
    moves: [{ move: 'heavy', cooldownPct: [-0.08, -0.12, -0.16, -0.19, -0.22], onUse: [{ k: 'dash', toward: 'aim', distance: [6, 8, 10, 10.5, 11], speed: 75, width: 3.5, hit: { mul: [0.7, 0.95, 1.3, 1.55, 1.79], element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_step' }] }],
    tags: ['강공격', '돌진', '감전'], flavor: '먼저 도착한 쪽이 먼저 때립니다.',
    roblox: '서버가 강공격 승인 시 최대 11스터드 이동 예외와 경로 캡슐 판정 1회를 확정한다. 모션은 달리기 0.15초 뒤 H.',
  },
  {
    id: 'C_STORM_COIL', school: 'storm', kind: 'boon', name: '전하 감기', maxRank: 3, weight: 12,
    desc: '휠윈드가 돌 때마다 전하가 한 겹 쌓여 강공격 피해가 겹마다 {heavy} 늘어납니다(최대 {stackN}겹, {durSec} 유지). 전하가 있을 때 강공격을 쓰면 전하를 모두 풀어 번개가 거리 {rangeN}스터드 안의 적 {jumpN}명까지 이어지며 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다.',
    vals: { heavy: [0.1, 0.12, 0.15, 0.17, 0.19], stackN: [5, 6, 7, 8, 8], durSec: 2.5, rangeN: 10, jumpN: [3, 4, 5, 5, 6], dmg: [0.7, 0.95, 1.3, 1.55, 1.79], shockN: 1, shockSec: 2 },
    triggers: [
      { on: 'whirlTick', do: [{ k: 'buff', buff: { id: 'storm_coil', name: '전하', duration: 2.5, maxStacks: [5, 6, 7, 8, 8], consumeOn: 'heavyUse', mods: [{ stat: 'heavyDmg', kind: 'inc', value: [0.1, 0.12, 0.15, 0.17, 0.19] }] } }] },
      { on: 'heavyUse', if: [{ c: 'hasBuff', id: 'storm_coil' }], do: [{ k: 'chain', from: 'self', jumps: [3, 4, 5, 5, 6], range: 10, hit: { mul: [0.7, 0.95, 1.3, 1.55, 1.79], element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_chain' }] },
    ],
    tags: ['휠윈드', '강공격', '축적'], flavor: '감을수록 풀릴 때가 무섭습니다.',
    roblox: '서버 휠윈드 주기마다 전하 겹을 속성으로 저장하고 강공격 승인 때 연쇄 판정(최대 6), 강공격이 끝날 때 겹을 지운다. 모션 Whirlwind에서 H로 전환.',
  },
  {
    id: 'C_STORM_GAP', school: 'storm', kind: 'boon', name: '코앞 벼락', maxRank: 3, weight: 12,
    desc: '완벽 구르기에 성공하면 가장 가까운 적에게 벼락이 떨어져 반경 {rangeN}스터드에 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다. 구르기 재사용이 {cutSec} 줄고 {moveSec} 동안 이동 속도가 {move} 늘어납니다.',
    vals: { rangeN: [5, 5.5, 6, 6.4, 6.7], dmg: [2, 2.7, 3.7, 4.4, 5.1], shockN: 2, shockSec: 3, cutSec: [1, 1.2, 1.5, 1.71, 1.92], moveSec: 2, move: 0.2 },
    triggers: [
      { on: 'perfectEvade', do: [
        { k: 'strike', target: 'nearest', count: 1, radius: [5, 5.5, 6, 6.4, 6.7], delay: 0.25, hit: { mul: [2, 2.7, 3.7, 4.4, 5.1], element: 'lightning', tags: ['proc', 'area', 'evade'], status: [{ id: 'shock', duration: 3, stacks: 2 }] }, vfx: 'storm_bolt' },
        { k: 'cooldown', which: 'evade', seconds: [1, 1.2, 1.5, 1.71, 1.92] },
        { k: 'buff', buff: { id: 'storm_gap', name: '벼락 발', duration: 2, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.2 }] } },
      ] },
    ],
    tags: ['구르기', '반격', '벼락'], flavor: '이빨이 닿기 직전, 하늘이 먼저 뭅니다.',
    roblox: '서버가 완벽 구르기를 확정한 시각에 원 판정과 재사용 단축을 처리한다(1.5초 간격은 공통 규칙). 모션 Dodge.',
  },
  {
    id: 'C_STORM_OVERCHARGE', school: 'storm', kind: 'boon', name: '넘치는 전하', maxRank: 3, weight: 9, minWave: 4,
    desc: '구르면 기력을 {manaN} 얻고 궁극 재사용이 {cutSec} 줄어듭니다({gapSec}마다 한 번). 전장 기술을 쓰면 {quickSec} 동안 공격 속도가 {quick} 늘어납니다. 궁극을 쓰면 {durSec} 동안 구르기 재사용이 {evade} 줄고 공격 속도와 이동 속도가 {speed} 늘며, 기본 공격 {hitN}번째 적중마다 번개가 거리 {rangeN}스터드 안의 적 {jumpN}명까지 이어져 무기 피해의 {dmg} 번개 피해를 줍니다.',
    vals: { manaN: [2, 3, 4, 4, 5], cutSec: [0.6, 0.8, 1, 1.14, 1.28], gapSec: 1.5, quickSec: [3, 3.5, 4, 4.4, 4.7], quick: 0.12, durSec: [6, 7, 8, 8.5, 9], evade: 0.4, speed: 0.15, hitN: 4, rangeN: 8, jumpN: 2, dmg: [0.5, 0.6, 0.75, 0.86, 0.96] },
    triggers: [
      { on: 'evade', cooldown: 1.5, do: [{ k: 'mana', amount: [2, 3, 4, 4, 5] }, { k: 'cooldown', which: 'ultimate', seconds: [0.6, 0.8, 1, 1.14, 1.28] }] },
      { on: 'skillUse', do: [{ k: 'buff', buff: { id: 'storm_quick', name: '잔전하', duration: [3, 3.5, 4, 4.4, 4.7], mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.12 }] } }] },
      { on: 'ultimateUse', do: [{ k: 'buff', buff: {
        id: 'storm_over', name: '넘치는 전하', duration: [6, 7, 8, 8.5, 9],
        mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }, { stat: 'moveSpeed', kind: 'inc', value: 0.15 }],
        moves: [{ move: 'evade', cooldownPct: -0.4 }],
        triggers: [{ on: 'basicHit', nth: 4, do: [{ k: 'chain', from: 'target', jumps: 2, range: 8, hit: { mul: [0.5, 0.6, 0.75, 0.86, 0.96], element: 'lightning', tags: ['proc'] }, vfx: 'storm_chain' }] }],
      } }] },
    ],
    tags: ['궁극', '구르기', '속도'], flavor: '머리카락이 서면 준비된 것입니다.',
    roblox: '서버가 구르기 보상 간격(1.5초), 버프 종료 시각과 구르기 재사용 배율을 속성으로 저장한다. 궁극 모션 그대로, 전기 테두리만 추가.',
  },
  /* ── 성장 ── */
  {
    id: 'C_STORM_WICK', school: 'storm', kind: 'growth', name: '구리 심지', maxRank: 5, weight: 10,
    desc: '번개 피해가 {light} 곱으로 늘어납니다. 감전된 적이 쓰러지면 기력을 {manaN} 얻습니다({gapSec}마다 한 번).', vals: { light: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38], manaN: 1, gapSec: 0.5 },
    mods: [{ stat: 'lightDmg', kind: 'more', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38] }],
    triggers: [{ on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'shock' }], do: [{ k: 'mana', amount: 1 }] }],
    tags: ['능력치', '번개', '기력'], flavor: '하늘은 가장 뾰족한 사람을 좋아합니다.',
    roblox: '서버 피해 식의 번개 피해에 곱하고 감전 대상 처치에 기력을 준다. 모션 없음.',
  },
  {
    id: 'C_STORM_FEATHER', school: 'storm', kind: 'growth', name: '깃털 신', maxRank: 5, weight: 8,
    desc: '이동 속도가 {move} 늘고 구르기 재사용이 {cut} 줄어듭니다.', vals: { move: [0.03, 0.06, 0.09, 0.12, 0.15, 0.175, 0.2], cut: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.32] },
    mods: [{ stat: 'moveSpeed', kind: 'inc', value: [0.03, 0.06, 0.09, 0.12, 0.15, 0.175, 0.2] }],
    moves: [{ move: 'evade', cooldownPct: [-0.05, -0.1, -0.15, -0.2, -0.25, -0.28, -0.32] }],
    tags: ['능력치', '이동', '구르기'], flavor: '새는 웃고, 토마토는 울었습니다.',
    roblox: '서버 이동 검증의 허용 속도와 구르기 재사용 종료 시각에 반영한다. 모션 변화 없음.',
  },
  {
    id: 'C_STORM_WRIST', school: 'storm', kind: 'growth', name: '구른 김에', maxRank: 5, weight: 8,
    desc: '구르기를 마치면 {durSec} 동안 공격 속도가 {speed} 늘어납니다.', vals: { durSec: 2, speed: [0.07, 0.14, 0.21, 0.28, 0.35, 0.39, 0.43] },
    triggers: [
      { on: 'evadeEnd', do: [{ k: 'buff', buff: { id: 'storm_quickstep', name: '구른 김', duration: 2, mods: [{ stat: 'attackSpeed', kind: 'inc', value: [0.07, 0.14, 0.21, 0.28, 0.35, 0.39, 0.43] }] } }] },
    ],
    tags: ['능력치', '구르기', '속도'], flavor: '넘어진 김에 쉬어 가는 건 남의 농사입니다.',
    roblox: '서버가 구르기 종료 시각부터 2초 동안 A/B/H 재생 배속과 타격 시각을 함께 바꾼다. 클라이언트는 받은 배속으로 재생한다.',
  },
];
