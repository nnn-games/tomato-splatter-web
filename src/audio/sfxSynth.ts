// 효과음 합성기. 층(음·잡음·공명·알갱이·현)을 섞은 레시피를 표본으로 만든다. DOM 없음.
import { Env, MUSIC_RATE, Reverb, SFX_RATE, Svf, TAU, blep, colorNoise, dcBlock, fadeEdges, fsin, noiseGen, normalize, pathAt, type FilterKind, type NoiseColor } from './dsp';

export type Path = number | readonly number[];
interface Base {
  /** 시작 시각 */
  at?: number;
  /** 크기 */
  g?: number;
  /** 올라감·유지·감쇠 초 */
  a?: number;
  h?: number;
  d: number;
  /** 감쇠 곡률 */
  c?: number;
}
export interface ToneLayer extends Base {
  k: 't';
  w: 'sin' | 'tri' | 'sq' | 'saw' | 'p25' | 'p12';
  f: Path;
  /** [초당 횟수, 반음 폭] */
  vib?: readonly [number, number];
  trem?: readonly [number, number];
  /** [주파수 비, 깊이, 끝 깊이] */
  fm?: readonly [number, number, number];
  /** 반음 계단과 한 칸 길이. 칸마다 봉투를 다시 연다 */
  seq?: readonly number[];
  step?: number;
  /** 두 번째 음의 어긋남(센트) */
  det?: number;
  lp?: Path;
}
export interface NoiseLayer extends Base { k: 'n'; col?: NoiseColor; ft?: FilterKind; f: Path; q?: number; trem?: readonly [number, number] }
/** 쇠·유리·나무의 고유 진동 */
export interface ModalLayer extends Base { k: 'm'; f: number; r: readonly number[]; /** 높은 진동이 더 빨리 죽는 정도 */ damp?: number; bend?: number }
/** 짧은 알갱이 여러 개: 물방울, 씨앗, 불티, 얼음 조각 */
export interface GrainLayer { k: 'g'; at?: number; g?: number; n: number; over: number; f: readonly [number, number]; gd: readonly [number, number]; bend?: number; kind?: 'sin' | 'noise' | 'click' | 'tri'; shape?: 'front' | 'even' | 'rise' }
export interface PluckLayer extends Base { k: 'p'; f: number; bright?: number }
export type Layer = ToneLayer | NoiseLayer | ModalLayer | GrainLayer | PluckLayer;

export interface Recipe {
  l: readonly Layer[];
  drive?: number;
  /** 표본을 묶는 길이(거친 8비트 질감) */
  crush?: number;
  lp?: number;
  hp?: number;
  /** [섞는 비율, 잔향 길이] */
  rev?: readonly [number, number];
}

export function recipeSeconds(r: Recipe): number {
  let end = 0;
  for (const l of r.l) {
    const at = l.at ?? 0;
    if (l.k === 'g') end = Math.max(end, at + l.over + l.gd[1]);
    else if (l.k === 't' && l.seq) end = Math.max(end, at + (l.seq.length - 1) * (l.step ?? 0.08) + (l.a ?? 0.002) + (l.h ?? 0) + l.d);
    else end = Math.max(end, at + (l.a ?? 0.002) + (l.h ?? 0) + l.d);
  }
  return end + (r.rev ? r.rev[1] * 0.75 : 0.01);
}

function osc(w: ToneLayer['w'], ph: number, d: number): number {
  if (w === 'sin') return fsin(ph);
  if (w === 'tri') return 4 * Math.abs(ph - 0.5) - 1;
  if (w === 'saw') return 2 * ph - 1 - blep(ph, d);
  const duty = w === 'sq' ? 0.5 : w === 'p25' ? 0.25 : 0.125;
  const q = ph >= duty ? ph - duty : ph + 1 - duty;
  return (ph < duty ? 1 : -1) + blep(ph, d) - blep(q, d) - (2 * duty - 1);
}

/** 층 안에서 이만큼 표본마다 쉰다(소리 엔진이 유휴 시간에 나눠 만든다) */
const STEP_SAMPLES = 4096;

