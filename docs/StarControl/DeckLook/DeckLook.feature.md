# DeckLook

DeckLook restyles the MobileDeck deck page: the grid arrangement and tile dimensions follow the Stream Deck Mobile reference screenshot, while the tiles, typography, colours and value presentations follow the StarDeck reference sheet. It changes only how the deck looks — buttons, actions, edit mode and persistence stay as built.

## Stories

- [Grid arrangement and tile dimensions like the mobile reference](./Stories/GridAndTileDimensions/GridAndTileDimensions.story.md)
- [Tile design and typography from the StarDeck reference](./Stories/TileDesignAndTypography/TileDesignAndTypography.story.md)
- [Offline banner as a bottom band](./Stories/OfflineBannerBand/OfflineBannerBand.story.md)
- [Display variants from the StarDeck reference sheet](./Stories/DisplayVariants/DisplayVariants.story.md)
- [Glass finish on tiles and picker](./Stories/GlassFinish/GlassFinish.story.md)

## Superseded criteria

This feature replaces the earlier appearance criteria where they conflict: the deck page no longer fills the viewport edge to edge with the grid (User Story 1 of MobileDeck), the settings button no longer sits flush in the bottom-right corner, the offline slot shows the OFFLINE band instead of the large centred word (User Stories 3, 6, 7 and 9 of MobileDeck), and the deck typography changes to Saira Condensed. Change requests of 2026-12-30: the tiles are square (Story 1, contract v4), the grid is 7 × 3 = 21 slots (the 5 × 3 block of the reference composition is superseded; contract v5), the tiles and the picker carry a glass finish (Glass finish story, contract v5; the opaque surfaces stay the no-backdrop-filter fallback), and change request #2: offline tiles of buttons that have an image show a grey resting image between caption and band (operator mode glyph, gear-up glyph, static grey fuel arc; buttons without an image stay caption + band) and the `quantum-navigation` labels are `QUANTUM NAV.` / `Quantum Nav.`; and change request #3: the tile art (operator glyph + marker, gear glyph + chevrons, fuel dial + ring, offline resting art) is drawn 15 % smaller and centred (`--tile-art-scale: 0.85`), QDRIVE and Decouple stay unchanged, captions/values/state words/state rings keep their sizes.

## Out of Scope

- No page pill or page indicator, no lock badges, no STALE state, no dials or touch strip, no portrait orientation.
- No new buttons, actions or behaviour changes: telemetry mapping, command words, edit mode, persistence, picker behaviour and the connection configuration stay as built; only their look changes.
- No per-user styling customisation (colours, fonts, backgrounds).
- No sounds, haptics or new motion beyond the existing state changes.
- No external font or asset requests; everything is served from the server's own site bundle.

## References

- `reference/StardeckKeysAndDials.webp` — the StarDeck reference sheet (keys and dials) for User Stories 2 and 4, with the crops `reference/crop-*.png` (flight instruments, gauges, state toggles, operator mode, quantum drive, ship status / E-F arcs).
- The mobile reference screenshot (Stream Deck Mobile, landscape: 5 × 3 portrait tiles on a contour-line background, page pill on the right, lock badges on some tiles, bottom band labels `OFFLINE` / `STALE`, settings gear bottom right) is the user's attachment and is not stored in the repository; the page pill, the lock badges and the `STALE` state are explicitly out of scope, the `OFFLINE` bottom band is User Story 3.

## Task Breakdown

DeckLook is a new Feature with its own Tasks folder and its own numbering (`docs-instructions.instructions.md`: Feature tasks live in `Tasks/` below the Feature directory); MobileDeck's `Task-01`..`Task-56` stay untouched.

