// 12×12 손찍기 아이콘: 능력치(바탕 그림 + 오른쪽 아래 수식 배지), 상태 이상(붉은 둥근 테 + 내림 화살), 버프 틀(초록 네모 테 + 올림 화살), 업적 묶음.
import type { School, StatId, StatusId } from '@/core/contracts';
import { STAT_IDS } from '@/core/contracts';
import { ascii, blit, createBuf, getPx, ink, M, mix, noteRamp, outline, rampKey, setPx, shape, toLch, type PixelBuf, type Ramp } from '../core';
import type { ArtRegistry } from '../registry';
import { schoolPip } from './crests';
import { Pen, RAMPS as Q, T } from './pen';

/** 숫자는 a 램프, A~F는 b 램프, g/h 불, w 흰빛, k 먹, y 레몬, r 과즙, u/v 잎, x/z 얼음 */
const key = (a: Ramp, b: Ramp): Record<string, number> => ({
  ...rampKey(a), ...rampKey(b, 'ABCDEF'), g: Q.fire[4], h: Q.fire[2], w: M('cream'), k: M('ink'), y: M('lemon'), r: Q.tomato[3], u: Q.leaf[4], v: Q.leaf[2], x: Q.ice[4], z: Q.ice[2],
});
const rows = (art: string, n: number): string[] => art.split('/').map((r) => r.trim().slice(0, n).padEnd(n, '.'));

/** 10×10 그림을 (1,1)에 찍고 외곽선을 두른다 */
function tiny(pic: PixelBuf, a: Ramp, b: Ramp = Q.iron): PixelBuf {
  const out = createBuf(12, 12);
  noteRamp(out, a, b);
  blit(out, pic, 1, 1);
  return outline(out);
}

/* ── 수식 배지: 오른쪽 아래 7×7 칩. 먹 테 + 어두운 바탕 위에 5×5 기호 하나(밝은 a, 그늘 b) ──
 * 기호는 종류마다 실루엣과 색이 다르다: + 초록 · % 금 · 저항 은방패 · 재생 청록 겹화살 · 적중 크림 칼 · 처치 뼈 해골 ·
 * 재사용 모래시계 · 감소 빨간 막대 · 거리 흰 화살 · 증가 금 화살 · 최소 청록 내림 화살 · 횟수 흰 숫자 · 막기 금 성벽 방패 · XP 초록 글자 */
export type Badge = 'plus' | 'pct' | 'res' | 'regen' | 'hit' | 'kill' | 'cd' | 'less' | 'far' | 'up' | 'down' | 'num' | 'guard' | 'xp';
const BADGES: Readonly<Record<Badge, readonly [art: string, a: number, b: number]>> = {
  plus: ['..a../..a../aaaaa/..b../..b..', Q.leaf[5], Q.leaf[3]],
  pct: ['aa..a/aa.a./..a../.a.bb/a..bb', Q.gold[5], Q.gold[4]],
  res: ['aaaaa/aabbb/aabbb/.abb./..b..', Q.iron[5], Q.iron[3]],
  regen: ['.aaab/a..bb/a..../a...b/.bbb.', Q.ice[5], Q.ice[3]],
  hit: ['....a/...a./b.a../.b.../b.b..', M('cream'), Q.gold[3]],
  kill: ['.aaa./aaaaa/a.a.a/aaaaa/.b.b.', Q.bone[5], Q.bone[3]],
  cd: ['aaaaa/.a.a./..a../.b.b./bbbbb', Q.sand[4], Q.sand[3]],
  less: ['...../...../aaaaa/bbbbb/.....', Q.tomato[4], Q.tomato[2]],
  far: ['..a../...a./aaaaa/...b./..b..', M('cream'), Q.clothWhite[3]],
  up: ['..a../.aaa./a.a.a/..a../..b..', Q.gold[5], Q.gold[3]],
  down: ['..a../..a../a.a.a/.bbb./..b..', Q.ice[5], Q.ice[3]],
  num: ['.aaa./a...a/...a./..a../bbbbb', M('cream'), Q.clothWhite[3]],
  guard: ['a.a.a/aaaaa/aabbb/.abb./..b..', Q.gold[5], Q.gold[3]],
  xp: ['a.a.aa./.a..a.a/a.a.a..', Q.leaf[5], Q.leaf[3]],
};
const CHIP = ink('#1d1628');
function badge(b: PixelBuf, kind: Badge): PixelBuf {
  const [art, a, c] = BADGES[kind], rowsA = art.split('/'), w = rowsA[0].length + 2, h = rowsA.length + 2, x0 = 12 - w, y0 = 12 - h, edge = M('ink');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    // 둥근 귀: 칩 모서리는 바탕 그림이 있을 때만 먹으로 메운다
    if ((x === 0 || x === w - 1) && (y === 0 || y === h - 1)) { if (x === w - 1 || y === h - 1) setPx(b, x0 + x, y0 + y, 0); continue; }
    const ch = x > 0 && y > 0 && x < w - 1 && y < h - 1 ? rowsA[y - 1][x - 1] : '#';
    setPx(b, x0 + x, y0 + y, ch === '#' ? edge : ch === 'a' ? a : ch === 'b' ? c : CHIP);
  }
  return b;
}

