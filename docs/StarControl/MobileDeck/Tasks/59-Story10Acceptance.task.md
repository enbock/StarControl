# Task 59 — Story 10 functional coverage: harness spec, acceptance spec and servers

Contract version: v1

## Dependencies

Task 57 (`doorsLocked` vehicle state field and `support/stateSnapshots.ts` `doorsLocked` option), Task 58 (`DeckCommands` +3, `View/Buttons/RequestAndPort/` catalog, `RequestPlugin`, `unlockAllPortsDisplay`, `UnlockAllPortsPlugin`, registry entries 14 -> 17, the two value-colour CSS rules and the picker/registry/command/keyboard pin updates).

## Size

M — two new spec files, two small server/support additions and a README line; no production, CSS, config or harness change.

## Progress

- [ ] Not started

## Goal

Pin Story 10 end to end: add the two Playwright servers that carry `REQUESTS_LAYOUT` (`requests demo` 8439, `requests offline` 8440), the two deck URL constants and the README test-server count, and write the harness spec (`request-and-port-harness.spec.ts`, 7 tests x 2 viewports) and the AC-named acceptance spec (`story-10-acceptance.spec.ts`, 5 tests x 2 viewports + 1 test at the default viewport) for the landing request, docking request and unlock-all-ports buttons at both viewports.

