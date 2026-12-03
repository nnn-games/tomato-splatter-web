// 게임 본체: 화면 상태 기계, 매 프레임의 갱신과 그리기, 화면이 부르는 모든 동작, 저장의 때.
import type { Art, PreloadJob } from '@/art';
import type { GameAudio } from '@/audio';
import type { EquipSlot, LabFlags, Look, PlayerInput, Rng, SaveData, Settings, WeaponClass } from '@/core/contracts';
import { clamp } from '@/core/util';
import { ACHIEVEMENTS, ACTIONS, ECONOMY, FIRST_RUN, DB, getArena, LABELS, LAB_ITEMS, LAB_TEXT, LOBBY, START_WAVE, TRAINING, TRAINING_TEXT, WEAPON_CLASS_DEFS, type NpcCondition } from '@/data';
import { heroTouchState, withoutEdges, type ActionId, type InputApi, type PotionSlotState } from '@/input';
import * as meta from '@/meta';
import type { Renderer } from '@/render/renderer';
import { uiFocus } from '@/ui/hooks';
import type { AppActions, AppQueries, AppStore, PanelId, Result, ScreenId, Toast } from './contract';
import { download, errors, type BotSkill, type DevOptions, type FrameSpike, type TomatoHook, type TomatoSummary } from './devtools';
import { LobbyScene, npcConditions, type LobbyHooks, type Trip } from './lobby';
import { createLoop, Lerper, Stepper, type Loop } from './loop';
import type { Persist } from './persist';
import { installArtPool, type ArtPool } from './artPool';
import { AwakeClock } from './awake';
import { discardRecovery, listRecovery, RECOVERY_TEXT, restoreRecovery } from './recovery';
import { loadKeys, newRng, pickTip, PRIORITY, RunPrep, runLoadList, RunSession, runSeed } from './run';
import { lobbySound, RunSounds } from './soundMap';
import { fill, type StoreHandle } from './store';
import { stressFill, type StressConfig } from './stress';
import { Tutorial } from './tutorial';

export interface GameDeps {
  art: Art;
  audio: GameAudio;
  input: InputApi;
  renderer: Renderer;
  persist: Persist;
  options: DevOptions;
  handle: StoreHandle;
  queries: AppQueries;
  fatal(err: unknown): void;
}

/** 판 안에서 열 수 있는 창. 나머지는 로비의 시설이다 */
const RUN_PANELS: ReadonlySet<PanelId> = new Set<PanelId>(['inventory', 'character', 'codex', 'records', 'achievements', 'settings', 'lab', 'help', 'pause']);
const TITLE_PANELS: ReadonlySet<PanelId> = new Set<PanelId>(['settings', 'help', 'lab']);
const VISITS = 'app.visits';
/** 이보다 많은 무기 그림을 들고 있으면 오래된 것부터 버린다 */
const ART_BUDGET = 220_000_000;
const MIN_LOADING = 1.1;
const LIVE_LAB = new Set<keyof LabFlags>([...LAB_ITEMS.filter((i) => i.live).map((i) => i.id), 'inputLag', 'dirAim']);

const ok = (): Result => ({ ok: true });
const no = (reason: string): Result => ({ ok: false, reason });

interface LoadingJob { job: PreloadJob; t: number; done(): void; /** 로딩 화면 대신 시작 화면을 보인다 */ quiet: boolean; arena: string; tip: string }
interface Notice { text: string; yes: string; no: string; onYes: () => void }
/** 이보다 오래 걸린 판 프레임을 기록한다(ms) */
const SPIKE_MS = 40;
const BROKEN_FILE = 'tomato-splatter-broken-save.txt';
const BROKEN_TEXT = {
  unreadable: '저장을 읽을 수 없습니다.',
  kept: '원본은 따로 보관해 두었습니다.',
  notKept: '원본을 따로 보관하지 못했습니다. 먼저 내보내 두세요.',
  exportAsk: '원본을 내보내 둘까요?',
  export: '원본 내보내기',
  exported: '원본 저장을 내려받고 복사했습니다.',
  copied: '원본 저장을 복사했습니다.',
  overwriteAsk: '읽지 못한 저장이 있습니다. 새로 시작하면 그 자리에 새 저장을 씁니다.',
} as const;

export class Game {
  readonly actions: AppActions;
  readonly store: AppStore;
  readonly loop: Loop;
  auto: BotSkill | null;
  /** 봇이 고르기와 메뉴도 맡는다 */
  autoMenus = true;
  fast: number;
  /** 시험용 부하(적·투사체 수를 채워 둔다). null이면 끔 */
  stress: StressConfig | null = null;
  /** 오래 걸린 프레임 기록(시험 창구). 시뮬레이션·그리기·나머지와 새로 만든 캔버스 수 */
  readonly spikes: FrameSpike[] = [];
  /** 오래 걸린 그림 만들기(시험 창구가 켤 때만 잰다) */
  private artSlow: { id: string; ms: number; screen: string; phase: string }[] | null = null;

  private readonly handle: StoreHandle;
  private readonly rng: Rng = newRng('game');
  private readonly stepper = new Stepper();
  private readonly lerper = new Lerper();
  private readonly sounds: RunSounds;
  private readonly tutorial: Tutorial;
  private lobby: LobbyScene | null = null;
  private run: RunSession | null = null;
  private trip: Trip | null = null;
  private loading: LoadingJob | null = null;
  private lobbyJob: PreloadJob | null = null;
  /** 그림 작업자(없으면 본 스레드가 만든다)와 다음 판 미리 만들기 */
  private pool: ArtPool | null = null;
  private readonly prep: RunPrep;
  private pendingAsk: { open: NonNullable<AppStore['confirm']['value']>; answered: boolean; no: () => void } | null = null;
  private notices: Notice[] = [];
  private knownAchievements = new Set<string>();
  private hudLeft = 0;
  private secondLeft = 0;
  private slowLeft = 0;
  private touchLeft = 0;
  private autoT = 0;
  private wantRevived = false;
  private potionIcons = new Map<string, string>();
  private muffled = false;
  private touchMode = '-';
  /** 두 칸 모두 읽지 못한 저장의 원문. 새로 시작하기 전에 되묻는다 */
  private broken: { raw: string; kept: boolean; told: boolean } | null = null;
  /** 컴퓨터가 잠든 시간을 가려 훈련을 꺼 둔 규칙으로 센다(B19) */
  private readonly awake = new AwakeClock();

  constructor(private readonly d: GameDeps) {
    this.handle = d.handle;
    this.store = d.handle.store;
    this.auto = d.options.auto;
    this.fast = d.options.fast;
    this.sounds = new RunSounds(d.audio);
    this.prep = new RunPrep(d.art, () => this.store.save.value);
    this.tutorial = new Tutorial({
      save: () => this.store.save.value,
      settings: () => this.settings,
      lab: () => this.lab,
      touch: () => this.store.device.value === 'touch',
      show: (v) => {
        this.store.tutorial.value = v;
      },
      changed: () => d.persist.schedule(2),
    });
    d.persist.setSource(() => this.store.save.value);
    this.actions = this.makeActions();
    this.loop = createLoop({
      frame: (dt) => this.frame(dt),
      hidden: () => this.hidden(),
      shown: () => {
        this.stepper.reset();
        // 돌아오자마자 훈련을 정산해 보인다
        this.secondLeft = 0;
      },
      error: (err) => d.fatal(err),
      fps: (v) => {
        if (this.store.fps.value !== v) this.store.fps.value = v;
      },
    });
    d.input.onAction((a) => this.onAction(a));
    d.input.onDevice((dev) => {
      this.store.device.value = dev;
    });
    this.store.device.value = d.input.device;
    document.addEventListener('fullscreenchange', () => {
      const on = document.fullscreenElement !== null;
      if (this.settings.fullscreen !== on) this.applySettings({ fullscreen: on });
    });
    window.addEventListener('pagehide', () => void d.persist.flush(this.store.save.value !== null));
    // 맥박: 탭을 가려도 타이머는 (늦게라도) 돈다. 맥박이 오래 끊기면 잠든 것이다. 얼리기(freeze)는 잠이 아니다
    const beat = (): void => this.awake.beat(Date.now());
    if (typeof window.setInterval === 'function') window.setInterval(beat, 1000);
    document.addEventListener('visibilitychange', beat);
    document.addEventListener('freeze', () => this.awake.freeze());
    document.addEventListener('resume', beat);
  }

