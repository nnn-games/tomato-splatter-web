// 악곡: 묘지, 균열, 서고, 별자리, 연금술.
import type { TrackDef } from '../score';

/** 내림나 단조 5/4. 실로폰 뼈 소리와 낮은 합창이 절룩이며 춤춘다 */
export const crypt: TrackDef = {
  id: 'crypt', title: '뼈들의 다섯 걸음', key: 'Bbm', bpm: 116, steps: 20, sig: 'Bb Eb Ab Db Gb', human: 0.008, gain: 1.28, reverb: 0.5, echo: [5, 0.3],
  parts: {
    lead: { kind: 'melody', inst: 'xylo', alt: 'musicBox', vol: 0.42, rev: 0.35, dly: 0.2, from: 0.1 },
    ghost: { kind: 'melody', inst: 'theremin', vol: 0.2, rev: 0.55, pan: -0.25, from: 0.4 },
    pizz: { kind: 'chord', inst: 'lute', vol: 0.18, pan: 0.25, rev: 0.3, center: 60, gate: 0.5 },
    choir: { kind: 'chord', inst: 'darkChoir', vol: 0.15, rev: 0.55, center: 54 },
    bass: { kind: 'bass', inst: 'upright', vol: 0.62, center: 38, rev: 0.2 },
  },
  base: { pizz: '....x...x.......x...', choir: 'x-------------------', bass: 'R-----------5------- | R-----------5---a---' },
  kit: { b: { d: 'bone', vol: 0.24, pan: 0.3, rev: 0.35 }, k: { d: 'softKick', vol: 0.46 }, t: { d: 'timpani', vol: 0.36, rev: 0.45 }, o: { d: 'blockLo', vol: 0.18, pan: -0.35, rev: 0.3 }, r: { d: 'brush', vol: 0.16, from: 0.35 }, s: { d: 'rim', vol: 0.2, rev: 0.3, from: 0.55, pan: 0.15 }, f: { d: 'tomLo', vol: 0.34, from: 0.7, rev: 0.25, pan: -0.15 } },
  drums: {
    main: { k: 'x...........x.......', b: '....x...x.......x...|....x...x.......x.x.', o: '..............o.....|....................', r: '....o...o.......o...', s: '....x...x.......x...', f: 'x.....x.....x.......' },
    dance: { k: 'x...........x.....x.', b: '..o.x.o.x.o...o.x.oo', o: '..........x...x.....', t: 'x...........o.......', r: '..o.o.o.o.o...o.o.o.', s: '....x...x.......x.x.', f: 'x..x..x.....x..x....' },
    crawl: { t: 'x...................|............o.......', b: '................o...|....................' },
    fill: { b: 'x.x.x.x.x.x.x.xxxxxx', t: 'x...x...x...x.x.xxxx' },
  },
  sections: {
    I: { ch: 'Bbm | Bbm | Gb | F', p: { lead: null, pizz: null, ghost: null }, dr: 'crawl' },
    A: { ch: 'Bbm | Bbm | Gb | F | Bbm | Ebm | Gb | F', p: { lead: 'b2f2d2f2B2|d2c2d2f4|g2d2B2d2g2|f4=e2f4|b2f2d2f2b2|e\'2d\'2b2g4|g2b2d\'2b2g2|f4=a2f4' } },
    B: { ch: 'Ebm | Bbm | Ebm | Bbm | Cdim | Gb | F | F', p: { lead: 'e2g2b2g2e2|d2f2b2f4|e2g2b2e\'2d\'2|b4f2d4|c2e2g2e2c2|d2g2b2d\'4|c\'2=a2f2a2c\'2|f6=a4', ghost: 'b6g4|f6d4|b6g4|f10|g6e4|b6g4|=a6f4|c10' }, dr: 'dance' },
    C: { ch: 'Gb | Db | Ebm | Bbm | Gb | Ab | F | F', p: { lead: 'd\'4b2g4|a4f2d4|b4g2e4|f4d2B4|g2b2d\'2b4|a2c\'2e\'2c\'4|=a2c\'2f\'2c\'4|f10' } },
  },
  form: 'I A A:x B C B:c A:c',
};

