import { describe, expect, it } from 'vitest';
import { CELLS, BOARD_SIZE, UTOPIA_INDEX, validateCells } from '../config/cells';
import { DECK } from '../config/cards';
import { INITIAL_METRICS, MAX_REROLLS } from '../config/initialState';
import { computeBonus, detectCombination, rerollOne, rollDice } from './dice';
import { drawCard } from './deck';
import { applyEffect } from './effects';
import { createRng } from './random';
import { distributePlayers, mergeNames, parseNamesFile, redistributePlayers } from './teams';
import { computeGeometry, pathIsSimple } from './layout';
import { ERAS } from '../config/eras';
import { gameReducer, initialGameState, type Action } from './reducer';
import type { GameState } from '../types';

describe('effects', () => {
  it('clamps metrics to their ranges', () => {
    const m = { ...INITIAL_METRICS, trust: 9, energy: 1, population: 19 };
    const { metrics, applied } = applyEffect(m, { trust: 5, energy: -4, population: 5 });
    expect(metrics.trust).toBe(10);
    expect(metrics.energy).toBe(0);
    expect(metrics.population).toBe(20);
    expect(applied).toEqual({ trust: 1, energy: -1, population: 1 });
  });
  it('does not mutate the input', () => {
    const m = { ...INITIAL_METRICS };
    applyEffect(m, { compute: 2 });
    expect(m.compute).toBe(INITIAL_METRICS.compute);
  });
});

describe('dice', () => {
  const combo = (d: number[]) => detectCombination(d).combination;
  it('detects combinations', () => {
    expect(combo([1, 3, 5, 6, 2])).toBe('none');
    expect(combo([1, 1, 3, 5, 6])).toBe('pair');
    expect(combo([1, 1, 3, 3, 6])).toBe('twoPairs');
    expect(combo([4, 4, 4, 1, 6])).toBe('threeOfAKind');
    expect(combo([1, 2, 3, 4, 4])).toBe('smallStraight');
    expect(combo([3, 4, 5, 6, 1])).toBe('smallStraight');
    expect(combo([2, 2, 5, 5, 5])).toBe('fullHouse');
    expect(combo([6, 6, 6, 6, 1])).toBe('fourOfAKind');
    expect(combo([1, 2, 3, 4, 5])).toBe('largeStraight');
    expect(combo([6, 5, 4, 3, 2])).toBe('largeStraight');
    expect(combo([3, 3, 3, 3, 3])).toBe('fiveOfAKind');
  });
  it('maps combinations to power levels and scales the bonus', () => {
    expect(detectCombination([1, 3, 5, 6, 2]).power).toBe(0);
    expect(detectCombination([1, 1, 3, 5, 6]).power).toBe(1);
    expect(detectCombination([1, 1, 3, 3, 6]).power).toBe(2);
    expect(detectCombination([1, 2, 3, 4, 5]).power).toBe(3);
    expect(computeBonus(1, 0)).toBe(0);
    expect(computeBonus(1, 3)).toBe(3);
    expect(computeBonus(2, 2)).toBe(4);
  });
  it('rolls 5 values between 1 and 6', () => {
    const d = rollDice(createRng(42));
    expect(d).toHaveLength(5);
    d.forEach((v) => expect(v >= 1 && v <= 6).toBe(true));
  });
  it('rerolls exactly one die', () => {
    const dice = [1, 2, 3, 4, 5];
    for (let seed = 0; seed < 50; seed++) {
      const next = rerollOne(dice, 2, createRng(seed));
      expect(next.filter((_, i) => i !== 2)).toEqual([1, 2, 4, 5]);
    }
  });
});

