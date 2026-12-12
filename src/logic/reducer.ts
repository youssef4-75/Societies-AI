import { DECK, START_CARD } from '../content/cards';
import {
  CELL_BY_ID,
  NODE_DEPTH,
  START_ID,
  UTOPIA_ID,
  incomingEdges,
  outgoingEdges,
} from '../content/cells';
import { INITIAL_METRICS, MAX_REROLLS } from '../content/initialState';
import { detectCombination, rerollOneStone, rollStones } from './fateStones';
import { MIN_PLAYERS, TEAM_SLOTS } from '../content/teams';
import type { GameState, LogEntry, MapEdge, MetricKey, ResolutionPlan, Team, TurnState } from '../types';
import { drawCard, newDeck } from './deck';
import { formatEffect } from './effects';
import {
  cellActionHandler,
  effectiveAction,
  evaluateCellAction,
} from './handlers/cellActions';
import { evaluateOps } from './handlers/statOps';
import { evaluateOption } from './options';
import { createRng } from './random';
import { distributePlayers, mergeNames, redistributePlayers } from './teams';

export type Action =
  | { type: 'GO_PLAYERS' }
  | { type: 'ADD_PLAYER'; name: string }
  | { type: 'ADD_PLAYERS'; names: string[] }
  | { type: 'REMOVE_PLAYER'; index: number }
  | { type: 'FORM_TEAMS'; seed: number }
  | { type: 'RESHUFFLE_TEAMS'; seed: number }
  | { type: 'BACK'; to: 'PLAYERS' | 'TEAMS' }
  | { type: 'CONFIRM_TEAMS' }
  | { type: 'SET_TEAM_NAMES'; names: string[] }
  | { type: 'APPLY_INTRO' }
  | { type: 'START_PLAYING'; seed: number }
  | { type: 'DRAW_CARD'; seed: number }
  | { type: 'CHOOSE_OPTION'; optionId: string }
  | { type: 'ROLL'; seed: number }
  | { type: 'REROLL_STONE'; index: number; seed: number }
  | { type: 'STOP_REROLL' }
  | { type: 'APPLY_BONUS'; metric: MetricKey }
  | { type: 'CHOOSE_STONE'; index: number }
  | { type: 'CONFIRM_MOVE' }
  | { type: 'MOVE_STEP' }
  | { type: 'CHOOSE_ROUTE'; toCellId: string }
  | { type: 'APPLY_CELL'; seed?: number }
  | { type: 'CHOOSE_CELL_OPTION'; index: number; seed?: number }
  | { type: 'RESOLVE_CELL_TARGET'; teamId: string; seed?: number }
  | { type: 'DECLINE_CELL' }
  | { type: 'NEXT_TEAM' }
  | { type: 'PLAY_AGAIN'; seed: number }
  | { type: 'NEW_GAME' }
  | { type: 'LOAD'; state: GameState };

export const emptyTurn = (): TurnState => ({ step: 'DRAW_CARD', stones: [], rerollsLeft: MAX_REROLLS });

export function initialGameState(players: string[] = []): GameState {
  return {
    phase: 'HOME',
    players,
    teams: [],
    activeTeamIndex: 0,
    round: 1,
    deck: [],
    discard: [],
    turn: emptyTurn(),
    log: [],
    pools: {},
    closures: {},
  };
}

function makeTeams(groups: string[][]): Team[] {
  return groups.map((players, i) => ({
    id: `team-${i + 1}`,
    name: '',
    color: TEAM_SLOTS[i].color,
    colorName: TEAM_SLOTS[i].colorName,
    players,
    metrics: { ...INITIAL_METRICS },
    cellId: START_ID,
    prevCellId: START_ID,
    totalSteps: 0,
    eliminated: false,
    hasWon: false,
    stuckCellId: null,
    forcedBranchId: null,
    scoutNext: false,
    extraTurns: 0,
  }));
}

function addLog(state: GameState, text: string, color?: string): LogEntry[] {
  const id = state.log.length ? state.log[state.log.length - 1].id + 1 : 1;
  return [...state.log, { id, text, color }];
}

