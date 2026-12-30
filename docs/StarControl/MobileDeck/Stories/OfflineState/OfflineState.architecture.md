# Offline state — Architecture

### Scope and how the story is sliced

Story 3 renders the connection flag Story 2 already mirrors: while `game.connection === 'offline'`, every slot that holds a button shows the OFFLINE banner, is dimmed and shows no value; an empty placeholder stays a placeholder; a reconnect clears the banners and the buttons show live values again without a reload. Two facts shape the slicing:

- **No button type and no assignment path exist in production yet.** Button types arrive in Stories 5-9 and edit mode with slot assignment in Story 8, so the production page still shows 21 placeholders whatever the state says (15 at Story 3 delivery; 7 x 3 = 21 since the 2026-12-30 change request, contract v5). Story 3 therefore wires the deck view to the mirror and delivers the offline presentation as a property of the slot shell, and verifies it with the production view classes plus a stub plugin in a second test-only page (the deck-view harness), as Story 2 did for its AC2.
- **The offline presentation is shared, not per plugin.** The slot shell owns it: while offline the slot destroys the mounted plugin instance and renders only the banner. A plugin never receives an offline `DeckState`, so no button type can show a stale value, needs its own offline look or keeps a dormant offline state.

Delivered: the deck view binding (`DeckStateMirror` -> `DeckPageView.showState` -> `DeckGridView.showState` -> 21 `DeckSlotView.showState` -> `resolveSlotContent` -> plugin mount/update/destroy); the shared offline presentation (`data-state="offline"`, `<deck-offline-banner>`, dimmed tile); the narrowed plugin contract `ButtonPluginInstance.update(state: OnlineDeckState)` with the Core guard `isOnlineDeckState`; the deck-view harness and the Story 3 acceptance tests; the hand-over fixes of the Story 2/Story 1 design text. No server, codec or Core state change: `game.connection: 'offline'` with a cleared actor and vehicle already arrives in the snapshot.

Where each acceptance criterion (or half) is covered:

| AC | Coverage |
| --- | --- |
| 1 - offline button: banner, dimmed, no value | Story 3: deck-view harness with the production view classes and a stub plugin (online -> offline and cold-start-offline cases). Real assigned button: Story 5 (plugin) + Story 8 (assignment). |
| 2 - tap sends no action | Story 3: the offline slot contains no plugin DOM and nothing focusable, so a tap, click or focus move cannot reach a plugin (tap assertions in the harness). The action dispatch itself is Story 4, whose AC repeats the offline gate: it must refuse to send while `game.connection === 'offline'`. |
| 3 - placeholder never shows a banner | Story 3: harness (null and unregistered type, online and offline) and the real 8430 offline page. |
| 4 - edit mode assignment works offline | Story 8. Story 3 gates nothing on the connection except the button's interactive content; the settings button and the future edit mode do not read `connection`. |
| 5 - reconnect clears banners, live values again, no reload | Story 3: harness (offline -> online snapshot over the mocked `/state`, fresh mount + `update`, no-reload marker). Real plugin: Story 5. |
| 6 - no STALE, no death tint | Story 3: only three slot states exist, the view owns no timers or time-based state and no death handling; static-state observation test. |

### Slot states (the 2 x 2 matrix)

| `resolveSlotContent` | `game.connection` | `data-state` | children of `deck-slot` | plugin instance |
| --- | --- | --- | --- | --- |
| placeholder (`null` or unregistered type) | online or offline | `empty` | none | none |
| button (registered plugin) | online | `button` | `<deck-button>` host, plugin content inside | mounted: `create(host)` once per plugin object, `update(state)` per snapshot |
| button (registered plugin) | offline | `offline` | `<deck-offline-banner>` with the text `OFFLINE` | destroyed; `create` is never called while offline |

- `deck-slot[data-state="empty"]` keeps its Story 1 look (`opacity: var(--slot-empty-opacity)`); `deck-slot[data-state="button"]` is the undimmed tile; `deck-slot[data-state="offline"]` is the dimmed tile (`opacity: var(--slot-offline-opacity)`) showing only the banner.
- DOM contract: `deck-button` is the host element passed to `plugin.create(host)`; `deck-offline-banner` exists only while the slot is offline, so presence and absence are assertable.
- The placeholder branch comes first: a `null` or unregistered assignment is a placeholder in both connection states and never shows a banner.

### View binding and plugin lifecycle

