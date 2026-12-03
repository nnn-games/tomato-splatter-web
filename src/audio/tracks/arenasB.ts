// 악곡: 태엽, 고딕, 하늘, 산호, 폭풍.
import type { TrackDef } from '../score';

/** 사 단조. 째깍이는 태엽 위로 하프시코드와 짧은 건반이 도는 행진 */
export const brass: TrackDef = {
  id: 'brass', title: '태엽 도시의 행진', key: 'Gm', bpm: 132, steps: 16, sig: 'Bb Eb', gain: 1.15, reverb: 0.2, echo: [3, 0.2],
  parts: {
    lead: { kind: 'melody', inst: 'harpsi', alt: 'sq25', vol: 0.44, rev: 0.2, dly: 0.12, from: 0.15 },
    low: { kind: 'melody', inst: 'clarinet', vol: 0.28, rev: 0.2, pan: -0.3, shift: -12, gate: 0.6, from: 0.4 },
    clav: { kind: 'chord', inst: 'clav', vol: 0.17, pan: 0.3, rev: 0.12, center: 62, gate: 0.4 },
    wind: { kind: 'arp', inst: 'xylo', vol: 0.18, pan: -0.25, rev: 0.2, center: 72, from: 0.5 },
    bass: { kind: 'bass', inst: 'pulseBass', vol: 0.46, center: 43, gate: 0.6 },
  },
  base: { clav: '..x...x...x...x. | ..x...x...x.x.x.', wind: '0.2.3.2.0.2.3.4.', bass: 'R---5---R---5-a- | R---5---R-3-5-a-' },
  kit: { i: { d: 'tick', vol: 0.16, pan: 0.35 }, o: { d: 'tock', vol: 0.16, pan: -0.35 }, g: { d: 'gear', vol: 0.16, pan: 0.1, rev: 0.15 }, k: { d: 'kick8', vol: 0.5 }, s: { d: 'snare8', vol: 0.28, rev: 0.1, from: 0.3 }, r: { d: 'rim', vol: 0.18, pan: 0.2, from: 0.65 }, a: { d: 'anvil', vol: 0.1, pan: -0.4, rev: 0.3, from: 0.5 }, v: { d: 'steam', vol: 0.1, pan: 0.4, rev: 0.2 }, c: { d: 'crash', vol: 0.14, rev: 0.2 } },
  drums: {
    main: { i: 'x...x...x...x...', o: '..x...x...x...x.', g: 'o.oo..o.o.oo..o.', k: 'x.......x.......', s: '....x.......x...', r: '..o..o....o..o..', a: '................|............o...', v: '................|..............x.' },
    press: { i: 'x.x.x.x.x.x.x.x.', o: '.o.o.o.o.o.o.o.o', g: 'oxooxooxooxooxoo', k: 'x..x....x..x..x.', s: '....X..o....X.oo', r: '..x..x..x..x..x.', a: '........o.......', v: '..............x.' },
    ticks: { i: 'x...x...x...x...', o: '..x...x...x...x.', g: '........oo......' },
    fill: { s: 'x.oox.oox.xxxxxx', v: '............x...' },
  },
  sections: {
    I: { ch: 'Gm | Gm | D7 | Gm', p: { lead: null, low: null }, dr: 'ticks' },
    A: { ch: 'Gm | Gm | D7 | D7 | Gm | Cm | D7 | Gm', p: { lead: 'gdBd gdBd|abag ^f2d2|^fcAc ^fcAc|gagf e2d2|gdBd g2b2|c\'2g2 e2c2|^f2a2 c\'2a2|g2z2 G2z2', low: 'G2z2 B2z2|G2z2 d2z2|A2z2 c2z2|^F2z2 A2z2|G2z2 B2z2|c2z2 e2z2|d2c2 A2^F2|G4 z4' } },
    B: { ch: 'Bb | F | Gm | D | Eb | Bb | A7 | D', p: { lead: 'b3a f2d2|a3g f2c2|b2ag d2g2|^f4 d4|g3f e2B2|f3e d2B2|=e2^c2 g2e2|d2^f2 a2c\'2' }, dr: 'press' },
    C: { ch: 'Cm | Gm | Cm | Gm | Eb | Bb | Cm | D', p: { lead: 'c2ce g2gc\'|b2gd B2d2|c2ce g2ec|d2Bd g4|e2eg b2be\'|d\'2bf d2f2|e2dc g2e2|d2^f2 a4', low: 'e4 c4|d4 B4|e4 c4|d4 B4|B4 e4|d4 f4|g4 e4|^f4 d4' } },
  },
  form: 'I A A:c B C A:x B:c C:x',
};

