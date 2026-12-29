import type Scheduler from '../../../Core/Time/Scheduler.js';
import type { CancelScheduled } from '../../../Core/Time/Scheduler.js';

export default class SystemScheduler implements Scheduler {
  schedule(delayMs: number, run: () => void): CancelScheduled {
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new Error(`Scheduled delay must be a finite non-negative number, got ${delayMs}.`);
    }
    const handle: ReturnType<typeof setTimeout> = setTimeout(run, delayMs);
    return () => {
      clearTimeout(handle);
    };
  }
}
