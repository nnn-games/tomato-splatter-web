// 웨이브: 패턴 뽑기, 예산과 무리 수, 대형 11종의 자리와 등장 예고, 동시·종별 상한, 정예 승격 순번, 1~3웨이브 거리, 합친 웨이브, 남은 적.
import type { Formation, SpawnGroup, WavePattern } from '@/core/contracts';
import { clamp } from '@/core/util';
import { ELITE_RULES, FIRST_RUN, getEnemy, patternsAt, waveBudget } from '@/data/index';
import { firstCardPending, requestCard } from './cards';
import { removeEnemy, spawnEnemy } from './enemies';
import type { SimActor, SimEnemy, SimWorld } from './internal';
import { addTelegraph, aliveEnemy, emit, isUp } from './internal';

/* ───────────────────────── 0. 규칙 값(docs/07-arenas.md 웨이브 규칙) ───────────────────────── */

const TAU = Math.PI * 2;
/** 한 웨이브 총수와 동시에 살아 있는 수(특별 제외) */
const WAVE_MAX = 44;
const ALIVE_MAX = 34;
/** 어떤 대형도 영웅에게서 이 거리 안에는 나오지 않는다 */
const MIN_DIST = 8;
/** 대형별 기본 간격(같은 무리의 한 마리 사이) */
const INTERVAL: Record<Formation, number> = { gates: 0.4, ring: 0.1, clusters: 0.15, stream: 0.35, spiral: 0.3, line: 0.1, corners: 0.4, burrow: 0.3, airdrop: 0.35, escort: 0, pincer: 0.4 };
/** 등장 예고(초). 벽에서 걸어 들어오는 대형은 예고가 없다. 들판 가운데 나오는 clusters·spiral은 그림자 예고를 둔다 */
const WARN: Record<Formation, number> = { gates: 0, ring: 0.9, clusters: 0.7, stream: 0, spiral: 0.7, line: 0, corners: 0, burrow: 1, airdrop: 1.1, escort: 0, pincer: 0 };
/** 1~3웨이브: 문·벽 대형은 방향만 쓰고 이 거리(순번대로)의 바닥에서 그림자 예고 뒤 나온다 */
const EARLY = { until: 3, dists: [18, 22, 26], lineDist: 22, lineWidth: 30, warn: 0.6 } as const;
const EARLY_DIRECTIONAL: ReadonlySet<Formation> = new Set<Formation>(['gates', 'stream', 'pincer', 'line', 'corners', 'escort']);
const SHAPE = { ring: 16, clusterNear: 14, clusterFar: 26, clusterSpread: 4, spiral: 18, spiralStep: (40 * Math.PI) / 180, lineSpan: 0.8, cornerInset: 6, burrowNear: 9, burrowFar: 14, airNear: 8, airFar: 16, escortRing: 5, doorInset: 2 } as const;
/** 종별 동시 상한. 넘치는 개체는 자리가 날 때까지 미룬다(총수는 줄지 않는다) */
const SPECIES_CAPS: readonly { ids: readonly string[]; max: number; arenas?: Readonly<Record<string, number>> }[] = [
  { ids: ['N_RedBlack'], max: 4, arenas: { T04: 6, T15: 6 } },
  { ids: ['G_Metal'], max: 3 },
  { ids: ['D_FrostMage', 'R_DarkLord'], max: 2 },
  { ids: ['S_Leaf', 'D_Angel'], max: 3 },
];
/** 나온 적이 모두 죽으면 다음 무리까지 이만큼만 기다린다 */
const EMPTY_DELAY = 1;
/** 합친 웨이브: 시작 웨이브 3, 예산 배율, 둘째 패턴이 나오는 첫째의 남은 비율 */
const MERGED = { wave: 3, budget: 1.2, releaseAt: 0.5 } as const;