  /* ───────────────────────── 1. 짧은 접근 ───────────────────────── */

  private get settings(): Settings {
    return this.store.settings.value;
  }
  private get lab(): LabFlags {
    return meta.activeLab(this.settings);
  }
  private get save(): SaveData {
    const s = this.store.save.value;
    if (!s) throw new Error('저장이 없습니다');
    return s;
  }
  private get screen(): ScreenId {
    return this.store.screen.value;
  }
  private setScreen(next: ScreenId): void {
    if (this.store.screen.value === next) return;
    this.store.screen.value = next;
    this.autoT = 0;
  }
  private sfx(id: string, volume = 1): void {
    this.d.audio.sfx(id, { volume });
  }
  private runsPlayed(): number {
    return meta.counter(this.save, 'runs');
  }
  /** 되면 저장을 예약하고, 안 되면 소리로 알린다. 까닭은 부른 화면이 보인다 */
  private done(r: Result, sound?: string, saveIn = 1): Result {
    if (!r.ok) {
      this.sfx('ui.error');
      return r;
    }
    if (sound) this.sfx(sound);
    this.handle.bump();
    this.d.persist.schedule(saveIn);
    return r;
  }

  /* ───────────────────────── 2. 시작 ───────────────────────── */

  /** 저장을 읽고 첫 화면을 준비한다 */
  boot(): void {
    const { persist } = this.d;
    const loaded = persist.load();
    if (loaded?.save) {
      this.adopt(loaded.save);
      // 옛 형식을 옮긴 것(B41)과 망가진 곳을 고친 것은 서로 다른 안내다. 둘 다면 둘 다 알린다
      if (loaded.migrated) this.handle.toast(RECOVERY_TEXT.migrated, 'info');
      if (loaded.fellBack) this.handle.toast(LABELS.error.loadBackup, 'bad');
      else if (loaded.repaired.length > 0) this.handle.toast(fill(LABELS.settings.repaired, { n: loaded.repaired.length }), 'info');
      if ((loaded.quarantined ?? 0) > 0) this.handle.toast(fill(RECOVERY_TEXT.quarantined, { n: loaded.quarantined ?? 0 }), 'bad');
      // 옮기거나 고친 모습을 바로 써 두어 다음 실행에서 같은 안내가 되풀이되지 않게 한다
      if (loaded.migrated || loaded.repaired.length > 0) persist.schedule(1);
    } else {
      // 저장이 있었는데 읽지 못했으면 첫 실행처럼 조용히 넘어가지 않는다. 제목 화면에서 알린다.
      if (loaded?.unreadable) this.broken = { raw: loaded.raw, kept: loaded.kept, told: false };
      if (this.d.options.lab) this.applySettings({ lab: true });
    }
    if (!persist.available) this.handle.toast(`${LABELS.error.save} 이 창을 닫으면 진행이 사라집니다.`, 'bad');
    this.applyAudio();
    this.setScreen('boot');
    this.beginLoading(this.d.art.preload(this.d.art.sets.boot()), true, '', () => this.enterTitle());
    this.loop.start();
  }
  private adopt(save: SaveData): void {
    if (this.d.options.lab) save.settings.lab = true;
    this.handle.setSave(save);
    this.knownAchievements = new Set(meta.checkAchievements(save).map((a) => a.id));
    this.applyAudio();
    this.d.input.refresh();
  }
  private applyAudio(): void {
    const s = this.settings;
    this.d.audio.setVolumes(s.master, s.music, s.sfx);
  }
  private beginLoading(job: PreloadJob, quiet: boolean, arena: string, done: () => void): void {
    const tip = quiet ? '' : pickTip(this.rng, 'load', this.store.save.value?.level ?? 1);
    this.loading = { job, t: 0, done, quiet, arena, tip };
    this.store.loading.value = quiet ? null : { arena, tip, progress: 0 };
  }
  private stepLoading(dt: number): void {
    const l = this.loading;
    if (!l) return;
    l.t += dt;
    // 작업자가 있으면 본 스레드는 받기만 하므로 4ms면 된다. 없으면 직접 만든다
    const finished = l.job.step(() => performance.now(), this.d.art.remote ? 4 : this.auto ? 40 : 14);
    if (!l.quiet) this.store.loading.value = { arena: l.arena, tip: l.tip, progress: finished ? 1 : l.job.progress };
    if (!finished || (!l.quiet && l.t < MIN_LOADING && !this.auto)) return;
    this.loading = null;
    this.store.loading.value = null;
    l.done();
  }
  private enterTitle(): void {
    this.setScreen('title');
    this.store.panel.value = null;
    this.handle.clearBanner();
    this.d.audio.music('title');
    this.d.audio.setIntensity(0.5, 0.5);
    // 그림 작업자는 첫 화면을 그린 뒤에 세운다(첫 화면 그림과 CPU를 다투지 않게)
    if (!this.pool && !this.d.art.remote) this.pool = installArtPool(this.d.art);
    this.lobbyJob ??= this.d.art.preload(this.d.art.sets.lobby(), PRIORITY.lobby);
    if (this.broken && !this.broken.told) {
      this.broken.told = true;
      this.tellBroken();
    }
  }
  /** 읽지 못한 저장을 알리고 원문을 내보낼 길을 준다 */
  private tellBroken(): void {
    const b = this.broken;
    if (!b) return;
    this.sfx('ui.error');
    this.store.confirm.value = {
      text: `${BROKEN_TEXT.unreadable} ${b.kept ? BROKEN_TEXT.kept : BROKEN_TEXT.notKept} ${BROKEN_TEXT.exportAsk}`,
      yes: BROKEN_TEXT.export,
      no: LABELS.common.close,
      onYes: () => this.exportBroken(),
    };
  }
  private exportBroken(): void {
    const b = this.broken;
    if (!b) return;
    const saved = download(BROKEN_FILE, b.raw);
    void navigator.clipboard?.writeText(b.raw).catch(() => undefined);
    this.handle.toast(saved ? BROKEN_TEXT.exported : BROKEN_TEXT.copied, saved ? 'good' : 'info');
  }

  /* ───────────────────────── 3. 로비 ───────────────────────── */

