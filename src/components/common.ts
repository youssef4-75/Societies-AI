import type { Dispatch } from 'react';
import type { Action } from '../logic/reducer';
import type { GameState } from '../types';

export interface ScreenProps {
  state: GameState;
  dispatch: Dispatch<Action>;
}

/** Black or white text, whichever reads better on the given hex background. */
export function contrastText(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#1f2937' : '#ffffff';
}

/** CSS custom properties for a team's color and readable text on it. */
export function teamVars(color: string): Record<string, string> {
  return { '--team': color, '--team-text': contrastText(color) };
}
