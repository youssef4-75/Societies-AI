import type { MetricKey } from '../types';
import type {
  BonusMetricInput,
  CellApplyInput,
  CellOptionInput,
  ConfirmChoiceInput,
  DestinationInput,
  DrawInput,
  EndTurnInput,
  OptionChoiceInput,
  PendingInput,
  RollInput,
  RouteInput,
  StoneChoiceInput,
  StoneRerollInput,
  KeepStonesInput,
  ConfirmMoveInput,
  TargetInput,
  TeamInputManager,
} from './TeamInputManager';

export type AnyTeamInput =
  | DrawInput
  | OptionChoiceInput
  | ConfirmChoiceInput
  | RollInput
  | StoneRerollInput
  | KeepStonesInput
  | StoneChoiceInput
  | ConfirmMoveInput
  | BonusMetricInput
  | DestinationInput
  | RouteInput
  | CellApplyInput
  | CellOptionInput
  | TargetInput
  | EndTurnInput;

type Resolver<T> = (value: T) => void;

class InputSlot<T> {
  private value: T | null = null;
  private waiters: Resolver<T>[] = [];

  peek(): PendingInput<T> {
    return this.value === null ? { status: 'none' } : { status: 'ready', value: this.value };
  }

  wait(): Promise<T> {
    if (this.value !== null) {
      const v = this.value;
      this.value = null;
      return Promise.resolve(v);
    }
    return new Promise<T>((resolve) => {
      this.waiters.push(resolve);
    });
  }

  submit(value: T): void {
    if (this.waiters.length > 0) {
      const resolve = this.waiters.shift()!;
      resolve(value);
      return;
    }
    this.value = value;
  }

  clear(): void {
    this.value = null;
    this.waiters = [];
  }
}

/**
 * Local (same-device) input manager.
 * The UI submits inputs; the game logic waits for / peeks at them.
 */
export class LocalTeamInputManager implements TeamInputManager {
  private listeners: ((input: AnyTeamInput) => void)[] = [];

  private draw = new InputSlot<DrawInput>();
  private option = new InputSlot<OptionChoiceInput>();
  private confirmChoice = new InputSlot<ConfirmChoiceInput>();
  private roll = new InputSlot<RollInput>();
  private stoneReroll = new InputSlot<StoneRerollInput>();
  private keepStones = new InputSlot<KeepStonesInput>();
  private confirmMove = new InputSlot<ConfirmMoveInput>();
  private stoneChoice = new InputSlot<StoneChoiceInput>();
  private bonusMetric = new InputSlot<BonusMetricInput>();
  private destination = new InputSlot<DestinationInput>();
  private route = new InputSlot<RouteInput>();
  private cellApply = new InputSlot<CellApplyInput>();
  private cellOption = new InputSlot<CellOptionInput>();
  private target = new InputSlot<TargetInput>();
  private endTurn = new InputSlot<EndTurnInput>();

  /** Subscribe to submitted inputs (used to bridge UI -> game logic). */
  onSubmit(listener: (input: AnyTeamInput) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private emit(input: AnyTeamInput): void {
    for (const l of this.listeners) l(input);
  }

  waitForDraw() { return this.draw.wait(); }
  peekDraw() { return this.draw.peek(); }
  submitDraw() { const v: DrawInput = { type: 'draw' }; this.draw.submit(v); this.emit(v); }

  waitForOptionChoice() { return this.option.wait(); }
  peekOptionChoice() { return this.option.peek(); }
  submitOptionChoice(optionId: string) { const v: OptionChoiceInput = { type: 'option', optionId }; this.option.submit(v); this.emit(v); }

  waitForConfirmChoice() { return this.confirmChoice.wait(); }
  peekConfirmChoice() { return this.confirmChoice.peek(); }
  submitConfirmChoice() { const v: ConfirmChoiceInput = { type: 'confirmChoice' }; this.confirmChoice.submit(v); this.emit(v); }

  waitForRoll() { return this.roll.wait(); }
  peekRoll() { return this.roll.peek(); }
  submitRoll() { const v: RollInput = { type: 'roll' }; this.roll.submit(v); this.emit(v); }

  waitForStoneReroll() { return this.stoneReroll.wait(); }
  peekStoneReroll() { return this.stoneReroll.peek(); }
  submitStoneReroll(stoneIndex: number) { const v: StoneRerollInput = { type: 'reroll', stoneIndex }; this.stoneReroll.submit(v); this.emit(v); }

  waitForKeepStones() { return this.keepStones.wait(); }
  peekKeepStones() { return this.keepStones.peek(); }
  submitKeepStones() { const v: KeepStonesInput = { type: 'keepStones' }; this.keepStones.submit(v); this.emit(v); }

  waitForConfirmMove() { return this.confirmMove.wait(); }
  peekConfirmMove() { return this.confirmMove.peek(); }
  submitConfirmMove() { const v: ConfirmMoveInput = { type: 'confirmMove' }; this.confirmMove.submit(v); this.emit(v); }

  waitForStoneChoice() { return this.stoneChoice.wait(); }
  peekStoneChoice() { return this.stoneChoice.peek(); }
  submitStoneChoice(stoneIndex: number) { const v: StoneChoiceInput = { type: 'stoneChoice', stoneIndex }; this.stoneChoice.submit(v); this.emit(v); }

  waitForBonusMetric() { return this.bonusMetric.wait(); }
  peekBonusMetric() { return this.bonusMetric.peek(); }
  submitBonusMetric(metric: MetricKey) { const v: BonusMetricInput = { type: 'bonusMetric', metric }; this.bonusMetric.submit(v); this.emit(v); }

  waitForDestination() { return this.destination.wait(); }
  peekDestination() { return this.destination.peek(); }
  submitDestination(cellId: string) { const v: DestinationInput = { type: 'destination', cellId }; this.destination.submit(v); this.emit(v); }

  waitForRoute() { return this.route.wait(); }
  peekRoute() { return this.route.peek(); }
  submitRoute(toCellId: string) { const v: RouteInput = { type: 'route', toCellId }; this.route.submit(v); this.emit(v); }

  waitForCellApply() { return this.cellApply.wait(); }
  peekCellApply() { return this.cellApply.peek(); }
  submitCellApply() { const v: CellApplyInput = { type: 'applyCell' }; this.cellApply.submit(v); this.emit(v); }

  waitForCellOption() { return this.cellOption.wait(); }
  peekCellOption() { return this.cellOption.peek(); }
  submitCellOption(optionIndex: number) { const v: CellOptionInput = { type: 'cellOption', optionIndex }; this.cellOption.submit(v); this.emit(v); }

  waitForTarget() { return this.target.wait(); }
  peekTarget() { return this.target.peek(); }
  submitTarget(teamId: string | null) { const v: TargetInput = { type: 'target', teamId }; this.target.submit(v); this.emit(v); }

  waitForEndTurn() { return this.endTurn.wait(); }
  peekEndTurn() { return this.endTurn.peek(); }
  submitEndTurn() { const v: EndTurnInput = { type: 'endTurn' }; this.endTurn.submit(v); this.emit(v); }

  clear(): void {
    this.draw.clear();
    this.option.clear();
    this.confirmChoice.clear();
    this.roll.clear();
    this.stoneReroll.clear();
    this.keepStones.clear();
    this.confirmMove.clear();
    this.stoneChoice.clear();
    this.bonusMetric.clear();
    this.destination.clear();
    this.route.clear();
    this.cellApply.clear();
    this.cellOption.clear();
    this.target.clear();
    this.endTurn.clear();
  }
}
