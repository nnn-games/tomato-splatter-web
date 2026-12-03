// 소환수 4종(덩굴손·불빛 정령·과육 골렘·칼 혼)의 idle/move/attack. 오른쪽을 본다(왼쪽은 좌우 반전). 기준점은 발밑.
//
// id: vfx/summon/<유닛>/<idle|move|attack>  (summon/… 도 같은 그림)
import type { Sprite } from '@/core/contracts';
import { hash2, shape, strokeShape, type Pt } from '../core';
import { type ArtRegistry } from '../registry';
import { vfxPal } from './palette';
import { BASE, CORE, DEEP, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, mixN, sheetSprite, toneMemo, type ToneSheet, len2 } from './raster';

export const SUMMON_UNITS = ['vineling', 'sprite', 'golem', 'spirit_blade'] as const;
type Anim = 'idle' | 'move' | 'attack';
const wave = (p: number, o = 0): number => Math.sin((p + o) * TAU);
/** 은행이 있는 실루엣을 따로 둥글려 얹는다(앞 부위와 외곽선으로 갈린다). */
function part(t: Tones, bk: number, width: number, draw: (q: Tones) => void, opts: { heat?: number; line?: boolean } = {}): void {
  const q = new Tones(t.w, t.h);
  draw(q);
  if (bk) for (let i = 0; i < q.d.length; i++) if (q.d[i]) q.d[i] = bank(bk, q.d[i] & 7);
  q.bevel(width, opts.heat ?? 0, bk);
  if (opts.line ?? true) q.outline(LINE);
  t.stamp(q, 0, 0);
}
const dots = (t: Tones, tone: number, ...pts: readonly Pt[]): void => { for (const [x, y] of pts) t.set(Math.round(x), Math.round(y), tone); };

/* 덩굴손 · 은행 0 덩굴, 1 눈·씨, 2 꽃봉오리, 3 어둠 */
function vineling(anim: Anim, i: number, n: number): Tones {
  const W = 66, H = 38, t = new Tones(W, H), p = i / n, gy = H - 3;
  const hop = anim === 'move' ? Math.abs(wave(p, 0)) * 3 : 0, sq = anim === 'idle' ? wave(p) * 0.6 : anim === 'move' ? (hop < 0.6 ? 1.2 : -0.8) : [0.8, 1.6, -1.4, -1, 0.2, 0][i];
  const lean = anim === 'attack' ? [-2, -4, 5, 5, 2, 0][i] : anim === 'move' ? 1.5 : 0, cx = 20 + lean, cy = gy - 8 - hop - sq * 0.4, rx = 7.4 + sq * 0.5, ry = 6.8 - sq * 0.5;
  // 채찍 꼬리: 뒤에서 위로 말려 있다가 앞으로 뻗는다
  const reach = anim === 'attack' ? [0, -0.3, 1, 0.9, 0.4, 0.1][i] : 0, sway = wave(p, 0.2) * 1.6;
  const a: Pt = [cx - 3, cy - 3], b: Pt = [mixN(cx - 12, cx + 4, Math.max(0, reach)), cy - 12 - sway * 0.5], c: Pt = [mixN(cx - 9 + sway, cx + 18, reach), mixN(cy - 21, cy - 12, Math.max(0, reach))], d: Pt = [mixN(cx - 1 + sway, cx + 33, reach), mixN(cy - 16, cy + 2, Math.max(0, reach))];
  part(t, 0, 1.8, (q) => q.fill(strokeShape([a, b, c, d], 4.2, 2, 16), BASE));
  for (const [u, s] of [[0.35, -1], [0.6, 1], [0.8, -1]] as const) { const x = (1 - u) ** 3 * a[0] + 3 * (1 - u) ** 2 * u * b[0] + 3 * (1 - u) * u * u * c[0] + u ** 3 * d[0], y = (1 - u) ** 3 * a[1] + 3 * (1 - u) ** 2 * u * b[1] + 3 * (1 - u) * u * u * c[1] + u ** 3 * d[1]; t.spike(x, y, x + 1, y + s * 3.4, 2, SHINE, 0, 'over'); }
  // 꽃봉오리 끝
  part(t, 2, 2, (q) => { q.fill(shape.ellipse(d[0], d[1], 3.2, 2.9), BASE); q.spike(d[0], d[1], d[0] + (reach > 0.5 ? 5 : 2), d[1] + (reach > 0.5 ? 1 : 3), 4, BASE, 0.2, 'over'); });
  // 잎 발
  for (const s of [-1, 1]) { const step = anim === 'move' ? wave(p, s > 0 ? 0 : 0.5) * 2.4 : 0; part(t, 0, 1.6, (q) => q.fill(shape.ellipse(cx - lean * 0.6 + s * 4.6 + step, gy - 1.2 - (anim === 'move' ? hop * 0.7 : 0), 3.6, 1.9), BASE), { heat: -0.6 }); }
  // 몸
  part(t, 0, 5, (q) => q.fill(shape.ellipse(cx, cy, rx, ry), BASE), { heat: 0.8 });
  t.line(cx - 5, cy + 3, cx - 1, cy + 5, SHADE, 'atop');
  // 잎 왕관
  for (const [ax, ay] of [[-6, -7], [-1, -9], [5, -8]] as const) part(t, 0, 1.6, (q) => q.spike(cx - 1, cy - ry + 2.4, cx + ax + wave(p, ax / 9) * 0.8, cy + ay - 1 + sq * 0.5, 5, BASE, 0.4, 'over'), { heat: 0.5 });
  // 얼굴: 짝짝이 사나운 눈과 이
  const fx = Math.round(cx + 2), fy = Math.round(cy - 1);
  dots(t, bank(3, LINE), [fx - 4, fy - 2], [fx - 3, fy - 2], [fx + 3, fy - 2], [fx + 2, fy - 2], [fx - 5, fy - 3], [fx + 4, fy - 3]);
  dots(t, bank(1, LIGHT), [fx - 4, fy - 1], [fx - 3, fy - 1], [fx + 2, fy - 1], [fx + 3, fy - 1], [fx - 4, fy], [fx + 3, fy]);
  dots(t, bank(3, LINE), [fx - 3, fy], [fx + 2, fy]);
  const open = anim === 'attack' && i >= 2 && i <= 3;
  for (let x = -3; x <= 3; x++) dots(t, bank(3, LINE), [fx - 0.5 + x, fy + 2 + (Math.abs(x) === 3 ? -1 : 0)]);
  if (open) { for (let x = -2; x <= 2; x++) dots(t, bank(3, LINE), [fx - 0.5 + x, fy + 3]); }
  dots(t, bank(1, CORE), [fx - 2, fy + 2], [fx + 1, fy + 2]);
  return t;
}

