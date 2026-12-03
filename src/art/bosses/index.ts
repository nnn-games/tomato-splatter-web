// 보스 그림 등록: boss/{id}/{anim}과 보스 조각 vfx/gore/{id}/….
import { BOSSES } from '@/data/bosses';
import type { ArtRegistry } from '@/art/registry';
import { registerGore } from '../enemies/gore';
import { cappedSprite, COLOR_CAP } from '../enemies/rig';
import { bossesA, type BossRow } from './partA';
import { bossesB } from './partB';
import { bossesC } from './partC';
import { Boss, bossPose, BOSS_ANIMS, BOSS_INFO, drawBoss, type BossArt } from './rig';

const rowOf = (id: string): BossRow => {
  const d = BOSSES.find((b) => b.id === id);
  return d ? { ...d.art, juice: d.juice } : { body: '#b3242c', accent: '#ffd55a', leaf: '#4f9a3a', juice: '#d7262e' };
};
/** 휘두르는 손과 물건이 잘리지 않게 여백을 더한다. */
export const BOSS_ART: readonly BossArt[] = [...bossesA(rowOf), ...bossesB(rowOf), ...bossesC(rowOf)].map((a) => ({ ...a, w: a.w + 64, h: a.h + 34, pad: 24 }));

export function register(reg: ArtRegistry): void {
  for (const a of BOSS_ART) {
    for (const anim of BOSS_ANIMS) {
      const info = BOSS_INFO[anim];
      reg.add(`boss/${a.id}/${anim}`, () => cappedSprite(info.n, (i) => drawBoss(a, anim, i), COLOR_CAP.boss, { fps: info.fps, loop: info.loop, ax: Math.floor(a.w / 2), ay: a.h - 3 - (a.pad ?? 0) }));
    }
    const r = new Boss(a, bossPose('idle', 0, !!a.float));
    registerGore(reg, { id: a.id, gut: a.gut, juice: a.juice, body: a.body, leaf: a.leaf, still: () => drawBoss(a, 'hurt', 0), cx: r.cx - 5, cy: r.cy, rx: r.rx, ry: r.ry, props: a.props });
  }
}
export { register as registerBosses };
