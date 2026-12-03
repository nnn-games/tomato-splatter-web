// 무기 경험치와 허수아비 훈련: 실시간·꺼 둔 동안의 정산, 80% 상한, 판 중 멈춤, 방치 문구.
import type { Result, TrainingView } from '@/app/contract';
import type { ItemBase, ItemInstance, SaveData, WeaponClass } from '@/core/contracts';
import { hashString } from '@/core/rng';
import { clamp } from '@/core/util';
import { DB, IDLE_REPORT, TRAINING, TRAINING_TEXT, offlineSeconds, trainingCapLevel, trainingPerHour, weaponXpToNext } from '@/data';
import { bump, countMaxedWeapon } from './achievements';
import { noteCompleted } from './codex';
import { itemName, maxWeaponLevel } from './items';
import { activeLab } from './save';

/* ── 무기 경험치 ── */

export const weaponBase = (item: ItemInstance | undefined): ItemBase | null => {
  const base = item && DB.bases.get(item.base);
  return base && base.weaponClass ? base : null;
};
/** 든 무기. 든 벌이 비었으면 다른 벌(compileHero와 같다) */
export const activeWeapon = (save: SaveData): ItemInstance | undefined => (save.activeSet === 0 ? (save.equip.weapon1 ?? save.equip.weapon2) : (save.equip.weapon2 ?? save.equip.weapon1));
export const isWeaponMaxed = (item: ItemInstance): boolean => weaponBase(item) !== null && item.level >= maxWeaponLevel(item);
/** 다음 레벨까지 0~1. 다 자랐으면 1 */
export function weaponXpShare(item: ItemInstance): number {
  const base = weaponBase(item);
  if (!base || isWeaponMaxed(item)) return 1;
  return clamp(item.xp / weaponXpToNext(item.level, base.qlvl), 0, 1);
}

export interface WeaponGain { /** 실제로 들어간 경험치 */ xp: number; levels: number; ultimateOpened?: string }
/** cap 레벨까지만 올린다. cap에 닿으면 남는 경험치는 버린다. 다 자란 무기의 업적 셈은 countMaxed가 한다(판 안에서는 기록의 문을 지난다) */
export function growWeapon(save: SaveData, item: ItemInstance, amount: number, cap: number, now: number, countMaxed: (cls: WeaponClass) => void = (cls) => countMaxedWeapon(save, cls)): WeaponGain {
  const out: WeaponGain = { xp: 0, levels: 0 };
  const base = weaponBase(item);
  if (!base || !(amount > 0) || !Number.isFinite(amount)) return out;
  const max = maxWeaponLevel(item);
  const top = Math.min(cap, max);
  let left = amount;
  while (left > 0 && item.level < top) {
    const need = weaponXpToNext(item.level, base.qlvl) - item.xp;
    if (left < need) {
      item.xp += left;
      out.xp += left;
      left = 0;
      break;
    }
    left -= need;
    out.xp += need;
    item.xp = 0;
    item.level++;
    out.levels++;
  }
  if (out.levels > 0 && item.level >= max) {
    countMaxed(base.weaponClass as NonNullable<ItemBase['weaponClass']>);
    noteCompleted(save, item, itemName(item), now);
    if (item.ultimate !== undefined) out.ultimateOpened = item.ultimate;
  }
  return out;
}

/* ── 정산 ── */

/** 지금 훈련 중인 무기의 표시와 이번 훈련에서 쌓은 경험치 */
const KEY_WEAPON = 't.weapon';
const KEY_GAINED = 't.gained';
/** 훈련이 본 가장 늦은 시각. 시계를 되돌린 채 다시 시작해도 기준이 과거로 가지 않게 한다 */
const KEY_LATEST = 't.latest';
/** 새 기준 시각: 지금과 이미 본 가장 늦은 시각 가운데 늦은 쪽 */
function baseline(save: SaveData, now: number): number {
  const latest = save.achievements[KEY_LATEST] ?? 0;
  return Math.max(1, Number.isFinite(now) ? now : 0, Number.isFinite(latest) ? latest : 0);
}
function noteLatest(save: SaveData, now: number): void {
  if (Number.isFinite(now) && now > (save.achievements[KEY_LATEST] ?? 0)) save.achievements[KEY_LATEST] = now;
}

