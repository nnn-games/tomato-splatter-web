// 카드 고르기: 세 장, 계열 틀, 값 강조, 등급 별, 새·등급 오름·융합 표시, 공명 진행, 다시 뽑기·건너뛰기. 첫 제시는 길(계열) 소개다.
import type { ComponentChildren, RefObject } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { School, World } from '@/core/contracts';
import { LABELS, SCHOOL_DEFS } from '@/data';
import type { ActionId } from '@/input/actions';
import { Button, Icon, KeyHint, Tooltip } from '../components';
import { useActions, useEnv } from '../context';
import { cx, fill, schoolVar } from '../format';
import { useFocusScope, useMetrics } from '../hooks';
import { CardFace, cardFrame, RankStars, ValueText } from '../shared/CardFace';
import { abilityLine, cardClasses, cardKindName } from '../shared/cardText';
import { ELEMENT_NAME, RUN_TEXT } from './text';
import { offerView, type OfferCardView } from './model';

const T = RUN_TEXT.offer;
const KEYS: readonly ActionId[] = ['card1', 'card2', 'card3'];

export function CardOffer({ world, bubble }: { world: World; bubble?: ComponentChildren }) {
  const v = offerView(world), actions = useActions(), ref = useRef<HTMLDivElement>(null), m = useMetrics();
  useFocusScope(ref as RefObject<HTMLElement>, { autoFocus: true });
  if (!v) return null;
  // 720p 안팎(높이 820 미만)부터 그림을 이름 옆에 둔다. 융합·등급 오름처럼 글이 긴 카드가 틀에 들어가게 한다
  const tight = m.portrait || m.h < SHORT_H;
  const canReroll = v.freeReroll || v.rerolls > 0;
  const rerollLabel = v.freeReroll ? T.freeReroll : canReroll ? fill(LABELS.cards.reroll, { n: v.rerolls }) : LABELS.cards.noReroll;
  return (
    <div ref={ref} class={cx('rs-overlay rs-offer', v.first && 'rs-offer-first', tight && 'rs-offer-tight')} role="dialog" aria-modal="true" aria-label={v.first ? LABELS.cards.firstHeading : LABELS.cards.heading} tabIndex={-1} data-ui data-target="ui:cards">
      <header class="rs-offer-head">
        <h2 class="rs-offer-title sh-ol">{v.first ? LABELS.cards.firstHeading : LABELS.cards.heading}</h2>
        {v.first && v.ultimate && <p class="rs-offer-sub sh-ol">{fill(T.yourUltimate, { name: v.ultimate })}</p>}
        {bubble}
      </header>
      <div class="rs-offer-cards">
        {v.cards.map((c) => (v.first ? <PathCard key={`${c.def.id}:${c.index}`} c={c} /> : <OfferCard key={`${c.def.id}:${c.index}`} c={c} />))}
      </div>
      <footer class="rs-offer-foot">
        <Button action="uiAlt" disabled={canReroll ? false : LABELS.cards.noReroll} tip={T.rerollTip} icon="ui/icon/refresh" onClick={() => actions.rerollCards()}>{rerollLabel}</Button>
        <Button kind="ghost" action="uiAlt2" tip={T.skipTip} onClick={() => actions.skipCards()}>{LABELS.cards.skip}</Button>
      </footer>
    </div>
  );
}

/** 펼친 카드. run.css의 펼치기 규칙과 같은 선택자 */
const OPEN = '.rs-pick:hover, .ts-ui[data-nav] .rs-pick:focus';
/** 카드 글 상자(.rs-path·.sh-cardface)가 넘치는지. more는 펼치기 전(가리키지 않을 때) 잰 값이라 펼쳐도 흔들리지 않는다 */
function useOverflow(ref: RefObject<HTMLElement>): { more: boolean; left: boolean } {
  const [state, setState] = useState({ more: false, left: false });
  useLayoutEffect(() => {
    const host = ref.current, box = host?.querySelector<HTMLElement>('.rs-path, .sh-cardface');
    if (!host || !box) return;
    const check = (): void => {
      const left = box.scrollHeight - box.clientHeight - box.scrollTop > 2;
      setState((was) => {
        // 펼친 동안(장식을 접은 동안)에는 앞서 잰 값을 지킨다. 접은 것은 data-more가 있을 때뿐이라 그 밖에는 늘 제 높이를 잰다
        const open = was.more && host.matches(OPEN);
        const more = open || box.scrollHeight > box.clientHeight + 1;
        return was.more === more && was.left === left ? was : { more, left };
      });
    };
    check();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(check) : null;
    if (ro) {
      ro.observe(box);
      for (const child of box.children) ro.observe(child);
    }
    box.addEventListener('scroll', check, { passive: true });
    // 글꼴이 늦게 오면 글 높이만 바뀐다
    const late = window.setTimeout(check, 400);
    return () => {
      ro?.disconnect();
      box.removeEventListener('scroll', check);
      window.clearTimeout(late);
    };
  }, []);
  return state;
}

