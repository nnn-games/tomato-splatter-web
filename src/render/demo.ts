// 렌더러 데모 하네스: 가짜 World로 전투·보스·전리품·날씨·쓰러짐·부하 장면을 돌리며 모든 사건 종류를 낸다. 브라우저에서 window.demo로 조종하고 캡처한다.
import '@/ui/theme.css';
import type {
  ActorBuild, ActorState, ArenaObjectState, DropState, Element, EnemyState, ItemInstance, LabFlags, Look, OrbitState, ProjectileState, Quality, Settings, SimEvent, StatusId, StatusState, SummonState,
  TelegraphState, World, ZoneState,
} from '@/core/contracts';
import { ELEMENTS } from '@/core/contracts';
import { basesOf, DB, getArena, WEAPON_CLASS_DEFS } from '@/data';
import { arenaEnemies, createArt, DEFAULT_LOOK } from '@/art';
import { createRenderer, type Renderer, type RenderStats } from './renderer';

export type DemoScene = 'combat' | 'boss' | 'loot' | 'weather' | 'down' | 'stress';
export interface DemoApi {
  load(scene: DemoScene, arena?: string): void;
  /** seconds만큼 60Hz로 진행하며 그린다 */
  advance(seconds: number): void;
  stats(): RenderStats & { scene: string; enemies: number; projectiles: number };
  /** seconds 동안 그리기만 재서 평균·최대(ms) */
  bench(seconds: number): { avg: number; max: number; p95: number; particles: number };
  set(patch: Partial<Settings>): void;
}

const LAB: LabFlags = { cards: true, ultimates: true, weaponLevels: true, loot: true, arenaRules: true, allies: true, evade: true, hitRoll: false, juice: true, trainingCap: 0.8, timeScale: 1, god: false, inputLag: 0, dirAim: false };
const SETTINGS: Settings = {
  master: 0.8, music: 0.6, sfx: 0.8, shake: 1, flash: 1, damageNumbers: true, juiceAmount: 1, hitstop: true, uiScale: 1, showTutorial: false, autoPickup: 'all', touch: 'off', keys: {}, lab: false, labFlags: LAB, fullscreen: false, holdToAttack: true,
};
const DT = 1 / 60;

/* ───────────────────────── 가짜 세계 만들기 ───────────────────────── */

