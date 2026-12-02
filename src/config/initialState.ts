import type { MetricKey, Metrics } from '../types';

export const INITIAL_METRICS: Metrics = {
  compute: 3,
  energy: 5,
  engineers: 3,
  trust: 5,
  governance: 3,
  innovation: 3,
  population: 10,
};

/** Inclusive [min, max] range per metric. */
export const METRIC_RANGES: Record<MetricKey, [number, number]> = {
  compute: [0, 100],
  energy: [0, 100],
  engineers: [0, 100],
  trust: [0, 100],
  governance: [0, 100],
  innovation: [0, 100],
  population: [0, 200],
};

export const METRIC_ORDER: MetricKey[] = [
  'compute',
  'energy',
  'engineers',
  'trust',
  'governance',
  'innovation',
  'population',
];

export const MAX_REROLLS = 3;
export const DICE_COUNT = 5;
