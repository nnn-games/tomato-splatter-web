// 타이틀 배치와 시간표(순수 계산): 무대(640×270)를 화면에 덮는 배율, 로고 자리, 등장 순서, 로고에서 튀는 과즙의 궤적.

export const STAGE_W = 640, STAGE_H = 270;
/** 왕 토마토의 두 눈(무대 픽셀). art/lobby/title의 왕 그림 눈자리 */
export const KING_EYES: readonly (readonly [number, number])[] = [[275, 123], [365, 123]];
export const LOGO_W = 224, LOGO_H = 108;

/** 등장 순서(초) */
export const INTRO = {
  /** 검은 화면이 걷힌다 */ fade: 0.9,
  /** 왕이 성 뒤에서 솟는다 */ rise: [0.2, 2.4],
  /** 로고가 새겨지기 시작하고 끝나는 때 */ carve: [1.5, 2.35],
  /** 새김이 끝나며 과즙이 크게 터진다 */ burst: 2.35,
  /** 로고 빛줄기가 지나가는 주기 */ gleamEvery: 6.5,
} as const;

export interface StageFit {
  /** 무대 → 화면 배율 */
  scale: number;
  /** 화면에 보일 무대 영역(무대 픽셀) */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}
/** 화면을 빈틈없이 덮는다. 정수 배율에 가까우면 정수로 맞춰 점을 고르게 한다. 남는 위아래는 길 쪽을 더 잘라 왕의 눈과 로고 자리를 지킨다 */
export function fitStage(w: number, h: number): StageFit {
  let scale = Math.max(w / STAGE_W, h / STAGE_H);
  const near = Math.ceil(scale - 0.001);
  if (near - scale < 0.12) scale = near;
  const sw = Math.min(STAGE_W, w / scale), sh = Math.min(STAGE_H, h / scale);
  return { scale, sx: (STAGE_W - sw) / 2, sy: (STAGE_H - sh) * 0.4, sw, sh };
}

export interface LogoPlace { x: number; y: number; scale: number }
/** 로고: 가로 가운데, 위쪽. 화면이 좁으면 줄이고, 넓으면 정수배로 키운다. 왕의 눈을 가리지 않게 눈보다 위에 둔다 */
export function placeLogo(w: number, h: number, fit: StageFit = fitStage(w, h)): LogoPlace {
  const k = Math.min((w * 0.78) / LOGO_W, (h * 0.36) / LOGO_H);
  const scale = k >= 1 ? Math.floor(k) : k;
  const eyeY = (KING_EYES[0][1] - fit.sy) * fit.scale;
  const top = Math.max(Math.round(h * 0.035), Math.min(Math.round(h * 0.08), Math.round(eyeY - 18 * fit.scale - LOGO_H * scale)));
  return { x: Math.round(w / 2), y: Math.max(2, top), scale };
}

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const easeOut = (v: number): number => 1 - (1 - v) ** 3;
/** 살짝 지나쳤다 돌아온다 */
export const easeBack = (v: number): number => 1 + 2.4 * (v - 1) ** 3 + 1.4 * (v - 1) ** 2;
export const hash01 = (n: number): number => {
  let h = Math.imul((n | 0) ^ 0x27d4eb2d, 0x165667b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca77); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};

/** 새김 앞날의 진행(0~1) */
export const carveAt = (t: number): number => clamp01((t - INTRO.carve[0]) / (INTRO.carve[1] - INTRO.carve[0]));

/**
 * 로고에서 튀는 과즙 한 방울의 자리. 새김 앞날을 따라 뿌려지고, 마지막 터짐에서 사방으로 튄다.
 * 좌표는 로고 왼쪽 위 기준 로고 픽셀. 아직 안 나왔거나 끝났으면 null 대신 alive=false.
 */
export interface Drop { x: number; y: number; alive: boolean; size: number; life: number }
export const DROPS_CARVE = 46, DROPS_BURST = 34;
const GRAV = 340;
export function dropAt(i: number, t: number, out: Drop): Drop {
  const burst = i >= DROPS_CARVE, h1 = hash01(i * 3 + 1), h2 = hash01(i * 3 + 2), h3 = hash01(i * 3 + 3);
  const born = burst ? INTRO.burst + h1 * 0.06 : INTRO.carve[0] + (i / DROPS_CARVE) * (INTRO.carve[1] - INTRO.carve[0]);
  const life = burst ? 0.9 + h2 * 0.7 : 0.55 + h2 * 0.5, age = t - born;
  out.life = age / life;
  out.alive = age >= 0 && age < life;
  if (!out.alive) return out;
  let x0: number, y0: number, vx: number, vy: number;
  if (burst) {
    // 로고 가운데 둘레에서 바깥으로
    const a = h3 * Math.PI * 2, sp = 70 + h1 * 160;
    x0 = LOGO_W / 2 + Math.cos(a) * LOGO_W * 0.36; y0 = LOGO_H * 0.5 + Math.sin(a) * LOGO_H * 0.3;
    vx = Math.cos(a) * sp; vy = Math.sin(a) * sp * 0.7 - 90;
  } else {
    // 새김 앞날에서 위로 튀어 뒤로 떨어진다
    x0 = (i / DROPS_CARVE) * LOGO_W; y0 = LOGO_H * (0.25 + h3 * 0.5);
    vx = -20 - h1 * 70; vy = -60 - h2 * 110;
  }
  out.x = x0 + vx * age;
  out.y = y0 + vy * age + 0.5 * GRAV * age * age;
  out.size = burst ? (h2 > 0.7 ? 3 : 2) : h1 > 0.6 ? 2 : 1;
  return out;
}
