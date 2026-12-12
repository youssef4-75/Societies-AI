import { METRIC_ORDER, METRIC_RANGES } from '../content/initialState';
import { METRIC_LABELS } from '../content/strings';
import type { Condition, Effect, MetricKey, Metrics } from '../types';

export function clampMetric(key: MetricKey, value: number): number {
  const [min, max] = METRIC_RANGES[key];
  return Math.max(min, Math.min(max, value));
}

export function clampMetrics(metrics: Metrics): Metrics {
  const next = { ...metrics };
  for (const key of METRIC_ORDER) next[key] = clampMetric(key, next[key]);
  return next;
}

/** Net delta between two metric snapshots (only non-zero entries). */
export function diffMetrics(before: Metrics, after: Metrics): Effect {
  const applied: Effect = {};
  for (const key of METRIC_ORDER) {
    const d = after[key] - before[key];
    if (d !== 0) applied[key] = d;
  }
  return applied;
}

/** Legacy signed-delta application, expressed through the ops engine's clamping. */
export function applyEffect(metrics: Metrics, effect: Effect): { metrics: Metrics; applied: Effect } {
  const next = { ...metrics };
  for (const key of METRIC_ORDER) {
    const d = effect[key];
    if (!d) continue;
    next[key] = clampMetric(key, metrics[key] + d);
  }
  return { metrics: next, applied: diffMetrics(metrics, next) };
}

export function isEmptyEffect(effect: Effect): boolean {
  return METRIC_ORDER.every((k) => !effect[k]);
}

export function formatEffect(effect: Effect): string {
  const parts = METRIC_ORDER.filter((k) => effect[k]).map((k) => {
    const v = effect[k]!;
    return `${v > 0 ? '+' : ''}${v} ${METRIC_LABELS[k]}`;
  });
  return parts.length ? parts.join(', ') : 'no change';
}

export function evaluateCondition(metrics: Metrics, cond: Condition): boolean {
  if ('metricIsHighest' in cond) {
    return METRIC_ORDER.every((k) => metrics[k] <= metrics[cond.metricIsHighest]);
  }
  if ('metricIsLowest' in cond) {
    return METRIC_ORDER.every((k) => metrics[k] >= metrics[cond.metricIsLowest]);
  }
  const v = metrics[cond.metric];
  if (cond.gte !== undefined && v < cond.gte) return false;
  if (cond.lte !== undefined && v > cond.lte) return false;
  return true;
}

export function describeCondition(cond: Condition): string {
  if ('metricIsHighest' in cond) return `${METRIC_LABELS[cond.metricIsHighest]} is your highest metric`;
  if ('metricIsLowest' in cond) return `${METRIC_LABELS[cond.metricIsLowest]} is your lowest metric`;
  const parts: string[] = [];
  if (cond.gte !== undefined) parts.push(`â‰¥ ${cond.gte}`);
  if (cond.lte !== undefined) parts.push(`â‰¤ ${cond.lte}`);
  return `${METRIC_LABELS[cond.metric]} ${parts.join(' and ')}`;
}
