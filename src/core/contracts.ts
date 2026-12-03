// 공용 계약. 데이터 DSL, 시뮬레이션 상태, 저장, 화면 사이의 타입을 정한다.
// 단위: 거리 스터드, 시간 초, 각도는 이름에 Deg가 있으면 도(°), 없으면 라디안. 비율은 0.1 = 10%.

/* ───────────────────────── 1. 기본 ───────────────────────── */

/** 등급별 값. 배열이면 rank-1 번째(넘치면 마지막)를 쓴다. */
export type Num = number | readonly number[];
export type Vec = { x: number; y: number };

export const ELEMENTS = ['physical', 'fire', 'cold', 'lightning', 'poison'] as const;
export type Element = (typeof ELEMENTS)[number];

export const SCHOOLS = ['blade', 'splat', 'fire', 'frost', 'storm', 'vine'] as const;
export type School = (typeof SCHOOLS)[number];

export const WEAPON_CLASSES = ['sword1h', 'sword2h', 'axe1h', 'axe2h', 'mace1h', 'mace2h'] as const;
export type WeaponClass = (typeof WEAPON_CLASSES)[number];

export const STATUSES = [
  'bleed',
  'burn',
  'chill',
  'freeze',
  'shock',
  'poison',
  'stun',
  'weak',
  'mark',
  'root',
  'fear',
] as const;
export type StatusId = (typeof STATUSES)[number];

export const QUALITIES = ['normal', 'magic', 'rare', 'unique', 'set', 'runeword'] as const;
export type Quality = (typeof QUALITIES)[number];

export const EQUIP_SLOTS = [
  'weapon1',
  'shield1',
  'weapon2',
  'shield2',
  'helm',
  'armor',
  'gloves',
  'belt',
  'boots',
  'amulet',
  'ring1',
  'ring2',
] as const;
export type EquipSlot = (typeof EQUIP_SLOTS)[number];
export type ItemSlot = 'weapon' | 'shield' | 'helm' | 'armor' | 'gloves' | 'belt' | 'boots' | 'amulet' | 'ring';

/* ───────────────────────── 2. 능력치 ───────────────────────── */

/** 모든 비율 능력치는 0.1 = 10%. */
export const STAT_IDS = [
  // 기본 능력치
  'strength', 'dexterity', 'vitality', 'spirit',
  // 공격
  'dmgMin', 'dmgMax', 'weaponDmg', 'damage', 'physDmg', 'fireDmg', 'coldDmg', 'lightDmg', 'poisonDmg',
  'addFire', 'addCold', 'addLight', 'addPoison',
  'critChance', 'critDamage', 'attackSpeed', 'cooldown', 'area', 'duration',
  'basicDmg', 'heavyDmg', 'whirlDmg', 'skillDmg', 'ultimateDmg', 'summonDmg', 'statusDmg', 'statusChance',
  'projectiles', 'pierce', 'knockback', 'stunPower', 'vsElite', 'vsBoss', 'vsFull', 'vsLow', 'executeBelow',
  // 생존
  'life', 'lifePct', 'lifeRegen', 'lifeOnHit', 'lifeOnKill', 'leech', 'mana', 'manaPct', 'manaRegen', 'manaOnHit', 'manaOnKill', 'manaCost',
  'armor', 'armorPct', 'block', 'evasion', 'resFire', 'resCold', 'resLight', 'resPoison', 'resAll', 'damageTaken', 'thorns', 'shieldPower', 'healPower',
  // 움직임
  'moveSpeed', 'evadeCooldown', 'evadeCharges', 'evadeDistance',
  // 수확
  'goldFind', 'magicFind', 'xpGain', 'weaponXp', 'pickup', 'harvest', 'cardLuck', 'rerolls', 'runeFind', 'potionPower',
  // 카드 계열 강화(장신구). 값 1 = 그 계열 카드 효과 등급 +1
  'schoolBlade', 'schoolSplat', 'schoolFire', 'schoolFrost', 'schoolStorm', 'schoolVine', 'schoolAll',
] as const;
export type StatId = (typeof STAT_IDS)[number];

/** flat: 더함. inc: 같은 능력치끼리 합산한 뒤 곱. more: 각각 곱. */
export type ModKind = 'flat' | 'inc' | 'more';
export interface Modifier { stat: StatId; kind: ModKind; value: Num }
export interface RollMod { stat: StatId; kind: ModKind; min: number; max: number; /** 굴림 단위. 기본 1(비율은 0.01) */ step?: number }
export interface StatValue { flat: number; inc: number; more: number }
/** 없는 능력치는 { flat: 0, inc: 0, more: 1 } */
export type StatSheet = Partial<Record<StatId, StatValue>>;

/* ───────────────────────── 3. 효과 DSL ───────────────────────── */

export type HitTag = 'basic' | 'heavy' | 'whirl' | 'skill' | 'ultimate' | 'summon' | 'evade' | 'area' | 'projectile' | 'proc';

export interface StatusApply { id: StatusId; chance?: Num; duration?: Num; /** 지속 피해면 초당 무기 피해 배율, 둔화·취약이면 비율, 기절이면 누적치 */ power?: Num; stacks?: Num }

