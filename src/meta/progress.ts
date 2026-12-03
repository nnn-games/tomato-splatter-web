// 성장과 한 판: 경험치, 판의 시작·사건 적용·끝, 벨트 채우기, 결과 요약과 다음 목표, 실험실 지급.
import type { Result, RunSummary } from '@/app/contract';
import type { ItemInstance, LabFlags, Quality, RunRecord, SaveData, SimEvent, WeaponClass, World } from '@/core/contracts';
import { EQUIP_SLOTS } from '@/core/contracts';
import { createRng, hashString } from '@/core/rng';
import { clamp } from '@/core/util';
import {
  ACHIEVEMENTS, ACTIONS, DB, DROPS, ECONOMY, FIRST_RUN, GEMS, LABELS, LEVEL_CAP, POINTS_PER_LEVEL, RUNES, SAVE_LIMITS, UNLOCK, arenaBoss, arenaUnlockLevel, chestTier, getArena, rankUnlockLevel, runewordsFor, uniquesOf, xpToNext, RANK_NAME,
} from '@/data';
import type { CounterId } from '@/data';
import { MAXED_TYPES_KEY, achievementGot, achievementValue, addCount, addGold, bossBest, bossKey, bump, checkAchievements, counter, counterKey, countMaxedWeapon, recordBossBest } from './achievements';
import { noteCard, noteEnemy, noteItem } from './codex';
import { generateItem, itemName, maxWeaponLevel, unmetReq } from './items';
import { noteMet } from './party';
import { ALL_ARENAS_KEY, arenaOpen, maxRank, settleRanks } from './portals';
import { confirmPickup } from './loot';
import { PENDING_MAX, RECORD_CARDS_MAX, leftoverWorth, nextUid } from './save';
import { GRANTED_KEY, labExcluded, runExtra } from './telemetry';
import { activeWeapon, growWeapon, isWeaponMaxed, pauseTraining, resumeTraining, weaponBase, type WeaponGain } from './training';

/* ───────────────────────── 1. 경험치 ───────────────────────── */

export interface XpGain { levels: number; weaponLevels: number; ultimateOpened?: string }
export interface XpOptions {
  /** 완성 무기의 시각. 없으면 마지막 저장 시각 */ now?: number; /** 실험실 무기 레벨 */ weaponLevels?: boolean;
  /** 다 자란 무기의 업적 셈. 판 안에서는 기록의 문(실험실 판이면 세지 않음)을 넘긴다 */ countMaxed?: (cls: WeaponClass) => void;
}
/** 캐릭터와 지금 든 무기에 경험치를 넣는다. 무기는 최대 레벨까지 */
export function gainXp(save: SaveData, amount: number, weaponXp: number, opts: XpOptions = {}): XpGain {
  const out: XpGain = { levels: 0, weaponLevels: 0 };
  if (save.level < LEVEL_CAP && amount > 0 && Number.isFinite(amount)) {
    save.xp += amount;
    while (save.level < LEVEL_CAP && save.xp >= xpToNext(save.level)) {
      save.xp -= xpToNext(save.level);
      save.level++;
      save.points += POINTS_PER_LEVEL;
      out.levels++;
    }
    if (save.level >= LEVEL_CAP) save.xp = 0;
  }
  const weapon = activeWeapon(save);
  if (weapon && opts.weaponLevels !== false) {
    const gain: WeaponGain = growWeapon(save, weapon, weaponXp, maxWeaponLevel(weapon), opts.now ?? save.updated, opts.countMaxed);
    out.weaponLevels = gain.levels;
    if (gain.ultimateOpened !== undefined) out.ultimateOpened = gain.ultimateOpened;
  }
  return out;
}

/* ───────────────────────── 2. 장비 넣기 ───────────────────────── */

const hasUid = (save: SaveData, uid: string): boolean => {
  for (const i of save.bag) if (i.uid === uid) return true;
  for (const i of save.stash) if (i.uid === uid) return true;
  for (const s of EQUIP_SLOTS) if (save.equip[s]?.uid === uid) return true;
  return false;
};
/** 가방에 넣고 도감에 올린다. 자리가 없으면 false */
export function stowItem(save: SaveData, item: ItemInstance, limit: number = ECONOMY.bag): boolean {
  if (save.bag.length >= limit) return false;
  if (item.uid === '' || hasUid(save, item.uid)) item.uid = nextUid(save);
  save.bag.push(item);
  noteItem(save, item);
  return true;
}
export const bagOverflow = (save: SaveData): number => Math.max(0, save.bag.length - ECONOMY.bag);

const PICK_RANK: Record<Quality, number> = { normal: 0, magic: 1, rare: 2, unique: 3, set: 3, runeword: 3 };

/* ───────────────────────── 3. 판의 시작 ───────────────────────── */

export interface RunContext {
  readonly world: World; readonly startedAt: number; readonly gapSeconds: number | null;
  /** 첫 판. 무료로 한 번 일어난다 */ readonly firstRun: boolean;
  readonly levelBefore: number; /** 장비 번호 → 시작 무기 레벨 */ readonly weaponLevels: ReadonlyMap<string, number>; readonly bestBefore: number;
  readonly met: ReadonlySet<string>; readonly labKey: string;
  /** 실험실 판(labExcluded: 다치지 않음·배속. 판 도중에 켠 것도). 기록과 업적에 남지 않는다 */ excluded: boolean; mixed: boolean;
  /** 이 판이 기록의 문으로 쓴 자리와 쓰기 전 값. 실험실 판이 되면 되돌린다 */ readonly ledger: RunLedger;
  /** 가방에 들어온 장비. 자리가 없던 것은 save.pendingLeftover에 바로 남기고 판이 끝날 때 정산한다 */ items: ItemInstance[];
  gold: number; runes: Record<string, number>; gems: Record<string, number>; goldPaid: number;
  activeSet: 0 | 1; swaps: number; opened: string[]; seedSpent: boolean; reviveWanted: boolean;
  heroDamage: number; allyDamage: number; bossSince: number; bossTimes: number[]; kills: number; idleKills: number; harvest: number; evades: number; potionsUsed: number; chests: number; newRank: 0 | 1 | 2 | null;
  /** 갈림길에 서 있다. 이때 돌아온 동료는 영웅이 일으킨 것이 아니다 */ atCheckpoint: boolean;
  /** 보스를 잡았지만 갈림길(상자 열기)에 아직 닿지 않았다. 그 사이 판이 끝나면 sim이 상자를 열어 주므로(B05) 판 끝에서 센다 */ chestDue: boolean;
  /** 이미 센 처치 수(tally 기준). 스스로 터진 적의 'kill' 사건을 거른다 */ tallied: { kills: number; elites: number; bosses: number };
  ended: 'withdraw' | 'dead' | 'quit' | null; prismSeen: boolean; prismTick: number; /** 이 단계에 깨진 수: 소리·전장 사건·그림 사건 */ shatterTick: number; shatterSeen: [number, number, number];
  summary: RunSummary | null;
}

