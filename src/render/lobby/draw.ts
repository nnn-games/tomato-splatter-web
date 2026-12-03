// 로비 그리기: 원경 → 바닥 → 바닥에 붙은 것·그림자 → 발밑 y로 정렬한 구조물·사람 → 조각 → 하루 빛 → 이름표·말풍선·표식.
// ctx는 화면 왼쪽 위가 (0,0)이고 한 단위가 세계 1픽셀(1/8스터드)인 상태로 받는다. 배율은 변환에 들어 있어도 된다.
import type { Settings, Sprite } from '@/core/contracts';
import type { LobbyActor, LobbyState } from '@/app/lobbyTypes';
import { frameAt, swingVfx, type Art } from '@/art';
import { PX_PER_STUD } from '@/core/util';
import { LOBBY, WEAPON_CLASS_DEFS } from '@/data';
import { ActorSprites, faceDir, faceFlip, poseFor } from './actors';
import { BIT_DROP, BIT_KINDS, BIT_PULP, BIT_SEED, BIT_STRAW, Bursts, hash01, splashDummy, Stains } from './bursts';
import { blitFrame, chevronOf, dimmedOf, ellipseOf, makeSurface, measureText, mirroredOf, ringOf, solidMaskOf, surfaceOf, textOf, tintedGlow, xrayOf, type Ctx2D, type Surface, type TextStyle } from './canvas';
import { UiRects } from '../uiRects';
import { createMood, moodAt, rgb, type Mood } from './mood';
import { buildLobbyScene, PORTAL_EYE, PORTAL_GLOW, type LobbyScene, type Prop } from './scene';
import { settleBoxes, wrapText, type Box } from './wrap';

const P = PX_PER_STUD;
/** renderer.camera 가운데 쓰는 것: 화면 가운데의 세계 좌표(스터드) */
export interface LobbyCamera { x: number; y: number }

const INK = '#1d1424', CREAM = '#fff4dc', GOLD = '#ffd166', LEAF = '#b8e07a', DIM = '#d9c9b8';
const NAME: TextStyle = { font: '10px Galmuri9', color: CREAM, edge: INK };
const NAME_ALLY: TextStyle = { font: '10px Galmuri9', color: LEAF, edge: INK };
const NAME_CROWD: TextStyle = { font: '10px Galmuri9', color: DIM, edge: INK };
const JOB: TextStyle = { font: '8px Galmuri7', color: GOLD, edge: INK };
const SAY: TextStyle = { font: '10px Galmuri9', color: '#3a2630' };
const COUNT_BIG: TextStyle = { font: '12px Galmuri11', color: CREAM, edge: INK };
const COUNT_HOT: TextStyle = { font: '12px Galmuri11', color: '#ff8a5c', edge: INK };
const COUNT_SMALL: TextStyle = { font: '8px Galmuri7', color: GOLD, edge: INK };
/** 흔들림 프레임이 있는 그림. 데이터의 sway가 꺼져 있으면 첫 프레임에 둔다 */
const SWAYING = /lobby\/(tree|bush|vine_wall)$/;
const HEAD = 34, NPC_HEAD = 40;
/** 허수아비가 맞을 때 터지는 과즙과 그 높이(발밑에서 픽셀) */
const DUMMY_POP = 'vfx/juice/r12/splat/v1', DUMMY_CHEST = 36;
const BUBBLE_W = 118, BUBBLE_LINES = 4, BUBBLE_IN = 0.15, BUBBLE_OUT = 0.35;
/** 이름표는 가까울 때만(세계 픽셀). NPC는 말을 걸 만한 거리, 지나가는 사람은 바로 옆 */
const NAME_NEAR = 7 * P, CROWD_NEAR = 3.5 * P;
const PLATE = '#1d1424', PLATE_EDGE = '#5b4a3e';

type Item = { y: number; order: number; prop: Prop | null; actor: LobbyActor | null };
/** 이번 프레임에 그린 사람의 그림: 세계 픽셀 왼쪽 위, 프레임, 발밑 y(앞뒤), 가려졌을 때의 윤곽 색 */
interface Pose { f: Sprite['frames'][number] | null; flip: boolean; x: number; y: number; foot: number; edge: string }
/** fy: 말하는 사람 발밑(화면 y). below: 화면 위로 넘쳐 발밑 아래로 뒤집어 놓았다(꼬리가 위로 선다) */
interface Bubble extends Box { lines: string[]; alpha: number; ax: number; ay: number; fy: number; below: boolean }

interface Runtime {
  scene: LobbyScene;
  sprites: (Sprite | null)[];
  hitSprites: (Sprite | null)[];
  /** 가려진 사람을 투시로 그릴 때 쓰는 작업 면 */
  scratch: Surface | null;
  /** 이번 프레임에 그린 사람들의 그림(투시용). 앞쪽 nPoses칸만 쓴다 */
  poses: Pose[];
  nPoses: number;
  ui: UiRects;
  mood: Mood;
  offset: number;
  clock: number;
  bursts: Bursts;
  stains: Stains;
  prevHit: Float32Array;
  hitT: Float32Array;
  actors: ActorSprites;
  items: Item[];
  bubbles: Bubble[];
  order: number[];
  wrapCache: Map<string, string[]>;
  /** 사람마다 지금 하는 말과 그 말을 시작한 뒤 흐른 시간 */
  said: Map<number, { text: string; age: number; seen: number }>;
  frame: number;
  splashes: number;
  gradW: number;
  gradH: number;
  skyGrad: CanvasGradient | null;
  sunGrad: CanvasGradient | null;
  bits: (Sprite | null)[];
  pop: Sprite | null;
}
const runtimes = new WeakMap<LobbyState, Runtime>();
let visits = 0;
let sharedScene: LobbyScene | null = null;

