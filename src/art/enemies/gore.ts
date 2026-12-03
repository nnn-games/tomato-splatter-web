// 죽음의 조각: 갈라진 반쪽, 과육 덩이, 씨앗, 잎, 소품 조각, 바닥 얼룩, 과즙 방울.
// 적마다 vfx/gore/{id}/{half0|half1|chunk0~3|seed|leaf|propN}. 얼룩 vfx/foe/splat/{크기 0~3}/{모양 0~7}/{색}, 방울 vfx/foe/drop/{크기 0~3}/{색}.
import {
  alpha, ball, cloneBuf, createBuf, form, hash2, ink, outline, paint, poly, RAMPS, rampFrom, rect, rotate, setPx, shade, shape, solid, strokeShape, T, toLch, fromLch, trim, turn90, pad, distanceField, noteRamp, noise2,
  type PixelBuf, type Pt, type Ramp,
} from '@/art/core';
import { sprite, type ArtRegistry, type Made } from '@/art/registry';
import { crack, leaf, type Gut } from './rig';
import { rainbowRamp } from './high';
import { shardShape } from './gold';

/** 너무 어두운 과즙은 바닥에서 보이게 밝힌다. */
export function juiceRamp(hex: string): Ramp {
  if (/^#?(ff0000|f00)$/i.test(hex)) return RAMPS.tomato;
  const k = toLch(hex.startsWith('#') ? hex : `#${hex}`);
  return rampFrom(k.l < 0.34 ? fromLch(0.36, Math.max(k.c, 0.06), k.c < 0.03 ? 300 : k.h) : ink(hex.startsWith('#') ? hex : `#${hex}`));
}

export interface GoreSource { id: string; gut: Gut; juice: string; body: Ramp; leaf: Ramp; /** 정지 자세 한 장 */ still: () => PixelBuf; /** 몸 가운데와 반지름(버퍼 좌표) */ cx: number; cy: number; rx: number; ry: number; props?: () => PixelBuf[] }

const gutRamp = (g: GoreSource): Ramp => {
  switch (g.gut) {
    case 'rock': return rampFrom('#8d8577');
    case 'ice': case 'gem': return rampFrom(g.juice === '#ff0000' ? '#7fd6e6' : g.juice);
    case 'metal': return RAMPS.darkIron;
    case 'smoke': return RAMPS.clothGrey;
    case 'lava': return RAMPS.fire;
    case 'snow': return RAMPS.ice;
    case 'paper': return RAMPS.bone;
    case 'gold': return RAMPS.gold;
    case 'bone': return RAMPS.earth;
    case 'prism': return rampFrom('#e66fc2');
    default: return g.juice === '#ff0000' ? RAMPS.flesh : juiceRamp(g.juice);
  }
};

/** 네 방향으로 도는 프레임(손실 없음). 정사각으로 맞춘다. */
function tumble(buf: PixelBuf): Made {
  const t = trim(buf), n = Math.max(t.w, t.h) + (Math.max(t.w, t.h) % 2), l = Math.floor((n - t.w) / 2), u = Math.floor((n - t.h) / 2);
  const q = pad(t, l, u, n - t.w - l, n - t.h - u);
  return sprite([0, 1, 2, 3].map((k) => turn90(q, k)), { fps: 10, loop: true, ax: n / 2, ay: n / 2 });
}

/** 세로로 갈라진 반쪽. side 0 왼쪽, 1 오른쪽 */
function half(g: GoreSource, side: 0 | 1): Made {
  const src = cloneBuf(g.still()), cut = (y: number): number => g.cx + Math.sin(y * 1.1 + 0.6) * 0.9 + ((Math.floor(y) % 3) - 1) * 0.5, k = side === 0 ? -1 : 1;
  const b = createBuf(src.w, src.h);
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const keep = side === 0 ? x + 0.5 < cut(y) : x + 0.5 >= cut(y);
      if (!keep || !solid(src, x, y)) continue;
      const i = (y * src.w + x) * 4; setPx(b, x, y, ((src.data[i] << 24) | (src.data[i + 1] << 16) | (src.data[i + 2] << 8) | src.data[i + 3]) >>> 0);
    }
  // 잘린 면: 껍질 테, 과육, 씨방
  const r = gutRamp(g), fw = Math.max(2.6, g.rx * 0.36), fh = g.ry * 0.93, cx = g.cx - k * -0.2, face = shape.ellipse(cx, g.cy, fw, fh), inner = shape.ellipse(cx, g.cy, fw - 1.3, fh - 1.4);
  const layer = createBuf(src.w, src.h);
  paint(layer, face, g.body[T.SHADE]);
  paint(layer, inner, (px, py) => r[(px + 0.5 - cx) / fw + (py + 0.5 - g.cy) / fh < -0.35 ? 5 : (px + 0.5 - cx) / fw + (py + 0.5 - g.cy) / fh > 0.75 ? 3 : 4]);
  noteRamp(layer, g.body, r);
  if (g.gut === 'flesh' || g.gut === 'goo') {
    for (const v of [-0.42, 0.36]) {
      const ch = shape.ellipse(cx + 0.3, g.cy + v * fh, Math.max(1.2, fw * 0.5), fh * 0.28);
      paint(layer, ch, r[2], { mode: 'atop' });
      paint(layer, shape.ellipse(cx + 0.6, g.cy + v * fh + 0.6, Math.max(0.8, fw * 0.36), fh * 0.2), r[3], { mode: 'atop' });
      for (let q = 0; q < 3; q++) { const sx = Math.round(cx - 1 + hash2(q, side, 4) * 2.4), sy = Math.round(g.cy + v * fh - fh * 0.18 + q * fh * 0.16); setPx(layer, sx, sy, RAMPS.seed[4]); if (q % 2) setPx(layer, sx, sy + 1, RAMPS.seed[3]); }
    }
  } else if (g.gut === 'lava') paint(layer, inner, (_px, py) => RAMPS.fire[py > g.cy + fh * 0.3 ? 5 : py > g.cy - fh * 0.3 ? 4 : 3], { mode: 'atop' });
  else if (g.gut === 'metal') { for (let y = -2; y < 3; y++) paint(layer, shape.and(inner, shape.rect(cx - fw, g.cy + y * fh * 0.36 - 0.6, fw * 2, 1.2)), RAMPS.copper[3], { mode: 'atop' }); }
  else if (g.gut === 'prism') paint(layer, inner, (px, py) => rainbowRamp((py - g.cy) / (fh * 2) + 0.5)[px < cx ? 4 : 3], { mode: 'atop' });
  else for (let q = 0; q < 4; q++) { const y = Math.round(g.cy - fh * 0.6 + q * fh * 0.4); crack(layer, [[Math.round(cx - fw * 0.5), y], [Math.round(cx + fw * 0.3), y + 2]], r[2], r[5]); }
  outline(layer);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (solid(layer, x, y)) { const i = (y * b.w + x) * 4; setPx(b, x, y, ((layer.data[i] << 24) | (layer.data[i + 1] << 16) | (layer.data[i + 2] << 8) | layer.data[i + 3]) >>> 0); }
  const t = pad(trim(b), 2), n = Math.ceil(Math.hypot(t.w, t.h)) | 1;
  return sprite([0, 0.6, 1.25, 1.7].map((a) => rotate(t, a * k, { w: n, h: n })), { fps: 10, loop: false, ax: Math.floor(n / 2), ay: Math.floor(n / 2) });
}

