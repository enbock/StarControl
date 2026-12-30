# Quantum Travel status — Architecture

### Scope and how the story is sliced

Story 5 is the first real button plugin: the display-only `quantum-travel` button with the caption `QDRIVE`, reading `game.vehicle.quantumTravel` from the mirror. It brings the shared button face primitive that Stories 6-9 reuse, the plugin caption in the contract (and the caption shown on offline slots, closing the Story 3 follow-up), the production registration, and - because nothing assigns slots before edit mode (Story 8) - an optional `STARCONTROL_LAYOUT` seed so the first real button reaches the production page and can be verified end to end.

Delivered: the `ButtonFace` primitive and its CSS; `ButtonPlugin.caption` and the offline banner caption; the pure Quantum Travel display rules; the `quantum-travel` plugin; `createDeckButtonRegistry()` and its use in `BrowserMain`; `STARCONTROL_LAYOUT` (`ServerConfig`, `ServerMain`, README); Playwright servers 8431 (demo + layout) and 8432 (offline + layout) and the real-page specs; the Story 5 acceptance tests; the Story 2/4 design wording fixes (Origin scheme, see below).

Not in this story: edit mode and persisted assignment (Story 8; the seed is initial only), the other button types (Stories 6-9), icons or state art (the QDRIVE face is text only), per-state accent colours beyond the default and `unavailable` variants.

| AC | Coverage |
| --- | --- |
| 1 - TRAVELING with `eta_seconds` and `remaining_distance_m` set: ETA as minutes:seconds and the remaining distance in game units | Story 5: `quantumTravelDisplay.test.ts` (rules and boundaries), harness spec with the real plugin (`0:42` and `8.39 Gm`), real page on 8431 (demo steps show `0:42` / `23.50 Mm`, `0:38` / `21.00 Mm`, `0:27` / `15.10 Mm`). |
| 2 - state OFF, IDLE, ALIGNING or COOLDOWN shows that state word | Story 5: unit tests, harness spec (each word), real page on 8431 (all four words appear in one demo cycle). |
| 3 - no vehicle or no quantum drive -> `—` | Story 5: unit tests (null `quantumTravel`, null `phase`), harness spec (no vehicle, no drive, traveling with a missing value), real page on 8431 (`—` on the two no-vehicle demo steps). |
| 4 - a tap sends no action | Story 5: harness and real page: the tile is not a `<button>` (a `<button-face>` element), not focusable, no action request on a tap, no warning; the shell attaches dispatch only for `command !== null`. |
| 5 - caption `QDRIVE` | Story 5: unit test (`createDeckButtonRegistry()` plugin caption), harness and real page assert the `<button-face-caption>` text is `QDRIVE`. |
| "Given the button is assigned" | Story 5: `STARCONTROL_LAYOUT` seed on 8431/8432 and in the harness snapshots; persisted edit-mode assignment is Story 8 (the seed is an initial layout only). |

### Shared button face primitive and plugin contract (reused by Stories 6-9)

`src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts` (view layer, inside the Node-tested `View/Buttons/**` scope):

```typescript
createButtonFace({ caption, interactive }) => { root, content, setState(state) }
```

