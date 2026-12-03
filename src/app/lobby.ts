// 로비 장면: 이동과 충돌, NPC와 대사, 배회하는 사람들, 허수아비, 포탈 모집과 투표. 그림은 render가, 저장 변경은 actions가 맡는다.
import type { ActorBuild, AllySetup, PlayerInput, Rng, SaveData, WeaponClass } from '@/core/contracts';
import { createRng, hashString } from '@/core/rng';
import { angleDiff, clamp } from '@/core/util';
import {
  ACTIONS, basesOf, COMPANIONS, ECONOMY, getArena, LABELS, LOBBY, recommendedLevel, startWaveOptions, STYLE_LINES, UNLOCK, WEAPON_CLASS_DEFS, WEAPON_CLASS_NAME,
  type Blocker, type CompanionDef, type LobbyNpc, type NpcCondition,
} from '@/data';
import type { LobbyPrompt, PortalView, QueueView } from './contract';
import type { LobbyActor, LobbyState } from './lobbyTypes';
import type { QueueGuest } from '@/meta';
import { fill } from './store';

/* ───────────────────────── 1. 바닥과 길 ───────────────────────── */

const BODY = 0.85;
const inFloors = (x: number, y: number): boolean => {
  for (const f of LOBBY.floors) if (Math.abs(x - f.x) <= f.w / 2 && Math.abs(y - f.y) <= f.h / 2) return true;
  return false;
};
const onFloor = (x: number, y: number, r: number): boolean =>
  x - r >= LOBBY.bounds.minX && x + r <= LOBBY.bounds.maxX && y - r >= LOBBY.bounds.minY && y + r <= LOBBY.bounds.maxY && inFloors(x - r, y) && inFloors(x + r, y) && inFloors(x, y - r) && inFloors(x, y + r);
function overlaps(b: Blocker, x: number, y: number, r: number): boolean {
  if (b.kind === 'circle') return (x - b.x) ** 2 + (y - b.y) ** 2 < (b.r + r) ** 2;
  return Math.abs(x - b.x) < b.w / 2 + r && Math.abs(y - b.y) < b.h / 2 + r;
}
function free(x: number, y: number, r: number): boolean {
  if (!onFloor(x, y, r)) return false;
  for (const b of LOBBY.blockers) if (overlaps(b, x, y, r)) return false;
  return true;
}
/** 겹친 시설 밖으로 밀어낸다 */
function pushOut(p: { x: number; y: number }, r: number): void {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const b of LOBBY.blockers) {
      if (!overlaps(b, p.x, p.y, r)) continue;
      moved = true;
      if (b.kind === 'circle') {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const d = Math.hypot(dx, dy);
        const k = (b.r + r + 1e-3) / (d > 1e-4 ? d : 1);
        p.x = b.x + (d > 1e-4 ? dx * k : b.r + r);
        p.y = b.y + (d > 1e-4 ? dy * k : 0);
      } else {
        const ox = b.w / 2 + r - Math.abs(p.x - b.x);
        const oy = b.h / 2 + r - Math.abs(p.y - b.y);
        if (ox < oy) p.x += (p.x >= b.x ? 1 : -1) * (ox + 1e-3);
        else p.y += (p.y >= b.y ? 1 : -1) * (oy + 1e-3);
      }
    }
    if (!moved) return;
  }
}
const spot = { x: 0, y: 0 };
/** 미끄러지며 움직인다. 움직인 거리를 준다 */
function slide(a: { x: number; y: number }, dx: number, dy: number, r: number): number {
  const x0 = a.x;
  const y0 = a.y;
  const tries: readonly (readonly [number, number])[] = [[dx, dy], [dx, 0], [0, dy]];
  for (const [mx, my] of tries) {
    if (mx === 0 && my === 0) continue;
    spot.x = x0 + mx;
    spot.y = y0 + my;
    pushOut(spot, r);
    if (!free(spot.x, spot.y, r * 0.98)) continue;
    a.x = spot.x;
    a.y = spot.y;
    return Math.hypot(a.x - x0, a.y - y0);
  }
  return 0;
}

const CELL = 1.5;
const COLS = Math.ceil((LOBBY.bounds.maxX - LOBBY.bounds.minX) / CELL);
const ROWS = Math.ceil((LOBBY.bounds.maxY - LOBBY.bounds.minY) / CELL);
const cellX = (i: number): number => LOBBY.bounds.minX + ((i % COLS) + 0.5) * CELL;
const cellY = (i: number): number => LOBBY.bounds.minY + (Math.floor(i / COLS) + 0.5) * CELL;
const cellAt = (x: number, y: number): number =>
  clamp(Math.floor((y - LOBBY.bounds.minY) / CELL), 0, ROWS - 1) * COLS + clamp(Math.floor((x - LOBBY.bounds.minX) / CELL), 0, COLS - 1);
const STEPS: readonly (readonly [number, number, number])[] = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];

