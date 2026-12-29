import type ButtonPlugin from '../../../src/Application/Deck/View/Buttons/ButtonPlugin.js';
import type { ButtonPluginInstance } from '../../../src/Application/Deck/View/Buttons/ButtonPlugin.js';
import type ButtonTypeId from '../../../src/Core/Deck/ButtonTypeId.js';
import type { OnlineDeckState } from '../../../src/Core/Deck/DeckState.js';

export type StubCounterName = 'creates' | 'updates' | 'destroys' | 'clicks';

export interface StubCounters {
  increment(name: StubCounterName): void;
}

interface StubProbeElements {
  readonly creates: HTMLOutputElement;
  readonly updates: HTMLOutputElement;
  readonly destroys: HTMLOutputElement;
  readonly clicks: HTMLOutputElement;
}

const NO_VALUE_TEXT = '-';
const STUB_VALUE_ATTRIBUTE = 'data-stub-value';

export function createStubCounters(): StubCounters {
  const elements = findProbeElements();
  const counts: Record<StubCounterName, number> = { creates: 0, updates: 0, destroys: 0, clicks: 0 };
  return {
    increment(name: StubCounterName): void {
      counts[name] += 1;
      elements[name].textContent = String(counts[name]);
    },
  };
}

export function createStubPlugin(
  type: ButtonTypeId,
  caption: string,
  counters: StubCounters,
): ButtonPlugin {
  return {
    type,
    create(host: HTMLElement): ButtonPluginInstance {
      counters.increment('creates');
      const value = createValueSpan();
      const button = document.createElement('button');
      button.type = 'button';
      button.append(caption, ' ', value);
      button.addEventListener('click', () => counters.increment('clicks'));
      host.append(button);
      return {
        update(state: OnlineDeckState): void {
          counters.increment('updates');
          value.textContent = String(state.game.vehicle?.hydrogenFuel ?? NO_VALUE_TEXT);
        },
        destroy(): void {
          counters.increment('destroys');
        },
      };
    },
  };
}

function findProbeElements(): StubProbeElements {
  return {
    creates: findProbe('creates'),
    updates: findProbe('updates'),
    destroys: findProbe('destroys'),
    clicks: findProbe('clicks'),
  };
}

function findProbe(name: StubCounterName): HTMLOutputElement {
  const probe = document.querySelector<HTMLOutputElement>(`output[data-probe="${name}"]`);
  if (probe === null) {
    throw new Error(`Deck view harness is missing the output probe "${name}".`);
  }
  return probe;
}

function createValueSpan(): HTMLSpanElement {
  const span = document.createElement('span');
  span.setAttribute(STUB_VALUE_ATTRIBUTE, '');
  span.textContent = NO_VALUE_TEXT;
  return span;
}
