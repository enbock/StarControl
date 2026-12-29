# Task 18 — Offline slot presentation, reconnect and Story 3 acceptance tests

## Dependencies

Task 17

## Size

M

## Progress

- [x] Done (2026-12-29)

## Goal

Replace the transitional offline handling of Task 17 with the shared offline presentation: the slot destroys its plugin and shows the OFFLINE banner on a dimmed tile, a reconnect restores live values without a reload, and the Story 3 acceptance criteria are covered by named tests at both viewports.

## Files to create / change

- `src/Application/Deck/View/DeckSlotView.ts` (offline branch, banner)
- `src/Application/Deck/View/deck.css` (offline tile, banner)
- `test/functional/story-3-acceptance.spec.ts` (new)
- `test/functional/support/contrast.ts` (new; WCAG contrast maths for the banner check)
- `test/functional/deck-offline.spec.ts` (extend)

## Implementation instructions

### `DeckSlotView`

- New exports next to the existing ones: `OFFLINE_SLOT_STATE = 'offline'`, `DECK_OFFLINE_BANNER_TAG_NAME = 'deck-offline-banner'`, `OFFLINE_BANNER_TEXT = 'OFFLINE'`.
- `showState(state, slotIndex)` button + `!isOnlineDeckState(state)` branch (replaces the Task 17 transitional `clearSlot()`):
  - destroy a mounted instance if any (never `create`), then `replaceChildren()` and append one `<deck-offline-banner>` with `textContent = OFFLINE_BANNER_TEXT`;
  - `data-state="offline"`; no `plugin.create` and no `update` while offline.
- Online and placeholder branches unchanged: going online mounts fresh (`create` + `update(state)`) and clearing the slot removes the banner; a placeholder clears banner and content. The banner exists only while the slot is offline.
- The command-query contract stays: `showState` derives everything from the passed state; no timers and no stored connection flag.

### `deck.css`

- `:root`: add `--slot-offline-opacity` (start at `0.55`) and `--offline-color` (start at `#dfe7ef`).
- Tile rule for all three states (`background: var(--slot-bg); box-shadow: inset 0 0 0 1px var(--slot-edge)`); `deck-slot[data-state="empty"] { opacity: var(--slot-empty-opacity); }`; `deck-slot[data-state="offline"] { opacity: var(--slot-offline-opacity); }`.
- `deck-offline-banner`: fills the slot (`inline-size: 100%; block-size: 100%`), centres its text, `color: var(--offline-color)`, `font-weight: 700`, `font-size: clamp(1.2rem, 4.4vmin, 2rem)` (computed at least 18.66 px bold at both viewports), letter-spacing, no wrapping. No `role`, no `aria-live`, no `::before/::after` content - the text is a real text node.
- The dimmed slot opacity also dims the banner text: pick the variables so the composited contrast passes (next section); adjust the variables, not the structure.

### `test/functional/support/contrast.ts`

