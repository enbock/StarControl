import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace, { setFaceValues } from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import describeUnlockAllPorts, {
  unlockAllPortsAccessibleName,
  unlockAllPortsDisplayKey,
} from './unlockAllPortsDisplay.js';

export const UNLOCK_ALL_PORTS_BUTTON_TYPE = 'unlock-all-ports';
export const UNLOCK_ALL_PORTS_CAPTION = 'UNLOCK PORTS';

const ARIA_LABEL_ATTRIBUTE = 'aria-label';

export default class UnlockAllPortsPlugin implements ButtonPlugin {
  readonly type = UNLOCK_ALL_PORTS_BUTTON_TYPE;
  readonly caption = UNLOCK_ALL_PORTS_CAPTION;
  readonly title = 'Unlock All Ports';
  readonly icon = null;
  readonly offlineArt: OfflineArt | null = null;
  readonly command = 'unlock-all-ports';

  create(host: HTMLElement): ButtonPluginInstance {
    const { caption } = this;
    const face = createButtonFace({ caption, interactive: true });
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
        setFaceValues(face.content, [display.word]);
      },
      destroy(): void {
        face.root.remove();
      },
    };
  }
}