/* ── 바탕 그림(10×10). 같은 실루엣이 두 번 나오지 않게 손으로 찍는다 ── */
type Spec = readonly [art: string, a: Ramp, b?: Ramp];
const GLYPHS = {
  fist: ['.444.444../45542554../4554255443/4442444233/2221222112/4555554112/4544444322/.44444332./..BCCCDD../..BCCCDD..', Q.skin, Q.leather],
  // 깃털: 넓은 깃(가운데 대에서 양쪽으로 펼친 3단 명암)과 한쪽이 갈라진 홈, 아래로 드러난 깃대
  feather: ['.......544/.....55B43/....55B433/...55B433./..55B4.3../..5B433.../.5B433..../.B433...../B........./..........', Q.clothWhite, Q.ice],
  // 발자국 둘: 앞꿈치와 뒤꿈치가 떨어진 두 발
  feet: ['.5.5....../.4444...../45554...../45543...../.443....../.33..5.5../.43..4444./.33.45554./....45543./.....443..', Q.sand],
  // 펼친 손바닥(다섯 손가락)
  hand: ['...4.4..../..4545.4../..454545../.4454545../4.4555543./454555543./.45555543./..4555433./...44433../...AABB...', Q.skin, Q.leather],
  heart: ['........../.333..333./3455333332/3453333332/3443333332/.33333332./..333332../...3332.../....32..../..........', Q.tomato],
  pulse: ['........../.333..333./3455333332/345w333332/ww3ww3w3ww/.33.w3.32./..33w332../...3332.../....32..../..........', Q.tomato],
  soul: ['....5...../...54..../..454.5../..4554.4./.45554443/.4k55k443/.455554433/..4555433./...44433../....333...', Q.dark],
  // 하늘색 도깨비불: 꼬리가 옆으로 감긴다
  spirit: ['......xx../.....x..x./....x...../...z55..../..z5555.../.z55w5w5../.z555555../.zz5555.../..zzz55.../...zzz....', Q.ice],
  // 방패: 위가 평평하고 아래가 뾰족, 가운데 금 못
  shield: ['EEEEEEEEDD/E554443332/E544443332/E544yy3332/E44443332D/.E443332D./.E443332D./..E4332D../...E32D.../....DD....', Q.clothBlue, Q.iron],
  // 밀 이삭: 낟알이 엇갈려 달린 줄기
  harvest: ['.....5..../....5.4.../...54.43../....5v4.../...54v43../....5v4.../...54v43../.....v..../....v...../...v......', Q.gold],
  dagger: ['........../......55../.....554../....554.../...554..../.AB54...../..BC....../.CBA....../.D..A...../..........', Q.iron, Q.gold],
  // 큰 칼: 날이 대각선 끝까지, 가드가 넓다
  greatsword: ['........55/.......554/......5543/.....5543./..A.5543../...AB43.../..ABBC..../.DCCB.A.../DC....A.../C.........', Q.iron, Q.gold],
  // 한손 칼: 9픽셀 길이
  sword: ['........../......554./.....5543/....5543../...5543.../.AB543..../..BC3...../.CB.A...../.D......../..........', Q.iron, Q.gold],
  swords: ['5......5.4/55....554./.554.5543./..5555432./...55432../...45433../..4433443./AB33..33BA/.AB....BA./C.A....A.C', Q.iron, Q.gold],
  impact: ['.5....5.../..5....5../5..5....5./.5..5....5/..5..5..../5..5..5.../.5..5..5../..5..5..../...4..4.../..........', Q.iron],
  fire: ['....2...../....22..../.2..232.../.22.2332../.232344322/.234454332/2344555432/2344w55432/.23455432./..234432..', Q.fire],
  cold: ['....44..../.4..44..4./..4.44.4../...4554.../4445ww5444/4445ww5444/...4554.../..4.44.4../.4..44..4./....44....', Q.ice],
  light: ['.....555../....554.../...554..../..555555../....5544../...554..../..554...../..55....../.55......./.5........', Q.lightning],
  // 불꽃 튐: 갈라진 짧은 번개 셋
  spark: ['5....5..../.5..5..5../..55..5.../...5555.../5555ww5555/...5555.../..5..55.../.5..5..5../5...5....5/..........', Q.lightning],
  venom: ['....4...../...44..../...453..../..4553..../..45433.../.455433../.4k44k32../.444433../.2k33k22./..22222...', Q.poison],
  crit: ['....5...../....5...../..5.4.5.../...444..../55444445.5/...444..../..5.4.5..5/....5...../....5..5../.......5..', Q.gold],
  critDmg: ['5...44...5/.5.4554.5./..455554../.45533554./4553kk3554/4553kk3554/.45533554./..455554../.5.4554.5./5...44...5', Q.tomato],
  speed: ['...55...../.....55.../5555555.../.......5../..444444../........../.5555555../........5./..4444444./......44..', Q.ice],
  hourglass: ['AABBBBBBCC/.55555555./.54444445./..54445../...545..../...545..../..54445../.5444445./.5444445./AABBBBBBCC', Q.sand, Q.wood],
  area: ['...4444.../.44....44./.4..33..4./4..3..3..4/4.3.55.3.4/4.3.55.3.4/4..3..3..4/.4..33..4./.44....44./...4444...', Q.gold],
  // 기본 공격: 칼 없이 크게 휘두른 호 한 줄기
  swing: ['.......455/.....4554./....454.../...454..../..454...../..45....../.454....../.45......./.4......../.4........', Q.clothWhite],
  slash: ['.www...554/w.....5543/w....5543./....5543../.A.5543.../.AB543..../..BC3...../.CBAB...../DC..AA..../C.........', Q.iron, Q.gold],
  whirl: ['...4444.../.4555554../455...554./45.444..54/45.4554.54/4..45.4.54/4...44..5./.4.....54./..455554../...4444...', Q.iron],
  hammer: ['.ABBBBBC../.BDDCCCB../.BDCCCCB../.BCCCCBB../....44..../....43..../....43..../....43..../....43..../....33....', Q.wood, Q.iron],
  star: ['....5...../....54..../...554..../5555444433/.45544433./..454433../..444333../.444.333../.43....32./.3......2.', Q.gold],
  crown: ['.5......5./.4..55..4./54.4554.45/5445555445/.45555544./.44444443./.33ABBA33./.33ABBA33./.33333332./..........', Q.gold, Q.tomato],
  golem: ['..33..33../.34433443./.34444432./.3k44k332./.34444332./..344332../33.3322.33/3433333332/3433333322/.33....22.', Q.tomato],
  drips: ['..g......./.gg.....4./.ghg...44./ghhg..4543/ghwhg.4543/ghhhg45543/.ghg.45433/..g...433./........../..........', Q.poison],
  dice: ['.4555554../455555543./3444444333/34k44k4433/3444444433/34k44k4433/3444444433/34k44k4433/.33333333./..........', Q.clothWhite],
  arrows: ['......5.../EE4444455./......4.../........../........5./.EE4444455/........4./.....5..../EE444455../.....4....', Q.iron, Q.tomato],
  pierce: ['........../....uv..../..DDDDDC../.DEEDDDCC./.DEDDDDC5./4444444455/.DDDDCCC5./..DCCCCC../...CCCC.../..........', Q.iron, Q.tomato],
  knock: ['5...4...../.5..44..../..5.444.../555544443./5555444433/555544443./..5.444.../.5..44..../5...4...../..........', Q.gold],
  dizzy: ['...5....../..545..5../...5..545./.DDDDDD5../D......C../D......C../.CCCCCC.../....5...../...545..../....5.....', Q.gold, Q.clothPurple],
  skullCrown: ['.E.E.E..../.EEEEEE.../.DDDDDD.../4555554.../5kk55kk4../5kk54kk3../.44kk43.../.444433.../..4.4.3.../..........', Q.bone, Q.gold],
  skullStar: ['.......E../......EEE./.44444.E../4555554.../5kk55kk4../5kk54kk3../.44kk43.../.444433.../..4.4.3.../..........', Q.bone, Q.gold],
  skullCrack: ['........../..44444.../.455k5543./4555k55443/5kk5k5kk43/5kk54kk433/.44kk433../.444433.../..4.4.3.../..........', Q.bone, Q.gold],
  fresh: ['....AB..../...AB.B.../..34443.../.3455443./.34544433/.34444433/.34444333/..344333../...3333.../..........', Q.tomato, Q.leaf],
  scythe: ['...4443.../.44...443./.4......43/........43/.......43./......43../....AA3.../...AB...../..AB....../.AB.......', Q.iron, Q.wood],
  leech: ['5.5....5.5/w.w44.4w.w/.w4554443./.445544433/.444444433/..4444433./...44433../....443.../.....3..../..........', Q.tomato],
  drop: ['....4...../....44..../...454..../...4543.../..45543.../.4555433../.4554333../.4543332../..433322../...3222...', Q.water],
  armor: ['.44....33./4554..4433/4555554433/.45544433./..544333../..444333../..344332../..AAAABB../..333322../..33..22..', Q.iron, Q.gold],
  block: ['.4444433.A/.455433.AB/.45543.ABC/.4554..BC./.454.5.C../.44.555.../..4.5.5../..43....../...33...../..........', Q.iron, Q.fire],
  evade: ['......33../.....3443./..5..3443./.5.55333../5.5..44.../..5.44433./.5.4.443../...4..34../..4..3..3./.4..3....3', Q.clothBlue, Q.ice],
  // 회피 계열: 머리·몸통 두 색으로 줄인 달리는 사람(오른쪽 아래는 배지 자리)
  runner: ['....BB..../....BC..../..4444..../.4.444..../4..44.4.../...44...../..4.4...../.4...4..../4.....4.../..........', Q.clothBlue, Q.skin],
  resist: ['5555555554/5ggggxxxx3/5gwhgxwzx3/5ggggxxxx3/5444444443/.5yyyuuu3./.5yyyuvu3./..5yyuu3../...5yu3.../....33....', Q.iron],
  // 금 간 돌판
  cracked: ['.44444443./.4555k433./.455k5433./.45k55433./.4kk5k433./.455kk433./.4455k332./..44k332../...44332../....332...', Q.iron],
  bubble: ['..4444..../.45...4.../45.......4/4........4/4..AAAA..4/4.ABBBBA.4/.4ABBBBA4./..4AAAA4../...4444.../..........', Q.ice, Q.iron],
  thorns: ['5...5...5./.5..5..5../..54445.../...4444.../5544444455/..444433../..5433.5../.5..5...5./5...5....5/..........', Q.leaf],
  heal: ['...4444.../...4554.../...4554.../4444554444/4555555543/4555555543/3333554333/...4554.../...4443.../...3333...', Q.leaf],
  potion: ['...AABB.../....55..../....54..../...5554.../..5wwww4../.54444434./.54w44433./.54444433./..544333../...5444...', Q.tomato, Q.wood],
  boot: ['..AABBB.../..4443..../..4543..../..4543..../..4443..../..44433.../..4444333./.45444333./.444444333/.AA..BBBB.', Q.leather, Q.gold],
  gold: ['...4444.../..455544../.45444433./.454AA433./.454AB433./.454AB433./.454AA433./.44444333./..443333../...3333...', Q.gold, Q.bronze],
  magic: ['.......5../..5...555./.......5../...4...5../...44...../.54445..../..44433.../5444433..5/..443.33../.43.....3.', Q.gold],
  xp: ['....44..../...4554.../..455554../.455555544/4445555444/...4554.../...4554.../...3443.../...3333.../...3223...', Q.leaf],
  // 무기 경험치: 큰 별(배지 XP가 붙는다)
  wxp: ['...5....../...54...../..5544..../55554443../.455443.../..4543..../.44..43.../.4....3.../........../..........', Q.gold],
  magnet: ['.AA...AA../.AA...AA../.33...33../.33...33../.433.433../.4433433../..44433.../...333..../........../..........', Q.tomato, Q.iron],
  basket: ['..4.4.4.../.44544544./.45544554./AAAAAAAAAA/BCCBCCBCCB/BCBBCBBCBB/BCCBCCBCCB/.BBBBBBBB./.DDDDDDDD./..........', Q.tomato, Q.wood],
  // 부채꼴로 겹친 카드 두 장
  cards: ['.DDDDDD.../.DEFEED.../.DEE555554/.DFE544443/.DEE5r4r43/.DEE5rrr43/.DDD54r443/....544443/....544443/....333333', Q.clothWhite, Q.clothPurple],
  reroll: ['...4444..4/..4...4.44/.4.....444/4.....4444/4........./.........3/3333.....3/333.....3./33.3...3../3..3333...', Q.leaf],
  // 룬이 새겨진 돌판
  rune: ['..44443.../.4555443../.45x5x443./.45zx5443./.455x5443./.455x5x43./.45x5zx33./.45554433./.44443332./..333322..', Q.stone],
  school: ['....44..../.22.45.33./.2222.333./..2....3../5........4/55......44/..1....3../.111..333./.11.22.33./....22....', Q.crystal],
  clock: ['...AAAA.../.AA4444BA./.A44k444B./A444k4443B/A444k4443B/A444kkk43B/A44444433B/.A444443B./.BB4433BB./...BBBB...', Q.bone, Q.gold],
  chain: ['.444....../4...4...../4...444.../.444..4.../..4.4444../...4..4.4./....44.4.4/......4..4/......4.4./.......4..', Q.iron],
  swordsBig: ['5.......5./55.....55./.55...55../..55.55.../...555..../..AA.AA.../.AB...BA../AB.....BA./C.......C./..........', Q.iron, Q.gold],
  // 초승달 버프
  crescent: ['...44...../..455...../.455....../.45......./.45......./.455.....3/.3455...43/..34555443/...3444433/.....3333.', Q.gold],
  quake: ['....44..../....55..../.4..44..4./..4....4../4444444444/3333.33333/.333..333./..33.333../...3..3.../......3...', Q.sand],
  juice: ['....4...../....44..../...454..../...4543.../..45543.../.4555433../.4554333../.4543332../..433322../...3222...', Q.tomato],
} as const satisfies Record<string, Spec>;
export type StatGlyph = keyof typeof GLYPHS;

