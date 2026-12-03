// 깨어 있던 시간 재기: 페이지가 1초마다 맥박을 남기고, 맥박 사이가 크게 비면 그동안 컴퓨터가 잠들었던 것으로 본다(B19).
// 탭을 가리면 타이머가 늦어지지만(브라우저는 숨은 탭의 타이머를 최대 1분에 한 번으로 묶는다) 이 문턱보다는 짧다.

/** 맥박 사이가 이보다 길면 잠든 시간이다(초) */
export const SLEEP_GAP_SEC = 300;
/** 기억하는 잠든 구간 수와 기간 */
const KEEP = 32;
const KEEP_MS = 3 * 24 * 3600 * 1000;

export class AwakeClock {
  private last = -1;
  /** 잠든 구간 [시작, 끝](Date.now ms) */
  private gaps: [number, number][] = [];
  /** 브라우저가 페이지를 얼렸다(freeze). 그동안 빈 것은 창이 열려 있던 시간이다 */
  private frozen = false;

  constructor(private readonly gapSec = SLEEP_GAP_SEC) {}

  /** 지금 살아 있다. 직전 맥박과의 사이가 문턱보다 길면 잠든 구간으로 적는다 */
  beat(now: number): void {
    if (!Number.isFinite(now)) return;
    const last = this.last;
    this.last = now;
    if (last < 0 || now <= last) return;
    if (!this.frozen && now - last > this.gapSec * 1000) {
      this.gaps.push([last, now]);
      const old = now - KEEP_MS;
      this.gaps = this.gaps.filter((g) => g[1] > old).slice(-KEEP);
    }
    this.frozen = false;
  }
  /** 페이지 수명 주기의 freeze: 다음 공백은 잠이 아니다 */
  freeze(): void {
    this.frozen = true;
  }
  /** [from, to] 가운데 잠들어 있던 초 */
  asleep(from: number, to: number): number {
    if (!(to > from)) return 0;
    let ms = 0;
    for (const [a, b] of this.gaps) ms += Math.max(0, Math.min(b, to) - Math.max(a, from));
    return ms / 1000;
  }
  /**
   * 훈련 정산에 넘길 "창이 열려 있던 초". since부터 now까지에서 잠든 시간을 뺀다.
   * 잠든 적이 없으면 Infinity(전부 켜 둔 시간), 있으면 남은 초. 남은 초가 0이면 0을 준다(전부 꺼 둔 시간)
   */
  onlineSec(since: number, now: number): number {
    if (!(since > 0) || !(now > since)) return Infinity;
    const asleep = this.asleep(since, now);
    if (asleep <= 0) return Infinity;
    return Math.max(0, (now - since) / 1000 - asleep);
  }
}
