import { FAILED_ACTION_OUTCOME } from '../../../Core/Actions/ActionOutcome.js';
import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type CommandWord from '../../../Core/Actions/CommandWord.js';
import type DeckState from '../../../Core/Deck/DeckState.js';
import { isOnlineDeckState, type OnlineDeckState } from '../../../Core/Deck/DeckState.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';
import {
  BUTTON_FACE_CAPTION_TAG_NAME,
  BUTTON_FACE_VALUE_TAG_NAME,
  FACE_TEXT_SEPARATOR,
} from './Buttons/ButtonFace/ButtonFace.js';
import type ButtonPlugin from './Buttons/ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from './Buttons/ButtonPlugin.js';
import resolveSlotContent from './Buttons/SlotContent.js';
import type DeckViewServices from './DeckViewServices.js';

export const DECK_SLOT_TAG_NAME = 'deck-slot';
export const SLOT_STATE_ATTRIBUTE = 'data-state';
export const EMPTY_SLOT_STATE = 'empty';
export const BUTTON_SLOT_STATE = 'button';
export const OFFLINE_SLOT_STATE = 'offline';
export const DECK_BUTTON_TAG_NAME = 'deck-button';
export const DECK_OFFLINE_BANNER_TAG_NAME = 'deck-offline-banner';
export const DECK_OFFLINE_ART_TAG_NAME = 'deck-offline-art';
export const DECK_OFFLINE_ARC_TAG_NAME = 'deck-offline-arc';
export const OFFLINE_ART_KIND_ATTRIBUTE = 'data-kind';
export const OFFLINE_ART_KIND_GLYPH = 'glyph';
export const OFFLINE_ART_KIND_FUEL_ARC = 'fuel-arc';
export const OFFLINE_ART_ICON_PROPERTY = '--offline-art-icon';
export const ICON_PATH_PREFIX = '/icons/';
export const OFFLINE_BANNER_TEXT = 'OFFLINE';
export const DECK_ACTION_WARNING_TAG_NAME = 'deck-action-warning';
export const ACTION_REFUSED_TEXT = 'Action refused';
export const ACTION_WARNING_SYMBOL = '!';
export const ACTION_WARNING_DURATION_MS = 2000;
export const SLOT_EDIT_BUTTON_ATTRIBUTE = 'data-slot-edit';
export const SLOT_EDIT_EMPTY_TITLE = 'empty';

const ACTION_WARNING_ROLE = 'status';
const VISUALLY_HIDDEN_CLASS = 'visually-hidden';
const ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden';
const ARIA_HIDDEN_VALUE = 'true';
const ARIA_LABEL_ATTRIBUTE = 'aria-label';
const BUTTON_TAG_NAME = 'button';
const BUTTON_TYPE_BUTTON = 'button';
const FIRST_SLOT_INDEX = 0;

interface MountedPlugin {
  readonly plugin: ButtonPlugin;
  readonly host: HTMLElement;
  readonly instance: ButtonPluginInstance;
}

export function slotEditLabel(slotIndex: number, title: string): string {
  return `Assign slot ${slotIndex + 1}: ${title}`;
}

export default class DeckSlotView extends HTMLElement {
  private services: DeckViewServices | undefined;
  private mounted: MountedPlugin | undefined;
  private detachDispatch: (() => void) | undefined;
  private cancelWarning: CancelScheduled | undefined;
  private editMode = false;
  private slotIndex = FIRST_SLOT_INDEX;
  private contentTitle = SLOT_EDIT_EMPTY_TITLE;
  private editButton: HTMLButtonElement | undefined;

  connectedCallback(): void {
    if (!this.hasAttribute(SLOT_STATE_ATTRIBUTE)) {
      this.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    }
  }

  useDeckServices(services: DeckViewServices): void {
    this.services = services;
  }

  setEditMode(editing: boolean, slotIndex: number): void {
    this.editMode = editing;
    this.slotIndex = slotIndex;
    if (editing) {
      this.removeActionWarning();
      this.syncEditMode();
      return;
    }
    this.editButton?.remove();
    for (const child of this.contentChildren()) {
      child.inert = false;
    }
  }

  showState(state: DeckState, slotIndex: number): void {
    const services = this.requireServices();
    const content = resolveSlotContent(state.slots[slotIndex] ?? null, services.buttonPlugins);
    if (content.kind === 'placeholder') {
      this.contentTitle = SLOT_EDIT_EMPTY_TITLE;
      this.clearSlot();
      return;
    }
    this.contentTitle = content.plugin.title;
    if (!isOnlineDeckState(state)) {
      this.showOfflineBanner(content.plugin);
      return;
    }
    this.mountOrUpdate(content.plugin, state);
    this.setAttribute(SLOT_STATE_ATTRIBUTE, BUTTON_SLOT_STATE);
  }

  private requireServices(): DeckViewServices {
    if (this.services === undefined) {
      throw new Error('DeckSlotView requires deck services before showState');
    }
    return this.services;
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
    this.setContent([host]);
    try {
      const instance = plugin.create(host);
      this.mounted = { plugin, host, instance };
      if (plugin.command !== null) {
        this.attachDispatch(host, plugin.command, instance);
      }
      instance.update(state);
    } catch (error) {
      this.clearSlot();
      throw error;
    }
  }

  private attachDispatch(host: HTMLElement, command: CommandWord, instance: ButtonPluginInstance): void {
    const listener = (event: MouseEvent): void => {
      this.dispatchTap(event, host, command, instance);
    };
    host.addEventListener('click', listener);
    this.detachDispatch = () => {
      host.removeEventListener('click', listener);
    };
  }

