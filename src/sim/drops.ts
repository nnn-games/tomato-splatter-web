// 전리품: 처치 보상(LootHooks.kill·참여 몫·소환물 60%·하트), 경험치·무기 경험치, 카드 게이지, 바닥 물리와 줍기, 구간 골드, 수확 게이지, 황금·알록달록이의 타격 보상, 수확 상자.
import type { DropSpec, EnemyDef, LootHooks, Quality, RunConfig } from '@/core/contracts';
import { clamp } from '@/core/util';
import { AI_RULES, DB, DROPS, LABELS, bossLimit, dropGold, enemyXp, harvestPerKill, killRow, lifeWeight, quickLimit, weaponKillXp, xpScale } from '@/data/index';
import { conveyor } from './arenaRules';
import { KILL_UNITS, addCardGauge } from './cards';
import { healActor } from './combat';
import type { KillInfo, SimActor, SimDrop, SimEnemy, SimWorld } from './internal';
import { blankEvent, emit, enemyById, isEliteLike, isUp, listens, nextId } from './internal';
import { derived } from './stats';
import { fire } from './triggers';
import { lastOfWave } from './waves';

/* ───────────────────────── 0. 규칙 값 ───────────────────────── */

/** 바닥 상한. 넘치면 가장 오래된 것을 줍는다 */
const FLOOR_MAX = 120;
/** 끌어오기 시작하는 거리(줍는 거리 능력치를 더한다), 손에 닿는 거리, 끌려오는 속도 */
const PICK = { radius: 3, reach: 0.9, speed: 34, accel: 90, delay: 0.3 } as const;
/** 흩뿌림: 처음 속도와 중력, 튕김, 바닥 마찰(초당) */
const SCATTER = { speed: [3, 7.5], itemSpeed: [2, 4.5], vz: [9, 13], gravity: 38, bounce: 0.35, friction: 7 } as const;
const HEART_LIFE = 30;
/** 패턴이 부른 소환물은 전리품과 무기 경험치가 일반 행의 이 몫이다 */
const PATTERN_MINION_SHARE = 0.6;
/** 합친 웨이브의 빠름·무피격 게이지는 세 웨이브 몫이다 */
const MERGED_HARVEST = 3;
const QUALITY_RANK: Record<Quality, number> = { normal: 0, magic: 1, rare: 2, unique: 3, set: 3, runeword: 3 };
const AUTO_RANK = { all: 0, magic: 1, rare: 2 } as const;

/** 계약에 아직 없는 선택 값: 자동 줍기 설정. 없으면 모두 줍는다 */
type LootConfig = RunConfig & { autoPickup?: keyof typeof AUTO_RANK };
type KillCtx = Parameters<LootHooks['kill']>[0] & { lifePct?: number; lastOfWave?: boolean };

/* ───────────────────────── 1. 런타임 ───────────────────────── */

export interface LootRt {
  /** 이 웨이브에 게이지로 받은 완벽 구르기 수와 그 웨이브 */ perfects: number; perfectWave: number;
  /** 보스 뒤 상자(열기 전) */ chest: number; chestOpened: boolean;
}

declare module './internal' {
  interface SimWorld { loot: LootRt }
  interface SimDrop {
    /** 경험치 구슬의 무기 경험치 */ wxp: number;
    /** 사라지기까지(하트). 음수면 끝없음 */ life: number;
    /** 바닥에 닿았는가 */ landed: boolean;
  }
  interface SimEnemy { /** 마지막으로 값을 치른 시각(황금·알록달록이) */ paidAt?: number }
}

export function initDrops(w: SimWorld): void {
  w.loot = { perfects: 0, perfectWave: w.wave, chest: 0, chestOpened: false };
}

/* ───────────────────────── 2. 바닥에 놓기 ───────────────────────── */

function make(w: SimWorld, kind: SimDrop['kind'], x: number, y: number, spec: DropSpec | null, amount: number): SimDrop {
  floorRoom(w);
  const rng = w.rngs.loot;
  const item = kind === 'item';
  const sp = item ? rng.range(SCATTER.itemSpeed[0], SCATTER.itemSpeed[1]) : rng.range(SCATTER.speed[0], SCATTER.speed[1]);
  const a = rng.range(0, Math.PI * 2);
  const d: SimDrop = {
    id: nextId(w), x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, z: 0.5, vz: rng.range(SCATTER.vz[0], SCATTER.vz[1]), age: 0, kind, amount,
    spec, magnet: false, gone: false, wxp: 0, life: kind === 'heart' ? HEART_LIFE : -1, landed: false,
  };
  if (spec?.kind === 'item') {
    d.item = spec.item;
    d.beam = spec.item.quality;
  } else if (spec && (spec.kind === 'rune' || spec.kind === 'gem' || spec.kind === 'potion')) d.ref = spec.ref;
  w.drops.push(d);
  emit(w, { e: 'drop', drop: d.id, ...(d.beam !== undefined ? { quality: d.beam } : {}), x, y });
  return d;
}

