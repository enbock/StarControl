# Task 08 - 7 x 3 = 21 slots: contract v5, layout document migration and specs

## Dependencies

Task 07 (v4 square tiles) and DeckLook Tasks 01-06 done. PwaInstall Tasks 03 and 04 committed first (Task 03 touches `test/functional/support/deckPage.ts` and `story-1-acceptance.spec.ts`; Task 04 adds `pwa-acceptance.spec.ts`, which uses `SLOT_COUNT`). User change request 2026-12-30: "7 columns x 3 rows = 21 slots, glass finish" - this task delivers the 21-slot contract and the v5 look (Task 09 delivers the glass finish). The Story documents are already updated (`MobileDeck/Stories/DeckPageAndSlotGrid/DeckPageAndSlotGrid.story.md`, `DeckLook/Stories/GridAndTileDimensions/GridAndTileDimensions.story.md`); the design is contract v5 in `DeckLook/Stories/GridAndTileDimensions/GridAndTileDimensions.architecture.md` (v5 tables and change-request decisions) and in `MobileDeck/Stories/DeckPageAndSlotGrid/DeckPageAndSlotGrid.architecture.md` + `MobileDeck/Stories/OperatorModesAndEditMode/OperatorModesAndEditMode.architecture.md` (21-slot contract, stored-layout migration).

## Size

L

## Progress

- [ ] Not started

## Goal

Move the deck to 7 columns x 3 rows = 21 slots end to end in one atomic change so the unit and functional suites stay green: Core `DeckLayout` 7 / 3 / 21; the layout document's one-time migration of a stored 15-slot `starcontrol-layout.json` (slots 1-15 kept, slots 16-21 empty, file rewritten once) with `LayoutStorage.read` returning `{ slots, migrated }`, `LayoutService.start` returning `'migrated'` and a `ServerMain` log line; `STARCONTROL_LAYOUT` requires exactly 21 entries (automatic through `DeckLayout.slotCount`, messages and README updated); the width-bound v5 tile layout in `deck.css` (tile 112.57 x 112.57 px at 1080 x 490 / 281.50 x 281.50 px at 2700 x 1224, grid block 893.80 x 372.98 px at (39.20, 58.51) / 2234.88 x 932.63 px at (97.92, 145.69), free right column 147.00 px = 13.61 % W / 367.20 px = 13.60 % W, top and bottom margins 58.51 / 145.69 px, settings unchanged with 79.48 / 212.45 px clearance, content box 98.85 x 89.17 px / 252.70 x 236.53 px, type tokens unchanged); the measurement helpers in `support/deckLook.ts`; and every 15-slot literal and geometry assertion in the unit and functional tests.

## Files to create / change

Production code:
- `src/Core/Deck/DeckLayout.ts` (`columns = 7`, `rows = 3`)
- `src/Core/Deck/LayoutDocument.ts` (`LEGACY_LAYOUT_SLOT_COUNT`, `parseStoredLayoutDocument`)
- `src/Core/Deck/LayoutStorage.ts` (`StoredLayout`, `read(): Promise<StoredLayout | undefined>`)
- `src/Application/Deck/LayoutService/LayoutService.ts` (`LayoutStartSource` adds `'migrated'`; `start` uses `saved.slots` / `saved.migrated`)
- `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts` (`parseStoredLayoutDocument`; rewrite on migration)
- `src/CompositionRoot/ServerMain.ts` (`layoutStartupLine` `'migrated'`)
- `src/Application/Deck/View/deck.css` (v5 layout tokens and `deck-grid`; no glass in this task)
- `README.md` (`STARCONTROL_LAYOUT` 21 entries, example, migration rule)

