// 알림 쪽지 더미와 화면 가운데 배너.
import { useEffect, useRef } from 'preact/hooks';
import type { Toast } from '@/app/contract';
import { useActions, useStore } from '../context';
import { cx, qualityVar } from '../format';
import { Icon } from './Icon';
import { toastHold } from './toastQueue';

const LIFE_MS: Readonly<Record<Toast['kind'], number>> = { info: 3200, good: 3200, bad: 4200, loot: 3600, level: 4200, achievement: 5200 };
const ICON: Readonly<Record<Toast['kind'], string>> = { info: 'ui/icon/info', good: 'ui/icon/check', bad: 'ui/icon/warn', loot: 'ui/icon/bag', level: 'ui/icon/upgrade', achievement: 'ui/star/full' };
/**
 * 알림은 한 번에 하나만 보이고 나머지는 줄을 선다(로비가 붐비지 않게). 문제 알림은 줄 앞으로 나온다.
 * 기다리는 것이 있으면 지금 것을 짧게 보이고 "+n"으로 남은 수를 알린다.
 * only가 있으면 그 종류만 보인다(결과 화면은 창이 같은 내용을 모아 보이므로 문제 알림만).
 * hold: 창이 열려 있다. 창이 열리기 전에 온 알림과 성취·전리품·레벨 알림은 숨겨 보관했다가 창이 닫히면 이어서 보인다(창 뒤 HUD를 덮지 않게).
 * 창이 열린 뒤 온 대답(문제·성공·안내)만 보인다. scope는 지금 화면이다(바뀌면 보관을 버린다)
 */
export function ToastStack({ only, hold = false, scope = '' }: { only?: readonly Toast['kind'][]; hold?: boolean; scope?: string } = {}) {
  const store = useStore(), live = only ? store.toasts.value.filter((t) => only.includes(t.kind)) : store.toasts.value;
  const v = toastHold(store).view(live, hold, scope), all = hold ? v.fresh : v.queue;
  const now = all.find((t) => t.kind === 'bad') ?? all[0], waiting = hold ? 0 : all.length - 1;
  return (
    <div class="ts-toasts" role="log" aria-live="polite" aria-label="알림">
      {now && <ToastRow key={now.id} toast={now} crowded={waiting > 0} waiting={waiting} />}
    </div>
  );
}
function ToastRow({ toast, crowded, waiting = 0 }: { toast: Toast; crowded: boolean; waiting?: number }) {
  const store = useStore(), actions = useActions(), timer = useRef(0), life = LIFE_MS[toast.kind] * (crowded ? 0.6 : 1);
  const dismissToast = (id: number): void => {
    actions.dismissToast(id);
    toastHold(store).drop(id);
  };
  const start = (ms: number): void => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => dismissToast(toast.id), ms);
  };
  useEffect(() => {
    start(life);
    return () => window.clearTimeout(timer.current);
  }, [toast.id]);
  return (
    <div class={cx('ts-toast', `ts-toast-${toast.kind}`)} role={toast.kind === 'bad' ? 'alert' : undefined} data-ui style={{ '--life': `${life}ms` }}
      onPointerEnter={() => window.clearTimeout(timer.current)} onPointerLeave={() => start(1200)} onClick={() => dismissToast(toast.id)}>
      <Icon id={toast.icon ?? ICON[toast.kind]} />
      <span style={toast.quality ? { color: qualityVar(toast.quality) } : undefined}>{toast.text}</span>
      {waiting > 0 && <small class="ts-toast-more" aria-label={`알림 ${waiting}개 더`}>{`+${waiting}`}</small>}
    </div>
  );
}

/** 웨이브·보스·전리품 배너. 같은 자리에 새 것이 오면 처음부터 다시 움직인다 */
export function Banner() {
  const b = useStore().banner.value;
  return (
    <div class="ts-banner-box" role="status" aria-live="polite">
      {b && (
        <div key={b.id} class={cx('ts-banner', `ts-banner-${b.tone}`)}>
          {b.tone === 'boss' && <Icon id="ui/icon/skull" scale={2} />}
          <div class="ts-banner-body">
            <strong>{b.title}</strong>
            {b.sub && <span>{b.sub}</span>}
          </div>
          {b.tone === 'boss' && <Icon id="ui/icon/skull" scale={2} />}
        </div>
      )}
    </div>
  );
}