function runtimeOf(lobby: LobbyState, art: Art): Runtime {
  let r = runtimes.get(lobby);
  if (r) return r;
  const scene = (sharedScene ??= buildLobbyScene(LOBBY)), n = scene.standing.length;
  r = {
    scene, sprites: new Array<Sprite | null>(n + scene.flat.length).fill(null), hitSprites: new Array<Sprite | null>(lobby.dummies.length).fill(null), scratch: null, poses: [], nPoses: 0, ui: new UiRects(),
    // 방문마다 하루의 다른 자리에서 시작한다(한낮 → 노을 → 한낮 …)
    mood: createMood(), offset: (visits++ * 0.37 + 0.05) % 1, clock: 0,
    bursts: new Bursts(240), stains: new Stains(), prevHit: new Float32Array(lobby.dummies.length), hitT: new Float32Array(lobby.dummies.length).fill(99),
    actors: new ActorSprites(art), items: [], bubbles: [], order: [], wrapCache: new Map(), said: new Map(), frame: 0, splashes: 0, gradW: 0, gradH: 0, skyGrad: null, sunGrad: null, bits: new Array<Sprite | null>(BIT_KINDS).fill(null), pop: null,
  };
  runtimes.set(lobby, r);
  return r;
}

/** 그림 id를 한 번만 찾는다(그림 캐시가 비워져도 들고 있는 것을 쓴다) */
function propSprite(r: Runtime, art: Art, p: Prop, slot: number): Sprite {
  let s = r.sprites[slot];
  if (!s) {
    let id = p.art;
    if (p.kind === 'portal' && art.has(`${p.art}_${p.index}`)) id = `${p.art}_${p.index}`;
    s = r.sprites[slot] = art.get(id);
  }
  return s;
}
function loopFrame(s: Sprite, t: number, phase: number): Sprite['frames'][number] {
  if (s.frames.length === 1) return s.frames[0];
  const i = Math.floor(t * s.fps + phase * s.frames.length * 3);
  return s.frames[s.loop ? ((i % s.frames.length) + s.frames.length) % s.frames.length : Math.min(s.frames.length - 1, Math.max(0, i))];
}
const juiceOf = (settings: Settings): number => (settings.labFlags.juice ? settings.juiceAmount : 0);

/* ───────────── 원경 ───────────── */

function drawVista(g: Ctx2D, art: Art, left: number, vw: number, hy: number, t: number): void {
  // hy: 지평선의 화면 y. 그 위만 그린다
  const sky = art.get('lobby/sky').frames[0], castle = art.get('lobby/far_castle').frames[0], hills = art.get('lobby/far_hills').frames[0];
  g.fillStyle = '#2b3f7a';
  g.fillRect(0, 0, vw, Math.min(hy, 9999));
  const tile = (f: typeof sky, factor: number, drift: number, bottom: number): void => {
    const w = f.w, off = ((((left * factor + drift) % w) + w) % w) | 0, y = Math.round(bottom - f.h), s = surfaceOf(f);
    for (let x = -off; x < vw; x += w) g.drawImage(s, x, y);
  };
  tile(sky, 0.08, t * 3, hy - 6);
  tile(castle, 0.2, 0, hy + 4);
  tile(hills, 0.4, 0, hy + 14);
}

/* ───────────── 바닥 ───────────── */

let grassPattern: CanvasPattern | null = null;
let grassShift: DOMMatrix | null = null;
function drawGround(g: Ctx2D, art: Art, left: number, top: number, vw: number, vh: number, horizonY: number): void {
  const sheet = art.lobbyGround(), surf = surfaceOf(sheet.buf), x0 = -sheet.ox - left, y0 = -sheet.oy - top;
  // 바닥 한 장 밖은 같은 풀밭 블록을 이어 깐다(64픽셀 격자가 바닥 한 장과 맞는다)
  if (x0 > 0 || y0 + sheet.buf.h < vh || x0 + sheet.buf.w < vw) {
    grassPattern ??= g.createPattern(surfaceOf(art.get('lobby/grass_1').frames[0]), 'repeat');
    if (grassPattern) {
      grassShift ??= new DOMMatrix();
      grassShift.e = -left;
      grassShift.f = -top;
      grassPattern.setTransform(grassShift);
      g.fillStyle = grassPattern;
      const gy = Math.max(0, horizonY);
      g.fillRect(0, gy, vw, vh - gy);
    }
  }
  const sx = Math.max(0, -x0), sy = Math.max(0, -y0), dx = Math.max(0, x0), dy = Math.max(0, y0);
  const w = Math.min(sheet.buf.w - sx, vw - dx), h = Math.min(sheet.buf.h - sy, vh - dy);
  if (w > 0 && h > 0) g.drawImage(surf, sx, sy, w, h, dx, dy, w, h);
}

/* ───────────── 정렬 목록 ───────────── */

function itemAt(r: Runtime, i: number): Item {
  let it = r.items[i];
  if (!it) r.items[i] = it = { y: 0, order: 0, prop: null, actor: null };
  return it;
}
const byDepth = (a: Item, b: Item): number => a.y - b.y || a.order - b.order;

/** 화면 상자와 겹치는가(세계 픽셀) */
const visible = (x: number, y: number, s: Sprite, left: number, top: number, vw: number, vh: number): boolean => {
  const f = s.frames[0], x0 = x - s.ax - left, y0 = y - s.ay - top;
  return x0 < vw && y0 < vh && x0 + f.w > 0 && y0 + f.h > 0;
};

/* ───────────── 본체 ───────────── */

