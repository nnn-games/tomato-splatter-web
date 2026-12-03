// 장비 창들이 함께 쓰는 조각: 가방 보기(격자·목록·정리·거르기), 장비 인형과 두 무기 벌, 고른 장비의 자세한 판.
import { signal, type Signal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { Result } from '@/app/contract';
import type { EquipSlot, ItemInstance, SaveData } from '@/core/contracts';
import { EQUIP_SLOT_NAME, LABELS, QUALITY_NAME, SLOT_NAME, WEAPON_CLASS_NAME } from '@/data';
import { Button, DeltaList, EquipSlotView, Grid, Icon, ItemIcon, ItemSlot, ItemTip, Modal, Portrait, rivalOf, Select, Tabs, TipKeys, Tooltip } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtInt, qualityVar } from '../format';
import { useMetrics, useRoving } from '../hooks';
import { DragSource, DropZone } from './drag';
import { baseOf, filterItems, isTwoHanded, isWeapon, itemPrice, needsSellConfirm, slotProgress, sortItems, weaponMaxLevel, weaponProgress, type BagFilter, type BagSort } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.bag;

/* ───────────────────────── 결과 알림 ───────────────────────── */

/** 안 되면 까닭을, 되면 주어진 글(또는 결과 글)을 알린다 */
export function useReport(): (r: Result, okText?: string | null) => boolean {
  const actions = useActions();
  return (r, okText) => {
    if (!r.ok) actions.say(r.reason, 'bad');
    else if (okText !== null && (okText ?? r.message)) actions.say(okText ?? r.message ?? '', 'good');
    return r.ok;
  };
}

/** 팔기: 귀한 것과 박힌 것이 있는 것은 한 번 묻는다 */
export function useSell(): (item: ItemInstance) => void {
  const actions = useActions(), q = useQueries(), report = useReport();
  return (item) => {
    const go = (): void => void report(actions.sell(item.uid));
    if (!needsSellConfirm(item)) { go(); return; }
    const text = item.socketed.length > 0 ? LABELS.bag.sellSocketAsk : fill(LABELS.bag.sellAsk, { name: q.itemView(item).name, gold: fmtInt(itemPrice(item)) });
    actions.confirm(text, go, LABELS.bag.sell, LABELS.common.cancel);
  };
}

/* ───────────────────────── 끼울 자리 ───────────────────────── */

/** 이 장비가 들어갈 수 있는 칸 */
export function slotsFor(item: ItemInstance): EquipSlot[] {
  const slot = baseOf(item)?.slot;
  switch (slot) {
    case 'weapon': return ['weapon1', 'weapon2'];
    case 'shield': return ['shield1', 'shield2'];
    case 'ring': return ['ring1', 'ring2'];
    case undefined: return [];
    default: return [slot];
  }
}
/** 지금 든 벌의 칸(무기·방패), 아니면 첫 칸 */
export function activeSlotFor(save: SaveData, item: ItemInstance): EquipSlot | null {
  const slots = slotsFor(item);
  if (slots.length === 0) return null;
  const slot = baseOf(item)?.slot;
  if (slot === 'weapon') return save.activeSet === 0 ? 'weapon1' : 'weapon2';
  if (slot === 'shield') return save.activeSet === 0 ? 'shield1' : 'shield2';
  if (slot === 'ring') return save.equip.ring1 && !save.equip.ring2 ? 'ring2' : 'ring1';
  return slots[0];
}
export const wornSlotOf = (save: SaveData, uid: string): EquipSlot | null => (Object.entries(save.equip).find(([, it]) => it?.uid === uid)?.[0] as EquipSlot | undefined) ?? null;

/* ───────────────────────── 가방 보기 ───────────────────────── */

