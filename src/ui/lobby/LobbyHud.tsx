// 로비 HUD: 왼쪽 위 내 상태(레벨·경험치·골드·씨앗·점수), 든 무기 두 벌, 오른쪽 위 메뉴 단추, 다음 목표, 아래 상호작용 안내와 NPC의 말, 모집 줄.
import { useMemo, useState } from 'preact/hooks';
import type { PanelId } from '@/app/contract';
import type { EquipSlot, ItemInstance } from '@/core/contracts';
import { ECONOMY, LABELS, LEVEL_CAP, xpToNext } from '@/data';
import type { ActionId } from '@/input/actions';
import { Bar, Button, Gold, Icon, ItemSlot, KeyHint, Portrait, Tooltip } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtShort } from '../format';
import { useSave } from '../hooks';
import { TutorialBubble } from '../shared/TutorialBubble';
import { keyClass } from './keys';
import { GOAL_PANEL, heroXpPct, nextGoals, slotProgress, weaponMaxLevel, type Goal } from './model';
import { QueueStrip } from './Portal';
import { LOBBY_TEXT } from './text';

const H = LOBBY_TEXT.hud, G = LOBBY_TEXT.goals;
const MENU: readonly { panel: PanelId; label: string; icon: string; action?: ActionId; target?: string }[] = [
  { panel: 'inventory', label: H.bag, icon: 'ui/icon/bag', action: 'inventory', target: 'ui:inventory' },
  { panel: 'character', label: H.character, icon: 'ui/icon/person', action: 'character', target: 'ui:character' },
  { panel: 'codex', label: H.codex, icon: 'ui/icon/book', action: 'codex' },
  { panel: 'portal', label: H.portal, icon: 'ui/icon/map', action: 'map' },
  { panel: 'pause', label: H.menu, icon: 'ui/icon/gear', action: 'pause' },
];

/** 목표 판을 펼쳐 두었는지. 보는 사람의 편의라 이 브라우저에만 남기고, 막혀 있으면 접힌 채로 둔다 */
const GOALS_KEY = 'tomato.ui.goalsOpen';
const readGoalsOpen = (): boolean => {
  try {
    return window.localStorage.getItem(GOALS_KEY) === '1';
  } catch {
    return false;
  }
};
const writeGoalsOpen = (open: boolean): void => {
  try {
    window.localStorage.setItem(GOALS_KEY, open ? '1' : '0');
  } catch {
    /* 저장이 막힌 창: 이번 화면에서만 기억한다 */
  }
};

export function LobbyHud() {
  const store = useStore(), actions = useActions(), q = useQueries(), save = useSave(), rev = store.rev.value;
  const [goalsOpen, setGoalsOpen] = useState(readGoalsOpen);
  const prompt = store.prompt.value, panel = store.panel.value, queue = store.queue.value, training = store.training.value, touch = store.device.value === 'touch';
  const goals = useMemo((): Goal[] => {
    if (!save) return [];
    const weapon = (save.activeSet === 0 ? save.equip.weapon1 : save.equip.weapon2) ?? save.equip.weapon1 ?? save.equip.weapon2 ?? null;
    let runeword: string | null = null;
    for (const it of [save.equip.weapon1, save.equip.weapon2, ...save.bag, ...save.stash]) {
      if (!it || it.quality !== 'normal' || it.sockets < 2 || it.locked) continue;
      const ready = q.runewordsFor(it).find((r) => r.ready);
      if (ready) { runeword = ready.name; break; }
    }
    return nextGoals(save, { weapon, weaponName: weapon ? q.itemView(weapon).name : '', runeword, training: training?.active ?? false, trainingCapped: training?.capped ?? false });
  }, [save, rev, training]);
  if (!save) return null;
  const open = (p: PanelId): void => actions.openPanel(panel === p ? null : p);
  return (
    <div class={cx('lb-hud', touch && 'lb-touch', panel !== null && 'lb-paneled')} aria-hidden={panel !== null || undefined}>
      <div class="lb-tl">
      <section class="lb-me lb-glass" data-ui aria-label={save.name}>
        <button type="button" class="lb-me-face" data-target="hud:level" onClick={() => open('character')} aria-label={LOBBY_TEXT.hud.character}>
          <Portrait look={save.look} level={save.level} scale={2} label={save.name} />
          {save.points > 0 && <span class="lb-badge lb-pulse">{fill(H.points, { n: save.points })}</span>}
        </button>
        <div class="lb-me-body">
          <p class="lb-me-name"><span class="lb-me-nick">{save.name}</span><small>{LABELS.common.level} {save.level}</small></p>
          <Bar kind="xp" size="sm" label={LABELS.common.level} value={heroXpPct(save)} text={save.level >= LEVEL_CAP ? LABELS.character.maxLevel : `${fmtShort(save.xp)} / ${fmtShort(xpToNext(save.level))}`} />
          <p class="lb-me-wallet">
            <Gold amount={save.gold} short />
            <Tooltip tip={fill(H.seeds, { n: save.reviveTokens })}><span class="lb-seed" tabIndex={0}><Icon id="icon/motif/flower" class="lb-mini" label={fill(H.seeds, { n: save.reviveTokens })} /><span class="ts-num">{save.reviveTokens}</span></span></Tooltip>
            <span class={cx('ts-num lb-bagcount', save.bag.length >= ECONOMY.bag && 'ts-bad')}><Icon id="ui/icon/bag" />{save.bag.length}/{ECONOMY.bag}</span>
          </p>
        </div>
      </section>
      <WeaponSets />
      </div>
      <nav class="lb-menubar" data-ui aria-label={H.menu}>
        {MENU.map((m) => (
          <Button key={m.panel} kind="ghost" icon={m.icon} action={m.action} class={keyClass(store.device.value, m.action, panel !== null)} target={m.target} pressed={panel === m.panel} label={m.label} onClick={() => open(m.panel)}>
            {m.panel === 'character' && save.points > 0 ? <span class="lb-dot" aria-hidden="true" /> : undefined}
          </Button>
        ))}
      </nav>
      {/* 안내 쪽지가 떠 있으면 목표는 숨긴다(할 일을 둘 다 말하지 않는다). 접으면 첫 목표 한 줄만 남는다 */}
      {goals.length > 0 && !queue && !store.tutorial.value && (
        <aside class={cx('lb-goals lb-glass', !goalsOpen && 'lb-goals-closed')} data-ui aria-label={H.goals}>
          <button type="button" class="lb-goals-head" aria-expanded={goalsOpen} title={goalsOpen ? H.goalsLess : H.goalsMore}
            onClick={() => { setGoalsOpen(!goalsOpen); writeGoalsOpen(!goalsOpen); }}>
            <h3>{H.goals}</h3>
            {goals.length > 1 && <span class="lb-goals-n ts-num">{goals.length}</span>}
            <Icon id={goalsOpen ? 'ui/icon/up' : 'ui/icon/down'} label={goalsOpen ? H.goalsLess : H.goalsMore} />
          </button>
          <ul>
            {/* 누르면 그 일을 하는 창이 열린다(품삯은 걸어가지 않아도 받는다) */}
            {(goalsOpen ? goals : goals.slice(0, 1)).map((g, i) => (
              <li key={i}>
                <button type="button" class="lb-goal" title={H.goalOpen} onClick={() => actions.openPanel(GOAL_PANEL[g.kind])}><Icon id={GOAL_ICON[g.kind]} /><span>{fill(G[g.kind], g.vars)}</span></button>
              </li>
            ))}
          </ul>
          {goalsOpen && training?.active && training.weapon && (
            <p class={cx('lb-train-line ts-text-sm', training.capped && 'ts-goldtext')}>
              <Icon id="ui/icon/time" />{training.capped ? fill(H.trainingCapped, { weapon: training.weapon }) : fill(H.training, { weapon: training.weapon, level: training.level, cap: training.cap })}
            </p>
          )}
        </aside>
      )}
      <div class="lb-bottom">
        {/* 창이 열린 동안 쪽지는 숨긴다(어둠 막 뒤로 흐리게 비쳤다). 그려 둔 채라 가리키는 창 요소의 맥박은 이어지고, 닫으면 그대로 다시 보인다(lobby.css .lb-paneled) */}
        <TutorialBubble />
        {prompt && !panel && (
          <div class="lb-prompt" data-ui>
            {prompt.line && <p class="lb-prompt-line">{prompt.line}</p>}
            <p class="lb-prompt-act">
              <KeyHint action="interact" touch="tap" />
              <span>{prompt.label}</span>
            </p>
          </div>
        )}
        {queue && panel !== 'portal' && <QueueStrip queue={queue} />}
      </div>
    </div>
  );
}

