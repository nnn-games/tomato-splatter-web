// 세계의 생성과 단계 순서, 판의 흐름(입장·웨이브·정리·보스·갈림길·쓰러짐·끝), 앱이 부르는 명령.
import type { ActorBuild, ActorState, AllySetup, HeroSetup, LabFlags, PlayerInput, PotionSlot, RunConfig, SimEvent, World } from '@/core/contracts';
import { createRng } from '@/core/rng';
import { clamp, DT } from '@/core/util';
import { ACTIONS, ALLY_RULES, WEAPON_CLASS_DEFS, areaLevel, bandOf, getArena, startWaveCards } from '@/data/index';
import { initActors, reviveActor, stepActor } from './actors';
import { allyInput, initAllies, stepSummons } from './allies';
import { initRule, onWaveEnd, onWaveStart, stepRule } from './arenaRules';
import { beginFight, enterIntro, initBosses } from './bosses';
import { initCards, stepCards } from './cards';
import { gainMana, healActor, knockEnemy } from './combat';
import { collectAll, initDrops, onBossDown, onWaveClear, settleChest, stepDrops } from './drops';
import { initEffects, stepChannels, stepDelayed } from './effects';
import { initEnemies, stepEnemies } from './enemies';
import type { ActionRt, Flow, MotionRt, RunConfigExt, SimActor, SimWorld } from './internal';
import { aliveEnemy, anyStandingAlly, blankEvent, emit, grantGrace, isPaused, isUp, listens, newWindow, nextId, sim } from './internal';
import { initProjectiles, stepOrbits, stepProjectiles, stepTraps, stepZones } from './projectiles';
import { createGrid, enemiesInCircle, giveBuf, rebuildGrid, takeBuf } from './spatial';
import { derived, newDerived, newMoves, refreshBuild } from './stats';
import { initStatus, stepStatuses } from './status';
import { fire, initTriggers, stepTriggers } from './triggers';
import { endWave, initWaves, startWave, stepWave, waveDone } from './waves';

/** 흐름의 길이(초). 보스 뒤 정리는 상자에서 나온 것이 떨어져 빨려 올 시간이다 */
const FLOW = { intro: 1.8, clear: 2.2, bossClear: 3.4, bossIntro: 2.6 } as const;
const LAG_MAX = 32;
/** 난수 줄기의 소금. 순서를 바꾸면 같은 시드의 판이 달라진다 */
const SALT = { combat: 0x1001, ai: 0x2003, wave: 0x3005, arena: 0x4007, card: 0x5009, loot: 0x600b, bot: 0x700d } as const;

/* ───────────────────────── 1. 생성 ───────────────────────── */

const newInput = (): PlayerInput => ({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, basic: false, heavy: false, whirl: false, evade: false, skill: false, ultimate: false, swap: false, interact: false, potion: -1 });
function copyInput(dst: PlayerInput, src: PlayerInput): void {
  dst.moveX = src.moveX; dst.moveY = src.moveY; dst.aimX = src.aimX; dst.aimY = src.aimY;
  dst.basic = src.basic; dst.heavy = src.heavy; dst.whirl = src.whirl; dst.evade = src.evade; dst.skill = src.skill; dst.ultimate = src.ultimate; dst.swap = src.swap; dst.interact = src.interact; dst.potion = src.potion;
}
const newAction = (): ActionRt => ({ kind: 'none', t: 0, dur: 0, hitAt: 0, fired: false, angle: 0, aimX: 0, aimY: 0, cause: 0, combo: 0, damageMul: 1, cancelAt: 0, rooted: false, hits: 0 });
const newMotion = (): MotionRt => ({ kind: 'none', t: 0, dur: 0, dirX: 0, dirY: 0, speed: 0, dist: 0, moved: 0, x0: 0, y0: 0, x1: 0, y1: 0, invuln: false, ghost: false, width: 0, _hit: null, hitIds: [], _end: null, ctx: null, vfx: '' });
const copyPotions = (list: readonly (PotionSlot | null)[]): (PotionSlot | null)[] => list.map((p) => (p ? { id: p.id, count: p.count } : null));

