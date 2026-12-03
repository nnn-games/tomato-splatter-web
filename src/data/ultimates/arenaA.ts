// 전장 T01~T08 고유 무기의 궁극 16종. 그 무기에서만 열린다.
import type { Effect, Hit, HitTag, StatusApply, UltimateDef } from '@/core/contracts';

/** 첫 꼬리표는 ultimate, 둘째는 무기가 하는 동작이나 모양(docs/03-ultimates.md) */
const hit = (mul: number, element: Hit['element'], second: HitTag, extra: Omit<Hit, 'mul' | 'element' | 'tags'> = {}): Hit => ({ mul, element, tags: ['ultimate', second], ...extra });
/** 상태의 세기는 공용 기본값(statuses.ts)을 쓴다 */
const st = (id: StatusApply['id'], duration: number): StatusApply => ({ id, duration });
const stacks = (id: StatusApply['id'], duration: number, count: number): StatusApply => ({ id, duration, stacks: count });

/** 높새 한 굽이: 내달리고 멈추며 바람칼을 낸다 */
const GALE_TURN: readonly Effect[] = [{
  k: 'dash', toward: 'aim', distance: 14, speed: 60, width: 5, invuln: true, hit: hit(3.5, 'physical', 'evade'), vfx: 'windDash',
  end: [{ k: 'wave', length: 14, width: 4, speed: 34, count: 3, spreadDeg: 50, hit: hit(1.2, 'physical', 'area'), vfx: 'windBlade' }],
}];

