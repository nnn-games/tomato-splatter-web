// UI 부품 견본 화면. 앱의 신호·행동·조회를 주면 그것으로, 없으면 이 화면만의 저장으로 연다.
import { signal, useSignal, type Signal } from '@preact/signals';
import { render, type ComponentChildren } from 'preact';
import type { AppActions, AppQueries, AppStore, Toast } from '@/app/contract';
import { createArt } from '@/art';
import { QUALITIES, SCHOOLS, type EquipSlot, type ItemInstance, type Quality, type SaveData } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { DB, fillText, getArena, getCard, getUltimate, LABELS, QUALITY_NAME, RUNES, RUNEWORDS, SCHOOL_DEFS, UNIQUES } from '@/data';
import { compareItems, itemView } from '@/meta/itemView';
import { generateItem } from '@/meta/items';
import { createSave } from '@/meta/save';
import {
  Banner, Bar, Button, ConfirmDialog, Divider, EquipSlotView, Field, Gauge, Gold, Grid, Icon, ItemSlot, itemTip, KeyHint, List, Modal, Panel, Portrait, rivalOf, SchoolPip, Section, Select, Slider, Spinner, Stars, Tabs, TextInput, TipKeys, ToastStack, Toggle, Tooltip, UiProvider,
} from './components';
import { createIconQueries } from './components/pixels';
import { useActions, useStore } from './context';
import { fill, fmtClock, fmtShort, fmtSpan, qualityVar } from './format';
import { useMetrics, useSave } from './hooks';

/* ───────────── 홀로 열 때의 저장·행동·조회 ───────────── */

type BannerView = NonNullable<AppStore['banner']['value']>;
type ShowBanner = (tone: BannerView['tone'], title: string, sub?: string) => void;
export interface UiBinding { store: AppStore; actions: AppActions; queries: AppQueries; /** 견본 배너를 띄운다. 앱에 묶어 열면 없다 */ showBanner?: ShowBanner }

function sampleItems(save: SaveData): ItemInstance[] {
  const rng = createRng(20261202), out: ItemInstance[] = [];
  const add = (o: Omit<Parameters<typeof generateItem>[0], 'rng' | 'ilvl' | 'heroLevel'>): void => { out.push(generateItem({ rng: rng.fork(out.length), ilvl: 32, heroLevel: 32, uid: `g${out.length}`, ...o })); };
  add({ quality: 'normal', slot: 'weapon', sockets: 3 });
  add({ quality: 'magic', slot: 'weapon' });
  add({ quality: 'rare', slot: 'weapon' });
  for (const u of [UNIQUES[0], UNIQUES[5], UNIQUES[12]]) add({ unique: u.id });
  const pieces = [...DB.setPieces.keys()];
  for (const id of pieces.slice(0, 2)) add({ setPiece: id });
  add({ quality: 'runeword' });
  for (const slot of ['shield', 'helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring'] as const) add({ quality: rng.pick(['normal', 'magic', 'rare'] as const), slot });
  add({ quality: 'rare', slot: 'amulet' });
  add({ quality: 'magic', slot: 'ring' });
  out[1].isNew = true;
  out[3].locked = true;
  out[2].level = 12;
  out[0].socketed = [RUNES[3].id];
  save.gold = 128430;
  return out;
}

