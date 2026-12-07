import { useEffect, useReducer } from 'react';
import type { GameState } from '../types';
import { gameReducer, initialGameState } from './reducer';

const STORAGE_KEY = 'societies-ai:game:v7';

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function load(): GameState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GameState;
      if (parsed && typeof parsed.phase === 'string' && Array.isArray(parsed.teams)) return parsed;
    }
  } catch {
    /* ignore corrupt save */
  }
  return initialGameState();
}

/** Game state with localStorage persistence so a page refresh keeps the session. */
export function useGame() {
  const [state, dispatch] = useReducer(gameReducer, undefined, load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or disabled */
    }
  }, [state]);
  return [state, dispatch] as const;
}
