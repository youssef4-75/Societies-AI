export type MetricKey =
  | 'compute'
  | 'engineers'
  | 'governance'
  | 'innovation'
  | 'population';

export type Metrics = Record<MetricKey, number>;

/** Net metric delta of a bundle (display/logging). */
export type Effect = Partial<Record<MetricKey, number>>;

/* ------------------------------------------------------------------ conditions & stat ops */

export interface MetricCondition {
  metric: MetricKey;
  gte?: number;
  lte?: number;
}

export type Condition =
  | MetricCondition
  | { metricIsHighest: MetricKey }
  | { metricIsLowest: MetricKey };

/**
 * One stat operation, evaluated by STAT_OP_HANDLERS (logic/handlers/statOps.ts).
 * New op kind = one handler + one registry entry (todo.md §2).
 */
export type StatOp =
  | { kind: 'delta'; metric: MetricKey; amount: number }
  | { kind: 'convert'; from: MetricKey; to: MetricKey; spend: number; gain: number; times?: number }
  | { kind: 'multiply'; metric: MetricKey; factor: number }
  | { kind: 'scaleBy'; metric: MetricKey; basedOn: MetricKey; per: number; cap?: number }
  | { kind: 'swap'; a: MetricKey; b: MetricKey }
  | { kind: 'setAtLeast'; metric: MetricKey; value: number }
  | { kind: 'conditional'; if: Condition; then: StatOp[]; else?: StatOp[] };

/* ------------------------------------------------------------------ cards */

export interface CardOption {
  id: string;
  label: string;
  /** Applied to every living society (global-event cards), after own effects, before own spend. */
  effectsAll?: StatOp[];
  requires?: Partial<Record<MetricKey, number>>;
  effects?: StatOp[];
  spend?: Partial<Record<MetricKey, number>>;
}

export interface Card {
  id: string;
  title: string;
  year?: number;
  description: string;
  category?: string;
  /** Global-event card: its options' effectsAll hit every society (pandemic-style). */
  global?: boolean;
  options: CardOption[];
}

/* ------------------------------------------------------------------ targeting */

export type TargetMode = 'choose' | 'leader' | 'last' | 'nearestAhead' | 'nearestBehind' | 'random';

export interface TargetSpec {
  mode: TargetMode;
}

/* ------------------------------------------------------------------ cells & map */

export type CellType = 'start' | 'neutral' | 'boom' | 'crisis' | 'policy' | 'milestone' | 'utopia';

export interface CellChoice {
  label: string;
  ops?: StatOp[];
}

/**
 * Immediate cell behaviour (no items, nothing held for later), evaluated by
 * CELL_ACTION_HANDLERS (logic/handlers/cellActions.ts).
 */
export type CellAction =
  | { kind: 'none' }
  | { kind: 'stats'; ops: StatOp[] }
  | { kind: 'choice'; options: CellChoice[] }
  | { kind: 'conditional'; if: Condition; then: CellAction; else?: CellAction }
  // position
  | { kind: 'shortcut'; to: string }
  | { kind: 'setback'; to: string }
  | { kind: 'repeatMove' }
  | { kind: 'secretPassage'; to: string }
  | { kind: 'pushBack'; target: TargetSpec }
  // turn
  | { kind: 'extraTurn'; if?: Condition }
  | { kind: 'stuck' }
  // one society, metrics
  | { kind: 'tax'; metric: MetricKey; amount: number }
  | { kind: 'leaderPenalty'; metric: MetricKey; amount: number }
  | { kind: 'underdogBoost'; metric: MetricKey; amount: number }
  | { kind: 'duel'; metric: MetricKey; amount: number; target: TargetSpec }
  | { kind: 'neighborEffect'; metric: MetricKey; amount: number }
  | { kind: 'trade'; giveMetric: MetricKey; giveAmount: number; receiveMetric: MetricKey; receiveAmount: number; target: TargetSpec }
  | { kind: 'passingBonus'; metric: MetricKey; amount: number }
  // all societies, metrics
  | { kind: 'harvest'; metric: MetricKey; thresholdMetric: MetricKey; threshold: number; highAmount: number; lowAmount: number }
  | { kind: 'redistribution'; metric: MetricKey }
  // map / routing (immediate or next-crossroad state, never an item)
  | { kind: 'tollGate'; branchFamily: string }
  | { kind: 'forcedRoute'; branchFamily: string; target: TargetSpec }
  | { kind: 'scout' }
  | { kind: 'sharedPool'; metric: MetricKey; taxAmount: number }
  | { kind: 'roadClosure'; branchFamily: string };

