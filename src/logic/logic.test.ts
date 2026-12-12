import { describe, expect, it } from 'vitest';
import { CELLS, EDGES, START_ID, outgoingEdges, validateCells } from '../content/cells';
import { DECK } from '../content/cards';
import { INITIAL_METRICS, MAX_REROLLS, METRIC_ORDER, STONE_COUNT } from '../content/initialState';
import { detectCombination, rerollOneStone, rollStones } from './fateStones';
import { cellActionHandler, evaluateCellAction, CELL_ACTION_HANDLERS } from './handlers/cellActions';
import { evaluateOps, STAT_OP_HANDLERS } from './handlers/statOps';
import { evaluateOption } from './options';
import { drawCard, newDeck } from './deck';
import { createRng } from './random';
import { distributePlayers, mergeNames, parseNamesFile, redistributePlayers } from './teams';
import { computeGeometry, elbowPoint, pointsAreUnique } from './layout';
import { ERAS } from '../content/eras';
import { gameReducer, initialGameState, type Action } from './reducer';
import type { Card, GameState, Metrics, StatOp, Team } from '../types';

const POST_INTRO: Metrics = { ...INITIAL_METRICS, compute: 4, engineers: 4, innovation: 4 };

function mkTeam(id: string, cellId: string, metrics: Partial<Metrics> = {}, extra: Partial<Team> = {}): Team {
  return {
    id,
    name: id,
    color: '#000',
    colorName: 'X',
    players: [],
    metrics: { ...POST_INTRO, ...metrics },
    cellId,
    prevCellId: START_ID,
    totalSteps: 0,
    eliminated: false,
    hasWon: false,
    stuckCellId: null,
    forcedBranchId: null,
    scoutNext: false,
    extraTurns: 0,
    ...extra,
  };
}

describe('stat ops engine', () => {
  it('clamps to ranges (0â€“20 / population 0â€“60) and reports net deltas', () => {
    const m: Metrics = { ...INITIAL_METRICS, governance: 18, engineers: 1, population: 55 };
    const { metrics, applied } = evaluateOps(m, [
      { kind: 'delta', metric: 'governance', amount: 5 },
      { kind: 'delta', metric: 'engineers', amount: -4 },
      { kind: 'delta', metric: 'population', amount: 20 },
    ]);
    expect(metrics.governance).toBe(20);
    expect(metrics.engineers).toBe(0);
    expect(metrics.population).toBe(60);
    expect(applied).toEqual({ governance: 2, engineers: -1, population: 5 });
  });

  it('convert caps at authored times; shortfall reported', () => {
    const r = evaluateOps({ ...POST_INTRO, governance: 5 }, [
      { kind: 'convert', from: 'governance', to: 'compute', spend: 3, gain: 2, times: 2 },
    ]);
    expect(r.metrics.governance).toBe(2);
    expect(r.metrics.compute).toBe(6);
    expect(r.shortfalls.length).toBe(1);
  });

  it('multiply floors, scaleBy caps, swap, setAtLeast, conditional branches', () => {
    const base: Metrics = { ...POST_INTRO, innovation: 5, engineers: 9, compute: 7 };
    expect(evaluateOps(base, [{ kind: 'multiply', metric: 'innovation', factor: 0.5 }]).metrics.innovation).toBe(2);
    expect(
      evaluateOps(base, [{ kind: 'scaleBy', metric: 'compute', basedOn: 'engineers', per: 3, cap: 2 }]).metrics.compute,
    ).toBe(9);
    const swapped = evaluateOps(base, [{ kind: 'swap', a: 'innovation', b: 'compute' }]).metrics;
    expect(swapped.innovation).toBe(7);
    expect(swapped.compute).toBe(5);
    expect(evaluateOps(base, [{ kind: 'setAtLeast', metric: 'engineers', value: 12 }]).metrics.engineers).toBe(12);
    const cond: StatOp = {
      kind: 'conditional',
      if: { metric: 'governance', gte: 5 },
      then: [{ kind: 'delta', metric: 'innovation', amount: -1 }],
      else: [{ kind: 'delta', metric: 'innovation', amount: -3 }],
    };
    expect(evaluateOps({ ...base, governance: 6 }, [cond]).metrics.innovation).toBe(4);
    expect(evaluateOps({ ...base, governance: 3 }, [cond]).metrics.innovation).toBe(2);
  });

  it('does not mutate input; test-only handler plugs in via the registry', () => {
    const m = { ...POST_INTRO };
    evaluateOps(m, [{ kind: 'delta', metric: 'compute', amount: 2 }]);
    expect(m.compute).toBe(POST_INTRO.compute);
    const custom = {
      ...STAT_OP_HANDLERS,
      delta: {
        apply: (metrics: Metrics, op: StatOp) =>
          op.kind === 'delta' ? { ...metrics, [op.metric]: metrics[op.metric] + op.amount * 2 } : metrics,
        describe: () => 'double',
      },
    };
    expect(evaluateOps({ ...POST_INTRO }, [{ kind: 'delta', metric: 'compute', amount: 1 }], custom as never).metrics.compute).toBe(
      POST_INTRO.compute + 2,
    );
  });
});

