// 판 HUD: 왼쪽 위 내 상태와 동료, 위 가운데 웨이브와 보스, 오른쪽 위 골드·시간·게이지·공명, 아래 가운데 무기와 행동 칸.
import type { ActorState, SaveData, World } from '@/core/contracts';
import { clamp } from '@/core/util';
import { LABELS, SCHOOL_DEFS, WEAPON_CLASS_DEFS } from '@/data';
import { buffIconId } from '@/art/icons/extras';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Bar, Gauge, Gold, Icon, ItemIcon, KeyHint, Portrait, Tooltip, type TipContent } from '../components';
import { useQueries } from '../context';
import { cx, fill, fmtClock, fmtCooldown, fmtInt, fmtPct, fmtShort, qualityVar, schoolVar } from '../format';
import { useMetrics } from '../hooks';
import {
  actionSlots, allyViews, bossView, cooldownText, harvestView, heroEffects, heroXp, lowLife, resonanceViews, waveView, weaponView, type EffectIcon, type SlotState,
} from './model';
import { RUN_TEXT } from './text';
import { overlapArea, type ScreenBox } from './view';

const T = RUN_TEXT.hud;

/* ───────────────────────── 왼쪽 위 ───────────────────────── */

export function PlayerFrame({ hero, save }: { hero: ActorState; save: SaveData | null }) {
  const xp = heroXp(save), low = lowLife(hero);
  const lifeTip = (): TipContent => ({ body: () => <p>{`${T.life} ${fmtInt(Math.ceil(hero.life))} / ${fmtInt(hero.maxLife)}${hero.shieldHp > 0 ? ` · ${T.shield} ${fmtInt(hero.shieldHp)}` : ''}`}</p> });
  return (
    <section class="rs-player rs-glass" aria-label={T.player}>
      <Tooltip tip={xp ? `${LABELS.common.level} ${xp.level} · ${T.xp} ${fmtPct(xp.pct, 0)}` : undefined}>
        <span class="rs-player-face" data-target="hud:level" data-ui>
          <Portrait look={hero.look} level={xp?.level ?? hero.level} label={hero.name} />
          {xp && <i class="rs-player-xp" style={{ width: `${xp.pct * 100}%` }} />}
        </span>
      </Tooltip>
      <div class="rs-player-bars">
        <p class="rs-player-name sh-ol">{hero.name}</p>
        <Tooltip tip={lifeTip}>
          <span class="rs-tiphost" data-ui>
            <Bar kind="life" value={hero.life} max={hero.maxLife} shield={hero.shieldHp} label={T.life} text={`${fmtShort(Math.ceil(Math.max(0, hero.life)))} / ${fmtShort(hero.maxLife)}`} ghost pulse={low} />
          </span>
        </Tooltip>
        <Bar kind="mana" value={hero.mana} max={hero.maxMana} label={T.mana} size="sm" text={`${Math.floor(hero.mana)}`} />
      </div>
    </section>
  );
}

/** 걸린 상태 이상과 버프. 남은 시간과 중첩이 그림 위에 붙는다 */
export function EffectsRow({ hero, max }: { hero: ActorState; max: number }) {
  const list = heroEffects(hero);
  if (list.length === 0) return null;
  const shown = list.slice(0, max), rest = list.length - shown.length;
  return (
    <ul class="rs-effects" aria-label={T.statuses}>
      {shown.map((e) => <EffectChip key={e.key} e={e} />)}
      {rest > 0 && <li class="rs-effect rs-effect-more sh-ol">{fill(T.more, { n: rest })}</li>}
    </ul>
  );
}
function EffectChip({ e }: { e: EffectIcon }) {
  const icon = e.kind === 'status' ? `icon/status/${e.id}` : buffIconId(e.spec ?? { icon: undefined, mods: undefined });
  const tip = (): TipContent => ({
    body: () => (
      <div class="rs-tip">
        <p class={e.kind === 'status' ? 'ts-bad' : 'ts-good'}>{e.name}{e.stacks > 1 ? ` · ${fill(T.stacks, { n: e.stacks })}` : ''}</p>
        {e.desc && <p>{e.desc}</p>}
        <p class="ts-dimtext">{`${fmtCooldown(e.left)}${LABELS.common.sec}`}</p>
      </div>
    ),
  });
  return (
    <li>
      <Tooltip tip={tip}>
        <span class={cx('rs-effect', e.kind === 'status' ? 'rs-effect-bad' : 'rs-effect-good', e.left < 1.5 && 'rs-effect-ending')} data-ui>
          <Icon id={icon} label={e.name} />
          {e.stacks > 1 && <span class="rs-effect-stack">{e.stacks}</span>}
          <span class="rs-effect-left">{e.left < 9.95 ? Math.max(0.1, e.left).toFixed(1) : Math.ceil(e.left)}</span>
        </span>
      </Tooltip>
    </li>
  );
}

