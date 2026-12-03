// 룬 24종(텃밭의 한 해를 적는 문자), 룬워드 24종, 룬 합성 규칙. 설계는 docs/05-runes.md.
import type { Modifier, RollMod, RuneDef, RunewordDef, StatId } from '@/core/contracts';

/** 같은 룬 이만큼으로 다음 룬 하나 */
export const RUNE_COMBINE_COUNT = 3;
/** 합성 비용(골드). order는 재료 룬의 순서. 마지막 룬은 합성할 수 없다 */
export const runeCombineCost = (order: number): number => Math.round((20 * order ** 1.7) / 5) * 5;

const M = (stat: StatId, kind: Modifier['kind'], value: number): Modifier => ({ stat, kind, value });

export const RUNES: RuneDef[] = [
  /* ── 봄: 심기 ── */
  { id: 'R01', name: '씨', order: 1, qlvl: 1, weight: 1000, reqLevel: 1, weapon: [M('weaponXp', 'inc', 0.06)], armor: [M('life', 'flat', 4)], shield: [M('life', 'flat', 5)], flavor: '모든 일은 이 점 하나에서 시작됩니다. 토마토의 악행도요.' },
  { id: 'R02', name: '흙', order: 2, qlvl: 2, weight: 900, reqLevel: 1, weapon: [M('stunPower', 'inc', 0.06)], armor: [M('armor', 'flat', 5)], shield: [M('armor', 'flat', 8)], flavor: '받아 주고, 덮어 주고, 가끔은 묻어 줍니다.' },
  { id: 'R03', name: '이슬', order: 3, qlvl: 4, weight: 800, reqLevel: 2, weapon: [M('manaOnHit', 'flat', 0.1)], armor: [M('mana', 'flat', 4)], shield: [M('manaRegen', 'flat', 0.1)], flavor: '밤새 아무도 안 볼 때 일한 것들이 맺힌 자국입니다.' },
  { id: 'R04', name: '싹', order: 4, qlvl: 6, weight: 700, reqLevel: 4, weapon: [M('attackSpeed', 'inc', 0.02)], armor: [M('lifeRegen', 'flat', 0.3)], shield: [M('resPoison', 'flat', 0.05)], flavor: '돌 틈도 밀어 올리는, 세상에서 가장 느린 주먹입니다.' },
  { id: 'R05', name: '뿌리', order: 5, qlvl: 8, weight: 610, reqLevel: 6, weapon: [M('physDmg', 'inc', 0.06)], armor: [M('vitality', 'flat', 3)], shield: [M('armorPct', 'inc', 0.04)], flavor: '보이지 않는 쪽이 언제나 더 깁니다.' },
  { id: 'R06', name: '볕', order: 6, qlvl: 10, weight: 530, reqLevel: 8, weapon: [M('addFire', 'flat', 2)], armor: [M('resFire', 'flat', 0.06)], shield: [M('resFire', 'flat', 0.07)], flavor: '공짜라서 다들 값을 모릅니다.' },
  /* ── 여름: 자라기 ── */
  { id: 'R07', name: '비', order: 7, qlvl: 12, weight: 460, reqLevel: 10, weapon: [M('addCold', 'flat', 2)], armor: [M('resCold', 'flat', 0.06)], shield: [M('resCold', 'flat', 0.08)], flavor: '하늘이 밭에 쓰는 편지. 글씨가 좀 날립니다.' },
  { id: 'R08', name: '잎', order: 8, qlvl: 14, weight: 400, reqLevel: 12, weapon: [M('lifeOnHit', 'flat', 0.4)], armor: [M('evasion', 'flat', 0.01)], shield: [M('block', 'flat', 0.01)], flavor: '가리고, 받고, 때가 되면 미련 없이 떨어집니다.' },
  { id: 'R09', name: '줄기', order: 9, qlvl: 16, weight: 340, reqLevel: 14, weapon: [M('area', 'inc', 0.03)], armor: [M('lifePct', 'inc', 0.015)], shield: [M('lifePct', 'inc', 0.02)], flavor: '곧게 선 것만으로 이미 절반은 이겼습니다.' },
  { id: 'R10', name: '가시', order: 10, qlvl: 18, weight: 290, reqLevel: 16, weapon: [M('critDamage', 'flat', 0.07)], armor: [M('thorns', 'flat', 6)], shield: [M('thorns', 'flat', 9)], flavor: '순한 것일수록 하나쯤 품고 삽니다.' },
  { id: 'R11', name: '덩굴', order: 11, qlvl: 21, weight: 245, reqLevel: 19, weapon: [M('addPoison', 'flat', 3)], armor: [M('resPoison', 'flat', 0.08)], shield: [M('resPoison', 'flat', 0.1)], flavor: '붙잡을 것이 없으면 당신을 붙잡습니다.' },
  { id: 'R12', name: '벌', order: 12, qlvl: 23, weight: 205, reqLevel: 21, weapon: [M('statusChance', 'inc', 0.06)], armor: [M('evadeCooldown', 'inc', -0.03)], shield: [M('potionPower', 'inc', 0.1)], flavor: '한 마리는 귀엽고, 천 마리는 무기입니다.' },
  { id: 'R13', name: '꽃', order: 13, qlvl: 26, weight: 172, reqLevel: 24, weapon: [M('skillDmg', 'inc', 0.1)], armor: [M('healPower', 'inc', 0.06)], shield: [M('spirit', 'flat', 6)], flavor: '밭이 속마음을 내보이는 며칠입니다.' },
  { id: 'R14', name: '바람', order: 14, qlvl: 28, weight: 144, reqLevel: 26, weapon: [M('attackSpeed', 'inc', 0.04)], armor: [M('moveSpeed', 'inc', 0.02)], shield: [M('evasion', 'flat', 0.015)], flavor: '씨를 옮기고 불을 키우고 소문을 냅니다.' },
  { id: 'R15', name: '가뭄', order: 15, qlvl: 31, weight: 120, reqLevel: 29, weapon: [M('fireDmg', 'inc', 0.12)], armor: [M('armorPct', 'inc', 0.04)], shield: [M('damageTaken', 'inc', -0.01)], flavor: '물이 떠난 자리에 단단한 침묵이 남았습니다.' },
  { id: 'R16', name: '우레', order: 16, qlvl: 33, weight: 100, reqLevel: 31, weapon: [M('addLight', 'flat', 8)], armor: [M('resLight', 'flat', 0.09)], shield: [M('resLight', 'flat', 0.11)], flavor: '하늘이 헛기침을 하면 밭은 자세를 고칩니다.' },
  /* ── 가을: 거두기 ── */
  { id: 'R17', name: '열매', order: 17, qlvl: 36, weight: 83, reqLevel: 34, weapon: [M('lifeOnKill', 'flat', 4)], armor: [M('life', 'flat', 20)], shield: [M('life', 'flat', 24)], flavor: '잘 익은 것과 잘 익은 척하는 것을 가리십시오.' },
  { id: 'R18', name: '낫', order: 18, qlvl: 38, weight: 69, reqLevel: 36, weapon: [M('vsLow', 'inc', 0.15)], armor: [M('goldFind', 'inc', 0.12)], shield: [M('harvest', 'inc', 0.05)], flavor: '기다린 날의 반대편에서 반짝입니다.' },
  { id: 'R19', name: '서리', order: 19, qlvl: 41, weight: 57, reqLevel: 39, weapon: [M('coldDmg', 'inc', 0.15)], armor: [M('resCold', 'flat', 0.1)], shield: [M('shieldPower', 'inc', 0.1)], flavor: '하룻밤에 한 해를 끝내는 흰 글씨입니다.' },
  { id: 'R20', name: '낙과', order: 20, qlvl: 43, weight: 47, reqLevel: 41, weapon: [M('heavyDmg', 'inc', 0.18)], armor: [M('lifePct', 'inc', 0.03)], shield: [M('knockback', 'inc', 0.16)], flavor: '떨어지는 데도 힘이 듭니다. 맞는 쪽이요.' },
  /* ── 겨울: 묵히기 ── */
  { id: 'R21', name: '누룩', order: 21, qlvl: 46, weight: 39, reqLevel: 44, weapon: [M('leech', 'flat', 0.004)], armor: [M('lifeRegen', 'flat', 1.2)], shield: [M('healPower', 'inc', 0.1)], flavor: '썩는 것과 익는 것은 한 글자 차이라고 우깁니다.' },
  { id: 'R22', name: '재', order: 22, qlvl: 49, weight: 32, reqLevel: 47, weapon: [M('ultimateDmg', 'inc', 0.22)], armor: [M('resAll', 'flat', 0.04)], shield: [M('resAll', 'flat', 0.05)], flavor: '다 타고 남은 것이 다음 밭의 밥입니다.' },
  { id: 'R23', name: '겨울', order: 23, qlvl: 52, weight: 26, reqLevel: 50, weapon: [M('cooldown', 'inc', -0.04)], armor: [M('cooldown', 'inc', -0.02)], shield: [M('shieldPower', 'inc', 0.14)], flavor: '아무 일도 없어 보이는 동안 가장 많은 일이 일어납니다.' },
  { id: 'R24', name: '되움', order: 24, qlvl: 55, weight: 21, reqLevel: 53, weapon: [M('weaponDmg', 'inc', 0.15)], armor: [M('lifePct', 'inc', 0.03), M('resAll', 'flat', 0.02)], shield: [M('resAll', 'flat', 0.06)], flavor: '벤 자리에서 다시 움이 틉니다. 끝이라는 말의 천적입니다.' },
];

