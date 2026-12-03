// 룬워드 24종의 궁극. 그 룬워드에서만 열린다. 조합의 뜻이 한 장면이 된다. 규칙은 docs/03-ultimates.md, 조합은 docs/05-runes.md.
import type { Effect, Hit, HitTag, StatusApply, UltimateDef } from '@/core/contracts';

type Extra = Omit<Hit, 'mul' | 'element' | 'tags'>;
/** 첫 꼬리표는 ultimate, 둘째는 모양이나 행동 */
const hit = (mul: number, element: NonNullable<Hit['element']>, tag: HitTag, extra: Extra = {}): Hit => ({ mul, element, tags: ['ultimate', tag], ...extra });
/** 궁극의 버프가 만든 추가 타격 */
const proc = (mul: number, element: NonNullable<Hit['element']>, tag: HitTag, extra: Extra = {}): Hit => ({ mul, element, tags: ['ultimate', tag, 'proc'], ...extra });
const st = (id: StatusApply['id'], duration: number, power?: number, stacks?: number): StatusApply => ({ id, duration, ...(power === undefined ? {} : { power }), ...(stacks === undefined ? {} : { stacks }) });
const seq = (...steps: readonly (readonly [at: number, ...does: Effect[]])[]): Effect => ({ k: 'seq', steps: steps.map(([at, ...does]) => ({ at, do: does })) });

