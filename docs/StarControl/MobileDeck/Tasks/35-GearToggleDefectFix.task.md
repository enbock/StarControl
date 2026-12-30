# Task 35 — Fix Gear toggle cold-start placeholder and collapsed art box

## Dependencies

Task 31

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Fix the two defects in Task 31's gear button that `test/functional/story-6-acceptance.spec.ts` exposed: a cold-start `gear: null` snapshot leaves `<button-face-content>` empty instead of rendering the `—` placeholder, and `gear-art` collapses to 0 height so the state art is invisible at both viewports. Pin both in `test/functional/gear-toggle-harness.spec.ts` so they can no longer pass review silently.

## Root causes

### Defect A — a cold start with no gear state renders no placeholder

- `GearTogglePlugin.create()` started `let showingArt = false;` and left `face.content` empty. `update()` wrote the content only when `wantsArt !== showingArt`. A first snapshot with `gear: null` gives `wantsArt = false`, so the branch is skipped: `data-state="unavailable"` and `aria-label="GEAR NO DATA"` are written but `<button-face-content>` stays empty (no `<button-face-value>—`).
- Evidence: harness probe with `{ gear: null }` as the first snapshot -> `content.innerHTML === ""`. The Task 31 document and the Story 6 design both state that a cold-start `null` renders the placeholder on the first `update`; the implementation did not. The Task 31 harness spec never sent `{ gear: null }` on a fresh slot (its unavailable test sends `deployed` first), so the defect passed.
- Failing Task 34 tests: AC 3 placeholder (both viewports), AC 3 placeholder tap and refused warning (both viewports); also the accessibility loop if the first snapshot were `gear: null`.

### Defect B — `gear-art` collapses to 0 height

- `gear-art` sits in `button-face-content { display: grid; place-items: center; align-content: center; }`. The single auto row is content-sized, so `gear-art { block-size: 100% }` resolves against an indefinite track (used as `auto`), and `gear-art-glyph { block-size: 100%; aspect-ratio: 1 }` collapses to 0 x 0.
- Evidence (Chromium 161, Playwright 1.66.1): harness page at 1080 x 490: face 212.8 x 143.33, content 200.08 x 119.61, `gear-art` 200.08 x 0, glyph 0 x 0, marker 12.8 x 12.8 at the collapsed art's corner (marker top 64.36 vs face midpoint 71.66). Real 8433 page at 2700 x 1224: face 533.14 x 384.95, content 505.95 x 339.77, `gear-art` 505.95 x 0, glyph 0 x 0 (computed `background-color` and `mask-image` were correct; nothing was painted because the box was 0 x 0).
- Task 31's `gear-toggle-harness.spec.ts` pinned computed mask, colour and display only, never geometry, so the defect passed review.
- Failing Task 34 test: AC 1 fit and contrast at both viewports (marker not below the face midpoint; glyph box 0 x 0 instead of a square inside the content box). Story 6 AC 1 ("the button shows the state art") was therefore not met visually on the production page.

## Files to change

- `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts`
- `src/Application/Deck/View/deck.css`
- `test/functional/gear-toggle-harness.spec.ts`

## Implementation instructions

### Defect A — `GearTogglePlugin.update` (`GearTogglePlugin.ts`)

- Delete `let showingArt = false;` from `create()`. `lastKey` (starting `undefined`) and the two cached content elements (`artRoot`, `noDataValue`) stay as they are.
- In `update`, keep the order: `describeGear` -> `gearDisplayKey` -> early return when the key equals `lastKey` -> `face.setState(...)` -> `aria-label` -> content swap.
- Replace the `wantsArt` / `showingArt` swap with a comparison against the wanted child:

```typescript
const wantedContent = display.kind === 'state' ? artRoot : noDataValue;
if (face.content.firstElementChild !== wantedContent) {
  face.content.replaceChildren(wantedContent);
}
```