/** 누르면 고르는 카드 틀. 글이 넘치면 얇은 스크롤바와 "더 있음"을 보이고, 가리키거나 초점이 오면 장식을 접어 글을 펼친다(B07) */
function Pick({ c, children, label }: { c: OfferCardView; children: ComponentChildren; label: string }) {
  const actions = useActions(), { sfx } = useEnv(), ref = useRef<HTMLButtonElement>(null);
  const { more, left } = useOverflow(ref as RefObject<HTMLElement>);
  return (
    <button ref={ref} type="button" class={cx('rs-pick sh-card', cardFrame(c.def))} style={{ '--sc': schoolVar(c.def.school), '--sc2': schoolVar(c.schools[1] ?? c.def.school), animationDelay: `${c.index * 70}ms` }}
      aria-label={label} data-autofocus={c.index === 0 ? '' : undefined} data-more={more ? '' : undefined} onPointerEnter={() => sfx('ui.move')} onClick={() => actions.chooseCard(c.index)}>
      {children}
      {left && <span class="rs-pick-more sh-ol" aria-hidden="true">{T.more}</span>}
      <span class="rs-pick-key"><KeyHint action={KEYS[c.index]} touch="tap" /></span>
    </button>
  );
}

/** 낮은 화면(720p 포함)에서는 그림을 줄여 설명이 잘리지 않게 한다 */
const SHORT_H = 820;
/**
 * 보통 카드. 돌판에는 효과 글(값 강조)과 꼭 알아야 할 경고만 둔다. 계열 장 수·공명·융합 길·맞는 무기·태그·한 줄 이야기 같은
 * 부가 설명은 아래 한 줄 표식으로 접고, 가리키거나(마우스·초점) 길게 누르면 툴팁으로 펼친다
 */
function OfferCard({ c }: { c: OfferCardView }) {
  const short = useMetrics().h < SHORT_H;
  const badge = c.fusion ? 'fusion' : c.owned > 0 ? 'up' : 'new';
  const classes = cardClasses(c.def);
  const extra = (
    <div class="rs-pick-notes">
      {c.bonus > 0 && <p class="rs-note rs-note-jewel">{fill(T.effectRank, { n: c.effect })}</p>}
      {c.replaces && <p class="rs-note rs-note-warn">{fill(LABELS.cards.replaceSkill, { name: c.replaces })}</p>}
      {c.note && <p class="rs-note rs-note-warn">{c.note}</p>}
      {c.fusionHint?.ready && <p class="rs-note rs-note-fusion"><Icon id="ui/icon/link" />{fill(T.fusionOpen, { name: c.fusionHint.name, with: c.fusionHint.with })}</p>}
      <Tooltip tip={() => ({ body: () => <OfferDetail c={c} classes={classes} /> })}>
        <p class="rs-chips" data-ui>
          {c.steps.map((s) => (
            <span key={s.school} class={cx('rs-chip', s.opens && 'rs-chip-open')} style={{ color: s.opens ? undefined : schoolVar(s.school) }}>
              <Icon id={`icon/schoolpip/${s.school}`} />
              {s.opens ? fill(T.opens, { name: s.opens.name }) : `${schoolName(s.school)} `}
              {!s.opens && <span class="ts-num">{s.next !== null ? `${s.after}/${s.next}` : s.after}</span>}
            </span>
          ))}
          {c.fusionHint && !c.fusionHint.ready && <span class="rs-chip rs-chip-fusion"><Icon id="ui/icon/link" />{T.fusionChip}</span>}
          {c.parents && <span class="rs-chip rs-chip-fusion rs-chip-parents">{fill(T.fusionOf, { a: c.parents[0].name, b: c.parents[1].name })}</span>}
          {classes && <span class="rs-chip rs-chip-class">{classes}</span>}
          <Icon id="ui/icon/info" class="rs-chips-more" label={T.details} />
        </p>
      </Tooltip>
    </div>
  );
  return (
    <Pick c={c} label={`${c.def.name} ${fill(LABELS.cards.rank, { n: c.rank })}`}>
      <CardFace def={c.def} rank={c.rank} owned={c.owned} effect={c.effect} segs={c.text} ability={c.ability} badge={badge} extra={extra} art={short ? 1 : undefined} details={false} />
    </Pick>
  );
}

