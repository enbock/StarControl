# Task 56 — Story 9 acceptance tests

## Dependencies

Task 54, Task 55

## Size

M

## Progress

- [ ] Not started

## Goal

Pin every Story 9 acceptance criterion in an AC-named acceptance spec at both viewports: harness tests for the arc, the levels, the `—` cases, the captions, the tap rule and the fit/contrast, and real-page checks on the shared demo server 8435 (the demo cycle) and the shared offline server 8436 (`H2 FUEL OFFLINE` / `QT FUEL OFFLINE`).

## Files to create / change

- `test/functional/story-9-acceptance.spec.ts` (new)

## Implementation instructions

Spec-only task: use the support helpers from `support/deckViewPage.ts` (Task 53/54: `readFuelTile`, `openDeckViewHarness`, `onlineStateSnapshot`, `slotsWith`, `slotAt`, `mockActionEndpoint` or `recordActionRequests`, `contrastOnTile`/`rgbStringOf`, `expectTabNeverFocusesSlots`, `DECK_OFFLINE_BANNER_TAG`, ...), `support/deckServers.ts` (`SHARED_LAYOUT`, `layoutSlotIndex`, `SHARED_DECK_URL`, `OFFLINE_SHARED_DECK_URL`) and no spec-local copies of them (a reader the spec genuinely needs goes into `support/deckViewPage.ts` in this task and is noted).

Structure: own `test = base.extend<{ pageErrors: string[] }>` with the auto fixture (the shared page has many focusable buttons), file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, a `for (const viewport of VIEWPORTS)` loop with `test.use({ viewport: viewport.size })`; the file-level constants `H2_SLOT_INDEX`/`QT_SLOT_INDEX` are the harness slots 0 and 1, and the shared-page slots derive with `layoutSlotIndex(H2_FUEL_TYPE)` / `layoutSlotIndex(QT_FUEL_TYPE)`.

### Harness tests (inside the `VIEWPORTS` loop)

1. **AC 1 / AC 2: both fuel tiles show their level as an E-F arc and the percentage as a number.** Snapshot `hydrogenFuel: 0.7, quantumFuel: 0.42` on slots 0/1 -> each slot has one display-only `<button-face>` root (no `<button>`, not focusable), caption `H2 FUEL` / `QT FUEL`, `<fuel-art>` with `<fuel-dial>`/`<fuel-arc>`/`<fuel-value>`/two `<fuel-end>` (`E`, `F`, both `aria-hidden="true"`, the arc `aria-hidden="true"`), value `70%` / `42%`, `data-state="normal"`, fill 0.7 / 0.42 and sweep 189 / 113.4 deg; the accessible face text is `H2 FUEL 70%` / `QT FUEL 42%` (walk that skips `aria-hidden` subtrees); no `aria-pressed`, no `aria-label` on the face, no `aria-live` ancestor.
2. **AC 3: the low and critical thresholds change the arc colour.** Table over `hydrogenFuel` (and one row for `quantumFuel`): `0.26` normal `#4db8ff`, `0.25` low `#e88c28`, `0.11` low, `0.10` critical `#ff5a52`, `0.006` critical (`1%`), `1` normal (`100%`, sweep 270 deg), `0` critical (`0%`, sweep 0 deg) -> `data-state`, ring accent, arc `--fuel-color`, value text and sweep; the level always matches the printed percent (`<= 10` critical, `<= 25` low, else normal).
3. **AC 4: a vehicle without quantum fuel shows `—` on QT only.** `hydrogenFuel: 0.9, quantumFuel: null` -> QT `data-state="unavailable"`, one `<button-face-value>` `—`, no `<fuel-art>`, muted value colour (`#7d8b99`, contrast >= 4.5:1), edge ring `#2c3947`; H2 still reads `90%` normal.
4. **AC 5: no vehicle data shows `—` on both.** `withVehicle: false` -> both tiles `unavailable` with `—`; `hydrogenFuel: null, quantumFuel: 0.5` -> H2 `—`, QT `50%` normal. Keep the two hydrogen layers named apart (Gemini catch): `hydrogenFuel: null` is the no-vehicle / non-finite case (`—`); `hydrogenFuel: 0` is the mapper's "absent `hydrogen_fuel` in a present `instruments` message" case (`0%` critical, no art change, cold start on a fresh tile included) - the snapshots are crafted states, the mapper rule itself stays pinned in `TelemetryFrameMapper.test.ts`.
5. **AC 6: a fuel tap sends no action.** With a mocked `/action`, a trusted click and a tap on both tiles -> zero requests after the negative settle, no `<deck-action-warning>`; `expectTabNeverFocusesSlots(page, 4)`; no focusable element inside a fuel slot.
6. **AC 7: the captions.** `H2 FUEL` and `QT FUEL` are the captions in the reading states, in `unavailable` and on the offline banner (`H2 FUEL OFFLINE`, `QT FUEL OFFLINE`).
7. **Fit, geometry and contrast at this viewport.** For `hydrogenFuel` 1 / 0.7 / 0.25 / 0.10 / 0 / null and both tiles: caption one line inside the face; dial square inside the content box; arc box = dial box; `<fuel-value>` inside the ring hole (dial box inset by `--fuel-arc-thickness`) for `100%`; both `<fuel-end>` boxes inside the dial; content without scroll overflow; glyph box identical across states; contrast (ratio in each message): arc/ring >= 3:1 for the three levels, value and caption >= 4.5:1, unavailable value >= 4.5:1.