/* 불빛 정령 · 은행 0 빛, 1 잎 날개, 2 어둠 */
function lightSprite(anim: Anim, i: number, n: number): Tones {
  const W = 34, H = 40, t = new Tones(W, H), p = i / n, flap = wave(p * (anim === 'idle' ? 1 : 2)), bob = wave(p) * 1.6, cx = 17 + (anim === 'attack' ? [-1, -2, 2, 1, 0, 0][i] : anim === 'move' ? 1 : 0), cy = 17 + bob, r = anim === 'attack' ? [5.6, 4.6, 6.8, 6.2, 5.8, 5.5][i] : 5.6 + wave(p, 0.3) * 0.2;
  // 빛 무리
  // 바깥 무리는 체크 디더 대신 한 색 반투명 테
  t.fill(shape.ellipse(cx, cy, r + 4, r + 4), SHADE | HALF);
  t.fill(shape.ellipse(cx, cy, r + 2.6, r + 2.6), BASE | HALF);
  // 잎 날개 두 쌍
  for (const s of [-1, 1]) for (const [k, len] of [[0, 9.5], [1, 6.5]] as const) part(t, 1, 1.6, (q) => { const a = (s < 0 ? Math.PI : 0) + s * (-0.75 + k * 0.95 + flap * 0.38 * (k ? -0.6 : 1)); q.spike(cx + s * r * 0.6, cy - 1 + k * 2, cx + s * r * 0.5 + Math.cos(a) * len, cy - 1 + k * 2 + Math.sin(a) * len, 5.4 - k, BASE, 0.5, 'over'); }, { heat: k ? -0.3 : 0.5 });
  // 꼬리 불씨
  for (let k = 0; k < 3; k++) { const q = (p + k / 3) % 1; t.set(cx - (anim === 'move' ? q * 9 : wave(q, k) * 3), cy + r + 1 + q * 9, q < 0.5 ? LIGHT : BASE); }
  const body = new Tones(W, H);
  body.hot(cx, cy, r, r, [0.5, 0.72, 0.88, 1], CORE); body.spike(cx - 1, cy - r + 1.4, cx - 2 + flap, cy - r - 4, 3, (u) => (u > 0.6 ? LIGHT : SHINE), 0.3, 'over'); body.outline(LINE); t.stamp(body, 0, 0);
  const fx = Math.round(cx + 1), fy = Math.round(cy - 1), blink = anim === 'idle' && i === 3;
  if (blink) dots(t, bank(2, LINE), [fx - 3, fy + 1], [fx - 2, fy + 1], [fx + 1, fy + 1], [fx + 2, fy + 1]);
  else dots(t, bank(2, LINE), [fx - 2, fy], [fx - 2, fy + 1], [fx + 1, fy], [fx + 1, fy + 1]);
  dots(t, bank(2, LINE), [fx - 1, fy + 3], [fx, fy + 3]);
  if (anim === 'attack' && i >= 2 && i < 5) { const R = 5 + (i - 2) * 4; t.each((x, y) => { const d = len2(x - cx - 8, y - cy); return d < R && d > R - 1.6 + (i - 2) * 0.3 && x > cx + 2 ? (i < 4 ? SHINE : LIGHT) : 0; }); t.glint(cx + 9, cy, 5 - (i - 2) * 2); }
  return t;
}

