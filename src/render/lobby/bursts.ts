// 허수아비를 칠 때 튀는 과즙·씨·짚 조각과 바닥 얼룩. 배열을 미리 잡아 두고 다시 쓴다(프레임마다 할당하지 않는다).

export const BIT_DROP = 0, BIT_SEED = 1, BIT_STRAW = 2, BIT_PULP = 3;
export const BIT_KINDS = 4;
/** 종류별 중력(픽셀/초², 높이 방향), 끌림, 바닥에서 튀는 정도 */
const GRAVITY = [560, 600, 240, 520] as const;
const DRAG = [0.7, 0.5, 2.4, 0.8] as const;
const BOUNCE = [0, 0.35, 0.2, 0] as const;

/** 조각. 위치는 세계 픽셀, z는 바닥에서의 높이 */
export class Bursts {
  readonly cap: number;
  n = 0;
  readonly x: Float32Array; readonly y: Float32Array; readonly z: Float32Array;
  readonly vx: Float32Array; readonly vy: Float32Array; readonly vz: Float32Array;
  readonly age: Float32Array; readonly life: Float32Array; readonly seed: Float32Array;
  readonly kind: Uint8Array;
  /** 이번 단계에 바닥에 떨어진 과즙(얼룩·튐 자리)과 그 종류(BIT_DROP·BIT_PULP) */
  readonly landX: Float32Array; readonly landY: Float32Array; readonly landK: Uint8Array;
  landed = 0;
  private cursor = 0;

  constructor(cap = 240) {
    this.cap = cap;
    const f = (): Float32Array => new Float32Array(cap);
    this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.vz = f(); this.age = f(); this.life = f(); this.seed = f();
    this.kind = new Uint8Array(cap);
    this.landX = new Float32Array(32); this.landY = new Float32Array(32); this.landK = new Uint8Array(32);
  }
  /** 가득 차면 가장 오래 산 칸을 덮는다 */
  spawn(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, seed: number): void {
    let i: number;
    if (this.n < this.cap) i = this.n++;
    else { i = this.cursor; this.cursor = (this.cursor + 1) % this.cap; }
    this.kind[i] = kind; this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.age[i] = 0; this.life[i] = life; this.seed[i] = seed;
  }
  update(dt: number, wind: number): void {
    this.landed = 0;
    for (let i = 0; i < this.n; ) {
      const k = this.kind[i];
      this.age[i] += dt;
      const drag = Math.max(0, 1 - DRAG[k] * dt);
      this.vx[i] = this.vx[i] * drag + (k === BIT_STRAW ? wind * 8 * dt : 0);
      this.vy[i] *= drag;
      this.vz[i] -= GRAVITY[k] * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      let dead = this.age[i] >= this.life[i];
      if (this.z[i] <= 0) {
        this.z[i] = 0;
        if (BOUNCE[k] > 0 && this.vz[i] < -40) { this.vz[i] *= -BOUNCE[k]; this.vx[i] *= 0.5; this.vy[i] *= 0.5; }
        else if (k === BIT_DROP || k === BIT_PULP) {
          if (this.landed < this.landX.length) { this.landX[this.landed] = this.x[i]; this.landY[this.landed] = this.y[i]; this.landK[this.landed] = k; this.landed++; }
          dead = true;
        } else { this.vx[i] = 0; this.vy[i] = 0; this.vz[i] = 0; }
      }
      if (dead) this.remove(i);
      else i++;
    }
  }
  private remove(i: number): void {
    const j = --this.n;
    if (i !== j) {
      this.kind[i] = this.kind[j]; this.x[i] = this.x[j]; this.y[i] = this.y[j]; this.z[i] = this.z[j]; this.vx[i] = this.vx[j]; this.vy[i] = this.vy[j]; this.vz[i] = this.vz[j]; this.age[i] = this.age[j]; this.life[i] = this.life[j]; this.seed[i] = this.seed[j];
    }
    if (this.cursor > this.n) this.cursor = 0;
  }
}

/**
 * 바닥 얼룩: 링 버퍼. 전장의 과육 자국(render/decals.ts 'mark')과 같은 규칙이다.
 * 상한 14개, 1.6초: 처음 8분의 1은 선명하고, 다음 8분의 3 동안 바닥 색에 섞여 마르고, 뒤 절반 동안 옅어져 사라진다.
 */
export const STAIN_CAP = 14, STAIN_LIFE = 1.6;
export class Stains {
  readonly x: Float32Array; readonly y: Float32Array; readonly age: Float32Array; readonly variant: Uint8Array;
  n = 0;
  private head = 0;
  constructor(readonly cap = STAIN_CAP, readonly lifeSec = STAIN_LIFE) {
    this.x = new Float32Array(cap); this.y = new Float32Array(cap); this.age = new Float32Array(cap); this.variant = new Uint8Array(cap);
  }
  add(x: number, y: number, variant: number): void {
    const i = this.head;
    this.head = (this.head + 1) % this.cap;
    if (this.n < this.cap) this.n++;
    this.x[i] = x; this.y[i] = y; this.age[i] = 0; this.variant[i] = variant;
  }
  update(dt: number): void { for (let i = 0; i < this.n; i++) this.age[i] += dt; }
  /** 0~1. 뒤 절반 동안 옅어진다 */
  alpha(i: number): number { const u = this.age[i] / this.lifeSec; return u >= 1 ? 0 : u < 0.5 ? 1 : (1 - u) / 0.5; }
  /** 0~1. 바닥 색에 섞인 정도(0 선명, 1 마름) */
  dry(i: number): number { const u = this.age[i] / this.lifeSec; return u <= 0.125 ? 0 : u >= 0.5 ? 1 : (u - 0.125) / 0.375; }
}

/** 0~1 해시. 조각마다 다른 모양과 박자를 고른다 */
export const hash01 = (n: number): number => {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

/** 허수아비 한 번 맞음: from 쪽에서 맞아 반대쪽으로 튄다. amount는 설정의 과즙 양(0~2) */
export function splashDummy(b: Bursts, x: number, y: number, fromAngle: number, amount: number, salt: number): void {
  if (amount <= 0) return;
  const drops = Math.round(7 * amount), seeds = Math.round(2 * amount), straw = Math.round(4 * amount), pulp = amount >= 0.5 ? 1 : 0;
  let s = salt * 131;
  const r = (): number => hash01(s++);
  for (let i = 0; i < drops + seeds + straw + pulp; i++) {
    const kind = i < drops ? BIT_DROP : i < drops + seeds ? BIT_SEED : i < drops + seeds + straw ? BIT_STRAW : BIT_PULP;
    // 과즙은 맞은 반대쪽으로 멀리, 짚은 넓게 흩날린다
    const a = fromAngle + (r() - 0.5) * (kind === BIT_STRAW ? 2.8 : 1.3), sp = kind === BIT_STRAW ? 30 + r() * 50 : 90 + r() * 110;
    b.spawn(kind, x + (r() - 0.5) * 6, y + (r() - 0.5) * 3, 28 + r() * 12, Math.cos(a) * sp, Math.sin(a) * sp * 0.6, 30 + r() * 90, kind === BIT_STRAW ? 2.2 + r() : 1.4 + r() * 0.5, r());
  }
}
