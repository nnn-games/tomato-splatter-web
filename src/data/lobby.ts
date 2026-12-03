// 로비 "옛 성 앞마당"의 배치(스터드). 원점은 기사 동상, 북쪽은 −y. 실제 로비 재설계의 좌표를 절반으로 줄였다.
import type { PanelId } from '@/app/contract';
import type { Look } from '@/core/contracts';

/** x, y는 가운데 */
export interface Rect { x: number; y: number; w: number; h: number }
export type Blocker = { kind: 'rect'; x: number; y: number; w: number; h: number; for: string } | { kind: 'circle'; x: number; y: number; r: number; for: string };
/** 먼저 쓸 대사의 조건. 위에서부터 첫 번째로 맞는 것 */
export type NpcCondition = 'bagFull' | 'points' | 'runewordReady' | 'weaponMaxed' | 'diedLast' | 'newBest' | 'noPotion' | 'rewardReady' | 'trainingCapped';
export interface LobbyNpc {
  id: string; name: string; job: string; panel: PanelId; art: string; x: number; y: number; face: 'left' | 'right' | 'down' | 'up'; /** 말을 걸 수 있는 거리 */ reach: number; prompt: string;
  /** 처음 말을 걸 때 한 번 */ first: string; /** 번갈아 하는 말 */ lines: string[]; when: { c: NpcCondition; text: string }[];
}
export interface LobbyObject { id: string; kind: 'statue' | 'stash' | 'altar' | 'board' | 'dummy' | 'labDoor'; name: string; art: string; x: number; y: number; reach: number; panel?: PanelId; prompt: string; /** 허수아비 번호 0~5 */ index?: number; /** 실험실이 켜졌을 때만 쓸 수 있다 */ labOnly?: boolean }
export interface LobbyPortal { portal: 0 | 1 | 2; name: string; art: string; x: number; y: number; /** 들어서면 모집에 참가하는 자리 */ queue: Rect; banner: string }
export interface LobbyDecor { art: string; x: number; y: number; flip?: boolean; /** 빛 반지름 */ light?: number; sway?: boolean }
/** 로비를 채우는 AI. 이름과 외형은 companions.ts에서 뽑는다 */
export interface LobbyCrowd { count: { min: number; max: number }; /** 이 가운데 허수아비를 치는 수. 플레이어가 고른 자리는 비켜 준다 */ trainers: number; speed: [number, number]; pauseSec: [number, number]; joinQueueChance: number; chatEverySec: [number, number]; points: { x: number; y: number }[] }
export interface LobbyData {
  name: string; bounds: { minX: number; maxX: number; minY: number; maxY: number }; /** 걸을 수 있는 바닥의 합집합. 밖은 막힌다 */ floors: (Rect & { tile: 'plaza' | 'stairs' | 'training' })[];
  spawns: { x: number; y: number }[]; spawnFace: 'up'; portals: LobbyPortal[]; objects: LobbyObject[]; npcs: LobbyNpc[]; decor: LobbyDecor[]; blockers: Blocker[]; crowd: LobbyCrowd;
  queue: {
    sec: number; /** 처음 firstRuns판의 모집 시간 */ firstSec: number; firstRuns: number; maxParty: number; /** 동료가 합류하는 시각(모집 시작 뒤 초)과 빈자리마다 올 확률 */ allyJoin: [number, number]; allyChance: number; /** 합류한 뒤 투표까지 */ voteSec: [number, number];
    soloHint: string; /** 후보가 섞이는 주기 */ shuffleSec: number; /** 포탈마다 후보 수. 열린 전장을 섞어 세 포탈에 번갈아 나눈 뒤 잠긴 전장으로 채운다. 잠긴 곳은 보이지만 투표할 수 없다 */ perPortal: number; tie: 'randomAmongTied'; /** 대기 구역에서 이만큼 벗어나면 참가가 풀린다 */ leaveMargin: number;
  };
  board: { title: string; note: string; tabs: { id: 'depth' | 'arena' | 'speed'; name: string; rule: string }[]; rows: number; /** 혼자 켠 게임의 빈 순위판을 채우는 견본 */ samples: { name: string; look: Look; wave: number; arena: string; seconds: number }[] };
  statueText: string[]; roblox: string;
}

