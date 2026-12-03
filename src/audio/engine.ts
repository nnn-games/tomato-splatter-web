// WebAudio 재생 엔진: 효과음 발음 관리, 룩어헤드 음악 시퀀서, 크로스페이드, 덕킹, 마스터 압축.
import type { AudioApi } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { clamp } from '@/core/util';
import { MUSIC_RATE, reverbImpulseSteps } from './dsp';
import { resolveMusic, resolveSfx, type MusicId, type SfxId } from './ids';
import { MUSIC_LEVEL, REVERB_DAMP, REVERB_SECONDS, layerGain, releaseSeconds, ringsOn, sampleKey } from './mixdown';
import { compileTrack, type CompiledPart, type CompiledTrack } from './score';
import { SFX_BANK, prewarmOrder } from './sfxBank';
import { recipeRate, renderRecipe, renderRecipeSteps } from './sfxSynth';
import { TRACKS } from './tracks';

export interface AudioStats {
  state: string; voices: number; track: string | null; sfxReady: number; samples: number;
  /** 잔향 조각을 모두 넣었다 */ reverbReady: boolean; /** 넣은 잔향 조각 수 */ reverbPieces: number; /** 미리 만들기 한 번이 가장 오래 걸린 ms(꺼내면 0으로) */ warmWorstMs: number;
}
export interface GameAudio extends AudioApi {
  /** 웨이브 강도 0~1. 음악의 겹을 켜고 끈다. 기본 0.6 */
  setIntensity(value: number, seconds?: number): void;
  /** 화면에서 잰 좌우 위치(-1~1)와 거리(0 가까움~1 멂)로 낸다 */
  sfxAt(id: string, pan: number, distance?: number, opts?: { volume?: number; rate?: number }): void;
  /** 소리 id를 받아 낼 수 있는지 */
  has(id: string): boolean;
  /** 화면이 멈출 때(일시정지) 음악을 먹먹하게 한다 */
  muffle(on: boolean): void;
  stopAll(): void;
  stats(): AudioStats;
  dispose(): void;
}

const LOOKAHEAD = 0.45;
const TICK_MS = 70;
const FADE = 1.4;
const MAX_VOICES = 28;
/** 미리 만들기가 한 번에 쓰는 시간(ms). 유휴 시간이 넉넉하면 IDLE_MAX_MS까지 쓴다 */
const SLICE_MS = 5;
const IDLE_MAX_MS = 10;
/** 유휴 시간이 오지 않아도 이만큼 기다리면 SLICE_MS만큼은 한다(ms) */
const IDLE_TIMEOUT_MS = 60;
/** 잔향을 다시 표본화할 때 한 번에 하는 길이(표본) */
const RESAMPLE_CHUNK = 12_000;
/**
 * 잔향 합성곱을 여러 조각으로 나눈 길이(컨텍스트 표본). 마지막 값을 되풀이한다.
 * 합성곱 한 개에 버퍼를 넣는 일은 본 스레드에서 길이에 비례해 걸린다(48kHz 2.2초 한 덩어리 ≈ 23ms, 바쁜 기기에서 수 배).
 * 조각마다 하나씩 넣으면 한 번이 몇 ms다. 조각은 지연을 두고 합쳐 한 덩어리와 같은 소리를 낸다.
 */
const REVERB_PIECES = [8192, 8192, 16384, 24576];

/** 길이 total의 잔향을 조각(시작 표본·길이)으로 나눈다 */
export function reverbPieces(total: number): { offset: number; length: number }[] {
  const out: { offset: number; length: number }[] = [];
  let offset = 0;
  for (let i = 0; offset < total; i++) {
    const length = Math.min(REVERB_PIECES[Math.min(i, REVERB_PIECES.length - 1)], total - offset);
    out.push({ offset, length });
    offset += length;
  }
  return out;
}