/** id에서 뽑은 정수 씨앗 */
const idSeed = (id: string): number => { let h = 7; for (let q = 0; q < id.length; q++) h = (h * 31 + id.charCodeAt(q)) % 100003; return h; };
/** 과육·파편 덩이. size는 몸 크기에 따른 배율 */
function chunk(g: GoreSource, i: number): Made {
  const k = Math.min(2.2, Math.max(0.75, g.rx / 13)), w = Math.ceil(18 * k) + 4, b = createBuf(w, w), c = w / 2, r = gutRamp(g), s = (v: number): number => v * k * [1, 0.86, 0.78, 0.62][i];
  switch (g.gut) {
    case 'rock': case 'bone': case 'lava': {
      const p = shape.poly(Array.from({ length: 6 }, (_, q): Pt => { const a = q * 1.047 + hash2(q, i, 3) * 0.6, d = s(5 + hash2(q, i, 7) * 3); return [c + Math.cos(a) * d, c + Math.sin(a) * d * 0.85]; }));
      const m = g.gut === 'lava' ? g.body : g.gut === 'bone' ? RAMPS.bone : g.body;
      shade(b, p, m, form.bevel(p, w, w, s(3.2), true), { gloss: 0.3 });
      if (g.gut === 'lava') { crack(b, [[Math.round(c - s(4)), Math.round(c - 1)], [Math.round(c), Math.round(c + s(1))], [Math.round(c + s(4)), Math.round(c - s(1))]], RAMPS.fire[4], RAMPS.fire[2]); paint(b, shape.and(p, shape.rect(0, c + s(2.6), w, w)), RAMPS.fire[3], { mode: 'atop' }); }
      break;
    }
    case 'ice': case 'gem': case 'prism': shardShape(b, c - s(5), c + s(5), -0.8, s(13), s(7), g.gut === 'prism' ? rainbowRamp(i / 4) : r); break;
    case 'metal': {
      const p = i === 1 ? shape.ring(c, c, s(2.6), s(5.6)) : i === 3 ? shape.round(c - s(4), c - s(4), s(8), s(8), 2) : shape.poly([[c - s(7), c - s(2)], [c - s(1), c - s(5)], [c + s(7), c - s(1)], [c + s(5), c + s(4)], [c, c + s(1)], [c - s(5), c + s(5)]]);
      shade(b, p, i === 1 ? RAMPS.copper : g.body, form.bevel(p, w, w, s(2.4), true), { gloss: 1, contrast: 1.3 });
      if (i !== 1) { setPx(b, Math.round(c), Math.round(c - 1), g.body[1]); setPx(b, Math.round(c) - 1, Math.round(c) - 2, g.body[5]); }
      break;
    }
    case 'smoke': ball(b, c, c, s(6), s(5.4), r, { gloss: 0 }); ball(b, c - s(3.4), c + s(2), s(3.6), s(3.2), r, { gloss: 0 }); break;
    case 'snow': ball(b, c, c, s(5.6), s(5.2), RAMPS.hairWhite, { gloss: 0.6, texture: (x, y) => (hash2(x, y, i) - 0.5) * 0.16 }); break;
    case 'paper': poly(b, [[c - s(6), c - s(3)], [c + s(5), c - s(5)], [c + s(6), c + s(3)], [c - s(4), c + s(5)]], RAMPS.bone[4]); for (let q = -1; q < 2; q++) rect(b, Math.round(c - s(4)), Math.round(c + q * 2 * k), Math.round(s(8)), 1, RAMPS.dark[4], 'atop'); poly(b, [[c + s(6), c + s(3)], [c + s(2), c + s(3.4)], [c + s(5.6), c - s(1)]], RAMPS.bone[2], 'atop'); break;
    case 'gold': if (i % 2) { ball(b, c, c, s(5), s(4.4), RAMPS.gold, { gloss: 1 }); paint(b, shape.ring(c, c, s(2.4), s(3.2)), RAMPS.gold[2], { mode: 'atop' }); } else { const p = shape.poly([[c - s(6), c + s(3)], [c - s(3), c - s(4)], [c + s(4), c - s(5)], [c + s(6), c + s(1)], [c + s(1), c + s(5)]]); shade(b, p, RAMPS.gold, form.bevel(p, w, w, s(3), true), { gloss: 1 }); } break;
    default: {
      // 종마다 웨지의 벌어진 각, 씨방 수, 덩이의 혹 수가 다르다(여러 종이 한꺼번에 터져도 같은 조각이 반복되지 않게)
      const sd = idSeed(g.id), v1 = hash2(sd, 1, i), v2 = hash2(sd, 2, i), v3 = hash2(sd, 3, i);
      if (i === 0) {
        // 웨지: 바깥 껍질 호와 과육, 씨방
        const a0 = 0.18 + v1 * 0.4, a1 = Math.PI - 0.18 - v2 * 0.4, R = s(12) * (0.88 + v3 * 0.22), oy = c - R * 0.42;
        const out = shape.sector(c, oy, 0, R, a0, a1), fl = shape.sector(c, oy, 0, R - Math.max(1.6, s(2)), a0, a1);
        paint(b, out, (px) => g.body[px < c - s(3) ? 4 : px < c + s(4) ? 3 : 2]); paint(b, fl, r[4]);
        const nLoc = v3 > 0.55 ? 3 : 2, gap = 0.22, span = (a1 - a0 - 0.5 - gap * (nLoc - 1)) / nLoc;
        for (let q = 0; q < nLoc; q++) {
          const b0 = a0 + 0.25 + q * (span + gap);
          paint(b, shape.sector(c, oy, R * 0.28, R * 0.72, b0, b0 + span), r[2]);
          for (let z = 0; z < 2; z++) { const aa = b0 + span * (0.3 + z * 0.4), d = R * (0.42 + hash2(q, z, sd) * 0.2), x = Math.round(c + Math.cos(aa) * d), y = Math.round(oy + Math.sin(aa) * d); setPx(b, x, y, RAMPS.seed[4]); setPx(b, x, y + 1, RAMPS.seed[2]); }
        }
      } else if (i === 1) {
        const p = shape.blob(c, c, s(7.4) * (0.9 + v1 * 0.2), s(6) * (0.9 + v2 * 0.2), 3 + Math.floor(v3 * 3), 0.12, sd + 1); shade(b, p, r, form.sphere(c, c, s(8), s(7)), { gloss: 1, bounce: 0.6 });
        setPx(b, Math.round(c + s(2)), Math.round(c + s(1)), RAMPS.seed[4]); setPx(b, Math.round(c - s(2)), Math.round(c + s(2)), RAMPS.seed[3]);
      } else if (i === 2) {
        const j = (q: number): number => (hash2(sd, q, 7) - 0.5) * s(2.4);
        const p = shape.poly([[c - s(8) + j(1), c + s(2) + j(2)], [c - s(2) + j(3), c - s(6) + j(4)], [c + s(7) + j(5), c - s(3) + j(6)], [c + s(5) + j(7), c + s(5) + j(8)], [c - s(3) + j(9), c + s(6) + j(10)]]);
        shade(b, p, r, form.bevel(p, w, w, s(3)), { gloss: 1 });
        paint(b, strokeShape([[c - s(8) + j(1), c + s(2) + j(2)], [c - s(2) + j(3), c - s(6.4) + j(4)], [c + s(7) + j(5), c - s(3) + j(6)]], s(3), s(2.4)), (px, py) => g.body[py < c - s(3) ? 4 : px < c ? 3 : 2], { mode: 'atop' });
      } else { const p = shape.blob(c, c, s(7), s(6), 3 + Math.floor(v1 * 3), 0.15, sd * 0.37 + 0.4); shade(b, p, g.body, form.sphere(c, c, s(7.4), s(6.6)), { gloss: 0.8 }); paint(b, shape.ellipse(c + s(1), c + s(1), s(3.6), s(3)), r[4], { mode: 'atop' }); }
    }
  }
  return tumble(outline(b));
}
const SPLAT_R = [8, 13, 20, 31];
/** 붉은 토마토 과즙인가(씨앗을 섞을지) */
const isTomato = (hex: string): boolean => { const v = parseInt(hex.replace('#', '').slice(0, 6), 16), R = (v >> 16) & 255, G = (v >> 8) & 255, B = v & 255; return R > 150 && G < 120 && B < 120 && R - G > 90; };
/** 바닥 얼룩. 세로는 0.62로 눌린다. 가장자리는 어둡고 가운데 위에 젖은 빛이 있다. */
export function splatDecal(size: number, kind: number, hex: string): PixelBuf {
  const R = SPLAT_R[Math.max(0, Math.min(3, size))], ry = R * 0.62, w = R * 2 + 6, h = Math.ceil(ry * 2) + 6, b = createBuf(w, h), c = w / 2, d = h / 2, r = juiceRamp(hex), seed = kind * 13 + size * 5 + 1;
  const bits = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => { const a = hash2(i, 1, seed) * 6.283, q = from + (to - from) * hash2(i, 2, seed), rr = R * (0.05 + 0.07 * hash2(i, 3, seed)) + 0.6; return shape.ellipse(c + Math.cos(a) * R * q, d + Math.sin(a) * ry * q, rr * 1.25, rr * 0.85); });
  const main = [
    () => shape.union(shape.splat(c, d, R * 0.86, ry * 0.86, seed, 0.62), ...bits(6, 0.75, 0.95)),
    () => shape.union(shape.splat(c, d, R * 0.95, ry * 0.95, seed, 0.85), ...bits(4, 0.6, 0.9)),
    () => shape.union(shape.splat(c - R * 0.2, d, R * 0.62, ry * 0.7, seed, 0.5), shape.splat(c + R * 0.4, d + ry * 0.2, R * 0.46, ry * 0.5, seed + 3, 0.5), ...bits(5, 0.7, 0.95)),
    () => shape.union(strokeShape([[c - R * 0.62, d - ry * 0.15], [c, d - ry * 0.4], [c + R * 0.9, d + ry * 0.3]], ry * 1.1, ry * 0.2), ...bits(7, 0.5, 0.95)),
    () => shape.union(shape.splat(c, d, R * 0.45, ry * 0.45, seed, 0.4), ...bits(16, 0.45, 0.95)),
    () => shape.union(shape.ellipse(c, d, R * 0.5, ry * 0.5), ...Array.from({ length: 7 }, (_, i) => { const a = i * 0.9 + hash2(i, 5, seed) * 0.4, q = 0.6 + hash2(i, 6, seed) * 0.36; return shape.union(shape.capsule(c, d, c + Math.cos(a) * R * q, d + Math.sin(a) * ry * q, ry * 0.26, ry * 0.08), shape.ellipse(c + Math.cos(a) * R * q, d + Math.sin(a) * ry * q, ry * 0.15 + 0.5, ry * 0.13 + 0.4)); })),
    () => shape.union(shape.blob(c, d, R * 0.82, ry * 0.8, 5, 0.1, seed), shape.blob(c + R * 0.3, d + ry * 0.35, R * 0.4, ry * 0.4, 4, 0.12, 1), ...bits(3, 0.85, 0.95)),
    () => shape.union(shape.star(c, d, R * 0.96, R * 0.4, 8, hash2(1, 1, seed), 0.62), shape.ellipse(c, d, R * 0.56, ry * 0.56), ...bits(6, 0.7, 0.95)),
  ][kind % 8]();
  const f = distanceField(main, w, h), tomato = isTomato(hex);
  // 가장자리 1픽셀은 어둡고(아래쪽 가장자리는 더 어둡다), 안쪽은 웅덩이처럼 뭉친 짙은 고임과 옅은 막으로 나뉜다(픽셀마다 흩뿌리지 않는다)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = f[y * w + x];
      if (v <= 0) continue;
      const below = y + 1 < h && f[(y + 1) * w + x] <= 0, pool = noise2(x / 4.2, y / 2.6, seed), film = noise2(x / 3 + 7, y / 2 + 3, seed + 9);
      const col = v < 1.2 ? r[below ? 1 : 2] : v < 2.2 ? r[pool > 0.55 ? 2 : 3] : pool > 0.7 ? r[2] : v > 3 && film > 0.74 ? r[4] : r[3];
      setPx(b, x, y, alpha(col, v < 1.2 ? 0.88 : 0.95));
    }
  // 젖은 빛
  const wet = (ox: number, oy: number, l: number): void => { for (let i = 0; i < l; i++) { const x = Math.round(c + ox * R + i), y = Math.round(d + oy * ry); if (f[y * w + x] > 1.8) setPx(b, x, y, r[i === 0 || i === l - 1 ? 4 : 5]); if (f[(y + 1) * w + x - 1] > 1.8 && i < l - 1) setPx(b, x - 1, y + 1, r[4]); } };
  wet(-0.38, -0.3, 2 + size * 2); if (size > 0) wet(0.12 + hash2(kind, 1, 3) * 0.2, -0.08, 1 + size);
  // 토마토 과즙에만 씨앗이 섞인다. 다른 과즙은 제 램프의 밝은 거품이 뜬다
  for (let i = 0; i < size * 3 + 1; i++) { const x = Math.round(c + (hash2(i, 8, seed) - 0.5) * R), y = Math.round(d + (hash2(i, 9, seed) - 0.5) * ry); if (f[y * w + x] > 2) { if (tomato) { setPx(b, x, y, RAMPS.seed[4]); setPx(b, x, y + 1, RAMPS.seed[2]); } else if (i % 2 === 0) { setPx(b, x, y, r[5]); setPx(b, x + 1, y + 1, r[4]); } } }
  return b;
}
/** 날아가는 과즙 방울. 0프레임은 둥글고 1프레임은 늘어난다(오른쪽이 앞) */
export function dropFrames(size: number, hex: string): Made {
  const r = juiceRamp(hex), R = [1, 1.6, 2.4, 3.4][Math.max(0, Math.min(3, size))], n = Math.ceil(R * 5) + 4 | 1, c = n / 2;
  return sprite([0, 1].map((f) => {
    const b = createBuf(n, n);
    const s = f === 0 ? shape.ellipse(c, c, R, R) : shape.union(shape.ellipse(c + R * 0.6, c, R * 1.05, R * 0.85), shape.capsule(c + R * 0.4, c, c - R * 1.7, c, R * 0.75, 0.4));
    if (size === 0) paint(b, s, r[3]); else { shade(b, s, r, form.sphere(c + (f ? R * 0.5 : 0), c, R * 1.2, R * 1.1), { gloss: 1 }); outline(b, { color: r[1] }); }
    if (size > 1) setPx(b, Math.floor(c - R * 0.3 + (f ? R * 0.5 : 0)), Math.floor(c - R * 0.4), r[5]);
    return b;
  }), { fps: 8, loop: false, ax: Math.floor(n / 2), ay: Math.floor(n / 2) });
}
const seedFrames = (g: GoreSource): Made => {
  const b = createBuf(7, 7), r = g.gut === 'flesh' || g.gut === 'goo' || g.gut === 'lava' ? RAMPS.seed : gutRamp(g);
  paint(b, shape.ellipse(3.5, 3.5, 1.6, 2.2), r[3]); setPx(b, 3, 2, r[5]); setPx(b, 3, 3, r[4]); setPx(b, 4, 5, r[2]);
  return tumble(outline(b, { color: r[1] }));
};
const leafFrames = (g: GoreSource): Made => sprite([0, 1, 2, 3].map((i) => {
  const b = createBuf(25, 25), k = Math.min(1.5, Math.max(0.8, g.rx / 13)) * 10, q = [1, 0.75, 0.35, 0.75][i];
  leaf(b, [12.5 - k * 0.45, 13.5 + (i === 3 ? 1 : 0)], i === 3 ? 0.35 : -0.25, k, 6.6 * q + 0.8, 0.7 - i * 0.3, g.leaf, i === 2 ? -1 : 0, { vein: q > 0.7, serrate: true });
  paint(b, shape.capsule(12.5 - k * 0.45, 13.5 + (i === 3 ? 1 : 0), 12.5 - k * 0.62, 15 + (i === 3 ? 1 : 0), 0.7), g.leaf[2]);
  return outline(b);
}), { fps: 8, loop: true, ax: 12, ay: 12 });

