// 옷: 상의 8종·하의 6종의 몸통 도트와 소매·신발·망토 정보.
//
// 몸통 격자: 앞·뒤 10×9, 옆(오른쪽을 봄) 8×9. 문자 1~5 주 천 · a~e 둘째 천 · p~t 장식. 숫자가 클수록 밝다(램프 1~5번).
import { RAMPS, type Ramp } from '../core';

export interface Sleeve { ramp: Ramp; /** 팔에서 소매가 덮는 비율 0~1 */ len: number; /** 소매 끝 띠 */ cuff?: Ramp }
export interface TopDef {
  main: Ramp; sub: Ramp; trim: Ramp; down: string; up: string; side: string; sleeve: Sleeve;
  /** 어깨 갑옷 */ pauldron?: Ramp; cape?: Ramp; /** 펄럭이는 목도리 꼬리 */ scarf?: Ramp; /** 허벅지까지 내려오는 자락(길이 px) */ skirt?: { ramp: Ramp; len: number; trim?: Ramp }; glove?: Ramp;
}
export interface BottomDef { ramp: Ramp; boot: Ramp; /** 신발 높이 px */ bootH: number; /** 바지 끝 띠 */ cuff?: Ramp; /** 맨다리(반바지) */ short?: boolean; /** 무릎 보호대 */ knee?: Ramp }

const R = RAMPS;

