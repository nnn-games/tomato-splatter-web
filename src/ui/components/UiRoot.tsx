// 화면의 뿌리: 컨텍스트, 배율과 그림 변수, 포커스 듣기, 툴팁·포커스 테·창이 붙는 층.
import '../theme.css';
import { useSignal, useSignalEffect } from '@preact/signals';
import { render, type ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'preact/hooks';
import type { AppActions, AppQueries, AppStore } from '@/app/contract';
import { actionGroup, BINDABLE, keyOf } from '@/input/actions';
import { UiContext, useEnv, useUi, type ImageScale, type UiContextValue, type UiEnv, type UiImage, type UiSound } from '../context';
import { cx } from '../format';
import { useMeasured } from '../hooks';
import { uiFocus } from './focus';
import { metricVars } from './metrics';
import { buildSkin, pngSize, skinCss } from './skin';
import { TipController } from './tip';
import { TipLayer } from './Tooltip';
import type { ViewCamera } from '../run/view';

export interface UiProviderProps {
  store: AppStore;
  actions: AppActions;
  queries: AppQueries;
  /** 부품이 내는 소리. 없으면 조용하다 */
  sfx?: (id: UiSound) => void;
  /** 입력 모듈 없이 화살표·Esc까지 스스로 듣는다(견본 화면) */
  ownKeys?: boolean;
  /** 전장 렌더 카메라(선택). 판 화면의 안내가 영웅·보스를 피하는 데 쓴다 */
  camera?: ViewCamera | null;
  class?: string;
  children?: ComponentChildren;
}

export function UiProvider({ store, actions, queries, sfx, ownKeys = false, camera = null, class: cls, children }: UiProviderProps) {
  const metrics = useMeasured(() => store.settings.value.uiScale);
  const layer = useSignal<HTMLElement | null>(null);
  const root = useRef<HTMLDivElement>(null), layerRef = useRef<HTMLDivElement>(null);
  const sound = useRef(sfx);
  sound.current = sfx;

  const value = useMemo<UiContextValue>(() => {
    const cache = new Map<string, UiImage>();
    const sized = (key: string, scale: ImageScale, make: (k: number) => string): UiImage => {
      const m = metrics.value, k = scale === 'slot' ? m.slotK : Math.max(1, Math.round(m.k * scale)), id = `${key}|${k}|${m.dpr}`;
      let hit = cache.get(id);
      if (!hit) {
        const src = make(k), { w, h } = pngSize(src);
        hit = { src, w: w / m.dpr, h: h / m.dpr };
        // 배율을 여러 번 바꿔도 옛 그림이 쌓이지 않게 한다.
        if (cache.size > 1500) cache.clear();
        cache.set(id, hit);
      }
      return hit;
    };
    const env: UiEnv = {
      metrics, layer, tip: new TipController(),
      image: (id, scale = 1) => sized(id, scale, (k) => queries.icon(id, k)),
      itemImage: (item, scale = 'slot') => sized(`item:${item.base}|${item.quality}|${item.unique ?? ''}|${item.setPiece ?? ''}|${item.runeword ?? ''}`, scale, (k) => queries.itemIcon(item, k)),
      portraitImage: (look, scale = 1) => sized(`look:${look.skin}.${look.hair}.${look.hairColor}.${look.top}.${look.bottom}`, scale, (k) => queries.portrait(look, k)),
      sfx: (id) => sound.current?.(id),
      camera,
    };
    return { store, actions, queries, env };
  }, [store, actions, queries, camera]);

  const m = metrics.value;
  const skin = useMemo(() => buildSkin((id, k) => queries.icon(id, k), m), [queries, m.k, m.slotK, m.dpr]);
  // 처음 올렸을 때 단추가 깜박이지 않게 상태 그림을 미리 풀어 둔다.
  useEffect(() => {
    const held = skin.urls.map((u) => Object.assign(new Image(), { src: u }));
    return () => { held.length = 0; };
  }, [skin]);

  useLayoutEffect(() => {
    uiFocus.root = root.current;
    layer.value = layerRef.current;
    uiFocus.taken = (code) => BINDABLE.some((a) => actionGroup(a) === 'system' && keyOf(store.settings.peek().keys, a) === code);
    const detach = uiFocus.attach(document, ownKeys);
    return () => {
      detach();
      uiFocus.root = null;
      uiFocus.taken = () => false;
    };
  }, [ownKeys]);
  // 화면이나 창이 바뀌면 남은 툴팁을 치운다.
  useSignalEffect(() => {
    void store.screen.value;
    void store.panel.value;
    value.env.tip.hide();
  });

  return (
    <UiContext.Provider value={value}>
      <style dangerouslySetInnerHTML={{ __html: skinCss('.ts-ui', skin.vars) }} />
      <div ref={root} class={cx('ts-ui', cls)} style={metricVars(m)} data-device={store.device.value} data-form={m.form} data-portrait={m.portrait ? '' : undefined} data-nav={uiFocus.nav.value ? '' : undefined}>
        {children}
        <div ref={layerRef} class="ts-layer" />
        <TipLayer />
        <FocusRing />
      </div>
    </UiContext.Provider>
  );
}

/** 창을 맨 위 층에 붙인다. 부모의 잘림·겹침에 갇히지 않게 하기 위해서다 */
export function Portal({ children }: { children: ComponentChildren }) {
  const ui = useUi(), layer = ui.env.layer.value, host = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (!layer) return;
    host.current ??= Object.assign(document.createElement('div'), { className: 'ts-portal' });
    if (host.current.parentNode !== layer) layer.appendChild(host.current);
    render(<UiContext.Provider value={ui}>{children}</UiContext.Provider>, host.current);
  });
  useEffect(() => () => {
    if (!host.current) return;
    render(null, host.current);
    host.current.remove();
  }, []);
  return null;
}

/** 키보드·패드로 움직일 때 지금 고른 것을 두르는 테. 포커스가 스크롤·움직임을 따라가도록 매 프레임 맞춘다 */
function FocusRing() {
  const { metrics } = useEnv(), el = useRef<HTMLDivElement>(null), on = uiFocus.nav.value;
  useEffect(() => {
    if (!on) return;
    let raf = 0, key = '';
    const tick = (): void => {
      raf = requestAnimationFrame(tick);
      const ring = el.current, a = document.activeElement as HTMLElement | null;
      if (!ring) return;
      const ok = a && a !== document.body && a.dataset.noring === undefined && uiFocus.root?.contains(a);
      const r = ok ? a.getBoundingClientRect() : null, px = metrics.peek().px;
      const next = r && r.width > 0 ? `${Math.round(r.left - px * 2)},${Math.round(r.top - px * 2)},${Math.round(r.width + px * 4)},${Math.round(r.height + px * 4)}` : '';
      if (next === key) return;
      key = next;
      if (!next) { ring.style.display = 'none'; return; }
      const [x, y, w, h] = next.split(',');
      ring.style.cssText = `display:block;transform:translate(${x}px,${y}px);width:${w}px;height:${h}px`;
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [on]);
  return <div ref={el} class="ts-ring" style="display:none" aria-hidden="true" hidden={!on} />;
}
