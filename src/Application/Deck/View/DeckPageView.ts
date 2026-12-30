import type ButtonTypeId from '../../../Core/Deck/ButtonTypeId.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import type { LayoutSaveOutcome } from '../../../Core/Deck/LayoutClient.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from './DeckGridView.js';
import DeckPickerView, { DECK_PICKER_TAG_NAME } from './DeckPickerView.js';
import { DECK_SLOT_TAG_NAME } from './DeckSlotView.js';
import type DeckViewServices from './DeckViewServices.js';
import { EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE } from './EditModeAttributes.js';
import SettingsButtonView, { DECK_SETTINGS_BUTTON_TAG_NAME } from './SettingsButtonView.js';

export const DECK_PAGE_TAG_NAME = 'deck-page';

export default class DeckPageView extends HTMLElement {
  private services: DeckViewServices | undefined;
  private editMode = false;
  private lastSlots: readonly SlotAssignment[] | undefined;

  connectedCallback(): void {
    requireDirectChild(this, DECK_GRID_TAG_NAME);
    requireDirectChild(this, DECK_SETTINGS_BUTTON_TAG_NAME);
    this.addEventListener('click', this.handleClick);
  }

  disconnectedCallback(): void {
    this.removeEventListener('click', this.handleClick);
  }

  useDeckServices(services: DeckViewServices): void {
    this.services = services;
    this.gridView().useDeckServices(services);
  }

  showState(state: DeckState): void {
    this.lastSlots = state.slots;
    this.gridView().showState(state);
  }

  private readonly handleClick = (event: MouseEvent): void => {
    this.onClick(event);
  };

  private onClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : undefined;
    if (target === undefined) {
      return;
    }
    if (target.closest(DECK_SETTINGS_BUTTON_TAG_NAME) !== null) {
      this.toggleEditMode();
      return;
    }
    if (this.editMode) {
      this.openPickerAt(target);
    }
  }

  private openPickerAt(target: Element): void {
    const slot = target.closest(DECK_SLOT_TAG_NAME);
    if (!(slot instanceof HTMLElement)) {
      return;
    }
    const slotIndex = Array.from(this.gridView().children).indexOf(slot);
    if (slotIndex < 0 || this.lastSlots === undefined) {
      return;
    }
    const plugins = this.requireServices().buttonPlugins.plugins();
    this.pickerView().open({
      slotIndex,
      plugins,
      onChoose: (type) => this.assignSlot(slotIndex, type),
    });
  }

  private assignSlot(slotIndex: number, type: ButtonTypeId | null): Promise<LayoutSaveOutcome> {
    const slots = this.lastSlots;
    if (slots === undefined) {
      throw new Error(
        `<${DECK_PAGE_TAG_NAME}> has no layout snapshot to assign slot ${slotIndex + 1}`,
      );
    }
    const nextSlots = [...slots];
    nextSlots[slotIndex] = type;
    return this.requireServices().layoutClient.saveLayout(nextSlots);
  }

  private toggleEditMode(): void {
    this.setEditMode(!this.editMode);
  }

  private setEditMode(editing: boolean): void {
    this.editMode = editing;
    if (editing) {
      this.setAttribute(EDIT_MODE_ATTRIBUTE, EDIT_MODE_ON_VALUE);
    } else {
      this.removeAttribute(EDIT_MODE_ATTRIBUTE);
    }
    this.settingsView().setEditMode(editing);
    this.gridView().setEditMode(editing);
  }

  private requireServices(): DeckViewServices {
    if (this.services === undefined) {
      throw new Error(`<${DECK_PAGE_TAG_NAME}> requires deck services before use`);
    }
    return this.services;
  }

  private pickerView(): DeckPickerView {
    const existing = Array.from(this.children).find(
      (child): child is DeckPickerView => child instanceof DeckPickerView,
    );
    if (existing !== undefined) {
      return existing;
    }
    const picker = document.createElement(DECK_PICKER_TAG_NAME);
    if (!(picker instanceof DeckPickerView)) {
      throw new Error(
        `<${DECK_PAGE_TAG_NAME}> requires <${DECK_PICKER_TAG_NAME}> to be a defined DeckPickerView element`,
      );
    }
    this.append(picker);
    return picker;
  }

  private gridView(): DeckGridView {
    const grid = Array.from(this.children).find(
      (child): child is DeckGridView => child instanceof DeckGridView,
    );
    if (grid === undefined) {
      throw new Error(`<${DECK_PAGE_TAG_NAME}> requires a <${DECK_GRID_TAG_NAME}> DeckGridView child element`);
    }
    return grid;
  }

  private settingsView(): SettingsButtonView {
    const settings = Array.from(this.children).find(
      (child): child is SettingsButtonView => child instanceof SettingsButtonView,
    );
    if (settings === undefined) {
      throw new Error(
        `<${DECK_PAGE_TAG_NAME}> requires a <${DECK_SETTINGS_BUTTON_TAG_NAME}> SettingsButtonView child element`,
      );
    }
    return settings;
  }
}

function requireDirectChild(parent: HTMLElement, tagName: string): void {
  if (parent.querySelector(`:scope > ${tagName}`) === null) {
    throw new Error(`<${DECK_PAGE_TAG_NAME}> requires a <${tagName}> child element`);
  }
}
