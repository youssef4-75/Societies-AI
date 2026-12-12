export type {
  TeamInputManager,
  TeamInputReader,
  TeamInputWriter,
  PendingInput,
  DrawInput,
  OptionChoiceInput,
  ConfirmChoiceInput,
  RollInput,
  StoneRerollInput,
  KeepStonesInput,
  ConfirmMoveInput,
  StoneChoiceInput,
  BonusMetricInput,
  DestinationInput,
  RouteInput,
  CellApplyInput,
  CellOptionInput,
  TargetInput,
  EndTurnInput,
} from './TeamInputManager';
export { LocalTeamInputManager } from './LocalTeamInputManager';
export type { AnyTeamInput } from './LocalTeamInputManager';
export { useLocalTeamInputManager } from './useLocalTeamInputManager';