interface ActorInit { kind: ActorState['kind']; name: string; look: ActorState['look']; sets: [ActorBuild, ActorBuild | null]; activeSet: 0 | 1; level: number; potions: readonly (PotionSlot | null)[]; style?: AllySetup['style']; x: number; y: number }

function makeActor(w: SimWorld, o: ActorInit): SimActor {
  const activeSet = o.activeSet === 1 && o.sets[1] ? 1 : 0;
  const build = o.sets[activeSet] ?? o.sets[0];
  // 모듈이 붙인 필드는 각 init이 채우므로 여기서는 단언한다
  const a = {
    id: nextId(w), kind: o.kind, name: o.name, look: o.look, x: o.x, y: o.y, vx: 0, vy: 0, face: Math.PI / 2, radius: ACTIONS.hero.radius,
    life: 0, maxLife: 0, mana: 0, maxMana: 0, shieldHp: 0, level: o.level, anim: 'idle', animT: 0, animDur: 1, swing: 0, pose: 'slashR',
    invuln: 0, lock: 0, combo: 0, comboLeft: 0, cds: { heavy: 0, evade: 0, skill: 0, ultimate: 0, swap: 0, potion: 0 }, cdMax: { heavy: 1, evade: 1, skill: 1, ultimate: 1 },
    evadeCharges: 0, skillCharges: 0, whirling: false, stats: {}, build, activeSet, statuses: [], buffs: [], flash: 0, downLeft: 0, reviveProgress: 0,
    potions: copyPotions(o.potions), cards: [], dead: false, lastAct: 0, ...(o.style ? { style: o.style } : {}),
    sets: o.sets, _cls: WEAPON_CLASS_DEFS[build.weapon.weaponClass], _d: newDerived(), _base: {}, statsDirty: true, movesDirty: true, trigDirty: true, _sources: [], _moves: newMoves(), _triggers: [], trigState: new Map(), trigMask: 0,
    _ultimate: null, ultShare: 0, skillCard: null, _skill: null, skillRank: 1, skillMul: 1,
    input: newInput(), prev: newInput(), buffered: 'none', bufferLeft: 0, aimX: o.x, aimY: o.y + 1, aimAngle: Math.PI / 2, action: newAction(), motion: newMotion(),
    channelMoveMul: 1, moving: false, stillT: 0, lowLifeArmed: true, evadeT: 99, evadeRecharge: 0, evadeGap: 0, perfectCd: 0, skillRecharge: 0, ultReadyAt: 0, cutWin: newWindow(), whirlT: 0, whirlTicks: 0, whirlNext: 0, whirlMap: new Map(),
    hurtLeft: 0, hurtAmount: 0, flinchGap: 0, superArmor: 0, blockGap: 0, riposteLeft: 0, controlImmune: 0, lastHitT: -99, lastHurtT: -99, combatT: 99, potionOver: [], recovery: newWindow(), leechWin: newWindow(), knockX: 0, knockY: 0, shieldLeft: 0,
    downs: 0, aggroMul: o.style ? ALLY_RULES.aggroDist[o.style] : 1,
  } as SimActor;
  refreshBuild(w, a);
  a.life = a.maxLife;
  a.mana = a.maxMana * ACTIONS.mana.startPct;
  a.evadeCharges = a._d.evadeCharges;
  w.actors.push(a);
  w._actorById.set(a.id, a);
  return a;
}

/** 들어갈 자리: 영웅 뒤로 부채꼴 */
const ALLY_SPOTS: readonly (readonly [number, number])[] = [[-4, 2.5], [4, 2.5], [0, 5]];

