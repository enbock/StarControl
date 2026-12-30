# Task-61 — Request button glyphs in catalog, plugin, CSS, picker and specs

Contract version: v2

## Objective

Give the two request tiles their game glyphs end to end: the catalog carries the icon names, `RequestPlugin` exposes `icon` and the glyph `offlineArt`, the tile root carries `data-button-type`, the tile content holds a `<request-art><request-art-glyph>` element in the neutral state colour, `deck.css` adds the art and the two per-type mask rules (tile glyph and picker icon), and the unit and functional pins move with it (including the renumbering of the Story 10 spec test titles to the story's current seven acceptance criteria and the new AC 2 glyph tests). The unlock-all-ports tile keeps its caption, value word and no image.

## Dependencies

- Task 60 (`docs/StarControl/MobileDeck/Tasks/60-RequestButtonIconAssets.task.md`): `src/Application/Deck/View/Icons/hud_message_bubble_atc.svg` and `icon_common_mode_scm_doc.svg` must exist so that `npm run build:site` copies them to `dist/site/icons/` and the CSS masks resolve in the browser.
- Existing code prerequisites: `src/Application/Deck/View/Buttons/RequestAndPort/{requestAndPortCatalog.ts,RequestPlugin.ts,UnlockAllPortsPlugin.ts}` with their tests, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` (+ test), `src/Application/Deck/View/deck.css`, `test/functional/support/{deckViewPage.ts,deckLook.ts,deckPage.ts,contrast.ts,stateSnapshots.ts,deckServers.ts}`, `test/functional/{picker-harness,story-8-acceptance,request-and-port-harness,story-10-acceptance}.spec.ts`, and the Story document `docs/StarControl/MobileDeck/Stories/RequestAndPortButtons/RequestAndPortButtons.story.md` (seven acceptance criteria: AC 1 picker icons, AC 2 tile glyph, AC 3 taps, AC 4 refusal, AC 5 unlock state, AC 6 offline, AC 7 fit).

## Size

M — catalog + plugin + two CSS blocks, two command-free unit pins, shared picker rows, one support selector extension and the two Story 10 specs (renumbered AC titles, new AC 2 tests and the offline/fit glyph assertions).

## Progress

- [x] Done (2026-12-30)

## Implementation Instructions

### Files to create / change (target ownership)

- modify `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.ts`
- modify `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.test.ts`
- modify `src/Application/Deck/View/Buttons/RequestAndPort/RequestPlugin.ts`
- modify `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`
- modify `src/Application/Deck/View/deck.css`
- modify `test/functional/support/deckViewPage.ts`
- modify `test/functional/picker-harness.spec.ts`
- modify `test/functional/story-8-acceptance.spec.ts`
- modify `test/functional/request-and-port-harness.spec.ts`
- modify `test/functional/story-10-acceptance.spec.ts`

Do NOT change: `UnlockAllPortsPlugin.ts` (keeps `icon = null`, `offlineArt = null`, no `data-button-type`, no art), `unlockAllPortsDisplay.ts`, `createDeckButtonRegistry.ts` (registry order and count stay 17), `ButtonPluginRegistry.ts`, `DeckSlotView.ts` (the existing offline-art path already renders `offlineArt`), `DeckPickerView.ts` (already prepends `<picker-icon aria-hidden="true">` when `plugin.icon !== null`), `webpack.config.js`, `README.md`, `Icons/LICENSE.md`, `support/deckServers.ts`, `support/deckPage.ts`, `support/contrast.ts`, `support/deckLook.ts`, `DeckCommands`, `ActionsFromATap`-side code, any other spec.

### Catalog (`requestAndPortCatalog.ts`)

`RequestAndPortEntry` gains `readonly icon: string | null`; a narrowed `RequestEntry extends RequestAndPortEntry { readonly icon: string }` types the two request entries so `RequestPlugin` needs no null branch. `REQUEST_ENTRY_SOURCES` becomes a 4-tuple source `readonly [ButtonTypeId, string, string, string]` with `['landing-request', 'LANDING', 'Request Landing', 'hud_message_bubble_atc.svg']` and `['docking-request', 'DOCKING', 'Request Docking', 'icon_common_mode_scm_doc.svg']`; `createEntry` returns a frozen `RequestEntry` copying `icon`. `REQUEST_ENTRIES: readonly RequestEntry[]`. `UNLOCK_ALL_PORTS_ENTRY: RequestAndPortEntry` gains `icon: null`. `REQUEST_BUTTON_TYPES` and the default `requestAndPortEntryFor(type): RequestAndPortEntry` stay as built.

### `RequestPlugin.ts`

- Constructor takes `RequestEntry`; fields `readonly icon: string` = `entry.icon` and `readonly offlineArt: OfflineArt` = `{ kind: 'glyph', icon: entry.icon }` (both non-null, like `OperatorModePlugin`); `command`, `type`, `caption`, `title` unchanged.
- `create(host)`: `const face = createButtonFace({ caption, interactive: true });` then `face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, this.type);` (as `OperatorModePlugin`), then `face.content.append(createRequestArt());`, then `face.root.setAttribute(ARIA_LABEL_ATTRIBUTE, caption); host.append(face.root);`. Returned instance: `update()` is still the empty method, `destroy()` removes the root.
- `createRequestArt(): HTMLElement` creates `<request-art>` with one child `<request-art-glyph>` carrying `aria-hidden="true"` (new module constants `REQUEST_ART_TAG_NAME = 'request-art'`, `REQUEST_ART_GLYPH_TAG_NAME = 'request-art-glyph'`, `BUTTON_TYPE_ATTRIBUTE = 'data-button-type'`, `ARIA_HIDDEN_ATTRIBUTE = 'aria-hidden'`, `ARIA_HIDDEN_VALUE = 'true'`).
- The root keeps no `data-state`, no `button-face-value`, no `aria-pressed`, no `aria-live`; the accessible name stays the caption (`LANDING` / `DOCKING`).

### CSS (`src/Application/Deck/View/deck.css`)

1. Insert after the `gear-art` rules (after `deck-button > button[data-state="retracting"] gear-art-motion { ... }`, before `operator-art`):

```css
request-art {
  container-type: size;
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  pointer-events: none;
}

