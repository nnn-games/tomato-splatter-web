// 전장 T09~T15 고유 무기 14종과 방어구 세트 7종.
import type { Effect, RollMod, SetDef, StatId, UniqueDef } from '@/core/contracts';

/** 합산 증가(1% 단위) */
const inc = (stat: StatId, min: number, max: number): RollMod => ({ stat, kind: 'inc', min, max, step: 0.01 });
/** 비율 능력치의 평탄값 */
const rate = (stat: StatId, min: number, max: number, step = 0.01): RollMod => ({ stat, kind: 'flat', min, max, step });
/** 정수 평탄값 */
const flat = (stat: StatId, min: number, max: number): RollMod => ({ stat, kind: 'flat', min, max, step: 1 });
/** 거리(스터드) 평탄값 */
const dist = (stat: StatId, min: number, max: number): RollMod => ({ stat, kind: 'flat', min, max, step: 0.1 });

/** 표식을 쫓아 떨어지는 독촉장 한 통 */
const BILL: Effect = { k: 'strike', target: 'marked', count: 1, radius: 3, delay: 0.3, hit: { mul: 0.9, element: 'physical', tags: ['proc', 'area'], status: [{ id: 'bleed', duration: 4, stacks: 1 }] }, vfx: 'billDrop' };

export const UNIQUES_B: UniqueDef[] = [
  /* ── T09 심해 산호 궁전 ── */
  {
    id: 'U_T09_1', name: '물때추', base: 'mace1h_2_1', arena: 'T09', band: 1, qlvl: 9, weight: 120, ultimate: 'ULT_T09_1',
    mods: [inc('weaponDmg', 0.36, 0.5), inc('coldDmg', 0.1, 0.18), inc('knockback', 0.12, 0.2), rate('block', 0.03, 0.06), rate('resCold', 0.08, 0.15)],
    moves: [
      { move: 'basic', onFinisher: [
        { k: 'pull', at: 'self', radius: 7, strength: 3 },
        { k: 'circle', at: 'self', radius: 5, hit: { mul: 0.4, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 3, power: 0.2 }] }, vfx: 'tideSlam' },
        { k: 'buff', buff: { id: 'u_t09_ebb', name: '물 빠짐', duration: 4, moves: [{ move: 'heavy', damagePct: 0.25 }] } },
      ] },
      { move: 'heavy', onUse: [{ k: 'wave', length: 12, width: 5, speed: 26, hit: { mul: 0.8, element: 'cold', knock: 2, tags: ['proc', 'area'] }, vfx: 'tideWave' }] },
    ],
    text: '연속 공격의 마지막 타를 휘두르면 썰물이 되어 반지름 7의 적을 끌어당기고, 반지름 5에 무기 피해 40% 냉기 피해와 3초 한기(20% 둔화)를 줍니다. 이후 4초 동안 강공격 피해가 25% 늘어납니다. 강공격은 길이 12, 폭 5의 밀물을 밀어 보내 무기 피해 80% 냉기 피해를 주고 밀어냅니다.',
    flavor: '궁전의 물때를 재던 추. 줄이 끊어진 뒤로 바다가 추의 눈치를 봅니다.',
  },
  {
    id: 'U_T09_2', name: '주저앉은 닻', base: 'axe2h_3_1', arena: 'T09', band: 3, qlvl: 19, weight: 80, ultimate: 'ULT_T09_2',
    mods: [inc('weaponDmg', 0.56, 0.76), inc('whirlDmg', 0.14, 0.24), inc('area', 0.05, 0.1), inc('lifePct', 0.05, 0.09), rate('resCold', 0.08, 0.14)],
    triggers: [{ on: 'evadeEnd', cooldown: 2, do: [
      { k: 'pull', at: 'self', radius: 10, strength: 4 },
      { k: 'circle', at: 'self', radius: 6, hit: { mul: 0.6, element: 'physical', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 2, power: 0.25 }] }, vfx: 'anchorSweep' },
      { k: 'buff', buff: { id: 'u_t09_chain', name: '닻줄', duration: 3, mods: [{ stat: 'whirlDmg', kind: 'inc', value: 0.25 }], moves: [{ move: 'whirl', manaPct: -0.3 }] } },
    ] }],
    text: '구르기가 끝나면(2초마다 한 번) 닻줄에 걸린 반지름 10의 적이 끌려오고, 반지름 6에 무기 피해 60%와 2초 한기(25% 둔화)를 줍니다. 이후 3초 동안 휠윈드 피해가 25% 늘고 휠윈드 기력 소모가 30% 줄어듭니다.',
    flavor: '배를 붙잡으라고 던졌더니 바다를 붙잡았습니다. 그래서 아무도 못 떠났습니다.',
  },
  /* ── T10 폭풍 번개 신전 ── */
  {
    id: 'U_T10_1', name: '벼락마중', base: 'sword1h_3_1', arena: 'T10', band: 2, qlvl: 15, weight: 100, ultimate: 'ULT_T10_1',
    mods: [inc('weaponDmg', 0.46, 0.62), inc('lightDmg', 0.12, 0.2), rate('critChance', 0.03, 0.06), dist('evadeDistance', 0.4, 0.8), rate('resLight', 0.08, 0.15)],
    triggers: [
      { on: 'perfectEvade', do: [
        { k: 'strike', target: 'self', count: 1, radius: 5, delay: 0.15, hit: { mul: 2, element: 'lightning', tags: ['proc', 'area'], status: [{ id: 'shock', duration: 4, stacks: 1 }] }, vfx: 'bolt' },
        { k: 'buff', buff: {
          id: 'u_t10_greet', name: '벼락 손님', duration: 5,
          moves: [{ move: 'basic', convert: 'lightning', onFinisher: [{ k: 'chain', from: 'self', jumps: 3, range: 8, hit: { mul: 0.6, element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 4, stacks: 1 }] }, vfx: 'storm_chain' }] }],
        } },
      ] },
      { on: 'crit', cooldown: 1.5, if: [{ c: 'targetHas', status: 'shock' }], do: [{ k: 'cooldown', which: 'evade', seconds: 0.5 }] },
    ],
    text: '완벽 구르기에 성공하면 공격을 흘린 자리로 벼락이 떨어져 반지름 5에 무기 피해 200% 번개 피해와 4초 감전을 줍니다. 이후 5초 동안 기본 공격이 번개가 되고, 연속 공격의 마지막 타를 휘두르면 번개가 3번 튀며 60%와 감전을 줍니다. 감전된 적에게 치명타를 내면(1.5초마다 한 번) 구르기 재사용이 0.5초 줄어듭니다.',
    flavor: '번개가 무서워 숨던 사제가 어느 날 문밖에 나가 인사했습니다. 번개가 검을 내밀었습니다.',
  },
  {
    id: 'U_T10_2', name: '구름북채', base: 'mace2h_3_1', arena: 'T10', band: 4, qlvl: 25, weight: 60, ultimate: 'ULT_T10_2',
    mods: [inc('weaponDmg', 0.68, 0.9), inc('lightDmg', 0.18, 0.28), inc('basicDmg', 0.12, 0.2), inc('stunPower', 0.12, 0.2), inc('attackSpeed', 0.05, 0.08), rate('resLight', 0.1, 0.18)],
    moves: [
      { move: 'basic', onFinisher: [
        { k: 'strike', target: 'densest', count: 2, radius: 4, spread: 5, delay: 0.35, interval: 0.2, hit: { mul: 1, element: 'lightning', tags: ['proc', 'area'] }, vfx: 'bolt' },
        { k: 'cooldown', which: 'heavy', seconds: 1.2 },
      ] },
      { move: 'heavy', status: [{ id: 'shock', duration: 5, stacks: 2 }] },
    ],
    text: '세 박을 채운 마지막 타를 휘두르면 적이 많은 곳에 벼락 두 줄기가 떨어져 반지름 4에 각각 무기 피해 100% 번개 피해를 주고 강공격 재사용을 1.2초 줄입니다. 강공격은 맞힐 때마다 5초 감전을 2중첩 겁니다.',
    flavor: '구름 속에서 북소리가 나면 비가 온다고 했습니다. 북채를 주운 날부터 비가 그친 적이 없습니다.',
  },
  /* ── T11 백골왕 납골성 ── */
  {
    id: 'U_T11_1', name: '이름깎이', base: 'axe1h_2_1', arena: 'T11', band: 1, qlvl: 11, weight: 120, ultimate: 'ULT_T11_1',
    mods: [inc('weaponDmg', 0.36, 0.52), inc('heavyDmg', 0.1, 0.18), inc('vsLow', 0.1, 0.18), rate('leech', 0.003, 0.005, 0.001), flat('strength', 4, 8)],
    triggers: [
      { on: 'heavyHit', cooldown: 1, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'mark', duration: 8 }] }] },
      { on: 'kill', cooldown: 1.5, if: [{ c: 'targetHas', status: 'mark' }, { c: 'tag', tag: 'heavy' }], do: [
        { k: 'cooldown', which: 'heavy', seconds: 1.2 },
        { k: 'mana', amount: 4 },
        { k: 'buff', buff: { id: 'u_t11_engrave', name: '새긴 이름', duration: 4, mods: [{ stat: 'basicDmg', kind: 'inc', value: 0.15 }] } },
      ] },
    ],
    text: '강공격이 맞은 적 하나에게 8초 표식을 새깁니다(1초마다 한 번). 이미 표식이 새겨진 적을 강공격으로 처치하면(1.5초마다 한 번) 강공격 재사용이 1.2초 줄고 기력 4를 얻으며 4초 동안 기본 공격 피해가 15% 늘어납니다.',
    flavor: '묘비를 깎던 손도끼. 아직 죽지 않은 이름까지 미리 새겨 두어 주인이 쫓겨났습니다.',
  },
  {
    id: 'U_T11_2', name: '왕의 빗장뼈', base: 'sword2h_2_1', arena: 'T11', band: 4, qlvl: 26, weight: 60, ultimate: 'ULT_T11_2',
    mods: [inc('weaponDmg', 0.7, 0.92), inc('heavyDmg', 0.14, 0.24), inc('summonDmg', 0.2, 0.3), inc('armorPct', 0.1, 0.18), inc('lifePct', 0.06, 0.1), rate('resAll', 0.03, 0.06)],
    triggers: [
      { on: 'kill', do: [{ k: 'buff', buff: { id: 'u_t11_bone', name: '뼛조각', duration: 8, maxStacks: 6, mods: [{ stat: 'armorPct', kind: 'inc', value: 0.05 }] } }] },
      { on: 'heavyUse', cooldown: 3, if: [{ c: 'hasBuff', id: 'u_t11_bone' }], do: [{ k: 'summon', unit: 'spirit_blade', count: 1, life: 7, max: 3, hit: { mul: 0.45, element: 'physical', tags: ['summon'] } }] },
    ],
    text: '처치하면 8초 동안 뼛조각이 붙습니다(최대 6번 쌓임, 하나당 방어도 5%). 뼛조각이 있을 때 강공격을 쓰면(3초마다 한 번) 왕의 칼 혼 한 자루가 7초 동안 깨어납니다(최대 3, 한 대 무기 피해 45%).',
    flavor: '왕은 문을 잠글 빗장이 없자 제 뼈를 내주었습니다. 문은 잠겼고 왕은 조금 구부정해졌습니다.',
  },
  /* ── T12 흑요석 균열 성소 ── */
  {
    id: 'U_T12_1', name: '벌어진 밤', base: 'axe2h_1_1', arena: 'T12', band: 2, qlvl: 17, weight: 100, ultimate: 'ULT_T12_1',
    mods: [inc('weaponDmg', 0.5, 0.66), inc('physDmg', 0.1, 0.18), inc('area', 0.05, 0.09), inc('vsElite', 0.08, 0.14), inc('manaPct', 0.06, 0.12)],
    moves: [{ move: 'basic', onFinisher: [
      { k: 'zone', id: 'u_t12_gap', at: 'aim', radius: 5, duration: 1.2, tick: 0.4, pull: 3, fixed: true, onEnd: [{ k: 'circle', at: 'target', radius: 5, hit: { mul: 0.7, element: 'physical', tags: ['proc', 'area'], status: [{ id: 'weak', duration: 3, power: 0.15 }] }, vfx: 'riftClose' }], vfx: 'voidRift' },
    ] }],
    text: '연속 공격의 마지막 휩쓸기를 하면 조준한 곳에 반지름 5의 틈이 벌어져 1.2초 동안 적을 끌어당깁니다. 틈이 닫히며 무기 피해 70%를 주고 3초 동안 받는 피해를 15% 늘립니다.',
    flavor: '밤을 쪼개면 안에 무엇이 있을까요. 밤이 또 있었습니다. 조금 더 어두운.',
  },
  {
    id: 'U_T12_2', name: '얼굴 먹은 거울', base: 'mace1h_5_1', arena: 'T12', band: 5, qlvl: 32, weight: 45, ultimate: 'ULT_T12_2',
    mods: [inc('weaponDmg', 0.8, 1.05), inc('heavyDmg', 0.18, 0.28), rate('block', 0.06, 0.1), inc('stunPower', 0.15, 0.25), inc('shieldPower', 0.12, 0.22), rate('resAll', 0.04, 0.07)],
    triggers: [
      { on: 'block', cooldown: 0.3, do: [
        { k: 'buff', buff: { id: 'u_t12_face', name: '비친 얼굴', duration: 6 } },
        { k: 'shot', count: 3, spreadDeg: 30, speed: 34, radius: 0.8, life: 0.6, pierce: 2, aim: 'aim', hit: { mul: 0.8, element: 'physical', tags: ['proc', 'projectile'] }, vfx: 'obsidianShard' },
      ] },
      { on: 'perfectEvade', do: [{ k: 'buff', buff: { id: 'u_t12_face', name: '비친 얼굴', duration: 6 } }] },
      { on: 'heavyUse', if: [{ c: 'hasBuff', id: 'u_t12_face' }], do: [{ k: 'consume', id: 'u_t12_face', do: [{ k: 'circle', at: 'self', radius: 9, delay: 0.3, hit: { mul: 2, element: 'physical', stun: 20, tags: ['proc', 'area'], status: [{ id: 'weak', duration: 4, power: 0.2 }] }, vfx: 'mirrorTap' }] }] },
    ],
    text: '방패로 막으면(0.3초마다 한 번) 흑요석 조각 3개가 조준한 쪽으로 튀어 각각 무기 피해 80%를 줍니다. 막거나 완벽 구르기에 성공하면 6초 동안 얼굴이 비칩니다. 얼굴이 비친 동안 강공격을 쓰면 얼굴이 깨지며 거울이 울려 반지름 9에 200%를 주고 4초 동안 받는 피해를 20% 늘립니다.',
    flavor: '들여다본 이의 얼굴을 하나씩 먹었습니다. 요즘은 편식해서 토마토만 먹습니다.',
  },
  /* ── T13 마법 도서관 도시 ── */
  {
    id: 'U_T13_1', name: '읽던 자리', base: 'sword1h_5_1', arena: 'T13', band: 3, qlvl: 23, weight: 80, ultimate: 'ULT_T13_1',
    mods: [inc('weaponDmg', 0.56, 0.76), inc('skillDmg', 0.14, 0.24), inc('attackSpeed', 0.05, 0.08), inc('manaPct', 0.08, 0.14), flat('spirit', 6, 10)],
    triggers: [
      { on: 'basicHit', nth: 5, do: [{ k: 'buff', buff: { id: 'u_t13_slip', name: '쪽지', duration: 10, maxStacks: 3, mods: [{ stat: 'skillDmg', kind: 'inc', value: 0.06 }] } }] },
      { on: 'heavyUse', if: [{ c: 'hasBuff', id: 'u_t13_slip' }], do: [{
        k: 'consume', id: 'u_t13_slip',
        perStack: [{ k: 'shot', count: 2, spreadDeg: 40, speed: 30, radius: 0.8, life: 1, homingDeg: 120, aim: 'aim', hit: { mul: 0.6, element: 'physical', tags: ['proc', 'projectile'] }, vfx: 'page' }],
        do: [{ k: 'cooldown', which: 'skill', seconds: 1 }],
      }] },
    ],
    text: '기본 공격 5번째 적중마다 10초 쪽지를 얻습니다(최대 3번 쌓임, 하나당 기술 피해 6%). 쪽지가 있을 때 강공격을 쓰면 쪽지를 모두 날려 하나당 낱장 2장이 적을 쫓아 각각 무기 피해 60%를 주고 전장 기술 재사용이 1초 줄어듭니다.',
    flavor: '누군가 책갈피로 꽂아 둔 검. 뽑자마자 책이 덮였고, 결말을 아는 사람이 사라졌습니다.',
  },
  {
    id: 'U_T13_2', name: '연체 독촉', base: 'axe1h_5_1', arena: 'T13', band: 5, qlvl: 33, weight: 45, ultimate: 'ULT_T13_2',
    mods: [inc('weaponDmg', 0.8, 1.05), inc('statusDmg', 0.18, 0.3), inc('heavyDmg', 0.16, 0.26), inc('vsBoss', 0.1, 0.16), inc('attackSpeed', 0.06, 0.09), inc('goldFind', 0.15, 0.25)],
    moves: [{ move: 'basic', status: [{ id: 'bleed', chance: 0.35, duration: 4, stacks: 1 }] }],
    triggers: [
      { on: 'heavyHit', cooldown: 5, if: [{ c: 'targetHas', status: 'bleed' }], do: [
        { k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'mark', duration: 4 }] },
        { k: 'seq', steps: [{ at: 0.6, do: [BILL] }, { at: 1.2, do: [BILL] }, { at: 1.8, do: [BILL] }] },
      ] },
      { on: 'kill', cooldown: 1, if: [{ c: 'targetHas', status: 'mark' }], do: [{ k: 'mana', amount: 6 }] },
    ],
    text: '기본 공격이 35% 확률로 4초 과즙 흘림을 1중첩 겁니다. 강공격이 과즙 흘리는 적을 맞히면(5초마다 한 번) 4초 표식을 남기고 독촉장 3통이 0.6초 간격으로 표식 남은 적을 쫓아 떨어져, 반지름 3에 각각 무기 피해 90%와 과즙 흘림 1중첩을 줍니다. 표식 남은 적을 처치하면(1초마다 한 번) 기력 6을 얻습니다.',
    flavor: '사서는 친절하게 세 번 알렸습니다. 네 번째부터는 우편이 아니었습니다.',
  },
  /* ── T14 별자리 천문 성소 ── */
  {
    id: 'U_T14_1', name: '살별꼬리', base: 'sword2h_3_1', arena: 'T14', band: 2, qlvl: 19, weight: 100, ultimate: 'ULT_T14_1',
    mods: [inc('weaponDmg', 0.5, 0.68), inc('coldDmg', 0.12, 0.2), inc('heavyDmg', 0.1, 0.18), inc('moveSpeed', 0.04, 0.06), rate('resCold', 0.08, 0.15)],
    moves: [{ move: 'heavy', onUse: [{ k: 'repeat', times: 4, interval: 0.18, do: [{ k: 'strike', target: 'self', count: 1, radius: 3.5, delay: 0.5, hit: { mul: 0.45, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 3, power: 0.2 }] }, vfx: 'fallingStar' }] }] }],
    text: '강공격을 쓰면 0.18초 간격으로 네 번, 지나는 자리를 따라 별똥이 0.5초 뒤 떨어져 반지름 3.5에 각각 무기 피해 45% 냉기 피해와 3초 한기(20% 둔화)를 줍니다.',
    flavor: '칠십 년마다 오는 손님이 꼬리를 두고 갔습니다. 다음에 찾으러 온답니다.',
  },
  {
    id: 'U_T14_2', name: '하늘못', base: 'mace1h_4_1', arena: 'T14', band: 4, qlvl: 29, weight: 60, ultimate: 'ULT_T14_2',
    mods: [inc('weaponDmg', 0.68, 0.9), inc('lightDmg', 0.18, 0.28), inc('basicDmg', 0.12, 0.2), inc('duration', 0.1, 0.18), rate('block', 0.04, 0.08), inc('ultimateDmg', 0.12, 0.22)],
    moves: [{ move: 'basic', onFinisher: [
      { k: 'orbit', id: 'u_t14_star', count: 3, radius: 4.5, speed: 3, size: 0.9, hitEvery: 0.6, duration: 6, hit: { mul: 0.25, element: 'lightning', tags: ['proc', 'area'] }, vfx: 'star' },
      { k: 'buff', buff: { id: 'u_t14_pole', name: '북극성', duration: 6, mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.08 }] } },
    ] }],
    triggers: [{ on: 'heavyUse', cooldown: 3, if: [{ c: 'hasBuff', id: 'u_t14_pole' }], do: [{ k: 'shot', count: 6, speed: 30, radius: 1, life: 0.5, pierce: 3, aim: 'ring', hit: { mul: 0.8, element: 'lightning', stun: 8, tags: ['proc', 'projectile'] }, vfx: 'star' }] }],
    text: '연속 공격의 마지막 타를 휘두르면 6초 동안 북극성이 됩니다. 별 3개가 둘레를 돌며 0.6초마다 무기 피해 25% 번개 피해를 주고 받는 피해가 8% 줄어듭니다. 북극성일 때 강공격을 쓰면(3초마다 한 번) 별 6개가 사방으로 날아가 각각 80%를 줍니다.',
    flavor: '하늘이 도는 것은 이 못 하나 때문입니다. 뽑은 사람은 어지럽다는 말만 남겼습니다.',
  },
  /* ── T15 연금술 비밀 요새 ── */
  {
    id: 'U_T15_1', name: '한 방울 더', base: 'axe1h_4_1', arena: 'T15', band: 3, qlvl: 25, weight: 80, ultimate: 'ULT_T15_1',
    mods: [inc('weaponDmg', 0.56, 0.76), inc('poisonDmg', 0.12, 0.2), inc('statusChance', 0.1, 0.18), inc('heavyDmg', 0.1, 0.18), rate('resPoison', 0.1, 0.16)],
    moves: [{ move: 'basic', status: [{ id: 'poison', chance: 0.3, duration: 6, stacks: 1 }] }],
    triggers: [{ on: 'heavyHit', cooldown: 1.5, if: [{ c: 'targetHas', status: 'poison' }], do: [{ k: 'random', pick: 1, from: [
      { k: 'circle', at: 'target', radius: 4.5, hit: { mul: 1.3, element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', duration: 3, power: 0.3 }] }, vfx: 'fire_burst' },
      { k: 'circle', at: 'target', radius: 4.5, hit: { mul: 1.3, element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 4, stacks: 3 }] }, vfx: 'frost_burst' },
      { k: 'chain', from: 'target', jumps: 5, range: 8, hit: { mul: 1.3, element: 'lightning', tags: ['proc'], status: [{ id: 'shock', duration: 4, stacks: 1 }] }, vfx: 'storm_chain' },
    ] }] }],
    text: '기본 공격이 30% 확률로 6초 중독을 1중첩 겁니다. 강공격이 중독된 적을 맞히면(1.5초마다 한 번) 시약이 반응해 셋 가운데 하나가 일어납니다. 반지름 4.5에 무기 피해 130% 화염 피해와 3초 화상(초당 30%), 반지름 4.5에 130% 냉기 피해와 4초 한기 3중첩, 또는 5번 튀는 130% 번개와 4초 감전입니다.',
    flavor: '연금술사의 마지막 기록. “한 방울만 더 넣어 보자.” 그다음 쪽은 천장에 붙어 있습니다.',
  },
  {
    id: 'U_T15_2', name: '만물 막자', base: 'mace2h_5_1', arena: 'T15', band: 5, qlvl: 35, weight: 45, ultimate: 'ULT_T15_2',
    mods: [inc('weaponDmg', 0.82, 1.08), inc('whirlDmg', 0.2, 0.3), inc('heavyDmg', 0.16, 0.26), inc('poisonDmg', 0.16, 0.26), inc('area', 0.06, 0.12), inc('potionPower', 0.2, 0.3)],
    triggers: [
      { on: 'whirlTick', do: [
        { k: 'pull', at: 'self', radius: 8, strength: 1.5 },
        { k: 'buff', buff: { id: 'u_t15_dough', name: '갈린 재료', duration: 8, maxStacks: 5, consumeOn: 'heavyUse', mods: [{ stat: 'heavyDmg', kind: 'inc', value: 0.08 }] } },
      ] },
      { on: 'heavyUse', if: [{ c: 'hasBuff', id: 'u_t15_dough' }], do: [{ k: 'zone', id: 'u_t15_brew', at: 'self', radius: 6, duration: 4, tick: 0.5, delay: 0.6, hit: { mul: 0.22, element: 'poison', tags: ['proc', 'area'] }, healPct: 0.006, vfx: 'brew' }] },
    ],
    text: '휠윈드가 돌 때마다 반지름 8의 적을 조금씩 끌어당기고 8초 동안 갈린 재료가 쌓입니다(최대 5번, 하나당 강공격 피해 8%). 갈린 재료가 있을 때 강공격을 쓰면 재료를 모두 넣어 발밑에 반지름 6의 약탕이 4초 동안 끓어 0.5초마다 적에게 무기 피해 22% 독 피해를 주고 안의 아군 생명력을 0.6% 회복합니다.',
    flavor: '무엇이든 갈면 약이 된다고 믿은 요새의 막자. 요새의 절반은 이미 약입니다.',
  },
];