export interface Hit {
  /** 무기 피해 배율 */
  mul: Num;
  element?: Element;
  tags?: readonly HitTag[];
  crit?: Num;
  /** 기절 누적치 */
  stun?: Num;
  /** 밀어내는 거리 */
  knock?: Num;
  status?: readonly StatusApply[];
  /** 최대 생명력 비례 추가 피해(보스에는 1/10) */
  pctMaxHp?: Num;
}

export type Anchor = 'self' | 'aim' | 'target' | 'killSpot' | 'nearest' | 'densest' | 'random' | 'marked';

export interface BuffSpec {
  id: string; name?: string; duration: Num; maxStacks?: Num; mods?: readonly Modifier[]; triggers?: readonly Trigger[]; moves?: readonly MoveMod[];
  target?: 'self' | 'party'; icon?: string;
  /** 이 행동을 한 번 쓰면 사라진다 */ consumeOn?: 'basicHit' | 'heavyUse' | 'whirlEnd' | 'evade' | 'skillUse' | 'ultimateUse' | 'hurt';
}

/** vfx는 그림 계열 힌트다. 없으면 원소와 종류로 고른다. */
export type Effect =
  | { k: 'arc'; range: Num; angleDeg: Num; hit: Hit; max?: Num; vfx?: string }
  | { k: 'circle'; at: Anchor; radius: Num; hit: Hit; max?: Num; delay?: Num; vfx?: string }
  | { k: 'line'; length: Num; width: Num; hit: Hit; delay?: Num; vfx?: string }
  | { k: 'wave'; length: Num; width: Num; speed: Num; hit: Hit; count?: Num; spreadDeg?: Num; vfx?: string }
  | {
      k: 'shot'; count: Num; spreadDeg?: Num; speed: Num; radius: Num; life: Num; pierce?: Num; homingDeg?: Num; boomerang?: boolean; bounce?: Num;
      aim: 'aim' | 'nearest' | 'random' | 'ring' | 'target'; hit: Hit; onHit?: readonly Effect[]; onEnd?: readonly Effect[]; vfx?: string;
    }
  | { k: 'orbit'; id: string; count: Num; radius: Num; speed: Num; size: Num; hit: Hit; /** 같은 대상을 다시 때리기까지의 간격(낱개 수와 무관) */ hitEvery: Num; duration?: Num; /** 지속 능력치 무시 */ fixed?: boolean; vfx?: string }
  | {
      k: 'zone'; id: string; at: Anchor; radius: Num; duration: Num; /** 첫 틱은 한 주기 뒤 */ tick: Num; hit?: Hit; status?: readonly StatusApply[]; /** 초당 스터드 */ pull?: Num; follow?: boolean;
      /** 같은 시전자의 같은 id 동시 수. 기본 1. 넘치면 가장 오래된 것이 사라진다 */ max?: Num; /** 지속 능력치 무시 */ fixed?: boolean; /** 수명이 다한 자리에서 */ onEnd?: readonly Effect[];
      /** 안에 있는 아군: 틱마다 최대 생명력 비율 회복, 버프 */
      healPct?: Num; buff?: BuffSpec; delay?: Num; vfx?: string;
    }
  | { k: 'chain'; from: 'self' | 'target'; jumps: Num; range: Num; hit: Hit; falloff?: Num; vfx?: string }
  | { k: 'strike'; target: Anchor; count: Num; radius: Num; spread?: Num; delay: Num; interval?: Num; hit: Hit; onHit?: readonly Effect[]; vfx?: string }
  /** strength는 한 번에 움직이는 스터드(질량으로 나눔) */
  | { k: 'pull'; at: Anchor; radius: Num; strength: Num }
  | { k: 'push'; at: Anchor; radius: Num; strength: Num; hit?: Hit }
  | { k: 'dash'; toward: 'aim' | 'move' | 'nearest'; distance: Num; speed: Num; width: Num; hit?: Hit; invuln?: boolean; end?: readonly Effect[]; vfx?: string }
  | { k: 'leap'; distance: Num; time: Num; land: readonly Effect[]; invuln?: boolean; vfx?: string }
  | { k: 'spin'; duration: Num; tick: Num; radius: Num; hit: Hit; moveMul?: Num; pull?: Num; vfx?: string }
  | { k: 'beam'; length: Num; width: Num; duration: Num; tick: Num; hit: Hit; turnDeg?: Num; vfx?: string }
  /** radius는 폭발 반경, trigger는 밟는 거리(기본 1.6) */
  | { k: 'trap'; at?: Anchor; count: Num; radius: Num; trigger?: Num; arm: Num; life: Num; spread?: Num; hit: Hit; onTrigger?: readonly Effect[]; vfx?: string }
  | { k: 'summon'; unit: string; count: Num; life: Num; max: Num; hit: Hit }
  | { k: 'explode'; radius: Num; hit: Hit; chance?: Num; /** 한 원인에서 이어질 수 있는 연쇄 깊이 */ chain?: Num; vfx?: string }
  /** 일반·원거리·소환물만 끝낸다. 정예·보스에게는 eliteHit만 준다 */
  | { k: 'execute'; at: Anchor; radius: Num; below: Num; max?: Num; eliteHit?: Hit }
  | { k: 'status'; at: Anchor; radius: Num; apply: readonly StatusApply[]; max?: Num }
  | { k: 'buff'; buff: BuffSpec }
  /** 버프를 없앤다. perStack은 사라진 중첩마다 실행(최대 5) */
  | { k: 'consume'; id: string; perStack?: readonly Effect[]; do?: readonly Effect[] }
  | { k: 'shield'; pctLife: Num; duration: Num; target?: 'self' | 'party' }
  | { k: 'heal'; pctLife?: Num; flat?: Num; target?: 'self' | 'party' }
  | { k: 'mana'; amount: Num }
  | { k: 'cooldown'; which: 'heavy' | 'evade' | 'skill' | 'ultimate' | 'all'; seconds: Num }
  | { k: 'repeat'; times: Num; interval: Num; do: readonly Effect[] }
  | { k: 'seq'; steps: readonly { at: Num; do: readonly Effect[] }[] }
  | { k: 'random'; pick: Num; from: readonly Effect[] };