function updateTeam(state: GameState, teamId: string, fn: (t: Team) => Team): Team[] {
  return state.teams.map((t) => (t.id === teamId ? fn(t) : t));
}

export function aliveTeams(teams: Team[]): Team[] {
  return teams.filter((t) => !t.eliminated);
}

function checkSurvival(state: GameState): GameState {
  const alive = aliveTeams(state.teams);
  if (alive.length === 1) {
    const w = alive[0];
    return {
      ...state,
      phase: 'ENDED',
      winnerId: w.id,
      winReason: 'survival',
      teams: state.teams.map((t) => (t.id === w.id ? { ...t, hasWon: true } : t)),
      log: addLog(state, `ðŸ† ${w.name} is the last society standing and wins!`, w.color),
    };
  }
  if (alive.length === 0) {
    return { ...state, phase: 'ENDED', winReason: 'none', winnerId: undefined };
  }
  return state;
}

/** Applies a resolution plan atomically (stats/positions/status/pools/closures). */
function applyPlan(
  state: GameState,
  plan: ResolutionPlan,
  opts: { checkUtopia?: boolean; lastDeltaTeamId?: string } = {},
): GameState {
  let teams = state.teams;
  for (const c of plan.statChanges) {
    teams = teams.map((t) => (t.id === c.teamId ? { ...t, metrics: c.metrics } : t));
  }
  for (const c of plan.positionChanges) {
    teams = teams.map((t) => (t.id === c.teamId ? { ...t, cellId: c.to } : t));
  }
  for (const c of plan.extraTurnChanges) {
    teams = teams.map((t) => (t.id === c.teamId ? { ...t, extraTurns: c.extraTurns } : t));
  }
  for (const c of plan.stuckChanges) {
    teams = teams.map((t) => (t.id === c.teamId ? { ...t, stuckCellId: c.stuckCellId } : t));
  }
  for (const c of plan.forcedChanges) {
    teams = teams.map((t) => (t.id === c.teamId ? { ...t, forcedBranchId: c.branchFamily } : t));
  }
  for (const c of plan.scoutChanges) {
    teams = teams.map((t) => (t.id === c.teamId ? { ...t, scoutNext: c.scoutNext } : t));
  }
  let pools = state.pools;
  for (const c of plan.poolChanges) pools = { ...pools, [c.cellId]: c.amount };
  let closures = state.closures;
  for (const c of plan.closureChanges) {
    closures = { ...closures };
    if (c.closed) closures[c.branchFamily] = true;
    else delete closures[c.branchFamily];
  }

  let s: GameState = { ...state, teams, pools, closures };
  const colorOf = (teamId?: string) => teams.find((t) => t.id === teamId)?.color;
  for (const note of plan.notes) {
    s = { ...s, log: addLog(s, note.text, note.teamId ? colorOf(note.teamId) : undefined) };
  }

  let eliminatedAny = false;
  for (const c of plan.statChanges) {
    const team = s.teams.find((t) => t.id === c.teamId);
    if (team && !team.eliminated && c.metrics.population <= 0) {
      eliminatedAny = true;
      s = {
        ...s,
        teams: s.teams.map((t) => (t.id === team.id ? { ...t, eliminated: true } : t)),
        log: addLog(s, `ðŸ’€ ${team.name} has lost its whole population and is eliminated.`, team.color),
      };
    }
  }

  if (opts.checkUtopia) {
    const winner = s.teams.find((t) => !t.eliminated && t.cellId === UTOPIA_ID);
    if (winner) {
      return {
        ...s,
        teams: s.teams.map((t) => (t.id === winner.id ? { ...t, hasWon: true } : t)),
        phase: 'ENDED',
        winnerId: winner.id,
        winReason: 'utopia',
        log: addLog(s, `âœ¨ ${winner.name} reached Utopia and wins the game!`, winner.color),
        turn: { ...s.turn, step: 'END_TURN' },
      };
    }
  }

  if (opts.lastDeltaTeamId) {
    const change = plan.statChanges.find((c) => c.teamId === opts.lastDeltaTeamId);
    if (change) s = { ...s, turn: { ...s.turn, lastDelta: change.applied } };
  }
  if (eliminatedAny) s = checkSurvival(s);
  return s;
}

