// 악보 표기와 해석. 글자 악보를 시각이 적힌 음표 목록으로 바꾼다. DOM 없음.
//
// 선율: 'C D E' 는 가운데 도 옥타브, 'c d e' 는 한 옥타브 위, 쉼표(,)는 아래로 작은따옴표(')는 위로 한 옥타브.
//       뒤의 숫자는 8분음표 몇 개인지('c3'), '/'는 절반. ^ 올림 _ 내림 = 제자리(그 음에만). z 쉼. | 마디.
// 화음: 'Dm | Bb C | F/A' 한 마디에 여럿이면 똑같이 나눈다.
// 저음 무늬(16분음표 한 칸): R 근음 8 옥타브 위 근음 L 옥타브 아래 5 다섯째 3 셋째 7 일곱째(없으면 여섯째) a 다음 근음 반음 아래 - 이음 . 쉼
// 분산 무늬: 0~9 화음 구성음(넘치면 옥타브 위) - 이음 . 쉼.   화음 무늬: x 강 o 약 - 이음 . 쉼
// 타악 무늬: X 강 x 보통 o 약 , 아주 약 . 쉼
import { createRng, hashString } from '@/core/rng';
import { ARENA_MUSIC, type MusicId } from './ids';
import type { DrumId, InstId } from './instruments';

export interface PartDef {
  kind: 'melody' | 'bass' | 'arp' | 'chord';
  inst: InstId;
  /** 되풀이나 변형에서 바꿔 쓰는 악기 */
  alt?: InstId;
  vol: number;
  pan?: number;
  rev?: number;
  dly?: number;
  /** 이 강도부터 들린다(0~1) */
  from?: number;
  /** 반음 이동 */
  shift?: number;
  /** 화음·분산·저음이 놓일 가운데 음 */
  center?: number;
  /** 음표 길이 비율 */
  gate?: number;
}
export interface LaneDef { d: DrumId; vol: number; pan?: number; rev?: number; from?: number }
export interface SectionDef {
  ch: string;
  /** 파트 이름 → 선율 또는 무늬. 없으면 트랙 기본 무늬, null이면 쉼 */
  p?: Record<string, string | null>;
  /** 드럼 묶음 이름. null이면 쉼 */
  dr?: string | null;
}
export interface TrackDef {
  id: MusicId;
  title: string;
  key: string;
  bpm: number;
  /** 한 마디의 16분음표 수(4/4 = 16) */
  steps: number;
  /** 선율 글자에 붙는 조표. 'Bb Eb' */
  sig: string;
  /** 짝수 번째 8분음표(또는 16분음표)를 미는 비율 0~0.33 */
  swing?: number;
  swingUnit?: 1 | 2;
  /** 사람이 치는 듯한 흔들림(초) */
  human?: number;
  gain: number;
  reverb: number;
  /** 메아리 길이(16분음표 수)와 되먹임 */
  echo: readonly [number, number];
  parts: Record<string, PartDef>;
  /** 파트의 기본 무늬 */
  base: Record<string, string>;
  kit: Record<string, LaneDef>;
  /** 드럼 묶음: 줄 이름 → 마디별 무늬('|' 로 나눔) */
  drums: Record<string, Record<string, string>>;
  sections: Record<string, SectionDef>;
  /** 'A A:xc B' — x 대체 악기, c 화음 선율 덧붙임, o 선율 옥타브 위, u 아래, n 선율 없음, q 드럼 없이 조용히, d 저음 없이 */
  form: string;
}
export interface Note { /** 시작·길이(초) */ t: number; d: number; midi: number; v: number }
export interface CompiledPart { name: string; inst?: InstId; drum?: DrumId; vol: number; pan: number; rev: number; dly: number; from: number; notes: Note[] }
export interface CompiledTrack { id: MusicId; seconds: number; bars: number; barSeconds: number; stepSeconds: number; gain: number; reverb: number; echoSeconds: number; echoFeedback: number; parts: CompiledPart[] }

const LETTER: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const LETTERS = 'CDEFGAB';

export interface MelodyNote { step: number; len: number; midi: number; /** 조 안의 글자 위치(7음계 번호). 임시표가 붙으면 -1 */ deg: number }
export class ScoreError extends Error {}

