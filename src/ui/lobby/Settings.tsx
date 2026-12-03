// 설정 창: 소리, 화면, 조작(키 바꾸기·되돌리기), 접근성, 저장(내보내기·불러오기·지우기)과 실험실 켜기.
import { useSignal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { Settings } from '@/core/contracts';
import { LABELS } from '@/data';
import { actionLabel, actionSection, BINDABLE, defaultKeys, findConflicts, keyLabel, keyOf, rebind, resetKey, type ActionId } from '@/input/actions';
import { Button, Field, Icon, KeyHint, Panel, Section, Select, Slider, Tabs, TextInput, Toggle, Tooltip } from '../components';
import { useActions, useStore } from '../context';
import { cx, fill } from '../format';
import { useRoving } from '../hooks';
import { LOBBY_TEXT } from './text';
import { RecoveryButton } from './Recovery';

const S = LABELS.settings, T = LOBBY_TEXT.settings;
type Tab = 'sound' | 'screen' | 'play' | 'access' | 'data';

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const tab = useSignal<Tab>('sound');
  return (
    <Panel title={S.heading} icon="ui/icon/gear" size="lg" onClose={onClose} class="lb-panel lb-settings" bodyId="lb-settings"
      tabs={<Tabs label={S.heading} value={tab.value} onChange={(v) => { tab.value = v; }} panelId="lb-settings"
        tabs={[{ id: 'sound', label: S.tabs.sound, icon: 'ui/icon/sound' }, { id: 'screen', label: S.tabs.screen, icon: 'ui/icon/map' }, { id: 'play', label: S.tabs.play, icon: 'icon/input/KeyW' }, { id: 'access', label: T.access, icon: 'ui/icon/person' }, { id: 'data', label: S.tabs.data, icon: 'ui/icon/book' }]} />}>
      <div class="lb-settings-body">
        {tab.value === 'sound' && <SoundTab />}
        {tab.value === 'screen' && <ScreenTab />}
        {tab.value === 'play' && <KeysTab />}
        {tab.value === 'access' && <AccessTab />}
        {tab.value === 'data' && <DataTab />}
      </div>
    </Panel>
  );
}

function useSettings(): [Settings, (patch: Partial<Settings>) => void] {
  const store = useStore(), actions = useActions();
  return [store.settings.value, (patch) => actions.setSettings(patch)];
}
const pct = (v: number): string => `${Math.round(v * 100)}%`;

function SoundTab() {
  const [s, set] = useSettings();
  return (
    <Section>
      <Field label={S.master}><Slider label={S.master} value={s.master} onChange={(v) => set({ master: v })} format={pct} /></Field>
      <Field label={S.music}><Slider label={S.music} value={s.music} onChange={(v) => set({ music: v })} format={pct} disabled={s.master <= 0} /></Field>
      <Field label={S.sfx}><Slider label={S.sfx} value={s.sfx} onChange={(v) => set({ sfx: v })} format={pct} disabled={s.master <= 0} /></Field>
    </Section>
  );
}

function ScreenTab() {
  const [s, set] = useSettings();
  return (
    <Section>
      <Field label={S.shake}><Slider label={S.shake} value={s.shake} onChange={(v) => set({ shake: v })} format={pct} /></Field>
      <Field label={S.juiceAmount} hint={T.juiceHint}><Slider label={S.juiceAmount} value={s.juiceAmount} min={0} max={2} step={0.1} onChange={(v) => set({ juiceAmount: v })} format={pct} /></Field>
      <Field label={S.damageNumbers}><Toggle bare label={S.damageNumbers} value={s.damageNumbers} onChange={(v) => set({ damageNumbers: v })} /></Field>
      <Field label={S.hitstop}><Toggle bare label={S.hitstop} value={s.hitstop} onChange={(v) => set({ hitstop: v })} /></Field>
      <Field label={S.fullscreen}><Toggle bare label={S.fullscreen} value={s.fullscreen} onChange={(v) => set({ fullscreen: v })} disabled={typeof document !== 'undefined' && !document.fullscreenEnabled ? T.noFullscreen : undefined} /></Field>
      <Field label={S.touch} hint={T.touchHint}><Select variant="step" label={S.touch} value={s.touch} options={(['auto', 'on', 'off'] as const).map((v) => ({ value: v, label: S.touchOpt[v] }))} onChange={(v) => set({ touch: v })} /></Field>
    </Section>
  );
}

