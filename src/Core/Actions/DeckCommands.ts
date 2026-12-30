import type { CommandEntry } from './CommandCatalog.js';

const DECK_COMMANDS: readonly CommandEntry[] = [
  { command: 'gear-toggle', actionName: 'v_toggle_landing_system' },
  { command: 'decouple-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' },
  { command: 'operator-mode-flight', actionName: 'v_set_flight_mode' },
  { command: 'operator-mode-combat', actionName: 'v_set_guns_mode' },
  { command: 'operator-mode-turret', actionName: 'v_enter_remote_turret_1' },
  { command: 'operator-mode-missile', actionName: 'v_set_missile_mode' },
  { command: 'operator-mode-scanning', actionName: 'v_set_scan_mode' },
  { command: 'operator-mode-mining', actionName: 'v_set_mining_mode' },
  { command: 'operator-mode-quantum-navigation', actionName: 'v_set_quantum_mode' },
  { command: 'operator-mode-refuel', actionName: 'v_set_refuel_mode' },
  { command: 'operator-mode-salvage', actionName: 'v_set_salvage_mode' },
  { command: 'landing-request', actionName: 'v_atc_request' },
  { command: 'docking-request', actionName: 'v_toggle_docking_request' },
  { command: 'unlock-all-ports', actionName: 'v_unlock_all_ports' },
];

export default DECK_COMMANDS;
