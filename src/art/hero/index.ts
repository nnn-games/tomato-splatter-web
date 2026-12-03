// 영웅 그림의 공개 창구: 맨몸 스프라이트, 무기 손 앵커, 무기를 든 합성본, 초상화, 레지스트리 등록.
import type { ActorAnim, Look, PixelBuf, Sprite } from '@/core/contracts';
import { blit, cloneBuf, createBuf, crop, flipX, getPx, glow, noteRamp, outline, RAMPS, setPx, T } from '../core';
import { sprite, type ArtRegistry } from '../registry';
import { heldShield, weaponArt, weaponKey, weaponTurn, type WeaponLook } from '../weapons';
import { DEFAULT_LOOK, heroSprite, limitColors, lookKey, lookSpec, rimDark, rigFrame } from './hero';
import { ANIMS, heroAnchors, poseOf, type Dir, type PoseOpts } from './poses';
import { CX, GROUND, stamp, type BodySpec } from './rig';

export { DEFAULT_LOOK, heroSprite, limitColors, LOOK_COUNTS, lookKey, lookSpec, PERSON_COLORS, specSprite } from './hero';
export { ANIMS, heroAnchors, POSES, SWING_ARC, type Dir, type HeroAnchor, type Pose, type PoseOpts } from './poses';

export interface HeroGear { weapon?: WeaponLook; shield?: { shape: string; palette: string } }
/** 무기를 든 합성본의 캔버스와 발 기준점 */
export const ARMED = { w: 148, h: 136, ax: 74, ay: 84 } as const;

/** 무기와 방패를 든 한 프레임. 몸·무기·손의 앞뒤가 맞고 외곽선이 이어진다. 잔상 자세면 휘두른 자취를 무기 밑에 깐다. */
export function armedFrame(spec: BodySpec, anim: ActorAnim, dir: Dir, frame: number, gear: HeroGear, o: PoseOpts = {}): PixelBuf {
  const { p, flip } = poseOf(anim, dir, frame, o), rig = rigFrame(spec, p, flip), { body, hands } = rig, h = heroAnchors(anim, dir, frame, o);
  const out = createBuf(ARMED.w, ARMED.h), bx = ARMED.ax - CX, by = ARMED.ay - (GROUND - 1);
  const w = gear.weapon, lying = p.roll !== undefined || !!p.lie;
  const art = w ? weaponArt(w) : null;
  const turnAt = (angle: number) => weaponTurn(w!, angle, Math.cos(angle) < -0.2 && !flip ? true : flip);
  const putWeapon = (): void => {
    if (!w || h.hide) return;
    if (p.smear) putSmear();
    if (p.streak) putStreak();
    const t = turnAt(h.angle);
    stamp(out, t.raw, ARMED.ax + Math.round(h.x) - t.ax, ARMED.ay + Math.round(h.y) - t.ay);
  };
  // 자취: 날 끝이 지나온 푸른 빛의 초승달. 바깥 테는 청백, 안쪽은 청색, 외곽선은 짙은 남색(램프 0번).
  // 무기 쪽(앞끝)이 가장 두껍고 꼬리로 갈수록 가늘어지다 끊긴 조각으로 흩어진다. 두께는 자세가 정한다(맞는 순간만 최대).
  const putSmear = (): void => {
    const layer = createBuf(ARMED.w, ARMED.h), d = (flip ? 1 : -1) * p.smear!, a1 = h.angle, span = Math.abs(d);
    const r1 = art!.reach + 1, full = Math.max(4, Math.min(10, r1 * 0.55)) * (p.smearW ?? 1);
    const cx = ARMED.ax + Math.round(h.x), cy = ARMED.ay + Math.round(h.y), arcLen = span * r1;
    noteRamp(layer, SMEAR);
    for (let y = Math.floor(cy - r1 - 1); y <= cy + r1 + 1; y++)
      for (let x = Math.floor(cx - r1 - 1); x <= cx + r1 + 1; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, r = Math.hypot(dx, dy);
        if (r > r1 || r < 2) continue;
        // a1(무기)에서 a0(지나온 쪽)으로 잰 각
        let t = (Math.atan2(dy, dx) - a1) * Math.sign(d || 1);
        t -= Math.floor(t / (Math.PI * 2)) * Math.PI * 2;
        if (t > span) continue;
        const u = t / span, thick = Math.max(1, full * Math.pow(1 - u, 0.85));
        if (r1 - r > thick) continue;
        // 꼬리 쪽은 호를 따라 3px 조각, 2px 틈
        if (u > 0.5 && ((t * r1) % 5) > 3 && u * arcLen > 6) continue;
        const depth = r1 - r;
        setPx(layer, x, y, SMEAR[depth < 1 ? T.SHINE : depth < (thick > 3 ? 2.5 : 1.6) ? T.LIGHT : u > 0.7 ? T.SHADE : T.BASE]);
      }
    stamp(out, layer, 0, 0, false);
  };
  // 찌르기 빛줄기: 날 양옆으로 뒤에 끌리는 청백 줄 두 가닥(가운데는 날이 덮는다). 뒤로 갈수록 끊긴다
  const putStreak = (): void => {
    const layer = createBuf(ARMED.w, ARMED.h), c = Math.cos(h.angle), s = Math.sin(h.angle), r1 = art!.reach;
    const hx = ARMED.ax + Math.round(h.x), hy = ARMED.ay + Math.round(h.y);
    noteRamp(layer, SMEAR);
    for (const [side, len] of [[-3.5, 1], [3.5, 0.85], [0, 0.4]] as const)
      for (let t = r1 + 3; t > r1 + 3 - (r1 + 6) * len; t -= 0.5) {
        const back = r1 + 3 - t;
        if (back > 8 && Math.floor(back / 3) % 2 === 1) continue;
        const x = Math.floor(hx + c * t - s * side), y = Math.floor(hy + s * t + c * side);
        setPx(layer, x, y, SMEAR[back < 4 ? T.SHINE : back < 12 ? T.LIGHT : T.BASE]);
        if (side !== 0 && back < 10) setPx(layer, x + Math.round(-s * Math.sign(side)), y + Math.round(c * Math.sign(side)), SMEAR[T.BASE]);
      }
    stamp(out, layer, 0, 0, false);
  };
  const putShield = (): void => {
    if (!gear.shield || h.hide || lying) return;
    const s = heldShield(gear.shield.shape, gear.shield.palette, p.view);
    stamp(out, flip ? flipX(s.buf) : s.buf, ARMED.ax + Math.round(h.off.x) - s.ax, ARMED.ay + Math.round(h.off.y) - 2 - s.ay);
  };
  if (h.off.behind) putShield();
  if (h.behind || lying) putWeapon();
  stamp(out, rimDark(cloneBuf(body)), bx, by);
  if (!h.behind && !lying) { putWeapon(); if (w && !h.hide) stamp(out, hands, bx, by); }
  if (!h.off.behind) putShield();
  outline(out);
  if (art?.aura != null && w && !h.hide) {
    // 오라는 무기 둘레에만 번진다
    const t = turnAt(h.angle), only = createBuf(ARMED.w, ARMED.h);
    blit(only, t.raw, ARMED.ax + Math.round(h.x) - t.ax, ARMED.ay + Math.round(h.y) - t.ay);
    outline(only);
    glow(only, art.aura, { radius: 2, strength: 0.4 });
    blit(out, only, 0, 0, { mode: 'under' });
  }
  return out;
}
/** 휘두른 자취의 푸른 빛 램프: 남색 외곽 · 청색 · 청백 */
const SMEAR = RAMPS.hairBlue;
/** 무기를 든 합성본의 색 수 상한: 몸 32에 무기·자취 몫을 더한다. 오라(반투명)는 세지 않는다 */
const ARMED_COLORS = 40;
/** 무기를 든 스프라이트(148×136, 발 기준점 (74,84)). 렌더러가 프레임마다 무기를 붙이는 대신 쓸 수 있다. */
export function armedSprite(look: Look, anim: ActorAnim, dir: Dir, gear: HeroGear, o: PoseOpts = {}): Sprite {
  const spec = lookSpec(look), def = ANIMS[anim];
  return sprite(limitColors(Array.from({ length: def.n }, (_, i) => armedFrame(spec, anim, dir, i, gear, o)), ARMED_COLORS, false), { fps: def.fps, loop: def.loop, ax: ARMED.ax, ay: ARMED.ay });
}
export const gearKey = (g: HeroGear): string => `${g.weapon ? weaponKey(g.weapon) : '-'}+${g.shield ? `${g.shield.shape}/${g.shield.palette}` : '-'}`;

