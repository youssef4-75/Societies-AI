import { CELL_BY_ID, EDGES, NODE_DEPTH } from '../../content/cells';
import { METRIC_LABELS } from '../../content/strings';
import type {
  CellAction,
  Effect,
  Metrics,
  ResolutionPlan,
  StatOp,
  TargetMode,
  Team,
} from '../../types';
import { diffMetrics, evaluateCondition } from '../effects';
import { describeOp, evaluateOps } from './statOps';

/**
 * One handler per CellAction kind, registered in CELL_ACTION_HANDLERS.
 * Events are immediate (no items). Targeted kinds resolve their target from a
 * TargetSpec: chosen by the player, leader, last place, nearest ahead/behind, or random.
 */
export interface CellContext {
  actor: Team;
  teams: Team[];
  target?: Team;
  choiceIndex?: number;
  seed?: number;
  pools?: Record<string, number>;
  closures?: Record<string, boolean>;
}

export interface CellHandler {
  needsTarget(action: CellAction, ctx: CellContext): boolean;
  needsChoice(action: CellAction, ctx: CellContext): boolean;
  evaluate(action: CellAction, ctx: CellContext): ResolutionPlan;
  describe(action: CellAction, ctx: CellContext): string;
}

export function emptyPlan(): ResolutionPlan {
  return {
    statChanges: [],
    positionChanges: [],
    extraTurnChanges: [],
    stuckChanges: [],
    forcedChanges: [],
    scoutChanges: [],
    closureChanges: [],
    poolChanges: [],
    notes: [],
  };
}

const depthOf = (t: Team) => NODE_DEPTH[t.cellId] ?? 0;

export function otherAlive(teams: Team[], actorId: string): Team[] {
  return teams.filter((t) => t.id !== actorId && !t.eliminated);
}

export function resolveTarget(mode: TargetMode, actor: Team, teams: Team[], seed = 0): Team | undefined {
  const cands = otherAlive(teams, actor.id);
  if (!cands.length) return undefined;
  const byDepth = (a: Team, b: Team) => depthOf(a) - depthOf(b) || a.totalSteps - b.totalSteps;
  switch (mode) {
    case 'leader':
      const sorted = [...cands].sort(byDepth); return sorted[sorted.length - 1];
    case 'last':
      return [...cands].sort(byDepth)[0];
    case 'nearestAhead': {
      const ahead = cands.filter((t) => depthOf(t) > depthOf(actor)).sort(byDepth);
      return ahead[0];
    }
    case 'nearestBehind': {
      const behind = cands.filter((t) => depthOf(t) < depthOf(actor)).sort(byDepth);
      return behind[behind.length - 1];
    }
    case 'random':
      return cands[Math.abs(Math.floor(seed)) % cands.length];
    default:
      return undefined; // 'choose' is resolved by the UI selection
  }
}

const targetWords = (mode: TargetMode): string =>
  mode === 'leader'
    ? 'the leading society'
    : mode === 'last'
      ? 'the furthest-behind society'
      : mode === 'nearestAhead'
        ? 'the society just ahead of you'
        : mode === 'nearestBehind'
          ? 'the society just behind you'
          : mode === 'random'
            ? 'a random rival'
            : 'a society you choose';

function statChange(team: Team, after: Metrics): ResolutionPlan['statChanges'][number] {
  return { teamId: team.id, metrics: after, applied: diffMetrics(team.metrics, after) };
}

function applyOpsTo(team: Team, ops: readonly StatOp[]): ResolutionPlan['statChanges'][number] {
  return statChange(team, evaluateOps(team.metrics, ops).metrics);
}

const delta = (metric: Metrics[keyof Metrics] extends never ? never : keyof Metrics, amount: number): StatOp =>
  ({ kind: 'delta', metric, amount }) as StatOp;

function formatDelta(effect: Effect): string {
  const parts = (Object.keys(effect) as (keyof Effect)[])
    .filter((k) => effect[k])
    .map((k) => `${effect[k]! > 0 ? '+' : ''}${effect[k]} ${METRIC_LABELS[k]}`);
  return parts.join(', ') || 'no change';
}

/** Resolves a targeted action's society (UI choice or auto mode). */
function getTarget(
  spec: { mode: TargetMode },
  ctx: CellContext,
): { target?: Team; needsTarget: boolean; targetIds?: string[] } {
  if (spec.mode === 'choose') {
    if (ctx.target && ctx.target.id !== ctx.actor.id && !ctx.target.eliminated) {
      return { target: ctx.target, needsTarget: false };
    }
    return { needsTarget: true, targetIds: otherAlive(ctx.teams, ctx.actor.id).map((t) => t.id) };
  }
  return { target: resolveTarget(spec.mode, ctx.actor, ctx.teams, ctx.seed ?? 0), needsTarget: false };
}

