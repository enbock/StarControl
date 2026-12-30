import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace, { BUTTON_FACE_VALUE_TAG_NAME } from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import describeGear, {
  GEAR_NO_DATA_TEXT,
  gearAccessibleName,
  gearDisplayKey,
} from './gearDisplay.js';

export const GEAR_TOGGLE_BUTTON_TYPE = 'gear-toggle';
export const GEAR_TOGGLE_CAPTION = 'GEAR';
export const GEAR_OFFLINE_ICON = 'icon_common_landing_gear.svg';

const GEAR_COMMAND = 'gear-toggle';
const GEAR_ART_TAG_NAME = 'gear-art';
const GEAR_ART_GLYPH_TAG_NAME = 'gear-art-glyph';
const GEAR_ART_MOTION_TAG_NAME = 'gear-art-motion';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const UNAVAILABLE_FACE_STATE = 'unavailable';

export default class GearTogglePlugin implements ButtonPlugin {
  readonly type = GEAR_TOGGLE_BUTTON_TYPE;
  readonly caption = GEAR_TOGGLE_CAPTION;
  readonly title = 'Gear';
  readonly icon = null;
  readonly offlineArt: OfflineArt = { kind: 'glyph', icon: GEAR_OFFLINE_ICON };
  readonly command = GEAR_COMMAND;

  create(host: HTMLElement): ButtonPluginInstance {
    const { caption } = this;
    const face = createButtonFace({ caption, interactive: true });
    const artRoot = createGearArt();
    const noDataValue = createNoDataValue();
    host.append(face.root);
    let lastKey: string | undefined;
    return {
      update(state: OnlineDeckState): void {
        const display = describeGear(state.game.vehicle?.gear ?? null);
        const key = gearDisplayKey(display);
        if (key === lastKey) {
          return;
        }
        lastKey = key;
        face.setState(display.kind === 'state' ? display.state : UNAVAILABLE_FACE_STATE);
        face.root.setAttribute(ARIA_LABEL_ATTRIBUTE, gearAccessibleName(caption, display));
        const wantedContent = display.kind === 'state' ? artRoot : noDataValue;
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

function createGearArt(): HTMLElement {
  const art = document.createElement(GEAR_ART_TAG_NAME);
  const glyph = createHiddenPart(GEAR_ART_GLYPH_TAG_NAME);
  const motion = createHiddenPart(GEAR_ART_MOTION_TAG_NAME);
  art.append(glyph, motion);
  return art;
}

function createHiddenPart(tagName: string): HTMLElement {
  const part = document.createElement(tagName);
  part.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  return part;
}

function createNoDataValue(): HTMLElement {
  const value = document.createElement(BUTTON_FACE_VALUE_TAG_NAME);
  value.textContent = GEAR_NO_DATA_TEXT;
  return value;
}
