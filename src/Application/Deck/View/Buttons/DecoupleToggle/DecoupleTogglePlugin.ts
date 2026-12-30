import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace, { setFaceValues } from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import describeDecouple, {
  DECOUPLE_NO_DATA_TEXT,
  decoupleAccessibleName,
  decoupleDisplayKey,
} from './decoupleDisplay.js';

export const DECOUPLE_TOGGLE_BUTTON_TYPE = 'decouple-toggle';
export const DECOUPLE_TOGGLE_CAPTION = 'DECOUPLE';

const DECOUPLE_COMMAND = 'decouple-toggle';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const UNAVAILABLE_FACE_STATE = 'unavailable';

export default class DecoupleTogglePlugin implements ButtonPlugin {
  readonly type = DECOUPLE_TOGGLE_BUTTON_TYPE;
  readonly caption = DECOUPLE_TOGGLE_CAPTION;
  readonly title = 'Decouple';
  readonly icon = null;
  readonly offlineArt: OfflineArt | null = null;
  readonly command = DECOUPLE_COMMAND;

  create(host: HTMLElement): ButtonPluginInstance {
    const { caption } = this;
    const face = createButtonFace({ caption, interactive: true });
    host.append(face.root);
    let lastKey: string | undefined;
    return {
      update(state: OnlineDeckState): void {
        const display = describeDecouple(state.game.vehicle?.ifcsCoupled ?? null);
        const key = decoupleDisplayKey(display);
        if (key === lastKey) {
          return;
        }
        lastKey = key;
        face.setState(display.kind === 'state' ? display.state : UNAVAILABLE_FACE_STATE);
        face.root.setAttribute(ARIA_LABEL_ATTRIBUTE, decoupleAccessibleName(caption, display));
        setFaceValues(face.content, [
          display.kind === 'state' ? display.word : DECOUPLE_NO_DATA_TEXT,
        ]);
      },
      destroy(): void {
        face.root.remove();
      },
    };
  }
}