/** 능력치 → 바탕 그림(배지와 학파는 STAT_ICON에서) */
export const STAT_GLYPH: Readonly<Record<StatId, StatGlyph>> = {
  strength: 'fist', dexterity: 'feather', vitality: 'pulse', spirit: 'soul',
  dmgMin: 'sword', dmgMax: 'sword', weaponDmg: 'greatsword', damage: 'swords', physDmg: 'impact', fireDmg: 'fire', coldDmg: 'cold', lightDmg: 'light', poisonDmg: 'venom', addFire: 'fire', addCold: 'cold', addLight: 'light', addPoison: 'venom',
  critChance: 'crit', critDamage: 'critDmg', attackSpeed: 'speed', cooldown: 'clock', area: 'area', duration: 'hourglass', basicDmg: 'swing', heavyDmg: 'hammer', whirlDmg: 'whirl', skillDmg: 'star', ultimateDmg: 'crown', summonDmg: 'golem', statusDmg: 'drips', statusChance: 'dice',
  projectiles: 'arrows', pierce: 'pierce', knockback: 'knock', stunPower: 'dizzy', vsElite: 'skullStar', vsBoss: 'skullCrown', vsFull: 'fresh', vsLow: 'skullCrack', executeBelow: 'scythe',
  life: 'heart', lifePct: 'heart', lifeRegen: 'heart', lifeOnHit: 'heart', lifeOnKill: 'heart', leech: 'leech', mana: 'drop', manaPct: 'drop', manaRegen: 'drop', manaOnHit: 'drop', manaOnKill: 'drop', manaCost: 'drop',
  armor: 'armor', armorPct: 'armor', block: 'block', evasion: 'evade', resFire: 'fire', resCold: 'cold', resLight: 'light', resPoison: 'venom', resAll: 'resist', damageTaken: 'cracked', thorns: 'thorns', shieldPower: 'bubble', healPower: 'heal',
  moveSpeed: 'boot', evadeCooldown: 'runner', evadeCharges: 'runner', evadeDistance: 'runner',
  goldFind: 'gold', magicFind: 'magic', xpGain: 'xp', weaponXp: 'wxp', pickup: 'magnet', harvest: 'basket', cardLuck: 'cards', rerolls: 'reroll', runeFind: 'rune', potionPower: 'potion',
  schoolBlade: 'sword', schoolSplat: 'drop', schoolFire: 'fire', schoolFrost: 'cold', schoolStorm: 'light', schoolVine: 'thorns', schoolAll: 'school',
};
/** 같은 바탕을 나눠 쓰는 능력치는 배지로 가른다 */
const STAT_BADGE: Partial<Record<StatId, Badge>> = {
  dmgMin: 'down', dmgMax: 'up', weaponDmg: 'pct', damage: 'pct', physDmg: 'pct',
  addFire: 'plus', addCold: 'plus', addLight: 'plus', addPoison: 'plus', fireDmg: 'pct', coldDmg: 'pct', lightDmg: 'pct', poisonDmg: 'pct', resFire: 'res', resCold: 'res', resLight: 'res', resPoison: 'res',
  lifePct: 'pct', lifeRegen: 'regen', lifeOnHit: 'hit', lifeOnKill: 'kill', manaPct: 'pct', manaRegen: 'regen', manaOnHit: 'hit', manaOnKill: 'kill', manaCost: 'less',
  armorPct: 'pct', evadeCooldown: 'cd', evadeCharges: 'num', evadeDistance: 'far', weaponXp: 'xp',
};
const SCHOOL_STAT: Partial<Record<StatId, School>> = { schoolBlade: 'blade', schoolSplat: 'splat', schoolFire: 'fire', schoolFrost: 'frost', schoolStorm: 'storm', schoolVine: 'vine' };