export function createWorld(cfg: RunConfig): World {
  const arena = getArena(cfg.arena);
  const root = createRng(cfg.seed);
  const wave = Math.max(1, Math.floor(cfg.startWave));
  const lab: LabFlags = { ...cfg.lab };
  // hero는 아래에서 바로 채운다. 모듈이 붙인 필드는 각 init이 채운다
  const w = {
    cfg: { ...cfg, lab }, time: 0, tick: 0, phase: 'intro', phaseT: 0, wave, pattern: '', remaining: 0, waveTotal: 0, areaLevel: areaLevel(arena.baseLevel, cfg.rank, wave), band: bandOf(wave),
    halfSize: arena.halfSize, actors: [], enemies: [], projectiles: [], zones: [], orbits: [], summons: [], telegraphs: [], drops: [], objects: [],
    cardGauge: 0, harvest: 0, school: null, offer: null, bossId: null, hitstop: 0, wind: { x: 0, y: 0 }, darkness: 0,
    tally: { kills: 0, eliteKills: 0, bossKills: 0, damage: 0, taken: 0, gold: 0, bandGold: 0, xp: 0, weaponXp: 0, items: 0, time: 0, maxWave: wave, cardsTaken: [], revived: 0, byTag: {} },
    events: [], reviveUsed: false,
    traps: [], delayed: [], channels: [], _arena: arena, lab,
    rngs: { combat: root.fork(SALT.combat), ai: root.fork(SALT.ai), wave: root.fork(SALT.wave), arena: root.fork(SALT.arena), card: root.fork(SALT.card), loot: root.fork(SALT.loot), bot: root.fork(SALT.bot) },
    clock: 0, input: newInput(), _lag: [], inputSeq: 0, firstRun: (cfg as RunConfigExt).first === true,
    flow: 'intro', flowT: 0, bossDown: false, pendingOffers: lab.cards ? startWaveCards(wave) : 0, attackGrace: 0, waveStartT: 0, waveHurt: false, wavePerfects: 0, bossStartT: 0, enemyDmgMul: 1, arenaLeech: 0,
    ids: 0, causes: 0, _byId: new Map(), _actorById: new Map(), _grid: createGrid(arena.halfSize), _free: { projectiles: [], zones: [], telegraphs: [], delayed: [] },
  } as unknown as SimWorld;

  const h = cfg.hero;
  w.hero = makeActor(w, { kind: 'hero', name: h.name, look: h.look, sets: [h.sets[0], h.sets[1]], activeSet: h.activeSet, level: h.sets[0].level, potions: h.potions, x: 0, y: 3 });
  w.input.aimY = 2;
  if (lab.allies) {
    cfg.allies.slice(0, ALLY_SPOTS.length).forEach((s, i) => {
      const [dx, dy] = ALLY_SPOTS[i];
      makeActor(w, { kind: 'ally', name: s.name, look: s.look, sets: [s.build, null], activeSet: 0, level: s.level, potions: [], style: s.style, x: w.hero.x + dx, y: w.hero.y + dy });
    });
  }
  initActors(w);
  initStatus(w);
  initEffects(w);
  initTriggers(w);
  initProjectiles(w);
  initEnemies(w);
  initBosses(w);
  initRule(w);
  initWaves(w);
  initDrops(w);
  initCards(w);
  initAllies(w);
  return w;
}

/* ───────────────────────── 2. 한 단계 ───────────────────────── */

const finite = (v: number, fallback: number): number => (Number.isFinite(v) ? v : fallback);

/** 실험실의 입력 지연·방향 조준·금지된 행동을 적용해 w.input에 담는다 */
function readInput(w: SimWorld, raw: PlayerInput): void {
  const lag = clamp(Math.round(finite(w.lab.inputLag, 0) / DT), 0, LAG_MAX - 1);
  const slot = w.inputSeq++ % LAG_MAX;
  copyInput((w._lag[slot] ??= newInput()), raw);
  // 아직 쌓이지 않은 만큼은 처음 입력 가운데 가장 오래된 것을 쓴다
  const use = Math.min(lag, w.inputSeq - 1);
  const src = w._lag[(slot - use + LAG_MAX) % LAG_MAX];
  const i = w.input;
  copyInput(i, src);
  const a = w.hero;
  i.moveX = finite(i.moveX, 0);
  i.moveY = finite(i.moveY, 0);
  const len = Math.hypot(i.moveX, i.moveY);
  if (len > 1) {
    i.moveX /= len;
    i.moveY /= len;
  }
  i.aimX = finite(i.aimX, a.x + Math.cos(a.aimAngle));
  i.aimY = finite(i.aimY, a.y + Math.sin(a.aimAngle));
  if (w.lab.dirAim) {
    const dx = i.aimX - a.x, dy = i.aimY - a.y, d = Math.hypot(dx, dy);
    const reach = ACTIONS.input.touchAim.dragDistance;
    i.aimX = a.x + (d > 0.01 ? dx / d : Math.cos(a.aimAngle)) * reach;
    i.aimY = a.y + (d > 0.01 ? dy / d : Math.sin(a.aimAngle)) * reach;
  }
  if (!w.lab.evade) i.evade = false;
  if (!w.lab.ultimates) i.ultimate = false;
}

