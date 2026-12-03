// 쓰러짐: 동료가 있으면 시간이 흐르며 일으켜 주기를 기다리고(아래 띠), 혼자면 시간이 멈추고 부활 씨앗·포기·부활 희망을 고른다.
import type { ComponentChildren, RefObject } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { SaveData, World } from '@/core/contracts';
import { LABELS } from '@/data';
import { Bar, Button, Icon, Panel } from '../components';
import { useActions } from '../context';
import { cx, fill, fmtInt, fmtPct } from '../format';
import { useFocusScope } from '../hooks';
import { downView } from './model';
import { RUN_TEXT } from './text';

const T = RUN_TEXT.down;

/** 동료를 기다리는 동안의 띠. 시간은 흐르고 화면을 덮지 않는다 */
export function DownedBar({ world, save }: { world: World; save: SaveData | null }) {
  const v = downView(world, save), actions = useActions(), ref = useRef<HTMLDivElement>(null);
  useFocusScope(ref as RefObject<HTMLElement>, { autoFocus: false });
  return (
    <div ref={ref} class="rs-downed rs-glass" role="status" aria-live="polite" tabIndex={-1} data-ui>
      <p class="rs-downed-title sh-ol">{LABELS.down.heading}</p>
      <p class="sh-ol">{v.revive > 0 ? RUN_TEXT.hud.allyRaise : fill(LABELS.down.waiting, { sec: Math.ceil(v.waiting) })}</p>
      <Bar kind="train" value={v.revive} label={T.progress} size="sm" />
      <small class="sh-ol">{T.waitingHint}</small>
      {v.canSeed && <Button size="sm" kind="primary" icon="icon/loot/seed" target="ui:revive" onClick={() => actions.revive()}>{`${LABELS.down.seed} · ${fill(LABELS.down.seedLeft, { n: v.seeds })}`}</Button>}
    </div>
  );
}

/** 혼자 쓰러졌을 때. 시간이 멈춘다 */
export function DeadPanel({ world, save, bubble }: { world: World; save: SaveData | null; bubble?: ComponentChildren }) {
  const v = downView(world, save), actions = useActions(), [wanted, setWanted] = useState(false);
  // 첫 판은 무료 부활을 쓴 뒤에도 "그냥 일어나기"로 둔다. 씨앗을 쓴 것처럼 읽히지 않게 한다(B32)
  const seedText = v.free || v.usedFree ? LABELS.down.free : LABELS.down.seed;
  const seedOff = v.off ?? false;
  return (
    <div class="rs-overlay rs-overlay-dead" data-ui>
      {bubble && <div class="rs-overlay-bubble">{bubble}</div>}
      <Panel title={LABELS.down.heading} size="sm" scope role="alertdialog" class="rs-dead-panel"
        footer={
          <div class="rs-dead-acts">
            <Button kind="primary" size="lg" block icon="icon/loot/seed" disabled={seedOff} autoFocus={v.canSeed} target="ui:revive" onClick={() => actions.revive()}>{seedText}</Button>
            <Button kind="danger" block autoFocus={!v.canSeed} onClick={() => actions.giveUp()}>{LABELS.down.giveUp}</Button>
          </div>
        }>
        <div class="rs-dead">
          <Icon id="icon/loot/seed" scale={2} class={cx('rs-dead-seed', !v.canSeed && 'ts-dim')} />
          <p class="ts-goldtext">{v.free ? T.firstFree : v.canSeed ? fill(LABELS.down.seedLeft, { n: v.seeds }) : v.off}</p>
          {v.canSeed && !v.free && <p class="ts-dimtext">{T.seedHint}</p>}
          {v.usedFree && <p class="ts-dimtext">{T.seedKept}</p>}
          <div class="rs-dead-stakes">
            <p class="ts-bad">{fill(LABELS.down.lost, { harvest: fmtPct(v.harvest, 0), gold: fmtInt(v.bandGold) })}</p>
            <p class="ts-good">{fill(LABELS.down.kept, { n: v.kept })}</p>
          </div>
          <button type="button" class={cx('rs-want', wanted && 'rs-want-on')} aria-pressed={wanted} onClick={() => {
            if (wanted) return;
            setWanted(true);
            actions.wantRevive();
          }}>
            <Icon id={wanted ? 'ui/icon/check' : 'ui/icon/fav'} />
            <span>{wanted ? LABELS.down.wanted : LABELS.down.want}</span>
          </button>
          <small class="ts-dimtext">{LABELS.down.wantHint}</small>
        </div>
      </Panel>
    </div>
  );
}