request-art-glyph {
  display: block;
  inline-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh));
  block-size: calc(var(--tile-art-scale) * min(100cqw, 100cqh));
  background-color: var(--operator-inactive-color);
  mask-position: center;
  mask-repeat: no-repeat;
  mask-size: contain;
}
```

2. Insert after the `[data-button-type="operator-mode-salvage"]` mask rule (before `fuel-art`):

```css
[data-button-type="landing-request"] request-art-glyph,
[data-button-type="landing-request"] picker-icon {
  mask-image: url("/icons/hud_message_bubble_atc.svg");
}

[data-button-type="docking-request"] request-art-glyph,
[data-button-type="docking-request"] picker-icon {
  mask-image: url("/icons/icon_common_mode_scm_doc.svg");
}
```

No other CSS change: no transform on `request-art` or the glyph (the size is `calc(scale * min(100cqw, 100cqh))` like `fuel-dial` and `deck-offline-arc`, so `getBoundingClientRect()` equals the layout size), no new token, no default for `--operator-mode-color` (the request tiles carry no `data-state`; the glyph reads `--operator-inactive-color`, the neutral state colour, directly).

### Measured facts (real `deck.css` + Saira Condensed, interactive `<button>` DOM, Chromium 161 / Playwright 1.66.1)

| Fact | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| content box (`button-face-content`) | 98.844 x 89.172 px | 252.703 x 236.547 px |
| `<request-art>` box (= content box) | 98.844 x 89.172 px | 252.703 x 236.547 px |
| `<request-art-glyph>` square | 75.781 px | 201.063 px |
| glyph centre offset in the content | <= 0.01 px | <= 0.01 px |
| content scroll == client (width / height) | 99/99, 89/89 | 253/253, 237/237 |
| glyph computed `background-color` | `rgb(159, 176, 194)` | `rgb(159, 176, 194)` |
| offline art box (`deck-offline-art`, glyph) | 84.017 x 61.399 px | 214.798 x 172.935 px |
| offline art colour / mask | `rgb(169, 182, 196)`, `/icons/<icon>` | same |
| picker icon (`picker-icon`) | 20 x 20 px | 30.39 x 30.39 px |
| picker option `Request Landing` / `Request Docking` | 49.56 px high (two-line label, like the operator options), no overflow | 49.58 px high, no overflow |

Contrast on the committed glass model (`support/contrast.ts`, `contrastOnGlass(colour, { tileOpacity: 1, sheened })`): glyph slate `#9fb0c2` 7.42:1 sheened (worst case) and 7.80:1 un-sheened; the tile cyan ring `#4db8ff` 7.54:1 sheened. Test thresholds stay `MIN_GRAPHIC_CONTRAST = 3` / `MIN_TEXT_CONTRAST = 4.5`; do not pin a ratio, assert the threshold with the helper.

### Unit tests

- `requestAndPortCatalog.test.ts`: `EXPECTED_REQUEST_ENTRIES: readonly RequestEntry[]` gains `icon: 'hud_message_bubble_atc.svg'` (landing) and `icon: 'icon_common_mode_scm_doc.svg'` (docking); the `UNLOCK_ALL_PORTS_ENTRY` deepEqual gains `icon: null`; the `REQUEST_ENTRIES[0]` deepEqual in the "builds its entries without a document" test gains the landing icon; add one assertion that every request-icon matches `/^[a-z0-9_]+\.svg$/` (the offline-glyph pattern) and that the two icons differ. All other tests (counts, frozen, lookup, throw message) stay.
- `createDeckButtonRegistry.test.ts`: the request-plugins test (lines 118-132) is retitled (for example `registers one request plugin per catalog entry with its metadata, catalog icon, glyph offline art and the type as command`) and asserts `plugin.icon === entry.icon` and `assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: entry.icon })` instead of `null`; the unlock-all-ports test (lines 134-145) stays unchanged (`icon null`, `offlineArt null`). `EXPECTED_PLUGIN_TYPES` and the other tests stay.

### Shared picker pins (automatic through `icon`)

- `test/functional/picker-harness.spec.ts` lines 84-85: `{ type: 'landing-request', title: 'Request Landing', icon: 'hud_message_bubble_atc.svg' }` and `{ type: 'docking-request', title: 'Request Docking', icon: 'icon_common_mode_scm_doc.svg' }`; line 86 (`unlock-all-ports`) stays `icon: null`. Everything else derives from `PRODUCTION_OPTIONS` (the report expectation computes `iconCount 0/1`, `iconMaskPath /icons/<icon>`, `iconAriaHidden 'true'`).
- `test/functional/story-8-acceptance.spec.ts` lines 216-217: the same two icons; line 218 stays `icon: null`. `SHARED_PICKER_OPTIONS = [...PRODUCTION_OPTIONS, EMPTY_OPTION]` and both picker tests (harness picker and shared-deck picker) follow automatically; `readPickerOptions` now finds a `<picker-icon>` with a CSS mask for the two request options. No other story-8 pin changes (`INTERACTIVE_PLUGINS`, `SHARED_TAB_CAPTIONS`, `SHARED_LAYOUT_TYPES`, `servedIcons` stay: no request tiles are rendered there and the picker never pins `servedIcons`).

### Support (`test/functional/support/deckViewPage.ts`)