export function step(world: World, input: PlayerInput, dt: number = DT): void {
  const w = sim(world);
  w.hitstop = 0;
  w.clock += dt;
  if (w.offer !== null) return;
  if (isPaused(w.phase)) {
    // 갈림길·쓰러짐 선택에서는 연출 시계만 흐른다
    if (w.phase !== 'ended') {
      w.phaseT += dt;
      w.hero.animT += dt;
    }
    return;
  }
  w.tick++;
  w.time += dt;
  w.phaseT += dt;
  w.flowT += dt;
  w.tally.time += dt;
  if (w.attackGrace > 0) w.attackGrace = Math.max(0, w.attackGrace - dt);
  readInput(w, input);

  rebuildGrid(w);
  for (let i = 0; i < w.actors.length; i++) {
    const a = w.actors[i];
    derived(w, a);
    // allyInput이 a.input을 그대로 돌려줄 수 있으므로 앞 입력을 먼저 남긴다
    copyInput(a.prev, a.input);
    copyInput(a.input, a === w.hero ? w.input : allyInput(w, a, dt));
    stepActor(w, a, a.input, dt);
  }
  stepTriggers(w, dt);
  stepSummons(w, dt);
  stepEnemies(w, dt);
  rebuildGrid(w);
  stepProjectiles(w, dt);
  stepZones(w, dt);
  stepOrbits(w, dt);
  stepTraps(w, dt);
  stepDelayed(w, dt);
  stepChannels(w, dt);
  stepStatuses(w, dt);
  stepDrops(w, dt);
  stepRule(w, dt);
  if (w.flow === 'wave') stepWave(w, dt);
  stepTelegraphs(w, dt);
  stepFlow(w);
  cleanup(w);
  checkDown(w);
  stepCards(w, dt);
}

function stepTelegraphs(w: SimWorld, dt: number): void {
  for (let i = 0; i < w.telegraphs.length; i++) {
    const t = w.telegraphs[i];
    t.t += dt;
    if (t.t >= t.dur) t.gone = true;
  }
}

/** gone인 것을 순서를 지키며 걷어 낸다. pool이 있으면 빈 객체로 되돌린다 */
function sweep<T extends { gone: boolean }>(list: T[], pool: T[] | null): void {
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    if (!v.gone) list[n++] = v;
    else if (pool !== null && pool.length < 256) pool.push(v);
  }
  list.length = n;
}
function cleanup(w: SimWorld): void {
  let n = 0;
  for (let i = 0; i < w.enemies.length; i++) {
    const e = w.enemies[i];
    if (!e.gone) w.enemies[n++] = e;
    else w._byId.delete(e.id);
  }
  w.enemies.length = n;
  sweep(w.projectiles, w._free.projectiles);
  sweep(w.zones, w._free.zones);
  sweep(w.orbits, null);
  sweep(w.summons, null);
  sweep(w.traps, null);
  sweep(w.objects, null);
  sweep(w.telegraphs, w._free.telegraphs);
  sweep(w.delayed, w._free.delayed);
  sweep(w.channels, null);
  sweep(w.drops, null);
}

/* ───────────────────────── 3. 흐름 ───────────────────────── */

function setFlow(w: SimWorld, flow: Flow): void {
  w.flow = flow;
  w.flowT = 0;
  // 영웅이 쓰러져 있는 동안에는 화면 단계를 덮지 않는다
  if (w.phase !== 'downed') {
    w.phase = flow;
    w.phaseT = 0;
  }
}
function fireAll(w: SimWorld, on: 'waveStart' | 'waveEnd'): void {
  for (const a of w.actors) if (isUp(a) && listens(a, on)) fire(w, a, on, blankEvent(a, 'proc'));
}

