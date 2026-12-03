// 악곡: 대장간, 얼음, 사막, 수정, 숲.
import type { TrackDef } from '../score';

/** 마 프리지안. 모루와 큰북이 박자를 치고 관악이 반음 위를 두드린다 */
export const forge: TrackDef = {
  id: 'forge', title: '불길을 두드리는 자', key: 'E phrygian', bpm: 118, steps: 16, sig: '', gain: 0.9, reverb: 0.22, echo: [3, 0.2],
  parts: {
    lead: { kind: 'melody', inst: 'brassLead', alt: 'sawLead', vol: 0.46, rev: 0.22, dly: 0.1, from: 0.2 },
    riff: { kind: 'melody', inst: 'pulseBass', vol: 0.36, pan: 0.15, rev: 0.1, shift: -12, gate: 0.6 },
    pad: { kind: 'chord', inst: 'darkChoir', vol: 0.13, rev: 0.45, center: 55 },
    stab: { kind: 'chord', inst: 'brassLead', vol: 0.1, rev: 0.2, center: 60, gate: 0.4, from: 0.45, pan: -0.25 },
    bass: { kind: 'bass', inst: 'brassBass', vol: 0.5, center: 40 },
  },
  base: { riff: 'E2E E2F E2', pad: 'x---------------', stab: 'x.....x.....x...', bass: 'R--RR--RR--RR.5. | R--RR--RR-3-R.a.' },
  kit: { k: { d: 'kick', vol: 0.56 }, a: { d: 'anvil', vol: 0.3, pan: 0.3, rev: 0.3 }, b: { d: 'anvilLo', vol: 0.3, pan: -0.3, rev: 0.3 }, t: { d: 'taiko', vol: 0.46, rev: 0.25 }, s: { d: 'snare', vol: 0.32, rev: 0.15, from: 0.5 }, v: { d: 'steam', vol: 0.12, pan: 0.4, rev: 0.2 }, g: { d: 'gear', vol: 0.12, pan: -0.4, from: 0.7 }, c: { d: 'crash', vol: 0.18, rev: 0.3 } },
  drums: {
    main: { k: 'x.......x..x....', a: '....x.......x...', b: '..........o.....', t: 'x..x..x.x..x..x.', s: '....x.......x...', g: 'oooooooooooooooo', v: '..............x.|................' },
    hard: { k: 'x..x..x.x..x..x.', a: '....x..o....x.o.', b: 'x.......x.......', t: 'X.xX.xX.X.xX.xXx', s: '....X..o....X.oo', g: 'xoxoxoxoxoxoxoxo' },
    work: { a: '....x.......x...', b: 'x.......x.......', v: '..............x.', g: 'o.o.o.o.o.o.o.o.' },
    fill: { t: 'x.xxx.xxxxxxXxXx', a: '............x.x.' },
  },
  sections: {
    I: { ch: 'Em | Em | F | Em | Em | Em | Dm | F', p: { lead: null, stab: null }, dr: 'work' },
    A: { ch: 'Em | Em | F | Em | Em | Dm | F | Em', p: { lead: 'e2e2 f2e2|g3f e2B2|f2a2 c\'2a2|b4 g2e2|e2e2 f2g2|a3g f2d2|f2e2 f2a2|e6 z2' } },
    B: { ch: 'Am | G | F | Em | Am | G | F | B', p: { lead: 'a3b c\'2e2|g3a b2d2|f3g a2c2|e4 B4|a3b c\'2e\'2|d\'3b g2b2|a2f2 c2f2|^f4 ^d4', riff: 'A2A A2c A2|G2G G2B G2|F2F F2A F2|E2E E2G E2|A2A A2c A2|G2G G2B G2|F2F F2A F2|B,2B, B,2^D B,2' }, dr: 'hard' },
    C: { ch: 'C | Dm | Em | Em | C | Dm | F | F', p: { lead: 'g2e2 c2e2|a2f2 d2f2|b3a g2e2|B6 z2|g2e2 c2g2|a2f2 d2a2|c\'4 a4|f4 c4', riff: null } },
  },
  form: 'I A A:c B C A:x B:c',
};

