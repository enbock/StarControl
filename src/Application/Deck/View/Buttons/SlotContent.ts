import type { SlotAssignment } from '../../../../Core/Deck/DeckState.js';
import type ButtonPlugin from './ButtonPlugin.js';
import type ButtonPluginRegistry from './ButtonPluginRegistry.js';

export type SlotContent = { kind: 'placeholder' } | { kind: 'button'; plugin: ButtonPlugin };

export default function resolveSlotContent(
  assignment: SlotAssignment,
  registry: ButtonPluginRegistry,
): SlotContent {
  const plugin = assignment === null ? undefined : registry.find(assignment);
  if (plugin === undefined) {
    return { kind: 'placeholder' };
  }
  return { kind: 'button', plugin };
}
