import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';
import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace, { BUTTON_FACE_VALUE_TAG_NAME } from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import type { FuelEntry } from './fuelCatalog.js';
import describeFuel, {
  FUEL_NO_DATA_TEXT,
  fuelDisplayKey,
  fuelValueText,
} from './fuelDisplay.js';

const FUEL_ART_TAG_NAME = 'fuel-art';
const FUEL_DIAL_TAG_NAME = 'fuel-dial';
const FUEL_ARC_TAG_NAME = 'fuel-arc';
const FUEL_VALUE_TAG_NAME = 'fuel-value';
const FUEL_END_TAG_NAME = 'fuel-end';
const FUEL_END_ATTRIBUTE = 'data-end';
const FUEL_END_EMPTY = 'empty';
const FUEL_END_FULL = 'full';
const FUEL_END_EMPTY_TEXT = 'E';
const FUEL_END_FULL_TEXT = 'F';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const FUEL_FILL_PROPERTY = '--fuel-fill';
const UNAVAILABLE_FACE_STATE = 'unavailable';

interface FuelArt {
  readonly root: HTMLElement;
  readonly value: HTMLElement;
}

export default class FuelPlugin implements ButtonPlugin {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon = null;
  readonly offlineArt: OfflineArt = { kind: 'fuel-arc' };
  readonly command = null;

  private readonly entry: FuelEntry;

  constructor(entry: FuelEntry) {
    this.entry = entry;
    this.type = entry.type;
    this.caption = entry.caption;
    this.title = entry.title;
  }

  create(host: HTMLElement): ButtonPluginInstance {
    const { kind, caption } = this.entry;
    const face = createButtonFace({ caption, interactive: false });
    const art = createFuelArt();
    const noDataValue = createNoDataValue();
    host.append(face.root);
    let lastKey: string | undefined;
    return {
      update(state: OnlineDeckState): void {
        const value =
          kind === 'hydrogen'
            ? state.game.vehicle?.hydrogenFuel ?? null
            : state.game.vehicle?.quantumFuel ?? null;
        const display = describeFuel(value);
        const key = fuelDisplayKey(display);
        if (key === lastKey) {
          return;
        }
        lastKey = key;
        face.setState(display.kind === 'reading' ? display.level : UNAVAILABLE_FACE_STATE);
        if (display.kind === 'reading') {
          face.root.style.setProperty(FUEL_FILL_PROPERTY, String(display.fill));
          setValueText(art.value, fuelValueText(display));
        } else {
          face.root.style.removeProperty(FUEL_FILL_PROPERTY);
        }
        const wantedContent = display.kind === 'reading' ? art.root : noDataValue;
        if (face.content.firstElementChild !== wantedContent) {
          face.content.replaceChildren(wantedContent);
        }
      },
      destroy(): void {
        face.root.remove();
      },
    };
  }
}

function setValueText(value: HTMLElement, text: string): void {
  if (value.textContent !== text) {
    value.textContent = text;
  }
}

function createFuelArt(): FuelArt {
  const art = document.createElement(FUEL_ART_TAG_NAME);
  const dial = document.createElement(FUEL_DIAL_TAG_NAME);
  const value = document.createElement(FUEL_VALUE_TAG_NAME);
  dial.append(
    createHiddenPart(FUEL_ARC_TAG_NAME),
    value,
    createEnd(FUEL_END_EMPTY, FUEL_END_EMPTY_TEXT),
    createEnd(FUEL_END_FULL, FUEL_END_FULL_TEXT),
  );
  art.append(dial);
  return { root: art, value };
}

function createEnd(end: string, text: string): HTMLElement {
  const element = createHiddenPart(FUEL_END_TAG_NAME);
  element.setAttribute(FUEL_END_ATTRIBUTE, end);
  element.textContent = text;
  return element;
}

function createHiddenPart(tagName: string): HTMLElement {
  const part = document.createElement(tagName);
  part.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  return part;
}

function createNoDataValue(): HTMLElement {
  const value = document.createElement(BUTTON_FACE_VALUE_TAG_NAME);
  value.textContent = FUEL_NO_DATA_TEXT;
  return value;
}
