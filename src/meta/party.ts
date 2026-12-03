// 동료 모집: 누가 언제 오는지, 레벨·무기·장비로 만든 빌드, 카드 성향, 투표 성향, 상황별 말.
import type { ActorBuild, AllySetup, ItemInstance, ItemSlot, Quality, Rng, SaveData, School, WeaponClass } from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { hashString } from '@/core/rng';
import { addStat, clamp } from '@/core/util';
import type { CompanionDef, StyleLines } from '@/data';
import {
  ACTIONS, ALLY_RULES, COMPANIONS, DB, HUMAN_PROXY, LABELS, LEVEL_CAP, LOBBY, POINTS_PER_LEVEL, SCHOOL_STAT, STYLE_LINES, WEAPON_MAX_LEVEL, basesOf, expectedHit, getArena, recommendedLevel, ultimatePool,
} from '@/data';
import { compileSet } from './build';
import { activeLab, createSave } from './save';
import { activeWeapon, weaponBase } from './training';

const BY_NAME: ReadonlyMap<string, CompanionDef> = new Map(COMPANIONS.map((c) => [c.name, c]));
export const companionOf = (name: string): CompanionDef | undefined => BY_NAME.get(name);

/* ── 카드 성향 ── */

const CLASS_SCHOOL: Record<WeaponClass, School> = { sword1h: 'blade', sword2h: 'storm', axe1h: 'splat', axe2h: 'fire', mace1h: 'vine', mace2h: 'frost' };
/** 셋 중 둘은 무기의 손맛을 따르고 나머지는 제 취향이다 */
export function companionSchool(def: Pick<CompanionDef, 'id' | 'weapon'>): School {
  const h = hashString(`school:${def.id}`);
  return h % 3 < 2 ? CLASS_SCHOOL[def.weapon] : SCHOOLS[(h >>> 8) % SCHOOLS.length];
}

/* ── 빌드 ── */

const GEAR: readonly { key: 'helm' | 'armor' | 'gloves' | 'belt' | 'boots'; slot: ItemSlot }[] = [
  { key: 'helm', slot: 'helm' }, { key: 'armor', slot: 'armor' }, { key: 'gloves', slot: 'gloves' }, { key: 'belt', slot: 'belt' }, { key: 'boots', slot: 'boots' },
];
/** 활력에 쓰는 몫과 무기 피해의 폭 */
const VITALITY_SHARE = 0.35;
const SPREAD = 0.2;

const bestBase = (slot: ItemSlot, level: number, cls?: WeaponClass) => {
  let best = basesOf(slot, cls)[0];
  for (const b of basesOf(slot, cls)) if (b.reqLevel <= level && b.qlvl >= best.qlvl) best = b;
  return best;
};
/** 옵션 없는 장비. 동료의 세기는 ALLY_RULES가 정하므로 암시 옵션도 0으로 둔다 */
function plain(slot: ItemSlot, level: number, uid: string, cls?: WeaponClass): ItemInstance {
  const base = bestBase(slot, level, cls);
  const item: ItemInstance = { uid, base: base.code, quality: 'normal', ilvl: base.qlvl, affixes: [], implicit: (base.implicit ?? []).map(() => 0), sockets: 0, socketed: [], level: 1, xp: 0 };
  if (base.dmg) item.dmg = [base.dmg[0], base.dmg[1]];
  if (base.armor) item.armor = Math.round((base.armor[0] + base.armor[1]) / 2);
  if (base.block !== undefined) item.block = base.block;
  return item;
}
const gearQuality = (level: number): Quality => (level < 6 ? 'normal' : level < 16 ? 'magic' : 'rare');