const NPCS: LobbyNpc[] = [
  {
    id: 'guide', name: '모과 할멈', job: '안내', panel: 'help', art: 'npc/guide', x: -27, y: 27, face: 'right', reach: 4.5, prompt: '물어보기',
    first: '살아 돌아왔구나. 저놈들은 한 번 터뜨려 봐야 무섭지 않지. 궁금한 건 뭐든 물어보렴.',
    lines: ['구르기는 겁쟁이의 기술이 아니란다. 허리가 멀쩡한 사람의 기술이지.', '무기에 붙은 궁극 이름을 먼저 읽으렴. 생김새보다 오래 쓰는 건 이름이란다.', '깊이 들어갈수록 좋은 게 나와. 돌아오는 길도 그만큼 멀지만.', '이 마당도 예전엔 배추밭이었지. 조용하고, 아무도 안 물고.'],
    when: [{ c: 'diedLast', text: '넘어진 자리에 뭐가 있었는지 떠올려 보렴. 대개는 발밑에 예고가 있었을 게다.' }, { c: 'points', text: '능력치 점수가 남았구나. 썩히면 거름도 안 된단다.' }],
  },
  {
    id: 'merchant', name: '두엄 아재', job: '사고팔기', panel: 'merchant', art: 'npc/merchant', x: 45, y: 16, face: 'left', reach: 4.5, prompt: '거래하기',
    first: '어서 와요! 냄새는 신경 쓰지 말고. 안 쓰는 건 나한테, 필요한 물약은 당신한테. 간단하죠?',
    lines: ['날에 과즙이 묻어 있어도 값은 똑같이 쳐 드립니다.', '물약은 종류마다 스무 병까지만. 허리가 버텨야 장사도 하죠.', '귀한 건 자물쇠를 채워 두세요. 나는 눈에 보이면 사고 싶어지니까.', '황금 토마토 봤어요? 나도 봤어요. 걔가 더 간절하게 뛰더라고.'],
    when: [{ c: 'bagFull', text: '가방이 꽉 찼네요. 한꺼번에 팔기, 그거 내가 제일 좋아하는 말이에요.' }, { c: 'noPotion', text: '빈 허리띠로 어딜 가요. 생명 물약 몇 병은 챙기고 가세요.' }],
  },
  {
    id: 'runekeeper', name: '벼리', job: '룬 제단지기', panel: 'altar', art: 'npc/runekeeper', x: 41.5, y: 7.5, face: 'left', reach: 4, prompt: '룬 제단',
    first: '홈이 파인 일반 무기와 순서가 맞는 룬. 그거면 세상에 없던 무기가 태어나요. 레벨은 1부터지만요.',
    lines: ['룬은 순서예요. 같은 룬도 자리가 바뀌면 아무 말도 하지 않아요.', '평범한 무기를 우습게 보지 마세요. 비어 있어야 새길 수 있으니까.', '같은 룬 셋이면 다음 룬 하나. 쥐고만 있으면 그냥 돌멩이죠.', '룬워드에서는 룬을 뺄 수 없어요. 문장에서 글자를 빼는 셈이니까.'],
    when: [{ c: 'runewordReady', text: '가진 룬으로 만들 수 있는 게 있어요. 제단이 아까부터 웅웅거려요.' }],
  },
  {
    id: 'trainer', name: '호미 교관', job: '훈련장', panel: 'training', art: 'npc/trainer', x: -11, y: 39.5, face: 'right', reach: 4.5, prompt: '훈련하기',
    first: '허수아비는 거짓말을 안 한다. 맞은 만큼 얇아지지. 무기를 맡겨라. 팔 할까지는 내가 키워 주마.',
    lines: ['나머지 이 할은 전장에서 채워라. 허수아비는 반격을 못 하거든.', '새 무기가 약해 보이나? 두 번째 자리에 두고 번갈아 들어라.', '꺼 놔도 자란다. 여덟 시간까지. 그다음엔 허수아비도 잔다.', '휠윈드는 길을 여는 기술이다. 한 놈만 앞에 두고 돌면 어지럽기만 하지.'],
    when: [{ c: 'trainingCapped', text: '그 무기는 여기서 더 배울 게 없다. 데리고 나가라.' }, { c: 'weaponMaxed', text: '궁극이 열렸군! 허수아비들이 벌써 떨고 있다.' }],
  },
  {
    id: 'recorder', name: '마름 영감', job: '순위판', panel: 'records', art: 'npc/recorder', x: -43, y: 10, face: 'right', reach: 4, prompt: '기록 보기',
    first: '누가 어디까지 갔는지 적는 게 내 일일세. 어디서 넘어졌는지도 적지. 그쪽이 더 재밌거든.',
    lines: ['깊이로 적고, 같은 깊이면 빠른 쪽을 위에 두네.', '오늘의 일 등도 어제는 풋이었지.', '판마다 고른 카드도 남겨 두었네. 잘된 판은 다시 읽어 볼 만하지.'],
    when: [{ c: 'newBest', text: '새 기록일세! 먹을 새로 갈았네.' }],
  },
  {
    id: 'scholar', name: '솔가리', job: '도감', panel: 'codex', art: 'npc/scholar', x: -30, y: -11, face: 'right', reach: 4.5, prompt: '도감 보기',
    first: '토마토 스물여섯 종! 보스 열다섯! 저는 다 적을 거예요. 당신이 다 터뜨려 준다면요.',
    lines: ['뭉게이는 던지기 전에 볼을 부풀려요. 저는 그때 도망가요.', '얼린 토마토를 깨뜨리면 조각이 옆까지 튀어요. 공책이 젖어서 알았어요.', '전장마다 거기서만 나오는 무기가 둘. 정해진 구간부터 나오고 그 구간에서 제일 잘 나와요.', '으스스 과육은 다가가면 물러나고 물러나면 다가와요. 저랑 비슷하죠.'],
    when: [],
  },
  {
    id: 'steward', name: '옥수', job: '품삯(업적)', panel: 'achievements', art: 'npc/steward', x: -41, y: 27.5, face: 'right', reach: 4.5, prompt: '품삯 받기',
    first: '일한 만큼 드립니다. 몇 마리 터뜨렸는지 다 세고 있어요. 손가락이 모자라서 옥수수 알로 세죠.',
    lines: ['품삯은 골드, 룬, 가끔은 부활 씨앗이에요.', '부활 씨앗은 하루에 하나. 파는 물건이 아니라서 값은 몰라요.', '안 받아 간 품삯은 썩지 않아요. 자리는 차지하지만요.'],
    when: [{ c: 'rewardReady', text: '품삯이 밀렸어요! 손 내밀어 보세요.' }],
  },
  {
    id: 'apothecary', name: '물꼬', job: '능력치 되돌리기', panel: 'character', art: 'npc/apothecary', x: 29, y: -11, face: 'left', reach: 4.5, prompt: '능력치',
    first: '물길은 막았다 다시 내면 그만이에요. 힘도 정신도 마찬가지. 레벨 15까지는 거저 해 드릴게요.',
    lines: ['무거운 무기를 들려면 힘이 먼저예요.', '정신은 기술과 궁극을 키워요. 저항도 조금씩요.', '활력 하나에 생명력 넷. 셈이 쉬워서 좋아해요.'],
    when: [{ c: 'points', text: '쓰지 않은 점수가 고여 있네요. 고인 물은 흐르게 해야죠.' }],
  },
];

