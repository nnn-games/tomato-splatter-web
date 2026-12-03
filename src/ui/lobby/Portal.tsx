// 포탈 창: 모집 전에는 세 문의 후보 전장 카드, 모집 중에는 투표·등급·시작 웨이브·카운트다운·동료와 그 말.
import { useRef } from 'preact/hooks';
import type { PortalView, QueueView } from '@/app/contract';
import { DB, getSet, LABELS, LOBBY, RANK_NAME, rankUnlockLevel, recommendedLevel, START_WAVE, startWaveCards, UNLOCK } from '@/data';
import { Bar, Button, Icon, Panel, Portrait, Section, Select, Tabs, Tooltip } from '../components';
import { useActions, useStore } from '../context';
import { cx, fill, fmtSpan } from '../format';
import { useRoving, useSave } from '../hooks';
import { departure } from './model';
import { LOBBY_TEXT } from './text';

const P = LABELS.portal;
type ArenaRow = PortalView['arenas'][number];

export function PortalPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), queue = store.queue.value;
  return queue ? <QueuePanel queue={queue} onClose={onClose} /> : <DoorsPanel onClose={onClose} />;
}

/* ───────────────────────── 문 셋 ───────────────────────── */

function DoorsPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), views = store.portals.value, lobby = store.screen.value === 'lobby';
  const refresh = views[0]?.refreshIn ?? 0;
  return (
    <Panel title={LOBBY_TEXT.hud.portal} icon="ui/icon/map" size="xl" onClose={onClose} class="lb-panel lb-doors" aside={<span class="ts-text-sm ts-dimtext"><Icon id="ui/icon/time" />{fill(P.refresh, { time: fmtSpan(refresh) })}</span>}>
      <div class="lb-doors-grid">
        {views.map((v) => {
          const def = LOBBY.portals[v.portal], open = v.arenas.some((a) => !a.locked);
          return (
            <Section key={v.portal} class="lb-door" heading={def.name}
              aside={<Button size="sm" kind="primary" icon="ui/icon/party" disabled={!lobby ? LOBBY_TEXT.character.lobbyOnly : open ? false : LABELS.common.locked} onClick={() => actions.joinQueue(v.portal)}>{P.join}</Button>}>
              <div class="ts-col">{v.arenas.map((a) => <ArenaCard key={a.id} row={a} />)}</div>
            </Section>
          );
        })}
      </div>
      <p class="ts-text-sm ts-dimtext ts-center">{LOBBY.queue.soloHint}</p>
    </Panel>
  );
}

/** 후보 전장 카드: 그림·이름·규칙·이번 목표·최고 기록·권장 레벨·등급·시작 웨이브·장터 */
function ArenaCard({ row, vote }: { row: ArenaRow; vote?: { mine: boolean; count: number; onVote: () => void; disabled: string | false; rank: 0 | 1 | 2; wave: number } }) {
  const def = DB.arenas.get(row.id);
  if (!def) return null;
  const rank = vote?.rank ?? row.rankMax, wave = vote?.wave ?? 1;
  const level = row.locked ? row.level : recommendedLevel(def.baseLevel, rank, wave);
  const set = def.set ? getSet(def.set) : null;
  const tip = () => ({
    body: () => (
      <div class="lb-arena-tip">
        <p class="ts-goldtext">{def.name} · {def.title}</p>
        <p class="ts-text-sm">{def.blurb}</p>
        <p class="ts-text-sm"><b>{P.rule} · {def.ruleName}</b> {def.ruleText}</p>
        <p class="ts-text-sm"><b>{P.uniques}</b> {def.uniques.map((u) => DB.uniques.get(u)?.name ?? u).join(', ')}</p>
        {set && <p class="ts-text-sm"><b>{P.set}</b> {set.name}</p>}
      </div>
    ),
  });
  const body = (
    <>
      <span class="lb-arena-art"><Icon id={`icon/arena/${def.id}`} scale={0.5} dim={row.locked} class="lb-thumb" /></span>
      <span class="lb-arena-main">
        <span class="lb-arena-name">{def.name}{row.featured && <Icon id="icon/gold/2" label={P.featured} />}{row.locked && <Icon id="ui/lock/closed" label={LABELS.common.locked} />}</span>
        <span class="ts-text-sm lb-arena-rule">{row.locked ? fill(P.locked, { level: row.level }) : `${def.ruleName} · ${def.ruleText}`}</span>
        {!row.locked && <span class="ts-text-sm lb-arena-goal"><Icon id="ui/icon/flag" />{def.goal}</span>}
      </span>
      <span class="lb-arena-meta ts-text-sm">
        <span><Icon id={`ui/badge/rank${rank}`} label={P.rank} />{RANK_NAME[rank]}</span>
        <span>{row.best > 0 ? fill(P.best, { n: row.best }) : P.never}</span>
        <span class={cx(!row.locked && 'lb-arena-lv')}>{fill(P.recommend, { level })}</span>
        {!row.locked && wave > 1 && <span>{`${P.startWave} ${wave}`}</span>}
      </span>
    </>
  );
  if (!vote) return <Tooltip tip={tip}><div class={cx('lb-arena', row.locked && 'lb-arena-locked')} tabIndex={0}>{body}</div></Tooltip>;
  return (
    <Tooltip tip={tip}>
      <button type="button" class={cx('lb-arena lb-arena-vote', vote.mine && 'lb-arena-mine', row.locked && 'lb-arena-locked')} aria-pressed={vote.mine} aria-disabled={vote.disabled ? true : undefined} onClick={() => { if (!vote.disabled) vote.onVote(); }}>
        {body}
        <span class="lb-arena-votes" aria-label={`${P.vote} ${vote.count}`}>{Array.from({ length: vote.count }, (_, i) => <Icon key={i} id="ui/icon/check" />)}{vote.mine && <small class="ts-goldtext">{P.voted}</small>}</span>
      </button>
    </Tooltip>
  );
}