/** 점·선으로는 읽히지 않는 몇 개는 도형으로 그린다(10×10, 외곽선 전) */
const DRAWN: Partial<Record<StatGlyph, () => PixelBuf>> = {
  // 회오리: 가운데서 바깥으로 두 바퀴 풀리는 나선, 끝에 화살촉
  whirl: () => {
    const b = createBuf(10, 10);
    for (let t = 0; t <= 1; t += 0.004) {
      const a = t * Math.PI * 4.2 - Math.PI / 2, r = 0.6 + t * 4.1, x = Math.floor(5 + Math.cos(a) * r), y = Math.floor(5 + Math.sin(a) * r);
      setPx(b, x, y, t > 0.66 ? Q.iron[5] : t > 0.33 ? Q.iron[4] : Q.iron[3]);
    }
    for (const [x, y] of [[8, 1], [9, 2], [7, 0]] as const) setPx(b, x, y, Q.iron[5]);
    return b;
  },
  // 충격: 여덟 갈래로 터지는 쇠빛 파열, 가운데 흰 섬광
  impact: () => {
    const b = createBuf(10, 10), p = new Pen(b, { x: 5, y: 5 });
    p.tone(p.star(0, 0, 5.2, 2.2, 8, -90), Q.iron, T.SHINE);
    p.tone(p.local(shape.and(shape.star(0, 0, 5.2, 2.2, 8, -Math.PI / 2), (x, y) => x + y > 0.8)), Q.iron, T.BASE);
    p.tone(p.star(0, 0, 2.6, 1.2, 4, -45), Q.iron, T.SHINE);
    setPx(b, 4, 4, M('cream')); setPx(b, 5, 5, M('cream'));
    return b;
  },
  // 모든 저항: 은테 방패를 네 원소 색(불·얼음·번개·독)으로 4등분
  resist: () => {
    const b = createBuf(10, 10), sh = ['##########', '#aaaabbbb#', '#aaaabbbb#', '#aaaabbbb#', '##########', '.#ccccdd#.', '.#ccccdd#.', '..#ccdd#..', '...#cd#...', '....##....'];
    const q: Record<string, [number, number]> = { a: [Q.fire[4], Q.fire[3]], b: [Q.ice[4], Q.ice[3]], c: [Q.gold[5], Q.gold[4]], d: [Q.poison[4], Q.poison[3]] };
    sh.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '#') setPx(b, x, y, x + y < 9 ? Q.iron[5] : Q.iron[3]);
      else if (q[ch]) setPx(b, x, y, (x + y) % 5 === 1 && y < 4 ? q[ch][0] : q[ch][1]);
    }));
    for (const [x, y] of [[2, 2], [6, 2]] as const) setPx(b, x, y, M('cream'));
    return b;
  },
  // 모든 계열: 여섯 계열 색 점이 금 별을 둘러싼다
  school: () => {
    const b = createBuf(10, 10), dots: [number, number, number][] = [[4, 0, Q.iron[5]], [7, 2, Q.tomato[4]], [7, 6, Q.fire[4]], [4, 8, Q.leaf[4]], [1, 6, Q.ice[4]], [1, 2, Q.clothPurple[5]]];
    for (const [x, y, c] of dots) { setPx(b, x, y, c); setPx(b, x + 1, y, c); setPx(b, x, y + 1, c); setPx(b, x + 1, y + 1, c); }
    for (const [x, y] of [[4, 4], [5, 4], [4, 5], [5, 5], [4, 3], [5, 6], [3, 5], [6, 4]] as const) setPx(b, x, y, Q.gold[4]);
    setPx(b, 4, 4, M('lemon'));
    return b;
  },
};
const glyphPic = (g: StatGlyph): PixelBuf => { const [art, a, b] = GLYPHS[g] as Spec; return DRAWN[g]?.() ?? ascii(rows(art, 10), key(a, b ?? Q.iron)); };
export const statGlyph = (g: StatGlyph): PixelBuf => { const [, a, b] = GLYPHS[g] as Spec; return tiny(glyphPic(g), a, b); };
export function statIcon(s: StatId): PixelBuf {
  const school = SCHOOL_STAT[s];
  if (school) return badge(schoolPip(school), 'plus');
  const b = statGlyph(STAT_GLYPH[s]), k = STAT_BADGE[s];
  return k ? badge(b, k) : b;
}

