// 판 화면이 그릴 값: 행동 칸, 걸린 효과, 웨이브·보스·동료·게이지, 카드 제시, 쓰러짐, 결과. 세계와 저장을 읽기만 한다(DOM 없음).
import type { RunSummary } from '@/app/contract';
import type { ActorState, BuffSpec, CardDef, ItemInstance, Look, MoveId, MoveMod, ResonanceDef, RunPhase, SaveData, School, SchoolDef, World } from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { clamp, num, pct, stat } from '@/core/util';
import {
  ACTIONS, areaLevel, arenaBoss, bossPhases, cardSchools, chestTier, DAMAGE_TAG_LABEL, DB, DROPS, ECONOMY, FIRST_RUN, getArena, LABELS, RANK_NAME, RUN_PHASE_LABEL, SCHOOL_DEFS, SCHOOL_OFFER, SCHOOL_STAT, STAT_TEXT, STATUS_DEFS, ultimateUpkeep, WEAPON_CLASS_DEFS, WEAPON_MAX_LEVEL,
  weaponXpToNext, xpToNext, type ChestTier,
} from '@/data';
import type { ActionId } from '@/input/actions';
import { fill, fmtCooldown, josa, statValue } from '../format';
import { abilityFacts, textSegments, type AbilityFacts, type TextSeg } from '../shared/cardText';
import { RUN_TEXT } from './text';

const T = RUN_TEXT;

/* ───────────────────────── 1. 영웅과 무기 ───────────────────────── */

export const isDown = (a: ActorState): boolean => a.dead || a.downLeft > 0 || a.life <= 0;

/** 지금 E칸 기술: 가장 나중에 고른 기술 카드(sim의 skillCard와 같은 규칙) */
export function currentSkill(world: World): { def: CardDef; rank: number } | null {
  const taken = world.tally.cardsTaken;
  for (let i = taken.length - 1; i >= 0; i--) {
    const def = DB.cards.get(taken[i]);
    if (!def || def.kind !== 'skill') continue;
    const held = world.hero.cards.find((c) => c.id === def.id);
    if (held) return { def, rank: held.rank };
  }
  return null;
}

/** 장신구의 계열 등급(가장 큰 계열). 표시 등급은 그대로 두고 효과 등급만 올린다(판정집 27) */
export function schoolBonus(hero: ActorState, card: CardDef): number {
  const sheet = hero.build.sheet, all = stat(sheet, 'schoolAll');
  let b = 0;
  for (const s of cardSchools(card)) b = Math.max(b, Math.floor(stat(sheet, SCHOOL_STAT[s]) + all));
  return Math.max(0, b);
}
export function effectRank(card: CardDef, rank: number, bonus: number): number {
  const cap = SCHOOL_OFFER.rankBonusMax;
  return rank + Math.min(bonus, cap, card.kind === 'fusion' ? cap : rank);
}
/** 그 계열 카드 수(융합은 두 계열에 한 장씩) */
export function schoolCount(hero: ActorState, school: School): number {
  let n = 0;
  for (const c of hero.cards) {
    const def = DB.cards.get(c.id);
    if (def && cardSchools(def).includes(school)) n++;
  }
  return n;
}

/** 이 행동의 기력 배율. 장비·카드·공명·버프의 변형을 모은다(sim의 moves와 같은 합) */
export function moveManaMul(world: World, move: MoveId): number {
  const hero = world.hero, skill = currentSkill(world);
  let m = 1;
  const add = (mods: readonly MoveMod[] | undefined, rank: number, times = 1): void => {
    if (mods) for (const x of mods) if (x.move === move) m += num(x.manaPct, rank) * times;
  };
  add(hero.build.moves, 1);
  for (const c of hero.cards) {
    const def = DB.cards.get(c.id);
    if (!def || (def.kind === 'skill' && def.id !== skill?.def.id)) continue;
    add(def.moves, effectRank(def, c.rank, schoolBonus(hero, def)));
  }
  if (hero.cards.length > 0) for (const s of SCHOOLS) for (const r of RESONANCES_AT(s, schoolCount(hero, s))) add(r.moves, 1);
  for (const b of hero.buffs) add(b.spec.moves, b.rank, b.stacks);
  return Math.max(ACTIONS.damage.manaCostMin, m);
}
const RESONANCES_AT = (school: School, count: number): readonly ResonanceDef[] => {
  const out: ResonanceDef[] = [];
  for (const n of [2, 4, 6] as const) {
    const r = DB.resonances.get(`${school}:${n}`);
    if (r && count >= n) out.push(r);
  }
  return out;
};
/** 장비의 기력 소모 배율 */
export const manaCostMul = (hero: ActorState): number => Math.max(ACTIONS.damage.manaCostMin, 1 + pct(hero.stats, 'manaCost'));