function emptyPlan(notes: ResolutionPlan['notes'] = []): ResolutionPlan {
  return {
    statChanges: [],
    positionChanges: [],
    extraTurnChanges: [],
    stuckChanges: [],
    forcedChanges: [],
    scoutChanges: [],
    closureChanges: [],
    poolChanges: [],
    notes,
  };
}

function isActiveEliminated(state: GameState): boolean {
  return !!state.teams[state.activeTeamIndex]?.eliminated;
}

function finishTurn(state: GameState): GameState {
  if (state.phase === 'ENDED') return state;
  return { ...state, turn: { ...state.turn, step: 'END_TURN' } };
}

/** Release societies stuck on the cell the active society just landed on. */
function releaseStuckAt(state: GameState, cellId: string, actorId: string): GameState {
  let s = state;
  for (const t of s.teams) {
    if (t.id !== actorId && !t.eliminated && t.stuckCellId === cellId) {
      s = {
        ...s,
        teams: updateTeam(s, t.id, (x) => ({ ...x, stuckCellId: null })),
        log: addLog(s, `ðŸ”“ ${t.name} is released â€” ${s.teams[s.activeTeamIndex].name} reached its cell.`, t.color),
      };
    }
  }
  return s;
}

/** Route to the landing cell's interaction after a move ends (or a jump lands). */
function setupCell(state: GameState): GameState {
  const team = state.teams[state.activeTeamIndex];
  const s = releaseStuckAt(state, team.cellId, team.id);
  const cell = CELL_BY_ID[team.cellId];
  const handler = cellActionHandler(cell.action);
  if (cell.type !== 'utopia' && handler.needsTarget(cell.action, { actor: team, teams: s.teams })) {
    return { ...s, turn: { ...s.turn, step: 'SELECT_TARGET', lastDelta: undefined } };
  }
  return { ...s, turn: { ...s.turn, step: 'CELL_EVENT', lastDelta: undefined } };
}

/* ---------------- movement along the graph ---------------- */

interface RouteOption {
  to: string;
  edge: MapEdge;
}

function routeOptions(
  state: GameState,
  team: Team,
  dir: 1 | -1,
): { options: RouteOption[]; closedFamily?: string } {
  const edges = dir > 0 ? outgoingEdges(team.cellId) : incomingEdges(team.cellId);
  let options: RouteOption[] = edges.map((edge) => ({ to: dir > 0 ? edge.to : edge.from, edge }));
  let closedFamily: string | undefined;
  if (dir > 0 && options.length > 1) {
    const closed = options.find((o) => state.closures[o.edge.branchFamily]);
    const excluded = state.turn.closedBranchId;
    if (closed || excluded) {
      closedFamily = (closed ?? options.find((o) => o.edge.branchFamily === excluded))?.edge.branchFamily;
      options = options.filter(
        (o) => o.edge.branchFamily !== closedFamily && o.edge.branchFamily !== excluded,
      );
      if (!options.length) {
        closedFamily = undefined;
        options = edges.map((edge) => ({ to: edge.to, edge }));
      }
    }
  }
  return { options, closedFamily };
}

function affordable(option: RouteOption, team: Team, dir: 1 | -1): boolean {
  if (dir < 0 || !option.edge.costMetric || !option.edge.costAmount) return true;
  return team.metrics[option.edge.costMetric] >= option.edge.costAmount;
}

/** Consume a road closure that shaped this crossroads (once, at presentation). */
function consumeClosure(state: GameState, family?: string): GameState {
  if (!family || !state.closures[family]) return state;
  const closures = { ...state.closures };
  delete closures[family];
  return { ...state, closures };
}

