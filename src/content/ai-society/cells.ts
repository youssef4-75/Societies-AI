import type { Cell, CellAction, MapEdge, MetricKey, StatOp } from '../../types';
import { BOARD_COLS, ROW_GAP } from './boardLayout';

export const START_ID = 'start';
export const UTOPIA_ID = 'utopia';

const D = (metric: MetricKey, amount: number): StatOp => ({ kind: 'delta', metric, amount });
const CV = (from: MetricKey, to: MetricKey, spend: number, gain: number, times?: number): StatOp => ({
  kind: 'convert',
  from,
  to,
  spend,
  gain,
  times,
});

/**
 * The 100-cell map: a 56-node main route (orders 0â€“55) in an 8Ã—7 snake, with two
 * crossroads. At each fork the scenic branch (part of the main route, free) runs
 * parallel to a 2-node shortcut branch whose fork edge charges a toll; branches
 * reconverge and play continues. 56 main-route nodes + 4 shortcut nodes = 60.
 */
const THEMES = [
  'Research labs open', 'Venture wave', 'Data centers boom', 'Chip shipment', 'Open standards',
  'AI in schools', 'Hospital trials', 'Driverless pilots', 'Robotics grant', 'Ethics board',
  'Model release', 'Grid upgrade', 'Teacher training', 'Farm sensors', 'Rescue drones',
  'Film studio', 'Port logistics', 'Weather satellites', 'Language revival', 'Museum archives',
  'Election integrity', 'Cyber drill', 'Space relay', 'Fusion pilot', 'Global summit',
  'Harbour automation', 'Library digitisation', 'Ocean mapping', 'Clean-energy auction', 'Night schools',
];

/**
 * Precise board shape: the main route snakes through an 8-column grid with
 * ROW_GAP=3 vertical units between rows. The two free integer rows between
 * snake rows host the branch lanes (one per branch), so every tile centre is
 * at least one full grid step (STEP px > TILE px) from every other â€” tiles
 * can never overlap. Board pixel size derives from these coordinates.
 */
const snake = (order: number): [number, number] => {
  const row = Math.floor(order / BOARD_COLS);
  const pos = order % BOARD_COLS;
  const x = row % 2 === 0 ? pos : BOARD_COLS - 1 - pos;
  return [x, -row * ROW_GAP];
};

const fillerAction = (order: number): CellAction => {
  switch (order % 8) {
    case 0: return { kind: 'stats', ops: [D('innovation', 1)] };
    case 1: return { kind: 'stats', ops: [D('engineers', 1)] };
    case 2: return { kind: 'tax', metric: 'innovation', amount: 1 };
    case 3: return { kind: 'stats', ops: [D('governance', 1)] };
    case 4: return { kind: 'stats', ops: [CV('governance', 'engineers', 2, 2)] };
    case 5: return { kind: 'harvest', metric: 'innovation', thresholdMetric: 'engineers', threshold: 5, highAmount: 2, lowAmount: 1 };
    case 6: return {
      kind: 'conditional',
      if: { metric: 'governance', gte: 6 },
      then: { kind: 'stats', ops: [D('compute', 1)] },
      else: { kind: 'stats', ops: [D('innovation', 1)] },
    };
    default: return { kind: 'stats', ops: [D('compute', 1)] };
  }
};

const fallbackDesc = (action: CellAction): string => {
  switch (action.kind) {
    case 'tax': return 'A small tax is due.';
    case 'harvest': return 'Everyone reaps according to skill.';
    case 'conditional': return 'Prepared societies fare better.';
    case 'stats': return 'A modest effect.';
    default: return 'A modest effect.';
  }
};

