# Task 38 — Review follow-up hygiene: manifest content type, icon route pin and shared spec helpers

## Dependencies

Task 37

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Close the Story 6 review follow-ups the next specs build on: serve `.md` as markdown, pin the harness icon route, move the duplicated geometry and contrast helpers into the shared support modules, fix the noted gear spec weaknesses, and correct the Task 35 notes wording.

## Files to create / change

- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts` and `FileWebAssets.test.ts`
- `test/functional/support/deckViewPage.ts` (harness `servedIcons`)
- `test/functional/support/deckPage.ts` (`isInside`, `insetBox`)
- `test/functional/support/contrast.ts` (`Surface`, `contrastOnTile`, `rgbStringOf`)
- `test/functional/gear-toggle-harness.spec.ts`
- `test/functional/story-6-acceptance.spec.ts`
- `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-35-GearToggleDefectFix.md` (Implementation Notes wording only)

## Implementation instructions

### `.md` content type (Task 29 review Minor)

- `FileWebAssets.ts` `CONTENT_TYPES`: add `['.md', 'text/markdown; charset=utf-8']`.
- `FileWebAssets.test.ts`: write a `readme.md` file in `createSite` and add the row `['readme.md', 'text/markdown; charset=utf-8']` to the mapping test.
- No other test relies on `.md` being `application/octet-stream`.

### Harness icon route pin (Task 34 review Minor 1)

- `support/deckViewPage.ts` `openDeckViewHarness`: create `const servedIcons: string[] = []` per call (no module state) and push each icon file name after the icon route fulfilled it from `dist/site/icons/` (only names that passed the pattern check); return `servedIcons` on the `DeckViewHarnessSession`.
- `gear-toggle-harness.spec.ts`: render a gear-up state (`retracted` or `retracting`) and a gear-down state (`deployed` or `deploying`) - Chromium fetches CSS mask URLs lazily, so the assertion runs after both states rendered - then `expect.poll(() => harness.servedIcons).toContain('icon_common_landing_gear.svg')` and `.toContain('icon_common_landing_gear_down.svg')`; a fresh harness starts with `servedIcons` empty. Without the route the mask fetch falls through to the real 8429 server and still loads (measured in Task 34), so this assertion is the pin: removing the `page.route(HARNESS_ICON_ROUTE, ...)` line must fail it.

### Shared spec helpers (Task 34 review Nits)

- `support/deckPage.ts` (next to `boxOf`, `intersects`, `expectClose`): export `isInside(inner: Box, outer: Box, tolerance: number): boolean` and `insetBox(box: Box, inset: number): Box` with the bodies currently in `gear-toggle-harness.spec.ts` and `story-6-acceptance.spec.ts`; delete both local copies and import them.
- `support/contrast.ts`: export
  - `interface Surface { readonly tileBackground: string; readonly tileOpacity: number; readonly pageBackground: string; }`
  - `contrastOnTile(color: string, surface: Surface): number` (the compositing currently in `story-6-acceptance.spec.ts`: page background, tile at its opacity over the page, colour at the tile opacity over that);
  - `rgbStringOf(hexColour: string): string` (the `#rrggbb` -> `rgb(r, g, b)` helper; replaces `rgbStringOf` in `story-6-acceptance.spec.ts` and `rgbOf` in `gear-toggle-harness.spec.ts`).
- `gear-toggle-harness.spec.ts` and `story-6-acceptance.spec.ts` import these; remove `SurfaceReport`/its local `contrastOnTile`, the local `rgbOf`/`rgbStringOf`, `isInside` and `insetBox`.

### Gear spec fixes (Task 34 Minor 2 and Nits, Task 35 Nits)

