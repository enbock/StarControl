# Fullscreen button above the settings button

## User Story

As a Star Citizen pilot, I want a fullscreen button directly above the settings button, so that I can switch the deck into fullscreen mode and back with one tap.

#### Acceptance Criteria
- Given the deck page is loaded, then a fullscreen button sits directly above the settings button in the free right column, right-aligned with the gear and with the same round shape and touch target, without overlapping the settings button, the edit-mode indicator or the tile grid, at both the phone and the tablet viewport.
- Given the deck is not in fullscreen, when I tap the fullscreen button, then the page enters fullscreen mode (the deck fills the screen without browser chrome) and the button shows the exit state with an icon and an accessible name that states the action.
- Given the deck is in fullscreen, when I tap the fullscreen button, then fullscreen mode ends and the button shows the enter state again.
- Given fullscreen mode ends without the button (Escape key, back gesture, system), then the button shows the enter state again.
- Given the browser refuses the fullscreen request, then no error appears on the page and the button stays in the enter state.
- Given the browser does not offer the fullscreen API, then the button is not shown and the deck looks as before.
- Given the fullscreen button is shown, then it has a visible focus ring, an accessible name, a decorative icon hidden from assistive technology, and it works the same in normal mode and in edit mode.