function beginWave(w: SimWorld, wave: number): void {
  w.wave = wave;
  w.areaLevel = areaLevel(w._arena.baseLevel, w.cfg.rank, wave);
  w.band = bandOf(wave);
  w.tally.maxWave = Math.max(w.tally.maxWave, wave);
  w.waveStartT = w.time;
  w.waveHurt = false;
  w.wavePerfects = 0;
  w.bossDown = false;
  if (wave % 10 === 0) {
    w.pattern = '';
    w.remaining = 0;
    w.waveTotal = 0;
    setFlow(w, 'bossIntro');
    enterIntro(w);
    return;
  }
  setFlow(w, 'wave');
  onWaveStart(w);
  startWave(w);
  fireAll(w, 'waveStart');
}

function endOfWave(w: SimWorld, boss: boolean): void {
  endWave(w);
  onWaveEnd(w);
  onWaveClear(w);
  if (boss) onBossDown(w);
  fireAll(w, 'waveEnd');
  for (const a of w.actors) {
    // 쓰러져 있던 사람은 웨이브가 끝나면 일어난다. 시간이 다한 동료는 갈림길을 넘을 때 돌아온다
    if (!a.dead && a.downLeft > 0) reviveActor(w, a, ACTIONS.down.reviveLifePct, 0, 1);
    if (!isUp(a)) continue;
    const d = derived(w, a);
    healActor(w, a, d.maxLife * ACTIONS.life.waveClearPct, 'waveClear');
    gainMana(w, a, d.maxMana * ACTIONS.mana.waveClearPct);
  }
  emit(w, { e: 'waveClear', wave: w.wave });
  setFlow(w, 'clear');
}

function stepFlow(w: SimWorld): void {
  switch (w.flow) {
    case 'intro':
      if (w.flowT >= FLOW.intro && w.pendingOffers <= 0) beginWave(w, w.wave);
      return;
    case 'wave':
      if (waveDone(w)) endOfWave(w, false);
      return;
    case 'bossIntro':
      if (w.flowT < FLOW.bossIntro) return;
      setFlow(w, 'boss');
      w.bossStartT = w.time;
      w.waveStartT = w.time;
      onWaveStart(w);
      beginFight(w);
      fireAll(w, 'waveStart');
      return;
    case 'boss':
      if (w.bossDown) endOfWave(w, true);
      return;
    case 'clear':
      // 쓰러져 있으면 일어날 때까지 다음으로 넘기지 않는다
      if (w.phase === 'downed') return;
      if (w.wave % 10 === 0) {
        if (w.flowT >= FLOW.bossClear) enterCheckpoint(w);
      } else if (w.flowT >= FLOW.clear) beginWave(w, w.wave + 1);
  }
}

function enterCheckpoint(w: SimWorld): void {
  collectAll(w);
  w.bossId = null;
  w.phase = 'checkpoint';
  w.phaseT = 0;
  emit(w, { e: 'checkpoint', wave: w.wave });
}

/** 영웅의 쓰러짐을 화면 단계로 옮긴다. 일으킬 동료가 있으면 시간이 흐르고, 없으면 멈추고 묻는다 */
function checkDown(w: SimWorld): void {
  if (isPaused(w.phase)) return;
  const h = w.hero;
  if (h.dead || (h.downLeft > 0 && !anyStandingAlly(w))) {
    w.phase = 'dead';
    w.phaseT = 0;
    emit(w, { e: 'dead' });
  } else if (h.downLeft > 0) {
    if (w.phase !== 'downed') {
      w.phase = 'downed';
      w.phaseT = 0;
    }
  } else if (w.phase === 'downed') {
    w.phase = w.flow;
    w.phaseT = w.flowT;
    grantGrace(w);
  }
}

/**
 * 판이 끝나게 쓰러지거나 나가면 그 구간의 게이지와 구간 골드를 잃는다(헌장 4: 보스 전에 쓰러질 때).
 * 보스를 잡은 뒤 갈림길 전에 끝나면 이미 번 수확 상자를 그 게이지로 먼저 연다(구간 골드는 보스 처치 때 정산됐다)
 */