Out of scope: any `src/`, `deck.css`, `playwright.config.ts`, harness-page or server change; changes to `SHARED_LAYOUT`; changes to any other spec (the picker/registry/command/keyboard pins are Task 58's); new support readers in `support/deckViewPage.ts`; `support/stateSnapshots.ts` (Task 57).

## Files to create / change

- `test/functional/support/deckServers.ts` (modify: `REQUESTS_LAYOUT` + the two `DECK_SERVERS` entries)
- `test/functional/support/deckPage.ts` (modify: two URL constants)
- `README.md` (modify line 116: test-server count)
- `test/functional/request-and-port-harness.spec.ts` (new)
- `test/functional/story-10-acceptance.spec.ts` (new)

## Implementation instructions

### Contract under test (story architecture v1)

Everything below is fixed by `Stories/RequestAndPortButtons/RequestAndPortButtons.architecture.md`; the specs assert exactly these values.

Button types, captions, picker titles, command words (command word = button type id):

| button type / command word | caption | picker title | game action (pinned by `DeckCommands.test.ts`) |
| --- | --- | --- | --- |
| `landing-request` | `LANDING` | `Request Landing` | `v_atc_request` |
| `docking-request` | `DOCKING` | `Request Docking` | `v_toggle_docking_request` |
| `unlock-all-ports` | `UNLOCK PORTS` | `Unlock All Ports` | `v_unlock_all_ports` |

The two request triggers (`RequestPlugin`, `offlineArt: null`):

- root: `<deck-button> > button[type="button"]` (native interactive face, `createButtonFace({ caption, interactive: true })`), children `<button-face-caption>` with the caption and `<button-face-content>` (empty - no `<button-face-value>`).
- `aria-label` = caption (`LANDING` / `DOCKING`).
- **No `data-state` attribute** on the root, and no `data-button-type` on the root (`data-button-type` exists on picker options and on operator tiles only).
- base interactive look: `--button-accent` `#4db8ff`, ring `box-shadow` `rgb(77, 184, 255) 0 0 0 2.695px inset` at 1080 x 490 and `6.732px` at 2700 x 1224 (spread = `ringWidthPx(viewport.size)`), caption colour `rgb(159, 176, 194)`, root colour `rgb(232, 238, 245)`, never `disabled`, no `aria-pressed`, no `aria-live`.

The unlock tile (`UnlockAllPortsPlugin`, `offlineArt: null`, `doorsLocked: true` -> active, `false`/`null`/no vehicle -> inactive):

- root: `<deck-button> > button[type="button"]`, `data-state="active"` or `"inactive"` (already present from the first snapshot), one `<button-face-value>` with the word `ACTIVE` / `INACTIVE`.
- `aria-label` `UNLOCK PORTS ACTIVE` / `UNLOCK PORTS INACTIVE`; value colour `rgb(0, 230, 176)` / `rgb(159, 176, 194)`; `--button-accent` `#00e6b0` / `#9fb0c2`; ring `rgb(0, 230, 176) 0 0 0 <spread>px inset` / `rgb(159, 176, 194) ...`; caption colour `rgb(159, 176, 194)` in both states; value font size 17.64 px at 1080 x 490 and 44.064 px at 2700 x 1224 (`valueSizePx(viewport.size)`).
- never `disabled` (the user must be able to press it with missing telemetry), no `aria-pressed`, no `aria-live`.
- `onlineStateSnapshot({ doorsLocked })` emits `doorsLocked: null` when the option is omitted; `withVehicle: false` -> inactive.

Action feedback (existing shell, `DeckSlotView.sendCommand`): a refused outcome renders `<deck-action-warning role="status">` as a direct child of the slot, outside the `<button>`, with the visually hidden text `Action refused` (`ACTION_WARNING_TEXT`), and removes it after 2000 ms; no plugin state is optimistic, so a refused command never changes a tile.

Offline tile (existing `DeckSlotView.showOfflineBanner` with `offlineArt: null`): `<deck-offline-banner>` with `<button-face-caption>` = caption and `<button-face-value>` = `OFFLINE`; no `<deck-offline-art>`, no `<deck-button>`, no `button`, no `<button-face>`; the slot carries `data-state="offline"`.

Fit and contrast, probed in Chromium 161 / Playwright 1.66.1 with the real `deck.css` and Saira Condensed (interactive DOM):

| measure | 1080 x 490 | 2700 x 1224 |
| --- | --- | --- |
| button box, padding, content width | 112.563 px, 6.86 px, 98.843 px | 281.484 px, 14.4 px, 252.684 px |
| caption text width `LANDING` | 32.672 px | 54.5 px |
| caption text width `DOCKING` | 32.594 px | 54.375 px |
| caption text width `UNLOCK PORTS` | 55.25 px | 92.156 px |
| caption box height (one line) | 9.672 px | 16.156 px |
| value text width `ACTIVE` | 42.578 px | 106.328 px |
| value text width `INACTIVE` | 55.703 px | 139.109 px |
| value font size | 17.64 px | 44.064 px |

Contrast on the glass tile: value/ring green `#00e6b0` 9.89:1, value/ring slate `#9fb0c2` 7.23:1, base cyan ring `#4db8ff` 7.35:1, caption `#9fb0c2` 7.23:1, button colour `#e8eef5` 13.73:1. Compute with the `support/contrast.ts` helpers exactly as the sibling specs do (`contrastOnGlass(colour, { tileOpacity, sheened: true })` with the surface read from the slot, as in `story-8-acceptance.spec.ts`), thresholds 3:1 for the ring and 4.5:1 for caption and value text, with the ratio in every message.

Picker: registry order is `quantum-travel`, `gear-toggle`, `decouple-toggle`, nine `operator-mode-*`, `h2-fuel`, `qt-fuel`, `landing-request`, `docking-request`, `unlock-all-ports`; the harness adds seven stubs, then `Empty` (25 options), the shared page 8435 has 18 options (17 production + `Empty`). The three new options carry `data-button-type` and no `<picker-icon>`.

### Servers, support and README

1. **`test/functional/support/deckServers.ts`**
   - Import `{ REQUEST_BUTTON_TYPES, UNLOCK_ALL_PORTS_ENTRY }` from `../../../src/Application/Deck/View/Buttons/RequestAndPort/requestAndPortCatalog.js` (same shape as the existing `FUEL_BUTTON_TYPES` / `OPERATOR_MODE_BUTTON_TYPES` imports). `deckServers.ts` is imported by `playwright.config.ts` in Node, so the import must stay DOM-free - the catalog is pure, no new import is needed beyond it.
   - After `SHARED_LAYOUT`, add `export const REQUESTS_LAYOUT: readonly (string | null)[] = layoutStartingWith(...REQUEST_BUTTON_TYPES, UNLOCK_ALL_PORTS_ENTRY.type);` (slots 0-2: `landing-request`, `docking-request`, `unlock-all-ports`; the remaining 18 slots `null`). `SHARED_LAYOUT` and `layoutSlotIndex` stay unchanged.
   - Append to `DECK_SERVERS`, after the 8438 entry: `{ name: 'requests demo', port: 8439, online: true, layout: REQUESTS_LAYOUT, layoutFile: playwrightLayoutFile(8439) }` and `{ name: 'requests offline', port: 8440, online: false, layout: REQUESTS_LAYOUT, layoutFile: playwrightLayoutFile(8440) }`. `playwright.config.ts` maps `DECK_SERVERS` and is not edited.
2. **`test/functional/support/deckPage.ts`** — next to the other URL constants (after `OFFLINE_EDIT_DECK_URL`), add `export const REQUESTS_DECK_URL = 'http://127.0.0.1:8439/';` and `export const OFFLINE_REQUESTS_DECK_URL = 'http://127.0.0.1:8440/';`. No other change in this file.
3. **`README.md` line 116** — `starts its ten test servers on ports 8429 to 8438 by itself` becomes `starts its twelve test servers on ports 8429 to 8440 by itself`.

### `test/functional/request-and-port-harness.spec.ts`

#### Structure

- Own fixture `const test = base.extend<{ pageErrors: string[] }>({ pageErrors: [ ... recordPageErrors(page) ..., { auto: true } ] })` and `test.use({ launchOptions: { args: BROWSER_ARGS } })`, as in `gear-toggle-harness.spec.ts` / `decouple-toggle-harness.spec.ts`.
- One `for (const viewport of VIEWPORTS)` loop with `test.describe(viewport.name, () => { test.use({ viewport: viewport.size }); ... })`, as in `story-9-acceptance.spec.ts`. All seven tests run at both viewports (ring spread, caption/value text metrics and the probed widths differ per viewport).
- File-level slot constants `LANDING_SLOT_INDEX = 0`, `DOCKING_SLOT_INDEX = 1`, `UNLOCK_SLOT_INDEX = 2`; test 1 asserts `REQUESTS_LAYOUT` equals `['landing-request', 'docking-request', 'unlock-all-ports', ...18 nulls]` so the three indexes are checked rather than assumed. In the harness the slots of a snapshot are `[...REQUESTS_LAYOUT]`.
- Spec-local selector constant `ROOT_SELECTOR` (`'deck-button > button'`, built from `DECK_BUTTON_TAG` plus `' > button'`), declared in this spec: `support/deckViewPage.ts` exports no root selector, and the sibling harness specs and `story-8-acceptance.spec.ts` declare it in the spec as well.
- Selectors and constants from support (`deckViewPage.ts`): `ACTION_ROUTE`, `ACTION_WARNING_TAG`, `ACTION_WARNING_TEXT`, `NEGATIVE_SETTLE_MS`, `BUTTON_SLOT_STATE`, `OFFLINE_SLOT_STATE`, `OFFLINE_BANNER_TAG`, `OFFLINE_ART_TAG`, `DECK_BUTTON_TAG`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_CONTENT_TAG`, `BUTTON_FACE_TAG`, `BUTTON_FACE_VALUE_TAG`, `DATA_STATE_ATTRIBUTE`, `QDRIVE_CAPTION`, `QUANTUM_TRAVEL_TYPE`, `layoutBody`, `mockLayoutEndpoint`, `mockActionEndpoint`, `openDeckViewHarness`, `enterEditMode`, `leaveEditMode`, `openPickerForSlot`, `pickerOption`, `pickerDialog`, `readPickerOptions`, `slotAt`, `slotsWith`, `readTileFit`, `expectContentFits`, `expectValuesInsideContent`, `readOfflineArt`, `readOfflineBanner`, `readTypography`, `parseRing`, `observeSnapshotWrites`, `resetProbe`, `rootWriteCount`, `contentWriteCount`, `rootAttributeNames`, `slotStateWriteCount`, `drainMicrotasks`, `isFocusedAndConnected`, `sitsOutsideTheButton`, `isDirectChildOfSlot`, `anyActiveElementInSlot`, `expectTabNeverFocusesSlots`, `recordActionRequests`. From `deckPage.ts`: `BOX_TOLERANCE_PX`, `measureLayout`, `expectLayoutInsideViewport`. From `deckServers.ts`: `REQUESTS_LAYOUT`. From `deckLook.ts`: `ringWidthPx`, `tileSizePx`, `facePaddingPx`, `captionLinePx`, `valueSizePx`. From `contrast.ts`: `rgbStringOf`, `contrastOnGlass`. From `stateSnapshots.ts`: `onlineStateSnapshot`, `offlineStateSnapshot`, `emptySlots`. Import only what the file uses.
- Local readers in this file (the existing pattern of `decouple-toggle-harness.spec.ts` / `gear-toggle-harness.spec.ts`; `support/deckViewPage.ts` is not extended by this task):
  - `readRequestTile(slot)`: root tag and `type` attribute, `data-state` attribute (string or `null`), `aria-label`, `--button-accent`, `box-shadow` string, `color`, caption text and caption colour, the list of value texts with the first value's computed colour and font size (or `null`), `disabled` presence, `aria-pressed`, and the `aria-live` regions on the root and its ancestors (walk parents like `readFuelTile`).
  - `readRing(root)` via `parseRing((await readTypography(root)).boxShadow)` -> `{ colour, spreadPx, inset }`.
  - `awaitProcessedSnapshot(page, probe)` exactly as in the sibling harness specs (poll `slotStateWriteCount(probe) > 0`, then `drainMicrotasks(page)`): the slot rewrites its `data-state` on every snapshot, so it is the processed barrier.
  - `requestCommandBody(type)` = `JSON.stringify({ command: type })`; `ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}'`; `refusedBody(reason)` = `JSON.stringify({ status: 'refused', reason })`; `RESPONSE_SETTLE_MS = 150`; `WARNING_STILL_VISIBLE_MS = 1300`; `WARNING_GONE_TIMEOUT_MS = 1000`; `OFFLINE_BANNER_WORD = 'OFFLINE'`; `TEXT_WIDTH_TOLERANCE_PX = 1`.

