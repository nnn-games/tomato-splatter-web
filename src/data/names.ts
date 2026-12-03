// 희귀 이름 조합, 품질·슬롯·무기 유형의 표시 이름과 색.
import type { EquipSlot, ItemSlot, Quality, WeaponClass } from '@/core/contracts';

/** 희귀 이름 = `${RARE_PREFIX} ${RARE_SUFFIX}`. 앞말은 꾸미는 말, 뒷말은 어느 부위에도 어울리는 명사다. */
export const RARE_PREFIX: readonly string[] = [
  '해거름', '새벽녘', '그믐', '한낮', '첫서리', '늦가을', '장마', '가뭄', '소나기', '안개',
  '붉은', '검붉은', '새하얀', '잿빛', '짙푸른', '설익은', '농익은', '말라붙은', '젖은', '갈라진',
  '잊힌', '빛바랜', '부서진', '잠든', '깨어난', '굶주린', '목마른', '말 없는', '웃는', '성난',
  '외딴', '무너진', '빈집', '옛 성의', '우물가', '지하실', '종탑', '묘목', '폐허', '담장 밑',
  '뿌리 깊은', '가시 돋친', '덩굴진', '이끼 낀', '옹이진', '껍질 두른', '씨앗 품은', '꽃 진', '벌레 먹은', '바람 든',
  '서약한', '배신한', '왕 없는', '이름 없는', '마지막', '두 번째', '일곱 번째', '쓰디쓴', '달콤한', '시큼한',
  '불타는', '얼어붙은', '번뜩이는', '독 품은',
];
export const RARE_SUFFIX: readonly string[] = [
  '맹세', '속삭임', '고랑', '이랑', '껍질', '노래', '그림자', '메아리', '흉터', '발자국',
  '씨앗', '뿌리', '줄기', '가시', '꽃받침', '열매', '과육', '과즙', '낙엽', '그루터기',
  '수확', '추수', '곳간', '울타리', '허수아비', '까마귀', '두더지', '지렁이', '풍뎅이', '부엉이',
  '문지기', '파수꾼', '정원사', '품삯꾼', '떠돌이', '상속자', '장송곡', '자장가', '유언', '약속',
  '깃발', '열쇠', '자물쇠', '촛불', '잔불', '재', '서리꽃', '고드름', '번갯불', '천둥',
  '매듭', '쐐기', '주춧돌', '첨탑', '우물', '무덤', '왕관', '옥좌', '증표', '유품',
  '갈증', '허기', '꿈', '끝',
];

export const QUALITY_NAME: Record<Quality, string> = { normal: '일반', magic: '매직', rare: '희귀', unique: '전장 고유', set: '전장 세트', runeword: '룬워드' };
/** 어두운 바탕 위 글자색 */
export const QUALITY_COLOR: Record<Quality, string> = { normal: '#e6e1d6', magic: '#6fa8ff', rare: '#ffe04a', unique: '#ff8f3d', set: '#5fd86a', runeword: '#d2ab52' };
/** 바닥 빛기둥과 테두리용 어두운 짝 */
export const QUALITY_SHADE: Record<Quality, string> = { normal: '#6b665c', magic: '#24457f', rare: '#7a6412', unique: '#7d3a0f', set: '#1f6130', runeword: '#5f4418' };

export const SLOT_NAME: Record<ItemSlot, string> = { weapon: '무기', shield: '방패', helm: '투구', armor: '갑옷', gloves: '장갑', belt: '허리띠', boots: '신발', amulet: '목걸이', ring: '반지' };
export const EQUIP_SLOT_NAME: Record<EquipSlot, string> = {
  weapon1: '무기 (1벌)', shield1: '방패 (1벌)', weapon2: '무기 (2벌)', shield2: '방패 (2벌)', helm: '투구', armor: '갑옷', gloves: '장갑', belt: '허리띠', boots: '신발', amulet: '목걸이', ring1: '왼손 반지', ring2: '오른손 반지',
};
export const WEAPON_CLASS_NAME: Record<WeaponClass, string> = { sword1h: '한손검', sword2h: '양손검', axe1h: '한손도끼', axe2h: '양손도끼', mace1h: '한손둔기', mace2h: '양손둔기' };
/** 소켓이 있는 일반 장비 이름 앞에 붙인다 */
export const SOCKETED_PREFIX = '홈 파인';
