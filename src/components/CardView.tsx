import { METRIC_ORDER } from '../content/initialState';
import { METRIC_LABELS, STRINGS } from '../content/strings';
import { formatEffect } from '../logic/effects';
import { describeOp } from '../logic/handlers/statOps';
import { evaluateOption } from '../logic/options';
import type { Card, Metrics } from '../types';

interface Props {
  card: Card;
  /** When set (and onChoose given), options render as selectable step-first rows with net previews. */
  metrics?: Metrics;
  chosenOptionId?: string;
  onChoose?: (optionId: string) => void;
  className?: string;
}

const choiceBadge = (index: number) => String.fromCharCode(65 + index);

/**
 * Compact decision card: title, one-line stakes, then one slim row per option â€”
 * a steps badge, the choice label, and a single-line net result. No detail
 * paragraphs or chip stacks, so the scaled hero card (and the docked re-open)
 * always fit on stage without scrolling.
 */
export function CardView({ card, metrics, chosenOptionId, onChoose, className }: Props) {
  return (
    <article className={`acard${className ? ` ${className}` : ''}`}>
      <div className="acard__edge" />
      <header className="acard__head">
        <span className="acard__no">No. {card.id.replace(/\D/g, '') || '00'}</span>
        {card.year && <span className="acard__stamp">{card.year}</span>}
        {card.category && <span className="acard__cat">{card.category}</span>}
      </header>
      <h2 className="acard__title">{card.title}</h2>
      <p className="acard__desc">{card.description}</p>
      <div className="acard__rule" />
      <section className="acard__section">
        <div className="acard__label">{STRINGS.eventLabel}</div>
        {card.options.map((option, optionIndex) => {
          const evaluated = metrics ? evaluateOption(metrics, option) : null;
          const chosen = chosenOptionId === option.id;
          const disabled = evaluated ? !evaluated.valid : false;
          const reqText = option.requires
            ? METRIC_ORDER.filter((k) => option.requires?.[k])
                .map((k) => `Needs â‰¥${option.requires![k]} ${METRIC_LABELS[k]}`)
                .join(' Â· ')
            : null;
          const subtitle = evaluated
            ? disabled
              ? evaluated.reasons.join(' Â· ')
              : [reqText, formatEffect(evaluated.applied)].filter(Boolean).join(' Â· ')
            : option.effects?.length
              ? [reqText, option.effects.map((op) => describeOp(op)).join(' Â· ')].filter(Boolean).join(' Â· ')
              : (reqText ?? STRINGS.noEffect);
          const body = (
            <>
              <span className="acard__steps">{choiceBadge(optionIndex)}</span>
              <span className="acard__optmain">
                <span className="acard__optlabel">{option.label}</span>
                <span className={`acard__optsub${disabled ? ' is-reason' : ''}`}>{subtitle}</span>
              </span>
            </>
          );
          if (onChoose) {
            return (
              <button
                key={option.id}
                type="button"
                className={`acard__opt acard__opt--row${chosen ? ' is-chosen' : ''}`}
                disabled={disabled}
                onClick={(e) => {
                  e.stopPropagation();
                  onChoose(option.id);
                }}
                data-no-pan
              >
                {body}
              </button>
            );
          }
          return (
            <div key={option.id} className={`acard__opt acard__opt--row${chosen ? ' is-chosen' : ''}`}>
              {body}
            </div>
          );
        })}
      </section>
    </article>
  );
}