/* ───────────────────────── 모집과 투표 ───────────────────────── */

function QueuePanel({ queue, onClose }: { queue: QueueView; onClose: () => void }) {
  const store = useStore(), actions = useActions(), save = useSave(), listRef = useRef<HTMLDivElement>(null);
  useRoving(listRef, '.lb-arena-vote');
  const view = store.portals.value.find((v) => v.portal === queue.portal);
  // 처음 몇 판은 모집이 짧다. 처음 본 남은 시간을 전체로 삼는다
  const full = useRef(queue.left);
  full.current = Math.max(full.current, queue.left);
  if (!save) return null;
  const rows = queue.arenas.map((id) => view?.arenas.find((a) => a.id === id) ?? { id, locked: false, best: 0, rankMax: 0 as const, level: 1, featured: false, startWaves: [1] });
  const votes = new Map<string, number>();
  for (const m of queue.members) if (m.vote) votes.set(m.vote, (votes.get(m.vote) ?? 0) + 1);
  const max = Math.max(0, ...votes.values());
  const leaders = [...votes].filter(([, n]) => n === max && n > 0).map(([id]) => id);
  // 등급은 내 표의 전장, 아직 안 골랐으면 후보 가운데 하나라도 열린 등급
  const target = rows.filter((r) => (queue.myVote ? r.id === queue.myVote : !r.locked));
  const rankWhy = (rank: 0 | 1 | 2): string | undefined => {
    if (rank === 0 || target.some((r) => r.rankMax >= rank)) return undefined;
    const def = DB.arenas.get(target[0]?.id ?? '');
    return def ? fill(P.rankLocked, { need: UNLOCK.rankBossWave[rank], level: rankUnlockLevel(rank, def.baseLevel) }) : LABELS.common.locked;
  };
  const total = Math.max(1, full.current), left = Math.max(0, queue.left), outcome = queue.outcome ? DB.arenas.get(queue.outcome) : null;
  const cards = startWaveCards(queue.startWave);
  return (
    <Panel title={fill(P.heading, { name: LOBBY.portals[queue.portal].name })} icon="ui/icon/party" size="xl" onClose={onClose} class="lb-panel lb-queue" target="ui:vote"
      aside={<span class={cx('lb-queue-left ts-num', left <= 5 && !queue.locked && 'lb-pulse')}><Icon id="ui/icon/time" />{queue.locked ? LABELS.common.ok : fill(P.left, { sec: Math.ceil(left) })}</span>}
      footer={<>
        <Button icon="ui/icon/cross" disabled={queue.locked} onClick={() => { actions.leaveQueue(); onClose(); }}>{P.leave}</Button>
        <Button kind="primary" size="lg" icon="ui/icon/flag" disabled={queue.locked} autoFocus onClick={() => actions.goNow()}>{P.go}</Button>
      </>}>
      <Bar kind="card" label={P.left} value={queue.locked ? 1 : 1 - left / total} size="sm" />
      {outcome && <p class="lb-outcome ts-text-lg ts-goldtext ts-center">{fill(P.outcome, { arena: outcome.name })}</p>}
      <div class="lb-queue-grid">
        <Section heading={P.candidates} class="lb-queue-arenas" aside={leaders.length > 1 ? <small class="ts-goldtext">{P.tie}</small> : undefined}>
          <div ref={listRef} class="ts-col" role="group" aria-label={P.vote}>
            {rows.map((r) => {
              // 카드마다 그 전장으로 떠날 때의 등급·시작 웨이브(처음 가는 전장은 1웨이브라 표시하지 않는다)
              const go = departure(save, r, queue.rank, queue.startWave);
              return (
                <ArenaCard key={r.id} row={r} vote={{ mine: queue.myVote === r.id, count: votes.get(r.id) ?? 0, rank: go.rank, wave: go.wave, disabled: queue.locked || r.locked ? LABELS.common.locked : false, onVote: () => actions.vote(r.id) }} />
              );
            })}
          </div>
        </Section>
        <div class="ts-col">
          <Section heading={P.rank}>
            <Tabs small label={P.rank} value={String(queue.rank)} onChange={(v) => actions.setRank(Number(v) as 0 | 1 | 2)}
              tabs={([0, 1, 2] as const).map((r) => ({ id: String(r), label: RANK_NAME[r], icon: `ui/badge/rank${r}`, disabled: queue.locked ? LABELS.common.locked : rankWhy(r) }))} />
          </Section>
          <Section heading={P.startWave}>
            <Select variant="step" label={P.startWave} value={queue.startWave} disabled={queue.locked || queue.startWaves.length < 2}
              options={START_WAVE.waves.map((w) => ({ value: w, label: `${w}${LABELS.common.wave}`, disabled: queue.startWaves.includes(w) ? undefined : fill(LOBBY_TEXT.portal.waveLocked, { wave: w - 1 }) }))}
              onChange={(w) => actions.setStartWave(w)} />
            {cards > 0 && <p class="ts-text-sm ts-dimtext">{fill(P.startHint, { n: cards })}</p>}
          </Section>
          <Section heading={fill(P.party, { n: queue.members.length })} class="lb-members">
            {queue.members.map((m) => (
              <div key={m.name} class={cx('lb-member', m.me && 'lb-member-me')}>
                <Portrait look={m.look} level={m.level} label={m.name} />
                <div class="ts-col ts-grow">
                  <span>{m.name}<small> · {m.weapon}</small></span>
                  <small class={m.vote ? 'ts-goldtext' : 'ts-dimtext'}>{m.vote ? `${P.voted}: ${DB.arenas.get(m.vote)?.name ?? m.vote}` : '…'}</small>
                  {m.line && <span class="lb-bubble">{m.line}</span>}
                </div>
              </div>
            ))}
            {queue.members.length === 1 && <p class="ts-text-sm ts-dimtext">{P.solo}</p>}
          </Section>
        </div>
      </div>
    </Panel>
  );
}

/** 로비 HUD에 붙는 작은 모집 줄. 창이 닫혀 있을 때 남은 시간과 표를 보여 준다 */
export function QueueStrip({ queue }: { queue: QueueView }) {
  const actions = useActions(), mine = queue.myVote ? DB.arenas.get(queue.myVote) : null;
  return (
    <div class="lb-qstrip lb-glass" data-ui data-target="ui:vote">
      <Icon id="ui/icon/party" />
      <span class="ts-grow">{fill(LOBBY_TEXT.hud.queue, { portal: LOBBY.portals[queue.portal].name, sec: Math.ceil(Math.max(0, queue.left)) })}
        <small>{mine ? fill(LOBBY_TEXT.hud.queueVoted, { arena: mine.name }) : fill(P.party, { n: queue.members.length })}</small></span>
      <Button size="sm" kind="primary" onClick={() => actions.openPanel('portal')}>{LOBBY_TEXT.hud.queueOpen}</Button>
      <Button size="sm" disabled={queue.locked} onClick={() => actions.goNow()}>{P.go}</Button>
    </div>
  );
}

