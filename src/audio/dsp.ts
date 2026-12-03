// 브라우저 없이 도는 신호 처리 도구: 잡음, 파형표, 필터, 잔향, 정규화, 신호 검사.

export const TAU = Math.PI * 2;
export const SFX_RATE = 44100;
export const MUSIC_RATE = 32000;

/** 소리용 빠른 잡음원(-1~1). 같은 시드면 같은 소리 */
export function noiseGen(seed: number): () => number {
  let s = seed >>> 0 || 0x1f123bb5;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2147483648 - 1;
  };
}

export type NoiseColor = 'w' | 'p' | 'b' | 'm';
/** w 흰, p 분홍, b 갈색, m 금속(짧은 주기 레지스터) */
export function colorNoise(color: NoiseColor, seed: number): () => number {
  const n = noiseGen(seed);
  if (color === 'w') return n;
  if (color === 'p') {
    let a = 0;
    let b = 0;
    let c = 0;
    return () => {
      const w = n();
      a = 0.99765 * a + w * 0.099046;
      b = 0.963 * b + w * 0.2965164;
      c = 0.57 * c + w * 1.0526913;
      return (a + b + c + w * 0.1848) * 0.3;
    };
  }
  if (color === 'b') {
    let a = 0;
    return () => (a = a * 0.985 + n() * 0.12);
  }
  let reg = (seed | 1) & 0x7fff;
  let hold = 0;
  let out = 1;
  return () => {
    if (hold-- <= 0) {
      hold = 3;
      const bit = (reg ^ (reg >> 6)) & 1;
      reg = (reg >> 1) | (bit << 14);
      out = reg & 1 ? 1 : -1;
    }
    return out * 0.7;
  };
}

/* ── 파형표 ── */

export type Wave = 'sin' | 'tri' | 'saw' | 'sq' | 'p25' | 'p12' | 'organ' | 'reed' | 'choir' | 'glass' | 'hollow';
const TABLE = 1024;
const tables = new Map<string, Float32Array>();
const ORGAN = [0, 1, 0.75, 0.45, 0.5, 0.12, 0.25, 0.05, 0.3, 0, 0.08, 0, 0.14, 0, 0, 0, 0.1];

function harmonic(wave: Wave, h: number, f0: number): number {
  switch (wave) {
    case 'sin':
      return h === 1 ? 1 : 0;
    case 'tri':
      return h % 2 ? (h % 4 === 1 ? 1 : -1) / (h * h) : 0;
    case 'saw':
      return 1 / h;
    case 'sq':
      return h % 2 ? 1 / h : 0;
    case 'p25':
      return Math.sin(Math.PI * h * 0.25) / h;
    case 'p12':
      return Math.sin(Math.PI * h * 0.125) / h;
    case 'organ':
      return ORGAN[h] ?? 0;
    case 'reed':
      return ((h % 2 ? 1 : 0.28) / Math.pow(h, 0.8)) * Math.exp(-((h - 4) ** 2) / 60);
    case 'hollow':
      return h % 2 ? 1 / (h * Math.sqrt(h)) : 0.06 / h;
    case 'glass':
      return h === 1 ? 1 : h === 3 ? 0.28 : h === 4 ? 0.16 : h === 7 ? 0.08 : h === 10 ? 0.05 : 0;
    case 'choir': {
      // 모음 공명대. 절대 주파수에 묶여 음높이가 바뀌어도 목소리처럼 들린다.
      const f = h * f0;
      const bump = (c: number, w: number, g: number): number => g * Math.exp(-(((f - c) / w) ** 2));
      return (bump(650, 180, 1) + bump(1080, 220, 0.6) + bump(2650, 380, 0.16) + 0.05) / Math.pow(h, 0.55);
    }
  }
}

/** 대역을 제한한 한 주기 파형표 */
export function waveTable(wave: Wave, freq: number, rate: number): Float32Array {
  const max = wave === 'sin' ? 1 : Math.max(1, Math.min(wave === 'choir' ? 28 : 40, Math.floor((rate * 0.45) / freq)));
  const key = wave === 'choir' ? `choir/${Math.round(12 * Math.log2(freq / 55))}/${rate}` : `${wave}/${max}`;
  const found = tables.get(key);
  if (found) return found;
  const t = new Float32Array(TABLE + 1);
  for (let h = 1; h <= max; h++) {
    const a = harmonic(wave, h, freq);
    if (a === 0) continue;
    const w = (TAU * h) / TABLE;
    const phase = wave === 'choir' ? h * h * 0.7 : 0;
    for (let i = 0; i < TABLE; i++) t[i] += a * Math.sin(w * i + phase);
  }
  let peak = 0;
  for (let i = 0; i < TABLE; i++) peak = Math.max(peak, Math.abs(t[i]));
  for (let i = 0; i < TABLE; i++) t[i] /= peak || 1;
  t[TABLE] = t[0];
  tables.set(key, t);
  return t;
}
export function readTable(t: Float32Array, phase: number): number {
  const p = (phase - Math.floor(phase)) * TABLE;
  const i = p | 0;
  const f = p - i;
  return t[i] + (t[i + 1] - t[i]) * f;
}

