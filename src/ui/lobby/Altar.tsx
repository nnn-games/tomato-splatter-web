// 룬 제단: 소켓(박기·모두 빼기·뚫기), 합성(룬 셋 → 다음 룬, 보석 셋 → 다음 등급), 룬워드 책(조합·필요 룬·맞는 무기·조립).
import { useSignal } from '@preact/signals';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { GemDef, ItemInstance, Modifier, RollMod, RuneDef, RunewordDef } from '@/core/contracts';
import { num } from '@/core/util';
import { DB, GEMS, GEM_COMBINE_COUNT, gemCombineCost, LABELS, nextGem, nextRune, RUNE_COMBINE_COUNT, runeCombineCost, RUNES, RUNEWORDS, STAT_TEXT, WEAPON_CLASS_NAME } from '@/data';
import { Button, Gold, Grid, Icon, ItemIcon, ItemSlot, ItemTip, Panel, Section, Tabs, TipKeys, Toggle, Tooltip } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtInt, statValue } from '../format';
import { useRoving, useSave } from '../hooks';
import { useReport } from './items';
import { keepsRunewordPath, nextPunchCost, runesOwned, runewordFits, slotProgress, socketable, unsocketCostOf, wouldForge, type RunewordFit } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.altar;
type Tab = 'socket' | 'combine' | 'craft';

const modText = (m: Modifier): string => `${STAT_TEXT[m.stat].label} ${statValue(m.stat, m.kind, num(m.value))}`;
const rollText = (m: RollMod): string => `${STAT_TEXT[m.stat].label} ${m.min === m.max ? statValue(m.stat, m.kind, m.min) : `${statValue(m.stat, m.kind, m.min)}~${statValue(m.stat, m.kind, m.max)}`}`;
export const runeName = (id: string): string => `${DB.runes.get(id)?.name ?? id} 룬`;
const putName = (id: string): string => (DB.runes.has(id) ? runeName(id) : (DB.gems.get(id)?.name ?? id));

/** 룬·보석 하나의 툴팁: 무기·방어구·방패에서 하는 일 */
function SocketableTip({ def }: { def: RuneDef | GemDef }) {
  return (
    <div class="lb-stone-tip">
      <p class="ts-goldtext">{'order' in def ? runeName(def.id) : def.name}</p>
      <p class="ts-text-sm"><b>{LABELS.common.level} {def.reqLevel}</b></p>
      <p class="ts-text-sm">무기: {def.weapon.map(modText).join(', ')}</p>
      <p class="ts-text-sm">방어구: {def.armor.map(modText).join(', ')}</p>
      <p class="ts-text-sm">방패: {def.shield.map(modText).join(', ')}</p>
      {'flavor' in def && <p class="ts-text-sm ts-dimtext">{def.flavor}</p>}
    </div>
  );
}

export function AltarPanel({ onClose }: { onClose: () => void }) {
  const save = useSave(), tab = useSignal<Tab>('socket'), picked = useSignal<string | null>(null);
  if (!save) return null;
  const toSocket = (uid: string): void => {
    picked.value = uid;
    tab.value = 'socket';
  };
  return (
    <Panel title={LABELS.altar.heading} icon="ui/socket/rune" size="xl" onClose={onClose} scroll={false} class="lb-panel lb-altar" aside={<Gold amount={save.gold} />} bodyId="lb-altar"
      tabs={<Tabs label={LABELS.altar.heading} value={tab.value} onChange={(v) => { tab.value = v; }} panelId="lb-altar"
        tabs={[{ id: 'socket', label: LABELS.altar.tabs.socket, icon: 'ui/socket/rune' }, { id: 'combine', label: LABELS.altar.tabs.combine, icon: 'ui/icon/upgrade' }, { id: 'craft', label: T.book, icon: 'ui/icon/book' }]} />}>
      {tab.value === 'socket' && <SocketTab picked={picked.value} onPick={(uid) => { picked.value = uid; }} />}
      {tab.value === 'combine' && <CombineTab />}
      {tab.value === 'craft' && <BookTab onSocket={toSocket} />}
    </Panel>
  );
}

