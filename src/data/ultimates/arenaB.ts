// 전장 T09~T15 고유 무기의 궁극 14종. 그 무기에서만 열린다. 발이 묶이는 시간(lock)은 모두 1.2초 이하이고 뒤 단계는 걸으며 이어진다.
import type { Effect, Hit, HitTag, StatusApply, UltimateDef } from '@/core/contracts';

/** 첫 꼬리표는 ultimate, 둘째는 무기가 하는 동작이나 모양(docs/03-ultimates.md) */
const hit = (mul: number, element: Hit['element'], second: HitTag, extra: Omit<Hit, 'mul' | 'element' | 'tags'> = {}): Hit => ({ mul, element, tags: ['ultimate', second], ...extra });
const st = (id: StatusApply['id'], duration: number, power?: number): StatusApply => ({ id, duration, power });
const stacks = (id: StatusApply['id'], duration: number, count: number): StatusApply => ({ id, duration, stacks: count });

/** 밀물 한 물마루 */
const floodWave = (width: number): Effect => ({ k: 'wave', length: 16, width, speed: 28, hit: hit(1.8, 'cold', 'area', { knock: 1.5, stun: 10 }), vfx: 'tideWave' });
/** 북 한 박: 발밑 울림과 그에 답하는 벼락 두 줄기 */
const drumBeat = (radius: number, mul: number): readonly Effect[] => [
  { k: 'circle', at: 'self', radius, hit: hit(mul, 'lightning', 'area', { stun: 20 }), vfx: 'drumRing' },
  { k: 'strike', target: 'densest', count: 2, radius: 4.5, spread: 6, delay: 0.35, interval: 0.15, hit: hit(0.9, 'lightning', 'area', { status: [stacks('shock', 4, 1)] }), vfx: 'bolt' },
];
/** 칼끝으로 부르는 벼락 한 줄기 */
const CALL_BOLT: Effect = { k: 'strike', target: 'self', count: 1, radius: 4.5, delay: 0.2, hit: hit(1.4, 'lightning', 'area', { status: [stacks('shock', 4, 1)] }), vfx: 'bolt' };

