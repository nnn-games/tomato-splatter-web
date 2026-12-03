// 판 기록과 실험실 지표: 한 판의 부가 수, 지표 계산, JSON·CSV 내보내기.
import type { LabFlags, RunRecord, SaveData, World } from '@/core/contracts';
import { WEAPON_CLASSES } from '@/core/contracts';
import { DB, LAB_METRICS, LAB_PRESETS, RANK_NAME } from '@/data';
import { DEFAULT_LAB } from './save';
import type { RunContext } from './progress';

/** 실험실 받기를 쓴 저장의 표시 */
export const GRANTED_KEY = 'lab.granted';

/* ── 실험실 값 ── */

/** 비트 순서. 저장된 기록의 뜻이 바뀌지 않게 뒤에만 더한다 */
const LAB_BITS = ['cards', 'ultimates', 'weaponLevels', 'loot', 'arenaRules', 'allies', 'evade', 'hitRoll', 'juice', 'god', 'dirAim'] as const satisfies readonly (keyof LabFlags)[];
export const labBits = (lab: LabFlags): number => LAB_BITS.reduce((sum, k, i) => sum + (lab[k] ? 1 << i : 0), 0);
export const labFromBits = (bits: number): Record<(typeof LAB_BITS)[number], boolean> => Object.fromEntries(LAB_BITS.map((k, i) => [k, (bits & (1 << i)) !== 0])) as Record<(typeof LAB_BITS)[number], boolean>;
/** 실험실 판의 값(다치지 않음·배속). 그 판은 기록·업적·순위·비교에서 모두 빠지고 실험실 내보내기에만 excluded 표시로 남는다 */
export const labExcluded = (lab: LabFlags): boolean => lab.god || lab.timeScale !== 1;
/** 기본값에서 바뀐 것이 있는가 */
export const labTouched = (lab: LabFlags): boolean => (Object.keys(DEFAULT_LAB) as (keyof LabFlags)[]).some((k) => lab[k] !== DEFAULT_LAB[k]);
/** 지금 값과 같은 비교 묶음의 번호. 없으면 -1. 사람 대역은 값으로 가릴 수 없어 뺀다 */
export function presetIndex(lab: LabFlags): number {
  return LAB_PRESETS.findIndex((p) => {
    if (p.humanProxy) return false;
    const want: LabFlags = { ...DEFAULT_LAB, ...p.flags };
    return LAB_BITS.every((k) => want[k] === lab[k]);
  });
}

const r2 = (v: number): number => Math.round(v * 100) / 100;
/** RunRecord.extra. 계약에 없는 값은 모두 수로 적는다 */
export function runExtra(save: SaveData, world: World, ctx: RunContext): Record<string, number> {
  const lab = world.cfg.lab;
  const damage = ctx.heroDamage + ctx.allyDamage;
  const extra: Record<string, number> = {
    level: save.level, levels: save.level - ctx.levelBefore, weaponClass: WEAPON_CLASSES.indexOf(world.hero.build.weapon.weaponClass), weaponLevel: world.hero.build.weapon.level,
    heroShare: damage > 0 ? r2(ctx.heroDamage / damage) : 1, bosses: ctx.bossTimes.length, bossTime: ctx.bossTimes.length > 0 ? r2(ctx.bossTimes.reduce((a, b) => a + b, 0) / ctx.bossTimes.length) : 0,
    idleShare: ctx.kills > 0 ? r2(ctx.idleKills / ctx.kills) : 0, harvest: r2(Math.max(world.harvest, ctx.harvest)), chests: ctx.chests, items: ctx.items.length, gold: ctx.gold, damage: Math.round(world.tally.damage), taken: Math.round(world.tally.taken),
    evades: ctx.evades, potions: ctx.potionsUsed, revived: world.tally.revived, lab: labBits(lab), timeScale: lab.timeScale, trainingCap: lab.trainingCap, inputLag: lab.inputLag, preset: presetIndex(lab),
    granted: (save.achievements[GRANTED_KEY] ?? 0) > 0 ? 1 : 0, mixed: ctx.mixed ? 1 : 0, excluded: ctx.excluded ? 1 : 0,
  };
  return extra;
}

/** 플레이어의 기록 화면에 보이는 판인가. 실험실 판은 save.records에만 남는다 */
export const recordedRun = (r: RunRecord): boolean => !r.extra?.excluded;
/** 순위에 드는 판인가 */
export const rankedRun = (r: RunRecord): boolean => !(r.extra?.excluded || r.extra?.mixed || r.extra?.granted);
/** 실험실 비교에 쓰는 판인가. 받은 저장끼리의 비교는 허용한다 */
export const comparableRun = (r: RunRecord): boolean => !(r.extra?.excluded || r.extra?.mixed);

/* ── 지표 ── */