/** 전장 차이를 끈 실험실의 기본 웨이브(모든 전장이 같은 식을 쓴다) */
const g = (enemy: string, share: number, formation: Formation, delay = 0): SpawnGroup => ({ enemy, share, formation, delay });
const BASE_PATTERNS: readonly WavePattern[] = [
  { id: 'BASE_horde', name: '토마토 떼', weight: 10, from: 1, budget: 1, groups: [g('N_Red', 0.7, 'gates'), g('N_Cherry', 0.3, 'ring', 3)] },
  { id: 'BASE_file', name: '줄지은 떼', weight: 10, from: 1, budget: 1, groups: [g('N_Cherry', 0.6, 'stream'), g('N_Red', 0.4, 'pincer', 3)] },
  { id: 'BASE_hop', name: '뛰는 떼', weight: 9, from: 2, budget: 1, groups: [g('N_Red', 0.6, 'clusters'), g('N_RedGreen', 0.4, 'pincer', 3)] },
  { id: 'BASE_smoke', name: '멀리서 던지는 떼', weight: 9, from: 4, budget: 0.95, groups: [g('N_Red', 0.72, 'gates'), g('N_Smoke', 0.28, 'corners', 2)] },
  { id: 'BASE_wall', name: '돌머리 줄', weight: 8, from: 6, budget: 0.9, groups: [g('N_Stone', 0.35, 'line'), g('N_Red', 0.65, 'ring', 3)] },
  { id: 'BASE_charge', name: '들이받는 떼', weight: 8, from: 8, budget: 0.9, groups: [g('N_RedYellow', 0.4, 'pincer'), g('N_Red', 0.6, 'gates', 2)] },
];

/* ───────────────────────── 1. 런타임 ───────────────────────── */

interface SpawnEntry {
  enemy: string; group: number; slot: number; slotN: number; formation: Formation;
  /** 웨이브 시작부터(합친 웨이브의 둘째는 풀린 때부터) */ due: number; elite: boolean; part: 1 | 2; counted: boolean;
}
interface Birth { entry: SpawnEntry; x: number; y: number; left: number; tele: number }
interface GroupRt { cx: number[]; cy: number[]; base: number; door: number; ready: boolean }
export interface WavesRt {
  /** 직전 웨이브의 패턴 */ last: string;
  t: number; queue: SpawnEntry[]; births: Birth[]; groups: GroupRt[];
  /** 정예 순번과 밀린 승격 */ seq: number; promote: number;
  /** 웨이브마다 하나: pincer 축(0 남북·1 동서), line 벽, escort 문 */ axis: number; wall: number; escortDoor: number; /** 패턴(첫째·둘째)마다 행렬의 앞장 무리 */ escortLead: [number, number];
  /** 이 웨이브에 세는 적 가운데 사라진 수 */ gone: number;
  aliveCounted: number; pendingCounted: number;
  /** 합친 웨이브: 둘째 패턴의 등장 목록과 무리 번호의 시작 */ merged: boolean; part2: SpawnEntry[]; part1Total: number; secondBase: number; _second: WavePattern | null;
  /** 이 판에서 패턴을 처음 뽑았는가(합친 웨이브는 판의 첫 웨이브만) */ started: boolean;
}

declare module './internal' {
  interface SimWorld { waves: WavesRt }
  interface SimEnemy { /** 합친 웨이브에서 몇째 패턴의 적인가 */ wavePart?: 1 | 2 }
}

export function initWaves(w: SimWorld): void {
  w.waves = {
    last: '', t: 0, queue: [], births: [], groups: [], seq: 0, promote: 0, axis: 0, wall: 0, escortDoor: 0, escortLead: [-1, -1], gone: 0, aliveCounted: 0, pendingCounted: 0,
    merged: false, part2: [], part1Total: 0, secondBase: 0, _second: null, started: false,
  };
}

/* ───────────────────────── 2. 패턴과 예산 ───────────────────────── */

