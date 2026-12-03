// 표정 부품: 눈과 입을 픽셀 격자에 맞춰 그린다. 적과 보스가 함께 쓴다.
import { alpha, alphaOf, blendPx, boxed, getPx, ink, M, mix, paint, setPx, shape, line as drawLine, type Ink, type PixelBuf, type Ramp, type Shape } from '@/art/core';

export interface EyeOpts {
  /** 바깥에서 안쪽으로 내려오는 눈썹 기울기(픽셀). 양수면 화남 */ slant?: number;
  /** 윗눈꺼풀이 덮는 비율 0~1 */ lid?: number;
  /** 아랫눈꺼풀이 덮는 비율 0~1 */ low?: number;
  glow?: Ink; shade?: Ink; hot?: Ink; line?: Ink;
  /** 눈동자 [폭, 높이]. 0이면 없음 */ pupil?: readonly [number, number]; /** 눈동자 치우침(픽셀) */ look?: readonly [number, number]; pupilInk?: Ink;
  /** 세로로 긴 눈동자 */ slit?: boolean;
  /** 눈썹 두께. 0이면 눈꺼풀 선만 */ brow?: number; browInk?: Ink;
  /** 모서리 둥글기(클수록 네모) */ n?: number; iris?: Ink; irisR?: number; glint?: boolean;
  /** 아랫눈꺼풀이 가운데에서 솟는 정도 0~1(반달 웃는 눈) */ arch?: number;
  /** 눈썹을 눈에서 띄우는 픽셀(치켜든 눈썹) */ browLift?: number;
}

/** 눈 하나. (x,y)는 눈알의 왼쪽 위, w×h는 눈알 크기(테두리 제외). innerRight는 코 쪽이 오른쪽인가(왼쪽 눈이면 참). */
export function eye(b: PixelBuf, x: number, y: number, w: number, h: number, innerRight: boolean, o: EyeOpts): void {
  const line = ink(o.line ?? M('wine')), glow = ink(o.glow ?? M('gold4')), hot = ink(o.hot ?? M('lemon')), low = ink(o.shade ?? M('ember2'));
  const n = o.n ?? 2.4, lid = o.lid ?? 0, slant = o.slant ?? 0;
  const inside = (i: number, j: number): boolean => {
    if (i < 0 || j < 0 || i >= w || j >= h) return false;
    const u = (i + 0.5 - w / 2) / (w / 2 + 0.02), v = (j + 0.5 - h / 2) / (h / 2 + 0.02);
    return Math.abs(u) ** n + Math.abs(v) ** n <= 1.02;
  };
  const inner = (i: number): number => (innerRight ? (i + 0.5) / w : 1 - (i + 0.5) / w);
  const lidY = (i: number): number => lid * h + (inner(i) - 0.5) * slant;
  const arch = o.arch ?? 0;
  const lowY = (i: number): number => { const q = (i + 0.5) / w * 2 - 1; return h - (o.low ?? 0) * h - arch * h * Math.max(0, 1 - q * q); };
  const open = (i: number, j: number): boolean => inside(i, j) && j + 0.5 > lidY(i) && j + 0.5 < lowY(i);
  for (let j = -1; j <= h; j++)
    for (let i = -1; i <= w; i++) {
      if (open(i, j)) continue;
      if (open(i - 1, j) || open(i + 1, j) || open(i, j - 1) || open(i, j + 1)) setPx(b, x + i, y + j, line);
    }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!open(i, j)) continue;
      const edge = !open(i, j + 1) || (h >= 8 && !open(i, j + 2)) || (w >= 8 && !open(i + 1, j));
      const top = !edge && j < h * 0.45 && h >= 5 && i < w * 0.62 && i > 0 && open(i, j - 1);
      setPx(b, x + i, y + j, edge ? low : top ? hot : glow);
    }
  const [pw, ph] = o.pupil ?? [2, 2];
  if (pw > 0) {
    const [lx, ly] = o.look ?? [0, 0], pcx = w / 2 + lx, pcy = h / 2 + ly + lid * h * 0.35;
    if (o.iris !== undefined) {
      const r = o.irisR ?? Math.max(pw, ph) * 0.9, iris = ink(o.iris);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const d = Math.hypot(i + 0.5 - pcx, j + 0.5 - pcy);
          if (open(i, j) && d <= r) setPx(b, x + i, y + j, d > r - 1 ? mix(iris, line, 0.45) : iris);
        }
    }
    // 눈동자가 테두리에 붙어 글자처럼 보이지 않게 흰자 한 칸을 남긴다.
    const keep = w >= pw + 2 ? 1 : 0, px = Math.max(keep, Math.min(w - pw - keep, Math.round(pcx - pw / 2))), py = Math.round(pcy - ph / 2);
    for (let j = 0; j < ph; j++)
      for (let i = 0; i < pw; i++) {
        if (!open(px + i, py + j)) continue;
        if (pw >= 3 && ph >= 3 && (i === 0 || i === pw - 1) && (j === 0 || j === ph - 1) && (o.slit || pw >= 4)) continue;
        setPx(b, x + px + i, y + py + j, ink(o.pupilInk ?? line));
      }
    if ((o.glint ?? (pw >= 3 || ph >= 3)) && pw >= 2 && ph >= 2 && open(px, py)) {
      setPx(b, x + px, y + py, M('cream'));
      if (pw >= 5) { setPx(b, x + px + 1, y + py, M('cream')); setPx(b, x + px, y + py + 1, M('cream')); }
    }
  }
  const brow = o.brow ?? 0;
  if (brow > 0)
    for (let i = -1; i <= w; i++) {
      const c = Math.max(0, Math.min(w - 1, i));
      const top = (cc: number): number => { let j = 0; while (j < h && !open(cc, j)) j++; return j; };
      let j0 = top(c);
      // 다 덮인 칸(꺾인 눈꼬리)은 가장 가까운 열린 칸의 높이를 따른다(눈썹이 눈 밑으로 내려가지 않게)
      for (let d = 1; j0 >= h && d < w; d++) j0 = Math.min(top(Math.max(0, c - d)), top(Math.min(w - 1, c + d)));
      if (j0 >= h) continue;
      for (let k = 0; k < brow; k++) setPx(b, x + i, y + j0 - 1 - k - (o.browLift ?? 0), ink(o.browInk ?? line));
    }
}

