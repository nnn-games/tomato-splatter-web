// 로비의 메뉴(일시정지 자리): 창 바로 가기, 설정·도움말·실험실, 제목으로.
import type { PanelId } from '@/app/contract';
import { LABELS } from '@/data';
import type { ActionId } from '@/input/actions';
import { Button, Panel } from '../components';
import { useActions, useStore } from '../context';
import { keyClass } from './keys';
import { LOBBY_TEXT } from './text';

const M = LOBBY_TEXT.menu;
const LINKS: readonly { panel: PanelId; label: string; icon: string; action?: ActionId }[] = [
  { panel: 'inventory', label: LOBBY_TEXT.hud.bag, icon: 'ui/icon/bag', action: 'inventory' },
  { panel: 'character', label: LOBBY_TEXT.hud.character, icon: 'ui/icon/person', action: 'character' },
  { panel: 'codex', label: LOBBY_TEXT.hud.codex, icon: 'ui/icon/book', action: 'codex' },
  { panel: 'portal', label: LOBBY_TEXT.hud.portal, icon: 'ui/icon/map', action: 'map' },
  { panel: 'records', label: M.records, icon: 'ui/icon/flag' },
  { panel: 'achievements', label: M.achievements, icon: 'ui/star/full' },
  { panel: 'settings', label: LOBBY_TEXT.hud.settings, icon: 'ui/icon/gear' },
  { panel: 'help', label: LOBBY_TEXT.title.help, icon: 'ui/icon/info' },
];

export function LobbyMenu({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), lab = store.settings.value.lab;
  return (
    <Panel title={M.heading} icon="ui/icon/home" size="sm" onClose={onClose} class="lb-panel lb-menu"
      footer={<Button kind="danger" icon="ui/icon/home" onClick={() => actions.confirm(M.toTitleAsk, () => actions.toTitle(), M.toTitle, LABELS.common.cancel)}>{M.toTitle}</Button>}>
      <div class="lb-menu-list">
        <Button kind="primary" size="lg" block autoFocus onClick={onClose}>{M.resume}</Button>
        {/* 메뉴가 열려 있으면 패드는 ui 배치다. 묶인 단추가 없는 행동(캐릭터·도감 등)은 키 그림을 숨긴다 */}
        {LINKS.map((l) => <Button key={l.panel} block icon={l.icon} action={l.action} class={keyClass(store.device.value, l.action, true)} onClick={() => actions.openPanel(l.panel)}>{l.label}</Button>)}
        {lab && <Button block icon="ui/icon/flag" onClick={() => actions.openPanel('lab')}>{M.lab}</Button>}
      </div>
    </Panel>
  );
}
