// 캐릭터 만들기: 움직이는 미리 보기, 첫 무기 여섯 유형의 손맛, 이름(제안 여덟), 외형 다섯 갈래와 아무렇게나. 처음부터 아무렇게나 고른 채로 열려 바로 시작할 수 있다.
// 넓은 화면은 미리 보기 | 무기 | 이름·외형 세 열, 좁은 화면은 무기를 이름·외형보다 먼저 둔다.
import { useSignal } from '@preact/signals';
import { useRef } from 'preact/hooks';
import { LOOK_COUNTS, type Dir } from '@/art';
import { WEAPON_CLASSES, type Look, type WeaponClass } from '@/core/contracts';
import { LABELS, WEAPON_CLASS_DEFS } from '@/data';
import { Button, Field, Icon, Panel, Section, Select, TextInput, Tooltip } from '../components';
import { useActions } from '../context';
import { cx, fill } from '../format';
import { useMetrics, useRoving } from '../hooks';
import { CLASS_FEEL, LOBBY_TEXT } from '../lobby/text';
import { HeroPreview, type PreviewAnim } from './HeroPreview';

const C = LABELS.create, T = LOBBY_TEXT.create;
const PARTS = ['skin', 'hair', 'hairColor', 'top', 'bottom'] as const;
const NAME_MAX = 8;
const ANIMS: readonly PreviewAnim[] = ['idle', 'run', 'attack', 'heavy', 'whirl'];
const TURN: readonly { dir: Dir; flip: boolean }[] = [{ dir: 'down', flip: false }, { dir: 'side', flip: false }, { dir: 'up', flip: false }, { dir: 'side', flip: true }];

const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
const randomLook = (): Look => ({ skin: rnd(LOOK_COUNTS.skin), hair: rnd(LOOK_COUNTS.hair), hairColor: rnd(LOOK_COUNTS.hairColor), top: rnd(LOOK_COUNTS.top), bottom: rnd(LOOK_COUNTS.bottom) });
const rnd = (n: number): number => Math.floor(Math.random() * n);
/** 앞뒤 공백을 지운 화면 글자 수 */
export const nameLength = (name: string): number => [...name.trim()].length;
export const nameOk = (name: string): boolean => nameLength(name) >= 1 && nameLength(name) <= NAME_MAX;

