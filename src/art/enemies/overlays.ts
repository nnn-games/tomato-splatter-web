// 상태 덧칠: 빙결 얼음막, 화상 불꽃과 그을음, 감전 선. 적 그림 위에 같은 발밑 기준으로 얹는다.
// vfx/foe/status/{freeze|burn|shock|poison|stun}/{s|m|l|xl}. 프레임을 물들인 변형은 vfx/foe/ice/…, vfx/foe/char/…, vfx/foe/flash/… 뒤에 enemy·boss id를 그대로 잇는다.
import { alpha, ball, createBuf, distanceField, hash2, M, mapColors, mix, outline, paint, poly, polyline, RAMPS, setPx, shape, solid, sparkle, toLch, alphaOf, type PixelBuf, type Pt } from '@/art/core';
import { animate, mapFrames, sprite, wave, type ArtRegistry, type Made } from '@/art/registry';

import { spike } from './rig';

/** 크기 이름 → 몸 폭·높이(픽셀). 그림 폭의 절반 = 몸 폭의 절반 + 여백 */
export const STATUS_SIZES = { s: [22, 22], m: [32, 30], l: [44, 40], xl: [88, 78] } as const;
export type StatusSize = keyof typeof STATUS_SIZES;
/** 적의 몸 폭(픽셀)에 맞는 크기 이름 */
export const statusSize = (bodyWidth: number): StatusSize => (bodyWidth <= 22 ? 's' : bodyWidth <= 31 ? 'm' : bodyWidth <= 50 ? 'l' : 'xl');

const PAD = 8;
function frame(size: StatusSize): { b: PixelBuf; w: number; h: number; cx: number; g: number; k: number } {
  const [w, h] = STATUS_SIZES[size], b = createBuf(w + PAD * 2, h + PAD * 2 + 4);
  return { b, w, h, cx: b.w / 2, g: b.h - 4, k: w / 32 };
}
const opts = (size: StatusSize, fps: number, loop = true) => { const [w, h] = STATUS_SIZES[size]; return { fps, loop, ax: w / 2 + PAD, ay: h + PAD * 2 }; };