/** 대역 제한 근사(polyBLEP). 주파수가 크게 미끄러지는 효과음에 쓴다 */
export function blep(p: number, dt: number): number {
  if (p < dt) {
    const x = p / dt;
    return x + x - x * x - 1;
  }
  if (p > 1 - dt) {
    const x = (p - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/* ── 필터 ── */

export type FilterKind = 'lp' | 'bp' | 'hp';
/** 상태 변수 필터(TPT). 차단 주파수를 움직여도 안정하다 */
export class Svf {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private k = 1;
  constructor(
    private readonly kind: FilterKind,
    private readonly rate: number,
  ) {}
  set(freq: number, q: number): void {
    const f = Math.max(12, Math.min(this.rate * 0.46, freq));
    const g = Math.tan((Math.PI * f) / this.rate);
    this.k = 1 / Math.max(0.3, q);
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  run(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    if (this.kind === 'lp') return v2;
    if (this.kind === 'bp') return v1 * this.k;
    return x - this.k * v1 - v2;
  }
}

/** 구간마다 지수로 잇는 경로값. points가 하나면 상수 */
export function pathAt(points: number | readonly number[], x: number): number {
  if (typeof points === 'number') return points;
  const n = points.length - 1;
  if (n <= 0) return points[0];
  const p = Math.min(0.999999, Math.max(0, x)) * n;
  const i = p | 0;
  return points[i] * Math.pow(points[i + 1] / points[i], p - i);
}

/** 올라감-유지-지수 감쇠. 끝에서 정확히 0 */
export function envAt(t: number, a: number, h: number, d: number, c: number): number {
  if (t < 0) return 0;
  if (t < a) return t / a;
  const u = t - a - h;
  if (u <= 0) return 1;
  if (u >= d) return 0;
  const e = Math.exp(-c);
  return (Math.exp((-c * u) / d) - e) / (1 - e);
}

/** 빠른 사인(1 = 한 주기) */
const SIN_N = 4096;
const SIN = new Float32Array(SIN_N + 1);
for (let i = 0; i <= SIN_N; i++) SIN[i] = Math.sin((TAU * i) / SIN_N);
export function fsin(phase: number): number {
  const p = (phase - Math.floor(phase)) * SIN_N;
  const i = p | 0;
  return SIN[i] + (SIN[i + 1] - SIN[i]) * (p - i);
}
/** envAt과 같은 모양을 표본마다 이어 계산한다 */
export class Env {
  private i = 0;
  private x = 1;
  private readonly na: number;
  private readonly nh: number;
  private readonly nd: number;
  private readonly k: number;
  private readonly e: number;
  constructor(rate: number, a: number, h: number, d: number, c: number) {
    this.na = Math.max(1, a * rate);
    this.nh = this.na + h * rate;
    this.nd = this.nh + d * rate;
    this.k = Math.exp(-c / Math.max(1, d * rate));
    this.e = Math.exp(-c);
  }
  next(): number {
    const i = this.i++;
    if (i < this.na) return i / this.na;
    if (i < this.nh) return 1;
    if (i >= this.nd) return 0;
    this.x *= this.k;
    return this.x > this.e ? (this.x - this.e) / (1 - this.e) : 0;
  }
}

/* ── 잔향(병렬 빗 + 직렬 전역통과). 브라우저 합성곱 임펄스와 검사용 믹스가 함께 쓴다 ── */

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491];
const ALLPASS = [556, 441, 341];
export class Reverb {
  private bufs: Float32Array[] = [];
  private idx: number[] = [];
  private filt: number[] = [];
  private aps: Float32Array[] = [];
  private apIdx: number[] = [];
  private readonly fb: number[] = [];
  constructor(
    rate: number,
    seconds: number,
    private readonly damp: number,
    spread: number,
  ) {
    for (const c of COMBS) {
      const len = Math.round(((c + spread) * rate) / 44100);
      this.bufs.push(new Float32Array(len));
      this.idx.push(0);
      this.filt.push(0);
      this.fb.push(Math.pow(0.001, len / rate / seconds));
    }
    for (const a of ALLPASS) {
      this.aps.push(new Float32Array(Math.round(((a + spread) * rate) / 44100)));
      this.apIdx.push(0);
    }
  }
  run(x: number): number {
    let out = 0;
    const input = x * 0.12;
    for (let i = 0; i < this.bufs.length; i++) {
      const b = this.bufs[i];
      const at = this.idx[i];
      const y = b[at];
      this.filt[i] = y * (1 - this.damp) + this.filt[i] * this.damp;
      b[at] = input + this.filt[i] * this.fb[i];
      this.idx[i] = at + 1 >= b.length ? 0 : at + 1;
      out += y;
    }
    for (let i = 0; i < this.aps.length; i++) {
      const b = this.aps[i];
      const at = this.apIdx[i];
      const y = b[at];
      b[at] = out + y * 0.5;
      out = y - out * 0.5;
      this.apIdx[i] = at + 1 >= b.length ? 0 : at + 1;
    }
    return out;
  }
}
/** 잔향 임펄스를 조금씩 만든다 */
export function* reverbImpulseSteps(rate: number, seconds: number, damp: number): Generator<void, [Float32Array, Float32Array], void> {
  const n = Math.floor(rate * seconds);
  const out: [Float32Array, Float32Array] = [new Float32Array(n), new Float32Array(n)];
  for (let ch = 0; ch < 2; ch++) {
    const r = new Reverb(rate, seconds, damp, ch * 23);
    // 저역이 뭉치지 않게 아주 낮은 성분을 걷어 낸다.
    const hp = new Svf('hp', rate);
    hp.set(140, 0.7);
    for (let i = 0; i < n; i++) {
      out[ch][i] = hp.run(r.run(i === 0 ? 1 : 0)) * Math.min(1, ((n - i) / n) * 4);
      if (i % 6000 === 5999) yield;
    }
  }
  return out;
}

/* ── 다듬기와 검사 ── */

/** 직류 제거(아주 낮은 고역통과) */
export function dcBlock(buf: Float32Array, rate: number, freq = 18): void {
  const r = 1 - (TAU * freq) / rate;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < buf.length; i++) {
    const x = buf[i];
    y1 = x - x1 + r * y1;
    x1 = x;
    buf[i] = y1;
  }
}
export function fadeEdges(buf: Float32Array, rate: number, inSec: number, outSec: number): void {
  const a = Math.min(buf.length, Math.floor(inSec * rate));
  const b = Math.min(buf.length, Math.floor(outSec * rate));
  for (let i = 0; i < a; i++) buf[i] *= i / a;
  for (let i = 0; i < b; i++) buf[buf.length - 1 - i] *= i / b;
}
/** 귀에 들리는 크기 근사: 저역을 덜어 낸 뒤 50ms 창의 최대 실효값 */
export function loudness(buf: Float32Array, rate: number): number {
  const win = Math.max(32, Math.floor(rate * 0.05));
  const hop = win >> 1;
  const k = Math.exp((-TAU * 220) / rate);
  let low = 0;
  const w = new Float32Array(buf.length);
  for (let i = 0; i < buf.length; i++) {
    low = low * k + buf[i] * (1 - k);
    w[i] = buf[i] - low * 0.72;
  }
  let best = 0;
  for (let s = 0; s < w.length; s += hop) {
    let sum = 0;
    const end = Math.min(w.length, s + win);
    for (let i = s; i < end; i++) sum += w[i] * w[i];
    best = Math.max(best, sum / win);
  }
  return Math.sqrt(best);
}
export function normalize(buf: Float32Array, rate: number, target: number, ceiling = 0.92): void {
  let peak = 0;
  for (let i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i]));
  if (peak < 1e-9) return;
  const g = Math.min(target / Math.max(1e-9, loudness(buf, rate)), ceiling / peak);
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
}

export interface SignalStats { peak: number; rms: number; dc: number; clipped: number; nan: number; seconds: number; loud: number; tail: number; head: number; centroid: number }
export function analyze(buf: Float32Array, rate: number): SignalStats {
  let peak = 0;
  let sum = 0;
  let sq = 0;
  let clipped = 0;
  let nan = 0;
  let diff = 0;
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i];
    if (!Number.isFinite(v)) {
      nan++;
      continue;
    }
    const a = Math.abs(v);
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
    sum += v;
    sq += v * v;
    if (i > 0) diff += (v - buf[i - 1]) ** 2;
  }
  const n = Math.max(1, buf.length);
  const head = Math.abs(buf[0] ?? 0);
  const tail = Math.abs(buf[buf.length - 1] ?? 0);
  const centroid = sq > 0 ? (Math.sqrt(diff / sq) * rate) / TAU : 0;
  return { peak, rms: Math.sqrt(sq / n), dc: sum / n, clipped, nan, seconds: buf.length / rate, loud: loudness(buf, rate), head, tail, centroid };
}

export const midiHz = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
