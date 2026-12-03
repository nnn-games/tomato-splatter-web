// 보스 얼굴: 보스마다 다른 눈 모양·눈빛·입. 전투 그림(모든 동작)과 초상(icon/enemy/B_*)이 이 함수 하나로 눈을 그린다.
//
// 규칙
// - 눈 모양은 적의 성격 눈(Persona) 규칙에 보스 몫 다섯(원래 눈 keep · 바늘 눈동자 pin · 빈 빛 blank · 흉터 scar · 셋째 눈 triple)을 더한다.
// - 눈빛은 보스마다 계열이 다르다(용광로 주황·얼음 파랑·자수정 보라·수액 연두·핏빛·바다 청록·혼불 파랑…). 잭오랜턴처럼 속에서 빛나는 것은 같다.
// - 예고·공격(glare)은 어떤 눈이든 좁히고 가장 밝게 달군다. 아픔(shut)은 감은 꺾쇠가 아니라 짓눌린 틈으로 노려본다(winceEye).
// - 소품(왕관·투구·화장)을 가려도 눈과 입만으로 보스가 갈린다. 입(이 모양)은 각 보스 그림(partA~C)이 고르고, 초상은 그 입을 줄여 쓴다.
import { ink, M, setPx, createBuf, type Ink, type PixelBuf } from '@/art/core';
import { eye, winceEye, type EyeOpts } from '../enemies/face';
import type { EyeState, FarEye, Persona } from '../enemies/rig';

export type BossEye = Persona | 'keep' | 'wide' | 'scar' | 'triple' | 'pin' | 'blank';
/** 보스마다의 눈 모양. B_T13(외눈)·B_T14(별 눈)는 제 눈을 따로 그려 여기에 없다 */
export const BOSS_EYES: Readonly<Record<string, BossEye>> = {
  B_T01: 'fume', // 화딱지 폭군: 부글부글 내리깐 짝눈
  B_T02: 'royal', // 빙결 여제: 내리깔고 내려다보는 눈, 치켜든 눈썹
  B_T03: 'sly', // 태양 폭군: 곁눈질(공격 이름도 '곁눈질')
  B_T04: 'triple', // 메아리 대공: 이마의 셋째 눈
  B_T05: 'sleepy', // 이천 년째 사춘기: 반쯤 감은 시큰둥한 눈(나무 옹이처럼 무거운 눈꺼풀)
  B_T06: 'dumb', // 태엽 전하: 크기가 다른 짝눈(태엽이 어긋난)
  B_T07: 'grin', // 밤백작: 송곳니와 함께 웃는 반달 눈
  B_T08: 'pin', // 콧바람 기사왕: 바늘만 한 눈동자로 돌진하는 눈. 눈빛은 하늘 요새의 서릿빛(노란 둥근 눈의 B_T14·B_T15와 갈린다)
  B_T09: 'calm', // 심해 대공: 위아래로 좁은 물고기 렌즈 눈, 큰 홍채
  B_T10: 'blank', // 번개 성하: 눈동자 없이 빛만 가득한 눈
  B_T11: 'hollow', // 뼈대왕: 어두운 눈구멍 속 혼불 한 점
  B_T12: 'scar', // 흑요왕: 한쪽은 노려보고 한쪽은 용암 흉터로 감긴 눈
  B_T15: 'brute', // 토마토 왕(콘셉트): 기본 V자 찡그린 눈. 두 눈이 서로 다른 약물 색(연두·청록)으로 끓는다
};

