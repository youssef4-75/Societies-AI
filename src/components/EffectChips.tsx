import { METRIC_ORDER } from '../config/initialState';
import { METRIC_LABELS, STRINGS } from '../config/strings';
import type { Effect } from '../types';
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
              {v > 0 ? '+' : '−'}
              {Math.abs(v)}
            </b>
            {METRIC_LABELS[k]}
          </span>
        );
      })}
    </span>
  );
}
