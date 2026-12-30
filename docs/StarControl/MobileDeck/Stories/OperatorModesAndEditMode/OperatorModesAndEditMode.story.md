# Operator mode buttons, edit mode and slot assignment

## User Story

As a Star Citizen pilot, I want one button per seat operator mode with the game's icon, and I want to tap the settings button and pick a button type for any slot from a list, so that I can activate any mode with a tap, see which mode is active and arrange the deck for my needs; the assignment is kept for every device.

#### Acceptance Criteria
- Given the button set is shown for assignment, then it contains one button for each seat operator mode: Flight, Combat, Turret, Missile, Scanning, Mining, Quantum Nav., Refuel and Salvage, each with the game's icon from the CIG icon assets and the mode name as caption (`QUANTUM NAV.` on the tile and `Quantum Nav.` in the picker for the seventh mode).
- Given the deck shows live state and I am in a seat, when telemetry reports `actor.state.operator_mode`, then the button of that mode is shown as active and every other operator mode button is shown as not active.
- Given the deck shows live state, when I tap an operator mode button, then it sends the command word of that mode (User Story 4), and the active highlight changes only when telemetry reports the new mode.
- Given telemetry reports no operator mode (for example on foot or not in a seat), then no operator mode button is highlighted and the buttons stay tappable; a refusal by the game is shown as in User Story 4.
- Given the deck page is shown, when I tap the settings button, then the deck enters edit mode: the deck visibly indicates edit mode, tapping a button sends no action, and every slot, with a button or empty, is tappable.
- Given I am in edit mode, when I tap a slot, then a list of all assignable button types opens: Quantum Travel, Gear, Decouple, Operator Mode (one entry per seat mode, with the game's icon and the mode name), H2 Fuel, QT Fuel and Empty (clears the slot).
- Given the list is open and I pick an entry, then it is assigned to the slot immediately, the list closes, and edit mode stays until I tap the settings button again.
- Given I tap the settings button again, then edit mode ends and the buttons are active again.
- Given I assign the same button type to several slots, then each of those slots shows that button.
- Given an assignment changes, then the server saves it; it survives a page reload, a phone reconnect and a server restart, and applies to every connected device; the `STARCONTROL_LAYOUT` seed is an initial layout only and never overwrites a saved assignment.
- Given the game connection is offline, when I use the settings button in edit mode, then I can assign buttons as usual (User Story 3).
