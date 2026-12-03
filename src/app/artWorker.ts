// 그림 작업자: 본 스레드 대신 그림을 만든다. 같은 설명이면 본 스레드와 픽셀이 같다(art는 결정적이다).
// 판 버전으로 열쇠를 붙여 IndexedDB에 남겨 두고, 다음 실행부터는 만들지 않고 꺼낸다(실패해도 만들어 준다).
import { createArt, type ArtMade, type ArtSpec } from '@/art';
import type { PixelBuf } from '@/core/contracts';

export type ToWorker =
  | { t: 'init'; index: number; version: string | null; idbBytes: number }
  | { t: 'make'; n: number; key: string; spec: ArtSpec };
export type FromWorker =
  | { t: 'ready'; ms: number; idb: boolean }
  | { t: 'made'; n: number; made: ArtMade | null; src: 'gen' | 'idb'; ms: number }
  | { t: 'fail'; n: number; error: string };

/** 작업자가 들고 있는 그림의 상한. 같은 적의 동작처럼 다른 그림이 기대는 것은 남아 있어야 빠르다 */
const KEEP_BYTES = 48_000_000;
const DB_NAME = 'tomato-art';
const STORE = 'sprites';
const META = 'meta';

interface Scope { postMessage(m: FromWorker): void; onmessage: ((e: MessageEvent<ToWorker>) => void) | null }
const scope = self as unknown as Scope;
const clock = (): number => performance.now();

const t0 = clock();
const art = createArt();
let version: string | null = null;
let budget = 0;
let db: IDBDatabase | null = null;
let dbOpen: Promise<IDBDatabase | null> = Promise.resolve(null);

/* ── IndexedDB(있으면) ── */

const req = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
/** 이 버전으로 저장된 열쇠. 없는 것은 묻지 않는다(쓰기와 읽기가 서로 기다리지 않게) */
let stored = new Set<string>();
function openDb(first: boolean): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined' || version === null) return Promise.resolve(null);
  return new Promise<IDBDatabase | null>((ok) => {
    let open: IDBOpenDBRequest;
    try { open = indexedDB.open(DB_NAME, 1); } catch { ok(null); return; }
    open.onupgradeneeded = () => { const d = open.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE); if (!d.objectStoreNames.contains(META)) d.createObjectStore(META); };
    open.onerror = () => ok(null);
    open.onblocked = () => ok(null);
    open.onsuccess = async () => {
      const d = open.result;
      try {
        // 버전이 바뀌었으면 첫 작업자가 지난 그림을 비운다(열쇠에 버전이 붙어 섞이지는 않는다)
        if (first) {
          const tx = d.transaction([STORE, META], 'readwrite'), meta = tx.objectStore(META);
          const was = await req(meta.get('version'));
          if (was !== version) { tx.objectStore(STORE).clear(); meta.put(version, 'version'); meta.put(0, 'bytes'); }
        }
        const keys = await req(d.transaction(STORE, 'readonly').objectStore(STORE).getAllKeys(IDBKeyRange.bound(`${version}|`, `${version}|￿`)));
        stored = new Set(keys.map((k) => String(k).slice(String(version).length + 1)));
      } catch { /* 열쇠를 못 읽으면 만들기만 한다 */ }
      ok(d);
    };
  });
}
async function lookup(key: string): Promise<ArtMade | null> {
  if (!db || !stored.has(key)) return null;
  try {
    const v = (await req(db.transaction(STORE, 'readonly').objectStore(STORE).get(`${version}|${key}`))) as ArtMade | undefined;
    return v && (v.k === 'sprite' || v.k === 'ground') ? v : null;
  } catch { return null; }
}
const sizeOf = (m: ArtMade): number => (m.k === 'ground' ? m.sheet.buf.data.length : m.sprite.frames.reduce((a, f) => a + f.data.length, 0));
/** 쓸 것을 모아 두었다가 할 일이 없을 때 한 번에 쓴다 */
const writes: { key: string; made: ArtMade; size: number }[] = [];
/** 쓰려고 들고 있는 양. 넘치면 버린다(다음 실행에 다시 만든다) */
const FLUSH_BYTES = 24_000_000, MAX_PENDING = 64_000_000;
let pendingBytes = 0;
let writing = false;
function flush(): void {
  if (!db || writing || writes.length === 0) return;
  const batch = writes.splice(0, 64), d = db;
  for (const w of batch) pendingBytes -= w.size;
  writing = true;
  try {
    const tx = d.transaction([STORE, META], 'readwrite'), meta = tx.objectStore(META), r = meta.get('bytes');
    r.onsuccess = () => {
      let used = typeof r.result === 'number' ? r.result : 0;
      for (const w of batch) {
        if (used + w.size > budget) break;
        tx.objectStore(STORE).put(w.made, `${version}|${w.key}`);
        stored.add(w.key);
        used += w.size;
      }
      meta.put(used, 'bytes');
    };
    tx.oncomplete = tx.onerror = tx.onabort = () => { writing = false; if (queue.length === 0) flush(); };
  } catch { writing = false; /* 저장소가 가득 찼거나 닫혔다. 다음 실행에 다시 만들면 된다 */ }
}

/* ── 만들기 ── */

/** 지연 프레임을 떼어 낸 평범한 값(구조화 복제가 getter를 부르지 않게) */
function plain(m: ArtMade): ArtMade {
  if (m.k === 'ground') return m;
  const s = m.sprite, frames: PixelBuf[] = [];
  for (let i = 0; i < s.frames.length; i++) frames.push(s.frames[i]);
  return { k: 'sprite', sprite: { frames, fps: s.fps, ax: s.ax, ay: s.ay, loop: s.loop } };
}

const queue: Extract<ToWorker, { t: 'make' }>[] = [];
let busy = false;
async function drain(): Promise<void> {
  if (busy) return;
  busy = true;
  try {
    await dbOpen;
    for (let job = queue.shift(); job; job = queue.shift()) {
      const start = clock();
      const hit = await lookup(job.key);
      if (hit) { scope.postMessage({ t: 'made', n: job.n, made: hit, src: 'idb', ms: clock() - start }); continue; }
      try {
        const made = art.make(job.spec), out = made && plain(made), ms = clock() - start;
        scope.postMessage({ t: 'made', n: job.n, made: out, src: 'gen', ms });
        if (out && db && budget > 0 && pendingBytes < MAX_PENDING) {
          const size = sizeOf(out);
          writes.push({ key: job.key, made: out, size });
          pendingBytes += size;
          if (pendingBytes > FLUSH_BYTES) flush();
        }
        art.sweep(KEEP_BYTES, []);
      } catch (e) {
        scope.postMessage({ t: 'fail', n: job.n, error: e instanceof Error ? e.message : String(e) });
      }
    }
  } finally { busy = false; }
  flush();
}

scope.onmessage = (e) => {
  const m = e.data;
  if (m.t === 'init') {
    version = m.version;
    budget = m.idbBytes;
    // 저장소가 늦게 열리면 기다리지 않고 만들기만 한다
    dbOpen = Promise.race([openDb(m.index === 0), new Promise<null>((ok) => setTimeout(() => ok(null), 1500))]).then((d) => (db = d));
    void dbOpen.then((d) => scope.postMessage({ t: 'ready', ms: clock() - t0, idb: d !== null }));
    return;
  }
  queue.push(m);
  void drain();
};