function finish(w: SimWorld, reason: 'withdraw' | 'dead' | 'quit'): void {
  settleChest(w);
  if (reason !== 'withdraw') {
    w.harvest = 0;
    w.tally.bandGold = 0;
  }
  w.offer = null;
  w.phase = 'ended';
  w.phaseT = 0;
  emit(w, { e: 'ended', reason });
}

/* ───────────────────────── 4. 앱이 부르는 명령 ───────────────────────── */

/** 갈림길에서 더 깊이. 완전히 쓰러진 동료도 돌아온다 */
export function continueRun(world: World): void {
  const w = sim(world);
  if (w.phase !== 'checkpoint') return;
  w.harvest = 0;
  for (const a of w.actors) {
    if (a === w.hero || isUp(a)) continue;
    a.dead = false;
    reviveActor(w, a, ACTIONS.down.reviveLifePct, 1, 1);
  }
  grantGrace(w);
  w.phase = w.flow;
  beginWave(w, w.wave + 1);
}
export function withdraw(world: World): void {
  const w = sim(world);
  if (w.phase === 'checkpoint') finish(w, 'withdraw');
}
/** 부활 씨앗을 쓸 수 있는가 */
export function canRevive(world: World): boolean {
  const w = sim(world);
  return (w.phase === 'dead' || w.phase === 'downed') && !w.reviveUsed && w.cfg.reviveTokens > 0;
}
export function useRevive(world: World): boolean {
  if (!canRevive(world)) return false;
  const w = sim(world);
  const h = w.hero;
  const seed = ACTIONS.down.seed;
  w.reviveUsed = true;
  w.tally.revived++;
  h.dead = false;
  reviveActor(w, h, seed.lifePct, seed.manaPct, seed.invuln);
  rebuildGrid(w);
  const buf = takeBuf();
  enemiesInCircle(w, h.x, h.y, seed.pushRadius, buf);
  for (const e of buf) {
    const dx = e.x - h.x, dy = e.y - h.y, d = Math.hypot(dx, dy);
    if (aliveEnemy(e)) knockEnemy(w, e, d > 0.01 ? dx / d : 1, d > 0.01 ? dy / d : 0, seed.pushStrength, h.id);
  }
  giveBuf(buf);
  grantGrace(w);
  w.phase = w.flow;
  w.phaseT = w.flowT;
  return true;
}
/** 쓰러짐 선택에서는 포기, 그 밖에서는 나가기. 이미 끝났으면 아무 일도 없다 */
export function giveUp(world: World): void {
  const w = sim(world);
  if (w.phase === 'ended') return;
  finish(w, w.phase === 'dead' || w.phase === 'downed' ? 'dead' : 'quit');
}
/** 레벨업·장비 변경 뒤. 생명력·기력 비율과 든 벌·카드·버프·재사용은 그대로다. potions는 지금 벨트의 실제 수를 넘긴다 */
export function updateHero(world: World, setup: HeroSetup): void {
  const w = sim(world);
  const h = w.hero;
  h.sets = [setup.sets[0], setup.sets[1]];
  if (h.activeSet === 1 && !h.sets[1]) h.activeSet = 0;
  h.build = h.sets[h.activeSet] ?? h.sets[0];
  h.level = h.build.level;
  h.potions = copyPotions(setup.potions);
  refreshBuild(w, h);
  h.evadeCharges = Math.min(h.evadeCharges, h._d.evadeCharges);
}
/** 판 도중에 바꿔도 되는 값만 바로 듣는다. 나머지는 다음 판부터다(LAB_ITEMS.live) */
export function applyLab(world: World, lab: LabFlags): void {
  const w = sim(world);
  const l = w.lab;
  l.ultimates = lab.ultimates;
  l.evade = lab.evade;
  l.hitRoll = lab.hitRoll;
  l.juice = lab.juice;
  l.trainingCap = lab.trainingCap;
  l.timeScale = lab.timeScale;
  l.god = lab.god;
  l.inputLag = lab.inputLag;
  l.dirAim = lab.dirAim;
  for (const a of w.actors) refreshBuild(w, a);
}
/** 쌓인 사건을 넘기고 비운다. 돌려준 배열은 부른 쪽 것이다 */
export function drainEvents(world: World): SimEvent[] {
  const out = world.events;
  world.events = [];
  return out;
}
