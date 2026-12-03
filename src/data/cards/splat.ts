// 파열 계열 카드 13장. 동사: 모아서 터뜨린다(과즙 흘림·표식·폭발 연쇄). 4번째 값부터는 장신구의 계열 등급 몫이다(성장은 6번째부터).
import type { CardDef } from '@/core/contracts';

// 과즙 흘림은 중첩으로 쌓아 왈칵 터짐(data/actions.ts)까지 노린다. 표식은 기본 위력(치명 확률)을 쓰고 지속만 바꾼다.
export const SPLAT_CARDS: CardDef[] = [
  /* 기술 */
  {
    id: 'C_SPLAT_PRESS', school: 'splat', kind: 'skill', name: '과즙 쥐어짜기', maxRank: 3, weight: 10,
    desc: '조준한 곳의 반경 {pullN}스터드 안 적을 {durSec} 동안 끌어모은 뒤, 반경 {rangeN}스터드를 한꺼번에 터뜨려 무기 피해의 {dmg}를 줍니다.',
    vals: { pullN: 8, durSec: 0.8, rangeN: 6, dmg: [4.4, 6.4, 8.4, 9.7, 11] },
    ability: {
      cooldown: 8, mana: 24, lock: 0.3, ai: { range: 10, minEnemies: 3 },
      effects: [
        // 장판 onEnd의 target은 그 장판의 자리다
        { k: 'zone', id: 'splat_press', at: 'aim', radius: 8, duration: 0.8, tick: 0.2, pull: 9, fixed: true, onEnd: [{ k: 'circle', at: 'target', radius: 6, hit: { mul: [4.4, 6.4, 8.4, 9.7, 11], tags: ['skill', 'area'] }, vfx: 'juice_burst' }], vfx: 'juice_swirl' },
      ],
    },
    tags: ['기술', '끌기', '폭발', '느린 무기'], flavor: '한 손에 다 쥐어지지 않으면 두 손으로 쥐면 됩니다.',
    roblox: '서버가 중심점을 고정하고 0.2초마다 적을 당긴 뒤 원형 한 번을 판정한다. 무기 그래프 H의 내려치기 구간을 쓴다.',
  },
  {
    id: 'C_SPLAT_POINT', school: 'splat', kind: 'skill', name: '짚어 터뜨리기', maxRank: 3, weight: 12,
    desc: '조준한 곳의 반경 {rangeN}스터드 안 적 {markN}명까지 {durSec} 동안 표식을 남깁니다. 곧바로 표식이 있는 적에게서 폭발이 {burstN}번 이어지고, 한 번이 무기 피해의 {dmg}를 줍니다.',
    vals: { rangeN: 6, markN: 5, durSec: 4, burstN: 4, dmg: [1.4, 2.05, 2.7, 3.1, 3.5] },
    ability: {
      cooldown: 6, mana: 18, lock: 0.25, ai: { range: 10, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'status', at: 'aim', radius: 6, max: 5, apply: [{ id: 'mark', chance: 1, duration: 4 }] }] },
          { at: 0.15, do: [{ k: 'strike', target: 'marked', count: 4, radius: 3.5, delay: 0.3, interval: 0.12, hit: { mul: [1.4, 2.05, 2.7, 3.1, 3.5], tags: ['skill', 'area'] }, vfx: 'juice_pop' }] },
        ],
      }],
    },
    tags: ['기술', '표식', '폭발', '모든 무기'], flavor: '너, 너, 그리고 웃고 있는 너.',
    roblox: '서버가 표식 대상 목록을 만들고 네 번의 작은 원형을 시간차로 판정한다. 무기 그래프 H의 겨누는 구간을 쓴다.',
  },

  /* 자동·반응 */
  {
    id: 'C_SPLAT_OVERRIPE', school: 'splat', kind: 'auto', name: '농익은 것들', maxRank: 3, weight: 11,
    desc: '과즙을 흘리던 적이 쓰러지면 터져서 반경 {rangeN}스터드에 무기 피해의 {dmg}를 주고 과즙 흘림을 {stackN}중첩 겁니다({gapSec}마다 한 번). 이 폭발은 {chainN}번까지 이어집니다.',
    vals: { rangeN: 4.5, dmg: [0.5, 0.72, 0.95, 1.1, 1.25], stackN: [1, 1, 2, 2, 2], gapSec: 0.6, chainN: 2 },
    triggers: [{
      on: 'kill', cooldown: 0.6, if: [{ c: 'targetHas', status: 'bleed' }],
      do: [{ k: 'explode', radius: 4.5, chain: 2, hit: { mul: [0.5, 0.72, 0.95, 1.1, 1.25], tags: ['proc', 'area'], status: [{ id: 'bleed', chance: 1, stacks: [1, 1, 2, 2, 2] }] }, vfx: 'juice_burst' }],
    }],
    tags: ['처치', '과즙 흘림', '폭발', '연쇄', '도끼'], flavor: '때를 놓친 열매는 스스로 때를 정합니다.',
    roblox: '서버가 처치 지점 원형을 최대 두 단계까지 이어 판정한다. 추가 모션 없이 과즙 연출만 보낸다.',
  },
  {
    id: 'C_SPLAT_PUDDLE', school: 'splat', kind: 'auto', name: '고인 과즙', maxRank: 3, weight: 10,
    desc: '적 {killN}마리를 쓰러뜨릴 때마다 그 자리 반경 {rangeN}스터드에 과즙이 {durSec} 동안 고입니다({gapSec}마다 한 번). 안의 적을 가운데로 끌며 {tickSec}마다 무기 피해의 {dmg}를 주고, {chance} 확률로 과즙 흘림을 {stackN}중첩 겁니다.',
    vals: { killN: 4, rangeN: 4.5, durSec: 4, gapSec: 2, tickSec: 0.5, dmg: [0.16, 0.23, 0.3, 0.35, 0.4], chance: 0.2, stackN: 1 },
    triggers: [{
      on: 'kill', nth: 4, cooldown: 2,
      do: [{ k: 'zone', id: 'splat_puddle', at: 'killSpot', radius: 4.5, duration: 4, tick: 0.5, pull: 3, max: 2, hit: { mul: [0.16, 0.23, 0.3, 0.35, 0.4], tags: ['proc', 'area'], status: [{ id: 'bleed', chance: 0.2, stacks: 1 }] }, vfx: 'juice_pool' }],
    }],
    tags: ['처치', '장판', '끌기', '과즙 흘림', '넓은 무기'], flavor: '발 조심. 특히 발이 없는 분들.',
    roblox: '서버 장판을 0.5초마다 판정하고 약하게 당긴다. 동시에 둘까지만 남는다.',
  },
  {
    id: 'C_SPLAT_RIPE', school: 'splat', kind: 'auto', name: '익은 놈 고르기', maxRank: 3, weight: 12,
    desc: '적이 가까우면 {everySec}마다 가장 붐비는 곳의 적 {markN}명까지 {durSec} 동안 표식을 남깁니다. 표식이 있는 적을 기본 공격으로 때리면 그 자리 반경 {rangeN}스터드가 터져 무기 피해의 {dmg}를 줍니다({gapSec}마다 한 번).',
    vals: { everySec: 4, markN: 3, durSec: 3.5, rangeN: 3.5, dmg: [0.45, 0.65, 0.85, 1, 1.15], gapSec: 1.2 },
    triggers: [
      { on: 'interval', every: 4, if: [{ c: 'enemiesNear', radius: 14, atLeast: 1 }], do: [{ k: 'status', at: 'densest', radius: 3.5, max: 3, apply: [{ id: 'mark', chance: 1, duration: 3.5 }] }] },
      { on: 'basicHit', cooldown: 1.2, if: [{ c: 'targetHas', status: 'mark' }], do: [{ k: 'explode', radius: 3.5, hit: { mul: [0.45, 0.65, 0.85, 1, 1.15], tags: ['proc', 'area'] }, vfx: 'juice_pop' }] },
    ],
    tags: ['주기', '기본', '표식', '폭발', '느린 무기'], flavor: '톡톡 두드려 보면 소리가 다릅니다.',
    roblox: '서버가 4초마다 밀집 지점의 적에 표식을 주고 기본 적중 때 원형을 판정한다. 무기 그래프 A만 쓴다.',
  },

  /* 변형 */
  {
    id: 'C_SPLAT_SOAK', school: 'splat', kind: 'boon', name: '적셔 두기', maxRank: 3, weight: 13,
    desc: '기본 공격이 {chance} 확률로 과즙 흘림을 {stackN}중첩 겁니다. 반경 {nearN}스터드 안에 적이 있을 때 {swingN}번 휘두를 때마다 {durSec} 동안 과즙이 무릅니다. 그사이 기본 공격으로 처음 때린 과즙 흘리는 적이 터져 반경 {rangeN}스터드에 무기 피해의 {dmg}를 줍니다.',
    vals: { chance: [0.15, 0.2, 0.25, 0.28, 0.3], stackN: 1, nearN: 9, swingN: 6, durSec: 2, rangeN: 3.5, dmg: [0.8, 1.15, 1.5, 1.75, 2] },
    moves: [{ move: 'basic', status: [{ id: 'bleed', chance: [0.15, 0.2, 0.25, 0.28, 0.3], stacks: 1 }] }],
    triggers: [
      { on: 'basicUse', nth: 6, if: [{ c: 'enemiesNear', radius: 9, atLeast: 1 }], do: [{ k: 'buff', buff: { id: 'splat_soak', name: '무른 과즙', duration: 2 } }] },
      { on: 'basicHit', if: [{ c: 'hasBuff', id: 'splat_soak' }, { c: 'targetHas', status: 'bleed' }], do: [{ k: 'consume', id: 'splat_soak', do: [{ k: 'explode', radius: 3.5, hit: { mul: [0.8, 1.15, 1.5, 1.75, 2], tags: ['proc', 'area'] }, vfx: 'juice_burst' }] }] },
    ],
    tags: ['기본', '연속', '과즙 흘림', '폭발', '빠른 무기', '도끼'], flavor: '말린 토마토는 터지지 않습니다. 충분히 적십시오.',
    roblox: '서버가 적중 때 과즙 흘림을 걸고 휘두름 수를 세어 여섯 번째마다 원형 하나를 판정한다. 무기 그래프 A만 쓴다.',
  },
  {
    id: 'C_SPLAT_POP', school: 'splat', kind: 'boon', name: '꾹 눌러 터뜨리기', maxRank: 3, weight: 9,
    desc: '기본 연속기의 마지막 타를 휘두르면 앞쪽 적에게 무기 피해의 {tap}를 더 주고 과즙 흘림을 {stackN}중첩 겁니다. 과즙을 흘리는 적에게 강공격이 맞으면 터져 반경 {rangeN}스터드에 무기 피해의 {dmg}를 줍니다({gapSec}마다 한 번).',
    vals: { rangeN: 4, tap: 0.2, stackN: [1, 2, 2, 3, 3], dmg: [0.9, 1.3, 1.7, 2, 2.25], gapSec: 0.6 },
    moves: [{ move: 'basic', onFinisher: [{ k: 'arc', range: 6.5, angleDeg: 140, max: 8, hit: { mul: 0.2, tags: ['proc', 'area'], status: [{ id: 'bleed', chance: 1, stacks: [1, 2, 2, 3, 3] }] }, vfx: 'juice_spray' }] }],
    triggers: [{ on: 'heavyHit', cooldown: 0.6, if: [{ c: 'targetHas', status: 'bleed' }], do: [{ k: 'explode', radius: 4, hit: { mul: [0.9, 1.3, 1.7, 2, 2.25], tags: ['proc', 'area'] }, vfx: 'juice_burst' }] }],
    tags: ['기본', '강공격', '마무리', '과즙 흘림', '폭발', '짧은 연속기'], flavor: '손가락 하나면 됩니다. 나머지는 자존심입니다.',
    roblox: '서버가 마지막 타에 부채꼴을 더 판정하고 강공격 적중 대상의 과즙 흘림을 확인해 원형을 낸다. 무기 그래프 A 끝에서 H로 잇는다.',
  },
  {
    id: 'C_SPLAT_WHIRL', school: 'splat', kind: 'boon', name: '압착기 회오리', maxRank: 3, weight: 11,
    desc: '휠윈드가 반경 {pullN}스터드의 적을 안으로 끌어들이고, 벨 때마다 압력이 쌓입니다({stackN}번까지, {durSec} 유지). 휠윈드를 멈추면 쌓인 압력이 한꺼번에 터져 반경 {rangeN}스터드에 하나당 무기 피해의 {dmg}를 줍니다.',
    vals: { pullN: 8, stackN: 5, durSec: 1.5, rangeN: 6.5, dmg: [0.42, 0.61, 0.8, 0.93, 1.05] },
    triggers: [
      { on: 'whirlTick', do: [{ k: 'pull', at: 'self', radius: 8, strength: 2.5 }, { k: 'buff', buff: { id: 'splat_whirl', name: '압력', duration: 1.5, maxStacks: 5 } }] },
      { on: 'whirlEnd', if: [{ c: 'hasBuff', id: 'splat_whirl' }], do: [{ k: 'consume', id: 'splat_whirl', perStack: [{ k: 'circle', at: 'self', radius: 6.5, hit: { mul: [0.42, 0.61, 0.8, 0.93, 1.05], tags: ['proc', 'whirl', 'area'] }, vfx: 'juice_burst' }] }] },
    ],
    tags: ['휠윈드', '축적', '끌기', '폭발', '넓은 무기'], flavor: '한 방울도 남기지 않는 것이 예의입니다.',
    roblox: '서버가 휠윈드 판정 때마다 짧게 당기며 압력을 세고, 휠윈드가 끝나는 순간 중첩 수만큼 피해를 합쳐 원형 한 번을 낸다. Whirlwind 그대로.',
  },
  {
    id: 'C_SPLAT_ROLL', school: 'splat', kind: 'boon', name: '과즙 주머니', maxRank: 3, weight: 13,
    desc: '구르기가 끝난 자리 둘레에 작은 과즙 주머니 {sackN}개를 흩뿌립니다({gapSec}마다 한 번). 주머니는 {lifeSec} 동안 남아 적이 밟으면 하나씩 터지며, 반경 {rangeN}스터드에 무기 피해의 {dmg}를 주고 과즙 흘림을 {stackN}중첩 겁니다.',
    vals: { sackN: 3, gapSec: 1.5, lifeSec: 3, rangeN: 2.4, dmg: [0.45, 0.65, 0.85, 1, 1.12], stackN: 1 },
    triggers: [{
      on: 'evadeEnd', cooldown: 1.5,
      do: [{ k: 'trap', count: 3, radius: 2.4, trigger: 1.6, arm: 0.25, life: 3, spread: 2.5, hit: { mul: [0.45, 0.65, 0.85, 1, 1.12], tags: ['proc', 'evade', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }] }, vfx: 'seed_mine' }],
    }],
    tags: ['구르기', '덫', '과즙 흘림', '폭발', '유인'], flavor: '들고 다니면 새는 것들이 있습니다.',
    roblox: '서버가 구르기 끝 좌표 둘레에 접촉 원 셋을 두고 0.1초마다 검사한다. 무기 그래프 Dodge만 쓴다.',
  },
  {
    id: 'C_SPLAT_SWELL', school: 'splat', kind: 'boon', name: '부풀리기', maxRank: 3, weight: 11,
    desc: '기본 공격을 휘둘러 적을 맞힐 때마다 한 번, 강공격 피해가 {dmg}씩 곱으로, 궁극 피해가 {ult}씩 늘어나며 {stackN}번까지 쌓입니다. 강공격을 쓰면 모두 쓰이고, {durSec} 동안 맞히지 못해도 사라집니다.',
    vals: { dmg: [0.035, 0.048, 0.06, 0.067, 0.074], ult: [0.05, 0.07, 0.09, 0.1, 0.11], stackN: 8, durSec: 2.5 },
    triggers: [{
      on: 'basicHit', cooldown: 0.25,
      do: [{
        k: 'buff', buff: {
          id: 'splat_swell', name: '부풂', duration: 2.5, maxStacks: 8, consumeOn: 'heavyUse',
          mods: [{ stat: 'heavyDmg', kind: 'more', value: [0.035, 0.048, 0.06, 0.067, 0.074] }, { stat: 'ultimateDmg', kind: 'inc', value: [0.05, 0.07, 0.09, 0.1, 0.11] }],
        },
      }],
    }],
    tags: ['기본', '강공격', '궁극', '축적', '빠른 무기'], flavor: '조금만 더. 조금만. 지금.',
    roblox: '서버가 휘두름마다 강화 중첩을 하나 쌓고 강공격·궁극 피해에 반영하며, 강공격이 끝날 때 중첩을 지운다. 무기 그래프 A 뒤 H를 쓴다.',
  },

  /* 성장 */
  {
    id: 'C_SPLAT_SUGAR', school: 'splat', kind: 'growth', name: '높은 당도', maxRank: 5, weight: 8,
    desc: '지속 피해가 {dot} 곱으로 늘고 상태 이상 확률이 {chance} 늘어납니다.',
    vals: { dot: [0.09, 0.18, 0.27, 0.36, 0.45, 0.51, 0.57], chance: [0.04, 0.08, 0.12, 0.16, 0.2, 0.22, 0.24] },
    mods: [
      { stat: 'statusDmg', kind: 'more', value: [0.09, 0.18, 0.27, 0.36, 0.45, 0.51, 0.57] },
      { stat: 'statusChance', kind: 'inc', value: [0.04, 0.08, 0.12, 0.16, 0.2, 0.22, 0.24] },
    ],
    tags: ['능력치', '과즙 흘림', '도끼'], flavor: '달수록 끈적하고, 끈적할수록 오래갑니다.',
    roblox: '서버가 지속 피해에 곱하고 상태 확률에 더한다. 모션 없음.',
  },
  {
    id: 'C_SPLAT_HUSK', school: 'splat', kind: 'growth', name: '팽팽한 과육', maxRank: 5, weight: 8,
    desc: '효과 범위가 {area} 늘고 물리 피해가 {dmg} 곱으로 늘어납니다.',
    vals: { area: [0.04, 0.08, 0.12, 0.16, 0.2, 0.22, 0.24], dmg: [0.03, 0.06, 0.09, 0.12, 0.15, 0.17, 0.19] },
    mods: [
      { stat: 'area', kind: 'inc', value: [0.04, 0.08, 0.12, 0.16, 0.2, 0.22, 0.24] },
      { stat: 'physDmg', kind: 'more', value: [0.03, 0.06, 0.09, 0.12, 0.15, 0.17, 0.19] },
    ],
    tags: ['능력치', '범위', '폭발'], flavor: '두드리면 북소리가 납니다.',
    roblox: '서버가 판정 반경에 더하고 물리 피해에 곱한다. 모션 없음.',
  },
  {
    id: 'C_SPLAT_BITE', school: 'splat', kind: 'growth', name: '첫입의 힘', maxRank: 5, weight: 8,
    desc: '생명력이 90% 이상인 적에게 주는 피해가 {full}, 강공격 피해가 {dmg} 곱으로 늘어납니다.',
    vals: { full: [0.1, 0.2, 0.3, 0.4, 0.5, 0.56, 0.62], dmg: [0.04, 0.08, 0.12, 0.16, 0.2, 0.225, 0.25] },
    mods: [
      { stat: 'vsFull', kind: 'more', value: [0.1, 0.2, 0.3, 0.4, 0.5, 0.56, 0.62] },
      { stat: 'heavyDmg', kind: 'more', value: [0.04, 0.08, 0.12, 0.16, 0.2, 0.225, 0.25] },
    ],
    tags: ['능력치', '강공격', '느린 무기'], flavor: '첫입이 제일 맛있다는 말은 사실입니다.',
    roblox: '서버 피해 식의 가득 찬 생명 조건과 강공격에 곱한다. 모션 없음.',
  },
];
