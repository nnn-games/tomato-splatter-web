// 공용 궁극 36종(무기 유형 6 × 6)과 모든 궁극의 공통 규칙·모션. 규칙과 예산은 docs/03-ultimates.md.
import type { BuffSpec, Effect, UltimateDef } from '@/core/contracts';
import { num } from '@/core/util';

// 무게는 풀 안의 상대값이다. 희귀 무기에 낮은 단계의 궁극이 너무 자주 붙지 않도록 단계가 오를수록 크다.
const W_NORMAL = 60;
const W_MAGIC = 80;
const W_RARE = 90;

/* ───────────────────────── 한손검 ───────────────────────── */

const SWORD_1H: UltimateDef[] = [
  {
    id: 'ULT_C_sword1h_1', name: '일곱 이랑', pool: 'common', classes: ['sword1h'], minQuality: 'normal', weight: W_NORMAL, element: 'physical',
    desc: '앞으로 {hitN}번 찔러 길 위의 적에게 무기 피해의 {dmg}씩 줍니다. 이어서 파고들어 앞의 적 하나를 {last}로 꿰뚫습니다. 이 마지막 찌르기는 치명 확률이 {crit} 높습니다.',
    vals: { hitN: 6, dmg: 1.2, last: 6.5, crit: 0.4 },
    ability: {
      cooldown: 24, mana: 28, lock: 1.2, ai: { range: 8, minEnemies: 1 },
      effects: [{ k: 'seq', steps: [
        { at: 0.1, do: [{ k: 'repeat', times: 6, interval: 0.13, do: [{ k: 'line', length: 8, width: 1.8, vfx: 'thrust', hit: { mul: 1.2, tags: ['ultimate', 'basic'] } }] }] },
        { at: 0.95, do: [{ k: 'dash', toward: 'aim', distance: 5, speed: 40, width: 2, end: [
          { k: 'arc', range: 7, angleDeg: 50, max: 1, vfx: 'thrust', hit: { mul: 6.5, tags: ['ultimate', 'basic'], crit: 0.4 } },
        ] }] },
      ] }],
    },
    flavor: '이랑은 일곱, 구멍도 일곱. 물 빠짐이 아주 좋아졌습니다.',
    roblox: '서버가 시전 방향 직선 판정 6회와 마지막 부채꼴 1명을 예약한다. A 한 번에 잔상 여섯을 클라이언트가 그리고 마지막은 H.',
  },
  {
    id: 'ULT_C_sword1h_2', name: '제비 걸음', pool: 'common', classes: ['sword1h'], minQuality: 'normal', weight: W_NORMAL, element: 'lightning',
    desc: '조준한 쪽으로 {hitN}번 무적으로 스쳐 지나가며 지날 때마다 무기 피해의 {dmg}를 줍니다. 멈춘 자리에서 번개가 튀어 주변에 {burst}와 감전을 줍니다.',
    vals: { hitN: 3, dmg: 1.8, burst: 2.4 },
    ability: {
      cooldown: 22, mana: 28, lock: 0.9, ai: { range: 10, minEnemies: 3 },
      effects: [{ k: 'seq', steps: [
        { at: 0, do: [{ k: 'dash', toward: 'aim', distance: 10, speed: 55, width: 3, invuln: true, vfx: 'spark', hit: { mul: 1.8, element: 'lightning', tags: ['ultimate', 'evade'] } }] },
        { at: 0.3, do: [{ k: 'dash', toward: 'aim', distance: 10, speed: 55, width: 3, invuln: true, vfx: 'spark', hit: { mul: 1.8, element: 'lightning', tags: ['ultimate', 'evade'] } }] },
        { at: 0.6, do: [{ k: 'dash', toward: 'aim', distance: 10, speed: 55, width: 3, invuln: true, vfx: 'spark', hit: { mul: 1.8, element: 'lightning', tags: ['ultimate', 'evade'] }, end: [
          { k: 'circle', at: 'self', radius: 5, vfx: 'spark', hit: { mul: 2.4, element: 'lightning', tags: ['ultimate', 'area'], status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] } },
        ] }] },
      ] }],
    },
    flavor: '처마 밑에 살던 제비가 값을 받고 걸음을 가르쳐 주었습니다.',
    roblox: '서버 이동 검증의 예외 구간 3회(구르기와 같은 규칙)와 경로 폭 판정. 자세는 A와 B(Dodge는 공격을 덮으므로 쓰지 않음), 잔상 셋은 클라이언트.',
  },
  {
    id: 'ULT_C_sword1h_3', name: '서리 고랑', pool: 'common', classes: ['sword1h'], minQuality: 'magic', weight: W_MAGIC, element: 'cold',
    desc: '바닥을 그어 서리 고랑 {waveN}줄기를 내보냅니다. 닿은 적에게 무기 피해의 {dmg}를 주고 {chillSec} 동안 {slow} 느리게 합니다. 잠시 뒤 조준한 곳에서 얼음이 솟아 {burst}를 주고 {freezeSec} 동안 얼립니다.',
    vals: { waveN: 3, dmg: 3.4, chillSec: 3, slow: 0.35, burst: 5.6, freezeSec: 1.6 },
    ability: {
      cooldown: 28, mana: 32, lock: 0.5, ai: { range: 13, minEnemies: 4 },
      effects: [
        { k: 'wave', length: 15, width: 3.5, speed: 28, count: 3, spreadDeg: 44, vfx: 'frost', hit: { mul: 3.4, element: 'cold', tags: ['ultimate', 'area'], status: [{ id: 'chill', chance: 1, duration: 3, power: 0.35 }] } },
        { k: 'circle', at: 'aim', radius: 6.5, delay: 0.7, vfx: 'icicle', hit: { mul: 5.6, element: 'cold', tags: ['ultimate', 'area'], status: [{ id: 'freeze', chance: 1, duration: 1.6 }] } },
      ],
    },
    flavor: '가을걷이 전에 첫서리가 내리면 토마토는 욕을 배웁니다.',
    roblox: '서버가 직선 파동 3개와 지연 원형 1개를 판정한다. B 한 번, 얼음 고랑은 클라이언트 파트.',
  },
  {
    id: 'ULT_C_sword1h_4', name: '가시 울타리', pool: 'common', classes: ['sword1h'], minQuality: 'magic', weight: W_MAGIC, element: 'poison',
    desc: '{durSec} 동안 최대 생명력의 {shield}만큼 보호막을 두르고 받는 피해를 {less} 줄입니다. 따라다니는 가시 덤불이 {tickSec}마다 주변에 무기 피해의 {tick}를 주고 {venomSec} 동안 초당 {venom}로 중독시킵니다.',
    vals: { durSec: 8, shield: 0.3, less: 0.2, tickSec: 0.5, tick: 0.5, venomSec: 2, venom: 0.1 },
    ability: {
      cooldown: 32, mana: 34, lock: 0.2, ai: { range: 6, minEnemies: 3 },
      effects: [
        { k: 'shield', pctLife: 0.3, duration: 8 },
        { k: 'buff', buff: { id: 'ult_fence', name: '가시 울타리', duration: 8, icon: 'thorn', mods: [{ stat: 'damageTaken', kind: 'more', value: -0.2 }] } },
        { k: 'zone', id: 'ult_fence', at: 'self', radius: 6, duration: 8, tick: 0.5, follow: true, vfx: 'thorn', hit: { mul: 0.5, element: 'poison', tags: ['ultimate', 'area'], status: [{ id: 'poison', chance: 1, duration: 2, power: 0.1 }] } },
      ],
    },
    flavor: '들어오지 마시오. 나가는 것도 조금 아픕니다.',
    roblox: '서버가 0.5초 주기로 시전자 중심 원을 판정하고 보호막 값을 참가자 상태에 둔다. 방패 세우기(새 슬롯 E).',
  },
  {
    id: 'ULT_C_sword1h_5', name: '다섯째 맹세', pool: 'common', classes: ['sword1h'], minQuality: 'rare', weight: W_RARE, element: 'physical',
    desc: '{durSec} 동안 칼 혼 {bladeN}자루가 함께 싸우며 한 번에 무기 피해의 {soul}를 줍니다. 그동안 치명 확률이 {crit} 늘고, 연속 공격의 마지막 타를 휘두를 때마다 반월 검기가 날아가 {wave}를 줍니다.',
    vals: { durSec: 12, bladeN: 3, soul: 0.35, crit: 0.15, wave: 1.6 },
    ability: {
      cooldown: 40, mana: 40, lock: 0.4, ai: { range: 9, minEnemies: 2 },
      effects: [
        { k: 'summon', unit: 'spirit_blade', count: 3, life: 12, max: 3, hit: { mul: 0.35, tags: ['ultimate', 'summon'] } },
        { k: 'buff', buff: {
          id: 'ult_fifth_vow', name: '다섯째 맹세', duration: 12, icon: 'crescent', mods: [{ stat: 'critChance', kind: 'flat', value: 0.15 }],
          moves: [{ move: 'basic', onFinisher: [{ k: 'wave', length: 12, width: 5, speed: 30, vfx: 'crescent', hit: { mul: 1.6, tags: ['ultimate', 'proc'] } }] }],
        } },
      ],
    },
    flavor: '앞의 네 맹세는 잊었습니다. 다섯째만은 칼이 대신 기억합니다.',
    roblox: '칼 혼 3기는 서버가 1초 주기로 가까운 적을 고르고 모습은 클라이언트가 그린다. 연속기 끝 타의 타격 시각에 직선 파동 1회. 시전은 D, 이후 A·B 그대로.',
  },
  {
    id: 'ULT_C_sword1h_6', name: '불씨 파종', pool: 'common', classes: ['sword1h'], minQuality: 'rare', weight: W_RARE, element: 'fire',
    desc: '주변을 베어 무기 피해의 {start}를 주고 {burnSec} 동안 초당 {scorch}로 태웁니다. {durSec} 동안 처치한 적은 불씨로 터져 주변에 {pop}를 주며 최대 {jumpN}번 이어집니다({gapSec}마다 한 번). 그동안 구르기를 시작한 자리에는 {fieldSec} 동안 불밭이 남아 {tickSec}마다 {tick}를 줍니다.',
    vals: { start: 4, burnSec: 3, scorch: 0.2, durSec: 10, pop: 1.3, jumpN: 2, gapSec: 0.25, fieldSec: 3, tickSec: 0.5, tick: 0.4 },
    ability: {
      cooldown: 36, mana: 38, lock: 0.45, ai: { range: 7, minEnemies: 4 },
      effects: [
        { k: 'circle', at: 'self', radius: 7, delay: 0.2, vfx: 'ember', hit: { mul: 4, element: 'fire', tags: ['ultimate', 'area'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.2 }] } },
        { k: 'buff', buff: {
          id: 'ult_ember_sow', name: '불씨 파종', duration: 10, icon: 'ember',
          triggers: [
            { on: 'kill', cooldown: 0.25, do: [{ k: 'explode', radius: 4, chain: 2, vfx: 'ember', hit: { mul: 1.3, element: 'fire', tags: ['ultimate', 'proc'] } }] },
            { on: 'evade', do: [{ k: 'zone', id: 'ult_ember_field', at: 'self', radius: 3, duration: 3, tick: 0.5, max: 4, vfx: 'ember', hit: { mul: 0.4, element: 'fire', tags: ['ultimate', 'proc'] } }] },
          ],
        } },
      ],
    },
    flavor: '뿌린 대로 거둔다면, 이번 농사는 구운 토마토입니다.',
    roblox: '처치 콜백에서 0.25초에 한 번 반경 폭발(깊이 2, 한 연쇄에서 같은 적은 한 번), 구르기 시작점에 0.5초 주기 장판(동시 4 이하). 시전은 B, 이후 평소 모션.',
  },
];