export function CreateScreen() {
  const actions = useActions();
  const name = useSignal<string>(pick(C.namePool)), look = useSignal<Look>(randomLook()), weapon = useSignal<WeaponClass>('sword1h');
  const anim = useSignal<PreviewAnim | null>(null), turn = useSignal(0), err = useSignal<string | undefined>(undefined), busy = useSignal(false);
  const weaponsRef = useRef<HTMLDivElement>(null), m = useMetrics();
  useRoving(weaponsRef, '.tt-weapon');
  const set = (part: (typeof PARTS)[number], v: number): void => { look.value = { ...look.value, [part]: v }; };
  const random = (): void => {
    look.value = randomLook();
    name.value = pick(C.namePool.filter((n) => n !== name.value));
  };
  const start = (): void => {
    if (busy.value) return;
    if (!nameOk(name.value)) { err.value = C.badName; return; }
    busy.value = true;
    actions.newGame(name.value.trim(), look.value, weapon.value);
  };
  const back = (): void => actions.toTitle();
  const def = WEAPON_CLASS_DEFS[weapon.value], feel = CLASS_FEEL[weapon.value], view = TURN[turn.value % TURN.length];
  return (
    <div class="tt-create" data-ui>
      <Panel title={C.heading} icon="ui/icon/person" size="xl" onClose={back} class="tt-create-panel"
        footer={<>
          <Button icon="ui/chevron/left" onClick={back}>{T.back}</Button>
          <Button icon="ui/icon/refresh" onClick={random}>{C.random}</Button>
          <Button kind="primary" size="lg" autoFocus busy={busy.value} disabled={nameOk(name.value) ? false : C.badName} onClick={start}>{C.start}</Button>
        </>}>
        <div class="tt-create-grid">
          <Section class="tt-stage" skin="dark">
            <HeroPreview look={look.value} weapon={weapon.value} anim={anim.value} dir={view.dir} flip={view.flip} label={`${name.value} · ${def.name}`} zoom={m.form === 'phone' ? 2 : 1.5} />
            <div class="tt-stage-tools">
              <Select variant="step" label={T.preview} value={anim.value ?? 'all'} options={[{ value: 'all', label: LABELS.common.all }, ...ANIMS.map((a) => ({ value: a, label: T.anims[a] }))]} onChange={(v) => { anim.value = v === 'all' ? null : (v as PreviewAnim); }} />
              <Button size="sm" icon="ui/icon/refresh" onClick={() => { turn.value++; }}>{T.turn}</Button>
            </div>
            <p class="tt-stage-name">{nameLength(name.value) > 0 ? name.value.trim() : '…'}</p>
            <p class="tt-stage-hint">{T.weaponHint}</p>
          </Section>
          {/* 첫 무기는 이름·외형보다 먼저 보인다(좁은 화면에서도 첫 화면 안에) */}
          <Section heading={T.weapon} class="tt-weapons-box">
            <div ref={weaponsRef} class="tt-weapons" role="radiogroup" aria-label={T.weapon}>
              {WEAPON_CLASSES.map((cls) => {
                const d = WEAPON_CLASS_DEFS[cls], on = weapon.value === cls;
                return (
                  <button key={cls} type="button" role="radio" aria-checked={on} class={cx('tt-weapon', on && 'tt-weapon-on')} onClick={() => { weapon.value = cls; }}>
                    <Icon id={`icon/class/${cls}`} />
                    <span class="tt-weapon-text">
                      <span class="tt-weapon-name">{d.name}</span>
                      <small class="tt-weapon-feel">{CLASS_FEEL[cls].feel}</small>
                      {/* 손(한손·방패)과 연격 수는 덩어리째 접는다. 한 문장으로 이으면 좁은 칸에서 "· 5연격"처럼 가운뎃점이 줄 머리에 온다 */}
                      <small class="tt-weapon-tags"><span>{T.hands[d.hands]}</span>{' '}<span>{fill(T.combo, { n: d.combo.length })}</span></small>
                    </span>
                  </button>
                );
              })}
            </div>
            <div class="tt-weapon-info" aria-live="polite">
              <p class="tt-weapon-blurb">{def.blurb}</p>
              <dl>
                <div><dt>{T.status}</dt><dd>{feel.status}</dd></div>
                <div><dt>{T.heavy}</dt><dd><Tooltip tip={def.heavy.desc}><span tabIndex={0}><b>{def.heavy.name}</b> · {def.heavy.desc}</span></Tooltip></dd></div>
                <div><dt>{T.passive}</dt><dd><b>{def.passive.name}</b> · {def.passive.desc}</dd></div>
              </dl>
            </div>
          </Section>
          <div class="ts-col tt-create-form">
            <Section heading={C.name} aside={<small>{C.nameHint}</small>}>
              <TextInput label={C.name} value={name.value} maxLength={NAME_MAX} error={err.value} onChange={(v) => { name.value = v; err.value = undefined; }} onSubmit={start} />
              <div class="tt-names" role="group" aria-label={T.namePick}>
                {C.namePool.map((n) => <button key={n} type="button" class={cx('tt-chip', name.value === n && 'tt-chip-on')} aria-pressed={name.value === n} onClick={() => { name.value = n; err.value = undefined; }}>{n}</button>)}
              </div>
            </Section>
            <Section heading={T.look} aside={<Button size="sm" kind="ghost" icon="ui/icon/refresh" onClick={() => { look.value = randomLook(); }}>{C.random}</Button>}>
              <div class="tt-looks">
                {PARTS.map((p) => (
                  <Field key={p} label={C[p]}>
                    <Select variant="step" label={C[p]} value={look.value[p]} options={Array.from({ length: LOOK_COUNTS[p] }, (_, i) => ({ value: i, label: fill(T.step, { a: i + 1, b: LOOK_COUNTS[p] }) }))} onChange={(v) => set(p, v)} />
                  </Field>
                ))}
              </div>
            </Section>
          </div>
        </div>
      </Panel>
    </div>
  );
}
