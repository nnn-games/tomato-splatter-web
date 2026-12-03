// 보스를 뺀 적 35종(토마토 26, 소환물 9)의 수치·공격·그림 매개변수. 움직임 규칙은 enemyAi.ts, 정예 변형은 eliteMods.ts가 소유한다.
// hp·dmg·xp는 baseline(enemyLife·enemyHit·enemyXp)에 곱하고 speed는 스터드/초다. 거리(minRange·maxRange·range)는 적 중심에서 영웅 중심까지 잰다.
// 한 타의 세기 = def.dmg × attack.dmg. 정예가 아닌 적은 2.2를 넘기지 않는다(docs/06-enemies.md 공격 규칙).
// windup이 0이면 이동을 멈추지 않고 바로 실행한다(발자국). onDeath.windup은 죽은 자리에 남는 예고 시간이다.
import type { EnemyDef } from '@/core/contracts';

/* ───────────────────────── 일반 등급 ───────────────────────── */

const NORMAL: readonly EnemyDef[] = [
  {
    id: 'N_Cherry', name: '또르르 방울이', role: 'normal', ai: 'chaser', hp: 0.4, dmg: 0.6, speed: 10.2, radius: 0.8, xp: 0.45, mass: 0.6, poise: 12,
    attacks: [{ k: 'bite', name: '꽉 물기', cooldown: 1.2, maxRange: 2.9, windup: 0.45, recover: 0.45, arcDeg: 70, range: 3.2, dmg: 1, lunge: 0.5 }],
    juice: '#ff0000', art: { body: '#e8323c', face: 'grin', accent: '#ff8a7a', scale: 0.75, leaf: '#5fae3f', extra: 'none' },
    blurb: '작고 빠르고 많아요. 하나씩 보면 우습지만 사방을 채우면 우습지 않습니다. 넓게 베세요.',
  },
  {
    id: 'N_Red', name: '붉은 심술이', role: 'normal', ai: 'chaser', hp: 1, dmg: 1, speed: 9, radius: 1.1, xp: 1, mass: 1, poise: 26,
    attacks: [{ k: 'bite', name: '심술 물기', cooldown: 1.2, maxRange: 3.3, windup: 0.5, recover: 0.5, arcDeg: 80, range: 3.6, dmg: 1, lunge: 0.6 }],
    juice: '#ff0000', art: { body: '#d7262e', face: 'angry', accent: '#ff6a5a', scale: 1, leaf: '#4f9a3a', extra: 'none' },
    blurb: '입을 크게 벌리면 곧 뭅니다. 벌린 순간 옆으로 비키거나 먼저 베세요.',
  },
  {
    id: 'N_RedGreen', name: '덜 익은 폴짝이', role: 'normal', ai: 'leaper', hp: 0.9, dmg: 1, speed: 8.5, radius: 1.1, xp: 1.1, mass: 0.9, poise: 26,
    attacks: [
      { k: 'leap', name: '풋내기 점프', cooldown: 3.2, minRange: 4, maxRange: 11, weight: 3, windup: 0.5, recover: 0.8, time: 0.55, radius: 2.6, dmg: 1.2 },
      { k: 'bite', name: '떫은 물기', cooldown: 1.4, maxRange: 3.3, weight: 1, windup: 0.5, recover: 0.5, arcDeg: 70, range: 3.5, dmg: 0.8 },
    ],
    juice: '#ff0000', art: { body: '#b8432f', face: 'dumb', accent: '#7cb04a', scale: 1, leaf: '#6fc046', extra: 'none' },
    blurb: '웅크리면 바닥에 떨어질 자리가 보입니다. 그 자리만 비우고, 착지한 뒤 벌렁 넘어져 있을 때 베세요.',
  },
  {
    id: 'N_RedYellow', name: '들이받는 노을이', role: 'normal', ai: 'charger', hp: 1.1, dmg: 1.1, speed: 8, radius: 1.15, xp: 1.2, mass: 1.3, poise: 26,
    attacks: [
      { k: 'charge', name: '노을 박치기', cooldown: 3.8, minRange: 5, maxRange: 15, weight: 3, windup: 0.65, recover: 0.9, speed: 18, distance: 15, width: 2.2, dmg: 1.4, knock: 2.5, stunSelfOnWall: 1.4 },
      { k: 'bite', name: '머리 들이밀기', cooldown: 1.6, maxRange: 3.2, weight: 1, windup: 0.5, recover: 0.6, arcDeg: 60, range: 3.4, dmg: 0.8 },
    ],
    juice: '#cf6b13', art: { body: '#e0792a', face: 'angry', accent: '#ffd24a', scale: 1, leaf: '#6d8f35', extra: 'none' },
    blurb: '발을 구르며 곧은 길을 그립니다. 길 밖으로 한 걸음이면 되고, 벽에 부딪치면 어질어질해집니다.',
  },
  {
    id: 'N_Frozen', name: '꽁꽁이', role: 'normal', ai: 'chaser', hp: 1.2, dmg: 0.9, speed: 7.6, radius: 1.1, xp: 1.15, mass: 1.2, poise: 26, resist: { cold: 0.6, fire: -0.25 },
    attacks: [{ k: 'bite', name: '시린 이빨', cooldown: 1.5, maxRange: 3.3, windup: 0.6, recover: 0.6, arcDeg: 90, range: 3.7, dmg: 0.9, status: [{ id: 'chill', chance: 1, duration: 2.5, power: 0.2, stacks: 1 }] }],
    onDeath: { k: 'hazard', name: '녹은 자리', cooldown: 0, maxRange: 99, windup: 0, recover: 0, at: 'self', count: 1, spread: 0, delay: 0.35, spec: { radius: 2.4, duration: 2.5, tick: 0.5, dmg: 0, element: 'cold', slow: 0.3, vfx: 'frostPatch' } },
    juice: '#2dcccf', art: { body: '#7fd6e6', face: 'sleepy', accent: '#e6fbff', scale: 1, leaf: '#a9e3d8', extra: 'none' },
    blurb: '물리면 몸이 굳고, 터진 자리도 발을 붙잡습니다. 길목이 아닌 곳에서 터뜨리세요.',
  },
  {
    id: 'N_RedBlack', name: '부글이', role: 'normal', ai: 'bomber', hp: 0.8, dmg: 1.2, speed: 9.4, radius: 1.15, xp: 1.2, mass: 0.9, poise: 22, resist: { fire: 0.25, cold: -0.2 },
    attacks: [{ k: 'nova', name: '속 터지기', cooldown: 9, maxRange: 3, windup: 1.1, recover: 0, radius: 4.2, rings: 1, ringGap: 0, dmg: 1.7, element: 'fire' }],
    onDeath: { k: 'nova', name: '남은 심지', cooldown: 0, maxRange: 99, windup: 0.6, recover: 0, radius: 3.6, rings: 1, ringGap: 0, dmg: 1.1, element: 'fire' },
    juice: '#ff0000', art: { body: '#6e1f24', face: 'angry', accent: '#ff7a2b', scale: 1, leaf: '#3c4a2a', extra: 'smoke' },
    blurb: '가까이 오면 심지가 탑니다. 터지면 옆의 토마토도 함께 다칩니다. 무리 한가운데서 터뜨려 주세요.',
  },
  {
    id: 'N_Black', name: '슬쩍이', role: 'normal', ai: 'trickster', hp: 0.85, dmg: 1.1, speed: 9, radius: 1.05, xp: 1.25, mass: 0.8, poise: 20, resist: { lightning: -0.2 },
    attacks: [
      { k: 'blink', name: '그림자 밟기', cooldown: 4.5, minRange: 5, maxRange: 16, weight: 3, windup: 0.55, recover: 0.15, toward: 'player', distance: 4 },
      { k: 'bite', name: '뒤통수 깨물기', cooldown: 1.6, maxRange: 3.3, weight: 2, windup: 0.5, recover: 0.8, arcDeg: 80, range: 3.6, dmg: 1.2, lunge: 0.6 },
      { k: 'blink', name: '줄행랑', cooldown: 7, maxRange: 4, weight: 1, windup: 0.4, recover: 0.2, toward: 'away', distance: 8 },
    ],
    juice: '#161615', art: { body: '#3a3440', face: 'sly', accent: '#b06bff', scale: 1, leaf: '#2f3a33', extra: 'none' },
    blurb: '몸이 흐려지면 내 뒤에 보랏빛 원이 뜹니다. 돌아서서 나타나는 순간 베세요.',
  },
  {
    id: 'N_Smoke', name: '뭉게이', role: 'ranged', ai: 'ranged', hp: 0.85, dmg: 1, speed: 9, radius: 1.1, xp: 1.2, mass: 0.7, poise: 20, float: true,
    attacks: [
      { k: 'lob', name: '연기 던지기', cooldown: 2.3, minRange: 5, maxRange: 30, windup: 0.55, recover: 0.6, count: 1, spread: 0, delay: 0.7, radius: 3.4, dmg: 1, element: 'physical', leaves: { radius: 3, duration: 2.5, tick: 0.5, dmg: 0.1, element: 'physical', slow: 0.2, vfx: 'smoke' }, vfx: 'smokeBall' },
    ],
    juice: '#5f5f5b', art: { body: '#8b8b84', face: 'calm', accent: '#d7d2c2', scale: 1, leaf: '#6e7460', extra: 'smoke' },
    blurb: '동그란 그림자가 떨어질 자리입니다. 연기는 잠시 남으니 싸울 자리를 새로 고르세요.',
  },
  {
    id: 'N_Stone', name: '돌머리', role: 'normal', ai: 'shielder', hp: 1.6, dmg: 1.1, speed: 6.8, radius: 1.25, xp: 1.5, mass: 2.6, poise: 50, resist: { poison: 0.3, lightning: -0.15 }, guard: { arcDeg: 130, reduce: 0.75 },
    attacks: [{ k: 'bite', name: '이마로 찧기', cooldown: 2.2, maxRange: 3.5, windup: 0.7, recover: 1, arcDeg: 100, range: 4, dmg: 1.3 }],
    juice: '#624d33', art: { body: '#8a7355', face: 'dumb', accent: '#c9b48a', scale: 1.05, leaf: '#6f7a4c', extra: 'shield' },
    blurb: '앞은 돌, 뒤는 말랑. 느리게 도니 옆으로 돌아가세요. 찧고 난 뒤에는 앞도 열립니다.',
  },
];