export interface TrainingGain {
  xp: number; levels: number; /** 더 자라지 않는다(상한 또는 만렙) */ capped: boolean;
  /** 게임을 꺼 두었던 몫이다 */ offline: boolean; /** 지난 초 */ seconds: number; weapon: string | null; ultimateOpened?: string;
  /** 돌아왔을 때 보일 한 줄. 짧게 자리를 비웠으면 없다 */ report?: string;
}
const NONE: Readonly<TrainingGain> = { xp: 0, levels: 0, capped: false, offline: false, seconds: 0, weapon: null };

/** 상한 레벨. 실험실에서 훈련이나 무기 레벨을 껐으면 0 */
export function trainingCap(save: SaveData, item: ItemInstance): number {
  const lab = activeLab(save.settings);
  return lab.weaponLevels ? trainingCapLevel(maxWeaponLevel(item), lab.trainingCap) : 0;
}

const fill = (text: string, values: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k: string) => (k in values ? String(values[k]) : all));
function spanText(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? (m > 0 ? `${h}시간 ${m}분` : `${h}시간`) : `${Math.max(1, m)}분`;
}
export function idleReport(gain: Pick<TrainingGain, 'levels' | 'xp' | 'seconds' | 'weapon'>): string {
  const row = IDLE_REPORT.find((r) => gain.levels >= r.minLevels) ?? IDLE_REPORT[IDLE_REPORT.length - 1];
  const line = row.lines[(gain.levels + Math.floor(gain.seconds / 60)) % row.lines.length];
  return fill(line, { time: spanText(gain.seconds), weapon: gain.weapon ?? '', levels: gain.levels, xp: Math.round(gain.xp) });
}

export interface TrainingTickOptions {
  /**
   * 지난 시간 가운데 창이 열려 있던 초(탭을 숨겼어도 창은 열려 있다). 그만큼은 켜 둔 효율로 센다.
   * 지난 시간보다 크면(Infinity 포함) 전부 켜 둔 것으로 본다. 없으면 minNoticeSec보다 긴 공백을 꺼 둔 것으로 본다
   */
  onlineSec?: number;
}

/**
 * 마지막 정산부터 지금까지를 든 무기에 넣는다. 로비에서는 1초마다 부르고, 그보다 훨씬 오래 비었으면 꺼 둔 것으로 본다.
 * 무기를 바꿔 들기 전에 부르면 그때까지의 몫이 앞 무기에 들어간다.
 * 시계가 뒤로 갔으면 since를 그대로 두고 0을 준다. 시계가 돌아오면 실제로 흐른 만큼만 센다.
 */