#### Tests (inside the viewport loop)

1. `AC 1: assigns the three new buttons through the picker and renders their tiles`
   - Mock `/layout` (`mockLayoutEndpoint`) with a responder returning the request body of the current pick.
   - Open the harness, send an online snapshot with `emptySlots()`; `enterEditMode(page)`; `openPickerForSlot(page, LANDING_SLOT_INDEX)`.
   - `readPickerOptions(page)`: exactly 25 options; locate `Request Landing`, `Request Docking`, `Unlock All Ports` by `optionType` `landing-request` / `docking-request` / `unlock-all-ports`; each report equals `{ tag: 'button', optionType, htmlType: 'button', text: <title>, iconCount: 0, iconMaskPath: null, iconAriaHidden: null }`; the option directly before `Request Landing` is `qt-fuel`; the three sit in consecutive landing, docking, unlock order (the seven harness stubs follow them and `Empty` is the last of the 25 options). Close the picker with Escape (no layout write yet).
   - Pick each of the three through its own picker, in slot order: open the picker for slot `n`, `pickerOption(page, type).click()`, dialog hidden, and assert the last `/layout` request is `{ method: 'PUT', contentType: 'application/json', body: layoutBody(slotsWith(n, type)) }`. The view saves the last mirrored snapshot plus the pick, so every body is the empty-slot layout with only the picked index set; do not send a snapshot between picks.
   - Send one online snapshot with `slots: [...REQUESTS_LAYOUT]` (asserting that value equals the three types + 18 nulls) and check the three tiles:
     - slots 0-2 `data-state="button"`; each slot has exactly one `deck-button > button[type="button"]`; both triggers have `aria-label` = their caption, a `null` `data-state`, empty content (no `button-face-value`, `toHaveText('')`), `enabled` (`disabled` false); captions `LANDING` / `DOCKING` / `UNLOCK PORTS` in `<button-face-caption>`.
     - the unlock tile: `data-state="inactive"` (snapshot without `doorsLocked` -> `null`), `aria-label` `UNLOCK PORTS INACTIVE`, one value `INACTIVE`, enabled, no `aria-pressed`, no `aria-live`.
2. `AC 2: a trusted tap sends the button's command word and shows no warning on acceptance`
   - `mockActionEndpoint` answering `{"status":"accepted"}`; snapshot with `[...REQUESTS_LAYOUT]`; read the three tiles before the taps.
   - For each of the three slots in order: `const response = page.waitForResponse(ACTION_ROUTE); await root.click(); await response; await page.waitForTimeout(RESPONSE_SETTLE_MS);`.
   - `endpoint.requests` equals the three records `{ method: 'POST', contentType: 'application/json', body: requestCommandBody(type) }` in slot order (`landing-request`, `docking-request`, `unlock-all-ports`).
   - No `<deck-action-warning>` in any of the three slots (and none on the page); each tile report equals the report read before the taps.
   - Then keyboard trust: `root.focus()`, Enter on the landing tile and Space on the docking tile (`waitForResponse` + settle each) -> two more records with the same bodies, still no warning, tiles unchanged.