/* ───────────────────────── 은 등급 ───────────────────────── */

const SILVER: readonly EnemyDef[] = [
  {
    id: 'S_Leaf', name: '잎사귀 할멈', role: 'ranged', ai: 'healer', hp: 1.1, dmg: 0.7, speed: 8.4, radius: 1.2, xp: 1.6, mass: 0.9, poise: 20, resist: { poison: 0.5, fire: -0.3 },
    attacks: [
      { k: 'buff', name: '즙 나눠 주기', cooldown: 5.5, maxRange: 30, weight: 4, windup: 1.2, recover: 0.6, radius: 8, duration: 0.5, healPct: 0.18 },
      { k: 'shot', name: '잎 날리기', cooldown: 2.8, maxRange: 16, weight: 1, windup: 0.55, recover: 0.5, count: 2, spreadDeg: 24, speed: 12, radius: 0.5, life: 1.6, dmg: 0.8, element: 'poison', vfx: 'leaf' },
    ],
    juice: '#1b8d09', art: { body: '#4f9c3a', face: 'calm', accent: '#b9e27a', scale: 1.15, leaf: '#8ed65a', extra: 'hat' },
    blurb: '초록 원이 퍼지면 다친 토마토가 아뭅니다. 길게 외우니 기절이나 밀치기로 끊으세요. 제일 먼저 잡을 것.',
  },
  {
    id: 'S_Silver', name: '은껍데기', role: 'normal', ai: 'chaser', hp: 2.2, dmg: 1.1, speed: 8, radius: 1.3, xp: 2, mass: 1.8, poise: 40, resist: { physical: 0.15, fire: 0.1, cold: 0.1, lightning: -0.2 },
    attacks: [
      { k: 'bite', name: '쇠맛 물기', cooldown: 1.4, maxRange: 3.6, weight: 3, windup: 0.5, recover: 0.5, arcDeg: 90, range: 3.9, dmg: 1.1, lunge: 0.6 },
      { k: 'bite', name: '몸통 휘두르기', cooldown: 4.5, maxRange: 3.8, weight: 2, windup: 0.8, recover: 0.8, arcDeg: 360, range: 4.2, dmg: 1.3 },
    ],
    juice: '#606e7a', art: { body: '#9aa8b4', face: 'angry', accent: '#e4eef5', scale: 1.2, leaf: '#7d8a80', extra: 'helmet' },
    blurb: '잘 안 터집니다. 몸을 웅크리면 한 바퀴 휘두르니 한 걸음 물러섰다 들어가세요.',
  },
  {
    id: 'S_Cactus', name: '따끔이', role: 'ranged', ai: 'turret', hp: 1.7, dmg: 0.9, speed: 2.5, radius: 1.3, xp: 1.7, mass: 3, poise: 36, resist: { poison: 0.4, cold: -0.2 },
    attacks: [
      { k: 'shot', name: '세 갈래 가시', cooldown: 2.6, minRange: 4, maxRange: 22, weight: 3, windup: 0.6, recover: 0.6, count: 3, spreadDeg: 36, speed: 14, radius: 0.45, life: 1.7, dmg: 0.9, element: 'physical', vfx: 'thorn' },
      { k: 'shot', name: '가시 부풀리기', cooldown: 4, maxRange: 5, weight: 4, windup: 0.85, recover: 0.9, count: 8, spreadDeg: 360, speed: 10, radius: 0.45, life: 0.8, dmg: 1, element: 'physical', vfx: 'thorn' },
    ],
    juice: '#28d10e', art: { body: '#3fae3a', face: 'dumb', accent: '#f2f0c0', scale: 1.2, leaf: '#f07aa0', extra: 'cactus' },
    blurb: '붙박이 가시 포대. 가까이 가면 부풀었다 사방으로 쏩니다. 부푼 순간 구르고, 쪼그라들면 베세요.',
  },
  {
    id: 'S_Ghost', name: '으스스 과육', role: 'ranged', ai: 'kiter', hp: 0.95, dmg: 1, speed: 9, radius: 1.2, xp: 1.6, mass: 0.6, poise: 20, float: true, resist: { physical: 0.2, poison: 0.5, fire: -0.2, lightning: -0.2 },
    attacks: [
      { k: 'shot', name: '따라오는 한숨', cooldown: 3.4, minRange: 4, maxRange: 20, weight: 3, windup: 0.7, recover: 0.6, count: 1, spreadDeg: 0, speed: 8.5, radius: 0.9, life: 3, dmg: 1.2, element: 'cold', homingDeg: 70, vfx: 'ghostOrb' },
      { k: 'nova', name: '서늘한 비명', cooldown: 6, maxRange: 4, weight: 2, windup: 0.75, recover: 0.8, radius: 4.2, rings: 1, ringGap: 0, dmg: 0.6, element: 'cold', status: [{ id: 'fear', chance: 1, duration: 0.7 }] },
    ],
    juice: '#b0cadf', art: { body: '#c9dcec', face: 'ghost', accent: '#8fb4e0', scale: 1.3, leaf: '#a9c0b8', extra: 'none' },
    blurb: '다가가면 물러나고 느린 혼불을 보냅니다. 구석으로 몰되 비명 원이 뜨면 한 번 빠지세요.',
  },
  {
    id: 'S_Bat', name: '푸드덕이', role: 'normal', ai: 'orbiter', hp: 0.6, dmg: 0.9, speed: 11, radius: 0.9, xp: 1.1, mass: 0.5, poise: 14, float: true,
    attacks: [{ k: 'charge', name: '급강하', cooldown: 3.2, minRange: 4, maxRange: 13, windup: 0.6, recover: 0.8, speed: 22, distance: 14, width: 1.8, dmg: 1.1, knock: 0.8 }],
    juice: '#101214', art: { body: '#352f3d', face: 'sly', accent: '#e0503e', scale: 0.8, leaf: '#3c4636', extra: 'bat' },
    blurb: '머리 위를 돌다 멈추면 곧 내리꽂습니다. 지나간 뒤 낮게 떠 있을 때가 기회입니다.',
  },
];

