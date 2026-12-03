// 판 화면의 뿌리: HUD와 알림, 고르는 화면(카드·갈림길·쓰러짐), 일시정지. store.screen이 'run'일 때 올린다.
import './run.css';
import '../shared/shared.css';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { DB, LABELS } from '@/data';
import { useEnv, useStore } from '../context';
import { cx, fill } from '../format';
import { useHudTick, useMetrics, useSave } from '../hooks';
import { TutorialBubble } from '../shared/TutorialBubble';
import { Checkpoint } from './Checkpoint';
import { DeadPanel, DownedBar } from './Down';
import { BossCall, CardFlourish, Moments, RunBanner, RunToasts, type Banner } from './Feed';
import { ActionBar, AllyList, BossBar, BossStrip, EffectsRow, PlayerFrame, RunStatus, WavePlaque, WeaponStrip } from './Hud';
import { ledgerOf } from './ledger';
import { bossView } from './model';
import { CardOffer } from './Offer';
import { PausePanel } from './Pause';
import { overlapArea, pickSlot, screenActors, type ScreenBox, type TutSlot } from './view';

/**
 * 전투 중 안내 쪽지가 갈 수 있는 자리(앞이 먼저). 위 띠(웨이브·보스 막대 아래), 아래 띠(무기 칸 위), 가로 화면의 왼쪽 가운데(영웅·보스가 모두 위아래 띠에 걸칠 때).
 * 영웅·보스 그림(렌더 카메라 좌표)과 터치 단추에 겹치지 않는 첫 자리에 둔다. 가로 화면은 아래 띠가 먼저다(위 띠는 웨이브 판·보스 막대가 이미 쓰고, 영웅 머리가 가깝다)
 */
const SLOTS_WIDE: readonly TutSlot[] = ['bottom', 'top', 'side'];
/** 세로 폰은 아래 띠가 조이스틱·터치 단추와 겹친다. 위 띠(HUD 아래), 가운데 아래, 터치 단추 바로 위, 왼쪽 옆 */
const SLOTS_TALL: readonly TutSlot[] = ['top', 'mid', 'low', 'side'];
/** 쪽지와 영웅 그림 사이에 둘 최소 틈(CSS 픽셀) */
const HERO_GAP = 24;
/** 터치 단추(조이스틱 받침 포함) */
const TOUCH_SEL = '.ts-touch:not([hidden]) .ts-touch-btn:not([hidden]):not(.off), .ts-touch:not([hidden]) .ts-touch-base';
/**
 * 세로 폰 아래 알림 줄이 비킬 터치 단추(화면 아래 절반의 것만 센다). 오른쪽 위 일시정지 단추는 빼고,
 * 스틱 받침은 끄는 손가락을 따라 화면 가운데까지 올라오므로 뺀다(제자리는 단추 맨 위보다 낮다). 꺼진 단추도 자리를 지키므로 넣는다
 */
const KEYS_SEL = '.ts-touch:not([hidden]) .ts-touch-btn:not([hidden]):not([data-id=pause])';
/** 아래 알림 줄과 그 아래 터치 단추·쪽지 사이 틈(CSS 픽셀) */
const LOW_GAP = 8;

/**
 * 영웅이 밑에 들어가면 옅게 할 HUD 무리(클래스, 잴 요소). 안내 쪽지는 pickSlot이 따로 비키므로 넣지 않는다.
 * 위 가운데는 웨이브 판·보스 막대·보스 띠만 잰다(무리 상자는 쪽지 자리까지 덮는다)
 */
const HUD_GROUPS: readonly (readonly [string, string])[] = [
  ['rs-under-tl', '.rs-tl'],
  ['rs-under-tr', '.rs-tr > .rs-status, .rs-tr .rs-toast'],
  ['rs-under-tc', '.rs-tc > .rs-wave, .rs-tc > .rs-boss, .rs-tc > .rs-bosscall, .rs-tc > .rs-boss-strip, .rs-hud > .rs-boss-strip'],
  ['rs-under-bc', '.rs-bar-row'],
  ['rs-under-low', '.rs-toasts-low .rs-toast'],
];
/** 영웅 몸 상자의 이만큼이 HUD 밑이면 옅게 한다 */
const UNDER_SHARE = 0.2;
/** 쪽지 자리를 옮긴 뒤 다시 옮기기까지 기다리는 시간(ms) */
const SLOT_HOLD_MS = 400;
/** 가운데 배너와 영웅 몸 사이에 둘 틈(CSS 픽셀) */
const BANNER_GAP = 6;

