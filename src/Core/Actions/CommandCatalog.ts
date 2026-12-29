import type CommandWord from './CommandWord.js';
import type GameActionName from './GameActionName.js';

export interface CommandEntry {
  readonly command: CommandWord;
  readonly actionName: GameActionName;
}

export default class CommandCatalog {
  private readonly actionNames = new Map<CommandWord, GameActionName>();

  constructor(entries: readonly CommandEntry[]) {
    for (const entry of entries) {
      this.addEntry(entry);
    }
  }

  actionNameFor(command: CommandWord): GameActionName | undefined {
    return this.actionNames.get(command);
  }

  private addEntry(entry: CommandEntry): void {
    assertNonBlank(entry.command, 'Command word');
    assertNonBlank(entry.actionName, 'Action name');
    if (this.actionNames.has(entry.command)) {
      throw new Error(`Command word "${entry.command}" is already defined.`);
    }
    this.actionNames.set(entry.command, entry.actionName);
  }
}

function assertNonBlank(value: string, label: string): void {
  if (value.trim().length === 0) {
    throw new Error(`${label} must be a non-blank string.`);
  }
}