/** 목적지마다 거리 지도를 한 번 만들어 두고 모두가 나눠 쓴다 */
class Paths {
  private readonly open = new Uint8Array(COLS * ROWS);
  private readonly maps = new Map<number, Uint16Array>();
  constructor() {
    for (let i = 0; i < this.open.length; i++) this.open[i] = free(cellX(i), cellY(i), BODY) ? 1 : 0;
  }
  private nearestOpen(x: number, y: number): number {
    const at = cellAt(x, y);
    if (this.open[at]) return at;
    let best = at;
    let bestD = Infinity;
    for (let i = 0; i < this.open.length; i++) {
      if (!this.open[i]) continue;
      const d = (cellX(i) - x) ** 2 + (cellY(i) - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }
  private map(goal: number): Uint16Array {
    const known = this.maps.get(goal);
    if (known) return known;
    const dist = new Uint16Array(this.open.length).fill(65535);
    const queue: number[] = [goal];
    dist[goal] = 0;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head];
      const cx = i % COLS;
      const cy = Math.floor(i / COLS);
      for (const [dx, dy, cost] of STEPS) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
        const j = ny * COLS + nx;
        if (!this.open[j]) continue;
        // 모서리를 비스듬히 지나지 않는다.
        if (dx !== 0 && dy !== 0 && (!this.open[cy * COLS + nx] || !this.open[ny * COLS + cx])) continue;
        const d = dist[i] + cost;
        if (d < dist[j]) {
          dist[j] = d;
          queue.push(j);
        }
      }
    }
    this.maps.set(goal, dist);
    return dist;
  }
  /** 목적지로 가는 방향(단위 벡터). 다 왔으면 null */
  dir(x: number, y: number, gx: number, gy: number, near: number, out: { x: number; y: number }): boolean {
    const d = Math.hypot(gx - x, gy - y);
    if (d <= near) return false;
    let tx = gx;
    let ty = gy;
    if (d > CELL * 2) {
      const dist = this.map(this.nearestOpen(gx, gy));
      let i = this.nearestOpen(x, y);
      // 두 칸 앞을 보고 걸으면 격자 꺾임이 덜 보인다.
      for (let step = 0; step < 2; step++) {
        const cx = i % COLS;
        const cy = Math.floor(i / COLS);
        let best = i;
        for (const [dx, dy] of STEPS) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
          const j = ny * COLS + nx;
          if (dist[j] < dist[best]) best = j;
        }
        if (best === i) break;
        i = best;
      }
      if (dist[i] < 65535) {
        tx = cellX(i);
        ty = cellY(i);
      }
    }
    const l = Math.hypot(tx - x, ty - y) || 1;
    out.x = (tx - x) / l;
    out.y = (ty - y) / l;
    return true;
  }
}

/* ───────────────────────── 2. 모집 ───────────────────────── */

/** 모집과 장면이 앱에 묻는 것 */
export interface LobbyHooks {
  save(): SaveData;
  build(): ActorBuild | null;
  shieldOn(): boolean;
  labOn(): boolean;
  runsPlayed(): number;
  bossBest(arena: string, rank: 0 | 1 | 2): number;
  rankOpen(arena: string, rank: 0 | 1 | 2): boolean;
  /** 이번 모집에 올 동료와 시각 */
  guests(rng: Rng, seconds: number): QueueGuest[];
  voteOf(rng: Rng, guest: QueueGuest, candidates: readonly string[], heroVote: string | null): string | null;
  outcome(rng: Rng, votes: readonly (string | null)[], candidates: readonly string[]): string;
  npcState(): Record<NpcCondition, boolean>;
  sfx(id: string, x?: number, y?: number, volume?: number): void;
  prompt(p: LobbyPrompt | null): void;
  queueChanged(view: QueueView | null): void;
  /** 대기 구역에 들어섰다 */
  entered(portal: 0 | 1 | 2): void;
  depart(trip: Trip): void;
  /** 권장 레벨보다 많이 낮을 때 되묻는다. 답이 오기 전까지 모집 시계가 멈춘다 */
  ask(text: string, yes: () => void, no: () => void): void;
}
export interface Trip { arena: string; rank: 0 | 1 | 2; startWave: number; party: AllySetup[] }

interface Member { guest: QueueGuest; setup: AllySetup; joined: boolean; vote: string | null; line: string | undefined; lineLeft: number; actor: LobbyActor | null }

/** 투표가 끝나고 결과를 보여 주는 시간 */
const OUTCOME_SEC = 1.6;
const LINE_SEC = 4;

class QueueRun {
  readonly members: Member[] = [];
  readonly open: string[];
  left: number;
  myVote: string | null = null;
  rank: 0 | 1 | 2 = 0;
  startWave = 1;
  outcome: string | null = null;
  private t = 0;
  private outcomeT = 0;
  private asking = false;
  private done = false;
  private lastTick = -1;

  constructor(readonly portal: 0 | 1 | 2, readonly view: PortalView, private readonly hooks: LobbyHooks, private readonly rng: Rng) {
    this.open = view.arenas.filter((a) => !a.locked).map((a) => a.id);
    const q = LOBBY.queue;
    this.left = hooks.runsPlayed() < q.firstRuns ? q.firstSec : q.sec;
    if (this.open.length === 0) return;
    for (const guest of hooks.guests(rng, this.left)) {
      this.members.push({ guest, setup: guest.ally, joined: false, vote: null, line: undefined, lineLeft: 0, actor: null });
    }
  }

