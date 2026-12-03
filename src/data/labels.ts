// 화면 공통 문구와 실험실 항목·기록 항목의 설명. {이름} 자리는 화면이 채운다.
import type { HitTag, LabFlags, RunPhase, StatusId } from '@/core/contracts';

export const LABELS = {
  game: { title: '토마토 스플래터', tagline: '베고, 터뜨리고, 더 깊이.', press: '아무 키나 누르세요', version: '웹 시험판', credit: '글꼴 Galmuri(OFL). 그림과 소리는 모두 코드로 만들었습니다.' },
  title: { continue: '이어 하기', newGame: '새로 시작', settings: '설정', import: '저장 불러오기', quit: '끝내기', eraseAsk: '지금 저장을 지우고 새로 시작할까요? 되돌릴 수 없습니다.' },
  create: { heading: '누가 장화를 신을까요?', name: '이름', nameHint: '1~8자', namePool: ['새싹', '한 이랑', '붉은 장화', '풋내기', '늦서리', '달구지', '빈 바구니', '첫 수확'], skin: '피부', hair: '머리', hairColor: '머리색', top: '윗옷', bottom: '아래옷', random: '아무렇게나', start: '장화를 신는다', badName: '이름을 1~8자로 적어 주세요.' },
  common: { ok: '확인', cancel: '취소', close: '닫기', back: '뒤로', yes: '네', no: '아니요', on: '켬', off: '끔', all: '모두', none: '없음', locked: '잠김', empty: '비어 있습니다', level: '레벨', gold: '골드', wave: '웨이브', new: '새것', max: '최대', sec: '초', min: '분', hour: '시간', hold: '길게 누르기', skip: '건너뛰기', next: '다음', sample: '견본' },
  loading: { heading: '{arena}(으)로 가는 중', ready: '준비 끝' },
  run: {
    wave: '{n}웨이브', bossSoon: '보스까지 {n}', remaining: '남은 토마토 {n}', cleared: '웨이브 끝', boss: '{name}', bossTitle: '{title}', phase: '{name}', cardReady: '카드를 고르세요', harvest: '수확 게이지', bandGold: '구간 골드', schoolPick: '{school}의 길',
    paused: '일시정지', resume: '계속하기', quitAsk: '여기서 나가면 이 구간의 수확 게이지와 구간 골드를 잃습니다. 주운 전리품은 남습니다.', quit: '나가기', noMana: '기력이 모자랍니다', noPotion: '물약이 없습니다', fullLife: '이미 가득 찼습니다', cooling: '아직 쓸 수 없습니다', ultLocked: '무기 레벨 {level}에 열립니다', noSkill: '전장 기술 카드가 없습니다', noSecond: '두 번째 무기가 없습니다', bagFull: '가방이 가득 찼습니다. 바닥에 남겨 둡니다', groundFull: '바닥이 가득 차 정산 묶음에 담았습니다', beltRefill: '물약 {n}병을 벨트에 채웠습니다', idle: '직접 싸워야 전리품을 다 받습니다',
    allyDown: '{name} 쓰러짐', raise: '일으키기', raised: '{name} 일어남', golden: '황금 토마토가 나타났습니다', goldenGone: '황금 토마토가 달아났습니다', prism: '알록달록이! 자주 때리세요', prismStep: '알록달록이 보상 {n}', short: '이 전장의 전용 장비는 레벨 {level}부터 받습니다',
  },
  cards: { heading: '카드를 한 장 고르세요', firstHeading: '이번 판의 길을 고르세요', reroll: '다시 뽑기 {n}', noReroll: '다시 뽑기 없음', skip: '건너뛰고 생명력 회복', rank: '{n}등급', isNew: '새 카드', rankUp: '등급 오름', fusion: '융합', resonance: '{school} 공명 {n}', resonanceNext: '{n}장 더 모으면 공명', kind: { skill: '기술', auto: '반응', boon: '변형', growth: '성장', fusion: '융합' }, replaceSkill: '지금 기술 "{name}"을 대신합니다' },
  checkpoint: { heading: '{wave}웨이브를 지났습니다', chest: '{name}', open: '상자 열기', goOn: '더 깊이', goOnHint: '다음 보스 전에 쓰러지면 다음 구간의 게이지와 구간 골드를 잃습니다.', withdraw: '돌아간다', withdrawHint: '얻은 것을 모두 가지고 돌아갑니다.', nextBand: '다음 구간에서 나오는 것', bandMul: '처치 {kills} · 걸린 시간 {time}', secured: '들어온 골드 {gold}' },
  down: { heading: '쓰러졌습니다', seed: '부활 씨앗 쓰기', seedLeft: '남은 씨앗 {n}', seedUsed: '이 판에서는 이미 썼습니다', noSeed: '부활 씨앗이 없습니다', free: '그냥 일어나기', giveUp: '여기까지', want: '한 번 더 일어나고 싶다', wantHint: '누르면 마음만 기록합니다. 결제는 없습니다.', wanted: '기록했습니다. 고맙습니다.', waiting: '동료를 기다리는 중 {sec}초', lost: '잃은 것: 이 구간 게이지 {harvest}, 구간 골드 {gold}', kept: '가져가는 것: 전리품 {n}개' },
  result: { heading: { withdraw: '무사히 돌아왔습니다', dead: '쓰러졌습니다', quit: '돌아왔습니다' }, best: '새 기록', reached: '{arena} {wave}웨이브', time: '시간', kills: '처치', damage: '준 피해', taken: '받은 피해', damageBy: '무엇으로 잡았나', weapon: '무기', items: '전리품', cards: '고른 카드', levelUp: '레벨 {a} → {b}', weaponUp: '무기 레벨 {a} → {b}', ultOpen: '궁극 "{name}"이 열렸습니다', rate: '이번 판은 어땠나요?', rateHint: '별은 실험실 기록에만 남습니다.', again: '한 판 더', lobby: '로비로', nearBest: '기록까지 {n}웨이브', nextGoal: '다음 목표' },
  portal: { heading: '{name}', candidates: '후보 전장', locked: '레벨 {level}부터', join: '모집 참가', leave: '나가기', go: '바로 출발', left: '{sec}초 뒤 출발', vote: '투표', voted: '투표함', outcome: '{arena}(으)로 갑니다', tie: '동률! 무작위로 정합니다', refresh: '{time} 뒤 후보가 섞입니다', best: '최고 {n}웨이브', never: '처음', rank: '등급', rankLocked: '{need}웨이브 보스와 레벨 {level}이 필요합니다', startWave: '시작 웨이브', startHint: '떠나기 전에 카드를 {n}번 고릅니다. 건너뛴 구간의 상자와 골드는 없습니다.', recommend: '권장 레벨 {level}', recommendAsk: '권장 레벨은 {level}입니다. 그래도 떠날까요?', featured: '오늘의 장터: 골드와 룬 +25%', uniques: '전용 무기', set: '전용 세트', rule: '전장 규칙', solo: '혼자 출발합니다', party: '{n}명이 출발합니다' },
  bag: { heading: '가방', stash: '보관함', equip: '끼기', unequip: '빼기', sell: '팔기', sellAsk: '{name}을(를) {gold}골드에 팔까요?', sellSocketAsk: '박힌 것도 함께 사라집니다. 팔까요?', sellJunk: '일반·매직 한꺼번에 팔기', sellJunkAsk: '{n}개를 {gold}골드에 팔까요? 잠근 것과 키운 무기는 남습니다.', lock: '잠금', unlock: '잠금 풀기', toStash: '보관함으로', fromStash: '가방으로', compare: '지금 낀 것과 비교', full: '자리가 없습니다', cannot: '{why}', needLevel: '레벨 {n} 필요', needStr: '힘 {n} 필요', needDex: '민첩 {n} 필요', twoHand: '양손 무기를 들면 방패를 뺍니다', set1: '무기 1벌', set2: '무기 2벌', sort: '정리', filter: '거르기', count: '{n} / {max}' },
  item: { ultimate: '궁극', ultLocked: '무기 레벨 {n}에 열림', weaponLevel: '무기 레벨 {a} / {b}', sockets: '소켓 {n}', emptySocket: '빈 소켓', onlyArena: '{arena} 전용', setPieces: '세트 {a} / {b}', price: '판매가 {gold}', training: '훈련 중', required: '필요' },
  altar: { heading: '룬 제단', tabs: { craft: '룬워드', socket: '소켓', combine: '합성' }, craft: '조립', craftAsk: '"{name}"(으)로 조립할까요? 재료 무기의 궁극은 사라지고 레벨 1부터 자랍니다.', crafted: '"{name}"이(가) 태어났습니다', missing: '모자란 룬: {runes}', order: '왼쪽부터 순서대로', needBase: '소켓 {n}칸인 일반 {cls}', put: '박기', out: '모두 빼기', outAsk: '{gold}골드로 {n}개를 모두 뺄까요? 뺀 룬과 보석은 부서집니다.', punch: '소켓 뚫기 {gold}골드', punchMax: '더 뚫을 수 없습니다', runeFirst: '룬워드가 되지 않는 순서입니다. 그래도 박을까요?', combine: '셋을 합치기 {gold}골드', noMore: '더 합칠 수 없습니다', poor: '골드가 모자랍니다', few: '셋이 있어야 합니다', locked: '룬워드에서는 뺄 수 없습니다' },
  merchant: { heading: '두엄 아재의 좌판', buy: '사기', sell: '팔기', carryMax: '{n}병까지만 가질 수 있습니다', beltHint: '전장에는 벨트 한 칸에 {n}병씩 들고 갑니다', bought: '{name} {n}병을 샀습니다', sold: '{gold}골드를 받았습니다', next: '레벨 {level}에 더 좋은 물약이 들어옵니다' },
  character: { heading: '캐릭터', points: '남은 점수 {n}', add: '1점', addMany: '5점', respec: '되돌리기', respecFree: '레벨 15까지 무료', respecCost: '{gold}골드', respecAsk: '능력치를 모두 되돌릴까요?', xp: '경험치 {a} / {b}', maxLevel: '가장 높은 레벨입니다' },
  codex: { heading: '도감', tabs: { enemies: '토마토', cards: '카드', uniques: '전장 고유', sets: '전장 세트', runewords: '룬워드', ultimates: '궁극', weapons: '완성한 무기' }, unknown: '아직 만나지 못했습니다', progress: '{a} / {b}', killed: '{n}마리', where: '나오는 곳: {arena} {from}웨이브부터. {from}~{to}웨이브에서 두 배', whereDeep: '나오는 곳: {arena} {from}웨이브부터' },
  leftover: { heading: '남은 전리품 정산', note: '가방에 넣지 못한 것입니다. 고르지 않은 것은 두고 갑니다.', toBag: '가방으로', toStash: '보관함으로', sell: '팔기', leaveAsk: '{n}개를 두고 갈까요? 다시 찾을 수 없습니다.', done: '정산 끝', left: '{sec}초 남음' },
  records: { heading: '기록', mine: '내 기록', board: '순위판', none: '아직 기록이 없습니다', gap: '앞 판 뒤 {time}', export: '기록 내보내기', party: '{n}명', solo: '혼자' },
  achievements: { heading: '품삯', claim: '받기', claimAll: '모두 받기', got: '받음', got2: '품삯을 받았습니다' },
  daily: { heading: '오늘의 새참', text: '부활 씨앗 {seeds} · 골드 {gold} · 생명 물약 {life} · 기력 물약 {mana}', noSeed: '씨앗이 세 알 이상이라 골드와 물약만 받습니다.', take: '잘 먹겠습니다' },
  settings: {
    heading: '설정', tabs: { sound: '소리', screen: '화면', play: '조작', data: '저장' }, master: '전체 소리', music: '음악', sfx: '효과음', shake: '화면 흔들림', flash: '번쩍임', damageNumbers: '피해 숫자', juiceAmount: '과즙 양', hitstop: '타격 멈춤', uiScale: '화면 글자 크기', showTutorial: '안내 보기', autoPickup: '자동 줍기', pickup: { all: '모두', magic: '매직부터', rare: '희귀부터' }, touch: '터치 단추', touchOpt: { auto: '알아서', on: '켬', off: '끔' }, keys: '키 바꾸기', pressKey: '새 키를 누르세요', conflict: '"{other}"와 겹칩니다', resetKeys: '기본 키로', lab: '실험실', fullscreen: '전체 화면', holdToAttack: '눌러서 이어 베기',
    exportSave: '저장 내보내기', importSave: '저장 불러오기', resetSave: '저장 지우기', resetAsk: '모든 진행을 지웁니다. 되돌릴 수 없습니다. 지울까요?', importBad: '읽을 수 없는 저장입니다', importOk: '저장을 불러왔습니다', repaired: '망가진 부분 {n}곳을 고쳤습니다',
  },
  help: {
    heading: '도움말',
    sections: [
      { title: '한 판', text: '전장에서 웨이브를 이어 갑니다. 열 웨이브마다 보스가 나오고, 잡으면 상자를 열고 계속할지 돌아갈지 고릅니다.' },
      { title: '전투', text: '기본 공격으로 기력을 벌고 강공격과 휠윈드로 씁니다. 바닥에 예고가 보이면 구르세요. 맞기 직전에 구르면 완벽 구르기입니다.' },
      { title: '카드', text: '처치로 게이지가 차면 세 장 가운데 하나를 고릅니다. 같은 계열 2·4·6장에서 공명이 열립니다. 카드는 판이 끝나면 사라집니다.' },
      { title: '카드 문구 읽기', text: '거리는 스터드로 적습니다. 1스터드는 캐릭터 몸의 반 폭이고, 걸으면 1초에 12스터드를 갑니다. "곱으로 늘어납니다"는 장비의 피해 증가와 더하지 않고 따로 곱한다는 뜻이라, 장비가 좋아져도 효과가 줄지 않습니다.' },
      { title: '무기와 궁극', text: '무기는 들고 싸우면 자랍니다. 최대 레벨이 되면 그 무기에 적힌 궁극이 열립니다. 다섯 레벨마다 캐릭터 레벨에 맞춰 한 번 더 익습니다. 무기를 두 벌 들고 번갈아 키우세요.' },
      { title: '전리품', text: '전장과 구간이 나오는 것을, 캐릭터 레벨이 받을 자격을 정합니다. 전용 무기와 세트는 정해진 구간부터 나오고 그 구간에서 두 배 잘 나옵니다.' },
      { title: '룬워드', text: '소켓이 뚫린 일반 무기에 룬을 정해진 순서로 박으면 새 무기가 됩니다. 레벨은 1부터입니다.' },
      { title: '쓰러지면', text: '주운 것은 남고 그 구간의 게이지와 구간 골드를 잃습니다. 동료가 있으면 일으켜 주고, 혼자면 부활 씨앗을 판마다 한 번 씁니다.' },
      { title: '훈련', text: '허수아비가 든 무기를 최대 레벨의 80%까지 키웁니다. 게임을 꺼도 8시간까지 절반 속도로 자랍니다.' },
    ],
  },
  error: { save: '저장하지 못했습니다. 저장 공간을 확인해 주세요.', loadBackup: '저장이 깨져 앞선 저장으로 되돌렸습니다.', generic: '문제가 생겼습니다. 다시 시도해 주세요.' },
} as const;

