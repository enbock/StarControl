export const GAME_ACTION_REFUSALS = [
  'unknown-action',
  'not-available',
  'blocked',
  'rate-limited',
  'failed',
] as const;

export type GameActionRefusal = (typeof GAME_ACTION_REFUSALS)[number];

export const ACTION_REFUSALS = [...GAME_ACTION_REFUSALS, 'unknown-command', 'offline'] as const;

export type ActionRefusal = (typeof ACTION_REFUSALS)[number];

export type GameActionOutcome =
  | { readonly status: 'accepted' }
  | { readonly status: 'refused'; readonly reason: GameActionRefusal };

type ActionOutcome =
  | { readonly status: 'accepted' }
  | { readonly status: 'refused'; readonly reason: ActionRefusal };

export const FAILED_ACTION_OUTCOME: ActionOutcome = Object.freeze({
  status: 'refused',
  reason: 'failed',
});

export type { ActionOutcome as default };
