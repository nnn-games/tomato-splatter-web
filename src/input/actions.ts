// 행동 목록, 기본 키, 키 이름, 충돌 검사와 재설정(DOM 없음).

/** play: 전투 중 조작 · card: 카드 선택 중 · system: 언제나 · ui: 패널 안 이동(재설정 대상 아님) */
export type ActionGroup = 'play' | 'card' | 'system' | 'ui';

interface ActionSpec {
  group: ActionGroup;
  label: string;
  /** KeyboardEvent.code 또는 Mouse0~4. 빈 문자열이면 지정 안 함 */
  key: string;
  /** 다른 행동이 쓰지 않을 때만 함께 동작하는 보조 키 */
  alt?: string;
  section: string;
}

const SPECS = {
  up: { group: 'play', label: '위로 이동', key: 'KeyW', alt: 'ArrowUp', section: '이동' },
  down: { group: 'play', label: '아래로 이동', key: 'KeyS', alt: 'ArrowDown', section: '이동' },
  left: { group: 'play', label: '왼쪽 이동', key: 'KeyA', alt: 'ArrowLeft', section: '이동' },
  right: { group: 'play', label: '오른쪽 이동', key: 'KeyD', alt: 'ArrowRight', section: '이동' },
  basic: { group: 'play', label: '기본 공격', key: 'Mouse0', section: '전투' },
  heavy: { group: 'play', label: '강공격', key: 'Mouse2', section: '전투' },
  whirl: { group: 'play', label: '휠윈드', key: 'KeyQ', section: '전투' },
  evade: { group: 'play', label: '구르기', key: 'Space', section: '전투' },
  skill: { group: 'play', label: '전장 기술', key: 'KeyE', section: '전투' },
  ultimate: { group: 'play', label: '궁극', key: 'KeyR', section: '전투' },
  swap: { group: 'play', label: '무기 교체', key: 'KeyX', section: '전투' },
  potion1: { group: 'play', label: '물약 1', key: 'Digit1', section: '물약' },
  potion2: { group: 'play', label: '물약 2', key: 'Digit2', section: '물약' },
  potion3: { group: 'play', label: '물약 3', key: 'Digit3', section: '물약' },
  potion4: { group: 'play', label: '물약 4', key: 'Digit4', section: '물약' },
  interact: { group: 'play', label: '상호작용', key: 'KeyF', section: '기타' },
  card1: { group: 'card', label: '카드 1 선택', key: 'Digit1', alt: 'Numpad1', section: '카드' },
  card2: { group: 'card', label: '카드 2 선택', key: 'Digit2', alt: 'Numpad2', section: '카드' },
  card3: { group: 'card', label: '카드 3 선택', key: 'Digit3', alt: 'Numpad3', section: '카드' },
  pause: { group: 'system', label: '일시정지', key: 'Escape', section: '기타' },
  inventory: { group: 'system', label: '가방', key: 'KeyI', section: '기타' },
  character: { group: 'system', label: '캐릭터', key: 'KeyC', section: '기타' },
  codex: { group: 'system', label: '도감', key: 'KeyM', section: '기타' },
  map: { group: 'system', label: '지도', key: 'Tab', section: '기타' },
  uiUp: { group: 'ui', label: '위', key: '', section: '' },
  uiDown: { group: 'ui', label: '아래', key: '', section: '' },
  uiLeft: { group: 'ui', label: '왼쪽', key: '', section: '' },
  uiRight: { group: 'ui', label: '오른쪽', key: '', section: '' },
  uiConfirm: { group: 'ui', label: '확인', key: '', section: '' },
  uiCancel: { group: 'ui', label: '취소', key: '', section: '' },
  uiPrev: { group: 'ui', label: '이전 탭', key: '', section: '' },
  uiNext: { group: 'ui', label: '다음 탭', key: '', section: '' },
  uiAlt: { group: 'ui', label: '보조 1', key: '', section: '' },
  uiAlt2: { group: 'ui', label: '보조 2', key: '', section: '' },
} as const satisfies Record<string, ActionSpec>;

