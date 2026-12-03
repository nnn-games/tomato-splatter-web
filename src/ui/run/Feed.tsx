// 판의 알림: 배너(웨이브·보스·공명·궁극), 전리품 알림 줄, 무기 레벨업·궁극 개방 연출, 고른 카드가 날아가는 표시.
import { useEffect, useRef } from 'preact/hooks';
import type { AppStore, Toast } from '@/app/contract';
import type { World } from '@/core/contracts';
import { DB, LABELS, WEAPON_LEVEL_DAMAGE } from '@/data';
import { Icon, KeyHint } from '../components';
import { toastHold } from '../components/toastQueue';
import { useActions, useQueries, useStore } from '../context';
import { cx, fill, fmtPct, qualityVar, schoolVar } from '../format';
import type { Moment, RunLedger } from './ledger';
import { RUN_TEXT } from './text';

const M = RUN_TEXT.moment;
/** 판의 배너 하나(store.banner의 값) */
export type Banner = NonNullable<AppStore['banner']['value']>;

/* ───────────────────────── 배너 ───────────────────────── */

const bossIcon = (world: World): string => {
  const boss = world.bossId !== null ? world.enemies.find((e) => e.id === world.bossId) : undefined;
  return boss ? `icon/enemy/${boss.def}` : 'ui/icon/skull';
};

/**
 * 웨이브·공명·레벨 배너. 공명은 계열 문장, 궁극은 그 그림을 곁들인다.
 * hide: 이 배너를 다른 자리(위쪽 보스 띠·웨이브 판)가 대신 보이는 동안 가운데는 비운다. 전투 한가운데를 덮지 않는다.
 * banner: 보일 배너(창이 닫힌 뒤 이어 보이는 것 포함). 주지 않으면 store의 배너다
 */
export function RunBanner({ world, hide = false, banner }: { world: World; hide?: boolean; banner?: Banner | null }) {
  const live = useStore().banner.value, b = banner === undefined ? live : banner;
  if (!b || hide) return <div class="rs-banner-box" role="status" aria-live="polite" />;
  let icon: string | null = null, color: string | undefined;
  if (b.tone === 'boss') icon = bossIcon(world);
  else if (b.tone === 'school') {
    const school = world.school;
    if (school) {
      icon = `icon/school/${school}`;
      color = schoolVar(school);
    }
  } else if (b.tone === 'level') {
    const ult = world.hero.build.weapon.ultimate ? DB.ultimates.get(world.hero.build.weapon.ultimate) : undefined;
    icon = ult && b.title.includes(ult.name) ? `icon/ultimate/${ult.id}` : 'ui/icon/upgrade';
  } else if (b.tone === 'loot') icon = 'ui/icon/bag';
  else if (b.tone === 'clear') icon = 'ui/icon/check';
  return (
    <div class={cx('rs-banner-box', `rs-banner-at-${b.tone}`)} role="status" aria-live="polite">
      <div key={b.id} class={cx('rs-banner', `rs-banner-${b.tone}`)} style={color ? { '--sc': color } : undefined}>
        {icon && <Icon id={icon} scale={b.tone === 'boss' || b.tone === 'school' || b.tone === 'level' ? 1 : 1.5} class="rs-banner-icon" />}
        <div class="rs-banner-body">
          <strong>{b.title}</strong>
          {b.sub && <span>{b.sub}</span>}
        </div>
      </div>
    </div>
  );
}

/** 보스 등장·국면 알림. 위쪽 웨이브 판 자리에 띠로 건다(보스 막대 위). 보스와 영웅, 보스의 말풍선을 덮지 않는다 */
export function BossCall({ world, banner }: { world: World; banner: { id: number; title: string; sub?: string } }) {
  return (
    <section key={banner.id} class="rs-bosscall" role="status" aria-live="polite">
      <Icon id={bossIcon(world)} scale={0.5} class="rs-bosscall-icon" />
      <div class="rs-bosscall-body">
        {banner.title && <strong>{banner.title}</strong>}
        {banner.sub && <span>{banner.sub}</span>}
      </div>
    </section>
  );
}

