import { useEffect, useState, type CSSProperties } from 'react';
import { BRAND } from '../../content/brand';
import { CELL_TYPES } from '../../content/cellTypes';
import { CELL_BY_ID } from '../../content/cells';
import { eraOfCell } from '../../content/eras';
import { METRIC_ORDER } from '../../content/initialState';
import { METRIC_LABELS, STRINGS } from '../../content/strings';
import { formatEffect } from '../../logic/effects';
import {
  cellActionHandler,
  describeCellAction,
  evaluateCellAction,
  otherAlive,
} from '../../logic/handlers/cellActions';
import type { Card, Team } from '../../types';
import { CardView } from '../CardView';
import { EffectChips, OpChips } from '../EffectChips';
import { Hexagon } from '../Hexagon';
import { Icon, METRIC_ICON } from '../Icon';

/* ------------------------------------------------------------------ deck + card */

export function DeckPile({ count, canDraw, onDraw }: { count: number; canDraw: boolean; onDraw: () => void }) {
  return (
    <button
      type="button"
      className={`deck${canDraw ? ' deck--ready' : ''}`}
      onClick={onDraw}
      disabled={!canDraw}
      title={canDraw ? STRINGS.hints.DRAW_CARD : STRINGS.deck}
      data-no-pan
    >
      {[0, 1, 2].map((i) => (
        <span key={i} className="deck__card" style={{ transform: `translate(${i * -3}px, ${i * -3}px) rotate(${(i - 1) * 2}deg)` }} />
      ))}
      <span className="deck__face">
        <span className="deck__mark">{BRAND.deckMark}</span>
        <span className="deck__count">{STRINGS.cardsLeft(count)}</span>
      </span>
    </button>
  );
}

/**
 * The drawn card. "hero" = big in the centre (just drawn, or re-opened);
 * otherwise docked small in the bottom-right corner of the board.
 * While hero and interactive, its options are the decision controls.
 */