/** 눈빛 세 색: 눈알 · 가장 밝은 곳 · 아래 가장자리 */
export interface EyeInks { glow: Ink; hot: Ink; shade: Ink; /** 눈동자·속빛(빈 눈구멍의 혼불) */ pupil?: Ink; /** 홍채 */ iris?: Ink; /** 먼 눈만 다른 눈빛(짝짝이 눈빛). 없으면 두 눈이 같다 */ far?: { glow: Ink; hot: Ink; shade: Ink } }
const FIRE: EyeInks = { glow: M('gold4'), hot: M('lemon'), shade: M('ember2') };
export const BOSS_EYE_INKS: Readonly<Record<string, EyeInks>> = {
  B_T01: { glow: M('ember2'), hot: M('gold4'), shade: M('ember1') }, // 용광로 주황
  B_T02: { glow: M('blue4'), hot: M('frost'), shade: M('blue3') }, // 얼음 파랑
  B_T04: { glow: M('plum4'), hot: M('lilac'), shade: M('plum3') }, // 자수정 보라
  B_T05: { glow: M('acid2'), hot: M('sprout'), shade: M('acid1') }, // 수액 연두
  B_T07: { glow: M('red4'), hot: M('red5'), shade: M('red3') }, // 핏빛
  B_T08: { glow: M('frost'), hot: M('cream'), shade: M('blue3') }, // 하늘 요새의 서릿빛(얼음 결정처럼 희고 푸른 눈)
  B_T09: { glow: M('teal3'), hot: M('teal4'), shade: M('teal2'), iris: M('teal2') }, // 바다 청록
  B_T10: { glow: M('lemon'), hot: M('cream'), shade: M('gold4') }, // 번개 흰빛
  B_T11: { glow: M('umber'), hot: M('umber'), shade: M('ink'), pupil: M('blue4') }, // 눈구멍 속 혼불
  B_T12: { glow: M('gold4'), hot: M('cream'), shade: M('ember1') }, // 용암
  B_T15: { glow: M('acid2'), hot: M('sprout'), shade: M('acid1'), far: { glow: M('teal3'), hot: M('teal4'), shade: M('teal2') } }, // 엎지른 약병: 연두 눈과 청록 눈(붉은 몸 위에서 둘 다 읽히는 약물 색)
};
export const bossEyeOf = (id: string): BossEye => BOSS_EYES[id] ?? 'brute';
export const bossInksOf = (id: string): EyeInks => BOSS_EYE_INKS[id] ?? FIRE;

/**
 * 눈 한 쌍의 모양 옵션. w는 그릴 눈 폭(픽셀). 적의 성격 눈과 같은 비율이고, 큰 눈(전투 그림)에서는 눈동자·눈썹 띄움을 키운다.
 * keep은 부른 쪽 옵션(o)을 그대로 쓴다.
 */
export function bossEyePair(v: BossEye, w: number, o: EyeOpts = {}): { near: EyeOpts; far: FarEye } {
  const small = w <= 4, s = Math.max(1, Math.min(2.2, w / 6)), P = (pw: number, ph: number): [number, number] => [Math.max(1, Math.round(pw * s)), Math.max(1, Math.round(ph * s))];
  const lift = small ? 0 : Math.max(1, Math.round(s));
  switch (v) {
    case 'keep': return { near: { slant: o.slant ?? 0, lid: o.lid ?? 0, pupil: o.pupil ?? P(2, 2), look: [0.5, 0.5], brow: 1, slit: o.slit, n: o.n ?? 2.6 }, far: {} };
    case 'brute': return { near: { slant: Math.max(2.5, w * 0.84), lid: 0.16, pupil: P(1.5, 2.5), look: [0.5, 0.5], brow: 1, slit: !small }, far: {} };
    case 'fume': return { near: { slant: w * 0.9, lid: 0.36, low: 0.16, pupil: P(2, small ? 1 : 1.5), look: [0.4, 0.2], brow: small ? 1 : 2 }, far: { lid: 0.5, slant: w * 1.1 } };
    case 'sly': return { near: { slant: w * 0.6, lid: 0.42, low: 0.08, pupil: P(2, small ? 1 : 1.5), look: [1.6 * s, 0.2], brow: 1 }, far: { lid: 0.18, slant: -w * 0.25, browLift: lift, look: [1.4 * s, 0] } };
    case 'dumb': return { near: { n: 2.2, slant: w * 0.7, lid: 0.16, pupil: P(2, 2), look: [-0.9 * s, 0.6], brow: 1 }, far: { dw: small ? -1 : -Math.round(2 * s), dh: small ? -1 : -Math.round(2 * s), dy: 1, slant: -w * 0.4, lid: 0.04, brow: 0, look: [1 * s, -0.6] } };
    case 'sleepy': return { near: { slant: w * 0.25, lid: 0.52, pupil: P(2, 1), look: [0.4, 0.9 * s], brow: 0 }, far: {} };
    case 'grin': return { near: { slant: w * 0.85, lid: 0.12, arch: 0.34, pupil: P(small ? 1 : 1.5, small ? 1 : 1.5), look: [0.5, -0.2], brow: 1 }, far: {} };
    case 'calm': return { near: { slant: w * 0.2, lid: 0.42, arch: 0.22, pupil: P(2, 1), look: [0.9 * s, 0.2], brow: 0, irisR: small ? 0 : 2.2 * s }, far: {} };
    case 'royal': return { near: { n: 2.2, slant: w * 0.55, lid: 0.38, arch: 0.12, pupil: P(2, 2), look: [0.6, 1], brow: 1, browLift: lift + 1 }, far: {} };
    case 'hollow': return { near: { slant: w * 0.7, lid: 0.12, pupil: P(2, 2), look: [0.5, 0.3], glint: false, brow: 1 }, far: {} };
    case 'wide': return { near: { n: 2.2, slant: w * 0.3, lid: 0, low: 0, pupil: P(1, 2), look: [0.3, 0], glint: false, brow: 1, browLift: lift }, far: {} };
    case 'scar': return { near: { slant: Math.max(2.5, w * 0.9), lid: 0.2, pupil: P(1.5, 2), look: [0.5, 0.5], brow: 2, slit: !small }, far: { lid: 0.58, low: 0.2, slant: w * 0.9, pupil: [0, 0], brow: 2 } };
    case 'triple': return { near: { slant: Math.max(2.5, w * 0.84), lid: 0.16, pupil: P(1.5, 2), look: [0.5, 0.5], brow: 1, slit: !small }, far: {} };
    case 'pin': return { near: { n: 2.2, slant: Math.max(2.5, w * 0.8), lid: 0.1, low: 0, pupil: [1, small ? 1 : 2], look: [0.6, 0.2], glint: false, brow: 2 }, far: {} };
    case 'blank': return { near: { n: 2.5, slant: Math.max(2, w * 0.62), lid: 0.14, pupil: [0, 0], brow: 1 }, far: {} };
  }
}

