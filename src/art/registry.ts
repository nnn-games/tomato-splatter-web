// 스프라이트 레지스트리: id(정확히 일치 또는 접두 규칙)로 생성 함수를 모으고 필요할 때 만들어 캐시한다. 애니메이션 헬퍼.
//
// 그림 모듈의 약속: 각 파일(src/art/<이름>.ts)은 `export function register(reg: ArtRegistry): void`를 내보낸다.
// contact-sheet는 src/art 아래 모든 파일의 register를 스스로 부르고, art/index.ts의 createArt는 그것들을 명시해 부른다.

import type { PixelBuf, Sprite } from '@/core/contracts';
import { createBuf, rect, M } from './core';

/* ───────────────────────── 스프라이트 만들기 ───────────────────────── */

export interface SpriteOpts { fps?: number; loop?: boolean; /** 발밑 기준점(픽셀). 기본 가로 가운데, 맨 아래에서 1픽셀 위 */ ax?: number; ay?: number }

/** 프레임들을 스프라이트로 묶는다. 크기가 다르면 예외(기준점이 어긋나므로). */
export function sprite(frames: readonly PixelBuf[], opts: SpriteOpts = {}): Sprite {
  if (frames.length === 0) throw new Error('프레임이 없다');
  const { w, h } = frames[0];
  for (const f of frames) if (f.w !== w || f.h !== h) throw new Error(`프레임 크기가 다르다: ${w}x${h} / ${f.w}x${f.h}`);
  return { frames: [...frames], fps: opts.fps ?? 8, ax: opts.ax ?? Math.floor(w / 2), ay: opts.ay ?? h - 1, loop: opts.loop ?? frames.length > 1 };
}
/** 움직이지 않는 그림 한 장. */
export const still = (buf: PixelBuf, opts: SpriteOpts = {}): Sprite => sprite([buf], { fps: 1, loop: false, ...opts });
/**
 * n프레임을 그려 묶는다. draw의 t는 반복(loop 기본 true)이면 i/n(마지막이 처음과 겹치지 않음), 한 번 재생이면 i/(n-1)(끝이 1).
 * 예: animate(4, (t) => drawBody(Math.sin(t * Math.PI * 2)), { fps: 6 })
 */
export function animate(n: number, draw: (t: number, i: number) => PixelBuf, opts: SpriteOpts = {}): Sprite {
  const loop = opts.loop ?? true;
  return sprite(Array.from({ length: n }, (_, i) => draw(loop ? i / n : n === 1 ? 0 : i / (n - 1), i)), { ...opts, loop });
}
/** 앞으로 갔다 되돌아오는 순서로 편다(0 1 2 3 2 1). */
export const pingPong = <X>(list: readonly X[]): X[] => [...list, ...list.slice(1, -1).reverse()];
/** 스프라이트의 모든 프레임을 바꾼 새 스프라이트(색 바꾸기·좌우 반전 뒤 기준점 조정 등). 크기가 바뀌면 opts로 기준점을 다시 준다. */
export const mapFrames = (s: Sprite, fn: (f: PixelBuf, i: number) => PixelBuf, opts: SpriteOpts = {}): Sprite =>
  sprite(s.frames.map(fn), { fps: s.fps, loop: s.loop, ax: s.ax, ay: s.ay, ...opts });
/** 지난 시간(초)에 보일 프레임. 반복이 아니면 마지막에서 멈춘다. */
export function frameAt(s: Sprite, seconds: number): PixelBuf {
  const i = Math.floor(Math.max(0, seconds) * s.fps);
  return s.frames[s.loop ? i % s.frames.length : Math.min(i, s.frames.length - 1)];
}
/** 진행률(0~1)에 보일 프레임. 공격처럼 길이가 바뀌는 동작에 쓴다. */
export const frameAtProgress = (s: Sprite, p: number): PixelBuf => s.frames[Math.min(s.frames.length - 1, Math.max(0, Math.floor(p * s.frames.length)))];

/* ───────────────────────── 시간 곡선 ───────────────────────── */

export const ease = {
  linear: (t: number): number => t,
  in: (t: number): number => t * t,
  out: (t: number): number => 1 - (1 - t) * (1 - t),
  inOut: (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2),
  /** 빠르게 튀어 나가 멈춤(타격) */ outQuint: (t: number): number => 1 - (1 - t) ** 5,
  /** 살짝 지나쳤다 돌아옴 */ outBack: (t: number): number => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  /** 통통 튐 */ bounce: (t: number): number => Math.abs(Math.cos(t * Math.PI * 2.5)) * (1 - t),
} as const;
/** 0→1→0 사인 한 봉우리. */
export const bump = (t: number): number => Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
/** -1~1 사인파. 반복 애니메이션용(t 0~1이 한 바퀴). */
export const wave = (t: number, phase = 0): number => Math.sin((t + phase) * Math.PI * 2);
/** 시각-값 표를 보간한다. keys([[0,0],[0.3,-4],[0.45,8],[1,0]], t, ease.out) */
export function keys(track: readonly (readonly [number, number])[], t: number, curve: (t: number) => number = ease.inOut): number {
  if (t <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [t0, v0] = track[i - 1], [t1, v1] = track[i];
    if (t <= t1) return v0 + (v1 - v0) * curve(t1 === t0 ? 1 : (t - t0) / (t1 - t0));
  }
  return track[track.length - 1][1];
}
/** 부피를 지키는 찌그러짐. k>0이면 납작, k<0이면 길쭉. 반지름·stretch에 곱한다. */
export const squash = (k: number): { sx: number; sy: number } => ({ sx: 1 + k, sy: 1 / (1 + k) });