const EARLY: UltimateDef[] = [
  {
    id: 'ULT_RW_01', name: '봄갈이', pool: 'runeword', classes: ['axe2h', 'mace1h', 'mace2h'], weight: 0, element: 'physical',
    desc: '땅을 쳐 반지름 {groundN}에 무기 피해의 {ground}를 주고 둘레에 씨 {seedN}개를 묻습니다. 씨는 적이 밟으면 터져 반지름 {seedRN}에 {seed}를 줍니다. {sproutSec} 뒤 싹이 한꺼번에 솟아 반지름 {sproutN}에 {sprout}를 주고 밀어냅니다. 모두 기절 누적을 줍니다.',
    vals: { groundN: 6, ground: 3, seedN: 6, seedRN: 4, seed: 2.2, sproutSec: 2.6, sproutN: 10, sprout: 3.6 },
    ability: {
      cooldown: 30, mana: 34, lock: 0.8, ai: { range: 8, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'circle', at: 'self', radius: 6, hit: hit(3, 'physical', 'area', { stun: 40 }), vfx: 'quake' }],
        [0.3, { k: 'trap', count: 6, radius: 4, trigger: 2.4, arm: 0.6, life: 8, spread: 7, hit: hit(2.2, 'physical', 'area', { stun: 25 }), vfx: 'quake' }],
        [2.6, { k: 'circle', at: 'self', radius: 10, hit: hit(3.6, 'physical', 'area', { stun: 35, knock: 3 }), vfx: 'thorn' }],
      )],
    },
    flavor: '갈고, 묻고, 기다립니다. 이번에는 기다림이 조금 짧습니다.',
    roblox: '서버 원 2회와 덫 6개(0.2초 주기 접촉 검사). H로 바닥을 치고 씨·싹은 클라이언트 파트.',
  },
  {
    id: 'ULT_RW_02', name: '새벽 한 사발', pool: 'runeword', classes: ['sword1h', 'axe1h', 'mace1h'], weight: 0, element: 'cold',
    desc: '이슬을 들이켜 기력 {manaN}을 얻고, 튄 이슬이 반지름 {splashN}에 무기 피해의 {splash} 냉기 피해를 줍니다. {durSec} 동안 공격 속도가 {haste} 늘어나고, 연속 공격의 마지막 타가 맞으면 대상 둘레 반지름 {burstN}에 {burst} 냉기 피해(한손 무기라 절반 더 늘어남)와 {chillSec} 한기({slow} 둔화)를 줍니다.',
    vals: { manaN: 20, splashN: 6, splash: 3, durSec: 10, haste: 0.2, burstN: 4.5, burst: 1.2, chillSec: 3, slow: 0.2 },
    ability: {
      cooldown: 30, mana: 34, lock: 0.4, ai: { range: 7, minEnemies: 2 },
      effects: [
        { k: 'mana', amount: 20 },
        { k: 'circle', at: 'self', radius: 6, hit: hit(3, 'cold', 'area'), vfx: 'frost' },
        { k: 'buff', buff: {
          id: 'ult_rw02', name: '새벽 기운', duration: 10, icon: 'frost', mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.2 }],
          moves: [{ move: 'basic', onFinisher: [{ k: 'circle', at: 'target', radius: 4.5, hit: proc(1.2, 'cold', 'area', { status: [st('chill', 3, 0.2)] }), vfx: 'frost' }] }],
        } },
      ],
    },
    flavor: '해 뜨기 전에 마셔야 합니다. 해도 노리고 있거든요.',
    roblox: '서버 버프 10초와 마지막 타마다 원 1회. 무기 치켜들기 모션 하나, 이후는 기본 공격 A·B.',
  },
  {
    id: 'ULT_RW_03', name: '땅심', pool: 'runeword', classes: ['sword2h', 'axe2h', 'mace2h'], weight: 0, element: 'physical',
    desc: '무기를 땅에 박아 반지름 {plantN}에 무기 피해의 {plant}를 주고, {durSec} 동안 생명력 {ward}의 보호막을 얻고 받는 피해가 {guard} 줄어듭니다. 그동안 맞으면({gapSec}마다 한 번) 반지름 {backN}에 {back}를 되돌려 줍니다. {endSec} 뒤 땅이 밀려 올라와 반지름 {endN}에 {end}를 주고 밀어냅니다.',
    vals: { plantN: 7, plant: 2.5, durSec: 6, ward: 0.2, guard: 0.2, gapSec: 0.6, backN: 6, back: 0.8, endSec: 5.5, endN: 10, end: 4.2 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.5, ai: { range: 7, minEnemies: 4 },
      effects: [
        { k: 'shield', pctLife: 0.2, duration: 6 },
        { k: 'buff', buff: {
          id: 'ult_rw03', name: '땅심', duration: 6, icon: 'quake', mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.2 }],
          triggers: [{ on: 'hurt', cooldown: 0.6, do: [{ k: 'circle', at: 'self', radius: 6, hit: proc(0.8, 'physical', 'area', { stun: 15 }), vfx: 'quake' }] }],
        } },
        seq(
          [0, { k: 'circle', at: 'self', radius: 7, hit: hit(2.5, 'physical', 'area', { stun: 30 }), vfx: 'quake' }],
          [5.5, { k: 'circle', at: 'self', radius: 10, hit: hit(4.2, 'physical', 'area', { stun: 40, knock: 4 }), vfx: 'quake' }],
        ),
      ],
    },
    flavor: '뽑히지 않는 것 하나쯤은 있어야 밭이지요.',
    roblox: '서버 원 2회, 보호막·피해 감소 6초, 맞을 때 원(0.6초 간격). H 뒤 이동 자유, 끝 원은 모션 없음.',
  },
  {
    id: 'ULT_RW_04', name: '여우 시집가는 날', pool: 'runeword', classes: ['sword1h', 'sword2h'], weight: 0, element: 'fire',
    desc: '조준한 곳 반지름 {sunN}에 볕을 떨궈 무기 피해의 {sunDmg} 화염 피해와 {burnSec} 화상(초당 {burnDot})을 줍니다. 이어 빗줄기 {rainN}개가 떨어져 각각 반지름 {rainRN}에 {rainDmg} 냉기 피해와 {chillSec} 한기({slow} 둔화)를 줍니다. 끝으로 김이 터져 반지름 {steamN}에 {steam} 화염 피해를 주고 밀어내며 {weakSec} 동안 {weak} 취약하게 합니다.',
    vals: { sunN: 6, sunDmg: 3.4, burnSec: 4, burnDot: 0.2, rainN: 8, rainRN: 3, rainDmg: 1.1, chillSec: 3, slow: 0.2, steamN: 8, steam: 4.4, weakSec: 3, weak: 0.15 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.6, ai: { range: 12, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'strike', target: 'aim', count: 1, radius: 6, delay: 0.4, hit: hit(3.4, 'fire', 'area', { status: [st('burn', 4, 0.2)] }), vfx: 'ember' }],
        [0.7, { k: 'strike', target: 'aim', count: 8, radius: 3, spread: 6, delay: 0.3, interval: 0.12, hit: hit(1.1, 'cold', 'area', { status: [st('chill', 3, 0.2)] }), vfx: 'frost' }],
        [2.2, { k: 'circle', at: 'aim', radius: 8, hit: hit(4.4, 'fire', 'area', { knock: 2, status: [st('weak', 3, 0.15)] }), vfx: 'ember' }],
      )],
    },
    flavor: '맑은데 젖는 날, 여우는 시집을 가고 토마토는 찜통에 갑니다.',
    roblox: '서버 지연 원 9회 + 원 1회. A로 하늘을 가리키고 조준점은 서버가 14스터드로 제한.',
  },
  {
    id: 'ULT_RW_05', name: '뿌리째', pool: 'runeword', classes: ['axe1h', 'axe2h'], weight: 0, element: 'physical',
    desc: '반지름 {gripN}의 적을 {rootSec} 동안 속박하고 끌어당긴 뒤, 앞을 찍어 무기 피해의 {chop}와 과즙 흘림 {bleedN}중첩을 줍니다. 이어 통째로 뽑아 올려 반지름 {pullN}에 {pull}를 주고 생명력 {cut} 아래의 적을 끝냅니다(정예와 보스 제외, 이들에게는 {reap}를 줍니다).',
    vals: { gripN: 10, rootSec: 1.5, chop: 4.6, bleedN: 2, pullN: 8, pull: 5.6, cut: 0.12, reap: 1.2 },
    ability: {
      cooldown: 30, mana: 34, lock: 1.3, ai: { range: 8, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'status', at: 'self', radius: 10, apply: [st('root', 1.5)] }, { k: 'pull', at: 'self', radius: 10, strength: 5 }],
        [0.45, { k: 'arc', range: 8.5, angleDeg: 220, hit: hit(4.6, 'physical', 'basic', { status: [{ id: 'bleed', stacks: 2 }] }), vfx: 'axe' }],
        [1.1, { k: 'circle', at: 'self', radius: 8, hit: hit(5.6, 'physical', 'area', { stun: 40 }), vfx: 'quake' }],
        [1.25, { k: 'execute', at: 'self', radius: 8, below: 0.12, eliteHit: hit(1.2, 'physical', 'area') }],
      )],
    },
    flavor: '잎을 잡지 말고 목을 잡으십시오. 잡초 이야기입니다.',
    roblox: '서버 끌기·속박 1회, 부채꼴 1회, 원과 처형 1회. A 한 번 뒤 H, 흙더미는 클라이언트 파트.',
  },
  {
    id: 'ULT_RW_06', name: '잎 지는 춤', pool: 'runeword', classes: ['sword1h', 'sword2h', 'axe1h'], weight: 0, element: 'physical',
    desc: '둘레를 베어 반지름 {cutN}에 무기 피해의 {cut}를 주고 잎 {leafN}장을 두릅니다. 잎은 {durSec} 동안 반지름 {orbitN}을 돌며 닿은 적에게 {tickSec}마다 {leaf}를 줍니다. 그동안 회피 확률이 {evade} 늘어납니다. 잎이 다 돌면 잎 {lastN}장이 사방으로 흩어져 각각 {last}를 줍니다.',
    vals: { cutN: 7, cut: 2.6, leafN: 6, durSec: 8, orbitN: 5, tickSec: 0.6, leaf: 0.6, evade: 0.1, lastN: 10, last: 2 },
    ability: {
      cooldown: 30, mana: 34, lock: 0.5, ai: { range: 7, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 7, hit: hit(2.6, 'physical', 'area'), vfx: 'slash' },
        { k: 'orbit', id: 'ult_rw06_leaf', count: 6, radius: 5, speed: 3.2, size: 1.4, hit: hit(0.6, 'physical', 'area'), hitEvery: 0.6, duration: 8, fixed: true, vfx: 'slash' },
        { k: 'buff', buff: { id: 'ult_rw06', name: '잎 지는 춤', duration: 8, mods: [{ stat: 'evasion', kind: 'flat', value: 0.1 }] } },
        seq([8, { k: 'shot', count: 10, speed: 34, radius: 1, life: 0.6, pierce: 4, aim: 'ring', hit: hit(2, 'physical', 'projectile'), vfx: 'slash' }]),
      ],
    },
    flavor: '나무는 지는 법을 압니다. 그래서 매년 이깁니다.',
    roblox: '도는 잎은 서버가 0.6초 주기의 고리 판정 하나(대상마다의 간격)로 처리하고 잎 파트는 클라이언트가 돌린다. Whirlwind 한 바퀴.',
  },
  {
    id: 'ULT_RW_07', name: '당산나무', pool: 'runeword', classes: ['mace1h', 'mace2h'], weight: 0, element: 'physical',
    desc: '제자리에 큰 나무를 세워 반지름 {treeN}에 무기 피해의 {tree}를 주고 {rootSec} 동안 속박하며 기절 누적을 줍니다. 나무 그늘은 {durSec} 동안 남아 {tickSec}마다 적에게 {tick}를 주고, 안의 아군은 생명력 {heal}를 회복하고 {buffSec} 동안 피해가 {dmg} 늘어나고 받는 피해가 {guard} 줄어듭니다.',
    vals: { treeN: 9, tree: 4, rootSec: 1.5, durSec: 8, tickSec: 1, tick: 0.65, heal: 0.015, buffSec: 1.5, dmg: 0.15, guard: 0.1 },
    ability: {
      cooldown: 30, mana: 38, lock: 0.8, ai: { range: 9, minEnemies: 4 },
      effects: [
        { k: 'circle', at: 'self', radius: 9, hit: hit(4, 'physical', 'area', { stun: 50, status: [st('root', 1.5)] }), vfx: 'quake' },
        { k: 'zone', id: 'ult_rw07_tree', at: 'self', radius: 9, duration: 8, tick: 1, hit: hit(0.65, 'physical', 'area'), healPct: 0.015, vfx: 'spore', buff: {
          id: 'ult_rw07', name: '당산 가호', duration: 1.5, mods: [{ stat: 'damage', kind: 'inc', value: 0.15 }, { stat: 'damageTaken', kind: 'inc', value: -0.1 }],
        } },
      ],
    },
    flavor: '절은 안 하셔도 됩니다. 다만 그늘값은 받습니다.',
    roblox: '서버 원 1회와 장판 1개(1초 틱, 아군 회복 포함). H로 내리박고 나무는 클라이언트 모델.',
  },
  {
    id: 'ULT_RW_08', name: '밤송이 벌어지다', pool: 'runeword', classes: ['sword2h', 'axe2h', 'mace1h'], weight: 0, element: 'physical',
    desc: '몸을 웅크려 반지름 {curlN}에 무기 피해의 {curl}를 주고 {guardSec} 동안 받는 피해가 {guard} 줄어듭니다. 곧이어 가시 {thornN}개가 사방으로 튀어 각각 {thornDmg}와 과즙 흘림 {bleedN}중첩을 주고, 알밤이 터져 반지름 {nutN}에 {nut}를 주고 밀어냅니다.',
    vals: { curlN: 5, curl: 2.6, guardSec: 2, guard: 0.3, thornN: 12, thornDmg: 3, bleedN: 2, nutN: 10, nut: 5 },
    ability: {
      cooldown: 30, mana: 36, lock: 1.2, ai: { range: 8, minEnemies: 4 },
      effects: [
        { k: 'buff', buff: { id: 'ult_rw08', name: '밤송이 껍질', duration: 2, icon: 'thorn', mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.3 }] } },
        seq(
          [0.1, { k: 'circle', at: 'self', radius: 5, hit: hit(2.6, 'physical', 'area', { stun: 20 }), vfx: 'thorn' }],
          [0.6, { k: 'shot', count: 12, speed: 32, radius: 1, life: 0.5, pierce: 4, aim: 'ring', hit: hit(3, 'physical', 'projectile', { status: [{ id: 'bleed', stacks: 2 }] }), vfx: 'thorn' }],
          [1.2, { k: 'circle', at: 'self', radius: 10, hit: hit(5, 'physical', 'area', { stun: 40, knock: 4 }), vfx: 'juice' }],
        ),
      ],
    },
    flavor: '세 겹을 까야 나옵니다. 안 까면 이쪽에서 나갑니다.',
    roblox: '서버 원 2회와 사방 투사체 12개(한 번). React의 막기 자세 뒤 H, 피해 감소 2초.',
  },
];

