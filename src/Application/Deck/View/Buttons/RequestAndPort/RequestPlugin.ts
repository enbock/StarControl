import type CommandWord from '../../../../../Core/Actions/CommandWord.js';
import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';
import createButtonFace from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import type { RequestAndPortEntry } from './requestAndPortCatalog.js';
import createRequestArt from './requestArt.js';

const BUTTON_TYPE_ATTRIBUTE = 'data-button-type';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';

export default class RequestPlugin implements ButtonPlugin {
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
    face.content.append(createRequestArt());
    face.root.setAttribute(ARIA_LABEL_ATTRIBUTE, caption);
    host.append(face.root);
    return {
      update(): void {},
      destroy(): void {
        face.root.remove();
      },
    };
  }
}