export function AllyList({ world }: { world: World }) {
  const list = allyViews(world);
  if (list.length === 0) return null;
  return (
    <ul class="rs-allies" aria-label={T.allies}>
      {list.map((a) => (
        <li key={a.id} class={cx('rs-ally', a.down && 'rs-ally-down', a.out && 'rs-ally-out')}>
          <Portrait look={a.look} scale={0.5} level={a.level} label={a.name} />
          <div class="rs-ally-body">
            <p class="rs-ally-name sh-ol">{a.name}</p>
            {a.out ? <p class="rs-ally-state sh-ol">{T.allyOut}</p> : a.down ? (
              <>
                <p class="rs-ally-state sh-ol">{a.revive > 0 ? T.allyRaise : fill(T.allyDown, { sec: Math.ceil(a.downLeft) })}</p>
                <Bar kind="train" value={a.revive} label={T.allyRaise} size="sm" />
              </>
            ) : <Bar kind="life" value={a.life} max={a.maxLife} label={`${a.name} ${T.life}`} size="sm" />}
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ───────────────────────── 위 가운데 ───────────────────────── */

/**
 * call: 지금 뜬 웨이브 배너. 주면 판이 스스로 알림이 되어(튀어나오며 배너의 힌트를 보인다) 가운데 배너를 대신한다(폰).
 * hush: 가운데 배너가 같은 힌트를 보이는 동안 판의 힌트 줄은 자리만 지킨다(넓은 화면). 같은 문구가 두 번 보이지 않는다
 */
export function WavePlaque({ world, call = null, hush = false }: { world: World; call?: { id: number; sub?: string } | null; hush?: boolean }) {
  const v = waveView(world);
  const busy = v.phase === 'wave' || v.phase === 'boss';
  const soon = busy && !v.boss && v.bossIn <= 3 ? fill(LABELS.run.bossSoon, { n: v.bossIn }) : null;
  // 배너의 힌트가 "보스까지 n"이면 판의 둘째 줄에 이미 있다
  const hint = (call?.sub && call.sub !== soon ? call.sub : null) ?? (busy ? v.hint : null);
  return (
    <section key={call ? `call${call.id}` : 'plaque'} class={cx('rs-wave', v.boss && 'rs-wave-boss', call && 'rs-wave-call')} aria-label={T.wave} role={call ? 'status' : undefined} data-ui>
      <p class="rs-wave-arena sh-ol">{`${v.arena} · ${v.rank}`}</p>
      <p class="rs-wave-n sh-ol">{fill(LABELS.run.wave, { n: v.wave })}</p>
      <p class="rs-wave-sub sh-ol">
        {busy && !v.boss ? fill(LABELS.run.remaining, { n: v.remaining }) : v.phaseLabel}
        {soon && <span class="rs-wave-soon">{soon}</span>}
      </p>
      {hint && <p class={cx('rs-wave-hint sh-ol', hush && 'rs-wave-hush')} aria-hidden={hush || undefined}>{hint}</p>}
    </section>
  );
}

/** banner: 지금 가운데에 떠 있는 보스 배너. 같은 이름·대사를 막대에서 한 번 더 보이지 않게 그동안 숨긴다(B49) */
/** 보스 대사가 이름 줄에 머무는 시간(ms). 그 뒤로는 이름으로 돌아간다 */
const SAY_MS = 5000;
/** 보스가 막대 바로 아래(등장 연출로 화면 가운데 위)에 있으면 대사를 이만큼까지 미룬다(ms). 대사 줄이 머리 장식을 덮지 않게 */
const SAY_WAIT_MS = 2600;
/**
 * 보스 막대. 위에서부터 이름(또는 대사) 줄 → 막대 → 국면 줄이다. 대사는 막대 아래로 늘어뜨리지 않고 이름 줄에 넣어 위쪽 띠 안에 둔다.
 * bossBox: 화면에서 보스 그림이 차지하는 상자(view.ts). 보스가 막대 아래로 들어오면 국면 줄과 강조 테를 숨겨 머리를 덮지 않는다
 */
export function BossBar({ world, banner = null, bossBox = null }: { world: World; banner?: { title: string; sub?: string } | null; bossBox?: ScreenBox | null }) {
  const b = bossView(world), m = useMetrics();
  const said = useRef({ key: '', first: 0, at: 0 }), phaseRef = useRef<HTMLParagraphElement>(null), barRef = useRef<HTMLDivElement>(null);
  const [under, setUnder] = useState({ bar: false, rows: false });
  useLayoutEffect(() => {
    const hit = (el: Element | null): boolean => {
      if (!el || !bossBox) return false;
      const r = el.getBoundingClientRect();
      return r.height > 0 && overlapArea({ x: r.left, y: r.top, w: r.width, h: r.height }, bossBox, 2) > 0;
    };
    const next = { bar: hit(barRef.current), rows: hit(phaseRef.current) };
    if (next.bar !== under.bar || next.rows !== under.rows) setUnder(next);
  });
  if (!b) return null;
  const now = performance.now(), key = `${b.id}|${b.phase}|${b.say ?? ''}`;
  if (said.current.key !== key) said.current = { key, first: now, at: now };
  else if (under.bar && now - said.current.first < SAY_WAIT_MS) said.current.at = now;
  const waiting = under.bar && now - said.current.first < SAY_WAIT_MS;
  const quietName = banner !== null && banner.title === b.name, quietSay = banner !== null && b.say !== null && banner.sub === b.say;
  const saying = b.say !== null && !quietSay && !waiting && now - said.current.at < SAY_MS;
  // 보스 얼굴(48점)을 틀의 네모 칸(22점)에 정수배로 맞춘다
  const face = Math.max(1, Math.round((m.k * 22) / 48)) / m.k;
  const phase = fill(T.bossPhase, { n: b.phase + 1, name: b.phaseName });
  return (
    <section class={cx('rs-boss', b.stunned && 'rs-boss-stunned', under.bar && 'rs-boss-under', under.rows && 'rs-boss-under-rows')} aria-label={b.name}>
      {saying
        ? <p key={key} class="rs-boss-name rs-boss-say sh-ol" style={{ '--say': `${SAY_MS}ms` }}>{`“${b.say}”`}</p>
        : <p class={cx('rs-boss-name sh-ol', quietName && 'rs-boss-quiet')} aria-hidden={quietName || undefined}><strong>{b.name}</strong><small>{b.title}</small></p>}
      <div ref={barRef} class="rs-boss-bar" data-target="hud:bossBar">
        <Gauge kind="boss" value={b.hp / Math.max(1, b.maxHp)} label={b.name} marks={b.marks} ghost full={false} />
        <span class="rs-boss-face"><Icon id={b.icon} scale={face} /></span>
        {b.shield > 0 && <i class="rs-boss-shield" style={{ width: `${clamp(b.shield / Math.max(1, b.maxHp), 0, 1) * 100}%` }} />}
      </div>
      <p ref={phaseRef} class="rs-boss-phase sh-ol">
        <span>{phase}</span>
        <span class="rs-boss-pct">{fmtPct(b.hp / Math.max(1, b.maxHp), 0)}</span>
      </p>
    </section>
  );
}

/**
 * 세로 화면의 보스 띠. 화면 맨 위에 얇게 깔아 보스 머리 위를 비운다(큰 막대는 세로 폰에서 화면 위 31% 자리라 보스 뚜껑을 가로질렀다).
 * 이름(또는 대사)은 막대 위 한 줄이다. call: 보스 등장·국면 배너. 가운데나 보스 위에 띄우지 않고 띠의 글로 받아 잠깐 빛난다(등장하자마자 띠로 흡수)
 */
export function BossStrip({ world, call = null }: { world: World; call?: { id: number; title: string; sub?: string } | null }) {
  const b = bossView(world), m = useMetrics(), said = useRef({ key: '', at: 0 });
  if (!b) return null;
  const now = performance.now(), key = `${b.id}|${b.phase}|${b.say ?? ''}`;
  if (said.current.key !== key) said.current = { key, at: now };
  const saying = call === null && b.say !== null && now - said.current.at < SAY_MS;
  const text = call ? [call.title, call.sub].filter((s) => !!s).join(' · ') : saying ? `“${b.say}”` : b.phase > 0 ? `${b.name} · ${b.phaseName}` : b.name;
  // 얼굴(48점)을 띠 높이 칸에 정수배로 맞춘다
  const face = Math.max(1, Math.round((m.k * 16) / 48)) / m.k;
  return (
    <section key={call ? `call${call.id}` : 'strip'} class={cx('rs-boss-strip', call && 'rs-boss-strip-call', saying && 'rs-boss-strip-say', b.stunned && 'rs-boss-stunned')} aria-label={b.name} role={call ? 'status' : undefined} data-ui>
      <span class="rs-strip-face" aria-hidden="true"><Icon id={b.icon} scale={face} /></span>
      <div class="rs-strip-bar" data-target="hud:bossBar">
        <Bar kind="boss" size="sm" value={b.hp} max={Math.max(1, b.maxHp)} label={b.name} text={text} ghost shield={b.shield} />
      </div>
      <span class="rs-strip-pct sh-ol">{fmtPct(b.hp / Math.max(1, b.maxHp), 0)}</span>
    </section>
  );
}

/* ───────────────────────── 오른쪽 위 ───────────────────────── */

export function RunStatus({ world }: { world: World }) {
  const q = useQueries(), lab = world.cfg.lab, h = harvestView(world.harvest);
  const reso = resonanceViews(q.schoolProgress(world));
  const bandTip = world.tally.bandGold > 0 ? `${fill(T.bandGold, { gold: fmtInt(world.tally.bandGold) })}. ${T.bandGoldTip}` : undefined;
  const harvestText = h.next ? fill(T.harvestNext, { n: Math.ceil((h.next.from - h.value) * 100), name: h.next.name }) : T.harvestTop;
  return (
    <section class="rs-status" aria-label={T.time}>
      <div class="rs-status-row rs-glass">
        <Tooltip tip={bandTip}>
          <span class="rs-gold sh-ol" data-ui={bandTip ? '' : undefined}>
            <Gold amount={world.tally.gold} short />
            {world.tally.bandGold > 0 && <small class="rs-bandgold">{`+${fmtShort(world.tally.bandGold)}`}</small>}
          </span>
        </Tooltip>
        <span class="rs-time sh-ol"><Icon id="ui/icon/time" label={T.time} />{fmtClock(world.time)}</span>
      </div>
      {lab.cards && (
        <div class="rs-gauge-box">
          <Gauge kind="card" value={world.cardGauge} label={T.card} />
          <p class="rs-gauge-label sh-ol">{world.cardGauge >= 1 ? T.cardFull : `${T.card} ${fmtPct(world.cardGauge, 0)}`}</p>
        </div>
      )}
      <Tooltip tip={() => ({ body: () => <div class="rs-tip"><p class="ts-goldtext">{h.tier.name}</p><p>{h.tier.text}</p><p class="ts-dimtext">{harvestText}</p></div> })}>
        <div class="rs-gauge-box" data-target="hud:harvest" data-ui>
          <Gauge kind="harvest" value={h.value} label={T.harvest} marks={h.marks} full={h.value >= 1} />
          <p class="rs-gauge-label sh-ol"><span class="ts-goldtext">{h.tier.name}</span>{` ${fmtPct(h.value, 0)}`}</p>
        </div>
      </Tooltip>
      {reso.length > 0 && (
        <ul class="rs-reso" aria-label={T.resonance}>
          {reso.map((r) => {
            const tip = r.next === null ? fill(T.resonanceDone, { school: r.def.name, n: r.count }) : fill(T.resonanceTip, { school: r.def.name, n: r.count, left: r.next - r.count });
            return (
              <li key={r.school}>
                <Tooltip tip={() => ({ body: () => (
                  <div class="rs-tip">
                    <p style={{ color: schoolVar(r.school) }}>{tip}</p>
                    {r.open.map((o) => <p key={o.count}><b class="ts-goldtext">{`${o.count} · ${o.name}`}</b> {o.desc}</p>)}
                    {r.upcoming && <p class="ts-dimtext">{`${r.upcoming.count} · ${r.upcoming.name} — ${r.upcoming.desc}`}</p>}
                  </div>
                ) })}>
                  <span class={cx('rs-reso-chip sh-ol', r.next === null && 'rs-reso-full')} style={{ color: schoolVar(r.school) }} data-ui>
                    <Icon id={`icon/schoolpip/${r.school}`} label={SCHOOL_DEFS[r.school].name} />
                    {r.next === null ? r.count : `${r.count}/${r.next}`}
                  </span>
                </Tooltip>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* ───────────────────────── 아래 가운데 ───────────────────────── */

export function WeaponStrip({ world, save }: { world: World; save: SaveData | null }) {
  const q = useQueries(), item = weaponView(world, save).item, v = weaponView(world, save, item ? q.itemView(item).name : undefined);
  const lab = world.cfg.lab, cls = WEAPON_CLASS_DEFS[world.hero.build.weapon.weaponClass];
  const ult = v.ultimate ? q.ultimateText(v.ultimate) : null;
  const tip = (): TipContent => ({
    body: () => (
      <div class="rs-tip">
        <p style={{ color: qualityVar(v.quality) }}>{v.name}</p>
        <p class="ts-dimtext">{`${cls.name} · ${fill(T.set, { n: v.set + 1 })}`}</p>
        {lab.weaponLevels && <p>{v.maxed ? T.weaponMax : fill(T.weaponXp, { pct: fmtPct(v.pct, 0) })}</p>}
        {ult && <p class="ts-goldtext">{`${LABELS.item.ultimate} · ${ult.name}`}</p>}
        {ult && !v.open && <p class="ts-dimtext">{fill(LABELS.item.ultLocked, { n: v.maxLevel })}</p>}
      </div>
    ),
  });
  return (
    <Tooltip tip={tip} side="top">
      <div class="rs-weapon rs-glass" data-target="hud:weaponLevel" data-ui>
        {v.item ? <ItemIcon item={v.item} scale={1} class="rs-weapon-icon" /> : <Icon id={`icon/class/${cls.id}`} class="rs-weapon-icon" />}
        <div class="rs-weapon-body">
          <p class="rs-weapon-name sh-ol"><span style={{ color: qualityVar(v.quality) }}>{v.name}</span><span class="rs-weapon-set">{fill(T.set, { n: v.set + 1 })}</span></p>
          {lab.weaponLevels ? (
            <div class="rs-weapon-lv">
              <span class="ts-num">{fill(T.weaponLevel, { a: v.level, b: v.maxLevel })}</span>
              <Bar kind="weaponxp" value={v.pct} label={fill(T.weaponXp, { pct: fmtPct(v.pct, 0) })} size="sm" gold={v.maxed} />
              <Icon id={v.open ? 'ui/badge/ultimate' : 'ui/badge/ultimate_closed'} label={v.open ? RUN_TEXT.slot.ready : fill(LABELS.item.ultLocked, { n: v.maxLevel })} />
            </div>
          ) : null}
        </div>
      </div>
    </Tooltip>
  );
}

export function ActionBar({ world, save }: { world: World; save: SaveData | null }) {
  const slots = actionSlots(world, save);
  const group = (from: number, to: number) => slots.slice(from, to).map((s) => <Slot key={s.id} s={s} />);
  return (
    <div class="rs-actions" role="group" aria-label="행동">
      <div class="rs-actions-group">{group(0, 4)}</div>
      <div class="rs-actions-group rs-actions-main">{group(4, 6)}</div>
      <div class="rs-actions-group">{group(6, 7)}</div>
      <div class="rs-actions-group rs-actions-belt" data-target="hud:belt">{group(7, slots.length)}</div>
    </div>
  );
}

const FRAME: Readonly<Record<SlotState['size'], string>> = { sm: 'ui/skill/small', md: 'ui/skill/skill', lg: 'ui/skill/ultimate' };
const READY_FLASH_MS = 450;
function Slot({ s }: { s: SlotState }) {
  const was = useRef({ ready: s.ready, at: 0 });
  if (s.ready && !was.current.ready && s.off === null) was.current.at = performance.now();
  was.current.ready = s.ready;
  const flash = performance.now() - was.current.at < READY_FLASH_MS;
  const cd = s.cdMax > 0 && s.cd > 0 && (s.charges === null || s.charges <= 0) ? clamp(s.cd / s.cdMax, 0, 1) : 0;
  const recharge = s.charges !== null && s.charges > 0 && s.cd > 0 ? clamp(s.cd / Math.max(0.01, s.cdMax), 0, 1) : 0;
  const tip = (): TipContent => ({ body: () => <SlotTip s={s} /> });
  const frame = s.size === 'lg' && s.ready && !s.short ? 'ui/skill/ultimate_ready' : FRAME[s.size];
  return (
    <Tooltip tip={tip} side="top">
      <span class={cx('rs-slot', `rs-slot-${s.size}`, s.locked !== null ? 'rs-locked' : s.off !== null && (s.soft ? 'rs-soft' : 'rs-off'), s.short && s.off === null && 'rs-short', s.active && 'rs-active', flash && 'rs-flash')} data-target={s.target} data-ui aria-label={s.name}>
        <Icon id={frame} class="rs-slot-frame" />
        <span class="rs-slot-in">
          {s.item ? <ItemIcon item={s.item} scale={1} /> : s.icon && <Icon id={s.icon} scale={s.icon.startsWith('icon/glyph/') ? 1.5 : 1} />}
          {s.locked !== null && <i class="rs-slot-fill" style={{ height: `${s.locked * 100}%` }} />}
          {cd > 0 && <i class="rs-slot-cd" style={{ '--p': cd.toFixed(3) }} />}
          {recharge > 0 && <i class="rs-slot-recharge" style={{ width: `${(1 - recharge) * 100}%` }} />}
          {cooldownText(s) && <span class="rs-slot-num">{cooldownText(s)}</span>}
        </span>
        {s.upkeep !== null && <i class="rs-slot-upkeep" style={{ '--p': s.upkeep.toFixed(3) }} />}
        {s.locked !== null && <Icon id="ui/lock/closed" class="rs-slot-lock" />}
        {s.charges !== null && s.chargesMax > 1 && <span class="rs-slot-charges">{s.charges}</span>}
        {s.count !== null && s.icon && <span class="rs-slot-count">{s.count}</span>}
        <span class="rs-slot-key"><KeyHint action={s.action} /></span>
      </span>
    </Tooltip>
  );
}
function SlotTip({ s }: { s: SlotState }) {
  return (
    <div class="rs-tip">
      <p class="ts-goldtext">{s.name}</p>
      {s.desc && <p>{s.desc}</p>}
      {s.facts.length > 0 && <p class="rs-tip-facts">{s.facts.join(' · ')}</p>}
      {s.off !== null && <p class="ts-bad">{s.off}</p>}
      {s.off === null && s.short && <p class="ts-bad">{LABELS.run.noMana}</p>}
      <p class="rs-tip-key"><KeyHint action={s.action} label={s.name} /></p>
    </div>
  );
}
