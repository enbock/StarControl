import DeckLayout from './DeckLayout.js';
import { isButtonTypeId } from './ButtonTypeId.js';
import type { SlotAssignment } from './DeckState.js';

export function encodeLayoutDocument(slots: readonly SlotAssignment[]): string {
  assertSlotCount(slots.length);
  return JSON.stringify({ slots: slots.map(assertSlotAssignment) });
}

export function parseLayoutDocument(text: string): readonly SlotAssignment[] {
  const value = parseJson(text);
  if (!isRecord(value)) {
    throw new Error('Deck layout must be a JSON object.');
  }
  return Object.freeze(parseSlots(value.slots).map(assertSlotAssignment));
}

export default parseLayoutDocument;

function assertSlotCount(count: number): void {
  if (count !== DeckLayout.slotCount) {
    throw new Error(`A deck layout requires ${DeckLayout.slotCount} slots, received ${count}.`);
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    throw new Error('Deck layout is not valid JSON.', { cause: error });
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSlots(value: unknown): readonly unknown[] {
  const receivedSlots = Array.isArray(value) ? value : [];
  if (receivedSlots.length !== DeckLayout.slotCount) {
    throw new Error(
      `Deck layout field "slots" must be an array of ${DeckLayout.slotCount} slots, received ${receivedSlots.length}.`,
    );
  }
  return receivedSlots;
}

function assertSlotAssignment(value: unknown, slotIndex: number): SlotAssignment {
  if (value === null || isButtonTypeId(value)) {
    return value;
  }
  throw new Error(
    `Slot ${slotIndex + 1} in a deck layout must be null or a kebab-case button type id, got "${describeValue(value)}".`,
  );
}

function describeValue(value: unknown): string {
  return typeof value === 'string' ? value : String(JSON.stringify(value));
}