- Result: the first `update` on a fresh slot always renders its content (art for a gear state, `noDataValue` for `unavailable`); a state-to-state change finds `artRoot` already the first element child and writes nothing to the content; each art <-> placeholder swap writes once. The DOM-skip invariant of Task 31 (state-to-state change writes only the face root) stays exactly as pinned by the DOM-skip harness test.
- `noDataValue` is a `<button-face-value>` element (not a text node), so `firstElementChild` compares element to element.
- Rejected: `let showingArt: boolean | undefined;` (`undefined` = nothing rendered yet). It fixes the bug too, but keeps a second source of truth beside the DOM that can drift again; the DOM comparison is the single source of truth and needs no initial value.

### Defect B — definite art box (`deck.css`)

- `button-face-content`: add `position: relative;` as the first declaration; every other declaration is unchanged. It becomes the containing block of `gear-art`; no offsets and no `z-index`, so the QDRIVE face (values centred by `place-items: center; align-content: center`) lays out exactly as before.
- `gear-art`: replace the rule with

```css
gear-art {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
}
```

- The `inline-size: 100%; block-size: 100%; min-inline-size: 0; min-block-size: 0;` declarations of `gear-art` go: the absolute box resolves to the content box in both axes (the content has no padding), so `gear-art-glyph { block-size: 100%; aspect-ratio: 1; max-inline-size: 100%; }` measures against a definite height (probe: 134.28 px at 1080 x 490, 354.44 px at 2700 x 1224, a square centred in the content box). `gear-art` stays a positioned element, so the absolute `gear-art-motion` still anchors to its bottom-right corner.
- `gear-art-glyph`, `gear-art-motion`, the per-state `mask-image` and `clip-path` rules, the state colour tokens and the focus rule stay unchanged.
- Rejected: giving `button-face-content` a definite track (`grid-template-rows: minmax(0, 1fr)` or dropping `align-content: center`). QDRIVE puts two `<button-face-value>` lines in that grid; the first would be stretched across the full height and the second pushed into an implicit row, reopening Story 5's layout and its fit assertions. `align-self: stretch` on `gear-art` does nothing while the auto row is content-sized.
- Dismissed Gemini advisory (recorded): add `max-block-size: 100%` to `gear-art-glyph` and keep `max-inline-size: 100%`. `max-inline-size: 100%` is kept; `max-block-size: 100%` duplicates the definite `block-size: 100%` and was not added. A probe at 700 x 900 showed the existing `max-inline-size: 100%` does not clamp a slot that is taller than wide anyway, because the glyph's auto grid column grows with the glyph; the deck is landscape only (Story 1) and the content box is wider than tall at both target viewports.

### Harness regression tests (`gear-toggle-harness.spec.ts`)

Keep the file's own `pageErrors` auto fixture and the file-level `BROWSER_ARGS`. Add two tests:

1. **Cold-start placeholder**: `openDeckViewHarness(page)` and send `onlineSnapshot(1, { gear: null })` as the very first snapshot of a fresh page; assert slot `data-state="button"`, root `data-state="unavailable"`, `aria-label="GEAR NO DATA"`, `readGearFace(slot)` reports `values` `—` with one `<button-face-value>`, `artCount` 0 (before the fix, `values` is `[]` and the content is empty). Keep the existing test that sends `deployed` first unchanged; this test is the cold start.
2. **Cold-start art and geometry at both viewports**: `openDeckViewHarness(page)`, send `gearSnapshot(1, 'deployed')` as the first snapshot; assert the root is `deployed`, the glyph is present, and `gear-art` is a non-zero box that equals the `button-face-content` box in width and height within `BOX_TOLERANCE_PX`. Then loop `VIEWPORTS`: `page.setViewportSize(viewport.size)`; for `retracted`, `deploying`, `deployed`, `retracting` send the snapshot, wait for the root's `data-state`, and assert:
   - the `gear-art` box equals the content box in width and height (`BOX_TOLERANCE_PX`) and its height is greater than 0;
   - the glyph box is a square (`width` equals `height` within `BOX_TOLERANCE_PX`), non-zero, and lies inside the content box (`isInside` with `BOX_TOLERANCE_PX`);
   - for `deploying` and `retracting`: the marker box lies inside the slot, `intersects(markerBox, glyphBox)` is `false`, and `markerBox.y >= faceBox.y + faceBox.height / 2` (the marker stays clear of the top-right `<deck-action-warning>` zone and below the face midpoint).
   - Reuse `boxOf`, `intersects`, `VIEWPORTS`, `BOX_TOLERANCE_PX` from `support/deckPage.js`; keep the box helpers (`isInside` or direct comparisons) local to the spec. The assertions carry the shape and viewport in their message.

