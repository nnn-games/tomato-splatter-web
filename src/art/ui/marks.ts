// UI 표식: 커서, 화살표, 확인·닫기·별·자물쇠, 소켓, 미니맵 표식, 알림 점, 장식 문양.
import { ascii, blit, createBuf, glow, M, noteRamp, outline, rampKey, shape, sparkle, type PixelBuf, type Pt, type Ramp } from '../core';
import { animate, wave, type ArtRegistry } from '../registry';
import { leaf, polar, seed, tomatoFace } from '../icons/motifParts';
import { drawMotif } from '../icons/motifsC';
import { STEEL } from '../icons/materials';
import { layer, Pen, RAMPS as Q, T } from '../icons/pen';

/** 문자 그림을 사방 1픽셀 여백에 놓고 외곽선을 두른다. 숫자는 a 램프, A~F는 b 램프 */
function mark(rows: string, a: Ramp, b: Ramp = Q.iron): PixelBuf {
  const src = ascii(rows.split('/'), { ...rampKey(a), ...rampKey(b, 'ABCDEF'), w: M('cream'), k: M('ink') });
  const out = createBuf(src.w + 2, src.h + 2);
  noteRamp(out, a, b);
  blit(out, src, 1, 1);
  return outline(out);
}

/* ── 커서(핫스팟은 CURSOR_HOT) ── */
/** 은빛 칼끝 화살표에 토마토 꼭지 손잡이 */
const cursorNormal = (): PixelBuf => mark('5............/55.........../545........../5444........./54444......../544444......./5444443....../54444433...../544443333..../54443322...../543.332....../53...342...../5....3A43..../......ABA..../.......A.....', STEEL, Q.leaf);
/** 가리키는 손: 기본 커서와 같은 밝은 은빛 몸에 먹 외곽선(어두운 맵에서도 읽힌다) */
const cursorHover = (): PixelBuf => layer(20, 22, (b) => {
  const p = new Pen(b, { x: 10, y: 12 });
  p.fill(p.curve([[-5, 2], [4.6, 0], [6, 4], [4, 8], [-2, 8], [-5.6, 5]], 4), STEEL, { w: 2 });
  p.fill(p.box(-4.4, -9, 3.6, 12, 1.7), STEEL, { w: 1.6, gloss: 1 });
  for (const x of [-0.6, 2.2]) p.fill(p.box(x, -1.4, 2.9, 4.4, 1.3), STEEL, { w: 1.2 });
  p.fill(p.path([[-5, 3.4], [-7, 1.4]], 2.8), STEEL, { w: 1.2 }); p.tone(p.box(-4, -4, 3, 1), STEEL, T.SHADE);
  p.fill(p.box(-4.4, 6, 9, 3.4, 0.8), Q.leaf, { w: 1.2 });
}, M('ink'));
/** 조준: 네 갈래 + 가운데 점. 모양은 상황마다 다르다 */
function cursorAim(kind: 'aim' | 'hit' | 'ready' | 'blocked'): PixelBuf {
  const r = kind === 'hit' ? Q.tomato : kind === 'ready' ? Q.gold : kind === 'blocked' ? Q.stone : Q.clothWhite;
  return layer(23, 23, (b) => {
    const p = new Pen(b), gap = kind === 'hit' ? 2.6 : 4;
    for (const a of [0, 90, 180, 270]) { const u = polar(a, gap), v = polar(a, kind === 'ready' ? 9.6 : 8); p.tone(p.path([u, v], 1.2), r, T.LIGHT); }
    if (kind === 'blocked') { p.tone(p.ring(0, 0, 7.4, 9.2), Q.tomato, T.BASE); p.tone(p.path([[-6, 6], [6, -6]], 1.6), Q.tomato, T.LIGHT); return; }
    for (const [a0, a1] of [[20, 70], [110, 160], [200, 250], [290, 340]] as const) p.tone(p.arc(0, 0, kind === 'hit' ? 6 : 7.6, a0, a1, 1.3), r, kind === 'ready' ? T.SHINE : T.BASE);
    p.tone(p.box(-0.5, -0.5, 1, 1), r, T.SHINE);
    if (kind === 'ready') for (const a of [45, 135, 225, 315]) { const q = polar(a, 9.4); p.tone(p.poly([[q[0], q[1] - 1.6], [q[0] + 1.6, q[1]], [q[0], q[1] + 1.6], [q[0] - 1.6, q[1]]]), Q.tomato, T.BASE); }
  });
}
export const CURSOR_HOT: Readonly<Record<string, Pt>> = { 'ui/cursor/normal': [1, 1], 'ui/cursor/hover': [7, 2], 'ui/cursor/aim': [11, 11], 'ui/cursor/hit': [11, 11], 'ui/cursor/ready': [11, 11], 'ui/cursor/blocked': [11, 11] };

