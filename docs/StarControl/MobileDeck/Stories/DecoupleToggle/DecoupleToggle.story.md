# Decouple toggle

## User Story

As a Star Citizen pilot, I want a Decouple button that shows whether flight is coupled or decoupled and toggles it, so that I can switch the flight mode with one tap.

#### Acceptance Criteria
- Given the button is assigned and telemetry reports `vehicle.flight.settings.ifcs_coupled`, then the button shows the coupled state when `active` is true and the decoupled state when `active` is false, and the two states are clearly distinguishable.
- Given the deck shows live state, when I tap the Decouple button, then it sends the decouple command word (User Story 4), the game toggles the mode, and the shown state changes only when telemetry reports it.
- Given telemetry has no coupled setting (for example no vehicle), then the button shows the placeholder `—` dimmed and stays tappable; a tap is sent and a refusal by the game is shown as in User Story 4.
- Given the button is shown, then it carries the caption `DECOUPLE`.
