import type { Card, Cell, CellType, MapEdge, MetricKey, Metrics } from '../types';
import type { IconName } from '../components/Icon';

export interface Era {
  id: string;
  name: string;
  years: string;
  motto: string;
  from: number;
  to: number;
  color: string;
  labelAt: [number, number];
  motif: string;
}

export interface CardsContent {
  START_CARD: Card;
  DECK: Card[];
}

export interface CellsContent {
  START_ID: string;
  UTOPIA_ID: string;
  CELLS: Cell[];
  CELL_BY_ID: Record<string, Cell>;
  EDGES: MapEdge[];
  NODE_DEPTH: Record<string, number>;
  outgoingEdges: (fromId: string) => MapEdge[];
  incomingEdges: (toId: string) => MapEdge[];
  reachableInSteps: (fromId: string, steps: number, metrics: Record<string, number>) => Set<string>;
  validateCells: (cells?: Cell[], edges?: MapEdge[]) => void;
}

export interface ErasContent {
  ERAS: Era[];
  UTOPIA_COLOR: string;
  eraOfCell: (index: number) => Era | undefined;
}

export interface StringsContent {
  STRINGS: Record<string, unknown>;
  COMBO_LABELS: Record<string, string>;
  METRIC_LABELS: Record<MetricKey, string>;
}

export interface BrandContent {
  BRAND: Record<string, unknown>;
}

export interface MetricsContent {
  INITIAL_METRICS: Metrics;
  METRIC_RANGES: Record<MetricKey, [number, number]>;
  METRIC_ORDER: MetricKey[];
  STONE_COUNT: number;
  MAX_REROLLS: number;
  CRITICAL_FRACTION: number;
}

export interface TeamsContent {
  TEAM_COUNT: number;
  TEAM_SLOTS: readonly { colorName: string; color: string; ink: string }[];
  MIN_PLAYERS: number;
}

export interface CellTypesContent {
  CELL_TYPES: Record<CellType, { label: string; icon: IconName; ink: string; paper: string }>;
}

export interface BoardLayoutContent {
  TILE: number;
  STEP: number;
  BOARD_COLS: number;
  ROW_GAP: number;
  BOARD_PADDING: number;
}

/**
 * Contract a game context must fulfill.
 * The game engine/UI uses only this interface; context folder internals are private.
 */
export interface ContextManager {
  getCards(): CardsContent;
  getCells(): CellsContent;
  getEras(): ErasContent;
  getStrings(): StringsContent;
  getBrand(): BrandContent;
  getMetrics(): MetricsContent;
  getTeams(): TeamsContent;
  getCellTypes(): CellTypesContent;
  getBoardLayout(): BoardLayoutContent;
}