- `BrowserMain`: creates the registry (`new ButtonPluginRegistry()`, empty until Story 5 registers plugins), gets the `deck-page` element, calls `page.useButtonPlugins(registry)`, subscribes `mirror.subscribe((state) => page.showState(state))`, then `link.start()` - in that order, because `showState` throws when no registry was set. The module still runs the wiring on load; its default export becomes the main entry function (clears an old nit).
- `DeckPageView`: `useButtonPlugins(registry)` stores the registry and forwards it to its `deck-grid`; `showState(state)` forwards to `deck-grid`; both fail fast with a named error when the child element is missing or of the wrong class.
- `DeckGridView`: `useButtonPlugins(registry)` stores the registry and forwards it to the current `deck-slot` children (so the call works regardless of custom-element upgrade timing); `showState(state)` calls `slot.showState(state, index)` for each `deck-slot` child in order and throws a named error unless there are exactly `DeckLayout.slotCount` slot views.
- `DeckSlotView`: `useButtonPlugins(registry)`; `showState(state, slotIndex)`:
  1. `const content = resolveSlotContent(state.slots[slotIndex] ?? null, registry)`; `registry` unset -> named error (fail fast; a silent default to an empty registry would hide a missing wiring call).
  2. placeholder -> destroy any mounted instance, `replaceChildren()`, `data-state="empty"`.
  3. button + `isOnlineDeckState(state)` -> when the mounted plugin is not the same plugin object (`mounted.plugin !== content.plugin`) destroy the old instance, clear the slot and mount again: create the `<deck-button>` host, append it, `plugin.create(host)`, then `update(state)`; the same plugin object only gets `update(state)` (no remount per snapshot). Then `data-state="button"`.
  4. button + offline -> destroy the instance, clear the slot, append `<deck-offline-banner>` (`textContent = 'OFFLINE'`), `data-state="offline"`; no `create`, no `update`.
- Safeguards: a throw from the synchronous `plugin.create(host)` or the first `update(state)` destroys the instance and clears the slot (no orphan host, no half-rendered slot) and rethrows. The shell clears the host itself after `destroy()`; plugins do not need to empty their host.
- Contract statement: the shell calls `create(host)` only while the game connection is online and always calls `update(state)` synchronously right after it; `update` takes `OnlineDeckState` (Core: `type OnlineDeckState = DeckState & { readonly game: OnlineGameState }`, `isOnlineDeckState(state): state is OnlineDeckState`); `destroy()` is called when the connection goes offline, when the assignment changes to another plugin or to a placeholder.

### Offline presentation, tap inertness and reconnect

- CSS adds only: the offline tile rule, the banner layout and the variables `--slot-offline-opacity`, `--offline-color`; `deck-button` fills the slot (`inline-size`/`block-size: 100%`). No hiding rules are needed: the plugin DOM is not in the slot while offline.
- Banner: `<deck-offline-banner>` holds the text `OFFLINE`, centred, bold, with a `clamp()` font size that keeps it WCAG large text (>= 18.66 px computed bold) at both 2700 x 1224 and 1080 x 490, without wrapping. No `role="status"` and no `aria-live` (a disconnect would announce OFFLINE up to 21 times at once); the accessible content of an offline slot is the banner text. The dimmed opacity also dims the banner text, so the acceptance spec alpha-composites the banner colour and tile background against the page backdrop and asserts >= 3:1 (large bold text) at both viewports; if a variable has to move, only `deck.css` changes. Whether an offline slot should additionally name its button (caption) needs a caption in the plugin contract and is left to Story 5's accessibility follow-up.
- Tap inertness: while offline a slot contains no plugin DOM at all - no `<button>`, nothing focusable, no click listener on the slot - so a tap, click, Enter/Space or Tab cannot reach a plugin and nothing is sent. Tapping a non-interactive slot may move focus to `document.body`; the spec asserts focus is not inside the slot. The offline gate on the dispatch side arrives with Story 4; edit mode (Story 8) attaches to the slot/settings surface, not to the plugin host, and works regardless of the connection.
- Reconnect: the next online snapshot runs `showState` with the same assignment -> the slot mounts a fresh instance (`create`), calls `update(state)` with the current values and removes the banner by replacing its children; no page reload is involved.
- No STALE, no death tint: the slot state is derived only from the latest snapshot; the view owns no timers, no last-frame time and no death events. The only `data-state` values are `empty`, `button`, `offline`.
- A drop of the browser's own `/state` link is not part of this: the mirror keeps its last snapshot while `StateStreamLink` reconnects, and the slots show what that snapshot says.

### Test strategy within the no-button constraint

- Core unit test: `isOnlineDeckState` narrows online states and rejects offline.
- Deck-view harness: `test/functional/fixtures/deckViewHarness.ts` plus `stubProbePlugin.ts`, a second entry of the webpack `harness` config (`deck-view-harness.js`, still emitted to `build/harness/` only, never `dist/site/`). It defines the production elements, renders `<deck-page><deck-grid><deck-settings-button>` plus `output[data-probe]` counters, registers two stub plugins (`stub-probe`, `stub-other`) in a real `ButtonPluginRegistry`, and wires the production browser stack (`page.useButtonPlugins(registry)`, `mirror.subscribe(page.showState)`, `StateStreamLink` -> `DeckStateMirror`). The spec serves the page on the 8429 origin with `page.route` and the same file-level Chromium flag as the Story 2 harness spec (`--disable-features=LocalNetworkAccessChecksWebSockets`) and mocks `page.routeWebSocket('**/state')`, so each test pushes exactly the offline/online snapshots it needs: no server state, no `maxStateClients` slot, full control of the order (including offline as the very first snapshot).
- `test/functional/support/stateSnapshots.ts`: pure snapshot builders (no DOM, no Node, no Playwright imports) shared by the specs and the harness bundle; they produce strictly valid wire snapshots for `StateMessageCodec` (online snapshots carry `actor` and `vehicle`).
- Specs: `deck-view-harness.spec.ts` (online lifecycle), `story-3-acceptance.spec.ts` (AC-named tests at both viewports), `deck-offline.spec.ts` extended for the real page (waits for the first snapshot, then asserts no banner, no host and 21 `empty` slots on the 8430 offline server, and no banner on the 8429 demo page). Deferred halves appear as `test.skip` entries named after their owning story: Story 4 (action-path half of AC2) and Story 8 (AC4).