## Constraints

- Only the three files above change. `ButtonFace.ts`, `DeckSlotView.ts`, `QuantumTravelPlugin.ts`, the harness stub plugins, `support/*`, `playwright.config.ts` and `test/functional/story-6-acceptance.spec.ts` stay untouched; the acceptance spec belongs to Task 34 and is neither modified nor loosened here.
- The Task 31 DOM-skip invariant holds: a state-to-state change writes only the face root (`data-state`, `aria-label`) and zero content records; the content is written only on the two art <-> placeholder swaps.
- No comment, no magic number (name the box tolerances or reuse the shared ones), no new dependency, no `aria-*` or attribute change, the button root is never recreated, `create()` still writes no value.

## Verification

- `npm run typecheck` exit 0; `npm test` 332/332; `npm run build` (rebuilt `dist/site/deck.css` and `deck.js`) and `npm run build:harness` green.
- `npm run test:functional` green with six servers: `gear-toggle-harness.spec.ts` goes from 7 to 9 passing tests; `story-6-acceptance.spec.ts` passes at both viewports (its six previously failing tests are gone) and the earlier suites keep their results, which proves `position: relative` on `button-face-content` leaves QDRIVE's layout and contrast assertions (Story 5 acceptance, `quantum-travel-harness.spec.ts`) unchanged.
- Record in the Implementation Notes the measured boxes after the fix at 1080 x 490 and 2700 x 1224: face, content, `gear-art`, glyph and marker.
- Mutation checks (one at a time, rebuilt, targeted run, restored, rebuilt):
  - (a) reintroduce `showingArt = false` with the `wantsArt !== showingArt` swap -> the cold-start placeholder test fails (empty content) and the `story-6-acceptance.spec.ts` AC 3 tests fail;
  - (b) remove `position: relative` from `button-face-content` -> `gear-art` height 0, the geometry test fails and the `story-6-acceptance.spec.ts` AC 1 fit test fails;
  - (c) call `replaceChildren` on every state change -> the Task 31 DOM-skip test's content zero-record assertion after `retracting` fails;
  - (d) drop the state-key early return -> the identical-snapshot root zero-record assertion of the DOM-skip test fails.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment. The Task 35 delta changes the three files listed above, and the new tests also import `DECK_BUTTON_TAG` / `BUTTON_FACE_CONTENT_TAG` from `support/deckViewPage.ts` - exports of Task 34's Nit fold, committed together with Task 35 (`b0a1f81`, then Task 34 `ce1298d`), because Task 34 depends on Task 35 (Task 35 itself depends on Task 31 only).

### Changes