  get locked(): boolean {
    return this.outcome !== null;
  }
  get count(): number {
    let n = 1;
    for (const m of this.members) if (m.joined) n++;
    return n;
  }
  startWaves(): number[] {
    const of = (id: string): number[] => startWaveOptions(this.hooks.bossBest(id, this.rank));
    if (this.hooks.runsPlayed() === 0) return [1];
    if (this.myVote) return of(this.myVote);
    const all = new Set<number>([1]);
    for (const id of this.open) for (const w of of(id)) all.add(w);
    return [...all].sort((a, b) => a - b);
  }
  setRank(rank: 0 | 1 | 2): void {
    if (this.locked) return;
    const ids = this.myVote ? [this.myVote] : this.open;
    this.rank = ids.some((id) => this.hooks.rankOpen(id, rank)) ? rank : this.rank;
    this.fixWave();
  }
  setWave(wave: number): void {
    if (this.locked) return;
    this.startWave = wave;
    this.fixWave();
  }
  private fixWave(): void {
    if (!this.startWaves().includes(this.startWave)) this.startWave = 1;
  }
  vote(arena: string): boolean {
    if (this.locked || !this.open.includes(arena)) return false;
    this.myVote = arena;
    if (!this.hooks.rankOpen(arena, this.rank)) this.rank = 0;
    this.fixWave();
    this.hooks.sfx('vote.cast');
    return true;
  }
  say(m: Member, lines: readonly string[], values: Record<string, string> = {}): void {
    m.line = fill(this.rng.pick(lines), values);
    m.lineLeft = LINE_SEC;
    if (m.actor) m.actor.say = { text: m.line, left: LINE_SEC };
  }
  private choose(m: Member): string {
    return this.hooks.voteOf(this.rng, m.guest, this.open, this.myVote) ?? this.rng.pick(this.open);
  }
  /** 지금 정한다. 이미 정했으면 아무 일도 없다 */
  resolve(): void {
    if (this.locked || this.asking || this.open.length === 0) return;
    const votes: (string | null)[] = [this.myVote];
    for (const m of this.members) {
      if (!m.joined) continue;
      if (!m.vote) m.vote = this.choose(m);
      votes.push(m.vote);
    }
    const arena = this.hooks.outcome(this.rng, votes, this.open);
    const rank = this.hooks.rankOpen(arena, this.rank) ? this.rank : 0;
    const waves = this.hooks.runsPlayed() === 0 ? [1] : startWaveOptions(this.hooks.bossBest(arena, rank));
    const wave = waves.filter((w) => w <= this.startWave).pop() ?? 1;
    const need = recommendedLevel(getArena(arena).baseLevel, rank, wave);
    const settle = (): void => {
      this.asking = false;
      this.outcome = arena;
      this.rank = rank;
      this.startWave = wave;
      this.outcomeT = OUTCOME_SEC;
      this.hooks.sfx('vote.result');
      for (const m of this.members) if (m.joined && m.vote && m.vote !== arena && this.rng.chance(0.7)) this.say(m, STYLE_LINES[m.setup.style].outvoted);
      this.publish();
    };
    if (need - this.hooks.save().level > UNLOCK.askBelow) {
      this.asking = true;
      this.hooks.ask(`${getArena(arena).name}. ${fill(LABELS.portal.recommendAsk, { level: need })}`, settle, () => {
        this.asking = false;
        this.left = Math.max(this.left, 8);
        this.myVote = null;
        this.publish();
      });
    } else settle();
  }
  update(dt: number): void {
    if (this.done) return;
    for (const m of this.members) {
      if (m.lineLeft <= 0) continue;
      m.lineLeft -= dt;
      if (m.lineLeft <= 0) m.line = undefined;
    }
    if (this.outcome) {
      this.outcomeT -= dt;
      if (this.outcomeT <= 0) {
        this.done = true;
        this.hooks.sfx('queue.go');
        this.hooks.depart({ arena: this.outcome, rank: this.rank, startWave: this.startWave, party: this.members.filter((m) => m.joined).map((m) => m.setup) });
      }
      return;
    }
    if (this.asking) return;
    this.t += dt;
    this.left -= dt;
    for (const m of this.members) {
      if (!m.joined && this.t >= m.guest.joinAt) {
        m.joined = true;
        this.hooks.sfx('queue.ally');
        this.say(m, [m.guest.joinLine]);
        this.publish();
      }
      if (m.joined && !m.vote && this.t >= m.guest.voteAt) {
        m.vote = this.choose(m);
        this.hooks.sfx('vote.cast', undefined, undefined, 0.6);
        this.say(m, STYLE_LINES[m.setup.style].vote, { arena: getArena(m.vote).name });
        this.publish();
      }
    }
    const sec = Math.ceil(this.left);
    if (sec !== this.lastTick && sec >= 0) {
      this.lastTick = sec;
      if (sec > 0 && sec <= 5) this.hooks.sfx('queue.last');
      else if (sec > 0 && sec % 5 === 0) this.hooks.sfx('queue.tick');
      this.publish();
    }
    if (this.left <= 0) this.resolve();
  }
  publish(): void {
    const save = this.hooks.save();
    const build = this.hooks.build();
    this.hooks.queueChanged({
      portal: this.portal, arenas: this.view.arenas.map((a) => a.id), left: Math.max(0, this.left),
      members: [
        { name: save.name, look: save.look, weapon: build ? WEAPON_CLASS_NAME[build.weapon.weaponClass] : '', level: save.level, vote: this.myVote, me: true },
        ...this.members.filter((m) => m.joined).map((m) => ({ name: m.setup.name, look: m.setup.look, weapon: WEAPON_CLASS_NAME[m.setup.build.weapon.weaponClass], level: m.setup.level, vote: m.vote, line: m.line })),
      ],
      myVote: this.myVote, rank: this.rank, startWave: this.startWave, startWaves: this.startWaves(), locked: this.locked, outcome: this.outcome,
    });
  }
}

