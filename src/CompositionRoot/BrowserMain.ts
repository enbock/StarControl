import DeckStateMirror from '../Application/Deck/Adapter/DeckStateMirror.js';
import StateStreamLink from '../Application/Deck/Adapter/StateStreamLink.js';
import StateMessageCodec from '../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import ButtonPluginRegistry from '../Application/Deck/View/Buttons/ButtonPluginRegistry.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from '../Application/Deck/View/DeckGridView.js';
import DeckPageView, { DECK_PAGE_TAG_NAME } from '../Application/Deck/View/DeckPageView.js';
import DeckSlotView, { DECK_SLOT_TAG_NAME } from '../Application/Deck/View/DeckSlotView.js';
import SettingsButtonView, { DECK_SETTINGS_BUTTON_TAG_NAME } from '../Application/Deck/View/SettingsButtonView.js';
import ReconnectBackoff from '../Core/Time/ReconnectBackoff.js';
import BrowserStateConnection from '../Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.js';
import SystemScheduler from '../Infrastructure/Time/SystemScheduler/SystemScheduler.js';

const STREAM_RECONNECT_INITIAL_DELAY_MS = 250;
const STREAM_RECONNECT_MAXIMUM_DELAY_MS = 2000;

function defineDeckElements(): void {
  customElements.define(DECK_SLOT_TAG_NAME, DeckSlotView);
  customElements.define(DECK_GRID_TAG_NAME, DeckGridView);
  customElements.define(DECK_SETTINGS_BUTTON_TAG_NAME, SettingsButtonView);
  customElements.define(DECK_PAGE_TAG_NAME, DeckPageView);
}

function startDeck(): void {
  defineDeckElements();
  const page = findDeckPage();
  if (page === undefined) {
    return;
  }
  const registry = new ButtonPluginRegistry();
  const codec = new StateMessageCodec();
  const mirror = new DeckStateMirror(codec);
  const link = new StateStreamLink({
    createConnection: () => new BrowserStateConnection(stateStreamUrl(location)),
    backoff: new ReconnectBackoff(STREAM_RECONNECT_INITIAL_DELAY_MS, STREAM_RECONNECT_MAXIMUM_DELAY_MS),
    scheduler: new SystemScheduler(),
  });
  link.onMessage((text) => mirror.receive(text));
  page.useButtonPlugins(registry);
  mirror.subscribe((state) => page.showState(state));
  link.start();
}

function findDeckPage(): DeckPageView | undefined {
  const page = document.querySelector(DECK_PAGE_TAG_NAME);
  return page instanceof DeckPageView ? page : undefined;
}

function stateStreamUrl(location: Location): string {
  return `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/state`;
}

startDeck();

export default startDeck;