/** 바 단조 화성 음계. 오르간과 하프시코드가 내달리는 붉은 달의 성당 */
export const gothic: TrackDef = {
  id: 'gothic', title: '붉은 달의 성당', key: 'Fm', bpm: 138, steps: 16, sig: 'Bb Eb Ab Db', gain: 0.94, reverb: 0.45, echo: [4, 0.22],
  parts: {
    lead: { kind: 'melody', inst: 'organ', alt: 'harpsi', vol: 0.34, rev: 0.4, dly: 0.1, from: 0.2 },
    run: { kind: 'arp', inst: 'harpsi', vol: 0.3, rev: 0.25, pan: -0.28, center: 65 },
    choir: { kind: 'chord', inst: 'choir', vol: 0.17, rev: 0.55, center: 58 },
    str: { kind: 'chord', inst: 'strings', vol: 0.11, rev: 0.4, center: 53, from: 0.45, gate: 0.6 },
    bass: { kind: 'bass', inst: 'organ', vol: 0.34, center: 41, rev: 0.25 },
  },
  base: { run: '0.2.3.2.4.2.3.2. | 5.4.3.4.2.3.0.2.', choir: 'x---------------', str: 'x-x-o-x-x-x-o-x-', bass: 'R---5---8---5--- | R---3---5---a---' },
  kit: { k: { d: 'kick', vol: 0.52 }, s: { d: 'snare', vol: 0.34, rev: 0.25, from: 0.35 }, h: { d: 'hat', vol: 0.16, pan: 0.25, from: 0.3 }, t: { d: 'timpani', vol: 0.44, rev: 0.4 }, b: { d: 'taiko', vol: 0.36, rev: 0.3, from: 0.7, pan: -0.2 }, c: { d: 'crash', vol: 0.2, rev: 0.4 } },
  drums: {
    main: { k: 'x...x...x...x...', s: '....x.......x...', h: 'o.x.o.x.o.x.o.x.', t: 'x...............|x.......x.x.....', b: 'x..x..x.x..x..x.' },
    gallop: { k: 'x.xxx.xxx.xxx.xx', s: '....X.......X..o', h: 'xoxoxoxoxoxoxoxo', t: 'x.......x.......', b: 'X..X..X.X..X..Xx' },
    mass: { t: 'x...............|............o.o.' },
    fill: { s: 'x..xx..xx.x.xxxx', t: 'x...x...x.x.xxxx' },
  },
  sections: {
    A: { ch: 'Fm | C | Fm | Bbm | Eb | Ab | Db | C', p: { lead: 'f2c\'2 a2f2|=e2g2 c\'2b2|a2gf c2f2|d\'2c\'b f2b2|g2b2 e\'2d\'2|c\'2ba e2a2|f2a2 d\'2c\'2|=b2c\'2 g4' } },
    B: { ch: 'Fm | Bbm | Eb | Ab | Db | Gdim | C | Fm', p: { lead: 'abc\'a f2a2|bc\'d\'b f2b2|gabg e2g2|abc\'a e2c2|fgaf d2f2|gabg d2B2|c2=e2 g2b2|a2gf f4' }, dr: 'gallop' },
    C: { ch: 'Db | Ab | Bbm | Fm | Db | Eb | C | C', p: { lead: 'f6 a2|e6 c2|d4 f4|c6 z2|f4 a2d\'2|g4 b2e\'2|c\'4 g4|=e8', run: '0---2---3---2---' }, dr: 'mass' },
  },
  form: 'C:q A A:c B C A:x B:c A',
};