/* ───────────────────────── 3. 사람들 ───────────────────────── */

interface Wanderer { actor: LobbyActor; def: CompanionDef; speed: number; goal: { x: number; y: number } | null; pause: number; chat: number; /** 치고 있는 허수아비 */ dummy: number; swingT: number; stuck: number; queue: boolean }

const SWING_SEC = 0.62;
const SWING_HIT = 0.26;
const HERO_REACH = 4.2;
const dummies = LOBBY.objects.filter((o) => o.kind === 'dummy');
/** 허수아비 앞에 서는 자리. 훈련장 가운데 쪽을 본다 */
const dummySpot = (i: number): { x: number; y: number } => {
  const d = dummies[i];
  const side = d.x > 0 ? -1 : 1;
  return { x: d.x + side * 2.6, y: d.y + 0.3 };
};
const impactSound = (cls: WeaponClass | undefined): string => `train.${cls ? WEAPON_CLASS_DEFS[cls].impact : 'slash'}`;

export type LobbyAct =
  | { kind: 'panel'; panel: NonNullable<LobbyNpc['panel']>; line?: string; npc?: string; label: string }
  | { kind: 'say'; text: string; label: string }
  | { kind: 'dummy'; index: number }
  | { kind: 'portal'; portal: 0 | 1 | 2 };

export class LobbyScene {
  readonly state: LobbyState;
  queue: QueueRun | null = null;
  private readonly rng: Rng;
  private readonly paths = new Paths();
  private readonly crowd: Wanderer[] = [];
  private nextId = 1;
  private heroGoal: { x: number; y: number; dummy: number } | null = null;
  private heroSwing = 0;
  private heroHitDone = false;
  private heroRoll = 0;
  private rollDir = { x: 0, y: 0 };
  private rollCd = 0;
  private stepLeft = 0;
  private idleAtDummy = 0;
  private promptKey = '';
  private line: { key: string; text: string } | null = null;
  private lineIndex = new Map<string, number>();
  private humLeft = 0;
  private outside: boolean[] = [true, true, true];
  private readonly dir = { x: 0, y: 0 };

  constructor(private readonly hooks: LobbyHooks, seed: number) {
    this.rng = createRng(seed);
    const save = hooks.save();
    const s = this.rng.pick(LOBBY.spawns);
    const hero: LobbyActor = { id: this.nextId++, kind: 'hero', name: save.name, look: save.look, x: s.x, y: s.y, vx: 0, vy: 0, face: -Math.PI / 2, anim: 'idle', animT: 0 };
    this.state = {
      t: 0, hero, actors: [],
      dummies: dummies.map((d) => ({ x: d.x, y: d.y, hit: 0 })),
      portals: LOBBY.portals.map((p) => ({ x: p.x, y: p.y, count: 0, left: 0, open: true })),
      focus: null,
    };
    this.refreshHero();
    for (const n of LOBBY.npcs) {
      const face = n.face === 'left' ? Math.PI : n.face === 'right' ? 0 : n.face === 'down' ? Math.PI / 2 : -Math.PI / 2;
      this.state.actors.push({ id: this.nextId++, kind: 'npc', name: n.name, look: { skin: 0, hair: 0, hairColor: 0, top: 0, bottom: 0 }, npc: n.id, x: n.x, y: n.y, vx: 0, vy: 0, face, anim: 'idle', animT: this.rng.range(0, 2) });
    }
    this.fillCrowd();
  }

  /* ── 배치 ── */

  /** 장비나 외형이 바뀐 뒤 부른다 */
  refreshHero(): void {
    const save = this.hooks.save();
    const build = this.hooks.build();
    const h = this.state.hero;
    h.name = save.name;
    h.look = save.look;
    h.weapon = build ? { cls: build.weapon.weaponClass, art: build.weapon.art } : undefined;
    h.shield = this.hooks.shieldOn();
    h.train = save.training.active ? save.training.dummy : undefined;
  }
  private weaponFor(cls: WeaponClass, level: number): NonNullable<LobbyActor['weapon']> {
    const pool = basesOf('weapon', cls).filter((b) => b.qlvl <= level + 3);
    return { cls, art: (pool.length > 0 ? this.rng.pick(pool) : basesOf('weapon', cls)[0]).art };
  }
  private makeActor(def: CompanionDef, kind: 'wanderer' | 'companion', x: number, y: number): LobbyActor {
    const weapon = this.weaponFor(def.weapon, this.hooks.save().level);
    const a: LobbyActor = { id: this.nextId++, kind, name: def.name, look: def.look, x, y, vx: 0, vy: 0, face: Math.PI / 2, anim: 'idle', animT: this.rng.range(0, 1), weapon, shield: WEAPON_CLASS_DEFS[def.weapon].hands === 1 };
    this.state.actors.push(a);
    return a;
  }
  private fillCrowd(): void {
    const c = LOBBY.crowd;
    const n = this.rng.int(c.count.min, c.count.max);
    const pool = [...COMPANIONS];
    const spots = [...c.points];
    const taken = this.hooks.save().training.active ? this.hooks.save().training.dummy : -1;
    for (let i = 0; i < n && pool.length > 0; i++) {
      const def = pool.splice(this.rng.int(0, pool.length - 1), 1)[0];
      const w: Wanderer = { actor: null as never, def, speed: this.rng.range(c.speed[0], c.speed[1]), goal: null, pause: this.rng.range(0, c.pauseSec[1]), chat: this.rng.range(c.chatEverySec[0] * 0.3, c.chatEverySec[1]), dummy: -1, swingT: 0, stuck: 0, queue: false };
      let at = spots.length > 0 ? spots.splice(this.rng.int(0, spots.length - 1), 1)[0] : this.rng.pick(c.points);
      if (i < c.trainers) {
        const d = this.freeDummy(taken);
        if (d >= 0) {
          w.dummy = d;
          at = dummySpot(d);
        }
      }
      w.actor = this.makeActor(def, 'wanderer', at.x, at.y);
      if (w.dummy >= 0) w.actor.train = w.dummy;
      this.crowd.push(w);
    }
  }
  private freeDummy(except: number): number {
    const free = dummies.map((_, i) => i).filter((i) => i !== except && !this.crowd.some((w) => w.dummy === i));
    return free.length > 0 ? this.rng.pick(free) : -1;
  }
  /** 내가 고른 허수아비에서 다른 사람을 비키게 한다 */
  private clearDummy(index: number): void {
    for (const w of this.crowd) {
      if (w.dummy !== index) continue;
      const next = this.freeDummy(index);
      w.dummy = next;
      w.actor.train = next >= 0 ? next : undefined;
      w.goal = next >= 0 ? dummySpot(next) : null;
      w.actor.anim = 'idle';
    }
  }

