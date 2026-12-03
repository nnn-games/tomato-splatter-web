// 전장 규칙 물체와 날씨: 분출구·얼음 금·수정·싹·톱니판(흐르는 화살표)·피뢰침·뼈 무더기·균열·마도서·별·탕약·조수, 모래폭풍 시야, 붉은 달, 바람, 비·눈 같은 분위기 입자.
import type { ArenaDef, ArenaObjectState, ArenaRule, Element, World } from '@/core/contracts';
import { PX_PER_STUD } from '@/core/util';
import { AMBIENT, BITS, type Art } from '@/art';
import type { RunCamera } from '../camera';
import type { Lighting } from '../light';
import type { Particles } from '../particles';
import { rgba, type Ctx, type Gfx } from './gfx';

/** 전장 분위기 입자(art의 AMBIENT 이름) */
const MOOD: Readonly<Record<string, string>> = {
  forge: 'ember', ice: 'snow', desert: 'sand', crystal: 'star', forest: 'pollen', brass: 'dust', gothic: 'petal', sky: 'wind', coral: 'fog', storm: 'rain', crypt: 'fog', rift: 'ash', library: 'page', astral: 'star', alchemy: 'fog',
};

export interface ObjectLook { id: string; flat: boolean; alpha: number; rotate: number; light: { color: string; r: number; add: number } | null }

/** 규칙 물체 하나를 무엇으로 그릴지 정한다. kind를 먼저 보고, 모르면 규칙 종류로 고른다 */
export function objectLook(rule: ArenaRule, o: ArenaObjectState, art: Art, wave: number): ObjectLook | null {
  const k = o.kind;
  const has = (id: string): boolean => art.has(id);
  const look = (id: string, flat: boolean, light: ObjectLook['light'] = null, rotate = 0, alpha = 1): ObjectLook | null => (has(id) ? { id, flat, alpha, rotate, light } : null);
  switch (rule.r) {
    case 'vents':
      return o.active ? look('prop/rule_vent_fire', true, { color: '#ff7a2e', r: 70, add: 0.6 }) : o.phase > 0 ? look('prop/rule_vent_warn', true, { color: '#ff5a1e', r: 46, add: 0.25 + 0.3 * Math.min(1, o.phase) }) : look('prop/rule_vent', true);
    case 'ice':
      return o.active || o.phase < 1 ? look(`prop/rule_crack_${Math.min(2, Math.floor(Math.max(0, o.phase) * 3))}`, true) : null;
    case 'crystals':
      if (o.hp <= 0) return o.phase > 0 ? look('prop/rule_crystal_grow', false, { color: '#c08aff', r: 24, add: 0.2 }) : look('prop/rule_crystal_broken', false);
      return look(o.hp >= rule.hp ? 'prop/rule_crystal' : o.hp >= rule.hp - 1 ? 'prop/rule_crystal_hit1' : 'prop/rule_crystal_hit2', false, { color: '#b98cff', r: 30, add: 0.3 });
    case 'regrowth':
      return look(`prop/rule_seed_${Math.min(2, Math.floor(Math.max(0, o.phase) * 3))}`, false);
    case 'gears': {
      // 바깥 판은 시계 방향의 다음 판을, 가운데 판은 웨이브마다 90도씩 돈 쪽을 가리킨다
      const center = Math.hypot(o.x, o.y) < 1;
      const flow = center ? (wave % 4) * (Math.PI / 2) : Math.atan2(o.y, o.x) + Math.PI * 0.75;
      const cw = center || o.data % 2 === 0;
      return look(cw ? 'prop/rule_gear_cw' : 'prop/rule_gear_ccw', true, null, flow);
    }
    case 'bloodmoon':
      return look('prop/rule_moonlight', true, { color: '#ff3040', r: 50, add: o.active ? 0.3 : 0.1 }, 0, o.active ? 1 : 0.45);
    case 'gusts':
      return look(o.active ? 'prop/rule_wind_active' : 'prop/rule_wind', false, o.active ? { color: '#bff0ff', r: 26, add: 0.25 } : null);
    case 'tide':
      return null;
    case 'lightning':
      return look(o.active ? 'prop/rule_rod_charged' : 'prop/rule_rod', false, o.active ? { color: '#ffe45c', r: 40, add: 0.45 } : null, 0, o.phase < 0 ? 0.7 : 1);
    case 'bones':
      return look(o.phase > 0.5 ? 'prop/rule_bones_rattle' : 'prop/rule_bones', false);
    case 'rifts':
      return look(`prop/rule_rift_${((o.data % 3) + 3) % 3}${o.active ? '' : '_closed'}`, true, o.active ? { color: '#b070ff', r: 34, add: 0.3 } : null);
    case 'tomes': {
      const id = /^tome_/.test(k) ? k : `tome_${['edge', 'echo', 'feather', 'cover', 'margin'][((o.data % 5) + 5) % 5]}`;
      return look(o.active ? `prop/rule_${id}` : `prop/rule_${id}_closed`, false, o.active ? { color: '#ffe0a0', r: 30, add: 0.3 } : null);
    }
    case 'stars':
      if (/shard/.test(k)) return look('prop/rule_star_shard', false, { color: '#c7d3ff', r: 18, add: 0.35 });
      if (/crater/.test(k)) return look('prop/rule_star_crater', true);
      return look('prop/rule_star_mark', true, { color: '#c7d3ff', r: 40, add: 0.15 + 0.25 * Math.max(0, Math.min(1, o.phase)) });
    case 'brew': {
      const el = rule.pools[((o.data % rule.pools.length) + rule.pools.length) % rule.pools.length]?.element ?? 'fire';
      return look(`prop/rule_brew_${el}${o.phase > 0.85 ? '_shift' : ''}`, true, { color: BREW_LIGHT[el], r: 48, add: 0.25 });
    }
    case 'sand':
      return null;
  }
}
/** 규칙마다 objectLook·날씨가 쓰는 그림의 앞머리 */
const RULE_PROPS: Readonly<Record<ArenaRule['r'], readonly string[]>> = {
  vents: ['prop/rule_vent'], ice: ['prop/rule_crack_'], crystals: ['prop/rule_crystal'], regrowth: ['prop/rule_seed_'], gears: ['prop/rule_gear_'], bloodmoon: ['prop/rule_moon'],
  gusts: ['prop/rule_wind', 'prop/rule_gust'], tide: ['prop/rule_tide'], lightning: ['prop/rule_rod'], bones: ['prop/rule_bones'], rifts: ['prop/rule_rift_'], tomes: ['prop/rule_tome_'],
  stars: ['prop/rule_star_', 'prop/rule_constellation_'], brew: ['prop/rule_brew_'], sand: ['prop/rule_sand'],
};
/**
 * 전장 규칙 물체의 그림 전부. 분출구 불길처럼 움직이는 것은 처음 그릴 때 0.1초 안팎 걸려 첫 웨이브에 프레임이 튀므로
 * 불러오기 화면에서 함께 만든다(art.sets.arena는 장식 소품만 담는다).
 */
