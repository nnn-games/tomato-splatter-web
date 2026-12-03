// 첫 10분 안내: 단계·조건·문구·강조 대상. 키 이름은 문구에 적지 않고 keys(행동 id)로 화면이 장치에 맞게 보인다.

/** 단계가 시작되는 때. 앞 단계가 끝나지 않았어도 시작 조건이 맞으면 줄을 선다 */
export type TutorialStart =
  | { s: 'runStart'; /** 몇 번째 판(1부터) */ run: number }
  | { s: 'after'; id: string; delay?: number }
  | { s: 'wave'; run: number; wave: number }
  | { s: 'event'; /** 이 판에서만 */ run?: number; e: 'lifeLow' | 'manaHeavy' | 'cardOffer' | 'itemDrop' | 'eliteSpawn' | 'telegraph' | 'bossIntro' | 'checkpoint' | 'ultimateOpen' | 'down' | 'newWeapon' | 'levelUp' | 'bagNearlyFull' }
  | { s: 'lobby'; /** 몇 번째로 로비에 왔을 때(1부터) */ visit: number };
/** 끝나는 조건. 시간이 지나면 저절로 접힌다(maxSec) */
export type TutorialDone =
  | { d: 'move'; studs: number }
  | { d: 'hits'; move: 'basic' | 'heavy' | 'whirl'; count: number }
  | { d: 'use'; action: 'evade' | 'potion' | 'swap' | 'skill' | 'ultimate' | 'heavy' | 'whirl'; count: number }
  | { d: 'kills'; count: number }
  | { d: 'cardTaken' } | { d: 'pickup'; count: number } | { d: 'chestOpened' } | { d: 'checkpointChosen' } | { d: 'openPanel'; panel: string } | { d: 'equip' } | { d: 'allocate' } | { d: 'trainingStarted' } | { d: 'queueJoined' } | { d: 'voted' } | { d: 'runewordMade' } | { d: 'revived' }
  | { d: 'ack' };
export interface TutorialStep {
  id: string; start: TutorialStart; done: TutorialDone; text: string; /** 터치일 때 문구가 달라지면 */ touch?: string; /** 행동 id */ keys?: string[];
  /** 강조: hud:이름 · ui:이름 · world:이름 */ target?: string; /** 이 시간이 지나면 성공으로 치고 접는다 */ maxSec: number; /** 안내 중 시간을 멈춘다(카드·귀환 화면처럼 이미 멈추는 곳은 적지 않음) */ pause?: boolean; /** 이미 할 줄 아는 사람에게는 보이지 않는다: 시작 전에 조건을 채웠으면 건너뜀 */ skipIfDone?: boolean;
}

/** 첫 판은 로비를 건너뛰고 바로 시작한다. 이름을 정하고 20초 안에 첫 처치가 목표다 */
export interface FirstRunRules { skipLobby: boolean; arena: string; rank: 0 | 1 | 2; allies: number; /** 첫 웨이브 적 수 상한과 첫 예고가 느려지는 배율 */ wave1Budget: number; windupMul: number; windupUntilWave: number; /** 첫 판에서 쓰러지면 씨앗을 쓰지 않고 한 번 일어난다 */ freeRevive: boolean; /** 첫 카드가 반드시 열리는 웨이브 */ cardByWave: number; /** 보스 뒤 귀환을 먼저 권한다 */ suggestWithdraw: boolean }
export const FIRST_RUN: FirstRunRules = { skipLobby: true, arena: 'T01', rank: 0, allies: 0, wave1Budget: 5, windupMul: 1.35, windupUntilWave: 3, freeRevive: true, cardByWave: 2, suggestWithdraw: true };

