// 음악 악기와 타악기. 음 하나를 표본으로 만든다. DOM 없음.
import { Env, MUSIC_RATE, Svf, TAU, colorNoise, dcBlock, fadeEdges, fsin, midiHz, normalize, readTable, waveTable, type Wave } from './dsp';
import { pluckInto, renderRecipeSteps, type Recipe } from './sfxSynth';

interface Osc { w: Wave; /** 센트 */ det?: number; /** 반음 */ semi?: number; g?: number }
interface HeldDef {
  kind: 'held';
  osc: readonly Osc[];
  a: number;
  /** 유지 수준까지 떨어지는 시간과 수준 */
  d?: number;
  s?: number;
  rel: number;
  /** 저역통과: 시작·끝 주파수(음 높이 배수)와 이동 시간 */
  lp?: { from: number; to: number; time: number; q?: number; max?: number };
  /** 떨림: 초당 횟수, 센트, 시작 지연 */
  vib?: readonly [number, number, number];
  breath?: number;
  drive?: number;
  /** 시작 때 음이 미끄러져 오는 센트 */
  scoop?: number;
}
interface RingDef {
  kind: 'ring';
  type: 'pluck' | 'modal' | 'fm' | 'wave';
  /** 낮은 도 기준 여운 길이(초). 높아질수록 짧아진다 */
  len: number;
  rel: number;
  bright?: number;
  ratios?: readonly number[];
  damp?: number;
  fm?: readonly [number, number, number];
  wave?: Wave;
  click?: number;
  bend?: number;
  trem?: readonly [number, number];
}
export type InstDef = (HeldDef | RingDef) & { range: readonly [number, number] };

