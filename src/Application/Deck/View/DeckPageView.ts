import { DECK_GRID_TAG_NAME } from './DeckGridView.js';
import { DECK_SETTINGS_BUTTON_TAG_NAME } from './SettingsButtonView.js';

export const DECK_PAGE_TAG_NAME = 'deck-page';

export default class DeckPageView extends HTMLElement {
  connectedCallback(): void {
    requireDirectChild(this, DECK_GRID_TAG_NAME);
    requireDirectChild(this, DECK_SETTINGS_BUTTON_TAG_NAME);
  }
}

function requireDirectChild(parent: HTMLElement, tagName: string): void {
  if (parent.querySelector(`:scope > ${tagName}`) === null) {
    throw new Error(`<${DECK_PAGE_TAG_NAME}> requires a <${tagName}> child element`);
  }
}