/** 앱 없이 부품만 볼 때 쓰는 묶음. 저장은 이 화면 안에서만 바뀐다 */
export function createDemoBinding(): UiBinding {
  const art = createArt(), save = createSave(0, '새싹', { skin: 1, hair: 2, hairColor: 1, top: 1, bottom: 2 });
  save.level = 32;
  save.attributes = { strength: 60, dexterity: 40, vitality: 40, spirit: 20 };
  save.bag = sampleItems(save);
  const worn = generateItem({ rng: createRng(7), ilvl: 26, heroLevel: 32, quality: 'rare', slot: 'weapon', uid: 'worn1' });
  save.equip = { weapon1: worn, helm: generateItem({ rng: createRng(8), ilvl: 24, heroLevel: 32, quality: 'magic', slot: 'helm', uid: 'worn2' }), amulet: generateItem({ rng: createRng(9), ilvl: 24, heroLevel: 32, quality: 'magic', slot: 'amulet', uid: 'worn3' }) };
  const rev = signal(0), settings = signal(save.settings), toasts = signal<Toast[]>([]), confirm: AppStore['confirm'] = signal(null), banner: Signal<AppStore['banner']['value']> = signal(null);
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let toastId = 0;
  const say = (text: string, kind: Toast['kind'] = 'info', extra: Partial<Toast> = {}): void => { toasts.value = [...toasts.value, { id: ++toastId, kind, text, ...extra }]; };
  const store: AppStore = {
    screen: signal('title'), panel: signal(null), save: signal(save), rev, hasSave: signal(true), settings, toasts, tutorial: signal(null), prompt: signal(null), portals: signal([]), queue: signal(null), training: signal(null), world: signal(null), hudTick: signal(0), party: signal([]), summary: signal(null), loading: signal(null),
    device: signal(coarse ? 'touch' : 'kbm'), confirm, fps: signal(60), banner,
  };
  const ok = { ok: true } as const, away = { ok: false, reason: '견본에서는 쓰지 않습니다' } as const, touch = (): void => { rev.value++; };
  const nothing = (): void => {};
  const actions: AppActions = {
    newGame: nothing, continueGame: nothing, toTitle: nothing, openPanel: (p) => { store.panel.value = p; }, joinQueue: nothing, leaveQueue: nothing, vote: nothing, setRank: nothing, setStartWave: nothing, goNow: nothing, chooseCard: nothing, rerollCards: nothing, skipCards: nothing, continueRun: nothing, withdraw: nothing, revive: nothing, wantRevive: nothing, giveUp: nothing, quitRun: nothing, closeResult: nothing, rateRun: nothing,
    equip: () => away, unequip: () => away, swapSet: () => { save.activeSet = save.activeSet === 0 ? 1 : 0; touch(); }, allocate: () => away, respec: () => away, sell: () => away, sellJunk: () => away,
    toggleLock: (uid) => { const it = save.bag.find((i) => i.uid === uid); if (it) it.locked = !it.locked; touch(); },
    toStash: () => away, fromStash: () => away, seen: (uid) => { const it = save.bag.find((i) => i.uid === uid); if (it) it.isNew = false; touch(); }, usePotionSlot: () => away, buyPotion: () => away, socket: () => away, unsocket: () => away, punchSocket: () => away, combineRunes: () => away, combineGems: () => away, craftRuneword: () => away, startTraining: nothing, stopTraining: nothing,
    setSettings: (patch) => { settings.value = { ...settings.value, ...patch }; }, setLab: nothing, labGrant: nothing, exportSave: () => '', importSave: () => ok, resetSave: nothing, exportLog: () => '',
    dismissToast: (id) => { toasts.value = toasts.value.filter((t) => t.id !== id); }, tutorialNext: nothing, skipTutorial: nothing, say, confirm: (text, onYes, yes = LABELS.common.yes, no = LABELS.common.no) => { confirm.value = { text, onYes, yes, no }; },
  };
  const queries: AppQueries = {
    ...createIconQueries(art), itemView: (item) => itemView(item, save), compare: (item) => compareItems(save, item), sheet: () => [], arena: getArena, card: getCard,
    cardText: (id, rank) => fillText(getCard(id), rank), ultimateText: (id) => { const u = getUltimate(id); return { name: u.name, desc: fillText(u), cooldown: Number(u.ability.cooldown), mana: Number(u.ability.mana) }; }, schoolProgress: () => [], runewordsFor: () => [],
  };
  let bannerId = 0;
  return { store, actions, queries, showBanner: (tone, title, sub) => { banner.value = { id: ++bannerId, tone, title, sub }; } };
}

/* ───────────── 견본 ───────────── */