const DUMMY_AT: readonly (readonly [number, number])[] = [[-15, 48], [15, 48], [-24, 42], [24, 42], [-24, 54], [24, 54]];
const DUMMY_NAME: readonly string[] = ['묵은 짚 씨', '새 짚 씨', '팔짱 낀 짚', '웃는 짚', '삐딱한 짚', '말 많은 짚'];

const OBJECTS: LobbyObject[] = [
  { id: 'statue', kind: 'statue', name: '마지막 정원 기사', art: 'lobby/statue', x: 0, y: 0, reach: 10.5, prompt: '비문 읽기' },
  { id: 'stash', kind: 'stash', name: '보관함', art: 'lobby/stash', x: 46, y: -3, reach: 5, panel: 'stash', prompt: '보관함 열기' },
  { id: 'altar', kind: 'altar', name: '룬 제단', art: 'lobby/altar', x: 46, y: 7, reach: 5, panel: 'altar', prompt: '룬 제단' },
  // 순위판(누르는 판)과 알림판(장식)은 따로 서서 영웅과 앞뒤가 바르게 갈린다. 발밑은 예전 묶음 그림의 두 판 자리 그대로
  { id: 'board', kind: 'board', name: '순위판', art: 'lobby/board_rank', x: -49, y: 8.4, reach: 6, panel: 'records', prompt: '순위 보기' },
  { id: 'lab', kind: 'labDoor', name: '잠긴 온실', art: 'lobby/greenhouse', x: 14, y: -13.5, reach: 5, panel: 'lab', prompt: '실험실', labOnly: true },
  ...DUMMY_AT.map(([x, y], i): LobbyObject => ({ id: `dummy${i}`, kind: 'dummy', name: DUMMY_NAME[i], art: `lobby/dummy_${i % 3}`, x, y, reach: 4.5, panel: 'training', prompt: '훈련 맡기기', index: i })),
];