export type TriggerOn =
  | 'interval' | 'basicUse' | 'heavyUse' | 'whirlTick' | 'skillUse' | 'ultimateUse'
  | 'basicHit' | 'heavyHit' | 'whirlHit' | 'skillHit' | 'ultimateHit' | 'anyHit' | 'crit'
  | 'whirlEnd' | 'shieldBreak'
  | 'kill' | 'eliteKill' | 'evade' | 'evadeEnd' | 'perfectEvade' | 'hurt' | 'block' | 'lowLife' | 'waveStart' | 'waveEnd' | 'pickup' | 'still';

export type Condition =
  | { c: 'targetHas'; status: StatusId }
  | { c: 'targetBelow'; life: number }
  | { c: 'lifeBelow'; life: number }
  | { c: 'lifeAbove'; life: number }
  | { c: 'weapon'; classes: readonly WeaponClass[] }
  | { c: 'enemiesNear'; radius: number; atLeast: number }
  | { c: 'hasBuff'; id: string; stacks?: number }
  | { c: 'moving' }
  | { c: 'recentHit'; within: number }
  | { c: 'tag'; tag: HitTag };

export interface Trigger { on: TriggerOn; every?: Num; chance?: Num; cooldown?: Num; /** N번째마다 */ nth?: Num; if?: readonly Condition[]; do: readonly Effect[] }

export type MoveId = 'basic' | 'heavy' | 'whirl' | 'evade' | 'ultimate';
/** 기본 행동을 바꾼다. Pct는 증가율, Add는 더함. */
export interface MoveMod {
  move: MoveId; damagePct?: Num; areaPct?: Num; rangeAdd?: Num; angleAddDeg?: Num; maxAdd?: Num; speedPct?: Num; manaPct?: Num; cooldownPct?: Num; stunPct?: Num; knockAdd?: Num;
  convert?: Element; status?: readonly StatusApply[]; onUse?: readonly Effect[]; onHit?: readonly Effect[]; /** 연속기의 마지막 타 */ onFinisher?: readonly Effect[];
  /** 기본 공격 중 이동을 이 배율로 허용 */ moveMul?: Num; extraCombo?: Num;
}

/** 수동 기술(전장 기술 E, 궁극 R) */
export interface Ability {
  cooldown: Num; mana: Num; /** 시전 중 이동 불가 시간 */ lock?: Num; charges?: Num; effects: readonly Effect[];
  /** AI 동료·자동 시험이 쓸 조건 */ ai?: { range: number; minEnemies: number };
}

/* ───────────────────────── 4. 무기 유형 ───────────────────────── */

export interface SwingDef {
  /** 무기 그래프 원본 시간 */ clip: { duration: number; hit: number };
  /** 재생 배속 */ speed: number;
  range: number; arcDeg: number; max: number; mul: number; lunge: number; knock: number; stun: number; status?: readonly StatusApply[];
  manaGain: number; pose: 'slashR' | 'slashL' | 'thrust' | 'overhead' | 'spin' | 'smash';
}
export interface HeavyDef extends Ability { name: string; desc: string; clip: { duration: number; hit: number }; speed: number; pose: SwingDef['pose']; hitDelay: number }
export interface WeaponClassDef {
  id: WeaponClass; name: string; hands: 1 | 2; blurb: string; combo: readonly SwingDef[]; comboReset: number; heavy: HeavyDef; baseCrit: number;
  passive: { name: string; desc: string; mods?: readonly Modifier[]; triggers?: readonly Trigger[] };
  /** 로비 그림·타격 소리 */ impact: 'slash' | 'chop' | 'smash';
}

/* ───────────────────────── 5. 아이템 ───────────────────────── */