const GOAL_ICON: Readonly<Record<Goal['kind'], string>> = {
  points: 'ui/icon/plus', reward: 'ui/star/full', runeword: 'ui/socket/rune', ultimate: 'ui/badge/ultimate', bag: 'ui/icon/bag', potion: 'icon/potion/P_LIFE_1', boss: 'ui/icon/skull', rank: 'ui/badge/rank1', arena: 'ui/icon/map', training: 'ui/icon/time',
};

/** 든 무기 두 벌. 든 벌을 밝히고 누르면 바꾼다 */
function WeaponSets() {
  const store = useStore(), actions = useActions(), q = useQueries(), save = store.save.value;
  if (!save) return null;
  const one = (set: 0 | 1) => {
    const slot: EquipSlot = set === 0 ? 'weapon1' : 'weapon2', item: ItemInstance | undefined = save.equip[slot], on = save.activeSet === set;
    return (
      <div class={cx('lb-wset', on && 'lb-wset-on')}>
        <small>{fill(H.set, { n: set + 1 })}</small>
        <ItemSlot item={item} placeholder="icon/base/sword1h_1_1" emptyLabel={set === 0 ? LABELS.bag.set1 : LABELS.bag.set2} progress={item ? slotProgress(item) : undefined} onPress={() => { if (!on) actions.swapSet(); else actions.openPanel('inventory'); }} />
        {item && on && (
          <span class="lb-wset-lv ts-text-sm" data-target="hud:weaponLevel">
            {fill(H.weaponLevel, { a: item.level, b: weaponMaxLevel(item) })}
            {item.ultimate && (() => {
              // 남은 레벨과 궁극 이름을 한 줄씩(한 줄에 몰면 궁극 이름이 말줄임으로 사라졌다). 각 줄은 넘치면 자른다
              const head = item.level >= weaponMaxLevel(item) ? H.ultOpen : fill(H.ultIn, { n: weaponMaxLevel(item) - item.level }), name = q.ultimateText(item.ultimate).name;
              const tone = item.level >= weaponMaxLevel(item) ? 'ts-goldtext' : 'ts-dimtext';
              return <><small class={tone} title={`${head} · ${name}`}>{head}</small><small class={tone} title={name}>{name}</small></>;
            })()}
          </span>
        )}
      </div>
    );
  };
  return (
    <section class="lb-wsets lb-glass" data-ui aria-label={H.swap}>
      {one(0)}
      <Button size="sm" kind="ghost" icon="ui/icon/refresh" action="swap" class={keyClass(store.device.value, 'swap', store.panel.value !== null)} label={`${H.swap} · ${H.swapHint}`} disabled={!save.equip.weapon1 || !save.equip.weapon2 ? LABELS.run.noSecond : false} onClick={() => actions.swapSet()} />
      {one(1)}
    </section>
  );
}
