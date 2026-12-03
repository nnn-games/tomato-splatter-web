// 아이템 칸과 아이템 툴팁(비교 두 장).
import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { ItemView, StatDelta, TooltipLine } from '@/app/contract';
import type { EquipSlot, ItemInstance, Quality, SaveData } from '@/core/contracts';
import { DB, EQUIP_SLOT_NAME, LABELS, QUALITY_NAME } from '@/data';
import { useEnv, useQueries } from '../context';
import { cx, deltaText, fmtInt } from '../format';
import { Icon, ItemIcon, KeyHint } from './Icon';
import { Tooltip } from './Tooltip';
import type { TipContent } from './tip';

/* ── 짝 찾기 ── */

const RIVALS: Readonly<Record<string, readonly EquipSlot[]>> = { helm: ['helm'], armor: ['armor'], gloves: ['gloves'], belt: ['belt'], boots: ['boots'], amulet: ['amulet'], ring: ['ring1', 'ring2'] };
/** 이 아이템을 끼면 밀려날 것. 무기·방패는 지금 든 벌, 반지는 빈 칸이 없을 때 왼손 */
export function rivalOf(save: SaveData, item: ItemInstance): ItemInstance | null {
  const base = DB.bases.get(item.base);
  if (!base) return null;
  const set = save.activeSet === 0 ? 1 : 2;
  const slots: readonly EquipSlot[] = base.slot === 'weapon' ? [`weapon${set}`] : base.slot === 'shield' ? [`shield${set}`] : (RIVALS[base.slot] ?? []);
  const worn = slots.map((s) => save.equip[s] ?? null);
  if (worn.some((w) => w === null || w.uid === item.uid)) return null;
  return worn[0] ?? null;
}

/* ── 툴팁 ── */

export interface ItemTipProps {
  item: ItemInstance;
  view?: ItemView;
  /** 윗머리 글(지금 낀 것) */
  tag?: string;
  /** 바꿨을 때 달라지는 값 */
  deltas?: readonly StatDelta[];
  /** 아래 조작 안내 */
  foot?: ComponentChildren;
}
type Group = 'num' | 'affix' | 'set' | 'socket' | 'ultimate' | 'req' | 'price' | 'flavor';
const GROUP: Readonly<Record<Exclude<TooltipLine['kind'], 'name' | 'base'>, Group>> = { stat: 'num', implicit: 'num', level: 'num', affix: 'affix', trigger: 'affix', set: 'set', socket: 'socket', ultimate: 'ultimate', req: 'req', price: 'price', flavor: 'flavor' };
/** 줄 순서는 조회가 정한다. 성격이 바뀌는 자리에 금을 긋는다 */
function grouped(lines: readonly TooltipLine[]): { group: Group; lines: TooltipLine[] }[] {
  const out: { group: Group; lines: TooltipLine[] }[] = [];
  for (const l of lines) {
    if (l.kind === 'name' || l.kind === 'base') continue;
    const last = out[out.length - 1], group = GROUP[l.kind];
    // 궁극의 세계관 한 줄은 궁극에 붙는다
    if (last && (last.group === group || (last.group === 'ultimate' && group === 'flavor'))) last.lines.push(l);
    else out.push({ group, lines: [l] });
  }
  return out;
}
export function ItemTip({ item, view: given, tag, deltas, foot }: ItemTipProps) {
  const q = useQueries(), view = given ?? q.itemView(item), base = view.lines.filter((l) => l.kind === 'base');
  return (
    <article class={cx('ts-itemtip', `ts-q-${view.quality}`)}>
      {tag && <p class="ts-itemtip-tag">{tag}</p>}
      <header class="ts-itemtip-head">
        <span class={cx('ts-itemtip-icon', `ts-slotbg-${view.quality}`)}><ItemIcon item={item} /></span>
        <div>
          <h4 class="ts-qname">{view.name}</h4>
          {base.length === 0 && <p class="ts-itemtip-base">{`${QUALITY_NAME[view.quality]} ${view.baseName} · ${view.slotName}`}</p>}
          {base.map((l, i) => <p key={i} class="ts-itemtip-base" style={l.color ? { color: l.color } : undefined}>{l.text}{l.sub && <small>{l.sub}</small>}</p>)}
        </div>
      </header>
      {grouped(view.lines).map((g, i) => <div key={i} class={cx('ts-itemtip-group', `ts-itemtip-${g.group}`)}>{g.lines.map((l, j) => <ItemLine key={j} line={l} first={j === 0} />)}</div>)}
      {!view.canUse && view.whyNot && <p class="ts-itemtip-why">{view.whyNot}</p>}
      {deltas && deltas.length > 0 && <DeltaList deltas={deltas} />}
      {foot && <div class="ts-itemtip-foot">{foot}</div>}
    </article>
  );
}
function ItemLine({ line, first }: { line: TooltipLine; first: boolean }) {
  return (
    <p class={cx('ts-line', `ts-line-${line.kind}`, line.ok === false && 'ts-line-no')} style={line.color && line.ok !== false ? { color: line.color } : undefined}>
      {line.kind === 'price' && <Icon id="ui/icon/coin" />}
      {line.kind === 'ultimate' && first && <Icon id={line.ok === false ? 'ui/badge/ultimate_closed' : 'ui/badge/ultimate'} />}
      <span class="ts-line-text">{line.text}</span>
      {line.sub && <small class="ts-line-sub">{line.sub}</small>}
    </p>
  );
}
/** 바꾸면 달라지는 값. 나아지면 위 화살표, 나빠지면 아래 화살표라 색 없이도 읽힌다 */
export function DeltaList({ deltas, heading = '끼면' }: { deltas: readonly StatDelta[]; heading?: string }) {
  const rows = deltas.map(deltaText).filter((d) => d.tone !== 'same');
  return (
    <div class="ts-deltas">
      <p class="ts-deltas-head">{heading}</p>
      {rows.length === 0 ? <p class="ts-dimtext">달라지는 것이 없습니다</p> : rows.map((d) => (
        <p key={d.label} class="ts-delta"><span>{d.label}</span><span class={d.tone === 'good' ? 'ts-good' : 'ts-bad'}><Icon id={d.tone === 'good' ? 'ui/icon/up' : 'ui/icon/down'} label={d.tone === 'good' ? '좋아짐' : '나빠짐'} />{d.change}</span></p>
      ))}
    </div>
  );
}

