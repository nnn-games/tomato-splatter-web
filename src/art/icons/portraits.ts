// 적·보스 초상(icon/enemy/<id>): 정지 자세 첫 프레임에서 만든다.
//
// 파생 규칙
// - 적(32×32): 줄이지 않는다(원래 픽셀 그대로). 종마다 다른 얼굴(눈 모양·눈빛·입)이 전투 화면과 똑같이 보인다.
//   몸이 칸(30×27)에 들면 발밑을 같은 줄에 두고 그림자를 깐 전신, 넘치면 얼굴을 기준으로 자른 흉상이다.
// - 보스(48×48): 얼굴 가운데를 칸 가운데에 두고 머리 둘레를 줄여 담는다(보스 막대는 이 칸의 가운데만 보여 준다).
//   줄이면 눈이 뭉개지므로 눈은 빼고 줄인 다음, 전투 그림과 같은 함수(bosses/faces.ts drawBossEyes)로 초상 크기의 눈을 다시 그린다.
//   눈 모양·눈빛·입이 전투 그림과 같다. 눈을 가리는 소품(화장·코·투구)은 그대로 가린다.
import { BOSS_ART } from '../bosses';
import { Boss, bossPose } from '../bosses/rig';
import { blit, bounds, createBuf, crop, getPx, ink, paint, rotate, setPx, shape, T, type Ink, type PixelBuf } from '../core';
import { drawBossEyes, type EyeSlots } from '../bosses/faces';
import { SPECIES } from '../enemies';
import { poseOf, Rig } from '../enemies/rig';
import type { ArtRegistry } from '../registry';
import { limitColors } from './pen';

/** 반투명(그림자·빛무리)은 버리고 불투명만 남긴다 */
function solid(src: PixelBuf): PixelBuf {
  const f = createBuf(src.w, src.h);
  for (let i = 0; i < src.data.length; i += 4) if (src.data[i + 3] >= 200) { f.data[i] = src.data[i]; f.data[i + 1] = src.data[i + 1]; f.data[i + 2] = src.data[i + 2]; f.data[i + 3] = 255; }
  return f;
}
const clearRim = (out: PixelBuf): void => { const n = out.w; for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]] as const) setPx(out, x, y, 0); };

/* ── 적 ── */

/** 전신으로 담는 몸 크기 상한(그림자 두 줄과 테 한 줄을 뺀 칸) */
const FULL_W = 30, FULL_H = 27;
function enemyPortrait(reg: ArtRegistry, id: string): PixelBuf {
  const size = 32, out = createBuf(size, size), f = solid(reg.get(`enemy/${id}/idle`).frames[0]), box = bounds(f);
  if (!box) return out;
  const s = SPECIES.find((q) => q.id === id), r = s ? new Rig(s, poseOf('idle', 0, s.style, !!s.float)) : null;
  // 머리 가운데: 얼굴은 몸 가운데보다 조금 앞(오른쪽)에 있으니 둘의 가운데
  const hx = r ? (r.fx + r.cx) / 2 : box.x + box.w / 2, fy = r ? r.fy : box.y + box.h * 0.45;
  if (box.w <= FULL_W && box.h <= FULL_H) {
    // 전신: 발밑 줄 y = 28, 같은 자리의 그림자
    const foot = size - 4, rw = Math.max(5, Math.min(12, box.w * 0.42));
    paint(out, shape.ellipse(size / 2, foot + 0.5, rw, 1.8), ink('#1c1426'));
    paint(out, shape.ellipse(size / 2, foot + 0.2, rw - 2, 1.1), ink('#2a2236'));
    const x0 = Math.round(Math.min(size - 1 - box.w, Math.max(1, size / 2 - (hx - box.x))));
    blit(out, crop(f, box.x, box.y, box.w, box.h), x0, foot - box.h + 1);
  } else {
    // 흉상: 머리 꼭대기(꼭지·모자)를 위 테에 붙이되, 높은 모자는 얼굴이 아래로 밀리지 않게 자른다
    const top = Math.round(Math.min(fy - 11, Math.max(box.y - 1, fy - 19)));
    // 좁은 몸은 가운데, 넓은 몸(날개·무기)은 머리를 가운데에 두되 몸 밖 빈칸이 생기지 않게 민다
    const span = size - 2, left = Math.round(box.w <= span ? box.x + box.w / 2 - span / 2 : Math.min(box.x + box.w - span, Math.max(box.x, hx - span / 2)));
    blit(out, crop(f, left, top, span, span), 1, 1);
  }
  clearRim(out);
  return limitColors(out, 24);
}

