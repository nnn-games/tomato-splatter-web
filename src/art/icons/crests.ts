// 계열 문장 6종(32×32)과 공명 문장(2·4·6장 눈금). 계열마다 테두리 실루엣이 다르다.
import type { School } from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { ascii, blit, createBuf, glow, outline, rect, setPx, shape, type PixelBuf, type Pt, type Shape } from '../core';
import type { ArtRegistry } from '../registry';
import { flame, leaf, polar } from './motifParts';
import { drawMotif } from './motifsC';
import { fillHoles, layer, M, Pen, RAMPS as Q, T } from './pen';

const ngon = (n: number, r: number, rot: number): Pt[] => Array.from({ length: n }, (_, i) => polar(rot + (i * 360) / n, r));
interface Crest { rim: (p: Pen) => Shape; field: (p: Pen) => Shape; ramp: keyof typeof Q; trim: keyof typeof Q; before?: (p: Pen) => void; after: (p: Pen) => void; glow: string }

const CRESTS: Readonly<Record<School, Crest>> = {
  blade: {
    rim: (p) => p.poly([[0, -13], [11, 0], [0, 13], [-11, 0]]), field: (p) => p.poly([[0, -10], [8.4, 0], [0, 10], [-8.4, 0]]), ramp: 'darkIron', trim: 'iron', glow: '#d9e2ef',
    before: (p) => { for (const f of [-1, 1]) { const q = p.sub(0, 0, 1, f * 52); q.tone(q.poly([[0, -14], [1.8, -11], [1.8, 0], [-1.8, 0], [-1.8, -11]]), Q.iron, T.BASE); q.tone(q.poly([[0, -14], [0, 0], [-1.8, 0], [-1.8, -11]]), Q.iron, T.SHINE); } },
    after: (p) => drawMotif('sword', p.sub(0, 0.4, 0.66), Q.iron, Q.gold),
  },
  splat: {
    rim: (p) => p.local(shape.splat(0, 0, 13.6, 13.6, 17, 0.5)), field: (p) => p.oval(0, 0, 9.6, 9.6), ramp: 'darkLeather', trim: 'tomato', glow: '#ff4f63',
    after: (p) => drawMotif('tomato', p.sub(0, -0.2, 0.66), Q.tomato, Q.leaf),
  },
  fire: {
    rim: (p) => p.curve([[0, 12.6], [-9, 9], [-11, 0], [-8, -4], [-9, -9], [-4, -6], [0, -13.4], [3.4, -7], [8, -10], [8, -4], [11, 0], [9, 9]], 4), field: (p) => p.curve([[0, 9.6], [-7, 6], [-8, 0], [-4, -5], [0, -8], [4, -5], [8, 0], [7, 6]], 4), ramp: 'clothRed', trim: 'gold', glow: '#ff9a3d',
    after: (p) => flame(p, Q.fire, 0, 8, 6.2, 15, 1.4),
  },
  frost: {
    rim: (p) => p.poly(ngon(6, 13.2, -90)), field: (p) => p.poly(ngon(6, 10, -90)), ramp: 'clothBlue', trim: 'ice', glow: '#74dcf2',
    before: (p) => { for (let i = 0; i < 6; i++) { const q = p.sub(0, 0, 1, i * 60); q.tone(q.poly([[0, -14.6], [2, -11], [-2, -11]]), Q.ice, T.SHINE); } },
    after: (p) => drawMotif('snowflake', p.sub(0, 0, 0.7), Q.ice, Q.ice),
  },
  storm: {
    rim: (p) => p.poly([[-9, -11], [-3, -9.6], [0, -13], [3, -9.6], [9, -11], [10.6, -3], [13, 0], [10.6, 4], [6, 8], [0, 13], [-6, 8], [-10.6, 4], [-13, 0], [-10.6, -3]]), field: (p) => p.poly([[-7, -8], [7, -8], [8, 2], [0, 10], [-8, 2]]), ramp: 'clothPurple', trim: 'gold', glow: '#b596ff',
    after: (p) => drawMotif('bolt', p.sub(0, -0.4, 0.7), Q.lightning, Q.gold),
  },
  vine: {
    rim: (p) => p.oval(0, 0, 11, 11), field: (p) => p.oval(0, 0, 8.8, 8.8), ramp: 'clothGreen', trim: 'wood', glow: '#7fcb58',
    before: (p) => { for (let i = 0; i < 10; i++) { const a = i * 36 - 70, s = polar(a, 8), e = polar(a + 22, 14.4); leaf(p, Q.leaf, s[0], s[1], e[0], e[1], 2.6); } },
    after: (p) => drawMotif('sprout', p.sub(0, 0.6, 0.66), Q.leaf, Q.earth),
  },
};