/** 얼음막: 0 어는 순간, 1 완전히 언 상태, 2 금 간 상태 */
function freeze(size: StatusSize): Made {
  const ice = RAMPS.ice;
  return sprite([0, 1, 2].map((i) => {
    const { b, w, h, cx, g, k } = frame(size), grow = i === 0 ? 0.6 : 1, top = g - h * grow;
    const s = shape.poly([[cx - w * 0.5, g - 1], [cx - w * 0.56, g - h * 0.4 * grow], [cx - w * 0.36, top + h * 0.12], [cx - w * 0.06, top], [cx + w * 0.3, top + h * 0.08], [cx + w * 0.54, g - h * 0.46 * grow], [cx + w * 0.5, g - 1], [cx, g]]);
    const f = distanceField(s, b.w, b.h);
    paint(b, s, (x, y) => { const d = f[y * b.w + x]; return d < 1.5 ? alpha(ice[4], 0.95) : d < 2.5 + k ? alpha(ice[x < cx ? 5 : 3], 0.6) : alpha(ice[3], 0.4); });
    // 깎인 면의 빛
    const P = (u: number, v: number): Pt => [Math.round(cx + u * w), Math.round(g - v * h * grow)];
    for (const [a, c] of [[P(-0.36, 0.86), P(-0.2, 0.55)], [P(0.3, 0.9), P(0.12, 0.6)], [P(-0.2, 0.55), P(0.12, 0.6)], [P(0.12, 0.6), P(0.4, 0.2)], [P(-0.2, 0.55), P(-0.44, 0.22)]] as const) polyline(b, [a, c], alpha(M('frost'), 0.9));
    paint(b, shape.capsule(...P(-0.4, 0.62), ...P(-0.34, 0.34), 0.9 * Math.max(0.8, k)), alpha(M('cream'), 0.95));
    for (let q = 0; q < 4 + Math.round(k * 2); q++) { const u = (q + 0.5) / (4 + Math.round(k * 2)) - 0.5, l = (5 + hash2(q, 1, 4) * 6) * Math.max(0.7, k * 0.8) * grow; spike(b, cx + u * w * 1.1, g, -Math.PI / 2 + u * 1.1, l, 3.4 * Math.max(0.8, Math.sqrt(k)), ice); }
    if (i === 2) for (let q = 0; q < 3; q++) { const a = P(-0.1 + q * 0.14, 0.7 - q * 0.18); polyline(b, [a, [a[0] + 4 * k, a[1] + 3 * k], [a[0] + 2 * k, a[1] + 7 * k], [a[0] + 6 * k, a[1] + 10 * k]].map(([x, y]) => [Math.round(x), Math.round(y)] as Pt), M('navy')); }
    if (i === 1) { const a = P(-0.28, 0.76); sparkle(b, a[0], a[1], 2, M('frost')); }
    return b;
  }), opts(size, 8, false));
}
/** 화상: 몸에 붙은 작은 불꽃들과 그을음 */
function burn(size: StatusSize): Made {
  const L = RAMPS.fire;
  return animate(4, (t) => {
    const { b, w, h, cx, g, k } = frame(size), q = Math.max(0.75, Math.sqrt(k));
    for (let i = 0; i < 6; i++) { const x = cx + (hash2(i, 1, 2) - 0.5) * w * 0.8, y = g - h * (0.15 + hash2(i, 2, 2) * 0.6); paint(b, shape.ellipse(x, y, 3 * q, 2.2 * q), alpha(M('umber'), 0.38)); }
    const spots: readonly (readonly [number, number, number])[] = k > 2
      // 큰 몸(보스): 얼굴(가운데)을 비우고 어깨·옆구리·정수리를 따라 크기가 다른 불길이 솟는다
      ? [[-0.46, 0.42, 1.2], [0.44, 0.38, 1.05], [-0.26, 0.84, 0.95], [0.2, 0.9, 1.15], [-0.04, 0.98, 0.7], [-0.5, 0.72, 0.75], [0.5, 0.68, 0.8], [0.3, 0.12, 0.6], [-0.34, 0.1, 0.55]]
      : [[-0.42, 0.3, 1], [0.4, 0.22, 0.9], [-0.12, 0.08, 0.8], [0.16, 0.62, 0.8], [-0.3, 0.72, 0.7], [0.36, 0.5, 0.7]];
    spots.forEach(([u, v, s], i) => {
      const x = cx + u * w, y = g - v * h, H = (9 + wave(t, i * 0.3) * 2.2) * s * q * (k > 2 ? 1.25 : 1), W = 3.6 * s * q * (k > 2 ? 1.2 : 1), sw = wave(t, i * 0.27) * 1.4;
      const side = i % 2 ? 1 : -1, lick = 0.35 + hash2(i, 7, 3) * 0.25;
      const fl = (a: number, ww: number): Pt[] => [[x - ww, y], [x - ww * 1.05, y - H * a * 0.3], [x - ww * 0.5 + sw * a * 0.3, y - H * a * 0.62], [x + sw * a, y - H * a], [x + ww * 0.3, y - H * a * 0.55], ...(side > 0 ? ([[x + ww * 0.75, y - H * a * (0.45 + lick)], [x + ww * 0.85, y - H * a * 0.3]] as Pt[]) : ([[x + ww * 0.7, y - H * a * 0.32]] as Pt[])), [x + ww, y]];
      poly(b, fl(1, W), L[2]); poly(b, fl(0.8, W * 0.78), L[3]); poly(b, fl(0.5, W * 0.5), L[4]);
    });
    for (let i = 0; i < 5; i++) { const p = (t + i * 0.2) % 1; setPx(b, Math.round(cx + (hash2(i, 5, 1) - 0.5) * w + wave(p) * 2), Math.round(g - h * 0.5 - p * h * 0.6), L[p < 0.4 ? 5 : p < 0.75 ? 3 : 2]); }
    return b;
  }, opts(size, 10));
}
/** 감전: 몸을 감는 꺾인 번개 */
function shock(size: StatusSize): Made {
  return animate(4, (_t, f) => {
    const { b, w, h, cx, g, k } = frame(size), cy = g - h * 0.5, hi = RAMPS.lightning;
    for (let n = 0; n < 3 + Math.round(k); n++) {
      const a0 = n * 2.1 + f * 1.3, span = 1.1 + hash2(n, f, 3) * 0.7, pts: Pt[] = [];
      for (let i = 0; i <= 6; i++) { const a = a0 + (span * i) / 6, j = (hash2(i, n * 7 + f, 5) - 0.5) * 5 * Math.sqrt(k); pts.push([Math.round(cx + Math.cos(a) * (w * 0.5 + j)), Math.round(cy + Math.sin(a) * (h * 0.46 + j))]); }
      polyline(b, pts, alpha(hi[3], 0.8), { w: k > 1.6 ? 3 : 2 });
      polyline(b, pts, hi[5]);
      const e = pts[pts.length - 1]; sparkle(b, e[0], e[1], 1 + (f % 2), hi[4]);
    }
    return b;
  }, opts(size, 14));
}
/** 중독: 올라오는 거품 */
function poison(size: StatusSize): Made {
  return animate(4, (t) => {
    const { b, w, h, cx, g, k } = frame(size), q = Math.max(0.8, Math.sqrt(k));
    for (let i = 0; i < 5; i++) { const p = (t + i * 0.21) % 1, r = (1.3 + hash2(i, 1, 7) * 1.4) * q * (p > 0.85 ? 1.25 : 1); const x = cx + (hash2(i, 2, 7) - 0.5) * w * 0.9, y = g - h * 0.3 - p * h * 0.75; const lay = createBuf(b.w, b.h); ball(lay, x, y, r, r, RAMPS.poison, { gloss: 1 }); outline(lay); for (let yy = 0; yy < b.h; yy++) for (let xx = 0; xx < b.w; xx++) if (solid(lay, xx, yy)) { const o = (yy * b.w + xx) * 4; setPx(b, xx, yy, ((lay.data[o] << 24) | (lay.data[o + 1] << 16) | (lay.data[o + 2] << 8) | lay.data[o + 3]) >>> 0); } }
    return b;
  }, opts(size, 6));
}
/** 기절: 머리 위를 도는 별 */
function stun(size: StatusSize): Made {
  return animate(6, (t) => {
    const { b, w, h, cx, g, k } = frame(size), y = g - h - 1, R = Math.min(22, w * 0.34), q = Math.max(1, Math.sqrt(k) * 0.9);
    const list = [0, 1, 2].map((i) => ((t + i) / 3) * Math.PI * 2).sort((a, c) => Math.sin(a) - Math.sin(c));
    for (const a of list) { const lay = createBuf(b.w, b.h), x = cx + Math.cos(a) * R, yy = y + Math.sin(a) * R * 0.3, s = (2.6 + Math.sin(a) * 0.5) * q; paint(lay, shape.star(x, yy, s, s * 0.5, 5), Math.sin(a) < 0 ? M('gold3') : M('gold4')); outline(lay, { color: M('rust') }); for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (solid(lay, i, j)) { const o = (j * b.w + i) * 4; setPx(b, i, j, ((lay.data[o] << 24) | (lay.data[o + 1] << 16) | (lay.data[o + 2] << 8) | lay.data[o + 3]) >>> 0); } }
    return b;
  }, opts(size, 10));
}