- `story-6-acceptance.spec.ts` `readGearFace`: read `surface.tileBackground` from `getComputedStyle(slotElement).backgroundColor` (the slot, like `readOfflineBanner`), not from the button root.
- `story-6-acceptance.spec.ts` AC 1 test: assert `aria-hidden` on the art parts - `expect(face.glyph?.ariaHidden).toBe('true')` and `expect(face.motion?.ariaHidden).toBe('true')` (a missing part yields `undefined` and fails).
- `story-6-acceptance.spec.ts` reconnect test (~line 623): replace `previousRoot === null ? true : await previousRoot.evaluate(...)` with `expect(previousRoot, 'the offline slot had a button root').not.toBeNull();` followed by the disconnected assertion, so a missing handle fails instead of passing.
- `gear-toggle-harness.spec.ts` `sameSize(first, second, tolerance)`: compare the origin too - `Math.abs(first.x - second.x) <= tolerance` and `Math.abs(first.y - second.y) <= tolerance` in addition to width and height.
- `gear-toggle-harness.spec.ts` cold-start placeholder test: drop the redundant third placeholder assertion (keep `expect(face.values).toEqual([NO_DATA_TEXT])` and one of `toHaveCount(1)` / `toHaveText(NO_DATA_TEXT)`).

### Task 35 notes wording (Task 35 Nit)

- In `Task-35-GearToggleDefectFix.md` Implementation Notes, correct the statements that only three files changed and that the dependency is Task 31 only: the new tests also import `DECK_BUTTON_TAG` / `BUTTON_FACE_CONTENT_TAG` from `support/deckViewPage.ts` (a Task 34 Nit fold, committed together with Task 35) and Task 34 depends on Task 35. Edit only the Implementation Notes; leave the Review section and the instructions untouched.

## Constraints

- No behaviour change other than the `.md` content type; no new spec file, no new dependency, no production change beyond `FileWebAssets.ts`.
- Test counts stay unchanged; existing gear and Story 6 assertions stay as they are except the fixes named above.
- No comments.

## Verification

- `npm run typecheck`, `npm test` (FileWebAssets mapping test), `npm run build`, `npm run build:harness`, `npm run test:functional` green with eight servers.
- Mutations: removing the `**/icons/*.svg` route fails the `servedIcons` assertion; reverting the `.md` mapping fails `FileWebAssets.test.ts`; removing `aria-hidden` from the glyph fails the AC 1 assertion; shifting `gear-art` by 1 px fails the `sameSize` origin check.
- `grep` finds no local `function isInside`, `function insetBox`, `function contrastOnTile`, `function rgbStringOf` or `function rgbOf` in `gear-toggle-harness.spec.ts` or `story-6-acceptance.spec.ts`.
- `git diff` of the docs shows `Task-35-GearToggleDefectFix.md` changed only inside its Implementation Notes.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no Gemini consultation needed (the task follows the released Story 7 design without an open question). No new spec file and no new test: the icon-route pin and the `sameSize` / cold-start fixes run inside the existing gear harness test and the existing Story 6 acceptance tests, so the test counts stay unchanged (`npm test` 339/339, `npm run test:functional` 178 passed / 5 skipped).

### Changes

- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`: `CONTENT_TYPES` gains `['.md', 'text/markdown; charset=utf-8']` between `.json` and `.svg`, so `/icons/LICENSE.md` displays instead of downloading.
- `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.test.ts`: `createSite` writes `readme.md` and the mapping test has the row `['readme.md', 'text/markdown; charset=utf-8']` after `data.json`.
- `test/functional/support/deckViewPage.ts`: `DeckViewHarnessSession` gains `readonly servedIcons: readonly string[]`; `openDeckViewHarness` creates `const servedIcons: string[] = []` per call (no module state) and passes it to `fulfilIconRoute(route, servedIcons)`, which pushes the icon file name after the route fulfilled it from `dist/site/icons/` (only names that passed `ICON_FILE_NAME_PATTERN`; the 404 answer records nothing).
- `test/functional/support/deckPage.ts`: exports `isInside(inner, outer, tolerance)` and `insetBox(box, inset)` after `intersects`, with the bodies previously local to the two specs.
- `test/functional/support/contrast.ts`: exports `Surface` (`tileBackground`, `tileOpacity`, `pageBackground`), `rgbStringOf(hexColour)` (after `parseRgbColor`, with `HEX_COLOUR_PATTERN` and the `Expected a #rrggbb colour, received "<value>".` error) and `contrastOnTile(color, surface)` (after `contrastRatio`; same page -> tile-at-opacity -> colour-at-tile-opacity compositing as before).
- `test/functional/gear-toggle-harness.spec.ts`: imports `rgbStringOf` from `support/contrast.js` and `isInside` from `support/deckPage.js`; local `rgbOf` (three call sites now `rgbStringOf`) and local `isInside` removed. The first test (`shows the state art, ring colour and accessible name for every gear state`) asserts `harness.servedIcons` is empty right after `openDeckViewHarness`, renders all four states (a gear-up and a gear-down glyph) and then polls `expect.poll(() => harness.servedIcons).toContain(RETRACTED_GLYPH_FILE)` and `.toContain(DEPLOYED_GLYPH_FILE)`. `sameSize` compares the origin (`x`, `y`) in addition to width and height. The cold-start placeholder test keeps `expect(face.values).toEqual([NO_DATA_TEXT])` and `toHaveCount(1)` and drops the redundant `toHaveText(NO_DATA_TEXT)`.
- `test/functional/story-6-acceptance.spec.ts`: imports `contrastOnTile`, `rgbStringOf` and `type Surface` from `support/contrast.js` and `insetBox`, `isInside` from `support/deckPage.js`; local `SurfaceReport`, `HEX_COLOUR_PATTERN`, `rgbStringOf`, `isInside`, `insetBox` and `contrastOnTile` removed (`GearFaceReport` / `OfflineBannerReport` use the shared `Surface`). `readGearFace` reads `tileBackground` from `slotStyle.backgroundColor` (the slot, like `readOfflineBanner`). AC 1 asserts `face.glyph?.ariaHidden` and `face.motion?.ariaHidden` are `ARIA_HIDDEN_VALUE` (`'true'`, a named constant). The reconnect test now asserts `expect(previousRoot, 'the offline slot had a button root').not.toBeNull()` before `previousRoot.evaluate((node) => !node.isConnected)` (Playwright's `expect` narrows the `ElementHandle | null` type, so no throw branch was needed).
- `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-35-GearToggleDefectFix.md`: Implementation Notes only - the "only the three files" sentence now names the `DECK_BUTTON_TAG` / `BUTTON_FACE_CONTENT_TAG` imports from `support/deckViewPage.ts` (Task 34 Nit fold, committed together) and states that Task 34 depends on Task 35 while Task 35 depends on Task 31 only; the changes bullet lists the two extra imports. Review and instructions are untouched.

### Deviations

- None in code. The task words the pin as "a fresh harness starts with `servedIcons` empty" and a poll after both states rendered; both live in the existing state-art test instead of a new test, keeping the test counts unchanged as the Constraints demand. The `aria-hidden` expectation uses the named constant `ARIA_HIDDEN_VALUE` instead of the literal `'true'`.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1 / Chromium 161.0.8219.4)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
- `npm test` -> exit 0, 339/339 (the `FileWebAssets` mapping test includes `readme.md`).
- `npm run build` -> exit 0 (`dist/site/deck.js` 18424 B, `dist/site/deck.css` 6478 B, unchanged; icons + `LICENSE.md` in `dist/site/icons/`); `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 20783 B).
- Targeted `npx playwright test test/functional/gear-toggle-harness.spec.ts test/functional/story-6-acceptance.spec.ts` -> 37 passed / 1 skipped (9 gear harness tests + 29 Story 6 tests, one Story 8 skip).
- `npm run test:functional` -> exit 0, 178 passed / 5 skipped (44.2 s) with eight servers 8429-8436 started; same counts as before the change.
- Mutation checks (one at a time, restored afterwards, rebuilt where needed):
  - removing `await page.route(HARNESS_ICON_ROUTE, (route) => fulfilIconRoute(route, servedIcons));` -> `gear-toggle-harness.spec.ts` `shows the state art, ring colour and accessible name for every gear state` fails at `expect.poll(() => harness.servedIcons).toContain(RETRACTED_GLYPH_FILE)` (1 failed);
  - reverting the `.md` entry in `CONTENT_TYPES` -> `npm test` 338/339, `AssertionError [ERR_ASSERTION]: readme.md`, actual `application/octet-stream`, expected `text/markdown; charset=utf-8`;
  - `createGearArt` creating the glyph without `aria-hidden` (harness rebuilt) -> `story-6-acceptance.spec.ts` AC 1 `the four gear states show their state art, ring colour and accessible name` fails at both viewports, `Expected: "true", Received: null` (2 failed);
  - `gear-art { translate: 1px 0 }` (site and harness rebuilt; the art keeps its width and height and moves 1 px right) -> `gear-toggle-harness.spec.ts` `lays out the gear art as a definite box at both viewports from a cold start` fails with `cold start: gear-art fills the content box`, `Expected: true, Received: false` (1 failed);
  - after restoring all four mutations the targeted specs and the full run above are green.
- `grep` (`Select-String -Pattern "function (isInside|insetBox|contrastOnTile|rgbStringOf|rgbOf)\b"`) in `gear-toggle-harness.spec.ts` and `story-6-acceptance.spec.ts` -> no matches.
- `git diff docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-35-GearToggleDefectFix.md` -> two changed lines, both inside `## Implementation Notes`.
- `git diff --stat` of the working tree -> 8 files: `FileWebAssets.ts`, `FileWebAssets.test.ts`, `support/deckViewPage.ts`, `support/deckPage.ts`, `support/contrast.ts`, `gear-toggle-harness.spec.ts`, `story-6-acceptance.spec.ts`, `Task-35-GearToggleDefectFix.md` (plus this Task 38 document, the Feature Task Breakdown checkbox and `.agent/MEMORY.md`); no mutation left in the tree. No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `main` @ `3d8ab7b` (Task 37). Code/test: `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts` (`CONTENT_TYPES` `['.md', 'text/markdown; charset=utf-8']`), `FileWebAssets.test.ts` (`readme.md` file + mapping row), `test/functional/support/deckViewPage.ts` (`DeckViewHarnessSession.servedIcons`, per-call `servedIcons`, `fulfilIconRoute(route, servedIcons)`), `support/deckPage.ts` (`isInside`, `insetBox`), `support/contrast.ts` (`Surface`, `rgbStringOf`, `contrastOnTile`), `gear-toggle-harness.spec.ts` (shared imports, `servedIcons` empty + poll pin, `sameSize` origin, cold-start placeholder trim), `story-6-acceptance.spec.ts` (shared imports, local helpers/`SurfaceReport`/`HEX_COLOUR_PATTERN` removed, `readGearFace` slot background, AC 1 `aria-hidden`, `previousRoot` non-null). Docs: `Task-35-GearToggleDefectFix.md` (Implementation Notes lines only), `Feature-MobileDeck.md` (Task 38 checkbox only), `.agent/MEMORY.md` (state, facts, follow-ups), this Task 38 document (Progress, Implementation Notes). No untracked files, no mutation residue.
- Verification (2026-12-30, Windows, Node v24.15.0, reviewer-run):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs).
  - `npm test` -> exit 0, 339/339 (count unchanged; `FileWebAssets` mapping test covers `readme.md` -> `text/markdown; charset=utf-8`).
  - `npm run build` -> exit 0 (`dist/site/deck.js` 18424 B, `deck.css` 6478 B, `icons/` with both SVGs + `LICENSE.md` 3050 B); `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 20783 B). Sizes match the Implementation Notes.
  - `npm run test:functional` -> exit 0, 178 passed / 5 skipped (50.4 s), eight servers 8429-8436; count unchanged.
  - `npm audit` -> 0 vulnerabilities (no dependency change).
  - Greps: no `function isInside|insetBox|contrastOnTile|rgbStringOf|rgbOf` in `gear-toggle-harness.spec.ts` or `story-6-acceptance.spec.ts` (only the exports in `support/deckPage.ts` / `support/contrast.ts`); no `SurfaceReport`, `HEX_COLOUR_PATTERN` or `rgbOf(` left outside support; `servedIcons` occurs only in `support/deckViewPage.ts` and `gear-toggle-harness.spec.ts`; no other test references `.md`/`octet-stream`; the `src/` diff adds no comment; `git diff` of `Task-35-GearToggleDefectFix.md` is two lines inside `## Implementation Notes`.
  - Task acceptance: every Implementation instruction checked line by line against the diff; all present, test counts unchanged, `src/` change limited to `FileWebAssets.ts`, no new spec file, no comment, no new dependency. The Implementation Notes match the code (helper placement, per-call `servedIcons`, pattern-checked names only, slot background, `ARIA_HIDDEN_VALUE`, `expect`-narrowed `previousRoot`, Task 35 wording vs `b0a1f81`/`ce1298d` contents).

### Architecture
- Compliant. The only production change is one entry in the `CONTENT_TYPES` map of `src/Infrastructure/Deck/FileWebAssets/FileWebAssets.ts`, an Infrastructure implementation of the Core `WebAssets` port; no import, dependency direction, interface, UseCase/Service contract, composition-root wiring or Task class is touched, and the DDD placement and default export are unchanged. The new `isInside`/`insetBox`/`Surface`/`rgbStringOf`/`contrastOnTile` helpers live in the test-only `test/functional/support/` modules (not in `src/` layers), so they raise no layering question; `Surface` is a test-helper type, not a Core interface. DRY and SoC improved: four local duplicates and `rgbOf`/`rgbStringOf` merge into one representation each, and `servedIcons` is per harness call with no module state. No comments added; names are intent-revealing; no magic numbers added; fail-fast retained (`rgbStringOf` validates `#rrggbb` and throws).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Tests / naming | `test/functional/gear-toggle-harness.spec.ts:733-740` | `sameSize(first, second, tolerance)` now compares the origin (`x`, `y`) as well as `width`/`height`, so the name no longer states what the helper checks. The task instruction named the function as it is, so this is not a deviation. | Rename to `sameBox` (or `samePlacementAndSize`) the next time the helper is touched. |
| 2 | Nit | Documentation | `Task-35-GearToggleDefectFix.md:114` | The changes bullet names `support/deckPage.js` and `support/deckViewPage.ts` in the same sentence, while the spec imports `./support/deckPage.js` and `./support/deckViewPage.js` (`gear-toggle-harness.spec.ts:12,36`). The Task 38 instruction text itself used `.ts`. | Use `.js` for both paths the next time the notes are touched. |
| 3 | Nit | Documentation / process | `Feature-MobileDeck.md:996` | The Task 38 checkbox is ticked on the uncommitted, not yet committed tree - consistent with Tasks 36 and 37, but earlier tasks flipped it on commit (already noted in the Task 36 review). | Flip the checkbox on commit, or keep one convention for all remaining tasks. |

### Risks
- The four mutation checks were reported by the Developer and not re-run here (a reviewer does not modify production code or tests). Each failure mode was verified by reading the code: with the `HARNESS_ICON_ROUTE` line removed, `servedIcons` stays empty and both `expect.poll` calls time out at 5 s (the passing test already proves the route pushes both file names and that a fresh harness starts empty); reverting the `.md` mapping fails `FileWebAssets.test.ts`'s `readme.md` row directly; dropping `aria-hidden` makes `face.glyph?.ariaHidden` `null`/`undefined`, failing `.toBe('true')`; `gear-art { translate: 1px 0 }` shifts the bounding box origin by 1 px > `BOX_TOLERANCE_PX` 0.5 and fails `sameSize`. Likelihood of an undetected regression is low. Impact is confined to tests and one content-type mapping.
- `expect.poll(() => harness.servedIcons)` polls an array that is mutated in place by the route handler. Playwright re-evaluates the matcher on every poll interval regardless of reference identity, so the pin works (the full run passed and the Developer's route-removal mutation failed it); a future Playwright change to poll memoisation would silently weaken it. Low likelihood, low impact - the mutation check would catch it.
- The gear state-art test now also asserts the icon pin, coupling the state-art test to the harness icon route; a future change to `openDeckViewHarness` routes could fail that test for a non-gear reason. Acceptable today (one harness route owns the icon fetch); the message `a fresh harness has served no icon` / the poll failure makes the cause readable.
- The recorded manual checks stay open (physical phone gear art/chevron/focus ring; real-game gear tap and live `ListTriggerableActions` check); unaffected by this task.

### Recommended actions
1. Commit the working tree as it stands; no code change is needed for acceptance.
2. Track the three Nits (1-3) as cheap follow-ups for the next hygiene pass; none blocks the commit.
3. Keep the Task 29 `LICENSE.md` wording Nit open (still recorded in `.agent/MEMORY.md`).

### Open questions
- None that block a verdict. Not verified here: the Developer's four mutation runs (read-only review, see Risks) and the manual phone/real-game checks (tracked follow-ups).