function performStep(
  state: GameState,
  choice: RouteOption,
  dir: 1 | -1,
  wasCrossroad: boolean,
): GameState {
  const team = state.teams[state.activeTeamIndex];
  let s = state;
  // Toll for fork edges (forward only).
  const plan = emptyPlan();
  const edge = choice.edge;
  if (dir > 0 && edge.costMetric && edge.costAmount) {
    const after = { ...team.metrics, [edge.costMetric]: team.metrics[edge.costMetric] - edge.costAmount };
    plan.statChanges.push({ teamId: team.id, metrics: after, applied: { [edge.costMetric]: -edge.costAmount } });
    plan.notes.push({
      text: `${team.name} pays ${edge.costAmount} ${edge.costMetric} (${edge.label ?? 'toll'})`,
      teamId: team.id,
    });
  }
  plan.positionChanges.push({ teamId: team.id, to: choice.to });
  s = applyPlan(s, plan, { lastDeltaTeamId: team.id });
  if (s.phase === 'ENDED') return s;

  // Consume crossroad state (forced route / scout) once used.
  if (wasCrossroad) {
    s = {
      ...s,
      teams: updateTeam(s, team.id, (t) => ({
        ...t,
        forcedBranchId: null,
        scoutNext: false,
        totalSteps: dir > 0 ? t.totalSteps + 1 : t.totalSteps,
      })),
    };
  } else {
    s = {
      ...s,
      teams: updateTeam(s, team.id, (t) => ({
        ...t,
        totalSteps: dir > 0 ? t.totalSteps + 1 : t.totalSteps,
      })),
    };
  }

  const remaining = (s.turn.stepsRemaining ?? 0) - 1;
  const taken = (s.turn.moveStepsTaken ?? 0) + 1;
  s = { ...s, turn: { ...s.turn, stepsRemaining: remaining, moveStepsTaken: taken } };
  if (remaining <= 0) return setupCell(s);

  // Passing bonus: intermediate nodes pay out without triggering their cell.
  const destCell = CELL_BY_ID[choice.to];
  const destAction = effectiveAction(destCell.action, s.teams[s.activeTeamIndex].metrics);
  if (destAction.kind === 'passingBonus') {
    const bonusPlan = evaluateCellAction(destAction, {
      actor: s.teams[s.activeTeamIndex],
      teams: s.teams,
    });
    if (bonusPlan.statChanges.length) {
      s = applyPlan(s, bonusPlan, { lastDeltaTeamId: team.id });
      if (s.phase === 'ENDED') return s;
      s = { ...s, turn: { ...s.turn, stepsRemaining: remaining, moveStepsTaken: taken, step: 'MOVE' } };
    }
  }
  return s;
}

function planNotesFor(plan: ResolutionPlan, actorName: string, cellTitle: string): ResolutionPlan['notes'] {
  const notes: ResolutionPlan['notes'] = [];
  for (const c of plan.statChanges) {
    notes.push({ text: `${actorName} â€“ cell â€œ${cellTitle}â€: ${formatEffect(c.applied)}` });
  }
  for (const c of plan.positionChanges) {
    notes.push({ text: `${actorName} moves to ${CELL_BY_ID[c.to]?.title ?? c.to}`, teamId: c.teamId });
  }
  return notes;
}

