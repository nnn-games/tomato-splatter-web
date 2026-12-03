// 제목 화면: 로고(그림은 캔버스가 그린다) 아래 이어 하기·새로 시작·저장 불러오기·설정·도움말·실험실. 처음 켤 때의 기다림과 전장으로 가는 로딩 화면도 여기 있다.
import './title.css';
import { useSignal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { DB, LABELS, WEAPON_CLASS_NAME } from '@/data';
import { Bar, Button, Icon, Modal, Portrait, Spinner } from '../components';
import { useActions, useStore } from '../context';
import { cx, fill, fmtDate } from '../format';
import { useFocusScope, useSave } from '../hooks';
import { ImportBox } from '../lobby/Settings';
import { LOBBY_TEXT } from '../lobby/text';

const T = LOBBY_TEXT.title, L = LABELS.title;

export function TitleScreen() {
  const store = useStore(), actions = useActions(), save = useSave(), ref = useRef<HTMLDivElement>(null), importing = useSignal(false);
  const panelOpen = store.panel.value !== null || store.confirm.value !== null || importing.value;
  useFocusScope(ref, { active: !panelOpen, autoFocus: true });
  const weapon = save ? (save.activeSet === 0 ? save.equip.weapon1 : save.equip.weapon2) ?? save.equip.weapon1 : undefined;
  const cls = weapon ? DB.bases.get(weapon.base)?.weaponClass : undefined;
  const create = (): void => { store.screen.value = 'create'; };
  const fresh = (): void => {
    if (save) actions.confirm(L.eraseAsk, create, L.newGame, LABELS.common.cancel);
    else create();
  };
  return (
    <div class="tt-title" data-ui>
      <h1 class="ts-sr">{LABELS.game.title}</h1>
      <div class="tt-logo-space" aria-hidden="true" />
      <p class="tt-tagline">{LABELS.game.tagline}</p>
      <div ref={ref} class="tt-menu" role="menu" aria-label={LABELS.game.title} tabIndex={-1} data-noring>
        {save && (
          <button type="button" class="tt-continue" role="menuitem" data-autofocus onClick={() => actions.continueGame()}>
            <Portrait look={save.look} level={save.level} scale={2} />
            <span class="tt-continue-text">
              <span class="tt-continue-head">{L.continue}</span>
              <span class="ts-text-sm">{save.name} · {fill(T.saveLine, { level: save.level, weapon: cls ? WEAPON_CLASS_NAME[cls] : T.noWeapon })}</span>
              <small>{fill(T.lastPlayed, { date: fmtDate(save.updated) })}</small>
            </span>
            <Icon id="ui/chevron/right" />
          </button>
        )}
        <Button kind={save ? 'normal' : 'primary'} size="lg" block autoFocus={!save} icon="ui/icon/plus" onClick={fresh}>{L.newGame}</Button>
        <div class="tt-menu-row">
          <Button block icon="ui/icon/down" onClick={() => { importing.value = true; }}>{L.import}</Button>
          <Button block icon="ui/icon/gear" onClick={() => actions.openPanel('settings')}>{L.settings}</Button>
          <Button block icon="ui/icon/info" onClick={() => actions.openPanel('help')}>{T.help}</Button>
          {store.settings.value.lab && <Button block icon="ui/icon/flag" onClick={() => actions.openPanel('lab')}>{T.lab}</Button>}
        </div>
      </div>
      <footer class="tt-foot">
        <span>{LABELS.game.version}</span>
        <span>{LABELS.game.credit}</span>
      </footer>
      {importing.value && <ImportModal onClose={() => { importing.value = false; }} />}
    </div>
  );
}

function ImportModal({ onClose }: { onClose: () => void }) {
  const actions = useActions(), text = useSignal(''), err = useSignal<string | undefined>(undefined);
  return (
    <Modal title={T.importHeading} icon="ui/icon/down" size="md" onClose={onClose}>
      <p class="ts-text-sm ts-dimtext">{T.importHint}</p>
      <ImportBox value={text.value} error={err.value} onChange={(v) => { text.value = v; err.value = undefined; }}
        onLoad={(t) => {
          if (t.trim() === '') { err.value = T.empty; return; }
          const r = actions.importSave(t);
          if (!r.ok) { err.value = r.reason; return; }
          actions.say(r.message ?? LABELS.settings.importOk, 'good');
          onClose();
        }} />
    </Modal>
  );
}

/** 처음 켤 때 그림을 만드는 동안 */
export function BootScreen() {
  return (
    <div class="tt-boot" data-ui role="status">
      <Spinner label={LOBBY_TEXT.boot.loading} />
      <span>{LOBBY_TEXT.boot.loading}</span>
    </div>
  );
}

/** 전장으로 가는 동안: 전장 그림·이름·규칙과 알아 두면 좋은 것 한 줄 */
export function LoadingScreen() {
  const loading = useStore().loading.value;
  const arena = loading ? DB.arenas.get(loading.arena) : undefined;
  if (!loading) return <BootScreen />;
  const done = loading.progress >= 1;
  return (
    <div class="tt-loading" data-ui role="status" aria-live="polite" style={arena ? { '--glow': arena.palette.glow, '--fog': arena.palette.void } : undefined}>
      <div class="tt-loading-card">
        {arena && <Icon id={`icon/arena/${arena.id}`} scale={2} class="tt-loading-art" />}
        <h2 class="ts-text-title">{arena ? fill(LABELS.loading.heading, { arena: arena.name }) : LOBBY_TEXT.boot.loading}</h2>
        {arena && <p class="tt-loading-sub">{arena.title}</p>}
        {arena && <p class="tt-loading-rule"><b>{LOBBY_TEXT.loading.rule} · {arena.ruleName}</b> {arena.ruleText}</p>}
        <Bar kind="card" label={LOBBY_TEXT.boot.loading} value={loading.progress} size="md" text={done ? LABELS.loading.ready : `${Math.round(loading.progress * 100)}%`} class={cx(done && 'tt-loading-done')} />
        {loading.tip && <p class="tt-tip"><Icon id="ui/icon/info" /><span><small>{LOBBY_TEXT.loading.tip}</small>{loading.tip}</span></p>}
      </div>
    </div>
  );
}
