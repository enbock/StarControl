import type CommandWord from '../../../../../Core/Actions/CommandWord.js';
import type ButtonTypeId from '../../../../../Core/Deck/ButtonTypeId.js';
import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import type { OperatorModeEntry } from './operatorModeCatalog.js';
import describeOperatorMode, {
  operatorModeAccessibleName,
  operatorModeDisplayKey,
} from './operatorModeDisplay.js';

const OPERATOR_ART_TAG_NAME = 'operator-art';
const OPERATOR_ART_GLYPH_TAG_NAME = 'operator-art-glyph';
const OPERATOR_ART_MARKER_TAG_NAME = 'operator-art-marker';
const BUTTON_TYPE_ATTRIBUTE = 'data-button-type';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';

export default class OperatorModePlugin implements ButtonPlugin {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon: string;
  readonly offlineArt: OfflineArt;
  readonly command: CommandWord;

  private readonly entry: OperatorModeEntry;

  constructor(entry: OperatorModeEntry) {
    this.entry = entry;
    this.type = entry.type;
    this.caption = entry.caption;
    this.title = entry.title;
    this.icon = entry.icon;
    this.offlineArt = { kind: 'glyph', icon: entry.icon };
    this.command = entry.type;
  }

  create(host: HTMLElement): ButtonPluginInstance {
    const { mode, type, caption } = this.entry;
    const face = createButtonFace({ caption, interactive: true });
    face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, type);
    face.content.append(createOperatorArt());
    host.append(face.root);
    let lastKey: string | undefined;
    return {
      update(state: OnlineDeckState): void {
        const display = describeOperatorMode(mode, state.game.actor?.operatorMode ?? null);
        const key = operatorModeDisplayKey(display);
        if (key === lastKey) {
          return;
        }
        lastKey = key;
        face.setState(display.kind);
        face.root.setAttribute(ARIA_LABEL_ATTRIBUTE, operatorModeAccessibleName(caption, display));
      },
      destroy(): void {
        face.root.remove();
      },
    };
  }
}

function createOperatorArt(): HTMLElement {
  const art = document.createElement(OPERATOR_ART_TAG_NAME);
  art.append(createHiddenPart(OPERATOR_ART_GLYPH_TAG_NAME), createHiddenPart(OPERATOR_ART_MARKER_TAG_NAME));
  return art;
}

function createHiddenPart(tagName: string): HTMLElement {
  const part = document.createElement(tagName);
  part.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  return part;
}