/** 얼어붙은 프레임: 밝기를 얼음 램프로 옮기고 위쪽에 서리를 얹는다. */
export function iceFrame(src: PixelBuf): PixelBuf {
  const ice = RAMPS.ice;
  return mapColors(src, (v, x, y) => {
    const l = toLch(v).l, k = l < 0.26 ? 0 : l < 0.42 ? 1 : l < 0.56 ? 2 : l < 0.7 ? 3 : l < 0.86 ? 4 : 5;
    if (k > 0 && !solid(src, x, y - 2) && hash2(x, 3, 1) < 0.8) return alpha(M('frost'), alphaOf(v) / 255);
    return mix(v, alpha(ice[k], alphaOf(v) / 255), 0.86);
  });
}
/** 부드러운 값 잡음(칸 크기 c) */
function smooth(x: number, y: number, c: number, seed: number): number {
  const gx = Math.floor(x / c), gy = Math.floor(y / c), fx = x / c - gx, fy = y / c - gy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash2(gx, gy, seed), b = hash2(gx + 1, gy, seed), d = hash2(gx, gy + 1, seed), e = hash2(gx + 1, gy + 1, seed);
  return a + (b - a) * u + (d - a) * v + (a - b - d + e) * u * v;
}
/** 그을린 프레임: 몸 전체를 한 단계 달구고, 큼직한 검댕 얼룩 둘레가 불씨처럼 달아오른다. 외곽선과 눈·입의 빛은 그대로 */
export function charFrame(src: PixelBuf): PixelBuf {
  return mapColors(src, (v, x, y) => {
    const l = toLch(v).l, a = alphaOf(v) / 255;
    if (l < 0.28 || l > 0.8) return v;
    const n = smooth(x, y, 7, 8) * 0.75 + smooth(x, y, 3, 9) * 0.25;
    if (n > 0.66) return mix(v, alpha(M('umber'), a), 0.62);
    if (n > 0.61) return mix(v, alpha(M('ember2'), a), 0.55);
    return mix(v, alpha(M('rust'), a), 0.2);
  });
}
const flashFrame = (src: PixelBuf): PixelBuf => mapColors(src, (v) => mix(v, alpha(M('cream'), alphaOf(v) / 255), 0.88));

export function registerOverlays(reg: ArtRegistry): void {
  const made = { freeze, burn, shock, poison, stun };
  for (const [name, fn] of Object.entries(made)) for (const size of Object.keys(STATUS_SIZES) as StatusSize[]) reg.add(`vfx/foe/status/${name}/${size}`, () => fn(size));
  const re = /^(enemy|boss)\//;
  const tinted = (prefix: string, fn: (b: PixelBuf) => PixelBuf): void => { reg.prefix(prefix, (rest) => mapFrames(reg.get(rest), fn), { match: (r) => re.test(r) && reg.has(r), ids: () => ['enemy/N_Red/idle'] }); };
  tinted('vfx/foe/ice/', iceFrame);
  tinted('vfx/foe/char/', charFrame);
  tinted('vfx/foe/flash/', flashFrame);
}