/** 창이 닫힌 뒤 이어 보이는 배너의 종류. 보스 배너는 보스 등장 연출과 같이 가므로 다시 띄우지 않는다 */
const REPLAY: ReadonlySet<Banner['tone']> = new Set(['wave', 'school', 'level', 'clear', 'loot']);
const REPLAY_MS = 1700;
/**
 * 창(고르는 화면·일시정지·가방)이 열린 동안 뜬 배너는 숨겨 두었다가 창이 닫히면 이어서 한 번 보인다.
 * 창이 닫혔을 때 store에 새 배너가 있으면 그것이 먼저다
 */
function useHeldBanner(live: Banner | null, covered: boolean): Banner | null {
  const missed = useRef<Banner | null>(null), seen = useRef(-1);
  const [again, setAgain] = useState<Banner | null>(null);
  if (live) {
    if (!covered) {
      seen.current = live.id;
      missed.current = null;
    } else if (live.id !== seen.current && REPLAY.has(live.tone)) missed.current = live;
  }
  const due = !covered && !live && missed.current !== null;
  useEffect(() => {
    const b = missed.current;
    if (!due || !b) return;
    missed.current = null;
    seen.current = b.id;
    setAgain(b);
  }, [due]);
  useEffect(() => {
    if (!again) return;
    const t = window.setTimeout(() => setAgain(null), REPLAY_MS);
    return () => window.clearTimeout(t);
  }, [again]);
  useEffect(() => {
    if (live && !covered && again) setAgain(null);
  }, [live?.id, covered]);
  return covered ? null : live ?? again;
}