let ids = 1;
function build(cls: ActorBuild['weapon']['weaponClass'], level: number, quality: Quality = 'rare'): ActorBuild {
  const base = basesOf('weapon', cls)[Math.min(2, basesOf('weapon', cls).length - 1)];
  const def = WEAPON_CLASS_DEFS[cls];
  return {
    level, sheet: {}, shield: def.hands === 1, triggers: [], moves: [],
    weapon: { uid: `w${ids++}`, base: base.code, weaponClass: cls, dmg: [5, 9], quality, level: 3, maxLevel: 20, xp: 0, ultimateOpen: false, art: base.art, name: base.name },
  };
}
function actor(kind: 'hero' | 'ally', name: string, look: Look, b: ActorBuild, x: number, y: number): ActorState {
  return {
    id: ids++, kind, name, look, x, y, vx: 0, vy: 0, face: -Math.PI / 2, radius: 1, life: 180, maxLife: 200, mana: 60, maxMana: 80, shieldHp: 0, level: b.level, anim: 'idle', animT: 0, animDur: 0.4, swing: 0,
    pose: 'slashR', invuln: 0, lock: 0, combo: 0, comboLeft: 0, cds: { heavy: 0, evade: 0, skill: 0, ultimate: 0, swap: 0, potion: 0 }, cdMax: { heavy: 6, evade: 2, skill: 8, ultimate: 30 },
    evadeCharges: 2, skillCharges: 1, whirling: false, stats: {}, build: b, activeSet: 0, statuses: [], buffs: [], flash: 0, downLeft: 0, reviveProgress: 0, potions: [], cards: [], dead: false, lastAct: 0,
    style: kind === 'ally' ? 'bold' : undefined,
  };
}
function enemy(def: string, x: number, y: number, state: EnemyState['state'] = 'idle', elite: string[] = []): EnemyState {
  const d = DB.enemies.get(def);
  const r = (d?.radius ?? 1) * (elite.length ? 1.2 : 1);
  const hp = 100;
  return {
    id: ids++, def, x, y, vx: 0, vy: 0, face: Math.PI, radius: r, hp, maxHp: hp, dmg: 5, level: 5, elite, boss: d?.role === 'boss', state, stateT: 0, stateDur: 0.8, attack: 0, statuses: [], stagger: 0, flash: 0, phase: 0,
    z: d?.float ? 0.6 : 0, hitBy: {}, spawnT: 0, dir: 0, shield: 0, owner: 0, barren: false,
  };
}
function status(id: StatusId, left = 3, stacks = 1): StatusState {
  return { id, left, power: 0.2, stacks, tick: 0, source: 0 };
}
function item(quality: Quality): ItemInstance {
  const cls = (['sword1h', 'axe2h', 'mace1h', 'sword2h'] as const)[ids % 4];
  const base = basesOf('weapon', cls)[0];
  const it: ItemInstance = { uid: `i${ids++}`, base: base.code, quality, ilvl: 10, affixes: [], implicit: [], sockets: 0, socketed: [], level: 1, xp: 0 };
  if (quality === 'magic') {
    const pre = [...DB.affixes.values()].find((a) => a.kind === 'prefix');
    if (pre) it.affixes.push({ id: pre.id, rolls: [1] });
  }
  if (quality === 'rare') it.rareName = '피 맺힌 송곳니';
  if (quality === 'unique') {
    const u = [...DB.uniques.values()][0];
    it.unique = u.id;
    it.base = u.base;
  }
  if (quality === 'set') {
    const p = [...DB.setPieces.values()][0];
    it.set = p.set.id;
    it.setPiece = p.piece.id;
    it.base = p.piece.base;
  }
  if (quality === 'runeword') it.runeword = [...DB.runewords.values()][0].id;
  return it;
}
function drop(kind: DropState['kind'], x: number, y: number, extra: Partial<DropState> = {}): DropState {
  return { id: ids++, x, y, vx: 0, vy: 0, z: 0, vz: 0, age: 1, kind, amount: 1, ...extra };
}
function newWorld(arena: string): World {
  ids = 1;
  const a = getArena(arena);
  const hero = actor('hero', '토마토 사냥꾼', DEFAULT_LOOK, build('sword1h', 12), 0, 4);
  const allies = [actor('ally', '양배추', { skin: 2, hair: 3, hairColor: 2, top: 2, bottom: 1 }, build('axe2h', 11), -3, 6), actor('ally', '무순', { skin: 1, hair: 5, hairColor: 4, top: 4, bottom: 2 }, build('mace1h', 11), 3, 6)];
  return {
    cfg: {
      seed: 7, arena, rank: 0, startWave: 1, hero: { name: hero.name, look: hero.look, sets: [hero.build, null], activeSet: 0, potions: [] }, allies: [], lab: { ...LAB }, reviveTokens: 1, lastSchools: [],
      loot: { kill: () => [], chest: () => [] },
    },
    time: 0, tick: 0, phase: 'wave', phaseT: 0, wave: 4, pattern: '', remaining: 10, waveTotal: 12, areaLevel: 5, band: 1, halfSize: a.halfSize, hero, actors: [hero, ...allies], enemies: [], projectiles: [], zones: [], orbits: [], summons: [],
    telegraphs: [], drops: [], objects: [], cardGauge: 0.4, harvest: 0.5, school: 'fire', offer: null, bossId: null, hitstop: 0, wind: { x: 0, y: 0 }, darkness: 0,
    tally: { kills: 0, eliteKills: 0, bossKills: 0, damage: 0, taken: 0, gold: 0, bandGold: 0, xp: 0, weaponXp: 0, items: 0, time: 0, maxWave: 4, cardsTaken: [], revived: 0, byTag: {} }, events: [], reviveUsed: false,
  };
}

/* ───────────────────────── 장면 진행 ───────────────────────── */

class Demo {
  w: World;
  scene: DemoScene = 'combat';
  t = 0;
  private events: SimEvent[] = [];
  private beat = 0;
  constructor(private readonly r: Renderer) {
    this.w = newWorld('T01');
  }

