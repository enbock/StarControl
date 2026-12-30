export const DECK_SETTINGS_BUTTON_TAG_NAME = 'deck-settings-button';
export const EDIT_MODE_INDICATOR_TAG_NAME = 'edit-mode-indicator';
export const EDIT_MODE_INDICATOR_TEXT = 'EDIT MODE';
export const EDIT_MODE_ATTRIBUTE = 'data-edit-mode';

const BUTTON_LABEL = 'Settings';
const EDIT_MODE_ON_VALUE = 'on';
const PRESSED_ATTRIBUTE = 'aria-pressed';
const BUTTON_TAG_NAME = 'button';
const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const GEAR_VIEW_BOX = '0 0 24 24';
const GEAR_PATH =
  'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32' +
  'c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84' +
  'c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87' +
  'c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61' +
  'l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84' +
  'c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32' +
  'c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6' +
  '-1.62 3.6-3.6 3.6z';

export default class SettingsButtonView extends HTMLElement {
  connectedCallback(): void {
    if (this.childElementCount > 0) {
      return;
    }
    this.append(createEditModeIndicator(), createSettingsButton());
  }

  setEditMode(editing: boolean): void {
    this.settingsButton().setAttribute(PRESSED_ATTRIBUTE, editing ? 'true' : 'false');
    this.editModeIndicator().textContent = editing ? EDIT_MODE_INDICATOR_TEXT : '';
    if (editing) {
      this.setAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
    } else {
      this.removeAttribute(EDIT_MODE_ATTRIBUTE);
    }
  }

  private settingsButton(): HTMLButtonElement {
    const button = this.querySelector(BUTTON_TAG_NAME);
    if (button === null) {
      throw new Error(`<${DECK_SETTINGS_BUTTON_TAG_NAME}> requires a <${BUTTON_TAG_NAME}> child element`);
    }
    return button;
  }

  private editModeIndicator(): HTMLElement {
    const indicator = this.querySelector(EDIT_MODE_INDICATOR_TAG_NAME);
    if (!(indicator instanceof HTMLElement)) {
      throw new Error(
        `<${DECK_SETTINGS_BUTTON_TAG_NAME}> requires a <${EDIT_MODE_INDICATOR_TAG_NAME}> child element`,
      );
    }
    return indicator;
  }
}

function createEditModeIndicator(): HTMLElement {
  return document.createElement(EDIT_MODE_INDICATOR_TAG_NAME);
}

function createSettingsButton(): HTMLButtonElement {
  const button = document.createElement(BUTTON_TAG_NAME);
  button.type = 'button';
  button.setAttribute('aria-label', BUTTON_LABEL);
  button.setAttribute(PRESSED_ATTRIBUTE, 'false');
  button.append(createGearIcon());
  return button;
}

function createGearIcon(): SVGSVGElement {
  const icon = document.createElementNS(SVG_NAMESPACE, 'svg');
  icon.setAttribute('viewBox', GEAR_VIEW_BOX);
  icon.setAttribute('aria-hidden', 'true');
  icon.setAttribute('focusable', 'false');
  icon.append(createGearPath());
  return icon;
}

function createGearPath(): SVGPathElement {
  const path = document.createElementNS(SVG_NAMESPACE, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('d', GEAR_PATH);
  return path;
}
