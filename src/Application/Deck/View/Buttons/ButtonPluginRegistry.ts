import type ButtonTypeId from '../../../../Core/Deck/ButtonTypeId.js';
import type ButtonPlugin from './ButtonPlugin.js';

export default class ButtonPluginRegistry {
  private readonly plugins = new Map<ButtonTypeId, ButtonPlugin>();

  register(plugin: ButtonPlugin): void {
    if (plugin.caption.trim() === '') {
      throw new Error(`Button plugin type "${plugin.type}" needs a non-empty caption.`);
    }
    if (this.plugins.has(plugin.type)) {
      throw new Error(`Button plugin type "${plugin.type}" is already registered.`);
    }
    this.plugins.set(plugin.type, plugin);
  }

  find(type: ButtonTypeId): ButtonPlugin | undefined {
    return this.plugins.get(type);
  }
}
