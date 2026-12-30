import type DeckState from '../../../Core/Deck/DeckState.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from './DeckGridView.js';
import type DeckViewServices from './DeckViewServices.js';
import SettingsButtonView, { DECK_SETTINGS_BUTTON_TAG_NAME } from './SettingsButtonView.js';

export const DECK_PAGE_TAG_NAME = 'deck-page';
export const EDIT_MODE_ATTRIBUTE = 'data-edit-mode';
export const EDIT_MODE_ON_VALUE = 'on';

export default class DeckPageView extends HTMLElement {
  private services: DeckViewServices | undefined;
  private editMode = false;
  private lastSlots: readonly SlotAssignment[] = [];

  connectedCallback(): void {
    requireDirectChild(this, DECK_GRID_TAG_NAME);
    requireDirectChild(this, DECK_SETTINGS_BUTTON_TAG_NAME);
    this.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : undefined;
      if (target?.closest(DECK_SETTINGS_BUTTON_TAG_NAME)) {
        this.toggleEditMode();
      }
    });
  }

  useDeckServices(services: DeckViewServices): void {
    this.services = services;
    this.gridView().useDeckServices(services);
  }

  showState(state: DeckState): void {
    this.lastSlots = state.slots;
    this.gridView().showState(state);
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