export interface Cell {
  id: string;
  /** Topological order along the main route (eras, display). */
  order: number;
  /** Grid coordinates for rendering (fractional allowed). */
  grid: [number, number];
  type: CellType;
  title: string;
  description: string;
  action: CellAction;
}

export interface MapEdge {
  from: string;
  to: string;
  /** Branch segment this edge belongs to (crossroad choices offer families). */
  branchFamily: string;
  /** Toll paid when traversing this edge forwards (fork edges only). */
  costMetric?: MetricKey;
  costAmount?: number;
  label?: string;
}

/* ------------------------------------------------------------------ resolution plans */

export interface ResolutionPlan {
  statChanges: { teamId: string; metrics: Metrics; applied: Effect }[];
  positionChanges: { teamId: string; to: string }[];
  extraTurnChanges: { teamId: string; extraTurns: number }[];
  stuckChanges: { teamId: string; stuckCellId: string | null }[];
  forcedChanges: { teamId: string; branchFamily: string | null }[];
  scoutChanges: { teamId: string; scoutNext: boolean }[];
  closureChanges: { branchFamily: string; closed: boolean }[];
  poolChanges: { cellId: string; amount: number }[];
  notes: { text: string; teamId?: string }[];
  needsTarget?: boolean;
  targetIds?: string[];
}

/* ------------------------------------------------------------------ teams & state */

export interface Team {
  id: string;
  name: string;
  color: string;
  colorName: string;
  players: string[];
  metrics: Metrics;
  /** Current map node id. */
  cellId: string;
  /** Node occupied before this society's last own move (pushBack returns here). */
  prevCellId: string;
  /** Cumulative forward steps ever taken (leader tie-break). */
  totalSteps: number;
  eliminated: boolean;
  hasWon: boolean;
  /** Stuck at this cell until another society lands here (or skipped while stuck). */
  stuckCellId: string | null;
  /** Branch family this society must take at its next crossroad. */
  forcedBranchId: string | null;
  /** Next crossroad choice shows full branch effects. */
  scoutNext: boolean;
  extraTurns: number;
}

export type Phase = 'HOME' | 'PLAYERS' | 'TEAMS' | 'NAMING' | 'INTRO' | 'PLAYING' | 'ENDED';

export type TurnStep =
  | 'DRAW_CARD'
  | 'SHOW_CARD'
  | 'ROLL'
  | 'REROLL'
  | 'BONUS_CHOICE'
  | 'CHOOSE_STONE'
  | 'MOVE'
  | 'ROUTE_CHOICE'
  | 'CELL_EVENT'
  | 'SELECT_TARGET'
  | 'END_TURN';

export interface LogEntry {
  id: number;
  text: string;
  color?: string;
}

export interface TurnState {
  step: TurnStep;
  card?: Card;
  chosenOptionId?: string;
  /** Edges still to traverse in this move. */
  stepsRemaining?: number;
  /** +1 forward along edges, −1 backwards against them. */
  moveDirection?: 1 | -1;
  /** Edges traversed so far in this move (repeatMove replays this count). */
  moveStepsTaken?: number;
  /** Route-choice branch removed by a road closure this move (persisted over refresh). */
  closedBranchId?: string;
  /** A repeatMove cell has already fired this turn (loop guard). */
  repeatUsed?: boolean;
  /** Fate stones rolled this turn (movement is random, then chosen). */
  stones: number[];
  rerollsLeft: number;
  chosenStone?: number;
  /** Stone index rerolled last (animation). */
  lastRerolled?: number;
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
  /** Shared-pool balances by cell id. */
  pools: Record<string, number>;
  /** Closed branch families (road closures), consumed by the next society there. */
  closures: Record<string, boolean>;
  winnerId?: string;
  winReason?: 'survival' | 'utopia' | 'deck_exhausted' | 'none';
  introBefore?: Metrics[];
  introApplied?: boolean;
}
