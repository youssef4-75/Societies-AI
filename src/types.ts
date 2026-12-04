export type MetricKey =
  | 'compute'
  | 'energy'
  | 'engineers'
  | 'trust'
  | 'governance'
  | 'innovation'
  | 'population';

export type BonusMetric = Exclude<MetricKey, 'population'>;

export type Metrics = Record<MetricKey, number>;

/** Signed deltas applied to metrics. */
export type Effect = Partial<Record<MetricKey, number>>;

export interface Card {
  id: string;
  title: string;
  year?: number;
  /** Educational text shown to the audience. */
  description: string;
  bonus: { metric: BonusMetric; amount: number };
  event: { text: string; effect: Effect };
}

export type CellType = 'start' | 'neutral' | 'boom' | 'crisis' | 'policy' | 'milestone' | 'utopia';

export interface Cell {
  index: number;
  type: CellType;
  title: string;
  description: string;
  effect: Effect;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  colorName: string;
  players: string[];
  metrics: Metrics;
  position: number;
  eliminated: boolean;
  hasWon: boolean;
}

export type Phase = 'HOME' | 'PLAYERS' | 'TEAMS' | 'NAMING' | 'INTRO' | 'PLAYING' | 'ENDED';

export type TurnStep =
  | 'DRAW_CARD'
  | 'SHOW_CARD'
  | 'ROLL'
  | 'REROLL'
  | 'APPLY_BONUS'
  | 'CHOOSE_DIE'
  | 'MOVE'
  | 'CELL_EVENT'
  | 'END_TURN';

export interface LogEntry {
  id: number;
  text: string;
  color?: string;
}

export interface TurnState {
  step: TurnStep;
  card?: Card;
  dice: number[];
  rerollsLeft: number;
  /** Index of the die rerolled last (for animation). */
  lastRerolled?: number;
  chosenDie?: number;
  /** Target cell index while moving. */
  moveTarget?: number;
  /** Per-step deltas actually applied (for highlighting changes in the UI). */
  lastDelta?: Effect;
}

export interface GameState {
  phase: Phase;
  players: string[];
  teams: Team[];
  activeTeamIndex: number;
  round: number;
  deck: Card[];
  discard: Card[];
  turn: TurnState;
  log: LogEntry[];
  winnerId?: string;
  winReason?: 'survival' | 'utopia' | 'deck_exhausted' | 'none';
  /** Snapshot of metrics before the intro card, for the before/after screen. */
  introBefore?: Metrics[];
  introApplied?: boolean;
}
