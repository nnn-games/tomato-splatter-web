// 소품 등록: prop/{이름}, prop/{이름}_broken, prop/torch_{tileset}(4프레임), 전장 상징 prop/{props[0]}.

import { still, type ArtRegistry } from '../registry';
import { EMBLEM_PROP, emblemProp } from '../tiles/emblems';
import { kitOf, TILESETS } from '../tiles/kit';
import { brokenSprite, propSprite, type PropTable } from './def';
import { PROPS_A } from './propsA';
import { PROPS_B } from './propsB';
import { PROPS_C } from './propsC';
import { torch } from './torch';

const ALL: PropTable = { ...PROPS_A, ...PROPS_B, ...PROPS_C };

export function registerProps(reg: ArtRegistry): void {
  let seed = 1;
  for (const [name, def] of Object.entries(ALL)) {
    const s = seed++;
    reg.add(`prop/${name}`, () => propSprite(def, s));
    if (def.ramp !== null) reg.add(`prop/${name}_broken`, () => brokenSprite(def, s));
  }
  for (const set of TILESETS) {
    reg.add(`prop/${kitOf(set).props[0]}`, () => still(emblemProp(set), { ax: EMBLEM_PROP.ax, ay: EMBLEM_PROP.ay }));
    reg.add(`prop/torch_${set}`, () => torch(set));
  }
}
export { registerProps as register };
