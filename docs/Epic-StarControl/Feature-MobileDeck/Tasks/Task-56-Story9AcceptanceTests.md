# Task 56 — Story 9 acceptance tests

## Dependencies

Task 54, Task 55

## Size

M

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 in the working tree on top of `a00f62a` (Task 55), not committed. Spec-only task: no production code, CSS, config, server, layout or README change, no new dependency, no comment; the support module gained readers only (noted below). The `src/` files touched during the mutation checks were reverted (`git diff` empty there; `git hash-object` equals `HEAD`; `git status` may still list `FuelPlugin.ts`, `fuelCatalog.ts`, `fuelDisplay.ts`, `deck.css` and `deckServers.ts` as ` M` from the index stat cache - `git diff` and `git add --dry-run -A` show only the new spec and the changed test/support files, and the worktree files are LF so the built `deck.css` stays 14828 B).

### Files

- `test/functional/story-9-acceptance.spec.ts` (new, 9 tests per viewport = 18): own `pageErrors` auto fixture, file-level `test.use({ launchOptions: { args: BROWSER_ARGS } })`, `for (const viewport of VIEWPORTS)` describe with `test.use({ viewport: viewport.size })`; file-level `H2_SLOT_INDEX = 0` / `QT_SLOT_INDEX = 1` for the harness, `SHARED_H2_SLOT_INDEX` / `SHARED_QT_SLOT_INDEX` from `layoutSlotIndex(H2_FUEL_TYPE)` / `layoutSlotIndex(QT_FUEL_TYPE)` for the shared page.
  - Harness: AC 1/AC 2 (one `<button-face>` root, no `<button>`, `<fuel-art>` > `<fuel-dial>` > `<fuel-arc aria-hidden="true">` + `<fuel-value>` + two `<fuel-end data-end="empty|full" aria-hidden="true">` `E`/`F`, `70%`/`42%`, `normal`, fill 0.7/0.42, sweep 189/113.4 deg, accessible text `H2 FUEL 70%` / `QT FUEL 42%` from an `aria-hidden`-skipping walk, raw `faceText` stays `…EF`, no `aria-pressed`, no `aria-label`, no `aria-live` ancestor, no focusable element in the slots); AC 3 (12-row table: `1`, `0.26`, `0.255`, `0.254`, `0.25`, `0.11`, `0.105`, `0.104`, `0.10`, `0.006`, `0` on hydrogen plus `0.25` on quantum -> state, value text, level == level of the printed percent, fill, sweep, arc `--fuel-color` hex, ring accent hex, white value); AC 4 (`hydrogenFuel: 0.9, quantumFuel: null` -> QT `unavailable`, one `<button-face-value>` `—`, no art, fill/sweep/arc `aria-hidden` null, accent `#2c3947`, muted value `rgb(125, 139, 153)`, contrast >= 4.5:1 with the ratio in the message, H2 `90%` normal sweep 243); AC 5 (`withVehicle: false` -> both `—` with contrast, `hydrogenFuel: null, quantumFuel: 0.5` -> H2 `—` named the no-vehicle/non-finite layer and QT `50%` normal, `hydrogenFuel: 0, quantumFuel: 0.5` -> H2 `0%` critical with art named the absent `hydrogen_fuel` layer pinned in `TelemetryFrameMapper.test.ts`, QT still `50%`); AC 6 (mocked `/action`, `click` + `tap` on both tiles -> empty `requests` after `NEGATIVE_SETTLE_MS`, no warning anywhere, `expectTabNeverFocusesSlots(page, 4)`, no focusable element in the two slots); AC 7 (captions `H2 FUEL`/`QT FUEL` in `normal`, `low`, `critical`, `unavailable`, on the offline banners `H2 FUEL OFFLINE`/`QT FUEL OFFLINE` with no `deck-button`/`button-face`, and again after reconnecting); fit/geometry/contrast (`hydrogenFuel`+`quantumFuel` 1 / 0.7 / 0.25 / 0.10 / 0 / null for both tiles: caption one line inside the face, no content scroll overflow, caption >= 4.5:1, dial non-zero square inside content, arc box == dial box, value inside `insetBox(dial, ringThickness)` in every reading, both ends inside the dial, value `#e8eef5` >= 4.5:1, arc >= 3:1 with ratio messages, unavailable placeholder inside content and muted value >= 4.5:1, dial/arc/end boxes identical across all reading states per tile).
  - Real page 8435: first `/state` snapshot equals `SHARED_LAYOUT`, slots at the two layout indexes hold `h2-fuel`/`qt-fuel`, captions rendered, start barrier (`expect.poll` 1000 ms: both slots `data-state="button"`, a `button-face` root in `normal`/`low`/`critical`/`unavailable` with non-empty value text), one `page.evaluate` sampling loop (50 ms x 8000 ms, >= 100 samples; ~161 observed) reading per tick both tiles' face `data-state`, value text (`<fuel-value>` or `<button-face-value>`), computed `--fuel-fill` and `<fuel-art>` presence in the same callback; per sample value text matches `^(—|\d{1,3}%)$`, `—` <=> `unavailable` with no art and no fill, otherwise state == level of the printed percent and fill == percent / 100 and art present; H2 sees a normal reading, `22%` low and `—`, QT sees a normal reading, `8%` critical and `—`; then `click` on H2 and `tap` on QT -> zero `/action` after the negative settle, no warning, no focusable element in the two slots.
  - Real page 8436: first snapshot offline with `SHARED_LAYOUT`, both fuel slots `offline` with `<deck-offline-banner>` caption + `OFFLINE` and slot text `H2 FUEL OFFLINE` / `QT FUEL OFFLINE`, no `deck-button`/`button-face`, slot opacity 0.55, word >= 3:1 and caption >= 4.5:1 composited with `readOfflineBanner` + `contrastOnTile`, tap on each slot sends no `/action`, no warning, no focusable element in the slots, `expectTabNeverFocusesSlots(page, 4)`.