- `root`: a native `<button type="button">` when `interactive` (plugins whose `command !== null`), otherwise a `<button-face>` element (display-only plugins); the plugin appends `root` into its `<deck-button>` host.
- children: `<button-face-caption>` with the caption text, white space, `<button-face-content>` (the plugin fills it); value lines are `<button-face-value>` elements written by the shared `setFaceValues(content, lines)` helper (lines separated by white-space text nodes, so `textContent` reads `QDRIVE OFF` and `0:42 23.50 Mm`, not `QDRIVEOFF`).
- `setState(state)`: sets `data-state` on the face root (plugin-defined keys, e.g. `off`, `idle`, `aligning`, `traveling`, `cooldown`, `unavailable`). CSS targets the face explicitly (`deck-button > button[data-state=...]`, `deck-button > button-face[data-state=...]`), because `data-state` also exists on `deck-slot`.
- a blank caption throws (fail fast); `ButtonPluginRegistry.register` rejects a plugin with a blank caption.
- CSS (`deck.css`): every custom tag gets an explicit `display` (unknown tags default to inline); `deck-button > button` and `button-face` share the tile stack - caption small top-left in `--button-caption-color`, value(s) large centred in `--button-value-color` with `font-variant-numeric: tabular-nums`, `white-space: nowrap`; a thin accent ring drawn with `box-shadow: inset 0 0 0 2px var(--button-accent)`; `border-radius: inherit` chained `deck-slot` -> `deck-button` -> face root, so corners stay rounded without `overflow: hidden` on the slot (the action warning badge and `:focus-visible` outlines stay unclipped - settles the Task 17 review risk); the `unavailable` variant overrides `--button-accent` and `--button-value-color` to muted values.
- Plugin requirements restated for Stories 5-9 (Task 22 review): interactive plugins (`command !== null`) use the face's native `<button>` root filling the host, add no `stopPropagation`/`preventDefault`, are not `disabled`/`inert` while online, and keep `create(host)` DOM synchronous so the shell's trusted-click delegation finds `closest('button')` inside the host; display-only plugins (`command === null`) create the non-interactive `<button-face>` root - no `<button>`, not focusable, nothing for the shell to dispatch.

### Caption on offline slots

`ButtonPlugin` gains `readonly caption: string`. While offline the slot still destroys the plugin and renders only the banner, now with the caption and the word:

```html
<deck-offline-banner><button-face-caption>QDRIVE</button-face-caption> <button-face-value>OFFLINE</button-face-value></deck-offline-banner>
```

- visible caption (which button is offline) and the `OFFLINE` word; white-space text node between them keeps `textContent` as `QDRIVE OFFLINE`; Story 3's AC 1 ("shows the OFFLINE banner, dimmed, no value") still holds, the plugin DOM (values) is still absent.
- the dimming stays `--slot-offline-opacity` on the slot; the contrast check now measures the `OFFLINE` word (large bold, >= 3:1) and adds the caption (>= 4.5:1) with the same compositing helper. The Story 3/4 specs that asserted the banner's text was exactly `OFFLINE` and read the banner's own computed font are updated to the caption + word structure.
- the `deck-offline-banner` gets the same stack layout as the face (caption top-left, word centred).

### QDRIVE display rules (`quantumTravelDisplay`)

Pure module `src/Application/Deck/View/Buttons/QuantumTravel/quantumTravelDisplay.ts` (in the view-tests scope, so `npm test` runs it):

```typescript
type QuantumTravelDisplay =
  | { kind: 'unavailable' }
  | { kind: 'state'; state: 'off' | 'idle' | 'aligning' | 'cooldown'; word: 'OFF' | 'IDLE' | 'ALIGNING' | 'COOLDOWN' }
  | { kind: 'traveling'; state: 'traveling'; eta: string; distance: string };
describeQuantumTravel(quantumTravel: QuantumTravelState | null | undefined): QuantumTravelDisplay
formatEta(seconds: number): string
formatDistance(metres: number): string
```

