// 터치 버튼 기본 그림. 12×12 점을 글자로 적고 dataURL로 만든다.
import type { TouchButtonId } from './touchLayout';

const COLORS: Record<string, string> = { w: '#f4efe2', b: '#7fc4ff', r: '#e0483f', y: '#ffd268', g: '#7fb45a' };

export const TOUCH_ICONS: Record<TouchButtonId, readonly string[]> = {
  basic: [
    '.........www', '........wwbw', '.......wwbw.', '......wwbw..', '.....wwbw...', '....wwbw....',
    '.y.wwbw.....', '.yywbw......', '..yyw.......', '.gyyy.......', 'gg..yy......', 'g...........',
  ],
  heavy: [
    '.....r......', '.r...r...r..', '..r.rrr.r...', '...rryrr....', '..rryyyrr...', 'rrryywyyrrr.',
    '..rryyyrr...', '...rryrr....', '..r.rrr.r...', '.r...r...r..', '.....r......', '............',
  ],
  whirl: [
    '...bbbbbb...', '..bbwwwwbb..', '.bww....wbb.', '.bw......wb.', 'bw..bbb...b.', 'bw.bbwwb..b.',
    'bw.bw.wb..b.', 'bw.bb....bb.', '.bw.bb..bb..', '.bbw.bbbb...', '..bbw.......', '...bbb......',
  ],
  evade: [
    '............', '.w....w.....', '.ww...ww....', '..ww...ww...', '...ww...ww..', '....ww...ww.',
    '....ww...ww.', '...ww...ww..', '..ww...ww...', '.ww...ww....', '.w....w.....', '............',
  ],
  skill: [
    '......w.....', '.....ww.....', '....wbw.....', '...wbbw.....', '..wbbwwww...', '.wbbbbbbw...',
    '.wwwwbbw....', '....wbbw....', '....wbw.....', '....ww......', '....w.......', '............',
  ],
  ultimate: [
    '.....gg.....', '...g.gg.g...', '...gggggg...', '..rrrggrrr..', '.rrwrrrrrrr.', 'rrwwrrrrrrrr',
    'rrwrrrrrrrrr', 'rrrrrrrrrrrr', '.rrrrrrrrrr.', '.rrrrrrrrrr.', '..rrrrrrrr..', '....rrrr....',
  ],
  swap: [
    '............', '...w........', '..ww........', '.wwwwwwwww..', '..ww........', '...w....b...',
    '........bb..', '..bbbbbbbbb.', '........bb..', '........b...', '............', '............',
  ],
  potion: [
    '....ggg.....', '....gwg.....', '.....w......', '.....w......', '....www.....', '...w...w....',
    '..w.....w...', '..wrrrrrw...', '..wrryrrw...', '..wrrrrrw...', '...wrrrw....', '....www.....',
  ],
  interact: [
    '.....yy.....', '....yyyy....', '....yyyy....', '....yyyy....', '....yyyy....', '.....yy.....',
    '.....yy.....', '............', '.....yy.....', '....yyyy....', '.....yy.....', '............',
  ],
  pause: [
    '............', '..www..www..', '..www..www..', '..www..www..', '..www..www..', '..www..www..',
    '..www..www..', '..www..www..', '..www..www..', '..www..www..', '............', '............',
  ],
};

/** 캔버스를 쓸 수 없으면 빈 문자열. */
export function iconUrl(doc: Document, id: TouchButtonId): string {
  const rows = TOUCH_ICONS[id];
  const canvas = doc.createElement('canvas');
  canvas.width = canvas.height = 12;
  const g = canvas.getContext('2d');
  if (!g) return '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = COLORS[row[x]];
      if (!color) continue;
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  });
  return canvas.toDataURL();
}