const CONTEXTS = new WeakMap<World, RunContext>();
const labKeyOf = (lab: LabFlags): string => JSON.stringify(lab);
type ArenaRecord = SaveData['arenas'][string];
const arenaEntry = (save: SaveData, arena: string): ArenaRecord => save.arenas[arena] ?? (save.arenas[arena] = { best: [0, 0, 0], clears: 0, unlockedRank: 0, plays: 0 });

/* ── 기록의 문 ──
 * 실험실 판(다치지 않음·배속. 판 도중에 켠 것도 그 판 전체)은 기록과 업적에 남지 않는다.
 * 판 안에서 업적 누적 수(bump로 쌓는 전부)·전장 기록(best·clears·plays·unlockedRank)·보스 기록·도감의 처치 수와 카드 수는 이 문으로만 쓴다.
 * 문은 처음 쓰는 자리의 이전 값을 기억하고, 판이 실험실 판이 되면 그 값으로 되돌린 뒤 더는 쓰지 않는다.
 * 경험치·레벨·무기 경험치·장비·골드·룬·보석과 장비가 여는 도감(고유·세트·룬워드·궁극·완성 무기)은 문 밖이다: 가방과 어긋나지 않게 되돌리지 않는다.
 */

/** 문이 쓴 한 자리: 쓰기 전 값과 문이 마지막으로 쓴 값(JSON. 없던 열쇠는 undefined) */
export interface LedgerMark { readonly prior: string | undefined; wrote: string | undefined }
/** 쓴 자리(저장 안의 표) → 열쇠 → 표시 */
export type RunLedger = Map<Record<string, unknown>, Map<string, LedgerMark>>;
const own = (bag: Record<string, unknown>, key: string): boolean => Object.prototype.hasOwnProperty.call(bag, key);
const snap = (bag: Record<string, unknown>, key: string): string | undefined => (own(bag, key) ? JSON.stringify(bag[key]) : undefined);
/** 문으로 쓴다: 처음이면 이전 값을 적어 두고, 쓴 뒤의 값을 적는다 */
function gated<T>(ctx: RunContext, places: ReadonlyArray<readonly [Record<string, unknown>, string]>, write: () => T): T {
  const marks = places.map(([bag, key]) => {
    let prior = ctx.ledger.get(bag);
    if (!prior) ctx.ledger.set(bag, (prior = new Map()));
    let mark = prior.get(key);
    if (!mark) prior.set(key, (mark = { prior: snap(bag, key), wrote: undefined }));
    return mark;
  });
  const out = write();
  places.forEach(([bag, key], i) => (marks[i].wrote = snap(bag, key)));
  return out;
}
/** 실험실 판이 되었다: 이 판이 문으로 쓴 기록·업적을 판 전 값으로 되돌린다.
 * 문이 마지막으로 쓴 뒤 문 밖에서 바뀐 자리(판 중 실험실 지급 등)는 그 쓰기를 지우지 않도록 둔다. 나중에 쓴 것부터 되돌린다 */
function dropRecords(ctx: RunContext): void {
  for (const [bag, marks] of [...ctx.ledger].reverse()) {
    for (const [key, mark] of [...marks].reverse()) {
      if (snap(bag, key) !== mark.wrote) continue;
      if (mark.prior === undefined) delete bag[key];
      else bag[key] = JSON.parse(mark.prior) as unknown;
    }
  }
  ctx.ledger.clear();
}
/** 이 판이 기록과 업적에 남는가 */
export const runRecorded = (ctx: RunContext): boolean => !ctx.excluded;
/** 업적 누적 수 */
function gateCount(save: SaveData, ctx: RunContext, id: CounterId, amount = 1): void {
  if (ctx.excluded) return;
  gated(ctx, [[save.achievements, counterKey(id)]], () => bump(save, id, amount));
}
/** 도감의 처치 수(만남) */
function gateEnemy(save: SaveData, ctx: RunContext, enemy: string): void {
  if (ctx.excluded) return;
  gated(ctx, [[save.codex.enemies, enemy]], () => noteEnemy(save, enemy));
}
/** 도감의 카드 수 */
function gateCard(save: SaveData, ctx: RunContext, card: string): void {
  if (ctx.excluded) return;
  gated(ctx, [[save.codex.cards, card]], () => noteCard(save, card));
}
/** 다 자란 무기의 업적 셈. 완성 목록(도감)은 growWeapon이 문 밖에서 적는다 */
function gateMaxed(save: SaveData, ctx: RunContext, cls: WeaponClass): void {
  if (ctx.excluded) return;
  gated(ctx, [counterKey('weaponsMaxed'), counterKey('weaponTypesMaxed'), MAXED_TYPES_KEY].map((key) => [save.achievements, key] as const), () => countMaxedWeapon(save, cls));
}
const ARENA_FIELDS = ['best', 'clears', 'plays', 'unlockedRank'] as const;
/** 전장 기록을 쓴다. 실험실 판이면 쓰지 않고 null(자리를 만들지도 않는다).
 * 자리는 칸(best·clears·plays·unlockedRank)마다 문에 적는다. 문이 만든 자리는 되돌릴 때 모든 칸이 처음 값이면 지운다 */
