// 카드 게이지와 제시: 파티 공동 처치 게이지, 첫 제시(방향 셋), 이후 세 장(주 방향·가진 카드의 등급이나 융합·자유), 융합 보장, 다시 뽑기·건너뛰기·운,
// 고른 카드의 등급·E칸 기술·공명. 카드의 능력치·발동·변형은 stats.refreshBuild가 출처로 모은다.
import type { CardDef, CardOffer, School } from '@/core/contracts';
import { SCHOOLS } from '@/core/contracts';
import { clamp, stat } from '@/core/util';
import { CARDS, DB, FIRST_RUN, LABELS, SCHOOL_OFFER, SCHOOL_STAT, cardSchools, cardsOf, getCard, openFusions, waveBudget } from '@/data/index';
import { healActor } from './combat';
import type { SimWorld } from './internal';
import { canOffer, emit, grantGrace } from './internal';
import { derived, refreshBuild, schoolCount } from './stats';

/* ───────────────────────── 0. 규칙 값 ───────────────────────── */

/** 헌장: 첫 카드 뒤에는 1.5~2웨이브마다 한 번. 처치 단위(KILL_UNITS)로 그 웨이브 예산의 이만큼을 채우면 열린다 */
export const WAVES_PER_CARD = 1.6;
/** 처치 하나가 채우는 단위. 패턴이 부른 소환물은 제값, 주인이 부른 소환물은 덜 준다 */
export const KILL_UNITS: Readonly<Record<'normal' | 'ranged' | 'elite' | 'special' | 'prism' | 'boss' | 'minion' | 'summoned', number>> = {
  normal: 1, ranged: 1, elite: 3, special: 2, prism: 0, boss: 4, minion: 1, summoned: 0.25,
};
/** 건너뛰면 최대 생명력의 이 비율을 회복한다 */
export const SKIP_HEAL_PCT = 0.3;
/** 첫 카드는 바로 손이 달라져야 한다(기술·변형) */
const FIRST_KINDS: readonly CardDef['kind'][] = ['skill', 'boon'];
/** 최근 판에서 고른 주 방향은 첫 제시에서 덜 나온다 */
const LAST_SCHOOL_MUL = 0.35;
/** 조건을 채운 융합이 이만큼 이어서 보이지 않으면 다음 제시에 반드시 넣는다 */
const FUSION_MISSES = 2;
/** 쌓아 둘 수 있는 게이지(제시를 기다리는 동안) */
const GAUGE_HOLD = 2;
/** 공명이 열리는 장 수 */
const RESONANCE_AT: readonly number[] = [2, 4, 6];

/* ───────────────────────── 1. 런타임 ───────────────────────── */

export interface CardsRt {
  /** 쌓인 처치 단위와 다음 제시까지 필요한 단위 */ units: number; need: number;
  /** 첫 제시를 한 번 열었는가 */ firstOffered: boolean;
  /** 다른 모듈이 요청한 제시(합친 웨이브의 첫 카드) */ force: boolean;
  /** 이 판에 쓴 다시 뽑기와 남은 무료 첫 다시 뽑기 */ used: number; freeLeft: number;
  /** 조건을 채운 융합이 연달아 보이지 않은 제시 수, 채운 순서 */ fusionMiss: number; fusionOrder: string[];
  /** 지금 제시에서 보장한 융합(다시 뽑아도 남긴다). 없으면 '' */ guaranteed: string;
  /** 첫 제시에서 장비가 보장한 계열. 없으면 null */ top: School | null;
  /** 닫힌 제시 수(고르거나 건너뜀). 동료는 제시마다 따로 한 장 고른다 */ closed: number;
}

declare module './internal' {
  interface SimWorld { cardsRt: CardsRt }
}

export function initCards(w: SimWorld): void {
  w.cardsRt = { units: 0, need: 1, firstOffered: false, force: false, used: 0, freeLeft: SCHOOL_OFFER.freeFirstRerolls, fusionMiss: 0, fusionOrder: [], guaranteed: '', top: null, closed: 0 };
  w.cardGauge = 0;
  if (!w.lab.cards) w.pendingOffers = 0;
}

/* ───────────────────────── 2. 게이지 ───────────────────────── */

