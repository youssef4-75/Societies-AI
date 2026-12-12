import { METRIC_ORDER } from '../content/initialState';
import { METRIC_LABELS, STRINGS } from '../content/strings';
import { describeOp } from '../logic/handlers/statOps';
import type { CardOption, Effect, MetricKey, StatOp } from '../types';
import { Icon, METRIC_ICON } from './Icon';

export function EffectChips({ effect, emptyText = STRINGS.noEffect }: { effect: Effect; emptyText?: string }) {
  const keys = METRIC_ORDER.filter((k) => effect[k]);
  if (!keys.length) return <span className="chip chip--neutral">{emptyText}</span>;
  return (
    <span className="chips">
      {keys.map((k, i) => {
        const v = effect[k]!;
        return (
          <span key={k} className={`chip ${v > 0 ? 'chip--up' : 'chip--down'}`} style={{ animationDelay: `${i * 70}ms` }}>
            <Icon name={METRIC_ICON[k]} />
            <b>
              {v > 0 ? '+' : 'âˆ’'}
              {Math.abs(v)}
            </b>
            {METRIC_LABELS[k]}
          </span>
        );
      })}
    </span>
  );
}

/** Human-readable chips for a list of stat operations (card/cell content). */
export function OpChips({ ops }: { ops: StatOp[] }) {
  if (!ops.length) return <span className="chip chip--neutral">{STRINGS.noEffect}</span>;
  return (
    <span className="chips">
      {ops.map((op, i) => (
        <span key={i} className="chip chip--neutral" style={{ animationDelay: `${i * 70}ms` }}>
          {describeOp(op)}
        </span>
      ))}
    </span>
  );
}

/** Chips for an option's requirements and spend (affordability at a glance). */
export function CostChips({ option }: { option: CardOption }) {
  const req = METRIC_ORDER.filter((k) => option.requires?.[k]) as MetricKey[];
  const spend = METRIC_ORDER.filter((k) => option.spend?.[k]) as MetricKey[];
  if (!req.length && !spend.length) return null;
  return (
    <span className="chips">
      {req.map((k) => (
        <span key={`r-${k}`} className="chip chip--req">
          <Icon name={METRIC_ICON[k]} /> {STRINGS.needsLabel} {option.requires![k]} {METRIC_LABELS[k]}
        </span>
      ))}
      {spend.map((k) => (
        <span key={`s-${k}`} className="chip chip--down">
          <Icon name={METRIC_ICON[k]} /> âˆ’{option.spend![k]} {METRIC_LABELS[k]}
        </span>
      ))}
    </span>
  );
}
