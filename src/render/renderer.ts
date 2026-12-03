// 렌더러: 세로 270 기준의 내부 저해상도 캔버스에 그리고 CSS 정수 배율(pixelated)로 화면에 키운다. 전장은 run/scene, 로비·타이틀은 각 담당의 그리기를 부른다. 프레임 시간을 잰다.
import type { Settings, SimEvent, Vec, World } from '@/core/contracts';
import { LOBBY } from '@/data';
import type { Art } from '@/art';
import type { LobbyState } from '@/app/lobbyTypes';
import { viewZoom } from './camera';
import { drawLobby } from './lobby';
import { ctx2d, Gfx, type Ctx } from './run/gfx';
import { RunScene } from './run/scene';
import { PixelText } from './text';
import { drawTitle } from './title';

/** 내부 해상도의 세로 기준 */
export const BASE_HEIGHT = 270;
/** 로비 카메라가 영웅을 따라가는 빠르기 */
const LOBBY_FOLLOW = 7;

export interface RenderCamera { readonly x: number; readonly y: number; readonly zoom: number; screenToWorld(px: number, py: number): Vec }
export interface RenderStats {
  /** 최근 1초 그리기 시간(ms)의 평균과 최대 */
  avgMs: number; maxMs: number;
  /** 내부 버퍼 크기와 배율 */
  viewW: number; viewH: number; zoom: number;
  particles: number; fx: number; numbers: number; lights: number; decals: number;
  /** 전장 그리기 구간별 시간(ms): 사건·갱신·바닥·바닥 물체·정렬 층·위 효과·빛·글자·덮개 */
  phases: number[];
  /** 이번 프레임에 새로 만든 캔버스(그림 변환)와 바닥 청크 */
  converted: number; chunks: number;
}
export interface Renderer {
  readonly camera: RenderCamera;
  resize(cssWidth: number, cssHeight: number): void;
  drawRun(world: World, events: readonly SimEvent[], dt: number): void;
  drawLobby(lobby: LobbyState, dt: number): void;
  drawTitle(dt: number): void;
  stats(): RenderStats;
  /** 앱이 미리 만들게 한 그림 목록을 알린다. 큰 방향 효과를 처음 그릴 때 새로 만들지 않고 이 가운데 가까운 것을 돌리고 늘려 쓴다 */
  warmed(items: readonly unknown[]): void;
}

/** 세로 화면에서도 남기는 내부 가로 픽셀(30스터드) */
const MIN_VIEW_W = 240;
/** 이보다 짧은 변(CSS 픽셀)의 화면은 마우스가 있어도 작은 화면으로 본다 */
const COMPACT_CSS = 520;

/** 터치가 주 입력이거나 화면이 작다(입력의 기기 판정과 같은 질의) */
function isCompact(cssW: number, cssH: number): boolean {
  if (Math.min(cssW, cssH) <= COMPACT_CSS) return true;
  try {
    return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  } catch {
    return false;
  }
}

export function createRenderer(canvas: HTMLCanvasElement, art: Art, getSettings: () => Settings): Renderer {
  // 화면 캔버스 자체가 내부 해상도다. 정수 배율 확대는 CSS(pixelated)가 맡아 전체 복사 한 번을 아낀다.
  const g: Ctx = ctx2d(canvas);
  const gfx = new Gfx();
  const text = new PixelText();
  const scene = new RunScene(art, gfx, text);
  const cam = scene.cam;
  let titleT = 0;
  let lobbyCamReady = false;
  // 계측
  let spent = 0;
  let worst = 0;
  let frames = 0;
  let window0 = performance.now();
  let avg = 0;
  let max = 0;
  let chunks = 0;
  let converted = 0;

  canvas.style.position = 'fixed';
  canvas.style.left = '0';
  canvas.style.top = '0';
  canvas.style.imageRendering = 'pixelated';

  function resize(cssW: number, cssH: number): void {
    const dpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
    const devW = Math.max(1, Math.round(cssW * dpr));
    const devH = Math.max(1, Math.round(cssH * dpr));
    // 넓은 화면: 세로 BASE_HEIGHT 기준의 정수 배율(가로 MIN_VIEW_W 보장).
    // 터치·작은 화면: 영웅이 화면 높이의 10~12%가 되게 더 키운다(camera.viewZoom). 바닥 소품보다 작아 보이지 않게
    const zoom = viewZoom(devW, devH, isCompact(cssW, cssH), BASE_HEIGHT, MIN_VIEW_W);
    const viewW = Math.ceil(devW / zoom);
    const viewH = Math.ceil(devH / zoom);
    if (canvas.width !== viewW || canvas.height !== viewH) {
      canvas.width = viewW;
      canvas.height = viewH;
    }
    // 정수 배율로 키운 크기. 화면보다 한 줌 넘칠 수 있고 넘친 몫은 화면 밖이다
    canvas.style.width = `${(viewW * zoom) / dpr}px`;
    canvas.style.height = `${(viewH * zoom) / dpr}px`;
    g.imageSmoothingEnabled = false;
    cam.zoom = zoom;
    cam.dpr = dpr;
    cam.viewW = viewW;
    cam.viewH = viewH;
  }
  function begin(): number {
    gfx.made = 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.imageSmoothingEnabled = false;
    return performance.now();
  }
  function end(t0: number): void {
    const ms = performance.now() - t0;
    spent += ms;
    worst = Math.max(worst, ms);
    frames++;
    converted = gfx.made;
    const now = performance.now();
    if (now - window0 >= 1000) {
      avg = spent / Math.max(1, frames);
      max = worst;
      spent = 0;
      worst = 0;
      frames = 0;
      window0 = now;
    }
  }

  return {
    camera: cam,
    resize,
    drawRun(world, events, dt) {
      const t0 = begin();
      scene.draw(g, world, events, dt, getSettings());
      chunks = scene.ground.built;
      lobbyCamReady = false;
      end(t0);
    },
    drawLobby(lobby, dt) {
      const t0 = begin();
      if (!lobbyCamReady) {
        cam.setRect(LOBBY.bounds.minX, LOBBY.bounds.maxX, LOBBY.bounds.minY, LOBBY.bounds.maxY);
        cam.snap(lobby.hero.x, lobby.hero.y);
        lobbyCamReady = true;
        // 다음 판은 새 세계로 다시 시작한다
        scene.world = null;
      }
      const k = 1 - Math.exp(-LOBBY_FOLLOW * Math.min(0.1, Math.max(0, dt)));
      cam.x += (lobby.hero.x + Math.cos(lobby.hero.face) * 1.5 - cam.x) * k;
      cam.y += (lobby.hero.y + Math.sin(lobby.hero.face) * 1.5 - cam.y) * k;
      cam.update(0, cam, null, null, 0);
      drawLobby(g, lobby, cam, art, dt, getSettings());
      end(t0);
    },
    drawTitle(dt) {
      const t0 = begin();
      titleT += Math.min(0.1, Math.max(0, dt));
      lobbyCamReady = false;
      drawTitle(g, titleT, art, canvas.width, canvas.height);
      end(t0);
    },
    warmed(items) {
      scene.fx.know(items);
    },
    stats() {
      const c = scene.counts();
      return { avgMs: avg, maxMs: max, viewW: cam.viewW, viewH: cam.viewH, zoom: cam.zoom, ...c, converted, chunks };
    },
  };
}
