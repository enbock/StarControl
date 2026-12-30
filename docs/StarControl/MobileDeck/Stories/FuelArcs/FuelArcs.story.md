# H2 and QT fuel arcs

## User Story

As a Star Citizen pilot, I want an H2 Fuel button and a QT Fuel button drawn as E-F arcs, so that I can see both fuel levels at a glance and notice when they run low.

#### Acceptance Criteria
- Given the H2 Fuel button is assigned and telemetry reports `vehicle.flight.instruments.hydrogen_fuel` (0.0 to 1.0), then the button shows the hydrogen fuel level as an E-F arc filled in proportion to the value and the percentage as a number.
- Given the QT Fuel button is assigned and telemetry reports `vehicle.flight.instruments.quantum_fuel`, then the button shows the quantum fuel level in the same E-F arc style and the percentage as a number.
- Given hydrogen fuel or quantum fuel is 25 % or less, then the arc uses the low colour (orange); given it is 10 % or less, then the arc uses the critical colour (red); above 25 % the arc uses the normal colour (cyan).
- Given telemetry reports no `quantum_fuel` (a vehicle without quantum fuel capacity), then the QT Fuel button shows `—`.
- Given telemetry has no vehicle data, then both fuel buttons show `—`.
- Given a fuel button is tapped, then no action is sent.
- Given the buttons are shown, then the H2 button carries the caption `H2 FUEL` and the QT button the caption `QT FUEL`.
