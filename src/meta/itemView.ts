// 장비 설명: 한국어 툴팁 줄과 낀 것과의 비교(두 벌, 양손·방패, 반지 두 자리를 함께 본다).
import type { ItemView, StatDelta, TooltipLine } from '@/app/contract';
import type { Element, EquipSlot, ItemInstance, Modifier, SaveData, StatId } from '@/core/contracts';
import { EQUIP_SLOTS, STAT_IDS } from '@/core/contracts';
import { clamp, num, pct, stat } from '@/core/util';
import {
  DB, LABELS, LOWER_IS_BETTER, QUALITY_COLOR, QUALITY_NAME, SLOT_NAME, STAT_TEXT, WEAPON_CLASS_DEFS, WEAPON_CLASS_NAME, fillText, getArena, getRuneword, getSet, getUltimate, getUnique, sellPrice, swingTiming, weaponXpToNext,
} from '@/data';
import { assemble, derive, formatStat, grownDamage, place, slotsFor, weaponLevelMul, weaponSlot, type Compiled, type Equip, type SetIndex } from './build';
import { itemBase, itemName, itemReq, itemStatLines, maxWeaponLevel, socketMods, ultimateOpen, unmetReq, type ItemStatLine } from './items';

const ELEMENT_LABEL: Record<Element, string> = { physical: '물리', fire: '화염', cold: '냉기', lightning: '번개', poison: '독' };
const CLASS_HANDS = { 1: '한손', 2: '양손' } as const;
const fill = (text: string, vals: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vals ? String(vals[k]) : all));
const pctText = (v: number): string => `${Number((v * 100).toFixed(1))}%`;

/* ───────────────────────── 1. 줄 만들기 ───────────────────────── */

const isGood = (id: StatId, value: number): boolean => (LOWER_IS_BETTER.includes(id) ? value <= 0 : value >= 0);
export const modText = (m: { stat: StatId; kind: Modifier['kind']; value: number }): string => `${STAT_TEXT[m.stat].label} ${formatStat(m.stat, m.kind, m.value)}`;
/** 부호 없는 굴림 범위 */
const rangeText = (m: ItemStatLine['mods'][number]): string => {
  const [a, b] = [formatStat(m.stat, m.kind, m.min), formatStat(m.stat, m.kind, m.max)].map((t) => t.replace(/^\+/, ''));
  return a === b ? '' : `${a}~${b}`;
};
/** 최소·최대 무기 피해는 한 줄로 합친다 */
function lineText(mods: ItemStatLine['mods']): { text: string; range: string } {
  const lo = mods.find((m) => m.stat === 'dmgMin'), hi = mods.find((m) => m.stat === 'dmgMax');
  if (lo && hi) {
    const span = (m: ItemStatLine['mods'][number]): string => (m.min === m.max ? `${m.min}` : `${m.min}~${m.max}`);
    return { text: `무기 피해 +${lo.value}~${hi.value}`, range: lo.min === lo.max && hi.min === hi.max ? '' : `최소 ${span(lo)}, 최대 ${span(hi)}` };
  }
  return { text: mods.map(modText).join(' · '), range: mods.map(rangeText).filter((t) => t !== '').join(', ') };
}
function statLineView(l: ItemStatLine): TooltipLine {
  const { text, range } = lineText(l.mods);
  const out: TooltipLine = { kind: l.from === 'implicit' ? 'implicit' : 'affix', text, ok: l.mods.every((m) => isGood(m.stat, m.value)) };
  if (l.from !== 'implicit') out.color = QUALITY_COLOR.magic;
  if (range !== '') out.sub = `굴림 ${range}`;
  return out;
}

interface WeaponNumbers { lo: number; hi: number; added: number; dps: number; perSec: number }
/** 다른 장비 없이 이 무기만의 피해. 다시 익기와 무기 레벨까지 넣는다 */
export function weaponNumbers(item: ItemInstance, heroLevel: number): WeaponNumbers | null {
  const base = itemBase(item);
  if (!base.weaponClass) return null;
  const cls = WEAPON_CLASS_DEFS[base.weaponClass];
  let inc = 0, min = 0, max = 0, added = 0, speed = 0;
  const read = (id: StatId, v: number): void => {
    if (id === 'weaponDmg') inc += v;
    else if (id === 'dmgMin') min += v;
    else if (id === 'dmgMax') max += v;
    else if (id === 'attackSpeed') speed += v;
    else if (id === 'addFire' || id === 'addCold' || id === 'addLight' || id === 'addPoison') added += v;
  };
  for (const l of itemStatLines(item)) for (const m of l.mods) read(m.stat, m.value);
  for (const id of item.socketed) for (const m of socketMods('weapon', id)) read(m.stat, num(m.value));
  const raw = grownDamage(item, heroLevel), level = weaponLevelMul(item.level);
  const lo = raw[0] * (1 + inc) + min * level, hi = Math.max(lo, raw[1] * (1 + inc) + max * level);
  let time = 0, mul = 0;
  for (const swing of cls.combo) {
    const t = swingTiming(swing, speed);
    time += t.duration;
    mul += swing.mul * t.damageMul;
  }
  return { lo, hi, added: added * level, dps: (((lo + hi) / 2 + added * level) * mul) / time, perSec: cls.combo.length / time };
}

