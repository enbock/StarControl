import type DeckState from '../../../Core/Deck/DeckState.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from './DeckGridView.js';
import type DeckViewServices from './DeckViewServices.js';
import { DECK_SETTINGS_BUTTON_TAG_NAME } from './SettingsButtonView.js';

export const DECK_PAGE_TAG_NAME = 'deck-page';

export default class DeckPageView extends HTMLElement {
  connectedCallback(): void {
    requireDirectChild(this, DECK_GRID_TAG_NAME);
    requireDirectChild(this, DECK_SETTINGS_BUTTON_TAG_NAME);
  }

  useDeckServices(services: DeckViewServices): void {
    this.gridView().useDeckServices(services);
  }

  showState(state: DeckState): void {
    this.gridView().showState(state);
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
}

function requireDirectChild(parent: HTMLElement, tagName: string): void {
  if (parent.querySelector(`:scope > ${tagName}`) === null) {
    throw new Error(`<${DECK_PAGE_TAG_NAME}> requires a <${tagName}> child element`);
  }
}
