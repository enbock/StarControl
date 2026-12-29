import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import { DECK_SLOT_TAG_NAME, EMPTY_SLOT_STATE, SLOT_STATE_ATTRIBUTE } from './DeckSlotView.js';

export const DECK_GRID_TAG_NAME = 'deck-grid';

export default class DeckGridView extends HTMLElement {
  connectedCallback(): void {
    if (this.childElementCount > 0) {
      return;
    }
    const slots = document.createDocumentFragment();
    for (let slotIndex = 0; slotIndex < DeckLayout.slotCount; slotIndex += 1) {
      slots.append(createEmptySlot());
    }
    this.append(slots);
  }
}

function createEmptySlot(): HTMLElement {
  const slot = document.createElement(DECK_SLOT_TAG_NAME);
  slot.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
  return slot;
}