export type ShutKind = 'hurt' | 'happy' | 'sleep' | 'x';
/** 감은 눈: hurt 꺾쇠, happy 위로 굽은 선, sleep 아래로 굽은 선, x 가위표 */
export function shutEye(b: PixelBuf, x: number, y: number, w: number, h: number, kind: ShutKind, innerRight: boolean, line: Ink = M('wine'), thick = 1): void {
  const c = ink(line);
  const put = (i: number, j: number): void => { for (let k = 0; k < thick; k++) for (let m = 0; m < thick; m++) setPx(b, x + i + m, y + j + k, c); };
  const mid = (h - 1) / 2;
  if (kind === 'hurt') {
    // 두 줄 굵기의 꺾쇠
    const x0 = innerRight ? 0 : w - 1, x1 = innerRight ? w - 1 : 0, m = Math.round(mid);
    for (let k = 0; k < Math.max(2, thick); k++) { drawLine(b, x + x0, y + k - 1, x + x1, y + m, c); drawLine(b, x + x0, y + h - 1 - k + 1, x + x1, y + m, c); }
  } else if (kind === 'x') {
    for (let j = 0; j < h; j++) { const i = Math.round((j / Math.max(1, h - 1)) * (w - 1)); put(i, j); put(w - 1 - i, j); }
  } else
    for (let i = 0; i < w; i++) {
      const u = (i / Math.max(1, w - 1)) * 2 - 1, a = Math.round((1 - u * u) * Math.min(2, h / 2));
      put(i, kind === 'happy' ? Math.round(mid) - a + 1 : Math.round(mid) + a - 1);
    }
}

/**
 * 아파서 찡그린 눈(감은 '><' 대신): 눈두덩이 짓눌려 가늘게 남은 빛줄기, 안쪽으로 깊이 꺾인 눈썹, 눈 밑 주름 한 줄.
 * 아파도 노려본다. (x,y,w,h)는 원래 눈자리이고 실제 틈은 그 안의 아래쪽 절반이다.
 */
