import createButtonFace from '../../../src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.js';
import type ButtonPlugin from '../../../src/Application/Deck/View/Buttons/ButtonPlugin.js';
import type { ButtonPluginInstance } from '../../../src/Application/Deck/View/Buttons/ButtonPlugin.js';
import type CommandWord from '../../../src/Core/Actions/CommandWord.js';
import type ButtonTypeId from '../../../src/Core/Deck/ButtonTypeId.js';
import type { OnlineDeckState } from '../../../src/Core/Deck/DeckState.js';

export type StubCounterName = 'creates' | 'updates' | 'destroys' | 'clicks';

export type StubPluginFailure = 'create' | 'first-update' | 'destroy';

export const STUB_PLUGIN_FAILURE_MESSAGES: Record<StubPluginFailure, string> = {
  create: 'Stub plugin failed in create.',
  'first-update': 'Stub plugin failed in its first update.',
  destroy: 'Stub plugin failed in destroy.',
};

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
const FAILING_CAPTION = 'FAILING';

export function createStubCounters(): StubCounters {
  const elements = findProbeElements();
  const counts: Record<StubCounterName, number> = { creates: 0, updates: 0, destroys: 0, clicks: 0 };
  for (const name of Object.keys(counts) as StubCounterName[]) {
    elements[name].textContent = String(counts[name]);
  }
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
  command: CommandWord | null,
  counters: StubCounters,
): ButtonPlugin {
  return createFaceStubPlugin(type, caption, command, counters, (host, root) => {
    host.append(root);
    return () => {
      root.remove();
    };
  });
}

export function createExposedHostStubPlugin(
  type: ButtonTypeId,
  caption: string,
  command: CommandWord,
  counters: StubCounters,
): ButtonPlugin {
  return createFaceStubPlugin(type, caption, command, counters, (host, root) => {
    const wrapper = document.createElement('span');
    wrapper.style.display = 'inline-block';
    wrapper.style.inlineSize = 'fit-content';
    wrapper.style.blockSize = 'fit-content';
    wrapper.append(root);
    host.append(wrapper);
    return () => {
      wrapper.remove();
    };
  });
}

function createFaceStubPlugin(
  type: ButtonTypeId,
  caption: string,
  command: CommandWord | null,
  counters: StubCounters,
  mountRoot: (host: HTMLElement, root: HTMLElement) => () => void,
): ButtonPlugin {
  return {
    type,
    caption,
    title: caption,
    icon: null,
    offlineArt: null,
    command,
    create(host: HTMLElement): ButtonPluginInstance {
      counters.increment('creates');
      const face = createButtonFace({ caption, interactive: command !== null });
      const removeRoot = mountRoot(host, face.root);
      const value = createValueSpan();
      face.content.append(value);
      face.root.addEventListener('click', () => counters.increment('clicks'));
      return {
        update(state: OnlineDeckState): void {
          counters.increment('updates');
          value.textContent = String(state.game.vehicle?.hydrogenFuel ?? NO_VALUE_TEXT);
        },
        destroy(): void {
          counters.increment('destroys');
          removeRoot();
        },
      };
    },
  };
}

export function createFailingStubPlugin(
  type: ButtonTypeId,
  failure: StubPluginFailure,
  counters: StubCounters,
): ButtonPlugin {
  return {
    type,
    caption: FAILING_CAPTION,
    title: FAILING_CAPTION,
    icon: null,
    offlineArt: null,
    command: null,
    create(host: HTMLElement): ButtonPluginInstance {
      counters.increment('creates');
      if (failure === 'create') {
        throw new Error(STUB_PLUGIN_FAILURE_MESSAGES.create);
      }
      const face = createButtonFace({ caption: FAILING_CAPTION, interactive: false });
      host.append(face.root);
      const value = createValueSpan();
      face.content.append(value);
      let updateCount = 0;
      return {
        update(state: OnlineDeckState): void {
          counters.increment('updates');
          updateCount += 1;
          if (failure === 'first-update' && updateCount === 1) {
            throw new Error(STUB_PLUGIN_FAILURE_MESSAGES['first-update']);
          }
          value.textContent = String(state.game.vehicle?.hydrogenFuel ?? NO_VALUE_TEXT);
        },
        destroy(): void {
          counters.increment('destroys');
          if (failure === 'destroy') {
            throw new Error(STUB_PLUGIN_FAILURE_MESSAGES.destroy);
          }
          face.root.remove();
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