/** 나 단조 왈츠. 첼레스타와 유리 소리, 얇은 빗자루 북 */
export const ice: TrackDef = {
  id: 'ice', title: '얇은 얼음 위의 왈츠', key: 'Bm', bpm: 100, steps: 12, sig: 'F# C#', human: 0.01, gain: 0.97, reverb: 0.5, echo: [6, 0.34],
  parts: {
    lead: { kind: 'melody', inst: 'celesta', alt: 'glock', vol: 0.4, rev: 0.45, dly: 0.35 },
    air: { kind: 'melody', inst: 'flute', vol: 0.26, rev: 0.5, pan: -0.25, from: 0.4 },
    arp: { kind: 'arp', inst: 'harp', vol: 0.3, rev: 0.35, pan: 0.25, center: 62 },
    pad: { kind: 'chord', inst: 'glassPad', vol: 0.13, rev: 0.5, center: 66 },
    str: { kind: 'chord', inst: 'strings', vol: 0.09, rev: 0.4, center: 57, from: 0.5 },
    bass: { kind: 'bass', inst: 'subBass', vol: 0.5, center: 40 },
  },
  base: { arp: '0.1.2.3.2.1. | 0.2.3.4.3.2.', pad: 'x-----------', str: 'x-----------', bass: 'R-----------|R-------5---' },
  kit: { k: { d: 'softKick', vol: 0.4 }, b: { d: 'brush', vol: 0.2, pan: 0.15, rev: 0.2 }, g: { d: 'glassHit', vol: 0.12, pan: 0.4, rev: 0.5 }, h: { d: 'hat', vol: 0.14, pan: -0.25, from: 0.4 }, s: { d: 'rim', vol: 0.18, rev: 0.3, from: 0.6 }, c: { d: 'swell', vol: 0.1, rev: 0.4 } },
  drums: {
    main: { k: 'x...........', b: '....o...o...', g: '..........o.|............', h: 'o.o.o.o.o.o.', s: '....o...o..o' },
    turn: { k: 'x.....x.....', b: '....x...x..o', g: '......o.....', h: 'oooooooooooo', s: '...o..o..o..' },
    soft: { g: 'o...........|......o.....' },
    fill: { s: '....x.x.xxxx', b: '....x...xoxo' },
  },
  sections: {
    I: { ch: 'Gmaj7 | Dmaj7 | Gmaj7 | Dmaj7 | Em7 | Bm | G | F#sus4', p: { lead: 'd\'4 b2|c\'4 a2|b4 f2|a6|g3a b2|f4 B2|d3e g2|f6', str: null }, dr: 'soft' },
    A: { ch: 'Bm | G | D | A | Bm | Em | F#m | F#', p: { lead: 'f4 b2|d\'4 b2|a3f d2|e4 c2|d2f2b2|g4 e2|f3e c2|^A6' } },
    B: { ch: 'G | A | F#m | Bm | Em | A | D | F#', p: { lead: 'b3a g2|c\'3b a2|f2a2c\'2|b6|g2b2e\'2|c\'3b a2|f4 d2|c2^A2F2', air: 'd6|e6|c6|d6|e6|e6|d6|c6' }, dr: 'turn' },
    C: { ch: 'Em | Bm | G | D | Em | Bm | C | F#', p: { lead: 'e2g2b2|d\'4 f2|g2b2d\'2|a4 f2|g3f e2|f3d B2|e2=c2g2|f6', air: 'B6|B6|d6|d6|B6|B6|=c6|^A6' } },
  },
  form: 'I A B A:x C B:c A:c C:x',
};