  load(scene: DemoScene, arena = 'T01'): void {
    this.scene = scene;
    this.w = newWorld(arena);
    this.t = 0;
    this.beat = 0;
    const w = this.w;
    const foes = arenaEnemies(arena).filter((id) => DB.enemies.get(id)?.role !== 'minion');
    const pickFoe = (i: number): string => foes[i % foes.length];
    if (scene === 'combat' || scene === 'down') {
      const states: EnemyState['state'][] = ['idle', 'move', 'windup', 'act', 'stunned', 'frozen', 'burrow', 'spawn', 'recover', 'move'];
      states.forEach((st, i) => {
        const a = (i / states.length) * Math.PI * 2;
        const e = enemy(pickFoe(i), Math.cos(a) * 12, 2 + Math.sin(a) * 8, st, i === 1 ? ['EM_RIND', 'EM_KNOT'] : []);
        e.stateDur = st === 'spawn' ? 0.6 : 0.9;
        e.hp = e.maxHp * (0.35 + 0.6 * ((i * 37) % 10) / 10);
        const sts: StatusId[][] = [['burn'], ['shock', 'mark'], ['poison'], ['chill'], [], [], [], [], ['bleed', 'weak'], ['root', 'fear']];
        e.statuses = sts[i].map((s) => status(s));
        w.enemies.push(e);
      });
      w.enemies[3].shield = 20;
      this.decorate(arena);
    }
    if (scene === 'boss') {
      const b = enemy(getArena(arena).bosses[0], 0, -7, 'idle');
      b.boss = true;
      b.hp = b.maxHp;
      w.enemies.push(b);
      w.bossId = b.id;
      w.phase = 'boss';
      w.enemies.push(enemy(pickFoe(0), -6, -3, 'move'), enemy(pickFoe(1), 6, -2, 'move'));
      this.decorate(arena);
    }
    if (scene === 'loot') {
      const qs: Quality[] = ['normal', 'magic', 'rare', 'unique', 'set', 'runeword'];
      qs.forEach((q, i) => w.drops.push(drop('item', -7.5 + i * 3, 0, { item: item(q), beam: q })));
      w.drops.push(drop('gold', -4, 2.5, { amount: 80 }), drop('rune', -2, 2.5, { ref: [...DB.runes.keys()][0] }), drop('gem', 0, 2.5, { ref: [...DB.gems.keys()][0] }), drop('potion', 2, 2.5, { ref: [...DB.potions.keys()][0] }));
      w.drops.push(drop('heart', 4, 2.5), drop('xp', 6, 2.5), drop('chest', 0, -4));
      w.phase = 'checkpoint';
    }
    if (scene === 'weather') {
      this.ruleObjects(arena);
      for (let i = 0; i < 6; i++) w.enemies.push(enemy(pickFoe(i), -8 + i * 3, -4 + (i % 2) * 3, 'move'));
    }
    if (scene === 'stress') {
      for (let i = 0; i < 60; i++) {
        const e = enemy(pickFoe(i), (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 22, i % 5 === 0 ? 'windup' : 'move', i % 15 === 0 ? ['EM_RIND'] : []);
        e.hp = e.maxHp * Math.random();
        if (i % 4 === 0) e.statuses.push(status(ELEMENT_STATUS[ELEMENTS[i % 5]]));
        w.enemies.push(e);
      }
      for (let i = 0; i < 120; i++) w.projectiles.push(this.projectile(i % 3 === 0 ? 'hero' : 'enemy', (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 22, ELEMENTS[i % 5]));
      this.decorate(arena);
    }
    if (scene === 'down') w.hero.life = w.hero.maxLife * 0.18;
  }
  private projectile(team: 'hero' | 'enemy', x: number, y: number, el: Element): ProjectileState {
    const a = Math.random() * Math.PI * 2;
    const vfx = team === 'hero' ? (['fireball', 'icicle', 'spark', 'spore', 'blade'] as const)[ELEMENTS.indexOf(el)] : 'orb';
    return { id: ids++, team, x, y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, radius: 0.5, life: 99, age: 0, vfx, element: el, z: 0.6 };
  }
  /** 투사체·장판·궤도·소환·덫·예고·전장 물체·전리품 */
  private decorate(arena: string): void {
    const w = this.w;
    for (let i = 0; i < 6; i++) w.projectiles.push(this.projectile(i < 3 ? 'enemy' : 'hero', -4 + i * 1.6, -1 + (i % 2), ELEMENTS[i % 5]));
    const zone = (team: 'hero' | 'enemy', x: number, y: number, r: number, vfx: string, el: Element, delay = 0): ZoneState => ({ id: ids++, team, x, y, radius: r, left: 4, total: 4, age: 1, vfx, element: el, delay });
    w.zones.push(zone('enemy', -9, 9, 3, 'lava', 'fire'), zone('hero', 9, 9, 3.5, 'frost_pond', 'cold'), zone('enemy', 0, 12, 2.5, 'poison', 'poison', 0.6));
    const orbits: OrbitState[] = [0, 1, 2].map(() => ({ id: ids++, x: 0, y: 0, size: 0.6, vfx: 'blade', element: 'physical' as Element }));
    w.orbits.push(...orbits);
    const sum = (unit: string, x: number, y: number): SummonState => ({ id: ids++, unit, x, y, face: 0, left: 8, anim: 'move', animT: 0 });
    w.summons.push(sum('vineling', -5, 8), sum('golem', 5, 9));
    const tg = (team: 'hero' | 'enemy', shape: TelegraphState['shape'], x: number, y: number, extra: Partial<TelegraphState>): TelegraphState => ({
      id: ids++, team, shape, x, y, angle: 0, arcDeg: 90, radius: 3, inner: 1.5, length: 8, width: 2, t: 0, dur: 1.2, element: 'physical', ...extra,
    });
    w.telegraphs.push(
      tg('enemy', 'circle', -10, -4, { radius: 3 }), tg('enemy', 'arc', 10, -4, { angle: Math.PI * 0.75, arcDeg: 100, radius: 4 }), tg('enemy', 'line', -12, 2, { angle: 0.2, length: 9, width: 2, element: 'fire' }),
      tg('enemy', 'ring', 0, -9, { radius: 4, inner: 2.2, element: 'cold' }), tg('hero', 'circle', 6, 1, { radius: 2.5, element: 'lightning' }),
    );
    const trap = (x: number, y: number, el: number): ArenaObjectState => ({ id: ids++, kind: 'trap', x, y, radius: 2, phase: 1, hp: 1, active: true, data: el });
    w.objects.push(trap(-2, 10, 1), trap(2, 10, 2));
    this.ruleObjects(arena);
    w.drops.push(drop('gold', 1.5, 7, { amount: 30 }), drop('item', -1.5, 7.5, { item: item('rare'), beam: 'rare' }));
  }
  private ruleObjects(arena: string): void {
    const w = this.w;
    const rule = getArena(arena).rule;
    const h = w.halfSize;
    const o = (kind: string, x: number, y: number, extra: Partial<ArenaObjectState> = {}): ArenaObjectState => ({ id: ids++, kind, x, y, radius: 5, phase: 0, hp: 3, active: false, data: 0, ...extra });
    switch (rule.r) {
      case 'vents':
        for (let i = 0; i < rule.count; i++) {
          const a = (i / rule.count) * Math.PI * 2;
          w.objects.push(o('vent', Math.cos(a) * h * 0.55, Math.sin(a) * h * 0.55, { radius: rule.radius, data: i }));
        }
        break;
      case 'ice':
        w.objects.push(o('crack', -6, -2, { phase: 0.2, active: true }), o('crack', 6, -2, { phase: 0.6, active: true }), o('crack', 0, 8, { phase: 0.95, active: true }));
        break;
      case 'sand':
        w.darkness = 0.55;
        w.wind = { x: 3.5, y: 1 };
        break;
      case 'crystals':
        for (let i = 0; i < 4; i++) w.objects.push(o('crystal', -9 + i * 6, -6, { hp: 3 - i, phase: i === 3 ? 0.5 : 0 }));
        break;
      case 'regrowth':
        for (let i = 0; i < 3; i++) w.objects.push(o('seed', -4 + i * 4, -6, { phase: i / 3 + 0.1 }));
        break;
      case 'gears':
        w.objects.push(o('gear', 0, 0, { radius: rule.radius }), o('gear', h * 0.25, -h * 0.25, { radius: rule.radius, data: 1 }), o('gear', -h * 0.25, -h * 0.25, { radius: rule.radius, data: 2 }));
        break;
      case 'bloodmoon':
        w.objects.push(o('moonlight', -6, -4, { active: true }), o('moonlight', 7, 2, { active: true }));
        this.events.push({ e: 'arena', what: 'moon.rise' });
        break;
      case 'gusts':
        w.objects.push(o('wind', -8, -6, { active: true }), o('wind', 8, -6));
        w.wind = { x: -7, y: 0 };
        break;
      case 'tide':
        w.objects.push(o('tide', 0, 0, { data: 0, phase: 0.6 }));
        break;
      case 'lightning':
        w.objects.push(o('rod', -h * 0.3, -h * 0.3, { active: true }), o('rod', h * 0.3, -h * 0.3));
        break;
      case 'bones':
        w.objects.push(o('bones', -5, -5), o('bones', 5, -5, { phase: 0.8 }));
        break;
      case 'rifts':
        w.objects.push(o('rift', -8, -5, { active: true, data: 0 }), o('rift', 8, -5, { active: true, data: 0 }), o('rift', 0, 9, { data: 1 }));
        break;
      case 'tomes':
        w.objects.push(o('tome_edge', -6, -6, { active: true }), o('tome_echo', 6, -6));
        break;
      case 'stars':
        w.objects.push(o('star', 6, -4, { phase: 0.6, radius: 7 }), o('star_shard', -4, 2));
        break;
      case 'brew':
        for (let i = 0; i < 4; i++) w.objects.push(o('brew', i % 2 ? 9 : -9, i < 2 ? -6 : 6, { data: i, radius: 6 }));
        break;
    }
  }

  /** 시간이 흐르며 상태를 바꾸고 사건을 낸다 */
  private tick(dt: number): void {
    const w = this.w;
    this.t += dt;
    w.time += dt;
    const ev = this.events;
    const hero = w.hero;
    const beat = Math.floor(this.t / 0.45);
    const fresh = beat !== this.beat;
    this.beat = beat;
    // 영웅: 연속기를 휘두르고 가끔 구르고 회전한다
    const cls = hero.build.weapon.weaponClass;
    const combo = WEAPON_CLASS_DEFS[cls].combo;
    const target = w.enemies.find((e) => e.hp > 0 && e.state !== 'burrow' && !e.boss) ?? w.enemies[0];
    if (target) hero.face = Math.atan2(target.y - hero.y, target.x - hero.x);
    for (const a of w.actors) {
      a.animT += dt;
      a.flash = Math.max(0, a.flash - dt);
      a.invuln = Math.max(0, a.invuln - dt);
      if (a.downLeft > 0) continue;
      if (a !== hero) {
        a.face = Math.sin(this.t + a.id) * 2;
        if (a.animT > a.animDur) {
          a.anim = a.anim === 'run' ? 'attack' : 'run';
          a.animT = 0;
          a.animDur = 0.45;
          a.pose = WEAPON_CLASS_DEFS[a.build.weapon.weaponClass].combo[0].pose;
        }
        a.x += Math.cos(a.face) * (a.anim === 'run' ? 3 : 0) * dt;
        a.y += Math.sin(a.face) * (a.anim === 'run' ? 3 : 0) * dt * 0.3;
      }
    }
    if (this.scene !== 'loot' && this.scene !== 'weather' && hero.downLeft <= 0 && !hero.dead && fresh) {
      const k = beat % 9;
      if (k < 5) {
        const sw = combo[k % combo.length];
        hero.anim = 'attack';
        hero.pose = sw.pose;
        hero.animT = 0;
        hero.animDur = 0.4;
        ev.push({ e: 'swing', actor: hero.id, cls, pose: sw.pose, x: hero.x, y: hero.y, angle: hero.face, range: sw.range, arcDeg: sw.arcDeg, move: 'basic', element: k === 4 ? 'fire' : 'physical', finisher: k === combo.length - 1 });
        if (target) this.hitEnemy(target, k === 4, k === 4 ? 'fire' : 'physical');
      } else if (k === 5) {
        hero.anim = 'evade';
        hero.animT = 0;
        hero.animDur = 0.34;
        hero.invuln = 0.3;
        ev.push({ e: 'evade', actor: hero.id, x: hero.x, y: hero.y, perfect: beat % 18 === 5 });
      } else if (k === 6) {
        hero.anim = 'heavy';
        hero.pose = WEAPON_CLASS_DEFS[cls].heavy.pose;
        hero.animT = 0;
        hero.animDur = 0.6;
        ev.push({ e: 'swing', actor: hero.id, cls, pose: hero.pose, x: hero.x, y: hero.y, angle: hero.face, range: 4, arcDeg: 160, move: 'heavy', element: 'physical', finisher: false });
        if (target) this.hitEnemy(target, true, 'physical');
      } else if (k === 7) {
        hero.anim = 'whirl';
        hero.whirling = true;
        hero.animT = 0;
        hero.animDur = 0.9;
      } else {
        hero.whirling = false;
        hero.anim = 'idle';
        this.extraEvents(beat);
      }
    }
    // 적
    for (const e of w.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.stateT += dt;
      if (e.state === 'move') {
        e.face = Math.atan2(hero.y - e.y, hero.x - e.x);
        const d = Math.hypot(hero.x - e.x, hero.y - e.y);
        if (d > 3) {
          e.x += Math.cos(e.face) * 2 * dt;
          e.y += Math.sin(e.face) * 2 * dt;
        }
      }
      if (e.stateT > e.stateDur && this.scene !== 'stress') {
        e.stateT = 0;
        if (e.state === 'windup') {
          e.state = 'act';
          if (e.boss) this.bossAttack(e);
        } else if (e.state === 'act') e.state = 'recover';
        else if (e.state === 'recover') e.state = e.boss ? 'windup' : 'idle';
        else if (e.state === 'spawn') e.state = 'idle';
      } else if (e.stateT > e.stateDur) e.stateT = 0;
      for (const s of e.statuses) s.left = 3;
    }
    for (const p of w.projectiles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (Math.abs(p.x) > 16) p.vx *= -1;
      if (Math.abs(p.y) > 12) p.vy *= -1;
    }
    for (const tg of w.telegraphs) tg.t = (tg.t + dt) % (tg.dur + 0.3);
    w.orbits.forEach((o, i) => {
      const a = this.t * 3 + (i / w.orbits.length) * Math.PI * 2;
      o.x = hero.x + Math.cos(a) * 2.6;
      o.y = hero.y + Math.sin(a) * 2.6;
    });
    for (const s of w.summons) {
      s.animT += dt;
      s.face = Math.sin(this.t);
      s.x += Math.cos(this.t) * dt;
    }
    for (const z of w.zones) {
      z.age += dt;
      if (z.delay > 0) z.delay = Math.max(0, z.delay - dt * 0.3);
    }
    for (const o of w.objects) {
      if (o.kind === 'vent') {
        const k = (this.t / 1.2 + o.data) % 6;
        o.active = k < 1.3;
        o.phase = !o.active && k > 5 ? k - 5 : 0;
      }
      if (o.kind === 'crack') o.phase = (o.phase + dt * 0.3) % 1;
      if (o.kind === 'seed') o.phase = (o.phase + dt * 0.2) % 1;
      if (o.kind === 'star') o.phase = (o.phase + dt * 0.33) % 1;
      if (o.kind === 'tide') o.phase = 0.6 + 0.4 * Math.sin(this.t * 0.8);
    }
    for (const d of w.drops) d.age += dt;
    this.sceneScript(dt);
  }
  private hitEnemy(e: EnemyState, crit: boolean, el: Element): void {
    const ev = this.events;
    const amount = crit ? 128 + Math.random() * 40 : 18 + Math.random() * 12;
    e.flash = 0.12;
    e.hp -= amount * 0.4;
    const killed = e.hp <= 0;
    ev.push({ e: 'hit', target: e.id, enemy: e.def, x: e.x, y: e.y, angle: Math.atan2(e.y - this.w.hero.y, e.x - this.w.hero.x), amount, crit, element: el, tag: 'basic', heavy: crit, killed, by: this.w.hero.id });
    if (killed) this.killEnemy(e, crit, el);
  }
  private killEnemy(e: EnemyState, crit: boolean, el: Element): void {
    const w = this.w;
    const a = Math.atan2(e.y - w.hero.y, e.x - w.hero.x);
    this.events.push({ e: 'kill', enemy: e.def, x: e.x, y: e.y, angle: a, radius: e.radius, crit, overkill: crit ? 1.2 : 0.2, element: el, elite: e.elite.length > 0, boss: e.boss, tag: crit ? 'heavy' : 'basic' });
    if (e.boss) return;
    // 같은 종이 다른 자리에 다시 나온다
    const n = Math.random() * Math.PI * 2;
    e.x = Math.cos(n) * 9;
    e.y = 2 + Math.sin(n) * 6;
    e.hp = e.maxHp;
    e.state = 'spawn';
    e.stateT = 0;
    this.events.push({ e: 'drop', drop: ids, quality: crit ? 'unique' : undefined, x: e.x, y: e.y });
  }
  private bossAttack(b: EnemyState): void {
    this.w.telegraphs.push({ id: ids++, team: 'enemy', shape: b.attack % 2 ? 'ring' : 'arc', x: b.x, y: b.y, angle: Math.PI / 2, arcDeg: 120, radius: 7, inner: 3, length: 0, width: 0, t: 0, dur: 1, element: 'fire' });
    b.attack++;
    if (this.w.telegraphs.length > 8) this.w.telegraphs.splice(0, 1);
  }
  /** 사건 종류를 고루 낸다 */
  private extraEvents(beat: number): void {
    const w = this.w;
    const h = w.hero;
    const ev = this.events;
    const e = w.enemies[beat % Math.max(1, w.enemies.length)];
    const list: SimEvent[] = [
      { e: 'vfx', name: 'fire_burst', x: h.x + 3, y: h.y - 2, radius: 2.5, element: 'fire' },
      { e: 'vfx', name: 'storm_chain', x: h.x, y: h.y, x2: (e?.x ?? 4), y2: (e?.y ?? 0), element: 'lightning' },
      { e: 'vfx', name: 'sunbeam', x: h.x, y: h.y, x2: h.x + 10, y2: h.y - 4, dur: 0.6, element: 'fire' },
      { e: 'vfx', name: 'strike:meteor', x: h.x - 4, y: h.y - 3, radius: 2.5, element: 'fire' },
      { e: 'vfx', name: 'frostNova', x: h.x, y: h.y, radius: 4, element: 'cold' },
      { e: 'status', target: e?.id ?? 0, id: (['freeze', 'burn', 'shock', 'bleed', 'stun'] as StatusId[])[beat % 5], x: e?.x ?? 0, y: e?.y ?? 0 },
      { e: 'heal', actor: h.id, amount: 24, x: h.x, y: h.y },
      { e: 'skill', actor: h.id, id: [...DB.cards.values()].find((c) => c.kind === 'skill')?.id ?? '', x: h.x, y: h.y },
      { e: 'ultimate', actor: h.id, id: [...DB.ultimates.keys()][beat % 5], x: h.x, y: h.y },
      { e: 'potion', actor: h.id, slot: 0, id: [...DB.potions.keys()][0] },
      { e: 'summon', unit: 'vineling', x: h.x - 2, y: h.y + 2 },
      { e: 'shieldBreak', actor: h.id, x: h.x, y: h.y },
      { e: 'stagger', target: e?.id ?? 0, x: e?.x ?? 0, y: e?.y ?? 0 },
      { e: 'heroHit', actor: h.id, x: h.x, y: h.y, amount: 14, element: 'physical', blocked: beat % 2 === 0, angle: 0.5 },
      { e: 'arena', what: 'vent.burst', x: 4, y: -6, radius: 5 },
      { e: 'pickup', spec: { kind: 'gold', amount: 37 }, x: h.x + 1, y: h.y },
      { e: 'xp', amount: 12, weaponXp: 4 },
      { e: 'cardOffer' },
      { e: 'cardTaken', id: [...DB.cards.keys()][beat % 20], rank: 1 },
      { e: 'resonance', school: 'fire', count: 2 },
      { e: 'wave', wave: 5, pattern: '' },
      { e: 'waveClear', wave: 4 },
      { e: 'shake', amount: 0.3 },
      { e: 'sound', id: 'hit.slash' },
      { e: 'toast', text: '시험' },
    ];
    ev.push(list[beat % list.length]);
  }
  /** 장면마다의 대본 */
  private sceneScript(dt: number): void {
    const w = this.w;
    const ev = this.events;
    const at = (sec: number): boolean => this.t - dt < sec && this.t >= sec;
    const hero = w.hero;
    if (this.scene === 'boss') {
      const b = w.enemies.find((e) => e.boss);
      if (at(0.05) && b) {
        ev.push({ e: 'bossIntro', boss: b.def });
        b.state = 'windup';
        b.stateDur = 1;
      }
      if (at(3) && b) ev.push({ e: 'bossPhase', boss: b.def, phase: 1, say: '내 국물 맛을 보여 주마!' });
      if (at(6) && b) {
        b.hp = 0;
        ev.push({ e: 'kill', enemy: b.def, x: b.x, y: b.y, angle: 1, radius: b.radius, crit: true, overkill: 2, element: 'physical', elite: false, boss: true, tag: 'heavy' });
        ev.push({ e: 'bossDown', boss: b.def, x: b.x, y: b.y });
        w.enemies = w.enemies.filter((e) => e !== b);
        w.bossId = null;
        w.drops.push(drop('chest', b.x, b.y));
      }
      if (at(8)) ev.push({ e: 'checkpoint', wave: 10 });
    }
    if (this.scene === 'loot') {
      if (at(1.5)) ev.push({ e: 'checkpoint', wave: 10 });
      if (at(0.5)) for (const d of w.drops) ev.push({ e: 'drop', drop: d.id, quality: d.item?.quality, x: d.x, y: d.y });
      const gold = w.drops.find((d) => d.kind === 'gold');
      if (gold && this.t > 2) {
        // 자석: 영웅 쪽으로 끌려온다
        const dx = hero.x - gold.x;
        const dy = hero.y - gold.y;
        const d = Math.hypot(dx, dy);
        gold.vx = (dx / Math.max(0.1, d)) * 14;
        gold.vy = (dy / Math.max(0.1, d)) * 14;
        gold.x += gold.vx * dt;
        gold.y += gold.vy * dt;
        if (d < 0.6) {
          ev.push({ e: 'pickup', spec: { kind: 'gold', amount: gold.amount }, x: gold.x, y: gold.y });
          w.drops = w.drops.filter((x) => x !== gold);
        }
      }
    }
    if (this.scene === 'weather') {
      const r = getArena(w.cfg.arena).rule.r;
      if (r === 'lightning' && Math.floor(this.t / 1.3) !== Math.floor((this.t - dt) / 1.3)) ev.push({ e: 'arena', what: 'bolt.strike', x: (Math.random() - 0.5) * 16, y: (Math.random() - 0.5) * 10, radius: 5 });
      if (r === 'stars' && at(1.2)) ev.push({ e: 'arena', what: 'star.land', x: 6, y: -4, radius: 7 });
      if (r === 'ice' && at(1)) ev.push({ e: 'arena', what: 'ice.break', x: 0, y: 8 });
      if (r === 'crystals' && at(1)) ev.push({ e: 'arena', what: 'crystal.break', x: -9, y: -6, radius: 7 });
    }
    if (this.scene === 'down') {
      if (at(1)) {
        hero.downLeft = 10;
        hero.anim = 'down';
        hero.animT = 0;
        hero.animDur = 0.5;
        w.phase = 'downed';
        ev.push({ e: 'down', actor: hero.id, x: hero.x, y: hero.y });
      }
      if (hero.downLeft > 0) hero.reviveProgress = Math.min(1, (this.t - 1) / 3);
      if (at(3)) {
        w.phase = 'dead';
        hero.dead = true;
        ev.push({ e: 'dead' });
      }
      if (at(4)) ev.push({ e: 'ended', reason: 'dead' });
    }
    if (this.scene === 'stress') {
      // 매 박자 셋을 터뜨려 입자를 600 가까이 유지한다
      if (Math.floor(this.t / 0.1) !== Math.floor((this.t - dt) / 0.1))
        for (let i = 0; i < 2; i++) {
          const e = w.enemies[Math.floor(Math.random() * w.enemies.length)];
          this.hitEnemy(e, Math.random() < 0.3, ELEMENTS[Math.floor(Math.random() * 5)]);
          e.hp = 0;
          this.killEnemy(e, false, 'physical');
        }
    }
  }
  frame(): void {
    this.tick(DT);
    this.w.events = this.events;
    this.r.drawRun(this.w, this.events, DT);
    this.events = [];
  }
}
const ELEMENT_STATUS: Readonly<Record<Element, StatusId>> = { physical: 'bleed', fire: 'burn', cold: 'chill', lightning: 'shock', poison: 'poison' };

/** 페이지에 캔버스를 만들고 window.demo를 연다 */
export function startDemo(): DemoApi {
  const canvas = document.createElement('canvas');
  document.body.style.margin = '0';
  document.body.style.background = '#000';
  document.body.appendChild(canvas);
  const art = createArt();
  const settings: Settings = { ...SETTINGS };
  const r = createRenderer(canvas, art, () => settings);
  r.resize(window.innerWidth, window.innerHeight);
  const demo = new Demo(r);
  demo.load('combat');
  const api: DemoApi = {
    load: (scene, arena) => demo.load(scene, arena),
    advance(seconds) {
      for (let i = 0; i < Math.round(seconds / DT); i++) demo.frame();
    },
    stats: () => ({ ...r.stats(), scene: demo.scene, enemies: demo.w.enemies.length, projectiles: demo.w.projectiles.length }),
    bench(seconds) {
      const times: number[] = [];
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        const t0 = performance.now();
        demo.frame();
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      return { avg: times.reduce((s, v) => s + v, 0) / Math.max(1, times.length), max: times[times.length - 1] ?? 0, p95: times[Math.floor(times.length * 0.95)] ?? 0, particles: r.stats().particles };
    },
    set(patch) {
      Object.assign(settings, patch);
    },
  };
  (window as unknown as { demo: DemoApi }).demo = api;
  return api;
}
startDemo();