  private enterLobby(): void {
    if (this.lobbyJob && !this.lobbyJob.finished) {
      this.setScreen('boot');
      this.beginLoading(this.lobbyJob, true, '', () => this.enterLobby());
      return;
    }
    const save = this.store.save.value;
    // 기다리는 동안 저장을 지웠으면 제목으로 간다.
    if (!save) {
      this.enterTitle();
      return;
    }
    const now = Date.now();
    this.run = null;
    this.lerper.clear();
    this.store.world.value = null;
    this.store.party.value = [];
    this.store.summary.value = null;
    this.store.queue.value = null;
    this.store.panel.value = null;
    this.d.art.sweep(ART_BUDGET, ['ui/', 'icon/', 'lobby/', 'npc/']);
    meta.resumeTraining(save, now);
    const offline = meta.trainingTick(save, now);
    this.lobby = new LobbyScene(this.lobbyHooks(), runSeed(this.d.options.seed, 101 + this.runsPlayed()));
    this.setScreen('lobby');
    this.d.audio.music('lobby');
    this.d.audio.setIntensity(0.5, 1);
    this.refreshPortals();
    this.refreshTraining();
    save.achievements[VISITS] = (save.achievements[VISITS] ?? 0) + 1;
    this.tutorial.enterLobby(save.achievements[VISITS]);
    this.welcome(offline, now);
    this.handle.bump();
    this.d.persist.schedule(0.1);
  }
  /** 로비에 왔을 때 한 번: 방치 정산, 새참, 넘친 가방, 품삯 */
  private welcome(offline: meta.TrainingGain, now: number): void {
    const save = this.save;
    if (offline.report) {
      const capped = offline.capped ? ` ${fill(TRAINING_TEXT.capped, { cap: this.store.training.value?.cap ?? 0 })}` : '';
      this.notices.push({ text: `${TRAINING_TEXT.title}: ${offline.report}${capped}`, yes: LABELS.common.ok, no: LABELS.common.close, onYes: () => undefined });
    }
    if (offline.ultimateOpened !== undefined) this.tutorial.event('ultimateOpen');
    const daily = meta.claimDaily(save, now, -new Date(now).getTimezoneOffset());
    if (daily) {
      this.sfx('pick.gold');
      if ((save.achievements[VISITS] ?? 0) <= 1) this.handle.toast(`${LABELS.daily.heading} · ${daily.text}`, 'good');
      else this.notices.push({ text: `${LABELS.daily.heading} · ${daily.text}`, yes: LABELS.daily.take, no: LABELS.common.close, onYes: () => undefined });
    }
    const over = meta.bagOverflow(save);
    if (over > 0) this.handle.toast(`${LABELS.leftover.heading}: ${LABELS.leftover.note}`, 'bad');
    if (meta.checkAchievements(save).length > 0) this.handle.toast(LOBBY.npcs.find((n) => n.id === 'steward')?.when[0]?.text ?? LABELS.achievements.heading, 'achievement');
  }
  private lobbyHooks(): LobbyHooks {
    const proxy = { humanProxy: this.d.options.proxy };
    return {
      save: () => this.save,
      build: () => meta.compileSet(this.save, this.save.activeSet) ?? meta.compileSet(this.save, this.save.activeSet === 0 ? 1 : 0),
      shieldOn: () => this.save.equip[this.save.activeSet === 0 ? 'shield1' : 'shield2'] !== undefined,
      labOn: () => this.settings.lab,
      runsPlayed: () => this.runsPlayed(),
      bossBest: (arena, rank) => meta.bossBest(this.save, arena, rank),
      rankOpen: (arena, rank) => meta.maxRank(this.save, arena) >= rank,
      guests: (rng, seconds) => meta.planQueue(rng, this.save, seconds, proxy),
      voteOf: (rng, guest, candidates, heroVote) => meta.companionVote(rng, this.save, guest.def, guest.ally.level, candidates, heroVote),
      outcome: (rng, votes, candidates) => meta.voteOutcome(rng, votes, candidates),
      npcState: () => this.npcState(),
      sfx: (id, x, y, volume) => {
        if (this.lobby) lobbySound(this.d.audio, this.lobby.state.hero, id, x, y, volume);
        else this.sfx(id, volume);
      },
      prompt: (p) => {
        this.store.prompt.value = p;
      },
      queueChanged: (v) => {
        this.store.queue.value = v;
      },
      entered: (portal) => this.joinQueue(portal),
      depart: (trip) => this.depart(trip),
      ask: (text, yes, onNo) => this.ask(text, yes, onNo),
    };
  }
  private npcState(): Record<NpcCondition, boolean> {
    const save = this.save;
    const t = meta.trainingView(save);
    return npcConditions(save, {
      runewordReady: meta.anyRunewordReady(save),
      weaponMaxed: [save.equip.weapon1, save.equip.weapon2].some((w) => w !== undefined && meta.isWeaponMaxed(w)),
      trainingCapped: t.weapon !== null && t.capped,
      rewardReady: meta.checkAchievements(save).length > 0,
    });
  }
  private refreshPortals(): void {
    this.store.portals.value = meta.portalViews(this.save, Date.now(), -new Date().getTimezoneOffset());
  }
  private refreshTraining(): void {
    this.store.training.value = meta.trainingView(this.save);
  }
  private joinQueue(portal: 0 | 1 | 2): void {
    if (this.screen !== 'lobby' || !this.lobby) return;
    const view = this.store.portals.value.find((p) => p.portal === portal);
    if (!view) return;
    if (view.arenas.every((a) => a.locked)) {
      this.handle.toast(LABELS.common.locked, 'bad');
      return;
    }
    this.lobby.join(portal, view);
    this.tutorial.did('queueJoined');
  }
  private ask(text: string, yes: () => void, onNo: () => void): void {
    const mine = { open: { text, yes: LABELS.common.yes, no: LABELS.common.no, onYes: () => undefined as void }, answered: false, no: onNo };
    mine.open.onYes = () => {
      mine.answered = true;
      if (this.store.confirm.value === mine.open) this.store.confirm.value = null;
      yes();
    };
    this.pendingAsk = mine;
    this.store.confirm.value = mine.open;
  }
  /** 화면이 확인 창을 닫기만 했으면 아니요로 본다 */
  private settleAsk(): void {
    const p = this.pendingAsk;
    if (!p || this.store.confirm.value === p.open) return;
    this.pendingAsk = null;
    if (!p.answered) p.no();
  }
  private lobbyFrame(dt: number): void {
    const lobby = this.lobby;
    if (!lobby) return;
    const locked = this.store.panel.value !== null || this.store.confirm.value !== null;
    const input: PlayerInput | null = locked || this.auto ? null : this.d.input.poll(this.d.renderer.camera, { hero: lobby.state.hero, reach: 4 });
    if (locked && !this.auto) this.d.input.poll(this.d.renderer.camera);
    // X(세트 바꾸기)는 판의 입력과 같은 키다. 로비에서는 단추와 같은 길로 보낸다.
    if (input?.swap) this.actions.swapSet();
    // 느린 프레임에서도 벽을 지나치지 않게 나눠 움직인다.
    const parts = Math.max(1, Math.ceil(dt / 0.034));
    for (let i = 0; i < parts && this.lobby === lobby; i++) lobby.update(dt / parts, i === 0 ? input : input && withoutEdges(input));
    if (this.lobby !== lobby) {
      // 출발한 단계의 마지막 안내가 판 화면에 남지 않게 한다.
      this.store.prompt.value = null;
      return;
    }
    this.secondLeft -= dt;
    if (this.secondLeft <= 0) {
      this.secondLeft = TRAINING.online.tickSec;
      this.lobbySecond(lobby);
    }
    if (this.notices.length > 0 && lobby.state.t > 0.9 && this.store.panel.value === null && this.store.confirm.value === null && !this.auto) {
      const n = this.notices.shift();
      if (n) this.store.confirm.value = n;
    }
    this.d.renderer.drawLobby(lobby.state, dt);
  }
  private lobbySecond(lobby: LobbyScene): void {
    const save = this.save;
    // 로비가 열려 있는 동안은 탭을 가렸다 돌아와도(rAF가 멈춘 사이) 켜 둔 시간으로 센다(B19). 컴퓨터가 잠든 동안은 꺼 둔 규칙으로
    const gain = this.trainingNow(save);
    if (gain.report) this.handle.toast(gain.report, 'info');
    if (gain.levels > 0 && gain.weapon) {
      const item = meta.activeWeapon(save);
      this.handle.toast(fill(TRAINING_TEXT.levelUp, { weapon: gain.weapon, level: item?.level ?? 0 }), 'level');
      this.sfx('level.weapon');
      if (gain.ultimateOpened !== undefined) {
        this.sfx('ult.unlock');
        this.tutorial.event('ultimateOpen');
      }
      lobby.refreshHero();
      this.d.persist.schedule(1);
    }
    const before = this.store.training.value;
    this.refreshTraining();
    if (before && !before.capped && this.store.training.value?.capped && save.training.active) {
      this.sfx('train.cap');
      this.handle.toast(fill(TRAINING_TEXT.capped, { cap: this.store.training.value.cap }), 'info');
    }
    if (!lobby.queue) this.refreshPortals();
    if (gain.xp > 0) {
      this.handle.touch();
      this.d.persist.schedule(20);
    }
    this.watchAchievements();
  }
  private watchAchievements(): void {
    const save = this.store.save.value;
    if (!save) return;
    const met = meta.checkAchievements(save);
    // 판 도중 실험실 판이 되어 누적 수가 되돌려지면 이미 알린 품삯도 다시 미달이다. 잊어 두어야 나중에 실제로 채웠을 때 다시 알린다
    const still = new Set(met.map((a) => a.id));
    for (const id of this.knownAchievements) if (!still.has(id)) this.knownAchievements.delete(id);
    for (const a of met) {
      if (this.knownAchievements.has(a.id)) continue;
      this.knownAchievements.add(a.id);
      const def = ACHIEVEMENTS.find((x) => x.id === a.id);
      if (!def) continue;
      this.handle.toast(`${LABELS.achievements.heading} · ${def.name}: ${meta.rewardText(def.reward)}`, 'achievement');
      this.sfx('ui.achieve');
    }
  }

