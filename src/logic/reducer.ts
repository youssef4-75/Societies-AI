import { DECK, START_CARD } from '../config/cards';
import { CELLS, UTOPIA_INDEX } from '../config/cells';
import { INITIAL_METRICS, MAX_REROLLS } from '../config/initialState';
import { COMBO_LABELS, METRIC_LABELS } from '../config/strings';
import { MIN_PLAYERS, TEAM_SLOTS } from '../config/teams';
import type { Effect, GameState, LogEntry, Team, TurnState } from '../types';
import { computeBonus, detectCombination, rerollOne, rollDice } from './dice';
import { drawCard, newDeck } from './deck';
import { applyEffect, formatEffect } from './effects';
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
  | { type: 'APPLY_CARD_EVENT' }
  | { type: 'ROLL'; seed: number }
  | { type: 'REROLL_DIE'; index: number; seed: number }
  | { type: 'STOP_REROLL' }
  | { type: 'APPLY_BONUS' }
  | { type: 'CHOOSE_DIE'; index: number }
  | { type: 'CONFIRM_MOVE' }
  | { type: 'MOVE_STEP' }
  | { type: 'APPLY_CELL' }
  | { type: 'NEXT_TEAM' }
  | { type: 'PLAY_AGAIN'; seed: number }
  | { type: 'NEW_GAME' }
  | { type: 'LOAD'; state: GameState };

export const emptyTurn = (): TurnState => ({ step: 'DRAW_CARD', dice: [], rerollsLeft: MAX_REROLLS });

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
    position: 0,
    eliminated: false,
    hasWon: false,
  }));
}

function addLog(state: GameState, text: string, color?: string): LogEntry[] {
  const id = state.log.length ? state.log[state.log.length - 1].id + 1 : 1;
  return [...state.log, { id, text, color }];
}

function updateActive(state: GameState, fn: (t: Team) => Team): Team[] {
  return state.teams.map((t, i) => (i === state.activeTeamIndex ? fn(t) : t));
}

export function aliveTeams(teams: Team[]): Team[] {
  return teams.filter((t) => !t.eliminated);
}

/** Index of the next non-eliminated team after `from`, or -1 when none. */
export function nextAliveIndex(teams: Team[], from: number): number {
  for (let k = 1; k <= teams.length; k++) {
    const i = (from + k) % teams.length;
    if (!teams[i].eliminated) return i;
  }
  return -1;
}

/**
 * Applies an effect to the active team, logs it, and handles elimination / survival victory.
 * Returns the new state plus whether the team was eliminated.
 */
