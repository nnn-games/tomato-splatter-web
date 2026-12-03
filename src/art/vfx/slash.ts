// 무기 궤적: 유형별 베기 호, 찌르기, 휠윈드, 앞으로 나가는 초승달 파동, 돌진 잔상. 방향은 픽셀 격자에서 직접 그린다.
//
// 매개 문자열: r<반지름px> a<각도°> d<방향 0~23> w<폭px> n<길이px> l(왼쪽 휘두름) f(마무리 큰 것) b/t(뒤·앞 절반)
import type { Sprite, WeaponClass } from '@/core/contracts';
import { alpha, hash2, shape } from '../core';
import type { ArtRegistry } from '../registry';
import { VFX_PALS, vfxPal, type VfxRamp } from './palette';
import { BASE, CORE, DEEP, GY, groundK, HALF, LIGHT, LINE, SHADE, SHINE, TAU, Tones, bank, cropSheet, mixN, sat, seq, sheetSprite, toneMemo, type ToneSheet, len2, noise2 } from './raster';

/** 방향 수. 24면 한 칸 15도라 눈에 띄는 어긋남이 없다. */
export const DIRS = 24;
export const dirOf = (angle: number): number => ((Math.round((angle / TAU) * DIRS) % DIRS) + DIRS) % DIRS;
export const dirAngle = (d: number): number => (d / DIRS) * TAU;

export interface SlashParams { r: number; a: number; d: number; w: number; n: number; left: boolean; fin: boolean; half: '' | 'b' | 't' }
export function parseParams(text: string | undefined, def: Partial<SlashParams> = {}): SlashParams {
  const num = (k: string, fb: number): number => { const m = text?.match(new RegExp(`${k}(\\d+)`)); return m ? Number(m[1]) : fb; };
  const flags = (text ?? '').replace(/[a-z]\d+/g, '');
  return { r: num('r', def.r ?? 48), a: num('a', def.a ?? 120), d: num('d', def.d ?? 0), w: num('w', def.w ?? 20), n: num('n', def.n ?? 64), left: flags.includes('l'), fin: flags.includes('f'), half: flags.includes('b') ? 'b' : flags.includes('t') ? 't' : '' };
}

/* ───────────────────────── 베기 호 ───────────────────────── */

interface Style {
  /** 반지름에 대한 두께 */ thick: number; /** 꼬리가 가늘어지는 지수 */ taper: number; /** 꼬리가 안으로 말리는 정도 */ curl: number; /** 안쪽 가장자리 들쭉날쭉 */ jag: number; jagN: number;
  /** 갈라짐 */ streak: number; /** 머리 앞면 기울기 */ slant: number; /** 바깥 흰 날의 폭 */ edge: number; /** 안쪽에 따라오는 얇은 잔선 */ ghosts: readonly number[]; /** 둔기: 짧은 호와 끝점 충격 */ blunt?: boolean;
  /** 떨어져 나가는 조각 수 */ chips: number;
}
export const SLASH_STYLES: Readonly<Record<WeaponClass, Style>> = {
  sword1h: { thick: 0.26, taper: 0.8, curl: 0.06, jag: 0.1, jagN: 7, streak: 0.8, slant: 0.9, edge: 0.3, ghosts: [0.44], chips: 4 },
  sword2h: { thick: 0.36, taper: 0.7, curl: 0.1, jag: 0.12, jagN: 9, streak: 1, slant: 0.8, edge: 0.26, ghosts: [0.55], chips: 6 },
  axe1h: { thick: 0.44, taper: 1.2, curl: 0.14, jag: 0.26, jagN: 6, streak: 0.8, slant: 0.35, edge: 0.24, ghosts: [], chips: 6 },
  axe2h: { thick: 0.42, taper: 0.95, curl: 0.12, jag: 0.3, jagN: 11, streak: 1.1, slant: 0.45, edge: 0.22, ghosts: [0.62], chips: 8 },
  mace1h: { thick: 0.3, taper: 0.5, curl: 0.04, jag: 0.08, jagN: 5, streak: 1.3, slant: 0.1, edge: 0.5, ghosts: [], blunt: true, chips: 5 },
  mace2h: { thick: 0.38, taper: 0.45, curl: 0.06, jag: 0.12, jagN: 6, streak: 1.4, slant: 0.05, edge: 0.45, ghosts: [], blunt: true, chips: 8 },
};
/** 원소마다 궤적에 얹는 모양(색만 바꾸지 않는다): 얼음 결정, 번개 가지, 독 방울, 불티. */
export type Garnish = '' | 'ice' | 'bolt' | 'drip' | 'ember';
const GARNISH: Readonly<Record<string, Garnish>> = { cold: 'ice', frost: 'ice', ice: 'ice', snow: 'ice', lightning: 'bolt', storm: 'bolt', shock: 'bolt', poison: 'drip', toxic: 'drip', fire: 'ember', lava: 'ember' };
export const garnishOf = (pal: string): Garnish => GARNISH[pal] ?? '';

/** [머리, 꼬리, 두께, 갈라짐, 식음] */
const SWEEP: readonly (readonly [number, number, number, number, number])[] = [
  [0.5, 0, 0.8, 0, 0],
  [0.94, 0, 1, 0, 0],
  [1, 0.16, 0.9, 0.12, 0],
  [1, 0.4, 0.68, 0.5, 1],
  [1, 0.62, 0.42, 0.78, 2],
];
/** 둔기는 짧은 호가 금방 끝나고 끝점이 터진다. */
const SWEEP_BLUNT: readonly (readonly [number, number, number, number, number])[] = [
  [0.6, 0, 0.85, 0, 0],
  [1, 0.05, 1, 0, 0],
  [1, 0.38, 0.8, 0.2, 1],
  [1, 0.66, 0.55, 0.55, 1],
  [1, 0.88, 0.32, 0.8, 2],
];
const toneOfHeat = (h: number): number => (h > 0.84 ? CORE : h > 0.68 ? SHINE : h > 0.48 ? LIGHT : h > 0.28 ? BASE : h > 0.08 ? SHADE : DEEP);
/** 칸을 n단 식힌다. 가장 어두워도 SHADE. */
const cool = (t: number, n: number): number => (n <= 0 ? t : Math.max(SHADE, Math.min(t, LIGHT) - n));