export function drawLobby(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, lobby: LobbyState, camera: LobbyCamera, art: Art, dt: number, settings: Settings): void {
  const g: Ctx2D = ctx, r = runtimeOf(lobby, art), scene = r.scene;
  const step = Math.min(0.1, Math.max(0, dt));
  r.clock += step;
  const t = r.clock, mood = moodAt(lobby.t, r.offset, r.mood), juice = juiceOf(settings);
  const scale = g.getTransform().a || 1, vw = Math.ceil(g.canvas.width / scale), vh = Math.ceil(g.canvas.height / scale);
  const left = Math.round(camera.x * P - vw / 2), top = Math.round(camera.y * P - vh / 2);
  const hero = lobby.hero, hx = hero.x * P, hy = hero.y * P;
  g.imageSmoothingEnabled = false;
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';

  // 1. 원경과 바닥
  const horizonY = scene.horizon - top;
  if (horizonY > 0) drawVista(g, art, left, vw, horizonY, t);
  drawGround(g, art, left, top, vw, vh, horizonY);

  // 2. 바닥에 붙은 것
  for (let i = 0; i < scene.flat.length; i++) {
    const p = scene.flat[i], s = propSprite(r, art, p, scene.standing.length + i);
    if (!visible(p.x, p.y, s, left, top, vw, vh)) continue;
    blitFrame(g, s, loopFrame(s, t, p.phase), p.x - left, p.y - top, p.flip);
  }
  drawStains(g, r, art, left, top);
  drawQueues(g, art, lobby, left, top, vw, vh, t);
  // 맡긴 허수아비 둘레의 금빛 고리
  if (hero.train !== undefined && lobby.dummies[hero.train]) {
    const d = lobby.dummies[hero.train], ring = ringOf(16, 7, '#ffd166', '#a8661e');
    g.globalAlpha = 0.65 + 0.3 * Math.sin(t * 4);
    g.drawImage(ring, Math.round(d.x * P - left - 16), Math.round(d.y * P - top - 6));
    g.globalAlpha = 1;
  }
  // 그림자
  const shadow = ellipseOf(8, 3, INK), bigShadow = ellipseOf(11, 4, INK);
  g.globalAlpha = 0.32;
  for (let i = -1; i < lobby.actors.length; i++) {
    const a = i < 0 ? hero : lobby.actors[i], sx = Math.round(a.x * P - left), sy = Math.round(a.y * P - top);
    if (sx < -20 || sy < -10 || sx > vw + 20 || sy > vh + 10) continue;
    const s = a.kind === 'npc' ? bigShadow : shadow;
    g.drawImage(s, sx - s.width / 2, sy - s.height / 2 + 1);
  }
  g.globalAlpha = 1;

  // 3. 앞뒤 정렬
  r.actors.beginFrame(2);
  let n = 0;
  for (let i = 0; i < scene.standing.length; i++) {
    const p = scene.standing[i], s = propSprite(r, art, p, i);
    if (!visible(p.x, p.y, s, left, top, vw, vh + 40)) continue;
    const it = itemAt(r, n++);
    it.y = p.y; it.order = i; it.prop = p; it.actor = null;
  }
  for (let i = -1; i < lobby.actors.length; i++) {
    const a = i < 0 ? hero : lobby.actors[i], ax = a.x * P - left, ay = a.y * P - top;
    if (ax < -60 || ax > vw + 60 || ay < -20 || ay > vh + 80) continue;
    const it = itemAt(r, n++);
    it.y = a.y * P; it.order = 100000 + i; it.prop = null; it.actor = a;
  }
  r.nPoses = 0;
  const list = r.items;
  // 앞쪽 n개만 정렬한다(뒤 칸은 다음 프레임에 다시 쓴다)
  sortHead(list, n);
  for (let k = 0; k < n; k++) {
    const it = list[k];
    if (it.actor) drawActor(g, r, art, it.actor, left, top);
    else if (it.prop) drawProp(g, r, art, lobby, it.prop, it.order, left, top, t, settings);
  }

  // 4. 조각
  updateBursts(r, lobby, step, mood.wind, juice);
  drawBursts(g, r, art, left, top);
  if (mood.leaves > 0.02) drawLeaves(g, r, art, mood, left, top, vw, vh, t);

  // 5. 하루 빛
  drawMood(g, r, mood, vw, vh);
  drawLights(g, r, lobby, mood, left, top, vw, vh, t);
  drawPortalMotes(g, lobby, left, top, vw, vh, t);
  drawEmbers(g, r, left, top, t);
  if (mood.fireflies > 0.02) drawFireflies(g, r, art, mood, left, top, vw, vh, t);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;

  // 6. 글과 표식. HUD 패널과 겹치는 이름표·말풍선은 숨긴다
  r.ui.refresh(g.canvas, scale);
  drawNames(g, r, lobby, left, top, hx, hy);
  drawFocus(g, r, art, lobby, left, top, t);
  drawCountdowns(g, lobby, left, top, t);
  drawBubbles(g, r, lobby, left, top, vw, step);
  // 떠난 사람의 그림 기록은 가끔 정리한다
  if (r.frame % 240 === 0) r.actors.prune((id) => id === hero.id || lobby.actors.some((a) => a.id === id));
}

/** 삽입 정렬: 거의 정렬된 채 프레임이 이어지므로 빠르고 할당이 없다 */
function sortHead(list: Item[], n: number): void {
  for (let i = 1; i < n; i++) {
    const it = list[i];
    let j = i - 1;
    while (j >= 0 && byDepth(list[j], it) > 0) { list[j + 1] = list[j]; j--; }
    list[j + 1] = it;
  }
}

/* ───────────── 구조물 ───────────── */

