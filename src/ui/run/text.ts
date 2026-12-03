// 판 화면에만 쓰는 문구. 공통 문구는 data/labels.ts의 LABELS를 쓰고, 거기에 없는 것만 여기에 둔다.
import type { Element } from '@/core/contracts';

export const ELEMENT_NAME: Readonly<Record<Element, string>> = { physical: '물리', fire: '화염', cold: '냉기', lightning: '번개', poison: '독' };

export const RUN_TEXT = {
  hud: {
    player: '내 상태', life: '생명력', mana: '기력', shield: '보호막', xp: '경험치', statuses: '걸린 효과', more: '외 {n}개', stacks: '{n}중첩',
    wave: '웨이브', remaining: '남은 토마토', time: '시간', gold: '골드', bandGold: '구간 골드 {gold}', bandGoldTip: '보스를 잡으면 들어옵니다. 그 전에 쓰러지면 잃습니다.',
    card: '카드 게이지', cardFull: '카드를 고를 수 있습니다', harvest: '수확 게이지', harvestNext: '{n}% 더 채우면 {name}', harvestTop: '가장 좋은 상자입니다',
    allies: '동료', allyDown: '쓰러짐 {sec}초', allyRaise: '일으키는 중', allyOut: '이번 구간은 쉽니다', resonance: '공명', resonanceTip: '{school} {n}장 · 다음 공명까지 {left}장', resonanceDone: '{school} {n}장 · 공명을 모두 열었습니다',
    bossPhase: '{n}국면 · {name}', weapon: '든 무기', weaponLevel: 'Lv {a}/{b}', weaponMax: '최대 레벨', weaponXp: '무기 경험치 {pct}', set: '{n}벌',
  },
  slot: {
    basic: '기본 공격', basicDesc: '{n}연속기. 맞힐 때마다 기력이 찹니다. 누르고 있으면 이어서 벱니다.', heavy: '강공격', whirl: '휠윈드', whirlDesc: '누르는 동안 돌며 벱니다. 판정마다 기력 {mana}를 씁니다.', whirlStart: '기력 {n} 이상에서 시작합니다',
    evade: '구르기', evadeDesc: '짧게 구르며 맞지 않습니다. 맞기 직전에 구르면 완벽 구르기입니다.', charges: '충전 {a}/{b}', skill: '전장 기술', ultimate: '궁극', swap: '무기 교체', swapDesc: '다른 무기 세트로 바꿉니다. 재사용은 두 세트가 함께 씁니다.', potion: '물약 {n}',
    cooldown: '재사용 {sec}초', cost: '기력 {n}', labOff: '실험실에서 꺼 두었습니다', down: '쓰러져 있습니다', noUltimate: '이 무기에는 궁극이 없습니다', upkeep: '유지 중', ready: '준비됨', potionGap: '물약은 {sec}초마다 한 병',
  },
  offer: {
    pick: '고르기', yourUltimate: '든 무기의 궁극: {name}', element: '대표 원소: {name}', firstCard: '이 길의 첫 카드', effectRank: '장신구로 효과 {n}등급', jewel: '장신구 +{n}',
    opens: '공명 열림: {name}', fusionOpen: '고르면 융합 "{name}"이(가) 열립니다', fusionNear: '융합 "{name}"까지 한 걸음({with})', fusionOf: '{a} + {b}', fireFrost: '화염 타격은 빙결을 깹니다',
    freeReroll: '무료 다시 뽑기', rerollTip: '세 장을 새로 뽑습니다.', skipTip: '카드를 받지 않고 생명력을 회복합니다.', school: '{school} {n}장', schoolGo: '{school} {a}장 → {b}장', more: '▼ 더 있음',
    fusionChip: '융합 한 걸음', details: '자세히: 가리키거나 길게 누르기',
  },
  checkpoint: {
    band: '이번 구간', harvest: '수확 게이지 {pct}', chest: '보스와 {name}에서 나온 것', nothing: '새로 들어온 것이 없습니다', unknown: '이번 구간을 처음부터 보지 못해 셈하지 않았습니다. 얻은 것은 가방에 있습니다.', gold: '골드 {n}', next: '다음 구간', nextBoss: '{wave}웨이브 보스: {name}', level: '구간 레벨 {n}',
    deeper: '깊을수록 장비 레벨이 오르고 룬이 귀해집니다.', uniques: '전용 무기', set: '전용 세트', firstHint: '처음이라면 한 번 돌아가 장비를 정리해 보세요.', potions: '물약 {n}병',
  },
  down: { waitingHint: '동료가 다가와 일으켜 줍니다.', progress: '일으키는 중', seedHint: '판마다 한 번. 주변 적을 밀어내며 일어납니다.', firstFree: '첫 판은 씨앗 없이 한 번 일어납니다.', freeUsed: '첫 판의 무료 부활을 썼습니다', seedKept: '부활 씨앗은 쓰지 않았습니다.' },
  pause: {
    tabs: { cards: '카드', stats: '능력치', gear: '장비' }, noCards: '아직 고른 카드가 없습니다', count: '{n}장', resonance: '공명', resonanceOn: '열림', resonanceNext: '{n}장에 열림', set: '{n}벌 무기', help: '도움말', settings: '설정',
    arena: '{arena} {rank} · {wave}웨이브', time: '{time} 지남', kills: '처치 {n}',
  },
  result: {
    rank: '{rank} 등급', excluded: '실험실 설정(다치지 않음·배속)을 쓴 판이라 기록과 업적에 남지 않습니다.', share: '내 피해 몫', nothing: '이번 판에 남긴 것이 없습니다', achievements: '새 품삯', gains: '얻은 것', growth: '성장', record: '기록',
    potions: '물약', first: '첫 기록', bestBefore: '이전 최고 {n}웨이브', wanted: '부활 희망을 남겼습니다',
    lobbyFirst: '로비에서 장비를 끼고 동료와 다음 전장을 고릅니다.',
  },
  moment: { weaponUp: '무기 레벨 {a} → {b}', damage: '기본 피해 +{pct}', ultimateOpen: '궁극이 열렸습니다', useNow: '지금 써 보세요', toUltimate: '궁극까지 {n}레벨' },
} as const;