export function slashSheet(cls: WeaponClass, p: SlashParams, g: Garnish = ''): ToneSheet {
  const st = SLASH_STYLES[cls], blunt = !!st.blunt, R = p.r * (p.fin ? 1.1 : 1), arc = (Math.min(350, p.a) * (blunt ? 0.74 : 1) * Math.PI) / 180, rot = dirAngle(p.d), sy = 0.88;
  const size = Math.ceil(R * 2) + (blunt ? 64 : 24), c = size / 2, cr = Math.cos(rot), sr = Math.sin(rot), seed = cls.length * 13 + (p.left ? 7 : 1) + cls.charCodeAt(0);
  const thick = R * st.thick * (p.fin ? 1.15 : 1), arcPx = arc * R, flip = p.left ? -1 : 1;
  const angOf = (s: number): number => (s * arc - arc / 2) * flip + rot;
  const at = (s: number, rr: number): [number, number] => { const a = angOf(s); return [c + Math.cos(a) * rr, c + Math.sin(a) * rr * sy]; };
  const sweep = blunt ? SWEEP_BLUNT : SWEEP;
  const frames = sweep.map(([h, q, k, split0, chill], fi) => {
    const t = new Tones(size, size);
    t.each((px, py) => {
      const dx = px - c, dy = (py - c) / sy, r = len2(dx, dy);
      if (r > R + 0.5 || r < R * 0.25) return 0;
      let a = Math.atan2(dy * cr - dx * sr, dx * cr + dy * sr);
      if (p.left) a = -a;
      const s = ((((a + arc / 2) % TAU) + TAU) % TAU) / arc;
      if (s > 1.005) return 0;
      const u = (s - q) / (h - q);
      if (u < 0 || u > 1) return 0;
      const Rout = R * (1 - st.curl * (1 - u) * (1 - u)), off = Rout - r;
      if (off < 0) return 0;
      // 머리는 둥글게 깎는다: 칼은 바깥 날을 따라 뾰족해지고, 둔기는 양쪽이 둥글다
      const hc = blunt ? 0.86 : 0.74, cap = u > hc ? Math.sqrt(Math.max(0, 1 - ((u - hc) / (1 - hc)) ** 2)) : 1;
      const saw = g === 'ice' ? Math.abs((((s * arcPx) / 15) % 1) - 0.5) * 0.36 - 0.09 : 0;
      // 앞 1/4은 2px 더 굵다: 머리가 무겁게 밀고 나가고 꼬리는 가볍다
      const lead = fi <= 2 ? 2 * sat((u - 0.62) / 0.16) * (blunt ? 1 : cap) * (fi === 2 ? 0.5 : 1) : 0;
      const th = thick * k * Math.pow(Math.max(0.001, u), st.taper) * (blunt ? 1 : cap) * (1 + st.jag * (noise2(s * st.jagN, 3, seed) * 2 - 1) * (1.1 - u * 0.7) + saw) + lead;
      let x: number;
      if (blunt) {
        const mid = thick * 0.5, hw = th * 0.5 * cap;
        if (Math.abs(off - mid) > hw) return 0;
        x = (off - (mid - hw)) / Math.max(0.6, hw * 2);
      } else {
        if (off > th) {
          for (const gg of st.ghosts) if (fi > 0 && fi < 4 && u > 0.3 && u < 0.9 && Math.abs(off - thick * gg * 2.1 * (0.7 + 0.3 * u)) < 0.55 && noise2((s * arcPx) / 13, gg * 40, seed) > 0.4 + split0 * 0.4) return fi < 3 ? BASE | HALF : SHADE | HALF;
          return 0;
        }
        x = off / Math.max(0.6, th);
      }
      // 꼬리와 사라지는 프레임은 두세 가닥 줄로 쪼개진다
      const split = Math.min(0.88, sat((0.46 - u) / 0.46) * 0.8 + split0);
      if (split > 0.02) {
        const lanes = th > 7 ? 3 : 2, xl = x * lanes + (noise2((s * arcPx) / 9, 7, seed) - 0.5) * 0.45, li = Math.max(0, Math.min(lanes - 1, Math.floor(xl))), f = xl - li - 0.5;
        if (Math.abs(f) > Math.max(0.5 * (1 - split), 0.62 / Math.max(0.6, th / lanes))) return 0;
        if (u < li * 0.14 * (0.6 + split)) return 0;
      }
      const n = noise2(off * 0.5, (s * arcPx) / 11 + fi * 0.4, seed + 5);
      // 바깥 앞날: 정점 프레임은 1~2px 흰 심 + 1px SHINE, 나머지는 SHINE. 몸통은 LIGHT→BASE, 안쪽은 비쳐 보인다
      const corePx = fi === 1 ? (u > 0.55 ? 2 : u > 0.25 ? 1 : 0) : fi === 0 && u > 0.6 ? 1 : 0;
      const edgePx = fi <= 2 && u > 0.3 ? corePx + (fi <= 1 && u > 0.7 ? 2 : 1) : 0;
      let tone: number;
      if (blunt) tone = x > 0.3 && x < 0.62 ? LIGHT : x < 0.16 && u > 0.4 && fi <= 1 ? (fi === 1 ? CORE : SHINE) : x > 0.86 ? (n > 0.5 ? BASE | HALF : SHADE | HALF) : BASE;
      else if (off < corePx) tone = CORE;
      else if (off < edgePx) tone = SHINE;
      else if (x < 0.3) tone = LIGHT;
      else if (x < 0.76) tone = BASE;
      else tone = n > 0.42 ? BASE | HALF : SHADE | HALF;
      const drop = chill + (u < 0.22 ? 1 : 0);
      return tone & HALF ? tone : cool(tone, drop);
    });
    t.tidy(fi < 3 ? 2 : 1, fi < 3);
    // 머리에서 튀는 조각: 접선 방향으로 흘러간다
    const rnd = seq(seed + 31);
    const chips = blunt ? 0 : Math.round(st.chips * (p.fin ? 1.8 : 1));
    if (fi >= 1)
      for (let i = 0; i < chips; i++) {
        const born = 0.35 + rnd() * 0.65, rr = R * (0.82 + rnd() * 0.2), life = 0.6 + rnd() * 0.5, kind = rnd();
        const age = fi - 1 + (1 - born) * 0.5;
        if (age / 4 > life || (fi === 1 && born > 0.9)) continue;
        const s = born + age * 0.035, aa = angOf(s), out = rr + age * (2 + kind * 3);
        const x = c + Math.cos(aa) * out, y = c + Math.sin(aa) * out * sy, ta = aa + flip * (Math.PI / 2), len = Math.max(0, 4 - age * 1.1) * (0.5 + kind);
        t.line(x, y, x - Math.cos(ta) * len, y - Math.sin(ta) * len * sy, (v) => (v < 0.3 ? (fi < 3 ? LIGHT : BASE) : fi < 3 ? BASE : SHADE), 'max');
      }
    garnish(t, g, fi, h, q, thick * k, R, at, seed);
    if (blunt) bluntImpact(t, fi, at(1, R - thick * 0.5), R, angOf(1) + flip * (Math.PI / 2), seed);
    // 마무리는 머리 끝에 별빛이 선다
    if (p.fin && fi >= 1 && fi <= 3) { const [gx, gy] = at(h - 0.03, R - 3); t.glint(gx, gy, [0, 6, 4, 2][fi]); }
    if (fi < 4) t.halo(1, DEEP);
    return t;
  });
  return cropSheet(frames, c, c, 2);
}