function drawProp(g: Ctx2D, r: Runtime, art: Art, lobby: LobbyState, p: Prop, slot: number, left: number, top: number, t: number, settings: Settings): void {
  let s = propSprite(r, art, p, slot);
  let f = s.frames[0];
  let dim = false;
  if (p.kind === 'dummy') {
    const d = lobby.dummies[p.index];
    if (d) {
      const ht = r.hitT[p.index];
      const hs = (r.hitSprites[p.index] ??= art.get(`${p.art}_hit`));
      if (ht < hs.frames.length / hs.fps) { s = hs; f = frameAt(hs, ht); }
      else f = loopFrame(s, t, p.phase);
    }
  } else if (p.kind === 'object' && lobby.focus === p.ref && art.has(`${p.art}_open`)) {
    // 다가가면 열리는 것(보관함 뚜껑)
    s = art.get(`${p.art}_open`);
    f = s.frames[0];
  } else if (p.kind === 'portal') {
    const st = lobby.portals[p.index];
    dim = !!st && !st.open;
    f = dim ? s.frames[0] : loopFrame(s, t * (st && st.count > 0 ? 1.6 : 1), 0);
  } else if (s.frames.length > 1) f = !SWAYING.test(p.art) || p.sway ? loopFrame(s, t, p.phase) : s.frames[0];

  const x = Math.round(p.x - left), y = Math.round(p.y - top);
  // 구조물은 늘 불투명하다(반투명 유령·바닥 얼룩이 되지 않게). 영웅을 가리면 가린 몸통 위에만 영웅의 윤곽을 비춘다
  if (dim) g.drawImage(p.flip ? mirroredOf(f) : dimmedOf(f), x - (p.flip ? f.w - 1 - s.ax : s.ax), y - s.ay);
  else blitFrame(g, s, f, x, y, p.flip);
  if (p.occluder) for (let k = 0; k < r.nPoses; k++) if (p.y > r.poses[k].foot) drawXray(g, r, r.poses[k], f, Math.round(p.x) - (p.flip ? f.w - 1 - s.ax : s.ax), Math.round(p.y) - s.ay, p.flip, left, top);
  // 맞은 허수아비는 잠깐 하얗게 번쩍이고 가슴께에서 과즙이 터진다
  if (p.kind === 'dummy') {
    const ht = r.hitT[p.index], flash = Math.max(0, 1 - ht * 9) * settings.flash;
    if (flash > 0.02) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = flash * 0.7;
      blitFrame(g, s, f, x, y, p.flip);
      g.globalCompositeOperation = 'source-over';
    }
    const pop = (r.pop ??= art.get(DUMMY_POP));
    if (juiceOf(settings) > 0 && ht < pop.frames.length / pop.fps) {
      g.globalAlpha = 1;
      blitFrame(g, pop, frameAt(pop, ht), x, y - DUMMY_CHEST, p.index % 2 === 1);
    }
  }
  // 상호작용 대상은 은은히 밝힌다
  if (lobby.focus && (lobby.focus === p.ref) && !dim) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.1 + 0.07 * Math.sin(t * 5);
    blitFrame(g, s, f, x, y, p.flip);
    g.globalCompositeOperation = 'source-over';
  }
  g.globalAlpha = 1;
}

/** 가려진 사람의 윤곽 색: 영웅 크림, 동료 잎색, NPC 금색, 지나가는 사람 옅은 베이지 */
const XRAY_EDGE: Readonly<Record<LobbyActor['kind'], string>> = { hero: CREAM, companion: LEAF, npc: GOLD, wanderer: DIM };
/** 그린 사람의 그림 자리(세계 픽셀)를 적어 둔다. 앞에 오는 구조물이 가리면 투시로 그린다 */
function notePose(r: Runtime, a: LobbyActor, s: Sprite, f: Sprite['frames'][number], flip: boolean): void {
  let hp = r.poses[r.nPoses];
  if (!hp) r.poses.push((hp = { f: null, flip: false, x: 0, y: 0, foot: 0, edge: CREAM }));
  r.nPoses++;
  hp.f = f;
  hp.flip = flip;
  hp.x = Math.round(a.x * P) - (flip ? f.w - 1 - s.ax : s.ax);
  hp.y = Math.round(a.y * P) - s.ay;
  hp.foot = a.y * P;
  hp.edge = XRAY_EDGE[a.kind] ?? DIM;
}
/**
 * 구조물(왼쪽 위 ox, oy 세계 픽셀)이 사람을 가리면, 가린 불투명 몸통 위에만 그 사람의 실루엣(그림의 알파 모양 그대로)을
 * 어두운 단색과 밝은 1픽셀 테두리로 그린다. 반투명 그림자는 가림막에서 빠지므로 바닥 그림자 위에는 그리지 않는다.
 */
function drawXray(g: Ctx2D, r: Runtime, hp: Pose, f: Sprite['frames'][number], ox: number, oy: number, flip: boolean, left: number, top: number): void {
  const hf = hp.f;
  if (!hf) return;
  const hx = hp.x - 1, hy = hp.y - 1, W = hf.w + 2, H = hf.h + 2;
  if (hx >= ox + f.w || hx + W <= ox || hy >= oy + f.h || hy + H <= oy) return;
  let sc = r.scratch;
  if (!sc || sc.width < W || sc.height < H) sc = r.scratch = makeSurface(Math.max(W, sc?.width ?? 0), Math.max(H, sc?.height ?? 0));
  const c = sc.getContext('2d') as Ctx2D;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, sc.width, sc.height);
  c.drawImage(xrayOf(hf, hp.flip, hp.edge), 0, 0);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(solidMaskOf(f, flip), ox - hx, oy - hy);
  c.globalCompositeOperation = 'source-over';
  g.drawImage(sc, 0, 0, W, H, hx - left, hy - top, W, H);
}

/* ───────────── 사람 ───────────── */

function drawActor(g: Ctx2D, r: Runtime, art: Art, a: LobbyActor, left: number, top: number): void {
  const dir = faceDir(a.face), flip = faceFlip(a.face), s = r.actors.sprite(a, dir);
  const x = a.x * P - left, y = a.y * P - top;
  const f = frameAt(s, a.animT);
  blitFrame(g, s, f, x, y, flip);
  notePose(r, a, s, f, flip);
  // 휘두름 궤적
  if (a.weapon && (a.anim === 'attack' || a.anim === 'heavy') && a.animT > 0.06 && a.animT < 0.26) {
    const def = WEAPON_CLASS_DEFS[a.weapon.cls], sw = a.anim === 'heavy' ? def.combo[def.combo.length - 1] : def.combo[0];
    const id = swingVfx({ cls: a.weapon.cls, pose: poseFor(a.weapon.cls, a.anim).pose ?? sw.pose, range: Math.min(sw.range, 5), arcDeg: sw.arcDeg, angle: a.face, element: 'physical', finisher: a.anim === 'heavy' });
    const vs = art.get(id), vf = frameAt(vs, (a.animT - 0.06) * 1.6);
    g.globalAlpha = 0.7;
    blitFrame(g, vs, vf, x, y - 10, false);
    g.globalAlpha = 1;
  }
}

