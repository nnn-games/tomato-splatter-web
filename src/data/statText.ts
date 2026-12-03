// 모든 능력치의 화면 이름·표시 형식·묶음·설명. fmt는 flat 값에 쓰고, inc·more는 언제나 %로 표시한다.
import type { Element, HitTag, StatId } from '@/core/contracts';

/** pct 비율(0.1 → 10%) · num 수 · sec 초 · range 거리(스터드) */
export type StatFmt = 'pct' | 'num' | 'sec' | 'range';
export type StatGroup = 'attack' | 'defense' | 'utility' | 'element';

/** 값이 작을수록 이득인 능력치. 화면은 음수를 좋은 색으로 칠한다. */
export const LOWER_IS_BETTER: readonly StatId[] = ['cooldown', 'evadeCooldown', 'manaCost', 'damageTaken'];

export const STAT_TEXT: Record<StatId, { label: string; fmt: StatFmt; group: StatGroup; tooltip: string }> = {
  strength: { label: '힘', fmt: 'num', group: 'attack', tooltip: '1점마다 물리 피해 +0.4%, 화염·냉기·번개·독 피해 +0.3%, 방어도 +1. 무거운 장비를 들 수 있습니다.' },
  dexterity: { label: '민첩', fmt: 'num', group: 'attack', tooltip: '1점마다 공격 속도 +0.15%, 치명 확률 +0.08%p, 회피 +0.05%p.' },
  vitality: { label: '활력', fmt: 'num', group: 'defense', tooltip: '1점마다 생명력 +4, 초당 생명력 재생 +0.02.' },
  spirit: { label: '정신', fmt: 'num', group: 'utility', tooltip: '1점마다 기력 +1, 기술·궁극 피해 +0.4%, 모든 저항 +0.05%p.' },

  dmgMin: { label: '최소 무기 피해', fmt: 'num', group: 'attack', tooltip: '든 무기의 최소 피해에 더합니다.' },
  dmgMax: { label: '최대 무기 피해', fmt: 'num', group: 'attack', tooltip: '든 무기의 최대 피해에 더합니다.' },
  weaponDmg: { label: '무기 기본 피해', fmt: 'pct', group: 'attack', tooltip: '무기 자체의 피해를 키웁니다. 다른 피해 증가와 곱해집니다.' },
  damage: { label: '모든 피해', fmt: 'pct', group: 'attack', tooltip: '모든 공격의 피해가 늘어납니다. 다른 피해 증가와 더합니다.' },
  physDmg: { label: '물리 피해', fmt: 'pct', group: 'attack', tooltip: '물리 계열 공격의 피해가 늘어납니다.' },
  fireDmg: { label: '화염 피해', fmt: 'pct', group: 'element', tooltip: '화염 계열 공격과 화상의 피해가 늘어납니다.' },
  coldDmg: { label: '냉기 피해', fmt: 'pct', group: 'element', tooltip: '냉기 계열 공격의 피해가 늘어납니다.' },
  lightDmg: { label: '번개 피해', fmt: 'pct', group: 'element', tooltip: '번개 계열 공격의 피해가 늘어납니다.' },
  poisonDmg: { label: '독 피해', fmt: 'pct', group: 'element', tooltip: '독 계열 공격과 중독의 피해가 늘어납니다.' },
  addFire: { label: '추가 화염 피해', fmt: 'num', group: 'element', tooltip: '무기 타격마다 화염 피해를 더합니다.' },
  addCold: { label: '추가 냉기 피해', fmt: 'num', group: 'element', tooltip: '무기 타격마다 냉기 피해를 더합니다.' },
  addLight: { label: '추가 번개 피해', fmt: 'num', group: 'element', tooltip: '무기 타격마다 번개 피해를 더합니다.' },
  addPoison: { label: '추가 독 피해', fmt: 'num', group: 'element', tooltip: '무기 타격마다 독 피해를 더합니다.' },
  critChance: { label: '치명 확률', fmt: 'pct', group: 'attack', tooltip: '치명타가 날 확률에 더합니다.' },
  critDamage: { label: '치명 피해', fmt: 'pct', group: 'attack', tooltip: '기본 +50%에 더하는 치명타 추가 피해입니다.' },
  attackSpeed: { label: '공격 속도', fmt: 'pct', group: 'attack', tooltip: '기본 공격과 강공격의 동작이 빨라집니다. 기본 공격 한 타는 0.35초보다 짧아지지 않고 남는 만큼 피해가 됩니다. 강공격은 준비 동작만 빨라지고 재사용은 그대로입니다.' },
  cooldown: { label: '재사용 대기시간', fmt: 'pct', group: 'utility', tooltip: '강공격·기술·궁극의 대기시간입니다. 두 무기 세트가 함께 씁니다. 낮을수록 좋습니다.' },
  area: { label: '효과 범위', fmt: 'pct', group: 'attack', tooltip: '원·장판·폭발의 반지름이 커집니다.' },
  duration: { label: '지속 시간', fmt: 'pct', group: 'utility', tooltip: '장판·궤도·소환물·보호막·상태 이상이 오래갑니다. 강화 효과와 끝이 정해진 장판에는 듣지 않습니다.' },
  basicDmg: { label: '기본 공격 피해', fmt: 'pct', group: 'attack', tooltip: '기본 공격의 피해가 늘어납니다.' },
  heavyDmg: { label: '강공격 피해', fmt: 'pct', group: 'attack', tooltip: '강공격의 피해가 늘어납니다.' },
  whirlDmg: { label: '휠윈드 피해', fmt: 'pct', group: 'attack', tooltip: '휠윈드의 피해가 늘어납니다.' },
  skillDmg: { label: '기술 피해', fmt: 'pct', group: 'attack', tooltip: '기술 칸에 놓은 전장 기술의 피해가 늘어납니다. 카드의 반응 효과에는 듣지 않습니다.' },
  ultimateDmg: { label: '궁극 피해', fmt: 'pct', group: 'attack', tooltip: '궁극의 피해가 늘어납니다.' },
  summonDmg: { label: '소환물 피해', fmt: 'pct', group: 'attack', tooltip: '소환물이 주는 피해가 늘어납니다.' },
  statusDmg: { label: '지속 피해', fmt: 'pct', group: 'element', tooltip: '과즙 흘림·화상·중독의 피해가 늘어납니다.' },
  statusChance: { label: '상태 이상 확률', fmt: 'pct', group: 'element', tooltip: '상태 이상을 거는 확률이 이 비율만큼 늘어납니다.' },
  projectiles: { label: '추가 투사체', fmt: 'num', group: 'attack', tooltip: '투사체를 쏘는 효과가 더 쏩니다. 한 번에 12개까지입니다.' },
  pierce: { label: '관통', fmt: 'num', group: 'attack', tooltip: '투사체가 더 꿰뚫고 지나갑니다.' },
  knockback: { label: '밀어내기', fmt: 'pct', group: 'attack', tooltip: '적을 밀어내는 거리가 늘어납니다.' },
  stunPower: { label: '기절 누적', fmt: 'pct', group: 'attack', tooltip: '타격이 쌓는 기절 수치가 늘어납니다.' },
  vsElite: { label: '정예 상대 피해', fmt: 'pct', group: 'attack', tooltip: '정예에게 주는 피해가 늘어납니다.' },
  vsBoss: { label: '보스 상대 피해', fmt: 'pct', group: 'attack', tooltip: '보스에게 주는 피해가 늘어납니다.' },
  vsFull: { label: '온전한 적 상대 피해', fmt: 'pct', group: 'attack', tooltip: '생명력이 거의 가득한(90% 이상) 적에게 주는 피해가 늘어납니다.' },
  vsLow: { label: '무른 적 상대 피해', fmt: 'pct', group: 'attack', tooltip: '생명력이 35% 이하인 적에게 주는 피해가 늘어납니다.' },
  executeBelow: { label: '마무리 문턱', fmt: 'pct', group: 'attack', tooltip: '타격 뒤 생명력이 이 비율 이하면 바로 터뜨립니다. 정예와 보스는 터지지 않습니다.' },

  life: { label: '생명력', fmt: 'num', group: 'defense', tooltip: '최대 생명력에 더합니다.' },
  lifePct: { label: '최대 생명력', fmt: 'pct', group: 'defense', tooltip: '최대 생명력이 이 비율만큼 늘어납니다.' },
  lifeRegen: { label: '초당 생명력 재생', fmt: 'num', group: 'defense', tooltip: '1초마다 회복하는 생명력입니다.' },
  lifeOnHit: { label: '타격당 생명력', fmt: 'num', group: 'defense', tooltip: '적을 맞힐 때마다 회복합니다. 적중·처치·흡수 회복은 합해서 1초에 최대 생명력의 12%까지입니다.' },
  lifeOnKill: { label: '처치당 생명력', fmt: 'num', group: 'defense', tooltip: '적을 처치할 때마다 회복합니다. 적중·처치·흡수 회복은 합해서 1초에 최대 생명력의 12%까지입니다.' },
  leech: { label: '과즙 흡수', fmt: 'pct', group: 'defense', tooltip: '준 무기 피해의 이 비율만큼 생명력을 회복합니다. 적중·처치·흡수 회복은 합해서 1초에 최대 생명력의 12%까지입니다.' },
  mana: { label: '기력', fmt: 'num', group: 'utility', tooltip: '최대 기력에 더합니다.' },
  manaPct: { label: '최대 기력', fmt: 'pct', group: 'utility', tooltip: '최대 기력이 이 비율만큼 늘어납니다.' },
  manaRegen: { label: '초당 기력 재생', fmt: 'num', group: 'utility', tooltip: '1초마다 회복하는 기력입니다.' },
  manaOnHit: { label: '타격당 기력', fmt: 'num', group: 'utility', tooltip: '적을 맞힐 때마다 회복합니다.' },
  manaOnKill: { label: '처치당 기력', fmt: 'num', group: 'utility', tooltip: '적을 처치할 때마다 회복합니다.' },
  manaCost: { label: '기력 소모', fmt: 'pct', group: 'utility', tooltip: '강공격·휠윈드·기술·궁극의 기력 소모입니다. 낮을수록 좋습니다.' },
  armor: { label: '방어도', fmt: 'num', group: 'defense', tooltip: '물리 피해를 줄입니다. 적의 레벨이 높을수록 효과가 줄어듭니다.' },
  armorPct: { label: '방어도 증가', fmt: 'pct', group: 'defense', tooltip: '총 방어도가 이 비율만큼 늘어납니다.' },
  block: { label: '막기 확률', fmt: 'pct', group: 'defense', tooltip: '공격을 막아 피해를 크게 줄일 확률입니다.' },
  evasion: { label: '회피 확률', fmt: 'pct', group: 'defense', tooltip: '적의 타격을 피할 확률입니다.' },
  resFire: { label: '화염 저항', fmt: 'pct', group: 'defense', tooltip: '받는 화염 피해를 줄입니다. 75%까지입니다.' },
  resCold: { label: '냉기 저항', fmt: 'pct', group: 'defense', tooltip: '받는 냉기 피해를 줄입니다. 75%까지입니다.' },
  resLight: { label: '번개 저항', fmt: 'pct', group: 'defense', tooltip: '받는 번개 피해를 줄입니다. 75%까지입니다.' },
  resPoison: { label: '독 저항', fmt: 'pct', group: 'defense', tooltip: '받는 독 피해를 줄입니다. 75%까지입니다.' },
  resAll: { label: '모든 저항', fmt: 'pct', group: 'defense', tooltip: '화염·냉기·번개·독 저항에 함께 더합니다.' },
  damageTaken: { label: '받는 피해', fmt: 'pct', group: 'defense', tooltip: '받는 모든 피해입니다. 낮을수록 좋습니다.' },
  thorns: { label: '가시 피해', fmt: 'num', group: 'defense', tooltip: '가까이서 때린 적에게 되돌려 줍니다.' },
  shieldPower: { label: '보호막 세기', fmt: 'pct', group: 'defense', tooltip: '얻는 보호막의 양이 늘어납니다.' },
  healPower: { label: '회복 효과', fmt: 'pct', group: 'defense', tooltip: '카드와 궁극의 회복량이 늘어납니다.' },

  moveSpeed: { label: '이동 속도', fmt: 'pct', group: 'utility', tooltip: '걷고 달리는 속도가 빨라집니다.' },
  evadeCooldown: { label: '구르기 대기시간', fmt: 'pct', group: 'utility', tooltip: '구르기가 다시 차는 시간입니다. 낮을수록 좋습니다.' },
  evadeCharges: { label: '구르기 횟수', fmt: 'num', group: 'utility', tooltip: '연달아 구를 수 있는 횟수가 늘어납니다.' },
  evadeDistance: { label: '구르기 거리', fmt: 'range', group: 'utility', tooltip: '구르는 거리가 늘어납니다.' },

  goldFind: { label: '골드 획득', fmt: 'pct', group: 'utility', tooltip: '적이 흘리는 골드가 늘어납니다.' },
  magicFind: { label: '전리품 품질', fmt: 'pct', group: 'utility', tooltip: '더 높은 품질이 나올 확률이 늘어납니다.' },
  xpGain: { label: '경험치 획득', fmt: 'pct', group: 'utility', tooltip: '캐릭터가 얻는 경험치가 늘어납니다.' },
  weaponXp: { label: '무기 경험치', fmt: 'pct', group: 'utility', tooltip: '든 무기가 얻는 경험치가 늘어납니다.' },
  pickup: { label: '줍는 거리', fmt: 'range', group: 'utility', tooltip: '떨어진 것을 끌어오는 거리가 늘어납니다.' },
  harvest: { label: '수확 게이지', fmt: 'pct', group: 'utility', tooltip: '수확 게이지가 더 빨리 찹니다.' },
  cardLuck: { label: '카드 운', fmt: 'pct', group: 'utility', tooltip: '드문 카드와 높은 등급이 더 자주 나옵니다.' },
  rerolls: { label: '카드 다시 뽑기', fmt: 'num', group: 'utility', tooltip: '한 판에 카드를 다시 뽑을 수 있는 횟수가 늘어납니다.' },
  runeFind: { label: '룬 발견', fmt: 'pct', group: 'utility', tooltip: '룬이 나올 확률이 늘어납니다.' },
  potionPower: { label: '물약 효과', fmt: 'pct', group: 'utility', tooltip: '물약의 회복량이 늘어납니다.' },

  schoolBlade: { label: '참격 카드 등급', fmt: 'num', group: 'attack', tooltip: '가진 참격 카드의 효과 등급이 오릅니다. 카드마다 +2까지이고 화면에 보이는 등급은 그대로입니다.' },
  schoolSplat: { label: '파열 카드 등급', fmt: 'num', group: 'attack', tooltip: '가진 파열 카드의 효과 등급이 오릅니다. 카드마다 +2까지이고 화면에 보이는 등급은 그대로입니다.' },
  schoolFire: { label: '화염 카드 등급', fmt: 'num', group: 'element', tooltip: '가진 화염 카드의 효과 등급이 오릅니다. 카드마다 +2까지이고 화면에 보이는 등급은 그대로입니다.' },
  schoolFrost: { label: '서리 카드 등급', fmt: 'num', group: 'element', tooltip: '가진 서리 카드의 효과 등급이 오릅니다. 카드마다 +2까지이고 화면에 보이는 등급은 그대로입니다.' },
  schoolStorm: { label: '천둥 카드 등급', fmt: 'num', group: 'element', tooltip: '가진 천둥 카드의 효과 등급이 오릅니다. 카드마다 +2까지이고 화면에 보이는 등급은 그대로입니다.' },
  schoolVine: { label: '덩굴 카드 등급', fmt: 'num', group: 'element', tooltip: '가진 덩굴 카드의 효과 등급이 오릅니다. 카드마다 +2까지이고 화면에 보이는 등급은 그대로입니다.' },
  schoolAll: { label: '모든 카드 등급', fmt: 'num', group: 'utility', tooltip: '가진 모든 카드에 계열 등급처럼 더합니다. 합쳐서 카드마다 +2까지입니다.' },
};

/** 힘 1점이 네 원소 피해에 더하는 inc. 원소에는 기본 능력치가 따로 없어 무작위로 제시되는 원소 카드가 물리 카드에 크게 밀렸다 */
export const STRENGTH_ELEMENT_DMG = 0.003;

const ELEMENT_STAT: Record<Element, StatId> = { physical: 'physDmg', fire: 'fireDmg', cold: 'coldDmg', lightning: 'lightDmg', poison: 'poisonDmg' };
const ACTION_STAT: Partial<Record<HitTag, StatId>> = { basic: 'basicDmg', heavy: 'heavyDmg', whirl: 'whirlDmg', skill: 'skillDmg', ultimate: 'ultimateDmg', summon: 'summonDmg' };
/** 타격 하나가 받는 피해 증가 능력치. 모두 한 번에 더한다(꼬리표가 여럿이면 다 받는다 = ACTIONS.tags.damageStats). 조건부 vs*는 따로 더한다 */
export function damageStatsFor(element: Element, tags: readonly HitTag[], dot = false): StatId[] {
  return [...new Set<StatId>(['damage', ELEMENT_STAT[element], ...tags.flatMap((tag) => ACTION_STAT[tag] ?? []), ...(dot ? (['statusDmg'] as const) : [])])];
}