/** 원소 모양: 얼음은 바깥으로 튀는 결정과 서리, 번개는 날에서 뻗는 가지, 독은 안쪽에서 떨어지는 방울, 불은 솟는 불티. */
function garnish(t: Tones, g: Garnish, fi: number, h: number, q: number, th: number, R: number, at: (s: number, rr: number) => [number, number], seed: number): void {
  if (!g || fi === 0 || fi > 3) return;
  const rnd = seq(seed * 3 + g.length), age = fi - 1;
  if (g === 'ice') {
    // 떨어져 나와 떠도는 마름모 결정: 띠에서 틈을 두고 바깥·안쪽으로 흩어진다
    for (let i = 0; i < 6; i++) {
      const s0 = rnd(), side = rnd() > 0.35 ? 1 : -1, sz = 2 + rnd() * 2.6, spin = rnd() * Math.PI, s = q + (h - q) * (0.3 + s0 * 0.7);
      if (s0 < age * 0.28) continue;
      const rr = side > 0 ? R + 3 + age * 3 + sz : R - th - 3 - age * 2.5 - sz, [x, y] = at(s, rr), q2 = sz * (1 - age * 0.18), a2 = spin + age * 0.9;
      const ux = Math.cos(a2), uy = Math.sin(a2);
      t.fill(shape.poly([[x + ux * q2 * 1.5, y + uy * q2 * 1.5], [x - uy * q2 * 0.7, y + ux * q2 * 0.7], [x - ux * q2 * 1.5, y - uy * q2 * 1.5], [x + uy * q2 * 0.7, y - ux * q2 * 0.7]]), (px, py) => (px + py < x + y - 0.6 ? SHINE : px + py < x + y + 0.8 ? LIGHT : SHADE), 'over');
    }
    for (let i = 0; i < 9; i++) {
      const s = q + (h - q) * rnd(), d = rnd(), [x, y] = at(s, R - th * (1.1 + d * 0.7) - age * 2);
      if (i % 3 === 0 && fi < 3) t.glint(x, y, 1); else t.max(x, y, d > 0.5 ? SHINE : LIGHT);
    }
  } else if (g === 'bolt') {
    // 각진 번개 줄기: 날 바깥으로 꺾이며 두 번 이어 뻗고 끝에 노란 불티(은행 3)
    for (let i = 0; i < 4; i++) {
      if (age > 1 && i % 2) continue;
      const s = q + (h - q) * (0.3 + rnd() * 0.65) - age * 0.04, [x, y] = at(s, R - 1), [ox, oy] = at(s, R + 10), out = Math.atan2(oy - y, ox - x);
      elementBit(t, 'bolt', x, y, out, age * 0.3, i * 11 + fi, 3);
      if (age < 1) { const [x2, y2] = at(s + 0.015, R + 7); elementBit(t, 'bolt', x2, y2, out + 0.3, 0.2, i * 13 + fi + 5, 3); }
    }
  } else if (g === 'drip') {
    // 독: 떨어지는 방울과 떠오르는 속 빈 거품
    for (let i = 0; i < 3; i++) {
      const s = q + (h - q) * (0.2 + rnd() * 0.7), r = 1.4 + rnd() * 1.2, [x, y0] = at(s, R - th * 0.9), y = y0 + age * (2 + r) + age * age;
      if (r * (1 - age * 0.2) < 1) continue;
      t.fill(shape.ellipse(x, y, r, r * 1.15), (px, py) => (px + py < x + y - r * 0.4 ? LIGHT : BASE), 'over');
      t.line(x, y - r, x, y - r - 1 - age, BASE, 'over');
    }
    // 거품은 날 바깥에 띄엄띄엄 떠올라 크기가 제각각이다(한데 뭉치지 않게)
    for (let i = 0; i < 4; i++) {
      const s = q + (h - q) * (0.2 + i * 0.2 + rnd() * 0.1), r = [2.6, 1.6, 2.1, 1.3][i] + age * 0.3, [x, y0] = at(s, R + 2 + r + (i % 2) * 3), y = y0 - age * (2.5 + r);
      if (age === 2 && i % 2) continue;
      bubbleRing(t, x, y, r);
    }
  } else if (g === 'ember') {
    // 불: 날 위에서 위로 솟는 불꽃 혀와 날리는 불티
    for (let i = 0; i < 5; i++) {
      const s = q + (h - q) * (0.25 + rnd() * 0.72), [x, y0] = at(s, R - th * (0.15 + rnd() * 0.5)), hh = (4 + rnd() * 4) * (1 - age * 0.28), y = y0 - age * 2.5, sway = (rnd() - 0.5) * 3;
      if (hh < 2) continue;
      t.spike(x, y + 1, x + sway, y - hh, 3 + rnd() * 1.6, (u) => (u < 0.25 ? CORE : u < 0.5 ? SHINE : u < 0.78 ? LIGHT : BASE), 0.3, 'over');
    }
    for (let i = 0; i < 6; i++) {
      const s = q + (h - q) * (0.2 + rnd() * 0.8), [x, y0] = at(s, R - th * (0.2 + rnd() * 0.8)), y = y0 - 5 - age * (3 + rnd() * 4);
      t.set(x, y, age < 1 ? SHINE : LIGHT); if (rnd() > 0.5) t.set(x, y + 1, BASE);
    }
  }
}

/** 속이 빈 거품: 밝은 테두리, 어두운 아랫 가장자리, 왼쪽 위 흰 점. 독·과즙 원소에 쓴다. */
export function bubbleRing(t: Tones, x: number, y: number, r: number): void {
  const rr = Math.max(1.3, r);
  t.each((px, py) => { const d = len2(px - x, py - y); return d <= rr + 0.5 && d > rr - 0.75 ? (py > y + rr * 0.3 ? SHADE : LIGHT) : 0; });
  t.set(x - rr * 0.45, y - rr * 0.45, SHINE);
}

/**
 * 원소 조각 하나를 (x, y)에 그린다. a는 뻗는 방향, age 0~1(나이 들수록 작고 식는다), yb는 노란 불티를 칠할 은행.
 * 불은 위로 솟는 불꽃 혀, 얼음은 마름모 결정, 번개는 각진 줄기와 노란 끝, 독은 속 빈 거품.
 */
export function elementBit(t: Tones, g: Garnish, x: number, y: number, a: number, age: number, seed: number, yb = 1, sz = 1): void {
  const k = (1 - age * 0.55) * sz;
  if (g === 'ember') {
    const hh = (5 + hash2(seed, 1, 3) * 4) * k, sway = (hash2(seed, 2, 3) - 0.5) * 3;
    t.spike(x, y + 1, x + sway, y - hh, 3.2 * k + 0.8, (u) => (u < 0.22 && age < 0.5 ? CORE : u < 0.5 ? SHINE : u < 0.78 ? LIGHT : BASE), 0.3, 'over');
    t.set(x + sway * 1.4, y - hh - 2 - age * 4, age < 0.5 ? SHINE : LIGHT);
    if (sz > 1.2) t.spike(x + 2, y + 1, x + 2.5 + sway, y - hh * 0.55, 2.4 * k, (u) => (u < 0.4 ? SHINE : u < 0.75 ? LIGHT : BASE), 0.3, 'over');
  } else if (g === 'ice') {
    const q = (2 + hash2(seed, 4, 1) * 1.8) * k, sp = hash2(seed, 5, 1) * Math.PI + age, ux = Math.cos(sp), uy = Math.sin(sp);
    t.fill(shape.poly([[x + ux * q * 1.5, y + uy * q * 1.5], [x - uy * q * 0.7, y + ux * q * 0.7], [x - ux * q * 1.5, y - uy * q * 1.5], [x + uy * q * 0.7, y - ux * q * 0.7]]), (px, py) => (px + py < x + y - 0.6 ? SHINE : px + py < x + y + 0.8 ? LIGHT : SHADE), 'over');
  } else if (g === 'bolt') {
    let px = Math.round(x), py = Math.round(y);
    const seg = 3.2 * k + 1;
    for (let j = 0; j < 3; j++) {
      const b = a + (j % 2 ? 1 : -1) * (0.5 + hash2(seed, j, 7) * 0.5), nx = Math.round(px + Math.cos(b) * seg), ny = Math.round(py + Math.sin(b) * seg);
      t.line(px, py, nx, ny, j === 0 && age < 0.5 ? CORE : j === 0 ? SHINE : LIGHT, 'over'); px = nx; py = ny;
    }
    t.set(px, py, bank(yb, SHINE)); t.set(px + 1, py, bank(yb, LIGHT)); t.set(px, py + 1, bank(yb, LIGHT));
  } else if (g === 'drip') bubbleRing(t, x, y, (1.5 + hash2(seed, 3, 2) * 1.6) * (0.8 + age * 0.4) * sz);
}