function median(list: readonly number[]): number | null {
  if (list.length === 0) return null;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const mean = (list: readonly number[]): number | null => (list.length === 0 ? null : list.reduce((a, b) => a + b, 0) / list.length);
const pctText = (v: number): string => `${Math.round(v * 100)}%`;
const numText = (v: number, digits = 1): string => String(Number(v.toFixed(digits)));
const NO_DATA = '아직 없음';

export interface LabMetricValue { id: string; name: string; read: string; from: string; /** 비교용 수. 없으면 null */ value: number | null; text: string; /** 셈에 든 판의 수 */ n: number }

/** 쉬는 시간이 섞인 간격은 뺀다 */
const GAP_MAX = 600;
const GAP_AGAIN = 120;

type Row = Pick<LabMetricValue, 'value' | 'text' | 'n'>;
const row = (value: number | null, n: number, text: (v: number) => string): Row => ({ value, n, text: value === null ? NO_DATA : text(value) });
const METRIC: Record<string, (runs: readonly RunRecord[]) => Row> = {
  gap: (runs) => {
    const list = runs.flatMap((r) => (r.gapSeconds !== null && r.gapSeconds <= GAP_MAX ? [r.gapSeconds] : []));
    return row(median(list), list.length, (v) => `가운데 값 ${Math.round(v)}초`);
  },
  again: (runs) => {
    const list = runs.filter((r) => r.gapSeconds !== null);
    const hit = list.filter((r) => (r.gapSeconds as number) <= GAP_AGAIN).length;
    return row(list.length > 0 ? hit / list.length : null, list.length, (v) => `${pctText(v)} (${hit}/${list.length})`);
  },
  wave: (runs) => row(median(runs.map((r) => r.wave)), runs.length, (v) => `가운데 값 ${numText(v)} · 최고 ${Math.max(...runs.map((r) => r.wave))}`),
  deathAt: (runs) => {
    const dead = runs.filter((r) => r.ended === 'dead');
    const wall = dead.filter((r) => r.wave % 10 === 0).length;
    return row(dead.length > 0 ? wall / dead.length : null, dead.length, (v) => `보스에서 ${pctText(v)} · 쓰러진 웨이브 ${dead.slice(-6).map((r) => r.wave).join(', ')}`);
  },
  cards: (runs) => {
    const list: number[] = [];
    for (let i = 1; i < runs.length; i++) {
      const a = new Set(runs[i - 1].cards);
      const b = new Set(runs[i].cards);
      const least = Math.min(a.size, b.size);
      if (least === 0) continue;
      let same = 0;
      for (const id of b) if (a.has(id)) same++;
      list.push(same / least);
    }
    return row(mean(list), list.length, (v) => `이어진 두 판의 겹침 ${pctText(v)}`);
  },
  school: (runs) => {
    const count = new Map<string, number>();
    for (const r of runs) if (r.school !== null) count.set(r.school, (count.get(r.school) ?? 0) + 1);
    const total = [...count.values()].reduce((a, b) => a + b, 0);
    const sorted = [...count].sort((a, b) => b[1] - a[1]);
    return row(total > 0 ? sorted[0][1] / total : null, total, () => sorted.map(([id, n]) => `${DB.schools[id as keyof typeof DB.schools].name} ${pctText(n / total)}`).join(' · '));
  },
  swaps: (runs) => row(mean(runs.map((r) => r.swaps)), runs.length, (v) => `판마다 ${numText(v)}번`),
  revive: (runs) => {
    const dead = runs.filter((r) => r.ended === 'dead');
    const want = dead.filter((r) => r.reviveWanted).length;
    return row(dead.length > 0 ? want / dead.length : null, dead.length, (v) => `쓰러진 판의 ${pctText(v)} (${want}/${dead.length})`);
  },
  rating: (runs) => {
    const rated = runs.filter((r) => r.rating !== undefined);
    const of = (ended: boolean): string => {
      const v = mean(rated.filter((r) => (r.ended === 'withdraw') === ended).map((r) => r.rating as number));
      return v === null ? NO_DATA : numText(v);
    };
    return row(mean(rated.map((r) => r.rating as number)), rated.length, (v) => `${numText(v)} (돌아온 판 ${of(true)} · 그 밖 ${of(false)})`);
  },
  heroShare: (runs) => {
    const list = runs.flatMap((r) => (r.party > 1 && r.extra?.heroShare !== undefined ? [r.extra.heroShare] : []));
    return row(mean(list), list.length, (v) => `동료와 함께일 때 ${pctText(v)}`);
  },
  bossTime: (runs) => {
    const list = runs.flatMap((r) => (r.extra?.bosses ? [r.extra.bossTime] : []));
    return row(median(list), list.length, (v) => `가운데 값 ${Math.round(v)}초`);
  },
  idleShare: (runs) => {
    const list = runs.flatMap((r) => (r.extra?.idleShare !== undefined ? [r.extra.idleShare] : []));
    const watched = list.filter((v) => v > 0.1).length;
    return row(mean(list), list.length, (v) => `${pctText(v)} · 구경한 판 ${watched}`);
  },
  startWave: (runs) => {
    const count = new Map<number, number>();
    for (const r of runs) count.set(r.startWave, (count.get(r.startWave) ?? 0) + 1);
    const deep = runs.filter((r) => r.startWave > 1).length;
    return row(runs.length > 0 ? deep / runs.length : null, runs.length, () => [...count].sort((a, b) => a[0] - b[0]).map(([w, n]) => `${w}웨이브 ${n}판`).join(' · '));
  },
  arenaMix: (runs) => {
    const last = runs.slice(-10);
    return row(last.length > 0 ? new Set(last.map((r) => r.arena)).size : null, last.length, (v) => `최근 ${last.length}판에 ${v}곳`);
  },
};
/** 비교에서 빠지는 판은 세지 않는다 */
export function labMetrics(records: readonly RunRecord[]): LabMetricValue[] {
  const runs = records.filter(comparableRun);
  return LAB_METRICS.map((m) => ({ id: m.id, name: m.name, read: m.read, from: m.from, ...(METRIC[m.id]?.(runs) ?? { value: null, text: NO_DATA, n: 0 }) }));
}
export const LAB_METRIC_IDS: readonly string[] = Object.keys(METRIC);

/* ── 내보내기 ── */

export interface ExportOptions { now: number; /** 시험자가 정한 번호. 이름은 넣지 않는다 */ tester?: string }
const safeTester = (t: string | undefined): string => (t ?? '').replace(/[^0-9A-Za-z_-]/g, '').slice(0, 12);

export function exportJson(save: SaveData, opts: ExportOptions): string {
  return JSON.stringify(
    {
      kind: 'tomato-splatter-log', version: 1, exportedAt: opts.now, tester: safeTester(opts.tester), level: save.level, granted: (save.achievements[GRANTED_KEY] ?? 0) > 0,
      metrics: labMetrics(save.records).map((m) => ({ id: m.id, name: m.name, value: m.value, text: m.text, n: m.n })),
      runs: save.records.map((r) => ({ ...r, lab: labFromBits(r.extra?.lab ?? labBits(DEFAULT_LAB)), comparable: comparableRun(r) })),
    },
    null,
    1,
  );
}

const CSV_EXTRA = ['level', 'levels', 'weaponClass', 'weaponLevel', 'heroShare', 'bosses', 'bossTime', 'idleShare', 'harvest', 'chests', 'items', 'gold', 'damage', 'taken', 'evades', 'potions', 'revived', 'timeScale', 'trainingCap', 'inputLag', 'granted', 'mixed', 'excluded'] as const;
/** 쉼표·따옴표·줄바꿈을 감싸고 표 계산 프로그램이 식으로 읽지 않게 한다 */
function cell(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  if (typeof v === 'boolean') return v ? '1' : '0';
  const text = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
export function exportCsv(save: SaveData, opts: ExportOptions): string {
  const head = ['tester', 'at', 'arena', 'rank', 'wave', 'startWave', 'time', 'kills', 'party', 'weapon', 'school', 'cards', 'ended', 'gapSeconds', 'reviveWanted', 'swaps', 'rating', 'comparable', 'preset', ...LAB_BITS, ...CSV_EXTRA];
  const lines = save.records.map((r) => {
    const x = r.extra ?? {};
    const lab = labFromBits(x.lab ?? labBits(DEFAULT_LAB));
    const extra = (k: (typeof CSV_EXTRA)[number]): string => (k === 'weaponClass' ? cell(WEAPON_CLASSES[x.weaponClass ?? -1]) : cell(x[k]));
    return [
      cell(safeTester(opts.tester)), cell(r.at), cell(r.arena), cell(RANK_NAME[r.rank]), cell(r.wave), cell(r.startWave), cell(r.time), cell(r.kills), cell(r.party), cell(r.weapon), cell(r.school), cell(r.cards.join('|')), cell(r.ended), cell(r.gapSeconds),
      cell(r.reviveWanted), cell(r.swaps), cell(r.rating), cell(comparableRun(r)), cell(LAB_PRESETS[x.preset ?? -1]?.id), ...LAB_BITS.map((k) => cell(lab[k])), ...CSV_EXTRA.map(extra),
    ].join(',');
  });
  return [head.join(','), ...lines].join('\r\n') + '\r\n';
}
export const exportLog = (save: SaveData, opts: ExportOptions & { format?: 'json' | 'csv' }): string => (opts.format === 'csv' ? exportCsv(save, opts) : exportJson(save, opts));