3. `AC 3: a refused action shows the warning and keeps the tile state`
   - `mockActionEndpoint` with a responder cycling the refusal reasons `rate-limited`, `unknown-action`, `blocked` per request (`blocked` is the reason `GrpcTelemetryClient` maps the `FILTERED` protection to; the real game cannot be driven, so it is mocked). Every mocked refusal answers **HTTP 200** with the JSON refusal body (`{ body: refusedBody(reason) }`, the default status of `mockActionEndpoint`), so the browser logs no resource error and the strict zero-error `pageErrors` fixture (`expect(pageErrors).toEqual([])`) stays intact; a non-2xx status would add one `console error: Failed to load resource: the server responded with a status of ...` line, which would have to be allowlisted in AC 3 only (the `expectedPageErrors` pattern of `picker-harness.spec.ts`). Do not use a non-2xx status here.
   - Snapshot with `[...REQUESTS_LAYOUT]`; read the landing tile before its tap. For each of the three reasons: click the landing tile (`waitForResponse` + settle), the warning `<deck-action-warning>` is visible in slot 0, has `role="status"`, contains `Action refused` (`toContainText(ACTION_WARNING_TEXT)`), `sitsOutsideTheButton` and `isDirectChildOfSlot` are true; the landing tile report equals the report before the tap (caption `LANDING`, `data-state` null, enabled); the warning disappears within `WARNING_GONE_TIMEOUT_MS`.
   - Freeze frame for the duration: with the next reason, assert the warning is still visible after `WARNING_STILL_VISIBLE_MS` and gone within `WARNING_GONE_TIMEOUT_MS` (the 2 s duration).
   - Active unlock tile under refusal: send a snapshot with `[...REQUESTS_LAYOUT]` and `doorsLocked: true`; read the unlock tile (`data-state="active"`, `UNLOCK PORTS ACTIVE`, value `ACTIVE`); tap the unlock tile against the next refused outcome -> warning visible in slot 2, the unlock tile report is unchanged (still `active`, `ACTIVE`, accent `#00e6b0`, `disabled` false) and the warning clears.
4. `AC 4: the unlock tile is active when locked and inactive when unlocked or missing`
   - Snapshots with `slots: [...REQUESTS_LAYOUT]`: `doorsLocked: true` -> `data-state="active"`, `aria-label="UNLOCK PORTS ACTIVE"`, value `ACTIVE`, `--button-accent` `#00e6b0`, ring colour `rgb(0, 230, 176)` with spread `ringWidthPx(viewport.size)`, value colour `rgb(0, 230, 176)`, caption colour `rgb(159, 176, 194)`, enabled; `false` -> `data-state="inactive"`, `UNLOCK PORTS INACTIVE`, value `INACTIVE`, accent `#9fb0c2`, ring/value colour `rgb(159, 176, 194)`, enabled; `null` -> inactive; `{ withVehicle: false }` -> inactive. In every state the two trigger tiles keep `data-state` `null` and their captions.
   - Transitions: true -> false -> true -> null, asserting `data-state`, `aria-label` and the value word after each snapshot (`toHaveAttribute` / `toHaveText` are the wait barrier before reading).
   - DOM skip: with `doorsLocked: true`, `observeSnapshotWrites(slotAt(page, UNLOCK_SLOT_INDEX), { buttonRootSelector: ROOT_SELECTOR, contentTag: BUTTON_FACE_CONTENT_TAG, stateAttribute: DATA_STATE_ATTRIBUTE })`; send a snapshot with the same `doorsLocked: true` and a different unrelated field (e.g. `hydrogenFuel: 0.4`), `awaitProcessedSnapshot`, then `rootWriteCount(probe)` 0 and `contentWriteCount(probe)` 0. `resetProbe`, send `doorsLocked: false`: `rootWriteCount(probe)` 2, `rootAttributeNames(probe)` equals `['aria-label', 'data-state']`, `contentWriteCount(probe)` greater than 0, and the tile reads inactive.
5. `AC 5: while offline the tiles show caption and OFFLINE without image and send nothing`
   - `recordActionRequests(page)`; offline snapshot with `slots: [...REQUESTS_LAYOUT]`.
   - Per slot: `data-state="offline"`; one `<deck-offline-banner>` whose caption is `LANDING` / `DOCKING` / `UNLOCK PORTS` and whose word is `OFFLINE`; slot text `LANDING OFFLINE` / `DOCKING OFFLINE` / `UNLOCK PORTS OFFLINE`; `readOfflineArt(slot).count` 0 and `slot.locator(OFFLINE_ART_TAG)` count 0; `slot.locator(DECK_BUTTON_TAG)` count 0, `slot.locator('button')` count 0, `slot.locator(BUTTON_FACE_TAG)` count 0; the banner caption/value contrast check is not repeated (pinned by the story-3/6/7/9 specs).
   - Tap/click each slot -> `anyActiveElementInSlot(page)` false after each interaction, zero `/action` requests after `NEGATIVE_SETTLE_MS`, no warning anywhere, `expectTabNeverFocusesSlots(page, 4)`.
   - Reassign a slot while offline: register `mockLayoutEndpoint(page, (request) => ({ body: request.body }))` **before** `enterEditMode(page)` - a 200 answer echoing the request body, as in the Task 58 picker tests - so the save is answered inside the harness page and no `PUT /layout` leaves it for the 8429 demo server. Then `enterEditMode(page)`, open the picker for slot 0, pick `quantum-travel` (its `offlineArt` is `null`, like the other text-only plugins), assert the PUT body is `layoutBody(slotsWith(LANDING_SLOT_INDEX, 'quantum-travel'))` (slot 0 replaced, slots 1-2 unchanged from the last offline snapshot), dialog hidden; send an offline snapshot with that slot list -> slot 0 shows `<deck-offline-banner>` `QDRIVE OFFLINE` (use `QDRIVE_CAPTION`), still no `<deck-offline-art>`, slots 1-2 keep their banners; `leaveEditMode(page)`.
   - Reconnect: send an online snapshot with `slots: [...REQUESTS_LAYOUT]` -> the three interactive tiles are back (root `button`, captions, `data-state` `null` on the triggers and `inactive` on the unlock tile, `UNLOCK PORTS INACTIVE`).
