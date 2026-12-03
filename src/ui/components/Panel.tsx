// 판: 나무 패널, 구역, 모달, 확인 창.
import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import { LABELS } from '@/data/labels';
import type { ActionId } from '@/input/actions';
import { useEnv, useStore } from '../context';
import { cx } from '../format';
import { useFocusScope } from '../hooks';
import { Button } from './Button';
import { Icon } from './Icon';
import { Scroll } from './List';
import { Portal } from './UiRoot';

export interface PanelProps {
  title?: string;
  icon?: string;
  skin?: 'wood' | 'plain' | 'parchment' | 'dark' | 'glass';
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  /** 있으면 닫기 단추가 생기고 Esc·패드 B로 닫힌다 */
  onClose?: () => void;
  /** 제목 아래 탭 줄 */
  tabs?: ComponentChildren;
  /** 제목 줄 오른쪽(골드 등) */
  aside?: ComponentChildren;
  footer?: ComponentChildren;
  /** 포커스를 안에 가둘지. 기본은 닫을 수 있는 판 */
  scope?: boolean;
  onAction?: (action: ActionId) => boolean;
  autoFocus?: boolean;
  /** false면 내용이 스스로 스크롤을 나눈다 */
  scroll?: boolean;
  modal?: boolean;
  role?: 'dialog' | 'alertdialog' | 'region';
  describedBy?: string;
  class?: string;
  /** 탭이 가리키는 내용의 id */
  bodyId?: string;
  target?: string;
  children?: ComponentChildren;
}
export function Panel({ title, icon, skin = 'wood', size = 'md', onClose, tabs, aside, footer, scope, onAction, autoFocus, scroll = true, modal, role = 'dialog', describedBy, class: cls, bodyId, target, children }: PanelProps) {
  const { sfx } = useEnv(), ref = useRef<HTMLElement>(null), id = useId();
  const close = onClose && ((): void => {
    sfx('ui.close');
    onClose();
  });
  useFocusScope(ref as RefObject<HTMLElement>, { active: scope ?? onClose !== undefined, onCancel: close, onAction, autoFocus });
  useEffect(() => { if (onClose) sfx('ui.open'); }, []);
  return (
    <section ref={ref} class={cx('ts-panel', `ts-panel-${skin}`, `ts-panel-${size}`, title && 'ts-panel-titled', cls)} role={role} tabIndex={-1} data-noring aria-modal={modal || undefined} aria-labelledby={title ? `${id}-t` : undefined} aria-describedby={describedBy} data-ui data-target={target}>
      {title && <h2 class="ts-plaque" id={`${id}-t`}>{icon && <Icon id={icon} />}<span>{title}</span></h2>}
      {(tabs || aside) && (
        <header class={cx('ts-panel-head', close && 'ts-panel-closable')}>
          {tabs && <div class="ts-panel-tabs">{tabs}</div>}
          {aside && <div class="ts-panel-aside">{aside}</div>}
        </header>
      )}
      {close && <button type="button" class="ts-close" aria-label={LABELS.common.close} onClick={close}><Icon id="ui/icon/cross" /></button>}
      {scroll ? <Scroll class="ts-panel-body" id={bodyId} label={title}>{children}</Scroll> : <div class="ts-panel-body ts-panel-fixed" id={bodyId}>{children}</div>}
      {footer && <footer class="ts-panel-foot">{footer}</footer>}
    </section>
  );
}

/** 판 안의 움푹한 구역. heading은 작은 제목 */
export function Section({ heading, aside, skin = 'inset', class: cls, children }: { heading?: string; aside?: ComponentChildren; skin?: 'inset' | 'dark' | 'parchment' | 'none'; class?: string; children?: ComponentChildren }) {
  return (
    <section class={cx('ts-section', `ts-section-${skin}`, cls)}>
      {(heading || aside) && <div class="ts-section-head">{heading && <h3>{heading}</h3>}{aside}</div>}
      {children}
    </section>
  );
}

/* ── 모달 ── */

export interface ModalProps extends Omit<PanelProps, 'modal' | 'scope'> {
  /** 바깥을 눌러 닫을 수 있는가. 기본 true */
  dismiss?: boolean;
}
export function Modal({ dismiss = true, onClose, size = 'sm', ...rest }: ModalProps) {
  const down = useRef(false), { sfx } = useEnv();
  return (
    <Portal>
      <div class="ts-backdrop" data-ui
        onPointerDown={(e) => { down.current = e.target === e.currentTarget; }}
        onClick={(e) => {
          // 안에서 눌러 밖에서 뗀 것은 닫기가 아니다.
          if (!dismiss || !onClose || !down.current || e.target !== e.currentTarget) return;
          sfx('ui.close');
          onClose();
        }}>
        <Panel {...rest} size={size} onClose={onClose} scope modal />
      </div>
    </Portal>
  );
}

export interface ConfirmProps { text: string; yes?: string; no?: string; danger?: boolean; title?: string; onYes: () => void; onNo: () => void }
export function Confirm({ text, yes = LABELS.common.yes, no = LABELS.common.no, danger, title, onYes, onNo }: ConfirmProps) {
  const id = useId(), { sfx } = useEnv();
  const cancel = (): void => { sfx('ui.back'); onNo(); };
  return (
    <Portal>
      <div class="ts-backdrop" data-ui>
        <Panel size="sm" scope modal role="alertdialog" title={title} describedBy={id}
          footer={<><Button sound={null} onClick={cancel} autoFocus={danger} action="uiCancel">{no}</Button><Button kind={danger ? 'danger' : 'primary'} onClick={onYes} autoFocus={!danger}>{yes}</Button></>}>
          <p class="ts-confirm" id={id}>{text}</p>
        </Panel>
      </div>
    </Portal>
  );
}
/** app의 확인 요청을 보인다. 화면 뿌리에 하나 둔다 */
export function ConfirmDialog() {
  const store = useStore(), ask = store.confirm.value;
  if (!ask) return null;
  // 답한 뒤 이어지는 물음이 지워지지 않게 먼저 비운다.
  const answer = (then?: () => void): void => { store.confirm.value = null; then?.(); };
  return <Confirm text={ask.text} yes={ask.yes} no={ask.no} onYes={() => answer(ask.onYes)} onNo={() => answer()} />;
}
