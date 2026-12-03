// 시드 난수. 시뮬레이션·생성은 모두 이것만 쓴다(mulberry32).
import type { Rng } from './contracts';

export function createRng(seed: number): Rng {
  let s = seed >>> 0 || 0x9e3779b9;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => (max <= min ? min : min + Math.floor(next() * (max - min + 1))),
    pick: (list) => list[Math.floor(next() * list.length)],
    weighted: (list, weight) => {
      let total = 0;
      for (const item of list) total += Math.max(0, weight(item));
      let roll = next() * total;
      for (const item of list) {
        roll -= Math.max(0, weight(item));
        if (roll < 0) return item;
      }
      return list[list.length - 1];
    },
    chance: (p) => next() < p,
    fork: (salt) => createRng((Math.imul(s ^ salt, 0x9e3779b1) + salt) >>> 0),
    state: () => s,
  };
  return rng;
}

export function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
