// 무기 유형 6종의 연속기·강공격·고유 성질. clip은 실제 무기 그래프의 원본 시간, speed는 재생 배속이다.
// 강공격의 speed는 H의 Hit 마커가 본 타격 시각과 맞도록 clip.hit ÷ (hitDelay + 본 타격까지)로 정했다. 공격 속도는 강공격의 준비 동작(hitDelay)만 줄인다(heavyTiming).
// arcDeg·angleDeg는 조준 방향을 가운데 둔 전체 각도다. 사거리는 시전자 중심에서 적의 몸 가장자리까지 잰다.
import type { SwingDef, WeaponClass, WeaponClassDef } from '@/core/contracts';

type Clip = SwingDef['clip'];
const SWORD1_AB: Clip = { duration: 0.95, hit: 0.417 };
const SWORD2_AB: Clip = { duration: 1, hit: 0.467 };
const AXE1_A: Clip = { duration: 1, hit: 0.5 };
const AXE1_B: Clip = { duration: 1, hit: 0.467 };
const AXE2_AB: Clip = { duration: 1, hit: 0.467 };
const MACE1_A: Clip = { duration: 1, hit: 0.533 };
const MACE1_B: Clip = { duration: 1, hit: 0.5 };
const MACE2_A: Clip = { duration: 1.1, hit: 0.6 };
const MACE2_B: Clip = { duration: 1.1, hit: 0.567 };
// 마지막 타는 A·B와 다른 클립을 쓴다: H(강공격 한 번 휘두르기) 또는 Whirlwind 한 바퀴
const SWORD2_H: Clip = { duration: 1.7, hit: 0.867 };
const AXE1_H: Clip = { duration: 1.567, hit: 0.867 };
const MACE1_H: Clip = { duration: 1.633, hit: 0.867 };
const MACE2_H: Clip = { duration: 1.7, hit: 0.9 };
const WHIRL_TURN: Clip = { duration: 0.5, hit: 0.225 };

