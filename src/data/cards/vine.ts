// 덩굴 계열 카드 13장. 독·소환을 키우고 회복·속박으로 버틴다. 4번째 값부터는 장신구의 계열 등급 몫이다(성장은 6번째부터).
import type { CardDef } from '@/core/contracts';

export const VINE_CARDS: CardDef[] = [
  /* ── 기술 ── */
  {
    id: 'C_VINE_THICKET', school: 'vine', kind: 'skill', name: '가시 텃밭', maxRank: 3, weight: 10,
    desc: '조준한 자리에 반경 {rangeN}스터드의 텃밭을 {durSec} 동안 일굽니다. 시작할 때 안에 있는 적을 {rootSec} 속박하고, {tickSec}마다 무기 피해의 {dmg} 독 피해와 {poisonSec}의 중독(초당 {venom})을 줍니다. 안에 있는 아군은 {tickSec}마다 최대 생명력의 {heal}를 회복합니다.',
    vals: { rangeN: [6.5, 7, 7.5, 7.9, 8.2], durSec: 5, rootSec: 1, tickSec: 0.5, dmg: [0.48, 0.62, 0.8, 0.93, 1.05], poisonSec: 2, venom: [0.12, 0.17, 0.24, 0.29, 0.34], heal: [0.006, 0.008, 0.01, 0.011, 0.013] },
    ability: {
      cooldown: [9.5, 9, 8.5, 8.2, 7.8], mana: 22, lock: 0.25,
      effects: [
        { k: 'status', at: 'aim', radius: [6.5, 7, 7.5, 7.9, 8.2], apply: [{ id: 'root', duration: 1 }] },
        { k: 'zone', id: 'vine_thicket', at: 'aim', radius: [6.5, 7, 7.5, 7.9, 8.2], duration: 5, tick: 0.5, hit: { mul: [0.48, 0.62, 0.8, 0.93, 1.05], element: 'poison', tags: ['skill', 'area'], status: [{ id: 'poison', duration: 2, power: [0.12, 0.17, 0.24, 0.29, 0.34] }] }, healPct: [0.006, 0.008, 0.01, 0.011, 0.013], vfx: 'vine_thicket' },
      ],
      ai: { range: 12, minEnemies: 3 },
    },
    tags: ['기술', '장판', '중독', '회복'], flavor: '여기서부터는 제 밭입니다.',
    roblox: '서버 장판 1개(0.5초 주기 적·아군 원 판정)와 시작 속박 1회. 심는 모션은 H 앞 절반.',
  },
  {
    id: 'C_VINE_GOLEM', school: 'vine', kind: 'skill', name: '과육 골렘', maxRank: 3, weight: 10,
    desc: '과육 골렘을 {lifeSec} 동안 부릅니다(최대 {maxN}기). 골렘은 곁을 지키며 한 번 칠 때마다 무기 피해의 {dmg} 물리 피해를 주고 {knockN}스터드 밀어내며 기절을 {stunN} 쌓습니다.',
    vals: { lifeSec: [15, 16, 17, 17.5, 18], maxN: 1, dmg: [1.6, 2, 2.5, 2.9, 3.2], knockN: 1.5, stunN: 10 },
    ability: {
      cooldown: [22, 21, 20, 19.5, 19], mana: 24, lock: 0.3,
      effects: [{ k: 'summon', unit: 'golem', count: 1, life: [15, 16, 17, 17.5, 18], max: 1, hit: { mul: [1.6, 2, 2.5, 2.9, 3.2], element: 'physical', tags: ['summon'], stun: 10, knock: 1.5 } }],
      ai: { range: 20, minEnemies: 2 },
    },
    tags: ['기술', '소환', '기절', '버티기'], flavor: '으깬 것들이 편을 바꿨습니다.',
    roblox: '서버 소환 1기(단순 추적, 1.5초 주기 근접 판정). 새 모형 1개와 걷기·내려치기 새 모션 2개가 필요하다. 시전은 H 앞 절반.',
  },
  /* ── 자동·반응 ── */
  {
    id: 'C_VINE_TENDRIL', school: 'vine', kind: 'auto', name: '덩굴손 일손', maxRank: 3, weight: 10,
    desc: '적을 {killN}번 처치할 때마다 덩굴손 하나가 {lifeSec} 동안 돋아납니다(최대 {maxN}기). 덩굴손은 무기 피해의 {dmg} 독 피해로 후려칩니다.',
    vals: { killN: 5, lifeSec: 8, maxN: [2, 3, 3, 4, 4], dmg: [0.2, 0.22, 0.26, 0.29, 0.32] },
    triggers: [
      { on: 'kill', nth: 5, do: [{ k: 'summon', unit: 'vineling', count: 1, life: 8, max: [2, 3, 3, 4, 4], hit: { mul: [0.2, 0.22, 0.26, 0.29, 0.32], element: 'poison', tags: ['summon'] } }] },
    ],
    tags: ['소환', '처치'], flavor: '터진 자리에는 꼭 뭔가 자랍니다.',
    roblox: '서버 소환 최대 4기, 1.1초 주기 근접 판정. 덩굴 모형 1개와 후려치기 새 모션 1개.',
  },
  {
    id: 'C_VINE_SPROUT', school: 'vine', kind: 'auto', name: '상처의 새순', maxRank: 3, weight: 9,
    desc: '피해를 받으면 반경 {rangeN}스터드 안의 적을 {rootSec} 속박하고 발밑에 같은 크기의 새순이 {durSec} 동안 돋습니다. 새순 안의 아군은 {tickSec}마다 최대 생명력의 {heal}를 회복합니다. {waitSec}마다 한 번 일어납니다.',
    vals: { rangeN: 5, rootSec: 1, durSec: 4, tickSec: 0.5, heal: [0.008, 0.011, 0.014, 0.016, 0.018], waitSec: [9, 8, 7, 6, 6] },
    triggers: [
      { on: 'hurt', cooldown: [9, 8, 7, 6, 6], do: [
        { k: 'status', at: 'self', radius: 5, apply: [{ id: 'root', duration: 1 }] },
        { k: 'zone', id: 'vine_sprout', at: 'self', radius: 5, duration: 4, tick: 0.5, healPct: [0.008, 0.011, 0.014, 0.016, 0.018], vfx: 'vine_sprout' },
      ] },
    ],
    tags: ['생존', '회복', '속박'], flavor: '아픈 자리가 제일 먼저 푸릅니다.',
    roblox: '서버 피격 확정 뒤 속박 원 판정 1회와 회복 장판 1개(0.5초 주기). 모션은 React.',
  },
  {
    id: 'C_VINE_SPORE', school: 'vine', kind: 'auto', name: '포자 무덤', maxRank: 3, weight: 10,
    desc: '중독된 적이 쓰러지면 그 자리에 반경 {rangeN}스터드의 포자가 {durSec} 동안 남아 {tickSec}마다 무기 피해의 {dmg} 독 피해와 {poisonSec}의 중독(초당 {venom})을 줍니다. {waitSec}마다 한 번 피어납니다.',
    vals: { rangeN: [4.5, 5, 5.5, 5.9, 6.2], durSec: 3, tickSec: 0.5, dmg: [0.08, 0.11, 0.15, 0.18, 0.21], poisonSec: 2, venom: [0.06, 0.08, 0.11, 0.13, 0.15], waitSec: 2 },
    triggers: [
      { on: 'kill', cooldown: 2, if: [{ c: 'targetHas', status: 'poison' }], do: [{ k: 'zone', id: 'vine_spore', at: 'killSpot', radius: [4.5, 5, 5.5, 5.9, 6.2], duration: 3, tick: 0.5, max: 2, hit: { mul: [0.08, 0.11, 0.15, 0.18, 0.21], element: 'poison', tags: ['proc', 'area'], status: [{ id: 'poison', duration: 2, power: [0.06, 0.08, 0.11, 0.13, 0.15] }] }, vfx: 'vine_spore' }] },
    ],
    tags: ['처치', '중독', '장판'], flavor: '썩는 것도 농사의 일부입니다.',
    roblox: '서버 처치 좌표에 장판(동시 최대 2, 0.5초 주기). 포자 연기는 클라이언트 연출.',
  },
  /* ── 변형 ── */
  {
    id: 'C_VINE_LEECH', school: 'vine', kind: 'boon', name: '빨아먹는 덩굴', maxRank: 3, weight: 12,
    desc: '기본 공격이 {poisonSec}의 중독(초당 무기 피해의 {venom})을 줍니다. 중독된 적을 기본 공격으로 때리면 최대 생명력의 {heal}를 회복합니다({gapSec}마다 한 번). 연속기의 마지막 타를 휘두르면 반경 {rangeN}스터드 안의 적이 더 짙은 중독(초당 {thick}, {poisonSec})에 빠집니다.',
    vals: { poisonSec: 3, venom: [0.1, 0.14, 0.19, 0.22, 0.26], heal: [0.005, 0.007, 0.009, 0.01, 0.012], gapSec: 0.4, rangeN: [6, 7, 8, 8.5, 9], thick: [0.16, 0.21, 0.28, 0.33, 0.38] },
    moves: [{ move: 'basic', status: [{ id: 'poison', duration: 3, power: [0.1, 0.14, 0.19, 0.22, 0.26] }], onFinisher: [{ k: 'status', at: 'self', radius: [6, 7, 8, 8.5, 9], apply: [{ id: 'poison', duration: 3, power: [0.16, 0.21, 0.28, 0.33, 0.38] }] }] }],
    triggers: [
      { on: 'basicHit', cooldown: 0.4, if: [{ c: 'targetHas', status: 'poison' }], do: [{ k: 'heal', pctLife: [0.005, 0.007, 0.009, 0.01, 0.012] }] },
    ],
    tags: ['기본', '마무리', '중독', '회복'], flavor: '남의 과즙으로 제 열매를 키웁니다.',
    roblox: '서버 기본 공격 명중에서 중독 부여와 회복(0.4초 간격). 마지막 타 시각에 원 범위 중독 1회. 모션 A/B.',
  },
  {
    id: 'C_VINE_GRASP', school: 'vine', kind: 'boon', name: '움켜쥐는 뿌리', maxRank: 3, weight: 12,
    desc: '강공격을 쓰면 조준한 자리의 반경 {rangeN}스터드 안에 있는 적을 {pullN}스터드 끌어모읍니다. 강공격에 맞은 적은 {rootSec} 속박되고, 강공격 피해가 {dmg} 늘어납니다.',
    vals: { rangeN: [7, 8, 9, 9.5, 10], pullN: [5, 6, 7, 8, 8], rootSec: [0.9, 1.1, 1.3, 1.44, 1.58], dmg: [0.15, 0.22, 0.3, 0.36, 0.41] },
    moves: [{ move: 'heavy', damagePct: [0.15, 0.22, 0.3, 0.36, 0.41], status: [{ id: 'root', duration: [0.9, 1.1, 1.3, 1.44, 1.58] }], onUse: [{ k: 'pull', at: 'aim', radius: [7, 8, 9, 9.5, 10], strength: [5, 6, 7, 8, 8] }] }],
    tags: ['강공격', '끌기', '속박'], flavor: '도망은 뿌리가 없는 것들의 버릇입니다.',
    roblox: '서버가 강공격 승인 시 조준점 원 안의 일반 적을 당기고 명중한 적에게 속박을 건다. 모션 H.',
  },
  {
    id: 'C_VINE_MULCH', school: 'vine', kind: 'boon', name: '거름 돌리기', maxRank: 3, weight: 12,
    desc: '휠윈드 기력 소모가 {mana} 줄고 {poisonSec}의 중독(초당 무기 피해의 {venom})을 줍니다. 반경 {rangeN}스터드 안에 적이 {nearN}명 이상이면 휠윈드가 {tickN}번 돌 때마다 최대 생명력의 {heal}를 회복합니다.',
    vals: { mana: [0.15, 0.22, 0.3, 0.36, 0.41], poisonSec: 2, venom: [0.1, 0.14, 0.19, 0.23, 0.26], rangeN: 7, nearN: 3, tickN: 2, heal: [0.01, 0.013, 0.016, 0.018, 0.02] },
    moves: [{ move: 'whirl', manaPct: [-0.15, -0.22, -0.3, -0.36, -0.41], status: [{ id: 'poison', duration: 2, power: [0.1, 0.14, 0.19, 0.23, 0.26] }] }],
    triggers: [
      { on: 'whirlTick', nth: 2, if: [{ c: 'enemiesNear', radius: 7, atLeast: 3 }], do: [{ k: 'heal', pctLife: [0.01, 0.013, 0.016, 0.018, 0.02] }] },
    ],
    tags: ['휠윈드', '회복', '중독'], flavor: '잘 섞어야 잘 자랍니다.',
    roblox: '서버 휠윈드 주기에서 둘레 적 수를 세어 회복을 확정한다. 모션 Whirlwind.',
  },
  {
    id: 'C_VINE_SEEDMINE', school: 'vine', kind: 'boon', name: '밟는 씨앗', maxRank: 3, weight: 12,
    desc: '구르기를 시작한 자리에 씨앗을 {seedN}개 남깁니다({gapSec}마다 한 번). 씨앗은 {armSec} 뒤부터 {lifeSec} 동안 기다리다 적이 {stepN}스터드 안으로 밟으면 터져 반경 {rangeN}스터드에 무기 피해의 {dmg} 독 피해를 주고 {rootSec} 속박합니다.',
    vals: { seedN: 1, armSec: 0.5, lifeSec: 7, stepN: 2.4, rangeN: 4, dmg: [1, 1.35, 1.9, 2.29, 2.67], rootSec: [0.8, 1, 1.2, 1.34, 1.48], gapSec: 1.8 },
    triggers: [
      { on: 'evade', cooldown: 1.8, do: [{ k: 'trap', count: 1, radius: 4, trigger: 2.4, arm: 0.5, life: 7, spread: 0, hit: { mul: [1, 1.35, 1.9, 2.29, 2.67], element: 'poison', tags: ['proc', 'area', 'evade'], status: [{ id: 'root', duration: [0.8, 1, 1.2, 1.34, 1.48] }] }, vfx: 'vine_seed' }] },
    ],
    tags: ['구르기', '덫', '속박'], flavor: '심은 대로 밟을 것입니다.',
    roblox: '서버가 구르기 시작 좌표에 덫(1.8초에 하나, 수명 7초, 한 사람 동시 최대 8)을 두고 0.1초 주기로 접촉을 확인한다. 모션 Dodge.',
  },
  {
    id: 'C_VINE_BELL', school: 'vine', kind: 'boon', name: '수확 종', maxRank: 3, weight: 10, minWave: 2,
    desc: '웨이브가 시작되면 불빛 정령 {startN}기가 {lifeSec} 동안 함께합니다. 정령은 무기 피해의 {dmg} 독 피해를 쏩니다(최대 {maxN}기). 강공격을 맞히면 {cmdSec} 동안 모든 소환물 피해가 {cmd} 늘어납니다. 궁극을 쓰면 정령 {ultN}기를 {ultSec} 동안 더 부르고 아군 모두 최대 생명력의 {heal}를 회복합니다.',
    vals: { startN: 1, lifeSec: 25, dmg: [0.2, 0.28, 0.38, 0.45, 0.52], maxN: 3, cmdSec: 3, cmd: [0.35, 0.45, 0.6, 0.71, 0.81], ultN: 2, ultSec: 12, heal: [0.08, 0.1, 0.12, 0.13, 0.15] },
    triggers: [
      { on: 'waveStart', do: [{ k: 'summon', unit: 'sprite', count: 1, life: 25, max: 3, hit: { mul: [0.2, 0.28, 0.38, 0.45, 0.52], element: 'poison', tags: ['summon', 'projectile'] } }] },
      { on: 'heavyHit', do: [{ k: 'buff', buff: { id: 'vine_command', name: '수확 신호', duration: 3, mods: [{ stat: 'summonDmg', kind: 'inc', value: [0.35, 0.45, 0.6, 0.71, 0.81] }] } }] },
      { on: 'ultimateUse', do: [
        { k: 'summon', unit: 'sprite', count: 2, life: 12, max: 3, hit: { mul: [0.2, 0.28, 0.38, 0.45, 0.52], element: 'poison', tags: ['summon', 'projectile'] } },
        { k: 'heal', pctLife: [0.08, 0.1, 0.12, 0.13, 0.15], target: 'party' },
      ] },
    ],
    tags: ['소환', '강공격', '궁극'], flavor: '종이 울리면 일하러 나옵니다. 모두가요.',
    roblox: '서버 소환 최대 3기(1초 주기 단일 대상 판정)와 소환물 피해 버프. 정령은 작은 빛 파트, 강공격 모션 H.',
  },
  /* ── 성장 ── */
  {
    id: 'C_VINE_COMPOST', school: 'vine', kind: 'growth', name: '독 거름', maxRank: 5, weight: 8,
    desc: '독 피해가 {venom} 곱으로 늘어납니다. 중독된 적이 쓰러지면 기력을 {manaN} 얻습니다({gapSec}마다 한 번).', vals: { venom: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38], manaN: 1, gapSec: 0.5 },
    mods: [{ stat: 'poisonDmg', kind: 'more', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38] }],
    triggers: [{ on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'poison' }], do: [{ k: 'mana', amount: 1 }] }],
    tags: ['능력치', '독', '기력'], flavor: '냄새만큼은 확실합니다.',
    roblox: '서버 피해 식의 독 피해에 곱하고 중독 대상 처치에 기력을 준다. 모션 없음.',
  },
  {
    id: 'C_VINE_TRUNK', school: 'vine', kind: 'growth', name: '굵은 밑동', maxRank: 5, weight: 6,
    desc: '최대 생명력이 {life}, 회복량이 {heal} 늘어납니다.', vals: { life: [0.06, 0.12, 0.18, 0.24, 0.3, 0.345, 0.39], heal: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.32] },
    mods: [{ stat: 'lifePct', kind: 'inc', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.345, 0.39] }, { stat: 'healPower', kind: 'inc', value: [0.05, 0.1, 0.15, 0.2, 0.25, 0.28, 0.32] }],
    tags: ['능력치', '생명력', '회복'], flavor: '뽑히지 않는 것이 이깁니다.',
    roblox: '서버 최대 생명력과 회복 배율에 반영하고 현재 생명력 비율을 유지한다. 모션 변화 없음.',
  },
  {
    id: 'C_VINE_KEEPER', school: 'vine', kind: 'growth', name: '텃밭지기', maxRank: 5, weight: 8,
    desc: '소환물 피해가 {pet}, 지속 피해가 {dot} 늘어납니다.', vals: { pet: [0.12, 0.24, 0.36, 0.48, 0.6, 0.69, 0.78], dot: [0.06, 0.12, 0.18, 0.24, 0.3, 0.345, 0.39] },
    mods: [{ stat: 'summonDmg', kind: 'inc', value: [0.12, 0.24, 0.36, 0.48, 0.6, 0.69, 0.78] }, { stat: 'statusDmg', kind: 'inc', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.345, 0.39] }],
    tags: ['능력치', '소환', '중독'], flavor: '물 한 바가지에 사흘을 일합니다.',
    roblox: '서버가 소환물과 지속 피해 계산에 배율을 곱한다. 모션 변화 없음.',
  },
];
