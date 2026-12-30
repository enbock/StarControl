import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import DecoupleTogglePlugin from './DecoupleToggle/DecoupleTogglePlugin.js';
import GearTogglePlugin from './GearToggle/GearTogglePlugin.js';
import OperatorModePlugin from './OperatorMode/OperatorModePlugin.js';
import { OPERATOR_MODE_ENTRIES } from './OperatorMode/operatorModeCatalog.js';
import QuantumTravelPlugin from './QuantumTravel/QuantumTravelPlugin.js';

export default function createDeckButtonRegistry(): ButtonPluginRegistry {
  const registry = new ButtonPluginRegistry();
  registry.register(new QuantumTravelPlugin());
  registry.register(new GearTogglePlugin());
  registry.register(new DecoupleTogglePlugin());
  for (const entry of OPERATOR_MODE_ENTRIES) {
    registry.register(new OperatorModePlugin(entry));
  }
  return registry;
}