/** 레 히자즈. 다르부카, 갈대 피리, 줄을 뜯는 소리와 지속음 */
export const desert: TrackDef = {
  id: 'desert', title: '신기루 시장', key: 'D hijaz', bpm: 108, steps: 16, sig: 'Eb Bb F#', human: 0.012, gain: 1.1, reverb: 0.28, echo: [6, 0.28],
  parts: {
    lead: { kind: 'melody', inst: 'reedPipe', alt: 'clarinet', vol: 0.4, rev: 0.3, dly: 0.2, pan: 0.08, from: 0.2 },
    answer: { kind: 'melody', inst: 'koto', vol: 0.36, rev: 0.25, pan: -0.3 },
    pluck: { kind: 'arp', inst: 'dulcimer', vol: 0.26, pan: 0.28, rev: 0.2, center: 62, from: 0.1 },
    drone: { kind: 'chord', inst: 'drone', vol: 0.15, rev: 0.2, center: 44 },
    bass: { kind: 'bass', inst: 'triBass', vol: 0.52, center: 38 },
  },
  base: { pluck: '0..2..3.0..2..1. | 0..2..3.4..3..2.', drone: 'x---------------', bass: 'R-....R-..R-5-.. | R-....R-..3-R-a-' },
  kit: { d: { d: 'dum', vol: 0.56, rev: 0.15 }, t: { d: 'tek', vol: 0.3, pan: 0.15, rev: 0.15 }, a: { d: 'ka', vol: 0.22, pan: -0.2 }, r: { d: 'tamb', vol: 0.19, pan: 0.4, from: 0.35 }, s: { d: 'shaker', vol: 0.16, pan: -0.4, from: 0.6 }, f: { d: 'frame', vol: 0.36, rev: 0.25, from: 0.75 }, c: { d: 'ride', vol: 0.16, rev: 0.3 } },
  drums: {
    main: { d: 'X.......x.......|X.......x..x....', t: '..x...x.....x...|..x...x.....x.xo', a: '....o..o..o...oo', r: '....x.......x...', s: 'o.o.o.o.o.o.o.o.', f: 'x..x..x.x..x..x.' },
    saidi: { d: 'X.....xX........|X.....xX....x...', t: '..x.........x...|..x.......x.x.xx', a: 'o...oo..o.oo..o.', r: 'x.o.x.o.x.o.x.o.', s: 'ooxoooxoooxoooxo', f: 'x.....x.x...x...' },
    sand: { d: 'x...............|........x.......', a: '......o.......o.' },
    fill: { t: 'x.xxx.xxx.xxxxxx', d: 'x.....x.x.......' },
  },
  sections: {
    I: { ch: 'D | D | Eb | D', p: { lead: null, answer: 'd4 _e2f2|g2f2 e2d2|g2fe b2ag|f4 d4' }, dr: 'sand' },
    A: { ch: 'D | D | Eb | D | Gm | D | Cm | D', p: { lead: 'd3e f2g2|a2ba g2f2|g3f e2d2|e2fe d4|g2a2 b2ag|f3g a2f2|e2c2 e2g2|f2ed d4' } },
    B: { ch: 'Gm | Gm | D | D | Eb | Cm | D | D', p: { lead: 'b3a g2d2|g2ab c\'2ba|a3g f2d2|f2ga f4|g2fe b2ag|e2dc g2fe|d2ef a2gf|d6 z2' }, dr: 'saidi' },
    C: { ch: 'Gm | D | Cm | Gm | D | Gm | Eb | D', p: { lead: 'z2d\'2 c\'2b2|a3b a2gf|z2g2 e2c2|d3g b2ag|z2a2 g2f2|g3a b2d\'2|b2ag f2ga|d6 z2', answer: 'd2z2 z4|z6 d2|c2z2 z4|z6 d2|d2z2 z4|z6 g2|g2z2 z4|z4 f2ed' } },
  },
  form: 'I A A:x B C A:c B:x C:c',
};

/** 마 리디안 7/8. 맞물려 도는 종과 짧은 사각파 */
export const crystal: TrackDef = {
  id: 'crystal', title: '일곱 모서리의 빛', key: 'E lydian', bpm: 126, steps: 14, sig: 'F# C# G# D# A#', gain: 1.02, reverb: 0.4, echo: [7, 0.35],
  parts: {
    lead: { kind: 'melody', inst: 'sq12', alt: 'softLead', vol: 0.36, rev: 0.3, dly: 0.3, from: 0.2 },
    bells: { kind: 'arp', inst: 'glock', vol: 0.24, rev: 0.4, dly: 0.2, pan: 0.3, center: 72 },
    arp: { kind: 'arp', inst: 'triPluck', vol: 0.3, rev: 0.2, pan: -0.3, center: 64 },
    pad: { kind: 'chord', inst: 'glassPad', vol: 0.12, rev: 0.45, center: 64 },
    bass: { kind: 'bass', inst: 'pulseBass', vol: 0.42, center: 40 },
  },
  base: { bells: '0.....2.....3. | 4.....3.....2.', arp: '02020343020340 | 02420242053420', pad: 'x-------------', bass: 'R---R---R--5-. | R---R---8--5a-' },
  kit: { k: { d: 'kick8', vol: 0.5 }, s: { d: 'clap', vol: 0.28, rev: 0.25, from: 0.35 }, h: { d: 'hat8', vol: 0.19, pan: 0.25 }, g: { d: 'glassHit', vol: 0.13, pan: -0.35, rev: 0.5 }, r: { d: 'rim', vol: 0.18, pan: 0.2, from: 0.6 }, o: { d: 'openHat', vol: 0.14, pan: 0.25, from: 0.75 }, c: { d: 'crash', vol: 0.16, rev: 0.4 } },
  drums: {
    main: { k: 'x...x...x.....|x...x...x..x..', s: '....x...x.....', h: 'x.o.x.o.x.oxo.', g: '............o.|..............', r: '..o..o..o..o..', o: '............x.' },
    drive: { k: 'x..xx..xx..x..', s: '....X...X...o.', h: 'xoxoxoxoxoxoxo', g: '......o.......', r: '..x..x..x..x.x', o: '..x...x.....x.' },
    soft: { g: 'o.......o.....', h: 'o...o...o.....' },
    fill: { s: '....x...x.xxxx', k: 'x...x...x.x.x.' },
  },
  sections: {
    A: { ch: 'E | F#/E | E | C#m | B | F# | C#m | F#', p: { lead: 'e2b2g3|f2c\'2a3|b2g2e3|g2e2c3|d2f2b3|a2f2c3|e2g2c\'3|b2a2f3' } },
    B: { ch: 'C#m | G#m | E | B | C#m | D#m | E | F#', p: { lead: 'c\'2b2g3|b2g2d3|e2g2b3|f4d3|e2g2c\'3|f2a2d\'3|e\'2b2g3|a2c\'2f\'3' }, dr: 'drive' },
    C: { ch: 'E | E | G#m | G#m | C#m | C#m | F# | B', p: { lead: 'b4e3|g4f3|d4g3|b7|g4c3|e4d3|c2f2a3|f4B3' }, dr: 'soft' },
  },
  form: 'C:n A A:c B C:x A:x B:c A',
};

