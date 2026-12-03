// 무기 그림의 공개 창구: 세운 그림, 회전한 그림(32방향), 빛나는 층, 고유 무기 그림, 방패. 레지스트리 등록.
import type { PixelBuf, Sprite } from '@/core/contracts';
import { alpha, alphaOf, cloneBuf, crop, bounds, flipX, getPx, glow, ink, mapColors, mix, outline, pad, rotate, setPx, solid, type Ink } from '../core';
import { still, type ArtRegistry } from '../registry';
import { PALETTE_IDS, PALETTES } from './kit';
import { drawShape, SHIELD_SHAPES, WEAPON_SHAPES } from './shapes';
import { UNIQUE_ART, UNIQUE_IDS } from './uniques';

export { PALETTE_IDS, PALETTES } from './kit';
export { SHIELD_SHAPES, WEAPON_SHAPES } from './shapes';
export { UNIQUE_ART, UNIQUE_IDS } from './uniques';

/** 무기 그림을 고르는 말. 고유 무기는 unique에 'U_T01_1' 같은 id, 나머지는 베이스의 art를 그대로 넣는다. */
export interface WeaponLook {
  shape: string; palette: string; unique?: string;
  /** 둘레에 번지는 빛. 고유 무기는 제 색이 기본이고 룬워드 등은 부르는 쪽이 준다 */ aura?: Ink | null;
}
export interface WeaponArt { /** 외곽선 없는 몸(날이 위) */ body: PixelBuf; /** 빛나는 픽셀만 */ lum: PixelBuf; /** 손잡이(모서리 좌표) */ gx: number; gy: number; aura: number | null; /** 손잡이에서 날 끝까지 px */ reach: number; /** 날 끝에서 가장 가까운 넓은 부분까지의 폭(베기 자국 두께 참고) */ width: number }

const PAD = 4;
const cache = new Map<string, WeaponArt>();
export const weaponKey = (w: WeaponLook): string => (w.unique && UNIQUE_ART[w.unique] ? w.unique : `${w.shape}/${w.palette}`) + (w.aura === null ? '/-' : w.aura === undefined ? '' : `/${ink(w.aura).toString(16)}`);

export function weaponArt(w: WeaponLook): WeaponArt {
  const key = weaponKey(w), hit = cache.get(key);
  if (hit) return hit;
  const u = w.unique ? UNIQUE_ART[w.unique] : undefined, d = u ? u.draw() : drawShape(w.shape, w.palette), box = bounds(d.c.b)!;
  const aura = w.aura === null ? null : w.aura !== undefined ? ink(w.aura) : u ? u.aura : null;
  const art: WeaponArt = { body: pad(d.c.b, PAD), lum: pad(d.c.lum, PAD), gx: d.gx + PAD, gy: d.gy + PAD, aura, reach: d.gy - box.y, width: box.w };
  cache.set(key, art);
  return art;
}
/** 빛 층을 오라 색으로 물들인다. 오라가 없으면 제 색. */
const litLayer = (a: WeaponArt, buf: PixelBuf): PixelBuf => (a.aura === null ? buf : mapColors(buf, (v) => mix(v, alpha(a.aura!, alphaOf(v) / 255), 0.45)));
const halo = (buf: PixelBuf, a: WeaponArt): PixelBuf => { if (a.aura !== null) glow(buf, a.aura, { radius: 2, strength: 0.4 }); return buf; };

/** 세운 무기 한 장(외곽선·오라 포함). 기준점은 손잡이. */
export function weaponSprite(w: WeaponLook): Sprite {
  const a = weaponArt(w);
  return still(halo(outline(cloneBuf(a.body)), a), { ax: Math.floor(a.gx), ay: Math.floor(a.gy) });
}
/** 빛나는 픽셀만(가산 합성용). 크기와 기준점은 weaponSprite와 같다. 빛이 없으면 빈 그림. */
export function weaponGlow(w: WeaponLook): Sprite {
  const a = weaponArt(w);
  return still(litLayer(a, cloneBuf(a.lum)), { ax: Math.floor(a.gx), ay: Math.floor(a.gy) });
}

/** 회전 단계 수 */
export const TURN_STEPS = 32;
export interface TurnedWeapon { /** 외곽선·오라 포함 */ buf: PixelBuf; /** 빛나는 픽셀(가산 합성용) */ lum: PixelBuf; /** 외곽선 없는 몸 */ raw: PixelBuf; /** 손잡이 위치 */ ax: number; ay: number }
const turned = new Map<string, TurnedWeapon>();
/**
 * 날이 angle(라디안, 0 오른쪽, 시계 방향)을 향하게 돌린 그림. 32방향으로 반올림하고 캐시한다.
 * mirror는 날을 좌우로 뒤집는다(왼쪽을 볼 때, 시계 반대로 휘두를 때 날이 앞서게).
 */
