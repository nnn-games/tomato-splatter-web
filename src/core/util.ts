// 계약을 다루는 작은 순수 함수.
import type { ModKind, Modifier, Num, StatId, StatSheet, StatValue } from './contracts';

export const PX_PER_STUD = 8;
export const DT = 1 / 60;

export function num(value: Num | undefined, rank = 1, fallback = 0): number {
  if (value === undefined) return fallback;
  if (typeof value === 'number') return value;
  if (value.length === 0) return fallback;
  return value[Math.min(value.length - 1, Math.max(0, Math.floor(rank) - 1))];
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const dist2 = (ax: number, ay: number, bx: number, by: number): number => (ax - bx) ** 2 + (ay - by) ** 2;
export const deg = (d: number): number => (d * Math.PI) / 180;

export function angleDiff(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function addStat(sheet: StatSheet, stat: StatId, kind: ModKind, value: number): void {
  const s: StatValue = sheet[stat] ?? (sheet[stat] = { flat: 0, inc: 0, more: 1 });
  if (kind === 'flat') s.flat += value;
  else if (kind === 'inc') s.inc += value;
  else s.more *= 1 + value;
}
export function addMods(sheet: StatSheet, mods: readonly Modifier[] | undefined, rank = 1, times = 1): void {
  if (mods) for (const m of mods) addStat(sheet, m.stat, m.kind, num(m.value, rank) * times);
}
export function cloneSheet(sheet: StatSheet): StatSheet {
  const out: StatSheet = {};
  for (const key of Object.keys(sheet) as StatId[]) out[key] = { ...(sheet[key] as StatValue) };
  return out;
}
/** 평탄값에 증가와 곱을 적용한다. */
export function stat(sheet: StatSheet, id: StatId, base = 0): number {
  const s = sheet[id];
  return s ? (base + s.flat) * (1 + s.inc) * s.more : base;
}
/** 비율 능력치의 합(평탄 + 증가). 곱은 따로 곱한다. */
export function pct(sheet: StatSheet, id: StatId): number {
  const s = sheet[id];
  return s ? (1 + s.flat + s.inc) * s.more - 1 : 0;
}
