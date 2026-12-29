export const DECK_SLOT_TAG_NAME = 'deck-slot';
export const SLOT_STATE_ATTRIBUTE = 'data-state';
export const EMPTY_SLOT_STATE = 'empty';

export default class DeckSlotView extends HTMLElement {
  connectedCallback(): void {
    if (!this.hasAttribute(SLOT_STATE_ATTRIBUTE)) {
      this.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    }
  }
}