/* ───────────────────────── 금 등급 ───────────────────────── */

const GOLD: readonly EnemyDef[] = [
  {
    id: 'G_Golden', name: '황금 토마토', role: 'special', ai: 'kiter', hp: 3.5, dmg: 0.5, speed: 11.4, radius: 1.3, xp: 3, mass: 1, poise: 60,
    attacks: [{ k: 'blink', name: '금가루 눈속임', cooldown: 6, maxRange: 4.5, windup: 0.45, recover: 0.7, toward: 'away', distance: 9 }],
    juice: '#eac43b', art: { body: '#eac43b', face: 'sly', accent: '#fff2a8', scale: 1.3, leaf: '#c98f2a', extra: 'none' },
    blurb: '금덩이를 진 도망꾼. 싸우지 않고 달아나며 골드를 흘립니다. 맞을수록 더 흘리고, 숨을 고를 때 멈춥니다. 놓치면 땅으로 사라져요.',
  },
  {
    id: 'G_Snow', name: '눈싸움꾼', role: 'ranged', ai: 'ranged', hp: 1.3, dmg: 1, speed: 8.6, radius: 1.3, xp: 1.8, mass: 1.1, poise: 24, resist: { cold: 0.5, fire: -0.25 },
    attacks: [
      { k: 'shot', name: '눈뭉치 세 개', cooldown: 2.8, minRange: 4, maxRange: 20, weight: 3, windup: 0.55, recover: 0.6, count: 3, spreadDeg: 30, speed: 13, radius: 0.6, life: 1.7, dmg: 0.8, element: 'cold', status: [{ id: 'chill', chance: 1, duration: 2, power: 0.2, stacks: 1 }], vfx: 'snowball' },
      { k: 'lob', name: '커다란 눈덩이', cooldown: 6, minRange: 6, maxRange: 22, weight: 2, windup: 0.9, recover: 0.9, count: 1, spread: 0, delay: 0.9, radius: 4, dmg: 1.4, element: 'cold', leaves: { radius: 3.4, duration: 3, tick: 0.5, dmg: 0.08, element: 'cold', slow: 0.35, vfx: 'snowPatch' }, vfx: 'snowBoulder' },
    ],
    juice: '#aadfea', art: { body: '#dff1f6', face: 'grin', accent: '#8fc7df', scale: 1.2, leaf: '#a8d8c0', extra: 'hat' },
    blurb: '세 갈래는 사이로, 큰 덩이는 원 밖으로. 눈밭에 오래 서면 다음 눈뭉치를 못 피합니다.',
  },
  {
    id: 'G_Crown', name: '꼬마 폐하', role: 'elite', ai: 'chaser', hp: 4.2, dmg: 1.5, speed: 9.6, radius: 1.45, xp: 5, mass: 2.4, poise: 110,
    attacks: [
      { k: 'buff', name: '진격 명령', cooldown: 8, maxRange: 30, weight: 4, windup: 1.1, recover: 0.7, radius: 10, duration: 5, speed: 0.2, damage: 0.2 },
      { k: 'bite', name: '왕홀 휘두르기', cooldown: 2.2, maxRange: 4.2, weight: 3, windup: 0.65, recover: 0.8, arcDeg: 140, range: 4.8, dmg: 1.1, lunge: 1 },
      { k: 'lob', name: '왕실 포고', cooldown: 6, minRange: 6, maxRange: 18, weight: 2, windup: 0.8, recover: 0.8, count: 3, spread: 5, delay: 0.9, radius: 2.8, dmg: 1, element: 'physical', vfx: 'seedBomb' },
    ],
    juice: '#ff0000', art: { body: '#c8242f', face: 'royal', accent: '#f2c84a', scale: 1.3, leaf: '#4f9a3a', extra: 'crown' },
    blurb: '뒤에서 명령만 내립니다. 금빛 원이 퍼지면 부하가 빨라지고 사나워져요. 부하가 줄면 직접 나옵니다.',
  },
  {
    id: 'G_Crystal', name: '와장창 수정이', role: 'normal', ai: 'splitter', hp: 1.9, dmg: 1.1, speed: 7.8, radius: 1.4, xp: 1.8, mass: 1.6, poise: 36, resist: { cold: 0.4, lightning: 0.2, physical: -0.1 }, split: { into: 'M_Shard', count: 3 },
    attacks: [
      { k: 'bite', name: '모서리 찍기', cooldown: 1.6, maxRange: 3.6, weight: 3, windup: 0.55, recover: 0.6, arcDeg: 80, range: 4, dmg: 1.1, lunge: 0.5 },
      { k: 'shot', name: '번쩍 조각', cooldown: 5, minRange: 5, maxRange: 14, weight: 2, windup: 0.75, recover: 0.8, count: 5, spreadDeg: 70, speed: 12, radius: 0.5, life: 1.3, dmg: 0.8, element: 'cold', vfx: 'shard' },
    ],
    juice: '#53cbf0', art: { body: '#6fd2f0', face: 'grin', accent: '#e2faff', scale: 1.3, leaf: '#7fc8b0', extra: 'crystal' },
    blurb: '터지면 조각 셋이 튀어나와 겨눕니다. 큰 걸 남겨 두지 말고, 깬 자리에서 바로 한 바퀴 쓸어 주세요.',
  },
  {
    id: 'G_Cyclops', name: '외눈 노려보미', role: 'ranged', ai: 'ranged', hp: 1.8, dmg: 1.2, speed: 7.6, radius: 1.4, xp: 2.1, mass: 1.3, poise: 30, float: true,
    attacks: [
      { k: 'beam', name: '째려보기', cooldown: 5, minRange: 4, maxRange: 24, weight: 3, windup: 1.1, recover: 1.3, length: 26, width: 1.8, duration: 0.8, sweepDeg: 24, tick: 0.2, dmg: 0.45, element: 'fire' },
      { k: 'shot', name: '눈물 튀기기', cooldown: 3.4, maxRange: 12, weight: 1, windup: 0.6, recover: 0.6, count: 1, spreadDeg: 0, speed: 11, radius: 0.9, life: 1.4, dmg: 0.9, element: 'fire', vfx: 'emberOrb' },
    ],
    juice: '#ff0000', art: { body: '#b3242c', face: 'cyclops', accent: '#ffd55a', scale: 1.35, leaf: '#5c7d3a', extra: 'smoke' },
    blurb: '가는 빛줄기가 나를 겨누다 굵어집니다. 굵어지기 전에 옆으로 달리세요. 쏘고 나면 눈이 시려 한참 쉽니다.',
  },
  {
    id: 'G_Metal', name: '무쇠통', role: 'normal', ai: 'charger', hp: 3, dmg: 1.3, speed: 6.4, radius: 1.6, xp: 2.6, mass: 4, poise: 60, resist: { physical: 0.25, poison: 0.5, lightning: -0.3 },
    attacks: [
      { k: 'charge', name: '통째로 굴러가기', cooldown: 5.5, minRange: 5, maxRange: 20, weight: 3, windup: 0.95, recover: 1.1, speed: 19, distance: 22, width: 3.2, dmg: 1.6, knock: 4, stunSelfOnWall: 2 },
      { k: 'nova', name: '쿵 내려앉기', cooldown: 4, maxRange: 4.2, weight: 2, windup: 0.8, recover: 0.9, radius: 4.6, rings: 1, ringGap: 0, dmg: 1.1, element: 'physical' },
    ],
    juice: '#510000', art: { body: '#5c5f66', face: 'angry', accent: '#c4552a', scale: 1.3, leaf: '#4a4f45', extra: 'armor' },
    blurb: '굵은 길을 그리고 통째로 굴러옵니다. 벽에 박게 하면 오래 어질어질합니다. 번개에는 약해요.',
  },
];

