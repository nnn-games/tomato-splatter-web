// 로비 사람의 그림 고르기: 방향, 무기·방패를 든 합성본, NPC 몸짓. 사람마다 고른 스프라이트를 들고 있어 매 프레임 키를 만들지 않는다.
import type { ActorAnim, ItemBase, Look, Sprite, SwingDef, WeaponClass } from '@/core/contracts';
import type { LobbyActor } from '@/app/lobbyTypes';
import type { Art, Dir, HeroGear } from '@/art';
import { basesOf, WEAPON_CLASS_DEFS } from '@/data';

export const faceDir = (face: number): Dir => {
  const c = Math.cos(face), s = Math.sin(face);
  return Math.abs(c) >= Math.abs(s) * 0.85 ? 'side' : s > 0 ? 'down' : 'up';
};
/** 옆모습은 오른쪽을 본다. 왼쪽을 보면 뒤집는다 */
export const faceFlip = (face: number): boolean => faceDir(face) === 'side' && Math.cos(face) < 0;

/** 로비 상태는 방패가 있는지만 안다. 첫 방패 베이스의 모양으로 그린다 */
let shieldArt: ItemBase['art'] | null = null;
const defaultShield = (): ItemBase['art'] => (shieldArt ??= basesOf('shield')[0]?.art ?? { shape: 'shield_a', palette: 'iron' });

/** 공격·강공격 자세는 무기 유형이 정한다 */
export function poseFor(cls: WeaponClass, anim: ActorAnim): { pose?: SwingDef['pose']; hands: 1 | 2 } {
  const def = WEAPON_CLASS_DEFS[cls], hands = def.hands;
  if (anim === 'attack') return { pose: def.combo[0].pose, hands };
  if (anim === 'heavy') return { pose: def.heavy.pose, hands };
  return { hands };
}

interface View { look: Look; weapon: LobbyActor['weapon']; shield: boolean; npc: string | undefined; sprites: Map<string, Sprite>; any: Sprite | null }
const ANIMS_LOBBY: ReadonlySet<ActorAnim> = new Set(['idle', 'run', 'attack', 'heavy', 'whirl', 'evade', 'cast', 'hurt']);

/** 한 프레임에 새로 만들 수 있는 무기 합성본 수. 처음 나타난 사람 여럿이 한 프레임을 멈추지 않게 */
export class ActorSprites {
  private readonly views = new Map<number, View>();
  private budget = 0;
  constructor(private readonly art: Art) {}
  beginFrame(budget = 2): void { this.budget = budget; }
  /** 로비에서 사라진 사람의 기록을 버린다 */
  prune(alive: (id: number) => boolean): void { for (const id of this.views.keys()) if (!alive(id)) this.views.delete(id); }

  sprite(a: LobbyActor, dir: Dir): Sprite {
    let v = this.views.get(a.id);
    if (!v || v.look !== a.look || v.weapon !== a.weapon || v.shield !== !!a.shield || v.npc !== a.npc) {
      v = { look: a.look, weapon: a.weapon, shield: !!a.shield, npc: a.npc, sprites: new Map(), any: null };
      this.views.set(a.id, v);
    }
    const anim: ActorAnim = ANIMS_LOBBY.has(a.anim) ? a.anim : 'idle';
    if (a.kind === 'npc' && a.npc) return this.npc(v, a, dir);
    const key = `${anim}|${dir}`;
    const hit = v.sprites.get(key);
    if (hit) return hit;
    if (this.budget <= 0 && v.any) return v.any;
    this.budget--;
    let s: Sprite;
    if (a.weapon) {
      const { pose, hands } = poseFor(a.weapon.cls, anim);
      const gear: HeroGear = { weapon: { ...a.weapon.art }, shield: a.shield && hands === 1 ? defaultShield() : undefined };
      s = this.art.armed(a.look, anim, dir, gear, { pose, hands });
    } else s = this.art.hero(a.look, anim, dir);
    v.sprites.set(key, s);
    v.any ??= s;
    return s;
  }
  /** NPC: 말하는 동안 앞을 보고 손짓한다. 그 밖에는 서 있는 방향 */
  private npc(v: View, a: LobbyActor, dir: Dir): Sprite {
    const base = `npc/${a.npc}`, id = a.say ? `${base}/talk` : dir === 'side' ? `${base}/side` : base;
    let s = v.sprites.get(id);
    if (!s) {
      s = this.art.get(this.art.has(id) ? id : this.art.has(base) ? base : 'npc/villager_0');
      v.sprites.set(id, s);
    }
    return s;
  }
}