function gateArena<T>(save: SaveData, ctx: RunContext, arena: string, write: (entry: ArenaRecord) => T): T | null {
  if (ctx.excluded) return null;
  const arenas = save.arenas as Record<string, unknown>;
  if (!own(arenas, arena)) gated(ctx, [[arenas, arena]], () => arenaEntry(save, arena));
  const entry = arenaEntry(save, arena);
  return gated(ctx, ARENA_FIELDS.map((key) => [entry as unknown as Record<string, unknown>, key] as const), () => write(entry));
}
function gateBossBest(save: SaveData, ctx: RunContext, arena: string, rank: number, wave: number): void {
  if (ctx.excluded) return;
  gated(ctx, [[save.achievements, bossKey(arena, rank)]], () => recordBossBest(save, arena, rank, wave));
}
/** 열린 등급을 전장 기록에 적는다. 실험실 판이면 적지 않는다(레벨로 열리는 등급은 maxRank가 언제나 본다) */
const gateRanks = (save: SaveData, ctx: RunContext, arena: string): 0 | 1 | 2 | null => gateArena(save, ctx, arena, () => settleRanks(save, arena));

/** 판에 넘길 부활 횟수. 첫 판은 씨앗 없이 한 번 일어난다 */
export const runReviveTokens = (save: SaveData): number => (counter(save, 'runs') === 0 && FIRST_RUN.freeRevive ? 1 : Math.min(ECONOMY.seed.perRun, save.reviveTokens));
/** 첫 판은 로비를 건너뛰고 정해진 전장에서 시작한다. 끝낸(실험실 판이 아닌) 판이 없으면 첫 판이다 */
export const isFirstRun = (save: SaveData): boolean => counter(save, 'runs') === 0;

function makeContext(save: SaveData, world: World, now: number, firstRun: boolean): RunContext {
  const levels = new Map<string, number>();
  for (const w of [save.equip.weapon1, save.equip.weapon2]) if (w) levels.set(w.uid, w.level);
  return {
    world, startedAt: now, gapSeconds: save.lastRunEnd === null ? null : Math.max(0, Math.round((now - save.lastRunEnd) / 1000)), firstRun,
    levelBefore: save.level, weaponLevels: levels, bestBefore: save.arenas[world.cfg.arena]?.best[world.cfg.rank] ?? 0, met: new Set(checkAchievements(save).map((a) => a.id)), labKey: labKeyOf(world.cfg.lab),
    excluded: labExcluded(world.cfg.lab), mixed: false, ledger: new Map(), items: [], gold: 0, runes: {}, gems: {}, goldPaid: 0, activeSet: world.hero.activeSet, swaps: 0, opened: [], seedSpent: false, reviveWanted: false,
    heroDamage: 0, allyDamage: 0, bossSince: -1, bossTimes: [], kills: 0, idleKills: 0, harvest: 0, evades: 0, potionsUsed: 0, chests: 0, newRank: null, atCheckpoint: false, chestDue: false, tallied: { kills: world.tally.kills, elites: world.tally.eliteKills, bosses: world.tally.bossKills }, ended: null, prismSeen: false, prismTick: -1, shatterTick: -1, shatterSeen: [0, 0, 0], summary: null,
  };
}

/** 판이 시작될 때 한 번. 훈련을 멈추고 시작을 센다 */
export function beginRun(save: SaveData, world: World, now: number): RunContext {
  pauseTraining(save, now);
  const ctx = makeContext(save, world, now, isFirstRun(save));
  CONTEXTS.set(world, ctx);
  gateArena(save, ctx, world.cfg.arena, (entry) => {
    entry.plays++;
    entry.best[world.cfg.rank] = Math.max(entry.best[world.cfg.rank] ?? 0, Math.max(1, world.wave));
  });
  // 판 수(runs)는 판이 끝날 때 센다. 시작에 세면 끝내지 못하고 닫은 첫 판 뒤의 이어 하기가 첫 판을 잃는다(B02)
  if (world.cfg.allies.length > 0) {
    gateCount(save, ctx, 'partyRuns');
    // 만남은 기록이 아니다: 다음 모집에서 최근 만난 동료를 덜 부르는 데 쓴다
    noteMet(save, world.cfg.allies.map((a) => a.name));
  }
  save.updated = now;
  return ctx;
}
/** beginRun이 만든 것. 없으면(판을 이어받은 경우) 지금부터 센다 */
export function runContext(save: SaveData, world: World, now: number): RunContext {
  let ctx = CONTEXTS.get(world);
  if (!ctx) {
    ctx = makeContext(save, world, now - world.time * 1000, false);
    // 이미 받은 골드를 다시 주지 않는다
    ctx.goldPaid = Math.floor(world.tally.gold);
    CONTEXTS.set(world, ctx);
  }
  return ctx;
}

/* ───────────────────────── 4. 판 중 사건 ───────────────────────── */

export interface RunEventOutcome extends Partial<XpGain> {
  /** 가방에 들어온 장비 */ item?: ItemInstance; /** 도감에 처음 오른 것 */ discovered?: boolean; /** 자리가 없어 정산 묶음으로 갔다 */ bagFull?: boolean;
  /** 보스 뒤 벨트에 채운 병 */ refilled?: number; /** 새로 열린 등급 */ rank?: 0 | 1 | 2; /** 씨앗을 썼다 */ seedSpent?: boolean; /** 빌드를 다시 계산해 세계에 넘겨야 한다(compileHero → updateHero) */ rebuild?: boolean;
}

