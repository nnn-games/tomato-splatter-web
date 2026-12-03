// 전장 T01~T08 고유 무기 16종과 방어구 세트 8종.
import type { RollMod, SetDef, StatId, UniqueDef } from '@/core/contracts';

/** 합산 증가(1% 단위) */
const inc = (stat: StatId, min: number, max: number): RollMod => ({ stat, kind: 'inc', min, max, step: 0.01 });
/** 비율 능력치의 평탄값 */
const rate = (stat: StatId, min: number, max: number, step = 0.01): RollMod => ({ stat, kind: 'flat', min, max, step });
/** 거리(스터드) 평탄값 */
const dist = (stat: StatId, min: number, max: number, step = 0.1): RollMod => ({ stat, kind: 'flat', min, max, step });
/** 정수 평탄값 */
const flat = (stat: StatId, min: number, max: number): RollMod => ({ stat, kind: 'flat', min, max, step: 1 });

/**
 * 고유 무기(A·B 모두)의 weaponDmg에 더하는 등급 보정. [풋, 완숙, 과숙]이며 든 베이스의 급(1·2·3)으로 고른다.
 * 굴림(rolls)은 mods 범위 그대로 저장하고 조립할 때 더한다. 과숙에서는 다섯 구간이 모두 76~108%에 모인다.
 */
export const UNIQUE_RANK_WEAPON_DMG: Record<UniqueDef['band'], readonly [number, number, number]> = {
  1: [0, 0.25, 0.5],
  2: [0, 0.2, 0.4],
  3: [0, 0.13, 0.26],
  4: [0, 0.06, 0.12],
  5: [0, 0, 0],
};

