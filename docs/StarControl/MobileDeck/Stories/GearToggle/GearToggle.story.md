# Gear toggle

## User Story

As a Star Citizen pilot, I want a Gear button that shows the landing gear state art and toggles the gear, so that I can deploy or retract my landing gear with one tap and see its state.

#### Acceptance Criteria
- Given the button is assigned and telemetry reports `vehicle.flight.state.gear`, then the button shows the state art of that gear state: retracted, deploying, deployed or retracting.
- Given the deck shows live state, when I tap the Gear button, then it sends the gear command word (User Story 4), the game deploys or retracts the gear, and the state art changes only when telemetry reports the new state.
- Given telemetry has no gear state (for example no vehicle or a vehicle without gear), then the button shows the placeholder `—` dimmed and stays tappable; a tap is sent and a refusal by the game is shown as in User Story 4.
- Given the button is shown, then it carries the caption `GEAR`.
