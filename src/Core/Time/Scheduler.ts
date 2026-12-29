export type CancelScheduled = () => void;

export default interface Scheduler {
  schedule(delayMs: number, run: () => void): CancelScheduled;
}
