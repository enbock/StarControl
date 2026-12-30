import ActionMessageCodec from '../../../src/Application/Deck/ActionMessageCodec/ActionMessageCodec.js';
import ActionSender from '../../../src/Application/Deck/ActionSender/ActionSender.js';
import DeckStateMirror from '../../../src/Application/Deck/Adapter/DeckStateMirror.js';
import StateStreamLink from '../../../src/Application/Deck/Adapter/StateStreamLink.js';
import LayoutSender from '../../../src/Application/Deck/LayoutSender/LayoutSender.js';
import StateMessageCodec from '../../../src/Application/Deck/StateMessageCodec/StateMessageCodec.js';
import type ButtonPluginRegistry from '../../../src/Application/Deck/View/Buttons/ButtonPluginRegistry.js';
import createDeckButtonRegistry from '../../../src/Application/Deck/View/Buttons/createDeckButtonRegistry.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from '../../../src/Application/Deck/View/DeckGridView.js';
import DeckPageView, { DECK_PAGE_TAG_NAME } from '../../../src/Application/Deck/View/DeckPageView.js';
import DeckPickerView, { DECK_PICKER_TAG_NAME } from '../../../src/Application/Deck/View/DeckPickerView.js';
import DeckSlotView, { DECK_SLOT_TAG_NAME } from '../../../src/Application/Deck/View/DeckSlotView.js';
import SettingsButtonView, {
  DECK_SETTINGS_BUTTON_TAG_NAME,
} from '../../../src/Application/Deck/View/SettingsButtonView.js';
import ReconnectBackoff from '../../../src/Core/Time/ReconnectBackoff.js';
import BrowserActionTransport from '../../../src/Infrastructure/Deck/BrowserActionTransport/BrowserActionTransport.js';
import BrowserLayoutTransport from '../../../src/Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.js';
import BrowserStateConnection from '../../../src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.js';
import SystemScheduler from '../../../src/Infrastructure/Time/SystemScheduler/SystemScheduler.js';
import {
  createExposedHostStubPlugin,
  createFailingStubPlugin,
  createStubCounters,
  createStubPlugin,
} from './stubProbePlugin.js';

const RECONNECT_INITIAL_DELAY_MS = 250;
const RECONNECT_MAXIMUM_DELAY_MS = 2000;
const ACTION_ENDPOINT_URL = '/action';
const LAYOUT_ENDPOINT_URL = '/layout';
const STUB_PROBE_TYPE = 'stub-probe';
const STUB_PROBE_CAPTION = 'STUB';
const STUB_PROBE_COMMAND = 'gear-toggle';
const STUB_OTHER_TYPE = 'stub-other';
const STUB_OTHER_CAPTION = 'OTHER';
const STUB_OTHER_COMMAND = 'decouple-toggle';
const STUB_DISPLAY_TYPE = 'stub-display';
const STUB_DISPLAY_CAPTION = 'DISPLAY';
const STUB_EXPOSED_HOST_TYPE = 'stub-exposed-host';
const STUB_EXPOSED_HOST_CAPTION = 'EXPOSED';
const STUB_FAIL_CREATE_TYPE = 'stub-fail-create';
const STUB_FAIL_UPDATE_TYPE = 'stub-fail-update';
const STUB_FAIL_DESTROY_TYPE = 'stub-fail-destroy';

function defineDeckElements(): void {
  customElements.define(DECK_SLOT_TAG_NAME, DeckSlotView);
  customElements.define(DECK_GRID_TAG_NAME, DeckGridView);
  customElements.define(DECK_SETTINGS_BUTTON_TAG_NAME, SettingsButtonView);
  customElements.define(DECK_PICKER_TAG_NAME, DeckPickerView);
  customElements.define(DECK_PAGE_TAG_NAME, DeckPageView);
}

function startHarness(): void {
  defineDeckElements();
  const page = findDeckPage();
  const scheduler = new SystemScheduler();
  const stateCodec = new StateMessageCodec();
  const actionCodec = new ActionMessageCodec();
  const actionClient = new ActionSender(new BrowserActionTransport(ACTION_ENDPOINT_URL), actionCodec);
  const layoutClient = new LayoutSender(new BrowserLayoutTransport(LAYOUT_ENDPOINT_URL));
  const mirror = new DeckStateMirror(stateCodec);
  const link = new StateStreamLink({
    createConnection: () => new BrowserStateConnection(streamUrl(location)),
    backoff: new ReconnectBackoff(RECONNECT_INITIAL_DELAY_MS, RECONNECT_MAXIMUM_DELAY_MS),
    scheduler,
  });
  link.onMessage((text) => mirror.receive(text));
  page.useDeckServices({ buttonPlugins: createRegistry(), actionClient, layoutClient, scheduler });
  mirror.subscribe((state) => page.showState(state));
  link.start();
}

function findDeckPage(): DeckPageView {
  const page = document.querySelector(DECK_PAGE_TAG_NAME);
  if (!(page instanceof DeckPageView)) {
    throw new Error('Deck view harness is missing the <deck-page> element.');
  }
  return page;
}

function createRegistry(): ButtonPluginRegistry {
  const counters = createStubCounters();
  const registry = createDeckButtonRegistry();
  registry.register(createStubPlugin(STUB_PROBE_TYPE, STUB_PROBE_CAPTION, STUB_PROBE_COMMAND, counters));
  registry.register(createStubPlugin(STUB_OTHER_TYPE, STUB_OTHER_CAPTION, STUB_OTHER_COMMAND, counters));
  registry.register(createStubPlugin(STUB_DISPLAY_TYPE, STUB_DISPLAY_CAPTION, null, counters));
  registry.register(
    createExposedHostStubPlugin(
      STUB_EXPOSED_HOST_TYPE,
      STUB_EXPOSED_HOST_CAPTION,
      STUB_PROBE_COMMAND,
      counters,
    ),
  );
  registry.register(createFailingStubPlugin(STUB_FAIL_CREATE_TYPE, 'create', counters));
  registry.register(createFailingStubPlugin(STUB_FAIL_UPDATE_TYPE, 'first-update', counters));
  registry.register(createFailingStubPlugin(STUB_FAIL_DESTROY_TYPE, 'destroy', counters));
  return registry;
}

function streamUrl(location: Location): string {
  return `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/state`;
}

startHarness();

export default startHarness;