/** 여덟 음 음계. 단3도씩 미끄러지는 화음, 어긋난 박과 깨진 소리 */
export const rift: TrackDef = {
  id: 'rift', title: '거꾸로 접힌 회랑', key: 'octatonic', bpm: 112, steps: 16, sig: '', gain: 1.12, reverb: 0.42, echo: [5, 0.42],
  parts: {
    lead: { kind: 'melody', inst: 'theremin', alt: 'sq12', vol: 0.36, rev: 0.35, dly: 0.35, from: 0.2 },
    arp: { kind: 'arp', inst: 'chipPluck', vol: 0.24, pan: 0.35, rev: 0.25, dly: 0.35, center: 69 },
    back: { kind: 'arp', inst: 'bell', vol: 0.18, pan: -0.35, rev: 0.45, dly: 0.2, center: 62, from: 0.4 },
    pad: { kind: 'chord', inst: 'sweep', vol: 0.12, rev: 0.45, center: 58 },
    bass: { kind: 'bass', inst: 'fmBass', vol: 0.55, center: 43 },
  },
  base: { arp: '0..1..2..3..2.1. | 3..2..1..0..1.2.', back: '4...........2...|........3.......', pad: 'x---------------', bass: 'R..R....R..L.... | R..R....8..5..a.' },
  kit: { k: { d: 'kick8', vol: 0.52 }, g: { d: 'glitch', vol: 0.2, pan: 0.35, rev: 0.2 }, s: { d: 'snare8', vol: 0.3, rev: 0.25, from: 0.3 }, h: { d: 'hat8', vol: 0.18, pan: -0.25 }, t: { d: 'tick', vol: 0.14, pan: 0.2, from: 0.5 }, u: { d: 'sub', vol: 0.36 }, r: { d: 'rim', vol: 0.18, pan: -0.35, from: 0.7, rev: 0.3 }, c: { d: 'swell', vol: 0.14, rev: 0.4 } },
  drums: {
    main: { k: 'x..x......x.....', s: '......x.......x.|......x.....x...', h: 'x..x..x..x..x.x.', g: '..........o.....|...o............', t: 'x.x..x.x..x.x..x', r: '.....x.....x....' },
    break: { k: 'x..x..x...x..x..', s: '....x..x....x..x', h: 'xooxooxooxooxoxo', g: '..o......o.o....', t: 'xoxoxoxoxoxoxoxo', r: '..x..x..x..x..x.' },
    void: { u: 'x...............|................', g: '............o...|....o...........' },
    fill: { s: 'x..x..x..x..x.xx', g: 'x.....x.....x.xx' },
  },
  sections: {
    A: { ch: 'Dm | Ab | Dm | B | F | Bm | Ab | D', p: { lead: 'd2f2 a2^g2|_a2_e2 c2_e2|d2f2 a3b|b2^f2 ^d2B2|c2f2 a2c\'2|b2^f2 d2B2|_a2c\'2 _e\'2c\'2|d\'2a2 ^f4' } },
    B: { ch: 'Dm | Dm | Fm | Fm | Abm | Abm | Bm | Bm', p: { lead: 'a3^g a2f2|d4 f4|c\'3b c\'2_a2|f4 _a4|_e\'3d\' _e\'2_c\'2|_a4 _e4|^f3^e ^f2d2|B4 d4' }, dr: 'break' },
    C: { ch: 'Dsus2 | Dsus2 | Absus2 | Absus2 | Fsus2 | Fsus2 | Bsus2 | Bsus2', p: { lead: 'e4 a4|d8|_b4 _e\'4|_a8|c4 g4|f8|^c4 ^f4|b8' }, dr: 'void' },
  },
  form: 'C:n A A:c B C:x A:x B:c A',
};