export const INSTRUMENTS = {
  /* 칩 */
  sq50: { kind: 'held', osc: [{ w: 'sq' }], a: 0.004, d: 0.25, s: 0.7, rel: 0.06, vib: [5.5, 14, 0.18], lp: { from: 9, to: 6, time: 0.3, max: 6500 }, range: [48, 96] },
  sq25: { kind: 'held', osc: [{ w: 'p25' }, { w: 'p25', det: 5, g: 0.5 }], a: 0.004, d: 0.3, s: 0.65, rel: 0.07, vib: [5.8, 16, 0.16], lp: { from: 12, to: 7, time: 0.3, max: 7000 }, range: [48, 96] },
  sq12: { kind: 'held', osc: [{ w: 'p12' }], a: 0.003, d: 0.18, s: 0.5, rel: 0.05, vib: [6.2, 12, 0.2], lp: { from: 14, to: 8, time: 0.2, max: 8000 }, range: [48, 100] },
  chipTri: { kind: 'held', osc: [{ w: 'tri' }], a: 0.004, rel: 0.05, vib: [5, 10, 0.25], range: [24, 100] },
  sawLead: { kind: 'held', osc: [{ w: 'saw', det: -7 }, { w: 'saw', det: 7 }, { w: 'sq', semi: -12, g: 0.4 }], a: 0.008, d: 0.4, s: 0.75, rel: 0.09, lp: { from: 10, to: 5, time: 0.35, max: 6000 }, vib: [5.4, 18, 0.2], range: [45, 93] },
  /* 부드러운 선율 */
  flute: { kind: 'held', osc: [{ w: 'tri' }, { w: 'sin', semi: 12, g: 0.18 }], a: 0.045, d: 0.2, s: 0.85, rel: 0.12, vib: [4.8, 16, 0.22], breath: 0.1, range: [55, 98] },
  ocarina: { kind: 'held', osc: [{ w: 'sin' }, { w: 'hollow', g: 0.22 }], a: 0.03, rel: 0.1, vib: [5.2, 20, 0.2], breath: 0.05, scoop: -40, range: [52, 96] },
  clarinet: { kind: 'held', osc: [{ w: 'hollow' }, { w: 'tri', g: 0.3 }], a: 0.03, d: 0.3, s: 0.85, rel: 0.1, vib: [4.6, 9, 0.3], lp: { from: 5, to: 8, time: 0.2, max: 5200 }, range: [48, 92] },
  reedPipe: { kind: 'held', osc: [{ w: 'reed' }, { w: 'reed', det: 6, g: 0.4 }], a: 0.02, d: 0.2, s: 0.85, rel: 0.08, vib: [5.6, 26, 0.14], lp: { from: 5, to: 9, time: 0.12, max: 5500 }, scoop: -70, range: [50, 90] },
  softLead: { kind: 'held', osc: [{ w: 'tri' }, { w: 'p25', g: 0.22, det: 6 }], a: 0.02, d: 0.4, s: 0.75, rel: 0.14, vib: [5, 14, 0.24], lp: { from: 8, to: 5, time: 0.4, max: 4800 }, range: [45, 96] },
  theremin: { kind: 'held', osc: [{ w: 'sin' }, { w: 'tri', g: 0.2 }], a: 0.09, rel: 0.2, vib: [6, 34, 0.08], scoop: -120, range: [50, 96] },
  brassLead: { kind: 'held', osc: [{ w: 'saw', det: -5 }, { w: 'saw', det: 5 }], a: 0.03, d: 0.3, s: 0.8, rel: 0.12, lp: { from: 2, to: 5.5, time: 0.12, max: 4200 }, vib: [5, 10, 0.3], range: [40, 90] },
  /* 배경 */
  strings: { kind: 'held', osc: [{ w: 'saw', det: -9 }, { w: 'saw', det: 0, g: 0.8 }, { w: 'saw', det: 10 }], a: 0.16, rel: 0.4, lp: { from: 3.5, to: 4.5, time: 0.6, max: 3400 }, vib: [5, 7, 0.4], range: [36, 91] },
  warmPad: { kind: 'held', osc: [{ w: 'tri', det: -6 }, { w: 'saw', det: 6, g: 0.35 }, { w: 'sin', semi: -12, g: 0.4 }], a: 0.35, rel: 0.7, lp: { from: 2.2, to: 3.6, time: 1.6, max: 1900 }, range: [36, 88] },
  glassPad: { kind: 'held', osc: [{ w: 'glass', det: -4 }, { w: 'glass', det: 5 }, { w: 'sin', semi: 12, g: 0.18 }], a: 0.3, rel: 0.9, range: [40, 92] },
  choir: { kind: 'held', osc: [{ w: 'choir', det: -8 }, { w: 'choir', det: 8 }], a: 0.22, rel: 0.5, vib: [4.6, 14, 0.3], breath: 0.03, range: [40, 84] },
  darkChoir: { kind: 'held', osc: [{ w: 'choir', det: -12 }, { w: 'choir', det: 11 }, { w: 'saw', semi: -12, g: 0.25 }], a: 0.3, rel: 0.6, lp: { from: 2.5, to: 4, time: 1, max: 1500 }, vib: [4, 16, 0.2], range: [36, 80] },
  organ: { kind: 'held', osc: [{ w: 'organ' }, { w: 'organ', det: 4, g: 0.5 }], a: 0.012, rel: 0.08, range: [33, 96] },
  reedOrgan: { kind: 'held', osc: [{ w: 'reed', det: -5 }, { w: 'reed', det: 5 }], a: 0.06, rel: 0.2, lp: { from: 4, to: 5, time: 0.5, max: 2800 }, range: [40, 84] },
  sweep: { kind: 'held', osc: [{ w: 'saw', det: -14 }, { w: 'saw', det: 14 }, { w: 'p25', semi: 12, g: 0.25 }], a: 0.4, rel: 0.6, lp: { from: 1.5, to: 8, time: 3, q: 1.6, max: 4000 }, range: [36, 84] },
  drone: { kind: 'held', osc: [{ w: 'saw', det: -4 }, { w: 'saw', det: 4 }, { w: 'sq', semi: 7, g: 0.25 }], a: 0.4, rel: 0.6, lp: { from: 4, to: 7, time: 2, max: 900 }, range: [24, 60] },
  /* 저음 */
  triBass: { kind: 'held', osc: [{ w: 'tri' }, { w: 'sq', g: 0.12 }], a: 0.004, d: 0.3, s: 0.75, rel: 0.05, range: [24, 60] },
  sawBass: { kind: 'held', osc: [{ w: 'saw' }, { w: 'sq', semi: -12, g: 0.4 }], a: 0.004, d: 0.25, s: 0.6, rel: 0.05, lp: { from: 11, to: 3.5, time: 0.16, q: 1.1, max: 2400 }, drive: 1.6, range: [24, 60] },
  pulseBass: { kind: 'held', osc: [{ w: 'p25' }, { w: 'tri', g: 0.6 }], a: 0.004, d: 0.18, s: 0.6, rel: 0.05, lp: { from: 12, to: 6, time: 0.12, max: 3000 }, range: [24, 62] },
  subBass: { kind: 'held', osc: [{ w: 'sin' }, { w: 'tri', g: 0.35 }], a: 0.01, rel: 0.1, range: [24, 60] },
  brassBass: { kind: 'held', osc: [{ w: 'saw', det: -6 }, { w: 'saw', det: 6 }], a: 0.02, d: 0.2, s: 0.7, rel: 0.08, lp: { from: 2, to: 6, time: 0.06, max: 1800 }, drive: 1.5, range: [24, 60] },
  upright: { kind: 'ring', type: 'pluck', len: 1.3, rel: 0.12, bright: 0.18, range: [24, 60] },
  fmBass: { kind: 'ring', type: 'fm', len: 1, rel: 0.08, fm: [1, 2.4, 0.2], range: [24, 60] },
  /* 뜯고 치는 것 */
  harp: { kind: 'ring', type: 'pluck', len: 2.2, rel: 0.5, bright: 0.55, range: [40, 98] },
  lute: { kind: 'ring', type: 'pluck', len: 1.3, rel: 0.2, bright: 0.42, range: [40, 88] },
  koto: { kind: 'ring', type: 'pluck', len: 1.5, rel: 0.25, bright: 0.8, range: [45, 92] },
  harpsi: { kind: 'ring', type: 'pluck', len: 1.1, rel: 0.1, bright: 0.97, range: [40, 96] },
  clav: { kind: 'ring', type: 'wave', wave: 'p25', len: 0.5, rel: 0.04, range: [36, 88] },
  chipPluck: { kind: 'ring', type: 'wave', wave: 'p12', len: 0.35, rel: 0.05, range: [40, 100] },
  triPluck: { kind: 'ring', type: 'wave', wave: 'tri', len: 0.6, rel: 0.1, range: [40, 100] },
  marimba: { kind: 'ring', type: 'modal', len: 0.6, rel: 0.2, ratios: [1, 3.98, 9.6], damp: 2.2, click: 0.12, range: [40, 96] },
  xylo: { kind: 'ring', type: 'modal', len: 0.3, rel: 0.1, ratios: [1, 3.01, 6.3], damp: 1.2, click: 0.3, range: [52, 100] },
  celesta: { kind: 'ring', type: 'modal', len: 1.5, rel: 0.5, ratios: [1, 2, 4.1, 7.9], damp: 1.4, click: 0.06, range: [52, 100] },
  musicBox: { kind: 'ring', type: 'modal', len: 1.2, rel: 0.6, ratios: [1, 5.6, 2.02], damp: 1.1, click: 0.1, range: [55, 102] },
  bell: { kind: 'ring', type: 'fm', len: 2.4, rel: 0.8, fm: [3.5, 1.1, 0], range: [48, 100] },
  tubular: { kind: 'ring', type: 'modal', len: 2.6, rel: 1, ratios: [1, 2.02, 2.76, 4.07, 0.5], damp: 0.4, range: [40, 84] },
  epiano: { kind: 'ring', type: 'fm', len: 2, rel: 0.2, fm: [1, 0.9, 0.05], click: 0.04, trem: [4.4, 0.16], range: [36, 92] },
  steel: { kind: 'ring', type: 'fm', len: 1.1, rel: 0.3, fm: [2, 1.2, 0.1], bend: 0.01, range: [48, 94] },
  glock: { kind: 'ring', type: 'modal', len: 1.6, rel: 0.4, ratios: [1, 2.76, 5.4], damp: 1.6, click: 0.06, range: [60, 104] },
  kalimba: { kind: 'ring', type: 'modal', len: 0.9, rel: 0.3, ratios: [1, 5.2, 0.5], damp: 2.5, click: 0.18, range: [48, 92] },
  dulcimer: { kind: 'ring', type: 'pluck', len: 1.6, rel: 0.4, bright: 0.88, range: [45, 92] },
} satisfies Record<string, InstDef>;
export type InstId = keyof typeof INSTRUMENTS;
export const instrument = (id: InstId): InstDef => INSTRUMENTS[id];

