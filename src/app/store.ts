// 화면이 읽는 신호를 만들고 알림·배너의 줄과 수명을 관리한다. 문구 채우기 도구도 여기 있다.
import { signal, type Signal } from '@preact/signals';
import type { Quality, SaveData, Settings } from '@/core/contracts';
import type { AppStore, Toast } from './contract';

export type Banner = NonNullable<AppStore['banner']['value']>;
export interface BannerInput { title: string; sub?: string; tone: Banner['tone']; /** 보이는 시간(초) */ hold?: number }
export interface ToastExtra { icon?: string; quality?: Quality }

/** 배너가 겹칠 때 앞세우는 순서. 큰 쪽이 작은 쪽을 밀어낸다 */
const TONE_RANK: Record<Banner['tone'], number> = { loot: 1, school: 2, wave: 2, clear: 2, level: 3, boss: 4 };
// 보통은 화면이 먼저 접는다. 접지 못했을 때의 마지막 수명이다.
const TOAST_LIFE: Record<Toast['kind'], number> = { info: 8, good: 8, bad: 9, loot: 9, level: 9, achievement: 11 };
const TOAST_MAX = 5;
const BANNER_QUEUE = 3;

export interface StoreHandle {
  readonly store: AppStore;
  /** 저장이 제자리에서 바뀌었음을 바로 알린다 */
  bump(): void;
  /** 다음 프레임에 한 번만 알린다. 줍기처럼 몰리는 변화에 쓴다 */
  touch(): void;
  setSave(save: SaveData | null): void;
  toast(text: string, kind?: Toast['kind'], extra?: ToastExtra): void;
  dropToast(id: number): void;
  clearToasts(): void;
  banner(input: BannerInput): void;
  clearBanner(): void;
  /** 화면 시간으로 수명을 줄인다 */
  tick(dt: number): void;
}

export function createStore(settings: Settings): StoreHandle {
  const banner: Signal<Banner | null> = signal(null);
  const store: AppStore = {
    screen: signal('boot'),
    panel: signal(null),
    save: signal(null),
    rev: signal(0),
    hasSave: signal(false),
    settings: signal(settings),
    toasts: signal([]),
    tutorial: signal(null),
    prompt: signal(null),
    portals: signal([]),
    queue: signal(null),
    training: signal(null),
    world: signal(null),
    hudTick: signal(0),
    party: signal([]),
    summary: signal(null),
    loading: signal(null),
    device: signal('kbm'),
    confirm: signal(null),
    fps: signal(60),
    banner,
  };

  let seq = 1;
  let dirty = false;
  const lives = new Map<number, number>();
  let bannerLeft = 0;
  const waiting: BannerInput[] = [];

  function show(b: BannerInput): void {
    bannerLeft = b.hold ?? (b.tone === 'boss' ? 2.4 : b.tone === 'level' ? 1.5 : 1.7);
    banner.value = { id: seq++, title: b.title, sub: b.sub, tone: b.tone };
  }
  function dropToast(id: number): void {
    lives.delete(id);
    const next = store.toasts.value.filter((t) => t.id !== id);
    if (next.length !== store.toasts.value.length) store.toasts.value = next;
  }

  return {
    store,
    bump() {
      dirty = false;
      store.rev.value++;
    },
    touch() {
      dirty = true;
    },
    setSave(save) {
      store.save.value = save;
      store.hasSave.value = save !== null;
      if (save) store.settings.value = save.settings;
      dirty = false;
      store.rev.value++;
    },
    toast(text, kind = 'info', extra = {}) {
      const list = store.toasts.value;
      // 같은 문구가 남아 있으면 새로 쌓지 않고 수명만 늘린다.
      const same = list.find((t) => t.text === text && t.kind === kind);
      if (same) {
        lives.set(same.id, TOAST_LIFE[kind]);
        return;
      }
      const t: Toast = { id: seq++, kind, text, ...extra };
      lives.set(t.id, TOAST_LIFE[kind]);
      const next = [...list, t];
      while (next.length > TOAST_MAX) {
        // 성취·레벨 알림은 마지막까지 남긴다.
        const i = next.findIndex((x) => x.kind === 'info' || x.kind === 'loot');
        const [gone] = next.splice(i >= 0 && i < next.length - 1 ? i : 0, 1);
        lives.delete(gone.id);
      }
      store.toasts.value = next;
    },
    dropToast,
    clearToasts() {
      lives.clear();
      store.toasts.value = [];
    },
    banner(input) {
      const now = banner.value;
      if (!now || TONE_RANK[input.tone] >= TONE_RANK[now.tone] + (bannerLeft > 1 ? 1 : 0)) {
        show(input);
        return;
      }
      waiting.push(input);
      waiting.sort((a, b) => TONE_RANK[b.tone] - TONE_RANK[a.tone]);
      waiting.length = Math.min(waiting.length, BANNER_QUEUE);
    },
    clearBanner() {
      waiting.length = 0;
      bannerLeft = 0;
      banner.value = null;
    },
    tick(dt) {
      if (dirty) {
        dirty = false;
        store.rev.value++;
      }
      if (lives.size > 0) {
        let expired = false;
        for (const [id, left] of lives) {
          if (left <= dt) expired = true;
          lives.set(id, left - dt);
        }
        if (expired) {
          for (const [id, left] of lives) if (left <= 0) lives.delete(id);
          store.toasts.value = store.toasts.value.filter((t) => lives.has(t.id));
        }
      }
      if (banner.value) {
        bannerLeft -= dt;
        if (bannerLeft <= 0) {
          const next = waiting.shift();
          if (next) show(next);
          else banner.value = null;
        }
      }
    },
  };
}

/* ───────────────────────── 문구 채우기 ───────────────────────── */

/** 마지막 글자의 받침 번호. 없으면 0, ㄹ은 8, 한글·숫자가 아니면 -1 */
function coda(word: string): number {
  const clean = word.replace(/[^0-9A-Za-z가-힣]+$/u, '');
  const ch = clean.charCodeAt(clean.length - 1);
  if (ch >= 0xac00 && ch <= 0xd7a3) return (ch - 0xac00) % 28;
  if (ch >= 48 && ch <= 57) return [1, 8, 0, 1, 0, 0, 1, 8, 8, 0][ch - 48];
  return -1;
}
const JOSA: readonly { mark: string; with: string; without: string; rieul?: boolean }[] = [
  { mark: '(으)로', with: '으로', without: '로', rieul: true },
  { mark: '이(가)', with: '이', without: '가' },
  { mark: '을(를)', with: '을', without: '를' },
  { mark: '은(는)', with: '은', without: '는' },
  { mark: '와(과)', with: '과', without: '와' },
];
/** 두 꼴을 함께 적은 조사를 앞말의 받침에 맞춘다 */
export function josa(text: string): string {
  let out = text;
  for (const j of JOSA) {
    for (let at = out.indexOf(j.mark); at >= 0; at = out.indexOf(j.mark, at + 1)) {
      const c = coda(out.slice(0, at));
      if (c < 0) continue;
      const word = c > 0 && !(j.rieul && c === 8) ? j.with : j.without;
      out = out.slice(0, at) + word + out.slice(at + j.mark.length);
    }
  }
  return out;
}
export function fill(text: string, values: Record<string, string | number> = {}): string {
  return josa(text.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all)));
}
/** 초를 "1시간 20분"처럼 */
export function timeText(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s}초`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 && m < 10 ? `${m}분 ${s % 60}초` : `${m}분`;
  return m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${Math.floor(m / 60)}시간`;
}
