import { METRIC_ORDER } from '../config/initialState';
import { METRIC_LABELS } from '../config/strings';
import type { CardOption, Effect, Metrics } from '../types';
import { diffMetrics } from './effects';
import { evaluateOps } from './handlers/statOps';

export interface EvaluatedOption {
  valid: boolean;
  reasons: string[];
  after: Metrics;
  applied: Effect;
  notes: string[];
  steps: number;
}

/**
 * Card-bundle pipeline for the drawing society:
 * requires → own effects → effectsAll (global events) → spend → move.
 * Shared by reducer and previews so they cannot drift.
 */
export function evaluateOption(metrics: Metrics, option: CardOption): EvaluatedOption {
  const reasons: string[] = [];
  if (option.requires) {
    for (const key of METRIC_ORDER) {
      const need = option.requires[key];
      if (need !== undefined && metrics[key] < need) {
        reasons.push(`Needs ${need} ${METRIC_LABELS[key]}`);
      }
    }
  }
  const own = evaluateOps(metrics, option.effects ?? []);
  reasons.push(...own.shortfalls);
  let after = own.metrics;
  let notes = [...own.notes];
  if (option.effectsAll?.length) {
    const global = evaluateOps(after, option.effectsAll);
    reasons.push(...global.shortfalls);
    after = global.metrics;
    notes = [...notes, ...global.notes];
  }
  after = { ...after };
  if (option.spend) {
    for (const key of METRIC_ORDER) {
      const cost = option.spend[key];
      if (!cost) continue;
      if (after[key] < cost) {
        reasons.push(`Needs ${cost} ${METRIC_LABELS[key]} (has ${after[key]})`);
      } else {
        after[key] -= cost;
      }
    }
  }
  return {
    valid: reasons.length === 0,
    reasons,
    after,
    applied: diffMetrics(metrics, after),
    notes,
    steps: option.steps,
  };
}