export const UNIQUES_A: UniqueDef[] = [
  /* ── T01 용광로 요새 ── */
  {
    id: 'U_T01_1', name: '불갈퀴', base: 'axe1h_2_1', arena: 'T01', band: 2, qlvl: 6, weight: 100, ultimate: 'ULT_T01_1',
    mods: [inc('weaponDmg', 0.4, 0.55), inc('fireDmg', 0.12, 0.2), inc('heavyDmg', 0.1, 0.18), rate('resFire', 0.08, 0.15), flat('strength', 4, 8)],
    moves: [{ move: 'basic', status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.2 }] }],
    triggers: [{ on: 'heavyHit', cooldown: 1.5, if: [{ c: 'targetHas', status: 'burn' }], do: [{ k: 'zone', id: 'u_t01_slag', at: 'target', radius: 4, duration: 3, tick: 0.5, max: 2, hit: { mul: 0.22, element: 'fire', tags: ['proc', 'area'] }, vfx: 'lava' }] }],
    text: '기본 공격이 30% 확률로 3초 동안 화상(초당 무기 피해 20%)을 입힙니다. 강공격이 화상 입은 적을 맞히면 그 자리에 반지름 4의 쇳물이 3초 동안 남아 0.5초마다 무기 피해 22% 화염 피해를 줍니다(1.5초마다).',
    flavor: '쇳물 찌꺼기를 긁던 갈퀴였습니다. 어느 밤 갈퀴질이 멈추지 않자, 대장장이는 날을 세워 주었습니다.',
  },
  {
    id: 'U_T01_2', name: '붉은 모루', base: 'mace2h_4_1', arena: 'T01', band: 4, qlvl: 16, weight: 60, ultimate: 'ULT_T01_2',
    mods: [inc('weaponDmg', 0.65, 0.85), inc('fireDmg', 0.18, 0.28), inc('stunPower', 0.15, 0.25), inc('lifePct', 0.06, 0.1), rate('resFire', 0.1, 0.18), inc('area', 0.06, 0.1)],
    moves: [{ move: 'heavy', onUse: [{
      k: 'zone', id: 'u_t01_anvil', at: 'self', radius: 6, duration: 4, tick: 0.5, hit: { mul: 0.22, element: 'fire', tags: ['proc', 'area'] }, vfx: 'lava',
      buff: { id: 'u_t01_anvil_heat', name: '달군 바닥', duration: 1, mods: [{ stat: 'damage', kind: 'inc', value: 0.2 }], moves: [{ move: 'basic', convert: 'fire' }] },
    }] }],
    text: '강공격을 쓰면 발밑에 반지름 6의 달군 바닥이 4초 동안 깔려 0.5초마다 무기 피해 22% 화염 피해를 줍니다. 그 위에 있는 동안 피해가 20% 늘고 기본 공격이 화염이 됩니다.',
    flavor: '망치가 녹아 없어지자 그들은 모루를 들어 때렸습니다. 모루는 그 일이 마음에 들었습니다.',
  },
  /* ── T02 빙결 왕궁 ── */
  {
    id: 'U_T02_1', name: '서리송곳', base: 'sword1h_2_1', arena: 'T02', band: 2, qlvl: 7, weight: 100, ultimate: 'ULT_T02_1',
    mods: [inc('weaponDmg', 0.42, 0.58), inc('coldDmg', 0.12, 0.2), rate('critChance', 0.04, 0.07), inc('attackSpeed', 0.04, 0.07), rate('resCold', 0.08, 0.15)],
    moves: [{ move: 'basic', onFinisher: [{ k: 'shot', count: 3, spreadDeg: 24, speed: 42, radius: 0.8, life: 0.5, pierce: 3, aim: 'aim', hit: { mul: 0.6, element: 'cold', tags: ['proc', 'projectile'], status: [{ id: 'chill', duration: 3, power: 0.2 }] }, vfx: 'iceNeedle' }] }],
    triggers: [{ on: 'kill', cooldown: 0.8, if: [{ c: 'targetHas', status: 'chill' }], do: [{ k: 'shot', count: 4, speed: 34, radius: 0.8, life: 0.5, pierce: 1, aim: 'ring', hit: { mul: 0.5, element: 'cold', tags: ['proc', 'projectile'] }, vfx: 'iceNeedle' }] }],
    text: '연속 공격의 마지막 찌르기를 하면 얼음 바늘 3개를 날려 각각 무기 피해 60% 냉기 피해와 3초 한기(20% 둔화)를 줍니다. 한기에 걸린 적을 처치하면 바늘 4개가 사방으로 튀어 각각 50%를 줍니다(0.8초마다).',
    flavor: '왕비의 바느질 상자에서 나왔습니다. 실은 없고, 실로 쓰인 것들의 이름표만 남아 있었습니다.',
  },
  {
    id: 'U_T02_2', name: '동토의 종추', base: 'mace2h_5_1', arena: 'T02', band: 4, qlvl: 17, weight: 60, ultimate: 'ULT_T02_2',
    mods: [inc('weaponDmg', 0.65, 0.85), inc('coldDmg', 0.18, 0.28), inc('stunPower', 0.12, 0.2), inc('heavyDmg', 0.12, 0.2), rate('resCold', 0.1, 0.18), inc('armorPct', 0.1, 0.18)],
    moves: [{ move: 'heavy', status: [{ id: 'freeze', chance: 0.4, duration: 1.5 }, { id: 'chill', duration: 3, power: 0.25 }] }],
    triggers: [{ on: 'basicHit', cooldown: 1, if: [{ c: 'targetHas', status: 'freeze' }], do: [{ k: 'circle', at: 'target', radius: 6, hit: { mul: 1, element: 'cold', stun: 25, tags: ['proc', 'area'] }, vfx: 'bell' }] }],
    text: '강공격이 3초 한기(25% 둔화)를 주고 40% 확률로 1.5초 얼립니다. 얼어붙은 적을 기본 공격으로 때리면 종이 울려 반지름 6에 무기 피해 100% 냉기 피해와 기절 누적을 줍니다(1초마다).',
    flavor: '왕궁의 종은 혀를 잃고 침묵했습니다. 그 혀는 지금 손잡이를 달고 걸어 다닙니다.',
  },
  /* ── T03 사막 태양 신전 ── */
  {
    id: 'U_T03_1', name: '한낮', base: 'sword1h_1_1', arena: 'T03', band: 1, qlvl: 3, weight: 120, ultimate: 'ULT_T03_1',
    mods: [inc('weaponDmg', 0.3, 0.45), inc('fireDmg', 0.1, 0.16), inc('attackSpeed', 0.04, 0.07), inc('goldFind', 0.1, 0.2), rate('resFire', 0.06, 0.12)],
    triggers: [{ on: 'basicHit', nth: 12, do: [
      { k: 'strike', target: 'target', count: 1, radius: 4, delay: 0.25, hit: { mul: 1.4, element: 'fire', tags: ['proc', 'area'] }, vfx: 'sunfall' },
      { k: 'buff', buff: { id: 'u_t03_noon', name: '정오', duration: 4, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }] } },
    ] }],
    text: '기본 공격 12번째 적중마다 정오가 됩니다. 대상 둘레 반지름 4에 햇빛이 내려 무기 피해 140% 화염 피해를 주고 4초 동안 공격 속도가 15% 빨라집니다.',
    flavor: '신전 해시계의 바늘. 뽑아 간 뒤로 사막은 하루 종일 낮입니다.',
  },
  {
    id: 'U_T03_2', name: '사구가르개', base: 'axe2h_4_1', arena: 'T03', band: 3, qlvl: 13, weight: 80, ultimate: 'ULT_T03_2',
    mods: [inc('weaponDmg', 0.55, 0.75), inc('whirlDmg', 0.15, 0.25), inc('physDmg', 0.1, 0.18), inc('moveSpeed', 0.04, 0.06), inc('manaPct', 0.08, 0.14)],
    moves: [{ move: 'whirl', areaPct: 0.15 }],
    triggers: [{ on: 'whirlTick', cooldown: 1, do: [
      { k: 'pull', at: 'self', radius: 10, strength: 3 },
      { k: 'status', at: 'self', radius: 10, apply: [{ id: 'weak', duration: 2, power: 0.15 }] },
    ] }],
    text: '휠윈드 범위가 15% 넓어지고, 도는 동안 1초마다 반지름 10 안의 적을 끌어당기며 2초 동안 받는 피해를 15% 늘립니다(취약).',
    flavor: '길잡이가 사구를 가르려 휘둘렀습니다. 사구는 갈라지는 대신 따라 돌았습니다.',
  },
  /* ── T04 자수정 지하 성소 ── */
  {
    id: 'U_T04_1', name: '공명추', base: 'mace1h_3_1', arena: 'T04', band: 2, qlvl: 9, weight: 100, ultimate: 'ULT_T04_1',
    mods: [inc('weaponDmg', 0.45, 0.6), inc('lightDmg', 0.14, 0.22), inc('stunPower', 0.1, 0.18), rate('block', 0.04, 0.07), rate('resLight', 0.08, 0.15)],
    triggers: [
      { on: 'basicHit', nth: 5, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'mark', duration: 5 }] }] },
      { on: 'block', cooldown: 2, do: [{ k: 'status', at: 'self', radius: 8, max: 3, apply: [{ id: 'mark', duration: 5 }] }] },
      { on: 'heavyHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'mark' }], do: [{ k: 'chain', from: 'target', jumps: 4, range: 9, hit: { mul: 0.8, element: 'lightning', tags: ['proc'], status: [{ id: 'shock', chance: 0.3, duration: 3, stacks: 1 }] }, vfx: 'resonanceArc' }] },
    ],
    text: '기본 공격 5번째 적중마다 대상에게, 방패로 막으면(2초마다) 반지름 8의 적 3명에게 5초 표식을 남깁니다. 강공격이 표식 남은 적을 맞히면 번개가 4번 튀며 무기 피해 80% 번개 피해를 주고 30% 확률로 3초 감전시킵니다(0.5초마다).',
    flavor: '수정 동굴의 음을 고르던 조율사의 추. 마지막 음은 끝내 맞지 않아 세상을 두드리기로 했습니다.',
  },
  {
    id: 'U_T04_2', name: '보랏빛 단층', base: 'sword2h_5_1', arena: 'T04', band: 4, qlvl: 19, weight: 60, ultimate: 'ULT_T04_2',
    mods: [inc('weaponDmg', 0.7, 0.9), inc('lightDmg', 0.18, 0.28), inc('heavyDmg', 0.12, 0.2), rate('critDamage', 0.15, 0.25), rate('resLight', 0.1, 0.18)],
    triggers: [{ on: 'heavyUse', cooldown: 2, do: [{ k: 'trap', count: 2, radius: 3.5, trigger: 2, arm: 0.5, life: 6, spread: 5, hit: { mul: 0.9, element: 'lightning', tags: ['proc', 'area'], status: [{ id: 'shock', duration: 4, stacks: 1 }] }, vfx: 'crystalTrap' }] }],
    text: '강공격을 쓰면(2초마다) 둘레에 자수정 2개가 박혀 6초 동안 남습니다. 적이 밟으면 깨져 반지름 3.5에 무기 피해 90% 번개 피해와 4초 감전을 줍니다.',
    flavor: '성소가 갈라진 밤, 틈에 낀 칼을 뽑았습니다. 틈도 따라 나왔습니다.',
  },
  /* ── T05 고대 수목 유적 ── */
  {
    id: 'U_T05_1', name: '나이테', base: 'axe2h_2_1', arena: 'T05', band: 1, qlvl: 5, weight: 120, ultimate: 'ULT_T05_1',
    mods: [inc('weaponDmg', 0.35, 0.5), inc('physDmg', 0.08, 0.15), inc('statusDmg', 0.1, 0.18), flat('vitality', 4, 8), rate('resPoison', 0.08, 0.15)],
    triggers: [
      { on: 'kill', nth: 4, cooldown: 0.5, do: [
        { k: 'circle', at: 'killSpot', radius: 4, hit: { mul: 0.7, element: 'physical', tags: ['proc', 'area'], status: [{ id: 'bleed', duration: 4, stacks: 1 }] }, vfx: 'treeRing' },
        { k: 'circle', at: 'killSpot', radius: 7, delay: 0.35, hit: { mul: 0.9, element: 'physical', knock: 1.5, tags: ['proc', 'area'] }, vfx: 'treeRing' },
      ] },
    ],
    text: '4번째 처치마다 그 자리에서 나이테가 두 번 퍼집니다(0.5초마다). 안쪽 반지름 4는 무기 피해 70%와 4초 과즙 흘림 1중첩을, 0.35초 뒤 바깥 반지름 7은 90%를 주고 밀어냅니다.',
    flavor: '천 년 된 나무를 벤 날입니다. 벌을 받았는지 날에도 해마다 한 줄씩 테가 생깁니다.',
  },
  {
    id: 'U_T05_2', name: '옹이 주먹', base: 'mace1h_5_1', arena: 'T05', band: 4, qlvl: 20, weight: 60, ultimate: 'ULT_T05_2',
    mods: [inc('weaponDmg', 0.65, 0.85), inc('poisonDmg', 0.18, 0.28), inc('summonDmg', 0.15, 0.25), inc('lifePct', 0.08, 0.12), inc('healPower', 0.1, 0.18), rate('resPoison', 0.1, 0.18)],
    triggers: [
      { on: 'heavyHit', cooldown: 4, do: [{ k: 'summon', unit: 'vineling', count: 1, life: 9, max: 2, hit: { mul: 0.45, element: 'poison', tags: ['summon'] } }] },
      { on: 'still', every: 1, if: [{ c: 'recentHit', within: 3 }], do: [{ k: 'heal', pctLife: 0.012 }, { k: 'buff', buff: { id: 'u_t05_rooted', name: '뿌리내림', duration: 1.5, mods: [{ stat: 'armorPct', kind: 'inc', value: 0.2 }, { stat: 'knockback', kind: 'inc', value: 0.3 }] } }] },
    ],
    text: '강공격이 맞으면(4초마다) 덩굴손 하나를 9초 동안 부릅니다(최대 2, 한 대 무기 피해 45% 독 피해). 멈춰 서서 싸우면(최근 3초 안에 적을 맞힘) 1초마다 생명력 1.2%를 회복하고 1.5초 동안 방어도 20%·밀어내기 30%가 오릅니다.',
    flavor: '유적을 떠받치던 나무의 주먹. 놓으라 해도 안 놓기에, 통째로 잘라 손잡이를 박았습니다.',
  },
  /* ── T06 태엽 황동 성채 ── */
  {
    id: 'U_T06_1', name: '세 번째 바늘', base: 'sword1h_4_1', arena: 'T06', band: 3, qlvl: 16, weight: 80, ultimate: 'ULT_T06_1',
    mods: [inc('weaponDmg', 0.55, 0.75), inc('attackSpeed', 0.07, 0.11), rate('critChance', 0.05, 0.08), rate('critDamage', 0.12, 0.2), flat('dexterity', 6, 10)],
    moves: [{ move: 'basic', onFinisher: [{ k: 'cooldown', which: 'evade', seconds: 0.8 }] }],
    triggers: [{ on: 'evadeEnd', do: [{ k: 'buff', buff: { id: 'u_t06_wound', name: '태엽 감김', duration: 2.5, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }, { stat: 'critChance', kind: 'flat', value: 0.08 }] } }] }],
    text: '연속 공격의 마지막 타를 휘두르면 구르기 대기시간이 0.8초 줄어듭니다. 구르고 나면 2.5초 동안 공격 속도 15%, 치명 확률 8%가 오릅니다.',
    flavor: '성채의 큰 시계는 초침 없이 돕니다. 아무도 불평하지 않았습니다. 불평할 초가 없었으니까요.',
  },
  {
    id: 'U_T06_2', name: '황동 공이', base: 'mace2h_5_1', arena: 'T06', band: 5, qlvl: 26, weight: 45, ultimate: 'ULT_T06_2',
    mods: [inc('weaponDmg', 0.8, 1.05), inc('heavyDmg', 0.18, 0.28), inc('stunPower', 0.18, 0.28), inc('knockback', 0.15, 0.3), inc('area', 0.06, 0.12), inc('armorPct', 0.12, 0.2)],
    triggers: [{ on: 'basicHit', nth: 8, do: [{ k: 'buff', buff: {
      id: 'u_t06_steam', name: '만압', duration: 8, consumeOn: 'heavyUse',
      moves: [{ move: 'heavy', damagePct: 0.5, areaPct: 0.25, onUse: [{ k: 'push', at: 'self', radius: 7, strength: 4, hit: { mul: 0.8, element: 'fire', tags: ['proc', 'area'] } }] }],
    } }] }],
    text: '기본 공격 8번째 적중마다 8초 동안 만압이 됩니다. 만압에서 쓰는 강공격 한 번은 피해 50%·범위 25%가 늘고, 쓸 때 증기가 반지름 7의 적을 밀어내며 무기 피해 80% 화염 피해를 줍니다.',
    flavor: '대압착기의 심장. 심장이 빠진 기계는 멈췄고, 심장은 멈추지 않았습니다.',
  },
  /* ── T07 붉은달 고딕 성당 ── */
  {
    id: 'U_T07_1', name: '그믐니', base: 'axe1h_3_1', arena: 'T07', band: 2, qlvl: 12, weight: 100, ultimate: 'ULT_T07_1',
    mods: [inc('weaponDmg', 0.5, 0.65), inc('statusDmg', 0.15, 0.25), rate('leech', 0.004, 0.007, 0.001), inc('vsLow', 0.1, 0.18), inc('attackSpeed', 0.04, 0.07)],
    moves: [{ move: 'basic', status: [{ id: 'bleed', chance: 0.3, duration: 4, stacks: 1 }] }],
    triggers: [
      { on: 'basicHit', cooldown: 0.5, if: [{ c: 'lifeBelow', life: 0.5 }, { c: 'targetHas', status: 'bleed' }], do: [{ k: 'heal', pctLife: 0.015 }] },
      { on: 'kill', cooldown: 0.3, if: [{ c: 'targetHas', status: 'bleed' }], do: [{ k: 'buff', buff: { id: 'u_t07_moonlit', name: '달빛', duration: 4, maxStacks: 3, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.06 }] } }] },
    ],
    text: '기본 공격이 30% 확률로 4초 과즙 흘림을 1중첩 겁니다. 생명력이 절반 아래일 때 과즙 흘리는 적을 기본 공격으로 치면 생명력 1.5%를 회복합니다(0.5초마다). 과즙 흘리는 적을 처치하면 4초 동안 공격 속도가 6% 오릅니다(0.3초마다, 최대 3번 쌓임).',
    flavor: '그믐마다 종지기가 성당 지붕에서 달을 한 입씩 베어 냈습니다. 이것은 그 이빨입니다.',
  },
  {
    id: 'U_T07_2', name: '말없는 고해', base: 'sword2h_5_1', arena: 'T07', band: 4, qlvl: 22, weight: 60, ultimate: 'ULT_T07_2',
    mods: [inc('weaponDmg', 0.72, 0.95), inc('heavyDmg', 0.15, 0.25), inc('lifePct', 0.08, 0.14), rate('leech', 0.008, 0.012, 0.001), inc('vsElite', 0.12, 0.2), rate('resAll', 0.04, 0.07)],
    triggers: [
      { on: 'hurt', cooldown: 0.5, do: [{ k: 'buff', buff: { id: 'u_t07_guilt', name: '고해', duration: 8, maxStacks: 3, mods: [{ stat: 'heavyDmg', kind: 'inc', value: 0.15 }] } }] },
      { on: 'heavyHit', cooldown: 0.6, if: [{ c: 'hasBuff', id: 'u_t07_guilt' }], do: [{ k: 'heal', pctLife: 0.02 }] },
    ],
    text: '맞으면 8초 동안 고해가 쌓입니다(0.5초마다, 최대 3번, 하나당 강공격 피해 15%). 고해가 있을 때 강공격을 맞히면 생명력 2%를 회복합니다(0.6초마다).',
    flavor: '사제는 끝까지 입을 열지 않았습니다. 칼이 대신 길게 이야기했습니다.',
  },
  /* ── T08 천공 바람 요새 ── */
  {
    id: 'U_T08_1', name: '높새', base: 'sword2h_4_1', arena: 'T08', band: 3, qlvl: 18, weight: 80, ultimate: 'ULT_T08_1',
    mods: [inc('weaponDmg', 0.55, 0.75), inc('moveSpeed', 0.05, 0.08), inc('attackSpeed', 0.05, 0.08), dist('evadeDistance', 0.7, 1.2), rate('critChance', 0.03, 0.06)],
    moves: [{ move: 'basic', moveMul: 0.35 }],
    triggers: [{ on: 'evadeEnd', cooldown: 0.8, do: [{ k: 'wave', length: 16, width: 4, speed: 32, hit: { mul: 1, element: 'physical', knock: 2, tags: ['proc', 'area'] }, vfx: 'windBlade' }] }],
    text: '기본 공격 중에도 35% 속도로 움직입니다. 구르기가 끝나면 조준한 방향으로 길이 16의 바람칼이 나가 무기 피해 100%를 주고 밀어냅니다(0.8초마다).',
    flavor: '요새의 깃대를 벼렸습니다. 깃발은 오래전에 떠났고 바람만 남아 칼끝에 매달렸습니다.',
  },
  {
    id: 'U_T08_2', name: '구름베기', base: 'axe2h_5_1', arena: 'T08', band: 5, qlvl: 28, weight: 45, ultimate: 'ULT_T08_2',
    mods: [inc('weaponDmg', 0.8, 1.05), inc('whirlDmg', 0.18, 0.28), inc('area', 0.08, 0.14), inc('knockback', 0.15, 0.25), inc('manaPct', 0.1, 0.16), inc('moveSpeed', 0.05, 0.07)],
    moves: [{ move: 'basic', angleAddDeg: 20, maxAdd: 2 }],
    triggers: [{ on: 'kill', cooldown: 1.5, do: [{ k: 'zone', id: 'u_t08_gust', at: 'killSpot', radius: 4, duration: 2.5, tick: 0.5, pull: 3, max: 2, hit: { mul: 0.3, element: 'physical', tags: ['proc', 'area'] }, vfx: 'tornado' }] }],
    text: '기본 공격의 각도가 20도 넓어지고 2명을 더 벱니다. 처치하면(1.5초마다) 그 자리에 2.5초 동안 회오리가 남아 반지름 4의 적을 끌어모으고 0.5초마다 무기 피해 30%를 줍니다.',
    flavor: '구름을 장작으로 패던 거인의 도끼. 거인은 연기만 나는 난로 앞에서 늙었습니다.',
  },
];