/** 확정된 골드(구간 골드 제외)와 저장의 차이를 넣는다. 사건의 몫과 상관없이 두 번 들어오지 않는다 */
function settleGold(save: SaveData, ctx: RunContext): void {
  const due = Math.floor(ctx.world.tally.gold) - ctx.goldPaid;
  if (due <= 0) return;
  ctx.goldPaid += due;
  ctx.gold += addGold(save, due);
}

/** 보스를 잡으면 소지에서 벨트를 채운다. 많이 빈 칸부터. 채운 병 수를 준다 */
export function refillBelt(save: SaveData, world: World, max: number = ECONOMY.potion.bossRefill): number {
  const belt = world.hero.potions;
  const inBelt: Record<string, number> = {};
  for (const p of belt) if (p) addCount(inBelt, p.id, p.count);
  let filled = 0;
  while (filled < max) {
    let pick = -1;
    let low: number = ECONOMY.potion.slotStack;
    for (let i = 0; i < ECONOMY.potion.beltSlots; i++) {
      const id = belt[i]?.id ?? save.belt[i];
      const count = belt[i]?.count ?? 0;
      if (!id || count >= low || (save.potions[id] ?? 0) - (inBelt[id] ?? 0) <= 0) continue;
      pick = i;
      low = count;
    }
    if (pick < 0) break;
    const slot = belt[pick];
    const id = slot?.id ?? (save.belt[pick] as string);
    if (slot) slot.count++;
    else belt[pick] = { id, count: 1 };
    addCount(inBelt, id, 1);
    filled++;
  }
  return filled;
}

function takePotion(save: SaveData, id: string, amount: number): void {
  const def = DB.potions.get(id);
  if (!def) return;
  const room = Math.max(0, ECONOMY.potion.carry - (save.potions[id] ?? 0));
  addCount(save.potions, id, Math.min(room, amount));
  const over = amount - room;
  if (over > 0) addGold(save, Math.round(over * def.price * DROPS.potion.overflowGold));
}

/**
 * 주운 장비는 언제나 받는다. 자동 줍기 거름은 줍기 전에 시뮬레이션이 본다(RunConfig.autoPickup).
 * 가방이 차 있으면 저장 안의 정산 묶음에 바로 넣어 판 중 자동 저장에 실린다(창을 닫아도 다음에 불러올 때 정산한다)
 */
function takeItem(save: SaveData, ctx: RunContext, item: ItemInstance): RunEventOutcome {
  const known = item.quality === 'unique' ? save.codex.uniques.includes(item.unique ?? '') : item.quality === 'set' ? save.codex.sets.includes(item.setPiece ?? '') : item.quality !== 'runeword' || save.codex.runewords.includes(item.runeword ?? '');
  item.isNew = true;
  confirmPickup(save, item);
  if (stowItem(save, item)) {
    ctx.items.push(item);
    return { item, discovered: !known };
  }
  if (item.uid === '' || hasUid(save, item.uid) || (save.pendingLeftover ?? []).some((i) => i.uid === item.uid)) item.uid = nextUid(save);
  noteItem(save, item);
  const pending = (save.pendingLeftover ??= []);
  pending.push(item);
  if (pending.length > PENDING_MAX) {
    pending.sort((a, b) => leftoverWorth(b) - leftoverWorth(a));
    pending.length = PENDING_MAX;
  }
  return { item, bagFull: true, discovered: !known };
}

/** 눈금 보상은 한 단계에 하나다. 사건과 알림이 함께 와도 한 번만 센다 */
function onPrismStep(save: SaveData, ctx: RunContext): void {
  if (ctx.prismTick === ctx.world.tick) return;
  ctx.prismTick = ctx.world.tick;
  gateCount(save, ctx, 'prismSteps');
  if (ctx.prismSeen) return;
  ctx.prismSeen = true;
  gateEnemy(save, ctx, 'R_Prism');
}
/** 한 번의 깨짐이 소리와 그림으로 함께 와도 한 번만 센다. 같은 단계의 여러 깨짐은 저마다 센다 */
function onShatter(save: SaveData, ctx: RunContext, channel: 0 | 1 | 2): void {
  const seen = ctx.shatterSeen;
  if (ctx.shatterTick !== ctx.world.tick) {
    ctx.shatterTick = ctx.world.tick;
    seen[0] = seen[1] = seen[2] = 0;
  }
  const top = Math.max(seen[0], seen[1], seen[2]);
  if (++seen[channel] > top) gateCount(save, ctx, 'shatters');
}
const PRISM_TOAST = LABELS.run.prismStep.split('{n}')[0];

/** 시작과 다른 실험실 값이 섞인 판은 비교에서 빠진다. 다치지 않음·배속이 섞이면 그 판 전체가 실험실 판이 되어 이미 쓴 기록·업적도 되돌린다 */
function markLab(ctx: RunContext, lab: LabFlags): void {
  if (labKeyOf(lab) === ctx.labKey) return;
  ctx.mixed = true;
  if (!labExcluded(lab) || ctx.excluded) return;
  ctx.excluded = true;
  dropRecords(ctx);
}
/** 판 중에 실험실 값을 바꿨다. 시뮬레이션의 applyLab은 cfg.lab을 바꾸지 않으므로 앱이 함께 부른다 */
export function noteRunLab(world: World, lab: LabFlags): void {
  const ctx = CONTEXTS.get(world);
  if (ctx && !ctx.summary) markLab(ctx, lab);
}

