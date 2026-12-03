// 복구 칸(save.recovery): 손상 저장에서 격리한 장비 원본을 검사하고 가방으로 되살린다. DOM 없음.
import type { ItemInstance, Quality, SaveData } from '@/core/contracts';
import { DB, ECONOMY } from '@/data';
import * as meta from '@/meta';
import type { Result } from './contract';

/** 복구 칸 한 줄을 검사한 결과. ok면 item이 되살릴 모습(번호는 되살릴 때 새로 매긴다) */
export interface RecoveryEntry {
  index: number;
  ok: boolean;
  name: string;
  quality?: Quality;
  item?: ItemInstance;
  /** 되살리면 고쳐지는 곳(굴림·피해 다시 계산 등) */
  fixes: string[];
  /** 되살릴 수 없는 까닭 */
  reason?: string;
}

export const RECOVERY_TEXT = {
  unknown: '알 수 없는 장비',
  cannot: '{why} 장비라 되살릴 수 없습니다.',
  broken: '읽을 수 없는 원본이라 되살릴 수 없습니다.',
  bagFull: '가방이 가득 찼습니다({n}/{max}). 자리를 비우고 다시 해 주세요.',
  gone: '복구 칸에 그 장비가 없습니다.',
  where: '로비나 제목 화면에서 할 수 있습니다.',
  restored: '가방에 되살림: {name}',
  restoredFixed: '가방에 되살림: {name} · 고친 곳 {n}',
  discarded: '복구 칸에서 버렸습니다: {name}',
  migrated: '이전 판의 저장을 새 형식으로 옮겼습니다.',
  quarantined: '되살리지 못한 장비 {n}개를 복구 칸에 두었습니다. 설정 → 저장 → 복구 칸에서 볼 수 있습니다.',
} as const;

const fill = (text: string, v: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const BAG_NOTE = '가방의 ';
const QUARANTINE = / 장비를 격리했습니다$/;

/** 원본에서 읽을 수 있는 만큼 이름을 짓는다 */
function rawName(raw: unknown): string {
  if (!isObj(raw)) return RECOVERY_TEXT.unknown;
  const base = typeof raw.base === 'string' ? DB.bases.get(raw.base) : undefined;
  if (base) return base.name;
  return typeof raw.base === 'string' && raw.base.length > 0 && raw.base.length <= 40 ? `${RECOVERY_TEXT.unknown} (${raw.base})` : RECOVERY_TEXT.unknown;
}

/**
 * 원본 하나를 저장 읽기와 같은 규칙으로 검사한다. 가방 하나뿐인 작은 저장으로 감싸 meta.parseSave에 넣으므로,
 * 저장을 불러올 때 되살리는 장비와 똑같이 고치고, 되살리지 못하는 것은 같은 까닭으로 막는다
 */
export function inspectRecovery(raw: unknown, index: number, level = 1): RecoveryEntry {
  const name = rawName(raw);
  if (!isObj(raw)) return { index, ok: false, name, fixes: [], reason: RECOVERY_TEXT.broken };
  let parsed: ReturnType<typeof meta.parseSave>;
  try {
    parsed = meta.parseSave(JSON.stringify({ version: meta.SAVE_VERSION, level, bag: [raw], equip: {} }), 0);
  } catch {
    parsed = null;
  }
  if (!parsed) return { index, ok: false, name, fixes: [], reason: RECOVERY_TEXT.broken };
  const notes = parsed.repaired.filter((n) => n.startsWith(BAG_NOTE));
  const item = parsed.save.bag[0];
  if (!item || parsed.quarantined.length > 0) {
    const why = notes.find((n) => QUARANTINE.test(n));
    const reason = why ? fill(RECOVERY_TEXT.cannot, { why: why.slice(BAG_NOTE.length).replace(QUARANTINE, '') }) : RECOVERY_TEXT.broken;
    return { index, ok: false, name, fixes: [], reason };
  }
  const view = meta.itemView(item, parsed.save);
  return { index, ok: true, name: view.name, quality: item.quality, item, fixes: notes.map((n) => n.slice(BAG_NOTE.length)) };
}

export function listRecovery(save: SaveData): RecoveryEntry[] {
  return (save.recovery ?? []).map((raw, i) => inspectRecovery(raw, i, save.level));
}

/** 되살릴 수 있는가(자리·검사). 되살리지는 않는다 */
export function canRestore(save: SaveData, index: number): Result {
  const list = save.recovery ?? [];
  if (index < 0 || index >= list.length) return { ok: false, reason: RECOVERY_TEXT.gone };
  const entry = inspectRecovery(list[index], index, save.level);
  if (!entry.ok) return { ok: false, reason: entry.reason ?? RECOVERY_TEXT.broken };
  if (save.bag.length >= ECONOMY.bag) return { ok: false, reason: fill(RECOVERY_TEXT.bagFull, { n: save.bag.length, max: ECONOMY.bag }) };
  return { ok: true };
}

/** 검사를 다시 하고, 가방에 자리가 있으면 새 번호를 매겨 넣고 복구 칸에서 뺀다 */
export function restoreRecovery(save: SaveData, index: number): Result & { uid?: string } {
  const check = canRestore(save, index);
  if (!check.ok) return check;
  const list = save.recovery ?? [];
  const entry = inspectRecovery(list[index], index, save.level);
  const item = entry.item as ItemInstance;
  item.uid = meta.nextUid(save);
  item.isNew = true;
  delete item.locked;
  save.bag.push(item);
  meta.noteItem(save, item);
  list.splice(index, 1);
  if (list.length === 0) delete save.recovery;
  const message = entry.fixes.length > 0 ? fill(RECOVERY_TEXT.restoredFixed, { name: entry.name, n: entry.fixes.length }) : fill(RECOVERY_TEXT.restored, { name: entry.name });
  return { ok: true, message, uid: item.uid };
}

/** 복구 칸에서 하나를 지운다(되돌릴 수 없다) */
export function discardRecovery(save: SaveData, index: number): Result {
  const list = save.recovery ?? [];
  if (index < 0 || index >= list.length) return { ok: false, reason: RECOVERY_TEXT.gone };
  const name = rawName(list[index]);
  list.splice(index, 1);
  if (list.length === 0) delete save.recovery;
  return { ok: true, message: fill(RECOVERY_TEXT.discarded, { name }) };
}