/* ───────────────────────── 양손검 ───────────────────────── */

const SWORD_2H: UltimateDef[] = [
  {
    id: 'ULT_C_sword2h_1', name: '한 바퀴 수확', pool: 'common', classes: ['sword2h'], minQuality: 'normal', weight: W_NORMAL, element: 'physical',
    desc: '온몸을 돌려 주변을 베어 무기 피해의 {dmg}를 줍니다. 더 크게 한 번 더 돌아 {last}를 주고 멀리 밀어냅니다.',
    vals: { dmg: 4, last: 5 },
    ability: {
      cooldown: 26, mana: 28, lock: 0.95, ai: { range: 8, minEnemies: 4 },
      effects: [{ k: 'seq', steps: [
        { at: 0.22, do: [{ k: 'circle', at: 'self', radius: 8, vfx: 'slash', hit: { mul: 4, tags: ['ultimate', 'whirl'] } }] },
        { at: 0.72, do: [{ k: 'circle', at: 'self', radius: 10.5, vfx: 'slash', hit: { mul: 5, tags: ['ultimate', 'whirl'], knock: 5 } }] },
      ] }],
    },
    flavor: '반 바퀴만 돌면 반만 거둡니다. 농사는 원래 동그랗습니다.',
    roblox: '서버가 시전자 중심 원 판정 2회. Whirlwind 두 바퀴(한 바퀴 0.5초), 첫 판정 0.22초.',
  },
  {
    id: 'ULT_C_sword2h_2', name: '달군 낙인', pool: 'common', classes: ['sword2h'], minQuality: 'normal', weight: W_NORMAL, element: 'fire',
    desc: '달군 칼을 치켜들었다 내리쳐 앞의 적 하나에 무기 피해의 {dmg}를 주고 기절을 쌓으며, {burnSec} 동안 초당 {scorch}로 태웁니다. 칼이 가른 직선의 적은 모두 {line}를 더 받습니다.',
    vals: { dmg: 12, burnSec: 3, scorch: 0.5, line: 2.5 },
    ability: {
      cooldown: 28, mana: 30, lock: 0.95, ai: { range: 9, minEnemies: 1 },
      effects: [{ k: 'seq', steps: [
        { at: 0.7, do: [
          { k: 'arc', range: 10, angleDeg: 50, max: 1, vfx: 'ember', hit: { mul: 12, element: 'fire', tags: ['ultimate', 'heavy'], stun: 30, status: [{ id: 'burn', chance: 1, duration: 3, power: 0.5 }] } },
          { k: 'line', length: 12, width: 3, vfx: 'ember', hit: { mul: 2.5, element: 'fire', tags: ['ultimate', 'heavy'] } },
        ] },
      ] }],
    },
    flavor: '누구네 토마토인지 헷갈리지 않게 표시해 둡니다.',
    roblox: '서버가 0.7초 뒤 부채꼴에서 가장 가까운 1명과 직선을 판정한다. 치켜들기(새 슬롯 D) 뒤에 H.',
  },
  {
    id: 'ULT_C_sword2h_3', name: '벼락 쟁기', pool: 'common', classes: ['sword2h'], minQuality: 'magic', weight: W_MAGIC, element: 'lightning',
    desc: '칼을 쟁기처럼 끌며 무적으로 {hitN}번 돌진해 닿은 적에게 돌진마다 무기 피해의 {dmg}와 감전을 줍니다. 끝나면 번개가 최대 {jumpN}명에게 튀어 {arc}를 줍니다.',
    vals: { hitN: 2, dmg: 3.5, jumpN: 5, arc: 2 },
    ability: {
      cooldown: 25, mana: 32, lock: 0.9, ai: { range: 14, minEnemies: 3 },
      effects: [{ k: 'seq', steps: [
        { at: 0, do: [{ k: 'dash', toward: 'aim', distance: 18, speed: 60, width: 4, invuln: true, vfx: 'bolt', hit: { mul: 3.5, element: 'lightning', tags: ['ultimate', 'heavy'], status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] } }] },
        { at: 0.5, do: [{ k: 'dash', toward: 'aim', distance: 18, speed: 60, width: 4, invuln: true, vfx: 'bolt', hit: { mul: 3.5, element: 'lightning', tags: ['ultimate', 'heavy'], status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] }, end: [
          { k: 'chain', from: 'self', jumps: 5, range: 9, falloff: 0, vfx: 'bolt', hit: { mul: 2, element: 'lightning', tags: ['ultimate'] } },
        ] }] },
      ] }],
    },
    flavor: '소가 놀라서 도망갔기에 직접 끕니다.',
    roblox: '이동 검증 예외 2회와 경로 폭 판정, 끝에 가까운 적 5명 연쇄. A로 끌고 H로 끝내며 돌진 잔상은 클라이언트.',
  },
  {
    id: 'ULT_C_sword2h_4', name: '서리 푯말', pool: 'common', classes: ['sword2h'], minQuality: 'magic', weight: W_MAGIC, element: 'cold',
    desc: '칼을 푯말처럼 땅에 박아 주변에 무기 피해의 {burst}를 주고 {freezeSec} 동안 얼립니다. 얼음이 풀리기 전에 칼을 비틀어 {twist}를 한 번 더 줍니다. 둘레에는 {durSec} 동안 서리가 깔려 {chillGapSec}마다 적에게 한기를 한 번씩 쌓고(처음 {slow} 느려짐), 안에 선 아군은 {tickSec}마다 생명력 {heal}를 회복하며 받는 피해가 {less} 줄어듭니다.',
    vals: { burst: 4, freezeSec: 1.2, twist: 3, durSec: 8, chillGapSec: 2, slow: 0.3, tickSec: 0.5, heal: 0.01, less: 0.25 },
    ability: {
      cooldown: 34, mana: 34, lock: 0.45, ai: { range: 7, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 7, delay: 0.25, vfx: 'icicle', hit: { mul: 4, element: 'cold', tags: ['ultimate', 'area'], status: [{ id: 'freeze', chance: 1, duration: 1.2 }] } },
        { k: 'circle', at: 'self', radius: 7, delay: 1.2, vfx: 'icicle', hit: { mul: 3, element: 'cold', tags: ['ultimate', 'heavy'] } },
        // 궁극 타격은 빙결을 깨므로 장판은 피해가 없다. 한기는 2초에 한 번이라 8초 동안 네 번, 이것만으로는 다시 얼지 않는다.
        { k: 'zone', id: 'ult_frost_stake', at: 'self', radius: 7, duration: 8, tick: 0.5, vfx: 'frost', healPct: 0.01,
          buff: { id: 'ult_frost_stake', name: '서리 푯말', duration: 1, icon: 'frost', mods: [{ stat: 'damageTaken', kind: 'more', value: -0.25 }] } },
        { k: 'zone', id: 'ult_frost_stake_chill', at: 'self', radius: 7, duration: 8, tick: 2, vfx: 'frost', status: [{ id: 'chill', chance: 1, duration: 2.5, power: 0.3 }] },
      ],
    },
    flavor: '여기까지가 내 밭. 나머지는 봄에 이야기합시다.',
    roblox: '서버가 원형 판정 2회 뒤 고정 원에서 아군 회복은 0.5초, 적 한기는 2초 주기로 처리한다. 내리꽂는 H 한 번, 비틀기는 클라이언트 얼음.',
  },
  {
    id: 'ULT_C_sword2h_5', name: '거인의 낫질', pool: 'common', classes: ['sword2h'], minQuality: 'rare', weight: W_RARE, element: 'physical',
    desc: '크게 휘둘러 주변에 무기 피해의 {start}를 주고 밀어냅니다. {durSec} 동안 기본 공격은 {reachN}스터드 길고 더 넓어져 {targetN}명을 더 맞히며, 휠윈드는 {whirlN}스터드 넓어집니다. 둘의 피해는 {boost} 늘고, 강공격은 {wave}의 검기를 앞으로 내보냅니다.',
    vals: { start: 2.5, durSec: 10, reachN: 3, targetN: 4, whirlN: 2, boost: 0.3, wave: 2.6 },
    ability: {
      cooldown: 38, mana: 40, lock: 0.45, ai: { range: 8, minEnemies: 4 },
      effects: [
        { k: 'circle', at: 'self', radius: 8, delay: 0.2, vfx: 'slash', hit: { mul: 2.5, tags: ['ultimate', 'area'], knock: 4 } },
        { k: 'buff', buff: {
          id: 'ult_giant_scythe', name: '거인의 낫질', duration: 10, icon: 'slash',
          moves: [
            { move: 'basic', rangeAdd: 3, angleAddDeg: 40, maxAdd: 4, damagePct: 0.3 },
            { move: 'whirl', rangeAdd: 2, damagePct: 0.3 },
          ],
          triggers: [{ on: 'heavyUse', do: [{ k: 'wave', length: 16, width: 4, speed: 30, vfx: 'crescent', hit: { mul: 2.6, tags: ['ultimate', 'proc'] } }] }],
        } },
      ],
    },
    flavor: '거인은 없습니다. 거인만큼 욕심 많은 농부가 있을 뿐.',
    roblox: '서버가 버프 동안 무브 판정 값(사거리·각도·대상 수)에 더한다. 검기는 직선 파동 1개. A·B·H·Whirlwind 그대로, 칼 모델만 크게.',
  },
  {
    id: 'ULT_C_sword2h_6', name: '덩굴 그물', pool: 'common', classes: ['sword2h'], minQuality: 'rare', weight: W_RARE, element: 'poison',
    desc: '조준한 곳으로 적을 끌어모아 {rootSec} 동안 묶습니다. 덩굴 밭이 {durSec} 동안 {tickSec}마다 무기 피해의 {tick}를 주고, 묶임이 풀릴 때 {burst}로 터집니다. {comboSec} 동안 묶인 적을 강공격으로 맞히면 덩굴이 찢기며 주변에 {pop}를 줍니다({gapSec}마다 한 번).',
    vals: { rootSec: 2.5, durSec: 5, tickSec: 0.5, tick: 0.5, burst: 3, comboSec: 6, pop: 3, gapSec: 0.5 },
    ability: {
      cooldown: 35, mana: 38, lock: 0.35, ai: { range: 11, minEnemies: 5 },
      effects: [
        { k: 'pull', at: 'aim', radius: 10, strength: 6 },
        { k: 'status', at: 'aim', radius: 8, apply: [{ id: 'root', chance: 1, duration: 2.5 }] },
        { k: 'zone', id: 'ult_vine_net', at: 'aim', radius: 7, duration: 5, tick: 0.5, vfx: 'thorn', hit: { mul: 0.5, element: 'poison', tags: ['ultimate', 'area'] } },
        { k: 'circle', at: 'aim', radius: 8, delay: 2.5, vfx: 'juice', hit: { mul: 3, element: 'poison', tags: ['ultimate', 'area'] } },
        { k: 'buff', buff: {
          id: 'ult_vine_net', name: '덩굴 그물', duration: 6, icon: 'thorn',
          triggers: [{ on: 'heavyHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'root' }], do: [{ k: 'explode', radius: 5, vfx: 'juice', hit: { mul: 3, element: 'poison', tags: ['ultimate', 'proc'] } }] }],
        } },
      ],
    },
    flavor: '지지대를 세워 주었더니 지지대째로 감았습니다.',
    roblox: '서버가 끌어당김 1회, 속박, 고정 장판, 지연 폭발을 확정한다. 속박 대상에 강공격이 맞은 콜백에서 폭발. B로 땅을 긋고 이후 H.',
  },
];

/* ───────────────────────── 한손도끼 ───────────────────────── */

const AXE_1H: UltimateDef[] = [
  {
    id: 'ULT_C_axe1h_1', name: '세 번의 벌목', pool: 'common', classes: ['axe1h'], minQuality: 'normal', weight: W_NORMAL, element: 'physical',
    desc: '앞의 적 최대 {targetN}명을 두 번 찍어 무기 피해의 {first}와 {second}를 줍니다. 마지막으로 하나를 깊이 찍어 {last}를 주고 기절을 쌓으며, {bleedSec} 동안 초당 {drip}의 과즙을 흘리게 합니다.',
    vals: { targetN: 2, first: 2.8, second: 3.2, last: 6.5, bleedSec: 5, drip: 0.5 },
    ability: {
      cooldown: 25, mana: 28, lock: 1.2, ai: { range: 6, minEnemies: 1 },
      effects: [{ k: 'seq', steps: [
        { at: 0.2, do: [{ k: 'arc', range: 6, angleDeg: 70, max: 2, vfx: 'axe', hit: { mul: 2.8, tags: ['ultimate', 'basic'] } }] },
        { at: 0.55, do: [{ k: 'arc', range: 6, angleDeg: 70, max: 2, vfx: 'axe', hit: { mul: 3.2, tags: ['ultimate', 'basic'] } }] },
        { at: 0.95, do: [{ k: 'arc', range: 6.5, angleDeg: 60, max: 1, vfx: 'axe', hit: { mul: 6.5, tags: ['ultimate', 'heavy'], stun: 25, status: [{ id: 'bleed', chance: 1, duration: 5, power: 0.5 }] } }] },
      ] }],
    },
    flavor: '세 번 찍어 안 넘어가는 토마토는 이미 주스입니다.',
    roblox: '서버가 부채꼴 판정 3회(2명·2명·1명)를 예약한다. A, B, H 순으로 배속을 맞춰 재생.',
  },
  {
    id: 'ULT_C_axe1h_2', name: '돌아오는 불도끼', pool: 'common', classes: ['axe1h'], minQuality: 'normal', weight: W_NORMAL, element: 'fire',
    desc: '불붙은 도끼 {axeN}자루를 던집니다. 갈 때와 돌아올 때 닿은 적에게 각각 무기 피해의 {dmg}를 주고 {burnSec} 동안 초당 {scorch}로 태웁니다.',
    vals: { axeN: 3, dmg: 3.2, burnSec: 3, scorch: 0.3 },
    ability: {
      cooldown: 24, mana: 28, lock: 0.4, ai: { range: 14, minEnemies: 4 },
      effects: [{ k: 'shot', count: 3, spreadDeg: 36, speed: 26, radius: 1.5, life: 1.3, pierce: 30, boomerang: true, aim: 'aim', vfx: 'axe',
        hit: { mul: 3.2, element: 'fire', tags: ['ultimate', 'projectile'], status: [{ id: 'burn', chance: 1, duration: 3, power: 0.3 }] } }],
    },
    flavor: '빌려 간 도끼도 이렇게 돌아오면 얼마나 좋을까요.',
    roblox: '서버 투사체 3개를 왕복 경로로 갱신하고 편도마다 대상별 1회 판정. 던지기는 B.',
  },
  {
    id: 'ULT_C_axe1h_3', name: '얼음장 뛰기', pool: 'common', classes: ['axe1h'], minQuality: 'magic', weight: W_MAGIC, element: 'cold',
    desc: '무적으로 뛰어올라 {reachN}스터드 앞을 내리찍어 무기 피해의 {dmg}를 줍니다. 깨진 얼음 {shardN}조각이 사방으로 튀어 {shard}를 주고 {freezeSec} 동안 얼립니다.',
    vals: { reachN: 10, dmg: 5.4, shardN: 8, shard: 1.6, freezeSec: 1 },
    ability: {
      cooldown: 24, mana: 30, lock: 0.5, ai: { range: 10, minEnemies: 3 },
      effects: [{ k: 'leap', distance: 10, time: 0.4, invuln: true, vfx: 'frost', land: [
        { k: 'circle', at: 'self', radius: 6, vfx: 'icicle', hit: { mul: 5.4, element: 'cold', tags: ['ultimate', 'area'] } },
        { k: 'shot', count: 8, speed: 22, radius: 0.8, life: 0.5, pierce: 2, aim: 'ring', vfx: 'icicle', hit: { mul: 1.6, element: 'cold', tags: ['ultimate', 'projectile'], status: [{ id: 'freeze', chance: 1, duration: 1 }] } },
      ] }],
    },
    flavor: '얼음장은 조심히 밟는 것이 아니라 먼저 깨는 것입니다.',
    roblox: '서버가 도약(이동 검증 예외 1회)과 착지 원형 판정, 짧은 조각 8발을 확정한다. 공중 내려찍기(새 슬롯 C).',
  },
  {
    id: 'ULT_C_axe1h_4', name: '과즙 들이켜기', pool: 'common', classes: ['axe1h'], minQuality: 'magic', weight: W_MAGIC, element: 'poison',
    desc: '주변을 찍어 무기 피해의 {dmg}를 주고 {venomSec} 동안 초당 {venom}로 중독시킵니다. 생명력 {heal}를 회복하고, {durSec} 동안 준 피해의 {leech}를 흡수하며 처치할 때마다 {sip}를 더 회복합니다.',
    vals: { dmg: 5, venomSec: 5, venom: 0.4, heal: 0.15, durSec: 8, leech: 0.06, sip: 0.02 },
    ability: {
      cooldown: 32, mana: 34, lock: 0.45, ai: { range: 6, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 7, delay: 0.25, vfx: 'juice', hit: { mul: 5, element: 'poison', tags: ['ultimate', 'area'], status: [{ id: 'poison', chance: 1, duration: 5, power: 0.4 }] } },
        { k: 'heal', pctLife: 0.15 },
        { k: 'buff', buff: {
          id: 'ult_juice_gulp', name: '과즙 들이켜기', duration: 8, icon: 'juice', mods: [{ stat: 'leech', kind: 'flat', value: 0.06 }],
          triggers: [{ on: 'kill', do: [{ k: 'heal', pctLife: 0.02 }] }],
        } },
      ],
    },
    flavor: '덜 익은 것은 배탈이 납니다. 물론 상대 배가요.',
    roblox: '서버 원형 판정 1회, 흡수와 처치 회복은 피해 확정 뒤 처리한다. 시전은 H.',
  },
  {
    id: 'ULT_C_axe1h_5', name: '붉은 수확철', pool: 'common', classes: ['axe1h'], minQuality: 'rare', weight: W_RARE, element: 'physical',
    desc: '주변에 무기 피해의 {start}를 주고 과즙 흘림을 {startN}중첩 남깁니다. {durSec} 동안 공격 속도가 {speed} 늘고, 기본 공격이 과즙 흘림을 {stackN}중첩 더 남깁니다. 과즙을 흘리는 적을 기본 공격으로 치면 과육이 터져 주변에 {pop}를 줍니다({gapSec}마다 한 번).',
    vals: { start: 2, startN: 3, durSec: 10, speed: 0.25, stackN: 1, pop: 0.9, gapSec: 0.5 },
    ability: {
      cooldown: 36, mana: 40, lock: 0.35, ai: { range: 6, minEnemies: 2 },
      effects: [
        { k: 'circle', at: 'self', radius: 6, delay: 0.15, vfx: 'juice', hit: { mul: 2, tags: ['ultimate', 'area'], status: [{ id: 'bleed', chance: 1, stacks: 3 }] } },
        { k: 'buff', buff: {
          id: 'ult_red_season', name: '붉은 수확철', duration: 10, icon: 'juice', mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.25 }],
          moves: [{ move: 'basic', status: [{ id: 'bleed', chance: 1, stacks: 1 }] }],
          triggers: [{ on: 'basicHit', cooldown: 0.5, if: [{ c: 'targetHas', status: 'bleed' }], do: [{ k: 'explode', radius: 3.5, vfx: 'juice', hit: { mul: 0.9, tags: ['ultimate', 'proc'] } }] }],
        } },
      ],
    },
    flavor: '달력에는 없는 계절입니다. 도끼를 들면 옵니다.',
    roblox: '서버가 버프 동안 기본 공격 주기와 과즙 흘림 중첩을 바꾸고 0.5초 간격 폭발을 판정한다. 시전은 치켜들기(새 슬롯 D), 이후 A·B 배속.',
  },
  {
    id: 'ULT_C_axe1h_6', name: '번개 덫밭', pool: 'common', classes: ['axe1h'], minQuality: 'rare', weight: W_RARE, element: 'lightning',
    desc: '발밑 둘레에 덫말뚝 {trapN}개를 박습니다. {lifeSec} 안에 적이 밟으면 반경 {burstN}스터드에 무기 피해의 {dmg}와 감전을 주고 기절을 쌓으며, 번개가 {jumpN}명에게 튀어 {arc}를 줍니다. {durSec} 동안 강공격을 쓰면 무기 피해의 {extra}를 주는 작은 덫을 하나 더 박습니다({gapSec}마다 한 번, {extraSec} 뒤 사라짐).',
    vals: { trapN: 4, lifeSec: 10, burstN: 3.2, dmg: 3.2, jumpN: 3, arc: 1.4, durSec: 10, extra: 2.6, gapSec: 3, extraSec: 6 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.35, ai: { range: 8, minEnemies: 3 },
      effects: [
        { k: 'trap', count: 4, radius: 3.2, trigger: 2, arm: 0.3, life: 10, spread: 6, vfx: 'spark',
          hit: { mul: 3.2, element: 'lightning', tags: ['ultimate', 'area'], stun: 40, status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] },
          onTrigger: [{ k: 'chain', from: 'target', jumps: 3, range: 7, falloff: 0, vfx: 'bolt', hit: { mul: 1.4, element: 'lightning', tags: ['ultimate', 'proc'] } }] },
        { k: 'buff', buff: {
          id: 'ult_spark_stake', name: '번개 덫밭', duration: 10, icon: 'spark',
          triggers: [{ on: 'heavyUse', cooldown: 3, do: [{ k: 'trap', count: 1, radius: 2.6, trigger: 1.8, arm: 0.3, life: 6, spread: 2, vfx: 'spark', hit: { mul: 2.6, element: 'lightning', tags: ['ultimate', 'proc'] } }] }],
        } },
      ],
    },
    flavor: '두더지를 잡으려던 물건입니다. 두더지는 무사합니다.',
    roblox: '서버가 덫 위치를 정하고 0.1초 주기로 밟음을 본다(한 사람당 동시 8개, 넘으면 오래된 것부터 없앤다). 발동 시 원형 판정과 연쇄 3. 바닥을 찍는 H.',
  },
];