export type ActionId = keyof typeof SPECS;
export type KeyMap = Record<string, string>;

const spec = (id: ActionId): ActionSpec => SPECS[id];
export const ACTION_IDS = Object.keys(SPECS) as ActionId[];
/** 설정 화면에서 바꿀 수 있는 행동. 순서가 곧 표시 순서다 */
export const BINDABLE: readonly ActionId[] = ACTION_IDS.filter((id) => spec(id).group !== 'ui');
export const MOVE_ACTIONS: readonly ActionId[] = ['up', 'down', 'left', 'right'];

export const isAction = (id: string): id is ActionId => Object.prototype.hasOwnProperty.call(SPECS, id);
export const actionGroup = (id: ActionId): ActionGroup => spec(id).group;
export const actionLabel = (id: ActionId): string => spec(id).label;
export const actionSection = (id: ActionId): string => spec(id).section;

export function defaultKeys(): KeyMap {
  const out: KeyMap = {};
  for (const id of BINDABLE) out[id] = spec(id).key;
  return out;
}

/** 저장된 값이 없으면 기본 키. 빈 문자열은 "지정 안 함"이라는 뜻이라 그대로 둔다. */
export function keyOf(keys: KeyMap, id: ActionId): string {
  const v = keys[id];
  return typeof v === 'string' && (v === '' || isBindable(v)) ? v : spec(id).key;
}

/** 모르는 행동·쓸 수 없는 키를 지우고 빠진 행동을 기본값으로 채운다. */
export function sanitizeKeys(keys: unknown): KeyMap {
  const src = (keys && typeof keys === 'object' ? keys : {}) as KeyMap;
  const out: KeyMap = {};
  for (const id of BINDABLE) out[id] = keyOf(src, id);
  return out;
}

/* ── 키 ── */

// 브라우저·운영체제가 먼저 가져가거나 조합키로 쓰여 게임 키로 쓸 수 없는 코드.
const RESERVED = /^(F([1-9]|1[0-9]|2[0-4])|(Meta|OS|Control|Alt)(Left|Right)|ContextMenu|PrintScreen|Pause|ScrollLock|NumLock|CapsLock|Power|Sleep|WakeUp|Browser\w+|Lang\d|HangulMode|Hanja|Unidentified)$/;
export const isBindable = (code: string): boolean => /^[A-Za-z][A-Za-z0-9]*$/.test(code) && !RESERVED.test(code);

const KEY_NAMES: Record<string, string> = {
  Mouse0: '왼쪽 클릭', Mouse1: '휠 클릭', Mouse2: '오른쪽 클릭', Mouse3: '마우스 뒤로', Mouse4: '마우스 앞으로',
  Space: '스페이스', Escape: 'Esc', Tab: '탭', Enter: '엔터', NumpadEnter: '숫자패드 엔터', Backspace: '백스페이스',
  ShiftLeft: '왼쪽 시프트', ShiftRight: '오른쪽 시프트',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Insert: '삽입', Delete: '삭제', Home: '홈', End: '엔드', PageUp: '페이지 위', PageDown: '페이지 아래',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', IntlBackslash: '\\', Semicolon: ';',
  Quote: "'", Backquote: '`', Comma: ',', Period: '.', Slash: '/',
  NumpadAdd: '숫자패드 +', NumpadSubtract: '숫자패드 -', NumpadMultiply: '숫자패드 *', NumpadDivide: '숫자패드 /', NumpadDecimal: '숫자패드 .',
};
/** 화면에 보일 키 이름. */
export function keyLabel(code: string): string {
  if (!code) return '없음';
  const named = KEY_NAMES[code];
  if (named) return named;
  let m = /^Key([A-Z])$/.exec(code);
  if (m) return m[1];
  m = /^Digit(\d)$/.exec(code);
  if (m) return m[1];
  m = /^Numpad(\d)$/.exec(code);
  if (m) return `숫자패드 ${m[1]}`;
  return code;
}