export const RUN_PHASE_LABEL: Record<RunPhase, string> = { intro: '입장', wave: '전투', clear: '정리', bossIntro: '보스 등장', boss: '보스', checkpoint: '갈림길', downed: '쓰러짐', dead: '쓰러짐', ended: '끝' };
/** 결과 화면 "무엇으로 잡았나" */
export const DAMAGE_TAG_LABEL: Record<HitTag | StatusId, string> = {
  basic: '기본 공격', heavy: '강공격', whirl: '휠윈드', skill: '전장 기술', ultimate: '궁극', summon: '소환물', evade: '구르기', area: '폭발', projectile: '투사체', proc: '카드·장비 효과',
  bleed: '과즙 흘림', burn: '화상', chill: '한기', freeze: '빙결', shock: '감전', poison: '중독', stun: '기절', weak: '취약', mark: '표식', root: '속박', fear: '공포',
};

/* ── 실험실 ── */

export interface LabItem { id: keyof LabFlags; name: string; kind: 'toggle' | 'range'; min?: number; max?: number; step?: number; unit?: 'pct' | 'x'; desc: string; /** 끄거나 바꿨을 때 실제로 달라지는 것 */ effect: string; /** 이 항목으로 답할 질문 */ ask: string; /** 판 도중에 바꿔도 되는지 */ live: boolean }
export const LAB_ITEMS: LabItem[] = [
  { id: 'cards', name: '카드', kind: 'toggle', desc: '전장 카드를 켜고 끕니다.', effect: '끄면 카드 게이지가 차지 않고 카드가 나오지 않습니다.', ask: '카드가 없어도 다음 판을 하고 싶은가?', live: false },
  { id: 'ultimates', name: '궁극', kind: 'toggle', desc: '무기 궁극을 켜고 끕니다.', effect: '끄면 다 자란 무기도 궁극을 쓰지 못합니다. 이름은 그대로 보입니다.', ask: '궁극이 무기를 고르는 이유인가?', live: true },
  { id: 'weaponLevels', name: '무기 레벨', kind: 'toggle', desc: '무기 경험치와 레벨 피해를 켜고 끕니다.', effect: '끄면 무기가 경험치를 받지 않고 레벨에 따른 피해가 빠집니다. 궁극은 열린 것으로 칩니다.', ask: '새 무기를 처음부터 키우는 일이 기대인가 부담인가?', live: false },
  { id: 'loot', name: '전리품', kind: 'toggle', desc: '처치와 상자의 전리품을 켜고 끕니다.', effect: '끄면 골드·장비·룬·보석이 나오지 않습니다. 물약과 하트는 나옵니다.', ask: '전투만으로 한 판 더 하고 싶은가?', live: false },
  { id: 'arenaRules', name: '전장 차이', kind: 'toggle', desc: '전장마다 다른 규칙과 웨이브 구성을 켜고 끕니다.', effect: '끄면 전장 규칙이 사라지고 모든 전장이 기본 웨이브 식을 씁니다. 배경은 그대로입니다.', ask: '전장을 바꾸면 손이 다르게 움직이는가?', live: false },
  { id: 'allies', name: '동료', kind: 'toggle', desc: 'AI 동료를 켜고 끕니다.', effect: '끄면 모집에 아무도 오지 않아 혼자 떠납니다. 적은 그대로입니다.', ask: '동료가 있을 때 더 깊이 가는가, 덜 긴장하는가?', live: false },
  { id: 'evade', name: '구르기', kind: 'toggle', desc: '구르기를 켜고 끕니다.', effect: '끄면 구르기를 쓸 수 없고 무적도 없습니다.', ask: '구르기가 실력으로 느껴지는가?', live: true },
  { id: 'hitRoll', name: '명중 굴림', kind: 'toggle', desc: '기본 공격의 명중 굴림을 켭니다. 기본은 꺼짐입니다.', effect: '켜면 빗맞은 타격이 피해의 35%만 주고 상태를 걸지 않습니다. 강공격은 항상 맞습니다.', ask: '빗맞음의 원인을 무기에서 찾는가 자신에게서 찾는가?', live: true },
  { id: 'juice', name: '타격 연출', kind: 'toggle', desc: '멈춤·흔들림·번쩍임·과즙 얼룩을 켜고 끕니다.', effect: '끄면 피해와 속도는 같고 연출만 사라집니다.', ask: '터지는 맛이 반복의 이유에서 얼마나 차지하는가?', live: true },
  { id: 'trainingCap', name: '허수아비 상한', kind: 'range', min: 0, max: 1, step: 0.1, unit: 'pct', desc: '훈련으로 닿는 무기 레벨의 비율입니다. 기본 80%.', effect: '0%면 훈련하지 못하고 100%면 방치로 궁극까지 열립니다. 이미 오른 레벨은 내려가지 않습니다.', ask: '방치로 얻은 궁극도 자랑스러운가?', live: true },
  { id: 'timeScale', name: '시간 배속', kind: 'range', min: 0.25, max: 3, step: 0.25, unit: 'x', desc: '전장의 시간 배속입니다.', effect: '1이 아니면 그 판은 기록과 업적에 남지 않습니다.', ask: '리듬이 느린가 급한가?', live: true },
  { id: 'god', name: '다치지 않음', kind: 'toggle', desc: '피해를 받지 않습니다.', effect: '켜면 그 판은 기록과 업적에 남지 않습니다.', ask: '깊은 구간을 빨리 둘러볼 때 씁니다.', live: true },
];
export interface LabGrant { kind: 'level' | 'gold' | 'runes' | 'gems' | 'unique' | 'set' | 'maxWeapon' | 'allArenas'; name: string; desc: string; amounts?: readonly number[] }
export const LAB_GRANTS: LabGrant[] = [
  { kind: 'level', name: '레벨 올리기', desc: '고른 레벨까지 올립니다. 능력치 점수도 받습니다. 내릴 수는 없습니다.', amounts: [10, 20, 30, 40, 50, 60] },
  { kind: 'gold', name: '골드 받기', desc: '골드를 받습니다.', amounts: [1000, 10000, 100000] },
  { kind: 'runes', name: '룬 받기', desc: '룬 24종을 이 수만큼 받습니다.', amounts: [1, 5] },
  { kind: 'gems', name: '보석 받기', desc: '모든 보석을 이 수만큼 받습니다.', amounts: [1, 3] },
  { kind: 'unique', name: '전장 고유 받기', desc: '고른 전장 고유 무기를 지금 레벨에 맞춰 받습니다.' },
  { kind: 'set', name: '전장 세트 받기', desc: '고른 전장 세트 한 벌을 받습니다.' },
  { kind: 'maxWeapon', name: '든 무기 다 키우기', desc: '든 무기를 최대 레벨로 올리고 궁극을 엽니다.' },
  { kind: 'allArenas', name: '모든 전장 열기', desc: '전장 15곳과 세 등급을 모두 엽니다.' },
];
/** 비교용 묶음. 기본값에서 바꾸는 것만 적는다 */
export interface LabPreset { id: string; name: string; desc: string; flags: Partial<LabFlags>; /** 동료를 사람 대역(companions.ts HUMAN_PROXY) 셋으로 채운다 */ humanProxy?: boolean }
export const LAB_PRESETS: LabPreset[] = [
  { id: 'base', name: 'ㄱ. 전부 켬', desc: '기준이 되는 판입니다.', flags: {} },
  { id: 'noCards', name: 'ㄴ. 카드 없음', desc: '판마다의 선택을 뺍니다.', flags: { cards: false } },
  { id: 'noLoot', name: 'ㄷ. 전리품 없음', desc: '남는 보상을 뺍니다.', flags: { loot: false } },
  { id: 'noGrowth', name: 'ㄹ. 무기 성장 없음', desc: '무기 레벨과 궁극을 뺍니다.', flags: { weaponLevels: false, ultimates: false } },
  { id: 'sameArena', name: 'ㅁ. 전장 차이 없음', desc: '전장 규칙과 웨이브 구성을 뺍니다.', flags: { arenaRules: false } },
  { id: 'solo', name: 'ㅂ. 혼자', desc: '동료를 뺍니다.', flags: { allies: false } },
  { id: 'bare', name: 'ㅅ. 맨 전투', desc: '카드·전리품·성장·전장 차이를 모두 뺍니다. 전투만 남깁니다.', flags: { cards: false, loot: false, weaponLevels: false, ultimates: false, arenaRules: false } },
  { id: 'dry', name: 'ㅇ. 마른 연출', desc: '규칙은 그대로 두고 연출만 뺍니다.', flags: { juice: false } },
  { id: 'human4', name: 'ㅈ. 사람 넷 대역', desc: '동료 셋이 사람만큼 세집니다. 보스 시간과 게이지를 재는 데만 씁니다.', flags: {}, humanProxy: true },
];
/** 기록 화면과 내보내기에 쓰는 항목 설명 */
export interface LabMetric { id: string; name: string; from: string; read: string }
export const LAB_METRICS: LabMetric[] = [
  { id: 'gap', name: '다음 판까지 걸린 시간', from: 'RunRecord.gapSeconds', read: '짧을수록 이어 하고 싶었다는 뜻입니다. 로비에서 장비를 만진 시간이 섞입니다.' },
  { id: 'again', name: '한 판 더 비율', from: 'gapSeconds가 120 이하인 판의 비율', read: '스스로 다시 시작한 비율입니다. 시험자가 시킨 판은 뺍니다.' },
  { id: 'wave', name: '도달 웨이브', from: 'RunRecord.wave', read: '같은 레벨 구간끼리만 비교합니다.' },
  { id: 'deathAt', name: '끝난 자리', from: 'RunRecord.ended와 wave', read: '보스 앞에 몰리면 벽, 고르게 퍼지면 실력입니다.' },
  { id: 'cards', name: '고른 카드', from: 'RunRecord.cards', read: '두 판의 카드가 반 넘게 겹치면 판마다의 선택이 흐려진 것입니다.' },
  { id: 'school', name: '고른 계열', from: 'RunRecord.school', read: '한 계열이 40%를 넘으면 제시나 세기를 봅니다.' },
  { id: 'swaps', name: '무기 교체', from: 'RunRecord.swaps', read: '키우는 무기와 완성한 무기를 함께 쓰는지 봅니다.' },
  { id: 'revive', name: '부활 희망', from: 'RunRecord.reviveWanted', read: '결제가 아니라 아쉬움의 크기로만 읽습니다.' },
  { id: 'rating', name: '별점', from: 'RunRecord.rating', read: '이긴 판과 진 판을 나눠 읽습니다.' },
  { id: 'heroShare', name: '플레이어 피해 몫', from: 'SimEvent hit의 by가 영웅(소환물 포함)인 피해 ÷ 전체', read: '동료 셋과 함께일 때 10웨이브 뒤 50% 안팎이 기준입니다. 40% 아래면 동료가 대신 깨고 있습니다.' },
  { id: 'bossTime', name: '보스 시간', from: 'SimEvent bossIntro와 bossDown 사이', read: '혼자 45~75초가 목표입니다. 사람 넷 대역에서 20초 아래면 보스를 배울 시간이 없습니다.' },
  { id: 'idleShare', name: '손 놓은 처치', from: '참여 조건(8초)을 벗어난 처치 ÷ 전체', read: '10%를 넘는 판은 구경한 판입니다. 다른 항목과 섞지 않습니다.' },
  { id: 'startWave', name: '시작 웨이브', from: 'RunConfig.startWave', read: '깊이와 시간은 시작 웨이브가 같은 판끼리만 비교합니다.' },
  { id: 'arenaMix', name: '전장의 고름', from: 'RunRecord.arena', read: '최근 10판에 간 서로 다른 전장의 수입니다.' },
];
export const LAB_TEXT = {
  heading: '실험실', warn: '여기서 바꾼 판은 기록에 표시됩니다.', preset: '비교 묶음', flags: '켜고 끄기', grant: '받기', log: '기록', exportLog: '기록 내보내기', copied: '기록을 복사했습니다', nextRun: '다음 판부터 적용됩니다', nowRun: '바로 적용됩니다', excluded: '이 판은 비교에서 빠집니다', reset: '모두 기본값으로',
} as const;