export function CardStage({
  card,
  hero,
  metrics,
  chosenOptionId,
  onChooseOption,
  onDock,
  onClick,
}: {
  card: Card;
  hero: boolean;
  metrics?: Team['metrics'];
  chosenOptionId?: string;
  onChooseOption?: (optionId: string) => void;
  onDock?: () => void;
  onClick: () => void;
}) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, [card.id]);
  const mode = !shown ? 'deckpos' : hero ? 'hero' : 'docked';
  const interactive = hero && !!onChooseOption;
  return (
    <>
      <div className={`scrim${hero && shown ? ' scrim--on' : ''}`} onClick={onClick} />
      <div className={`cardstage cardstage--${mode}`} onClick={onClick} role="button" tabIndex={-1} data-no-pan>
        <div className="cardstage__flip">
          <div className="cardstage__back">
            <span>{BRAND.deckMark}</span>
          </div>
          <div className="cardstage__front">
            <CardView
              card={card}
              metrics={interactive ? metrics : undefined}
              chosenOptionId={chosenOptionId}
              onChoose={interactive ? onChooseOption : undefined}
            />
          </div>
        </div>
        {interactive && shown && onDock && (
          <button
            type="button"
            className="cardstage__dockbtn"
            onClick={(e) => {
              e.stopPropagation();
              onDock();
            }}
            data-no-pan
          >
            ↓ {STRINGS.seePositions}
          </button>
        )}
        {hero && shown && (
          <div className="tap-hint">{interactive ? STRINGS.chooseOption : STRINGS.clickToContinue}</div>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ route choice */

export interface RouteOptionChoice {
  toCellId: string;
  label: string;
  detail: string;
  cost?: { metric: keyof typeof METRIC_LABELS; amount: number; affordable: boolean };
}

export function RoutePanel({
  team,
  scouted,
  options,
  onChoose,
}: {
  team: Team;
  scouted: boolean;
  options: RouteOptionChoice[];
  onChoose: (toCellId: string) => void;
}) {
  return (
    <>
      <div className="scrim scrim--on" />
      <div className="slip itempanel" data-no-pan>
        <div className="slip__stamp">
          <Icon name="flag" /> {STRINGS.chooseRoute}
        </div>
        <div className="slip__where">
          <Hexagon color={team.color} size={22} /> {team.name}
          {scouted ? ' · ' + STRINGS.scoutedHint : ''}
        </div>
        <div className="targetlist">
          {options.map((opt) => (
            <button
              key={opt.toCellId}
              type="button"
              className="targetbtn"
              disabled={opt.cost !== undefined && !opt.cost.affordable}
              onClick={() => onChoose(opt.toCellId)}
              data-no-pan
            >
              <span>
                <b>{opt.label}</b>
                {opt.cost ? ' — pay ' + opt.cost.amount + ' ' + METRIC_LABELS[opt.cost.metric] + (opt.cost.affordable ? '' : ' (' + STRINGS.needsLabel + ' ' + opt.cost.amount + ')') : ''}
                <br />
                {opt.detail}
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ landing cell */

export function CellPanel({
  team,
  teams,
  step,
  onApply,
  onChooseOption,
  onResolveTarget,
  onDecline,
}: {
  team: Team;
  teams: Team[];
  step: string;
  onApply: () => void;
  onChooseOption: (index: number) => void;
  onResolveTarget: (teamId: string) => void;
  onDecline: () => void;
}) {
  const cell = CELL_BY_ID[team.cellId];
  const meta = CELL_TYPES[cell.type];
  const era = eraOfCell(cell.order);
  const utopia = cell.type === 'utopia';
  const handler = cellActionHandler(cell.action);
  const ctx = { actor: team, teams };
  const needsTarget = step === 'SELECT_TARGET';
  const needsChoice = !utopia && handler.needsChoice(cell.action, ctx);
  const simplePlan = !utopia && !needsTarget && !needsChoice ? evaluateCellAction(cell.action, ctx) : null;
  const simpleDelta = simplePlan?.statChanges.find((c) => c.teamId === team.id)?.applied;

  return (
    <>
      <div className="scrim scrim--on" onClick={needsTarget || needsChoice ? undefined : onApply} />
      <div
        className={`slip${utopia ? ' slip--utopia' : ''}`}
        onClick={needsTarget || needsChoice ? undefined : onApply}
        data-no-pan
        style={{ ['--ink' as string]: meta.ink, ['--paper' as string]: meta.paper }}
      >
        <div className="slip__stamp">
          <Icon name={meta.icon} /> {meta.label}
        </div>
        <div className="slip__where">
          <Hexagon color={team.color} size={22} /> {team.name} · {STRINGS.position} {cell.order}
          {era ? ` · ${era.name}` : ''}
        </div>
        <h2 className="slip__title">{cell.title}</h2>
        <p className="slip__desc">{cell.description}</p>

        {utopia ? (
          <div className="tap-hint">{STRINGS.clickToContinue}</div>
        ) : needsTarget ? (
          <>
            <p className="cellaction">{describeCellAction(cell.action, ctx)}</p>
            <div className="targetlist">
              {otherAlive(teams, team.id).map((t) => {
                const plan = evaluateCellAction(cell.action, { actor: team, teams, target: t });
                const pos = plan.positionChanges.find((p) => p.teamId === t.id);
                const actorChange = plan.statChanges.find((c) => c.teamId === team.id);
                const targetChange = plan.statChanges.find((c) => c.teamId === t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    className="targetbtn"
                    style={{ ['--team' as string]: t.color }}
                    onClick={() => onResolveTarget(t.id)}
                    data-no-pan
                  >
                    <Hexagon color={t.color} size={26} />
                    <span>
                      <b>{t.name}</b> — cell {CELL_BY_ID[t.cellId]?.order}
                      {pos ? ` → ${CELL_BY_ID[pos.to]?.title ?? pos.to}` : ''}
                      {targetChange ? ` · ${formatEffect(targetChange.applied)}` : ''}
                      {actorChange ? ` · you: ${formatEffect(actorChange.applied)}` : ''}
                      {plan.notes.find((n) => n.text.includes('Reservoir') || n.text.includes('Key'))
                        ? ` · ${plan.notes.map((n) => n.text).join('; ')}`
                        : ''}
                    </span>
                  </button>
                );
              })}
            </div>
            <button type="button" className="btn" onClick={onDecline} data-no-pan>
              {STRINGS.decline}
            </button>
          </>
        ) : needsChoice && cell.action.kind === 'choice' ? (
          <>
            <p className="cellaction">{STRINGS.cellChoiceHint}</p>
            <div className="targetlist">
              {cell.action.options.map((opt, i) => (
                <button key={i} type="button" className="targetbtn" onClick={() => onChooseOption(i)} data-no-pan>
                  <span>
                    <b>{opt.label}</b>
                    {opt.ops?.length ? (
                      <>
                        {' '}
                        <OpChips ops={opt.ops} />
                      </>
                    ) : null}
                  </span>
                </button>
              ))}
            </div>
            <button type="button" className="btn" onClick={onDecline} data-no-pan>
              {STRINGS.decline}
            </button>
          </>
        ) : (
          <>
            <p className="cellaction">{describeCellAction(cell.action, ctx)}</p>
            {simpleDelta && Object.keys(simpleDelta).length ? <EffectChips effect={simpleDelta} /> : null}
            <div className="tap-hint">{STRINGS.clickToContinue}</div>
          </>
        )}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ hover tooltip */

export function CellTooltip({
  index,
  rect,
  team,
  teams,
  steps,
}: {
  index: string;
  rect: DOMRect;
  team: Team;
  teams: Team[];
  steps?: number[];
}) {
  const cell = CELL_BY_ID[index];
  const meta = CELL_TYPES[cell.type];
  const era = eraOfCell(cell.order);
  const handler = cellActionHandler(cell.action);
  const ctx = { actor: team, teams };
  const plan = evaluateCellAction(cell.action, ctx);
  const actorChange = plan.statChanges.find((c) => c.teamId === team.id);
  const changed = actorChange ? METRIC_ORDER.filter((k) => actorChange.applied[k]) : [];
  const below = rect.top < 260;
  const style: CSSProperties = {
    left: Math.min(Math.max(rect.left + rect.width / 2, 170), window.innerWidth - 470),
    top: below ? rect.bottom + 12 : rect.top - 12,
    transform: `translate(-50%, ${below ? '0' : '-100%'})`,
  };
  return (
    <div className="tip" style={style} role="tooltip">
      <div className="tip__head" style={{ color: meta.ink }}>
        <Icon name={meta.icon} /> {meta.label} · {String(cell.order).padStart(2, '0')}
        {era && <span className="tip__era" style={{ background: era.color }}>{era.name}</span>}
      </div>
      <div className="tip__title">{cell.title}</div>
      <p className="tip__desc">{cell.description}</p>
      {steps && steps.length > 0 && <div className="tip__move">{STRINGS.moveWith(steps[0])} →</div>}
      {cell.type === 'utopia' && <div className="tip__label">You win the game.</div>}
      {cell.type !== 'utopia' && cell.type !== 'start' && (
        <>
          <div className="tip__label">{STRINGS.ifYouLandHere}</div>
          <p className="tip__desc">{describeCellAction(cell.action, ctx)}</p>
          {changed.length ? (
            <ul className="tip__changes">
              {changed.map((k) => (
                <li key={k} className={actorChange!.applied[k]! > 0 ? 'up' : 'down'}>
                  <Icon name={METRIC_ICON[k]} /> {METRIC_LABELS[k]}
                  <b>
                    {team.metrics[k]} → {actorChange!.metrics[k]}
                  </b>
                </li>
              ))}
            </ul>
          ) : handler.needsTarget(cell.action, ctx) || handler.needsChoice(cell.action, ctx) ? null : (
            <span className="tip__none">{STRINGS.noEffect}</span>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ turn banner */

export function TurnBanner({ team, round, show }: { team: Team; round: number; show: boolean }) {
  return (
    <div className={`banner${show ? ' banner--show' : ''}`} style={{ ['--team' as string]: team.color }} aria-live="polite">
      <div className="banner__band">
        <Hexagon color={team.color} size={54} />
        <div>
          <div className="banner__round">{STRINGS.round(round)}</div>
          <div className="banner__name">{STRINGS.turnOf(team.name)}</div>
        </div>
      </div>
    </div>
  );
}