/** 시뮬레이션 사건 하나를 저장에 옮긴다. 화면이 알아야 할 것이 있으면 결과를 준다 */
export function applyRunEvent(save: SaveData, event: SimEvent, ctx: RunContext): RunEventOutcome | null {
  const { world } = ctx;
  if (ctx.summary) return null;
  if (world.hero.activeSet !== ctx.activeSet) {
    ctx.activeSet = world.hero.activeSet;
    ctx.swaps++;
    save.activeSet = ctx.activeSet;
  }
  switch (event.e) {
    case 'hit': {
      if (event.by < 0 || (event.by === 0 && world.hero.id !== 0)) return null;
      let ally = false;
      if (event.by !== world.hero.id) for (let i = 0; i < world.actors.length; i++) if (world.actors[i].id === event.by && world.actors[i].kind === 'ally') ally = true;
      if (ally) ctx.allyDamage += event.amount;
      else ctx.heroDamage += event.amount;
      return null;
    }
    case 'kill': {
      if (DB.enemies.has(event.enemy)) gateEnemy(save, ctx, event.enemy);
      // 스스로 터진 적도 'kill' 사건을 내지만 처치 수(tally)에는 들지 않는다. 사건은 단계가 끝난 뒤 오므로 확정된 수만큼만 센다
      const t = world.tally, seen = ctx.tallied;
      if (t.kills <= seen.kills) return null;
      seen.kills++;
      ctx.kills++;
      if (world.time - world.hero.lastAct > DROPS.participation.windowSec) ctx.idleKills++;
      gateCount(save, ctx, 'kills');
      const eliteDue = event.elite && t.eliteKills > seen.elites;
      if (eliteDue) seen.elites++;
      if (event.boss && t.bossKills > seen.bosses) {
        seen.bosses++;
        gateCount(save, ctx, 'bossKills');
      } else if (eliteDue && !event.boss) gateCount(save, ctx, 'eliteKills');
      if (event.enemy === 'G_Golden') gateCount(save, ctx, 'goldenKills');
      return null;
    }
    case 'heroHit':
      if (event.blocked && event.actor === world.hero.id) gateCount(save, ctx, 'blocks');
      return null;
    case 'evade':
      if (event.actor !== world.hero.id) return null;
      ctx.evades++;
      if (event.perfect) gateCount(save, ctx, 'perfectEvades');
      return null;
    case 'ultimate':
      if (event.actor === world.hero.id) gateCount(save, ctx, 'ultimates');
      return null;
    case 'arena':
      if (event.what === 'prismStep') onPrismStep(save, ctx);
      else if (event.what === 'prism') ctx.prismSeen = false;
      else if (event.what === 'shatter') onShatter(save, ctx, 1);
      return null;
    case 'sound':
      if (event.id === 'status.shatter' || event.id === 'shatter') onShatter(save, ctx, 0);
      return null;
    case 'vfx':
      if (event.name === 'shatter') onShatter(save, ctx, 2);
      return null;
    case 'toast':
      if (event.text.startsWith(PRISM_TOAST)) onPrismStep(save, ctx);
      return null;
    case 'cardTaken': {
      gateCount(save, ctx, 'cards');
      const def = DB.cards.get(event.id);
      if (!def) return null;
      gateCard(save, ctx, event.id);
      if (def.kind === 'fusion') gateCount(save, ctx, 'fusions');
      return null;
    }
    case 'resonance':
      if (event.count === 6) gateCount(save, ctx, 'resonance6');
      return null;
    case 'wave': {
      ctx.prismSeen = false;
      ctx.atCheckpoint = false;
      ctx.harvest = world.harvest;
      markLab(ctx, world.cfg.lab);
      gateArena(save, ctx, world.cfg.arena, (entry) => (entry.best[world.cfg.rank] = Math.max(entry.best[world.cfg.rank] ?? 0, event.wave)));
      settleGold(save, ctx);
      return null;
    }
    case 'bossIntro':
      ctx.bossSince = world.time;
      return null;
    case 'bossDown': {
      if (ctx.bossSince >= 0) ctx.bossTimes.push(world.time - ctx.bossSince);
      ctx.bossSince = -1;
      ctx.chestDue = true;
      ctx.harvest = Math.max(ctx.harvest, world.harvest);
      if (gateArena(save, ctx, world.cfg.arena, (entry) => entry.clears++) === null) return null;
      gateBossBest(save, ctx, world.cfg.arena, world.cfg.rank, Math.max(10, Math.floor(world.wave / 10) * 10));
      const rank = gateRanks(save, ctx, world.cfg.arena);
      if (rank === null) return null;
      ctx.newRank = rank;
      return { rank };
    }
    case 'checkpoint': {
      // 상자를 열 때의 게이지. 시뮬레이션이 이미 비웠으면 마지막으로 본 값
      const harvest = Math.max(world.harvest, ctx.harvest);
      ctx.chestDue = false;
      ctx.atCheckpoint = true;
      countChest(save, ctx, harvest);
      settleGold(save, ctx);
      const refilled = refillBelt(save, world);
      return refilled > 0 ? { refilled } : null;
    }
    case 'pickup': {
      const spec = event.spec;
      switch (spec.kind) {
        case 'item':
          return takeItem(save, ctx, spec.item);
        case 'gold':
          settleGold(save, ctx);
          return null;
        case 'rune':
          if (!DB.runes.has(spec.ref)) return null;
          addCount(save.runes, spec.ref, spec.amount);
          addCount(ctx.runes, spec.ref, spec.amount);
          return null;
        case 'gem':
          if (!DB.gems.has(spec.ref)) return null;
          addCount(save.gems, spec.ref, spec.amount);
          addCount(ctx.gems, spec.ref, spec.amount);
          return null;
        case 'potion':
          takePotion(save, spec.ref, spec.amount);
          return null;
      }
      return null;
    }
    case 'potion':
      if (event.actor !== world.hero.id) return null;
      ctx.potionsUsed++;
      addCount(save.potions, event.id, -1);
      return null;
    case 'xp': {
      const gain = gainXp(save, event.amount, event.weaponXp, { now: ctx.startedAt + world.time * 1000, weaponLevels: world.cfg.lab.weaponLevels, countMaxed: (cls) => gateMaxed(save, ctx, cls) });
      if (gain.ultimateOpened !== undefined) ctx.opened.push(gain.ultimateOpened);
      if (gain.levels === 0 && gain.weaponLevels === 0) return null;
      const rank = gain.levels > 0 ? gateRanks(save, ctx, world.cfg.arena) : null;
      if (rank !== null) ctx.newRank = rank;
      return rank === null ? { ...gain, rebuild: true } : { ...gain, rebuild: true, rank };
    }
    case 'revive': {
      if (event.actor !== world.hero.id) {
        const r = ACTIONS.down.reviveRange + 1;
        if (!ctx.atCheckpoint && (world.hero.x - event.x) ** 2 + (world.hero.y - event.y) ** 2 <= r * r) gateCount(save, ctx, 'heroRevives');
        return null;
      }
      ctx.ended = null;
      if (!world.reviveUsed || ctx.seedSpent) return null;
      ctx.seedSpent = true;
      if (ctx.firstRun && FIRST_RUN.freeRevive) return null;
      save.reviveTokens = Math.max(0, save.reviveTokens - 1);
      return { seedSpent: true };
    }
    case 'dead':
      ctx.ended = 'dead';
      return null;
    case 'ended':
      ctx.ended = event.reason;
      settleGold(save, ctx);
      return null;
    default:
      return null;
  }
}