6. `AC 6: captions and values fit one line at both viewports`
   - Snapshot with `[...REQUESTS_LAYOUT]` and `doorsLocked: true`, so the unlock tile carries `ACTIVE`; read both unlock states for the value fit.
   - Per tile (`readTileFit(slot, ROOT_SELECTOR)`): `expectContentFits(fit, label)` (caption one line, caption text width within the content width, caption box inside the face, no content scroll overflow); `expectValuesInsideContent(fit, label)` (the unlock value one line inside the content box).
   - Geometry pins per viewport: face box width close to `tileSizePx(viewport.size)` (112.563 / 281.484 px) within `BOX_TOLERANCE_PX`; content width close to `tileSizePx(viewport.size) - 2 * facePaddingPx(viewport.size)` (98.843 / 252.684 px); caption box height close to `captionLinePx(viewport.size)` (9.672 / 16.156 px); caption text width within `TEXT_WIDTH_TOLERANCE_PX` of the probed table (`LANDING` 32.672 / 54.5, `DOCKING` 32.594 / 54.375, `UNLOCK PORTS` 55.25 / 92.156).
   - Value pins: `ACTIVE` width 42.578 / 106.328 px and `INACTIVE` width 55.703 / 139.109 px within `TEXT_WIDTH_TOLERANCE_PX`; value font size close to `valueSizePx(viewport.size)` (17.64 / 44.064 px) via `readTypography(value)`.
   - Look and contrast: trigger roots have `--button-accent` `#4db8ff`, ring colour `rgb(77, 184, 255)` (spread `ringWidthPx(viewport.size)`), caption `rgb(159, 176, 194)`, root colour `rgb(232, 238, 245)`; unlock active ring/value `rgb(0, 230, 176)` and inactive `rgb(159, 176, 194)`. Contrast with `contrastOnGlass` on the slot surface: rings >= 3:1 (cyan 7.35:1, green 9.89:1, slate 7.23:1), caption >= 4.5:1 (7.23:1), value `#e8eef5` (root colour) >= 4.5:1 (13.73:1), unlock value >= 4.5:1, ratios in the messages.
   - Page: `expectLayoutInsideViewport(await measureLayout(page))` (no page scrollbars, slots inside the viewport).
7. `AC 6: focus and keyboard behave like the other interactive buttons`
   - Title note: see "Planning notes" below (the story has six acceptance criteria; the accessible-state and keyboard rules are part of AC 6).
   - `mockActionEndpoint` accepted; snapshot with `[...REQUESTS_LAYOUT]`. `getByRole('button', { name: 'LANDING' })`, `'DOCKING'` and `'UNLOCK PORTS INACTIVE'` each match exactly one element (exact accessible names).
   - Tab from the top of the page: first Tab focuses the landing root, second Tab the docking root, third Tab the unlock root (the grid precedes the settings button in the harness DOM). Enter on the landing root and Space on the unlock root each send one request with that tile's command word (asserted via `waitForResponse` + `endpoint.requests`).
   - Focus retention: `elementHandle` of the unlock root; snapshots `doorsLocked` `null -> true -> false -> true`; after each `data-state` / `aria-label` assertion `isFocusedAndConnected(handle)` is true.
   - No `aria-pressed` on any of the three roots, no `aria-live` on any root or ancestor, `type` attribute `button` on all three.

### `test/functional/story-10-acceptance.spec.ts`

#### Structure

- Same fixture and `test.use({ launchOptions: { args: BROWSER_ARGS } })`; `for (const viewport of VIEWPORTS)` describe with `test.use({ viewport: viewport.size })` for the five viewport-relevant AC tests (AC 1, AC 2, AC 4, AC 5, AC 6); AC 3 sits outside the loop at the default viewport (the story architecture records "AC 3 (8439, one viewport)" - the refusal feedback is not viewport-dependent).
- Imports as in `story-9-acceptance.spec.ts`: `deckPage.ts` (`BOX_TOLERANCE_PX`, `OFFLINE_REQUESTS_DECK_URL`, `REQUESTS_DECK_URL`, `SHARED_DECK_URL`, `SLOT_COUNT`, `VIEWPORTS`, `expectLayoutInsideViewport`, `expectSnapshotShape`, `isInside`, `measureLayout`, `openDeckAt`, `slotStatesOf`, `watchStateSocket`), `deckServers.ts` (`REQUESTS_LAYOUT`, `SHARED_LAYOUT`), `deckViewPage.ts` (`ACTION_ROUTE`, `ACTION_WARNING_TAG`, `ACTION_WARNING_TEXT`, `BROWSER_ARGS`, `BUTTON_FACE_CAPTION_TAG`, `BUTTON_FACE_CONTENT_TAG`, `BUTTON_FACE_TAG`, `BUTTON_FACE_VALUE_TAG`, `BUTTON_SLOT_STATE`, `DATA_STATE_ATTRIBUTE`, `DECK_BUTTON_TAG`, `DECK_PAGE_TAG`, `DECK_SLOT_TAG`, `EDIT_MODE_ATTRIBUTE`, `EDIT_MODE_ON_VALUE`, `EMPTY_SLOT_STATE`, `NEGATIVE_SETTLE_MS`, `OFFLINE_ART_TAG`, `OFFLINE_BANNER_TAG`, `OFFLINE_SLOT_STATE`, `SECOND_SLOT_INDEX`, `anyActiveElementInSlot`, `enterEditMode`, `expectContentFits`, `expectOfflineBandSpansSlot`, `expectTabNeverFocusesSlots`, `expectValuesInsideContent`, `isDirectChildOfSlot`, `leaveEditMode`, `mockActionEndpoint`, `openDeckViewHarness`, `openPickerForSlot`, `pickerDialog`, `pickerOption`, `readOfflineArt`, `readOfflineBanner`, `readPickerLayout`, `readPickerOptions`, `readTileFit`, `readTypography`, `readWordText`, `recordActionRequests`, `recordLayoutRequests`, `sitsOutsideTheButton`, `slotAt`, `slotsWith`), `deckLook.ts` (`ringWidthPx`, `tileSizePx`, `facePaddingPx`, `captionLinePx`, `valueSizePx`), `contrast.ts` (`contrastOnGlass`, `rgbStringOf`), `stateSnapshots.ts` (`onlineStateSnapshot`), `pageErrors.ts` (`recordPageErrors`). Import only what the file uses.
- Local constants: `ROOT_SELECTOR` (`'deck-button > button'`, spec-local, `support/deckViewPage.ts` exports no root selector), `LANDING_SLOT_INDEX = 0`, `DOCKING_SLOT_INDEX = 1`, `UNLOCK_SLOT_INDEX = 2`, `SHARED_OPTION_COUNT = 18`, `EMPTY_OPTION_TEXT = 'Empty'`, `ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}'`, `OK_STATUS = 200`, `OFFLINE_BANNER_WORD = 'OFFLINE'`, `RESPONSE_SETTLE_MS = 150`, `WARNING_GONE_TIMEOUT_MS = 2400`, `WARNING_STILL_VISIBLE_MS = 1300`, `WARNING_GONE_AFTER_MS = 1000`, `TEXT_WIDTH_TOLERANCE_PX = 1`, `TAB_PRESSES = 4`, `SLOT_OFFLINE_OPACITY = 0.55`, the captions/titles/types and the probed width tables.
- Local reader `readRequestTile(slot)` as in the harness spec (root tag/`type`, `data-state`, `aria-label`, `--button-accent`, `box-shadow`, `color`, caption text + colour, value texts + first value colour and font size, `disabled`, `aria-pressed`, `aria-live` regions); local `refusedBody(reason)` = `JSON.stringify({ status: 'refused', reason })` and `awaitWarningCleared(warning)` helpers.
- No spec-local copy of `readPickerOptions`, `readTileFit`, `readOfflineBanner`, `readOfflineArt`, `readWordText`, `slotStatesOf` - they live in support and are imported.