describe('team distribution', () => {
  it('is balanced (±1) and keeps everyone', () => {
    for (let n = 4; n <= 23; n++) {
      const players = Array.from({ length: n }, (_, i) => `P${i}`);
      const groups = distributePlayers(players, createRng(n));
      expect(groups).toHaveLength(4);
      const sizes = groups.map((g) => g.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      expect(groups.flat().sort()).toEqual([...players].sort());
    }
  });
  it('reshuffle gives a different distribution', () => {
    const players = Array.from({ length: 9 }, (_, i) => `P${i}`);
    const sortKey = (g: string[][]) => JSON.stringify(g.map((x) => [...x].sort()));
    const a = distributePlayers(players, createRng(1));
    for (let seed = 0; seed < 30; seed++) {
      const b = redistributePlayers(players, a, createRng(seed));
      expect(sortKey(b)).not.toBe(sortKey(a));
    }
  });
});

describe('name import', () => {
  it('parses one name per line and skips duplicates and blanks', () => {
    const names = parseNamesFile('﻿Amina\r\n  Bilal \n\nchloe\namina\n');
    expect(names).toEqual(['Amina', 'Bilal', 'chloe', 'amina']);
    const r = mergeNames(['Chloe'], names);
    expect(r.players).toEqual(['Chloe', 'Amina', 'Bilal']);
    expect(r.added).toBe(2);
    expect(r.skipped).toBe(2);
    const s = gameReducer({ ...initialGameState(), phase: 'PLAYERS' }, { type: 'ADD_PLAYERS', names });
    expect(s.players).toEqual(['Amina', 'Bilal', 'chloe']);
  });
});

describe('board layout', () => {
  it('has one position per cell and no overlapping tiles', () => {
    const g = computeGeometry();
    expect(g.cells).toHaveLength(BOARD_SIZE);
    expect(pathIsSimple()).toBe(true);
    g.cells.forEach((p) => {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(g.width);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(g.height);
    });
  });
  it('eras cover every cell except Utopia exactly once', () => {
    for (let i = 0; i < BOARD_SIZE - 1; i++) {
      expect(ERAS.filter((e) => i >= e.from && i <= e.to)).toHaveLength(1);
    }
  });
});

describe('deck', () => {
  it('reshuffles the discard pile when empty', () => {
    const rng = createRng(3);
    let r = drawCard(DECK.slice(0, 2), DECK.slice(2, 5), rng);
    r = drawCard(r.deck, r.discard, rng);
    expect(r.deck).toHaveLength(0);
    expect(r.discard).toHaveLength(5);
    r = drawCard(r.deck, r.discard, rng);
    expect(r.reshuffled).toBe(true);
    expect(r.deck).toHaveLength(4);
    expect(r.discard).toEqual([r.card]);
  });
});

describe('cells config', () => {
  it('is valid', () => {
    expect(CELLS).toHaveLength(BOARD_SIZE);
    expect(() => validateCells()).not.toThrow();
  });
  it('throws on a bad board', () => {
    expect(() => validateCells(CELLS.slice(1), BOARD_SIZE - 1)).toThrow();
    expect(() => validateCells(CELLS, 41)).toThrow();
  });
});

// ---- reducer flow ----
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
    { type: 'APPLY_INTRO' }, // idempotent
    { type: 'START_PLAYING', seed: 2 },
  );
}

