export type FullscreenState = 'enter' | 'exit';

export const FULLSCREEN_STATE_ATTRIBUTE = 'data-fullscreen-state';
export const FULLSCREEN_CHANGE_EVENT = 'fullscreenchange';
export const ENTER_FULLSCREEN_LABEL = 'Enter fullscreen';
export const EXIT_FULLSCREEN_LABEL = 'Exit fullscreen';

export interface FullscreenEnvironment {
  readonly isSupported: boolean;
  isFullscreen(): boolean;
  enter(): Promise<void>;
  exit(): Promise<void>;
  subscribe(listener: () => void): () => void;
}

export interface FullscreenPresenter {
  showState(state: FullscreenState): void;
  hide(): void;
}

export function fullscreenLabel(state: FullscreenState): string {
  return state === 'enter' ? ENTER_FULLSCREEN_LABEL : EXIT_FULLSCREEN_LABEL;
}

export default class FullscreenController {
  private unsubscribe: (() => void) | undefined;

  constructor(
    private readonly environment: FullscreenEnvironment,
    private readonly presenter: FullscreenPresenter,
  ) {}

  start(): void {
    if (this.unsubscribe !== undefined) {
      return;
    }
    if (!this.environment.isSupported) {
      this.presenter.hide();
      return;
    }
    this.unsubscribe = this.environment.subscribe(() => this.publish());
    this.publish();
  }

  stop(): void {
    const unsubscribe = this.unsubscribe;
    this.unsubscribe = undefined;
    if (unsubscribe !== undefined) {
      unsubscribe();
    }
  }

  toggle(): void {
    if (this.unsubscribe === undefined) {
      return;
    }
    const pending = this.environment.isFullscreen()
      ? this.environment.exit()
      : this.environment.enter();
    void pending.catch(() => undefined);
  }

  private publish(): void {
    this.presenter.showState(this.environment.isFullscreen() ? 'exit' : 'enter');
  }
}

export function createFullscreenEnvironment(document: Document): FullscreenEnvironment {
  const root = document.documentElement;
  const isSupported =
    document.fullscreenEnabled === true &&
    root !== null &&
    typeof root.requestFullscreen === 'function' &&
    typeof document.exitFullscreen === 'function';
  return {
    isSupported,
    isFullscreen: () => document.fullscreenElement !== null,
    enter: () => callSynchronously(() => root.requestFullscreen()),
    exit: () => callSynchronously(() => document.exitFullscreen()),
    subscribe(listener) {
      const handleChange = (): void => listener();
      document.addEventListener(FULLSCREEN_CHANGE_EVENT, handleChange);
      return () => document.removeEventListener(FULLSCREEN_CHANGE_EVENT, handleChange);
    },
  };
}

function callSynchronously(call: () => Promise<void>): Promise<void> {
  try {
    return Promise.resolve(call());
  } catch (error) {
    return Promise.reject(error);
  }
}
