type GearDeployment = 'retracted' | 'deploying' | 'deployed' | 'retracting';

type QuantumTravelPhase = 'off' | 'idle' | 'aligning' | 'traveling' | 'cooldown';

interface QuantumTravelState {
  readonly phase: QuantumTravelPhase | null;
  readonly etaSeconds: number | null;
  readonly remainingDistanceM: number | null;
}

export type { GearDeployment, QuantumTravelPhase, QuantumTravelState };

export default interface VehicleGameState {
  readonly gear: GearDeployment | null;
  readonly ifcsCoupled: boolean | null;
  readonly hydrogenFuel: number | null;
  readonly quantumFuel: number | null;
  readonly quantumTravel: QuantumTravelState | null;
  readonly doorsLocked: boolean | null;
}
