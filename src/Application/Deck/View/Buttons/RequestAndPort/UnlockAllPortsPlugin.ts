import type CommandWord from '../../../../../Core/Actions/CommandWord.js';
import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';
import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace, { BUTTON_FACE_VALUE_TAG_NAME } from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import type { RequestAndPortEntry } from './requestAndPortCatalog.js';
import createRequestArt from './requestArt.js';
import describeUnlockAllPorts, {
  unlockAllPortsAccessibleName,
  unlockAllPortsDisplayKey,
} from './unlockAllPortsDisplay.js';

const BUTTON_TYPE_ATTRIBUTE = 'data-button-type';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';

export default class UnlockAllPortsPlugin implements ButtonPlugin {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon: string;
  readonly offlineArt: OfflineArt;
  readonly command: CommandWord;

  constructor(entry: RequestAndPortEntry) {
    this.type = entry.type;
    this.caption = entry.caption;
    this.title = entry.title;
    this.icon = entry.icon;
    this.offlineArt = { kind: 'glyph', icon: entry.icon };
    this.command = entry.type;
  }

  create(host: HTMLElement): ButtonPluginInstance {
    const { caption, type } = this;
    const face = createButtonFace({ caption, interactive: true });
    face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, type);
    const art = createRequestArt();
    const value = document.createElement(BUTTON_FACE_VALUE_TAG_NAME);
    face.content.append(art, value);
    host.append(face.root);
    let lastKey: string | undefined;
    return {
      update(state: OnlineDeckState): void {
        const display = describeUnlockAllPorts(state.game.vehicle?.doorsLocked ?? null);
        const key = unlockAllPortsDisplayKey(display);
        if (key === lastKey) {
          return;
        }
        lastKey = key;
        face.setState(display.kind);
        face.root.setAttribute(ARIA_LABEL_ATTRIBUTE, unlockAllPortsAccessibleName(caption, display));
        value.textContent = display.word;
      },
      destroy(): void {
        face.root.remove();
      },
    };
  }
}
