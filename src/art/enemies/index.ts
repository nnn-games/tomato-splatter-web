// 적 그림 등록: enemy/{id}/{anim}과 흙더미, 죽음의 조각(gore.ts), 상태 덧칠(overlays.ts).
import { ball, createBuf, form, hash2, outline, paint, RAMPS, setPx, shade, shape } from '@/art/core';
import { ENEMIES } from '@/data/enemies';
import { animate, wave, type ArtRegistry, type Made } from '@/art/registry';
import { registerGore, registerJuice } from './gore';
import { goldSpecies } from './gold';
import { highSpecies } from './high';
import { minionSpecies } from './minions';
import { normalSpecies } from './normal';
import { registerOverlays } from './overlays';
import { ANIM_INFO, ANIMS, cappedSprite, COLOR_CAP, drawFrame, poseOf, Rig, type ArtRow, type Species } from './rig';
import { silverSpecies } from './silver';

const FALLBACK: ArtRow = { body: '#d7262e', accent: '#ff6a5a', leaf: '#4f9a3a' };
const defOf = (id: string) => ENEMIES.find((e) => e.id === id);
const rowOf = (id: string): ArtRow => defOf(id)?.art ?? FALLBACK;

/** 꼭지는 모든 종에서 채도 있는 초록이다(데이터의 바랜 잎 색은 쓰지 않는다). 잎 자체가 몸인 종만 제 색을 둔다. */
const OWN_LEAF = new Set(['S_Leaf', 'M_Sprout', 'M_Seed', 'N_Cherry', 'N_RedGreen']);
/** 돌진·기울기·휘두름이 잘리지 않게 좌우와 위에 여백을 더한다. */
export const SPECIES: readonly Species[] = [...normalSpecies(rowOf), ...silverSpecies(rowOf), ...goldSpecies(rowOf), ...highSpecies(rowOf), ...minionSpecies(rowOf)].map((s) => ({ ...s, leaf: OWN_LEAF.has(s.id) ? s.leaf : RAMPS.leaf, w: s.w + (s.style === 'swing' ? 46 : 22), h: s.h + 18, pad: 10 }));

/** 땅속을 기는 흙더미 */
function mound(): Made {
  return animate(4, (t, i) => {
    const b = createBuf(30, 16), d = RAMPS.earth, s = shape.and(shape.blob(15, 12, 10.5 + wave(t) * 0.8, 6.5 + wave(t, 0.25) * 0.8, 5, 0.07, t * 6.28), shape.rect(0, 0, 30, 13));
    shade(b, s, d, form.sphere(14, 12, 12, 8), { gloss: 0, texture: (x, y) => (hash2(x, y, 3) - 0.5) * 0.25 });
    paint(b, shape.capsule(13, 7, 16, 9, 0.6), d[1], { mode: 'atop' });
    outline(b);
    for (let k = 0; k < 4; k++) { const x = 4 + hash2(k, i, 5) * 22, y = 3 + hash2(k, i, 6) * 5; ball(b, x, y, 1.2, 1.1, d, { gloss: 0 }); setPx(b, Math.round(x), Math.round(y - 1), d[5]); }
    return b;
  }, { fps: 10, ax: 15, ay: 13 });
}

export function register(reg: ArtRegistry): void {
  for (const s of SPECIES) {
    for (const anim of ANIMS) {
      const info = ANIM_INFO[anim];
      reg.add(`enemy/${s.id}/${anim}`, () => cappedSprite(info.n, (i) => drawFrame(s, anim, i), COLOR_CAP.enemy, { fps: info.fps, loop: info.loop, ax: Math.floor(s.w / 2), ay: s.h - 3 - (s.pad ?? 0) }));
    }
    const r = new Rig(s, poseOf('idle', 0, s.style, !!s.float));
    registerGore(reg, { id: s.id, gut: s.gut, juice: defOf(s.id)?.juice ?? '#ff0000', body: s.body, leaf: s.leaf, still: () => drawFrame(s, 'idle', 0), cx: r.cx, cy: r.cy, rx: r.rx, ry: r.ry, props: s.props });
  }
  reg.add('vfx/foe/mound', mound);
  registerJuice(reg);
  registerOverlays(reg);
}
export { register as registerEnemies };
export { iceFrame, charFrame, statusSize, STATUS_SIZES } from './overlays';
export { juiceRamp } from './gore';
