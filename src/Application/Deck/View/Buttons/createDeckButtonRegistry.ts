import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import DecoupleTogglePlugin from './DecoupleToggle/DecoupleTogglePlugin.js';
import FuelPlugin from './Fuel/FuelPlugin.js';
import { FUEL_ENTRIES } from './Fuel/fuelCatalog.js';
import GearTogglePlugin from './GearToggle/GearTogglePlugin.js';
import OperatorModePlugin from './OperatorMode/OperatorModePlugin.js';
import { OPERATOR_MODE_ENTRIES } from './OperatorMode/operatorModeCatalog.js';
import QuantumTravelPlugin from './QuantumTravel/QuantumTravelPlugin.js';
import RequestPlugin from './RequestAndPort/RequestPlugin.js';
import UnlockAllPortsPlugin from './RequestAndPort/UnlockAllPortsPlugin.js';
import {
  REQUEST_ENTRIES,
  UNLOCK_ALL_PORTS_ENTRY,
} from './RequestAndPort/requestAndPortCatalog.js';

export default function createDeckButtonRegistry(): ButtonPluginRegistry {
  const registry = new ButtonPluginRegistry();
  registry.register(new QuantumTravelPlugin());
  registry.register(new GearTogglePlugin());
  registry.register(new DecoupleTogglePlugin());
  for (const entry of OPERATOR_MODE_ENTRIES) {
    registry.register(new OperatorModePlugin(entry));
  }
  for (const entry of FUEL_ENTRIES) {
    registry.register(new FuelPlugin(entry));
  }
  for (const entry of REQUEST_ENTRIES) {
    registry.register(new RequestPlugin(entry));
  }
  registry.register(new UnlockAllPortsPlugin(UNLOCK_ALL_PORTS_ENTRY));
  return registry;
}