/** 든 무기의 저장 속 개체. 판 중 경험치는 저장에 먼저 쌓인다 */
export function heldWeapon(world: World, save: SaveData | null): ItemInstance | null {
  if (!save) return null;
  const item = save.equip[world.hero.activeSet === 0 ? 'weapon1' : 'weapon2'];
  return item && item.uid === world.hero.build.weapon.uid ? item : null;
}
export interface WeaponView { uid: string; name: string; cls: string; level: number; maxLevel: number; xp: number; need: number; pct: number; maxed: boolean; ultimate: string | null; open: boolean; set: 0 | 1; quality: ItemInstance['quality']; item: ItemInstance | null }
export function weaponView(world: World, save: SaveData | null, name?: string): WeaponView {
  const w = world.hero.build.weapon, item = heldWeapon(world, save);
  const level = item?.level ?? w.level, xp = item?.xp ?? w.xp, maxLevel = item ? WEAPON_MAX_LEVEL[item.quality] : w.maxLevel;
  const qlvl = DB.bases.get(w.base)?.qlvl ?? 1, need = weaponXpToNext(level, qlvl), maxed = level >= maxLevel;
  const lab = world.cfg.lab;
  return {
    uid: w.uid, name: name ?? w.name, cls: w.weaponClass, level, maxLevel, xp, need, pct: maxed ? 1 : clamp(xp / Math.max(1, need), 0, 1), maxed, ultimate: w.ultimate ?? null,
    open: w.ultimate !== undefined && lab.ultimates && (w.ultimateOpen || maxed || !lab.weaponLevels), set: world.hero.activeSet, quality: item?.quality ?? w.quality, item,
  };
}

/* ───────────────────────── 2. 행동 칸 ───────────────────────── */

export type SlotId = 'basic' | 'heavy' | 'whirl' | 'evade' | 'skill' | 'ultimate' | 'swap' | 'potion1' | 'potion2' | 'potion3' | 'potion4';
export interface SlotState {
  id: SlotId; action: ActionId; name: string;
  /** 그림 id. 없으면 빈 칸 */ icon: string | null;
  size: 'sm' | 'md' | 'lg';
  cd: number; cdMax: number;
  charges: number | null; chargesMax: number;
  cost: number; short: boolean; active: boolean; ready: boolean;
  /** 쓸 수 없는 까닭 */ off: string | null;
  /** 까닭이 가벼움(가득 차서 마실 필요가 없음). 흐리게만 보인다 */ soft: boolean;
  /** 궁극이 열리기 전 무기 레벨의 진행(0~1) */ locked: number | null;
  /** 궁극 유지의 남은 몫(0~1) */ upkeep: number | null;
  count: number | null;
  /** 그림 대신 보일 장비(교체 칸의 다른 무기) */ item: ItemInstance | null;
  /** 툴팁 본문 */ desc: string; facts: string[];
  target?: string;
}
const blank = (id: SlotId, name: string, icon: string | null, size: SlotState['size'] = 'sm'): SlotState => ({
  id, action: id, name, icon, size, cd: 0, cdMax: 0, charges: null, chargesMax: 0, cost: 0, short: false, active: false, ready: true, off: null, soft: false, locked: null, upkeep: null, count: null, item: null, desc: '', facts: [],
});
const secText = (v: number): string => String(Number(v.toFixed(1)));