/* ───────────────────────── 다이아·무지개 등급 ───────────────────────── */

const HIGH: readonly EnemyDef[] = [
  {
    id: 'D_Angel', name: '반쯤 착한 천사', role: 'ranged', ai: 'healer', hp: 1.9, dmg: 1, speed: 8.6, radius: 1.35, xp: 2.6, mass: 0.8, poise: 28, float: true, resist: { lightning: 0.3, poison: -0.2 },
    attacks: [
      { k: 'buff', name: '성긴 축복', cooldown: 7, maxRange: 30, weight: 4, windup: 1.2, recover: 0.8, radius: 9, duration: 5, shieldPct: 0.2 },
      { k: 'shot', name: '따라가는 깃', cooldown: 4, minRange: 4, maxRange: 20, weight: 3, windup: 0.75, recover: 0.7, count: 3, spreadDeg: 60, speed: 9, radius: 0.6, life: 2.6, dmg: 0.8, element: 'lightning', homingDeg: 80, vfx: 'feather' },
    ],
    juice: '#ff0000', art: { body: '#e8505a', face: 'calm', accent: '#fff3c4', scale: 1.45, leaf: '#f2e6b0', extra: 'halo' },
    blurb: '토마토에게 흰 막을 씌웁니다. 외는 동안 끊고, 깃은 크게 꺾지 못하니 끌어당겼다 구르세요.',
  },
  {
    id: 'D_FrostMage', name: '재채기 술사', role: 'ranged', ai: 'summoner', hp: 2.2, dmg: 1, speed: 7.8, radius: 1.3, xp: 3, mass: 1, poise: 30, resist: { cold: 0.6, fire: -0.2 },
    attacks: [
      { k: 'summon', name: '얼음 콧물', cooldown: 8, maxRange: 30, weight: 4, windup: 1.2, recover: 0.8, enemy: 'M_Shard', count: 2, radius: 4, cap: 4 },
      { k: 'lob', name: '에취', cooldown: 4.2, minRange: 5, maxRange: 20, weight: 3, windup: 0.8, recover: 0.8, count: 3, spread: 4.5, delay: 0.85, radius: 2.6, dmg: 1, element: 'cold', status: [{ id: 'chill', chance: 1, duration: 2.5, power: 0.25, stacks: 1 }], vfx: 'icicle' },
      { k: 'cone', name: '찬 기침', cooldown: 6, maxRange: 5, weight: 3, windup: 0.7, recover: 1, range: 6.5, arcDeg: 70, duration: 0.8, tick: 0.2, dmg: 0.3, element: 'cold', status: [{ id: 'chill', chance: 0.5, duration: 2, power: 0.2, stacks: 1 }] },
    ],
    juice: '#ff0000', art: { body: '#7fa6e0', face: 'sly', accent: '#d6ecff', scale: 1.25, leaf: '#5c7bb0', extra: 'hat' },
    blurb: '코를 훌쩍이면 얼음 조각을 부릅니다. 조각을 쫓지 말고 술사를 먼저. 붙으면 찬 기침을 하니 옆으로 도세요.',
  },
  {
    id: 'D_Lava', name: '발바닥 용암이', role: 'normal', ai: 'chaser', hp: 2.6, dmg: 1.2, speed: 8.2, radius: 1.75, xp: 2.8, mass: 2.6, poise: 56, resist: { fire: 0.75, cold: -0.3 },
    attacks: [
      { k: 'hazard', name: '불 발자국', cooldown: 1.2, maxRange: 42, weight: 1, windup: 0, recover: 0, at: 'self', count: 1, spread: 0, delay: 0.5, spec: { radius: 2, duration: 3.2, tick: 0.5, dmg: 0.22, element: 'fire', vfx: 'lava' } },
      { k: 'bite', name: '뜨거운 물기', cooldown: 1.8, maxRange: 4.2, weight: 3, windup: 0.6, recover: 0.7, arcDeg: 90, range: 4.6, dmg: 1, lunge: 0.6, status: [{ id: 'burn', chance: 1, duration: 2, power: 0.2 }] },
      { k: 'leap', name: '철퍽 뛰기', cooldown: 6.5, minRange: 6, maxRange: 14, weight: 2, windup: 0.8, recover: 1.2, time: 0.7, radius: 3.6, dmg: 1.5, leaves: { radius: 3, duration: 3, tick: 0.5, dmg: 0.22, element: 'fire', vfx: 'lava' } },
    ],
    juice: '#160000', art: { body: '#3a1512', face: 'angry', accent: '#ff6a1f', scale: 1.6, leaf: '#8f3216', extra: 'lava' },
    blurb: '걸어온 길이 불길이 됩니다. 내가 도는 방향이 전장을 나눕니다. 넓은 쪽으로 이끌고 뛴 뒤에 베세요.',
  },
  {
    id: 'D_Knight', name: '꼭지 기사', role: 'elite', ai: 'shielder', hp: 4.6, dmg: 1.6, speed: 9.4, radius: 1.4, xp: 5.5, mass: 2.8, poise: 120, resist: { physical: 0.1 }, guard: { arcDeg: 120, reduce: 0.7 },
    attacks: [
      { k: 'bite', name: '가로 베기', cooldown: 1.9, maxRange: 4.6, weight: 4, windup: 0.6, recover: 0.6, arcDeg: 130, range: 5.2, dmg: 1, lunge: 1.2 },
      { k: 'charge', name: '방패 돌격', cooldown: 6, minRange: 6, maxRange: 15, weight: 3, windup: 0.8, recover: 1.1, speed: 18, distance: 14, width: 2.6, dmg: 1.2, knock: 3.5, stunSelfOnWall: 1.5 },
      { k: 'cone', name: '꼭지 연속 찌르기', cooldown: 5, maxRange: 5.2, weight: 2, windup: 0.75, recover: 1.1, range: 6, arcDeg: 40, duration: 0.6, tick: 0.2, dmg: 0.5, element: 'physical' },
    ],
    juice: '#ff0000', art: { body: '#b8242e', face: 'angry', accent: '#c9d2dc', scale: 1.25, leaf: '#4f8a3a', extra: 'helmet' },
    blurb: '예의 바르게 방패를 들고 옵니다. 공격이 끝나면 방패가 내려갑니다. 피하고 베세요.',
  },
  {
    id: 'R_Prism', name: '알록달록이', role: 'prism', ai: 'prism', hp: 1, dmg: 0, speed: 9, radius: 1.8, xp: 0.5, mass: 3, poise: 999, attacks: [],
    juice: '#ff0000', art: { body: '#e66fc2', face: 'grin', accent: '#8ff0ff', scale: 1.8, leaf: '#b6f07a', extra: 'none' },
    blurb: '무지개빛 토마토. 해치지 않고 주위를 돌다 사라집니다. 생명력 대신 때린 횟수를 세어 골드와 선물을 흘립니다.',
  },
  {
    id: 'R_DarkLord', name: '그늘밭 영주', role: 'elite', ai: 'summoner', hp: 5.6, dmg: 1.6, speed: 8.6, radius: 1.6, xp: 7, mass: 3, poise: 130, resist: { poison: 0.3, cold: 0.2, fire: -0.15 },
    attacks: [
      { k: 'summon', name: '거름에서 일어나라', cooldown: 10, maxRange: 30, weight: 4, windup: 1.3, recover: 0.9, enemy: 'M_Skull', count: 3, radius: 5, cap: 6 },
      { k: 'spiral', name: '그늘 씨 뿌리기', cooldown: 7, minRange: 4, maxRange: 20, weight: 3, windup: 0.9, recover: 1, arms: 2, shots: 5, gap: 0.22, turnDeg: 26, speed: 10, radius: 0.6, life: 2.2, dmg: 0.7, element: 'poison', vfx: 'darkSeed' },
      { k: 'nova', name: '볕을 가리다', cooldown: 8, maxRange: 9, weight: 3, windup: 1.1, recover: 1.1, radius: 9, rings: 1, ringGap: 0, dmg: 1.2, element: 'poison', safeInner: 3.5 },
      { k: 'blink', name: '그늘로 물러서기', cooldown: 9, maxRange: 4.5, weight: 2, windup: 0.5, recover: 0.4, toward: 'away', distance: 9 },
    ],
    juice: '#ff0000', art: { body: '#4a1a3a', face: 'royal', accent: '#c94a8f', scale: 1.55, leaf: '#3a2f4a', extra: 'horns' },
    blurb: '물러서며 해골을 부릅니다. 고리가 퍼지면 안쪽 빈 원으로 파고드세요. 그때가 제일 가깝습니다.',
  },
];

