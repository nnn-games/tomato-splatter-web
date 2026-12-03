// 악곡을 브라우저 없이 스테레오 표본으로 섞는다. 재생 엔진과 같은 표본·크기·잔향 규칙을 쓴다(검사용).
import { MUSIC_RATE, Reverb, Svf } from './dsp';
import { instrument, noteSeconds, renderDrum, renderDrumSteps, renderNote, renderNoteSteps, type DrumId, type InstId } from './instruments';
import type { CompiledPart, CompiledTrack, Note } from './score';

/** 음악 전체 크기. 효과음이 위에 얹힐 자리를 남긴다 */
export const MUSIC_LEVEL = 0.9;
export const REVERB_SECONDS = 2.2;
export const REVERB_DAMP = 0.4;
export const DRUM_VARIANTS = 2;

/** 강도 x에서 그 파트의 크기(0~1) */
export function layerGain(from: number, intensity: number): number {
  if (from <= 0) return 1;
  const x = Math.min(1, Math.max(0, (intensity - from + 0.08) / 0.16));
  return x * x * (3 - 2 * x);
}

/** 길이를 묶어 표본 수를 줄인다. 재생은 짧게 끊어 쓴다. steps는 make와 같은 표본을 조금씩 만든다 */
export function sampleKey(p: CompiledPart, n: Note): { key: string; make: () => Float32Array; steps: () => Generator<void, Float32Array, void> } {
  if (p.drum) {
    const d = p.drum as DrumId;
    const v = n.midi % DRUM_VARIANTS;
    return { key: `d/${d}/${v}`, make: () => renderDrum(d, v), steps: () => renderDrumSteps(d, v) };
  }
  const id = p.inst as InstId;
  if (instrument(id).kind === 'ring') return { key: `n/${id}/${n.midi}`, make: () => renderNote(id, n.midi, 0), steps: () => renderNoteSteps(id, n.midi, 0) };
  const bucket = [0.25, 0.5, 1, 2, 4, 8].find((b) => b >= n.d) ?? Math.ceil(n.d);
  return { key: `n/${id}/${n.midi}/${bucket}`, make: () => renderNote(id, n.midi, bucket), steps: () => renderNoteSteps(id, n.midi, bucket) };
}
/** 음이 끝난 뒤 꺼지는 시간 */
export function releaseSeconds(p: CompiledPart): number {
  return p.inst ? instrument(p.inst).rel : 0;
}
export function ringsOn(p: CompiledPart): boolean {
  return !p.inst || instrument(p.inst).kind === 'ring';
}

const bank = new Map<string, Float32Array>();
export function sampleFor(p: CompiledPart, n: Note): Float32Array {
  const { key, make } = sampleKey(p, n);
  let s = bank.get(key);
  if (!s) bank.set(key, (s = make()));
  return s;
}
export function clearSamples(): void {
  bank.clear();
}

export function mixTrack(track: CompiledTrack, opts: { intensity?: number; from?: number; seconds?: number; rate?: number } = {}): { left: Float32Array; right: Float32Array; rate: number } {
  const rate = MUSIC_RATE;
  const from = opts.from ?? 0;
  const seconds = opts.seconds ?? track.seconds + 2;
  const n = Math.floor(seconds * rate);
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const send = new Float32Array(n);
  const echo = new Float32Array(n);
  for (const p of track.parts) {
    const lg = layerGain(p.from, opts.intensity ?? 1) * p.vol;
    if (lg < 1e-4) continue;
    const ang = ((p.pan + 1) * Math.PI) / 4;
    const gl = Math.cos(ang) * lg;
    const gr = Math.sin(ang) * lg;
    const rel = releaseSeconds(p);
    const ring = ringsOn(p);
    for (const note of p.notes) {
      const s = sampleFor(p, note);
      const start = Math.floor((note.t - from) * rate);
      if (start + s.length < 0 || start >= n) continue;
      const off = p.drum ? s.length : Math.floor(note.d * rate);
      const relN = Math.max(1, Math.floor(Math.max(0.02, rel) * rate));
      const end = Math.min(s.length, ring && p.drum ? s.length : off + relN);
      const v = note.v;
      for (let i = Math.max(0, -start); i < end && start + i < n; i++) {
        const e = i < off ? v : v * Math.max(0, 1 - (i - off) / relN);
        const x = s[i] * e;
        const at = start + i;
        left[at] += x * gl;
        right[at] += x * gr;
        send[at] += x * lg * p.rev;
        echo[at] += x * lg * p.dly;
      }
    }
  }
  // 메아리
  const dl = Math.max(1, Math.floor(track.echoSeconds * rate));
  const line = new Float32Array(dl);
  const lp = new Svf('lp', rate);
  lp.set(3200, 0.7);
  let at = 0;
  for (let i = 0; i < n; i++) {
    const y = lp.run(line[at]);
    line[at] = echo[i] + y * track.echoFeedback;
    at = at + 1 >= dl ? 0 : at + 1;
    left[i] += y * 0.7;
    right[i] += y * 0.8;
    send[i] += y * 0.25;
  }
  const rl = new Reverb(rate, REVERB_SECONDS, REVERB_DAMP, 0);
  const rr = new Reverb(rate, REVERB_SECONDS, REVERB_DAMP, 23);
  const hp = new Svf('hp', rate);
  hp.set(140, 0.7);
  const wet = track.reverb * 2;
  const g = track.gain * MUSIC_LEVEL;
  for (let i = 0; i < n; i++) {
    const x = hp.run(send[i]);
    left[i] = (left[i] + rl.run(x) * wet) * g;
    right[i] = (right[i] + rr.run(x) * wet) * g;
  }
  return { left, right, rate };
}