- [x] [Task 01 — Saira Condensed assets, licence and font loading](./Tasks/01-SairaFontAssets.task.md) — depends on: none — size: S — amended 2026-12-30: `@font-face` metric overrides and the 1.0 em font-box probe
- [x] [Task 02 - Deck palette, surfaces, contour background, tile typography and ring tokens](./Tasks/02-TileTokensAndSurfaces.task.md) - depends on: Task 01 - size: M - amended 2026-12-30: picker chrome `line-height: 1.2`, verification at 319 tests; focus offset `calc(-1 * var(--tile-ring-width) - 5px)` (contract v3: Chromium's whole-pixel `outline-offset`, expected -7px / -11px)
- [x] [Task 03 — Grid arrangement, free right column and settings placement](./Tasks/03-GridAndSettingsColumn.task.md) — depends on: Task 02 — size: M — amended 2026-12-30: container-unit art squares (fuel dial, gear glyph with chevron reservation, operator glyph)
- [x] [Task 04 — Offline bottom band and offline spec updates](./Tasks/04-OfflineBand.task.md) — depends on: Task 03 — size: M — amended 2026-12-30: band word `line-height: 1` relies on the Task 01 metric overrides
- [x] [Task 05 — Display variants: QDRIVE, decouple, gear, operator, fuel and the muted em dash](./Tasks/05-DisplayVariants.task.md) — depends on: Task 04 — size: M — amended 2026-12-30: leave the Task 03 art sizing in place
- [x] [Task 06 — DeckLook acceptance tests](./Tasks/06-DeckLookAcceptanceTests.task.md) — depends on: Task 05 — size: M — amended 2026-12-30: Task 02-05 review follow-ups folded (support consolidation, outline/token helpers, wordMinimumContrast boundaries, aligning fit snapshot)
- [x] [Task 07 — Square tiles with the current tile height](./Tasks/07-SquareTiles.task.md) — depends on: Task 06 — size: S — Story 1 change request 2026-12-30 (user: tiles square, current height kept; contract v4)
- [x] [Task 08 — 7 × 3 = 21 slots: contract v5, layout document migration and specs](./Tasks/08-Grid7x3LayoutAndMigration.task.md) — depends on: Task 07, PwaInstall Tasks 03 and 04 committed (they touch `support/deckPage.ts` and `story-1-acceptance.spec.ts`) — size: L — Story 1 / MobileDeck Story 1+8 change request 2026-12-30 (7 columns × 3 rows = 21 slots; contract v5)
- [x] [Task 09 — Glass finish on tiles and picker](./Tasks/09-GlassFinish.task.md) — depends on: Task 08 — size: L — Glass finish story 2026-12-30 (frosted glass tiles and picker; contract v5)
- [ ] [Task 10 — Offline grey resting images](./Tasks/10-OfflineGreyImages.task.md) — depends on: Task 09 — size: L — change request #2 2026-12-30 (grey rest image: operator glyph, gear-up glyph, static grey fuel arc; contract v5)
- [ ] [Task 11 — `QUANTUM NAV.` / `Quantum Nav.` label](./Tasks/11-QuantumNavLabel.task.md) — depends on: Task 09 (and Task 08 for the v5 measurements) — size: S — change request #2 2026-12-30 (label rename; contract v5)
- [ ] [Task 12 — Tile art 15 % smaller, centred](./Tasks/12-ArtScale.task.md) — depends on: Task 10 (offline resting art) — size: M — change request #3 2026-12-30 (`--tile-art-scale: 0.85`; contract v5)

## Suggested Implementation Order

1. Task 01 first: the font assets, MIME entries, copy rules, `@font-face` (with the 82/18/0 metric overrides, without which six existing fit assertions fail) and the helper waits are the base for every typography check; it changes no geometry, so the existing suite (319 tests) stays green.
2. Task 02 next: tokens, surfaces, contour, typography scale, ring width and focus offset (`- 5px`, painted -7px / -11px), picker chrome `line-height: 1.2`. Run the full suite (319 plus the new tile spec): the fit specs must pass at the old geometry with the new sizes; only the three outline-offset pins change (now the whole-pixel expectation -7px / -11px plus the 4 px inner-edge and 2 px clear-gap invariants).
3. Task 03 then: the page grid, tile dimensions, free right column and the settings placement, plus the container-unit art squares and the gear chevron reservation; update `deck-layout.spec.ts`'s two old row assertions and add `deck-look-layout.spec.ts`.
4. Task 04: the offline band, the ring overlay and the offline spec updates (`story-3` banner test, `readOfflineBanner`, story-5/6/7/9 contrast surfaces, edit-mode band contrast).
5. Task 05: the display variants (QDRIVE lines, decouple word, fuel weight, muted `—`) and `deck-look-variants.spec.ts`.
6. Task 06 last: the AC-named acceptance spec over all four stories at both viewports on the real pages and the harness.
7. Task 07 (Story 1 change request 2026-12-30, square tiles with the current tile height): `--tile-width` = `--tile-height` in `deck.css`, the measurement helpers (`TILE_ASPECT_RATIO` = 1, `tileWidthPx` = `tileHeightPx`, `FREE_COLUMN_MIN_WIDTH_RATIO` = 0.25), the dial fit against `min(content.width, content.height)` and the AC 1 titles/messages; the measurements are in the Story 1 architecture (contract v4).
8. Task 08 (change request 2026-12-30, 7 × 3 = 21 slots; contract v5): one atomic change so the unit and functional suites stay green — Core `DeckLayout` 7 / 3 / 21, `LayoutDocument.parseStoredLayoutDocument` with the one-time 15-slot migration, `LayoutStorage.read` (`StoredLayout`), `LayoutService.start` `'migrated'`, `FileLayoutStorage` rewrite on migration, the `ServerMain` log line, the README, the width-bound `deck.css` layout (`--tile-size`, `--free-column-width`, 7 tracks, vertically centred grid), the measurement helpers in `support/deckLook.ts`, `SLOT_COUNT = 21` / `GRID_COLUMN_COUNT = 7` and every 15-slot spec literal and geometry assertion; measurements and the file list are in the Story 1 architecture (contract v5) and the MobileDeck Story 1/8 architectures.
9. Task 09 (Glass finish story): one atomic CSS and test-support change — the `--glass-*` tokens and the `@supports (backdrop-filter: ...)` glass block in `deck.css` (slot glass, transparent face root, `deck-slot::before` inner edge, glass picker dialog and buttons; the opaque v4 rules stay the fallback), the glass surface model in `support/contrast.ts`, the worst-case contrast checkpoints in the existing specs, the new `deck-look-glass.spec.ts` (incl. the stylesheet-without-`@supports` fallback run); design in the Glass finish architecture.
10. Task 10 (change request #2, offline grey resting images): after Task 09 (the art sits on the glass tile and its contrast uses the glass model) — plugin metadata `ButtonPlugin.offlineArt` (`{ kind: 'glyph', icon }` / `{ kind: 'fuel-arc' }` / `null`) with the registry validation and the five plugins + harness stubs, the shell-rendered `<deck-offline-art aria-hidden="true">` inside `<deck-offline-banner>` (`data-kind="glyph"` masked from `--offline-art-icon`, `data-kind="fuel-arc"` with `<deck-offline-arc>`), the `--offline-art-color: #a9b6c4` token and the art box between caption and band, the new `deck-look-offline-art.spec.ts`; design in `OfflineBannerBand.architecture.md` and the MobileDeck `OfflineState.architecture.md`.
11. Task 11 (change request #2, `QUANTUM NAV.` / `Quantum Nav.` label): after Task 09 — the `operatorModeCatalog.ts` row, the unit-test and functional literals (`operatorModeCatalog.test.ts`, `operatorModeDisplay.test.ts`, `story-8-acceptance.spec.ts`, `picker-harness.spec.ts`, `deck-look-variants.spec.ts`), the accessible names follow the caption; the mode id, command word and icon stay.
12. Task 12 (change request #3, tile art 15 % smaller): after Task 10 (the offline resting art scales with the same token and the Task 10 spec expectations are updated here; Task 11 is disjoint) — `--tile-art-scale: 0.85` and `--fuel-arc-thickness` multiplied by it in `deck.css`, `transform: scale(var(--tile-art-scale))` on `gear-art`, `operator-art` and `deck-offline-art[data-kind="glyph"]`, `calc(var(--tile-art-scale) * min(100cqw, 100cqh))` on `fuel-dial` and `deck-offline-arc`; `TILE_ART_SCALE`/`fuelArcThicknessPx`/`fuelValueSizePx`/`fuelEndSizePx` in `support/deckLook.ts`, the scale-aware `expectDialFitsContent` and `expectArtRootBox` in `support/deckViewPage.ts`, `deck-look-acceptance`, `gear-toggle-harness`, `deck-look-variants` (unchanged fuel value / E-F font sizes) and `deck-look-offline-art.spec.ts`; design in `DisplayVariants.architecture.md` and `GridAndTileDimensions.architecture.md`.