/** 둔기 끝점: 번쩍임 → 바닥 충격파 고리, 먼지(은행 1), 돌 조각(은행 2). */
function bluntImpact(t: Tones, fi: number, [ex, ey]: [number, number], R: number, fwd: number, seed: number): void {
  if (fi === 0) return;
  const sc = R / 50;
  if (fi === 1) {
    t.hot(ex, ey, 6 * sc + 2, 4.5 * sc + 1.5, [0.4, 0.7, 1]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, l = (i % 2 ? 7 : 11) * sc; t.spike(ex, ey, ex + Math.cos(a) * l, ey + Math.sin(a) * l * 0.6, 3, (u) => (u < 0.4 ? SHINE : LIGHT)); }
  }
  // 바닥에 눕힌 충격파
  const rr = [0, 5, 11, 16, 19][fi] * sc + 2, th = [0, 3, 2.4, 1.6, 1][fi];
  for (let j = 0, n = Math.ceil(TAU * rr * 1.4); j < n; j++) {
    const a = (j / n) * TAU, front = Math.sin(a) > -0.2;
    if (fi >= 3 && noise2(a * 3 + 4, fi, seed) < (fi - 2) * 0.24) continue;
    // 뒤쪽 절반은 1px 얇다
    for (let w = 0; w < (front ? th : Math.max(1, th - 1)); w += 0.7) t.max(ex + Math.cos(a) * (rr - w), ey + 2 + Math.sin(a) * (rr - w) * GY, w < 1 ? (fi < 3 ? (front ? SHINE : LIGHT) : front ? LIGHT : BASE) : front ? BASE : SHADE);
  }
  const rnd = seq(seed + 77);
  // 먼지: 땅을 따라 퍼지며 부푼다
  if (fi >= 2) for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd() * 0.5, v = 0.6 + rnd() * 0.6, big = i % 3 === 0 ? 1.3 : 0.8, d = (5 + fi * 4 * v) * sc, rad = (1.3 + (fi - 1) * 0.75 * v) * big * sc * (fi === 4 ? 0.75 : 1);
    if (rad < 1) continue;
    const x = ex + Math.cos(a) * d * 1.25, y = ey + 2 + Math.sin(a) * d * 1.25 * GY - (fi - 1) * 0.9 * v;
    t.ball(x, y, rad, rad * 0.7, fi < 3 ? 0.2 : fi < 4 ? -0.4 : -0.9, 1, 'under');
    if (big > 1) t.ball(x + rad * 0.7, y + rad * 0.25, rad * 0.6, rad * 0.45, -0.5, 1, 'under');
  }
  // 돌 조각: 앞쪽으로 포물선을 그리며 튄다
  if (fi >= 2) for (let i = 0; i < 7; i++) {
    const a = fwd + (rnd() - 0.5) * 2.6, v = 0.6 + rnd() * 0.7, prog = (fi - 1) / 3, d = (3 + prog * 16 * v) * sc, z = Math.sin(Math.min(1, prog * 1.1) * Math.PI) * (5 + v * 5) * sc, q = 1.3 + rnd() * 1.6 * sc;
    const x = ex + Math.cos(a) * d, y = ey + Math.sin(a) * d * 0.5 - z;
    t.fill(shape.poly([[x - q, y + q * 0.4], [x - q * 0.3, y - q], [x + q, y - q * 0.3], [x + q * 0.5, y + q]]), (qx, qy) => bank(2, qx + qy < x + y - 0.3 ? LIGHT : SHADE), 'over');
  }
}


/* ───────────────────────── 찌르기 ───────────────────────── */

/** 길이 n, 폭 w의 창날 궤적. 기준점은 뿌리(시전자). */
export function thrustSheet(p: SlashParams): ToneSheet {
  const L = p.n, W = Math.max(5, p.w) * (p.fin ? 1.1 : 0.85), rot = dirAngle(p.d), reach = L + 12, size = Math.ceil(reach * 2), c = size / 2, cr = Math.cos(rot), sr = Math.sin(rot);
  // [머리, 꼬리, 굵기, 침식, 식음]
  const F: readonly (readonly [number, number, number, number, number])[] = [[0.62, 0.08, 0.8, 0, -0.15], [1, 0.1, 1, 0.05, -0.06], [1, 0.3, 0.85, 0.25, 0.1], [1, 0.52, 0.6, 0.48, 0.3], [1, 0.66, 0.5, 0.34, 0.46]];
  const frames = F.map(([h, q, k, erode, cool], fi) => {
    const t = new Tones(size, size);
    t.each((px, py) => {
      const dx = px - c, dy = py - c, along = (dx * cr + dy * sr) / L, side = dy * cr - dx * sr;
      if (along < q || along > h) return 0;
      const u = (along - q) / (h - q), tipU = (h - along) * L;
      // 창날: 끝 20%가 뾰족하고 어깨에서 가장 넓다. 뒤는 길게 가늘어진다
      const tipLen = Math.min(L * 0.34, W * 1.5), prof = tipU < tipLen ? Math.pow(tipU / tipLen, 0.8) : Math.pow(u / Math.max(0.1, 1 - tipLen / (L * (h - q))), 1.3);
      const hw = Math.max(0, (W / 2) * k * prof);
      const as = Math.abs(side);
      if (as > hw) {
        // 공기를 가르는 옆선
        const lane = W * 0.62 + (1 - u) * 2;
        if (fi > 0 && fi < 4 && u > 0.25 && u < 0.86 && Math.abs(as - lane) < 0.6 && noise2(along * L / 10, side > 0 ? 3 : 9, 77) > 0.42 + erode * 0.4) return fi < 3 ? BASE : SHADE;
        return 0;
      }
      const x = hw > 0.5 ? as / hw : 0;
      const n = noise2(side * 0.7 + 20, (along * L) / 14 + fi * 0.5, 41);
      if (n < (erode + (1 - u) * 0.42) * (0.35 + x * 0.9)) return 0;
      return toneOfHeat(1.02 - x * 0.62 - (1 - u) * 0.4 - cool + (side * (cr - sr) > 0 ? -0.06 : 0.05));
    });
    t.tidy(fi < 3 ? 2 : 1, fi < 3);
    const tx = c + cr * L * Math.min(1, h), ty = c + sr * L * Math.min(1, h);
    // 꿰뚫은 자리의 압축 고리
    if (fi >= 1 && fi <= 3) {
      const rr = W * (0.35 + fi * 0.28), at = L * 0.8, gx = c + cr * at, gy = c + sr * at;
      for (let i = 0; i < 64; i++) {
        const a = (i / 64) * TAU, along = Math.cos(a) * rr * 0.34, side = Math.sin(a) * rr;
        if (Math.abs(Math.sin(a)) < 0.45 - 0.1 * fi) continue;
        if (fi === 3 && hash2(i, 2, 9) < 0.4) continue;
        t.max(gx + cr * along - sr * side, gy + sr * along + cr * side, fi === 1 ? SHINE : fi === 2 ? LIGHT : SHADE);
      }
    }
    if (fi >= 1 && fi <= 3) t.glint(tx, ty, (p.fin ? [0, 8, 5, 2] : [0, 5, 3, 1])[fi]);
    if (fi >= 1) {
      const rnd = seq(5);
      for (let i = 0; i < (p.fin ? 9 : 5); i++) {
        const a = rot + (rnd() - 0.5) * 1.5, d = (fi - 0.6) * (4 + rnd() * 5), x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d, len = Math.max(0, 4 - fi);
        t.line(x, y, x - Math.cos(a) * len, y - Math.sin(a) * len, fi < 3 ? SHINE : BASE, 'max');
      }
    }
    if (fi < 3) t.halo(1, SHADE);
    return t;
  });
  return cropSheet(frames, c, c, 2);
}

/* ───────────────────────── 휠윈드 ───────────────────────── */

