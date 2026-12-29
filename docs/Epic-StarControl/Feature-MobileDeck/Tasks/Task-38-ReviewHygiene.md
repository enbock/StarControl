# Task 38 — Review follow-up hygiene: manifest content type, icon route pin and shared spec helpers

## Dependencies

Task 37

## Size

S

## Progress

- [ ] Not started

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