export const ARENA_ULTIMATES_B: UltimateDef[] = [
  /* ── T09 심해 산호 궁전 ── */
  {
    id: 'ULT_T09_1', name: '세 번 밀고 한 번 당기고', pool: 'arena', classes: ['mace1h'], weight: 0, element: 'cold',
    desc: '방패로 밀물을 {floodN}번 밀어 보냅니다. 물마루는 길이 {lenN}까지 나아가며 갈수록 넓어지고, 닿은 적에게 매번 무기 피해의 {flood}를 줍니다. 이어서 썰물이 반지름 {ebbN}의 적을 끌어오고, 바닥을 쳐 반지름 {slamN}에 {slam}와 한기를 줍니다. 썰물과 내려침은 걸어서 옮긴 자리에서 나갑니다. 최대 생명력 {shield}의 보호막을 {shieldSec} 동안 얻습니다.',
    vals: { floodN: 3, lenN: 16, flood: 1.8, ebbN: 16, slamN: 9, slam: 5.4, shield: 0.1, shieldSec: 5 },
    ability: {
      cooldown: 30, mana: 36, lock: 0.9, ai: { range: 11, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'shield', pctLife: 0.1, duration: 5 }, floodWave(5)] },
          { at: 0.45, do: [floodWave(7)] },
          { at: 0.8, do: [floodWave(9)] },
          { at: 1.3, do: [{ k: 'pull', at: 'self', radius: 16, strength: 8 }] },
          { at: 1.7, do: [{ k: 'circle', at: 'self', radius: 9, hit: hit(5.4, 'cold', 'area', { stun: 50, status: [st('chill', 4)] }), vfx: 'tideSlam' }] },
        ],
      }],
    },
    flavor: '바다는 셋을 주고 하나를 가져갑니다. 그 하나가 늘 더 큽니다.',
    roblox: '서버 직선 파동 3 + 끌기 1 + 원 1 + 보호막. 한손둔기 방패 밀기(H 앞부분, 빠르게) 3회. 내려치기는 이동 중 B.',
  },
  {
    id: 'ULT_T09_2', name: '닻 내려, 닻 올려', pool: 'arena', classes: ['axe2h'], weight: 0, element: 'cold',
    desc: '조준한 곳에 닻을 던집니다. {fallSec} 뒤 반지름 {anchorN}에 떨어져 무기 피해의 {anchor}를 주고, 반지름 {poolN}의 소용돌이가 {poolSec} 동안 적을 끌어모으며 {tickSec}마다 냉기 {pool}를 줍니다. 소용돌이가 멎으면 닻줄을 감아 반지름 {reelN}의 적을 당겨 오고 앞을 휩쓸어 {reel}를 줍니다.',
    vals: { fallSec: 0.5, anchorN: 5, anchor: 4, poolN: 9, poolSec: 4, tickSec: 0.5, pool: 0.5, reelN: 18, reel: 3.6 },
    ability: {
      cooldown: 30, mana: 40, lock: 0.6, ai: { range: 13, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [
            { k: 'strike', target: 'aim', count: 1, radius: 5, delay: 0.5, hit: hit(4, 'physical', 'heavy', { stun: 60 }), vfx: 'anchorFall' },
            { k: 'zone', id: 'ult_t09_whirlpool', at: 'aim', radius: 9, duration: 4, tick: 0.5, delay: 0.5, pull: 4, fixed: true, hit: hit(0.5, 'cold', 'area'), vfx: 'whirlpool' },
          ] },
          { at: 4.6, do: [{ k: 'pull', at: 'self', radius: 18, strength: 9 }] },
          { at: 4.9, do: [{ k: 'arc', range: 11, angleDeg: 220, hit: hit(3.6, 'physical', 'area', { knock: 2, stun: 30 }), vfx: 'anchorSweep' }] },
        ],
      }],
    },
    flavor: '배는 떠났습니다. 닻은 남아서 손님을 받습니다.',
    roblox: '서버 지연 원 1 + 장판 1(0.5초 틱 8회) + 끌기 1 + 호 1. 던지기는 H 재사용과 무기 모델 숨김, 회수는 A. 닻줄은 클라이언트 빔.',
  },
  /* ── T10 폭풍 번개 신전 ── */
  {
    id: 'ULT_T10_1', name: '칼끝에 고인 벼락', pool: 'arena', classes: ['sword1h'], weight: 0, element: 'lightning',
    desc: '칼을 하늘로 세워 벼락을 {callN}번 받습니다. 받을 때마다 반지름 {callRN}에 무기 피해의 {call}와 감전을 줍니다. 고인 벼락을 길이 {lenN}까지 내질러 {line}를 주고, 칼끝에 가장 가까운 적 하나에게 {tip}를 더 줍니다.',
    vals: { callN: 3, callRN: 4.5, call: 1.4, lenN: 18, line: 8, tip: 8 },
    ability: {
      cooldown: 30, mana: 36, lock: 1.2, ai: { range: 8, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [CALL_BOLT] },
          { at: 0.35, do: [CALL_BOLT] },
          { at: 0.6, do: [CALL_BOLT] },
          { at: 1, do: [
            { k: 'line', length: 18, width: 3.5, hit: hit(8, 'lightning', 'basic', { knock: 3, stun: 40 }), vfx: 'boltLance' },
            { k: 'arc', range: 9, angleDeg: 50, max: 1, hit: hit(8, 'lightning', 'basic'), vfx: 'thrustBig' },
          ] },
        ],
      }],
    },
    flavor: '세 번 얻어맞고 한 번 돌려줍니다. 이자가 붙습니다.',
    roblox: '서버 지연 원 3 + 선 1 + 호 1(최대 1명). 칼을 세운 자세는 무기 치켜들기 공용 모션, 방출은 한손검 마지막 찌르기.',
  },
  {
    id: 'ULT_T10_2', name: '하늘이 듣는 장단', pool: 'arena', classes: ['mace2h'], weight: 0, element: 'lightning',
    desc: '땅을 북처럼 세 박 두드려 반지름 {rAN}·{rBN}·{rCN}에 무기 피해의 {beatA}·{beatB}·{beatC}를 줍니다. 박마다 적이 많은 곳에 벼락 {boltN}줄기가 따라 내려 반지름 {boltRN}에 각각 {bolt}와 감전을 줍니다. 마지막에 큰 벼락이 반지름 {lastN}에 {last}를 줍니다.',
    vals: { rAN: 8, rBN: 10, rCN: 12, beatA: 1.7, beatB: 1.9, beatC: 2.2, boltN: 2, boltRN: 4.5, bolt: 0.9, lastN: 7, last: 3.6 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.1, ai: { range: 10, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.15, do: drumBeat(8, 1.7) },
          { at: 0.55, do: drumBeat(10, 1.9) },
          { at: 0.95, do: drumBeat(12, 2.2) },
          { at: 1.5, do: [{ k: 'strike', target: 'densest', count: 1, radius: 7, delay: 0.4, hit: hit(3.6, 'lightning', 'area', { stun: 60, knock: 3 }), vfx: 'stormPillar' }] },
        ],
      }],
    },
    flavor: '쿵, 쿵, 쿵. 하늘은 늘 한 박 늦게 손뼉을 칩니다.',
    roblox: '서버 원 3 + 지연 원 7. 양손둔기 A·B·H를 0.4초 박자로(배속 2 안팎), 큰 벼락은 풀려난 뒤 떨어진다. 벼락 지점은 서버가 고르고 예고 원을 보낸다.',
  },
  /* ── T11 백골왕 납골성 ── */
  {
    id: 'ULT_T11_1', name: '마지막 호명', pool: 'arena', classes: ['axe1h'], weight: 0, element: 'physical',
    desc: '묘비를 새기듯 앞을 {cutN}번 찍어 매번 무기 피해의 {cut}와 과즙 흘림을 줍니다. 가까운 적의 발밑에서 뼈 손이 {handN}번 솟아 반지름 {handRN}에 각각 {hand}를 주고 {rootSec} 동안 붙잡습니다. 끝으로 적 하나를 {last}로 찍고, 반지름 {reapN} 안에서 생명력 {below} 이하인 적을 {maxN}명까지 거둡니다(정예와 보스 제외, 이들에게는 {reap}를 줍니다).',
    vals: { cutN: 3, cut: 2.2, handN: 3, handRN: 3, hand: 2.2, rootSec: 1, last: 7, reapN: 10, below: 0.15, maxN: 5, reap: 1.5 },
    ability: {
      cooldown: 30, mana: 36, lock: 1.2, ai: { range: 7, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'repeat', times: 3, interval: 0.2, do: [{ k: 'arc', range: 7, angleDeg: 110, hit: hit(2.2, 'physical', 'basic', { status: [stacks('bleed', 4, 1)] }), vfx: 'chop' }] }] },
          { at: 0.45, do: [{ k: 'strike', target: 'nearest', count: 3, radius: 3, spread: 0, delay: 0.3, interval: 0.15, hit: hit(2.2, 'physical', 'area', { status: [st('root', 1)] }), vfx: 'boneHand' }] },
          { at: 1.1, do: [
            { k: 'arc', range: 8, angleDeg: 80, max: 1, hit: hit(7, 'physical', 'heavy', { stun: 60 }), vfx: 'chop' },
            { k: 'execute', at: 'self', radius: 10, below: 0.15, max: 5, eliteHit: hit(1.5, 'physical', 'area') },
          ] },
        ],
      }],
    },
    flavor: '대답한 이는 끌려가고, 대답하지 않은 이는 이름이 깎입니다.',
    roblox: '서버 호 4 + 지연 원 3 + 처형 1(정예·보스에게는 작은 타격만). A·B·A(배속 3) 뒤 H. 뼈 손은 클라이언트 모델.',
  },
  {
    id: 'ULT_T11_2', name: '납골문 닫기', pool: 'arena', classes: ['sword2h'], weight: 0, element: 'physical',
    desc: '칼을 빗장처럼 땅에 박아 반지름 {stabN}에 무기 피해의 {stab}를 주고, 잠든 기사의 칼 혼 {bladeN}자루를 {bladeSec} 동안 깨웁니다(최대 {bladeN}, 한 대 {blade}). 이어 반지름 {pullN}의 적을 문 안으로 끌어들이고, 둘레를 {gateN}번 크게 베어 매번 {gate}를 줍니다.',
    vals: { stabN: 7, stab: 2.8, bladeN: 4, bladeSec: 8, blade: 0.35, pullN: 13, gateN: 2, gate: 3 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.2, ai: { range: 10, minEnemies: 3 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.2, do: [
            { k: 'circle', at: 'self', radius: 7, hit: hit(2.8, 'physical', 'area', { stun: 40 }), vfx: 'boneGate' },
            { k: 'summon', unit: 'spirit_blade', count: 4, life: 8, max: 4, hit: hit(0.35, 'physical', 'summon') },
          ] },
          { at: 0.45, do: [{ k: 'pull', at: 'self', radius: 13, strength: 6 }] },
          { at: 0.75, do: [{ k: 'arc', range: 11, angleDeg: 360, hit: hit(3, 'physical', 'heavy', { stun: 20 }), vfx: 'slashBig' }] },
          { at: 1.15, do: [{ k: 'arc', range: 11, angleDeg: 360, hit: hit(3, 'physical', 'heavy', { knock: 4, stun: 30 }), vfx: 'slashBig' }] },
        ],
      }],
    },
    flavor: '문은 안에서 잠급니다. 나갈 생각이 없으니까요.',
    roblox: '서버 원 1 + 끌기 1 + 전방위 호 2 + 소환 4(0.8초 주기 공격). 양손검 H로 박고 3타 회전 베기를 두 번.',
  },
  /* ── T12 흑요석 균열 성소 ── */
  {
    id: 'ULT_T12_1', name: '지평선 벌리기', pool: 'arena', classes: ['axe2h'], weight: 0, element: 'physical',
    desc: '내리찍어 길이 {lenN}, 폭 {widthN}의 금을 내고 무기 피해의 {crack}를 줍니다. 이어 조준한 곳에 반지름 {riftN}의 틈이 {riftSec} 동안 벌어져 적을 빨아들이며 {tickSec}마다 {rift}를 줍니다. 틈이 닫히면 반지름 {closeN}에 {close}를 주고 {weakSec} 동안 받는 피해를 {weak} 늘립니다.',
    vals: { lenN: 22, widthN: 5, crack: 3, riftN: 7, riftSec: 3, tickSec: 0.5, rift: 0.55, closeN: 9, close: 5, weakSec: 4, weak: 0.2 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.1, ai: { range: 13, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.2, do: [{ k: 'line', length: 22, width: 5, hit: hit(3, 'physical', 'heavy', { stun: 40 }), vfx: 'obsidianCrack' }] },
          { at: 0.7, do: [
            {
              k: 'zone', id: 'ult_t12_rift', at: 'aim', radius: 7, duration: 3, tick: 0.5, pull: 5, fixed: true, hit: hit(0.55, 'physical', 'area'), vfx: 'voidRift',
              onEnd: [{ k: 'circle', at: 'target', radius: 9, hit: hit(5, 'physical', 'area', { stun: 60, status: [st('weak', 4, 0.2)] }), vfx: 'riftClose' }],
            },
          ] },
        ],
      }],
    },
    flavor: '세상에는 열면 안 되는 문이 있습니다. 문이 없으면 만들어서 엽니다.',
    roblox: '서버 선 1 + 장판 1(0.5초 틱 6회) + 장판이 끝나는 자리의 원 1. 양손도끼 H 뒤 B로 옆으로 벌린다. 어두운 틈은 클라이언트 모델.',
  },
  {
    id: 'ULT_T12_2', name: '거울 깨기', pool: 'arena', classes: ['mace1h'], weight: 0, element: 'physical',
    desc: '최대 생명력 {shield}의 보호막을 {shieldSec} 동안 두르고, 검은 거울을 세워 {tapN}번 두드립니다. 앞의 적에게 매번 무기 피해의 {tap}를 주고 {weakSec} 동안 받는 피해를 {weak} 늘립니다. 거울이 깨지며 조각 {shardN}개가 적을 쫓아 각각 {shard}를 주고, 마지막 한 방이 적 하나에게 {last}를 줍니다.',
    vals: { shield: 0.15, shieldSec: 5, tapN: 3, tap: 2, weakSec: 4, weak: 0.15, shardN: 6, shard: 1.2, last: 9 },
    ability: {
      cooldown: 30, mana: 38, lock: 1.2, ai: { range: 7, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'shield', pctLife: 0.15, duration: 5 }, { k: 'repeat', times: 3, interval: 0.2, do: [{ k: 'arc', range: 7, angleDeg: 110, hit: hit(2, 'physical', 'basic', { stun: 20, status: [st('weak', 4, 0.15)] }), vfx: 'mirrorTap' }] }] },
          { at: 0.7, do: [{ k: 'shot', count: 6, spreadDeg: 50, speed: 30, radius: 0.9, life: 1.2, pierce: 1, homingDeg: 120, aim: 'aim', hit: hit(1.2, 'physical', 'projectile'), vfx: 'obsidianShard' }] },
          { at: 1.1, do: [{ k: 'arc', range: 8, angleDeg: 80, max: 1, hit: hit(9, 'physical', 'heavy', { stun: 80, knock: 3 }), vfx: 'smashBig' }] },
        ],
      }],
    },
    flavor: '거울 속 얼굴이 먼저 눈을 감았습니다. 이긴 것으로 치겠습니다.',
    roblox: '서버 호 4 + 조각 6(발사 순간 대상 고정, 도착 시각 판정, 관통 1) + 보호막. A·B·A(배속 3) 뒤 H. 거울 판은 클라이언트 모델.',
  },
  /* ── T13 마법 도서관 도시 ── */
  {
    id: 'ULT_T13_1', name: '마침표', pool: 'arena', classes: ['sword1h'], weight: 0, element: 'physical',
    desc: '책장 {pageN}장이 {pageSec} 동안 둘레를 돌며 {tickSec}마다 무기 피해의 {page}를 줍니다. 쪽을 넘기듯 {cutN}번 베어 매번 {cut}를 주고, 낱장 {leafN}장을 날려 각각 {leaf}를 줍니다. 끝으로 길이 {lenN}까지 찔러 {dot}로 마침표를 찍습니다. 이 찌르기는 치명 확률이 {crit} 높습니다.',
    vals: { pageN: 3, pageSec: 3.6, tickSec: 0.6, page: 0.3, cutN: 3, cut: 2.4, leafN: 6, leaf: 1.2, lenN: 12, dot: 6.5, crit: 0.3 },
    ability: {
      cooldown: 30, mana: 36, lock: 1.2, ai: { range: 8, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'orbit', id: 'ult_t13_pages', count: 3, radius: 5, speed: 3, size: 1.2, hitEvery: 0.6, duration: 3.6, hit: hit(0.3, 'physical', 'area'), vfx: 'page' }] },
          { at: 0.1, do: [{ k: 'repeat', times: 3, interval: 0.22, do: [{ k: 'arc', range: 8.5, angleDeg: 150, hit: hit(2.4, 'physical', 'basic'), vfx: 'pageTurn' }] }] },
          { at: 0.75, do: [{ k: 'shot', count: 6, spreadDeg: 40, speed: 34, radius: 0.8, life: 1, pierce: 2, homingDeg: 120, aim: 'aim', hit: hit(1.2, 'physical', 'projectile'), vfx: 'page' }] },
          { at: 1.1, do: [{ k: 'line', length: 12, width: 3, hit: hit(6.5, 'physical', 'basic', { crit: 0.3, stun: 30, knock: 2 }), vfx: 'inkThrust' }] },
        ],
      }],
    },
    flavor: '좋은 문장은 길이로 정하지 않습니다. 끝나는 자리로 정합니다.',
    roblox: '서버 궤도 원 3(0.6초 틱 6회) + 호 3 + 낱장 6(발사 순간 대상 고정, 도착 시각 판정, 관통 2) + 선 1. 한손검 A·B·A(배속 2.6), 던지듯 B, 마지막 찌르기.',
  },
  {
    id: 'ULT_T13_2', name: '연체료 청구', pool: 'arena', classes: ['axe1h'], weight: 0, element: 'physical',
    desc: '앞의 적 하나를 찍어 무기 피해의 {chop}를 주고 최대 {leapN}스터드를 뛰어 도장을 찍습니다. 도장은 반지름 {stampRN}에 {stamp}와 {markSec} 표식을, 가장 가까운 하나에게 {seal}를 더 줍니다. 이어 걸어 다니는 동안 독촉장 {billN}통이 {gapSec} 간격으로 표식을 쫓아 떨어져 반지름 {billRN}에 각각 {bill}와 과즙 흘림을 줍니다.',
    vals: { chop: 2.8, leapN: 8, stampRN: 5, stamp: 3, markSec: 6, seal: 7, billN: 5, gapSec: 0.4, billRN: 3.5, bill: 1.3 },
    ability: {
      cooldown: 30, mana: 36, lock: 1, ai: { range: 7, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'arc', range: 7.5, angleDeg: 90, max: 1, hit: hit(2.8, 'physical', 'basic'), vfx: 'chop' }] },
          { at: 0.45, do: [{ k: 'leap', distance: 8, time: 0.4, invuln: true, land: [
            { k: 'circle', at: 'self', radius: 5, hit: hit(3, 'physical', 'area', { stun: 40, status: [st('mark', 6)] }), vfx: 'stamp' },
            { k: 'circle', at: 'self', radius: 5, max: 1, hit: hit(7, 'physical', 'heavy', { stun: 40 }), vfx: 'stamp' },
          ] }] },
          { at: 1.1, do: [{ k: 'repeat', times: 5, interval: 0.4, do: [{ k: 'strike', target: 'marked', count: 1, radius: 3.5, delay: 0.25, hit: hit(1.3, 'physical', 'area', { status: [stacks('bleed', 4, 1)] }), vfx: 'billDrop' }] }] },
        ],
      }],
    },
    flavor: '대출일: 삼백 년 전. 사유: 모름. 결재: 도끼.',
    roblox: '서버 호 1 + 도약 1(이동 예외 0.4초) + 착지 원 2 + 표식 추적 지연 원 5(떨어지기 시작할 때 자리 고정). A 한 번 뒤 H. 편지는 클라이언트 모델.',
  },
  /* ── T14 별자리 천문 성소 ── */
  {
    id: 'ULT_T14_1', name: '살별 내림', pool: 'arena', classes: ['sword2h'], weight: 0, element: 'cold',
    desc: '살별이 되어 최대 {leapN}스터드를 날아 내리며 반지름 {landN}에 무기 피해의 {land}와 한기를 줍니다. 뒤따라온 별똥 {starN}개가 둘레에 떨어져 반지름 {starRN}에 각각 {star}를 줍니다. 크게 한 바퀴 베어 {sweep}를 주고, 그 자리에 반지름 {tailN}의 얼음 꼬리가 {tailSec} 남아 {tickSec}마다 {tail}를 줍니다.',
    vals: { leapN: 10, landN: 9, land: 4, starN: 8, starRN: 3.5, star: 1.3, sweep: 3.6, tailN: 9, tailSec: 3, tickSec: 0.5, tail: 0.3 },
    ability: {
      cooldown: 30, mana: 40, lock: 1.1, ai: { range: 12, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'leap', distance: 10, time: 0.5, invuln: true, vfx: 'cometRide', land: [{ k: 'circle', at: 'self', radius: 9, hit: hit(4, 'cold', 'heavy', { stun: 50, knock: 2, status: [st('chill', 4)] }), vfx: 'cometLand' }] }] },
          { at: 0.6, do: [{ k: 'strike', target: 'self', count: 8, radius: 3.5, spread: 8, delay: 0.35, interval: 0.1, hit: hit(1.3, 'cold', 'area'), vfx: 'fallingStar' }] },
          { at: 1, do: [
            { k: 'arc', range: 12, angleDeg: 360, hit: hit(3.6, 'cold', 'area', { knock: 2 }), vfx: 'cometSweep' },
            { k: 'zone', id: 'ult_t14_tail', at: 'self', radius: 9, duration: 3, tick: 0.5, hit: hit(0.3, 'cold', 'area'), vfx: 'frost' },
          ] },
        ],
      }],
    },
    flavor: '소원은 짧게 비세요. 금방 도착합니다.',
    roblox: '서버 도약(이동 예외 0.5초) + 원 1 + 지연 원 8 + 전방위 호 1 + 장판 1. 양손검 H로 내려찍고 3타 회전 베기.',
  },
  {
    id: 'ULT_T14_2', name: '하늘 못질', pool: 'arena', classes: ['mace1h'], weight: 0, element: 'lightning',
    desc: '별 못을 겨누고 앞을 {tapN}번 두드려 매번 무기 피해의 {tap}를 줍니다. 별 {starN}개가 {starSec} 동안 둘레를 돌며 {tickSec}마다 {star}를 줍니다. 마지막 망치질에 조준한 곳으로 북극성이 박혀 반지름 {nailN}에 {nail}를, 가운데의 적 하나에게 {core}를 더 줍니다.',
    vals: { tapN: 3, tap: 2.2, starN: 3, starSec: 4.8, tickSec: 0.6, star: 0.25, nailN: 5, nail: 4, core: 8 },
    ability: {
      cooldown: 30, mana: 38, lock: 1, ai: { range: 7, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'orbit', id: 'ult_t14_stars', count: 3, radius: 4.5, speed: 3, size: 1.2, hitEvery: 0.6, duration: 4.8, hit: hit(0.25, 'lightning', 'area'), vfx: 'star' }] },
          { at: 0.1, do: [{ k: 'repeat', times: 3, interval: 0.25, do: [{ k: 'arc', range: 7, angleDeg: 100, hit: hit(2.2, 'lightning', 'basic', { stun: 25 }), vfx: 'starTap' }] }] },
          { at: 0.85, do: [
            { k: 'circle', at: 'aim', radius: 5, delay: 0.5, hit: hit(4, 'lightning', 'area', { stun: 60 }), vfx: 'starNail' },
            { k: 'circle', at: 'aim', radius: 5, delay: 0.5, max: 1, hit: hit(8, 'lightning', 'heavy', { stun: 60 }), vfx: 'starNail' },
          ] },
        ],
      }],
    },
    flavor: '하늘이 자꾸 흘러내려 못을 하나 박았습니다. 덜렁거리는 못이었습니다.',
    roblox: '서버 궤도 원 3(0.6초 틱 8회) + 호 3 + 지연 원 2. A·B·A(배속 2.4) 뒤 H. 조준점은 서버가 공용 최대 거리로 자른다.',
  },
  /* ── T15 연금술 비밀 요새 ── */
  {
    id: 'ULT_T15_1', name: '마지막 한 방울', pool: 'arena', classes: ['axe1h'], weight: 0, element: 'poison',
    desc: '시약을 바꿔 바르며 네 번 찍어 매번 무기 피해의 {chop}를 주고 차례로 화상·한기·감전·중독 {venomN}중첩을 겁니다. 이어 조준한 곳에 플라스크가 깨져 반지름 {flaskN}에 독 {flask}를 주고, 마지막 한 방울이 화염·냉기·번개 가운데 하나로 반응해 가운데의 적 하나에게 {drop}를 더 줍니다.',
    vals: { chop: 2.4, venomN: 3, flaskN: 5, flask: 4.5, drop: 6.5 },
    ability: {
      cooldown: 30, mana: 36, lock: 1.2, ai: { range: 7, minEnemies: 1 },
      effects: [{
        k: 'seq', steps: [
          { at: 0.1, do: [{ k: 'arc', range: 7, angleDeg: 110, hit: hit(2.4, 'fire', 'basic', { status: [st('burn', 3)] }), vfx: 'chopFire' }] },
          { at: 0.35, do: [{ k: 'arc', range: 7, angleDeg: 110, hit: hit(2.4, 'cold', 'basic', { status: [st('chill', 4)] }), vfx: 'chopFrost' }] },
          { at: 0.6, do: [{ k: 'arc', range: 7, angleDeg: 110, hit: hit(2.4, 'lightning', 'basic', { status: [stacks('shock', 4, 1)] }), vfx: 'chopBolt' }] },
          { at: 0.85, do: [{ k: 'arc', range: 7, angleDeg: 110, hit: hit(2.4, 'poison', 'basic', { status: [stacks('poison', 6, 3)] }), vfx: 'chopPoison' }] },
          { at: 1.15, do: [
            { k: 'circle', at: 'aim', radius: 5, hit: hit(4.5, 'poison', 'area', { stun: 40 }), vfx: 'flaskBurst' },
            { k: 'random', pick: 1, from: [
              { k: 'circle', at: 'aim', radius: 5, max: 1, hit: hit(6.5, 'fire', 'heavy'), vfx: 'fire_burst' },
              { k: 'circle', at: 'aim', radius: 5, max: 1, hit: hit(6.5, 'cold', 'heavy'), vfx: 'frost_burst' },
              { k: 'circle', at: 'aim', radius: 5, max: 1, hit: hit(6.5, 'lightning', 'heavy'), vfx: 'storm_bolt' },
            ] },
          ] },
        ],
      }],
    },
    flavor: '레시피에는 “여기서 멈출 것”이라고 적혀 있었습니다. 글씨가 번져 잘 안 보였습니다.',
    roblox: '서버 호 4 + 원 2. 원소 선택은 서버 난수. 한손도끼 A·B·A·B(배속 2.4) 뒤 H로 던지기, 날 색은 클라이언트가 바꾼다.',
  },
  {
    id: 'ULT_T15_2', name: '큰 절구', pool: 'arena', classes: ['mace2h'], weight: 0, element: 'poison',
    desc: '{spinSec} 동안 걸으며 막자를 돌려 반지름 {spinN}의 적을 끌어모으고 {tickSec}마다 무기 피해의 {grind}를 줍니다. 이어 내리쳐 반지름 {slamN}에 독 {slam}를 주고, 그 자리에 반지름 {brewN}의 약탕이 {brewSec} 남아 {brewTickSec}마다 적에게 독 {brew}를 주고 안의 아군 생명력을 {heal} 회복합니다.',
    vals: { spinSec: 2.4, spinN: 8, tickSec: 0.3, grind: 0.65, slamN: 11, slam: 4.4, brewN: 8, brewSec: 6, brewTickSec: 0.5, brew: 0.2, heal: 0.008 },
    ability: {
      cooldown: 30, mana: 42, lock: 0, ai: { range: 9, minEnemies: 4 },
      effects: [{
        k: 'seq', steps: [
          { at: 0, do: [{ k: 'spin', duration: 2.4, tick: 0.3, radius: 8, moveMul: 0.6, pull: 3, hit: hit(0.65, 'physical', 'whirl', { stun: 6 }), vfx: 'grind' }] },
          { at: 2.7, do: [
            { k: 'circle', at: 'self', radius: 11, hit: hit(4.4, 'poison', 'heavy', { stun: 60, knock: 2 }), vfx: 'smashBig' },
            { k: 'zone', id: 'ult_t15_brew', at: 'self', radius: 8, duration: 6, tick: 0.5, hit: hit(0.2, 'poison', 'area'), healPct: 0.008, vfx: 'brew' },
          ] },
        ],
      }],
    },
    flavor: '곱게 간 세상은 물에 잘 녹습니다. 하루 세 번, 식후에.',
    roblox: '서버 원 0.3초 틱 8회 + 원 1 + 장판 1(0.5초 틱 12회). 애니메이션 Whirlwind 뒤 H.',
  },
];
