import { useEffect, useMemo } from 'react';
import type { Dispatch } from 'react';
import type { Action } from '../logic/reducer';
import { newSeed } from '../logic/random';
import { LocalTeamInputManager } from './LocalTeamInputManager';
import type { AnyTeamInput } from './LocalTeamInputManager';

/**
 * Creates a local TeamInputManager and bridges submitted inputs to the game reducer.
 * The UI submits inputs to the manager; the manager is the single input boundary.
 */
export function useLocalTeamInputManager(dispatch: Dispatch<Action>) {
  const input = useMemo(() => new LocalTeamInputManager(), []);

  useEffect(() => {
    return input.onSubmit((e: AnyTeamInput) => {
      switch (e.type) {
        case 'draw':
          dispatch({ type: 'DRAW_CARD', seed: newSeed() });
          break;
        case 'option':
          dispatch({ type: 'CHOOSE_OPTION', optionId: e.optionId });
          break;
        case 'confirmChoice':
          // No direct reducer action; option choice is submitted via submitOptionChoice.
          break;
        case 'roll':
          dispatch({ type: 'ROLL', seed: newSeed() });
          break;
        case 'reroll':
          dispatch({ type: 'REROLL_STONE', index: e.stoneIndex, seed: newSeed() });
          break;
        case 'keepStones':
          dispatch({ type: 'STOP_REROLL' });
          break;
        case 'stoneChoice':
          dispatch({ type: 'CHOOSE_STONE', index: e.stoneIndex });
          break;
        case 'confirmMove':
          dispatch({ type: 'CONFIRM_MOVE' });
          break;
        case 'bonusMetric':
          dispatch({ type: 'APPLY_BONUS', metric: e.metric });
          break;
        case 'destination':
          // Destination is resolved by the UI into stoneChoice+confirmMove.
          break;
        case 'route':
          dispatch({ type: 'CHOOSE_ROUTE', toCellId: e.toCellId });
          break;
        case 'applyCell':
          dispatch({ type: 'APPLY_CELL' });
          break;
        case 'cellOption':
          dispatch({ type: 'CHOOSE_CELL_OPTION', index: e.optionIndex });
          break;
        case 'target':
          if (e.teamId) dispatch({ type: 'RESOLVE_CELL_TARGET', teamId: e.teamId });
          else dispatch({ type: 'DECLINE_CELL' });
          break;
        case 'endTurn':
          dispatch({ type: 'NEXT_TEAM' });
          break;
      }
    });
  }, [dispatch, input]);

  return input;
}
