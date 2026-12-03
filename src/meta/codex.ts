// 도감: 만난 토마토, 고른 카드, 얻은 고유·세트·룬워드, 연 궁극, 완성한 무기.
import type { ItemInstance, SaveData } from '@/core/contracts';
import { BOSSES, CARDS, ENEMIES, RUNEWORDS, SAVE_LIMITS, SET_PIECES, ULTIMATES, UNIQUES, rosterCount } from '@/data';

const ROSTER_TOTAL = ENEMIES.filter((e) => !e.id.startsWith('M_') && !e.id.startsWith('B_')).length;

const addOnce = (list: string[], id: string | undefined): boolean => {
  if (id === undefined || list.includes(id)) return false;
  list.push(id);
  return true;
};

export function noteEnemy(save: SaveData, enemy: string, count = 1): void {
  save.codex.enemies[enemy] = (save.codex.enemies[enemy] ?? 0) + count;
}
export function noteCard(save: SaveData, card: string): void {
  save.codex.cards[card] = (save.codex.cards[card] ?? 0) + 1;
}
/** 손에 들어온 장비를 도감에 올린다. 처음 얻은 것이면 true */
export function noteItem(save: SaveData, item: ItemInstance): boolean {
  const c = save.codex;
  if (item.quality === 'unique') return addOnce(c.uniques, item.unique);
  if (item.quality === 'set') return addOnce(c.sets, item.setPiece);
  if (item.quality === 'runeword') return addOnce(c.runewords, item.runeword);
  return false;
}
/** 궁극이 열린 무기를 완성 목록에 적는다 */
export function noteCompleted(save: SaveData, item: ItemInstance, name: string, at: number): void {
  if (item.ultimate === undefined) return;
  addOnce(save.codex.ultimates, item.ultimate);
  save.codex.completed.push({ name, base: item.base, ultimate: item.ultimate, at });
  const over = save.codex.completed.length - SAVE_LIMITS.completed;
  if (over > 0) save.codex.completed.splice(0, over);
}

export interface CodexCount { have: number; total: number }
export type CodexTab = 'enemies' | 'bosses' | 'cards' | 'uniques' | 'sets' | 'runewords' | 'ultimates';
export interface CodexProgress { tabs: Record<CodexTab, CodexCount>; weapons: number; /** 전체 0~1 */ share: number }
export function codexProgress(save: SaveData): CodexProgress {
  const c = save.codex;
  const tabs: Record<CodexTab, CodexCount> = {
    enemies: { have: rosterCount(c.enemies), total: ROSTER_TOTAL },
    bosses: { have: BOSSES.filter((b) => (c.enemies[b.id] ?? 0) > 0).length, total: BOSSES.length },
    cards: { have: CARDS.filter((d) => (c.cards[d.id] ?? 0) > 0).length, total: CARDS.length },
    uniques: { have: c.uniques.length, total: UNIQUES.length },
    sets: { have: c.sets.length, total: SET_PIECES.length },
    runewords: { have: c.runewords.length, total: RUNEWORDS.length },
    ultimates: { have: c.ultimates.length, total: ULTIMATES.length },
  };
  let have = 0;
  let total = 0;
  for (const r of Object.values(tabs)) {
    have += r.have;
    total += r.total;
  }
  return { tabs, weapons: c.completed.length, share: total > 0 ? have / total : 0 };
}
