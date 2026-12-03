// 로비·메뉴·제목 화면이 쓰는 문구 가운데 labels.ts에 없는 것. {이름} 자리는 format.fill이 채운다.
import type { WeaponClass } from '@/core/contracts';

export const LOBBY_TEXT = {
  boot: { loading: '불러오는 중', ready: '준비가 끝나면 제목이 열립니다' },
  title: {
    lastPlayed: '마지막 {date}', saveLine: '레벨 {level} · {weapon}', noWeapon: '맨손', importHeading: '저장 불러오기', importHint: '내보낸 저장 글을 붙여 넣거나 파일을 고르세요.',
    pickFile: '파일 고르기', load: '불러오기', empty: '붙여 넣은 글이 없습니다', fileBad: '파일을 읽지 못했습니다', help: '도움말', lab: '실험실',
  },
  create: {
    look: '외형', weapon: '첫 무기', weaponHint: '두 번째 무기는 다른 손맛으로 함께 받습니다.', combo: '{n}연격', heavy: '강공격', passive: '고유 성질', status: '주로 거는 것',
    hands: { 1: '한손 · 방패', 2: '양손' }, preview: '미리 보기', turn: '돌려 보기', anims: { idle: '서 있기', run: '달리기', attack: '베기', heavy: '강공격', whirl: '휠윈드' },
    namePick: '이름 고르기', back: '제목으로', step: '{a} / {b}',
  },
  loading: { tip: '알아 두면 좋은 것', rule: '전장 규칙' },
  hud: {
    menu: '메뉴', bag: '가방', character: '캐릭터', codex: '도감', portal: '포탈', settings: '설정', points: '점수 {n}', seeds: '부활 씨앗 {n}', set: '{n}벌', swap: '세트 바꾸기', swapHint: '든 무기가 경험치를 받습니다',
    goals: '다음 목표', goalOpen: '눌러서 열기', goalsMore: '목표 모두 보기', goalsLess: '목표 접기', training: '훈련 중 · {weapon} {level} / {cap}', trainingCapped: '훈련 상한 · {weapon}', queue: '{portal} 모집 · {sec}초', queueOpen: '투표 보기', queueVoted: '내 표: {arena}',
    xp: '경험치 {a} / {b}', ultIn: '궁극까지 {n}레벨', ultOpen: '궁극 열림', weaponLevel: '무기 레벨 {a} / {b}',
  },
  goals: {
    points: '능력치 점수 {n}점이 남았습니다', bag: '가방이 {n} / {max}칸 찼습니다', runeword: '룬 제단에서 "{name}"을(를) 만들 수 있습니다', ultimate: '{weapon}: 궁극까지 {n}레벨',
    boss: '{arena} {wave}웨이브 보스', rank: '{arena} {rank}: 레벨 {level} · {wave}웨이브 보스', arena: '레벨 {level}에 {arena}이(가) 열립니다',
    training: '허수아비에 무기를 맡기면 쉬는 동안 자랍니다', reward: '받을 품삯이 있습니다 · {dir} {name}(품삯) 또는 메뉴 → 품삯', potion: '벨트에 물약이 없습니다',
  },
  menu: { heading: '메뉴', resume: '계속하기', toTitle: '제목으로', toTitleAsk: '제목 화면으로 갈까요? 진행은 저장되어 있습니다.', records: '기록', achievements: '품삯', lab: '실험실' },
  bag: {
    grid: '칸', list: '목록', sortBy: '정리 순서', sorts: { recent: '얻은 순', quality: '품질', slot: '부위', level: '레벨', price: '판매가' }, filters: { all: '모두', weapon: '무기', armor: '방어구', jewelry: '장신구', new: '새것', usable: '낄 수 있음' },
    detail: '고른 장비', seenAll: '새것 표시 지우기', none: '가방이 비어 있습니다', noneFiltered: '맞는 장비가 없습니다', select: '장비를 고르면 자세히 보입니다', drag: '끌어서 칸에 놓거나 누르고 고르세요',
    equipTo: '{set}에 끼기', equipped: '낀 것', inRun: '전장에서는 팔 수 없습니다', lockedSell: '잠긴 장비는 팔 수 없습니다', wornSell: '끼고 있는 장비는 팔 수 없습니다', junkNone: '한꺼번에 팔 일반·매직 장비가 없습니다',
    active: '지금 든 벌', swapTo: '{n}벌 들기', dropHere: '여기에 놓기', slots: '장비 칸', bagSlots: '가방', compareSet: '{n}벌과 비교', price: '판매가', weaponXp: '무기 경험치',
  },
  character: { allotted: '나눈 점수 {n}', allottedShort: '(+{n})', attributes: '능력치', sheet: '능력치 표', allot: '{stat}에 {n}점', noPoints: '남은 점수가 없습니다', nothing: '되돌릴 점수가 없습니다', lobbyOnly: '로비에서 할 수 있습니다', setTab: '{n}벌로 보기', level: '레벨 {n}', empty: '이 벌에는 무기가 없습니다' },
  stash: { empty: '보관함이 비어 있습니다', bag: '가방 {a} / {b}', stash: '보관함 {a} / {b}', toStash: '보관함으로 옮길 장비를 고르세요', toBag: '가방으로 옮길 장비를 고르세요', moved: '옮겼습니다' },
  altar: {
    pickItem: '장비 고르기', pickHint: '소켓이 있거나 뚫을 수 있는 장비', sockets: '소켓', put: '박을 것', noneToPut: '박을 룬이나 보석이 없습니다', socketFull: '빈 소켓이 없습니다', runeTab: '룬', gemTab: '보석',
    have: '{n}개', cost: '{gold}골드', combineTo: '{a} 셋 → {b} 하나', book: '룬워드 책', bookHint: '소켓 수가 맞는 일반 무기에 왼쪽부터 순서대로 박습니다.', fits: '맞는 무기', noFit: '맞는 무기가 없습니다. 소켓 {n}칸인 일반 {cls}가 필요합니다.',
    ready: '만들 수 있음', need: '필요 레벨 {n}', classes: '맞는 유형', ultimate: '궁극', runesNeed: '필요한 룬', hasRunes: '필요 {b} · 가진 {a}', made: '만들어 봄', filterReady: '만들 수 있는 것만', noneReady: '지금 만들 수 있는 룬워드가 없습니다', blocked: '소켓에 다른 것이 박혀 있습니다', craftWith: '{item}(으)로 조립',
    unsocketFree: '룬워드에서는 뺄 수 없습니다', willForge: '이 룬을 박으면 "{name}"이(가) 완성됩니다.', gemSection: '보석 6종 × 5등급', reqLevel: '레벨 {n}부터 박을 수 있습니다', emptyItem: '소켓을 다룰 장비를 고르세요',
  },
  merchant: { have: '가진 수 {n} / {max}', belt: '벨트', beltSlot: '{n}번 칸', beltNone: '비움', buyN: '{n}병', price: '한 병 {gold}', locked: '레벨 {n}부터', sellHint: { kbm: '칸을 골라 팔기 단추를 누르세요. 오른쪽 클릭은 바로 팝니다. 귀한 것은 다시 묻습니다.', pad: '칸을 골라 팔기 단추를 누르세요. 칸에서 X는 바로 팝니다. 귀한 것은 다시 묻습니다.', touch: '칸을 눌러 고른 뒤 팔기 단추를 누르세요. 귀한 것은 다시 묻습니다.' }, kinds: { life: '생명', mana: '기력', rejuv: '회복' }, heal: '{over}초에 {pct}', instant: '바로 {pct}' },
  training: { capLabel: '훈련 상한', perHourLabel: '시간당 경험치', gainedLabel: '이번에 쌓인 경험치', dummies: '허수아비', pick: '맡기기', here: '여기서 훈련 중', stop: '멈추기', idle: '쉬는 중', gained: '이번에 오른 경험치 {n}', perHour: '시간당 {n}', cap: '훈련 상한 레벨 {n}', capped: '상한에 닿았습니다', weapon: '지금 든 무기', noWeapon: '든 무기가 없습니다', next: '레벨 {a} / {b} · 다음 레벨까지 {pct}' },
  codex: { seen: '만남', unknownName: '???', bosses: '보스', roster: '토마토', ultPool: { common: '공용', arena: '전장 고유', runeword: '룬워드' }, completedAt: '{date} 완성', none: '아직 완성한 무기가 없습니다', set: '{a} / {b}조각', bonus: '{n}벌 효과', schools: '계열' },
  records: {
    arena: '전장', plays: '판 수', arenas: '전장별 최고', recent: '최근 판', board: '순위판', wave: '{n}웨이브', time: '{time}', perWave: '웨이브당 {sec}초', mine: '나', sample: '견본', none: '아직 기록이 없습니다', ended: { withdraw: '귀환', dead: '쓰러짐', quit: '나감' },
    excluded: '비교 제외', granted: '받음', rank: '등급', party: '동료 {n}', solo: '혼자', cards: '카드 {n}장', rating: '별점',
  },
  achievements: { counters: '누적 수', done: '받음', ready: '받을 수 있음', progress: '{a} / {b}', reward: '보상', total: '{a} / {b} 완료' },
  settings: {
    access: '접근성', noFullscreen: '이 브라우저에서는 전체 화면을 쓸 수 없습니다', keyHint: '바꿀 조작을 누른 뒤 새 키를 누르세요. Esc는 취소입니다.', keyWait: '새 키를 누르세요', keyCancel: '취소', keyClear: '비우기', keyReset: '기본값', none: '없음',
    exportHint: '이 글을 복사해 두면 다른 브라우저에서 불러올 수 있습니다.', copy: '복사', copied: '복사했습니다', download: '파일로 받기', copyFail: '복사하지 못했습니다. 글을 직접 골라 복사해 주세요.',
    importHint: '내보낸 글을 붙여 넣으세요.', resetHint: '모든 진행을 지우고 제목으로 돌아갑니다.', labHint: '켜면 메뉴와 로비 온실에서 실험실을 열 수 있습니다.', reducedMotion: '움직임 줄이기는 기기 설정을 따릅니다.',
    juiceHint: '과즙·조각·얼룩의 양', uiScaleHint: '0.8배에서 1.5배', touchHint: '휴대폰과 태블릿의 화면 단추', pad: '패드는 정해진 단추를 씁니다',
  },
  lab: { presetApply: '적용', current: '지금 묶음', custom: '섞음', grantAmount: '{n}', grantPick: '고르기', live: '바로', nextRun: '다음 판', metrics: '기록 항목', records: '판 {n}개 저장됨', exportHint: '최근 50판의 기록을 JSON으로 내보냅니다. 이름은 넣지 않습니다.', ask: '질문', off: '실험실이 꺼져 있습니다',
    unrecorded: '다치지 않음·배속을 쓴 판은 기록과 업적에 남지 않습니다.' },
  portal: { waveLocked: '{wave}웨이브 보스를 잡으면 열립니다' },
  help: { controls: '조작', keysNow: '지금 쓰는 키', touch: '터치: 왼쪽을 밀어 움직이고 오른쪽 단추로 싸웁니다.', npcs: '로비의 사람들' },
  npc: { says: '{name}의 말' },
} as const;

/** 만들기 화면의 무기 손맛. 이름·강공격·고유 성질은 weaponClasses.ts에서 읽고 여기에는 헌장의 정체성 표만 둔다 */
export const CLASS_FEEL: Readonly<Record<WeaponClass, { feel: string; status: string }>> = {
  sword1h: { feel: '빠른 다섯 번, 마지막 찌르기', status: '베임(치명)' },
  sword2h: { feel: '넓은 호, 돌진 베기', status: '베임' },
  axe1h: { feel: '짧고 깊은 찍기', status: '과즙 흘림' },
  axe2h: { feel: '가장 넓은 휩쓸기, 처치 연쇄', status: '과즙 흘림' },
  mace1h: { feel: '단단한 타격, 방패 밀치기', status: '기절 누적' },
  mace2h: { feel: '느린 지면 강타, 충격파', status: '기절 누적 · 넉백' },
};
