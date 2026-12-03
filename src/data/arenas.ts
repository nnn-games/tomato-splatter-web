// 전장 15곳의 정체성·고유 규칙·웨이브 패턴·색. 규칙 값과 대형·share·every의 해석은 docs/07-arenas.md가 소유한다.
import type { ArenaDef, Formation, SpawnGroup, WavePattern } from '@/core/contracts';

type Extra = Pick<SpawnGroup, 'delay' | 'interval' | 'elite'>;
/** 적 예산의 비율로 나오는 무리 */
const s = (enemy: string, share: number, formation: Formation, extra: Extra = {}): SpawnGroup => ({ enemy, share, formation, ...extra });
/** 예산과 별도로 정해진 수만 나오는 무리 */
const c = (enemy: string, count: number, formation: Formation, extra: Extra = {}): SpawnGroup => ({ enemy, count, formation, ...extra });
type PatternExtra = Pick<WavePattern, 'to' | 'every' | 'hint'>;
const p = (id: string, name: string, weight: number, from: number, budget: number, groups: readonly SpawnGroup[], extra: PatternExtra = {}): WavePattern => ({ id, name, weight, from, budget, groups, ...extra });

export const ARENAS: ArenaDef[] = [
  /* ───────────── T01 용광로 요새 · 분출구로 끌고 간다 ───────────── */
  {
    id: 'T01', order: 1, name: '용광로 요새', title: '식지 않는 풀무',
    blurb: '성벽은 무너졌지만 화로는 아직 밥값을 합니다. 토마토를 굽기에 딱 좋은 온도입니다.',
    baseLevel: 1, halfSize: 48,
    palette: {
      floor: ['#2e2228', '#3d2a2e', '#4d3434', '#5f403a', '#745044'], wall: ['#211a22', '#383038', '#57484a', '#7f665c'],
      accent: ['#e2612a', '#f7a63f', '#8fa3b8'], glow: '#ff7a2e', fog: '#c59a7e', void: '#160f14',
    },
    tileset: 'forge', props: ['forge_altar', 'anvil', 'bellows', 'ingot_stack', 'coal_cart', 'chain_hook', 'weapon_rack', 'slag_heap'], music: 'forge',
    rule: { r: 'vents', count: 6, radius: 5, period: 7.2, active: 1.6, dmg: 0.6, element: 'fire', status: [{ id: 'burn', duration: 2, power: 0.15 }], hurtsEnemies: true },
    ruleName: '풀무 숨', ruleText: '분출구 6곳이 시계 방향으로 차례로 불을 뿜습니다. 토마토도 똑같이 익습니다.',
    patterns: [
      p('T01_doors', '네 문 점호', 10, 1, 1, [s('N_Red', 1, 'gates', { interval: 0.5 })], { to: 8, hint: '분출구가 달아오르면 토마토를 그 위로 부르세요.' }),
      p('T01_file', '한 줄 배식', 10, 1, 1, [s('N_Red', 0.7, 'stream', { interval: 0.45 }), s('N_Cherry', 0.3, 'stream', { delay: 4, interval: 0.3 })], { to: 20, hint: '한쪽 문으로 줄지어 옵니다. 길목을 잡으세요.' }),
      p('T01_coalcart', '숯 나르기', 10, 2, 1, [s('N_Red', 0.75, 'pincer', { interval: 0.5 }), s('M_Ember', 0.25, 'ring', { delay: 3, interval: 0.4 })], { to: 9, hint: '불씨는 불에 강합니다. 큰 토마토만 분출구로 부르세요.' }),
      p('T01_smokeline', '굴뚝 청소', 9, 4, 0.95, [s('N_Red', 0.72, 'gates', { interval: 0.4 }), s('N_Smoke', 0.28, 'corners', { delay: 2 })], { hint: '연기 토마토는 멀리서 던집니다. 구석부터 치우세요.' }),
      p('T01_prism', '불빛에 비친 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'clusters', { delay: 2 }), s('N_RedYellow', 0.45, 'pincer', { delay: 3, interval: 0.7 }), s('N_Red', 0.55, 'ring', { delay: 5 })], { hint: '무지개는 18초만 머뭅니다. 돌진은 분출구로 흘리세요.' }),
      p('T01_foreman', '작업반장 순시', 9, 8, 0.85, [c('G_Crown', 1, 'escort', { delay: 2 }), s('N_Red', 0.72, 'escort', { delay: 2 }), s('N_Smoke', 0.28, 'corners', { delay: 5 })], { hint: '반장이 살아 있으면 무리가 사나워집니다.' }),
      p('T01_golden', '금물 빼돌리기', 22, 12, 0.85, [c('G_Golden', 1, 'stream', { delay: 1 }), s('N_Red', 0.6, 'pincer', { delay: 2 }), s('M_Ember', 0.4, 'ring', { delay: 4 })], { every: 6, hint: '황금 토마토가 달아나며 골드를 흘립니다.' }),
      p('T01_furnace', '화로 개방', 11, 21, 0.95, [s('D_Lava', 0.1, 'corners', { elite: true }), s('N_RedYellow', 0.35, 'pincer', { delay: 3 }), s('N_Red', 0.55, 'gates', { delay: 1, interval: 0.3 })], { hint: '용암 발자국이 길을 자릅니다.' }),
      p('T01_hammerfall', '큰 망치 교대', 12, 31, 0.8, [s('G_Metal', 0.1, 'line', { elite: true, interval: 1.2 }), s('N_Stone', 0.3, 'line', { delay: 1 }), s('N_Smoke', 0.2, 'corners', { delay: 4 }), s('M_Ember', 0.4, 'spiral', { delay: 6 })], { hint: '쇠 토마토를 불길에 세우세요.' }),
      p('T01_meltdown', '요새 총가동', 13, 41, 0.9, [c('G_Crown', 1, 'escort', { elite: true, delay: 3 }), s('D_Lava', 0.06, 'corners'), s('G_Metal', 0.06, 'line', { delay: 6, elite: true }), s('N_Red', 0.5, 'gates', { interval: 0.2 }), s('N_Smoke', 0.15, 'corners', { delay: 4 }), s('M_Ember', 0.23, 'spiral', { delay: 8 })], { hint: '모든 문이 열립니다. 분출구 차례를 세세요.' }),
    ],
    bosses: ['B_T01'], uniques: ['U_T01_1', 'U_T01_2'], set: 'SET_T01',
    signature: '적을 분출구 위로 몰아 한꺼번에 익힙니다.', goal: '화염 무기와 풀무꾼의 작업복. 처음 배우는 모든 것이 여기서 시작됩니다.',
  },

  /* ───────────── T02 빙결 왕궁 · 미끄러져 돌고 박혀 벤다 ───────────── */
  {
    id: 'T02', order: 2, name: '빙결 왕궁', title: '멈춘 무도회',
    blurb: '왕비가 춤추다 얼었습니다. 손님도 얼었습니다. 바닥은 아직도 매끈합니다.',
    baseLevel: 2, halfSize: 54,
    palette: {
      floor: ['#42638a', '#5580a6', '#6b9dbd', '#86b7cf', '#a8d3e0'], wall: ['#24355c', '#3b5582', '#6387ad', '#b5d5e4'],
      accent: ['#e6f7ff', '#7fd3ff', '#c9b4f0'], glow: '#a6ecff', fog: '#b7d0e0', void: '#111a33',
    },
    tileset: 'ice', props: ['ice_orb', 'frozen_dancer', 'icicle_column', 'chandelier_fallen', 'snow_drift', 'royal_banner', 'frost_mirror'], music: 'ice',
    rule: { r: 'ice', friction: 0.15, crackRadius: 6, period: 9 },
    ruleName: '얼음 무도회', ruleText: '바닥이 미끄러워 걸음이 늦게 멈추고, 휘두르면 그 자리에 박힙니다. 9초마다 바닥에 금이 가고, 깨지면 그 위의 모두에게 한기가 듭니다.',
    patterns: [
      p('T02_waltz', '첫 왈츠', 10, 1, 1, [s('N_Frozen', 1, 'ring', { interval: 0.5 })], { to: 8, hint: '미끄러져 다가가 휘두르면 그 자리에 박힙니다.' }),
      p('T02_row', '줄 맞춰 인사', 10, 1, 1, [s('N_Frozen', 0.6, 'line', { interval: 0.4 }), s('N_Cherry', 0.4, 'line', { delay: 4 })], { to: 20, hint: '한 줄로 밀려옵니다. 줄 끝으로 미끄러져 돌아 베세요.' }),
      p('T02_floor', '금 간 마루', 10, 2, 1, [s('N_Cherry', 0.6, 'ring', { interval: 0.2 }), s('N_Frozen', 0.4, 'pincer', { delay: 3, interval: 0.5 })], { to: 9, hint: '금이 깨지기 전에 미끄러져 나오세요. 따라온 떼만 한기에 듭니다.' }),
      p('T02_statues', '돌 손님', 9, 4, 0.9, [s('N_Stone', 0.4, 'line', { interval: 0.6 }), s('N_Frozen', 0.6, 'pincer', { delay: 3 })], { hint: '정면은 단단합니다. 미끄러져 등 뒤로 도세요.' }),
      p('T02_prism', '거울 속 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'clusters', { delay: 2 }), c('D_Angel', 1, 'corners', { delay: 3 }), s('N_Frozen', 1, 'gates', { delay: 2, interval: 0.3 })], { hint: '무지개는 18초만 머뭅니다. 앞질러 때리세요.' }),
      p('T02_shards', '깨진 샹들리에', 9, 8, 0.8, [c('G_Crystal', 1, 'escort', { delay: 2 }), s('N_Frozen', 0.6, 'escort', { delay: 2 }), s('M_Shard', 0.4, 'airdrop', { delay: 6, interval: 0.4 })], { hint: '수정 토마토는 깨질수록 많아집니다.' }),
      p('T02_golden', '도금한 시종', 22, 12, 0.85, [c('G_Golden', 1, 'ring', { delay: 1 }), s('N_Frozen', 0.7, 'spiral', { delay: 2 }), s('N_Stone', 0.3, 'gates', { delay: 4 })], { every: 6, hint: '황금 토마토도 잘 멈추지 못합니다. 벽에서 기다리세요.' }),
      p('T02_snowfight', '눈싸움 시간', 11, 21, 0.9, [s('G_Snow', 0.15, 'corners', { delay: 1 }), s('N_Stone', 0.35, 'line'), s('N_Frozen', 0.5, 'ring', { delay: 4 })], { hint: '구석에서 눈덩이가 날아옵니다. 방패 줄을 먼저 뚫으세요.' }),
      p('T02_court', '서리 조정', 12, 31, 0.8, [c('D_FrostMage', 2, 'pincer', { delay: 1, elite: true }), c('D_Angel', 1, 'corners', { delay: 3 }), s('N_Frozen', 1, 'line', { delay: 2, interval: 0.3 })], { hint: '술사 둘이 양쪽에 섭니다. 하나를 고르세요.' }),
      p('T02_lastdance', '마지막 춤', 13, 41, 0.85, [c('D_FrostMage', 1, 'escort', { elite: true, delay: 2 }), s('G_Crystal', 0.06, 'pincer', { delay: 5 }), s('G_Snow', 0.12, 'corners', { delay: 3 }), s('N_Stone', 0.3, 'ring', { delay: 1 }), s('N_Frozen', 0.52, 'spiral', { delay: 4, interval: 0.3 })], { hint: '나선으로 감아 옵니다. 바깥으로 미끄러져 나가세요.' }),
    ],
    bosses: ['B_T02'], uniques: ['U_T02_1', 'U_T02_2'], set: 'SET_T02',
    signature: '미끄러져 방패 토마토의 등 뒤에 박히고, 금 간 자리로 무리를 끌어 한기를 쌓습니다.', goal: '냉기 무기와 맞으면 얼리는 예복. 서리 계열 카드와 손이 가장 잘 맞습니다.',
  },

  /* ───────────── T03 사막 태양 신전 · 돌진을 비켜 세운다 ───────────── */
  {
    id: 'T03', order: 3, name: '사막 태양 신전', title: '그늘 없는 정오',
    blurb: '신전은 모래를 먹고, 모래는 손님을 먹습니다. 햇볕에 말린 토마토가 특산물입니다.',
    baseLevel: 3, halfSize: 60,
    palette: {
      floor: ['#8a6234', '#a67a40', '#bf944f', '#d3ac66', '#e5c784'], wall: ['#5b3a24', '#85592f', '#b58345', '#e0b46a'],
      accent: ['#f7d65a', '#2fa3a0', '#c0482c'], glow: '#ffdf7a', fog: '#e5c79d', void: '#2c1c12',
    },
    tileset: 'desert', props: ['sun_altar', 'obelisk', 'half_buried_statue', 'cactus_cluster', 'clay_jars', 'torn_awning', 'scarab_tile', 'sand_pillar'], music: 'desert',
    rule: { r: 'sand', period: 24, duration: 8, force: 3.5, visibility: 0.45 },
    ruleName: '모래 커튼', ruleText: '24초마다 8초 동안 모래바람이 모두를 한쪽으로 밀고 시야를 45%로 좁힙니다. 바람을 등지면 빨라집니다.',
    patterns: [
      p('T03_caravan', '대상 행렬', 10, 1, 1, [s('N_Red', 1, 'stream', { interval: 0.5 })], { to: 8, hint: '넓은 모래판입니다. 한쪽에서 줄지어 옵니다.' }),
      p('T03_charge1', '첫 돌진', 10, 1, 0.8, [s('N_RedYellow', 0.3, 'line', { interval: 1 }), s('N_Red', 0.7, 'gates', { delay: 4 })], { to: 20, hint: '돌진을 옆으로 비키면 등이 보입니다.' }),
      p('T03_tailwind', '바람 탄 떼', 10, 2, 1, [s('N_Cherry', 0.6, 'stream', { interval: 0.25 }), s('N_Red', 0.4, 'line', { delay: 4, interval: 0.4 })], { to: 9, hint: '바람을 탄 떼는 빠릅니다. 옆으로 비켜 등을 치세요.' }),
      p('T03_cross', '십자 돌진', 9, 4, 0.9, [s('N_RedYellow', 0.7, 'gates', { interval: 0.8 }), s('N_Cherry', 0.3, 'ring', { delay: 4 })], { hint: '네 문에서 엇갈려 달립니다. 가운데를 비우세요.' }),
      p('T03_golden', '사막의 금화 상자', 8, 5, 0.85, [c('G_Golden', 1, 'line', { delay: 1 }), s('N_RedYellow', 0.4, 'line', { delay: 3 }), s('N_Red', 0.6, 'gates', { delay: 2 })], { hint: '황금 토마토를 벽으로 모세요. 골드를 흘립니다.' }),
      p('T03_thorns', '가시 초소', 8, 6, 0.85, [s('S_Cactus', 0.22, 'corners'), s('N_Red', 0.78, 'pincer', { delay: 2, interval: 0.4 })], { hint: '선인장은 움직이지 않습니다. 모래바람을 타고 다가가세요.' }),
      p('T03_prism', '오아시스 무지개', 8, 7, 0.85, [c('R_Prism', 1, 'corners', { delay: 2 }), s('S_Ghost', 0.22, 'spiral', { delay: 1 }), s('N_Red', 0.78, 'ring', { delay: 4 })], { hint: '무지개는 18초만 머뭅니다. 물러서는 유령은 나중입니다.' }),
      p('T03_guard', '신전 근위', 11, 21, 0.85, [c('S_Cactus', 2, 'escort', { elite: true }), s('N_RedYellow', 0.55, 'pincer', { delay: 2, interval: 0.6 }), s('S_Ghost', 0.15, 'corners', { delay: 4 }), s('N_Red', 0.3, 'escort', { delay: 1 })], { hint: '가시 근위대 둘 사이를 돌진이 지나갑니다.' }),
      p('T03_dryrun', '마른 강의 습격', 12, 31, 0.95, [s('S_Ghost', 0.16, 'corners', { delay: 2 }), s('N_RedYellow', 0.5, 'line', { interval: 0.6 }), s('N_Cherry', 0.34, 'burrow', { delay: 4, interval: 0.25 }), c('G_Golden', 1, 'line', { delay: 8 })], { hint: '모래 밑에서도 나옵니다. 돌진 길에서 먼저 비키세요.' }),
      p('T03_noon', '정오의 군세', 12, 41, 0.9, [s('N_RedYellow', 0.4, 'gates', { interval: 0.8 }), s('G_Metal', 0.06, 'line', { delay: 5, elite: true }), s('S_Cactus', 0.14, 'corners'), s('N_Cherry', 0.4, 'spiral', { delay: 3 })], { hint: '쉬지 않고 달려옵니다. 멈춰 서면 안 됩니다.' }),
    ],
    bosses: ['B_T03'], uniques: ['U_T03_1', 'U_T03_2'], set: 'SET_T03',
    signature: '돌진을 비켜 등을 베고, 모래바람을 등에 업고 원거리 적을 덮칩니다.', goal: '황금 토마토가 가장 자주 나오는 전장. 소켓과 룬 합성 값을 벌고 대상단의 길옷을 맞춥니다.',
  },

  /* ───────────── T04 자수정 지하 성소 · 폭탄을 수정에 갖다 댄다 ───────────── */
  {
    id: 'T04', order: 4, name: '자수정 지하 성소', title: '울리는 보랏빛 방',
    blurb: '조용히 기도하던 곳입니다. 지금은 조용히 걸어오는 폭탄들이 있습니다.',
    baseLevel: 4, halfSize: 46,
    palette: {
      floor: ['#58536f', '#6c6784', '#827d99', '#9a96b0', '#b4b1c6'], wall: ['#2a2144', '#463569', '#6d4f9c', '#a98bd6'],
      accent: ['#b04ff0', '#e79bff', '#5fd0e6'], glow: '#c46bff', fog: '#ae9dc5', void: '#150f26',
    },
    tileset: 'crystal', props: ['amethyst_heart', 'crystal_spire', 'prayer_bench', 'mine_cart', 'cracked_bell', 'candle_ledge', 'geode'], music: 'crystal',
    rule: { r: 'crystals', count: 8, hp: 3, respawn: 16, burstRadius: 7, burstDmg: 2.4, element: 'lightning' },
    ruleName: '공명 수정', ruleText: '수정 8개는 세 번 맞거나 적의 폭발에 휘말리면 깨져, 반지름 7 안의 적에게 번개를 뿜습니다. 16초 뒤 다시 자랍니다.',
    patterns: [
      p('T04_hush', '조용한 무리', 10, 1, 1, [s('N_Red', 0.6, 'clusters'), s('N_Cherry', 0.4, 'clusters', { delay: 4 })], { to: 8, hint: '무리가 수정 곁을 지날 때 수정을 치세요.' }),
      p('T04_echo', '메아리 발소리', 10, 1, 1, [s('N_Red', 0.5, 'gates', { interval: 0.5 }), s('N_Cherry', 0.5, 'stream', { delay: 4, interval: 0.3 })], { to: 20, hint: '멀리서도 가까이서도 옵니다. 지날 길의 수정을 봐 두세요.' }),
      p('T04_lure', '종 치는 떼', 10, 2, 1, [s('N_Cherry', 0.6, 'ring', { interval: 0.2 }), s('N_Red', 0.4, 'stream', { delay: 4, interval: 0.5 })], { to: 9, hint: '수정을 두 번만 쳐 두고, 떼가 붙으면 마지막 한 번을 치세요.' }),
      p('T04_blink', '눈 깜짝할 새', 9, 4, 0.9, [s('N_Black', 0.5, 'ring', { interval: 0.5 }), s('N_RedBlack', 0.2, 'pincer', { delay: 4 }), s('N_Red', 0.3, 'clusters', { delay: 1 })], { hint: '검은 토마토는 순간이동합니다. 나타난 직후를 노리세요.' }),
      p('T04_prism', '수정에 갇힌 빛', 8, 6, 0.9, [c('R_Prism', 1, 'clusters', { delay: 2 }), s('S_Bat', 0.2, 'airdrop', { delay: 3, interval: 0.6 }), s('N_RedBlack', 0.35, 'clusters', { delay: 4, interval: 0.5 }), s('N_Cherry', 0.45, 'clusters', { delay: 4 })], { hint: '무지개는 18초만 머뭅니다. 떼 속의 부글이가 길을 터 줍니다.' }),
      p('T04_geode', '정동 파수꾼', 11, 11, 0.8, [c('G_Crystal', 1, 'escort', { elite: true, delay: 1 }), s('N_Black', 0.45, 'escort', { delay: 1 }), s('N_RedBlack', 0.3, 'clusters', { delay: 5 }), s('N_Cherry', 0.25, 'clusters', { delay: 5 })], { hint: '갈라진 조각까지 수정 번개로 한 번에 치우세요.' }),
      p('T04_golden', '훔친 성물', 22, 12, 0.8, [c('G_Golden', 1, 'clusters', { delay: 1 }), s('N_Black', 0.5, 'spiral', { delay: 2 }), s('N_RedBlack', 0.3, 'burrow', { delay: 4 }), s('N_Cherry', 0.2, 'burrow', { delay: 4 })], { every: 6, hint: '황금 토마토가 폭탄 사이로 달아납니다.' }),
      p('T04_chainfuse', '도화선', 11, 21, 0.95, [s('N_RedBlack', 0.4, 'stream', { interval: 0.9 }), s('N_Cherry', 0.3, 'stream', { interval: 0.5 }), s('S_Bat', 0.12, 'spiral', { delay: 4 }), s('N_Black', 0.18, 'ring', { delay: 7 })], { hint: '폭탄이 떼에 섞여 한 줄로 옵니다. 길목의 수정을 쓰세요.' }),
      p('T04_lord', '어둠의 알현', 13, 31, 0.75, [c('R_DarkLord', 1, 'corners', { delay: 2, elite: true }), s('S_Bat', 0.2, 'airdrop', { delay: 4 }), s('N_RedBlack', 0.35, 'burrow', { delay: 1, interval: 0.7 }), s('N_Red', 0.15, 'clusters', { delay: 3 }), s('N_Black', 0.3, 'ring', { delay: 6 })], { hint: '영주는 구석에서 부릅니다. 구석 수정을 아껴 두세요.' }),
      p('T04_requiem', '깨진 합창', 13, 41, 0.95, [s('G_Crystal', 0.07, 'pincer', { elite: true, delay: 2 }), s('S_Bat', 0.18, 'airdrop', { delay: 4 }), s('N_RedBlack', 0.35, 'clusters', { interval: 0.7 }), s('N_Cherry', 0.1, 'clusters', { delay: 3 }), s('N_Black', 0.3, 'ring', { delay: 6 })], { hint: '수정 하나로 셋 이상 휘말릴 때까지 기다리세요.' }),
    ],
    bosses: ['B_T04'], uniques: ['U_T04_1', 'U_T04_2'], set: 'SET_T04',
    signature: '자폭 토마토를 수정 곁에 세워 폭발 하나로 방 전체를 울립니다.', goal: '표식과 연쇄 번개 무기, 공명석 채굴복. 파열·천둥 계열을 시험하기 좋습니다.',
  },

  /* ───────────── T05 고대 수목 유적 · 씨앗과 치유사를 먼저 ───────────── */
  {
    id: 'T05', order: 5, name: '고대 수목 유적', title: '뿌리가 기억하는 마을',
    blurb: '옛 마을을 나무가 삼켰습니다. 심은 사람은 없는데 싹은 자꾸 납니다.',
    baseLevel: 5, halfSize: 50,
    palette: {
      floor: ['#33301f', '#434026', '#51532c', '#5f6a35', '#758743'], wall: ['#231f1c', '#40331f', '#63502f', '#8c7647'],
      accent: ['#6fae3f', '#e8b53c', '#c9e07a'], glow: '#c8f06a', fog: '#abc19d', void: '#10160f',
    },
    tileset: 'forest', props: ['golden_bloom', 'great_root', 'mossy_statue', 'mushroom_ring', 'ruined_well', 'hanging_vines', 'stump_table', 'fallen_log'], music: 'forest',
    rule: { r: 'regrowth', seeds: 4, growTime: 8, enemy: 'M_Sprout' },
    ruleName: '되돋는 싹', ruleText: '웨이브 동안 씨앗이 4개까지 박힙니다. 8초 안에 베지 않으면 새싹 토마토가 됩니다.',
    patterns: [
      p('T05_patch', '텃밭 소풍', 10, 1, 1.15, [s('N_Cherry', 1, 'burrow', { interval: 0.4 })], { to: 8, hint: '작은 떼입니다. 씨앗도 함께 베어 두세요.' }),
      p('T05_hop', '개구리 뜀', 10, 1, 0.9, [s('N_RedGreen', 0.3, 'ring', { interval: 0.8 }), s('N_Cherry', 0.7, 'gates', { delay: 3 })], { to: 20, hint: '뛰어오른 토마토는 그림자에 내려앉습니다.' }),
      p('T05_nursery', '모종판', 10, 2, 1, [s('N_Cherry', 0.75, 'gates', { interval: 0.3 }), s('M_Sprout', 0.25, 'burrow', { delay: 4, interval: 0.5 })], { to: 9, hint: '새싹은 제자리에서 쏩니다. 씨앗일 때 베는 편이 쉽습니다.' }),
      p('T05_healer', '약초꾼', 9, 4, 0.9, [c('S_Leaf', 1, 'corners', { delay: 1 }), s('N_RedGreen', 0.45, 'ring', { delay: 3 }), s('N_Cherry', 0.55, 'clusters', { interval: 0.3 })], { hint: '잎 토마토가 동료를 살립니다. 먼저 베세요.' }),
      p('T05_prism', '이슬 무지개', 8, 6, 1.2, [c('R_Prism', 1, 'clusters', { delay: 2 }), s('N_Cherry', 0.6, 'burrow', { delay: 3, interval: 0.25 }), s('M_Sprout', 0.4, 'burrow', { delay: 6, interval: 0.3 })], { hint: '무지개를 치는 동안에도 싹은 발밑에서 자랍니다.' }),
      p('T05_grove', '숲지기 행차', 10, 8, 0.8, [c('S_Leaf', 2, 'pincer', { elite: true, delay: 1 }), s('N_RedGreen', 0.82, 'pincer', { delay: 1 }), s('N_Smoke', 0.18, 'corners', { delay: 4 })], { hint: '양쪽에 치유사가 하나씩 섭니다. 가까운 쪽부터 끊으세요.' }),
      p('T05_golden', '금빛 도토리', 22, 12, 0.9, [c('G_Golden', 1, 'burrow', { delay: 1 }), s('N_RedGreen', 0.5, 'pincer', { delay: 2 }), s('N_Cherry', 0.5, 'burrow', { delay: 4 })], { every: 6, hint: '황금 토마토가 땅에서 솟아 달아납니다.' }),
      p('T05_hedge', '선인장 울타리', 11, 21, 0.9, [s('S_Cactus', 0.14, 'ring', { delay: 1 }), c('S_Leaf', 1, 'corners', { delay: 2 }), s('N_RedGreen', 0.5, 'spiral', { delay: 4, interval: 0.4 }), s('N_Cherry', 0.36, 'burrow', { delay: 6 })], { hint: '가시가 둥글게 막고 안으로 뛰어듭니다.' }),
      p('T05_crown', '덩굴 왕관', 12, 31, 0.8, [c('G_Crown', 1, 'escort', { elite: true, delay: 2 }), c('S_Leaf', 1, 'escort', { delay: 2 }), s('N_RedGreen', 0.6, 'ring', { delay: 4, interval: 0.4 }), s('M_Sprout', 0.4, 'burrow', { delay: 8 })], { hint: '지휘관과 치유사, 누구를 먼저 벨지 고르세요.' }),
      p('T05_overgrow', '뒤덮인 마을', 13, 41, 1.1, [c('S_Leaf', 2, 'corners', { elite: true, delay: 3 }), s('S_Cactus', 0.1, 'ring', { delay: 1 }), s('N_RedGreen', 0.4, 'ring', { delay: 5, interval: 0.35 }), s('N_Cherry', 0.5, 'burrow', { interval: 0.2 })], { hint: '솟고 뛰고 되살립니다. 구석의 잎부터 걷어 내세요.' }),
    ],
    bosses: ['B_T05'], uniques: ['U_T05_1', 'U_T05_2'], set: 'SET_T05',
    signature: '치유사와 씨앗을 먼저 끊고, 작은 떼로 처치 연쇄를 잇습니다.', goal: '처치할수록 강해지는 무기와 숲지기의 넝쿨옷. 작은 떼가 많아 처치 발동을 시험하기 좋습니다.',
  },

  /* ───────────── T06 태엽 황동 성채 · 흐르는 바닥을 읽는다 ───────────── */
  {
    id: 'T06', order: 6, name: '태엽 황동 성채', title: '늦지 않는 성',
    blurb: '모든 것이 제시간에 움직입니다. 손님이 다치는 것까지 일정에 있습니다.',
    baseLevel: 6, halfSize: 48,
    palette: {
      floor: ['#4a3d25', '#63532f', '#7c6a3b', '#5d7466', '#96834a'], wall: ['#2d2419', '#54422a', '#886938', '#c79c52'],
      accent: ['#3f8f86', '#f0c35a', '#d8633a'], glow: '#ffcf6b', fog: '#ccb591', void: '#19140e',
    },
    tileset: 'brass', props: ['mainspring', 'clock_pillar', 'pipe_stack', 'brass_soldier', 'pressure_gauge', 'key_rack', 'cog_pile'], music: 'brass',
    rule: { r: 'gears', count: 5, radius: 7, turn: 40, dmg: 0.4 },
    ruleName: '톱니 바닥', ruleText: '톱니판 5장이 위에 선 모두를 화살표 쪽으로 흘려보내고, 토마토는 초당 40도 돌려세웁니다. 판 가장자리의 이빨은 영웅도 토마토도 뭅니다.',
    patterns: [
      p('T06_roll', '출근 점호', 10, 1, 1, [s('N_Red', 0.7, 'line', { interval: 0.5 }), s('N_Cherry', 0.3, 'gates', { delay: 4 })], { to: 8, hint: '톱니판에 서면 화살표 쪽으로 흘러갑니다. 어디로 가는지 보세요.' }),
      p('T06_shift', '교대 시간', 10, 1, 1, [s('N_Red', 0.6, 'pincer', { interval: 0.5 }), s('N_Cherry', 0.4, 'pincer', { delay: 4, interval: 0.3 })], { to: 20, hint: '양쪽에서 옵니다. 한쪽을 톱니판에 태워 늦추세요.' }),
      p('T06_belt', '실려 온 짐', 10, 2, 1, [s('N_Red', 0.75, 'pincer', { interval: 0.5 }), s('M_Gear', 0.25, 'line', { delay: 5, interval: 0.6 })], { to: 9, hint: '데굴 톱니는 곧게만 구릅니다. 옆으로 한 걸음이면 됩니다.' }),
      p('T06_press', '압착 공정', 9, 4, 0.9, [s('N_Stone', 0.4, 'line', { interval: 0.6 }), s('N_RedBlack', 0.25, 'line', { delay: 5, interval: 0.8 }), s('M_Gear', 0.35, 'line', { delay: 7 })], { hint: '방패 뒤에 폭탄이 숨어 옵니다.' }),
      p('T06_prism', '유리 톱니', 8, 8, 0.85, [c('R_Prism', 1, 'clusters', { delay: 2 }), s('G_Cyclops', 0.06, 'corners', { delay: 1 }), s('N_Stone', 0.42, 'line', { delay: 2 }), s('N_RedBlack', 0.27, 'pincer', { delay: 4, interval: 0.8 }), s('M_Gear', 0.25, 'pincer', { delay: 7 })], { hint: '무지개는 18초만 머뭅니다. 외눈의 광선을 먼저 확인하세요.' }),
      p('T06_inspector', '은빛 검사관', 10, 11, 0.8, [c('S_Silver', 2, 'escort', { elite: true, delay: 1 }), s('N_Stone', 0.5, 'escort', { delay: 1 }), s('N_RedBlack', 0.3, 'stream', { delay: 5, interval: 0.9 }), s('M_Gear', 0.2, 'gates', { delay: 8 })], { hint: '은빛 토마토는 단단합니다. 이빨에 밀어 넣으세요.' }),
      p('T06_golden', '금도금 열쇠', 22, 12, 0.8, [c('G_Golden', 1, 'line', { delay: 1 }), s('N_RedBlack', 0.25, 'pincer', { delay: 2 }), s('N_Red', 0.3, 'gates', { delay: 5 }), s('M_Gear', 0.45, 'spiral', { delay: 3 })], { every: 6, hint: '황금 토마토가 톱니판 사이로 달아납니다.' }),
      p('T06_clock', '열두 시 방향', 11, 21, 0.9, [s('N_RedBlack', 0.28, 'spiral', { interval: 0.8 }), s('M_Gear', 0.17, 'spiral', { delay: 5 }), s('N_Stone', 0.42, 'spiral', { delay: 2, interval: 0.5 }), s('G_Cyclops', 0.06, 'corners', { delay: 4, elite: true }), s('S_Silver', 0.07, 'ring', { delay: 6 })], { hint: '시곗바늘처럼 한 방향씩 차례로 옵니다.' }),
      p('T06_engine', '대기관 가동', 13, 31, 0.75, [s('G_Metal', 0.1, 'gates', { elite: true, interval: 1.5 }), c('G_Cyclops', 2, 'corners', { delay: 2 }), s('N_Stone', 0.4, 'line', { delay: 3 }), s('N_RedBlack', 0.28, 'pincer', { delay: 6, interval: 0.8 }), s('M_Gear', 0.22, 'gates', { delay: 9 })], { hint: '무거운 것이 먼저, 터지는 것이 나중에 옵니다.' }),
      p('T06_midnight', '자정의 태엽', 13, 41, 0.9, [s('G_Metal', 0.06, 'pincer', { elite: true, delay: 1 }), s('S_Silver', 0.06, 'line', { delay: 4 }), s('G_Cyclops', 0.03, 'corners', { delay: 2 }), s('N_Stone', 0.33, 'spiral', { delay: 3, interval: 0.4 }), s('N_RedBlack', 0.28, 'spiral', { delay: 6, interval: 0.8 }), s('M_Gear', 0.24, 'gates', { delay: 9 })], { hint: '나선과 협공이 겹칩니다. 톱니판의 화살표를 타고 빠지세요.' }),
    ],
    bosses: ['B_T06'], uniques: ['U_T06_1', 'U_T06_2'], set: 'SET_T06',
    signature: '방패 토마토를 톱니판에 태워 등을 보게 하고, 그 틈에 강공격을 넣습니다.', goal: '박자로 싸우는 무기와 태엽공의 앞치마. 강공격과 전장 기술을 자주 쓰는 빌드의 집입니다.',
  },

  /* ───────────── T07 붉은달 고딕 성당 · 밤을 기다린다 ───────────── */
  {
    id: 'T07', order: 7, name: '붉은달 고딕 성당', title: '끝나지 않는 저녁 예배',
    blurb: '달이 뜨면 모두가 사나워집니다. 신도도, 박쥐도, 당신도.',
    baseLevel: 7, halfSize: 46,
    palette: {
      floor: ['#3f2631', '#55323f', '#6d424f', '#855663', '#a07480'], wall: ['#23141f', '#42212f', '#6b3345', '#96606c'],
      accent: ['#d22846', '#f0d6c6', '#7c4fae'], glow: '#ff3b5c', fog: '#c197a4', void: '#170a14',
    },
    tileset: 'gothic', props: ['moon_chalice', 'stained_window', 'broken_pew', 'confessional', 'candelabra', 'gargoyle', 'fallen_bell', 'rose_hedge'], music: 'gothic',
    rule: { r: 'bloodmoon', period: 30, duration: 10, enemyDamage: 0.35, heroLeech: 0.03 },
    ruleName: '붉은 달', ruleText: '30초마다 10초 동안 붉은 달이 뜹니다. 토마토는 35% 더 아프게 물고, 영웅은 준 피해의 3%를 생명력으로 되찾습니다.',
    patterns: [
      p('T07_vesper', '저녁 종', 10, 1, 1, [s('N_Red', 0.6, 'gates', { interval: 0.5 }), s('N_Cherry', 0.4, 'ring', { delay: 4 })], { to: 8, hint: '달이 뜨면 물러서지 말고 베세요. 생명력이 돌아옵니다.' }),
      p('T07_pews', '긴 의자 사이', 10, 1, 1, [s('N_Red', 0.5, 'stream', { interval: 0.5 }), s('N_Cherry', 0.5, 'ring', { delay: 4 })], { to: 20, hint: '줄지어 오다 둘러섭니다. 둘러서기 전에 줄을 끊으세요.' }),
      p('T07_candles', '촛불 든 떼', 10, 2, 1, [s('N_Cherry', 0.7, 'pincer', { interval: 0.2 }), s('N_Red', 0.3, 'ring', { delay: 4, interval: 0.4 })], { to: 9, hint: '달이 뜨려 하면 떼를 조금 남겨 두세요. 벨수록 되찾습니다.' }),
      p('T07_bats', '종탑의 박쥐', 9, 4, 0.9, [s('S_Bat', 0.25, 'airdrop', { interval: 0.5 }), s('N_Black', 0.35, 'ring', { delay: 4 }), s('N_Red', 0.4, 'gates')], { hint: '맴돌다 내리꽂습니다. 내려온 순간 베세요.' }),
      p('T07_prism', '창에 든 빛', 8, 6, 1, [c('R_Prism', 1, 'airdrop', { delay: 2 }), s('N_Black', 0.45, 'ring'), s('N_RedBlack', 0.2, 'ring', { delay: 5 }), s('N_Cherry', 0.35, 'ring', { delay: 8 })], { hint: '둥글게 조여 오는 안에 무지개가 18초 머뭅니다.' }),
      p('T07_bishop', '왕관 쓴 주교', 10, 8, 0.8, [c('G_Crown', 1, 'escort', { elite: true, delay: 2 }), s('N_Black', 0.5, 'escort', { delay: 2 }), s('N_RedBlack', 0.2, 'gates', { delay: 5 }), s('N_Cherry', 0.3, 'gates', { delay: 6 })], { hint: '달이 뜨기 전에 주교를 쓰러뜨리면 밤이 쉬워집니다.' }),
      p('T07_golden', '헌금함', 22, 12, 0.8, [c('G_Golden', 1, 'ring', { delay: 1 }), s('S_Bat', 0.25, 'airdrop', { delay: 2 }), s('N_Cherry', 0.75, 'gates', { delay: 2, interval: 0.2 })], { every: 6, hint: '황금 토마토가 헌금을 흘립니다.' }),
      p('T07_swarm', '밤의 합창대', 11, 21, 1.1, [s('S_Bat', 0.3, 'spiral', { interval: 0.4 }), s('N_Cherry', 0.5, 'stream', { delay: 2, interval: 0.2 }), s('N_RedBlack', 0.2, 'pincer', { delay: 7 })], { hint: '하늘과 바닥이 함께 옵니다. 휠윈드로 길을 여세요.' }),
      p('T07_lord', '붉은 밤의 주인', 13, 31, 0.75, [c('R_DarkLord', 1, 'escort', { elite: true, delay: 1 }), c('G_Crown', 1, 'corners', { delay: 6 }), s('S_Bat', 0.25, 'airdrop', { delay: 3 }), s('N_Black', 0.75, 'ring', { delay: 5, interval: 0.4 })], { hint: '영주와 주교가 만나기 전에 하나를 지우세요.' }),
      p('T07_longnight', '긴 밤', 13, 41, 0.95, [c('G_Crown', 2, 'pincer', { elite: true, delay: 2 }), s('S_Bat', 0.18, 'spiral', { delay: 4, interval: 0.4 }), s('N_Black', 0.38, 'ring'), s('N_RedBlack', 0.2, 'ring', { delay: 7 }), s('N_Cherry', 0.24, 'stream', { delay: 3, interval: 0.25 })], { hint: '주교 둘이 양쪽에 섭니다. 달이 뜨면 더 큰 쪽으로 가세요.' }),
    ],
    bosses: ['B_T07'], uniques: ['U_T07_1', 'U_T07_2'], set: 'SET_T07',
    signature: '붉은 달이 뜬 10초에 가장 큰 무리를 남겨 두었다가 맞으면서 되찾습니다.', goal: '낮은 생명력에서 빛나는 무기와 밤미사 예장. 과즙 흘림·흡수 빌드의 목적지입니다.',
  },

  /* ───────────── T08 천공 바람 요새 · 바람으로 벽에 박는다 ───────────── */
  {
    id: 'T08', order: 8, name: '천공 바람 요새', title: '구름 위의 빨랫줄',
    blurb: '하늘에서 토마토가 떨어지는 맑은 날입니다. 우산은 도움이 되지 않습니다.',
    baseLevel: 8, halfSize: 52,
    palette: {
      floor: ['#8d94ab', '#a5acc0', '#bcc2d2', '#d2d6e0', '#e8e8ea'], wall: ['#4b5677', '#7080a3', '#9db0cc', '#e0e9f2'],
      accent: ['#4ba3e8', '#f2c14e', '#e86a5c'], glow: '#d8f2ff', fog: '#c5daed', void: '#6c9fd0',
    },
    tileset: 'sky', props: ['wind_rose', 'pennant_pole', 'windmill', 'cloud_tuft', 'kite_rack', 'watch_horn', 'stone_balustrade'], music: 'sky',
    rule: { r: 'gusts', period: 14, duration: 3, force: 7, warn: 2 },
    ruleName: '높은 바람', ruleText: '14초마다 깃발이 2초 먼저 방향을 알리고, 돌풍이 3초 동안 모두를 그쪽으로 밉니다.',
    patterns: [
      p('T08_drop', '첫 낙하', 10, 1, 1.1, [s('N_Cherry', 1, 'airdrop', { interval: 0.4 })], { to: 8, hint: '그림자가 먼저 보입니다. 내려앉은 순간 베세요.' }),
      p('T08_breeze', '산들바람', 10, 1, 0.95, [s('N_RedGreen', 0.3, 'gates', { interval: 0.8 }), s('N_Cherry', 0.7, 'line', { delay: 3 })], { to: 20, hint: '깃발이 펄럭이는 쪽으로 밀립니다. 벽에 몰리지 마세요.' }),
      p('T08_kites', '연 날리기', 10, 2, 1, [s('N_Red', 0.5, 'pincer', { interval: 0.4 }), s('N_Cherry', 0.5, 'airdrop', { delay: 4, interval: 0.3 })], { to: 9, hint: '묵직한 놈을 바람 부는 쪽으로 밀어 벽에 박으세요.' }),
      p('T08_halo', '구름 성가대', 9, 4, 0.85, [c('D_Angel', 1, 'spiral', { delay: 1 }), s('N_Cherry', 1, 'gates', { interval: 0.25 })], { hint: '천사도 바람에 밀립니다. 밀리는 쪽에서 기다리세요.' }),
      p('T08_prism', '구름 사이 무지개', 8, 6, 0.95, [c('R_Prism', 1, 'airdrop', { delay: 2 }), s('N_RedGreen', 0.6, 'airdrop', { delay: 3, interval: 0.5 }), s('N_Cherry', 0.4, 'airdrop', { delay: 7, interval: 0.3 })], { hint: '무지개는 18초만 머뭅니다. 돌풍이 벽으로 밀어 줍니다.' }),
      p('T08_eyewall', '외눈 망루', 10, 9, 0.8, [c('G_Cyclops', 1, 'escort', { elite: true, delay: 2 }), s('N_RedGreen', 0.5, 'escort', { delay: 2 }), s('N_Cherry', 0.5, 'airdrop', { delay: 5 })], { hint: '돌풍을 타고 광선 안쪽으로 파고드세요.' }),
      p('T08_golden', '떨어진 금화 주머니', 22, 12, 0.9, [c('G_Golden', 1, 'airdrop', { delay: 1 }), s('N_Cherry', 1, 'airdrop', { delay: 3, interval: 0.2 })], { every: 6, hint: '황금 토마토를 맞바람에 세우세요.' }),
      p('T08_lancers', '하늘 기사단', 12, 21, 0.8, [s('D_Knight', 0.08, 'pincer', { elite: true, delay: 1 }), c('D_Angel', 2, 'corners', { delay: 3 }), s('N_RedGreen', 0.92, 'airdrop', { delay: 4, interval: 0.4 })], { hint: '기사는 정면을 막습니다. 바람이 돌려세울 때를 노리세요.' }),
      p('T08_armada', '구름 함대', 12, 31, 0.9, [s('G_Cyclops', 0.06, 'corners', { elite: true, delay: 3 }), c('D_Angel', 2, 'line', { delay: 1 }), s('N_RedGreen', 0.44, 'airdrop', { delay: 4, interval: 0.4 }), s('N_Cherry', 0.5, 'line', { delay: 2, interval: 0.2 })], { hint: '한쪽 벽에서 밀려옵니다. 맞바람일 때 물러서지 마세요.' }),
      p('T08_hail', '붉은 우박', 12, 41, 1.1, [s('N_Cherry', 0.5, 'airdrop', { interval: 0.2 }), s('N_RedGreen', 0.3, 'airdrop', { delay: 5 }), s('N_RedBlack', 0.15, 'airdrop', { delay: 9 }), s('G_Cyclops', 0.05, 'corners', { delay: 2, elite: true })], { hint: '쉴 틈 없이 떨어집니다. 그림자 사이로 다니세요.' }),
    ],
    bosses: ['B_T08'], uniques: ['U_T08_1', 'U_T08_2'], set: 'SET_T08',
    signature: '돌풍 방향으로 강공격을 얹어 무리를 벽에 박습니다.', goal: '움직이며 베는 무기와 구르기를 더 주는 외투. 밀어내기 빌드를 시험하는 곳입니다.',
  },

  /* ───────────── T09 심해 산호 궁전 · 마른 땅을 다툰다 ───────────── */
  {
    id: 'T09', order: 9, name: '심해 산호 궁전', title: '물시계의 방',
    blurb: '왕은 밀물에 떠났고 썰물에 돌아오지 않았습니다. 남은 것은 소금에 절인 토마토뿐입니다.',
    baseLevel: 9, halfSize: 52,
    palette: {
      floor: ['#2f5f66', '#417a7d', '#579492', '#76aea6', '#9ac8bb'], wall: ['#17324a', '#28566d', '#4a8793', '#a7d8d0'],
      accent: ['#f08a7c', '#f5e2b8', '#8c6ad0'], glow: '#7ef0e0', fog: '#87c7cd', void: '#081a2b',
    },
    tileset: 'coral', props: ['pearl_shell', 'coral_fan', 'sunken_pillar', 'anchor', 'barnacle_chest', 'kelp_bed', 'whale_rib'], music: 'coral',
    rule: { r: 'tide', period: 22, duration: 9, slow: 0.25, band: 34 },
    ruleName: '밀물과 썰물', ruleText: '22초마다 한쪽 벽에서 물이 폭 34까지 차올라 9초 머뭅니다. 물속에서는 모두가 25% 느립니다.',
    patterns: [
      p('T09_shore', '파도 앞줄', 10, 1, 1, [s('N_Red', 0.5, 'line', { interval: 0.4 }), s('N_Frozen', 0.5, 'line', { delay: 5, interval: 0.4 })], { to: 8, hint: '물이 차오르면 마른 쪽으로 나와 기다리세요.' }),
      p('T09_hoppers', '첨벙 뜀', 10, 1, 0.9, [s('N_RedGreen', 0.3, 'pincer', { interval: 0.8 }), s('N_Cherry', 0.7, 'ring', { delay: 3 })], { to: 20, hint: '뛰는 토마토가 섞였습니다. 물 없는 쪽부터 정리하세요.' }),
      p('T09_paddle', '물장구', 10, 2, 1, [s('N_Cherry', 0.6, 'clusters', { interval: 0.25 }), s('N_Red', 0.4, 'stream', { delay: 4, interval: 0.5 })], { to: 9, hint: '물속의 떼는 느립니다. 마른 땅에서 기다리세요.' }),
      p('T09_bubbles', '거품 부화', 9, 4, 1.1, [s('M_Bubble', 0.5, 'clusters', { interval: 0.4 }), s('N_Frozen', 0.5, 'line', { delay: 3 })], { hint: '거품 떼가 길을 막습니다. 터뜨리며 나가세요.' }),
      p('T09_prism', '조개 속 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'line', { delay: 2 }), s('S_Ghost', 0.18, 'spiral', { delay: 1 }), s('N_Frozen', 0.4, 'pincer', { delay: 3 }), s('N_RedGreen', 0.42, 'ring', { delay: 5 })], { hint: '무지개는 18초만 머뭅니다. 물에서는 무지개도 느립니다.' }),
      p('T09_reef', '산호 호위대', 10, 8, 0.8, [c('G_Crystal', 1, 'escort', { elite: true, delay: 2 }), s('N_RedGreen', 0.5, 'escort', { delay: 2 }), s('S_Ghost', 0.15, 'corners', { delay: 4 }), s('N_Frozen', 0.35, 'line', { delay: 5 })], { hint: '갈라지는 수정을 마른 땅에서 맞으세요.' }),
      p('T09_golden', '가라앉은 금고', 22, 12, 0.85, [c('G_Golden', 1, 'corners', { delay: 1 }), s('N_RedGreen', 0.5, 'line', { delay: 2 }), s('M_Bubble', 0.5, 'ring', { delay: 3 })], { every: 6, hint: '황금 토마토를 물 쪽으로 모세요.' }),
      p('T09_tideguard', '밀물 근위', 12, 21, 0.8, [s('D_Knight', 0.08, 'line', { elite: true, delay: 1, interval: 1 }), s('S_Ghost', 0.16, 'corners', { delay: 4 }), s('N_Frozen', 0.46, 'line', { delay: 2 }), s('M_Bubble', 0.3, 'clusters', { delay: 6 })], { hint: '근위대가 한 줄로 밀려옵니다. 옆으로 돌아 나가세요.' }),
      p('T09_court', '산호 조정', 12, 31, 0.9, [s('G_Crystal', 0.07, 'pincer', { elite: true, delay: 2 }), s('S_Ghost', 0.15, 'corners', { delay: 4 }), s('N_RedGreen', 0.38, 'line', { interval: 0.4 }), s('M_Bubble', 0.4, 'clusters', { delay: 3, interval: 0.25 })], { hint: '거품이 마른 땅을 먼저 차지합니다. 넓게 터뜨리세요.' }),
      p('T09_whirlpool', '물회오리', 12, 41, 1, [s('N_RedGreen', 0.36, 'spiral', { interval: 0.35 }), s('N_Frozen', 0.4, 'spiral', { delay: 3, interval: 0.35 }), s('G_Crystal', 0.06, 'pincer', { delay: 5, elite: true }), s('S_Ghost', 0.18, 'ring', { delay: 8 })], { hint: '나선으로 감겨 듭니다. 감기는 반대로 도세요.' }),
    ],
    bosses: ['B_T09'], uniques: ['U_T09_1', 'U_T09_2'], set: 'SET_T09',
    signature: '물이 찬 쪽에 적을 묶어 두고 마른 땅에서 한 줄씩 받아냅니다.', goal: '모으고 미는 물의 무기와 산호 잠수부의 채비. 적이 느려지는 시간이 길어 느린 무기도 키우기 편합니다.',
  },

  /* ───────────── T10 폭풍 번개 신전 · 박자에 맞춰 피뢰침을 옮긴다 ───────────── */
  {
    id: 'T10', order: 10, name: '폭풍 번개 신전', title: '하늘이 화난 날',
    blurb: '벼락은 같은 곳에 두 번 떨어지지 않는다고 합니다. 여기서는 두 번째가 진짜입니다.',
    baseLevel: 10, halfSize: 56,
    palette: {
      floor: ['#1f2b49', '#2a3a5c', '#394c70', '#4c6286', '#68809f'], wall: ['#131c33', '#28395b', '#4a648c', '#8fabcb'],
      accent: ['#ffe45c', '#7ab8ff', '#c08a3e'], glow: '#ffef8a', fog: '#9db2d4', void: '#0a101f',
    },
    tileset: 'storm', props: ['storm_coil', 'copper_statue', 'rain_basin', 'split_column', 'thunder_drum', 'prayer_flags', 'glass_tree'], music: 'storm',
    rule: { r: 'lightning', period: 5, count: 3, radius: 5, warn: 1.2, dmg: 1.2, rods: 4 },
    ruleName: '벼락 신호', ruleText: '5초마다 벼락 3줄기가 1.2초 예고 뒤 떨어집니다. 피뢰침 4기는 곁에 떨어질 벼락을 받아 적만 치고 충전됩니다. 충전된 피뢰침이 한 번 더 받으면 크게 방전하고 잠시 식습니다.',
    patterns: [
      p('T10_drizzle', '가랑비', 10, 1, 1, [s('N_Red', 0.5, 'corners', { interval: 0.5 }), s('N_Frozen', 0.5, 'corners', { delay: 4 })], { to: 8, hint: '피뢰침 곁에 서면 내게 올 벼락을 피뢰침이 받습니다.' }),
      p('T10_gallop', '마른 천둥', 10, 1, 0.85, [s('N_RedYellow', 0.3, 'corners', { interval: 0.9 }), s('N_Red', 0.7, 'gates', { delay: 3 })], { to: 20, hint: '돌진을 피뢰침 옆으로 흘리세요.' }),
      p('T10_copper', '구리 종 치기', 10, 2, 1, [s('N_Red', 0.6, 'ring', { interval: 0.4 }), s('N_Cherry', 0.4, 'pincer', { delay: 4, interval: 0.3 })], { to: 9, hint: '피뢰침이 벼락을 두 번 받으면 크게 방전합니다. 떼를 붙여 두세요.' }),
      p('T10_cold', '찬비', 9, 4, 0.95, [s('N_Frozen', 0.6, 'ring', { interval: 0.4 }), s('N_RedYellow', 0.4, 'pincer', { delay: 4, interval: 0.8 })], { hint: '느려진 다리로는 벼락을 못 피합니다. 한기를 구르기로 털어 내세요.' }),
      p('T10_prism', '비 갠 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'corners', { delay: 2 }), s('G_Cyclops', 0.06, 'corners', { delay: 1 }), s('N_RedYellow', 0.4, 'pincer', { delay: 4 }), s('N_Frozen', 0.54, 'spiral', { delay: 3, interval: 0.35 })], { hint: '무지개에 정신 팔려 발밑 예고를 놓치지 마세요.' }),
      p('T10_iron', '쇳덩이 행진', 10, 9, 0.75, [c('G_Metal', 2, 'escort', { elite: true, delay: 1 }), s('N_RedYellow', 0.5, 'escort', { delay: 1 }), s('N_Frozen', 0.5, 'corners', { delay: 5 })], { hint: '무거운 쇠 토마토를 피뢰침 곁에 세우세요.' }),
      p('T10_golden', '구리 도금', 22, 12, 0.85, [c('G_Golden', 1, 'corners', { delay: 1 }), s('N_RedYellow', 1, 'corners', { delay: 2, interval: 0.6 })], { every: 6, hint: '황금 토마토가 구석에서 달아납니다.' }),
      p('T10_choir', '천둥 성가', 12, 21, 0.85, [c('D_Angel', 2, 'ring', { delay: 2, elite: true }), s('N_RedYellow', 0.5, 'gates', { interval: 0.7 }), s('N_Frozen', 0.5, 'spiral', { delay: 4 })], { hint: '천사가 쏘는 빛과 하늘이 쏘는 빛을 구별하세요.' }),
      p('T10_tempest', '대폭풍', 13, 31, 0.8, [s('G_Cyclops', 0.07, 'corners', { delay: 1, elite: true }), s('G_Metal', 0.08, 'gates', { delay: 3, interval: 1.5 }), c('D_Angel', 1, 'ring', { delay: 5 }), s('N_Frozen', 0.85, 'spiral', { delay: 2, interval: 0.3 })], { hint: '방전시키고 다음 피뢰침으로 가세요. 벼락 한 박자면 닿습니다.' }),
      p('T10_judgment', '하늘의 판결', 13, 41, 0.9, [c('D_Angel', 2, 'corners', { elite: true, delay: 2 }), s('G_Metal', 0.06, 'pincer', { delay: 5 }), s('N_RedYellow', 0.5, 'corners', { interval: 0.5 }), s('N_Frozen', 0.44, 'ring', { delay: 4 })], { hint: '구석마다 달려옵니다. 충전된 피뢰침 곁에서 둘째 벼락을 기다리세요.' }),
    ],
    bosses: ['B_T10'], uniques: ['U_T10_1', 'U_T10_2'], set: 'SET_T10',
    signature: '박자에 맞춰 피뢰침을 충전하고, 무리를 붙여 방전시킨 뒤 다음 피뢰침으로 옮깁니다.', goal: '벼락을 부르는 무기와 번개지기의 제복. 감전이 자주 걸려 천둥 계열이 빨리 완성됩니다.',
  },

  /* ───────────── T11 백골왕 납골성 · 두 번 죽인다 ───────────── */
  {
    id: 'T11', order: 11, name: '백골왕 납골성', title: '출석부가 긴 무덤',
    blurb: '토마토에 왜 뼈가 있는지는 아무도 모릅니다. 왕은 물어보지 말라고 했습니다.',
    baseLevel: 11, halfSize: 44,
    palette: {
      floor: ['#4f4a49', '#66605c', '#7f7870', '#9a9286', '#b8afa0'], wall: ['#302c30', '#55504f', '#8a8276', '#d9d0b8'],
      accent: ['#efe4c4', '#6fb8a0', '#8f3448'], glow: '#b8f0d8', fog: '#c2beae', void: '#161417',
    },
    tileset: 'crypt', props: ['bone_ring', 'sarcophagus', 'skull_shelf', 'grave_lantern', 'broken_throne', 'ribcage_arch', 'urn_row'], music: 'crypt',
    rule: { r: 'bones', chance: 0.22, delay: 3, enemy: 'M_Skull' },
    ruleName: '두 번째 출석', ruleText: '쓰러진 토마토의 22%가 뼈 무더기를 남깁니다. 3초 안에 부수지 않으면 해골 토마토로 일어납니다.',
    patterns: [
      p('T11_rollcall', '출석 확인', 10, 1, 1, [s('N_Red', 0.6, 'burrow', { interval: 0.5 }), s('N_Cherry', 0.4, 'gates', { delay: 4 })], { to: 8, hint: '쓰러뜨린 자리의 뼈 무더기를 한 번 더 치세요.' }),
      p('T11_procession', '장례 행렬', 10, 1, 1, [s('N_Red', 0.7, 'stream', { interval: 0.5 }), s('N_Cherry', 0.3, 'burrow', { delay: 4 })], { to: 20, hint: '줄지어 옵니다. 쓰러진 자리마다 뼈 무더기를 보세요.' }),
      p('T11_picking', '뼈 줍기', 10, 2, 1, [s('N_Cherry', 0.7, 'gates', { interval: 0.25 }), s('M_Skull', 0.3, 'burrow', { delay: 3, interval: 0.6 })], { to: 9, hint: '해골은 땅속으로 옵니다. 흙더미가 멈춘 자리를 비키세요.' }),
      p('T11_whisper', '관 속 속삭임', 9, 4, 0.9, [s('N_Black', 0.4, 'burrow', { interval: 0.5 }), s('N_Red', 0.6, 'line', { delay: 3 })], { hint: '땅에서 솟은 검은 토마토가 등을 노립니다.' }),
      p('T11_prism', '묘비의 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'burrow', { delay: 2 }), s('S_Ghost', 0.2, 'corners', { delay: 1 }), s('N_Stone', 0.4, 'gates', { delay: 3 }), s('M_Skull', 0.4, 'burrow', { delay: 5 })], { hint: '무지개는 18초만 머뭅니다. 좁은 방이라 유령도 멀리 못 갑니다.' }),
      p('T11_silver', '은관 운구', 10, 9, 0.75, [c('S_Silver', 2, 'escort', { elite: true, delay: 1 }), s('N_Stone', 0.6, 'escort', { delay: 1 }), s('N_Black', 0.4, 'burrow', { delay: 5 })], { hint: '은빛 토마토를 치면서 뼈 무더기를 잊지 마세요.' }),
      p('T11_golden', '부장품 도둑', 22, 12, 0.8, [c('G_Golden', 1, 'burrow', { delay: 1 }), s('M_Skull', 0.45, 'burrow', { delay: 2 }), s('N_Black', 0.55, 'ring', { delay: 4 })], { every: 6, hint: '황금 토마토가 무덤에서 나와 달아납니다.' }),
      p('T11_knights', '백골 근위', 12, 21, 0.75, [s('D_Knight', 0.1, 'line', { elite: true, interval: 1.2 }), s('N_Stone', 0.4, 'line', { delay: 2 }), s('S_Ghost', 0.15, 'corners', { delay: 4 }), s('M_Skull', 0.35, 'burrow', { delay: 6 })], { hint: '방패 벽이 다가옵니다. 강공격으로 가르세요.' }),
      p('T11_mass', '대출석', 13, 31, 1.15, [s('M_Skull', 0.5, 'burrow', { interval: 0.2 }), s('N_Black', 0.4, 'ring', { delay: 5 }), s('S_Silver', 0.1, 'pincer', { delay: 8, elite: true })], { hint: '모두 일어났습니다. 좁은 곳에서 넓게 휘두르세요.' }),
      p('T11_coronation', '백골 대관식', 13, 41, 0.9, [c('D_Knight', 2, 'escort', { elite: true, delay: 2 }), s('N_Stone', 0.32, 'escort', { delay: 2 }), s('S_Silver', 0.06, 'line', { delay: 6 }), s('S_Ghost', 0.12, 'corners', { delay: 4 }), s('M_Skull', 0.5, 'burrow', { delay: 1, interval: 0.25 })], { hint: '행렬 앞은 막히고 발밑은 솟습니다. 옆구리를 여세요.' }),
    ],
    bosses: ['B_T11'], uniques: ['U_T11_1', 'U_T11_2'], set: 'SET_T11',
    signature: '처치한 자리를 떠나지 않고 뼈 무더기까지 쓸어, 다음 무리 전에 바닥을 비웁니다.', goal: '끝낼수록 되찾는 무기와 묘지기의 상복. 좁은 방에 적이 몰려 휩쓸기와 강공격 빌드가 빨리 자랍니다.',
  },

  /* ───────────── T12 흑요석 균열 성소 · 균열로 자리를 바꾼다 ───────────── */
  {
    id: 'T12', order: 12, name: '흑요석 균열 성소', title: '안팎이 바뀐 방',
    blurb: '들어온 문이 나가는 문이고, 나가는 문이 방금 구른 토마토입니다.',
    baseLevel: 12, halfSize: 50,
    palette: {
      floor: ['#1a1628', '#241e37', '#302848', '#3f355c', '#564a78'], wall: ['#0f0c1a', '#241a3a', '#43306a', '#7a55b0'],
      accent: ['#e04fd0', '#ff8ad8', '#f06a3a'], glow: '#f04fff', fog: '#8d72a6', void: '#08060f',
    },
    tileset: 'rift', props: ['rift_heart', 'obsidian_blade', 'floating_rubble', 'inverted_stair', 'bound_idol', 'lava_crack', 'void_lantern'], music: 'rift',
    rule: { r: 'rifts', pairs: 3, radius: 2.2, cooldown: 4 },
    ruleName: '짝균열', ruleText: '같은 빛의 균열 3쌍이 서로 이어집니다. 들어가면 짝에서 나오고 4초 동안 다시 쓸 수 없습니다. 토마토도 지나다닙니다.',
    patterns: [
      p('T12_step', '문턱 넘기', 10, 1, 1, [s('N_Red', 0.6, 'pincer', { interval: 0.5 }), s('N_Cherry', 0.4, 'pincer', { delay: 4 })], { to: 8, hint: '둘러싸이면 균열로 빠져나가 등 뒤를 잡으세요.' }),
      p('T12_scatter', '흩어진 무리', 10, 1, 1, [s('N_Red', 0.5, 'clusters', { interval: 0.4 }), s('N_Cherry', 0.5, 'clusters', { delay: 4 })], { to: 20, hint: '흩어져 옵니다. 균열로 가장 먼 무리부터 고르세요.' }),
      p('T12_lap', '앞지르기', 10, 2, 1, [s('N_Cherry', 0.6, 'stream', { interval: 0.3 }), s('N_Red', 0.4, 'ring', { delay: 4, interval: 0.4 })], { to: 9, hint: '줄지어 오는 떼를 균열로 앞질러 꽁무니부터 베세요.' }),
      p('T12_through', '관통 돌진', 9, 4, 0.9, [s('N_RedYellow', 0.5, 'line', { interval: 0.8 }), s('N_Black', 0.5, 'ring', { delay: 4 })], { hint: '균열로 달려든 돌진은 엉뚱한 곳으로 나옵니다.' }),
      p('T12_prism', '갈라진 빛', 8, 6, 0.85, [c('R_Prism', 1, 'pincer', { delay: 2 }), s('N_Smoke', 0.26, 'corners', { delay: 1 }), s('N_Black', 0.44, 'clusters', { delay: 3 }), s('N_RedYellow', 0.3, 'pincer', { delay: 5 })], { hint: '무지개가 균열로 사라지면 짝에서 맞으세요.' }),
      p('T12_magma', '균열의 용암', 10, 10, 0.75, [c('D_Lava', 2, 'escort', { elite: true, delay: 1 }), s('N_Black', 0.5, 'escort', { delay: 1 }), s('N_RedYellow', 0.5, 'line', { delay: 5 })], { hint: '용암 발자국이 균열 입구를 막습니다.' }),
      p('T12_golden', '주머니 구멍', 22, 12, 0.8, [c('G_Golden', 1, 'clusters', { delay: 1 }), s('N_Black', 0.72, 'spiral', { delay: 2 }), s('N_Smoke', 0.28, 'corners', { delay: 3 })], { every: 6, hint: '황금 토마토도 균열을 지납니다.' }),
      p('T12_sermon', '뒤집힌 설교', 12, 21, 0.75, [c('R_DarkLord', 1, 'clusters', { elite: true, delay: 2 }), s('N_Smoke', 0.24, 'corners', { delay: 4 }), s('N_Black', 0.46, 'pincer', { delay: 1 }), s('N_RedYellow', 0.3, 'line', { delay: 6 })], { hint: '영주와 멀어지면 균열로 따라붙으세요.' }),
      p('T12_folded', '접힌 길', 12, 31, 0.85, [s('D_Lava', 0.07, 'clusters', { elite: true, delay: 2 }), s('N_Smoke', 0.2, 'corners', { delay: 4 }), s('N_RedYellow', 0.36, 'pincer', { interval: 0.6 }), s('N_Black', 0.37, 'ring', { delay: 3 })], { hint: '앞뒤에서 달려옵니다. 옆의 균열로 빠지세요.' }),
      p('T12_collapse', '무너지는 안팎', 13, 41, 0.9, [s('D_Lava', 0.08, 'pincer', { elite: true, delay: 1 }), s('N_RedYellow', 0.35, 'gates', { interval: 0.6 }), s('N_Black', 0.37, 'ring', { delay: 4 }), s('N_RedBlack', 0.2, 'clusters', { delay: 8 })], { hint: '설 곳이 줄어듭니다. 균열을 아껴 쓰세요.' }),
    ],
    bosses: ['B_T12'], uniques: ['U_T12_1', 'U_T12_2'], set: 'SET_T12',
    signature: '짝균열로 빠져나와 몰려든 무리의 등을 강공격으로 긋습니다.', goal: '조준이 전부인 무기와 균열 순례자의 겉옷. 균열의 짝을 외울수록 깊이 내려갑니다.',
  },

  /* ───────────── T13 마법 도서관 도시 · 읽을 책을 고른다 ───────────── */
  {
    id: 'T13', order: 13, name: '마법 도서관 도시', title: '연체료가 쌓인 거리',
    blurb: '책이 사람을 빌려 가던 도시입니다. 토마토 즙이 묻은 책은 반납되지 않습니다.',
    baseLevel: 13, halfSize: 52,
    palette: {
      floor: ['#57301f', '#6f3f26', '#88502d', '#a16437', '#ba7c48'], wall: ['#2a1c2b', '#4d3034', '#7b4a3d', '#b9835a'],
      accent: ['#2f5fb0', '#f3e3b8', '#3fa06a'], glow: '#ffd98a', fog: '#d3bca9', void: '#1a1119',
    },
    tileset: 'library', props: ['open_codex', 'tall_shelf', 'reading_desk', 'floating_books', 'globe_stand', 'ladder_rail', 'paper_lamp', 'scroll_bin'], music: 'library',
    rule: {
      r: 'tomes', period: 18,
      buffs: [
        { id: 'tome_edge', name: '칼의 장', duration: 12, mods: [{ stat: 'basicDmg', kind: 'inc', value: 0.25 }, { stat: 'critChance', kind: 'flat', value: 0.08 }] },
        { id: 'tome_echo', name: '메아리의 장', duration: 12, mods: [{ stat: 'skillDmg', kind: 'inc', value: 0.3 }, { stat: 'manaRegen', kind: 'flat', value: 3 }] },
        { id: 'tome_feather', name: '깃털의 장', duration: 12, mods: [{ stat: 'moveSpeed', kind: 'inc', value: 0.15 }, { stat: 'attackSpeed', kind: 'inc', value: 0.15 }] },
        { id: 'tome_cover', name: '표지의 장', duration: 12, mods: [{ stat: 'damageTaken', kind: 'more', value: -0.2 }, { stat: 'heavyDmg', kind: 'inc', value: 0.2 }] },
        {
          id: 'tome_margin', name: '여백의 장', duration: 12,
          triggers: [{ on: 'basicHit', nth: 4, cooldown: 0.5, do: [{ k: 'circle', at: 'target', radius: 4, max: 6, hit: { mul: 0.5, element: 'lightning', tags: ['proc', 'area'] }, vfx: 'page_burst' }] }],
        },
      ],
    },
    ruleName: '펼친 책', ruleText: '18초마다 서로 다른 책 두 권이 펼쳐집니다. 한 권을 읽으면 12초 동안 힘을 얻고 다른 한 권은 덮입니다.',
    patterns: [
      p('T13_lend', '대출 시작', 10, 1, 1.15, [s('N_Cherry', 1, 'stream', { interval: 0.35 })], { to: 8, hint: '책은 두 권 중 한 권만 읽을 수 있습니다.' }),
      p('T13_aisle', '서가 사이', 10, 1, 0.9, [s('N_RedGreen', 0.3, 'line', { interval: 0.7 }), s('N_Cherry', 0.7, 'stream', { delay: 4, interval: 0.3 })], { to: 20, hint: '뛰는 토마토를 피해 책까지 길을 내세요.' }),
      p('T13_index', '목차 줄서기', 10, 2, 1, [s('N_Red', 0.5, 'gates', { interval: 0.5 }), s('N_Cherry', 0.5, 'ring', { delay: 4, interval: 0.2 })], { to: 9, hint: '둘러싸이기 전에 어느 책을 읽을지 정하세요.' }),
      p('T13_pages', '흩날린 책장', 9, 4, 1.15, [s('M_Page', 0.4, 'spiral', { interval: 0.25 }), s('N_Cherry', 0.6, 'gates', { delay: 3, interval: 0.25 })], { hint: '책장이 감겨 옵니다. 감기기 전에 한쪽을 여세요.' }),
      p('T13_prism', '색칠한 삽화', 8, 6, 0.9, [c('R_Prism', 1, 'spiral', { delay: 2 }), c('D_Angel', 1, 'corners', { delay: 1 }), s('N_RedGreen', 0.62, 'gates', { delay: 3 }), s('M_Page', 0.38, 'ring', { delay: 5 })], { hint: '무지개는 18초만 머뭅니다. 구석의 천사가 방해합니다.' }),
      p('T13_binder', '제본 장인', 10, 8, 0.8, [c('G_Crystal', 1, 'escort', { elite: true, delay: 2 }), s('N_RedGreen', 0.62, 'escort', { delay: 2 }), s('M_Page', 0.38, 'spiral', { delay: 5, interval: 0.25 })], { hint: '갈라지는 적에는 넓게 치는 책이 좋습니다.' }),
      p('T13_golden', '금박 초판본', 22, 12, 0.9, [c('G_Golden', 1, 'stream', { delay: 1 }), s('N_Cherry', 0.6, 'stream', { delay: 2, interval: 0.2 }), s('M_Page', 0.4, 'ring', { delay: 4 })], { every: 6, hint: '깃털의 장을 읽으면 황금 토마토를 따라잡습니다.' }),
      p('T13_faculty', '서리 학과', 12, 21, 0.8, [c('D_FrostMage', 1, 'corners', { elite: true, delay: 1 }), c('D_Angel', 2, 'ring', { delay: 3 }), s('N_RedGreen', 0.68, 'gates', { delay: 2, interval: 0.4 }), s('M_Page', 0.32, 'spiral', { delay: 6 })], { hint: '술사에게 가는 길에 어느 책을 읽을지 정하세요.' }),
      p('T13_forbidden', '금서 구역', 12, 31, 0.95, [c('D_FrostMage', 1, 'ring', { elite: true, delay: 3 }), s('G_Crystal', 0.06, 'pincer', { delay: 6 }), s('M_Page', 0.36, 'spiral', { interval: 0.25 }), s('N_RedGreen', 0.58, 'line', { delay: 2, interval: 0.4 })], { hint: '책장은 감기고 나머지는 뜁니다. 버틸 책인지 벨 책인지 고르세요.' }),
      p('T13_overdue', '연체자 총집합', 13, 41, 1.1, [s('N_Cherry', 0.38, 'stream', { interval: 0.2 }), s('M_Page', 0.36, 'spiral', { delay: 2, interval: 0.2 }), s('N_RedGreen', 0.2, 'airdrop', { delay: 5 }), s('G_Crystal', 0.06, 'pincer', { delay: 7, elite: true })], { hint: '쉬지 않고 밀려옵니다. 책 한 권이 한 웨이브를 바꿉니다.' }),
    ],
    bosses: ['B_T13'], uniques: ['U_T13_1', 'U_T13_2'], set: 'SET_T13',
    signature: '지금 무리에 맞는 책을 골라 12초 안에 큰 덩어리를 정리합니다.', goal: '강공격과 전장 기술이 맞물리는 무기와 야간 사서의 근무복. 판마다 다른 힘을 빌려 빌드를 시험합니다.',
  },

  /* ───────────── T14 별자리 천문 성소 · 무리를 별 아래 붙잡는다 ───────────── */
  {
    id: 'T14', order: 14, name: '별자리 천문 성소', title: '떨어지는 소원',
    blurb: '소원을 빌면 별이 떨어집니다. 별은 손님이 가장 많은 상부터 치웁니다.',
    baseLevel: 14, halfSize: 56,
    palette: {
      floor: ['#2c2a66', '#3a3880', '#4a4899', '#5d5bb0', '#7876c6'], wall: ['#191742', '#2f2c6b', '#504c9f', '#9490d8'],
      accent: ['#f5c84a', '#fff3c0', '#ff7fb0'], glow: '#ffe89a', fog: '#a2b3d7', void: '#0a0a24',
    },
    tileset: 'astral', props: ['armillary', 'star_chart', 'telescope', 'meteor_stone', 'moon_gate', 'orrery_orb', 'wish_lantern'], music: 'astral',
    rule: {
      r: 'stars', period: 8, count: 1, radius: 7, warn: 3, dmg: 2,
      leavesBuff: { id: 'star_wish', name: '별 부스러기', duration: 8, maxStacks: 3, mods: [{ stat: 'damage', kind: 'inc', value: 0.08 }, { stat: 'critChance', kind: 'flat', value: 0.04 }] },
    },
    ruleName: '떨어지는 별', ruleText: '8초마다 토마토가 가장 붐비는 자리에 큰 별 1개가 3초 예고 뒤 떨어져 반지름 7 안의 모두를 칩니다. 별길에 남은 부스러기 3개는 하나마다 8초 동안 피해를 8%, 치명 확률을 4% 올립니다(최대 3번).',
    patterns: [
      p('T14_dusk', '첫 별', 10, 1, 1, [s('N_Frozen', 0.6, 'ring', { interval: 0.5 }), s('N_Cherry', 0.4, 'corners', { delay: 4 })], { to: 8, hint: '예고 안에 무리를 잡아 두고 마지막에 빠져나오세요. 그다음 별길을 주우세요.' }),
      p('T14_meteorite', '운석 조각', 10, 1, 1, [s('N_Frozen', 0.6, 'gates', { interval: 0.5 }), s('N_Cherry', 0.4, 'airdrop', { delay: 3, interval: 0.4 })], { to: 20, hint: '작은 토마토도 별처럼 떨어집니다. 그림자를 보세요.' }),
      p('T14_lookup', '고개 들기', 10, 2, 1, [s('N_Red', 0.5, 'clusters', { interval: 0.3 }), s('N_Cherry', 0.5, 'ring', { delay: 4, interval: 0.2 })], { to: 9, hint: '별은 가장 붐비는 자리를 고릅니다. 무리를 한곳에 모으세요.' }),
      p('T14_constellation', '별자리 잇기', 9, 4, 1, [s('M_Star', 0.4, 'ring', { interval: 0.3 }), s('N_Stone', 0.25, 'corners', { delay: 2 }), s('N_Frozen', 0.35, 'ring', { delay: 5 })], { hint: '작은 별들이 둥글게 조입니다. 큰 별이 겨눈 쪽을 남기고 반대쪽을 뚫으세요.' }),
      p('T14_prism', '유성우 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'airdrop', { delay: 2 }), s('G_Snow', 0.1, 'corners', { delay: 1 }), s('N_Frozen', 0.5, 'ring', { delay: 3, interval: 0.4 }), s('M_Star', 0.4, 'spiral', { delay: 5 })], { hint: '무지개는 18초만 머뭅니다. 별길을 먼저 줍고 몰아치세요.' }),
      p('T14_astrologer', '점성술사의 호위', 10, 9, 0.8, [c('G_Snow', 2, 'escort', { elite: true, delay: 1 }), s('N_Stone', 0.5, 'escort', { delay: 1 }), c('D_Angel', 1, 'ring', { delay: 4 }), s('M_Star', 0.5, 'airdrop', { delay: 6 })], { hint: '호위는 한데 모여 걷습니다. 별 아래에 3초만 붙들어 두세요.' }),
      p('T14_golden', '황금 소원', 22, 12, 0.85, [c('G_Golden', 1, 'airdrop', { delay: 1 }), s('M_Star', 0.45, 'airdrop', { delay: 2, interval: 0.3 }), s('N_Frozen', 0.55, 'ring', { delay: 4 })], { every: 6, hint: '황금 토마토가 별과 함께 떨어집니다.' }),
      p('T14_zenith', '남중', 12, 21, 0.85, [c('D_Angel', 2, 'ring', { delay: 1, elite: true }), s('N_Stone', 0.4, 'airdrop', { delay: 3, interval: 0.5 }), s('N_Frozen', 0.6, 'spiral', { delay: 2, interval: 0.35 })], { hint: '별에는 무리를 맡기고 천사를 먼저 베세요.' }),
      p('T14_eclipse', '일식', 13, 31, 0.75, [c('R_DarkLord', 1, 'ring', { elite: true, delay: 2 }), s('G_Snow', 0.12, 'corners', { delay: 4 }), s('M_Star', 0.46, 'spiral', { delay: 3, interval: 0.25 }), s('N_Stone', 0.42, 'airdrop', { delay: 6 })], { hint: '영주가 부른 무리가 별을 부릅니다. 영주 곁에서 버티세요.' }),
      p('T14_allfall', '별이 다 지는 밤', 13, 41, 1, [s('M_Star', 0.42, 'airdrop', { interval: 0.2 }), s('G_Snow', 0.1, 'corners', { elite: true, delay: 3 }), c('D_Angel', 2, 'ring', { delay: 5 }), s('N_Frozen', 0.48, 'spiral', { delay: 2, interval: 0.35 })], { hint: '작은 별이 쏟아집니다. 큰 별길을 따라 주우며 밀어붙이세요.' }),
    ],
    bosses: ['B_T14'], uniques: ['U_T14_1', 'U_T14_2'], set: 'SET_T14',
    signature: '별이 겨눈 원에 무리를 3초 붙잡았다가 빠져나와, 별길의 부스러기를 한 번에 줍습니다.', goal: '별을 띄워 쏘는 무기와 별 세는 이의 밤옷. 궁극을 쏟을 순간을 스스로 만드는 곳입니다.',
  },

  /* ───────────── T15 연금술 비밀 요새 · 탕약을 섞어 싸운다 ───────────── */
  {
    id: 'T15', order: 15, name: '연금술 비밀 요새', title: '맛보면 안 되는 부엌',
    blurb: '토마토로 금을 만들려던 곳입니다. 금은 못 만들고 토마토만 잔뜩 늘었습니다.',
    baseLevel: 15, halfSize: 48,
    palette: {
      floor: ['#3c4433', '#55603f', '#78825a', '#a0a67a', '#cbcaa0'], wall: ['#1f2a22', '#37493a', '#5f7354', '#a3ae82'],
      accent: ['#8fe03a', '#e0a53a', '#b04fc0'], glow: '#b6ff5a', fog: '#adc9b3', void: '#0e1611',
    },
    tileset: 'alchemy', props: ['homunculus_plant', 'alembic', 'ingredient_shelf', 'bubbling_vat', 'copper_still', 'specimen_jar', 'formula_board', 'sack_pile'], music: 'alchemy',
    rule: {
      r: 'brew', period: 18,
      pools: [
        { element: 'fire', radius: 6, heroBuff: { id: 'brew_fire', name: '붉은 탕약', duration: 5, mods: [{ stat: 'damage', kind: 'inc', value: 0.15 }], moves: [{ move: 'basic', convert: 'fire' }] }, enemyStatus: { id: 'burn', duration: 3, power: 0.25 } },
        { element: 'cold', radius: 6, heroBuff: { id: 'brew_cold', name: '푸른 탕약', duration: 5, mods: [{ stat: 'critChance', kind: 'flat', value: 0.1 }, { stat: 'critDamage', kind: 'flat', value: 0.25 }] }, enemyStatus: { id: 'chill', duration: 4, power: 0.2, stacks: 1 } },
        { element: 'poison', radius: 6, heroBuff: { id: 'brew_poison', name: '초록 탕약', duration: 5, mods: [{ stat: 'leech', kind: 'flat', value: 0.01 }, { stat: 'statusDmg', kind: 'inc', value: 0.25 }] }, enemyStatus: { id: 'poison', duration: 5, stacks: 1 } },
        { element: 'lightning', radius: 6, heroBuff: { id: 'brew_storm', name: '노란 탕약', duration: 5, mods: [{ stat: 'attackSpeed', kind: 'inc', value: 0.15 }, { stat: 'moveSpeed', kind: 'inc', value: 0.1 }] }, enemyStatus: { id: 'shock', duration: 4, stacks: 1 } },
      ],
    },
    ruleName: '네 솥', ruleText: '네 가지 탕약 웅덩이가 18초마다 시계 방향으로 자리를 바꿉니다. 영웅은 밟고 5초 동안 힘을 얻고, 토마토는 밟으면 탈이 납니다.',
    patterns: [
      p('T15_taste', '맛보기', 10, 1, 1, [s('N_Red', 0.7, 'clusters', { interval: 0.5 }), s('N_Cherry', 0.3, 'clusters', { delay: 4 })], { to: 8, hint: '적을 웅덩이로 부르고, 나도 한 발 담그세요.' }),
      p('T15_spill', '엎지른 시약', 10, 1, 1, [s('N_Cherry', 0.65, 'clusters', { interval: 0.3 }), s('N_Red', 0.35, 'gates', { delay: 4 })], { to: 20, hint: '흩어져 옵니다. 어느 웅덩이로 부를지 정하세요.' }),
      p('T15_stir', '솥 젓기', 10, 2, 1, [s('N_Cherry', 0.5, 'ring', { interval: 0.2 }), s('N_Red', 0.5, 'pincer', { delay: 4, interval: 0.4 })], { to: 9, hint: '솥 둘 사이를 오가면 두 탕약이 겹칩니다.' }),
      p('T15_boil', '끓어오름', 9, 4, 0.9, [s('N_RedGreen', 0.55, 'clusters', { interval: 0.5 }), s('N_RedBlack', 0.25, 'pincer', { delay: 4 }), s('M_Seed', 0.2, 'burrow', { delay: 6 })], { hint: '뛰는 것과 터지는 것을 같은 솥에 담으세요.' }),
      p('T15_prism', '실패한 무지개', 8, 6, 0.85, [c('R_Prism', 1, 'clusters', { delay: 2 }), s('N_Smoke', 0.26, 'corners', { delay: 1 }), s('N_RedGreen', 0.44, 'ring', { delay: 3 }), s('M_Seed', 0.3, 'burrow', { delay: 5 })], { hint: '무지개는 18초만 머뭅니다. 노란 탕약을 밟고 빨리 치세요.' }),
      p('T15_silver', '수은 실험', 10, 9, 0.75, [c('S_Silver', 2, 'escort', { elite: true, delay: 1 }), s('N_RedGreen', 0.7, 'escort', { delay: 1 }), s('N_RedBlack', 0.3, 'clusters', { delay: 5 })], { hint: '단단한 적일수록 초록 웅덩이에 오래 세우세요.' }),
      p('T15_golden', '성공한 금', 22, 12, 0.85, [c('G_Golden', 1, 'clusters', { delay: 1 }), c('G_Golden', 1, 'clusters', { delay: 9 }), s('N_RedGreen', 0.7, 'ring', { delay: 3 }), s('N_RedBlack', 0.3, 'gates', { delay: 5 })], { every: 6, hint: '황금 토마토가 둘입니다. 둘 다 진짜입니다.' }),
      p('T15_golem', '쇠물 배합', 12, 21, 0.8, [s('G_Metal', 0.08, 'line', { elite: true, delay: 1, interval: 1.2 }), s('N_Smoke', 0.26, 'corners', { delay: 3 }), s('N_RedGreen', 0.44, 'spiral', { delay: 4 }), s('N_RedBlack', 0.22, 'pincer', { delay: 7 })], { hint: '무거운 돌진을 푸른 웅덩이로 꺾으세요.' }),
      p('T15_reaction', '연쇄 반응', 12, 31, 0.95, [s('S_Silver', 0.07, 'pincer', { elite: true, delay: 2 }), s('N_RedBlack', 0.4, 'clusters', { interval: 0.7 }), s('N_Smoke', 0.15, 'corners', { delay: 4 }), s('M_Seed', 0.38, 'burrow', { delay: 6, interval: 0.3 })], { hint: '터지는 무리가 덩어리로 옵니다. 하나로 여럿을 터뜨리세요.' }),
      p('T15_masterwork', '걸작', 13, 41, 0.75, [c('G_Metal', 1, 'line', { elite: true, delay: 1 }), c('D_FrostMage', 1, 'corners', { delay: 3 }), c('D_Lava', 1, 'corners', { delay: 5, elite: true }), s('S_Silver', 0.07, 'pincer', { delay: 4 }), s('N_RedGreen', 0.63, 'clusters', { delay: 2, interval: 0.4 }), s('N_RedBlack', 0.3, 'clusters', { delay: 7, interval: 0.8 })], { hint: '모든 재료가 한 솥에 들어왔습니다.' }),
    ],
    bosses: ['B_T15'], uniques: ['U_T15_1', 'U_T15_2'], set: 'SET_T15',
    signature: '웅덩이 둘을 이어 밟아 탕약을 겹치고, 적에게는 상태 이상을 겹칩니다.', goal: '중독시키고 반응을 보는 무기와 조수의 실험복. 네 원소를 한 판에 섞는 상태 이상 빌드의 종착지입니다.',
  },
];