/* 과육 골렘 · 은행 0 과육, 1 덩굴, 2 눈빛, 3 어둠 */
function golem(anim: Anim, i: number, n: number): Tones {
  const W = 82, H = 60, t = new Tones(W, H), p = i / n, gy = H - 4, cx = 34;
  const breathe = anim === 'idle' ? wave(p) * 0.8 : 0, walk = anim === 'move' ? wave(p) : 0, bounce = anim === 'move' ? Math.abs(wave(p * 2, 0.25)) * 1.5 : 0;
  const atk = anim === 'attack' ? i : -1, lean = atk < 0 ? walk * 0.8 : [-2, -4, -3, 5, 5, 2][atk], drop = atk >= 3 && atk <= 4 ? 3 : 0, bx = cx + lean, by = gy - 22 + breathe * 0.5 - bounce + drop;
  // 때리는 팔의 손 위치
  const fistR: Pt = atk < 0 ? [bx + 15 + walk * 4, gy - 11 - breathe] : ([[bx + 13, by + 2], [bx + 8, by - 20], [bx + 13, by - 23], [bx + 22, gy - 6], [bx + 22, gy - 5], [bx + 17, gy - 10]] as Pt[])[atk], fistL: Pt = atk < 0 ? [bx - 15 - walk * 4, gy - 11 + breathe] : ([[bx - 14, gy - 12], [bx - 12, by - 14], [bx - 8, by - 18], [bx + 8, gy - 7], [bx + 8, gy - 6], [bx - 12, gy - 10]] as Pt[])[atk];
  const arm = (f: Pt, sx: number, heat: number): void => {
    part(t, 0, 3.4, (q) => q.fill(shape.capsule(bx + sx, by - 4, f[0], f[1], 4.6, 5), BASE), { heat });
    part(t, 1, 1.5, (q) => { q.fill(strokeShape([[mixN(bx + sx, f[0], 0.45) - 5, mixN(by - 4, f[1], 0.45)], [mixN(bx + sx, f[0], 0.5), mixN(by - 4, f[1], 0.5) + 3], [mixN(bx + sx, f[0], 0.55) + 5, mixN(by - 4, f[1], 0.55) - 1]], 2.2, 2, 6), BASE); }, { heat: heat * 0.5, line: false });
    part(t, 0, 4.4, (q) => q.fill(shape.round(f[0] - 7, f[1] - 6, 14, 12.5, 5), BASE), { heat: heat + 0.2 });
    for (const k of [-3, 0, 3]) t.line(f[0] + k, f[1] + 2, f[0] + k, f[1] + 5, DEEP, 'atop');
  };
  arm(fistL, -9, -0.75);
  // 다리
  for (const s of [-1, 1]) { const st = walk * s * 3.4, lift = anim === 'move' ? Math.max(0, wave(p, s > 0 ? 0.25 : 0.75)) * 2.6 : 0; part(t, 0, 3, (q) => { q.fill(shape.capsule(cx + lean * 0.4 + s * 6.4, by + 9, cx + s * 7 + st, gy - 4 - lift, 5.2, 5), BASE); q.fill(shape.ellipse(cx + s * 7.4 + st, gy - 3 - lift, 6.4, 3.6), BASE); }, { heat: -0.35 }); }
  // 몸통: 짓이긴 토마토 덩어리
  part(t, 0, 8, (q) => { q.fill(shape.blob(bx, by, 15, 13.5 + breathe * 0.4, 5, 0.04, 0.6), BASE); });
  // 과육이 드러난 가슴과 씨
  t.fill(shape.ellipse(bx + 3, by + 3, 6.6, 5.4), DEEP, 'atop'); t.fill(shape.ellipse(bx + 3.4, by + 3.4, 5.4, 4.2), LIGHT, 'atop'); for (const [x, y] of [[0, 2], [4, 1], [2, 5], [6, 4]] as const) { t.set(bx + x, by + y, bank(2, SHINE)); t.set(bx + x + 1, by + y, bank(2, BASE)); }
  // 몸을 묶은 덩굴
  part(t, 1, 1.6, (q) => { q.fill(strokeShape([[bx - 14, by - 3], [bx - 5, by + 6], [bx + 2, by - 9], [bx + 13, by - 6]], 2.8, 2.2, 14), BASE); q.fill(strokeShape([[bx - 12, by + 7], [bx - 2, by + 13], [bx + 6, by + 11], [bx + 13, by + 6]], 2.6, 2, 10), BASE); }, { line: false });
  for (const [x, y] of [[-8, 1], [9, -9], [-2, 10]] as const) t.spike(bx + x, by + y, bx + x - 1, by + y - 3.4, 2, bank(1, SHINE), 0, 'over');
  // 머리
  const hx = bx + 5 + lean * 0.5, hy = by - 13 + (atk >= 3 ? 2 : 0);
  part(t, 0, 4, (q) => q.fill(shape.ellipse(hx, hy, 8.4, 7), BASE), { heat: 0.2 });
  for (const [dx, dy] of [[-8, -6], [-3, -9], [3, -9], [8, -5]] as const) part(t, 1, 1.4, (q) => q.spike(hx, hy - 5, hx + dx, hy + dy - 1, 4.4, BASE, 0.4, 'over'), { heat: 0.4 });
  const ex = Math.round(hx + 1), ey = Math.round(hy);
  dots(t, bank(3, LINE), [ex - 5, ey - 2], [ex - 4, ey - 1], [ex - 3, ey - 1], [ex + 5, ey - 2], [ex + 4, ey - 1], [ex + 3, ey - 1], [ex - 2, ey], [ex + 2, ey]);
  dots(t, bank(2, atk >= 1 && atk <= 3 ? CORE : LIGHT), [ex - 4, ey], [ex - 3, ey], [ex + 3, ey], [ex + 4, ey]); dots(t, bank(2, SHINE), [ex - 3, ey + 1], [ex + 3, ey + 1]);
  for (let x = -4; x <= 4; x++) dots(t, bank(3, LINE), [ex + x, ey + 3 + (x % 2 ? 1 : 0)]);
  if (atk >= 2 && atk <= 3) for (let x = -3; x <= 3; x++) dots(t, bank(3, LINE), [ex + x, ey + 5]);
  arm(fistR, 10, 0.2);
  // 땅을 친 충격
  if (atk === 3 || atk === 4) { for (let k = 0; k < 9; k++) { const a = -Math.PI + (k / 8) * Math.PI, l = atk === 3 ? 12 : 16; t.spike(fistR[0] - 3 + Math.cos(a) * 7, gy - 1 + Math.sin(a) * 3, fistR[0] - 3 + Math.cos(a) * l, gy - 1 + Math.sin(a) * l * 0.5, 3, bank(2, atk === 3 ? CORE : LIGHT), 0, 'under'); } }
  return t;
}