/** 무기 머리 실루엣. n 바깥쪽, t 진행 방향(px, 기준 크기). 앞날이 진행 방향을 본다. */
const HEADS: Readonly<Record<'axe' | 'sword' | 'mace', readonly (readonly [number, number])[]>> = {
  // 반달날 도끼(비대칭): 자루 목에서 앞으로 넓어지며 바깥 뿔이 길게 뒤로 휘고 안쪽 뿔은 짧다. 뒤에 뭉툭한 망치머리
  axe: [[-2.2, -4.2], [2.2, -4.2], [2.4, 0.6], [4.2, 3.2], [7.2, 2.4], [9.6, 1.4], [9.4, 4.8], [7.9, 7.9], [5, 10.3], [1.6, 11.3], [-1.8, 10.8], [-4.4, 9.2], [-5.8, 7.2], [-3.7, 6.5], [-2.4, 4.6], [-2.2, 1]],
  sword: [[-15, -1.8], [1, -2.2], [7, 0], [1, 2.2], [-15, 1.8]],
  mace: [[-5, -3], [-3, -7], [0, -4.5], [3, -7], [5, -3], [7.5, 0], [5, 3], [3, 7], [0, 4.5], [-3, 7], [-5, 3], [-7.5, 0]],
};
const headOf = (cls: WeaponClass): keyof typeof HEADS => (cls.startsWith('axe') ? 'axe' : cls.startsWith('mace') ? 'mace' : 'sword');

/** 도는 궤적 8프레임 = 한 바퀴. 앞머리가 프레임마다 45도씩 한 방향으로 나가고 뒤에 무기 머리 잔상 셋이 엷어진다. half b/t로 몸 뒤·앞을 나눠 그릴 수 있다. */
export function whirlSheet(cls: WeaponClass, p: SlashParams, g: Garnish = ''): ToneSheet {
  const st = SLASH_STYLES[cls], blunt = !!st.blunt, R = p.r, sy = GY, w = Math.ceil(R * 2) + 40, h = Math.ceil(R * 2 * sy) + 44, cx = w / 2, cy = h / 2;
  const wide = R * (blunt ? 0.2 : 0.13 + st.thick * 0.16), trail = TAU * 0.78, head = headOf(cls), sc = Math.max(0.8, R / 38);
  const frames = Array.from({ length: 8 }, (_, fi) => {
    const t = new Tones(w, h), lead = (fi / 8) * TAU;
    t.each((px, py) => {
      const dx = px - cx, dy = (py - cy) / sy, r = len2(dx, dy);
      if (r > R + 0.5 || r < R * 0.32) return 0;
      const a = Math.atan2(dy, dx), behind = (((lead - a) % TAU) + TAU) % TAU, kA = groundK(a), backK = sat(-Math.sin(a) * 1.8), back = backK > 0.5;
      // 안쪽 바람 줄 둘: 띠를 따라 돌며 길이가 다르다
      for (let k = 0; k < 2; k++) {
        const rk = R * (0.74 - k * 0.13), b0 = 0.5 + k * 0.45, b1 = b0 + 1.5 - k * 0.45;
        if (behind > b0 && behind < b1 && Math.abs(r - rk) * kA < 0.6) return behind - b0 < 0.5 ? BASE | HALF : SHADE | HALF;
      }
      if (behind > trail) return 0;
      const ph = behind / trail, u = 1 - ph, Rout = R * (1 - 0.06 * ph * ph), off = Rout - r;
      const cap = behind < 0.22 ? 0.35 + 0.65 * Math.sqrt(behind / 0.22) : 1;
      // 두께는 화면 픽셀로: 앞 1/4은 2px 더 굵고, 몸 뒤 절반은 1px 얇다
      const thS = Math.max(1, wide * kA * (0.18 + 0.82 * Math.pow(u, 1.3)) * cap * (1 + st.jag * 0.6 * (noise2(behind * 3, 4, 11) - 0.5)) + 2 * sat((0.3 - ph) / 0.1) * cap - backK);
      const offS = off * kA;
      if (offS < 0 || offS > thS) return 0;
      const x = offS / thS;
      // 꼬리는 두 가닥으로 갈라진다
      if (ph > 0.45) { const xl = x * 2, li = Math.min(1, Math.floor(xl)), f = xl - li - 0.5, keep = 0.5 * (1 - sat((ph - 0.45) / 0.55) * 0.7); if (Math.abs(f) > keep) return 0; }
      const drop = (ph < 0.3 ? 0 : ph < 0.6 ? 1 : 2) + (back && ph > 0.2 ? 1 : 0);
      // 바깥 가장자리의 흰 심: 머리 쪽 2px, 중간까지 1px
      const corePx = ph < 0.3 ? 2 : ph < 0.55 ? 1 : 0;
      if (offS < corePx) return back && ph > 0.3 ? SHINE : CORE;
      const tone = offS < corePx + 1 && ph < 0.7 ? SHINE : x < 0.32 ? LIGHT : x < 0.78 ? BASE : SHADE | HALF;
      if (tone & HALF) return tone;
      return ph > 0.8 ? cool(tone, drop) | HALF : cool(tone, drop);
    });
    t.tidy(2);
    // 땅을 긁는 먼지(은행 1): 앞머리 뒤 바닥에 2~4px 불투명 베이지 송이 3~4개가 밀려 나며 작아진다
    for (let j = 0; j < 4; j++) {
      const aj = lead - 0.28 - j * 0.3, rr = R + 1 + j * 0.9 + (j % 2) * 1.5, x = cx + Math.cos(aj) * rr, y = cy + Math.sin(aj) * rr * sy + 1 - j * 0.8, q = (blunt ? 2 : 1.7) * Math.min(1.25, sc) * (1 - j * 0.16);
      const puff = new Tones(w, h).ball(x, y, q, q * 0.85, j === 0 ? 1 : 0.6, 1);
      for (let i = 0; i < puff.d.length; i++) if (puff.d[i]) puff.d[i] = bank(1, Math.max(BASE, puff.d[i] & 7));
      t.stamp(puff.outline(SHADE), 0, 0, 'under');
    }
    // 무기 머리(쇠 은행 3, 자루는 먼지 램프의 갈색)와 진행 반대쪽 잔상 둘(50%·25%, 은행 4는 미리 반쯤 비운 쇠). 색 수를 20 안에 둔다
    for (let k = 2; k >= 0; k--) {
      const a = lead - k * 0.5, rr = R - 3 * sc + k * 0.5, hx = cx + Math.cos(a) * rr, hy = cy + Math.sin(a) * rr * sy;
      const nx = Math.cos(a), ny = Math.sin(a) * sy, tx = -Math.sin(a), ty = Math.cos(a) * sy, nl = len2(nx, ny), tl = len2(tx, ty);
      const fwdX = tx / tl, fwdY = ty / tl, outX = nx / nl, outY = ny / nl;
      const pts = HEADS[head].map(([n, tt]) => [hx + outX * n * sc + fwdX * tt * sc, hy + outY * n * sc + fwdY * tt * sc] as const);
      const one = new Tones(w, h), sil = shape.poly(pts);
      // 자루: 머리에서 안쪽으로(앞머리만)
      if (head !== 'sword' && k === 0) for (let i = 0; i < 2; i++) one.line(hx - outX * 2 * sc + i, hy - outY * 2 * sc, hx - outX * 14 * sc + i, hy - outY * 14 * sc, bank(1, i ? SHADE : LIGHT));
      // 3단 명암(왼쪽 위 빛) + 앞날 1px 흰 날선과 그 안쪽 1px 밝은 턱
      one.fill(sil, (x, y) => {
        const lit = (x - hx) * 0.55 + (y - hy) * 0.83, edge = !sil(x + fwdX * 1.2, y + fwdY * 1.2), bevel = !sil(x + fwdX * 2.4, y + fwdY * 2.4);
        if (head !== 'sword' && edge) return bank(3, CORE);
        if (head !== 'sword' && bevel) return bank(3, SHINE);
        if (head === 'mace') return bank(3, lit < -2 ? SHINE : lit < 0.5 ? LIGHT : lit < 3 ? BASE : SHADE);
        return bank(3, lit < -1.5 ? LIGHT : lit < 1.5 ? BASE : SHADE);
      });
      if (head === 'axe') { const ex = hx + fwdX * 0.5 * sc, ey = hy + fwdY * 0.5 * sc; one.set(ex, ey, bank(3, DEEP)); one.set(ex + fwdX, ey + fwdY, bank(3, DEEP)); }
      one.outline(LINE);
      if (k === 0) { t.stamp(one, 0, 0); continue; }
      // 잔상: 같은 실루엣을 반투명으로 띠 위에 얹는다. 하나 뒤 50%, 둘 뒤 25%(은행 4 × HALF). 외곽선은 한 단 밝힌다
      for (let i = 0; i < one.d.length; i++) { const v = one.d[i]; if (!v) continue; const tone = v & 7; one.d[i] = bank(k === 1 ? 3 : 4, tone === LINE ? SHADE : tone) | HALF; }
      t.stamp(one, 0, 0, 'over');
    }
    // 앞머리에서 튀는 불티(진행 방향으로)
    const rnd = seq(17);
    for (let i = 0; i < 5; i++) {
      const age = (rnd() + fi * 0.13) % 1, a = lead - 0.2 - age * 0.6, rr = R + 1 + age * 6, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * sy, l = 3 - age * 2.4;
      if (age < 0.85) t.line(x, y, x + Math.sin(a) * l, y - Math.cos(a) * l * sy, age < 0.35 ? LIGHT : BASE, 'max');
    }
    // 원소 모양: 앞머리 뒤 띠를 따라 불꽃·결정·번개 줄기·거품이 남는다(색만 바꾼 복제가 되지 않게)
    if (g) for (let i = 0; i < 5; i++) {
      const a = lead - 0.35 - i * 0.5, rr = R + (g === 'bolt' ? 0 : g === 'ice' ? 3 + i : g === 'drip' ? 4 : 1), x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr * sy - (g === 'ember' ? 1 : 0);
      if (g === 'bolt' && i % 2) continue;
      elementBit(t, g, x, y, Math.atan2(Math.sin(a) * sy, Math.cos(a)), i / 5, i * 7 + fi * 3, 2, g === 'ember' ? 1.6 : g === 'drip' || g === 'ice' ? 1.3 : 1);
    }
    t.halo(1, DEEP);
    if (p.half) t.cut((_x, y) => (p.half === 'b' ? y >= cy : y < cy));
    return t;
  });
  return { frames, ax: Math.floor(cx), ay: Math.floor(cy) };
}

