// 처치 연출: 과즙 분출·튀는 방울·씨앗·꼭지·과육 조각(물리), 바닥 얼룩, 깨끗이 갈라진 반쪽. overkill·치명·원소·정예마다 다르고, 보스는 여러 번 터지다 크게 무너진다.
import type { Element, HitTag } from '@/core/contracts';
import { DB } from '@/data';
import { killVfx, type Art } from '@/art';
import type { RunCamera } from '../camera';
import type { Decals } from '../decals';
import type { Particles } from '../particles';
import { Layer, type FxPool } from './fx';
import type { Gfx } from './gfx';

export interface KillInfo { enemy: string; x: number; y: number; angle: number; radius: number; crit: boolean; overkill: number; element: Element; elite: boolean; boss: boolean; tag: HitTag }

/** 원소별 덧붙임: 조각, 터짐, 얼룩 색 */
const ELEMENT_EXTRA: Readonly<Record<Element, { bits: readonly (readonly [string, number])[]; boom: string | null; juice: number; stain: string | null }>> = {
  physical: { bits: [], boom: null, juice: 1, stain: null },
  fire: { bits: [['vfx/bit/ember/-', 10], ['vfx/bit/puff/smoke', 4]], boom: 'fire', juice: 0.8, stain: 'smoke' },
  cold: { bits: [['vfx/bit/iceBit/cold', 12], ['vfx/bit/snow/-', 5]], boom: null, juice: 0.5, stain: 'snow' },
  lightning: { bits: [['vfx/bit/arc/lightning', 8], ['vfx/bit/spark/lightning', 6]], boom: null, juice: 0.9, stain: null },
  poison: { bits: [['vfx/bit/bubble/poison', 10]], boom: null, juice: 0.9, stain: 'poison' },
};

interface BossDeath { on: boolean; def: string; x: number; y: number; r: number; t: number; next: number; final: boolean; hex: string }

export class KillFx {
  /** 조각·방울 수 배율 */
  amount = 1;
  private readonly deaths: BossDeath[] = [];
  constructor(private readonly art: Art, private readonly gfx: Gfx, private readonly fx: FxPool, private readonly parts: Particles, private readonly decals: Decals, private readonly cam: RunCamera) {}

