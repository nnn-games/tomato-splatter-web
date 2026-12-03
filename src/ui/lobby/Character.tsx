// 캐릭터 창: 레벨과 경험치, 능력치 점수 배분(1점·5점), 되돌리기, 두 벌의 능력치 표.
import { useSignal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { LABELS, LEVEL_CAP, respecCost, STAT_TEXT, xpToNext } from '@/data';
import { Bar, Button, Gold, Icon, Panel, Portrait, Section, Tabs, Tooltip } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtInt, fmtShort } from '../format';
import { useRoving, useSave } from '../hooks';
import { useReport } from './items';
import { heroXpPct } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.character;
const ATTRS = ['strength', 'dexterity', 'vitality', 'spirit'] as const;

export function CharacterPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), q = useQueries(), report = useReport(), save = useSave(), set = useSignal<0 | 1>(save?.activeSet ?? 0), rowsRef = useRef<HTMLDivElement>(null);
  useRoving(rowsRef, '.lb-attr-btn');
  if (!save) return null;
  const lobby = store.screen.value === 'lobby';
  const rows = q.sheet(set.value), cost = respecCost(save.level), spent = ATTRS.reduce((s, a) => s + save.attributes[a], 0);
  // 능력치 표의 첫 줄들(레벨·경험치·네 능력치)은 위 칸이 이미 보여 준다
  const attrRows = new Map(rows.filter((r) => r.group === '캐릭터').map((r) => [r.label, r]));
  const groups = new Map<string, typeof rows>();
  for (const r of rows) {
    if (r.group === '캐릭터') continue;
    groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  }
  const respec = (): void => {
    actions.confirm(`${LABELS.character.respecAsk}${cost > 0 ? ` (${fill(LABELS.character.respecCost, { gold: fmtInt(cost) })})` : ''}`, () => void report(actions.respec()), LABELS.character.respec, LABELS.common.cancel);
  };
  const respecWhy = !lobby ? T.lobbyOnly : spent === 0 ? T.nothing : cost > save.gold ? LABELS.altar.poor : false;
  return (
    <Panel title={LABELS.character.heading} icon="ui/icon/person" size="lg" onClose={onClose} class="lb-panel lb-char" target="ui:character" aside={<Gold amount={save.gold} />}>
      <div class="lb-char-grid">
        <div class="ts-col">
          <Section>
            <div class="lb-char-head">
              <Portrait look={save.look} level={save.level} scale={3} label={save.name} />
              <div class="ts-col ts-grow">
                <p class="ts-text-lg">{save.name}</p>
                <p class="ts-dimtext">{fill(T.level, { n: save.level })}</p>
              </div>
            </div>
            {/* 경험치 막대는 초상 옆이 아니라 칸 너비 전체를 쓰고, 큰 수는 줄여 쓴다(13.7만) */}
            <Tooltip tip={save.level >= LEVEL_CAP ? undefined : fill(LABELS.character.xp, { a: fmtInt(save.xp), b: fmtInt(xpToNext(save.level)) })}>
              <div class="lb-char-xp" tabIndex={0}>
                <Bar kind="xp" label={LABELS.common.level} value={heroXpPct(save)} size="sm" text={save.level >= LEVEL_CAP ? LABELS.character.maxLevel : fill(LABELS.character.xp, { a: fmtShort(save.xp), b: fmtShort(xpToNext(save.level)) })} />
              </div>
            </Tooltip>
          </Section>
          <Section heading={T.attributes} aside={<span class={cx('ts-num', save.points > 0 ? 'ts-goldtext lb-pulse' : 'ts-dimtext')}>{fill(LABELS.character.points, { n: save.points })}</span>}>
            <div ref={rowsRef} class="lb-attrs">
              {ATTRS.map((a) => {
                const row = attrRows.get(STAT_TEXT[a].label), none = save.points <= 0 ? T.noPoints : false;
                return (
                  <div key={a} class="lb-attr">
                    <Tooltip tip={STAT_TEXT[a].tooltip}><span class="lb-attr-name"><Icon id={`icon/stat/${a}`} />{STAT_TEXT[a].label}</span></Tooltip>
                    {/* 합계 옆의 (+n)은 내가 나눈 점수. 머리글 없는 두 숫자로 읽히지 않게 꼴과 툴팁으로 밝힌다 */}
                    <span class="lb-attr-val ts-num">{row?.value ?? save.attributes[a]}</span>
                    <Tooltip tip={fill(T.allotted, { n: save.attributes[a] })}>
                      <span class="lb-attr-base ts-dimtext ts-num" aria-label={fill(T.allotted, { n: save.attributes[a] })}>{save.attributes[a] > 0 ? fill(T.allottedShort, { n: save.attributes[a] }) : ''}</span>
                    </Tooltip>
                    <Button size="sm" class="lb-attr-btn" disabled={none} label={fill(T.allot, { stat: STAT_TEXT[a].label, n: 1 })} onClick={() => report(actions.allocate(a, 1), null)}>{LABELS.character.add}</Button>
                    <Button size="sm" class="lb-attr-btn" disabled={none} label={fill(T.allot, { stat: STAT_TEXT[a].label, n: Math.min(5, save.points) })} onClick={() => report(actions.allocate(a, Math.min(5, save.points)), null)}>{LABELS.character.addMany}</Button>
                  </div>
                );
              })}
            </div>
            <div class="ts-row ts-row-between lb-respec">
              <span class="ts-text-sm ts-dimtext">{cost === 0 ? LABELS.character.respecFree : fill(LABELS.character.respecCost, { gold: fmtInt(cost) })}</span>
              <Button size="sm" kind="danger" icon="ui/icon/refresh" disabled={respecWhy} onClick={respec}>{LABELS.character.respec}</Button>
            </div>
          </Section>
        </div>
        <Section heading={T.sheet} class="lb-sheet" aside={<Tabs small label={T.sheet} value={String(set.value)} onChange={(v) => { set.value = v === '1' ? 1 : 0; }} tabs={[{ id: '0', label: LABELS.bag.set1 }, { id: '1', label: LABELS.bag.set2 }]} />}>
          {groups.size === 0 ? <p class="ts-empty">{T.empty}</p> : [...groups].map(([g, list]) => (
            <div key={g} class="lb-sheet-group">
              <h4 class="lb-sheet-head">{g}</h4>
              <dl class="lb-sheet-rows">
                {list.map((r) => (
                  <Tooltip key={r.label} tip={r.tip}>
                    <div class="lb-sheet-row" tabIndex={r.tip ? 0 : undefined}><dt>{r.label}</dt><dd class="ts-num">{r.value}</dd></div>
                  </Tooltip>
                ))}
              </dl>
            </div>
          ))}
        </Section>
      </div>
    </Panel>
  );
}