/* ───────────────────────── 양손도끼 ───────────────────────── */

const AXE_2H: UltimateDef[] = [
  {
    id: 'ULT_C_axe2h_1', name: '큰 탈곡', pool: 'common', classes: ['axe2h'], minQuality: 'normal', weight: W_NORMAL, element: 'physical',
    desc: '{durSec} 동안 걸으며 크게 돌아 {tickSec}마다 주변 적을 끌어당기고 무기 피해의 {tick}를 줍니다.',
    vals: { durSec: 3, tickSec: 0.3, tick: 0.9 },
    ability: {
      cooldown: 28, mana: 30, lock: 0, ai: { range: 7, minEnemies: 4 },
      effects: [{ k: 'spin', duration: 3, tick: 0.3, radius: 8, moveMul: 0.9, pull: 2, vfx: 'axe', hit: { mul: 0.9, tags: ['ultimate', 'whirl'] } }],
    },
    flavor: '알곡은 남고 껍질은 날아갑니다. 토마토는 전부 날아갑니다.',
    roblox: '서버가 0.3초 주기로 시전자 중심 원을 10회 판정한다. Whirlwind 여섯 바퀴(한 바퀴 0.5초), 판정 주기는 애니메이션과 무관하다.',
  },
  {
    id: 'ULT_C_axe2h_2', name: '겨울 벌목', pool: 'common', classes: ['axe2h'], minQuality: 'normal', weight: W_NORMAL, element: 'cold',
    desc: '앞을 넓게 쓸어 무기 피해의 {dmg}를 주고 {freezeSec} 동안 얼립니다. 되돌아 쓸며 {last}를 주고 멀리 밀어냅니다. 되돌아 쓸 때는 치명 확률이 {crit} 높고, 언 적은 깨지며 더 크게 다칩니다.',
    vals: { dmg: 4.6, freezeSec: 1.8, last: 3.4, crit: 0.3 },
    ability: {
      cooldown: 28, mana: 30, lock: 1.1, ai: { range: 10, minEnemies: 4 },
      effects: [{ k: 'seq', steps: [
        { at: 0.3, do: [{ k: 'arc', range: 11, angleDeg: 170, vfx: 'frost', hit: { mul: 4.6, element: 'cold', tags: ['ultimate', 'basic'], status: [{ id: 'freeze', chance: 1, duration: 1.8 }] } }] },
        { at: 1, do: [{ k: 'arc', range: 11, angleDeg: 170, vfx: 'icicle', hit: { mul: 3.4, element: 'cold', tags: ['ultimate', 'basic'], crit: 0.3, knock: 6 } }] },
      ] }],
    },
    flavor: '언 나무가 잘 쪼개집니다. 언 토마토는 더 잘 쪼개집니다.',
    roblox: '서버가 부채꼴 판정 2회. A와 B를 한 번씩.',
  },
  {
    id: 'ULT_C_axe2h_3', name: '아궁이 쪼개기', pool: 'common', classes: ['axe2h'], minQuality: 'magic', weight: W_MAGIC, element: 'fire',
    desc: '앞의 적 하나를 두 번 내리찍어 무기 피해의 {dmg}씩 주고 기절을 쌓습니다. 첫 타와 함께 조준한 곳에 아궁이가 열려 {durSec} 동안 {tickSec}마다 {tick}를 주고, 둘째 타는 {burnSec} 동안 초당 {scorch}로 태웁니다.',
    vals: { dmg: 7, durSec: 4, tickSec: 0.5, tick: 0.4, burnSec: 3, scorch: 0.4 },
    ability: {
      cooldown: 32, mana: 34, lock: 1.4, ai: { range: 8, minEnemies: 1 },
      effects: [{ k: 'seq', steps: [
        { at: 0.4, do: [
          { k: 'arc', range: 9, angleDeg: 50, max: 1, vfx: 'ember', hit: { mul: 7, element: 'fire', tags: ['ultimate', 'heavy'], stun: 20 } },
          { k: 'zone', id: 'ult_hearth', at: 'aim', radius: 3.5, duration: 4, tick: 0.5, vfx: 'ember', hit: { mul: 0.4, element: 'fire', tags: ['ultimate', 'area'] } },
        ] },
        { at: 1.2, do: [{ k: 'arc', range: 9, angleDeg: 50, max: 1, vfx: 'ember', hit: { mul: 7, element: 'fire', tags: ['ultimate', 'heavy'], stun: 30, status: [{ id: 'burn', chance: 1, duration: 3, power: 0.4 }] } }] },
      ] }],
    },
    flavor: '장작을 패다 보면 아궁이까지 패게 되는 날이 있습니다.',
    roblox: '서버가 가장 가까운 1명 부채꼴 2회와 고정 장판 1개를 판정한다. H 두 번(둘째는 첫 타격 뒤 다시 발사).',
  },
  {
    id: 'ULT_C_axe2h_4', name: '마른번개', pool: 'common', classes: ['axe2h'], minQuality: 'magic', weight: W_MAGIC, element: 'lightning',
    desc: '가까운 적에게 무적으로 {hitN}번 건너뛰며 경로의 적에게 무기 피해의 {dmg}씩 줍니다. 마지막 자리에서 번개가 최대 {jumpN}명에게 튀어 {arc}와 감전을 줍니다.',
    vals: { hitN: 4, dmg: 1.6, jumpN: 5, arc: 2.2 },
    ability: {
      cooldown: 26, mana: 32, lock: 1.3, ai: { range: 10, minEnemies: 3 },
      effects: [{ k: 'seq', steps: [
        { at: 0, do: [{ k: 'dash', toward: 'nearest', distance: 10, speed: 50, width: 4, invuln: true, vfx: 'bolt', hit: { mul: 1.6, element: 'lightning', tags: ['ultimate', 'evade'] } }] },
        { at: 0.35, do: [{ k: 'dash', toward: 'nearest', distance: 10, speed: 50, width: 4, invuln: true, vfx: 'bolt', hit: { mul: 1.6, element: 'lightning', tags: ['ultimate', 'evade'] } }] },
        { at: 0.7, do: [{ k: 'dash', toward: 'nearest', distance: 10, speed: 50, width: 4, invuln: true, vfx: 'bolt', hit: { mul: 1.6, element: 'lightning', tags: ['ultimate', 'evade'] } }] },
        { at: 1.05, do: [{ k: 'dash', toward: 'nearest', distance: 10, speed: 50, width: 4, invuln: true, vfx: 'bolt', hit: { mul: 1.6, element: 'lightning', tags: ['ultimate', 'evade'] }, end: [
          { k: 'chain', from: 'self', jumps: 5, range: 8, falloff: 0, vfx: 'bolt', hit: { mul: 2.2, element: 'lightning', tags: ['ultimate'], status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] } },
        ] }] },
      ] }],
    },
    flavor: '비 없는 번개는 밭에 도움이 안 됩니다. 농부에게는 됩니다.',
    roblox: '서버가 매번 가까운 적을 골라 이동 검증 예외 4회, 끝에 연쇄 5. A·B·A에 잔상 넷(Dodge는 쓰지 않음).',
  },
  {
    id: 'ULT_C_axe2h_5', name: '과숙 연쇄', pool: 'common', classes: ['axe2h'], minQuality: 'rare', weight: W_RARE, element: 'poison',
    desc: '주변을 쓸어 무기 피해의 {start}를 줍니다. {durSec} 동안 처치한 적은 썩은 과육으로 터져 주변에 {pop}를 주며 최대 {jumpN}번 이어집니다({popGapSec}마다 한 번). 그동안 처치마다 {hasteSec} 동안 공격 속도가 {haste}씩 {stackN}번까지 쌓입니다. 이 궁극이 열린 무기로 처치하면 재사용이 {cutSec} 줄어듭니다({gapSec}마다 한 번).',
    vals: { start: 4.5, durSec: 10, pop: 1.4, jumpN: 3, popGapSec: 0.25, hasteSec: 4, haste: 0.04, stackN: 8, cutSec: 0.2, gapSec: 0.5 },
    ability: {
      cooldown: 38, mana: 40, lock: 0.5, ai: { range: 8, minEnemies: 5 },
      effects: [
        { k: 'circle', at: 'self', radius: 9, delay: 0.25, vfx: 'spore', hit: { mul: 4.5, element: 'poison', tags: ['ultimate', 'area'] } },
        { k: 'buff', buff: {
          id: 'ult_overripe', name: '과숙 연쇄', duration: 10, icon: 'spore',
          triggers: [
            { on: 'kill', cooldown: 0.25, do: [{ k: 'explode', radius: 5, chain: 3, vfx: 'spore', hit: { mul: 1.4, element: 'poison', tags: ['ultimate', 'proc'] } }] },
            { on: 'kill', do: [{ k: 'buff', buff: { id: 'ult_overripe_haste', name: '과숙', duration: 4, maxStacks: 8, icon: 'spore', mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.04 }] } }] },
          ],
        } },
      ],
    },
    triggers: [{ on: 'kill', cooldown: 0.5, do: [{ k: 'cooldown', which: 'ultimate', seconds: 0.2 }] }],
    flavor: '하나가 썩으면 상자째 썩습니다. 이번에는 좋은 소식입니다.',
    roblox: '처치 콜백에서 폭발(0.25초에 한 번, 깊이 3, 한 연쇄에서 같은 적은 한 번)과 중첩을 처리하고 재사용은 서버 시각에서 뺀다. 시전은 Whirlwind 한 바퀴.',
  },
  {
    id: 'ULT_C_axe2h_6', name: '버티는 그루터기', pool: 'common', classes: ['axe2h'], minQuality: 'rare', weight: W_RARE, element: 'physical',
    desc: '주변을 밀어내며 무기 피해의 {start}를 줍니다. {durSec} 동안 최대 생명력의 {shield}만큼 보호막을 두르고 받는 피해를 {less} 줄입니다. 그동안 맞으면 도끼가 저절로 돌아 주변에 {counter}를 되돌려 줍니다({gapSec}마다 한 번).',
    vals: { start: 3, durSec: 8, shield: 0.2, less: 0.35, counter: 1, gapSec: 0.6 },
    ability: {
      cooldown: 36, mana: 38, lock: 0.3, ai: { range: 6, minEnemies: 4 },
      effects: [
        { k: 'seq', steps: [{ at: 0.25, do: [{ k: 'push', at: 'self', radius: 7, strength: 5, hit: { mul: 3, tags: ['ultimate', 'area'] } }] }] },
        { k: 'shield', pctLife: 0.2, duration: 8 },
        { k: 'buff', buff: {
          id: 'ult_stump', name: '버티는 그루터기', duration: 8, icon: 'quake', mods: [{ stat: 'damageTaken', kind: 'more', value: -0.35 }],
          triggers: [{ on: 'hurt', cooldown: 0.6, do: [{ k: 'circle', at: 'self', radius: 8, vfx: 'axe', hit: { mul: 1, tags: ['ultimate', 'proc'] } }] }],
        } },
      ],
    },
    flavor: '나무는 베여도 그루터기는 자리를 비켜 주지 않습니다.',
    roblox: '피격 확정 콜백에서 시전자 중심 원 판정(0.6초 대기). 시전은 H, 반격은 하던 동작을 끊지 않고 클라이언트 도끼 잔상만 돈다.',
  },
];

