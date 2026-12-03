// 장비 연산: 착용·두 벌 교체·능력치·판매·보관함·소켓·합성·룬워드·물약과 벨트. 성공할 때만 저장을 바꾸고 실패하면 까닭을 준다.
import type { Result } from '@/app/contract';
import type { EquipSlot, ItemInstance, Rng, RunewordDef, SaveData } from '@/core/contracts';
import { EQUIP_SLOTS } from '@/core/contracts';
import { createRng, hashString } from '@/core/rng';
import {
  DB, ECONOMY, GEM_COMBINE_COUNT, LABELS, POTIONS, RUNE_COMBINE_COUNT, WEAPON_CLASS_NAME, gemCombineCost, getGem, getRune, nextGem, nextRune, punchCost, respecCost, runeCombineCost, runewordOf, runewordsFor, sellPrice, socketable, unsocketCost,
} from '@/data';
import { addCount, addGold, bump } from './achievements';
import { place, shieldSlot, slotsFor, weaponSlot, type SetIndex } from './build';
import { noteItem } from './codex';
import { createRuneword, isTwoHanded, itemBase, itemName, itemSlot, socketCap, unmetReq, weaponClassOf } from './items';
import { reqText, socketableName } from './itemView';
import { nextUid } from './save';

const ok = (message?: string): Result => (message === undefined ? { ok: true } : { ok: true, message });
const no = (reason: string): Result => ({ ok: false, reason });
const fill = (text: string, vals: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k: string) => (k in vals ? String(vals[k]) : all));
const NOT_FOUND = '없는 장비입니다';
/** 새 장비가 태어났으면 그 uid가 함께 온다(재료의 uid는 사라진다) */
export type ForgeResult = { ok: true; message?: string; uid?: string } | { ok: false; reason: string };

/* ───────────────────────── 1. 찾기 ───────────────────────── */

export type ItemSpot = { where: 'equip'; slot: EquipSlot; item: ItemInstance } | { where: 'bag' | 'stash'; index: number; item: ItemInstance };
export function findItem(save: SaveData, uid: string): ItemSpot | null {
  for (const slot of EQUIP_SLOTS) {
    const item = save.equip[slot];
    if (item?.uid === uid) return { where: 'equip', slot, item };
  }
  for (const where of ['bag', 'stash'] as const) {
    const index = save[where].findIndex((i) => i.uid === uid);
    if (index >= 0) return { where, index, item: save[where][index] };
  }
  return null;
}
/** 같은 자리의 장비를 바꾼다 */
function putAt(save: SaveData, at: ItemSpot, item: ItemInstance): void {
  if (at.where === 'equip') save.equip[at.slot] = item;
  else save[at.where][at.index] = item;
}

/* ───────────────────────── 2. 착용 ───────────────────────── */

const isWeaponSlot = (slot: EquipSlot): slot is 'weapon1' | 'weapon2' => slot === 'weapon1' || slot === 'weapon2';
const isShieldSlot = (slot: EquipSlot): slot is 'shield1' | 'shield2' => slot === 'shield1' || slot === 'shield2';

/** 자리를 고르지 않았을 때: 무기·방패는 든 벌, 반지는 빈 자리 먼저 */
export function defaultSlot(save: SaveData, item: ItemInstance): EquipSlot {
  const slots = slotsFor(item);
  if (slots.length === 1) return slots[0];
  if (isWeaponSlot(slots[0])) return weaponSlot(save.activeSet);
  if (isShieldSlot(slots[0])) {
    const held = save.equip[weaponSlot(save.activeSet)], otherSet: SetIndex = save.activeSet === 0 ? 1 : 0, other = save.equip[weaponSlot(otherSet)];
    // 든 벌이 양손이고 다른 벌이 한손이면 그쪽에 낀다
    return held && isTwoHanded(held) && other && !isTwoHanded(other) ? shieldSlot(otherSet) : shieldSlot(save.activeSet);
  }
  return slots.find((s) => !save.equip[s]) ?? slots[0];
}
/** 1벌이 비면 2벌을 당기고, 빈 벌을 들고 있지 않게 한다 */
function settleSets(save: SaveData): void {
  const { equip } = save;
  if (!equip.weapon1 && equip.weapon2) swapWholeSets(save);
  if (!equip.weapon2) save.activeSet = 0;
}
function swapWholeSets(save: SaveData): void {
  const e = save.equip;
  const [w1, s1, w2, s2] = [e.weapon1, e.shield1, e.weapon2, e.shield2];
  const put = (slot: EquipSlot, item: ItemInstance | undefined): void => {
    if (item) e[slot] = item;
    else delete e[slot];
  };
  put('weapon1', w2);
  put('shield1', s2);
  put('weapon2', w1);
  put('shield2', s1);
}

