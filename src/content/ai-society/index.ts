import type { ContextManager } from '../context.types';
import { START_CARD, DECK } from './cards';
import {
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
} from './cells';
import { ERAS, UTOPIA_COLOR, eraOfCell } from './eras';
import { STRINGS, COMBO_LABELS, METRIC_LABELS } from './strings';
import { BRAND } from './brand';
import {
  INITIAL_METRICS,
  METRIC_RANGES,
  METRIC_ORDER,
  STONE_COUNT,
  MAX_REROLLS,
  CRITICAL_FRACTION,
} from './initialState';
import { TEAM_COUNT, TEAM_SLOTS, MIN_PLAYERS } from './teams';
import { CELL_TYPES } from './cellTypes';
import { TILE, STEP, BOARD_COLS, ROW_GAP, BOARD_PADDING } from './boardLayout';

/** AI & Society context. Only this export is public; everything else in this folder is private. */
export const contextManager = {
  getCards: () => ({ START_CARD, DECK }),
  getCells: () => ({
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
  }),
  getEras: () => ({ ERAS, UTOPIA_COLOR, eraOfCell }),
  getStrings: () => ({ STRINGS, COMBO_LABELS, METRIC_LABELS }),
  getBrand: () => ({ BRAND }),
  getMetrics: () => ({
    INITIAL_METRICS,
    METRIC_RANGES,
    METRIC_ORDER,
    STONE_COUNT,
    MAX_REROLLS,
    CRITICAL_FRACTION,
  }),
  getTeams: () => ({ TEAM_COUNT, TEAM_SLOTS, MIN_PLAYERS }),
  getCellTypes: () => ({ CELL_TYPES }),
  getBoardLayout: () => ({ TILE, STEP, BOARD_COLS, ROW_GAP, BOARD_PADDING }),
} satisfies ContextManager;
