# Offline banner as a bottom band

## User Story

As a Star Citizen pilot, I want an offline tile to show the OFFLINE band along its bottom edge like the reference screenshot, so that the state reads the same way as on Stream Deck Mobile.

#### Acceptance Criteria
- Given a slot holds a button and the server has no connection to the game, when the state is shown, then the tile shows its caption at the top and a dark band spanning the tile width along the bottom edge with the word `OFFLINE` in blue-grey letters, instead of the previous large centred word.
- Given the tile is in the offline state, then it is dimmed, holds no plugin DOM and no button, and tapping it does nothing or sends nothing.
- Given the slot is an empty placeholder, then it shows no OFFLINE band and stays a placeholder.
- Given the server reconnects, then the band disappears and the button shows live values again without reloading the page.
- Given the offline tile is shown, then the band word meets the contrast threshold for its size and the dimmed caption keeps at least 4.5:1.
