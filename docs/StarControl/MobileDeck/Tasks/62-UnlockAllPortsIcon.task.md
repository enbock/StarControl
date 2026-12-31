# Task-62 — Unlock-all-ports icon, tile glyph stack and pins

Contract version: v3

## Objective

Give the unlock-all-ports tile the game's unlock glyph end to end: the upstream icon asset with provenance, the catalog `icon` for all three entries (so `RequestAndPortEntry.icon` becomes `string` and the `RequestEntry` narrowing disappears), the catalog-driven `UnlockAllPortsPlugin` with `data-button-type`, a shared `<request-art>` glyph layer and a persistent `<button-face-value>` word, the two-row content stack in `deck.css` that keeps the `ACTIVE`/`INACTIVE` word at its current size under the glyph, the state-coloured glyph (green when locked, slate otherwise), the picker icon and the grey offline glyph, plus the unit and functional pins. The tile keeps `data-state="active"|"inactive"`, the accessible names `UNLOCK PORTS ACTIVE` / `UNLOCK PORTS INACTIVE`, the value word and its `aria-label`; the two request tiles are unchanged in look and behaviour.

## Dependencies

- Tasks 57-61 are delivered (commits up to `db7df32`; `401575e` carries the updated Story 10 acceptance criteria for this change request).
- Existing code this task builds on: `src/Application/Deck/View/Buttons/RequestAndPort/{requestAndPortCatalog.ts,RequestPlugin.ts,UnlockAllPortsPlugin.ts,unlockAllPortsDisplay.ts}`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` (+ test), `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts`, `src/Application/Deck/View/deck.css` (`request-art`, `request-art-glyph`, the per-type mask rules, the `[data-state="active"]`/`[data-state="inactive"]` rules, the offline art rules), `src/Application/Deck/View/Icons/LICENSE.md` and its existing rows, `README.md` `## Assets`, `test/functional/support/deckViewPage.ts` (`REQUEST_ART_TAG`, `REQUEST_ART_GLYPH_TAG`, `readTileFit` with the request art/glyph selectors, `readOfflineArt`), `test/functional/{picker-harness,story-8-acceptance,request-and-port-harness,story-10-acceptance}.spec.ts`, and the Story document `docs/StarControl/MobileDeck/Stories/RequestAndPortButtons/RequestAndPortButtons.story.md` (AC 1 unlock icon, AC 2 all three tile glyphs, AC 5 unlock state, AC 6 three grey offline glyphs, AC 7 three icons fit).

## Size

M — one asset + provenance + README, the catalog/plugin refactor with the shared art helper, one CSS stack with two extra rules, and the unit and functional pin updates in both Story 10 specs.

## Progress

- [x] Done (2026-12-31)

## Implementation Instructions

### Files to create / change (target ownership)

- create `src/Application/Deck/View/Icons/icon_common_unlock_action.svg`
- modify `src/Application/Deck/View/Icons/LICENSE.md` (one provenance row)
- modify `README.md` (the `## Assets` sentence at line 90)
- create `src/Application/Deck/View/Buttons/RequestAndPort/requestArt.ts`
- create `src/Application/Deck/View/Buttons/RequestAndPort/requestArt.test.ts`
- modify `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.ts`
- modify `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.test.ts`
- modify `src/Application/Deck/View/Buttons/RequestAndPort/RequestPlugin.ts`
- modify `src/Application/Deck/View/Buttons/RequestAndPort/UnlockAllPortsPlugin.ts`
- modify `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`
- modify `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`
- modify `src/Application/Deck/View/deck.css`
- modify `test/functional/picker-harness.spec.ts`
- modify `test/functional/story-8-acceptance.spec.ts`
- modify `test/functional/request-and-port-harness.spec.ts`
- modify `test/functional/story-10-acceptance.spec.ts`

Do NOT change: `unlockAllPortsDisplay.ts`, `ButtonFace.ts` (keep `setFaceValues` for DecoupleToggle/QuantumTravel and its test), `DeckPickerView.ts`, `DeckSlotView.ts`, `ButtonPluginRegistry.ts`, `support/deckViewPage.ts`, `support/deckServers.ts`, `support/deckPage.ts`, `support/contrast.ts`, `support/deckLook.ts`, `support/stateSnapshots.ts`, `webpack.config.js`, `.gitattributes`, `playwright.config.ts`, `DeckCommands`, any Core/Infrastructure file, any DeckLook or other feature spec.

### Icon asset (byte-identical upstream copy)

- New `src/Application/Deck/View/Icons/icon_common_unlock_action.svg`: upstream `cig-oss/sc-stardeck-plugin` @ `a78d89f3fde474a4255421a9e4e1cbbc2064b661`, `tools/sc-icons/3-ship/v_unlock_all_ports__icon_common_unlock_action.svg` (the `assets.toml` curated glyph of `v_unlock_all_ports`), blob `8c0b5f286c33e705664d810f504f1ef3aacf10ad`, 781 bytes, viewBox `0 0 40 40`, `width="40px" height="40px"`, XML declaration + Illustrator 25.4.1 comment, 9 CRLF line endings, two white `#FFFFFF` even-odd paths (open padlock: shackle and the body outline, the body interior is a cutout of the same path, no background rect, no dark overlay shape), so a CSS `mask-image` reads the padlock alpha.
- Raw URL: `https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/3-ship/v_unlock_all_ports__icon_common_unlock_action.svg`. Copy the raw bytes straight to the target (`Invoke-WebRequest -UseBasicParsing -Uri <url> -OutFile src/Application/Deck/View/Icons/icon_common_unlock_action.svg` or `curl.exe -fsSL -o ...`); no editor, no `Set-Content`/`Out-File`, no re-encode; keep CRLF, XML declaration and comment.
- Verify `git hash-object --no-filters src/Application/Deck/View/Icons/icon_common_unlock_action.svg` = `8c0b5f286c33e705664d810f504f1ef3aacf10ad` and `git hash-object ...` (with filters) the same; the local name already matches `/^[a-z0-9_]+\.svg$/`. `LICENSE.md` and the CopyPlugin glob already cover it.
- `src/Application/Deck/View/Icons/LICENSE.md`: append one row at the end of the provenance table:
  ``| `icon_common_unlock_action.svg` | `cig-oss/sc-stardeck-plugin` | `a78d89f3fde474a4255421a9e4e1cbbc2064b661` | `tools/sc-icons/3-ship/v_unlock_all_ports__icon_common_unlock_action.svg` | `8c0b5f286c33e705664d810f504f1ef3aacf10ad` | unmodified copy |``
- `README.md` line 90: extend the parenthetical to `(the landing-gear icons, the operator-mode icons and the landing, docking and unlock-all-ports request icons)`. Keep the rest of the paragraph.

### Catalog (`requestAndPortCatalog.ts`)