export function winceEye(b: PixelBuf, x: number, y: number, w: number, h: number, innerRight: boolean, o: EyeOpts & { crease?: Ink | false }): void {
  const line = o.line ?? M('wine'), big = w >= 9, sm = h <= 4;
  const pw = big ? 2 : 1, brow = Math.max(1, o.brow ?? 1) + (big ? 1 : 0);
  eye(b, x, y, w, h, innerRight, { ...o, lid: sm ? 0.3 : 0.5, low: sm ? 0.05 : 0.24, arch: 0, n: 2.4, slant: Math.max(3, w * 0.95), glow: o.hot ?? o.glow, hot: M('cream'), pupil: o.pupil?.[0] === 0 ? [0, 0] : [pw, 1], look: [innerRight ? 0.6 : 0.2, 0.6], glint: false, brow, browLift: 0 });
  // 눈 밑 주름: 바깥 눈꼬리 쪽으로 처지는 짧은 선
  if (o.crease !== false && w >= 5) {
    const c = ink(o.crease ?? line), n = Math.max(2, Math.round(w * 0.5)), y0 = y + h + (big ? 0 : 1);
    for (let i = 0; i < n; i++) { const xi = innerRight ? x + Math.round(w * 0.15) + i : x + w - 1 - Math.round(w * 0.15) - i; setPx(b, xi, y0 + (i < n * 0.35 ? 1 : 0), c); }
  }
}

/**
 * tusks: 아래에서 위로 솟은 송곳니 둘(주걱턱). icicle: 길이가 제각각인 가는 윗니만(고드름).
 * needle: 위아래로 엇갈린 1픽셀 바늘 이(심해어). shard: 크기가 제각각인 큰 조각 이 몇 개(깨진 흑요석).
 */