export const ARENA_ULTIMATES_A: UltimateDef[] = [
  /* ── T01 용광로 요새 ── */
  {
    id: 'ULT_T01_1', name: '쇳물 세 국자', pool: 'arena', classes: ['axe1h'], weight: 0, element: 'fire',
    desc: '앞을 두 번 찍어 매번 무기 피해의 {chop}를 화염으로 줍니다. 세 번째에는 길이 {lenN}의 쇳물을 쏟아 {pour}를 줍니다. 세 번 모두 {burnSec} 동안 화상을 입히고, 조준한 곳에 반지름 {poolN}의 쇳물 웅덩이를 {poolSec} 동안 남겨 {tickSec}마다 {pool}를 줍니다.',
    vals: { chop: 2.6, lenN: 16, pour: 7, burnSec: 4, poolN: 4, poolSec: 4, tickSec: 0.5, pool: 0.3 },
    ability: {
      cooldown: 30, mana: 34, lock: 1.2, ai: { range: 9, minEnemies: 2 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [
            { k: 'arc', range: 8.5, angleDeg: 110, hit: hit(2.6, 'fire', 'basic', { status: [st('burn', 4)] }), vfx: 'chopFire' },
            { k: 'zone', id: 'ult_t01_pool', at: 'aim', radius: 4, duration: 4, tick: 0.5, max: 3, hit: hit(0.3, 'fire', 'area'), vfx: 'lava' },
          ] },
          { at: 0.4, do: [
            { k: 'arc', range: 8.5, angleDeg: 110, hit: hit(2.6, 'fire', 'basic', { status: [st('burn', 4)] }), vfx: 'chopFire' },
            { k: 'zone', id: 'ult_t01_pool', at: 'aim', radius: 4, duration: 4, tick: 0.5, max: 3, hit: hit(0.3, 'fire', 'area'), vfx: 'lava' },
          ] },
          { at: 0.95, do: [
            { k: 'line', length: 16, width: 5, hit: hit(7, 'fire', 'heavy', { knock: 3, status: [st('burn', 4)] }), vfx: 'lavaPour' },
            { k: 'zone', id: 'ult_t01_pool', at: 'aim', radius: 4, duration: 4, tick: 0.5, max: 3, hit: hit(0.3, 'fire', 'area'), vfx: 'lava' },
          ] },
        ],
      }],
    },
    flavor: '첫 국자는 길을 내고, 둘째 국자는 길을 막고, 셋째 국자는 길을 없앱니다.',
    roblox: '서버 호 2회 + 선 1회 + 장판 3개(0.5초 틱). 애니메이션 A·B·H, 조준점은 서버가 16스터드로 제한.',
  },
  {
    id: 'ULT_T01_2', name: '달군 모루질', pool: 'arena', classes: ['mace2h'], weight: 0, element: 'fire',
    desc: '뛰어올라 반지름 {landN}에 무기 피해의 {land}를 화염으로 주고 {burnSec} 동안 화상을 입힙니다. 제자리에서 세 번 더 두드려 반지름 {rAN}·{rBN}·{rCN}에 {hitA}·{hitB}·{hitC}를 줍니다. 마지막 자리에 반지름 {floorN}의 달군 바닥이 {floorSec} 동안 남아 {tickSec}마다 {floor}를 줍니다.',
    vals: { landN: 9, land: 4, burnSec: 4, rAN: 10, rBN: 12, rCN: 14, hitA: 1.8, hitB: 2.2, hitC: 2.6, floorN: 8, floorSec: 4, tickSec: 0.5, floor: 0.2 },
    ability: {
      cooldown: 30, mana: 40, lock: 2.2, ai: { range: 10, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'leap', distance: 8, time: 0.6, invuln: true, land: [{ k: 'circle', at: 'self', radius: 9, hit: hit(4, 'fire', 'heavy', { stun: 60, knock: 3, status: [st('burn', 4)] }), vfx: 'anvil' }] }] },
          { at: 1.1, do: [{ k: 'circle', at: 'self', radius: 10, hit: hit(1.8, 'fire', 'basic', { stun: 25 }), vfx: 'anvil' }] },
          { at: 1.6, do: [{ k: 'circle', at: 'self', radius: 12, hit: hit(2.2, 'fire', 'basic', { stun: 25 }), vfx: 'anvil' }] },
          { at: 2.1, do: [
            { k: 'circle', at: 'self', radius: 14, hit: hit(2.6, 'fire', 'basic', { stun: 35, knock: 4 }), vfx: 'anvil' },
            { k: 'zone', id: 'ult_t01_floor', at: 'self', radius: 8, duration: 4, tick: 0.5, hit: hit(0.2, 'fire', 'area'), vfx: 'lava' },
          ] },
        ],
      }],
    },
    flavor: '두드릴수록 단단해지는 것은 쇠뿐입니다. 토마토는 아니었습니다.',
    roblox: '도약은 서버 이동 예외 0.6초, 원 4회 + 장판 1개. 애니메이션 H 뒤 B 3회 재사용.',
  },
  /* ── T02 빙결 왕궁 ── */
  {
    id: 'ULT_T02_1', name: '왕비의 바느질', pool: 'arena', classes: ['sword1h'], weight: 0, element: 'cold',
    desc: '{gapSec} 간격으로 {stitchN}번 찔러 길이 {lenN} 안의 적에게 매번 무기 피해의 {stitch}를 냉기로 주고 {chillSec} 동안 한기를 겁니다. 마지막 매듭 찌르기는 길이 {knotN}에 {knot}를 주고 {freezeSec} 동안 얼립니다.',
    vals: { gapSec: 0.13, stitchN: 8, lenN: 11, stitch: 1.25, chillSec: 3, knotN: 15, knot: 9, freezeSec: 2 },
    ability: {
      cooldown: 30, mana: 34, lock: 1.4, ai: { range: 10, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'repeat', times: 8, interval: 0.13, do: [{ k: 'line', length: 11, width: 3, hit: hit(1.25, 'cold', 'basic', { status: [st('chill', 3)] }), vfx: 'needle' }] }] },
          { at: 1.2, do: [{ k: 'line', length: 15, width: 4, hit: hit(9, 'cold', 'heavy', { knock: 2, status: [st('freeze', 2)] }), vfx: 'needleBig' }] },
        ],
      }],
    },
    flavor: '왕비는 겨울의 터진 솔기를 여덟 땀으로 기웠습니다.',
    roblox: '서버 선 판정 9회. 한손검 찌르기 모션(A 마지막 타)을 짧게 반복하고 H로 매듭.',
  },
  {
    id: 'ULT_T02_2', name: '마지막 타종', pool: 'arena', classes: ['mace2h'], weight: 0, element: 'cold',
    desc: '얼어붙은 종을 세 번 울려 반지름 {rAN}·{rBN}·{rCN}에 무기 피해의 {tollA}·{tollB}·{tollC}를 냉기로 주고 {chillSec} 동안 한기를 겁니다. 세 번째 종은 {freezeSec} 동안 얼리고, 남은 울림이 반지름 {rCN}에 {shatter}를 주어 얼음을 깹니다.',
    vals: { rAN: 8, rBN: 11, rCN: 14, tollA: 2.5, tollB: 3, tollC: 3.5, chillSec: 4, freezeSec: 2, shatter: 4 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.5, ai: { range: 12, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'circle', at: 'self', radius: 8, hit: hit(2.5, 'cold', 'basic', { stun: 25, status: [st('chill', 4)] }), vfx: 'bell' }] },
          { at: 0.7, do: [{ k: 'circle', at: 'self', radius: 11, hit: hit(3, 'cold', 'basic', { stun: 25, status: [st('chill', 4)] }), vfx: 'bell' }] },
          { at: 1.3, do: [{ k: 'circle', at: 'self', radius: 14, hit: hit(3.5, 'cold', 'heavy', { status: [st('chill', 4), st('freeze', 2)] }), vfx: 'bell' }] },
          { at: 2.1, do: [{ k: 'circle', at: 'self', radius: 14, hit: hit(4, 'physical', 'area', { knock: 3 }), vfx: 'iceShatter' }] },
        ],
      }],
    },
    flavor: '종이 울리면 성이 깨어난다 했습니다. 깨진다는 말이었습니다.',
    roblox: '서버 원 4회. 양손둔기 A·B·H 순서로 바닥을 치고 마지막 원은 모션 없이 연출만.',
  },
  /* ── T03 사막 태양 신전 ── */
  {
    id: 'ULT_T03_1', name: '정오의 눈금', pool: 'arena', classes: ['sword1h'], weight: 0, element: 'fire',
    desc: '칼끝에서 길이 {lenN}의 햇살을 {beamSec} 동안 뻗어 {tickSec}마다 무기 피해의 {beam}를 화염으로 줍니다. 끝나면 조준한 곳 반지름 {sunN}에 한낮의 해가 떨어져 {fall}를 주고 {stSec} 동안 화상과 취약을 겁니다.',
    vals: { lenN: 20, beamSec: 2.4, tickSec: 0.2, beam: 1.1, sunN: 6, fall: 6.5, stSec: 4 },
    ability: {
      cooldown: 30, mana: 36, lock: 2.5, ai: { range: 16, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'beam', length: 20, width: 3.5, duration: 2.4, tick: 0.2, turnDeg: 90, hit: hit(1.1, 'fire', 'area'), vfx: 'sunbeam' }] },
          { at: 2.5, do: [{ k: 'strike', target: 'aim', count: 1, radius: 6, delay: 0.4, hit: hit(6.5, 'fire', 'area', { status: [st('burn', 4), st('weak', 4)] }), vfx: 'sunfall' }] },
        ],
      }],
    },
    flavor: '그림자가 가장 짧은 순간, 숨을 곳도 가장 짧습니다.',
    roblox: '서버 선 판정 0.2초 틱 12회(초당 회전 90도 제한) + 지연 원 1회. 찌른 자세 유지 모션이 새로 필요.',
  },
  {
    id: 'ULT_T03_2', name: '모래가 삼킨 성', pool: 'arena', classes: ['axe2h'], weight: 0, element: 'physical',
    desc: '{spinSec} 동안 걸으며 돌아 반지름 {spinN}의 모래폭풍으로 적을 끌어들이고, {tickSec}마다 무기 피해의 {gale}를 주며 {weakSec} 동안 취약하게 합니다. 끝나면 반지름 {burstN}에 {burst}를 주며 밀어냅니다.',
    vals: { spinSec: 3.6, spinN: 9, tickSec: 0.3, gale: 0.7, weakSec: 3, burstN: 12, burst: 4.5 },
    ability: {
      cooldown: 30, mana: 40, lock: 0, ai: { range: 10, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'spin', duration: 3.6, tick: 0.3, radius: 9, moveMul: 0.8, pull: 4, hit: hit(0.7, 'physical', 'whirl', { status: [st('weak', 3)] }), vfx: 'sandstorm' }] },
          { at: 3.7, do: [{ k: 'push', at: 'self', radius: 12, strength: 6, hit: hit(4.5, 'physical', 'heavy', { stun: 40 }) }] },
        ],
      }],
    },
    flavor: '성은 사라지지 않았습니다. 사구가 잠시 입에 물고 있을 뿐입니다.',
    roblox: '서버 원 0.3초 틱 12회 + 밀치기 1회. 애니메이션 Whirlwind, 끝에 H.',
  },
  /* ── T04 자수정 지하 성소 ── */
  {
    id: 'ULT_T04_1', name: '네 번 울리는 방', pool: 'arena', classes: ['mace1h'], weight: 0, element: 'lightning',
    desc: '조준한 곳 반지름 {baseN}을 두드려 무기 피해의 {base}를 번개로 주고 {shockSec} 동안 감전시킵니다. 울림이 {echoN}번 되돌아와 매번 {jumpN}번 튀며 {echo}를 주고, 마지막에는 적이 가장 많은 곳 반지름 {lastN}에 {last}를 줍니다.',
    vals: { baseN: 6, base: 2.5, shockSec: 4, echoN: 3, jumpN: 5, echo: 1.8, lastN: 8, last: 5 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.7, ai: { range: 10, minEnemies: 3 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'circle', at: 'aim', radius: 6, hit: hit(2.5, 'lightning', 'heavy', { stun: 60, status: [stacks('shock', 4, 1)] }), vfx: 'resonance' }] },
          { at: 0.6, do: [{ k: 'repeat', times: 3, interval: 0.5, do: [{ k: 'chain', from: 'self', jumps: 5, range: 10, hit: hit(1.8, 'lightning', 'area'), vfx: 'resonanceArc' }] }] },
          { at: 2.2, do: [{ k: 'circle', at: 'densest', radius: 8, hit: hit(5, 'lightning', 'area', { stun: 50, knock: 2 }), vfx: 'crystalBurst' }] },
        ],
      }],
    },
    flavor: '첫 울림은 인사, 둘째는 확인, 셋째는 경고. 넷째를 들은 이는 말이 없습니다.',
    roblox: '서버 원 2회 + 연쇄 3회(각 5번). 한손둔기 H 한 번 뒤로는 이동 가능, 연쇄 선은 클라이언트 연출.',
  },
  {
    id: 'ULT_T04_2', name: '갈라진 보랏빛', pool: 'arena', classes: ['sword2h'], weight: 0, element: 'lightning',
    desc: '내려 베어 길이 {lenN}의 단층을 열고 무기 피해의 {rift}를 번개로 줍니다. 가로 베기로 {slash}를 주고 {shockSec} 동안 감전시킵니다. 조준한 곳에 수정 {shardN}개가 솟아 각각 {shard}를 준 뒤, 반지름 {burstN}이 깨지며 {burst}를 줍니다.',
    vals: { lenN: 20, rift: 5, slash: 4, shockSec: 4, shardN: 5, shard: 1.2, burstN: 5.5, burst: 8 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.1, ai: { range: 12, minEnemies: 2 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'line', length: 20, width: 4, hit: hit(5, 'lightning', 'heavy', { stun: 40 }), vfx: 'rift' }] },
          { at: 0.6, do: [{ k: 'arc', range: 12, angleDeg: 180, hit: hit(4, 'lightning', 'basic', { status: [stacks('shock', 4, 1)] }), vfx: 'riftSlash' }] },
          { at: 0.9, do: [{ k: 'strike', target: 'aim', count: 5, radius: 3.5, spread: 4, delay: 0.4, interval: 0.12, hit: hit(1.2, 'lightning', 'area'), vfx: 'crystalRise' }] },
          { at: 2, do: [{ k: 'circle', at: 'aim', radius: 5.5, hit: hit(8, 'lightning', 'area', { stun: 60 }), vfx: 'crystalBurst' }] },
        ],
      }],
    },
    flavor: '땅은 거짓말을 한 겹씩 쌓습니다. 이 칼은 한 번에 다 읽습니다.',
    roblox: '서버 선 1 + 호 1 + 지연 원 5 + 원 1. 양손검 H(내려 베기) 뒤 A, 조준점은 서버가 16스터드로 제한.',
  },
  /* ── T05 고대 수목 유적 ── */
  {
    id: 'ULT_T05_1', name: '고목 넘기기', pool: 'arena', classes: ['axe2h'], weight: 0, element: 'physical',
    desc: '양쪽에서 한 번씩 찍어 매번 무기 피해의 {chop}를 주고 {bleedSec} 동안 과즙 흘림을 {bleedN}중첩 겁니다. 이어 길이 {lenN}, 폭 {widthN}의 고목을 앞으로 넘겨 {fell}를 주고 {rootSec} 동안 속박합니다.',
    vals: { chop: 2.5, bleedSec: 4, bleedN: 2, lenN: 22, widthN: 7, fell: 7, rootSec: 2 },
    ability: {
      cooldown: 30, mana: 38, lock: 1.5, ai: { range: 14, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'arc', range: 10, angleDeg: 130, hit: hit(2.5, 'physical', 'basic', { status: [stacks('bleed', 4, 2)] }), vfx: 'chop' }] },
          { at: 0.6, do: [{ k: 'arc', range: 10, angleDeg: 130, hit: hit(2.5, 'physical', 'basic', { status: [stacks('bleed', 4, 2)] }), vfx: 'chop' }] },
          { at: 1.1, do: [{ k: 'line', length: 22, width: 7, delay: 0.35, hit: hit(7, 'physical', 'heavy', { stun: 80, status: [st('root', 2)] }), vfx: 'treeFall' }] },
        ],
      }],
    },
    flavor: '“넘어간다!” 이 외침을 못 알아듣는 토마토가 많습니다.',
    roblox: '서버 호 2 + 지연 선 1. 양손도끼 A·B·H, 고목은 클라이언트 모델 트윈.',
  },
  {
    id: 'ULT_T05_2', name: '뿌리 왕좌', pool: 'arena', classes: ['mace1h'], weight: 0, element: 'poison',
    desc: '발밑을 쳐 반지름 {slamN}에 무기 피해의 {slam}를 독으로 주고 {rootSec} 동안 속박합니다. 그 자리에 반지름 {fieldN}의 뿌리밭이 {fieldSec} 동안 자라 {tickSec}마다 {field}를 주고 안의 아군 생명력을 {heal} 회복합니다. 덩굴손 {vineN}마리가 {vineSec} 동안 함께 때립니다(한 대 {vine}, 다른 덩굴손까지 합쳐 최대 {vineMaxN}마리).',
    vals: { slamN: 8, slam: 3.5, rootSec: 2, fieldN: 10, fieldSec: 6, tickSec: 0.5, field: 0.6, heal: 0.01, vineN: 2, vineSec: 10, vine: 0.5, vineMaxN: 4 },
    ability: {
      cooldown: 30, mana: 40, lock: 0.6, ai: { range: 8, minEnemies: 3 },
      effects: [
        { k: 'circle', at: 'self', radius: 8, hit: hit(3.5, 'poison', 'heavy', { stun: 60, status: [st('root', 2)] }), vfx: 'rootSlam' },
        { k: 'zone', id: 'ult_t05_roots', at: 'self', radius: 10, duration: 6, tick: 0.5, hit: hit(0.6, 'poison', 'area'), healPct: 0.01, vfx: 'roots' },
        { k: 'summon', unit: 'vineling', count: 2, life: 10, max: 4, hit: { mul: 0.5, element: 'poison', tags: ['ultimate', 'summon'] } },
      ],
    },
    flavor: '왕이 앉은 것이 아닙니다. 자리가 왕을 고릅니다.',
    roblox: '서버 원 1 + 장판 1(0.5초 틱 12회) + 소환 2. 한손둔기 H 한 번, 덩굴손은 고정형 NPC.',
  },
  /* ── T06 태엽 황동 성채 ── */
  {
    id: 'ULT_T06_1', name: '열두 번째 초', pool: 'arena', classes: ['sword1h'], weight: 0, element: 'physical',
    desc: '{gapSec} 간격으로 {cutN}번, 가장 가까운 적 둘레 반지름 {cutRN}을 베어 매번 무기 피해의 {cut}를 줍니다. 자정이 되면 자신 둘레 반지름 {endN}에 {end}를 주며 밀어냅니다.',
    vals: { gapSec: 0.12, cutN: 12, cutRN: 2.5, cut: 1.05, endN: 9, end: 6.5 },
    ability: {
      cooldown: 30, mana: 34, lock: 1.7, ai: { range: 8, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'repeat', times: 12, interval: 0.12, do: [{ k: 'circle', at: 'nearest', radius: 2.5, hit: hit(1.05, 'physical', 'basic'), vfx: 'tick' }] }] },
          { at: 1.65, do: [{ k: 'circle', at: 'self', radius: 9, hit: hit(6.5, 'physical', 'area', { knock: 3, stun: 40 }), vfx: 'midnight' }] },
        ],
      }],
    },
    flavor: '열한 번은 세어 드립니다. 친절은 거기까지입니다.',
    roblox: '서버가 0.12초마다 가장 가까운 적을 다시 고르는 원 12회(대상 거리 9 제한) + 원 1회. 한손검 A 연속 재생.',
  },
  {
    id: 'ULT_T06_2', name: '대압착', pool: 'arena', classes: ['mace2h'], weight: 0, element: 'physical',
    desc: '뛰어올라 반지름 {landN}에 무기 피해의 {land}를 주고, 공이가 {pumpN}번 오르내리며 반지름 {pumpRN}에 매번 {pump}와 기절 누적을 줍니다. 마지막에 증기가 터져 반지름 {endN}에 {end}를 화염으로 주고 밀어냅니다.',
    vals: { landN: 8, land: 3, pumpN: 4, pumpRN: 9, pump: 1.6, endN: 13, end: 4.5 },
    ability: {
      cooldown: 32, mana: 42, lock: 2.8, ai: { range: 9, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'leap', distance: 6, time: 0.5, invuln: true, land: [{ k: 'circle', at: 'self', radius: 8, hit: hit(3, 'physical', 'heavy', { stun: 50 }), vfx: 'piston' }] }] },
          { at: 0.9, do: [{ k: 'repeat', times: 4, interval: 0.4, do: [{ k: 'circle', at: 'self', radius: 9, hit: hit(1.6, 'physical', 'basic', { stun: 25 }), vfx: 'piston' }] }] },
          { at: 2.6, do: [{ k: 'circle', at: 'self', radius: 13, hit: hit(4.5, 'fire', 'area', { knock: 6 }), vfx: 'steamBurst' }] },
        ],
      }],
    },
    flavor: '성채의 모든 톱니가 이 한 번을 위해 돕니다. 정작 성채는 이유를 잊었습니다.',
    roblox: '도약은 서버 이동 예외 0.5초, 원 6회. 양손둔기 H 뒤 B를 0.4초 간격으로 반복.',
  },
  /* ── T07 붉은달 고딕 성당 ── */
  {
    id: 'ULT_T07_1', name: '월식 춤', pool: 'arena', classes: ['axe1h'], weight: 0, element: 'physical',
    desc: '돌아오는 초승 도끼 {axeN}자루를 {volleyN}번 던집니다. 오가며 스칠 때마다 무기 피해의 {throw}를 주고 {bleedSec} 동안 과즙 흘림을 {bleedN}중첩 겁니다. 마지막에 앞을 찍어 {chop}를 주고, 반지름 {reapN} 안에서 생명력 {below} 이하인 적을 {maxN}명까지 거둡니다(정예와 보스 제외, 이들에게는 {reap}를 줍니다).',
    vals: { axeN: 3, volleyN: 2, throw: 1.4, bleedSec: 4, bleedN: 1, chop: 6, reapN: 9, below: 0.12, maxN: 6, reap: 1.2 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.5, ai: { range: 12, minEnemies: 2 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'repeat', times: 2, interval: 0.6, do: [{ k: 'shot', count: 3, spreadDeg: 40, speed: 36, radius: 1.5, life: 1.1, pierce: 12, boomerang: true, aim: 'aim', hit: hit(1.4, 'physical', 'projectile', { status: [stacks('bleed', 4, 1)] }), vfx: 'moonAxe' }] }] },
          { at: 1.8, do: [
            { k: 'arc', range: 9, angleDeg: 140, hit: hit(6, 'physical', 'heavy', { knock: 2 }), vfx: 'eclipse' },
            { k: 'execute', at: 'self', radius: 9, below: 0.12, max: 6, eliteHit: hit(1.2, 'physical', 'area') },
          ] },
        ],
      }],
    },
    flavor: '달이 이지러질 때마다 조각이 어디로 가는지, 이 도끼는 압니다.',
    roblox: '서버 투사체 6발(왕복, 대상당 오갈 때 각 1회) + 호 1 + 처형 1. A를 던지기로 재사용, 마지막 H. 처형은 정예·보스를 빼고 그들에게는 작은 타격만 준다.',
  },
  {
    id: 'ULT_T07_2', name: '붉은 참회', pool: 'arena', classes: ['sword2h'], weight: 0, element: 'physical',
    desc: '크게 두 번 베어 매번 무기 피해의 {slash}를 주고 {weakSec} 동안 취약하게 하며 생명력을 {heal} 회복합니다. 이어 조준한 곳 반지름 {fallN}에 달빛 검이 떨어져 {fall}를 주고, 자신 둘레 반지름 {fearN} 안의 적을 {fearSec} 동안 겁먹게 합니다.',
    vals: { slash: 3, weakSec: 4, heal: 0.06, fallN: 5, fall: 13, fearN: 14, fearSec: 2 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.1, ai: { range: 11, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'arc', range: 12, angleDeg: 190, hit: hit(3, 'physical', 'basic', { status: [st('weak', 4)] }), vfx: 'redSlash' }, { k: 'heal', pctLife: 0.06 }] },
          { at: 0.6, do: [{ k: 'arc', range: 12, angleDeg: 190, hit: hit(3, 'physical', 'basic', { status: [st('weak', 4)] }), vfx: 'redSlash' }, { k: 'heal', pctLife: 0.06 }] },
          { at: 1, do: [{ k: 'strike', target: 'aim', count: 1, radius: 5, delay: 0.8, hit: hit(13, 'physical', 'heavy', { stun: 80 }), vfx: 'moonSword' }] },
          { at: 2, do: [{ k: 'status', at: 'self', radius: 14, apply: [st('fear', 2)] }] },
        ],
      }],
    },
    flavor: '용서는 짧고 칼은 깁니다. 순서를 바꾸지 마십시오.',
    roblox: '서버 호 2 + 지연 원 1 + 상태 1 + 회복 2. 양손검 A·B 뒤 H로 검을 부른다. 달빛 검은 클라이언트 모델.',
  },
  /* ── T08 천공 바람 요새 ── */
  {
    id: 'ULT_T08_1', name: '높새 세 굽이', pool: 'arena', classes: ['sword2h'], weight: 0, element: 'physical',
    desc: '조준한 방향으로 {distN}씩 세 번 내달려 지나간 적에게 매번 무기 피해의 {dash}를 주고, 멈출 때마다 바람칼 {waveN}갈래가 각각 {wave}를 줍니다. 마지막에 앞을 크게 베어 {end}를 주고 날려 보냅니다.',
    vals: { distN: 14, dash: 3.5, waveN: 3, wave: 1.2, end: 7 },
    ability: {
      cooldown: 30, mana: 38, lock: 1.8, ai: { range: 14, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: GALE_TURN },
          { at: 0.5, do: GALE_TURN },
          { at: 1, do: GALE_TURN },
          { at: 1.5, do: [{ k: 'arc', range: 13, angleDeg: 200, hit: hit(7, 'physical', 'basic', { knock: 5 }), vfx: 'galeSlash' }] },
        ],
      }],
    },
    flavor: '바람은 직선을 싫어합니다. 그래서 세 번 꺾습니다.',
    roblox: '서버 이동 예외 0.24초 ×3(벽에서 멈춤), 직선 파동 9 + 호 1. Dodge 이동에 양손검 H를 얹고 마지막 A.',
  },
  {
    id: 'ULT_T08_2', name: '하늘 벌목', pool: 'arena', classes: ['axe2h'], weight: 0, element: 'physical',
    desc: '{spinSec} 동안 걸으며 돌아 반지름 {spinN} 안을 끌어들이고 {tickSec}마다 무기 피해의 {gale}를 줍니다. 이어 회오리를 두른 도끼를 던져 오갈 때마다 {throw}를 주고, 사방으로 돌풍 {gustN}갈래를 보내 각각 {gust}를 주며 밀어냅니다.',
    vals: { spinSec: 1.4, spinN: 9, tickSec: 0.2, gale: 0.7, throw: 2.2, gustN: 6, gust: 2.4 },
    ability: {
      cooldown: 30, mana: 40, lock: 0, ai: { range: 10, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'spin', duration: 1.4, tick: 0.2, radius: 9, moveMul: 0.6, pull: 5, hit: hit(0.7, 'physical', 'whirl'), vfx: 'tornado' }] },
          { at: 1.5, do: [
            { k: 'shot', count: 1, speed: 28, radius: 3.5, life: 2.2, pierce: 30, boomerang: true, aim: 'aim', hit: hit(2.2, 'physical', 'projectile', { knock: 1 }), vfx: 'tornadoAxe' },
            { k: 'wave', length: 16, width: 4, speed: 30, count: 6, spreadDeg: 300, hit: hit(2.4, 'physical', 'area', { knock: 5 }), vfx: 'gust' },
          ] },
        ],
      }],
    },
    flavor: '구름도 밑동이 있습니다. 베어 본 사람만 압니다.',
    roblox: '서버 원 7틱 + 왕복 투사체 1 + 직선 파동 6. Whirlwind 뒤 H 던지기, 돌아올 때까지 무기 모델 숨김.',
  },
];
