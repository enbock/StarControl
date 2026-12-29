import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import QuantumTravelPlugin from './QuantumTravel/QuantumTravelPlugin.js';

export default function createDeckButtonRegistry(): ButtonPluginRegistry {
  const registry = new ButtonPluginRegistry();
  registry.register(new QuantumTravelPlugin());
  return registry;
}
