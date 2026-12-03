// 로딩·죽음·결과 화면의 짧은 문구 60개. 규칙을 말하는 문구는 전투·전리품 데이터의 값과 같아야 한다.

/** load: 전장 들어가기 · death: 쓰러진 뒤 · both: 둘 다. need는 그 상황일 때 먼저 고른다 */
export interface TipDef { id: string; when: 'load' | 'death' | 'both'; kind: 'rule' | 'world'; text: string; /** 처음 몇 레벨까지만 */ maxLevel?: number; need?: 'boss' | 'swarm' | 'ranged' | 'noPotionUsed' | 'noEvadeUsed' | 'lowHarvest' | 'manyCards' }

export const TIPS: TipDef[] = [
  // 전투 규칙
  { id: 'TIP01', when: 'both', kind: 'rule', text: '기본 공격은 타격 순간이 지나면 구르기로 끊을 수 있습니다.' },
  { id: 'TIP02', when: 'both', kind: 'rule', text: '맞기 직전에 구르면 완벽 구르기입니다. 다음 기본 공격이나 강공격이 더 아픕니다.', need: 'noEvadeUsed' },
  { id: 'TIP03', when: 'death', kind: 'rule', text: '구르기는 두 번까지 모입니다. 두 번째는 위급할 때를 위해 남겨 두세요.', need: 'noEvadeUsed' },
  { id: 'TIP04', when: 'both', kind: 'rule', text: '휠윈드는 길을 여는 기술입니다. 보스 하나 앞에서는 기본 공격이 두 배 가까이 낫습니다.', need: 'swarm' },
  { id: 'TIP05', when: 'death', kind: 'rule', text: '둘러싸이면 휠윈드로 뚫고 나간 뒤 돌아서 베세요.', need: 'swarm' },
  { id: 'TIP06', when: 'both', kind: 'rule', text: '기력은 때려야 찹니다. 여럿을 한 번에 맞히면 더 찹니다.' },
  { id: 'TIP07', when: 'both', kind: 'rule', text: '물약은 움직이면서도, 휠윈드 중에도 마실 수 있습니다.', need: 'noPotionUsed' },
  { id: 'TIP08', when: 'death', kind: 'rule', text: '물약이 남은 채 쓰러졌습니다. 다음 병까지 8초가 걸리니 절반이 되기 전에 마시는 편이 낫습니다.', need: 'noPotionUsed' },
  { id: 'TIP09', when: 'both', kind: 'rule', text: '과즙 흘림이 다섯 겹인 적에게 더 걸면 왈칵 터져 옆까지 적십니다.' },
  { id: 'TIP10', when: 'both', kind: 'rule', text: '한기 다섯 겹이면 얼어붙습니다. 강공격으로 깨면 조각이 튑니다.' },
  { id: 'TIP11', when: 'both', kind: 'rule', text: '감전된 적을 때리면 피해 일부가 가까운 다른 적에게 옮습니다.' },
  { id: 'TIP12', when: 'load', kind: 'rule', text: '중독된 적은 회복을 절반만 받습니다. 잎사귀 할멈부터 물들이세요.' },
  { id: 'TIP13', when: 'load', kind: 'rule', text: '방패는 앞에서 오는 물기와 날아오는 것을 막습니다. 바닥 예고는 막지 못합니다.' },
  { id: 'TIP14', when: 'load', kind: 'rule', text: '막은 직후의 기본 공격 한 번은 더 아픕니다.' },
  { id: 'TIP15', when: 'load', kind: 'rule', text: '앞을 막는 적은 옆이나 뒤를 치세요. 강공격은 막는 힘의 절반을 무시합니다.' },
  { id: 'TIP16', when: 'both', kind: 'rule', text: '적을 벽으로 세게 밀면 벽에 부딪혀 기절에 가까워집니다.' },
  { id: 'TIP17', when: 'load', kind: 'rule', text: '둔기는 기절을 쌓습니다. 기절한 적은 피해를 더 받습니다.' },
  { id: 'TIP18', when: 'load', kind: 'rule', text: '양손도끼는 처치할수록 빨라집니다. 작은 놈부터 쓸어 담으세요.' },
  { id: 'TIP19', when: 'load', kind: 'rule', text: '한손검의 다섯 번째 찌르기가 가장 아픕니다. 중간에 끊지 마세요.' },
  { id: 'TIP20', when: 'death', kind: 'rule', text: '보스의 예고는 기절로만 끊깁니다. 기절을 못 채웠다면 예고가 끝난 직후가 때릴 때입니다.', need: 'boss' },
  { id: 'TIP21', when: 'death', kind: 'rule', text: '쏘는 놈부터 치우면 피할 것이 절반으로 줄어듭니다.', need: 'ranged' },
  { id: 'TIP22', when: 'death', kind: 'rule', text: '맞은 직후에는 잠깐 무적입니다. 그 틈에 빠져나오세요.' },
  // 한 판과 카드
  { id: 'TIP23', when: 'load', kind: 'rule', text: '같은 계열 카드 두 장, 네 장, 여섯 장에서 공명이 열립니다.', need: 'manyCards' },
  { id: 'TIP24', when: 'load', kind: 'rule', text: '두 계열 카드를 함께 키우면 융합 카드가 나타납니다.', need: 'manyCards' },
  { id: 'TIP25', when: 'both', kind: 'rule', text: '카드는 판이 끝나면 사라집니다. 아끼지 말고 이번 판에 맞게 고르세요.' },
  { id: 'TIP26', when: 'both', kind: 'rule', text: '열 웨이브마다 보스가 나옵니다. 잡으면 계속할지 돌아갈지 고릅니다.', maxLevel: 10 },
  { id: 'TIP27', when: 'death', kind: 'rule', text: '주운 전리품은 쓰러져도 잃지 않습니다. 잃는 것은 이 구간의 수확 게이지와 구간 골드뿐입니다.' },
  { id: 'TIP28', when: 'both', kind: 'rule', text: '수확 게이지는 빨리 끝내고, 맞지 않고, 정예를 잡을수록 찹니다.', need: 'lowHarvest' },
  { id: 'TIP29', when: 'load', kind: 'rule', text: '게이지를 95%까지 채우면 터질 듯한 곳간이 열립니다.', need: 'lowHarvest' },
  { id: 'TIP30', when: 'load', kind: 'rule', text: '황금 토마토는 오래 머물지 않습니다. 보이면 먼저 쫓으세요.' },
  { id: 'TIP31', when: 'load', kind: 'rule', text: '알록달록이는 세게보다 자주. 때린 횟수로 보상을 줍니다.' },
  { id: 'TIP32', when: 'load', kind: 'rule', text: '적은 인원수에 따라 강해지지 않습니다. 동료가 있으면 그만큼 더 깊이 갑니다.' },
  { id: 'TIP33', when: 'death', kind: 'rule', text: '동료가 있으면 쓰러져도 끝이 아닙니다. 동료 쪽에서 싸우면 빨리 일으켜 줍니다.' },
  // 성장과 전리품
  { id: 'TIP34', when: 'load', kind: 'rule', text: '무기를 주울 때 궁극 이름이 보입니다. 끝까지 키우면 그 궁극을 씁니다.' },
  { id: 'TIP35', when: 'load', kind: 'rule', text: '일반 무기는 레벨 10이면 궁극이 열립니다. 고유 무기는 25입니다.' },
  { id: 'TIP36', when: 'load', kind: 'rule', text: '무기 경험치는 지금 든 무기가 받습니다. 완성한 무기로 위기를 넘기고 새 무기로 마무리하세요.' },
  { id: 'TIP37', when: 'load', kind: 'rule', text: '허수아비는 최대 레벨의 80%까지 키워 줍니다. 궁극은 전장에서 엽니다.' },
  { id: 'TIP38', when: 'load', kind: 'rule', text: '게임을 꺼도 허수아비는 여덟 시간까지 절반 속도로 무기를 키웁니다.' },
  { id: 'TIP39', when: 'load', kind: 'rule', text: '전장마다 거기서만 나오는 무기가 둘 있습니다. 정해진 구간부터 나오고 그 구간에서 두 배 잘 나옵니다.' },
  { id: 'TIP40', when: 'load', kind: 'rule', text: '고유 무기가 오래 안 나오면 그 구간 상자의 확률이 조금씩 오릅니다. 게이지 45% 이상 상자만 셉니다.' },
  { id: 'TIP41', when: 'load', kind: 'rule', text: '룬워드는 소켓이 뚫린 일반 무기에 정해진 순서로 룬을 박아 만듭니다.' },
  { id: 'TIP42', when: 'load', kind: 'rule', text: '같은 룬 셋이면 다음 룬, 같은 보석 셋이면 다음 등급이 됩니다.' },
  { id: 'TIP43', when: 'load', kind: 'rule', text: '깊은 구간일수록 귀한 룬의 몫이 커집니다.' },
  { id: 'TIP44', when: 'load', kind: 'rule', text: '장신구의 계열 옵션은 이미 가진 그 계열 카드의 효과를 한 단계 키웁니다.' },
  { id: 'TIP45', when: 'both', kind: 'rule', text: '능력치는 레벨 15까지 공짜로 되돌릴 수 있습니다.', maxLevel: 15 },
  // 세계관
  { id: 'TIP46', when: 'load', kind: 'world', text: '옛 왕은 토마토에게 왕관을 씌웠습니다. 다음 해부터 왕이 없습니다.' },
  { id: 'TIP47', when: 'load', kind: 'world', text: '꼭지를 잃은 토마토는 화를 내지 않습니다. 이미 터졌으니까요.' },
  { id: 'TIP48', when: 'both', kind: 'world', text: '과즙은 찬물로 바로 빨아야 합니다. 갑옷 안쪽까지요.' },
  { id: 'TIP49', when: 'load', kind: 'world', text: '으스스 과육은 자기가 샐러드였던 때를 기억합니다.' },
  { id: 'TIP50', when: 'load', kind: 'world', text: '꼭지 기사의 방패는 냄비 뚜껑입니다. 냄비는 아직 못 찾았습니다.' },
  { id: 'TIP51', when: 'load', kind: 'world', text: '외눈 노려보미는 윙크를 하지 못해 늘 억울합니다.' },
  { id: 'TIP52', when: 'load', kind: 'world', text: '씨앗은 작고, 앙심은 큽니다.' },
  { id: 'TIP53', when: 'both', kind: 'world', text: '허수아비 노조의 요구는 하나입니다. 여덟 시간 넘게는 안 됩니다.' },
  { id: 'TIP54', when: 'death', kind: 'world', text: '토마토들이 당신 이야기를 하고 있습니다. 대체로 웃으면서요.' },
  { id: 'TIP55', when: 'death', kind: 'world', text: '오늘의 거름이 내일의 수확이 됩니다.' },
  { id: 'TIP56', when: 'death', kind: 'world', text: '넘어진 자리에는 얼룩이 남습니다. 다음 판에서 지우면 됩니다.' },
  { id: 'TIP57', when: 'death', kind: 'world', text: '마름 영감이 펜을 들었습니다. 이번에도 자세히 적을 모양입니다.' },
  { id: 'TIP58', when: 'death', kind: 'world', text: '괜찮습니다. 허수아비는 매일 집니다.' },
  { id: 'TIP59', when: 'death', kind: 'world', text: '설익은 하루였습니다. 하루 더 두면 익습니다.' },
  { id: 'TIP60', when: 'both', kind: 'world', text: '정원 기사는 마지막까지 장화를 벗지 않았습니다. 바닥이 미끄러웠거든요.' },
];

/** 같은 문구를 이 횟수 안에는 다시 쓰지 않는다 */
export const TIP_REPEAT_GAP = 12;
