// 업적과 누적 수: 세기, 진행 계산, 품삯 받기, 부활 씨앗과 골드 지급의 공용 경로.
import type { Result } from '@/app/contract';
import type { SaveData, WeaponClass } from '@/core/contracts';
import { WEAPON_CLASSES } from '@/core/contracts';
import { clamp } from '@/core/util';
import type { AchievementDef, AchievementReward, CounterId } from '@/data';
import { ACHIEVEMENTS, DB, ECONOMY, LABELS, rosterCount } from '@/data';

/** 끝까지 키운 무기 유형(여섯 비트)의 자리 */
export const MAXED_TYPES_KEY = 'b.types';
const TYPE_BITS = MAXED_TYPES_KEY;

/** 누적 수의 자리 */
export const counterKey = (id: CounterId): string => `n.${id}`;
/** 그 전장·등급에서 보스를 잡은 가장 깊은 웨이브의 자리 */
export const bossKey = (arena: string, rank: number): string => `boss.${arena}.${rank}`;
export const counter = (save: SaveData, id: CounterId): number => save.achievements[counterKey(id)] ?? 0;
/** 누적 수를 더한다. 장비·제단 쪽도 이 함수로 센다 */
export function bump(save: SaveData, id: CounterId, amount = 1): void {
  if (!(amount > 0) || !Number.isFinite(amount)) return;
  save.achievements[counterKey(id)] = counter(save, id) + amount;
}

/** 끝까지 키운 무기 하나를 센다. 유형은 여섯 비트로 기억한다 */
export function countMaxedWeapon(save: SaveData, cls: WeaponClass): void {
  bump(save, 'weaponsMaxed');
  const bit = 1 << WEAPON_CLASSES.indexOf(cls);
  const before = save.achievements[TYPE_BITS] ?? 0;
  if (before & bit) return;
  save.achievements[TYPE_BITS] = before | bit;
  bump(save, 'weaponTypesMaxed');
}

/** 상한 안에서 골드를 넣고 실제로 들어간 수를 준다 */
export function addGold(save: SaveData, amount: number): number {
  const before = save.gold;
  save.gold = clamp(Math.floor(before + (Number.isFinite(amount) ? amount : 0)), 0, ECONOMY.goldMax);
  return save.gold - before;
}
export function addSeeds(save: SaveData, amount: number): number {
  const before = save.reviveTokens;
  save.reviveTokens = clamp(before + Math.floor(amount), 0, Math.max(before, ECONOMY.seed.max));
  return save.reviveTokens - before;
}
export const addCount = (bag: Record<string, number>, id: string, amount: number): void => {
  bag[id] = Math.max(0, (bag[id] ?? 0) + amount);
};

/* ── 진행 ── */

/** 그 전장·등급에서 보스를 잡은 가장 깊은 웨이브. best는 닿은 웨이브라서 10웨이브에서 귀환한 판을 따로 적는다 */
export function bossBest(save: SaveData, arena: string, rank: number): number {
  const reached = save.arenas[arena]?.best[rank] ?? 0;
  return Math.max(save.achievements[bossKey(arena, rank)] ?? 0, Math.max(0, Math.floor((reached - 1) / 10)) * 10);
}
export const bossBestRow = (save: SaveData, arena: string): [number, number, number] => [bossBest(save, arena, 0), bossBest(save, arena, 1), bossBest(save, arena, 2)];
export function recordBossBest(save: SaveData, arena: string, rank: number, wave: number): void {
  const key = bossKey(arena, rank);
  save.achievements[key] = Math.max(save.achievements[key] ?? 0, wave);
}

export function achievementValue(save: SaveData, def: AchievementDef): number {
  const cond = def.cond;
  switch (cond.c) {
    case 'counter':
      return counter(save, cond.id);
    case 'level':
      return save.level;
    case 'wave': {
      let best = 0;
      for (const a of Object.values(save.arenas)) for (let r: number = cond.rank ?? 0; r < 3; r++) best = Math.max(best, a.best[r] ?? 0);
      return best;
    }
    case 'arenas': {
      let n = 0;
      for (const id of DB.arenas.keys()) {
        let cleared = false;
        for (let r: number = cond.rank; r < 3; r++) if (bossBest(save, id, r) >= 10) cleared = true;
        if (cleared) n++;
      }
      return n;
    }
    case 'codex':
      switch (cond.kind) {
        case 'enemies':
          return rosterCount(save.codex.enemies);
        case 'cards':
          return Object.values(save.codex.cards).filter((n) => n > 0).length;
        default:
          return save.codex[cond.kind].length;
      }
  }
}

export interface AchievementView { id: string; group: AchievementDef['group']; name: string; desc: string; value: number; goal: number; done: boolean; got: boolean; reward: AchievementReward; rewardText: string }
export const achievementGot = (save: SaveData, id: string): boolean => (save.achievements[`got.${id}`] ?? 0) > 0;

export function rewardText(reward: AchievementReward): string {
  const out: string[] = [];
  if (reward.gold) out.push(`${LABELS.common.gold} ${reward.gold}`);
  if (reward.seeds) out.push(`부활 씨앗 ${reward.seeds}`);
  for (const [id, n] of Object.entries(reward.runes ?? {})) out.push(`${DB.runes.get(id)?.name ?? id} 룬 ${n}`);
  return out.join(' · ');
}
export function achievementViews(save: SaveData): AchievementView[] {
  return ACHIEVEMENTS.map((def) => {
    const value = achievementValue(save, def);
    return {
      id: def.id, group: def.group, name: def.name, desc: def.desc.replace('{goal}', String(def.goal)), value: Math.min(value, def.goal), goal: def.goal,
      done: value >= def.goal, got: achievementGot(save, def.id), reward: def.reward, rewardText: rewardText(def.reward),
    };
  });
}
/** 조건을 채웠고 아직 받지 않은 업적 */
export function checkAchievements(save: SaveData): { id: string; reward: AchievementReward }[] {
  const out: { id: string; reward: AchievementReward }[] = [];
  for (const def of ACHIEVEMENTS) if (!achievementGot(save, def.id) && achievementValue(save, def) >= def.goal) out.push({ id: def.id, reward: def.reward });
  return out;
}
export function claimAchievement(save: SaveData, id: string): Result {
  const def = DB.achievements.get(id);
  if (!def) return { ok: false, reason: '없는 품삯입니다.' };
  if (achievementGot(save, id)) return { ok: false, reason: LABELS.achievements.got };
  if (achievementValue(save, def) < def.goal) return { ok: false, reason: '아직 조건을 채우지 못했습니다.' };
  save.achievements[`got.${id}`] = 1;
  if (def.reward.gold) addGold(save, def.reward.gold);
  if (def.reward.seeds) addSeeds(save, def.reward.seeds);
  for (const [rune, n] of Object.entries(def.reward.runes ?? {})) addCount(save.runes, rune, n);
  return { ok: true, message: `${LABELS.achievements.got2}: ${rewardText(def.reward)}` };
}
export function claimAllAchievements(save: SaveData): Result {
  const ready = checkAchievements(save);
  if (ready.length === 0) return { ok: false, reason: '받을 품삯이 없습니다.' };
  for (const a of ready) claimAchievement(save, a.id);
  return { ok: true, message: `${LABELS.achievements.got2} (${ready.length})` };
}
