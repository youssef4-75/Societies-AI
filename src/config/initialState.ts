import type { MetricKey, Metrics } from '../types';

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

/** Hard cap on |steps| a single card may move a society. */
export const MAX_CARD_STEPS = 6;
/** A metric at or below this fraction of its range is "critical" (pin warning). */
export const CRITICAL_FRACTION = 0.15;
