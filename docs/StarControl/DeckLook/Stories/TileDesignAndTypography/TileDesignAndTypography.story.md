# Tile design and typography from the StarDeck reference

## User Story

As a Star Citizen pilot, I want the tiles drawn in the StarDeck reference look, so that the deck feels like the real StarDeck plugin.

#### Acceptance Criteria
- Given a tile is shown, then it uses the StarDeck tile look: dark tile face with a thin accent ring that follows the state colour, a caption in spaced uppercase at the top and the value or art centred below.
- Given any text on the deck is rendered (captions, values, state words, the OFFLINE band, edit-mode labels, the picker), then it uses Saira Condensed, served from the server's own assets with no external font request; the font files are bundled under `dist/site/` and the licence text is shipped and listed in the assets notes.
- Given a tile shows a value, then digits use the large light-weight style of the reference sheet and captions use the smaller spaced uppercase style.
- Given a tile is in one of the states, then its accent ring matches the state colour of the reference look: normal cyan, low amber, critical red, active green, inactive slate, unavailable and placeholder muted.
- Given the placeholder, the edit-mode markings and the picker dialog are shown, then they follow the same look (typeface, radii, dark surfaces, accent colours).
- Given contrast and accessibility are measured, then the existing thresholds hold (text at least 4.5:1, large text and rings at least 3:1, a visible focus ring, unchanged roles and accessible names).
