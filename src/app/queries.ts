// 화면이 부르는 순수 조회. 장비·카드·궁극의 글과 그림 주소를 준다.
import type { ItemInstance, SaveData, School, World } from '@/core/contracts';
import { num } from '@/core/util';
import { cardSchools, DB, fillText, getArena, getCard, getUltimate, SCHOOL_DEFS } from '@/data';
import { compareItems, findRunewords, itemView, sheetRows } from '@/meta';
import type { IconQueries } from '@/render/icons';
import type { AppQueries } from './contract';
import { listRecovery } from './recovery';

/** 공명이 열리는 장 수 */
const STEPS = [2, 4, 6] as const;

export function schoolProgress(world: World): { school: School; count: number; next: 2 | 4 | 6 | null }[] {
  const counts = new Map<School, number>();
  for (const c of world.hero.cards) {
    const def = DB.cards.get(c.id);
    if (!def) continue;
    for (const s of cardSchools(def)) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const out: { school: School; count: number; next: 2 | 4 | 6 | null }[] = [];
  for (const school of Object.keys(SCHOOL_DEFS) as School[]) {
    const count = counts.get(school) ?? 0;
    if (count > 0 || school === world.school) out.push({ school, count, next: STEPS.find((n) => n > count) ?? null });
  }
  // 주 방향을 앞에, 나머지는 많은 순으로.
  return out.sort((a, b) => Number(b.school === world.school) - Number(a.school === world.school) || b.count - a.count);
}

export function createQueries(save: () => SaveData | null, icons: IconQueries): AppQueries {
  return {
    itemView: (item: ItemInstance) => itemView(item, save()),
    compare: (item) => {
      const s = save();
      return s ? compareItems(s, item) : [];
    },
    sheet: (set) => {
      const s = save();
      return s ? sheetRows(s, set) : [];
    },
    arena: getArena,
    card: getCard,
    cardText: (id, rank) => fillText(getCard(id), rank),
    ultimateText: (id) => {
      const u = getUltimate(id);
      return { name: u.name, desc: fillText(u), cooldown: num(u.ability.cooldown), mana: num(u.ability.mana) };
    },
    schoolProgress,
    runewordsFor: (item) => {
      const s = save();
      return s ? findRunewords(s, item).map((r) => ({ id: r.id, name: r.name, ready: r.ready, missing: r.missing, ...(r.blocked ? { blocked: r.blocked } : {}) })) : [];
    },
    recovery: () => {
      const s = save();
      return s ? listRecovery(s) : [];
    },
    icon: (id, scale = 1) => icons.icon(id, scale),
    itemIcon: (item, scale = 1) => icons.itemIcon(item, scale),
    portrait: (look, scale = 1) => icons.portrait(look, scale),
  };
}