const arrowBuf = (rot: number, r: Ramp): PixelBuf => layer(13, 13, (b) => { const p = new Pen(b, { x: 6.5, y: 6.5, rot }); p.fill(p.poly([[-4, -5.4], [5, 0], [-4, 5.4], [-1.6, 0]]), r, { w: 1.6, gloss: 1 }); });
const chevron = (rot: number): PixelBuf => layer(9, 9, (b) => { const p = new Pen(b, { x: 4.5, y: 4.5, rot }); p.tone(p.path([[-1.4, -3], [1.4, 0], [-1.4, 3]], 1.4), Q.clothWhite, T.LIGHT); });
const star = (fill: 0 | 1 | 2): PixelBuf => layer(15, 15, (b) => {
  const p = new Pen(b, { x: 7.5, y: 8 }), s = p.star(0, 0, 6.8, 3, 5);
  p.tone(s, Q.darkStone, T.SHADE); p.tone(shape.and(s, p.star(0, 0, 4.4, 1.8, 5)), Q.darkStone, T.DEEP);
  const on = fill === 2 ? s : fill === 1 ? shape.and(s, p.local((x) => x < 0)) : null;
  if (on) { p.fill(on, Q.gold, { w: 2.4, gloss: 1 }); p.tone(shape.and(on, p.local((x, y) => x < -0.5 && y < -0.5)), Q.gold, T.LIGHT); p.dot(-2, -2, Q.gold[T.SHINE]); }
});
/** 잠김과 열림은 같은 금 몸통. 열림은 고리만 4픽셀 들리고 바깥으로 꺾인다 */
const lock = (open: boolean): PixelBuf => open
  ? layer(15, 21, (b) => {
    const p = new Pen(b, { x: 7.5, y: 12.5 });
    p.fill(shape.sub(p.oval(2.6, -6.6, 4, 5), p.oval(2.6, -6.6, 2, 3.2), p.box(-8, -4.6, 6.2, 10), p.box(4.6, -2.6, 4, 10)), Q.iron, { w: 1.2, gloss: 1 });
    p.fill(p.path([[-1.4, -6.4], [-1.4, -4.2], [-3.6, -2.6]], 2), Q.iron, { w: 1, gloss: 1 });
    p.fill(p.box(-5.5, -0.6, 11, 7.6, 1.4), Q.gold, { w: 1.8, gloss: 0.8 }); p.flat(p.oval(0, 2.4, 1.2, 1.2), M('umber')); p.flat(p.box(-0.5, 2.6, 1, 2.6), M('umber'));
  })
  : layer(15, 17, (b) => {
    const p = new Pen(b, { x: 7.5, y: 8.5 });
    p.fill(shape.sub(p.oval(0, -2, 4, 5), p.oval(0, -2, 2, 3.2), p.box(-8, 0, 20, 10)), Q.iron, { w: 1.2, gloss: 1 });
    p.fill(p.box(-5.5, -0.6, 11, 7.6, 1.4), Q.gold, { w: 1.8, gloss: 0.8 }); p.flat(p.oval(0, 2.4, 1.2, 1.2), M('umber')); p.flat(p.box(-0.5, 2.6, 1, 2.6), M('umber'));
  });
