// 앱과 화면 사이의 계약. ui는 이 파일의 형태만 알고, 구현은 app/store.ts가 한다.
import type { ReadonlySignal, Signal } from '@preact/signals';
import type {
  AllySetup,
  ArenaDef,
  CardDef,
  EquipSlot,
  ItemInstance,
  LabFlags,
  Look,
  Quality,
  RunRecord,
  SaveData,
  School,
  Settings,
  StatId,
  WeaponClass,
  World,
} from '@/core/contracts';

export type ScreenId = 'boot' | 'title' | 'create' | 'lobby' | 'loading' | 'run' | 'result';
export type PanelId =
  | 'inventory'
  | 'character'
  | 'stash'
  | 'altar' // 룬 조립·소켓·합성
  | 'merchant'
  | 'portal'
  | 'training'
  | 'codex'
  | 'records'
  | 'achievements'
  | 'settings'
  | 'lab'
  | 'help'
  | 'pause';

export type Result = { ok: true; message?: string } | { ok: false; reason: string };

export interface TooltipLine { kind: 'name' | 'base' | 'stat' | 'affix' | 'implicit' | 'ultimate' | 'trigger' | 'set' | 'req' | 'level' | 'socket' | 'flavor' | 'price'; text: string; color?: string; ok?: boolean; sub?: string }
export interface ItemView { name: string; quality: Quality; baseName: string; slotName: string; lines: TooltipLine[]; canUse: boolean; whyNot?: string; sell: number; ultimateName?: string; ultimateOpen?: boolean; levelPct?: number; maxLevel?: number }
export interface StatDelta { stat: StatId | 'dps' | 'life' | 'armorPct'; label: string; before: number; after: number; fmt: 'num' | 'pct' }
export interface SheetRow { group: string; label: string; value: string; tip?: string }

export interface PortalView { portal: 0 | 1 | 2; arenas: { id: string; locked: boolean; best: number; rankMax: 0 | 1 | 2; level: number; featured: boolean; startWaves: number[] }[]; refreshIn: number }
export interface QueueView { portal: 0 | 1 | 2; arenas: string[]; left: number; members: { name: string; look: Look; weapon: string; level: number; vote: string | null; line?: string; me?: boolean }[]; myVote: string | null; rank: 0 | 1 | 2; startWave: number; startWaves: number[]; locked: boolean; outcome: string | null }
export interface TrainingView { active: boolean; dummy: number; weapon: string | null; level: number; cap: number; xpPct: number; perHour: number; gained: number; capped: boolean }
export interface RunSummary { record: RunRecord; levelBefore: number; levelAfter: number; weaponBefore: number; weaponAfter: number; ultimateOpened: string | null; items: ItemInstance[]; gold: number; runes: Record<string, number>; gems: Record<string, number>; bestBefore: number; isBest: boolean; achievements: string[]; damageByTag: { tag: string; pct: number }[]; tip: string }
export interface Toast { id: number; kind: 'info' | 'good' | 'bad' | 'loot' | 'level' | 'achievement'; text: string; icon?: string; quality?: Quality }
export interface TutorialView { id: string; text: string; keys?: string[]; target?: string; done: boolean }
export interface LobbyPrompt { kind: PanelId | 'statue' | 'npc'; label: string; key: string; npc?: string; line?: string }

export interface AppStore {
  screen: Signal<ScreenId>;
  panel: Signal<PanelId | null>;
  save: Signal<SaveData | null>;
  /** 저장이 제자리에서 바뀔 때마다 1 증가. 화면은 이 값을 읽어 다시 그린다 */
  rev: Signal<number>;
  hasSave: Signal<boolean>;
  settings: Signal<Settings>;
  toasts: Signal<Toast[]>;
  tutorial: Signal<TutorialView | null>;
  prompt: Signal<LobbyPrompt | null>;
  portals: Signal<PortalView[]>;
  queue: Signal<QueueView | null>;
  training: Signal<TrainingView | null>;
  /** 진행 중인 판. 매 프레임 값이 바뀌므로 hudTick을 구독한다(10Hz) */
  world: Signal<World | null>;
  hudTick: Signal<number>;
  party: Signal<AllySetup[]>;
  summary: Signal<RunSummary | null>;
  loading: Signal<{ arena: string; tip: string; progress: number } | null>;
  device: Signal<'kbm' | 'pad' | 'touch'>;
  confirm: Signal<{ text: string; yes: string; no: string; onYes: () => void } | null>;
  fps: Signal<number>;
  banner: ReadonlySignal<{ id: number; title: string; sub?: string; tone: 'wave' | 'boss' | 'clear' | 'loot' | 'level' | 'school' } | null>;
}

