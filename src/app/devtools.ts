// 개발 주소 옵션, 시험용 창구(window.__tomato), 그림 모음 화면, 전역 오류 화면.
import type { Art } from '@/art';
import type { AudioStats } from '@/audio';
import type { PixelBuf, Sprite } from '@/core/contracts';
import { clamp } from '@/core/util';
import type { RenderStats } from '@/render/renderer';
import type { AppActions, AppQueries, AppStore } from './contract';

/* ───────────────────────── 1. 주소 옵션 ───────────────────────── */

export type BotSkill = 'novice' | 'average' | 'expert';
export interface DevOptions {
  /** 실험실을 연 채 시작 */ lab: boolean;
  /** 판의 시드를 고정한다 */ seed: number | null;
  /** 봇이 조종한다 */ auto: BotSkill | null;
  /** 시뮬레이션을 몇 배로 돌린다 */ fast: number;
  /** 모음 화면만 연다. art는 그림, ui는 화면 부품 */ gallery: 'art' | 'ui' | null;
  /** 실험실의 사람 넷 대역 */ proxy: boolean;
}
const SKILLS: readonly BotSkill[] = ['novice', 'average', 'expert'];

export function readOptions(loc: { search: string; hash: string }): DevOptions {
  const q = new URLSearchParams(loc.search);
  // file:// 에서 물음표를 잃는 환경을 위해 #lab=1 꼴도 받는다.
  for (const [k, v] of new URLSearchParams(loc.hash.replace(/^#/, ''))) if (!q.has(k)) q.set(k, v);
  const on = (k: string): boolean => q.has(k) && q.get(k) !== '0' && q.get(k) !== 'false';
  const num = (k: string): number | null => {
    const v = Number(q.get(k));
    return q.has(k) && Number.isFinite(v) ? v : null;
  };
  const auto = q.get('auto');
  const seed = num('seed');
  return {
    lab: on('lab'),
    seed: seed === null ? null : Math.floor(seed) >>> 0,
    auto: auto !== null ? (SKILLS.find((s) => s === auto) ?? (on('auto') ? 'average' : null)) : null,
    fast: clamp(num('fast') ?? 1, 0.1, 60),
    gallery: q.get('gallery') === 'ui' ? 'ui' : on('gallery') ? 'art' : null,
    proxy: on('proxy'),
  };
}

/* ───────────────────────── 2. 시험용 창구 ───────────────────────── */

export interface TomatoSummary {
  screen: string; panel: string | null; fps: number; frameMs: { avg: number; max: number };
  hasSave: boolean; storage: boolean; level: number; gold: number; bag: number; records: number; tutorial: string | null; device: string;
  lobby: { x: number; y: number; prompt: string | null; queue: { portal: number; left: number; members: number; outcome: string | null } | null } | null;
  run: {
    arena: string; phase: string; wave: number; time: number; life: number; maxLife: number; mana: number; x: number; y: number; enemies: number; projectiles: number; drops: number; kills: number; offer: boolean; cardGauge: number; harvest: number; cards: string[]; party: number; boss: boolean;
  } | null;
  errors: string[]; missingArt: string[];
  /** 그리기 계측(파티클·효과 수, 그리기 시간) */ render: RenderStats;
}
export interface TomatoHook {
  readonly version: string;
  readonly store: AppStore;
  readonly actions: AppActions;
  readonly queries: AppQueries;
  summary(): TomatoSummary;
  /** 이름으로 동작을 부른다 */
  act(name: keyof AppActions, ...args: unknown[]): unknown;
  /** 로비에서 문 앞으로 걸어가게 한다 */
  walkToPortal(portal: 0 | 1 | 2): void;
  walkTo(x: number, y: number): void;
  interact(): void;
  /** 모집 없이 바로 전장으로 */
  startRun(arena?: string, rank?: 0 | 1 | 2, startWave?: number, allies?: number): void;
  /** menus가 false면 봇은 싸우기만 하고 카드·갈림길·쓰러짐·창은 화면 조작을 기다린다 */
  auto(skill: BotSkill | null, menus?: boolean): void;
  fast(times: number): void;
  /** 판 안의 적·적 투사체를 이 수만큼 채워 둔다(프레임 시간 측정). 0, 0이면 끈다 */
  stress(enemies: number, shots: number): void;
  /** 지난번 이후 40ms를 넘긴 판 프레임(꺼내면 비운다) */
  spikes(): FrameSpike[];
  /** 처음 부르면 그림 만들기를 재기 시작한다. 3ms를 넘긴 것을 꺼내고 비운다 */
  artTrace(): { id: string; ms: number; screen: string; phase: string }[];
  errors(): string[];
  /** 소리 엔진 상태(잔향 조각, 미리 만들기 한 번의 가장 긴 시간) */
  audio?(): AudioStats;
}
export interface FrameSpike { wave: number; phase: string; /** 시뮬레이션·부하 채우기(ms) */ sim: number; /** 그리기(ms) */ draw: number; /** 그 프레임에 새로 만든 캔버스 */ converted: number; enemies: number }
/** 콘솔과 tools/smoke.mjs가 쓰는 창구를 단다 */
export function installHook(hook: TomatoHook): void {
  window.__tomato = hook;
}

/* ───────────────────────── 3. 오류 ───────────────────────── */

const errorLog: string[] = [];
export const errors = (): string[] => [...errorLog];
export function errorText(err: unknown): string {
  if (err instanceof Error) return err.stack && err.stack.includes(err.message) ? err.stack : `${err.name}: ${err.message}\n${err.stack ?? ''}`;
  return typeof err === 'string' ? err : JSON.stringify(err) ?? String(err);
}
export function logError(err: unknown): void {
  const text = errorText(err);
  errorLog.push(text);
  if (errorLog.length > 30) errorLog.shift();
  console.error(err);
}

const el = (tag: string, style: string, text = ''): HTMLElement => {
  const n = document.createElement(tag);
  n.setAttribute('style', style);
  if (text) n.textContent = text;
  return n;
};
const BUTTON = 'font:inherit;color:#ffe9c9;background:#5a1522;border:2px solid #ffb35c;padding:8px 14px;margin:4px 8px 4px 0;cursor:pointer';

/** 글을 파일로 내려받는다. 막히면 false */
export function download(name: string, text: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}

let shown = false;
/** 게임을 이어 갈 수 없을 때. 화면 틀이 깨졌을 수 있어 스타일을 직접 적는다 */
export function showErrorScreen(err: unknown, rawSave: () => string | null): void {
  logError(err);
  if (shown) return;
  shown = true;
  const root = el('div', "position:fixed;inset:0;z-index:99999;overflow:auto;background:#170a0f;color:#f6e7d2;font:14px/1.6 Galmuri11,'Malgun Gothic',sans-serif;padding:32px 20px");
  root.id = 'tomato-error';
  root.setAttribute('role', 'alertdialog');
  const box = el('div', 'max-width:680px;margin:0 auto');
  box.append(
    el('h1', 'font-size:22px;margin:0 0 8px;color:#ff7a5c', '토마토가 게임을 밟았습니다'),
    el('p', 'margin:0 0 16px', '더 이어 갈 수 없는 문제가 생겼습니다. 저장은 그대로입니다. 걱정되면 저장을 내보낸 뒤 다시 시작해 주세요.'),
  );
  const row = el('div', 'margin-bottom:16px');
  const reload = el('button', BUTTON, '다시 시작');
  reload.addEventListener('click', () => window.location.reload());
  const out = el('textarea', 'display:none;width:100%;height:120px;background:#0d0508;color:#f6e7d2;border:1px solid #6b3340;font:12px monospace') as HTMLTextAreaElement;
  out.readOnly = true;
  const note = el('p', 'margin:8px 0;color:#ffd36b');
  const save = el('button', BUTTON, '저장 내보내기');
  save.addEventListener('click', () => {
    const text = rawSave();
    if (!text) {
      note.textContent = '내보낼 저장이 없습니다.';
      return;
    }
    const ok = download('tomato-splatter-save.json', text);
    out.style.display = 'block';
    out.value = text;
    out.select();
    void navigator.clipboard?.writeText(text).catch(() => undefined);
    note.textContent = ok ? '저장 파일을 내려받았습니다. 아래 글을 복사해 두어도 됩니다.' : '아래 글을 모두 복사해 보관해 주세요.';
  });
  row.append(reload, save);
  const detail = el('details', 'margin-top:12px');
  detail.append(el('summary', 'cursor:pointer;color:#c9a78f', '자세한 내용'), el('pre', 'white-space:pre-wrap;word-break:break-all;font:12px/1.5 monospace;color:#c9a78f', errorLog.join('\n\n')));
  box.append(row, note, out, detail);
  root.append(box);
  document.body.append(root);
  (reload as HTMLButtonElement).focus();
}

/** 처리되지 않은 오류를 모은다. 몰려오면 fatal을 부른다 */
export function watchErrors(soft: (err: unknown) => void, fatal: (err: unknown) => void): void {
  const times: number[] = [];
  const take = (err: unknown): void => {
    logError(err);
    const now = performance.now();
    times.push(now);
    while (times.length > 0 && now - times[0] > 8000) times.shift();
    if (times.length >= 8) fatal(err);
    else soft(err);
  };
  window.addEventListener('error', (e) => {
    // 크기 감시자의 되풀이 알림은 오류가 아니다.
    if (!e.error && /ResizeObserver/.test(e.message)) return;
    take(e.error ?? e.message);
  });
  window.addEventListener('unhandledrejection', (e) => {
    // 전체 화면·소리·클립보드가 거절된 것은 브라우저의 선택이다.
    const name = (e.reason as { name?: string } | undefined)?.name;
    if (name === 'NotAllowedError' || name === 'AbortError') return;
    take(e.reason);
  });
}

/* ───────────────────────── 4. 그림 모음 ───────────────────────── */

const PAGE = 120;
function paint(ctx: CanvasRenderingContext2D, buf: PixelBuf): void {
  if (ctx.canvas.width !== buf.w || ctx.canvas.height !== buf.h) {
    ctx.canvas.width = buf.w;
    ctx.canvas.height = buf.h;
  }
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.w, buf.h), 0, 0);
}
/** ?gallery=1. 모든 그림 id를 나눠 보고 움직임을 확인한다 */
export function openGallery(art: Art, host: HTMLElement): void {
  document.body.style.overflow = 'auto';
  host.replaceChildren();
  host.setAttribute('style', "position:absolute;inset:0;overflow:auto;background:#241319;color:#f6e7d2;font:12px/1.4 Galmuri9,'Malgun Gothic',sans-serif;padding:12px;pointer-events:auto");
  const ids = art.ids();
  const bar = el('div', 'position:sticky;top:0;background:#241319;padding:8px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;z-index:1');
  const input = el('input', 'font:inherit;padding:6px;width:260px') as HTMLInputElement;
  input.placeholder = '이름 거르기 (예: enemy/ boss icon/card)';
  input.setAttribute('aria-label', '이름 거르기');
  const prev = el('button', BUTTON, '앞') as HTMLButtonElement;
  const next = el('button', BUTTON, '뒤') as HTMLButtonElement;
  const info = el('span', '');
  const grid = el('div', 'display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end');
  bar.append(input, prev, next, info);
  host.append(bar, grid);

  interface Cell { ctx: CanvasRenderingContext2D; sprite: Sprite; frame: number }
  let cells: Cell[] = [];
  let page = 0;
  let queue: { id: string; box: HTMLElement }[] = [];
  function render(): void {
    const words = input.value.trim().split(/\s+/).filter(Boolean);
    const list = words.length > 0 ? ids.filter((id) => words.some((w) => id.includes(w))) : ids;
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    page = clamp(page, 0, pages - 1);
    info.textContent = `${list.length}개 · ${page + 1} / ${pages}쪽 · 실패 ${art.missing.size}`;
    grid.replaceChildren();
    cells = [];
    queue = list.slice(page * PAGE, (page + 1) * PAGE).map((id) => {
      const box = el('figure', 'margin:0;text-align:center;max-width:220px');
      box.append(el('figcaption', 'word-break:break-all;color:#c9a78f', id));
      grid.append(box);
      return { id, box };
    });
  }
  function frame(now: number): void {
    const until = performance.now() + 10;
    while (queue.length > 0 && performance.now() < until) {
      const job = queue.shift();
      if (!job) break;
      try {
        const sprite = art.get(job.id);
        const canvas = document.createElement('canvas');
        const buf = sprite.frames[0];
        const scale = buf.w > 160 || buf.h > 160 ? 1 : 2;
        canvas.setAttribute('style', `image-rendering:pixelated;width:${buf.w * scale}px;height:${buf.h * scale}px;max-width:220px;object-fit:contain;background:#3a2129`);
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        paint(ctx, buf);
        job.box.prepend(canvas);
        cells.push({ ctx, sprite, frame: 0 });
      } catch (err) {
        logError(err);
        job.box.prepend(el('div', 'color:#ff7a5c', '만들지 못함'));
      }
    }
    for (const c of cells) {
      const n = c.sprite.frames.length;
      if (n < 2) continue;
      const f = Math.floor((now / 1000) * c.sprite.fps) % n;
      if (f === c.frame) continue;
      c.frame = f;
      paint(c.ctx, c.sprite.frames[f]);
    }
    requestAnimationFrame(frame);
  }
  input.addEventListener('input', () => {
    page = 0;
    render();
  });
  prev.addEventListener('click', () => {
    page--;
    render();
  });
  next.addEventListener('click', () => {
    page++;
    render();
  });
  render();
  requestAnimationFrame(frame);
}
