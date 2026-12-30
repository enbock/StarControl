# Task 50 — Story 8 operator mode acceptance tests and the Story 3-7 un-skips

## Dependencies

Task 43, Task 48, Task 49

## Size

M

## Progress

- [ ] Not started

## Goal

Pin the operator mode acceptance criteria at both viewports (harness and the real shared page 8435/8436) in the AC-named Story 8 acceptance spec, and replace the five `test.skip` entries of Stories 3-7 with real tests.

## Files to create / change

- `test/functional/story-8-acceptance.spec.ts` (new; operator mode part)
- `test/functional/story-3-acceptance.spec.ts` (AC 4 skip -> real test)
- `test/functional/story-4-acceptance.spec.ts` (edit-mode skip -> real test)
- `test/functional/story-5-acceptance.spec.ts`, `story-6-acceptance.spec.ts`, `story-7-acceptance.spec.ts` (the "Given the button is assigned" skip -> real test each)

## Implementation instructions

### `story-8-acceptance.spec.ts` — operator mode part

Own `test = base.extend<{ pageErrors: string[] }>` with the auto fixture (not the `support/deckPage.ts` `test`: the shared page has many focusable buttons), `test.use({ launchOptions: { args: BROWSER_ARGS } })`, a `for (const viewport of VIEWPORTS)` loop with `test.use({ viewport: viewport.size })`, imports from the support modules (`deckPage`, `deckViewPage`, `deckServers`, `contrast`) and no spec-local copies of shared helpers.

1. **AC 1 harness**: snapshot with slots 0..8 = the nine operator types (from `OPERATOR_MODE_BUTTON_TYPES` / `SHARED_LAYOUT`), `operatorMode: null` -> each slot has one native `button` root with `data-button-type` = its type, caption = the catalog caption, `getComputedStyle(glyph).maskImage` pathname ending `/icons/<catalog icon>`, `aria-label` `<CAPTION> INACTIVE`; the nine captions and the nine mask paths are pairwise distinct; `servedIcons` contains the nine icon files; no tile has `aria-pressed` or an `aria-live` ancestor.
2. **AC 2 / AC 4 harness**: `operatorMode: 'flight'` -> slot 0 `data-state="active"`, accent `#00e6b0`, glyph `rgb(0, 230, 176)`, marker `visibility: visible`, `aria-label` `FLIGHT ACTIVE`; the other eight `inactive` (`#9fb0c2`, `rgb(159, 176, 194)`, marker hidden, `... INACTIVE`); `operatorMode: 'missile'` -> only slot 3 active; `operatorMode: null` -> none active, no tile `disabled`/`inert`, all still native buttons.
3. **AC 1 fit and contrast at this viewport**: for all nine tiles the caption is one line inside the face, the glyph a non-zero square inside the content box, the marker inside the slot, the content without scroll overflow; active and inactive keep the same glyph box; glyph/ring/marker colours against the tile `#1a222c` >= 3:1, caption >= 4.5:1 (ratio in the assertion message).
4. **AC 2 / APG harness**: `getByRole('button', { name: 'FLIGHT ACTIVE' })` and `'FLIGHT INACTIVE'` find the flight button in the matching state; after `Tab` the focused operator button shows the inside focus ring (`solid`, 2px, offset `-6px`, band inside the slot) and `Enter` / `Space` each send one request; the same node stays focused across active -> inactive.
5. **AC 3 / AC 4 harness**: mock `/action` accepted: click the flight tile -> one `POST` `{"command":"operator-mode-flight"}`, no warning, active unchanged until a snapshot with `operatorMode: 'combat'` (slot 0 inactive, slot 1 active, one request total); mock a refused answer: click -> warning visible (~1.5 s), gone within 1 s, state unchanged.
6. **AC 1-4 on 8435**: first snapshot slots equal `SHARED_LAYOUT`; the operator slots (indexes derived with `SHARED_LAYOUT.indexOf`) show their captions; over one observation window of about 8 s sampling every 50 ms: each of the nine modes is seen active at least once (not strictly once - the 6 s cycle repeats flight and none inside an 8 s window), `none` (zero active tiles) is seen, at most one operator tile is active in every sample, and every active tile sits in the slot of the mode it names; a real tap on an operator tile sends `POST /action` `{"command":"operator-mode-<mode>"}` (the mode currently shown as active on that tile or the tile's own mode), response 200 `{"status":"accepted"}`, no warning after the settle, and the highlight keeps following the demo cycle.
7. **AC 4 on 8436**: an operator slot shows `<CAPTION> OFFLINE` in `<deck-offline-banner>` with no button and no `deck-button` (sanity on one or two modes; the caption/word contrast is already pinned by the Story 3/6/7 specs).

### Replaced skips

- **`story-3-acceptance.spec.ts` AC 4** (inside its viewport loop): harness, offline snapshot with slot 0 = `stub-probe`; `mockLayoutEndpoint` 200; enter edit mode (Settings), click slot 0's edit button -> picker, pick `quantum-travel` (`[data-button-type="quantum-travel"]`) -> request body `{"slots":["quantum-travel",null x 14]}`, dialog closed, edit mode still on; push an offline snapshot with the new slots -> slot 0 shows `<deck-offline-banner>` caption `QDRIVE`, word `OFFLINE`; leave edit mode.
- **`story-4-acceptance.spec.ts` AC 1 / AC 5** (where the skip sits): harness, online snapshot slot 0 = `stub-probe`, mock `/action` accepted; enter edit mode; clicking the centre of the tile (the edit button) sends no `/action` request (non-retrying count after the negative settle) and shows no warning, and opens the picker (close it with Escape); leave edit mode and click the tile -> one request (positive control).
- **`story-5-acceptance.spec.ts`** ("Given the button is assigned"): harness with empty slots -> edit mode -> slot 0's edit button -> pick `quantum-travel` (mock `/layout` recorded with `{"slots":["quantum-travel",null x 14]}`) -> push a snapshot with slot 0 = `quantum-travel` and `quantumTravel: { phase: 'traveling', etaSeconds: 42, remainingDistanceM: 8_390_000_000 }` -> slot 0 shows `QDRIVE`, `0:42`, `8.39 Gm`; leave edit mode. Keep the file-level position of the skip (default viewport, own base and `pageErrors` fixture).
- **`story-6-acceptance.spec.ts`**: same shape -> pick `gear-toggle` -> snapshot with `gear: 'deployed'` -> slot 0 shows the GEAR face with `data-state="deployed"` and the art; leave edit mode.
- **`story-7-acceptance.spec.ts`**: same shape -> pick `decouple-toggle` -> snapshot with `ifcsCoupled: true` -> slot 0 shows `COUPLED`; leave edit mode.

## Constraints

- Spec-only task: no production, config or support change (if a helper is missing, reuse the Task 47/48 exports; extend `support/deckViewPage.ts` only inside this task if strictly needed and note it).
- The 8435/8436 tests are read-only: no pick and no `/layout` request there (the exact picker list test is Task 51).
- No comments; no fixed sleeps for the demo cycle; no spec-local copies of moved helpers.

## Verification

- `npm run typecheck`, `npm run test:functional` green with ten servers; the five earlier skips are gone (the suite shows no skipped test naming Story 8 for these).
- 8435: the observation sees all nine modes and `none` within the window; the real operator tap answers 200 accepted.
- Mutation checks: removing the operator active CSS rule fails the harness state assertions; moving a mode's mask to another file fails test 1; making operator tiles `disabled` when no mode is reported fails test 2; reverting one un-skip to a skip is visible in the skip count.
