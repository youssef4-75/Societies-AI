import { contextManager as aiSociety } from './ai-society';
// import { contextManager as aliens } from './aliens';

export type {
  ContextManager,
  CardsContent,
  CellsContent,
  ErasContent,
  StringsContent,
  BrandContent,
  MetricsContent,
  TeamsContent,
  CellTypesContent,
  BoardLayoutContent,
  Era,
} from './context.types';

// === ACTIVE CONTEXT (switch here) ===
// Change this to another imported context manager to switch the whole game.
export const content = aiSociety;

// Convenience named exports (derived from the active context manager).
export const { START_CARD, DECK } = content.getCards();
export const {
  START_ID,
  UTOPIA_ID,
  CELLS,
  CELL_BY_ID,
  EDGES,
  NODE_DEPTH,
  outgoingEdges,
  incomingEdges,
  reachableInSteps,
  validateCells,
} = content.getCells();
export const { ERAS, UTOPIA_COLOR, eraOfCell } = content.getEras();
export const { STRINGS, COMBO_LABELS, METRIC_LABELS } = content.getStrings();
export const { BRAND } = content.getBrand();
export const {
  INITIAL_METRICS,
  METRIC_RANGES,
  METRIC_ORDER,
  STONE_COUNT,
  MAX_REROLLS,
  CRITICAL_FRACTION,
} = content.getMetrics();
export const { TEAM_COUNT, TEAM_SLOTS, MIN_PLAYERS } = content.getTeams();
export const { CELL_TYPES } = content.getCellTypes();
export const { TILE, STEP, BOARD_COLS, ROW_GAP, BOARD_PADDING } = content.getBoardLayout();