All three entries now carry an icon, so the `string | null` union and the `RequestEntry` narrowing go away:

- `RequestAndPortEntry { type: ButtonTypeId; caption: string; title: string; icon: string }`; remove `RequestEntry`.
- `REQUEST_ENTRIES: readonly RequestAndPortEntry[]` (sources unchanged); `UNLOCK_ALL_PORTS_ENTRY: RequestAndPortEntry` gains `icon: 'icon_common_unlock_action.svg'`; `REQUEST_BUTTON_TYPES` and the default `requestAndPortEntryFor(type): RequestAndPortEntry` stay as built.

### Shared art layer (`requestArt.ts`)

Move the request glyph builder out of `RequestPlugin.ts` into a new module, imported by both request-ish plugins (the same `<request-art><request-art-glyph aria-hidden="true">` layer serves the two requests and the unlock tile; do not rename the elements):

- `export const REQUEST_ART_TAG_NAME = 'request-art';`, `export const REQUEST_ART_GLYPH_TAG_NAME = 'request-art-glyph';`, `export default function createRequestArt(): HTMLElement` (creates `<request-art>` with one `<request-art-glyph>` child carrying `aria-hidden="true"`). Local constants for the attribute and value.
- `RequestPlugin.ts`: import `createRequestArt` from `./requestArt.js`, drop its local art constants and `createRequestArt`; constructor type becomes `RequestAndPortEntry`; behaviour unchanged.
- `requestArt.test.ts` (new, beside the module, `node:test`): follows the fake-document pattern of `ButtonFace.test.ts` (local `withFakeDocument` helper, no jsdom): asserts the default export creates a `request-art` element with one `request-art-glyph` child whose `aria-hidden` is `true`, and removes the fake `document` afterwards.

### `UnlockAllPortsPlugin.ts` (catalog-driven, art + persistent value)

- Remove the exported `UNLOCK_ALL_PORTS_BUTTON_TYPE` / `UNLOCK_ALL_PORTS_CAPTION` constants (the catalog holds the strings; the 2026-12-30 Task 58 review Minor 1 duplication). Constructor `constructor(entry: RequestAndPortEntry)` sets `type = entry.type`, `caption = entry.caption`, `title = entry.title`, `icon = entry.icon`, `offlineArt = { kind: 'glyph', icon: entry.icon }`, `command = entry.type` (same shape as `RequestPlugin`).
- `create(host)`: `createButtonFace({ caption, interactive: true })`; `face.root.setAttribute(BUTTON_TYPE_ATTRIBUTE, type)` (`data-button-type="unlock-all-ports"`); create the art once (`createRequestArt()`) and one `<button-face-value>` element (via `document.createElement(BUTTON_FACE_VALUE_TAG_NAME)` like `GearTogglePlugin`/`FuelPlugin`); `face.content.append(art, value)` (art first, word second); `host.append(face.root)`. Keep `lastKey: string | undefined`.
- `update(state)`: `describeUnlockAllPorts(state.game.vehicle?.doorsLocked ?? null)`, key = `unlockAllPortsDisplayKey(display)`; equal key returns without touching the DOM; otherwise `face.setState(display.kind)` (`data-state="active"|"inactive"`), `aria-label` = `unlockAllPortsAccessibleName(caption, display)`, and `value.textContent = display.word`.
- Do NOT use `setFaceValues` here: it calls `content.replaceChildren(...)` and would remove `<request-art>` on the first update (the art and the word must survive state changes; only the word text changes). The DOM order stays art then word; the word element is never recreated, so the art node is stable across transitions.
- Root keeps no `aria-pressed`, no `aria-live`, never `disabled`; the accessible names stay `UNLOCK PORTS ACTIVE` / `UNLOCK PORTS INACTIVE`.
- `destroy()` removes the root.

### Registry (`createDeckButtonRegistry.ts`)

Import `UNLOCK_ALL_PORTS_ENTRY` from `./RequestAndPort/requestAndPortCatalog.js` and register `new UnlockAllPortsPlugin(UNLOCK_ALL_PORTS_ENTRY)` in place of `new UnlockAllPortsPlugin()`. Order and count (17) unchanged.

### CSS (`deck.css`) — three insertions

1. After the `deck-button > button[data-state="inactive"] button-face-value` rule (near the existing state colour rules) add the active glyph colour (the base `request-art-glyph` rule already paints the neutral slate `--operator-inactive-color`):
```css
deck-button > button[data-state="active"] request-art-glyph {
  background-color: var(--operator-active-color);
}
```
2. After the `request-art-glyph` rule (before `operator-art`) add the unlock content stack and the in-flow art fill:
```css
deck-button > button[data-button-type="unlock-all-ports"] button-face-content {
  grid-template-rows: minmax(0, 1fr) auto;
  row-gap: clamp(2px, 0.6vmin, 6px);
  align-content: stretch;
}

deck-button > button[data-button-type="unlock-all-ports"] request-art {
  position: static;
  inset: auto;
  inline-size: 100%;
  block-size: 100%;
}
```
3. After the `[data-button-type="docking-request"] ... picker-icon` mask rule add the unlock mask rule (both sides of the comma scoped; a bare `, picker-icon` would mask every picker icon):
```css
[data-button-type="unlock-all-ports"] request-art-glyph,
[data-button-type="unlock-all-ports"] picker-icon {
  mask-image: url("/icons/icon_common_unlock_action.svg");
}
```
No other CSS change: no new token, no `--operator-mode-color` default, the request tiles keep `request-art` absolute inset 0 (their `button-face-content` has no value row, so the stack rules keyed on `data-button-type="unlock-all-ports"` never match them), the offline art rules are untouched, and the picker icon colour stays `--button-caption-color`.

### Measured (Chromium 161 / Playwright 1.66.1, real `deck.css` + Saira Condensed, interactive `<button>` DOM, state `inactive` and `active`)

| Fact (unlock tile) | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| content box (`button-face-content`) | 98.844 x 89.172 px | 252.703 x 236.547 px |
| `<request-art>` box (row 1: content width, content top) | 98.844 x 66.844 px | 252.703 x 182.078 px |
| `<request-art-glyph>` square (`0.85 x min(100cqw, 100cqh)` of row 1) | 56.813 px | 154.766 px |
| glyph centre (from row top / content x centre) | 33.422 px / 0 | 91.039 px / 0 |
| `<button-face-value>` box height (unchanged width pins in AC 7) | 19.391 px | 48.469 px |
| value top from content top / bottom offset from content bottom | 69.781 px / 0 | 188.078 px / 0 |
| glyph bottom to value top gap / art bottom to value top gap | 7.953 px / 2.938 px | 19.656 px / 6 px |
| glyph colour inactive / active | `rgb(159, 176, 194)` / `rgb(0, 230, 176)` | same |
| content scroll == client | 99/99, 89/89 | 253/253, 237/237 |
| offline glyph art box (`deck-offline-art`, grey `rgb(169, 182, 196)`) | 84.017 x 61.399 px | 214.798 x 172.935 px |
| picker `<picker-icon>` | 20 x 20 px | 30.39 x 30.39 px |

