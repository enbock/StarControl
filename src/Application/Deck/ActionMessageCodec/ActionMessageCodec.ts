import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type { ActionRefusal } from '../../../Core/Actions/ActionOutcome.js';
import type CommandWord from '../../../Core/Actions/CommandWord.js';

const actionRefusals: readonly ActionRefusal[] = [
  'unknown-action',
  'not-available',
  'blocked',
  'rate-limited',
  'failed',
  'unknown-command',
  'offline',
];

export default class ActionMessageCodec {
  encodeRequest(command: CommandWord): string {
    return JSON.stringify({ command });
  }

  parseRequest(text: string): CommandWord {
    const value = parseJson(text);
    if (!isRecord(value)) {
      throw new Error('Action request must be a JSON object.');
    }
    if (typeof value.command !== 'string' || value.command.length === 0) {
      throw new Error('Action request field "command" must be a non-empty string.');
    }
    return value.command;
  }

  encodeOutcome(outcome: ActionOutcome): string {
    if (outcome.status === 'accepted') {
      return JSON.stringify({ status: 'accepted' });
    }
    return JSON.stringify({ status: 'refused', reason: outcome.reason });
  }

  parseOutcome(text: string): ActionOutcome {
    const value = parseJson(text);
    if (!isRecord(value)) {
      throw new Error('Action outcome must be a JSON object.');
    }
    if (value.status === 'accepted') {
      return { status: 'accepted' };
    }
    if (value.status === 'refused') {
      return { status: 'refused', reason: parseRefusal(value.reason) };
    }
    throw new Error('Action outcome field "status" must be "accepted" or "refused".');
  }
}

function parseRefusal(value: unknown): ActionRefusal {
  if (isOneOf(value, actionRefusals)) {
    return value;
  }
  throw new Error('Action outcome field "reason" is not a known refusal reason.');
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error('Action message is not valid JSON.', { cause: error });
  }
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