  /* ── 앱이 부르는 것 ── */

  trainAt(index: number): void {
    const s = dummySpot(clamp(index, 0, dummies.length - 1));
    this.clearDummy(index);
    this.heroGoal = { ...s, dummy: index };
    this.state.hero.train = index;
  }
  stopTrain(): void {
    this.heroGoal = null;
    this.state.hero.train = undefined;
    this.idleAtDummy = 0;
  }
  join(portal: 0 | 1 | 2, view: PortalView): void {
    if (this.queue?.portal === portal) return;
    this.leave(true);
    const p = LOBBY.portals[portal];
    const h = this.state.hero;
    if (!this.inQueue(portal, 0)) {
      h.x = p.queue.x;
      h.y = p.queue.y + 1.5;
      h.face = -Math.PI / 2;
    }
    this.heroGoal = null;
    this.outside[portal] = false;
    this.queue = new QueueRun(portal, view, this.hooks, this.rng.fork(hashString(`${portal}/${this.state.t}`)));
    this.hooks.sfx('queue.join');
    this.queue.publish();
  }
  /** quiet: 다른 문으로 바로 옮길 때 */
  leave(quiet = false): void {
    const q = this.queue;
    if (!q || q.locked) return;
    this.queue = null;
    if (!quiet) this.hooks.sfx('queue.leave');
    for (const m of q.members) {
      if (!m.actor) continue;
      const a = m.actor;
      const w = this.crowd.find((c) => c.actor === a);
      if (w) {
        w.queue = false;
        w.goal = null;
        w.pause = 0.5;
        a.kind = 'wanderer';
      } else {
        a.kind = 'wanderer';
        this.crowd.push({ actor: a, def: m.guest.def, speed: 9, goal: null, pause: this.rng.range(0.5, 2), chat: 8, dummy: -1, swingT: 0, stuck: 0, queue: false });
      }
    }
    for (const p of this.state.portals) {
      p.count = 0;
      p.left = 0;
    }
    // 나간 자리에서 바로 다시 참가하지 않는다. 한 번 벗어났다 들어와야 한다.
    this.outside = this.outside.map((_, i) => !this.inQueue(i as 0 | 1 | 2, LOBBY.queue.leaveMargin));
    this.hooks.queueChanged(null);
  }
  /** 자동 조종과 시험이 문으로 걸어가게 한다 */
  walkTo(x: number, y: number): void {
    this.heroGoal = { x, y, dummy: -1 };
  }
  walkToPortal(portal: 0 | 1 | 2): void {
    const q = LOBBY.portals[portal].queue;
    this.walkTo(q.x, q.y);
  }

  /* ── 상호작용 ── */

