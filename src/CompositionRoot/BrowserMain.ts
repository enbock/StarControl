import DeckStateMirror from '../Application/Deck/Adapter/DeckStateMirror.js';
import StateMessageCodec from '../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from '../Application/Deck/View/DeckGridView.js';
import DeckPageView, { DECK_PAGE_TAG_NAME } from '../Application/Deck/View/DeckPageView.js';
import DeckSlotView, { DECK_SLOT_TAG_NAME } from '../Application/Deck/View/DeckSlotView.js';
import SettingsButtonView, { DECK_SETTINGS_BUTTON_TAG_NAME } from '../Application/Deck/View/SettingsButtonView.js';
import BrowserStateConnection from '../Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.js';

function defineDeckElements(): void {
  customElements.define(DECK_SLOT_TAG_NAME, DeckSlotView);
  customElements.define(DECK_GRID_TAG_NAME, DeckGridView);
  customElements.define(DECK_SETTINGS_BUTTON_TAG_NAME, SettingsButtonView);
  customElements.define(DECK_PAGE_TAG_NAME, DeckPageView);
}

function startStateMirror(): void {
  if (document.querySelector(DECK_PAGE_TAG_NAME) === null) {
    return;
  }
  const codec = new StateMessageCodec();
  const connection = new BrowserStateConnection(stateStreamUrl(location));
  const mirror = new DeckStateMirror(connection, codec);
  mirror.start();
}

function stateStreamUrl(location: Location): string {
  return `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/state`;
}

defineDeckElements();
startStateMirror();

export default defineDeckElements;