/** 결제가 없는 부활 희망. 판이 끝난 뒤에 눌러도 그 판에 적는다 */
export function wantRevive(save: SaveData, world: World | null): void {
  const ctx = world ? CONTEXTS.get(world) : undefined;
  if (ctx) ctx.reviveWanted = true;
  if (!ctx || ctx.summary) {
    const last = save.records[save.records.length - 1];
    if (last) last.reviveWanted = true;
  }
}
export function rateRun(save: SaveData, stars: number): void {
  const last = save.records[save.records.length - 1];
  if (last && Number.isFinite(stars)) last.rating = clamp(Math.round(stars), 1, 5);
}

/* ───────────────────────── 5. 판의 끝 ───────────────────────── */

/**
 * 가방에 못 들어간 것(정산 묶음)을 정산한다. 자동으로 팔거나 보관함에 넣지 않고 가방의 한도를 넘겨 들고 온다.
 * 그 여유(groundMax)마저 차면 값이 낮은 것부터 두고 온다.
 */
function settleLeftover(save: SaveData, ctx: RunContext): void {
  const pending = save.pendingLeftover;
  delete save.pendingLeftover;
  if (!pending || pending.length === 0) return;
  const limit = ECONOMY.bag + ECONOMY.leftover.groundMax;
  pending.sort((a, b) => leftoverWorth(b) - leftoverWorth(a));
  for (const item of pending) if (stowItem(save, item, limit)) ctx.items.push(item);
}

/** 수확 상자 하나를 센다(게이지 harvest로 연 상자) */
function countChest(save: SaveData, ctx: RunContext, harvest: number): void {
  ctx.chests++;
  gateCount(save, ctx, 'chests');
  if (chestTier(harvest).id === 'granary') gateCount(save, ctx, 'granaries');
}

export function finishRun(save: SaveData, world: World, now: number): RunSummary {
  const ctx = runContext(save, world, now);
  if (ctx.summary) return ctx.summary;
  settleGold(save, ctx);
  settleLeftover(save, ctx);
  gateCount(save, ctx, 'runs');
  // 보스 뒤 갈림길 전에 끝난 판: sim이 끝내며 연 상자도 상자·곳간 수에 든다
  if (ctx.chestDue) {
    ctx.chestDue = false;
    countChest(save, ctx, ctx.harvest);
  }
  const { cfg, tally } = world;
  const ended = ctx.ended ?? (world.phase === 'dead' ? 'dead' : world.phase === 'checkpoint' ? 'withdraw' : 'quit');
  if (ended === 'withdraw') gateCount(save, ctx, 'withdraws');
  const wave = Math.max(1, world.wave, tally.maxWave);
  gateArena(save, ctx, cfg.arena, (entry) => (entry.best[cfg.rank] = Math.max(entry.best[cfg.rank] ?? 0, wave)));
  const newRank = gateRanks(save, ctx, cfg.arena);
  if (newRank !== null) ctx.newRank = newRank;

  const weapon = activeWeapon(save);
  const record: RunRecord = {
    at: now, arena: cfg.arena, rank: cfg.rank, wave, time: Math.round(tally.time > 0 ? tally.time : world.time), kills: tally.kills, party: 1 + cfg.allies.length, weapon: weapon ? itemName(weapon) : world.hero.build.weapon.name,
    school: world.school, cards: tally.cardsTaken.slice(0, RECORD_CARDS_MAX), ended, gapSeconds: ctx.gapSeconds, reviveWanted: ctx.reviveWanted, swaps: ctx.swaps, startWave: cfg.startWave, extra: runExtra(save, world, ctx),
  };
  save.records.push(record);
  if (save.records.length > SAVE_LIMITS.records) save.records.splice(0, save.records.length - SAVE_LIMITS.records);
  if (world.school !== null) save.lastSchools = [world.school, ...save.lastSchools].slice(0, 3);
  save.lastRunEnd = now;
  save.updated = now;
  resumeTraining(save, now);

  const fresh = checkAchievements(save).map((a) => a.id).filter((id) => !ctx.met.has(id));
  const summary: RunSummary = {
    record, levelBefore: ctx.levelBefore, levelAfter: save.level, weaponBefore: weapon ? (ctx.weaponLevels.get(weapon.uid) ?? weapon.level) : 0, weaponAfter: weapon?.level ?? 0, ultimateOpened: ctx.opened[ctx.opened.length - 1] ?? null,
    items: ctx.items, gold: ctx.gold, runes: ctx.runes, gems: ctx.gems, bestBefore: ctx.bestBefore, isBest: !ctx.excluded && wave > ctx.bestBefore, achievements: fresh, damageByTag: damageShares(tally.byTag), tip: '',
  };
  summary.tip = nextGoal(save, { arena: cfg.arena, rank: cfg.rank, wave, ended, bestBefore: ctx.bestBefore, opened: summary.ultimateOpened, newRank: ctx.newRank, excluded: ctx.excluded });
  ctx.summary = summary;
  return summary;
}