The glyph is `0.82 x` the operator glyph (69.55 / 189.85 px) because its reserved row is the 19.391 / 48.469 px word instead of the 7.35 / 13.2 px marker: the same `0.85 x min(cqw, cqh - reserved)` construction. The word keeps its typography (`--value-size` 17.64 / 44.064 px, line-height 1.1) and its widths (ACTIVE 42.578 / 106.328, INACTIVE 55.703 / 139.109). The picker option `Unlock All Ports` now carries a `<picker-icon>` and wraps to two lines at 1080 x 490 (49.56 px high, like the request options; 49.58 px at 2700 x 1224, no overflow); the existing AC 1 layout assertions in both Story 10 specs measure the real 18- and 25-option dialogs (no scroll).

Contrast with `support/contrast.ts` (`contrastOnGlass(colour, { tileOpacity: 1, sheened })`): active glyph `#00e6b0` 10.15:1 sheened (worst case) / 10.67:1 un-sheened; inactive glyph `#9fb0c2` 7.42:1 / 7.80:1; the tests assert the thresholds (>= 3 graphic, >= 4.5 text), not the ratios.

### Unit tests

- `requestAndPortCatalog.test.ts`: drop the `RequestEntry` import; `EXPECTED_REQUEST_ENTRIES: readonly RequestAndPortEntry[]`; the unlock test becomes `pins the unlock-all-ports entry type, caption, title and unlock icon` with `icon: 'icon_common_unlock_action.svg'`; the icon test becomes `the three catalog icons are distinct svg file names` over `ALL_ENTRIES` (pattern `/^[a-z0-9_]+\.svg$/` and distinct set of 3); the `REQUEST_ENTRIES[0]` literal, counts, frozen, lookup and throw tests stay.
- `createDeckButtonRegistry.test.ts`: the unlock test is renamed (`registers the unlock-all-ports plugin with caption UNLOCK PORTS, title Unlock All Ports, the unlock icon, glyph offline art and the unlock-all-ports command`) and asserts `plugin.icon === UNLOCK_ALL_PORTS_ENTRY.icon` (`icon_common_unlock_action.svg`) and `assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: UNLOCK_ALL_PORTS_ENTRY.icon })`; the request loop, `EXPECTED_PLUGIN_TYPES` (17) and the other tests stay.
- `requestArt.test.ts`: as described above.

### Shared picker pins

- `test/functional/picker-harness.spec.ts` line 86: `{ type: 'unlock-all-ports', title: 'Unlock All Ports', icon: 'icon_common_unlock_action.svg' }`.
- `test/functional/story-8-acceptance.spec.ts` line 218: the same row; `SHARED_PICKER_OPTIONS` and both picker tests derive from `PRODUCTION_OPTIONS`.
- `readPickerOptions` now reads a `<picker-icon>` with the unlock mask on the unlock option; the CSS mask rule is required before any picker test passes (`Unexpected computed mask image: "none"` otherwise).

### `test/functional/request-and-port-harness.spec.ts`

No new tests: the 8 tests x 2 viewports stay. Constants: `UNLOCK_ICON = 'icon_common_unlock_action.svg'`; `CommandTile.icon` becomes `readonly icon: string`; `UNLOCK_TILE.icon = UNLOCK_ICON`; add `UNLOCK_GLYPH_SIZE_PINS = { 1080: 56.813, 2700: 154.766 }`, `UNLOCK_ART_HEIGHT_PINS = { 1080: 66.844, 2700: 182.078 }`, `UNLOCK_VALUE_HEIGHT_PINS = { 1080: 19.391, 2700: 48.469 }`, `UNLOCK_GLYPH_VALUE_GAP_PINS = { 1080: 7.953, 2700: 19.656 }`.

Add one local helper `expectUnlockGlyph(fit, report, viewport, label, colour)` used by AC 2, AC 5 (via the report assertions) and AC 7: `fit.artTag === REQUEST_ART_TAG`; `art` box: `x`/`width` equal to the content box, `y` equal to `content.y`, `height` = the art height pin; `glyph` box: square pin, centre x = content centre x, centre y = art centre y (both within `BOX_TOLERANCE_PX`), `isInside(glyph, fit.content)`; the value box: `value.box.y` within `BOX_TOLERANCE_PX` below `glyph.bottom` with the gap pin, `value.box.y + value.box.height` at the content bottom, value height pin; `maskImagePath(report.glyphMaskImage ?? '') === '/icons/' + UNLOCK_ICON`; `report.glyphColour === colour`; `report.artCount === 1`, `report.artChildTags` `[REQUEST_ART_GLYPH_TAG]`, `report.glyphAriaHidden === 'true'`; contrast >= `MIN_GRAPHIC_CONTRAST` (sheened true).

- **AC 1** (picker/assignment test): `expectNewOption(reports, UNLOCK_TYPE, UNLOCK_TITLE, UNLOCK_ICON)`; in the tile loop `report.buttonType` equals `tile.type` for all three tiles (drop the unlock `null` exception); the unlock tile asserts `artCount 1`, `artChildTags [request-art-glyph]`, `glyphAriaHidden 'true'`, `glyphColour === GLYPH_COLOUR`, mask `/icons/${UNLOCK_ICON}`, state inactive, label `UNLOCK PORTS INACTIVE`, values `[INACTIVE_WORD]`. The trigger loop stays (no values).
- **AC 2** (title: `AC 2: the three tiles show the catalog glyph in the content, decorative and in the state colour`): the trigger loop stays; the unlock part replaces the "no button type / no art" assertions with the unlock art assertions: root `data-button-type` `UNLOCK_TYPE`, `data-state` `inactive`, `aria-label` `UNLOCK PORTS INACTIVE`, values `[INACTIVE_WORD]`, `expectUnlockGlyph(fit, report, viewport, label, GLYPH_COLOUR)` (inactive slate). After `doorsLocked: true`: the unlock tile is `active` with `ACTIVE_WORD`, `expectUnlockGlyph(..., ACTIVE_COLOUR)` and the same glyph box pins (the glyph does not move between states); the trigger loop keeps `GLYPH_COLOUR` and no `data-state`.
- **AC 5** (unlock state cases): add per case `tile.buttonType === UNLOCK_TYPE`, `tile.artCount === 1`, `tile.glyphAriaHidden === 'true'`, `maskImagePath(tile.glyphMaskImage ?? '') === '/icons/${UNLOCK_ICON}'`, `tile.glyphColour === entry.colour`; the DOM-skip expectations stay (root writes `['aria-label', 'data-state']` = 2, `contentWriteCount > 0` on a state change because the word text changes; the art node is not recreated and no attribute is written on the root beyond those two).
- **AC 6** (title: `AC 6: while offline the three tiles keep their glyph in grey and send nothing`): `expectOfflineTile` drops the `tile.icon === null` branch and asserts the grey glyph contract for all three tiles (count 1, kind `glyph`, `aria-hidden`, no role, `pointer-events: none`, colour `rgb(169, 182, 196)`, mask `/icons/${tile.icon}`, mask position/repeat/size, no text, no children, box pins 84.017 x 61.399 / 214.798 x 172.935); the unlock banner reads `UNLOCK PORTS OFFLINE`. The reassignment part (landing -> docking -> quantum-travel) stays.
- **AC 7** (fit): in the unlock branch replace `fit.artTag === null` with `expectUnlockGlyph(fit, report, viewport, label, ACTIVE_COLOUR)` (the harness case is `doorsLocked: true`, active) plus the existing value width/typography/ring/contrast assertions; the trigger branch stays. In the trailing `doorsLocked: false` part add `expectUnlockGlyph(inactiveFit, inactiveReport, viewport, inactiveLabel, INACTIVE_COLOUR)` (glyph slate in the inactive state, same box pins) before the ring/contrast assertions.

