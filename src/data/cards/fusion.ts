// 융합 카드 15장(계열 조합마다 하나). 두 카드의 움직임이 하나로 합쳐진 새 행동이다. 2·3번째 값은 장신구의 계열 등급 몫이다.
import type { CardDef, Effect } from '@/core/contracts';

// proc를 맨 앞에 적는다. 뒤의 꼬리표는 피해 능력치(강공격·휠윈드·소환물)와 빙결 파쇄만 정하고 heavyHit 따위를 부르지 않는다.
// dash는 기본 공격 시작(basicUse)과 구르기(evade)에만 쓴다. 적중·처치 뒤의 자기 이동은 서버 확정을 기다려야 해서 쓰지 않는다.
// onHit·onEnd·onTrigger 안의 target은 그 투사체·장판·덫의 자리다.

// 언 적과 취약한 적이 같은 디딤돌을 놓는다. 시간은 강공격을 구르기로 끊거나 다 휘두르고 구를 만큼이다.
const ICE_STEP: readonly Effect[] = [{ k: 'buff', buff: { id: 'fuse_icestep', name: '디딤얼음', duration: 1.5 } }];

// 피해와 막기가 같은 담금질을 쓴다.
const QUENCH: readonly Effect[] = [
  {
    k: 'zone', id: 'fuse_quench', at: 'self', radius: 5.5, duration: 2.5, tick: 0.5, follow: true, fixed: true, hit: { mul: [0.34, 0.38, 0.42], element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 0.3, duration: 3, power: 0.3 }] },
    onEnd: [{ k: 'circle', at: 'target', radius: 7.5, hit: { mul: [2.6, 2.9, 3.2], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: 1.2 }] }, vfx: 'frost_burst' }], vfx: 'fire_ground',
  },
  { k: 'buff', buff: { id: 'fuse_quench_heat', name: '달아오름', duration: 2.5, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.15 }, { stat: 'damageTaken', kind: 'inc', value: -0.15 }] } },
];

