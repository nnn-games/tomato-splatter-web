// 로비 등록: lobby/{이름}. 바닥 블록·문양·대기 구역·구조물·살림·원경·타이틀 배경.

import { animate, still, type ArtRegistry } from '../registry';
import { furniture } from './furniture';
import { grassBlock, plazaBlock, plazaEmblem, queueFrame, startDisc, trainingBlock } from './ground';
import { structures } from './structures';
import { titles } from './title';

export { lobbyGround } from './scene';

const TL = { ax: 0, ay: 0 };
export function registerLobby(reg: ArtRegistry): void {
  for (let i = 0; i < 8; i++) reg.add(`lobby/plaza_${i}`, () => still(plazaBlock(i), TL));
  for (let i = 0; i < 4; i++) { reg.add(`lobby/training_${i}`, () => still(trainingBlock(i), TL)); reg.add(`lobby/grass_${i}`, () => still(grassBlock(i), TL)); }
  reg.add('lobby/plaza_emblem', () => still(plazaEmblem(), { ax: 144, ay: 144 }));
  reg.add('lobby/start_disc', () => still(startDisc(), { ax: 58, ay: 58 }));
  reg.add('lobby/queue', () => animate(8, (t) => queueFrame(t, false), { fps: 6, ax: 52, ay: 44 }));
  reg.add('lobby/queue_active', () => animate(8, (t) => queueFrame(t, true), { fps: 12, ax: 52, ay: 44 }));
  reg.addAll('lobby/', structures);
  reg.addAll('lobby/', furniture);
  reg.addAll('lobby/', titles);
}
export { registerLobby as register };