export function actionSlots(world: World, save: SaveData | null): SlotState[] {
  const h = world.hero, lab = world.cfg.lab, cls = WEAPON_CLASS_DEFS[h.build.weapon.weaponClass], down = isDown(h);
  const costMul = manaCostMul(h);
  const out: SlotState[] = [];

  const basic = blank('basic', T.slot.basic, 'icon/glyph/slash');
  basic.desc = fill(T.slot.basicDesc, { n: cls.combo.length });
  basic.active = h.anim === 'attack';
  out.push(basic);

  const heavy = blank('heavy', cls.heavy.name, 'icon/glyph/impact');
  heavy.cost = num(cls.heavy.mana) * costMul * moveManaMul(world, 'heavy');
  heavy.cd = h.cds.heavy;
  heavy.cdMax = h.cdMax.heavy;
  heavy.short = h.mana + 1e-6 < heavy.cost;
  heavy.active = h.anim === 'heavy';
  heavy.desc = cls.heavy.desc;
  heavy.facts = [fill(T.slot.cooldown, { sec: secText(h.cdMax.heavy) }), fill(T.slot.cost, { n: Math.ceil(heavy.cost) })];
  heavy.target = 'hud:heavy';
  out.push(heavy);

  const shape = ACTIONS.whirl.byClass[cls.id];
  const whirl = blank('whirl', T.slot.whirl, 'icon/glyph/whirl');
  whirl.cost = shape.manaPerTick * costMul * moveManaMul(world, 'whirl');
  whirl.active = h.whirling;
  whirl.short = !h.whirling && h.mana < ACTIONS.whirl.startManaMin;
  whirl.desc = fill(T.slot.whirlDesc, { mana: Math.ceil(whirl.cost) });
  whirl.facts = [fill(T.slot.whirlStart, { n: ACTIONS.whirl.startManaMin })];
  whirl.target = 'hud:whirl';
  out.push(whirl);

  const evade = blank('evade', T.slot.evade, 'icon/glyph/evade');
  const evMax = clamp(Math.floor(stat(h.stats, 'evadeCharges', ACTIONS.evade.charges)), 1, ACTIONS.evade.chargesMax);
  evade.charges = h.evadeCharges;
  evade.chargesMax = evMax;
  evade.cd = h.evadeCharges < evMax ? h.cds.evade : 0;
  evade.cdMax = h.cdMax.evade;
  evade.active = h.anim === 'evade';
  evade.desc = T.slot.evadeDesc;
  evade.facts = [fill(T.slot.charges, { a: h.evadeCharges, b: evMax }), fill(T.slot.cooldown, { sec: secText(h.cdMax.evade) })];
  if (!lab.evade) evade.off = T.slot.labOff;
  evade.target = 'hud:evade';
  out.push(evade);

  const sk = currentSkill(world);
  const skill = blank('skill', T.slot.skill, sk ? `icon/card/${sk.def.id}` : null, 'md');
  if (sk) {
    const er = effectRank(sk.def, sk.rank, schoolBonus(h, sk.def));
    const facts = abilityFacts(sk.def, er) as AbilityFacts;
    skill.name = sk.def.name;
    skill.cost = num(sk.def.ability?.mana, er) * costMul;
    skill.cd = h.cds.skill;
    skill.cdMax = h.cdMax.skill;
    skill.charges = facts.charges > 1 ? h.skillCharges : null;
    skill.chargesMax = facts.charges;
    skill.short = h.mana + 1e-6 < skill.cost;
    skill.active = h.anim === 'cast' && h.cds.skill > 0 && h.cdMax.skill - h.cds.skill < 0.6;
    skill.desc = textSegments(sk.def, er).map((s) => ('t' in s ? s.t : s.v)).join('');
    skill.facts = [fill(LABELS.cards.rank, { n: sk.rank }), fill(T.slot.cooldown, { sec: secText(h.cdMax.skill || facts.cooldown) }), fill(T.slot.cost, { n: Math.ceil(skill.cost) })];
    if (skill.charges !== null) skill.ready = h.skillCharges > 0;
    else skill.ready = h.cds.skill <= 0;
  } else {
    skill.off = LABELS.run.noSkill;
    skill.ready = false;
  }
  out.push(skill);

  const wv = weaponView(world, save);
  const udef = wv.ultimate ? DB.ultimates.get(wv.ultimate) : undefined;
  const ult = blank('ultimate', udef?.name ?? T.slot.ultimate, udef ? `icon/ultimate/${udef.id}` : null, 'lg');
  ult.target = 'hud:ultimate';
  if (!udef) {
    ult.off = T.slot.noUltimate;
    ult.ready = false;
  } else {
    ult.desc = textSegments(udef).map((s) => ('t' in s ? s.t : s.v)).join('');
    ult.cost = num(udef.ability.mana) * costMul * moveManaMul(world, 'ultimate');
    ult.facts = [fill(T.slot.cooldown, { sec: secText(h.cdMax.ultimate > 0 ? h.cdMax.ultimate : num(udef.ability.cooldown)) }), fill(T.slot.cost, { n: Math.ceil(ult.cost) })];
    if (!lab.ultimates) ult.off = T.slot.labOff;
    else if (!wv.open) {
      ult.off = fill(LABELS.run.ultLocked, { level: wv.maxLevel });
      ult.locked = clamp((wv.level - 1 + wv.pct) / Math.max(1, wv.maxLevel - 1), 0, 1);
    } else {
      ult.cd = h.cds.ultimate;
      ult.cdMax = h.cdMax.ultimate;
      ult.short = h.mana + 1e-6 < ult.cost;
      const up = ultimateUpkeep(udef, Math.min(ACTIONS.damage.durationMax, pct(h.stats, 'duration')));
      const since = h.cdMax.ultimate - h.cds.ultimate;
      if (up > 0 && h.cds.ultimate > 0 && since >= 0 && since < up) ult.upkeep = 1 - since / up;
    }
    ult.ready = ult.off === null && ult.cd <= 0;
  }
  out.push(ult);

  const other = save ? save.equip[h.activeSet === 0 ? 'weapon2' : 'weapon1'] : undefined;
  const swap = blank('swap', T.slot.swap, 'icon/glyph/swords');
  swap.item = other ?? null;
  swap.cd = h.cds.swap;
  swap.cdMax = ACTIONS.swap.cooldown;
  swap.desc = T.slot.swapDesc;
  if (save && !other) swap.off = LABELS.run.noSecond;
  swap.target = 'hud:swap';
  out.push(swap);

  for (let i = 0; i < ECONOMY.potion.beltSlots; i++) {
    const p = h.potions[i] ?? null, def = p ? DB.potions.get(p.id) : undefined;
    const slot = blank(`potion${i + 1}` as SlotId, def?.name ?? fill(T.slot.potion, { n: i + 1 }), def ? `icon/potion/${def.id}` : null);
    slot.count = p ? p.count : 0;
    slot.cd = h.cds.potion;
    slot.cdMax = ACTIONS.potion.sharedCooldown;
    slot.facts = [fill(T.slot.potionGap, { sec: ACTIONS.potion.sharedCooldown })];
    if (def) slot.desc = potionDesc(def.kind, def.pct, def.over);
    if (!p || p.count <= 0) slot.off = LABELS.run.noPotion;
    else if (ACTIONS.potion.stopAtFull && def && isFull(h, def.kind)) {
      slot.off = LABELS.run.fullLife;
      slot.soft = true;
    }
    slot.ready = slot.off === null && h.cds.potion <= 0;
    slot.target = 'hud:belt';
    out.push(slot);
  }

  for (const s of out) {
    if (down && (s.off === null || s.soft)) {
      s.off = T.slot.down;
      s.soft = false;
    }
    if (s.id !== 'ultimate' && s.id !== 'skill' && !s.id.startsWith('potion')) s.ready = s.off === null && s.cd <= 0 && (s.charges === null || s.charges > 0);
  }
  return out;
}
function isFull(h: ActorState, kind: 'life' | 'mana' | 'rejuv'): boolean {
  const life = h.life >= h.maxLife - 0.01, mana = h.mana >= h.maxMana - 0.01;
  return kind === 'life' ? life : kind === 'mana' ? mana : life && mana;
}
function potionDesc(kind: 'life' | 'mana' | 'rejuv', share: number, over: number): string {
  const what = kind === 'life' ? '생명력' : kind === 'mana' ? '기력' : '생명력과 기력';
  const amount = `${Math.round(share * 100)}%`;
  return over > 0 ? `최대 ${what}의 ${amount}를 ${secText(over)}초 동안 채웁니다.` : `최대 ${what}의 ${amount}를 바로 채웁니다.`;
}
/** 재사용 칸의 숫자 */
export const cooldownText = (s: SlotState): string => (s.cd > 0 && (s.charges === null || s.charges <= 0) ? fmtCooldown(s.cd) : '');