  /* ───────────────────────── 4. 판 ───────────────────────── */

  private depart(trip: Trip): void {
    this.sfx('portal.enter');
    this.startRun(trip);
  }
  /** 그림을 만들고 판을 시작한다 */
  startRun(trip: Trip): void {
    const save = this.save;
    meta.pauseTraining(save, Date.now());
    this.trip = trip;
    this.lobby = null;
    this.run = null;
    this.lerper.clear();
    this.tutorial.leave();
    this.store.prompt.value = null;
    this.store.queue.value = null;
    this.store.panel.value = null;
    this.store.summary.value = null;
    this.store.world.value = null;
    this.store.party.value = trip.party;
    // 떠나기 전 열려 있던 확인 창이 불러오기와 판을 멈추지 않게 닫는다. 답은 하지 않은 것으로 버린다.
    this.store.confirm.value = null;
    this.pendingAsk = null;
    this.notices = [];
    this.handle.clearBanner();
    this.d.audio.muffle(false);
    this.muffled = false;
    this.d.persist.flush(true);
    const { art } = this.d;
    // 보스는 작업자가 있으면 판이 시작된 뒤 맡긴다(RunSession). 판 사이에는 다음 판에 쓸 그림을 버리지 않는다
    const { items, background } = runLoadList(art, save, trip);
    art.sweep(ART_BUDGET, ['ui/', 'icon/'], loadKeys(art, [...items, ...background]));
    this.setScreen('loading');
    this.d.renderer.warmed([...items, ...background]);
    this.beginLoading(art.preload(items), false, trip.arena, () => this.openRun(trip));
  }
  private openRun(trip: Trip): void {
    // 불러오는 동안 저장을 지웠거나 바꿨으면 판을 열지 않는다.
    const save = this.store.save.value;
    if (!save) return;
    this.stepper.reset();
    this.wantRevived = false;
    const run = new RunSession(
      {
        save: () => this.save,
        handle: this.handle,
        audio: this.d.audio,
        sounds: this.sounds,
        tutorial: this.tutorial,
        persist: this.d.persist,
        stepper: this.stepper,
        art: this.d.art,
        rng: this.rng,
        juice: () => this.lab.juice,
        hitstop: () => this.settings.hitstop && this.lab.juice,
        rumble: (events, id) => this.d.input.feedback(events, id),
        warmed: (items) => this.d.renderer.warmed(items),
      },
      trip,
      runSeed(this.d.options.seed, this.runsPlayed()),
      this.lab,
    );
    this.run = run;
    this.store.world.value = run.world;
    this.store.hudTick.value++;
    this.setScreen('run');
    this.handle.bump();
    this.d.persist.schedule(0.1);
    if (save.bag.length >= ECONOMY.bag) this.handle.toast(LABELS.run.bagFull, 'bad');
  }
  private get runPaused(): boolean {
    return this.store.panel.value !== null || this.store.confirm.value !== null;
  }
  private runFrame(dt: number): void {
    const run = this.run;
    if (!run) return;
    const { input, renderer } = this.d;
    const world = run.world;
    const paused = this.runPaused;
    const scale = world.cfg.lab.timeScale * this.fast;
    const t0 = performance.now();
    if (!paused) {
      if (this.stress) stressFill(world, this.stress, this.rng);
      const cls = WEAPON_CLASS_DEFS[world.hero.build.weapon.weaponClass];
      const reach = cls.combo[0].range + 2;
      this.stepper.advance(dt, scale, Math.max(6, Math.ceil(8 * scale)), () => {
        this.lerper.capture(world);
        return run.step(this.auto ? run.bot(this.auto) : input.poll(renderer.camera, { hero: world.hero, targets: world.enemies, reach }));
      });
      if (this.auto && this.autoMenus && run.choosing) run.autoChoose(this.auto, dt * Math.max(1, this.fast));
    } else input.poll(renderer.camera, { hero: world.hero });
    const ended = run.update(dt, paused);
    const drawDt = paused ? 0 : this.stepper.holding ? dt * 0.1 : this.stepper.slowing ? dt * 0.4 : dt * clamp(scale, 0.25, 3);
    this.lerper.apply(paused ? 1 : this.stepper.alpha);
    const t1 = performance.now();
    try {
      renderer.drawRun(world, run.frame, drawDt);
    } finally {
      this.lerper.restore();
    }
    const t2 = performance.now();
    if (t2 - t0 > SPIKE_MS) {
      const r = renderer.stats();
      this.spikes.push({ wave: world.wave, phase: world.phase, sim: Math.round((t1 - t0) * 10) / 10, draw: Math.round((t2 - t1) * 10) / 10, converted: r.converted, enemies: world.enemies.length });
      if (this.spikes.length > 40) this.spikes.shift();
    }
    run.frame.length = 0;
    const muffle = paused || world.offer !== null || world.phase === 'dead' || world.phase === 'checkpoint';
    if (muffle !== this.muffled) {
      this.muffled = muffle;
      this.d.audio.muffle(muffle);
    }
    if (ended) this.endRun(run);
  }
  private endRun(run: RunSession): void {
    if (this.wantRevived) meta.wantRevive(this.save, run.world);
    const summary = run.finish();
    this.store.summary.value = summary;
    this.store.panel.value = null;
    this.store.confirm.value = null;
    this.handle.clearBanner();
    // 판 안의 알림(동료의 말, 주운 것)은 결과 화면이 모아 보인다. 남겨 두면 결과 창 머리를 덮는다
    this.handle.clearToasts();
    this.d.audio.muffle(false);
    this.muffled = false;
    this.d.audio.music('result');
    this.setScreen('result');
    this.watchAchievements();
    this.handle.bump();
    this.d.persist.flush(true);
  }
  private closeResult(again: boolean): void {
    if (this.screen !== 'result') return;
    const trip = this.trip;
    this.store.summary.value = null;
    if (again && trip) {
      const save = this.save;
      const arena = getArena(trip.arena);
      const rank = Math.min(trip.rank, meta.maxRank(save, arena.id)) as 0 | 1 | 2;
      // 함께한 동료는 그대로 다시 떠난다. 레벨이 달라졌을 수 있어 새로 조립한다.
      const party = this.lab.allies ? trip.party.map((a) => {
        const def = meta.companionOf(a.name);
        return def ? meta.companionSetup(this.rng, def, save.level, { humanProxy: this.d.options.proxy }) : a;
      }) : [];
      this.startRun({ arena: arena.id, rank, startWave: meta.clampStartWave(save, arena.id, rank, trip.startWave), party });
    } else this.enterLobby();
  }