/** 바닥이 가득 찼으면 가장 오래된 것을 줍는다 */
function floorRoom(w: SimWorld): void {
  let n = 0;
  for (const d of w.drops) if (!d.gone && d.kind !== 'chest') n++;
  for (let i = 0; i < w.drops.length && n >= FLOOR_MAX; i++) {
    const d = w.drops[i];
    if (d.gone || d.kind === 'chest') continue;
    collect(w, d);
    n--;
  }
}

export function dropSpec(w: SimWorld, spec: DropSpec, x: number, y: number): void {
  if (spec.kind === 'gold' && !(spec.amount > 0)) return;
  make(w, spec.kind, x, y, spec, spec.kind === 'item' ? 1 : spec.amount);
}
/** 하트(닿으면 회복, amount는 최대 생명력 비율)와 경험치 구슬처럼 DropSpec이 없는 것 */
export function dropExtra(w: SimWorld, kind: 'heart' | 'xp', amount: number, x: number, y: number): void {
  if (!(amount > 0)) return;
  if (kind === 'heart') {
    let hearts = 0;
    for (const d of w.drops) if (d.kind === 'heart' && !d.gone) hearts++;
    if (hearts >= DROPS.heart.maxOnGround) return;
  }
  make(w, kind, x, y, null, amount);
}
function dropXp(w: SimWorld, xp: number, wxp: number, x: number, y: number): void {
  if (!(xp > 0) && !(wxp > 0)) return;
  make(w, 'xp', x, y, null, Math.max(0, xp)).wxp = Math.max(0, wxp);
}

/* ───────────────────────── 3. 줍기 ───────────────────────── */

function gainXp(w: SimWorld, xp: number, wxp: number): void {
  if (!(xp > 0) && !(wxp > 0)) return;
  w.tally.xp += xp;
  w.tally.weaponXp += wxp;
  emit(w, { e: 'xp', amount: xp, weaponXp: wxp });
}

/** 떨어진 골드는 절반이 바로, 절반이 구간 골드로 쌓인다(보스를 잡으면 들어온다) */
function takeGold(w: SimWorld, amount: number, dropped: boolean): void {
  const band = dropped ? Math.floor(amount * DROPS.gold.bandShare) : 0;
  w.tally.bandGold += band;
  w.tally.gold += amount - band;
}

function collect(w: SimWorld, d: SimDrop): void {
  if (d.gone) return;
  d.gone = true;
  const h = w.hero;
  switch (d.kind) {
    case 'heart':
      healActor(w, h, derived(w, h).maxLife * d.amount, 'heart');
      return;
    case 'xp':
      gainXp(w, d.amount, d.wxp);
      return;
    case 'chest':
      return;
  }
  const spec = d.spec;
  if (spec === null) return;
  if (spec.kind === 'gold') takeGold(w, spec.amount, true);
  else if (spec.kind === 'item') w.tally.items++;
  emit(w, { e: 'pickup', spec, x: d.x, y: d.y });
  if (isUp(h) && listens(h, 'pickup')) fire(w, h, 'pickup', blankEvent(h, 'proc'));
}

/** 이 물건을 스스로 끌어오는가(자동 줍기 설정, 다 찬 생명력의 하트) */
function wants(w: SimWorld, h: SimActor, d: SimDrop): boolean {
  if (d.kind === 'chest') return false;
  if (d.kind === 'heart') return h.life < h.maxLife;
  if (d.kind === 'item' && d.item) {
    const auto = (w.cfg as LootConfig).autoPickup ?? 'all';
    return QUALITY_RANK[d.item.quality] >= AUTO_RANK[auto];
  }
  return true;
}

const FLOW = { x: 0, y: 0 };