/* ───────────────────────── 3. 걸린 효과 ───────────────────────── */

export interface EffectIcon { key: string; kind: 'status' | 'buff'; id: string; name: string; desc: string; left: number; stacks: number; color: string | null; spec: BuffSpec | null }
export function heroEffects(hero: ActorState): EffectIcon[] {
  const out: EffectIcon[] = [];
  for (const s of hero.statuses) {
    if (s.left <= 0) continue;
    const def = STATUS_DEFS[s.id];
    out.push({ key: `s:${s.id}`, kind: 'status', id: s.id, name: def.name, desc: def.desc, left: s.left, stacks: s.stacks, color: def.color, spec: null });
  }
  for (const b of hero.buffs) {
    // 이름 없는 버프는 카드의 셈(중첩 세기)이라 보이지 않는다
    if (b.left <= 0 || !b.spec.name) continue;
    out.push({ key: `b:${b.spec.id}`, kind: 'buff', id: b.spec.id, name: b.spec.name, desc: buffDesc(b.spec, b.rank, b.stacks), left: b.left, stacks: b.stacks, color: null, spec: b.spec });
  }
  return out;
}
/** 버프의 능력치를 한 줄로 */
export function buffDesc(spec: BuffSpec, rank: number, stacks: number): string {
  const mods = spec.mods ?? [];
  if (mods.length === 0) return spec.consumeOn ? '다음 행동에 쓰입니다.' : '';
  return mods.map((m) => `${STAT_TEXT[m.stat].label} ${statValue(m.stat, m.kind, num(m.value, rank) * Math.max(1, stacks))}`).join(', ');
}