const BLOCKERS: Blocker[] = [
  { kind: 'rect', x: 0, y: 0, w: 16, h: 14, for: 'statue' },
  { kind: 'rect', x: 46, y: -3, w: 5, h: 3.6, for: 'stash' },
  { kind: 'circle', x: 46, y: 7, r: 2.8, for: 'altar' },
  { kind: 'rect', x: -49, y: 10, w: 4, h: 22, for: 'board' },
  { kind: 'rect', x: 49, y: 16, w: 6, h: 8, for: 'stall_merchant' },
  { kind: 'rect', x: -45.5, y: 27, w: 6, h: 7, for: 'stall_steward' },
  { kind: 'rect', x: -33, y: -11, w: 4, h: 7, for: 'stall_scholar' },
  { kind: 'rect', x: 32.5, y: -11, w: 4, h: 7, for: 'stall_apothecary' },
  { kind: 'rect', x: 14, y: -13.5, w: 5, h: 3.5, for: 'lab' },
  // 단상 앞턱. 문까지 걸어가지 않고 대기 구역에서 출발한다
  { kind: 'rect', x: 0, y: -55, w: 95, h: 26, for: 'platform' },
  // 훈련장 울타리. 북쪽 가운데 16스터드가 열려 있다
  { kind: 'rect', x: -19, y: 36.5, w: 22, h: 1, for: 'fence' },
  { kind: 'rect', x: 19, y: 36.5, w: 22, h: 1, for: 'fence' },
  ...DUMMY_AT.map(([x, y], i): Blocker => ({ kind: 'circle', x, y, r: 1.2, for: `dummy${i}` })),
  ...NPCS.map((n): Blocker => ({ kind: 'circle', x: n.x, y: n.y, r: 1, for: n.id })),
];