### `test/functional/story-10-acceptance.spec.ts`

No new tests: the 6 in-loop tests x 2 viewports + the refused test at the default viewport stay (13 tests).

- Constants: `UNLOCK_ICON = 'icon_common_unlock_action.svg'`; `CommandTile.icon: string`; the unlock tile entry gets `icon: UNLOCK_ICON`; `NEW_OPTIONS` last row gets `UNLOCK_ICON`; add the same four `UNLOCK_*_PINS` maps and the same local `expectUnlockGlyph` helper (with `expectContrast` helper already there).
- **AC 1**: the picker expectation derives from `NEW_OPTIONS` (unlock icon now set); the layout loop now also measures the unlock option with its icon. No other change.
- **AC 2** (title: `AC 2: the three tiles show the catalog glyph in the content, decorative and in the state colour`): loop `COMMAND_TILES`; the trigger loop stays; the unlock part replaces the "no button type / no art" assertions with: root `data-button-type` `UNLOCK_TYPE`, `data-state` `inactive` (demo `doorsLocked: null`), `aria-label` `UNLOCK PORTS INACTIVE`, values `[INACTIVE_WORD]`, `expectUnlockGlyph(fit, report, viewport, label, GLYPH_COLOUR)`.
- **AC 5** (harness unlock states): per case add `report.buttonType === UNLOCK_TYPE`, `report.artCount === 1`, `report.glyphAriaHidden === 'true'`, mask path `/icons/${UNLOCK_ICON}`, `report.glyphColour === entry.colour`.
- **AC 6** (title: `AC 6: while offline the three tiles keep their glyph in grey and send nothing`): drop the `if (tile.icon === null)` branch; all three tiles assert the grey glyph contract (count, kind, `aria-hidden`, colour `rgb(169, 182, 196)`, mask `/icons/${tile.icon}`, mask position/repeat/size, no text, no children, box pins); the band span, caption inside tile, OFFLINE word one line, opacity 0.55, no button, no focusable, zero `/action` requests and tab assertions stay.
- **AC 7** (fit, 8439 + harness): the unlock branch of the main loop adds `expectUnlockGlyph(fit, report, viewport, label, INACTIVE_COLOUR)` (demo deck is inactive) next to the existing inactive value/ring assertions (the `continue` stays); the harness extra part (`doorsLocked: true`) adds `expectUnlockGlyph(activeFit, activeReport, viewport, activeLabel, ACTIVE_COLOUR)` for the active unlock tile; the trigger loop and the rest stay.

### Constraints

- No comments in source or tests; no `test.skip`; no fixed sleeps beyond the existing constants.
- Only the files listed under target ownership change; keep the existing helper names and message style.
- Delete the pins that are superseded by the new state (unlock `icon: null`, `offlineArt: null`, `data-button-type` null, `artTag: null`, picker "without an icon", the `tile.icon === null` offline branches, the `RequestEntry` type). Do not leave dead branches.

## Verification

Run from the repository root:

1. `git hash-object --no-filters src/Application/Deck/View/Icons/icon_common_unlock_action.svg` -> `8c0b5f286c33e705664d810f504f1ef3aacf10ad`; `(Get-Item src/Application/Deck/View/Icons/icon_common_unlock_action.svg).Length` -> `781`; `git add src/Application/Deck/View/Icons/icon_common_unlock_action.svg; git ls-files --eol src/Application/Deck/View/Icons/icon_common_unlock_action.svg` -> `i/crlf  w/crlf  attr/-text`.
2. `npm run typecheck` -> clean (all five tsc projects and the Core import check).
3. `npm test` -> green; the catalog test pins the three icons (unlock `icon_common_unlock_action.svg`) and the registry test pins `plugin.icon`/`offlineArt` for unlock; `requestArt.test.ts` pins the `request-art`/`request-art-glyph` DOM and `aria-hidden`.
4. `npm run build:site` -> `dist/site/icons/icon_common_unlock_action.svg` exists (781 B) next to the other icons and `LICENSE.md` carries the new row.
5. `npm run build:harness`, then `npx playwright test test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 16 + 13 = 29 tests pass at both viewports.
6. `npx playwright test test/functional/picker-harness.spec.ts test/functional/story-8-acceptance.spec.ts` -> pass with the 25- and 18-option picker lists (unlock option with `<picker-icon>` and its mask; no `Unexpected computed mask image: "none"`, no option overflow, no dialog scroll).
7. `npx playwright test --repeat-each=2 test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 58 passes.
8. `npm run test:functional` -> the complete functional suite is green (the shared layout, DeckLook specs and other features are untouched).
9. Mutation checks (each must make a test fail; revert after):
   - remove `deck-button > button[data-state="active"] request-art-glyph` -> AC 5 harness / AC 2 (active) and AC 7 (active) assert the active glyph colour and fail (glyph stays slate);
   - remove the `data-button-type` set in `UnlockAllPortsPlugin.create` -> the unlock layout rules no longer match (art stays the absolute full content box, glyph 75.781 = request pin fails; glyph overlaps the word) and the unlock mask path / picker mask fails;
   - remove the `grid-template-rows`/`request-art` stack rules -> art box height 89.172 instead of 66.844, glyph 75.781 instead of 56.813, glyph-above-value fails;
   - remove the `[data-button-type="unlock-all-ports"]` mask rule -> `maskImagePath` throws / picker `readPickerOptions` throws;
   - change `UNLOCK_ALL_PORTS_ENTRY.icon` to `icon_common_mode_scm_doc.svg` -> picker mask path, tile glyph mask and offline glyph mask assertions fail;
   - replace the persistent `<button-face-value>` update with `setFaceValues(face.content, [display.word])` -> after the first snapshot `artCount` is 0 (AC 1/AC 2/AC 5 art assertions fail);
   - write the icon with LF instead of CRLF (reformat) -> `git hash-object --no-filters` mismatches `8c0b5f28...`.

