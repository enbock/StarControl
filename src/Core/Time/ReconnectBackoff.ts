export default class ReconnectBackoff {
  private readonly initialDelayMs: number;
  private readonly maximumDelayMs: number;

  constructor(initialDelayMs: number, maximumDelayMs: number) {
    assertMinimumDelay(initialDelayMs, 'initialDelayMs');
    assertMinimumDelay(maximumDelayMs, 'maximumDelayMs');
    if (initialDelayMs > maximumDelayMs) {
      throw new Error(
        `initialDelayMs (${initialDelayMs}) must not exceed maximumDelayMs (${maximumDelayMs}).`,
      );
    }
    this.initialDelayMs = initialDelayMs;
    this.maximumDelayMs = maximumDelayMs;
  }

  delayFor(attempt: number): number {
    if (!Number.isInteger(attempt) || attempt < 0) {
      throw new Error(`Reconnect attempt must be a non-negative integer, got ${attempt}.`);
    }
    return Math.min(this.maximumDelayMs, this.initialDelayMs * 2 ** attempt);
  }
}

function assertMinimumDelay(value: number, name: string): void {
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be an integer of at least 1, got ${value}.`);
  }
}
