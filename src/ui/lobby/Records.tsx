// 기록 창(마름 영감·순위판): 전장별 내 최고, 최근 판, 순위판(깊이·전장별·빠른 수확). 견본 기록은 흐리게 "견본"을 붙인다. 실험실 판은 보이지 않는다.
import { useSignal } from '@preact/signals';
import { ARENAS, DB, LABELS, LOBBY, RANK_NAME, SCHOOL_DEFS } from '@/data';
import { Icon, Panel, Portrait, Section, Stars, Tabs, Tooltip } from '../components';
import { cx, fill, fmtClock, fmtDate, fmtSpan, schoolVar } from '../format';
import { useSave } from '../hooks';
import { boardRows, bossBest, rankedRecord, recentRecords, type BoardTab } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.records;
type Tab = 'mine' | BoardTab;

export function RecordsPanel({ onClose }: { onClose: () => void }) {
  const save = useSave(), tab = useSignal<Tab>('mine');
  if (!save) return null;
  const board = LOBBY.board.tabs.find((t) => t.id === tab.value);
  return (
    <Panel title={LABELS.records.heading} icon="ui/icon/flag" size="xl" onClose={onClose} class="lb-panel lb-records" bodyId="lb-records"
      tabs={<Tabs label={LABELS.records.heading} value={tab.value} onChange={(v) => { tab.value = v; }} panelId="lb-records"
        tabs={[{ id: 'mine', label: LABELS.records.mine }, ...LOBBY.board.tabs.map((t) => ({ id: t.id as Tab, label: t.name }))]} />}>
      {tab.value === 'mine' ? <Mine /> : (
        <Section heading={`${LOBBY.board.title} · ${board?.name ?? ''}`} aside={<small>{board?.rule}</small>}>
          <Board tab={tab.value} />
          <p class="ts-text-sm ts-dimtext">{LOBBY.board.note}</p>
        </Section>
      )}
    </Panel>
  );
}

function Mine() {
  const save = useSave();
  if (!save) return null;
  const recent = recentRecords(save);
  return (
    <div class="lb-records-mine">
      <Section heading={T.arenas}>
        <table class="lb-table">
          <thead><tr><th>{T.arena}</th>{RANK_NAME.map((r) => <th key={r}>{r}</th>)}<th>{T.plays}</th></tr></thead>
          <tbody>
            {ARENAS.map((a) => {
              const rec = save.arenas[a.id];
              return (
                <tr key={a.id} class={cx(!rec && 'lb-dimrow')}>
                  <th scope="row"><Icon id={`icon/arena/${a.id}`} scale={0.5} class="lb-thumb-sm" />{a.name}</th>
                  {[0, 1, 2].map((r) => {
                    const best = rec?.best[r] ?? 0, boss = bossBest(save, a.id, r);
                    return <td key={r} class="ts-num">{best > 0 ? <Tooltip tip={boss > 0 ? `${boss}${LABELS.common.wave} 보스` : undefined}><span tabIndex={0}>{best}{boss >= 10 && <Icon id="ui/icon/skull" />}</span></Tooltip> : '-'}</td>;
                  })}
                  <td class="ts-num ts-dimtext">{rec ? rec.plays : '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Section>
      <Section heading={T.recent}>
        {recent.length === 0 ? <p class="ts-empty">{LABELS.records.none}</p> : (
          <ul class="lb-runs">
            {recent.map((r) => {
              const arena = DB.arenas.get(r.arena), ranked = rankedRecord(r);
              return (
                <li key={r.at} class="lb-run">
                  <span class="lb-run-where"><Icon id={`icon/arena/${r.arena}`} scale={0.5} class="lb-thumb-sm" />{arena?.name ?? r.arena} · {RANK_NAME[r.rank] ?? ''}<small>{fmtDate(r.at)}</small></span>
                  <span class="ts-num">{fill(T.wave, { n: r.wave })}{r.startWave > 1 && <small> ({r.startWave}~)</small>}</span>
                  <span class="ts-num ts-dimtext">{fmtClock(r.time)}</span>
                  <span class={cx('lb-run-end', r.ended === 'dead' ? 'ts-bad' : r.ended === 'withdraw' ? 'ts-good' : 'ts-dimtext')}>{T.ended[r.ended as keyof typeof T.ended] ?? r.ended}</span>
                  <span class="ts-text-sm">{r.school ? <span style={{ color: schoolVar(r.school) }}>{SCHOOL_DEFS[r.school].name}</span> : ''} · {fill(T.cards, { n: r.cards.length })} · {r.party > 1 ? fill(T.party, { n: r.party - 1 }) : T.solo}</span>
                  <span class="ts-text-sm">
                    {r.gapSeconds !== null && <span class="ts-dimtext">{fill(LABELS.records.gap, { time: fmtSpan(r.gapSeconds) })}</span>}
                    {r.rating !== undefined && <Stars value={r.rating} label={T.rating} />}
                    {!ranked && <span class="lb-tag">{r.extra?.granted ? T.granted : T.excluded}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </div>
  );
}

function Board({ tab }: { tab: BoardTab }) {
  const save = useSave();
  if (!save) return null;
  const rows = boardRows(save, tab);
  if (rows.length === 0) return <p class="ts-empty">{T.none}</p>;
  return (
    <ol class="lb-board">
      {rows.map((r, i) => (
        <li key={`${r.name}:${r.at}:${i}`} class={cx('lb-board-row', r.mine && 'lb-board-mine', r.sample && 'lb-board-sample')}>
          <span class="lb-board-no ts-num">{i + 1}</span>
          {r.look && <Portrait look={r.look} label={r.name} />}
          <span class="ts-col ts-grow"><span>{r.mine ? `${r.name} (${T.mine})` : r.name}{r.sample && <span class="lb-tag">{T.sample}</span>}</span><small>{DB.arenas.get(r.arena)?.name ?? r.arena}{r.rank > 0 ? ` · ${RANK_NAME[r.rank]}` : ''}</small></span>
          <span class="ts-num">{fill(T.wave, { n: r.wave })}</span>
          <span class="ts-num ts-dimtext">{tab === 'speed' ? fill(T.perWave, { sec: (r.seconds / Math.max(1, r.wave)).toFixed(1) }) : fmtClock(r.seconds)}</span>
        </li>
      ))}
    </ol>
  );
}