## Definition of Done

- [x] `src/Application/Deck/View/Icons/icon_common_unlock_action.svg` is the byte-identical upstream blob (`8c0b5f286c33e705664d810f504f1ef3aacf10ad`, 781 B, CRLF), `LICENSE.md` has its provenance row and README `## Assets` names the unlock-all-ports icon.
- [x] `RequestAndPortEntry.icon` is `string` for all three entries (`RequestEntry` removed); `UNLOCK_ALL_PORTS_ENTRY.icon = 'icon_common_unlock_action.svg'`; `requestAndPortEntryFor` unchanged.
- [x] `requestArt.ts` exports `REQUEST_ART_TAG_NAME`, `REQUEST_ART_GLYPH_TAG_NAME` and the default `createRequestArt()`; `RequestPlugin` and `UnlockAllPortsPlugin` share it; `requestArt.test.ts` covers it.
- [x] `UnlockAllPortsPlugin` is catalog-driven (constructor entry), sets `data-button-type="unlock-all-ports"` on the root, appends `<request-art><request-art-glyph aria-hidden="true">` and one persistent `<button-face-value>`, exposes `icon` and the glyph `offlineArt`, keeps `data-state`, `aria-label`, the word text and the DOM skip on unchanged state; the `UNLOCK_ALL_PORTS_BUTTON_TYPE`/`UNLOCK_ALL_PORTS_CAPTION` constants are gone; `createDeckButtonRegistry` registers it with `UNLOCK_ALL_PORTS_ENTRY`.
- [x] `deck.css` holds the active glyph-colour rule, the unlock content stack (row 1 art, row 2 word, gap `clamp(2px, 0.6vmin, 6px)`) with the in-flow `request-art` fill, and the scoped unlock mask rule; no other CSS change.
- [x] Unit pins updated (`requestAndPortCatalog.test.ts`, `createDeckButtonRegistry.test.ts`); picker rows updated (`picker-harness.spec.ts`, `story-8-acceptance.spec.ts`).
- [x] Both Story 10 specs assert the unlock glyph (box pins 56.813 / 154.766 px, art row 66.844 / 182.078 px, value flush with the content bottom, gap pins, mask, `aria-hidden`, active green / inactive slate, contrast), the three grey offline glyphs, and the picker icon; no superseded null/no-art pins or dead branches remain; no `test.skip`, no comments; 29 tests (58 with `--repeat-each=2`).
- [x] `npm run typecheck`, `npm test`, the four affected Playwright specs, the `--repeat-each=2` run and the full `npm run test:functional` pass; the mutation checks fail as described (see the mutation note in `## Implementation Notes` for mutation 5).
- [x] No file outside the ownership list changed.

## Implementation Notes