export function stepDrops(w: SimWorld, dt: number): void {
  const rt = w.loot;
  // 완벽 구르기 게이지(웨이브마다 perfectPerWave번)
  if (rt.perfectWave !== w.wave) {
    rt.perfectWave = w.wave;
    rt.perfects = 0;
  }
  while (w.wavePerfects > rt.perfects && rt.perfects < DROPS.harvest.perfectPerWave) {
    rt.perfects++;
    addHarvest(w, DROPS.harvest.perfectEvade);
  }
  if (w.flow === 'wave' && rt.chest !== 0) removeChest(w);

  const h = w.hero;
  const up = isUp(h);
  const reach = PICK.radius + Math.max(0, derived(w, h).pickup);
  const lim = w.halfSize - 0.5;
  for (let i = 0; i < w.drops.length; i++) {
    const d = w.drops[i];
    if (d.gone) continue;
    d.age += dt;
    if (d.life >= 0) {
      d.life -= dt;
      if (d.life <= 0) {
        d.gone = true;
        continue;
      }
    }
    if (d.magnet && up) {
      const dx = h.x - d.x, dy = h.y - d.y, dist = Math.hypot(dx, dy);
      if (dist <= PICK.reach) {
        collect(w, d);
        continue;
      }
      const sp = Math.min(PICK.speed, Math.hypot(d.vx, d.vy) + PICK.accel * dt);
      d.vx = (dx / dist) * sp;
      d.vy = (dy / dist) * sp;
      const step = Math.min(dist, sp * dt);
      d.x += (dx / dist) * step;
      d.y += (dy / dist) * step;
      d.z = Math.max(0, d.z - dt * 6);
      continue;
    }
    // 튀어 오르고 떨어진다
    if (!d.landed) {
      d.vz -= SCATTER.gravity * dt;
      d.z += d.vz * dt;
      if (d.z <= 0) {
        d.z = 0;
        if (Math.abs(d.vz) > 3) d.vz = -d.vz * SCATTER.bounce;
        else {
          d.vz = 0;
          d.landed = true;
        }
      }
    }
    const fr = d.landed ? Math.max(0, 1 - SCATTER.friction * dt) : 1;
    d.vx *= fr;
    d.vy *= fr;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    if (d.landed && conveyor(w, d.x, d.y, FLOW)) {
      d.x += FLOW.x * dt;
      d.y += FLOW.y * dt;
    }
    d.x = clamp(d.x, -lim, lim);
    d.y = clamp(d.y, -lim, lim);
    if (!up || d.age < PICK.delay || !wants(w, h, d)) continue;
    const dx = h.x - d.x, dy = h.y - d.y;
    const near = d.kind === 'heart' ? PICK.reach + h.radius : reach;
    if (dx * dx + dy * dy <= near * near) d.magnet = true;
  }
}

/** 갈림길 앞: 상자를 열고 바닥에 남은 것을 모두 줍는다 */
export function collectAll(w: SimWorld): void {
  openChest(w);
  for (let i = 0; i < w.drops.length; i++) {
    const d = w.drops[i];
    if (!d.gone && d.kind !== 'chest') collect(w, d);
  }
}

/* ───────────────────────── 4. 처치 보상 ───────────────────────── */

/** 최근 windowSec 안에 직접 한 일이 없으면 idleMul */
function participation(w: SimWorld): number {
  const h = w.hero;
  return w.time - Math.max(h.lastAct, h.lastHurtT) > DROPS.participation.windowSec ? DROPS.participation.idleMul : 1;
}

function weaponQlvl(w: SimWorld): number {
  return DB.bases.get(w.hero.build.weapon.base)?.qlvl ?? 1;
}

function lootCtx(w: SimWorld): Omit<KillCtx, 'enemy' | 'role' | 'elite' | 'boss'> {
  const h = w.hero;
  const d = derived(w, h);
  return {
    areaLevel: w.areaLevel, heroLevel: h.level, band: w.band, wave: w.wave, rank: w.cfg.rank, arena: w.cfg.arena, magicFind: d.magicFind, runeFind: d.runeFind, goldFind: d.goldFind, rng: w.rngs.loot,
    lifePct: h.maxLife > 0 ? h.life / h.maxLife : 1,
  };
}

/** 전리품 훅의 결과를 바닥에 흩는다. 실험실에서 전리품을 끄면 물약만 남는다. 골드는 한 무더기로 모은다 */
function scatter(w: SimWorld, specs: readonly DropSpec[], x: number, y: number, keep: ((s: DropSpec) => boolean) | null): void {
  let gold = 0;
  for (const s of specs) {
    if (!w.lab.loot && s.kind !== 'potion') continue;
    if (keep !== null && !keep(s)) continue;
    if (s.kind === 'gold') gold += s.amount;
    else dropSpec(w, s, x, y);
  }
  if (gold > 0) dropSpec(w, { kind: 'gold', amount: gold }, x, y);
}