const SHORT_NAMES: Record<string, string> = {
  Mouse0: '좌클릭', Mouse1: '휠', Mouse2: '우클릭', Mouse3: '뒤로', Mouse4: '앞으로',
  ShiftLeft: '시프트', ShiftRight: '시프트', NumpadEnter: '엔터', PageUp: '페이지↑', PageDown: '페이지↓',
};
/** 좁은 자리(버튼 모서리)용 짧은 이름. */
export function keyShort(code: string): string {
  return SHORT_NAMES[code] ?? keyLabel(code).replace('숫자패드 ', '패드');
}

/* ── 충돌과 재설정 ── */

/** 같은 키를 함께 쓰면 안 되는 묶음인지. 물약과 카드 선택은 같은 숫자 키를 나눠 쓴다. */
export function groupsClash(a: ActionGroup, b: ActionGroup): boolean {
  if (a === 'ui' || b === 'ui') return false;
  return a === b || a === 'system' || b === 'system';
}

export interface KeyConflict { code: string; actions: ActionId[] }

export function findConflicts(keys: KeyMap): KeyConflict[] {
  const byCode = new Map<string, ActionId[]>();
  for (const id of BINDABLE) {
    const code = keyOf(keys, id);
    if (code) byCode.set(code, [...(byCode.get(code) ?? []), id]);
  }
  const out: KeyConflict[] = [];
  for (const [code, ids] of byCode) {
    const bad = ids.filter((a) => ids.some((b) => a !== b && groupsClash(actionGroup(a), actionGroup(b))));
    if (bad.length > 1) out.push({ code, actions: bad });
  }
  return out;
}

export function conflictsWith(keys: KeyMap, action: ActionId, code: string): ActionId[] {
  if (!code) return [];
  return BINDABLE.filter((id) => id !== action && keyOf(keys, id) === code && groupsClash(actionGroup(id), actionGroup(action)));
}

export type RebindPolicy =
  | 'reject' // 겹치면 바꾸지 않는다
  | 'swap' // 겹친 행동과 키를 맞바꾼다
  | 'steal'; // 겹친 행동의 키를 비운다
/** 바꾸기 때문에 다른 행동이 옮겨 가거나 비워진 것. code가 빈 문자열이면 비워졌다. */
export interface DisplacedKey { action: ActionId; code: string }
export type RebindResult =
  | {
      ok: true;
      keys: KeyMap;
      changed: ActionId[];
      /** 바꾼 행동과, 함께 옮겨 가거나 비워진 행동을 모두 적는다. 예: "구르기: W (위로 이동 → 스페이스)" */
      message: string;
      /** 겹쳐서 키가 바뀐 다른 행동들 */
      displaced: DisplacedKey[];
      /** 이동·공격처럼 중요한 행동이 옮겨 가거나 비워지면, 적용 전에 물을 문장. 없으면 묻지 않아도 된다 */
      confirm?: string;
    }
  | { ok: false; reason: string; conflicts: ActionId[] };

/** 다른 키로 옮겨 가거나 비워질 때 먼저 물어야 하는 행동. */
export const ESSENTIAL_ACTIONS: readonly ActionId[] = ['up', 'down', 'left', 'right', 'basic', 'heavy', 'evade', 'pause'];