  private nearest(): { key: string; prompt: LobbyPrompt; act: LobbyAct } | null {
    const h = this.state.hero;
    let best: { key: string; prompt: LobbyPrompt; act: LobbyAct } | null = null;
    let bestD = 1;
    const consider = (key: string, x: number, y: number, reach: number, make: () => { prompt: LobbyPrompt; act: LobbyAct }): void => {
      const d = Math.hypot(h.x - x, h.y - y) / reach;
      if (d >= bestD) return;
      bestD = d;
      best = { key, ...make() };
    };
    for (const n of LOBBY.npcs) {
      consider(n.id, n.x, n.y, n.reach, () => ({
        prompt: { kind: 'npc', label: `${n.name} · ${n.prompt}`, key: 'interact', npc: n.id },
        act: { kind: 'panel', panel: n.panel, npc: n.id, label: `${n.name} · ${n.prompt}` },
      }));
    }
    for (const o of LOBBY.objects) {
      if (o.labOnly && !this.hooks.labOn()) continue;
      const label = o.kind === 'dummy' && h.train === o.index ? `${o.name} · ${LABELS.item.training}` : `${o.name} · ${o.prompt}`;
      consider(o.id, o.x, o.y, o.reach, () =>
        o.kind === 'statue'
          ? { prompt: { kind: 'statue', label, key: 'interact' }, act: { kind: 'say', text: '', label } }
          : o.kind === 'dummy'
            ? { prompt: { kind: 'training', label, key: 'interact' }, act: { kind: 'dummy', index: o.index ?? 0 } }
            : { prompt: { kind: o.panel ?? 'help', label, key: 'interact' }, act: { kind: 'panel', panel: o.panel ?? 'help', label } },
      );
    }
    for (const p of LOBBY.portals) {
      if (!this.inQueue(p.portal, LOBBY.queue.leaveMargin)) continue;
      const label = `${p.name} · ${LABELS.portal.candidates}`;
      best = { key: `portal${p.portal}`, prompt: { kind: 'portal', label, key: 'interact' }, act: { kind: 'portal', portal: p.portal } };
    }
    return best;
  }
  interact(): LobbyAct | null {
    const n = this.nearest();
    if (!n) return null;
    if (n.act.kind === 'say') {
      const text = this.rotate('statue', LOBBY.statueText);
      this.setLine(n.key, text);
      return { ...n.act, text };
    }
    if (n.act.kind === 'panel' && n.act.npc) {
      const line = this.npcLine(n.act.npc);
      this.setLine(n.key, line);
      const actor = this.state.actors.find((a) => a.npc === (n.act as { npc?: string }).npc);
      if (actor) actor.say = { text: line, left: 4.5 };
      return { ...n.act, line };
    }
    return n.act;
  }
  private setLine(key: string, text: string): void {
    this.line = { key, text };
    this.promptKey = '';
    this.updatePrompt();
  }
  private rotate(key: string, list: readonly string[]): string {
    const i = this.lineIndex.get(key) ?? 0;
    this.lineIndex.set(key, i + 1);
    return list[i % list.length];
  }
  /** 처음 한 번 → 조건이 맞는 말 → 번갈아 하는 말 */
  private npcLine(id: string): string {
    const n = LOBBY.npcs.find((x) => x.id === id);
    if (!n) return '';
    const save = this.hooks.save();
    const seen = `npc.${id}`;
    if (!save.tutorial[seen]) {
      save.tutorial[seen] = true;
      return n.first;
    }
    const now = this.hooks.npcState();
    const hit = n.when.find((w) => now[w.c]);
    // 조건 대사만 되풀이되지 않게 두 번에 한 번은 평소 말을 한다.
    const turn = this.lineIndex.get(`${id}/turn`) ?? 0;
    this.lineIndex.set(`${id}/turn`, turn + 1);
    if (hit && turn % 2 === 0) return hit.text;
    return this.rotate(id, n.lines);
  }
  private updatePrompt(): void {
    const n = this.nearest();
    this.state.focus = n ? n.key : null;
    if (this.line && this.line.key !== n?.key) this.line = null;
    const key = n ? `${n.key}|${n.prompt.label}|${this.line?.text ?? ''}` : '';
    if (key === this.promptKey) return;
    this.promptKey = key;
    this.hooks.prompt(n ? { ...n.prompt, line: this.line?.text } : null);
  }
  private inQueue(portal: 0 | 1 | 2, margin: number): boolean {
    const q = LOBBY.portals[portal].queue;
    const h = this.state.hero;
    return Math.abs(h.x - q.x) <= q.w / 2 + margin && Math.abs(h.y - q.y) <= q.h / 2 + margin;
  }

  /* ── 매 단계 ── */

  /** input이 null이면 손을 떼고 있다(창이 열림) */
  update(dt: number, input: PlayerInput | null): void {
    const s = this.state;
    s.t += dt;
    this.updateHero(dt, input);
    for (const w of this.crowd) this.updateWanderer(w, dt);
    for (const a of s.actors) {
      a.animT += dt;
      if (a.say && (a.say.left -= dt) <= 0) a.say = undefined;
    }
    for (const d of s.dummies) if (d.hit > 0) d.hit = Math.max(0, d.hit - dt * 3.2);
    this.updateQueue(dt);
    this.updatePrompt();
    this.hum(dt);
  }