const PAGES = [{ id: 'basic', label: '기본', icon: 'ui/icon/home' }, { id: 'item', label: '아이템', icon: 'ui/icon/bag' }, { id: 'form', label: '입력', icon: 'ui/icon/gear' }, { id: 'state', label: '게이지', icon: 'ui/icon/skull' }, { id: 'text', label: '글과 색', icon: 'ui/icon/book' }] as const;
type Page = (typeof PAGES)[number]['id'];

function Gallery({ page: first, showBanner }: { page: Page; showBanner?: ShowBanner }) {
  const page = useSignal<Page>(first), store = useStore(), save = useSave();
  return (
    <div class="ts-gallery">
      <Panel title="부품 견본" icon="ui/icon/book" size="full" scope bodyId="gal" aside={<Gold amount={save?.gold ?? 0} />}
        tabs={<Tabs label="견본" tabs={PAGES} value={page.value} onChange={(v) => { page.value = v; }} panelId="gal" />}
        footer={<><KeyHint action="uiConfirm" label="고르기" /><KeyHint action="uiAlt" label="보조" /><KeyHint action="uiCancel" label="닫기" />
          <Select variant="step" label="장치" value={store.device.value} options={[{ value: 'kbm', label: '키보드' }, { value: 'pad', label: '패드' }, { value: 'touch', label: '터치' }]} onChange={(v) => { store.device.value = v; }} /></>}>
        <div class="ts-col" style="padding:calc(2 * var(--px))">
          {page.value === 'basic' && <BasicPage showBanner={showBanner} />}
          {page.value === 'item' && <ItemPage />}
          {page.value === 'form' && <FormPage />}
          {page.value === 'state' && <StatePage />}
          {page.value === 'text' && <TextPage />}
        </div>
      </Panel>
      <ConfirmDialog />
      <ToastStack />
      <Banner />
    </div>
  );
}

