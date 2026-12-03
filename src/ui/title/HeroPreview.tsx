// 만들기 화면의 움직이는 미리 보기: 고른 외형이 고른 무기를 들고 서기·달리기·연속기·강공격·휠윈드를 돌아가며 보인다.
import { useEffect, useRef } from 'preact/hooks';
import { createArt, type Art, type Dir } from '@/art';
import type { ActorAnim, Look, PixelBuf, SwingDef, WeaponClass } from '@/core/contracts';
import { getBase, WEAPON_CLASS_DEFS } from '@/data';
import { useMetrics } from '../hooks';

/** 그림 도구는 이 화면에서만 쓴다. 처음 열 때 한 번 만든다 */
let art: Art | null = null;
const previewArt = (): Art => (art ??= createArt());

export type PreviewAnim = 'idle' | 'run' | 'attack' | 'heavy' | 'whirl';
interface Beat { anim: ActorAnim; dir: Dir; flip: boolean; pose?: SwingDef['pose']; sec: number }
/** 한 바퀴: 서기 → 달리기 → 연속기 → 강공격 → 휠윈드 */
function script(cls: WeaponClass, dir: Dir, flip: boolean): Beat[] {
  const def = WEAPON_CLASS_DEFS[cls];
  return [
    { anim: 'idle', dir, flip, sec: 1.6 },
    { anim: 'run', dir: 'side', flip: false, sec: 1.4 },
    ...def.combo.map((s): Beat => ({ anim: 'attack', dir, flip, pose: s.pose, sec: 0.42 })),
    { anim: 'heavy', dir, flip, pose: def.heavy.pose, sec: 0.75 },
    { anim: 'whirl', dir, flip, sec: 1.2 },
  ];
}
/** 무기 그림 인자: 그 유형의 풋 첫 베이스 */
const weaponLook = (cls: WeaponClass) => getBase(`${cls}_1_1`).art;
const SHIELD = getBase('shield_1_1').art;
/** 그림 상자(그림 점). 무기까지 들어가게 넉넉히 */
const BOX = { w: 96, h: 92, foot: 70 } as const;
/** 미리 보기가 들고 있는 그림의 상한(바이트) */
const PREVIEW_BYTES = 24_000_000;

export interface HeroPreviewProps { look: Look; weapon: WeaponClass; /** 고정할 동작. 없으면 돌아가며 */ anim?: PreviewAnim | null; dir: Dir; flip: boolean; label: string; /** 화면 그림 배율의 몇 배로 그릴지(기본 2). 물리 픽셀이 정수가 되게 반올림한다 */ zoom?: number }
export function HeroPreview({ look, weapon, anim, dir, flip, label, zoom = 2 }: HeroPreviewProps) {
  const ref = useRef<HTMLCanvasElement>(null), m = useMetrics(), latest = useRef({ look, weapon, anim, dir, flip });
  latest.current = { look, weapon, anim, dir, flip };
  const k = Math.max(1, Math.round(m.k * zoom));
  useEffect(() => {
    const canvas = ref.current, g = canvas?.getContext('2d');
    if (!canvas || !g) return;
    const lib = previewArt(), frames = new WeakMap<PixelBuf, HTMLCanvasElement>();
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const surface = (buf: PixelBuf): HTMLCanvasElement => {
      let c = frames.get(buf);
      if (!c) {
        c = document.createElement('canvas');
        c.width = buf.w;
        c.height = buf.h;
        c.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.w, buf.h), 0, 0);
        frames.set(buf, c);
      }
      return c;
    };
    let raf = 0, start = performance.now(), key = '', looks = '';
    const draw = (now: number): void => {
      raf = requestAnimationFrame(draw);
      const s = latest.current, cls = s.weapon, hands = WEAPON_CLASS_DEFS[cls].hands;
      const want = `${cls}|${s.anim ?? ''}|${s.dir}|${s.flip}`;
      if (want !== key) { key = want; start = now; }
      // 외형을 여러 번 바꿔도 그림이 쌓이지 않게 오래된 것부터 버린다
      const lookKey = `${s.look.skin}.${s.look.hair}.${s.look.hairColor}.${s.look.top}.${s.look.bottom}`;
      if (lookKey !== looks) { looks = lookKey; lib.sweep(PREVIEW_BYTES, []); }
      const beats = s.anim ? script(cls, s.dir, s.flip).filter((b) => b.anim === s.anim) : script(cls, s.dir, s.flip);
      const total = beats.reduce((a, b) => a + b.sec, 0);
      let t = still ? 0 : ((now - start) / 1000) % total, beat = beats[0];
      for (const b of beats) {
        if (t < b.sec) { beat = b; break; }
        t -= b.sec;
      }
      const sprite = lib.armed(s.look, still ? 'idle' : beat.anim, beat.dir, { weapon: weaponLook(cls), shield: hands === 1 ? SHIELD : undefined }, { hands, shield: hands === 1, pose: beat.pose });
      const n = sprite.frames.length, i = sprite.loop ? Math.floor(t * sprite.fps) % n : Math.min(n - 1, Math.floor((t / beat.sec) * n));
      const f = sprite.frames[i];
      g.clearRect(0, 0, canvas.width, canvas.height);
      g.imageSmoothingEnabled = false;
      g.save();
      const x = Math.round(BOX.w / 2 - (beat.flip ? f.w - sprite.ax : sprite.ax)), y = Math.round(BOX.foot - sprite.ay);
      g.scale(k, k);
      // 그림자
      g.fillStyle = 'rgba(8, 4, 14, 0.45)';
      g.fillRect(BOX.w / 2 - 9, BOX.foot - 1, 18, 3);
      g.fillRect(BOX.w / 2 - 11, BOX.foot, 22, 1);
      if (beat.flip) {
        g.translate(x + f.w, y);
        g.scale(-1, 1);
        g.drawImage(surface(f), 0, 0);
      } else g.drawImage(surface(f), x, y);
      g.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [k]);
  // 만들기 화면을 떠나면 그림 도구를 놓아 준다
  useEffect(() => () => { art = null; }, []);
  return <canvas ref={ref} class="tt-preview" width={BOX.w * k} height={BOX.h * k} style={{ width: `${(BOX.w * k) / m.dpr}px`, height: `${(BOX.h * k) / m.dpr}px` }} role="img" aria-label={label} />;
}