  private dispatchTap(
    event: MouseEvent,
    host: HTMLElement,
    command: CommandWord,
    instance: ButtonPluginInstance,
  ): void {
    if (this.editMode) {
      return;
    }
    if (!event.isTrusted) {
      return;
    }
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (button === null || !host.contains(button)) {
      return;
    }
    const services = this.requireServices();
    void this.sendCommand(services, command, instance);
  }

  private async sendCommand(
    services: DeckViewServices,
    command: CommandWord,
    instance: ButtonPluginInstance,
  ): Promise<void> {
    let outcome: ActionOutcome;
    try {
      outcome = await services.actionClient.sendAction(command);
    } catch {
      outcome = FAILED_ACTION_OUTCOME;
    }
    if (outcome.status === 'refused' && this.mounted?.instance === instance && !this.editMode) {
      this.showActionWarning(services.scheduler);
    }
  }

  private showActionWarning(scheduler: Scheduler): void {
    this.removeActionWarning();
    this.append(createActionWarning());
    this.cancelWarning = scheduler.schedule(ACTION_WARNING_DURATION_MS, () => {
      this.removeActionWarning();
    });
  }

  private removeActionWarning(): void {
    this.cancelWarning?.();
    this.cancelWarning = undefined;
    this.querySelector(`:scope > ${DECK_ACTION_WARNING_TAG_NAME}`)?.remove();
  }

  private showOfflineBanner(plugin: ButtonPlugin): void {
    this.clearSlot();
    const banner = document.createElement(DECK_OFFLINE_BANNER_TAG_NAME);
    const caption = document.createElement(BUTTON_FACE_CAPTION_TAG_NAME);
    caption.textContent = plugin.caption;
    const word = document.createElement(BUTTON_FACE_VALUE_TAG_NAME);
    word.textContent = OFFLINE_BANNER_TEXT;
    banner.append(caption, FACE_TEXT_SEPARATOR, word);
    const art = createOfflineArt(plugin.offlineArt);
    if (art !== null) {
      banner.insertBefore(art, word);
    }
    this.setContent([banner]);
    this.setAttribute(SLOT_STATE_ATTRIBUTE, OFFLINE_SLOT_STATE);
  }

  private clearSlot(): void {
    const mounted = this.mounted;
    this.mounted = undefined;
    this.detachDispatch?.();
    this.detachDispatch = undefined;
    this.removeActionWarning();
    this.setContent([]);
    this.setAttribute(SLOT_STATE_ATTRIBUTE, EMPTY_SLOT_STATE);
    if (mounted !== undefined) {
      mounted.instance.destroy();
    }
  }

  private setContent(nodes: readonly HTMLElement[]): void {
    if (!this.editMode) {
      this.replaceChildren(...nodes);
      return;
    }
    const editButton = this.requireEditButton();
    for (const child of this.contentChildren()) {
      child.remove();
    }
    for (const node of nodes) {
      node.inert = true;
      this.insertBefore(node, editButton);
    }
    this.updateEditLabel();
  }

  private syncEditMode(): void {
    const editButton = this.editButton ?? this.createEditButton();
    for (const child of this.contentChildren()) {
      child.inert = true;
    }
    this.updateEditLabel();
    if (this.lastElementChild !== editButton) {
      this.append(editButton);
    }
  }

  private createEditButton(): HTMLButtonElement {
    const button = document.createElement(BUTTON_TAG_NAME);
    button.type = BUTTON_TYPE_BUTTON;
    button.setAttribute(SLOT_EDIT_BUTTON_ATTRIBUTE, '');
    this.editButton = button;
    return button;
  }

  private requireEditButton(): HTMLButtonElement {
    const editButton = this.editButton;
    if (editButton === undefined) {
      throw new Error('DeckSlotView requires an edit button while edit mode is on');
    }
    return editButton;
  }

  private updateEditLabel(): void {
    const editButton = this.editButton;
    if (editButton === undefined) {
      return;
    }
    const label = slotEditLabel(this.slotIndex, this.contentTitle);
    if (editButton.getAttribute(ARIA_LABEL_ATTRIBUTE) !== label) {
      editButton.setAttribute(ARIA_LABEL_ATTRIBUTE, label);
    }
  }

  private contentChildren(): HTMLElement[] {
    return Array.from(this.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement && child !== this.editButton,
    );
  }
}

function createActionWarning(): HTMLElement {
  const warning = document.createElement(DECK_ACTION_WARNING_TAG_NAME);
  warning.setAttribute('role', ACTION_WARNING_ROLE);
  const symbol = document.createElement('span');
  symbol.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  symbol.textContent = ACTION_WARNING_SYMBOL;
  const text = document.createElement('span');
  text.className = VISUALLY_HIDDEN_CLASS;
  text.textContent = ACTION_REFUSED_TEXT;
  warning.append(symbol, text);
  return warning;
}

function createOfflineArt(art: OfflineArt | null): HTMLElement | null {
  if (art === null) {
    return null;
  }
  const element = document.createElement(DECK_OFFLINE_ART_TAG_NAME);
  element.setAttribute(ARIA_HIDDEN_ATTRIBUTE, ARIA_HIDDEN_VALUE);
  if (art.kind === 'fuel-arc') {
    element.setAttribute(OFFLINE_ART_KIND_ATTRIBUTE, OFFLINE_ART_KIND_FUEL_ARC);
    element.append(document.createElement(DECK_OFFLINE_ARC_TAG_NAME));
    return element;
  }
  element.setAttribute(OFFLINE_ART_KIND_ATTRIBUTE, OFFLINE_ART_KIND_GLYPH);
  element.style.setProperty(OFFLINE_ART_ICON_PROPERTY, `url("${ICON_PATH_PREFIX}${art.icon}")`);
  return element;
}
