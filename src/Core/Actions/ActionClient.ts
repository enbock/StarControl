import type ActionOutcome from './ActionOutcome.js';
import type CommandWord from './CommandWord.js';

export default interface ActionClient {
  sendAction(command: CommandWord): Promise<ActionOutcome>;
}
