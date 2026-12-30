import type { OnlineDeckState } from '../../../../../Core/Deck/DeckState.js';
import createButtonFace, { setFaceValues } from '../ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../ButtonPlugin.js';
import type { ButtonPluginInstance, OfflineArt } from '../ButtonPlugin.js';
import describeQuantumTravel, {
  QUANTUM_TRAVEL_NO_DATA_TEXT,
  quantumTravelDisplayKey,
} from './quantumTravelDisplay.js';
import type { QuantumTravelDisplay } from './quantumTravelDisplay.js';

export const QUANTUM_TRAVEL_BUTTON_TYPE = 'quantum-travel';
export const QUANTUM_TRAVEL_CAPTION = 'QDRIVE';

export default class QuantumTravelPlugin implements ButtonPlugin {
  readonly type = QUANTUM_TRAVEL_BUTTON_TYPE;
  readonly caption = QUANTUM_TRAVEL_CAPTION;
  readonly title = 'Quantum Travel';
  readonly icon = null;
  readonly offlineArt: OfflineArt | null = null;
  readonly command = null;

  create(host: HTMLElement): ButtonPluginInstance {
    const face = createButtonFace({ caption: this.caption, interactive: false });
    host.append(face.root);
    let lastDisplayKey: string | undefined;
    return {
      update(state: OnlineDeckState): void {
        const display = describeQuantumTravel(state.game.vehicle?.quantumTravel ?? null);
        const displayKey = quantumTravelDisplayKey(display);
        if (displayKey === lastDisplayKey) {
          return;
        }
        lastDisplayKey = displayKey;
        face.setState(faceStateOf(display));
        setFaceValues(face.content, faceLinesOf(display));
      },
      destroy(): void {
        face.root.remove();
      },
    };
  }
}

function faceStateOf(display: QuantumTravelDisplay): string {
  return display.kind === 'state' ? display.state : display.kind;
}

function faceLinesOf(display: QuantumTravelDisplay): readonly string[] {
  switch (display.kind) {
    case 'unavailable':
      return [QUANTUM_TRAVEL_NO_DATA_TEXT];
    case 'state':
      return [display.word];
    case 'traveling':
      return [display.eta, display.distance];
  }
}