/** 가 도리안 6/8. 나무 피리, 마림바, 틀북으로 도는 숲의 춤 */
export const forest: TrackDef = {
  id: 'forest', title: '덩굴이 춤추는 길', key: 'A dorian', bpm: 144, steps: 12, sig: 'F#', human: 0.01, gain: 0.98, reverb: 0.34, echo: [6, 0.24],
  parts: {
    lead: { kind: 'melody', inst: 'ocarina', alt: 'flute', vol: 0.42, rev: 0.32, dly: 0.18, from: 0.2 },
    marim: { kind: 'arp', inst: 'marimba', vol: 0.36, rev: 0.22, pan: -0.28, center: 62 },
    kal: { kind: 'arp', inst: 'kalimba', vol: 0.24, rev: 0.3, dly: 0.15, pan: 0.3, center: 69, from: 0.45 },
    pad: { kind: 'chord', inst: 'reedOrgan', vol: 0.085, rev: 0.4, center: 57 },
    bass: { kind: 'bass', inst: 'upright', vol: 0.6, center: 40 },
  },
  base: { marim: '0.2.3.2.3.4. | 0.2.4.3.2.1.', kal: '..4..5..4..3', pad: 'x-----------', bass: 'R---..5---.. | R---..R-5-a-' },
  kit: { f: { d: 'frame', vol: 0.5, rev: 0.2 }, s: { d: 'shaker', vol: 0.19, pan: 0.35 }, b: { d: 'blockLo', vol: 0.2, pan: -0.35, rev: 0.2 }, t: { d: 'tamb', vol: 0.18, pan: 0.2, from: 0.4 }, m: { d: 'tomLo', vol: 0.32, pan: -0.15, rev: 0.2, from: 0.6 }, n: { d: 'tomHi', vol: 0.28, pan: 0.15, rev: 0.2, from: 0.7 }, c: { d: 'shaker', vol: 0.19 } },
  drums: {
    main: { f: 'x...o.x.....|x...o.x...o.', s: 'x.o.o.x.o.o.', b: '..........o.|....o.......', t: '......x.....', m: 'x.....x.....', n: '....o.....o.' },
    jig: { f: 'X.o.x.X.o.x.', s: 'x.oox.x.oox.', b: '....o.....o.', t: 'x.....x...o.', m: 'x.....x.x...', n: '..x.x...x.x.' },
    soft: { s: 'o.....o.....', b: '..........o.|............' },
    fill: { f: 'x.x.x.xxxxxx', n: '......x.x.x.' },
  },
  sections: {
    A: { ch: 'Am | G | Am | D | Am | G | Em | Am', p: { lead: 'A2c e2a|g2e d2B|c2e a2b|a3 f2d|e2a c\'2a|b2g d2g|e2f g2B|A3 z3' } },
    B: { ch: 'C | G | D | Am | C | G | Em | Am', p: { lead: 'c\'2b a2g|b2a g2d|f2a d\'2c\'|e\'3 c\'2a|g2a c\'2e\'|d\'2b g2b|e2g b2g|a3 z3' }, dr: 'jig' },
    C: { ch: 'Em | D | C | G | Am | Em | D | E', p: { lead: 'e2B e2g|f2d A2d|e2c G2c|d3 B3|c2e a2e|b2g e2g|f2d a2f|e3 ^g3' } },
    D: { ch: 'Fmaj7 | Fmaj7 | Am | Am | Dm | Dm | Esus4 | E', p: { lead: '=f3 a3|c\'3 a3|e3 a3|c\'2b a3|=f2a d\'3|c\'2a =f3|e3 a3|^g3 b3' }, dr: 'soft' },
  },
  form: 'A:q A B A:x C B:c D:x A:c',
};
