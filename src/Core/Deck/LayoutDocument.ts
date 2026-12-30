import DeckLayout from './DeckLayout.js';
import { isButtonTypeId } from './ButtonTypeId.js';
import type { SlotAssignment } from './DeckState.js';
import type { StoredLayout } from './LayoutStorage.js';

export const LEGACY_LAYOUT_SLOT_COUNT = 15;

export function encodeLayoutDocument(slots: readonly SlotAssignment[]): string {
  assertSlotCount(slots.length);
  return JSON.stringify({ slots: slots.map(assertSlotAssignment) });
}

export function parseLayoutDocument(text: string): readonly SlotAssignment[] {
  const slotsField = readSlotsField(text);
  const receivedSlots = parseSlotsArray(slotsField, [DeckLayout.slotCount]);
  return Object.freeze(receivedSlots.map(assertSlotAssignment));
}

export function parseStoredLayoutDocument(text: string): StoredLayout {
  const slotsField = readSlotsField(text);
  const receivedSlots = parseSlotsArray(slotsField, [
    DeckLayout.slotCount,
    LEGACY_LAYOUT_SLOT_COUNT,
  ]);
  const slots = receivedSlots.map(assertSlotAssignment);
  if (slots.length === LEGACY_LAYOUT_SLOT_COUNT) {
    return { slots: Object.freeze(extendLegacySlots(slots)), migrated: true };
  }
  return { slots: Object.freeze(slots), migrated: false };
}

export default parseLayoutDocument;

function assertSlotCount(count: number): void {
  if (count !== DeckLayout.slotCount) {
    throw new Error(`A deck layout requires ${DeckLayout.slotCount} slots, received ${count}.`);
  }
}

function readSlotsField(text: string): unknown {
  const value = parseJson(text);
  if (!isRecord(value)) {
    throw new Error('Deck layout must be a JSON object.');
  }
  return value.slots;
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

function parseSlotsArray(value: unknown, acceptedLengths: readonly number[]): readonly unknown[] {
  const receivedSlots = Array.isArray(value) ? value : [];
  if (!acceptedLengths.includes(receivedSlots.length)) {
    throw new Error(
      `Deck layout field "slots" must be an array of ${DeckLayout.slotCount} slots, received ${receivedSlots.length}.`,
    );
  }
  return receivedSlots;
}

function extendLegacySlots(slots: readonly SlotAssignment[]): SlotAssignment[] {
  const missingCount = DeckLayout.slotCount - LEGACY_LAYOUT_SLOT_COUNT;
  return [...slots, ...new Array<SlotAssignment>(missingCount).fill(null)];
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