  /* ───────────────────────── 5. 프레임 ───────────────────────── */

  private frame(dt: number): void {
    const { renderer, input } = this.d;
    this.settleAsk();
    input.setCaptured(this.wantsCapture());
    const touchKey = this.screen === 'run' ? 'combat' : this.screen === 'lobby' ? 'lobby' : '';
    if (touchKey !== this.touchMode) {
      this.touchMode = touchKey;
      input.setTouch({ enabled: touchKey !== '', mode: touchKey === 'lobby' ? 'lobby' : 'combat' });
    }
    switch (this.screen) {
      case 'lobby':
        this.lobbyFrame(dt);
        break;
      case 'run':
        this.runFrame(dt);
        break;
      case 'result':
        if (this.run) renderer.drawRun(this.run.world, [], dt * 0.25);
        else renderer.drawTitle(dt);
        break;
      default:
        renderer.drawTitle(dt);
        break;
    }
    if (this.loading) this.stepLoading(dt);
    else if (this.lobbyJob && !this.lobbyJob.finished && this.screen !== 'run') this.lobbyJob.step(() => performance.now(), this.screen === 'title' || this.screen === 'create' ? 3 : 6);
    if (!this.loading) this.prep.frame(dt, this.screen, this.store.portals.value, this.store.queue.value);
    this.tutorial.update(dt, this.store.panel.value !== null || this.store.confirm.value !== null);
    this.handle.tick(dt);
    this.d.persist.tick(dt);
    this.hudLeft -= dt;
    if (this.hudLeft <= 0) {
      this.hudLeft = 0.1;
      if (this.screen === 'run') this.store.hudTick.value++;
    }
    this.touchLeft -= dt;
    if (this.touchLeft <= 0) {
      this.touchLeft = 0.1;
      if (this.store.device.value === 'touch') this.updateTouch();
    }
    this.slowLeft -= dt;
    if (this.slowLeft <= 0) {
      this.slowLeft = 2;
      if (this.screen === 'run') this.watchAchievements();
    }
    if (this.auto && this.autoMenus) this.autopilot(dt);
  }
  private wantsCapture(): boolean {
    if (this.store.panel.value !== null || this.store.confirm.value !== null) return true;
    if (this.screen === 'run') return this.run?.choosing ?? true;
    return this.screen !== 'lobby';
  }
  private updateTouch(): void {
    const w = this.run?.world;
    if (this.screen === 'run' && w) {
      const hero = w.hero;
      const down = w.actors.some((a) => a !== hero && a.downLeft > 0 && !a.dead && Math.hypot(a.x - hero.x, a.y - hero.y) < ACTIONS.down.reviveRange);
      const state = heroTouchState(hero, { hasSkill: hero.cdMax.skill > 0 && hero.cards.length > 0, interact: down ? LABELS.run.raise : null });
      const potions: PotionSlotState[] = hero.potions.map((p) => (p ? { count: p.count, icon: this.potionIcon(p.id), label: DB.potions.get(p.id)?.name } : null));
      const first = hero.potions.findIndex((p) => p && p.count > 0);
      this.d.input.setTouchState({ ...state, potions, potionSlot: first >= 0 ? first : 0 });
    } else {
      const p = this.store.prompt.value;
      this.d.input.setTouchState({ interact: { visible: p !== null, label: p?.label } });
    }
  }
  private potionIcon(id: string): string {
    const known = this.potionIcons.get(id);
    if (known) return known;
    const url = this.d.queries.icon(`icon/potion/${id}`, 2);
    this.potionIcons.set(id, url);
    return url;
  }
  private hidden(): void {
    this.d.persist.flush(this.store.save.value !== null);
    if (this.screen === 'run' && this.run && !this.run.choosing && this.store.panel.value === null && this.store.confirm.value === null && !this.auto) this.openPanel('pause');
  }

  /* ───────────────────────── 6. 입력 행동 ───────────────────────── */

  private onAction(a: ActionId): void {
    if (this.cancelKeyWait(a)) return;
    if (this.screen === 'run' && this.store.panel.value === null && this.store.confirm.value === null && (a === 'card1' || a === 'card2' || a === 'card3') && this.run?.world.offer) {
      this.actions.chooseCard(a === 'card1' ? 0 : a === 'card2' ? 1 : 2);
      return;
    }
    if (this.d.input.captured && a.startsWith('ui') && uiFocus.handle(a)) return;
    switch (a) {
      case 'pause':
      case 'uiCancel':
        this.back();
        return;
      case 'inventory':
      case 'character':
      case 'codex':
        this.togglePanel(a);
        return;
      case 'map':
        this.togglePanel(this.screen === 'lobby' ? 'portal' : 'help');
        return;
      case 'interact':
        if (this.screen === 'lobby' && this.store.panel.value === null && this.store.confirm.value === null) this.interact();
        return;
      case 'swap':
        // 창이 닫혀 있으면 lobbyFrame·판의 입력이 받는다. 여기서는 가방 같은 창이 열려 있을 때만 받아 두 번 바꾸지 않는다.
        // 입력 모듈은 창이 열린 동안에도 X를 보낸다. 판에서는 가방·캐릭터 창의 교체 단추와 같은 길(다음 단계에 바꿈)이다
        if (this.store.panel.value === null || this.store.confirm.value !== null) return;
        if (this.screen === 'lobby' || (this.screen === 'run' && (this.store.panel.value === 'inventory' || this.store.panel.value === 'character'))) this.actions.swapSet();
        return;
      default:
        return;
    }
  }
  /**
   * 설정이 새 키를 기다리는 중(키 칸의 [data-key-cancel] 단추가 떠 있다)에는 패드 B·메뉴·창 단추가 창을 닫거나 바꾸지 않고
   * 기다리기만 취소한다. 키보드 Esc는 설정 화면이 먼저 가로챈다
   */
  private cancelKeyWait(a: ActionId): boolean {
    if (a !== 'uiCancel' && a !== 'pause' && a !== 'inventory' && a !== 'character' && a !== 'codex' && a !== 'map') return false;
    if (this.store.panel.value !== 'settings' || typeof document === 'undefined' || typeof document.querySelector !== 'function') return false;
    const cancel = document.querySelector<HTMLElement>('[data-key-cancel] button');
    if (!cancel) return false;
    cancel.click();
    return true;
  }
  private back(): void {
    if (this.store.confirm.value) {
      this.store.confirm.value = null;
      this.sfx('ui.back');
      return;
    }
    if (this.store.panel.value) {
      this.sfx('ui.close');
      this.openPanel(null);
      return;
    }
    if (this.screen === 'run' && this.run?.over === null) this.openPanel('pause');
    else if (this.screen === 'lobby') {
      if (this.lobby?.queue && !this.lobby.queue.locked) this.lobby.leave();
      else this.openPanel('pause');
    } else if (this.screen === 'create') this.enterTitle();
  }
  private togglePanel(p: PanelId): void {
    if (this.store.confirm.value || (this.screen !== 'lobby' && this.screen !== 'run')) return;
    if (this.store.panel.value === p) {
      this.sfx('ui.close');
      this.openPanel(null);
      return;
    }
    // 다른 창을 보는 중이면 바꿔 열고, 고르는 화면에서는 열지 않는다.
    if (this.screen === 'run' && this.run?.over !== null) return;
    this.openPanel(p);
  }
  private openPanel(p: PanelId | null): void {
    if (p === null) {
      this.store.panel.value = null;
      return;
    }
    const allowed = this.screen === 'lobby' || (this.screen === 'run' && RUN_PANELS.has(p)) || TITLE_PANELS.has(p);
    if (!allowed || (p === 'lab' && !this.settings.lab) || this.screen === 'loading' || this.screen === 'boot') {
      this.sfx('ui.error');
      if (this.screen === 'run') this.handle.toast('로비에서 열 수 있습니다.', 'info');
      return;
    }
    if (p === 'portal' || p === 'training') {
      this.refreshPortals();
      this.refreshTraining();
    }
    if (p === 'achievements' && this.screen === 'lobby') this.claimAchievements();
    this.store.panel.value = p;
    this.tutorial.did(`panel:${p}`);
  }
  /** 품삯은 옥수에게서 받는다. 창을 열면 밀린 것을 모두 준다 */
  private claimAchievements(): void {
    const r = meta.claimAllAchievements(this.save);
    if (!r.ok) return;
    this.sfx('pick.gold');
    this.handle.toast(r.message ?? LABELS.achievements.got2, 'good');
    this.handle.bump();
    this.d.persist.schedule(0.5);
  }
  interact(): void {
    const act = this.lobby?.interact();
    if (!act) return;
    switch (act.kind) {
      case 'panel':
        this.openPanel(act.panel);
        break;
      case 'say':
        this.sfx('ui.ok');
        break;
      case 'dummy':
        if (this.save.training.active && this.save.training.dummy === act.index) this.openPanel('training');
        else this.actions.startTraining(act.index);
        break;
      case 'portal':
        if (!this.lobby?.queue) this.joinQueue(act.portal);
        this.openPanel('portal');
        break;
    }
    this.d.persist.schedule(3);
  }

