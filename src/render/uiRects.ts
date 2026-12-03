// 화면 위 HUD 상자(DOM의 [data-ui])를 캔버스 그리기 단위로 읽어 둔다. 세계 위 글자(이름표·말풍선)가 HUD 패널 뒤로 비치지 않게 겹치면 숨기는 데 쓴다.
// 레이아웃은 바뀔 때만 다시 잰다: DOM 변경(MutationObserver)·창 크기 변경이 있으면 0.25초 간격으로, 바뀐 뒤 SETTLE_MS 동안은
// 옮겨 가는 전환(CSS transition)을 따라 0.25초마다, 그 밖에는 IDLE_MS마다 한 번만 확인한다. 화면 절반을 넘는 상자(창 뒤 어둠막 등)는 HUD로 보지 않는다.
import type { Box } from './lobby/wrap';

const REFRESH_MS = 250;
/** 바뀐 뒤 따라 다시 재는 시간(전환 애니메이션) */
const SETTLE_MS = 900;
/** 아무것도 바뀌지 않았을 때의 확인 간격(변경 신호 없이 움직이는 것 대비) */
const IDLE_MS = 2000;

/** 문서 전체의 HUD 변경 신호(한 번만 단다). 노드 환경에서는 늘 바뀐 것으로 본다 */
const watch = { on: false, ver: 0, at: -1e9 };
function bump(): void {
  watch.ver++;
  watch.at = performance.now();
}
function ensureWatch(): void {
  if (watch.on || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  watch.on = true;
  new MutationObserver(bump).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'data-ui', 'data-target'] });
  window.addEventListener('resize', bump);
  bump();
}
/** 지금 다시 잴 때인가(at: 지난번 잰 때, ver: 그때의 변경 번호) */
function due(now: number, at: number, ver: number): boolean {
  const since = now - at;
  if (!watch.on || since >= IDLE_MS) return true;
  if (since < REFRESH_MS) return false;
  return ver !== watch.ver || now - watch.at < SETTLE_MS;
}
/** HUD 상자. 웨이브 판(.rs-wave)은 data-ui가 없어도 그 자리에 적 이름표·체력 막대가 겹치지 않게 함께 본다(아트 비평 6회차) */
const SELECTOR = '[data-ui], .rs-wave';

export class UiRects {
  readonly boxes: Box[] = [];
  private at = -1e9;
  private ver = -1;
  private key = '';

  private cw = 0;
  private ch = 0;
  private scale = 0;
  /** canvas 위에 scale 배율 변환을 걸고 그리는 단위(세계 픽셀)로 상자를 맞춘다 */
  refresh(canvas: { width: number; height: number } | null, scale: number): void {
    if (typeof document === 'undefined' || !canvas || !('getBoundingClientRect' in canvas)) {
      this.boxes.length = 0;
      return;
    }
    ensureWatch();
    const now = performance.now();
    const w0 = canvas.width, h0 = canvas.height;
    if (w0 !== this.cw || h0 !== this.ch || scale !== this.scale) {
      this.cw = w0;
      this.ch = h0;
      this.scale = scale;
      this.key = '';
    }
    if (this.key !== '' && !due(now, this.at, this.ver)) return;
    this.at = now;
    this.ver = watch.ver;
    this.key = 'ok';
    this.boxes.length = 0;
    const cr = (canvas as HTMLCanvasElement).getBoundingClientRect();
    if (cr.width <= 0 || cr.height <= 0) return;
    let n = 0;
    const k = canvas.width / cr.width / Math.max(0.0001, scale);
    const vw = cr.width * k;
    const vh = cr.height * k;
    const els = document.querySelectorAll(SELECTOR);
    for (let i = 0; i < els.length; i++) {
      const r = els[i].getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      const x = (r.left - cr.left) * k;
      const y = (r.top - cr.top) * k;
      const w = r.width * k;
      const h = r.height * k;
      if (w * h > vw * vh * 0.5 || x > vw || y > vh || x + w < 0 || y + h < 0) continue;
      // 상자 객체는 돌려 쓴다(다시 잴 때마다 할당하지 않는다)
      let b = this.pool[n];
      if (!b) this.pool.push((b = { x: 0, y: 0, w: 0, h: 0 }));
      b.x = x;
      b.y = y;
      b.w = w;
      b.h = h;
      this.boxes.push(b);
      n++;
    }
  }
  private readonly pool: { x: number; y: number; w: number; h: number }[] = [];
  /** 한 HUD 요소(CSS 선택자)의 아래 끝(그리기 단위, 캔버스 위가 0). 없거나 숨었으면 null. HUD가 바뀔 때만 다시 잰다 */
  bottomOf(canvas: { width: number; height: number } | null, selector: string, scale = 1): number | null {
    if (typeof document === 'undefined' || !canvas || !('getBoundingClientRect' in canvas)) return null;
    ensureWatch();
    const now = performance.now();
    const memo = this.edges.get(selector);
    if (memo && !due(now, memo.at, memo.ver)) return memo.v;
    let v: number | null = null;
    const el = document.querySelector(selector);
    const cr = (canvas as HTMLCanvasElement).getBoundingClientRect();
    if (el && cr.width > 0) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) v = ((r.bottom - cr.top) * canvas.width) / cr.width / Math.max(0.0001, scale);
    }
    if (memo) {
      memo.at = now;
      memo.ver = watch.ver;
      memo.v = v;
    } else this.edges.set(selector, { at: now, ver: watch.ver, v });
    return v;
  }
  private readonly edges = new Map<string, { at: number; ver: number; v: number | null }>();
  /** 화면 상자(그리기 단위)가 HUD와 겹치는가. pad만큼 넉넉히 본다 */
  hits(x: number, y: number, w: number, h: number, pad = 2): boolean {
    for (const b of this.boxes) if (x - pad < b.x + b.w && x + w + pad > b.x && y - pad < b.y + b.h && y + h + pad > b.y) return true;
    return false;
  }
}