/** 얼굴이 크게 보이는 초상화(24×24, 배경 투명). 어깨 아래는 둥글게 잘라 외곽선을 다시 두른다. */
export function heroPortrait(look: Look): PixelBuf {
  const spec = lookSpec(look), { p } = poseOf('idle', 'down', 1), body = rimDark(rigFrame(spec, p, false).body);
  const src = crop(body, 12, 8, 24, 24), out = createBuf(24, 24);
  // 어깨선: 아래 두 줄을 비우고 양 끝을 둥글린다
  const keep = (x: number, y: number): boolean => y < 18 || (y < 22 && ((x + 0.5 - 12) / 10.5) ** 2 + ((y + 0.5 - 17.5) / 4.5) ** 2 <= 1);
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (keep(x, y)) setPx(out, x, y, getPx(src, x, y));
  return limitColors([outline(out)])[0];
}

const ANIM_IDS = Object.keys(ANIMS) as ActorAnim[], DIRS: readonly Dir[] = ['down', 'up', 'side'];
/** hero/{anim}/{dir} (기본 외모). 공격·강공격은 hero/{anim}/{dir}/{pose}도 받는다. */
export function registerHero(reg: ArtRegistry): void {
  const ids = ANIM_IDS.flatMap((a) => DIRS.map((d) => `${a}/${d}`));
  reg.prefix('hero/', (rest) => { const [a, d, pose] = rest.split('/'); return heroSprite(DEFAULT_LOOK, a as ActorAnim, d as Dir, { pose: pose as PoseOpts['pose'] }); }, {
    ids: () => ids, match: (r) => { const [a, d] = r.split('/'); return a in ANIMS && DIRS.includes(d as Dir); },
  });
  reg.add('hero/portrait', () => heroPortrait(DEFAULT_LOOK));
}
/** ArtLibrary.hero 구현용: 외모 × 동작 × 방향 × 자세를 캐시한다. */
export const heroCached = (reg: ArtRegistry, look: Look, anim: ActorAnim, dir: Dir, o: PoseOpts = {}): Sprite =>
  reg.memo(`hero|${lookKey(look)}|${anim}|${dir}|${o.pose ?? ''}|${o.hands ?? 1}|${o.shield ? 1 : 0}`, () => heroSprite(look, anim, dir, o));
export const armedCached = (reg: ArtRegistry, look: Look, anim: ActorAnim, dir: Dir, gear: HeroGear, o: PoseOpts = {}): Sprite =>
  reg.memo(`armed|${lookKey(look)}|${gearKey(gear)}|${anim}|${dir}|${o.pose ?? ''}|${o.hands ?? 1}`, () => armedSprite(look, anim, dir, gear, { ...o, shield: !!gear.shield }));
export const register = registerHero;