/** 카드의 접어 둔 설명: 계열 장 수와 다음 공명, 열리는 공명, 융합, 맞는 무기·태그, 한 줄 이야기 */
function OfferDetail({ c, classes }: { c: OfferCardView; classes: string | null }) {
  return (
    <div class="rs-tip rs-pick-tip">
      <p class="ts-goldtext">{c.def.name}</p>
      {c.parents && <p class="rs-note-fusion">{fill(T.fusionOf, { a: c.parents[0].name, b: c.parents[1].name })}</p>}
      {c.steps.map((s) => (
        <p key={s.school} style={{ color: schoolVar(s.school) }}>
          {s.after > s.before ? fill(T.schoolGo, { school: schoolName(s.school), a: s.before, b: s.after }) : fill(T.school, { school: schoolName(s.school), n: s.after })}
          {s.opens ? ` · ${fill(T.opens, { name: s.opens.name })}` : s.next !== null ? ` · ${fill(LABELS.cards.resonanceNext, { n: s.next - s.after })}` : ''}
        </p>
      ))}
      {c.steps.map((s) => s.opens && <p key={`o${s.school}`} class="rs-step-desc">{s.opens.desc}</p>)}
      {c.fusionHint && <p class="rs-note-fusion">{fill(c.fusionHint.ready ? T.fusionOpen : T.fusionNear, { name: c.fusionHint.name, with: c.fusionHint.with })}</p>}
      {(classes || c.def.tags.length > 0) && <p class="sh-card-tags rs-pick-tags">{classes && <span class="sh-tag sh-tag-class">{classes}</span>}{c.def.tags.map((t) => <span key={t} class="sh-tag">{t}</span>)}</p>}
      {c.def.flavor && <p class="sh-card-flavor">{c.def.flavor}</p>}
    </div>
  );
}

/** 첫 제시: 계열 소개와 그 길의 첫 카드. 장식(큰 문장·카드 그림·계열 줄)을 줄여 첫 카드의 효과 글이 칸에 들어가게 한다(B07) */
function PathCard({ c }: { c: OfferCardView }) {
  const p = c.path;
  if (!p) return <OfferCard c={c} />;
  return (
    <Pick c={c} label={`${p.name} · ${c.def.name}`}>
      <div class="rs-path" style={{ '--sc': p.color }}>
        <header class="rs-path-head">
          <Icon id={`icon/school/${p.id}`} class="rs-path-emblem" />
          <h3 class="rs-path-name">{fill(LABELS.run.schoolPick, { school: p.name })}</h3>
          <p class="rs-path-blurb">{p.blurb}</p>
        </header>
        <p class="rs-path-element">{fill(T.element, { name: ELEMENT_NAME[p.element] })}</p>
        {c.bonus > 0 && <p class="rs-note rs-note-jewel">{fill(T.jewel, { n: Math.min(c.bonus, 2) })}</p>}
        <div class="rs-path-first">
          <div class="rs-path-card">
            <Icon id={`icon/card/${c.def.id}`} scale={0.5} class="rs-path-card-icon" />
            <small class="rs-path-label">{`${T.firstCard} · ${cardKindName(c.def.kind)}`}</small>
            <span class="rs-path-card-name">{c.def.name}<RankStars rank={c.rank} max={c.def.maxRank} /></span>
          </div>
          <ValueText segs={c.text} class="rs-path-desc" />
          {c.ability && <p class="sh-card-ability rs-path-ability">{abilityLine(c.ability)}</p>}
        </div>
      </div>
    </Pick>
  );
}

const schoolName = (s: School): string => SCHOOL_DEFS[s].name;
