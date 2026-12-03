// 복구 칸 창: 손상 저장에서 격리한 장비 원본(save.recovery)을 검사해 보이고, 가방에 자리가 있으면 되살린다(B22).
import { signal } from '@preact/signals';
import { useEffect } from 'preact/hooks';
import { ECONOMY } from '@/data';
import { Button, ItemSlot, Modal, Section } from '../components';
import { useActions, useQueries, useStore } from '../context';
import { fill } from '../format';
import { useSave } from '../hooks';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** 열려 있는가. 설정의 저장 탭 단추가 켜고 화면 뿌리(App)가 그린다 */
export const recoveryOpen = signal(false);

const T = {
  title: '복구 칸',
  heading: '복구 칸',
  hint: '저장이 망가졌을 때 읽지 못한 장비를 지우지 않고 여기 보관합니다. 되살리기 전에 다시 검사하고, 가방에 자리가 있어야 합니다.',
  count: '보관 {n}개',
  none: '보관한 장비가 없습니다.',
  open: '복구 칸 보기',
  bag: '가방 {n}/{max}',
  bagFull: '가방이 가득 찼습니다',
  restore: '되살리기',
  discard: '버리기',
  copy: '원본 복사',
  copied: '원본을 복사했습니다.',
  copyFail: '복사하지 못했습니다.',
  ok: '되살릴 수 있습니다',
  fixes: '되살리면 고치는 곳 {n}',
  clean: '고칠 곳 없이 그대로 되살립니다',
  discardAsk: '{name}의 원본을 복구 칸에서 버립니다. 되돌릴 수 없습니다. 버릴까요?',
  where: '로비나 제목 화면에서 되살릴 수 있습니다.',
} as const;

/** 설정 → 저장 탭에 들어가는 구역: 보관 수와 여는 단추 */
export function RecoveryButton() {
  const save = useSave(), n = save?.recovery?.length ?? 0;
  return (
    <Section heading={T.heading} aside={<span class="ts-text-sm ts-dimtext">{fill(T.count, { n })}</span>}>
      <p class="ts-text-sm ts-dimtext">{n > 0 ? T.hint : T.none}</p>
      <div class="ts-row">
        <Button icon="ui/icon/book" disabled={n === 0 ? T.none : false} onClick={() => { recoveryOpen.value = true; }}>{T.open}</Button>
      </div>
    </Section>
  );
}

/** 화면 뿌리에 하나 둔다. 설정 창이 닫히면 함께 닫힌다 */
export function RecoveryHost() {
  const store = useStore(), live = store.panel.value === 'settings' && store.save.value !== null, show = recoveryOpen.value && live;
  useEffect(() => { if (!live && recoveryOpen.peek()) recoveryOpen.value = false; }, [live]);
  return show ? <RecoveryPanel onClose={() => { recoveryOpen.value = false; }} /> : null;
}

function RecoveryPanel({ onClose }: { onClose: () => void }) {
  const store = useStore(), actions = useActions(), queries = useQueries(), save = useSave();
  const list = queries.recovery?.() ?? [];
  const bag = save?.bag.length ?? 0, full = bag >= ECONOMY.bag;
  const here = store.screen.value === 'lobby' || store.screen.value === 'title';
  const raw = save?.recovery ?? [];
  return (
    <Modal title={T.title} icon="ui/icon/book" size="md" onClose={onClose} class="lb-panel lb-recovery"
      aside={<span class={full ? 'ts-text-sm' : 'ts-text-sm ts-dimtext'} style={full ? { color: 'var(--bad, #ff6b5a)' } : undefined}>{fill(T.bag, { n: bag, max: ECONOMY.bag })}</span>}>
      <div class="ts-col">
        <p class="ts-text-sm ts-dimtext">{here ? T.hint : T.where}</p>
        {list.length === 0 && <p class="ts-empty">{T.none}</p>}
        {list.map((e) => {
          const why = !e.ok ? e.reason : !here ? T.where : full ? T.bagFull : false;
          return (
            <Section key={`${e.index}:${e.name}`} skin="dark">
              <div class="ts-row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                <ItemSlot item={e.item ?? null} icon={e.item ? undefined : 'ui/icon/warn'} name={e.name} />
                <div class="ts-col" style={{ flex: '1 1 auto', minWidth: 0, gap: '2px' }}>
                  <b style={e.quality ? { color: `var(--q-${e.quality})` } : undefined}>{e.name}</b>
                  {e.ok
                    ? <span class="ts-text-sm">{e.fixes.length > 0 ? fill(T.fixes, { n: e.fixes.length }) : T.clean}</span>
                    : <span class="ts-text-sm" style={{ color: 'var(--bad, #ff6b5a)' }}>{e.reason}</span>}
                  {e.ok && e.fixes.length > 0 && <ul class="ts-text-sm ts-dimtext" style={{ margin: 0, paddingLeft: '1.2em' }}>{e.fixes.slice(0, 4).map((f) => <li key={f}>{f}</li>)}</ul>}
                </div>
              </div>
              <div class="ts-row">
                <Button kind="primary" size="sm" icon="ui/icon/down" disabled={why ?? false} onClick={() => actions.restoreRecovery?.(e.index)}>{T.restore}</Button>
                <Button size="sm" kind="ghost" icon="ui/icon/link" onClick={async () => actions.say((await copyText(JSON.stringify(raw[e.index] ?? null))) ? T.copied : T.copyFail, 'info')}>{T.copy}</Button>
                <Button size="sm" kind="danger" icon="ui/icon/trash" onClick={() => actions.confirm(fill(T.discardAsk, { name: e.name }), () => { actions.discardRecovery?.(e.index); }, T.discard)}>{T.discard}</Button>
              </div>
            </Section>
          );
        })}
      </div>
    </Modal>
  );
}
