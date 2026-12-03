// 입력 글리프(13~16px): 키보드 키캡, 마우스, 게임패드, 터치. 키는 KeyboardEvent.code로 부른다.
import { blit, createBuf, M, outline, rect, setPx, shape, type PixelBuf } from '../core';
import type { ArtRegistry } from '../registry';
import { Pen, RAMPS as Q, T } from './pen';

/** 3×5 대문자·숫자 */
const FONT: Readonly<Record<string, string>> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111101101101', N: '10011101101110011001', O: '010101101101010', P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111',
  0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110',
  '-': '000000111000000', '+': '000010111010000', '.': '000000000000010', ',': '000000000010100', '/': '001001010100100', '?': '110001010000010', '[': '110100100100110', ']': '011001001001011', "'": '010010000000000', ';': '000010000010100', '`': '100010000000000', '=': '000111000111000', '\\': '100100010001001',
};
/** 한 글자 키캡용 Galmuri7(OFL) 대문자·숫자 비트맵. 글자 칸을 넓혀 M·W·H·N이 갈린다 */
const BIG: Readonly<Record<string, string>> = {
  A: '0110/1001/1001/1111/1001/1001/1001', B: '1110/1001/1001/1110/1001/1001/1110', C: '0111/1000/1000/1000/1000/1000/0111', D: '1110/1001/1001/1001/1001/1001/1110', E: '111/100/100/111/100/100/111', F: '111/100/100/111/100/100/100', G: '0111/1000/1000/1011/1001/1001/0110', H: '1001/1001/1001/1111/1001/1001/1001', I: '1/1/1/1/1/1/1', J: '001/001/001/001/001/001/110', K: '1001/1010/1010/1100/1010/1010/1001', L: '100/100/100/100/100/100/111', M: '10001/11011/11011/10101/10101/10001/10001', N: '1001/1101/1101/1011/1011/1001/1001', O: '0110/1001/1001/1001/1001/1001/0110', P: '1110/1001/1001/1110/1000/1000/1000', Q: '0110/1001/1001/1001/1001/1010/0101', R: '1110/1001/1001/1110/1010/1001/1001', S: '0111/1000/1000/0110/0001/0001/1110', T: '11111/00100/00100/00100/00100/00100/00100', U: '1001/1001/1001/1001/1001/1001/0110', V: '10001/10001/01010/01010/01010/00100/00100', W: '10001/10101/10101/10101/01010/01010/01010', X: '10001/01010/01010/00100/01010/01010/10001', Y: '10001/01010/01010/00100/00100/00100/00100', Z: '1111/0001/0010/0110/0100/1000/1111', '0': '0110/1001/1001/1001/1001/1001/0110', '1': '11/01/01/01/01/01/01', '2': '1110/0001/0001/0110/1000/1000/1111', '3': '1110/0001/0001/0110/0001/0001/1110', '4': '0010/0110/1010/1010/1111/0010/0010', '5': '1111/1000/1000/1110/0001/0001/1110', '6': '0110/1000/1000/1110/1001/1001/0110', '7': '1111/0001/0001/0010/0100/0100/0100', '8': '0110/1001/1001/0110/1001/1001/0110', '9': '0110/1001/1001/0111/0001/0001/0110',
};
function bigText(b: PixelBuf, ch: string, x: number, y: number, c: number): void {
  BIG[ch].split("/").forEach((row, j) => [...row].forEach((v, i) => { if (v === "1") setPx(b, x + i, y + j, c); }));
}
/** 작은 글자 폭: 3칸이 기본이고 N만 4칸(가운데 대각선이 왼쪽 위에서 오른쪽 아래로 내려가야 W·И와 갈린다) */
const glyphW = (ch: string): number => (FONT[ch]?.length ?? 15) / 5;
const textW = (s: string): number => [...s].reduce((n, ch) => n + glyphW(ch) + 1, 0) - 1;
function text(b: PixelBuf, s: string, x: number, y: number, c: number): void {
  let ox = x;
  for (const ch of s) { const g = FONT[ch], gw = glyphW(ch); if (g) for (let j = 0; j < g.length; j++) if (g[j] === '1') setPx(b, ox + (j % gw), y + Math.floor(j / gw), c); ox += gw + 1; }
}
/** 키캡: 밝은 윗면, 두꺼운 아랫면 */
function cap(label: string, opts: { w?: number; draw?: (b: PixelBuf, x: number, y: number) => void; numpad?: boolean } = {}): PixelBuf {
  const w = opts.w ?? Math.max(13, textW(label) + 9), b = createBuf(w, 14), line = M('ink'), side = M('stone1'), face = M('bone3'), hi = M('cream'), lo = M('bone2');
  rect(b, 1, 0, w - 2, 14, line); rect(b, 0, 1, w, 12, line);
  rect(b, 1, 1, w - 2, 12, side); rect(b, 1, 12, w - 2, 1, M('ash'));
  rect(b, 2, 1, w - 4, 9, face); rect(b, 1, 2, w - 2, 7, face);
  rect(b, 2, 1, w - 4, 1, hi); rect(b, 1, 2, 1, 6, hi); rect(b, 2, 9, w - 4, 1, lo); rect(b, w - 2, 2, 1, 7, lo);
  const tw = textW(label);
  if (opts.draw) opts.draw(b, Math.floor(w / 2), 5);
  else if (label.length === 1 && BIG[label]) bigText(b, label, Math.floor((w - BIG[label].indexOf('/')) / 2), 2, M('coal1'));
  else text(b, label, Math.floor((w - tw) / 2), 3, M('coal1'));
  // 숫자 0은 가운데 점으로 글자 O와 가른다
  if (label === '0') setPx(b, Math.floor((w - BIG['0'].indexOf('/')) / 2) + 1, 5, M('coal1'));
  if (opts.numpad) {
    // 숫자패드: 아랫면을 푸르게, 왼쪽 위에 작은 N
    rect(b, 1, 10, w - 2, 2, M('steel2')); rect(b, 1, 12, w - 2, 1, M('steel1'));
    for (const [x, y] of [[2, 2], [2, 3], [2, 4], [3, 3], [4, 2], [4, 3], [4, 4]] as const) setPx(b, x, y, M('steel2'));
  }
  return b;
}
const arrow = (dx: number, dy: number) => (b: PixelBuf, x: number, y: number): void => {
  const c = M('coal1');
  for (let i = 0; i < 4; i++) for (let k = -i; k <= i; k++) { const px = dx !== 0 ? x - (dx > 0 ? -2 : 2) - dx * i + (dx > 0 ? 0 : 0) : x + k, py = dy !== 0 ? y - dy * i + dy * 2 : y + k; setPx(b, px, py, c); }
};
const SPECIAL: Readonly<Record<string, string>> = { Escape: 'ESC', Tab: 'TAB', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', ControlRight: 'CTRL', AltLeft: 'ALT', AltRight: 'ALT', Enter: 'ENTER', NumpadEnter: 'ENTER', Backspace: 'BACK', Delete: 'DEL', Insert: 'INS', Home: 'HOME', End: 'END', PageUp: 'PGUP', PageDown: 'PGDN', CapsLock: 'CAPS', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Backquote: '`', NumpadAdd: '+', NumpadSubtract: '-', NumpadDivide: '/', NumpadDecimal: '.' };
export function keyGlyph(code: string): PixelBuf | null {
  const pad = /^Numpad(\d)$/.exec(code);
  if (pad) return cap(pad[1], { w: 15, numpad: true });
  const letter = /^Key([A-Z])$/.exec(code) ?? /^Digit(\d)$/.exec(code);
  if (letter) return cap(letter[1]);
  if (code.startsWith('Numpad') && SPECIAL[code]) return cap(SPECIAL[code], { w: Math.max(15, textW(SPECIAL[code]) + 15), numpad: true });
  const fn = /^F(\d{1,2})$/.exec(code);
  if (fn) return cap(`F${fn[1]}`);
  if (code === 'Space') return cap('', { w: 25, draw: (b, x) => { rect(b, x - 6, 5, 1, 3, M('coal1')); rect(b, x - 6, 8, 13, 1, M('coal1')); rect(b, x + 6, 5, 1, 3, M('coal1')); } });
  const ar: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (ar[code]) return cap('', { draw: arrow(...ar[code]) });
  if (SPECIAL[code]) return cap(SPECIAL[code]);
  return null;
}
/** 마우스: 눌린 단추가 붉다 */
function mouse(mode: 0 | 1 | 2 | 3 | 4 | 'move' | 'wheel'): PixelBuf {
  // 이동·휠은 둘레 표식이 칸 안(외곽선 포함)에 들도록 몸을 한 칸씩 줄인다
  const small = mode === 'move' || mode === 'wheel', b = createBuf(15, 16), p = new Pen(b, { x: 7.5, y: 8 });
  const body = small ? p.box(-3.6, -5, 7.2, 10, 3.4) : p.box(-5, -7, 10, 14, 4.6);
  p.fill(body, Q.clothWhite, { w: small ? 1.8 : 2.4 });
  const btn = (s: typeof body): void => { p.tone(shape.and(body, s), Q.tomato, T.BASE); p.tone(shape.and(body, s, p.local((x, y) => x < -1 && y < -4)), Q.tomato, T.LIGHT); };
  if (mode === 0) btn(p.box(-6, -8, 5.5, 7.5)); if (mode === 2) btn(p.box(0.5, -8, 6, 7.5));
  p.tone(shape.and(body, p.box(-6, -1, 12, 1)), Q.clothWhite, T.DEEP); p.tone(shape.and(body, p.box(-0.5, -8, 1, 7)), Q.clothWhite, T.DEEP);
  p.tone(small ? p.box(-1, -3.6, 2, 3, 0.8) : p.box(-1.5, -5, 3, 4, 1), mode === 1 || mode === 'wheel' ? Q.tomato : Q.darkStone, T.BASE);
  outline(b);
  if (mode === 3 || mode === 4) {
    // 옆 단추: 몸 왼쪽 옆면의 3×4 붉은 칸과 그 안의 화살(3 뒤로 ←, 4 앞으로 →)
    const y0 = mode === 3 ? 9 : 4;
    rect(b, 1, y0 - 1, 5, 6, M('ink')); rect(b, 2, y0, 3, 4, Q.tomato[T.BASE]); rect(b, 2, y0, 3, 1, Q.tomato[T.LIGHT]);
    // 채운 화살촉: 뾰족한 끝 두 칸, 가운데 줄 네 칸
    const tip = mode === 3 ? 2 : 4, tail = mode === 3 ? 4 : 2;
    for (const [x, y] of [[tip, 1], [tip, 2], [3, 0], [3, 1], [3, 2], [3, 3]] as const) setPx(b, x, y0 + y, M('cream'));
    setPx(b, tail, y0 + 1, Q.tomato[T.SHADE]); setPx(b, tail, y0 + 2, Q.tomato[T.SHADE]);
  }
  if (small) {
    // 둘레 화살촉: 따로 외곽선을 둘러 몸 아래에 깐다(휠은 위·아래, 이동은 네 방향)
    const t = createBuf(15, 16), g = M('gold4'), heads: [number, number, number, number][] = mode === 'wheel' ? [[7, 1, 0, -1], [7, 14, 0, 1]] : [[7, 1, 0, -1], [7, 14, 0, 1], [1, 8, -1, 0], [13, 8, 1, 0]];
    for (const [x, y, dx, dy] of heads) { setPx(t, x, y, g); setPx(t, x - dx - (dy ? 1 : 0), y - dy - (dx ? 1 : 0), g); setPx(t, x - dx + (dy ? 1 : 0), y - dy + (dx ? 1 : 0), g); setPx(t, x - dx, y - dy, g); }
    outline(t, { color: M('ink') });
    const out = createBuf(15, 16);
    blit(out, t, 0, 0); blit(out, b, 0, 0);
    return out;
  }
  return b;
}
/** 패드 얼굴 단추 */
function padFace(label: string, c: keyof typeof Q): PixelBuf { const b = createBuf(15, 15), p = new Pen(b); p.fill(p.oval(0, 0, 6.4, 6.4), Q.darkIron, { w: 1.4 }); p.ball(0, -0.4, 5.2, 5.2, Q[c], { gloss: 0.6 }); outline(b); text(b, label, 6, 5, M('ink')); text(b, label, 6, 4, M('cream')); return b; }
function shoulder(label: string, trigger: boolean): PixelBuf { const b = createBuf(17, 14), p = new Pen(b); const s = trigger ? p.curve([[-6, 5], [-7, -1], [-4, -5.6], [4, -5.6], [7, -1], [6, 5]], 4) : p.box(-7.4, -4, 14.8, 8, 3); p.fill(s, Q.clothGrey, { w: 2, gloss: 0.4 }); outline(b); text(b, label, 5, 5, M('ink')); text(b, label, 5, 4, M('cream')); return b; }
function stick(label: string, press = false, dir: [number, number] | null = null): PixelBuf {
  const b = createBuf(15, 15), p = new Pen(b); p.fill(p.oval(0, 0, 6.6, 6.6), Q.darkIron, { w: 1.4 });
  const [dx, dy] = dir ?? [0, 0]; p.ball(dx * 1.6, dy * 1.6, 4.2, 4.2, press ? Q.tomato : Q.clothGrey, {}); outline(b); text(b, label, 6 + dx, 5 + dy, M('cream'));
  return b;
}
function dpad(dir: 'up' | 'down' | 'left' | 'right' | null): PixelBuf {
  const b = createBuf(15, 15), p = new Pen(b); p.fill(shape.union(p.box(-2.5, -6, 5, 12, 0.8), p.box(-6, -2.5, 12, 5, 0.8)), Q.clothGrey, { w: 1.6 });
  const at = { up: [-1.5, -5.5], down: [-1.5, 2], left: [-5.5, -1.5], right: [2, -1.5] } as const;
  if (dir) { const [x, y] = at[dir]; p.tone(p.box(x, y, dir === 'up' || dir === 'down' ? 3 : 3.6, dir === 'up' || dir === 'down' ? 3.6 : 3), Q.tomato, T.LIGHT); }
  p.tone(p.oval(0, 0, 1.2, 1.2), Q.clothGrey, T.DEEP); return outline(b);
}
function menuBtn(kind: 'menu' | 'view'): PixelBuf { const b = createBuf(15, 13), p = new Pen(b); p.fill(p.box(-6, -4, 12, 8, 3.6), Q.clothGrey, { w: 1.6 }); outline(b); if (kind === 'menu') for (const y of [4, 6, 8]) rect(b, 5, y, 5, 1, M('cream')); else { rect(b, 5, 4, 4, 3, M('cream')); rect(b, 7, 6, 4, 3, M('stone3')); } return b; }
/** 손가락: 검지를 세운 손 */
function finger(kind: 'tap' | 'hold' | 'drag' | 'stick'): PixelBuf {
  const b = createBuf(18, 20), p = new Pen(b, { x: 9, y: 11 });
  if (kind === 'stick') { p.fill(p.oval(0, 0, 6.8, 6.8), Q.darkIron, { w: 1.2 }); p.tone(p.oval(0, 0, 5.4, 5.4), Q.darkIron, T.DEEP); p.ball(1.6, -1.6, 3.4, 3.4, Q.clothWhite); return outline(b); }
  if (kind === 'tap') { p.tone(p.ring(-1, -5, 3.2, 4.4), Q.gold, T.LIGHT); } if (kind === 'hold') { p.tone(p.ring(-1, -5, 2.2, 3), Q.gold, T.LIGHT); p.tone(p.ring(-1, -5, 4, 4.8), Q.gold, T.BASE); }
  if (kind === 'drag') { p.tone(p.poly([[-7, -5], [-4, -8], [-4, -2]]), Q.gold, T.LIGHT); p.tone(p.poly([[7, -5], [4, -8], [4, -2]]), Q.gold, T.LIGHT); }
  p.fill(p.curve([[-4, 2], [4, 1], [5, 5], [3, 8], [-2, 8], [-4.6, 5]], 4), Q.skin, { w: 2 }); p.fill(p.box(-2.4, -5.6, 3, 9, 1.4), Q.skin, { w: 1.4 }); p.fill(p.path([[-4, 3], [-5.4, 1.4]], 2.4), Q.skin, { w: 1 });
  for (const x of [1, 3]) p.tone(p.path([[x, 2], [x, 4]], 0.8), Q.skin, T.SHADE);
  return outline(b);
}

const CODES = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => `Key${c}`).concat([...'0123456789'].map((c) => `Digit${c}`), [...'0123456789'].map((c) => `Numpad${c}`), Array.from({ length: 12 }, (_, i) => `F${i + 1}`), ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], Object.keys(SPECIAL));

export function register(reg: ArtRegistry): void {
  for (const c of CODES) reg.add(`icon/input/${c}`, () => keyGlyph(c)!);
  for (const n of [0, 1, 2, 3, 4] as const) reg.add(`icon/input/Mouse${n}`, () => mouse(n));
  reg.add('icon/input/MouseMove', () => mouse('move')); reg.add('icon/input/MouseWheel', () => mouse('wheel'));
  const pad: Record<string, () => PixelBuf> = { A: () => padFace('A', 'leaf'), B: () => padFace('B', 'tomato'), X: () => padFace('X', 'clothBlue'), Y: () => padFace('Y', 'gold'), LB: () => shoulder('LB', false), RB: () => shoulder('RB', false), LT: () => shoulder('LT', true), RT: () => shoulder('RT', true), L3: () => stick('L', true), R3: () => stick('R', true), LS: () => stick('L'), RS: () => stick('R'), menu: () => menuBtn('menu'), view: () => menuBtn('view'), dpad: () => dpad(null), up: () => dpad('up'), down: () => dpad('down'), left: () => dpad('left'), right: () => dpad('right') };
  for (const [k, f] of Object.entries(pad)) reg.add(`icon/input/pad_${k}`, f);
  for (const k of ['tap', 'hold', 'drag', 'stick'] as const) reg.add(`icon/input/touch_${k}`, () => finger(k));
}
/** 표준 매핑 단추 번호 → 그림 id(input/pad.ts의 순서) */
export const PAD_GLYPHS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'view', 'menu', 'L3', 'R3', 'up', 'down', 'left', 'right'].map((k) => `icon/input/pad_${k}`);
/** 키 코드(또는 Mouse0~4) → 그림 id */
export const inputGlyphId = (code: string): string => `icon/input/${code}`;