/* ───────────────────────── 한손둔기 ───────────────────────── */

const MACE_1H: UltimateDef[] = [
  {
    id: 'ULT_C_mace1h_1', name: '종 울림', pool: 'common', classes: ['mace1h'], minQuality: 'normal', weight: W_NORMAL, element: 'physical',
    desc: '둔기로 방패를 쳐 가까운 적에게 무기 피해의 {dmg}를 주고 기절을 크게 쌓습니다. 이어진 울림이 더 넓게 퍼져 {last}를 주고 밀어내며 기절을 더 쌓습니다.',
    vals: { dmg: 4, last: 3.2 },
    ability: {
      cooldown: 26, mana: 28, lock: 0.8, ai: { range: 6, minEnemies: 3 },
      effects: [{ k: 'seq', steps: [
        { at: 0.3, do: [{ k: 'circle', at: 'self', radius: 6, vfx: 'bell', hit: { mul: 4, tags: ['ultimate', 'area'], stun: 80 } }] },
        { at: 0.7, do: [{ k: 'circle', at: 'self', radius: 10, vfx: 'bell', hit: { mul: 3.2, tags: ['ultimate', 'area'], stun: 40, knock: 5 } }] },
      ] }],
    },
    flavor: '점심시간을 알리는 종입니다. 점심은 당신들입니다.',
    roblox: '서버가 시전자 중심 원 판정 2회와 기절 누적을 확정한다. 방패 밀치기 H의 앞부분.',
  },
  {
    id: 'ULT_C_mace1h_2', name: '모루 벼락', pool: 'common', classes: ['mace1h'], minQuality: 'normal', weight: W_NORMAL, element: 'lightning',
    desc: '앞의 적 최대 {targetN}명을 {hitN}번 두드려 무기 피해의 {dmg}씩 줍니다. 마지막에 벼락을 실어 적 하나를 내리쳐 {last}와 감전을 줍니다. 모든 타격이 기절을 쌓습니다.',
    vals: { targetN: 2, hitN: 3, dmg: 2.2, last: 7 },
    ability: {
      cooldown: 26, mana: 28, lock: 1.35, ai: { range: 5.5, minEnemies: 1 },
      effects: [{ k: 'seq', steps: [
        { at: 0.15, do: [{ k: 'repeat', times: 3, interval: 0.3, do: [{ k: 'arc', range: 5.5, angleDeg: 60, max: 2, vfx: 'spark', hit: { mul: 2.2, element: 'lightning', tags: ['ultimate', 'basic'], stun: 15 } }] }] },
        { at: 1.15, do: [{ k: 'arc', range: 6.5, angleDeg: 60, max: 1, vfx: 'bolt', hit: { mul: 7, element: 'lightning', tags: ['ultimate', 'heavy'], stun: 50, status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] } }] },
      ] }],
    },
    flavor: '두드릴수록 좋아지는 것은 쇠와 장단입니다. 토마토는 아닙니다.',
    roblox: '서버가 부채꼴 3회(2명)와 마지막 1명을 예약한다. A, B, A 뒤 H.',
  },
  {
    id: 'ULT_C_mace1h_3', name: '화덕문 돌진', pool: 'common', classes: ['mace1h'], minQuality: 'magic', weight: W_MAGIC, element: 'fire',
    desc: '달군 문짝을 앞세우듯 무적으로 {reachN}스터드를 돌진해 무기 피해의 {dmg}를 주고 밀어냅니다. 멈춘 자리가 폭발해 {burst}를 주고 기절을 쌓으며, {durSec} 동안 불길이 남아 {tickSec}마다 {tick}를 줍니다.',
    vals: { reachN: 16, dmg: 3, burst: 3.6, durSec: 3, tickSec: 0.5, tick: 0.35 },
    ability: {
      cooldown: 28, mana: 32, lock: 0.6, ai: { range: 13, minEnemies: 3 },
      effects: [{ k: 'dash', toward: 'aim', distance: 16, speed: 40, width: 5, invuln: true, vfx: 'ember', hit: { mul: 3, element: 'fire', tags: ['ultimate', 'evade'], knock: 4 }, end: [
        { k: 'circle', at: 'self', radius: 6, vfx: 'ember', hit: { mul: 3.6, element: 'fire', tags: ['ultimate', 'area'], stun: 35 } },
        { k: 'zone', id: 'ult_oven_door', at: 'self', radius: 5, duration: 3, tick: 0.5, vfx: 'ember', hit: { mul: 0.35, element: 'fire', tags: ['ultimate', 'area'] } },
      ] }],
    },
    flavor: '문은 밀어서 여는 것. 앞에 누가 있으면 더 힘껏.',
    roblox: '이동 검증 예외 1회와 경로 폭 판정, 끝에 원형 판정과 짧은 장판. 방패 세우기(새 슬롯 E)로 달리고 B로 끝낸다.',
  },
  {
    id: 'ULT_C_mace1h_4', name: '과육 방아', pool: 'common', classes: ['mace1h'], minQuality: 'magic', weight: W_MAGIC, element: 'poison',
    desc: '적이 가장 몰린 곳에 커다란 방앗공이가 {hitN}번 흩어져 떨어집니다. 한 번에 무기 피해의 {dmg}를 주고 기절을 조금 쌓으며 {venomSec} 동안 초당 {venom}로 중독시킵니다.',
    vals: { hitN: 6, dmg: 2.8, venomSec: 4, venom: 0.25 },
    ability: {
      cooldown: 28, mana: 32, lock: 0.35, ai: { range: 14, minEnemies: 5 },
      effects: [{ k: 'strike', target: 'densest', count: 6, radius: 4, spread: 5, delay: 0.5, interval: 0.18, vfx: 'juice', hit: { mul: 2.8, element: 'poison', tags: ['ultimate', 'area'], stun: 12, status: [{ id: 'poison', chance: 1, duration: 4, power: 0.25 }] } }],
    },
    flavor: '쿵덕, 쿵덕. 장단이 맞으면 소스가 됩니다.',
    roblox: '서버가 가장 몰린 지점과 낙하점 6개를 정하고 0.18초 간격으로 원형 판정한다. 치켜들기(새 슬롯 D) 뒤 B 한 번, 여섯 번의 낙하는 클라이언트 방앗공이.',
  },
  {
    id: 'ULT_C_mace1h_5', name: '눈벽', pool: 'common', classes: ['mace1h'], minQuality: 'rare', weight: W_RARE, element: 'cold',
    desc: '주변에 무기 피해의 {start}를 주고 {freezeSec} 동안 얼립니다. 파티가 {durSec} 동안 최대 생명력의 {shield}만큼 보호막을 얻습니다. 그동안 막기 확률이 {block} 늘고, 막을 때마다 눈이 튀어 주변에 {counter}를 주고 한기를 한 번 쌓습니다(처음 {slow} 느려짐, {gapSec}마다 한 번). 이 궁극이 열린 무기로 막으면 재사용이 {cutSec} 줄어듭니다({restSec}마다 한 번).',
    vals: { start: 3, freezeSec: 1, durSec: 8, shield: 0.25, block: 0.2, counter: 1.2, slow: 0.3, gapSec: 0.5, cutSec: 0.5, restSec: 1 },
    ability: {
      cooldown: 36, mana: 38, lock: 0.35, ai: { range: 7, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 7, delay: 0.15, vfx: 'frost', hit: { mul: 3, element: 'cold', tags: ['ultimate', 'area'], status: [{ id: 'freeze', chance: 1, duration: 1 }] } },
        { k: 'shield', pctLife: 0.25, duration: 8, target: 'party' },
        { k: 'buff', buff: {
          id: 'ult_snow_wall', name: '눈벽', duration: 8, icon: 'frost', mods: [{ stat: 'block', kind: 'flat', value: 0.2 }],
          triggers: [{ on: 'block', cooldown: 0.5, do: [{ k: 'circle', at: 'self', radius: 5.5, vfx: 'frost', hit: { mul: 1.2, element: 'cold', tags: ['ultimate', 'proc'], status: [{ id: 'chill', chance: 1, duration: 2, power: 0.3 }] } }] }],
        } },
      ],
    },
    triggers: [{ on: 'block', cooldown: 1, do: [{ k: 'cooldown', which: 'ultimate', seconds: 0.5 }] }],
    flavor: '눈싸움은 벽을 먼저 쌓은 쪽이 이깁니다.',
    roblox: '서버가 파티 보호막과 막기 확정 콜백의 원형 판정을 처리한다. 방패 세우기(새 슬롯 E), 막기는 React.',
  },
  {
    id: 'ULT_C_mace1h_6', name: '골렘 두레', pool: 'common', classes: ['mace1h'], minQuality: 'rare', weight: W_RARE, element: 'physical',
    desc: '{durSec} 동안 과육 골렘이 함께 싸우며 한 번에 무기 피해의 {golem}를 줍니다. 그동안 기력 소모가 {save} 줄고, 강공격을 맞힌 자리에는 골렘의 주먹이 떨어져 주변에 {fist}를 주고 기절을 쌓습니다({gapSec}마다 한 번).',
    vals: { durSec: 14, golem: 1.3, save: 0.3, fist: 2.6, gapSec: 1.2 },
    ability: {
      cooldown: 42, mana: 42, lock: 0.5, ai: { range: 8, minEnemies: 2 },
      effects: [
        { k: 'summon', unit: 'golem', count: 1, life: 14, max: 1, hit: { mul: 1.3, tags: ['ultimate', 'summon'] } },
        { k: 'buff', buff: {
          id: 'ult_golem_team', name: '골렘 두레', duration: 14, icon: 'fist', mods: [{ stat: 'manaCost', kind: 'inc', value: -0.3 }],
          triggers: [{ on: 'heavyHit', cooldown: 1.2, do: [{ k: 'strike', target: 'target', count: 1, radius: 4, delay: 0.45, vfx: 'fist', hit: { mul: 2.6, tags: ['ultimate', 'proc'], stun: 30 } }] }],
        } },
      ],
    },
    flavor: '품앗이 조건은 간단합니다. 남은 과육은 골렘이 갖습니다.',
    roblox: '골렘 1기의 이동과 공격을 서버가 갱신한다. 강공격 명중 콜백에서 지연 원형 판정. 시전은 땅을 두드리는 H.',
  },
];