#### Tests

1. `AC 1: the assignment picker lists the landing, docking and unlock-all-ports buttons with their titles and no icon` (8435, both viewports)
   - `const layoutRequests = recordLayoutRequests(page);` then `const { firstSnapshot } = watchStateSocket(page); await openDeckAt(page, SHARED_DECK_URL);` assert the first snapshot slots equal `[...SHARED_LAYOUT]`.
   - `enterEditMode(page)`; `openPickerForSlot(page, SECOND_SLOT_INDEX)` (slot 2, headings `Assign slot 2`); `readPickerOptions(page)`:
     - length 18; the last report is `{ tag: 'button', optionType: null, htmlType: 'button', text: 'Empty', iconCount: 0, iconMaskPath: null, iconAriaHidden: null }`.
     - the reports at the three positions before `Empty` equal `Request Landing` (`landing-request`), `Request Docking` (`docking-request`), `Unlock All Ports` (`unlock-all-ports`), each `{ tag: 'button', htmlType: 'button', iconCount: 0, iconMaskPath: null, iconAriaHidden: null }`; the option directly before `Request Landing` is `qt-fuel`.
     - `readPickerLayout(page)`: dialog and surface inside the viewport (`isInside`), surface inside the dialog, `dialogScrollHeight <= dialogClientHeight`, `surfaceScrollHeight <= surfaceClientHeight`, `surfaceScrollWidth <= surfaceClientWidth`, 18 options each inside the surface with `scrollWidth <= clientWidth` and `scrollHeight <= clientHeight` and at least one label rect, every label rect inside its option box; for the three new options every label rect is also inside the viewport.
   - Close with Escape: dialog hidden, `data-edit-mode="on"` still set, `layoutRequests.requests` is empty (the picker was never used to save).
   - `leaveEditMode(page)`; `slotStatesOf(page.locator(DECK_SLOT_TAG))`: `[...SHARED_LAYOUT].filter((slot) => slot !== null).length` is 14 and the deck shows 14 slots with `data-state="button"` and `SLOT_COUNT - 14` (= 7) with `data-state="empty"`.
2. `AC 2: tapping the three tiles on the live demo deck sends the three commands and is accepted` (8439, both viewports)
   - `const actionRequests = recordActionRequests(page);` `watchStateSocket` + `openDeckAt(page, REQUESTS_DECK_URL)`; first snapshot: `slots` equals `[...REQUESTS_LAYOUT]` (and `REQUESTS_LAYOUT` equals the three types + 18 nulls); the three slots are the three types.
   - Slots 0-2 `data-state="button"` with captions `LANDING`, `DOCKING`, `UNLOCK PORTS`; the unlock tile shows `data-state="inactive"`, `aria-label` `UNLOCK PORTS INACTIVE`, value `INACTIVE` (the demo reports no door state: `doorsLocked: null`); read the three tiles.
   - Per slot in order: `const response = page.waitForResponse(ACTION_ROUTE); await root.click();` then assert `response.request().method()` `POST`, header `content-type` `application/json`, `response.request().postData()` `{"command":"landing-request"}` / `{"command":"docking-request"}` / `{"command":"unlock-all-ports"}`, `response.status()` 200 and `await response.text()` `{"status":"accepted"}`.
   - After `NEGATIVE_SETTLE_MS`: `actionRequests.requests` equals `['POST /action', 'POST /action', 'POST /action']`, no `<deck-action-warning>` on the page or in the slots, and each tile report equals the report read before the taps (no tile state change; the unlock tile stays `INACTIVE`).
3. `AC 3: a refused action shows the existing feedback and keeps the tile state` (8439, default viewport, outside the viewport loop)
   - `const layoutRequests = recordLayoutRequests(page);` then `mockActionEndpoint(page, ...)` answering the refusal reasons in order `blocked` (the `FILTERED` mapping), `rate-limited`, `unknown-action` and one more `blocked` for the unlock tap: `{"status":"refused","reason":"<reason>"}`. Every mocked refusal answers **HTTP 200** with that JSON body (`{ body: refusedBody(reason) }`, the default status of `mockActionEndpoint`), so the browser logs no resource error and the strict zero-error `pageErrors` fixture (`expect(pageErrors).toEqual([])`) stays intact; a non-2xx status would add one `console error: Failed to load resource: the server responded with a status of ...` line that would have to be allowlisted in AC 3 only (the `expectedPageErrors` pattern of `picker-harness.spec.ts`). Do not use a non-2xx status here.
   - `openDeckAt(page, REQUESTS_DECK_URL)`; wait for the three tiles; read the landing tile and the unlock tile (`INACTIVE`, `UNLOCK PORTS INACTIVE`, value `INACTIVE`).
   - Tap the landing tile per reason: the warning in slot 0 is visible, `role="status"`, contains `Action refused`, `sitsOutsideTheButton` / `isDirectChildOfSlot` true, the landing tile report is unchanged (caption `LANDING`, `data-state` null) and the warning clears within `WARNING_GONE_TIMEOUT_MS`. On the last of the three, also assert the warning is still visible after `WARNING_STILL_VISIBLE_MS` and gone within `WARNING_GONE_AFTER_MS`.
   - Tap the unlock tile against the next refused answer: the warning is visible, the unlock tile report is unchanged (`INACTIVE`, `UNLOCK PORTS INACTIVE`, value `INACTIVE`, accent `#9fb0c2`, `disabled` false), and the warning clears.
   - `layoutRequests.requests` is empty after the test (the 8439 server is read-only: no `PUT /layout`).