/* ── 이득과 손해는 틀 모양으로 가른다: 버프는 위가 뾰족한 초록 틀(올림 화살), 상태 이상은 아래가 뾰족한 붉은 틀(내림 화살) ── */
/** o 테, i 안쪽, . 바깥 */
const UP_FRAME = ['....oooo....', '..ooiiiioo..', '.oiiiiiiiio.', 'oiiiiiiiiiio', 'oiiiiiiiiiio', 'oiiiiiiiiiio', 'oiiiiiiiiiio', 'oiiiiiiiiiio', 'oiiiiiiiiiio', 'oiiiiiiiiiio', 'oiiiiiiiiiio', '.oooooooooo.'];
const DOWN_FRAME = [...UP_FRAME].reverse();
/**
 * 틀을 칠하고 그림을 안쪽에만 얹는다. 가장 바깥 줄은 계열 색이 밴 먹 외곽선(밝은 바탕에서도 칸 경계가 번지지 않는다),
 * 그 안쪽 한 줄이 밝은 틀(왼쪽 위가 밝다). 밝은 틀은 그림이 비는 자리에만 보여 그림 크기를 줄이지 않는다
 */
function framed(mask: readonly string[], ramp: Ramp, inside: number, pic: PixelBuf, px: number, py: number, ramps: readonly Ramp[]): PixelBuf {
  const b = createBuf(12, 12);
  noteRamp(b, ramp, ...ramps);
  const at = (x: number, y: number): string => mask[y]?.[x] ?? '.';
  const rim = (x: number, y: number): boolean => at(x, y) === 'i' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) !== 'i');
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const c = at(x, y);
    if (c === 'o') setPx(b, x, y, ramp[0]);
    else if (c === 'i') {
      const v = x >= px && y >= py && x < px + pic.w && y < py + pic.h && pic.data[((y - py) * pic.w + (x - px)) * 4 + 3] ? getPx(pic, x - px, y - py) : 0;
      const edge = rim(x, y) ? (x + y < 11 ? ramp[4] : ramp[2]) : 0;
      setPx(b, x, y, edge && (!v || toLch(v).l < 0.42) ? edge : v || inside);
    }
  }
  return b;
}

