// 타이틀 그리기: 하늘 → 구름 → 왕 토마토(눈빛) → 폐허 성 → 안개 → 길 → 불씨를 무대에 겹치고 화면을 덮은 뒤, 로고가 과즙을 튀기며 새겨진다.
// drawTitle은 시각 t만으로 그린다(상태 없음). w·h는 ctx의 내부 픽셀 크기다.
import type { Sprite } from '@/core/contracts';
import { frameAt, type Art } from '@/art';
import { ctxOf, makeSurface, surfaceOf, tintedGlow, type Ctx2D, type Surface } from '../lobby/canvas';
import { carveAt, clamp01, DROPS_BURST, DROPS_CARVE, dropAt, easeBack, easeOut, fitStage, hash01, INTRO, KING_EYES, LOGO_H, LOGO_W, placeLogo, STAGE_H, STAGE_W, type Drop } from './layout';

export { fitStage, placeLogo, INTRO } from './layout';

const TOP_SKY = '#131035', SHADOW = '#1a0c1e';
const JUICE = ['#fff0c8', '#ff7448', '#e23a2c', '#b81f2e', '#7c1229'] as const;
const EMBER = ['#fff2b0', '#ffd166', '#ff8a3c', '#c8442c'] as const;

interface Kit {
  stage: Surface;
  sg: Ctx2D;
  logo: Surface;
  lg: Ctx2D;
  /** 로고 그림자 */
  shade: Surface;
  shg: Ctx2D;
  vignette: CanvasGradient | null;
  vw: number;
  vh: number;
  drop: Drop;
  sprites: Map<string, Sprite>;
}
let kit: Kit | null = null;
function kitOf(): Kit {
  if (kit) return kit;
  const stage = makeSurface(STAGE_W, STAGE_H), logo = makeSurface(LOGO_W + 2, LOGO_H + 2), shade = makeSurface(LOGO_W + 2, LOGO_H + 2);
  kit = { stage, sg: ctxOf(stage), logo, lg: ctxOf(logo), shade, shg: ctxOf(shade), vignette: null, vw: 0, vh: 0, drop: { x: 0, y: 0, alive: false, size: 1, life: 0 }, sprites: new Map() };
  return kit;
}
const spriteOf = (k: Kit, art: Art, id: string): Sprite => {
  let s = k.sprites.get(id);
  if (!s) k.sprites.set(id, (s = art.get(id)));
  return s;
};

/** 가로로 이어지는 층을 흘린다 */
function scroll(g: Ctx2D, s: Surface, offset: number): void {
  const w = s.width, x = -((((offset % w) + w) % w) | 0);
  g.drawImage(s, x, 0);
  g.drawImage(s, x + w, 0);
}