interface BagPrefs { sort: Signal<BagSort>; filter: Signal<BagFilter>; view: Signal<'grid' | 'list'> }
const PREFS = new Map<string, BagPrefs>();
/** 창을 닫았다 열어도 정리 방식이 남는다(이번 접속 동안) */
function prefsOf(key: string): BagPrefs {
  let p = PREFS.get(key);
  if (!p) {
    p = { sort: signal<BagSort>('recent'), filter: signal<BagFilter>('all'), view: signal<'grid' | 'list'>('grid') };
    PREFS.set(key, p);
  }
  return p;
}
const NO_TIP = (): null => null;
const FILTERS: readonly BagFilter[] = ['all', 'weapon', 'armor', 'jewelry', 'new', 'usable'];
const SORTS: readonly BagSort[] = ['recent', 'quality', 'slot', 'level', 'price'];

export interface BagViewProps {
  /** 끌어 놓기 자리 이름이자 정리 방식을 기억하는 열쇠 */
  id: 'bag' | 'stash' | 'sell' | 'altar';
  items: readonly ItemInstance[];
  capacity: number;
  label: string;
  selected?: string | null;
  onPick: (item: ItemInstance) => void;
  onSecondary?: (item: ItemInstance) => void;
  onTertiary?: (item: ItemInstance) => void;
  /** 툴팁 아래 조작 안내 */
  keys?: { press?: string; second?: string; third?: string };
  onDrop?: (target: string, item: ItemInstance) => void;
  /** 이 자리에 놓을 수 있는가(다른 자리에서 끌어 온 것) */
  accept?: (item: ItemInstance, from: string) => boolean;
  /** 흐리게 보일 것(고를 수 없는 것) */
  dim?: (item: ItemInstance) => boolean;
  tools?: ComponentChildren;
  /** 빈 칸까지 채워 그린다 */
  fill?: boolean;
  compare?: boolean;
  target?: string;
}
export function BagView(p: BagViewProps) {
  const store = useStore(), q = useQueries(), actions = useActions(), save = store.save.value, prefs = prefsOf(p.id);
  void store.rev.value;
  if (!save) return null;
  const canUse = (it: ItemInstance): boolean => q.itemView(it).canUse;
  const shown = sortItems(filterItems(p.items, prefs.filter.value, canUse), prefs.sort.value);
  const fresh = p.items.filter((i) => i.isNew).length;
  const keys = p.keys && <TipKeys {...p.keys} />;
  const view = prefs.view.value;
  const empty = p.fill && prefs.filter.value === 'all' ? Math.max(0, p.capacity - p.items.length) : 0;
  // 고른 칸은 옆(폰은 아래 창)의 자세한 판이 같은 내용과 비교를 보이므로 가리켜도 툴팁을 띄우지 않는다(겹침 방지)
  const slot = (it: ItemInstance) => (
    <ItemSlot item={it} selected={p.selected === it.uid} tip={p.selected === it.uid ? NO_TIP : undefined} dim={p.dim?.(it)} unusable={!canUse(it)} progress={slotProgress(it)} against={p.compare ? rivalOf(save, it) : undefined}
      deltas={p.compare ? () => q.compare(it) : undefined} foot={keys} onPress={() => p.onPick(it)}
      onSecondary={p.onSecondary && (() => p.onSecondary?.(it))} onTertiary={p.onTertiary && (() => p.onTertiary?.(it))} />
  );
  const wrap = (it: ItemInstance, child: ComponentChildren) => (
    <DragSource key={it.uid} item={it} from={p.id} onDrop={(t, item) => p.onDrop?.(t, item)} disabled={!p.onDrop} onTouch={() => { if (it.isNew) actions.seen(it.uid); }}>{child}</DragSource>
  );
  return (
    <div class="lb-bag" data-target={p.target}>
      <div class="lb-bag-tools">
        <Tabs small label={LOBBY_TEXT.bag.filters.all} value={prefs.filter.value} onChange={(v) => { prefs.filter.value = v; }}
          tabs={FILTERS.map((f) => ({ id: f, label: T.filters[f], dot: f === 'new' && fresh > 0, count: f === 'new' && fresh > 0 ? fresh : undefined }))} />
        <div class="lb-bag-tools-r">
          <Select label={T.sortBy} value={prefs.sort.value} options={SORTS.map((s) => ({ value: s, label: T.sorts[s] }))} onChange={(v) => { prefs.sort.value = v; }} />
          <Button size="sm" kind="ghost" icon={view === 'grid' ? 'ui/icon/sort' : 'ui/icon/bag'} label={view === 'grid' ? T.list : T.grid} pressed={view === 'list'} onClick={() => { prefs.view.value = view === 'grid' ? 'list' : 'grid'; }} />
          {fresh > 0 && <Button size="sm" kind="ghost" icon="ui/icon/check" label={T.seenAll} onClick={() => { for (const it of p.items) if (it.isNew) actions.seen(it.uid); }} />}
          {p.tools}
          <span class={cx('lb-count ts-num', p.items.length >= p.capacity && 'ts-bad')}>{fill(LABELS.bag.count, { n: p.items.length, max: p.capacity })}</span>
        </div>
      </div>
      <DropZone id={p.id} accept={p.accept} label={p.label} class="lb-bag-body">
        {shown.length === 0 && empty === 0 ? (
          <p class="ts-empty">{p.items.length === 0 ? (p.id === 'stash' ? LOBBY_TEXT.stash.empty : T.none) : T.noneFiltered}</p>
        ) : view === 'grid' ? (
          <Grid label={p.label} item=".ts-slot" class="lb-bag-grid">
            {shown.map((it) => wrap(it, slot(it)))}
            {Array.from({ length: empty }, (_, i) => <ItemSlot key={`e${i}`} disabled />)}
          </Grid>
        ) : (
          <ItemRows items={shown} selected={p.selected} label={p.label} onPick={p.onPick} onSecondary={p.onSecondary} wrap={wrap} />
        )}
      </DropZone>
    </div>
  );
}