export function equip(save: SaveData, uid: string, slot?: EquipSlot): Result {
  const at = findItem(save, uid);
  if (!at) return no(NOT_FOUND);
  if (at.where === 'equip') return slot === undefined || slot === at.slot ? no('이미 끼고 있습니다') : moveWorn(save, at.slot, slot);
  const { item } = at;
  const unmet = unmetReq(item, save);
  if (unmet) return no(reqText(unmet));
  const target = slot ?? defaultSlot(save, item);
  const p = place(save.equip, item, target);
  if (!p.ok) return no(p.reason);

  // 첫 번째로 빠진 것은 장비가 있던 자리에 들어가고 나머지(양손 무기가 밀어낸 방패)는 가방으로 간다
  const [first, ...rest] = p.removed;
  const bagAfter = save.bag.length - (at.where === 'bag' && !first ? 1 : 0) + rest.length;
  if (rest.length > 0 && bagAfter > Math.max(ECONOMY.bag, save.bag.length)) return no(LABELS.bag.full);
  if (first) save[at.where][at.index] = first;
  else save[at.where].splice(at.index, 1);
  save.bag.push(...rest);
  save.equip = p.equip;
  delete item.isNew;
  settleSets(save);
  const pushedShield = isWeaponSlot(target) && p.removed.some((r) => itemSlot(r) === 'shield');
  return ok(pushedShield ? LABELS.bag.twoHand : undefined);
}
/** 낀 것끼리 자리를 바꾼다. 무기는 벌을 통째로 바꾼다 */
function moveWorn(save: SaveData, from: EquipSlot, to: EquipSlot): Result {
  const e = save.equip;
  const item = e[from];
  if (!item) return no(NOT_FOUND);
  if (!slotsFor(item).includes(to)) return no('이 자리에는 낄 수 없습니다');
  if (isWeaponSlot(to)) {
    if (!e[to]) return no('1벌에는 무기가 있어야 합니다');
    swapWholeSets(save);
    return ok();
  }
  const other = e[to];
  const next = { ...e, [to]: item };
  if (other) next[from] = other;
  else delete next[from];
  for (const set of [0, 1] as const) {
    const weapon = next[weaponSlot(set)];
    if (weapon && isTwoHanded(weapon) && next[shieldSlot(set)]) return no('양손 무기를 든 벌에는 방패를 낄 수 없습니다');
  }
  save.equip = next;
  return ok();
}
export function unequip(save: SaveData, slot: EquipSlot): Result {
  const item = save.equip[slot];
  if (!item) return no(LABELS.common.empty);
  const other = slot === 'weapon1' ? save.equip.weapon2 : slot === 'weapon2' ? save.equip.weapon1 : undefined;
  if (isWeaponSlot(slot) && !other) return no('무기 하나는 들고 있어야 합니다');
  if (save.bag.length >= ECONOMY.bag) return no(LABELS.bag.full);
  delete save.equip[slot];
  save.bag.push(item);
  settleSets(save);
  return ok();
}
export function swapSet(save: SaveData): Result {
  if (!save.equip.weapon1 || !save.equip.weapon2) return no('다른 벌에 무기가 없습니다');
  save.activeSet = save.activeSet === 0 ? 1 : 0;
  return ok();
}

/* ───────────────────────── 3. 능력치 ───────────────────────── */

