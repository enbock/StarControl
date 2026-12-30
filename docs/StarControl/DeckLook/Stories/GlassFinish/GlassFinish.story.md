# Glass finish on tiles and picker

## User Story

As a Star Citizen pilot, I want every tile and the picker to have a frosted glass finish, so that the deck looks like polished glass over the contour background while all state colours and texts stay readable.

#### Acceptance Criteria
- Given any tile is shown — an assigned button, an empty placeholder, an offline tile or a tile in edit mode — then its surface has a frosted glass finish: a translucent dark fill through which the contour background is blurred, a thin light inner edge and a subtle sheen at the top; the state ring, the state colours and the content stay as built.
- Given the picker dialog is shown, then its surface and its option buttons use the same frosted glass finish.
- Given a browser without backdrop-filter support, then the tiles and the picker fall back to the previous opaque surfaces with the same layout and contrast.
- Given the glass tiles and picker are measured at 2700 × 1224 and 1080 × 490 CSS px, then the existing contrast thresholds hold (text at least 4.5:1, large text and rings at least 3:1) for every state, the offline band and the disabled picker options included, and a visible focus ring stays recognizable on the glass surface.
- Given the glass finish is applied, then tile geometry, gaps, scroll behaviour, hit areas and the tap behaviour stay unchanged.