export interface ItemBase {
  code: string; name: string; slot: ItemSlot; weaponClass?: WeaponClass; /** 1 풋 2 완숙 3 과숙 */ grade: 1 | 2 | 3; /** 같은 계통 묶음 */ line: string;
  qlvl: number; reqLevel: number; reqStr?: number; reqDex?: number; dmg?: readonly [number, number]; armor?: readonly [number, number]; block?: number;
  sockets: number; weight: number; implicit?: readonly RollMod[]; /** 그림 매개변수 */ art: { shape: string; palette: string };
}
export type AffixTarget = ItemSlot | 'melee1h' | 'melee2h' | 'sword' | 'axe' | 'mace' | 'jewelry' | 'armorAny' | 'any';
export interface AffixDef {
  id: string; kind: 'prefix' | 'suffix'; name: string; group: string; on: readonly AffixTarget[]; qlvl: number; reqLevel: number; weight: number; mods: readonly RollMod[]; rareOnly?: boolean;
}
export interface UltimateDef {
  id: string; name: string; desc: string; vals?: Record<string, number | readonly number[]>; pool: 'common' | 'arena' | 'runeword'; classes: readonly WeaponClass[];
  /** 공용 풀에서의 최소 품질과 무게 */ minQuality?: Quality; weight: number; element: Element; ability: Ability; mods?: readonly Modifier[]; triggers?: readonly Trigger[]; flavor: string; roblox: string;
}
export interface UniqueDef {
  id: string; name: string; base: string; arena: string; /** 1~5. 10웨이브 구간 */ band: 1 | 2 | 3 | 4 | 5; qlvl: number; weight: number; mods: readonly RollMod[];
  ultimate?: string; triggers?: readonly Trigger[]; moves?: readonly MoveMod[]; text?: string; flavor: string;
}
export interface SetDef {
  id: string; name: string; arena: string; pieces: readonly { id: string; name: string; base: string; band: 1 | 2 | 3 | 4 | 5; mods: readonly RollMod[] }[];
  bonuses: readonly { count: number; text: string; mods?: readonly Modifier[]; triggers?: readonly Trigger[]; moves?: readonly MoveMod[] }[]; flavor: string;
}
export interface RuneDef { id: string; name: string; order: number; qlvl: number; weight: number; reqLevel: number; weapon: readonly Modifier[]; armor: readonly Modifier[]; shield: readonly Modifier[]; flavor: string }
export interface RunewordDef { id: string; name: string; runes: readonly string[]; classes: readonly WeaponClass[]; reqLevel: number; mods: readonly RollMod[]; ultimate: string; triggers?: readonly Trigger[]; moves?: readonly MoveMod[]; text?: string; flavor: string }
export interface GemDef { id: string; family: string; grade: 1 | 2 | 3 | 4 | 5; name: string; qlvl: number; weight: number; reqLevel: number; weapon: readonly Modifier[]; armor: readonly Modifier[]; shield: readonly Modifier[] }
export interface PotionDef { id: string; name: string; kind: 'life' | 'mana' | 'rejuv'; tier: number; qlvl: number; price: number; pct: number; over: number; weight: number }

export interface ItemInstance {
  uid: string; base: string; quality: Quality; ilvl: number;
  affixes: { id: string; rolls: number[] }[]; implicit: number[];
  unique?: string; set?: string; setPiece?: string; runeword?: string; /** unique·set·runeword의 굴림 */ rolls?: number[]; rareName?: string;
  dmg?: [number, number]; armor?: number; block?: number;
  sockets: number; socketed: string[];
  ultimate?: string; level: number; xp: number;
  locked?: boolean; isNew?: boolean;
}

/* ───────────────────────── 6. 카드 ───────────────────────── */

export type CardKind = 'skill' | 'auto' | 'boon' | 'growth' | 'fusion';
export interface CardDef {
  id: string; school: School; school2?: School; kind: CardKind; name: string; desc: string; vals?: Record<string, number | readonly number[]>; maxRank: number; weight: number; minWave?: number;
  mods?: readonly Modifier[]; triggers?: readonly Trigger[]; moves?: readonly MoveMod[]; /** kind=skill */ ability?: Ability;
  /** kind=fusion: 두 카드가 모두 이 등급 이상 */ needs?: { cards: readonly [string, string]; rank: number };
  classes?: readonly WeaponClass[]; tags: readonly string[]; flavor: string; roblox: string;
}
export interface ResonanceDef { school: School; count: 2 | 4 | 6; name: string; desc: string; mods?: readonly Modifier[]; triggers?: readonly Trigger[]; moves?: readonly MoveMod[] }
export interface SchoolDef { id: School; name: string; blurb: string; color: string; element: Element }

/* ───────────────────────── 7. 적 ───────────────────────── */