/** 목록 보기 한 줄: 그림·이름·부위·레벨·값 */
function ItemRows({ items, selected, label, onPick, onSecondary, wrap }: { items: ItemInstance[]; selected?: string | null; label: string; onPick: (i: ItemInstance) => void; onSecondary?: (i: ItemInstance) => void; wrap: (it: ItemInstance, child: ComponentChildren) => ComponentChildren }) {
  const q = useQueries(), ref = useRef<HTMLDivElement>(null);
  useRoving(ref, '.lb-row');
  return (
    <div ref={ref} class="lb-rows" role="listbox" aria-label={label}>
      {items.map((it) => {
        const v = q.itemView(it), base = baseOf(it);
        return wrap(it, (
          <Tooltip tip={selected === it.uid ? NO_TIP : () => ({ bare: true, body: () => <ItemTip item={it} view={v} /> })}>
            <button type="button" role="option" class={cx('lb-row', !v.canUse && 'lb-row-bad')} aria-selected={selected === it.uid} onClick={() => onPick(it)}
              onContextMenu={(e) => { if (onSecondary) { e.preventDefault(); onSecondary(it); } }}>
              <span class={cx('lb-row-icon', `ts-slotbg-${it.quality}`)}><ItemIcon item={it} scale={1} /></span>
              <span class="lb-row-name" style={{ color: qualityVar(it.quality) }}>{v.name}{it.isNew && <Icon id="ui/icon/newdot" label={LABELS.common.new} />}{it.locked && <Icon id="ui/lock/closed" label={LABELS.common.locked} />}</span>
              <span class="lb-row-sub ts-text-sm">{base?.weaponClass ? WEAPON_CLASS_NAME[base.weaponClass] : base ? SLOT_NAME[base.slot] : ''} · {QUALITY_NAME[it.quality]}</span>
              <span class="lb-row-lv ts-num">{isWeapon(it) ? `${it.level}/${weaponMaxLevel(it)}` : `${LABELS.common.level} ${it.ilvl}`}</span>
              <span class="lb-row-gold ts-num ts-goldtext">{fmtInt(itemPrice(it))}</span>
            </button>
          </Tooltip>
        ));
      })}
    </div>
  );
}