/* ───────────────────────── 소켓 ───────────────────────── */

function SocketTab({ picked, onPick }: { picked: string | null; onPick: (uid: string) => void }) {
  const store = useStore(), actions = useActions(), q = useQueries(), report = useReport(), save = useSave(), stonesRef = useRef<HTMLDivElement>(null);
  useRoving(stonesRef, '.ts-slot');
  if (!save) return null;
  const pool = [save.equip.weapon1, save.equip.weapon2, save.equip.shield1, save.equip.shield2, save.equip.helm, save.equip.armor, ...save.bag, ...save.stash].filter((i): i is ItemInstance => i !== undefined && socketable(i));
  const item = pool.find((i) => i.uid === picked) ?? null;
  const stones = [...RUNES.filter((r) => (save.runes[r.id] ?? 0) > 0), ...GEMS.filter((g) => (save.gems[g.id] ?? 0) > 0)];
  const put = (id: string): void => {
    if (!item) return;
    const def = DB.runes.get(id) ?? DB.gems.get(id);
    const go = (): void => void report(actions.socket(item.uid, id), null);
    const forged = wouldForge(item, id);
    if (forged) actions.confirm(`${fill(T.willForge, { name: forged.name })} ${fill(LABELS.altar.craftAsk, { name: forged.name })}`, go, LABELS.altar.craft, LABELS.common.cancel);
    else if (def && def.reqLevel > save.level) actions.say(fill(T.reqLevel, { n: def.reqLevel }), 'bad');
    else if (!keepsRunewordPath(item, id)) actions.confirm(LABELS.altar.runeFirst, go, LABELS.altar.put, LABELS.common.cancel);
    else go();
  };
  const punch = item ? nextPunchCost(item) : null, outCost = item ? unsocketCostOf(item) : 0;
  const full = item ? item.socketed.length >= item.sockets : true;
  const hints = item ? q.runewordsFor(item).slice(0, 3) : [];
  return (
    <div class="lb-altar-socket">
      <Section heading={T.pickItem} aside={<small>{T.pickHint}</small>} class="lb-altar-pick">
        {pool.length === 0 ? <p class="ts-empty">{T.emptyItem}</p> : (
          <Grid label={T.pickItem} item=".ts-slot">
            {pool.map((it) => <ItemSlot key={it.uid} item={it} selected={it.uid === picked} progress={slotProgress(it)} onPress={() => onPick(it.uid)} corner={it.sockets > 0 ? `${it.socketed.length}/${it.sockets}` : undefined} />)}
          </Grid>
        )}
      </Section>
      <Section heading={LABELS.altar.tabs.socket} class="lb-altar-item">
        {!item ? <p class="ts-empty">{T.emptyItem}</p> : (
          <div class="ts-col">
            <div class="lb-altar-head">
              <ItemSlot item={item} size="lg" />
              <div class="ts-col ts-grow">
                <p class="ts-text-lg" style={{ color: `var(--q-${item.quality})` }}>{q.itemView(item).name}</p>
                <div class="lb-sockets" role="list" aria-label={T.sockets}>
                  {Array.from({ length: item.sockets }, (_, i) => {
                    const s = item.socketed[i];
                    return (
                      <Tooltip key={i} tip={s ? putName(s) : LABELS.item.emptySocket}>
                        <span class="lb-socket" role="listitem" tabIndex={0}>
                          {s ? <Icon id={DB.runes.has(s) ? `icon/rune/${s}` : `icon/gem/${s}`} label={putName(s)} /> : <Icon id="ui/socket/empty" label={LABELS.item.emptySocket} />}
                        </span>
                      </Tooltip>
                    );
                  })}
                  {item.sockets === 0 && <span class="ts-dimtext ts-text-sm">{fill(LABELS.item.sockets, { n: 0 })}</span>}
                </div>
              </div>
            </div>
            <div class="ts-row">
              <Button icon="ui/icon/plus" disabled={store.screen.value !== 'lobby' ? LOBBY_TEXT.character.lobbyOnly : punch === null ? LABELS.altar.punchMax : punch > save.gold ? LABELS.altar.poor : false}
                onClick={() => report(actions.punchSocket(item.uid), null)}>{punch === null ? LABELS.altar.punchMax : fill(LABELS.altar.punch, { gold: fmtInt(punch) })}</Button>
              <Button kind="danger" icon="ui/icon/trash" disabled={item.quality === 'runeword' ? T.unsocketFree : item.socketed.length === 0 ? LABELS.common.empty : outCost > save.gold ? LABELS.altar.poor : false}
                onClick={() => actions.confirm(fill(LABELS.altar.outAsk, { gold: fmtInt(outCost), n: item.socketed.length }), () => void report(actions.unsocket(item.uid), null), LABELS.altar.out, LABELS.common.cancel)}>{LABELS.altar.out}</Button>
            </div>
            {hints.length > 0 && (
              <div class="lb-rw-hints">
                {hints.map((h) => (
                  <p key={h.id} class={cx('ts-text-sm', h.ready ? 'ts-good' : 'ts-dimtext')}>
                    <Icon id={h.ready ? 'ui/icon/check' : 'ui/icon/book'} /> {h.name}{h.ready ? ` · ${T.ready}` : h.blocked ? ` · ${h.blocked}` : ` · ${fill(LABELS.altar.missing, { runes: h.missing.join(', ') })}`}
                  </p>
                ))}
              </div>
            )}
            <ItemTip item={item} />
          </div>
        )}
      </Section>
      <Section heading={T.put} class="lb-altar-stones" aside={item && full ? <small class="ts-bad">{T.socketFull}</small> : undefined}>
        {stones.length === 0 ? <p class="ts-empty">{T.noneToPut}</p> : (
          <div ref={stonesRef} class="lb-stones">
            {stones.map((d) => {
              const rune = 'order' in d, n = rune ? save.runes[d.id] : save.gems[d.id];
              return (
                <ItemSlot key={d.id} icon={rune ? `icon/rune/${d.id}` : `icon/gem/${d.id}`} name={putName(d.id)} count={n} disabled={!item || full} dim={d.reqLevel > save.level}
                  tip={() => ({ body: () => <><SocketableTip def={d} /><TipKeys press={LABELS.altar.put} /></> })} onPress={() => put(d.id)} />
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}

/* ───────────────────────── 합성 ───────────────────────── */

function CombineTab() {
  const actions = useActions(), report = useReport(), save = useSave(), kind = useSignal<'rune' | 'gem'>('rune'), lobby = useStore().screen.value === 'lobby';
  if (!save) return null;
  const lobbyWhy = lobby ? false : LOBBY_TEXT.character.lobbyOnly;
  const row = (id: string, icon: string, name: string, have: number, next: string | null, cost: number, combine: () => void, tip: () => ComponentChildren) => (
    <div key={id} class={cx('lb-combine', have >= 3 && next && 'lb-combine-ok')}>
      <Tooltip tip={() => ({ body: tip })}><span class="lb-combine-icon" tabIndex={0}><Icon id={icon} label={name} /><span class="ts-num">{fmtInt(have)}</span></span></Tooltip>
      <span class="lb-combine-name">{name}</span>
      <span class="ts-text-sm ts-dimtext">{next ? fill(T.combineTo, { a: name, b: next }) : LABELS.altar.noMore}</span>
      {/* 마지막 등급은 합칠 다음이 없으므로 단추 대신 가운데 줄의 '더 합칠 수 없습니다'만 보인다 */}
      {next && <Button size="sm" icon="ui/icon/upgrade" disabled={lobbyWhy || (have < 3 ? LABELS.altar.few : cost > save.gold ? LABELS.altar.poor : false)} onClick={combine}>{fill(LABELS.altar.combine, { gold: fmtInt(cost) })}</Button>}
    </div>
  );
  return (
    <div class="ts-col lb-combine-tab">
      <Tabs small label={LABELS.altar.tabs.combine} value={kind.value} onChange={(v) => { kind.value = v; }} tabs={[{ id: 'rune', label: T.runeTab }, { id: 'gem', label: T.gemTab }]} />
      <p class="ts-text-sm ts-dimtext">{kind.value === 'rune' ? `같은 룬 ${RUNE_COMBINE_COUNT}개 → 다음 룬 하나` : `같은 보석 ${GEM_COMBINE_COUNT}개 → 다음 등급 하나 · ${T.gemSection}`}</p>
      <div class="lb-combine-list">
        {kind.value === 'rune'
          ? RUNES.map((r) => {
              const next = nextRune(r.id);
              return row(r.id, `icon/rune/${r.id}`, runeName(r.id), save.runes[r.id] ?? 0, next ? runeName(next.id) : null, runeCombineCost(r.order), () => void report(actions.combineRunes(r.id)), () => <SocketableTip def={r} />);
            })
          : GEMS.map((g) => {
              const next = nextGem(g.id);
              return row(g.id, `icon/gem/${g.id}`, g.name, save.gems[g.id] ?? 0, next ? next.name : null, gemCombineCost(g.grade), () => void report(actions.combineGems(g.id)), () => <SocketableTip def={g} />);
            })}
      </div>
    </div>
  );
}

/* ───────────────────────── 룬워드 책 ───────────────────────── */

function BookTab({ onSocket }: { onSocket: (uid: string) => void }) {
  const save = useSave(), q = useQueries(), only = useSignal(false), open = useSignal<string | null>(RUNEWORDS[0]?.id ?? null), listRef = useRef<HTMLDivElement>(null);
  useRoving(listRef, '.lb-book-row');
  if (!save) return null;
  const rows = RUNEWORDS.map((rw) => ({ rw, fits: runewordFits(save, rw), owned: runesOwned(save, rw) }));
  const shown = only.value ? rows.filter((r) => r.fits.some((f) => f.state === 'ready')) : rows;
  const sel = rows.find((r) => r.rw.id === open.value) ?? shown[0];
  return (
    <div class="lb-book">
      <div class="lb-book-side">
        <Toggle variant="check" label={T.filterReady} value={only.value} onChange={(v) => { only.value = v; }} />
        <div ref={listRef} class="lb-book-list" role="listbox" aria-label={T.book}>
          {shown.length === 0 && <p class="ts-empty">{T.noneReady}</p>}
          {shown.map(({ rw, fits, owned }) => {
            const ready = fits.some((f) => f.state === 'ready'), made = save.codex.runewords.includes(rw.id);
            return (
              <button key={rw.id} type="button" role="option" class={cx('lb-book-row', ready && 'lb-book-ready')} aria-selected={sel?.rw.id === rw.id} onClick={() => { open.value = rw.id; }}>
                <span class="lb-book-name">{rw.name}{made && <Icon id="ui/icon/check" label={T.made} />}</span>
                <span class="lb-book-runes">{rw.runes.map((id, i) => <Icon key={i} id={`icon/rune/${id}`} dim={(save.runes[id] ?? 0) <= 0} />)}</span>
                <span class="ts-text-sm ts-num">{ready ? <span class="ts-good">{T.ready}</span> : `${owned}/${rw.runes.length}`}</span>
              </button>
            );
          })}
        </div>
      </div>
      {sel && <RunewordPage rw={sel.rw} fits={sel.fits} ultimate={q.ultimateText(sel.rw.ultimate)} onSocket={onSocket} />}
    </div>
  );
}

function RunewordPage({ rw, fits, ultimate, onSocket }: { rw: RunewordDef; fits: RunewordFit[]; ultimate: { name: string; desc: string; cooldown: number; mana: number }; onSocket: (uid: string) => void }) {
  const actions = useActions(), q = useQueries(), report = useReport(), save = useSave(), lobby = useStore().screen.value === 'lobby';
  if (!save) return null;
  const need = new Map<string, number>();
  for (const id of rw.runes) need.set(id, (need.get(id) ?? 0) + 1);
  const craft = (f: RunewordFit): void => {
    actions.confirm(fill(LABELS.altar.craftAsk, { name: rw.name }), () => void report(actions.craftRuneword(f.item.uid, rw.id)), LABELS.altar.craft, LABELS.common.cancel);
  };
  const stateText = (f: RunewordFit): string => {
    switch (f.state) {
      case 'ready': return T.ready;
      case 'level': return fill(T.need, { n: rw.reqLevel });
      case 'runes': return fill(LABELS.altar.missing, { runes: f.missing.map(runeName).join(', ') });
      case 'punch': return `${fill(LABELS.item.sockets, { n: f.item.sockets })} → ${rw.runes.length}`;
      case 'blocked': return T.blocked;
    }
  };
  return (
    <Section class="lb-book-page" skin="parchment">
      <div class="lb-book-title">
        <ItemPreviewIcon rw={rw} />
        <h3 class="ts-text-xl ts-grow">{rw.name}</h3>
        <span class="ts-text-sm">{fill(T.need, { n: rw.reqLevel })}</span>
      </div>
      <p class="ts-text-sm">{LABELS.altar.order}</p>
      <ol class="lb-book-seq">
        {rw.runes.map((id, i) => (
          <li key={i} class={cx('lb-book-rune', (save.runes[id] ?? 0) <= 0 && 'lb-book-miss')}>
            <span class="ts-num">{i + 1}</span><Icon id={`icon/rune/${id}`} scale={2} label={runeName(id)} /><span>{DB.runes.get(id)?.name}</span><small class={cx((save.runes[id] ?? 0) < (need.get(id) ?? 1) && 'ts-bad')}>{fill(T.hasRunes, { a: Math.min(save.runes[id] ?? 0, 99), b: need.get(id) ?? 1 })}</small>
          </li>
        ))}
      </ol>
      <p><b>{T.classes}</b> {rw.classes.map((c) => WEAPON_CLASS_NAME[c]).join(' · ')}</p>
      <div class="lb-book-mods">{rw.mods.map((m, i) => <p key={i} class="ts-text-sm">{rollText(m)}</p>)}</div>
      {rw.text && <p class="ts-text-sm">{rw.text}</p>}
      <p class="lb-book-ult"><Icon id="ui/badge/ultimate" /> <b>{T.ultimate} · {ultimate.name}</b></p>
      <p class="ts-text-sm">{ultimate.desc}</p>
      <p class="ts-text-sm ts-dimtext">{rw.flavor}</p>
      <h4 class="lb-book-sub">{T.fits}</h4>
      {fits.length === 0 ? <p class="ts-text-sm">{fill(T.noFit, { n: rw.runes.length, cls: rw.classes.map((c) => WEAPON_CLASS_NAME[c]).join('·') })}</p> : (
        <div class="lb-fits">
          {fits.map((f) => (
            <div key={f.item.uid} class={cx('lb-fit', `lb-fit-${f.state}`)}>
              <ItemSlot item={f.item} />
              <div class="ts-col ts-grow">
                <span>{q.itemView(f.item).name}</span>
                <small>{stateText(f)}</small>
              </div>
              {f.state === 'ready' && <Button kind="primary" size="sm" disabled={!lobby ? LOBBY_TEXT.character.lobbyOnly : false} onClick={() => craft(f)}>{LABELS.altar.craft}</Button>}
              {f.state === 'punch' && <Button size="sm" onClick={() => onSocket(f.item.uid)}>{LABELS.altar.tabs.socket}</Button>}
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/** 완성되면 어떤 그림이 되는지 */
function ItemPreviewIcon({ rw }: { rw: RunewordDef }) {
  const base = [...DB.bases.values()].find((b) => b.weaponClass === rw.classes[0] && b.sockets >= rw.runes.length);
  if (!base) return null;
  const fake: ItemInstance = { uid: `rw:${rw.id}`, base: base.code, quality: 'runeword', ilvl: rw.reqLevel, affixes: [], implicit: [], runeword: rw.id, sockets: rw.runes.length, socketed: [...rw.runes], level: 1, xp: 0 };
  return <span class="lb-book-art" aria-hidden="true"><ItemIcon item={fake} scale={2} /></span>;
}