export function arenaWarmIds(art: Art, def: ArenaDef): string[] {
  const heads = RULE_PROPS[def.rule.r];
  return art.ids().filter((id) => heads.some((h) => id.startsWith(h)));
}
const BREW_LIGHT: Readonly<Record<Element, string>> = { fire: '#ff8a3a', cold: '#8fe8ff', poison: '#a8f060', lightning: '#ffe45c', physical: '#ffffff' };

export class ArenaDrawer {
  private ambientLeft = 0;
  private weatherT = 0;
  /** 붉은 달이 떠 있는가(사건과 물체로 정한다) */
  moon = 0;
  moonUp = false;
  private def: ArenaDef | null = null;
  private readonly pats = new WeakMap<CanvasImageSource & object, CanvasPattern>();

  constructor(private readonly art: Art, private readonly gfx: Gfx, private readonly parts: Particles) {}

  reset(def: ArenaDef): void {
    this.def = def;
    this.moon = 0;
    this.moonUp = false;
    this.ambientLeft = 0;
  }
  /** 물체 하나(층은 부르는 쪽이 고른다) */
  object(g: Ctx, cam: RunCamera, o: ArenaObjectState, look: ObjectLook, t: number, light: Lighting): void {
    if (!cam.visible(o.x, o.y, 80)) return;
    const s = this.art.get(look.id);
    const f = s.frames[Math.floor((t + o.id * 0.21) * s.fps) % s.frames.length];
    const x = cam.sx(o.x);
    const y = cam.sy(o.y);
    g.globalAlpha = look.alpha;
    g.drawImage(this.gfx.canvas(f), x - s.ax, y - s.ay);
    g.globalAlpha = 1;
    if (look.rotate !== 0 || /gear/.test(look.id)) this.flowArrows(g, x, y, look.rotate, t);
    if (look.light) light.add(o.x, o.y - 1, look.light.r, look.light.color, look.light.add, look.light.add + 0.2);
  }
  /** 톱니판 안쪽에 흐르는 화살표 셋 */
  private flowArrows(g: Ctx, x: number, y: number, angle: number, t: number): void {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.fillStyle = 'rgba(255,226,150,0.85)';
    g.strokeStyle = 'rgba(40,20,10,0.8)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const u = (((t * 0.8 + i / 3) % 1) - 0.5) * 60;
      g.globalAlpha = 1 - Math.abs(u) / 34;
      g.beginPath();
      g.moveTo(u + 6, 0);
      g.lineTo(u - 3, -6);
      g.lineTo(u - 3, -2.5);
      g.lineTo(u - 8, -2.5);
      g.lineTo(u - 8, 2.5);
      g.lineTo(u - 3, 2.5);
      g.lineTo(u - 3, 6);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  /** 조수: 벽 하나에서 차오르는 물 띠. 물체가 띠의 쪽(data 0 북 1 동 2 남 3 서)과 찬 정도(phase)를 준다 */
  tide(g: Ctx, cam: RunCamera, o: ArenaObjectState, band: number, half: number, t: number): void {
    const fill = Math.max(0, Math.min(1, o.phase)) * band;
    if (fill <= 0.05) return;
    const side = ((o.data % 4) + 4) % 4;
    const x0 = side === 3 ? -half : side === 1 ? half - fill : -half;
    const y0 = side === 0 ? -half : side === 2 ? half - fill : -half;
    const w = side === 1 || side === 3 ? fill : half * 2;
    const h = side === 0 || side === 2 ? fill : half * 2;
    const water = this.art.get('prop/rule_tide');
    const f = water.frames[Math.floor(t * water.fps) % water.frames.length];
    const tile = this.gfx.canvas(f);
    let pat = this.pats.get(tile) ?? null;
    if (!pat) {
      pat = g.createPattern(tile, 'repeat');
      if (pat) this.pats.set(tile, pat);
    }
    const sx = cam.sx(x0);
    const sy = cam.sy(y0);
    const pw = Math.round(w * PX_PER_STUD);
    const ph = Math.round(h * PX_PER_STUD);
    if (pat) {
      pat.setTransform(new DOMMatrix([1, 0, 0, 1, -cam.originX, -cam.originY]));
      g.fillStyle = pat;
      g.fillRect(sx, sy, pw, ph);
    }
    // 앞선(거품)
    const edge = this.art.get('prop/rule_tide_edge');
    const ef = this.gfx.canvas(edge.frames[Math.floor(t * edge.fps) % edge.frames.length]);
    g.save();
    if (side === 0 || side === 2) {
      const ey = side === 0 ? sy + ph : sy;
      g.translate(0, ey);
      if (side === 2) g.scale(1, -1);
      for (let x = sx - (((sx + cam.originX) % 64) + 64) % 64; x < sx + pw; x += 64) g.drawImage(ef, x, -edge.ay);
    } else {
      const ex = side === 3 ? sx + pw : sx;
      g.translate(ex, 0);
      // 서쪽 띠는 반시계로 돌려 물이 왼쪽, 동쪽 띠는 시계로 돌려 물이 오른쪽에 온다
      g.rotate(side === 3 ? -Math.PI / 2 : Math.PI / 2);
      const from = side === 3 ? -(sy + ph) : sy;
      for (let lx = from; lx < from + ph; lx += 64) g.drawImage(ef, lx, -edge.ay);
    }
    g.restore();
  }

  /** 분위기 입자와 날씨 입자를 만든다 */
  updateWeather(dt: number, w: World, cam: RunCamera, amount: number): void {
    const def = this.def;
    if (!def) return;
    this.weatherT += dt;
    this.moon += ((this.moonUp ? 1 : 0) - this.moon) * Math.min(1, dt * 1.5);
    const mood = AMBIENT[MOOD[def.tileset] ?? 'dust'] ?? AMBIENT.dust;
    const rate = (def.tileset === 'storm' ? 30 : def.rule.r === 'sand' && w.darkness > 0.05 ? 40 : 7) * amount;
    this.ambientLeft += dt * rate;
    const vw = cam.viewW / PX_PER_STUD;
    const vh = cam.viewH / PX_PER_STUD;
    const left = cam.originX / PX_PER_STUD;
    const top = cam.originY / PX_PER_STUD;
    while (this.ambientLeft >= 1) {
      this.ambientLeft -= 1;
      const sand = def.rule.r === 'sand' && w.darkness > 0.05;
      const name = sand ? 'sandGrain' : mood[Math.random() < 0.75 ? 0 : mood.length - 1];
      const bit = BITS[name];
      if (!bit) continue;
      const s = this.art.get(`vfx/bit/${name}/-`);
      const falls = name === 'rain' || name === 'snow' || name === 'ash' || name === 'petal' || name === 'leafBit' || name === 'paperBit';
      const sp = bit.move.speed / PX_PER_STUD;
      this.parts.spawn({
        x: left + Math.random() * vw, y: top + Math.random() * vh, z: falls ? 3 + Math.random() * 4 : 0.4 + Math.random() * 1.5,
        vx: (Math.random() - 0.5) * sp + w.wind.x * 0.6, vy: (Math.random() - 0.5) * sp * 0.5 + w.wind.y * 0.6, vz: falls ? -(name === 'rain' ? 30 : 1.5) : (Math.random() - 0.5) * 0.5,
        g: 0, drag: 0.2, life: name === 'rain' ? 0.25 : bit.move.life * (0.6 + Math.random() * 0.6), sprite: s, mode: bit.use, fps: s.fps, fade: 0.4, windy: 1, flip: Math.random() < 0.5,
        add: name === 'ember' || name === 'firefly' || name === 'starTwinkle' || name === 'mote',
      });
    }
  }

  /** 화면 덮개 날씨: 모래 안개, 붉은 달, 돌풍 결 */
  overlay(g: Ctx, cam: RunCamera, w: World, t: number): void {
    const def = this.def;
    if (!def) return;
    if (def.rule.r === 'sand' && w.darkness > 0.02) {
      g.fillStyle = rgba(def.palette.fog, Math.min(0.3, w.darkness * 0.4));
      g.fillRect(0, 0, cam.viewW, cam.viewH);
      this.streaks(g, cam, 'prop/rule_sand', w.wind.x, w.wind.y, t, Math.min(0.7, w.darkness));
    }
    if (def.rule.r === 'gusts' && Math.hypot(w.wind.x, w.wind.y) > 0.5) this.streaks(g, cam, 'prop/rule_gust', w.wind.x, w.wind.y, t, 0.7);
    if (this.moon > 0.02) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = rgba('#ff7a8a', this.moon * 0.55);
      g.fillRect(0, 0, cam.viewW, cam.viewH);
      g.globalCompositeOperation = 'source-over';
      const m = this.art.get('prop/rule_moon');
      const f = m.frames[Math.floor(t * m.fps) % m.frames.length];
      g.globalAlpha = this.moon;
      g.drawImage(this.gfx.canvas(f), cam.viewW - f.w - 10, 8 - Math.round((1 - this.moon) * 30));
      g.globalAlpha = 1;
    }
  }
  /** 바람 방향으로 흐르는 결(가로 그림을 바람 쪽으로 돌려 깐다) */
  private streaks(g: Ctx, cam: RunCamera, id: string, wx: number, wy: number, t: number, alpha: number): void {
    if (!this.art.has(id)) return;
    const s = this.art.get(id);
    const f = s.frames[Math.floor(t * s.fps) % s.frames.length];
    const c = this.gfx.canvas(f);
    const a = Math.atan2(wy, wx || 0.0001);
    const speed = Math.hypot(wx, wy) * PX_PER_STUD * 1.5;
    const off = (t * speed) % f.w;
    g.save();
    g.globalAlpha = alpha;
    g.translate(cam.viewW / 2, cam.viewH / 2);
    g.rotate(a);
    const span = Math.hypot(cam.viewW, cam.viewH) / 2 + f.w;
    for (let y = -span; y < span; y += f.h + 6) for (let x = -span - f.w + off + ((y / 7) % f.w); x < span; x += f.w) g.drawImage(c, Math.round(x), Math.round(y));
    g.restore();
  }
}