function* addTone(out: Float32Array, l: ToneLayer, rate: number, seed: number): Generator<void, void, void> {
  const seq = l.seq ?? [0];
  const step = l.step ?? 0.08;
  const a = l.a ?? 0.002;
  const h = l.h ?? 0;
  const c = l.c ?? 4;
  const g = (l.g ?? 1) * 0.5;
  const total = a + h + l.d;
  const jitter = noiseGen(seed);
  const det = l.det ? Math.pow(2, l.det / 1200) : 0;
  for (let s = 0; s < seq.length; s++) {
    const start = Math.floor(((l.at ?? 0) + s * step) * rate);
    const n = Math.floor(total * rate);
    const mul = Math.pow(2, seq[s] / 12);
    const svf = l.lp !== undefined ? new Svf('lp', rate) : null;
    let p = l.w === 'tri' ? 0.25 : 0;
    let p2 = (jitter() + 1) * 0.499;
    let fmP = 0;
    let freq = 0;
    const env = new Env(rate, a, h, l.d, c);
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / rate;
      const x = t / total;
      if ((i & 7) === 0) {
        freq = pathAt(l.f, x) * mul;
        if (l.vib) freq *= Math.pow(2, (Math.sin(TAU * l.vib[0] * t) * l.vib[1]) / 12);
        if (svf && l.lp !== undefined) svf.set(pathAt(l.lp, x), 0.8);
      }
      let dt = freq / rate;
      if (l.fm) {
        fmP += dt * l.fm[0];
        const depth = l.fm[1] + (l.fm[2] - l.fm[1]) * x;
        dt *= 1 + fsin(fmP) * depth * l.fm[0];
      }
      p += dt;
      p -= Math.floor(p);
      const ad = Math.min(0.49, Math.abs(dt));
      let v = osc(l.w, p, ad);
      if (det) {
        p2 += dt * det;
        p2 -= Math.floor(p2);
        v = (v + osc(l.w, p2, ad)) * 0.6;
      }
      if (svf) v = svf.run(v);
      if (l.trem) v *= 1 - l.trem[1] * (0.5 + 0.5 * fsin(l.trem[0] * t));
      out[start + i] += v * env.next() * g;
      if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
    }
  }
}

function* addNoise(out: Float32Array, l: NoiseLayer, rate: number, seed: number): Generator<void, void, void> {
  const n = colorNoise(l.col ?? 'w', seed);
  const svf = new Svf(l.ft ?? 'bp', rate);
  const a = l.a ?? 0.002;
  const h = l.h ?? 0;
  const total = a + h + l.d;
  const start = Math.floor((l.at ?? 0) * rate);
  const len = Math.floor(total * rate);
  const q = l.q ?? 0.9;
  const env = new Env(rate, a, h, l.d, l.c ?? 4);
  const g = (l.g ?? 1) * (l.ft === 'lp' || l.ft === 'hp' ? 0.7 : 0.9 + q * 0.35);
  for (let i = 0; i < len && start + i < out.length; i++) {
    const t = i / rate;
    if ((i & 15) === 0) svf.set(pathAt(l.f, t / total), q);
    let v = svf.run(n()) * env.next();
    if (l.trem) v *= 1 - l.trem[1] * (0.5 + 0.5 * fsin(l.trem[0] * t));
    out[start + i] += v * g;
    if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
  }
}

function* addModal(out: Float32Array, l: ModalLayer, rate: number): Generator<void, void, void> {
  const start = Math.floor((l.at ?? 0) * rate);
  const a = l.a ?? 0.001;
  const damp = l.damp ?? 0.5;
  for (let m = 0; m < l.r.length; m++) {
    const f = l.f * l.r[m];
    if (f > rate * 0.45) continue;
    const d = l.d / (1 + damp * m);
    const len = Math.floor((a + (l.h ?? 0) + d) * rate);
    const amp = ((l.g ?? 1) * 0.5) / (1 + m * 0.55);
    let p = m * 0.37;
    let bend = l.bend ?? 0;
    const bendK = Math.exp(-18 / rate);
    const env = new Env(rate, a, l.h ?? 0, d, l.c ?? 5);
    for (let i = 0; i < len && start + i < out.length; i++) {
      p += (f * (1 + bend)) / rate;
      bend *= bendK;
      out[start + i] += fsin(p) * env.next() * amp;
      if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
    }
  }
}

function* addGrains(out: Float32Array, l: GrainLayer, rate: number, seed: number): Generator<void, void, void> {
  const rnd = noiseGen(seed);
  const u = (): number => (rnd() + 1) * 0.5;
  for (let i = 0; i < l.n; i++) {
    const r = u();
    const x = l.shape === 'front' ? r * r : l.shape === 'rise' ? Math.sqrt(r) : (i + r * 0.8) / l.n;
    const at = (l.at ?? 0) + x * l.over;
    const d = l.gd[0] + (l.gd[1] - l.gd[0]) * u();
    const f = l.f[0] * Math.pow(l.f[1] / l.f[0], u());
    const fade = l.shape === 'rise' ? 0.4 + 0.6 * x : l.shape === 'front' ? 1 - 0.6 * x : 1;
    const g = (l.g ?? 1) * 0.5 * (0.4 + 0.6 * u()) * fade;
    const start = Math.floor(at * rate);
    const len = Math.floor(d * rate);
    const svf = l.kind === 'noise' ? new Svf('bp', rate) : null;
    if (svf) svf.set(f, 2.2);
    let p = 0;
    for (let j = 0; j < len && start + j < out.length; j++) {
      const y = j / len;
      const e = Math.min(1, j / (rate * 0.0015)) * (1 - y) * (1 - y);
      let v: number;
      if (svf) v = svf.run(rnd()) * 2;
      else {
        p += (f * Math.pow(l.bend ?? 1, y)) / rate;
        const ph = p - Math.floor(p);
        if (l.kind === 'tri') v = 4 * Math.abs(ph - 0.5) - 1;
        else if (l.kind === 'click') v = Math.sin(TAU * p) * Math.exp(-y * 8) * 1.6;
        else v = Math.sin(TAU * p);
      }
      out[start + j] += v * e * g;
    }
    if (len > STEP_SAMPLES) yield;
  }
}