- `unavailable`: `quantumTravel` is null, `phase` is null, or `phase === 'traveling'` with either `etaSeconds` or `remainingDistanceM` missing or not a finite number. Rendered as the `unavailable` face state with the single value `—` (em dash, as the story writes it).
- `state`: the phases `off`, `idle`, `aligning`, `cooldown` with the words `OFF`, `IDLE`, `ALIGNING`, `COOLDOWN`.
- `traveling`: both numbers present; the plugin renders `state = 'traveling'` with two value lines, ETA first then distance.
- `formatEta(seconds)` (reference `sc-field-catalog/src/format.rs`, `duration`): `total = Math.ceil(Math.max(0, seconds))` (clamp before ceiling - never earlier than the real arrival); `h = floor(total / 3600)`, `m = floor((total % 3600) / 60)`, `s = total % 60`; `h > 0` -> `${h}:${mm}:${ss}` (minutes and seconds two digits), otherwise `${m}:${ss}`. Examples: `0` -> `0:00`, `42.2` -> `0:43`, `59.01` -> `1:00`, `3599.1` -> `1:00:00`, `3725` -> `1:02:05`, `36000` -> `10:00:00`, `-5` -> `0:00`.
- `formatDistance(metres)` (reference `format.rs`, `distance`): clamp below zero to `0`; pick the unit on the unrounded value, then JS `toFixed`: `>= 1e9` -> `Gm` with 2 decimals; `>= 1e6` -> `Mm` with 2 decimals; `>= 1e3` -> `km` with 1 decimal; otherwise `m` with 0 decimals; one space before the unit. Boundaries pinned: `0` -> `0 m`, `998.5` -> `999 m`, `999.6` -> `1000 m`, `1000` -> `1.0 km`, `1250` -> `1.3 km`, `999_960` -> `1000.0 km`, `999_999` -> `1000.0 km`, `1_000_000` -> `1.00 Mm`, `23_500_000` -> `23.50 Mm`, `999_999_999` -> `1000.00 Mm`, `1e9` -> `1.00 Gm`, `8_390_000_000` -> `8.39 Gm`, `-12` -> `0 m`.
- **Unit symbol vs the story example**: the story writes `8.39 GM`; the game's HUD and CIG's StarDeck formatter write `Gm` (SI casing, like `Mm`, `km`, `m`). The design follows the game's units (`Gm`, and `Mm` for the intermediate unit) and records `GM` as an uppercase typo in the example - "in the game's distance units" is the binding part. One constant changes if the product wants `GM`. The acceptance test titles name the game units so nobody "corrects" `Gm` back.
- DOM skip: `QuantumTravelPlugin` derives and formats the display first and keeps the last formatted key (`traveling:<eta>|<distance>`, `state:<word>`, `unavailable`); an equal key writes nothing (20 Hz snapshots, and `etaSeconds` 42.2 -> 42.1 is still `0:43`).
- Rendering by `QuantumTravelPlugin` (`type: 'quantum-travel'`, `command: null`, `caption: 'QDRIVE'`): `createButtonFace({ caption, interactive: false })`, append to the host, `setState(...)`, `setFaceValues(...)`; `destroy()` removes the face root. Display-only: no tap dispatch.

### Registration, assignment seed and test servers

- `createDeckButtonRegistry()` (`Application/Deck/View/Buttons/createDeckButtonRegistry.ts`): registers the production plugins (Story 5: `QuantumTravelPlugin`); `BrowserMain` passes it as `buttonPlugins`. The deck-view harness builds its registry on top of it and adds the `stub-*` plugins, so the real plugin is exercised in deterministic harness specs too; 8429/8430 stay unchanged (slots null).
- `STARCONTROL_LAYOUT` (optional): unset or blank -> no seed; otherwise exactly `DeckLayout.slotCount` (21 since the 2026-12-30 change request, contract v5; 15 at delivery) comma-separated entries, one per slot: empty -> placeholder, a non-empty entry is a button type id in kebab-case shape (`^[a-z0-9]+(-[a-z0-9]+)*$`); invalid count or shape throws at startup naming the variable. The server keeps no button-type allowlist (an unknown id renders as a placeholder through `resolveSlotContent`). `ServerConfig.deckLayout: readonly SlotAssignment[] | undefined`; `ServerMain` calls `store.changeSlots(layout)` before the server starts (the first `/state` snapshot carries it; later game changes keep the slots). README: config row plus the reconciliation rule - the seed is an initial layout only, applied when no persisted layout exists yet; Story 8 owns persistence and the seed never overwrites saved assignments.
- Playwright: two new web servers, 8431 (`STARCONTROL_DEMO=1` + `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,,,,,,,`) and 8432 (game unreachable + passphrase + the same layout). 8429 (demo, empty deck) and 8430 (offline, empty deck) keep their env, so Stories 1-4 specs are untouched. Support constants `LAYOUT_DECK_URL` and `OFFLINE_LAYOUT_DECK_URL`.
- The demo script already covers every display shape on 8431 (steps 3/4/6 traveling with eta and distance, 0 off, 1/7 idle, 2 aligning, 5/10 cooldown, 9/11 no vehicle -> `—`); `DemoTelemetryClient` is unchanged.