function AccessTab() {
  const [s, set] = useSettings();
  return (
    <Section>
      <Field label={S.uiScale} hint={T.uiScaleHint}><Slider label={S.uiScale} value={s.uiScale} min={0.8} max={1.5} step={0.05} onChange={(v) => set({ uiScale: v })} format={(v) => `${v.toFixed(2)}배`} /></Field>
      <Field label={S.flash}><Slider label={S.flash} value={s.flash} onChange={(v) => set({ flash: v })} format={pct} /></Field>
      <Field label={S.shake}><Slider label={S.shake} value={s.shake} onChange={(v) => set({ shake: v })} format={pct} /></Field>
      <Field label={S.holdToAttack}><Toggle bare label={S.holdToAttack} value={s.holdToAttack} onChange={(v) => set({ holdToAttack: v })} /></Field>
      <Field label={S.autoPickup}><Select variant="step" label={S.autoPickup} value={s.autoPickup} options={(['all', 'magic', 'rare'] as const).map((v) => ({ value: v, label: S.pickup[v] }))} onChange={(v) => set({ autoPickup: v })} /></Field>
      <Field label={S.showTutorial}><Toggle bare label={S.showTutorial} value={s.showTutorial} onChange={(v) => set({ showTutorial: v })} /></Field>
      <p class="ts-text-sm ts-dimtext">{T.reducedMotion}</p>
    </Section>
  );
}

/* ───────────────────────── 키 바꾸기 ───────────────────────── */

const MOUSE: Readonly<Record<number, string>> = { 0: 'Mouse0', 1: 'Mouse1', 2: 'Mouse2', 3: 'Mouse3', 4: 'Mouse4' };