4. `AC 4: the unlock-all-ports tile is active when the doors are locked and inactive otherwise` (harness, both viewports)
   - `openDeckViewHarness(page)`; snapshot with `slots: [...REQUESTS_LAYOUT]` and `doorsLocked: true` -> `data-state="active"`, `aria-label="UNLOCK PORTS ACTIVE"`, value `ACTIVE`, `--button-accent` `#00e6b0`, value colour `rgb(0, 230, 176)`, ring colour `rgb(0, 230, 176)`, enabled; the two triggers keep `data-state` `null` and their captions.
   - `doorsLocked: false` -> `data-state="inactive"`, `aria-label="UNLOCK PORTS INACTIVE"`, value `INACTIVE`, accent `#9fb0c2`, value colour `rgb(159, 176, 194)`, enabled; `doorsLocked: null` -> inactive with the same values; `withVehicle: false` -> inactive.
5. `AC 5: while offline the three tiles show caption and the OFFLINE band without image and send nothing` (8440, both viewports)
   - `const actionRequests = recordActionRequests(page);` `watchStateSocket` + `openDeckAt(page, OFFLINE_REQUESTS_DECK_URL)`; first snapshot: connection `offline`, `slots` equal `[...REQUESTS_LAYOUT]`, `game` carries no `vehicle`.
   - Per slot: `data-state="offline"`, one `<deck-offline-banner>` with caption `LANDING` / `DOCKING` / `UNLOCK PORTS` and word `OFFLINE`, slot text `LANDING OFFLINE` / `DOCKING OFFLINE` / `UNLOCK PORTS OFFLINE`, `readOfflineArt(slot).count` 0, no `deck-offline-art`, no `deck-button`, no `button`, no `button-face`; `readOfflineBanner(slot)`: `surface.tileOpacity` close to 0.55, `expectOfflineBandSpansSlot(report, label)` and `isInside(report.caption, report.slot, BOX_TOLERANCE_PX)` (the `UNLOCK PORTS OFFLINE` band spans the tile width, the caption sits inside the tile - the offline banner geometry at this viewport); `readWordText(slot).lineCount` 1.
   - Tap each slot -> `anyActiveElementInSlot(page)` false, zero `/action` requests after `NEGATIVE_SETTLE_MS`, no warning, `expectTabNeverFocusesSlots(page, TAB_PRESSES)`.
   - The offline server has no reconnect path (no snapshot is sent to 8440); no reconnect assertion here.
6. `AC 6: the three captions fit one line in the tile content at both viewports with the deck look and contrast` (8439 + harness, both viewports)
   - 8439 (`openDeckAt(page, REQUESTS_DECK_URL)`): per slot `readTileFit(slot, ROOT_SELECTOR)` -> `expectContentFits`, `expectValuesInsideContent`; face box width close to `tileSizePx(viewport.size)`, content width close to `tileSizePx(viewport.size) - 2 * facePaddingPx(viewport.size)`, caption box height close to `captionLinePx(viewport.size)`, caption text widths within `TEXT_WIDTH_TOLERANCE_PX` of the probed table (32.672 / 54.5, 32.594 / 54.375, 55.25 / 92.156); `INACTIVE` value width 55.703 / 139.109 px within tolerance; trigger tiles show the base look (`--button-accent` `#4db8ff`, ring `rgb(77, 184, 255)` spread `ringWidthPx(viewport.size)`), the unlock tile the inactive look (`#9fb0c2` / `rgb(159, 176, 194)`); contrast on the slot surface (cyan ring >= 3:1, caption >= 4.5:1, root colour `rgb(232, 238, 245)` >= 4.5:1, slate ring/value >= 4.5:1); `expectLayoutInsideViewport(await measureLayout(page))`.
   - Harness with `doorsLocked: true`: the unlock tile `ACTIVE` value width 42.578 / 106.328 px within tolerance, inside the content (`expectValuesInsideContent`), value font size close to `valueSizePx(viewport.size)`, value colour `rgb(0, 230, 176)` (contrast >= 4.5:1, 9.89:1) and green ring (>= 3:1), caption `rgb(159, 176, 194)`; trigger tiles in the same snapshot still fit (`expectContentFits`).

### Planning notes