export const WEAPON_CLASS_DEFS: Record<WeaponClass, WeaponClassDef> = {
  sword1h: {
    id: 'sword1h', name: '한손검', hands: 1, blurb: '빠른 다섯 번. 마지막 찌르기가 급소를 꿰뚫고, 마지막 타 효과의 피해가 50% 높습니다.', comboReset: 0.45, baseCrit: 0.08, impact: 'slash',
    combo: [
      { clip: SWORD1_AB, speed: 2.1, range: 6.2, arcDeg: 120, max: 5, mul: 0.73, lunge: 0.6, knock: 0.4, stun: 3, manaGain: 2, pose: 'slashR' },
      { clip: SWORD1_AB, speed: 2.1, range: 6.2, arcDeg: 120, max: 5, mul: 0.73, lunge: 0.6, knock: 0.4, stun: 3, manaGain: 2, pose: 'slashL' },
      { clip: SWORD1_AB, speed: 2.15, range: 6.2, arcDeg: 130, max: 5, mul: 0.8, lunge: 0.8, knock: 0.5, stun: 4, manaGain: 2, pose: 'slashR' },
      { clip: SWORD1_AB, speed: 2.15, range: 6.2, arcDeg: 150, max: 6, mul: 0.86, lunge: 0.8, knock: 0.5, stun: 4, manaGain: 2, pose: 'slashL' },
      { clip: SWORD1_AB, speed: 1.9, range: 8, arcDeg: 40, max: 4, mul: 1.51, lunge: 2.2, knock: 1.5, stun: 10, manaGain: 4, pose: 'thrust' },
    ],
    heavy: {
      name: '꼭지 찌르기',
      desc: '앞으로 9스터드를 0.14초 간격으로 세 번 찌르고(한 번에 무기 피해 50%) 마지막에 130%로 깊이 찌릅니다. 마지막 찌르기는 치명 확률이 40% 높습니다.',
      clip: { duration: 1.7, hit: 1.033 }, speed: 1.565, pose: 'thrust', hitDelay: 0.24, lock: 0.88, cooldown: 3.5, mana: 14,
      effects: [
        {
          k: 'seq',
          steps: [
            { at: 0, do: [{ k: 'line', length: 9, width: 2.4, hit: { mul: 0.5, tags: ['heavy'], stun: 4, knock: 0.2 }, vfx: 'thrust' }] },
            { at: 0.14, do: [{ k: 'line', length: 9, width: 2.4, hit: { mul: 0.5, tags: ['heavy'], stun: 4, knock: 0.2 }, vfx: 'thrust' }] },
            { at: 0.28, do: [{ k: 'line', length: 9, width: 2.4, hit: { mul: 0.5, tags: ['heavy'], stun: 4, knock: 0.2 }, vfx: 'thrust' }] },
            { at: 0.42, do: [{ k: 'line', length: 9, width: 3, hit: { mul: 1.3, tags: ['heavy'], crit: 0.4, stun: 14, knock: 2 }, vfx: 'thrustBig' }] },
          ],
        },
      ],
      ai: { range: 8, minEnemies: 1 },
    },
    passive: {
      name: '벼린 손목',
      desc: '치명 피해 +15%. 치명타를 내면 대상에게 4초 동안 표식을 남깁니다. 표식 대상은 치명타를 10% 더 잘 맞습니다.',
      mods: [{ stat: 'critDamage', kind: 'flat', value: 0.15 }],
      triggers: [{ on: 'crit', do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'mark', chance: 1, duration: 4, power: 0.1 }] }] }],
    },
  },

  sword2h: {
    id: 'sword2h', name: '양손검', hands: 2, blurb: '세 번 만에 크게 베고, 멀리 파고듭니다.', comboReset: 0.55, baseCrit: 0.08, impact: 'slash',
    combo: [
      { clip: SWORD2_AB, speed: 1.9, range: 7, arcDeg: 130, max: 5, mul: 0.75, lunge: 0.8, knock: 0.8, stun: 7, manaGain: 3, pose: 'slashR' },
      { clip: SWORD2_AB, speed: 1.9, range: 7, arcDeg: 130, max: 5, mul: 0.75, lunge: 0.8, knock: 0.8, stun: 7, manaGain: 3, pose: 'slashL' },
      { clip: SWORD2_H, speed: 2.6, range: 7.5, arcDeg: 160, max: 7, mul: 1.1, lunge: 1.8, knock: 1.6, stun: 12, manaGain: 4.5, pose: 'slashR' },
    ],
    heavy: {
      name: '이랑 가르기',
      desc: '조준한 쪽으로 9스터드 돌진하며 지나간 적을 무기 피해 60%로 베고, 멈춘 자리에서 200도를 140%로 크게 벱니다. 마지막 베기는 대상 12까지 맞습니다.',
      clip: { duration: 1.7, hit: 0.867 }, speed: 1.72, pose: 'slashR', hitDelay: 0.28, lock: 0.96, cooldown: 4.5, mana: 18,
      effects: [
        {
          k: 'dash', toward: 'aim', distance: 9, speed: 40, width: 3, hit: { mul: 0.6, tags: ['heavy'], stun: 8, knock: 0.5 }, vfx: 'dashSlash',
          end: [{ k: 'arc', range: 7.5, angleDeg: 200, max: 12, hit: { mul: 1.4, tags: ['heavy', 'area'], stun: 18, knock: 2.4 }, vfx: 'slashBig' }],
        },
      ],
      ai: { range: 11, minEnemies: 2 },
    },
    passive: {
      name: '결 가르기',
      desc: '생명력이 90% 이상인 적에게 피해 +15%. 치명타를 내면 대상이 3초 동안 피해를 10% 더 받습니다.',
      mods: [{ stat: 'vsFull', kind: 'inc', value: 0.15 }],
      triggers: [{ on: 'crit', do: [{ k: 'status', at: 'target', radius: 0.5, max: 1, apply: [{ id: 'weak', chance: 1, duration: 3, power: 0.1 }] }] }],
    },
  },

  axe1h: {
    id: 'axe1h', name: '한손도끼', hands: 1, blurb: '짧고 깊게 찍어 과즙을 빼냅니다. 마지막 타 효과의 피해가 50% 높습니다.', comboReset: 0.5, baseCrit: 0.07, impact: 'chop',
    combo: [
      { clip: AXE1_A, speed: 1.85, range: 5.4, arcDeg: 100, max: 4, mul: 0.8, lunge: 0.9, knock: 0.3, stun: 4, manaGain: 2.5, pose: 'slashR' },
      { clip: AXE1_B, speed: 1.85, range: 5.4, arcDeg: 100, max: 4, mul: 0.8, lunge: 0.9, knock: 0.3, stun: 4, status: [{ id: 'bleed', chance: 1, stacks: 1 }], manaGain: 2.5, pose: 'slashL' },
      { clip: AXE1_A, speed: 1.85, range: 5.4, arcDeg: 110, max: 4, mul: 0.88, lunge: 0.9, knock: 0.4, stun: 5, manaGain: 2.5, pose: 'slashR' },
      { clip: AXE1_H, speed: 2.6, range: 5.8, arcDeg: 80, max: 3, mul: 1.36, lunge: 1.6, knock: 0.2, stun: 12, status: [{ id: 'bleed', chance: 1, stacks: 2 }], manaGain: 4, pose: 'overhead' },
    ],
    heavy: {
      name: '쪼개 찍기',
      desc: '조준한 쪽으로 최대 6스터드 뛰어올라 0.35초 뒤 앞쪽 70도를 무기 피해 260%로 찍습니다. 대상 3까지 맞고 과즙 흘림 3중첩을 남깁니다.',
      clip: { duration: 1.567, hit: 0.867 }, speed: 1.7, pose: 'overhead', hitDelay: 0.16, lock: 0.9, cooldown: 4, mana: 16,
      effects: [
        {
          k: 'leap', distance: 6, time: 0.35, vfx: 'leapChop',
          land: [{ k: 'arc', range: 5, angleDeg: 70, max: 3, hit: { mul: 2.6, tags: ['heavy'], stun: 20, knock: 0.6, status: [{ id: 'bleed', chance: 1, stacks: 3 }] }, vfx: 'chopBig' }],
        },
      ],
      ai: { range: 9, minEnemies: 1 },
    },
    passive: {
      name: '깊은 홈',
      desc: '상태 피해 +15%. 과즙을 흘리는 적을 강공격으로 맞히면 과즙이 터져 반경 3스터드에 무기 피해 45%를 줍니다. 0.5초에 한 번.',
      mods: [{ stat: 'statusDmg', kind: 'inc', value: 0.15 }],
      triggers: [{ on: 'heavyHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'bleed' }], do: [{ k: 'explode', radius: 3, hit: { mul: 0.45, tags: ['proc', 'area'] }, vfx: 'juiceBurst' }] }],
    },
  },

  axe2h: {
    id: 'axe2h', name: '양손도끼', hands: 2, blurb: '한 번에 쓸어 담고, 쓰러뜨릴수록 빨라집니다.', comboReset: 0.6, baseCrit: 0.06, impact: 'chop',
    combo: [
      { clip: AXE2_AB, speed: 1.5, range: 6.8, arcDeg: 160, max: 6, mul: 0.7, lunge: 0.6, knock: 0.8, stun: 7, status: [{ id: 'bleed', chance: 0.2, stacks: 1 }], manaGain: 3.5, pose: 'slashR' },
      { clip: AXE2_AB, speed: 1.5, range: 6.8, arcDeg: 160, max: 6, mul: 0.7, lunge: 0.6, knock: 0.8, stun: 7, status: [{ id: 'bleed', chance: 0.2, stacks: 1 }], manaGain: 3.5, pose: 'slashL' },
      { clip: WHIRL_TURN, speed: 0.65, range: 7, arcDeg: 360, max: 10, mul: 1, lunge: 0.4, knock: 1.4, stun: 16, status: [{ id: 'bleed', chance: 1, stacks: 1 }], manaGain: 5, pose: 'spin' },
    ],
    heavy: {
      name: '거두어 베기',
      desc: '반경 9스터드의 적을 4스터드 끌어당기고 0.24초 뒤 둘레 8스터드를 무기 피해 140%로 벱니다. 대상 12까지 맞고 과즙 흘림 2중첩을 남깁니다.',
      clip: { duration: 1.7, hit: 0.867 }, speed: 1.6, pose: 'spin', hitDelay: 0.3, lock: 1.02, cooldown: 5, mana: 20,
      effects: [
        {
          k: 'seq',
          steps: [
            { at: 0, do: [{ k: 'pull', at: 'self', radius: 9, strength: 4 }] },
            { at: 0.24, do: [{ k: 'circle', at: 'self', radius: 8, max: 12, hit: { mul: 1.4, tags: ['heavy', 'area'], stun: 18, knock: 1, status: [{ id: 'bleed', chance: 1, stacks: 2 }] }, vfx: 'sweepBig' }] },
          ],
        },
      ],
      ai: { range: 7, minEnemies: 3 },
    },
    passive: {
      name: '탄력',
      desc: '적을 처치할 때마다 3.5초 동안 공격 속도 +3%, 범위 +3%(6중첩)를 얻고 강공격 재사용이 0.2초 줄어듭니다. 한 번에 여럿을 쓰러뜨리면 그만큼 더 얻습니다.',
      triggers: [
        {
          on: 'kill',
          do: [
            { k: 'buff', buff: { id: 'axe2h_momentum', name: '탄력', duration: 3.5, maxStacks: 6, target: 'self', icon: 'momentum', mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.03 }, { stat: 'area', kind: 'inc', value: 0.03 }] } },
            { k: 'cooldown', which: 'heavy', seconds: 0.2 },
          ],
        },
      ],
    },
  },

  mace1h: {
    id: 'mace1h', name: '한손둔기', hands: 1, blurb: '단단히 때려 멈춰 세우고, 밀어붙입니다. 마지막 타 효과의 피해가 50% 높습니다.', comboReset: 0.55, baseCrit: 0.05, impact: 'smash',
    combo: [
      { clip: MACE1_A, speed: 1.75, range: 5.8, arcDeg: 120, max: 5, mul: 0.88, lunge: 0.6, knock: 0.8, stun: 10, manaGain: 2.5, pose: 'slashR' },
      { clip: MACE1_B, speed: 1.75, range: 5.8, arcDeg: 120, max: 5, mul: 0.88, lunge: 0.6, knock: 0.8, stun: 10, manaGain: 2.5, pose: 'slashL' },
      { clip: MACE1_A, speed: 1.75, range: 5.8, arcDeg: 120, max: 5, mul: 0.94, lunge: 0.8, knock: 1, stun: 12, manaGain: 2.5, pose: 'slashR' },
      { clip: MACE1_H, speed: 2.4, range: 5.8, arcDeg: 160, max: 6, mul: 1.62, lunge: 1, knock: 2.2, stun: 30, manaGain: 4, pose: 'overhead' },
    ],
    heavy: {
      name: '방패 밀치기',
      desc: '조준한 쪽으로 5.5스터드 들이받아 무기 피해 90%를 주고 밀어냅니다. 멈추면 앞쪽 120도를 160%로 내려칩니다. 2.5초 동안 막기 확률 +15%, 받는 피해 -10%. 방패가 없으면 어깨로 들이받습니다.',
      clip: { duration: 1.633, hit: 0.867 }, speed: 1.9, pose: 'overhead', hitDelay: 0.28, lock: 0.84, cooldown: 4.5, mana: 16,
      effects: [
        { k: 'buff', buff: { id: 'mace1h_brace', name: '버팀', duration: 2.5, maxStacks: 1, target: 'self', icon: 'brace', mods: [{ stat: 'block', kind: 'flat', value: 0.15 }, { stat: 'damageTaken', kind: 'inc', value: -0.1 }] } },
        {
          k: 'dash', toward: 'aim', distance: 5.5, speed: 32, width: 4, hit: { mul: 0.9, tags: ['heavy'], stun: 45, knock: 3 }, vfx: 'shieldBash',
          end: [{ k: 'arc', range: 5.6, angleDeg: 120, max: 6, hit: { mul: 1.6, tags: ['heavy'], stun: 30, knock: 3 }, vfx: 'smashBig' }],
        },
      ],
      ai: { range: 8, minEnemies: 1 },
    },
    passive: {
      name: '옹골참',
      desc: '막기 확률 +5%, 기절 누적 +15%. 공격을 막으면 강공격 재사용이 1초 줄어듭니다. 0.5초에 한 번.',
      mods: [{ stat: 'block', kind: 'flat', value: 0.05 }, { stat: 'stunPower', kind: 'inc', value: 0.15 }],
      triggers: [{ on: 'block', cooldown: 0.5, do: [{ k: 'cooldown', which: 'heavy', seconds: 1 }] }],
    },
  },

  mace2h: {
    id: 'mace2h', name: '양손둔기', hands: 2, blurb: '느리게 들어 올려, 땅까지 울립니다.', comboReset: 0.7, baseCrit: 0.05, impact: 'smash',
    combo: [
      { clip: MACE2_A, speed: 1.15, range: 6.4, arcDeg: 120, max: 5, mul: 1.2, lunge: 0.6, knock: 1.6, stun: 22, manaGain: 5.5, pose: 'slashR' },
      { clip: MACE2_B, speed: 1.15, range: 6.4, arcDeg: 120, max: 5, mul: 1.2, lunge: 0.6, knock: 1.6, stun: 22, manaGain: 5.5, pose: 'slashL' },
      { clip: MACE2_H, speed: 1.6, range: 5.6, arcDeg: 360, max: 9, mul: 1.95, lunge: 0.6, knock: 2.8, stun: 56, manaGain: 7, pose: 'smash' },
    ],
    heavy: {
      name: '땅울림',
      desc: '땅을 내려쳐 둘레 4.5스터드에 무기 피해 120%를 주고, 조준한 쪽으로 14스터드까지 나아가는 폭 5스터드의 충격파로 95%를 더 줍니다.',
      clip: { duration: 1.7, hit: 0.9 }, speed: 1.45, pose: 'smash', hitDelay: 0.62, lock: 1.12, cooldown: 5.5, mana: 20,
      effects: [
        { k: 'circle', at: 'self', radius: 4.5, max: 10, hit: { mul: 1.2, tags: ['heavy', 'area'], stun: 40, knock: 2 }, vfx: 'groundSmash' },
        { k: 'wave', length: 14, width: 5, speed: 28, count: 1, hit: { mul: 0.95, tags: ['heavy', 'area'], stun: 30, knock: 2.5 }, vfx: 'quake' },
      ],
      ai: { range: 10, minEnemies: 2 },
    },
    passive: {
      name: '여진',
      desc: '밀어내는 거리 +20%, 받는 피해 -6%. 기절한 적을 기본 공격이나 강공격으로 맞히면 그 자리 반경 3스터드에 무기 피해 30%를 더 줍니다(대상 6). 각각 0.6초에 한 번.',
      mods: [{ stat: 'knockback', kind: 'inc', value: 0.2 }, { stat: 'damageTaken', kind: 'inc', value: -0.06 }],
      triggers: [
        { on: 'basicHit', cooldown: 0.6, if: [{ c: 'targetHas', status: 'stun' }], do: [{ k: 'circle', at: 'target', radius: 3, max: 6, hit: { mul: 0.3, tags: ['proc', 'area'] }, vfx: 'aftershock' }] },
        { on: 'heavyHit', cooldown: 0.6, if: [{ c: 'targetHas', status: 'stun' }], do: [{ k: 'circle', at: 'target', radius: 3, max: 6, hit: { mul: 0.3, tags: ['proc', 'area'] }, vfx: 'aftershock' }] },
      ],
    },
  },
};
