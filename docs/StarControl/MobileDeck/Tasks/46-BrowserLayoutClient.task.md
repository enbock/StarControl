# Task 46 — Browser layout client and view services wiring

## Dependencies

Task 44

## Size

S

## Progress

- [x] Done (2026-12-30)

## Goal

Give the browser a layout client that sends the assignment to `PUT /layout` and expose it through the deck view services, mirroring the action client structure (Core port, Application sender, Infrastructure transport).

## Files to create / change

- `src/Core/Deck/LayoutClient.ts` and `src/Core/Deck/LayoutTransport.ts` (new)
- `src/Application/Deck/LayoutSender/LayoutSender.ts` and `LayoutSender.test.ts` (new)
- `src/Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.ts` (new)
- `src/Application/Deck/View/DeckViewServices.ts`
- `src/CompositionRoot/BrowserMain.ts` and `test/functional/fixtures/deckViewHarness.ts`

## Implementation instructions

### Core ports

- `Core/Deck/LayoutClient.ts`: `export type LayoutSaveOutcome = 'saved' | 'failed';` default `interface LayoutClient { saveLayout(slots: readonly SlotAssignment[]): Promise<LayoutSaveOutcome>; }`.
- `Core/Deck/LayoutTransport.ts`: default `interface LayoutTransport { put(requestText: string): Promise<boolean>; }` (`true` when the server answered ok).

### `LayoutSender` (`Application/Deck/LayoutSender/LayoutSender.ts`)

- Implements `LayoutClient`; `constructor(transport: LayoutTransport)`; `saveLayout(slots)`: `try { const ok = await this.transport.put(encodeLayoutDocument(slots)); return ok ? 'saved' : 'failed'; } catch { return 'failed'; }` (the encode sits inside the try, so an invalid slots array resolves `'failed'` instead of throwing).
- `LayoutSender.test.ts` (recording/rejecting fake transport): `'saved'` on `true`, `'failed'` on `false`, `'failed'` on a rejection; the request text equals `encodeLayoutDocument(slots)`.

### `BrowserLayoutTransport` (`Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.ts`)

- `constructor(endpointUrl: string)`; `put(requestText)`: `fetch(endpointUrl, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: requestText })` and returns `response.ok`.

### View services

- `DeckViewServices` adds `readonly layoutClient: LayoutClient;`.
- `BrowserMain`: `const layoutClient = new LayoutSender(new BrowserLayoutTransport(LAYOUT_ENDPOINT_URL));` with `LAYOUT_ENDPOINT_URL = '/layout'` and pass it in `page.useDeckServices({ buttonPlugins, actionClient, layoutClient, scheduler })`.
- `test/functional/fixtures/deckViewHarness.ts`: wire the same `LayoutSender(new BrowserLayoutTransport('/layout'))` into its `useDeckServices` call.
- Grep for every `useDeckServices(` / `DeckViewServices` construction site (including tests that build a services object directly) and update them so `npm run typecheck` stays green.

## Constraints

- No page, edit-mode, picker or server change; no new dependency; no comments.
- The client never mutates the mirrored state itself (the server broadcast re-renders); no retries, no optimistic update.

## Verification

- `npm run typecheck`, `npm test` (new `LayoutSender` tests), `npm run build` (`dist/site/deck.js` carries `/layout`), `npm run build:harness` green, `npm run test:functional` unchanged (existing specs do not call `saveLayout`).
- Mutation checks: returning `'saved'` on a rejected transport fails the rejection test; writing the body without `encodeLayoutDocument` fails the body assertion.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no page/edit-mode/picker/server change; the client never touches the mirrored state (no retry, no optimistic update).

### Files

