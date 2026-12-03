// 악곡: 제목, 로비, 보스, 결과.
import type { TrackDef } from '../score';

/** 라 단조가 아닌 레 단조. 하프와 합창으로 열고 관악이 이끄는 느린 행진 */
export const title: TrackDef = {
  id: 'title', title: '붉은 왕관의 초대', key: 'Dm', bpm: 84, steps: 16, sig: 'Bb', human: 0.01, gain: 0.78, reverb: 0.5, echo: [6, 0.3],
  parts: {
    lead: { kind: 'melody', inst: 'softLead', alt: 'brassLead', vol: 0.5, rev: 0.4, dly: 0.2 },
    glint: { kind: 'melody', inst: 'celesta', vol: 0.36, rev: 0.6, dly: 0.35, pan: 0.2, shift: 12 },
    harp: { kind: 'arp', inst: 'harp', vol: 0.34, pan: -0.25, rev: 0.4, center: 60 },
    pad: { kind: 'chord', inst: 'choir', vol: 0.2, rev: 0.6, center: 60 },
    low: { kind: 'chord', inst: 'strings', vol: 0.11, rev: 0.4, center: 52 },
    bass: { kind: 'bass', inst: 'subBass', vol: 0.55, rev: 0.1, center: 38 },
  },
  base: { harp: '0-1-2-3-4-3-2-1- | 0-2-3-4-5-4-3-2-', pad: 'x---------------', low: 'x---------------', bass: 'R-------5------- | R-------R---5---' },
  kit: { k: { d: 'timpani', vol: 0.5, rev: 0.4 }, t: { d: 'taiko', vol: 0.42, rev: 0.35, pan: -0.15 }, h: { d: 'tamb', vol: 0.14, pan: 0.3, rev: 0.3 }, c: { d: 'crash', vol: 0.18, rev: 0.4 }, w: { d: 'swell', vol: 0.16, rev: 0.3 } },
  drums: {
    main: { k: 'X.......x...o...', t: '....o.......o.x.', h: '..o...o...o...o.' },
    soft: { k: 'x...............|........o.......' },
    fill: { t: 'x..xx..xx.x.xxxx', w: 'x...............' },
  },
  sections: {
    I: { ch: 'Dm | Dm | Bb | Bb | Gm | Gm | Asus4 | A', p: { lead: null, low: null, glint: 'z4 A2d2|f4 e2d2|d4 z2F2|B2d2 f4|g4 f2e2|d2G2 B4|A4 d4|^c4 e4' }, dr: 'soft' },
    A: { ch: 'Dm | C/E | F | Bb | Gm | Dm/F | Edim | A', p: { lead: 'd3e f2a2|g3f e2c2|f3g a2c\'2|b3a f2d2|g3a b2g2|a3f d2f2|e3f g2e2|a6 z2' } },
    E: { ch: 'Dm | C | Bb | F/A | Gm | Bb C | Dm | Dm', p: { lead: 'd3e f2a2|g3f e2g2|f3e d2f2|c\'4 a4|b3a g2d2|f2d2 g2e2|d8|z2A2 d2e2' } },
    B: { ch: 'F | C | Dm | Am | Bb | F | Gm | A', p: { lead: 'a3g f2c2|e3f g2c\'2|a3f d2f2|e4 c4|d3e f2b2|a3g f2c2|d2e2 f2g2|a4 ^c4', glint: 'z8|z4 c2e2|z8|z4 e2a2|z8|z4 f2a2|z8|z4 ^c2e2' } },
    C: { ch: 'Bb | Am | Gm | Dm | Eb | Bb | Gm | A', p: { lead: 'f6 d2|e6 c2|d4 B4|A6 z2|_e3d e2g2|f4 d4|B2c2 d2e2|e4 ^c4', harp: '0-2-4-2-0-2-4-2-' }, dr: 'soft' },
  },
  form: 'I A E B:x C A:xc E:c',
};

