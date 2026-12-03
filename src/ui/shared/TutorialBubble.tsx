// 안내 말풍선과 강조. 문구 한 줄과 장치에 맞는 단추 그림, 가리키는 것의 테두리를 맥박처럼 밝힌다(docs/09 규칙 5·6).
import './shared.css';
import { useEffect } from 'preact/hooks';
import { DB, LABELS, TUTORIAL_RULES } from '@/data';
import type { ActionId } from '@/input/actions';
import { isAction } from '@/input/actions';
import { Icon, KeyHint } from '../components';
import { useActions, useStore } from '../context';
import { cx } from '../format';

const PULSE = 'ts-pulse-target';
/** 다시 그려져 클래스가 지워져도 곧 되살린다 */
const REMARK_MS = 250;

/** 안내가 가리키는 화면 요소(data-target)를 밝힌다. 말풍선과 따로 써도 된다 */
export function useTutorialPulse(target: string | null | undefined): void {
  useEffect(() => {
    if (!target || target.startsWith('world:')) return;
    const sel = `[data-target="${target.replace(/"/g, '')}"]`;
    let marked: Element[] = [];
    const apply = (): void => {
      const now = [...document.querySelectorAll(sel)];
      for (const el of marked) if (!now.includes(el)) el.classList.remove(PULSE);
      for (const el of now) el.classList.add(PULSE);
      marked = now;
    };
    apply();
    const timer = window.setInterval(apply, REMARK_MS);
    return () => {
      window.clearInterval(timer);
      for (const el of marked) el.classList.remove(PULSE);
    };
  }, [target]);
}

/** 안내 말풍선. 자리는 부르는 쪽이 정하고, 안내가 없으면 아무것도 그리지 않는다 */
export function TutorialBubble({ class: cls }: { class?: string }) {
  const store = useStore(), view = store.tutorial.value, actions = useActions();
  useTutorialPulse(view?.target);
  if (!view) return null;
  const step = DB.tutorial.get(view.id), ack = step?.done.d === 'ack';
  // 터치에는 키 그림이 없다. 빈 키 줄이 쪽지를 한 줄 더 키워 영웅을 덮었다
  const keys = store.device.value === 'touch' ? [] : (view.keys ?? []).filter(isAction) as ActionId[];
  return (
    <div key={view.id} class={cx('sh-tut', view.done && 'sh-tut-done', cls)} role="status" aria-live="polite" data-ui>
      <Icon id={view.done ? 'ui/icon/check' : 'ui/icon/info'} />
      <p class="sh-tut-text">{view.text}</p>
      {keys.length > 0 && !view.done && <span class="sh-tut-keys">{keys.map((k) => <KeyHint key={k} action={k} />)}</span>}
      {!view.done && (
        <span class="sh-tut-acts">
          {ack && <button type="button" class="sh-tut-btn sh-tut-ok" onClick={() => actions.tutorialNext()}>{LABELS.common.ok}</button>}
          <button type="button" class="sh-tut-btn" onClick={() => actions.skipTutorial()}>{TUTORIAL_RULES.skipText}</button>
        </span>
      )}
    </div>
  );
}
