import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';

export interface StateMessage {
  readonly type: 'state';
  readonly state: DeckState;
}

export default class StateMessageCodec {
  encode(state: DeckState): string {
    return JSON.stringify({
      type: 'state',
      state: { revision: state.revision, slots: [...state.slots] },
    });
  }

  decode(text: string): StateMessage {
    const value = parseJson(text);
    if (!isRecord(value)) {
      throw new Error('State message must be a JSON object.');
    }
    if (value.type !== 'state') {
      throw new Error('State message field "type" must be "state".');
    }
    return { type: 'state', state: parseState(value.state) };
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error('State message is not valid JSON.', { cause: error });
  }
}

function parseState(value: unknown): DeckState {
  if (!isRecord(value)) {
    throw new Error('State message field "state" must be an object.');
  }
  return { revision: parseRevision(value.revision), slots: parseSlots(value.slots) };
}

function parseRevision(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new Error('State message field "revision" must be a non-negative safe integer.');
  }
  return value;
}

function parseSlots(value: unknown): SlotAssignment[] {
  if (!Array.isArray(value)) {
    throw new Error('State message field "slots" must be an array.');
  }
  if (value.length !== DeckLayout.slotCount) {
    throw new Error(`State message field "slots" must contain ${DeckLayout.slotCount} entries.`);
  }
  return value.map(parseSlotAssignment);
}

function parseSlotAssignment(entry: unknown, index: number): SlotAssignment {
  if (!isSlotAssignment(entry)) {
    throw new Error(`State message slot ${index} must be null or a non-empty string.`);
  }
  return entry;
}

function isSlotAssignment(value: unknown): value is SlotAssignment {
  return value === null || (typeof value === 'string' && value.length > 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
