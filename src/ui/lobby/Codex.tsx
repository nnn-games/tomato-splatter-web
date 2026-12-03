// 도감: 토마토와 보스, 카드, 궁극, 전장 고유, 전장 세트, 룬워드, 완성한 무기. 만나지 못한 것은 그림자와 물음표로 둔다.
import { useSignal } from '@preact/signals';
import { Fragment, type ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { ItemInstance, RollMod } from '@/core/contracts';
import { BOSSES, CARDS, DB, LABELS, RUNEWORDS, SCHOOL_DEFS, SETS, STAT_TEXT, ULTIMATES, UNIQUES, WEAPON_CLASS_NAME } from '@/data';
import { Icon, ItemIcon, Panel, Section, Tabs } from '../components';
import { useQueries } from '../context';
import { cx, fill, fmtDate, fmtInt, schoolVar, statValue } from '../format';
import { useRoving, useSave } from '../hooks';
import { runeName } from './Altar';
import { codexCounts, ROSTER } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.codex;
type Tab = 'enemies' | 'cards' | 'ultimates' | 'uniques' | 'sets' | 'runewords' | 'weapons';
const TABS: readonly Tab[] = ['enemies', 'cards', 'ultimates', 'uniques', 'sets', 'runewords', 'weapons'];
const rollText = (m: RollMod): string => `${STAT_TEXT[m.stat].label} ${statValue(m.stat, m.kind, m.min)}~${statValue(m.stat, m.kind, m.max)}`;
/** 그림만 빌리는 가짜 장비(도감 그림용) */
const iconItem = (base: string, quality: ItemInstance['quality'], extra: Partial<ItemInstance>): ItemInstance => ({ uid: `codex:${base}`, base, quality, ilvl: 1, affixes: [], implicit: [], sockets: 0, socketed: [], level: 1, xp: 0, ...extra });

interface Entry { id: string; name: string; known: boolean; icon: ComponentChildren; sub?: string; detail: () => ComponentChildren; group?: string; /** 모를 때도 보여 줄 한 줄(나오는 곳) */ hint?: string }

export function CodexPanel({ onClose }: { onClose: () => void }) {
  const save = useSave(), q = useQueries(), tab = useSignal<Tab>('enemies'), pick = useSignal<string | null>(null);
  if (!save) return null;
  const counts = codexCounts(save), c = save.codex;
  const entries = (): Entry[] => {
    switch (tab.value) {
      case 'enemies':
        return [...ROSTER, ...BOSSES].map((e) => {
          const n = c.enemies[e.id] ?? 0, boss = e.role === 'boss';
          return {
            id: e.id, name: e.name, known: n > 0, group: boss ? T.bosses : T.roster, icon: <Icon id={`icon/enemy/${e.id}`} dim={n <= 0} />,
            sub: n > 0 ? fill(LABELS.codex.killed, { n: fmtInt(n) }) : undefined,
            detail: () => (
              <>
                <p>{e.blurb}</p>
                {'title' in e && <p class="ts-goldtext">{(e as { title: string }).title}</p>}
                <p class="ts-text-sm ts-dimtext">{fill(LABELS.codex.killed, { n: fmtInt(n) })}</p>
              </>
            ),
          };
        });
      case 'cards':
        return CARDS.map((d) => {
          const n = c.cards[d.id] ?? 0;
          return {
            id: d.id, name: d.name, known: n > 0, group: d.kind === 'fusion' ? LABELS.cards.kind.fusion : SCHOOL_DEFS[d.school].name, icon: <Icon id={`icon/card/${d.id}`} dim={n <= 0} />, sub: LABELS.cards.kind[d.kind],
            detail: () => (
              <>
                <p class="ts-text-sm"><span style={{ color: schoolVar(d.school) }}>{SCHOOL_DEFS[d.school].name}</span>{d.school2 && <> · <span style={{ color: schoolVar(d.school2) }}>{SCHOOL_DEFS[d.school2].name}</span></>} · {LABELS.cards.kind[d.kind]}</p>
                <p>{q.cardText(d.id, 1)}</p>
                <p class="ts-text-sm ts-dimtext">{d.flavor}</p>
              </>
            ),
          };
        });
      case 'ultimates':
        return ULTIMATES.map((u) => {
          const known = c.ultimates.includes(u.id), t = q.ultimateText(u.id);
          return {
            id: u.id, name: u.name, known, group: T.ultPool[u.pool], icon: <Icon id={`icon/ultimate/${u.id}`} dim={!known} />, sub: u.classes.map((k) => WEAPON_CLASS_NAME[k]).join('·'),
            detail: () => (<><p>{t.desc}</p><p class="ts-text-sm ts-dimtext">{`재사용 ${t.cooldown}초 · 기력 ${t.mana}`}</p><p class="ts-text-sm ts-dimtext">{u.flavor}</p></>),
          };
        });
      case 'uniques':
        return UNIQUES.map((u) => {
          const known = c.uniques.includes(u.id), arena = DB.arenas.get(u.arena), from = (u.band - 1) * 10 + 1, to = u.band * 10;
          const where = u.band >= 5 ? fill(LABELS.codex.whereDeep, { arena: arena?.name ?? u.arena, from }) : fill(LABELS.codex.where, { arena: arena?.name ?? u.arena, from, to });
          return {
            id: u.id, name: u.name, known, group: arena?.name, hint: where, icon: <ItemIcon item={iconItem(u.base, 'unique', { unique: u.id })} scale={1} dim={!known} />, sub: DB.bases.get(u.base)?.name,
            detail: () => (
              <>
                <p class="ts-text-sm">{where}</p>
                {u.mods.map((m, i) => <p key={i} class="ts-text-sm">{rollText(m)}</p>)}
                {u.text && <p class="ts-text-sm">{u.text}</p>}
                {u.ultimate && <p class="ts-text-sm"><Icon id="ui/badge/ultimate" /> {q.ultimateText(u.ultimate).name}</p>}
                <p class="ts-text-sm ts-dimtext">{u.flavor}</p>
              </>
            ),
          };
        });
      case 'sets':
        return SETS.flatMap((s) => s.pieces.map((p) => {
          const known = c.sets.includes(p.id), have = s.pieces.filter((x) => c.sets.includes(x.id)).length, arena = DB.arenas.get(s.arena);
          const where = fill(LABELS.codex.whereDeep, { arena: arena?.name ?? s.arena, from: (p.band - 1) * 10 + 1 });
          return {
            id: p.id, name: p.name, known, hint: where, group: `${s.name} · ${arena?.name ?? s.arena}`, icon: <ItemIcon item={iconItem(p.base, 'set', { set: s.id, setPiece: p.id })} scale={1} dim={!known} />, sub: fill(T.set, { a: have, b: s.pieces.length }),
            detail: () => (
              <>
                <p class="ts-text-sm">{where}</p>
                {p.mods.map((m, i) => <p key={i} class="ts-text-sm">{rollText(m)}</p>)}
                {s.bonuses.map((b) => <p key={b.count} class={cx('ts-text-sm', have >= b.count ? 'ts-good' : 'ts-dimtext')}>{fill(T.bonus, { n: b.count })}: {b.text}</p>)}
                <p class="ts-text-sm ts-dimtext">{s.flavor}</p>
              </>
            ),
          };
        }));
      case 'runewords':
        return RUNEWORDS.map((rw) => {
          const known = c.runewords.includes(rw.id), base = [...DB.bases.values()].find((b) => b.weaponClass === rw.classes[0] && b.sockets >= rw.runes.length)?.code ?? 'sword1h_1_1';
          return {
            id: rw.id, name: rw.name, known, group: `${rw.runes.length}칸`, icon: <ItemIcon item={iconItem(base, 'runeword', { runeword: rw.id })} scale={1} dim={!known} />, sub: rw.runes.map((r) => DB.runes.get(r)?.name ?? r).join(' · '),
            detail: () => (
              <>
                <p class="ts-text-sm">{rw.runes.map(runeName).join(' → ')}</p>
                <p class="ts-text-sm">{rw.classes.map((k) => WEAPON_CLASS_NAME[k]).join(' · ')} · {LABELS.common.level} {rw.reqLevel}</p>
                {rw.mods.map((m, i) => <p key={i} class="ts-text-sm">{rollText(m)}</p>)}
                {rw.text && <p class="ts-text-sm">{rw.text}</p>}
                <p class="ts-text-sm"><Icon id="ui/badge/ultimate" /> {q.ultimateText(rw.ultimate).name}</p>
                <p class="ts-text-sm ts-dimtext">{rw.flavor}</p>
              </>
            ),
          };
        });
      case 'weapons':
        return [...c.completed].reverse().map((w, i) => {
          const base = DB.bases.get(w.base);
          return {
            id: `${w.at}:${i}`, name: w.name, known: true, icon: base ? <ItemIcon item={iconItem(w.base, 'normal', {})} scale={1} /> : <Icon id="ui/icon/check" />, sub: fill(T.completedAt, { date: fmtDate(w.at) }),
            detail: () => (<><p class="ts-text-sm">{base?.name} · {base?.weaponClass ? WEAPON_CLASS_NAME[base.weaponClass] : ''}</p><p class="ts-text-sm"><Icon id="ui/badge/ultimate" /> {q.ultimateText(w.ultimate).name}</p></>),
          };
        });
    }
  };
  const list = entries();
  const sel = list.find((e) => e.id === pick.value) ?? list.find((e) => e.known) ?? list[0];
  return (
    <Panel title={LABELS.codex.heading} icon="ui/icon/book" size="xl" onClose={onClose} scroll={false} class="lb-panel lb-codex" bodyId="lb-codex"
      tabs={<Tabs label={LABELS.codex.heading} value={tab.value} onChange={(v) => { tab.value = v; pick.value = null; }} panelId="lb-codex"
        tabs={TABS.map((t) => ({ id: t, label: LABELS.codex.tabs[t], count: t === 'weapons' ? counts.weapons.have : undefined }))} />}
      aside={<span class="ts-num ts-goldtext">{tab.value === 'weapons' ? counts.weapons.have : fill(LABELS.codex.progress, { a: counts[tab.value].have, b: counts[tab.value].total })}</span>}>
      <div class="lb-codex-grid">
        <CodexList entries={list} selected={sel?.id ?? null} onPick={(id) => { pick.value = id; }} empty={tab.value === 'weapons' ? T.none : LABELS.codex.unknown} />
        <Section class="lb-codex-detail" skin="parchment">
          {sel ? (
            <div class="ts-col">
              <div class={cx('lb-codex-head', !sel.known && 'lb-codex-unknown')}>
                <span class="lb-codex-icon">{sel.icon}</span>
                <div class="ts-col"><h3 class="ts-text-xl">{sel.known ? sel.name : T.unknownName}</h3>{sel.group && <small>{sel.group}</small>}</div>
              </div>
              {sel.known ? sel.detail() : <><p class="ts-dimtext">{LABELS.codex.unknown}</p>{sel.hint && <p class="ts-text-sm">{sel.hint}</p>}</>}
            </div>
          ) : <p class="ts-empty">{T.none}</p>}
        </Section>
      </div>
    </Panel>
  );
}

function CodexList({ entries, selected, onPick, empty }: { entries: Entry[]; selected: string | null; onPick: (id: string) => void; empty: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useRoving(ref, '.lb-codex-row');
  if (entries.length === 0) return <p class="ts-empty">{empty}</p>;
  let last: string | undefined;
  return (
    <div ref={ref} class="lb-codex-list" role="listbox" aria-label={LABELS.codex.heading}>
      {entries.map((e) => {
        const head = e.group !== last ? e.group : undefined;
        last = e.group;
        return (
          <Fragment key={e.id}>
            {head && <h4 class="lb-codex-group">{head}</h4>}
            <button type="button" role="option" class={cx('lb-codex-row', !e.known && 'lb-codex-unknown')} aria-selected={selected === e.id} onClick={() => onPick(e.id)}>
              <span class="lb-codex-icon">{e.icon}</span>
              <span class="ts-col"><span>{e.known ? e.name : T.unknownName}</span>{e.sub && e.known && <small>{e.sub}</small>}</span>
            </button>
          </Fragment>
        );
      })}
    </div>
  );
}

