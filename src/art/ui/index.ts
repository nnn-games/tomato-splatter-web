// UI 그림 묶음 등록과 9-슬라이스·커서 정보.
import type { ArtRegistry } from '../registry';
import { register as logo } from './logo';
import { register as marks } from './marks';
import { register as panels } from './panels';

export function registerUi(reg: ArtRegistry): void {
  for (const f of [panels, marks, logo]) f(reg);
}
export { CURSOR_HOT } from './marks';
export { UI_SLICES, type Slice } from './slices';