/* ───────────────────────── 날아가는 초승달 · 파동 ───────────────────────── */

/** 앞으로 나가는 초승달 4프레임 반복. w는 폭(진행 방향에 수직). 기준점은 가운데. 뒤로 곡률을 따르는 줄 셋이 끌리고 앞날의 빛이 돈다. */
export function crescentSheet(p: SlashParams, g: Garnish = ''): ToneSheet {
  const half = p.w / 2, rot = dirAngle(p.d), size = p.w + 40, c = size / 2, cr = Math.cos(rot), sr = Math.sin(rot);
  const R1 = half * 1.0, bend = half * 0.46;
  const frames = Array.from({ length: 4 }, (_, fi) => {
    const t = new Tones(size, size), ph = fi / 4, spin = -0.75 + ph * 2;
    t.each((px, py) => {
      const dx = px - c, dy = py - c, f = dx * cr + dy * sr, s = dy * cr - dx * sr, v = Math.abs(s) / half, sv = s / half;
      if (v > 1) return 0;
      // 바깥 원호와 안쪽 원호 사이가 초승달이다. 두 뿔의 길이가 번갈아 늘어 돈다
      const horn = 1 + 0.08 * Math.sin(ph * TAU + (sv > 0 ? 0 : Math.PI)) * v * v;
      const front = Math.sqrt(Math.max(0, R1 * R1 - s * s)) - R1 + half * 0.5, th = Math.pow(Math.max(0, 1 - v * v * horn), 0.75) * bend;
      const rho = front - f;
      if (rho < 0) return 0;
      if (rho > th) {
        // 곡률을 따라 가늘어지는 줄 셋. 프레임마다 길이와 자리가 바뀐다
        for (let j = 0; j < 3; j++) {
          const gap = bend + 1.5 + j * 4.5 + ((ph + j * 0.35) % 1) * 2, lim = (0.74 - j * 0.2) * (0.84 + 0.16 * Math.sin((ph + j * 0.3) * TAU)), skew = (Math.sin(ph * TAU) * 0.22 + 0.1) * (1 + j * 0.8);
          const vv = Math.abs(sv - skew);
          if (vv > lim) continue;
          const wid = (j === 0 ? 1.3 : 0.9) * (1 - (vv / lim) ** 1.5);
          if (Math.abs(rho - gap) < Math.max(0.5, wid)) return j === 0 ? BASE : j === 1 ? SHADE : SHADE | HALF;
        }
        return 0;
      }
      const x = rho / Math.max(0.6, th);
      // 앞날을 따라 도는 빛
      if (rho < 2 && Math.abs(sv - spin) < 0.28) return Math.abs(sv - spin) < 0.1 && rho < 1 ? CORE : SHINE;
      return x < 0.28 ? LIGHT : x < 0.72 ? BASE : x < 0.9 ? SHADE : SHADE | HALF;
    });
    t.tidy(2);
    const ss = spin * half * 0.96, fs = Math.sqrt(Math.max(0, R1 * R1 - ss * ss)) - R1 + half * 0.5 - 1, tx = c + cr * fs - sr * ss, ty = c + sr * fs + cr * ss;
    t.glint(tx, ty, 2);
    // 원소 모양: 불은 등에서 솟는 불꽃, 얼음은 뒤로 흩어지는 결정, 번개는 앞날에서 뻗는 줄기, 독은 뒤에 남는 거품
    if (g) for (let i = 0; i < 4; i++) {
      const sv = ((i + 0.5) / 4) * 1.6 - 0.8, ss = sv * half, fr = Math.sqrt(Math.max(0, R1 * R1 - ss * ss)) - R1 + half * 0.5, ph2 = (ph + i * 0.27) % 1;
      const back = g === 'bolt' ? fr + 1 : fr - bend - (g === 'ember' ? 1 : 2) - ph2 * (g === 'ember' ? 3 : 9), bx = c + cr * back - sr * ss, by = c + sr * back + cr * ss;
      if (g === 'bolt' && (i + fi) % 2) continue;
      elementBit(t, g, bx, by, rot + sv * 0.6, g === 'ember' ? ph2 * 0.6 : ph2, i * 5 + fi * 17, 1, g === 'ember' ? 1.25 : 1);
    }
    t.halo(1, DEEP);
    return t;
  });
  return { frames, ax: Math.floor(c), ay: Math.floor(c) };
}