/* ───────────── 대기 구역 ───────────── */

function drawQueues(g: Ctx2D, art: Art, lobby: LobbyState, left: number, top: number, vw: number, vh: number, t: number): void {
  for (const p of LOBBY.portals) {
    const st = lobby.portals[p.portal], active = !!st && st.count > 0;
    const s = art.get(active ? 'lobby/queue_active' : 'lobby/queue'), x = p.queue.x * P - left, y = p.queue.y * P - top;
    if (x < -80 || y < -60 || x > vw + 80 || y > vh + 60) continue;
    g.globalAlpha = st && !st.open ? 0.35 : 1;
    blitFrame(g, s, loopFrame(s, t, 0), x, y, false);
  }
  g.globalAlpha = 1;
}
function drawCountdowns(g: Ctx2D, lobby: LobbyState, left: number, top: number, t: number): void {
  for (const p of LOBBY.portals) {
    const st = lobby.portals[p.portal];
    if (!st || st.count <= 0) continue;
    const sec = Math.max(0, Math.ceil(st.left)), frac = st.left - Math.floor(st.left), hot = sec <= 5;
    // 대기 구역 앞(남쪽) 턱에 둔다. 안에 선 사람과 말풍선을 가리지 않는다
    const cx = Math.round(p.queue.x * P - left), y = Math.round((p.queue.y + p.queue.h / 2) * P - top) + 3;
    // 초가 바뀔 때 숫자가 톡 튄다
    const pop = frac > 0.82 ? Math.round((frac - 0.82) * 14) : 0;
    const big = textOf(String(sec), hot && Math.floor(t * 4) % 2 === 0 ? COUNT_HOT : COUNT_BIG), small = textOf(`${st.count}/${LOBBY.queue.maxParty}명`, COUNT_SMALL);
    const w = Math.max(big.w, small.w) + 10, h = big.h + small.h + 2;
    g.globalAlpha = 0.72;
    g.fillStyle = INK;
    g.fillRect(cx - (w >> 1), y - 2, w, h + 2);
    g.globalAlpha = 1;
    g.fillStyle = hot ? '#ff8a5c' : GOLD;
    g.fillRect(cx - (w >> 1), y - 2, w, 1);
    g.fillRect(cx - (w >> 1), y + h - 1, w, 1);
    g.drawImage(big.s, cx - (big.w >> 1), y - pop);
    g.drawImage(small.s, cx - (small.w >> 1), y + big.h - 1);
  }
}

/* ───────────── 허수아비 조각 ───────────── */

function updateBursts(r: Runtime, lobby: LobbyState, dt: number, wind: number, juice: number): void {
  const hero = lobby.hero;
  for (let i = 0; i < lobby.dummies.length; i++) {
    const d = lobby.dummies[i], prev = r.prevHit[i];
    r.hitT[i] += dt;
    if (d.hit > prev + 0.05) {
      r.hitT[i] = 0;
      // 친 사람 쪽에서 반대쪽으로 튄다
      let from = Math.PI / 2, best = 1e9;
      for (let k = -1; k < lobby.actors.length; k++) {
        const a = k < 0 ? hero : lobby.actors[k];
        if (a.anim !== 'attack' && a.anim !== 'heavy' && a.anim !== 'whirl') continue;
        const dd = Math.hypot(a.x - d.x, a.y - d.y);
        if (dd < best && dd < 7) { best = dd; from = Math.atan2(d.y - a.y, d.x - a.x); }
      }
      splashDummy(r.bursts, d.x * P, d.y * P, from, juice, ++r.splashes);
    }
    r.prevHit[i] = d.hit;
  }
  r.bursts.update(dt, wind);
  r.stains.update(dt);
  const b = r.bursts;
  // 전장과 같다: 방울은 자국 없이 스미고, 과육 조각만 작은 자국을 잠깐 남긴다
  for (let k = 0; k < b.landed; k++) if (b.landK[k] === BIT_PULP) r.stains.add(b.landX[k], b.landY[k], (r.splashes + k) & 7);
}
const BIT_IDS = ['vfx/bit/drop/splat', 'vfx/bit/seed/-', 'vfx/bit/leafBit/sand', 'vfx/bit/pulp/-'] as const;
function drawBursts(g: Ctx2D, r: Runtime, art: Art, left: number, top: number): void {
  const b = r.bursts;
  if (b.n === 0) return;
  for (let k = 0; k < BIT_KINDS; k++) r.bits[k] ??= art.get(BIT_IDS[k]);
  for (let i = 0; i < b.n; i++) {
    const kind = b.kind[i], s = r.bits[kind] as Sprite, u = b.age[i] / b.life[i];
    const fi = kind === BIT_SEED || kind === BIT_STRAW ? Math.floor(b.age[i] * s.fps + b.seed[i] * 4) % s.frames.length : kind === BIT_DROP ? Math.min(s.frames.length - 1, Math.floor(u * s.frames.length)) : Math.floor(b.seed[i] * s.frames.length);
    g.globalAlpha = u > 0.8 ? (1 - u) * 5 : 1;
    blitFrame(g, s, s.frames[fi], b.x[i] - left, b.y[i] - b.z[i] - top, b.seed[i] > 0.5);
  }
  g.globalAlpha = 1;
}
/** 마른 자국이 섞여 드는 훈련장 흙의 그늘색과 그 몫(전장 decals의 TINT·mark와 같은 값) */
const STAIN_SOIL = '#4b3426', STAIN_TINT = 0.55, STAIN_ALPHA = 0.8, STAIN_DRIED = 0.5;
const soiled = new WeakMap<Sprite['frames'][number], Surface>();
/** 흙 그늘색을 덮어 채도·명도를 바닥 쪽으로 끌어내린 면 */
function soilOf(f: Sprite['frames'][number]): Surface {
  let t = soiled.get(f);
  if (!t) {
    const src = surfaceOf(f);
    t = makeSurface(src.width, src.height);
    const c = t.getContext('2d') as Ctx2D;
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.globalAlpha = STAIN_TINT;
    c.fillStyle = STAIN_SOIL;
    c.fillRect(0, 0, t.width, t.height);
    soiled.set(f, t);
  }
  return t;
}
function drawStains(g: Ctx2D, r: Runtime, art: Art, left: number, top: number): void {
  const st = r.stains;
  if (st.n === 0) return;
  const s = art.get('vfx/stain/r6/splat');
  for (let i = 0; i < st.n; i++) {
    const a = st.alpha(i) * STAIN_ALPHA;
    if (a <= 0.01) continue;
    const f = s.frames[st.variant[i] % s.frames.length], k = st.dry(i), x = Math.round(st.x[i] - left) - s.ax, y = Math.round(st.y[i] - top) - s.ay;
    // 선명 → 흙에 섞여 마름(전장 decals.draw와 같은 두 겹)
    if (k < 1) { g.globalAlpha = a * (1 - k) * 0.92; g.drawImage(surfaceOf(f), x, y); }
    if (k > 0) { g.globalAlpha = a * k * STAIN_DRIED; g.drawImage(soilOf(f), x, y); }
  }
  g.globalAlpha = 1;
}

