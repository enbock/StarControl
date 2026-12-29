# Task 18 — Offline slot presentation, reconnect and Story 3 acceptance tests

## Dependencies

Task 17

## Size

M

## Progress

- [ ] Not started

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