Unit tests (`src/**/*.test.ts`):
- `src/Core/Deck/DeckLayout.test.ts`
- `src/Core/Deck/DeckStateStore.test.ts`
- `src/Core/Deck/LayoutDocument.test.ts`
- `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.test.ts`
- `src/Application/Deck/LayoutService/LayoutService.test.ts`
- `src/Application/Deck/LayoutSender/LayoutSender.test.ts`
- `src/Infrastructure/Config/ServerConfig.test.ts`
- `src/Application/Deck/StateMessageCodec/StateMessageCodec.test.ts`
- `src/Application/Deck/Adapter/DeckStateMirror.test.ts`
- `src/Application/Deck/Controller/StateStreamHandler.test.ts`
- `src/Application/Deck/Controller/LayoutEndpoint.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.ts`
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.ts`

Functional support and specs (`test/functional/`):
- `support/deckPage.ts` (`SLOT_COUNT = 21`, `GRID_COLUMN_COUNT = 7`)
- `support/deckLook.ts` (v5 geometry helpers)
- `deck-layout.spec.ts`, `deck-look-layout.spec.ts`, `deck-look-acceptance.spec.ts`, `story-1-acceptance.spec.ts`, `story-5-acceptance.spec.ts`, `story-6-acceptance.spec.ts`, `story-8-acceptance.spec.ts`, `picker-harness.spec.ts`, `deck-view-harness.spec.ts`, `edit-mode-harness.spec.ts`, `deck-look-offline.spec.ts` (message only)

Do not change `support/deckServers.ts` (`layoutEntries`, `layoutStartingWith` and `SHARED_LAYOUT` derive from `DeckLayout.slotCount` and become 14 types + 7 `null`s automatically) or `support/stateSnapshots.ts` (derives from `DeckLayout.slotCount`). Out of scope: the glass finish (Task 09), any type-token, radius, ring, focus or band change, any new button type, the Story documents, the historical Task 01-07 documents.

## Implementation instructions

### Core `DeckLayout.ts`

- `static readonly columns = 7;` and `static readonly rows = 3;` (`slotCount` stays `columns * rows` = 21, `isSlotIndex` unchanged).

### Core `LayoutDocument.ts`

- Keep `encodeLayoutDocument` and `parseLayoutDocument` with their current semantics and message shapes (they now say 21 through `DeckLayout.slotCount`: `A deck layout requires 21 slots, received N.`, `Deck layout field "slots" must be an array of 21 slots, received N.`, `Slot N in a deck layout must be null or a kebab-case button type id, got "<v>".` (N 1-based), `Deck layout must be a JSON object.`, `Deck layout is not valid JSON.`).
- Add `export const LEGACY_LAYOUT_SLOT_COUNT = 15;` and

```ts
export function parseStoredLayoutDocument(text: string): StoredLayout
```

  `StoredLayout` is imported from `./LayoutStorage.js` (`{ readonly slots: readonly SlotAssignment[]; readonly migrated: boolean }`). Behaviour: parse JSON and require an object exactly like `parseLayoutDocument`; read `slots`: an array of exactly `DeckLayout.slotCount` entries is validated per entry, frozen and returned as `{ slots, migrated: false }`; an array of exactly `LEGACY_LAYOUT_SLOT_COUNT` entries is validated per entry, extended with `DeckLayout.slotCount - LEGACY_LAYOUT_SLOT_COUNT` `null`s, frozen and returned as `{ slots, migrated: true }`; any other length (including a non-array, received 0) throws `Deck layout field "slots" must be an array of 21 slots, received N.`; an invalid entry in either shape throws the 1-based entry message above. Share the JSON parse, the slots-array check and the entry check between `parseLayoutDocument` and `parseStoredLayoutDocument` (no duplicated message strings). No comment in the code.

### Core `LayoutStorage.ts`

```ts
export interface StoredLayout {
  readonly slots: readonly SlotAssignment[];
  readonly migrated: boolean;
}