/* ───────────────────────── 양손둔기 ───────────────────────── */

const MACE_2H: UltimateDef[] = [
  {
    id: 'ULT_C_mace2h_1', name: '밭 갈아엎기', pool: 'common', classes: ['mace2h'], minQuality: 'normal', weight: W_NORMAL, element: 'physical',
    desc: '땅을 내리쳐 주변에 무기 피해의 {dmg}를 주고 밀어냅니다. 흙더미 {waveN}줄기가 사방으로 뒤집히며 {wave}를 줍니다. 둘 다 기절을 쌓습니다.',
    vals: { dmg: 4.2, waveN: 6, wave: 4.2 },
    ability: {
      cooldown: 28, mana: 30, lock: 0.85, ai: { range: 9, minEnemies: 4 },
      effects: [{ k: 'seq', steps: [
        { at: 0.45, do: [
          { k: 'circle', at: 'self', radius: 6, vfx: 'quake', hit: { mul: 4.2, tags: ['ultimate', 'area'], stun: 25, knock: 3 } },
          // 여섯 줄기를 60°씩 벌려 한 바퀴를 채운다.
          { k: 'wave', length: 15, width: 5, speed: 22, count: 6, spreadDeg: 300, vfx: 'quake', hit: { mul: 4.2, tags: ['ultimate', 'area'], stun: 20 } },
        ] },
      ] }],
    },
    flavor: '밭이 좋아지려면 한번 다 뒤집어야 합니다. 세상도 그렇습니다.',
    roblox: '서버가 원형 1회와 직선 파동 6개를 판정한다. H 한 번, 흙 파트는 클라이언트.',
  },
  {
    id: 'ULT_C_mace2h_2', name: '빙하 떡메', pool: 'common', classes: ['mace2h'], minQuality: 'normal', weight: W_NORMAL, element: 'cold',
    desc: '조준한 곳에 얼음 떡메를 내리쳐 적 하나에게 무기 피해의 {dmg}를 주고 기절을 크게 쌓으며 {chillSec} 동안 {slow} 느리게 합니다. 떡메는 {waitSec} 뒤에 떨어집니다.',
    vals: { dmg: 15, chillSec: 4, slow: 0.4, waitSec: 0.9 },
    ability: {
      cooldown: 30, mana: 32, lock: 1, ai: { range: 10, minEnemies: 1 },
      effects: [{ k: 'circle', at: 'aim', radius: 3, max: 1, delay: 0.9, vfx: 'icicle', hit: { mul: 15, element: 'cold', tags: ['ultimate', 'heavy'], stun: 80, status: [{ id: 'chill', chance: 1, duration: 4, power: 0.4 }] } }],
    },
    flavor: '천 년 동안 흘러온 것이 하필 여기 떨어졌습니다.',
    roblox: '서버가 조준점을 시전 순간 고정하고 0.9초 뒤 반경 3의 1명을 판정한다. H 한 번, 떡메 모델은 클라이언트.',
  },
  {
    id: 'ULT_C_mace2h_3', name: '번개 자석', pool: 'common', classes: ['mace2h'], minQuality: 'magic', weight: W_MAGIC, element: 'lightning',
    desc: '조준한 곳에 {durSec} 동안 적을 빨아들이는 자석 웅덩이를 만들어 {tickSec}마다 무기 피해의 {tick}와 감전을 줍니다. 생기면서 한 번 크게 튀어 {burst}를 주고 기절을 쌓습니다.',
    vals: { durSec: 5, tickSec: 0.5, tick: 0.7, burst: 3.2 },
    ability: {
      cooldown: 32, mana: 34, lock: 0.5, ai: { range: 12, minEnemies: 5 },
      effects: [
        { k: 'circle', at: 'aim', radius: 6, delay: 0.4, vfx: 'bolt', hit: { mul: 3.2, element: 'lightning', tags: ['ultimate', 'area'], stun: 45 } },
        { k: 'zone', id: 'ult_lode_pool', at: 'aim', radius: 7.5, duration: 5, tick: 0.5, pull: 4, delay: 0.4, vfx: 'spark', hit: { mul: 0.7, element: 'lightning', tags: ['ultimate', 'area'], status: [{ id: 'shock', chance: 1, duration: 4, power: 0.25 }] } },
      ],
    },
    flavor: '쇠가 아니어도 끌려옵니다. 호기심이 무겁기 때문입니다.',
    roblox: '서버가 0.5초 주기로 장판 판정과 끌어당김을 적용한다(보스는 끌리지 않음). B로 내리찍는다.',
  },
  {
    id: 'ULT_C_mace2h_4', name: '굴뚝 뛰어내리기', pool: 'common', classes: ['mace2h'], minQuality: 'magic', weight: W_MAGIC, element: 'fire',
    desc: '무적으로 솟구쳐 {reachN}스터드 앞에 내려앉으며 무기 피해의 {dmg}를 주고 밀어내고 기절을 쌓습니다. 착지한 자리에는 {durSec} 동안 잉걸불이 남아 {tickSec}마다 {tick}를 줍니다.',
    vals: { reachN: 10, dmg: 5, durSec: 4, tickSec: 0.5, tick: 0.4 },
    ability: {
      cooldown: 26, mana: 30, lock: 0.6, ai: { range: 10, minEnemies: 4 },
      effects: [{ k: 'leap', distance: 10, time: 0.5, invuln: true, vfx: 'ember', land: [
        { k: 'circle', at: 'self', radius: 7.5, vfx: 'ember', hit: { mul: 5, element: 'fire', tags: ['ultimate', 'area'], stun: 30, knock: 4 } },
        { k: 'zone', id: 'ult_chimney', at: 'self', radius: 6, duration: 4, tick: 0.5, vfx: 'ember', hit: { mul: 0.4, element: 'fire', tags: ['ultimate', 'area'] } },
      ] }],
    },
    flavor: '선물은 없습니다. 망치는 있습니다.',
    roblox: '서버가 도약(이동 검증 예외 1회)과 착지 원형 판정, 고정 장판 1개를 확정한다. 공중 내려찍기(새 슬롯 C).',
  },
  {
    id: 'ULT_C_mace2h_5', name: '뿌리 내리기', pool: 'common', classes: ['mace2h'], minQuality: 'rare', weight: W_RARE, element: 'physical',
    desc: '땅을 굴러 주변에 무기 피해의 {start}를 줍니다. {durSec} 동안 받는 피해가 {less} 줄고, 멈춰 서 있으면 {healSec}마다 생명력 {heal}를 회복합니다. 그동안 기본 공격을 쓸 때마다 땅이 울려 주변에 {quake}를 주고 기절을 쌓습니다.',
    vals: { start: 2, durSec: 10, less: 0.25, healSec: 1, heal: 0.03, quake: 0.9 },
    ability: {
      cooldown: 38, mana: 40, lock: 0.35, ai: { range: 6, minEnemies: 4 },
      effects: [
        { k: 'circle', at: 'self', radius: 6.5, delay: 0.2, vfx: 'quake', hit: { mul: 2, tags: ['ultimate', 'area'] } },
        { k: 'buff', buff: {
          id: 'ult_take_root', name: '뿌리 내리기', duration: 10, icon: 'quake', mods: [{ stat: 'damageTaken', kind: 'more', value: -0.25 }],
          triggers: [
            { on: 'still', every: 1, do: [{ k: 'heal', pctLife: 0.03 }] },
            { on: 'basicUse', do: [{ k: 'circle', at: 'self', radius: 6.5, delay: 0.3, vfx: 'quake', hit: { mul: 0.9, tags: ['ultimate', 'proc'], stun: 10 } }] },
          ],
        } },
      ],
    },
    flavor: '한자리에 오래 서 있으면 뿌리가 납니다. 좋은 땅이라면요.',
    roblox: '서버가 정지 여부를 1초 주기로 보고 회복한다. 기본 공격 접수 때 지연 원형 판정을 함께 예약. A·B 그대로.',
  },
  {
    id: 'ULT_C_mace2h_6', name: '덩굴 밭주인', pool: 'common', classes: ['mace2h'], minQuality: 'rare', weight: W_RARE, element: 'poison',
    desc: '{durSec} 동안 덩굴손 {vineN}기가 함께 싸우며 한 번에 무기 피해의 {vine}를 줍니다. 그동안 강공격의 재사용이 {faster} 짧아지고, 강공격을 쓸 때마다 조준한 곳에 {fieldSec} 동안 포자 밭이 생겨 {tickSec}마다 {tick}를 줍니다. 처치하면 {chance} 확률로 덩굴손이 {sproutSec} 동안 하나 더 자랍니다(모두 {limitN}기까지).',
    vals: { durSec: 12, vineN: 3, vine: 0.4, faster: 0.25, fieldSec: 4, tickSec: 0.5, tick: 0.4, chance: 0.3, sproutSec: 8, limitN: 5 },
    ability: {
      cooldown: 40, mana: 42, lock: 0.45, ai: { range: 9, minEnemies: 3 },
      effects: [
        { k: 'summon', unit: 'vineling', count: 3, life: 12, max: 5, hit: { mul: 0.4, element: 'poison', tags: ['ultimate', 'summon'] } },
        { k: 'buff', buff: {
          id: 'ult_vine_lord', name: '덩굴 밭주인', duration: 12, icon: 'spore',
          moves: [{ move: 'heavy', cooldownPct: -0.25 }],
          triggers: [
            { on: 'heavyUse', do: [{ k: 'zone', id: 'ult_vine_field', at: 'aim', radius: 5, duration: 4, tick: 0.5, max: 2, vfx: 'spore', hit: { mul: 0.4, element: 'poison', tags: ['ultimate', 'proc'] } }] },
            { on: 'kill', chance: 0.3, do: [{ k: 'summon', unit: 'vineling', count: 1, life: 8, max: 5, hit: { mul: 0.4, element: 'poison', tags: ['ultimate', 'summon'] } }] },
          ],
        } },
      ],
    },
    flavor: '등기는 없지만 다들 주인이 누구인지 압니다.',
    roblox: '덩굴손 5기 이하를 서버가 1초 주기로 갱신하고 장판은 동시 2개 상한. 시전은 땅에 꽂는 H.',
  },
];

