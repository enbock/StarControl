import type ButtonTypeId from '../../../../Core/Deck/ButtonTypeId.js';
import type ButtonPlugin from './ButtonPlugin.js';

const OFFLINE_GLYPH_ICON_PATTERN = /^[a-z0-9_]+\.svg$/;

export default class ButtonPluginRegistry {
  private readonly pluginsByType = new Map<ButtonTypeId, ButtonPlugin>();

  register(plugin: ButtonPlugin): void {
    if (plugin.caption.trim() === '') {
      throw new Error(`Button plugin type "${plugin.type}" needs a non-empty caption.`);
    }
    if (plugin.title.trim() === '') {
      throw new Error(`Button plugin type "${plugin.type}" needs a non-empty title.`);
    }
    if (plugin.icon !== null && plugin.icon.trim() === '') {
      throw new Error(`Button plugin type "${plugin.type}" needs a non-empty icon.`);
    }
    if (!isValidOfflineArt(plugin.offlineArt)) {
      throw new Error(`Button plugin type "${plugin.type}" needs a valid offline art.`);
    }
    if (this.pluginsByType.has(plugin.type)) {
      throw new Error(`Button plugin type "${plugin.type}" is already registered.`);
    }
    this.pluginsByType.set(plugin.type, plugin);
  }

  find(type: ButtonTypeId): ButtonPlugin | undefined {
    return this.pluginsByType.get(type);
  }

  plugins(): readonly ButtonPlugin[] {
    return [...this.pluginsByType.values()];
  }
}

function isValidOfflineArt(art: unknown): boolean {
  if (art === null) {
    return true;
  }
  if (typeof art !== 'object' || !('kind' in art)) {
    return false;
  }
  if (art.kind === 'fuel-arc') {
    return true;
  }
  return (
    art.kind === 'glyph' &&
    'icon' in art &&
    typeof art.icon === 'string' &&
    OFFLINE_GLYPH_ICON_PATTERN.test(art.icon)
  );
}