describe('card options', () => {
  it('canonical data-center hub: convert governance twice into infrastructure', () => {
    const hub = DECK.find((c) => c.id === 'c01')!.options.find((o) => o.id === 'hub')!;
    const r = evaluateOption({ ...POST_INTRO, governance: 9, compute: 6 }, hub);
    expect(r.valid).toBe(true);
    expect(r.after.governance).toBe(3);
    expect(r.after.compute).toBe(10); // 6 + 4 converted, nothing spent
    expect(r.applied).toEqual({ governance: -6, compute: 4 });
  });

  it('reports affordability reasons (conversion shortfall and spend)', () => {
    const hub = DECK.find((c) => c.id === 'c01')!.options.find((o) => o.id === 'hub')!;
    const r = evaluateOption({ ...POST_INTRO, governance: 5, compute: 6 }, hub);
    expect(r.valid).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/Governance/);
  });

  it('every card has a start-affordable option; global cards exist', () => {
    for (const card of DECK) {
      expect(card.options.some((o) => evaluateOption(POST_INTRO, o).valid)).toBe(true);
    }
    expect(DECK.filter((c) => c.global).length).toBeGreaterThanOrEqual(4);
    expect(DECK.length).toBe(40);
  });
});

describe('fate stones', () => {
  it('rolls STONE_COUNT values 1-6 and rerolls exactly one', () => {
    const stones = rollStones(createRng(42));
    expect(stones).toHaveLength(STONE_COUNT);
    stones.forEach((v) => expect(v >= 1 && v <= 6).toBe(true));
    for (let seed = 0; seed < 20; seed++) {
      const next = rerollOneStone(stones, 2, createRng(seed));
      expect(next.filter((_, i) => i !== 2)).toEqual(stones.filter((_, i) => i !== 2));
    }
    expect(MAX_REROLLS).toBe(3);
  });

  it('detects combinations, amounts and highlighted stones', () => {
    expect(detectCombination([2, 2, 5, 5, 5])).toMatchObject({ combination: 'fullHouse', amount: 3, highlighted: [0, 1, 2, 3, 4] });
    expect(detectCombination([4, 4, 4, 1, 6])).toMatchObject({ combination: 'threeOfAKind', amount: 2, highlighted: [0, 1, 2] });
    expect(detectCombination([3, 3, 3, 3, 3])).toMatchObject({ combination: 'fiveOfAKind', amount: 4 });
    expect(detectCombination([1, 2, 3, 4, 5]).combination).toBe('largeStraight');
    expect(detectCombination([1, 2, 3, 4, 6]).combination).toBe('smallStraight');
    expect(detectCombination([2, 2, 5, 6, 1]).combination).toBe('pair');
    expect(detectCombination([1, 3, 5, 6, 2]).combination).toBe('none');
  });
});