export function signature(sig: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sig.split(/\s+/)) if (s) out[s[0]] = s[1] === 'b' ? -1 : 1;
  return out;
}

export function parseMelody(text: string, steps: number, sig: string): { notes: MelodyNote[]; bars: number } {
  const key = signature(sig);
  const notes: MelodyNote[] = [];
  const bars = text.split('|').map((b) => b.trim()).filter((b) => b.length > 0);
  const re = /([\^_=]?)([A-Ga-gz])([,']*)(\d*)(\/?)(\d*)/g;
  bars.forEach((bar, bi) => {
    let at = 0;
    let used = 0;
    for (const m of bar.matchAll(re)) {
      used += m[0].length;
      const num = m[4] ? Number(m[4]) : 1;
      const den = m[5] ? (m[6] ? Number(m[6]) : 2) : 1;
      const len = (num / den) * 2;
      if (m[2] !== 'z') {
        const up = m[2].toUpperCase();
        let oct = m[2] === up ? 0 : 1;
        for (const c of m[3]) oct += c === "'" ? 1 : -1;
        const acc = m[1] === '^' ? 1 : m[1] === '_' ? -1 : m[1] === '=' ? 0 : (key[up] ?? 0);
        notes.push({ step: bi * steps + at, len, midi: 60 + oct * 12 + LETTER[up] + acc, deg: m[1] ? -1 : LETTERS.indexOf(up) + oct * 7 });
      }
      at += len;
    }
    if (used !== bar.replace(/\s/g, '').length) throw new ScoreError(`읽지 못한 글자: "${bar}"`);
    if (Math.abs(at - steps) > 1e-6) throw new ScoreError(`마디 길이 ${at / 2} ≠ ${steps / 2}: "${bar}"`);
  });
  return { notes, bars: bars.length };
}

export interface Chord { root: number; tones: number[]; bass: number; name: string }
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus2: [0, 2, 7], sus4: [0, 5, 7], dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], aug: [0, 4, 8], '5': [0, 7], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '9': [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14],
};
export function parseChord(name: string): Chord {
  const m = /^([A-G])([b#]?)([^/]*)(?:\/([A-G])([b#]?))?$/.exec(name);
  if (!m) throw new ScoreError(`화음을 읽지 못함: ${name}`);
  const pc = (l: string, a: string): number => (LETTER[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + 12) % 12;
  const tones = QUALITY[m[3]];
  if (!tones) throw new ScoreError(`모르는 화음 종류: ${name}`);
  const root = pc(m[1], m[2]);
  return { root, tones, bass: m[4] ? pc(m[4], m[5]) : root, name };
}
export function parseChords(text: string, steps: number): { chord: Chord; step: number; len: number }[] {
  const out: { chord: Chord; step: number; len: number }[] = [];
  text.split('|').map((b) => b.trim()).filter(Boolean).forEach((bar, bi) => {
    const names = bar.split(/\s+/);
    const len = steps / names.length;
    names.forEach((n, i) => out.push({ chord: parseChord(n), step: bi * steps + i * len, len }));
  });
  return out;
}
/** 무늬를 마디 배열로. 길이가 모자라거나 넘치면 오류 */
export function parsePattern(text: string, steps: number, allowed: RegExp): string[] {
  return text.split('|').map((b) => b.replace(/\s/g, '')).filter(Boolean).map((b) => {
    if (b.length !== steps) throw new ScoreError(`무늬 길이 ${b.length} ≠ ${steps}: "${b}"`);
    if (!allowed.test(b)) throw new ScoreError(`무늬 글자 오류: "${b}"`);
    return b;
  });
}
export interface FormEntry { name: string; flags: string }
export function parseForm(form: string): FormEntry[] {
  return form.split(/\s+/).filter(Boolean).map((s) => ({ name: s.split(':')[0], flags: s.split(':')[1] ?? '' }));
}
/** 길이 1 이상인 이음 길이 */
function hold(pat: string, i: number): number {
  let n = 1;
  while (i + n < pat.length && pat[i + n] === '-') n++;
  return n;
}
const nearest = (pc: number, center: number): number => {
  const base = Math.round((center - pc) / 12) * 12 + pc;
  return base;
};
/** 앞 화음과 가장 가깝게 놓은 화음 */
function voicing(c: Chord, prev: number[] | null, center: number): number[] {
  const pcs = [...new Set(c.tones.map((t) => (c.root + t) % 12))].slice(0, 4);
  let best: number[] = [];
  let bestCost = Infinity;
  for (let inv = 0; inv < pcs.length; inv++) {
    for (const oct of [-12, 0, 12]) {
      let last = nearest(pcs[inv], center) + oct;
      const v = [last];
      for (let k = 1; k < pcs.length; k++) {
        const pc = pcs[(inv + k) % pcs.length];
        let m = last + (((pc - last) % 12) + 12) % 12;
        if (m === last) m += 12;
        v.push(m);
        last = m;
      }
      const mid = (v[0] + v[v.length - 1]) / 2;
      let cost = Math.abs(mid - center) * 0.8;
      if (prev) for (const n of v) cost += Math.min(...prev.map((p) => Math.abs(p - n)));
      if (cost < bestCost) {
        bestCost = cost;
        best = v;
      }
    }
  }
  return best;
}

/** 전장에서는 쉬는 동안(강도 0.2 아래) 박을 거두고 분위기 소리만 남긴다 */
const BEAT_FROM = 0.24;
const AMBIENT = new Set<DrumId>(['waveWash', 'wind', 'thunder', 'glassHit', 'bubble', 'bone', 'anvil', 'anvilLo', 'tick', 'tock', 'gear', 'page', 'sub', 'drop', 'steam', 'swell', 'timpani', 'dum', 'ka', 'block', 'blockLo']);

/** pass: 몇 번째 되풀이인가. 되풀이마다 악기·장식·드럼이 조금씩 달라진다 */
export function compileTrack(def: TrackDef, pass = 0): CompiledTrack {
  const stepSec = 60 / def.bpm / 4;
  const arena = (ARENA_MUSIC as readonly string[]).includes(def.id);
  const rng = createRng(hashString(def.id) + pass * 7919);
  const parts = new Map<string, CompiledPart>();
  const part = (name: string, inst: InstId | undefined, drum: DrumId | undefined, o: { vol: number; pan?: number; rev?: number; dly?: number; from?: number }): CompiledPart => {
    const key = `${name}/${inst ?? drum}`;
    let p = parts.get(key);
    if (!p) parts.set(key, (p = { name, inst, drum, vol: o.vol, pan: o.pan ?? 0, rev: o.rev ?? 0.2, dly: o.dly ?? 0, from: o.from ?? 0, notes: [] }));
    return p;
  };
  const swingUnit = def.swingUnit ?? 2;
  const time = (step: number): number => {
    if (!def.swing) return step * stepSec;
    const u = step / swingUnit;
    const i = Math.floor(u);
    const f = u - i;
    // 짝의 뒤 칸을 늦춘다.
    const pos = i % 2 === 0 ? i + f * (1 + def.swing) : i + def.swing + f * (1 - def.swing);
    return pos * swingUnit * stepSec;
  };
  const human = (): number => (def.human ? (rng.next() - 0.5) * def.human : 0);
  const put = (p: CompiledPart, step: number, len: number, midi: number, v: number, gate = 1): void => {
    const t = Math.max(0, time(step) + human());
    const d = Math.max(0.04, (time(step + len) - time(step)) * gate);
    p.notes.push({ t, d, midi, v: Math.max(0.05, Math.min(1, v * (0.94 + rng.next() * 0.12))) });
  };

  const form = parseForm(def.form);
  let barBase = 0;
  const prevV: Record<string, number[]> = {};
  const timeline = form.map((f) => {
    const s = def.sections[f.name];
    if (!s) throw new ScoreError(`${def.id}: 구간 없음 ${f.name}`);
    return { f, s, chords: parseChords(s.ch, def.steps) };
  });
  timeline.forEach(({ f, s, chords }, fi) => {
    const bars = s.ch.split('|').filter((b) => b.trim()).length;
    const base = barBase * def.steps;
    const has = (c: string): boolean => f.flags.includes(c);
    const nextRoot = (i: number): number => (chords[i + 1]?.chord ?? timeline[(fi + 1) % timeline.length].chords[0].chord).bass;

    for (const [name, pd] of Object.entries(def.parts)) {
      const src = s.p && name in s.p ? s.p[name] : (def.base[name] ?? null);
      if (src === null || src === undefined) continue;
      if (pd.kind === 'bass' && has('d')) continue;
      if (pd.kind === 'melody') {
        if (has('n') && name === 'lead') continue;
        const swap = has('x') !== (pass % 2 === 1 && !has('q'));
        const inst = swap && pd.alt ? pd.alt : pd.inst;
        const p = part(name, inst, undefined, pd);
        const { notes, bars: mb } = parseMelody(src, def.steps, def.sig);
        if (bars % mb !== 0) throw new ScoreError(`${def.id}/${f.name}/${name}: 선율 ${mb}마디, 구간 ${bars}마디`);
        const shift = (pd.shift ?? 0) + (name === 'lead' ? (has('o') ? 12 : 0) - (has('u') ? 12 : 0) : 0);
        const gate = pd.gate ?? 0.94;
        const soft = has('q') ? 0.75 : 1;
        for (let rep = 0; rep * mb < bars; rep++) {
          for (const n of notes) {
            const step = base + rep * mb * def.steps + n.step;
            const accent = n.step % (def.steps / 2) === 0 ? 0.92 : n.step % 4 === 0 ? 0.84 : 0.74;
            put(p, step, n.len, n.midi + shift, accent * soft, gate);
            if (name === 'lead' && has('c') && n.deg >= 0 && n.len >= 2) {
              // 화음에 맞는 아래 3도 또는 4도.
              const local = n.step + rep * mb * def.steps;
              const ch = chords.find((c) => local >= c.step && local < c.step + c.len)?.chord;
              const key = signature(def.sig);
              const at = (d: number): number => {
                const o = Math.floor(d / 7);
                const l = LETTERS[((d % 7) + 7) % 7];
                return 60 + o * 12 + LETTER[l] + (key[l] ?? 0);
              };
              const inCh = (m: number): boolean => !!ch && ch.tones.some((t) => (ch.root + t) % 12 === ((m % 12) + 12) % 12);
              const cand = [2, 3, 5].map((k) => at(n.deg - k));
              const pick = cand.find(inCh);
              if (pick !== undefined) put(part(`${name}Harm`, pd.alt ?? pd.inst, undefined, { ...pd, vol: pd.vol * 0.5, pan: -(pd.pan ?? 0) - 0.25, from: Math.max(0.55, pd.from ?? 0) }), step, n.len, pick + shift, accent * 0.8 * soft, gate);
            }
          }
        }
        continue;
      }
      if (pd.kind === 'bass') {
        const pats = parsePattern(src, def.steps, /^[R8L537a.\-]+$/);
        const p = part(name, pass % 2 === 1 && pd.alt ? pd.alt : pd.inst, undefined, pd);
        for (let b = 0; b < bars; b++) {
          const pat = pats[b % pats.length];
          for (let i = 0; i < pat.length; i++) {
            const c = pat[i];
            if (c === '.' || c === '-') continue;
            const step = b * def.steps + i;
            const ci = chords.findIndex((x) => step >= x.step && step < x.step + x.len);
            const ch = chords[ci].chord;
            const root = nearest(ch.bass, pd.center ?? 38);
            const third = ch.tones.length > 1 && (ch.tones[1] === 3 || ch.tones[1] === 4) ? ch.tones[1] : 7;
            const seventh = ch.tones.find((t) => t === 10 || t === 11) ?? 9;
            const off = ch.root - ch.bass;
            const m = c === 'R' ? root : c === '8' ? root + 12 : c === 'L' ? root - 12 : c === '5' ? root + (off ? 0 : 7) : c === '3' ? root + (off ? 0 : third) : c === '7' ? root + (off ? 0 : seventh) : nearest(nextRoot(ci), pd.center ?? 38) - 1;
            put(p, base + step, hold(pat, i), m + (pd.shift ?? 0), i % 4 === 0 ? 0.9 : 0.76, pd.gate ?? 0.92);
          }
        }
        continue;
      }
      if (pd.kind === 'arp') {
        const pats = parsePattern(src, def.steps, /^[0-9.\-]+$/);
        const p = part(name, has('x') && pd.alt ? pd.alt : pd.inst, undefined, pd);
        for (let b = 0; b < bars; b++) {
          const pat = pats[b % pats.length];
          for (let i = 0; i < pat.length; i++) {
            if (pat[i] < '0' || pat[i] > '9') continue;
            const step = b * def.steps + i;
            const ch = chords.find((x) => step >= x.step && step < x.step + x.len)!.chord;
            const tones = ch.tones.map((t) => t % 12).sort((x, y) => x - y);
            const k = Number(pat[i]);
            const root = nearest(ch.root, (pd.center ?? 64) - 4);
            put(p, base + step, hold(pat, i), root + tones[k % tones.length] + 12 * Math.floor(k / tones.length) + (pd.shift ?? 0), i % 4 === 0 ? 0.82 : 0.64, pd.gate ?? 0.9);
          }
        }
        continue;
      }
      const pats = parsePattern(src, def.steps, /^[xo.\-]+$/);
      const p = part(name, pd.inst, undefined, pd);
      for (let b = 0; b < bars; b++) {
        const pat = pats[b % pats.length];
        for (let i = 0; i < pat.length; i++) {
          if (pat[i] !== 'x' && pat[i] !== 'o') continue;
          const step = b * def.steps + i;
          const ch = chords.find((x) => step >= x.step && step < x.step + x.len)!;
          // 음을 잇는 동안 화음이 바뀌면 그 자리에서 다시 친다.
          let left = hold(pat, i);
          let at = step;
          let cur = ch;
          while (left > 0) {
            const len = Math.min(left, cur.step + cur.len - at);
            const v: number[] = voicing(cur.chord, prevV[name] ?? null, pd.center ?? 62);
            prevV[name] = v;
            for (const m of v) put(p, base + at, len, m + (pd.shift ?? 0), pat[i] === 'x' ? 0.8 : 0.55, pd.gate ?? 1);
            left -= len;
            at += len;
            const next = chords.find((x) => at >= x.step && at < x.step + x.len);
            if (!next) break;
            cur = next;
          }
        }
      }
    }

    const group = s.dr === undefined ? 'main' : s.dr;
    if (group && !has('q')) {
      const g = def.drums[group];
      if (!g) throw new ScoreError(`${def.id}: 드럼 묶음 없음 ${group}`);
      const fill = def.drums.fill;
      for (let b = 0; b < bars; b++) {
        const isFill = !!fill && b === bars - 1 && bars >= 4;
        const lanes = isFill ? { ...g, ...fill } : g;
        for (const [lane, text] of Object.entries(lanes)) {
          const ld = def.kit[lane];
          if (!ld) throw new ScoreError(`${def.id}: 타악기 없음 ${lane}`);
          const pats = parsePattern(text, def.steps, /^[Xxo,.]+$/);
          const pat = pats[b % pats.length];
          const p = part(`dr.${lane}`, undefined, ld.d, { ...ld, from: ld.from ?? (arena && !AMBIENT.has(ld.d) ? BEAT_FROM : 0) });
          for (let i = 0; i < pat.length; i++) {
            const v = pat[i] === 'X' ? 1 : pat[i] === 'x' ? 0.78 : pat[i] === 'o' ? 0.5 : pat[i] === ',' ? 0.3 : 0;
            // 되풀이에서는 약한 타격이 가끔 빠지거나 바뀐다.
            if (v === 0 || (pass > 0 && v < 0.4 && rng.chance(0.2))) continue;
            put(p, base + b * def.steps + i, 1, i % 2, v);
          }
        }
      }
      // 구간 첫 박의 심벌.
      if (def.kit.c && barBase > 0 && bars >= 8) put(part('dr.c', undefined, def.kit.c.d, def.kit.c), base, 1, 0, 0.8);
    }
    barBase += bars;
  });

  const list = [...parts.values()];
  for (const p of list) p.notes.sort((a, b) => a.t - b.t);
  return {
    id: def.id,
    seconds: barBase * def.steps * stepSec,
    bars: barBase,
    barSeconds: def.steps * stepSec,
    stepSeconds: stepSec,
    gain: def.gain,
    reverb: def.reverb,
    echoSeconds: def.echo[0] * stepSec,
    echoFeedback: def.echo[1],
    parts: list,
  };
}