export const TUTORIAL: TutorialStep[] = [
  // 첫 판: 전투
  { id: 'move', start: { s: 'runStart', run: 1 }, done: { d: 'move', studs: 6 }, text: '움직여 보세요.', touch: '왼쪽을 밀어 움직이세요.', keys: ['up', 'left', 'down', 'right'], maxSec: 8, skipIfDone: true },
  { id: 'basic', start: { s: 'after', id: 'move' }, done: { d: 'hits', move: 'basic', count: 3 }, text: '토마토를 겨누고 베세요. 누르고 있으면 이어서 벱니다.', touch: '공격을 누르고 있으면 가까운 토마토를 이어서 벱니다.', keys: ['basic'], target: 'world:nearestEnemy', maxSec: 20 },
  { id: 'evade', start: { s: 'event', e: 'telegraph' }, done: { d: 'use', action: 'evade', count: 1 }, text: '바닥에 예고가 보이면 구르세요. 구르는 순간에는 맞지 않습니다.', keys: ['evade'], target: 'hud:evade', maxSec: 14, skipIfDone: true },
  { id: 'heavy', start: { s: 'event', e: 'manaHeavy' }, done: { d: 'use', action: 'heavy', count: 1 }, text: '베어서 모은 기력으로 강공격을 쓰세요.', keys: ['heavy'], target: 'hud:heavy', maxSec: 16, skipIfDone: true },
  { id: 'loot', start: { s: 'event', e: 'itemDrop' }, done: { d: 'pickup', count: 1 }, text: '빛나는 것에 다가가면 줍습니다. 무기에는 궁극 이름이 함께 보입니다.', target: 'world:drop', maxSec: 12 },
  { id: 'card', start: { s: 'event', e: 'cardOffer' }, done: { d: 'cardTaken' }, text: '이번 판의 방향을 고르세요. 카드는 이 판에서만 씁니다. 같은 계열을 모으면 공명이 열립니다. 1스터드는 몸의 반 폭입니다.', keys: ['card1', 'card2', 'card3'], target: 'ui:cards', maxSec: 60 },
  { id: 'whirl', start: { s: 'wave', run: 1, wave: 4 }, done: { d: 'use', action: 'whirl', count: 1 }, text: '둘러싸이면 휠윈드를 누르고 빠져나오세요. 도는 동안 기력이 줄어듭니다.', keys: ['whirl'], target: 'hud:whirl', maxSec: 16, skipIfDone: true },
  { id: 'potion', start: { s: 'event', e: 'lifeLow' }, done: { d: 'use', action: 'potion', count: 1 }, text: '생명력이 낮습니다. 물약은 움직이면서 마실 수 있습니다.', keys: ['potion1'], target: 'hud:belt', maxSec: 12 },
  { id: 'elite', start: { s: 'event', e: 'eliteSpawn' }, done: { d: 'ack' }, text: '빛나는 정예입니다. 단단하지만 더 많이 흘립니다.', target: 'world:elite', maxSec: 6 },
  { id: 'harvest', start: { s: 'wave', run: 1, wave: 6 }, done: { d: 'ack' }, text: '수확 게이지입니다. 빨리, 맞지 않고 끝낼수록 보스 뒤 상자가 좋아집니다.', target: 'hud:harvest', maxSec: 8 },
  { id: 'swap', start: { s: 'wave', run: 1, wave: 7 }, done: { d: 'use', action: 'swap', count: 1 }, text: '두 번째 무기로 바꿔 보세요. 무기 경험치는 든 무기가 받습니다.', keys: ['swap'], target: 'hud:swap', maxSec: 14, skipIfDone: true },
  { id: 'boss', start: { s: 'event', e: 'bossIntro' }, done: { d: 'ack' }, text: '보스입니다. 한 번 피하고 한 번 치세요.', target: 'hud:bossBar', maxSec: 6 },
  { id: 'chest', start: { s: 'event', e: 'checkpoint' }, done: { d: 'chestOpened' }, text: '수확 상자가 열립니다. 여기서 얻은 것은 잃지 않습니다.', target: 'world:chest', maxSec: 10 },
  { id: 'choose', start: { s: 'after', id: 'chest' }, done: { d: 'checkpointChosen' }, text: '더 깊이 가거나 돌아갑니다. 다음 보스 전에 쓰러지면 그 구간의 게이지와 구간 골드를 잃습니다.', target: 'ui:checkpoint', maxSec: 60 },
  { id: 'down', start: { s: 'event', run: 1, e: 'down' }, done: { d: 'revived' }, text: '쓰러졌습니다. 첫 판은 그냥 일어날 수 있습니다.', target: 'ui:revive', maxSec: 10 },
  // 첫 로비
  { id: 'lobbyEquip', start: { s: 'lobby', visit: 1 }, done: { d: 'equip' }, text: '가방을 열어 새 무기를 껴 보세요. 화살표가 나아지는 값을 보여 줍니다.', keys: ['inventory'], target: 'ui:inventory', maxSec: 60, skipIfDone: true },
  { id: 'lobbyPoints', start: { s: 'after', id: 'lobbyEquip' }, done: { d: 'allocate' }, text: '능력치 점수가 있습니다. 레벨 15까지는 얼마든지 되돌릴 수 있습니다.', keys: ['character'], target: 'ui:character', maxSec: 60, skipIfDone: true },
  { id: 'lobbyTrain', start: { s: 'after', id: 'lobbyPoints' }, done: { d: 'trainingStarted' }, text: '남쪽 허수아비에 무기를 맡기세요. 게임을 꺼도 자랍니다.', keys: ['interact'], target: 'world:dummy0', maxSec: 60, skipIfDone: true },
  { id: 'lobbyPortal', start: { s: 'after', id: 'lobbyTrain' }, done: { d: 'queueJoined' }, text: '북쪽 문 앞 원에 서면 모집이 시작됩니다. 후보 전장은 미리 보입니다.', target: 'world:portal1', maxSec: 90 },
  { id: 'vote', start: { s: 'after', id: 'lobbyPortal' }, done: { d: 'voted' }, text: '가고 싶은 전장에 투표하세요. 기다리지 않고 바로 떠나도 됩니다.', target: 'ui:vote', maxSec: 20 },
  // 그 뒤의 첫 만남
  { id: 'level', start: { s: 'event', e: 'levelUp' }, done: { d: 'ack' }, text: '레벨이 올랐습니다. 더 높은 장비를 받을 자격이 생깁니다.', target: 'hud:level', maxSec: 5 },
  { id: 'growWeapon', start: { s: 'event', e: 'newWeapon' }, done: { d: 'ack' }, text: '새 무기는 레벨 1부터 자랍니다. 완성한 무기와 번갈아 들며 키우세요.', target: 'hud:weaponLevel', maxSec: 7 },
  { id: 'ultimate', start: { s: 'event', e: 'ultimateOpen' }, done: { d: 'use', action: 'ultimate', count: 1 }, text: '무기가 다 자라 궁극이 열렸습니다. 지금 써 보세요.', keys: ['ultimate'], target: 'hud:ultimate', maxSec: 25 },
  { id: 'bag', start: { s: 'event', e: 'bagNearlyFull' }, done: { d: 'ack' }, text: '가방이 거의 찼습니다. 두엄 아재에게 한꺼번에 팔 수 있습니다.', target: 'ui:inventory', maxSec: 8 },
  { id: 'rune', start: { s: 'lobby', visit: 2 }, done: { d: 'openPanel', panel: 'altar' }, text: '룬을 얻었습니다. 동쪽 제단에서 홈 파인 일반 무기에 순서대로 박으면 새 무기가 됩니다.', keys: ['interact'], target: 'world:altar', maxSec: 60, skipIfDone: true },
];

export const TUTORIAL_RULES = {
  /** 동시에 하나만 보인다. 전투 중에는 사건 안내가 순서 안내보다 먼저다 */ maxVisible: 1,
  /** 안내 사이의 최소 간격(초) */ gap: 1.2,
  /** 보스전에서 새로 시작해도 되는 안내 */ allowedInBoss: ['boss', 'potion', 'evade', 'down'],
  /** 이 레벨을 넘으면 남은 전투 안내를 모두 끝낸 것으로 본다 */ veteranLevel: 8,
  skipText: '안내 끄기',
  roblox: '안내는 클라이언트 전용이다. 단계 완료만 비트로 저장하고 서버는 첫 판 보장 전리품과 무료 부활만 확정한다.',
} as const;