/** 현을 뜯는 소리(되먹임 지연) */
export function pluckInto(out: Float32Array, start: number, f: number, len: number, bright: number, decay: number, gain: number, rate: number, seed: number): void {
  // 평균 필터 지연(약 0.5-bright*0.3 표본)을 뺀 나머지를 분수 지연으로 맞춘다.
  const filterDelay = 0.5 - bright * 0.3;
  const period = rate / f - filterDelay;
  const size = Math.max(2, Math.floor(period - 0.3));
  const frac = period - size;
  const line = new Float32Array(size);
  const n = noiseGen(seed);
  let low = 0;
  let mean = 0;
  for (let i = 0; i < size; i++) {
    low += (n() - low) * (0.15 + 0.85 * bright);
    line[i] = low;
    mean += low;
  }
  mean /= size;
  for (let i = 0; i < size; i++) line[i] -= mean;
  const loss = Math.pow(0.001, 1 / (f * decay));
  let at = 0;
  let prev = 0;
  let ap = 0;
  let apX = 0;
  const coef = (1 - frac) / (1 + frac);
  for (let i = 0; i < len && start + i < out.length; i++) {
    const y = line[at];
    const avg = (y * (1 - filterDelay) + prev * filterDelay) * loss;
    prev = y;
    const z = coef * (avg - ap) + apX;
    apX = avg;
    ap = z;
    line[at] = z;
    at = at + 1 >= size ? 0 : at + 1;
    const fade = Math.min(1, (len - i) / (rate * 0.02)) * Math.min(1, i / 24);
    out[start + i] += y * gain * fade;
  }
}

/** 긴 소리는 낮은 표본율로 만들어 시간과 메모리를 아낀다 */
export const recipeRate = (r: Recipe): number => (recipeSeconds(r) > 1.2 ? MUSIC_RATE : SFX_RATE);

/** 레시피를 층마다 쉬어 가며 만든다. 화면이 도는 중에 조금씩 진행할 때 쓴다 */
export function* renderRecipeSteps(r: Recipe, seed: number, rate: number): Generator<void, Float32Array, void> {
  const out = new Float32Array(Math.ceil(recipeSeconds(r) * rate));
  for (let i = 0; i < r.l.length; i++) {
    const l = r.l[i];
    const s = (Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0;
    if (l.k === 't') yield* addTone(out, l, rate, s);
    else if (l.k === 'n') yield* addNoise(out, l, rate, s);
    else if (l.k === 'm') yield* addModal(out, l, rate);
    else if (l.k === 'g') yield* addGrains(out, l, rate, s);
    else pluckInto(out, Math.floor((l.at ?? 0) * rate), l.f, Math.floor(l.d * rate), l.bright ?? 0.5, l.d * 0.9, (l.g ?? 1) * 0.6, rate, s);
    yield;
  }
  if (r.drive) for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * r.drive);
  if (r.crush && r.crush > 1) for (let i = 0; i < out.length; i++) out[i] = out[i - (i % r.crush)];
  yield;
  if (r.lp) {
    const f = new Svf('lp', rate);
    f.set(r.lp, 0.7);
    for (let i = 0; i < out.length; i++) out[i] = f.run(out[i]);
  }
  if (r.hp) {
    const f = new Svf('hp', rate);
    f.set(r.hp, 0.7);
    for (let i = 0; i < out.length; i++) out[i] = f.run(out[i]);
  }
  yield;
  if (r.rev) {
    const rv = new Reverb(rate, r.rev[1], 0.35, 7);
    const wet = r.rev[0] * 2.2;
    for (let i = 0; i < out.length; i++) out[i] += rv.run(out[i]) * wet;
  }
  yield;
  dcBlock(out, rate);
  fadeEdges(out, rate, 0.0006, Math.min(0.03, out.length / rate / 4));
  normalize(out, rate, 0.24);
  return out;
}

/** 레시피를 소리로 만든다. 결과는 크기가 맞춰져 있고 시작·끝이 0이다 */
export function renderRecipe(r: Recipe, seed: number, rate = SFX_RATE): Float32Array {
  const steps = renderRecipeSteps(r, seed, rate);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}