/** 빈 소켓·박힌 자리 */
const socket = (kind: 'empty' | 'rune' | 'gem'): PixelBuf => layer(11, 11, (b) => { const p = new Pen(b); p.fill(p.oval(0, 0, 4.4, 4.4), Q.iron, { w: 1.2 }); p.flat(p.oval(0.2, 0.3, 3, 3), M('ink')); if (kind === 'empty') p.tone(p.slash(0.2, 0.3, 3, 20, 120, 0.9), Q.iron, T.DEEP); if (kind === 'gem') p.ball(0, 0, 2.6, 2.6, Q.tomato, { gloss: 1 }); if (kind === 'rune') { p.tone(p.box(-2, -2.4, 4, 4.8, 1), Q.stone, T.BASE); p.tone(p.box(-0.5, -1.6, 1, 3.2), Q.gold, T.LIGHT); p.dot(-1, -0.6, Q.gold[T.BASE]); } });

/* ── 미니맵 ── */
const MAP: Readonly<Record<string, () => PixelBuf>> = {
  hero: () => layer(11, 11, (b) => { const p = new Pen(b); p.fill(p.poly([[0, -4.6], [4, 4], [0, 2], [-4, 4]]), Q.lightning, { w: 1.4, gloss: 1 }); }),
  ally: () => mark('.44./4553/4433/.33.', Q.leaf),
  enemy: () => mark('343/332/322'.replace(/3/g, '3'), Q.tomato),
  elite: () => mark('..4../.454./45543/.443./..3..', Q.fire),
  boss: () => layer(15, 14, (b) => tomatoFace(new Pen(b, { x: 7.5, y: 8 }), Q.tomato, 0, 0, 5.6)),
  chest: () => mark('.444444./44333344/4AAAAAA4/33344333/3CC44CC3/3CCCCCC3/33333333', Q.gold, Q.wood),
  portal: () => layer(13, 15, (b) => { const p = new Pen(b, { x: 6.5, y: 7.5 }); p.fill(p.oval(0, 0, 4.6, 6), Q.dark, { w: 1.2 }); p.tone(p.oval(0, 0, 3, 4.4), Q.lightning, T.BASE); p.tone(p.oval(-0.4, -0.6, 1.4, 2.4), Q.lightning, T.SHINE); }),
  npc: () => mark('.444./45543/45543/.443./..2../.333./33333', Q.gold),
  item: () => mark('..5../.454./54445/.444./..4..', Q.fire), rune: () => mark('.44./4554/4w54/4554/.44.', Q.stone), gold: () => mark('.44./4543/4433/.33.', Q.gold), heart: () => mark('44.44/45444/44444/.444./..4..', Q.tomato),
  exit: () => mark('..4../.444./44444/..4../..4../..4..', Q.leaf), quest: () => mark('44/44/44/44/../44', Q.gold), object: () => mark('.4./444/.4.', Q.stone), hazard: () => mark('...4.../..444../..4k4../.44k44./.44444./444k444', Q.gold), downed: () => mark('.444./4k4k4/44444/.4k4.', Q.bone), altar: () => mark('..5../.454./..4../AAAAA/.BBB./BBBBB', Q.lightning, Q.stone), dummy: () => mark('.444./.4k4./44444/..4../..3../.333.', Q.sand), shop: () => mark('4343434/4343434/.AAAAA./.ADDDA./.ADDDA.', Q.tomato, Q.wood),
};

