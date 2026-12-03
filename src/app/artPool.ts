// 그림 작업자 묶음: art의 ArtRemote를 작업자 여럿으로 채운다. 본 스레드는 맡기고 받기만 한다.
// 작은 우선순위 값부터, 같은 바탕 그림(적 동작과 그 그을린 변형)은 같은 작업자로 보낸다. 작업자가 없거나 죽으면 null을 돌려 본 스레드가 만든다.
import type { Art, ArtMade, ArtRemote, ArtSpec } from '@/art';
import type { FromWorker, ToWorker } from './artWorker';
import ArtWorker from './artWorker?worker&inline';

/** 작업자 하나에 한 번에 보내 두는 수(받는 동안 놀지 않게). 미리 만들기는 하나씩만 보내 급한 일이 그 뒤에 줄 서지 않게 한다 */
const DEPTH = 2;
/** IndexedDB에 남길 그림의 상한(바이트) */
const IDB_BYTES = 320_000_000;
/** 이 안에 아무 작업자도 준비되지 않으면 포기하고 본 스레드가 만든다 */
const START_TIMEOUT_MS = 12_000;

interface Task { key: string; spec: ArtSpec; priority: number; seq: number; family: string; done: ((m: ArtMade | null) => void)[]; at: number }
interface Slot { w: Worker; ready: boolean; alive: boolean; busy: Map<number, Task> }

export interface ArtPoolStats {
  workers: number; ready: number; queued: number; running: number;
  /** 작업자가 만든 수·저장소에서 꺼낸 수·실패 */ made: number; fromIdb: number; failed: number;
  /** 작업자들이 만드는 데 쓴 시간 합(ms) */ genMs: number; idbMs: number;
  idb: boolean; version: string | null; startMs: number;
}

/** 적·보스 동작에서 갈라져 나오는 그림(그을림·얼음·번쩍임·아이콘)은 바탕과 같은 가족이다 */
function familyOf(spec: ArtSpec, key: string): string {
  // 든 모습·바닥은 서로 기대지 않는다. 열쇠마다 따로라 어느 작업자든 맡는다
  if (spec.k !== 'get') return key;
  const id = spec.id.replace(/^vfx\/foe\/(?:char|ice|flash)\//, '');
  const m = /^(?:enemy|boss)\/([^/]+)\/idle$/.exec(id) ?? /^icon\/enemy\/([^/]+)$/.exec(id);
  return m ? `idle:${m[1]}` : id;
}

/** 이 페이지 코드의 지문. 코드가 바뀌면 저장해 둔 그림을 쓰지 않는다(개발 서버에서는 저장소를 쓰지 않는다) */
function buildVersion(): string | null {
  if (import.meta.env.DEV) return null;
  let text = '';
  for (const s of Array.from(document.scripts)) text += s.text;
  if (text.length < 100_000) return null;
  let h = 0x811c9dc5, g = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h = Math.imul(h ^ c, 16777619);
    g = Math.imul(g ^ c, 2246822507);
  }
  return `${text.length.toString(36)}-${(h >>> 0).toString(36)}-${(g >>> 0).toString(36)}`;
}

export class ArtPool implements ArtRemote {
  private readonly slots: Slot[] = [];
  private readonly queue: Task[] = [];
  private readonly byKey = new Map<string, Task>();
  private readonly owner = new Map<string, number>();
  private seq = 0;
  private n = 0;
  private dead = false;
  private readonly stat = { made: 0, fromIdb: 0, failed: 0, genMs: 0, idbMs: 0, idb: false, startMs: 0 };
  private readonly began = performance.now();
  /** 모두 멈췄을 때(본 스레드가 만들도록 art에서 뗀다) */
  onDead: (() => void) | null = null;
  /** 최근에 만든 것(시험 창구가 꺼내 간다) */
  private readonly log: { key: string; ms: number; src: 'gen' | 'idb'; wait: number; p: number; w: number }[] = [];

  constructor(count: number, readonly version: string | null) {
    for (let i = 0; i < count; i++) {
      let w: Worker;
      try { w = new ArtWorker(); } catch { continue; }
      const slot: Slot = { w, ready: false, alive: true, busy: new Map() };
      w.onmessage = (e: MessageEvent<FromWorker>) => this.receive(slot, e.data);
      w.onerror = (e) => { e.preventDefault(); this.kill(slot); };
      w.onmessageerror = () => this.kill(slot);
      const init: ToWorker = { t: 'init', index: i, version, idbBytes: IDB_BYTES };
      w.postMessage(init);
      this.slots.push(slot);
    }
    if (this.slots.length === 0) this.dead = true;
    setTimeout(() => { if (!this.slots.some((s) => s.ready)) this.shutdown(); }, START_TIMEOUT_MS);
  }

  get alive(): boolean { return !this.dead && this.slots.some((s) => s.alive); }

  submit(spec: ArtSpec, key: string, priority: number, done: (made: ArtMade | null) => void): boolean {
    if (!this.alive) return false;
    // 작업자가 아직 깨어나는 중이면 급한 것(불러오기 화면·첫 화면)은 본 스레드가 만든다
    if (priority === 0 && !this.slots.some((s) => s.ready && s.alive)) return false;
    const had = this.byKey.get(key);
    if (had) {
      had.done.push(done);
      if (priority < had.priority && this.queue.includes(had)) {
        had.priority = priority;
        this.sort();
      }
      return true;
    }
    const task: Task = { key, spec, priority, seq: this.seq++, family: familyOf(spec, key), done: [done], at: performance.now() };
    this.byKey.set(key, task);
    this.queue.push(task);
    // 대부분 같은 우선순위로 차례대로 들어온다. 그때는 정렬하지 않는다
    const prev = this.queue[this.queue.length - 2];
    if (prev && prev.priority > priority) this.sort();
    this.pump();
    return true;
  }