/** 크기를 맞춘 뒤에도 앞서거나 묻히는 악기의 보정 */
const LEVEL: Partial<Record<InstId, number>> = { subBass: 0.68, upright: 0.86, triBass: 0.86, celesta: 1.5, musicBox: 1.45, glock: 1.7, xylo: 1.3, harpsi: 1.2, koto: 1.2, bell: 1.15, choir: 0.9 };

/** 울림 악기의 실제 길이 */
export function ringSeconds(def: RingDef, midi: number): number {
  return Math.max(0.12, def.len * Math.pow(2, -(midi - 60) / 30));
}
/** 음 하나의 표본이 필요한 길이. 울림 악기는 음표 길이와 무관하다 */
export function noteSeconds(id: InstId, midi: number, dur: number): number {
  const d = instrument(id);
  return d.kind === 'ring' ? ringSeconds(d, midi) : dur + d.rel;
}

export function renderNote(id: InstId, midi: number, dur: number, rate = MUSIC_RATE): Float32Array {
  return drain(renderNoteSteps(id, midi, dur, rate));
}
/** 한 번에 이만큼 표본을 만들고 쉰다(소리 엔진이 유휴 시간에 나눠 만든다) */
const STEP_SAMPLES = 4096;
function drain<T>(steps: Generator<void, T, void>): T {
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}
/** renderNote와 같은 표본을 STEP_SAMPLES마다 쉬며 만든다 */
export function* renderNoteSteps(id: InstId, midi: number, dur: number, rate = MUSIC_RATE): Generator<void, Float32Array, void> {
  const def = instrument(id);
  const f = midiHz(midi);
  const n = Math.max(64, Math.ceil(noteSeconds(id, midi, dur) * rate));
  const out = new Float32Array(n);
  const seed = midi * 7919 + id.length * 104729;
  if (def.kind === 'held') {
    const tables = def.osc.map((o) => {
      const fo = f * Math.pow(2, (o.semi ?? 0) / 12 + (o.det ?? 0) / 1200);
      return { t: waveTable(o.w, fo, rate), inc: fo / rate, g: o.g ?? 1, p: ((o.det ?? 0) * 0.137 + 1) % 1 };
    });
    const svf = def.lp ? new Svf('lp', rate) : null;
    const noise = def.breath ? colorNoise('p', seed) : null;
    const bf = noise ? new Svf('bp', rate) : null;
    bf?.set(Math.min(f * 2.4, 5200), 1.2);
    const s = def.s ?? 1;
    const d = def.d ?? 0.3;
    let bend = 1;
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      if ((i & 15) === 0) {
        let cents = 0;
        if (def.vib && t > def.vib[2]) cents += Math.sin(TAU * def.vib[0] * t) * def.vib[1] * Math.min(1, (t - def.vib[2]) / 0.25);
        if (def.scoop && t < 0.08) cents += def.scoop * (1 - t / 0.08);
        bend = Math.pow(2, cents / 1200);
        if (svf && def.lp) {
          const x = Math.min(1, t / def.lp.time);
          svf.set(Math.min(def.lp.max ?? 12000, f * (def.lp.from + (def.lp.to - def.lp.from) * x)), def.lp.q ?? 0.75);
        }
      }
      let v = 0;
      for (const o of tables) {
        v += readTable(o.t, o.p) * o.g;
        o.p += o.inc * bend;
        if (o.p >= 1) o.p -= 1;
      }
      if (noise && bf) v += bf.run(noise()) * (def.breath ?? 0) * 3;
      if (svf) v = svf.run(v);
      const env = (t < def.a ? t / def.a : 1) * (t <= def.a ? 1 : s + (1 - s) * Math.exp((-3 * (t - def.a)) / d));
      out[i] = def.drive ? Math.tanh(v * def.drive) * env : v * env;
      if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
    }
  } else if (def.type === 'pluck') {
    pluckInto(out, 0, f, n, def.bright ?? 0.5, (n / rate) * 0.8, 0.8, rate, seed);
  } else {
    const len = n / rate;
    if (def.type === 'modal') {
      const ratios = def.ratios ?? [1];
      for (let m = 0; m < ratios.length; m++) {
        const fm = f * ratios[m];
        if (fm > rate * 0.44) continue;
        const amp = 1 / (1 + m * 0.9);
        const d = len / (1 + (def.damp ?? 1) * m);
        const env = new Env(rate, 0.002, 0, d * 0.99, 5);
        const last = Math.min(n, Math.ceil(d * rate) + 8);
        for (let i = 0; i < last; i++) {
          out[i] += fsin((fm * i) / rate) * env.next() * amp;
          if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
        }
      }
    } else if (def.type === 'fm') {
      const [ratio, i0, i1] = def.fm ?? [1, 1, 0];
      const env = new Env(rate, 0.003, 0, len * 0.99, 4.5);
      const decay = Math.exp(-5 / n);
      let drop = 1;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        const idx = (i1 + (i0 - i1) * drop) / TAU;
        drop *= decay;
        const ph = f * t + (def.bend ? (f * def.bend * (1 - Math.exp(-t * 30))) / 30 : 0);
        let v = fsin(ph + idx * fsin(ph * ratio)) * env.next();
        if (def.trem) v *= 1 - def.trem[1] * (0.5 + 0.5 * fsin(def.trem[0] * t));
        out[i] = v;
        if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
      }
    } else {
      const table = waveTable(def.wave ?? 'sq', f, rate);
      const svf = new Svf('lp', rate);
      const env = new Env(rate, 0.003, 0, len * 0.98, 4);
      let p = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        if ((i & 15) === 0) svf.set(Math.min(7500, f * (3 + 9 * Math.exp(-t * 9))), 0.8);
        out[i] = svf.run(readTable(table, p)) * env.next();
        p += f / rate;
        if (p >= 1) p -= 1;
        if (i % STEP_SAMPLES === STEP_SAMPLES - 1) yield;
      }
    }
    if (def.click) {
      const noise = colorNoise('w', seed);
      for (let i = 0; i < rate * 0.012 && i < n; i++) out[i] += noise() * def.click * (1 - i / (rate * 0.012)) * 1.5;
    }
  }
  yield;
  dcBlock(out, rate);
  fadeEdges(out, rate, 0.0015, def.kind === 'held' ? 0.004 : Math.min(0.03, n / rate / 4));
  yield;
  normalize(out, rate, 0.2, 0.85);
  const level = LEVEL[id];
  if (level) for (let i = 0; i < n; i++) out[i] *= level;
  return out;
}

