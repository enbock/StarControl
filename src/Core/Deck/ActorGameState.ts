type OperatorMode =
  | 'flight'
  | 'combat'
  | 'turret'
  | 'missile'
  | 'scanning'
  | 'mining'
  | 'quantum-navigation'
  | 'refuel'
  | 'salvage';

export type { OperatorMode };

export default interface ActorGameState {
  readonly operatorMode: OperatorMode | null;
}