function drawStage(k: Kit, art: Art, t: number): void {
  const g = k.sg;
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.drawImage(surfaceOf(spriteOf(k, art, 'lobby/title_sky').frames[0]), 0, 0);
  // 별빛이 몇 개 깜빡인다
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const tw = Math.sin(t * (1.3 + hash01(i) * 2) + i * 4);
    if (tw < 0.6) continue;
    g.globalAlpha = (tw - 0.6) * 2.2;
    g.fillStyle = '#fff4dc';
    const x = Math.floor(hash01(i + 40) * STAGE_W), y = Math.floor(hash01(i + 80) ** 1.5 * 90);
    g.fillRect(x, y, 1, 1);
    if (tw > 0.9) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
  }
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  scroll(g, surfaceOf(spriteOf(k, art, 'lobby/title_clouds').frames[0]), t * 4);

  // 왕 토마토: 성 뒤에서 솟아 숨쉬듯 들썩인다
  const king = spriteOf(k, art, 'lobby/title_king'), rise = 1 - easeOut(clamp01((t - INTRO.rise[0]) / (INTRO.rise[1] - INTRO.rise[0])));
  const breathe = Math.round(Math.sin(t * 1.4) * 1.5), ky = Math.round(rise * 64) + breathe;
  const kf = frameAt(king, t), eyeFlash = Math.floor(t * king.fps) % king.frames.length < 2;
  g.drawImage(surfaceOf(kf), 0, ky);
  // 눈빛: 번쩍이는 두 박자에 빛이 크게 번진다
  const wake = clamp01((t - INTRO.rise[0] - 0.6) / 1.2), pulse = eyeFlash ? 1 : 0.35 + 0.15 * Math.sin(t * 3);
  if (wake > 0) {
    g.globalCompositeOperation = 'lighter';
    for (const [ex, ey] of KING_EYES) {
      const big = tintedGlow(eyeFlash ? 40 : 28, '#ff9a3c'), core = tintedGlow(12, '#ffe8a0');
      g.globalAlpha = wake * pulse * 0.3;
      g.drawImage(big, ex - big.width / 2, ey + ky - big.height / 2);
      g.globalAlpha = wake * pulse * 0.8;
      g.drawImage(core, ex - core.width / 2, ey + ky - core.height / 2);
      if (eyeFlash) {
        // 옆으로 길게 새는 빛줄기
        g.globalAlpha = wake * 0.5;
        g.fillStyle = '#ffd27a';
        g.fillRect(ex - 40, ey + ky - 1, 80, 1);
        g.globalAlpha = wake * 0.25;
        g.fillRect(ex - 70, ey + ky, 140, 1);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.drawImage(surfaceOf(spriteOf(k, art, 'lobby/title_castle').frames[0]), 0, 0);
  g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 0.5);
  scroll(g, surfaceOf(spriteOf(k, art, 'lobby/title_fog').frames[0]), -t * 9);
  g.globalAlpha = 1;
  g.drawImage(surfaceOf(spriteOf(k, art, 'lobby/title_road').frames[0]), 0, 0);
  g.drawImage(surfaceOf(frameAt(spriteOf(k, art, 'lobby/title_embers'), t)), 0, 0);
}

/** 로고 한 장을 작은 판에 그린다: 새김 앞날까지만 보이고, 가끔 빛줄기가 지나간다 */
function drawLogoPanel(k: Kit, art: Art, t: number): number {
  const logo = spriteOf(k, art, 'ui/logo'), g = k.lg, carve = carveAt(t);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 1;
  g.clearRect(0, 0, k.logo.width, k.logo.height);
  if (carve <= 0) return 0;
  const front = Math.ceil(carve * (LOGO_W + 2));
  g.save();
  g.beginPath();
  g.rect(0, 0, front, k.logo.height);
  g.clip();
  g.drawImage(surfaceOf(frameAt(logo, Math.max(0, t - INTRO.burst))), 1, 1);
  g.restore();
  g.globalCompositeOperation = 'source-atop';
  // 새김 앞날의 뜨거운 줄
  if (carve < 1) {
    g.fillStyle = '#fff4dc';
    g.fillRect(front - 2, 0, 2, k.logo.height);
    g.fillStyle = '#ffb347';
    g.fillRect(front - 5, 0, 3, k.logo.height);
  }
  // 터진 직후 하얗게 번쩍였다 식는다
  const heat = 1 - clamp01((t - INTRO.burst) / 0.28);
  if (carve >= 1 && heat > 0) {
    g.globalAlpha = heat * 0.8;
    g.fillStyle = '#fff4dc';
    g.fillRect(0, 0, k.logo.width, k.logo.height);
    g.globalAlpha = 1;
  }
  // 비스듬한 빛줄기
  const u = ((t - INTRO.burst - 1.2) % INTRO.gleamEvery) / 0.7;
  if (t > INTRO.burst + 1.2 && u >= 0 && u <= 1) {
    const x = -30 + u * (LOGO_W + 60);
    g.globalAlpha = 0.55;
    g.fillStyle = '#fff6d8';
    g.beginPath();
    g.moveTo(x, 0); g.lineTo(x + 10, 0); g.lineTo(x - 14, LOGO_H + 2); g.lineTo(x - 24, LOGO_H + 2);
    g.closePath();
    g.fill();
    g.globalAlpha = 1;
  }
  g.globalCompositeOperation = 'source-over';
  return carve;
}

export function drawTitle(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, t: number, art: Art, w: number, h: number): void {
  const g: Ctx2D = ctx, k = kitOf(), fit = fitStage(w, h);
  g.imageSmoothingEnabled = false;
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  drawStage(k, art, t);
  // 무대가 다 덮지 못하는 곳(아주 큰 화면의 위)은 하늘 꼭대기 색
  g.fillStyle = TOP_SKY;
  g.fillRect(0, 0, w, h);
  g.drawImage(k.stage, fit.sx, fit.sy, fit.sw, fit.sh, 0, 0, Math.round(fit.sw * fit.scale), Math.round(fit.sh * fit.scale));

  // 화면 쪽 불씨: 아래에서 올라와 바람에 흔들린다
  g.globalCompositeOperation = 'lighter';
  const embers = Math.round(18 + (w * h) / 6000);
  for (let i = 0; i < embers; i++) {
    const p = 5 + hash01(i * 5) * 4, u = (t / p + hash01(i * 5 + 1)) % 1;
    const x = hash01(i * 5 + 2) * w + Math.sin(u * 7 + i) * 10 + u * 24, y = h + 4 - u * h * (0.45 + hash01(i * 5 + 3) * 0.4);
    g.globalAlpha = Math.sin(u * Math.PI) * 0.9;
    g.fillStyle = EMBER[Math.min(3, Math.floor(u * 4))];
    g.fillRect(Math.round(x), Math.round(y), hash01(i * 5 + 4) > 0.8 ? 2 : 1, 1);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';

  // 가장자리를 어둡게 눌러 가운데로 눈을 모은다
  if (!k.vignette || k.vw !== w || k.vh !== h) {
    const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.hypot(w, h) * 0.62);
    v.addColorStop(0, 'rgba(10,6,20,0)');
    v.addColorStop(1, 'rgba(10,6,20,0.55)');
    k.vignette = v; k.vw = w; k.vh = h;
  }
  g.fillStyle = k.vignette;
  g.fillRect(0, 0, w, h);

  // 로고
  const place = placeLogo(w, h, fit), carve = drawLogoPanel(k, art, t);
  if (carve > 0) {
    const land = clamp01((t - INTRO.carve[0]) / 0.3), squash = t > INTRO.burst ? 1 + 0.12 * Math.max(0, 1 - (t - INTRO.burst) / 0.25) * Math.cos((t - INTRO.burst) * 30) : 1;
    const sc = place.scale * easeBack(land), lw = Math.round((LOGO_W + 2) * sc * (2 - squash)), lh = Math.round((LOGO_H + 2) * sc * squash);
    const lx = Math.round(place.x - lw / 2), ly = Math.round(place.y + (LOGO_H + 2) * place.scale - lh);
    // 로고 밑 그림자: 로고 모양 그대로 짙게 찍어 아래로 비킨다
    const sg = k.shg;
    sg.globalCompositeOperation = 'copy';
    sg.drawImage(k.logo, 0, 0);
    sg.globalCompositeOperation = 'source-in';
    sg.fillStyle = SHADOW;
    sg.fillRect(0, 0, k.shade.width, k.shade.height);
    const off = Math.max(1, Math.round(place.scale));
    g.globalAlpha = 0.6 * land;
    g.drawImage(k.shade, lx + off, ly + off * 2, lw, lh);
    g.globalAlpha = 1;
    g.drawImage(k.logo, lx, ly, lw, lh);
    // 과즙 방울
    const d = k.drop, ps = Math.max(1, Math.round(place.scale));
    for (let i = 0; i < DROPS_CARVE + DROPS_BURST; i++) {
      dropAt(i, t, d);
      if (!d.alive) continue;
      g.globalAlpha = d.life > 0.75 ? (1 - d.life) * 4 : 1;
      g.fillStyle = JUICE[Math.min(JUICE.length - 1, Math.floor(d.life * JUICE.length + (i % 2)))];
      const s = d.size * ps;
      g.fillRect(Math.round(lx + d.x * place.scale), Math.round(ly + d.y * place.scale), s, s);
    }
    g.globalAlpha = 1;
  }
  // 화면이 처음 열릴 때
  const fade = 1 - clamp01(t / INTRO.fade);
  if (fade > 0) {
    g.globalAlpha = fade;
    g.fillStyle = '#0a0614';
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
  }
}