/** 0 검은 재킷과 파란 셔츠 */
const JACKET: TopDef = {
  main: R.clothBlack, sub: R.clothBlue, trim: R.iron, sleeve: { ramp: R.clothBlack, len: 0.62 },
  down: `
.54dccb32.
554dccb432
543dccb432
553edcb332
543ddcb332
543dccb322
443dccb322
433ccbb221
.32cbba11.`,
  up: `
.54433332.
5444333322
5433333322
5433333322
4433333322
4433333222
4433333222
4333322221
.32222211.`,
  side: `
.544333c
5443333d
54433332
54433332
44433332
44333322
44333222
43332221
.332221b`,
};
/** 1 붉은 튜닉, 금장, 짧은 망토 */
const TUNIC: TopDef = {
  main: R.clothRed, sub: R.leather, trim: R.gold, sleeve: { ramp: R.clothRed, len: 0.7, cuff: R.gold }, cape: R.clothRed,
  down: `
.54srq432.
5544r33332
5443q33332
5433333322
4433333322
dddtsqccbb
4333333322
4433333221
ssrrrrqqqp`,
  up: `
.54433332.
5444333332
5433333322
5433333322
4433333322
dddccccbbb
4333333322
4433333221
ssrrrrqqqp`,
  side: `
.54433sq
5443333r
54333332
44333332
44333322
ddccccsb
43333322
44333221
ssrrrqqp`,
};
/** 2 가죽 조끼와 흰 셔츠 */
const VEST: TopDef = {
  main: R.leather, sub: R.clothWhite, trim: R.gold, sleeve: { ramp: R.clothWhite, len: 0.78, cuff: R.leather },
  down: `
.4eddcb43.
544edc3332
543ddc3332
543dcb3322
5443c33322
4443s33322
4433333222
4332r33221
.32222211.`,
  up: `
.44433332.
5444333332
5433333322
5432222322
5433333322
4433333322
4433333222
4332233221
.32222211.`,
  side: `
.54433dc
5443333d
54333333
54333332
44333s32
44333332
44333222
43332r21
.3222211`,
};
/** 3 강철 흉갑과 푸른 휘장 */
const PLATE: TopDef = {
  main: R.iron, sub: R.clothBlue, trim: R.gold, sleeve: { ramp: R.darkIron, len: 0.75, cuff: R.iron }, pauldron: R.iron, glove: R.darkIron,
  down: `
.45543332.
4555433322
4554433321
3554433221
2444333221
1333222211
srrddcrqqp
44edccb321
33dccbb211`,
  up: `
.44433332.
4454333322
4444333321
3443333221
3433332221
1333222211
srrrrrqqqp
44dcccb321
33dccbb211`,
  side: `
.4554433
45554432
45544432
35444332
24443321
13332211
srrrrqqp
44ddcb32
33dcbb21`,
};
/** 4 청 재킷, 흰 깃과 소맷단 */
const DENIM: TopDef = {
  main: R.clothTeal, sub: R.clothWhite, trim: R.gold, sleeve: { ramp: R.clothTeal, len: 0.72, cuff: R.clothWhite },
  down: `
.5edccb32.
554ec24332
5433s23332
5422323222
5433s23332
4433323322
4433s23222
eedddcccbb
.ddccccbb.`,
  up: `
.5edccb32.
5443333332
5422222232
5433333322
5433233322
4433233322
4433333222
eedddcccbb
.ddccccbb.`,
  side: `
.54433dc
544333cd
54222232
54333332
44333332
44333322
44333222
eddddccb
.dccccb.`,
};
/** 5 보라 예복과 금 문양 */
const ROBE: TopDef = {
  main: R.clothPurple, sub: R.gold, trim: R.gold, sleeve: { ramp: R.clothPurple, len: 0.85, cuff: R.gold }, skirt: { ramp: R.clothPurple, len: 5, trim: R.gold },
  down: `
.5tsrrq32.
554tsq3332
5443r33332
544srq3322
54srrrq322
443srq3222
4433r33222
tssrrrqqqp
4433333222`,
  up: `
.5tsrrq32.
5444333332
5433333322
5433333322
5433333322
4433333222
4433333222
tssrrrqqqp
4433333222`,
  side: `
.5443tsq
5443333r
54333332
54333332
4433333r
44333322
44333222
tssrrqqp
44333222`,
};
/** 6 풀빛 겉옷과 붉은 목도리 */
const SCARF: TopDef = {
  main: R.clothGreen, sub: R.leather, trim: R.tomato, sleeve: { ramp: R.clothGreen, len: 0.8, cuff: R.leather }, scarf: R.tomato, glove: R.leather,
  down: `
tssrrrrqqp
.tssrrqqp.
554433dc32
54433dc332
5433dc3322
443dc33222
eeddtscccb
4433333222
4433333221`,
  up: `
tssrrrrqqp
.sssrrrqq.
5cd4333332
54cd333322
544cd33322
4433cd3222
eedddccccb
4433333222
4433333221`,
  side: `
tssrrrqq
.ssrrrqp
5443dc33
54433dc2
544333dc
44333322
edddtscb
44333222
44333221`,
};
/** 7 줄무늬 셔츠와 멜빵바지 */
const OVERALL: TopDef = {
  main: R.clothBlue, sub: R.clothWhite, trim: R.gold, sleeve: { ramp: R.clothWhite, len: 0.5 },
  down: `
.d5dccc4b.
ee5dddc4cc
bb5bbbb4bb
ee5dddc4cc
cctccccscb
5444333322
5432222322
4433333222
4333333221`,
  up: `
.d5dccc4b.
ee5dddc4cc
bbb5bb4bbb
eedd54cccc
bbb5bb4bbb
5444333322
5433333322
4433333222
4333333221`,
  side: `
.ddd5ccb
eddd4ccc
bbbb4bbb
eddd4ccc
bbbbtbbb
54433332
54222332
44333222
43333221`,
};
export const TOPS: readonly TopDef[] = [JACKET, TUNIC, VEST, PLATE, DENIM, ROBE, SCARF, OVERALL];

export const BOTTOMS: readonly BottomDef[] = [
  /* 0 검은 바지와 흰 신 */ { ramp: R.clothGrey, boot: R.clothWhite, bootH: 2 },
  /* 1 붉은 바지와 줄 신 */ { ramp: R.clothRed, boot: R.clothWhite, bootH: 2, cuff: R.clothBlack },
  /* 2 갈색 바지와 긴 장화 */ { ramp: R.clothBrown, boot: R.darkLeather, bootH: 4, cuff: R.leather },
  /* 3 쇠 정강이받이 */ { ramp: R.darkIron, boot: R.iron, bootH: 4, knee: R.iron },
  /* 4 청바지와 가죽 신 */ { ramp: R.clothBlue, boot: R.leather, bootH: 3, cuff: R.clothTeal },
  /* 5 반바지와 짚신 */ { ramp: R.clothOlive, boot: R.leather, bootH: 2, short: true },
];
const cyc = (n: number, len: number): number => ((Math.floor(n) % len) + len) % len;
export const pickTop = (n: number): TopDef => TOPS[cyc(n, TOPS.length)];
export const pickBottom = (n: number): BottomDef => BOTTOMS[cyc(n, BOTTOMS.length)];