export const COMMON_ULTIMATES: UltimateDef[] = [...SWORD_1H, ...SWORD_2H, ...AXE_1H, ...AXE_2H, ...MACE_1H, ...MACE_2H];

/* ───────────────────────── 모든 궁극의 공통 규칙 ───────────────────────── */

/** 공용·전장·룬워드 궁극이 함께 쓰는 규칙. 뜻은 docs/03-ultimates.md */
export const ULTIMATE_RULES = {
  /** 궁극이 만든 장판·궤도·소환·덫의 시간에 duration 능력치를 이 비율만큼만 적용한다. 버프와 fixed인 것, 시전 중의 회전·광선은 받지 않고 상태 이상은 그대로 다 받는다 */
  durationShare: 0.5,
  /** 보호막이나 받는 피해 감소를 주는 궁극은 그 궁극 전체가 duration을 받지 않는다 */
  guardDurationShare: 0,
  /** 궁극은 쓴 뒤 유지 시간의 이 배가 지나기 전에는 다시 쓸 수 없다(가동률 50%). 재사용 감소와 초 단위 단축 모두 이 바닥을 넘지 못한다 */
  upkeepCycleMul: 2,
  /** 초 단위 단축(cooldown 효과)의 합은 1초에 이만큼까지. 소환물(role minion) 처치는 단축 방아쇠로 세지 않는다 */
  flatCut: { perSec: 1, ignoresMinions: true },
  /** 궁극 폭발의 연쇄는 한 원인에서 같은 적을 한 번만 친다 */
  explodeHitsOncePerChain: true,
  /** 한 시전이 예약하는 서버 판정 단계, 한 사람의 동시 덫, 도약의 상한 */
  stepsMax: 30, trapsMax: 8, leap: { distance: 10, time: 0.5 },
} as const;