/** 사 장조. 류트와 피리가 도는 저녁 광장. 걸음에 맞춘 흔들리는 8분음표 */
export const lobby: TrackDef = {
  id: 'lobby', title: '저물녘 광장', key: 'G', bpm: 100, steps: 16, sig: 'F#', swing: 0.14, human: 0.012, gain: 0.95, reverb: 0.32, echo: [6, 0.22],
  parts: {
    lead: { kind: 'melody', inst: 'flute', alt: 'ocarina', vol: 0.44, rev: 0.3, dly: 0.15, pan: 0.08 },
    second: { kind: 'melody', inst: 'clarinet', vol: 0.24, rev: 0.3, pan: -0.3, shift: -12 },
    lute: { kind: 'arp', inst: 'lute', vol: 0.4, pan: -0.2, rev: 0.18, center: 59 },
    strum: { kind: 'chord', inst: 'lute', vol: 0.2, pan: 0.32, rev: 0.2, center: 60, gate: 0.6 },
    pad: { kind: 'chord', inst: 'warmPad', vol: 0.1, rev: 0.4, center: 60 },
    bass: { kind: 'bass', inst: 'upright', vol: 0.6, rev: 0.08, center: 40 },
  },
  base: { lute: '0.2.3.2.0.2.4.2. | 0.2.3.4.3.2.0.2.', strum: '....x.......x.o.', pad: 'x---------------', bass: 'R-----5-R---5-.. | R---..5-R-----a-' },
  kit: { k: { d: 'frame', vol: 0.4, rev: 0.2 }, t: { d: 'tamb', vol: 0.18, pan: 0.35, rev: 0.2 }, s: { d: 'shaker', vol: 0.16, pan: -0.35 }, r: { d: 'rim', vol: 0.14, pan: 0.15, rev: 0.2 }, w: { d: 'block', vol: 0.12, pan: -0.2 } },
  drums: {
    main: { k: 'x.......x.o.....', t: '....x.......x...', s: 'o.o.x.o.o.o.x.o.' },
    dance: { k: 'x..x..o.x..x..o.', t: '....x..o....x.oo', s: 'o.oox.o.o.oox.o.', w: '......o...o...o.' },
    soft: { k: 'x...............', s: 'o...o...o...o...' },
    fill: { r: '........x.x.xoxo' },
  },
  sections: {
    A: { ch: 'G | D/F# | Em | C | G | Am7 | C D | G', p: { lead: 'd2B2 G2AB|A3B A2F2|G2AB e2d2|c2B2 A2G2|B2AB d2g2|e2c2 A2c2|B2G2 A2F2|G6 z2' } },
    E: { ch: 'G | D/F# | Em | C | G/B | C | D7 | G', p: { lead: 'd2B2 G2AB|A2d2 f2d2|e2dB G2AB|c2e2 d2c2|d3B G2B2|e3c A2c2|d2A2 F2A2|G4 z2D2', second: 'G4 B4|F4 A4|E4 G4|E4 G4|G4 D4|E4 G4|F4 D4|D6 z2' } },
    B: { ch: 'Em | Bm | C | G | Am | Em | D | D', p: { lead: 'e3f g2b2|f3e d2B2|c2e2 g2e2|d4 B4|c2A2 c2e2|B2G2 B2e2|d2F2 A2d2|f4 d4', second: 'G8|F8|E8|D8|E8|E8|F8|A8' }, dr: 'dance' },
    C: { ch: 'F | C | G | G | F | C | D | D7', p: { lead: '=f4 c2A2|e4 c2G2|d2B2 G2B2|d6 z2|=f3e c2A2|G2c2 e2g2|f2d2 A2d2|f2a2 c\'4', lute: '0.1.2.3.4.3.2.1.' }, dr: 'soft' },
    D: { ch: 'C | D | Bm | Em | C | D | G | G', p: { lead: 'g4 e2c2|a4 f2d2|f3e d2B2|e6 z2|g2e2 c2e2|f2d2 A2f2|g2d2 B2d2|G6 z2', second: 'E4 C4|F4 A4|D4 F4|G6 z2|E4 C4|F4 A4|B4 G4|D6 z2' }, dr: 'dance' },
  },
  form: 'A:n E B:x E:x C D B:c E',
};