/** 일반 UI 아이콘: 모두 12×12(안쪽 10×10 + 외곽선 1픽셀). 숫자는 a 램프, A~F는 b 램프, w 흰빛, k 먹 */
function icon12(art: string, a: Ramp, b: Ramp = Q.iron): PixelBuf {
  const out = createBuf(12, 12);
  noteRamp(out, a, b);
  blit(out, ascii(art.split('/').map((r) => r.slice(0, 10).padEnd(10, '.')), { ...rampKey(a), ...rampKey(b, 'ABCDEF'), w: M('cream'), k: M('ink') }), 1, 1);
  return outline(out);
}
/** 화살대가 있는 화살표 */
const UP = '....44..../...4554.../..455554../.45555554./4445555444/...4554.../...4554.../...4554.../...4554.../...3333...';
const flipRows = (art: string): string => art.split('/').reverse().join('/');
const SYMBOLS: Readonly<Record<string, () => PixelBuf>> = {
  check: () => icon12('........../.........5/........54/.......543/4.....543./54...543../.54.543.../..5543..../...543..../....3.....', Q.leaf),
  cross: () => icon12('44......44/454....454/.454..454./..454454../...4554.../...4554.../..433433../.433..433./433....433/33......33', Q.tomato),
  plus: () => icon12('...4444.../...4554.../...4554.../4444554444/4555555554/3333553333/...3553.../...3553.../...3333.../..........', Q.leaf),
  minus: () => icon12('........../........../........../4444444444/4555555553/3333333333/........../........../........../..........', Q.tomato),
  warn: () => icon12('....44..../...4554.../...4kk4.../..45kk54../..45kk54../.455kk554./.45555554./4555kk5554/4555kk5543/3333333333', Q.gold),
  info: () => icon12('...4444.../.44555544./.454ww443./4544444433/454www4433/4544ww4433/4444ww4433/.444ww433./.43wwww33./...3333...', Q.clothBlue),
  // 위·아래는 한 쌍: 같은 크림 화살표. 좋아짐·나빠짐의 색은 수치 글자(stat 쪽)가 입힌다
  up: () => icon12(UP, Q.clothWhite), down: () => icon12(flipRows(UP), Q.clothWhite),
  same: () => icon12('........../........../4444444444/3333333333/........../........../4444444444/3333333333/........../..........', Q.stone),
  gear: () => icon12('....45..../.45.45.43./.45555543./..554443../4554..4433/4554..4433/..444333../.44333332./.43.33.32./....32....', Q.iron),
  bag: () => icon12('...4..4.../....44..../...EEDD.../..445543../.45555543./4555554433/4555544433/4555444433/.44444333./..333333..', Q.leather, Q.gold),
  book: () => icon12('.44444444./4555555543/45EEEE5543/4555555543/45EEE55543/4555555543/4555555543/4444444443/4EEEEEEEE3/.33333333.', Q.clothPurple, Q.bone),
  person: () => icon12('...DDDD.../..DEEEDC../..DEkEkC../..DEEDDC../...DDCC.../..444443../.45555443./4555554433/4555544433/4444443333', Q.clothBlue, Q.skin),
  map: () => icon12('...4444.../5554444333/5E54444333/5E5444D3D3/55E4E43D33/555444D3D3/5554444333/5554444333/4443333222/...3333...', Q.sand, Q.tomato),
  sound: () => icon12('......4.../...4...4../..44.4..4./4444..4.4./4444..4..4/4444..4..4/4444..4.4./..44.4..4./...4...4../......4...', Q.clothWhite),
  mute: () => icon12('........../...4....../..44....../4444.E...E/4444..E.E./4444...E../4444..E.E./..44.E...E/...4....../..........', Q.clothWhite, Q.tomato),
  music: () => icon12('....45..../....455.../....4.55../....4..5../....4..4../....4...../.4444...../455554..../455543..../.4443.....', Q.gold),
  sort: () => icon12('..4....4../.454...5../45554..5../..5....5../..5....5../..5....5../..5....5../..5..45554/..4...454./..3....4..', Q.clothWhite),
  filter: () => icon12('4444444444/4555555553/.45555553./..455553../...4553.../...4553.../...4553.../...4553.../...453..../...33.....', Q.clothWhite),
  trash: () => icon12('...4444.../4444444444/3333333333/.45k5k5k3./.45k5k5k3./.45k5k5k3./.45k5k5k3./.44k4k4k3./.43333333./..........', Q.stone),
  coin: () => icon12('...4444.../.44555544./.455DD553./4555DD5543/455DDDD543/4555DD5543/4555DD5443/.45555443./.33444433./...3333...', Q.gold, Q.bronze),
  party: () => icon12('.DD....DD./DEEC..DEEC/DEEC44DEEC/.CC4554CC./DDD4554DDC/DEED44DDCC/DE455554CC/D45555554C/D45555554C/.44444433.', Q.leaf, Q.clothBlue),
  home: () => icon12('....44..../...4554.../..455554../.45555554./4333333333/.EEEEDDDC./.EEkkDDDC./.EEkkDDDC./.EEkkDDDC./.CCCCCCCC.', Q.tomato, Q.sand),
  flag: () => icon12('D........./D4444...../D45554444./D45555554./D45555543./D4444443../D...333.../D........./D........./C.........', Q.tomato, Q.wood),
  skull: () => icon12('........../..444444../.45555544./4555555443/4kk55kk443/4kk55kk433/.455k5543./..444443../..4.4.43../..........', Q.bone),
  time: () => icon12('...DDDD.../.DD5555DC./.D55k555C./D555k5554C/D555k5554C/D555kkk54C/D55555544C/.D555544C./.CC4444CC./...CCCC...', Q.clothWhite, Q.gold),
  // 웨이브: 가로대에 매단 제비꼬리 군기에 크림 숫자 3(몇 번째 물결인지). 깃대 옆으로 날리는 기록 깃발(flag)과 모양이 갈리고, 적 얼굴이 없어 적 아이콘으로 읽히지 않는다
  wave: () => icon12('DDDDDDDDDD/.43333322./.43www322./.4333w322./.433ww322./.4333w322./.43www322./.43333222./.433..222./.33....22.', Q.tomato, Q.wood),
  newdot: () => icon12('........../........../...4444.../..455544../..4w5543../..455433../...4333.../........../........../..........', Q.tomato),
  fav: () => icon12('.44....44./4554..4554/4555445554/4w55555554/4555555543/.45555543./..455543../...4543.../....43..../..........', Q.tomato),
  // 사슬: 대각선으로 엇걸린 두꺼운 고리 둘, 가운데 구멍이 뚫려 보인다
  link: () => layer(12, 12, (b) => { const p = new Pen(b, { x: 6, y: 6 }); for (const [d, k] of [[-1, T.LIGHT], [1, T.BASE]] as const) { const q = p.sub(d * 1.9, d * 1.9, 1, 45); q.tone(shape.sub(q.oval(0, 0, 2.2, 3.9), q.oval(0, 0, 0.9, 2.3)), Q.iron, k); } p.tone(p.box(-0.5, -1.5, 1, 1), Q.iron, T.SHINE); }),
  refresh: () => icon12('...4444..4/..4....444/.4.....444/4.....4444/4........./.........3/3333.....3/333.....3./33.3...3../3..3333...', Q.leaf),
  upgrade: () => icon12('....44..../...4554.../..455554../.45555554./4445555444/...4554.../...4554.../...4443.../.44444443./.33333333.', Q.gold),
};

