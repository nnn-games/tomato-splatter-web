// 9-슬라이스 표: 그림 id → [위, 오른쪽, 아래, 왼쪽] 픽셀. CSS border-image-slice에 그대로 쓴다(가운데는 fill, 반복은 round/repeat).
export type Slice = readonly [top: number, right: number, bottom: number, left: number];
const all = (n: number): Slice => [n, n, n, n];

export const UI_SLICES: Readonly<Record<string, Slice>> = {
  'ui/panel/wood': all(12), 'ui/panel/wood_plain': all(6), 'ui/panel/parchment': all(12), 'ui/panel/dark': all(5), 'ui/panel/inset': all(5), 'ui/panel/glass': all(5), 'ui/panel/tooltip': all(7), 'ui/panel/toast': [6, 8, 6, 8], 'ui/panel/ribbon': [4, 18, 8, 18], 'ui/panel/plaque': [6, 14, 6, 14],
  ...Object.fromEntries(['normal', 'magic', 'rare', 'unique', 'set', 'runeword'].flatMap((q) => [[`ui/panel/card_${q}`, all(12)], [`ui/panel/tooltip_${q}`, all(7)]])),
  ...Object.fromEntries(['blade', 'splat', 'fire', 'frost', 'storm', 'vine'].map((s) => [`ui/panel/card_${s}`, [16, 12, 12, 12] as Slice])),
  'ui/panel/card_hover': all(6), 'ui/panel/card_selected': all(6),
  ...Object.fromEntries(['', 'primary_', 'danger_'].flatMap((k) => ['normal', 'hover', 'pressed', 'disabled'].map((s) => [`ui/button/${k}${s}`, [7, 8, 8, 8] as Slice]))),
  ...Object.fromEntries(['on', 'off', 'hover'].map((s) => [`ui/tab/${s}`, [7, 7, 4, 7] as Slice])),
  'ui/bar/frame': all(4), 'ui/bar/frame_small': all(3), 'ui/bar/frame_gold': all(4), 'ui/bar/back': [1, 1, 1, 1],
  ...Object.fromEntries(['life', 'mana', 'xp', 'weaponxp', 'shield', 'stagger', 'elite', 'boss', 'bossghost', 'card', 'harvest', 'train'].map((s) => [`ui/bar/${s}`, [2, 1, 2, 1] as Slice])),
  'ui/boss/frame': [10, 30, 8, 30], 'ui/gauge/card_frame': [7, 20, 7, 20], 'ui/gauge/harvest_frame': [7, 20, 7, 20],
  'ui/scroll/track': all(3), 'ui/scroll/thumb': [4, 3, 4, 3], 'ui/slider/track': [2, 4, 2, 4], 'ui/divider': [0, 14, 0, 14], 'ui/focus': all(5), 'ui/input': all(4),
};