- `test/functional/support/deckViewPage.ts`: `readFuelTile` report gained `arcAriaHidden`, `accessibleText` (DOM walk skipping `aria-hidden="true"` subtrees), `ariaPressed`, `ariaLabel`, `liveRegions` (new module constants `ARIA_PRESSED_ATTRIBUTE`, `ARIA_LIVE_ATTRIBUTE`); new shared `FuelFitReport` + `FuelFitSelectors` + `readFuelFit(slot, selectors)` (moved from `fuel-harness.spec.ts`, Task 54 review Nit 5) and `OfflineBannerReport` + `readOfflineBanner(slot)` (moved from `story-6-acceptance.spec.ts` / `story-7-acceptance.spec.ts`).
- `test/functional/fuel-harness.spec.ts`: local `FuelFitReport`, `FuelFitSelectors`, `readFuelFit` deleted and the shared `readFuelFit(slot, FIT_SELECTORS)` imported; redundant `expect(endpoint.count()).toBe(0)` after `toEqual([])` dropped (Task 54 review Nit 4); the `Surface` type import dropped with the moved interface. No assertion weakened.
- `test/functional/story-6-acceptance.spec.ts`, `test/functional/story-7-acceptance.spec.ts`: local `readOfflineBanner` + `OfflineBannerReport` replaced by the shared import; assertions, messages and tolerances unchanged. `story-5-acceptance.spec.ts` keeps its own variant (different shape and slot-over-page formula).

### Task 54 / Task 55 review follow-ups folded in

- Task 54 review Minor 1 (accessibility gap): AC 1/AC 2 asserts `<fuel-arc aria-hidden="true">`, both `<fuel-end>` `aria-hidden="true"`, and the accessible text `H2 FUEL 70%` / `QT FUEL 42%` (mutations dropping the arc's or the ends' `aria-hidden` fail at both viewports).
- Task 54 review Nit 4 (redundant `count()`): removed from `fuel-harness.spec.ts`.
- Task 54 review Nit 5 (`readFuelFit` into support): done for the fuel reader (`readFuelFit(slot, selectors)` in `support/deckViewPage.ts`, used by both fuel specs). The operator fit reader `readOperatorFit` stays local in `operator-mode-harness.spec.ts` (other half of the Nit, still open).
- Task 55 review Nit 3 (no permanent test for the rendered 8435/8436 fuel tiles): pinned by the two real-page tests above.
- Not folded in (still open): Task 54 Nit 2 (`FuelKind` ternary -> exhaustive switch), Nit 3 (stricter `sweepDegreesOf` validation), the operator fit reader half of Nit 5.

