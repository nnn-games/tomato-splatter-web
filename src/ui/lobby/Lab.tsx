// 실험실 창: 비교 묶음, 항목 켜고 끄기(바로·다음 판), 받기(레벨·골드·룬·보석·고유·세트·다 키우기·전장), 시간 배속, 기록 항목과 내보내기.
import { signal, useSignal } from '@preact/signals';
import type { LabFlags } from '@/core/contracts';
import { ACTIONS, DB, LAB_GRANTS, LAB_ITEMS, LAB_METRICS, LAB_PRESETS, LAB_TEXT, LABELS, SETS, UNIQUES, type LabGrant, type LabPreset } from '@/data';
import { Button, Panel, Section, Select, Slider, Tabs, Toggle, Tooltip } from '../components';
import { useActions, useStore } from '../context';
import { cx, fill, fmtInt } from '../format';
import { useSave } from '../hooks';
import { currentPreset, presetFlags } from './model';
import { copyText } from './Settings';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.lab;
type Tab = 'flags' | 'grant' | 'log';
/** 사람 넷 대역은 LabFlags에 자리가 없다. 이번 접속에서 고른 것을 기억한다(?proxy=1로 연 경우 처음부터 켬) */
const proxyOn = signal(typeof location !== 'undefined' && new URLSearchParams(location.search).has('proxy'));
/** 이 값으로 떠난 판은 실험실 판이다(meta.labExcluded와 같은 뜻) */
const unrecorded = (f: Pick<LabFlags, 'god' | 'timeScale'>): boolean => f.god || f.timeScale !== 1;
/** LAB_ITEMS 밖의 두 항목(입력 지연·방향만 조준)의 이름 */
const EXTRA = { inputLag: { name: '입력 지연', desc: '네트워크 지연을 흉내 냅니다. 구르기 판정이 그만큼 늦게 들어갑니다.' }, dirAim: { name: '방향만 조준', desc: '조준점 거리를 버리고 방향만 씁니다. 본 게임의 조준과 같은 조건으로 효과를 시험합니다.' } } as const;

export function LabPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), tab = useSignal<Tab>('flags'), on = store.settings.value.lab;
  return (
    <Panel title={LAB_TEXT.heading} icon="ui/icon/flag" size="xl" onClose={onClose} class="lb-panel lb-lab" bodyId="lb-lab"
      aside={<span class="ts-text-sm ts-goldtext">{LAB_TEXT.warn}</span>}
      tabs={<Tabs label={LAB_TEXT.heading} value={tab.value} onChange={(v) => { tab.value = v; }} panelId="lb-lab" tabs={[{ id: 'flags', label: LAB_TEXT.flags }, { id: 'grant', label: LAB_TEXT.grant, disabled: store.save.value ? undefined : LABELS.common.empty }, { id: 'log', label: LAB_TEXT.log }]} />}>
      {!on && <p class="ts-bad ts-center">{T.off}</p>}
      {tab.value === 'flags' && <FlagsTab />}
      {tab.value === 'grant' && <GrantTab />}
      {tab.value === 'log' && <LogTab />}
    </Panel>
  );
}

