// 갈림길: 보스를 넘긴 뒤 더 깊이 갈지 돌아갈지. 이번 구간의 성과, 보스와 수확 상자에서 나온 것, 다음 구간의 예고.
import type { ComponentChildren } from 'preact';
import type { SaveData, World } from '@/core/contracts';
import { DB, FIRST_RUN, LABELS } from '@/data';
import { Button, Gauge, Gold, Grid, Icon, ItemSlot, Panel, Section } from '../components';
import { useActions } from '../context';
import { fill, fmtClock, fmtInt, fmtPct } from '../format';
import type { RunLedger } from './ledger';
import { chestArt, harvestView, isFirstRunWorld, nextBandView } from './model';
import { RUN_TEXT } from './text';

const T = RUN_TEXT.checkpoint;

export function Checkpoint({ world, save, ledger, bubble }: { world: World; save: SaveData | null; ledger: RunLedger; bubble?: ComponentChildren }) {
  const actions = useActions(), h = harvestView(world.harvest), band = ledger.bandStats(world), gains = ledger.bossGains(world, save), next = nextBandView(world);
  const first = isFirstRunWorld(world, save) && FIRST_RUN.suggestWithdraw;
  const goOn = <Button key="on" kind={first ? 'normal' : 'primary'} size="lg" autoFocus={!first} onClick={() => actions.continueRun()}>{LABELS.checkpoint.goOn}</Button>;
  const back = <Button key="back" kind={first ? 'primary' : 'normal'} size="lg" autoFocus={first} onClick={() => actions.withdraw()}>{LABELS.checkpoint.withdraw}</Button>;
  const nothing = gains !== null && gains.items.length + gains.runes.length + gains.gems.length + gains.potions.length === 0 && gains.gold <= 0;
  return (
    <div class="rs-overlay rs-overlay-soft rs-checkpoint" data-ui>
      {bubble && <div class="rs-overlay-bubble">{bubble}</div>}
      <Panel title={fill(LABELS.checkpoint.heading, { wave: world.wave })} size="lg" scope class="rs-checkpoint-panel"
        footer={
          // 안내('choose')가 가리키는 것은 고를 단추 줄이다. 판 전체를 밝히면 바깥 금색 테가 안내가 뜬 판에서만 생겨 다른 판처럼 보였다
          <div class="rs-choice" data-target="ui:checkpoint">
            {/* 순서는 늘 같다(왼쪽 돌아간다, 오른쪽 더 깊이). 권하는 쪽은 색(주 단추)과 첫 포커스로만 알린다. 판마다 자리가 바뀌면 손이 헷갈린다 */}
            {[back, goOn].map((b) => (
              <div key={b.key} class="rs-choice-col">
                {b}
                <small>{b.key === 'on' ? LABELS.checkpoint.goOnHint : LABELS.checkpoint.withdrawHint}</small>
              </div>
            ))}
          </div>
        }>
        <div class="rs-cp-grid">
          <Section heading={T.band} class="rs-cp-band">
            <div class="rs-cp-chest">
              <Icon id={`icon/loot/chest${chestArt(h.tierIndex)}_open`} scale={2} />
              <div>
                <p class="ts-goldtext ts-text-lg">{h.tier.name}</p>
                <p class="ts-dimtext">{h.tier.text}</p>
              </div>
            </div>
            <Gauge kind="harvest" value={h.value} label={T.harvest} marks={h.marks} text={fill(T.harvest, { pct: fmtPct(h.value, 0) })} />
            {band && <p>{fill(LABELS.checkpoint.bandMul, { kills: fmtInt(band.kills), time: fmtClock(band.time) })}</p>}
            {band && <p class="rs-cp-secured"><Icon id="ui/icon/coin" />{fill(LABELS.checkpoint.secured, { gold: fmtInt(band.gold) })}</p>}
          </Section>
          <Section heading={fill(T.chest, { name: h.tier.name })} class="rs-cp-loot">
            {!gains ? <p class="ts-empty">{T.unknown}</p> : nothing ? <p class="ts-empty">{T.nothing}</p> : (
              <>
                <Grid label={fill(T.chest, { name: h.tier.name })}>
                  {gains.items.map((it) => <ItemSlot key={it.uid} item={it} />)}
                  {gains.runes.map((r) => <ItemSlot key={r.id} icon={`icon/rune/${r.id}`} name={`${DB.runes.get(r.id)?.name ?? r.id} 룬`} quality="runeword" count={r.n} />)}
                  {gains.gems.map((g) => <ItemSlot key={g.id} icon={`icon/gem/${g.id}`} name={DB.gems.get(g.id)?.name ?? g.id} quality="magic" count={g.n} />)}
                  {gains.potions.map((p) => <ItemSlot key={p.id} icon={`icon/potion/${p.id}`} name={DB.potions.get(p.id)?.name ?? p.id} count={p.n} />)}
                </Grid>
                {gains.gold > 0 && <p class="ts-row rs-cp-gold">{LABELS.common.gold}<Gold amount={gains.gold} /></p>}
              </>
            )}
          </Section>
          <Section heading={LABELS.checkpoint.nextBand} aside={<span class="ts-dimtext rs-cp-deeper">{T.deeper}</span>} class="rs-cp-next">
            <div class="rs-cp-boss">
              <span class="rs-cp-face"><Icon id={next.boss.icon} /></span>
              <div>
                <p>{fill(T.nextBoss, { wave: next.wave, name: next.boss.name })}</p>
                <p class="ts-dimtext">{next.boss.title}</p>
                <p class="ts-dimtext">{fill(T.level, { n: next.level })}</p>
              </div>
            </div>
            {next.uniques.length > 0 && <p><span class="ts-dimtext">{T.uniques}</span> <span style={{ color: 'var(--q-unique)' }}>{next.uniques.join(', ')}</span></p>}
            {next.sets.length > 0 && <p><span class="ts-dimtext">{T.set}</span> <span style={{ color: 'var(--q-set)' }}>{next.sets.join(', ')}</span></p>}
            {first && <p class="ts-goldtext">{T.firstHint}</p>}
          </Section>
        </div>
      </Panel>
    </div>
  );
}
