# Task 46 — Browser layout client and view services wiring

## Dependencies

Task 44

## Size

S

## Progress

- [ ] Not started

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
