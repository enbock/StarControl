import FullscreenController, {
  ENTER_FULLSCREEN_LABEL,
  FULLSCREEN_STATE_ATTRIBUTE,
  createFullscreenEnvironment,
  fullscreenLabel,
} from './FullscreenController.js';
import type { FullscreenState } from './FullscreenController.js';

export const DECK_FULLSCREEN_BUTTON_TAG_NAME = 'deck-fullscreen-button';

const BUTTON_TAG_NAME = 'button';
const PATH_TAG_NAME = 'path';
const ICON_TAG_NAME = 'svg';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const ICON_VIEW_BOX = '0 0 24 24';
const ENTER_ICON_PATH = 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z';
const EXIT_ICON_PATH = 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z';
const LABEL_ATTRIBUTE = 'aria-label';
const DECORATIVE_ICON_ATTRIBUTE = 'aria-hidden';
const FOCUSABLE_ATTRIBUTE = 'focusable';
const HIDDEN_FROM_AT_VALUE = 'true';
const NOT_FOCUSABLE_VALUE = 'false';
const FILL_ATTRIBUTE = 'fill';
const CURRENT_COLOR_VALUE = 'currentColor';
const PATH_DATA_ATTRIBUTE = 'd';
const VIEW_BOX_ATTRIBUTE = 'viewBox';
const BUTTON_TYPE_ATTRIBUTE = 'type';
const BUTTON_TYPE_VALUE = 'button';

export default class FullscreenButtonView extends HTMLElement {
  private controller: FullscreenController | undefined;

  connectedCallback(): void {
    if (this.childElementCount === 0) {
      this.append(createFullscreenButton());
    }
    if (this.controller === undefined) {
      this.controller = this.createController();
    }
    this.controller.start();
  }

  disconnectedCallback(): void {
    this.controller?.stop();
  }

  private readonly handleClick = (): void => {
    this.controller?.toggle();
  };

  private createController(): FullscreenController {
    const controller = new FullscreenController(createFullscreenEnvironment(this.ownerDocument), {
      showState: (state) => this.showState(state),
      hide: () => {
        this.hidden = true;
      },
    });
    this.button().addEventListener('click', this.handleClick);
    return controller;
  }

  private showState(state: FullscreenState): void {
    this.hidden = false;
    this.setAttribute(FULLSCREEN_STATE_ATTRIBUTE, state);
    this.button().setAttribute(LABEL_ATTRIBUTE, fullscreenLabel(state));
    this.iconPath().setAttribute(
      PATH_DATA_ATTRIBUTE,
      state === 'enter' ? ENTER_ICON_PATH : EXIT_ICON_PATH,
    );
  }

  private button(): HTMLButtonElement {
    const button = this.querySelector(BUTTON_TAG_NAME);
    if (button === null) {
      throw new Error(
        `<${DECK_FULLSCREEN_BUTTON_TAG_NAME}> requires a <${BUTTON_TAG_NAME}> child element`,
      );
    }
    return button;
  }

  private iconPath(): SVGPathElement {
    const path = this.querySelector(PATH_TAG_NAME);
    if (!(path instanceof SVGPathElement)) {
      throw new Error(
        `<${DECK_FULLSCREEN_BUTTON_TAG_NAME}> requires a <${PATH_TAG_NAME}> icon element`,
      );
    }
    return path;
  }
}

function createFullscreenButton(): HTMLButtonElement {
  const button = document.createElement(BUTTON_TAG_NAME);
  button.setAttribute(BUTTON_TYPE_ATTRIBUTE, BUTTON_TYPE_VALUE);
  button.setAttribute(LABEL_ATTRIBUTE, ENTER_FULLSCREEN_LABEL);
  button.append(createFullscreenIcon());
  return button;
}

function createFullscreenIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NAMESPACE, ICON_TAG_NAME);
  icon.setAttribute(VIEW_BOX_ATTRIBUTE, ICON_VIEW_BOX);
  icon.setAttribute(DECORATIVE_ICON_ATTRIBUTE, HIDDEN_FROM_AT_VALUE);
  icon.setAttribute(FOCUSABLE_ATTRIBUTE, NOT_FOCUSABLE_VALUE);
  icon.append(createFullscreenPath());
  return icon;
}

function createFullscreenPath(): SVGPathElement {
  const path = document.createElementNS(SVG_NAMESPACE, PATH_TAG_NAME);
  path.setAttribute(FILL_ATTRIBUTE, CURRENT_COLOR_VALUE);
  path.setAttribute(PATH_DATA_ATTRIBUTE, ENTER_ICON_PATH);
  return path;
}
