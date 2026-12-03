// 판 화면의 장부: 구간이 시작될 때와 보스전이 시작될 때 저장을 찍어 두고, 갈림길에서 그 사이에 들어온 것을 센다.
// 무기 레벨과 궁극이 열린 순간도 여기서 알아챈다(DOM 없음).
import type { ItemInstance, SaveData, World } from '@/core/contracts';

interface Snap { wave: number; time: number; kills: number; gold: number; bag: Set<string>; runes: Record<string, number>; gems: Record<string, number>; potions: Record<string, number>; /** 구간(보스전)이 막 시작될 때 찍었는가. 아니면 셈이 모자라 보이지 않는다 */ whole: boolean }
export interface Gains { items: ItemInstance[]; runes: { id: string; n: number }[]; gems: { id: string; n: number }[]; potions: { id: string; n: number }[]; gold: number }
export interface BandStats { kills: number; time: number; gold: number }
export interface Moment { seq: number; kind: 'weapon' | 'ultimate'; uid: string; from: number; to: number; ultimate: string | null }

/** 이 시간 안에 처음 보면 구간의 처음부터 본 것으로 친다 */
const FRESH_SEC = 3;
/** 보스 생명력이 이만큼 남았으면 보스전 처음부터 본 것으로 친다 */
const FRESH_BOSS = 0.98;
const take = (world: World, save: SaveData | null, whole: boolean): Snap => ({
  wave: world.wave, time: world.time, kills: world.tally.kills, gold: world.tally.gold, bag: new Set(save ? save.bag.map((i) => i.uid) : []),
  runes: { ...(save?.runes ?? {}) }, gems: { ...(save?.gems ?? {}) }, potions: { ...(save?.potions ?? {}) }, whole,
});
const LEDGERS = new WeakMap<World, RunLedger>();
/** 판마다 하나. 화면이 다시 올라와도 이어서 센다 */
export function ledgerOf(world: World): RunLedger {
  let l = LEDGERS.get(world);
  if (!l) LEDGERS.set(world, (l = new RunLedger()));
  return l;
}
function diff(now: Record<string, number>, before: Record<string, number>): { id: string; n: number }[] {
  const out: { id: string; n: number }[] = [];
  for (const [id, n] of Object.entries(now)) {
    const d = n - (before[id] ?? 0);
    if (d > 0) out.push({ id, n: d });
  }
  return out;
}

export class RunLedger {
  private world: World | null = null;
  private band: Snap | null = null;
  private boss: Snap | null = null;
  private weapon = { uid: '', level: 0, open: false };
  private seq = 0;
  /** 아직 보이지 않은 순간 */
  readonly moments: Moment[] = [];

  /** 화면이 그릴 때마다 부른다. 같은 상태로 여러 번 불러도 같다 */
  observe(world: World, save: SaveData | null): void {
    if (world !== this.world) {
      this.world = world;
      this.band = take(world, save, world.time < FRESH_SEC);
      this.boss = null;
      this.moments.length = 0;
      this.watchWeapon(world, save, true);
      return;
    }
    const band = this.band as Snap;
    // 더 깊이 들어가면 새 구간이다. 시작 웨이브를 건너뛴 판도 첫 웨이브에서 한 번 찍는다
    if (world.wave > band.wave && world.wave % 10 === 1 && world.phase !== 'checkpoint') {
      this.band = take(world, save, true);
      this.boss = null;
    }
    if (this.boss === null && world.wave % 10 === 0 && (world.phase === 'boss' || world.phase === 'bossIntro')) {
      const boss = world.enemies.find((e) => e.id === world.bossId);
      this.boss = take(world, save, world.phase === 'bossIntro' || (boss !== undefined && boss.hp >= boss.maxHp * FRESH_BOSS));
    }
    this.watchWeapon(world, save, false);
  }

  /** 이번 구간의 처치·시간·들어온 골드. 구간 처음부터 보지 못했으면 null */
  bandStats(world: World): BandStats | null {
    const b = this.band;
    return b && b.whole ? { kills: world.tally.kills - b.kills, time: world.time - b.time, gold: world.tally.gold - b.gold } : null;
  }
  /** 보스전이 시작된 뒤 들어온 것(보스 전리품과 수확 상자) */
  bossGains(world: World, save: SaveData | null): Gains | null {
    const b = this.boss;
    if (!b || !b.whole || !save) return null;
    return {
      items: save.bag.filter((i) => !b.bag.has(i.uid)), runes: diff(save.runes, b.runes), gems: diff(save.gems, b.gems), potions: diff(save.potions, b.potions), gold: Math.max(0, world.tally.gold - b.gold),
    };
  }
  /** 보이고 난 순간을 지운다 */
  shown(seq: number): void {
    const i = this.moments.findIndex((m) => m.seq === seq);
    if (i >= 0) this.moments.splice(i, 1);
  }

  private watchWeapon(world: World, save: SaveData | null, reset: boolean): void {
    const w = world.hero.build.weapon;
    const item = save?.equip[world.hero.activeSet === 0 ? 'weapon1' : 'weapon2'];
    const level = item && item.uid === w.uid ? item.level : w.level;
    const open = w.ultimate !== undefined && (w.ultimateOpen || level >= w.maxLevel);
    const prev = this.weapon;
    // 교체하거나 처음 보면 기준만 바꾼다
    if (reset || prev.uid !== w.uid) {
      this.weapon = { uid: w.uid, level, open };
      return;
    }
    if (level > prev.level) this.moments.push({ seq: ++this.seq, kind: 'weapon', uid: w.uid, from: prev.level, to: level, ultimate: null });
    if (open && !prev.open && world.cfg.lab.ultimates) this.moments.push({ seq: ++this.seq, kind: 'ultimate', uid: w.uid, from: prev.level, to: level, ultimate: w.ultimate ?? null });
    this.weapon = { uid: w.uid, level, open };
  }
}
