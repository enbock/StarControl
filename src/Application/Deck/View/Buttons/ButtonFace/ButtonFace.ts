export const BUTTON_FACE_TAG_NAME = 'button-face';
export const BUTTON_FACE_CAPTION_TAG_NAME = 'button-face-caption';
export const BUTTON_FACE_CONTENT_TAG_NAME = 'button-face-content';
export const BUTTON_FACE_VALUE_TAG_NAME = 'button-face-value';
export const FACE_STATE_ATTRIBUTE = 'data-state';

const INTERACTIVE_ROOT_TAG_NAME = 'button';
const INTERACTIVE_ROOT_TYPE = 'button';
export const FACE_TEXT_SEPARATOR = ' ';
export const NO_DATA_TEXT = '—';

export interface ButtonFaceOptions {
  readonly caption: string;
  readonly interactive: boolean;
}

export interface ButtonFace {
  readonly root: HTMLElement;
  readonly content: HTMLElement;
  setState(state: string): void;
}

export default function createButtonFace(options: ButtonFaceOptions): ButtonFace {
  if (options.caption.trim() === '') {
    throw new Error('A button face needs a non-empty caption.');
  }
  const root = createFaceRoot(options.interactive);
  const caption = document.createElement(BUTTON_FACE_CAPTION_TAG_NAME);
  caption.textContent = options.caption;
  const content = document.createElement(BUTTON_FACE_CONTENT_TAG_NAME);
  root.append(caption, FACE_TEXT_SEPARATOR, content);
  return {
    root,
    content,
    setState(state: string): void {
      root.setAttribute(FACE_STATE_ATTRIBUTE, state);
    },
  };
}

export function setFaceValues(content: HTMLElement, lines: readonly string[]): void {
  const children: (Node | string)[] = [];
  lines.forEach((line, index) => {
    if (index > 0) {
      children.push(FACE_TEXT_SEPARATOR);
    }
    const value = document.createElement(BUTTON_FACE_VALUE_TAG_NAME);
    value.textContent = line;
    children.push(value);
  });
  content.replaceChildren(...children);
}

function createFaceRoot(interactive: boolean): HTMLElement {
  if (!interactive) {
    return document.createElement(BUTTON_FACE_TAG_NAME);
  }
  const button = document.createElement(INTERACTIVE_ROOT_TAG_NAME);
  button.type = INTERACTIVE_ROOT_TYPE;
  return button;
}