- `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts`: `create()` no longer holds `showingArt`; `lastKey` (starts `undefined`), the early return, `setState`, the `aria-label` write and the cached `artRoot` / `noDataValue` stay. The content swap compares the wanted child with the DOM: `const wantedContent = display.kind === 'state' ? artRoot : noDataValue; if (face.content.firstElementChild !== wantedContent) { face.content.replaceChildren(wantedContent); }`. A fresh slot always renders its content on the first `update` (art or `—`); a state-to-state change writes no content; each art <-> placeholder swap writes once.
- `src/Application/Deck/View/deck.css`: `button-face-content` gains `position: relative;` as its first declaration; `gear-art` is now `position: absolute; inset: 0; display: grid; place-items: center;` (the `inline-size`/`block-size: 100%` and `min-*` declarations are gone). `gear-art-glyph`, `gear-art-motion`, the per-state `mask-image` / `clip-path` rules, the tokens and the focus rule are unchanged; no `max-block-size` on the glyph (the dismissed Gemini advisory stays dismissed).
- `test/functional/gear-toggle-harness.spec.ts` (7 -> 9 tests): (1) cold-start placeholder — a fresh page whose first snapshot is `onlineSnapshot(1, { gear: null })`, asserts slot `button`, root `unavailable`, `aria-label="GEAR NO DATA"`, one `<button-face-value>` `—`, `artCount` 0; (2) cold-start art and geometry — first snapshot `deployed`, then `page.setViewportSize` per `VIEWPORTS` entry and the four states: `gear-art` equals the content box in width and height within `BOX_TOLERANCE_PX` and has height > 0, the glyph is a non-zero square inside the content box, and for `deploying` / `retracting` the marker is inside the slot, does not intersect the glyph and starts at or below the face midpoint. Imports `BOX_TOLERANCE_PX`, `VIEWPORTS`, `boxOf`, `intersects`, `Box` from `support/deckPage.js` and `DECK_BUTTON_TAG` / `BUTTON_FACE_CONTENT_TAG` from `support/deckViewPage.ts` (the Task 34 Nit fold); local `isInside` / `sameSize` helpers.

### Measured boxes after the fix (real 8433 page, demo + gear layout)

- 2700 x 1224: face 533.14 x 384.95 at (0, 0); content 505.95 x 339.77 at (13.59, 31.59); `gear-art` 505.95 x 339.77 at (13.59, 31.59) (equals the content box); glyph 339.77 x 339.77 at (96.69, 31.59); marker 20.80 x 20.80 at (498.75, 350.56) (face midpoint y 192.48, so 165.42 px below it; glyph spans x 96.69..436.46, marker x 498.75..519.55 - no intersection). `unavailable`: no art, placeholder only.
- 1080 x 490: face 212.80 x 143.33 at (0, 0); content 200.08 x 119.61 at (6.36, 17.36); `gear-art` 200.08 x 119.61 (equals the content box); glyph 119.61 x 119.61 at (46.59, 17.36); marker 12.80 x 12.80 at (193.64, 124.17) (face midpoint y 71.66, marker 52.51 px below it; glyph x 46.59..166.20, marker x 193.64..206.44).