/* ───────────────────────── 4. 웨이브·보스·동료·게이지 ───────────────────────── */

export interface WaveView { arena: string; rank: string; wave: number; remaining: number; total: number; hint: string | null; phase: RunPhase; phaseLabel: string; boss: boolean; bossIn: number }
export function waveView(world: World): WaveView {
  const arena = getArena(world.cfg.arena), pattern = arena.patterns.find((p) => p.id === world.pattern);
  const boss = world.wave % 10 === 0;
  return {
    arena: arena.name, rank: RANK_NAME[world.cfg.rank], wave: world.wave, remaining: Math.max(0, world.remaining), total: world.waveTotal, hint: world.cfg.lab.arenaRules ? (pattern?.hint ?? null) : null,
    phase: world.phase, phaseLabel: RUN_PHASE_LABEL[world.phase], boss, bossIn: boss ? 0 : 10 - (world.wave % 10),
  };
}

export interface BossView { id: number; def: string; name: string; title: string; hp: number; maxHp: number; marks: number[]; phase: number; phases: number; phaseName: string; say: string | null; icon: string; stunned: boolean; shield: number }
export function bossView(world: World): BossView | null {
  if (world.bossId === null) return null;
  const e = world.enemies.find((x) => x.id === world.bossId);
  const def = e ? DB.bosses.get(e.def) : undefined;
  if (!e || !def || e.state === 'dead') return null;
  const phases = bossPhases(def, world.wave), at = clamp(e.phase, 0, phases.length - 1);
  return {
    id: e.id, def: def.id, name: def.name, title: def.title, hp: Math.max(0, e.hp), maxHp: e.maxHp, marks: phases.slice(1).map((p) => p.below), phase: at, phases: phases.length, phaseName: phases[at].name, say: phases[at].say ?? null,
    icon: `icon/enemy/${def.id}`, stunned: e.state === 'stunned' || e.state === 'frozen', shield: e.shield,
  };
}

export interface AllyView { id: number; name: string; look: Look; level: number; life: number; maxLife: number; down: boolean; downLeft: number; revive: number; out: boolean }
export function allyViews(world: World): AllyView[] {
  const out: AllyView[] = [];
  for (const a of world.actors) {
    if (a === world.hero || a.kind !== 'ally') continue;
    out.push({ id: a.id, name: a.name, look: a.look, level: a.level, life: Math.max(0, a.life), maxLife: a.maxLife, down: !a.dead && a.downLeft > 0, downLeft: a.downLeft, revive: a.reviveProgress, out: a.dead });
  }
  return out;
}

export interface HarvestView { value: number; tier: ChestTier; tierIndex: number; next: ChestTier | null; marks: number[] }
export function harvestView(harvest: number): HarvestView {
  const tier = chestTier(harvest), i = DROPS.chests.indexOf(tier);
  return { value: clamp(harvest, 0, 1), tier, tierIndex: i, next: DROPS.chests[i + 1] ?? null, marks: DROPS.chests.slice(1).map((c) => c.from) };
}
/** 보스 뒤 상자 그림(0~2). render/run/loot.ts와 같은 단계 */
export const chestArt = (tierIndex: number): 0 | 1 | 2 => Math.min(2, Math.max(0, tierIndex)) as 0 | 1 | 2;

