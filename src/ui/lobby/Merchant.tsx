// 상인 두엄 아재: 물약 사기(1·5·10병), 장비 팔기(하나·한꺼번에), 벨트 네 칸에 놓을 물약 고르기.
import { useSignal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import type { ItemInstance } from '@/core/contracts';
import { DB, ECONOMY, LABELS } from '@/data';
import { Button, Gold, Icon, Panel, Section, Select, Tabs, Tooltip } from '../components';
import { useActions, useStore } from '../context';
import { cx, fill, fmtInt, fmtPct } from '../format';
import { useRoving, useSave } from '../hooks';
import { BagView, DetailHost, ItemDetail, useReport, useSell } from './items';
import { junkOf, shopRows, type ShopRow } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.merchant;
type Tab = 'buy' | 'sell';

export function MerchantPanel({ onClose }: { onClose: () => void }) {
  const save = useSave(), tab = useSignal<Tab>('buy');
  if (!save) return null;
  return (
    <Panel title={LABELS.merchant.heading} icon="ui/icon/coin" size="xl" onClose={onClose} scroll={false} class="lb-panel lb-shop" aside={<Gold amount={save.gold} />} bodyId="lb-shop"
      tabs={<Tabs label={LABELS.merchant.heading} value={tab.value} onChange={(v) => { tab.value = v; }} panelId="lb-shop" tabs={[{ id: 'buy', label: LABELS.merchant.buy, icon: 'icon/potion/P_LIFE_1' }, { id: 'sell', label: LABELS.merchant.sell, icon: 'ui/icon/coin', count: save.bag.length }]} />}>
      {tab.value === 'buy' ? <BuyTab /> : <SellTab />}
    </Panel>
  );
}

function BuyTab() {
  const actions = useActions(), report = useReport(), save = useSave(), lobby = useStore().screen.value === 'lobby', ref = useRef<HTMLDivElement>(null);
  useRoving(ref, '.lb-buy-btn');
  if (!save) return null;
  const rows = shopRows(save);
  const lifeLike = rows.filter((r) => r.open);
  const nextLocked = rows.filter((r) => !r.open).sort((a, b) => a.level - b.level)[0];
  const beltOptions = [{ value: '', label: T.beltNone }, ...lifeLike.concat(rows.filter((r) => !r.open && r.have > 0)).map((r) => ({ value: r.id, label: `${r.name} (${r.have})`, icon: `icon/potion/${r.id}` }))];
  const buy = (r: ShopRow, n: number): void => void report(actions.buyPotion(r.id, n));
  const heal = (r: ShopRow): string => (r.over > 0 ? fill(T.heal, { over: r.over, pct: fmtPct(r.pct, 0) }) : fill(T.instant, { pct: fmtPct(r.pct, 0) }));
  return (
    <div class="lb-buy">
      <Section heading={LABELS.merchant.buy} class="lb-buy-list">
        <div ref={ref} class="ts-col">
          {rows.filter((r) => r.open || r.have > 0).map((r) => {
            const room = ECONOMY.potion.carry - r.have;
            return (
              <div key={r.id} class={cx('lb-buy-row', !r.open && 'lb-buy-off')}>
                <Tooltip tip={() => ({ body: () => <><p class="ts-goldtext">{r.name}</p><p class="ts-text-sm">{T.kinds[r.kind]} · {heal(r)}</p></> })}>
                  <span class="lb-buy-icon" tabIndex={0}><Icon id={`icon/potion/${r.id}`} scale={2} label={r.name} /></span>
                </Tooltip>
                <span class="ts-col ts-grow">
                  <span>{r.name}</span>
                  <small>{T.kinds[r.kind]} · {heal(r)} · {fill(T.have, { n: r.have, max: ECONOMY.potion.carry })}</small>
                </span>
                <span class="ts-num ts-goldtext lb-buy-price">{fmtInt(r.price)}</span>
                {ECONOMY.potion.bulk.map((n) => {
                  const k = Math.min(n, room), why = !lobby ? LOBBY_TEXT.character.lobbyOnly : !r.open ? fill(T.locked, { n: r.level }) : room <= 0 ? fill(LABELS.merchant.carryMax, { n: ECONOMY.potion.carry }) : r.price * k > save.gold ? LABELS.altar.poor : false;
                  return <Button key={n} size="sm" class="lb-buy-btn" disabled={why} label={`${r.name} ${fill(T.buyN, { n })}`} onClick={() => buy(r, k)}>{fill(T.buyN, { n })}</Button>;
                })}
              </div>
            );
          })}
        </div>
        {nextLocked && <p class="ts-text-sm ts-dimtext lb-buy-next">{fill(LABELS.merchant.next, { level: nextLocked.level })}</p>}
      </Section>
      <Section heading={T.belt} class="lb-belt" aside={<small>{fill(LABELS.merchant.beltHint, { n: ECONOMY.potion.slotStack })}</small>}>
        <div class="lb-belt-slots">
          {Array.from({ length: ECONOMY.potion.beltSlots }, (_, i) => {
            const id = save.belt[i] ?? null, def = id ? DB.potions.get(id) : undefined;
            return (
              <div key={i} class="lb-belt-slot">
                <span class={cx('lb-belt-icon', !def && 'lb-belt-empty')}>{def ? <Icon id={`icon/potion/${def.id}`} scale="slot" label={def.name} /> : <Icon id="ui/icon/minus" />}</span>
                <small>{fill(T.beltSlot, { n: i + 1 })}</small>
                <Select label={fill(T.beltSlot, { n: i + 1 })} value={id ?? ''} options={beltOptions} onChange={(v) => void report(actions.usePotionSlot(i, v === '' ? null : v), null)} disabled={!lobby} />
                {def && <small class={cx('ts-num', (save.potions[def.id] ?? 0) === 0 && 'ts-bad')}>{fill(T.have, { n: save.potions[def.id] ?? 0, max: ECONOMY.potion.carry })}</small>}
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
}

function SellTab() {
  const actions = useActions(), report = useReport(), sell = useSell(), save = useSave(), picked = useSignal<string | null>(null), store = useStore(), lobby = store.screen.value === 'lobby';
  if (!save) return null;
  const item = save.bag.find((i) => i.uid === picked.value) ?? null;
  const junk = junkOf(save.bag);
  const sellJunk = (): void => {
    actions.confirm(fill(LABELS.bag.sellJunkAsk, { n: junk.items.length, gold: fmtInt(junk.gold) }), () => void report(actions.sellJunk()), LABELS.bag.sell, LABELS.common.cancel);
  };
  const quick = (it: ItemInstance): void => {
    if (it.locked) actions.say(LOBBY_TEXT.bag.lockedSell, 'bad');
    else sell(it);
  };
  return (
    <div class="lb-sell">
      <section class="lb-sell-bag">
        {/* 칸을 누르면 고르기만 한다. 파는 길(상세의 팔기 단추·오른쪽 클릭·패드 X)을 장치에 맞게 알린다 */}
        <p class="ts-text-sm ts-dimtext lb-sell-hint">{T.sellHint[store.device.value]}</p>
        <BagView id="sell" items={save.bag} capacity={ECONOMY.bag} label={LABELS.merchant.sell} selected={picked.value} onPick={(it) => { picked.value = it.uid; if (it.isNew) actions.seen(it.uid); }}
          onSecondary={quick} onTertiary={(it) => actions.toggleLock(it.uid)} keys={{ press: LABELS.common.ok, second: LABELS.bag.sell, third: LABELS.bag.lock }} dim={(it) => it.locked === true}
          tools={<Button size="sm" kind="danger" icon="ui/icon/coin" disabled={!lobby ? LOBBY_TEXT.bag.inRun : junk.items.length === 0 ? LOBBY_TEXT.bag.junkNone : false} onClick={sellJunk}>{`${LABELS.bag.sellJunk} ${fmtInt(junk.gold)}`}</Button>} />
      </section>
      <section class="lb-sell-detail"><DetailHost open={item !== null} onClose={() => { picked.value = null; }}><ItemDetail item={item} worn={null} lobby={lobby} /></DetailHost></section>
    </div>
  );
}