  private updateHero(dt: number, input: PlayerInput | null): void {
    const h = this.state.hero;
    h.animT += dt;
    if (h.say && (h.say.left -= dt) <= 0) h.say = undefined;
    this.rollCd = Math.max(0, this.rollCd - dt);
    const x0 = h.x;
    const y0 = h.y;
    let mx = input?.moveX ?? 0;
    let my = input?.moveY ?? 0;
    const pushing = Math.hypot(mx, my) > 0.15;
    if (pushing) this.heroGoal = null;

    if (this.heroRoll > 0) {
      const step = Math.min(dt, this.heroRoll);
      const speed = ACTIONS.evade.distance / ACTIONS.evade.time;
      slide(h, this.rollDir.x * speed * step, this.rollDir.y * speed * step, BODY);
      this.heroRoll -= dt;
      if (this.heroRoll <= 0) this.setAnim(h, 'idle');
    } else if (input?.evade && this.rollCd <= 0) {
      const l = Math.hypot(mx, my);
      this.rollDir.x = l > 0.15 ? mx / l : Math.cos(h.face);
      this.rollDir.y = l > 0.15 ? my / l : Math.sin(h.face);
      h.face = Math.atan2(this.rollDir.y, this.rollDir.x);
      this.heroRoll = ACTIONS.evade.time;
      this.rollCd = ACTIONS.evade.time + 0.5;
      this.heroSwing = 0;
      this.heroGoal = null;
      this.setAnim(h, 'evade');
      this.hooks.sfx('dodge.roll', h.x, h.y);
    } else if (this.heroSwing > 0) {
      this.advanceSwing(dt);
    } else if (input && (input.basic || input.heavy || input.whirl) && h.weapon) {
      h.face = Math.atan2(input.aimY - h.y, input.aimX - h.x);
      this.startSwing(input.heavy ? 'heavy' : input.whirl ? 'whirl' : 'attack');
    } else {
      if (!pushing && this.heroGoal) {
        if (this.paths.dir(h.x, h.y, this.heroGoal.x, this.heroGoal.y, 0.35, this.dir)) {
          mx = this.dir.x;
          my = this.dir.y;
        } else {
          if (this.heroGoal.dummy >= 0) h.face = Math.atan2(dummies[this.heroGoal.dummy].y - h.y, dummies[this.heroGoal.dummy].x - h.x);
          this.heroGoal = null;
        }
      }
      const l = Math.hypot(mx, my);
      if (l > 0.15) {
        const k = Math.min(1, l) / l;
        const speed = ACTIONS.hero.walkSpeed;
        slide(h, mx * k * speed * dt, my * k * speed * dt, BODY);
        h.face = Math.atan2(my, mx);
        this.setAnim(h, 'run');
        this.idleAtDummy = 0;
      } else {
        this.setAnim(h, 'idle');
        this.autoTrain(dt);
      }
    }
    h.vx = (h.x - x0) / dt;
    h.vy = (h.y - y0) / dt;
    if (h.anim === 'run') {
      this.stepLeft -= Math.hypot(h.x - x0, h.y - y0);
      if (this.stepLeft <= 0) {
        this.stepLeft = 4.4;
        this.hooks.sfx(h.y > 37 ? 'step.grass' : 'step.stone', h.x, h.y, 0.5);
      }
    }
    for (const p of LOBBY.portals) {
      const inside = this.inQueue(p.portal, this.queue?.portal === p.portal ? LOBBY.queue.leaveMargin : 0);
      if (inside && this.outside[p.portal] && !this.queue) {
        this.outside[p.portal] = false;
        this.hooks.entered(p.portal);
      } else if (!inside) {
        this.outside[p.portal] = true;
        if (this.queue?.portal === p.portal) this.leave();
      }
    }
  }
  private setAnim(a: LobbyActor, anim: LobbyActor['anim']): void {
    if (a.anim === anim) return;
    a.anim = anim;
    a.animT = 0;
  }
  private startSwing(anim: 'attack' | 'heavy' | 'whirl'): void {
    const h = this.state.hero;
    this.heroSwing = SWING_SEC * (anim === 'attack' ? 1 : 1.2);
    this.heroHitDone = false;
    h.anim = anim;
    h.animT = 0;
    if (h.weapon) this.hooks.sfx(anim === 'heavy' ? `heavy.${h.weapon.cls}` : anim === 'whirl' ? 'whirl.loop' : `swing.${h.weapon.cls}`, h.x, h.y, 0.7);
  }
  private advanceSwing(dt: number): void {
    const h = this.state.hero;
    this.heroSwing -= dt;
    if (!this.heroHitDone && h.animT >= SWING_HIT) {
      this.heroHitDone = true;
      dummies.forEach((d, i) => {
        const dist = Math.hypot(d.x - h.x, d.y - h.y);
        const facing = Math.abs(angleDiff(h.face, Math.atan2(d.y - h.y, d.x - h.x)));
        if (dist > HERO_REACH || (h.anim !== 'whirl' && facing > 1.2)) return;
        this.hitDummy(i, h.weapon?.cls, 1);
      });
    }
    if (this.heroSwing <= 0) this.setAnim(h, 'idle');
  }
  private hitDummy(i: number, cls: WeaponClass | undefined, volume: number): void {
    const d = this.state.dummies[i];
    d.hit = 1;
    this.hooks.sfx(impactSound(cls), d.x, d.y, volume);
  }
  /** 맡긴 허수아비 앞에 손을 놓고 서 있으면 스스로 친다 */
  private autoTrain(dt: number): void {
    const h = this.state.hero;
    if (h.train === undefined || !h.weapon) return;
    const d = dummies[h.train];
    if (!d || Math.hypot(d.x - h.x, d.y - h.y) > HERO_REACH) return;
    this.idleAtDummy += dt;
    if (this.idleAtDummy < 0.6) return;
    this.idleAtDummy = 0.2;
    h.face = Math.atan2(d.y - h.y, d.x - h.x);
    this.startSwing('attack');
  }