export interface ResonanceView { school: School; def: SchoolDef; count: number; next: 2 | 4 | 6 | null; open: ResonanceDef[]; upcoming: ResonanceDef | null }
export function resonanceViews(list: readonly { school: School; count: number; next: 2 | 4 | 6 | null }[]): ResonanceView[] {
  return list.map((r) => ({ ...r, def: SCHOOL_DEFS[r.school], open: [...RESONANCES_AT(r.school, r.count)], upcoming: r.next === null ? null : (DB.resonances.get(`${r.school}:${r.next}`) ?? null) }));
}

/** 생명력이 낮다(생명력 막대가 맥박친다) */
export const lowLife = (hero: ActorState): boolean => hero.life > 0 && hero.life < hero.maxLife * ACTIONS.hero.lowLife;
export function heroXp(save: SaveData | null): { level: number; pct: number } | null {
  if (!save) return null;
  return { level: save.level, pct: clamp(save.xp / Math.max(1, xpToNext(save.level)), 0, 1) };
}

/* ───────────────────────── 5. 카드 제시 ───────────────────────── */

export interface SchoolStep { school: School; before: number; after: number; opens: ResonanceDef | null; next: number | null }
export interface OfferCardView {
  index: number; def: CardDef; schools: readonly School[];
  /** 고른 뒤 등급과 지금 등급(새 카드면 0) */ rank: number; owned: number; isNew: boolean; fusion: boolean;
  effect: number; bonus: number; text: TextSeg[]; ability: AbilityFacts | null; replaces: string | null;
  steps: SchoolStep[]; fusionHint: { name: string; ready: boolean; with: string } | null; parents: [CardDef, CardDef] | null; note: string | null;
  /** 첫 제시: 고를 길 */ path: SchoolDef | null;
}
export interface OfferView { first: boolean; cards: OfferCardView[]; rerolls: number; freeReroll: boolean; ultimate: string | null; skill: string | null }

const FREEZE_RE = /"id":"freeze"/;
const FIRE_RE = /"convert":"fire"/;
const scanCache = new Map<string, { freeze: boolean; fire: boolean }>();
function scan(def: CardDef): { freeze: boolean; fire: boolean } {
  let hit = scanCache.get(def.id);
  if (!hit) {
    const text = JSON.stringify([def.triggers ?? [], def.moves ?? [], def.ability ?? null]);
    hit = { freeze: FREEZE_RE.test(text), fire: FIRE_RE.test(text) };
    scanCache.set(def.id, hit);
  }
  return hit;
}