  /* ───────────────────────── 7. 설정 ───────────────────────── */

  private applySettings(patch: Partial<Settings>): void {
    const next: Settings = { ...this.settings, ...patch };
    const save = this.store.save.value;
    if (save) save.settings = next;
    this.store.settings.value = next;
    this.d.persist.savePrefs(next);
    this.applyAudio();
    this.d.input.refresh();
    if ('lab' in patch || 'labFlags' in patch) this.onLab();
    this.handle.bump();
    if (save) this.d.persist.schedule(1);
  }
  /** 지금 판에는 바로 듣는 값만 옮긴다 */
  private onLab(): void {
    const run = this.run;
    if (!run) return;
    const want = this.lab;
    const next: LabFlags = { ...run.lab };
    for (const k of Object.keys(want) as (keyof LabFlags)[]) if (LIVE_LAB.has(k)) (next as unknown as Record<string, unknown>)[k] = want[k];
    run.setLab(next);
  }
  private fullscreen(on: boolean): void {
    if (on === (document.fullscreenElement !== null)) return;
    const p = on ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.();
    p?.catch(() => this.applySettings({ fullscreen: document.fullscreenElement !== null }));
  }

  /* ───────────────────────── 8. 장비가 바뀐 뒤 ───────────────────────── */

  private geared(r: Result, sound: string): Result {
    if (r.ok) {
      this.lobby?.refreshHero();
      this.run?.rebuild();
      if (this.lobby) this.refreshTraining();
    }
    return this.done(r, sound);
  }
  /** 무기를 바꾸기 전에 그때까지의 훈련을 앞 무기에 넣는다 */
  private settleTraining(): void {
    if (this.lobby) this.trainingNow(this.save);
  }
  /** 로비에 있는 동안의 정산. 창이 열려 있던 시간은 켜 둔 효율, 잠든 시간은 꺼 둔 규칙 */
  private trainingNow(save: SaveData): meta.TrainingGain {
    const now = Date.now();
    this.awake.beat(now);
    return meta.trainingTick(save, now, { onlineSec: this.awake.onlineSec(save.training.since, now) });
  }

  /* ───────────────────────── 9. 동작 ───────────────────────── */

