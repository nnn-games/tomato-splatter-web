// 아이콘·UI 묶음별 색 수 상한(불투명 색만 센다). 시험과 시트 점검이 같은 표를 읽는다.
import type { ArtRegistry } from '../registry';

/** [접두어, 상한]. 위에서부터 처음 맞는 줄을 쓴다 */
export const ICON_COLOR_CAPS: readonly (readonly [prefix: string, cap: number])[] = [
  // 12px 글리프: 능력치·버프·상태·작은 계열 표식·UI 기호
  ['icon/glyph/', 16], ['icon/stat/', 16], ['icon/buff/', 16], ['icon/status/', 16], ['icon/schoolpip/', 16], ['ui/icon/', 16],
  // 16px 정예 배지
  ['icon/elite/', 16],
  // 24px 장비·전리품
  ['icon/base/', 20], ['icon/set/', 20], ['icon/unique/', 20], ['icon/class/', 20], ['icon/rune/', 20], ['icon/gem/', 20], ['icon/potion/', 20], ['icon/gold/', 20], ['icon/loot/', 20],
  // 32px 카드·궁극·룬워드·초상·문장
  ['icon/card/', 24], ['icon/ultimate/', 24], ['icon/runeword/', 24], ['icon/enemy/', 24], ['icon/school/', 24], ['icon/resonance/', 24], ['icon/cardback/', 24], ['icon/achievement/', 24], ['icon/motif/', 24],
  // 로고·앱 아이콘
  ['ui/logo', 32], ['ui/appicon', 32],
];
/** 이 id의 색 상한(표에 없으면 null) */
export const colorCap = (id: string): number | null => ICON_COLOR_CAPS.find(([p]) => id.startsWith(p))?.[1] ?? null;
/** 불투명 색 수 */
export function opaqueColors(data: Uint8ClampedArray): number {
  const set = new Set<number>();
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255) set.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
  return set.size;
}
/** 상한을 넘는 그림 목록(첫 프레임). prefixes를 주면 그 묶음만 본다 */
export function colorCapIssues(reg: ArtRegistry, prefixes: readonly string[] = ICON_COLOR_CAPS.map(([p]) => p)): string[] {
  const out: string[] = [];
  for (const p of prefixes) for (const id of reg.ids(p)) {
    const cap = colorCap(id), f = reg.get(id).frames[0];
    if (cap === null) continue;
    const n = opaqueColors(f.data);
    if (n > cap) out.push(`${id} ${n}/${cap}`);
  }
  return out;
}