/** 많은 것부터. 1% 미만은 뺀다 */
export function damageShares(byTag: World['tally']['byTag']): { tag: string; pct: number }[] {
  let total = 0;
  for (const v of Object.values(byTag)) total += Math.max(0, v ?? 0);
  if (total <= 0) return [];
  return Object.entries(byTag).map(([tag, v]) => ({ tag, pct: Math.max(0, v ?? 0) / total })).filter((r) => r.pct >= 0.01).sort((a, b) => b.pct - a.pct);
}

/* ───────────────────────── 6. 다음 목표 ───────────────────────── */

/** 숫자 끝자리를 읽은 소리의 받침 번호: 영(ㅇ)·일(ㄹ)·이·삼(ㅁ)·사·오·육(ㄱ)·칠(ㄹ)·팔(ㄹ)·구. 10·100·1000은 십(ㅂ)·백(ㄱ)·천(ㄴ)이라 0과 같이 받침이 있다 */
const DIGIT_FINAL = [21, 8, 0, 16, 0, 0, 1, 8, 8, 0] as const;
/** 끝 글자의 받침 번호(0이면 없음, 8이면 ㄹ). 한글도 숫자도 아니면 0 */
export function finalSound(word: string): number {
  const last = word.charCodeAt(word.length - 1);
  if (last >= 48 && last <= 57) return DIGIT_FINAL[last - 48];
  const code = last - 0xac00;
  return code >= 0 && code < 11172 ? code % 28 : 0;
}
/** 받침에 맞는 조사. 숫자는 읽는 소리로 본다(4 → 사가, 10 → 십이). 한글·숫자로 끝나지 않으면 받침이 없는 것으로 본다 */
export function josa(word: string, withFinal: string, without: string): string {
  return word + (finalSound(word) !== 0 ? withFinal : without);
}

export interface GoalContext {
  arena: string; rank: 0 | 1 | 2; wave: number; ended: string; bestBefore: number; opened: string | null; newRank: 0 | 1 | 2 | null;
  /** 실험실 판(다치지 않음·배속). 기록과 업적에 남지 않았으므로 기록·업적에 기댄 목표는 말하지 않는다. 그 안내는 결과 화면이 따로 한다 */ excluded?: boolean;
}
/** 만들 수 있거나 글자 하나가 모자란 룬워드 */
function runewordGoal(save: SaveData): { name: string; missing: string | null } | null {
  let near: { name: string; missing: string | null } | null = null;
  const pool = [...save.bag, ...save.stash, save.equip.weapon1, save.equip.weapon2];
  const seen = new Set<string>();
  for (const item of pool) {
    const cls = weaponBase(item)?.weaponClass;
    if (!item || !cls || item.quality !== 'normal' || item.sockets < 2 || item.socketed.length > 0) continue;
    const key = `${cls}:${item.sockets}`;
    if (seen.has(key)) continue;
    seen.add(key);
    for (const rw of runewordsFor(cls, item.sockets)) {
      if (rw.reqLevel > save.level || save.codex.runewords.includes(rw.id)) continue;
      const need: Record<string, number> = {};
      for (const r of rw.runes) addCount(need, r, 1);
      const missing = Object.entries(need).flatMap(([r, n]) => Array.from({ length: Math.max(0, n - (save.runes[r] ?? 0)) }, () => r));
      if (missing.length === 0) return { name: rw.name, missing: null };
      if (missing.length === 1 && near === null) near = { name: rw.name, missing: DB.runes.get(missing[0])?.name ?? missing[0] };
    }
  }
  return near;
}

