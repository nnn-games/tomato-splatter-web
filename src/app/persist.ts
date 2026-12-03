// 저장 보관: 두 칸을 번갈아 쓰고 검사합으로 고른다. 저장할 수 없는 환경에서는 알리고 메모리로만 이어 간다.
import { hashString } from '@/core/rng';
import type { SaveData, Settings } from '@/core/contracts';

const SLOT = ['tomato-splatter/save-a', 'tomato-splatter/save-b'] as const;
const PREFS = 'tomato-splatter/prefs';
const PROBE = 'tomato-splatter/probe';
/** 두 칸을 모두 읽지 못했을 때 원문을 옮겨 두는 자리. 새 저장이 칸을 덮어도 남는다 */
export const BROKEN_KEY = 'tomato-splatter/broken';

interface Slot { seq: number; sum: number; by: string; body: string }
interface Parsed { save: SaveData; repaired: string[]; /** 옛 판의 저장을 지금 판으로 옮겼다 */ migrated?: boolean; /** 이번에 되살리지 못하고 복구 칸에 둔 장비 */ quarantined?: unknown[] }
export interface PersistHooks {
  parse(text: string, now: number): Parsed | null;
  serialize(save: SaveData): string;
  /** 쓰기가 처음 실패했을 때 한 번 */
  onFail(): void;
  /** 다른 창이 같은 저장을 쓰기 시작했을 때 한 번 */
  onForeign(): void;
}
export type LoadResult =
  | {
      save: SaveData; /** 고친 부분 */ repaired: string[]; /** 최신 칸이 깨져 앞선 저장을 썼다 */ fellBack: boolean; unreadable?: undefined;
      /** 옛 형식의 저장을 새 형식으로 옮겼다(고친 것과 따로 알린다) */ migrated?: boolean; /** 이번에 복구 칸으로 격리한 장비 수 */ quarantined?: number;
    }
  | {
      save: null;
      repaired: [];
      fellBack: false;
      /** 저장은 있었으나 두 칸 모두 읽지 못했다 */
      unreadable: true;
      /** 가장 최근 칸의 원문(본문을 꺼낼 수 있으면 본문) */
      raw: string;
      /** 원문을 BROKEN_KEY에 옮겨 두었다 */
      kept: boolean;
    };
export interface Persist {
  readonly available: boolean;
  load(): LoadResult | null;
  /** 이 초 안에 쓴다. 더 이른 예약이 있으면 그대로 둔다 */
  schedule(seconds: number): void;
  tick(dt: number): void;
  /** 예약이 있거나 force면 바로 쓴다. 쓰지 못했으면 false */
  flush(force?: boolean): boolean;
  setSource(get: () => SaveData | null): void;
  /** 손상된 것까지 포함해 지금 보관한 글. 오류 화면이 내보낸다 */
  raw(): string | null;
  clear(): void;
  prefs(): Partial<Settings> | null;
  savePrefs(settings: Settings): void;
  dispose(): void;
}

function probe(): Storage | null {
  try {
    const s = window.localStorage;
    s.setItem(PROBE, '1');
    s.removeItem(PROBE);
    return s;
  } catch {
    return null;
  }
}

