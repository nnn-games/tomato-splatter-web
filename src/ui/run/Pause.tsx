// 판 안의 일시정지: 가진 카드와 공명, 능력치, 장비 요약, 설정·도움말·나가기.
import { useState } from 'preact/hooks';
import type { EquipSlot, SaveData, World } from '@/core/contracts';
import { DB, LABELS, RANK_NAME, WEAPON_MAX_LEVEL } from '@/data';
import { Button, EquipSlotView, Grid, Icon, ItemSlot, Panel, rivalOf, Section, Tabs, Tooltip, type TipContent } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtClock, fmtInt, schoolVar } from '../format';
import { useSave } from '../hooks';
import { CardFace, cardFrame, RankStars } from '../shared/CardFace';
import { effectRank, resonanceViews, schoolBonus } from './model';
import { RUN_TEXT } from './text';

const T = RUN_TEXT.pause;
type Tab = 'cards' | 'stats' | 'gear';

/** store.panel이 'pause'이고 판 화면일 때 보인다 */
export function PausePanel() {
  const store = useStore(), actions = useActions(), world = store.world.value, save = useSave(), [tab, setTab] = useState<Tab>('cards');
  void store.hudTick.value;
  if (!world) return null;
  const arena = DB.arenas.get(world.cfg.arena);
  const close = (): void => actions.openPanel(null);
  const quit = (): void => actions.confirm(LABELS.run.quitAsk, () => actions.quitRun(), LABELS.run.quit, LABELS.common.cancel);
  return (
    <div class="ts-backdrop rs-pause-back" data-ui>
      <Panel title={LABELS.run.paused} icon="ui/icon/flag" size="lg" onClose={close} scroll={false} class="rs-pause"
        tabs={<Tabs<Tab> label={LABELS.run.paused} value={tab} onChange={setTab} panelId="rs-pause-body" tabs={[{ id: 'cards', label: T.tabs.cards, count: world.hero.cards.length }, { id: 'stats', label: T.tabs.stats }, { id: 'gear', label: T.tabs.gear }]} />}
        aside={<span class="rs-pause-where">{fill(T.arena, { arena: arena?.name ?? world.cfg.arena, rank: RANK_NAME[world.cfg.rank], wave: world.wave })}<small>{`${fill(T.time, { time: fmtClock(world.time) })} · ${fill(T.kills, { n: fmtInt(world.tally.kills) })}`}</small></span>}
        bodyId="rs-pause-body"
        footer={
          <>
            <Button kind="primary" autoFocus onClick={close}>{LABELS.run.resume}</Button>
            <Button icon="ui/icon/gear" onClick={() => actions.openPanel('settings')}>{T.settings}</Button>
            <Button icon="ui/icon/book" onClick={() => actions.openPanel('help')}>{T.help}</Button>
            <Button kind="danger" onClick={quit}>{LABELS.run.quit}</Button>
          </>
        }>
        <div class="rs-pause-body ts-scroll-in">
          {tab === 'cards' && <CardsTab world={world} />}
          {tab === 'stats' && <StatsTab set={world.hero.activeSet} />}
          {tab === 'gear' && save && <GearTab world={world} save={save} />}
        </div>
      </Panel>
    </div>
  );
}