/** 다 단조. 빠른 16분 저음, 반음 위 나폴리 화음, 북 */
export const boss: TrackDef = {
  id: 'boss', title: '왕이 익었다', key: 'Cm', bpm: 156, steps: 16, sig: 'Bb Eb Ab', gain: 0.9, reverb: 0.25, echo: [3, 0.25],
  parts: {
    lead: { kind: 'melody', inst: 'sawLead', alt: 'brassLead', vol: 0.46, rev: 0.22, dly: 0.2 },
    horn: { kind: 'melody', inst: 'brassLead', vol: 0.5, rev: 0.35, pan: -0.15 },
    arp: { kind: 'arp', inst: 'chipPluck', vol: 0.2, pan: 0.3, rev: 0.15, center: 67, from: 0.3 },
    stab: { kind: 'chord', inst: 'strings', vol: 0.14, rev: 0.3, center: 58, gate: 0.5 },
    choir: { kind: 'chord', inst: 'darkChoir', vol: 0.14, rev: 0.5, center: 55, from: 0.2 },
    bass: { kind: 'bass', inst: 'sawBass', vol: 0.5, center: 36 },
  },
  base: { arp: '0.2.4.2.5.2.4.2. | 0.2.4.5.4.2.1.2.', stab: 'x-....x-....x-.. | x-....x-..x-o-..', choir: 'x---------------', bass: 'RRR8RRR8RRR8RR5R | RRR8RRR8R5R8R53a' },
  kit: { k: { d: 'kick', vol: 0.62 }, s: { d: 'snare', vol: 0.46, rev: 0.15 }, h: { d: 'hat', vol: 0.20, pan: 0.2 }, t: { d: 'taiko', vol: 0.5, rev: 0.3, pan: -0.2 }, o: { d: 'openHat', vol: 0.18, pan: 0.25 }, c: { d: 'crash', vol: 0.26, rev: 0.3 }, m: { d: 'tomLo', vol: 0.4, pan: -0.3 }, n: { d: 'tomHi', vol: 0.36, pan: 0.3 } },
  drums: {
    main: { k: 'x..x..x.x..x..x.', s: '....X.......X..o', h: 'x.o.x.o.x.o.x.o.', t: 'x.......x.......' },
    full: { k: 'x.x.x..xx.x.x..x', s: '....X..o.o..X.oo', h: 'xoxoxoxoxoxoxoxo', o: '..x...x...x...x.', t: 'x.....x.x.......' },
    half: { k: 'X......x........', s: '........X.......', t: 'x..x..x.....x.x.', h: 'x...x...x...x...' },
    intro: { t: 'X..x..x.X..x.xxx', k: 'x.......x.......' },
    fill: { s: 'x.oox.oxx.xxxxXX', n: '........x.x.....', m: '............x.x.' },
  },
  sections: {
    I: { ch: 'Cm | Cm | Db | Db', p: { lead: null, arp: null, horn: 'C4 z4|C2E2 G4|^C4 z4|_D2F2 A2G2' }, dr: 'intro' },
    A: { ch: 'Cm | Cm | Ab | G | Cm | Cm | Db | G', p: { lead: 'c2e2 g3f|e2d2 c4|A2c2 e3d|d2=B2 G4|c2e2 g3a|g2f2 e2c2|_d2f2 a3g|g2=B2 d4' } },
    B: { ch: 'Fm | Cm | Db | Ab | Fm | Cm | Db | G', p: { lead: 'a3g f2c2|g3f e2c2|f3e _d2A2|e4 c4|a3b c\'2a2|g3f e2g2|_d\'2c\'2 b2a2|g4 =b4' }, dr: 'full' },
    C: { ch: 'Cm | Db | Cm | Bbm | Ab | Gm | Fm | G', p: { lead: null, horn: 'C4 E4|_D4 F4|G6 E2|_D4 B,4|c4 A4|B4 G4|A2G2 F2E2|D4 =B,4', bass: 'R-------8---R-5- | R-------R---3-a-' }, dr: 'half' },
    D: { ch: 'Ab | Bb | Cm | Eb | Ab | Bb | G | G', p: { lead: 'c3B A2e2|d3c B2f2|e2d2 c2g2|b4 g4|c\'3b a2e2|b3a f2d2|g2=b2 d\'2b2|g8' }, dr: 'full' },
  },
  form: 'I A A:c B C A:x B:c D',
};

/** 내림나 장조 왈츠. 전자 피아노와 오르골로 숨을 고르는 결과 화면 */
export const result: TrackDef = {
  id: 'result', title: '수확을 세는 밤', key: 'Bb', bpm: 84, steps: 12, sig: 'Bb Eb', human: 0.014, gain: 1, reverb: 0.45, echo: [6, 0.3],
  parts: {
    lead: { kind: 'melody', inst: 'musicBox', alt: 'flute', vol: 0.42, rev: 0.45, dly: 0.3, shift: 0 },
    keys: { kind: 'arp', inst: 'epiano', vol: 0.36, rev: 0.25, center: 60, pan: -0.15 },
    pad: { kind: 'chord', inst: 'warmPad', vol: 0.14, rev: 0.5, center: 60 },
    bass: { kind: 'bass', inst: 'upright', vol: 0.55, rev: 0.1, center: 41 },
  },
  base: { keys: '0---2-3-2-3- | 0---2-3-4-3-', pad: 'x-----------', bass: 'R-----------|R-------5---' },
  kit: { b: { d: 'brush', vol: 0.12, rev: 0.2 }, t: { d: 'tamb', vol: 0.07, pan: 0.3, rev: 0.3 }, k: { d: 'softKick', vol: 0.3 } },
  drums: { main: { k: 'x...........', b: '....o...o...', t: '..........o.' }, soft: { t: 'o...........' } },
  sections: {
    A: { ch: 'Bb | F/A | Gm | Eb | Bb/D | Cm7 | F | F', p: { lead: 'f4 d2|c4 A2|B3c d2|g4 e2|f4 B2|e3d c2|A2c2e2|d2c4' } },
    B: { ch: 'Eb | F | Dm | Gm | Cm | F | Bb | Bb', p: { lead: 'g4 f2|a3g f2|f2d2A2|B4 G2|c2e2g2|f3e c2|d6|B4z2' } },
    C: { ch: 'Gm | Dm | Eb | Bb | Cm | Gm | F | F', p: { lead: 'd4 B2|A4 F2|G2B2e2|d4 B2|e3d c2|d3c B2|c2f2a2|g2f4' }, dr: 'soft' },
  },
  form: 'A:n A B C A:x B:xc C:x B',
};