export const SETS_B: SetDef[] = [
  {
    id: 'SET_T09', name: '산호 잠수부의 채비', arena: 'T09',
    pieces: [
      { id: 'SET_T09_boots', name: '납덩이 신', base: 'boots_2_1', band: 1, mods: [inc('moveSpeed', 0.04, 0.07), inc('knockback', 0.1, 0.16)] },
      { id: 'SET_T09_helm', name: '놋쇠 잠수모', base: 'helm_3_1', band: 2, mods: [inc('lifePct', 0.05, 0.08), rate('resCold', 0.08, 0.12)] },
      { id: 'SET_T09_shield', name: '대왕조개 껍데기', base: 'shield_3_1', band: 2, mods: [rate('block', 0.05, 0.08), inc('lifePct', 0.03, 0.05), rate('resCold', 0.06, 0.1)] },
      { id: 'SET_T09_gloves', name: '물갈퀴 장갑', base: 'gloves_4_1', band: 3, mods: [inc('attackSpeed', 0.04, 0.07), inc('whirlDmg', 0.08, 0.14)] },
      { id: 'SET_T09_armor', name: '산호 비늘옷', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.2, 0.32), inc('lifePct', 0.06, 0.1), inc('manaPct', 0.06, 0.1)] },
    ],
    bonuses: [
      { count: 2, text: '휠윈드 피해가 18%, 냉기 저항이 15% 늘어납니다.', mods: [{ stat: 'whirlDmg', kind: 'inc', value: 0.18 }, { stat: 'resCold', kind: 'flat', value: 0.15 }] },
      {
        count: 4, text: '휠윈드가 4번째 돌 때마다 물결 4갈래가 사방으로 길이 10까지 나가 각각 무기 피해 80% 냉기 피해를 주고 밀어내며, 기력 6을 돌려받습니다.',
        triggers: [{ on: 'whirlTick', nth: 4, do: [
          { k: 'wave', length: 10, width: 4, speed: 24, count: 4, spreadDeg: 270, hit: { mul: 0.8, element: 'cold', knock: 1, tags: ['proc', 'area'] }, vfx: 'tideWave' },
          { k: 'mana', amount: 6 },
        ] }],
      },
    ],
    flavor: '잠수부는 매일 같은 깊이까지 내려갔습니다. 어느 날 바닥이 먼저 올라왔습니다.',
  },
  {
    id: 'SET_T10', name: '번개지기의 제복', arena: 'T10',
    pieces: [
      { id: 'SET_T10_belt', name: '접지 사슬띠', base: 'belt_2_1', band: 1, mods: [inc('lifePct', 0.04, 0.07), rate('resLight', 0.06, 0.1)] },
      { id: 'SET_T10_gloves', name: '고무나무 장갑', base: 'gloves_3_1', band: 1, mods: [inc('attackSpeed', 0.03, 0.06), inc('lightDmg', 0.06, 0.1)] },
      { id: 'SET_T10_boots', name: '불꽃 튀는 나막신', base: 'boots_4_1', band: 2, mods: [inc('moveSpeed', 0.06, 0.09), dist('evadeDistance', 0.4, 0.7)] },
      { id: 'SET_T10_helm', name: '피뢰침 모자', base: 'helm_4_1', band: 3, mods: [inc('armorPct', 0.12, 0.2), rate('critChance', 0.03, 0.05), rate('resLight', 0.08, 0.12)] },
      { id: 'SET_T10_armor', name: '뇌우 예장', base: 'armor_5_1', band: 5, mods: [inc('armorPct', 0.22, 0.34), inc('lifePct', 0.08, 0.12), rate('critDamage', 0.12, 0.2)] },
    ],
    bonuses: [
      { count: 2, text: '번개 피해가 15%, 번개 저항이 20% 늘어납니다.', mods: [{ stat: 'lightDmg', kind: 'inc', value: 0.15 }, { stat: 'resLight', kind: 'flat', value: 0.2 }] },
      { count: 3, text: '치명타가 30% 확률로 4초 감전을 겁니다(0.5초마다 한 번).', triggers: [{ on: 'crit', chance: 0.3, cooldown: 0.5, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'shock', duration: 4, stacks: 1 }] }] }] },
      {
        count: 5, text: '감전된 적을 처치하면(1초마다 한 번) 가장 가까운 적에게 벼락이 떨어져 반지름 4에 무기 피해 130% 번개 피해와 4초 감전을 주고, 3초 동안 이동 속도와 공격 속도가 10% 오릅니다.',
        triggers: [{ on: 'kill', cooldown: 1, if: [{ c: 'targetHas', status: 'shock' }], do: [
          { k: 'strike', target: 'nearest', count: 1, radius: 4, delay: 0.25, hit: { mul: 1.3, element: 'lightning', tags: ['proc', 'area'], status: [{ id: 'shock', duration: 4, stacks: 1 }] }, vfx: 'bolt' },
          { k: 'buff', buff: { id: 'set_t10_relay', name: '이어 치기', duration: 3, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.1 }, { stat: 'attackSpeed', kind: 'inc', value: 0.1 }] } },
        ] }],
      },
    ],
    flavor: '맑은 날 출근하면 결근으로 칩니다.',
  },
  {
    id: 'SET_T11', name: '묘지기의 상복', arena: 'T11',
    pieces: [
      { id: 'SET_T11_gloves', name: '흙 묻은 목장갑', base: 'gloves_3_1', band: 1, mods: [inc('attackSpeed', 0.04, 0.07), inc('vsLow', 0.08, 0.14)] },
      { id: 'SET_T11_boots', name: '조용한 짚신', base: 'boots_3_1', band: 2, mods: [inc('moveSpeed', 0.06, 0.09), rate('evasion', 0.02, 0.04)] },
      { id: 'SET_T11_belt', name: '유골함 끈', base: 'belt_3_1', band: 3, mods: [inc('lifePct', 0.06, 0.09), inc('summonDmg', 0.1, 0.16)] },
      { id: 'SET_T11_armor', name: '검은 두루마기', base: 'armor_3_1', band: 4, mods: [inc('armorPct', 0.22, 0.34), inc('lifePct', 0.08, 0.12), rate('resAll', 0.03, 0.05)] },
    ],
    bonuses: [
      { count: 2, text: '무른 적 상대 피해와 보호막 세기가 15%씩 늘어납니다.', mods: [{ stat: 'vsLow', kind: 'inc', value: 0.15 }, { stat: 'shieldPower', kind: 'inc', value: 0.15 }] },
      {
        count: 4, text: '8번째 처치마다 최대 생명력 6%의 보호막을 5초 동안 얻습니다. 생명력이 35% 아래로 내려가면(30초마다 한 번) 과육 골렘이 무덤에서 나와 10초 동안 앞을 막습니다(한 대 무기 피해 90%).',
        triggers: [
          { on: 'kill', nth: 8, do: [{ k: 'shield', pctLife: 0.06, duration: 5 }] },
          { on: 'lowLife', cooldown: 30, do: [{ k: 'summon', unit: 'golem', count: 1, life: 10, max: 1, hit: { mul: 0.9, element: 'physical', stun: 12, tags: ['summon'] } }] },
        ],
      },
    ],
    flavor: '무덤은 하나 남겨 둡니다. 예의상.',
  },
  {
    id: 'SET_T12', name: '균열 순례자의 겉옷', arena: 'T12',
    pieces: [
      { id: 'SET_T12_belt', name: '금 간 허리띠', base: 'belt_2_1', band: 1, mods: [inc('lifePct', 0.04, 0.07), inc('heavyDmg', 0.06, 0.1)] },
      { id: 'SET_T12_boots', name: '틈 건너는 신', base: 'boots_4_1', band: 2, mods: [inc('moveSpeed', 0.06, 0.09), dist('evadeDistance', 0.4, 0.8)] },
      { id: 'SET_T12_gloves', name: '흑요석 골무', base: 'gloves_5_1', band: 3, mods: [inc('attackSpeed', 0.04, 0.07), inc('physDmg', 0.08, 0.14)] },
      { id: 'SET_T12_helm', name: '두 쪽 난 가면', base: 'helm_5_1', band: 4, mods: [inc('armorPct', 0.15, 0.25), rate('critDamage', 0.12, 0.2), inc('area', 0.04, 0.07)] },
    ],
    bonuses: [
      { count: 2, text: '강공격 피해가 15%, 물리 피해가 10% 늘어납니다.', mods: [{ stat: 'heavyDmg', kind: 'inc', value: 0.15 }, { stat: 'physDmg', kind: 'inc', value: 0.1 }] },
      {
        count: 4, text: '두 번째 강공격마다 1초 뒤 선 자리에서 균열이 되울려 반지름 7에 무기 피해 150%를 주고 3초 동안 받는 피해를 15% 늘리며, 강공격 재사용이 1초 줄어듭니다.',
        triggers: [{ on: 'heavyUse', nth: 2, do: [{ k: 'seq', steps: [{ at: 1, do: [
          { k: 'circle', at: 'self', radius: 7, hit: { mul: 1.5, element: 'physical', stun: 15, tags: ['proc', 'area'], status: [{ id: 'weak', duration: 3, power: 0.15 }] }, vfx: 'riftClose' },
          { k: 'cooldown', which: 'heavy', seconds: 1 },
        ] }] }] }],
      },
    ],
    flavor: '순례자는 같은 길을 두 번 걷습니다. 한 번은 이쪽에서, 한 번은 저쪽에서.',
  },
  {
    id: 'SET_T13', name: '야간 사서의 근무복', arena: 'T13',
    pieces: [
      { id: 'SET_T13_gloves', name: '잉크 밴 토시', base: 'gloves_4_1', band: 1, mods: [inc('attackSpeed', 0.03, 0.06), inc('skillDmg', 0.06, 0.1)] },
      { id: 'SET_T13_belt', name: '대출증 허리띠', base: 'belt_4_1', band: 1, mods: [inc('manaPct', 0.05, 0.08), inc('weaponXp', 0.05, 0.08)] },
      { id: 'SET_T13_boots', name: '정숙 덧신', base: 'boots_4_1', band: 2, mods: [inc('moveSpeed', 0.06, 0.09), rate('evasion', 0.02, 0.04)] },
      { id: 'SET_T13_helm', name: '돋보기 두건', base: 'helm_4_1', band: 3, mods: [inc('skillDmg', 0.08, 0.14), inc('cardLuck', 0.06, 0.1), rate('resAll', 0.03, 0.05)] },
      { id: 'SET_T13_armor', name: '만 권 누비옷', base: 'armor_4_1', band: 5, mods: [inc('armorPct', 0.2, 0.32), inc('manaPct', 0.08, 0.12), flat('spirit', 8, 12)] },
    ],
    bonuses: [
      { count: 2, text: '기술 피해가 15%, 경험치 획득이 6% 늘어납니다.', mods: [{ stat: 'skillDmg', kind: 'inc', value: 0.15 }, { stat: 'xpGain', kind: 'inc', value: 0.06 }] },
      { count: 3, text: '최대 기력이 12% 늘고 재사용이 6% 줄어듭니다.', mods: [{ stat: 'manaPct', kind: 'inc', value: 0.12 }, { stat: 'cooldown', kind: 'inc', value: -0.06 }] },
      {
        count: 5, text: '전장 기술을 쓰면 강공격 재사용이 3초 줄고, 책장 4장이 6초 동안 둘레를 돌며 0.5초마다 무기 피해 30%를 줍니다.',
        triggers: [{ on: 'skillUse', do: [
          { k: 'cooldown', which: 'heavy', seconds: 3 },
          { k: 'orbit', id: 'set_t13_pages', count: 4, radius: 5, speed: 3, size: 1, hitEvery: 0.5, duration: 6, hit: { mul: 0.3, element: 'physical', tags: ['proc', 'area'] }, vfx: 'page' },
        ] }],
      },
    ],
    flavor: '폐관 시간입니다. 책도, 손님도, 이제 그만 움직여 주세요.',
  },
  {
    id: 'SET_T14', name: '별 세는 이의 밤옷', arena: 'T14',
    pieces: [
      { id: 'SET_T14_boots', name: '지붕 위 버선', base: 'boots_1_1', band: 1, mods: [inc('moveSpeed', 0.05, 0.08), inc('xpGain', 0.02, 0.04)] },
      { id: 'SET_T14_gloves', name: '눈금 장갑', base: 'gloves_4_1', band: 2, mods: [inc('attackSpeed', 0.04, 0.07), inc('ultimateDmg', 0.06, 0.1)] },
      { id: 'SET_T14_helm', name: '별자리 고깔', base: 'helm_4_1', band: 3, mods: [inc('manaPct', 0.06, 0.1), rate('critChance', 0.03, 0.05), rate('resCold', 0.06, 0.1)] },
      { id: 'SET_T14_armor', name: '밤하늘 도포', base: 'armor_5_1', band: 4, mods: [inc('armorPct', 0.2, 0.3), inc('lifePct', 0.06, 0.1), inc('ultimateDmg', 0.08, 0.14)] },
    ],
    bonuses: [
      { count: 2, text: '궁극 피해가 18%, 최대 기력이 8% 늘어납니다.', mods: [{ stat: 'ultimateDmg', kind: 'inc', value: 0.18 }, { stat: 'manaPct', kind: 'inc', value: 0.08 }] },
      {
        count: 4, text: '6번째 처치마다 적이 많은 곳에 별이 떨어져 반지름 4에 무기 피해 100% 냉기 피해를 주고 궁극 재사용이 0.6초 줄어듭니다. 궁극을 쓰면 8초 동안 치명 확률이 10% 오르고 4번째 기본 공격 적중마다 별이 하나 더 떨어져 반지름 3에 80% 냉기 피해를 줍니다.',
        triggers: [
          { on: 'kill', nth: 6, do: [
            { k: 'strike', target: 'densest', count: 1, radius: 4, delay: 0.4, hit: { mul: 1, element: 'cold', tags: ['proc', 'area'] }, vfx: 'fallingStar' },
            { k: 'cooldown', which: 'ultimate', seconds: 0.6 },
          ] },
          { on: 'ultimateUse', do: [{ k: 'buff', buff: {
            id: 'set_t14_shower', name: '별 쏟아지는 밤', duration: 8, mods: [{ stat: 'critChance', kind: 'flat', value: 0.1 }],
            triggers: [{ on: 'basicHit', nth: 4, do: [{ k: 'strike', target: 'target', count: 1, radius: 3, delay: 0.25, hit: { mul: 0.8, element: 'cold', tags: ['proc', 'area'] }, vfx: 'fallingStar' }] }],
          } }] },
        ],
      },
    ],
    flavor: '“구천구백구십팔, 구천구백구십구…” 말을 걸지 마세요. 처음부터 다시 셉니다.',
  },
  {
    id: 'SET_T15', name: '조수의 실험복', arena: 'T15',
    pieces: [
      { id: 'SET_T15_gloves', name: '삭은 고무장갑', base: 'gloves_3_1', band: 1, mods: [inc('attackSpeed', 0.04, 0.07), inc('statusChance', 0.06, 0.1)] },
      { id: 'SET_T15_belt', name: '시험관 탄띠', base: 'belt_5_1', band: 2, mods: [inc('lifePct', 0.04, 0.07), inc('potionPower', 0.12, 0.18)] },
      { id: 'SET_T15_boots', name: '엎지름 방지화', base: 'boots_3_1', band: 1, mods: [inc('moveSpeed', 0.06, 0.09), rate('resPoison', 0.08, 0.12)] },
      { id: 'SET_T15_helm', name: '김 서린 보안경', base: 'helm_5_1', band: 3, mods: [inc('armorPct', 0.15, 0.25), inc('statusDmg', 0.1, 0.16), inc('duration', 0.05, 0.08)] },
      { id: 'SET_T15_armor', name: '얼룩 실험 가운', base: 'armor_4_1', band: 5, mods: [inc('armorPct', 0.22, 0.34), inc('lifePct', 0.08, 0.12), rate('resAll', 0.04, 0.06)] },
    ],
    bonuses: [
      { count: 2, text: '지속 피해가 15%, 물약 효과가 20% 늘어납니다.', mods: [{ stat: 'statusDmg', kind: 'inc', value: 0.15 }, { stat: 'potionPower', kind: 'inc', value: 0.2 }] },
      { count: 3, text: '기본 공격이 20% 확률로 6초 중독을 1중첩 겁니다(0.3초마다 한 번).', triggers: [{ on: 'basicHit', chance: 0.2, cooldown: 0.3, do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'poison', duration: 6, stacks: 1 }] }] }] },
      {
        count: 5, text: '중독된 적을 처치하면(2초마다 한 번) 실험이 성공합니다. 화염·냉기·독 웅덩이 가운데 하나가 그 자리에 반지름 4로 4초 남아 0.5초마다 무기 피해 25%를 주고, 4초 동안 주는 피해가 12% 늘어납니다.',
        triggers: [{ on: 'kill', cooldown: 2, if: [{ c: 'targetHas', status: 'poison' }], do: [
          { k: 'random', pick: 1, from: [
            { k: 'zone', id: 'set_t15_pool', at: 'killSpot', radius: 4, duration: 4, tick: 0.5, max: 2, hit: { mul: 0.25, element: 'fire', tags: ['proc', 'area'] }, vfx: 'lava' },
            { k: 'zone', id: 'set_t15_pool', at: 'killSpot', radius: 4, duration: 4, tick: 0.5, max: 2, hit: { mul: 0.25, element: 'cold', tags: ['proc', 'area'] }, vfx: 'frost' },
            { k: 'zone', id: 'set_t15_pool', at: 'killSpot', radius: 4, duration: 4, tick: 0.5, max: 2, hit: { mul: 0.25, element: 'poison', tags: ['proc', 'area'] }, vfx: 'brew' },
          ] },
          { k: 'buff', buff: { id: 'set_t15_eureka', name: '이거다', duration: 4, mods: [{ stat: 'damage', kind: 'inc', value: 0.12 }] } },
        ] }],
      },
    ],
    flavor: '실패는 성공의 어머니. 조수는 그 집의 막내였습니다.',
  },
];