/* ───────────────────────── 소환물 ───────────────────────── */

const MINIONS: readonly EnemyDef[] = [
  {
    id: 'M_Seed', name: '삐죽 씨앗', role: 'minion', ai: 'bomber', hp: 0.3, dmg: 0.5, speed: 0, radius: 0.7, xp: 0.12, mass: 1.5, poise: 8, resist: { poison: 0.3, fire: -0.3 },
    attacks: [{ k: 'summon', name: '싹트기', cooldown: 30, maxRange: 99, windup: 1.6, recover: 0, enemy: 'M_Sprout', count: 1, radius: 0, cap: 8 }],
    juice: '#8a6a2f', art: { body: '#b58a45', face: 'sleepy', accent: '#e9d08f', scale: 0.5, leaf: '#8ec45a', extra: 'none' },
    blurb: '가만히 있다가 몸을 떨고 새싹이 됩니다. 지나가며 베어 두세요.',
  },
  {
    id: 'M_Sprout', name: '깔깔 새싹', role: 'minion', ai: 'turret', hp: 0.5, dmg: 0.7, speed: 0, radius: 0.8, xp: 0.2, mass: 4, poise: 10, resist: { poison: 0.4, fire: -0.4 },
    attacks: [{ k: 'shot', name: '씨 뱉기', cooldown: 2.6, maxRange: 16, windup: 0.6, recover: 0.5, count: 1, spreadDeg: 0, speed: 12, radius: 0.5, life: 1.5, dmg: 1, element: 'poison', vfx: 'seed' }],
    juice: '#5fae3f', art: { body: '#7cc84f', face: 'grin', accent: '#d8f08a', scale: 0.6, leaf: '#4f9a3a', extra: 'none' },
    blurb: '뿌리내린 채 씨를 뱉습니다. 움직이지 못하니 한 번 들러 베면 끝.',
  },
  {
    id: 'M_Skull', name: '딱딱 해골', role: 'minion', ai: 'burrower', hp: 0.5, dmg: 0.8, speed: 8.5, radius: 0.85, xp: 0.2, mass: 0.8, poise: 10, resist: { poison: 0.6, fire: -0.15 },
    attacks: [
      { k: 'leap', name: '발밑에서 깨물기', cooldown: 4.5, maxRange: 18, weight: 3, windup: 0.75, recover: 1.2, time: 0.2, radius: 2, dmg: 1.1 },
      { k: 'bite', name: '이 부딪기', cooldown: 1.8, maxRange: 3, weight: 1, windup: 0.5, recover: 0.6, arcDeg: 70, range: 3.2, dmg: 0.8 },
    ],
    juice: '#e8dcc0', art: { body: '#e6dcc4', face: 'skull', accent: '#8a7f6a', scale: 0.65, leaf: '#9aa07a', extra: 'none' },
    blurb: '흙더미가 발밑에서 멈추면 솟아오릅니다. 한 걸음 비키고, 나온 뒤에 베세요.',
  },
  {
    id: 'M_Bubble', name: '동글 거품', role: 'minion', ai: 'bomber', hp: 0.25, dmg: 0.6, speed: 4.5, radius: 0.9, xp: 0.12, mass: 0.3, poise: 6, float: true,
    attacks: [{ k: 'nova', name: '톡', cooldown: 9, maxRange: 2, windup: 0.8, recover: 0, radius: 2.6, rings: 1, ringGap: 0, dmg: 0.6, element: 'cold', status: [{ id: 'root', chance: 1, duration: 0.8 }] }],
    onDeath: { k: 'nova', name: '톡', cooldown: 0, maxRange: 99, windup: 0.45, recover: 0, radius: 2.4, rings: 1, ringGap: 0, dmg: 0.4, element: 'cold', status: [{ id: 'root', chance: 1, duration: 0.6 }] },
    juice: '#8fe0e8', art: { body: '#a8ecf0', face: 'sleepy', accent: '#ffffff', scale: 0.65, leaf: '#8fd0c0', extra: 'none' },
    blurb: '둥실 다가와 톡 터지며 발을 묶습니다. 칼끝이 닿는 거리에서 먼저 터뜨리세요.',
  },
  {
    id: 'M_Gear', name: '데굴 톱니', role: 'minion', ai: 'charger', hp: 0.55, dmg: 0.9, speed: 6, radius: 0.95, xp: 0.22, mass: 2, poise: 14, resist: { poison: 0.8, physical: 0.1, lightning: -0.3 },
    attacks: [{ k: 'charge', name: '굴러가기', cooldown: 3.4, minRange: 2, maxRange: 18, windup: 0.6, recover: 0.8, speed: 17, distance: 18, width: 1.9, dmg: 1.1, knock: 1.5, stunSelfOnWall: 1 }],
    juice: '#c08a3a', art: { body: '#c9953f', face: 'angry', accent: '#f2d28a', scale: 0.7, leaf: '#8a6a3a', extra: 'armor' },
    blurb: '제자리에서 헛돌면 곧 그 방향으로 굴러갑니다. 길만 비키면 벽에 박힙니다.',
  },
  {
    id: 'M_Page', name: '팔랑 책장', role: 'minion', ai: 'kiter', hp: 0.3, dmg: 0.7, speed: 8.5, radius: 0.8, xp: 0.16, mass: 0.3, poise: 8, float: true, resist: { fire: -0.5 },
    attacks: [{ k: 'shot', name: '종이 날', cooldown: 3, minRange: 3, maxRange: 15, windup: 0.65, recover: 0.5, count: 1, spreadDeg: 0, speed: 15, radius: 0.4, life: 1.1, dmg: 0.9, element: 'physical', vfx: 'page' }],
    juice: '#e8dcb8', art: { body: '#efe4c4', face: 'calm', accent: '#6a4fb0', scale: 0.6, leaf: '#c9a86a', extra: 'none' },
    blurb: '접히는 순간 종이 날이 나갑니다. 곧게만 나니 접힐 때 비키세요. 불에 잘 탑니다.',
  },
  {
    id: 'M_Star', name: '삐침 별', role: 'minion', ai: 'orbiter', hp: 0.35, dmg: 0.8, speed: 10, radius: 0.8, xp: 0.18, mass: 0.4, poise: 8, float: true, resist: { lightning: 0.4 },
    attacks: [{ k: 'leap', name: '별 떨어지기', cooldown: 4.2, minRange: 2, maxRange: 12, windup: 0.6, recover: 1.3, time: 0.4, radius: 2.4, dmg: 1.1 }],
    juice: '#ffe48a', art: { body: '#ffe07a', face: 'angry', accent: '#fff8d8', scale: 0.6, leaf: '#c9b0ff', extra: 'none' },
    blurb: '빙빙 돌다 빛 원 위로 떨어져 박힙니다. 박힌 별은 잠시 못 움직입니다.',
  },
  {
    id: 'M_Ember', name: '통통 불씨', role: 'minion', ai: 'leaper', hp: 0.3, dmg: 0.7, speed: 8, radius: 0.75, xp: 0.16, mass: 0.4, poise: 8, resist: { fire: 0.8, cold: -0.4 },
    attacks: [{ k: 'leap', name: '불똥 튀기', cooldown: 3.4, minRange: 1.5, maxRange: 8, windup: 0.55, recover: 0.9, time: 0.45, radius: 1.8, dmg: 0.9, leaves: { radius: 1.6, duration: 1.8, tick: 0.5, dmg: 0.2, element: 'fire', vfx: 'fire' } }],
    juice: '#ff9a3d', art: { body: '#ff8a2b', face: 'grin', accent: '#ffe08a', scale: 0.55, leaf: '#ff5a2a', extra: 'none' },
    blurb: '짧게 뛰어 작은 불을 남깁니다. 뛰기 전에 부푸니 그때 베거나 비키세요.',
  },
  {
    id: 'M_Shard', name: '콕콕 얼음', role: 'minion', ai: 'ranged', hp: 0.35, dmg: 0.7, speed: 7.5, radius: 0.8, xp: 0.18, mass: 0.5, poise: 8, float: true, resist: { cold: 0.8, fire: -0.4 },
    attacks: [{ k: 'shot', name: '콕', cooldown: 3.2, maxRange: 14, windup: 0.7, recover: 0.6, count: 1, spreadDeg: 0, speed: 14, radius: 0.45, life: 1.2, dmg: 0.9, element: 'cold', status: [{ id: 'chill', chance: 0.5, duration: 1.5, power: 0.15, stacks: 1 }], vfx: 'shard' }],
    juice: '#bfeaff', art: { body: '#b8e8ff', face: 'angry', accent: '#ffffff', scale: 0.55, leaf: '#8fc8e8', extra: 'crystal' },
    blurb: '끝이 반짝이면 곧게 찌릅니다. 여럿이 모이기 전에 쓸어 내세요.',
  },
];

export const ENEMIES: EnemyDef[] = [...NORMAL, ...SILVER, ...GOLD, ...HIGH, ...MINIONS];
