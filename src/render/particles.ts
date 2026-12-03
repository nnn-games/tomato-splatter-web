// 입자: 과즙 방울·씨앗·과육·조각·불꽃·먼지. 미리 만든 칸을 돌려 쓰고(할당 없음) 땅에 닿으면 튀거나 얼룩을 남긴다. 좌표는 스터드, 높이 z도 스터드.
import type { Sprite } from '@/core/contracts';

export const PARTICLE_CAP = 600;

export type FrameMode = 'life' | 'spin' | 'pick' | 'loop';

export interface Particle {
  on: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** 중력(스터드/초²), 감쇠(초당), 튀는 비율 */
  g: number; drag: number; bounce: number;
  age: number; life: number;
  sprite: Sprite | null; mode: FrameMode; fps: number; frame: number; flip: boolean;
  /** 그림이 없으면 이 색의 네모(크기 px) */
  color: string; size: number;
  /** 가산 합성 */
  add: boolean;
  /** 끝으로 갈수록 옅어지는 구간(수명 비율) */
  fade: number;
  /** 땅에 처음 닿을 때 남길 얼룩 색(없으면 '') */
  stain: string; stainSize: number;
  /** 바람에 날리는 정도 0~1 */
  windy: number;
  rest: boolean;
  /** 바닥에 붙어 그리는가(땅에 닿은 뒤 엔티티 아래) */
  flat: boolean;
}

export type ParticleInit = Partial<Omit<Particle, 'on' | 'age' | 'rest'>> & { x: number; y: number };

const blank = (): Particle => ({
  on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, bounce: 0, age: 0, life: 1, sprite: null, mode: 'life', fps: 10, frame: 0, flip: false,
  color: '#ffffff', size: 1, add: false, fade: 0.3, stain: '', stainSize: 0, windy: 0, rest: false, flat: false,
});

export type LandFn = (p: Particle) => void;

export class Particles {
  readonly list: Particle[] = [];
  private ring = 0;
  /** 살아 있는 수 */
  count = 0;
  /** 쓰는 칸 상한(설정의 입자량) */
  cap = PARTICLE_CAP;
  constructor(size = PARTICLE_CAP) {
    for (let i = 0; i < size; i++) this.list.push(blank());
  }
  clear(): void {
    for (const p of this.list) p.on = false;
    this.count = 0;
  }
  /** 빈 칸이 없으면 가장 오래 쓴 쪽부터 덮는다 */
  spawn(init: ParticleInit): Particle | null {
    const n = Math.min(this.cap, this.list.length);
    if (n <= 0) return null;
    let p: Particle | null = null;
    for (let k = 0; k < n; k++) {
      const i = (this.ring + k) % n;
      if (!this.list[i].on) {
        p = this.list[i];
        this.ring = (i + 1) % n;
        break;
      }
    }
    if (!p) {
      p = this.list[this.ring % n];
      this.ring = (this.ring + 1) % n;
      this.count--;
    }
    p.on = true;
    p.age = 0;
    p.rest = false;
    p.x = init.x;
    p.y = init.y;
    p.z = init.z ?? 0;
    p.vx = init.vx ?? 0;
    p.vy = init.vy ?? 0;
    p.vz = init.vz ?? 0;
    p.g = init.g ?? 0;
    p.drag = init.drag ?? 0;
    p.bounce = init.bounce ?? 0;
    p.life = Math.max(0.05, init.life ?? 1);
    p.sprite = init.sprite ?? null;
    p.mode = init.mode ?? 'life';
    p.fps = init.fps ?? p.sprite?.fps ?? 10;
    p.frame = init.frame ?? (p.mode === 'pick' && p.sprite ? Math.floor(Math.random() * p.sprite.frames.length) : 0);
    p.flip = init.flip ?? false;
    p.color = init.color ?? '#ffffff';
    p.size = init.size ?? 1;
    p.add = init.add ?? false;
    p.fade = init.fade ?? 0.3;
    p.stain = init.stain ?? '';
    p.stainSize = init.stainSize ?? 0;
    p.windy = init.windy ?? 0;
    p.flat = init.flat ?? false;
    this.count++;
    return p;
  }
  /** windX·windY는 초당 스터드 */
  update(dt: number, windX: number, windY: number, land: LandFn | null): void {
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      if (!p.on) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.on = false;
        this.count--;
        continue;
      }
      if (p.rest) continue;
      const k = p.drag > 0 ? Math.exp(-p.drag * dt) : 1;
      p.vx = p.vx * k + windX * p.windy * dt * 2;
      p.vy = p.vy * k + windY * p.windy * dt * 2;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.g !== 0 || p.vz !== 0) {
        p.vz -= p.g * dt;
        p.z += p.vz * dt;
        if (p.z <= 0 && p.vz < 0) {
          p.z = 0;
          if (p.stain && land) {
            land(p);
            p.stain = '';
          }
          if (p.bounce > 0 && -p.vz > 3) {
            p.vz = -p.vz * p.bounce;
            p.vx *= 0.55;
            p.vy *= 0.55;
          } else {
            p.vz = 0;
            p.vx = 0;
            p.vy = 0;
            if (p.g > 0) {
              // 구르던 조각은 마지막 모습 그대로 눕는다
              p.frame = this.frameOf(p);
              p.rest = true;
              p.flat = true;
            }
          }
        }
      }
    }
  }
  /** 지금 보일 프레임 번호 */
  frameOf(p: Particle): number {
    const s = p.sprite;
    if (!s) return 0;
    const n = s.frames.length;
    switch (p.mode) {
      case 'pick':
        return p.frame % n;
      case 'life':
        return Math.min(n - 1, Math.floor((p.age / p.life) * n));
      case 'spin':
      case 'loop':
        return p.rest && p.mode === 'spin' ? p.frame % n : (p.frame + Math.floor(p.age * p.fps)) % n;
    }
  }
  /** 끝 무렵 옅어지는 불투명도 */
  alphaOf(p: Particle): number {
    const left = 1 - p.age / p.life;
    return p.fade > 0 && left < p.fade ? left / p.fade : 1;
  }
}