export const SETS_A: SetDef[] = [
  {
    id: 'SET_T01', name: '풀무꾼의 작업복', arena: 'T01',
    pieces: [
      { id: 'SET_T01_gloves', name: '풀무꾼의 장갑', base: 'gloves_1_1', band: 1, mods: [inc('attackSpeed', 0.04, 0.06), inc('fireDmg', 0.06, 0.1)] },
      { id: 'SET_T01_helm', name: '그을음 두건', base: 'helm_2_1', band: 2, mods: [inc('lifePct', 0.04, 0.07), rate('resFire', 0.08, 0.14), inc('xpGain', 0.03, 0.05)] },
      { id: 'SET_T01_boots', name: '불똥막이 장화', base: 'boots_3_1', band: 3, mods: [inc('moveSpeed', 0.05, 0.08), rate('resFire', 0.08, 0.14), dist('evadeDistance', 0.4, 0.7)] },
      { id: 'SET_T01_armor', name: '풀무꾼의 앞섶', base: 'armor_4_1', band: 4, mods: [inc('armorPct', 0.2, 0.3), inc('lifePct', 0.06, 0.1), inc('statusDmg', 0.1, 0.16)] },
    ],
    bonuses: [
      { count: 2, text: '화염 피해가 18%, 화염 저항이 15% 늘어납니다.', mods: [{ stat: 'fireDmg', kind: 'inc', value: 0.18 }, { stat: 'resFire', kind: 'flat', value: 0.15 }] },
      {
        count: 4, text: '구르기가 끝나면(1.5초마다) 조준한 방향 80도, 거리 8에 풀무 불길을 뿜어 무기 피해 110% 화염 피해와 3초 화상(초당 무기 피해 25%)을 주고 밀어냅니다. 이후 3초 동안 공격 속도가 12% 빨라집니다.',
        triggers: [{ on: 'evadeEnd', cooldown: 1.5, do: [
          { k: 'arc', range: 8, angleDeg: 80, hit: { mul: 1.1, element: 'fire', knock: 3, tags: ['proc', 'area'], status: [{ id: 'burn', duration: 3, power: 0.25 }] }, vfx: 'bellows' },
          { k: 'buff', buff: { id: 'set_t01_bellows', name: '풀무 바람', duration: 3, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.12 }] } },
        ] }],
      },
    ],
    flavor: '불을 지피는 사람은 많아도 불에게 숨을 주는 사람은 하나였습니다.',
  },
  {
    id: 'SET_T02', name: '왕궁 시종의 예복', arena: 'T02',
    pieces: [
      { id: 'SET_T02_helm', name: '시종의 털모자', base: 'helm_1_1', band: 1, mods: [inc('manaPct', 0.05, 0.08), rate('resCold', 0.06, 0.1)] },
      { id: 'SET_T02_gloves', name: '은쟁반 장갑', base: 'gloves_1_1', band: 1, mods: [inc('attackSpeed', 0.03, 0.06), inc('coldDmg', 0.06, 0.1)] },
      { id: 'SET_T02_belt', name: '열쇠 예순 개 허리띠', base: 'belt_2_1', band: 2, mods: [inc('lifePct', 0.05, 0.08), inc('potionPower', 0.1, 0.16)] },
      { id: 'SET_T02_boots', name: '발소리 없는 구두', base: 'boots_3_1', band: 3, mods: [inc('moveSpeed', 0.06, 0.09), rate('evasion', 0.02, 0.04), rate('resCold', 0.08, 0.12)] },
      { id: 'SET_T02_armor', name: '얼어붙은 예복', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.2, 0.32), inc('lifePct', 0.06, 0.1), rate('resAll', 0.03, 0.06)] },
    ],
    bonuses: [
      { count: 2, text: '냉기 피해가 15%, 냉기 저항이 20% 늘어납니다.', mods: [{ stat: 'coldDmg', kind: 'inc', value: 0.15 }, { stat: 'resCold', kind: 'flat', value: 0.2 }] },
      { count: 3, text: '모든 타격이 12% 확률로 3초 동안 한기(20% 둔화)를 줍니다(0.5초마다).', triggers: [{ on: 'anyHit', chance: 0.12, cooldown: 0.5, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'chill', duration: 3, power: 0.2 }] }] }] },
      {
        count: 5, text: '맞으면(10초마다) 반지름 7의 적에게 무기 피해 80% 냉기 피해를 주고 1.5초 얼리며, 최대 생명력 12%의 보호막을 4초 동안 얻습니다.',
        triggers: [{ on: 'hurt', cooldown: 10, do: [
          { k: 'circle', at: 'self', radius: 7, hit: { mul: 0.8, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: 1.5 }] }, vfx: 'frostNova' },
          { k: 'shield', pctLife: 0.12, duration: 4 },
        ] }],
      },
    ],
    flavor: '“폐하, 겨울이 도착했습니다.” 그가 남긴 마지막 안내였습니다.',
  },
  {
    id: 'SET_T03', name: '대상단의 길옷', arena: 'T03',
    pieces: [
      { id: 'SET_T03_boots', name: '모래 안 드는 신', base: 'boots_1_1', band: 1, mods: [inc('moveSpeed', 0.05, 0.08), dist('pickup', 0.5, 1, 0.5)] },
      { id: 'SET_T03_gloves', name: '셈 빠른 장갑', base: 'gloves_2_1', band: 2, mods: [inc('attackSpeed', 0.04, 0.07), inc('goldFind', 0.12, 0.2)] },
      { id: 'SET_T03_belt', name: '물주머니 허리띠', base: 'belt_4_1', band: 3, mods: [inc('lifePct', 0.06, 0.09), inc('potionPower', 0.15, 0.22), rate('resFire', 0.08, 0.12)] },
      { id: 'SET_T03_helm', name: '햇빛가리개', base: 'helm_5_1', band: 4, mods: [inc('armorPct', 0.15, 0.25), inc('magicFind', 0.1, 0.16), rate('critChance', 0.03, 0.05)] },
    ],
    bonuses: [
      { count: 2, text: '이동 속도가 6%, 골드 획득이 20% 늘어납니다.', mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.06 }, { stat: 'goldFind', kind: 'inc', value: 0.2 }] },
      {
        count: 4, text: '구르기를 시작하면(2.5초마다) 신기루가 2.5초 동안 남습니다. 적이 밟으면 터져 반지름 4에 무기 피해 140% 화염 피해를 주고 3초 동안 받는 피해를 15% 늘립니다(취약). 구르기를 시작할 때부터 2초 동안 회피 확률도 15% 오릅니다.',
        triggers: [{ on: 'evade', cooldown: 2.5, do: [
          { k: 'trap', count: 1, radius: 4, trigger: 2, arm: 0.3, life: 2.5, hit: { mul: 1.4, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'weak', duration: 3, power: 0.15 }] }, vfx: 'mirage' },
          { k: 'buff', buff: { id: 'set_t03_mirage', name: '아지랑이', duration: 2, mods: [{ stat: 'evasion', kind: 'flat', value: 0.15 }] } },
        ] }],
      },
    ],
    flavor: '대상단은 늘 하나 더 많아 보였습니다. 세어 보면 늘 맞았습니다.',
  },
  {
    id: 'SET_T04', name: '공명석 채굴복', arena: 'T04',
    pieces: [
      { id: 'SET_T04_gloves', name: '떨림막이 장갑', base: 'gloves_1_1', band: 1, mods: [inc('attackSpeed', 0.03, 0.06), inc('lightDmg', 0.06, 0.1)] },
      { id: 'SET_T04_helm', name: '등불 안전모', base: 'helm_3_1', band: 2, mods: [inc('lifePct', 0.05, 0.08), inc('runeFind', 0.08, 0.14)] },
      { id: 'SET_T04_shield', name: '갱도 문짝', base: 'shield_3_1', band: 2, mods: [rate('block', 0.05, 0.08), inc('stunPower', 0.08, 0.14), rate('resLight', 0.06, 0.1)] },
      { id: 'SET_T04_belt', name: '정 꽂는 허리띠', base: 'belt_4_1', band: 3, mods: [inc('lifePct', 0.05, 0.08), flat('strength', 6, 10), rate('resLight', 0.06, 0.1)] },
      { id: 'SET_T04_armor', name: '자수정 누비 갑옷', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.2, 0.32), inc('lifePct', 0.06, 0.1), inc('lightDmg', 0.08, 0.14)] },
    ],
    bonuses: [
      { count: 2, text: '번개 피해가 18%, 기절 누적이 15% 늘어납니다.', mods: [{ stat: 'lightDmg', kind: 'inc', value: 0.18 }, { stat: 'stunPower', kind: 'inc', value: 0.15 }] },
      {
        count: 4, text: '8번째 타격마다(0.4초마다) 번개가 대상에서 4번 튀며 무기 피해 70% 번개 피해를 주고 30% 확률로 3초 감전시킵니다.',
        triggers: [{ on: 'anyHit', nth: 8, cooldown: 0.4, do: [{ k: 'chain', from: 'target', jumps: 4, range: 9, hit: { mul: 0.7, element: 'lightning', tags: ['proc'], status: [{ id: 'shock', chance: 0.3, duration: 3, stacks: 1 }] }, vfx: 'resonanceArc' }] }],
      },
    ],
    flavor: '채굴꾼들은 노래를 부르지 않았습니다. 돌이 따라 부르기 때문이었습니다.',
  },
  {
    id: 'SET_T05', name: '숲지기의 넝쿨옷', arena: 'T05',
    pieces: [
      { id: 'SET_T05_boots', name: '이끼 덧신', base: 'boots_2_1', band: 1, mods: [inc('moveSpeed', 0.05, 0.08), rate('resPoison', 0.06, 0.1)] },
      { id: 'SET_T05_gloves', name: '가지치기 장갑', base: 'gloves_2_1', band: 1, mods: [inc('attackSpeed', 0.03, 0.06), inc('poisonDmg', 0.06, 0.1)] },
      { id: 'SET_T05_belt', name: '넝쿨 매듭', base: 'belt_3_1', band: 2, mods: [inc('lifePct', 0.05, 0.08), inc('healPower', 0.08, 0.14)] },
      { id: 'SET_T05_helm', name: '둥지 투구', base: 'helm_4_1', band: 3, mods: [inc('summonDmg', 0.1, 0.16), inc('manaPct', 0.06, 0.1), rate('resPoison', 0.08, 0.12)] },
      { id: 'SET_T05_armor', name: '나무껍질 갑옷', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.22, 0.34), inc('lifePct', 0.08, 0.12), flat('vitality', 8, 12)] },
    ],
    bonuses: [
      { count: 2, text: '독 피해와 회복 효과가 15%씩 늘어납니다.', mods: [{ stat: 'poisonDmg', kind: 'inc', value: 0.15 }, { stat: 'healPower', kind: 'inc', value: 0.15 }] },
      { count: 3, text: '처치하면(1초마다) 생명력 1%를 회복합니다.', triggers: [{ on: 'kill', cooldown: 1, do: [{ k: 'heal', pctLife: 0.01 }] }] },
      { count: 5, text: '6번째 처치마다 덩굴손 하나가 12초 동안 자랍니다(최대 3, 한 대 무기 피해 40% 독 피해).', triggers: [{ on: 'kill', nth: 6, do: [{ k: 'summon', unit: 'vineling', count: 1, life: 12, max: 3, hit: { mul: 0.4, element: 'poison', tags: ['summon'] } }] }] },
    ],
    flavor: '숲은 문을 잠그지 않습니다. 대신 손님을 심습니다.',
  },
  {
    id: 'SET_T06', name: '태엽공의 앞치마', arena: 'T06',
    pieces: [
      { id: 'SET_T06_belt', name: '공구 주머니', base: 'belt_2_1', band: 1, mods: [inc('lifePct', 0.04, 0.07), inc('weaponXp', 0.05, 0.08)] },
      { id: 'SET_T06_gloves', name: '기름때 장갑', base: 'gloves_3_1', band: 2, mods: [inc('attackSpeed', 0.05, 0.08), rate('critChance', 0.02, 0.04)] },
      { id: 'SET_T06_boots', name: '용수철 장화', base: 'boots_4_1', band: 3, mods: [inc('moveSpeed', 0.06, 0.09), dist('evadeDistance', 0.5, 0.9), rate('resLight', 0.08, 0.12)] },
      { id: 'SET_T06_helm', name: '외눈 확대경', base: 'helm_5_1', band: 4, mods: [inc('armorPct', 0.15, 0.25), rate('critDamage', 0.12, 0.2), inc('skillDmg', 0.08, 0.14)] },
    ],
    bonuses: [
      { count: 2, text: '공격 속도가 8%, 기술 피해가 12% 늘어납니다.', mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.08 }, { stat: 'skillDmg', kind: 'inc', value: 0.12 }] },
      {
        count: 4, text: '3번째 강공격마다 전장 기술의 재사용이 2초 줄고, 4초 동안 공격 속도 15%·이동 속도 8%가 오릅니다.',
        triggers: [{ on: 'heavyUse', nth: 3, do: [
          { k: 'cooldown', which: 'skill', seconds: 2 },
          { k: 'buff', buff: { id: 'set_t06_spring', name: '끝까지 감은 태엽', duration: 4, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }, { stat: 'moveSpeed', kind: 'inc', value: 0.08 }] } },
        ] }],
      },
    ],
    flavor: '세 번 감고, 한 번 놓습니다. 순서를 틀린 조수의 앞치마도 남아 있습니다.',
  },
  {
    id: 'SET_T07', name: '밤미사 예장', arena: 'T07',
    pieces: [
      { id: 'SET_T07_boots', name: '회랑 걸음', base: 'boots_2_1', band: 1, mods: [inc('moveSpeed', 0.05, 0.08), inc('lifePct', 0.03, 0.05)] },
      { id: 'SET_T07_gloves', name: '촛농 장갑', base: 'gloves_3_1', band: 2, mods: [inc('attackSpeed', 0.04, 0.07), inc('statusDmg', 0.08, 0.14)] },
      { id: 'SET_T07_shield', name: '깨진 장미창', base: 'shield_3_1', band: 2, mods: [rate('block', 0.05, 0.08), rate('resAll', 0.03, 0.05), inc('lifePct', 0.03, 0.05)] },
      { id: 'SET_T07_helm', name: '밤미사 두건', base: 'helm_5_1', band: 3, mods: [inc('armorPct', 0.15, 0.25), inc('vsElite', 0.06, 0.1), rate('resPoison', 0.08, 0.12)] },
      { id: 'SET_T07_armor', name: '붉은 안감 예복', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.2, 0.3), inc('lifePct', 0.08, 0.12), rate('leech', 0.004, 0.006, 0.001)] },
    ],
    bonuses: [
      { count: 2, text: '과즙 흡수가 0.6%, 상태 이상 피해가 15% 늘어납니다.', mods: [{ stat: 'leech', kind: 'flat', value: 0.006 }, { stat: 'statusDmg', kind: 'inc', value: 0.15 }] },
      {
        count: 4, text: '생명력이 절반 아래일 때 맞으면(14초마다) 반지름 8의 적이 1.5초 겁먹고, 6초 동안 주는 피해가 18% 늘고(다른 증가와 곱함) 과즙 흡수가 1.2% 오릅니다.',
        triggers: [{ on: 'hurt', cooldown: 14, if: [{ c: 'lifeBelow', life: 0.5 }], do: [
          { k: 'status', at: 'self', radius: 8, apply: [{ id: 'fear', duration: 1.5 }] },
          { k: 'buff', buff: { id: 'set_t07_redmoon', name: '붉은 밤', duration: 6, mods: [{ stat: 'damage', kind: 'more', value: 0.18 }, { stat: 'leech', kind: 'flat', value: 0.012 }] } },
        ] }],
      },
    ],
    flavor: '자정 미사에는 빈자리가 없습니다. 안 온 신자도 앉아 있습니다.',
  },
  {
    id: 'SET_T08', name: '연날리기꾼의 외투', arena: 'T08',
    pieces: [
      { id: 'SET_T08_gloves', name: '연줄 장갑', base: 'gloves_2_1', band: 1, mods: [inc('attackSpeed', 0.04, 0.07), inc('knockback', 0.1, 0.16)] },
      { id: 'SET_T08_belt', name: '얼레 허리띠', base: 'belt_4_1', band: 2, mods: [inc('lifePct', 0.05, 0.08), dist('pickup', 1, 1.5, 0.5), rate('resLight', 0.06, 0.1)] },
      { id: 'SET_T08_boots', name: '지붕 건너는 신', base: 'boots_5_1', band: 3, mods: [inc('moveSpeed', 0.07, 0.1), dist('evadeDistance', 0.6, 1), rate('evasion', 0.02, 0.04)] },
      { id: 'SET_T08_armor', name: '돛천 외투', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.18, 0.28), inc('lifePct', 0.06, 0.1), inc('basicDmg', 0.08, 0.14)] },
    ],
    bonuses: [
      { count: 2, text: '이동 속도가 7% 빨라지고 구르기 대기시간이 8% 줄어듭니다.', mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.07 }, { stat: 'evadeCooldown', kind: 'inc', value: -0.08 }] },
      {
        count: 4, text: '구르기 횟수가 1 늘어납니다. 구르고 나면 2초 동안 기본 공격의 사거리가 1.5 길어지고 피해가 15% 늘며 1 더 멀리 밀어냅니다.',
        mods: [{ stat: 'evadeCharges', kind: 'flat', value: 1 }],
        triggers: [{ on: 'evadeEnd', do: [{ k: 'buff', buff: { id: 'set_t08_tailwind', name: '순풍', duration: 2, moves: [{ move: 'basic', rangeAdd: 1.5, damagePct: 0.15, knockAdd: 1 }] } }] }],
      },
    ],
    flavor: '연은 높이 날았고, 그는 더 높이 날았습니다. 줄은 아직 끊기지 않았다고 합니다.',
  },
];
