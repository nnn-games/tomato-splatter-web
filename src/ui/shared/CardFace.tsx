// 카드 얼굴: 판의 카드 제시, 일시정지의 카드 목록, 도감이 함께 쓴다. 값 강조 글, 등급 별, 기술의 재사용 줄.
import './shared.css';
import type { ComponentChildren } from 'preact';
import type { CardDef } from '@/core/contracts';
import { DB, LABELS, SCHOOL_DEFS } from '@/data';
import { Icon } from '../components';
import { cx, fill, schoolVar } from '../format';
import { abilityLine, cardClasses, cardKindName, cardSchoolList, textSegments, type AbilityFacts, type TextSeg } from './cardText';

/** 값이 강조된 설명. from이 있는 값은 "전 → 후"로 보인다 */
export function ValueText({ segs, class: cls }: { segs: readonly TextSeg[]; class?: string }) {
  return (
    <p class={cx('sh-vtext', cls)}>
      {segs.map((s, i) => ('t' in s ? <span key={i}>{s.t}</span> : s.from !== undefined ? (
        <span key={i} class="sh-val-up"><s class="sh-val-from">{s.from}</s><span aria-hidden="true">→</span><b class="sh-val">{s.v}</b></span>
      ) : <b key={i} class="sh-val">{s.v}</b>))}
    </p>
  );
}

/** 등급 별. owned보다 높은 별은 이번에 오르는 별이라 깜박인다 */
export function RankStars({ rank, max, owned = rank, label }: { rank: number; max: number; owned?: number; label?: string }) {
  return (
    <span class="sh-stars" role="img" aria-label={label ?? `${fill(LABELS.cards.rank, { n: rank })} / ${max}`}>
      {Array.from({ length: max }, (_, i) => <Icon key={i} id={i < rank ? 'ui/star/full' : 'ui/star/empty'} class={cx(i >= owned && i < rank && 'sh-star-new')} />)}
    </span>
  );
}

/** 카드 테두리 이름. 융합은 금빛 틀, 나머지는 계열 틀 */
export const cardFrame = (def: CardDef): string => (def.kind === 'fusion' ? 'sh-card-fusion' : `sh-card-${def.school}`);

export interface CardFaceProps {
  def: CardDef;
  rank: number;
  /** 지금 가진 등급(새 카드면 0). 오르는 별과 바뀌는 값에 쓴다 */
  owned?: number;
  /** 값을 채울 효과 등급(장신구 몫 포함). 없으면 rank */
  effect?: number;
  segs?: readonly TextSeg[];
  ability?: AbilityFacts | null;
  badge?: 'new' | 'up' | 'fusion' | null;
  /** 설명 아래 덧붙임(공명 진행·안내) */
  extra?: ComponentChildren;
  /** 맨 아래(단축키) */
  foot?: ComponentChildren;
  compact?: boolean;
  /** 카드 그림 배율(--px의 배수). 기본은 compact면 1, 아니면 1.5 */
  art?: number;
  /** false면 태그·한 줄 이야기를 얼굴에 두지 않는다(부르는 쪽이 툴팁으로 보인다). 기본 true */
  details?: boolean;
  class?: string;
}
/** 카드 한 장의 내용. 테두리와 누르기는 부르는 쪽이 정한다 */
export function CardFace({ def, rank, owned, effect, segs, ability, badge, extra, foot, compact, art, details = true, class: cls }: CardFaceProps) {
  const schools = cardSchoolList(def), color = schoolVar(def.school), text = segs ?? textSegments(def, effect ?? rank, owned !== undefined && owned > 0 ? owned : undefined);
  const classes = cardClasses(def), parents = def.kind === 'fusion' && def.needs ? def.needs.cards.map((id) => DB.cards.get(id)).filter((d): d is CardDef => d !== undefined) : [];
  return (
    <div class={cx('sh-cardface', compact && 'sh-cardface-compact', cls)} style={{ '--sc': color, '--sc2': schoolVar(schools[1] ?? def.school) }}>
      <div class="sh-card-top">
        {/* 융합 표시가 붙은 융합 카드는 종류 이름을 한 번만 보인다 */}
        <span class="sh-card-kind">{badge === 'fusion' && def.kind === 'fusion' ? '' : cardKindName(def.kind)}</span>
        {badge && <span class={cx('sh-badge', `sh-badge-${badge}`)}>{badge === 'new' ? LABELS.cards.isNew : badge === 'up' ? LABELS.cards.rankUp : LABELS.cards.fusion}</span>}
      </div>
      <div class="sh-card-art">
        {parents.length === 2 && <Icon id={`icon/card/${parents[0].id}`} class="sh-card-parent sh-card-parent-a" />}
        <Icon id={`icon/card/${def.id}`} scale={art ?? (compact ? 1 : 1.5)} label={def.name} />
        {parents.length === 2 && <Icon id={`icon/card/${parents[1].id}`} class="sh-card-parent sh-card-parent-b" />}
      </div>
      <h3 class="sh-card-name">{def.name}</h3>
      <div class="sh-card-sub">
        {schools.map((s) => <span key={s} class="sh-school" style={{ color: schoolVar(s) }}><Icon id={`icon/schoolpip/${s}`} />{SCHOOL_DEFS[s].name}</span>)}
        <RankStars rank={rank} max={def.maxRank} owned={owned ?? rank} />
      </div>
      <ValueText segs={text} class="sh-card-desc" />
      {ability && <p class="sh-card-ability">{abilityLine(ability)}</p>}
      {extra}
      {!compact && details && (classes || def.tags.length > 0) && (
        <p class="sh-card-tags">{classes && <span class="sh-tag sh-tag-class">{classes}</span>}{def.tags.map((t) => <span key={t} class="sh-tag">{t}</span>)}</p>
      )}
      {!compact && details && <p class="sh-card-flavor">{def.flavor}</p>}
      {foot && <div class="sh-card-foot">{foot}</div>}
    </div>
  );
}