/** 지금 제시까지 필요한 처치 단위 */
function needUnits(w: SimWorld): number {
  const rt = w.cardsRt;
  if (!rt.firstOffered) {
    // 첫 카드: 보통 판은 그 웨이브의 적을 모두 잡을 때, 처음 하는 사람의 첫 판은 cardByWave 웨이브의 가운데쯤
    if (w.firstRun) return FIRST_RUN.wave1Budget + Math.ceil(waveBudget(FIRST_RUN.cardByWave) / 2);
    return Math.max(1, w.waveTotal);
  }
  return Math.max(1, WAVES_PER_CARD * waveBudget(Math.max(1, w.wave)));
}

/** 처치가 채우는 게이지. amount는 이미 참여 몫을 곱한 처치 단위다 */
export function addCardGauge(w: SimWorld, amount: number): void {
  if (!w.lab.cards || !(amount > 0)) return;
  const rt = w.cardsRt;
  rt.need = needUnits(w);
  rt.units = Math.min(rt.units + amount, rt.need * GAUGE_HOLD);
  w.cardGauge = clamp(rt.units / rt.need, 0, 1);
}

/** 첫 카드를 아직 열지 않았다(합친 웨이브가 둘째 패턴 전에 묻는다) */
export const firstCardPending = (w: SimWorld): boolean => w.lab.cards && !w.cardsRt.firstOffered && w.school === null;
/** 다음 단계 끝에 제시를 연다 */
export function requestCard(w: SimWorld): void {
  if (w.lab.cards) w.cardsRt.force = true;
}

/** 제시할 것이 있으면 w.offer를 연다(pendingOffers가 있으면 하나 줄인다). 단계 맨 끝에 한 번 불린다 */
export function stepCards(w: SimWorld, _dt: number): void {
  const rt = w.cardsRt;
  if (!w.lab.cards) {
    w.pendingOffers = 0;
    w.cardGauge = 0;
    return;
  }
  rt.need = needUnits(w);
  w.cardGauge = clamp(rt.units / rt.need, 0, 1);
  if (!canOffer(w)) return;
  if (w.pendingOffers > 0) {
    w.pendingOffers--;
    open(w);
    return;
  }
  if (rt.force) {
    rt.force = false;
    open(w);
    return;
  }
  const firstDue = !rt.firstOffered && w.flow === 'clear' && (!w.firstRun || w.wave >= FIRST_RUN.cardByWave);
  if (firstDue) {
    rt.units = Math.max(0, rt.units - rt.need);
    open(w);
    return;
  }
  if (rt.units >= rt.need) {
    rt.units -= rt.need;
    open(w);
  }
}

/* ───────────────────────── 3. 후보 ───────────────────────── */

function heldRanks(w: SimWorld): Map<string, number> {
  const m = new Map<string, number>();
  for (const c of w.hero.cards) m.set(c.id, c.rank);
  return m;
}
/** 지금 제시할 수 있는 카드인가. 융합은 조건을 채웠고 아직 없을 때 */
function eligible(w: SimWorld, card: CardDef, held: ReadonlyMap<string, number>, fusions: ReadonlySet<string>): boolean {
  if ((card.minWave ?? 0) > w.wave) return false;
  if (card.classes !== undefined && !card.classes.includes(w.hero.build.weapon.weaponClass)) return false;
  if (card.kind === 'fusion') return fusions.has(card.id);
  return (held.get(card.id) ?? 0) < card.maxRank;
}
/** 무게. 카드 운은 드문 카드·가진 카드의 등급·융합을 더 자주 보인다 */
function weightOf(w: SimWorld, card: CardDef, held: ReadonlyMap<string, number>): number {
  const luck = Math.max(0, derived(w, w.hero).cardLuck);
  const lucky = held.has(card.id) || card.kind === 'fusion' || card.weight < 10;
  return card.weight * (lucky ? 1 + luck : 1);
}
function pickFrom(w: SimWorld, pool: CardDef[], held: ReadonlyMap<string, number>): CardDef | null {
  if (pool.length === 0) return null;
  return w.rngs.card.weighted(pool, (c) => weightOf(w, c, held));
}
const entry = (card: CardDef, held: ReadonlyMap<string, number>): CardOffer['cards'][number] => {
  const rank = held.get(card.id) ?? 0;
  return { id: card.id, rank: Math.min(card.maxRank, rank + 1), isNew: rank === 0, fusion: card.kind === 'fusion' };
};