function BasicPage({ showBanner }: { showBanner?: ShowBanner }) {
  const actions = useActions(), modal = useSignal(false), busy = useSignal(false), pressed = useSignal(true), tab = useSignal('a');
  return (
    <div class="ts-cols">
      <Section heading="단추">
        <div class="ts-row">
          <Button icon="ui/icon/check">보통</Button>
          <Button kind="primary" hotkey="KeyV">출발</Button>
          <Button kind="danger">팔기</Button>
          <Button kind="ghost">건너뛰기</Button>
        </div>
        <div class="ts-row" style="margin-top:var(--gap)">
          <Button disabled="골드가 모자랍니다">못 누름</Button>
          <Button kind="primary" disabled="레벨 30이 필요합니다">잠긴 출발</Button>
          <Button kind="danger" disabled>못 팖</Button>
          <Button kind="ghost" disabled>없음</Button>
          <Button busy={busy.value} onClick={() => { busy.value = true; setTimeout(() => { busy.value = false; }, 1500); }}>저장</Button>
          <Button pressed={pressed.value} onClick={() => { pressed.value = !pressed.value; }}>눌림</Button>
        </div>
        <div class="ts-row" style="margin-top:var(--gap)">
          <Button size="sm">작은 단추</Button><Button size="lg" kind="primary">큰 단추</Button><Button icon="ui/icon/trash" label="버리기" /><Button icon="ui/icon/sort" label="정리" kind="ghost" />
        </div>
        <div style="margin-top:var(--gap)"><Button block>가로로 긴 단추. 글이 길어지면 두 줄로 넘어가고 잘리지 않습니다</Button></div>
      </Section>
      <Section heading="탭과 목록">
        <Tabs small label="작은 탭" tabs={[{ id: 'a', label: '무기', count: 12 }, { id: 'b', label: '방어구', dot: true }, { id: 'c', label: '장신구' }, { id: 'd', label: '잠김', disabled: '레벨 20부터 열립니다' }]} value={tab.value} onChange={(v) => { tab.value = v; }} />
        <ArenaList />
      </Section>
      <Section heading="창과 알림">
        <div class="ts-row">
          <Button onClick={() => { modal.value = true; }}>모달</Button>
          <Button kind="danger" onClick={() => actions.confirm(fill(LABELS.bag.sellAsk, { name: '붉은 맹세', gold: '1,240' }), () => actions.say('팔았습니다', 'good'), '팔기', '그만두기')}>확인 창</Button>
          <Button onClick={() => actions.say('가방이 가득 찼습니다. 바닥에 남겨 둡니다', 'bad')}>나쁜 알림</Button>
          <Button onClick={() => { actions.say('물약 두 병을 벨트에 채웠습니다'); actions.say('레벨 12가 되었습니다', 'level'); actions.say('첫 보스 사냥', 'achievement'); }}>여러 알림</Button>
        </div>
        <div class="ts-row" style="margin-top:var(--gap)">
          {showBanner && (['wave', 'boss', 'clear', 'loot', 'level', 'school'] as const).map((t) => <Button key={t} size="sm" onClick={() => showBanner(t, BANNERS[t][0], BANNERS[t][1])}>{BANNERS[t][2]}</Button>)}
        </div>
      </Section>
      <Section heading="툴팁">
        <div class="ts-row">
          <Tooltip tip="한 줄 설명입니다."><Button>짧은 설명</Button></Tooltip>
          <Tooltip side="top" tip={<><p class="ts-goldtext">수확 게이지</p><p>빨리, 맞지 않고 끝낼수록 보스 뒤 상자가 좋아집니다. 쓰러지면 이 구간의 게이지를 잃습니다.</p></>}><Button>긴 설명</Button></Tooltip>
          <Tooltip tip={() => ({ body: () => '첫 장', compare: () => '둘째 장' })}><Button>두 장</Button></Tooltip>
        </div>
        <Divider />
        <Divider label="나눔 줄" />
        <div class="ts-row"><KeyHint action="basic" label="베기" /><KeyHint action="evade" label="구르기" /><KeyHint action="ultimate" label="궁극" /><KeyHint action="pause" /><KeyHint code="IntlRo" label="모르는 키" /><KeyHint action="interact" touch="tap" label="열기" /><Spinner /></div>
      </Section>
      {modal.value && (
        <Modal title="수확 상자" icon="ui/icon/bag" size="md" onClose={() => { modal.value = false; }} footer={<><Button onClick={() => { modal.value = false; }}>나중에</Button><Button kind="primary" autoFocus onClick={() => { modal.value = false; actions.say('상자를 열었습니다', 'loot'); }}>열기</Button></>}>
          <p>보스를 잡으면 상자가 열립니다. 이 창에서는 Tab과 화살표가 창 안에서만 돕니다.</p>
          <TextInput label="이름" value="새싹" onChange={() => {}} maxLength={8} />
        </Modal>
      )}
    </div>
  );
}
const BANNERS = { wave: ['7웨이브', '둘러싸이면 휠윈드', '웨이브'], boss: ['토마토 대왕', '용광로의 주인', '보스'], clear: ['웨이브 끝', undefined, '정리'], loot: ['불갈퀴', '전장 고유 한손도끼', '전리품'], level: ['레벨 13', '능력치 점수 5', '레벨'], school: ['화염의 길', SCHOOL_DEFS.fire.blurb, '계열'] } as const satisfies Record<string, readonly [string, string | undefined, string]>;

function ArenaList() {
  const pick = useSignal('T01'), list = ['T01', 'T02', 'T03', 'T04'].map(getArena);
  return (
    <List label="전장" items={list} keyOf={(a) => a.id} selected={pick.value} onSelect={(a) => { pick.value = a.id; }} disabled={(a) => a.id === 'T04'}
      render={(a) => <><Icon id={`icon/enemy/${a.bosses[0]}`} scale={0.5} dim={a.id === 'T04'} /><span class="ts-grow">{a.name}<small style="display:block">{a.ruleName} · 권장 레벨 {a.baseLevel}</small></span>{a.id === 'T04' ? <Icon id="ui/lock/closed" label="잠김" /> : <span class="ts-text-sm">최고 {a.order * 4}</span>}</>} />
  );
}