interface Special { title: string; description: string; action: CellAction }
const SPECIALS: Record<number, Special> = {
  1: { title: 'Research labs open', description: 'Universities choose a focus.', action: { kind: 'choice', options: [{ label: 'Train researchers', ops: [D('engineers', 2)] }, { label: 'Chase ideas', ops: [D('innovation', 1)] }] } },
  2: { title: 'Angel investors', description: 'Backers demand their cut.', action: { kind: 'tax', metric: 'innovation', amount: 1 } },
  3: { title: 'Community pool', description: 'First visitor pays in; the next takes the pool.', action: { kind: 'sharedPool', metric: 'innovation', taxAmount: 2 } },
  4: { title: 'Mutual aid', description: 'The lagging society catches a lift.', action: { kind: 'underdogBoost', metric: 'engineers', amount: 2 } },
  11: { title: 'Toll gate A', description: 'Scenic road free â€” tunnel costs 2 Innovation.', action: { kind: 'tollGate', branchFamily: 'c1-shortcut' } },
  12: { title: 'Fork A â€” scenic', description: 'Skilled societies reap more.', action: { kind: 'harvest', metric: 'innovation', thresholdMetric: 'engineers', threshold: 5, highAmount: 2, lowAmount: 1 } },
  13: { title: 'Shortcut', description: 'A service tunnel skips ahead.', action: { kind: 'shortcut', to: 'n20' } },
  14: { title: 'Trade deal', description: 'Swap governance for ideas.', action: { kind: 'trade', giveMetric: 'governance', giveAmount: 2, receiveMetric: 'innovation', receiveAmount: 2, target: { mode: 'choose' } } },
  15: { title: 'Duel of ideas', description: 'Compare Innovation with a rival.', action: { kind: 'duel', metric: 'innovation', amount: 1, target: { mode: 'choose' } } },
  16: { title: 'Shared campus', description: 'Governance is pulled toward the average.', action: { kind: 'redistribution', metric: 'governance' } },
  17: { title: 'Front-runner tax', description: 'The leader pays for the spectacle.', action: { kind: 'leaderPenalty', metric: 'innovation', amount: 2 } },
  18: { title: 'Scenic pass', description: 'Passing this way earns goodwill.', action: { kind: 'passingBonus', metric: 'governance', amount: 1 } },
  20: { title: 'Idea falls', description: 'A lucky insight spreads.', action: { kind: 'stats', ops: [D('innovation', 2)] } },
  21: { title: 'Detour order', description: 'Force a rival onto the scenic road at the next fork.', action: { kind: 'forcedRoute', branchFamily: 'c2-main', target: { mode: 'choose' } } },
  22: { title: 'Summit invitation', description: 'An extra turn at the table.', action: { kind: 'extraTurn' } },
  24: { title: 'Safety review', description: 'Prepared societies fare better.', action: { kind: 'conditional', if: { metric: 'governance', gte: 6 }, then: { kind: 'stats', ops: [D('compute', 1)] }, else: { kind: 'stats', ops: [D('governance', -1)] } } },
  28: { title: 'Echo path', description: 'Walk the same distance once more.', action: { kind: 'repeatMove' } },
  29: { title: 'Rival review', description: 'A random rival is duel-checked.', action: { kind: 'duel', metric: 'innovation', amount: 1, target: { mode: 'random' } } },
  30: { title: 'Audit fee', description: 'An audit costs governance.', action: { kind: 'tax', metric: 'governance', amount: 1 } },
  31: { title: 'Harvest season', description: 'Everyone reaps according to skill.', action: { kind: 'harvest', metric: 'innovation', thresholdMetric: 'engineers', threshold: 5, highAmount: 2, lowAmount: 1 } },
  32: { title: 'Neighbourly visit', description: 'Both neighbours gain engineers.', action: { kind: 'neighborEffect', metric: 'engineers', amount: 1 } },
  33: { title: 'Scout tower', description: 'Survey both branches at the next fork.', action: { kind: 'scout' } },
  34: { title: 'Roadworks', description: 'The express lift is closed for the next society.', action: { kind: 'roadClosure', branchFamily: 'c2-shortcut' } },
  35: { title: 'Toll gate B', description: 'Scenic road free â€” express lift costs 3 Governance.', action: { kind: 'tollGate', branchFamily: 'c2-shortcut' } },
  36: { title: 'Fork B â€” scenic', description: 'Both neighbours gain engineers.', action: { kind: 'neighborEffect', metric: 'engineers', amount: 1 } },
  37: { title: 'Redistribution', description: 'Governance is pulled toward the average.', action: { kind: 'redistribution', metric: 'governance' } },
  38: { title: 'Breakdown', description: 'Stuck here until another society arrives.', action: { kind: 'stuck' } },
  39: { title: 'Summit invitation', description: 'An extra turn at the table.', action: { kind: 'extraTurn' } },
  44: { title: 'Rival setback', description: 'Send a rival back to before its last move.', action: { kind: 'pushBack', target: { mode: 'choose' } } },
  50: { title: 'Breakdown', description: 'Stuck here until another society arrives.', action: { kind: 'stuck' } },
  52: { title: 'The last mile', description: 'Choose where to invest.', action: { kind: 'choice', options: [{ label: 'Strengthen rules', ops: [D('governance', 2)] }, { label: 'Back new ideas', ops: [D('innovation', 2)] }] } },
  53: { title: 'Scenic pass', description: 'Passing this way earns goodwill.', action: { kind: 'passingBonus', metric: 'engineers', amount: 1 } },
  54: { title: 'Final rules', description: 'Last laws before the finish.', action: { kind: 'stats', ops: [D('governance', 1)] } },
};

