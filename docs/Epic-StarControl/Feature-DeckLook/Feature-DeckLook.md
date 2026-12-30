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

## Technical Design

### Scope and how the feature is sliced

DeckLook is a presentation-only pass over the finished MobileDeck deck: no Core, telemetry, action-vocabulary, layout-document, picker-behaviour, edit-mode-behaviour, endpoint, config or server change, no new button type, no new test server. Everything is in `src/Application/Deck/View/` (`deck.css`, new font and contour assets; `index.html` stays unchanged), its static copy rules, `FileWebAssets`' content-type map and the Playwright support and specs. Functions keep working exactly as delivered (Tasks 1-56). Where DeckLook's look contradicts an earlier appearance criterion, DeckLook supersedes it (see `Superseded criteria`): the edge-to-edge grid and the bottom settings row (MobileDeck Story 1 design), the large centred `OFFLINE` word (MobileDeck Stories 3, 6, 7 and 9), the previous typography and the old page/tile surface colours.

Delivered: Saira Condensed Light (300) and Bold (700) with `OFL.txt` under `View/Fonts/`, copied to `dist/site/fonts/`; an own contour background `View/Assets/contour.svg`, copied to `dist/site/assets/`; the new layout, surface, radius, ring and typography tokens in `deck.css`; the page two-column grid with the free right column and the settings button bottom-right; the restyled OFFLINE bottom band; the per-tile display variants (QDRIVE lines, decouple word, gear/operator/fuel with the new tokens, muted `—`); the support helpers extended (`awaitFontsReady`, the band-aware `readOfflineBanner`, harness font and asset routes); the new `deck-look-*` specs and the updates of the specs that pinned the old look.

Not in this feature: any functional change (new buttons, commands, edit-mode or picker behaviour, persistence, connection config), page pill, lock badges, STALE, dials or touch strip, portrait orientation, per-user styling, sounds, haptics or new motion, any external font or asset request.

### Reference proportions and the measurements

The StarDeck sheet (`reference/StardeckKeysAndDials.webp`, 1920 x 5798) was measured (E-F arc tile and neighbours); the mobile reference screenshot is the user's attachment and not in the repository, so the grid proportions come from its described composition (a 5 x 3 block of portrait tiles in the left/centre area, equal gaps, a free right column, the settings gear bottom-right) and the uniform-scaling rule. The exact ratios are tokens, tuned only against the fit and geometry specs.