/* ───────────────────────── 알림 ───────────────────────── */

const LIFE_MS: Readonly<Record<Toast['kind'], number>> = { info: 3600, good: 3200, bad: 4200, loot: 4200, level: 4200, achievement: 5200 };
const ICON: Readonly<Record<Toast['kind'], string>> = { info: 'ui/icon/info', good: 'ui/icon/check', bad: 'ui/icon/warn', loot: 'ui/icon/bag', level: 'ui/icon/upgrade', achievement: 'ui/star/full' };

/** 동료 대사 알림의 그림(app/run.ts talk). 보스 배너가 떠 있는 동안은 미뤘다가 배너 뒤에 보인다(B49) */
const TALK_ICON = 'ui/icon/party';
/**
 * 오른쪽(세로 폰은 아래)의 알림 줄. 로비처럼 한 번에 하나만 보이고 나머지는 줄을 선다. 문제 알림이 먼저다.
 * 기다리는 것이 있으면 지금 것을 짧게 보이고 "+n"으로 남은 수를 알린다. 전리품은 그림과 품질 색을 크게, 나머지는 작게.
 * hold: 가운데 배너가 떠 있는 동안은 아무것도 꺼내지 않는다(배너가 알림을 덮지 않게, 배너 뒤에 차례로).
 * freeze: 고르는 화면·일시정지·창이 열려 있다. 알림을 모두 숨기고 보관했다가(store 수명이 끝나도) 닫히면 이어서 보인다. 어둠 막 뒤로 비치지 않는다
 */
export function RunToasts({ hold = false, freeze = false }: { hold?: boolean; freeze?: boolean }) {
  const store = useStore();
  const boss = store.banner.value?.tone === 'boss';
  const queue = toastHold(store).view(store.toasts.value, freeze, 'run').queue;
  const all = boss ? queue.filter((t) => t.icon !== TALK_ICON) : queue;
  const now = hold || freeze ? undefined : all.find((t) => t.kind === 'bad') ?? all[0], waiting = all.length - 1;
  return (
    <ol class="rs-toasts" role="log" aria-live="polite" aria-label="알림">
      {now && <ToastRow key={now.id} toast={now} waiting={waiting} />}
    </ol>
  );
}
/** 줄이 길면 하나를 짧게 보인다. store의 알림 수명(8~11초) 안에 기다리던 것이 차례를 얻게 한다 */
const crowdMul = (waiting: number): number => (waiting <= 0 ? 1 : waiting === 1 ? 0.7 : waiting === 2 ? 0.55 : 0.42);
function ToastRow({ toast, waiting }: { toast: Toast; waiting: number }) {
  const store = useStore(), actions = useActions(), timer = useRef(0), life = Math.max(1200, LIFE_MS[toast.kind] * crowdMul(waiting));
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
  const loot = toast.kind === 'loot';
  return (
    <li class={cx('rs-toast', `rs-toast-${toast.kind}`, loot && toast.quality && `rs-toast-q-${toast.quality}`)} role={toast.kind === 'bad' ? 'alert' : undefined} data-ui style={{ '--life': `${life}ms`, '--q': toast.quality ? qualityVar(toast.quality) : undefined }}
      onPointerEnter={() => window.clearTimeout(timer.current)} onPointerLeave={() => start(1200)} onClick={() => dismissToast(toast.id)}>
      <Icon id={toast.icon ?? ICON[toast.kind]} scale={toast.icon?.startsWith('icon/') ? 0.5 : 1} />
      <span class="rs-toast-text" style={toast.quality ? { color: qualityVar(toast.quality) } : undefined}>{toast.text}</span>
      {waiting > 0 && <small class="rs-toast-more" aria-label={`알림 ${waiting}개 더`}>{`+${waiting}`}</small>}
    </li>
  );
}

/* ───────────────────────── 무기 레벨업·궁극 개방 ───────────────────────── */