- Export `REQUEST_ART_TAG = 'request-art'` and `REQUEST_ART_GLYPH_TAG = 'request-art-glyph'` next to the other art tag constants.
- `readTileFit` (lines 602-665): add `${REQUEST_ART_TAG}` to `artSelector` and `${REQUEST_ART_GLYPH_TAG}` to `glyphSelector`. The report fields (`art`, `artTag`, `glyph`) then carry the request art and glyph boxes; `expectContentFits`, `expectValuesInsideContent` and `expectDialFitsContent` stay unchanged (the absolute art never overflows the content, pinned by the scroll assertions). Do not change `readTileLook`, `expectArtRootBox` or `readOfflineArt`; no other spec passes request tiles into them.

### `test/functional/request-and-port-harness.spec.ts`

Reuse the local `readRequestTile`; extend `RequestTileSelectors` with `artTag: string` and `glyphTag: string` (values `REQUEST_ART_TAG`, `REQUEST_ART_GLYPH_TAG`), and `RequestTileReport` + the reader with `artCount: number` (`root.querySelectorAll(artTag).length`), `artChildTags: readonly string[]` (local names of the first art's children, `[]` when no art), `glyphAriaHidden: string | null`, `glyphMaskImage: string | null` (computed `maskImage` of the first glyph inside the first art), `glyphColour: string | null` (computed `backgroundColor` of that glyph). Import `maskImagePath` and `sameFrame` from `./support/deckViewPage.js`, `BOX_TOLERANCE_PX` and `isInside` from `./support/deckPage.js` and `TILE_ART_SCALE` (only if used) from `./support/deckLook.js`. New local constants: `LANDING_ICON = 'hud_message_bubble_atc.svg'`, `DOCKING_ICON = 'icon_common_mode_scm_doc.svg'`, `GLYPH_COLOUR = 'rgb(159, 176, 194)'`, `OFFLINE_ART_COLOUR = 'rgb(169, 182, 196)'`, `GLYPH_SIZE_PINS: Readonly<Record<number, number>> = { 1080: 75.781, 2700: 201.063 }`, `OFFLINE_ART_BOX_PINS: Readonly<Record<number, { width: number; height: number }>> = { 1080: { width: 84.017, height: 61.399 }, 2700: { width: 214.798, height: 172.935 } }`, and an icon per trigger tile (e.g. add `icon` to the `CommandTile` entries or a `requestIconOf(type)` lookup: landing / docking / `null` for unlock).

Rename the tests to the story's current AC numbering and add the new AC 2 test (the story now has seven ACs; AC 2 is the tile glyph):

| Old title | New title |
| --- | --- |
| `AC 1: assigns the three new buttons through the picker and renders their tiles` | unchanged `AC 1: ...` |
| (new) | `AC 2: the request tiles show the catalog glyph centred in the content, decorative and in the neutral state colour` |
| `AC 2: a trusted tap sends the button's command word and shows no warning on acceptance` | `AC 3: ...` |
| `AC 3: a refused action shows the warning and keeps the tile state` | `AC 4: ...` |
| `AC 4: the unlock tile is active when locked and inactive when unlocked or missing` | `AC 5: ...` |
| `AC 5: while offline the tiles show caption and OFFLINE without image and send nothing` | `AC 6: while offline the request tiles keep their glyph in grey and the unlock tile shows no image and send nothing` |
| `AC 6: captions and values fit one line at both viewports` | `AC 7: captions, values and glyphs fit inside the tile at both viewports` |
| `AC 6: focus and keyboard behave like the other interactive buttons` | `AC 7: focus and keyboard behave like the other interactive buttons` |

Test changes (all other assertions in those tests stay):

1. **AC 1**: `expectNewOption(reports, type, title, icon)` gains the icon parameter; the expected report is `iconCount: icon === null ? 0 : 1`, `iconMaskPath: icon === null ? null : '/icons/' + icon`, `iconAriaHidden: icon === null ? null : 'true'` (landing/docking pass their icon, unlock passes `null`). The Empty option literal stays `iconCount: 0, iconMaskPath: null, iconAriaHidden: null`. In the tile loop: `report.buttonType` is now the tile's own type for the two triggers (`tile.type`) and stays `null` for the unlock tile; the trigger content is no longer empty - replace the `toHaveText('')` claim with `artCount === 1` and keep `BUTTON_FACE_VALUE_TAG` count `0`; `values` `[]`, `state` `null`, `accessibleName` = caption and the look assertions stay.
2. **AC 2 (new, both viewports)**: `openDeckViewHarness`, `harness.send(onlineSnapshot(INITIAL_REVISION))`; for each trigger tile: root `data-button-type` = `tile.type`, no `data-state`, `aria-label` = caption; `report.artCount === 1`, `report.artChildTags` equals `['request-art-glyph']`, `report.glyphAriaHidden === 'true'`, `report.values` `[]`; `readTileFit(slot, ROOT_SELECTOR)`: `fit.artTag === REQUEST_ART_TAG`, `fit.art` and `fit.glyph` not null (guard with a local `requireBox` helper that throws when null), `sameFrame(fit.art, fit.content, BOX_TOLERANCE_PX)` is true, `expectClose(fit.glyph.width, GLYPH_SIZE_PINS[viewport.size.width], ...)` and the same for height, the glyph centre (`glyph.x + glyph.width / 2`, `glyph.y + glyph.height / 2`) is within `BOX_TOLERANCE_PX` of the content centre, `isInside(fit.glyph, fit.content, BOX_TOLERANCE_PX)` is true; `maskImagePath(report.glyphMaskImage ?? '')` equals `/icons/${tile.icon}`; `report.glyphColour === GLYPH_COLOUR`; `expectContrast(report.glyphColour ?? '', report.surface, MIN_GRAPHIC_CONTRAST, true, label)`; the unlock slot shows `artCount === 0`, `fit.artTag === null`, `buttonType === null`. Then send `onlineSnapshot(INITIAL_REVISION + 1, { doorsLocked: true })`, assert the unlock tile is `active` and both trigger glyphs keep `glyphColour === GLYPH_COLOUR` with no `data-state` (the neutral colour does not depend on the unlock state).
3. **AC 6 (was AC 5)**: split the offline expectations by tile: trigger tiles show one `deck-offline-art` (`art.count === 1`, `art.kind === 'glyph'`, `art.ariaHidden === 'true'`, `art.role === null`, `art.pointerEvents === 'none'`, `art.backgroundColor === OFFLINE_ART_COLOUR`, `maskImagePath(art.maskImage ?? '') === '/icons/' + tile.icon`, `art.maskPosition === '50% 50%'`, `art.maskRepeat === 'no-repeat'`, `art.maskSize === 'contain'`, `art.text === ''`, `art.childTags` `[]`, `art.buttonCount === 0`, `art.focusableCount === 0`, `art.box` not null and width/height within `BOX_TOLERANCE_PX` of `OFFLINE_ART_BOX_PINS[viewport.size.width]`); the unlock tile still has `count === 0` and no `deck-offline-art`. `expectOfflineTile(page, tile)` gains the expected icon (or branches on the unlock tile) and keeps the banner text `${caption} OFFLINE`, no `deck-button`, no `button`, no `button-face`. In the offline reassignment part, first pick `docking-request` for the landing slot (`LANDING` -> `DOCKING` while offline), send the offline snapshot and assert slot 0 shows `DOCKING OFFLINE` with one grey glyph masked `/icons/icon_common_mode_scm_doc.svg` (the previous landing mask is gone; the expected PUT list gains that pick first), then continue with the existing `quantum-travel` pick and its "no art" assertions. Tap-inertness, tab/focus and connect-back assertions stay.
4. **AC 7 (was AC 6 fit)**: in the fit loop add for each trigger tile: `fit.artTag === REQUEST_ART_TAG`, `fit.art` not null and `sameFrame(fit.art, fit.content, BOX_TOLERANCE_PX)`, `fit.glyph` not null, square = `GLYPH_SIZE_PINS[viewport.size.width]` (both axes, `expectClose`), `isInside(fit.glyph, fit.content, BOX_TOLERANCE_PX)`, glyph mask path and `GLYPH_COLOUR` (from `readRequestTile`); the unlock tile asserts `fit.artTag === null`. The caption/value width pins (`TEXT_WIDTH_PINS`), `expectContentFits`, `expectValuesInsideContent`, `expectTileGeometry`, the ring/accent/colour assertions and the contrast checks stay unchanged.
5. **AC 7 (was AC 6 focus)**: only the title changes.

Result: 8 tests x 2 viewports = 16 tests (was 14).

### `test/functional/story-10-acceptance.spec.ts`

Mirror the harness edits with the real servers:

- Constants: `LANDING_ICON`, `DOCKING_ICON`, `GLYPH_COLOUR`, `OFFLINE_ART_COLOUR`, `GLYPH_SIZE_PINS`, `OFFLINE_ART_BOX_PINS` as above; `NEW_OPTIONS` becomes `readonly (readonly [string, string, string | null])[]` with the landing icon, the docking icon and `null` for unlock-all-ports; `optionReport(optionType, text, icon: string | null)` returns `iconCount: icon === null ? 0 : 1`, `iconMaskPath: icon === null ? null : '/icons/' + icon`, `iconAriaHidden: icon === null ? null : 'true'` (the Empty call and the new-options call pass the third argument).
- Extend the local `readRequestTile` and its selectors/report with the same `artCount`, `artChildTags`, `glyphAriaHidden`, `glyphMaskImage`, `glyphColour` fields; import `REQUEST_ART_TAG`, `REQUEST_ART_GLYPH_TAG`, `maskImagePath`, `sameFrame` from `./support/deckViewPage.js`.
- Test titles renumbered exactly as in the harness table (the refused-action test keeps its position after the viewport loop and becomes `AC 4: ...`, the unlock test becomes `AC 5: ...`, the offline test `AC 6: ...`, the fit test `AC 7: ...`).
- **AC 1**: title `AC 1: the assignment picker lists the landing, docking and unlock-all-ports buttons with their titles and icons`; the `newReports` expectation uses the icons; the rest of the picker layout loop stays (it now also proves the two-icon options show no text overflow).
- **AC 2 (new, both viewports, `REQUESTS_DECK_URL` 8439)**: for each trigger tile: root `data-button-type` = `tile.type`, `aria-label` = caption, no `data-state`, `values` `[]`, `artCount === 1`, `artChildTags` `['request-art-glyph']`, `glyphAriaHidden === 'true'`; `readTileFit` -> `artTag === REQUEST_ART_TAG`, `sameFrame(fit.art, fit.content, BOX_TOLERANCE_PX)`, `fit.glyph` square = `GLYPH_SIZE_PINS[viewport.size.width]`, glyph centred in the content (within `BOX_TOLERANCE_PX`) and `isInside(fit.glyph, fit.content, BOX_TOLERANCE_PX)`; `maskImagePath(report.glyphMaskImage ?? '') === '/icons/' + tile.icon`; `report.glyphColour === GLYPH_COLOUR`; `expectContrast(report.glyphColour ?? '', report.surface, MIN_GRAPHIC_CONTRAST, true, label)`; the unlock tile shows no `request-art` (`artCount === 0`), `buttonType === null`, `fit.artTag === null`; `expectLayoutInsideViewport(await measureLayout(page))`.
- **AC 6 (was AC 5, 8440)**: trigger tiles assert the offline glyph contract (`deck-offline-art` count 1, `kind 'glyph'`, `ariaHidden 'true'`, `backgroundColor` `rgb(169, 182, 196)`, mask path `/icons/<icon>`, `maskPosition '50% 50%'`, `maskRepeat 'no-repeat'`, `maskSize 'contain'`, `text ''`, `childTags []`, box pins `84.017 x 61.399` / `214.798 x 172.935`); the unlock tile keeps `count === 0` and no `deck-offline-art`; the band span, caption-inside-tile, word-on-one-line, opacity 0.55, no-button/no-focusable and zero-action assertions stay.
- **AC 7 (was AC 6, 8439 + harness)**: add the glyph fit assertions for the triggers (and `fit.artTag === null` for unlock) as in the harness fit test; all caption/value pins, ring/accent/look/contrast assertions stay.
- Result: 6 in-loop tests x 2 viewports + the refused-action test at the default viewport = 13 tests (was 11).

Total Story 10 functional tests after this task: harness 16 + acceptance 13 = 29 (was 25); 58 with `--repeat-each=2`.

### Constraints

- No comments in source code or tests; no `test.skip`; no fixed timeouts beyond the existing constants.
- Only the files listed under "Files to create / change" change; keep the existing helper names and message style.
- Delete nothing from the existing assertions except the three replaced claims: the triggers' "empty content" claim (`toHaveText('')`), the "no icon" picker claims, and the triggers' "no offline art" / `report.buttonType` null claims.

## Verification

Run from the repository root after Task 60 is delivered:

1. `npm run typecheck` -> clean (all five tsc projects and the Core import check).
2. `npm test` -> the unit suite is green; the catalog test pins the two icons and the unlock `null`, the registry test pins `icon === entry.icon` and the glyph `offlineArt` for the two requests and `null` for unlock.
3. `npm run build:site` -> `dist/site/icons/` holds both new SVGs and `LICENSE.md`.
4. `npm run build:harness` -> rebuilds the harness bundles used by `openDeckViewHarness`.
5. `npx playwright test test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 16 + 13 = 29 tests pass at both viewports.
6. `npx playwright test test/functional/picker-harness.spec.ts test/functional/story-8-acceptance.spec.ts` -> both pass unchanged in count (25-option lists with `picker-icon` on the two request rows); `readPickerOptions` raises no `Unexpected computed mask image: "none"`.
7. `npx playwright test --repeat-each=2 test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 58 passes.
8. `npm run test:functional` -> the complete functional suite is green (no other spec touched; the shared layout and the other servers are unchanged).
9. Mutation checks (each must make a test fail; revert after):
   - remove `face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, this.type)` in `RequestPlugin.create` -> AC 2 mask assertions and the picker icon mask fail (`readPickerOptions` throws `Unexpected computed mask image: "none".`);
   - drop one of the two per-type mask rules -> the same failure for that type;
   - set `background-color: var(--button-muted-color)` (or any non-slate colour) on `request-art-glyph` -> AC 2 `glyphColour` assertion fails;
   - remove `--tile-art-scale` from the glyph size (`min(100cqw, 100cqh)`) -> `GLYPH_SIZE_PINS` fail (89.172 vs 75.781);
   - remove `aria-hidden` from `request-art-glyph` -> AC 2 `glyphAriaHidden` fails;
   - change the landing catalog icon to `icon_common_landing_gear.svg` -> the picker icon mask path, the tile glyph mask path and the offline glyph mask path assertions fail;
   - set `offlineArt: null` on `RequestPlugin` (cast to satisfy the type) -> AC 6 offline glyph assertions fail.

## Definition of Done

- [x] `RequestAndPortEntry.icon` is `hud_message_bubble_atc.svg` (landing), `icon_common_mode_scm_doc.svg` (docking) and `null` (unlock-all-ports); `RequestEntry` narrows the two request entries to `icon: string`; `RequestPlugin` exposes `icon: string` and the glyph `offlineArt: OfflineArt`; `UnlockAllPortsPlugin` stays iconless and art-free.
- [x] `RequestPlugin.create` sets `data-button-type` on the root and appends `<request-art><request-art-glyph aria-hidden="true">`; the triggers keep no `data-state`, no value, no `aria-pressed`, no `aria-live`.
- [x] `deck.css` holds the `request-art` / `request-art-glyph` rules (`pointer-events: none` on the art, neutral `--operator-inactive-color` glyph, `calc(var(--tile-art-scale) * min(100cqw, 100cqh))` square) and the two per-type mask rules for tile glyph and picker icon; no other CSS change.
- [x] Unit tests updated (`requestAndPortCatalog.test.ts`, `createDeckButtonRegistry.test.ts`); picker pins updated (`picker-harness.spec.ts`, `story-8-acceptance.spec.ts`).
- [x] `support/deckViewPage.ts` exports `REQUEST_ART_TAG` / `REQUEST_ART_GLYPH_TAG` and `readTileFit` reports the request art and glyph boxes.
- [x] Both Story 10 specs carry the 7-AC numbering, the new AC 2 glyph tests and the offline/fit glyph assertions; harness 16 tests, acceptance 13 tests; no `test.skip`, no comments.
- [x] `npm run typecheck`, `npm test`, `npx playwright test` on the four affected specs, the `--repeat-each=2` run and the full `npm run test:functional` pass.
- [x] The seven mutation checks fail as described (see the mutation deviations in `## Implementation Notes`).
- [x] No file outside the ownership list changed.

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `9d71383`, not committed. Exactly the ten files of the ownership list changed (`git status --short`: 10 `M`), `git diff --check` clean, no `grep` hit for comments in the added code.

### Files

- `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.ts`: `RequestAndPortEntry` gains `readonly icon: string | null`; new narrowed `export interface RequestEntry extends RequestAndPortEntry { readonly icon: string }`; `RequestEntrySource` is the 4-tuple `readonly [ButtonTypeId, string, string, string]`, `REQUEST_ENTRY_SOURCES` carries `hud_message_bubble_atc.svg` (landing) and `icon_common_mode_scm_doc.svg` (docking); `createEntry` returns a frozen `RequestEntry` copying `icon`; `REQUEST_ENTRIES: readonly RequestEntry[]`; `UNLOCK_ALL_PORTS_ENTRY` gains `icon: null`; `REQUEST_BUTTON_TYPES` and the default `requestAndPortEntryFor(type): RequestAndPortEntry` unchanged.
- `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.test.ts`: `EXPECTED_REQUEST_ENTRIES: readonly RequestEntry[]` with the two icons; unlock deepEqual gains `icon: null`; new test `the two request icons are distinct svg file names` (both match `/^[a-z0-9_]+\.svg$/`, `Set` size 2); the `REQUEST_ENTRIES[0]` literal in `the catalog module builds its entries without a document` gains the landing icon.
- `src/Application/Deck/View/Buttons/RequestAndPort/RequestPlugin.ts`: constructor takes `RequestEntry`; `readonly icon: string = entry.icon`; `readonly offlineArt: OfflineArt = { kind: 'glyph', icon: entry.icon }`; `create(host)` creates the interactive face, `face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, type)`, `face.content.append(createRequestArt())`, `aria-label`, `host.append`; module function `createRequestArt()` builds `<request-art><request-art-glyph aria-hidden="true">`; new constants `REQUEST_ART_TAG_NAME`, `REQUEST_ART_GLYPH_TAG_NAME`, `BUTTON_TYPE_ATTRIBUTE`, `ARIA_HIDDEN_ATTRIBUTE`, `ARIA_HIDDEN_VALUE`. `update()` stays empty, `destroy()` removes the root.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`: request test retitled `registers one request plugin per catalog entry with its metadata, catalog icon, glyph offline art and the type as command`, asserts `plugin.icon === entry.icon` and `assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: entry.icon })`; unlock-all-ports test unchanged.
- `src/Application/Deck/View/deck.css` (+29 lines, 22660 -> 23430 B): `request-art` + `request-art-glyph` inserted between the gear-art rules (`retracting` motion) and `operator-art`; the two per-type rules `[data-button-type="landing-request"|"docking-request"] request-art-glyph, picker-icon` inserted after the `operator-mode-salvage` rule and before `fuel-art`; no transform, no new token, no `--operator-mode-color` default.
- `test/functional/support/deckViewPage.ts`: exports `REQUEST_ART_TAG = 'request-art'` and `REQUEST_ART_GLYPH_TAG = 'request-art-glyph'` next to the other art tag constants; `readTileFit` `artSelector` gains `REQUEST_ART_TAG`, `glyphSelector` gains `REQUEST_ART_GLYPH_TAG`; `readTileLook`, `expectArtRootBox`, `readOfflineArt` untouched.
- `test/functional/picker-harness.spec.ts` and `test/functional/story-8-acceptance.spec.ts`: the landing and docking rows of `PRODUCTION_OPTIONS` carry their icons; unlock-all-ports stays `icon: null`.
- `test/functional/request-and-port-harness.spec.ts`: `RequestTileSelectors` + `artTag`/`glyphTag`, `RequestTileReport` + `artCount`, `artChildTags`, `glyphAriaHidden`, `glyphMaskImage`, `glyphColour`, `CommandTile` + `icon`, constants `LANDING_ICON`, `DOCKING_ICON`, `GLYPH_COLOUR`, `OFFLINE_ART_COLOUR`, `GLYPH_SIZE_PINS`, `OFFLINE_ART_BOX_PINS`; titles per the 7-AC table; new AC 2 test; AC 1 `expectNewOption(reports, type, title, icon)`, `buttonType` = tile type for triggers / `null` for unlock, trigger `artCount === 1` instead of empty content; AC 6 (`AC 6: while offline the request tiles keep their glyph in grey and the unlock tile shows no image and send nothing`) `expectOfflineTile(page, tile, viewport)` with the offline-glyph contract and the landing -> docking grey-glyph swap before the QDRIVE pick; AC 7 fit loop with `fit.artTag === REQUEST_ART_TAG`, `sameFrame(fit.art, fit.content)`, glyph size pins, `isInside`, mask path and `GLYPH_COLOUR`, unlock `fit.artTag === null`; focus test retitled `AC 7`. 8 tests x 2 viewports = 16.
- `test/functional/story-10-acceptance.spec.ts`: `CommandTile` + `icon`, `NEW_OPTIONS: readonly (readonly [string, string, string | null])[]`, `optionReport(optionType, text, icon)`, selector/report/reader extension mirroring the harness, titles renumbered (AC 1 `... with their titles and icons`, new AC 2, AC 3 tap, AC 4 refused outside the loop, AC 5 unlock, AC 6 offline, AC 7 fit), offline glyph contract, fit glyph assertions; 6 in-loop x 2 viewports + refused at the default viewport = 13.

### Deviations and notes

- Mutation 1 (`face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, this.type)` removed): caught by AC 2 at the `toHaveAttribute(BUTTON_TYPE_ATTRIBUTE)` assertion on both viewports (expected `landing-request`, received `null`) before reaching the mask assertion. The picker icon mask is not affected: `DeckPickerView.createPluginOption` sets `data-button-type` on the option `<button>` itself, so `[data-button-type="landing-request"] picker-icon` still matches; `picker-harness` test 1 passes.
- Mutation 6 (landing catalog icon -> `icon_common_landing_gear.svg`): the two AC 6 offline-glyph mask assertions fail (expected `/icons/hud_message_bubble_atc.svg`, received `/icons/icon_common_landing_gear.svg`); AC 1 and AC 2 pass because the CSS mask rules and the spec literals stay `hud_message_bubble_atc.svg` (the catalog icon drives only the offline glyph's `--offline-art-icon` inline URL; the tile glyph mask comes from the static CSS rule).
- Titles not fixed by the table: acceptance AC 6 uses the harness offline title wording and the acceptance AC 7 fit title reads `AC 7: the three captions and the request glyphs fit inside the tile content at both viewports with the deck look and contrast`.
- The offline reassignment now sends the extra docking snapshot at `INITIAL_REVISION + 1` and the QDRIVE replacement at `INITIAL_REVISION + 2`; the reconnect online snapshot moved from `INITIAL_REVISION + 2` to `INITIAL_REVISION + 3`.
- First `npm test` hit the known ephemeral-port flake in `NodeWebServer.stream.test.js` (`stop closes connected clients`, port 6000); immediate rerun 528/528.
- During the mutation and repeat runs another process in the shared tree ran `npm run build`/`build:server`, which wipes `build/` and removes `build/harness`; the first `--repeat-each=2` attempt failed 4 acceptance tests with `ENOENT build/harness/deck-view-harness.js`; after rebuilding the harness the same run was 58 passed (known shared-tree collision, not a task defect).

### Verification (measured on the working tree)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> 528 tests, 528 pass, 0 fail, 0 skipped (527 + the new catalog test).
- `npm run build` + `npm run build:harness` -> exit 0; `dist/site/deck.css` 22660 -> 23430 B, `dist/site/deck.js` 35621 -> 35990 B, `build/harness/deck-view-harness.js` 35218 -> 35587 B, `build/harness/live-state-harness.js` 9002 B unchanged; `dist/site/icons/` holds `hud_message_bubble_atc.svg` (887 B), `icon_common_mode_scm_doc.svg` (1181 B) and `LICENSE.md` (5840 B).
- `npx playwright test test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 29 passed (16 + 13).
- `npx playwright test test/functional/picker-harness.spec.ts test/functional/story-8-acceptance.spec.ts` -> 42 passed (counts unchanged; the two request rows carry `<picker-icon>` masks, no `Unexpected computed mask image: "none".`).
- `npx playwright test --repeat-each=2 test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 58 passed.
- `npm run test:functional` -> 525 passed / 0 skipped / 0 failed (2.5 min; 521 + 4 new AC 2 tests); `build/playwright-layouts` absent after the run.
- Measured by the AC 2 / AC 7 assertions (`BOX_TOLERANCE_PX` 0.5): request glyph square 75.781 px at 1080 x 490 and 201.063 px at 2700 x 1224; `<request-art>` box = content box; glyph centre within 0.5 px of the content centre; glyph colour `rgb(159, 176, 194)` at both viewports and while the unlock tile is active; contrast via `support/contrast.ts` `contrastOnGlass(colour, { tileOpacity: 1, sheened })` -> 7.42:1 sheened (worst case) / 7.80:1 un-sheened (probed with Node 24 type stripping on the TS helper). Offline glyph box 84.017 x 61.399 px / 214.798 x 172.935 px, colour `rgb(169, 182, 196)`, mask `/icons/<icon>`, position `50% 50%`, repeat `no-repeat`, size `contain`; offline contrast 3.20:1 at slot opacity 0.55 sheened and 7.98:1 in edit mode. Picker icons: one `<picker-icon aria-hidden="true">` on Request Landing and Request Docking with mask `/icons/hud_message_bubble_atc.svg` / `/icons/icon_common_mode_scm_doc.svg`, none on Unlock All Ports.
- Mutation checks (each reverted afterwards, final tree rebuilt and re-verified): 1 caught (AC 2 `data-button-type`), 2 caught (AC 2 both viewports and `picker-harness` test 1: `Unexpected computed mask image: "none".`), 3 caught (AC 2 glyph colour `rgb(125, 139, 153)` vs `rgb(159, 176, 194)`), 4 caught (AC 2 glyph width off by 13.39 px / 35.48 px against the pins), 5 caught (AC 2 `glyphAriaHidden` null vs `"true"`), 6 caught (AC 6 offline glyph mask path), 7 caught (AC 6 `one offline glyph` 1 vs 0).

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: working tree on `9d71383` (13 modified files: the 10 code/test files of the ownership list + this Task document, `docs/StarControl/MobileDeck/MobileDeck.feature.md`, `.agent/MEMORY.md`); diff range `9d71383..working tree`
- Verification:
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfig projects)
  - `npm test` -> 528 tests, 528 pass, 0 fail, 0 skipped
  - `npm run build` -> exit 0; `dist/site/deck.css` 23430 B, `dist/site/deck.js` 35990 B; `dist/site/icons/` holds `hud_message_bubble_atc.svg` (887 B), `icon_common_mode_scm_doc.svg` (1181 B), `LICENSE.md` (5840 B)
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 35587 B, `build/harness/live-state-harness.js` 9002 B
  - `npx playwright test request-and-port-harness story-10-acceptance` -> 29 passed (16 + 13)
  - `npx playwright test picker-harness story-8-acceptance` -> 42 passed
  - `npx playwright test --repeat-each=2 request-and-port-harness story-10-acceptance` -> 58 passed (the reported `build/` collision did not reproduce on a clean tree)
  - `npm run test:functional` -> 525 passed, 0 skipped; `build/playwright-layouts` absent afterwards; root `starcontrol-layout.json` is the pre-existing gitignored manual residue, not staged
  - `git diff --check` clean; added lines contain no comments and no `test.skip` / `.only`; `package.json` untouched (no new dependency)

### Architecture

Compliant. The change stays in the `Application/Deck/View` layer and its tests; no Core, Infrastructure, `CompositionRoot`, config or dependency file changed (`UnlockAllPortsPlugin`, `createDeckButtonRegistry.ts`, `DeckPickerView.ts`, `DeckSlotView.ts`, `ButtonPluginRegistry.ts`, `support/deckServers.ts`, `support/deckPage.ts`, `support/contrast.ts`, `support/deckLook.ts` untouched).

- `requestAndPortCatalog.ts`: `RequestAndPortEntry.icon: string | null`, narrowed `RequestEntry extends RequestAndPortEntry { icon: string }`, 4-tuple sources with `hud_message_bubble_atc.svg` / `icon_common_mode_scm_doc.svg`, frozen entries, `UNLOCK_ALL_PORTS_ENTRY.icon: null`, default export `requestAndPortEntryFor` returning `RequestAndPortEntry` - pure, no DOM, as contracted.
- `RequestPlugin.ts`: implements `ButtonPlugin` with `icon: string` and `offlineArt: OfflineArt = { kind: 'glyph', icon }`, `command = type`; `create(host)` sets `data-button-type` on the face root (same as `OperatorModePlugin.ts:44`) and appends `<request-art><request-art-glyph aria-hidden="true">` to the face content; the sibling module helper `createRequestArt` mirrors `createOperatorArt`; `update()` stays empty and the root carries no `data-state`, no value, no `aria-pressed`, no `aria-live`; default export.
- `deck.css`: `request-art` (container, absolute inset 0, grid centred, `pointer-events: none`) and `request-art-glyph` (`calc(var(--tile-art-scale) * min(100cqw, 100cqh))` square, `--operator-inactive-color`, mask centre/no-repeat/contain) sit between the `gear-art` motion rules and `operator-art`; the two per-type mask rules sit after `operator-mode-salvage` and before `fuel-art`; both selector halves of each rule are scoped by `data-button-type`; no transform, no new token, no `--operator-mode-color` default; no generic `[data-button-type]` rule in `deck.css` is widened by the new root attribute.
- Tests: unit pins stay beside the code; `support/deckViewPage.ts` exports `REQUEST_ART_TAG` / `REQUEST_ART_GLYPH_TAG` and extends only the `readTileFit` selectors; the two Story 10 specs carry the 7-AC numbering, the new AC 2 tests, the offline-glyph contract and the fit glyph assertions; harness 8 x 2 = 16, acceptance 6 x 2 + 1 = 13.

The disclosed deviations were checked in the tree and hold: dropping `setAttribute(BUTTON_TYPE_ATTRIBUTE, type)` fails the AC 2 attribute assertion before the mask check, and the picker mask does not depend on the tile root because `DeckPickerView.createPluginOption` (`DeckPickerView.ts:181`) sets `data-button-type` on the option `<button>`; a catalog-only icon change fails only the AC 6 offline-glyph mask assertions because the online tile and picker masks are static CSS and only the offline glyph reads the catalog icon (same split as the operator modes); the acceptance AC 6 title, the AC 7 title wording and the offline-swap revision bumps (`+1` docking, `+2` QDRIVE, `+3` reconnect) match the code; the `--repeat-each=2` failure was a shared-tree `build/` wipe, not a task defect.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests | `test/functional/story-10-acceptance.spec.ts:664` | Fit test title reads `AC 7: the three captions and the request glyphs fit inside the tile content ...` although it also pins the `ACTIVE` / `INACTIVE` value widths, and it deviates from the Task's title table (`AC 7: captions, values and glyphs fit inside the tile at both viewports`). Disclosed in the notes. | Name the values in the title at the next touch, as the harness twin does. |
| 2 | Nit | Tests / DRY | `test/functional/picker-harness.spec.ts:84-86` | The request rows keep literal icon names while the neighbouring operator and fuel rows derive from the catalog (`OPERATOR_MODE_ENTRIES.map(...)`, `FUEL_ENTRIES.map(...)`), so the two icon file names are maintained in the catalog, `deck.css` and four spec files. Task-prescribed literals; same class as the Task 59 helper-duplication follow-up. | Fold into the existing Task 59 test-hygiene follow-up (e.g. derive the request rows from `REQUEST_ENTRIES`). |
| 3 | Nit | Docs accuracy | `docs/StarControl/MobileDeck/Tasks/61-RequestButtonGlyphs.task.md` (Implementation Notes, Files paragraph) | The notes say "`git status --short`: 10 `M`" while the tree has 13 modified files (the 10 code/test files plus this Task document, `MobileDeck.feature.md` and `.agent/MEMORY.md`). | Say "ten code/test files"; the three docs are the workflow's own updates. |

### Risks

- Catalog icon vs static CSS mask rules can drift: only the offline glyph follows the catalog icon; a catalog-only or CSS-only mismatch fails one side of the tests, not the cross-check. Same pre-existing pattern as the nine operator modes. Low likelihood (both sides are pinned), low impact (wrong or missing glyph shape); reduce by deriving the spec expectations from the catalog or adding one cross-check assertion (Nit 2).
- Story AC 2 "the icon follows the existing active/neutral state colouring" is realised as neutral `--operator-inactive-color` only, because the request triggers carry no `data-state`; released as a recorded decision in the architecture and pinned by AC 2 (colour unchanged while the unlock tile is active). No action while the triggers stay stateless.
- Masked background art is hidden in OS forced-colors mode - the already recorded limitation for all deck art, not new to this task.

### Recommended actions

- Commit the working tree (10 code/test files + the three documentation files); nothing blocks the commit.
- Carry Nits 1-3 in the existing MobileDeck test-hygiene follow-up; no code change is required for this task.

### Open questions

- None that block the verdict. Not verified here and out of scope: the manual live game check (`ListTriggerableActions` / real taps for `v_atc_request`, `v_toggle_docking_request`, `v_unlock_all_ports`) and the upstream unlock-all-ports glyph, both already recorded as open follow-ups in MEMORY.