/* ───────────────────────── 장비 인형 ───────────────────────── */

const BODY: readonly EquipSlot[] = ['helm', 'amulet', 'armor', 'gloves', 'belt', 'boots', 'ring1', 'ring2'];
export interface DollProps {
  save: SaveData;
  selected?: string | null;
  onPick: (slot: EquipSlot, item: ItemInstance | undefined) => void;
  onSecondary?: (slot: EquipSlot, item: ItemInstance) => void;
  onDrop?: (target: string, item: ItemInstance) => void;
  keys?: { press?: string; second?: string; third?: string };
}
/** 몸에 낀 것과 무기 두 벌 */
export function EquipDoll({ save, selected, onPick, onSecondary, onDrop, keys }: DollProps) {
  const actions = useActions(), ref = useRef<HTMLDivElement>(null);
  useRoving(ref, '.ts-slot');
  const foot = keys && <TipKeys {...keys} />;
  const accepts = (slot: EquipSlot) => (item: ItemInstance): boolean => slotsFor(item).includes(slot);
  const cell = (slot: EquipSlot, extra?: { lock?: boolean; size?: 'md' | 'lg' }) => {
    const item = save.equip[slot];
    const view = (
      <EquipSlotView slot={slot} item={item} size={extra?.size} locked={extra?.lock} selected={!!item && selected === item.uid} progress={item ? slotProgress(item) : undefined} foot={item ? foot : undefined}
        onPress={() => onPick(slot, item)} onSecondary={item && onSecondary ? () => onSecondary(slot, item) : undefined} />
    );
    return (
      <DropZone key={slot} id={`equip:${slot}`} accept={accepts(slot)} label={EQUIP_SLOT_NAME[slot]} class={`lb-doll-${slot}`}>
        {item && onDrop ? <DragSource item={item} from={`equip:${slot}`} onDrop={onDrop}>{view}</DragSource> : view}
      </DropZone>
    );
  };
  const setRow = (set: 0 | 1) => {
    const w = set === 0 ? 'weapon1' : 'weapon2', s = set === 0 ? 'shield1' : 'shield2', weapon = save.equip[w], two = weapon !== undefined && isTwoHanded(weapon), on = save.activeSet === set;
    return (
      <div class={cx('lb-set', on && 'lb-set-on')}>
        <button type="button" class="lb-set-label" aria-pressed={on} onClick={() => { if (!on) actions.swapSet(); }}>
          <span>{set === 0 ? LABELS.bag.set1 : LABELS.bag.set2}</span>
          {on ? <small class="ts-goldtext">{T.active}</small> : <small>{fill(T.swapTo, { n: set + 1 })}</small>}
        </button>
        {cell(w, { size: 'lg' })}
        {two ? <span class="lb-two"><Icon id="ui/lock/closed" /><small>{LOBBY_TEXT.create.hands[2]}</small></span> : cell(s)}
        {weapon && (
          <div class="lb-set-xp">
            <span class="ts-text-sm">{fill(LABELS.item.weaponLevel, { a: weapon.level, b: weaponMaxLevel(weapon) })}</span>
            <div class="lb-thin"><i style={{ width: `${weaponProgress(weapon) * 100}%` }} /></div>
          </div>
        )}
      </div>
    );
  };
  return (
    <div ref={ref} class="lb-doll">
      <div class="lb-doll-body">
        <div class="lb-doll-face"><Portrait look={save.look} level={save.level} scale={2} label={save.name} /></div>
        {BODY.map((s) => cell(s))}
      </div>
      <div class="lb-doll-sets">{setRow(0)}{setRow(1)}</div>
    </div>
  );
}

