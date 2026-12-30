import ActionMessageCodec from '../Application/Deck/ActionMessageCodec/ActionMessageCodec.js';
import ActionSender from '../Application/Deck/ActionSender/ActionSender.js';
import DeckStateMirror from '../Application/Deck/Adapter/DeckStateMirror.js';
import StateStreamLink from '../Application/Deck/Adapter/StateStreamLink.js';
import LayoutSender from '../Application/Deck/LayoutSender/LayoutSender.js';
import StateMessageCodec from '../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import createDeckButtonRegistry from '../Application/Deck/View/Buttons/createDeckButtonRegistry.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from '../Application/Deck/View/DeckGridView.js';
import DeckPageView, { DECK_PAGE_TAG_NAME } from '../Application/Deck/View/DeckPageView.js';
import DeckPickerView, { DECK_PICKER_TAG_NAME } from '../Application/Deck/View/DeckPickerView.js';
import DeckSlotView, { DECK_SLOT_TAG_NAME } from '../Application/Deck/View/DeckSlotView.js';
import FullscreenButtonView, { DECK_FULLSCREEN_BUTTON_TAG_NAME } from '../Application/Deck/View/Fullscreen/FullscreenButtonView.js';
import SettingsButtonView, { DECK_SETTINGS_BUTTON_TAG_NAME } from '../Application/Deck/View/SettingsButtonView.js';
import ReconnectBackoff from '../Core/Time/ReconnectBackoff.js';
import BrowserActionTransport from '../Infrastructure/Deck/BrowserActionTransport/BrowserActionTransport.js';
import BrowserLayoutTransport from '../Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.js';
import BrowserStateConnection from '../Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.js';
import SystemScheduler from '../Infrastructure/Time/SystemScheduler/SystemScheduler.js';

const STREAM_RECONNECT_INITIAL_DELAY_MS = 250;
const STREAM_RECONNECT_MAXIMUM_DELAY_MS = 2000;
const ACTION_ENDPOINT_URL = '/action';
const LAYOUT_ENDPOINT_URL = '/layout';

function defineDeckElements(): void {
  customElements.define(DECK_SLOT_TAG_NAME, DeckSlotView);
  customElements.define(DECK_GRID_TAG_NAME, DeckGridView);
  customElements.define(DECK_SETTINGS_BUTTON_TAG_NAME, SettingsButtonView);
  customElements.define(DECK_FULLSCREEN_BUTTON_TAG_NAME, FullscreenButtonView);
  customElements.define(DECK_PICKER_TAG_NAME, DeckPickerView);
  customElements.define(DECK_PAGE_TAG_NAME, DeckPageView);
}

function startDeck(): void {
  defineDeckElements();
  const page = findDeckPage();
  if (page === undefined) {
    return;
  }
  const scheduler = new SystemScheduler();
  const stateCodec = new StateMessageCodec();
  const actionCodec = new ActionMessageCodec();
  const actionClient = new ActionSender(new BrowserActionTransport(ACTION_ENDPOINT_URL), actionCodec);
  const layoutClient = new LayoutSender(new BrowserLayoutTransport(LAYOUT_ENDPOINT_URL));
  const mirror = new DeckStateMirror(stateCodec);
  const link = new StateStreamLink({
    createConnection: () => new BrowserStateConnection(stateStreamUrl(location)),
    backoff: new ReconnectBackoff(STREAM_RECONNECT_INITIAL_DELAY_MS, STREAM_RECONNECT_MAXIMUM_DELAY_MS),
    scheduler,
  });
  link.onMessage((text) => mirror.receive(text));
  page.useDeckServices({ buttonPlugins: createDeckButtonRegistry(), actionClient, layoutClient, scheduler });
  mirror.subscribe((state) => page.showState(state));
  link.start();
  registerServiceWorker();
}

function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    return;
  }
  void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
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