export interface RecruitOptions { /** 실험실의 사람 넷 대역 */ humanProxy?: boolean }
export function companionBuild(rng: Rng, def: CompanionDef, level: number, opts: RecruitOptions = {}): ActorBuild {
  const power = opts.humanProxy ? HUMAN_PROXY.power : ALLY_RULES.power[def.style];
  const life = opts.humanProxy ? HUMAN_PROXY.life : ALLY_RULES.life[def.style];
  const cls = def.weapon;
  // 영웅과 같은 조립을 거쳐 생명력·방어·막기의 기준을 맞춘다
  const dummy = createSave(0, def.name, def.look);
  dummy.level = level;
  dummy.activeSet = 0;
  dummy.attributes = { strength: 0, dexterity: 0, vitality: Math.round((level - 1) * POINTS_PER_LEVEL * VITALITY_SHARE), spirit: 0 };
  const weapon = plain('weapon', level, `ally:${def.id}`, cls);
  const pool = ultimatePool(cls, 'rare');
  weapon.ultimate = rng.weighted(pool, (u) => u.weight).id;
  const avg = expectedHit(level) * power * ACTIONS.damage.assumedBaseMul[cls];
  weapon.dmg = [Math.max(0.5, avg * (1 - SPREAD)), Math.max(1, avg * (1 + SPREAD))];
  dummy.equip = { weapon1: weapon };
  for (const g of GEAR) dummy.equip[g.key] = plain(g.slot, level, `ally:${def.id}:${g.key}`);
  if (DB.weaponClasses[cls].hands === 1) dummy.equip.shield1 = plain('shield', level, `ally:${def.id}:shield`);
  const build = compileSet(dummy, 0);
  if (!build) throw new Error(`동료 빌드를 만들 수 없습니다: ${def.id}`);

  addStat(build.sheet, 'lifePct', 'inc', life - 1);
  addStat(build.sheet, 'resAll', 'flat', Math.min(0.3, level * 0.006));
  // 카드 성향: 시뮬레이션이 동료의 카드를 고를 때 가장 높은 계열을 주 방향으로 읽는다
  addStat(build.sheet, SCHOOL_STAT[companionSchool(def)], 'flat', 1);
  const quality = gearQuality(level);
  const max = WEAPON_MAX_LEVEL[quality];
  // 레벨이 낮은 동료는 아직 궁극을 열지 못했다. 무기 레벨 피해가 얹히면 정한 세기를 넘으므로 레벨은 1로 둔다
  const grown = Math.round(level * 0.8 + rng.range(0, 3)) >= max;
  return { ...build, weapon: { ...build.weapon, quality, level: 1, maxLevel: max, ultimateOpen: grown } };
}

/* ── 누가 오는가 ── */

const MET_SEQ = 'met.seq';
/** 함께 떠난 동료를 적는다. 최근에 만난 사람은 덜 온다 */
export function noteMet(save: SaveData, names: readonly string[]): void {
  for (const name of names) {
    const def = BY_NAME.get(name);
    if (!def) continue;
    const seq = (save.achievements[MET_SEQ] ?? 0) + 1;
    save.achievements[MET_SEQ] = seq;
    save.achievements[`met.${def.id}`] = seq;
  }
}
function recentlyMet(save: SaveData): Set<string> {
  const seen = COMPANIONS.map((c) => ({ id: c.id, seq: save.achievements[`met.${c.id}`] ?? 0 })).filter((c) => c.seq > 0);
  seen.sort((a, b) => b.seq - a.seq);
  return new Set(seen.slice(0, ALLY_RULES.recentAvoid).map((c) => c.id));
}
export const allyLevel = (rng: Rng, heroLevel: number): number => clamp(heroLevel + rng.int(ALLY_RULES.levelOffset[0], ALLY_RULES.levelOffset[1]), 1, LEVEL_CAP);

export function pickCompanions(rng: Rng, save: SaveData, count: number): CompanionDef[] {
  const recent = recentlyMet(save);
  const used = new Map<WeaponClass, number>();
  const mine = weaponBase(activeWeapon(save))?.weaponClass;
  if (mine) used.set(mine, 1);
  const left = [...COMPANIONS];
  const out: CompanionDef[] = [];
  const want = clamp(Math.floor(count), 0, LOBBY.queue.maxParty - 1);
  while (out.length < want) {
    const open = left.filter((c) => (used.get(c.weapon) ?? 0) < ALLY_RULES.maxSameWeapon);
    if (open.length === 0) break;
    const c = rng.weighted(open, (d) => (recent.has(d.id) ? 0.12 : 1));
    out.push(c);
    used.set(c.weapon, (used.get(c.weapon) ?? 0) + 1);
    left.splice(left.indexOf(c), 1);
  }
  return out;
}
export function companionSetup(rng: Rng, def: CompanionDef, heroLevel: number, opts: RecruitOptions = {}): AllySetup {
  const level = allyLevel(rng, heroLevel);
  return { name: def.name, look: { ...def.look }, build: companionBuild(rng, def, level, opts), style: def.style, level };
}
/** 실험실에서 동료를 껐으면 아무도 오지 않는다 */
export function recruitParty(rng: Rng, save: SaveData, count: number, opts: RecruitOptions = {}): AllySetup[] {
  if (!activeLab(save.settings).allies) return [];
  return pickCompanions(rng, save, count).map((c) => companionSetup(rng, c, save.level, opts));
}

