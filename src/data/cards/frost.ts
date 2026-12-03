// 서리 계열 카드 13장. 멈추고(한기·빙결) 부순다(파쇄). 4번째 값부터는 장신구의 계열 등급 몫이다(성장은 6번째부터).
import type { CardDef } from '@/core/contracts';

export const FROST_CARDS: CardDef[] = [
  /* ── 기술 ── */
  {
    id: 'C_FROST_POND', school: 'frost', kind: 'skill', name: '살얼음 연못', maxRank: 3, weight: 10,
    desc: '조준한 자리에 반경 {rangeN}스터드의 연못을 만듭니다. {durSec} 동안 {tickSec}마다 무기 피해의 {tick} 냉기 피해와 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 끝나는 순간 연못이 깨지며 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다.',
    vals: { rangeN: [6, 6.5, 7, 7.4, 7.7], durSec: 2, tickSec: 0.5, tick: [0.23, 0.31, 0.39, 0.44, 0.5], stackN: 1, chillSec: 3, slow: 0.35, dmg: [2.81, 3.59, 4.52, 5.15, 5.85], freezeSec: [1.2, 1.4, 1.6, 1.74, 1.88] },
    ability: {
      cooldown: [8.5, 8, 7.5, 7.2, 6.8], mana: 20, lock: 0.25,
      effects: [
        { k: 'zone', id: 'frost_pond', at: 'aim', radius: [6, 6.5, 7, 7.4, 7.7], duration: 2, tick: 0.5, hit: { mul: [0.23, 0.31, 0.39, 0.44, 0.5], element: 'cold', tags: ['skill', 'area'], status: [{ id: 'chill', duration: 3, power: 0.35, stacks: 1 }] }, fixed: true, onEnd: [{ k: 'circle', at: 'target', radius: [6, 6.5, 7, 7.4, 7.7], hit: { mul: [2.81, 3.59, 4.52, 5.15, 5.85], element: 'cold', tags: ['skill', 'area'], status: [{ id: 'freeze', duration: [1.2, 1.4, 1.6, 1.74, 1.88] }] }, vfx: 'frost_burst' }], vfx: 'frost_pond' },
      ],
      ai: { range: 16, minEnemies: 3 },
    },
    tags: ['기술', '장판', '빙결', '유인'], flavor: '밟지 마시오. 아니, 꼭 밟으시오.',
    roblox: '서버가 시전 순간 조준점을 고정하고 장판 1개(0.5초 주기 원 판정)와 그 장판이 끝나는 순간 원 판정 1회를 확정한다(지속 시간 능력치로 늘지 않음). 시전 모션은 H 앞 절반.',
  },
  {
    id: 'C_FROST_LANCE', school: 'frost', kind: 'skill', name: '고드름 창', maxRank: 3, weight: 10,
    desc: '적 {pierceN}명을 꿰뚫는 고드름을 던져 무기 피해의 {dmg} 냉기 피해와 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 얼어붙은 적을 꿰면 반경 {rangeN}스터드에 {shard} 피해의 파편이 튑니다({gapSec}마다 한 번).',
    vals: { pierceN: 12, dmg: [2.63, 3.48, 4.5, 5.18, 5.95], stackN: 2, chillSec: 4, slow: 0.3, rangeN: 4.5, shard: [0.9, 1.2, 1.5, 1.71, 1.92], gapSec: 0.15 },
    ability: {
      cooldown: [5, 4.8, 4.5, 4.3, 4.1], mana: 14, lock: 0.2,
      effects: [
        { k: 'shot', count: 1, speed: 46, radius: 1.1, life: 0.5, pierce: 12, aim: 'aim', hit: { mul: [2.63, 3.48, 4.5, 5.18, 5.95], element: 'cold', tags: ['skill', 'projectile'], status: [{ id: 'chill', duration: 4, power: 0.3, stacks: 2 }] }, vfx: 'frost_lance' },
      ],
      ai: { range: 18, minEnemies: 2 },
    },
    triggers: [
      { on: 'skillHit', cooldown: 0.15, if: [{ c: 'targetHas', status: 'freeze' }], do: [{ k: 'circle', at: 'target', radius: 4.5, hit: { mul: [0.9, 1.2, 1.5, 1.71, 1.92], element: 'cold', tags: ['proc', 'area'] }, vfx: 'frost_shard' }] },
    ],
    tags: ['기술', '관통', '파쇄', '일렬'], flavor: '처마 밑에서 겨우내 벼린 창입니다.',
    roblox: '투사체 1개를 서버 선분 스윕으로 판정하고 맞은 적의 빙결 여부로 파편 원 판정을 더한다. 던지기 모션은 B 1타 재사용.',
  },
  /* ── 자동·반응 ── */
  {
    id: 'C_FROST_STANCE', school: 'frost', kind: 'auto', name: '발밑 서리', maxRank: 3, weight: 10,
    desc: '제자리에서 적을 맞히며 {everySec} 버틸 때마다 반경 {rangeN}스터드 안의 적 {maxN}명까지 무기 피해의 {dmg} 냉기 피해와 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 마지막 적중에서 {hitSec}가 지나면 멈춥니다.',
    vals: { everySec: 2.4, hitSec: 1.2, rangeN: [7, 7.5, 8, 8.4, 8.7], maxN: 10, dmg: [0.65, 0.85, 1.2, 1.45, 1.69], stackN: 2, chillSec: 4, slow: 0.3 },
    triggers: [
      { on: 'still', every: 2.4, if: [{ c: 'recentHit', within: 1.2 }], do: [{ k: 'circle', at: 'self', radius: [7, 7.5, 8, 8.4, 8.7], max: 10, hit: { mul: [0.65, 0.85, 1.2, 1.45, 1.69], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 4, power: 0.3, stacks: 2 }] }, vfx: 'frost_ring' }] },
    ],
    tags: ['기본', '제자리', '한기'], flavor: '오래 버틴 사람 곁이 먼저 겨울이 됩니다.',
    roblox: '서버가 이동 입력(Humanoid.MoveDirection)이 없고 구르기·돌진 구간이 아닌 시간을 잰다. 공격 전진과 바람·관성에 밀린 거리는 보지 않는다. 2.4초마다 최근 1.2초 안의 적중을 확인하고 원 판정 1회. 추가 모션 없음.',
  },
  {
    id: 'C_FROST_GLASS', school: 'frost', kind: 'auto', name: '유리 과육', maxRank: 3, weight: 9,
    desc: '얼어붙은 적이 쓰러지면 유리처럼 깨져 반경 {rangeN}스터드에 무기 피해의 {dmg} 냉기 피해와 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 이 폭발은 {chainN}번까지 이어지고 {gapSec}마다 한 번 시작됩니다.',
    vals: { rangeN: [5.5, 6, 6.5, 6.9, 7.2], dmg: [0.8, 1.1, 1.5, 1.78, 2.06], stackN: 1, chillSec: 3, slow: 0.3, chainN: [2, 3, 3, 3, 3], gapSec: 0.6 },
    triggers: [
      { on: 'kill', cooldown: 0.6, if: [{ c: 'targetHas', status: 'freeze' }], do: [{ k: 'explode', radius: [5.5, 6, 6.5, 6.9, 7.2], chain: [2, 3, 3, 3, 3], hit: { mul: [0.8, 1.1, 1.5, 1.78, 2.06], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'chill', duration: 3, power: 0.3, stacks: 1 }] }, vfx: 'frost_shatter' }] },
    ],
    tags: ['파쇄', '연쇄', '처치'], flavor: '쨍그랑. 그리고 아주 시원한 토마토 주스입니다.',
    roblox: '서버 처치 처리에서 빙결 여부를 확인해 원 판정(0.6초에 한 번 시작), 연쇄 깊이는 원인 ID로 3까지 제한. 파편과 얼음 과즙은 클라이언트 연출.',
  },
  {
    id: 'C_FROST_HUSK', school: 'frost', kind: 'auto', name: '얼음 겉껍질', maxRank: 3, weight: 9,
    desc: '피해를 받으면 최대 생명력의 {shield}만큼 보호막과 겉껍질을 {shieldSec} 동안 두릅니다({waitSec}마다 한 번). 그동안 강공격을 쓰면 겉껍질이 먼저 터져 반경 {rangeN}스터드 안의 적에게 무기 피해의 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다. 보호막이 먼저 깨지면 겉껍질도 부서지며 같은 범위의 적을 얼리기만 합니다.',
    vals: { shield: [0.08, 0.11, 0.14, 0.16, 0.18], shieldSec: 4, rangeN: 6, dmg: [1, 1.4, 1.9, 2.25, 2.6], freezeSec: [0.8, 1, 1.2, 1.34, 1.48], waitSec: [11, 10, 8, 7.5, 7] },
    triggers: [
      { on: 'hurt', cooldown: [11, 10, 8, 7.5, 7], do: [
        { k: 'shield', pctLife: [0.08, 0.11, 0.14, 0.16, 0.18], duration: 4 },
        { k: 'buff', buff: {
          id: 'frost_husk', name: '얼음 겉껍질', duration: 4,
          triggers: [
            { on: 'heavyUse', do: [{ k: 'consume', id: 'frost_husk', do: [{ k: 'circle', at: 'self', radius: 6, hit: { mul: [1, 1.4, 1.9, 2.25, 2.6], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: [0.8, 1, 1.2, 1.34, 1.48] }] }, vfx: 'frost_burst' }] }] },
            { on: 'shieldBreak', do: [{ k: 'consume', id: 'frost_husk', do: [{ k: 'status', at: 'self', radius: 6, apply: [{ id: 'freeze', duration: [0.8, 1, 1.2, 1.34, 1.48] }] }] }] },
          ],
        } },
      ] },
    ],
    tags: ['생존', '강공격', '빙결'], flavor: '물린 건 나인데 얼어붙은 건 저쪽입니다.',
    roblox: '서버 피격 확정 뒤 보호막과 4초 강화를 두고, 강공격 승인 시각에 원 판정 1회(그 순간 강화를 지운다). 보호막이 먼저 깨지면 둘레에 빙결만 건다. 같은 강공격의 첫 타가 언 적을 깬다. 모션은 React 위에 이펙트, 터질 때 H.',
  },
  /* ── 변형 ── */
  {
    id: 'C_FROST_COMBO', school: 'frost', kind: 'boon', name: '시린 마무리', maxRank: 3, weight: 12,
    desc: '기본 공격이 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 연속기의 마지막 타를 휘두르면 앞쪽 {rangeN}스터드, {angleN}도로 서릿바람을 내보내 적 {maxN}명까지 무기 피해의 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다.',
    vals: { stackN: 1, chillSec: 3, slow: 0.2, rangeN: [9, 10, 11, 11.5, 12], angleN: 70, maxN: 8, dmg: [0.55, 0.75, 1, 1.18, 1.35], freezeSec: [0.7, 0.85, 1, 1.11, 1.21] },
    moves: [{ move: 'basic', status: [{ id: 'chill', duration: 3, power: 0.2, stacks: 1 }], onFinisher: [{ k: 'arc', range: [9, 10, 11, 11.5, 12], angleDeg: 70, max: 8, hit: { mul: [0.55, 0.75, 1, 1.18, 1.35], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: [0.7, 0.85, 1, 1.11, 1.21] }] }, vfx: 'frost_gust' }] }],
    tags: ['기본', '마무리', '빙결'], flavor: '끝까지 휘두른 사람만 겨울을 부릅니다.',
    roblox: '서버가 확정한 마지막 타의 타격 시각에 부채꼴 판정 1회를 더한다. 무기 그래프 A/B의 마지막 타 모션 그대로.',
  },
  {
    id: 'C_FROST_BREAK', school: 'frost', kind: 'boon', name: '깨는 맛', maxRank: 3, weight: 12,
    desc: '강공격으로 얼어붙은 적을 때리면 반경 {rangeN}스터드에 무기 피해의 {dmg} 냉기 피해를 주고 {knockN}스터드 밀어내며, 강공격 재사용이 {cutSec} 줄어듭니다({gapSec}마다 한 번). 취약한 적은 얼지 않아도 부술 수 있어 같은 범위에 {soft} 냉기 피해를 줍니다({softSec}마다 한 번).',
    vals: { rangeN: [5, 5.5, 6, 6.4, 6.7], dmg: [1.3, 1.8, 2.4, 2.8, 3.2], knockN: 3, cutSec: [0.6, 0.8, 1, 1.14, 1.28], gapSec: 0.3, soft: [0.65, 0.9, 1.2, 1.41, 1.62], softSec: 1 },
    triggers: [
      { on: 'heavyHit', cooldown: 0.3, if: [{ c: 'targetHas', status: 'freeze' }], do: [
        { k: 'circle', at: 'target', radius: [5, 5.5, 6, 6.4, 6.7], hit: { mul: [1.3, 1.8, 2.4, 2.8, 3.2], element: 'cold', tags: ['proc', 'area'], knock: 3 }, vfx: 'frost_shatter' },
        { k: 'cooldown', which: 'heavy', seconds: [0.6, 0.8, 1, 1.14, 1.28] },
      ] },
      { on: 'heavyHit', cooldown: 1, if: [{ c: 'targetHas', status: 'weak' }], do: [{ k: 'circle', at: 'target', radius: [5, 5.5, 6, 6.4, 6.7], hit: { mul: [0.65, 0.9, 1.2, 1.41, 1.62], element: 'cold', tags: ['proc', 'area'] }, vfx: 'frost_shatter' }] },
    ],
    tags: ['강공격', '파쇄'], flavor: '언 토마토는 칼보다 망치를 무서워합니다.',
    roblox: '서버 강공격 명중 처리에서 빙결 여부를 보고 원 판정 1회를 더하고 재사용 종료 시각을 당긴다. 모션 H.',
  },
  {
    id: 'C_FROST_BLIZZARD', school: 'frost', kind: 'boon', name: '눈보라 돌기', maxRank: 3, weight: 9,
    desc: '휠윈드가 한기 {stackN}중첩({chillSec}, 둔화 {slow})을 줍니다. 휠윈드로 {hitN}번 맞힐 때마다 반경 {rangeN}스터드에 무기 피해의 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다({gapSec}마다 한 번).',
    vals: { stackN: 1, chillSec: 3, slow: 0.25, hitN: [9, 8, 7, 6, 6], rangeN: [5.5, 6, 6.5, 6.9, 7.2], dmg: [0.6, 0.75, 1, 1.19, 1.38], freezeSec: [0.6, 0.7, 0.8, 0.87, 0.94], gapSec: 1.5 },
    moves: [{ move: 'whirl', status: [{ id: 'chill', duration: 3, power: 0.25, stacks: 1 }] }],
    triggers: [
      { on: 'whirlHit', nth: [9, 8, 7, 6, 6], cooldown: 1.5, do: [{ k: 'circle', at: 'self', radius: [5.5, 6, 6.5, 6.9, 7.2], hit: { mul: [0.6, 0.75, 1, 1.19, 1.38], element: 'cold', tags: ['proc', 'area'], status: [{ id: 'freeze', duration: [0.6, 0.7, 0.8, 0.87, 0.94] }] }, vfx: 'frost_ring' }] },
    ],
    tags: ['휠윈드', '빙결', '유인'], flavor: '한 바퀴에 첫눈, 세 바퀴에 폭설입니다.',
    roblox: '서버가 휠윈드 명중 수를 세어 채우면 원 판정 1회. 모션 Whirlwind.',
  },
  {
    id: 'C_FROST_MOLT', school: 'frost', kind: 'boon', name: '얼음 허물', maxRank: 3, weight: 10,
    desc: '구르기를 시작한 자리에 얼음 허물이 남습니다. {delaySec} 뒤 터져 반경 {rangeN}스터드에 무기 피해의 {dmg} 냉기 피해를 주고 {freezeSec} 동안 얼립니다({gapSec}마다 한 번).',
    vals: { delaySec: 0.9, rangeN: [5.5, 6, 6.5, 6.9, 7.2], dmg: [0.72, 0.96, 1.36, 1.64, 1.92], freezeSec: [1, 1.2, 1.4, 1.54, 1.68], gapSec: 1.8 },
    triggers: [
      { on: 'evade', cooldown: 1.8, do: [{ k: 'circle', at: 'self', radius: [5.5, 6, 6.5, 6.9, 7.2], delay: 0.9, hit: { mul: [0.72, 0.96, 1.36, 1.64, 1.92], element: 'cold', tags: ['proc', 'area', 'evade'], status: [{ id: 'freeze', duration: [1, 1.2, 1.4, 1.54, 1.68] }] }, vfx: 'frost_husk' }] },
    ],
    tags: ['구르기', '빙결', '유인'], flavor: '달아난 게 아닙니다. 두고 온 것입니다.',
    roblox: '서버가 구르기 승인 시 시작 좌표를 저장하고 0.9초 뒤 원 판정 1회(1.8초에 한 번). 허물 모형은 클라이언트 연출, 모션 Dodge.',
  },
  {
    id: 'C_FROST_WINTER', school: 'frost', kind: 'boon', name: '한겨울 숨', maxRank: 3, weight: 12, minWave: 4,
    desc: '궁극을 쓰면 반경 {rangeN}스터드 안의 적을 {freezeSec} 동안 얼립니다. 얼어붙은 적을 처치하면 궁극 재사용이 {cutSec} 줄고 기력을 {manaN} 얻습니다({gapSec}마다 한 번).',
    vals: { rangeN: [12, 13, 14, 14.5, 15], freezeSec: [1.6, 1.9, 2.2, 2.4, 2.6], cutSec: [0.5, 0.7, 0.9, 1.04, 1.18], manaN: [2, 3, 4, 4, 5], gapSec: 0.4 },
    triggers: [
      { on: 'ultimateUse', do: [{ k: 'status', at: 'self', radius: [12, 13, 14, 14.5, 15], apply: [{ id: 'freeze', duration: [1.6, 1.9, 2.2, 2.4, 2.6] }] }] },
      { on: 'kill', cooldown: 0.4, if: [{ c: 'targetHas', status: 'freeze' }], do: [{ k: 'cooldown', which: 'ultimate', seconds: [0.5, 0.7, 0.9, 1.04, 1.18] }, { k: 'mana', amount: [2, 3, 4, 4, 5] }] },
    ],
    tags: ['궁극', '빙결', '기력'], flavor: '성 전체가 숨을 참습니다.',
    roblox: '궁극 승인 시 서버 원 범위에 빙결을 걸고, 처치 처리에서 재사용 종료 시각과 기력을 갱신한다. 궁극 모션 그대로.',
  },
  /* ── 성장 ── */
  {
    id: 'C_FROST_WHET', school: 'frost', kind: 'growth', name: '첫서리', maxRank: 5, weight: 10,
    desc: '냉기 피해가 {cold} 곱으로 늘어납니다. 한기에 걸린 적이 쓰러지면 기력을 {manaN} 얻습니다({gapSec}마다 한 번).', vals: { cold: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38], manaN: 1, gapSec: 0.5 },
    mods: [{ stat: 'coldDmg', kind: 'more', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.34, 0.38] }],
    triggers: [{ on: 'kill', cooldown: 0.5, if: [{ c: 'targetHas', status: 'chill' }], do: [{ k: 'mana', amount: 1 }] }],
    tags: ['능력치', '냉기', '기력'], flavor: '서리 맞은 무가 달고, 서리 맞은 날이 답니다.',
    roblox: '서버 피해 식의 냉기 피해에 곱하고 한기 대상 처치에 기력을 준다. 모션 없음.',
  },
  {
    id: 'C_FROST_LONG', school: 'frost', kind: 'growth', name: '긴 겨울', maxRank: 5, weight: 10,
    desc: '장판·궤도·소환물·보호막·상태 이상의 지속 시간이 {dur}, 효과 범위가 {area} 늘어납니다.', vals: { dur: [0.08, 0.16, 0.24, 0.32, 0.4, 0.46, 0.52], area: [0.03, 0.06, 0.09, 0.12, 0.15, 0.175, 0.2] },
    mods: [{ stat: 'duration', kind: 'inc', value: [0.08, 0.16, 0.24, 0.32, 0.4, 0.46, 0.52] }, { stat: 'area', kind: 'inc', value: [0.03, 0.06, 0.09, 0.12, 0.15, 0.175, 0.2] }],
    tags: ['능력치', '지속', '범위'], flavor: '봄은 늦잠을 잡니다.',
    roblox: '서버가 장판·궤도·소환·보호막·상태 이상 지속과 판정 반경에 배율을 곱한다. 모션 변화 없음.',
  },
  {
    id: 'C_FROST_COAT', school: 'frost', kind: 'growth', name: '서리옷', maxRank: 5, weight: 8,
    desc: '방어도가 {armor}, 보호막 양이 {shield} 늘어납니다.', vals: { armor: [0.08, 0.16, 0.24, 0.32, 0.4, 0.46, 0.52], shield: [0.06, 0.12, 0.18, 0.24, 0.3, 0.345, 0.39] },
    mods: [{ stat: 'armorPct', kind: 'inc', value: [0.08, 0.16, 0.24, 0.32, 0.4, 0.46, 0.52] }, { stat: 'shieldPower', kind: 'inc', value: [0.06, 0.12, 0.18, 0.24, 0.3, 0.345, 0.39] }],
    tags: ['능력치', '방어', '보호막'], flavor: '춥지만 잘 안 찢어집니다.',
    roblox: '서버 방어 계산과 보호막 생성량에 반영한다. 모션 변화 없음.',
  },
];