const HOLD_MS: Readonly<Record<Moment['kind'], number>> = { weapon: 2400, ultimate: 4200 };

/** 시간을 멈추지 않는 작은 연출. 한 번에 하나씩 보인다(docs/03-ultimates.md 열리는 순간) */
export function Moments({ ledger, world }: { ledger: RunLedger; world: World }) {
  const q = useQueries(), started = useRef(new Map<number, number>());
  const now = performance.now();
  let m = ledger.moments[0];
  while (m) {
    const at = started.current.get(m.seq) ?? now;
    started.current.set(m.seq, at);
    if (now - at < HOLD_MS[m.kind]) break;
    started.current.delete(m.seq);
    ledger.shown(m.seq);
    m = ledger.moments[0];
  }
  if (!m) return null;
  const item = world.hero.build.weapon;
  if (m.kind === 'ultimate' && m.ultimate) {
    const u = q.ultimateText(m.ultimate);
    return (
      <div key={m.seq} class="rs-moment rs-moment-ult" role="status" aria-live="assertive" style={{ '--hold': `${HOLD_MS.ultimate}ms` }}>
        <Icon id={`icon/ultimate/${m.ultimate}`} scale={1.5} class="rs-moment-art" />
        <div>
          <p class="rs-moment-kicker">{M.ultimateOpen}</p>
          <p class="rs-moment-name">{u.name}</p>
          <p class="rs-moment-desc">{u.desc}</p>
          <p class="rs-moment-use"><KeyHint action="ultimate" label={M.useNow} /></p>
        </div>
      </div>
    );
  }
  const left = Math.max(0, item.maxLevel - m.to);
  return (
    <div key={m.seq} class="rs-moment rs-moment-weapon" role="status" aria-live="polite" style={{ '--hold': `${HOLD_MS.weapon}ms` }}>
      <Icon id={`icon/class/${item.weaponClass}`} class="rs-moment-art" />
      <div>
        <p class="rs-moment-name" style={{ color: qualityVar(item.quality) }}>{item.name}</p>
        <p class="rs-moment-kicker">{fill(M.weaponUp, { a: m.from, b: m.to })}</p>
        <p class="rs-moment-desc">{`${fill(M.damage, { pct: fmtPct(WEAPON_LEVEL_DAMAGE * (m.to - m.from), 1) })}${left > 0 && item.ultimate ? ` · ${fill(M.toUltimate, { n: left })}` : ''}`}</p>
      </div>
    </div>
  );
}

/* ───────────────────────── 고른 카드 ───────────────────────── */

const FLY_MS = 900;
/** 고른 카드가 위로 날아가며 사라진다. 융합은 두 바탕 카드가 하나로 합쳐진다(docs/02-fusions.md 화면) */
export function CardFlourish({ world }: { world: World }) {
  const seen = useRef({ n: world.tally.cardsTaken.length, id: '', at: -1e9 });
  const taken = world.tally.cardsTaken, s = seen.current;
  if (taken.length > s.n) {
    s.n = taken.length;
    s.id = taken[taken.length - 1];
    s.at = performance.now();
  } else if (taken.length < s.n) s.n = taken.length;
  if (!s.id || performance.now() - s.at > FLY_MS) return null;
  const def = DB.cards.get(s.id);
  if (!def) return null;
  const parents = def.kind === 'fusion' && def.needs ? def.needs.cards : null;
  return (
    <div key={s.at} class={cx('rs-fly', parents && 'rs-fly-fusion')} aria-hidden="true" style={{ '--sc': schoolVar(def.school) }}>
      {parents && <Icon id={`icon/card/${parents[0]}`} scale={1.5} class="rs-fly-a" />}
      {parents && <Icon id={`icon/card/${parents[1]}`} scale={1.5} class="rs-fly-b" />}
      <Icon id={`icon/card/${def.id}`} scale={2} class="rs-fly-card" />
      <span class="rs-fly-name sh-ol">{def.name}</span>
      <span class="rs-fly-sub sh-ol">{LABELS.cards.kind[def.kind]}</span>
    </div>
  );
}
