import type ActionClient from '../../../Core/Actions/ActionClient.js';
import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type ActionTransport from '../../../Core/Actions/ActionTransport.js';
import type CommandWord from '../../../Core/Actions/CommandWord.js';
import type ActionMessageCodec from '../ActionMessageCodec/ActionMessageCodec.js';

const FAILED_OUTCOME: ActionOutcome = Object.freeze({ status: 'refused', reason: 'failed' });

export default class ActionSender implements ActionClient {
  private readonly transport: ActionTransport;
  private readonly codec: ActionMessageCodec;

  constructor(transport: ActionTransport, codec: ActionMessageCodec) {
    this.transport = transport;
    this.codec = codec;
  }

  async sendAction(command: CommandWord): Promise<ActionOutcome> {
    try {
      const response = await this.transport.post(this.codec.encodeRequest(command));
      if (!response.ok) {
        return FAILED_OUTCOME;
      }
      return this.codec.parseOutcome(response.text);
    } catch {
      return FAILED_OUTCOME;
    }
  }
}
