import type { MetricKey, Metrics } from '../../types';

export const INITIAL_METRICS: Metrics = {
  compute: 3,
  engineers: 3,
  governance: 3,
  innovation: 3,
  population: 10,
};

/** Inclusive [min, max] range per metric. */
export const METRIC_RANGES: Record<MetricKey, [number, number]> = {
  compute: [0, 20],
  engineers: [0, 20],
  governance: [0, 20],
  innovation: [0, 20],
  population: [0, 60],
};

export const METRIC_ORDER: MetricKey[] = [
  'compute',
  'engineers',
  'governance',
  'innovation',
  'population',
];

/** Fate stones rolled per turn; one chosen stone decides movement. */
export const STONE_COUNT = 5;
export const MAX_REROLLS = 3;
/** A metric at or below this fraction of its range is "critical" (pin warning). */
export const CRITICAL_FRACTION = 0.15;
