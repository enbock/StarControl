# Landing request, docking request and unlock-all-ports buttons

## User Story

As a Star Citizen pilot, I want buttons for a landing request, a docking request and unlocking all ports (the unlock button turning green while the ports are locked), so that I can trigger those ship requests from the deck.

#### Acceptance Criteria
- Given the button set is shown for assignment, then it contains three more buttons: a landing request button (caption `LANDING`, title `Request Landing`, with the game's ATC request icon), a docking request button (caption `DOCKING`, title `Request Docking`, with the game's docking mode icon) and an unlock-all-ports button (caption `UNLOCK PORTS`, title `Unlock All Ports`, with the game's unlock icon), each assignable to a slot and kept like every other button on every device.
- Given a landing request, docking request or unlock-all-ports tile is shown, then the tile shows the game's icon centred in the tile content below the caption in the operator-glyph look and size (decorative, hidden from assistive technology), and the icon follows the existing active/neutral state colouring; the unlock-all-ports tile keeps its `ACTIVE`/`INACTIVE` state word.
- Given the deck shows live state, when I tap the landing request button, then it sends the game action of the request-landing input (`v_atc_request`); the docking request button sends the docking request input (`v_toggle_docking_request`); the unlock-all-ports button sends the unlock-all-ports input (`v_unlock_all_ports`).
- Given the game does not accept the action (unknown action, rate limited, filtered), then the existing action feedback shows it and the tile keeps its state.
- Given the vehicle telemetry reports the doors lock state as locked, then the unlock-all-ports tile is shown in the active (green) state and its accessible name says it is active; given it reports unlocked or the state is missing, the tile shows the inactive look and the inactive accessible name.
- Given the buttons are shown while the game is offline, then the three tiles keep showing their icon in grey like the other buttons with an image, the unlock-all-ports tile also shows the OFFLINE band, and tapping sends nothing.
- Given the buttons are measured, then the three captions fit on one line in the tile content at both viewports, the three icons fit the tile content at both viewports, and the buttons follow the existing look, contrast and accessible-state rules.