| Measured on the StarDeck sheet | Sheet value | DeckLook value |
| --- | --- | --- |
| tile | 125 x 126 px (square) | 8:7 portrait (height = width x 8/7), from the mobile reference's "slightly taller than wide" |
| ring | ~3 px = 2.4 % of tile width | `--tile-ring-width: max(2px, 0.55vmin)` (2.70 px at 1080 x 490, 6.73 px at 2700 x 1224 = 2.3 % of the 118.9 / 297.0 px tile) |
| corner radius | ~14 px = 11 % of tile width | `--tile-radius: max(8px, 2.6vmin)` (12.74 / 31.82 px = 10.7 %) |
| value digit cap height | ~20 px = 16 % of tile height | `--value-size: clamp(1rem, 3.6vmin, 3.2rem)` (17.64 / 44.06 px; cap height ~ 12.2 / 30.5 px = 9 % of the tile height - below the sheet's 16 % because the deck tile also carries the caption and the 9-letter `DECOUPLED` must fit at 1080 x 490) |
| frame and face | #0f1016 frame, #030001 tile | `--deck-bg: #1a232d` with contour lines `#26313d`; `--slot-bg: #0e141b` (tile darker than the page, on the contour background of the mobile reference) |

Layout tokens: 1vmin is the viewport height at both viewports (W/H = 2.206 at 2700 x 1224 and 2.204 at 1080 x 490), so a vmin-based layout has the same proportions at both.

| Token | CSS | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- | --- |
| tile gap (one value for all six gaps) | `3.6vmin` | 17.64 px | 44.06 px |
| block margin (top and bottom) | `4.8vmin` | 23.52 px | 58.75 px |
| left margin | `8vmin` | 39.20 px | 97.92 px |
| tile height | `calc((100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 2 * var(--deck-block-margin) - 2 * var(--tile-gap)) / 3)` = 27.733vmin | 135.89 px | 339.46 px |
| tile width | `calc(var(--tile-height) / 8 * 7)` = 24.267vmin | 118.91 px | 297.02 px |
| grid block | 5 tiles + 4 gaps x 3 tiles + 2 gaps = 135.73 x 90.4vmin | at (39.20, 23.52), 665.09 x 442.96 px | at (97.92, 58.75), 1661.38 x 1106.50 px |
| grid bottom edge | viewport height - block margin | 466.48 px | 1165.25 px |
| free right column | viewport width - grid right edge | 375.71 px (34.8 % W) | 940.70 px (34.8 % W) |
| settings button | `clamp(44px, 8vmin, 96px)` (also `min-*: 44px`) | 44 px at x 1012.48..1056.48, y 422.48..466.48 | 96 px at x 2545.25..2641.25, y 1069.25..1165.25 |

The free right column is about a third of the width by construction: five portrait tiles in three rows are height-bound on a 2.2:1 landscape viewport, and the remainder is the column the mobile reference keeps free for its page controls and the gear (our page pill is out of scope, so only the gear sits there). On a 16:9 viewport the same tokens give the same tile sizes in vmin and a wider right column; nothing is hardcoded to the two test viewports.

### Layout: page grid, the free right column and the settings button

- `deck-page` becomes a two-column grid `auto minmax(0, 1fr)` over `100dvw x 100dvh` (safe-area padding, `overflow: hidden` and the contour background on the page). Its children stay `deck-grid` and `deck-settings-button` in that order - the page-children assertions of `story-1-acceptance.spec.ts` and `deck-layout.spec.ts` stay untouched - and no DOM element is added.
- `deck-grid` keeps five columns and three rows but with explicit tracks `repeat(5, var(--tile-width))` / `repeat(3, var(--tile-height))`, the one `var(--tile-gap)` gap, `align-self: start; justify-self: start;`, `margin-block: var(--deck-block-margin)` and `margin-inline-start: var(--deck-left-margin)`. Slots stay the grid cells, so they keep equal widths and heights, five distinct x and three distinct y. Sub-pixel rounding of `90.4vmin + 2 x 4.8vmin` can land a hundredth of a pixel over the viewport; `overflow: hidden` on `deck-page` and the existing `scrollWidth <= innerWidth` / `scrollHeight <= innerHeight` assertions cover it.
- `deck-settings-button` moves to column 2: `align-self: end; justify-self: stretch; display: flex; justify-content: flex-end; align-items: center; gap: clamp(6px, 1.6vmin, 20px); padding: 0 var(--deck-block-margin) var(--deck-block-margin) 0`. The gear button gets `inline-size`/`block-size: var(--settings-size)` and the SVG icon scales to 52 % of the button (~23 px at 44 px, ~50 px at 96 px). The edit-mode indicator keeps `min-block-size: 1em` (reserved height in normal mode) and drops `margin-inline-end: auto`, so it sits directly left of the gear and the gear stays at the right edge; toggling edit mode moves nothing. The active edit-mode settings look (caution background, dark icon) stays.
- Settings centre: (1034.48, 444.48) = (0.958 W, 0.907 H) at 1080 x 490 and (2593.25, 1117.25) = (0.960 W, 0.913 H) at 2700 x 1224 - above `SETTINGS_MIN_CENTRE_X_RATIO` 0.75 and `SETTINGS_MIN_CENTRE_Y_RATIO` 0.85, inside the free column (no overlap with any slot), bottom edge flush with the grid bottom, and the 4 px focus-outline reach stays inside the viewport (right/bottom margins 23.52 / 58.75 px).

### Palette, surfaces, contour and rings

- New tokens: `--deck-bg: #1a232d` (page), `--page-contour: #26313d` (contour lines), `--slot-bg: #0e141b` (tile face, darker than the page), `--tile-radius: max(8px, 2.6vmin)`, `--tile-ring-width: max(2px, 0.55vmin)`, `--placeholder-ring-color: var(--slot-edge)` (`#2c3947`). Unchanged: `--slot-edge: #2c3947`, `--slot-empty-opacity: 0.4`, `--slot-offline-opacity: 0.55`, `--offline-color: #dfe7ef`, `--button-accent: #4db8ff`, `--button-value-color: #e8eef5`, `--button-caption-color: #9fb0c2`, `--button-muted-color: #7d8b99`, `--state-nominal-color: #00e6b0`, `--state-caution-color: #fac848`, `--state-caution-deep-color: #e88c28`, `--state-critical-color: #ff5a52`, `--state-idle-color: #9fb0c2`, the gear/decouple/operator/fuel state tokens, `--focus-color: #4db8ff`, the action-warning colours.
- Contrast on the new tile `#0e141b`: value `#e8eef5` 15.85:1, caption `#9fb0c2` 8.34:1, muted `#7d8b99` 5.31:1, cyan `#4db8ff` 8.48:1, green `#00e6b0` 11.41:1, amber `#fac848` 11.83:1, orange `#e88c28` 7.24:1, red `#ff5a52` 6.03:1, edge `#2c3947` 1.57:1 (muted placeholder/unavailable ring, as before). Gear `#c7d3e0` on the page `#1a232d` 10.45:1 (on a contour line 8.47:1). Every text and state colour keeps its threshold; the ratios only improve because the tile is darker.
- **Ring**: the accent ring moves onto the same token as the ring width: the face rule becomes `box-shadow: inset 0 0 0 var(--tile-ring-width) var(--button-accent)` (`deck-button > button, button-face`), and the placeholder/offline slot keeps `box-shadow: inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color)` (empty slots; the offline tile draws its ring on the banner overlay, see below). The per-state rules (`retracted/deploying/deployed/retracting`, `coupled/decoupled`, `active/inactive`, fuel `normal/low/critical`, `unavailable`) and the default cyan are unchanged, so the ring keeps following the state colour: normal cyan, low the agreed orange `#e88c28` (see the wording note under Display variants), critical red `#ff5a52`, active green `#00e6b0`, inactive slate `#9fb0c2`, unavailable and placeholder `#2c3947`.
- **Tile radius**: `deck-slot`, `deck-button`, the face root, the offline banner and its band all use `--tile-radius` via `border-radius: inherit` chains (no `overflow: hidden` on the slot; the refusal badge and focus outlines stay unclipped).
- **Focus ring offset**: a fixed `outline-offset: -6px` would sit on the wider ring at 2700 x 1224 (6.73 px) and make the cyan focus outline vanish on cyan tiles. Both inside focus rules become `outline-offset: calc(-1 * var(--tile-ring-width) - 4px)` (`deck-button > button:focus-visible` and `deck-slot > button[data-slot-edit]:focus-visible`): -6.70 px at 1080 x 490 and -10.73 px at 2700 x 1224, leaving a crisp 4 px gap between the ring and the 2 px outline. The Settings button keeps the outside 2 px focus ring (`outline-offset: 2px`).
- **Contour background**: an own SVG `View/Assets/contour.svg` (1920 x 1080 viewBox, ~10 smooth closed contour loops, `stroke="#26313d"`, fill none, a few KB, no external references or text) copied by `CopyPlugin` (`context: Assets, from: '*.svg', to: 'assets/[name][ext]'`). `deck-page { background: var(--deck-bg) url("/assets/contour.svg") center / cover no-repeat; }` and `html, body { background: var(--deck-bg); }`. `FileWebAssets` already serves `.svg` as `image/svg+xml`. A CSS background adds no DOM element, so the Story 1 AC 4 imagery walk still finds exactly the settings SVG. README `## Assets` notes the contour as own work.

### Typography: Saira Condensed, bundling and licence

- **Assets** (`View/Fonts/`, byte-identical copies from `google/fonts` at commit `c8e951a191efc1ccf692e3abf74de1bc8a187132`, raw URLs under `ofl/sairacondensed/`):
  - `SairaCondensed-Light.ttf` (weight 300, 95 044 B, git blob `dccc71121cc2415033017c4b6df5934d0b10fcba`)
  - `SairaCondensed-Bold.ttf` (weight 700, 96 428 B, git blob `af3f6e4d144731a94fa0a34d4ed2e3a52d2e9b75`)
  - `OFL.txt` (4 403 B, git blob `c8129c7dd7ee999c6c30a1e2688c1b316e771444`; "Copyright 2016 The Saira Project Authors (omnibus.type@gmail.com), with reserved font name Saira", SIL Open Font License 1.1)
  - `.gitattributes`: `src/Application/Deck/View/Fonts/*.ttf -text` (binary-safe, no CRLF conversion).
  - `CopyPlugin`: `*.ttf` to `fonts/[name][ext]` and `OFL.txt` to `fonts/OFL.txt`; `FileWebAssets` `CONTENT_TYPES` gains `.ttf -> font/ttf` and `.txt -> text/plain; charset=utf-8` (with rows in `FileWebAssets.test.ts`); README `## Assets` records the font, the upstream commit, the OFL and that `/fonts/OFL.txt` ships with it.
  - The TTFs stay unmodified and unconverted (no woff2 build step; ~190 KB on a LAN). The licence requires the copyright notice and the OFL text to travel with the font; `OFL.txt` does.
- **`@font-face`** in `deck.css`: `font-family: "Saira Condensed"`, `font-weight: 300` and `700`, `font-display: swap`, `src: url("/fonts/SairaCondensed-Light.ttf") format("truetype")` (and Bold). `html, body { font-family: "Saira Condensed", "Arial Narrow", sans-serif; }`; the face roots already set `font: inherit`, the picker dialog inherits from `body`, and all text elements keep their explicit weights: values 300 (`button-face-value`, `fuel-value`), captions, labels, band word, edit-mode indicator, picker heading/options/error, refusal badge 700.
- **Tokens**: `--font-value-weight: 300; --font-label-weight: 700; --caption-size: clamp(0.55rem, 1.2vmin, 1rem)` (8.8 / 14.69 px); `--value-size: clamp(1rem, 3.6vmin, 3.2rem)` (17.64 / 44.06 px); `--label-size: clamp(0.62rem, 1.5vmin, 1.15rem)` (9.92 / 18.36 px); `--value-secondary-size: clamp(0.85rem, 2.4vmin, 2rem)` (13.6 / 29.38 px); `--face-padding: clamp(0.35rem, 1.4vmin, 0.9rem)` (6.86 / 14.4 px). Fuel keeps its own `fuel-value` and `fuel-end` clamps (`clamp(0.95rem, 3vmin, 1.6rem)` = 15.2 / 25.6 px; `clamp(0.62rem, 1.6vmin, 0.9rem)` = 9.92 / 14.4 px) and takes the Light weight for the value.
- Font size budgets at 1080 x 490 (content 105.2 x ~112 px): `QUANTUM NAVIGATION` at 8.8 px Bold with 0.08em tracking ~87 px; `DECOUPLED` at 17.64 px Light ~71 px; `100%` in a ~105 px dial at 15.2 px ~33 px. The existing fit specs (caption one line inside the face, value/art inside the content box, content without overflow) are the proof; the clamps move if the measured Saira metrics say so, nothing else.
- **Waiting for the font**: `awaitFontsReady(page)` in `support/deckPage.ts` (evaluates `document.fonts.load('300 16px "Saira Condensed"')`, `...('700 16px ...')`, then `document.fonts.ready`) is called by `openDeckAt` (so every real-page spec measures after the font is loaded) and inside `openDeckViewHarness` (after `page.goto`). The harness registers a `**/fonts/*` route serving `dist/site/fonts/<name>` (recorded in the session's `servedFonts`) before `goto`, next to the existing icon route, and an `**/assets/*.svg` route for the contour background.

### Offline bottom band

- **DOM unchanged** (`DeckSlotView.showOfflineBanner`): `<deck-offline-banner><button-face-caption>CAPTION</button-face-caption> <button-face-value>OFFLINE</button-face-value></deck-offline-banner>`, so `toHaveText('CAPTION OFFLINE')`, the caption/word reads, the no-button/no-plugin-DOM and inert assertions and the edit-mode overlay keep working. `deck-offline-banner` gets `position: relative; border-radius: inherit;`.
- **Look**: the caption sits at the top-left with `--face-padding` in `--offline-color` `#dfe7ef` on the tile; the word is a full-width band at the bottom edge: `position: absolute; inset-inline: 0; inset-block-end: 0; padding-block: clamp(0.25rem, 0.7vmin, 0.6rem)` (4 / 8.6 px), `padding-inline: var(--face-padding)`, `background: var(--offline-band-bg)` (`#070b10`), `color: var(--offline-band-color)` (`#d5e0ea`, pale blue-grey), `font-size: var(--label-size)` (9.92 / 18.36 px), `font-weight: 700`, `letter-spacing: 0.08em`, `line-height: 1`, centred, `white-space: nowrap`, `border-end-start-radius: inherit; border-end-end-radius: inherit`. Band height ~18.5 px of a 135.9 px tile at 1080 x 490 (13.6 %) and ~35.5 px of 339.5 px at 2700 x 1224 (10.5 %).
- **Ring over the band**: the band's opaque background would paint over the slot's inset ring along the bottom edge. The slot draws no ring in the offline state; the banner draws it as an overlay `deck-offline-banner::after { content: ''; position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 0 var(--tile-ring-width) var(--placeholder-ring-color); pointer-events: none; }` (painted above the band; `deck-slot::after` stays free for the edit-mode dashed ring). Empty slots keep the slot ring and show no banner.
- **Contrast** (slot opacity 0.55 over the page `#1a232d`; with the existing `contrastOnTile` helper, whose surface is the word's own band background: band word 4.85:1, caption 5.03:1; exact group compositing: 5.25:1 and 5.29:1). At 1224 the word is 18.36 px Bold, just below the 18.66 px large-text threshold; the word colour clears 4.5:1 at both sizes, so the size-dependent rule (3:1 only when measured `font-size >= 18.66 px` and `font-weight >= 700`, otherwise 4.5:1) passes at both viewports. In edit mode the slot is `opacity: 1` and only the banner is 0.55 over the opaque tile: band word 5.06:1, caption 5.16:1. `--slot-offline-opacity`, the edit-mode opacity rules and the `--offline-color` caption stay.

### Display variants (Story 4)

Content rules stay exactly as delivered (Story 5-9 display modules and their keys untouched); only CSS changes.
- **QDRIVE** (`<button-face>`, states `off`/`idle`/`aligning`/`traveling`/`cooldown`/`unavailable`): traveling keeps its two value lines - the ETA (`button-face-value:nth-of-type(1)`) in the large Light digit style (`--value-size`), the distance (`:nth-of-type(2)`) in `--value-secondary-size` (`13.6 / 29.4 px`); the four non-traveling state words (`off`, `idle`, `aligning`, `cooldown`) render in the sheet's label style - `font-size: var(--label-size)`, `font-weight: 700`, `letter-spacing: 0.08em`, colour `var(--button-accent)` (cyan), centred under the caption; `unavailable` keeps the muted `—` in the value style. No `TRAVELING` word is added while traveling (see the reading note below).
- **Fuel**: the E-F arc structure (conic-gradient ring, centre percentage, `E`/`F` ends) and the Story 9 thresholds/colours are unchanged; the percentage takes the Light weight, the dial square, the ring and the tokens follow the new geometry, the track stays `--slot-edge`, the `E`/`F` labels stay Bold caption colour.
- **Gear**: unchanged DOM and state art (mask glyph, chevron, `NO DATA` placeholder); the ring (state colour, new width), radius, padding, caption/value tokens and the darkened tile apply through the shared rules.
- **Decouple**: the word `COUPLED` / `DECOUPLED` is the face value in the value style (Light, `--value-size`, state colour, as the `button-face-value` colour rules already do); `—`/muted for `unavailable`.
- **Operator mode**: unchanged DOM (caption, glyph mask, active bar); ring/glyph/marker colours unchanged (active green, inactive slate); caption and glyph follow the shared tokens at the narrower tile (glyph square = the content box's smaller side, ~105 px at 1080 x 490).
- **`—`**: the muted value (`--button-muted-color` on `unavailable`) in the value style (Light, large) on every tile that can show it.
- **Reading note 1**: Story 4 says "ETA and distance in the large digit style, with the state word below in the label style". Our QDRIVE traveling content has no state word (Story 5's agreed content: eta + distance), and adding a `TRAVELING` word would change the display content and the demo-cycle pins; the four non-traveling state words are the ones rendered in the label style. If the product wants the sheet's `TRAVELING` label beneath the digits, that is a content change in `quantumTravelDisplay` and a Story 5 amendment.
- **Reading note 2**: Story 2 lists "low amber" while MobileDeck Story 9 fixed the fuel low colour at `#e88c28` (orange, `--state-caution-deep-color`) and Story 4 says the thresholds and colours stay as agreed. DeckLook keeps `#e88c28`; the palette's amber `#fac848` stays the caution colour (gear deploying, decouple decoupled). Switching low to `#fac848` is one alias change if the user asks for it.

### Placeholder, edit mode and the picker

- **Placeholder**: an empty slot stays the styled `deck-slot` (`data-state="empty"`, `--slot-bg`, `--tile-ring-width` muted ring in `--slot-edge`, `opacity: 0.4`, no children, no band). Edit mode raises empty/offline slots to `opacity: 1` as before.
- **Edit mode**: the dashed caution ring on `deck-slot::after` keeps `border-radius: inherit` (new radius) and 2 px; the overlay edit button covers the slot (`--tile-ring-width` offsets apply to its focus outline); the indicator text is Saira Bold caution in the settings column; the picker surfaces follow the look: the dialog keeps its `min(92vw, 70rem)` width and `90dvh` cap with `border-radius: var(--tile-radius)`, `background: var(--slot-bg)`; option buttons keep their layout and `--deck-bg` (now the page colour, lighter than the dialog), `font-weight: 700`, and inherit Saira through `button { font: inherit }`; heading and error text stay Bold; the icons/empty option/focus offsets are unchanged. No picker, edit-mode or selection behaviour changes.

### Accessibility and contrast

- Roles, accessible names, labels, the edit-mode/aria-pressed model and the keyboard order are unchanged. `document.fonts` carries both weights loaded after `awaitFontsReady`; computed `font-family` on tiles, labels, picker and indicator starts with `Saira Condensed`; the page makes no request to another origin (fonts, contour and icons come from the site origin).
- Text contrast (>= 4.5:1): value 15.85:1, caption 8.34:1, muted 5.31:1, QDRIVE state word cyan 8.48:1, decouple words green 11.41:1 / amber 11.83:1, fuel low 7.24:1, fuel critical 6.03:1, band word 4.85:1 (helper) at both sizes, dimmed caption 5.03:1. Non-text (>= 3:1 for state rings and the focus outline): all state ring colours 6.03:1 or higher on the tile, the settings gear 10.45:1 on the page; the placeholder/unavailable ring stays `--slot-edge` (muted, decorative) as before. Focus rings: 2 px cyan outline, 4 px clear of the inner ring edge, the Settings outline outside the button and inside the viewport.

### Test strategy: new specs and the existing specs that change

- **Support** (`test/functional/support/`): `awaitFontsReady(page)` in `deckPage.ts`, called by `openDeckAt`/`openDeck`; in `deckViewPage.ts` the harness font route (`**/fonts/*` -> `dist/site/fonts/<name>`, `servedFonts` on the session) and asset route (`**/assets/*.svg` -> `dist/site/assets/<name>`, `servedAssets`), registered before `goto`, and `awaitFontsReady` after `goto`; `readOfflineBanner` extended to return the word's box and computed background colour, the band and caption boxes, the slot box, the banner opacity; a `wordMinimumContrast(fontSizePx, fontWeight)` helper (3:1 at >= 18.66 px and >= 700, else 4.5:1); a `readTypography(locator)`-style helper (font family, weight, size, letter-spacing, colour) for the look specs.
- **New specs**: `deck-look-fonts.spec.ts` (font files 200 `font/ttf` and `OFL.txt` 200 `text/plain`, both faces loaded with `status === 'loaded'`, a canvas/ElementHandle width probe differing from the fallback family, no request outside the origin, `servedFonts` in the harness); `deck-look-tile.spec.ts` (warmth: tile darker than page, tokens, ring colours per state, caption/value weights and sizes, letter spacing, focus offset = ring + 4 px, placeholder/edit-mode/picker surfaces and family, contrast checkpoints at both viewports); `deck-look-layout.spec.ts` (Story 1 at both viewports: 8:7 tiles equal in size, all six gaps equal, margins, free right column, settings >= 44 px inside the column, bottom-right, no overlap, background contour request 200 and `background-image` URL, no page pill/lock badges, no scrollbars, two-viewport proportion comparison via `page.setViewportSize` in one test); `deck-look-offline.spec.ts` (band geometry, caption above, single-line word inside the band, contrast in normal and edit mode, no band on placeholders, reconnect/reload, inert/no DOM on harness and 8436); `deck-look-variants.spec.ts` (QDRIVE word/digits/distance styles, decouple value style, fuel value weight/fit, gear/operator ring and type, muted `—`, fit at both viewports); `deck-look-acceptance.spec.ts` (the four stories' ACs, AC-named, at both viewports on the real pages 8429/8435/8436 and the harness, tying the checks together).
- **Existing specs that change**:
  - `deck-layout.spec.ts` `'fills the viewport without scrolling and keeps every slot inside'`: the two assertions `gridBox.y + gridBox.height <= settingsRowBox.y ...` describe the old bottom settings row; replace them with the new relation - the settings box starts at or right of the grid's right edge and ends inside the viewport, and the settings button lies inside the grid's vertical span. The other layout tests (`5 x 3`, settings centre ratios, no overlap, no page indicator, focus) stay as they are and keep passing.
  - `story-3-acceptance.spec.ts` `'AC 1: the OFFLINE word is large bold single-line text ...'`: rewritten to the band - the word's element box spans the slot width and touches the bottom edge, the word is a single line inside that box, the caption sits above the band and inside the slot, the word contrast is measured on the word's own band background, composited through the slot opacity, against the size-dependent threshold (4.5:1 here), the caption contrast on the tile is >= 4.5:1. `readBannerReport`/`compositedContrast` move to the band surface (or reuse `readOfflineBanner`).
  - `story-5/6/7/9-acceptance.spec.ts` offline tests: the word contrast is computed on the band background (`report.wordBackground` instead of the slot background) with the size-dependent threshold; caption stays on the tile >= 4.5:1; their banner text/opacity/no-button/inert assertions stay.
  - `story-6/7/8-acceptance.spec.ts` accessibility tests: `OUTLINE_OFFSET = '-6px'` becomes the token-derived expectation (`-(ring + 4px)` at the test viewport: ~-6.70 px at 1080 x 490, ~-10.73 px at 2700 x 1224); the band-inside-the-slot check (`insetBox(rootBox, 4)`) still holds (the band sits further in). Their other fit/contrast assertions stay.
  - No other existing assertion describes the old look: the fit, contrast, opacity, inert, keyboard-order, picker, edit-mode and state assertions are relative and must stay green at the new geometry (they are the regression guard for the restyle).
- **Acceptance criteria coverage** (DeckLook):

| Story / AC | Proof |
| --- | --- |
| 1.1 - 5 x 3 block of 15 equal portrait tiles with equal gaps | `deck-look-layout.spec.ts` (tile h/w ratio 8:7 per tile, one width and one height, all six gaps equal, 5 x 3 distinct x/y) |
| 1.2 - block left/centre with margins, free right column | `deck-look-layout.spec.ts` (left/top/bottom margins = tokens, grid right edge < W, free column >= 30 % W) |
| 1.3 - contour background, tiles darker, rounded corners | `deck-look-layout.spec.ts` (background-image URL + 200, tile luminance < page luminance, computed slot radius) |
| 1.4 - settings bottom right in the free column, >= 44 x 44 px, no overlap | `deck-look-layout.spec.ts` (button box >= 44 px, inside column 2, centre ratios, no intersection) |
| 1.5 - no page pill / lock badges | `deck-look-layout.spec.ts` + existing Story 1 AC 4 (page children, no imagery/text in the grid) |
| 1.6 - same proportions at 2700 x 1224 and 1080 x 490, inside the viewport, no scrollbars | `deck-look-layout.spec.ts` (normalised ratios equal across both viewports, scroll metrics) |
| 2.1 - StarDeck tile look: dark face, state ring, caption top, value/art centred | `deck-look-tile.spec.ts` + `deck-look-acceptance.spec.ts` (tokens, caption above content, value centred, ring colour per state) |
| 2.2 - Saira Condensed from site assets, no external request, licence shipped | `deck-look-fonts.spec.ts` (files, MIME, loaded faces, probe width, no other origin, OFL served, README) |
| 2.3 - large light-weight digits, spaced uppercase captions | `deck-look-tile.spec.ts`/`deck-look-variants.spec.ts` (computed weights 300/700, sizes, letter spacing) |
| 2.4 - ring colours per state | `deck-look-tile.spec.ts` + the existing state specs (computed `--button-accent` per state, contrast) |
| 2.5 - placeholder, edit mode, picker follow the look | `deck-look-tile.spec.ts` + existing edit-mode/picker specs (family, surfaces, radii, rings) |
| 2.6 - contrast and accessibility hold | contrast checkpoints in `deck-look-tile.spec.ts` and `deck-look-acceptance.spec.ts`; all existing fit/contrast/a11y/focus specs |
| 3.1 - caption top, dark bottom band with blue-grey `OFFLINE` | `deck-look-offline.spec.ts` + the rewritten Story 3 banner test |
| 3.2 - dimmed, no plugin DOM/button, inert | existing Story 3/6/7/9 offline assertions (unchanged) |
| 3.3 - placeholders show no band | existing Story 3 AC 3 + `deck-look-offline.spec.ts` |
| 3.4 - reconnect removes the band | existing Story 3 AC 5 + `deck-look-offline.spec.ts` on 8436 |
| 3.5 - band word contrast for its size, caption >= 4.5:1 | `readOfflineBanner` + size-dependent threshold in story-3/5/6/7/9 and `deck-look-offline.spec.ts` (incl. edit mode) |
| 4.1 - QDRIVE digits and state word styles | `deck-look-variants.spec.ts` (computed sizes/weights/colours of the state word, ETA and distance lines) |
| 4.2 - fuel arc style, thresholds/colours/`—` stay | existing `story-9`/`fuel-harness` assertions + `deck-look-variants.spec.ts` (value weight, fit) |
| 4.3 - gear, decouple, operator looks | `deck-look-variants.spec.ts` + existing state specs (ring colours, value style, glyph/bar) |
| 4.4 - muted `—` style | `deck-look-variants.spec.ts` (muted colour, Light weight) |
| 4.5 - fits at both viewports | existing fit specs + `deck-look-variants.spec.ts` at both viewports |

### Decisions and rejected alternatives

- **Saira Condensed Light (300) and Bold (700) as byte-identical upstream TTFs with `OFL.txt`** (Gemini confirmed): two weights cover values (Light) and every label/caption/button (Bold); byte-identical files keep the provenance checkable like the icons, need no converter and ship the licence the OFL requires; `font-display: swap` plus an explicit `document.fonts.load(300/700)` + `document.fonts.ready` wait in the helpers keeps geometry reads deterministic. Rejected: woff2 (needs a conversion tool or subsetting, loses byte-identical provenance), only a Regular weight (no light digits), a system-font fallback (the AC names Saira Condensed).
- **A vmin-based 8:7 grid with a free right column** (Gemini confirmed): both test viewports share W/H ~ 2.204, so height-based tokens give the same proportions at both; 8:7 reads "slightly taller than wide"; the right column takes the rest and hosts the bottom-right gear, and the page keeps its two children. Rejected: percentage columns forced to fill the width (would break the portrait ratio or need letterboxing), a square tile (the AC says portrait), fixed px sizes (two viewports would differ), a fixed max-width (an arbitrary 16:9 breakpoint). The ~35 % right column is a consequence, not a choice; the 16:9 layout is noted in the measurements.
- **Tile darker than the page, page with an own contour SVG** (Gemini confirmed): the mobile reference has a contour-line background with darker tiles; an own SVG as a CSS background keeps the DOM untouched (Story 1 AC 4 imagery/text walk) and avoids external assets; the darker tile improves every text/ring contrast. Rejected: inline data-URI SVG in `deck.css` (large, hard to edit), CSS gradients faking contours (looks like bands), a CSS mask on body (more layers).
- **Ring width and focus offset from one token** (Gemini catch): `--tile-ring-width: max(2px, 0.55vmin)` applied to the face and placeholder rings and to the inside focus offset `calc(-1 * var(--tile-ring-width) - 4px)` keeps a constant 4 px gap between ring and outline at both sizes; a fixed -6px would sit on the 6.7 px ring at 2700 x 1224. Rejected: keeping the 2 px ring (too thin against the sheet's 2.4 %), a larger fixed offset (too far from the ring at 1080 x 490).
- **Offline band by CSS on the unchanged banner DOM, ring drawn as a banner overlay** (Gemini confirmed): no JS change, all existing banner text/opacity/inert/edit-mode assertions keep working; the `::after` ring stays above the opaque band and leaves `deck-slot::after` to edit mode. Rejected: a new `<deck-offline-band>` element (DOM and spec churn), insetting the band around the ring (band no longer spans the tile width edge to edge).
- **Band palette `#070b10` band / `#d5e0ea` word, caption `#dfe7ef`** (Gemini confirmed): the composited ratios clear 4.5:1 at both sizes in normal and edit mode (4.85/5.03 helper, 5.25/5.29 exact; edit mode 5.06/5.16); the word is a pale blue-grey. Rejected: `--offline-color` for the word (no contrast against the darker band), a lighter band (loses the "dark band" look).
- **Display variants through CSS only, content untouched** (Gemini confirmed): the Story 5-9 display modules, display keys and demo-cycle pins stay; QDRIVE's non-traveling state words take the label style and traveling shows ETA (value style) + distance (secondary size); no `TRAVELING` word is added while traveling; the fuel low colour stays `#e88c28` as fixed in Story 9. Rejected: adding the sheet's `TRAVELING` label (content change, Story 5 amendment, demo-cycle pins), switching low to `#fac848` (contradicts Story 9 AC 3's orange and Story 4's "colours stay as agreed").
- **Face padding 1.4vmin and the typography budgets** (Gemini catch): the original 1.1vmin left only 2.7 px between the ring and the text at 1080 x 490; 1.4vmin keeps ~4.2 px of breathing room with the caption still inside the 105 px content box. The value size stays below the sheet's 16 % cap height because `DECOUPLED` must fit at 1080 x 490.
- **Doc refresh**: the stale Story 8 statements of `Feature-MobileDeck.md` (12 production entries, a Story 9 `test.skip`, `SHARED_LAYOUT` 12 + 3) now name the post-Story-9 state (14 production entries + `Empty` = 15 options on 8435 and 22 in the harness, 14 + 1 shared layout, no skip).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes — build it this way", no Blocker/Major). Turn 1 answered "Yes — build it this way" and its catches were taken in: harness font and asset routes registered before `goto`; `.ttf`/`.txt` MIME entries; keep `overflow: hidden` on the page for sub-pixel rounding; note the QDRIVE and `#e88c28` readings; focus offset derived from `--tile-ring-width` (4 px gap) for buttons and the edit button; offline ring as a banner `::after` overlay; corrected token arithmetic (value 44.06 px at 2700 x 1224, label 9.92 px at 1080 x 490); labels/buttons stay Bold 700 so no small text falls back to Light; face padding raised to 1.4vmin; Task-02/03 boundary checked with the full suite after each task; edit-mode band contrast asserted. Turn 2 (release) took in: the banner caption stays top-aligned with the face padding (the banner grid is not vertically centred) and the `::after` ring uses `box-shadow: inset`, `border-radius: inherit` and `pointer-events: none` above the band (edit mode's dashed ring stays on `deck-slot::after`); the old OFFLINE word rule is left untouched through Tasks 02 and 03 so story-3/5/6/7/9 stay green until Task 04, and the full suite runs after each task; `deck-settings-button` keeps `align-items: center`, the indicator stays `white-space: nowrap`, the gear stays pinned to the bottom-right padding edge, and the page padding keeps the safe-area insets beside the tile-height formula; the fuel dial is width-bound at the 105.2 px content width, `QUANTUM NAVIGATION` and `OFFLINE` are verified with the real Saira metrics (the band word clear of the 31.8 px corner radius at 2700 x 1224); `font-weight: 700` is set explicitly on the QDRIVE label override, the band word and the picker heading/buttons/error; the harness font and asset routes resolve strictly inside `dist/site/fonts` and `dist/site/assets` by `new URL(...).pathname` name match, `.txt` stays `text/plain; charset=utf-8`, and `awaitFontsReady` runs after `goto` has loaded `deck.css`.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, telemetry, server, endpoint, config or plugin-contract change. Only `deck.css`, new static assets (two TTFs, `OFL.txt`, one SVG), `webpack.config.js`, `FileWebAssets` content types, `README.md`, `.gitattributes` and the Playwright support/specs change.
- Caveat: the mobile reference screenshot is not stored; the grid proportions come from its description and the uniform-scaling rule, so the tile ratio (8:7), gaps and margins are token values - tuning them (the fit and geometry specs as the guard) stays inside Task 03.
- Caveat: no phone here; the look at the real glass (Saira at 8.8-14.7 px captions, the contour subtlety, the band's blue-grey, the ring thickness) is a manual physical-phone check.
- Risk: the narrower tile at 1080 x 490 (118.9 x 135.9 px, content 105 x 112 px) is where every fit budget is tightest (`QUANTUM NAVIGATION` caption, `DECOUPLED`, `100%` in the fuel dial, the operator glyph, the refusal badge over a long caption while it shows); the fit specs must pass unchanged and the badge overlap is cosmetic.
- Risk: font loading changes text metrics; `awaitFontsReady` in `openDeckAt` and `openDeckViewHarness` plus the harness font route make every read deterministic, and a canvas-width probe proves the font really loaded.
- Risk: Task 02 (tokens, typography, surfaces) lands before Task 03 (geometry); each task must leave the full suite green, so the tokens are sized for the narrow tile from the start and the suite is run after each task.
- Risk: OS forced-colors mode still loses the CSS-mask art and the conic-gradient fuel arc; the text and the Saira labels stay.
- Caveat: the offline band word at 2700 x 1224 is 18.36 px Bold, just below the 18.66 px large-text threshold; it passes 4.5:1, the threshold rule is computed from the measured size so a later size bump stays honest.
- Accepted limitation: the free right column is ~35 % of the width at both viewports; it holds only the gear because the page pill is out of scope.

## Task Breakdown

DeckLook is a new Feature with its own Tasks folder and its own numbering (`docs-instructions.instructions.md`: Feature tasks live in `Tasks/` below the Feature directory); MobileDeck's `Task-01`..`Task-56` stay untouched.

- [ ] [Task 01 — Saira Condensed assets, licence and font loading](./Tasks/Task-01-SairaFontAssets.md) — depends on: none — size: S
- [ ] [Task 02 — Deck palette, surfaces, contour background, tile typography and ring tokens](./Tasks/Task-02-TileTokensAndSurfaces.md) — depends on: Task 01 — size: M
- [ ] [Task 03 — Grid arrangement, free right column and settings placement](./Tasks/Task-03-GridAndSettingsColumn.md) — depends on: Task 02 — size: M
- [ ] [Task 04 — Offline bottom band and offline spec updates](./Tasks/Task-04-OfflineBand.md) — depends on: Task 03 — size: M
- [ ] [Task 05 — Display variants: QDRIVE, decouple, gear, operator, fuel and the muted em dash](./Tasks/Task-05-DisplayVariants.md) — depends on: Task 04 — size: M
- [ ] [Task 06 — DeckLook acceptance tests](./Tasks/Task-06-DeckLookAcceptanceTests.md) — depends on: Task 05 — size: M

## Suggested Implementation Order

1. Task 01 first: the font assets, MIME entries, copy rules, `@font-face` and the helper waits are the base for every typography check; it changes no geometry, so the existing suite stays green.
2. Task 02 next: tokens, surfaces, contour, typography scale, ring width and focus offset. Run the full suite: the fit specs must pass at the old geometry with the new sizes; only the three outline-offset pins change.
3. Task 03 then: the page grid, tile dimensions, free right column and the settings placement; update `deck-layout.spec.ts`'s two old row assertions and add `deck-look-layout.spec.ts`.
4. Task 04: the offline band, the ring overlay and the offline spec updates (`story-3` banner test, `readOfflineBanner`, story-5/6/7/9 contrast surfaces, edit-mode band contrast).
5. Task 05: the display variants (QDRIVE lines, decouple word, fuel weight, muted `—`) and `deck-look-variants.spec.ts`.
6. Task 06 last: the AC-named acceptance spec over all four stories at both viewports on the real pages and the harness.