function candidates(w: SimWorld): readonly WavePattern[] {
  if (!w.lab.arenaRules) return BASE_PATTERNS.filter((p) => w.wave >= p.from && (p.to === undefined || w.wave <= p.to) && (p.every === undefined || w.wave % p.every === 0));
  return patternsAt(w._arena, w.wave);
}
function pickPattern(w: SimWorld, exclude: string): WavePattern {
  const all = candidates(w);
  const pool = all.length > 1 ? all.filter((p) => p.id !== exclude) : all;
  if (pool.length === 0) return BASE_PATTERNS[0];
  return w.rngs.wave.weighted(pool, (p) => p.weight);
}

const canElite = (id: string): boolean => {
  const def = getEnemy(id);
  return !ELITE_RULES.neverAi.includes(def.ai) && !ELITE_RULES.neverRole.includes(def.role);
};

/** 패턴 하나를 등장 목록으로 편다. 무리 수: share는 round(예산 × 패턴 배율 × share) 최소 1, count는 따로 더한다 */
function expand(w: SimWorld, p: WavePattern, mul: number, part: 1 | 2, groupBase: number, out: SpawnEntry[]): void {
  const budget = waveBudget(w.wave) * p.budget * mul;
  const counts = p.groups.map((gr) => (gr.count !== undefined ? Math.max(0, Math.floor(gr.count)) : Math.max(1, Math.round(budget * (gr.share ?? 0)))));
  // 첫 판 1웨이브와 웨이브 총수 상한은 비율 무리부터 줄인다
  const cap = w.firstRun && w.wave === 1 ? FIRST_RUN.wave1Budget : WAVE_MAX;
  let total = counts.reduce((a, b) => a + b, 0) + out.length;
  for (let guard = 0; total > cap && guard < 200; guard++) {
    let big = -1;
    for (let i = 0; i < counts.length; i++) if (p.groups[i].count === undefined && counts[i] > 1 && (big < 0 || counts[i] > counts[big])) big = i;
    if (big < 0) for (let i = 0; i < counts.length; i++) if (counts[i] > 0 && (big < 0 || counts[i] > counts[big])) big = i;
    if (big < 0) break;
    counts[big]--;
    total--;
  }
  p.groups.forEach((gr, gi) => {
    const n = counts[gi];
    const interval = gr.formation === 'escort' ? 0 : gr.interval ?? INTERVAL[gr.formation];
    // 비율 무리의 정예는 shareGroupElites까지만, 정해진 수 무리는 적은 대로
    const eliteN = gr.elite ? (gr.count !== undefined ? n : ELITE_RULES.shareGroupElites.by[gr.enemy] ?? ELITE_RULES.shareGroupElites.default) : 0;
    const counted = getEnemy(gr.enemy).role !== 'special' && getEnemy(gr.enemy).role !== 'prism';
    for (let j = 0; j < n; j++) {
      out.push({ enemy: gr.enemy, group: groupBase + gi, slot: j, slotN: n, formation: gr.formation, due: (gr.delay ?? 0) + j * interval, elite: j < eliteN && canElite(gr.enemy), part, counted });
    }
  });
}

function resetGroups(rt: WavesRt, n: number): void {
  rt.groups.length = 0;
  for (let i = 0; i < n; i++) rt.groups.push({ cx: [0, 0, 0], cy: [0, 0, 0], base: 0, door: 0, ready: false });
}

/* ───────────────────────── 3. 시작 ───────────────────────── */

