import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import DecoupleTogglePlugin from './DecoupleToggle/DecoupleTogglePlugin.js';
import GearTogglePlugin from './GearToggle/GearTogglePlugin.js';
import QuantumTravelPlugin from './QuantumTravel/QuantumTravelPlugin.js';

export default function createDeckButtonRegistry(): ButtonPluginRegistry {
  const registry = new ButtonPluginRegistry();
  registry.register(new QuantumTravelPlugin());
  registry.register(new GearTogglePlugin());
  registry.register(new DecoupleTogglePlugin());
  return registry;
}