export interface AppActions {
  // 흐름
  /** weapon: 만들기 화면에서 고른 첫 무기 유형. 없으면 시작 꾸러미 그대로 */
  newGame(name: string, look: Look, weapon?: WeaponClass): void;
  continueGame(): void;
  toTitle(): void;
  openPanel(panel: PanelId | null): void;
  // 포탈과 판
  joinQueue(portal: 0 | 1 | 2): void;
  leaveQueue(): void;
  vote(arena: string): void;
  setRank(rank: 0 | 1 | 2): void;
  setStartWave(wave: number): void;
  goNow(): void;
  chooseCard(index: number): void;
  rerollCards(): void;
  skipCards(): void;
  continueRun(): void;
  withdraw(): void;
  revive(): void;
  /** 결제가 없는 부활 희망 기록 */
  wantRevive(): void;
  giveUp(): void;
  quitRun(): void;
  closeResult(again: boolean): void;
  rateRun(stars: number): void;
  // 장비
  equip(uid: string, slot?: EquipSlot): Result;
  unequip(slot: EquipSlot): Result;
  swapSet(): void;
  allocate(stat: 'strength' | 'dexterity' | 'vitality' | 'spirit', amount: number): Result;
  respec(): Result;
  sell(uid: string): Result;
  sellJunk(): Result;
  toggleLock(uid: string): void;
  toStash(uid: string): Result;
  fromStash(uid: string): Result;
  seen(uid: string): void;
  usePotionSlot(slot: number, potion: string | null): Result;
  buyPotion(id: string, count: number): Result;
  // 룬 제단
  socket(uid: string, gemOrRune: string): Result;
  unsocket(uid: string): Result;
  punchSocket(uid: string): Result;
  combineRunes(rune: string): Result;
  combineGems(gem: string): Result;
  craftRuneword(uid: string, runeword: string): Result;
  // 훈련
  startTraining(dummy: number): void;
  stopTraining(): void;
  // 설정·저장
  setSettings(patch: Partial<Settings>): void;
  setLab(patch: Partial<LabFlags>): void;
  labGrant(kind: 'level' | 'gold' | 'runes' | 'gems' | 'unique' | 'set' | 'maxWeapon' | 'allArenas', arg?: string): void;
  exportSave(): string;
  importSave(text: string): Result;
  /** 복구 칸(save.recovery)의 index번째를 다시 검사하고 가방에 자리가 있으면 되살린다. 로비·제목 화면에서만 */
  restoreRecovery?(index: number): Result;
  /** 복구 칸에서 하나를 버린다(되돌릴 수 없다) */
  discardRecovery?(index: number): Result;
  resetSave(): void;
  exportLog(): string;
  dismissToast(id: number): void;
  tutorialNext(): void;
  skipTutorial(): void;
  say(text: string, kind?: Toast['kind']): void;
  confirm(text: string, onYes: () => void, yes?: string, no?: string): void;
}

/** app이 다시 내보내는 순수 조회 */
export interface AppQueries {
  itemView(item: ItemInstance): ItemView;
  compare(item: ItemInstance): StatDelta[];
  sheet(set: 0 | 1): SheetRow[];
  arena(id: string): ArenaDef;
  card(id: string): CardDef;
  cardText(id: string, rank: number): string;
  ultimateText(id: string): { name: string; desc: string; cooldown: number; mana: number };
  schoolProgress(world: World): { school: School; count: number; next: 2 | 4 | 6 | null }[];
  /** blocked: 이 무기로는 만들 수 없는 까닭(베이스·소켓 수·박힌 순서). 있으면 화면은 모자란 룬 대신 이것만 보인다 */
  runewordsFor(item: ItemInstance): { id: string; name: string; ready: boolean; missing: string[]; blocked?: string }[];
  /** 복구 칸의 장비 원본을 저장 읽기와 같은 규칙으로 검사한 것. ok면 item이 되살릴 모습, fixes는 되살리면 고쳐지는 곳, 아니면 reason */
  recovery?(): { index: number; ok: boolean; name: string; quality?: Quality; item?: ItemInstance; fixes: string[]; reason?: string }[];
  /** 그림을 dataURL로. 정수 배율 */
  icon(id: string, scale?: number): string;
  itemIcon(item: ItemInstance, scale?: number): string;
  portrait(look: Look, scale?: number): string;
}
