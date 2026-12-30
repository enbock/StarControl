import type CommandWord from '../../../../../Core/Actions/CommandWord.js';
import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';
import createButtonFace from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import type { RequestEntry } from './requestAndPortCatalog.js';

const REQUEST_ART_TAG_NAME = 'request-art';
const REQUEST_ART_GLYPH_TAG_NAME = 'request-art-glyph';
const BUTTON_TYPE_ATTRIBUTE = 'data-button-type';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';

export default class RequestPlugin implements ButtonPlugin {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon: string;
  readonly offlineArt: OfflineArt;
  readonly command: CommandWord;

  constructor(entry: RequestEntry) {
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

function createRequestArt(): HTMLElement {
  const art = document.createElement(REQUEST_ART_TAG_NAME);
  const glyph = document.createElement(REQUEST_ART_GLYPH_TAG_NAME);
  glyph.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  art.append(glyph);
  return art;
}