const DECOR: LobbyDecor[] = [
  // 단상
  { art: 'lobby/platform', x: 0, y: -60 },
  { art: 'lobby/stairs', x: -28, y: -40 }, { art: 'lobby/stairs', x: 0, y: -40 }, { art: 'lobby/stairs', x: 28, y: -40 },
  { art: 'lobby/lantern', x: -36, y: -40, light: 7 }, { art: 'lobby/lantern', x: -20, y: -40, light: 7 }, { art: 'lobby/lantern', x: -8, y: -40, light: 7 },
  { art: 'lobby/lantern', x: 8, y: -40, light: 7 }, { art: 'lobby/lantern', x: 20, y: -40, light: 7 }, { art: 'lobby/lantern', x: 36, y: -40, light: 7 },
  { art: 'lobby/vine_wall', x: -42, y: -42, sway: true }, { art: 'lobby/vine_wall', x: 42, y: -42, flip: true, sway: true },
  // 동상 둘레
  { art: 'lobby/flowerbed', x: -10.5, y: 6 }, { art: 'lobby/flowerbed', x: 10.5, y: 6, flip: true },
  { art: 'lobby/bench', x: -13, y: -4 }, { art: 'lobby/bench', x: 13, y: -4, flip: true },
  { art: 'lobby/brazier', x: -9.5, y: -8.5, light: 9 }, { art: 'lobby/brazier', x: 9.5, y: -8.5, light: 9 },
  { art: 'lobby/start_disc', x: 0, y: 19 },
  // 가게와 살림
  { art: 'lobby/board_notice', x: -49, y: 20.1 },
  { art: 'lobby/stall_merchant', x: 49, y: 16 }, { art: 'lobby/stall_steward', x: -45.5, y: 27 }, { art: 'lobby/stall_scholar', x: -33, y: -11 }, { art: 'lobby/stall_apothecary', x: 32.5, y: -11 },
  { art: 'lobby/barrel', x: 50, y: 22 }, { art: 'lobby/barrel', x: 48, y: 23 }, { art: 'lobby/crate', x: 50, y: 1.5 }, { art: 'lobby/cart', x: 38, y: 27 }, { art: 'lobby/well', x: 24, y: 24 },
  { art: 'lobby/lantern', x: -22, y: 12, light: 7 }, { art: 'lobby/lantern', x: 22, y: 12, light: 7 }, { art: 'lobby/lantern', x: -40, y: 18, light: 7 },
  { art: 'lobby/lantern', x: 40, y: 12, light: 7 }, { art: 'lobby/lantern', x: -9, y: 32, light: 7 }, { art: 'lobby/lantern', x: 9, y: 32, light: 7 },
  { art: 'lobby/tree', x: -48, y: -6, sway: true }, { art: 'lobby/tree', x: 48, y: 30, sway: true }, { art: 'lobby/tree', x: -18, y: 30, sway: true },
  { art: 'lobby/bush', x: 33, y: 31, sway: true }, { art: 'lobby/bush', x: -34, y: 32, sway: true }, { art: 'lobby/bush', x: 18, y: 31, sway: true },
  { art: 'lobby/rubble', x: -34, y: -20 }, { art: 'lobby/rubble', x: 35, y: -30 }, { art: 'lobby/statue_broken', x: 35, y: -20 }, { art: 'lobby/scarecrow_old', x: -35, y: -30 },
  // 훈련장
  { art: 'lobby/stairs_down', x: 0, y: 34.5 }, { art: 'lobby/hay', x: -28, y: 48 }, { art: 'lobby/hay', x: 28, y: 48 }, { art: 'lobby/weapon_rack', x: 0, y: 58 },
  { art: 'lobby/target', x: -8, y: 58 }, { art: 'lobby/target', x: 8, y: 58 }, { art: 'lobby/splat_old', x: -5, y: 47 }, { art: 'lobby/splat_old', x: 6, y: 51, flip: true },
];