describe('card balance', () => {
  it('no option is strictly dominated in start or rich states', () => {
    const states: Metrics[] = [
      POST_INTRO,
      { compute: 12, engineers: 12, governance: 12, innovation: 12, population: 20 },
    ];
    const violations: string[] = [];
    for (const metrics of states) {
      for (const card of DECK) {
        const evals = card.options.map((o) => ({ o, r: evaluateOption(metrics, o) }));
        for (const a of evals) {
          for (const b of evals) {
            if (a.o.id === b.o.id || !a.r.valid || !b.r.valid) continue;
            const netA = METRIC_ORDER.map((m) => a.r.after[m] - metrics[m]);
            const netB = METRIC_ORDER.map((m) => b.r.after[m] - metrics[m]);
            const reqA = METRIC_ORDER.map((m) => a.o.requires?.[m] ?? 0);
            const reqB = METRIC_ORDER.map((m) => b.o.requires?.[m] ?? 0);
            if (
              netA.every((v, i) => v >= netB[i]) &&
              netA.some((v, i) => v > netB[i]) &&
              reqA.every((v, i) => v <= reqB[i])
            ) {
              violations.push(`${card.id}: "${b.o.label}" dominated by "${a.o.label}"`);
            }
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });
});

describe('team distribution & name import', () => {
  it('is balanced (Â±1), keeps everyone, reshuffle differs', () => {
    for (let n = 4; n <= 23; n++) {
      const players = Array.from({ length: n }, (_, i) => `P${i}`);
      const groups = distributePlayers(players, createRng(n));
      const sizes = groups.map((g) => g.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      expect(groups.flat().sort()).toEqual([...players].sort());
    }
    const players = Array.from({ length: 9 }, (_, i) => `P${i}`);
    const a = distributePlayers(players, createRng(1));
    expect(JSON.stringify(redistributePlayers(players, a, createRng(3)).map((g) => [...g].sort()))).not.toBe(
      JSON.stringify(a.map((g) => [...g].sort())),
    );
  });

  it('parses one name per line and merges case-insensitively', () => {
    const names = parseNamesFile('ï»¿Amina\r\n  Bilal \n\nchloe\namina\n');
    expect(names).toEqual(['Amina', 'Bilal', 'chloe', 'amina']);
    expect(mergeNames(['Chloe'], names).players).toEqual(['Chloe', 'Amina', 'Bilal']);
  });
});

describe('board graph', () => {
  it('has unique points, edges cover every non-utopia cell, eras cover orders 0â€“21', () => {
    const geo = computeGeometry();
    expect(Object.keys(geo.points)).toHaveLength(CELLS.length);
    expect(CELLS).toHaveLength(60);
    expect(pointsAreUnique(geo)).toBe(true);
    expect(geo.segments).toHaveLength(EDGES.length);
    // Every road is routable with only horizontal/vertical legs (no diagonals).
    for (const seg of geo.segments) {
      const m = elbowPoint(seg.a, seg.b);
      const aligned = (p: {x:number;y:number}, q: {x:number;y:number}) => p.x === q.x || p.y === q.y;
      expect(aligned(seg.a, m)).toBe(true);
      expect(aligned(m, seg.b)).toBe(true);
    }
    // No two tile centres closer than a tile width (no overlap, ever).
    const pts = Object.values(geo.points);
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        expect(d).toBeGreaterThanOrEqual(112);
      }
    }
    // Board size derives from cell coordinates (grows with the map).
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    expect(geo.width).toBe(Math.max(...xs) - Math.min(...xs) + 112 + 520);
    expect(geo.height).toBe(Math.max(...ys) - Math.min(...ys) + 112 + 520);
    for (let i = 0; i <= 54; i++) {
      expect(ERAS.filter((e) => i >= e.from && i <= e.to)).toHaveLength(1);
    }
  });

  it('validates the map and rejects bad boards', () => {
    expect(() => validateCells()).not.toThrow();
    expect(() => validateCells(CELLS.slice(1))).toThrow();
    expect(() => validateCells(CELLS, [])).toThrow();
  });

  it('every cell action kind is registered; destinations exist', () => {
    const kinds = new Set<string>();
    const walk = (a: (typeof CELLS)[number]['action']) => {
      kinds.add(a.kind);
      if (a.kind === 'conditional') {
        walk(a.then);
        if (a.else) walk(a.else);
      }
    };
    CELLS.forEach((c) => walk(c.action));
    for (const k of kinds) expect(k in CELL_ACTION_HANDLERS).toBe(true);
  });
});

describe('deck', () => {
  it('shuffles deterministically and reshuffles discard when empty', () => {
    const a = newDeck(DECK, createRng(7));
    expect(a.map((c) => c.id)).toEqual(newDeck(DECK, createRng(7)).map((c) => c.id));
    expect(a.map((c) => c.id).sort()).toEqual(DECK.map((c) => c.id).sort());
    const rng = createRng(3);
    let r = drawCard(DECK.slice(0, 2), DECK.slice(2, 5), rng);
    r = drawCard(r.deck, r.discard, rng);
    r = drawCard(r.deck, r.discard, rng);
    expect(r.reshuffled).toBe(true);
  });
});

describe('cell handlers (unit)', () => {
  it('duel transfers from lower to higher; tie does nothing', () => {
    const actor = mkTeam('a', 'c1', { innovation: 6 });
    const rival = mkTeam('b', 'c2', { innovation: 3 });
    const plan = evaluateCellAction({ kind: 'duel', metric: 'innovation', amount: 1, target: { mode: 'choose' } }, {
      actor,
      teams: [actor, rival],
      target: rival,
    });
    expect(plan.statChanges.find((c) => c.teamId === 'a')?.applied).toEqual({ innovation: 1 });
    expect(plan.statChanges.find((c) => c.teamId === 'b')?.applied).toEqual({ innovation: -1 });
    const tie = evaluateCellAction({ kind: 'duel', metric: 'innovation', amount: 1, target: { mode: 'choose' } }, {
      actor,
      teams: [actor, mkTeam('b', 'c2', { innovation: 6 })],
      target: mkTeam('b', 'c2', { innovation: 6 }),
    });
    expect(tie.statChanges).toHaveLength(0);
  });

  it('leader penalty hits the furthest-ahead rival; underdog boost helps the last', () => {
    const actor = mkTeam('a', 'c2');
    const leader = mkTeam('lead', 'n40', { innovation: 5 });
    const last = mkTeam('last', START_ID, { engineers: 1 });
    const mid = mkTeam('mid', 'n4');
    const teams = [actor, leader, last, mid];
    const lp = evaluateCellAction({ kind: 'leaderPenalty', metric: 'innovation', amount: 2 }, { actor, teams });
    expect(lp.statChanges[0].teamId).toBe('lead');
    expect(lp.statChanges[0].applied).toEqual({ innovation: -2 });
    const ub = evaluateCellAction({ kind: 'underdogBoost', metric: 'engineers', amount: 2 }, { actor, teams });
    expect(ub.statChanges[0].teamId).toBe('last');
    expect(ub.statChanges[0].applied).toEqual({ engineers: 2 });
  });

  it('neighbor effect hits just ahead and just behind only', () => {
    const actor = mkTeam('a', 'n30'); // depth 30
    const ahead = mkTeam('ahead', 'n31'); // depth 31
    const behind = mkTeam('behind', 'n29'); // depth 29
    const far = mkTeam('far', START_ID);
    const plan = evaluateCellAction({ kind: 'neighborEffect', metric: 'engineers', amount: 1 }, {
      actor,
      teams: [actor, ahead, behind, far],
    });
    expect(plan.statChanges.map((c) => c.teamId).sort()).toEqual(['ahead', 'behind']);
  });

  it('trade swaps the two amounts with the chosen partner', () => {
    const actor = mkTeam('a', 'c1', { governance: 5, innovation: 1 });
    const partner = mkTeam('b', 'c2', { governance: 1, innovation: 4 });
    const plan = evaluateCellAction(
      { kind: 'trade', giveMetric: 'governance', giveAmount: 2, receiveMetric: 'innovation', receiveAmount: 2, target: { mode: 'choose' } },
      { actor, teams: [actor, partner], target: partner },
    );
    expect(plan.statChanges.find((c) => c.teamId === 'a')?.applied).toEqual({ governance: -2, innovation: 2 });
    expect(plan.statChanges.find((c) => c.teamId === 'b')?.applied).toEqual({ governance: 2, innovation: -2 });
  });

  it('harvest scales by own threshold metric; redistribution pulls to average', () => {
    const rich = mkTeam('rich', 'c1', { engineers: 6, innovation: 1 });
    const poor = mkTeam('poor', 'c2', { engineers: 2, innovation: 1 });
    const hv = evaluateCellAction(
      { kind: 'harvest', metric: 'innovation', thresholdMetric: 'engineers', threshold: 5, highAmount: 2, lowAmount: 1 },
      { actor: rich, teams: [rich, poor] },
    );
    expect(hv.statChanges.find((c) => c.teamId === 'rich')?.applied).toEqual({ innovation: 2 });
    expect(hv.statChanges.find((c) => c.teamId === 'poor')?.applied).toEqual({ innovation: 1 });

    const t1 = mkTeam('t1', 'c1', { governance: 10 });
    const t2 = mkTeam('t2', 'c2', { governance: 2 });
    const t3 = mkTeam('t3', 'c3', { governance: 3 });
    const rd = evaluateCellAction({ kind: 'redistribution', metric: 'governance' }, { actor: t1, teams: [t1, t2, t3] });
    expect(rd.statChanges.find((c) => c.teamId === 't1')?.applied).toEqual({ governance: -1 });
    expect(rd.statChanges.find((c) => c.teamId === 't2')?.applied).toEqual({ governance: 1 });
  });

  it('extensibility: test-only cell handler plugs in via the registry', () => {
    const actor = mkTeam('a', 'c1');
    const custom = {
      ...CELL_ACTION_HANDLERS,
      none: {
        needsTarget: () => false,
        needsChoice: () => false,
        evaluate: (_a: unknown, ctx: { actor: Team }) => ({
          statChanges: [{ teamId: ctx.actor.id, metrics: { ...ctx.actor.metrics, innovation: 9 }, applied: { innovation: 5 } }],
          positionChanges: [],
          extraTurnChanges: [],
          stuckChanges: [],
          forcedChanges: [],
          scoutChanges: [],
          closureChanges: [],
          poolChanges: [],
          notes: [],
        }),
        describe: () => 'custom',
      },
    };
    const plan = evaluateCellAction({ kind: 'none' }, { actor, teams: [actor] }, custom as never);
    expect(plan.statChanges[0].metrics.innovation).toBe(9);
  });
});

// ---- reducer helpers ----

function run(state: GameState, ...actions: Action[]): GameState {
  return actions.reduce(gameReducer, state);
}

const add = (name: string): Action => ({ type: 'ADD_PLAYER', name });

function playingState(): GameState {
  return run(
    initialGameState(),
    { type: 'GO_PLAYERS' },
    ...['Ana', 'Ben', 'Cy', 'Dee', 'Eve'].map(add),
    { type: 'FORM_TEAMS', seed: 1 },
    { type: 'CONFIRM_TEAMS' },
    { type: 'SET_TEAM_NAMES', names: ['A', 'B', 'C', 'D'] },
    { type: 'APPLY_INTRO' },
    { type: 'APPLY_INTRO' },
    { type: 'START_PLAYING', seed: 2 },
  );
}

function chooseRoute(s: GameState): GameState {
  const team = s.teams[s.activeTeamIndex];
  const dir = (s.turn.moveDirection ?? 1) as 1 | -1;
  const edges = (dir > 0 ? outgoingEdges(team.cellId) : []).filter(
    (e) => e.branchFamily !== s.turn.closedBranchId && !s.closures[e.branchFamily],
  );
  const affordable = edges.filter((e) => !e.costMetric || team.metrics[e.costMetric] >= (e.costAmount ?? 0));
  const preferred = affordable.find((e) => e.branchFamily.includes('main')) ?? affordable[0] ?? edges[0];
  return gameReducer(s, { type: 'CHOOSE_ROUTE', toCellId: dir > 0 ? preferred.to : preferred.from });
}

function resolveTurn(s: GameState): GameState {
  for (let guard = 0; guard < 80; guard++) {
    if (s.turn.step === 'MOVE') {
      s = gameReducer(s, { type: 'MOVE_STEP' });
    } else if (s.turn.step === 'ROUTE_CHOICE') {
      s = chooseRoute(s);
    } else if (s.turn.step === 'SELECT_TARGET') {
      const team = s.teams[s.activeTeamIndex];
      const cell = CELLS.find((c) => c.id === team.cellId)!;
      const plan = evaluateCellAction(cell.action, { actor: team, teams: s.teams, pools: s.pools, closures: s.closures });
      s = gameReducer(s, { type: 'RESOLVE_CELL_TARGET', teamId: plan.targetIds![0] });
    } else if (s.turn.step === 'CELL_EVENT') {
      const team = s.teams[s.activeTeamIndex];
      const cell = CELLS.find((c) => c.id === team.cellId)!;
      if (cellActionHandler(cell.action).needsChoice(cell.action, { actor: team, teams: s.teams })) {
        s = gameReducer(s, { type: 'CHOOSE_CELL_OPTION', index: 0 });
      } else {
        s = gameReducer(s, { type: 'APPLY_CELL' });
      }
    } else {
      break;
    }
    if (s.phase === 'ENDED') break;
  }
  return s;
}

function playDrawnCard(s: GameState): GameState {
  s = gameReducer(s, { type: 'DRAW_CARD', seed: 5 });
  expect(s.turn.step).toBe('SHOW_CARD');
  const team = s.teams[s.activeTeamIndex];
  const option = s.turn.card!.options.find((o) => evaluateOption(team.metrics, o).valid)!;
  s = gameReducer(s, { type: 'CHOOSE_OPTION', optionId: option.id });
  expect(s.turn.step).toBe('ROLL');
  s = gameReducer(s, { type: 'ROLL', seed: 6 });
  expect(s.turn.step).toBe('REROLL');
  s = gameReducer(s, { type: 'STOP_REROLL' });
  if (s.turn.step === 'BONUS_CHOICE') s = gameReducer(s, { type: 'APPLY_BONUS', metric: 'governance' });
  s = gameReducer(s, { type: 'CHOOSE_STONE', index: 0 });
  s = gameReducer(s, { type: 'CONFIRM_MOVE' });
  return resolveTurn(s);
}

const simpleCard = (id: string, _steps: number, effects: StatOp[] = []): Card => ({
  id,
  title: `Test ${id}`,
  description: 'test',
  options: [{ id: 'only', label: 'Go', effects }],
});

function atCell(s: GameState, teamIdx: number, cellId: string, extra: Partial<Team> = {}): GameState {
  return {
    ...s,
    teams: s.teams.map((t, i) => (i === teamIdx ? { ...t, cellId, ...extra } : t)),
  };
}

describe('reducer', () => {
  it('requires 4 players and unique names; intro applies once', () => {
    let s = run(initialGameState(), { type: 'GO_PLAYERS' }, add('a'), add('A'));
    expect(run(s, { type: 'FORM_TEAMS', seed: 1 }).phase).toBe('PLAYERS');
    s = run(s, add('b'), add('c'), add('d'), { type: 'FORM_TEAMS', seed: 1 }, { type: 'CONFIRM_TEAMS' });
    expect(run(s, { type: 'SET_TEAM_NAMES', names: ['x', 'X', 'y', 'z'] }).phase).toBe('NAMING');
    s = run(s, { type: 'SET_TEAM_NAMES', names: ['A', 'B', 'C', 'D'] }, { type: 'APPLY_INTRO' }, { type: 'APPLY_INTRO' });
    expect(s.teams[0].metrics.compute).toBe(INITIAL_METRICS.compute + 1);
    expect(s.teams[0].cellId).toBe(START_ID);
  });

  it('plays a full drawn turn and passes to the next team', () => {
    let s = playDrawnCard(playingState());
    expect(s.turn.step).toBe('END_TURN');
    s = gameReducer(s, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(1);
    expect(s.turn.step).toBe('DRAW_CARD');
  });

  it('canonical hub: conversion first, then stones decide the move to the tunnel', () => {
    let s = playingState();
    const card = DECK.find((c) => c.id === 'c01')!;
    s = {
      ...atCell(s, 0, 'n8', { metrics: { ...POST_INTRO, governance: 9, compute: 6 } }),
      deck: [card],
      discard: [],
      turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 },
    };
    s = run(s, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'hub' });
    expect(s.teams[0].metrics.governance).toBe(3); // 9 - 6 converted
    expect(s.teams[0].metrics.compute).toBe(10); // 6 + 4 gained, no per-step spend
    expect(s.turn.step).toBe('ROLL'); // cards no longer decide movement
    s = { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', stones: [4, 1, 1, 1, 1], chosenStone: 0 } };
    s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    s = gameReducer(s, { type: 'MOVE_STEP' }); // n8 -> n9
    s = gameReducer(s, { type: 'MOVE_STEP' }); // -> n10
    s = gameReducer(s, { type: 'MOVE_STEP' }); // -> n11 toll gate
    s = gameReducer(s, { type: 'MOVE_STEP' }); // fork pauses
    expect(s.turn.step).toBe('ROUTE_CHOICE');
    s = gameReducer(s, { type: 'CHOOSE_ROUTE', toCellId: 'x1' });
    expect(s.teams[0].metrics.innovation).toBe(POST_INTRO.innovation - 2); // tunnel toll
    s = resolveTurn(s); // landing on x1 pays its passing bonus as the cell effect
    expect(s.teams[0].cellId).toBe('x1');
    expect(s.teams[0].metrics.governance).toBe(4); // 3 + 1 passing bonus
    expect(s.turn.step).toBe('END_TURN');
  });

  it('passing bonus pays mid-move without ending the move there', () => {
    let s = playingState();
    s = {
      ...atCell(s, 0, 'n11'),
      deck: [simpleCard('pass', 2)],
      discard: [],
      turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 },
    };
    const govBefore = s.teams[0].metrics.governance;
    s = run(s, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'only' });
    s = { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', stones: [2, 1, 1, 1, 1], chosenStone: 0 } };
    s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    s = gameReducer(s, { type: 'MOVE_STEP' }); // fork pause
    expect(s.turn.step).toBe('ROUTE_CHOICE');
    s = gameReducer(s, { type: 'CHOOSE_ROUTE', toCellId: 'x1' }); // passes x1 (step 1 of 2)
    expect(s.teams[0].metrics.governance).toBe(govBefore + 1);
    expect(s.turn.step).toBe('MOVE');
  });

  it('road closure forces the scenic branch and is consumed once', () => {
    let s = playingState();
    s = {
      ...atCell(s, 0, 'n33'),
      deck: [simpleCard('three', 3)],
      discard: [],
      turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 },
      closures: { 'c2-shortcut': true },
    };
    s = run(s, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'only' });
    s = { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', stones: [3, 1, 1, 1, 1], chosenStone: 0 } };
    s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    s = resolveTurn(s); // n33 -> n34 -> n35 toll -> fork auto-routes main (b1)
    expect(s.teams[0].cellId).toBe('b1');
    expect(s.closures['c2-shortcut']).toBeUndefined();
  });

  it('shortcut jumps ahead and the destination cell then applies; setback does not apply', () => {
    let s = playingState();
    s = { ...atCell(s, 0, 'a2'), turn: { step: 'CELL_EVENT', moveStepsTaken: 0, stones: [], rerollsLeft: 3 } };
    s = gameReducer(s, { type: 'APPLY_CELL' });
    expect(s.teams[0].cellId).toBe('n20');
    expect(s.turn.step).toBe('CELL_EVENT'); // destination (repeatMove) presented, not skipped

    s = { ...atCell(playingState(), 0, 'y2'), turn: { step: 'CELL_EVENT', stones: [], rerollsLeft: 3 } };
    s = gameReducer(s, { type: 'APPLY_CELL' });
    expect(s.teams[0].cellId).toBe('n35');
    expect(s.turn.step).toBe('END_TURN'); // fallback cell does NOT apply
  });

  it('shared pool: first visitor pays in, next takes the pool', () => {
    let s = playingState();
    s = { ...atCell(s, 0, 'n3'), turn: { step: 'CELL_EVENT', stones: [], rerollsLeft: 3 } };
    const innov0 = s.teams[0].metrics.innovation;
    s = gameReducer(s, { type: 'APPLY_CELL' });
    expect(s.teams[0].metrics.innovation).toBe(innov0 - 2);
    expect(s.pools['n3']).toBe(2);
    s = { ...atCell(s, 1, 'n3'), activeTeamIndex: 1, turn: { step: 'CELL_EVENT', stones: [], rerollsLeft: 3 } };
    const innov1 = s.teams[1].metrics.innovation;
    s = gameReducer(s, { type: 'APPLY_CELL' });
    expect(s.teams[1].metrics.innovation).toBe(innov1 + 2);
    expect(s.pools['n3']).toBe(0);
  });

  it('stuck society skips turns until another society lands on its cell', () => {
    let s = playingState();
    s = { ...atCell(s, 0, 'b3'), turn: { step: 'CELL_EVENT', stones: [], rerollsLeft: 3 } };
    s = gameReducer(s, { type: 'APPLY_CELL' });
    expect(s.teams[0].stuckCellId).toBe('b3');
    // Rotation reaches stuck team 0 from team 3: skipped.
    s = { ...s, activeTeamIndex: 3, turn: { step: 'END_TURN', stones: [], rerollsLeft: 3 } };
    s = gameReducer(s, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(1);
    // Team 1 moves onto b3 -> releases team 0.
    s = {
      ...atCell(s, 1, 'b2'),
      activeTeamIndex: 1,
      deck: [simpleCard('step', 1)],
      discard: [],
      turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 },
    };
    s = run(s, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'only' });
        s = { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', stones: [1, 2, 3, 4, 5], chosenStone: 0 } };
        s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    s = resolveTurn(s);
    expect(s.teams[0].stuckCellId).toBeNull();
  });

  it('global event card hits every living society', () => {
    let s = playingState();
    const g = DECK.find((c) => c.id === 'g01')!;
    s = { ...s, deck: [g], discard: [], turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 } };
    s = gameReducer(s, { type: 'DRAW_CARD', seed: 1 });
    s = gameReducer(s, { type: 'CHOOSE_OPTION', optionId: 'close' });
    s.teams.forEach((t) => expect(t.metrics.population).toBe(POST_INTRO.population - 1));
    expect(s.teams[0].metrics.governance).toBe(POST_INTRO.governance + 1);
  });

  it('fate-stone movement advances by the chosen stone; elimination and survival still work', () => {
    let s = playingState();
    s = { ...atCell(s, 0, 'n1'), deck: [simpleCard('fwd', 6)], discard: [], turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 } };
    s = run(s, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'only' });
    s = { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', stones: [6, 1, 1, 1, 1], chosenStone: 0 } };
    s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    s = resolveTurn(s);
    expect(s.teams[0].cellId).toBe('n7');
    expect(s.turn.step).toBe('END_TURN');

    const killer = simpleCard('killer', 0, [{ kind: 'delta', metric: 'population', amount: -5 }]);
    const brink = (st: GameState, idx: number): GameState => ({
      ...atCell(st, idx, START_ID, { metrics: { ...POST_INTRO, population: 2 } }),
      activeTeamIndex: idx,
      deck: [killer],
      discard: [],
      turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 },
    });
    const kill = (st: GameState) => resolveTurn(run(st, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'only' }));
    s = kill(brink(playingState(), 0));
    expect(s.teams[0].eliminated).toBe(true);
    s = gameReducer(s, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(1);
    s = kill(brink(s, 1));
    s = kill(brink(s, 2));
    expect(s.phase).toBe('ENDED');
    expect(s.winReason).toBe('survival');
    expect(s.winnerId).toBe(s.teams[3].id);
  });

  it('extra turn replays the same society without advancing the round', () => {
    let s = playingState();
    s = {
      ...s,
      teams: s.teams.map((t, i) => (i === 0 ? { ...t, extraTurns: 1 } : t)),
      turn: { step: 'END_TURN', stones: [], rerollsLeft: 3 },
    };
    const round = s.round;
    s = gameReducer(s, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(0);
    expect(s.teams[0].extraTurns).toBe(0);
    expect(s.round).toBe(round);
    expect(s.turn.step).toBe('DRAW_CARD');
  });

  it('reshuffles the discard into the deck when the deck runs out (game continues)', () => {
    let s = playingState();
    const card = DECK[0];
    s = { ...s, deck: [], discard: [card], turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 } };
    s = gameReducer(s, { type: 'DRAW_CARD', seed: 3 });
    expect(s.phase).toBe('PLAYING');
    expect(s.turn.step).toBe('SHOW_CARD');
    expect(s.turn.card?.id).toBe(card.id);
  });

  it('combination bonus: keeping a trio lets the player pick the bonus stat', () => {
    let s = playingState();
    s = gameReducer(s, { type: 'DRAW_CARD', seed: 1 });
    const team = s.teams[s.activeTeamIndex];
    const option = s.turn.card!.options.find((o) => evaluateOption(team.metrics, o).valid)!;
    s = gameReducer(s, { type: 'CHOOSE_OPTION', optionId: option.id });
    s = { ...s, turn: { ...s.turn, step: 'REROLL', stones: [3, 3, 3, 5, 2], rerollsLeft: 0 } };
    s = gameReducer(s, { type: 'STOP_REROLL' });
    expect(s.turn.step).toBe('BONUS_CHOICE');
    const innovBefore = s.teams[s.activeTeamIndex].metrics.innovation;
    s = gameReducer(s, { type: 'APPLY_BONUS', metric: 'innovation' });
    expect(s.teams[s.activeTeamIndex].metrics.innovation).toBe(innovBefore + 2);
    expect(s.turn.step).toBe('CHOOSE_STONE');
  });

  it('reaching Utopia by fate stone (overshoot) wins; rerolls are capped; wrong-step actions ignored', () => {
    let s = playingState();
    s = { ...atCell(s, 0, 'n54'), deck: [simpleCard('sprint', 6)], discard: [], turn: { step: 'DRAW_CARD', stones: [], rerollsLeft: 3 } };
    s = run(s, { type: 'DRAW_CARD', seed: 1 }, { type: 'CHOOSE_OPTION', optionId: 'only' });
    s = gameReducer(s, { type: 'ROLL', seed: 9 });
    const rolled = s.turn.stones;
    for (let k = 0; k < 4; k++) s = gameReducer(s, { type: 'REROLL_STONE', index: 0, seed: 20 + k });
    expect(s.turn.rerollsLeft).toBe(0);
    expect(s.turn.stones.slice(1)).toEqual(rolled.slice(1)); // rerolls touch one stone only
    s = { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', stones: [6, 1, 1, 1, 1], chosenStone: 0 } };
    s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    s = resolveTurn(s);
    expect(s.phase).toBe('ENDED');
    expect(s.winReason).toBe('utopia');
    const fresh = playingState();
    expect(gameReducer(fresh, { type: 'APPLY_CELL' })).toBe(fresh);
  });
});