export function gameReducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'GO_PLAYERS':
      return { ...initialGameState(state.players), phase: 'PLAYERS' };

    case 'ADD_PLAYER': {
      const name = action.name.trim();
      if (!name) return state;
      if (state.players.some((p) => p.toLowerCase() === name.toLowerCase())) return state;
      return { ...state, players: [...state.players, name] };
    }

    case 'ADD_PLAYERS':
      return { ...state, players: mergeNames(state.players, action.names).players };

    case 'REMOVE_PLAYER':
      return { ...state, players: state.players.filter((_, i) => i !== action.index) };

    case 'FORM_TEAMS': {
      if (state.players.length < MIN_PLAYERS) return state;
      const groups = distributePlayers(state.players, createRng(action.seed));
      return { ...state, phase: 'TEAMS', teams: makeTeams(groups) };
    }

    case 'RESHUFFLE_TEAMS': {
      const groups = redistributePlayers(
        state.players,
        state.teams.map((t) => t.players),
        createRng(action.seed),
      );
      return { ...state, teams: makeTeams(groups) };
    }

    case 'BACK':
      return { ...state, phase: action.to };

    case 'CONFIRM_TEAMS':
      return { ...state, phase: 'NAMING' };

    case 'SET_TEAM_NAMES': {
      const names = action.names.map((n) => n.trim());
      const valid =
        names.length === state.teams.length &&
        names.every(Boolean) &&
        new Set(names.map((n) => n.toLowerCase())).size === names.length;
      if (!valid) return state;
      const teams = state.teams.map((t, i) => ({ ...t, name: names[i] }));
      return {
        ...state,
        teams,
        phase: 'INTRO',
        introBefore: teams.map((t) => ({ ...t.metrics })),
        introApplied: false,
      };
    }

    case 'APPLY_INTRO': {
      if (state.phase !== 'INTRO' || state.introApplied) return state;
      let s: GameState = state;
      const introOps = START_CARD.options[0]?.effects ?? [];
      const teams = state.teams.map((t) => {
        const { metrics, applied } = evaluateOps(t.metrics, introOps);
        s = { ...s, log: addLog(s, `${t.name} â€“ ${START_CARD.title} (${START_CARD.year}): ${formatEffect(applied)}`, t.color) };
        return { ...t, metrics };
      });
      return { ...s, teams, introApplied: true };
    }

    case 'START_PLAYING': {
      if (state.phase !== 'INTRO' || !state.introApplied) return state;
      const deck = newDeck(DECK, createRng(action.seed));
      const first = state.teams[0];
      return {
        ...state,
        phase: 'PLAYING',
        deck,
        discard: [],
        activeTeamIndex: 0,
        round: 1,
        pools: {},
        closures: {},
        turn: emptyTurn(),
        log: addLog(state, `â€” Round 1 â€” ${first.name} starts.`),
      };
    }

    case 'DRAW_CARD': {
      if (state.phase !== 'PLAYING' || state.turn.step !== 'DRAW_CARD') return state;
      if (state.deck.length === 0 && state.discard.length === 0) {
        const alive = aliveTeams(state.teams);
        return {
          ...state,
          phase: 'ENDED',
          winReason: 'deck_exhausted',
          winnerId: alive.reduce((best, t) => (NODE_DEPTH[t.cellId] ?? 0) > (NODE_DEPTH[best.cellId] ?? 0) ? t : best, alive[0])?.id,
          log: addLog(state, 'ðŸƒ The deck is empty â€” the game ends.'),
          turn: { ...state.turn, step: 'END_TURN' },
        };
      }
      const { card, deck, discard, reshuffled } = drawCard(state.deck, state.discard, createRng(action.seed));
      const team = state.teams[state.activeTeamIndex];
      let log = state.log;
      if (reshuffled) log = addLog({ ...state, log }, 'ðŸ”€ The deck was empty: discard pile reshuffled.');
      log = addLog(
        { ...state, log },
        `${team.name} drew â€œ${card.title}â€.`,
        team.color,
      );
      return {
        ...state,
        deck,
        discard,
        log,
        turn: { step: 'SHOW_CARD', card, stones: [], rerollsLeft: MAX_REROLLS },
      };
    }

    case 'CHOOSE_OPTION': {
      const team = state.teams[state.activeTeamIndex];
      const card = state.turn.card;
      if (state.turn.step !== 'SHOW_CARD' || !card) return state;
      const option = card.options.find((o) => o.id === action.optionId);
      if (!option) return state;
      const evaluated = evaluateOption(team.metrics, option);
      if (!evaluated.valid) return state;

      const plan = emptyPlan([
        {
          text: `${team.name} chose â€œ${option.label}â€${evaluated.notes.length ? `: ${evaluated.notes.join('; ')}` : ''}`,
          teamId: team.id,
        },
      ]);
      plan.statChanges.push({ teamId: team.id, metrics: evaluated.after, applied: evaluated.applied });
      // Global events: every other living society takes effectsAll too.
      if (option.effectsAll?.length) {
        for (const other of state.teams) {
          if (other.id === team.id || other.eliminated) continue;
          const r = evaluateOps(other.metrics, option.effectsAll);
          if (Object.keys(r.applied).length) {
            plan.statChanges.push({ teamId: other.id, metrics: r.metrics, applied: r.applied });
          }
        }
      }
      let s = applyPlan(state, plan, { lastDeltaTeamId: team.id });
      if (s.phase === 'ENDED') return s;
      // Remember where this move started (pushBack returns rivals here).
      s = { ...s, teams: updateTeam(s, team.id, (t) => ({ ...t, prevCellId: team.cellId })) };
      if (isActiveEliminated(s)) return finishTurn(s);

      // Conversion applied â€” movement now comes from the fate stones, not the card.
      return {
        ...s,
        turn: {
          ...s.turn,
          step: 'ROLL',
          chosenOptionId: option.id,
          stones: [],
          rerollsLeft: MAX_REROLLS,
          chosenStone: undefined,
          lastRerolled: undefined,
          moveStepsTaken: 0,
          repeatUsed: false,
          closedBranchId: undefined,
        },
      };
    }

    case 'ROLL': {
      if (state.turn.step !== 'ROLL') return state;
      const stones = rollStones(createRng(action.seed));
      const team = state.teams[state.activeTeamIndex];
      return {
        ...state,
        turn: { ...state.turn, step: 'REROLL', stones, rerollsLeft: MAX_REROLLS, lastRerolled: undefined, lastDelta: undefined },
        log: addLog(state, team.name + ' rolled stones ' + stones.join(' Â· ') + '.', team.color),
      };
    }

    case 'REROLL_STONE': {
      const t = state.turn;
      if (t.step !== 'REROLL' || t.rerollsLeft <= 0) return state;
      if (action.index < 0 || action.index >= t.stones.length) return state;
      const stones = rerollOneStone(t.stones, action.index, createRng(action.seed));
      const team = state.teams[state.activeTeamIndex];
      return {
        ...state,
        turn: { ...t, stones, rerollsLeft: t.rerollsLeft - 1, lastRerolled: action.index },
        log: addLog(state, team.name + ' rerolled a ' + t.stones[action.index] + ' into ' + stones[action.index] + '.', team.color),
      };
    }

    case 'STOP_REROLL': {
      if (state.turn.step !== 'REROLL') return state;
      const combo = detectCombination(state.turn.stones);
      return {
        ...state,
        turn: { ...state.turn, step: combo.amount > 0 ? 'BONUS_CHOICE' : 'CHOOSE_STONE', chosenStone: undefined },
      };
    }

    case 'APPLY_BONUS': {
      if (state.turn.step !== 'BONUS_CHOICE') return state;
      const team = state.teams[state.activeTeamIndex];
      const combo = detectCombination(state.turn.stones);
      if (combo.amount <= 0) return state;
      const { metrics, applied } = evaluateOps(team.metrics, [{ kind: 'delta', metric: action.metric, amount: combo.amount }]);
      const plan = emptyPlan([
        {
          text: team.name + ' bonus (' + combo.combination + '): ' + formatEffect(applied),
          teamId: team.id,
        },
      ]);
      plan.statChanges.push({ teamId: team.id, metrics, applied });
      const s = applyPlan(state, plan, { lastDeltaTeamId: team.id });
      if (s.phase === 'ENDED') return s;
      return { ...s, turn: { ...s.turn, step: 'CHOOSE_STONE', chosenStone: undefined } };
    }

    case 'CHOOSE_STONE': {
      if (state.turn.step !== 'CHOOSE_STONE') return state;
      if (action.index < 0 || action.index >= state.turn.stones.length) return state;
      return { ...state, turn: { ...state.turn, chosenStone: action.index } };
    }

    case 'CONFIRM_MOVE': {
      const t = state.turn;
      if (t.step !== 'CHOOSE_STONE' || t.chosenStone === undefined) return state;
      const steps = t.stones[t.chosenStone];
      const team = state.teams[state.activeTeamIndex];
      return {
        ...state,
        turn: { ...t, step: 'MOVE', stepsRemaining: steps, moveDirection: 1, moveStepsTaken: 0, repeatUsed: false, closedBranchId: undefined },
        log: addLog(state, team.name + ' moves ' + steps + ' cell' + (steps === 1 ? '' : 's') + ' (fate stone).', team.color),
      };
    }
    case 'MOVE_STEP': {
      const t = state.turn;
      if (t.step !== 'MOVE') return state;
      const team = state.teams[state.activeTeamIndex];
      const dir = (t.moveDirection ?? 1) as 1 | -1;
      if (!t.stepsRemaining) return setupCell(state);
      const { options, closedFamily } = routeOptions(state, team, dir);
      if (!options.length) return setupCell(state);
      const wasCrossroad = options.length > 1 || !!closedFamily;
      const viable = options.filter((o) => affordable(o, team, dir));
      if (!viable.length) return setupCell(state);

      let chosen: RouteOption | undefined;
      if (team.forcedBranchId && dir > 0) {
        chosen = viable.find((o) => o.edge.branchFamily === team.forcedBranchId);
      }
      if (!chosen && viable.length === 1) chosen = viable[0];
      if (!chosen) {
        // Genuine choice: present the fork (closure is consumed now, persisted via closedBranchId).
        const consumed = consumeClosure(state, closedFamily);
        return {
          ...consumed,
          log: closedFamily
            ? addLog(consumed, `â›” One branch is closed for ${team.name}.`, team.color)
            : consumed.log,
          turn: { ...consumed.turn, step: 'ROUTE_CHOICE', closedBranchId: closedFamily ?? consumed.turn.closedBranchId },
        };
      }
      const consumed = consumeClosure(state, closedFamily);
      return performStep(consumed, chosen, dir, wasCrossroad);
    }

    case 'CHOOSE_ROUTE': {
      const t = state.turn;
      if (t.step !== 'ROUTE_CHOICE') return state;
      const team = state.teams[state.activeTeamIndex];
      const dir = (t.moveDirection ?? 1) as 1 | -1;
      const { options } = routeOptions(state, team, dir);
      const choice = options.find((o) => o.to === action.toCellId);
      if (!choice || !affordable(choice, team, dir)) return state;
      return performStep(state, choice, dir, true);
    }

    case 'APPLY_CELL': {
      const team = state.teams[state.activeTeamIndex];
      const cell = CELL_BY_ID[team.cellId];
      if (state.turn.step !== 'CELL_EVENT' || !cell) return state;
      if (cell.type === 'utopia') {
        return {
          ...state,
          phase: 'ENDED',
          winnerId: team.id,
          winReason: 'utopia',
          teams: updateTeam(state, team.id, (x) => ({ ...x, hasWon: true })),
          log: addLog(state, `âœ¨ ${team.name} reached Utopia and wins the game!`, team.color),
          turn: { ...state.turn, step: 'END_TURN' },
        };
      }
      const eff = effectiveAction(cell.action, team.metrics);
      const ctx = {
        actor: team,
        teams: state.teams,
        pools: state.pools,
        closures: state.closures,
        seed: action.seed ?? 0,
      };
      if (eff.kind === 'shortcut') {
        const plan = evaluateCellAction(cell.action, ctx);
        const s = applyPlan(state, plan, { checkUtopia: true, lastDeltaTeamId: team.id });
        if (s.phase === 'ENDED') return s;
        return setupCell(s); // destination cell applies its own effect
      }
      if (eff.kind === 'repeatMove') {
        if (state.turn.repeatUsed || !state.turn.moveStepsTaken) {
          return finishTurn({
            ...state,
            log: addLog(state, `${team.name}'s echo fades â€” no repeat move.`, team.color),
          });
        }
        return {
          ...state,
          turn: {
            ...state.turn,
            step: 'MOVE',
            stepsRemaining: state.turn.moveStepsTaken,
            moveDirection: 1,
            repeatUsed: true,
            closedBranchId: undefined,
            lastDelta: undefined,
          },
        };
      }
      const handler = cellActionHandler(cell.action);
      if (handler.needsChoice(cell.action, ctx) || handler.needsTarget(cell.action, ctx)) return state;
      let plan = evaluateCellAction(cell.action, ctx);
      if (!plan.notes.length) plan = { ...plan, notes: planNotesFor(plan, team.name, cell.title) };
      const s = applyPlan(state, plan, { checkUtopia: true, lastDeltaTeamId: team.id });
      return finishTurn(s);
    }

    case 'CHOOSE_CELL_OPTION': {
      const team = state.teams[state.activeTeamIndex];
      const cell = CELL_BY_ID[team.cellId];
      if (state.turn.step !== 'CELL_EVENT' || !cell) return state;
      const plan = evaluateCellAction(cell.action, {
        actor: team,
        teams: state.teams,
        choiceIndex: action.index,
        pools: state.pools,
        closures: state.closures,
        seed: action.seed ?? 0,
      });
      const s = applyPlan(state, plan, { checkUtopia: true, lastDeltaTeamId: team.id });
      return finishTurn(s);
    }

    case 'RESOLVE_CELL_TARGET': {
      const team = state.teams[state.activeTeamIndex];
      const cell = CELL_BY_ID[team.cellId];
      const target = state.teams.find((t) => t.id === action.teamId);
      if (state.turn.step !== 'SELECT_TARGET' || !cell || !target || target.id === team.id || target.eliminated) return state;
      const plan = evaluateCellAction(cell.action, {
        actor: team,
        teams: state.teams,
        target,
        pools: state.pools,
        closures: state.closures,
        seed: action.seed ?? 0,
      });
      const s = applyPlan(state, plan, { checkUtopia: true, lastDeltaTeamId: team.id });
      return finishTurn(s);
    }

    case 'DECLINE_CELL': {
      const team = state.teams[state.activeTeamIndex];
      const cell = CELL_BY_ID[team.cellId];
      if (!cell) return state;
      const handler = cellActionHandler(cell.action);
      const ctx = { actor: team, teams: state.teams };
      const declinable =
        state.turn.step === 'SELECT_TARGET' ||
        (state.turn.step === 'CELL_EVENT' && handler.needsChoice(cell.action, ctx));
      if (!declinable) return state;
      const s = { ...state, log: addLog(state, `${team.name} declined â€œ${cell.title}â€.`, team.color) };
      return finishTurn(s);
    }

    case 'NEXT_TEAM': {
      if (state.phase !== 'PLAYING' || state.turn.step !== 'END_TURN') return state;
      const active = state.teams[state.activeTeamIndex];
      if (active.extraTurns > 0) {
        const teams = updateTeam(state, active.id, (t) => ({ ...t, extraTurns: t.extraTurns - 1 }));
        const s = { ...state, teams };
        return {
          ...s,
          turn: emptyTurn(),
          log: addLog(s, `${active.name} takes an extra turn.`, active.color),
        };
      }

      let teams = state.teams;
      let idx = state.activeTeamIndex;
      let round = state.round;
      let log = state.log;
      let found = -1;
      for (let guard = 0; guard < 100; guard++) {
        const nextIdx = (idx + 1) % teams.length;
        if (nextIdx <= idx) {
          round += 1;
          log = addLog({ ...state, log }, `â€” Round ${round} â€”`);
        }
        idx = nextIdx;
        const candidate = teams[idx];
        if (candidate.eliminated) continue;
        if (candidate.stuckCellId) {
          const released = teams.some(
            (t) => t.id !== candidate.id && !t.eliminated && t.cellId === candidate.stuckCellId,
          );
          if (released) {
            teams = teams.map((t, i) => (i === idx ? { ...t, stuckCellId: null } : t));
            log = addLog({ ...state, log }, `ðŸ”“ ${candidate.name} is released and plays.`, candidate.color);
          } else {
            log = addLog(
              { ...state, log },
              `â›” ${candidate.name} is stuck and skips this turn.`,
              candidate.color,
            );
            continue;
          }
        }
        found = idx;
        break;
      }
      if (found === -1) return checkSurvival({ ...state, teams, log });
      return { ...state, teams, log, activeTeamIndex: found, round, turn: emptyTurn() };
    }

    case 'PLAY_AGAIN': {
      const base = initialGameState(state.players);
      const groups = distributePlayers(state.players, createRng(action.seed));
      return { ...base, phase: 'TEAMS', teams: makeTeams(groups) };
    }

    case 'NEW_GAME':
      return initialGameState();

    case 'LOAD':
      return action.state;

    default:
      return state;
  }
}
