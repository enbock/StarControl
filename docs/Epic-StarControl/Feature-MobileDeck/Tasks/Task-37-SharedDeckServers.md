# Task 37 — Shared deck server list, offline demo pin and the multi-button server pair

## Dependencies

Task 35

## Size

S

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No production code, no spec change, no new dependency, no comment, no Gemini consultation needed (the task follows the released Story 7 design without an open question). Only the four files of this task changed.

### Files

- `test/functional/support/deckServers.ts` (new): imports only `DeckLayout` from `../../../src/Core/Deck/DeckLayout.js` (no `@playwright/test`, DOM or Node API import), so the module stays under `tsconfig.functional.json` only; exports `DeckServer`, `layoutEntries` (throws `A deck layout requires 15 slots, received <n>.` on a wrong length, otherwise `layout.map((entry) => entry ?? '').join(',')`), `EMPTY_LAYOUT`, `QDRIVE_LAYOUT`, `GEAR_LAYOUT`, `SHARED_LAYOUT` (all built by the private `layoutStartingWith(...buttonTypes)` helper that pads with `null` up to `DeckLayout.slotCount`; shared = `quantum-travel`, `gear-toggle`, `decouple-toggle` in slots 0-2 plus 12 `null`s) and `DECK_SERVERS` with the eight entries 8429 `deck demo` (online, `EMPTY_LAYOUT`), 8430 `deck offline` (offline, `EMPTY_LAYOUT`), 8431 `qdrive demo`, 8432 `qdrive offline` (`QDRIVE_LAYOUT`), 8433 `gear demo`, 8434 `gear offline` (`GEAR_LAYOUT`), 8435 `shared demo` (online, `SHARED_LAYOUT`), 8436 `shared offline` (offline, `SHARED_LAYOUT`).
- `playwright.config.ts`: the six hand-written `webServer` entries and the per-story port/layout constants are replaced by the import `{ DECK_SERVERS, layoutEntries }` + `type DeckServer` from `./test/functional/support/deckServers.js`, one `webServerEntry(server)` helper (as specified: `STARCONTROL_HOST`, `STARCONTROL_PORT`, `STARCONTROL_SITE_DIR`, `STARCONTROL_LAYOUT: layoutEntries(layout)` always explicit, online `STARCONTROL_DEMO: '1'`, offline `STARCONTROL_DEMO: ''` + `STARCONTROL_GAME_PASSPHRASE: 'test-passphrase'` + `STARCONTROL_GAME_PORT: '1'`, `reuseExistingServer: false`, `WEB_SERVER_TIMEOUT_MS`) and `webServer: DECK_SERVERS.map(webServerEntry)`. `SERVER_COMMAND`, `DEMO_SERVER_PORT = 8429` (kept for `baseURL`), `WEB_SERVER_TIMEOUT_MS`, `fullyParallel`, `workers: 4`, `testDir`, `use`, `projects` unchanged.
- `test/functional/support/deckPage.ts`: adds `SHARED_DECK_URL = 'http://127.0.0.1:8435/'` and `OFFLINE_SHARED_DECK_URL = 'http://127.0.0.1:8436/'` next to `OFFLINE_GEAR_DECK_URL` (the only edit in that file, so Task 38 applies on top).
- `README.md` `## Test`: "its six test servers on ports 8429 to 8434" -> "its eight test servers on ports 8429 to 8436".

### Deviations

