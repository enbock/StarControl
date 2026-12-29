import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type CommandCatalog from '../../../Core/Actions/CommandCatalog.js';
import type CommandWord from '../../../Core/Actions/CommandWord.js';
import type DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type TelemetryClient from '../../../Core/Telemetry/TelemetryClient.js';

export interface CommandDispatch {
  dispatch(command: CommandWord): Promise<ActionOutcome>;
}

export default class CommandDispatcher implements CommandDispatch {
  private readonly catalog: CommandCatalog;
  private readonly store: DeckStateStore;
  private readonly telemetryClient: TelemetryClient;

  constructor(catalog: CommandCatalog, store: DeckStateStore, telemetryClient: TelemetryClient) {
    this.catalog = catalog;
    this.store = store;
    this.telemetryClient = telemetryClient;
  }

  async dispatch(command: CommandWord): Promise<ActionOutcome> {
    const actionName = this.catalog.actionNameFor(command);
    if (actionName === undefined) {
      return { status: 'refused', reason: 'unknown-command' };
    }
    if (this.store.readState().game.connection === 'offline') {
      return { status: 'refused', reason: 'offline' };
    }
    try {
      return await this.telemetryClient.triggerAction(actionName);
    } catch {
      return { status: 'refused', reason: 'failed' };
    }
  }
}