const MID: UltimateDef[] = [
  {
    id: 'ULT_RW_09', name: '찔레 미로', pool: 'runeword', classes: ['sword1h', 'axe1h'], weight: 0, element: 'poison',
    desc: '덩굴이 둘레를 감아 반지름 {gripN}에 무기 피해의 {grip} 독 피해를 주고 {rootSec} 동안 속박합니다. 발밑·조준한 곳·적이 많은 곳에 반지름 {hedgeN}의 찔레밭이 {durSec} 동안 남아 {tickSec}마다 {hedge} 독 피해와 중독 {poisonN}중첩을 줍니다. 찔레밭이 지면 미로가 오므라들어 적이 많은 곳 반지름 {closeN}에 {close} 물리 피해와 과즙 흘림 {bleedN}중첩을 줍니다.',
    vals: { gripN: 8, grip: 2.4, rootSec: 2, hedgeN: 5, durSec: 5, tickSec: 0.6, hedge: 0.36, poisonN: 1, closeN: 7, close: 4.8, bleedN: 3 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.5, ai: { range: 9, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'circle', at: 'self', radius: 8, hit: hit(2.4, 'poison', 'area', { status: [st('root', 2)] }), vfx: 'thorn' },
          { k: 'zone', id: 'ult_rw09_hedge', at: 'self', radius: 5, duration: 5, tick: 0.6, max: 3, fixed: true, hit: hit(0.36, 'poison', 'area', { status: [{ id: 'poison', stacks: 1 }] }), vfx: 'thorn' },
          { k: 'zone', id: 'ult_rw09_hedge', at: 'aim', radius: 5, duration: 5, tick: 0.6, max: 3, fixed: true, hit: hit(0.36, 'poison', 'area', { status: [{ id: 'poison', stacks: 1 }] }), vfx: 'thorn' },
          { k: 'zone', id: 'ult_rw09_hedge', at: 'densest', radius: 5, duration: 5, tick: 0.6, max: 3, fixed: true, hit: hit(0.36, 'poison', 'area', { status: [{ id: 'poison', stacks: 1 }] }), vfx: 'thorn' }],
        [5, { k: 'circle', at: 'densest', radius: 7, hit: hit(4.8, 'physical', 'area', { status: [{ id: 'bleed', stacks: 3 }] }), vfx: 'thorn' }],
      )],
    },
    flavor: '나가는 길은 있습니다. 다만 길이 자랍니다.',
    roblox: '서버 원 2회와 장판 3개(0.6초 틱). B 한 번, 덩굴 벽은 충돌 없는 클라이언트 파트.',
  },
  {
    id: 'ULT_RW_10', name: '벌집 쑤시기', pool: 'runeword', classes: ['axe1h', 'mace1h', 'mace2h'], weight: 0, element: 'poison',
    desc: '앞을 후려쳐 무기 피해의 {smash} 독 피해를 주고, 벌 {beeN}마리를 풀어 적을 쫓게 합니다. 벌은 각각 {bee} 독 피해와 중독 {poisonN}중첩을 줍니다. 남은 벌 떼가 {durSec} 동안 따라다니며 반지름 {swarmN}의 적에게 {tickSec}마다 {swarm} 독 피해를 주고 {weakSec} 동안 {weak} 취약하게 합니다.',
    vals: { smash: 3.2, beeN: 12, bee: 1.2, poisonN: 1, durSec: 8, swarmN: 6, tickSec: 0.5, swarm: 0.38, weakSec: 1, weak: 0.1 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.5, ai: { range: 8, minEnemies: 3 },
      effects: [seq(
        [0, { k: 'arc', range: 7.5, angleDeg: 140, hit: hit(3.2, 'poison', 'basic', { stun: 30 }), vfx: 'spore' }],
        [0.2, { k: 'shot', count: 12, speed: 20, radius: 0.8, life: 2.5, homingDeg: 200, pierce: 1, aim: 'ring', hit: hit(1.2, 'poison', 'projectile', { status: [{ id: 'poison', stacks: 1 }] }), vfx: 'spore' },
          { k: 'zone', id: 'ult_rw10_swarm', at: 'self', radius: 6, duration: 8, tick: 0.5, follow: true, hit: hit(0.38, 'poison', 'area', { status: [st('weak', 1, 0.1)] }), vfx: 'spore' }],
      )],
    },
    flavor: '쑤신 사람 빼고 다 쏘입니다. 교육이 잘된 벌입니다.',
    roblox: '서버 부채꼴 1회, 유도탄 12개(0.1초 주기 조향), 따라다니는 장판 1개. B 한 번.',
  },
  {
    id: 'ULT_RW_11', name: '보리 베기', pool: 'runeword', classes: ['sword2h', 'axe2h'], weight: 0, element: 'physical',
    desc: '좌우로 크게 두 번 베어, 벨 때마다 길이 {lenN}의 물결 {waveN}줄기를 보내 무기 피해의 {wave}를 줍니다. 끝으로 한 바퀴 돌아 반지름 {lastN}에 {last}를 주고 멀리 밀어냅니다.',
    vals: { lenN: 16, waveN: 3, wave: 2.8, lastN: 10, last: 4.8 },
    ability: {
      cooldown: 30, mana: 38, lock: 1.6, ai: { range: 13, minEnemies: 4 },
      effects: [seq(
        [0.1, { k: 'wave', length: 16, width: 5, speed: 30, count: 3, spreadDeg: 60, hit: hit(2.8, 'physical', 'basic', { knock: 1 }), vfx: 'crescent' }],
        [0.7, { k: 'wave', length: 16, width: 5, speed: 30, count: 3, spreadDeg: 60, hit: hit(2.8, 'physical', 'basic', { knock: 1 }), vfx: 'crescent' }],
        [1.4, { k: 'circle', at: 'self', radius: 10, hit: hit(4.8, 'physical', 'area', { knock: 5, stun: 35 }), vfx: 'slash' }],
      )],
    },
    flavor: '한 번에 한 이랑씩 벱니다. 급할 때는 세 이랑입니다.',
    roblox: '서버 직선 파동 6개(3개씩 두 번)와 원 1회. 양손 A·B·H 순서.',
  },
  {
    id: 'ULT_RW_12', name: '도깨비불 놀이', pool: 'runeword', classes: ['axe1h', 'mace1h'], weight: 0, element: 'fire',
    desc: '도깨비불이 터져 반지름 {popN}에 무기 피해의 {pop} 화염 피해를 주고, 불빛 정령 {spriteN}기를 {durSec} 동안 부릅니다(한 대 {sprite} 화염 피해, 모두 합쳐 최대 {maxN}기). 불덩이 {ballN}개가 {durSec} 동안 반지름 {orbitN}을 돌며 닿은 적에게 {tickSec}마다 {ball} 화염 피해를 줍니다.',
    vals: { popN: 7, pop: 3, spriteN: 3, durSec: 12, sprite: 0.4, maxN: 5, ballN: 4, orbitN: 4.5, tickSec: 0.8, ball: 0.4 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.4, ai: { range: 8, minEnemies: 2 },
      effects: [
        { k: 'circle', at: 'self', radius: 7, hit: hit(3, 'fire', 'area'), vfx: 'ember' },
        { k: 'summon', unit: 'sprite', count: 3, life: 12, max: 5, hit: hit(0.4, 'fire', 'summon') },
        { k: 'orbit', id: 'ult_rw12_ball', count: 4, radius: 4.5, speed: 2.6, size: 1.6, hit: hit(0.4, 'fire', 'area'), hitEvery: 0.8, duration: 12, vfx: 'ember' },
      ],
    },
    flavor: '따라오지 말라고 하면 더 따라옵니다. 적을요.',
    roblox: '서버 원 1회, 정령 3기(1초 주기 사격), 고리 판정 1개(0.8초 주기). 무기 치켜들기 모션.',
  },
  {
    id: 'ULT_RW_13', name: '논바닥 갈라지다', pool: 'runeword', classes: ['axe2h', 'mace2h'], weight: 0, element: 'fire',
    desc: '내리쳐 반지름 {slamN}에 무기 피해의 {slam} 화염 피해와 기절 누적을 주고, 길이 {crackLenN}의 금 {crackN}줄기가 사방으로 갈라져 {crack} 화염 피해를 줍니다. 이어 적이 많은 곳 반지름 {sunN}에 불볕이 내려 {sunDmg} 화염 피해를 주고 {burnSec} 동안 화상(초당 {burnDot})과 {weak} 취약을 남깁니다.',
    vals: { slamN: 6, slam: 2.6, crackLenN: 15, crackN: 8, crack: 2.6, sunN: 7, sunDmg: 5.4, burnSec: 4, burnDot: 0.3, weak: 0.15 },
    ability: {
      cooldown: 30, mana: 40, lock: 0.9, ai: { range: 11, minEnemies: 4 },
      effects: [seq(
        [0.1, { k: 'circle', at: 'self', radius: 6, hit: hit(2.6, 'fire', 'heavy', { stun: 45 }), vfx: 'quake' }],
        [0.35, { k: 'wave', length: 15, width: 3, speed: 24, count: 8, spreadDeg: 315, hit: hit(2.6, 'fire', 'area'), vfx: 'ember' }],
        [1.4, { k: 'strike', target: 'densest', count: 1, radius: 7, delay: 0.5, hit: hit(5.4, 'fire', 'area', { status: [st('burn', 4, 0.3), st('weak', 4, 0.15)] }), vfx: 'ember' }],
      )],
    },
    flavor: '비는 안 옵니다. 대신 해가 조금 더 가까이 왔습니다.',
    roblox: '서버 원 1회, 파동 8개, 지연 원 1회. H 한 번, 금은 바닥 데칼.',
  },
  {
    id: 'ULT_RW_14', name: '천둥비', pool: 'runeword', classes: ['sword1h', 'sword2h', 'mace2h'], weight: 0, element: 'lightning',
    desc: '조준한 곳 반지름 {rainN}에 {durSec} 동안 비가 내려 {tickSec}마다 한기 1중첩({slow} 둔화)을 줍니다. 그동안 적이 많은 곳에 벼락이 {boltN}번 떨어져 반지름 {boltRN}에 무기 피해의 {bolt} 번개 피해와 {shockSec} 감전을 줍니다. 끝에 큰 벼락이 비 내린 곳을 쳐 반지름 {lastN}에 {last} 번개 피해를 줍니다.',
    vals: { rainN: 9, durSec: 5, tickSec: 0.5, slow: 0.2, boltN: 5, boltRN: 4, bolt: 1.7, shockSec: 4, lastN: 9, last: 4.8 },
    ability: {
      cooldown: 30, mana: 38, lock: 0.6, ai: { range: 13, minEnemies: 4 },
      effects: [
        { k: 'zone', id: 'ult_rw14_rain', at: 'aim', radius: 9, duration: 5, tick: 0.5, fixed: true, status: [st('chill', 4, 0.2, 1)], onEnd: [{ k: 'circle', at: 'target', radius: 9, delay: 0.2, hit: hit(4.8, 'lightning', 'area', { stun: 50 }), vfx: 'bolt' }], vfx: 'frost' },
        { k: 'repeat', times: 5, interval: 0.9, do: [{ k: 'strike', target: 'densest', count: 1, radius: 4, delay: 0.4, hit: hit(1.7, 'lightning', 'area', { status: [st('shock', 4, undefined, 1)] }), vfx: 'bolt' }] },
      ],
    },
    flavor: '젖은 다음에 맞는 것이 순서입니다. 하늘도 절차를 지킵니다.',
    roblox: '서버 장판 1개(0.5초 틱 10회), 지연 원 6회. A로 하늘을 가리킨다. 비는 카메라 안에서만 그린다.',
  },
  {
    id: 'ULT_RW_15', name: '쿵덕 세 번', pool: 'runeword', classes: ['sword2h', 'mace2h'], weight: 0, element: 'physical',
    desc: '조준한 쪽으로 세 번 뛰어 내려찍습니다. 반지름 {aN}·{bN}·{cN}에 무기 피해의 {a}·{b}·{c}를 주고 기절 누적을 줍니다. 마지막은 크게 밀어내며, 뛰는 동안 무적입니다.',
    vals: { aN: 6, a: 3, bN: 7.5, b: 3.8, cN: 9, c: 5.2 },
    ability: {
      cooldown: 30, mana: 38, lock: 2.1, ai: { range: 11, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'leap', distance: 6, time: 0.5, invuln: true, land: [{ k: 'circle', at: 'self', radius: 6, hit: hit(3, 'physical', 'heavy', { stun: 35 }), vfx: 'quake' }] }],
        [0.75, { k: 'leap', distance: 6, time: 0.5, invuln: true, land: [{ k: 'circle', at: 'self', radius: 7.5, hit: hit(3.8, 'physical', 'heavy', { stun: 40 }), vfx: 'quake' }] }],
        [1.5, { k: 'leap', distance: 6, time: 0.5, invuln: true, land: [{ k: 'circle', at: 'self', radius: 9, hit: hit(5.2, 'physical', 'heavy', { stun: 60, knock: 5 }), vfx: 'quake' }] }],
      )],
    },
    flavor: '쿵, 덕, 쿵. 셋째 박자에 떡이 됩니다.',
    roblox: '도약 3회는 서버 이동 검증 예외 구간(각 0.5초, 6스터드). 도약 내려찍기 모션 하나를 반복.',
  },
  {
    id: 'ULT_RW_16', name: '가을걷이', pool: 'runeword', classes: ['axe1h', 'axe2h'], weight: 0, element: 'physical',
    desc: '낫 {sickleN}자루를 두 번 던집니다. 낫은 나갔다 돌아오며 닿을 때마다 무기 피해의 {sickle}와 과즙 흘림 {bleedN}중첩을 줍니다(나갈 때와 돌아올 때 각각, 겹친 낫은 두 번째부터 절반). 이어 둘레를 거두어 반지름 {reapN}에 {reap}를 주고 생명력 {cut} 아래의 적을 끝내며(정예와 보스 제외, 이들에게는 {gather}를 줍니다), 나는 생명력 {heal}를 회복합니다.',
    vals: { sickleN: 3, sickle: 1.8, bleedN: 1, reapN: 9, reap: 5, cut: 0.15, gather: 1.2, heal: 0.08 },
    ability: {
      cooldown: 30, mana: 38, lock: 0.5, ai: { range: 11, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'shot', count: 3, spreadDeg: 60, speed: 26, radius: 1.8, life: 1.1, pierce: 20, boomerang: true, aim: 'aim', hit: hit(1.8, 'physical', 'projectile', { status: [{ id: 'bleed', stacks: 1 }] }), vfx: 'axe' }],
        [0.8, { k: 'shot', count: 3, spreadDeg: 60, speed: 26, radius: 1.8, life: 1.1, pierce: 20, boomerang: true, aim: 'aim', hit: hit(1.8, 'physical', 'projectile', { status: [{ id: 'bleed', stacks: 1 }] }), vfx: 'axe' }],
        [2.2, { k: 'circle', at: 'self', radius: 9, hit: hit(5, 'physical', 'whirl'), vfx: 'axe' }, { k: 'execute', at: 'self', radius: 9, below: 0.15, eliteHit: hit(1.2, 'physical', 'area') }, { k: 'heal', pctLife: 0.08 }],
      )],
    },
    flavor: '봄에 심은 분은 오늘 받으십시오. 이자까지 드립니다.',
    roblox: '서버 왕복 투사체 6개(3개씩 두 번)와 원·처형 1회. A·B로 던지고 Whirlwind 한 바퀴.',
  },
  {
    id: 'ULT_RW_17', name: '꽃비', pool: 'runeword', classes: ['sword1h', 'mace1h'], weight: 0, element: 'physical',
    desc: '꽃잎을 흩뿌려 반지름 {startN}에 무기 피해의 {start}를 주고, 파티가 생명력 {heal}를 회복하고 {wardSec} 동안 생명력 {ward}의 보호막을 얻습니다. 꽃그늘이 {durSec} 동안 따라다니며 반지름 {shadeN}에서 {tickSec}마다 적에게 {petal}를 주고, 안의 아군은 생명력 {restPct}를 회복하고 {buffSec} 동안 피해가 {dmg}, 공격 속도가 {haste} 늘어납니다. 끝에 꽃이 져 반지름 {endN}에 {end}를 줍니다.',
    vals: { startN: 8, start: 2, heal: 0.1, wardSec: 6, ward: 0.1, durSec: 8, shadeN: 8, tickSec: 1, petal: 0.55, restPct: 0.01, buffSec: 1.5, dmg: 0.1, haste: 0.08, endN: 9, end: 2.6 },
    ability: {
      cooldown: 30, mana: 38, lock: 0.5, ai: { range: 8, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 8, hit: hit(2, 'physical', 'area'), vfx: 'spore' },
        { k: 'heal', pctLife: 0.1, target: 'party' },
        { k: 'shield', pctLife: 0.1, duration: 6, target: 'party' },
        { k: 'zone', id: 'ult_rw17_shade', at: 'self', radius: 8, duration: 8, tick: 1, follow: true, fixed: true, hit: hit(0.55, 'physical', 'area'), healPct: 0.01, vfx: 'spore', onEnd: [{ k: 'circle', at: 'target', radius: 9, hit: hit(2.6, 'physical', 'area', { knock: 2 }), vfx: 'spore' }], buff: {
          id: 'ult_rw17', name: '꽃그늘', duration: 1.5, mods: [{ stat: 'damage', kind: 'inc', value: 0.1 }, { stat: 'attackSpeed', kind: 'inc', value: 0.08 }],
        } },
      ],
    },
    flavor: '가장 아름다운 며칠은 가장 바쁜 며칠이기도 합니다.',
    roblox: '서버 원 2회, 파티 회복·보호막, 따라다니는 장판 1개(1초 틱). 무기 치켜들기 모션, 꽃잎은 클라이언트 파티클.',
  },
];

