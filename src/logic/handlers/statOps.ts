import { METRIC_LABELS } from '../../content/strings';
import type { Effect, MetricKey, Metrics, StatOp } from '../../types';
import { clampMetric, diffMetrics, evaluateCondition } from '../effects';

/**
 * One handler per StatOp kind. Adding a new op kind = write one handler here and
 * add one registry entry (see todo.md Â§2). `evaluateOps` never branches on kind.
 */
export interface StatOpHandler {
  /** Applies the op to a snapshot; returns the new snapshot (clamped for touched metrics). */
  apply(metrics: Metrics, op: StatOp, registry: typeof STAT_OP_HANDLERS): Metrics;
  /** Player-facing one-line description, e.g. for chips, previews and logs. */
  describe(op: StatOp): string;
}

function withMetric(metrics: Metrics, key: MetricKey, value: number): Metrics {
  return { ...metrics, [key]: clampMetric(key, value) };
}

export const STAT_OP_HANDLERS: Record<StatOp['kind'], StatOpHandler> = {
  delta: {
    apply: (m, op) => (op.kind === 'delta' ? withMetric(m, op.metric, m[op.metric] + op.amount) : m),
    describe: (op) =>
      op.kind === 'delta' ? `${op.amount > 0 ? '+' : ''}${op.amount} ${METRIC_LABELS[op.metric]}` : '',
  },
  convert: {
    apply: (m, op) => {
      if (op.kind !== 'convert') return m;
      const times = op.times ?? 1;
      const spendable = Math.floor(m[op.from] / op.spend);
      const n = Math.max(0, Math.min(times, spendable));
      if (n === 0) return m;
      let next = withMetric(m, op.from, m[op.from] - op.spend * n);
      next = withMetric(next, op.to, next[op.to] + op.gain * n);
      return next;
    },
    describe: (op) =>
      op.kind === 'convert'
        ? `Convert ${op.spend} ${METRIC_LABELS[op.from]} â†’ +${op.gain} ${METRIC_LABELS[op.to]}` +
          ((op.times ?? 1) > 1 ? ` (Ã—${op.times})` : '')
        : '',
  },
  multiply: {
    apply: (m, op) =>
      op.kind === 'multiply' ? withMetric(m, op.metric, Math.floor(m[op.metric] * op.factor)) : m,
    describe: (op) =>
      op.kind === 'multiply' ? `${METRIC_LABELS[op.metric]} Ã—${op.factor}` : '',
  },
  scaleBy: {
    apply: (m, op) => {
      if (op.kind !== 'scaleBy') return m;
      const raw = Math.floor(m[op.basedOn] / op.per);
      const gain = op.cap !== undefined ? Math.min(raw, op.cap) : raw;
      return withMetric(m, op.metric, m[op.metric] + gain);
    },
    describe: (op) =>
      op.kind === 'scaleBy'
        ? `+1 ${METRIC_LABELS[op.metric]} per ${op.per} ${METRIC_LABELS[op.basedOn]}` +
          (op.cap !== undefined ? ` (max +${op.cap})` : '')
        : '',
  },
  swap: {
    apply: (m, op) =>
      op.kind === 'swap'
        ? { ...m, [op.a]: clampMetric(op.a, m[op.b]), [op.b]: clampMetric(op.b, m[op.a]) }
        : m,
    describe: (op) =>
      op.kind === 'swap' ? `Swap ${METRIC_LABELS[op.a]} â†” ${METRIC_LABELS[op.b]}` : '',
  },
  setAtLeast: {
    apply: (m, op) =>
      op.kind === 'setAtLeast' ? withMetric(m, op.metric, Math.max(m[op.metric], op.value)) : m,
    describe: (op) =>
      op.kind === 'setAtLeast' ? `Raise ${METRIC_LABELS[op.metric]} to at least ${op.value}` : '',
  },
  conditional: {
    apply: (m, op, registry) => {
      if (op.kind !== 'conditional') return m;
      const branch = evaluateCondition(m, op.if) ? op.then : (op.else ?? []);
      return evaluateOps(m, branch, registry).metrics;
    },
    describe: (op) =>
      op.kind === 'conditional'
        ? `If ${describeConditionInner(op.if)}, apply ${op.then.map((o) => describeOp(o)).join(', ')}`
        : '',
  },
};

function describeConditionInner(cond: Extract<StatOp, { kind: 'conditional' }>['if']): string {
  // Local mirror of describeCondition to keep handler descriptions self-contained.
  if ('metricIsHighest' in cond) return `${METRIC_LABELS[cond.metricIsHighest]} is highest`;
  if ('metricIsLowest' in cond) return `${METRIC_LABELS[cond.metricIsLowest]} is lowest`;
  const parts: string[] = [];
  if (cond.gte !== undefined) parts.push(`â‰¥ ${cond.gte}`);
  if (cond.lte !== undefined) parts.push(`â‰¤ ${cond.lte}`);
  return `${METRIC_LABELS[cond.metric]} ${parts.join(' and ')}`;
}

export function describeOp(op: StatOp, registry: typeof STAT_OP_HANDLERS = STAT_OP_HANDLERS): string {
  return registry[op.kind].describe(op);
}

export interface EvaluateOpsResult {
  metrics: Metrics;
  /** Net beforeâ†’after delta of the whole op list. */
  applied: Effect;
  notes: string[];
  /**
   * Authored conversions that could not run at their full `times` count.
   * Card options treat these as affordability failures; mandatory cell/item
   * effects simply apply whatever fraction they can.
   */
  shortfalls: string[];
}

/**
 * Applies ops in order, clamping after every op (handlers clamp what they touch).
 * The conditional handler recurses through the same registry parameter.
 */
export function evaluateOps(
  metrics: Metrics,
  ops: readonly StatOp[],
  registry: typeof STAT_OP_HANDLERS = STAT_OP_HANDLERS,
): EvaluateOpsResult {
  let current = { ...metrics };
  const notes: string[] = [];
  const shortfalls: string[] = [];
  for (const op of ops) {
    const handler = registry[op.kind];
    if (!handler) throw new Error(`No handler registered for stat op kind "${op.kind}"`);
    if (op.kind === 'convert') {
      const desired = op.times ?? 1;
      const affordable = Math.floor(current[op.from] / op.spend);
      if (affordable < desired) {
        shortfalls.push(
          `Convert needs ${op.spend * desired} ${METRIC_LABELS[op.from]} (has ${current[op.from]})`,
        );
      }
    }
    const before = current;
    current = handler.apply(current, op, registry);
    const d = diffMetrics(before, current);
    const entries = Object.entries(d);
    if (entries.length) {
      notes.push(
        `${handler.describe(op)} (${entries
          .map(([k, v]) => `${(v as number) > 0 ? '+' : ''}${v} ${METRIC_LABELS[k as MetricKey]}`)
          .join(', ')})`,
      );
    }
  }
  return { metrics: current, applied: diffMetrics(metrics, current), notes, shortfalls };
}