function FlagsTab() {
  const store = useStore(), actions = useActions(), flags = store.settings.value.labFlags, now = currentPreset(flags, proxyOn.value);
  const apply = (p: LabPreset): void => {
    proxyOn.value = p.humanProxy === true;
    // app이 humanProxy를 모집에만 따로 쓴다
    actions.setLab({ ...presetFlags(p), humanProxy: p.humanProxy === true } as Partial<LabFlags>);
    actions.say(`${p.name} · ${T.presetApply}`, 'info');
  };
  /** 다치지 않음·배속을 처음 켤 때 그 판이 기록과 업적에 남지 않는다고 알린다 */
  const set = (patch: Partial<LabFlags>): void => {
    const next = { ...flags, ...patch };
    if (!unrecorded(flags) && unrecorded(next)) actions.say(T.unrecorded, 'info');
    actions.setLab(patch);
  };
  return (
    <div class="lb-lab-flags">
      <Section heading={LAB_TEXT.preset} aside={<small class="ts-goldtext">{T.current}: {now?.name ?? T.custom}</small>}>
        <div class="lb-presets">
          {LAB_PRESETS.map((p) => (
            <Tooltip key={p.id} tip={p.desc}>
              <button type="button" class={cx('lb-preset', now?.id === p.id && 'lb-preset-on')} aria-pressed={now?.id === p.id} onClick={() => apply(p)}>
                <span>{p.name}</span><small>{p.desc}</small>
              </button>
            </Tooltip>
          ))}
        </div>
      </Section>
      <Section heading={LAB_TEXT.flags} aside={<Button size="sm" kind="ghost" icon="ui/icon/refresh" onClick={() => apply(LAB_PRESETS[0])}>{LAB_TEXT.reset}</Button>}>
        <div class="lb-lab-items">
          {LAB_ITEMS.map((it) => (
            <div key={it.id} class="lb-lab-item">
              <div class="ts-col ts-grow">
                <span>{it.name} <small class={it.live ? 'ts-good' : 'ts-dimtext'}>{it.live ? T.live : T.nextRun}</small></span>
                <small>{it.desc} {it.effect}</small>
                <small class="ts-goldtext">{T.ask}: {it.ask}</small>
                {(it.id === 'god' ? flags.god : it.id === 'timeScale' && flags.timeScale !== 1) && <small class="ts-bad">{T.unrecorded}</small>}
              </div>
              {it.kind === 'toggle'
                ? <Toggle bare label={it.name} value={flags[it.id] === true} onChange={(v) => set({ [it.id]: v } as Partial<LabFlags>)} />
                : <Slider label={it.name} value={Number(flags[it.id])} min={it.min} max={it.max} step={it.step} onChange={(v) => set({ [it.id]: v } as Partial<LabFlags>)} format={(v) => (it.unit === 'pct' ? `${Math.round(v * 100)}%` : `${v}배`)} />}
            </div>
          ))}
          <div class="lb-lab-item">
            <div class="ts-col ts-grow"><span>{EXTRA.inputLag.name} <small class="ts-good">{T.live}</small></span><small>{EXTRA.inputLag.desc}</small></div>
            <Select variant="step" label={EXTRA.inputLag.name} value={flags.inputLag} options={ACTIONS.evade.lag.labOneWaySec.map((v) => ({ value: v, label: `${Math.round(v * 1000)}ms` }))} onChange={(v) => set({ inputLag: v })} />
          </div>
          <div class="lb-lab-item">
            <div class="ts-col ts-grow"><span>{EXTRA.dirAim.name} <small class="ts-good">{T.live}</small></span><small>{EXTRA.dirAim.desc}</small></div>
            <Toggle bare label={EXTRA.dirAim.name} value={flags.dirAim} onChange={(v) => set({ dirAim: v })} />
          </div>
        </div>
      </Section>
    </div>
  );
}

function GrantTab() {
  const save = useSave();
  if (!save) return null;
  return <div class="lb-grants">{LAB_GRANTS.map((g) => <GrantRow key={g.kind} grant={g} />)}</div>;
}
function GrantRow({ grant }: { grant: LabGrant }) {
  const actions = useActions(), save = useSave();
  const options = grant.kind === 'unique' ? UNIQUES.map((u) => ({ value: u.id, label: `${u.name} · ${DB.arenas.get(u.arena)?.name ?? u.arena}` }))
    : grant.kind === 'set' ? SETS.map((s) => ({ value: s.id, label: `${s.name} · ${DB.arenas.get(s.arena)?.name ?? s.arena}` })) : null;
  const pick = useSignal<string>(options?.[0]?.value ?? '');
  if (!save) return null;
  return (
    <Section class="lb-grant">
      <div class="ts-col ts-grow"><span>{grant.name}</span><small>{grant.desc}</small></div>
      <div class="ts-row">
        {grant.amounts?.map((n) => <Button key={n} size="sm" disabled={grant.kind === 'level' && n <= save.level ? fill(LABELS.bag.needLevel, { n }) : false} onClick={() => actions.labGrant(grant.kind, String(n))}>{grant.kind === 'gold' ? fmtInt(n) : String(n)}</Button>)}
        {options && <Select label={grant.name} value={pick.value} options={options} onChange={(v) => { pick.value = v; }} />}
        {!grant.amounts && <Button size="sm" kind="primary" onClick={() => actions.labGrant(grant.kind, options ? pick.value : undefined)}>{T.grantPick}</Button>}
      </div>
    </Section>
  );
}

function LogTab() {
  const actions = useActions(), save = useSave(), text = useSignal('');
  const n = save?.records.length ?? 0;
  return (
    <div class="ts-col">
      <Section heading={LAB_TEXT.exportLog} aside={<small>{fill(T.records, { n })}</small>}>
        <p class="ts-text-sm ts-dimtext">{T.exportHint}</p>
        <div class="ts-row">
          <Button kind="primary" icon="ui/icon/link" disabled={n === 0 ? LABELS.records.none : false} onClick={async () => { const t = actions.exportLog(); text.value = t; actions.say((await copyText(t)) ? LAB_TEXT.copied : LOBBY_TEXT.settings.copyFail, 'info'); }}>{LAB_TEXT.exportLog}</Button>
        </div>
        {text.value && <textarea class="lb-log ts-selectable" readOnly rows={6} aria-label={LAB_TEXT.exportLog} value={text.value} />}
      </Section>
      <Section heading={T.metrics}>
        <dl class="lb-metrics">
          {LAB_METRICS.map((m) => <div key={m.id}><dt>{m.name}</dt><dd><small class="ts-dimtext">{m.from}</small><p class="ts-text-sm">{m.read}</p></dd></div>)}
        </dl>
      </Section>
    </div>
  );
}