/** 장비의 계열 등급이 가장 큰 계열. schoolAll은 세지 않고, 모두 0이면 null, 같으면 그 가운데 무작위 */
function topSchool(w: SimWorld): School | null {
  if (!SCHOOL_OFFER.guaranteeTop) return null;
  const sheet = w.hero.build.sheet;
  let best = 0;
  const tied: School[] = [];
  for (const s of SCHOOLS) {
    const v = stat(sheet, SCHOOL_STAT[s]);
    if (v > best + 1e-9) {
      best = v;
      tied.length = 0;
      tied.push(s);
    } else if (v > 0 && Math.abs(v - best) <= 1e-9) tied.push(s);
  }
  return best > 0 ? w.rngs.card.pick(tied) : null;
}

function shuffle<T>(w: SimWorld, list: T[]): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = w.rngs.card.int(0, i);
    const t = list[i];
    list[i] = list[j];
    list[j] = t;
  }
}

/** 첫 제시: 방향 셋과 계열마다 카드 한 장. keep이 있으면 그 계열은 그대로 둔다 */
function buildFirst(w: SimWorld, keep: School | null): Pick<CardOffer, 'schools' | 'cards'> {
  const rt = w.cardsRt;
  const held = heldRanks(w);
  const fusions = new Set<string>();
  const schools: School[] = [];
  if (keep !== null) schools.push(keep);
  const rest = SCHOOLS.filter((s) => s !== keep);
  while (schools.length < 3 && rest.length > 0) {
    const s = w.rngs.card.weighted(rest, (x) => (w.cfg.lastSchools.includes(x) ? LAST_SCHOOL_MUL : 1));
    rest.splice(rest.indexOf(s), 1);
    schools.push(s);
  }
  shuffle(w, schools);
  const out: Pick<CardOffer, 'schools' | 'cards'> = { schools: [], cards: [] };
  for (const s of schools) {
    const pool = cardsOf(s).filter((c) => eligible(w, c, held, fusions));
    const first = pool.filter((c) => FIRST_KINDS.includes(c.kind));
    const card = pickFrom(w, first.length > 0 ? first : pool, held);
    if (!card) continue;
    out.schools.push(s);
    out.cards.push(entry(card, held));
  }
  rt.guaranteed = '';
  return out;
}

/** 이후 제시(판정집 27): 주 방향 하나, 가진 카드의 등급이나 융합 하나, 자유 하나 */
function buildNext(w: SimWorld): CardOffer['cards'] {
  const rt = w.cardsRt;
  const held = heldRanks(w);
  const open = new Set(openFusions(held).map((f) => f.id));
  const taken = new Set<string>();
  const out: CardDef[] = [];
  const add = (c: CardDef | null): void => {
    if (c && !taken.has(c.id)) {
      taken.add(c.id);
      out.push(c);
    }
  };
  const ok = (c: CardDef): boolean => !taken.has(c.id) && eligible(w, c, held, open);
  const free = (): CardDef[] => CARDS.filter(ok);

  // 보장된 융합: 먼저 채운 것부터
  let fusion: CardDef | null = null;
  if (rt.guaranteed !== '' && open.has(rt.guaranteed)) fusion = getCard(rt.guaranteed);
  else if (rt.fusionMiss >= FUSION_MISSES) {
    const id = rt.fusionOrder.find((f) => open.has(f) && eligible(w, getCard(f), held, open));
    if (id !== undefined) fusion = getCard(id);
  }
  rt.guaranteed = fusion ? fusion.id : '';

  // 주 방향
  const main = w.school !== null ? cardsOf(w.school).filter(ok) : [];
  add(pickFrom(w, main.length > 0 ? main : free(), held));
  // 가진 카드의 등급이나 융합
  if (fusion) add(fusion);
  else {
    const mine = CARDS.filter((c) => ok(c) && (held.has(c.id) || c.kind === 'fusion'));
    add(pickFrom(w, mine.length > 0 ? mine : free(), held));
  }
  // 자유
  add(pickFrom(w, free(), held));
  while (out.length < 3) {
    const more = free();
    if (more.length === 0) break;
    add(pickFrom(w, more, held));
  }
  shuffle(w, out);
  return out.map((c) => entry(c, held));
}

/* ───────────────────────── 4. 제시 열기·다시 뽑기·고르기 ───────────────────────── */

function rerollsLeft(w: SimWorld): number {
  return Math.max(0, derived(w, w.hero).rerolls - w.cardsRt.used);
}

