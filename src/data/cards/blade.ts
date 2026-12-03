// 참격 계열 카드 13장. 동사: 쉬지 않고 벤다(연속기·치명·마무리). 4번째 값부터는 장신구의 계열 등급 몫이다(성장은 6번째부터). 휘두름은 basicUse로 세어 대상 수와 무관하게 한다.
import type { CardDef } from '@/core/contracts';

export const BLADE_CARDS: CardDef[] = [
  /* 기술 */
  {
    id: 'C_BLADE_RUSH', school: 'blade', kind: 'skill', name: '밭머리 질주', maxRank: 3, weight: 10,
    desc: '앞으로 {rushN}스터드 내달리며 지나간 적을 무기 피해의 {dmg}로 베고, 멈춘 자리에서 앞쪽을 {end}로 한 번 더 벱니다. 적을 쓰러뜨릴 때마다 재사용이 {cutSec} 줄어듭니다({gapSec}마다 한 번).',
    vals: { rushN: 11, dmg: [1.5, 2.2, 2.85, 3.3, 3.75], end: [1.5, 2.2, 2.85, 3.3, 3.75], cutSec: [0.4, 0.5, 0.6, 0.7, 0.8], gapSec: 0.3 },
    ability: {
      cooldown: 6, mana: 16, lock: 0.25, ai: { range: 10, minEnemies: 2 },
      effects: [{
        k: 'dash', toward: 'aim', distance: 11, speed: 55, width: 3.5, hit: { mul: [1.5, 2.2, 2.85, 3.3, 3.75], tags: ['skill'] },
        end: [{ k: 'arc', range: 7, angleDeg: 150, max: 8, hit: { mul: [1.5, 2.2, 2.85, 3.3, 3.75], tags: ['skill', 'area'] }, vfx: 'slash' }], vfx: 'slash_trail',
      }],
    },
    triggers: [{ on: 'kill', cooldown: 0.3, do: [{ k: 'cooldown', which: 'skill', seconds: [0.4, 0.5, 0.6, 0.7, 0.8] }] }],
    tags: ['기술', '돌진', '처치', '모든 무기'], flavor: '밭을 갈듯이 가되, 갈리는 것은 흙이 아닙니다.',
    roblox: '서버가 경로 캡슐과 끝 부채꼴을 판정하고 이동 검증에 돌진 구간을 둔다. Dodge 이동에 무기 그래프 A의 베기 구간을 잇는다.',
  },
  {
    id: 'C_BLADE_PLUCK', school: 'blade', kind: 'skill', name: '속심 꿰기', maxRank: 3, weight: 10,
    desc: '한 호흡 뒤 앞으로 {reachN}스터드를 길게 찔러 무기 피해의 {dmg}를 줍니다. 치명 확률이 {crit} 높습니다. 이 기술로 쓰러뜨리면 재사용이 {cutSec} 줄고 기력을 {manaN} 얻습니다({gapSec} 안에 한 번).',
    vals: { reachN: 10, dmg: [5.2, 7.6, 9.9, 11.4, 13], crit: 0.2, cutSec: 3.5, manaN: 8, gapSec: 0.5 },
    ability: {
      cooldown: 7, mana: 20, lock: 0.4, ai: { range: 8, minEnemies: 1 },
      effects: [{ k: 'line', length: 10, width: 2, delay: 0.15, hit: { mul: [5.2, 7.6, 9.9, 11.4, 13], crit: 0.2, tags: ['skill'] }, vfx: 'thrust' }],
    },
    triggers: [{ on: 'kill', cooldown: 0.5, if: [{ c: 'tag', tag: 'skill' }], do: [{ k: 'cooldown', which: 'skill', seconds: 3.5 }, { k: 'mana', amount: 8 }] }],
    tags: ['기술', '마무리', '치명', '느린 무기'], flavor: '심만 빠지면 나머지는 알아서 구릅니다.',
    roblox: '서버가 앞쪽 좁은 상자 하나를 판정하고 처치 시 재사용을 되돌린다. 무기 그래프 H의 찌르기 구간을 쓴다.',
  },

  /* 자동·반응 */
  {
    id: 'C_BLADE_ECHO', school: 'blade', kind: 'auto', name: '뒤따르는 낫', maxRank: 3, weight: 12,
    desc: '반경 {rangeN}스터드 안에 적이 있을 때 기본 공격을 {swingN}번 휘두를 때마다 조준한 쪽으로 초승달 {shotN}개를 날립니다. 하나가 무기 피해의 {dmg}를 주고 적 {pierceN}명을 꿰뚫습니다. 같은 적에게 겹친 초승달은 절반만 줍니다.',
    vals: { rangeN: 9, swingN: 5, shotN: 3, dmg: [0.45, 0.65, 0.85, 1, 1.15], pierceN: 2 },
    triggers: [{
      on: 'basicUse', nth: 5, if: [{ c: 'enemiesNear', radius: 9, atLeast: 1 }],
      do: [{ k: 'shot', count: 3, spreadDeg: 24, speed: 30, radius: 0.8, life: 0.45, pierce: 2, aim: 'aim', hit: { mul: [0.45, 0.65, 0.85, 1, 1.15], tags: ['proc', 'projectile'] }, vfx: 'crescent' }],
    }],
    tags: ['기본', '연속', '투사체', '빠른 무기', '짧은 사거리'], flavor: '손이 멈추면 낫도 멈춥니다.',
    roblox: '서버가 접수한 기본 공격 수를 세고 조준 방향 부채꼴 셋을 짧은 직선으로 판정한다. 추가 모션 없이 연출만 붙인다.',
  },
  {
    id: 'C_BLADE_SPIRIT', school: 'blade', kind: 'auto', name: '수확꾼의 혼', maxRank: 3, weight: 9,
    desc: '적 {killN}마리를 쓰러뜨릴 때마다 칼 혼 하나가 {lifeSec} 동안 곁에서 싸웁니다({gapSec}마다 한 번, 최대 {capN}자루). 한 번 벨 때 무기 피해의 {dmg}를 줍니다.',
    vals: { killN: 6, lifeSec: 9, gapSec: 3, capN: 2, dmg: [0.15, 0.21, 0.29, 0.33, 0.38] },
    triggers: [{ on: 'kill', nth: 6, cooldown: 3, do: [{ k: 'summon', unit: 'spirit_blade', count: 1, life: 9, max: 2, hit: { mul: [0.15, 0.21, 0.29, 0.33, 0.38], tags: ['summon'] } }] }],
    tags: ['처치', '소환', '넓은 무기'], flavor: '품삯은 이미 받았답니다. 오래전에요.',
    roblox: '서버는 영웅 곁 고정 위치에서 0.8초 간격 단일 판정만 하고 칼 모형은 클라이언트가 띄운다. 새 캐릭터 모션은 없다.',
  },
  {
    id: 'C_BLADE_COUNTER', school: 'blade', kind: 'auto', name: '흘려 베기', maxRank: 3, weight: 9,
    desc: '완벽 구르기에 성공하면 {durSec} 동안 치명 확률이 {crit} 오릅니다. 그사이 첫 기본 공격은 앞쪽 {reachN}스터드를 크게 되받아 베어 무기 피해의 {dmg}를 더 줍니다.',
    vals: { durSec: 2, crit: [0.15, 0.2, 0.25, 0.28, 0.3], reachN: 8, dmg: [1.7, 2.45, 3.2, 3.7, 4.2] },
    triggers: [
      {
        on: 'perfectEvade',
        do: [
          { k: 'buff', buff: { id: 'blade_counter', name: '엇박', duration: 2, mods: [{ stat: 'critChance', kind: 'flat', value: [0.15, 0.2, 0.25, 0.28, 0.3] }] } },
          { k: 'buff', buff: { id: 'blade_counter_ready', name: '되받을 틈', duration: 2 } },
        ],
      },
      { on: 'basicUse', if: [{ c: 'hasBuff', id: 'blade_counter_ready' }], do: [{ k: 'consume', id: 'blade_counter_ready', do: [{ k: 'arc', range: 8, angleDeg: 200, max: 10, hit: { mul: [1.7, 2.45, 3.2, 3.7, 4.2], stun: 8, knock: 1, tags: ['proc', 'area'] }, vfx: 'slash_ring' }] }] },
    ],
    tags: ['구르기', '기본', '반격', '치명', '느린 무기'], flavor: '빗나간 쪽이 먼저 놀랍니다.',
    roblox: '서버가 완벽 구르기를 확정하고 강화 시간 안의 첫 기본 공격에 강화를 지우며 부채꼴 하나를 더 판정한다. 무기 그래프 Dodge 뒤 A 첫 타를 그대로 쓴다.',
  },

  /* 변형 */
  {
    id: 'C_BLADE_FINISH', school: 'blade', kind: 'boon', name: '끝단 베기', maxRank: 3, weight: 10,
    desc: '기본 연속기의 마지막 타를 휘두르면 앞으로 {reachN}스터드 뻗는 칼날 물결이 일어나 무기 피해의 {dmg}를 줍니다.',
    vals: { reachN: 14, dmg: [0.9, 1.3, 1.7, 2, 2.25] },
    moves: [{ move: 'basic', onFinisher: [{ k: 'wave', length: 14, width: 4.5, speed: 34, hit: { mul: [0.9, 1.3, 1.7, 2, 2.25], tags: ['proc', 'area'] }, vfx: 'blade_wave' }] }],
    tags: ['기본', '연속', '마무리', '짧은 연속기'], flavor: '끝까지 그은 선만이 밭의 경계가 됩니다.',
    roblox: '서버가 연속기 마지막 타 시각에 전진 상자를 두세 단계로 판정한다. 무기 그래프 A의 마지막 타를 그대로 쓴다.',
  },
  {
    id: 'C_BLADE_WALK', school: 'blade', kind: 'boon', name: '걸음 베기', maxRank: 3, weight: 12,
    desc: '기본 공격을 휘두를 때마다 조준한 쪽으로 {stepN}스터드 더 내딛고, 기본 공격 피해가 {dmg} 곱으로 늘어납니다. 연속기의 마지막 타를 휘두르면 구르기 재사용이 {cutSec} 줄고 {durSec} 동안 이동 속도가 {move} 오릅니다.',
    vals: { stepN: 1.5, dmg: [0.08, 0.12, 0.16, 0.18, 0.2], cutSec: [0.5, 0.65, 0.8, 0.9, 1], durSec: 1.5, move: [0.15, 0.2, 0.25, 0.28, 0.3] },
    mods: [{ stat: 'basicDmg', kind: 'more', value: [0.08, 0.12, 0.16, 0.18, 0.2] }],
    moves: [{
      move: 'basic',
      onUse: [{ k: 'dash', toward: 'aim', distance: 1.5, speed: 12, width: 1 }],
      onFinisher: [
        { k: 'cooldown', which: 'evade', seconds: [0.5, 0.65, 0.8, 0.9, 1] },
        { k: 'buff', buff: { id: 'blade_walk', name: '걸음', duration: 1.5, mods: [{ stat: 'moveSpeed', kind: 'inc', value: [0.15, 0.2, 0.25, 0.28, 0.3] }] } },
      ],
    }],
    tags: ['기본', '연속', '이동', '구르기', '짧은 사거리'], flavor: '발이 칼보다 한 뼘 먼저 갑니다.',
    roblox: '서버가 그 타격의 전진 허용 거리를 1.5스터드 늘리고 타격 시각 뒤에는 발을 멈춘다. 무기 그래프 A·B의 전신 동작을 그대로 쓰며 공격 중 걷기는 없다.',
  },
  {
    id: 'C_BLADE_DRAW', school: 'blade', kind: 'boon', name: '구르고 긋기', maxRank: 3, weight: 10,
    desc: '구르기를 마치면 {durSec} 동안 치명 확률이 {crit} 오릅니다. 그사이 첫 기본 공격은 조준한 쪽으로 {reachN}스터드 파고들며 지나간 적에게 무기 피해의 {dmg}를 더 줍니다({gapSec}마다 한 번).',
    vals: { durSec: 1.2, crit: 0.2, reachN: 5, dmg: [0.8, 1.15, 1.5, 1.75, 2], gapSec: 1.2 },
    triggers: [
      {
        on: 'evadeEnd', cooldown: 1.2,
        do: [
          { k: 'buff', buff: { id: 'blade_draw', name: '뽑은 날', duration: 1.2, mods: [{ stat: 'critChance', kind: 'flat', value: 0.2 }] } },
          { k: 'buff', buff: { id: 'blade_draw_ready', name: '파고들 틈', duration: 1.2 } },
        ],
      },
      { on: 'basicUse', if: [{ c: 'hasBuff', id: 'blade_draw_ready' }], do: [{ k: 'consume', id: 'blade_draw_ready', do: [{ k: 'dash', toward: 'aim', distance: 5, speed: 48, width: 3, hit: { mul: [0.8, 1.15, 1.5, 1.75, 2], tags: ['proc', 'evade'] }, vfx: 'slash_trail' }] }] },
    ],
    tags: ['구르기', '기본', '돌진', '치명', '짧은 사거리'], flavor: '물러난 것이 아닙니다. 줄을 맞춘 것입니다.',
    roblox: '서버가 구르기 끝 시각을 기록해 첫 공격의 짧은 전진을 허용하고 경로를 판정한다. Dodge에서 A 첫 타로 바로 잇는다.',
  },
  {
    id: 'C_BLADE_CULL', school: 'blade', kind: 'boon', name: '솎아 내기', maxRank: 3, weight: 12,
    desc: '강공격 피해가 {dmg} 곱으로 늘어납니다. 강공격으로 쓰러뜨리면 강공격 재사용이 {heavySec}, 궁극 재사용이 {ultSec} 줄고 {durSec} 동안 공격 속도가 {speed} 오릅니다({gapSec}마다 한 번).',
    vals: { dmg: [0.1, 0.16, 0.22, 0.25, 0.28], heavySec: 1.2, ultSec: 1.5, durSec: 3, speed: [0.12, 0.16, 0.2, 0.22, 0.24], gapSec: 0.4 },
    mods: [{ stat: 'heavyDmg', kind: 'more', value: [0.1, 0.16, 0.22, 0.25, 0.28] }],
    triggers: [{
      on: 'kill', cooldown: 0.4, if: [{ c: 'tag', tag: 'heavy' }],
      do: [
        { k: 'cooldown', which: 'heavy', seconds: 1.2 },
        { k: 'cooldown', which: 'ultimate', seconds: 1.5 },
        { k: 'buff', buff: { id: 'blade_cull', name: '솎는 손', duration: 3, mods: [{ stat: 'attackSpeed', kind: 'inc', value: [0.12, 0.16, 0.2, 0.22, 0.24] }] } },
      ],
    }],
    tags: ['강공격', '마무리', '처치', '궁극', '느린 무기'], flavor: '약한 싹부터 뽑는 것이 농사의 예의입니다.',
    roblox: '서버가 강공격 처치를 확정하고 재사용을 줄인다. 무기 그래프 H를 그대로 쓰고 재생 배속만 바꾼다.',
  },
  {
    id: 'C_BLADE_WHIRL', school: 'blade', kind: 'boon', name: '바늘 회오리', maxRank: 3, weight: 11,
    desc: '휠윈드 범위가 {shrink} 줄지만 {speed} 더 빨리 베고 피해가 {dmg} 곱으로 늘어납니다. 휠윈드가 치명타로 {critN}번 맞을 때마다 기력을 {manaN} 되찾고 {durSec} 동안 바늘이 섭니다({gapSec}마다 한 번). 그사이 첫 강공격은 앞으로 {reachN}스터드를 꿰뚫어 무기 피해의 {needle}를 더 줍니다.',
    vals: { shrink: 0.12, speed: [0.12, 0.18, 0.25, 0.25, 0.25], dmg: [0.06, 0.12, 0.18, 0.22, 0.26], critN: 4, manaN: [3, 5, 7, 8, 9], durSec: 2.5, gapSec: 3, reachN: 12, needle: [1.5, 2.2, 2.85, 3.3, 3.75] },
    mods: [{ stat: 'whirlDmg', kind: 'more', value: [0.06, 0.12, 0.18, 0.22, 0.26] }],
    moves: [{ move: 'whirl', areaPct: -0.12, speedPct: [0.12, 0.18, 0.25, 0.25, 0.25] }],
    triggers: [
      { on: 'crit', nth: 4, cooldown: 3, if: [{ c: 'tag', tag: 'whirl' }], do: [{ k: 'mana', amount: [3, 5, 7, 8, 9] }, { k: 'buff', buff: { id: 'blade_needle', name: '선 바늘', duration: 2.5 } }] },
      { on: 'heavyUse', if: [{ c: 'hasBuff', id: 'blade_needle' }], do: [{ k: 'consume', id: 'blade_needle', do: [{ k: 'line', length: 12, width: 2.2, delay: 0.25, hit: { mul: [1.5, 2.2, 2.85, 3.3, 3.75], tags: ['proc', 'whirl', 'area'] }, vfx: 'thrustBig' }] }] },
    ],
    tags: ['휠윈드', '강공격', '치명', '기력', '검'], flavor: '넓게 도는 것은 바람개비도 합니다.',
    roblox: '서버가 휠윈드 판정 간격과 반경 값을 바꾸고 치명 수를 세어 다음 강공격에 긴 상자 하나를 더 판정한다. Whirlwind 배속을 올리고 H로 잇는다.',
  },

  /* 성장 */
  {
    id: 'C_BLADE_EDGE', school: 'blade', kind: 'growth', name: '칼끝 이슬', maxRank: 5, weight: 8,
    desc: '치명 확률이 {crit} 오릅니다. 치명타가 나면 기력을 {manaN} 얻습니다({gapSec}마다 한 번).',
    vals: { crit: [0.035, 0.07, 0.105, 0.14, 0.175, 0.2, 0.22], manaN: 1, gapSec: 0.5 },
    mods: [{ stat: 'critChance', kind: 'flat', value: [0.035, 0.07, 0.105, 0.14, 0.175, 0.2, 0.22] }],
    triggers: [{ on: 'crit', cooldown: 0.5, do: [{ k: 'mana', amount: 1 }] }],
    tags: ['능력치', '치명', '기력'], flavor: '새벽에 맺혀, 저녁에 잘립니다.',
    roblox: '서버 전투 능력치에 치명 확률을 더하고 치명 적중 때 기력을 준다. 모션 없음.',
  },
  {
    id: 'C_BLADE_TEMPO', school: 'blade', kind: 'growth', name: '잰 손놀림', maxRank: 5, weight: 8,
    desc: '공격 속도가 {speed} 오르고 기본 공격 피해가 {dmg} 곱으로 늘어납니다.',
    vals: { speed: [0.04, 0.08, 0.12, 0.16, 0.2, 0.225, 0.25], dmg: [0.03, 0.06, 0.09, 0.12, 0.15, 0.17, 0.19] },
    mods: [
      { stat: 'attackSpeed', kind: 'inc', value: [0.04, 0.08, 0.12, 0.16, 0.2, 0.225, 0.25] },
      { stat: 'basicDmg', kind: 'more', value: [0.03, 0.06, 0.09, 0.12, 0.15, 0.17, 0.19] },
    ],
    tags: ['능력치', '기본', '속도', '느린 무기'], flavor: '수확철의 손은 세 개쯤 되어 보입니다.',
    roblox: '서버가 공격 간격과 무기 그래프 A·H 재생 배속을 함께 바꾸고 기본 공격 피해에 곱한다.',
  },
  {
    id: 'C_BLADE_DEEP', school: 'blade', kind: 'growth', name: '깊은 칼집', maxRank: 5, weight: 8,
    desc: '치명타 피해가 {crit} 오르고, 생명력이 35% 이하인 적에게 주는 피해가 {low} 곱으로 늘어납니다.',
    vals: { crit: [0.12, 0.24, 0.36, 0.48, 0.6, 0.68, 0.76], low: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.31] },
    mods: [
      { stat: 'critDamage', kind: 'flat', value: [0.12, 0.24, 0.36, 0.48, 0.6, 0.68, 0.76] },
      { stat: 'vsLow', kind: 'more', value: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.31] },
    ],
    tags: ['능력치', '치명', '마무리'], flavor: '껍질 너머에 단맛이 있습니다.',
    roblox: '서버 피해 식의 치명 배율과 낮은 생명 조건의 곱에 반영한다. 모션 없음.',
  },
];
