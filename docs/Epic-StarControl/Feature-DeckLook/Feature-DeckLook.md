# DeckLook

## Overview
DeckLook restyles the MobileDeck deck page: the grid arrangement and tile dimensions follow the Stream Deck Mobile reference screenshot, while the tiles, typography, colours and value presentations follow the StarDeck reference sheet. It changes only how the deck looks — buttons, actions, edit mode and persistence stay as built.

## User Story 1: Grid arrangement and tile dimensions like the mobile reference

As a Star Citizen pilot, I want the 5 × 3 grid arranged and sized like the Stream Deck Mobile reference screenshot, so that the deck has the same generous portrait tiles and calm frame on my phone instead of edge-to-edge keys.

#### Acceptance Criteria
- Given the deck page is loaded in landscape (Fairphone 6), when the page is shown, then the 5 × 3 grid forms one block of fifteen equally sized portrait tiles (slightly taller than wide) with equal gaps between the columns and rows, mirroring the reference screenshot.
- Given the page is shown, then the grid block sits in the left/centre area with a clear left margin, top margin and bottom margin, and a free column remains on the right.
- Given the page is shown, then the background is a dark surface carrying the subtle contour-line pattern of the reference screenshot, and the tiles are darker than the background with visibly rounded corners.
- Given the page is shown, then the settings gear button sits bottom right in the free right column like in the reference screenshot, at least 44 × 44 CSS px, and does not overlap the grid.
- Given the page is shown, then there is no page pill or page indicator and no lock badges on the tiles.
- Given the viewports 2700 × 1224 and 1080 × 490 CSS px, then the same proportions hold at both, every tile and the settings button lie fully inside the viewport and no horizontal or vertical scrollbar appears.

## User Story 2: Tile design and typography from the StarDeck reference

As a Star Citizen pilot, I want the tiles drawn in the StarDeck reference look, so that the deck feels like the real StarDeck plugin.

#### Acceptance Criteria
- Given a tile is shown, then it uses the StarDeck tile look: dark tile face with a thin accent ring that follows the state colour, a caption in spaced uppercase at the top and the value or art centred below.
- Given any text on the deck is rendered (captions, values, state words, the OFFLINE band, edit-mode labels, the picker), then it uses Saira Condensed, served from the server's own assets with no external font request; the font files are bundled under `dist/site/` and the licence text is shipped and listed in the assets notes.
- Given a tile shows a value, then digits use the large light-weight style of the reference sheet and captions use the smaller spaced uppercase style.
- Given a tile is in one of the states, then its accent ring matches the state colour of the reference look: normal cyan, low amber, critical red, active green, inactive slate, unavailable and placeholder muted.
- Given the placeholder, the edit-mode markings and the picker dialog are shown, then they follow the same look (typeface, radii, dark surfaces, accent colours).
- Given contrast and accessibility are measured, then the existing thresholds hold (text at least 4.5:1, large text and rings at least 3:1, a visible focus ring, unchanged roles and accessible names).

## User Story 3: Offline banner as a bottom band

As a Star Citizen pilot, I want an offline tile to show the OFFLINE band along its bottom edge like the reference screenshot, so that the state reads the same way as on Stream Deck Mobile.

#### Acceptance Criteria
- Given a slot holds a button and the server has no connection to the game, when the state is shown, then the tile shows its caption at the top and a dark band spanning the tile width along the bottom edge with the word `OFFLINE` in blue-grey letters, instead of the previous large centred word.
- Given the tile is in the offline state, then it is dimmed, holds no plugin DOM and no button, and tapping it does nothing or sends nothing.
- Given the slot is an empty placeholder, then it shows no OFFLINE band and stays a placeholder.
- Given the server reconnects, then the band disappears and the button shows live values again without reloading the page.
- Given the offline tile is shown, then the band word meets the contrast threshold for its size and the dimmed caption keeps at least 4.5:1.

## User Story 4: Display variants from the StarDeck reference sheet

As a Star Citizen pilot, I want each tile's value presentation aligned with the StarDeck reference sheet, so that the deck reads like the plugin while keeping the agreed content.

#### Acceptance Criteria
- Given the Quantum Travel tile is shown, then its ETA and distance render in the large digit style of the sheet's Quantum Drive key, with the state word below in the sheet's label style.
- Given the fuel tiles are shown, then the E-F arc is drawn in the sheet's fuel-arc style: filled arc with the percentage in the centre and the `E` and `F` ends; thresholds, colours and `—` cases stay as agreed.
- Given the gear tile is shown, then the state art, its state colour and its ring follow the sheet's state-toggle look; the decouple tile shows its state word in the sheet's value style; the operator mode tiles show icon and state in the sheet's operator-mode look with the active highlight.
- Given a button shows no data, then the `—` and the muted look follow the sheet.
- Given the tiles are measured at 2700 × 1224 and 1080 × 490 CSS px, then every caption, value, arc and art fits inside its tile without clipping or overflow.

## Superseded criteria
This feature replaces the earlier appearance criteria where they conflict: the deck page no longer fills the viewport edge to edge with the grid (User Story 1 of MobileDeck), the settings button no longer sits flush in the bottom-right corner, the offline slot shows the OFFLINE band instead of the large centred word (User Stories 3, 6, 7 and 9 of MobileDeck), and the deck typography changes to Saira Condensed.

## Out of Scope
- No page pill or page indicator, no lock badges, no STALE state, no dials or touch strip, no portrait orientation.
- No new buttons, actions or behaviour changes: telemetry mapping, command words, edit mode, persistence, picker behaviour and the connection configuration stay as built; only their look changes.
- No per-user styling customisation (colours, fonts, backgrounds).
- No sounds, haptics or new motion beyond the existing state changes.
- No external font or asset requests; everything is served from the server's own site bundle.

## References
- `reference/StardeckKeysAndDials.webp` — the StarDeck reference sheet (keys and dials) for User Stories 2 and 4, with the crops `reference/crop-*.png` (flight instruments, gauges, state toggles, operator mode, quantum drive, ship status / E-F arcs).
- The mobile reference screenshot (Stream Deck Mobile, landscape: 5 × 3 portrait tiles on a contour-line background, page pill on the right, lock badges on some tiles, bottom band labels `OFFLINE` / `STALE`, settings gear bottom right) is the user's attachment and is not stored in the repository; the page pill, the lock badges and the `STALE` state are explicitly out of scope, the `OFFLINE` bottom band is User Story 3.