export const FUSION_CARDS: CardDef[] = [
  /* ── 참격 + ── */
  {
    id: 'C_FUSE_BLADE_SPLAT', school: 'blade', school2: 'splat', kind: 'fusion', name: '봇물 베기', maxRank: 1, weight: 40,
    needs: { cards: ['C_BLADE_FINISH', 'C_SPLAT_SWELL'], rank: 2 },
    desc: '기본 연속기의 마지막 타를 휘두르면 {durSec} 동안 과즙이 차오릅니다. 그사이 강공격을 쓰면 차오른 과즙이 쏟아져 점점 넓어지는 물결 {waveN}개가 앞으로 이어지고, 하나가 무기 피해의 {dmg}를 주고 과즙 흘림을 {stackN}중첩 겁니다. 물결은 강공격 피해로 셉니다.',
    vals: { durSec: 4, waveN: 3, dmg: [0.85, 0.95, 1.06], stackN: 1 },
    moves: [{ move: 'basic', onFinisher: [{ k: 'buff', buff: { id: 'fuse_flood', name: '차오름', duration: 4 } }] }],
    triggers: [{
      on: 'heavyUse', if: [{ c: 'hasBuff', id: 'fuse_flood' }],
      do: [{ k: 'consume', id: 'fuse_flood' }, {
        k: 'seq', steps: [
          { at: 0.35, do: [{ k: 'wave', length: 13, width: 4, speed: 32, hit: { mul: [0.85, 0.95, 1.06], tags: ['proc', 'heavy', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }] }, vfx: 'blade_wave' }] },
          { at: 0.55, do: [{ k: 'wave', length: 15, width: 6, speed: 32, hit: { mul: [0.85, 0.95, 1.06], tags: ['proc', 'heavy', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }] }, vfx: 'blade_wave' }] },
          { at: 0.75, do: [{ k: 'wave', length: 17, width: 8, speed: 32, hit: { mul: [0.85, 0.95, 1.06], tags: ['proc', 'heavy', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }] }, vfx: 'juice_burst' }] },
        ],
      }],
    }],
    tags: ['융합', '기본', '강공격', '마무리', '물결', '과즙 흘림', '모든 무기'], flavor: '둑은 무너뜨리라고 쌓는 것이었습니다.',
    roblox: '서버가 마지막 타 뒤 4초의 종료 시각을 저장하고 강공격이 그것을 지우며 전진 상자 셋을 시간차로 판정한다. 무기 그래프 A 끝에서 H로 잇고 새 모션은 없다.',
  },
  {
    id: 'C_FUSE_BLADE_FIRE', school: 'blade', school2: 'fire', kind: 'fusion', name: '불낫 두르기', maxRank: 1, weight: 40,
    needs: { cards: ['C_BLADE_ECHO', 'C_FIRE_HEAT'], rank: 2 },
    desc: '반경 {rangeN}스터드 안에 적이 있을 때 기본 공격을 {swingN}번 휘두를 때마다 불타는 낫 {sickleN}자루가 {durSec} 동안 둘레를 돕니다. 낫은 닿은 적에게 {everySec}마다 무기 피해의 {dmg} 화염 피해를 주고 {chance} 확률로 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다. 두르고 있을 때 직접 휘두른 공격이 치명타로 맞으면 그 적에게 불낫 하나가 날아갔다 돌아오며 {throwDmg} 화염 피해를 줍니다({gapSec}마다 한 번).',
    vals: { rangeN: 9, swingN: 5, sickleN: 3, durSec: 3.5, everySec: 0.5, dmg: [0.28, 0.31, 0.35], chance: 0.15, blazeSec: 3, heat: 0.3, throwDmg: [0.5, 0.56, 0.62], gapSec: 1 },
    triggers: [
      {
        on: 'basicUse', nth: 5, if: [{ c: 'enemiesNear', radius: 9, atLeast: 1 }],
        do: [
          { k: 'orbit', id: 'fuse_sickle', count: 3, radius: 5, speed: 4, size: 1.2, hitEvery: 0.5, duration: 3.5, fixed: true, hit: { mul: [0.28, 0.31, 0.35], element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 0.15, duration: 3, power: 0.3 }] }, vfx: 'crescent' },
          { k: 'buff', buff: { id: 'fuse_sickle_on', name: '불낫', duration: 3.5 } },
        ],
      },
      {
        on: 'crit', cooldown: 1, if: [{ c: 'hasBuff', id: 'fuse_sickle_on' }],
        do: [{ k: 'shot', count: 1, speed: 28, radius: 1.1, life: 0.45, pierce: 6, boomerang: true, aim: 'target', hit: { mul: [0.5, 0.56, 0.62], element: 'fire', tags: ['proc', 'projectile'] }, vfx: 'crescent' }],
      },
    ],
    tags: ['융합', '기본', '연속', '치명', '화상', '빠른 무기'], flavor: '낫이 식을 틈을 주지 않는 것이 요령입니다.',
    roblox: '서버가 승인한 휘두름 수를 세고 둘레 5스터드 고리를 0.5초마다 판정한다. 던지는 낫은 왕복 직선 하나다. 도는 낫은 클라이언트 연출, 모션은 A만 쓴다.',
  },
  {
    id: 'C_FUSE_BLADE_FROST', school: 'blade', school2: 'frost', kind: 'fusion', name: '징검얼음', maxRank: 1, weight: 40,
    needs: { cards: ['C_BLADE_CULL', 'C_FROST_BREAK'], rank: 2 },
    desc: '얼어붙은 적을 강공격으로 때리면 {windowSec} 동안 발밑에 디딤얼음이 업니다. 그사이 구르면 구르기가 {distN}스터드 얼음길이 되어, 지나간 적은 무기 피해의 {dmg} 냉기 피해를 받고 {freezeSec} 동안 얼며 기력을 {manaN} 얻습니다. 디딤얼음은 한 번 구르면 녹습니다. 취약한 적을 때려도 {softSec}마다 한 번 디딤얼음이 업니다. 이 피해는 강공격 피해로 셉니다.',
    vals: { windowSec: 1.5, distN: 9, dmg: [1.7, 1.9, 2.11], freezeSec: 0.9, manaN: 5, softSec: 3 },
    triggers: [
      { on: 'heavyHit', if: [{ c: 'targetHas', status: 'freeze' }], do: ICE_STEP },
      { on: 'heavyHit', cooldown: 3, if: [{ c: 'targetHas', status: 'weak' }], do: ICE_STEP },
      {
        on: 'evade', if: [{ c: 'hasBuff', id: 'fuse_icestep' }],
        do: [
          { k: 'consume', id: 'fuse_icestep' },
          { k: 'dash', toward: 'move', distance: 9, speed: 30, width: 3.5, hit: { mul: [1.7, 1.9, 2.11], element: 'cold', tags: ['proc', 'heavy'], status: [{ id: 'freeze', duration: 0.9 }] }, vfx: 'frost_shard' },
          { k: 'mana', amount: 5 },
        ],
      },
    ],
    tags: ['융합', '강공격', '구르기', '파쇄', '빙결', '돌진', '느린 무기'], flavor: '하나를 깨면 다음 디딤돌이 업니다.',
    roblox: '서버가 강공격 적중에서 빙결을 확인해 1.5초 강화를 켠다. 켜져 있을 때 승인한 구르기는 강화를 지우고 AllowedMove를 9스터드로 발급하며 같은 경로 캡슐을 한 번 판정한다. 이동은 구르기 입력에 맞춰 클라이언트가 예측한다. 모션 H, Dodge.',
  },
  {
    id: 'C_FUSE_BLADE_STORM', school: 'blade', school2: 'storm', kind: 'fusion', name: '번쩍 칼춤', maxRank: 1, weight: 40,
    needs: { cards: ['C_BLADE_COUNTER', 'C_STORM_GAP'], rank: 2 },
    desc: '완벽 구르기에 성공하면 {durSec} 동안 칼춤을 춥니다. 칼춤 동안 공격 속도가 {speed} 늘고 받는 피해가 {guard} 줄며, 기본 공격을 시작할 때 조준한 쪽으로 {distN}스터드를 베고 지나가 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다({passSec}마다 한 번).',
    vals: { durSec: 3, speed: 0.2, guard: 0.15, distN: 6, dmg: [0.9, 1.01, 1.12], shockN: 1, shockSec: 2, passSec: 0.6 },
    triggers: [{
      on: 'perfectEvade',
      do: [{
        k: 'buff', buff: {
          id: 'fuse_dance', name: '칼춤', duration: 3, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.2 }, { stat: 'damageTaken', kind: 'inc', value: -0.15 }],
          triggers: [{ on: 'basicUse', cooldown: 0.6, do: [{ k: 'dash', toward: 'aim', distance: 6, speed: 80, width: 4, hit: { mul: [0.9, 1.01, 1.12], element: 'lightning', tags: ['proc', 'evade'], status: [{ id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'storm_step' }] }],
        },
      }],
    }],
    tags: ['융합', '구르기', '반격', '기본', '돌진', '감전', '빠른 무기'], flavor: '빛이 먼저, 칼이 다음, 비명은 맨 나중입니다.',
    roblox: '서버가 흘린 피해를 확인해 3초 강화를 켠다. 강화 중 기본 공격 요청은 그 타격의 전진을 6스터드 AllowedMove(짧은 돌진)로 발급하고 시작 위치에서 경로 캡슐을 판정한다. 클라이언트가 누른 순간 예측한다. Dodge 뒤 A.',
  },
  {
    id: 'C_FUSE_BLADE_VINE', school: 'blade', school2: 'vine', kind: 'fusion', name: '칼나무', maxRank: 1, weight: 40,
    needs: { cards: ['C_BLADE_SPIRIT', 'C_VINE_TENDRIL'], rank: 2 },
    desc: '적 {killN}마리를 쓰러뜨릴 때마다 그 자리에 칼나무가 {durSec} 동안 자랍니다({gapSec}마다 한 번). 반경 {rangeN}스터드 안의 적은 {tickSec}마다 무기 피해의 {tick} 독 피해를 받습니다. 나무 곁에서 기본 공격을 맞히면 그 적에게 칼 열매가 떨어져 반경 {fruitN}스터드에 {dmg} 피해를 주고 최대 생명력의 {heal}를 회복합니다({pickSec}마다 한 번). 벗어나도 {lastSec} 동안은 곁으로 칩니다. 칼 열매는 소환물 피해로 셉니다.',
    vals: { killN: 6, durSec: 6, gapSec: 6, rangeN: 6, tickSec: 0.5, tick: [0.1, 0.11, 0.12], fruitN: 3, dmg: [0.8, 0.9, 1], heal: 0.006, pickSec: 0.7, lastSec: 0.8 },
    triggers: [{
      on: 'kill', nth: 6, cooldown: 6,
      do: [{
        k: 'zone', id: 'fuse_bladetree', at: 'killSpot', radius: 6, duration: 6, tick: 0.5, hit: { mul: [0.1, 0.11, 0.12], element: 'poison', tags: ['proc', 'area'] },
        buff: {
          id: 'fuse_bladetree_near', name: '칼나무 곁', duration: 0.8,
          triggers: [{
            on: 'basicHit', cooldown: 0.7,
            do: [
              { k: 'strike', target: 'target', count: 1, radius: 3, delay: 0.2, hit: { mul: [0.8, 0.9, 1], tags: ['proc', 'summon', 'area'] }, vfx: 'slash' },
              { k: 'heal', pctLife: 0.006 },
            ],
          }],
        },
        vfx: 'vine_thicket',
      }],
    }],
    tags: ['융합', '처치', '장판', '기본', '회복', '소환', '모든 무기'], flavor: '나무는 주인을 닮습니다. 이 나무는 날이 섰습니다.',
    roblox: '서버가 처치 수를 세어 장판 하나(0.5초 주기)를 두고 안에 있는 영웅의 기본 적중에 작은 원형을 더한다. 동시에 한 그루. 모션은 A만 쓴다.',
  },

  /* ── 파열 + ── */
  {
    id: 'C_FUSE_SPLAT_FIRE', school: 'splat', school2: 'fire', kind: 'fusion', name: '들썩이는 솥', maxRank: 1, weight: 40,
    needs: { cards: ['C_SPLAT_WHIRL', 'C_FIRE_BELLOWS'], rank: 2 },
    desc: '휠윈드로 {tickN}번 벨 때마다 반경 {pullN}스터드 안의 적을 크게 들이마신 뒤 {delaySec} 뒤 뚜껑이 터지듯 내뿜습니다. 둘레에 무기 피해의 {dmg} 화염 피해를 주고 밀어내며 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다. 터진 자리는 {durSec} 동안 끓어 {tickSec}마다 {boil} 화염 피해를 줍니다. 터지는 피해는 휠윈드 피해로 셉니다.',
    vals: { tickN: 4, pullN: 10, delaySec: 0.35, dmg: [1.4, 1.57, 1.74], blazeSec: 3, heat: 0.4, durSec: 2, tickSec: 0.5, boil: [0.18, 0.2, 0.22] },
    triggers: [{
      on: 'whirlTick', nth: 4,
      do: [
        { k: 'pull', at: 'self', radius: 10, strength: 5 },
        {
          k: 'seq', steps: [{
            at: 0.35, do: [
              { k: 'push', at: 'self', radius: 8, strength: 4, hit: { mul: [1.4, 1.57, 1.74], element: 'fire', tags: ['proc', 'whirl', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.4 }] } },
              { k: 'zone', id: 'fuse_pot', at: 'self', radius: 5, duration: 2, tick: 0.5, hit: { mul: [0.18, 0.2, 0.22], element: 'fire', tags: ['proc', 'area'] }, vfx: 'juice_pool' },
            ],
          }],
        },
      ],
    }],
    tags: ['융합', '휠윈드', '끌기', '밀치기', '화상', '장판', '넓은 무기'], flavor: '뚜껑이 춤추면 한 발 물러서십시오. 당신 말고, 저쪽이요.',
    roblox: '서버가 휠윈드 네 번째 판정마다 당기고 0.35초 뒤 원형 하나와 장판 하나를 확정한다. 장판은 동시에 하나다. Whirlwind 모션 그대로.',
  },
  {
    id: 'C_FUSE_SPLAT_FROST', school: 'splat', school2: 'frost', kind: 'fusion', name: '과즙 빙수', maxRank: 1, weight: 40,
    needs: { cards: ['C_SPLAT_PUDDLE', 'C_FROST_GLASS'], rank: 2 },
    desc: '얼어붙은 적을 쓰러뜨리면 {durSec} 동안 얼음 과즙을 쥡니다({gapSec}마다 한 번). 그사이 기본 연속기의 마지막 타를 휘두르면 쥔 것이 커다란 얼음 덩이가 되어 조준한 쪽으로 굴러가 무기 피해의 {dmg} 냉기 피해와 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 멈춘 자리는 {pullSec} 동안 반경 {rangeN}스터드 안의 적을 끌어모은 뒤 터져 {burst} 냉기 피해를 주고 {freezeSec} 동안 얼립니다.',
    vals: { durSec: 4, gapSec: 3.5, dmg: [1, 1.12, 1.24], stackN: 2, chillSec: 3, slow: 0.3, pullSec: 0.8, rangeN: 6, burst: [2.2, 2.46, 2.72], freezeSec: 0.9 },
    triggers: [{
      on: 'kill', cooldown: 3.5, if: [{ c: 'targetHas', status: 'freeze' }],
      do: [{
        k: 'buff', buff: {
          id: 'fuse_sherbet', name: '얼음 과즙', duration: 4,
          moves: [{
            move: 'basic', onFinisher: [{ k: 'consume', id: 'fuse_sherbet' }, {
              k: 'shot', count: 1, speed: 15, radius: 2, life: 0.8, pierce: 10, aim: 'aim', hit: { mul: [1, 1.12, 1.24], element: 'cold', tags: ['proc', 'projectile'], status: [{ id: 'chill', duration: 3, power: 0.3, stacks: 2 }] },
              onEnd: [
                { k: 'zone', id: 'fuse_sherbet_pool', at: 'target', radius: 6, duration: 0.8, tick: 0.2, pull: 8, fixed: true, onEnd: [{ k: 'circle', at: 'target', radius: 6, hit: { mul: [2.2, 2.46, 2.72], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: 0.9 }] }, vfx: 'frost_shatter' }], vfx: 'juice_swirl' },
              ],
              vfx: 'snowball',
            }],
          }],
        },
      }],
    }],
    tags: ['융합', '처치', '파쇄', '기본', '마무리', '끌기', '빙결', '짧은 연속기'], flavor: '얼음은 곱게, 과즙은 넉넉히. 주문은 받지 않습니다.',
    roblox: '서버가 언 적 처치 뒤 4초의 종료 시각을 저장하고 마지막 타가 그것을 지우며 느린 투사체 하나, 끝점에 끌기 0.8초와 원형 한 번을 판정한다. 무기 그래프 A 마지막 타 그대로.',
  },
  {
    id: 'C_FUSE_SPLAT_STORM', school: 'splat', school2: 'storm', kind: 'fusion', name: '줄줄이 벼락', maxRank: 1, weight: 40,
    needs: { cards: ['C_SPLAT_RIPE', 'C_STORM_RELAY'], rank: 2 },
    desc: '표식이 있는 적을 기본 공격으로 때리면 표식이 있는 적들에게 벼락이 차례로 {boltN}번 떨어져 반경 {rangeN}스터드에 무기 피해의 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다({gapSec}마다 한 번). 감전된 적이 쓰러지면 반경 {spreadN}스터드 안의 적 {markN}명까지 {markSec} 동안 표식이 옮겨 갑니다({hopSec}마다 한 번).',
    vals: { boltN: 5, rangeN: 2.6, dmg: [0.5, 0.56, 0.62], shockN: 1, shockSec: 3, gapSec: 2, spreadN: 7, markN: 2, markSec: 4, hopSec: 0.5 },
    triggers: [
      { on: 'basicHit', cooldown: 2, if: [{ c: 'targetHas', status: 'mark' }], do: [{ k: 'strike', target: 'marked', count: 5, radius: 2.6, delay: 0.25, interval: 0.1, hit: { mul: [0.5, 0.56, 0.62], element: 'lightning', tags: ['proc', 'area'], status: [{ id: 'shock', duration: 3, stacks: 1 }] }, vfx: 'storm_bolt' }] },
      { on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'shock' }], do: [{ k: 'status', at: 'killSpot', radius: 7, max: 2, apply: [{ id: 'mark', chance: 1, duration: 4 }] }] },
    ],
    tags: ['융합', '기본', '처치', '표식', '감전', '벼락', '한손 무기'], flavor: '하나를 건드리면 동네 전체가 압니다.',
    roblox: '서버가 표식 대상 목록을 돌며 0.1초 간격 작은 원형 다섯 번을 판정한다. 처치 때 가까운 둘에게 표식을 옮긴다. 추가 모션 없음.',
  },
  {
    id: 'C_FUSE_SPLAT_VINE', school: 'splat', school2: 'vine', kind: 'fusion', name: '고구마 줄기', maxRank: 1, weight: 40,
    needs: { cards: ['C_SPLAT_ROLL', 'C_VINE_SEEDMINE'], rank: 2 },
    desc: '구르기를 시작한 자리 둘레에 줄로 이어진 씨앗 {seedN}개를 심습니다({gapSec}마다 한 번). 씨앗은 {armSec} 뒤부터 {lifeSec} 동안 기다리다 적이 {stepN}스터드 안으로 밟으면 터져 반경 {rangeN}스터드에 무기 피해의 {dmg} 독 피해를 주고 과즙 흘림 {stackN}중첩을 걸며 {rootSec} 속박합니다. 터질 때마다 반경 {pullN}스터드 안의 적이 그 자리로 끌려와 다른 씨앗을 밟습니다.',
    vals: { seedN: 3, gapSec: 3, armSec: 0.4, lifeSec: 5.5, stepN: 2, rangeN: 3.2, dmg: [1, 1.12, 1.24], stackN: 1, rootSec: 0.5, pullN: 8 },
    triggers: [{
      on: 'evade', cooldown: 3,
      do: [{
        k: 'trap', count: 3, radius: 3.2, trigger: 2, arm: 0.4, life: 5.5, spread: 5, hit: { mul: [1, 1.12, 1.24], element: 'poison', tags: ['proc', 'evade', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 1 }, { id: 'root', duration: 0.5 }] },
        onTrigger: [{ k: 'pull', at: 'target', radius: 8, strength: 5 }], vfx: 'vine_seed',
      }],
    }],
    tags: ['융합', '구르기', '덫', '끌기', '과즙 흘림', '속박', '유인', '한손 무기'], flavor: '하나만 당겼는데 밭이 통째로 올라왔습니다.',
    roblox: '서버가 구르기 시작 좌표 둘레에 덫 셋(한 사람 동시 최대 8)을 두고 0.1초 주기로 접촉을 확인해 원형 하나와 짧은 끌기를 낸다. 모션 Dodge.',
  },

  /* ── 화염 + ── */
  {
    id: 'C_FUSE_FIRE_FROST', school: 'fire', school2: 'frost', kind: 'fusion', name: '담금질', maxRank: 1, weight: 40,
    needs: { cards: ['C_FIRE_RETORT', 'C_FROST_HUSK'], rank: 2 },
    desc: '피해를 입거나 방패로 막으면 온몸이 벌겋게 달아오릅니다. {durSec} 동안 이동 속도가 {move} 늘고 받는 피해가 {guard} 줄며, 둘레의 적에게 {tickSec}마다 무기 피해의 {tick} 화염 피해를 주고 {chance} 확률로 {blazeSec} 동안 초당 {heat}의 화상을 입힙니다. {coolSec}가 지나면 그때 선 자리에서 단번에 식으며 반경 {rangeN}스터드에 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다(피해와 막기 각각 {gapSec}마다 한 번).',
    vals: { durSec: 2.5, move: 0.15, guard: 0.15, tickSec: 0.5, tick: [0.34, 0.38, 0.42], chance: 0.3, blazeSec: 3, heat: 0.3, coolSec: 2.5, rangeN: 7.5, dmg: [2.6, 2.9, 3.2], freezeSec: 1.2, gapSec: 6 },
    triggers: [{ on: 'hurt', cooldown: 6, do: QUENCH }, { on: 'block', cooldown: 6, do: QUENCH }],
    tags: ['융합', '반격', '막기', '생존', '화상', '빙결', '한손 무기'], flavor: '좋은 칼은 두 번 놀랍니다. 주인도 그렇습니다.',
    roblox: '서버가 피해·막기 확정 뒤 따라다니는 장판 하나(0.5초 주기)와 그 장판이 끝나는 자리의 원형 한 번을 판정한다. 무기 그래프 React 위에 연출만 겹친다.',
  },
  {
    id: 'C_FUSE_FIRE_STORM', school: 'fire', school2: 'storm', kind: 'fusion', name: '번갯불 콩볶기', maxRank: 1, weight: 40,
    needs: { cards: ['C_FIRE_TRAIL', 'C_STORM_SOLES'], rank: 2 },
    desc: '구르기를 마치면 불붙은 콩 {shotN}개가 사방으로 튀어 나갑니다({gapSec}마다 한 번). 콩은 적에게 {bounceN}번까지 튕기며 맞을 때마다 무기 피해의 {dmg} 화염 피해를 주고, {blazeSec} 동안 초당 {heat}의 화상과 감전 {shockN}중첩({shockSec})을 겁니다. 같은 적에게 겹친 콩은 절반만 줍니다.',
    vals: { shotN: 6, gapSec: 2, bounceN: 3, dmg: [0.6, 0.67, 0.74], blazeSec: 3, heat: 0.3, shockN: 1, shockSec: 2 },
    triggers: [{
      on: 'evadeEnd', cooldown: 2,
      do: [{ k: 'shot', count: 6, speed: 22, radius: 0.7, life: 1.2, bounce: 3, homingDeg: 120, aim: 'ring', hit: { mul: [0.6, 0.67, 0.74], element: 'fire', tags: ['proc', 'evade', 'projectile'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }, { id: 'shock', duration: 2, stacks: 1 }] }, vfx: 'ember' }],
    }],
    tags: ['융합', '구르기', '투사체', '화상', '감전', '모든 무기'], flavor: '다 볶았습니다. 벌써요.',
    roblox: '서버가 여섯 방향 콩마다 가장 가까운 적을 최대 세 번 더 잇는 직선 판정으로 바꿔 낸다(투사체 물리 없이). 콩 궤적은 클라이언트 연출, 모션 Dodge.',
  },
  {
    id: 'C_FUSE_FIRE_VINE', school: 'fire', school2: 'vine', kind: 'fusion', name: '포자 불꽃놀이', maxRank: 1, weight: 40,
    needs: { cards: ['C_FIRE_SPREAD', 'C_VINE_SPORE'], rank: 2 },
    desc: '강공격이 {blazeSec} 동안 초당 무기 피해 {heat}의 화상과 {poisonSec} 동안 초당 {venom}의 중독을 함께 겁니다. 불타면서 중독된 적이 쓰러지면 포자 가루가 피어나 {fuseSec} 동안 둘레를 끌어들이고, 이어 불이 붙어 반경 {rangeN}스터드에 {dmg} 화염 피해를 주며 같은 화상과 중독을 겁니다({gapSec}마다 한 번).',
    vals: { blazeSec: 3, heat: 0.3, poisonSec: 3, venom: 0.15, fuseSec: 0.8, rangeN: 6.5, dmg: [1.9, 2.13, 2.36], gapSec: 3.5 },
    moves: [{ move: 'heavy', status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }, { id: 'poison', chance: 1, duration: 3, power: 0.15 }] }],
    triggers: [{
      on: 'kill', cooldown: 3.5, if: [{ c: 'targetHas', status: 'burn' }, { c: 'targetHas', status: 'poison' }],
      do: [
        {
          k: 'zone', id: 'fuse_dust', at: 'killSpot', radius: 6.5, duration: 0.8, tick: 0.2, pull: 4, fixed: true, vfx: 'vine_spore',
          onEnd: [{ k: 'circle', at: 'target', radius: 6.5, hit: { mul: [1.9, 2.13, 2.36], element: 'fire', tags: ['proc', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }, { id: 'poison', chance: 1, duration: 3, power: 0.15 }] }, vfx: 'fire_burst' }],
        },
      ],
    }],
    tags: ['융합', '강공격', '처치', '화상', '중독', '폭발', '넓은 무기'], flavor: '축제에는 가루와 불씨, 그리고 손님이 필요합니다.',
    roblox: '서버가 처치 순간 두 상태를 함께 확인해 끌기 0.8초와 원형 한 번을 판정한다(3.5초 간격). 무기 그래프 H 그대로, 가루와 불꽃은 클라이언트 연출.',
  },

  /* ── 서리·천둥·덩굴 ── */
  {
    id: 'C_FUSE_FROST_STORM', school: 'frost', school2: 'storm', kind: 'fusion', name: '언 하늘 깨기', maxRank: 1, weight: 40,
    needs: { cards: ['C_FROST_BLIZZARD', 'C_STORM_COIL'], rank: 2 },
    desc: '휠윈드로 감은 전하가 있을 때 강공격을 쓰면, 쓴 지 {delaySec} 뒤 반경 {rangeN}스터드 안의 적이 무기 피해의 {pulse} 냉기 피해를 받고 {freezeSec} 동안 업니다. {strikeSec} 뒤에는 번개가 거리 {chainRangeN}스터드 안의 적 {jumpN}명까지 이어지며 {dmg} 번개 피해를 주고 언 적을 깨뜨립니다({gapSec}마다 한 번). 번개는 강공격 피해로 셉니다.',
    vals: { delaySec: 0.9, rangeN: 8, pulse: [0.6, 0.67, 0.74], freezeSec: 1.2, strikeSec: 1.35, chainRangeN: 9, jumpN: 6, dmg: [2, 2.24, 2.48], gapSec: 3 },
    triggers: [{
      on: 'heavyUse', cooldown: 3, if: [{ c: 'hasBuff', id: 'storm_coil' }],
      do: [{
        k: 'seq', steps: [
          { at: 0.9, do: [{ k: 'circle', at: 'self', radius: 8, hit: { mul: [0.6, 0.67, 0.74], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: 1.2 }] }, vfx: 'frost_ring' }] },
          { at: 1.35, do: [{ k: 'chain', from: 'self', jumps: 6, range: 9, falloff: 0, hit: { mul: [2, 2.24, 2.48], element: 'lightning', tags: ['proc', 'heavy'] }, vfx: 'storm_chain' }] },
        ],
      }],
    }],
    tags: ['융합', '휠윈드', '강공격', '빙결', '파쇄', '연쇄', '느린 무기'], flavor: '하늘도 얼면 금이 갑니다.',
    roblox: '서버가 강공격 승인 뒤 0.9초에 원형 빙결, 1.35초에 연쇄(최대 6)와 파쇄를 확정한다. Whirlwind에서 H로 전환하고 새 모션은 없다.',
  },
  {
    id: 'C_FUSE_FROST_VINE', school: 'frost', school2: 'vine', kind: 'fusion', name: '눈이불', maxRank: 1, weight: 40,
    needs: { cards: ['C_FROST_STANCE', 'C_VINE_SPROUT'], rank: 2 },
    desc: '제자리에서 적을 맞히며(마지막 적중에서 {hitSec}까지) {everySec} 버틸 때마다 반경 {rangeN}스터드의 눈이불이 {durSec} 동안 덮입니다. 안의 적은 {tickSec}마다 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 받고, 안의 아군은 {tickSec}마다 최대 생명력의 {heal}를 회복하며 받는 피해가 {guard} 줄어듭니다. 이불 속에서 구르면 이불마다 한 번 걷어차 {delaySec} 뒤 그 자리 반경 {burstN}스터드에 무기 피해의 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다. 벗어나도 {lastSec} 동안은 이불 속으로 칩니다.',
    vals: { hitSec: 1.2, everySec: 3, rangeN: 6.5, durSec: 3.5, tickSec: 0.7, stackN: 1, chillSec: 2, slow: 0.3, heal: 0.01, guard: 0.1, delaySec: 0.35, burstN: 7.5, dmg: [3.2, 3.58, 3.97], freezeSec: 1.2, lastSec: 0.9 },
    triggers: [
      {
        on: 'still', every: 3, if: [{ c: 'recentHit', within: 1.2 }],
        do: [
          {
            k: 'zone', id: 'fuse_quilt', at: 'self', radius: 6.5, duration: 3.5, tick: 0.7, status: [{ id: 'chill', duration: 2, power: 0.3, stacks: 1 }], healPct: 0.01,
            buff: { id: 'fuse_quilt_in', name: '눈이불 속', duration: 0.9, mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.1 }] }, vfx: 'frost_pond',
          },
          { k: 'buff', buff: { id: 'fuse_quilt_kick', name: '걷어찰 이불', duration: 3.5 } },
        ],
      },
      {
        on: 'evade', if: [{ c: 'hasBuff', id: 'fuse_quilt_in' }, { c: 'hasBuff', id: 'fuse_quilt_kick' }],
        do: [{ k: 'consume', id: 'fuse_quilt_kick', do: [{ k: 'circle', at: 'self', radius: 7.5, delay: 0.35, hit: { mul: [3.2, 3.58, 3.97], element: 'cold', tags: ['proc', 'evade', 'area'], status: [{ id: 'freeze', duration: 1.2 }] }, vfx: 'frost_burst' }] }],
      },
    ],
    tags: ['융합', '제자리', '구르기', '회복', '한기', '빙결'], flavor: '다섯 숨만 더 자겠습니다. 그다음은 발차기입니다.',
    roblox: '서버가 정지 시간과 최근 1.2초의 적중을 보고 장판 하나(0.7초 주기)를 둔다. 새로 깔면 앞의 것은 사라진다. 안에서 시작한 구르기가 걷어찰 강화를 지우고 그 좌표에 0.35초 뒤 원형 한 번을 판정한다. 모션 A, Dodge.',
  },
  {
    id: 'C_FUSE_STORM_VINE', school: 'storm', school2: 'vine', kind: 'fusion', name: '땅속 천둥', maxRank: 1, weight: 40,
    needs: { cards: ['C_STORM_BREACH', 'C_VINE_GRASP'], rank: 2 },
    desc: '강공격을 쓰면 서 있던 자리에서 조준한 쪽으로 길이 {lengthN}스터드의 뿌리 줄이 뻗어 닿은 적에게 무기 피해의 {first} 독 피해를 주고 {rootSec} 속박합니다. {delaySec} 뒤 같은 줄을 따라 땅속에서 천둥이 솟아 {dmg} 번개 피해와 감전 {shockN}중첩({shockSec})을 줍니다({gapSec}마다 한 번). 천둥은 강공격 피해로 셉니다.',
    vals: { lengthN: 14, first: [0.5, 0.56, 0.62], rootSec: 1.2, delaySec: 1.1, dmg: [2.4, 2.69, 2.98], shockN: 2, shockSec: 3, gapSec: 3 },
    triggers: [{
      on: 'heavyUse', cooldown: 3,
      do: [
        { k: 'line', length: 14, width: 4.5, hit: { mul: [0.5, 0.56, 0.62], element: 'poison', tags: ['proc', 'area'], status: [{ id: 'root', duration: 1.2 }] }, vfx: 'vine_thicket' },
        { k: 'line', length: 14, width: 4.5, delay: 1.1, hit: { mul: [2.4, 2.69, 2.98], element: 'lightning', tags: ['proc', 'heavy', 'area'], status: [{ id: 'shock', duration: 3, stacks: 2 }] }, vfx: 'storm_bolt' },
      ],
    }],
    tags: ['융합', '강공격', '돌진', '속박', '감전', '일렬', '느린 무기'], flavor: '하늘까지 갈 것 없습니다. 뿌리가 더 가깝습니다.',
    roblox: '서버가 강공격 승인 순간의 위치와 방향을 고정해 같은 상자를 두 번(즉시, 1.1초 뒤) 판정한다. 돌파의 이동 예외와 겹쳐도 상자는 움직이지 않는다. 모션 H.',
  },
];
