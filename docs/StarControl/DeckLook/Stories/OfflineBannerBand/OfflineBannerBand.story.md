# Offline banner as a bottom band

## User Story

As a Star Citizen pilot, I want an offline tile to show the OFFLINE band along its bottom edge like the reference screenshot, so that the state reads the same way as on Stream Deck Mobile.

#### Acceptance Criteria
- Given a slot holds a button and the server has no connection to the game, when the state is shown, then the tile shows its caption at the top and a dark band spanning the tile width along the bottom edge with a thin light-blue line along its top edge and the word `OFFLINE` in blue-grey letters, instead of the previous large centred word.
- Given the tile is in the offline state, then it is dimmed, holds no plugin DOM and no button, and tapping it does nothing or sends nothing.
- Given the slot is an empty placeholder, then it shows no OFFLINE band and stays a placeholder.
- Given a slot holds a button that has an image — an operator mode glyph, the gear glyph or a fuel arc — and the game is offline, when the tile is shown, then the tile still shows that image in grey between the caption and the OFFLINE band: operator mode buttons show their mode glyph, the gear button the gear-up glyph, and the fuel buttons a static grey arc with the dial and no value.
- Given the offline image is shown, then it sits centred between the caption and the band at the same reduced art size as the live art, meets the non-text contrast threshold (at least 3:1 against the tile) and keeps the existing geometry; buttons without an image show only caption and band as before.
- Given the server reconnects, then the band disappears, the grey image gives way to the live button and the button shows live values again without reloading the page.
- Given the offline tile is shown, then the band word meets the contrast threshold for its size and the dimmed caption keeps at least 4.5:1.