/** 일반 웨이브 시작(w.wave는 이미 정해져 있다) */
export function startWave(w: SimWorld): void {
  const rt = w.waves;
  const rng = w.rngs.wave;
  clearPending(w);
  rt.t = 0;
  rt.gone = 0;
  rt.seq = 0;
  rt.promote = 0;
  rt.part2.length = 0;
  rt.secondBase = 0;
  rt._second = null;
  rt.axis = rng.int(0, 1);
  rt.wall = rng.int(0, 3);
  rt.escortDoor = rng.int(0, 3);
  rt.merged = !rt.started && w.cfg.startWave === MERGED.wave && w.wave === MERGED.wave && !w.firstRun;
  rt.started = true;

  const first = pickPattern(w, rt.last);
  const entries = rt.queue;
  expand(w, first, rt.merged ? MERGED.budget : 1, 1, 0, entries);
  let groups = first.groups.length;
  if (rt.merged) {
    const second = pickPattern(w, first.id);
    rt._second = second;
    rt.secondBase = groups;
    expand(w, second, MERGED.budget, 2, groups, rt.part2);
    groups += second.groups.length;
    promoteHeaviest(rt.part2);
    rt.last = second.id;
  } else rt.last = first.id;
  resetGroups(rt, groups);
  rt.escortLead[0] = findEscortLead(first, 0);
  rt.escortLead[1] = rt._second ? findEscortLead(rt._second, rt.secondBase) : -1;
  entries.sort((a, b) => a.due - b.due);
  rt.part1Total = 0;
  for (const e of entries) if (e.counted) rt.part1Total++;

  w.pattern = first.id;
  rt.pendingCounted = rt.part1Total;
  for (const e of rt.part2) if (e.counted) rt.pendingCounted++;
  rt.aliveCounted = countAlive(w);
  w.waveTotal = rt.pendingCounted + rt.aliveCounted;
  w.remaining = w.waveTotal;
  emit(w, { e: 'wave', wave: w.wave, pattern: first.id, ...(first.hint !== undefined ? { hint: first.hint } : {}) });
}

/** 같은 패턴의 첫 escort 무리(행렬의 앞) */
function findEscortLead(p: WavePattern, base: number): number {
  for (let i = 0; i < p.groups.length; i++) if (p.groups[i].formation === 'escort') return base + i;
  return -1;
}
/** 합친 웨이브의 둘째 패턴에서 질량이 가장 큰 일반 적 하나를 정예로 */
function promoteHeaviest(list: SpawnEntry[]): void {
  let best: SpawnEntry | null = null;
  let mass = -1;
  for (const e of list) {
    const def = getEnemy(e.enemy);
    if (def.role !== 'normal' || e.elite || !canElite(e.enemy)) continue;
    if (def.mass > mass) {
      mass = def.mass;
      best = e;
    }
  }
  if (best) best.elite = true;
}

/* ───────────────────────── 4. 한 단계 ───────────────────────── */

const caps = new Int32Array(SPECIES_CAPS.length);
let elitesAlive = 0;
let aliveAll = 0;

function capIndex(id: string): number {
  for (let i = 0; i < SPECIES_CAPS.length; i++) if (SPECIES_CAPS[i].ids.includes(id)) return i;
  return -1;
}
const capOf = (w: SimWorld, i: number): number => SPECIES_CAPS[i].arenas?.[w.cfg.arena] ?? SPECIES_CAPS[i].max;
const special = (e: SimEnemy): boolean => e.role === 'special' || e.role === 'prism';

function countAlive(w: SimWorld): number {
  let n = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    if (e.counted && aliveEnemy(e)) n++;
  }
  return n;
}
/** 동시 상한을 세는 값을 다시 모은다(태어나는 중인 것 포함) */
function tallyLive(w: SimWorld): void {
  caps.fill(0);
  elitesAlive = 0;
  aliveAll = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    if (!aliveEnemy(e) || special(e) || e.boss) continue;
    aliveAll++;
    if (e.elite.length > 0 || e.role === 'elite' || e.promoted) elitesAlive++;
    const c = capIndex(e.def);
    if (c >= 0) caps[c]++;
  }
  for (const b of w.waves.births) {
    aliveAll++;
    if (b.entry.elite || getEnemy(b.entry.enemy).role === 'elite') elitesAlive++;
    const c = capIndex(b.entry.enemy);
    if (c >= 0) caps[c]++;
  }
}

/** 동시 상한(34) 안에 자리가 있는가. 전장 규칙이 적을 일으킬 때도 묻는다 */
export function roomForEnemy(w: SimWorld): boolean {
  let n = w.waves.births.length;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    if (aliveEnemy(e) && !special(e) && !e.boss) n++;
  }
  return n < ALIVE_MAX;
}

