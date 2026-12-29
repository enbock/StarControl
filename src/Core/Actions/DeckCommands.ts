import type { CommandEntry } from './CommandCatalog.js';

const DECK_COMMANDS: readonly CommandEntry[] = [
  { command: 'gear-toggle', actionName: 'v_toggle_landing_system' },
  { command: 'decouple-toggle', actionName: 'v_ifcs_vector_decoupling_toggle' },
];

export default DECK_COMMANDS;