/* ───────────── 낙엽·반딧불·불씨·소용돌이 ───────────── */

function drawLeaves(g: Ctx2D, r: Runtime, art: Art, mood: Mood, left: number, top: number, vw: number, vh: number, t: number): void {
  const s = art.get('vfx/bit/leafBit/-'), PER = 3, PERIOD = 7;
  for (let i = 0; i < r.scene.trees.length; i++) {
    const tr = r.scene.trees[i];
    if (tr.x - left < -90 || tr.x - left > vw + 90 || tr.y - top < -40 || tr.y - top > vh + 140) continue;
    for (let k = 0; k < PER; k++) {
      const seed = i * 13 + k, h = hash01(seed);
      if (h > mood.leaves) continue;
      const u = (t / (PERIOD + h * 3) + hash01(seed + 99)) % 1, fall = Math.min(1, u / 0.75);
      // 잎은 잎갓에서 떨어져 바람에 밀리고 바닥에서 잠깐 쉰다
      const x = tr.x + (hash01(seed + 5) - 0.5) * 70 + Math.sin(u * 14 + h * 6) * 7 + fall * mood.wind * 26, ground = tr.y + (hash01(seed + 7) - 0.3) * 26;
      const y = ground - (1 - fall) * (70 + h * 30);
      g.globalAlpha = u < 0.75 ? Math.min(1, u * 10) : (1 - u) * 4;
      blitFrame(g, s, s.frames[fall < 1 ? Math.floor(t * 8 + seed) % s.frames.length : seed % s.frames.length], x - left, y - top, (seed & 1) === 1);
    }
  }
  g.globalAlpha = 1;
}
function drawFireflies(g: Ctx2D, r: Runtime, art: Art, mood: Mood, left: number, top: number, vw: number, vh: number, t: number): void {
  const s = art.get('vfx/bit/firefly/-'), halo = tintedGlow(8, '#d8ff7a'), PER = 4;
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < r.scene.nooks.length; i++) {
    const nk = r.scene.nooks[i];
    if (nk.x - left < -60 || nk.x - left > vw + 60 || nk.y - top < -60 || nk.y - top > vh + 60) continue;
    for (let k = 0; k < PER; k++) {
      const seed = i * 7 + k, h = hash01(seed + 31);
      if (h > mood.fireflies) continue;
      const a = t * (0.3 + h * 0.4) + seed, x = nk.x + Math.sin(a) * nk.spread + Math.sin(a * 2.3) * 6, y = nk.y + Math.cos(a * 0.8) * nk.spread * 0.5 - 10 - Math.sin(a * 1.7) * 8;
      const blink = Math.max(0, Math.sin(t * (1.5 + h) + seed * 2.1)), level = Math.min(s.frames.length - 1, Math.floor(blink ** 2 * s.frames.length));
      g.globalAlpha = mood.fireflies * blink * 0.6;
      g.drawImage(halo, Math.round(x - left - halo.width / 2), Math.round(y - top - halo.height / 2));
      g.globalAlpha = 0.5 + 0.5 * mood.fireflies;
      blitFrame(g, s, s.frames[level], x - left, y - top, false);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
const EMBER = ['#fff2b0', '#ffd166', '#ff8a3c', '#c8442c'] as const;
function drawEmbers(g: Ctx2D, r: Runtime, left: number, top: number, t: number): void {
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < r.scene.braziers.length; i++) {
    const b = r.scene.braziers[i];
    for (let k = 0; k < 6; k++) {
      const seed = i * 11 + k, u = (t * (0.55 + hash01(seed) * 0.4) + hash01(seed + 3)) % 1;
      const x = b.x + (hash01(seed + 9) - 0.5) * 14 + Math.sin(u * 9 + seed) * 4, y = b.y - 38 - u * 46;
      g.globalAlpha = 1 - u;
      g.fillStyle = EMBER[Math.min(3, Math.floor(u * 4))];
      g.fillRect(Math.round(x - left), Math.round(y - top), u < 0.3 ? 2 : 1, 1);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
function drawPortalMotes(g: Ctx2D, lobby: LobbyState, left: number, top: number, vw: number, vh: number, t: number): void {
  g.globalCompositeOperation = 'lighter';
  for (const p of LOBBY.portals) {
    const st = lobby.portals[p.portal];
    if (!st || !st.open) continue;
    const cx = p.x * P - left, cy = p.y * P - PORTAL_EYE.up - top;
    if (cx < -80 || cx > vw + 80 || cy < -90 || cy > vh + 90) continue;
    // 모집이 끝나 갈수록 빨리 빨려 든다
    const rush = st.count > 0 ? 1 + 2.2 * (1 - Math.min(1, st.left / LOBBY.queue.sec)) : 0.7, n = st.count > 0 ? 18 : 9;
    g.fillStyle = PORTAL_GLOW[p.portal];
    for (let k = 0; k < n; k++) {
      const u = (t * 0.35 * rush + k / n) % 1, d = 1 - u, a = k * 2.399 + u * 5 * rush;
      const x = cx + Math.cos(a) * d * (PORTAL_EYE.rx + 14), y = cy + Math.sin(a) * d * (PORTAL_EYE.ry + 12);
      g.globalAlpha = Math.min(1, u * 4) * (0.4 + 0.6 * d);
      g.fillRect(Math.round(x), Math.round(y), k % 3 === 0 ? 2 : 1, 1);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

/* ───────────── 하루 빛 ───────────── */

function drawMood(g: Ctx2D, r: Runtime, mood: Mood, vw: number, vh: number): void {
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = rgb(mood.multiply);
  g.fillRect(0, 0, vw, vh);
  if (r.gradW !== vw || r.gradH !== vh || !r.skyGrad || !r.sunGrad) {
    r.gradW = vw;
    r.gradH = vh;
    const sky = g.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, '#ffffff');
    sky.addColorStop(0.55, 'rgba(255,255,255,0.25)');
    sky.addColorStop(1, 'rgba(255,255,255,0)');
    r.skyGrad = sky;
    const sun = g.createLinearGradient(0, 0, vw * 0.7, vh);
    sun.addColorStop(0, '#fff6d8');
    sun.addColorStop(0.5, 'rgba(255,246,216,0.2)');
    sun.addColorStop(1, 'rgba(255,246,216,0)');
    r.sunGrad = sun;
  }
  // 노을빛: 흰 사다리꼴 빛을 색으로 물들여 위에서 내린다
  g.globalCompositeOperation = 'soft-light';
  g.globalAlpha = mood.skyAlpha * 2.2;
  g.fillStyle = rgb(mood.sky);
  g.fillRect(0, 0, vw, vh);
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = mood.skyAlpha;
  g.fillStyle = r.skyGrad;
  g.fillRect(0, 0, vw, vh);
  if (mood.sun > 0.01) {
    g.globalAlpha = mood.sun;
    g.fillStyle = r.sunGrad;
    g.fillRect(0, 0, vw, vh);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}
function drawLights(g: Ctx2D, r: Runtime, lobby: LobbyState, mood: Mood, left: number, top: number, vw: number, vh: number, t: number): void {
  g.globalCompositeOperation = 'lighter';
  for (const L of r.scene.lights) {
    const x = L.x - left, y = L.y - top;
    if (x < -L.r * 1.5 || y < -L.r * 1.5 || x > vw + L.r * 1.5 || y > vh + L.r * 1.5) continue;
    let k = mood.lamp, rad = L.r;
    if (L.kind === 'lantern' || L.kind === 'brazier') {
      // 불꽃은 두 박자가 겹쳐 흔들린다
      const fl = 0.86 + 0.08 * Math.sin(t * 9 + L.phase * 20) + 0.06 * Math.sin(t * 23 + L.phase * 7);
      k *= fl * (L.kind === 'brazier' ? 1.1 : 0.9);
      rad *= 0.85 + 0.15 * fl;
    } else if (L.kind === 'portal') {
      const live = lobby.portals[L.portal];
      if (live && !live.open) continue;
      k = 0.35 + mood.dusk * 0.3 + (live && live.count > 0 ? 0.25 + 0.15 * Math.sin(t * 6) : 0.06 * Math.sin(t * 2 + L.phase * 6));
    } else k = 0.3 + 0.4 * mood.dusk + 0.08 * Math.sin(t * 3);
    const s = tintedGlow(rad, L.color);
    g.globalAlpha = Math.min(1, k * 0.55);
    g.drawImage(s, Math.round(x - s.width / 2), Math.round(y - s.height / 2));
    // 노을에는 바닥에 번진 둥근 빛을 더한다
    if (mood.dusk > 0.05 && L.kind !== 'portal') {
      const pool = tintedGlow(rad * 0.9, L.color);
      g.globalAlpha = k * 0.28 * mood.dusk;
      g.drawImage(pool, Math.round(x - pool.width / 2), Math.round(L.floor - top - pool.height / 4), pool.width, pool.height >> 1);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
}

/* ───────────── 이름표·표식·말풍선 ───────────── */

/** 이름표: 가까운 사람만, 불투명 바탕판 위에. HUD 패널과 겹치면 숨긴다(패널 뒤로 비치거나 바닥에 번져 보이지 않게) */
function drawNames(g: Ctx2D, r: Runtime, lobby: LobbyState, left: number, top: number, hx: number, hy: number): void {
  for (const a of lobby.actors) {
    if (a.say) continue;
    const d = Math.hypot(a.x * P - hx, a.y * P - hy), npc = a.kind === 'npc', near = npc ? NAME_NEAR : CROWD_NEAR;
    const focused = npc && lobby.focus === a.npc;
    if (d > near && !focused) continue;
    const x = Math.round(a.x * P - left), y = Math.round(a.y * P - top) - (npc ? NPC_HEAD : HEAD) - 4;
    const name = textOf(a.name, npc ? NAME : a.kind === 'companion' ? NAME_ALLY : NAME_CROWD);
    const jt = npc ? textOf(LOBBY.npcs.find((q) => q.id === a.npc)?.job ?? '', JOB) : null;
    const w = Math.max(name.w, jt ? jt.w : 0) + 4, h = name.h + (jt ? jt.h - 3 : 0);
    const bx = x - (w >> 1), by = y - h + 1;
    if (r.ui.hits(bx, by, w, h)) continue;
    g.fillStyle = PLATE_EDGE;
    g.fillRect(bx - 1, by - 1, w + 2, h + 2);
    g.fillStyle = PLATE;
    g.fillRect(bx, by, w, h);
    if (jt) {
      g.drawImage(name.s, x - (name.w >> 1), by - 1);
      g.drawImage(jt.s, x - (jt.w >> 1), by + name.h - 4);
    } else g.drawImage(name.s, x - (name.w >> 1), by - 1);
  }
}
function focusPoint(r: Runtime, art: Art, lobby: LobbyState): { x: number; y: number } | null {
  const f = lobby.focus;
  if (!f || f.startsWith('portal')) return null;
  const npc = lobby.actors.find((a) => a.npc === f);
  // 말하는 동안에는 말풍선이 곧 표식이다
  if (npc) return npc.say ? null : { x: npc.x * P, y: npc.y * P - NPC_HEAD - 24 };
  const o = LOBBY.objects.find((q) => q.id === f);
  if (!o) return null;
  const idx = r.scene.standing.findIndex((p) => p.ref === f);
  const s = idx >= 0 ? propSprite(r, art, r.scene.standing[idx], idx) : art.get(o.art);
  return { x: o.x * P, y: o.y * P - Math.min(s.ay, 120) - 6 };
}
function drawFocus(g: Ctx2D, r: Runtime, art: Art, lobby: LobbyState, left: number, top: number, t: number): void {
  const at = focusPoint(r, art, lobby);
  if (!at) return;
  const c = chevronOf(), bob = Math.round(Math.abs(Math.sin(t * 4)) * -4);
  g.drawImage(c, Math.round(at.x - left - c.width / 2), Math.round(at.y - top - c.height + bob));
}
function drawBubbles(g: Ctx2D, r: Runtime, lobby: LobbyState, left: number, top: number, vw: number, dt: number): void {
  let n = 0;
  const frame = ++r.frame;
  for (let i = -1; i < lobby.actors.length; i++) {
    const a = i < 0 ? lobby.hero : lobby.actors[i];
    if (!a.say || !a.say.text) continue;
    let rec = r.said.get(a.id);
    if (!rec || rec.text !== a.say.text) r.said.set(a.id, (rec = { text: a.say.text, age: 0, seen: frame }));
    else rec.age += dt;
    rec.seen = frame;
    let lines = r.wrapCache.get(a.say.text);
    if (!lines) {
      lines = wrapText(a.say.text, BUBBLE_W - 10, (s) => measureText(s, SAY.font), BUBBLE_LINES);
      if (r.wrapCache.size > 64) r.wrapCache.delete(r.wrapCache.keys().next().value as string);
      r.wrapCache.set(a.say.text, lines);
    }
    let w = 0;
    for (const l of lines) w = Math.max(w, textOf(l, SAY).w);
    const head = a.kind === 'npc' ? NPC_HEAD : HEAD, ax = Math.round(a.x * P - left), ay = Math.round(a.y * P - top) - head - 4;
    const bw = w + 8, bh = lines.length * 11 + 5;
    let b = r.bubbles[n];
    if (!b) r.bubbles[n] = b = { x: 0, y: 0, w: 0, h: 0, lines, alpha: 1, ax: 0, ay: 0, fy: 0, below: false };
    // 말이 시작될 때 톡 솟고 끝날 때 스르르 사라진다
    const pop = Math.min(1, rec.age / BUBBLE_IN);
    b.lines = lines; b.w = bw; b.h = bh; b.ax = ax; b.ay = ay; b.fy = ay + head + 4; b.below = false; b.x = ax - (bw >> 1); b.y = ay - bh - 4 + Math.round((1 - pop) * 4);
    b.alpha = Math.min(pop, a.say.left / BUBBLE_OUT, 1);
    n++;
  }
  for (const [id, rec] of r.said) if (rec.seen !== frame) r.said.delete(id);
  if (n === 0) return;
  settleBoxes(r.bubbles, n, vw, 2, r.order);
  // 화면 위로 넘친 풍선(위쪽 가장자리의 NPC·쌓여 올라간 풍선)은 잘리지 않게 말하는 사람 발밑 아래로 뒤집는다
  for (let k = 0; k < n; k++) {
    const b = r.bubbles[k];
    if (b.y >= 2) continue;
    b.below = true;
    b.y = b.fy + 6;
  }
  for (let k = 0; k < n; k++) {
    const b = r.bubbles[k];
    if (b.alpha <= 0.02 || r.ui.hits(b.x, b.y, b.w, b.h + 4)) continue;
    g.globalAlpha = b.alpha;
    const x = Math.round(b.x), y = Math.round(b.y);
    // 둥근 모서리의 크림색 풍선과 꼬리
    g.fillStyle = INK;
    g.fillRect(x + 1, y, b.w - 2, b.h);
    g.fillRect(x, y + 1, b.w, b.h - 2);
    g.fillStyle = CREAM;
    g.fillRect(x + 2, y + 1, b.w - 4, b.h - 2);
    g.fillRect(x + 1, y + 2, b.w - 2, b.h - 4);
    g.fillStyle = '#e8d7bd';
    g.fillRect(x + 2, y + b.h - 2, b.w - 4, 1);
    const tx = Math.max(x + 4, Math.min(x + b.w - 7, b.ax - 2)), ty = y + b.h - 1;
    if (b.below) {
      // 위로 선 꼬리(발밑을 가리킨다)
      g.fillStyle = INK;
      g.fillRect(tx, y - 1, 5, 2); g.fillRect(tx + 1, y - 2, 3, 1); g.fillRect(tx + 2, y - 3, 1, 1);
      g.fillStyle = CREAM;
      g.fillRect(tx + 1, y, 3, 2); g.fillRect(tx + 2, y - 1, 1, 1);
    } else if (b.ay - ty < 30) {
      g.fillStyle = INK;
      g.fillRect(tx, ty, 5, 2); g.fillRect(tx + 1, ty + 2, 3, 1); g.fillRect(tx + 2, ty + 3, 1, 1);
      g.fillStyle = CREAM;
      g.fillRect(tx + 1, ty - 1, 3, 2); g.fillRect(tx + 2, ty + 1, 1, 1);
    }
    for (let i = 0; i < b.lines.length; i++) {
      const tl = textOf(b.lines[i], SAY);
      g.drawImage(tl.s, x + ((b.w - tl.w) >> 1), y + 2 + i * 11);
    }
  }
  g.globalAlpha = 1;
}