export interface HazardSpec { radius: number; duration: number; tick: number; dmg: number; element: Element; slow?: number; vfx?: string }
/** dmg는 그 적의 기준 피해에 대한 배율 */
export type EnemyAttack = { cooldown: number; minRange?: number; maxRange: number; weight?: number; windup: number; recover: number; name?: string } & (
  | { k: 'bite'; arcDeg: number; range: number; dmg: number; lunge?: number; status?: readonly StatusApply[] }
  | { k: 'shot'; count: number; spreadDeg: number; speed: number; radius: number; life: number; dmg: number; element: Element; homingDeg?: number; bursts?: number; burstGap?: number; status?: readonly StatusApply[]; vfx?: string }
  | { k: 'spiral'; arms: number; shots: number; gap: number; turnDeg: number; speed: number; radius: number; life: number; dmg: number; element: Element; vfx?: string }
  | { k: 'lob'; count: number; spread: number; delay: number; radius: number; dmg: number; element: Element; leaves?: HazardSpec; status?: readonly StatusApply[]; vfx?: string }
  | { k: 'charge'; speed: number; distance: number; width: number; dmg: number; knock?: number; stunSelfOnWall?: number; trail?: HazardSpec }
  | { k: 'nova'; radius: number; rings: number; ringGap: number; dmg: number; element: Element; safeInner?: number; status?: readonly StatusApply[] }
  | { k: 'leap'; time: number; radius: number; dmg: number; leaves?: HazardSpec }
  | { k: 'beam'; length: number; width: number; duration: number; sweepDeg: number; tick: number; dmg: number; element: Element }
  | { k: 'cone'; range: number; arcDeg: number; duration: number; tick: number; dmg: number; element: Element; status?: readonly StatusApply[] }
  | { k: 'hazard'; at: 'self' | 'target' | 'random'; count: number; spread: number; spec: HazardSpec; delay: number }
  | { k: 'summon'; enemy: string; count: number; radius: number; cap: number }
  | { k: 'buff'; radius: number; duration: number; speed?: number; damage?: number; shieldPct?: number; healPct?: number }
  | { k: 'wall'; gaps: number; speed: number; width: number; dmg: number; element: Element }
  | { k: 'blink'; toward: 'player' | 'away' | 'random'; distance: number }
);
export type EnemyAi = 'chaser' | 'charger' | 'ranged' | 'kiter' | 'bomber' | 'leaper' | 'orbiter' | 'burrower' | 'summoner' | 'shielder' | 'healer' | 'splitter' | 'turret' | 'trickster' | 'prism' | 'boss';
export interface EnemyDef {
  id: string; name: string; role: 'normal' | 'ranged' | 'elite' | 'special' | 'prism' | 'boss' | 'minion'; ai: EnemyAi;
  hp: number; dmg: number; speed: number; radius: number; xp: number; mass: number; poise: number; float?: boolean;
  resist?: Partial<Record<Element, number>>; attacks: readonly EnemyAttack[]; onDeath?: EnemyAttack; split?: { into: string; count: number };
  /** 정면 방어 각도와 감소율 */ guard?: { arcDeg: number; reduce: number };
  juice: string; art: { body: string; face: string; accent: string; scale: number; leaf: string; extra?: string }; blurb: string;
}
export interface BossPhase { below: number; name: string; order: readonly number[]; speedMul?: number; onEnter?: readonly EnemyAttack[]; say?: string }
export interface BossDef extends EnemyDef { role: 'boss'; ai: 'boss'; title: string; phases: readonly BossPhase[]; rest: number; music?: string }
export interface EliteModDef { id: string; name: string; color: string; minWave: number; hp?: number; dmg?: number; speed?: number; attack?: EnemyAttack; onDeath?: EnemyAttack; resist?: Partial<Record<Element, number>>; aura?: { radius: number; speed?: number; damage?: number; regen?: number }; desc: string }

/* ───────────────────────── 8. 전장과 웨이브 ───────────────────────── */

export type Formation = 'gates' | 'ring' | 'clusters' | 'stream' | 'spiral' | 'line' | 'corners' | 'burrow' | 'airdrop' | 'escort' | 'pincer';
export interface SpawnGroup { enemy: string; /** 이 웨이브 적 예산에서 차지하는 비율 또는 고정 수 */ share?: number; count?: number; formation: Formation; delay?: number; interval?: number; elite?: boolean }
export interface WavePattern { id: string; name: string; weight: number; from: number; to?: number; every?: number; /** 적 예산 배율 */ budget: number; groups: readonly SpawnGroup[]; hint?: string }
export type ArenaRule =
  | { r: 'vents'; count: number; radius: number; period: number; active: number; dmg: number; element: Element; status?: readonly StatusApply[]; hurtsEnemies: boolean }
  | { r: 'ice'; friction: number; crackRadius: number; period: number }
  | { r: 'sand'; period: number; duration: number; force: number; visibility: number }
  | { r: 'crystals'; count: number; hp: number; respawn: number; burstRadius: number; burstDmg: number; element: Element }
  | { r: 'regrowth'; seeds: number; growTime: number; enemy: string }
  | { r: 'gears'; count: number; radius: number; turn: number; dmg: number }
  | { r: 'bloodmoon'; period: number; duration: number; enemyDamage: number; heroLeech: number }
  | { r: 'gusts'; period: number; duration: number; force: number; warn: number }
  | { r: 'tide'; period: number; duration: number; slow: number; band: number }
  | { r: 'lightning'; period: number; count: number; radius: number; warn: number; dmg: number; rods: number }
  | { r: 'bones'; chance: number; delay: number; enemy: string }
  | { r: 'rifts'; pairs: number; radius: number; cooldown: number }
  | { r: 'tomes'; period: number; buffs: readonly BuffSpec[] }
  | { r: 'stars'; period: number; count: number; radius: number; warn: number; dmg: number; leavesBuff: BuffSpec }
  | { r: 'brew'; period: number; pools: readonly { element: Element; radius: number; heroBuff: BuffSpec; enemyStatus: StatusApply }[] };