const EQUIPS: readonly EquipSlot[] = ['weapon1', 'shield1', 'helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
function ItemPage() {
  const save = useSave(), picked = useSignal<string | null>(null), actions = useActions();
  if (!save) return null;
  const foot = <TipKeys press="끼기" second="잠금" />;
  return (
    <div class="ts-cols">
      <Section heading="낀 것" aside={<Portrait look={save.look} level={save.level} scale={2} label={save.name} />}>
        <Grid label="낀 장비" cols={5} gap="md">
          {EQUIPS.map((s) => <EquipSlotView key={s} slot={s} item={save.equip[s]} progress={s === 'weapon1' ? 0.6 : undefined} />)}
        </Grid>
        <Divider />
        <Section heading="품질" skin="none">
          <div class="ts-row">{QUALITIES.map((q) => <QualitySample key={q} quality={q} />)}</div>
        </Section>
      </Section>
      <Section heading="가방" aside={<span class="ts-num ts-dimtext">{save.bag.length} / 60</span>}>
        <Grid label="가방">
          {save.bag.map((it, i) => (
            <ItemSlot key={it.uid} item={it} selected={picked.value === it.uid} unusable={i === 5} against={rivalOf(save, it)} deltas={() => itemDeltas(save, it)} progress={DB.bases.get(it.base)?.slot === 'weapon' ? it.level / 20 : undefined} foot={foot}
              onPress={() => { picked.value = it.uid; actions.seen(it.uid); }} onSecondary={() => actions.toggleLock(it.uid)} />
          ))}
          {Array.from({ length: 4 }, (_, i) => <ItemSlot key={`e${i}`} />)}
          <ItemSlot locked emptyLabel="잠긴 칸" />
        </Grid>
      </Section>
      <Section heading="룬과 물약">
        <Grid label="룬과 물약">
          {RUNES.slice(0, 8).map((r, i) => <ItemSlot key={r.id} icon={`icon/rune/${r.id}`} name={`${r.name} 룬`} count={i * 3} dim={i === 0} />)}
          <ItemSlot icon="icon/potion/P_LIFE_3" name="생명 물약" count={12} quality="magic" />
          <ItemSlot icon="icon/gem/GEM_ruby_4" name="자두 루비" count={2} />
          <ItemSlot icon="icon/gold/3" name="골드" count={12400} />
        </Grid>
      </Section>
      <Section heading="두 장 툴팁"><TipPreview save={save} /></Section>
    </div>
  );
}
const itemDeltas = (save: SaveData, item: ItemInstance) => compareItems(save, item);
function QualitySample({ quality }: { quality: Quality }) {
  return <span class="ts-text-sm" style={{ color: qualityVar(quality) }}>{QUALITY_NAME[quality]}</span>;
}
function TipPreview({ save }: { save: SaveData }) {
  const item = save.bag[3], tip = itemTip(item, { against: save.equip.weapon1, deltas: () => itemDeltas(save, item), foot: <TipKeys press="끼기" second="팔기" third="잠금" /> });
  return <div class="ts-row" style="align-items:flex-start">{tip.body()}{tip.compare?.()}</div>;
}

function FormPage() {
  const store = useStore(), actions = useActions(), s = store.settings.value, name = useSignal('새싹'), memo = useSignal('저장 글이 여기에 들어갑니다.\n여러 줄도 됩니다.'), stars = useSignal(3), pickup = useSignal(s.autoPickup), arena = useSignal('T05');
  const bad = name.value.trim() === '' ? LABELS.create.badName : undefined;
  return (
    <div class="ts-cols">
      <Section heading={LABELS.settings.heading}>
        <Field label={LABELS.settings.uiScale} hint="0.8배에서 1.5배"><Slider label={LABELS.settings.uiScale} min={0.8} max={1.5} step={0.05} value={s.uiScale} onChange={(v) => actions.setSettings({ uiScale: v })} format={(v) => `${v.toFixed(2)}배`} /></Field>
        <Field label={LABELS.settings.master}><Slider label={LABELS.settings.master} value={s.master} onChange={(v) => actions.setSettings({ master: v })} /></Field>
        <Field label={LABELS.settings.music}><Slider label={LABELS.settings.music} value={0.4} onChange={() => {}} disabled /></Field>
        <Field label={LABELS.settings.autoPickup}><Select variant="step" label={LABELS.settings.autoPickup} value={pickup.value} options={(['all', 'magic', 'rare'] as const).map((v) => ({ value: v, label: LABELS.settings.pickup[v] }))} onChange={(v) => { pickup.value = v; }} /></Field>
        <Field label="전장"><Select label="전장" value={arena.value} options={[...DB.arenas.values()].map((a, i) => ({ value: a.id, label: a.name, disabled: i > 11 ? `레벨 ${a.baseLevel}부터` : undefined }))} onChange={(v) => { arena.value = v; }} /></Field>
      </Section>
      <Section heading="스위치">
        <div class="ts-col">
          <Toggle label={LABELS.settings.damageNumbers} value={s.damageNumbers} onChange={(v) => actions.setSettings({ damageNumbers: v })} />
          <Toggle label={LABELS.settings.hitstop} hint="때릴 때 화면이 잠깐 멎습니다" value={s.hitstop} onChange={(v) => actions.setSettings({ hitstop: v })} />
          <Toggle variant="check" label={LABELS.settings.showTutorial} value={s.showTutorial} onChange={(v) => actions.setSettings({ showTutorial: v })} />
          <Toggle label={LABELS.settings.lab} value={false} onChange={() => {}} disabled="첫 판을 마치면 열립니다" />
        </div>
      </Section>
      <Section heading="글 칸">
        <Field label={LABELS.create.name} hint={LABELS.create.nameHint} stack><TextInput label={LABELS.create.name} value={name.value} onChange={(v) => { name.value = v; }} maxLength={8} placeholder="이름" error={bad} /></Field>
        <Field label={LABELS.settings.importSave} stack><TextInput multiline rows={3} label={LABELS.settings.importSave} value={memo.value} onChange={(v) => { memo.value = v; }} /></Field>
        <Field label={LABELS.result.rate}><Stars value={stars.value} onChange={(v) => { stars.value = v; }} label={LABELS.result.rate} /></Field>
        <Field label="평균"><Stars value={3.5} /></Field>
      </Section>
    </div>
  );
}

function StatePage() {
  const life = useSignal(62), m = useMetrics();
  return (
    <div class="ts-cols">
      <Section heading="막대">
        <div class="ts-col">
          <Bar kind="life" label="생명력" value={life.value} max={100} shield={24} ghost text size="lg" gold pulse={life.value < 30} />
          <Bar kind="mana" label="기력" value={38} max={60} text />
          <Bar kind="xp" label="경험치" value={0.42} size="sm" />
          <Bar kind="weaponxp" label="무기 경험치" value={0.7} size="sm" ticks={5} />
          <Bar kind="train" label="훈련" value={0.55} mark={0.8} text="훈련 레벨 11 / 20" />
          <Bar kind="stagger" label="기절" value={0.3} size="sm" />
          <div class="ts-row"><Button size="sm" onClick={() => { life.value = Math.max(0, life.value - 20); }}>맞기</Button><Button size="sm" onClick={() => { life.value = Math.min(100, life.value + 30); }}>마시기</Button></div>
        </div>
      </Section>
      <Section heading="게이지">
        <div class="ts-col">
          <Gauge kind="card" label="카드 게이지" value={0.64} text="다음 카드까지 11마리" />
          <Gauge kind="harvest" label="수확 게이지" value={1} text="수확 게이지" />
          <Gauge kind="boss" label="토마토 대왕" value={life.value / 100} ghost text="토마토 대왕" marks={[0.35, 0.7]} />
        </div>
      </Section>
      <Section heading="계열과 전장" skin="dark">
        <div class="ts-row">{SCHOOLS.map((s) => <span key={s} class="ts-key" style={{ color: `var(--s-${s})` }}><SchoolPip school={s} />{SCHOOL_DEFS[s].name}</span>)}</div>
        <div class="ts-row" style="margin-top:var(--gap)">{SCHOOLS.map((s) => <Icon key={s} id={`icon/school/${s}`} label={SCHOOL_DEFS[s].name} />)}</div>
      </Section>
      <Section heading="배율" skin="parchment">
        <p>화면 {m.w}×{m.h}, 물리 배율 {m.dpr}, 그림 {m.k}점, 칸 {m.slotK}점, {m.form}{m.portrait ? ' 세로' : ''}</p>
        <p class="ts-dimtext">{Object.entries(m.text).map(([k, t]) => `${k} ${t.font.replace('Galmuri', 'G')} ${t.size.toFixed(1)}`).join(' · ')}</p>
        <p>{fmtShort(1234567)} · {fmtClock(3725)} · {fmtSpan(3900)}</p>
      </Section>
    </div>
  );
}

function TextPage() {
  const uq = UNIQUES[0];
  const paper = (q: Quality): ComponentChildren => <span key={q} style={{ color: `var(--qp-${q})` }}>{QUALITY_NAME[q]}</span>;
  return (
    <div class="ts-cols">
      <Section heading="글 크기">
        <p class="ts-text-title">과즙</p><p class="ts-text-xl">더 깊이 들어갑니다</p><p class="ts-text-lg">무기의 궁극이 열렸습니다</p><p class="ts-text-md">본문: 베고, 터뜨리고, 더 깊이.</p><p class="ts-text-sm">작은 글: 주운 전리품은 잃지 않습니다.</p><p class="ts-num">0123456789 +12.5% 3:05</p>
        <p class="ts-dimtext">흐린 글</p><p class="ts-good">좋아짐 +12</p><p class="ts-bad">나빠짐 -8</p><p class="ts-goldtext">금빛 글</p>
      </Section>
      <Section heading="양피지" skin="parchment">
        <p>{uq.flavor}</p><p class="ts-dimtext">룬워드는 소켓 순서대로 박아야 합니다.</p><div class="ts-row">{QUALITIES.map(paper)}</div>
        <List label="룬워드" items={RUNEWORDS.slice(0, 3)} keyOf={(r) => r.id} render={(r) => <><Icon id={`icon/rune/${r.runes[0]}`} /><span class="ts-grow">{r.name}</span><span class="ts-text-sm">레벨 {r.reqLevel}</span></>} />
      </Section>
      <Section heading="조사">
        <p>{fill(LABELS.bag.sellAsk, { name: '갈고리 도끼', gold: 320 })}</p><p>{fill(LABELS.loading.heading, { arena: getArena('T01').name })}</p><p>{fill(LABELS.portal.outcome, { arena: getArena('T03').name })}</p><p>{fill(LABELS.altar.crafted, { name: RUNEWORDS[0].name })}</p>
      </Section>
      <Section heading="다른 판" skin="dark">
        <Panel skin="plain" size="sm"><p>쇠 테만 있는 판</p></Panel>
        <Panel skin="glass" size="sm"><p>전투 화면 위의 유리 판</p></Panel>
        <Panel skin="parchment" size="sm"><p>양피지 판</p></Panel>
      </Section>
    </div>
  );
}

/* ───────────── 열기 ───────────── */

const CSS = '.ts-gallery{position:absolute;inset:0;padding:calc(3*var(--px));padding-top:calc(6*var(--px));background:radial-gradient(circle at 50% 20%,#3a1830,#14080c 75%)}.ts-gallery .ts-panel-foot .ts-step{width:calc(10*var(--fs-md))}.ts-gallery .ts-section-dark>.ts-panel{margin-bottom:var(--gap)}';

/** 견본을 연다. 돌려준 함수로 닫는다. 시작 쪽은 ?page= 로 정한다 */
export function mountGallery(host: HTMLElement, { showBanner, ...bind }: UiBinding = createDemoBinding(), sfx?: Parameters<typeof UiProvider>[0]['sfx']): () => void {
  const want = new URLSearchParams(location.search).get('page'), page = PAGES.find((p) => p.id === want)?.id ?? 'basic';
  render(<UiProvider {...bind} sfx={sfx} ownKeys><style>{CSS}</style><Gallery page={page} showBanner={showBanner} /></UiProvider>, host);
  return () => render(null, host);
}