/** 하트: 처치 행의 확률, 생명력이 낮으면 lowMul */
function maybeHeart(w: SimWorld, row: ReturnType<typeof killRow>, x: number, y: number): void {
  const h = w.hero;
  if (row.heart <= 0 || !isUp(h)) return;
  const low = h.life < h.maxLife * DROPS.heart.low ? DROPS.heart.lowMul : 1;
  if (w.rngs.loot.chance(row.heart * low)) dropExtra(w, 'heart', DROPS.heart.healPct, x, y);
}

export function onEnemyKilled(w: SimWorld, e: SimEnemy, info: KillInfo): void {
  // 스스로 터진 적과 보상 없는 적(소환 상한을 넘긴 것)은 아무것도 주지 않는다
  if (info.self || e.barren || e.role === 'prism') return;
  const h = w.hero;
  const d = derived(w, h);
  const share = participation(w);
  const summoned = e.origin === 'summon' && e.owner !== 0;
  const fromRule = e.origin === 'rule';
  const patternMinion = e.role === 'minion' && !summoned && !fromRule;
  const elite = isEliteLike(e);

  // 경험치와 무기 경험치
  let xp = enemyXp(e.level) * e._data.xp * e.xpMul * xpScale(h.level, e.level) * (1 + d.xpGain) * share;
  if (summoned) xp = Math.min(xp, AI_RULES.reward.summonedXpMax);
  const unitRole: EnemyDef['role'] = e.boss ? 'boss' : elite ? 'elite' : patternMinion ? 'normal' : e.role;
  const life = unitRole === 'normal' || unitRole === 'ranged' ? lifeWeight(unitRole, e._data.hp) : 1;
  const wxp = weaponKillXp(e.level, unitRole, weaponQlvl(w), life) * (patternMinion ? PATTERN_MINION_SHARE : 1) * (1 + d.weaponXp) * share;
  gainXp(w, xp, wxp);

  // 파티 공동 카드 게이지
  const units = e.boss ? KILL_UNITS.boss : elite ? KILL_UNITS.elite : summoned ? KILL_UNITS.summoned : e.role === 'minion' ? KILL_UNITS.minion : KILL_UNITS[e.role];
  addCardGauge(w, units * share);

  // 수확 게이지
  if (!e.boss) {
    let harvest = e.counted ? harvestPerKill(w.wave) : 0;
    if (elite) harvest += DROPS.harvest.elite;
    if (e.role === 'special') harvest += DROPS.harvest.golden;
    if (harvest > 0) addHarvest(w, harvest * share);
  }

  // 전리품: 주인이 부른 소환물·규칙이 일으킨 적은 하트만
  const noLoot = (summoned && !AI_RULES.reward.summonedLoot) || fromRule || e.lootMul <= 0;
  const lootRole: EnemyDef['role'] = patternMinion ? (w.rngs.loot.chance(PATTERN_MINION_SHARE) ? 'normal' : 'minion') : e.role;
  maybeHeart(w, killRow(noLoot ? 'minion' : lootRole, elite, e.boss), e.x, e.y);
  if (noLoot) return;
  if (share < 1 && !w.rngs.loot.chance(share)) return;
  if (e.lootMul < 1 && !w.rngs.loot.chance(e.lootMul)) return;
  const ctx: KillCtx = { ...lootCtx(w), enemy: e.def, role: lootRole, elite, boss: e.boss, lastOfWave: lastOfWave(w, e) };
  scatter(w, w.cfg.loot.kill(ctx), e.x, e.y, null);
}