/** 등장 대기열과 remaining 갱신. flow가 wave일 때만 불린다 */
export function stepWave(w: SimWorld, dt: number): void {
  const rt = w.waves;
  rt.t += dt;
  stepBirths(w, dt);
  releaseSecond(w);
  tallyLive(w);
  const aliveCounted = countAlive(w);
  // 나온 적이 모두 죽었으면 다음 무리의 남은 지연을 줄인다
  if (aliveCounted === 0 && rt.births.length === 0 && rt.queue.length > 0) {
    const wait = rt.queue[0].due - rt.t;
    if (wait > EMPTY_DELAY) for (const e of rt.queue) e.due -= wait - EMPTY_DELAY;
  }
  let i = 0;
  while (i < rt.queue.length) {
    const entry = rt.queue[i];
    if (entry.due > rt.t) break;
    if (aliveAll >= ALIVE_MAX) break;
    if (!admit(w, entry)) {
      i++;
      continue;
    }
    rt.queue.splice(i, 1);
    begin(w, entry);
  }
  rt.aliveCounted = countAlive(w);
  let pending = 0;
  for (const e of rt.queue) if (e.counted) pending++;
  for (const b of rt.births) if (b.entry.counted) pending++;
  for (const e of rt.part2) if (e.counted) pending++;
  rt.pendingCounted = pending;
  w.remaining = rt.aliveCounted + pending;
  w.waveTotal = Math.max(w.waveTotal, rt.gone + w.remaining);
}

/** 종별·정예 상한을 지키며 이 개체를 지금 내보낼 수 있는가. 순번 승격(8웨이브부터 9번째마다)도 여기서 정한다 */
function admit(w: SimWorld, entry: SpawnEntry): boolean {
  const rt = w.waves;
  const c = capIndex(entry.enemy);
  if (c >= 0 && caps[c] >= capOf(w, c)) return false;
  const roleElite = getEnemy(entry.enemy).role === 'elite';
  if ((entry.elite || roleElite) && elitesAlive >= ELITE_RULES.maxAlive) return false;
  rt.seq++;
  if (w.wave >= ELITE_RULES.fromWave && rt.seq % ELITE_RULES.everyNth === 0) rt.promote++;
  // 승격할 수 없는 종이거나 정예가 가득 차면 승격은 다음 개체로 미룬다
  if (!entry.elite && !roleElite && rt.promote > 0 && canElite(entry.enemy) && elitesAlive < ELITE_RULES.maxAlive) {
    entry.elite = true;
    rt.promote--;
  }
  aliveAll++;
  if (entry.elite || roleElite) elitesAlive++;
  if (c >= 0) caps[c]++;
  return true;
}

/* ───────────────────────── 5. 자리와 예고 ───────────────────────── */

const SPOT = { x: 0, y: 0 };

/** 거리를 재는 기준: 서 있는 영웅, 없으면 서 있는 동료, 없으면 가운데 */
function anchor(w: SimWorld): { x: number; y: number } {
  if (isUp(w.hero)) return w.hero;
  for (const a of w.actors) if (isUp(a)) return a;
  return w.hero;
}
const doorAngle = (door: number): number => [-Math.PI / 2, 0, Math.PI / 2, Math.PI][((door % 4) + 4) % 4];
function doorSpot(w: SimWorld, door: number, out: { x: number; y: number }): void {
  const lim = w.halfSize - SHAPE.doorInset;
  const a = doorAngle(door);
  out.x = Math.round(Math.cos(a)) * lim;
  out.y = Math.round(Math.sin(a)) * lim;
}
function cornerSpot(w: SimWorld, k: number, out: { x: number; y: number }): void {
  const lim = w.halfSize - SHAPE.cornerInset;
  const i = ((k % 4) + 4) % 4;
  // 시계 방향: 왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래
  out.x = i === 0 || i === 3 ? -lim : lim;
  out.y = i < 2 ? -lim : lim;
}
function farthestDoor(w: SimWorld, from: { x: number; y: number }): number {
  let best = 0, d = -1;
  for (let k = 0; k < 4; k++) {
    doorSpot(w, k, SPOT);
    const dd = (SPOT.x - from.x) ** 2 + (SPOT.y - from.y) ** 2;
    if (dd > d) {
      d = dd;
      best = k;
    }
  }
  return best;
}
/** 1~3웨이브: 그 방향으로 18·22·26 */
function early(w: SimWorld, from: { x: number; y: number }, tx: number, ty: number, slot: number, out: { x: number; y: number }): void {
  const a = Math.atan2(ty - from.y, tx - from.x);
  const d = EARLY.dists[slot % EARLY.dists.length];
  out.x = from.x + Math.cos(a) * d;
  out.y = from.y + Math.sin(a) * d;
}