- `src/Core/Deck/LayoutClient.ts` (new): `export type LayoutSaveOutcome = 'saved' | 'failed';` and default `interface LayoutClient { saveLayout(slots: readonly SlotAssignment[]): Promise<LayoutSaveOutcome>; }` (type-only `SlotAssignment` import from `./DeckState.js`).
- `src/Core/Deck/LayoutTransport.ts` (new): default `interface LayoutTransport { put(requestText: string): Promise<boolean>; }` (`true` when the server answered ok).
- `src/Application/Deck/LayoutSender/LayoutSender.ts` (new): default `LayoutSender(transport: LayoutTransport)` implementing `LayoutClient`; `saveLayout(slots)` runs `this.transport.put(encodeLayoutDocument(slots))` inside the `try` and maps a boolean answer to `'saved'` / `'failed'`, any throw or rejection to `'failed'` (an invalid slots array resolves `'failed'` without a request).
- `src/Application/Deck/LayoutSender/LayoutSender.test.ts` (new, 4 tests): recording `FakeLayoutTransport`: `'saved'` on `true` with `requestTexts` equal to `[encodeLayoutDocument(slots)]` and the parsed body carrying the 15-slot `slots` object; `'failed'` on `false` (one request); `'failed'` on a rejection; `'failed'` without a request for an invalid slots array (`[null, null]`).
- `src/Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.ts` (new): default `BrowserLayoutTransport(endpointUrl)` implementing `LayoutTransport`; `put` calls `fetch(endpointUrl, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: requestText })` and returns `response.ok` (local constants `LAYOUT_REQUEST_METHOD`, `LAYOUT_REQUEST_CONTENT_TYPE`, mirroring `BrowserActionTransport`).
- `src/Application/Deck/View/DeckViewServices.ts`: adds `readonly layoutClient: LayoutClient;` between `actionClient` and `scheduler` (type-only Core import).
- `src/CompositionRoot/BrowserMain.ts`: `LAYOUT_ENDPOINT_URL = '/layout'`, `const layoutClient = new LayoutSender(new BrowserLayoutTransport(LAYOUT_ENDPOINT_URL));`, passed in `page.useDeckServices({ buttonPlugins: createDeckButtonRegistry(), actionClient, layoutClient, scheduler })`; wiring order unchanged.
- `test/functional/fixtures/deckViewHarness.ts`: same wiring (`LAYOUT_ENDPOINT_URL = '/layout'`, `new LayoutSender(new BrowserLayoutTransport(LAYOUT_ENDPOINT_URL))`, `{ buttonPlugins: createRegistry(), actionClient, layoutClient, scheduler }`).
- `tsconfig.browser.json` / `tsconfig.json`: `src/Infrastructure/Deck/BrowserLayoutTransport/**` added to the browser include list and to the server exclude list, exactly like `BrowserActionTransport` / `BrowserStateConnection` (so the browser-only transport is DOM-typed in the browser program and never emitted into the Node `build/`).
- Construction sites checked (grep for `useDeckServices(` and `DeckViewServices`): only `BrowserMain.ts` and `deckViewHarness.ts` build a services object; `DeckPageView`/`DeckGridView`/`DeckSlotView` only receive it; no spec or Node test constructs one directly.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> exit 0; 418 tests / 418 pass (414 + 4 `LayoutSender`).
- `npm run build` -> exit 0 (`dist/site/deck.js` 21270 -> 22047 B, `deck.css` 9966 B unchanged); `dist/site/deck.js` carries `/layout` once and the `PUT` method; `build/Infrastructure/Deck/BrowserLayoutTransport` is absent (server exclude effective); no `stub-` / `data-probe` string in `deck.js`.
- `npm run build:harness` -> exit 0 (`build/harness/deck-view-harness.js` 23666 -> 24443 B, carries `/layout`).
- `npm run test:functional` -> exit 0; 220 passed / 6 skipped (57.0 s), unchanged.
- Mutation checks (each applied alone, `tsc -p tsconfig.json`, `node --test build/Application/Deck/LayoutSender/LayoutSender.test.js`, restored): (1) the `catch` returning `'saved'` -> 1 failing test, `'saved' !== 'failed'` at the rejection test; (2) the body written as `JSON.stringify(slots)` without `encodeLayoutDocument` -> 2 failing tests: the body assertion (`["quantum-travel",...]` vs `{"slots":["quantum-travel",...]}`) and the invalid-slots test (no encoding step, so the junk array was sent).

### Deviations and implementation notes