/** 판이 끝날 때 다음 판의 이유 하나 */
export function nextGoal(save: SaveData, g: GoalContext): string {
  let best = '';
  let top = -1;
  const offer = (score: number, text: string): void => {
    if (score > top) {
      top = score;
      best = text;
    }
  };
  const arena = getArena(g.arena);

  if (g.opened !== null) {
    const u = DB.ultimates.get(g.opened);
    if (u) offer(100, `궁극 "${u.name}"이(가) 열렸습니다. 다음 판에서 써 보세요.`);
  }
  const recorded = g.excluded !== true;
  if (recorded && g.newRank !== null && g.newRank > 0) offer(96, `${arena.name} ${RANK_NAME[g.newRank]} 등급이 열렸습니다.`);

  const rw = runewordGoal(save);
  if (rw) offer(rw.missing === null ? 92 : 78, rw.missing === null ? `룬 제단에서 룬워드 "${rw.name}"을(를) 만들 수 있습니다.` : `룬 "${rw.missing}" 하나면 룬워드 "${rw.name}"을(를) 만듭니다.`);

  const left = g.bestBefore - g.wave;
  if (recorded && left > 0 && left <= 4) offer(88 - left, `${arena.name} 기록까지 ${left}웨이브 남았습니다.`);
  const toBoss = 10 - (g.wave % 10);
  if (g.ended === 'dead' && toBoss <= 3) offer(86 - toBoss, `${arenaBoss(arena, g.wave + toBoss).name}까지 ${toBoss}웨이브였습니다.`);
  else if (recorded && g.ended === 'dead' && g.wave % 10 === 0 && bossBest(save, g.arena, g.rank) < g.wave) offer(87, `${josa(arenaBoss(arena, g.wave).name, '을', '를')} 넘으면 수확 상자가 열립니다.`);

  for (const item of [activeWeapon(save), save.equip.weapon1, save.equip.weapon2]) {
    if (!item || !weaponBase(item) || isWeaponMaxed(item)) continue;
    const max = maxWeaponLevel(item);
    const need = max - item.level;
    const ult = item.ultimate !== undefined ? DB.ultimates.get(item.ultimate)?.name : undefined;
    if (ult !== undefined && need <= Math.max(3, max * 0.3)) offer(84 - need, `"${itemName(item)}" ${need}레벨만 더 키우면 궁극 "${ult}"이(가) 열립니다.`);
    else if (ult !== undefined) offer(30, `"${itemName(item)}"의 궁극 "${ult}"까지 ${need}레벨 남았습니다.`);
  }

  for (const r of [1, 2] as const) {
    if (!recorded || maxRank(save, g.arena) !== r - 1) continue;
    const level = rankUnlockLevel(r, arena.baseLevel);
    const boss = bossBest(save, g.arena, r - 1);
    if (boss >= UNLOCK.rankBossWave[r] && level - save.level <= 3) offer(74, `${josa(`레벨 ${level}`, '이', '가')} 되면 ${arena.name} ${josa(RANK_NAME[r], '이', '가')} 열립니다.`);
    else if (save.level >= level) offer(72, `${UNLOCK.rankBossWave[r]}웨이브 보스를 잡으면 ${arena.name} ${josa(RANK_NAME[r], '이', '가')} 열립니다.`);
  }
  let nextArena: { name: string; level: number } | null = null;
  for (const a of DB.arenas.values()) if (!arenaOpen(save, a.id) && (nextArena === null || arenaUnlockLevel(a.baseLevel) < nextArena.level)) nextArena = { name: a.name, level: arenaUnlockLevel(a.baseLevel) };
  if (nextArena && nextArena.level - save.level <= 1) offer(70, `${josa(`레벨 ${nextArena.level}`, '이', '가')} 되면 ${josa(nextArena.name, '이', '가')} 열립니다.`);

  const upgrade = save.bag.find((i) => i.isNew && PICK_RANK[i.quality] >= 2 && unmetReq(i, save) === null);
  if (upgrade) offer(66, `새로 얻은 "${itemName(upgrade)}"을(를) 껴 보세요.`);
  if (save.points >= POINTS_PER_LEVEL) offer(64, `쓰지 않은 능력치 점수가 ${save.points}점 있습니다.`);

  for (const def of ACHIEVEMENTS) {
    if (!recorded || achievementGot(save, def.id)) continue;
    const share = achievementValue(save, def) / def.goal;
    if (share >= 1) offer(62, '받을 품삯이 있습니다. 로비의 옥수에게 가거나 메뉴 → 품삯에서 받으세요.');
    else if (share >= 0.85 && def.goal >= 10) offer(50 + share * 5, `품삯 "${def.name}"까지 ${def.goal - Math.floor(achievementValue(save, def))} 남았습니다.`);
  }
  for (const u of uniquesOf(g.arena)) if (!save.codex.uniques.includes(u.id)) offer(46 - u.band, `${arena.name} ${(u.band - 1) * 10 + 1}웨이브부터 전용 무기 "${u.name}"이(가) 나옵니다.`);

  offer(10, `다음에는 ${josa(arena.name, '의', '의')} ${g.wave + 1}웨이브에 닿아 보세요.`);
  return best;
}

/* ───────────────────────── 7. 실험실 지급 ───────────────────────── */

const ok = (message: string): Result => ({ ok: true, message });
/** 받기를 쓴 저장은 표시가 남는다 */
export function labGrant(save: SaveData, kind: 'level' | 'gold' | 'runes' | 'gems' | 'unique' | 'set' | 'maxWeapon' | 'allArenas', arg?: string): Result {
  const n = Number(arg);
  const amount = Number.isFinite(n) && n > 0 ? Math.floor(n) : 1;
  const rng = createRng(hashString(`grant:${kind}:${arg ?? ''}:${save.uidSeq}`));
  const make = (extra: { unique?: string; setPiece?: string }): boolean => stowItem(save, generateItem({ rng, ilvl: save.level + DROPS.item.heroAhead, heroLevel: save.level, uid: nextUid(save), ...extra }));
  const full: Result = { ok: false, reason: '자리가 없습니다' };
  let result: Result;
  switch (kind) {
    case 'level': {
      const target = clamp(amount, 1, LEVEL_CAP);
      if (target <= save.level) return { ok: false, reason: '레벨은 내릴 수 없습니다.' };
      save.points += (target - save.level) * POINTS_PER_LEVEL;
      save.level = target;
      save.xp = 0;
      result = ok(`레벨 ${target}`);
      break;
    }
    case 'gold':
      result = ok(`골드 ${addGold(save, amount)}`);
      break;
    case 'runes':
      for (const r of RUNES) addCount(save.runes, r.id, amount);
      result = ok(`룬 ${RUNES.length}종 ${amount}개씩`);
      break;
    case 'gems':
      for (const g of GEMS) addCount(save.gems, g.id, amount);
      result = ok(`보석 ${GEMS.length}종 ${amount}개씩`);
      break;
    case 'unique': {
      const def = DB.uniques.get(arg ?? '');
      if (!def) return { ok: false, reason: '없는 전장 고유입니다.' };
      if (!make({ unique: def.id })) return full;
      result = ok(def.name);
      break;
    }
    case 'set': {
      const def = DB.sets.get(arg ?? '');
      if (!def) return { ok: false, reason: '없는 전장 세트입니다.' };
      if (save.bag.length + def.pieces.length > ECONOMY.bag) return full;
      for (const p of def.pieces) make({ setPiece: p.id });
      result = ok(def.name);
      break;
    }
    case 'maxWeapon': {
      const item = activeWeapon(save);
      if (!item || !weaponBase(item)) return { ok: false, reason: '든 무기가 없습니다.' };
      // 만렙 업적과 완성 목록에는 세지 않는다
      item.level = maxWeaponLevel(item);
      item.xp = 0;
      result = ok(`${itemName(item)} 최대 레벨`);
      break;
    }
    case 'allArenas':
      save.achievements[ALL_ARENAS_KEY] = 1;
      for (const id of DB.arenas.keys()) arenaEntry(save, id).unlockedRank = 2;
      result = ok('모든 전장이 열렸습니다.');
      break;
  }
  save.achievements[GRANTED_KEY] = (save.achievements[GRANTED_KEY] ?? 0) + 1;
  return result;
}