/** 유휴 시간에 한 번 부른다. budget은 이번에 써도 되는 ms. 돌려준 함수로 취소한다 */
type IdleCall = (fn: (budget: number) => void) => () => void;
function idleCaller(): IdleCall {
  const g = globalThis as { requestIdleCallback?: (cb: (d: { didTimeout: boolean; timeRemaining(): number }) => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void };
  const ric = g.requestIdleCallback, cancel = g.cancelIdleCallback;
  if (typeof ric === 'function' && typeof cancel === 'function') {
    return (fn) => {
      const id = ric((d) => fn(d.didTimeout ? SLICE_MS : clamp(d.timeRemaining() - 1, 1, IDLE_MAX_MS)), { timeout: IDLE_TIMEOUT_MS });
      return () => cancel(id);
    };
  }
  return (fn) => {
    const id = setTimeout(() => fn(SLICE_MS), 16);
    return () => clearTimeout(id);
  };
}

type Ctx = AudioContext;
const sfxSeed = (v: number): number => v * 977 + 13;

interface Voice { id: SfxId; src: AudioBufferSourceNode; gain: GainNode; start: number; pri: number }

interface Player {
  id: MusicId;
  track: CompiledTrack;
  pass: number;
  /** 이번 되풀이가 시작한 시각 */
  origin: number;
  cursors: number[];
  out: GainNode;
  dry: GainNode;
  reverbSend: GainNode;
  echoSend: GainNode;
  nodes: AudioNode[];
  layers: Map<string, { part: GainNode; from: number; pan: StereoPannerNode | null; rev: GainNode; dly: GainNode }>;
  started: boolean;
  stopAt: number | null;
  queue: { part: CompiledPart; note: CompiledPart['notes'][number] }[];
  live: Set<AudioBufferSourceNode>;
}

export function createEngine(): GameAudio {
  const Maker: (new (o?: AudioContextOptions) => Ctx) | undefined =
    typeof globalThis !== 'undefined' ? ((globalThis as { AudioContext?: new () => Ctx; webkitAudioContext?: new () => Ctx }).AudioContext ?? (globalThis as { webkitAudioContext?: new () => Ctx }).webkitAudioContext) : undefined;
  const rng = createRng(0x70a70);

  let ctx: Ctx | null = null;
  let masterGain: GainNode;
  let sfxBus: GainNode;
  let musicBus: GainNode;
  let duckBus: GainNode;
  let musicFilter: BiquadFilterNode;
  /** 잔향 입구. 조각 합성곱들이 여기서 갈라져 duckBus로 모인다 */
  let reverbIn: GainNode;
  let vol = { master: 0.8, music: 0.6, sfx: 0.8 };
  let intensity = 0.6;
  let muffled = false;
  let wanted: MusicId | null = null;
  let hidden = false;
  let disposed = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  /** 다음 미리 만들기 예약을 취소하는 함수 */
  let warmTimer: (() => void) | null = null;
  const idle = idleCaller();

  const sfxBuffers = new Map<string, AudioBuffer>();
  const noteBuffers = new Map<string, AudioBuffer>();
  const voices: Voice[] = [];
  const lastAt = new Map<SfxId, number>();
  const ladder = new Map<SfxId, { at: number; step: number }>();
  let warmSfx: { id: SfxId; v: number }[] = [];
  let players: Player[] = [];
  let duckUntil = 0;
  let duckLevel = 1;

  /* ── 준비 ── */

  function ensure(): Ctx | null {
    if (ctx || disposed || !Maker) return ctx;
    try {
      ctx = new Maker({ latencyHint: 'interactive' });
    } catch {
      try {
        ctx = new Maker();
      } catch {
        return null;
      }
    }
    const c = ctx;
    // 압축 → 한계 → 출력. 터짐이 겹쳐도 찢어지지 않게 한다.
    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 1;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 10;
    comp.ratio.value = 3;
    comp.attack.value = 0.004;
    comp.release.value = 0.16;
    masterGain = c.createGain();
    masterGain.gain.value = vol.master;
    comp.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(c.destination);

    sfxBus = c.createGain();
    sfxBus.gain.value = vol.sfx;
    sfxBus.connect(comp);
    musicBus = c.createGain();
    musicBus.gain.value = vol.music;
    duckBus = c.createGain();
    musicFilter = c.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = muffled ? 700 : 18000;
    duckBus.connect(musicFilter);
    musicFilter.connect(musicBus);
    musicBus.connect(comp);

    reverbIn = c.createGain();
    reverbFill = { impulse: reverbImpulseSteps(MUSIC_RATE, REVERB_SECONDS, REVERB_DAMP), out: null, src: null, resampled: 0, pieces: [], placed: 0 };

    warmSfx = prewarmOrder().flatMap((id) => Array.from({ length: SFX_BANK[id].vars }, (_, v) => ({ id, v })));
    // 첫 변형을 모두 만든 다음 나머지 변형을 만든다.
    warmSfx.sort((a, b) => a.v - b.v);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    timer = setInterval(tick, TICK_MS);
    warm();
    return ctx;
  }

  /**
   * 잔향 채우기. 한 번에 한 조각만 한다: 임펄스 6000표본 → 다시 표본화 RESAMPLE_CHUNK → 합성곱 조각 하나.
   * 합성곱은 컨텍스트 표본율의 임펄스만 받으므로 선형으로 다시 만든다. 끝나면 reverbFill이 null이다
   */
  interface ReverbFill {
    impulse: Generator<void, [Float32Array, Float32Array], void>;
    src: [Float32Array, Float32Array] | null;
    out: [Float32Array, Float32Array] | null;
    resampled: number;
    pieces: { offset: number; length: number }[];
    placed: number;
  }
  let reverbFill: ReverbFill | null = null;
  let reverbPlaced = 0;
  let warmWorst = 0;
  function fillReverb(c: Ctx): void {
    const f = reverbFill;
    if (!f) return;
    const k = MUSIC_RATE / c.sampleRate;
    if (!f.src) {
      const step = f.impulse.next();
      if (!step.done) return;
      f.src = step.value;
      const n = Math.max(0, Math.floor((f.src[0].length - 2) / k));
      f.out = [new Float32Array(n), new Float32Array(n)];
      f.pieces = reverbPieces(n);
      return;
    }
    const out = f.out as [Float32Array, Float32Array];
    const n = out[0].length;
    if (f.resampled < n) {
      const end = Math.min(n, f.resampled + RESAMPLE_CHUNK);
      for (let ch = 0; ch < 2; ch++) {
        const from = f.src[ch], d = out[ch];
        for (let i = f.resampled; i < end; i++) {
          const p = i * k;
          const j = Math.floor(p);
          d[i] = (from[j] + (from[j + 1] - from[j]) * (p - j)) * k;
        }
      }
      f.resampled = end;
      return;
    }
    const piece = f.pieces[f.placed];
    if (!piece) {
      reverbFill = null;
      return;
    }
    f.placed++;
    reverbPlaced = f.placed;
    const b = c.createBuffer(2, piece.length, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) b.getChannelData(ch).set(out[ch].subarray(piece.offset, piece.offset + piece.length));
    const conv = c.createConvolver();
    conv.normalize = false;
    conv.buffer = b;
    conv.connect(duckBus);
    if (piece.offset === 0) reverbIn.connect(conv);
    else {
      const seconds = piece.offset / c.sampleRate;
      const delay = c.createDelay(seconds + 0.05);
      delay.delayTime.value = seconds;
      reverbIn.connect(delay);
      delay.connect(conv);
    }
    if (f.placed >= f.pieces.length) reverbFill = null;
  }

  function onVisibility(): void {
    if (!ctx || typeof document === 'undefined') return;
    hidden = document.hidden;
    if (hidden) void ctx.suspend().catch(() => undefined);
    else void ctx.resume().catch(() => undefined);
  }

  function toBuffer(c: Ctx, data: Float32Array, rate: number): AudioBuffer {
    const b = c.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    return b;
  }
  function sfxBuffer(c: Ctx, id: SfxId, v: number): AudioBuffer {
    const key = `${id}#${v}`;
    let b = sfxBuffers.get(key);
    if (!b) sfxBuffers.set(key, (b = toBuffer(c, renderRecipe(SFX_BANK[id].r, sfxSeed(v), recipeRate(SFX_BANK[id].r)), recipeRate(SFX_BANK[id].r))));
    return b;
  }
  /** 음표 표본을 조금씩 만드는 일. 다 되면 noteBuffers에 넣는다 */
  let noteJob: { key: string; steps: Generator<void, Float32Array, void>; player: Player; t: number } | null = null;
  function noteBuffer(c: Ctx, p: CompiledPart, n: CompiledPart['notes'][number]): AudioBuffer {
    const { key, make } = sampleKey(p, n);
    let b = noteBuffers.get(key);
    if (!b) noteBuffers.set(key, (b = toBuffer(c, make(), MUSIC_RATE)));
    return b;
  }

  /**
   * 한가한 틈(requestIdleCallback, 없으면 16ms 타이머)에 조금씩 표본을 만든다. 음악이 먼저, 그다음 잔향, 효과음 순이다.
   * 한 번에 하는 일은 모두 조각(음표 4096표본, 잔향 한 조각, 효과음 한 겹)이라 한 번의 호출이 budget을 크게 넘지 않는다
   */
  function warm(): void {
    if (warmTimer !== null || disposed || !ctx) return;
    const c = ctx;
    let job: { key: string; rate: number; steps: ReturnType<typeof renderRecipeSteps> } | null = null;
    const step = (budget: number): void => {
      warmTimer = null;
      if (disposed) return;
      const t0 = performance.now();
      while (performance.now() - t0 < budget) {
        if (noteJob) {
          const r = noteJob.steps.next();
          if (r.done) {
            if (!noteBuffers.has(noteJob.key)) noteBuffers.set(noteJob.key, toBuffer(c, r.value, MUSIC_RATE));
            noteJob = null;
          }
          continue;
        }
        const p = players.find((x) => x.queue.length > 0);
        if (p) {
          const q = p.queue.shift();
          if (!q) continue;
          const { key, steps } = sampleKey(q.part, q.note);
          if (!noteBuffers.has(key)) noteJob = { key, steps: steps(), player: p, t: q.note.t };
          continue;
        }
        if (reverbFill) {
          fillReverb(c);
          continue;
        }
        if (!job) {
          const s = warmSfx.shift();
          if (!s) break;
          if (sfxBuffers.has(`${s.id}#${s.v}`)) continue;
          const r = SFX_BANK[s.id].r;
          job = { key: `${s.id}#${s.v}`, rate: recipeRate(r), steps: renderRecipeSteps(r, sfxSeed(s.v), recipeRate(r)) };
        }
        const done = job.steps.next();
        if (done.done) {
          if (!sfxBuffers.has(job.key)) sfxBuffers.set(job.key, toBuffer(c, done.value, job.rate));
          job = null;
        }
      }
      warmWorst = Math.max(warmWorst, performance.now() - t0);
      for (const p of players) if (!p.started) tryStart(p);
      if (job || noteJob || reverbFill || warmSfx.length > 0 || players.some((p) => p.queue.length > 0)) warmTimer = idle(step);
    };
    warmTimer = idle(step);
  }

  /* ── 효과음 ── */

  function sfx(rawId: string, opts: { volume?: number; rate?: number; pan?: number } = {}): void {
    const id = resolveSfx(rawId);
    if (!id) return;
    const c = ctx;
    if (!c || c.state !== 'running' || hidden) return;
    const def = SFX_BANK[id];
    const now = c.currentTime;
    const prev = lastAt.get(id) ?? -1;
    if (now - prev < def.gap) return;
    // 자리 정리
    for (let i = voices.length - 1; i >= 0; i--) if (voices[i].start + (voices[i].src.buffer?.duration ?? 0) * 2 < now) voices.splice(i, 1);
    const same = voices.filter((v) => v.id === id);
    if (same.length >= def.max) stopVoice(same[0], now);
    if (voices.length >= MAX_VOICES) {
      const weakest = voices.reduce((a, b) => (b.pri < a.pri || (b.pri === a.pri && b.start < a.start) ? b : a));
      if (weakest.pri > def.pri) return;
      stopVoice(weakest, now);
    }
    lastAt.set(id, now);

    let rate = (opts.rate ?? 1) * (1 + (rng.next() * 2 - 1) * def.jit);
    if (def.ladder) {
      const l = ladder.get(id);
      const step = l && now - l.at < def.ladder.window ? Math.min(l.step + 1, def.ladder.steps.length - 1) : 0;
      ladder.set(id, { at: now, step });
      rate *= Math.pow(2, def.ladder.steps[step] / 12);
    }
    // 아직 만들어지지 않은 변형보다 이미 있는 변형을 쓴다.
    let v = Math.floor(rng.next() * def.vars);
    if (!sfxBuffers.has(`${id}#${v}`)) v = 0;
    const src = c.createBufferSource();
    src.buffer = sfxBuffer(c, id, v);
    src.playbackRate.value = clamp(rate, 0.25, 4);
    const gain = c.createGain();
    // 겹칠수록 조금씩 작게.
    gain.gain.value = def.vol * clamp(opts.volume ?? 1, 0, 2) * (1 - 0.1 * Math.min(4, same.length)) * (1 - 0.08 * rng.next());
    src.connect(gain);
    const pan = clamp(opts.pan ?? 0, -1, 1) * 0.8;
    if (Math.abs(pan) > 0.01 && typeof c.createStereoPanner === 'function') {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      gain.connect(p);
      p.connect(sfxBus);
    } else gain.connect(sfxBus);
    const voice: Voice = { id, src, gain, start: now, pri: def.pri };
    voices.push(voice);
    src.onended = () => {
      const i = voices.indexOf(voice);
      if (i >= 0) voices.splice(i, 1);
    };
    src.start(now);
    if (def.duck) duck(def.duck[0] * clamp(opts.volume ?? 1, 0, 1), def.duck[1]);
  }
  function stopVoice(v: Voice, now: number): void {
    const i = voices.indexOf(v);
    if (i >= 0) voices.splice(i, 1);
    v.gain.gain.setTargetAtTime(0, now, 0.008);
    try {
      v.src.stop(now + 0.05);
    } catch {
      // 이미 끝난 소리
    }
  }

  function duck(amount: number, seconds: number): void {
    const c = ctx;
    if (!c) return;
    const now = c.currentTime;
    const level = 1 - clamp(amount, 0, 1) * 0.85;
    // 더 깊은 덕킹이 이미 걸려 있으면 그대로 둔다.
    if (now < duckUntil && level > duckLevel && now + seconds <= duckUntil) return;
    if (now < duckUntil) duckLevel = Math.min(duckLevel, level);
    else duckLevel = level;
    duckUntil = Math.max(duckUntil, now + seconds);
    const g = duckBus.gain;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(duckLevel, now, 0.03);
    g.setTargetAtTime(1, duckUntil, 0.22);
  }

  /* ── 음악 ── */

  function makePlayer(c: Ctx, id: MusicId): Player {
    const track = compileTrack(TRACKS[id], 0);
    const out = c.createGain();
    out.gain.value = 0;
    out.connect(duckBus);
    const dry = c.createGain();
    dry.gain.value = track.gain * MUSIC_LEVEL;
    dry.connect(out);
    const reverbSend = c.createGain();
    reverbSend.gain.value = track.gain * MUSIC_LEVEL * track.reverb * 2;
    // 잔향도 크로스페이드를 따라가게 out의 크기를 함께 건다.
    const reverbFade = c.createGain();
    reverbFade.gain.value = 0;
    reverbSend.connect(reverbFade);
    reverbFade.connect(reverbIn);
    const echoSend = c.createGain();
    const delay = c.createDelay(2);
    delay.delayTime.value = Math.min(1.9, track.echoSeconds);
    const tone = c.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 3200;
    const fb = c.createGain();
    fb.gain.value = track.echoFeedback;
    const echoOut = c.createGain();
    echoOut.gain.value = 0.75;
    const echoRev = c.createGain();
    echoRev.gain.value = 0.25;
    echoSend.connect(delay);
    delay.connect(tone);
    tone.connect(fb);
    fb.connect(delay);
    tone.connect(echoOut);
    echoOut.connect(dry);
    tone.connect(echoRev);
    echoRev.connect(reverbSend);
    const p: Player = { id, track, pass: 0, origin: 0, cursors: track.parts.map(() => 0), out, dry, reverbSend, echoSend, nodes: [out, dry, reverbSend, reverbFade, echoSend, delay, tone, fb, echoOut, echoRev], layers: new Map(), started: false, stopAt: null, queue: [], live: new Set() };
    Object.assign(p, { reverbFade });
    p.queue = upcoming(p);
    return p;
  }
  const fadeNodes = (p: Player): GainNode[] => [p.out, (p as Player & { reverbFade: GainNode }).reverbFade];

  /** 먼저 나올 음부터, 표본별 한 번씩 */
  function upcoming(p: Player): Player['queue'] {
    const seen = new Set<string>();
    const all: { part: CompiledPart; note: CompiledPart['notes'][number] }[] = [];
    for (const part of p.track.parts) for (const note of part.notes) all.push({ part, note });
    all.sort((a, b) => a.note.t - b.note.t);
    return all.filter(({ part, note }) => {
      const { key } = sampleKey(part, note);
      if (seen.has(key) || noteBuffers.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function layer(c: Ctx, p: Player, part: CompiledPart): GainNode {
    const key = `${part.name}/${part.inst ?? part.drum}`;
    const found = p.layers.get(key);
    if (found) return found.part;
    const g = c.createGain();
    g.gain.value = part.vol * layerGain(part.from, intensity);
    let pan: StereoPannerNode | null = null;
    if (Math.abs(part.pan) > 0.01 && typeof c.createStereoPanner === 'function') {
      pan = c.createStereoPanner();
      pan.pan.value = clamp(part.pan, -1, 1);
      g.connect(pan);
      pan.connect(p.dry);
    } else g.connect(p.dry);
    const rev = c.createGain();
    rev.gain.value = part.rev;
    g.connect(rev);
    rev.connect(p.reverbSend);
    const dly = c.createGain();
    dly.gain.value = part.dly;
    g.connect(dly);
    dly.connect(p.echoSend);
    p.layers.set(key, { part: g, from: part.from, pan, rev, dly });
    return g;
  }

  /** 앞 네 마디 표본이 준비되면 시작한다 */
  function tryStart(p: Player): void {
    const c = ctx;
    if (!c || p.started || c.state !== 'running' || p.stopAt !== null) return;
    if (p.queue.length > 0 && p.queue[0].note.t < p.track.barSeconds * 4) return;
    if (noteJob?.player === p && noteJob.t < p.track.barSeconds * 4) return;
    p.started = true;
    p.origin = c.currentTime + 0.12;
    // 앞 곡이 남아 있으면 길게, 처음이면 짧게 올린다.
    const fade = players.some((x) => x !== p && x.started) ? FADE : 0.5;
    for (const n of fadeNodes(p)) {
      n.gain.setValueAtTime(0, c.currentTime);
      n.gain.linearRampToValueAtTime(1, c.currentTime + fade);
    }
    for (const x of players) if (x !== p) fadeOut(x, FADE);
  }
  function fadeOut(p: Player, seconds: number): void {
    const c = ctx;
    if (!c || p.stopAt !== null) return;
    p.stopAt = c.currentTime + seconds;
    p.queue = [];
    for (const n of fadeNodes(p)) {
      const now = n.gain.value;
      n.gain.cancelScheduledValues(c.currentTime);
      n.gain.setValueAtTime(now, c.currentTime);
      n.gain.linearRampToValueAtTime(0, c.currentTime + seconds);
    }
  }
  function destroy(p: Player): void {
    for (const s of p.live) {
      try {
        s.stop();
      } catch {
        // 이미 끝난 소리
      }
    }
    p.live.clear();
    for (const n of p.nodes) n.disconnect();
    for (const l of p.layers.values()) {
      l.part.disconnect();
      l.pan?.disconnect();
      l.rev.disconnect();
      l.dly.disconnect();
    }
    players = players.filter((x) => x !== p);
    if (noteJob?.player === p) noteJob = null;
    // 다른 곡이 쓰지 않는 표본은 내려놓는다.
    const used = new Set<string>();
    for (const x of players) for (const part of x.track.parts) for (const n of part.notes) used.add(sampleKey(part, n).key);
    for (const k of noteBuffers.keys()) if (!used.has(k)) noteBuffers.delete(k);
  }

  function music(rawId: string | null): void {
    const id = rawId === null ? null : resolveMusic(rawId);
    if (id === wanted) return;
    wanted = id;
    const c = ctx;
    if (!c) return;
    applyWanted(c);
  }
  function applyWanted(c: Ctx): void {
    // 시작 전인 곡은 버리고, 켜져 있는 곡은 새 곡이 준비될 때 내린다.
    for (const p of [...players]) if (!p.started && p.id !== wanted) destroy(p);
    if (wanted === null) {
      for (const p of players) fadeOut(p, FADE);
      return;
    }
    const running = players.find((p) => p.id === wanted && p.stopAt === null);
    if (running) return;
    players.push(makePlayer(c, wanted));
    warm();
  }

  function tick(): void {
    const c = ctx;
    if (!c || c.state !== 'running') return;
    const now = c.currentTime;
    for (const p of [...players]) {
      if (p.stopAt !== null && now > p.stopAt + 0.1) {
        destroy(p);
        continue;
      }
      if (!p.started) {
        tryStart(p);
        continue;
      }
      schedule(c, p, now);
    }
  }

  function schedule(c: Ctx, p: Player, now: number): void {
    // 탭이 멈췄다 돌아오면 지나간 음을 몰아 내지 않고 그 자리부터 잇는다.
    let until = now + LOOKAHEAD;
    if (p.stopAt !== null) until = Math.min(until, p.stopAt);
    for (let guard = 0; guard < 3; guard++) {
      p.track.parts.forEach((part, i) => {
        const bus = layer(c, p, part);
        const rel = Math.max(0.02, releaseSeconds(part));
        const ring = ringsOn(part);
        const audible = layerGain(part.from, intensity) > 0.001;
        while (p.cursors[i] < part.notes.length) {
          const n = part.notes[p.cursors[i]];
          const at = p.origin + n.t;
          if (at >= until) break;
          p.cursors[i]++;
          if (at < now - 0.05 || !audible) continue;
          const t = Math.max(at, now + 0.002);
          const src = c.createBufferSource();
          src.buffer = noteBuffer(c, part, n);
          const g = c.createGain();
          g.gain.setValueAtTime(n.v, t);
          if (!part.drum) {
            g.gain.setValueAtTime(n.v, t + n.d);
            g.gain.linearRampToValueAtTime(0, t + n.d + rel);
          }
          src.connect(g);
          g.connect(bus);
          src.start(t);
          if (!part.drum || !ring) src.stop(t + n.d + rel + 0.02);
          p.live.add(src);
          src.onended = () => {
            p.live.delete(src);
            g.disconnect();
          };
        }
      });
      if (p.origin + p.track.seconds >= until) break;
      // 다음 되풀이는 조금 다르게 다시 짠다.
      p.origin += p.track.seconds;
      p.pass++;
      p.track = compileTrack(TRACKS[p.id], p.pass);
      p.cursors = p.track.parts.map(() => 0);
      p.queue = upcoming(p);
      warm();
    }
  }

  /* ── 공개 ── */

  return {
    unlock() {
      const c = ensure();
      if (!c) return;
      const go = (): void => {
        if (wanted !== null && players.length === 0) applyWanted(c);
        else for (const p of players) if (!p.started) tryStart(p);
        warm();
      };
      if (c.state !== 'running') {
        // 아이폰은 사용자 손짓 안에서 빈 소리를 한 번 내야 열린다.
        const s = c.createBufferSource();
        s.buffer = c.createBuffer(1, 1, c.sampleRate);
        s.connect(c.destination);
        s.start(0);
        void c.resume().then(go).catch(() => undefined);
      } else go();
    },
    sfx,
    sfxAt(id, pan, distance = 0, opts = {}) {
      sfx(id, { rate: opts.rate, pan, volume: (opts.volume ?? 1) * (1 - 0.65 * clamp(distance, 0, 1)) });
    },
    has: (id) => resolveSfx(id) !== null,
    music,
    setIntensity(value, seconds = 1.5) {
      const next = clamp(value, 0, 1);
      if (Math.abs(next - intensity) < 0.005) return;
      intensity = next;
      const c = ctx;
      if (!c) return;
      for (const p of players) {
        for (const part of p.track.parts) {
          const l = p.layers.get(`${part.name}/${part.inst ?? part.drum}`);
          l?.part.gain.setTargetAtTime(part.vol * layerGain(part.from, intensity), c.currentTime, Math.max(0.05, seconds / 3));
        }
      }
    },
    setVolumes(master, music_, sfx_) {
      vol = { master: clamp(master, 0, 1), music: clamp(music_, 0, 1), sfx: clamp(sfx_, 0, 1) };
      const c = ctx;
      if (!c) return;
      masterGain.gain.setTargetAtTime(vol.master, c.currentTime, 0.03);
      musicBus.gain.setTargetAtTime(vol.music, c.currentTime, 0.03);
      sfxBus.gain.setTargetAtTime(vol.sfx, c.currentTime, 0.03);
    },
    duck,
    muffle(on) {
      muffled = on;
      if (ctx) musicFilter.frequency.setTargetAtTime(on ? 700 : 18000, ctx.currentTime, 0.12);
    },
    stopAll() {
      const c = ctx;
      wanted = null;
      if (!c) return;
      for (const v of [...voices]) stopVoice(v, c.currentTime);
      for (const p of [...players]) destroy(p);
    },
    stats: () => {
      const worst = warmWorst;
      warmWorst = 0;
      return {
        state: ctx?.state ?? 'none', voices: voices.length, track: players.find((p) => p.started && p.stopAt === null)?.id ?? null, sfxReady: sfxBuffers.size, samples: noteBuffers.size,
        reverbReady: ctx !== null && reverbFill === null, reverbPieces: reverbPlaced, warmWorstMs: Math.round(worst * 10) / 10,
      };
    },
    dispose() {
      disposed = true;
      if (timer !== null) clearInterval(timer);
      warmTimer?.();
      warmTimer = null;
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      for (const p of [...players]) destroy(p);
      void ctx?.close().catch(() => undefined);
      ctx = null;
    },
  };
}