### Decisions and rejected alternatives

- **The slot shell owns the offline presentation; plugins never render offline.** Rejected: passing the offline state to `update(state: DeckState)` and letting every plugin blank its own value (offline handling duplicated in every button type, stale-value bugs); keeping the plugin mounted under a CSS overlay or a `hidden`/`inert` host (stale DOM stays in the page, focus and assistive-tech coordination across slots, plugin timers stay alive during long outages). Gemini confirmed: unmounting turns the ACs into structural guarantees.
- **Unmount on offline, fresh mount on reconnect.** Cost: plugin instances are re-created across a connection transition (up to 21 cheap element plugins; a disconnect drops ephemeral plugin-local UI state, which is intended).
- **`update(state: OnlineDeckState)` narrowing** (Gemini): the type makes reading offline data inside a plugin impossible; `isOnlineDeckState` narrows in the slot. Rejected: keeping `update(state: DeckState)` with a convention that the shell only calls it online.
- **Slot states `empty` / `button` / `offline` on `data-state`, banner as a real child element** (`deck-offline-banner`, only while offline). Rejected: banner text via a CSS pseudo-element `content` (weak assistive-tech support, not assertable as DOM text).
- **No live region on the banner; no per-slot accessible name for the offline button in Story 3** (the shell has no caption; captions belong to plugins, Story 5 follow-up).
- **Fail fast on a missing registry and missing slots** (named errors) rather than defaulting to an empty registry.
- **Wiring in `BrowserMain` in the order `useButtonPlugins`, `mirror.subscribe(page.showState)`, `link.start()`.** Rejected: the page subscribing to the mirror itself (view depending on the adapter).
- **Stub-plugin harness with mocked `routeWebSocket` snapshots** instead of a debug button type or test hook in the production bundle. Rejected: a built-in demo button (product scope belongs to Stories 5-9).
- **Hand-over design fixes in this round**: the session-release rule after `onClosed` in the Story 2 design (`TelemetryClient` row and collector bullet: the collector closes every session it drops, `session.close()` releases the gRPC client and channel, a failing `close()` is ignored); Story 1 `DeckStateMirror` rows and forward references rewritten to the post-Task-14 shape (`constructor(codec)`, `receive(text)`, `StateStreamLink`); Story 2 loader options corrected to `enums: String`, `longs: Number` plus `includeDirs`, and `TelemetryFrameMapper` listed as the sibling directory of `GrpcTelemetryClient/`; Toolchain wording re-checked against the five tsconfigs (unchanged, consistent).
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) and released ("Yes - build it this way", no Blocker/Major). Taken in: unmount-and-remount over hidden/inert; the contract note that the shell always calls `update(state)` synchronously after `create(host)` and never calls `create` while offline; explicit `replaceChildren` after `destroy`; remount by plugin identity, not type alone; named fail-fast errors kept over the proposed empty-registry default; guard so a throwing `create`/first `update` leaves no orphan instance; `useButtonPlugins` stored on page and grid as well as forwarded; `stateSnapshots.ts` kept free of Node, DOM and Playwright imports; the module still runs its wiring on load when the default export changes; composited contrast check at both viewports with the banner as large bold text; wait for the first snapshot in the real-page specs; cold-start-offline case; focus assertion on the inert tap; MutationObserver check for the static period. Open (Nit, recorded as follow-ups): real assigned-button offline checks (Story 5 + 8), the action-path offline gate (Story 4), and an accessible offline button name (Story 5).

### Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no server, codec, Core state or protocol change.
- Caveat: the production page cannot display a button in Story 3 (no plugin type, no assignment). AC1 and AC5 are proven with the production view classes and a stub plugin in the deck-view harness; the real page is proven to stay placeholder-only with no banner offline. Real assigned-button checks arrive with Story 5 and Story 8.
- Caveat: the action-path half of AC2 is Story 4 and AC4 is Story 8; both are recorded as `test.skip` entries naming the owning story and as follow-ups.
- Caveat: no real phone here; the harness specs run Chromium at 2700 x 1224 and 1080 x 490, and the contrast check is computed from the CSS values, not from a camera image of the device.
- Risk: the dimmed slot opacity also dims the banner text; the banner is pinned as large bold text and the composited contrast (>= 3:1) is asserted at both viewports; only `deck.css` variables need to move if it fails.
- Risk: plugins are created and destroyed on every connection transition; Stories 5-9 plugins must keep `create` and `destroy` cheap and idempotent (stated in the contract).