export interface ArenaDef {
  id: string; order: number; name: string; title: string; blurb: string; baseLevel: number; /** 스터드 반폭 */ halfSize: number;
  palette: { floor: readonly string[]; wall: readonly string[]; accent: readonly string[]; glow: string; fog: string; void: string }; tileset: string; props: readonly string[]; music: string;
  rule: ArenaRule; ruleName: string; ruleText: string; patterns: readonly WavePattern[]; bosses: readonly string[]; uniques: readonly string[]; set: string; signature: string; goal: string;
}

/* ───────────────────────── 9. 빌드(시뮬레이션 입력) ───────────────────────── */

export interface Look { skin: number; hair: number; hairColor: number; top: number; bottom: number }
export interface WeaponRuntime { uid: string; base: string; weaponClass: WeaponClass; dmg: readonly [number, number]; quality: Quality; level: number; maxLevel: number; xp: number; ultimate?: string; ultimateOpen: boolean; art: ItemBase['art']; name: string }
/** 한 무기 세트로 계산한 전투 빌드 */
export interface ActorBuild {
  level: number; sheet: StatSheet; weapon: WeaponRuntime; shield: boolean; triggers: readonly Trigger[]; moves: readonly MoveMod[];
  /** triggers와 같은 순서의 출처 id(아이템 uid, 세트 보너스는 세트 id). 두 벌이 장비 발동의 재사용·nth·폭주 상태를 출처별로 따로 센다. 없으면 발동 정의로 가른다 */ triggerSources?: readonly string[];
}
export interface PotionSlot { id: string; count: number }
export interface HeroSetup { name: string; look: Look; sets: readonly [ActorBuild, ActorBuild | null]; activeSet: 0 | 1; potions: readonly (PotionSlot | null)[] }
export interface AllySetup { name: string; look: Look; build: ActorBuild; style: 'bold' | 'careful' | 'support'; level: number }

export interface LabFlags {
  cards: boolean; ultimates: boolean; weaponLevels: boolean; loot: boolean; arenaRules: boolean; allies: boolean; evade: boolean; hitRoll: boolean; juice: boolean; trainingCap: number; timeScale: number; god: boolean;
  /** 입력 지연(초). 네트워크 흉내 */ inputLag: number; /** 방향만 조준(조준점 거리를 버린다) */ dirAim: boolean;
}

/* ───────────────────────── 10. 시뮬레이션 상태 ───────────────────────── */

export interface PlayerInput {
  moveX: number; moveY: number; /** 세계 좌표 조준점 */ aimX: number; aimY: number;
  basic: boolean; heavy: boolean; whirl: boolean; evade: boolean; skill: boolean; ultimate: boolean; swap: boolean; interact: boolean; potion: number; // -1 없음
}

export interface StatusState { id: StatusId; left: number; power: number; stacks: number; tick: number; source: number }
export interface BuffState { spec: BuffSpec; left: number; stacks: number; rank: number; source: number }

export type ActorAnim = 'idle' | 'run' | 'attack' | 'heavy' | 'whirl' | 'evade' | 'cast' | 'hurt' | 'down' | 'dead';
export interface ActorState {
  id: number; kind: 'hero' | 'ally'; name: string; look: Look; x: number; y: number; vx: number; vy: number; face: number; radius: number;
  life: number; maxLife: number; mana: number; maxMana: number; shieldHp: number; level: number; anim: ActorAnim; animT: number; animDur: number; swing: number; pose: SwingDef['pose'];
  invuln: number; lock: number; combo: number; comboLeft: number; cds: { heavy: number; evade: number; skill: number; ultimate: number; swap: number; potion: number }; cdMax: { heavy: number; evade: number; skill: number; ultimate: number };
  evadeCharges: number; skillCharges: number; whirling: boolean; stats: StatSheet; build: ActorBuild; activeSet: 0 | 1; statuses: StatusState[]; buffs: BuffState[]; flash: number; downLeft: number; reviveProgress: number;
  potions: (PotionSlot | null)[]; cards: { id: string; rank: number }[]; dead: boolean; /** 마지막 직접 공격 시각(방치 판정) */ lastAct: number; style?: AllySetup['style'];
}
export interface EnemyState {
  id: number; def: string; x: number; y: number; vx: number; vy: number; face: number; radius: number; hp: number; maxHp: number; dmg: number; level: number;
  elite: string[]; boss: boolean; state: 'spawn' | 'idle' | 'move' | 'windup' | 'act' | 'recover' | 'stunned' | 'frozen' | 'burrow' | 'dead'; stateT: number; stateDur: number; attack: number;
  statuses: StatusState[]; stagger: number; flash: number; phase: number; z: number; hitBy: Record<number, number>; spawnT: number; dir: number; shield: number; telegraph?: number; /** 부른 적의 id. 없으면 0 */ owner: number; /** 전리품·경험치 없음 */ barren: boolean;
}
export interface ProjectileState { id: number; team: 'hero' | 'enemy'; x: number; y: number; vx: number; vy: number; radius: number; life: number; age: number; vfx: string; element: Element; z: number }
export interface ZoneState { id: number; team: 'hero' | 'enemy'; x: number; y: number; radius: number; left: number; total: number; age: number; vfx: string; element: Element; delay: number }
export interface OrbitState { id: number; x: number; y: number; size: number; vfx: string; element: Element }
export interface SummonState { id: number; unit: string; x: number; y: number; face: number; left: number; anim: 'idle' | 'move' | 'attack'; animT: number }
/** 적 공격 예고와 지연 타격 표시 */
export interface TelegraphState { id: number; team: 'hero' | 'enemy'; shape: 'circle' | 'arc' | 'line' | 'ring'; x: number; y: number; angle: number; arcDeg: number; radius: number; inner: number; length: number; width: number; t: number; dur: number; element: Element }
export interface DropState { id: number; x: number; y: number; vx: number; vy: number; z: number; vz: number; age: number; kind: 'item' | 'gold' | 'rune' | 'gem' | 'potion' | 'heart' | 'xp' | 'chest'; item?: ItemInstance; ref?: string; amount: number; beam?: Quality }
export interface ArenaObjectState { id: number; kind: string; x: number; y: number; radius: number; phase: number; hp: number; active: boolean; data: number }