/** s로 줄여 그릴 수 있다(카드 뒷면 가운데 문장) */
export function schoolCrest(id: School, s = 1): PixelBuf {
  const c = CRESTS[id], b = createBuf(32, 32), p = new Pen(b, { s });
  c.before?.(p);
  p.fill(c.rim(p), Q[c.trim], { w: 2, gloss: 1 });
  p.fill(c.field(p), Q[c.ramp], { w: 3, bias: -0.06 });
  fillHoles(b); outline(b);
  blit(b, layer(32, 32, (l) => c.after(new Pen(l, { s }))), 0, 0);
  for (let i = 0; i < 32; i++) { setPx(b, i, 0, 0); setPx(b, i, 31, 0); setPx(b, 0, i, 0); setPx(b, 31, i, 0); }
  return b;
}
/** 공명: 문장 아래에 카드 수만큼 눈금. 6장은 후광 */
export function resonanceIcon(id: School, count: number): PixelBuf {
  const b = schoolCrest(id), n = count, w = n * 4 - 1, x0 = Math.floor((32 - w) / 2);
  rect(b, x0 - 1, 26, w + 2, 5, M('ink'));
  for (let i = 0; i < n; i++) { rect(b, x0 + i * 4, 27, 3, 3, M('gold3')); rect(b, x0 + i * 4, 27, 2, 1, M('lemon')); setPx(b, x0 + i * 4 + 2, 29, M('gold1')); }
  if (count >= 4) glow(b, CRESTS[id].glow, { radius: count === 6 ? 2 : 1, strength: 0.5 });
  return b;
}
/** 12×12 작은 계열 표식: 문장을 손으로 줄인 축소판. 테두리 실루엣·바탕색·기호가 문장과 같다.
 *  A~F 테 램프, 0~5 바탕 램프, a~f 기호 램프, g/h 금, l/L 잎, w 흰빛, k 먹 */
const PIPS: Readonly<Record<School, { art: string; rim: keyof typeof Q; field: keyof typeof Q; sym: keyof typeof Q }>> = {
  blade: { rim: 'iron', field: 'darkIron', sym: 'iron', art: '....EE..../...EfdD.../..E3fd2D../.E33fd22D./E333fd222C/E3ggggggh2C/.E33bb22C./..E3bb2C../...EghC.../....CC....' },
  splat: { rim: 'tomato', field: 'darkLeather', sym: 'tomato', art: '.E..Ll..D./.EE3lL3DD./EE3deed2DD/E3deeeed2D/E3dgddgc2D/E3ddddcc2C/E3dkkkkc2C/.E3cddc2C./.DD2222CC./.D..CD..C.' },
  fire: { rim: 'gold', field: 'clothRed', sym: 'fire', art: '..E..E..D./.EE.EE.DD./.E3E33D2D./E333c3222D/E33cdc322D/E33cedc22D/E3cefedc2C/.E3cffc2C./..E2cc2C../...DCCC...' },
  frost: { rim: 'ice', field: 'clothBlue', sym: 'ice', art: '....EE..../..EE2fDD../EE3f2f2fDD/E33ffff22D/E2ffwwff2D/E2ffwwff2C/E33ffff22C/CC3f2f2fCC/..CC2fCC../....CC....' },
  storm: { rim: 'gold', field: 'clothPurple', sym: 'lightning', art: 'E...EE...D/EE.E33D.DD/E3E333feD2/E3333fe22D/E333fe222D/E33ffffe2D/.E333fe2C./..E3fe2C../...EfeC.../....CC....' },
  vine: { rim: 'wood', field: 'clothGreen', sym: 'leaf', art: '.L.EEEE.L./LlE3333DlL/.E3ef3fe2D/E33eefee2D/E333dd322D/E333d3322D/E3EEEEEE2C/.E3DDDD2C./lLCCCCCCLl/.l..CC..l.' },
};
export function schoolPip(id: School): PixelBuf {
  const s = PIPS[id], rk = (r: keyof typeof Q, letters: string) => Object.fromEntries([...letters].map((ch, i) => [ch, Q[r][i]]));
  const key = { ...rk(s.rim, 'ABCDEF'), ...rk(s.field, '012345'), ...rk(s.sym, 'abcdef'), g: Q.gold[T.LIGHT], h: Q.gold[T.SHADE], l: Q.leaf[T.BASE], L: Q.leaf[T.LIGHT], b: Q.leather[T.BASE], w: M('cream'), k: M('ink') };
  const b = createBuf(12, 12);
  blit(b, ascii(s.art.split('/').map((r) => r.slice(0, 10)), key), 1, 1);
  return outline(b);
}

export function register(reg: ArtRegistry): void {
  for (const s of SCHOOLS) {
    reg.add(`icon/school/${s}`, () => schoolCrest(s));
    reg.add(`icon/schoolpip/${s}`, () => schoolPip(s));
    for (const n of [2, 4, 6]) reg.add(`icon/resonance/${s}/${n}`, () => resonanceIcon(s, n));
  }
}