- None. Note the task's parenthetical "(`STARCONTROL_LAYOUT` is always explicit (empty string for the empty layouts))": the specified `layoutEntries` joins with `,`, so the two empty-layout entries (8429/8430) now send the explicit all-empty seed `,,,,,,,,,,,,,,` (14 commas = 15 empty entries) instead of the old `''`. The server parses it to a 15-null layout; `changeSlots` always bumps the revision, so the first snapshot is one revision higher than with `STARCONTROL_LAYOUT: ''` (measured with the shipped seed: 8430 `offline`, `revision: 1`, 15 `null` slots; 8429 `online` starting at `revision: 2`; no spec pins an absolute revision); all existing specs stay green (review fix 2026-12-30). `STARCONTROL_DEMO: ''` on the offline entries is the pin.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs; `deckServers.ts` and `playwright.config.ts` are covered by `tsconfig.functional.json`).
- `npx playwright test --list` -> exit 0, `Total: 183 tests in 16 files` (the config loads through `./test/functional/support/deckServers.js`).
- `npm test` -> exit 0, 339/339.
- `npm run test:functional` -> exit 0, 178 passed / 5 skipped (44.5 s) with eight servers 8429-8436 started; same results as before the change.
- Probe (shell exports `STARCONTROL_DEMO=1`): `npx playwright test deck-offline.spec.ts` -> 2 passed (5.1 s) against the pinned offline 8430 server.
- Probe (Node script starting `build/CompositionRoot/ServerMain.js` per port and reading the first `/state` frame with the Node WebSocket client): 8435 -> `connection: "online"`, `revision: 3`, slots `["quantum-travel", "gear-toggle", "decouple-toggle"]` + 12 `null`; 8436 (`STARCONTROL_DEMO: ''`, passphrase, game port 1) -> `connection: "offline"`, `revision: 1`, same slots; 8429 (`STARCONTROL_DEMO: '1'`, `STARCONTROL_LAYOUT: ''`) -> `connection: "online"`, `revision: 2`, 15 `null`; 8430 (`STARCONTROL_DEMO: ''`, `STARCONTROL_LAYOUT: ''`) -> `connection: "offline"`, `revision: 0`, 15 `null` (probe script removed afterwards, no port left listening).

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `test/functional/support/deckServers.ts` (new), `playwright.config.ts`, `test/functional/support/deckPage.ts`, `README.md`, `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task Breakdown checkbox only); diff range `da1fdaa..working tree` on `main`
- Verification (2026-12-30, re-run by the reviewer):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs)
  - `npm test` -> exit 0, 339/339
  - `npm run build` -> exit 0 (`dist/site/deck.js` 18 KiB, `deck.css` 6.33 KiB, icons copied)
  - `npx playwright test --list` -> exit 0, 183 tests in 16 files (config loads through `./test/functional/support/deckServers.js`)
  - `npm run test:functional` -> exit 0, 178 passed / 5 skipped (44.4 s) with eight servers 8429-8436
  - `$env:STARCONTROL_DEMO='1'; npx playwright test deck-offline.spec.ts` -> 2 passed (5.1 s); 8430 stayed offline (the pin wins over the exported env). Confirmed in Playwright's loader: `node_modules/playwright/lib/runner/index.js` launches the server with `{ ...DEFAULT_ENVIRONMENT_VARIABLES, ...process.env, ...this._options.env }`, so `STARCONTROL_DEMO: ''` overrides an exported `1`.
  - Node probe spawning `build/CompositionRoot/ServerMain.js` under an exported `STARCONTROL_DEMO=1` with per-entry env overrides and reading the first `/state` frame: demo + shared layout -> `connection: "online"`, `revision: 2`, slots `["quantum-travel","gear-toggle","decouple-toggle"]` + 12 `null`; `STARCONTROL_DEMO: ''` + passphrase + game port 1 + shared layout -> `connection: "offline"`, `revision: 1`, same slots; demo + all-empty seed `,,,,,,,,,,,,,,` -> online, `revision: 2`, 15 `null`; `STARCONTROL_DEMO: ''` + all-empty seed -> offline, `revision: 1`, 15 `null`; demo + `STARCONTROL_LAYOUT: ''` -> online, `revision: 1`, 15 `null`. Probe script removed from temp, no port left listening on 8429-8436/8461-8465.
  - Not verifiable by command: none blocking. The functional suite still exercises seven of the eight servers via existing specs; 8435/8436 have no spec yet by design (Task 40), so their behaviour was verified by the server probe above, not by a browser spec.

### Architecture
- Compliant. No production code, no spec, no dependency changed; the change set is test support, the Playwright composition config, the README sentence and the Feature Task Breakdown checkbox.
- `test/functional/support/deckServers.ts` is a pure module: its only import is `DeckLayout` from `src/Core/Deck/DeckLayout.js` (no `@playwright/test`, DOM or Node API), mirroring `stateSnapshots.ts`; the interface `DeckServer` and the layouts live with the module that owns them.
- `playwright.config.ts` stays a composition root: one `webServerEntry(server)` maps each `DeckServer` to a Playwright entry; no per-story port or layout constant is left behind; `SERVER_COMMAND`, `WEB_SERVER_TIMEOUT_MS`, `workers: 4`, `fullyParallel`, `testDir`, `use` and `projects` are unchanged.
- `test/functional/support/deckPage.ts` only adds `SHARED_DECK_URL` and `OFFLINE_SHARED_DECK_URL` next to the existing URL constants; named exports only, consistent with the peer support modules.
- No comments in any changed code; no magic-number regression (the eight ports live once in `DECK_SERVERS`; see Nit 4 for the remaining 8429 literal in `webServerEntry`'s sibling constant).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation accuracy | `Tasks/Task-37-SharedDeckServers.md` Implementation Notes (Deviations, Verification evidence); `src/Core/Deck/DeckStateStore.ts:26-31` | The notes claim the all-empty seed leaves "its all-null slots without a revision bump" and that 8430 is "identical to the old `STARCONTROL_LAYOUT: ''` behaviour ... `revision: 0`". `DeckStateStore.changeSlots` always increments the revision (no equality check), so with the shipped all-empty seed `,,,,,,,,,,,,,,` the first offline snapshot is `revision: 1` (reviewer probe: offline + seed -> revision 1; offline + `''` -> revision 0) and demo servers start at +1 before the demo updates. The probed numbers in the notes were taken with `STARCONTROL_LAYOUT: ''`, not the value the config now sends, and the demo revision (2 vs 3) depends on demo-cycle timing. Behaviour is otherwise identical (offline/online, 15 `null` slots) and no spec pins an absolute revision (`deckPage.ts:150-151` asserts `>= 0`, `deck-stream.spec.ts:95` asserts monotonic), so nothing breaks. Also "Only the four files of this task changed" omits the Feature checkbox (required sync) and the `.agent/MEMORY.md` journal. | Correct the Implementation Notes wording in a docs-only follow-up (state the +1 revision from the seed, drop the "without a revision bump"/"identical revision" claims and the single-observation demo revision). No code change required. |
| 2 | Nit | Documentation consistency | `Feature-MobileDeck.md:897` | The Story 7 design names the layouts `EMPTY`, `QDRIVE`, `GEAR`, `SHARED` and says "the specs import `SHARED` from `deckServers.js`", while the Task instruction and the module export `EMPTY_LAYOUT`, `QDRIVE_LAYOUT`, `GEAR_LAYOUT`, `SHARED_LAYOUT`. Task 40's spec author reads that sentence. | Align the design wording to the exported names when the architect or Task 40 next touches that subsection; the implementation needs no change. |
| 3 | Nit | Style | `playwright.config.ts:2-3` | Two import statements from the same module (`DECK_SERVERS, layoutEntries` and `type DeckServer`). | Fold into one `import { DECK_SERVERS, layoutEntries, type DeckServer } from './test/functional/support/deckServers.js';`. |
| 4 | Nit | DRY | `playwright.config.ts:6` | `DEMO_SERVER_PORT = 8429` duplicates `DECK_SERVERS[0].port`; the task explicitly allowed keeping it, but a port change in the list would silently drift the `baseURL`. | Optionally derive `baseURL` from `DECK_SERVERS[0].port` in a later config touch. |
| 5 | Nit | Tests | `test/functional/support/deckServers.ts:10-15` | The `layoutEntries` length guard is never exercised by an automated test (`deckServers.ts` lives in `test/functional/support/`, which `npm test` does not compile, and the functional run only calls it with 15-slot layouts). | Optionally add a one-line `expect(() => layoutEntries(...)).toThrow()` in a spec that already imports `deckServers.js` (Task 40), or leave it as a fail-fast guard for hand edits. |

### Risks
- Low: 8435/8436 have no spec yet, so a regression in the shared layout or the 8436 pin would only show in Task 40. Likelihood low (both proven by probe, all eight servers start in every functional run), impact low; reduced by Task 40's real-page specs.
- Low: the eight servers all start on every functional run; if a machine already holds one of 8429-8436, `reuseExistingServer: false` fails the run loudly (unchanged from before, now with two more ports in the range).
- Low: `layoutEntries` accepts any string entries (no kebab-case check); an invalid id would fail only when the server parses the seed at startup. Acceptable for a test list; the server's `ServerConfig` rejects it with a clear message.

### Recommended actions
- No action required before commit. Track Findings 1-5 as follow-ups (Finding 1 is a docs wording correction in the Task 37 Implementation Notes; Findings 2-5 are optional clean-ups that can ride along with Task 40).

### Open questions
- None.
