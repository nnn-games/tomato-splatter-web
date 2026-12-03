// 훈련 창: 지금 든 무기, 훈련 상한까지의 막대, 시간당 경험치, 허수아비 여섯 가운데 하나에 맡기기·멈추기.
import { useRef } from 'preact/hooks';
import { LOBBY, TRAINING, TRAINING_TEXT, WEAPON_MAX_LEVEL } from '@/data';
import { Bar, Button, Icon, ItemSlot, Panel, Section } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtInt, fmtPct } from '../format';
import { useRoving, useSave } from '../hooks';
import { slotProgress, weaponMaxLevel } from './model';
import { LOBBY_TEXT } from './text';

const T = LOBBY_TEXT.training;
const DUMMIES = LOBBY.objects.filter((o) => o.kind === 'dummy');

export function TrainingPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), q = useQueries(), save = useSave(), view = store.training.value, ref = useRef<HTMLDivElement>(null);
  useRoving(ref, '.lb-dummy');
  if (!save) return null;
  const set = save.activeSet, weapon = save.equip[set === 0 ? 'weapon1' : 'weapon2'] ?? save.equip[set === 0 ? 'weapon2' : 'weapon1'];
  const lobby = store.screen.value === 'lobby';
  const max = weapon ? weaponMaxLevel(weapon) : WEAPON_MAX_LEVEL.normal;
  const cap = view?.cap ?? 0;
  const capOff = cap <= 0;
  return (
    <Panel title={TRAINING_TEXT.title} icon="ui/icon/time" size="lg" onClose={onClose} class="lb-panel lb-train">
      <div class="lb-train-grid">
        <Section heading={T.weapon}>
          {!weapon ? <p class="ts-empty">{T.noWeapon}</p> : (
            <div class="ts-col">
              <div class="lb-train-head">
                <ItemSlot item={weapon} size="lg" progress={slotProgress(weapon)} />
                <div class="ts-col ts-grow">
                  <p class="ts-text-lg" style={{ color: `var(--q-${weapon.quality})` }}>{q.itemView(weapon).name}</p>
                  <p class="ts-text-sm ts-dimtext">{fill(LOBBY_TEXT.hud.weaponLevel, { a: weapon.level, b: max })}</p>
                </div>
              </div>
              <Bar kind="train" label={T.weapon} value={(weapon.level - 1 + (view?.xpPct ?? 0)) / Math.max(1, max - 1)} mark={cap > 0 ? (cap - 1) / Math.max(1, max - 1) : undefined} size="md"
                text={view?.capped ? T.capped : fill(T.next, { a: weapon.level, b: max, pct: fmtPct(view?.xpPct ?? 0, 0) })} />
              <dl class="lb-train-facts">
                <div><dt>{T.capLabel}</dt><dd class="ts-num">{capOff ? TRAINING_TEXT.labOff : `${cap} / ${max}`}</dd></div>
                <div><dt>{T.perHourLabel}</dt><dd class="ts-num">{fmtInt(view?.perHour ?? 0)}</dd></div>
                {view && view.gained > 0 && <div><dt>{T.gainedLabel}</dt><dd class="ts-num">{fmtInt(view.gained)}</dd></div>}
              </dl>
              <p class="ts-text-sm ts-dimtext">{TRAINING_TEXT.offlineHint}</p>
            </div>
          )}
        </Section>
        <Section heading={T.dummies}>
          <div ref={ref} class="lb-dummies">
            {DUMMIES.map((d) => {
              const idx = d.index ?? 0, here = view?.active === true && view.dummy === idx;
              const why = !lobby ? LOBBY_TEXT.character.lobbyOnly : !weapon ? TRAINING_TEXT.noWeapon : capOff ? TRAINING_TEXT.labOff : view?.capped && !here ? TRAINING_TEXT.full : false;
              return (
                <div key={d.id} class={cx('lb-dummy-card', here && 'lb-dummy-on')}>
                  <Icon id={`${d.art}${here ? '_hit' : ''}`} scale={2} />
                  <span class="ts-col ts-grow"><span>{d.name}</span><small>{here ? T.here : T.idle}</small></span>
                  {here
                    ? <Button size="sm" class="lb-dummy" kind="danger" onClick={() => actions.stopTraining()}>{T.stop}</Button>
                    : <Button size="sm" class="lb-dummy" kind="primary" disabled={why} onClick={() => actions.startTraining(idx)}>{T.pick}</Button>}
                </div>
              );
            })}
          </div>
          <p class="ts-text-sm ts-dimtext">{fill(TRAINING_TEXT.hint, { max, cap: Math.max(1, Math.floor(max * TRAINING.capShare)) })}</p>
        </Section>
      </div>
    </Panel>
  );
}