/** Branch detour coordinates: scenic lane north of the fork row, shortcut lane south. */
const branchGrid = (kind: 'mainA' | 'shortA' | 'mainB' | 'shortB', i: number): [number, number] => {
  // Dedicated integer lane rows between snake rows (no fractional offsets):
  // Fork A (row y=-3): scenic lane y=-4 westward, tunnel lane y=-5 westward.
  // Fork B (row y=-12): scenic lane y=-13 eastward, lift lane y=-14 eastward.
  if (kind === 'mainA') return [4 - i, -4];
  if (kind === 'shortA') return [4 - i, -5];
  if (kind === 'mainB') return [4 + i, -13];
  return [4 + i, -14];
};

function buildCells(): Cell[] {
  const cells: Cell[] = [];
  const mainId = (order: number) =>
    order === 0 ? START_ID : order === 55 ? UTOPIA_ID : order === 12 ? 'a1' : order === 13 ? 'a2' : order === 14 ? 'a3' : order === 15 ? 'a4'
      : order === 36 ? 'b1' : order === 37 ? 'b2' : order === 38 ? 'b3' : `n${order}`;
  for (let order = 0; order <= 55; order++) {
    const id = mainId(order);
    const special = SPECIALS[order];
    const action = special?.action ?? (order === 0 || order === 55 ? { kind: 'none' } : fillerAction(order));
    let grid = snake(order);
    if (order >= 12 && order <= 15) grid = branchGrid('mainA', order - 12);
    if (order >= 36 && order <= 38) grid = branchGrid('mainB', order - 36);
    cells.push({
      id,
      order,
      grid,
      type: ['a1', 'b1'].includes(id) ? 'milestone' : order === 0 ? 'start' : order === 55 ? 'utopia' : special ? (order === 11 || order === 35 ? 'policy' : order % 5 === 2 ? 'crisis' : order % 3 === 0 ? 'boom' : 'neutral') : order % 4 === 0 ? 'boom' : order % 6 === 3 ? 'crisis' : 'neutral',
      title: special?.title ?? THEMES[order % THEMES.length],
      description: special?.description ?? fallbackDesc(action),
      action,
    });
  }
  // Shortcut branch nodes (not on the main route).
  cells.push(
    { id: 'x1', order: 12, grid: branchGrid('shortA', 0), type: 'milestone', title: 'Fork A â€” tunnel', description: 'Passing this way earns goodwill.', action: { kind: 'passingBonus', metric: 'governance', amount: 1 } },
    { id: 'x2', order: 13, grid: branchGrid('shortA', 1), type: 'policy', title: 'Detour sign', description: 'Force a rival onto the scenic road at the next fork.', action: { kind: 'forcedRoute', branchFamily: 'c1-main', target: { mode: 'choose' } } },
    { id: 'y1', order: 36, grid: branchGrid('shortB', 0), type: 'milestone', title: 'Fork B â€” lift', description: 'A hidden link to the other branch.', action: { kind: 'secretPassage', to: 'a3' } },
    { id: 'y2', order: 37, grid: branchGrid('shortB', 1), type: 'crisis', title: 'Dead end', description: 'Back to the toll gate.', action: { kind: 'setback', to: 'n35' } },
  );
  return cells;
}

export const CELLS: Cell[] = buildCells();
export const CELL_BY_ID: Record<string, Cell> = Object.fromEntries(CELLS.map((c) => [c.id, c]));

const mainRouteId = (order: number) => CELLS[order].id; // first 96 entries are the main route in order

function branchFamilyFor(fromOrder: number, _toOrder: number): string {
  if (fromOrder >= 11 && fromOrder < 16) return 'c1-main';
  if (fromOrder >= 35 && fromOrder < 39) return 'c2-main';
  return 'main';
}

export const EDGES: MapEdge[] = [
  ...Array.from({ length: 55 }, (_, i) => ({
    from: mainRouteId(i),
    to: mainRouteId(i + 1),
    branchFamily: branchFamilyFor(i, i + 1),
    ...(i === 11 ? { label: 'Scenic road â€” free' } : {}),
    ...(i === 35 ? { label: 'Scenic road â€” free' } : {}),
  })),
  { from: 'n11', to: 'x1', branchFamily: 'c1-shortcut', label: 'Tunnel â€” pay 2 Innovation', costMetric: 'innovation', costAmount: 2 },
  { from: 'x1', to: 'x2', branchFamily: 'c1-shortcut' },
  { from: 'x2', to: 'n16', branchFamily: 'c1-shortcut' },
  { from: 'n35', to: 'y1', branchFamily: 'c2-shortcut', label: 'Express lift â€” pay 3 Governance', costMetric: 'governance', costAmount: 3 },
  { from: 'y1', to: 'y2', branchFamily: 'c2-shortcut' },
  { from: 'y2', to: 'n39', branchFamily: 'c2-shortcut' },
];