export function reqText(need: { what: 'level' | 'str' | 'dex'; need: number }): string {
  return fill(need.what === 'level' ? LABELS.bag.needLevel : need.what === 'str' ? LABELS.bag.needStr : LABELS.bag.needDex, { n: need.need });
}
/** 지금 낀 세트 조각의 id */
export function wornPieces(equip: Equip): Set<string> {
  const out = new Set<string>();
  for (const slot of EQUIP_SLOTS) {
    const id = equip[slot]?.setPiece;
    if (id !== undefined) out.add(id);
  }
  return out;
}

/* ───────────────────────── 2. 설명 ───────────────────────── */

/** save가 있으면 요구치·다시 익기·세트 진행을 그 캐릭터 기준으로 보인다 */
export function itemView(item: ItemInstance, save?: SaveData | null): ItemView {
  const base = itemBase(item);
  const name = itemName(item), color = QUALITY_COLOR[item.quality];
  const heroLevel = save?.level ?? 0;
  const unmet = save ? unmetReq(item, save) : null;
  const slotName = base.weaponClass ? WEAPON_CLASS_NAME[base.weaponClass] : SLOT_NAME[base.slot];
  const sell = sellPrice(item.ilvl, item.quality, base.slot, item.sockets);
  const lines: TooltipLine[] = [{ kind: 'name', text: name, color }];
  lines.push({ kind: 'base', text: base.name === name ? slotName : `${base.name} · ${slotName}`, sub: `${QUALITY_NAME[item.quality]} · 아이템 레벨 ${item.ilvl}` });
  const arena = item.unique !== undefined ? getUnique(item.unique).arena : item.set !== undefined ? getSet(item.set).arena : undefined;
  if (arena !== undefined) lines.push({ kind: 'base', text: fill(LABELS.item.onlyArena, { arena: getArena(arena).name }), color });

  const weapon = weaponNumbers(item, heroLevel);
  if (weapon && base.weaponClass) {
    lines.push({ kind: 'stat', text: `무기 피해 ${Math.round(weapon.lo)}~${Math.round(weapon.hi)}`, sub: weapon.added > 0 ? `추가 원소 피해 ${Math.round(weapon.added)}` : undefined });
    lines.push({ kind: 'stat', text: `초당 피해 ${Number(weapon.dps.toFixed(weapon.dps < 100 ? 1 : 0))}`, sub: `초당 공격 ${weapon.perSec.toFixed(2)} · ${CLASS_HANDS[WEAPON_CLASS_DEFS[base.weaponClass].hands]}` });
  }
  if (item.armor !== undefined) lines.push({ kind: 'stat', text: `${STAT_TEXT.armor.label} ${Math.round(item.armor)}` });
  if (item.block !== undefined) lines.push({ kind: 'stat', text: `${STAT_TEXT.block.label} ${pctText(item.block)}` });

  let levelPct: number | undefined;
  const maxLevel = maxWeaponLevel(item);
  if (base.weaponClass) {
    const full = item.level >= maxLevel, need = weaponXpToNext(item.level, base.qlvl);
    levelPct = full ? 1 : clamp(item.xp / need, 0, 1);
    lines.push({ kind: 'level', text: fill(LABELS.item.weaponLevel, { a: item.level, b: maxLevel }), ok: full, sub: full ? LABELS.common.max : `경험치 ${Math.floor(item.xp)} / ${need}` });
  }

  const req = itemReq(item);
  const hero = save?.attributes;
  if (req.level > 1) lines.push({ kind: 'req', text: reqText({ what: 'level', need: req.level }), ok: !save || save.level >= req.level });
  if (req.str > 0) lines.push({ kind: 'req', text: reqText({ what: 'str', need: req.str }), ok: !hero || hero.strength >= req.str });
  if (req.dex > 0) lines.push({ kind: 'req', text: reqText({ what: 'dex', need: req.dex }), ok: !hero || hero.dexterity >= req.dex });

  for (const l of itemStatLines(item)) lines.push(statLineView(l));
  const special = item.unique !== undefined ? getUnique(item.unique) : item.runeword !== undefined ? getRuneword(item.runeword) : undefined;
  if (special?.text) lines.push({ kind: 'trigger', text: special.text, color });

  const open = ultimateOpen(item);
  let ultimateName: string | undefined;
  if (item.ultimate !== undefined) {
    const u = getUltimate(item.ultimate);
    ultimateName = u.name;
    lines.push({ kind: 'ultimate', text: `${LABELS.item.ultimate}: ${u.name}`, ok: open, sub: open ? '열림' : fill(LABELS.item.ultLocked, { n: maxLevel }) });
    lines.push({ kind: 'ultimate', text: fillText(u), ok: open, sub: `재사용 ${num(u.ability.cooldown)}초 · 기력 ${num(u.ability.mana)} · ${ELEMENT_LABEL[u.element]}` });
    lines.push({ kind: 'flavor', text: u.flavor });
  }
  if (item.set !== undefined) lines.push(...setLines(item.set, save ? wornPieces(save.equip) : null));
  lines.push(...socketLines(item));
  lines.push({ kind: 'price', text: fill(LABELS.item.price, { gold: sell }) });
  const flavor = special?.flavor ?? (item.set !== undefined ? getSet(item.set).flavor : undefined);
  if (flavor !== undefined) lines.push({ kind: 'flavor', text: flavor });

  const view: ItemView = { name, quality: item.quality, baseName: base.name, slotName, lines, canUse: unmet === null, sell };
  if (unmet) view.whyNot = reqText(unmet);
  if (ultimateName !== undefined) {
    view.ultimateName = ultimateName;
    view.ultimateOpen = open;
  }
  if (levelPct !== undefined) {
    view.levelPct = levelPct;
    view.maxLevel = maxLevel;
  }
  return view;
}