function open(w: SimWorld): void {
  const rt = w.cardsRt;
  const first = w.school === null;
  rt.firstOffered = true;
  let offer: CardOffer;
  if (first) {
    rt.top = topSchool(w);
    const body = buildFirst(w, rt.top);
    offer = { first: true, schools: body.schools, cards: body.cards, rerollsLeft: rerollsLeft(w), freeReroll: rt.freeLeft > 0 };
  } else {
    rt.guaranteed = '';
    const held = heldRanks(w);
    const open = new Set(openFusions(held).map((f) => f.id));
    const anyOpen = [...open].some((id) => eligible(w, getCard(id), held, open));
    const cards = buildNext(w);
    // 보장 셈은 실제 제시만 센다(다시 뽑기는 세지 않는다)
    if (cards.some((c) => c.fusion)) rt.fusionMiss = 0;
    else if (anyOpen) rt.fusionMiss++;
    offer = { first: false, schools: [], cards, rerollsLeft: rerollsLeft(w), freeReroll: false };
  }
  if (offer.cards.length === 0) {
    // 더 올릴 카드가 하나도 없다: 제시 대신 건너뛰기의 회복을 준다
    skipHeal(w);
    return;
  }
  w.offer = offer;
  emit(w, { e: 'cardOffer' });
}

export function rerollOffer(w: SimWorld): boolean {
  const offer = w.offer;
  if (offer === null) return false;
  const rt = w.cardsRt;
  if (offer.first) {
    const free = rt.freeLeft > 0;
    if (!free && rerollsLeft(w) <= 0) return false;
    if (free) rt.freeLeft--;
    else rt.used++;
    // 무료 다시 뽑기는 장비가 보장한 계열을 남기고 나머지 둘만 바꾼다
    const body = buildFirst(w, rt.top);
    w.offer = { first: true, schools: body.schools, cards: body.cards, rerollsLeft: rerollsLeft(w), freeReroll: rt.freeLeft > 0 };
    return true;
  }
  if (rerollsLeft(w) <= 0) return false;
  rt.used++;
  w.offer = { first: false, schools: [], cards: buildNext(w), rerollsLeft: rerollsLeft(w), freeReroll: false };
  return true;
}

export function chooseCard(w: SimWorld, index: number): void {
  const offer = w.offer;
  if (offer === null) return;
  const pick = offer.cards[index];
  if (pick === undefined) return;
  if (offer.first) {
    const s = offer.schools[index] ?? cardSchools(getCard(pick.id))[0];
    w.school = s;
    emit(w, { e: 'toast', text: LABELS.run.schoolPick.replace('{school}', DB.schools[s].name) });
  }
  takeCard(w, pick.id);
  w.cardsRt.guaranteed = '';
  w.cardsRt.closed++;
  w.offer = null;
  grantGrace(w);
}

export function skipOffer(w: SimWorld): void {
  if (w.offer === null) return;
  w.offer = null;
  w.cardsRt.guaranteed = '';
  w.cardsRt.closed++;
  skipHeal(w);
  grantGrace(w);
}

function skipHeal(w: SimWorld): void {
  const h = w.hero;
  if (h.dead || h.life <= 0) return;
  healActor(w, h, derived(w, h).maxLife * SKIP_HEAL_PCT, 'card');
}

/** 카드를 얻는다: 등급, E칸 기술(가장 나중에 고른 기술), 공명, 융합 순서 */
export function takeCard(w: SimWorld, id: string): void {
  const h = w.hero;
  const def = getCard(id);
  const schools = cardSchools(def);
  const before = schools.map((s) => schoolCount(h, s));
  const held = h.cards.find((c) => c.id === id);
  const rank = held ? Math.min(def.maxRank, held.rank + 1) : 1;
  if (held) held.rank = rank;
  else h.cards.push({ id, rank: 1 });
  if (def.kind === 'skill') h.skillCard = id;
  refreshBuild(w, h);
  w.tally.cardsTaken.push(id);
  emit(w, { e: 'cardTaken', id, rank });
  schools.forEach((s, i) => {
    const now = schoolCount(h, s);
    for (const at of RESONANCE_AT) if (before[i] < at && now >= at && DB.resonances.has(`${s}:${at}`)) emit(w, { e: 'resonance', school: s, count: at });
  });
  const rt = w.cardsRt;
  for (const f of openFusions(heldRanks(w))) if (!rt.fusionOrder.includes(f.id)) rt.fusionOrder.push(f.id);
}

/** 화면용: 가진 등급(없으면 0) */
export function cardView(w: SimWorld, id: string): { def: CardDef; rank: number } {
  return { def: getCard(id), rank: w.hero.cards.find((c) => c.id === id)?.rank ?? 0 };
}