function applyToActive(state: GameState, effect: Effect, source: string): { state: GameState; eliminated: boolean } {
  const team = state.teams[state.activeTeamIndex];
  const { metrics, applied } = applyEffect(team.metrics, effect);
  let s: GameState = {
    ...state,
    teams: updateActive(state, (t) => ({ ...t, metrics })),
    turn: { ...state.turn, lastDelta: applied },
    log: addLog(state, `${team.name} – ${source}: ${formatEffect(applied)}`, team.color),
  };
  if (metrics.population <= 0) {
    s = {
      ...s,
      teams: s.teams.map((t, i) => (i === s.activeTeamIndex ? { ...t, eliminated: true } : t)),
      log: addLog(s, `💀 ${team.name} has lost its whole population and is eliminated.`, team.color),
      turn: { ...s.turn, step: 'END_TURN' },
    };
    return { state: checkSurvival(s), eliminated: true };
  }
  return { state: s, eliminated: false };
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
      log: addLog(state, `🏆 ${w.name} is the last society standing and wins!`, w.color),
    };
  }
  if (alive.length === 0) {
    return { ...state, phase: 'ENDED', winReason: 'none', winnerId: undefined };
  }
  return state;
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
      const teams = state.teams.map((t) => {
        const { metrics, applied } = applyEffect(t.metrics, START_CARD.event.effect);
        s = { ...s, log: addLog(s, `${t.name} – ${START_CARD.title} (${START_CARD.year}): ${formatEffect(applied)}`, t.color) };
        return { ...t, metrics };
      });
      return { ...s, teams, introApplied: true };
    }

    case 'START_PLAYING': {
      if (state.phase !== 'INTRO' || !state.introApplied) return state;
      const deck = newDeck(DECK);
      const first = state.teams[0];
      return {
        ...state,
        phase: 'PLAYING',
        deck,
        discard: [],
        activeTeamIndex: 0,
        round: 1,
        turn: emptyTurn(),
        log: addLog(state, `— Round 1 — ${first.name} starts.`),
      };
    }

    case 'DRAW_CARD': {
      if (state.phase !== 'PLAYING' || state.turn.step !== 'DRAW_CARD') return state;

      // End the game instead of reshuffling when the draw pile is empty.
      if (state.deck.length === 0) {
        return {
          ...state,
          phase: 'ENDED',
          winReason: 'deck_exhausted',
          winnerId: aliveTeams(state.teams).reduce(
            (best, t) => (t.position > best.position ? t : best),
            aliveTeams(state.teams)[0],
          )?.id,
          log: addLog(state, '🃏 The deck is empty — the game ends.'),
          turn: { ...state.turn, step: 'END_TURN' },
        };
      }

      const { card, deck, discard, reshuffled } = drawCard(state.deck, state.discard, createRng(action.seed));
      const team = state.teams[state.activeTeamIndex];
      let log = state.log;
      if (reshuffled) log = addLog({ ...state, log }, '🔀 The deck was empty: discard pile reshuffled.');
      log = addLog({ ...state, log }, `${team.name} drew “${card.title}”.`, team.color);
      return {
        ...state,
        deck,
        discard,
        log,
        turn: { ...emptyTurn(), step: 'SHOW_CARD', card },
      };
    }

    case 'APPLY_CARD_EVENT': {
      if (state.turn.step !== 'SHOW_CARD' || !state.turn.card) return state;
      const { state: s, eliminated } = applyToActive(state, state.turn.card.event.effect, `event “${state.turn.card.event.text}”`);
      if (eliminated) return s;
      return { ...s, turn: { ...s.turn, step: 'ROLL' } };
    }

    case 'ROLL': {
      if (state.turn.step !== 'ROLL') return state;
      const dice = rollDice(createRng(action.seed));
      const team = state.teams[state.activeTeamIndex];
      return {
        ...state,
        turn: { ...state.turn, step: 'REROLL', dice, rerollsLeft: MAX_REROLLS, lastDelta: undefined },
        log: addLog(state, `${team.name} rolled ${dice.join(' · ')}.`, team.color),
      };
    }

    case 'REROLL_DIE': {
      const t = state.turn;
      if (t.step !== 'REROLL' || t.rerollsLeft <= 0) return state;
      if (action.index < 0 || action.index >= t.dice.length) return state;
      const dice = rerollOne(t.dice, action.index, createRng(action.seed));
      const team = state.teams[state.activeTeamIndex];
      return {
        ...state,
        turn: { ...t, dice, rerollsLeft: t.rerollsLeft - 1, lastRerolled: action.index },
        log: addLog(state, `${team.name} rerolled a ${t.dice[action.index]} → ${dice[action.index]}.`, team.color),
      };
    }

    case 'STOP_REROLL':
      if (state.turn.step !== 'REROLL') return state;
      return { ...state, turn: { ...state.turn, step: 'APPLY_BONUS' } };

    case 'APPLY_BONUS': {
      const t = state.turn;
      if (t.step !== 'APPLY_BONUS' || !t.card) return state;
      const { combination, power } = detectCombination(t.dice);
      const amount = computeBonus(t.card.bonus.amount, power);
      const { state: s } = applyToActive(
        state,
        { [t.card.bonus.metric]: amount },
        `dice bonus (${COMBO_LABELS[combination]}, power ${power}) on ${METRIC_LABELS[t.card.bonus.metric]}`,
      );
      return { ...s, turn: { ...s.turn, step: 'CHOOSE_DIE' } };
    }

    case 'CHOOSE_DIE':
      if (state.turn.step !== 'CHOOSE_DIE') return state;
      if (action.index < 0 || action.index >= state.turn.dice.length) return state;
      return { ...state, turn: { ...state.turn, chosenDie: action.index } };

    case 'CONFIRM_MOVE': {
      const t = state.turn;
      if (t.step !== 'CHOOSE_DIE' || t.chosenDie === undefined) return state;
      const team = state.teams[state.activeTeamIndex];
      const steps = t.dice[t.chosenDie];
      const target = Math.min(team.position + steps, UTOPIA_INDEX);
      return {
        ...state,
        turn: { ...t, step: 'MOVE', moveTarget: target, lastDelta: undefined },
        log: addLog(state, `${team.name} moves ${steps} cell${steps === 1 ? '' : 's'}.`, team.color),
      };
    }

    case 'MOVE_STEP': {
      const t = state.turn;
      if (t.step !== 'MOVE' || t.moveTarget === undefined) return state;
      const team = state.teams[state.activeTeamIndex];
      if (team.position >= t.moveTarget) return { ...state, turn: { ...t, step: 'CELL_EVENT' } };
      const position = team.position + 1;
      const teams = updateActive(state, (x) => ({ ...x, position }));
      return {
        ...state,
        teams,
        turn: position >= t.moveTarget ? { ...t, step: 'CELL_EVENT' } : t,
      };
    }

    case 'APPLY_CELL': {
      if (state.turn.step !== 'CELL_EVENT') return state;
      const team = state.teams[state.activeTeamIndex];
      const cell = CELLS[team.position];
      if (cell.type === 'utopia') {
        return {
          ...state,
          phase: 'ENDED',
          winnerId: team.id,
          winReason: 'utopia',
          teams: updateActive(state, (x) => ({ ...x, hasWon: true })),
          log: addLog(state, `✨ ${team.name} reached Utopia and wins the game!`, team.color),
          turn: { ...state.turn, step: 'END_TURN' },
        };
      }
      const { state: s, eliminated } = applyToActive(state, cell.effect, `cell “${cell.title}”`);
      if (eliminated) return s;
      return { ...s, turn: { ...s.turn, step: 'END_TURN' } };
    }

    case 'NEXT_TEAM': {
      if (state.phase !== 'PLAYING' || state.turn.step !== 'END_TURN') return state;
      const next = nextAliveIndex(state.teams, state.activeTeamIndex);
      if (next === -1) return checkSurvival(state);
      const wrapped = next <= state.activeTeamIndex;
      const round = wrapped ? state.round + 1 : state.round;
      let log = state.log;
      if (wrapped) log = addLog(state, `— Round ${round} —`);
      return { ...state, activeTeamIndex: next, round, turn: emptyTurn(), log };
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
