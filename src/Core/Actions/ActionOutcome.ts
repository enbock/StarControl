export type GameActionRefusal = 'unknown-action' | 'not-available' | 'blocked' | 'rate-limited' | 'failed';

export type ActionRefusal = GameActionRefusal | 'unknown-command' | 'offline';

export type GameActionOutcome =
  | { readonly status: 'accepted' }
  | { readonly status: 'refused'; readonly reason: GameActionRefusal };

type ActionOutcome =
  | { readonly status: 'accepted' }
  | { readonly status: 'refused'; readonly reason: ActionRefusal };

export type { ActionOutcome as default };
