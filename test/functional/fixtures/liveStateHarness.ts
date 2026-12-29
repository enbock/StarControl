import DeckStateMirror from '../../../src/Application/Deck/Adapter/DeckStateMirror.js';
import StateStreamLink from '../../../src/Application/Deck/Adapter/StateStreamLink.js';
import StateMessageCodec from '../../../src/Application/Deck/StateMessageCodec/StateMessageCodec.js';
import type DeckState from '../../../src/Core/Deck/DeckState.js';
import ReconnectBackoff from '../../../src/Core/Time/ReconnectBackoff.js';
import BrowserStateConnection from '../../../src/Infrastructure/Deck/BrowserStateConnection/BrowserStateConnection.js';
import SystemScheduler from '../../../src/Infrastructure/Time/SystemScheduler/SystemScheduler.js';

type ProbeName = 'connection' | 'hydrogen-fuel' | 'revision' | 'snapshots';

export interface QuietProbeCounts {
  opens: number;
  messages: number;
  closes: number;
}

export interface LiveStateHarness {
  startQuietProbe(): void;
  readQuietProbe(): QuietProbeCounts;
  closeQuietProbe(): void;
}

declare global {
  interface Window {
    liveStateHarness?: LiveStateHarness;
  }
}

interface ProbeElements {
  readonly connection: HTMLOutputElement;
  readonly hydrogenFuel: HTMLOutputElement;
  readonly revision: HTMLOutputElement;
  readonly snapshots: HTMLOutputElement;
}

const RECONNECT_INITIAL_DELAY_MS = 250;
const RECONNECT_MAXIMUM_DELAY_MS = 2000;
const NO_VALUE_TEXT = '-';
const QUIET_PROBE_ALREADY_STARTED_ERROR = 'Live state harness quiet probe was already started.';
const QUIET_PROBE_NOT_STARTED_ERROR = 'Live state harness quiet probe was not started.';

function startHarness(): void {
  const codec = new StateMessageCodec();
  const mirror = new DeckStateMirror(codec);
  const render = createRenderer();
  const link = new StateStreamLink({
    createConnection: () => new BrowserStateConnection(streamUrl(location)),
    backoff: new ReconnectBackoff(RECONNECT_INITIAL_DELAY_MS, RECONNECT_MAXIMUM_DELAY_MS),
    scheduler: new SystemScheduler(),
  });
  link.onMessage((text) => mirror.receive(text));
  mirror.subscribe((state) => render(state));
  link.start();
}

function createRenderer(): (state: DeckState) => void {
  const probes = findProbes();
  let snapshotCount = 0;
  return (state) => {
    snapshotCount += 1;
    probes.connection.textContent = state.game.connection;
    probes.hydrogenFuel.textContent = hydrogenFuelText(state);
    probes.revision.textContent = String(state.revision);
    probes.snapshots.textContent = String(snapshotCount);
  };
}

function findProbes(): ProbeElements {
  return {
    connection: findProbe('connection'),
    hydrogenFuel: findProbe('hydrogen-fuel'),
    revision: findProbe('revision'),
    snapshots: findProbe('snapshots'),
  };
}

function findProbe(name: ProbeName): HTMLOutputElement {
  const probe = document.querySelector<HTMLOutputElement>(`output[data-probe="${name}"]`);
  if (probe === null) {
    throw new Error(`Live state harness is missing the output probe "${name}".`);
  }
  return probe;
}

function hydrogenFuelText(state: DeckState): string {
  if (state.game.connection !== 'online') {
    return NO_VALUE_TEXT;
  }
  return String(state.game.vehicle?.hydrogenFuel ?? NO_VALUE_TEXT);
}

function createQuietProbe(): LiveStateHarness {
  const counts: QuietProbeCounts = { opens: 0, messages: 0, closes: 0 };
  let connection: BrowserStateConnection | undefined;
  return {
    startQuietProbe(): void {
      if (connection !== undefined) {
        throw new Error(QUIET_PROBE_ALREADY_STARTED_ERROR);
      }
      const probe = new BrowserStateConnection(streamUrl(location));
      connection = probe;
      probe.onOpen(() => {
        counts.opens += 1;
      });
      probe.onMessage(() => {
        counts.messages += 1;
      });
      probe.onClose(() => {
        counts.closes += 1;
      });
      probe.connect();
    },
    readQuietProbe(): QuietProbeCounts {
      return { ...counts };
    },
    closeQuietProbe(): void {
      if (connection === undefined) {
        throw new Error(QUIET_PROBE_NOT_STARTED_ERROR);
      }
      connection.close();
    },
  };
}

function streamUrl(location: Location): string {
  return `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/state`;
}

const liveStateHarness = createQuietProbe();

Object.assign(window, { liveStateHarness });
startHarness();

export default startHarness;