export type AttributeId = keyof SaveData['attributes'];
export function allocate(save: SaveData, attribute: AttributeId, amount: number): Result {
  const n = Math.min(Math.floor(amount), save.points);
  if (!(n > 0)) return no('남은 점수가 없습니다');
  save.points -= n;
  save.attributes[attribute] += n;
  return ok();
}
/** 요구치를 못 채우게 된 장비는 낀 채로 남고, 다시 채울 때까지 힘을 내지 않는다 */
export function respec(save: SaveData): Result {
  const { attributes } = save;
  const spent = attributes.strength + attributes.dexterity + attributes.vitality + attributes.spirit;
  if (spent <= 0) return no('되돌릴 점수가 없습니다');
  const cost = respecCost(save.level);
  if (save.gold < cost) return no(LABELS.altar.poor);
  save.gold -= cost;
  save.attributes = { strength: 0, dexterity: 0, vitality: 0, spirit: 0 };
  save.points += spent;
  return ok(fill(LABELS.character.points, { n: save.points }));
}

/* ───────────────────────── 4. 판매와 보관 ───────────────────────── */

export const itemPrice = (item: ItemInstance): number => sellPrice(item.ilvl, item.quality, itemSlot(item), item.sockets);
/** 팔기 전에 다시 물을 것인가. 박힌 것이 있으면 언제나 묻는다 */
export const needsConfirm = (item: ItemInstance): boolean => item.socketed.length > 0 || ECONOMY.sell.confirm.includes(item.quality);
export function sell(save: SaveData, uid: string): Result {
  const at = findItem(save, uid);
  if (!at) return no(NOT_FOUND);
  if (at.where === 'equip') return no('끼고 있는 장비는 팔 수 없습니다');
  if (at.item.locked) return no('잠긴 장비입니다');
  save[at.where].splice(at.index, 1);
  const gold = addGold(save, itemPrice(at.item));
  bump(save, 'itemsSold');
  return ok(fill(LABELS.merchant.sold, { gold }));
}
/** 한꺼번에 팔 것: 가방의 일반·매직. 잠근 것, 박힌 것, 키운 무기는 남긴다 */
export function junkItems(save: SaveData): { items: ItemInstance[]; gold: number } {
  const items = save.bag.filter((i) => ECONOMY.sell.junk.includes(i.quality) && !i.locked && i.socketed.length === 0 && !(weaponClassOf(i) !== undefined && i.level >= ECONOMY.sell.junkKeepsWeaponLevelFrom));
  return { items, gold: items.reduce((sum, i) => sum + itemPrice(i), 0) };
}
export function sellJunk(save: SaveData): Result {
  const { items, gold } = junkItems(save);
  if (items.length === 0) return no('팔 것이 없습니다');
  const gone = new Set(items.map((i) => i.uid));
  save.bag = save.bag.filter((i) => !gone.has(i.uid));
  const paid = addGold(save, gold);
  bump(save, 'itemsSold', items.length);
  return ok(fill(LABELS.merchant.sold, { gold: paid }));
}

function shift(save: SaveData, uid: string, from: 'bag' | 'stash', to: 'bag' | 'stash'): Result {
  const index = save[from].findIndex((i) => i.uid === uid);
  if (index < 0) return no(NOT_FOUND);
  if (save[to].length >= ECONOMY[to]) return no(LABELS.bag.full);
  save[to].push(...save[from].splice(index, 1));
  return ok();
}
export const moveToStash = (save: SaveData, uid: string): Result => shift(save, uid, 'bag', 'stash');
export const moveToBag = (save: SaveData, uid: string): Result => shift(save, uid, 'stash', 'bag');

export function toggleLock(save: SaveData, uid: string): Result {
  const item = findItem(save, uid)?.item;
  if (!item) return no(NOT_FOUND);
  if (item.locked) delete item.locked;
  else item.locked = true;
  return ok(item.locked ? LABELS.bag.lock : LABELS.bag.unlock);
}
export function markSeen(save: SaveData, uid: string): void {
  const item = findItem(save, uid)?.item;
  if (item) delete item.isNew;
}

/* ───────────────────────── 5. 소켓 ───────────────────────── */

const stockOf = (save: SaveData, id: string): Record<string, number> | null => (DB.runes.has(id) ? save.runes : DB.gems.has(id) ? save.gems : null);

