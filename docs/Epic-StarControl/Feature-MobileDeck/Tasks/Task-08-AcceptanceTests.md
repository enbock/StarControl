# Task 8 — Story 1 acceptance tests

## Dependencies

Task 6, Task 7

## Size

M

## Progress

- [ ] Not started

## Goal

Map every acceptance criterion of User Story 1 to a named Playwright test at both landscape viewports, so the Review agent can verify the story against the document instead of reading code.

## Files to create / change

- `test/functional/story-1-acceptance.spec.ts`
- `test/functional/support/deckPage.ts` (shared helpers: the console-error fixture, viewport list, deck queries; the earlier specs may reuse it)
- `test/functional/deck-layout.spec.ts`, `deck-placeholder.spec.ts`, `deck-stream.spec.ts` (only re-pointed to the shared helper if extracted)

## Implementation instructions

One `test(...)` per acceptance criterion, the title quoting the criterion; each runs at viewport `2700 x 1224` and `1080 x 490` (the second approximates the Fairphone 6 browser viewport at roughly 2.5 device pixel ratio). The harness is the real `ServerMain` started by Playwright's `webServer` on port 8429 with `STARCONTROL_SITE_DIR=dist/site`; no external system is involved in Story 1.

1. **Page loads from the server address without installing an app**: `GET /` answers 200 `text/html`; `deck-page`, 15 `deck-slot` elements and the Settings button are visible; the document has no `<link rel="manifest">` and `navigator.serviceWorker.controller` is `null`.
2. **Landscape layout fills the screen without scrolling**: no horizontal or vertical scroll, `deck-page` bounding box equals the viewport, all 15 slots lie fully inside the viewport, and no element overflows the viewport (`document.documentElement.scrollWidth <= innerWidth` and `scrollHeight <= innerHeight`).
3. **One page, 5 x 3 grid of 15 equally sized slots and a settings gear bottom right**: 15 slots, 5 distinct left edges, 3 distinct top edges, equal widths and heights (0.5 px tolerance); exactly one `deck-page`, no page indicator; the Settings button is at least 44 x 44 px, sits in the bottom-right area (centre x above 75 % of the width, centre y above 85 % of the height) and does not overlap any slot.
4. **No page indicator and no lock badges**: `deck-grid` has no text, no `img`, `svg` or `[role="img"]`, and only the 15 `deck-slot` children; `deck-page` has exactly the grid and the settings button as children; no element carries a text or image outside the Settings button's SVG.
5. **Empty slot is a dimmed placeholder and tapping does nothing outside edit mode**: every slot has `data-state="empty"`, computed `opacity` below 1, no child element and no interactive role; tapping and clicking slots triggers no navigation, no request, no DOM change, no focus move, no console or page error, and no WebSocket frame sent (`framesent` count unchanged on the `/state` socket).
6. **Every slot is either an assigned button or an empty placeholder**: count of `deck-slot` is 15; each slot's `data-state` is `empty` (Story 1 has no button types) and `placeholder count + button count` equals 15.

Cross-cutting assertions in the shared fixture for every test: no console error and no page error; the WebSocket to `/state` is opened and receives a snapshot with `revision: 0` and 15 `null` slots. Accessibility smoke: `deck-page` has role `main`, `deck-grid` has role `group` with an accessible name, the only focusable control is the Settings button (Tab reaches it; no slot is reachable by Tab) and that button has the accessible name `Settings`.

## Verification

- `npm run typecheck` and `npm test` stay green.
- `npm run test:functional` green: all four specs pass.
- Manual end-to-end check recorded in the task notes (one line per criterion is enough): the built server started with `npm start` on the game PC, the logged `http://<pc-ip>:8420/` opened on a real phone in landscape on the same network — page loads, 15 dimmed slots fill the screen without scrolling, gear bottom right, tapping an empty slot does nothing.
- Every acceptance criterion of User Story 1 has a test with its number in the title.