function CardsTab({ world }: { world: World }) {
  const q = useQueries(), hero = world.hero, reso = resonanceViews(q.schoolProgress(world));
  return (
    <div class="rs-pause-cols">
      <Section heading={T.tabs.cards}>
        {hero.cards.length === 0 ? <p class="ts-empty">{T.noCards}</p> : (
          <ul class="rs-held">
            {hero.cards.map((c) => {
              const def = DB.cards.get(c.id);
              if (!def) return null;
              const er = effectRank(def, c.rank, schoolBonus(hero, def));
              const tip = (): TipContent => ({ body: () => <div class={cx('rs-cardtip sh-card', cardFrame(def))}><CardFace def={def} rank={c.rank} effect={er} compact /></div> });
              return (
                <li key={c.id}>
                  <Tooltip tip={tip}>
                    <button type="button" class="rs-held-card" style={{ '--sc': schoolVar(def.school) }}>
                      <Icon id={`icon/card/${def.id}`} />
                      <span class="rs-held-name">{def.name}</span>
                      <RankStars rank={c.rank} max={def.maxRank} />
                    </button>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      <Section heading={T.resonance}>
        {reso.length === 0 ? <p class="ts-empty">{T.noCards}</p> : reso.map((r) => (
          <div key={r.school} class="rs-reso-block" style={{ '--sc': schoolVar(r.school) }}>
            <p class="rs-reso-head"><Icon id={`icon/school/${r.school}`} scale={0.5} /><b style={{ color: schoolVar(r.school) }}>{r.def.name}</b><span>{fill(T.count, { n: r.count })}</span></p>
            {([2, 4, 6] as const).map((n) => {
              const def = DB.resonances.get(`${r.school}:${n}`);
              if (!def) return null;
              const on = r.count >= n;
              return (
                <p key={n} class={cx('rs-reso-line', on && 'rs-reso-on')}>
                  <Icon id={`icon/resonance/${r.school}/${n}`} scale={0.5} dim={!on} />
                  <span><b>{def.name}</b> <small>{on ? T.resonanceOn : fill(T.resonanceNext, { n })}</small><br />{def.desc}</span>
                </p>
              );
            })}
          </div>
        ))}
      </Section>
    </div>
  );
}

function StatsTab({ set }: { set: 0 | 1 }) {
  const q = useQueries(), rows = q.sheet(set);
  const groups: { name: string; rows: typeof rows }[] = [];
  for (const r of rows) {
    const g = groups.find((x) => x.name === r.group);
    if (g) g.rows.push(r);
    else groups.push({ name: r.group, rows: [r] });
  }
  return (
    <div class="rs-stats">
      {groups.map((g) => (
        <Section key={g.name} heading={g.name}>
          <dl class="rs-stat-list">
            {g.rows.map((r) => (
              <Tooltip key={r.label} tip={r.tip}>
                <div class="rs-stat-row" tabIndex={r.tip ? 0 : undefined}><dt>{r.label}</dt><dd class="ts-num">{r.value}</dd></div>
              </Tooltip>
            ))}
          </dl>
        </Section>
      ))}
    </div>
  );
}

const GEAR: readonly EquipSlot[] = ['helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
function GearTab({ world, save }: { world: World; save: SaveData }) {
  const set = world.hero.activeSet, other = set === 0 ? 1 : 0;
  const weapons: EquipSlot[] = [set === 0 ? 'weapon1' : 'weapon2', set === 0 ? 'shield1' : 'shield2'];
  const spare: EquipSlot[] = [other === 0 ? 'weapon1' : 'weapon2', other === 0 ? 'shield1' : 'shield2'];
  const slot = (s: EquipSlot) => {
    const item = save.equip[s];
    return <EquipSlotView key={s} slot={s} item={item ?? null} progress={item && DB.bases.get(item.base)?.slot === 'weapon' ? item.level / WEAPON_MAX_LEVEL[item.quality] : undefined} against={item ? rivalOf(save, item) : null} />;
  };
  return (
    <div class="rs-pause-cols">
      <Section heading={fill(T.set, { n: set + 1 })}><Grid label={fill(T.set, { n: set + 1 })}>{weapons.map(slot)}</Grid></Section>
      <Section heading={fill(T.set, { n: other + 1 })}><Grid label={fill(T.set, { n: other + 1 })}>{spare.map(slot)}</Grid></Section>
      <Section heading={T.tabs.gear}><Grid label={T.tabs.gear}>{GEAR.map(slot)}</Grid></Section>
      <Section heading={RUN_TEXT.result.potions}>
        <Grid label={RUN_TEXT.result.potions}>
          {world.hero.potions.map((p, i) => {
            const def = p ? DB.potions.get(p.id) : undefined;
            return def && p ? <ItemSlot key={i} icon={`icon/potion/${def.id}`} name={def.name} count={p.count} dim={p.count <= 0} /> : <ItemSlot key={i} emptyLabel={fill(RUN_TEXT.slot.potion, { n: i + 1 })} />;
          })}
        </Grid>
      </Section>
    </div>
  );
}