/* ── 보스 ── */

// 보스 눈 모양·눈빛은 전투 그림과 같은 표(bosses/faces.ts)에서 온다. 예전 이름으로도 쓸 수 있게 다시 내보낸다.
export { BOSS_EYES, type BossEye } from '../bosses/faces';

const MARK = ink('#ff00fe');
/** 눈을 그리는 대신 자리만 표시하고 그 자리(EyeSlots)를 적어 두는 보스 */
class PortraitBoss extends Boss {
  readonly calls: { at: EyeSlots; line: Ink; brow: number }[] = [];
  override eyes(b: PixelBuf, o: Parameters<Boss['eyes']>[1]): void {
    const t = createBuf(b.w, b.h);
    t.data.set(b.data);
    super.eyes(t, o);
    // 전투 그림의 눈(셋째 눈·흉터 포함)이 바꾼 픽셀만 표시한다
    for (let i = 0; i < t.data.length; i += 4) if (t.data[i] !== b.data[i] || t.data[i + 1] !== b.data[i + 1] || t.data[i + 2] !== b.data[i + 2] || t.data[i + 3] !== b.data[i + 3]) { const p = i / 4; setPx(b, p % b.w, Math.floor(p / b.w), MARK); }
    this.calls.push({ at: this.eyeSlots(o), line: o.line ?? this.s.body[T.LINE], brow: o.brow ?? 3 });
  }
}
/** 표시한 눈자리를 같은 줄의 가장 가까운 이웃 색(눈두덩 빛·몸)으로 메운다 */
function fillMarks(f: PixelBuf): void {
  const src = createBuf(f.w, f.h);
  src.data.set(f.data);
  for (let y = 0; y < f.h; y++)
    for (let x = 0; x < f.w; x++) {
      if (getPx(src, x, y) !== MARK) continue;
      for (let d = 1; d < 40; d++) {
        const a = getPx(src, x - d, y), b = getPx(src, x + d, y), c = a && a !== MARK ? a : b && b !== MARK ? b : 0;
        if (c) { setPx(f, x, y, c); break; }
      }
    }
}

/**
 * 보스 초상(48×48): 정지 자세 첫 프레임을 머리 둘레로 줄이고, 줄이며 뭉개진 눈만 같은 함수(drawBossEyes)로 초상 크기에서 다시 그린다.
 * 입·눈두덩·소품은 전투 그림을 줄인 그대로라서 전투와 초상이 같은 얼굴이다.
 */