Before the fix (probes): 1080 x 490 `gear-art` 200.08 x 0, glyph 0 x 0, marker at (193.64, 64.36) vs midpoint 71.66; 2700 x 1224 `gear-art` 505.95 x 0, glyph 0 x 0 at y 201.47; cold-start `{ gear: null }` content `innerHTML === ""`.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0; 332/332.
- `npm run build` -> exit 0 (`dist/site/deck.js` 18412 B, `dist/site/deck.css` 6478 B, icons + `LICENSE.md` in `dist/site/icons/`); `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 20771 B).
- `npm run test:functional` -> exit 0; 178 passed / 5 skipped (50.2 s): 148 previous + 28 `story-6-acceptance.spec.ts` (14 tests x 2 viewports, 1 Story 8 skip) + 2 new `gear-toggle-harness` tests. `story-6-acceptance.spec.ts` passes at both viewports and `story-5-acceptance.spec.ts` / `quantum-travel-harness.spec.ts` keep their results (`position: relative` on `button-face-content` changes no QDRIVE layout or contrast assertion).
- Mutation checks (one at a time, rebuilt, targeted run, restored, rebuilt):
  - (a) `showingArt = false` + `wantsArt !== showingArt` swap restored -> 5 failed: the cold-start placeholder test and the four `story-6-acceptance.spec.ts` AC 3 tests (AC 3 placeholder and AC 3 tap, both viewports); 32 passed.
  - (b) `position: relative` removed from `button-face-content` -> 3 failed: the geometry test and the AC 1 fit test at both viewports; 34 passed.
  - (c) `replaceChildren` on every state change -> the DOM-skip test fails at the content zero-record assertion after `retracting` (`Expected: 0, Received: 1`).
  - (d) state-key early return dropped -> the DOM-skip test fails at the identical-snapshot root zero-record assertion (`Expected: 0, Received: 2`).
- After restoring all mutations the targeted specs passed and the full run above is the restored tree. No `git add`/commit performed.

### Deviations

- None in the code. The equality checks use the existing `BOX_TOLERANCE_PX`; the marker midpoint assertion reads `boxOf(root)` for the face box.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: uncommitted working tree on `main` (`e426065`): `src/Application/Deck/View/Buttons/GearToggle/GearTogglePlugin.ts` (`showingArt` removed, content swap compares `face.content.firstElementChild` with `artRoot` / `noDataValue`), `src/Application/Deck/View/deck.css` (`button-face-content { position: relative }`; `gear-art { position: absolute; inset: 0; display: grid; place-items: center }`, the `inline-size`/`block-size: 100%` and `min-*` declarations dropped) and the Task 35 delta in `test/functional/gear-toggle-harness.spec.ts` (imports of `BOX_TOLERANCE_PX`, `VIEWPORTS`, `boxOf`, `intersects`, `Box`; two new tests; local `isInside` / `sameSize`). The same working tree also holds Task 34's spec, the Task 34 Nit folds in `support/deckViewPage.ts` (`DECK_BUTTON_TAG`, `BUTTON_FACE_CONTENT_TAG`), the tag-constant replacements in `gear-toggle-harness.spec.ts`, `quantum-travel-harness.spec.ts`, `deck-offline.spec.ts`, `story-5-acceptance.spec.ts`, the `rootWriteCount` pin of 2, and the doc updates (`MobileDeck.feature.md`, `Task-31`, `Task-34`, `MEMORY.md`) - those were not reviewed here beyond the design text this task had to follow. Confirmed untouched: `ButtonFace.ts`, `DeckSlotView.ts`, `QuantumTravelPlugin.ts`, harness stubs, `playwright.config.ts`.
- Verification (2026-12-30, Windows, Node v24.15.0):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 332/332.
  - `npm run build` -> exit 0 (`dist/site/deck.css` 6478 B, `dist/site/deck.js` 18412 B, icons + `icons/LICENSE.md`); `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 20771 B). Sizes match the Implementation Notes. Built `dist/site/deck.css` lines 140/158/159 carry `position: relative` on `button-face-content` and `position: absolute; inset: 0` on `gear-art`; `dist/site/deck.js` carries `firstElementChild` once.
  - `npm run test:functional` -> exit 0, 178 passed / 5 skipped (43.8 s): all `story-6-acceptance.spec.ts` tests green at both viewports, Story 5 acceptance and `quantum-travel-harness.spec.ts` unchanged, `gear-toggle-harness.spec.ts` 9 tests.
  - Targeted rerun `npx playwright test test/functional/gear-toggle-harness.spec.ts` -> 9 passed (6.6 s), including `renders the em dash placeholder from a cold start when the first snapshot has no gear state` and `lays out the gear art as a definite box at both viewports from a cold start` (not skipped).

### Architecture