/** 내림마 장조. 넓게 도약하는 선율과 달리는 북, 돌풍 위의 활공 */
export const sky: TrackDef = {
  id: 'sky', title: '구름 능선을 넘어', key: 'Eb', bpm: 144, steps: 16, sig: 'Bb Eb Ab', gain: 1.08, reverb: 0.32, echo: [6, 0.3],
  parts: {
    lead: { kind: 'melody', inst: 'sq25', alt: 'flute', vol: 0.36, rev: 0.28, dly: 0.28, from: 0.15 },
    arp: { kind: 'arp', inst: 'chipPluck', vol: 0.22, pan: 0.3, rev: 0.2, dly: 0.15, center: 70 },
    keys: { kind: 'arp', inst: 'harp', vol: 0.26, pan: -0.3, rev: 0.25, center: 60 },
    pad: { kind: 'chord', inst: 'strings', vol: 0.11, rev: 0.4, center: 62 },
    bass: { kind: 'bass', inst: 'triBass', vol: 0.5, center: 39 },
  },
  base: { arp: '0.2.4.5.4.2.0.2. | 0.2.4.5.6.5.4.2.', keys: '0-2-3-2-4-3-2-3-', pad: 'x---------------', bass: 'R.RR..R.R.RR..5. | R.RR..R.R.R.5.a.' },
  kit: { k: { d: 'kick', vol: 0.52 }, s: { d: 'snare', vol: 0.36, rev: 0.2, from: 0.3 }, h: { d: 'hat', vol: 0.18, pan: 0.2 }, o: { d: 'openHat', vol: 0.16, pan: 0.25, from: 0.5 }, w: { d: 'wind', vol: 0.1, pan: -0.3, rev: 0.3 }, t: { d: 'tamb', vol: 0.16, pan: -0.3, from: 0.7 }, c: { d: 'crash', vol: 0.2, rev: 0.3 } },
  drums: {
    main: { k: 'x.....x.x.......|x.....x.x..x....', s: '....x.......x...', h: 'x.o.x.o.x.o.x.o.', o: '..............x.', t: '....x.......x...' },
    soar: { k: 'x..x..x.x..x..x.', s: '....X..o....X.o.', h: 'xoxoxoxoxoxoxoxo', o: '..x...x...x...x.', t: 'x.o.x.o.x.o.x.o.' },
    glide: { k: 'x...............', h: 'o...o...o...o...', w: 'x...............|................' },
    fill: { s: 'x...x.x.x.xxxxxx' },
  },
  sections: {
    A: { ch: 'Eb | Bb/D | Cm | Ab | Eb/G | Ab | Fm | Bb', p: { lead: 'B2e2 g3f|f2d2 B4|e2g2 c\'3b|a4 g2f2|g2b2 e\'3d\'|c\'2a2 e4|f2a2 c\'2b2|b6 z2' } },
    B: { ch: 'Ab | Bb | Gm | Cm | Ab | Bb | Eb | Eb', p: { lead: 'c\'3b a2e2|d\'3c\' b2f2|d\'2b2 g2d2|e4 g4|c\'3d\' e\'2c\'2|d\'3e\' f\'2d\'2|e\'6 b2|g4 z4' }, dr: 'soar' },
    C: { ch: 'Cm | Gm | Ab | Eb | Fm | Cm | Db | Bb', p: { lead: 'g4 e2c2|d4 B4|e3f a2c\'2|b4 g4|a3g f2c2|g3f e2c2|f2_d2 a2f2|f4 d4' }, dr: 'glide' },
  },
  form: 'C:q A B C:x A:x B:c C:c B:x',
};