### Real-page tests

8. **8435: the shared demo shows both fuel tiles and the demo cycle covers every level it emits.** First `/state` snapshot slots equal `SHARED_LAYOUT`; slots 12/13 (derived) hold `h2-fuel` / `qt-fuel` with captions `H2 FUEL` / `QT FUEL`. Wait for a start barrier first (Gemini catch): both fuel slots leave `data-state="empty"` and both tiles have a `<fuel-face>` reading or `unavailable` with a non-empty value text, so an initial placeholder or cold `—` is not mistaken for a cycle sample. Then collect in one `page.evaluate` with a 50 ms interval for 8000 ms (the 6 s cycle repeats, so the window covers every step from any start): per tick read both tiles' `data-state`, displayed value text, `--fuel-fill` and art presence inside the same page callback (never three separate Playwright reads that could straddle a 500 ms snapshot and pair a `low` state with a `70%` text). Assert per sample: `valueText` is `—` or `^\d{1,3}%$`; `—` <=> `data-state="unavailable"` and no art; otherwise `data-state` equals the level of the printed percent and `--fuel-fill` equals percent / 100; the H2 tile shows at least one normal reading, `22%` low and `—`; the QT tile shows at least one normal reading, `8%` critical and `—`. Then a real click/tap on both tiles -> zero `/action` requests after the negative settle and no warning.
9. **8436: the shared offline page shows `H2 FUEL OFFLINE` and `QT FUEL OFFLINE`.** Both fuel slots are `offline` with `<deck-offline-banner>` caption + word `OFFLINE` (text `H2 FUEL OFFLINE` / `QT FUEL OFFLINE`), no `deck-button`/`button-face`, slot opacity 0.55, word contrast >= 3:1 and caption >= 4.5:1 composited on the tile (same helpers as story-7), tap sends no `/action`, no focusable element in the slots.

## Constraints

- Spec-only task: no production, CSS, support (beyond a genuinely needed reader), config or server change; no fixed sleeps for the demo cycle (one 8 s sample loop); the 8435/8436 tests are read-only (no picker, no `/layout` request).
- No comments; no spec-local copies of helpers that live in support; no `test.skip` (the suite ends with zero skipped tests).
- The fuel types are display-only and never appear in the story-7 keyboard walk; do not duplicate that test here.

## Verification

- `npm run typecheck`, `npm run test:functional` green with zero skipped tests; `npx playwright test story-9-acceptance --repeat-each=2` passes (read-only spec, safe in parallel; the serial editable-server note does not apply).
- Run the harness tests at both viewports; the 8435 sample loop sees the H2 low `22%` and the QT critical `8%` step within the 8 s window from any start offset (the poll/evaluate window must exceed the 6 s cycle by a margin).
- Mutation checks (revert each): classifying on the raw ratio (`value <= 0.25`) fails test 2's `0.254`-style row and the 8435 consistency assertion; dropping the `data-state` state rules fails test 2; rendering the arc on `unavailable` fails tests 3/4; making the face interactive (`interactive: true`) fails test 5 and the `<button-face>` assertions; swapping the captions fails test 6; giving the fuel tile an action command fails test 5 and the story-7 Tab-order test; removing the two fuel types from `SHARED_LAYOUT` fails tests 8/9.
