# Task 37 — Shared deck server list, offline demo pin and the multi-button server pair

## Dependencies

Task 35

## Size

S

## Progress

- [ ] Not started

## Goal

Put the Playwright deck servers and their layouts into one pure list shared by `playwright.config.ts` and the specs, build the `webServer` entries from it, pin `STARCONTROL_DEMO: ''` on every offline server, and add the shared multi-button pair 8435 (demo) and 8436 (offline) that serves the later stories instead of a port pair per story.

## Files to create / change

- `test/functional/support/deckServers.ts` (new)
- `playwright.config.ts`
- `test/functional/support/deckPage.ts` (`SHARED_DECK_URL`, `OFFLINE_SHARED_DECK_URL`)
- `README.md` (`## Test` server list)

## Implementation instructions

### `test/functional/support/deckServers.ts`

Pure module: no `@playwright/test`, DOM or Node API import; it may import `DeckLayout` from `../../../src/Core/Deck/DeckLayout.js` for the 15-slot length (like `stateSnapshots.ts`).

```typescript
export interface DeckServer {
  readonly name: string;
  readonly port: number;
  readonly online: boolean;
  readonly layout: readonly (string | null)[];
}
export function layoutEntries(layout: readonly (string | null)[]): string;
export const EMPTY_LAYOUT: readonly (string | null)[];
export const QDRIVE_LAYOUT: readonly (string | null)[];
export const GEAR_LAYOUT: readonly (string | null)[];
export const SHARED_LAYOUT: readonly (string | null)[];
export const DECK_SERVERS: readonly DeckServer[];
```

- `layoutEntries(layout)`: `layout.map((entry) => entry ?? '').join(',')`; throw if `layout.length !== DeckLayout.slotCount`.
- Build each layout from a helper `layoutStartingWith(...buttonTypes: string[])` that appends `null`s up to `DeckLayout.slotCount`:
  - `EMPTY_LAYOUT`: 15 `null`s;
  - `QDRIVE_LAYOUT`: `quantum-travel` in slot 0;
  - `GEAR_LAYOUT`: `gear-toggle` in slot 0;
  - `SHARED_LAYOUT`: `quantum-travel`, `gear-toggle`, `decouple-toggle` in slots 0, 1, 2, then 12 `null`s - the multi-button layout Stories 8/9 extend by appending entries.
- `DECK_SERVERS` (name, port, online, layout; the first six keep their current ports, modes and layouts):
  1. `deck demo` - 8429, online, `EMPTY_LAYOUT`
  2. `deck offline` - 8430, offline, `EMPTY_LAYOUT`
  3. `qdrive demo` - 8431, online, `QDRIVE_LAYOUT`
  4. `qdrive offline` - 8432, offline, `QDRIVE_LAYOUT`
  5. `gear demo` - 8433, online, `GEAR_LAYOUT`
  6. `gear offline` - 8434, offline, `GEAR_LAYOUT`
  7. `shared demo` - 8435, online, `SHARED_LAYOUT`
  8. `shared offline` - 8436, offline, `SHARED_LAYOUT`

### `playwright.config.ts`

- Import `{ DECK_SERVERS, layoutEntries, type DeckServer }` from `./test/functional/support/deckServers.js` (Playwright's config loader resolves the `.js` specifier to the `.ts` file; a probe with a TS config importing `./playwright.config.js` listed the suite).
- Keep `SERVER_COMMAND`, `WEB_SERVER_TIMEOUT_MS`, `workers: 4`, `fullyParallel`, `testDir`, `use`, `projects` as they are; derive the `baseURL` port from the first entry (`DECK_SERVERS[0].port`, 8429) or keep `DEMO_SERVER_PORT = 8429`.
- One helper builds an entry:
  ```typescript
  function webServerEntry(server: DeckServer) {
    const { port, online, layout } = server;
    return {
      command: SERVER_COMMAND,
      url: `http://127.0.0.1:${port}/`,
      env: {
        STARCONTROL_HOST: '127.0.0.1',
        STARCONTROL_PORT: String(port),
        STARCONTROL_SITE_DIR: 'dist/site',
        STARCONTROL_LAYOUT: layoutEntries(layout),
        ...(online
          ? { STARCONTROL_DEMO: '1' }
          : { STARCONTROL_DEMO: '', STARCONTROL_GAME_PASSPHRASE: 'test-passphrase', STARCONTROL_GAME_PORT: '1' }),
      },
      reuseExistingServer: false,
      timeout: WEB_SERVER_TIMEOUT_MS,
    };
  }
  ```
  with `webServer: DECK_SERVERS.map(webServerEntry)`.
- `STARCONTROL_DEMO: ''` on every offline entry pins the merged Playwright environment: `ServerConfig.readValue` trims a blank value to unset, so the server uses the game connection, and an exported `STARCONTROL_DEMO=1` in the shell can no longer turn 8430/8432/8434/8436 into demo servers (Task 32 review Minor). `STARCONTROL_LAYOUT` is always explicit (empty string for the empty layouts).

### `support/deckPage.ts`

- Add `export const SHARED_DECK_URL = 'http://127.0.0.1:8435/';` and `export const OFFLINE_SHARED_DECK_URL = 'http://127.0.0.1:8436/';` next to the existing URL constants. Specs import the shared layout from `./deckServers.js` directly.

### `README.md`

- `## Test`: "its six test servers on ports 8429 to 8434" becomes "its eight test servers on ports 8429 to 8436".

## Constraints

- No production code, no spec change (Task 40 adds the Story 7 spec), no new dependency.
- The existing six servers keep their ports, modes and layouts, so every existing spec stays valid.
- No comments in code.

## Verification

- `npm run typecheck` green (`playwright.config.ts` and the new module are in `tsconfig.functional.json`).
- `npx playwright test --list` loads the config through `./test/functional/support/deckServers.js` and lists the suite without error.
- `npm test` and `npm run test:functional` green with eight servers started; all existing specs keep their results.
- Probes: with `STARCONTROL_DEMO=1` exported in the shell, `npx playwright test deck-offline.spec.ts` still passes against the offline 8430 server (the pin wins); the first `/state` snapshot of 8435 is `connection: "online"`, `slots = ["quantum-travel", "gear-toggle", "decouple-toggle", null x 12]`; of 8436 `connection: "offline"`, `revision: 1`, same slots; `STARCONTROL_LAYOUT: ''` on 8429/8430 still yields `deckLayout: undefined` (existing behaviour).