/** 두 눈의 자리(왼쪽 위 기준). near는 왼쪽(코 쪽이 오른쪽) 눈 */
export interface EyeSlots { lx: number; rx: number; y: number; w: number; h: number; far: number }
export interface BossEyeDraw {
  line: Ink; inks: EyeInks;
  /** 눈썹 굵기 배수(전투 그림의 큰 눈은 약 2, 초상은 1) */ brow?: number; browInk?: Ink;
  /** 빛을 꺼뜨리는 색 변환(죽음) */ dim?: (c: Ink) => Ink;
  /** 셋째 눈·흉터를 얹을 몸(없으면 어디든) */ on?: PixelBuf;
}

/** 보스 눈 한 쌍. 전투 그림과 초상이 함께 쓴다(st는 Pose.eyes) */
export function drawBossEyes(b: PixelBuf, at: EyeSlots, v: BossEye, st: EyeState, d: BossEyeDraw, base: EyeOpts = {}): void {
  const dim = d.dim ?? ((c: Ink): Ink => c), I = d.inks, line = d.line;
  const { near, far } = bossEyePair(v, at.w, base), { dw = 0, dh = 0, dy = 0, ...fo } = far;
  const bw = d.brow ?? 1, scaleBrow = (n: number | undefined): number => (n ? Math.max(1, Math.round(n * bw * (n >= 2 ? 0.7 : 1))) : 0);
  const hollow = v === 'hollow';
  const pupilInk = hollow ? dim(I.pupil ?? M('blue4')) : line;
  const C: EyeOpts = { line, glow: dim(I.glow), hot: dim(I.hot), shade: dim(I.shade), pupilInk, n: 2.8, ...(d.browInk !== undefined ? { browInk: d.browInk } : {}), ...(I.iris && near.irisR ? { iris: dim(I.iris) } : {}) };
  let e: EyeOpts = { ...C, ...near, brow: scaleBrow(near.brow) };
  const fw = Math.max(2, at.far + dw), fh = Math.max(2, at.h + dh), fy = at.y + dy + Math.round((at.h - fh) / 2);
  const farOpts = (x: EyeOpts): EyeOpts => ({ ...x, ...fo, ...(fo.brow !== undefined ? { brow: scaleBrow(fo.brow) } : {}) });
  // 짝짝이 눈빛: 먼 눈만 다른 세 색(예고·공격 때는 그 눈의 가장 밝은 색으로 달군다)
  const F = I.far, farInk = (x: EyeOpts, hotNow: boolean): EyeOpts => (F ? { ...x, ...(hotNow ? { glow: dim(F.hot), hot: dim(M('cream')) } : { glow: dim(F.glow), hot: dim(F.hot) }), shade: dim(F.shade) } : x);
  if (st === 'shut') {
    // 아픔: 짓눌린 틈으로 노려본다. 흉터 눈은 그대로 감겨 있다
    const W: EyeOpts = { ...e, glow: hollow ? dim(I.pupil ?? M('blue4')) : e.glow, hot: hollow ? dim(I.hot) : e.hot };
    winceEye(b, at.lx, at.y, at.w, at.h, true, W);
    if (v === 'scar') eye(b, at.rx, fy, fw, fh, false, farOpts(e)); else winceEye(b, at.rx, fy, fw, fh, false, farInk(W, false));
  } else {
    if (st === 'wide') { const [pw, ph] = e.pupil ?? [2, 2]; e = { ...e, lid: 0, low: 0, slant: (e.slant ?? 0) * 0.45, pupil: pw > 0 ? [Math.max(1, pw - 1), Math.max(1, ph - 1)] : [0, 0], n: 2.2 }; }
    if (st === 'squint') e = { ...e, lid: Math.max(e.lid ?? 0, 0.34), low: Math.max(e.low ?? 0, 0.12) };
    if (st === 'glare') {
      const [pw, ph] = e.pupil ?? [2, 2];
      e = { ...e, lid: Math.max(e.lid ?? 0, 0.4), low: Math.max(e.low ?? 0, 0.14), arch: Math.min(e.arch ?? 0, 0.2), slant: (e.slant ?? 0) + 2, glint: false, pupil: pw > 0 ? [Math.max(1, pw - (v === 'pin' ? 0 : 1)), Math.max(1, ph - 1)] : [0, 0], ...(hollow ? { pupilInk: dim(I.hot === I.glow ? M('frost') : I.hot) } : { glow: dim(I.hot), hot: dim(M('cream')) }) };
    }
    eye(b, at.lx, at.y, at.w, at.h, true, e);
    // 먼 눈: 짝눈·치켜든 눈썹은 평소에만, 크기 차와 흉터는 언제나
    const ef: EyeOpts = v === 'scar' ? farOpts({ ...e, glow: dim(I.glow), hot: dim(I.hot) }) : st === 'glare' || st === 'squint' ? { ...e, ...(fo.look ? { look: fo.look } : {}) } : farOpts(e);
    eye(b, at.rx, fy, fw, fh, false, farInk(ef, st === 'glare'));
  }
  const put = (x: number, y: number, c: Ink): void => { if (x < 0 || y < 0 || x >= b.w || y >= b.h) return; if (!d.on || d.on.data[(y * d.on.w + x) * 4 + 3] > 0) setPx(b, x, y, ink(c)); };
  if (v === 'scar') {
    // 감긴 눈을 비스듬히 가로지르는 흉터: 눈썹 위에서 뺨까지, 가운데는 식은 용암빛
    const x0 = at.rx + Math.round(fw * 0.3), L = fh + Math.max(5, Math.round(at.h * 1.1)), y0 = fy - Math.max(2, Math.round(at.h * 0.5)), thick = at.w >= 9 ? 2 : 1;
    for (let j = 0; j <= L; j++) {
      // 가장자리는 선색, 가운데는 식지 않은 용암빛
      const x = x0 + Math.round(j * 0.22), mid = j > 0 && j < L;
      put(x, y0 + j, ink(line));
      if (thick > 1) { put(x + 1, y0 + j, mid ? dim(I.glow) : ink(line)); put(x + 2, y0 + j, ink(line)); }
    }
  }
  if (v === 'triple') {
    // 미간의 셋째 눈: 두 눈 사이에 세로로 뜬 아몬드 눈, 가는 세로 눈동자(꼭지·관에 가리지 않게 눈높이에 둔다)
    const tw = Math.max(3, Math.min(at.rx - at.lx - at.w - 2, Math.round(at.w * 0.5))), th = Math.max(4, Math.round(at.h * 0.95)), T3 = createBuf(b.w, b.h);
    const mx = Math.round((at.lx + at.w + at.rx) / 2 - tw / 2), my = at.y - Math.round(th * 0.7);
    const t3: EyeOpts = { ...C, slant: 0, lid: st === 'glare' ? 0.22 : 0.08, low: st === 'glare' ? 0.1 : 0, pupil: [1, Math.max(2, Math.round(th * 0.55))], look: [0, 0], brow: 0, n: 1.9, glint: false, slit: true, ...(st === 'glare' ? { glow: dim(I.hot), hot: dim(M('cream')) } : {}) };
    if (st === 'shut') winceEye(T3, mx, my, tw, th, true, { ...t3, crease: false }); else eye(T3, mx, my, tw, th, true, t3);
    for (let i = 0; i < T3.w * T3.h; i++) if (T3.data[i * 4 + 3]) put(i % T3.w, Math.floor(i / T3.w), (T3.data[i * 4] << 24 | T3.data[i * 4 + 1] << 16 | T3.data[i * 4 + 2] << 8 | 255) >>> 0);
  }
}
