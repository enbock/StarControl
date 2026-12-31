# Display variants from the StarDeck reference sheet

## User Story

As a Star Citizen pilot, I want each tile's value presentation aligned with the StarDeck reference sheet, so that the deck reads like the plugin while keeping the agreed content.

#### Acceptance Criteria
- Given the Quantum Travel tile is shown, then its ETA and distance render about 20 % larger than before in the large digit style of the sheet's Quantum Drive key, with the state word below in the sheet's label style, and the values still fit inside the tile at both viewports without clipping or overflow.
- Given the fuel tiles are shown, then the E-F arc is drawn in the sheet's fuel-arc style: filled arc with the percentage in the centre and the `E` and `F` ends; thresholds, colours and `—` cases stay as agreed.
- Given the gear tile is shown, then the state art, its state colour and its ring follow the sheet's state-toggle look; the decouple tile shows its state word in the sheet's value style; the operator mode tiles show icon and state in the sheet's operator-mode look with the active highlight.
- Given a button shows no data, then the `—` and the muted look follow the sheet.
- Given an operator-mode, gear or fuel tile is shown, then its art — the operator glyph, the gear glyph with its up/down chevrons, the fuel dial with its `E`/`F` ends — is drawn about 15 % smaller than before and stays centred in the tile, so the art keeps a clear margin to the tile edges; the Quantum Travel and Decouple tiles have no art and are not changed by this rule, and captions, state words and rings keep their sizes (the Quantum Travel values grow as agreed in the first criterion).
- Given the tiles are measured at 2700 × 1224 and 1080 × 490 CSS px, then every caption, value, arc and art fits inside its tile without clipping or overflow.
