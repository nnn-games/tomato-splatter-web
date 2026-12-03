// 소지품 창: 장비 인형과 두 무기 벌, 가방(격자·목록, 정리·거르기·새것·잠금), 고른 장비의 비교, 한꺼번에 팔기. 끌어 놓기와 누르기·패드를 함께 받는다.
import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { EquipSlot, ItemInstance } from '@/core/contracts';
import { ECONOMY, LABELS } from '@/data';
import { Button, Gold, Panel } from '../components';
import { useActions, useStore } from '../context';
import { fill, fmtInt } from '../format';
import { useMetrics, useSave } from '../hooks';
import { DropZone } from './drag';
import { activeSlotFor, BagView, DetailHost, EquipDoll, ItemDetail, slotsFor, useReport, useSell, wornSlotOf } from './items';
import { junkOf } from './model';
import { keyClass } from './keys';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.bag;

export function InventoryPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), report = useReport(), sell = useSell(), save = useSave(), picked = useSignal<string | null>(null), m = useMetrics(), bagRef = useRef<HTMLElement>(null);
  // 폰에서 안내(새 무기 껴 보기)를 따라 연 가방은 인형 아래의 가방 칸부터 보인다
  const guided = store.tutorial.value !== null && !store.tutorial.value.done;
  useEffect(() => {
    if (m.form === 'phone' && guided) bagRef.current?.scrollIntoView({ block: 'start', inline: 'start' });
  }, []);
  if (!save) return null;
  const lobby = store.screen.value === 'lobby';
  const all = [...save.bag, ...Object.values(save.equip).filter((i): i is ItemInstance => i !== undefined)];
  const item = all.find((i) => i.uid === picked.value) ?? null;
  const worn = item ? wornSlotOf(save, item.uid) : null;
  const pick = (it: ItemInstance): void => {
    picked.value = it.uid;
    if (it.isNew) actions.seen(it.uid);
  };
  const quickEquip = (it: ItemInstance): void => {
    const slot = activeSlotFor(save, it);
    if (slot) report(actions.equip(it.uid, slot), null);
  };
  const sellOne = (it: ItemInstance): void => {
    if (!lobby) actions.say(T.inRun, 'bad');
    else sell(it);
  };
  // 끌어서 놓은 자리에 따라: 장비 칸이면 끼기, 가방이면 빼기, 팔기 자리면 팔기
  const drop = (target: string, it: ItemInstance): void => {
    if (target.startsWith('equip:')) {
      const slot = target.slice(6) as EquipSlot;
      if (slotsFor(it).includes(slot)) report(actions.equip(it.uid, slot), null);
      return;
    }
    const from = wornSlotOf(save, it.uid);
    if (target === 'bag' && from) report(actions.unequip(from), null);
    else if (target === 'sell') sellOne(it);
  };
  const junk = junkOf(save.bag);
  const sellJunk = (): void => {
    if (junk.items.length === 0) { actions.say(T.junkNone, 'info'); return; }
    actions.confirm(fill(LABELS.bag.sellJunkAsk, { n: junk.items.length, gold: fmtInt(junk.gold) }), () => void report(actions.sellJunk()), LABELS.bag.sell, LABELS.common.cancel);
  };
  return (
    <Panel title={LABELS.bag.heading} icon="ui/icon/bag" size="xl" onClose={onClose} scroll={false} class="lb-panel lb-inv" target="ui:inventory"
      aside={<Gold amount={save.gold} />}
      footer={<>
        <Button kind="danger" icon="ui/icon/coin" disabled={!lobby ? T.inRun : junk.items.length === 0 ? T.junkNone : false} onClick={sellJunk}>{`${LABELS.bag.sellJunk} (${junk.items.length})`}</Button>
        {lobby && <DropZone id="sell" accept={(it, from) => !from.startsWith('equip:') && !it.locked} label={LABELS.bag.sell} class="lb-sellzone"><span>{T.dropHere} · {LABELS.bag.sell}</span></DropZone>}
        <Button onClick={() => actions.swapSet()} icon="ui/icon/refresh" action="swap" class={keyClass(store.device.value, 'swap', true)}>{LOBBY_TEXT.hud.swap}</Button>
      </>}>
      <div class="lb-inv-grid">
        <section class="lb-inv-doll" aria-label={T.slots}>
          <EquipDoll save={save} selected={picked.value} onDrop={drop} keys={{ press: LABELS.common.ok, second: LABELS.bag.unequip }}
            onPick={(_, it) => { if (it) pick(it); }} onSecondary={(slot) => report(actions.unequip(slot), null)} />
        </section>
        <section ref={bagRef} class="lb-inv-bag" aria-label={T.bagSlots}>
          <BagView id="bag" items={save.bag} capacity={ECONOMY.bag} label={LABELS.bag.heading} selected={picked.value} fill compare onPick={pick} onDrop={drop}
            onSecondary={quickEquip} onTertiary={(it) => actions.toggleLock(it.uid)} keys={{ press: LABELS.common.ok, second: LABELS.bag.equip, third: LABELS.bag.lock }}
            accept={(_, from) => from.startsWith('equip:')} />
        </section>
        <section class="lb-inv-detail" aria-live="polite">
          <DetailHost open={item !== null} onClose={() => { picked.value = null; }}><ItemDetail item={item} worn={worn} lobby={lobby} hint={T.drag} /></DetailHost>
        </section>
      </div>
    </Panel>
  );
}
