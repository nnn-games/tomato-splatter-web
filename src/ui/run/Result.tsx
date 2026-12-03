// 결과 화면: 기록과 최고 기록, 피해 구성, 얻은 것, 레벨업, 다음 목표, 별점, 한 판 더 / 로비로.
import { DB, LABELS } from '@/data';
import { Bar, Button, Gold, Grid, Icon, ItemSlot, Panel, Section, Stars, Tooltip } from '../components';
import { useActions, useStore } from '../context';
import { cx, fill, fmtClock, fmtInt, fmtPct, fmtShort, schoolVar } from '../format';
import { useSave } from '../hooks';
import { rewardText } from '../lobby/model';
import { CardFace, cardFrame } from '../shared/CardFace';
import { resultPrimary, resultView } from './model';
import { RUN_TEXT } from './text';

const T = RUN_TEXT.result;

/** store.screen이 'result'일 때 보인다 */
export function ResultScreen() {
  const store = useStore(), actions = useActions(), summary = store.summary.value;
  const save = useSave();
  if (!summary) return null;
  const v = resultView(summary), rec = summary.record;
  // 첫 판(로비에 와 보기 전)에는 로비로가 기본이다. Enter 한 번에 첫 로비 안내를 건너뛰지 않게 한다
  const toLobby = resultPrimary(save) === 'lobby';
  const runes = Object.entries(summary.runes).filter(([, n]) => n > 0), gems = Object.entries(summary.gems).filter(([, n]) => n > 0);
  const empty = summary.items.length === 0 && runes.length === 0 && gems.length === 0 && summary.gold <= 0;
  return (
    <div class="rs-overlay rs-overlay-soft rs-result" data-ui>
      <Panel title={v.heading} size="xl" scope scroll class={cx('rs-result-panel', `rs-result-${rec.ended}`)}
        footer={
          <>
            {/* 별점은 아래 줄에 둔다. 왼쪽 열 끝에 두면 720p에서 스크롤해야 보이고 반만 걸쳐 보인다 */}
            <div class="rs-rate" title={LABELS.result.rateHint}>
              <small>{LABELS.result.rate}</small>
              <Stars value={rec.rating ?? 0} onChange={(n) => actions.rateRun(n)} label={LABELS.result.rate} />
            </div>
            {toLobby ? (
              <>
                <Button size="lg" icon="ui/icon/refresh" onClick={() => actions.closeResult(true)}>{LABELS.result.again}</Button>
                <Button kind="primary" size="lg" icon="ui/icon/home" action="uiCancel" autoFocus tip={T.lobbyFirst} onClick={() => actions.closeResult(false)}>{LABELS.result.lobby}</Button>
              </>
            ) : (
              <>
                <Button size="lg" icon="ui/icon/home" action="uiCancel" onClick={() => actions.closeResult(false)}>{LABELS.result.lobby}</Button>
                <Button kind="primary" size="lg" icon="ui/icon/refresh" autoFocus onClick={() => actions.closeResult(true)}>{LABELS.result.again}</Button>
              </>
            )}
          </>
        }>
        <div class="rs-result-grid">
          <div class="ts-col">
            <Section heading={T.record}>
              <div class="rs-result-head">
                <p class="rs-result-reach">{fill(LABELS.result.reached, { arena: v.arena, wave: v.wave })}<small>{fill(T.rank, { rank: v.rank })}</small></p>
                {v.best ? <span class="rs-best"><Icon id="ui/star/full" />{v.bestBefore > 0 ? LABELS.result.best : T.first}</span>
                  : v.nearBest !== null ? <span class="rs-near">{fill(LABELS.result.nearBest, { n: v.nearBest })}</span> : null}
              </div>
              {!v.best && v.bestBefore > 0 && <p class="ts-dimtext">{fill(T.bestBefore, { n: v.bestBefore })}</p>}
              <dl class="rs-result-stats">
                <div><dt>{LABELS.result.time}</dt><dd>{fmtClock(v.time)}</dd></div>
                <div><dt>{LABELS.result.kills}</dt><dd>{fmtInt(v.kills)}</dd></div>
                {v.damage !== null && <div><dt>{LABELS.result.damage}</dt><dd>{fmtShort(v.damage)}</dd></div>}
                {v.taken !== null && <div><dt>{LABELS.result.taken}</dt><dd>{fmtShort(v.taken)}</dd></div>}
                {v.share !== null && <div><dt>{T.share}</dt><dd>{fmtPct(v.share, 0)}</dd></div>}
                <div><dt>{LABELS.result.weapon}</dt><dd>{rec.weapon}</dd></div>
              </dl>
              {v.excluded && <p class="ts-bad">{T.excluded}</p>}
              {rec.reviveWanted && <p class="ts-dimtext">{T.wanted}</p>}
            </Section>
            {(v.levelUp || v.weaponUp || v.ultimate || summary.achievements.length > 0) && (
              <Section heading={T.growth}>
                {v.levelUp && <p class="rs-grow"><Icon id="ui/icon/upgrade" />{fill(LABELS.result.levelUp, { a: v.levelUp[0], b: v.levelUp[1] })}</p>}
                {v.weaponUp && <p class="rs-grow"><Icon id="icon/glyph/wxp" />{fill(LABELS.result.weaponUp, { a: v.weaponUp[0], b: v.weaponUp[1] })}</p>}
                {v.ultimate && <p class="rs-grow rs-grow-ult"><Icon id="ui/badge/ultimate" />{fill(LABELS.result.ultOpen, { name: v.ultimate })}</p>}
                {summary.achievements.map((id) => {
                  const a = DB.achievements.get(id);
                  const reward = a ? rewardText(a) : '';
                  return a ? <p key={id} class="rs-grow"><Icon id="ui/star/full" /><span>{`${T.achievements} · ${a.name}`}{reward && <small class="rs-grow-reward">{reward}</small>}</span></p> : null;
                })}
              </Section>
            )}
            {v.tip && (
              <Section heading={LABELS.result.nextGoal} class="rs-goal">
                <p class="ts-text-lg">{v.tip}</p>
              </Section>
            )}
          </div>
          <div class="ts-col">
            <Section heading={LABELS.result.damageBy}>
              {v.shares.length === 0 ? <p class="ts-empty">{LABELS.common.none}</p> : (
                <ul class="rs-shares">
                  {v.shares.map((s) => (
                    <li key={s.label} class="rs-share"><span>{s.label}</span><Bar kind="xp" value={s.pct} label={s.label} size="sm" /><span class="ts-num">{fmtPct(s.pct, 0)}</span></li>
                  ))}
                </ul>
              )}
            </Section>
            <Section heading={T.gains} aside={summary.gold > 0 ? <Gold amount={summary.gold} /> : undefined}>
              {empty ? <p class="ts-empty">{T.nothing}</p> : (
                <Grid label={T.gains}>
                  {summary.items.map((it) => <ItemSlot key={it.uid} item={it} />)}
                  {runes.map(([id, n]) => <ItemSlot key={id} icon={`icon/rune/${id}`} name={`${DB.runes.get(id)?.name ?? id} 룬`} quality="runeword" count={n} />)}
                  {gems.map(([id, n]) => <ItemSlot key={id} icon={`icon/gem/${id}`} name={DB.gems.get(id)?.name ?? id} quality="magic" count={n} />)}
                </Grid>
              )}
            </Section>
            {v.cards.length > 0 && (
              <Section heading={LABELS.result.cards} aside={rec.school ? <span style={{ color: schoolVar(rec.school) }}>{fill(LABELS.run.schoolPick, { school: DB.schools[rec.school].name })}</span> : undefined}>
                <ul class="rs-result-cards">
                  {v.cards.map((c, i) => (
                    <li key={`${c.id}:${i}`}>
                      <Tooltip tip={() => ({ body: () => <div class={cx('rs-cardtip sh-card', cardFrame(c))}><CardFace def={c} rank={1 + v.cards.slice(0, i).filter((x) => x.id === c.id).length} compact /></div> })}>
                        <span class="rs-result-card" tabIndex={0}><Icon id={`icon/card/${c.id}`} label={c.name} /></span>
                      </Tooltip>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