const inner = (e: Effect): readonly Effect[] => (e.k === 'seq' ? e.steps.flatMap((s) => s.do) : e.k === 'repeat' ? e.do : e.k === 'dash' ? e.end ?? [] : e.k === 'leap' ? e.land : e.k === 'random' ? e.from : e.k === 'zone' ? e.onEnd ?? [] : e.k === 'consume' ? [...(e.perStack ?? []), ...(e.do ?? [])] : []);
const cutsDamage = (b: BuffSpec): boolean => (b.mods ?? []).some((m) => m.stat === 'damageTaken');
const guards = (list: readonly Effect[]): boolean => list.some((e) => e.k === 'shield' || (e.k === 'buff' && cutsDamage(e.buff)) || (e.k === 'zone' && e.buff !== undefined && cutsDamage(e.buff)) || guards(inner(e)));

/** 궁극이 만든 것(버프와 fixed는 빼고)의 시간에 곱하는 값. durationInc는 상한(ACTIONS.damage.durationMax)을 적용한 duration 증가 */
export const ultimateDurationMul = (u: UltimateDef, durationInc: number): number => 1 + durationInc * (guards(u.ability.effects) ? ULTIMATE_RULES.guardDurationShare : ULTIMATE_RULES.durationShare);

const upkeep = (list: readonly Effect[], mul: number): number => list.reduce((best, e) => {
  const scaled = (v: number, fixed = false): number => v * (fixed ? 1 : mul);
  const own = e.k === 'buff' ? num(e.buff.duration) : e.k === 'shield' ? scaled(num(e.duration)) : e.k === 'summon' ? scaled(num(e.life)) : e.k === 'orbit' ? scaled(num(e.duration), e.fixed) : e.k === 'zone' && (e.follow || e.buff || e.healPct !== undefined) ? scaled(num(e.duration), e.fixed) : 0;
  return Math.max(best, own, upkeep(inner(e), mul));
}, 0);
/** 유지 시간: 시전이 영웅과 아군에게 남기는 것(버프·보호막·소환·궤도·따라다니는 장판·아군을 돕는 장판) 가운데 가장 긴 시간 */
export const ultimateUpkeep = (u: UltimateDef, durationInc = 0): number => upkeep(u.ability.effects, ultimateDurationMul(u, durationInc));
/** 쓴 순간부터 이 시간이 지나야 다시 쓸 수 있다(재사용이 먼저 끝나도) */
export const ultimateMinCycle = (u: UltimateDef, durationInc = 0): number => ultimateUpkeep(u, durationInc) * ULTIMATE_RULES.upkeepCycleMul;

