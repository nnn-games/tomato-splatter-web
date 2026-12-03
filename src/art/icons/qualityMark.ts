// 품질 표식: 고유·세트·룬워드 아이콘의 1픽셀 불투명 색 테와 왼쪽 위 5×5 보석 핍.
// 품질 색(data/names QUALITY_COLOR)은 계열 색과 색상이 겹치므로(고유≈화염, 세트≈덩굴, 보통≈참격) 핍 모양으로도 가른다:
// 고유 마름모 보석 · 세트 고리 · 룬워드 룬 판. 계열은 석재 틀·문장으로 표시하고 이런 핍을 쓰지 않는다.
import { ink, M, outline, setPx, type PixelBuf } from '../core';

export type MarkedQuality = 'unique' | 'set' | 'runeword';
/** 테 색과 핍 색(밝은 a, 기본 b, 어두운 c). 테 색은 QUALITY_COLOR와 같다 */
export const QUALITY_INK: Readonly<Record<MarkedQuality, { ring: number; a: number; b: number; c: number }>> = {
  unique: { ring: ink('#ff8f3d'), a: ink('#ffe0b0'), b: ink('#ff8f3d'), c: ink('#a0420f') },
  set: { ring: ink('#5fd86a'), a: ink('#d6ffb0'), b: ink('#5fd86a'), c: ink('#1f6130') },
  runeword: { ring: ink('#d2ab52'), a: ink('#7fe0ee'), b: ink('#d2ab52'), c: ink('#5f4418') },
};
/** k 먹, a·b·c 핍 색, h 어두운 구멍 */
const PIP: Readonly<Record<MarkedQuality, readonly string[]>> = {
  unique: ['..k..', '.kak.', 'kabck', '.kck.', '..k..'],
  set: ['.kkk.', 'kabbk', 'kbhck', 'kbcck', '.kkk.'],
  runeword: ['kkkkk', 'kbabk', 'kbakk', 'kcack', 'kkkkk'],
};
/** 왼쪽 위에 품질 핍을 찍는다 */
export function qualityPip(b: PixelBuf, q: MarkedQuality, x0 = 0, y0 = 0): PixelBuf {
  const c = QUALITY_INK[q], key: Record<string, number> = { k: M('ink'), a: c.a, b: c.b, c: c.c, h: ink('#1d1628') };
  PIP[q].forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') setPx(b, x0 + x, y0 + y, key[ch]); }));
  return b;
}
/** 반투명 빛무리를 걷어 내고 품질 색 1픽셀 테를 두른 뒤 핍을 찍는다(ring=false면 테는 이미 있다) */
export function qualityMark(src: PixelBuf, q: MarkedQuality, ring = true): PixelBuf {
  const b: PixelBuf = { w: src.w, h: src.h, data: new Uint8ClampedArray(src.data) };
  for (let i = 3; i < b.data.length; i += 4) if (b.data[i] < 200) b.data[i - 3] = b.data[i - 2] = b.data[i - 1] = b.data[i] = 0; else b.data[i] = 255;
  if (ring) {
    outline(b, { color: QUALITY_INK[q].ring });
    for (let k = 0; k < b.w; k++) for (const [x, y] of [[k, 0], [k, b.h - 1], [0, k], [b.w - 1, k]] as const) if (y < b.h) setPx(b, x, y, 0);
  }
  return qualityPip(b, q);
}