export function offerView(world: World): OfferView | null {
  const offer = world.offer;
  if (!offer) return null;
  const h = world.hero, ranks = new Map(h.cards.map((c) => [c.id, c.rank]));
  const skill = currentSkill(world);
  const held = h.cards.map((c) => DB.cards.get(c.id)).filter((d): d is CardDef => d !== undefined);
  const heldFreeze = held.some((d) => scan(d).freeze), heldFire = held.some((d) => scan(d).fire);
  const cards = offer.cards.map((c, index): OfferCardView => {
    const def = DB.cards.get(c.id) as CardDef;
    const owned = ranks.get(def.id) ?? 0, rank = Math.min(def.maxRank, Math.max(c.rank, owned + 1));
    const bonus = schoolBonus(h, def), effect = effectRank(def, rank, bonus);
    const schools = cardSchools(def);
    const steps = schools.map((s): SchoolStep => {
      const before = schoolCount(h, s), after = owned > 0 ? before : before + 1;
      let opens: ResonanceDef | null = null;
      for (const n of [2, 4, 6] as const) if (before < n && after >= n) opens = DB.resonances.get(`${s}:${n}`) ?? null;
      return { school: s, before, after, opens, next: [2, 4, 6].find((n) => n > after) ?? null };
    });
    let fusionHint: OfferCardView['fusionHint'] = null;
    if (def.kind !== 'fusion') {
      for (const f of DB.cards.values()) {
        const needs = f.needs;
        if (f.kind !== 'fusion' || !needs || ranks.has(f.id) || !needs.cards.includes(def.id)) continue;
        const otherId = needs.cards[0] === def.id ? needs.cards[1] : needs.cards[0];
        const other = ranks.get(otherId) ?? 0;
        const short = Math.max(0, needs.rank - rank) + Math.max(0, needs.rank - other);
        const name = DB.cards.get(otherId)?.name ?? otherId;
        if (short === 0) { fusionHint = { name: f.name, ready: true, with: name }; break; }
        if (short === 1 && (owned > 0 || other > 0)) fusionHint ??= { name: f.name, ready: false, with: name };
      }
    }
    const parents = def.kind === 'fusion' && def.needs ? [DB.cards.get(def.needs.cards[0]), DB.cards.get(def.needs.cards[1])] : null;
    const s = scan(def);
    const clash = (s.fire && (heldFreeze || schoolCount(h, 'frost') >= 4)) || (s.freeze && heldFire);
    return {
      index, def, schools, rank, owned, isNew: c.isNew && owned === 0, fusion: c.fusion || def.kind === 'fusion', effect, bonus,
      text: textSegments(def, effect, owned > 0 ? effectRank(def, owned, bonus) : undefined), ability: abilityFacts(def, effect),
      replaces: def.kind === 'skill' && skill && skill.def.id !== def.id ? skill.def.name : null,
      steps, fusionHint, parents: parents && parents[0] && parents[1] ? [parents[0], parents[1]] : null, note: clash ? T.offer.fireFrost : null,
      path: offer.first ? SCHOOL_DEFS[offer.schools[index] ?? def.school] : null,
    };
  });
  const ult = h.build.weapon.ultimate !== undefined ? DB.ultimates.get(h.build.weapon.ultimate) : undefined;
  return { first: offer.first, cards, rerolls: offer.rerollsLeft, freeReroll: offer.freeReroll, ultimate: ult?.name ?? null, skill: skill?.def.name ?? null };
}

/* ───────────────────────── 6. 쓰러짐 ───────────────────────── */

export interface DownView {
  dead: boolean; waiting: number; revive: number; canSeed: boolean; seeds: number; used: boolean;
  /** 첫 판의 무료 부활이 남았다 */ free: boolean;
  /** 이 판에서 쓴 부활이 첫 판의 무료 부활이었다(씨앗은 그대로다) */ usedFree: boolean;
  /** 부활 단추를 못 쓸 때의 까닭. 쓸 수 있으면 null */ off: string | null;
  harvest: number; bandGold: number; kept: number; allies: boolean;
}
/** 기록에 남은 판 수(업적 누적 수 runs, meta.counter와 같은 자리). 실험실 판은 세지 않는다 */
export const runsPlayed = (save: SaveData): number => save.achievements['n.runs'] ?? 0;
/**
 * 첫 판인가. 앱이 판을 만들 때 정한 값(RunConfig 확장 first)을 먼저 보고, 없으면 meta.isFirstRun처럼 남은 판 수로 가린다.
 * 실험실 판은 기록에 남지 않으므로 그 판 뒤에도 첫 판이다. save.records는 실험실 판도 담으므로 쓰지 않는다
 */
export function isFirstRunWorld(world: World, save: SaveData | null): boolean {
  const flag = (world.cfg as { first?: boolean }).first;
  return typeof flag === 'boolean' ? flag : save !== null && runsPlayed(save) === 0;
}
export function downView(world: World, save: SaveData | null): DownView {
  const h = world.hero, allies = world.actors.some((a) => a !== h && a.kind === 'ally' && !isDown(a));
  const first = FIRST_RUN.freeRevive && isFirstRunWorld(world, save);
  const canSeed = (world.phase === 'dead' || world.phase === 'downed') && !world.reviveUsed && world.cfg.reviveTokens > 0;
  const usedFree = first && world.reviveUsed;
  const off = canSeed ? null : usedFree ? T.down.freeUsed : world.reviveUsed ? LABELS.down.seedUsed : LABELS.down.noSeed;
  return {
    dead: world.phase === 'dead', waiting: Math.max(0, h.downLeft), revive: h.reviveProgress, canSeed,
    seeds: world.reviveUsed ? 0 : world.cfg.reviveTokens, used: world.reviveUsed, free: first && !world.reviveUsed, usedFree, off, harvest: world.harvest, bandGold: world.tally.bandGold, kept: world.tally.items, allies,
  };
}