/* ───────────────────────── 레지스트리 ───────────────────────── */

/** 생성 결과. 버퍼만 주면 still로, 배열이면 sprite로 감싼다. */
export type Made = Sprite | PixelBuf | readonly PixelBuf[];
/** rest는 접두사 뒤의 나머지('weapon/' 규칙에서 'weapon/axe/iron'이면 'axe/iron') */
export type Maker = (rest: string, id: string) => Made;
export interface PrefixOpts { /** ids()와 시트에 보일 나머지 목록. match가 없으면 has()도 이 목록으로 답한다 */ ids?: () => readonly string[]; /** 만들 수 있는 나머지인지 */ match?: (rest: string) => boolean }

const toSprite = (m: Made): Sprite => (Array.isArray(m) ? sprite(m) : 'frames' in m ? (m as Sprite) : still(m as PixelBuf));

/** 없는 그림 자리: 눈에 띄는 분홍 체크 16×16 */
function missingSprite(): Sprite {
  const b = createBuf(16, 16, M('dusk'));
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) if ((x + y) % 2 === 0) rect(b, x * 8, y * 8, 8, 8, M('rose3'));
  return still(b);
}

export class ArtRegistry {
  private readonly exact = new Map<string, Maker>();
  private readonly prefixes: { prefix: string; make: Maker; opts: PrefixOpts }[] = [];
  private readonly cache = new Map<string, Sprite>();
  private readonly fallback = missingSprite();
  /** get에서 찾지 못했거나 만들다 실패한 id와 이유 */
  readonly missing = new Map<string, string>();

  /** id 하나를 등록한다. 겹치면 예외(실수를 일찍 알린다). */
  add(id: string, make: Maker): this {
    if (this.exact.has(id)) throw new Error(`이미 등록된 그림: ${id}`);
    this.exact.set(id, make);
    return this;
  }
  /** 여러 개를 한 번에. 키 앞에 prefix를 붙인다. reg.addAll('icon/gem/', { ruby: () => buf }) */
  addAll(prefix: string, makers: Readonly<Record<string, Maker>>): this {
    for (const [id, make] of Object.entries(makers)) this.add(prefix + id, make);
    return this;
  }
  /** 접두 규칙. 정확한 id가 먼저고, 규칙끼리는 긴 접두사가 먼저다. */
  prefix(prefix: string, make: Maker, opts: PrefixOpts = {}): this {
    this.prefixes.push({ prefix, make, opts });
    this.prefixes.sort((a, b) => b.prefix.length - a.prefix.length);
    return this;
  }
  private rule(id: string): { make: Maker; rest: string } | null {
    const e = this.exact.get(id);
    if (e) return { make: e, rest: id };
    for (const { prefix, make, opts } of this.prefixes) {
      if (!id.startsWith(prefix)) continue;
      const rest = id.slice(prefix.length);
      if (opts.match ? opts.match(rest) : opts.ids ? opts.ids().includes(rest) : true) return { make, rest };
    }
    return null;
  }
  has(id: string): boolean { return this.cache.has(id) || this.rule(id) !== null; }
  /** 처음 부를 때 만들고 캐시한다. 없거나 실패하면 분홍 체크를 주고 missing에 남긴다. */
  get(id: string): Sprite {
    const hit = this.cache.get(id);
    if (hit) return hit;
    let made = this.fallback;
    const rule = this.rule(id);
    if (!rule) this.missing.set(id, '등록되지 않음');
    else
      try { made = toSprite(rule.make(rule.rest, id)); }
      catch (e) { this.missing.set(id, e instanceof Error ? (e.stack ?? e.message) : String(e)); }
    this.cache.set(id, made);
    return made;
  }
  /** 등록하지 않은 조합(외모 × 동작 등)을 키로 캐시한다. ArtLibrary.hero·weapon·itemIcon 구현에 쓴다. */
  memo(key: string, make: () => Made): Sprite {
    let hit = this.cache.get(key);
    if (!hit) this.cache.set(key, (hit = toSprite(make())));
    return hit;
  }
  /** 알려진 모든 id(접두 규칙은 ids가 있는 것만), 정렬. */
  ids(prefix = ''): string[] {
    const all = new Set(this.exact.keys());
    for (const p of this.prefixes) for (const rest of p.opts.ids?.() ?? []) all.add(p.prefix + rest);
    return [...all].filter((id) => id.startsWith(prefix)).sort();
  }
  /** 캐시를 비운다(prefix로 시작하는 것만). */
  forget(prefix = ''): void { for (const k of [...this.cache.keys()]) if (k.startsWith(prefix)) this.cache.delete(k); }
  /** 만들지 않고 캐시만 본다 */
  peek(id: string): Sprite | undefined { return this.cache.get(id); }
  /** 다른 곳(작업자·저장소)에서 만든 결과를 캐시에 넣는다. 같은 id를 여기서 만든 것과 픽셀이 같아야 한다 */
  put(id: string, s: Sprite): void { this.cache.set(id, s); }
  /** id 하나만 버린다 */
  drop(id: string): void { this.cache.delete(id); }
}
export const createRegistry = (): ArtRegistry => new ArtRegistry();