/** 대형의 자리를 정한다. 예고 시간을 돌려준다 */
function place(w: SimWorld, entry: SpawnEntry, out: { x: number; y: number }): number {
  const rt = w.waves;
  const rng = w.rngs.wave;
  const gr = rt.groups[entry.group];
  const h = anchor(w);
  const isEarly = w.wave <= EARLY.until && EARLY_DIRECTIONAL.has(entry.formation);
  const H = w.halfSize;
  if (!gr.ready) {
    gr.ready = true;
    gr.base = rng.range(0, TAU);
    gr.door = farthestDoor(w, h);
    for (let k = 0; k < 3; k++) {
      const a = gr.base + (k * TAU) / 3 + rng.range(-0.4, 0.4);
      const d = rng.range(SHAPE.clusterNear, SHAPE.clusterFar);
      gr.cx[k] = h.x + Math.cos(a) * d;
      gr.cy[k] = h.y + Math.sin(a) * d;
    }
  }
  switch (entry.formation) {
    case 'gates':
      doorSpot(w, entry.slot, out);
      if (isEarly) early(w, h, out.x, out.y, entry.slot, out);
      else if (Math.abs(out.y) > Math.abs(out.x)) out.x += rng.range(-2, 2);
      else out.y += rng.range(-2, 2);
      break;
    case 'stream':
      doorSpot(w, gr.door, out);
      if (isEarly) early(w, h, out.x, out.y, entry.slot, out);
      break;
    case 'pincer':
      doorSpot(w, rt.axis + (entry.slot % 2) * 2, out);
      if (isEarly) early(w, h, out.x, out.y, entry.slot >> 1, out);
      break;
    case 'corners':
      cornerSpot(w, entry.slot, out);
      if (isEarly) early(w, h, out.x, out.y, entry.slot >> 2, out);
      break;
    case 'line': {
      const t = entry.slotN <= 1 ? 0 : (entry.slot / (entry.slotN - 1)) * 2 - 1;
      const a = doorAngle(rt.wall);
      const nx = Math.round(Math.cos(a)), ny = Math.round(Math.sin(a));
      if (isEarly) {
        const half = EARLY.lineWidth / 2;
        out.x = h.x + nx * EARLY.lineDist - ny * t * half;
        out.y = h.y + ny * EARLY.lineDist + nx * t * half;
      } else {
        const lim = H - SHAPE.doorInset, span = H * SHAPE.lineSpan;
        out.x = nx !== 0 ? nx * lim : t * span;
        out.y = ny !== 0 ? ny * lim : t * span;
      }
      break;
    }
    case 'escort': {
      doorSpot(w, rt.escortDoor, out);
      if (isEarly) early(w, h, out.x, out.y, 1, out);
      const leadGroup = rt.escortLead[entry.part - 1];
      if (entry.group !== leadGroup || entry.slotN > 1) {
        // 행렬: 앞장(첫 escort 무리)의 둘레 반경 5
        const lead = entry.group === leadGroup;
        const r = lead ? 1.5 : SHAPE.escortRing;
        const a = ((entry.slot + (lead ? 0 : 0.5)) / Math.max(1, entry.slotN)) * TAU + (lead ? 0 : entry.group * 0.7);
        out.x += Math.cos(a) * r;
        out.y += Math.sin(a) * r;
      }
      break;
    }
    case 'ring': {
      const a = gr.base + (entry.slot / Math.max(1, entry.slotN)) * TAU;
      out.x = h.x + Math.cos(a) * SHAPE.ring;
      out.y = h.y + Math.sin(a) * SHAPE.ring;
      break;
    }
    case 'clusters': {
      const k = entry.slot % 3;
      const a = rng.range(0, TAU), r = Math.sqrt(rng.next()) * SHAPE.clusterSpread;
      out.x = gr.cx[k] + Math.cos(a) * r;
      out.y = gr.cy[k] + Math.sin(a) * r;
      break;
    }
    case 'spiral': {
      const a = gr.base + entry.slot * SHAPE.spiralStep;
      out.x = h.x + Math.cos(a) * SHAPE.spiral;
      out.y = h.y + Math.sin(a) * SHAPE.spiral;
      break;
    }
    case 'burrow': {
      const a = rng.range(0, TAU), d = rng.range(SHAPE.burrowNear, SHAPE.burrowFar);
      out.x = h.x + Math.cos(a) * d;
      out.y = h.y + Math.sin(a) * d;
      break;
    }
    case 'airdrop': {
      const a = rng.range(0, TAU), d = rng.range(SHAPE.airNear, SHAPE.airFar);
      out.x = h.x + Math.cos(a) * d;
      out.y = h.y + Math.sin(a) * d;
      break;
    }
  }
  keepClear(w, out, getEnemy(entry.enemy).radius);
  return isEarly ? EARLY.warn : WARN[entry.formation];
}