  private makeActions(): AppActions {
    const store = this.store;
    const inLobby = (): Result | null => (this.screen === 'lobby' ? null : no('로비에서 할 수 있습니다.'));
    return {
      newGame: (name, look, weapon) => this.newGame(name, look, weapon),
      continueGame: () => {
        if (!store.save.value) return;
        this.d.audio.unlock();
        this.sfx('ui.start');
        // 첫 판을 끝내지 못했으면 다시 첫 판부터다.
        if (meta.isFirstRun(this.save) && FIRST_RUN.skipLobby && this.settings.showTutorial) this.firstRun();
        else this.enterLobby();
      },
      toTitle: () => {
        this.leaveAll(true);
        this.d.persist.flush(store.save.value !== null);
        this.enterTitle();
      },
      openPanel: (p) => this.openPanel(p),

      joinQueue: (portal) => this.joinQueue(portal),
      leaveQueue: () => this.lobby?.leave(),
      vote: (arena) => {
        if (!this.lobby?.queue?.vote(arena)) return;
        this.lobby.queue.publish();
        this.tutorial.did('voted');
      },
      setRank: (rank) => {
        this.lobby?.queue?.setRank(rank);
        this.lobby?.queue?.publish();
      },
      setStartWave: (wave) => {
        if (!START_WAVE.waves.includes(wave)) return;
        this.lobby?.queue?.setWave(wave);
        this.lobby?.queue?.publish();
      },
      goNow: () => {
        if (!this.lobby?.queue) return;
        this.tutorial.did('voted');
        this.lobby.queue.resolve();
      },
      chooseCard: (i) => {
        this.run?.choose(i);
        store.hudTick.value++;
      },
      rerollCards: () => {
        if (this.run?.reroll()) this.sfx('card.reroll');
        else this.sfx('ui.error');
        store.hudTick.value++;
      },
      skipCards: () => {
        this.run?.skip();
        this.sfx('card.skip');
        store.hudTick.value++;
      },
      continueRun: () => {
        this.run?.deeper();
        store.hudTick.value++;
      },
      withdraw: () => {
        this.run?.leave();
        store.hudTick.value++;
      },
      revive: () => {
        if (this.run && !this.run.revive()) this.sfx('ui.error');
        store.hudTick.value++;
        this.handle.bump();
      },
      wantRevive: () => {
        const save = store.save.value;
        if (!save) return;
        this.wantRevived = true;
        meta.wantRevive(save, this.run?.world ?? null);
        this.handle.toast(LABELS.down.wanted, 'info');
        this.d.persist.schedule(1);
      },
      giveUp: () => {
        this.run?.quit();
        store.hudTick.value++;
      },
      quitRun: () => {
        if (!this.run || this.screen !== 'run') return;
        store.panel.value = null;
        this.run.quit();
      },
      closeResult: (again) => this.closeResult(again),
      rateRun: (stars) => {
        if (!store.save.value) return;
        meta.rateRun(this.save, stars);
        if (store.summary.value) store.summary.value = { ...store.summary.value };
        this.handle.bump();
        this.d.persist.schedule(1);
      },

      equip: (uid, slot) => this.equip(uid, slot),
      unequip: (slot) => {
        this.settleTraining();
        return this.geared(meta.unequip(this.save, slot), 'ui.unequip');
      },
      swapSet: () => {
        if (this.run && this.screen === 'run') {
          if (!this.run.world.cfg.hero.sets[1] && !this.save.equip.weapon2) this.handle.toast(LABELS.run.noSecond, 'bad');
          else this.run.requestSwap();
          return;
        }
        this.settleTraining();
        const r = this.geared(meta.swapSet(this.save), 'hero.swap');
        if (!r.ok) this.handle.toast(r.reason, 'bad');
        else {
          this.tutorial.did('use:swap');
          const item = meta.activeWeapon(this.save);
          if (this.save.training.active && item) this.handle.toast(fill(TRAINING_TEXT.swapped, { weapon: meta.itemView(item, this.save).name }), 'info');
        }
      },
      allocate: (stat, amount) => {
        const r = this.geared(meta.allocate(this.save, stat, amount), 'ui.point');
        if (r.ok) this.tutorial.did('allocate');
        return r;
      },
      respec: () => inLobby() ?? this.geared(meta.respec(this.save), 'ui.ok'),
      sell: (uid) => inLobby() ?? this.done(meta.sell(this.save, uid), 'ui.sell'),
      sellJunk: () => inLobby() ?? this.done(meta.sellJunk(this.save), 'ui.sell'),
      toggleLock: (uid) => void this.done(meta.toggleLock(this.save, uid), 'ui.lock'),
      toStash: (uid) => inLobby() ?? this.done(meta.moveToStash(this.save, uid), 'ui.drop'),
      fromStash: (uid) => inLobby() ?? this.done(meta.moveToBag(this.save, uid), 'ui.drop'),
      seen: (uid) => {
        if (!store.save.value) return;
        meta.markSeen(this.save, uid);
        this.handle.touch();
      },
      usePotionSlot: (slot, potion) => inLobby() ?? this.done(meta.setBelt(this.save, slot, potion), 'ui.drop'),
      buyPotion: (id, count) => inLobby() ?? this.done(meta.buyPotion(this.save, id, count), 'ui.buy'),

      socket: (uid, id) => {
        const blocked = inLobby();
        if (blocked) return blocked;
        const r = meta.socketItem(this.save, uid, id);
        this.geared(r, 'ui.socket');
        // 마지막 룬으로 완성되면 새 무기(새 uid)가 된다.
        if (r.ok && r.uid !== undefined && meta.findItem(this.save, r.uid)?.item.runeword !== undefined) this.forged(r.uid);
        return r;
      },
      unsocket: (uid) => inLobby() ?? this.geared(meta.unsocketItem(this.save, uid), 'ui.unequip'),
      punchSocket: (uid) => inLobby() ?? this.done(meta.punchSocket(this.save, uid), 'ui.punch'),
      combineRunes: (rune) => inLobby() ?? this.done(meta.combineRunes(this.save, rune), 'ui.combine'),
      combineGems: (gem) => inLobby() ?? this.done(meta.combineGems(this.save, gem), 'ui.combine'),
      craftRuneword: (uid, runeword) => {
        const blocked = inLobby();
        if (blocked) return blocked;
        const r = meta.craftRuneword(this.save, uid, runeword);
        this.geared(r, 'ui.craft');
        if (r.ok) this.forged(r.uid ?? uid);
        return r;
      },

      startTraining: (dummy) => {
        if (this.screen !== 'lobby' || !this.lobby) return;
        const r = this.done(meta.startTraining(this.save, dummy, Date.now()), 'ui.ok');
        this.handle.toast(r.ok ? (r.message ?? TRAINING_TEXT.resume) : r.reason, r.ok ? 'good' : 'bad');
        this.refreshTraining();
        if (!r.ok) return;
        this.lobby.trainAt(this.save.training.dummy);
        this.tutorial.did('trainingStarted');
      },
      stopTraining: () => {
        if (this.screen !== 'lobby' || !this.lobby) return;
        const r = this.done(meta.stopTraining(this.save, Date.now()), 'ui.back');
        this.lobby.stopTrain();
        this.refreshTraining();
        if (r.ok && r.message) this.handle.toast(r.message, 'info');
      },

      setSettings: (patch) => {
        this.applySettings(patch);
        if (patch.fullscreen !== undefined) this.fullscreen(patch.fullscreen);
      },
      setLab: (input) => {
        // 비교 묶음 ㅈ(사람 넷 대역)은 LabFlags에 자리가 없어 humanProxy를 함께 받아 모집에만 쓴다.
        const { humanProxy, ...patch } = input as Partial<LabFlags> & { humanProxy?: boolean };
        if (humanProxy !== undefined) this.d.options.proxy = humanProxy;
        if (Object.keys(patch).length === 0) return;
        this.applySettings({ labFlags: { ...this.settings.labFlags, ...patch } });
        if (this.run && this.screen === 'run') this.handle.toast((Object.keys(patch) as (keyof LabFlags)[]).some((k) => !LIVE_LAB.has(k)) ? LAB_TEXT.nextRun : LAB_TEXT.nowRun, 'info');
        if (this.run && this.screen === 'run') this.watchAchievements();
      },
      labGrant: (kind, arg) => {
        if (!store.save.value) return;
        const r = this.geared(meta.labGrant(this.save, kind, arg), 'pick.item');
        this.handle.toast(r.ok ? (r.message ?? '') : r.reason, r.ok ? 'good' : 'bad');
        this.knownAchievements = new Set([...this.knownAchievements, ...meta.checkAchievements(this.save).map((a) => a.id)]);
        if (this.lobby) this.refreshPortals();
      },
      exportSave: () => (store.save.value ? meta.serializeSave(this.save) : ''),
      restoreRecovery: (index) => {
        if (!store.save.value) return no(LABELS.common.empty);
        if (this.screen !== 'lobby' && this.screen !== 'title') return no(RECOVERY_TEXT.where);
        const r = restoreRecovery(this.save, index);
        this.done(r, 'ui.drop', 0.3);
        if (r.ok) {
          this.handle.toast(r.message ?? '', 'good');
          this.lobby?.refreshHero();
        } else this.handle.toast(r.reason, 'bad');
        return r.ok ? { ok: true, message: r.message } : r;
      },
      discardRecovery: (index) => {
        if (!store.save.value) return no(LABELS.common.empty);
        const r = discardRecovery(this.save, index);
        this.done(r, 'ui.sell', 0.3);
        if (r.ok) this.handle.toast(r.message ?? '', 'info');
        return r;
      },
      importSave: (text) => this.importSave(text),
      resetSave: () => {
        const settings = this.settings;
        // 지울 저장에 판을 기록하지 않는다. 불러오기·먹먹한 소리·확인 창은 제목으로 갈 때와 같이 정리한다.
        this.leaveAll(false);
        this.d.persist.clear();
        this.handle.setSave(null);
        store.settings.value = settings;
        store.training.value = null;
        this.handle.clearToasts();
        this.enterTitle();
      },
      exportLog: () => (store.save.value ? meta.exportLog(this.save, { now: Date.now() }) : ''),
      dismissToast: (id) => this.handle.dropToast(id),
      tutorialNext: () => this.tutorial.next(),
      skipTutorial: () => {
        this.tutorial.hide();
        this.applySettings({ showTutorial: false });
      },
      say: (text: string, kind?: Toast['kind']) => this.handle.toast(text, kind),
      confirm: (text, onYes, yes = LABELS.common.yes, noText = LABELS.common.no) => {
        store.confirm.value = { text, yes, no: noText, onYes };
      },
    };
  }

  /**
   * 화면을 떠날 때의 공통 정리: 불러오기를 취소하고(끝나도 판을 열지 않게) 판·로비·확인 창·먹먹한 소리를 거둔다.
   * record면 진행 중인 판을 포기로 끝내 기록에 남긴다.
   */
  private leaveAll(record: boolean): void {
    const store = this.store;
    this.loading = null;
    store.loading.value = null;
    if (record && this.run && this.screen === 'run') {
      this.run.quit();
      this.run.finish();
    }
    this.sounds.stop();
    this.tutorial.leave();
    this.run = null;
    this.lobby = null;
    this.lerper.clear();
    store.world.value = null;
    store.queue.value = null;
    store.prompt.value = null;
    store.summary.value = null;
    store.confirm.value = null;
    this.pendingAsk = null;
    this.notices = [];
    this.d.audio.muffle(false);
    this.muffled = false;
  }