/* ── 투표 ── */

/** 후보는 투표할 수 있는(열린) 전장만 넘긴다 */
export function companionVote(rng: Rng, save: SaveData, def: CompanionDef, level: number, candidates: readonly string[], heroVote: string | null): string | null {
  if (candidates.length === 0) return null;
  if (candidates.includes(def.love) && rng.chance(0.5)) return def.love;
  const bestBy = (score: (id: string) => number): string => {
    let top: string[] = [];
    let best = -Infinity;
    for (const id of candidates) {
      const s = score(id);
      if (s > best) {
        best = s;
        top = [id];
      } else if (s === best) top.push(id);
    }
    return top.length === 1 ? top[0] : rng.pick(top);
  };
  const match = (): string => bestBy((id) => -Math.abs(recommendedLevel(getArena(id).baseLevel, 0, 1) - level));
  switch (def.vote) {
    case 'deep':
      return bestBy((id) => getArena(id).baseLevel);
    case 'fresh':
      return bestBy((id) => -(save.arenas[id]?.plays ?? 0));
    case 'lead':
      return heroVote !== null && candidates.includes(heroVote) ? heroVote : match();
    case 'whim':
      return rng.pick(candidates);
    case 'match':
      return match();
  }
}

/* ── 모집 시간표 ── */

export interface QueueGuest { def: CompanionDef; ally: AllySetup; /** 모집 시작 뒤 초 */ joinAt: number; voteAt: number; joinLine: string }
/** 빈자리마다 정해진 확률로 온다. 모집 시간 안에 오지 못하는 사람은 빠진다 */
export function planQueue(rng: Rng, save: SaveData, seconds: number, opts: RecruitOptions = {}): QueueGuest[] {
  if (!activeLab(save.settings).allies) return [];
  const q = LOBBY.queue;
  const seats: number[] = [];
  for (let i = 0; i < q.maxParty - 1; i++) {
    const at = rng.range(q.allyJoin[0], q.allyJoin[1]);
    if ((opts.humanProxy || rng.chance(q.allyChance)) && at < seconds) seats.push(at);
    else if (opts.humanProxy) seats.push(Math.max(0.5, seconds * 0.5));
  }
  seats.sort((a, b) => a - b);
  return pickCompanions(rng, save, seats.length).map((def, i) => ({
    def, ally: companionSetup(rng, def, save.level, opts), joinAt: seats[i], voteAt: Math.min(seats[i] + rng.range(q.voteSec[0], q.voteSec[1]), Math.max(seats[i], seconds - 0.2)), joinLine: companionLine(rng, def.style, 'join'),
  }));
}

/* ── 말 ── */

type LineKey = Exclude<keyof StyleLines, 'name' | 'blurb'>;
export function companionLine(rng: Rng, style: AllySetup['style'], key: LineKey, values: { arena?: string; boss?: string; hero?: string } = {}): string {
  return rng.pick(STYLE_LINES[style][key]).replace('{arena}', values.arena ?? '').replace('{boss}', values.boss ?? '').replace('{hero}', values.hero ?? '');
}
/** 자기소개. 모집 창과 로비 말풍선 */
export const companionIntro = (def: CompanionDef): string => `${STYLE_LINES[def.style].name} · ${DB.weaponClasses[def.weapon].name} · ${DB.schools[companionSchool(def)].name}. ${def.motto}`;
export const partyText = (count: number): string => (count <= 1 ? LABELS.portal.solo : LABELS.portal.party.replace('{n}', String(count)));