/** 이것을 박으면 완성되는 룬워드. 화면은 먼저 묻는다 */
export function wouldForge(item: ItemInstance, id: string): RunewordDef | undefined {
  const cls = weaponClassOf(item);
  if (!cls || item.quality !== 'normal' || item.socketed.length + 1 !== item.sockets) return undefined;
  return runewordOf([...item.socketed, id], cls);
}
export function socketItem(save: SaveData, uid: string, id: string, rng: Rng = opRng(save)): ForgeResult {
  const at = findItem(save, uid);
  if (!at) return no(NOT_FOUND);
  const { item } = at;
  const def = socketable(id), stock = stockOf(save, id);
  if (!def || !stock) return no('박을 수 없는 것입니다');
  if (item.quality === 'runeword') return no('룬워드에는 더 박을 수 없습니다');
  if (item.socketed.length >= item.sockets) return no('빈 소켓이 없습니다');
  if ((stock[id] ?? 0) < 1) return no(`${socketableName(id)} 없음`);
  const forged = wouldForge(item, id);
  // 낄 수 없게 되는 일을 막는다. 룬워드는 만들어 두고 나중에 들 수 있다
  if (!forged && def.reqLevel > save.level) return no(fill(LABELS.bag.needLevel, { n: def.reqLevel }));
  if (forged) {
    if (item.locked) return no('잠긴 장비입니다');
    const place = forgePlace(save, at, forged);
    if ('reason' in place) return no(place.reason);
    addCount(stock, id, -1);
    return finishRuneword(save, at, forged, rng, place.toBag);
  }
  addCount(stock, id, -1);
  item.socketed.push(id);
  return ok();
}
/** 박힌 것을 모두 부수고 칸을 비운다 */
export function unsocketItem(save: SaveData, uid: string): Result {
  const at = findItem(save, uid);
  if (!at) return no(NOT_FOUND);
  const { item } = at;
  if (item.quality === 'runeword') return no(LABELS.altar.locked);
  if (item.socketed.length === 0) return no('박힌 것이 없습니다');
  const cost = unsocketCost(item.ilvl, item.socketed.length);
  if (save.gold < cost) return no(LABELS.altar.poor);
  save.gold -= cost;
  if (ECONOMY.socket.outReturns) for (const id of item.socketed) addCount(stockOf(save, id) ?? {}, id, 1);
  item.socketed = [];
  return ok();
}
/** 다음 칸의 값. 더 뚫을 수 없으면 null */
export const nextPunchCost = (item: ItemInstance): number | null => (item.sockets >= socketCap(item) ? null : punchCost(item.ilvl, item.sockets));
export function punchSocket(save: SaveData, uid: string): Result {
  const item = findItem(save, uid)?.item;
  if (!item) return no(NOT_FOUND);
  const cost = nextPunchCost(item);
  if (cost === null) return no(LABELS.altar.punchMax);
  if (save.gold < cost) return no(LABELS.altar.poor);
  save.gold -= cost;
  item.sockets++;
  bump(save, 'punches');
  return ok(fill(LABELS.item.sockets, { n: item.sockets }));
}

/* ───────────────────────── 6. 합성 ───────────────────────── */

export function combineRunes(save: SaveData, rune: string): Result {
  if (!DB.runes.has(rune)) return no('없는 룬입니다');
  const next = nextRune(rune);
  if (!next) return no(LABELS.altar.noMore);
  if ((save.runes[rune] ?? 0) < RUNE_COMBINE_COUNT) return no(LABELS.altar.few);
  const cost = runeCombineCost(getRune(rune).order);
  if (save.gold < cost) return no(LABELS.altar.poor);
  save.gold -= cost;
  addCount(save.runes, rune, -RUNE_COMBINE_COUNT);
  addCount(save.runes, next.id, 1);
  bump(save, 'runeCombines');
  return ok(`${next.name} 룬`);
}
export function combineGems(save: SaveData, gem: string): Result {
  if (!DB.gems.has(gem)) return no('없는 보석입니다');
  const next = nextGem(gem);
  if (!next) return no(LABELS.altar.noMore);
  if ((save.gems[gem] ?? 0) < GEM_COMBINE_COUNT) return no(LABELS.altar.few);
  const cost = gemCombineCost(getGem(gem).grade);
  if (save.gold < cost) return no(LABELS.altar.poor);
  save.gold -= cost;
  addCount(save.gems, gem, -GEM_COMBINE_COUNT);
  addCount(save.gems, next.id, 1);
  bump(save, 'gemCombines');
  return ok(next.name);
}