/** 패널 제목 양옆의 토마토 덩굴 문양 */
const ornament = (): PixelBuf => layer(48, 16, (b) => { const p = new Pen(b); for (const f of [-1, 1]) { p.fill(p.stroke([[f * 5, 2], [f * 12, 7], [f * 16, -6], [f * 22, 2]], 2.2, 0.9), Q.vine, { w: 1 }); leaf(p, Q.leaf, f * 9, 2, f * 14, -5, 2); leaf(p, Q.leaf, f * 15, 0, f * 19, 6, 1.8); } tomatoFace(p, Q.tomato, 0, 1.4, 5.4); });
const seal = (): PixelBuf => layer(24, 24, (b) => { const p = new Pen(b); p.fill(p.local(shape.blob(0, 0, 10, 10, 9, 0.06)), Q.tomato, { w: 2.4, gloss: 0.6 }); p.tone(p.ring(0, 0, 6.4, 7.6), Q.tomato, T.SHADE); tomatoFace(p, Q.tomato, 0, 0.6, 5); });

export function register(reg: ArtRegistry): void {
  reg.addAll('ui/cursor/', { normal: cursorNormal, hover: cursorHover, aim: () => cursorAim('aim'), hit: () => cursorAim('hit'), ready: () => cursorAim('ready'), blocked: () => cursorAim('blocked') });
  for (const [k, rot] of [['right', 0], ['down', 90], ['left', 180], ['up', 270]] as const) { reg.add(`ui/arrow/${k}`, () => arrowBuf(rot, Q.gold)); reg.add(`ui/arrow/${k}_off`, () => arrowBuf(rot, Q.darkStone)); reg.add(`ui/chevron/${k}`, () => chevron(rot)); }
  reg.addAll('ui/star/', { full: () => star(2), half: () => star(1), empty: () => star(0) });
  reg.addAll('ui/lock/', { closed: () => lock(false), open: () => lock(true) });
  reg.addAll('ui/socket/', { empty: () => socket('empty'), rune: () => socket('rune'), gem: () => socket('gem') });
  for (const [k, f] of Object.entries(MAP)) reg.add(`ui/map/${k}`, f);
  for (const [k, f] of Object.entries(SYMBOLS)) reg.add(`ui/icon/${k}`, f);
  reg.add('ui/ornament', ornament); reg.add('ui/seal', seal);
  // 무기 궁극이 열린 표시·등급 표식
  reg.add('ui/badge/ultimate', () => layer(13, 13, (b) => { const p = new Pen(b); p.fill(p.star(0, 0, 5.4, 2.6, 4), Q.fire, { w: 1.6, gloss: 1 }); p.dot(0, 0, M('cream')); }));
  reg.add('ui/badge/ultimate_closed', () => layer(13, 13, (b) => { const p = new Pen(b); p.fill(p.star(0, 0, 5.4, 2.6, 4), Q.darkStone, { w: 1.6 }); }));
  // 전장 등급: 풋 · 완숙 · 과숙
  for (const [k, r] of [['rank0', Q.leaf], ['rank1', Q.tomato], ['rank2', Q.clothPurple]] as const) reg.add(`ui/badge/${k}`, () => layer(17, 17, (b) => tomatoFace(new Pen(b, { x: 8.5, y: 9.6 }), r, 0, 0, 6.6)));
  reg.add('ui/spinner', () => animate(8, (_t, i) => layer(20, 20, (b) => { const p = new Pen(b); for (let k = 0; k < 8; k++) { const q = polar(k * 45, 7), a = (i - k + 8) % 8; seed(p, q[0], q[1], a === 0 ? 1.7 : a < 3 ? 1.4 : 1.1, ((k * 45 + 90) * Math.PI) / 180, a < 3 ? Q.seed : Q.darkStone); } }), { fps: 10 }));
  reg.add('ui/press', () => animate(6, (t) => { const b = createBuf(15, 13), p = new Pen(b, { x: 7.5, y: 5.5 + wave(t) * 1.2 }); p.fill(p.poly([[-5, -3], [5, -3], [0, 4]]), Q.gold, { w: 1.6, gloss: 1 }); return outline(b); }, { fps: 8 }));
  reg.add('ui/sparkle', () => animate(5, (_t, i) => { const b = createBuf(11, 11); sparkle(b, 5, 5, [0, 1, 3, 2, 1][i], M('gold4')); return b; }, { fps: 10 }));
  reg.add('ui/glow', () => { const b = createBuf(32, 32), p = new Pen(b); p.flat(p.oval(0, 0, 3, 3), M('lemon')); glow(b, '#fcd34f', { radius: 11, strength: 0.5 }); return b; });
}
