// 시험용 부하: 판 안의 적·적 투사체 수를 정한 만큼 채워 둔다(tools/smoke.mjs의 프레임 측정). 게임 흐름에서는 부르지 않는다.
import type { Rng, World } from '@/core/contracts';
import { DB, ENEMIES, getArena } from '@/data';
import { spawnEnemy } from '@/sim/enemies';
import type { SimWorld } from '@/sim/internal';
import { spawnEnemyShot } from '@/sim/projectiles';

export interface StressConfig { enemies: number; shots: number }

const plain = (id: string): boolean => {
  const role = DB.enemies.get(id)?.role;
  return role === 'normal' || role === 'ranged';
};
/** 부하에 쓰는 적: 보스·정예가 아닌 보통·원거리. 실제 판처럼 그 전장에 나오는 적으로 채운다(없으면 전체에서) */
const ALL = ENEMIES.filter((e) => plain(e.id)).map((e) => e.id);
const pools = new Map<string, readonly string[]>();
function poolOf(arena: string): readonly string[] {
  let p = pools.get(arena);
  if (!p) {
    const ids = [...new Set(getArena(arena).patterns.flatMap((x) => x.groups.map((g) => g.enemy)))].filter(plain);
    pools.set(arena, (p = ids.length > 0 ? ids : ALL));
  }
  return p;
}
/** 한 프레임에 더하는 최대 수. 한 번에 몰면 그 프레임만 튀어 평균을 흐린다 */
const PER_FRAME = { enemies: 8, shots: 24 };

/** 적과 적 투사체를 목표 수까지 채운다. 적은 낮은 레벨로 만들어 봇이 계속 베게 한다(처치 연출이 입자를 만든다) */
export function stressFill(world: World, cfg: StressConfig, rng: Rng): void {
  const w = world as SimWorld;
  if (w.phase !== 'wave' && w.phase !== 'boss') return;
  const h = w.halfSize - 2;
  const pool = poolOf(w.cfg.arena);
  let live = 0;
  for (const e of w.enemies) if (!e.gone) live++;
  for (let n = 0; live < cfg.enemies && n < PER_FRAME.enemies; n++, live++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(6, h);
    const x = Math.max(-h, Math.min(h, w.hero.x + Math.cos(a) * r));
    const y = Math.max(-h, Math.min(h, w.hero.y + Math.sin(a) * r));
    spawnEnemy(w, rng.pick(pool), x, y, { origin: 'rule', counted: false, level: 1, barren: true, birth: 0.3 });
  }
  let shots = 0;
  for (const p of w.projectiles) if (p.team === 'enemy') shots++;
  for (let n = 0; shots < cfg.shots && n < PER_FRAME.shots; n++, shots++) {
    // 영웅 둘레 고리에서 영웅 쪽으로 날린다(무적 실험실과 함께 쓴다)
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(8, 16);
    const x = w.hero.x + Math.cos(a) * r;
    const y = w.hero.y + Math.sin(a) * r;
    spawnEnemyShot(w, {
      owner: 0, x, y, angle: a + Math.PI + rng.range(-0.5, 0.5), speed: rng.range(6, 11), radius: 0.5, life: 2.6,
      element: 'physical', vfx: rng.pick(['thorn', 'leaf', 'snowball', 'shard']), dmg: 0, attack: 'shot',
    });
  }
}