/* ───────────────────────── 룬워드 ───────────────────────── */

/** 합산 증가(1% 단위) */
const inc = (stat: StatId, min: number, max: number): RollMod => ({ stat, kind: 'inc', min, max, step: 0.01 });
/** 비율 능력치의 평탄값 */
const rate = (stat: StatId, min: number, max: number, step = 0.01): RollMod => ({ stat, kind: 'flat', min, max, step });
/** 수 능력치의 평탄값 */
const flat = (stat: StatId, min: number, max: number, step = 1): RollMod => ({ stat, kind: 'flat', min, max, step });

/** 초반: 2~3룬, 요구 레벨 8~20 */
const EARLY: RunewordDef[] = [
  {
    id: 'RW_01', name: '첫삽', runes: ['R01', 'R02'], classes: ['axe2h', 'mace1h', 'mace2h'], reqLevel: 8, ultimate: 'ULT_RW_01',
    mods: [inc('weaponDmg', 0.25, 0.35), inc('stunPower', 0.06, 0.1), inc('weaponXp', 0.08, 0.12), flat('vitality', 3, 5)],
    triggers: [{ on: 'heavyUse', cooldown: 3, do: [{ k: 'trap', count: 1, radius: 3, trigger: 2, arm: 0.6, life: 6, spread: 3, hit: { mul: 0.8, stun: 20, tags: ['proc', 'area'] }, vfx: 'quake' }] }],
    text: '강공격을 쓰면(3초마다 한 번) 둘레에 씨 하나를 묻습니다. 0.6초 뒤부터 6초 동안 적이 밟으면 터져 반지름 3에 무기 피해 80%와 기절 누적을 줍니다.',
    flavor: '밭 한 뙈기도 첫 삽은 손바닥만 했습니다.',
  },
  {
    id: 'RW_02', name: '이슬받이', runes: ['R03', 'R04'], classes: ['sword1h', 'axe1h', 'mace1h'], reqLevel: 10, ultimate: 'ULT_RW_02',
    mods: [inc('weaponDmg', 0.26, 0.36), inc('attackSpeed', 0.03, 0.05), flat('manaOnHit', 0.2, 0.3, 0.1), inc('basicDmg', 0.06, 0.1)],
    moves: [{ move: 'basic', onFinisher: [
      { k: 'mana', amount: 2 },
      { k: 'buff', buff: { id: 'rw02_dew', name: '맺힌 이슬', duration: 4, maxStacks: 3, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.04 }] } },
    ] }],
    text: '연속 공격의 마지막 타를 휘두르면 기력 2를 얻고 4초 동안 공격 속도가 4% 늘어납니다(최대 3번 쌓임).',
    flavor: '새벽에 나온 자만 마실 수 있는 술입니다.',
  },
  {
    id: 'RW_03', name: '버팀목', runes: ['R02', 'R05'], classes: ['sword2h', 'axe2h', 'mace2h'], reqLevel: 12, ultimate: 'ULT_RW_03',
    mods: [inc('weaponDmg', 0.28, 0.4), inc('armorPct', 0.08, 0.14), inc('knockback', 0.1, 0.18), flat('vitality', 4, 7)],
    triggers: [{ on: 'hurt', cooldown: 4, do: [
      { k: 'push', at: 'self', radius: 5, strength: 3, hit: { mul: 0.7, stun: 15, tags: ['proc', 'area'] } },
      { k: 'buff', buff: { id: 'rw03_brace', name: '땅 짚음', duration: 3, mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.1 }] } },
    ] }],
    text: '맞으면(4초마다 한 번) 반지름 5의 적을 밀어내며 무기 피해 70%와 기절 누적을 주고, 3초 동안 받는 피해가 10% 줄어듭니다.',
    flavor: '흙은 뿌리를, 뿌리는 흙을 놓지 않았습니다. 둘 다 먼저 놓기 싫었을 뿐입니다.',
  },
  {
    id: 'RW_04', name: '여우비', runes: ['R06', 'R07'], classes: ['sword1h', 'sword2h'], reqLevel: 14, ultimate: 'ULT_RW_04',
    mods: [inc('weaponDmg', 0.3, 0.42), inc('fireDmg', 0.08, 0.14), inc('coldDmg', 0.08, 0.14), rate('critChance', 0.02, 0.04)],
    moves: [{ move: 'basic', status: [{ id: 'chill', chance: 0.2, duration: 3, power: 0.2 }] }],
    triggers: [
      { on: 'basicHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'chill' }], do: [{ k: 'buff', buff: { id: 'rw04_wet_sun', name: '젖은 볕', duration: 4 } }] },
      { on: 'evadeEnd', cooldown: 1.5, if: [{ c: 'hasBuff', id: 'rw04_wet_sun' }], do: [{ k: 'consume', id: 'rw04_wet_sun', do: [{ k: 'circle', at: 'densest', radius: 4.5, hit: { mul: 1, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'weak', duration: 3, power: 0.1 }] }, vfx: 'ember' }] }] },
    ],
    text: '기본 공격이 20% 확률로 3초 한기(20% 둔화)를 줍니다. 한기에 걸린 적을 기본 공격으로 치면 4초 동안 볕이 젖습니다. 그동안 구르고 나면(1.5초마다 한 번) 젖은 볕이 말라 적이 많은 곳에서 김이 솟아 반지름 4.5에 무기 피해 100% 화염 피해를 주고 3초 동안 10% 취약하게 합니다.',
    flavor: '해가 떴는데 비가 온다면, 어디선가 누군가 베이고 있는 것입니다.',
  },
  {
    id: 'RW_05', name: '김매기', runes: ['R04', 'R05'], classes: ['axe1h', 'axe2h'], reqLevel: 15, ultimate: 'ULT_RW_05',
    mods: [inc('weaponDmg', 0.32, 0.44), inc('vsLow', 0.12, 0.2), inc('statusDmg', 0.08, 0.14), flat('lifeOnKill', 1, 3)],
    triggers: [
      { on: 'kill', cooldown: 1, if: [{ c: 'tag', tag: 'heavy' }], do: [
        { k: 'pull', at: 'killSpot', radius: 5, strength: 3 },
        { k: 'circle', at: 'killSpot', radius: 4, hit: { mul: 0.6, tags: ['proc', 'area'], status: [{ id: 'bleed', stacks: 1 }, { id: 'root', duration: 0.8 }] }, vfx: 'quake' },
        { k: 'cooldown', which: 'heavy', seconds: 1.5 },
      ] },
      { on: 'kill', nth: 6, do: [{ k: 'mana', amount: 6 }] },
    ],
    text: '강공격으로 적을 끝내면(1초마다 한 번) 뿌리째 뽑혀 나와 반지름 5의 적을 그 자리로 끌어당기고, 반지름 4에 무기 피해 60%와 과즙 흘림 1중첩을 주며 0.8초 속박합니다. 강공격 재사용도 1.5초 줄어듭니다. 6번째 처치마다 기력 6을 얻습니다.',
    flavor: '잎만 뜯으면 사흘, 뿌리째 뽑으면 한 해 갑니다.',
  },
  {
    id: 'RW_06', name: '잎새비', runes: ['R08', 'R07', 'R08'], classes: ['sword1h', 'sword2h', 'axe1h'], reqLevel: 16, ultimate: 'ULT_RW_06',
    mods: [inc('weaponDmg', 0.34, 0.46), rate('evasion', 0.01, 0.02, 0.005), inc('evadeCooldown', -0.1, -0.06), rate('critDamage', 0.1, 0.16)],
    triggers: [
      { on: 'evadeEnd', cooldown: 1, do: [{ k: 'shot', count: 3, spreadDeg: 40, speed: 34, radius: 0.8, life: 0.5, pierce: 2, aim: 'aim', hit: { mul: 0.5, tags: ['proc', 'projectile'] }, vfx: 'slash' }] },
      { on: 'perfectEvade', do: [{ k: 'buff', buff: { id: 'rw06_drift', name: '빗속의 잎', duration: 4, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.12 }, { stat: 'critChance', kind: 'flat', value: 0.06 }] } }] },
    ],
    text: '구르고 나면(1초마다 한 번) 조준한 쪽으로 잎 3장이 날아가 무기 피해 50%를 줍니다. 완벽 구르기에 성공하면 4초 동안 공격 속도가 12%, 치명 확률이 6% 늘어납니다.',
    flavor: '비 사이로 떨어진 잎은 젖지 않습니다. 젖을 틈이 없으니까요.',
  },
  {
    id: 'RW_07', name: '당산', runes: ['R02', 'R05', 'R09'], classes: ['mace1h', 'mace2h'], reqLevel: 18, ultimate: 'ULT_RW_07',
    mods: [inc('weaponDmg', 0.34, 0.46), inc('lifePct', 0.04, 0.07), inc('healPower', 0.08, 0.14), inc('stunPower', 0.08, 0.14)],
    triggers: [{ on: 'kill', nth: 8, cooldown: 2, do: [{
      k: 'zone', id: 'rw07_shade', at: 'killSpot', radius: 5, duration: 4, tick: 1, max: 2, healPct: 0.01, vfx: 'spore',
      buff: { id: 'rw07_blessing', name: '나무 그늘', duration: 1.5, mods: [{ stat: 'damage', kind: 'inc', value: 0.08 }] },
    }] }],
    text: '8번째 처치마다(2초마다 한 번) 그 자리에 반지름 5의 나무 그늘이 4초 남습니다. 안의 아군은 1초마다 생명력 1%를 회복하고 1.5초 동안 피해가 8% 늘어납니다.',
    flavor: '흙과 뿌리와 줄기. 마을은 거기에 절을 했고 나무는 모른 척했습니다.',
  },
  {
    id: 'RW_08', name: '밤가시', runes: ['R01', 'R08', 'R10'], classes: ['sword2h', 'axe2h', 'mace1h'], reqLevel: 20, ultimate: 'ULT_RW_08',
    mods: [inc('weaponDmg', 0.38, 0.52), flat('thorns', 8, 14), rate('critDamage', 0.1, 0.16), inc('armorPct', 0.08, 0.12)],
    triggers: [
      { on: 'hurt', cooldown: 1, do: [{ k: 'shot', count: 6, speed: 30, radius: 0.8, life: 0.4, pierce: 1, aim: 'ring', hit: { mul: 0.5, tags: ['proc', 'projectile'], status: [{ id: 'bleed', stacks: 1 }] }, vfx: 'thorn' }] },
      { on: 'block', cooldown: 1, do: [{ k: 'shot', count: 6, speed: 30, radius: 0.8, life: 0.4, pierce: 1, aim: 'ring', hit: { mul: 0.5, tags: ['proc', 'projectile'], status: [{ id: 'bleed', stacks: 1 }] }, vfx: 'thorn' }] },
    ],
    text: '맞거나 방패로 막으면(각각 1초마다 한 번) 가시 6개가 사방으로 튀어 무기 피해 50%와 과즙 흘림 1중첩을 줍니다.',
    flavor: '씨는 달고 껍질은 성가십니다. 세상 귀한 것은 대개 그렇게 생겼습니다.',
  },
];