export function RunScreen() {
  const store = useStore(), save = useSave(), m = useMetrics(), env = useEnv();
  useHudTick();
  const [slot, setSlot] = useState<TutSlot | null>(null);
  const [under, setUnder] = useState('');
  const [bannerLow, setBannerLow] = useState<number | null>(null);
  const [lowLift, setLowLift] = useState<number | null>(null);
  const bannerHome = useRef<number | null>(null);
  const movedAt = useRef(-1e9);
  const rootRef = useRef<HTMLDivElement>(null);
  const slots = useRef<Partial<Record<TutSlot, HTMLDivElement | null>>>({}), bubbleBox = useRef<HTMLDivElement>(null);
  const world = store.world.value;
  const touch = store.device.value === 'touch', panel = store.panel.value;
  const overlay = !world ? null : world.offer !== null ? 'offer' : world.phase === 'checkpoint' ? 'checkpoint' : world.phase === 'dead' ? 'dead' : null;
  // 고르는 화면·일시정지·창이 열린 동안은 판 안내(웨이브 판·배너)와 알림을 숨기고 보관한다. 어둠 막 뒤로 비치지 않는다
  const covered = overlay !== null || panel !== null;
  const banner = useHeldBanner(store.banner.value, covered);
  const tut = store.tutorial.value;
  const order = touch && m.portrait ? SLOTS_TALL : SLOTS_WIDE;
  const at: TutSlot = slot !== null && order.includes(slot) ? slot : order[0];
  // 보스 등장 배너(이름)가 떠 있는 동안 카메라는 보스 쪽을 본다(render/run/events.ts bossIntro)
  const bossDef = world && world.bossId !== null ? world.enemies.find((e) => e.id === world.bossId) : undefined;
  const intro = banner?.tone === 'boss' && !!bossDef && banner.title === DB.bosses.get(bossDef.def)?.name;
  const actors = world ? screenActors(world, { w: m.w, h: m.h, dpr: m.dpr, intro, camera: env.camera }) : null;

  // 쪽지가 그려진 뒤 크기를 재고, 자리마다 놓일 상자를 셈해 영웅·보스·터치 단추와 겹치지 않는 자리를 고른다
  useLayoutEffect(() => {
    const el = bubbleBox.current?.firstElementChild;
    if (!actors || !el || overlay !== null) return;
    const b = el.getBoundingClientRect();
    if (b.width <= 0 || b.height <= 0) return;
    const cands: { slot: TutSlot; box: ScreenBox }[] = [];
    for (const s of order) {
      const host = slots.current[s];
      if (!host) continue;
      const r = host.getBoundingClientRect();
      // 아래 띠는 아래에서 쌓이므로 쪽지 아래 변이 자리 아래 변이다. 나머지는 위 변이 자리 위 변이다
      // 옆 자리는 세로 가운데가 기준이다(translateY(-50%)). 빈 자리(높이 0)와 쪽지가 든 자리를 같은 상자로 셈해야 두 자리를 오가며 멈추지 않는다
      const y = s === 'bottom' || s === 'low' ? r.bottom - b.height : s === 'side' ? r.top + r.height / 2 - b.height / 2 : r.top;
      const x = s === 'side' ? r.left : r.left + r.width / 2 - b.width / 2;
      cands.push({ slot: s, box: { x, y, w: b.width, h: b.height } });
    }
    const avoid = actors.boss ? [actors.hero, actors.boss] : [actors.hero];
    const keys: ScreenBox[] = [];
    if (touch) {
      for (const k of document.querySelectorAll(TOUCH_SEL)) {
        const r = k.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) keys.push({ x: r.left, y: r.top, w: r.width, h: r.height });
      }
    }
    const next = pickSlot(cands, avoid, at, Math.max(HERO_GAP, Math.round(actors.stud * 0.5)), keys);
    // 자리를 옮긴 직후에는 SLOT_HOLD_MS 동안 다시 옮기지 않는다(재는 값이 자리에 따라 달라 오가는 고리를 끊는다)
    const now = performance.now();
    if (next !== null && next !== at && now - movedAt.current >= SLOT_HOLD_MS) {
      movedAt.current = now;
      setSlot(next);
    }
  });

  // 영웅이 화면 가장자리(벽 가까운 구석)로 가 HUD 무리 밑에 들어가면 그 무리를 옅게 한다. 영웅이 HUD에 묻히지 않는다
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!actors || !root) return;
    const h = actors.hero;
    // 든 무기·여백을 뺀 몸통 쪽 상자
    const body: ScreenBox = { x: h.x + h.w * 0.2, y: h.y + h.h * 0.2, w: h.w * 0.6, h: h.h * 0.8 };
    const area = body.w * body.h;
    let next = '';
    if (overlay === null && panel === null && area > 0) {
      for (const [key, sel] of HUD_GROUPS) {
        let hit = 0;
        for (const el of root.querySelectorAll(sel)) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) hit += overlapArea(body, { x: r.left, y: r.top, w: r.width, h: r.height });
        }
        if (hit > area * UNDER_SHARE) next += ` ${key}`;
      }
    }
    if (next !== under) setUnder(next);
  });

  // 가운데 배너(전장 이름판·카드 계열 등)가 제자리에서 영웅 몸에 걸치면 영웅 발밑 아래로 내린다. 가로 폰에서 세 줄짜리 전장 규칙이 영웅 머리를 덮었다.
  // 제자리 위 변은 내리기 전에 재 둔 값으로 판단한다(내린 자리로 다시 재면 겹치지 않아 오락가락한다)
  useLayoutEffect(() => {
    const el = rootRef.current?.querySelector('.rs-banner-box > *');
    if (!actors || !el) {
      bannerHome.current = null;
      if (bannerLow !== null) setBannerLow(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (bannerLow === null) bannerHome.current = r.top;
    const top = bannerHome.current ?? r.top;
    const h = actors.hero;
    const body: ScreenBox = { x: h.x + h.w * 0.2, y: h.y + h.h * 0.15, w: h.w * 0.6, h: h.h * 0.85 };
    let want: number | null = null;
    if (overlapArea({ x: r.left, y: top, w: r.width, h: r.height }, body, BANNER_GAP) > 0) {
      const low = Math.round(body.y + body.h + BANNER_GAP);
      if (low + r.height <= m.h - BANNER_GAP) want = low;
    }
    if (want === null ? bannerLow !== null : bannerLow === null || Math.abs(want - bannerLow) > 8) setBannerLow(want);
  });

  // 세로 폰의 아래 알림 줄은 터치 단추(아래 쪽지 자리에 쪽지가 있으면 그 쪽지까지)의 맨 위 변보다 위에 둔다.
  // CSS 기본 자리(무기 칸 위)는 390×844에서 줄 y 713~736이 단추(맨 위 620)에 걸쳤다
  useLayoutEffect(() => {
    let want: number | null = null;
    if (touch && m.portrait && world) {
      let top = Infinity;
      for (const k of document.querySelectorAll(KEYS_SEL)) {
        const r = k.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && r.top > m.h / 2) top = Math.min(top, r.top);
      }
      if (tut !== null && at === 'low' && overlay === null) {
        const r = bubbleBox.current?.getBoundingClientRect();
        if (r && r.height > 0) top = Math.min(top, r.top);
      }
      if (Number.isFinite(top)) want = Math.max(0, Math.round(m.h - top + LOW_GAP));
    }
    if (want === null ? lowLift !== null : lowLift === null || Math.abs(want - lowLift) > 2) setLowLift(want);
  });

  if (!world || !actors) return null;
  const ledger = ledgerOf(world);
  ledger.observe(world, save);
  const hero = world.hero;
  const bubble = <TutorialBubble />;
  const fight = overlay === null;
  const slotted = (s: TutSlot) => (
    <div ref={(el) => { slots.current[s] = el; }} class={cx('rs-tut-slot', `rs-tut-slot-${s}`)}>
      {fight && tut !== null && at === s && <div ref={bubbleBox} class="rs-tut-box">{bubble}</div>}
    </div>
  );
  const tutUp = fight && tut !== null && at === 'top';
  // 웨이브 알림은 위쪽 웨이브 판과 같은 말이다. 폰은 판이 알림이 되고 가운데 배너를 띄우지 않는다. 넓은 화면은 배너가 뜬 동안 판의 힌트를 숨긴다
  const phone = m.form === 'phone';
  const waveCall = banner?.tone === 'wave' && banner.title === fill(LABELS.run.wave, { n: world.wave }) ? banner : null;
  // 보스 이름·국면 배너는 위쪽 띠로 웨이브 판 자리에 건다. 가운데(보스와 영웅 사이)는 비운다
  const bossCall = banner?.tone === 'boss' ? banner : null;
  // 폰의 보스전: 큰 막대(높이 30점)와 배너 대신 얇은 보스 띠를 쓰고, 보스 배너는 그 띠가 받는다. 세로는 화면 맨 위(내 상태 칸 위), 가로는 위 가운데 맨 위.
  // 큰 막대는 세로 폰에서 화면 위 31%, 가로 폰에서 40% 자리라 카메라를 옮겨도 보스 머리를 가로질렀다
  const stripAt = bossView(world) === null ? null : m.portrait ? 'top' : phone ? 'tc' : null;
  const strip = stripAt === 'top';
  const away = bossCall !== null || (phone && waveCall !== null);
  // 가운데 배너가 떠 있는 동안 알림은 줄에서 기다린다(배너가 알림을 덮지 않게). 보스 등장 연출(카메라가 보스를 보고 영웅이 화면 아래 가장자리로 밀린다) 동안도 기다린다
  const centered = (banner !== null && !away) || intro;
  const vars: Record<string, string> = {};
  if (bannerLow !== null) vars['--rs-banner-low'] = `${bannerLow}px`;
  if (lowLift !== null) vars['--rs-low-lift'] = `${lowLift}px`;
  return (
    <div ref={rootRef} class={cx('rs-root', touch && 'rs-touch', overlay && 'rs-covered', panel !== null && 'rs-paneled', tutUp && 'rs-tut-up', strip && 'rs-strip-on', banner !== null && !away && 'rs-banner-on', bannerLow !== null && 'rs-banner-low') + under} data-form={m.form} style={vars}>
      <div class="rs-hud" aria-hidden={covered || undefined}>
        {/* 카메라 천장 기둥이 먼저다(render는 첫 [data-target="hud:bossBar"]의 아래 끝을 읽는다). 보스 머리를 띠와 내 상태 칸 아래에 둔다 */}
        {strip && <i class="rs-boss-ceiling" data-target="hud:bossBar" aria-hidden="true" />}
        {strip && <BossStrip world={world} call={bossCall} />}
        <div class="rs-tl">
          <PlayerFrame hero={hero} save={save} />
          <EffectsRow hero={hero} max={m.form === 'phone' ? 6 : 10} />
          <AllyList world={world} />
        </div>
        <div class="rs-tc">
          {stripAt === 'tc' && <BossStrip world={world} call={bossCall} />}
          {stripAt === null && (bossCall ? <BossCall world={world} banner={bossCall} /> : <WavePlaque world={world} call={phone ? waveCall : null} hush={!phone && !!waveCall?.sub} />)}
          {stripAt === null && <BossBar world={world} banner={bossCall} bossBox={actors.boss} />}
          {order.includes('top') && slotted('top')}
        </div>
        <div class="rs-tr">
          <RunStatus world={world} />
          {!m.portrait && <RunToasts hold={centered} freeze={covered} />}
        </div>
        {m.portrait && <div class="rs-toasts-low"><RunToasts hold={centered} freeze={covered} /></div>}
        {order.includes('mid') && slotted('mid')}
        {order.includes('low') && slotted('low')}
        {order.includes('side') && slotted('side')}
        <div class="rs-bc">
          {order.includes('bottom') && slotted('bottom')}
          {world.phase === 'downed' && <DownedBar world={world} save={save} />}
          <Moments ledger={ledger} world={world} />
          <div class="rs-bar-row">
            <WeaponStrip world={world} save={save} />
            {!touch && <ActionBar world={world} save={save} />}
          </div>
        </div>
      </div>
      {!covered && <RunBanner world={world} hide={away} banner={banner} />}
      <CardFlourish world={world} />
      {overlay === 'offer' && <CardOffer world={world} bubble={bubble} />}
      {overlay === 'checkpoint' && <Checkpoint world={world} save={save} ledger={ledger} bubble={bubble} />}
      {overlay === 'dead' && <DeadPanel world={world} save={save} bubble={bubble} />}
      {panel === 'pause' && <PausePanel />}
    </div>
  );
}
