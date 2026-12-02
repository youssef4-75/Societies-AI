import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { CELL_TYPES } from '../../config/cellTypes';
import { CELLS } from '../../config/cells';
import { eraOfCell } from '../../config/eras';
import { MAX_REROLLS, METRIC_ORDER } from '../../config/initialState';
import { COMBO_LABELS, METRIC_LABELS, STRINGS } from '../../config/strings';
import { MULTIPLIERS, computeBonus, detectCombination } from '../../logic/dice';
import { applyEffect } from '../../logic/effects';
import type { Card, Team, TurnState } from '../../types';
import { CardView } from '../CardView';
import { Die } from '../Die';
import { EffectChips } from '../EffectChips';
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
        <span className="deck__mark">S&amp;AI</span>
        <span className="deck__count">{STRINGS.cardsLeft(count)}</span>
      </span>
    </button>
  );
}

/**
 * The drawn card. "hero" = big in the centre (just drawn, or re-opened);
 * otherwise docked small in the bottom-right corner of the board.
 */
export function CardStage({ card, hero, onClick }: { card: Card; hero: boolean; onClick: () => void }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    setShown(false);
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    return () => cancelAnimationFrame(id);
  }, [card.id]);
  const mode = !shown ? 'deckpos' : hero ? 'hero' : 'docked';
  return (
    <>
      <div className={`scrim${hero && shown ? ' scrim--on' : ''}`} onClick={onClick} />
      <div className={`cardstage cardstage--${mode}`} onClick={onClick} role="button" tabIndex={-1} data-no-pan>
        <div className="cardstage__flip">
          <div className="cardstage__back">
            <span>S&amp;AI</span>
          </div>
          <div className="cardstage__front">
            <CardView card={card} />
          </div>
        </div>
        {hero && shown && <div className="tap-hint">{STRINGS.clickToContinue}</div>}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ dice */

interface DiceProps {
  turn: TurnState;
  team: Team;
  onReroll: (i: number) => void;
  onChoose: (i: number) => void;
  onBonusClick: () => void;
}

export function DiceStage({ turn, team, onReroll, onChoose, onBonusClick }: DiceProps) {
  const { step, dice, card } = turn;
  const combo = detectCombination(dice);
  const bonus = card ? computeBonus(card.bonus.amount, combo.power) : 0;
  const centered = step === 'APPLY_BONUS';

  // Per-die roll counters so only the rerolled die tumbles.
  const [rolls, setRolls] = useState<number[]>(() => dice.map(() => 0));
  const prevLeft = useRef(turn.rerollsLeft);
  useEffect(() => {
    if (turn.rerollsLeft < prevLeft.current && turn.lastRerolled !== undefined) {
      const i = turn.lastRerolled;
      setRolls((r) => r.map((v, j) => (j === i ? v + 1 : v)));
    }
    prevLeft.current = turn.rerollsLeft;
  }, [turn.rerollsLeft, turn.lastRerolled]);

  return (
    <>
      <div className={`scrim scrim--dark${centered ? ' scrim--on' : ''}`} onClick={onBonusClick} />
      <div className={`dicestage${centered ? ' dicestage--center' : ''}`} data-no-pan onClick={centered ? onBonusClick : undefined}>
        {centered && card && (
          <div className="bonus">
            <div className="bonus__combo">{COMBO_LABELS[combo.combination]}</div>
            <div className="bonus__mult">×{MULTIPLIERS[combo.power]}</div>
            <div className={`bonus__gain${bonus > 0 ? '' : ' bonus__gain--none'}`}>
              <Icon name={METRIC_ICON[card.bonus.metric]} />
              {bonus > 0 ? `+${bonus}` : '0'} {METRIC_LABELS[card.bonus.metric]}
            </div>
          </div>
        )}
        <div className="dicestage__tray" style={{ ['--team' as string]: team.color }}>
          {dice.map((v, i) => (
            <Die
              key={i}
              value={v}
              rollKey={rolls[i]}
              delay={rolls[i] === 0 ? i * 90 : 0}
              size={centered ? 84 : 66}
              selected={step === 'CHOOSE_DIE' && turn.chosenDie === i}
              disabled={step === 'REROLL' ? turn.rerollsLeft <= 0 : step !== 'CHOOSE_DIE'}
              title={step === 'REROLL' ? 'Reroll this die' : step === 'CHOOSE_DIE' ? STRINGS.moveWith(v) : undefined}
              onClick={step === 'REROLL' ? () => onReroll(i) : step === 'CHOOSE_DIE' ? () => onChoose(i) : undefined}
            />
          ))}
        </div>
        {!centered && (
          <div className="dicestage__info">
            {step === 'REROLL' && (
              <>
                <span className="pips" aria-label={STRINGS.rerollsLeft(turn.rerollsLeft)}>
                  {Array.from({ length: MAX_REROLLS }, (_, i) => (
                    <i key={i} className={i < turn.rerollsLeft ? 'on' : ''} />
                  ))}
                </span>
                <span>{turn.rerollsLeft > 0 ? STRINGS.hints.REROLL : STRINGS.rerollHint(0)}</span>
                <span className="dicestage__mult">
                  {COMBO_LABELS[combo.combination]} <b>×{MULTIPLIERS[combo.power]}</b>
                </span>
              </>
            )}
            {step === 'CHOOSE_DIE' && <span>{STRINGS.hints.CHOOSE_DIE}</span>}
          </div>
        )}
        {centered && <div className="tap-hint">{STRINGS.clickToContinue}</div>}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ landing slip */

export function CellSlip({ team, onApply }: { team: Team; onApply: () => void }) {
  const cell = CELLS[team.position];
  const meta = CELL_TYPES[cell.type];
  const era = eraOfCell(cell.index);
  const utopia = cell.type === 'utopia';
  return (
    <>
      <div className="scrim scrim--on" onClick={onApply} />
      <div className={`slip${utopia ? ' slip--utopia' : ''}`} onClick={onApply} data-no-pan style={{ ['--ink' as string]: meta.ink, ['--paper' as string]: meta.paper }}>
        <div className="slip__stamp">
          <Icon name={meta.icon} /> {meta.label}
        </div>
        <div className="slip__where">
          <Hexagon color={team.color} size={22} /> {team.name} · {STRINGS.position} {cell.index}
          {era ? ` · ${era.name}` : ''}
        </div>
        <h2 className="slip__title">{cell.title}</h2>
        <p className="slip__desc">{cell.description}</p>
        {!utopia && <EffectChips effect={cell.effect} />}
        <div className="tap-hint">{STRINGS.clickToContinue}</div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ hover tooltip */

export function CellTooltip({ index, rect, team, dice }: { index: number; rect: DOMRect; team: Team; dice?: number[] }) {
  const cell = CELLS[index];
  const meta = CELL_TYPES[cell.type];
  const era = eraOfCell(index);
  const { metrics } = applyEffect(team.metrics, cell.effect);
  const changed = METRIC_ORDER.filter((k) => metrics[k] !== team.metrics[k]);
  const below = rect.top < 260;
  const style: CSSProperties = {
    left: Math.min(Math.max(rect.left + rect.width / 2, 170), window.innerWidth - 470),
    top: below ? rect.bottom + 12 : rect.top - 12,
    transform: `translate(-50%, ${below ? '0' : '-100%'})`,
  };
  return (
    <div className="tip" style={style} role="tooltip">
      <div className="tip__head" style={{ color: meta.ink }}>
        <Icon name={meta.icon} /> {meta.label} · {String(index).padStart(2, '0')}
        {era && <span className="tip__era" style={{ background: era.color }}>{era.name}</span>}
      </div>
      <div className="tip__title">{cell.title}</div>
      <p className="tip__desc">{cell.description}</p>
      {dice && <div className="tip__move">{STRINGS.moveWith([...new Set(dice)][0])} →</div>}
      {cell.type !== 'utopia' && cell.type !== 'start' && (
        <>
          <div className="tip__label">{STRINGS.ifYouLandHere}</div>
          {changed.length ? (
            <ul className="tip__changes">
              {changed.map((k) => (
                <li key={k} className={metrics[k] > team.metrics[k] ? 'up' : 'down'}>
                  <Icon name={METRIC_ICON[k]} /> {METRIC_LABELS[k]}
                  <b>
                    {team.metrics[k]} → {metrics[k]}
                  </b>
                </li>
              ))}
            </ul>
          ) : (
            <span className="tip__none">{STRINGS.noEffect}</span>
          )}
        </>
      )}
      {cell.type === 'utopia' && <div className="tip__label">You win the game.</div>}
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