describe('reducer', () => {
  it('requires 4 players and unique names', () => {
    let s = run(initialGameState(), { type: 'GO_PLAYERS' }, add('a'), add('A'));
    expect(s.players).toEqual(['a']);
    expect(run(s, { type: 'FORM_TEAMS', seed: 1 }).phase).toBe('PLAYERS');
    s = run(s, add('b'), add('c'), add('d'), { type: 'FORM_TEAMS', seed: 1 }, { type: 'CONFIRM_TEAMS' });
    expect(run(s, { type: 'SET_TEAM_NAMES', names: ['x', 'X', 'y', 'z'] }).phase).toBe('NAMING');
    expect(run(s, { type: 'SET_TEAM_NAMES', names: ['x', '', 'y', 'z'] }).phase).toBe('NAMING');
    expect(run(s, { type: 'SET_TEAM_NAMES', names: ['w', 'x', 'y', 'z'] }).phase).toBe('INTRO');
  });

  it('applies the 2017 card exactly once to every team', () => {
    const s = playingState();
    expect(s.phase).toBe('PLAYING');
    s.teams.forEach((t) => {
      expect(t.metrics.compute).toBe(INITIAL_METRICS.compute + 1);
      expect(t.position).toBe(0);
    });
  });

  it('limits rerolls to 3, one die each', () => {
    let s = run(playingState(), { type: 'DRAW_CARD', seed: 5 }, { type: 'APPLY_CARD_EVENT' }, { type: 'ROLL', seed: 6 });
    expect(s.turn.step).toBe('REROLL');
    for (let i = 0; i < 5; i++) {
      const before = s.turn.dice;
      s = gameReducer(s, { type: 'REROLL_DIE', index: 0, seed: 100 + i });
      expect(s.turn.dice.slice(1)).toEqual(before.slice(1));
    }
    expect(s.turn.rerollsLeft).toBe(0);
    const frozen = s.turn.dice;
    s = gameReducer(s, { type: 'REROLL_DIE', index: 1, seed: 999 });
    expect(s.turn.dice).toBe(frozen);
    expect(MAX_REROLLS).toBe(3);
  });

  it('plays a full turn and moves by the chosen die', () => {
    let s = run(
      playingState(),
      { type: 'DRAW_CARD', seed: 5 },
      { type: 'APPLY_CARD_EVENT' },
      { type: 'ROLL', seed: 6 },
      { type: 'STOP_REROLL' },
      { type: 'APPLY_BONUS' },
      { type: 'CHOOSE_DIE', index: 3 },
    );
    const steps = s.turn.dice[3];
    s = gameReducer(s, { type: 'CONFIRM_MOVE' });
    for (let i = 0; i < 10; i++) s = gameReducer(s, { type: 'MOVE_STEP' });
    expect(s.teams[0].position).toBe(steps);
    expect(s.turn.step).toBe('CELL_EVENT');
    s = run(s, { type: 'APPLY_CELL' }, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(1);
    expect(s.turn.step).toBe('DRAW_CARD');
  });

  it('eliminates at population 0, skips the team, and the survivor wins', () => {
    let s = playingState();
    const killer = DECK.find((c) => (c.event.effect.population ?? 0) < 0)!;
    const brink = (st: GameState, idx: number): GameState => ({
      ...st,
      activeTeamIndex: idx,
      teams: st.teams.map((t, i) => (i === idx ? { ...t, metrics: { ...t.metrics, population: 1 } } : t)),
      deck: [killer, ...st.deck],
      turn: { step: 'DRAW_CARD', dice: [], rerollsLeft: 3 },
    });
    s = run(brink(s, 0), { type: 'DRAW_CARD', seed: 1 }, { type: 'APPLY_CARD_EVENT' });
    expect(s.teams[0].eliminated).toBe(true);
    expect(s.turn.step).toBe('END_TURN');
    s = gameReducer(s, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(1);

    s = run(brink(s, 1), { type: 'DRAW_CARD', seed: 1 }, { type: 'APPLY_CARD_EVENT' });
    expect(s.phase).toBe('PLAYING');
    s = run(brink(s, 2), { type: 'DRAW_CARD', seed: 1 }, { type: 'APPLY_CARD_EVENT' });
    expect(s.phase).toBe('ENDED');
    expect(s.winReason).toBe('survival');
    expect(s.winnerId).toBe(s.teams[3].id);
  });

  it('skips eliminated teams in turn order', () => {
    let s = playingState();
    s = {
      ...s,
      teams: s.teams.map((t, i) => (i === 1 || i === 2 ? { ...t, eliminated: true } : t)),
      turn: { ...s.turn, step: 'END_TURN' },
    };
    s = gameReducer(s, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(3);
    s = gameReducer({ ...s, turn: { ...s.turn, step: 'END_TURN' } }, { type: 'NEXT_TEAM' });
    expect(s.activeTeamIndex).toBe(0);
    expect(s.round).toBe(2);
  });

  it('reaching Utopia (with overshoot) wins the game', () => {
    let s = playingState();
    s = { ...s, teams: s.teams.map((t, i) => (i === 0 ? { ...t, position: UTOPIA_INDEX - 1 } : t)) };
    s = run(s, { type: 'DRAW_CARD', seed: 5 }, { type: 'APPLY_CARD_EVENT' }, { type: 'ROLL', seed: 6 }, { type: 'STOP_REROLL' }, { type: 'APPLY_BONUS' });
    const idx = s.turn.dice.indexOf(Math.max(...s.turn.dice));
    s = run(s, { type: 'CHOOSE_DIE', index: idx }, { type: 'CONFIRM_MOVE' });
    for (let i = 0; i < 10; i++) s = gameReducer(s, { type: 'MOVE_STEP' });
    expect(s.teams[0].position).toBe(UTOPIA_INDEX);
    s = gameReducer(s, { type: 'APPLY_CELL' });
    expect(s.phase).toBe('ENDED');
    expect(s.winReason).toBe('utopia');
  });

  it('ignores actions in the wrong step', () => {
    const s = playingState();
    expect(gameReducer(s, { type: 'ROLL', seed: 1 })).toBe(s);
    expect(gameReducer(s, { type: 'APPLY_CELL' })).toBe(s);
  });
});