function KeysTab() {
  const [s, set] = useSettings(), actions = useActions(), store = useStore(), wait = useSignal<ActionId | null>(null), ref = useRef<HTMLDivElement>(null);
  useRoving(ref, '.lb-key-btn');
  const keys = s.keys;
  // 행동마다 겹치는 다른 행동들
  const clash = new Map<ActionId, ActionId[]>();
  for (const c of findConflicts(keys)) for (const a of c.actions) clash.set(a, c.actions.filter((b) => b !== a));
  const apply = (r: ReturnType<typeof rebind>): void => {
    if (!r.ok) { actions.say(r.reason, 'bad'); return; }
    const commit = (): void => {
      set({ keys: r.keys });
      actions.say(r.message, 'info');
    };
    // 이동·공격·구르기·일시정지가 다른 키로 밀리거나 비워지면 먼저 묻는다(B17)
    if (r.confirm) actions.confirm(r.confirm, commit);
    else commit();
  };
  // 기다리는 동안 다음 키·마우스 단추 하나를 가로챈다. 게임과 창 이동에 넘기지 않는다
  useEffect(() => {
    const target = wait.value;
    if (!target) return;
    const take = (code: string, e: Event): void => {
      e.preventDefault();
      e.stopImmediatePropagation();
      wait.value = null;
      if (code === 'Escape') return;
      apply(rebind(store.settings.peek().keys, target, code, 'swap'));
    };
    const key = (e: KeyboardEvent): void => take(e.code, e);
    const mouse = (e: PointerEvent): void => {
      if ((e.target as Element | null)?.closest?.('[data-key-cancel]')) return;
      const code = MOUSE[e.button];
      if (code) take(code, e);
    };
    const menu = (e: Event): void => e.preventDefault();
    const timer = window.setTimeout(() => {
      window.addEventListener('keydown', key, true);
      window.addEventListener('pointerdown', mouse, true);
      window.addEventListener('contextmenu', menu, true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', mouse, true);
      window.removeEventListener('contextmenu', menu, true);
    };
  }, [wait.value]);
  const sections = new Map<string, ActionId[]>();
  for (const a of BINDABLE) sections.set(actionSection(a), [...(sections.get(actionSection(a)) ?? []), a]);
  return (
    <div class="ts-col">
      <p class="ts-text-sm ts-dimtext">{store.device.value === 'pad' ? T.pad : T.keyHint}</p>
      <div ref={ref} class="lb-keys">
        {[...sections].map(([sec, list]) => (
          <Section key={sec} heading={sec}>
            {list.map((a) => {
              const code = keyOf(keys, a), waiting = wait.value === a;
              return (
                <div key={a} class={cx('lb-key', clash.has(a) && 'lb-key-clash', waiting && 'lb-key-wait')}>
                  <span class="lb-key-name">{actionLabel(a)}</span>
                  <button type="button" class="lb-key-btn" aria-label={`${actionLabel(a)}: ${keyLabel(code)}`} onClick={() => { wait.value = waiting ? null : a; }}>
                    {waiting ? <span class="lb-pulse">{T.keyWait}</span> : code ? <KeyHint code={code} label={keyLabel(code).length > 1 ? keyLabel(code) : undefined} /> : <span class="ts-dimtext">{T.none}</span>}
                  </button>
                  {waiting
                    ? <span data-key-cancel><Button size="sm" kind="ghost" onClick={() => { wait.value = null; }}>{T.keyCancel}</Button></span>
                    : <>
                        <Button size="sm" kind="ghost" icon="ui/icon/minus" label={T.keyClear} disabled={!code} onClick={() => apply(rebind(keys, a, ''))} />
                        <Button size="sm" kind="ghost" icon="ui/icon/refresh" label={T.keyReset} onClick={() => apply(resetKey(keys, a))} />
                      </>}
                  {clash.has(a) && <Tooltip tip={fill(S.conflict, { other: (clash.get(a) ?? []).map(actionLabel).join(', ') })}><span tabIndex={0}><Icon id="ui/icon/warn" label={fill(S.conflict, { other: (clash.get(a) ?? []).map(actionLabel).join(', ') })} /></span></Tooltip>}
                </div>
              );
            })}
          </Section>
        ))}
      </div>
      <div class="ts-row">
        <Button icon="ui/icon/refresh" onClick={() => actions.confirm(`${S.resetKeys}?`, () => { set({ keys: defaultKeys() }); })}>{S.resetKeys}</Button>
      </div>
    </div>
  );
}

/* ───────────────────────── 저장 ───────────────────────── */

/** 글을 파일로 내려받는다 */
function download(name: string, text: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
const stamp = (): string => new Date().toISOString().slice(0, 10);

function DataTab() {
  const store = useStore(), actions = useActions(), [s, set] = useSettings(), shown = useSignal(''), paste = useSignal(''), err = useSignal<string | undefined>(undefined);
  const hasSave = store.save.value !== null, inRun = store.screen.value === 'run' || store.screen.value === 'loading';
  const exportNow = (): void => { shown.value = actions.exportSave(); };
  return (
    <div class="ts-col">
      <Section heading={S.exportSave}>
        <p class="ts-text-sm ts-dimtext">{T.exportHint}</p>
        <div class="ts-row">
          <Button icon="ui/icon/up" disabled={!hasSave ? LABELS.common.empty : false} onClick={exportNow}>{S.exportSave}</Button>
          <Button icon="ui/icon/link" disabled={!hasSave ? LABELS.common.empty : false} onClick={async () => { const t = actions.exportSave(); shown.value = t; actions.say((await copyText(t)) ? T.copied : T.copyFail, 'info'); }}>{T.copy}</Button>
          <Button icon="ui/icon/down" disabled={!hasSave ? LABELS.common.empty : false} onClick={() => { const t = actions.exportSave(); if (!download(`tomato-save-${stamp()}.json`, t)) actions.say(T.copyFail, 'bad'); }}>{T.download}</Button>
        </div>
        {shown.value && <TextInput multiline rows={4} readOnly label={S.exportSave} value={shown.value} onChange={() => undefined} />}
      </Section>
      <Section heading={S.importSave}>
        <p class="ts-text-sm ts-dimtext">{T.importHint}</p>
        <ImportBox value={paste.value} error={err.value} onChange={(v) => { paste.value = v; err.value = undefined; }} disabled={inRun ? LOBBY_TEXT.character.lobbyOnly : false}
          onLoad={(text) => {
            const r = actions.importSave(text);
            if (r.ok) { paste.value = ''; actions.say(r.message ?? S.importOk, 'good'); actions.openPanel(null); } else err.value = r.reason;
          }} />
      </Section>
      <RecoveryButton />
      <Section heading={S.lab}>
        <Toggle label={S.lab} hint={T.labHint} value={s.lab} onChange={(v) => set({ lab: v })} />
      </Section>
      <Section heading={S.resetSave}>
        <p class="ts-text-sm ts-dimtext">{T.resetHint}</p>
        <Button kind="danger" icon="ui/icon/trash" disabled={!hasSave ? LABELS.common.empty : false} onClick={() => actions.confirm(S.resetAsk, () => { actions.openPanel(null); actions.resetSave(); }, S.resetSave, LABELS.common.cancel)}>{S.resetSave}</Button>
      </Section>
    </div>
  );
}

/** 붙여 넣기 칸과 파일 고르기. 제목 화면의 불러오기도 같은 것을 쓴다 */
export function ImportBox({ value, error, onChange, onLoad, disabled }: { value: string; error?: string; onChange: (v: string) => void; onLoad: (text: string) => void; disabled?: string | false }) {
  const file = useRef<HTMLInputElement>(null);
  const pickFile = async (f: File | undefined): Promise<void> => {
    if (!f) return;
    try {
      const text = await f.text();
      onChange(text);
      onLoad(text);
    } catch {
      onChange('');
    }
  };
  return (
    <div class="ts-col">
      <TextInput multiline rows={4} label={S.importSave} value={value} onChange={onChange} error={error} placeholder="{ … }" />
      <div class="ts-row">
        <Button kind="primary" icon="ui/icon/down" disabled={disabled || (value.trim() === '' ? LOBBY_TEXT.title.empty : false)} onClick={() => onLoad(value)}>{LOBBY_TEXT.title.load}</Button>
        <Button icon="ui/icon/book" disabled={disabled} onClick={() => file.current?.click()}>{LOBBY_TEXT.title.pickFile}</Button>
        <input ref={file} type="file" accept=".json,.txt,application/json,text/plain" class="ts-sr" tabIndex={-1} aria-hidden="true" onChange={(e) => { void pickFile(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />
      </div>
    </div>
  );
}