/** 벽 안으로 넣고, 영웅에게서 8 안이면 바깥으로 밀어낸다(벽에 막히면 벽을 따라 돈다) */
function keepClear(w: SimWorld, p: { x: number; y: number }, radius: number): void {
  const lim = w.halfSize - radius - 0.5;
  p.x = clamp(p.x, -lim, lim);
  p.y = clamp(p.y, -lim, lim);
  for (let tries = 0; tries < 8; tries++) {
    let near: SimActor | null = null;
    let nd = MIN_DIST;
    for (const a of w.actors) {
      if (!isUp(a)) continue;
      const d = Math.hypot(p.x - a.x, p.y - a.y);
      if (d < nd) {
        nd = d;
        near = a;
      }
    }
    if (!near) return;
    let ang = nd > 0.01 ? Math.atan2(p.y - near.y, p.x - near.x) : w.rngs.wave.range(0, TAU);
    ang += tries * (Math.PI / 4) * (tries % 2 === 0 ? 1 : -1);
    p.x = clamp(near.x + Math.cos(ang) * (MIN_DIST + 0.5), -lim, lim);
    p.y = clamp(near.y + Math.sin(ang) * (MIN_DIST + 0.5), -lim, lim);
  }
}

/** 예고가 있으면 바닥에 원을 띄우고 기다린다. 없으면 바로 나온다 */
function begin(w: SimWorld, entry: SpawnEntry): void {
  const warn = place(w, entry, SPOT);
  if (warn <= 0) {
    spawn(w, entry, SPOT.x, SPOT.y);
    return;
  }
  const def = getEnemy(entry.enemy);
  const t = addTelegraph(w, 'enemy', 0, 'circle', SPOT.x, SPOT.y, warn, 'physical');
  t.radius = def.radius + 0.6;
  w.waves.births.push({ entry, x: SPOT.x, y: SPOT.y, left: warn, tele: t.id });
}

function stepBirths(w: SimWorld, dt: number): void {
  const list = w.waves.births;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    b.left -= dt;
    if (b.left > 0) {
      list[n++] = b;
      continue;
    }
    // 예고가 끝날 때 영웅이 그 자리에 서 있으면 비켜 나온다
    SPOT.x = b.x;
    SPOT.y = b.y;
    keepClear(w, SPOT, getEnemy(b.entry.enemy).radius);
    spawn(w, b.entry, SPOT.x, SPOT.y);
  }
  list.length = n;
}

