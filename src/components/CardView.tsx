import { METRIC_LABELS, STRINGS } from '../config/strings';
import type { Card } from '../types';
import { EffectChips } from './EffectChips';
import { Icon, METRIC_ICON } from './Icon';

interface Props {
  card: Card;
  hideBonus?: boolean;
  className?: string;
}

/** A printed "archive card": year stamp, serif title, event and dice bonus. */
export function CardView({ card, hideBonus, className }: Props) {
  return (
    <article className={`acard${className ? ` ${className}` : ''}`}>
      <div className="acard__edge" />
      <header className="acard__head">
        <span className="acard__no">No. {card.id.replace(/\D/g, '') || '00'}</span>
        {card.year && <span className="acard__stamp">{card.year}</span>}
      </header>
      <h2 className="acard__title">{card.title}</h2>
      <p className="acard__desc">{card.description}</p>
      <div className="acard__rule" />
      <section className="acard__section">
        <div className="acard__label">{STRINGS.eventLabel}</div>
        <p className="acard__event">“{card.event.text}”</p>
        <EffectChips effect={card.event.effect} />
      </section>
      {!hideBonus && (
        <section className="acard__section acard__bonus">
          <div className="acard__label">{STRINGS.bonusLabel}</div>
          <span className="acard__bonusline">
            <Icon name={METRIC_ICON[card.bonus.metric]} />
            +{card.bonus.amount} {METRIC_LABELS[card.bonus.metric]} <i>× dice multiplier</i>
          </span>
        </section>
      )}
    </article>
  );
}