/** 적 하나(보스 포함)의 조각을 등록한다. */
export function registerGore(reg: ArtRegistry, g: GoreSource): void {
  const p = `vfx/gore/${g.id}/`;
  reg.add(`${p}half0`, () => half(g, 0)).add(`${p}half1`, () => half(g, 1));
  for (let i = 0; i < 4; i++) reg.add(`${p}chunk${i}`, () => chunk(g, i));
  reg.add(`${p}seed`, () => seedFrames(g)).add(`${p}leaf`, () => leafFrames(g));
  const n = g.props ? g.props().length : 0;
  for (let i = 0; i < n; i++) reg.add(`${p}prop${i}`, () => tumble(g.props!()[i]));
}
/** 색·크기를 정하는 공용 얼룩과 방울 */
export function registerJuice(reg: ArtRegistry): void {
  const sample = ['d7262e', 'ff9a3d', '8fcf4a', '53cbf0', '161615'];
  reg.prefix('vfx/foe/splat/', (rest) => { const [s, k, hex] = rest.split('/'); return splatDecal(Number(s), Number(k), hex); }, { ids: () => [0, 1, 2, 3].flatMap((s) => Array.from({ length: 8 }, (_, k) => `${s}/${k}/${sample[(k + s) % sample.length]}`)), match: (r) => /^[0-3]\/[0-7]\/#?[0-9a-fA-F]{6}$/.test(r) });
  reg.prefix('vfx/foe/drop/', (rest) => { const [s, hex] = rest.split('/'); return dropFrames(Number(s), hex); }, { ids: () => [0, 1, 2, 3].map((s) => `${s}/${sample[s]}`), match: (r) => /^[0-3]\/#?[0-9a-fA-F]{6}$/.test(r) });
}
