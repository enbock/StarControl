import type { QuantumTravelPhase, QuantumTravelState } from '../../../../../Core/Deck/VehicleGameState.js';
import { NO_DATA_TEXT } from '../ButtonFace/ButtonFace.js';

export const QUANTUM_TRAVEL_NO_DATA_TEXT = NO_DATA_TEXT;

type StateWord = 'OFF' | 'IDLE' | 'ALIGNING' | 'COOLDOWN';

type StatePhase = Exclude<QuantumTravelPhase, 'traveling'>;

export type QuantumTravelDisplay =
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'state'; readonly state: StatePhase; readonly word: StateWord }
  | { readonly kind: 'traveling'; readonly state: 'traveling'; readonly eta: string; readonly distance: string };

const STATE_WORDS: Readonly<Record<StatePhase, StateWord>> = {
  off: 'OFF',
  idle: 'IDLE',
  aligning: 'ALIGNING',
  cooldown: 'COOLDOWN',
};

const UNAVAILABLE_DISPLAY: QuantumTravelDisplay = Object.freeze({ kind: 'unavailable' });

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const METRES_PER_KILOMETRE = 1e3;
const METRES_PER_MEGAMETRE = 1e6;
const METRES_PER_GIGAMETRE = 1e9;

export default function describeQuantumTravel(
  quantumTravel: QuantumTravelState | null | undefined,
): QuantumTravelDisplay {
  if (quantumTravel === null || quantumTravel === undefined || quantumTravel.phase === null) {
    return UNAVAILABLE_DISPLAY;
  }
  if (quantumTravel.phase === 'traveling') {
    return describeTraveling(quantumTravel);
  }
  return describeState(quantumTravel.phase);
}

function describeState(phase: StatePhase): QuantumTravelDisplay {
  const display: QuantumTravelDisplay = { kind: 'state', state: phase, word: STATE_WORDS[phase] };
  return Object.freeze(display);
}

function describeTraveling(quantumTravel: QuantumTravelState): QuantumTravelDisplay {
  const { etaSeconds, remainingDistanceM } = quantumTravel;
  if (
    etaSeconds === null ||
    remainingDistanceM === null ||
    !Number.isFinite(etaSeconds) ||
    !Number.isFinite(remainingDistanceM)
  ) {
    return UNAVAILABLE_DISPLAY;
  }
  const display: QuantumTravelDisplay = {
    kind: 'traveling',
    state: 'traveling',
    eta: formatEta(etaSeconds),
    distance: formatDistance(remainingDistanceM),
  };
  return Object.freeze(display);
}

export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds)) {
    throw new Error(`Cannot format a non-finite ETA in seconds: ${String(seconds)}.`);
  }
  const total = Math.ceil(Math.max(0, seconds));
  const hours = Math.floor(total / SECONDS_PER_HOUR);
  const minutes = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const secs = total % SECONDS_PER_MINUTE;
  if (hours > 0) {
    return `${hours}:${padTwoDigits(minutes)}:${padTwoDigits(secs)}`;
  }
  return `${minutes}:${padTwoDigits(secs)}`;
}

function padTwoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDistance(metres: number): string {
  if (!Number.isFinite(metres)) {
    throw new Error(`Cannot format a non-finite distance in metres: ${String(metres)}.`);
  }
  const clamped = Math.max(0, metres);
  if (clamped >= METRES_PER_GIGAMETRE) {
    return `${(clamped / METRES_PER_GIGAMETRE).toFixed(2)} Gm`;
  }
  if (clamped >= METRES_PER_MEGAMETRE) {
    return `${(clamped / METRES_PER_MEGAMETRE).toFixed(2)} Mm`;
  }
  if (clamped >= METRES_PER_KILOMETRE) {
    return `${(clamped / METRES_PER_KILOMETRE).toFixed(1)} km`;
  }
  return `${clamped.toFixed(0)} m`;
}

export function quantumTravelDisplayKey(display: QuantumTravelDisplay): string {
  switch (display.kind) {
    case 'unavailable':
      return 'unavailable';
    case 'state':
      return `state:${display.word}`;
    case 'traveling':
      return `traveling:${display.eta}|${display.distance}`;
  }
}