/* ───────────────────────── 자세한 판 ───────────────────────── */

/** 휴대폰에서는 옆자리가 없으므로 고른 장비를 아래에서 올라오는 창으로 보인다 */
export function DetailHost({ open, onClose, children }: { open: boolean; onClose: () => void; children: ComponentChildren }) {
  const m = useMetrics();
  if (m.form !== 'phone') return <>{children}</>;
  if (!open) return null;
  return <Modal title={T.detail} icon="ui/icon/bag" size="md" onClose={onClose} class="lb-sheet-modal">{children}</Modal>;
}

export interface DetailProps {
  item: ItemInstance | null;
  /** 낀 칸. 가방이면 null */
  worn: EquipSlot | null;
  /** 판 밖(로비)인가. 팔기·보관은 로비에서만 */
  lobby: boolean;
  extra?: ComponentChildren;
  hint?: string;
}
/** 고른 장비의 툴팁 전체와 할 수 있는 일 */
export function ItemDetail({ item, worn, lobby, extra, hint }: DetailProps) {
  const store = useStore(), actions = useActions(), q = useQueries(), report = useReport(), sellItem = useSell(), save = store.save.value;
  if (!save || !item) return <div class="lb-detail lb-detail-empty"><Icon id="ui/icon/bag" scale={2} dim /><p class="ts-dimtext">{hint ?? T.select}</p></div>;
  const view = q.itemView(item), rival = worn ? null : rivalOf(save, item), deltas = worn ? [] : q.compare(item), base = baseOf(item);
  const sell = (): void => sellItem(item);
  const sellWhy = !lobby ? T.inRun : worn ? T.wornSell : item.locked ? T.lockedSell : false;
  const other: EquipSlot | null = base?.slot === 'weapon' ? (save.activeSet === 0 ? 'weapon2' : 'weapon1') : base?.slot === 'shield' ? (save.activeSet === 0 ? 'shield2' : 'shield1') : base?.slot === 'ring' ? (activeSlotFor(save, item) === 'ring1' ? 'ring2' : 'ring1') : null;
  return (
    <div class="lb-detail">
      <div class="lb-detail-cards">
        <ItemTip item={item} view={view} tag={worn ? `${T.equipped} · ${EQUIP_SLOT_NAME[worn]}` : undefined} />
        {rival && <ItemTip item={rival} tag={LABELS.bag.compare} />}
      </div>
      {!worn && deltas.length > 0 && <DeltaList deltas={deltas} />}
      <div class="lb-detail-acts">
        {worn ? (
          <Button kind="primary" icon="ui/icon/down" onClick={() => report(actions.unequip(worn), null)}>{LABELS.bag.unequip}</Button>
        ) : slotsFor(item).length > 0 && (
          <>
            <Button kind="primary" icon="ui/icon/up" disabled={view.canUse ? false : (view.whyNot ?? true)} onClick={() => report(actions.equip(item.uid), null)}>{LABELS.bag.equip}</Button>
            {other && <Button disabled={view.canUse ? false : (view.whyNot ?? true)} onClick={() => report(actions.equip(item.uid, other), null)}>{base?.slot === 'ring' ? EQUIP_SLOT_NAME[other] : fill(T.equipTo, { set: other.endsWith('1') ? LABELS.bag.set1 : LABELS.bag.set2 })}</Button>}
          </>
        )}
        <Button icon={item.locked ? 'ui/lock/open' : 'ui/lock/closed'} hotkey="KeyL" pressed={item.locked === true} onClick={() => actions.toggleLock(item.uid)}>{item.locked ? LABELS.bag.unlock : LABELS.bag.lock}</Button>
        {!worn && <Button kind="danger" icon="ui/icon/coin" disabled={sellWhy} onClick={sell}>{`${LABELS.bag.sell} ${fmtInt(itemPrice(item))}`}</Button>}
        {extra}
      </div>
    </div>
  );
}