/** Shortest-path depth from Start, for leader/last-place comparisons. */
export const NODE_DEPTH: Record<string, number> = (() => {
  const depth: Record<string, number> = { [START_ID]: 0 };
  const queue = [START_ID];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of EDGES) {
      if (e.from !== id) continue;
      if (depth[e.to] === undefined) {
        depth[e.to] = depth[id] + 1;
        queue.push(e.to);
      }
    }
  }
  return depth;
})();

export function outgoingEdges(fromId: string): MapEdge[] {
  return EDGES.filter((e) => e.from === fromId);
}

export function incomingEdges(toId: string): MapEdge[] {
  return EDGES.filter((e) => e.to === toId);
}

/** All cells reachable in exactly |steps| moves (positional highlighting). Fork tolls prune branches. */
export function reachableInSteps(fromId: string, steps: number, metrics: Record<string, number>): Set<string> {
  const results = new Set<string>();
  if (steps === 0) {
    results.add(fromId);
    return results;
  }
  const dir = steps > 0 ? 1 : -1;
  const walk = (id: string, remaining: number, current: Record<string, number>) => {
    if (remaining === 0) {
      results.add(id);
      return;
    }
    const edges = dir > 0 ? outgoingEdges(id) : incomingEdges(id);
    for (const e of edges) {
      const nextId = dir > 0 ? e.to : e.from;
      let nextMetrics = current;
      if (dir > 0 && e.costMetric && e.costAmount) {
        if (current[e.costMetric] < e.costAmount) continue;
        nextMetrics = { ...current, [e.costMetric]: current[e.costMetric] - e.costAmount };
      }
      walk(nextId, remaining - 1, nextMetrics);
    }
  };
  walk(fromId, Math.abs(steps), { ...metrics });
  return results;
}

const ACTION_KINDS: CellAction['kind'][] = [
  'none', 'stats', 'choice', 'conditional', 'shortcut', 'setback', 'repeatMove', 'secretPassage',
  'pushBack', 'extraTurn', 'stuck', 'tax', 'leaderPenalty', 'underdogBoost', 'duel', 'neighborEffect',
  'trade', 'passingBonus', 'harvest', 'redistribution', 'tollGate', 'forcedRoute', 'scout',
  'sharedPool', 'roadClosure',
];

function validateAction(action: CellAction, where: string): void {
  if (!ACTION_KINDS.includes(action.kind)) throw new Error(`cells.ts: ${where}: unknown action kind "${action.kind}"`);
  if ((action.kind === 'shortcut' || action.kind === 'setback' || action.kind === 'secretPassage') && !CELL_BY_ID[action.to]) {
    throw new Error(`cells.ts: ${where}: unknown destination "${action.to}"`);
  }
  if (action.kind === 'conditional') {
    validateAction(action.then, where);
    if (action.else) validateAction(action.else, where);
  }
}

/** Throws if the map is misconfigured. Called in dev. */
export function validateCells(cells: Cell[] = CELLS, edges: MapEdge[] = EDGES): void {
  const ids = new Set(cells.map((c) => c.id));
  if (ids.size !== cells.length) throw new Error('cells.ts: duplicate cell ids');
  if (!ids.has(START_ID)) throw new Error('cells.ts: missing start cell');
  if (!ids.has(UTOPIA_ID)) throw new Error('cells.ts: missing utopia cell');
  for (const e of edges) {
    if (!ids.has(e.from) || !ids.has(e.to)) throw new Error(`cells.ts: edge ${e.from}â†’${e.to} references unknown cell`);
  }
  const seenGrid = new Set<string>();
  for (const c of cells) {
    const key = `${c.grid[0]},${c.grid[1]}`;
    if (seenGrid.has(key)) throw new Error(`cells.ts: cell ${c.id} overlaps another cell at grid ${key}`);
    seenGrid.add(key);
    validateAction(c.action, `cell ${c.id}`);
    if (c.id !== UTOPIA_ID && !edges.some((e) => e.from === c.id)) {
      throw new Error(`cells.ts: cell ${c.id} has no outgoing edge`);
    }
  }
}
