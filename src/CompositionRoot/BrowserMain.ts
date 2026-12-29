import DeckGridView, { DECK_GRID_TAG_NAME } from '../Application/Deck/View/DeckGridView.js';
import DeckPageView, { DECK_PAGE_TAG_NAME } from '../Application/Deck/View/DeckPageView.js';
import DeckSlotView, { DECK_SLOT_TAG_NAME } from '../Application/Deck/View/DeckSlotView.js';
import SettingsButtonView, { DECK_SETTINGS_BUTTON_TAG_NAME } from '../Application/Deck/View/SettingsButtonView.js';

function defineDeckElements(): void {
  customElements.define(DECK_SLOT_TAG_NAME, DeckSlotView);
  customElements.define(DECK_GRID_TAG_NAME, DeckGridView);
  customElements.define(DECK_SETTINGS_BUTTON_TAG_NAME, SettingsButtonView);
  customElements.define(DECK_PAGE_TAG_NAME, DeckPageView);
}

defineDeckElements();

export default defineDeckElements;