const STATUS: Readonly<Record<StatusId, Spec>> = {
  bleed: ['...4..../...45.../..4553../..4553../..4433.A/...33.AB/......B./.....B..', Q.tomato, Q.tomato],
  burn: ['...3..../..34.3../.3443.3./.34543../3455543./3455w43./.35553../..333...', Q.fire],
  chill: ['...44.../.4.44.4./..4554../445ww544/445ww544/..4554../.4.44.4./...44...', Q.ice],
  freeze: ['..55554./.5w44443/.5444433/.5444433/.4443333/.4433332/.3333322/........', Q.ice],
  shock: ['....55../...55.../..5555../...554../..554.../.554..../.55...../.5......', Q.lightning],
  poison: ['..4444../.454444./.4k44k4./.444444./..4kk4../...44.3./.3...3../3.....3.', Q.poison],
  stun: ['.5....5./545..545/.5....5./...55.../..5445../..5445../...44.../........', Q.gold],
  weak: ['.3333.../34443.4./3443.443/344.4443/3443.443/.344.43./..34.4../...34...', Q.crystal],
  // 표식: 과녁 십자
  mark: ['...44.../..4..4../.4.44.4./44.ww.44/44.ww.44/.4.44.4./..4..4../...44...', Q.tomato],
  root: ['...44.../.4.33.4./..4334../3..32..3/33.32.33/.333223./..3222../.33.33..', Q.leaf],
  fear: ['..4444../.444444./.4kk4kk/.4kk4kk/.444444./.44kk44./.4.4.4.4/........', Q.dark],
};
function statusIcon(id: StatusId): PixelBuf {
  const [art, a] = STATUS[id];
  return framed(DOWN_FRAME, Q.tomato, ink('#2a0c1c'), ascii(rows(art, 8).map((r) => r.replace(/ /g, '.')), key(a, a)), 2, 1, [a]);
}
/** 그림 이름으로 버프 아이콘을 만든다 */
export function buffIcon(g: StatGlyph): PixelBuf {
  const [, a, c] = GLYPHS[g] as Spec;
  return framed(UP_FRAME, Q.leaf, M('pine'), glyphPic(g), 1, 1, [a, c ?? Q.iron]);
}

export function register(reg: ArtRegistry): void {
  for (const id of Object.keys(STATUS) as StatusId[]) reg.add(`icon/status/${id}`, () => statusIcon(id));
  for (const g of Object.keys(GLYPHS) as StatGlyph[]) reg.add(`icon/glyph/${g}`, () => statGlyph(g));
  for (const s of STAT_IDS) reg.add(`icon/stat/${s}`, () => statIcon(s));
  // 업적 묶음
  const groups: Record<string, StatGlyph> = { 전투: 'swordsBig', 깊이: 'arrows', 카드: 'cards', 무기: 'wxp', 수집: 'rune', 살림: 'gold' };
  for (const [k, g] of Object.entries(groups)) reg.add(`icon/achievement/${k}`, () => (k === '무기' ? badge(statGlyph(g), 'xp') : statGlyph(g)));
}