  /** 지난번 이후 만든 것(열쇠·걸린 시간·맡긴 뒤 받기까지) */
  drainLog(): { key: string; ms: number; src: 'gen' | 'idb'; wait: number; p: number; w: number }[] { return this.log.splice(0); }
  stats(): ArtPoolStats {
    let running = 0;
    for (const s of this.slots) running += s.busy.size;
    return { workers: this.slots.filter((s) => s.alive).length, ready: this.slots.filter((s) => s.ready && s.alive).length, queued: this.queue.length, running, ...this.stat, version: this.version };
  }

  private sort(): void {
    this.queue.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
  }
  private pump(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      while (slot.alive && slot.ready && slot.busy.size < DEPTH && this.queue.length > 0) {
        const task = this.take(i, slot.busy.size === 0 ? Infinity : 0);
        if (!task) break;
        const n = ++this.n;
        slot.busy.set(n, task);
        this.owner.set(task.family, i);
        const msg: ToWorker = { t: 'make', n, key: task.key, spec: task.spec };
        slot.w.postMessage(msg);
      }
    }
  }
  /** 이 작업자가 맡을 다음 일. 다른 작업자가 같은 가족을 들고 있으면 건너뛴다(바탕을 두 번 만들지 않게). 급한 일은 가족을 든 작업자가 바쁘면 가져온다 */
  private take(index: number, maxPriority: number): Task | null {
    const scan = Math.min(this.queue.length, 64);
    for (let i = 0; i < scan; i++) {
      const t = this.queue[i], who = this.owner.get(t.family);
      if (t.priority > maxPriority) return null;
      if (who === undefined || who === index || !this.slots[who]?.alive || this.slots[who].busy.size === 0 || t.priority === 0) {
        this.queue.splice(i, 1);
        return t;
      }
    }
    return null;
  }
  private receive(slot: Slot, m: FromWorker): void {
    if (m.t === 'ready') {
      slot.ready = true;
      this.stat.idb ||= m.idb;
      if (this.stat.startMs === 0) this.stat.startMs = Math.round(performance.now() - this.began);
      this.pump();
      return;
    }
    const task = slot.busy.get(m.n);
    if (!task) return;
    slot.busy.delete(m.n);
    if (m.t === 'made') {
      if (m.src === 'idb') { this.stat.fromIdb++; this.stat.idbMs += m.ms; }
      else { this.stat.made++; this.stat.genMs += m.ms; }
      if (this.log.length < 5000) this.log.push({ key: task.key, ms: Math.round(m.ms * 10) / 10, src: m.src, wait: Math.round(performance.now() - task.at), p: task.priority, w: this.slots.indexOf(slot) });
      this.finish(task, m.made);
    } else {
      this.stat.failed++;
      this.finish(task, null);
    }
    if (this.owner.size > 4000) this.owner.clear();
    this.pump();
  }
  private finish(task: Task, made: ArtMade | null): void {
    this.byKey.delete(task.key);
    for (const cb of task.done) cb(made);
  }
  private kill(slot: Slot): void {
    if (!slot.alive) return;
    slot.alive = false;
    slot.w.terminate();
    const lost = [...slot.busy.values()];
    slot.busy.clear();
    for (const [f, i] of this.owner) if (this.slots[i] === slot) this.owner.delete(f);
    if (!this.alive) { this.shutdown(); for (const t of lost) this.finish(t, null); return; }
    // 다른 작업자가 이어 만든다
    for (const t of lost) this.queue.unshift(t);
    this.sort();
    this.pump();
  }
  /** 모두 그만두고 기다리던 일은 본 스레드에 돌려준다 */
  shutdown(): void {
    this.dead = true;
    this.onDead?.();
    for (const s of this.slots) { s.alive = false; s.w.terminate(); for (const t of s.busy.values()) this.finish(t, null); s.busy.clear(); }
    const rest = this.queue.splice(0);
    for (const t of rest) this.finish(t, null);
  }
}

/** 작업자를 세우고 art에 잇는다. 브라우저가 작업자를 못 만들면 null(모두 본 스레드에서 만든다) */
export function installArtPool(art: Art): ArtPool | null {
  const pool = startPool();
  if (pool) {
    art.setRemote(pool);
    pool.onDead = () => { if (art.remote === pool) art.setRemote(null); };
  }
  // 시험 창구(tools/load-perf.mjs): 작업자·저장소 통계와 들고 있는 그림의 양
  const hook = (window as { __tomato?: object }).__tomato as { artCache?: (detail?: boolean) => unknown } | undefined;
  if (hook) hook.artCache = (detail?: boolean) => ({ pool: pool?.stats() ?? null, remote: art.remote !== null, flying: art.flying, art: art.stats(), log: detail ? pool?.drainLog() ?? [] : undefined });
  return pool;
}
function startPool(): ArtPool | null {
  if (typeof Worker === 'undefined' || typeof Blob === 'undefined') return null;
  // 본 스레드·소리·합성에 둘을 남긴다
  const cores = navigator.hardwareConcurrency || 4;
  const count = Math.max(1, Math.min(4, cores - 2));
  try {
    const pool = new ArtPool(count, buildVersion());
    return pool.alive ? pool : null;
  } catch { return null; }
}