function bossPortrait(id: string): PixelBuf {
  const size = 48, inner = size - 4, out = createBuf(size, size), art = BOSS_ART.find((a) => a.id === id);
  if (!art) return out;
  // drawBoss의 정지 자세 첫 프레임과 같은 순서(덩굴 촉수 → 몸)
  const r = new PortraitBoss(art, bossPose('idle', 0, !!art.float));
  r.tentacles(art.vines ?? 0, art.vineRamp);
  art.draw(r);
  const f = solid(r.b), marks = createBuf(f.w, f.h);
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) if (getPx(f, x, y) === MARK) marks.data[(y * f.w + x) * 4 + 3] = 255;
  fillMarks(f);
  // 머리 둘레 정사각 창: 얼굴(눈과 입 사이)이 칸 가운데보다 조금 아래, 왕관·투구가 위에 보인다
  const S = Math.round(2.45 * Math.max(r.rx, r.ry * 0.9)), k = inner / S, fcx = r.fx, fcy = r.fy + 1;
  const X0 = Math.round(fcx - S / 2), Y0 = Math.round(fcy - S * 0.54);
  const small = rotate(crop(f, X0, Y0, S, S), 0, { px: 0, py: 0, ox: 0, oy: 0, w: inner, h: inner, sx: k, sy: k });
  blit(out, small, 2, 2);
  const at = (x: number, y: number): [number, number] => [2 + (x - X0) * k, 2 + (y - Y0) * k];
  // 눈이 보이던 자리(1픽셀 넓혀): 새 눈은 이 안에만 그린다
  const mask = new Uint8Array(size * size);
  for (let y = Math.max(0, Y0); y < Math.min(f.h, Y0 + S); y++)
    for (let x = Math.max(0, X0); x < Math.min(f.w, X0 + S); x++) {
      if (!marks.data[(y * f.w + x) * 4 + 3]) continue;
      const [ix, iy] = at(x + 0.5, y + 0.5);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = Math.floor(ix) + dx, Y = Math.floor(iy) + dy; if (X >= 0 && Y >= 0 && X < size && Y < size) mask[Y * size + X] = 1; }
    }
  const v = r.eyeKind, E = createBuf(size, size);
  for (const c of r.calls) {
    const a = c.at, iw = Math.max(4, Math.round(a.w * k)), ifar = Math.max(3, Math.round(a.far * k)), ih = Math.max(3, Math.round(a.h * k));
    const [lcx, lcy] = at(a.lx + a.w / 2, a.y + a.h / 2), [rcx] = at(a.rx + a.far / 2, 0), ly = Math.round(lcy - ih / 2);
    const slots: EyeSlots = { lx: Math.round(lcx - iw / 2), rx: Math.round(rcx - ifar / 2), y: ly, w: iw, h: ih, far: ifar };
    drawBossEyes(E, slots, v, 'open', { line: c.line, inks: r.eyeInks, brow: 1, on: out });
  }
  for (let i = 0; i < size * size; i++) if (E.data[i * 4 + 3] && (mask[i] || v === 'scar' || v === 'triple') && out.data[i * 4 + 3]) for (let q = 0; q < 4; q++) out.data[i * 4 + q] = E.data[i * 4 + q];
  if (id === 'B_T14') starPupils(out, r, at);
  clearRim(out);
  return limitColors(out, 24);
}

/**
 * B_T14(별 눈)는 눈을 제 그림에서 따로 그려(눈자리 표시가 없다) 줄이면 네모 별 눈동자가 점 하나로 뭉개진다.
 * 그러면 노란 둥근 눈만 남아 B_T08·B_T15와 같아 보이므로, 전투 그림의 눈동자 자리(눈 가운데에서 오른쪽 아래 한 칸)에 초상 크기의 네모 별(5×5 십자)을 다시 찍는다.
 * 눈알(밝은 색) 위에만 찍어 눈 테두리 밖으로 넘치지 않는다.
 */
function starPupils(out: PixelBuf, r: Boss, at: (x: number, y: number) => [number, number]): void {
  const navy = ink('#1e2350'), lit = (x: number, y: number): boolean => { const c = getPx(out, x, y); if (!c) return false; const R = c >>> 24, G = (c >>> 16) & 255, B = (c >>> 8) & 255; return R * 0.3 + G * 0.59 + B * 0.11 > 150 || c === navy; };
  for (const k of [-1, 1]) {
    const [px, py] = at(r.fx + k * 12 - (k > 0 ? 1 : 0) + 1, r.fy - 4 + 1.6), x = Math.round(px - 0.5), y = Math.round(py - 0.5);
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]] as const) if (lit(x + dx, y + dy) || (dx === 0 && dy === 0)) setPx(out, x + dx, y + dy, navy);
  }
}

/** icon/enemy/<id>: 보스 id(B_)는 48, 나머지는 32 */
export function enemyFace(reg: ArtRegistry, id: string, boss: boolean): PixelBuf {
  return boss ? bossPortrait(id) : enemyPortrait(reg, id);
}