/** 가 장조. 강철북과 마림바의 엇박, 물결 소리 */
export const coral: TrackDef = {
  id: 'coral', title: '산호 사이의 밀물', key: 'A', bpm: 94, steps: 16, sig: 'F# C# G#', swing: 0.1, swingUnit: 1, human: 0.01, gain: 1.08, reverb: 0.4, echo: [6, 0.36],
  parts: {
    lead: { kind: 'melody', inst: 'steel', alt: 'ocarina', vol: 0.42, rev: 0.3, dly: 0.3, from: 0.15 },
    marim: { kind: 'arp', inst: 'marimba', vol: 0.34, pan: -0.3, rev: 0.2, center: 62 },
    skank: { kind: 'chord', inst: 'clav', vol: 0.11, pan: 0.32, rev: 0.2, dly: 0.2, center: 64, gate: 0.4, from: 0.35 },
    pad: { kind: 'chord', inst: 'warmPad', vol: 0.13, rev: 0.45, center: 60 },
    bass: { kind: 'bass', inst: 'subBass', vol: 0.6, center: 38 },
  },
  base: { marim: '0..2..3.0..2.3.4 | 0..2..4.3..2.3.2', skank: '....x.......x...', pad: 'x---------------', bass: 'R--R..5-..R-5-.. | R--R..5-..8-5-a-' },
  kit: { k: { d: 'softKick', vol: 0.5 }, c1: { d: 'conga', vol: 0.34, pan: -0.25, rev: 0.15 }, c2: { d: 'congaHi', vol: 0.28, pan: 0.2, rev: 0.15 }, s: { d: 'shaker', vol: 0.19, pan: 0.35 }, r: { d: 'rim', vol: 0.24, rev: 0.3, from: 0.3 }, w: { d: 'waveWash', vol: 0.14, pan: -0.2, rev: 0.3 }, b: { d: 'bubble', vol: 0.12, pan: 0.4, rev: 0.3 }, h: { d: 'hat', vol: 0.14, pan: 0.15, from: 0.65 } },
  drums: {
    main: { k: 'x.......x..x....', c1: '..o...x...o...x.', c2: '....o..x....o.xo', s: 'x.oox.oox.oox.oo', r: '....x..x....x...', w: 'x...............|................|................|................', b: '..........o.....|................', h: '..x...x...x...x.' },
    lift: { k: 'x..x..x.x..x..x.', c1: 'x.o..ox.x.o..ox.', c2: '..xo..o...xo..ox', s: 'xoxoxoxoxoxoxoxo', r: '....x..x..x.x...', b: '......o.......o.', h: 'o.x.o.x.o.x.o.x.' },
    calm: { w: 'x...............|................', b: '......o.......o.|..........o.....', s: 'o...o...o...o...' },
    fill: { c1: 'x.x.o.x.x.xox.x.', c2: '..x...xxo.x.xxxx' },
  },
  sections: {
    A: { ch: 'A | F#m | D | E | A | F#m | Bm | E', p: { lead: 'e3c\' z bag|f3a z2c\'2|d3f z fab|g3b z2e2|c3e z ac\'e\'|d\'3c\' a2f2|d3f b2d\'2|c\'3b g2e2' } },
    B: { ch: 'D | E | C#m | F#m | D | E | A | A', p: { lead: 'a4 f2d2|b4 g2e2|g3e c2e2|a3f c2f2|f2ga d\'3c\'|e\'2d\'c\' b2g2|a2c\'2 e\'4|c\'4 z4' }, dr: 'lift' },
    C: { ch: 'Bm | F#m | Bm | F#m | D | A | G | E', p: { lead: 'd2f2 b4|a2f2 c4|d2f2 b2d\'2|c\'4 a4|f3g a2d\'2|c\'3b a2e2|=g3a b2d\'2|b4 ^g4' }, dr: 'calm' },
  },
  form: 'A:q A B C:x A:x B:c C',
};