### Deviations and notes

- Support reader changes beyond the task's "genuinely needed reader" wording: `readFuelTile` report extension, `readFuelFit` move (Nit 5) and `readOfflineBanner` move (avoids a sixth spec-local copy of the banner colour read; story-6/7 only swap the local copy for the import). No assertion in any existing spec changed.
- `DECK_OFFLINE_BANNER_TAG` in the task text is the existing `OFFLINE_BANNER_TAG`.
- `readOfflineBanner` is shared for story-6/7/9; the reader lives in `support/deckViewPage.ts` and returns `{ wordColor, captionColor, surface }`.
- 8435 sample count: ~161 samples in 8 s; the loop starts after the barrier, so the window exceeds the 6 s cycle by ~2 s from any start offset.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs incl. `tsconfig.functional.json`).
- `npx playwright test --list` -> 313 tests in 25 files (295 + 18 new).
- `npm test` -> exit 0; 438/438 (no production or unit test file changed).
- `npm run build` -> exit 0; `dist/site/deck.js` 30453 B, `dist/site/deck.css` 14828 B; `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 32849 B (all byte sizes unchanged: test-only task).
- `npm run test:functional` -> exit 0; 313 passed, 0 skipped (1.4 min), `build/playwright-layouts/` absent afterwards.
- `npx playwright test story-9-acceptance --repeat-each=2` -> 36 passed (21.7 s).
- The 8435 sampling tests take ~8.8-8.9 s per viewport (the 8 s observation window); the harness tests 0.2-0.6 s each.
- `rg` over `test/functional/*.spec.ts`: no `test.skip`, `describe.skip` or `.only`; no spec-local `readFuelFit`, `readOfflineBanner` (except story-5's own variant) or `OfflineBannerReport` (except story-5); no comments added in the changed spec/support code.

### Mutation checks (each applied alone, bundles rebuilt, reverted)

1. Raw-ratio level (`level: levelFor(clamped * 100)` in `fuelDisplay.ts`): AC 3 fails at both viewports on `hydrogen fuel 0.254 shows 25% low` (root `data-state` expected `low`, received `normal`). The 8435 consistency assertion stayed green: no demo value lies in the 0.25-0.255 or 0.10-0.105 band (H2 `0.22` -> `22%`, QT `0.08` -> `8%`, rest well above 25 %); the demo-cycle assertion cannot catch this mutation, the threshold table does.
2. Low/critical face state rules removed from `deck.css`: AC 3 and AC 5 fail at both viewports (4 failed).
3. `<fuel-art>` rendered on `unavailable` (content always the art root): AC 4 and AC 5 fail at both viewports, the 8435 test (`--grep "AC 5"` also matches its title) fails too - 6 failed.
4. Face root interactive (`interactive: true`): 16 failed / 2 passed (only the 8436 offline test passes; AC 1/AC 2 `<button-face>`/no-`<button>`, AC 6, all reading tests fail).
5. Captions swapped in `fuelCatalog.ts`: AC 1/AC 2, AC 7 harness and 8436 fail at both viewports (6 failed; the 8435 caption assertions are the same `toHaveText` pin).
6. `<fuel-arc>` `aria-hidden` removed: AC 1/AC 2 fails at both viewports on the `<fuel-arc aria-hidden="true">` locator assertion.
7. `<fuel-end>` `aria-hidden` removed: AC 1/AC 2 fails at both viewports on `report.ends` equality (and the accessible text would read `H2 FUEL 70%EF`).
8. `FuelPlugin.command = 'gear-toggle'`: `story-7-acceptance.spec.ts` Keyboard order fails at both viewports (the registry-derived Tab walk expects the fuel tiles). The AC 6 spec still passes: `DeckSlotView.dispatchTap` requires a `<button>` inside the slot host and the fuel face root is `<button-face>`, so a tap sends nothing while the face stays non-interactive; the display-only guarantee is the pair (non-interactive root caught by check 4, `command: null` caught by story-7 and the registry unit test).
9. `...FUEL_BUTTON_TYPES` removed from `SHARED_LAYOUT`: `story-9-acceptance.spec.ts` fails at collection with `The shared deck layout has no h2-fuel slot.` (the file-level `layoutSlotIndex` derivation), so the shared-page tests cannot silently pass with the fuel slots missing.

### Manual checks (stay manual, recorded as open Story 9 Nits)

- Real-game check of `hydrogen_fuel` / `quantum_fuel` against the ship HUD (the demo cycle and the harness snapshots exercise every threshold; a present `instruments` message without `hydrogen_fuel` shows `0%` critical by design).
- Physical-phone check of the fuel tiles (dial size, `100%` inside the ring hole, the small `E`/`F` ends, the orange/red warning colours at the real glass, the picker with 15 entries).
- No Gemini consultation this task: the released design was executed as specified and no architecture question or unclear severity arose.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: working tree against `HEAD` (`a00f62a`, Task 55): new `test/functional/story-9-acceptance.spec.ts`; changed `test/functional/support/deckViewPage.ts`, `test/functional/fuel-harness.spec.ts`, `test/functional/story-6-acceptance.spec.ts`, `test/functional/story-7-acceptance.spec.ts`; docs `.agent/MEMORY.md`, `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 56 checkbox), this Task document. The ` M` entries for `src/Application/Deck/View/Buttons/Fuel/FuelPlugin.ts`, `fuelCatalog.ts`, `fuelDisplay.ts`, `src/Application/Deck/View/deck.css` and `test/functional/support/deckServers.ts` are an index stat-cache artefact: `git diff --numstat -- src/ test/functional/support/deckServers.ts` is empty and `git hash-object` equals `git rev-parse HEAD:<path>` for all five.
- Verification: `npm run typecheck` exit 0 (Core import gate + five tsconfigs); `npm test` exit 0, 438/438; `npx playwright test --list` 313 tests in 25 files; `npm run build` exit 0 (`dist/site/deck.js` 30453 B, `dist/site/deck.css` 14828 B); `npm run build:harness` exit 0 (`build/harness/deck-view-harness.js` 32849 B); `npm run test:functional` exit 0, 313 passed / 0 skipped (1.4 min), `build/playwright-layouts/` absent afterwards; `npx playwright test story-9-acceptance --repeat-each=3` 54 passed (30.9 s); `rg` over `test/functional/**/*.spec.ts`: no `.only`, `test.skip`, `describe.skip` or `test.fixme`; no comment tokens in the new spec and no added comment lines in the `deckViewPage.ts` diff; `readFuelFit`/`readOfflineBanner`/`OfflineBannerReport` exist only in `support/deckViewPage.ts` (plus story-5's own differently shaped variant).

### Architecture
Compliant. `story-9-acceptance.spec.ts` is a pure view-layer acceptance spec: it imports the shared readers and constants from `test/functional/support/deckViewPage.ts`, `support/deckPage.ts`, `support/contrast.ts`, `support/deckServers.ts` and `support/stateSnapshots.ts`, uses the `VIEWPORTS` loop with a per-viewport `test.use({ viewport })` and a file-level `launchOptions` with `BROWSER_ARGS`, and touches no production, CSS, config or server file (verified by hash against `HEAD`). No Core/Application/Infrastructure dependency direction is affected; no new production code exists to violate the layer rules. The support changes are reader-only additions and two moves of existing local readers (`readFuelFit`, `readOfflineBanner`) into the shared module; the story-6/7/`fuel-harness` diffs only swap the local copies for the shared import, with identical function bodies and no changed assertion (the single removed line, `expect(endpoint.count()).toBe(0)`, is redundant after `toEqual([])` and was the recorded Task 54 Nit 4). The new file has no comments, no `test.skip`/`.only`, no fixed sleep for the demo cycle (one 50 ms × 8000 ms `page.evaluate` loop; the only `waitForTimeout` is `NEGATIVE_SETTLE_MS` for the negative action checks), and the 8435/8436 tests are read-only (no picker, no layout PUT).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Hygiene / DRY | `test/functional/story-9-acceptance.spec.ts:134-135`, `892-913` | `FOCUSABLE_ELEMENT_SELECTOR` repeats the selector literal held privately in `test/functional/support/deckPage.ts:80` (`FOCUSABLE_SELECTOR`), and `focusableElementsInSlots` is a generic reader used at three call sites; the task's "no spec-local copies of helpers that live in support" rule argues for one definition | Export the selector (or the reader) from `support/deckPage.ts`/`support/deckViewPage.ts` and import it; optional, not blocking |
| 2 | Nit | Coverage precision | `test/functional/story-9-acceptance.spec.ts:673-677` | The fit contrast check computes `contrastOnTile(rgbStringOf(arcColour), …)` from the checkpoint constant, not from the measured `report.arcColor`, and the ring accent (`--button-accent`) contrast is never computed directly; the task text asks for "arc/ring >= 3:1". Coverage is transitive today because AC 3 (and AC 1/2, AC 4) pins the measured `arcColor` and `accent` to the same per-level hex constants that the fit loop contrasts | In the fit loop also assert `report.arcColor`/`report.accent` equal the checkpoint colour (or contrast the measured `report.accent`); optional |
| 3 | Nit | Duplication | `test/functional/story-9-acceptance.spec.ts:117` | `ACCEPTED_OUTCOME_BODY = '{"status":"accepted"}'` is now the sixth spec-local copy (story-3, gear, decouple, fuel harness, story-9) | One shared constant in `support/deckViewPage.ts` if the harness specs are touched again; optional |
| 4 | Nit | Test robustness (F.I.R.S.T. repeatable) | `test/functional/story-9-acceptance.spec.ts:295-324`, `581-596` | On same-state transitions (AC 3 table `1 → 0.26 → 0.255` normal, `0.254 → 0.25 → 0.11 → 0.105` low, `0.104 → 0.10 → 0.006 → 0` critical; fit `100 → 70` normal, `10 → 0` critical) the `toHaveAttribute(data-state)` barrier does not change, so the following non-retrying `readFuelTile` relies on `harness.send` being processed before the read; the sibling `fuel-harness.spec.ts:591-596` additionally waits on the value text before reading. Stable in my runs (full suite + 54/54 at `--repeat-each=3`), so no observed flakiness | Add the value-text `toHaveText` wait before `readFuelTile` on those transitions, mirroring `fuel-harness`; optional |

### Risks
- The 8435 consistency assertion cannot catch a raw-ratio threshold mutation because the demo cycle has no value in the 0.25-0.255 or 0.10-0.105 bands (H2 `0.22` → `22%`, QT `8%`), so the AC 3 boundary table carries that check (low likelihood of regression, low impact — the table and the `fuelDisplay` unit tests both pin the boundary). The implementation notes state this honestly; it differs from the task's Verification wording ("and the 8435 consistency assertion"), which named a second catcher that does not exist.
- Story 9's open manual checks stay open and are not covered by any automated test: real-game `hydrogen_fuel`/`quantum_fuel` against the ship HUD, the physical-phone fuel look (dial size, `100%` inside the ring hole, `E`/`F` size, warning colours at the real glass, 15-entry picker), the forced-colors arc loss, and the continuous vs segmented arc difference (all recorded in `MEMORY.md` `## Follow-ups`).
- Each 8435 sampling test holds the worker for the full 8 s window (~18 s added per suite run across both viewports); acceptable against the 1.4 min suite, worth remembering if more observation-window tests are added.
- The documented support deviation (moving `readOfflineBanner` from story-6/7 into `support/deckViewPage.ts`, beyond the task's "genuinely needed reader" wording) was verified as behaviour-preserving: compared function bodies are identical and no assertion in those specs changed.

### Recommended actions
- None required before commit. The four Nits are optional follow-ups; if taken, do them in a later hygiene task (they touch `support/` and three existing specs, so they do not belong in the Story 9 completion commit).
- Keep the Story 9 manual checks (HUD values, physical-phone look) in the follow-up list; they cannot be closed by tests here.

### Open questions
- None blocking. Only the manual real-game confirmation of `hydrogen_fuel`/`quantum_fuel` semantics (already recorded as a Story 9 follow-up) remains outside automated verification.
