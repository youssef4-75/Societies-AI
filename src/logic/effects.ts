import { METRIC_ORDER, METRIC_RANGES } from '../config/initialState';
import { METRIC_LABELS } from '../config/strings';
import type { Effect, MetricKey, Metrics } from '../types';

export function clampMetric(key: MetricKey, value: number): number {
  const [min, max] = METRIC_RANGES[key];
  return Math.max(min, Math.min(max, value));
}

/**
 * Applies signed deltas, clamping every metric to its range.
 * Returns the new metrics and the delta that was *actually* applied after clamping.
 */
export function applyEffect(metrics: Metrics, effect: Effect): { metrics: Metrics; applied: Effect } {
  const next = { ...metrics };
  const applied: Effect = {};
  for (const key of METRIC_ORDER) {
    const d = effect[key];
    if (!d) continue;
    next[key] = clampMetric(key, metrics[key] + d);
    const real = next[key] - metrics[key];
    if (real !== 0) applied[key] = real;
  }
  return { metrics: next, applied };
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
