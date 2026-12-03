// 전장 보스 15종: 공격, 국면과 순서, 앙코르 국면, 전장 규칙과 엮인 한 수, 생명력 곡선, 10웨이브마다 어려워지는 규칙. 읽는 법은 docs/06-bosses.md.
import type { BossDef, BossPhase, EnemyAttack } from '@/core/contracts';
import { enemyLife } from '@/data/baseline';
import type { AiTuning } from '@/data/enemyAi';

/** 보스의 간격은 순서와 rest가 정한다. cooldown 1은 어떤 공격도 막지 않는 값이다. */
const FAR = { cooldown: 1, maxRange: 64 } as const;
const MID = { cooldown: 1, maxRange: 18 } as const;
const NEAR = { cooldown: 1, maxRange: 9 } as const;

/* ───────────── T01 용광로 요새 · 들이받기를 벽으로 유인한다 ───────────── */

const T01: readonly EnemyAttack[] = [
  /* 0 */ { k: 'bite', name: '국자 휘두르기', ...NEAR, windup: 0.75, recover: 0.6, arcDeg: 130, range: 8.5, dmg: 0.9, lunge: 2 },
  /* 1 */ { k: 'charge', name: '뚜껑 박치기', ...FAR, windup: 1.1, recover: 0.9, speed: 30, distance: 36, width: 6, dmg: 1.4, knock: 4, stunSelfOnWall: 2.4 },
  /* 2 */ { k: 'charge', name: '달군 박치기', ...FAR, windup: 1.15, recover: 0.9, speed: 27, distance: 24, width: 6, dmg: 1.3, knock: 3, stunSelfOnWall: 2.2, trail: { radius: 2, duration: 3.2, tick: 0.5, dmg: 0.14, element: 'fire', vfx: 'lava' } },
  /* 3 */ { k: 'lob', name: '쇳물 세 바가지', ...FAR, windup: 0.7, recover: 0.6, count: 3, spread: 6, delay: 1, radius: 2.6, dmg: 0.8, element: 'fire', leaves: { radius: 2.6, duration: 3.5, tick: 0.5, dmg: 0.12, element: 'fire', vfx: 'lava' }, vfx: 'magma' },
  /* 4 */ { k: 'nova', name: '뚜껑 펑', cooldown: 1, maxRange: 14, windup: 1, recover: 0.9, radius: 9.5, rings: 1, ringGap: 0, dmg: 1.2, element: 'fire' },
  /* 5 */ { k: 'cone', name: '풀무질', ...MID, windup: 0.9, recover: 0.7, range: 14, arcDeg: 60, duration: 1.4, tick: 0.35, dmg: 0.35, element: 'fire', status: [{ id: 'burn', duration: 2, power: 0.06 }] },
  /* 6 */ { k: 'summon', name: '불똥 튀기기', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Ember', count: 3, radius: 7, cap: 4 },
  /* 7 */ { k: 'charge', name: '홧김 박치기', ...FAR, windup: 0.75, recover: 0.8, speed: 34, distance: 28, width: 5, dmg: 1.1, knock: 3, stunSelfOnWall: 2 },
  /* 8 */ { k: 'nova', name: '굴뚝 쿵', cooldown: 1, maxRange: 14, windup: 1, recover: 0.9, radius: 9, rings: 2, ringGap: 0.6, dmg: 0.9, element: 'fire' },
];

/* ───────────── T02 빙결 왕궁 · 이번 파동은 품 안인가 밖인가 ───────────── */

const T02: readonly EnemyAttack[] = [
  /* 0 */ { k: 'shot', name: '고드름 부채', ...FAR, windup: 0.7, recover: 0.5, count: 5, spreadDeg: 70, speed: 16, radius: 0.7, life: 2.4, dmg: 0.6, element: 'cold', status: [{ id: 'chill', duration: 3, stacks: 1 }], vfx: 'icicle' },
  /* 1 */ { k: 'nova', name: '품 밖은 한겨울', ...FAR, windup: 1.4, recover: 0.6, radius: 22, rings: 1, ringGap: 0, dmg: 1.3, element: 'cold', safeInner: 7, status: [{ id: 'chill', duration: 4, stacks: 2 }] },
  /* 2 */ { k: 'nova', name: '발 시린 자리', ...FAR, windup: 1.1, recover: 0.6, radius: 10, rings: 1, ringGap: 0, dmg: 1.2, element: 'cold', status: [{ id: 'chill', duration: 4, stacks: 2 }] },
  /* 3 */ { k: 'hazard', name: '물걸레 빙판', ...FAR, windup: 0.6, recover: 0.5, at: 'target', count: 3, spread: 7, delay: 1, spec: { radius: 3.2, duration: 4.5, tick: 0.5, dmg: 0.08, element: 'cold', slow: 0.35, vfx: 'ice' } },
  /* 4 */ { k: 'blink', name: '문풍지 걸음', ...FAR, windup: 0.5, recover: 0.2, toward: 'away', distance: 14 },
  /* 5 */ { k: 'lob', name: '눈덩이 세례', ...FAR, windup: 0.7, recover: 0.5, count: 4, spread: 8, delay: 1.1, radius: 2.4, dmg: 0.75, element: 'cold', vfx: 'snowball' },
  /* 6 */ { k: 'summon', name: '깨진 창문', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Shard', count: 3, radius: 8, cap: 4 },
  /* 7 */ { k: 'nova', name: '겹겹 서리', ...FAR, windup: 1, recover: 0.8, radius: 18, rings: 3, ringGap: 0.65, dmg: 0.9, element: 'cold', status: [{ id: 'chill', duration: 3, stacks: 1 }] },
  /* 8 */ { k: 'bite', name: '홀 휘젓기', ...NEAR, windup: 0.8, recover: 0.7, arcDeg: 360, range: 6.5, dmg: 0.8 },
  /* 9 */ { k: 'charge', name: '엉덩이 썰매', ...FAR, windup: 0.9, recover: 1, speed: 26, distance: 22, width: 5, dmg: 1.05, knock: 3 },
];

/* ───────────── T03 사막 태양 신전 · 광선과 같은 쪽으로 돈다 ───────────── */

const T03: readonly EnemyAttack[] = [
  /* 0 */ { k: 'beam', name: '햇살 반 바퀴', ...FAR, windup: 1.1, recover: 0.9, length: 26, width: 2.2, duration: 2.6, sweepDeg: 180, tick: 0.25, dmg: 0.65, element: 'fire' },
  /* 1 */ { k: 'beam', name: '햇살 되감기', ...FAR, windup: 1.1, recover: 0.9, length: 26, width: 2.2, duration: 2.6, sweepDeg: -180, tick: 0.25, dmg: 0.65, element: 'fire' },
  /* 2 */ { k: 'beam', name: '한낮 한 바퀴', ...FAR, windup: 1.3, recover: 1.7, length: 28, width: 2.4, duration: 4.6, sweepDeg: 330, tick: 0.25, dmg: 0.75, element: 'fire' },
  /* 3 */ { k: 'beam', name: '곁눈질', ...FAR, windup: 0.85, recover: 0.6, length: 24, width: 1.8, duration: 0.9, sweepDeg: 50, tick: 0.3, dmg: 0.6, element: 'fire' },
  /* 4 */ { k: 'nova', name: '눈부신 이마', cooldown: 1, maxRange: 12, windup: 0.95, recover: 0.8, radius: 8.5, rings: 1, ringGap: 0, dmg: 1.2, element: 'fire' },
  /* 5 */ { k: 'hazard', name: '달군 모래', ...FAR, windup: 0.6, recover: 0.4, at: 'target', count: 3, spread: 6, delay: 1, spec: { radius: 2.8, duration: 4, tick: 0.5, dmg: 0.12, element: 'fire', vfx: 'sand' } },
  /* 6 */ { k: 'lob', name: '해 한 덩이', ...FAR, windup: 0.7, recover: 0.5, count: 1, spread: 0, delay: 1.5, radius: 5, dmg: 1.1, element: 'fire', vfx: 'sun' },
  /* 7 */ { k: 'bite', name: '금지팡이 찌르기', cooldown: 1, maxRange: 11, windup: 0.75, recover: 0.7, arcDeg: 40, range: 11, dmg: 0.9, lunge: 2 },
  /* 8 */ { k: 'summon', name: '그늘막 하인', ...FAR, windup: 0.8, recover: 0.4, enemy: 'N_Cherry', count: 3, radius: 8, cap: 4 },
  /* 9 */ { k: 'beam', name: '아지랑이 바퀴', ...FAR, windup: 1.3, recover: 1.3, length: 26, width: 2.2, duration: 3.6, sweepDeg: -250, tick: 0.25, dmg: 0.65, element: 'fire' },
];

/* ───────────── T04 자수정 지하 성소 · 방금 피한 자리로 돌아가지 않는다 ───────────── */

const T04: readonly EnemyAttack[] = [
  /* 0 */ { k: 'lob', name: '첫마디', ...FAR, windup: 0.6, recover: 0.5, count: 1, spread: 0, delay: 0.8, radius: 4, dmg: 1, element: 'lightning', vfx: 'crystal' },
  /* 1 */ { k: 'lob', name: '늦은 메아리', ...FAR, windup: 0.5, recover: 0.1, count: 1, spread: 0, delay: 2.7, radius: 4.8, dmg: 1.2, element: 'lightning', vfx: 'echo' },
  /* 2 */ { k: 'shot', name: '또박또박', ...FAR, windup: 0.7, recover: 0.5, count: 1, spreadDeg: 0, speed: 18, radius: 0.9, life: 2, dmg: 0.6, element: 'lightning', bursts: 4, burstGap: 0.55, vfx: 'shard' },
  /* 3 */ { k: 'bite', name: '보랏빛 손톱', ...NEAR, windup: 0.75, recover: 0.8, arcDeg: 70, range: 8, dmg: 0.95, lunge: 4.5 },
  /* 4 */ { k: 'blink', name: '말 돌리기', ...FAR, windup: 0.5, recover: 0.2, toward: 'random', distance: 12 },
  /* 5 */ { k: 'nova', name: '되울림', ...MID, windup: 1, recover: 0.7, radius: 16, rings: 2, ringGap: 0.8, dmg: 1, element: 'lightning' },
  /* 6 */ { k: 'charge', name: '끼어들기', ...FAR, windup: 0.85, recover: 0.9, speed: 28, distance: 18, width: 5, dmg: 1.1, knock: 3 },
  /* 7 */ { k: 'summon', name: '말꼬리 조각', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Shard', count: 2, radius: 8, cap: 4 },
  /* 8 */ { k: 'lob', name: '되묻기', ...FAR, windup: 0.5, recover: 0.1, count: 1, spread: 0, delay: 3.2, radius: 3.6, dmg: 1, element: 'lightning', vfx: 'echo' },
  /* 9 */ { k: 'nova', name: '수정 되부르기', ...MID, windup: 1.1, recover: 0.9, radius: 18, rings: 2, ringGap: 0.9, dmg: 1, element: 'lightning' },
];

/* ───────────── T05 고대 수목 유적 · 무엇을 먼저 벨 것인가 ───────────── */

const T05: readonly EnemyAttack[] = [
  /* 0 */ { k: 'bite', name: '뿌리 후려치기', ...NEAR, windup: 0.85, recover: 0.7, arcDeg: 160, range: 9.5, dmg: 0.95 },
  /* 1 */ { k: 'hazard', name: '가시뿌리', ...FAR, windup: 0.6, recover: 0.5, at: 'target', count: 1, spread: 0, delay: 0.9, spec: { radius: 3.6, duration: 4, tick: 0.5, dmg: 0.12, element: 'physical', slow: 0.3, vfx: 'thorn' } },
  /* 2 */ { k: 'summon', name: '약초 시종 부르기', ...FAR, windup: 1, recover: 0.5, enemy: 'S_Leaf', count: 2, radius: 11, cap: 2 },
  /* 3 */ { k: 'summon', name: '새싹 부대', ...FAR, windup: 0.9, recover: 0.5, enemy: 'M_Sprout', count: 3, radius: 9, cap: 5 },
  /* 4 */ { k: 'summon', name: '곁순 틔우기', ...FAR, windup: 0.8, recover: 0.5, enemy: 'M_Sprout', count: 2, radius: 4.5, cap: 5 },
  /* 5 */ { k: 'buff', name: '치맛바람 그늘', ...FAR, windup: 1, recover: 0.4, radius: 20, duration: 6, speed: 0.2, damage: 0.2, shieldPct: 0.03 },
  /* 6 */ { k: 'nova', name: '나이테 울림', cooldown: 1, maxRange: 15, windup: 1.1, recover: 0.9, radius: 11, rings: 1, ringGap: 0, dmg: 1.25, element: 'physical' },
  /* 7 */ { k: 'lob', name: '도토리 비', ...FAR, windup: 0.7, recover: 0.5, count: 4, spread: 9, delay: 1.1, radius: 2.5, dmg: 0.8, element: 'physical', vfx: 'acorn' },
  /* 8 */ { k: 'cone', name: '꽃가루 잔소리', ...MID, windup: 0.9, recover: 0.8, range: 13, arcDeg: 70, duration: 1.5, tick: 0.5, dmg: 0.35, element: 'poison', status: [{ id: 'poison', duration: 4, power: 0.05 }] },
  /* 9 */ { k: 'summon', name: '씨앗 흩뿌리기', ...FAR, windup: 0.8, recover: 0.5, enemy: 'M_Seed', count: 2, radius: 12, cap: 2 },
];

/* ───────────── T06 태엽 황동 성채 · 엇박에 속지 않는다 ───────────── */

const T06: readonly EnemyAttack[] = [
  /* 0 */ { k: 'bite', name: '똑', ...NEAR, windup: 0.6, recover: 0.15, arcDeg: 120, range: 8.5, dmg: 0.75, lunge: 2 },
  /* 1 */ { k: 'bite', name: '따아악', ...NEAR, windup: 1.2, recover: 1, arcDeg: 160, range: 9.5, dmg: 1.4, lunge: 2.5 },
  /* 2 */ { k: 'nova', name: '세 번 치는 종', ...FAR, windup: 1, recover: 0.7, radius: 18, rings: 3, ringGap: 0.7, dmg: 1, element: 'physical' },
  /* 3 */ { k: 'nova', name: '서두르는 종', ...FAR, windup: 0.9, recover: 0.8, radius: 20, rings: 4, ringGap: 0.45, dmg: 0.9, element: 'physical' },
  /* 4 */ { k: 'spiral', name: '톱니 흩기', ...FAR, windup: 0.8, recover: 0.6, arms: 3, shots: 4, gap: 0.4, turnDeg: 20, speed: 12, radius: 0.8, life: 2.6, dmg: 0.55, element: 'physical', vfx: 'gear' },
  /* 5 */ { k: 'summon', name: '부속 보충', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Gear', count: 2, radius: 8, cap: 4 },
  /* 6 */ { k: 'charge', name: '태엽 풀림', ...FAR, windup: 0.9, recover: 0.8, speed: 25, distance: 20, width: 5.5, dmg: 1.1, knock: 3 },
  /* 7 */ { k: 'shot', name: '째깍 나사', ...FAR, windup: 0.75, recover: 0.5, count: 2, spreadDeg: 24, speed: 15, radius: 0.8, life: 2.2, dmg: 0.6, element: 'physical', bursts: 3, burstGap: 0.7, vfx: 'screw' },
  /* 8 */ { k: 'nova', name: '거꾸로 치는 종', ...FAR, windup: 1.1, recover: 0.8, radius: 18, rings: 2, ringGap: 1.1, dmg: 1, element: 'physical' },
];

/* ───────────── T07 붉은달 고딕 성당 · 사라졌다면 어디서 나오는가 ───────────── */

const T07: readonly EnemyAttack[] = [
  /* 0 */ { k: 'blink', name: '커튼콜', ...FAR, windup: 0.55, recover: 0.15, toward: 'player', distance: 4.5 },
  /* 1 */ { k: 'bite', name: '뒷덜미', ...NEAR, windup: 0.7, recover: 0.8, arcDeg: 120, range: 8.5, dmg: 1.15, lunge: 2, status: [{ id: 'bleed', duration: 4, power: 0.06 }] },
  /* 2 */ { k: 'shot', name: '박쥐 편지', ...FAR, windup: 0.75, recover: 0.5, count: 4, spreadDeg: 240, speed: 10, radius: 0.8, life: 3, dmg: 0.6, element: 'physical', homingDeg: 55, vfx: 'bat' },
  /* 3 */ { k: 'blink', name: '퇴장', ...FAR, windup: 0.5, recover: 0.2, toward: 'away', distance: 16 },
  /* 4 */ { k: 'bite', name: '망토 한 바퀴', ...NEAR, windup: 0.95, recover: 1, arcDeg: 360, range: 8, dmg: 1.1 },
  /* 5 */ { k: 'nova', name: '붉은 종소리', ...MID, windup: 1, recover: 0.7, radius: 15, rings: 2, ringGap: 0.7, dmg: 1, element: 'physical' },
  /* 6 */ { k: 'summon', name: '관객 입장', ...FAR, windup: 0.8, recover: 0.4, enemy: 'S_Bat', count: 2, radius: 10, cap: 3 },
  /* 7 */ { k: 'charge', name: '야간 산책', ...FAR, windup: 0.75, recover: 0.9, speed: 36, distance: 22, width: 4.5, dmg: 1.05, knock: 2 },
  /* 8 */ { k: 'lob', name: '쏟은 포도주스', ...FAR, windup: 0.7, recover: 0.5, count: 3, spread: 6, delay: 1, radius: 2.6, dmg: 0.75, element: 'physical', leaves: { radius: 2.6, duration: 4, tick: 0.5, dmg: 0.1, element: 'physical', slow: 0.25, vfx: 'juice' }, vfx: 'juice' },
  /* 9 */ { k: 'buff', name: '달 부르기', ...FAR, windup: 0.9, recover: 0.5, radius: 20, duration: 6, speed: 0.2 },
];

/* ───────────── T08 천공 바람 요새 · 마지막 착지에 파고든다 ───────────── */

const T08: readonly EnemyAttack[] = [
  /* 0 */ { k: 'leap', name: '폴짝', ...FAR, windup: 0.5, recover: 0.1, time: 0.85, radius: 4.2, dmg: 1 },
  /* 1 */ { k: 'leap', name: '에라 모르겠다', ...FAR, windup: 0.55, recover: 1.9, time: 1.2, radius: 6, dmg: 1.5 },
  /* 2 */ { k: 'bite', name: '장창 쓸기', ...NEAR, windup: 0.8, recover: 0.7, arcDeg: 200, range: 9, dmg: 0.9 },
  /* 3 */ { k: 'cone', name: '콧바람', ...MID, windup: 0.9, recover: 0.7, range: 15, arcDeg: 50, duration: 1.2, tick: 0.4, dmg: 0.4, element: 'physical' },
  /* 4 */ { k: 'shot', name: '깃털 세 줄', ...FAR, windup: 0.7, recover: 0.5, count: 3, spreadDeg: 36, speed: 19, radius: 0.6, life: 2.2, dmg: 0.55, element: 'physical', bursts: 3, burstGap: 0.45, vfx: 'feather' },
  /* 5 */ { k: 'charge', name: '난간 질주', ...FAR, windup: 0.85, recover: 0.8, speed: 33, distance: 26, width: 5, dmg: 1.15, knock: 4 },
  /* 6 */ { k: 'nova', name: '옷자락 돌풍', ...MID, windup: 0.95, recover: 0.6, radius: 13, rings: 2, ringGap: 0.6, dmg: 0.95, element: 'physical' },
  /* 7 */ { k: 'leap', name: '헛디딤', ...FAR, windup: 0.5, recover: 0.35, time: 0.6, radius: 3.4, dmg: 0.8 },
  /* 8 */ { k: 'leap', name: '바람 탄 착지', ...FAR, windup: 0.6, recover: 1.5, time: 1.5, radius: 6.5, dmg: 1.45 },
];

/* ───────────── T09 심해 산호 궁전 · 밀려오는 벽의 틈을 찾는다 ───────────── */

const T09: readonly EnemyAttack[] = [
  /* 0 */ { k: 'wall', name: '밀물', ...FAR, windup: 1.2, recover: 0.5, gaps: 2, speed: 11, width: 2, dmg: 1.2, element: 'cold' },
  /* 1 */ { k: 'wall', name: '외길 파도', ...FAR, windup: 1.5, recover: 0.6, gaps: 1, speed: 9, width: 2.2, dmg: 1.4, element: 'cold' },
  /* 2 */ { k: 'bite', name: '갯바위 찌르기', cooldown: 1, maxRange: 12, windup: 0.75, recover: 0.7, arcDeg: 45, range: 12, dmg: 1, lunge: 4 },
  /* 3 */ { k: 'shot', name: '둥근 물방울', ...FAR, windup: 0.75, recover: 0.5, count: 8, spreadDeg: 360, speed: 9, radius: 1, life: 3, dmg: 0.6, element: 'cold', vfx: 'bubble' },
  /* 4 */ { k: 'lob', name: '소금 포탄', ...FAR, windup: 0.7, recover: 0.5, count: 3, spread: 6, delay: 1, radius: 2.7, dmg: 0.8, element: 'physical', vfx: 'salt' },
  /* 5 */ { k: 'summon', name: '거품 수행원', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Bubble', count: 3, radius: 8, cap: 5 },
  /* 6 */ { k: 'charge', name: '파도타기', ...FAR, windup: 0.9, recover: 0.8, speed: 27, distance: 22, width: 5, dmg: 1.1, knock: 3 },
  /* 7 */ { k: 'hazard', name: '소용돌이', ...FAR, windup: 0.6, recover: 0.4, at: 'target', count: 2, spread: 6, delay: 1, spec: { radius: 3.2, duration: 4.5, tick: 0.5, dmg: 0.1, element: 'cold', slow: 0.4, vfx: 'whirlpool' } },
  /* 8 */ { k: 'wall', name: '잔물결 장난', ...FAR, windup: 1, recover: 0.4, gaps: 3, speed: 15, width: 1.6, dmg: 0.95, element: 'cold' },
  /* 9 */ { k: 'wall', name: '물 가득 파도', ...FAR, windup: 1.4, recover: 0.6, gaps: 2, speed: 8, width: 2.4, dmg: 1.2, element: 'cold' },
];

/* ───────────── T10 폭풍 번개 신전 · 따라오는 것을 어디에 버릴까 ───────────── */

const T10: readonly EnemyAttack[] = [
  /* 0 */ { k: 'shot', name: '졸졸 구슬', ...FAR, windup: 0.8, recover: 0.5, count: 2, spreadDeg: 80, speed: 9, radius: 1.2, life: 5, dmg: 0.9, element: 'lightning', homingDeg: 70, status: [{ id: 'shock', duration: 3, stacks: 1 }], vfx: 'orb' },
  /* 1 */ { k: 'cone', name: '정전기 털기', ...MID, windup: 0.85, recover: 0.7, range: 13, arcDeg: 55, duration: 1, tick: 0.5, dmg: 0.5, element: 'lightning', status: [{ id: 'shock', duration: 3, stacks: 1 }] },
  /* 2 */ { k: 'beam', name: '삿대질', ...FAR, windup: 1, recover: 0.6, length: 30, width: 2.2, duration: 0.8, sweepDeg: 0, tick: 0.4, dmg: 1.1, element: 'lightning' },
  /* 3 */ { k: 'nova', name: '후광 조이기', cooldown: 1, maxRange: 13, windup: 1, recover: 0.8, radius: 9.5, rings: 1, ringGap: 0, dmg: 1.15, element: 'lightning' },
  /* 4 */ { k: 'spiral', name: '깃갈이', ...FAR, windup: 0.85, recover: 0.6, arms: 2, shots: 6, gap: 0.28, turnDeg: 28, speed: 11, radius: 0.7, life: 2.8, dmg: 0.55, element: 'lightning', vfx: 'feather' },
  /* 5 */ { k: 'blink', name: '성큼 강림', ...FAR, windup: 0.5, recover: 0.25, toward: 'random', distance: 14 },
  /* 6 */ { k: 'hazard', name: '고인 번개', ...FAR, windup: 0.6, recover: 0.4, at: 'target', count: 2, spread: 6, delay: 1, spec: { radius: 3, duration: 4, tick: 0.5, dmg: 0.12, element: 'lightning', vfx: 'static' } },
  /* 7 */ { k: 'shot', name: '왕구슬', ...FAR, windup: 1, recover: 0.6, count: 1, spreadDeg: 0, speed: 7, radius: 2.2, life: 7, dmg: 1.4, element: 'lightning', homingDeg: 60, status: [{ id: 'shock', duration: 3, stacks: 2 }], vfx: 'orbBig' },
  /* 8 */ { k: 'bite', name: '날개 따귀', ...NEAR, windup: 0.7, recover: 0.7, arcDeg: 180, range: 8, dmg: 0.85 },
  /* 9 */ { k: 'shot', name: '세 갈래 말씀', ...FAR, windup: 0.9, recover: 0.6, count: 3, spreadDeg: 360, speed: 7, radius: 1.2, life: 5.5, dmg: 0.8, element: 'lightning', homingDeg: 50, vfx: 'orb' },
];

/* ───────────── T11 백골왕 납골성 · 방패를 돌려 등을 잡는다 ───────────── */

const T11: readonly EnemyAttack[] = [
  /* 0 */ { k: 'bite', name: '방패 들이밀기', ...NEAR, windup: 0.65, recover: 0.4, arcDeg: 90, range: 7.5, dmg: 0.8, lunge: 3 },
  /* 1 */ { k: 'bite', name: '가보 내려찍기', cooldown: 1, maxRange: 10, windup: 1, recover: 1.5, arcDeg: 60, range: 10.5, dmg: 1.4, lunge: 1.5 },
  /* 2 */ { k: 'bite', name: '뒤통수에도 눈', ...NEAR, windup: 0.9, recover: 0.6, arcDeg: 360, range: 7, dmg: 1 },
  /* 3 */ { k: 'charge', name: '문짝 돌진', ...FAR, windup: 0.95, recover: 1.2, speed: 24, distance: 20, width: 6, dmg: 1.1, knock: 4, stunSelfOnWall: 1.4 },
  /* 4 */ { k: 'summon', name: '종친회', ...FAR, windup: 0.9, recover: 0.4, enemy: 'M_Skull', count: 3, radius: 8, cap: 5 },
  /* 5 */ { k: 'shot', name: '갈비 던지기', ...FAR, windup: 0.7, recover: 0.5, count: 5, spreadDeg: 85, speed: 14, radius: 0.8, life: 2.5, dmg: 0.6, element: 'physical', vfx: 'bone' },
  /* 6 */ { k: 'lob', name: '무덤 뚜껑', ...FAR, windup: 0.75, recover: 0.5, count: 4, spread: 8, delay: 1.1, radius: 2.8, dmg: 0.85, element: 'physical', vfx: 'slab' },
  /* 7 */ { k: 'nova', name: '곡소리', ...MID, windup: 1, recover: 0.8, radius: 16, rings: 2, ringGap: 0.75, dmg: 0.95, element: 'cold' },
  /* 8 */ { k: 'cone', name: '뼛가루 재채기', ...MID, windup: 0.85, recover: 1, range: 12, arcDeg: 70, duration: 1.2, tick: 0.4, dmg: 0.35, element: 'physical' },
  /* 9 */ { k: 'leap', name: '관짝 도약', ...FAR, windup: 0.7, recover: 1.4, time: 1, radius: 5, dmg: 1.3 },
];

/* ───────────── T12 흑요석 균열 성소 · 남은 바닥을 아껴 쓴다 ───────────── */

const T12: readonly EnemyAttack[] = [
  /* 0 */ { k: 'hazard', name: '금 긋기', ...FAR, windup: 0.6, recover: 0.4, at: 'target', count: 2, spread: 5, delay: 1.2, spec: { radius: 4, duration: 8, tick: 0.5, dmg: 0.16, element: 'fire', vfx: 'fissure' } },
  /* 1 */ { k: 'hazard', name: '무단 굴착', ...FAR, windup: 0.8, recover: 0.5, at: 'random', count: 2, spread: 18, delay: 1.4, spec: { radius: 5.5, duration: 9, tick: 0.5, dmg: 0.18, element: 'fire', vfx: 'fissure' } },
  /* 2 */ { k: 'bite', name: '흑요 손도끼', ...NEAR, windup: 0.8, recover: 0.9, arcDeg: 75, range: 9.5, dmg: 1, lunge: 3 },
  /* 3 */ { k: 'beam', name: '경계선 긋기', ...FAR, windup: 1, recover: 0.7, length: 28, width: 2.2, duration: 1.5, sweepDeg: 60, tick: 0.3, dmg: 0.7, element: 'fire' },
  /* 4 */ { k: 'leap', name: '주저앉기', ...FAR, windup: 0.6, recover: 1.1, time: 1, radius: 5, dmg: 1.3 },
  /* 5 */ { k: 'cone', name: '부스러기 쓸기', ...MID, windup: 0.85, recover: 0.7, range: 13, arcDeg: 65, duration: 0.9, tick: 0.45, dmg: 0.45, element: 'physical' },
  /* 6 */ { k: 'charge', name: '땅주인 행차', ...FAR, windup: 0.9, recover: 0.9, speed: 28, distance: 22, width: 5, dmg: 1.15, knock: 3 },
  /* 7 */ { k: 'nova', name: '지반 침하', cooldown: 1, maxRange: 15, windup: 1.1, recover: 0.8, radius: 10.5, rings: 1, ringGap: 0, dmg: 1.25, element: 'fire' },
  /* 8 */ { k: 'summon', name: '틈새 불씨', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Ember', count: 2, radius: 8, cap: 4 },
  /* 9 */ { k: 'leap', name: '담장 넘기', ...FAR, windup: 0.6, recover: 1, time: 1.1, radius: 5.5, dmg: 1.25 },
];

/* ───────────── T13 마법 도서관 도시 · 글줄 사이를 걷는다 ───────────── */

const T13: readonly EnemyAttack[] = [
  /* 0 */ { k: 'shot', name: '소리 내어 읽기', ...FAR, windup: 0.75, recover: 0.5, count: 7, spreadDeg: 126, speed: 10, radius: 0.7, life: 3.4, dmg: 0.6, element: 'cold', vfx: 'glyph' },
  /* 1 */ { k: 'shot', name: '세 문단', ...FAR, windup: 0.8, recover: 0.6, count: 4, spreadDeg: 84, speed: 12, radius: 0.7, life: 2.4, dmg: 0.55, element: 'cold', bursts: 3, burstGap: 0.6, vfx: 'glyph' },
  /* 2 */ { k: 'spiral', name: '회전 책장', ...FAR, windup: 0.85, recover: 0.6, arms: 2, shots: 6, gap: 0.32, turnDeg: 30, speed: 10, radius: 0.7, life: 2.6, dmg: 0.55, element: 'cold', vfx: 'page' },
  /* 3 */ { k: 'shot', name: '마침표 열두 개', ...FAR, windup: 0.9, recover: 0.6, count: 12, spreadDeg: 360, speed: 8, radius: 0.7, life: 2.9, dmg: 0.6, element: 'cold', vfx: 'dot' },
  /* 4 */ { k: 'summon', name: '대출 연장', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Page', count: 3, radius: 9, cap: 5 },
  /* 5 */ { k: 'blink', name: '서가 건너기', ...FAR, windup: 0.5, recover: 0.2, toward: 'random', distance: 14 },
  /* 6 */ { k: 'cone', name: '쉿', ...MID, windup: 0.85, recover: 0.8, range: 13, arcDeg: 80, duration: 1, tick: 0.5, dmg: 0.55, element: 'cold', status: [{ id: 'chill', duration: 3, stacks: 2 }] },
  /* 7 */ { k: 'lob', name: '반납함 낙하', ...FAR, windup: 0.7, recover: 0.5, count: 3, spread: 6, delay: 1.1, radius: 3, dmg: 0.9, element: 'physical', vfx: 'book' },
  /* 8 */ { k: 'bite', name: '양장본 찍기', ...NEAR, windup: 0.7, recover: 0.7, arcDeg: 100, range: 7.5, dmg: 0.9 },
  /* 9 */ { k: 'shot', name: '흘린 책장', ...FAR, windup: 0.9, recover: 0.6, count: 4, spreadDeg: 120, speed: 7, radius: 1, life: 3.8, dmg: 0.6, element: 'cold', vfx: 'page' },
];

/* ───────────── T14 별자리 천문 성소 · 퍼지는 별밭에서 머물 칸을 고른다 ───────────── */

const T14: readonly EnemyAttack[] = [
  /* 0 */ { k: 'shot', name: '별자리 펼치기', ...FAR, windup: 0.9, recover: 0.4, count: 7, spreadDeg: 360, speed: 4, radius: 1.1, life: 6, dmg: 0.8, element: 'lightning', vfx: 'star' },
  /* 1 */ { k: 'charge', name: '급한 점괘', ...FAR, windup: 0.95, recover: 0.8, speed: 26, distance: 22, width: 5, dmg: 1.1, knock: 3 },
  /* 2 */ { k: 'nova', name: '궤도 네 겹', ...FAR, windup: 1, recover: 0.8, radius: 20, rings: 4, ringGap: 0.6, dmg: 0.9, element: 'cold' },
  /* 3 */ { k: 'shot', name: '별자리 뒤집기', ...FAR, windup: 0.85, recover: 0.5, count: 5, spreadDeg: 360, speed: 6.5, radius: 1.5, life: 3.8, dmg: 0.7, element: 'lightning', vfx: 'stardust' },
  /* 4 */ { k: 'beam', name: '혜성 꼬리', ...FAR, windup: 1, recover: 0.7, length: 28, width: 2.2, duration: 1.6, sweepDeg: 70, tick: 0.3, dmg: 0.7, element: 'cold' },
  /* 5 */ { k: 'blink', name: '위치 정정', ...FAR, windup: 0.5, recover: 0.2, toward: 'random', distance: 15 },
  /* 6 */ { k: 'summon', name: '길 잃은 별', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Star', count: 2, radius: 9, cap: 4 },
  /* 7 */ { k: 'leap', name: '유성 왕좌', ...FAR, windup: 0.65, recover: 1.5, time: 1.2, radius: 6, dmg: 1.5 },
  /* 8 */ { k: 'bite', name: '망원경 찌르기', cooldown: 1, maxRange: 11, windup: 0.75, recover: 0.7, arcDeg: 50, range: 11, dmg: 0.95, lunge: 2 },
  /* 9 */ { k: 'spiral', name: '나선 은하', ...FAR, windup: 0.9, recover: 0.7, arms: 2, shots: 5, gap: 0.5, turnDeg: 36, speed: 5, radius: 1, life: 4.4, dmg: 0.6, element: 'lightning', vfx: 'stardust' },
];

/* ───────────── T15 연금술 비밀 요새 · 네 솥의 순서를 외운다 ───────────── */

const T15: readonly EnemyAttack[] = [
  /* 0 */ { k: 'cone', name: '붉은 솥', ...MID, windup: 0.9, recover: 0.5, range: 15, arcDeg: 75, duration: 1.4, tick: 0.35, dmg: 0.38, element: 'fire', status: [{ id: 'burn', duration: 2, power: 0.06 }] },
  /* 1 */ { k: 'nova', name: '푸른 솥', ...FAR, windup: 1.4, recover: 0.5, radius: 20, rings: 1, ringGap: 0, dmg: 1.25, element: 'cold', safeInner: 7, status: [{ id: 'chill', duration: 4, stacks: 2 }] },
  /* 2 */ { k: 'beam', name: '노란 솥', ...FAR, windup: 1, recover: 0.5, length: 30, width: 3, duration: 0.7, sweepDeg: 0, tick: 0.35, dmg: 1.1, element: 'lightning' },
  /* 3 */ { k: 'hazard', name: '초록 솥', ...FAR, windup: 0.7, recover: 0.5, at: 'target', count: 3, spread: 6, delay: 1, spec: { radius: 3.2, duration: 5, tick: 0.5, dmg: 0.13, element: 'poison', slow: 0.2, vfx: 'toxic' } },
  /* 4 */ { k: 'lob', name: '이름표 없는 병', ...FAR, windup: 0.7, recover: 0.5, count: 4, spread: 8, delay: 1.05, radius: 2.6, dmg: 0.8, element: 'poison', vfx: 'flask' },
  /* 5 */ { k: 'bite', name: '국자 맛보기', ...NEAR, windup: 0.75, recover: 0.8, arcDeg: 85, range: 8.5, dmg: 0.95, lunge: 4 },
  /* 6 */ { k: 'summon', name: '끓어 넘침', ...FAR, windup: 0.8, recover: 0.4, enemy: 'M_Bubble', count: 3, radius: 8, cap: 5 },
  /* 7 */ { k: 'charge', name: '솥 엎고 도망', ...FAR, windup: 0.95, recover: 0.9, speed: 27, distance: 26, width: 6, dmg: 1.2, knock: 3, stunSelfOnWall: 1.7 },
  /* 8 */ { k: 'nova', name: '실패작 폭발', cooldown: 1, maxRange: 16, windup: 1.1, recover: 1.2, radius: 12, rings: 1, ringGap: 0, dmg: 1.4, element: 'poison' },
  /* 9 */ { k: 'bite', name: '휘휘 젓기', ...NEAR, windup: 1.1, recover: 1, arcDeg: 360, range: 9.5, dmg: 1.1 },
];

/* ───────────────────────── 보스 정의 ───────────────────────── */

export const BOSSES: BossDef[] = [
  {
    id: 'B_T01', name: '뚜껑 열린 무쇠왕', title: '용광로 요새의 화딱지 폭군', role: 'boss', ai: 'boss',
    hp: 25, dmg: 2.2, speed: 6.5, radius: 3.2, xp: 28, mass: 16, poise: 560, rest: 1.1, music: 'boss', resist: { fire: 0.3, cold: -0.1 }, attacks: T01,
    phases: [
      { below: 1, name: '미지근', order: [1, 0, 1, 3, 1, 5, 1, 4], say: '누가 내 뚜껑을 열었느냐! 네가 열었지!' },
      { below: 0.66, name: '벌겋게', order: [1, 3, 0, 5, 2, 1, 6, 0, 2, 4], onEnter: [T01[4]], say: '김 난다! 지금 내 정수리에서 김 난다고!' },
      { below: 0.33, name: '펄펄', order: [7, 1, 4, 5, 2, 0, 7, 1, 6, 0], speedMul: 1.15, onEnter: [T01[6], T01[1]], say: '앞이 안 보인다! 그래도 박는다!' },
    ],
    juice: '#ff6a26', art: { body: '#7a2d22', face: 'angry', accent: '#ff9a3c', scale: 2.3, leaf: '#4a3a34', extra: 'helmet' },
    blurb: '화가 나면 똑바로만 달립니다. 벽을 등지고 기다렸다가 비켜서면 제 이마로 멈춥니다.',
  },
  {
    id: 'B_T02', name: '덜덜이 여제', title: '문 닫고 다니라는 빙결 여제', role: 'boss', ai: 'boss',
    hp: 26, dmg: 2.4, speed: 6, radius: 2.9, xp: 28, mass: 10, poise: 480, rest: 1, music: 'boss', resist: { cold: 0.4, fire: -0.15 }, attacks: T02,
    phases: [
      { below: 1, name: '오슬오슬', order: [0, 2, 1, 5, 2, 8, 1], say: '문. 닫. 으. 라. 했. 다.' },
      { below: 0.66, name: '으슬으슬', order: [3, 1, 2, 0, 4, 5, 1, 8, 6, 2, 1], onEnter: [T02[1]], say: '가까이 오지 마라. 아니, 추우니 가까이 와라.' },
      { below: 0.33, name: '꽁꽁', order: [2, 1, 0, 7, 4, 3, 1, 1, 2, 5], speedMul: 1.1, onEnter: [T02[2], T02[1]], say: '내 이가 부딪히는 소리를 자장가 삼아라!' },
    ],
    juice: '#a8e6f5', art: { body: '#86c9e6', face: 'calm', accent: '#e8fbff', scale: 2, leaf: '#3d6f8f', extra: 'hat' },
    blurb: '추위를 많이 타는 여제입니다. 바닥 무늬가 속이 빈 고리면 품으로, 꽉 찬 원이면 밖으로 가세요.',
  },
  {
    id: 'B_T03', name: '금칠한 한낮 대왕', title: '그늘세를 걷는 태양 폭군', role: 'boss', ai: 'boss',
    hp: 28, dmg: 2.5, speed: 6.5, radius: 3.1, xp: 29, mass: 14, poise: 520, rest: 1, music: 'boss', resist: { fire: 0.3, physical: 0.05, cold: -0.1 }, attacks: T03,
    phases: [
      { below: 1, name: '아침', order: [0, 7, 1, 3, 0, 4, 1], say: '거기 그늘에 선 자, 세금을 내라.' },
      { below: 0.66, name: '중천', order: [1, 3, 5, 0, 7, 4, 8, 2], onEnter: [T03[2]], say: '짐을 똑바로 보지 마라. 아니, 봐라! 번쩍이지 않느냐!' },
      { below: 0.33, name: '땡볕', order: [0, 1, 4, 5, 2, 7, 1, 0, 6, 3], speedMul: 1.1, onEnter: [T03[5], T03[0]], say: '금칠이 벗겨진다! 누구든 붓을 가져와라!' },
    ],
    juice: '#ffd75a', art: { body: '#e8b934', face: 'royal', accent: '#fff2b0', scale: 2.2, leaf: '#8a6a1f', extra: 'crown' },
    blurb: '광선은 멀수록 빠르고 가까울수록 느립니다. 하지만 이마에 너무 붙으면 눈이 부십니다.',
  },
  {
    id: 'B_T04', name: '메아리 대공', title: '혼잣말이 너무 긴 보랏빛 군주', role: 'boss', ai: 'boss',
    hp: 27, dmg: 2.6, speed: 7, radius: 3, xp: 29, mass: 12, poise: 520, rest: 0.9, music: 'boss', resist: { lightning: 0.3, poison: -0.1 }, attacks: T04,
    phases: [
      { below: 1, name: '혼잣말', order: [1, 0, 3, 1, 8, 2, 1, 5], say: '내 말이 맞지? 맞지? …맞지?' },
      { below: 0.66, name: '대화', order: [1, 6, 0, 8, 8, 8, 3, 4, 1, 2, 7, 5], onEnter: [T04[8], T04[8]], say: '끼어들지 마라! 아직 내 메아리 차례다!' },
      { below: 0.33, name: '합창', order: [1, 0, 1, 6, 8, 8, 5, 4, 1, 3, 2], speedMul: 1.15, onEnter: [T04[4], T04[8], T04[8], T04[8]], say: '다 같이! 맞지! 맞지! 맞지!' },
    ],
    juice: '#c79bff', art: { body: '#6d45b8', face: 'sly', accent: '#e2c8ff', scale: 2.2, leaf: '#33215e', extra: 'crystal' },
    blurb: '한 번 지나간 자리로 늦은 대답이 떨어집니다. 피한 자리를 기억하고 앞으로만 나아가세요.',
  },
  {
    id: 'B_T05', name: '뿌리 깊은 고집왕', title: '이천 년째 사춘기인 고목 대왕', role: 'boss', ai: 'boss',
    hp: 27, dmg: 2.5, speed: 4.5, radius: 3.4, xp: 30, mass: 20, poise: 600, rest: 1.05, music: 'boss', resist: { poison: 0.35, fire: -0.15 }, attacks: T05,
    phases: [
      { below: 1, name: '고집', order: [3, 0, 2, 4, 1, 3, 6], say: '싫다. 뭔지 몰라도 싫다.' },
      { below: 0.66, name: '어리광', order: [2, 0, 8, 1, 5, 4, 6, 3, 7], onEnter: [T05[2]], say: '얘들아, 나 아프다. 호 해 다오.' },
      { below: 0.33, name: '심통', order: [3, 0, 6, 1, 5, 2, 8, 7, 0, 4], speedMul: 1.15, onEnter: [T05[3], T05[5]], say: '내 나이테를 걸고 절대 사과하지 않겠다!' },
    ],
    juice: '#8fcf4a', art: { body: '#a8452f', face: 'sleepy', accent: '#d8b45a', scale: 2.5, leaf: '#3f8f3a', extra: 'crown' },
    blurb: '느리지만 부하가 많습니다. 약초 시종을 두면 다 깎은 생명력이 돌아옵니다. 새싹은 그다음입니다.',
  },
  {
    id: 'B_T06', name: '째깍 태엽 전하', title: '일 초도 안 봐주는 황동 독재자', role: 'boss', ai: 'boss',
    hp: 30, dmg: 2.5, speed: 6.5, radius: 3.2, xp: 30, mass: 18, poise: 600, rest: 0.75, music: 'boss', resist: { physical: 0.1, lightning: -0.15 }, attacks: T06,
    phases: [
      { below: 1, name: '정각', order: [0, 0, 1, 2, 7, 0, 0, 1, 4], say: '늦었다. 정확히 사 초 늦었다.' },
      { below: 0.66, name: '십오 분 전', order: [0, 1, 6, 5, 0, 0, 0, 1, 2, 4], onEnter: [T06[2]], say: '태엽을 한 바퀴 더! 휴식 시간은 삭감이다!' },
      { below: 0.33, name: '마감', order: [0, 1, 0, 0, 1, 3, 6, 7, 0, 1, 2, 4], speedMul: 1.12, onEnter: [T06[3]], say: '박자가… 박자가 어긋난다! 네 탓이다!' },
    ],
    juice: '#ffcf7a', art: { body: '#a87732', face: 'grin', accent: '#ffe2a0', scale: 2.4, leaf: '#5a3d18', extra: 'armor' },
    blurb: '짧은 "똑" 사이에 긴 "따아악"이 섞입니다. 소리를 세고, 늦게 오는 것에 맞춰 구르세요.',
  },
  {
    id: 'B_T07', name: '망토 밟은 밤백작', title: '송곳니가 흔들리는 붉은달 백작', role: 'boss', ai: 'boss',
    hp: 25, dmg: 2.6, speed: 8, radius: 2.9, xp: 30, mass: 11, poise: 480, rest: 0.85, music: 'boss', resist: { physical: 0.1, poison: 0.1, fire: -0.15 }, attacks: T07,
    phases: [
      { below: 1, name: '초대장', order: [0, 1, 2, 0, 1, 7, 8, 0, 1, 3], say: '어서 오게. 뒤를… 아니, 앞을 보게.' },
      { below: 0.66, name: '무도회', order: [0, 4, 3, 2, 0, 1, 6, 7, 5], onEnter: [T07[6]], say: '이번엔 정말 물 걸세. 이가 아프지만.' },
      { below: 0.33, name: '새벽 전', order: [0, 1, 7, 0, 4, 3, 8, 0, 1, 2, 5], speedMul: 1.15, onEnter: [T07[3], T07[0]], say: '해 뜨기 전에 끝내세! 빨래도 걷어야 하네!' },
    ],
    juice: '#d6234a', art: { body: '#6a1832', face: 'sly', accent: '#ff5a6e', scale: 2, leaf: '#2a0f1f', extra: 'bat' },
    blurb: '사라지면 내 등 뒤에서 나옵니다. 물 것인지 망토를 돌릴 것인지는 예고 모양이 말해 줍니다.',
  },
  {
    id: 'B_T08', name: '콧바람 기사왕', title: '높은 곳이 무서운 천공 기사왕', role: 'boss', ai: 'boss',
    hp: 28, dmg: 2.6, speed: 7.5, radius: 3, xp: 31, mass: 13, poise: 520, rest: 0.8, music: 'boss', resist: { lightning: 0.2, poison: -0.1 }, attacks: T08,
    phases: [
      { below: 1, name: '난간 잡기', order: [0, 0, 1, 2, 7, 0, 1, 4, 3], say: '아래는 보지 않는다. 절대로 보지 않는다.' },
      { below: 0.66, name: '손 놓기', order: [0, 0, 1, 5, 6, 2, 7, 0, 1, 3], onEnter: [T08[0], T08[1]], say: '뛰었다! 뛰어 버렸다! 멈추는 법을 모른다!' },
      { below: 0.33, name: '눈 감기', order: [0, 0, 0, 1, 5, 4, 0, 1, 6, 2, 3], speedMul: 1.12, onEnter: [T08[6]], say: '눈 감으면 안 무섭다! 아무 데나 떨어지겠다!' },
    ],
    juice: '#ff6f61', art: { body: '#c23b3b', face: 'grin', accent: '#bfe3ff', scale: 2.2, leaf: '#4a6a8f', extra: 'helmet' },
    blurb: '작은 그림자는 흘려보내고 큰 그림자를 기다리세요. 크게 떨어지면 한참 무릎을 떱니다.',
  },
  {
    id: 'B_T09', name: '짠물 든 산호 대공', title: '간을 못 맞추는 심해 대공', role: 'boss', ai: 'boss',
    hp: 29, dmg: 2.6, speed: 6, radius: 3.2, xp: 31, mass: 15, poise: 540, rest: 0.9, music: 'boss', resist: { cold: 0.25, lightning: -0.15 }, attacks: T09,
    phases: [
      { below: 1, name: '밑간', order: [0, 2, 8, 3, 0, 6, 8], say: '싱겁다. 소금을 더 쳐라.' },
      { below: 0.66, name: '간 보기', order: [8, 2, 7, 1, 6, 5, 0, 3, 4], onEnter: [T09[1]], say: '짜다! 물을 부어라! 더, 더 부어라!' },
      { below: 0.33, name: '소태', order: [0, 8, 6, 3, 1, 2, 5, 8, 0, 4], speedMul: 1.12, onEnter: [T09[8], T09[0]], say: '바다를 통째로 부었는데 왜 아직 짜지?' },
    ],
    juice: '#ff9a8a', art: { body: '#d95f55', face: 'royal', accent: '#7fe0d8', scale: 2.3, leaf: '#2f7f86', extra: 'armor' },
    blurb: '파도에는 반드시 틈이 있습니다. 먼저 틈에 서고, 그다음에 대공을 보세요.',
  },
  {
    id: 'B_T10', name: '찌릿 후광 성하', title: '머리털이 곤두선 번개 성하', role: 'boss', ai: 'boss',
    hp: 26, dmg: 2.4, speed: 7, radius: 2.9, xp: 32, mass: 9, poise: 480, float: true, rest: 0.95, music: 'boss', resist: { lightning: 0.4, physical: -0.05 }, attacks: T10,
    phases: [
      { below: 1, name: '강림', order: [0, 1, 0, 2, 0, 8, 0, 3], say: '무릎 꿇으라. 정전기 오르니 손은 대지 말라.' },
      { below: 0.66, name: '설교', order: [0, 1, 2, 5, 6, 7, 8, 4, 3], onEnter: [T10[7]], say: '내 말씀은 끝까지 따라온다. 화장실까지 따라온다.' },
      { below: 0.33, name: '접지 불량', order: [7, 0, 2, 1, 5, 0, 4, 6, 3, 8], speedMul: 1.1, onEnter: [T10[0], T10[7]], say: '찌릿! 방금 것은 나도 아팠다!' },
    ],
    juice: '#fff1a0', art: { body: '#efe0b8', face: 'calm', accent: '#7fb8ff', scale: 2.1, leaf: '#b89a4a', extra: 'halo' },
    blurb: '구슬은 나보다 느리고 크게 돕니다. 벽이나 피뢰침까지 데려가 버리거나 크게 돌아 흘리세요.',
  },
  {
    id: 'B_T11', name: '달그락 뼈대왕', title: '가문에 뼈대만 남은 납골성주', role: 'boss', ai: 'boss',
    hp: 24, dmg: 2.7, speed: 5.5, radius: 3.1, xp: 32, mass: 15, poise: 560, rest: 0.9, music: 'boss', guard: { arcDeg: 130, reduce: 0.6 }, resist: { cold: 0.15, poison: 0.25, fire: -0.1 }, attacks: T11,
    phases: [
      { below: 1, name: '족보', order: [0, 1, 2, 0, 1, 5, 3], say: '우리 가문으로 말할 것 같으면… 달그락.' },
      { below: 0.66, name: '종친', order: [4, 0, 1, 7, 2, 3, 8, 0, 6, 1], onEnter: [T11[4]], say: '삼촌! 고모! 조카사위! 일어나 보시오!' },
      { below: 0.33, name: '가세 기욺', order: [0, 2, 1, 3, 0, 1, 7, 6, 4, 2, 8], speedMul: 1.15, onEnter: [T11[7]], say: '갈비뼈 하나가 어디 갔지? 아무도 움직이지 마라!' },
    ],
    juice: '#efe6cf', art: { body: '#cfc3a8', face: 'skull', accent: '#8fb0d6', scale: 2.3, leaf: '#5f5a4a', extra: 'shield' },
    blurb: '앞은 방패, 뒤는 뼈입니다. 내려찍기를 흘리고 돌아 들어가되 "뒤통수에도 눈"은 물러서세요.',
  },
  {
    id: 'B_T12', name: '바닥 꺼뜨린 흑요왕', title: '허락 없이 땅을 가른 집주인', role: 'boss', ai: 'boss',
    hp: 30, dmg: 2.7, speed: 6.5, radius: 3.3, xp: 33, mass: 16, poise: 580, rest: 0.95, music: 'boss', resist: { fire: 0.3, cold: -0.15 }, attacks: T12,
    phases: [
      { below: 1, name: '측량', order: [0, 2, 0, 6, 4, 0], say: '여기까지 내 땅, 거기도 내 땅이다.' },
      { below: 0.66, name: '굴착', order: [1, 2, 3, 0, 6, 4, 8, 7, 5], onEnter: [T12[1]], say: '발밑 조심해라. 어제 공사를 시작했다.' },
      { below: 0.33, name: '붕괴', order: [0, 6, 4, 1, 3, 2, 7, 0, 5, 4], speedMul: 1.15, onEnter: [T12[7]], say: '설 자리가 없다고? 나도 없다!' },
    ],
    juice: '#ff7a3c', art: { body: '#2e2638', face: 'angry', accent: '#ff6a2a', scale: 2.5, leaf: '#17121f', extra: 'lava' },
    blurb: '갈라진 금은 오래 남습니다. 구석으로 몰아 깔게 하고 가운데를 아껴 두세요.',
  },
  {
    id: 'B_T13', name: '쉿, 사서 폐하', title: '연체료로 왕국을 산 사서왕', role: 'boss', ai: 'boss',
    hp: 26, dmg: 2.6, speed: 5.5, radius: 2.9, xp: 33, mass: 9, poise: 480, float: true, rest: 0.95, music: 'boss', resist: { cold: 0.25, fire: -0.15 }, attacks: T13,
    phases: [
      { below: 1, name: '열람', order: [0, 8, 1, 0, 6, 2, 7], say: '쉿. 터질 때도 조용히 터지십시오.' },
      { below: 0.66, name: '연체', order: [3, 1, 4, 5, 0, 7, 2, 6, 8], onEnter: [T13[5]], say: '삼백 년 연체입니다. 이자는 과즙으로 받습니다.' },
      { below: 0.33, name: '폐관', order: [2, 6, 3, 5, 1, 7, 0, 4, 3, 8], speedMul: 1.1, onEnter: [T13[5], T13[0]], say: '폐관합니다! 모든 글자는 자리로 돌아가십시오!' },
    ],
    juice: '#9fc0ff', art: { body: '#5472bd', face: 'cyclops', accent: '#f0e2b8', scale: 2, leaf: '#2a3560', extra: 'hat' },
    blurb: '글자는 느리고 줄 사이는 넓습니다. 뒤로 달아나지 말고 한 발만 옆으로 옮기세요.',
  },
  {
    id: 'B_T14', name: '별점 보는 까만 점성왕', title: '오늘 운세가 나쁜 별자리 암군', role: 'boss', ai: 'boss',
    hp: 31, dmg: 2.7, speed: 7, radius: 3.2, xp: 34, mass: 14, poise: 560, rest: 0.8, music: 'boss', resist: { lightning: 0.2, cold: 0.2, poison: -0.1 }, attacks: T14,
    phases: [
      { below: 1, name: '길일', order: [0, 8, 3, 1, 0, 4, 3, 7], say: '오늘의 운세. 당신, 터짐.' },
      { below: 0.66, name: '흉일', order: [0, 2, 8, 6, 5, 0, 1, 4, 3, 7], onEnter: [T14[0]], say: '이상하군. 내 운세에 네가 나온다.' },
      { below: 0.33, name: '대흉', order: [0, 1, 2, 5, 0, 4, 7, 3, 0, 8], speedMul: 1.12, onEnter: [T14[5], T14[0]], say: '별이여, 다시 봐 다오! 점괘를 바꿔 다오!' },
    ],
    juice: '#8fa0ff', art: { body: '#26306b', face: 'ghost', accent: '#ffe58a', scale: 2.5, leaf: '#141a3d', extra: 'crown' },
    blurb: '별은 천천히 퍼지고 별 사이는 점점 넓어집니다. 한 칸을 골라 별과 함께 걸어 나오세요.',
  },
  {
    id: 'B_T15', name: '엎지른 연금 대왕', title: '계량을 안 하는 비밀 요새의 폭군', role: 'boss', ai: 'boss',
    hp: 33, dmg: 2.8, speed: 6.5, radius: 3.4, xp: 36, mass: 18, poise: 620, rest: 0.9, music: 'boss', resist: { poison: 0.25, physical: 0.05 }, attacks: T15,
    phases: [
      { below: 1, name: '조리법대로', order: [0, 1, 2, 3, 5, 4, 5], say: '빨강 다음 파랑, 파랑 다음 노랑… 그다음이 뭐더라?' },
      { below: 0.66, name: '거꾸로', order: [3, 2, 1, 0, 7, 5, 6, 8], onEnter: [T15[8]], say: '책을 거꾸로 들고 있었군. 다시!' },
      { below: 0.33, name: '눈대중', order: [1, 0, 3, 2, 7, 4, 2, 1, 5, 6, 8], speedMul: 1.12, onEnter: [T15[6], T15[1]], say: '계량은 겁쟁이나 하는 것이다!' },
    ],
    juice: '#b8f06a', art: { body: '#6b7a4f', face: 'dumb', accent: '#d9ff7a', scale: 2.6, leaf: '#33402a', extra: 'smoke' },
    blurb: '솥마다 모양이 다릅니다. 빨강은 옆으로, 파랑은 품으로, 노랑은 비켜서고, 초록은 벗어나세요. 남은 것은 순서입니다.',
  },
];

/** 30웨이브 보스부터 붙는 네 번째 국면. 배운 공격의 새 순서에 전장 규칙의 한 수가 섞인다. */
export const BOSS_ENCORES: Record<string, BossPhase> = {
  B_T01: { below: 0.15, name: '녹아내림', order: [7, 7, 1, 4, 8, 2, 5, 0], speedMul: 1.2, onEnter: [T01[4]], say: '뚜껑 따위 이제 필요 없다!' },
  B_T02: { below: 0.15, name: '동파', order: [1, 2, 9, 1, 7, 0, 2, 2, 1], speedMul: 1.15, onEnter: [T02[7]], say: '이제는 안 춥다. 아무것도 안 느껴진다.' },
  B_T03: { below: 0.15, name: '백야', order: [2, 4, 1, 9, 7, 0, 3, 2], speedMul: 1.15, onEnter: [T03[4]], say: '해는 지지 않는다! 질 줄을 모른다!' },
  B_T04: { below: 0.15, name: '끝말', order: [1, 0, 8, 8, 8, 6, 9, 5, 4], speedMul: 1.2, onEnter: [T04[8], T04[8], T04[8]], say: '마지막 말은 내가 한다! 한다! 한다!' },
  B_T05: { below: 0.15, name: '떼쓰기', order: [0, 6, 2, 9, 1, 0, 7, 5, 6], speedMul: 1.25, onEnter: [T05[2], T05[3]], say: '드러눕겠다! 정말로 드러눕겠다!' },
  B_T06: { below: 0.15, name: '초읽기', order: [0, 0, 1, 1, 8, 0, 1, 3, 0, 0, 1, 2], speedMul: 1.2, onEnter: [T06[3]], say: '셋, 하나, 둘… 아니 이게 왜?' },
  B_T07: { below: 0.15, name: '앙코르', order: [0, 4, 0, 1, 9, 3, 2, 0, 1, 0, 4], speedMul: 1.2, onEnter: [T07[5]], say: '커튼이 아직 안 내려왔네!' },
  B_T08: { below: 0.15, name: '자유낙하', order: [0, 0, 0, 0, 1, 8, 5, 6, 4], speedMul: 1.2, onEnter: [T08[0], T08[0], T08[1]], say: '생각보다… 재미있구나!' },
  B_T09: { below: 0.15, name: '만조', order: [8, 0, 6, 1, 2, 9, 3, 8, 8], speedMul: 1.2, onEnter: [T09[1]], say: '그냥 다 바다로 하자!' },
  B_T10: { below: 0.15, name: '과전압', order: [7, 0, 3, 5, 9, 1, 2, 0, 4], speedMul: 1.15, onEnter: [T10[7], T10[0]], say: '후광이 안 꺼진다! 누가 좀 꺼 다오!' },
  B_T11: { below: 0.15, name: '멸문', order: [2, 0, 1, 9, 2, 3, 1, 7, 0], speedMul: 1.2, onEnter: [T11[2]], say: '나 하나면 가문은 충분하다!' },
  B_T12: { below: 0.15, name: '철거', order: [4, 0, 6, 9, 7, 1, 4, 3, 2], speedMul: 1.2, onEnter: [T12[7]], say: '집이 없으면 집주인도 아니다!' },
  B_T13: { below: 0.15, name: '금서', order: [3, 6, 2, 9, 5, 1, 8, 0], speedMul: 1.15, onEnter: [T13[6]], say: '이 책만은 읽지 말라 했거늘!' },
  B_T14: { below: 0.15, name: '개기식', order: [0, 2, 9, 7, 1, 3, 4, 5], speedMul: 1.2, onEnter: [T14[0]], say: '점괘를 찢었다. 이제 아무도 모른다.' },
  B_T15: { below: 0.15, name: '전부 다', order: [2, 1, 3, 0, 9, 8, 7, 5], speedMul: 1.2, onEnter: [T15[8]], say: '한 솥에 다 부으면 되는 것을!' },
};

/* ───────────────────────── 전장 규칙과 엮인 한 수 ───────────────────────── */

export interface BossRuleMove {
  /** attacks의 번호. 20웨이브 보스부터 순서에 섞인다(bossPhases) */ attack: number;
  /** 이 공격의 빈틈(recover)이 시작될 때 전장 규칙을 부르는 방식. 'attack'은 공격 자체가 규칙이라 부르지 않는다 */
  call: 'nextVent' | 'crack' | 'sandstorm' | 'restoreCrystals' | 'reverseGears' | 'bloodmoon' | 'gust' | 'tide' | 'lightning' | 'bonePiles' | 'closeRifts' | 'openTomes' | 'stars' | 'turnBrew' | 'attack';
  /** 부른 효과의 지속 시간(초) 또는 개수. 규칙의 예고 시간은 그대로다 */ amount?: number;
  /** 도감과 첫 만남 안내 */ text: string;
}
/** 규칙이 꺼져 있으면 공격만 하고 부르지 않는다. 주기가 있는 규칙은 부른 뒤 주기를 새로 센다. */
export const BOSS_RULE_MOVES: Readonly<Record<string, BossRuleMove>> = {
  B_T01: { attack: 8, call: 'nextVent', amount: 1, text: '굴뚝을 구르면 다음 분출구가 앞당겨 달아오릅니다.' },
  B_T02: { attack: 9, call: 'crack', amount: 1, text: '썰매가 멈추면 내 발밑 얼음에 금이 갑니다.' },
  B_T03: { attack: 9, call: 'sandstorm', amount: 4, text: '아지랑이 바퀴가 끝나면 4초짜리 모래폭풍이 붑니다.' },
  B_T04: { attack: 9, call: 'restoreCrystals', text: '깨진 수정이 모두 다시 섭니다. 메아리에 맞으면 또 터집니다.' },
  B_T05: { attack: 9, call: 'attack', text: '밟거나 때리지 않은 씨앗은 새싹이 됩니다.' },
  B_T06: { attack: 8, call: 'reverseGears', amount: 6, text: '거꾸로 치는 종이 울리면 톱니판이 6초 동안 반대로 돕니다.' },
  B_T07: { attack: 9, call: 'bloodmoon', amount: 6, text: '붉은달이 앞당겨 6초 동안 뜹니다. 나도 흡수할 수 있습니다.' },
  B_T08: { attack: 8, call: 'gust', amount: 3, text: '바람 탄 착지 뒤에는 돌풍이 붑니다.' },
  B_T09: { attack: 9, call: 'tide', amount: 5, text: '물 가득 파도를 보내면 5초짜리 밀물이 찹니다.' },
  B_T10: { attack: 9, call: 'lightning', amount: 3, text: '말씀이 끝나면 벼락 세 줄기가 피뢰침에 떨어집니다.' },
  B_T11: { attack: 9, call: 'bonePiles', amount: 3, text: '관짝이 떨어진 둘레에 뼈 무더기 셋이 남습니다. 일어나기 전에 때리세요.' },
  B_T12: { attack: 9, call: 'closeRifts', amount: 4, text: '담장을 넘으면 균열문이 4초 동안 닫힙니다.' },
  B_T13: { attack: 9, call: 'openTomes', amount: 2, text: '책장을 흘리면 책 두 권이 바로 펼쳐집니다.' },
  B_T14: { attack: 9, call: 'stars', amount: 3, text: '나선이 끝나면 별 셋이 앞당겨 떨어집니다.' },
  B_T15: { attack: 9, call: 'turnBrew', text: '솥을 저으면 탕약이 바로 한 칸 옮겨 갑니다.' },
};
/** 이 보스와 싸우는 동안 벼락 규칙의 낙하점을 언제나 가장 가까운 피뢰침으로 옮긴다(보스의 예고와 구분되게). */
export const BOSS_RODS_ONLY: readonly string[] = ['B_T10'];

/** 다른 적의 회복·보호막이 보스에게 들어갈 때의 배율. 약초 시종 하나의 18% 회복은 보스에게 1.8%다. */
export const BOSS_HEAL_MUL = 0.1;
/** AI_TUNING.boss 위에 얕게 덮어쓴다. 적지 않은 보스는 기본값 그대로다. */
export const BOSS_TUNING: Readonly<Record<string, Partial<AiTuning>>> = {
  B_T04: { blink: { markSec: 0.5, appearHold: 0.35, appearStunMul: 1.5, appearStunSec: 0.5, behindBias: 0 } },
  B_T05: { turnDeg: 140, band: [0, 7] },
  B_T07: { turnDeg: 360, blink: { markSec: 0.5, appearHold: 0, appearStunMul: 1.5, appearStunSec: 0.5, behindBias: 1 } },
  B_T10: { band: [6, 12], lead: 0 },
  B_T11: { turnDeg: 95, guard: { openIn: ['recover'], openWhile: ['stun', 'freeze', 'root'], pushback: 0, coverAllies: 0 } },
  B_T13: { band: [8, 14], lead: 0 },
  B_T14: { band: [4, 9] },
};

/* ───────────────────────── 재등장 규칙 ───────────────────────── */

export interface BossTier {
  /** 1 = 10웨이브, 2 = 20웨이브 … */ tier: number; /** 공격 사이 쉬는 시간 배율 */ restMul: number; /** 예고 시간 배율 */ windupMul: number;
  /** 두 번째 국면부터 문턱에 더하는 값 */ phaseShift: number; /** 네 번째 국면 */ encore: boolean; /** 순서를 앞으로 돌리는 칸 */ rotate: number;
  /** 이 번호의 국면부터 전장 규칙의 한 수를 섞는다(0부터, 9는 섞지 않음) */ ruleFrom: number;
}
/** 배율을 곱한 뒤에도 예고는 이보다 짧아지지 않는다. */
export const BOSS_WINDUP_MIN = 0.5;
const TIERS: readonly BossTier[] = [
  { tier: 1, restMul: 1, windupMul: 1, phaseShift: 0, encore: false, rotate: 0, ruleFrom: 9 },
  { tier: 2, restMul: 0.88, windupMul: 1, phaseShift: 0.04, encore: false, rotate: 2, ruleFrom: 2 },
  { tier: 3, restMul: 0.78, windupMul: 0.96, phaseShift: 0.06, encore: true, rotate: 0, ruleFrom: 1 },
  { tier: 4, restMul: 0.7, windupMul: 0.93, phaseShift: 0.08, encore: true, rotate: 3, ruleFrom: 0 },
  { tier: 5, restMul: 0.62, windupMul: 0.9, phaseShift: 0.1, encore: true, rotate: 1, ruleFrom: 0 },
];
/** 그 웨이브 보스의 난이도 단계. 50웨이브 뒤로는 생명력·피해 곡선이 맡고 간격은 조금씩만 준다. */
export function bossTier(wave: number): BossTier {
  const tier = Math.max(1, Math.floor(wave / 10));
  if (tier <= TIERS.length) return TIERS[tier - 1];
  const over = tier - TIERS.length;
  return { tier, restMul: Math.max(0.5, 0.62 - over * 0.02), windupMul: Math.max(0.85, 0.9 - over * 0.01), phaseShift: 0.1, encore: true, rotate: tier % 4, ruleFrom: 0 };
}
/** 그 웨이브에서 쓰는 국면 목록. 시뮬레이션은 def.phases 대신 이것을 쓴다. */
export function bossPhases(def: BossDef, wave: number): BossPhase[] {
  const t = bossTier(wave);
  const rule = BOSS_RULE_MOVES[def.id];
  const out = def.phases.map((p, i): BossPhase => {
    const add = rule !== undefined && i >= t.ruleFrom;
    // 순서의 끝과 처음 사이에 넣어 이어지던 짝(사라짐 → 물기)을 끊지 않는다
    const order = add ? [...p.order, rule.attack] : p.order;
    const cut = t.rotate % p.order.length;
    return {
      ...p, below: i === 0 ? p.below : p.below + t.phaseShift, order: [...order.slice(cut), ...order.slice(0, cut)],
      ...(add ? { onEnter: [...(p.onEnter ?? []), def.attacks[rule.attack]] } : {}),
    };
  });
  const encore = BOSS_ENCORES[def.id];
  if (t.encore && encore) out.push(encore);
  return out;
}
/** 단계를 반영한 예고 시간 */
export const bossWindup = (windup: number, wave: number): number => Math.max(BOSS_WINDUP_MIN, windup * bossTier(wave).windupMul);
/** 단계와 국면을 반영한 공격 사이 쉬는 시간 */
export const bossRest = (def: BossDef, wave: number, speedMul = 1): number => (def.rest * bossTier(wave).restMul) / speedMul;

/* ───────────────────────── 생명력과 시간 ───────────────────────── */

/** 보스 생명력의 깊이 배율. 일반 적의 depthLife 대신 쓴다. 구간 레벨이 이미 오르므로 완만하고 30웨이브에서 멈춘다. */
export const bossDepthLife = (wave: number): number => 1.95 * 1.006 ** (Math.min(30, Math.max(1, wave)) - 1);
/** 보스의 최대 생명력. level은 구간 레벨 */
export const bossLife = (def: BossDef, level: number, wave: number): number => enemyLife(level) * def.hp * bossDepthLife(wave);
const TIME_GOAL = [60, 65, 80, 105, 140] as const;
/** 혼자 싸울 때 처치 시간의 목표 상한(초). 만렙 영웅이 가장 단단한 보스(T15 과숙)를 잡는 시간에 맞췄다. 수확 게이지의 보스 시간 보너스도 이 값을 쓴다. */
export const bossTimeGoal = (wave: number): number => TIME_GOAL[Math.min(TIME_GOAL.length, Math.max(1, Math.floor(wave / 10))) - 1];

/** 보스마다 하나뿐인 핵심 질문. 등장 안내와 도감에 쓴다. */
export const BOSS_QUESTIONS: Record<string, string> = {
  B_T01: '들이받기를 벽으로 유인할 수 있는가',
  B_T02: '이번 파동은 품 안이 안전한가, 밖이 안전한가',
  B_T03: '광선과 같은 쪽으로 얼마나 가까이 돌 것인가',
  B_T04: '방금 피한 자리를 기억하는가',
  B_T05: '무엇을 먼저 벨 것인가',
  B_T06: '늦게 오는 박자를 기다릴 수 있는가',
  B_T07: '사라지면 어디서 나타나는가',
  B_T08: '몇 번째 착지에 파고들 것인가',
  B_T09: '밀려오는 벽의 틈은 어디인가',
  B_T10: '따라오는 것을 어디에 버릴 것인가',
  B_T11: '언제 등 뒤로 돌 것인가',
  B_T12: '남은 바닥을 어떻게 아껴 쓸 것인가',
  B_T13: '탄과 탄 사이로 한 발 옮길 수 있는가',
  B_T14: '퍼지는 별밭에서 어느 칸에 머물 것인가',
  B_T15: '네 솥의 순서를 외웠는가',
};