export function createPersist(hooks: PersistHooks): Persist {
  const storage = probe();
  const me = Math.floor(performance.timeOrigin + performance.now()).toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  let seq = 0;
  let next: 0 | 1 = 0;
  let left = -1;
  let failed = false;
  let foreign = false;
  let source: () => SaveData | null = () => null;
  let last = '';

  function readSlot(i: 0 | 1): Slot | null {
    try {
      const text = storage?.getItem(SLOT[i]);
      if (!text) return null;
      const v = JSON.parse(text) as Partial<Slot>;
      if (typeof v.body !== 'string') return null;
      return { seq: typeof v.seq === 'number' ? v.seq : 0, sum: typeof v.sum === 'number' ? v.sum : 0, by: String(v.by ?? ''), body: v.body };
    } catch {
      return null;
    }
  }
  function parseSafe(body: string): Parsed | null {
    try {
      return hooks.parse(body, Date.now());
    } catch {
      return null;
    }
  }

  function load(): LoadResult | null {
    if (!storage) return null;
    const all = ([0, 1] as const).map((i) => ({ i, slot: readSlot(i), text: readText(i) }));
    const ordered = all.flatMap((s) => (s.slot ? [{ i: s.i, slot: s.slot }] : [])).sort((a, b) => b.slot.seq - a.slot.seq);
    seq = ordered[0]?.slot.seq ?? 0;
    // 검사합이 맞는 것부터, 그다음 깨졌더라도 읽히는 것을 쓴다.
    const sound = ordered.filter((s) => hashString(s.slot.body) === s.slot.sum);
    const rest = ordered.filter((s) => !sound.includes(s));
    const unreadable = all.some((s) => s.text !== null && !s.slot);
    for (const s of [...sound, ...rest]) {
      const parsed = parseSafe(s.slot.body);
      if (!parsed) continue;
      next = s.i === 0 ? 1 : 0;
      return { save: parsed.save, repaired: parsed.repaired, fellBack: unreadable || ordered[0] !== s, migrated: parsed.migrated === true, quarantined: parsed.quarantined?.length ?? 0 };
    }
    // 저장은 있었는데 하나도 읽지 못했다. 새 저장이 칸을 덮기 전에 원문을 따로 옮겨 둔다.
    const raws = [...ordered.map((s) => s.slot.body), ...all.filter((s) => s.text !== null && !s.slot).map((s) => s.text as string)];
    if (raws.length === 0) return null;
    return { save: null, repaired: [], fellBack: false, unreadable: true, raw: raws[0], kept: keepBroken(raws) };
  }
  function readText(i: 0 | 1): string | null {
    try {
      return storage?.getItem(SLOT[i]) ?? null;
    } catch {
      return null;
    }
  }
  function keepBroken(raws: string[]): boolean {
    try {
      storage?.setItem(BROKEN_KEY, JSON.stringify({ at: Date.now(), slots: raws }));
      return storage !== null;
    } catch {
      return false;
    }
  }

  function write(): boolean {
    const save = source();
    if (!save || foreign) return false;
    save.updated = Date.now();
    const body = hooks.serialize(save);
    last = body;
    if (!storage) return false;
    const slot: Slot = { seq: seq + 1, sum: hashString(body), by: me, body };
    const text = JSON.stringify(slot);
    try {
      storage.setItem(SLOT[next], text);
    } catch {
      // 자리가 모자라면 이번에 쓸 오래된 칸만 비우고 한 번 더 쓴다. 최신 칸은 건드리지 않는다.
      try {
        storage.removeItem(SLOT[next]);
        storage.setItem(SLOT[next], text);
      } catch {
        if (!failed) hooks.onFail();
        failed = true;
        return false;
      }
    }
    failed = false;
    seq++;
    next = next === 0 ? 1 : 0;
    return true;
  }

  function onStorage(e: StorageEvent): void {
    if (!e.key || !(SLOT as readonly string[]).includes(e.key) || !e.newValue || foreign || !source()) return;
    try {
      if ((JSON.parse(e.newValue) as Slot).by === me) return;
    } catch {
      return;
    }
    foreign = true;
    left = -1;
    hooks.onForeign();
  }
  window.addEventListener('storage', onStorage);

  return {
    available: storage !== null,
    load,
    schedule(seconds) {
      if (left < 0 || seconds < left) left = seconds;
    },
    tick(dt) {
      if (left < 0) return;
      left -= dt;
      if (left <= 0) {
        left = -1;
        write();
      }
    },
    flush(force = false) {
      if (left < 0 && !force) return true;
      left = -1;
      return write();
    },
    setSource(get) {
      source = get;
    },
    raw() {
      try {
        const save = source();
        if (save) return hooks.serialize(save);
      } catch {
        // 저장 자체가 깨졌으면 마지막으로 쓴 글을 준다.
      }
      if (last) return last;
      const slots = ([0, 1] as const).map(readSlot).filter((s): s is Slot => s !== null).sort((a, b) => b.seq - a.seq);
      return slots[0]?.body ?? null;
    },
    clear() {
      left = -1;
      last = '';
      foreign = false;
      for (const key of SLOT) {
        try {
          storage?.removeItem(key);
        } catch {
          // 지우지 못해도 다음 쓰기가 덮는다.
        }
      }
    },
    prefs() {
      try {
        const text = storage?.getItem(PREFS);
        const v: unknown = text ? JSON.parse(text) : null;
        return v && typeof v === 'object' ? (v as Partial<Settings>) : null;
      } catch {
        return null;
      }
    },
    savePrefs(settings) {
      try {
        storage?.setItem(PREFS, JSON.stringify(settings));
      } catch {
        // 설정만 잃는다. 게임 저장의 실패 안내가 따로 있다.
      }
    },
    dispose() {
      window.removeEventListener('storage', onStorage);
    },
  };
}

/** 보관한 설정 가운데 꼴이 맞는 값만 기본값 위에 얹는다 */
export function mergePrefs(base: Settings, prefs: Partial<Settings> | null): Settings {
  if (!prefs) return base;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(prefs)) {
    const want = (base as unknown as Record<string, unknown>)[k];
    if (want === undefined || typeof v !== typeof want || v === null) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    if (typeof want === 'object') {
      const merged: Record<string, unknown> = { ...(want as Record<string, unknown>) };
      for (const [kk, vv] of Object.entries(v as Record<string, unknown>)) {
        const w2 = (want as Record<string, unknown>)[kk];
        if (k === 'keys' ? typeof vv === 'string' : typeof vv === typeof w2) merged[kk] = vv;
      }
      out[k] = merged;
    } else out[k] = v;
  }
  return out as unknown as Settings;
}