function setLines(id: string, worn: ReadonlySet<string> | null): TooltipLine[] {
  const set = getSet(id);
  const have = worn ? set.pieces.filter((p) => worn.has(p.id)).length : 0;
  const out: TooltipLine[] = [{ kind: 'set', text: `${set.name} · ${fill(LABELS.item.setPieces, { a: have, b: set.pieces.length })}`, color: QUALITY_COLOR.set }];
  for (const p of set.pieces) out.push({ kind: 'set', text: p.name, ok: worn?.has(p.id) ?? false });
  for (const b of set.bonuses) out.push({ kind: 'set', text: `(${b.count}) ${b.text}`, ok: have >= b.count });
  return out;
}
function socketLines(item: ItemInstance): TooltipLine[] {
  if (item.sockets <= 0) return [];
  const slot = itemBase(item).slot;
  const out: TooltipLine[] = [{ kind: 'socket', text: fill(LABELS.item.sockets, { n: item.sockets }), sub: `${item.socketed.length} / ${item.sockets}` }];
  for (let i = 0; i < item.sockets; i++) {
    const id = item.socketed[i];
    const def = id === undefined ? undefined : DB.runes.get(id) ?? DB.gems.get(id);
    if (id === undefined || !def) {
      out.push({ kind: 'socket', text: LABELS.item.emptySocket, ok: false });
      continue;
    }
    out.push({ kind: 'socket', text: DB.runes.has(id) ? `${def.name} 룬` : def.name, ok: true, sub: socketMods(slot, id).map((m) => modText({ stat: m.stat, kind: m.kind, value: num(m.value) })).join(' · ') });
  }
  return out;
}

/* ───────────────────────── 3. 비교 ───────────────────────── */