/* 칼 혼 · 은행 0 혼, 1 자루 */
function spiritBlade(anim: Anim, i: number, n: number): Tones {
  const W = 60, H = 60, t = new Tones(W, H), p = i / n, bob = wave(p) * 2;
  const ang = anim === 'idle' ? Math.PI / 2 + wave(p, 0.25) * 0.1 : anim === 'move' ? 0.7 + wave(p) * 0.08 : [-2.4, -2.6, -0.4, 0.6, 1.2, 1.5][i], cx = 30 + (anim === 'attack' ? [-3, -4, 3, 5, 3, 0][i] : 0), cy = 28 + (anim === 'attack' ? 0 : bob), c = Math.cos(ang), s = Math.sin(ang);
  const at = (f: number, r: number): Pt => [cx + c * f - s * r, cy + s * f + c * r];
  // 휘두른 궤적
  if (anim === 'attack' && i >= 2 && i <= 4) { const a0 = [-2.4, -1.2, 0.1][i - 2], a1 = ang - 0.1; t.each((x, y) => { const dx = x - cx + c * 6, dy = y - cy + s * 6, r = len2(dx, dy), a = Math.atan2(dy, dx); if (a < a0 || a > a1 || r > 27) return 0; const u = (a - a0) / (a1 - a0), th = 11 * u * (i === 4 ? 0.5 : 1), x2 = (27 - r) / Math.max(0.5, th); return x2 < 0 || x2 > 1 ? 0 : x2 < 0.3 && i < 4 ? CORE : x2 < 0.55 ? SHINE : x2 < 0.8 ? LIGHT : BASE; }); }
  // 혼 꼬리
  for (let k = 0; k < 3; k++) { const off = (k - 1) * 3, wv = wave(p, k * 0.3) * 2.4, [x0, y0] = at(-8, off * 0.5), [x1, y1] = anim === 'idle' ? [x0 + off * 1.2 + wv, y0 - 10 - k * 2] as Pt : at(-19 - k * 2, off + wv); t.fill(strokeShape([[x0, y0], [(x0 + x1) / 2 + wv, (y0 + y1) / 2], [x1, y1]], 4, 1, 8), k === 1 ? BASE | HALF : SHADE | HALF); }
  const q = new Tones(W, H), [tx, ty] = at(19, 0), [bx, by] = at(-3, 0);
  q.spike(bx, by, tx, ty, 8, (u, sd) => (Math.abs(sd) < 0.18 && u < 0.8 ? CORE : sd * (c - s) < 0 ? SHINE : u > 0.85 ? SHINE : LIGHT), 0.12, 'over');
  const [g0x, g0y] = at(-3, -6.5), [g1x, g1y] = at(-3, 6.5), [h0x, h0y] = at(-4, 0), [h1x, h1y] = at(-11, 0);
  q.fill(shape.capsule(h0x, h0y, h1x, h1y, 1.5), bank(1, SHADE)); q.fill(shape.capsule(g0x, g0y, g1x, g1y, 1.7), bank(1, LIGHT)); q.fill(shape.ellipse(h1x, h1y, 2.1, 2.1), bank(1, SHINE));
  q.set(...(at(-3, 0).map(Math.floor) as [number, number]), CORE);
  // 자루에 깃든 눈
  const [ex, ey] = at(1.5, 0).map(Math.floor); if (hash2(i, 1, 9) > 0.15) { q.set(ex, ey, LINE); q.set(ex + 1, ey, LINE); q.set(ex, ey - 1, DEEP); }
  q.outline(LINE); t.stamp(q, 0, 0); t.halo(1, DEEP);
  return t;
}