- Compliant. The change stays inside the Application layer's view: the `View/Buttons/GearToggle` plugin and the view stylesheet; no Core type, interface, use case, service or composition-root wiring was touched, no dependency was added, and the DDD placement, the `ButtonPlugin` contract and the default export of `GearTogglePlugin.ts` are unchanged.
- The fix removes a second source of truth: `showingArt` duplicated state the DOM already held; comparing the wanted node with `face.content.firstElementChild` is DOM-derived state only and needs no initial value, so a fresh slot renders its content on the first `update` while a state-to-state change still writes no content. Clean code and SoC improved rather than degraded.
- `button-face-content { position: relative }` only establishes a containing block (no offsets, no `z-index`, no stacking context); `gear-art { position: absolute; inset: 0 }` is the minimal definite box, and the QDRIVE face (`button-face-value` lines centred by `place-items` / `align-content`) is unaffected - confirmed by the passing Story 5 acceptance and `quantum-travel-harness.spec.ts`.
- No comments added; `type`-only import used for `Box` (`verbatimModuleSyntax`); no `any`, no cast, no non-null assertion in the new code.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests | `test/functional/gear-toggle-harness.spec.ts:317-323, 335-340` | `sameSize` compares `gear-art` with the content box in width and height only, not in origin; a small positional offset of the art box that still keeps the glyph inside the content box would not fail. The task instructions asked for width and height, so this is not a deviation. | Compare the full box (origin + size) or add `x`/`y` equality to the art/content assertion. |
| 2 | Nit | Tests | `test/functional/gear-toggle-harness.spec.ts:301-305` | The cold-start placeholder test asserts the same `<button-face-value>` three times (`readGearFace(slot).values` `toEqual([NO_DATA_TEXT])` plus `toHaveCount(1)` and `toHaveText(NO_DATA_TEXT)` on the locator). | Keep either the `readGearFace` report or the two locator assertions; one of them is enough to prove the placeholder. |
| 3 | Nit | Documentation | `35-GearToggleDefectFix.task.md:3-5, 108` | The Implementation Notes say only the three task files changed, and `## Dependencies` lists only Task 31. True for the Task 35 delta, but the new regression test as it stands imports `DECK_BUTTON_TAG` / `BUTTON_FACE_CONTENT_TAG` from `test/functional/support/deckViewPage.ts`, an export that is part of Task 34's Nit fold in this working tree; the Task 35 files alone would not typecheck without it. | Commit Task 35 together with Task 34 and its `support/deckViewPage.ts` change (the Task 34 review will cover those files), or note the hygiene dependency in the task document. |

### Risks

- Mutation checks (a)-(d) were reported by the Developer and could not be re-run here because a reviewer may not modify production code. The failure modes were checked by reading the diff and the tests: a cold start `{ gear: null }` with `showingArt = false` leaves `content` empty, so `expect(face.values).toEqual([NO_DATA_TEXT])` in the new cold-start test fails (`[]` vs `['—']`); dropping `position: relative` makes `gear-art { position: absolute; inset: 0 }` resolve against the initial containing block instead of the content box, so `sameSize` / `isInside` fail; a `replaceChildren` on every state change and a dropped `lastKey` early return still fail the DOM-skip test's zero-content-record and zero-root-record assertions. Likelihood of an undetected regression is low; impact is confined to the gear tile.
- The DOM-derived content swap assumes this plugin is the only writer of its `button-face-content` (true today: each plugin owns its own face). If a later feature appended something else into the gear content, `firstElementChild` would stop matching and the swap would write on a state change. Low likelihood, low impact; the DOM-skip harness test would catch it.
- The dismissed Gemini advisory (`max-block-size: 100%` on `gear-art-glyph`) stays open for a taller-than-wide slot; the deck is landscape only (Story 1), so no current risk. Already recorded as a follow-up in the Feature design.

### Recommended actions

1. Commit Task 35 together with Task 34 and its shared tag exports (Finding 3); no code change is required for the commit.
2. Optionally fold the two test Nits (1, 2) into a later hygiene pass; they do not block the commit.
3. Keep the recorded manual checks (physical-phone gear art, chevron and focus ring; real-game gear tap) as open follow-ups from the Story 6 reviews.

### Open questions

- None that block a verdict. Not verified here: the Developer's four mutation runs (reported, see Risks) and the physical-phone / real-game appearances (already tracked as manual follow-ups).