/** 땅을 훑는 파동(불 파도·물결·돌풍). style별 앞머리. 폭 w, 4프레임. */
export function surgeSheet(style: string, p: SlashParams): ToneSheet {
  const half = p.w / 2, rot = dirAngle(p.d), depth = Math.max(16, p.w * 0.42), size = Math.ceil(len2(p.w, depth * 2)) + 24, c = size / 2, cr = Math.cos(rot), sr = Math.sin(rot);
  const n = Math.max(3, Math.round(p.w / 9));
  const frames = Array.from({ length: 4 }, (_, fi) => {
    const t = new Tones(size, size), rnd = seq(style.length * 5 + 2);
    const at = (f: number, s: number): [number, number] => [c + cr * f - sr * s, c + sr * f + cr * s];
    // 뒤에 끌리는 줄
    for (let i = 0; i < n * 2; i++) {
      const s = (rnd() - 0.5) * p.w * 0.94, ph = (rnd() + fi / 4) % 1, len = depth * (0.35 + rnd() * 0.4), f = -depth * (0.1 + ph * 0.6);
      const [x0, y0] = at(f, s), [x1, y1] = at(f - len * (1 - ph * 0.6), s);
      t.line(x0, y0, x1, y1, (u) => (u > 0.7 ? DEEP : ph < 0.4 ? SHADE : DEEP), 'max');
    }
    // 물마루: 앞이 흰 거품으로 부서지고 뒤로 결이 흐른다
    if (style === 'water')
      t.each((px, py) => {
        const dx = px - c, dy = py - c, f = dx * cr + dy * sr, sd = dy * cr - dx * sr, v = Math.abs(sd) / half;
        if (v > 1) return 0;
        const lobe = Math.abs(Math.sin((sd / p.w) * Math.PI * n * 0.9 + fi * 0.4)), front = depth * (0.5 - v * v * 0.55) + lobe * 3.2 - 1 + Math.sin(fi * 1.57) * 0.8, th = depth * 0.95 * Math.sqrt(1 - v * v * 0.8);
        const rho = front - f;
        if (rho < 0 || rho > th) return 0;
        const foam = 2.2 + lobe * 2.4, wave2 = noise2(rho * 0.22 - fi * 0.7, sd * 0.16, 12);
        if (rho < foam) return rho < 1 ? CORE : SHINE;
        if (rho < foam + 2.5) return LIGHT;
        if (rho > th * 0.6 && noise2(rho * 0.1 - fi * 0.5, sd * 0.45, 7) < (rho / th - 0.5) * 1.5) return 0;
        return wave2 > 0.68 ? LIGHT : rho < th * 0.36 ? BASE : rho < th * 0.68 ? (wave2 > 0.56 ? BASE : SHADE) : DEEP;
      });
    // 앞머리 덩어리들: 가운데가 앞서 나간다
    if (style !== 'water') for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < n; i++) {
        const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1, s = k * half * 0.86, lead = depth * 0.34 * (1 - k * k) - (pass ? 0 : depth * 0.22);
        const wob = Math.sin((fi / 4 + i * 0.37 + pass * 0.5) * TAU), [x, y] = at(lead, s), r = Math.max(3.2, (p.w / n) * 0.62) * (1 + wob * 0.12);
        if (style === 'fire') {
          t.spike(x - 0, y + r * 0.5, x + wob * 2 - cr * r, y - r * (pass ? 2.2 : 2.8) - sr * r * 0.4, r * 2, (u) => (pass ? (u < 0.2 ? CORE : u < 0.42 ? SHINE : u < 0.68 ? LIGHT : BASE) : u < 0.35 ? BASE : u < 0.7 ? SHADE : DEEP), 0.22, 'over');
          if (pass) t.hot(x, y + r * 0.25, r * 0.95, r * 0.6);
        } else if (style === 'quake') {
          t.fill(shape.poly([[x - r * 0.9, y + r * 0.6], [x - r * 0.4 + wob, y - r * (pass ? 1.5 : 1)], [x + r * 0.5, y - r * 0.6], [x + r * 0.95, y + r * 0.6]]), (qx, qy) => (qy > y + r * 0.2 ? SHADE : qx < x ? LIGHT : BASE), 'over');
        } else {
          if (pass && style === 'frost') {
            for (const [off, len, w] of [[-0.55, 1.5, 0.9], [0.5, 1.3, 0.8], [0, 2.3, 1.2]] as const) { const bx = x - sr * r * off, by = y + cr * r * off; t.spike(bx - cr * r * 0.6, by - sr * r * 0.6, bx + cr * r * len, by + sr * r * len, r * w, (u, sd) => (u > 0.8 ? CORE : sd * (cr - sr) > 0.15 ? SHADE : sd * (cr - sr) < -0.35 ? SHINE : LIGHT), 0.3, 'over'); }
          } else if (pass) t.ball(x - cr * r * 1.1, y - sr * r * 1.1, r * 0.5, r * 0.45, wob > 0 ? 0.6 : 0, 0, 'under');
        }
      }
    // 돌풍: 겹친 얇은 활과 끝에서 말리는 송이
    if (style === 'gust')
      for (let k = 0; k < 3; k++) {
        const hw = half * (1 - k * 0.2), f0 = depth * (0.4 - k * 0.42) + (fi % 2 ? 1 : 0);
        for (let j = -60; j <= 60; j++) {
          const v = j / 60, [x, y] = at(f0 - v * v * hw * 0.75, v * hw);
          if (hash2(Math.floor((j + 60) / 9), k, fi + 3) < 0.16 + k * 0.1) continue;
          t.set(x, y, k === 0 ? (Math.abs(v) < 0.5 ? CORE : SHINE) : k === 1 ? LIGHT : BASE);
          if (Math.abs(v) < 0.75 - k * 0.15) { const [x2, y2] = at(f0 - v * v * hw * 0.75 - 1, v * hw); t.set(x2, y2, k === 0 ? LIGHT : SHADE); }
        }
        for (const sd of [-1, 1]) for (let q = 0; q < 12; q++) { const a = q * 0.5, rr = 3.4 - q * 0.2, [x, y] = at(f0 - hw * 0.75 - Math.sin(a) * rr, sd * (hw - 3.4 + Math.cos(a) * rr)); t.max(x, y, q < 5 ? LIGHT : BASE); }
      }
    if (style === 'fire') { for (let i = 0; i < n; i++) { const s = (rnd() - 0.5) * p.w, ph = (rnd() + fi / 4) % 1, [x, y] = at(depth * 0.2, s); t.max(x, y - 8 - ph * 12, ph < 0.5 ? SHINE : BASE); } }
    if (style === 'gust') t.halo(1, SHADE); else t.outline(style === 'fire' ? DEEP : 1);
    return t;
  });
  return cropSheet(frames, Math.floor(c), Math.floor(c));
}

/* ───────────────────────── 돌진 · 잔상 ───────────────────────── */

/** 정수 끝점으로 그은 한 색 줄. 대각선이 1:1 계단으로 깨끗하게 떨어진다. thick 2면 옆 칸을 한 번 더. */
function cleanLine(t: Tones, x0: number, y0: number, x1: number, y1: number, tone: number, thick: number, cr: number, sr: number): void {
  const ax = Math.round(x0), ay = Math.round(y0), bx = Math.round(x1), by = Math.round(y1);
  t.line(ax, ay, bx, by, tone, 'max');
  if (thick > 1) { const ox = Math.abs(cr) >= Math.abs(sr) ? 0 : 1, oy = ox ? 0 : 1; t.line(ax + ox, ay + oy, bx + ox, by + oy, tone, 'max'); }
}