const steps = (list: readonly Effect[]): number => list.reduce((sum, e) => {
  switch (e.k) {
    case 'arc': case 'circle': case 'line': case 'chain': case 'push': case 'pull': case 'explode': case 'execute': case 'status': return sum + 1;
    case 'wave': return sum + num(e.count, 1, 1);
    case 'shot': case 'strike': case 'trap': return sum + num(e.count);
    case 'spin': case 'beam': return sum + Math.floor(num(e.duration) / num(e.tick) + 1e-6);
    case 'zone': return sum + Math.floor(num(e.duration) / num(e.tick) + 1e-6) + steps(e.onEnd ?? []);
    // 궤도는 대상마다의 간격(hitEvery)으로만 맞으므로 서버는 그 주기의 고리 판정 하나로 처리한다. 낱개의 자리는 그 판정 안에서 시각으로 구한다
    case 'orbit': return sum + Math.floor(num(e.duration) / num(e.hitEvery) + 1e-6);
    case 'dash': return sum + (e.hit ? 1 : 0) + steps(e.end ?? []);
    case 'repeat': return sum + steps(e.do) * num(e.times);
    case 'seq': case 'leap': case 'random': return sum + steps(inner(e));
    default: return sum;
  }
}, 0);
/** 한 시전이 예약하는 서버 판정 단계. 버프가 나중에 부르는 효과와 소환물의 공격은 세지 않는다 */
export const ultimateSteps = (u: UltimateDef): number => steps(u.ability.effects);

/* ───────────────────────── 모션 ───────────────────────── */

/** 무기 그래프의 슬롯. A·B·H·Whirl은 있는 것, C(공중 내려찍기)·D(치켜들기)·E(방패 세우기, 한손만)는 새 슬롯 */
export type MotionSlot = 'A' | 'B' | 'H' | 'Whirl' | 'C' | 'D' | 'E';
/** at: 시전 뒤 발사 시각. speed: 재생 배속(1~3.4). loops: Whirl 바퀴 수. ghosts: 클라이언트가 그리는 잔상 수(다단 판정·연속 돌진) */
export interface UltimateMotion { slot: MotionSlot; speed: number; at: number; loops?: number; ghosts?: number }
/** 새 슬롯의 원본 시간. hit은 닿는 순간 */
export const ULTIMATE_CLIPS: Record<'C' | 'D' | 'E', { duration: number; hit: number }> = { C: { duration: 0.9, hit: 0.6 }, D: { duration: 0.6, hit: 0.3 }, E: { duration: 0.6, hit: 0.25 } };

// 닿는 시각 = at + 클립의 hit ÷ speed. 다음 발사는 앞 모션이 닿은 뒤에 한다(AttackCancel 뒤 다시 발사).
export const COMMON_ULTIMATE_MOTIONS: Record<string, readonly UltimateMotion[]> = {
  ULT_C_sword1h_1: [{ slot: 'A', speed: 1, at: 0, ghosts: 6 }, { slot: 'H', speed: 2, at: 0.56 }],
  ULT_C_sword1h_2: [{ slot: 'A', speed: 1.2, at: 0, ghosts: 3 }, { slot: 'B', speed: 1.4, at: 0.48 }],
  ULT_C_sword1h_3: [{ slot: 'B', speed: 2.6, at: 0 }],
  ULT_C_sword1h_4: [{ slot: 'E', speed: 1.2, at: 0 }],
  ULT_C_sword1h_5: [{ slot: 'D', speed: 1.2, at: 0 }],
  ULT_C_sword1h_6: [{ slot: 'B', speed: 2.1, at: 0 }],
  ULT_C_sword2h_1: [{ slot: 'Whirl', speed: 1, at: 0, loops: 2 }],
  ULT_C_sword2h_2: [{ slot: 'D', speed: 1, at: 0 }, { slot: 'H', speed: 2.2, at: 0.31 }],
  ULT_C_sword2h_3: [{ slot: 'A', speed: 1, at: 0, ghosts: 2 }, { slot: 'H', speed: 2.6, at: 0.47 }],
  ULT_C_sword2h_4: [{ slot: 'H', speed: 3.4, at: 0 }],
  ULT_C_sword2h_5: [{ slot: 'B', speed: 2.3, at: 0 }],
  ULT_C_sword2h_6: [{ slot: 'B', speed: 2.6, at: 0 }],
  ULT_C_axe1h_1: [{ slot: 'A', speed: 2.5, at: 0 }, { slot: 'B', speed: 1.5, at: 0.24 }, { slot: 'H', speed: 2.4, at: 0.59 }],
  ULT_C_axe1h_2: [{ slot: 'B', speed: 2.8, at: 0 }],
  ULT_C_axe1h_3: [{ slot: 'C', speed: 1.5, at: 0 }],
  ULT_C_axe1h_4: [{ slot: 'H', speed: 3.4, at: 0 }],
  ULT_C_axe1h_5: [{ slot: 'D', speed: 2, at: 0 }],
  ULT_C_axe1h_6: [{ slot: 'H', speed: 3.4, at: 0 }],
  ULT_C_axe2h_1: [{ slot: 'Whirl', speed: 1, at: 0, loops: 6 }],
  ULT_C_axe2h_2: [{ slot: 'A', speed: 1.5, at: 0 }, { slot: 'B', speed: 1.2, at: 0.61 }],
  ULT_C_axe2h_3: [{ slot: 'H', speed: 2.2, at: 0 }, { slot: 'H', speed: 1.5, at: 0.62 }],
  ULT_C_axe2h_4: [{ slot: 'A', speed: 1.3, at: 0, ghosts: 2 }, { slot: 'B', speed: 1.3, at: 0.4, ghosts: 1 }, { slot: 'A', speed: 1.2, at: 0.86, ghosts: 1 }],
  ULT_C_axe2h_5: [{ slot: 'Whirl', speed: 1, at: 0, loops: 1 }],
  ULT_C_axe2h_6: [{ slot: 'H', speed: 3.4, at: 0 }],
  ULT_C_mace1h_1: [{ slot: 'H', speed: 2.9, at: 0 }],
  ULT_C_mace1h_2: [{ slot: 'A', speed: 3.4, at: 0 }, { slot: 'B', speed: 2, at: 0.2 }, { slot: 'A', speed: 2, at: 0.48 }, { slot: 'H', speed: 2.4, at: 0.79 }],
  ULT_C_mace1h_3: [{ slot: 'E', speed: 1.6, at: 0 }, { slot: 'B', speed: 2.2, at: 0.17 }],
  ULT_C_mace1h_4: [{ slot: 'D', speed: 1, at: 0 }, { slot: 'B', speed: 2.5, at: 0.3 }],
  ULT_C_mace1h_5: [{ slot: 'E', speed: 1.7, at: 0 }],
  ULT_C_mace1h_6: [{ slot: 'H', speed: 3.4, at: 0 }],
  ULT_C_mace2h_1: [{ slot: 'H', speed: 2, at: 0 }],
  ULT_C_mace2h_2: [{ slot: 'H', speed: 1, at: 0 }],
  ULT_C_mace2h_3: [{ slot: 'B', speed: 1.4, at: 0 }],
  ULT_C_mace2h_4: [{ slot: 'C', speed: 1.2, at: 0 }],
  ULT_C_mace2h_5: [{ slot: 'B', speed: 2.8, at: 0 }],
  ULT_C_mace2h_6: [{ slot: 'H', speed: 3.4, at: 0 }],
};