export default interface LayoutStorage {
  read(): Promise<StoredLayout | undefined>;
  write(slots: readonly SlotAssignment[]): Promise<void>;
}
```

### `FileLayoutStorage.read()`

- Read the text as today (`undefined` on ENOENT, other read errors propagate unwrapped); parse with `parseStoredLayoutDocument` inside the existing try/catch that wraps any error as `Layout file "<resolved path>" is invalid: <inner message>` with `cause`.
- When the result has `migrated: true`, rewrite the file once through `this.write(result.slots)` (the existing atomic temp + rename write) before returning it; a write failure propagates (startup fails, the file stays untouched). The migration therefore happens once: the next start reads a 21-entry file with `migrated: false`.

### `LayoutService.ts` and `ServerMain.ts`

- `export type LayoutStartSource = 'saved' | 'seed' | 'unset' | 'migrated';`
- `start(seed)`: `const saved = await this.storage.read(); if (saved !== undefined) { this.store.changeSlots(saved.slots); return saved.migrated ? 'migrated' : 'saved'; }` - the seed branch and `'unset'` unchanged; `save` unchanged.
- `ServerMain.layoutStartupLine`: add `if (source === 'migrated') { return \`StarControl layout: migrated saved layout from ${layoutFile}\`; }` (the other three lines unchanged).

### `ServerConfig` and `README.md`

- No production change in `ServerConfig.ts`: the count check uses `DeckLayout.slotCount` and now throws `STARCONTROL_LAYOUT must list 21 slots, got N.`; the seed parser has no migration (the env must list exactly 21 entries).
- `README.md` `## Configuration`: the `STARCONTROL_LAYOUT` row says 21 comma-separated slots; the example becomes `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,,,,,,,` (20 commas); after the reconciliation paragraph add the migration rule: an existing 15-slot `starcontrol-layout.json` is migrated once on startup (slots 1-15 kept, slots 16-21 empty, the file rewritten); any other slot count fails startup with the invalid-file message, and `STARCONTROL_LAYOUT` must list exactly 21 entries. The `## Assets` and `## Test` sections stay.

### `deck.css` (v5 layout only)

- `:root`: replace `--tile-height: calc(...)` / `--tile-width: var(--tile-height);` with the limit tokens (keep `--tile-gap: 3.6vmin`, `--deck-block-margin: 4.8vmin`, `--deck-left-margin: 8vmin`):

```css
--free-column-width: 30vmin;
--tile-height-limit: calc((100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom) - 2 * var(--deck-block-margin) - 2 * var(--tile-gap)) / 3);
--tile-width-limit: calc((100dvw - env(safe-area-inset-left) - env(safe-area-inset-right) - var(--deck-left-margin) - 6 * var(--tile-gap) - var(--free-column-width)) / 7);
--tile-size: min(var(--tile-height-limit), var(--tile-width-limit));
```

- `deck-grid`: `grid-template-columns: repeat(7, var(--tile-size));`, `grid-template-rows: repeat(3, var(--tile-size));`, `align-self: center;` (was `start`); `gap`, `justify-self: start`, `margin-block: var(--deck-block-margin)`, `margin-inline-start: var(--deck-left-margin)`, `min-inline-size: 0`, `min-block-size: 0` stay.
- Nothing else in `deck.css` changes: settings button and padding, edit-mode indicator, type tokens, radius, ring, focus offset, offline band, picker, edit overlay. No comment.

### Unit tests

Update counts and helpers (prefer `DeckLayout.slotCount` over a literal so the tests follow the contract; keep literal boundary values in the count-rejection tables):

- `DeckLayout.test.ts`: 7 / 3 / 21; `isSlotIndex(20)` true; `!isSlotIndex(21)`; title `defines a 7 by 3 grid of 21 slots`.
- `DeckStateStore.test.ts`: local `slotCount = DeckLayout.slotCount` (was `15`); titles "21 empty slots" and "rejects a slot count other than 21"; wrong-count arrays `new Array<SlotAssignment>(20)` and `new Array<SlotAssignment>(22)`.
- `LayoutDocument.test.ts`: the compact-JSON expectation gains 6 `null`s (21 entries); exact messages `array of 21 slots`, `A deck layout requires 21 slots, received N.`; the wrong-count tables use `[0, 20, 22]` (both `parseLayoutDocument` and `encodeLayoutDocument`); the last-slot case uses index `DeckLayout.slotCount - 1`. Add tests for `parseStoredLayoutDocument`: a 21-entry document returns the frozen slots with `migrated: false`; a literal 15-entry JSON document returns 21 entries (the 15 kept in order, indices 15-20 `null`) with `migrated: true` and a frozen array; a 15-entry document with an invalid entry throws the 1-based entry message; lengths `[0, 14, 16, 20, 22]` throw `Deck layout field "slots" must be an array of 21 slots, received N.`; non-object and invalid JSON throw the existing messages.
- `FileLayoutStorage.test.ts`: existing tests adapt through `DeckLayout.slotCount`; add: a literal 15-entry file (e.g. `quantum-travel` at index 0, one operator mode id, the rest `null`) read returns 21 entries (the 15 kept, then 6 `null`) and `migrated: true`, the file on disk is rewritten to a 21-entry document (`{"slots":[...]}` + newline), and a second `read()` returns `migrated: false`; a 16-entry file throws `Layout file "<path>" is invalid: Deck layout field "slots" must be an array of 21 slots, received 16.` and its bytes are unchanged.
- `LayoutService.test.ts`: the `RecordingStorage` fake returns `StoredLayout` (`{ slots, migrated: false }`); add a test where it returns `{ slots, migrated: true }`: the store receives the slots, `start` returns `'migrated'`, the seed is ignored; the `'saved'`, `'seed'`, `'unset'` tests stay.
- `LayoutSender.test.ts`: the expected `slots` array is 21 entries (1-2 types + 19 `null`s).
- `ServerConfig.test.ts`: the seed tests use 21 entries: `'quantum-travel'` + 20 commas and `emptyAssignments(20)`, `emptyAssignments(21)` for 20 commas, the whitespace-entry layouts with 19 filler entries, the count loop `[20, 22]` with `STARCONTROL_LAYOUT must list 21 slots, got ${count}.`, the invalid-entry arrays with 19/20 fillers, the unknown kebab seed with 20 commas; titles updated to 21.
- `StateMessageCodec.test.ts`: `slotCount = DeckLayout.slotCount`; `filledSlots` writes a type at `slotCount - 1`; the expected JSON string has 21 entries; the wrong-length test uses `[20, 22]` and the title says 21; the game-validation tests then reach their assertions with 21-slot states.
- `DeckStateMirror.test.ts`: `SLOT_COUNT = DeckLayout.slotCount`; helpers follow.
- `StateStreamHandler.test.ts`: `slotCount = DeckLayout.slotCount`.
- `LayoutEndpoint.test.ts`: `WORST_CASE_DOCUMENT_BYTES = 746` (21 x `operator-mode-quantum-navigation` in `{"slots":[...]}`).
- `NodeWebServer.layout.test.ts`: `WORST_CASE_DOCUMENT_BYTES = 746`; the "operator mode types" test title names 21; add an integration test: a temp layout file with a literal 15-entry document, `new LayoutService(store, new FileLayoutStorage(file)).start(undefined)` returns `'migrated'`, the store holds 21 slots (the 15 kept, 6 `null`), the file is a 21-entry document, and a second `start` returns `'saved'`.
- `NodeWebServer.stream.test.ts`: `SLOT_COUNT = DeckLayout.slotCount`.
- `NodeWebServer.action.test.ts`: `SLOT_COUNT = DeckLayout.slotCount`.

### Functional support

- `support/deckPage.ts`: `SLOT_COUNT = 21;` and `GRID_COLUMN_COUNT = 7;` (`GRID_ROW_COUNT = 3`).
- `support/deckLook.ts`: add `FREE_COLUMN_VMIN = 30`; change `FREE_COLUMN_MIN_WIDTH_RATIO = 0.12`; replace the tile helpers with:

```ts
export function tileHeightLimitPx(viewportSize: ViewportSize): number {
  return (viewportSize.height - 2 * blockMarginPx(viewportSize) - 2 * gapPx(viewportSize)) / GRID_ROW_COUNT;
}
export function tileWidthLimitPx(viewportSize: ViewportSize): number {
  return (
    viewportSize.width -
    leftMarginPx(viewportSize) -
    (GRID_COLUMN_COUNT - 1) * gapPx(viewportSize) -
    freeColumnWidthPx(viewportSize)
  ) / GRID_COLUMN_COUNT;
}
export function tileSizePx(viewportSize: ViewportSize): number {
  return Math.min(tileHeightLimitPx(viewportSize), tileWidthLimitPx(viewportSize));
}
export function tileHeightPx(viewportSize: ViewportSize): number {
  return tileSizePx(viewportSize);
}
export function tileWidthPx(viewportSize: ViewportSize): number {
  return tileSizePx(viewportSize);
}
export function freeColumnWidthPx(viewportSize: ViewportSize): number {
  return FREE_COLUMN_VMIN * vminOf(viewportSize);
}
export function gridTopPx(viewportSize: ViewportSize): number {
  return (viewportSize.height - gridHeightPx(viewportSize)) / 2;
}
```

  `gridWidthPx` = `GRID_COLUMN_COUNT * tileWidthPx + (GRID_COLUMN_COUNT - 1) * gapPx` and `gridHeightPx` = `GRID_ROW_COUNT * tileHeightPx + (GRID_ROW_COUNT - 1) * gapPx` as today; `TILE_ASPECT_RATIO = 1`, the tolerances, `settingsSizePx`, `tileRadiusPx`, `ringWidthPx`, the type-size helpers and `expectInsideOutlineOffset` are unchanged.

### Functional specs

- `deck-layout.spec.ts`: test title `lays out 21 equally sized slots in a 7 x 3 grid` (the body is constant-driven).
- `deck-look-layout.spec.ts`:
  - AC 1 title `AC 1: the deck shows one block of twenty-one equal square tiles with equal gaps`; the gap message `all eight gaps share one value`.
  - AC 2: top margin `expectClose(gridBox.y, gridTopPx(viewport.size), 'top margin')`; bottom margin `expectClose(bottomMargin, gridTopPx(viewport.size), 'bottom margin')`; keep `top and bottom margins are equal`; assert the block margin is a minimum (`gridBox.y >= blockMarginPx(viewport.size) - BOX_TOLERANCE_PX`); free column `expectClose(freeColumnWidth, freeColumnWidthPx(viewport.size), 'free right column width')` and the `>= FREE_COLUMN_MIN_WIDTH_RATIO` (12 %) check; the settings-row assertions stay.
  - AC 4: replace the `settings button bottom edge` comparison with `expectClose(buttonBox.y + buttonBox.height, metrics.innerHeight - blockMarginPx(viewport.size), 'settings button bottom edge at the viewport bottom margin')`; keep the `>= 44 px`, `buttonBox.x >= gridRight`, centre-ratio and no-overlap checks (over the 21 slots).
  - New test (AC 4, both viewports): click Settings to enter edit mode; the `edit-mode-indicator` box lies inside the free column and left of the gear: `indicator.x >= gridRight - BOX_TOLERANCE_PX`, `indicator.x + indicator.width <= buttonBox.x + BOX_TOLERANCE_PX`, `indicator.y + indicator.height <= innerHeight + BOX_TOLERANCE_PX`, and it intersects no slot; leave edit mode.
- `deck-look-acceptance.spec.ts`:
  - AC 1 title `AC 1: the deck page shows one 7 x 3 block of twenty-one equal square tiles with equal gaps`; gap message `all eight gaps share one value`; the body already uses the helpers.
  - The AC 2 grid test: top/bottom margin via `gridTopPx(viewport.size)` (was `blockMarginPx`), the free-column message with 11 % (`FREE_COLUMN_MIN_WIDTH_RATIO`).
  - The AC 4 settings test: bottom edge `metrics.innerHeight - blockMarginPx(viewport.size)` (was `gridBox.y + gridBox.height`); centre ratios and no-overlap stay.
  - `expectNormalisedLayout` and the cross-viewport AC 6 test stay (they compare the helpers across the two viewports); `assertTilesDarkerAndRounded` and the all-slots placeholder loop follow `SLOT_COUNT` (21).
- `story-1-acceptance.spec.ts`: AC 3 title `... then it contains exactly one page with a 7 × 3 grid of 21 equally sized button slots and a settings button (gear icon) at the bottom right`; the rest of the test names and bodies follow `SLOT_COUNT`/`GRID_*`.
- `story-5-acceptance.spec.ts` and `story-6-acceptance.spec.ts`: `TAB_PRESSES = 15` becomes `SLOT_COUNT`.
- `story-8-acceptance.spec.ts`: `SHARED_EDIT_LABELS` gets 21 entries (`Assign slot 15: empty` ... `Assign slot 21: empty` after `Assign slot 14: QT Fuel`); the `SHARED_LAYOUT` expectation becomes `[...PRODUCTION_OPTIONS.map((option) => option.type), ...new Array(SLOT_COUNT - PRODUCTION_OPTIONS.length).fill(null)]` (7 `null`s); the message `all 15 slot boxes are still there` becomes `all 21 slot boxes are still there`; the picker counts (`SHARED_OPTION_COUNT = 15` options, `HARNESS_OPTION_COUNT = 22`) stay - they count picker entries, not slots.
- `picker-harness.spec.ts`: `GEAR_SLOT_ZERO_BODY` becomes a 21-entry document: `{"slots":["gear-toggle",null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null]}` (1 type + 20 `null`s).
- `deck-view-harness.spec.ts`: title `shows 21 empty placeholders before any snapshot`.
- `edit-mode-harness.spec.ts`: title `keeps the Tab order to the 21 edit buttons in slot order and then the Settings button`.
- `deck-look-offline.spec.ts`: the message `the shared layout keeps one empty slot` becomes `the shared layout keeps seven empty slots` (cosmetic; the assertion follows `SHARED_LAYOUT`).
- No change is needed in `story-3-acceptance.spec.ts`, `story-4-acceptance.spec.ts`, `story-7-acceptance.spec.ts`, `story-9-acceptance.spec.ts`, `story-8-assignment.spec.ts`, `deck-offline.spec.ts`, `deck-placeholder.spec.ts`, `deck-stream.spec.ts`, `deck-reconnect.spec.ts`, `pwa-manifest.spec.ts`, `pwa-service-worker.spec.ts` (all constant-driven). `build/playwright-layouts/*.json` left from a pre-change run contain 15 entries and are migrated on startup by this task; `npm run test:functional` wipes `build/` first anyway.

## Constraints

- One atomic change: the Core change, the CSS layout, the helpers and every spec literal land together so `npm test` and the functional suite are green on the committed task.
- No glass finish (Task 09), no type-token, radius, ring, focus-offset or band change, no DOM, no new button type, no new server, no new dependency; the type tokens stay byte-identical (the v5 fit probe shows every budget holds).
- Do not edit the Story documents, the historical Task 01-07 documents or the architecture documents (already updated to contract v5); update this Task document's `## Progress` / `## Implementation Notes` and the Feature document Task Breakdown checkbox.
- No comment in the source or tests; names carry intent. Keep `DeckLayout` as the single source of the grid size (`columns * rows`); literal counts stay only in the boundary tests and fixtures.

## Verification

- `npm run typecheck`; `npm test` (all unit tests green; the count grows by the new migration tests); `npm run build`; `npm run build:harness`; `npm run test:functional` - all green, zero skipped (record the counts).
- Measurements (probe on the built site at both viewports, shared layout; record the DOM table in the Implementation Notes):
  - 1080 x 490: tile 112.56 x 112.56 px, gap 17.63 px, grid 893.69 x 372.94 px at (39.19, 58.53), grid right edge 932.88 px, free right column 147.12 px (13.62 % W), settings 44 px at x 1012.48..1056.48, y 422.48..466.48 (79.60 px clear left of the gear), edit-mode indicator 55.06 x 12 px at x 949.59..1004.66 (inside the free column, 7.83 px left of the gear, 16.71 px inside the free column edge), content box 98.84 x 89.17 px, fuel dial 89.17 px, gear glyph 73.42 px, operator glyph 81.81 px, band 17.92 px, `QUANTUM NAVIGATION` caption text 84.95 px, `DECOUPLED` 73.08 px; document scroll 1080 x 490.
  - 2700 x 1224: tile 281.48 x 281.48 px, gap 44.06 px, grid 2234.77 x 932.58 px at (97.91, 145.70), grid right edge 2332.68 px, free right column 367.32 px (13.60 % W), settings 96 px at x 2545.25..2641.25, y 1069.25..1165.25 (212.57 px clear), indicator 80.75 x 17.59 px at x 2444.92..2525.67, content box 252.70 x 236.55 px, fuel dial 236.55 px, gear glyph 209.73 px, operator glyph 223.34 px, band 35.48 px, caption text 141.72 px, `DECOUPLED` 182.50 px; document scroll 2700 x 1224.
  - Tokens: tile 112.57 / 281.50 px (height limit 135.89 / 339.46 px is not binding), grid 893.80 x 372.98 / 2234.88 x 932.63 px, top/bottom margins 58.51 / 145.69 px, free column 147.00 / 367.20 px (30vmin).
- Migration check: start the built server against a temp 15-entry layout file (the new `NodeWebServer.layout.test.ts` test): log line `StarControl layout: migrated saved layout from <file>`, `/state` snapshot has 21 slots with the original 15 in place and 6 empty, the file on disk is a 21-entry document, the next start logs `saved layout`.
- Seed and rejection checks: `STARCONTROL_LAYOUT` with 20 or 22 entries fails with `STARCONTROL_LAYOUT must list 21 slots, got N.`; a 16-entry `starcontrol-layout.json` fails with `Layout file "<path>" is invalid: Deck layout field "slots" must be an array of 21 slots, received 16.` and the file is unchanged.
- Fit stays green: `QUANTUM NAVIGATION` one line (84.95 of 98.85 px), `DECOUPLED`, `100%` inside the 89.17 px dial ring hole, gear chevron non-intersection, operator glyph square, fuel/gear/operator content-scroll assertions and the offline band word clear of the corners pass at both viewports with the type tokens unchanged (`deck-look-tile`, `deck-look-layout`, `deck-look-offline`, `deck-look-variants`, `deck-look-acceptance`, `story-3/5/6/7/8/9`).
- Sweep: `grep -nE "\b15\b|fifteen|5 x 3|5 × 3|six gaps|5x3" test/functional src README.md` - the remaining hits must be only picker option counts (`SHARED_OPTION_COUNT = 15`, `15 options`), the `Assign slot 15` labels (slots 15-21 exist), the new legacy 15-slot fixtures and migration tests, timing or coordinate literals, and the README migration wording.
- Visual look: Playwright screenshots at both viewports (normal and edit mode) - 7 x 3 square tiles, equal gaps, equal top/bottom margins, the free right column with the gear bottom right and the `EDIT MODE` label inside the column left of the gear; no scrollbars.
- Mutation checks: (1) setting `--tile-size: var(--tile-height-limit)` (v4 height-bound tiles) fails AC 1/AC 2 in `deck-look-layout.spec.ts` and `deck-look-acceptance.spec.ts` at both viewports (tile too large, grid wider than the viewport, free column below 11 %); (2) `DeckLayout.columns = 5` (keeping rows 3) fails `DeckLayout.test.ts`, the layout-document tests and the functional slot count; (3) removing the migration branch in `FileLayoutStorage.read` fails the `FileLayoutStorage`/`NodeWebServer.layout` migration tests and the probe with the 15-entry file; (4) `FREE_COLUMN_MIN_WIDTH_RATIO = 0.25` fails the AC 2 free-column assertions.