- **The seventh harness test is labelled `AC 6`.** The story lists six acceptance criteria; the focus/keyboard, `aria-pressed` and accessible-name rules are part of AC 6 ("existing look, contrast and accessible-state rules"), and the story architecture's "Acceptance-criteria coverage" table maps that check to AC 6. The architecture's harness test list labels the item "AC 7", but no seventh criterion exists, so the test title names AC 6 and the behaviour it covers. Everything else in the proposed titles is kept verbatim.
- **Slot numbering.** The story architecture writes "tiles `LANDING`, `DOCKING`, `UNLOCK PORTS` in slots 1-3" for the 8439 page; that is the 1-based UI numbering (the picker heading `Assign slot 1`), the indexes are 0, 1, 2. All assertions use indexes 0-2. For the acceptance AC 1 picker test the architecture and the assignment say "the picker for slot 1": this task opens the picker for index 1 (`SECOND_SLOT_INDEX`, heading `Assign slot 2`); the option list is identical for every slot, and the sibling `story-8-acceptance.spec.ts` already pins the slot-0 heading and list, so index 1 avoids repeating it.
- **Save mirror.** `DeckPageView.assignSlot` builds the `PUT /layout` body from the last state snapshot (`lastSlots`) plus the pick, and the save answer is not parsed into the view (`LayoutSender` returns `'saved'`). A pick therefore writes a body based on the last snapshot sent, not on earlier picks; the harness AC 1 test picks all three from one empty-slot snapshot and sends the combined snapshot afterwards.
- **No `data-button-type` on the new tile roots.** Only `OperatorModePlugin` sets it on its root; the new roots carry the caption, `aria-label` and (unlock only) `data-state`. Locate tiles by slot index.
- **Architecture AC 6 names 8440 as well.** The 8440 offline page has no tile content; its banner geometry and the `OFFLINE` word line count are asserted in the acceptance AC 5 test (`expectOfflineBandSpansSlot`, caption inside the slot, `readWordText(slot).lineCount`), the tile caption/value fit of the three captions in the acceptance AC 6 test (8439 and harness). The banner caption/value colours stay pinned by the story-3/6/7/9 specs.

## Constraints

- Only the five files listed under "Files to create / change". Do not edit `src/**`, `deck.css`, the harness page, `playwright.config.ts`, `support/deckViewPage.ts`, `support/stateSnapshots.ts`, `support/deckLook.ts`, `support/contrast.ts`, any other spec (`picker-harness.spec.ts`, `story-7-acceptance.spec.ts`, `story-8-acceptance.spec.ts` and the rest belong to Task 58 / earlier tasks), any Task 57/58 document, the story, architecture or Feature document, or `.agent/MEMORY.md`.
- `SHARED_LAYOUT` stays unchanged; `layoutSlotIndex` stays as built. The 8435-8438 servers are read-only for this task: the picker is opened and closed with Escape only, no `PUT /layout`.
- 8439 and 8440 are read-only: no `PUT /layout`, so `build/playwright-layouts/8439.json` and `8440.json` are never created. Leave no fixed-port probing beyond the configured servers.
- No comments in any new or changed code; no `test.skip`, `test.describe.skip`, `test.only` or `test.fixme` (the suite ends with zero skipped tests).
- Bounded waits only (`expect`, `expect.poll`, `waitForResponse`); the only fixed sleeps are the existing action-feedback settles (`NEGATIVE_SETTLE_MS`, `RESPONSE_SETTLE_MS`, `WARNING_STILL_VISIBLE_MS`) copied from the sibling specs. No fixed sleep for snapshots (the `deck-action-warning` duration is the only timed behaviour asserted).
- No spec-local copies of helpers that exist in `support/` (`readPickerOptions`, `readPickerLayout`, `readTileFit`, `expectContentFits`, `expectValuesInsideContent`, `readOfflineBanner`, `readOfflineArt`, `readWordText`, `slotStatesOf`, `measureLayout`, `expectLayoutInsideViewport`, `contrastOnGlass`, `parseRing`, `readTypography`); the two `readRequestTile` readers stay local, matching the sibling specs.

## Verification

- `npm run typecheck` -> exit 0 (Core import gate and the five tsconfigs, `tsconfig.functional.json` included).
- `npm run build` and `npm run build:harness` -> exit 0; byte sizes of `dist/site/deck.js`, `dist/site/deck.css` and `build/harness/deck-view-harness.js` unchanged from Task 58 (this task changes no production or harness code).
- `npx playwright test request-and-port-harness.spec.ts story-10-acceptance.spec.ts` -> record the counts: 14 harness tests (7 x 2 viewports) and 11 acceptance tests (5 x 2 viewports + AC 3 at the default viewport) = 25 passed, 0 skipped, 0 failed. Repeat with `--repeat-each=2` -> 50 passed.
- `npm run test:functional` -> record the total; all green, 0 skipped, 0 failed. The two new servers start via `playwright.config.ts` (`requests demo` 8439, `requests offline` 8440, twelve servers in total) and stop cleanly; after the run `build/playwright-layouts/8439.json` and `build/playwright-layouts/8440.json` do not exist (and no `build/playwright-layouts/` residue, as before).
- Targeted re-runs, all green: `npx playwright test picker-harness.spec.ts story-8-acceptance.spec.ts story-7-acceptance.spec.ts` (the servers and layout additions must not disturb the picker/registry/keyboard pins Task 58 updated).
- `rg` over the two new specs: no `test.skip`, `test.describe.skip`, `test.only`, `test.fixme`, no comment lines (`^\s*//`, `/\*`), no `waitForTimeout` other than the named settle constants.
- Mutation checks, each applied alone, the affected bundle rebuilt and the mutation reverted afterwards:
  1. `describeUnlockAllPorts(false)` returning the active display -> the AC 4 harness and acceptance tests fail (expected `active`, received `inactive`).
  2. `UnlockAllPortsPlugin` omitting the value word or the `aria-label` update -> the AC 4 tests fail (missing `ACTIVE` value / `UNLOCK PORTS ACTIVE` name).
  3. `RequestPlugin` command wrong (`docking-request` for the landing entry) -> the AC 2 request-body assertions fail in the harness spec and in the acceptance spec (8439).
  4. Removing the two value-colour CSS rules from `deck.css` -> the value-colour assertions fail in the harness AC 4/AC 6 and the acceptance AC 4/AC 6 tests.
  5. `offlineArt: { kind: 'glyph', icon: 'quantum_travel.svg' }` on a request plugin -> the AC 5 no-art assertions fail (`deck-offline-art` present) in the harness and acceptance specs.
  6. Removing the 8439/8440 entries from `DECK_SERVERS` or dropping the three types from `REQUESTS_LAYOUT` -> the new specs fail at startup (server not reachable) or on the layout/tile assertions.
  7. Dropping `blocked` from the mocked refusal reasons (accepting it instead) -> the AC 3 `FILTERED` case shows no warning and the assertion fails in the harness spec and in the acceptance spec.
