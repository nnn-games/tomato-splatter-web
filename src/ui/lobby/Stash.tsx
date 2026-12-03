// 보관함 창: 가방과 보관함을 나란히. 누르면 맞은편으로 옮기고, 끌어서 놓아도 옮긴다. 고른 것은 아래에서 자세히 본다.
import { useSignal } from '@preact/signals';
import type { ItemInstance } from '@/core/contracts';
import { ECONOMY, LABELS } from '@/data';
import { Button, Gold, Panel } from '../components';
import { useActions, useStore } from '../context';
import { fill } from '../format';
import { useSave } from '../hooks';
import { BagView, DetailHost, ItemDetail, useReport } from './items';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.stash;

export function StashPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), report = useReport(), save = useSave(), picked = useSignal<string | null>(null);
  if (!save) return null;
  const lobby = store.screen.value === 'lobby';
  const item = [...save.bag, ...save.stash].find((i) => i.uid === picked.value) ?? null;
  const inStash = (it: ItemInstance): boolean => save.stash.some((s) => s.uid === it.uid);
  const move = (it: ItemInstance): void => {
    report(inStash(it) ? actions.fromStash(it.uid) : actions.toStash(it.uid), null);
    if (picked.value === it.uid) picked.value = null;
  };
  const drop = (target: string, it: ItemInstance): void => {
    if ((target === 'stash' && !inStash(it)) || (target === 'bag' && inStash(it))) move(it);
  };
  const pick = (it: ItemInstance): void => {
    picked.value = it.uid;
    if (it.isNew) actions.seen(it.uid);
  };
  const keysBag = { press: LABELS.common.ok, second: LABELS.bag.toStash, third: LABELS.bag.lock };
  const keysStash = { press: LABELS.common.ok, second: LABELS.bag.fromStash, third: LABELS.bag.lock };
  return (
    <Panel title={LABELS.bag.stash} icon="icon/loot/chest" size="xl" onClose={onClose} scroll={false} class="lb-panel lb-stash" aside={<Gold amount={save.gold} />}>
      <div class="lb-stash-grid">
        <section class="lb-stash-col" aria-label={fill(T.bag, { a: save.bag.length, b: ECONOMY.bag })}>
          <h3 class="lb-col-head">{LABELS.bag.heading}</h3>
          <BagView id="bag" items={save.bag} capacity={ECONOMY.bag} label={LABELS.bag.heading} selected={picked.value} onPick={pick} onSecondary={move} onTertiary={(it) => actions.toggleLock(it.uid)} keys={keysBag}
            onDrop={drop} accept={(_, from) => from === 'stash'} />
        </section>
        <section class="lb-stash-col" aria-label={fill(T.stash, { a: save.stash.length, b: ECONOMY.stash })}>
          <h3 class="lb-col-head">{LABELS.bag.stash}</h3>
          <BagView id="stash" items={save.stash} capacity={ECONOMY.stash} label={LABELS.bag.stash} selected={picked.value} onPick={pick} onSecondary={move} onTertiary={(it) => actions.toggleLock(it.uid)} keys={keysStash}
            onDrop={drop} accept={(_, from) => from === 'bag'} />
        </section>
        <section class="lb-stash-detail" aria-live="polite">
          <DetailHost open={item !== null} onClose={() => { picked.value = null; }}><ItemDetail item={item} worn={null} lobby={lobby} hint={T.toStash}
            extra={item && <Button icon={inStash(item) ? 'ui/icon/bag' : 'icon/loot/chest'} disabled={!lobby ? LOBBY_TEXT.character.lobbyOnly : false} onClick={() => move(item)}>{inStash(item) ? LABELS.bag.fromStash : LABELS.bag.toStash}</Button>} /></DetailHost>
        </section>
      </div>
    </Panel>
  );
}