export const LOBBY: LobbyData = {
  name: '옛 성 앞마당',
  bounds: { minX: -52, maxX: 52, minY: -42, maxY: 60 },
  floors: [
    { x: 0, y: -25, w: 74, h: 34, tile: 'plaza' },
    { x: 0, y: 10, w: 104, h: 46, tile: 'plaza' },
    { x: 0, y: 35, w: 9, h: 5, tile: 'stairs' },
    { x: 0, y: 48, w: 60, h: 24, tile: 'training' },
  ],
  // 동상과 훈련장 사이. 북쪽을 본다. 가운데 대기 구역까지 동상을 돌아 약 50스터드(걸어서 4초 남짓)
  spawns: [{ x: -12, y: 22 }, { x: -4, y: 22 }, { x: 4, y: 22 }, { x: 12, y: 22 }],
  spawnFace: 'up',
  portals: [
    { portal: 0, name: '서쪽 문', art: 'lobby/portal', x: -28, y: -48, queue: { x: -28, y: -24, w: 11, h: 9 }, banner: 'lobby/banner_red' },
    { portal: 1, name: '가운데 문', art: 'lobby/portal', x: 0, y: -48, queue: { x: 0, y: -24, w: 11, h: 9 }, banner: 'lobby/banner_gold' },
    { portal: 2, name: '동쪽 문', art: 'lobby/portal', x: 28, y: -48, queue: { x: 28, y: -24, w: 11, h: 9 }, banner: 'lobby/banner_green' },
  ],
  objects: OBJECTS,
  npcs: NPCS,
  decor: DECOR,
  blockers: BLOCKERS,
  crowd: {
    count: { min: 6, max: 10 },
    trainers: 2,
    speed: [7, 10], pauseSec: [2, 9], joinQueueChance: 0.5, chatEverySec: [9, 22],
    points: [
      { x: -28, y: -18 }, { x: 0, y: -17 }, { x: 28, y: -18 }, { x: 41, y: -3 }, { x: 39, y: 4 }, { x: 41, y: 19 }, { x: -41, y: 6 }, { x: -41, y: 15 }, { x: -24, y: 24 },
      { x: -36, y: 23 }, { x: -26, y: -8 }, { x: 25, y: -8 }, { x: -12, y: 10 }, { x: 12, y: 10 }, { x: 0, y: 14 }, { x: -6, y: 42 }, { x: 6, y: 42 }, { x: 0, y: 53 },
    ],
  },
  queue: {
    sec: 20, firstSec: 10, firstRuns: 3, maxParty: 4, allyJoin: [2, 12], allyChance: 0.85, voteSec: [1.5, 5],
    soloHint: '혼자서도 출발할 수 있습니다. 적은 인원수에 따라 강해지지 않습니다.',
    shuffleSec: 600, perPortal: 5, tie: 'randomAmongTied', leaveMargin: 1.5,
  },
  board: {
    title: '깊이 순위판',
    note: '흐린 이름은 견본 기록입니다.',
    tabs: [
      { id: 'depth', name: '깊이', rule: '등급이 높은 순, 같은 등급은 깊은 웨이브 순, 같으면 빠른 순' },
      { id: 'arena', name: '전장별', rule: '전장마다 가장 깊은 기록' },
      { id: 'speed', name: '빠른 수확', rule: '10웨이브까지 닿은 판의 웨이브당 시간' },
    ],
    rows: 10,
    samples: [
      { name: '새벽이슬', look: { skin: 1, hair: 2, hairColor: 3, top: 4, bottom: 1 }, wave: 47, arena: 'T15', seconds: 1890 },
      { name: '무쇠호미', look: { skin: 2, hair: 5, hairColor: 0, top: 2, bottom: 3 }, wave: 41, arena: 'T12', seconds: 1645 },
      { name: '밭고랑', look: { skin: 3, hair: 1, hairColor: 1, top: 6, bottom: 2 }, wave: 36, arena: 'T09', seconds: 1450 },
      { name: '감자대장', look: { skin: 0, hair: 4, hairColor: 5, top: 1, bottom: 0 }, wave: 31, arena: 'T07', seconds: 1270 },
      { name: '늦잠농부', look: { skin: 1, hair: 0, hairColor: 2, top: 3, bottom: 4 }, wave: 26, arena: 'T05', seconds: 1015 },
      { name: '초록장화', look: { skin: 2, hair: 3, hairColor: 4, top: 5, bottom: 5 }, wave: 22, arena: 'T04', seconds: 860 },
      { name: '반달낫', look: { skin: 4, hair: 6, hairColor: 0, top: 0, bottom: 1 }, wave: 18, arena: 'T03', seconds: 690 },
      { name: '도토리묵', look: { skin: 0, hair: 7, hairColor: 6, top: 7, bottom: 2 }, wave: 14, arena: 'T02', seconds: 540 },
      { name: '햇보리', look: { skin: 1, hair: 2, hairColor: 5, top: 2, bottom: 3 }, wave: 9, arena: 'T01', seconds: 335 },
      { name: '씨앗한톨', look: { skin: 3, hair: 5, hairColor: 3, top: 4, bottom: 0 }, wave: 5, arena: 'T01', seconds: 190 },
    ],
  },
  statueText: ['마지막 정원 기사. 그는 잡초를 뽑다가 역사를 뽑았다.', '비문: 물 주는 것을 잊지 말 것. 왕에게는 주지 말 것.', '칼끝에 새 둥지가 있다. 아무도 치우지 않는다.'],
  roblox: '좌표를 두 배로 하면 실제 로비 재설계 좌표다(y → Z). 대기 구역은 QueueBounds, 포탈은 PortalId P1~P3, 훈련장은 TrainingBounds를 쓴다. NPC는 ProximityPrompt로 창만 열고 처리는 서버 요청이 맡는다. 새 모션은 없다.',
};
