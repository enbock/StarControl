import type ActionClient from '../../../Core/Actions/ActionClient.js';
import type LayoutClient from '../../../Core/Deck/LayoutClient.js';
import type Scheduler from '../../../Core/Time/Scheduler.js';
import type ButtonPluginRegistry from './Buttons/ButtonPluginRegistry.js';

export default interface DeckViewServices {
  readonly buttonPlugins: ButtonPluginRegistry;
  readonly actionClient: ActionClient;
  readonly layoutClient: LayoutClient;
  readonly scheduler: Scheduler;
}