/* ───────────────────────── 7. 룬워드 ───────────────────────── */

/** 저장마다, 만들 때마다 다른 난수. 불러오기를 되풀이해도 결과가 같다 */
const opRng = (save: SaveData): Rng => createRng(hashString(`${save.created}:${save.name}:${save.uidSeq}`));

/** 남은 칸에 들어갈 룬. 재료로 쓸 수 없으면 까닭 */
function runewordPlan(item: ItemInstance, rw: RunewordDef): { need: readonly string[] } | { reason: string } {
  const cls = weaponClassOf(item);
  if (!cls || item.quality !== 'normal' || item.sockets !== rw.runes.length || !rw.classes.includes(cls)) return { reason: fill(LABELS.altar.needBase, { n: rw.runes.length, cls: cls ? WEAPON_CLASS_NAME[cls] : '무기' }) };
  // 앞에서부터 순서대로 박아 온 것은 이어서 채운다
  if (item.socketed.some((id, i) => rw.runes[i] !== id)) return { reason: '소켓에 다른 것이 박혀 있습니다' };
  return { need: rw.runes.slice(item.socketed.length) };
}
function missingRunes(save: SaveData, need: readonly string[]): string[] {
  const left: Record<string, number> = {};
  return need.filter((id) => {
    left[id] = (left[id] ?? save.runes[id] ?? 0) - 1;
    return left[id] < 0;
  });
}
export interface RunewordOption {
  id: string; name: string; ready: boolean; /** 모자란 룬의 이름(겹치면 여러 번) */ missing: string[]; runes: readonly string[]; reqLevel: number;
  /** 이 무기로는 만들 수 없는 까닭(베이스·소켓 수·박힌 순서). 있으면 화면은 이것만 보인다 */ blocked?: string;
}
/** 이 무기로 노릴 수 있는 조합. 만들 수 있는 것, 칸 수가 맞는 것, 덜 모자란 것 순 */
export function findRunewords(save: SaveData, item: ItemInstance): RunewordOption[] {
  const cls = weaponClassOf(item);
  if (!cls || item.quality !== 'normal') return [];
  const out = runewordsFor(cls).filter((rw) => rw.runes.length <= itemBase(item).sockets).map((rw) => {
    const plan = runewordPlan(item, rw);
    const missing = missingRunes(save, 'need' in plan ? plan.need : rw.runes).map(socketableName);
    const option: RunewordOption = { id: rw.id, name: rw.name, ready: missing.length === 0 && 'need' in plan, missing, runes: rw.runes, reqLevel: rw.reqLevel };
    if ('reason' in plan) option.blocked = plan.reason;
    return { option, fits: 'need' in plan };
  });
  out.sort((a, b) => Number(b.option.ready) - Number(a.option.ready) || Number(b.fits) - Number(a.fits) || a.option.missing.length - b.option.missing.length || a.option.reqLevel - b.option.reqLevel);
  return out.map((o) => o.option);
}
/**
 * 완성품을 놓을 곳. 든 무기로 조립했는데 새 룬워드의 요구를 채우지 못하면 낀 채로 두지 않고 가방으로 옮긴다.
 * 그 무기가 유일한 무기이거나 가방이 차 있으면 만들지 않는다(재료를 쓰기 전에 묻는다)
 */