/** 아이템 하나의 툴팁 내용. against를 주면 두 장이 뜬다 */
export function itemTip(item: ItemInstance, opts: { against?: ItemInstance | null; deltas?: () => readonly StatDelta[]; foot?: ComponentChildren; tag?: string } = {}): TipContent {
  const { against } = opts;
  return {
    bare: true,
    body: () => <ItemTip item={item} tag={opts.tag} deltas={opts.deltas?.()} foot={opts.foot} />,
    compare: against && against.uid !== item.uid ? () => <ItemTip item={against} tag="지금 낀 것" /> : undefined,
  };
}

/* ── 칸 ── */

export interface ItemSlotProps {
  item?: ItemInstance | null;
  /** 아이템이 아닌 것(룬·보석·물약)의 그림과 이름 */
  icon?: string;
  quality?: Quality;
  name?: string;
  count?: number;
  /** 빈 칸에 흐리게 보일 그림 */
  placeholder?: string;
  /** 빈 칸의 이름 */
  emptyLabel?: string;
  selected?: boolean;
  /** 낄 수 없음(붉은 기운) */
  unusable?: boolean;
  /** 잠긴 칸 */
  locked?: boolean;
  disabled?: boolean;
  dim?: boolean;
  /** 아래 막대(0~1). 무기 경험치 */
  progress?: number;
  /** 귀퉁이 글 */
  corner?: string;
  onPress?: () => void;
  /** 오른쪽 클릭·패드 X·F */
  onSecondary?: () => void;
  /** 두 번째 보조(패드 Y·R) */
  onTertiary?: () => void;
  /** 비교할 것을 안다면 두 장 툴팁 */
  against?: ItemInstance | null;
  deltas?: () => readonly StatDelta[];
  tip?: ComponentChildren | (() => TipContent | null);
  foot?: ComponentChildren;
  size?: 'md' | 'lg';
  target?: string;
}
export function ItemSlot(p: ItemSlotProps) {
  const { item } = p, { sfx } = useEnv(), q = useQueries(), ref = useRef<HTMLButtonElement>(null);
  const quality = item?.quality ?? p.quality, filled = !!item || !!p.icon;
  const second = useRef<(n: number) => void>(() => {});
  second.current = (n) => (n === 2 ? (p.onTertiary ?? p.onSecondary) : p.onSecondary)?.();
  const can = p.onSecondary !== undefined || p.onTertiary !== undefined;
  useEffect(() => {
    const el = ref.current;
    if (!el || !can) return;
    const onAlt = (e: Event): void => {
      e.preventDefault();
      second.current((e as CustomEvent<number>).detail);
    };
    el.addEventListener('ts-alt', onAlt);
    return () => el.removeEventListener('ts-alt', onAlt);
  }, [can]);
  const name = item ? q.itemView(item).name : p.name;
  const label = [filled ? name : (p.emptyLabel ?? LABELS.common.empty), quality && filled ? QUALITY_NAME[quality] : '', p.count !== undefined && filled ? `${fmtInt(p.count)}개` : '', item && DB.bases.get(item.base)?.slot === 'weapon' ? `${LABELS.common.level} ${item.level}` : '', item?.locked || p.locked ? LABELS.common.locked : '', item?.isNew ? LABELS.common.new : '', p.unusable ? '낄 수 없음' : ''].filter(Boolean).join(', ');
  const tip = p.tip ?? (item ? () => itemTip(item, { against: p.against, deltas: p.deltas, foot: p.foot }) : filled ? p.name : p.emptyLabel);
  const scale = p.size === 'lg' ? 'ts-slot-lg' : '';
  return (
    <Tooltip tip={tip}>
      <button ref={ref} type="button" class={cx('ts-slot', scale, `ts-slotbg-${p.locked ? 'locked' : filled && quality ? quality : 'empty'}`, p.selected && 'ts-slot-on', p.unusable && 'ts-slot-bad', p.dim && 'ts-slot-dim')} aria-label={label} aria-pressed={p.selected} aria-disabled={p.disabled || undefined} data-target={p.target}
        onClick={() => {
          if (p.disabled || !p.onPress) return;
          sfx('ui.ok');
          p.onPress();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!p.disabled && (e as unknown as PointerEvent).pointerType !== 'touch') second.current(1);
        }}>
        {item ? <ItemIcon item={item} dim={p.dim} /> : p.icon ? <Icon id={p.icon} scale="slot" dim={p.dim} /> : p.placeholder && <Icon id={p.placeholder} scale="slot" class="ts-slot-ghost" />}
        {item && item.sockets > 0 && <span class="ts-slot-sockets" aria-hidden="true">{Array.from({ length: item.sockets }, (_, i) => { const s = item.socketed[i]; return <i key={i} class={cx('ts-pip', s && (DB.runes.has(s) ? 'ts-pip-rune' : 'ts-pip-gem'))} />; })}</span>}
        {p.count !== undefined && p.count !== 1 && filled && <span class="ts-slot-count">{countText(p.count)}</span>}
        {p.corner && <span class="ts-slot-corner">{p.corner}</span>}
        {item?.locked && <Icon id="ui/lock/closed" class="ts-slot-lock" />}
        {item?.isNew && <Icon id="ui/icon/newdot" class="ts-slot-new" />}
        {p.progress !== undefined && filled && <span class="ts-slot-bar"><i style={{ width: `${Math.min(1, Math.max(0, p.progress)) * 100}%` }} /></span>}
      </button>
    </Tooltip>
  );
}