/* ── 타악기 ── */

const R = (l: Recipe['l'], o: Partial<Recipe> = {}): Recipe => ({ l, ...o });
export const DRUMS = {
  kick: R([{ k: 't', w: 'sin', f: [170, 52, 44], d: 0.26, g: 1.5 }, { k: 'n', f: [3000, 1200], d: 0.012, g: 0.5 }], { drive: 1.4 }),
  kick8: R([{ k: 't', w: 'tri', f: [260, 60, 40], d: 0.18, g: 1.4 }, { k: 'n', col: 'm', f: [2400, 800], d: 0.015, g: 0.4 }], { drive: 1.5, crush: 2 }),
  softKick: R([{ k: 't', w: 'sin', f: [110, 52], d: 0.24, g: 1.3 }]),
  taiko: R([{ k: 'm', f: 78, r: [1, 1.59, 2.14, 2.65], d: 0.6, g: 1.4, bend: 0.4 }, { k: 'n', ft: 'lp', f: [900, 150], d: 0.12, g: 0.8 }], { drive: 1.4 }),
  timpani: R([{ k: 'm', f: 98, r: [1, 1.5, 1.99, 2.44], d: 0.9, g: 1.3, bend: 0.08 }, { k: 'n', ft: 'lp', f: [600, 150], d: 0.07, g: 0.6 }]),
  snare: R([{ k: 'n', f: [5200, 3200], q: 0.6, d: 0.16, g: 0.9 }, { k: 't', w: 'tri', f: [260, 170], d: 0.09, g: 0.8 }]),
  snare8: R([{ k: 'n', col: 'w', f: [3600, 2400], q: 0.5, d: 0.13, g: 0.9 }, { k: 't', w: 'sq', f: [220, 130], d: 0.04, g: 0.3 }], { crush: 3 }),
  brush: R([{ k: 'n', f: [3800, 2800], q: 0.7, a: 0.02, d: 0.16, g: 0.6 }]),
  rim: R([{ k: 'm', f: 820, r: [1, 2.3, 3.4], d: 0.05, g: 1 }, { k: 'n', f: [4000, 2500], d: 0.015, g: 0.6 }]),
  clap: R([{ k: 'n', f: [1700, 1400], q: 1.1, d: 0.02, g: 0.8 }, { k: 'n', f: [1700, 1400], q: 1.1, d: 0.02, g: 0.8, at: 0.013 }, { k: 'n', f: [1700, 1200], q: 1.1, d: 0.14, g: 0.9, at: 0.026 }]),
  hat: R([{ k: 'n', ft: 'hp', f: 7500, d: 0.045, g: 0.8 }]),
  hat8: R([{ k: 'n', col: 'm', ft: 'hp', f: 6000, d: 0.035, g: 0.8 }]),
  openHat: R([{ k: 'n', ft: 'hp', f: 6800, d: 0.24, g: 0.8 }]),
  ride: R([{ k: 'm', f: 1900, r: [1, 1.47, 2.09, 2.56, 3.2], d: 0.5, g: 0.4, damp: 0.2 }, { k: 'n', ft: 'hp', f: 8000, d: 0.2, g: 0.4 }]),
  crash: R([{ k: 'n', ft: 'hp', f: [4200, 6500], d: 1.1, g: 0.8, c: 4 }, { k: 'n', f: [3000, 2500], q: 0.5, d: 0.3, g: 0.4 }]),
  swell: R([{ k: 'n', ft: 'hp', f: [5000, 3600], a: 0.9, d: 0.2, g: 0.7 }]),
  shaker: R([{ k: 'n', f: [6500, 7500], q: 0.9, a: 0.02, d: 0.05, g: 0.7 }]),
  tamb: R([{ k: 'n', ft: 'hp', f: 8200, d: 0.09, g: 0.6 }, { k: 'm', f: 4300, r: [1, 1.31, 1.73], d: 0.12, g: 0.3 }]),
  tomHi: R([{ k: 't', w: 'sin', f: [300, 190], d: 0.2, g: 1.2 }, { k: 'n', f: [1800, 900], d: 0.02, g: 0.4 }]),
  tomLo: R([{ k: 't', w: 'sin', f: [190, 105], d: 0.28, g: 1.3 }, { k: 'n', f: [1500, 700], d: 0.02, g: 0.4 }]),
  dum: R([{ k: 'm', f: 92, r: [1, 1.59, 2.3], d: 0.34, g: 1.3, bend: 0.25 }, { k: 'n', ft: 'lp', f: [800, 300], d: 0.03, g: 0.5 }]),
  tek: R([{ k: 'm', f: 430, r: [1, 1.7, 2.6, 3.9], d: 0.08, g: 0.8 }, { k: 'n', f: [3800, 2400], d: 0.03, g: 0.7 }]),
  ka: R([{ k: 'm', f: 360, r: [1, 1.7, 2.6], d: 0.05, g: 0.6 }, { k: 'n', f: [2600, 1800], d: 0.025, g: 0.6 }]),
  frame: R([{ k: 'm', f: 124, r: [1, 1.59, 2.14], d: 0.26, g: 1.1, bend: 0.12 }, { k: 'n', f: [1400, 800], d: 0.03, g: 0.4 }]),
  conga: R([{ k: 'm', f: 205, r: [1, 1.5, 2.2], d: 0.2, g: 1, bend: 0.1 }, { k: 'n', f: [1800, 1200], d: 0.015, g: 0.4 }]),
  congaHi: R([{ k: 'm', f: 305, r: [1, 1.5, 2.2], d: 0.14, g: 1, bend: 0.06 }, { k: 'n', f: [2200, 1500], d: 0.015, g: 0.4 }]),
  block: R([{ k: 'm', f: 930, r: [1, 2.57], d: 0.06, g: 1 }]),
  blockLo: R([{ k: 'm', f: 640, r: [1, 2.57], d: 0.07, g: 1 }]),
  bone: R([{ k: 'm', f: 1180, r: [1, 1.83, 2.9], d: 0.05, g: 0.9 }, { k: 'm', f: 1020, r: [1, 1.83], d: 0.04, g: 0.5, at: 0.022 }]),
  anvil: R([{ k: 'm', f: 1240, r: [1, 1.51, 2.34, 2.87, 3.76], d: 0.55, g: 0.8, damp: 0.4 }, { k: 'n', ft: 'hp', f: 6000, d: 0.015, g: 0.7 }]),
  anvilLo: R([{ k: 'm', f: 690, r: [1, 1.51, 2.34, 2.87, 3.76], d: 0.5, g: 0.9, damp: 0.5 }, { k: 'n', f: 3000, d: 0.02, g: 0.6 }]),
  gear: R([{ k: 'm', f: 1500, r: [1, 1.4, 2.2], d: 0.035, g: 0.8 }, { k: 'n', f: 3200, d: 0.012, g: 0.6 }]),
  tick: R([{ k: 'm', f: 2300, r: [1, 1.6], d: 0.025, g: 1 }]),
  tock: R([{ k: 'm', f: 1700, r: [1, 1.6], d: 0.03, g: 1 }]),
  steam: R([{ k: 'n', ft: 'hp', f: [5200, 3200], a: 0.02, d: 0.22, g: 0.6 }]),
  bubble: R([{ k: 'g', n: 3, over: 0.06, f: [240, 520], gd: [0.04, 0.07], bend: 2.2, g: 1.2 }]),
  drop: R([{ k: 't', w: 'sin', f: [620, 1500], d: 0.07, g: 1 }]),
  glassHit: R([{ k: 'm', f: 2100, r: [1, 2.76, 5.4], d: 0.4, g: 0.7 }]),
  sub: R([{ k: 't', w: 'sin', f: [90, 34], d: 0.9, g: 1.4 }]),
  thunder: R([{ k: 'n', ft: 'lp', f: [700, 70], d: 1.4, g: 1.3, trem: [13, 0.4] }]),
  glitch: R([{ k: 't', w: 'p12', f: [1800, 500], d: 0.05, g: 0.5 }, { k: 'n', col: 'm', f: 3000, d: 0.03, g: 0.6 }], { crush: 4 }),
  page: R([{ k: 'n', f: [2600, 4600, 2000], q: 0.9, a: 0.03, d: 0.08, g: 0.6 }]),
  waveWash: R([{ k: 'n', f: [400, 1800, 500], q: 0.6, a: 0.9, d: 1.1, g: 0.8, c: 3 }]),
  wind: R([{ k: 'n', f: [500, 1500, 600], q: 1.6, a: 1, d: 1.2, g: 0.7, c: 3 }]),
} satisfies Record<string, Recipe>;
export type DrumId = keyof typeof DRUMS;
export function renderDrum(id: DrumId, variant: number, rate = MUSIC_RATE): Float32Array {
  return drain(renderDrumSteps(id, variant, rate));
}
/** renderDrum과 같은 표본을 겹마다 쉬며 만든다 */
export function* renderDrumSteps(id: DrumId, variant: number, rate = MUSIC_RATE): Generator<void, Float32Array, void> {
  const out = yield* renderRecipeSteps(DRUMS[id], 100 + variant * 17, rate);
  yield;
  normalize(out, rate, 0.2, 0.9);
  return out;
}