/** 돌진이 남기는 줄무늬 5프레임. 길이 n, 폭 w. 기준점은 도착점. */
export function dashSheet(p: SlashParams, style = 'plain'): ToneSheet {
  const L = p.n, W = p.w, rot = dirAngle(p.d), size = Math.ceil((L + W) * 2) + 8, c = size / 2, cr = Math.cos(rot), sr = Math.sin(rot);
  const lanes = Math.max(4, Math.round(W / 2.6));
  const frames = Array.from({ length: 5 }, (_, fi) => {
    const t = new Tones(size, size), rnd = seq(style.length + 3), k = fi / 4;
    if (style === 'bolt' && fi === 4) {
      // 남은 잔광: 짧은 불꽃 셋
      for (let i = 0; i < 3; i++) {
        const along = -L * (0.2 + i * 0.28), sd = (hash2(i, 4, 9) - 0.5) * W * 0.6;
        let x = c + cr * along - sr * sd, y = c + sr * along + cr * sd;
        for (let j = 0; j < 2; j++) { const nx = x - cr * 3 + (hash2(i, j, 2) - 0.5) * 3, ny = y - sr * 3 + (hash2(j, i, 2) - 0.5) * 3; t.line(x, y, nx, ny, j ? SHADE : BASE, 'max'); x = nx; y = ny; }
        t.max(c + cr * along - sr * sd, c + sr * along + cr * sd, LIGHT);
      }
      return t;
    }
    for (let i = 0; i < lanes; i++) {
      const v = (i + 0.5) / lanes - 0.5, s = Math.round(v * W + (rnd() - 0.5) * 1.2), edge = Math.abs(v) * 2, l0 = rnd() * 0.25, l1 = 0.5 + rnd() * 0.5, gone = rnd();
      const head = -L * (l0 * 0.5 + edge * 0.12), tail = -L * mixN(l1, l0 * 0.5 + 0.1, k * k);
      if (k > 0.2 && gone < k * 0.55) continue;
      const hot = Math.max(SHADE, (edge < 0.35 ? SHINE : edge < 0.7 ? LIGHT : BASE) - (fi > 2 ? 2 : fi > 1 ? 1 : 0));
      let x0 = c + cr * head - sr * s, y0 = c + sr * head + cr * s;
      const x1 = c + cr * tail - sr * s, y1 = c + sr * tail + cr * s;
      if (style === 'bolt') {
        const steps = Math.max(2, Math.round(L / 9));
        for (let j = 1; j <= steps; j++) {
          const u = j / steps, jit = (hash2(i, j, fi + 3) - 0.5) * 6, x = mixN(c + cr * head - sr * s, x1, u) - sr * jit, y = mixN(c + sr * head + cr * s, y1, u) + cr * jit;
          t.line(x0, y0, x, y, Math.max(DEEP, hot - Math.floor(u * 2)), 'max'); x0 = x; y0 = y;
        }
      } else {
        // 한 줄은 한 색. 가운데 줄은 2px로 굵게
        cleanLine(t, x0, y0, x1, y1, hot, edge < 0.4 && fi < 3 ? 2 : 1, cr, sr);
      }
    }
    if (style === 'slash' && fi < 4) t.each((px, py) => {
      const dx = px - c, dy = py - c, f = -(dx * cr + dy * sr) / L, s = dy * cr - dx * sr, hw = W * 0.2 * (1 - k * 0.8) * Math.sin(sat(f) * Math.PI);
      if (f < 0 || f > 1 || Math.abs(s) > hw || f > 1 - k * 0.6 + 0.05) return 0;
      const x = Math.abs(s) / Math.max(0.5, hw);
      return toneOfHeat(1.05 - x * 0.6 - f * 0.35 - k * 0.5);
    });
    if (fi < 2) t.halo(1, DEEP);
    return t;
  });
  return cropSheet(frames, c, c, 2);
}

/** 어떤 몸 그림이든 한 색 잔상으로 바꿀 때 쓸 색(0xRRGGBBAA). 프레임 0~3으로 흐려진다. */
export const afterimageInk = (pal: string, step: number): number => { const p = vfxPal(pal), c = p[Math.max(DEEP, LIGHT - step)]; return ((c & 0xffffff00) | Math.round(255 * [0.6, 0.42, 0.26, 0.14][Math.min(3, step)])) >>> 0; };

/* ───────────────────────── 등록 ───────────────────────── */

const CLASSES = Object.keys(SLASH_STYLES) as WeaponClass[];
const ELEMENTS5 = ['physical', 'fire', 'cold', 'lightning', 'poison'];
/** 휠윈드 두 번째 잔상용: 쇠 램프를 미리 반쯤 비워 HALF(50%)와 겹치면 25%가 된다. */
const GHOST_IRON: VfxRamp = VFX_PALS.iron.map((c, i) => (i ? alpha(c, 0.5) : 0));
const SLASH_DEF: Readonly<Record<WeaponClass, Partial<SlashParams>>> = {
  sword1h: { r: 50, a: 130 }, sword2h: { r: 58, a: 150 }, axe1h: { r: 44, a: 105 }, axe2h: { r: 60, a: 190 }, mace1h: { r: 44, a: 110 }, mace2h: { r: 56, a: 140 },
};

export function slashSprite(cls: WeaponClass, pal: string, params?: string): Sprite {
  const p = parseParams(params, SLASH_DEF[cls]), g = garnishOf(pal), key = `slash/${cls}/${p.r}/${p.a}/${p.d}/${p.left}/${p.fin}/${g}`;
  return sheetSprite(toneMemo(key, () => slashSheet(cls, p, g)), [vfxPal(pal), VFX_PALS.dust, VFX_PALS.stone, VFX_PALS.light], { fps: 24, loop: false });
}
export function registerSlash(reg: ArtRegistry): void {
  reg.prefix('vfx/slash/', (rest) => { const [cls, pal, params] = rest.split('/'); return slashSprite((cls in SLASH_STYLES ? cls : 'sword1h') as WeaponClass, pal ?? 'physical', params); }, {
    match: () => true,
    ids: () => [...CLASSES.flatMap((c) => ELEMENTS5.map((e) => `${c}/${e}`)), ...CLASSES.map((c) => `${c}/physical/f`), ...CLASSES.map((c) => `${c}/physical/d4l`)],
  });
  reg.prefix('vfx/thrust/', (rest) => { const [pal, params] = rest.split('/'), p = parseParams(params, { n: 66, w: 16 }); return sheetSprite(toneMemo(`thrust/${p.n}/${p.w}/${p.d}/${p.fin}`, () => thrustSheet(p)), vfxPal(pal), { fps: 24, loop: false }); }, {
    match: () => true, ids: () => [...ELEMENTS5, 'physical/f', 'physical/d5', 'physical/d18f', 'ink/n80w14'],
  });
  reg.prefix('vfx/whirl/', (rest) => { const [cls, pal, params] = rest.split('/'), p = parseParams(params, { r: 52 }), k = (cls in SLASH_STYLES ? cls : 'sword2h') as WeaponClass, g = garnishOf(pal ?? 'physical'); return sheetSprite(toneMemo(`whirl/${k}/${p.r}/${p.half}/${g}`, () => whirlSheet(k, p, g)), [vfxPal(pal ?? 'physical'), VFX_PALS.dust, VFX_PALS.light, VFX_PALS.iron, GHOST_IRON], { fps: 24, loop: true, half: 0.5 }); }, {
    match: () => true, ids: () => [...ELEMENTS5.map((e) => `axe2h/${e}`), 'sword1h/physical', 'mace2h/physical', 'sword2h/physical/b', 'sword2h/physical/t'],
  });
  reg.prefix('vfx/crescent/', (rest) => { const [pal, params] = rest.split('/'), p = parseParams(params, { w: 40 }), g = garnishOf(pal); return sheetSprite(toneMemo(`crescent/${p.w}/${p.d}/${g}`, () => crescentSheet(p, g)), [vfxPal(pal), VFX_PALS.light], { fps: 14 }); }, {
    match: () => true, ids: () => [...ELEMENTS5, 'physical/d3', 'moon/w64', 'physical/w24d9'],
  });
  reg.prefix('vfx/surge/', (rest) => { const [style, pal, params] = rest.split('/'), p = parseParams(params, { w: 48 }); return sheetSprite(toneMemo(`surge/${style}/${p.w}/${p.d}`, () => surgeSheet(style, p)), vfxPal(pal ?? 'physical'), { fps: 10 }); }, {
    match: () => true, ids: () => ['fire/fire', 'water/water', 'quake/earth', 'gust/wind', 'frost/cold', 'fire/fire/d4', 'water/water/d12'],
  });
  reg.prefix('vfx/dash/', (rest) => { const [style, pal, params] = rest.split('/'), p = parseParams(params, { n: 72, w: 18 }); return sheetSprite(toneMemo(`dash/${style}/${p.n}/${p.w}/${p.d}`, () => dashSheet(p, style)), vfxPal(pal ?? 'physical'), { fps: 18, loop: false }); }, {
    match: () => true, ids: () => ['plain/physical', 'slash/physical', 'bolt/lightning', 'plain/fire/d3', 'plain/wind'],
  });
}
