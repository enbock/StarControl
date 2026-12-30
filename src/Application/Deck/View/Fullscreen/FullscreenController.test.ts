import assert from 'node:assert/strict';
import test from 'node:test';
import FullscreenController, {
  ENTER_FULLSCREEN_LABEL,
  EXIT_FULLSCREEN_LABEL,
  FULLSCREEN_CHANGE_EVENT,
  FULLSCREEN_STATE_ATTRIBUTE,
  createFullscreenEnvironment,
  fullscreenLabel,
} from './FullscreenController.js';
import type {
  FullscreenEnvironment,
  FullscreenPresenter,
  FullscreenState,
} from './FullscreenController.js';

class FakeEnvironment implements FullscreenEnvironment {
  readonly isSupported: boolean;
  readonly listeners = new Set<() => void>();
  enterCalls = 0;
  exitCalls = 0;
  subscribeCalls = 0;
  removeCalls = 0;
  enterResult: () => Promise<void> = () => Promise.resolve();
  exitResult: () => Promise<void> = () => Promise.resolve();
  private fullscreen = false;

  constructor(supported: boolean) {
    this.isSupported = supported;
  }

  isFullscreen(): boolean {
    return this.fullscreen;
  }

  enter(): Promise<void> {
    this.enterCalls += 1;
    return this.enterResult();
  }

  exit(): Promise<void> {
    this.exitCalls += 1;
    return this.exitResult();
  }

  subscribe(listener: () => void): () => void {
    this.subscribeCalls += 1;
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      this.removeCalls += 1;
    };
  }

  setFullscreen(value: boolean): void {
    this.fullscreen = value;
  }

  emitChange(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}

class FakePresenter implements FullscreenPresenter {
  readonly states: FullscreenState[] = [];
  hideCount = 0;

  showState(state: FullscreenState): void {
    this.states.push(state);
  }

  hide(): void {
    this.hideCount += 1;
  }
}

interface FakeDocument {
  fullscreenEnabled: boolean | undefined;
  fullscreenElement: object | null;
  documentElement: { requestFullscreen: () => Promise<void> } | null;
  exitFullscreen: (() => Promise<void>) | undefined;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

class RecordingDocument {
  fullscreenEnabled: boolean | undefined = true;
  fullscreenElement: object | null = null;
  documentElement: { requestFullscreen: () => Promise<void> } | null;
  exitFullscreen: (() => Promise<void>) | undefined;
  readonly listeners = new Map<string, Set<() => void>>();
  requestCalls = 0;
  exitCalls = 0;
  requestResult: () => Promise<void> = () => Promise.resolve();
  exitResult: () => Promise<void> = () => Promise.resolve();

  constructor() {
    this.documentElement = {
      requestFullscreen: () => {
        this.requestCalls += 1;
        return this.requestResult();
      },
    };
    this.exitFullscreen = () => {
      this.exitCalls += 1;
      return this.exitResult();
    };
  }

  addEventListener(type: string, listener: () => void): void {
    const registered = this.listeners.get(type) ?? new Set<() => void>();
    registered.add(listener);
    this.listeners.set(type, registered);
  }

  removeEventListener(type: string, listener: () => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener();
    }
  }

  listenerCount(): number {
    return this.listeners.get(FULLSCREEN_CHANGE_EVENT)?.size ?? 0;
  }

  asDocument(): Document {
    return this as unknown as FakeDocument as unknown as Document;
  }
}

function createController(): {
  environment: FakeEnvironment;
  presenter: FakePresenter;
  controller: FullscreenController;
} {
  const environment = new FakeEnvironment(true);
  const presenter = new FakePresenter();
  const controller = new FullscreenController(environment, presenter);
  return { environment, presenter, controller };
}

test('hides the button and does nothing when the environment is unsupported', () => {
  const environment = new FakeEnvironment(false);
  const presenter = new FakePresenter();
  const controller = new FullscreenController(environment, presenter);

  controller.start();
  controller.toggle();

  assert.equal(presenter.hideCount, 1);
  assert.deepEqual(presenter.states, []);
  assert.equal(environment.subscribeCalls, 0);
  assert.equal(environment.enterCalls, 0);
  assert.equal(environment.exitCalls, 0);
  assert.equal(FULLSCREEN_STATE_ATTRIBUTE, 'data-fullscreen-state');
  assert.equal(fullscreenLabel('enter'), 'Enter fullscreen');
  assert.equal(fullscreenLabel('exit'), 'Exit fullscreen');
  assert.equal(ENTER_FULLSCREEN_LABEL, 'Enter fullscreen');
  assert.equal(EXIT_FULLSCREEN_LABEL, 'Exit fullscreen');
});

test('shows the enter state and subscribes once when supported and not fullscreen', () => {
  const { environment, presenter, controller } = createController();

  controller.start();
  controller.start();

  assert.deepEqual(presenter.states, ['enter']);
  assert.equal(presenter.hideCount, 0);
  assert.equal(environment.subscribeCalls, 1);
  assert.equal(environment.listeners.size, 1);
});

test('enters fullscreen on toggle and shows the exit state when the change event reports fullscreen', () => {
  const { environment, presenter, controller } = createController();
  controller.start();

  controller.toggle();

  assert.equal(environment.enterCalls, 1);
  assert.equal(environment.exitCalls, 0);
  assert.deepEqual(presenter.states, ['enter']);

  environment.setFullscreen(true);
  environment.emitChange();

  assert.deepEqual(presenter.states, ['enter', 'exit']);
  assert.equal(fullscreenLabel('exit'), EXIT_FULLSCREEN_LABEL);
});