/** 올림바 단조. 빠른 쪼갠 북과 거친 저음, 천둥 */
export const storm: TrackDef = {
  id: 'storm', title: '번개를 삼킨 첨탑', key: 'F#m', bpm: 164, steps: 16, sig: 'F# C# G#', gain: 1.05, reverb: 0.26, echo: [6, 0.3],
  parts: {
    lead: { kind: 'melody', inst: 'sawLead', alt: 'theremin', vol: 0.4, rev: 0.28, dly: 0.28, from: 0.2 },
    arp: { kind: 'arp', inst: 'sq12', vol: 0.15, pan: 0.3, rev: 0.15, dly: 0.25, center: 69, gate: 0.5 },
    pad: { kind: 'chord', inst: 'sweep', vol: 0.1, rev: 0.4, center: 58 },
    bass: { kind: 'bass', inst: 'sawBass', vol: 0.46, center: 42 },
  },
  base: { arp: '0.3.2.4.0.3.2.5. | 0.3.2.4.5.4.3.2.', pad: 'x---------------', bass: 'R--R--R---R--5-- | R--R--8---5--a--' },
  kit: { k: { d: 'kick', vol: 0.58 }, s: { d: 'snare', vol: 0.4, rev: 0.12 }, h: { d: 'hat', vol: 0.18, pan: 0.2 }, g: { d: 'rim', vol: 0.14, pan: -0.2, from: 0.55 }, o: { d: 'openHat', vol: 0.16, pan: 0.25, from: 0.4 }, r: { d: 'thunder', vol: 0.3, pan: -0.3, rev: 0.4 }, t: { d: 'tomLo', vol: 0.3, from: 0.75, pan: 0.2 }, c: { d: 'crash', vol: 0.22, rev: 0.3 } },
  drums: {
    main: { k: 'x.........x.....|x.......x.x.....', s: '....X..o.o..X...|....X..o.o..X..o', h: 'x.x.x.x.x.x.x.x.', g: 'o.o...o..o.o..o.', o: '..............x.', t: '......x.......x.' },
    rush: { k: 'x.x.......xx....|x.x....x..x..x..', s: '....X..o.o..X..o|....X..o.oo.X.oo', h: 'xoxxxoxxxoxxxoxx', g: 'oxo..xo..oxo..xo', o: '..x.......x.....', t: 'x..x..x.....x.x.' },
    eye: { r: 'x...............|................|................|................', h: 'o...o...o...o...' },
    fill: { s: 'x.oxx.oxx.oxxxxx', r: '........x.......' },
  },
  sections: {
    I: { ch: 'F#m | F#m | D | C#', p: { lead: null }, dr: 'eye' },
    A: { ch: 'F#m | D | A | E | F#m | D | Bm | C#', p: { lead: 'f2c2 f2a2|a3g f2d2|e2c2 e2a2|b3a g2e2|f2c2 f2c\'2|d\'3c\' a2f2|b2a2 f2d2|c2^e2 g4' } },
    B: { ch: 'D | E | F#m | C#m | D | E | C# | C#', p: { lead: 'a4 d\'4|b4 e\'4|c\'3b a2f2|g4 e4|f2a2 d\'2f\'2|e\'2b2 g2b2|^e4 g4|c\'8' }, dr: 'rush' },
    C: { ch: 'F#m | F#m | D | D | Bm | Bm | C# | C#', p: { lead: 'c\'6 a2|f8|d\'6 c\'2|a8|b4 d\'4|f\'4 d\'2b2|c\'2b2 g2^e2|g8', bass: 'R---------------' }, dr: 'eye' },
  },
  form: 'I A A:c B C:x A:x B:c A',
};