  clear(): void {
    this.deaths.length = 0;
  }
  get busy(): boolean {
    return this.deaths.some((d) => d.on);
  }
  /** 하나의 처치. 반환: 흔들림 몫 */
  kill(k: KillInfo, juiceScale: number): number {
    const def = DB.enemies.get(k.enemy);
    const hex = def?.juice ?? '#d7262e';
    if (k.boss) {
      this.bossDown(k.enemy, k.x, k.y, k.radius);
      return 0.6;
    }
    const ex = ELEMENT_EXTRA[k.element];
    // 분출 그림은 판을 시작할 때 미리 만든 기본형(초과 0·치명 아님·변종 1)을 쓴다. 새 크기·변종을 그 자리에서 만들면 끊긴다.
    // 초과 피해·치명은 같은 그림을 처치 방향으로 한 번 더 터뜨리고 조각을 늘려 크게 보인다.
    const kv = killVfx({ juice: hex, radius: k.radius, overkill: 0, crit: false });
    this.fx.sprite(kv.id, k.x, k.y, { layer: Layer.Over, flip: Math.random() < 0.5 });
    if (k.overkill > 0.5 || k.crit) {
      const d = k.radius * (0.6 + Math.min(1, k.overkill * 0.3));
      this.fx.sprite(kv.id, k.x + Math.cos(k.angle) * d, k.y + Math.sin(k.angle) * d * 0.7, { layer: Layer.Over, flip: Math.random() < 0.5 });
    }
    const power = 1 + Math.min(1.2, k.overkill * 0.5) + (k.crit ? 0.3 : 0);
    const amt = this.amount * juiceScale;
    for (const b of kv.bits) {
      const juice = b.id.includes('/drop') || b.id.includes('/pulp');
      const n = Math.round(b.n * amt * (juice ? ex.juice : 1));
      this.fx.spray(b.id, n, k.x, k.y, power, { angle: k.angle, spread: 2.6, stain: juice ? hex : '' });
    }
    for (const [id, n] of ex.bits) this.fx.spray(id, Math.round(n * amt), k.x, k.y, power);
    // 터짐 크기는 세 칸으로만 고른다(캐시가 불어나지 않게)
    if (ex.boom) this.fx.sprite(`vfx/boom/${ex.boom}/r${k.radius < 1.3 ? 20 : k.radius < 2.4 ? 32 : 48}/${ex.boom}`, k.x, k.y, { layer: Layer.Over });
    if (k.element !== 'physical') this.fx.sprite(`vfx/ehit/${k.element}`, k.x, k.y - 0.6, { layer: Layer.Over });
    if (k.crit) this.fx.sprite('vfx/hit/crit/light', k.x, k.y - 0.8, { layer: Layer.Air, add: true });
    if (k.elite) this.fx.sprite(`vfx/nova/plain/splat/r${Math.min(96, Math.round((k.radius * 8 + 32) / 4) * 4)}`, k.x, k.y, { layer: Layer.Floor, add: true });
    // 바닥 얼룩: 처치 자리에 웅덩이 하나가 번진다(가까운 웅덩이와 합친다). 원소 자국은 그 위에 옅게 겹친다
    this.stain(kv.stain, k.x, k.y, 1);
    if (ex.stain) this.stain(kv.stain.replace(/\/[^/]+$/, `/${ex.stain}`), k.x + (Math.random() - 0.5), k.y + (Math.random() - 0.5) * 0.6, 0.55, false);
    // 조각: 강공격·궁극·치명·큰 초과 피해는 깨끗이 반으로 갈린다
    const clean = k.tag === 'heavy' || k.tag === 'ultimate' || k.crit || k.overkill > 0.8;
    this.gore(k.enemy, k.x, k.y, k.angle, power, clean, hex);
    return (k.elite ? 0.35 : 0.12) + Math.min(0.25, k.overkill * 0.08) + (k.crit ? 0.08 : 0);
  }
  /** 얼룩 그림(번지는 프레임)을 바닥에 웅덩이로 남긴다 */
  stain(id: string, x: number, y: number, alpha: number, merge = true): void {
    if (!this.art.has(id)) return;
    const s = this.art.get(id);
    const f = s.frames[s.frames.length - 1];
    const grow = s.frames.map((q) => this.gfx.canvas(q));
    this.decals.stamp(grow[grow.length - 1], f.w, f.h, x, y, { kind: 'pool', alpha, flip: Math.random() < 0.5, grow, merge });
  }
  /** 과육 조각·반쪽·씨앗·꼭지·소품 */
  gore(enemy: string, x: number, y: number, angle: number, power: number, clean: boolean, hex: string): void {
    const p = `vfx/gore/${enemy}/`;
    if (!this.art.has(`${p}half0`)) return;
    const amt = Math.max(0.3, this.amount);
    const launch = (id: string, a: number, speed: number, up: number, life: number, mode: 'pick' | 'spin'): void => {
      const s = this.art.get(id);
      this.parts.spawn({
        x, y, z: 0.6, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.75, vz: up, g: 42, drag: 0.8, bounce: 0.28, life, sprite: s, mode, fps: 12, fade: 0.25,
        flip: Math.random() < 0.5, stain: hex, stainSize: 1,
      });
    };
    if (clean) {
      // 결을 따라 갈라진 두 쪽이 양옆으로
      launch(`${p}half0`, angle - Math.PI / 2 + (Math.random() - 0.5) * 0.4, 4 * power, 6, 2.6, 'pick');
      launch(`${p}half1`, angle + Math.PI / 2 + (Math.random() - 0.5) * 0.4, 4 * power, 6, 2.6, 'pick');
    }
    const chunks = Math.round((clean ? 2 : 4) * amt);
    for (let i = 0; i < chunks; i++) launch(`${p}chunk${i % 4}`, angle + (Math.random() - 0.5) * 2.4, (4 + Math.random() * 5) * power, 7 + Math.random() * 6, 2.2 + Math.random(), 'spin');
    const seeds = Math.round(4 * amt);
    for (let i = 0; i < seeds; i++) launch(`${p}seed`, Math.random() * Math.PI * 2, (3 + Math.random() * 5) * power, 6 + Math.random() * 6, 1.8, 'spin');
    launch(`${p}leaf`, angle + Math.PI + (Math.random() - 0.5), 2.5 * power, 10, 2.2, 'spin');
    for (let i = 0; i < 3; i++) if (this.art.has(`${p}prop${i}`)) launch(`${p}prop${i}`, angle + (Math.random() - 0.5) * 1.5, 5 * power, 9, 2.6, 'spin');
  }
  /** 보스가 쓰러짐: 1.6초 동안 여기저기 터지고 마지막에 크게 무너진다 */
  bossDown(id: string, x: number, y: number, radius: number): void {
    if (this.deaths.some((d) => d.on && d.def === id)) return;
    const def = DB.enemies.get(id);
    this.deaths.push({ on: true, def: id, x, y, r: Math.max(2, radius), t: 0, next: 0, final: false, hex: def?.juice ?? '#d7262e' });
    this.fx.sprite(`boss/${id}/death`, x, y, { layer: Layer.Body });
  }
  /** 보스 죽음 진행. 흔들림·번쩍임 요청을 돌려준다 */
  update(dt: number, onBurst: (trauma: number, flash: number) => void): void {
    for (const d of this.deaths) {
      if (!d.on) continue;
      d.t += dt;
      d.next -= dt;
      if (d.t < 1.5 && d.next <= 0) {
        d.next = 0.16 + Math.random() * 0.1;
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * d.r * 0.8;
        const bx = d.x + Math.cos(a) * r;
        const by = d.y - 1 + Math.sin(a) * r * 0.6;
        const kv = killVfx({ juice: d.hex, radius: d.r, overkill: 0, crit: false });
        this.fx.sprite(kv.id, bx, by, { layer: Layer.Over });
        for (const b of kv.bits.slice(0, 3)) this.fx.spray(b.id, Math.round(b.n * 0.5 * this.amount), bx, by, 1.2, { stain: b.id.includes('/drop') ? d.hex : '' });
        onBurst(0.25, 0);
      }
      if (d.t >= 1.5 && !d.final) {
        d.final = true;
        const kv = killVfx({ juice: d.hex, radius: d.r, overkill: 2, crit: true });
        this.fx.sprite(kv.id, d.x, d.y, { layer: Layer.Over });
        this.fx.sprite(`vfx/nova/plain/splat/r${Math.min(176, Math.round(d.r * 8 * 2.4 / 8) * 8)}`, d.x, d.y, { layer: Layer.Floor, add: true });
        for (const b of kv.bits) this.fx.spray(b.id, Math.round(b.n * 1.6 * this.amount), d.x, d.y, 1.8, { stain: b.id.includes('/drop') ? d.hex : '' });
        for (let i = 0; i < 3; i++) this.stain(kv.stain, d.x + (Math.random() - 0.5) * d.r, d.y + (Math.random() - 0.5) * d.r * 0.6, 1);
        this.gore(d.def, d.x, d.y, Math.random() * Math.PI * 2, 2, true, d.hex);
        this.gore(d.def, d.x, d.y, Math.random() * Math.PI * 2, 1.6, false, d.hex);
        this.cam.hold({ x: d.x, y: d.y, weight: 0.7 }, 1.2);
        onBurst(1, 0.7);
      }
      if (d.t > 2.4) d.on = false;
    }
    for (let i = this.deaths.length - 1; i >= 0; i--) if (!this.deaths[i].on) this.deaths.splice(i, 1);
  }
}
