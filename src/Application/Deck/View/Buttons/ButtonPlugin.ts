import type ButtonTypeId from '../../../../Core/Deck/ButtonTypeId.js';
import type DeckState from '../../../../Core/Deck/DeckState.js';

export interface ButtonPluginInstance {
  update(state: DeckState): void;
  destroy(): void;
}

export default interface ButtonPlugin {
  readonly type: ButtonTypeId;
  create(host: HTMLElement): ButtonPluginInstance;
}
