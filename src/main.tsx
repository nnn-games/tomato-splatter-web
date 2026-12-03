// 조립 지점. 그림·소리·입력·그리기·화면을 만들어 게임 본체에 잇고 시작한다.
import { render } from 'preact';
import { createArt } from '@/art';
import { createAudio } from '@/audio';
import { createInput, type InputApi } from '@/input';
import { defaultSettings, parseSave, serializeSave } from '@/meta';
import { createRenderer } from '@/render/renderer';
import { createIcons } from '@/render/icons';
import { App } from '@/ui/App';
import { mountGallery } from '@/ui/gallery';
import { Game } from './app/actions';
import { installHook, openGallery, readOptions, showErrorScreen, watchErrors } from './app/devtools';
import { createPersist, mergePrefs } from './app/persist';
import { createQueries } from './app/queries';
import { createStore } from './app/store';
import { LABELS } from './data';

const VERSION = '0.1.0';
/** 세로로 긴 화면과 아주 큰 화면에서도 그릴 크기를 이 사이로 둔다 */
const RESIZE_WAIT_MS = 60;

function start(): void {
  const options = readOptions(window.location);
  const canvas = document.getElementById('game');
  const ui = document.getElementById('ui');
  if (!(canvas instanceof HTMLCanvasElement) || !ui) throw new Error('화면의 자리를 찾지 못했습니다');

  const art = createArt();
  if (options.gallery) {
    canvas.hidden = true;
    if (options.gallery === 'ui') mountGallery(ui);
    else openGallery(art, ui);
    return;
  }
  if (!canvas.getContext('2d')) throw new Error('이 브라우저는 캔버스를 그리지 못합니다');

  const audio = createAudio();
  let toast: (text: string) => void = () => undefined;
  const persist = createPersist({
    parse: parseSave,
    serialize: serializeSave,
    onFail: () => toast(LABELS.error.save),
    onForeign: () => toast('다른 창에서 이어 하고 있습니다. 이 창은 더 저장하지 않습니다.'),
  });
  const handle = createStore(mergePrefs(defaultSettings(), persist.prefs()));
  toast = (text) => handle.toast(text, 'bad');
  const { store } = handle;

  let game: Game | null = null;
  let input: InputApi | null = null;
  let dead = false;
  /** 한 단계가 실패해도 오류 화면까지는 간다 */
  const attempt = (f: () => void): void => {
    try {
      f();
    } catch {
      // 이미 무너지는 중이다. 오류 화면이 자세한 내용을 보인다.
    }
  };
  const fatal = (err: unknown): void => {
    if (!dead) {
      dead = true;
      attempt(() => game?.loop.stop());
      attempt(() => persist.flush(store.save.value !== null));
      attempt(() => audio.stopAll());
      // 게임 입력(Tab·Space·Esc를 가로채는 키 듣기)과 화면의 포커스 관리를 거둬 오류 화면의 단추가 기본 키보드 동작을 받게 한다.
      attempt(() => input?.dispose());
      attempt(() => render(null, ui));
    }
    showErrorScreen(err, () => persist.raw());
  };
  watchErrors(() => handle.toast(LABELS.error.generic, 'bad'), fatal);

  input = createInput(canvas, () => store.settings.value);
  const renderer = createRenderer(canvas, art, () => store.settings.value);
  const queries = createQueries(() => store.save.value, createIcons(art));
  game = new Game({ art, audio, input, renderer, persist, options, handle, queries, fatal });

  const fit = (): void => renderer.resize(window.innerWidth, window.innerHeight);
  let timer = 0;
  const refit = (): void => {
    window.clearTimeout(timer);
    timer = window.setTimeout(fit, RESIZE_WAIT_MS);
  };
  window.addEventListener('resize', refit);
  window.addEventListener('orientationchange', refit);
  fit();

  // 소리는 첫 손짓에서야 낼 수 있다.
  const unlock = (): void => {
    audio.unlock();
    for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.removeEventListener(type, unlock, true);
  };
  for (const type of ['pointerdown', 'keydown', 'touchend'] as const) window.addEventListener(type, unlock, true);

  // 탭 아이콘은 index.html에 넣은 앱 아이콘(tools/favicon.ts가 art/ui/logo.ts의 appIcon으로 만든다)을 그대로 쓴다.
  // 판 화면이 영웅·보스 자리를 피해 안내·배너를 놓도록 실제 렌더 카메라를 넘긴다(없으면 배율·흔들림을 어림한다)
  render(<App store={store} actions={game.actions} queries={queries} sfx={(id: string) => audio.sfx(id)} camera={renderer.camera} />, ui);
  installHook(game.hook(VERSION));
  game.boot();
}

try {
  start();
} catch (err) {
  showErrorScreen(err, () => null);
}