function spawn(w: SimWorld, entry: SpawnEntry, x: number, y: number): void {
  const e = spawnEnemy(w, entry.enemy, x, y, { origin: 'wave', elite: entry.elite, counted: entry.counted });
  e.wavePart = entry.part;
  if (e.role === 'special') emit(w, { e: 'arena', what: 'golden', x: e.x, y: e.y });
  else if (e.role === 'prism') emit(w, { e: 'arena', what: 'prism', x: e.x, y: e.y });
}

/** 합친 웨이브: 첫째의 남은 적이 절반 이하가 되면 첫 카드를 고른 뒤 둘째를 푼다 */
function releaseSecond(w: SimWorld): void {
  const rt = w.waves;
  if (!rt.merged || rt.part2.length === 0) return;
  let left = 0;
  for (const e of rt.queue) if (e.part === 1 && e.counted) left++;
  for (const b of rt.births) if (b.entry.part === 1 && b.entry.counted) left++;
  for (const e of w.enemies) if (e.wavePart === 1 && e.counted && aliveEnemy(e)) left++;
  if (left > rt.part1Total * MERGED.releaseAt) return;
  if (firstCardPending(w)) {
    requestCard(w);
    return;
  }
  for (const e of rt.part2) {
    e.due += rt.t;
    rt.queue.push(e);
  }
  rt.part2.length = 0;
  rt.queue.sort((a, b) => a.due - b.due);
  const p = rt._second;
  if (p) {
    w.pattern = p.id;
    emit(w, { e: 'wave', wave: w.wave, pattern: p.id, ...(p.hint !== undefined ? { hint: p.hint } : {}) });
  }
}

/* ───────────────────────── 6. 끝 ───────────────────────── */

/** 남은 적과 남은 등장이 0 */
export function waveDone(w: SimWorld): boolean {
  const rt = w.waves;
  return rt.queue.length === 0 && rt.births.length === 0 && rt.part2.length === 0 && rt.pendingCounted === 0 && rt.aliveCounted === 0 && countAlive(w) === 0;
}

/** 이 적이 이 웨이브의 마지막 세는 적인가(처치 순서에서 waves.onEnemyGone보다 먼저 묻는다) */
export function lastOfWave(w: SimWorld, e: SimEnemy): boolean {
  if (w.flow !== 'wave' || !e.counted) return false;
  const rt = w.waves;
  if (rt.queue.length > 0 || rt.births.length > 0 || rt.part2.length > 0) return false;
  for (let i = 0; i < w.enemies.length; i++) {
    const o = w.enemies[i];
    if (o !== e && o.counted && aliveEnemy(o)) return false;
  }
  return true;
}

function clearPending(w: SimWorld): void {
  const rt = w.waves;
  for (const b of rt.births) for (const t of w.telegraphs) if (t.id === b.tele) t.gone = true;
  rt.births.length = 0;
  rt.queue.length = 0;
  rt.part2.length = 0;
}

/** 웨이브(보스전 포함)가 끝났다. 대기열과 세지 않는 남은 적을 정리한다. 황금·알록달록이는 제 수명대로 남는다 */
export function endWave(w: SimWorld): void {
  const rt = w.waves;
  clearPending(w);
  rt.aliveCounted = 0;
  rt.pendingCounted = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    if (aliveEnemy(e) && !e.counted && !e.boss && !special(e)) removeEnemy(w, e);
  }
  w.remaining = 0;
}

/** 적이 죽거나 떠났다 */
export function onEnemyGone(w: SimWorld, e: SimEnemy): void {
  if (e.counted && w.flow === 'wave') w.waves.gone++;
  if (e.role === 'special' && e.hp > 0) emit(w, { e: 'arena', what: 'goldenGone', x: e.x, y: e.y });
}