Pure helpers: parse `rgb()`/`rgba()` strings from computed styles, alpha-composite a colour over a backdrop, relative luminance and contrast ratio. Used by the acceptance spec to compute the banner contrast from computed styles (banner `color` at the slot's `opacity` over the composited tile over the page background).

### `story-3-acceptance.spec.ts`

Uses `openDeckViewHarness` and the pure-mock `routeWebSocket` from `support/deckViewPage.ts` (no `connectToServer`, so no `/state` slot of the real servers is used), the file-level launch flag, its own auto `pageErrors` fixture and a no-reload marker (`window.__deckMarker`). Both viewports via `test.describe` + `test.use({ viewport })` from `VIEWPORTS`. Test titles start with the acceptance criterion they cover.

1. **AC 1 - offline button shows the OFFLINE banner, is dimmed and shows no value**: online snapshot (slot 0 `stub-probe`, `hydrogenFuel: 0.9`) so the plugin is mounted and the value visible; offline snapshot with the same slots -> slot 0 `data-state="offline"`, one `deck-offline-banner` with text `OFFLINE`, computed slot opacity equals `--slot-offline-opacity` (below 1), no `deck-button` in the slot, the slot `innerText` is `OFFLINE` only, `destroys` 1, `creates` still 1, `updates` unchanged; a further offline snapshot with another revision does not raise `creates`, `updates` or `destroys`.
   - cold start offline: the very first snapshot is offline with slot 0 `stub-probe` -> `creates` 0, `updates` 0, `destroys` 0, `data-state="offline"`, banner visible; then an online snapshot -> `creates` 1, `updates` 1, banner gone, value `0.9` visible.
   - banner contrast: computed `fontSize` >= 18.66 px, `fontWeight` >= 700, no wrapping (one line), composited contrast ratio >= 3:1 (large bold text) at both viewports.
2. **AC 2 - tapping an offline button sends nothing**: after the offline state, record `page.on('request')`, the mock socket's sent messages and the marker; tap (`locator.tap()`) and click the offline slot, the empty slot and the settings button, and press Tab; assert `clicks` 0, no request after the recording started, nothing sent on the mock socket, `!slot.contains(document.activeElement)` and the URL unchanged.
3. **AC 3 - empty placeholder stays a placeholder offline**: offline snapshot with slot 1 `null` and slot 2 `not-registered` -> both `data-state="empty"`, no `deck-offline-banner` and no element children in them; the same for an online snapshot.
4. **AC 5 - reconnect clears the banners and shows live values again, no reload**: set the marker, offline snapshot (banner visible), then online snapshot with `hydrogenFuel: 0.5` -> zero `deck-offline-banner`, slot 0 `data-state="button"` with a `deck-button` showing `0.5`, `creates` 2, `updates` 2; the marker is unchanged (no reload).
5. **AC 6 - no STALE and no death tint**: after an online snapshot install a `MutationObserver` on `deck-page` (attributes and childList, subtree) collecting mutations; wait 700 ms without sending anything -> no mutation recorded; across all snapshots of this spec every `deck-slot` `data-state` is one of `empty`, `button`, `offline`; online snapshots never show a banner or an `offline` slot.
6. `test.skip` entries titled with their owning story: AC 4 (edit mode slot assignment works while offline - Story 8) and the action-path half of AC 2 (the Action dispatch refuses to send while offline - Story 4).

### `deck-offline.spec.ts` (real page)

- Existing 8430 offline-server test: after `firstSnapshot` (already awaited) assert 15 `deck-slot` `data-state="empty"`, zero `deck-offline-banner`, zero `deck-button`, placeholder opacity below 1.
- Add a test on the 8429 demo page: `watchStateSocket` + `firstSnapshot` (`game.connection === 'online'`), then zero `deck-offline-banner`, zero `deck-button`, 15 `empty` slots. Wait for the first snapshot in both tests before asserting, because the view only updates once `showState` has run.

## Constraints

- No server, codec or Core change; no timers in the view; no test hooks in `src/`.
- The offline slot contains no interactive element, no `aria-live` and no plugin DOM.

## Verification

- `npm run typecheck` green; `npm test` green.
- `npm run build && npm run build:harness`: `dist/site` contains no harness file; `build/harness` carries both harness bundles.
- `npm run test:functional` green: `story-3-acceptance.spec.ts` (both viewports), `deck-view-harness.spec.ts`, `deck-offline.spec.ts` and all earlier suites.
- Mutation checks: (1) remove the `replaceChildren()` before appending the banner and keep an instance mounted -> AC 1 fails (host or old value still present); (2) call `update` in the offline branch without mounting -> counters/AC 1 fail; (3) drop `--slot-offline-opacity` -> the dimmed assertion fails; (4) lower the banner font or colour below the thresholds -> the contrast check fails.
- Every Story 3 acceptance criterion has a named test or a `test.skip` naming its owning story.

## Implementation Notes

Implemented 2026-12-29 as specified; the differences and folded Task 17 review follow-ups are listed below.

- `DeckSlotView.ts`: exports `OFFLINE_SLOT_STATE = 'offline'`, `DECK_OFFLINE_BANNER_TAG_NAME = 'deck-offline-banner'`, `OFFLINE_BANNER_TEXT = 'OFFLINE'`. Button + offline branch calls `showOfflineBanner()`: `clearSlot()`, append one `<deck-offline-banner>` with `textContent = OFFLINE_BANNER_TEXT`, `data-state="offline"`; no `create` and no `update` while offline. Placeholder and online branches keep the placeholder-first order; a placeholder clears the banner (`replaceChildren`), a reconnect mounts fresh (`create` + `update(state)`) and removes the banner. No timers and no stored connection flag. Folded Task 17 review Minor 3: `clearSlot()` now removes the children and resets `data-state="empty"` before calling `destroy()` (the old `unmountPlugin()` is folded into `clearSlot()`), so a throwing `destroy()` no longer leaves a stale host or stale `data-state`; the error still propagates (fail fast).
- `deck.css`: `:root` adds `--slot-offline-opacity: 0.55` and `--offline-color: #dfe7ef`; the tile rule covers `empty`, `button` and `offline`; `deck-slot[data-state="offline"] { opacity: var(--slot-offline-opacity); }`; `deck-offline-banner` fills the slot (`inline-size`/`block-size: 100%`, flex centred), `color: var(--offline-color)`, `font-weight: 700`, `font-size: clamp(1.2rem, 4.4vmin, 2rem)` (computed 32 px at 2700 x 1224, 21.56 px at 1080 x 490), `letter-spacing: 0.08em`, `white-space: nowrap`; no `role`, no `aria-live`, no pseudo-element content. Composited contrast of the shipped values with the task's formula (banner colour at slot opacity over tile over page background) is 5.062:1 at both viewports.
- `test/functional/support/contrast.ts` (new): pure helpers `parseRgbColor`, `withOpacity`, `compositeOver`, `relativeLuminance` (fails fast on a non-opaque colour), `contrastRatio`; named exports only like the other support helper modules.
- `test/functional/story-3-acceptance.spec.ts` (new): uses `openDeckViewHarness` (pure-mock `routeWebSocket`, no `/state` slot of the real servers), its own auto `pageErrors` fixture, the file-level Chromium `--disable-features=LocalNetworkAccessChecksWebSockets` flag, the `window.__deckMarker` no-reload marker and both viewports from `VIEWPORTS`. Per viewport 7 tests (AC 1 x 3: online -> offline with counters and the dimmed opacity equal to `--slot-offline-opacity` and a further offline revision proven processed by the replaced banner element; cold-start offline then first online snapshot; large bold single-line banner with composited contrast >= 3:1; AC 2 taps/clicks on offline slot, empty slot and settings button plus Tab; AC 3 placeholders; AC 5 reconnect `creates` 2/`updates` 2; AC 6 `MutationObserver` quiet period 700 ms and state walk) and 2 `test.skip` entries (AC 4 Story 8, action-path half of AC 2 Story 4). AC 3 sends slot 0 = `stub-probe` too so the offline/online transition proves the snapshot was processed before asserting slots 1 (`null`) and 2 (`not-registered`) stay placeholder without banner or element children. AC 6 walks online -> offline -> online after the quiet period to assert every slot `data-state` is one of `empty`/`button`/`offline` and online snapshots never show a banner or an `offline` slot.
- `test/functional/deck-offline.spec.ts`: the 8430 test adds zero `deck-offline-banner`, zero `deck-button` and placeholder opacity below 1; new test on the 8429 demo page (`watchStateSocket` + `firstSnapshot` online, zero banners, zero `deck-button`, 15 `empty` slots).
- Folded Task 17 review follow-ups (files outside the task's list, needed by the above): `support/deckViewPage.ts` serves the harness page's `deck.css` (link in the harness HTML, fulfilled from `dist/site/deck.css`) so computed opacity/font/colour can be read, exposes `sentMessages` of the mock route socket (previously unobservable because a pure-mock socket emits no `page.on('websocket')`) and `readProbeCounts` now fails fast on a missing or empty probe or non-counter text (Minor 4); `fixtures/stubProbePlugin.ts` writes `'0'` into all four probes at creation (Minor 4) and adds `createFailingStubPlugin(type, failure, counters)` with failures `create`, `first-update`, `destroy` plus the exported `STUB_PLUGIN_FAILURE_MESSAGES`; `fixtures/deckViewHarness.ts` registers `stub-fail-create`, `stub-fail-update`, `stub-fail-destroy`; `deck-view-harness.spec.ts` gains 3 tests (throwing create / first update clears the slot and rethrows with no orphan host; a throwing destroy still clears the slot; named errors for missing registry, wrong slot count and missing grid child) - Minor 1 and Minor 3 pinned; new `support/pageErrors.ts` holds the single `recordPageErrors`, used by `support/deckPage.ts`, `live-state-harness.spec.ts` and both harness/acceptance specs - Nit 5 (duplication) resolved.
- Deviation: the task's Files list is extended by `support/deckViewPage.ts`, `support/pageErrors.ts`, `fixtures/stubProbePlugin.ts`, `fixtures/deckViewHarness.ts`, `deck-view-harness.spec.ts`, `live-state-harness.spec.ts` and `support/deckPage.ts` for the reasons above. Not touched: Task 17 review Minor 2 (unread stored `registry` fields on grid/page and `MountedPlugin.host`) and Nit 6 (default + named `ButtonPlugin` type imports cannot be merged under `verbatimModuleSyntax`), both still open.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1, Chromium 161.0.8219.4):

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 215 tests, 215 pass, 0 fail.
- `npm run build && npm run build:harness` -> exit 0; `dist/site`: `index.html` 570 B, `deck.css` 2250 B, `deck.js` 11838 B (+ map); 0 hits of `stub-probe`/`data-probe`/`stub-fail`/`deck-view-harness` in `dist/site`; `build/harness`: `live-state-harness.js` 8805 B, `deck-view-harness.js` 13659 B (+ maps), harness strings present there.
- `npm run test:functional` -> exit 0; 70 passed, 4 skipped (74 total), two consecutive runs (12.5 s, 11.5 s). New: 14 story-3 acceptance tests (7 x 2 viewports) + 4 skips (2 x 2 viewports), 1 demo-page `deck-offline` test, 3 `deck-view-harness` tests.
- Mutation checks (each restored afterwards; `git diff` of `DeckSlotView.ts`/`deck.css` re-checked): (1) `showOfflineBanner()` without `clearSlot()` and the instance kept mounted -> 8 story-3 tests fail (AC 1 online -> offline, AC 2, AC 5, AC 6 at both viewports, `toHaveCount` failures for the leftover host/banner count); (2) offline branch calling `this.mounted?.instance.update(state)` before the banner -> 6 story-3 tests fail (AC 1 online -> offline, AC 2, AC 5 at both viewports; counters/value); (3) removing `--slot-offline-opacity` from `:root` -> the 2 AC 1 dimmed tests fail (opacity no longer below 1); (4) `font-size: 1rem` -> the 2 AC 1 contrast tests fail (`Expected >= 18.66, Received 16`); (5) `--offline-color: #2b3540` -> the 2 AC 1 contrast tests fail (`Expected >= 3, Received 1.188`).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree against `HEAD` `bdbe00a` (Task 17): `src/Application/Deck/View/DeckSlotView.ts`, `src/Application/Deck/View/deck.css`, `test/functional/story-3-acceptance.spec.ts` (new), `test/functional/support/contrast.ts` (new), `test/functional/support/pageErrors.ts` (new), `test/functional/deck-offline.spec.ts`, `test/functional/deck-view-harness.spec.ts`, `test/functional/live-state-harness.spec.ts`, `test/functional/fixtures/deckViewHarness.ts`, `test/functional/fixtures/stubProbePlugin.ts`, `test/functional/support/deckViewPage.ts`, `test/functional/support/deckPage.ts`; folded Task 17 follow-ups (`clearSlot` order, failing stub plugins + 3 harness tests, `readProbeCounts` fail-fast, shared `recordPageErrors`); docs changes in this Task document, the Feature Task Breakdown checkbox (`Task 18` ticked) and `.agent/MEMORY.md`. No Core, server, codec or CompositionRoot file touched; `git status` lists no other files.
- Verification (run on 2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1, Chromium 161.0.8219.4):
  - `npm run typecheck` -> exit 0 (`CheckCoreImports.mjs` + the five tsconfigs).
  - `npm test` -> exit 0; 215 tests, 215 pass, 0 fail.
  - `npm run build` -> exit 0 (`dist/site`: `index.html` 570 B, `deck.css` 2250 B, `deck.js` 11838 B + map); `npm run build:harness` -> exit 0 (`build/harness`: `deck-view-harness.js`, `live-state-harness.js` + maps). Searched `dist/site/*` for `stub-probe`, `data-probe`, `stub-fail`, `deck-view-harness`, `__deckMarker`, `liveStateHarness` -> 0 hits; `build/harness/deck-view-harness.js` contains `stub-fail-create` and `deck-offline-banner`, `live-state-harness.js` neither. Grep of `src/` for `__deckMarker`/`stub-probe`/`data-probe` -> 0 hits (no test hooks in `src/`).
  - `npm run test:functional` -> exit 0; 70 passed, 4 skipped (74 tests in 9 files), 11.5 s. Two further runs of `story-3-acceptance.spec.ts` + `deck-offline.spec.ts` -> 16 passed, 4 skipped each (4.1 s, 4.2 s); repeatable.
  - Independent non-vacuity probes on build artifacts only (no source, test or config file edited; each artifact restored and byte-identical by hash afterwards): (a) `dist/site/deck.css` `--offline-color: #dfe7ef` -> `#2b3540` -> the 2 AC 1 contrast tests fail (`Expected >= 3, Received 1.188`); (b) `build/harness/deck-view-harness.js` offline branch `showOfflineBanner()` -> `clearSlot()` (Task 17 transitional behaviour) -> 14 failed / 4 skipped; (c) `showOfflineBanner()` without `clearSlot()` (instance kept mounted) -> both AC 2 tap-inertness tests fail (probe tuple differs: `clicks`/leftover button). The developer's font-size and opacity mutations were not re-run; the assertions read the same computed values and would fail on the same pattern.
  - Contrast recomputed independently: task formula 5.062:1, CSS group compositing 4.775:1 (see Finding 2), both >= 3:1; `#2b3540` variant 1.188:1.
  - Gemini not consulted: no architecture question and no unclear severity arose; the change is compliant with only Nit-level findings.

### Architecture

Compliant.

- Dependency direction: the only production changes are `Application/Deck/View/DeckSlotView.ts` (imports Core `DeckState`/`isOnlineDeckState` and sibling `View/Buttons/*`) and `deck.css`. No Infrastructure, server, codec or Core change; no new interface needed (no new I/O). `showState` stays a command returning `void` and derives everything from the passed state (no stored connection flag, no timers). The offline presentation lives in the slot shell, not in the mirror or a plugin, matching the Story 3 design (`plugin.create` is never called offline, `update` only after `create` online).
- Slot branches match the design's 2 x 2 matrix: placeholder first (`null` and unregistered type stay `empty` in both connection states), then offline -> `showOfflineBanner()` (`clearSlot()`, one `<deck-offline-banner>` with a real text node `OFFLINE`, `data-state="offline"`), then online -> `mountOrUpdate` + `data-state="button"`. `clearSlot()` clears children and resets `data-state="empty"` before `destroy()` and lets a throwing `destroy()` propagate (Task 17 Minor 3 resolved).
- Task-class ownership, UseCase `Request`/`Response`, DDD naming and file placement: no new class or Task; the new exports sit next to the existing slot constants. Composition root unchanged.
- Web application principles: no framework; layout stays in `deck.css`; unknown semantic tags (`deck-offline-banner`, harness `deck-page`/`deck-grid`/`deck-settings-button`); banner has no `role`, no `aria-live`, no pseudo-element content; offline slot holds no focusable or interactive element. Default exports intact in `src/`; `contrast.ts`/`pageErrors.ts` use named exports like the existing `support/*` helpers (test-only modules).
- Clean code: small single-purpose functions, meaningful names, named constants, fail-fast named errors, no comments in the changed/new files, no magic numbers in production code.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests | `test/functional/story-3-acceptance.spec.ts` L86-95 | The "further offline revision" check proves the snapshot was processed by asserting the banner element was replaced (`firstBanner.isConnected === false`), which pins re-creating the banner on every offline snapshot although the task only requires unchanged `creates`/`updates`/`destroys`. An idempotent offline branch would fail this check. | Acceptable under "derive everything from the passed state"; if the offline branch is ever made idempotent, prove processing by changing one slot assignment in the repeated offline snapshot instead. |
| 2 | Nit | Test accuracy / design formula | `story-3-acceptance.spec.ts` L138-147; Task 18 notes | The contrast is computed with per-layer opacity (banner colour at slot opacity over tile at slot opacity over page = 5.062:1), but CSS `opacity` composites the whole slot as a group; the rendered contrast is 4.775:1 (recomputed independently). Both exceed 3:1, so there is no acceptance risk, but the recorded margin is optimistic. | If the design formula is ever restated, use group compositing (text at slot opacity over page vs tile at slot opacity over page). |
| 3 | Nit | Test duplication | `story-3-acceptance.spec.ts` L43-52, L303-311 vs `deck-view-harness.spec.ts` L34-43, L287-295 | The auto `pageErrors` fixture wrapper, `slotsWith` and `slotAt` are duplicated between the two harness specs (the shared `recordPageErrors` helper is used, the fixture block is copied). | If a third harness spec appears, move the fixture wrapper and the small slot helpers into one shared harness support module. |
| 4 | Nit | Test strength (inherent) | `test/functional/deck-offline.spec.ts` L18-44 | Both real-page tests await the first snapshot, but the production registry is empty and all assignments are `null`, so the assertions (no banner, no `deck-button`, 15 dimmed empty slots) also hold if `showState` never ran; they pin the absence of offline UI on the real pages, not state processing (the harness covers processing). Task-prescribed; real-button behaviour is deferred to Stories 5 and 8. | Keep as is; the already-recorded Story 5/8 follow-up adds real assigned-button offline checks on the production page. |
| 5 | Nit | Test support | `test/functional/support/contrast.ts` L22-33, L52-55 | The pure helpers are exercised only through the happy path of the acceptance spec; the fail-fast branches (`parseRgbColor` rejection, `relativeLuminance` on a non-opaque colour) are untested. | Accept as a test-only helper, or add a small node test if more callers appear. |

Folded Task 17 follow-ups checked: Minor 1 (fail-fast guard tests incl. throwing `create`/first `update`/`destroy` and the three named errors) verified in `deck-view-harness.spec.ts` L168-245 and `stubProbePlugin.ts` L72-108; Minor 3 (`clearSlot` order) verified in `DeckSlotView.ts` L90-98 and by a throwing-destroy probe; Minor 4 (`readProbeCounts` fail-fast, probes initialised to `'0'`) verified in `deckViewPage.ts` L76-101 and `stubProbePlugin.ts` L30-42; Nit 5 (`support/pageErrors.ts`) verified used by all four specs/fixtures. Still open and correctly documented: Task 17 Minor 2 (unread stored `registry` fields, `MountedPlugin.host`) and Nit 6 (two type imports under `verbatimModuleSyntax`).

### Risks

- Offline colours sit on the contrast boundary: shipped values give 4.78:1 true rendered contrast against the 3:1 minimum (about 1.6x headroom). Any later change to `--deck-bg`, `--slot-bg`, `--slot-offline-opacity` or `--offline-color` must re-run the AC 1 contrast test (low likelihood, low impact; the test fails loudly).
- The acceptance spec pins the exact banner tag, counter tuple and banner re-creation; a later rework of the offline branch requires touching the spec, not the production code (low likelihood, low impact).
- Real assigned-button offline behaviour (banner, dimming, no value, reconnect) is proven only with the stub plugin until Stories 5 and 8 add the production plugin and assignment path (already tracked as a follow-up).
- Inherited from Task 16: the Chromium launch flag `--disable-features=LocalNetworkAccessChecksWebSockets` is a browser feature switch and must be re-probed on Playwright/Chromium upgrades; the harness specs fail loudly if it disappears.

### Recommended actions

- Release Task 18 for commit; no code change is required before commit.
- Add the Nit 1 (banner re-creation coupling) and Nit 2 (group-compositing formula note) items to `.agent/MEMORY.md` follow-ups so they are not dropped; Nit 3-5 are optional clean-ups.
- Keep the open Story 3 follow-ups as recorded: real-button offline checks in Story 5/8, the action-path offline gate in Story 4, the accessible offline button name in Story 5, Task 17 Minor 2/Nit 6.

### Open questions

- None.