export type RunPhase = 'intro' | 'wave' | 'clear' | 'bossIntro' | 'boss' | 'checkpoint' | 'downed' | 'dead' | 'ended';
export interface CardOffer { first: boolean; schools: School[]; cards: { id: string; rank: number; isNew: boolean; fusion: boolean }[]; rerollsLeft: number; freeReroll: boolean }
export interface RunTally { kills: number; eliteKills: number; bossKills: number; damage: number; taken: number; gold: number; bandGold: number; xp: number; weaponXp: number; items: number; time: number; maxWave: number; cardsTaken: string[]; revived: number; byTag: Partial<Record<HitTag | StatusId, number>> }

export interface World {
  cfg: RunConfig; time: number; tick: number; phase: RunPhase; phaseT: number; wave: number; pattern: string; remaining: number; waveTotal: number; areaLevel: number; band: 1 | 2 | 3 | 4 | 5;
  halfSize: number; hero: ActorState; actors: ActorState[]; enemies: EnemyState[]; projectiles: ProjectileState[]; zones: ZoneState[]; orbits: OrbitState[]; summons: SummonState[]; telegraphs: TelegraphState[]; drops: DropState[]; objects: ArenaObjectState[];
  /** 카드 게이지 0~1, 수확 게이지 0~1 */ cardGauge: number; harvest: number; school: School | null; offer: CardOffer | null; bossId: number | null; hitstop: number; wind: Vec; darkness: number; tally: RunTally; events: SimEvent[]; reviveUsed: boolean;
}

export interface LootHooks {
  /** 적 처치 시 영웅 몫의 전리품 */
  kill(ctx: { enemy: string; role: EnemyDef['role']; elite: boolean; boss: boolean; areaLevel: number; heroLevel: number; band: number; wave: number; rank: 0 | 1 | 2; arena: string; magicFind: number; runeFind: number; goldFind: number; rng: Rng }): DropSpec[];
  /** 보스 뒤 수확 상자 */
  chest(ctx: { areaLevel: number; heroLevel: number; band: number; wave: number; rank: 0 | 1 | 2; arena: string; harvest: number; magicFind: number; runeFind: number; goldFind: number; rng: Rng }): DropSpec[];
}
export type DropSpec = { kind: 'item'; item: ItemInstance } | { kind: 'gold'; amount: number } | { kind: 'rune' | 'gem' | 'potion'; ref: string; amount: number };
export interface RunConfig { seed: number; arena: string; rank: 0 | 1 | 2; startWave: number; hero: HeroSetup; allies: AllySetup[]; lab: LabFlags; loot: LootHooks; reviveTokens: number; /** 최근 판에서 고른 주 방향(같은 계열만 나오지 않게) */ lastSchools: readonly School[] }

export interface Rng { next(): number; range(min: number, max: number): number; int(min: number, max: number): number; pick<T>(list: readonly T[]): T; weighted<T>(list: readonly T[], weight: (item: T) => number): T; chance(p: number): boolean; fork(salt: number): Rng; state(): number }

