// 도움말 창: 규칙 아홉 마디, 지금 쓰는 조작, 로비의 사람들.
import { useSignal } from '@preact/signals';
import { LABELS, LOBBY } from '@/data';
import { actionLabel, actionSection, BINDABLE } from '@/input/actions';
import { Icon, KeyHint, Panel, Section, Tabs } from '../components';
import { useStore } from '../context';
import { LOBBY_TEXT } from './text';

const H = LABELS.help, T = LOBBY_TEXT.help;
type Tab = 'rules' | 'keys' | 'people';

export function HelpPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), tab = useSignal<Tab>('rules'), touch = store.device.value === 'touch';
  const sections = new Map<string, typeof BINDABLE[number][]>();
  for (const a of BINDABLE) sections.set(actionSection(a), [...(sections.get(actionSection(a)) ?? []), a]);
  return (
    <Panel title={H.heading} icon="ui/icon/info" size="lg" onClose={onClose} class="lb-panel lb-help" bodyId="lb-help"
      tabs={<Tabs label={H.heading} value={tab.value} onChange={(v) => { tab.value = v; }} panelId="lb-help" tabs={[{ id: 'rules', label: H.heading }, { id: 'keys', label: T.controls }, { id: 'people', label: T.npcs }]} />}>
      {tab.value === 'rules' && (
        <div class="lb-help-rules">
          {H.sections.map((s) => (
            <Section key={s.title} heading={s.title} skin="parchment"><p>{s.text}</p></Section>
          ))}
        </div>
      )}
      {tab.value === 'keys' && (
        <div class="ts-col">
          {touch && <p class="ts-goldtext">{T.touch}</p>}
          <div class="lb-help-keys">
            {[...sections].map(([sec, list]) => (
              <Section key={sec} heading={sec}>
                <dl class="lb-help-keylist">{list.map((a) => <div key={a}><dt>{actionLabel(a)}</dt><dd><KeyHint action={a} touch="tap" /></dd></div>)}</dl>
              </Section>
            ))}
          </div>
        </div>
      )}
      {tab.value === 'people' && (
        <div class="lb-help-people">
          {LOBBY.npcs.map((n) => (
            <Section key={n.id} class="lb-npc-card">
              <Icon id={n.art} scale={2} />
              <div class="ts-col"><span class="ts-goldtext">{n.name}</span><small>{n.job}</small><p class="ts-text-sm">{n.first}</p></div>
            </Section>
          ))}
        </div>
      )}
    </Panel>
  );
}