export type Teeth = 'jag' | 'fangs' | 'buck' | 'square' | 'sparse' | 'none' | 'one' | 'tusks' | 'icicle' | 'needle' | 'shard';
export interface MouthOpts {
  /** 양 끝이 올라가는 정도(픽셀). 음수면 시무룩 */ curve?: number;
  teeth?: Teeth; /** 이빨 간격(픽셀) */ pitch?: number; /** 이빨 길이 */ bite?: number; toothInk?: Ink; toothShade?: Ink;
  line?: Ink; dark?: Ink; /** 0이면 없음 */ tongue?: Ink; /** 안에서 새는 빛 */ ember?: Ramp;
  /** 오른쪽이 좁아 보이는 정도 0~0.4 */ turn?: number;
  /** 아래 이빨 */ lower?: boolean;
  /** 한쪽 입꼬리를 올린다(픽셀, 양수면 오른쪽) */ smirk?: number;
}
/** 입. (cx,y)는 가운데 위, w 폭, h 벌린 높이(픽셀). 안쪽 도형을 돌려준다. */
export function mouth(b: PixelBuf, cx: number, y: number, w: number, h: number, o: MouthOpts = {}): Shape {
  const line = ink(o.line ?? M('wine')), dark = ink(o.dark ?? mix(line, M('ink'), 0.35)), curve = o.curve ?? 2, turn = o.turn ?? 0.12, smirk = o.smirk ?? 0;
  const tooth = ink(o.toothInk ?? M('cream')), tShade = ink(o.toothShade ?? M('bone2'));
  const U = (x: number): number => { const q = (x - cx) / (w / 2); return q > 0 ? q / (1 - turn) : q / (1 + turn); };
  const topAt = (u: number): number => y + curve * (0.5 - u * u) - smirk * u * 0.5;
  const botAt = (u: number): number => topAt(u) + h * Math.max(0, 1 - u * u) ** 0.55 + 0.5;
  const pad = Math.abs(curve) + Math.abs(smirk) + 2;
  const s = boxed((x, yy) => { const u = U(x); return Math.abs(u) <= 1 && yy >= topAt(u) && yy <= botAt(u); }, cx - w * 0.75, y - pad, cx + w * 0.75, y + pad + h);
  paint(b, boxed((x, yy) => s(x - 1, yy) || s(x + 1, yy) || s(x, yy - 1) || s(x, yy + 1), cx - w * 0.75 - 1, y - pad - 1, cx + w * 0.75 + 1, y + pad + h + 1), line, { mode: 'atop' });
  paint(b, s, dark, { mode: 'atop' });
  if (o.ember) {
    const e = o.ember;
    paint(b, s, (px, py) => { const u = U(px + 0.5), v = (py + 0.5 - topAt(u)) / Math.max(1, botAt(u) - topAt(u)), k = v - Math.abs(u) * 0.3; return k > 0.72 ? e[4] : k > 0.5 ? e[3] : k > 0.26 ? e[2] : e[1]; }, { mode: 'atop' });
  } else if (h >= 6 && o.tongue !== 0) {
    const t = ink(o.tongue ?? M('red3')), hi = mix(t, M('peach'), 0.35);
    paint(b, shape.and(s, shape.ellipse(cx + w * 0.02, botAt(0) + h * 0.06, w * 0.3, h * 0.5)), t, { mode: 'atop' });
    if (h >= 7) paint(b, shape.and(s, shape.ellipse(cx - w * 0.04, botAt(0) - h * 0.1, w * 0.14, h * 0.16)), hi, { mode: 'atop' });
  }
  const kind = o.teeth ?? 'jag';
  if (kind === 'none' || w < 4) return s;
  const pitch = o.pitch ?? Math.max(3, Math.round(w / 5)), len = Math.min(o.bite ?? Math.max(2, Math.round(h * 0.4)), Math.max(1.5, h * 0.62));
  const toothAt = (px: number, upper: boolean): number => {
    const u = U(px);
    if (Math.abs(u) > 0.97) return 0;
    const local = (((px - cx) / pitch + (upper ? 0 : 0.5) + 100) % 1) - 0.5, tri = 1 - Math.abs(local) * 2;
    if (kind === 'jag') return tri * len * 1.25;
    if (kind === 'fangs') { const d = Math.abs(Math.abs(px - cx) - w * 0.27); return upper && d < 1.6 ? len * (1.5 - d * 0.5) : 0; }
    if (kind === 'tusks') { const d = Math.abs(Math.abs(px - cx) - w * 0.3); return !upper && d < 1.4 ? len * (1.6 - d * 0.5) : 0; }
    if (kind === 'buck') return upper && Math.abs(px - cx - 0.5) < 2.1 && Math.abs(px - cx - 0.5) > 0.3 ? len : 0;
    if (kind === 'square') return Math.abs(local) < 0.5 - 0.6 / pitch ? len : 0;
    if (kind === 'icicle') { const id = Math.floor((px - cx) / pitch + 0.5), v = (((id * 5 + 7) % 4) + 4) % 4; return upper ? Math.max(0, 1 - Math.abs(local) * 3.2) * len * (0.75 + v * 0.32) : 0; }
    if (kind === 'needle') return Math.abs(local) * pitch < 0.55 ? len * (upper ? 1.35 : 1.1) : 0;
    if (kind === 'shard') { const id = Math.floor((px - cx) / pitch + (upper ? 0.5 : 1)), v = (((id * 3 + (upper ? 1 : 2)) % 4) + 4) % 4, sk = local + (v - 1.5) * 0.08; return Math.max(0, 1 - Math.abs(sk) * 2.2) * len * (0.7 + v * 0.3); }
    if (kind === 'sparse') { const id = Math.floor((px - cx) / pitch + (upper ? 0.5 : 1)); return (((id % 3) + 3) % 3) !== (upper ? 1 : 0) ? tri * len * 1.2 : 0; }
    return upper && Math.abs(px - cx + w * 0.22) < 1.1 ? len : 0;
  };
  paint(b, s, (px, py) => {
    const u = U(px + 0.5), top = py + 0.5 - topAt(u), bot = botAt(u) - py - 0.5, up = toothAt(px + 0.5, true), dn = kind === 'tusks' ? toothAt(px + 0.5, false) : kind === 'icicle' ? 0 : (o.lower ?? true) && h >= 5 ? toothAt(px + 0.5, false) * 0.8 : 0;
    if (up > 0.5 && top < up) return top > up - 1.1 && up > 1.6 ? tShade : tooth;
    if (dn > 0.5 && bot < dn) return bot < 1 ? tShade : tooth;
    return 0;
  }, { mode: 'atop' });
  return s;
}

/** 볼 홍조 같은 작은 얼룩. 이미 그린 곳에만 */
export function blush(b: PixelBuf, x: number, y: number, w: number, c: Ink, a = 0.6): void {
  for (let i = 0; i < w; i++) for (let j = 0; j < 2; j++) if (alphaOf(getPx(b, x + i, y + j))) blendPx(b, x + i, y + j, alpha(c, a), 'atop');
}
