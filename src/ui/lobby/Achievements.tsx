// 품삯(업적) 창: 묶음별 진행 막대와 보상. 조건을 채운 품삯은 창을 열 때 앱이 모두 준다.
import { useSignal } from '@preact/signals';
import { ACHIEVEMENTS, COUNTERS, LABELS } from '@/data';
import { Bar, Icon, Panel, Tabs } from '../components';
import { cx, fill, fmtInt } from '../format';
import { useSave } from '../hooks';
import { achievementRows, counter, rewardText } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.achievements;
const GROUPS = [...new Set(ACHIEVEMENTS.map((a) => a.group))];

export function AchievementsPanel({ onClose }: { onClose: () => void }) {
  const save = useSave(), group = useSignal<string>(GROUPS[0]);
  if (!save) return null;
  const rows = achievementRows(save), got = rows.filter((r) => r.got).length;
  const shown = rows.filter((r) => r.def.group === group.value);
  return (
    <Panel title={LABELS.achievements.heading} icon="ui/star/full" size="xl" onClose={onClose} class="lb-panel lb-ach" bodyId="lb-ach"
      aside={<span class="ts-num ts-goldtext">{fill(T.total, { a: got, b: rows.length })}</span>}
      tabs={<Tabs label={LABELS.achievements.heading} value={group.value} onChange={(v) => { group.value = v; }} panelId="lb-ach"
        tabs={GROUPS.map((g) => {
          const list = rows.filter((r) => r.def.group === g);
          return { id: g, label: g, icon: `icon/achievement/${g}`, count: list.filter((r) => r.got).length, dot: list.some((r) => r.done && !r.got) };
        })} />}>
      <ul class="lb-ach-list">
        {shown.map(({ def, value, done, got: have }) => (
          <li key={def.id} class={cx('lb-ach-row', have && 'lb-ach-got', done && !have && 'lb-ach-ready')}>
            <Icon id={have ? 'ui/star/full' : done ? 'ui/star/half' : 'ui/star/empty'} scale={2} label={have ? T.done : done ? T.ready : ''} />
            <div class="ts-col ts-grow">
              <span class="lb-ach-name">{def.name}</span>
              <small>{def.desc.replace('{goal}', fmtInt(def.goal))}</small>
              <Bar kind="xp" size="sm" label={def.name} value={value} max={def.goal} text={fill(T.progress, { a: fmtInt(value), b: fmtInt(def.goal) })} gold={have} />
            </div>
            <div class="lb-ach-reward">
              <small>{T.reward}</small>
              <span class="ts-text-sm ts-goldtext">{rewardText(def)}</span>
              {have && <span class="lb-tag">{LABELS.achievements.got}</span>}
            </div>
          </li>
        ))}
      </ul>
      <details class="lb-counters">
        <summary>{T.counters}</summary>
        <dl>{(Object.keys(COUNTERS) as (keyof typeof COUNTERS)[]).map((k) => <div key={k}><dt>{COUNTERS[k]}</dt><dd class="ts-num">{fmtInt(counter(save, k))}</dd></div>)}</dl>
      </details>
    </Panel>
  );
}