const DEF: Readonly<Record<string, { draw: (a: Anim, i: number, n: number) => Tones; n: readonly [number, number, number]; fps: readonly [number, number, number]; pals: readonly string[]; ax: number; ay: number }>> = {
  vineling: { draw: vineling, n: [6, 6, 6], fps: [7, 12, 14], pals: ['vine', 'seed', 'rose', 'ink'], ax: 20, ay: 35 },
  sprite: { draw: lightSprite, n: [6, 6, 6], fps: [8, 12, 14], pals: ['sprite', 'vine', 'earth'], ax: 17, ay: 38 },
  golem: { draw: golem, n: [6, 8, 6], fps: [6, 10, 12], pals: ['splat', 'vine', 'light', 'earth'], ax: 34, ay: 56 },
  spirit_blade: { draw: spiritBlade, n: [6, 6, 6], fps: [8, 10, 16], pals: ['physical', 'gold'], ax: 30, ay: 54 },
};
const ANIMS: readonly Anim[] = ['idle', 'move', 'attack'];

export function summonSprite(unit: string, anim: string, pal?: string): Sprite {
  const d = DEF[unit] ?? DEF.vineling, k = Math.max(0, ANIMS.indexOf(anim as Anim)), n = d.n[k];
  const sheet: ToneSheet = toneMemo(`summon/${unit}/${k}`, () => ({ frames: Array.from({ length: n }, (_, i) => { const t = d.draw(ANIMS[k], i, n); return t; }), ax: d.ax, ay: d.ay }));
  return sheetSprite(sheet, (pal ? [pal, ...d.pals.slice(1)] : d.pals).map(vfxPal), { fps: d.fps[k], loop: k < 2, half: 0.45 });
}
export function registerSummons(reg: ArtRegistry): void {
  for (const prefix of ['vfx/summon/', 'summon/'])
    reg.prefix(prefix, (rest) => { const [u, a, pal] = rest.split('/'); return summonSprite(u, a ?? 'idle', pal); }, { match: (r) => r.split('/')[0] in DEF, ids: () => (prefix === 'summon/' ? [] : SUMMON_UNITS.flatMap((u) => ANIMS.map((a) => `${u}/${a}`))) });
}