const LATE: UltimateDef[] = [
  {
    id: 'ULT_RW_18', name: '서릿발 걷이', pool: 'runeword', classes: ['sword1h', 'sword2h'], weight: 0, element: 'cold',
    desc: '서리를 내려 반지름 {frostN}에 무기 피해의 {frost} 냉기 피해를 주고 {freezeSec} 동안 얼립니다. 이어 길이 {lenN}을 세 번 베어 {a}·{b}·{c} 냉기 피해를 줍니다. 세 번 모두 치명 확률이 {crit} 높고 마지막은 밀어냅니다.',
    vals: { frostN: 9, frost: 2.4, freezeSec: 1.6, lenN: 14, a: 4, b: 4, c: 7, crit: 0.3 },
    ability: {
      cooldown: 30, mana: 38, lock: 1.9, ai: { range: 11, minEnemies: 1 },
      effects: [seq(
        [0, { k: 'circle', at: 'self', radius: 9, hit: hit(2.4, 'cold', 'area', { status: [st('freeze', 1.6)] }), vfx: 'frost' }],
        [0.8, { k: 'line', length: 14, width: 4, hit: hit(4, 'cold', 'basic', { crit: 0.3 }), vfx: 'icicle' }],
        [1.2, { k: 'line', length: 14, width: 4, hit: hit(4, 'cold', 'basic', { crit: 0.3 }), vfx: 'icicle' }],
        [1.7, { k: 'line', length: 14, width: 5, hit: hit(7, 'cold', 'basic', { crit: 0.3, knock: 3 }), vfx: 'icicle' }],
      )],
    },
    flavor: '첫 서리가 내리기 전에 거두라 했습니다. 이것은 첫 서리입니다.',
    roblox: '서버 원 1회와 직선 3회. B로 서리를 내리고 A·B·H로 벤다.',
  },
  {
    id: 'ULT_RW_19', name: '술독 깨기', pool: 'runeword', classes: ['axe1h', 'axe2h', 'mace1h'], weight: 0, element: 'physical',
    desc: '조준한 곳에 술독을 던져 깨뜨려 반지름 {jarN}에 무기 피해의 {jar}와 과즙 흘림 {bleedN}중첩을 줍니다. 술이 반지름 {poolN}에 {poolSec} 동안 고여 {tickSec}마다 적에게 {pool} 독 피해와 {weakSec} 동안 {weak} 취약을 주고, 안의 아군은 생명력 {heal}를 회복합니다. 나는 {durSec} 동안 공격 속도가 {haste} 늘어나고, 처치한 적이({gapSec}마다 한 번) 터져 반지름 {burstN}에 {burst}를 줍니다.',
    vals: { jarN: 7, jar: 4.6, bleedN: 3, poolN: 8, poolSec: 6, tickSec: 1, pool: 0.55, weakSec: 2, weak: 0.15, heal: 0.015, durSec: 8, haste: 0.15, gapSec: 0.4, burstN: 4, burst: 1.4 },
    ability: {
      cooldown: 30, mana: 40, lock: 0.5, ai: { range: 12, minEnemies: 4 },
      effects: [
        { k: 'strike', target: 'aim', count: 1, radius: 7, delay: 0.5, hit: hit(4.6, 'physical', 'area', { stun: 35, status: [{ id: 'bleed', stacks: 3 }] }), vfx: 'juice' },
        { k: 'zone', id: 'ult_rw19_pool', at: 'aim', radius: 8, duration: 6, tick: 1, delay: 0.6, hit: hit(0.55, 'poison', 'area', { status: [st('weak', 2, 0.15)] }), healPct: 0.015, vfx: 'juice' },
        { k: 'buff', buff: {
          id: 'ult_rw19', name: '흥', duration: 8, icon: 'juice', mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }],
          triggers: [{ on: 'kill', cooldown: 0.4, do: [{ k: 'explode', radius: 4, chain: 2, hit: proc(1.4, 'physical', 'area'), vfx: 'juice' }] }],
        } },
      ],
    },
    flavor: '잘 익은 술은 독을 깨고 나온다더니, 정말 나왔습니다.',
    roblox: '서버 지연 원 1회, 장판 1개(1초 틱), 8초 버프와 처치 폭발(연쇄 2). A로 던지고 술독은 클라이언트 모델.',
  },
  {
    id: 'ULT_RW_20', name: '벼락 맞은 나무', pool: 'runeword', classes: ['mace1h', 'mace2h'], weight: 0, element: 'lightning',
    desc: '조준한 곳에 벼락을 내려 반지름 {boltN}에 무기 피해의 {bolt} 번개 피해를 주고 기절 누적을 크게 줍니다. 그 자리에서 나무가 {durSec} 동안 타올라 반지름 {treeN}에 {tickSec}마다 {tree} 화염 피해를 주고, 나는 번개를 {arcN}번 흘려 매번 {jumpN}번 튀며 {arc} 번개 피해와 감전을 줍니다. 끝에 나무가 쪼개져 반지름 {lastN}에 {last} 번개 피해를 줍니다.',
    vals: { boltN: 3.5, bolt: 6, durSec: 5, treeN: 6, tickSec: 0.5, tree: 0.3, arcN: 4, jumpN: 5, arc: 1.5, lastN: 4, last: 5.5 },
    ability: {
      cooldown: 30, mana: 40, lock: 0.7, ai: { range: 12, minEnemies: 1 },
      effects: [
        { k: 'strike', target: 'aim', count: 1, radius: 3.5, delay: 0.3, hit: hit(6, 'lightning', 'heavy', { stun: 100 }), vfx: 'bolt' },
        { k: 'zone', id: 'ult_rw20_tree', at: 'aim', radius: 6, duration: 5, tick: 0.5, delay: 0.4, fixed: true, hit: hit(0.3, 'fire', 'area'), onEnd: [{ k: 'circle', at: 'target', radius: 4, hit: hit(5.5, 'lightning', 'area', { stun: 60, knock: 2 }), vfx: 'bolt' }], vfx: 'ember' },
        seq([0.9, { k: 'repeat', times: 4, interval: 1, do: [{ k: 'chain', from: 'self', jumps: 5, range: 10, hit: hit(1.5, 'lightning', 'area', { status: [st('shock', 4, undefined, 1)] }), vfx: 'spark' }] }]),
      ],
    },
    flavor: '벼락 맞은 나무로 도장을 새기면 귀신이 떤답니다. 이건 통나무째입니다.',
    roblox: '서버 지연 원 2회, 장판 1개(0.5초 틱), 연쇄 4회(각 5번). H 한 번 뒤 이동 가능, 나무는 클라이언트 모델.',
  },
  {
    id: 'ULT_RW_21', name: '들불', pool: 'runeword', classes: ['sword2h', 'axe2h'], weight: 0, element: 'fire',
    desc: '폭 {wallN}의 불벽을 두 번 밀어 보내 무기 피해의 {wallA}·{wallB} 화염 피해와 {burnSec} 화상(초당 {burnDot})을 줍니다. 조준한 곳은 반지름 {fieldN}의 재밭이 되어 {fieldSec} 동안 {tickSec}마다 {field} 화염 피해를 줍니다. 불이 지나가면 덩굴손 {vineN}기가 {vineSec} 동안 돋아나고(한 대 {vine} 독 피해, 모두 합쳐 최대 {maxN}기) 나는 생명력 {heal}를 회복합니다.',
    vals: { wallN: 10, wallA: 4, wallB: 3, burnSec: 4, burnDot: 0.25, fieldN: 8, fieldSec: 4, tickSec: 0.5, field: 0.35, vineN: 2, vineSec: 8, vine: 0.5, maxN: 3, heal: 0.08 },
    ability: {
      cooldown: 30, mana: 40, lock: 1, ai: { range: 14, minEnemies: 4 },
      effects: [seq(
        [0.1, { k: 'wave', length: 20, width: 10, speed: 18, hit: hit(4, 'fire', 'area', { status: [st('burn', 4, 0.25)] }), vfx: 'ember' }],
        [0.6, { k: 'wave', length: 20, width: 10, speed: 18, hit: hit(3, 'fire', 'area', { status: [st('burn', 4, 0.25)] }), vfx: 'ember' },
          { k: 'zone', id: 'ult_rw21_ash', at: 'aim', radius: 8, duration: 4, tick: 0.5, delay: 0.6, hit: hit(0.35, 'fire', 'area'), vfx: 'ember' }],
        [3.6, { k: 'summon', unit: 'vineling', count: 2, life: 8, max: 3, hit: hit(0.5, 'poison', 'summon') }, { k: 'heal', pctLife: 0.08 }],
      )],
    },
    flavor: '태운 자리가 가장 푸릅니다. 순서만 지키면요.',
    roblox: '서버 넓은 직선 파동 2회, 장판 1개(0.5초 틱 8회), 덩굴손 2기. 양손 A·B로 불벽을 밀고 Whirlwind는 쓰지 않는다.',
  },
  {
    id: 'ULT_RW_22', name: '긴 잠', pool: 'runeword', classes: ['mace1h', 'mace2h'], weight: 0, element: 'cold',
    desc: '눈을 덮고 {durSec} 동안 생명력 {ward}의 보호막을 얻고 받는 피해가 {guard} 줄어들며 걸음이 {slow} 느려집니다. 눈은 {snowSec} 동안 따라다니며 반지름 {snowN}의 적에게 {tickSec}마다 무기 피해의 {snow} 냉기 피해를 주고, 그친 뒤 {freezeSec} 동안 얼립니다. 시간이 다하면 깨어나 반지름 {wakeN}에 {wake} 냉기 피해와 큰 기절 누적을 주고 밀어냅니다.',
    vals: { durSec: 5, ward: 0.3, guard: 0.25, slow: 0.2, snowSec: 4, snowN: 8, tickSec: 0.5, snow: 0.3, freezeSec: 1.2, wakeN: 11, wake: 6.4 },
    ability: {
      cooldown: 30, mana: 38, lock: 0.5, ai: { range: 8, minEnemies: 4 },
      effects: [
        { k: 'shield', pctLife: 0.3, duration: 5 },
        { k: 'buff', buff: { id: 'ult_rw22', name: '긴 잠', duration: 5, icon: 'frost', mods: [{ stat: 'damageTaken', kind: 'inc', value: -0.25 }, { stat: 'moveSpeed', kind: 'inc', value: -0.2 }] } },
        { k: 'zone', id: 'ult_rw22_snow', at: 'self', radius: 8, duration: 4, tick: 0.5, follow: true, fixed: true, hit: hit(0.3, 'cold', 'area'), vfx: 'frost' },
        seq([4.4, { k: 'status', at: 'self', radius: 8, apply: [st('freeze', 1.2)] }], [5, { k: 'circle', at: 'self', radius: 11, hit: hit(6.4, 'cold', 'area', { stun: 80, knock: 4 }), vfx: 'icicle' }]),
      ],
    },
    flavor: '깨우지 마십시오. 다섯을 세기 전에는 저도 저를 못 말립니다.',
    roblox: '서버 보호막·피해 감소 5초, 따라다니는 장판 1개(0.5초 틱), 끝 원 1회. 방패 세우기 모션, 끝에 H.',
  },
  {
    id: 'ULT_RW_23', name: '허재비 춤', pool: 'runeword', classes: ['sword1h', 'axe1h'], weight: 0, element: 'physical',
    desc: '허수아비를 세워 반지름 {fearN}에 무기 피해의 {scare}를 주고 {fearSec} 동안 겁에 질리게 하며 {markSec} 동안 표식을 남깁니다(그 적에게 치명 확률 {mark} 증가). 칼 혼 {bladeN}기를 {durSec} 동안 부르고(한 대 {blade}, 모두 합쳐 최대 {maxN}기), 그동안 치명타를 내면({gapSec}마다 한 번) 대상 둘레 반지름 {cutN}에 {cut}를 줍니다.',
    vals: { fearN: 10, scare: 2.6, fearSec: 2, markSec: 6, mark: 0.1, bladeN: 3, durSec: 12, blade: 0.28, maxN: 5, gapSec: 1, cutN: 3.5, cut: 0.9 },
    ability: {
      cooldown: 30, mana: 40, lock: 0.5, ai: { range: 9, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 10, hit: hit(2.6, 'physical', 'area', { status: [st('fear', 2), st('mark', 6, 0.1)] }), vfx: 'slash' },
        { k: 'summon', unit: 'spirit_blade', count: 3, life: 12, max: 5, hit: hit(0.28, 'physical', 'summon') },
        { k: 'buff', buff: {
          id: 'ult_rw23', name: '허재비 춤', duration: 12, icon: 'thorn',
          triggers: [{ on: 'crit', cooldown: 1, do: [{ k: 'circle', at: 'target', radius: 3.5, hit: proc(0.9, 'physical', 'area'), vfx: 'slash' }] }],
        } },
      ],
    },
    flavor: '밤새 한 자리에 서 있던 것은 다리가 아팠습니다.',
    roblox: '서버 원 1회(공포·표식), 칼 혼 3기(0.8초 주기), 12초 버프. 무기 치켜들기 모션, 허수아비는 클라이언트 모델.',
  },
  {
    id: 'ULT_RW_24', name: '네 철', pool: 'runeword', classes: ['sword2h', 'axe2h', 'mace2h'], weight: 0, element: 'physical',
    desc: '봄: 생명력 {heal}를 회복하고 덩굴손 {vineN}기를 {vineSec} 동안 부릅니다(한 대 {vine} 독 피해, 모두 합쳐 최대 {maxN}기). 여름: 조준한 곳 반지름 {sunN}에 볕이 떨어져 무기 피해의 {sunDmg} 화염 피해와 {burnSec} 화상(초당 {burnDot})을 줍니다. 가을: 조준한 곳에 열매 {fruitN}개가 떨어져 각각 반지름 {fruitRN}에 {fruit}와 과즙 흘림 {bleedN}중첩을 줍니다. 겨울: 반지름 {snowN}에 {snow} 냉기 피해를 주고 {freezeSec} 동안 얼립니다. 되움: 반지름 {lastN}에 {last}를 주고 밀어냅니다.',
    vals: { heal: 0.08, vineN: 2, vineSec: 8, vine: 0.4, maxN: 3, sunN: 6, sunDmg: 3, burnSec: 4, burnDot: 0.2, fruitN: 8, fruitRN: 3, fruit: 1, bleedN: 1, snowN: 12, snow: 2, freezeSec: 1.5, lastN: 12, last: 4.2 },
    ability: {
      cooldown: 34, mana: 42, lock: 0.8, ai: { range: 12, minEnemies: 4 },
      effects: [seq(
        [0, { k: 'heal', pctLife: 0.08 }, { k: 'summon', unit: 'vineling', count: 2, life: 8, max: 3, hit: hit(0.4, 'poison', 'summon') }],
        [0.6, { k: 'strike', target: 'aim', count: 1, radius: 6, delay: 0.4, hit: hit(3, 'fire', 'area', { status: [st('burn', 4, 0.2)] }), vfx: 'ember' }],
        [1.6, { k: 'strike', target: 'aim', count: 8, radius: 3, spread: 6, delay: 0.3, interval: 0.12, hit: hit(1, 'physical', 'area', { status: [{ id: 'bleed', stacks: 1 }] }), vfx: 'juice' }],
        [3.2, { k: 'circle', at: 'self', radius: 12, hit: hit(2, 'cold', 'area', { status: [st('freeze', 1.5)] }), vfx: 'frost' }],
        [4.2, { k: 'circle', at: 'self', radius: 12, hit: hit(4.2, 'physical', 'area', { knock: 4, stun: 40 }), vfx: 'icicle' }],
      )],
    },
    flavor: '한 해가 지나갔습니다. 당신은 조금도 늙지 않았고, 저들은 몹시 익었습니다.',
    roblox: '서버 지연 원 9회, 원 2회, 덩굴손 2기. 무기 치켜들기 뒤 이동 가능, 마지막에 H. 계절 빛은 클라이언트 연출.',
  },
];

export const RUNEWORD_ULTIMATES: UltimateDef[] = [...EARLY, ...MID, ...LATE];
