# Task-62 — Unlock-all-ports icon, tile glyph stack and pins

Contract version: v3

## Objective

Give the unlock-all-ports tile the game's unlock glyph end to end: the upstream icon asset with provenance, the catalog `icon` for all three entries (so `RequestAndPortEntry.icon` becomes `string` and the `RequestEntry` narrowing disappears), the catalog-driven `UnlockAllPortsPlugin` with `data-button-type`, a shared `<request-art>` glyph layer and a persistent `<button-face-value>` word, the two-row content stack in `deck.css` that keeps the `ACTIVE`/`INACTIVE` word at its current size under the glyph, the state-coloured glyph (green when locked, slate otherwise), the picker icon and the grey offline glyph, plus the unit and functional pins. The tile keeps `data-state="active"|"inactive"`, the accessible names `UNLOCK PORTS ACTIVE` / `UNLOCK PORTS INACTIVE`, the value word and its `aria-label`; the two request tiles are unchanged in look and behaviour.

## Dependencies

- Tasks 57-61 are delivered (commits up to `db7df32`; `401575e` carries the updated Story 10 acceptance criteria for this change request).
- Existing code this task builds on: `src/Application/Deck/View/Buttons/RequestAndPort/{requestAndPortCatalog.ts,RequestPlugin.ts,UnlockAllPortsPlugin.ts,unlockAllPortsDisplay.ts}`, `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` (+ test), `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts`, `src/Application/Deck/View/deck.css` (`request-art`, `request-art-glyph`, the per-type mask rules, the `[data-state="active"]`/`[data-state="inactive"]` rules, the offline art rules), `src/Application/Deck/View/Icons/LICENSE.md` and its existing rows, `README.md` `## Assets`, `test/functional/support/deckViewPage.ts` (`REQUEST_ART_TAG`, `REQUEST_ART_GLYPH_TAG`, `readTileFit` with the request art/glyph selectors, `readOfflineArt`), `test/functional/{picker-harness,story-8-acceptance,request-and-port-harness,story-10-acceptance}.spec.ts`, and the Story document `docs/StarControl/MobileDeck/Stories/RequestAndPortButtons/RequestAndPortButtons.story.md` (AC 1 unlock icon, AC 2 all three tile glyphs, AC 5 unlock state, AC 6 three grey offline glyphs, AC 7 three icons fit).

## Size

M — one asset + provenance + README, the catalog/plugin refactor with the shared art helper, one CSS stack with two extra rules, and the unit and functional pin updates in both Story 10 specs.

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

- [ ] `src/Application/Deck/View/Icons/icon_common_unlock_action.svg` is the byte-identical upstream blob (`8c0b5f286c33e705664d810f504f1ef3aacf10ad`, 781 B, CRLF), `LICENSE.md` has its provenance row and README `## Assets` names the unlock-all-ports icon.
- [ ] `RequestAndPortEntry.icon` is `string` for all three entries (`RequestEntry` removed); `UNLOCK_ALL_PORTS_ENTRY.icon = 'icon_common_unlock_action.svg'`; `requestAndPortEntryFor` unchanged.
- [ ] `requestArt.ts` exports `REQUEST_ART_TAG_NAME`, `REQUEST_ART_GLYPH_TAG_NAME` and the default `createRequestArt()`; `RequestPlugin` and `UnlockAllPortsPlugin` share it; `requestArt.test.ts` covers it.
- [ ] `UnlockAllPortsPlugin` is catalog-driven (constructor entry), sets `data-button-type="unlock-all-ports"` on the root, appends `<request-art><request-art-glyph aria-hidden="true">` and one persistent `<button-face-value>`, exposes `icon` and the glyph `offlineArt`, keeps `data-state`, `aria-label`, the word text and the DOM skip on unchanged state; the `UNLOCK_ALL_PORTS_BUTTON_TYPE`/`UNLOCK_ALL_PORTS_CAPTION` constants are gone; `createDeckButtonRegistry` registers it with `UNLOCK_ALL_PORTS_ENTRY`.
- [ ] `deck.css` holds the active glyph-colour rule, the unlock content stack (row 1 art, row 2 word, gap `clamp(2px, 0.6vmin, 6px)`) with the in-flow `request-art` fill, and the scoped unlock mask rule; no other CSS change.
- [ ] Unit pins updated (`requestAndPortCatalog.test.ts`, `createDeckButtonRegistry.test.ts`); picker rows updated (`picker-harness.spec.ts`, `story-8-acceptance.spec.ts`).
- [ ] Both Story 10 specs assert the unlock glyph (box pins 56.813 / 154.766 px, art row 66.844 / 182.078 px, value flush with the content bottom, gap pins, mask, `aria-hidden`, active green / inactive slate, contrast), the three grey offline glyphs, and the picker icon; no superseded null/no-art pins or dead branches remain; no `test.skip`, no comments; 29 tests (58 with `--repeat-each=2`).
- [ ] `npm run typecheck`, `npm test`, the four affected Playwright specs, the `--repeat-each=2` run and the full `npm run test:functional` pass; the mutation checks fail as described.
- [ ] No file outside the ownership list changed.