function forgePlace(save: SaveData, at: ItemSpot, rw: RunewordDef): { toBag: string | null } | { reason: string } {
  if (at.where !== 'equip') return { toBag: null };
  const unmet = unmetReq({ ...at.item, runeword: rw.id, socketed: [...rw.runes] }, save);
  if (!unmet) return { toBag: null };
  const need = reqText(unmet);
  const other = at.slot === 'weapon1' ? save.equip.weapon2 : at.slot === 'weapon2' ? save.equip.weapon1 : undefined;
  if (!other) return { reason: `${need}: 하나뿐인 무기로는 조립할 수 없습니다` };
  if (save.bag.length >= ECONOMY.bag) return { reason: `${need}: ${LABELS.bag.full}` };
  return { toBag: need };
}
function finishRuneword(save: SaveData, at: ItemSpot, rw: RunewordDef, rng: Rng, toBag: string | null): ForgeResult {
  const made = createRuneword(rng, at.item, rw, nextUid(save));
  const crafted = fill(LABELS.altar.crafted, { name: rw.name });
  noteItem(save, made);
  bump(save, 'runewordsMade');
  if (toBag !== null && at.where === 'equip') {
    delete save.equip[at.slot];
    save.bag.push(made);
    settleSets(save);
    return { ok: true, message: `${crafted} (${toBag}, 가방에 넣었습니다)`, uid: made.uid };
  }
  putAt(save, at, made);
  return { ok: true, message: crafted, uid: made.uid };
}
/** 재료 무기를 없애고 그 자리에 새 무기를 놓는다(새 uid, 레벨 1) */
export function craftRuneword(save: SaveData, uid: string, runeword: string, rng: Rng = opRng(save)): ForgeResult {
  const at = findItem(save, uid);
  if (!at) return no(NOT_FOUND);
  const rw = DB.runewords.get(runeword);
  if (!rw) return no('없는 룬워드입니다');
  if (at.item.locked) return no('잠긴 장비입니다');
  const plan = runewordPlan(at.item, rw);
  if ('reason' in plan) return no(plan.reason);
  const missing = missingRunes(save, plan.need);
  if (missing.length > 0) return no(fill(LABELS.altar.missing, { runes: missing.map(socketableName).join(', ') }));
  const place = forgePlace(save, at, rw);
  if ('reason' in place) return no(place.reason);
  for (const id of plan.need) addCount(save.runes, id, -1);
  return finishRuneword(save, at, rw, rng, place.toBag);
}
/** 지금 만들 수 있는 조합이 하나라도 있는가(제단지기의 말) */
export const anyRunewordReady = (save: SaveData): boolean =>
  [...save.bag, ...save.stash, save.equip.weapon1, save.equip.weapon2].some((i) => i !== undefined && i.quality === 'normal' && i.sockets >= 2 && !i.locked && findRunewords(save, i).some((o) => o.ready));

/* ───────────────────────── 8. 물약과 벨트 ───────────────────────── */

/** 상인이 지금 파는 물약 */
export const shopPotions = (level: number): string[] => POTIONS.filter((p) => p.qlvl <= level + ECONOMY.potion.shopLevelAhead).map((p) => p.id);
/** 소지 상한까지만 산다 */
export function buyPotion(save: SaveData, id: string, count = 1): Result {
  const def = DB.potions.get(id);
  if (!def || def.qlvl > save.level + ECONOMY.potion.shopLevelAhead) return no('아직 팔지 않는 물약입니다');
  const n = Math.min(Math.floor(count), ECONOMY.potion.carry - (save.potions[id] ?? 0));
  if (!(n > 0)) return no(fill(LABELS.merchant.carryMax, { n: ECONOMY.potion.carry }));
  const cost = def.price * n;
  if (save.gold < cost) return no(LABELS.altar.poor);
  save.gold -= cost;
  addCount(save.potions, id, n);
  return ok(fill(LABELS.merchant.bought, { name: def.name, n }));
}
/** 벨트 한 칸에 놓을 물약을 정한다. null이면 비운다 */
export function setBelt(save: SaveData, slot: number, potion: string | null): Result {
  if (!Number.isInteger(slot) || slot < 0 || slot >= ECONOMY.potion.beltSlots) return no('없는 칸입니다');
  if (potion !== null && !DB.potions.has(potion)) return no('없는 물약입니다');
  while (save.belt.length < ECONOMY.potion.beltSlots) save.belt.push(null);
  save.belt[slot] = potion;
  return ok();
}
/** 이름을 넣은 판매 확인 문구 */
export const sellAskText = (item: ItemInstance): string => (item.socketed.length > 0 ? LABELS.bag.sellSocketAsk : fill(LABELS.bag.sellAsk, { name: itemName(item), gold: itemPrice(item) }));