export function trainingTick(save: SaveData, now: number, opts: TrainingTickOptions = {}): TrainingGain {
  const t = save.training;
  if (!t.active || t.since === 0) return { ...NONE };
  // 깨진 시각: 인정하지 않고 지금부터 다시 잰다
  if (!Number.isFinite(t.since) || !Number.isFinite(now)) {
    if (Number.isFinite(now)) t.since = baseline(save, now);
    return { ...NONE };
  }
  const elapsed = (now - t.since) / 1000;
  // 시계를 뒤로 돌렸다: 0. since를 당기면 되돌린 만큼이 꺼 둔 시간으로 잡힌다
  if (elapsed < 0) return { ...NONE };
  t.since = now;
  noteLatest(save, now);
  const item = activeWeapon(save);
  const base = weaponBase(item);
  if (!item || !base) return { ...NONE, seconds: elapsed };
  const mark = hashString(item.uid);
  if (save.achievements[KEY_WEAPON] !== mark) {
    save.achievements[KEY_WEAPON] = mark;
    save.achievements[KEY_GAINED] = 0;
    t.carried = 0;
  }
  const weapon = itemName(item);
  const cap = trainingCap(save, item);
  if (item.level >= cap) return { ...NONE, capped: true, seconds: elapsed, weapon };
  const open = opts.onlineSec !== undefined && opts.onlineSec > 0 ? Math.min(elapsed, opts.onlineSec) : 0;
  const away = elapsed - open;
  const offline = away > TRAINING.offline.minNoticeSec;
  const offSeconds = offline ? offlineSeconds(away) : 0;
  const perSec = (efficiency: number): number => trainingPerHour(base.qlvl, efficiency) / 3600;
  const onRate = perSec(TRAINING.online.efficiency);
  // 아주 작은 조각이 반올림에 사라지지 않게 남는 소수를 넘긴다
  const raw = (offline ? open * onRate + offSeconds * perSec(TRAINING.offline.efficiency) : elapsed * onRate) + t.carried;
  const grant = Math.floor(raw * 1000) / 1000;
  t.carried = raw - grant;
  const gain = growWeapon(save, item, grant, cap, now);
  bump(save, 'trainingLevels', gain.levels);
  save.achievements[KEY_GAINED] = (save.achievements[KEY_GAINED] ?? 0) + gain.xp;
  const out: TrainingGain = { xp: gain.xp, levels: gain.levels, capped: item.level >= cap, offline, seconds: elapsed, weapon };
  if (gain.ultimateOpened !== undefined) out.ultimateOpened = gain.ultimateOpened;
  if (offline && gain.xp > 0) out.report = idleReport({ ...out, seconds: offSeconds });
  return out;
}

export function startTraining(save: SaveData, dummy: number, now: number): Result {
  const item = activeWeapon(save);
  if (!item || !weaponBase(item)) return { ok: false, reason: TRAINING_TEXT.noWeapon };
  const cap = trainingCap(save, item);
  if (cap <= 0) return { ok: false, reason: TRAINING_TEXT.labOff };
  if (isWeaponMaxed(item)) return { ok: false, reason: TRAINING_TEXT.full };
  if (item.level >= cap) return { ok: false, reason: fill(TRAINING_TEXT.capped, { cap }) };
  const was = save.training.active;
  if (was) trainingTick(save, now);
  else save.achievements[KEY_GAINED] = 0;
  save.training = { active: true, dummy: clamp(Math.floor(dummy) || 0, 0, 5), since: baseline(save, now), carried: was ? save.training.carried : 0 };
  return { ok: true, message: fill(was ? TRAINING_TEXT.resume : TRAINING_TEXT.start, { weapon: itemName(item) }) };
}
export function stopTraining(save: SaveData, now: number): Result {
  if (!save.training.active) return { ok: false, reason: TRAINING_TEXT.stop };
  trainingTick(save, now);
  save.training.active = false;
  save.training.carried = 0;
  return { ok: true, message: TRAINING_TEXT.stop };
}
/** 판에 들어갈 때. since가 0인 동안은 쌓이지 않는다 */
export function pauseTraining(save: SaveData, now: number): TrainingGain {
  const gain = trainingTick(save, now);
  if (save.training.active) save.training.since = 0;
  return gain;
}
export function resumeTraining(save: SaveData, now: number): void {
  if (save.training.active && save.training.since === 0) save.training.since = baseline(save, now);
}

/** 화면용. 아직 정산하지 않은 몫은 보태지 않는다 */
export function trainingView(save: SaveData): TrainingView {
  const item = activeWeapon(save);
  const base = weaponBase(item);
  if (!item || !base) return { active: save.training.active, dummy: save.training.dummy, weapon: null, level: 0, cap: 0, xpPct: 0, perHour: 0, gained: 0, capped: false };
  const cap = trainingCap(save, item);
  const mine = save.achievements[KEY_WEAPON] === hashString(item.uid);
  return {
    active: save.training.active, dummy: save.training.dummy, weapon: itemName(item), level: item.level, cap, xpPct: weaponXpShare(item), perHour: Math.round(trainingPerHour(base.qlvl)),
    gained: mine ? Math.round(save.achievements[KEY_GAINED] ?? 0) : 0, capped: item.level >= cap,
  };
}