/** 초당 피해·생명력·방어가 이미 담은 것은 따로 보이지 않는다 */
const COVERED: ReadonlySet<StatId> = new Set<StatId>(['weaponDmg', 'dmgMin', 'dmgMax', 'life', 'lifePct', 'armor', 'armorPct']);
function deltas(before: Compiled | null, after: Compiled | null): StatDelta[] {
  const out: StatDelta[] = [];
  const b = before && derive(before.build), a = after && derive(after.build);
  const push = (id: StatDelta['stat'], label: string, x: number, y: number, fmt: StatDelta['fmt']): void => {
    if (Math.abs(x - y) > 1e-6) out.push({ stat: id, label, before: x, after: y, fmt });
  };
  push('dps', '초당 피해', b?.dps ?? 0, a?.dps ?? 0, 'num');
  // 비어 있던 벌에는 견줄 생명력과 방어가 없다
  if (!before) return out;
  push('life', STAT_TEXT.life.label, b?.life ?? 0, a?.life ?? 0, 'num');
  push('armorPct', '물리 피해 감소', b?.armorPct ?? 0, a?.armorPct ?? 0, 'pct');
  for (const id of STAT_IDS) {
    if (COVERED.has(id)) continue;
    const isPct = STAT_TEXT[id].fmt === 'pct';
    const read = (c: Compiled | null): number => (c ? (isPct ? pct(c.build.sheet, id) : stat(c.build.sheet, id)) : 0);
    push(id, STAT_TEXT[id].label, read(before), read(after), isPct ? 'pct' : 'num');
  }
  return out;
}
const isWorn = (equip: Equip, uid: string): boolean => EQUIP_SLOTS.some((s) => equip[s]?.uid === uid);
const setOf = (slot: EquipSlot): SetIndex | null => (slot === 'weapon1' || slot === 'shield1' ? 0 : slot === 'weapon2' || slot === 'shield2' ? 1 : null);

export interface SetCompare { /** 견준 벌 */ set: SetIndex; slot: EquipSlot; /** 빠지는 장비(양손 무기면 방패도) */ replaced: ItemInstance[]; /** 낄 수 없는 까닭(양손·방패 규칙). 있으면 deltas는 비어 있다 */ blocked?: string; deltas: StatDelta[] }
/** 이 장비를 set벌의 slot에 꼈을 때 */
export function compareAt(save: SaveData, item: ItemInstance, slot: EquipSlot, set: SetIndex): SetCompare {
  const p = place(save.equip, item, slot);
  if (!p.ok) return { set, slot, replaced: [], blocked: p.reason, deltas: [] };
  const before = assemble(save, save.equip, set, { enforce: true });
  // 아직 낄 수 없는 장비도 낄 수 있게 되었을 때의 값으로 견준다
  const after = assemble(save, p.equip, set, { enforce: true, trust: item.uid });
  return { set, slot, replaced: p.removed, deltas: deltas(before, after) };
}
/** 반지 두 자리 가운데 바꾸어 더 나아지는 쪽 */
const worth = (c: SetCompare): number => {
  const gain = (id: StatDelta['stat']): number => {
    const d = c.deltas.find((x) => x.stat === id);
    return d && d.before > 0 ? d.after / d.before - 1 : 0;
  };
  return gain('dps') + gain('life') + 0.01 * c.deltas.filter((d) => d.stat !== 'dps' && d.stat !== 'life' && d.after > d.before !== LOWER_IS_BETTER.includes(d.stat as StatId)).length;
};
function bestSlot(save: SaveData, item: ItemInstance, slots: readonly EquipSlot[], set: SetIndex): SetCompare {
  const empty = slots.find((s) => !save.equip[s]);
  if (empty !== undefined) return compareAt(save, item, empty, set);
  return slots.map((s) => compareAt(save, item, s, set)).reduce((best, c) => (worth(c) > worth(best) ? c : best));
}
/** 두 벌 모두에 견준다. 무기·방패는 제 벌의 자리, 나머지는 두 벌이 함께 쓰는 자리다 */
export function compareBoth(save: SaveData, item: ItemInstance): SetCompare[] {
  if (isWorn(save.equip, item.uid)) return [];
  const slots = slotsFor(item);
  return ([0, 1] as const).flatMap((set): SetCompare[] => {
    const own = slots.filter((s) => setOf(s) === set || setOf(s) === null);
    const holds = save.equip[weaponSlot(set)] !== undefined;
    // 무기가 없는 벌은 무기를 놓을 때만 뜻이 있다
    return holds || own.includes(weaponSlot(set)) ? [bestSlot(save, item, own, set)] : [];
  });
}
/** 기본 비교: 든 벌. 그 벌에 낄 수 없으면 낄 수 있는 다른 벌. 낀 장비면 비어 있다 */
export function compareItems(save: SaveData, item: ItemInstance, set: SetIndex = save.activeSet): StatDelta[] {
  const both = compareBoth(save, item);
  const own = both.find((c) => c.set === set && c.blocked === undefined) ?? both.find((c) => c.blocked === undefined);
  return own?.deltas ?? [];
}

/** 조립·소켓 화면의 한 줄 요약에 쓰는 이름 */
export const socketableName = (id: string): string => (DB.runes.has(id) ? `${DB.runes.get(id)?.name} 룬` : DB.gems.get(id)?.name ?? id);