/** 가 단조. 흔들리는 8분음표와 전자 피아노, 책장 넘기는 소리의 작은 재즈 */
export const library: TrackDef = {
  id: 'library', title: '금서의 마지막 장', key: 'Am', bpm: 104, steps: 16, sig: '', swing: 0.3, human: 0.014, gain: 1.1, reverb: 0.3, echo: [6, 0.2],
  parts: {
    lead: { kind: 'melody', inst: 'clarinet', alt: 'musicBox', vol: 0.42, rev: 0.3, dly: 0.12, from: 0.2, pan: 0.1 },
    keys: { kind: 'chord', inst: 'epiano', vol: 0.2, rev: 0.22, pan: -0.2, center: 60, gate: 0.8 },
    harp: { kind: 'arp', inst: 'celesta', vol: 0.18, rev: 0.4, dly: 0.2, pan: 0.32, center: 72, from: 0.45 },
    pad: { kind: 'chord', inst: 'warmPad', vol: 0.08, rev: 0.45, center: 58, from: 0.3 },
    bass: { kind: 'bass', inst: 'upright', vol: 0.66, center: 41 },
  },
  base: { keys: 'x-----x-....o-.. | ..x-....x-----..', harp: '..0.2.3.....4.3.', pad: 'x---------------', bass: 'R---3---5---a--- | R---5---7---a---' },
  kit: { k: { d: 'softKick', vol: 0.38 }, r: { d: 'ride', vol: 0.18, pan: 0.25, rev: 0.15 }, b: { d: 'brush', vol: 0.2, pan: -0.15, rev: 0.15 }, h: { d: 'hat', vol: 0.16, pan: 0.3 }, p: { d: 'page', vol: 0.14, pan: -0.4, rev: 0.3 }, s: { d: 'rim', vol: 0.18, from: 0.55, rev: 0.2 }, o: { d: 'block', vol: 0.14, from: 0.7, pan: 0.35, rev: 0.2 } },
  drums: {
    main: { k: 'x.......o.......', r: 'x...x.o.x...x.o.', b: '....x.......x...', h: '....x.......x...', p: '................|..............x.', s: '......o.......o.', o: '..o.....o.o.....' },
    swing: { k: 'x.....o.x.....o.', r: 'x...x.x.x...x.x.', b: 'o...x.o.o...x.oo', h: '....x.......x...', s: '..o...x...o...x.', o: 'o.....o.o.....o.' },
    quiet: { r: 'o...o...o...o...', p: '........x.......|................' },
    fill: { b: 'o.x.o.x.x.oxx.xx', s: '........x...x.x.' },
  },
  sections: {
    A: { ch: 'Am7 | Dm7 | G7 | Cmaj7 | Fmaj7 | Bm7b5 | E7 | Am7', p: { lead: 'e3c A2c2|f3e d2A2|d3f b2ag|e4 g4|a3g f2c2|d3f a2f2|^g3b e2d2|c4 A4' } },
    B: { ch: 'Dm7 | Em7 | Fmaj7 | Em7 | Dm7 | G7 | Cmaj7 | E7', p: { lead: 'f2e2 d2f2|g2e2 B2e2|a2g2 f2e2|g6 e2|f2a2 d\'2c\'2|b2g2 f2d2|e2g2 c\'2b2|^g4 e4' }, dr: 'swing' },
    C: { ch: 'Fmaj7 | Fm | Cmaj7 | A7 | Dm7 | G7 | Cmaj7 | E7', p: { lead: 'c\'3a f2a2|c\'3_a f2_a2|b3g e2g2|^c\'4 a4|d\'3c\' a2f2|b3a g2f2|e2c2 g2e2|d4 ^g4' } },
  },
  form: 'A:n A B A:x C B:c A:c',
};

