// 로비 장면의 상태. app이 움직이고 render가 그린다. 거리는 스터드.
import type { ActorAnim, ItemBase, Look, WeaponClass } from '@/core/contracts';

export interface LobbyActor {
  id: number;
  kind: 'hero' | 'npc' | 'wanderer' | 'companion';
  name: string;
  look: Look;
  /** LOBBY의 npc id */
  npc?: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: number;
  anim: ActorAnim;
  animT: number;
  weapon?: { cls: WeaponClass; art: ItemBase['art'] };
  shield?: boolean;
  say?: { text: string; left: number };
  /** 훈련 중인 허수아비 번호 */
  train?: number;
}

export interface LobbyState {
  t: number;
  hero: LobbyActor;
  actors: LobbyActor[];
  dummies: { x: number; y: number; hit: number }[];
  portals: { x: number; y: number; count: number; left: number; open: boolean }[];
  /** 상호작용 가능한 시설 id(강조용) */
  focus: string | null;
}
