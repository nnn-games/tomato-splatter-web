// 저장: 새 캐릭터, 기본 설정, 직렬화, 이관, 깨진 저장의 복구. 어떤 입력에도 예외를 던지지 않는다.
import type {
  EquipSlot, ItemBase, ItemInstance, LabFlags, Look, Quality, RollMod, RunRecord, SaveData, School, Settings, WeaponClass,
} from '@/core/contracts';
import { EQUIP_SLOTS, QUALITIES, SCHOOLS } from '@/core/contracts';
import { createRng, hashString } from '@/core/rng';
import { clamp } from '@/core/util';
import {
  ACHIEVEMENTS, COUNTERS, DB, ECONOMY, LABELS, LEVEL_CAP, POINTS_PER_LEVEL, SAVE_LIMITS, START, TUTORIAL, WEAPON_CLASS_DEFS, WEAPON_MAX_LEVEL, baseAtGrade, ripeArmor, ripeWeapon, sellPrice, ultimatePool, weaponXpToNext, xpToNext,
} from '@/data';
import { noteItem } from './codex';
import { createPlain, itemSlot, rollStep } from './items';

export const SAVE_VERSION = 1;
const NAME_MAX = 8;
/** 아이템 레벨의 상한. 캐릭터 만렙 + 자격 2보다 넉넉하다 */
const ILVL_MAX = 99;
const STACK_MAX = 9999;
/** 판 기록 하나에 남기는 카드 수. 아주 긴 판이 저장을 키우지 않게 앞에서부터 이만큼(약 175웨이브) */
export const RECORD_CARDS_MAX = 100;
/** 복구 칸에 남기는 원본 수(새것부터)와 한 원본의 글자 수 상한. 저장이 끝없이 커지지 않게 한다 */
export const RECOVERY_MAX = 60;
const RECOVERY_TEXT_MAX = 16_000;
/** 정산 묶음 상한. 판이 끝날 때 가방에 들어가는 것은 groundMax까지라 넉넉하다 */
export const PENDING_MAX = 200;

/* ───────────────────────── 1. 기본값 ───────────────────────── */

export const DEFAULT_LAB: Readonly<LabFlags> = {
  cards: true, ultimates: true, weaponLevels: true, loot: true, arenaRules: true, allies: true, evade: true, hitRoll: false, juice: true, trainingCap: 0.8, timeScale: 1, god: false, inputLag: 0, dirAim: false,
};
const DEFAULT_SETTINGS: Readonly<Omit<Settings, 'keys' | 'labFlags'>> = {
  master: 0.8, music: 0.6, sfx: 0.8, shake: 1, flash: 1, damageNumbers: true, juiceAmount: 1, hitstop: true, uiScale: 1, showTutorial: true, autoPickup: 'all', touch: 'auto', lab: false, fullscreen: false, holdToAttack: true,
};
export const defaultLab = (): LabFlags => ({ ...DEFAULT_LAB });
export const defaultSettings = (): Settings => ({ ...DEFAULT_SETTINGS, keys: {}, labFlags: defaultLab() });
/** 지금 듣는 실험실 값. 실험실을 끄면 기본값이다 */
export const activeLab = (settings: Settings): LabFlags => (settings.lab ? { ...settings.labFlags } : defaultLab());

