# Actions from a tap

## User Story

As a Star Citizen pilot, I want my taps to send the matching game action directly to the game, so that I can control my ship without setting up key bindings.

#### Acceptance Criteria
- Given the deck shows live state and I tap a button that has an action, when edit mode is off, then the button sends its command word to the server's Action endpoint.
- Given the Action endpoint receives a command word, then the server maps the command word to the game action name and calls TriggerGameAction once for that tap.
- Given the game answers the action with a refusal such as unknown action, action not available in the current situation (for example on foot), action blocked by the game or rate limit, then the button shows a short warning sign.
- Given the game accepts the action, then the button does not change its own state; it shows only the state that telemetry reports afterwards.
- Given the deck is in edit mode or offline, when I tap a button, then no action is sent.
- Given I tap a button that is display only, then no action is sent.
- Given no button is tapped, then the server never triggers a game action on its own, on a timer or because of a telemetry change.