  private newGame(name: string, look: Look, weapon?: WeaponClass): void {
    const broken = this.broken;
    if (broken) {
      // 읽지 못한 저장 자리에 새 저장을 쓰기 전에 되묻는다. 원문은 보관 키에 남아 있다.
      this.store.confirm.value = {
        text: `${BROKEN_TEXT.overwriteAsk} ${broken.kept ? BROKEN_TEXT.kept : BROKEN_TEXT.notKept}`,
        yes: LABELS.title.newGame,
        no: LABELS.common.cancel,
        onYes: () => {
          this.broken = null;
          this.newGame(name, look, weapon);
        },
      };
      return;
    }
    this.d.audio.unlock();
    this.sfx('ui.start');
    const settings = this.settings;
    const save = meta.createSave(Date.now(), name, look, weapon);
    // 제목에서 고른 소리·화면 설정을 그대로 쓴다.
    save.settings = { ...settings };
    this.adopt(save);
    this.d.persist.flush(true);
    if (FIRST_RUN.skipLobby) this.firstRun();
    else this.enterLobby();
  }
  private firstRun(): void {
    this.startRun({ arena: FIRST_RUN.arena, rank: FIRST_RUN.rank, startWave: 1, party: [] });
  }
  private equip(uid: string, slot?: EquipSlot): Result {
    this.settleTraining();
    const before = meta.activeWeapon(this.save)?.uid;
    const r = this.geared(meta.equip(this.save, uid, slot), 'ui.equip');
    if (!r.ok) return r;
    this.tutorial.did('equip');
    const now = meta.activeWeapon(this.save);
    if (now && now.uid !== before) {
      if (now.level === 1) this.tutorial.event('newWeapon');
      if (this.run) this.d.art.preload([...this.d.art.sets.swings(meta.itemBase(now).weaponClass ?? 'sword1h').slice(0, 12)]).step(() => performance.now(), 6);
    }
    return r;
  }
  private forged(uid: string): void {
    const item = meta.findItem(this.save, uid)?.item;
    if (!item) return;
    this.tutorial.did('runewordMade');
    const name = meta.itemView(item, this.save).name;
    this.handle.banner({ title: name, sub: fill(LABELS.altar.crafted, { name }), tone: 'loot', hold: 2.6 });
    this.sfx('drop.runeword');
  }
  private importSave(text: string): Result {
    if (this.screen === 'run' || this.screen === 'loading') return no('전장에서는 불러올 수 없습니다.');
    const parsed = meta.parseSave(text.trim(), Date.now());
    if (!parsed) return no(LABELS.settings.importBad);
    this.leaveAll(false);
    this.broken = null;
    this.adopt(parsed.save);
    this.d.persist.flush(true);
    this.enterTitle();
    const notes: string[] = [LABELS.settings.importOk];
    if (parsed.migrated) notes.push(RECOVERY_TEXT.migrated);
    if (parsed.repaired.length > 0) notes.push(fill(LABELS.settings.repaired, { n: parsed.repaired.length }));
    if (parsed.quarantined.length > 0) notes.push(fill(RECOVERY_TEXT.quarantined, { n: parsed.quarantined.length }));
    return { ok: true, message: notes.join('. ') };
  }

  /* ───────────────────────── 10. 자동 조종과 시험 창구 ───────────────────────── */

  /** ?auto. 제목에서 판을 거쳐 다시 로비까지 스스로 돈다 */
  private autopilot(dt: number): void {
    this.autoT += dt * Math.max(1, this.fast);
    if (this.store.confirm.value && this.autoT > 0.4) {
      const c = this.store.confirm.value;
      this.store.confirm.value = null;
      c.onYes();
      return;
    }
    if (this.store.panel.value && this.autoT > 1) this.openPanel(null);
    switch (this.screen) {
      case 'title':
        if (this.autoT < 0.8) return;
        if (this.store.save.value) this.actions.continueGame();
        else this.actions.newGame(this.rng.pick(LABELS.create.namePool), { skin: this.rng.int(0, 4), hair: this.rng.int(0, 7), hairColor: this.rng.int(0, 6), top: this.rng.int(0, 7), bottom: this.rng.int(0, 5) });
        return;
      case 'lobby': {
        const lobby = this.lobby;
        if (!lobby || this.autoT < 0.8) return;
        if (lobby.queue) {
          if (this.autoT > 4 && !lobby.queue.locked) this.actions.goNow();
        } else if (this.autoT > 0.8 && this.autoT < 100) {
          if (this.save.points > 0) this.actions.allocate(this.rng.pick(['strength', 'vitality'] as const), this.save.points);
          lobby.walkToPortal(1);
          this.autoT = Math.max(this.autoT, 1);
        }
        return;
      }
      case 'result':
        if (this.autoT > 2) this.closeResult(false);
        return;
      default:
        return;
    }
  }
  summary(): TomatoSummary {
    const s = this.store;
    const save = s.save.value;
    const w = this.run?.world ?? null;
    const q = s.queue.value;
    return {
      screen: s.screen.value, panel: s.panel.value, fps: s.fps.value, frameMs: this.loop.stats(), hasSave: s.hasSave.value, storage: this.d.persist.available, level: save?.level ?? 0, gold: save?.gold ?? 0, bag: save?.bag.length ?? 0, records: save?.records.length ?? 0,
      tutorial: s.tutorial.value?.id ?? null, device: s.device.value,
      lobby: this.lobby ? { x: this.lobby.state.hero.x, y: this.lobby.state.hero.y, prompt: s.prompt.value?.label ?? null, queue: q ? { portal: q.portal, left: q.left, members: q.members.length, outcome: q.outcome } : null } : null,
      run: w && {
        arena: w.cfg.arena, phase: w.phase, wave: w.wave, time: w.time, life: w.hero.life, maxLife: w.hero.maxLife, mana: w.hero.mana, x: w.hero.x, y: w.hero.y, enemies: w.enemies.length, projectiles: w.projectiles.length, drops: w.drops.length, kills: w.tally.kills, offer: w.offer !== null,
        cardGauge: w.cardGauge, harvest: w.harvest, cards: w.hero.cards.map((c) => c.id), party: w.actors.length, boss: w.bossId !== null,
      },
      errors: errors(), missingArt: [...this.d.art.missing.keys()], render: this.d.renderer.stats(),
    };
  }
  hook(version: string): TomatoHook {
    return {
      version,
      store: this.store,
      actions: this.actions,
      queries: this.d.queries,
      summary: () => this.summary(),
      act: (name, ...args) => (this.actions[name] as (...a: unknown[]) => unknown)(...args),
      walkToPortal: (p) => this.lobby?.walkToPortal(p),
      walkTo: (x, y) => this.lobby?.walkTo(x, y),
      interact: () => this.interact(),
      startRun: (arena = FIRST_RUN.arena, rank = 0, startWave = 1, allies = 0) => {
        if (!this.store.save.value || this.screen === 'run' || this.screen === 'loading') return;
        this.startRun({ arena, rank, startWave, party: allies > 0 ? meta.recruitParty(this.rng, this.save, allies) : [] });
      },
      auto: (skill, menus = true) => {
        this.auto = skill;
        this.autoMenus = menus;
        this.autoT = 0;
      },
      fast: (times) => {
        this.fast = clamp(times, 0.1, 60);
      },
      stress: (enemies, shots) => {
        this.stress = enemies > 0 || shots > 0 ? { enemies, shots } : null;
      },
      spikes: () => this.spikes.splice(0),
      artTrace: () => {
        if (!this.artSlow) {
          const slow: { id: string; ms: number; screen: string; phase: string }[] = (this.artSlow = []);
          const art = this.d.art;
          const get = art.get.bind(art);
          art.get = (id: string) => {
            const t = performance.now();
            const out = get(id);
            const ms = performance.now() - t;
            if (ms > 3) slow.push({ id, ms: Math.round(ms), screen: this.screen, phase: this.run?.world.phase ?? '' });
            return out;
          };
        }
        return this.artSlow.splice(0);
      },
      errors: () => errors(),
      audio: () => this.d.audio.stats(),
    };
  }
}
