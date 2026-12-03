// 화염 계열 카드 13장. 동사: 태우며 밀어붙인다(불길 장판·화상 확산·밀치기). 4번째 값부터는 장신구의 계열 등급 몫이다(성장은 6번째부터).
import type { CardDef, Effect } from '@/core/contracts';

// 피해와 막기가 같은 반응을 쓴다.
const RETORT: readonly Effect[] = [
  { k: 'circle', at: 'self', radius: 5.5, hit: { mul: [0.9, 1.3, 1.7, 2, 2.25], element: 'fire', knock: 3, tags: ['proc', 'area'] }, vfx: 'fire_nova' },
  { k: 'buff', buff: { id: 'fire_retort', name: '덴 껍질', duration: 2, mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.1 }] } },
];

// 기술·궁극·강공격이 같은 강화를 켠다.
const FERVOR: readonly Effect[] = [{
  k: 'buff', buff: {
    id: 'fire_fervor', name: '기세', duration: 3,
    moves: [{ move: 'basic', onUse: [{ k: 'wave', length: 9, width: 3, speed: 26, hit: { mul: [0.28, 0.4, 0.53, 0.62, 0.7], element: 'fire', tags: ['proc', 'area'] }, vfx: 'fire_wave' }] }],
  },
}];

export const FIRE_CARDS: CardDef[] = [
  /* 기술 */
  {
    id: 'C_FIRE_FURROW', school: 'fire', kind: 'skill', name: '불이랑', maxRank: 3, weight: 10,
    desc: '앞으로 {reachN}스터드까지 불 물결을 밀어 보내 무기 피해의 {dmg}를 주고 밀어내며 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다. 조준한 곳 반경 {rangeN}스터드는 {durSec} 동안 타올라 {tickSec}마다 {zone}의 피해를 줍니다.',
    vals: { reachN: 15, rangeN: 4.5, dmg: [1.5, 2.2, 2.85, 3.3, 3.75], blazeSec: 3, heat: [0.3, 0.4, 0.5, 0.57, 0.63], durSec: 4, tickSec: 0.5, zone: [0.2, 0.29, 0.38, 0.44, 0.5] },
    ability: {
      cooldown: 6, mana: 18, lock: 0.35, ai: { range: 11, minEnemies: 2 },
      effects: [
        { k: 'wave', length: 15, width: 5, speed: 24, hit: { mul: [1.5, 2.2, 2.85, 3.3, 3.75], element: 'fire', knock: 2.5, tags: ['skill', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: [0.3, 0.4, 0.5, 0.57, 0.63] }] }, vfx: 'fire_wave' },
        { k: 'zone', id: 'fire_furrow', at: 'aim', radius: 4.5, duration: 4, tick: 0.5, hit: { mul: [0.2, 0.29, 0.38, 0.44, 0.5], element: 'fire', tags: ['skill', 'area'] }, vfx: 'fire_ground' },
      ],
    },
    tags: ['기술', '장판', '화상', '밀치기', '모든 무기'], flavor: '재는 거름이 됩니다. 순서가 조금 바뀌었을 뿐.',
    roblox: '서버가 전진 상자를 세 단계로, 조준 지점 장판을 0.5초마다 판정한다. 무기 그래프 H의 내려치기 구간을 쓴다.',
  },
  {
    id: 'C_FIRE_KILN', school: 'fire', kind: 'skill', name: '가마 숨결', maxRank: 3, weight: 10,
    desc: '{durSec} 동안 앞으로 {reachN}스터드 불길을 내뿜어 {tickSec}마다 무기 피해의 {dmg}를 주고 조금씩 밀어냅니다. 맞은 적은 {blazeSec} 동안 초당 {heat}의 화상을 입습니다.',
    vals: { reachN: 9, durSec: 1.5, tickSec: 0.25, dmg: [0.6, 0.87, 1.14, 1.3, 1.5], blazeSec: 3, heat: 0.3 },
    ability: {
      cooldown: 6, mana: 20, lock: 0.2, ai: { range: 8, minEnemies: 1 },
      effects: [{ k: 'beam', length: 9, width: 4, duration: 1.5, tick: 0.25, turnDeg: 90, hit: { mul: [0.6, 0.87, 1.14, 1.3, 1.5], element: 'fire', knock: 0.5, tags: ['skill', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }] }, vfx: 'fire_breath' }],
    },
    tags: ['기술', '화상', '밀치기', '짧은 사거리'], flavor: '도공은 겉이 익는 소리를 듣습니다.',
    roblox: '서버가 0.25초마다 앞쪽 상자를 여섯 번 판정하고 방향 회전 속도를 제한한다. 검을 내미는 상체 유지 모션 하나가 새로 필요하다.',
  },

  /* 자동·반응 */
  {
    id: 'C_FIRE_HEARTH', school: 'fire', kind: 'auto', name: '화덕의 심장', maxRank: 3, weight: 10,
    desc: '반경 {rangeN}스터드 안에 적이 {nearN}마리 이상이면 {everySec}마다 그 둘레에 불길이 터져 무기 피해의 {dmg}를 주고 밀어냅니다. {chance} 확률로 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다.',
    vals: { rangeN: 6, nearN: 3, everySec: 3, dmg: [0.8, 1.15, 1.5, 1.75, 2], chance: 0.5, blazeSec: 3, heat: 0.3 },
    triggers: [{
      on: 'interval', every: 3, if: [{ c: 'enemiesNear', radius: 6, atLeast: 3 }],
      do: [{ k: 'circle', at: 'self', radius: 6, hit: { mul: [0.8, 1.15, 1.5, 1.75, 2], element: 'fire', knock: 2, tags: ['proc', 'area'], status: [{ id: 'burn', chance: 0.5, duration: 3, power: 0.3 }] }, vfx: 'fire_nova' }],
    }],
    tags: ['주기', '포위', '화상', '밀치기', '짧은 사거리'], flavor: '추운 날 모여드는 이유가 있습니다.',
    roblox: '서버가 3초마다 둘레의 적 수를 세어 원형을 판정한다. 추가 모션 없음.',
  },
  {
    id: 'C_FIRE_SPREAD', school: 'fire', kind: 'auto', name: '옮겨붙기', maxRank: 3, weight: 11,
    desc: '불타던 적이 쓰러지면 반경 {rangeN}스터드의 적 {targetN}명까지 {durSec} 동안 초당 무기 피해 {heat}의 화상이 옮겨붙습니다({gapSec}마다 한 번).',
    vals: { rangeN: 5.5, targetN: 4, durSec: 3, heat: [0.35, 0.5, 0.65, 0.75, 0.85], gapSec: 0.3 },
    triggers: [{ on: 'kill', cooldown: 0.3, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'status', at: 'killSpot', radius: 5.5, max: 4, apply: [{ id: 'burn', chance: 1, duration: 3, power: [0.35, 0.5, 0.65, 0.75, 0.85] }] }] }],
    tags: ['처치', '화상', '확산', '빠른 무기'], flavor: '소문과 불은 가까운 쪽부터 번집니다.',
    roblox: '서버가 처치 지점 둘레에 화상을 건다. 불똥 연출만 보내고 모션은 없다.',
  },
  {
    id: 'C_FIRE_RETORT', school: 'fire', kind: 'auto', name: '덴 껍질', maxRank: 3, weight: 7,
    desc: '피해를 입거나 방패로 막으면 반경 {rangeN}스터드에 불길을 터뜨려 무기 피해의 {dmg}를 주고 크게 밀어냅니다. {durSec} 동안 받는 피해가 {guard} 줄어듭니다(피해와 막기 각각 {gapSec}마다 한 번).',
    vals: { rangeN: 5.5, dmg: [0.9, 1.3, 1.7, 2, 2.25], durSec: 2, guard: 0.1, gapSec: 2 },
    triggers: [{ on: 'hurt', cooldown: 2, do: RETORT }, { on: 'block', cooldown: 2, do: RETORT }],
    tags: ['반격', '막기', '밀치기', '생존', '한손 무기'], flavor: '손잡이가 어느 쪽인지 묻지 않은 잘못입니다.',
    roblox: '서버의 피해·막기 확정 뒤 원형을 판정한다. 무기 그래프 React를 쓴다.',
  },

  /* 변형 */
  {
    id: 'C_FIRE_HEAT', school: 'fire', kind: 'boon', name: '달아오른 날', maxRank: 3, weight: 12,
    desc: '기본 공격이 화염 피해로 바뀌고 피해가 {base} 곱으로 늘어나며, {chance} 확률로 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다. 휘둘러 맞힐 때마다 한 번, 화염 피해가 {dmg}씩 곱으로 늘어나 {stackN}번까지 쌓입니다. {durSec} 동안 맞히지 못하면 식습니다. 화염 타격은 빙결을 깹니다.',
    vals: { base: [0.14, 0.18, 0.22, 0.25, 0.28], chance: 0.12, blazeSec: 3, heat: 0.3, dmg: [0.02, 0.025, 0.03, 0.034, 0.038], stackN: 8, durSec: 1.8 },
    mods: [{ stat: 'basicDmg', kind: 'more', value: [0.14, 0.18, 0.22, 0.25, 0.28] }],
    moves: [{ move: 'basic', convert: 'fire', status: [{ id: 'burn', chance: 0.12, duration: 3, power: 0.3 }] }],
    triggers: [{ on: 'basicHit', cooldown: 0.25, do: [{ k: 'buff', buff: { id: 'fire_heat', name: '달굼', duration: 1.8, maxStacks: 8, mods: [{ stat: 'fireDmg', kind: 'more', value: [0.02, 0.025, 0.03, 0.034, 0.038] }] } }] }],
    tags: ['기본', '화상', '전환', '축적', '빠른 무기'], flavor: '식히는 법은 배운 적이 없습니다.',
    roblox: '서버가 기본 공격 원소를 바꾸고 휘두름마다 중첩을 하나 쌓는다. 무기 그래프 A에 날 색만 바꾼다.',
  },
  {
    id: 'C_FIRE_SLAM', school: 'fire', kind: 'boon', name: '땅 지피기', maxRank: 3, weight: 8,
    desc: '강공격이 {pushN}스터드 더 밀어냅니다. 강공격이나 궁극이 맞은 자리 반경 {rangeN}스터드에 불길이 {durSec} 동안 남아 {tickSec}마다 무기 피해의 {dmg}를 주고, {chance} 확률로 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다(강공격은 {heavySec}, 궁극은 {ultSec}마다 한 번).',
    vals: { pushN: 1.5, rangeN: 3.6, durSec: 3.5, tickSec: 0.5, dmg: [0.16, 0.23, 0.3, 0.35, 0.4], chance: 0.3, blazeSec: 3, heat: 0.3, heavySec: 1, ultSec: 3 },
    moves: [{ move: 'heavy', knockAdd: 1.5 }],
    triggers: [
      { on: 'heavyHit', cooldown: 1, do: [{ k: 'zone', id: 'fire_slam', at: 'target', radius: 3.6, duration: 3.5, tick: 0.5, max: 4, hit: { mul: [0.16, 0.23, 0.3, 0.35, 0.4], element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.3 }] }, vfx: 'fire_ground' }] },
      { on: 'ultimateHit', cooldown: 3, do: [{ k: 'zone', id: 'fire_slam_ult', at: 'target', radius: 3.6, duration: 3.5, tick: 0.5, max: 2, hit: { mul: [0.16, 0.23, 0.3, 0.35, 0.4], element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.3 }] }, vfx: 'fire_ground' }] },
    ],
    tags: ['강공격', '궁극', '장판', '화상', '밀치기', '둔기'], flavor: '구들장은 원래 두드려서 깝니다.',
    roblox: '서버가 첫 적중 지점에 장판을 두고 0.5초마다 판정한다. 무기 그래프 H를 쓴다.',
  },
  {
    id: 'C_FIRE_TRAIL', school: 'fire', kind: 'boon', name: '불씨 발자국', maxRank: 3, weight: 12,
    desc: '구르기를 시작한 자리와 멈춘 자리 반경 {rangeN}스터드에 불길이 {durSec} 동안 남습니다(각각 {gapSec}마다 한 번). 안의 적은 {tickSec}마다 무기 피해의 {dmg}를 받고, {chance} 확률로 {blazeSec} 동안 초당 {heat}의 화상을 입습니다.',
    vals: { rangeN: 2.8, durSec: 2.5, gapSec: 1.5, tickSec: 0.5, dmg: [0.14, 0.2, 0.27, 0.31, 0.35], chance: 0.3, blazeSec: 3, heat: 0.3 },
    triggers: [
      { on: 'evade', cooldown: 1.5, do: [{ k: 'zone', id: 'fire_trail', at: 'self', radius: 2.8, duration: 2.5, tick: 0.5, max: 4, hit: { mul: [0.14, 0.2, 0.27, 0.31, 0.35], element: 'fire', tags: ['proc', 'evade', 'area'], status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.3 }] }, vfx: 'fire_ground' }] },
      { on: 'evadeEnd', cooldown: 1.5, do: [{ k: 'zone', id: 'fire_trail', at: 'self', radius: 2.8, duration: 2.5, tick: 0.5, max: 4, hit: { mul: [0.14, 0.2, 0.27, 0.31, 0.35], element: 'fire', tags: ['proc', 'evade', 'area'], status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.3 }] }, vfx: 'fire_ground' }] },
    ],
    tags: ['구르기', '장판', '화상', '유인', '한손 무기'], flavor: '앉은 자리가 늘 따뜻합니다.',
    roblox: '서버가 구르기 시작·끝 좌표에 작은 장판을 하나씩 둔다. 한 사람에 넷까지, 넘으면 오래된 것부터 사라진다. 무기 그래프 Dodge만 쓴다.',
  },
  {
    id: 'C_FIRE_BELLOWS', school: 'fire', kind: 'boon', name: '풀무 회오리', maxRank: 3, weight: 10,
    desc: '휠윈드가 화염 피해로 바뀌고 피해가 {base} 곱으로 늘어나며 {pushN}스터드 더 밀어냅니다. 벨 때마다 풀무가 한 번씩 부풉니다({durSec} 유지). {tickN}번 부푼 뒤 구르면 모두 내뿜어, 구르기가 끝날 때 조준한 쪽으로 {reachN}스터드까지 불 물결이 나가 무기 피해의 {dmg}를 주고, 크게 밀어내며 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다.',
    vals: { base: [0.15, 0.2, 0.25, 0.28, 0.3], pushN: 0.5, tickN: 3, durSec: 1.5, reachN: 13, dmg: [1.1, 1.6, 2.1, 2.4, 2.75], blazeSec: 3, heat: 0.3 },
    mods: [{ stat: 'whirlDmg', kind: 'more', value: [0.15, 0.2, 0.25, 0.28, 0.3] }],
    moves: [{ move: 'whirl', convert: 'fire', knockAdd: 0.5 }],
    triggers: [
      { on: 'whirlTick', do: [{ k: 'buff', buff: { id: 'fire_bellows', name: '찬 풀무', duration: 1.5, maxStacks: 3 } }] },
      { on: 'evadeEnd', if: [{ c: 'hasBuff', id: 'fire_bellows', stacks: 3 }], do: [{ k: 'consume', id: 'fire_bellows', do: [{ k: 'wave', length: 13, width: 6, speed: 26, hit: { mul: [1.1, 1.6, 2.1, 2.4, 2.75], element: 'fire', knock: 3, tags: ['proc', 'whirl', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }] }, vfx: 'fire_wave' }] }] },
    ],
    tags: ['휠윈드', '구르기', '전환', '화상', '밀치기', '넓은 무기'], flavor: '바람을 넣으면 커지는 것은 빵만이 아닙니다.',
    roblox: '서버가 휠윈드 판정마다 중첩을 세고 셋이 찬 채 끝난 구르기에 전진 상자를 세 단계로 판정한다. Whirlwind에서 Dodge로 잇고 불 연출만 붙인다.',
  },
  {
    id: 'C_FIRE_FERVOR', school: 'fire', kind: 'boon', name: '불붙은 기세', maxRank: 3, weight: 11,
    desc: '전장 기술이나 궁극을 쓰면 {durSec} 동안 기본 공격마다 불 물결이 앞으로 나가 무기 피해의 {dmg}를 줍니다. 강공격도 {gapSec}마다 한 번 이 기세를 켭니다.',
    vals: { durSec: 3, dmg: [0.28, 0.4, 0.53, 0.62, 0.7], gapSec: 7 },
    triggers: [{ on: 'skillUse', do: FERVOR }, { on: 'ultimateUse', do: FERVOR }, { on: 'heavyUse', cooldown: 7, do: FERVOR }],
    tags: ['기본', '기술', '강공격', '궁극', '빠른 무기'], flavor: '한 번 붙은 불은 핑계가 필요 없습니다.',
    roblox: '서버가 강화 시간 동안 기본 공격 시작마다 전진 상자 하나를 판정한다. 무기 그래프 A만 쓴다.',
  },

  /* 성장 */
  {
    id: 'C_FIRE_COAL', school: 'fire', kind: 'growth', name: '참숯', maxRank: 5, weight: 7,
    desc: '화염 피해가 {dmg} 곱으로 늘어납니다. 불타던 적이 쓰러지면 기력을 {manaN} 얻습니다({gapSec}마다 한 번).',
    vals: { dmg: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38], manaN: 1, gapSec: 0.5 },
    mods: [{ stat: 'fireDmg', kind: 'more', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38] }],
    triggers: [{ on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'mana', amount: 1 }] }],
    tags: ['능력치', '화염', '기력'], flavor: '조용한 불이 오래갑니다.',
    roblox: '서버 피해 식의 화염 피해에 곱하고 화상 대상 처치에 기력을 준다. 모션 없음.',
  },
  {
    id: 'C_FIRE_KINDLE', school: 'fire', kind: 'growth', name: '마른 덤불', maxRank: 5, weight: 6,
    desc: '지속 피해가 {dot} 곱으로 늘고 지속 시간이 {lasting} 늘어납니다.',
    vals: { dot: [0.07, 0.14, 0.21, 0.28, 0.35, 0.39, 0.43], lasting: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.31] },
    mods: [
      { stat: 'statusDmg', kind: 'more', value: [0.07, 0.14, 0.21, 0.28, 0.35, 0.39, 0.43] },
      { stat: 'duration', kind: 'inc', value: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.31] },
    ],
    tags: ['능력치', '화상', '장판'], flavor: '물 주기를 깜빡한 보람이 있습니다.',
    roblox: '서버가 지속 피해에 곱하고 장판·상태·소환 지속 시간에 더한다. 모션 없음.',
  },
  {
    id: 'C_FIRE_CRUST', school: 'fire', kind: 'growth', name: '단단히 굽기', maxRank: 5, weight: 8,
    desc: '정예에게 주는 피해가 {elite} 곱으로 늘고 받는 피해가 {guard} 줄어듭니다.',
    vals: { elite: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38], guard: [0.015, 0.03, 0.045, 0.06, 0.075, 0.085, 0.095] },
    mods: [
      { stat: 'vsElite', kind: 'more', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38] },
      { stat: 'damageTaken', kind: 'inc', value: [-0.015, -0.03, -0.045, -0.06, -0.075, -0.085, -0.095] },
    ],
    tags: ['능력치', '정예', '생존'], flavor: '겉은 단단하고, 속은 아직 뜨겁습니다.',
    roblox: '서버 피해 식의 정예 조건에 곱하고 받는 피해에 더한다. 모션 없음.',
  },
];
