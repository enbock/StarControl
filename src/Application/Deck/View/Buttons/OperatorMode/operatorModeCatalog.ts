import type { OperatorMode } from '../../../../../Core/Deck/ActorGameState.js';
import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';

export interface OperatorModeEntry {
  readonly mode: OperatorMode;
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon: string;
}

type OperatorModeSource = readonly [OperatorMode, string, string, string];

const ENTRY_SOURCES: readonly OperatorModeSource[] = [
  ['flight', 'FLIGHT', 'Flight', 'icon_common_mode_scm_fly.svg'],
  ['combat', 'COMBAT', 'Combat', 'icon_common_mode_scm_gun.svg'],
  ['turret', 'TURRET', 'Turret', 'icon_common_turret.svg'],
  ['missile', 'MISSILE', 'Missile', 'missile_bomb.svg'],
  ['scanning', 'SCANNING', 'Scanning', 'icon_common_mode_sca.svg'],
  ['mining', 'MINING', 'Mining', 'icon_common_mode_scm_min.svg'],
  ['quantum-navigation', 'QUANTUM NAVIGATION', 'Quantum Navigation', 'quantum_travel.svg'],
  ['refuel', 'REFUEL', 'Refuel', 'icon_services_ship2ship_refuel.svg'],
  ['salvage', 'SALVAGE', 'Salvage', 'icon_common_mode_scm_sal.svg'],
];

function createEntry(source: OperatorModeSource): OperatorModeEntry {
  const [mode, caption, title, icon] = source;
  return Object.freeze({ mode, type: `operator-mode-${mode}`, caption, title, icon });
}

export const OPERATOR_MODE_ENTRIES: readonly OperatorModeEntry[] = Object.freeze(ENTRY_SOURCES.map(createEntry));

export const OPERATOR_MODE_BUTTON_TYPES: readonly ButtonTypeId[] = Object.freeze(
  OPERATOR_MODE_ENTRIES.map((entry) => entry.type),
);

export default function operatorModeEntryFor(mode: OperatorMode): OperatorModeEntry {
  const entry = OPERATOR_MODE_ENTRIES.find((candidate) => candidate.mode === mode);
  if (entry === undefined) {
    throw new Error(`Unknown operator mode "${mode}".`);
  }
  return entry;
}