/** 글자 수 1~8. 줄바꿈·제어 문자는 지운다. 쓸 수 없으면 null */
export function cleanName(name: unknown): string | null {
  if (typeof name !== 'string') return null;
  const text = [...name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
  return text.length > 0 ? text : null;
}
const cleanLook = (look: Look): Look => {
  const v = (n: number): number => (Number.isFinite(n) ? clamp(Math.floor(n), 0, 255) : 0);
  return { skin: v(look.skin), hair: v(look.hair), hairColor: v(look.hairColor), top: v(look.top), bottom: v(look.bottom) };
};

/* ───────────────────────── 2. 새 저장 ───────────────────────── */

/** 장비 이름표 하나. 저장이 세는 번호라 겹치지 않는다(깨진 번호표는 parseSave가 앞으로 옮긴다) */
export function nextUid(save: SaveData): string {
  save.uidSeq += 1;
  return `i${save.uidSeq.toString(36)}`;
}

/** 시작 꾸러미. 고른 무기 유형을 첫 벌에 쥐여 주고, 두 번째 벌은 다른 유형으로 둔다 */
export function startKit(weapon?: WeaponClass): StartKitItem[] {
  const kit = START.equip.map((k) => ({ ...k }));
  if (!weapon || !DB.bases.has(`${weapon}_1_1`)) return kit;
  const first = kit.find((k) => k.slot === 'weapon1');
  const second = kit.find((k) => k.slot === 'weapon2');
  const startFirst = first?.base;
  if (first) first.base = `${weapon}_1_1`;
  if (second && DB.bases.get(second.base)?.weaponClass === weapon && startFirst) second.base = startFirst;
  return WEAPON_CLASS_DEFS[weapon].hands === 2 ? kit.filter((k) => k.slot !== 'shield1') : kit;
}
type StartKitItem = (typeof START.equip)[number];

export function createSave(now: number, name: string, look: Look, weapon?: WeaponClass): SaveData {
  const clean = cleanName(name) ?? LABELS.create.namePool[0];
  const at = Number.isFinite(now) ? Math.max(0, now) : 0;
  const save: SaveData = {
    version: SAVE_VERSION, created: at, updated: at, name: clean, look: cleanLook(look), level: 1, xp: 0, points: 0, attributes: { ...START.attributes },
    gold: START.gold, equip: {}, activeSet: START.activeSet, bag: [], stash: [], runes: {}, gems: {}, potions: { ...START.potions }, belt: [...START.belt],
    arenas: {}, codex: { enemies: {}, cards: {}, uniques: [], sets: [], runewords: [], ultimates: [], completed: [] },
    training: { active: false, dummy: 0, since: at, carried: 0 }, reviveTokens: START.seeds, lastDaily: '', tutorial: {}, achievements: {}, settings: defaultSettings(), records: [], uidSeq: 0, lastRunEnd: null, lastSchools: [], luck: {},
  };
  const rng = createRng(hashString(`${clean}:${at}`));
  for (const kit of startKit(weapon)) {
    // 처음 손에 쥔 것에는 소켓이 없다. 룬워드 재료는 두 번째 상자가 준다
    save.equip[kit.slot] = createPlain(rng, kit.base, kit.quality === 'magic' || kit.quality === 'rare' ? kit.quality : 'normal', 1, nextUid(save));
  }
  return save;
}

/* ───────────────────────── 3. 쓰기 ───────────────────────── */

export function serializeSave(save: SaveData): string {
  const records = save.records.length > SAVE_LIMITS.records ? save.records.slice(-SAVE_LIMITS.records) : save.records;
  const completed = save.codex.completed.length > SAVE_LIMITS.completed ? save.codex.completed.slice(-SAVE_LIMITS.completed) : save.codex.completed;
  return JSON.stringify({ ...save, version: SAVE_VERSION, records, codex: { ...save.codex, completed } });
}

/* ───────────────────────── 4. 이관 ───────────────────────── */

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (o: Raw, k: string): unknown => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const BAD_KEY = /^(__proto__|constructor|prototype)$/;

/** 버전 n의 저장을 n+1로 바꾼다 */
const MIGRATIONS: readonly ((raw: Raw) => void)[] = [
  // 0 → 1: 번호가 없던 시험 저장. 전장 기록이 숫자 하나였고 판 기록에 시작 웨이브가 없었다
  (raw) => {
    const arenas = own(raw, 'arenas');
    if (isObj(arenas)) {
      for (const key of Object.keys(arenas)) {
        const a = arenas[key];
        if (typeof a === 'number') arenas[key] = { best: [a, 0, 0], clears: 0, unlockedRank: 0, plays: 0 };
        else if (isObj(a) && typeof a.best === 'number') a.best = [a.best, 0, 0];
      }
    }
    const records = own(raw, 'records');
    if (Array.isArray(records)) for (const r of records) if (isObj(r) && r.startWave === undefined) r.startWave = 1;
    if (raw.lastSchools === undefined) raw.lastSchools = [];
    if (raw.luck === undefined) raw.luck = {};
  },
];

/* ───────────────────────── 5. 복구 ───────────────────────── */

/** 고친 곳을 모은다. 같은 문구는 한 번만 */
class Repair {
  readonly notes: string[] = [];
  readonly quarantined: unknown[] = [];
  note(text: string): void {
    if (!this.notes.includes(text) && this.notes.length < 200) this.notes.push(text);
  }
  num(v: unknown, fallback: number, lo: number, hi: number, label: string): number {
    if (typeof v !== 'number' || !Number.isFinite(v)) {
      this.note(`${label} 값이 없어 기본값을 썼습니다`);
      return fallback;
    }
    const c = clamp(v, lo, hi);
    if (c !== v) this.note(`${label} 값을 범위 안으로 옮겼습니다`);
    return c;
  }
  int(v: unknown, fallback: number, lo: number, hi: number, label: string): number {
    const n = this.num(v, fallback, lo, hi, label);
    const f = Math.floor(n);
    if (f !== n) this.note(`${label} 값을 정수로 고쳤습니다`);
    return f;
  }
  bool(v: unknown, fallback: boolean, label: string): boolean {
    if (typeof v === 'boolean') return v;
    this.note(`${label} 값이 없어 기본값을 썼습니다`);
    return fallback;
  }
  pick<T extends string>(v: unknown, list: readonly T[], fallback: T, label: string): T {
    if (typeof v === 'string' && (list as readonly string[]).includes(v)) return v as T;
    this.note(`${label} 값이 없어 기본값을 썼습니다`);
    return fallback;
  }
  obj(v: unknown, label: string): Raw {
    if (isObj(v)) return v;
    this.note(`${label} 묶음이 없어 비웠습니다`);
    return {};
  }
  list(v: unknown, label: string): readonly unknown[] {
    if (Array.isArray(v)) return v;
    this.note(`${label} 목록이 없어 비웠습니다`);
    return [];
  }
  /** 아는 열쇠만 남기고 0 이상의 정수로 */
  counts(v: unknown, known: (id: string) => boolean, max: number, label: string): Record<string, number> {
    const src = this.obj(v, label);
    const out: Record<string, number> = {};
    for (const key of Object.keys(src)) {
      if (BAD_KEY.test(key) || !known(key)) {
        this.note(`${label}에서 알 수 없는 항목을 뺐습니다`);
        continue;
      }
      out[key] = this.int(src[key], 0, 0, max, label);
    }
    return out;
  }
  ids(v: unknown, known: (id: string) => boolean, label: string): string[] {
    const out: string[] = [];
    for (const id of this.list(v, label)) {
      if (typeof id === 'string' && known(id) && !out.includes(id)) out.push(id);
      else this.note(`${label}에서 알 수 없는 항목을 뺐습니다`);
    }
    return out;
  }
}

const EPS = 1e-6;
/** 굴림 하나의 가운데 값. 데이터가 바뀌어 줄 수가 모자랄 때 채운다 */
const midRoll = (m: RollMod): number => {
  const step = rollStep(m);
  return Math.min(m.max, Number((m.min + Math.floor((m.max - m.min) / step / 2 + EPS) * step).toFixed(6)));
};
function cleanRolls(v: unknown, mods: readonly RollMod[], fix: Repair, label: string): number[] {
  const src = Array.isArray(v) ? v : [];
  if (!Array.isArray(v) || src.length !== mods.length) fix.note(`${label}의 굴림 수를 맞췄습니다`);
  return mods.map((m, i) => {
    const n = src[i] as unknown;
    if (typeof n !== 'number' || !Number.isFinite(n)) {
      fix.note(`${label}의 굴림을 고쳤습니다`);
      return midRoll(m);
    }
    if (n < m.min - EPS || n > m.max + EPS) {
      fix.note(`${label}의 굴림을 범위 안으로 옮겼습니다`);
      return clamp(n, m.min, m.max);
    }
    return n;
  });
}

const SPECIAL_LABEL: Partial<Record<Quality, string>> = { unique: '전장 고유', set: '전장 세트', runeword: '룬워드' };
/** 굴림 정의. 모르는 고유·세트·룬워드면 null */
function specialMods(quality: Quality, raw: Raw): { mods: readonly RollMod[]; keys: Pick<ItemInstance, 'unique' | 'set' | 'setPiece' | 'runeword'> } | null {
  if (quality === 'unique') {
    const def = DB.uniques.get(String(raw.unique));
    return def ? { mods: def.mods, keys: { unique: def.id } } : null;
  }
  if (quality === 'set') {
    const ref = DB.setPieces.get(String(raw.setPiece));
    return ref ? { mods: ref.piece.mods, keys: { set: ref.set.id, setPiece: ref.piece.id } } : null;
  }
  const def = DB.runewords.get(String(raw.runeword));
  return def ? { mods: def.mods, keys: { runeword: def.id } } : null;
}

/** 장비 하나를 검사한다. 되살릴 수 없으면 격리하고 null */
function cleanItem(v: unknown, fix: Repair, where: string): ItemInstance | null {
  const quarantine = (why: string): null => {
    fix.note(`${where}의 ${why} 장비를 격리했습니다`);
    if (fix.quarantined.length < 400) fix.quarantined.push(v);
    return null;
  };
  if (!isObj(v)) return quarantine('읽을 수 없는');
  const base: ItemBase | undefined = typeof v.base === 'string' ? DB.bases.get(v.base) : undefined;
  if (!base) return quarantine('알 수 없는');
  if (typeof v.quality !== 'string' || !(QUALITIES as readonly string[]).includes(v.quality)) return quarantine('품질이 잘못된');
  const quality = v.quality as Quality;
  const label = `${where}의 ${base.name}`;

  const item: ItemInstance = {
    uid: typeof v.uid === 'string' && v.uid.length > 0 && v.uid.length <= 64 ? v.uid : '', base: base.code, quality, ilvl: fix.int(v.ilvl, base.qlvl, 1, ILVL_MAX, label),
    affixes: [], implicit: cleanRolls(v.implicit, base.implicit ?? [], fix, label), sockets: 0, socketed: [], level: 1, xp: 0,
  };

  if (SPECIAL_LABEL[quality] !== undefined) {
    const special = specialMods(quality, v);
    if (!special) return quarantine(`${SPECIAL_LABEL[quality]} 정보가 없는`);
    // 같은 계통의 다른 급은 정상이다(완숙·과숙 전장). 계통이 다르면 다른 물건이다
    const wantBase = quality === 'unique' ? DB.uniques.get(special.keys.unique as string)?.base : quality === 'set' ? DB.setPieces.get(special.keys.setPiece as string)?.piece.base : undefined;
    if (wantBase !== undefined && baseAtGrade(wantBase, base.grade).line !== base.line) return quarantine('베이스가 다른');
    if (quality === 'runeword' && !(base.weaponClass && DB.runewords.get(special.keys.runeword as string)?.classes.includes(base.weaponClass))) return quarantine('룬워드가 맞지 않는');
    Object.assign(item, special.keys);
    item.rolls = cleanRolls(v.rolls, special.mods, fix, label);
  }

  const seen = new Set<string>();
  for (const a of fix.list(v.affixes, `${label} 옵션`)) {
    const def = isObj(a) && typeof a.id === 'string' ? DB.affixes.get(a.id) : undefined;
    if (!def || seen.has(def.id) || seen.size >= 6) {
      fix.note(`${label}에서 잘못된 옵션을 뺐습니다`);
      continue;
    }
    seen.add(def.id);
    item.affixes.push({ id: def.id, rolls: cleanRolls((a as Raw).rolls, def.mods, fix, label) });
  }
  if (typeof v.rareName === 'string' && v.rareName.length <= 40) item.rareName = v.rareName;

  if (base.dmg) {
    const ripe = ripeWeapon(base.qlvl, item.ilvl);
    const cap = Math.ceil(base.dmg[1] * ripe * 1.3) + 2;
    const d = v.dmg;
    if (Array.isArray(d) && d.length === 2 && d.every((n) => typeof n === 'number' && Number.isFinite(n)) && d[0] > 0 && d[1] >= d[0] && d[1] <= cap) item.dmg = [d[0] as number, d[1] as number];
    else {
      fix.note(`${label}의 피해를 다시 계산했습니다`);
      item.dmg = [Math.max(1, Math.round(base.dmg[0] * ripe)), Math.max(2, Math.round(base.dmg[1] * ripe))];
    }
  }
  if (base.armor) {
    const ripe = ripeArmor(base.qlvl, item.ilvl);
    const ok = typeof v.armor === 'number' && Number.isFinite(v.armor) && v.armor >= 0 && v.armor <= Math.ceil(base.armor[1] * ripe * 1.3) + 2;
    if (!ok) fix.note(`${label}의 방어도를 다시 계산했습니다`);
    item.armor = ok ? (v.armor as number) : Math.round(((base.armor[0] + base.armor[1]) / 2) * ripe);
  }
  if (base.block !== undefined) {
    const ok = typeof v.block === 'number' && Number.isFinite(v.block) && v.block >= 0 && v.block <= 0.5;
    if (!ok) fix.note(`${label}의 막기를 다시 계산했습니다`);
    item.block = ok ? (v.block as number) : base.block;
  }

  item.sockets = fix.int(v.sockets, 0, 0, Math.max(base.sockets, item.runeword ? (DB.runewords.get(item.runeword)?.runes.length ?? 0) : 0), `${label} 소켓`);
  for (const s of fix.list(v.socketed, `${label} 소켓`)) {
    if (typeof s === 'string' && (DB.runes.has(s) || DB.gems.has(s)) && item.socketed.length < item.sockets) item.socketed.push(s);
    else fix.note(`${label}에서 잘못 박힌 것을 뺐습니다`);
  }

  if (base.weaponClass) {
    const cls = base.weaponClass;
    const ult = typeof v.ultimate === 'string' ? DB.ultimates.get(v.ultimate) : undefined;
    if (ult && ult.classes.includes(cls)) item.ultimate = ult.id;
    else {
      const fixed = item.runeword ? DB.runewords.get(item.runeword)?.ultimate : item.unique ? DB.uniques.get(item.unique)?.ultimate : undefined;
      const pool = ultimatePool(cls, quality === 'normal' || quality === 'magic' ? quality : 'rare');
      item.ultimate = fixed ?? pool[hashString(`${item.uid}:${base.code}`) % Math.max(1, pool.length)]?.id;
      fix.note(`${label}의 궁극을 다시 붙였습니다`);
    }
    item.level = fix.int(v.level, 1, 1, WEAPON_MAX_LEVEL[quality], `${label} 레벨`);
    const need = item.level >= WEAPON_MAX_LEVEL[quality] ? 0 : weaponXpToNext(item.level, base.qlvl);
    item.xp = fix.num(v.xp, 0, 0, need, `${label} 경험치`);
  } else {
    item.level = fix.int(v.level, 1, 0, 25, `${label} 레벨`);
    item.xp = fix.num(v.xp, 0, 0, 1e9, `${label} 경험치`);
  }
  if (v.locked === true) item.locked = true;
  if (typeof v.isNew === 'boolean') item.isNew = v.isNew;
  return item;
}

function cleanSettings(v: unknown, fix: Repair): Settings {
  const r = fix.obj(v, '설정');
  const d = DEFAULT_SETTINGS;
  const vol = (k: 'master' | 'music' | 'sfx' | 'shake' | 'flash'): number => fix.num(r[k], d[k], 0, 1, '설정');
  const keys: Record<string, string> = {};
  const rawKeys = fix.obj(r.keys, '키');
  for (const k of Object.keys(rawKeys).slice(0, 80)) {
    const code = rawKeys[k];
    if (!BAD_KEY.test(k) && k.length <= 32 && typeof code === 'string' && code.length <= 32) keys[k] = code;
    else fix.note('키 설정에서 잘못된 항목을 뺐습니다');
  }
  const l = fix.obj(r.labFlags, '실험실');
  const on = (k: keyof LabFlags & ('cards' | 'ultimates' | 'weaponLevels' | 'loot' | 'arenaRules' | 'allies' | 'evade' | 'hitRoll' | 'juice' | 'god' | 'dirAim')): boolean => fix.bool(l[k], DEFAULT_LAB[k], '실험실');
  const labFlags: LabFlags = {
    cards: on('cards'), ultimates: on('ultimates'), weaponLevels: on('weaponLevels'), loot: on('loot'), arenaRules: on('arenaRules'), allies: on('allies'), evade: on('evade'), hitRoll: on('hitRoll'), juice: on('juice'),
    trainingCap: fix.num(l.trainingCap, DEFAULT_LAB.trainingCap, 0, 1, '실험실'), timeScale: fix.num(l.timeScale, 1, 0.25, 3, '실험실'), god: on('god'), inputLag: fix.num(l.inputLag, 0, 0, 1, '실험실'), dirAim: on('dirAim'),
  };
  return {
    master: vol('master'), music: vol('music'), sfx: vol('sfx'), shake: vol('shake'), flash: vol('flash'), damageNumbers: fix.bool(r.damageNumbers, d.damageNumbers, '설정'), juiceAmount: fix.num(r.juiceAmount, d.juiceAmount, 0, 2, '설정'),
    hitstop: fix.bool(r.hitstop, d.hitstop, '설정'), uiScale: fix.num(r.uiScale, d.uiScale, 0.5, 2, '설정'), showTutorial: fix.bool(r.showTutorial, d.showTutorial, '설정'), autoPickup: fix.pick(r.autoPickup, ['all', 'magic', 'rare'], d.autoPickup, '설정'),
    touch: fix.pick(r.touch, ['auto', 'on', 'off'], d.touch, '설정'), keys, lab: fix.bool(r.lab, d.lab, '설정'), labFlags, fullscreen: fix.bool(r.fullscreen, d.fullscreen, '설정'), holdToAttack: fix.bool(r.holdToAttack, d.holdToAttack, '설정'),
  };
}

function cleanRecord(v: unknown, fix: Repair): RunRecord | null {
  if (!isObj(v) || typeof v.arena !== 'string' || !DB.arenas.has(v.arena)) {
    fix.note('읽을 수 없는 판 기록을 뺐습니다');
    return null;
  }
  const L = '판 기록';
  const rec: RunRecord = {
    at: fix.num(v.at, 0, 0, 1e15, L), arena: v.arena, rank: fix.int(v.rank, 0, 0, 2, L), wave: fix.int(v.wave, 1, 0, 9999, L), time: fix.num(v.time, 0, 0, 1e7, L), kills: fix.int(v.kills, 0, 0, 1e9, L), party: fix.int(v.party, 1, 1, 4, L),
    weapon: typeof v.weapon === 'string' ? v.weapon.slice(0, 60) : '', school: typeof v.school === 'string' && (SCHOOLS as readonly string[]).includes(v.school) ? (v.school as School) : null,
    cards: Array.isArray(v.cards) ? v.cards.filter((c): c is string => typeof c === 'string' && DB.cards.has(c)).slice(0, RECORD_CARDS_MAX) : [], ended: typeof v.ended === 'string' ? v.ended.slice(0, 20) : 'quit',
    gapSeconds: typeof v.gapSeconds === 'number' && Number.isFinite(v.gapSeconds) ? Math.max(0, v.gapSeconds) : null, reviveWanted: v.reviveWanted === true, swaps: fix.int(v.swaps, 0, 0, 1e6, L), startWave: fix.int(v.startWave, 1, 1, 999, L),
  };
  if (typeof v.rating === 'number' && Number.isFinite(v.rating)) rec.rating = clamp(Math.round(v.rating), 1, 5);
  if (isObj(v.extra)) {
    const extra: Record<string, number> = {};
    for (const k of Object.keys(v.extra).slice(0, 60)) {
      const n = v.extra[k];
      if (!BAD_KEY.test(k) && k.length <= 32 && typeof n === 'number' && Number.isFinite(n)) extra[k] = n;
    }
    rec.extra = extra;
  }
  return rec;
}

/** 이 저장이 쓰는 업적 열쇠 앞말. 나머지는 다른 묶음이 쓸 수 있어 수로만 남긴다 */
function cleanNumbers(v: unknown, fix: Repair, label: string): Record<string, number> {
  const src = fix.obj(v, label);
  const out: Record<string, number> = {};
  const keys = Object.keys(src);
  if (keys.length > 4000) fix.note(`${label}이(가) 너무 많아 줄였습니다`);
  for (const k of keys.slice(0, 4000)) {
    const n = src[k];
    if (BAD_KEY.test(k) || k.length > 64 || typeof n !== 'number' || !Number.isFinite(n)) {
      fix.note(`${label}에서 잘못된 값을 뺐습니다`);
      continue;
    }
    if ((k.startsWith('n.') && !(k.slice(2) in COUNTERS)) || (k.startsWith('got.') && !ACHIEVEMENTS.some((a) => a.id === k.slice(4)))) {
      fix.note(`${label}에서 알 수 없는 항목을 뺐습니다`);
      continue;
    }
    out[k] = n < 0 ? 0 : n;
  }
  return out;
}

const WEAPON_SLOT: Partial<Record<EquipSlot, true>> = { weapon1: true, weapon2: true };
const slotOf = (slot: EquipSlot): ItemBase['slot'] => (WEAPON_SLOT[slot] ? 'weapon' : slot === 'shield1' || slot === 'shield2' ? 'shield' : slot === 'ring1' || slot === 'ring2' ? 'ring' : (slot as ItemBase['slot']));

function rebuild(raw: Raw, now: number, fix: Repair): SaveData {
  const name = cleanName(raw.name);
  if (name === null || name !== raw.name) fix.note('이름을 고쳤습니다');
  const rawLook = fix.obj(raw.look, '외형');
  const lk = (k: keyof Look): number => fix.int(rawLook[k], 0, 0, 255, '외형');
  const level = fix.int(raw.level, 1, 1, LEVEL_CAP, '레벨');
  const arenas: SaveData['arenas'] = {};
  const rawArenas = fix.obj(raw.arenas, '전장 기록');
  for (const id of Object.keys(rawArenas)) {
    const a = rawArenas[id];
    if (!DB.arenas.has(id) || !isObj(a)) {
      fix.note('전장 기록에서 알 수 없는 항목을 뺐습니다');
      continue;
    }
    const best = fix.list(a.best, '전장 기록');
    if (best.length !== 3) fix.note('전장 기록의 등급 수를 맞췄습니다');
    arenas[id] = {
      best: [0, 1, 2].map((r) => (best[r] === undefined ? 0 : fix.int(best[r], 0, 0, 9999, '전장 기록'))),
      clears: fix.int(a.clears, 0, 0, 1e9, '전장 기록'), unlockedRank: fix.int(a.unlockedRank, 0, 0, 2, '전장 기록'), plays: fix.int(a.plays, 0, 0, 1e9, '전장 기록'),
    };
  }

  const c = fix.obj(raw.codex, '도감');
  const completed: SaveData['codex']['completed'] = [];
  for (const w of fix.list(c.completed, '완성한 무기')) {
    if (isObj(w) && typeof w.name === 'string' && typeof w.base === 'string' && DB.bases.has(w.base) && typeof w.ultimate === 'string' && DB.ultimates.has(w.ultimate)) completed.push({ name: w.name.slice(0, 60), base: w.base, ultimate: w.ultimate, at: fix.num(w.at, 0, 0, 1e15, '완성한 무기') });
    else fix.note('완성한 무기에서 알 수 없는 항목을 뺐습니다');
  }

  const t = fix.obj(raw.training, '훈련');
  const tutorialRaw = fix.obj(raw.tutorial, '안내');
  const tutorial: Record<string, boolean> = {};
  for (const k of Object.keys(tutorialRaw).slice(0, TUTORIAL.length + 100)) if (!BAD_KEY.test(k) && k.length <= 40 && typeof tutorialRaw[k] === 'boolean') tutorial[k] = tutorialRaw[k] as boolean;

  const attr = fix.obj(raw.attributes, '능력치');
  const total = (level - 1) * POINTS_PER_LEVEL;
  const one = (k: keyof SaveData['attributes']): number => fix.int(attr[k], 0, 0, 9999, '능력치');
  let attributes: SaveData['attributes'] = { strength: one('strength'), dexterity: one('dexterity'), vitality: one('vitality'), spirit: one('spirit') };
  let spent = attributes.strength + attributes.dexterity + attributes.vitality + attributes.spirit;
  if (spent > total) {
    fix.note('레벨보다 많은 능력치를 되돌렸습니다');
    attributes = { strength: 0, dexterity: 0, vitality: 0, spirit: 0 };
    spent = 0;
  }
  const points = total - spent;
  if (raw.points !== points) fix.note('남은 능력치 점수를 다시 계산했습니다');

  const belt: (string | null)[] = [];
  const rawBelt = fix.list(raw.belt, '벨트');
  if (rawBelt.length !== ECONOMY.potion.beltSlots) fix.note('벨트 칸 수를 맞췄습니다');
  for (let i = 0; i < ECONOMY.potion.beltSlots; i++) {
    const id = rawBelt[i];
    if (typeof id === 'string' && DB.potions.has(id)) belt.push(id);
    else {
      if (id !== null && id !== undefined) fix.note('벨트에서 알 수 없는 물약을 뺐습니다');
      belt.push(null);
    }
  }

  const records = fix.list(raw.records, '판 기록').slice(-SAVE_LIMITS.records).map((r) => cleanRecord(r, fix)).filter((r): r is RunRecord => r !== null);
  const schools = fix.list(raw.lastSchools, '최근 계열').filter((s): s is School => typeof s === 'string' && (SCHOOLS as readonly string[]).includes(s)).slice(0, 3);
  const lastRunEnd = raw.lastRunEnd === null || raw.lastRunEnd === undefined ? null : fix.num(raw.lastRunEnd, 0, 0, 1e15, '마지막 판');

  const save: SaveData = {
    version: SAVE_VERSION, created: fix.num(raw.created, now, 0, 1e15, '만든 때'), updated: fix.num(raw.updated, now, 0, 1e15, '저장한 때'), name: name ?? LABELS.create.namePool[0],
    look: { skin: lk('skin'), hair: lk('hair'), hairColor: lk('hairColor'), top: lk('top'), bottom: lk('bottom') },
    level, xp: level >= LEVEL_CAP ? 0 : fix.num(raw.xp, 0, 0, xpToNext(level), '경험치'), points, attributes, gold: fix.int(raw.gold, 0, 0, ECONOMY.goldMax, '골드'),
    equip: {}, activeSet: raw.activeSet === 1 ? 1 : 0, bag: [], stash: [], runes: fix.counts(raw.runes, (id) => DB.runes.has(id), STACK_MAX, '룬'), gems: fix.counts(raw.gems, (id) => DB.gems.has(id), STACK_MAX, '보석'),
    potions: fix.counts(raw.potions, (id) => DB.potions.has(id), ECONOMY.potion.carry, '물약'), belt, arenas,
    codex: {
      enemies: fix.counts(c.enemies, (id) => DB.enemies.has(id), 1e9, '토마토 도감'), cards: fix.counts(c.cards, (id) => DB.cards.has(id), 1e9, '카드 도감'), uniques: fix.ids(c.uniques, (id) => DB.uniques.has(id), '고유 도감'),
      sets: fix.ids(c.sets, (id) => DB.setPieces.has(id), '세트 도감'), runewords: fix.ids(c.runewords, (id) => DB.runewords.has(id), '룬워드 도감'), ultimates: fix.ids(c.ultimates, (id) => DB.ultimates.has(id), '궁극 도감'), completed: completed.slice(-SAVE_LIMITS.completed),
    },
    training: { active: t.active === true, dummy: fix.int(t.dummy, 0, 0, 5, '훈련'), since: fix.num(t.since, now, 0, 1e15, '훈련'), carried: fix.num(t.carried, 0, 0, 1e9, '훈련') },
    reviveTokens: fix.int(raw.reviveTokens, 0, 0, 99, '부활 씨앗'), lastDaily: typeof raw.lastDaily === 'string' && raw.lastDaily.length <= 20 ? raw.lastDaily : '', tutorial, achievements: cleanNumbers(raw.achievements, fix, '업적'),
    settings: cleanSettings(raw.settings, fix), records, uidSeq: fix.int(raw.uidSeq, 0, 0, Number.MAX_SAFE_INTEGER - 1, '장비 번호'), lastRunEnd, lastSchools: schools, luck: cleanNumbers(raw.luck, fix, '운 보정'),
  };
  if (raw.activeSet !== 0 && raw.activeSet !== 1) fix.note('든 무기 벌을 고쳤습니다');
  // 판 도중에 꺼졌으면 since가 0이다. 마지막으로 저장한 때부터 쉰 것으로 친다
  if (save.training.active && save.training.since === 0) save.training.since = save.updated;

  for (const [key, target] of [['bag', save.bag], ['stash', save.stash]] as const) {
    const label = key === 'bag' ? '가방' : '보관함';
    for (const v of fix.list(raw[key], label)) {
      const item = cleanItem(v, fix, label);
      if (item) target.push(item);
    }
  }
  const rawEquip = fix.obj(raw.equip, '장비칸');
  for (const key of Object.keys(rawEquip)) {
    const v = rawEquip[key];
    if (v === null || v === undefined) continue;
    const item = cleanItem(v, fix, '장비칸');
    if (!item) continue;
    const slot = (EQUIP_SLOTS as readonly string[]).includes(key) ? (key as EquipSlot) : null;
    if (slot !== null && DB.bases.get(item.base)?.slot === slotOf(slot)) save.equip[slot] = item;
    else {
      fix.note('자리가 맞지 않는 장비를 가방으로 옮겼습니다');
      save.bag.push(item);
    }
  }
  // 양손 무기와 방패는 함께 들 수 없다
  for (const n of [1, 2] as const) {
    const weapon = save.equip[`weapon${n}`];
    const shield = save.equip[`shield${n}`];
    const cls = weapon && DB.bases.get(weapon.base)?.weaponClass;
    if (shield && cls && DB.weaponClasses[cls].hands === 2) {
      fix.note('양손 무기와 함께 낀 방패를 가방으로 옮겼습니다');
      delete save.equip[`shield${n}`];
      save.bag.push(shield);
    }
  }
  settleWornSets(save, fix);
  // 가방에는 정산에서 넘친 것이 잠시 더 들어올 수 있다. 그보다 많으면 보관함 빈자리로
  const limit = ECONOMY.bag + ECONOMY.leftover.groundMax;
  while (save.bag.length > limit && save.stash.length < ECONOMY.stash) {
    fix.note('넘친 장비를 보관함으로 옮겼습니다');
    save.stash.push(save.bag.pop() as ItemInstance);
  }
  settlePending(raw, save, fix, limit);
  reissueUids(save, fix);
  const recovery = cleanRecovery(raw.recovery, fix);
  if (recovery.length > 0) save.recovery = recovery;
  return save;
}

/**
 * 1벌이 비면 2벌을 당기고, 무기 없는 벌의 방패는 가방으로 옮긴다(장비 연산의 settleSets와 같은 모양).
 * 1벌 무기가 격리되면 방패와 2벌만 남는 일을 막는다
 */
function settleWornSets(save: SaveData, fix: Repair): void {
  const e = save.equip;
  if (!e.weapon1 && e.weapon2) {
    fix.note('비어 있는 1벌에 2벌을 옮겼습니다');
    const [s1, w2, s2] = [e.shield1, e.weapon2, e.shield2];
    e.weapon1 = w2;
    delete e.weapon2;
    if (s2) e.shield1 = s2;
    else delete e.shield1;
    if (s1) e.shield2 = s1;
    else delete e.shield2;
  }
  for (const n of [1, 2] as const) {
    const shield = e[`shield${n}`];
    if (!shield || e[`weapon${n}`]) continue;
    fix.note('무기 없는 벌의 방패를 가방으로 옮겼습니다');
    delete e[`shield${n}`];
    save.bag.push(shield);
  }
  if (save.activeSet === 1 && !e.weapon2) save.activeSet = 0;
}

/**
 * 판 도중에 꺼져 정산하지 못한 장비(정산 묶음)를 판이 끝날 때처럼 가방에 넣는다. 고친 것이 아니라 미뤄 둔 정산이라 적지 않는다.
 * 가방의 여유까지 차면 값진 것부터 보관함 빈자리로. 둘 다 차면 값이 낮은 것부터 두고 온다(판의 끝과 같다)
 */
function settlePending(raw: Raw, save: SaveData, fix: Repair, limit: number): void {
  if (raw.pendingLeftover === undefined) return;
  const items: ItemInstance[] = [];
  for (const v of fix.list(raw.pendingLeftover, '정산 묶음').slice(0, PENDING_MAX)) {
    const item = cleanItem(v, fix, '정산 묶음');
    if (item) items.push(item);
  }
  items.sort((a, b) => leftoverWorth(b) - leftoverWorth(a));
  for (const item of items) {
    const to = save.bag.length < limit ? save.bag : save.stash.length < ECONOMY.stash ? save.stash : null;
    if (!to) break;
    to.push(item);
    noteItem(save, item);
  }
}
/** 정산 순서: 박힌 것이 있으면 먼저, 그다음 판매값 */
export const leftoverWorth = (item: ItemInstance): number => sellPrice(item.ilvl, item.quality, itemSlot(item), item.sockets) + (item.socketed.length > 0 ? 1e9 : 0);

/** 복구 칸: 읽은 원본을 그대로 둔다. 장비로 읽을 수 없는 것(묶음이 아닌 값)과 너무 큰 것은 남기지 않는다 */
function keepable(v: unknown): boolean {
  if (!isObj(v)) return false;
  try {
    return JSON.stringify(v).length <= RECOVERY_TEXT_MAX;
  } catch {
    return false;
  }
}
function cleanRecovery(v: unknown, fix: Repair): unknown[] {
  const before = v === undefined ? [] : Array.isArray(v) ? v.filter(keepable) : (fix.note('복구 칸을 읽을 수 없어 비웠습니다'), []);
  if (Array.isArray(v) && before.length !== v.length) fix.note('복구 칸에서 읽을 수 없는 것을 뺐습니다');
  const all = [...before, ...fix.quarantined.filter(keepable)];
  return all.length > RECOVERY_MAX ? all.slice(-RECOVERY_MAX) : all;
}

/** 빈 번호와 겹친 번호를 새로 매긴다. 번호표가 뒤로 갔으면 이미 쓴 번호 다음으로 옮긴다 */
function reissueUids(save: SaveData, fix: Repair): void {
  const seen = new Set<string>();
  const broken: ItemInstance[] = [];
  const visit = (item: ItemInstance): void => {
    const seq = /^i([0-9a-z]{1,9})$/.exec(item.uid);
    if (seq) save.uidSeq = Math.max(save.uidSeq, parseInt(seq[1], 36));
    if (item.uid === '' || seen.has(item.uid)) broken.push(item);
    else seen.add(item.uid);
  };
  for (const slot of EQUIP_SLOTS) {
    const item = save.equip[slot];
    if (item) visit(item);
  }
  save.bag.forEach(visit);
  save.stash.forEach(visit);
  for (const item of broken) {
    fix.note('겹친 장비 번호를 새로 매겼습니다');
    item.uid = nextUid(save);
  }
}

/** 이 게임의 저장으로 볼 수 있는가. 아무 JSON이나 새 캐릭터로 바꾸지 않는다 */
const looksLikeSave = (raw: Raw): boolean => ['level', 'equip', 'bag', 'codex', 'attributes', 'settings'].filter((k) => own(raw, k) !== undefined).length >= 2;

export interface ParsedSave {
  save: SaveData; /** 실제로 고친 곳. 옛 판의 이관·새 판 저장은 넣지 않는다 */ repaired: string[]; /** 이번에 되살리지 못한 장비의 원본(save.recovery에도 남는다) */ quarantined: unknown[];
  /** 옛 판의 저장을 지금 판으로 옮겼다 */ migrated: boolean; /** 이 게임보다 새로운 판의 저장이라 아는 것만 읽었다 */ newer: boolean; /** 읽은 저장의 판 번호 */ fromVersion: number;
}
/** 읽을 수 없으면 null. 읽었으면 언제나 규칙 안의 저장을 준다 */
export function parseSave(text: string, now: number): ParsedSave | null {
  try {
    const raw: unknown = JSON.parse(text);
    if (!isObj(raw) || !looksLikeSave(raw)) return null;
    const fix = new Repair();
    const at = Number.isFinite(now) ? Math.max(0, now) : 0;
    const fromVersion = typeof raw.version === 'number' && Number.isFinite(raw.version) ? Math.max(0, Math.floor(raw.version)) : 0;
    for (let version = fromVersion; version < SAVE_VERSION; version++) MIGRATIONS[version](raw);
    const save = rebuild(raw, at, fix);
    return { save, repaired: fix.notes, quarantined: fix.quarantined, migrated: fromVersion < SAVE_VERSION, newer: fromVersion > SAVE_VERSION, fromVersion };
  } catch {
    return null;
  }
}