/** 내림라 리디안. 느린 분산 화음과 합창, 별이 떨어지는 종 */
export const astral: TrackDef = {
  id: 'astral', title: '별자리를 걷는 법', key: 'Db lydian', bpm: 82, steps: 16, sig: 'Bb Eb Ab Db Gb', human: 0.01, gain: 0.86, reverb: 0.6, echo: [6, 0.42],
  parts: {
    lead: { kind: 'melody', inst: 'softLead', alt: 'celesta', vol: 0.4, rev: 0.45, dly: 0.4, from: 0.15 },
    star: { kind: 'arp', inst: 'bell', vol: 0.16, pan: 0.35, rev: 0.6, dly: 0.35, center: 73 },
    arp: { kind: 'arp', inst: 'triPluck', vol: 0.28, pan: -0.25, rev: 0.3, dly: 0.3, center: 61 },
    pad: { kind: 'chord', inst: 'glassPad', vol: 0.12, rev: 0.55, center: 62 },
    choir: { kind: 'chord', inst: 'choir', vol: 0.12, rev: 0.6, center: 58, from: 0.5 },
    bass: { kind: 'bass', inst: 'subBass', vol: 0.56, center: 37 },
  },
  base: { star: '............4...|....3...........', arp: '0.1.2.3.4.3.2.1. | 0.2.3.4.5.4.3.2.', pad: 'x---------------', choir: 'x---------------', bass: 'R-------------5- | R-------5-------' },
  kit: { k: { d: 'softKick', vol: 0.44 }, s: { d: 'rim', vol: 0.2, rev: 0.5, from: 0.3 }, h: { d: 'hat', vol: 0.12, pan: 0.25, from: 0.25 }, b: { d: 'brush', vol: 0.16, rev: 0.4, from: 0.5 }, t: { d: 'taiko', vol: 0.3, rev: 0.5, from: 0.7 }, g: { d: 'glassHit', vol: 0.1, pan: -0.4, rev: 0.6 }, c: { d: 'swell', vol: 0.14, rev: 0.5 } },
  drums: {
    main: { k: 'x.........x.....', s: '........x.......', h: 'o.o.o.o.o.o.o.oo', b: '....o.......o...', t: 'x.....x.........', g: '..............o.|................' },
    rise: { k: 'x.....x...x.....', s: '....x.......x..o', h: 'xoooxoooxoooxooo', b: '....x.......x.o.', t: 'x..x..x.x.....x.', g: '......o.........' },
    float: { g: 'o...............|........o.......' },
    fill: { t: 'x..x..x.x.x.xxxx' },
  },
  sections: {
    A: { ch: 'Dbmaj7 | Eb/Db | Bbm7 | Ab | Gbmaj7 | Fm7 | Ebm7 | Ab', p: { lead: 'f4 a2c\'2|b4 =g2e2|d4 f2a2|c\'4 b2a2|b4 g2d2|a4 f2c2|g3f e2B2|c4 e4' } },
    B: { ch: 'Gbmaj7 | Ab | Fm | Bbm | Gbmaj7 | Ab | Db | Db', p: { lead: 'd\'4 b2g2|e\'4 c\'2a2|c\'3b a2f2|d\'4 b4|f\'4 d\'2b2|e\'4 c\'2a2|a4 f2d2|A8' }, dr: 'rise' },
    C: { ch: 'Bbm | Gb | Db | Ab | Bbm | Gb | Db | Ab', p: { lead: 'f2d2 B2d2|g4 d4|a2f2 d2f2|e4 c4|b2f2 d2f2|b4 g4|a2d\'2 f\'2d\'2|c\'4 e\'4' }, dr: 'float' },
  },
  form: 'C:q A B C:x A:x B:c',
};