/** 새 키 표를 돌려준다. 원본은 바꾸지 않는다. */
export function rebind(keys: KeyMap, action: ActionId, code: string, policy: RebindPolicy = 'swap'): RebindResult {
  if (!BINDABLE.includes(action)) return { ok: false, reason: '바꿀 수 없는 조작입니다.', conflicts: [] };
  if (code !== '' && !isBindable(code)) return { ok: false, reason: '이 키는 쓸 수 없습니다.', conflicts: [] };
  if (code === 'Escape' && action !== 'pause') return { ok: false, reason: 'Esc는 일시정지 전용입니다.', conflicts: [] };
  const next = sanitizeKeys(keys);
  const clash = conflictsWith(next, action, code);
  if (clash.length > 0 && policy === 'reject') {
    return { ok: false, reason: `이미 ${clash.map(actionLabel).join(', ')}에 쓰는 키입니다.`, conflicts: clash };
  }
  const before = next[action];
  next[action] = code;
  for (const id of clash) next[id] = '';
  if (policy === 'swap' && clash.length === 1 && before !== code) {
    const other = clash[0];
    // 되돌려준 키가 또 겹치거나 Esc면 비워 둔다.
    if (before !== 'Escape' && conflictsWith(next, other, before).length === 0) next[other] = before;
  }
  const displaced: DisplacedKey[] = clash.map((id) => ({ action: id, code: next[id] }));
  const notes = displaced.map((d) => (d.code ? `${actionLabel(d.action)} → ${keyLabel(d.code)}` : `${actionLabel(d.action)} 비움`));
  const head = code ? `${actionLabel(action)}: ${keyLabel(code)}` : `${actionLabel(action)} 키를 비웠습니다.`;
  const message = notes.length ? `${head} (${notes.join(', ')})` : head;
  const risky = displaced.filter((d) => ESSENTIAL_ACTIONS.includes(d.action));
  const confirm = risky.length
    ? `${keyLabel(code)} 키를 이미 ${risky.map((d) => actionLabel(d.action)).join(', ')}에 씁니다. 바꾸면 ${risky
        .map((d) => (d.code ? `${actionLabel(d.action)} → ${keyLabel(d.code)}` : `${actionLabel(d.action)} 키 없음`))
        .join(', ')}. 바꿀까요?`
    : undefined;
  return { ok: true, keys: next, changed: [action, ...clash], message, displaced, ...(confirm ? { confirm } : {}) };
}

export function resetKey(keys: KeyMap, action: ActionId): RebindResult {
  return rebind(keys, action, spec(action).key, 'swap');
}

/* ── 조회 표 ── */

/** 코드 → 행동 목록. 보조 키는 다른 행동이 가져가지 않았을 때만 붙는다. */
export function buildKeyTable(keys: KeyMap): Map<string, ActionId[]> {
  const table = new Map<string, ActionId[]>();
  const put = (code: string, id: ActionId): void => {
    const list = table.get(code);
    if (list) list.push(id);
    else table.set(code, [id]);
  };
  for (const id of BINDABLE) {
    const code = keyOf(keys, id);
    if (code) put(code, id);
  }
  for (const id of BINDABLE) {
    const alt = spec(id).alt;
    if (alt && !(table.get(alt) ?? []).some((o) => o === id || groupsClash(actionGroup(o), actionGroup(id)))) put(alt, id);
  }
  return table;
}

/** 설정 객체가 제자리에서 바뀌어도 알아채도록 값으로 비교해 다시 만든다. */
export class KeyTable {
  private snapshot: (string | undefined)[] | null = null;
  private table = new Map<string, ActionId[]>();
  get(keys: KeyMap): Map<string, ActionId[]> {
    let same = this.snapshot !== null;
    for (let i = 0; same && i < BINDABLE.length; i++) same = keys[BINDABLE[i]] === this.snapshot![i];
    if (!same) {
      this.snapshot = BINDABLE.map((id) => keys[id]);
      this.table = buildKeyTable(keys);
    }
    return this.table;
  }
}

export interface ActionRow { id: ActionId; label: string; section: string; code: string; key: string; conflict: boolean }
/** 설정 화면 표. */
export function actionRows(keys: KeyMap): ActionRow[] {
  const bad = new Set(findConflicts(keys).flatMap((c) => c.actions));
  return BINDABLE.map((id) => {
    const code = keyOf(keys, id);
    return { id, label: actionLabel(id), section: actionSection(id), code, key: keyLabel(code), conflict: bad.has(id) };
  });
}