/* ───────────────────────── 7. 결과 ───────────────────────── */

export interface ResultView {
  heading: string; arena: string; rank: string; wave: number; best: boolean; bestBefore: number; nearBest: number | null; time: number; kills: number; damage: number | null; taken: number | null; share: number | null;
  shares: { label: string; pct: number }[]; levelUp: [number, number] | null; weaponUp: [number, number] | null; ultimate: string | null; excluded: boolean; tip: string; cards: CardDef[];
}
export function resultView(s: RunSummary): ResultView {
  const r = s.record, arena = DB.arenas.get(r.arena), ended = r.ended === 'withdraw' || r.ended === 'dead' || r.ended === 'quit' ? r.ended : 'quit';
  const extra = r.extra ?? {};
  // 실험실 판은 기록에 남지 않으므로 최고 기록과 견주지 않는다
  const excluded = (extra.excluded ?? 0) > 0, bestBefore = excluded ? 0 : s.bestBefore, best = !excluded && s.isBest;
  return {
    heading: LABELS.result.heading[ended], arena: arena?.name ?? r.arena, rank: RANK_NAME[clamp(r.rank, 0, 2)], wave: r.wave, best, bestBefore, nearBest: !best && bestBefore > r.wave ? bestBefore - r.wave : null,
    time: r.time, kills: r.kills, damage: extra.damage ?? null, taken: extra.taken ?? null, share: r.party > 1 && extra.heroShare !== undefined ? extra.heroShare : null,
    shares: s.damageByTag.map((d) => ({ label: (DAMAGE_TAG_LABEL as Record<string, string>)[d.tag] ?? d.tag, pct: d.pct })),
    levelUp: s.levelAfter > s.levelBefore ? [s.levelBefore, s.levelAfter] : null, weaponUp: s.weaponAfter > s.weaponBefore ? [s.weaponBefore, s.weaponAfter] : null,
    ultimate: s.ultimateOpened ? (DB.ultimates.get(s.ultimateOpened)?.name ?? null) : null, excluded, tip: josa(s.tip),
    cards: r.cards.map((id) => DB.cards.get(id)).filter((d): d is CardDef => d !== undefined),
  };
}

/** 로비에 와 본 횟수를 세는 저장 칸. app/actions.ts의 VISITS와 같은 이름이다 */
export const LOBBY_VISITS = 'app.visits';
/**
 * 결과 화면의 기본 단추. 첫 판이 끝났거나 아직 로비에 와 보지 않았으면 로비(첫 로비 안내)를 먼저 권하고,
 * 그 밖에는 한 판 더를 기본으로 둔다(FIRST_RUN.suggestWithdraw, docs/09 첫 실행). B09
 */
export function resultPrimary(save: SaveData | null): 'lobby' | 'again' {
  if (!save || !FIRST_RUN.suggestWithdraw) return 'again';
  const visits = save.achievements[LOBBY_VISITS] ?? 0;
  // 판 수는 실험실 판을 세지 않는다(첫 판의 뜻을 meta.isFirstRun과 맞춘다)
  return visits <= 0 || runsPlayed(save) <= 1 ? 'lobby' : 'again';
}

/* ───────────────────────── 8. 다음 구간 ───────────────────────── */

export interface NextBandView { wave: number; band: number; boss: { name: string; title: string; icon: string }; uniques: string[]; sets: string[]; level: number }
export function nextBandView(world: World): NextBandView {
  const arena = getArena(world.cfg.arena), wave = world.wave + 1, band = clamp(Math.ceil(wave / 10), 1, 5);
  const bossWave = Math.ceil(wave / 10) * 10, boss = arenaBoss(arena, bossWave);
  const uniques: string[] = [];
  for (const u of DB.uniques.values()) if (u.arena === arena.id && u.band === band) uniques.push(u.name);
  const sets: string[] = [];
  for (const set of DB.sets.values()) if (set.arena === arena.id) for (const p of set.pieces) if (p.band === band) sets.push(p.name);
  return { wave: bossWave, band, boss: { name: boss.name, title: boss.title, icon: `icon/enemy/${boss.id}` }, uniques, sets, level: areaLevel(arena.baseLevel, world.cfg.rank, wave) };
}