Implemented 2026-12-31 in the working tree, started from `f45e566` and not committed by the developer; the parallel docs-only commit `97810ec` (DeckLook change-request #7/#8 design, the architect's) landed during the work and swept the Task 62 tick of `MobileDeck.feature.md` plus the architect's `.agent/MEMORY.md` / `docs/StarControl/DeckLook/**` edits. Exactly the sixteen files of the ownership list changed plus this Task document, `MobileDeck.feature.md` and `.agent/MEMORY.md` (the architect's lines were left untouched); no `test.skip`, no comments added.

### Files

- `src/Application/Deck/View/Icons/icon_common_unlock_action.svg` (new): raw upstream copy via `curl.exe -fsSL` from `https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/3-ship/v_unlock_all_ports__icon_common_unlock_action.svg`; 781 B, `git hash-object --no-filters` = `git hash-object` = `8c0b5f286c33e705664d810f504f1ef3aacf10ad`, 9 CRLF line endings / 0 bare LF, XML declaration + Illustrator 25.4.1 comment, viewBox `0 0 40 40`, two white even-odd paths (shackle + padlock body, body interior cutout).
- `src/Application/Deck/View/Icons/LICENSE.md`: one provenance row appended (`icon_common_unlock_action.svg`, commit `a78d89f…`, source `tools/sc-icons/3-ship/v_unlock_all_ports__icon_common_unlock_action.svg`, blob `8c0b5f286c33e705664d810f504f1ef3aacf10ad`, unmodified copy).
- `README.md`: `## Assets` parenthetical extended to `(the landing-gear icons, the operator-mode icons and the landing, docking and unlock-all-ports request icons)`.
- `src/Application/Deck/View/Buttons/RequestAndPort/requestArt.ts` (new): `REQUEST_ART_TAG_NAME`, `REQUEST_ART_GLYPH_TAG_NAME`, default `createRequestArt()` building `<request-art><request-art-glyph aria-hidden="true"></request-art-glyph></request-art>`.
- `src/Application/Deck/View/Buttons/RequestAndPort/requestArt.test.ts` (new, 2 tests): fake-document `withFakeDocument` (same pattern as `ButtonFace.test.ts`), asserts `request-art` with one `request-art-glyph` child, `aria-hidden="true"`, created tags `['request-art','request-art-glyph']`, no attributes on the art, no children on the glyph; second test asserts the fake `document` is removed afterwards.
- `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.ts`: `RequestAndPortEntry.icon: string`, `RequestEntry` removed, `createEntry`/`REQUEST_ENTRIES` typed `RequestAndPortEntry`, `UNLOCK_ALL_PORTS_ENTRY.icon = 'icon_common_unlock_action.svg'`; `REQUEST_BUTTON_TYPES` and `requestAndPortEntryFor` unchanged.
- `src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.test.ts`: `RequestEntry` import dropped, `EXPECTED_REQUEST_ENTRIES: readonly RequestAndPortEntry[]`, unlock test renamed `pins the unlock-all-ports entry type, caption, title and unlock icon` (`icon: 'icon_common_unlock_action.svg'`), icon test `the three catalog icons are distinct svg file names` over `ALL_ENTRIES` (pattern + length 3 + Set size 3); other tests unchanged.
- `src/Application/Deck/View/Buttons/RequestAndPort/RequestPlugin.ts`: constructor `RequestAndPortEntry`, local art constants and `createRequestArt` removed, imports `createRequestArt` from `./requestArt.js`; behaviour unchanged.
- `src/Application/Deck/View/Buttons/RequestAndPort/UnlockAllPortsPlugin.ts`: catalog-driven (`constructor(entry: RequestAndPortEntry)`; `type`/`caption`/`title`/`icon`/`offlineArt = { kind: 'glyph', icon: entry.icon }`/`command = entry.type`); `UNLOCK_ALL_PORTS_BUTTON_TYPE`/`UNLOCK_ALL_PORTS_CAPTION` removed; `create` sets `data-button-type` on the root, creates `createRequestArt()` once and one `<button-face-value>`, `face.content.append(art, value)`, `host.append(face.root)`; `update` keeps `lastKey`, writes `data-state`, `aria-label` and `value.textContent` only on a key change (no `setFaceValues`); `destroy` removes the root.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts`: imports `UNLOCK_ALL_PORTS_ENTRY`, registers `new UnlockAllPortsPlugin(UNLOCK_ALL_PORTS_ENTRY)`; order and count 17 unchanged.
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.test.ts`: unlock test renamed and asserts `plugin.icon === UNLOCK_ALL_PORTS_ENTRY.icon` (`icon_common_unlock_action.svg`) and `assert.deepEqual(plugin.offlineArt, { kind: 'glyph', icon: UNLOCK_ALL_PORTS_ENTRY.icon })`; other tests unchanged.
- `src/Application/Deck/View/deck.css` (+26 lines, 23430 -> 24056 B): the active glyph rule after the `inactive` value-colour rule; the two unlock stack rules after `request-art-glyph` before `operator-art`; the scoped `[data-button-type="unlock-all-ports"] request-art-glyph, picker-icon` mask rule after the docking-request rule; no other change.
- `test/functional/picker-harness.spec.ts`, `test/functional/story-8-acceptance.spec.ts`: the `unlock-all-ports` row of `PRODUCTION_OPTIONS` carries `icon: 'icon_common_unlock_action.svg'`; counts unchanged (25 / 18).
- `test/functional/request-and-port-harness.spec.ts`: `CommandTile.icon: string`, `UNLOCK_ICON`, `UNLOCK_TILE.icon`, the four `UNLOCK_*_PINS` maps (glyph 56.813 / 154.766, art row 66.844 / 182.078, value 19.391 / 48.469, glyph-value gap 7.953 / 19.656), `unlockGlyphPins`, `singleValue` (the helper signature has no word, so it requires exactly one value), `expectUnlockGlyph(fit, report, viewport, label, colour)`; `expectNewOption` icon parameter `string` with the null branches removed; AC 1 picker unlock icon, `buttonType === tile.type` for all three, unlock art/glyph/mask/colour assertions; AC 2 title `the three tiles ...`, unlock inactive + active `expectUnlockGlyph` (GLYPH_COLOUR / ACTIVE_COLOUR); AC 5 per-case `buttonType`, `artCount`, `glyphAriaHidden`, mask path, `glyphColour`; AC 6 title `while offline the three tiles keep their glyph in grey and send nothing`, `expectOfflineTile` without the `tile.icon === null` branch; AC 7 unlock branch and trailing inactive part use `expectUnlockGlyph`. 8 x 2 = 16 tests.
- `test/functional/story-10-acceptance.spec.ts`: the same constants/pins/helpers (`unlockGlyphPins`, `singleValue`, `expectUnlockGlyph`), `CommandTile.icon: string`, unlock tile `icon: UNLOCK_ICON`, `NEW_OPTIONS: readonly (readonly [string, string, string])[]` with the unlock icon, `OFFLINE_ART_TAG` import dropped; AC 1 unchanged logic (unlock option now with icon in the derived picker list and the layout loop); AC 2 title and unlock assertions; AC 5 per-case report assertions; AC 6 title, null branch removed; AC 7 unlock branch (`INACTIVE_COLOUR`) and harness active part (`ACTIVE_COLOUR`). 6 in-loop x 2 + 1 refused = 13 tests.
- `docs/StarControl/MobileDeck/MobileDeck.feature.md`: Task 62 ticked. `.agent/MEMORY.md`: Current state / Follow-ups / Verified facts updated.

### Deviations and notes

- Mutation 5 (`UNLOCK_ALL_PORTS_ENTRY.icon = 'icon_common_mode_scm_doc.svg'`): caught by the three catalog/registry unit tests (`npm test`: unlock entry literal, three distinct icons, unlock plugin metadata) and by the AC 6 offline glyph mask (both viewports: expected `/icons/icon_common_unlock_action.svg`, received `/icons/icon_common_mode_scm_doc.svg`). The picker and tile glyph masks do not fail because, per contract v3, both come from the static CSS rule keyed on `data-button-type="unlock-all-ports"`, not from the catalog icon (the catalog icon drives only `plugin.icon`/the picker-icon presence and the offline glyph `--offline-art-icon`). AC 1/AC 2 of the harness pass under this mutation, as recorded for Task 61's analogous mutation.
- AC 5 uses the report assertions directly (no `readTileFit` there); the task's `expectUnlockGlyph` helper is called in AC 2 and AC 7 only, matching the instruction's "(via the report assertions)".
- `expectUnlockGlyph` was written locally in both specs (the specs' existing convention: no support-helper change allowed); `singleValue` was added beside it because the fixed helper signature carries no word argument. `expectNewOption` (harness) now takes a non-null `icon`; `optionReport` (acceptance) keeps `string | null` because the `Empty` option has no icon.
- Acceptance AC 6 title uses the harness wording (`AC 6: while offline the three tiles keep their glyph in grey and send nothing`); the AC 2 and AC 6 titles in both specs follow the task table exactly.
- The test servers of the first `npx playwright test` attempt were left listening on 8429-8438 by the interrupted run and were stopped before the reruns (no code impact).

### Verification (measured on the working tree)

- `git hash-object --no-filters` and `git hash-object` of `src/Application/Deck/View/Icons/icon_common_unlock_action.svg` -> `8c0b5f286c33e705664d810f504f1ef3aacf10ad`; 781 B; 9 CRLF / 0 bare LF.
- `npm run typecheck` -> exit 0 (Core import gate + five tsconfig projects).
- `npm test` -> 530 tests, 530 pass, 0 fail, 0 skipped (528 + the 2 `requestArt` tests).
- `npm run build` + `npm run build:harness` -> exit 0; `dist/site/deck.css` 23430 -> 24056 B, `dist/site/deck.js` 35990 -> 36225 B, `build/harness/deck-view-harness.js` 35587 -> 35822 B, `build/harness/live-state-harness.js` 9002 B unchanged; `dist/site/icons/icon_common_unlock_action.svg` exists (781 B) and `dist/site/icons/LICENSE.md` carries the new provenance row.
- `npx playwright test test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 29 passed (16 + 13).
- `npx playwright test test/functional/picker-harness.spec.ts test/functional/story-8-acceptance.spec.ts` -> 42 passed (the 25- and 18-option lists, unlock option with `<picker-icon>` and mask `/icons/icon_common_unlock_action.svg`, no `Unexpected computed mask image: "none".`).
- `npx playwright test --repeat-each=2 test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 58 passed.
- `npm run test:functional` -> 525 passed / 0 skipped / 0 failed (2.5 min).
- Probed on the real harness DOM (Playwright Chromium, both viewports; 1080 x 490 / 2700 x 1224): content 98.844 x 89.172 at (306.422, 75.063) / 252.703 x 236.547 at (763.391, 176.25); `<request-art>` row 1 98.844 x 66.844 / 252.703 x 182.078 at the content top; glyph square 56.813 / 154.766 centred in the row (glyph at x 327.438, y 80.078 / x 812.359, y 189.906); value box INACTIVE 55.703 x 19.391 / 139.109 x 48.469 at y 144.844 / 364.328, flush with the content bottom (164.234 / 412.797), ACTIVE 42.578 / 106.328 wide, font 17.64 / 44.064 px; glyph-to-word gap 7.953 / 19.656 px; content scroll == client 99/99, 89/89 and 253/253, 237/237; glyph colour inactive `rgb(159, 176, 194)`, active `rgb(0, 230, 176)`, mask `/icons/icon_common_unlock_action.svg`, identical boxes in both states; contrast (`contrastOnGlass`, sheened, tileOpacity 1): inactive 7.42:1, active 10.15:1; offline glyph 84.017 x 61.399 / 214.798 x 172.935, colour `rgb(169, 182, 196)`, mask `/icons/icon_common_unlock_action.svg`, banner text `UNLOCK PORTS OFFLINE`.
- Mutation checks (each reverted afterwards, final tree rebuilt and re-verified): 1 (active glyph rule removed) -> AC 2 fails `rgb(0, 230, 176)` vs `rgb(159, 176, 194)` both viewports; 2 (`data-button-type` not set) -> AC 2 fails `unlock-all-ports` vs null both viewports; 3 (stack rules removed) -> AC 7 fails art row height (off by 22.328 / 54.469 px); 4 (unlock mask rule removed) -> `picker-harness` throws `Unexpected computed mask image: "none".` and harness AC 2 fails; 5 (catalog unlock icon changed) -> 3 unit tests + AC 6 offline mask fail (see deviations); 6 (`setFaceValues` instead of the persistent value) -> AC 1 fails `artCount` 1 vs 0; 7 (LF copy of the icon) -> blob `9c0592abf663b1e7aa31cfdd3c7b1be0e136d9f7` != `8c0b5f28…` (real file keeps the CRLF blob).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `97810ec` (18 paths: 15 modified — `.agent/MEMORY.md`, `README.md`, this Task document, `src/Application/Deck/View/Icons/LICENSE.md`, `src/Application/Deck/View/Buttons/RequestAndPort/{RequestPlugin.ts,UnlockAllPortsPlugin.ts,requestAndPortCatalog.ts,requestAndPortCatalog.test.ts}`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` + test, `src/Application/Deck/View/deck.css`, `test/functional/{picker-harness,story-8-acceptance,request-and-port-harness,story-10-acceptance}.spec.ts`; 3 new — `src/Application/Deck/View/Icons/icon_common_unlock_action.svg`, `src/Application/Deck/View/Buttons/RequestAndPort/requestArt.ts` + `.test.ts`). All 16 ownership-list files present, no other code, test, support, config, Core or Infrastructure file touched. Index left as the Developer had it (the three new files remain untracked).
- Verification (run by the Reviewer on the working tree):
  - `git hash-object --no-filters src/Application/Deck/View/Icons/icon_common_unlock_action.svg` -> `8c0b5f286c33e705664d810f504f1ef3aacf10ad`; `git hash-object` (with filters) -> same; 781 B; 9 CRLF / 0 bare LF; `git ls-files --eol` (temporary index, real index untouched) -> `i/crlf  w/crlf  attr/-text`; raw fetch `curl.exe -fsSL https://raw.githubusercontent.com/cig-oss/sc-stardeck-plugin/a78d89f3fde474a4255421a9e4e1cbbc2064b661/tools/sc-icons/3-ship/v_unlock_all_ports__icon_common_unlock_action.svg` -> 781 B, blob `8c0b5f28…`, byte-for-byte equal to the local file.
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> 530 tests, 530 pass, 0 fail, 0 skipped (528 + 2 `requestArt`).
  - `npm run build` (build:server + build:site) and `npm run build:harness` -> exit 0; `dist/site/deck.css` 24056 B with the three rules at lines 243, 379–390, 484–487; `dist/site/deck.js` 36225 B; `dist/site/icons/icon_common_unlock_action.svg` 781 B (blob `8c0b5f28…`); `dist/site/icons/LICENSE.md` carries the new provenance row; harness bundles 35822 B / 9002 B.
  - `npx playwright test test/functional/picker-harness.spec.ts test/functional/story-8-acceptance.spec.ts test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 71 passed (42 + 29).
  - `npx playwright test --repeat-each=2 test/functional/request-and-port-harness.spec.ts test/functional/story-10-acceptance.spec.ts` -> 58 passed.
  - `npm run test:functional` -> 525 passed, 0 skipped, 0 failed (2.4 min).
  - `git diff --check` -> clean; no `//`/`/*` comments, no `test.skip`/`.only`, no `console.`/`debugger` in the touched source and specs; `RequestEntry`, `UNLOCK_ALL_PORTS_BUTTON_TYPE`, `UNLOCK_ALL_PORTS_CAPTION` no longer appear in `src/` or `test/`; residue: `build/playwright-layouts` absent, root `starcontrol-layout.json` present (pre-existing gitignored manual residue, not staged).
  - `README.md` line 90 carries the exact prescribed parenthetical; `LICENSE.md` has exactly one new row with the prescribed columns; `requestArt.test.ts` is covered by the `src/Application/Deck/View/Buttons/**/*.ts` include of `tsconfig.view-tests.json`.
  - No Gemini consultation was needed: no architecture question and no unclear severity arose (all findings are Minor/Nit).

### Architecture

- Compliant. View layer only: `requestArt.ts` sits beside the two plugins in `View/Buttons/RequestAndPort/`, exports `REQUEST_ART_TAG_NAME`, `REQUEST_ART_GLYPH_TAG_NAME` and the default `createRequestArt()`, and both `RequestPlugin` and `UnlockAllPortsPlugin` import it; the duplicated local art constants and builder are gone from `RequestPlugin`. Dependency direction untouched (type-only Core imports, no Application/Infrastructure coupling), no composition-root, Core, Infrastructure, server, layout-document or config change, no new dependency, no Task classes involved. `RequestAndPortEntry.icon` is `string` for all three entries and `RequestEntry` is removed; `RequestPlugin` takes `RequestAndPortEntry`; `UNLOCK_ALL_PORTS_ENTRY.icon = 'icon_common_unlock_action.svg'`; `REQUEST_ENTRIES`, `REQUEST_BUTTON_TYPES` and `requestAndPortEntryFor` are unchanged. `UnlockAllPortsPlugin` is catalog-driven (`constructor(entry)` → `type`/`caption`/`title`/`icon`/`offlineArt = { kind: 'glyph', icon: entry.icon }`/`command = entry.type`), keeps a single `lastKey`, sets `data-button-type` on the root in `create`, appends `createRequestArt()` then one persistent `<button-face-value>`, writes only `data-state`, `aria-label` and `value.textContent` on a key change (no `setFaceValues`), keeps no `aria-pressed`/`aria-live`/`disabled`, and removes the root in `destroy`. `createDeckButtonRegistry` imports `UNLOCK_ALL_PORTS_ENTRY` and registers `new UnlockAllPortsPlugin(UNLOCK_ALL_PORTS_ENTRY)`; order and 17-plugin count unchanged. `deck.css` has exactly the three prescribed insertions (`deck-button > button[data-state="active"] request-art-glyph` at line 243; the two unlock stack rules at 379–390 keyed on `deck-button > button[data-button-type="unlock-all-ports"]`; the scoped `[data-button-type="unlock-all-ports"] request-art-glyph, picker-icon` mask rule at 484–487, both sides of the comma scoped) and no other change, so the request tiles keep `request-art` absolute with the 75.781 / 201.063 px glyphs and the offline rules are untouched.
- Developer deviations assessed: (1) mutation 5 caught by 3 unit tests + AC 6 offline glyph mask — verified correct: the tile glyph mask and the picker icon mask come from the static CSS rule keyed on `data-button-type="unlock-all-ports"`, while `UNLOCK_ALL_PORTS_ENTRY.icon` drives `plugin.icon` (hence picker-icon presence) and the offline glyph `--offline-art-icon`; same mechanism already recorded in the architecture for Task 61. (2) local `expectUnlockGlyph` in both specs — matches the Task text and the no-support-helper-change constraint. (3) `singleValue` beside it — necessary because the fixed `TileFitReport` helper carries no word. (4) AC 5 via the report assertions only — matches the Task's "(via the report assertions)". (5) `expectNewOption` icon narrowed to `string` while `optionReport` keeps `string | null` for the `Empty` option — correct.
- Clean code: no comments, meaningful names, small single-responsibility methods, explicit dependencies, no magic numbers (attribute names and tag names are named constants; viewport pins and tolerances are named maps), no dead branches or superseded `null` pins left. Tests are F.I.R.S.T.-shaped (unit tests 1.6 s, fake document restored in `finally`, functional specs independent and deterministic across the repeat run).

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests / DRY | `test/functional/request-and-port-harness.spec.ts` (~L1301–1392) and `test/functional/story-10-acceptance.spec.ts` (~L1056–1140) | `unlockGlyphPins`, `singleValue` and `expectUnlockGlyph` (~90 lines) are duplicated verbatim in both Story 10 specs. Prescribed by the Task (local helpers, support out of scope), but it deepens the existing Task 59 review Minor (~250 lines of helpers already duplicated between the two specs) | No change for this task; fold the duplicated unlock helpers into the tracked Task 53-style helper-consolidation follow-up in `## Follow-ups` |
| 2 | Nit | Docs accuracy | this Task document, `## Implementation Notes` → `### Files`, `deck.css` bullet; same figure in `.agent/MEMORY.md` (Task 62 entry) | Notes record `deck.css` as `+26 lines`; the diff against `97810ec` is `+22 / -0` lines (842 -> 864 lines; the byte figures 23430 -> 24056 B are correct) | Correct the line count at the next docs touch |
| 3 | Nit | CSS / clean code | `src/Application/Deck/View/deck.css:385-390` | `request-art { position: static; inset: auto; … }`: `inset: auto` is a no-op on a static element. Harmless and copied verbatim from the architecture | Drop the redundant `inset: auto` at the next touch to the rule if the architecture allows |
| 4 | Nit | Tests / clarity | `test/functional/request-and-port-harness.spec.ts` L1299+ and `story-10-acceptance.spec.ts` L1054+ | `expectUnlockGlyph` re-asserts `artCount`/`artChildTags`/`glyphAriaHidden`/mask/colour that AC 1, AC 2 (before calling it) and AC 5 already assert on the same snapshot; harmless redundancy, slightly obscures which test owns which pin | Optional: leave the shared contract in the helper but drop the per-test duplicates that precede it at the next refactor |

### Risks

- Catalog icon vs static CSS mask drift: the unlock tile glyph mask and the unlock picker-icon mask come from the CSS rule keyed on `data-button-type`, while the catalog icon drives `plugin.icon` and the offline glyph mask. Editing `UNLOCK_ALL_PORTS_ENTRY.icon` alone leaves the online tile and picker glyph on the old file (only the unit pin of three distinct icons and the offline mask catch it). Likelihood low, impact a stale tile/picker glyph; mitigate by reviewing the catalog row and the three CSS mask rules together (pre-existing operator-mode pattern, recorded in the architecture).
- Unlock glyph is `0.82 x` the operator glyph (56.813 / 154.766 px vs 69.55 / 189.85 px) because the state word row (19.391 / 48.469 px) reserves more height than the operator marker row; this is the released design point and is pinned in both specs, but the visual read on the physical phone stays a manual check.
- Picker option `Unlock All Ports` now carries a `<picker-icon>` and wraps to two lines at 1080 x 490; the real 18- and 25-option dialogs are pinned by the AC 1 layout assertions with no overflow and no dialog/surface scroll, so the residual risk is only visual density on a real device.
- Carried-over manual verification: live-game `ListTriggerableActions` / real tap for `v_unlock_all_ports` (port/door actions were reported `FILTERED` in 5.0 PTU; the tile is never optimistically changed) and `doors.lock_state` never observed populated in 5.0 telemetry, so the active green state is proven with mapped frames and mocked snapshots only.

### Recommended actions

1. Commit the change set as released (all 16 ownership files plus this Task document and `.agent/MEMORY.md`); do not stage the gitignored root `starcontrol-layout.json`.
2. Optional docs touch: correct the `deck.css` `+26 lines` note to `+22 lines` (Nit 2) and drop the redundant `inset: auto` (Nit 3) at the next edit of the rule, together with Task 13 / Task 63 if they land in the same area.
3. Add the duplicated unlock helper block to the existing Task 59 helper-consolidation follow-up in `.agent/MEMORY.md` (Minor 1, no code change here).
4. Keep the existing manual follow-ups open: live `ListTriggerableActions` / real tap for the three actions and the physical-phone look glance.

### Open questions

- None blocking the verdict. The only items not verifiable in this environment are the physical-device look/contrast pass and the live-game action behaviour, both already tracked as manual follow-ups; the measured DOM/CSS values were verified through the pinned functional assertions on the real built CSS and fonts.