export type SimEvent =
  | { e: 'swing'; actor: number; cls: WeaponClass; pose: SwingDef['pose']; x: number; y: number; angle: number; range: number; arcDeg: number; move: MoveId; element: Element; finisher: boolean }
  | { e: 'hit'; target: number; enemy: string; x: number; y: number; angle: number; amount: number; crit: boolean; element: Element; tag: HitTag; heavy: boolean; killed: boolean; by: number }
  | { e: 'heroHit'; actor: number; x: number; y: number; amount: number; element: Element; blocked: boolean; angle: number }
  | { e: 'kill'; enemy: string; x: number; y: number; angle: number; radius: number; crit: boolean; overkill: number; element: Element; elite: boolean; boss: boolean; tag: HitTag }
  | { e: 'vfx'; name: string; x: number; y: number; x2?: number; y2?: number; angle?: number; radius?: number; dur?: number; element: Element }
  | { e: 'status'; target: number; id: StatusId; x: number; y: number }
  | { e: 'heal'; actor: number; amount: number; x: number; y: number }
  | { e: 'evade'; actor: number; x: number; y: number; perfect: boolean }
  | { e: 'ultimate'; actor: number; id: string; x: number; y: number }
  | { e: 'skill'; actor: number; id: string; x: number; y: number }
  | { e: 'cardOffer' } | { e: 'cardTaken'; id: string; rank: number } | { e: 'resonance'; school: School; count: number }
  | { e: 'wave'; wave: number; pattern: string; hint?: string } | { e: 'waveClear'; wave: number } | { e: 'bossIntro'; boss: string } | { e: 'bossPhase'; boss: string; phase: number; say?: string } | { e: 'bossDown'; boss: string; x: number; y: number }
  | { e: 'checkpoint'; wave: number } | { e: 'drop'; drop: number; quality?: Quality; x: number; y: number } | { e: 'pickup'; spec: DropSpec; x: number; y: number }
  | { e: 'xp'; amount: number; weaponXp: number } | { e: 'down'; actor: number; x: number; y: number } | { e: 'revive'; actor: number; x: number; y: number } | { e: 'dead' } | { e: 'ended'; reason: 'withdraw' | 'dead' | 'quit' }
  | { e: 'potion'; actor: number; slot: number; id: string } | { e: 'summon'; unit: string; x: number; y: number } | { e: 'shieldBreak'; actor: number; x: number; y: number } | { e: 'stagger'; target: number; x: number; y: number }
  | { e: 'arena'; what: string; x?: number; y?: number; radius?: number } | { e: 'shake'; amount: number } | { e: 'sound'; id: string; x?: number; y?: number } | { e: 'toast'; text: string };

/* ───────────────────────── 11. 저장 ───────────────────────── */

export interface Settings {
  master: number; music: number; sfx: number; shake: number; flash: number; damageNumbers: boolean; juiceAmount: number; hitstop: boolean; uiScale: number; showTutorial: boolean; autoPickup: 'all' | 'magic' | 'rare';
  touch: 'auto' | 'on' | 'off'; keys: Record<string, string>; lab: boolean; labFlags: LabFlags; fullscreen: boolean; holdToAttack: boolean;
}
export interface RunRecord { at: number; arena: string; rank: number; wave: number; time: number; kills: number; party: number; weapon: string; school: School | null; cards: string[]; ended: string; gapSeconds: number | null; reviveWanted: boolean; swaps: number; rating?: number; startWave: number; extra?: Record<string, number> }
export interface SaveData {
  version: number; created: number; updated: number; name: string; look: Look; level: number; xp: number; points: number; attributes: { strength: number; dexterity: number; vitality: number; spirit: number };
  gold: number; equip: Partial<Record<EquipSlot, ItemInstance>>; activeSet: 0 | 1; bag: ItemInstance[]; stash: ItemInstance[]; runes: Record<string, number>; gems: Record<string, number>; potions: Record<string, number>; belt: (string | null)[];
  arenas: Record<string, { best: number[]; clears: number; unlockedRank: number; plays: number }>; codex: { enemies: Record<string, number>; cards: Record<string, number>; uniques: string[]; sets: string[]; runewords: string[]; ultimates: string[]; completed: { name: string; base: string; ultimate: string; at: number }[] };
  training: { active: boolean; dummy: number; since: number; carried: number }; reviveTokens: number; lastDaily: string; tutorial: Record<string, boolean>; achievements: Record<string, number>; settings: Settings; records: RunRecord[]; uidSeq: number; lastRunEnd: number | null; lastSchools: School[]; /** 고유 운 보정 */ luck: Record<string, number>;
  /** 판 중 가방이 차서 주운 장비. 판이 끝나거나 다음에 불러올 때 가방으로 정산한다 */ pendingLeftover?: ItemInstance[];
  /** 손상 복구 때 되살리지 못한 장비의 원본(읽은 그대로). 내보내기에 함께 실린다 */ recovery?: unknown[];
}

/* ───────────────────────── 12. 그림 ───────────────────────── */

export interface PixelBuf { w: number; h: number; /** RGBA */ data: Uint8ClampedArray }
export interface Sprite { frames: PixelBuf[]; fps: number; /** 발밑 기준점 */ ax: number; ay: number; loop: boolean }
/** id 규칙: hero/{anim}/{dir} · weapon/{shape}/{palette} · enemy/{id}/{anim} · boss/{id}/{anim} · tile/{tileset}/{name} · prop/{name} · icon/{kind}/{id} · vfx/{name} · ui/{name} · npc/{name} · lobby/{name} */
export interface ArtLibrary { get(id: string): Sprite; has(id: string): boolean; hero(look: Look, anim: ActorAnim, dir: 'down' | 'up' | 'side'): Sprite; weapon(art: ItemBase['art'], cls: WeaponClass): Sprite; itemIcon(item: Pick<ItemInstance, 'base' | 'quality' | 'unique' | 'runeword'>): Sprite; ids(): string[] }

/* ───────────────────────── 13. 소리 ───────────────────────── */

export interface AudioApi { unlock(): void; sfx(id: string, opts?: { volume?: number; rate?: number; pan?: number }): void; music(id: string | null): void; setVolumes(master: number, music: number, sfx: number): void; duck(amount: number, seconds: number): void }