test('exits fullscreen on toggle and shows the enter state when the change event reports no fullscreen', () => {
  const { environment, presenter, controller } = createController();
  controller.start();
  controller.toggle();
  environment.setFullscreen(true);
  environment.emitChange();

  controller.toggle();
  assert.equal(environment.enterCalls, 1);
  assert.equal(environment.exitCalls, 1);

  environment.setFullscreen(false);
  environment.emitChange();

  assert.deepEqual(presenter.states, ['enter', 'exit', 'enter']);
  assert.equal(fullscreenLabel('enter'), ENTER_FULLSCREEN_LABEL);
});

test('resets to the enter state when fullscreen ends without a toggle', () => {
  const { environment, presenter, controller } = createController();
  controller.start();
  environment.setFullscreen(true);
  environment.emitChange();
  assert.deepEqual(presenter.states, ['enter', 'exit']);

  environment.setFullscreen(false);
  environment.emitChange();

  assert.deepEqual(presenter.states, ['enter', 'exit', 'enter']);
  assert.equal(environment.enterCalls, 0);
  assert.equal(environment.exitCalls, 0);
});

test('keeps the enter state and does not reject when the request is refused', async () => {
  const { environment, presenter, controller } = createController();
  environment.enterResult = () => Promise.reject(new Error('denied'));
  controller.start();

  controller.toggle();
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(presenter.states, ['enter']);
  assert.equal(environment.enterCalls, 1);
  assert.equal(environment.exitCalls, 0);
});

test('stops listening on stop and resumes on the next start', () => {
  const { environment, presenter, controller } = createController();
  controller.start();

  controller.stop();
  assert.equal(environment.listeners.size, 0);
  assert.equal(environment.removeCalls, 1);
  environment.setFullscreen(true);
  environment.emitChange();
  controller.toggle();
  assert.deepEqual(presenter.states, ['enter']);
  assert.equal(environment.enterCalls, 0);
  assert.equal(environment.exitCalls, 0);

  controller.start();

  assert.deepEqual(presenter.states, ['enter', 'exit']);
  assert.equal(environment.listeners.size, 1);
  assert.equal(environment.subscribeCalls, 2);
  environment.setFullscreen(false);
  environment.emitChange();
  assert.deepEqual(presenter.states, ['enter', 'exit', 'enter']);
});

test('detects support only with fullscreenEnabled and both API functions', () => {
  assert.equal(createFullscreenEnvironment(new RecordingDocument().asDocument()).isSupported, true);

  const disabled = new RecordingDocument();
  disabled.fullscreenEnabled = false;
  assert.equal(createFullscreenEnvironment(disabled.asDocument()).isSupported, false);

  const undefinedEnabled = new RecordingDocument();
  undefinedEnabled.fullscreenEnabled = undefined;
  assert.equal(createFullscreenEnvironment(undefinedEnabled.asDocument()).isSupported, false);

  const missingRoot = new RecordingDocument();
  missingRoot.documentElement = null;
  assert.equal(createFullscreenEnvironment(missingRoot.asDocument()).isSupported, false);

  const missingRequest = new RecordingDocument();
  missingRequest.documentElement = {
    requestFullscreen: 'missing' as unknown as () => Promise<void>,
  };
  assert.equal(createFullscreenEnvironment(missingRequest.asDocument()).isSupported, false);

  const missingExit = new RecordingDocument();
  missingExit.exitFullscreen = undefined;
  assert.equal(createFullscreenEnvironment(missingExit.asDocument()).isSupported, false);
});

test('reads the fullscreen state from fullscreenElement', () => {
  const document = new RecordingDocument();
  const environment = createFullscreenEnvironment(document.asDocument());

  assert.equal(environment.isFullscreen(), false);
  document.fullscreenElement = {};
  assert.equal(environment.isFullscreen(), true);
  document.fullscreenElement = null;
  assert.equal(environment.isFullscreen(), false);
});

test('requests and exits fullscreen through the document API and passes rejections through', async () => {
  const document = new RecordingDocument();
  const environment = createFullscreenEnvironment(document.asDocument());

  const entering = environment.enter();
  assert.equal(document.requestCalls, 1);
  assert.equal(document.exitCalls, 0);
  await entering;

  const exiting = environment.exit();
  assert.equal(document.exitCalls, 1);
  assert.equal(document.requestCalls, 1);
  await exiting;

  document.requestResult = () => Promise.reject(new Error('denied'));
  await assert.rejects(environment.enter(), /denied/);

  document.exitResult = () => Promise.reject(new Error('refused'));
  await assert.rejects(environment.exit(), /refused/);

  document.requestResult = () => {
    throw new Error('synchronous request failure');
  };
  await assert.rejects(environment.enter(), /synchronous request failure/);

  document.exitResult = () => {
    throw new Error('synchronous exit failure');
  };
  await assert.rejects(environment.exit(), /synchronous exit failure/);
});

test('subscribes and unsubscribes the fullscreenchange listener on the document', () => {
  const document = new RecordingDocument();
  const environment = createFullscreenEnvironment(document.asDocument());
  let calls = 0;
  const listener = (): void => {
    calls += 1;
  };

  const unsubscribe = environment.subscribe(listener);
  assert.equal(document.listenerCount(), 1);
  document.dispatch(FULLSCREEN_CHANGE_EVENT);
  assert.equal(calls, 1);

  unsubscribe();
  assert.equal(document.listenerCount(), 0);
  document.dispatch(FULLSCREEN_CHANGE_EVENT);
  assert.equal(calls, 1);
});
