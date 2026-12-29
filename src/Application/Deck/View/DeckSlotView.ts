import type DeckState from '../../../Core/Deck/DeckState.js';
import { isOnlineDeckState, type OnlineDeckState } from '../../../Core/Deck/DeckState.js';
import type ButtonPlugin from './Buttons/ButtonPlugin.js';
import type { ButtonPluginInstance } from './Buttons/ButtonPlugin.js';
import type ButtonPluginRegistry from './Buttons/ButtonPluginRegistry.js';
import resolveSlotContent from './Buttons/SlotContent.js';

export const DECK_SLOT_TAG_NAME = 'deck-slot';
export const SLOT_STATE_ATTRIBUTE = 'data-state';
export const EMPTY_SLOT_STATE = 'empty';
export const BUTTON_SLOT_STATE = 'button';
export const OFFLINE_SLOT_STATE = 'offline';
export const DECK_BUTTON_TAG_NAME = 'deck-button';
export const DECK_OFFLINE_BANNER_TAG_NAME = 'deck-offline-banner';
export const OFFLINE_BANNER_TEXT = 'OFFLINE';

interface MountedPlugin {
  readonly plugin: ButtonPlugin;
  readonly host: HTMLElement;
  readonly instance: ButtonPluginInstance;
}

export default class DeckSlotView extends HTMLElement {
  private registry: ButtonPluginRegistry | undefined;
  private mounted: MountedPlugin | undefined;

  connectedCallback(): void {
    if (!this.hasAttribute(SLOT_STATE_ATTRIBUTE)) {
      this.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    }
  }

  useButtonPlugins(registry: ButtonPluginRegistry): void {
    this.registry = registry;
  }

  showState(state: DeckState, slotIndex: number): void {
    const registry = this.requireRegistry();
    const content = resolveSlotContent(state.slots[slotIndex] ?? null, registry);
    if (content.kind === 'placeholder') {
      this.clearSlot();
      return;
    }
    if (!isOnlineDeckState(state)) {
      this.showOfflineBanner();
      return;
    }
    this.mountOrUpdate(content.plugin, state);
    this.setAttribute(SLOT_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  }

  private requireRegistry(): ButtonPluginRegistry {
    if (this.registry === undefined) {
      throw new Error('DeckSlotView requires button plugins before showState');
    }
    return this.registry;
  }

  private mountOrUpdate(plugin: ButtonPlugin, state: OnlineDeckState): void {
    const mounted = this.mounted;
    if (mounted !== undefined && mounted.plugin === plugin) {
      mounted.instance.update(state);
      return;
    }
    this.clearSlot();
    this.mountPlugin(plugin, state);
  }

  private mountPlugin(plugin: ButtonPlugin, state: OnlineDeckState): void {
    const host = document.createElement(DECK_BUTTON_TAG_NAME);
    this.append(host);
    try {
      const instance = plugin.create(host);
      this.mounted = { plugin, host, instance };
      instance.update(state);
    } catch (error) {
      this.clearSlot();
      throw error;
    }
  }

  private showOfflineBanner(): void {
    this.clearSlot();
    const banner = document.createElement(DECK_OFFLINE_BANNER_TAG_NAME);
    banner.textContent = OFFLINE_BANNER_TEXT;
    this.append(banner);
    this.setAttribute(SLOT_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  }

  private clearSlot(): void {
    const mounted = this.mounted;
    this.mounted = undefined;
    this.replaceChildren();
    this.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    if (mounted !== undefined) {
      mounted.instance.destroy();
    }
  }
}
