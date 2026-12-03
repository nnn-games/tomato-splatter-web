// 화면의 뿌리: 화면(제목·만들기·로비·로딩·판·결과)과 창을 고르고, 확인 창·알림·배너·끌기 그림 같은 전역 덧그림을 둔다.
import './lobby/lobby.css';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { AppActions, AppQueries, AppStore, PanelId } from '@/app/contract';
import { LOBBY } from '@/data';
import { Banner, ConfirmDialog, Icon, ToastStack, UiProvider } from './components';
import type { UiSound } from './context';
import { useActions, useStore } from './context';
import { cx, fill } from './format';
import { AchievementsPanel } from './lobby/Achievements';
import { AltarPanel } from './lobby/Altar';
import { CharacterPanel } from './lobby/Character';
import { CodexPanel } from './lobby/Codex';
import { DragGhost } from './lobby/drag';
import { HelpPanel } from './lobby/Help';
import { InventoryPanel } from './lobby/Inventory';
import { LabPanel } from './lobby/Lab';
import { LobbyHud } from './lobby/LobbyHud';
import { LobbyMenu } from './lobby/Menu';
import { MerchantPanel } from './lobby/Merchant';
import { PortalPanel } from './lobby/Portal';
import { RecordsPanel } from './lobby/Records';
import { RecoveryHost } from './lobby/Recovery';
import { SettingsPanel } from './lobby/Settings';
import { StashPanel } from './lobby/Stash';
import { LOBBY_TEXT } from './lobby/text';
import { TrainingPanel } from './lobby/Training';
import { ResultScreen, RunScreen } from './run';
import type { ViewCamera } from './run/view';
import { CreateScreen } from './title/Create';
import { BootScreen, LoadingScreen, TitleScreen } from './title/Title';

export interface AppProps {
  store: AppStore; actions: AppActions; queries: AppQueries; sfx?: (id: UiSound) => void;
  /** 전장 렌더 카메라(선택, renderer.camera). 없으면 판 화면이 카메라 자리를 어림한다 */
  camera?: ViewCamera | null;
}

export function App({ store, actions, queries, sfx, camera }: AppProps) {
  return (
    <UiProvider store={store} actions={actions} queries={queries} sfx={sfx} camera={camera}>
      <Screens />
    </UiProvider>
  );
}

/** 결과 창이 성장·전리품·품삯을 모아 보이므로 알림은 문제만 띄운다 */
const RESULT_TOASTS = ['bad'] as const;

function Screens() {
  const store = useStore(), screen = store.screen.value, panel = store.panel.value;
  // 창이 열리면 알림 층이 창 머리·탭·닫기를 덮지 않게 자리를 옮긴다(lobby.css .app-panel)
  const panelOpen = panel !== null && screen !== 'boot' && screen !== 'loading' && !(panel === 'pause' && screen === 'run');
  return (
    <div class={cx('app-root', `app-${screen}`, panelOpen && 'app-panel')}>
      {screen === 'boot' && <BootScreen />}
      {screen === 'title' && <TitleScreen />}
      {screen === 'create' && <CreateScreen />}
      {screen === 'lobby' && <LobbyHud />}
      {screen === 'loading' && <LoadingScreen />}
      {screen === 'run' && <RunScreen />}
      {screen === 'result' && <ResultScreen />}
      <PanelHost />
      <RecoveryHost />
      {/* 판 화면은 배너와 알림을 스스로 그린다. 창이 열린 동안은 창에서 한 일의 대답만 여기 뜨고, 나머지는 보관했다가 창이 닫히면 이어서 보인다 */}
      {screen !== 'run' && <Banner />}
      {(screen !== 'run' || panelOpen) && <ToastStack only={screen === 'result' ? RESULT_TOASTS : undefined} hold={panelOpen} scope={screen} />}
      <ConfirmDialog />
      <DragGhost />
    </div>
  );
}

/** 지금 열린 창. 메뉴(일시정지)에서 연 창을 닫으면 메뉴로 돌아간다 */
function PanelHost() {
  const store = useStore(), actions = useActions(), panel = store.panel.value, screen = store.screen.value;
  const from = useRef<{ panel: PanelId | null; back: PanelId | null }>({ panel: null, back: null });
  if (from.current.panel !== panel) {
    from.current = { panel, back: from.current.panel === 'pause' && panel !== null && panel !== 'pause' ? 'pause' : panel === null ? null : from.current.back };
  }
  if (!panel || screen === 'boot' || screen === 'loading') return null;
  // 판 안의 일시정지는 판 화면이 그린다
  if (panel === 'pause' && screen === 'run') return null;
  const back = from.current.back;
  const close = (): void => actions.openPanel(back && back !== panel ? back : null);
  let body: ComponentChildren;
  switch (panel) {
    case 'inventory': body = <InventoryPanel onClose={close} />; break;
    case 'character': body = <CharacterPanel onClose={close} />; break;
    case 'stash': body = <StashPanel onClose={close} />; break;
    case 'altar': body = <AltarPanel onClose={close} />; break;
    case 'merchant': body = <MerchantPanel onClose={close} />; break;
    case 'portal': body = <PortalPanel onClose={close} />; break;
    case 'training': body = <TrainingPanel onClose={close} />; break;
    case 'codex': body = <CodexPanel onClose={close} />; break;
    case 'records': body = <RecordsPanel onClose={close} />; break;
    case 'achievements': body = <AchievementsPanel onClose={close} />; break;
    case 'settings': body = <SettingsPanel onClose={close} />; break;
    case 'lab': body = <LabPanel onClose={close} />; break;
    case 'help': body = <HelpPanel onClose={close} />; break;
    case 'pause': body = <LobbyMenu onClose={close} />; break;
  }
  return (
    <div class={cx('ts-backdrop lb-host', screen === 'run' && 'lb-host-run')} data-ui
      onPointerDown={(e) => { (e.currentTarget as HTMLElement).dataset.down = e.target === e.currentTarget ? '1' : ''; }}
      onClick={(e) => {
        // 바깥을 눌렀다 떼면 닫는다(안에서 눌러 밖에서 뗀 것은 아니다)
        const host = e.currentTarget as HTMLElement;
        if (e.target === host && host.dataset.down === '1') close();
      }}>
      {screen === 'lobby' && <NpcLine />}
      {body}
    </div>
  );
}

/** 창을 연 NPC의 말 한 줄. 창 위에 걸린다(docs/08 로비) */
function NpcLine() {
  const prompt = useStore().prompt.value, npc = prompt?.npc ? LOBBY.npcs.find((n) => n.id === prompt.npc) : undefined;
  if (!npc || !prompt?.line) return null;
  return (
    <div class="lb-npcline" role="status" aria-label={fill(LOBBY_TEXT.npc.says, { name: npc.name })}>
      <span class="lb-npcline-face"><Icon id={`${npc.art}/talk`} scale={2} /></span>
      <p><b>{npc.name}</b><span>{prompt.line}</span></p>
    </div>
  );
}