- `tsconfig.browser.json` and `tsconfig.json` are not in the task's file list; the two entries were required to keep the new browser-only transport out of the Node build and DOM-typed in the browser program (the Task 22 precedent).
- `LayoutSender` holds a plain string literal comparison (`saved ? 'saved' : 'failed'`); no constants were extracted for the two outcomes (a single use each, mirrors the task's instruction).
- The Task 45 review follow-up (`textResponse` extraction in `Application/Deck/Controller/`) does not belong to this task (no Controller file touched) and stays open in `.agent/MEMORY.md` `## Follow-ups`.
- No other `DeckViewServices` site needed a change; no view file was touched, so nothing in the deck reads `layoutClient` yet (Task 48 picks it up).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: working tree against `02a7574` — new `src/Core/Deck/LayoutClient.ts`, `src/Core/Deck/LayoutTransport.ts`, `src/Application/Deck/LayoutSender/LayoutSender.ts` and `.test.ts`, `src/Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.ts`; modified `src/Application/Deck/View/DeckViewServices.ts`, `src/CompositionRoot/BrowserMain.ts`, `test/functional/fixtures/deckViewHarness.ts`, `tsconfig.browser.json`, `tsconfig.json`; doc status sync in `MobileDeck.feature.md` (Task Breakdown line 46) and `.agent/MEMORY.md`.
- Verification (run 2026-12-30, Node v24.15.0, reading-only probes):
  - `npm run typecheck` -> exit 0 (Core import gate `scripts/CheckCoreImports.mjs` + five tsconfigs).
  - `npm test` -> exit 0, 418 tests / 418 pass; `node --test build/Application/Deck/LayoutSender/LayoutSender.test.js` -> 4/4 (`saved` + body, `false`, rejection, invalid slots without a request).
  - `npm run build` -> exit 0; `dist/site/deck.js` 22047 B, `dist/site/deck.css` 9966 B; deck.js carries `/layout` once, `"PUT"` once, `Content-Type` and `application/json` twice each (layout + action transport); no `stub-`/`data-probe` string; `build/Infrastructure/Deck/BrowserLayoutTransport` absent (server exclude effective), `build/Application/Deck/LayoutSender/LayoutSender.js` present.
  - `npm run build:harness` -> exit 0; `build/harness/deck-view-harness.js` 24443 B, carries `/layout`.
  - `npm run test:functional` -> exit 0, 220 passed / 6 skipped (57.0 s).
  - `npm audit --audit-level=high` -> exit 0, 0 vulnerabilities; `package.json`/`package-lock.json` unchanged (no new dependency).

### Architecture
- Compliant. The dependency direction is inward: `Core/Deck/LayoutClient.ts` and `Core/Deck/LayoutTransport.ts` are pure port definitions (the only import is the Core-local type `SlotAssignment` from `./DeckState.js`); `Application/Deck/LayoutSender` depends on the Core ports and the Core `encodeLayoutDocument`; `Infrastructure/Deck/BrowserLayoutTransport` implements the Core port over `fetch` and imports only the port. The Application layer never imports Infrastructure; concrete classes are constructed only in the two composition roots (`src/CompositionRoot/BrowserMain.ts:40`, `test/functional/fixtures/deckViewHarness.ts:59`).
- `LayoutSender` sits in its own directory `Application/Deck/LayoutSender/` with the colocated test, implements `LayoutClient` and uses the Core `LayoutSaveOutcome` (`'saved' | 'failed'`) as specified in the Story 8 design; the codec call is inside the `try`, so an invalid slots array resolves `'failed'` without a request.
- `DeckViewServices` receives the Core `LayoutClient` interface (type-only import) and no view reads it yet; the field order (`actionClient`, `layoutClient`, `scheduler`) matches the instruction. Grep for `useDeckServices(` / `DeckViewServices` confirms only the two composition roots build a services object; the views only forward it.
- `tsconfig.browser.json` include and `tsconfig.json` exclude add `src/Infrastructure/Deck/BrowserLayoutTransport/**` exactly as for `BrowserActionTransport` / `BrowserStateConnection`; verified that the server build omits the DOM-typed transport. The change is outside the task's file list but documented in the Implementation Notes with the Task 22 precedent — accepted.
- New files have no comments, each has a default export for its main element, and the Core import gate stays green.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Tests | `src/Infrastructure/Deck/BrowserLayoutTransport/BrowserLayoutTransport.ts` | The transport has no test at any level; `PUT`, `Content-Type: application/json`, the body pass-through and `response.ok` -> boolean are unverified by an automated test until Task 48's picker specs (`mockLayoutEndpoint` recording method/contentType/body) exercise the real `fetch`. Today only the bundle string check (`/layout`, `PUT`) covers it. | Track as a follow-up to Task 48/51: ensure a spec pins method `PUT`, content type `application/json`, encoded body and the `'failed'` path on a non-2xx answer (the mock route records the exact request `BrowserLayoutTransport` sends). |
| 2 | Nit | Clean code | `src/Application/Deck/LayoutSender/LayoutSender.ts:16-17` | The local boolean from `transport.put(...)` is named `saved`, so `saved ? 'saved' : 'failed'` reads circularly; the boolean is the transport's ok answer, not the outcome. | Rename to `accepted` or `ok` (matches `ActionSender`'s `response.ok`). |
| 3 | Nit | Tests | `src/Application/Deck/LayoutSender/LayoutSender.test.ts:49-54` | The rejection test asserts only the `'failed'` outcome and not that the transport was called once; the `false` test does assert `requestTexts.length === 1`. | Add `assert.equal(transport.requestTexts.length, 1)` to the rejection test. |
| 4 | Nit | Docs | `.agent/MEMORY.md` verified-facts line for Task 46 | States `deck.js` carries `PUT` three times; the built `dist/site/deck.js` carries `"PUT"` once (`Content-Type`/`application/json` twice each: layout and action transport). The Task 46 Implementation Notes wording ("carries `/layout` once and the `PUT` method") is accurate. | Correct the MEMORY wording in the next MEMORY update. |

### Risks
- Low: until Task 48 lands, `BrowserLayoutTransport` is dead code in the browser bundle and its HTTP contract is only string-checked (Finding 1). Likelihood of a wrong header slipping through: low, since the file mirrors `BrowserActionTransport`; reduced by Task 48's `mockLayoutEndpoint` assertions.
- Low: `DeckViewServices` now requires `layoutClient`; any future direct services literal in tests will fail `npm run typecheck` loudly (compile-time, fail-fast). No current site missed.
- Low: `LayoutSender` swallows all transport/encode errors into `'failed'` (task-prescribed, mirrors `ActionSender`); a programming error inside the transport is indistinguishable from a network failure in the browser console. Acceptable for the picker's retry UX.

### Recommended actions
- No action needed before commit. Carry Finding 1 into Task 48/51 so the transport's `PUT`/`Content-Type`/body/`'failed'` behaviour is pinned by the picker specs; Findings 2-4 are optional tidy-ups at the next touch of the files.
- Task 48 is the next consumer: `DeckPickerView` calls `requireServices().layoutClient.saveLayout(newSlots)` and must not edit `lastSlots` optimistically.

### Open questions
- None.