### Decisions and rejected alternatives

- **Shared `ButtonFace` primitive + `ButtonPlugin.caption` + caption on offline slots** (Gemini confirmed): one tile structure (root, caption, content, value lines, state hook) for text, art (Story 6) and SVG faces (Story 9); caption resolves the Story 3 follow-up (which button is offline) visibly and in the accessible text. Rejected: accessible-name-only caption (nothing visible, needs a role), leaving the banner word-only, and a per-plugin tile markup.
- **Accent ring with `border-radius: inherit` instead of `overflow: hidden` on the slot**: settles the Task 17 review risk; the warning badge and focus outlines stay unclipped. Rejected: `overflow: hidden` on `deck-slot` (clips the badge and `:focus-visible` outline).
- **Display-only face is not a `<button>`**: no focusable control that does nothing; "tap sends nothing" holds because nothing is interactive and the shell only dispatches for `command !== null`. Rejected: rendering a native button for display-only plugins (useless focus stop, misleading role).
- **Game units `Gm`/`Mm`/`km`/`m` and the StarDeck formatter rules** (`ceil` seconds, `h:mm:ss` from one hour, unit on the unrounded value, `toFixed`); `GM` in the story example treated as a typo. Rejected: literal `GM` (deviates from the game and CIG's own formatter), rounding ETA down.
- **Traveling with one value missing -> `—`.** Rejected: a half-filled travel readout.
- **DOM write only when the formatted display changes.** Rejected: writing on every 20 Hz snapshot.
- **`STARCONTROL_LAYOUT` ENV seed** (Gemini confirmed): makes the first real button visible and testable on the production page (and on the phone) before edit mode exists; closes the Story 2/3 real-button follow-ups; two new Playwright servers instead of changing 8429/8430. Rejected: harness-only verification until Story 8 (invisible in production), seeding the layout in demo mode (surprising for a demo with an empty deck), a layout endpoint (that is Story 8's assignment).
- **White-space text nodes between custom elements** so `textContent` and screen readers read `QDRIVE OFFLINE` and `0:42 23.50 Mm`; explicit `display` on every custom tag; face `data-state` selectors scoped (`deck-button > button[...]`, `deck-button > button-face[...]`).
- **Harness stubs converted to `createButtonFace`** so the primitive is exercised (interactive and display-only roots) from Task 24; the two display-only harness tests switch their selector from `button` to `button-face`.
- **Host-outside-button guard tested on a deliberately unfilled harness stub** (Task 24 amendment, Gemini release 2026-12-29 — "Yes — do it this way"; catches adopted: the wrapper keeps the face root content-sized so the host stays exposed, the click sits 4 px inside the host's inline-end edge behind an `elementFromPoint` precondition, a positive control clicks the stub's own `<button>` and expects 1 POST, and the deliberate full-bleed convention break is noted in the Task docs while the stub stays out of the production registry): the compliant face root fills the host and inherits the slot radius, so with a compliant stub a trusted click can no longer land on the host outside its button. Task 22's `ignores a trusted click on the plugin host outside its button` is re-targeted to a fixture-only harness stub (`stub-exposed-host`) whose interactive face root is nested in a wrapper and stays content-sized at the host's top-left, clicked at the inline-end edge midpoint after asserting the point hits the `deck-button` host and no `<button>`. The shell's `closest('button')`/containment guard stays unchanged and Task 22's mutation check 2 stays alive. Rejected: dropping the test (leaves the write-path guard untested), removing the guard (a plugin whose button does not cover the host would send commands from a dead host area), and clicking the compliant stub's rounded corner (viewport-dependent: `clamp(6px, 1vmin, 14px)` puts a 4 px corner inset outside the host's rounded hit area at larger vmin, so the click reaches the slot and the test goes vacuous).
- **Doc wording fixes**: the Story 4 design's admission sentence now says `Origin` must be an `http:` origin whose host matches the `Host` header (an `https:` origin is rejected - the Task 21 review follow-up; the Host header carries no scheme, so the sentence names the server's `http:` scheme), and the Story 2 `/state` origin sentence carries the same note; the Story 4/2 texts otherwise stand. Change request 2026-12-30 #4: the admission is scheme-aware since the optional HTTPS mode - an `https:` origin is still rejected on the plain HTTP server, and accepted over HTTPS when it matches the Host (with host names covered by the configured certificate admitted), see [HttpsServing](../../../PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) in two turns and released ("Yes - build it this way", no Blocker/Major). Taken in from turn 2: `story-4-acceptance.spec.ts` drops its one `sentMessages` length assertion and the `snapshotsBefore` declaration (the page-to-socket list is always empty) and keeps the existing AC 4 anchors (value, `updates` counter and no warning unchanged after an accepted action; the next snapshot updates value and counter); Task 28 gives every cycle poll an explicit 8 s timeout (the 12-step cycle is 6 s, longer than the 5 s default expect timeout) and never assumes the cycle starts at step 0 (the docs already say 12 steps); the `OFFLINE` word keeps its size rule (`clamp(1.2rem, 4.4vmin, 2rem)`, 21.56 px at 1080 x 490) so it stays large bold for the 3:1 threshold while the caption is measured at 4.5:1; the Origin sentence names the `http:` scheme instead of a Host "scheme"; `setFaceValues` uses `replaceChildren(...)` with `textContent`; `STARCONTROL_LAYOUT` trims entries before the empty/regex checks and pins whitespace-only (unset) and 20 commas (21 empty entries; 14 commas / 15 entries at delivery) in the tests; the harness registry keeps `quantum-travel` and the `stub-*` ids without collision and 8431/8432 leave 20 slots empty so placeholders stay verified beside QDRIVE. Taken in from turn 1: `ButtonFace` with `border-radius: inherit` inset ring; `caption` in `ButtonPlugin` and the offline caption; white-space nodes between custom elements; explicit `display` and scoped `data-state` selectors; blank-caption rejection in the registry; `Gm` (not `GM`); the `STARCONTROL_LAYOUT` seed with server-side shape-only validation, a Story 8 reconciliation rule, demo-script coverage checked, and 8429/8430 left empty; clamp-before-ceil ETA and the boundary cases pinned; traveling with a missing value -> `—`; DOM skip on the formatted display key; fit checks at both viewports; the pure display module inside the view-tests glob. Open (Nit, recorded as follow-ups): the `GM` spelling if the product prefers it; the phone check of the QDRIVE tile; real-game QDRIVE verification; the Story 8 seed reconciliation.
- **Picked up from review follow-ups**: Story 2 AC 2 real-button DOM check within 1 s (real page on 8431); Story 3 real-button offline check on the production page (8432) and the offline caption (Story 3 follow-up); Task 22 plugin requirements restated; Task 17 `border-radius`/overflow risk settled; Task 22 `sendCommand` re-reading `requireServices()` (Task 24 captures the services at dispatch time); Task 23 review Minor 2 shared harness helpers/constants (Task 28 moves them into `support/deckViewPage.ts`); Task 21 review Minor 1 Origin wording; Task 19 Minor 1 test-count note and the rest stay recorded for the developer.

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core state, codec, telemetry or browser transport change. Server changes are limited to the optional layout seed.
- Caveat: no real game is available here; travelling values are exercised with the demo script (8431) and crafted harness snapshots, and the real-game QDRIVE (live ETA/distance) stays a manual check.
- Caveat: the only assignment path is the `STARCONTROL_LAYOUT` seed until Story 8; persisted assignment, edit mode and the settings button stay Story 8.
- Open question (product): unit symbol `Gm` (game and StarDeck) vs `GM` (story example) - the design uses `Gm`, one constant to change.
- Accepted change (from the Story 3 follow-up): offline slots now show the caption above `OFFLINE`; Story 3's AC still holds, its banner text assertions are updated.
- Risk: text fit at 1080 x 490 (two-line travelling readout, `ALIGNING`/`COOLDOWN`) - pinned by fit assertions, only CSS `clamp()` values move.
- Risk: the real-page cycle spec takes about one 6 s demo cycle per viewport (suite time).