  private updateWanderer(w: Wanderer, dt: number): void {
    const a = w.actor;
    const c = LOBBY.crowd;
    w.chat -= dt;
    if (w.chat <= 0) {
      w.chat = this.rng.range(c.chatEverySec[0], c.chatEverySec[1]);
      const lines = STYLE_LINES[w.def.style].lobby;
      a.say = { text: this.rng.chance(0.35) ? w.def.motto : this.rng.pick(lines), left: 4 };
    }
    if (w.dummy >= 0 && !w.goal) {
      const d = dummies[w.dummy];
      a.face = Math.atan2(d.y - a.y, d.x - a.x);
      w.swingT += dt;
      if (a.anim === 'attack') {
        if (a.animT >= SWING_HIT && w.stuck === 0) {
          w.stuck = 1;
          this.hitDummy(w.dummy, a.weapon?.cls, 0.5);
        }
        if (a.animT >= SWING_SEC) this.setAnim(a, 'idle');
      } else if (w.swingT > 1.15) {
        w.swingT = this.rng.range(0, 0.35);
        w.stuck = 0;
        this.setAnim(a, 'attack');
      }
      a.vx = 0;
      a.vy = 0;
      return;
    }
    if (!w.goal) {
      this.setAnim(a, 'idle');
      a.vx = 0;
      a.vy = 0;
      if (w.queue) return;
      w.pause -= dt;
      if (w.pause <= 0) {
        const p = this.rng.pick(c.points);
        w.goal = { x: p.x + this.rng.range(-1.5, 1.5), y: p.y + this.rng.range(-1.5, 1.5) };
        w.stuck = 0;
      }
      return;
    }
    if (!this.paths.dir(a.x, a.y, w.goal.x, w.goal.y, 0.6, this.dir)) {
      w.goal = null;
      w.pause = this.rng.range(c.pauseSec[0], c.pauseSec[1]);
      if (w.queue) a.face = -Math.PI / 2;
      return;
    }
    let vx = this.dir.x * w.speed;
    let vy = this.dir.y * w.speed;
    // 사람끼리 비켜 걷는다. 주인공은 밀리지 않는다.
    const avoid = (o: LobbyActor): void => {
      if (o === a) return;
      const dx = a.x - o.x;
      const dy = a.y - o.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 5 || d2 < 1e-4) return;
      const d = Math.sqrt(d2);
      const k = (1 - d / 2.24) * 6;
      vx += (dx / d) * k - (dy / d) * k * 0.4;
      vy += (dy / d) * k + (dx / d) * k * 0.4;
    };
    avoid(this.state.hero);
    for (const o of this.state.actors) if (o.kind !== 'npc') avoid(o);
    const moved = slide(a, vx * dt, vy * dt, BODY);
    a.vx = vx;
    a.vy = vy;
    a.face = Math.atan2(vy, vx);
    this.setAnim(a, 'run');
    if (moved < w.speed * dt * 0.25) {
      w.stuck += dt;
      if (w.stuck > 1.2) {
        w.stuck = 0;
        w.goal = null;
        w.pause = this.rng.range(0.3, 1.5);
      }
    } else w.stuck = Math.max(0, w.stuck - dt);
  }

  private updateQueue(dt: number): void {
    const q = this.queue;
    if (!q) return;
    const portal = this.state.portals[q.portal];
    q.update(dt);
    if (this.queue !== q) return;
    portal.count = q.count;
    portal.left = Math.max(0, q.left);
    const rect = LOBBY.portals[q.portal].queue;
    q.members.forEach((m, i) => {
      if (!m.joined || m.actor) return;
      // 앞마당에 있던 사람이면 그 사람이 걸어오고, 없으면 남쪽에서 온다.
      const here = this.crowd.find((w) => w.def.name === m.setup.name) ?? null;
      const goal = { x: rect.x + [-3.2, 3.2, 0][i % 3], y: rect.y + [1.2, 1.2, 3][i % 3] };
      if (here) {
        here.queue = true;
        here.dummy = -1;
        here.actor.train = undefined;
        here.goal = goal;
        m.actor = here.actor;
      } else {
        const from = LOBBY.crowd.points.reduce((best, p) => (Math.abs(Math.hypot(p.x - rect.x, p.y - rect.y) - 24) < Math.abs(Math.hypot(best.x - rect.x, best.y - rect.y) - 24) ? p : best), LOBBY.crowd.points[0]);
        m.actor = this.makeActor(m.guest.def, 'companion', from.x, from.y);
        this.crowd.push({ actor: m.actor, def: m.guest.def, speed: 11, goal, pause: 99, chat: 999, dummy: -1, swingT: 0, stuck: 0, queue: true });
      }
      m.actor.kind = 'companion';
      m.actor.weapon = { cls: m.setup.build.weapon.weaponClass, art: m.setup.build.weapon.art };
      m.actor.say = m.line ? { text: m.line, left: LINE_SEC } : undefined;
    });
  }
  private hum(dt: number): void {
    this.humLeft -= dt;
    if (this.humLeft > 0) return;
    this.humLeft = 1;
    const h = this.state.hero;
    for (const p of LOBBY.portals) if (Math.hypot(h.x - p.x, h.y - p.y) < 34) this.hooks.sfx('portal.hum', p.x, p.y, 0.5);
  }
}

/** 대사 조건에 쓰는 저장 상태. 룬워드·훈련·품삯은 앱이 채운다 */
export function npcConditions(save: SaveData, extra: { runewordReady: boolean; weaponMaxed: boolean; trainingCapped: boolean; rewardReady: boolean }): Record<NpcCondition, boolean> {
  const last = save.records[save.records.length - 1];
  return {
    bagFull: save.bag.length >= ECONOMY.bag - 3,
    points: save.points > 0,
    diedLast: last?.ended === 'dead',
    newBest: last !== undefined && last.ended !== 'quit' && !last.extra?.excluded && (save.arenas[last.arena]?.best[last.rank] ?? 0) <= last.wave && save.records.filter((r) => !r.extra?.excluded && r.arena === last.arena && r.rank === last.rank).length > 1,
    noPotion: save.belt.every((id) => id === null || (save.potions[id] ?? 0) <= 0),
    ...extra,
  };
}