export function effectiveAction(action: CellAction, metrics: Metrics): CellAction {
  if (action.kind !== 'conditional') return action;
  return effectiveAction(evaluateCondition(metrics, action.if) ? action.then : (action.else ?? { kind: 'none' }), metrics);
}

export const CELL_ACTION_HANDLERS: Record<CellAction['kind'], CellHandler> = {
  none: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: () => emptyPlan(),
    describe: () => 'No effect',
  },
  stats: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'stats') {
        const change = applyOpsTo(ctx.actor, action.ops);
        if (Object.keys(change.applied).length) plan.statChanges.push(change);
      }
      return plan;
    },
    describe: (action) => (action.kind === 'stats' ? action.ops.map((o) => describeOp(o)).join(', ') : ''),
  },
  choice: {
    needsTarget: () => false,
    needsChoice: (_a, ctx) => ctx.choiceIndex === undefined,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'choice' || ctx.choiceIndex === undefined) return plan;
      const choice = action.options[ctx.choiceIndex];
      if (!choice) return plan;
      if (choice.ops?.length) {
        const change = applyOpsTo(ctx.actor, choice.ops);
        if (Object.keys(change.applied).length) plan.statChanges.push(change);
      }
      plan.notes.push({ text: `${ctx.actor.name} chose "${choice.label}"`, teamId: ctx.actor.id });
      return plan;
    },
    describe: (action) => (action.kind === 'choice' ? action.options.map((o) => o.label).join(' Â· ') : ''),
  },
  conditional: {
    needsTarget: (action, ctx) => {
      if (action.kind !== 'conditional') return false;
      const branch = effectiveAction(action, ctx.actor.metrics);
      return CELL_ACTION_HANDLERS[branch.kind].needsTarget(branch, ctx);
    },
    needsChoice: (action, ctx) => {
      if (action.kind !== 'conditional') return false;
      const branch = effectiveAction(action, ctx.actor.metrics);
      return CELL_ACTION_HANDLERS[branch.kind].needsChoice(branch, ctx);
    },
    evaluate: (action, ctx) => {
      if (action.kind !== 'conditional') return emptyPlan();
      const branch = effectiveAction(action, ctx.actor.metrics);
      return CELL_ACTION_HANDLERS[branch.kind].evaluate(branch, ctx);
    },
    describe: (action, ctx) => {
      if (action.kind !== 'conditional') return '';
      const branch = effectiveAction(action, ctx.actor.metrics);
      return CELL_ACTION_HANDLERS[branch.kind].describe(branch, ctx);
    },
  },
  shortcut: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'shortcut') {
        plan.positionChanges.push({ teamId: ctx.actor.id, to: action.to });
        plan.notes.push({ text: `${ctx.actor.name} shortcuts to ${CELL_BY_ID[action.to]?.title ?? action.to}`, teamId: ctx.actor.id });
      }
      return plan;
    },
    describe: (action) => (action.kind === 'shortcut' ? `Jump ahead to ${CELL_BY_ID[action.to]?.title ?? action.to}` : ''),
  },
  setback: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'setback') {
        plan.positionChanges.push({ teamId: ctx.actor.id, to: action.to });
        plan.notes.push({ text: `${ctx.actor.name} falls back to ${CELL_BY_ID[action.to]?.title ?? action.to}`, teamId: ctx.actor.id });
      }
      return plan;
    },
    describe: (action) => (action.kind === 'setback' ? `Fall back to ${CELL_BY_ID[action.to]?.title ?? action.to}` : ''),
  },
  repeatMove: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: () => emptyPlan(), // reducer turns this into a second MOVE (Â§6.3)
    describe: () => 'Move forward again by the same distance',
  },
  secretPassage: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'secretPassage') {
        plan.positionChanges.push({ teamId: ctx.actor.id, to: action.to });
        plan.notes.push({ text: `${ctx.actor.name} slips through a secret passage to ${CELL_BY_ID[action.to]?.title ?? action.to}`, teamId: ctx.actor.id });
      }
      return plan;
    },
    describe: (action) => (action.kind === 'secretPassage' ? `Secret passage to ${CELL_BY_ID[action.to]?.title ?? action.to}` : ''),
  },
  pushBack: {
    needsTarget: (action, ctx) => action.kind === 'pushBack' && action.target.mode === 'choose' && !ctx.target,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'pushBack') return plan;
      const { target, needsTarget, targetIds } = getTarget(action.target, ctx);
      if (needsTarget) {
        plan.needsTarget = true;
        plan.targetIds = targetIds;
        return plan;
      }
      if (!target) return plan;
      plan.positionChanges.push({ teamId: target.id, to: target.prevCellId });
      plan.notes.push({
        text: `${ctx.actor.name} sends ${target.name} back to ${CELL_BY_ID[target.prevCellId]?.title ?? target.prevCellId}`,
        teamId: ctx.actor.id,
      });
      return plan;
    },
    describe: (action) => (action.kind === 'pushBack' ? `Send ${targetWords(action.target.mode)} back to before its last move` : ''),
  },
  extraTurn: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'extraTurn') return plan;
      if (!action.if || evaluateCondition(ctx.actor.metrics, action.if)) {
        plan.extraTurnChanges.push({ teamId: ctx.actor.id, extraTurns: ctx.actor.extraTurns + 1 });
        plan.notes.push({ text: `${ctx.actor.name} gains an extra turn`, teamId: ctx.actor.id });
      }
      return plan;
    },
    describe: () => 'Gain an extra turn',
  },
  stuck: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (_a, ctx) => {
      const plan = emptyPlan();
      plan.stuckChanges.push({ teamId: ctx.actor.id, stuckCellId: ctx.actor.cellId });
      plan.notes.push({ text: `${ctx.actor.name} is stuck here until another society arrives`, teamId: ctx.actor.id });
      return plan;
    },
    describe: () => 'You are stuck here until another society lands on this cell',
  },
  tax: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'tax') {
        const change = applyOpsTo(ctx.actor, [delta(action.metric, -action.amount)]);
        plan.statChanges.push(change);
        plan.notes.push({ text: `${ctx.actor.name} pays a tax: ${formatDelta(change.applied)}`, teamId: ctx.actor.id });
      }
      return plan;
    },
    describe: (action) => (action.kind === 'tax' ? `Lose ${action.amount} ${METRIC_LABELS[action.metric]}` : ''),
  },
  leaderPenalty: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'leaderPenalty') return plan;
      const target = resolveTarget('leader', ctx.actor, ctx.teams);
      if (!target) return plan;
      const change = applyOpsTo(target, [delta(action.metric, -action.amount)]);
      plan.statChanges.push(change);
      plan.notes.push({ text: `Leader penalty: ${target.name} loses ${formatDelta(change.applied)}`, teamId: target.id });
      return plan;
    },
    describe: (action) => (action.kind === 'leaderPenalty' ? `The leading society loses ${action.amount} ${METRIC_LABELS[action.metric]}` : ''),
  },
  underdogBoost: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'underdogBoost') return plan;
      const target = resolveTarget('last', ctx.actor, ctx.teams);
      if (!target) return plan;
      const change = applyOpsTo(target, [delta(action.metric, action.amount)]);
      plan.statChanges.push(change);
      plan.notes.push({ text: `Underdog boost: ${target.name} gains ${formatDelta(change.applied)}`, teamId: target.id });
      return plan;
    },
    describe: (action) => (action.kind === 'underdogBoost' ? `The furthest-behind society gains ${action.amount} ${METRIC_LABELS[action.metric]}` : ''),
  },
  duel: {
    needsTarget: (action, ctx) => action.kind === 'duel' && action.target.mode === 'choose' && !ctx.target,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'duel') return plan;
      const { target, needsTarget, targetIds } = getTarget(action.target, ctx);
      if (needsTarget) {
        plan.needsTarget = true;
        plan.targetIds = targetIds;
        return plan;
      }
      if (!target) return plan;
      const a = ctx.actor.metrics[action.metric];
      const b = target.metrics[action.metric];
      if (a === b) {
        plan.notes.push({ text: `Duel tied on ${METRIC_LABELS[action.metric]} â€” nothing changes`, teamId: ctx.actor.id });
        return plan;
      }
      const winner = a > b ? ctx.actor : target;
      const loser = a > b ? target : ctx.actor;
      const winChange = applyOpsTo(winner, [delta(action.metric, action.amount)]);
      const loseChange = applyOpsTo(loser, [delta(action.metric, -action.amount)]);
      plan.statChanges.push(winChange, loseChange);
      plan.notes.push({
        text: `${winner.name} wins the duel and takes ${action.amount} ${METRIC_LABELS[action.metric]} from ${loser.name}`,
        teamId: winner.id,
      });
      return plan;
    },
    describe: (action) =>
      action.kind === 'duel'
        ? `Duel ${targetWords(action.target.mode)} on ${METRIC_LABELS[action.metric]}: higher takes ${action.amount}`
        : '',
  },
  neighborEffect: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'neighborEffect') return plan;
      for (const mode of ['nearestAhead', 'nearestBehind'] as const) {
        const t = resolveTarget(mode, ctx.actor, ctx.teams);
        if (!t) continue;
        const change = applyOpsTo(t, [delta(action.metric, action.amount)]);
        plan.statChanges.push(change);
        plan.notes.push({ text: `${t.name} ${action.amount >= 0 ? 'gains' : 'loses'} ${formatDelta(change.applied)}`, teamId: t.id });
      }
      return plan;
    },
    describe: (action) =>
      action.kind === 'neighborEffect'
        ? `Societies just ahead and just behind ${action.amount >= 0 ? 'gain' : 'lose'} ${Math.abs(action.amount)} ${METRIC_LABELS[action.metric]}`
        : '',
  },
  trade: {
    needsTarget: (action, ctx) => action.kind === 'trade' && action.target.mode === 'choose' && !ctx.target,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'trade') return plan;
      const { target, needsTarget, targetIds } = getTarget(action.target, ctx);
      if (needsTarget) {
        plan.needsTarget = true;
        plan.targetIds = targetIds;
        return plan;
      }
      if (!target) return plan;
      plan.statChanges.push(
        applyOpsTo(ctx.actor, [
          delta(action.giveMetric, -action.giveAmount),
          delta(action.receiveMetric, action.receiveAmount),
        ]),
        applyOpsTo(target, [
          delta(action.giveMetric, action.giveAmount),
          delta(action.receiveMetric, -action.receiveAmount),
        ]),
      );
      plan.notes.push({
        text: `${ctx.actor.name} trades ${action.giveAmount} ${METRIC_LABELS[action.giveMetric]} to ${target.name} for ${action.receiveAmount} ${METRIC_LABELS[action.receiveMetric]}`,
        teamId: ctx.actor.id,
      });
      return plan;
    },
    describe: (action) =>
      action.kind === 'trade'
        ? `Give ${action.giveAmount} ${METRIC_LABELS[action.giveMetric]} to ${targetWords(action.target.mode)}, gain ${action.receiveAmount} ${METRIC_LABELS[action.receiveMetric]}`
        : '',
  },
  passingBonus: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'passingBonus') {
        const change = applyOpsTo(ctx.actor, [delta(action.metric, action.amount)]);
        if (Object.keys(change.applied).length) plan.statChanges.push(change);
      }
      return plan;
    },
    describe: (action) => (action.kind === 'passingBonus' ? `Passing bonus: +${action.amount} ${METRIC_LABELS[action.metric]}` : ''),
  },
  harvest: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'harvest') return plan;
      for (const t of ctx.teams.filter((x) => !x.eliminated)) {
        const amount = t.metrics[action.thresholdMetric] >= action.threshold ? action.highAmount : action.lowAmount;
        if (!amount) continue;
        plan.statChanges.push(applyOpsTo(t, [delta(action.metric, amount)]));
      }
      plan.notes.push({
        text: `Harvest: societies with ${action.threshold}+ ${METRIC_LABELS[action.thresholdMetric]} gain ${action.highAmount} ${METRIC_LABELS[action.metric]}, others ${action.lowAmount}`,
        teamId: ctx.actor.id,
      });
      return plan;
    },
    describe: (action) =>
      action.kind === 'harvest'
        ? `Every society gains ${METRIC_LABELS[action.metric]} (${action.highAmount} if ${action.threshold}+ ${METRIC_LABELS[action.thresholdMetric]}, else ${action.lowAmount})`
        : '',
  },
  redistribution: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'redistribution') return plan;
      const alive = ctx.teams.filter((t) => !t.eliminated);
      if (!alive.length) return plan;
      const avg = alive.reduce((s, t) => s + t.metrics[action.metric], 0) / alive.length;
      for (const t of alive) {
        const d = t.metrics[action.metric] > avg ? -1 : t.metrics[action.metric] < avg ? 1 : 0;
        if (d) plan.statChanges.push(applyOpsTo(t, [delta(action.metric, d)]));
      }
      plan.notes.push({ text: `Redistribution pulls ${METRIC_LABELS[action.metric]} toward the average`, teamId: ctx.actor.id });
      return plan;
    },
    describe: (action) => (action.kind === 'redistribution' ? `All societies move 1 toward the average ${METRIC_LABELS[action.metric]}` : ''),
  },
  tollGate: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind === 'tollGate') {
        const edge = EDGES.find((e) => e.branchFamily === action.branchFamily && e.costMetric);
        plan.notes.push({
          text: edge?.label ?? 'Fork ahead',
          teamId: ctx.actor.id,
        });
      }
      return plan;
    },
    describe: (action) => {
      if (action.kind !== 'tollGate') return '';
      const edge = EDGES.find((e) => e.branchFamily === action.branchFamily && e.costMetric);
      return edge?.label ?? 'Fork ahead';
    },
  },
  forcedRoute: {
    needsTarget: (action, ctx) => action.kind === 'forcedRoute' && action.target.mode === 'choose' && !ctx.target,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'forcedRoute') return plan;
      const { target, needsTarget, targetIds } = getTarget(action.target, ctx);
      if (needsTarget) {
        plan.needsTarget = true;
        plan.targetIds = targetIds;
        return plan;
      }
      if (!target) return plan;
      plan.forcedChanges.push({ teamId: target.id, branchFamily: action.branchFamily });
      plan.notes.push({
        text: `${target.name} must take the ${action.branchFamily.includes('main') ? 'scenic road' : 'shortcut'} at its next fork`,
        teamId: target.id,
      });
      return plan;
    },
    describe: (action) =>
      action.kind === 'forcedRoute'
        ? `Force ${targetWords(action.target.mode)} onto the ${action.branchFamily.includes('main') ? 'scenic road' : 'shortcut'} at its next fork`
        : '',
  },
  scout: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (_a, ctx) => {
      const plan = emptyPlan();
      plan.scoutChanges.push({ teamId: ctx.actor.id, scoutNext: true });
      plan.notes.push({ text: `${ctx.actor.name} scouts the next fork`, teamId: ctx.actor.id });
      return plan;
    },
    describe: () => 'At the next fork, both branches are fully scouted',
  },
  sharedPool: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'sharedPool') return plan;
      const pool = ctx.pools?.[ctx.actor.cellId] ?? 0;
      if (pool > 0) {
        plan.statChanges.push(applyOpsTo(ctx.actor, [delta(action.metric, pool)]));
        plan.poolChanges.push({ cellId: ctx.actor.cellId, amount: 0 });
        plan.notes.push({ text: `${ctx.actor.name} takes ${pool} ${METRIC_LABELS[action.metric]} from the pool`, teamId: ctx.actor.id });
      } else {
        const change = applyOpsTo(ctx.actor, [delta(action.metric, -action.taxAmount)]);
        plan.statChanges.push(change);
        const paid = -(change.applied[action.metric] ?? 0);
        plan.poolChanges.push({ cellId: ctx.actor.cellId, amount: paid });
        plan.notes.push({ text: `${ctx.actor.name} pays ${paid} ${METRIC_LABELS[action.metric]} into the pool`, teamId: ctx.actor.id });
      }
      return plan;
    },
    describe: (action) =>
      action.kind === 'sharedPool' ? `Pool: take what is stored, or pay ${action.taxAmount} ${METRIC_LABELS[action.metric]} into it` : '',
  },
  roadClosure: {
    needsTarget: () => false,
    needsChoice: () => false,
    evaluate: (action, ctx) => {
      const plan = emptyPlan();
      if (action.kind !== 'roadClosure') return plan;
      const already = ctx.closures?.[action.branchFamily];
      plan.closureChanges.push({ branchFamily: action.branchFamily, closed: true });
      plan.notes.push({
        text: already
          ? 'That branch is already closed for the next society'
          : `The ${action.branchFamily.includes('shortcut') ? 'express lift' : 'scenic road'} is closed for the next society at the fork`,
        teamId: ctx.actor.id,
      });
      return plan;
    },
    describe: (action) =>
      action.kind === 'roadClosure'
        ? `Close the ${action.branchFamily.includes('shortcut') ? 'express lift' : 'scenic road'} for the next society at the fork`
        : '',
  },
};

export function evaluateCellAction(
  action: CellAction,
  ctx: CellContext,
  registry: typeof CELL_ACTION_HANDLERS = CELL_ACTION_HANDLERS,
): ResolutionPlan {
  const handler = registry[action.kind];
  if (!handler) throw new Error(`No handler registered for cell action kind "${action.kind}"`);
  return handler.evaluate(action, ctx);
}

export function cellActionHandler(
  action: CellAction,
  registry: typeof CELL_ACTION_HANDLERS = CELL_ACTION_HANDLERS,
): CellHandler {
  return registry[action.kind];
}

export function describeCellAction(action: CellAction, ctx: CellContext): string {
  const eff = effectiveAction(action, ctx.actor.metrics);
  return CELL_ACTION_HANDLERS[eff.kind].describe(eff, ctx);
}
