import type CommandWord from '../../../../Core/Actions/CommandWord.js';
import type ButtonTypeId from '../../../../Core/Deck/ButtonTypeId.js';
import type { OnlineDeckState } from '../../../../Core/Deck/DeckState.js';

export interface ButtonPluginInstance {
  update(state: OnlineDeckState): void;
  destroy(): void;
}

export default interface ButtonPlugin {
  readonly type: ButtonTypeId;
  readonly caption: string;
  readonly title: string;
  readonly icon: string | null;
  readonly command: CommandWord | null;
  create(host: HTMLElement): ButtonPluginInstance;
}