export function weaponTurn(w: WeaponLook, angle: number, mirror = false): TurnedWeapon {
  const step = ((Math.round((angle / (Math.PI * 2)) * TURN_STEPS) % TURN_STEPS) + TURN_STEPS) % TURN_STEPS;
  const key = `${weaponKey(w)}|${step}|${mirror ? 1 : 0}`, hit = turned.get(key);
  if (hit) return hit;
  const a = weaponArt(w), rad = (step / TURN_STEPS) * Math.PI * 2 + Math.PI / 2;
  const body = mirror ? flipX(a.body) : a.body, light = mirror ? flipX(a.lum) : a.lum, gx = mirror ? a.body.w - a.gx : a.gx;
  let raw = rotate(body, rad, { px: gx, py: a.gy }), lum = rotate(light, rad, { px: gx, py: a.gy });
  const mid = raw.w / 2, b = bounds(raw)!, x = b.x - 4, y = b.y - 4;
  raw = tidyEdge(crop(raw, x, y, b.w + 8, b.h + 8));
  lum = litLayer(a, crop(lum, x, y, b.w + 8, b.h + 8));
  const out: TurnedWeapon = { buf: halo(outline(cloneBuf(raw)), a), lum, raw, ax: Math.floor(mid - x), ay: Math.floor(mid - y) };
  if (turned.size > 4000) turned.clear();
  turned.set(key, out);
  return out;
}

/** 돌린 뒤 가장자리 정리: 이웃이 없는 외톨이 점을 지우고, 세 방향이 막힌 한 칸 홈을 옆 색으로 메운다(계단 줄이기). */
function tidyEdge(b: PixelBuf): PixelBuf {
  const n4 = (src: PixelBuf, x: number, y: number): number => +solid(src, x - 1, y) + +solid(src, x + 1, y) + +solid(src, x, y - 1) + +solid(src, x, y + 1);
  let src = cloneBuf(b);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (solid(src, x, y) && n4(src, x, y) === 0) setPx(b, x, y, 0);
  src = cloneBuf(b);
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      if (solid(src, x, y) || n4(src, x, y) < 3) continue;
      const from = [[x, y - 1], [x - 1, y], [x + 1, y], [x, y + 1]].find(([i, j]) => solid(src, i, j))!;
      setPx(b, x, y, getPx(src, from[0], from[1]));
    }
  return b;
}
/** 손에 든 작은 방패(외곽선 없음). 보는 방향에 따라 폭이 다르다. 기준점은 가운데. */
export function heldShield(shapeId: string, palette: string, view: 'down' | 'up' | 'side'): { buf: PixelBuf; ax: number; ay: number } {
  const d = drawShape(shapeId, palette), sx = view === 'side' ? 0.44 : 0.58, sy = 0.6;
  const buf = rotate(d.c.b, 0, { px: d.gx, py: d.gy, w: 19, h: 21, ox: 9.5, oy: 10.5, sx, sy });
  return { buf, ax: 9, ay: 10 };
}

/** 기울이면 속이 빈 머리가 뭉개지는 것은 세워 그린다(닻) */
const UPRIGHT: ReadonlySet<string> = new Set(['U_T09_2']);
/** 아이콘용: 45° 기울여 정사각 안에 맞춘 무기(외곽선·오라 포함). size는 칸 크기. least보다 작게 줄이지 않고, 넘치면 자루 끝을 왼쪽 아래로 흘려 자른다. */
export function weaponIcon(w: WeaponLook, size = 24, least = 0): PixelBuf {
  const a = weaponArt(w), shield = !w.unique && w.shape.startsWith('shield'), rad = shield || (w.unique && UPRIGHT.has(w.unique)) ? 0 : Math.PI / 4;
  // 한 번 돌려 실제 경계를 재고, 그 가운데가 칸 가운데에 오도록 줄여 다시 돌린다
  const full = rotate(a.body, rad), b = bounds(full)!, room = size - (a.aura === null ? 2 : 4), k = Math.max(Math.min(1, least), Math.min(1, room / Math.max(b.w, b.h)));
  const dx = b.x + b.w / 2 - full.w / 2, dy = b.y + b.h / 2 - full.h / 2;
  const over = (len: number): number => Math.max(0, len * k - room) / 2;
  return halo(outline(rotate(a.body, rad, { w: size, h: size, sx: k, sy: k, ox: size / 2 - dx * k - (rad ? over(b.w) : 0), oy: size / 2 - dy * k + over(b.h) })), a);
}

export function registerWeapons(reg: ArtRegistry): void {
  const combos = WEAPON_SHAPES.flatMap((s) => PALETTE_IDS.map((p) => `${s}/${p}`)), shields = SHIELD_SHAPES.flatMap((s) => PALETTE_IDS.map((p) => `${s}/${p}`));
  const split = (rest: string): WeaponLook => { const [shape, palette] = rest.split('/'); return { shape, palette }; };
  const known = (rest: string): boolean => { const [s, p] = rest.split('/'); return (WEAPON_SHAPES.includes(s) || SHIELD_SHAPES.includes(s)) && p in PALETTES; };
  reg.prefix('weapon/', (rest) => weaponSprite(split(rest)), { ids: () => [...combos, ...shields], match: known });
  reg.prefix('weapon/glow/', (rest) => weaponGlow(split(rest)), { match: known });
  reg.prefix('weapon/unique/', (rest) => weaponSprite({ shape: '', palette: '', unique: rest }), { ids: () => UNIQUE_IDS });
  reg.prefix('weapon/unique-glow/', (rest) => weaponGlow({ shape: '', palette: '', unique: rest }), { match: (r) => UNIQUE_IDS.includes(r) });
}
export const register = registerWeapons;