/** 중반: 3~4룬, 요구 레벨 24~38 */
const MID: RunewordDef[] = [
  {
    id: 'RW_09', name: '찔레울', runes: ['R11', 'R10', 'R11'], classes: ['sword1h', 'axe1h'], reqLevel: 24, ultimate: 'ULT_RW_09',
    mods: [inc('weaponDmg', 0.46, 0.6), inc('poisonDmg', 0.12, 0.2), inc('statusDmg', 0.12, 0.2), rate('critChance', 0.03, 0.05), rate('resPoison', 0.08, 0.14)],
    triggers: [
      { on: 'crit', cooldown: 1, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'root', duration: 0.8 }, { id: 'poison', stacks: 2 }] }] },
      { on: 'basicHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'root' }], do: [{ k: 'circle', at: 'target', radius: 3, hit: { mul: 0.5, element: 'poison', tags: ['proc', 'area'] }, vfx: 'thorn' }] },
    ],
    text: '치명타를 내면(1초마다 한 번) 대상을 0.8초 속박하고 중독 2중첩을 줍니다. 속박된 적을 기본 공격으로 치면(0.5초마다 한 번) 가시가 터져 반지름 3에 무기 피해 50% 독 피해를 줍니다.',
    flavor: '울타리는 안을 지키려고 두르지만, 덩굴은 안팎을 묻지 않습니다.',
  },
  {
    id: 'RW_10', name: '성난 벌집', runes: ['R13', 'R12', 'R13'], classes: ['axe1h', 'mace1h', 'mace2h'], reqLevel: 26, ultimate: 'ULT_RW_10',
    mods: [inc('weaponDmg', 0.48, 0.62), inc('statusChance', 0.1, 0.16), inc('skillDmg', 0.1, 0.18), inc('attackSpeed', 0.04, 0.07), rate('resPoison', 0.08, 0.14)],
    triggers: [
      { on: 'heavyHit', cooldown: 1.2, do: [{ k: 'shot', count: 3, speed: 22, radius: 0.7, life: 1.6, homingDeg: 220, aim: 'nearest', hit: { mul: 0.45, element: 'poison', tags: ['proc', 'projectile'], status: [{ id: 'poison', stacks: 1 }] }, vfx: 'spore' }] },
      { on: 'kill', cooldown: 0.8, if: [{ c: 'targetHas', status: 'poison' }], do: [{ k: 'shot', count: 2, speed: 22, radius: 0.7, life: 1.6, homingDeg: 220, aim: 'nearest', hit: { mul: 0.45, element: 'poison', tags: ['proc', 'projectile'], status: [{ id: 'poison', stacks: 1 }] }, vfx: 'spore' }] },
    ],
    text: '강공격이 맞으면(1.2초마다 한 번) 벌 3마리, 중독된 적을 처치하면(0.8초마다 한 번) 벌 2마리가 적을 쫓아가 무기 피해 45% 독 피해와 중독 1중첩을 줍니다.',
    flavor: '꽃 사이에 벌을 두었습니다. 건드리지 말라는 뜻이었습니다.',
  },
  {
    id: 'RW_11', name: '보리물결', runes: ['R04', 'R09', 'R14'], classes: ['sword2h', 'axe2h'], reqLevel: 28, ultimate: 'ULT_RW_11',
    mods: [inc('weaponDmg', 0.5, 0.66), inc('basicDmg', 0.12, 0.18), inc('attackSpeed', 0.04, 0.07), inc('area', 0.05, 0.08), inc('moveSpeed', 0.03, 0.05)],
    moves: [{ move: 'basic', rangeAdd: 0.8, onFinisher: [{ k: 'wave', length: 12, width: 5, speed: 26, hit: { mul: 0.7, knock: 1, tags: ['proc', 'area'] }, vfx: 'crescent' }] }],
    text: '기본 공격의 사거리가 0.8 늘어나고, 연속 공격의 마지막 타를 휘두르면 길이 12, 폭 5의 물결이 나가 무기 피해 70%를 주고 밀어냅니다.',
    flavor: '싹이 줄기 되고 바람이 지나갑니다. 파도는 바다에만 있는 것이 아닙니다.',
  },
  {
    id: 'RW_12', name: '도깨비불', runes: ['R03', 'R06', 'R14'], classes: ['axe1h', 'mace1h'], reqLevel: 29, ultimate: 'ULT_RW_12',
    mods: [inc('weaponDmg', 0.5, 0.64), inc('summonDmg', 0.18, 0.28), inc('fireDmg', 0.12, 0.18), inc('skillDmg', 0.12, 0.18), flat('manaRegen', 0.3, 0.5, 0.1)],
    triggers: [
      { on: 'heavyHit', cooldown: 5, do: [{ k: 'summon', unit: 'sprite', count: 1, life: 10, max: 2, hit: { mul: 0.4, element: 'fire', tags: ['summon', 'projectile'] } }] },
      { on: 'skillUse', cooldown: 2, do: [{ k: 'shot', count: 3, speed: 24, radius: 0.8, life: 1.4, homingDeg: 180, aim: 'nearest', hit: { mul: 0.6, element: 'fire', tags: ['proc', 'projectile'], status: [{ id: 'burn', duration: 3, power: 0.2 }] }, vfx: 'ember' }] },
    ],
    text: '강공격이 맞으면(5초마다 한 번) 불빛 정령 하나를 10초 동안 부릅니다(최대 2, 한 대 무기 피해 40% 화염 피해). 전장 기술을 쓰면(2초마다 한 번) 도깨비불 3개가 적을 쫓아가 무기 피해 60% 화염 피해와 3초 화상(초당 무기 피해 20%)을 줍니다.',
    flavor: '이슬에 비친 볕을 바람이 훔쳐 달아났습니다. 밤마다 자랑하러 옵니다.',
  },
  {
    id: 'RW_13', name: '마른논', runes: ['R06', 'R15', 'R05'], classes: ['axe2h', 'mace2h'], reqLevel: 32, ultimate: 'ULT_RW_13',
    mods: [inc('weaponDmg', 0.52, 0.68), inc('fireDmg', 0.16, 0.24), inc('heavyDmg', 0.12, 0.2), inc('statusDmg', 0.1, 0.16), rate('resFire', 0.1, 0.16)],
    moves: [{ move: 'heavy', convert: 'fire', onUse: [{ k: 'wave', length: 14, width: 3, speed: 22, count: 3, spreadDeg: 60, hit: { mul: 0.5, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', duration: 3, power: 0.2 }] }, vfx: 'ember' }] }],
    triggers: [{ on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'mana', amount: 3 }] }],
    text: '강공격이 화염이 되고, 쓰면 길이 14의 금 3줄기가 갈라져 무기 피해 50% 화염 피해와 3초 화상(초당 무기 피해 20%)을 줍니다. 화상 입은 적을 처치하면(0.5초마다 한 번) 기력 3을 얻습니다.',
    flavor: '볕이 남고 물이 떠나면 뿌리가 드러납니다. 부끄러운 쪽은 땅이 아닙니다.',
  },
  {
    id: 'RW_14', name: '먹장구름', runes: ['R07', 'R16', 'R07'], classes: ['sword1h', 'sword2h', 'mace2h'], reqLevel: 33, ultimate: 'ULT_RW_14',
    mods: [inc('weaponDmg', 0.52, 0.7), inc('lightDmg', 0.14, 0.22), inc('coldDmg', 0.1, 0.16), inc('skillDmg', 0.12, 0.18), flat('manaRegen', 0.3, 0.6, 0.1)],
    moves: [{ move: 'whirl', status: [{ id: 'chill', chance: 0.35, duration: 3, power: 0.2 }] }],
    triggers: [
      { on: 'whirlHit', nth: 6, cooldown: 1, if: [{ c: 'targetHas', status: 'chill' }], do: [
        { k: 'strike', target: 'target', count: 1, radius: 3, delay: 0.3, hit: { mul: 0.9, element: 'lightning', tags: ['proc', 'area'], status: [{ id: 'shock', duration: 4, stacks: 1 }] }, vfx: 'bolt' },
        { k: 'buff', buff: { id: 'rw14_raincloud', name: '비구름', duration: 8, maxStacks: 3 } },
      ] },
      { on: 'skillUse', if: [{ c: 'hasBuff', id: 'rw14_raincloud' }], do: [{ k: 'consume', id: 'rw14_raincloud', perStack: [{ k: 'strike', target: 'densest', count: 2, radius: 3, spread: 5, delay: 0.3, interval: 0.15, hit: { mul: 1, element: 'lightning', tags: ['proc', 'skill', 'area'] }, vfx: 'bolt' }] }] },
      { on: 'ultimateUse', if: [{ c: 'hasBuff', id: 'rw14_raincloud' }], do: [{ k: 'consume', id: 'rw14_raincloud', perStack: [{ k: 'strike', target: 'densest', count: 4, radius: 3, spread: 6, delay: 0.5, interval: 0.15, hit: { mul: 1, element: 'lightning', tags: ['proc', 'ultimate', 'area'] }, vfx: 'bolt' }] }] },
    ],
    text: '휠윈드가 35% 확률로 3초 한기(20% 둔화)를 줍니다. 휠윈드가 한기에 걸린 적을 6번째 칠 때마다(1초마다 한 번) 0.3초 뒤 벼락이 떨어져 반지름 3에 무기 피해 90% 번개 피해와 4초 감전을 주고, 8초 동안 비구름을 입니다(최대 3번 쌓임). 비구름이 있을 때 전장 기술을 쓰면 모두 쏟아져 적이 많은 곳에 하나당 벼락 2개, 궁극을 쓰면 하나당 벼락 4개가 흩어져 떨어져 각각 반지름 3에 무기 피해 100% 번개 피해를 줍니다.',
    flavor: '비와 비 사이에 우레가 끼었습니다. 구름은 할 말을 다 하고서야 갭니다.',
  },
  {
    id: 'RW_15', name: '디딜방아', runes: ['R02', 'R09', 'R14', 'R02'], classes: ['sword2h', 'mace2h'], reqLevel: 34, ultimate: 'ULT_RW_15',
    mods: [inc('weaponDmg', 0.55, 0.72), inc('heavyDmg', 0.14, 0.22), inc('stunPower', 0.12, 0.2), inc('area', 0.05, 0.09), inc('armorPct', 0.1, 0.16)],
    triggers: [
      { on: 'evadeEnd', cooldown: 2, do: [{ k: 'buff', buff: { id: 'rw15_tread', name: '발 구름', duration: 3, moves: [{ move: 'heavy', damagePct: 0.25, areaPct: 0.15 }] } }] },
      { on: 'heavyHit', cooldown: 1, do: [{ k: 'cooldown', which: 'evade', seconds: 0.6 }] },
    ],
    text: '구르고 나면(2초마다 한 번) 3초 동안 강공격의 피해가 25%, 범위가 15% 늘어납니다. 강공격이 맞으면(1초마다 한 번) 구르기 재사용이 0.6초 줄어듭니다.',
    flavor: '흙을 박차고, 줄기처럼 서서, 바람을 타고, 흙으로 돌아옵니다. 쿵.',
  },
  {
    id: 'RW_16', name: '새경', runes: ['R01', 'R07', 'R17', 'R18'], classes: ['axe1h', 'axe2h'], reqLevel: 36, ultimate: 'ULT_RW_16',
    mods: [inc('weaponDmg', 0.56, 0.74), inc('vsLow', 0.18, 0.28), inc('goldFind', 0.15, 0.25), inc('harvest', 0.06, 0.1), flat('lifeOnKill', 3, 6)],
    triggers: [
      { on: 'kill', nth: 5, cooldown: 1, do: [{ k: 'shot', count: 1, speed: 26, radius: 1.4, life: 1, pierce: 8, boomerang: true, aim: 'nearest', hit: { mul: 1, tags: ['proc', 'projectile'], status: [{ id: 'bleed', stacks: 1 }] }, vfx: 'axe' }] },
      { on: 'eliteKill', do: [{ k: 'buff', buff: { id: 'rw16_wage', name: '품삯', duration: 8, mods: [{ stat: 'damage', kind: 'inc', value: 0.12 }, { stat: 'moveSpeed', kind: 'inc', value: 0.08 }] } }] },
    ],
    text: '5번째 처치마다(1초마다 한 번) 가까운 적에게 낫이 날아갔다 돌아오며 무기 피해 100%와 과즙 흘림 1중첩을 줍니다. 정예를 처치하면 8초 동안 피해가 12%, 이동 속도가 8% 늘어납니다.',
    flavor: '심고 적시고 맺고 거두면 한 해 품삯이 나옵니다. 밀린 해는 이자를 칩니다.',
  },
  {
    id: 'RW_17', name: '꽃그늘', runes: ['R08', 'R13', 'R03', 'R17'], classes: ['sword1h', 'mace1h'], reqLevel: 38, ultimate: 'ULT_RW_17',
    mods: [inc('weaponDmg', 0.56, 0.74), inc('healPower', 0.14, 0.22), inc('lifePct', 0.06, 0.1), inc('skillDmg', 0.14, 0.22), inc('manaPct', 0.08, 0.12)],
    triggers: [
      { on: 'basicHit', nth: 10, do: [
        { k: 'heal', pctLife: 0.02, target: 'party' },
        { k: 'circle', at: 'target', radius: 4, hit: { mul: 0.8, tags: ['proc', 'area'] }, vfx: 'spore' },
      ] },
      { on: 'block', cooldown: 3, do: [{ k: 'shield', pctLife: 0.05, duration: 4 }] },
    ],
    text: '기본 공격 10번째 적중마다 파티가 생명력 2%를 회복하고, 꽃잎이 터져 반지름 4에 무기 피해 80%를 줍니다. 방패로 막으면(3초마다 한 번) 4초 동안 생명력 5%의 보호막을 얻습니다.',
    flavor: '잎이 꽃을 받치고 꽃이 이슬을 받쳐 열매가 됩니다. 날 선 것이 이리 얌전할 수 있을까요.',
  },
];

/** 후반: 4~5룬, 요구 레벨 42~58 */
const LATE: RunewordDef[] = [
  {
    id: 'RW_18', name: '상강', runes: ['R03', 'R19', 'R18', 'R19'], classes: ['sword1h', 'sword2h'], reqLevel: 42, ultimate: 'ULT_RW_18',
    mods: [inc('weaponDmg', 0.72, 0.92), inc('coldDmg', 0.22, 0.32), rate('critChance', 0.05, 0.08, 0.005), rate('critDamage', 0.18, 0.28), inc('vsLow', 0.14, 0.2), rate('resCold', 0.1, 0.16)],
    moves: [{ move: 'basic', convert: 'cold' }],
    triggers: [
      { on: 'crit', cooldown: 0.8, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'chill', duration: 4, power: 0.2, stacks: 2 }] }] },
      { on: 'kill', cooldown: 0.8, if: [{ c: 'targetHas', status: 'chill' }], do: [{ k: 'circle', at: 'killSpot', radius: 4, hit: { mul: 0.9, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 4, power: 0.2, stacks: 1 }] }, vfx: 'frost' }] },
    ],
    text: '기본 공격이 냉기가 됩니다. 치명타를 내면(0.8초마다 한 번) 대상에게 4초 한기(20% 둔화) 2중첩을 줍니다. 한기에 걸린 적을 처치하면(0.8초마다 한 번) 서리가 번져 반지름 4에 무기 피해 90% 냉기 피해와 4초 한기(20% 둔화) 1중첩을 줍니다.',
    flavor: '이슬이 서리가 되는 밤, 서리 사이로 낫이 지나갑니다. 아침에는 밭이 비어 있습니다.',
  },
  {
    id: 'RW_19', name: '땅술', runes: ['R17', 'R20', 'R02', 'R21'], classes: ['axe1h', 'axe2h', 'mace1h'], reqLevel: 46, ultimate: 'ULT_RW_19',
    mods: [inc('weaponDmg', 0.74, 0.95), inc('heavyDmg', 0.18, 0.28), inc('statusDmg', 0.16, 0.24), rate('leech', 0.004, 0.007, 0.001), inc('area', 0.07, 0.11), inc('lifePct', 0.06, 0.1)],
    triggers: [{ on: 'kill', nth: 4, cooldown: 1, do: [
      { k: 'explode', radius: 4.5, chain: 1, hit: { mul: 1.1, tags: ['proc', 'area'], status: [{ id: 'bleed', stacks: 1 }] }, vfx: 'juice' },
      { k: 'zone', id: 'rw19_brew', at: 'killSpot', radius: 4.5, duration: 4, tick: 1, max: 2, healPct: 0.01, buff: { id: 'rw19_tipsy', name: '거나함', duration: 1.5, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.1 }] }, vfx: 'juice' },
    ] }],
    text: '4번째 처치마다(1초마다 한 번) 그 적이 크게 터져 반지름 4.5에 무기 피해 110%와 과즙 흘림 1중첩을 주고, 그 자리에 반지름 4.5의 술웅덩이가 4초 고입니다. 안의 아군은 1초마다 생명력 1%를 회복하고 1.5초 동안 공격 속도가 10% 늘어납니다.',
    flavor: '열매가 떨어져 흙에 묻혀 익었습니다. 파낸 사람은 사흘을 웃었습니다.',
  },
  {
    id: 'RW_20', name: '벽조', runes: ['R05', 'R09', 'R16', 'R22'], classes: ['mace1h', 'mace2h'], reqLevel: 48, ultimate: 'ULT_RW_20',
    mods: [inc('weaponDmg', 0.76, 0.96), inc('lightDmg', 0.22, 0.32), inc('ultimateDmg', 0.2, 0.3), inc('stunPower', 0.16, 0.24), inc('cooldown', -0.06, -0.04), rate('resLight', 0.12, 0.18)],
    triggers: [{ on: 'heavyHit', cooldown: 1.5, do: [{ k: 'buff', buff: {
      id: 'rw20_struck', name: '앉은 벼락', duration: 5, icon: 'bolt',
      moves: [{ move: 'basic', onFinisher: [
        { k: 'strike', target: 'target', count: 1, radius: 3, delay: 0.2, hit: { mul: 0.9, element: 'lightning', stun: 15, tags: ['proc', 'area'] }, vfx: 'bolt' },
        { k: 'chain', from: 'target', jumps: 3, range: 8, hit: { mul: 0.4, element: 'lightning', tags: ['proc'], status: [{ id: 'shock', chance: 0.4, duration: 4, stacks: 1 }] }, vfx: 'spark' },
      ] }],
    } }] }],
    text: '강공격이 맞으면 무기에 벼락이 앉아 5초 동안 남습니다. 그동안 연속 공격의 마지막 타가 맞으면 0.2초 뒤 대상에게 벼락이 떨어져 반지름 3에 무기 피해 90% 번개 피해와 기절 누적을 주고, 번개가 3번 튀며 무기 피해 40% 번개 피해를 줍니다. 튄 번개는 40% 확률로 4초 감전시킵니다. 한손 무기면 이 피해가 절반 더 늘어납니다.',
    flavor: '뿌리에서 줄기까지 우레가 지나가고 재만 남았습니다. 남은 것은 더 단단했습니다.',
  },
  {
    id: 'RW_21', name: '화전', runes: ['R18', 'R15', 'R14', 'R22', 'R04'], classes: ['sword2h', 'axe2h'], reqLevel: 51, ultimate: 'ULT_RW_21',
    mods: [inc('weaponDmg', 0.78, 1), inc('fireDmg', 0.24, 0.34), inc('whirlDmg', 0.18, 0.28), inc('statusDmg', 0.18, 0.26), inc('moveSpeed', 0.05, 0.08), rate('resFire', 0.12, 0.18)],
    moves: [{ move: 'whirl', convert: 'fire', status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.25 }] }],
    triggers: [{ on: 'kill', cooldown: 1, if: [{ c: 'targetHas', status: 'burn' }], do: [{
      k: 'zone', id: 'rw21_ash', at: 'killSpot', radius: 4, duration: 4, tick: 0.5, max: 4, hit: { mul: 0.22, element: 'fire', tags: ['proc', 'area'] }, vfx: 'ember',
      buff: { id: 'rw21_potash', name: '재거름', duration: 1.5, mods: [{ stat: 'damage', kind: 'inc', value: 0.1 }] },
    }] }],
    text: '휠윈드가 화염이 되고 30% 확률로 3초 화상(초당 무기 피해 25%)을 줍니다. 화상 입은 적을 처치하면(1초마다 한 번) 그 자리에 반지름 4의 재밭이 4초 남아 0.5초마다 무기 피해 22% 화염 피해를 줍니다. 안의 아군은 1.5초 동안 피해가 10% 늘어납니다.',
    flavor: '베고, 말리고, 바람을 기다려 태웁니다. 재 위에 싹이 트면 다음 밭으로 갑니다.',
  },
  {
    id: 'RW_22', name: '겨울잠', runes: ['R17', 'R08', 'R23', 'R05'], classes: ['mace1h', 'mace2h'], reqLevel: 53, ultimate: 'ULT_RW_22',
    mods: [inc('weaponDmg', 0.76, 0.96), inc('coldDmg', 0.18, 0.26), inc('lifePct', 0.1, 0.15), inc('shieldPower', 0.16, 0.24), inc('armorPct', 0.14, 0.22), inc('cooldown', -0.07, -0.05)],
    moves: [{ move: 'heavy', status: [{ id: 'chill', duration: 4, power: 0.2, stacks: 2 }] }],
    triggers: [
      { on: 'still', every: 2, if: [{ c: 'recentHit', within: 3 }], do: [{ k: 'shield', pctLife: 0.04, duration: 4 }] },
      { on: 'lowLife', cooldown: 30, do: [{ k: 'shield', pctLife: 0.25, duration: 6 }, { k: 'status', at: 'self', radius: 9, apply: [{ id: 'freeze', duration: 1.5 }] }] },
    ],
    text: '강공격이 4초 한기(20% 둔화) 2중첩을 줍니다. 멈춰 서서 싸우면(최근 3초 안에 적을 맞힘) 2초마다 생명력 4%의 보호막을 4초 얻습니다. 생명력이 35% 아래로 떨어지면(30초마다 한 번) 6초 동안 생명력 25%의 보호막을 얻고 반지름 9의 적을 1.5초 얼립니다.',
    flavor: '열매를 먹고 잎을 덮고 겨울을 뿌리에서 납니다. 깨우는 쪽이 봄을 물어내야 합니다.',
  },
  {
    id: 'RW_23', name: '허재비', runes: ['R09', 'R10', 'R22', 'R24'], classes: ['sword1h', 'axe1h'], reqLevel: 56, ultimate: 'ULT_RW_23',
    mods: [inc('weaponDmg', 0.74, 0.92), rate('critChance', 0.05, 0.08, 0.005), rate('critDamage', 0.2, 0.3), inc('summonDmg', 0.2, 0.3), inc('vsElite', 0.16, 0.24), rate('resAll', 0.05, 0.08)],
    triggers: [
      { on: 'perfectEvade', cooldown: 4, do: [{ k: 'status', at: 'self', radius: 8, max: 6, apply: [{ id: 'fear', duration: 1.5 }] }] },
      { on: 'evadeEnd', cooldown: 6, do: [{ k: 'summon', unit: 'spirit_blade', count: 1, life: 8, max: 2, hit: { mul: 0.3, tags: ['summon'] } }] },
      { on: 'basicHit', cooldown: 0.8, if: [{ c: 'targetHas', status: 'fear' }], do: [{ k: 'circle', at: 'target', radius: 3, hit: { mul: 0.75, tags: ['proc', 'area'] }, vfx: 'slash' }] },
    ],
    text: '완벽 구르기에 성공하면(4초마다 한 번) 반지름 8의 적을 6명까지 1.5초 동안 겁에 질리게 합니다. 겁에 질린 적을 기본 공격으로 치면(0.8초마다 한 번) 반지름 3에 무기 피해 75%를 줍니다. 구르고 나면(6초마다 한 번) 칼 혼 하나를 8초 동안 부릅니다(최대 2, 한 대 무기 피해 30%).',
    flavor: '줄기에 가시를 꿰고 재를 발라 세웠더니, 밤마다 다시 움이 텄습니다. 까마귀도 이사 갔습니다.',
  },
  {
    id: 'RW_24', name: '사철', runes: ['R04', 'R15', 'R20', 'R23', 'R24'], classes: ['sword2h', 'axe2h', 'mace2h'], reqLevel: 58, ultimate: 'ULT_RW_24',
    mods: [inc('weaponDmg', 0.74, 0.94), inc('damage', 0.12, 0.18), inc('area', 0.08, 0.12), inc('ultimateDmg', 0.18, 0.28), inc('cooldown', -0.06, -0.04), rate('resAll', 0.06, 0.09)],
    moves: [
      { move: 'basic', onFinisher: [{ k: 'circle', at: 'self', radius: 6, hit: { mul: 0.6, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 4, power: 0.2, stacks: 2 }] }, vfx: 'frost' }] },
      { move: 'whirl', convert: 'fire', status: [{ id: 'burn', duration: 3, power: 0.2 }] },
    ],
    triggers: [
      { on: 'evadeEnd', cooldown: 3, do: [{ k: 'heal', pctLife: 0.02 }] },
      { on: 'heavyUse', do: [{ k: 'strike', target: 'aim', count: 3, radius: 3, spread: 4, delay: 0.4, interval: 0.12, hit: { mul: 0.6, tags: ['proc', 'area'], status: [{ id: 'bleed', stacks: 1 }] }, vfx: 'juice' }] },
    ],
    text: '구르기는 봄: 구르고 나면(3초마다 한 번) 생명력 2%를 회복합니다. 휠윈드는 여름: 화염이 되고 3초 화상(초당 무기 피해 20%)을 줍니다. 강공격은 가을: 쓰면 조준한 곳에 열매 3개가 떨어져 각각 반지름 3에 무기 피해 60%와 과즙 흘림 1중첩을 줍니다. 연속 공격의 마지막 타는 겨울: 휘두르면 반지름 6에 무기 피해 60% 냉기 피해와 4초 한기(20% 둔화) 2중첩을 줍니다.',
    flavor: '싹에서 되움까지 한 자루에 적었습니다. 다 읽으면 다시 첫 글자입니다.',
  },
];

export const RUNEWORDS: RunewordDef[] = [...EARLY, ...MID, ...LATE];
