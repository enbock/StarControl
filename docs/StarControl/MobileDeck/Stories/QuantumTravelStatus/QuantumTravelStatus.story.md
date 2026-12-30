# Quantum Travel status

## User Story

As a Star Citizen pilot, I want a Quantum Travel button that shows the ETA and the remaining distance while I am travelling, so that I can follow the jump at a glance.

#### Acceptance Criteria
- Given the button is assigned and telemetry reports `vehicle.quantum_travel.state` = TRAVELING, when `eta_seconds` and `remaining_distance_m` are set, then the button shows the ETA as minutes:seconds and the remaining distance in the game's distance units (for example `8.39 GM`).
- Given telemetry reports the quantum drive state OFF, IDLE, ALIGNING or COOLDOWN, then the button shows that state word.
- Given telemetry has no vehicle or no quantum drive, so the state is not reported, then the button shows `—`.
- Given the button is tapped, then no action is sent.
- Given the button is shown, then it carries the caption `QDRIVE`.