/** 칸 귀퉁이에 들어가도록 네 글자 안으로 줄인다 */
export const countText = (n: number): string => (n < 1e4 ? String(n) : n < 1e8 ? `${Math.floor(n / 1e4)}만` : `${Math.floor(n / 1e8)}억`);
/** 장비 칸의 이름과 흐린 그림 */
export const EQUIP_GHOST: Readonly<Record<EquipSlot, string>> = {
  weapon1: 'icon/base/sword1h_1_1', shield1: 'icon/base/shield_1_1', weapon2: 'icon/base/axe1h_1_1', shield2: 'icon/base/shield_1_1', helm: 'icon/base/helm_1_1', armor: 'icon/base/armor_1_1', gloves: 'icon/base/gloves_1_1', belt: 'icon/base/belt_1_1', boots: 'icon/base/boots_1_1', amulet: 'icon/base/amulet_1_1', ring1: 'icon/base/ring_1_1', ring2: 'icon/base/ring_1_1',
};
export function EquipSlotView({ slot, ...rest }: { slot: EquipSlot } & Omit<ItemSlotProps, 'placeholder' | 'emptyLabel'>) {
  return <ItemSlot {...rest} placeholder={EQUIP_GHOST[slot]} emptyLabel={EQUIP_SLOT_NAME[slot]} />;
}
/** 툴팁 아래의 조작 한 줄. 장치에 맞는 그림이 붙는다 */
export function TipKeys({ press, second, third }: { press?: string; second?: string; third?: string }) {
  return (
    <div class="ts-tipkeys">
      {press && <KeyHint code="Mouse0" action="uiConfirm" touch="tap" label={press} />}
      {second && <KeyHint code="Mouse2" action="uiAlt" label={second} />}
      {third && <KeyHint action="uiAlt2" label={third} />}
    </div>
  );
}