/** 사 도리안. 끓는 거품 위의 익살스러운 짧은 저음과 건반 */
export const alchemy: TrackDef = {
  id: 'alchemy', title: '끓어 넘친 솥', key: 'G dorian', bpm: 118, steps: 16, sig: 'Bb', swing: 0.12, swingUnit: 1, gain: 1.12, reverb: 0.24, echo: [3, 0.28],
  parts: {
    lead: { kind: 'melody', inst: 'sq50', alt: 'reedPipe', vol: 0.34, rev: 0.22, dly: 0.2, from: 0.15 },
    clav: { kind: 'chord', inst: 'clav', vol: 0.17, pan: 0.3, rev: 0.12, center: 62, gate: 0.45 },
    mallet: { kind: 'arp', inst: 'xylo', vol: 0.2, pan: -0.3, rev: 0.22, center: 72, from: 0.45 },
    pad: { kind: 'chord', inst: 'reedOrgan', vol: 0.07, rev: 0.3, center: 58 },
    bass: { kind: 'bass', inst: 'fmBass', vol: 0.58, center: 43 },
  },
  base: { clav: '..x..x....x..x.. | ..x..x.x..x..xo.', mallet: '4..3..2.4..3..0.', pad: 'x---------------', bass: 'R..R..8.R.5.7.8. | R..R..8.5.3.R.a.' },
  kit: { k: { d: 'kick8', vol: 0.52 }, s: { d: 'snare8', vol: 0.28, rev: 0.12 }, h: { d: 'hat8', vol: 0.16, pan: 0.2 }, b: { d: 'bubble', vol: 0.24, pan: -0.3, rev: 0.25 }, d: { d: 'drop', vol: 0.2, pan: 0.35, rev: 0.3 }, g: { d: 'glassHit', vol: 0.13, pan: 0.1, rev: 0.35, from: 0.35 }, c1: { d: 'clap', vol: 0.18, rev: 0.2, from: 0.55 }, t: { d: 'congaHi', vol: 0.2, pan: -0.2, from: 0.7 } },
  drums: {
    main: { k: 'x.....x...x.....|x.....x...x..x..', s: '....x..o....x...', h: 'x.xox.xox.xox.xo', b: '..x.......x.....|......x.......xx', d: '........o.......|..............o.', g: '............o...|................', c1: '....x.......x...', t: '..x..x....x..x.x' },
    boil: { k: 'x..x..x...x..x..', s: '....X..o.o..X..o', h: 'xxoxxxoxxxoxxxox', b: '..x..x..x..x..x.', d: 'o.......o.....o.', g: '......o.......o.', c1: '....x.......x..x', t: 'x.xx.x.xx.xx.x.x' },
    simmer: { b: 'x.....x..x......|..x......x....x.', d: '....o.......o...', h: 'o...o...o...o...' },
    fill: { s: 'x..xx..xx.x.xxxx', b: 'x.x.x.x.xxxxxxxx' },
  },
  sections: {
    I: { ch: 'Gm7 | C7 | Gm7 | C7', p: { lead: null }, dr: 'simmer' },
    A: { ch: 'Gm7 | C7 | Gm7 | C7 | Bb | F | C | D7', p: { lead: 'G2Bc d2z2|e2dc G2z2|g2fd c2B2|c2e2 g2z2|b2ag f2d2|a2gf c2f2|e2cG e2g2|^f2a2 d\'2z2' } },
    B: { ch: 'C | Dm | Gm | F | Gm | Dm | C | D', p: { lead: 'e3g c\'2g2|f3a d\'2a2|g3b d\'2b2|a4 c\'4|b3a g2d2|f3e d2A2|G2c2 e2g2|^f4 a4' }, dr: 'boil' },
    C: { ch: 'Gm | F | Eb | D | Gm | F | Eb | D', p: { lead: 'g2d2 g2ab|a2f2 c2fg|_e2g2 b2ag|^f2d2 A2d2|g2b2 d\'2c\'b|a2c\'2 f\'2_e\'d\'|b2g2 _e2g2|a2^f2 d4' } },
  },
  form: 'I A A:x B A:c C B:x C:c',
};