/** 황금·알록달록이를 때린 값(combat이 부른다) */
export function onPaidHit(w: SimWorld, e: SimEnemy, _by: number): void {
  const t = e._tuning;
  const gap = t.flee?.hitGap ?? t.prism?.hitGap;
  if (gap === undefined || (e.paidAt !== undefined && w.time - e.paidAt < gap)) return;
  const d = derived(w, w.hero);
  const unit = (mul: number): number => dropGold(w.areaLevel, DROPS.special.normalGold * mul, w.band, d.goldFind);
  if (t.flee) {
    if (e.paidHits >= t.flee.maxPaidHits) return;
    e.paidAt = w.time;
    e.paidHits++;
    if (w.lab.loot) dropSpec(w, { kind: 'gold', amount: unit(t.flee.goldPerHit) }, e.x, e.y);
    return;
  }
  const p = t.prism;
  if (!p) return;
  e.paidAt = w.time;
  e.paidHits++;
  if (w.lab.loot) dropSpec(w, { kind: 'gold', amount: unit(p.goldPerHit) }, e.x, e.y);
  dropXp(w, enemyXp(e.level) * p.xpPerHit * (1 + d.xpGain), weaponKillXp(e.level, 'prism', weaponQlvl(w)) * p.xpPerHit * (1 + d.weaponXp), e.x, e.y);
  const n = p.milestones.findIndex((m) => m.hits === e.paidHits);
  if (n < 0) return;
  const m = p.milestones[n];
  switch (m.reward) {
    case 'heart':
      for (let i = 0; i < m.amount; i++) dropExtra(w, 'heart', DROPS.heart.healPct, e.x, e.y);
      break;
    case 'gold':
      if (w.lab.loot) dropSpec(w, { kind: 'gold', amount: unit(m.amount) }, e.x, e.y);
      break;
    default: {
      // 장비·보석·물약: 알록달록이 행을 굴려 그 종류와 룬만 남긴다
      const kind = m.reward;
      for (let i = 0; i < m.amount; i++) {
        const specs = w.cfg.loot.kill({ ...lootCtx(w), enemy: e.def, role: 'prism', elite: false, boss: false });
        scatter(w, specs, e.x, e.y, (s) => s.kind === kind || s.kind === 'rune');
      }
    }
  }
  addHarvest(w, DROPS.special.prismHarvest);
  emit(w, { e: 'arena', what: 'prismStep', x: e.x, y: e.y });
  emit(w, { e: 'toast', text: LABELS.run.prismStep.replace('{n}', String(n + 1)) });
}

/* ───────────────────────── 5. 웨이브·보스·상자 ───────────────────────── */

/** 수확 능력치를 곱해 더하고 1에서 자른다 */
export function addHarvest(w: SimWorld, amount: number): void {
  if (!(amount > 0)) return;
  w.harvest = Math.min(1, w.harvest + amount * (1 + Math.max(0, derived(w, w.hero).harvest)));
}

/** 웨이브 끝: 빠름·무피격 게이지. 보스 웨이브는 보스 시간이 대신한다 */
export function onWaveClear(w: SimWorld): void {
  if (w.wave % 10 === 0) return;
  const times = w.waves.merged ? MERGED_HARVEST : 1;
  const H = DROPS.harvest;
  if (w.time - w.waveStartT <= quickLimit(w.waveTotal, w.actors.length)) addHarvest(w, H.quick.gain * times);
  if (!w.waveHurt) addHarvest(w, H.clean * times);
}

/** 보스 처치 직후: 보스 시간 게이지, 구간 골드 정산, 수확 상자 */
export function onBossDown(w: SimWorld): void {
  if (w.time - w.bossStartT <= bossLimit(w.wave, w.actors.length)) addHarvest(w, DROPS.harvest.boss.gain);
  w.tally.gold += w.tally.bandGold;
  w.tally.bandGold = 0;
  const boss = w.bossId !== null ? enemyById(w, w.bossId) : undefined;
  const x = boss ? boss.x : w.hero.x, y = boss ? boss.y : w.hero.y - 3;
  removeChest(w);
  const c: SimDrop = { id: nextId(w), x, y, vx: 0, vy: 0, z: 2, vz: 0, age: 0, kind: 'chest', amount: 1, spec: null, magnet: false, gone: false, wxp: 0, life: -1, landed: false };
  w.drops.push(c);
  w.loot.chest = c.id;
  w.loot.chestOpened = false;
  emit(w, { e: 'drop', drop: c.id, x, y });
}

/** 판이 끝날 때: 보스를 잡고 아직 열지 않은 상자가 있으면 지금의 게이지로 연다. 바닥의 다른 것은 줍지 않는다 */
export function settleChest(w: SimWorld): void {
  if (w.loot.chest === 0 || w.loot.chestOpened) return;
  openChest(w);
  removeChest(w);
}

function openChest(w: SimWorld): void {
  const rt = w.loot;
  if (rt.chest === 0 || rt.chestOpened) return;
  rt.chestOpened = true;
  const c = w.drops.find((d) => d.id === rt.chest);
  const x = c ? c.x : w.hero.x, y = c ? c.y : w.hero.y;
  const base = lootCtx(w);
  const specs = w.cfg.loot.chest({ ...base, harvest: w.harvest });
  for (const s of specs) {
    if (!w.lab.loot && s.kind !== 'potion') continue;
    // 상자의 골드는 구간 골드가 아니다
    if (s.kind === 'gold') takeGold(w, s.amount, false);
    else if (s.kind === 'item') w.tally.items++;
    emit(w, { e: 'pickup', spec: s, x, y });
  }
}

function removeChest(w: SimWorld): void {
  const rt = w.loot;
  for (const d of w.drops) if (d.kind === 'chest') d.gone = true;
  rt.chest = 0;
  rt.chestOpened = false;
}
