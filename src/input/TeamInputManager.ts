import type { MetricKey } from '../types';

export type DrawInput = { type: 'draw' };
export type OptionChoiceInput = { type: 'option'; optionId: string };
export type ConfirmChoiceInput = { type: 'confirmChoice' };
export type RollInput = { type: 'roll' };
export type StoneRerollInput = { type: 'reroll'; stoneIndex: number };
export type KeepStonesInput = { type: 'keepStones' };
export type ConfirmMoveInput = { type: 'confirmMove' };
export type StoneChoiceInput = { type: 'stoneChoice'; stoneIndex: number };
export type BonusMetricInput = { type: 'bonusMetric'; metric: MetricKey };
export type DestinationInput = { type: 'destination'; cellId: string };
export type RouteInput = { type: 'route'; toCellId: string };
export type CellApplyInput = { type: 'applyCell' };
export type CellOptionInput = { type: 'cellOption'; optionIndex: number };
export type TargetInput = { type: 'target'; teamId: string | null };
export type EndTurnInput = { type: 'endTurn' };

export type PendingInput<T> = { status: 'none' } | { status: 'ready'; value: T };

/** Read side: the game logic consults/waits for player input here. */
export interface TeamInputReader {
  waitForDraw(): Promise<DrawInput>;
  peekDraw(): PendingInput<DrawInput>;

  waitForOptionChoice(): Promise<OptionChoiceInput>;
  peekOptionChoice(): PendingInput<OptionChoiceInput>;

  waitForConfirmChoice(): Promise<ConfirmChoiceInput>;
  peekConfirmChoice(): PendingInput<ConfirmChoiceInput>;

  waitForRoll(): Promise<RollInput>;
  peekRoll(): PendingInput<RollInput>;

  waitForStoneReroll(): Promise<StoneRerollInput>;
  peekStoneReroll(): PendingInput<StoneRerollInput>;

  waitForKeepStones(): Promise<KeepStonesInput>;
  peekKeepStones(): PendingInput<KeepStonesInput>;

  waitForConfirmMove(): Promise<ConfirmMoveInput>;
  peekConfirmMove(): PendingInput<ConfirmMoveInput>;

  waitForStoneChoice(): Promise<StoneChoiceInput>;
  peekStoneChoice(): PendingInput<StoneChoiceInput>;

  waitForBonusMetric(): Promise<BonusMetricInput>;
  peekBonusMetric(): PendingInput<BonusMetricInput>;

  waitForDestination(): Promise<DestinationInput>;
  peekDestination(): PendingInput<DestinationInput>;

  waitForRoute(): Promise<RouteInput>;
  peekRoute(): PendingInput<RouteInput>;

  waitForCellApply(): Promise<CellApplyInput>;
  peekCellApply(): PendingInput<CellApplyInput>;

  waitForCellOption(): Promise<CellOptionInput>;
  peekCellOption(): PendingInput<CellOptionInput>;

  waitForTarget(): Promise<TargetInput>;
  peekTarget(): PendingInput<TargetInput>;

  waitForEndTurn(): Promise<EndTurnInput>;
  peekEndTurn(): PendingInput<EndTurnInput>;
}

/** Write side: the UI/local player provides input here. */
export interface TeamInputWriter {
  submitDraw(): void;
  submitOptionChoice(optionId: string): void;
  submitConfirmChoice(): void;
  submitRoll(): void;
  submitStoneReroll(stoneIndex: number): void;
  submitKeepStones(): void;
  submitConfirmMove(): void;
  submitStoneChoice(stoneIndex: number): void;
  submitBonusMetric(metric: MetricKey): void;
  submitDestination(cellId: string): void;
  submitRoute(toCellId: string): void;
  submitCellApply(): void;
  submitCellOption(optionIndex: number): void;
  submitTarget(teamId: string | null): void;
  submitEndTurn(): void;
}

/**
 * Single point of interaction for a team's inputs.
 * Implementations decide how input is collected (local UI, network, AI, etc.).
 */
export interface TeamInputManager extends TeamInputReader, TeamInputWriter {
  /** Clear pending/unconsumed inputs (e.g. turn/phase reset). */
  clear(): void;
}
