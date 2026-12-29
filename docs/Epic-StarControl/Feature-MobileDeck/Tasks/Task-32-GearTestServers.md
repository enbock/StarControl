# Task 32 — Gear real-page test servers

## Dependencies

Task 28

## Size

S

## Progress

- [ ] Not started

## Goal

Add two Playwright servers whose decks carry the `gear-toggle` button in slot 0 (demo and offline), so the real gear button can be verified end to end before edit mode exists, and expose their URLs to the specs.

## Files to create / change

- `playwright.config.ts`
- `test/functional/support/deckPage.ts`
- `README.md` (`## Test` server list)

## Implementation instructions

### `playwright.config.ts`

- Add `const GEAR_DEMO_SERVER_PORT = 8433;`, `const GEAR_OFFLINE_SERVER_PORT = 8434;` and `const GEAR_LAYOUT_SERVER_ENV = ['gear-toggle', ...Array<string>(14).fill('')].join(',');`.
- Append two `webServer` entries after the 8432 entry, leaving 8429-8432 unchanged:
  - 8433: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8433`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_DEMO=1`, `STARCONTROL_LAYOUT: GEAR_LAYOUT_SERVER_ENV`, `url: http://127.0.0.1:8433/`.
  - 8434: `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_PORT=8434`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_GAME_PASSPHRASE=test-passphrase`, `STARCONTROL_GAME_PORT=1`, `STARCONTROL_LAYOUT: GEAR_LAYOUT_SERVER_ENV`, `url: http://127.0.0.1:8434/`.
- `workers: 4` stays; six servers start before the run, each sees at most four `/state` sockets against its cap of 8.

### `test/functional/support/deckPage.ts`

- Add `export const GEAR_DECK_URL = 'http://127.0.0.1:8433/';` and `export const OFFLINE_GEAR_DECK_URL = 'http://127.0.0.1:8434/';` next to the existing URL constants.

### `README.md`

- `## Test` names the functional test script's servers: change "its four test servers on ports 8429 to 8432" to "its six test servers on ports 8429 to 8434".

## Constraints

- No change to the 8429-8432 entries (their specs pin their layouts and env).
- No new spec in this task (Task 34); at this point 8433/8434 serve the `gear-toggle` layout and the page shows a placeholder for it until the plugin from Task 31 is registered.
- No production code change; no comments.

## Verification

- `npm run typecheck` green (`playwright.config.ts` is in the functional config).
- `npm run test:functional` green with six servers started; all existing specs keep their results (the four earlier servers are untouched).
- Manual probes: with `STARCONTROL_DEMO=1 STARCONTROL_LAYOUT=gear-toggle,,,,,,,,,,,,,,` the first `/state` snapshot has `revision: 2`, `slots[0] = "gear-toggle"` and 14 `null`; with `STARCONTROL_GAME_PASSPHRASE=test-passphrase STARCONTROL_GAME_PORT=1` and the same layout the first snapshot is `revision: 1`, `connection: "offline"`, same slots.
