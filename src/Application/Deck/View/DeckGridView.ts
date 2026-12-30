import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import DeckSlotView, { DECK_SLOT_TAG_NAME, EMPTY_SLOT_STATE, SLOT_STATE_ATTRIBUTE } from './DeckSlotView.js';
import type DeckViewServices from './DeckViewServices.js';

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

  useDeckServices(services: DeckViewServices): void {
    for (const slot of this.slotViews()) {
      slot.useDeckServices(services);
    }
  }

  setEditMode(editing: boolean): void {
    this.slotViews().forEach((slot, slotIndex) => {
      slot.setEditMode(editing, slotIndex);
    });
  }

  showState(state: DeckState): void {
    const slots = this.slotViews();
    if (slots.length !== DeckLayout.slotCount) {
      throw new Error(
        `<${DECK_GRID_TAG_NAME}> requires exactly ${DeckLayout.slotCount} <${DECK_SLOT_TAG_NAME}> views, found ${slots.length}`,
      );
    }
    slots.forEach((slot, slotIndex) => {
      slot.showState(state, slotIndex);
    });
  }

  private slotViews(): DeckSlotView[] {
    return Array.from(this.children).filter((child): child is DeckSlotView => child instanceof DeckSlotView);
  }
}

function createEmptySlot(): HTMLElement {
  const slot = document.createElement(DECK_SLOT_TAG_NAME);
  slot.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
  return slot;
}
