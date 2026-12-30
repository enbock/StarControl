import type ButtonTypeId from '../../../Core/Deck/ButtonTypeId.js';
import type { LayoutSaveOutcome } from '../../../Core/Deck/LayoutClient.js';
import type ButtonPlugin from './Buttons/ButtonPlugin.js';

export const DECK_PICKER_TAG_NAME = 'deck-picker';

export interface DeckPickerRequest {
  readonly slotIndex: number;
  readonly plugins: readonly ButtonPlugin[];
  readonly onChoose: (type: ButtonTypeId | null) => Promise<LayoutSaveOutcome>;
}

interface PickerElements {
  readonly dialog: HTMLDialogElement;
  readonly heading: HTMLElement;
  readonly options: HTMLElement;
  readonly error: HTMLElement;
}

const DIALOG_TAG_NAME = 'dialog';
const SURFACE_TAG_NAME = 'picker-surface';
const HEADING_TAG_NAME = 'picker-heading';
const OPTIONS_TAG_NAME = 'picker-options';
const ICON_TAG_NAME = 'picker-icon';
const ERROR_TAG_NAME = 'picker-error';
const ERROR_TEXT = 'Could not save layout. Try again.';
const EMPTY_OPTION_TEXT = 'Empty';
const CLOSE_BUTTON_TEXT = 'Close';
const HEADING_ID = 'deck-picker-heading';
const ASSIGN_SLOT_PREFIX = 'Assign slot ';
const BUTTON_TAG_NAME = 'button';
const BUTTON_TYPE_BUTTON = 'button';
const OPTION_TYPE_ATTRIBUTE = 'data-button-type';
const PICKER_EMPTY_ATTRIBUTE = 'data-picker-empty';
const PICKER_CLOSE_ATTRIBUTE = 'data-picker-close';
const ARIA_LABELLEDBY_ATTRIBUTE = 'aria-labelledby';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ROLE_ATTRIBUTE = 'role';
const ALERT_ROLE = 'alert';
const ID_ATTRIBUTE = 'id';

export default class DeckPickerView extends HTMLElement {
  private elements: PickerElements | undefined;
  private choose: ((type: ButtonTypeId | null) => Promise<LayoutSaveOutcome>) | undefined;
  private openToken = 0;
  private saving = false;

  connectedCallback(): void {
    if (this.elements !== undefined) {
      return;
    }
    const heading = document.createElement(HEADING_TAG_NAME);
    heading.setAttribute(ID_ATTRIBUTE, HEADING_ID);
    const options = document.createElement(OPTIONS_TAG_NAME);
    const error = document.createElement(ERROR_TAG_NAME);
    error.setAttribute(ROLE_ATTRIBUTE, ALERT_ROLE);
    error.hidden = true;
    error.textContent = ERROR_TEXT;
    const closeButton = createCloseButton();
    const surface = document.createElement(SURFACE_TAG_NAME);
    surface.append(heading, closeButton, options, error);
    const dialog = document.createElement(DIALOG_TAG_NAME);
    dialog.setAttribute(ARIA_LABELLEDBY_ATTRIBUTE, HEADING_ID);
    dialog.append(surface);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) {
        dialog.close();
      }
    });
    dialog.addEventListener('close', () => {
      this.handleDialogClose();
    });
    closeButton.addEventListener('click', () => {
      dialog.close();
    });
    options.addEventListener('click', (event) => {
      this.handleOptionsClick(event);
    });
    this.elements = { dialog, heading, options, error };
    this.append(dialog);
  }

  open(request: DeckPickerRequest): void {
    const optionButtons = buildOptionButtons(request.plugins);
    const firstOption = optionButtons[0];
    if (firstOption === undefined) {
      throw new Error(`<${DECK_PICKER_TAG_NAME}> requires at least one option.`);
    }
    firstOption.autofocus = true;
    const elements = this.requireElements();
    elements.heading.textContent = `${ASSIGN_SLOT_PREFIX}${request.slotIndex + 1}`;
    elements.options.replaceChildren(...optionButtons);
    elements.error.hidden = true;
    this.choose = request.onChoose;
    this.openToken += 1;
    this.saving = false;
    elements.dialog.showModal();
  }

  private handleOptionsClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : undefined;
    const button = target?.closest(BUTTON_TAG_NAME) ?? null;
    if (!(button instanceof HTMLButtonElement)) {
      return;
    }
    const choose = this.choose;
    if (choose === undefined) {
      throw new Error(`<${DECK_PICKER_TAG_NAME}> cannot handle a choice before open().`);
    }
    void this.chooseOption(button, choose);
  }

  private async chooseOption(
    button: HTMLButtonElement,
    choose: (type: ButtonTypeId | null) => Promise<LayoutSaveOutcome>,
  ): Promise<void> {
    if (this.saving) {
      return;
    }
    const type = button.hasAttribute(PICKER_EMPTY_ATTRIBUTE)
      ? null
      : button.getAttribute(OPTION_TYPE_ATTRIBUTE);
    const token = this.openToken;
    const optionButtons = this.optionButtons();
    this.saving = true;
    for (const option of optionButtons) {
      option.disabled = true;
    }
    let outcome: LayoutSaveOutcome;
    try {
      outcome = await choose(type);
    } catch {
      outcome = 'failed';
    }
    if (token !== this.openToken) {
      return;
    }
    this.saving = false;
    for (const option of optionButtons) {
      option.disabled = false;
    }
    if (outcome === 'saved') {
      this.requireElements().dialog.close();
      return;
    }
    this.requireElements().error.hidden = false;
  }

  private handleDialogClose(): void {
    this.openToken += 1;
    this.saving = false;
    const elements = this.requireElements();
    elements.error.hidden = true;
    for (const option of this.optionButtons()) {
      option.disabled = false;
    }
  }

  private optionButtons(): HTMLButtonElement[] {
    return Array.from(this.requireElements().options.querySelectorAll<HTMLButtonElement>(BUTTON_TAG_NAME));
  }

  private requireElements(): PickerElements {
    const elements = this.elements;
    if (elements === undefined) {
      throw new Error(`<${DECK_PICKER_TAG_NAME}> requires connected elements before use.`);
    }
    return elements;
  }
}

function buildOptionButtons(plugins: readonly ButtonPlugin[]): HTMLButtonElement[] {
  const buttons = plugins.map(createPluginOption);
  buttons.push(createEmptyOption());
  return buttons;
}

function createPluginOption(plugin: ButtonPlugin): HTMLButtonElement {
  const button = createOptionButton(plugin.title);
  button.setAttribute(OPTION_TYPE_ATTRIBUTE, plugin.type);
  if (plugin.icon !== null) {
    button.prepend(createPickerIcon());
  }
  return button;
}

function createEmptyOption(): HTMLButtonElement {
  const button = createOptionButton(EMPTY_OPTION_TEXT);
  button.setAttribute(PICKER_EMPTY_ATTRIBUTE, '');
  return button;
}

function createOptionButton(text: string): HTMLButtonElement {
  const button = document.createElement(BUTTON_TAG_NAME);
  button.type = BUTTON_TYPE_BUTTON;
  button.textContent = text;
  return button;
}

function createPickerIcon(): HTMLElement {
  const icon = document.createElement(ICON_TAG_NAME);
  icon.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  return icon;
}

function createCloseButton(): HTMLButtonElement {
  const button = document.createElement(BUTTON_TAG_NAME);
  button.type = BUTTON_TYPE_BUTTON;
  button.setAttribute(PICKER_CLOSE_ATTRIBUTE, '');
  button.textContent = CLOSE_BUTTON_TEXT;
  return button;
}
