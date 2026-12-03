// 카드·궁극 설명을 글 조각과 값 조각으로 나눈다. 값은 강조하고, 등급이 오르면 바뀌기 전 값을 함께 준다(DOM 없음).
import type { CardDef, CardKind, School, WeaponClass } from '@/core/contracts';
import { num } from '@/core/util';
import { formatVal, LABELS, WEAPON_CLASS_NAME } from '@/data';

/** 글 조각 또는 값 조각. from이 있으면 등급이 올라 바뀌는 값이다 */
export type TextSeg = { t: string } | { v: string; from?: string };

/** {이름} 자리를 등급의 값으로 채운 조각들. fromRank가 있으면 그 등급의 값과 다를 때 from을 붙인다 */
export function textSegments(def: { desc: string; vals?: Record<string, number | readonly number[]> }, rank = 1, fromRank?: number): TextSeg[] {
  const out: TextSeg[] = [];
  const re = /\{(\w+)\}/g;
  let at = 0;
  for (let m = re.exec(def.desc); m; m = re.exec(def.desc)) {
    if (m.index > at) out.push({ t: def.desc.slice(at, m.index) });
    const name = m[1], v = def.vals?.[name];
    if (v === undefined) out.push({ t: m[0] });
    else {
      const now = formatVal(name, num(v, rank));
      const before = fromRank !== undefined && fromRank > 0 ? formatVal(name, num(v, fromRank)) : undefined;
      out.push(before !== undefined && before !== now ? { v: now, from: before } : { v: now });
    }
    at = m.index + m[0].length;
  }
  if (at < def.desc.length) out.push({ t: def.desc.slice(at) });
  return out;
}

/** 조각을 한 줄 글로(읽어 주기·툴팁용) */
export const segmentsText = (segs: readonly TextSeg[]): string => segs.map((s) => ('t' in s ? s.t : s.v)).join('');

/** 기술 카드의 재사용·기력·시전 시간·충전. 설명에는 쓰지 않고 카드가 따로 보인다(docs/02-cards-b.md) */
export interface AbilityFacts { cooldown: number; mana: number; lock: number | null; charges: number }
export function abilityFacts(def: CardDef, rank: number): AbilityFacts | null {
  const ab = def.ability;
  if (!ab) return null;
  return { cooldown: num(ab.cooldown, rank), mana: num(ab.mana, rank), lock: ab.lock === undefined ? null : num(ab.lock, rank), charges: Math.max(1, Math.floor(num(ab.charges, rank, 1))) };
}

const trim = (v: number): string => String(Number(v.toFixed(2)));
/** 재사용 6초 · 기력 16 · 시전 0.3초 · 충전 2 */
export function abilityLine(f: AbilityFacts): string {
  const parts = [`재사용 ${trim(f.cooldown)}${LABELS.common.sec}`, `기력 ${trim(f.mana)}`];
  if (f.lock !== null && f.lock > 0) parts.push(`시전 ${trim(f.lock)}${LABELS.common.sec}`);
  if (f.charges > 1) parts.push(`충전 ${f.charges}`);
  return parts.join(' · ');
}

export const cardKindName = (kind: CardKind): string => LABELS.cards.kind[kind];
/** 카드가 맞는 무기 유형. 모든 무기면 null */
export const cardClasses = (def: CardDef): string | null => (def.classes && def.classes.length > 0 ? def.classes.map((c: WeaponClass) => WEAPON_CLASS_NAME[c]).join(' · ') : null);
/** 융합의 두 계열 또는 한 계열 */
export const cardSchoolList = (def: CardDef): readonly School[] => (def.school2 === undefined ? [def.school] : [def.school, def.school2]);
