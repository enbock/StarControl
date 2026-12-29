import type DeckState from '../../../Core/Deck/DeckState.js';
import type ButtonPluginRegistry from './Buttons/ButtonPluginRegistry.js';
import DeckGridView, { DECK_GRID_TAG_NAME } from './DeckGridView.js';
import { DECK_SETTINGS_BUTTON_TAG_NAME } from './SettingsButtonView.js';

export const DECK_PAGE_TAG_NAME = 'deck-page';

export default class DeckPageView extends HTMLElement {
  private registry: ButtonPluginRegistry | undefined;

  connectedCallback(): void {
    requireDirectChild(this, DECK_GRID_TAG_NAME);
    requireDirectChild(this, DECK_SETTINGS_BUTTON_TAG_NAME);
  }

  useButtonPlugins(registry: ButtonPluginRegistry): void {
    this.registry = registry;
    this.gridView().useButtonPlugins(registry);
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
