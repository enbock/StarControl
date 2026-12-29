# Task 24 — Shared button face primitive, plugin caption and offline caption

## Dependencies

Task 23

## Size

M

## Progress

- [ ] Not started

## Goal

Add the shared face primitive that every button plugin of Stories 5-9 uses, put the caption into the plugin contract, show the caption on offline slots (closing the Story 3 follow-up), and convert the harness stub plugins to the face so the primitive is exercised from this task on.

## Files to create / change

- `src/Application/Deck/View/Buttons/ButtonFace/ButtonFace.ts` (new)
- `src/Application/Deck/View/Buttons/ButtonPlugin.ts` (add `caption`)
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts` and `ButtonPluginRegistry.test.ts`, `SlotContent.test.ts` (blank-caption rejection, fakes get `caption`)
- `src/Application/Deck/View/DeckSlotView.ts` (offline banner with caption and word; services captured at dispatch time)
- `src/Application/Deck/View/deck.css`
- `test/functional/fixtures/stubProbePlugin.ts` (stubs built on the face)
- `test/functional/deck-view-harness.spec.ts`, `deck-action-harness.spec.ts`, `story-3-acceptance.spec.ts`, `story-4-acceptance.spec.ts` (selector and banner expectations)

## Implementation instructions

### `ButtonFace` (`View/Buttons/ButtonFace/ButtonFace.ts`)

Exports: tag constants `BUTTON_FACE_TAG_NAME = 'button-face'`, `BUTTON_FACE_CAPTION_TAG_NAME = 'button-face-caption'`, `BUTTON_FACE_CONTENT_TAG_NAME = 'button-face-content'`, `BUTTON_FACE_VALUE_TAG_NAME = 'button-face-value'`; `FACE_STATE_ATTRIBUTE = 'data-state'`; default export `createButtonFace(options)`; named `setFaceValues(content, lines)`.

- `createButtonFace({ caption, interactive }: { caption: string; interactive: boolean })` returns `{ root, content, setState }`:
  - a trimmed-empty caption throws `Error('A button face needs a non-empty caption.')`;
  - `root`: `interactive ? <button type="button"> : <button-face>`;
  - children: `<button-face-caption>` with the caption text, a single `' '` text node, then `<button-face-content>`;
  - `content`: the `<button-face-content>` element; `setState(state)`: sets `data-state` on `root`.
- `setFaceValues(content, lines)`: one `content.replaceChildren(...)` call with one `<button-face-value>` per line (`textContent` = `lines[i]`) and a `' '` text node between lines (not after the last); `[]` clears the content.
- No listeners, no state, no click handling.

### Contract and registry

- `ButtonPlugin.ts`: add `readonly caption: string;` (the static caption, e.g. `QDRIVE`).
- `ButtonPluginRegistry.register`: throw when `plugin.caption.trim() === ''` (`Button plugin type "<type>" needs a non-empty caption.`); duplicate-type check stays.
- Tests: fakes in `SlotContent.test.ts` and `ButtonPluginRegistry.test.ts` get a `caption`; new registry test: an empty or blank caption throws and the registry stays empty.

### Offline banner (`DeckSlotView`)

- `showState` offline branch passes the resolved plugin to `showOfflineBanner(plugin)`: `clearSlot()` (destroys the plugin, keeps the identity guard), then build `<deck-offline-banner>` containing `<button-face-caption>` (text `plugin.caption`), a `' '` text node and `<button-face-value>` (`OFFLINE_BANNER_TEXT`); append it, `data-state="offline"`. The plugin's DOM is still not in the slot.
- While touching the file, capture `this.requireServices()` in `dispatchTap` and pass it to `sendCommand(services, command, instance)` instead of re-reading it inside the async method (Task 22 review Nit). Behaviour unchanged.

### CSS (`deck.css`)

- `:root` additions: `--button-accent: #4db8ff; --button-value-color: #e8eef5; --button-caption-color: #9fb0c2; --button-muted-color: #7d8b99;`.
- `deck-button { border-radius: inherit; }` (chain `deck-slot` -> `deck-button` -> face root, so corners follow the slot radius without `overflow: hidden`).
- `deck-button > button, button-face { display: grid; grid-template-rows: auto 1fr; box-sizing: border-box; inline-size: 100%; block-size: 100%; padding: clamp(0.35rem, 1.3vmin, 0.85rem); border: 0; border-radius: inherit; background: var(--slot-bg); box-shadow: inset 0 0 0 2px var(--button-accent); color: var(--button-value-color); font: inherit; appearance: none; }`.
- Explicit `display` on every custom tag (`button-face-caption`, `button-face-content`, `button-face-value`, `deck-offline-banner` are hyphenated unknown tags and default to inline): caption small bold (`clamp(0.65rem, 1.6vmin, 0.95rem)`, letter-spacing, `white-space: nowrap`), content a centred grid, value lines bold with `font-variant-numeric: tabular-nums` (`clamp(1.1rem, 4vmin, 2rem)`, `white-space: nowrap`, line-height 1.15).
- State variants scoped on the face (`data-state` also exists on `deck-slot`): `deck-button > button[data-state="unavailable"], deck-button > button-face[data-state="unavailable"] { --button-accent: var(--slot-edge); --button-value-color: var(--button-muted-color); }`.
- `deck-offline-banner` becomes the same stack (caption top-left, word centred): its own rule keeps the layout and `--offline-color`; the old `font-size`/`letter-spacing`/`font-weight`/`white-space` rules move to `deck-offline-banner > button-face-value`, and `deck-offline-banner > button-face-caption` styles the caption in `--offline-color`. Keep the dimming (`--slot-offline-opacity`) on the slot. Keep the word's size rule (`clamp(1.2rem, 4.4vmin, 2rem)`, 21.56 px at 1080 x 490) unchanged on the value selector: the `OFFLINE` word must stay at or above 18.67 px bold to qualify for the 3:1 large-text threshold (the existing `story-3-acceptance.spec.ts` size assertion at both viewports pins it); the caption is measured against 4.5:1.

### Harness stubs on the face (`stubProbePlugin.ts`)

- `createStubPlugin(type, caption, command, counters)`: plugin object `{ type, caption, command, create }`; `create` builds `createButtonFace({ caption, interactive: command !== null })`, appends `root` to the host, appends the `data-stub-value` span to `content`, attaches the `clicks` counter listener to `root` (so a tap on a display-only `<button-face>` still counts), returns `update` (value text as before) and `destroy` (removes the root).
- `createFailingStubPlugin(type, failure, counters)`: `caption: 'FAILING'`, `command: null`, non-interactive face; failures as before (`create`, first `update`, `destroy`).
- The harness `createRegistry()` call sites keep their captions (`STUB`, `OTHER`, `DISPLAY`, `FAILING`).

### Spec updates

- Display-only stubs are no longer `<button>`: `deck-action-harness.spec.ts` (`sends nothing and shows no warning for a display-only button`) and `story-4-acceptance.spec.ts` (AC 6) locate `slot.locator('button-face')` and tap/click it; `clicks` still becomes 1; no `/action` request, no warning. All `stub-probe`/`stub-other` selectors keep `locator('button')` (their face root is the native button).
- Banner expectations in `story-3-acceptance.spec.ts` (and any other spec asserting the banner text): the banner now holds the caption and the word - assert `STUB OFFLINE` (caption + word, via `toContainText`/`toHaveText` on the banner or the two children) instead of the exact `OFFLINE`; the slot's text no longer equals `OFFLINE` alone, it contains the caption and no value (`0.9` absent).
- `readBannerReport` measures the `OFFLINE` word (`deck-offline-banner > button-face-value`) for the large-text/contrast assertions (font-size >= 18.66 px, weight >= 700, single line, inside the slot, composited contrast >= 3:1) and adds a caption report: caption text equals the stub caption, caption inside the slot, composited contrast >= 4.5:1 (same helper, same slot opacity) at both viewports.

## Constraints

- `ButtonFace` and the stubs live under `View/Buttons/**` and `test/functional/fixtures/**` (both already in their tsconfig scopes).
- No plugin type, registry composition or server change in this task.
- No comments; names carry intent.

## Verification

- `npm run typecheck`, `npm test`, `npm run build`, `npm run build:harness` green; `npm run test:functional` green with the updated expectations (the harness stubs render a face for both roots; the offline banner shows caption + `OFFLINE`).
- Contrast at both viewports: `OFFLINE` word >= 3:1 (large bold) and caption >= 4.5:1 in the composited dimmed state.
- Mutation checks: dropping the blank-caption check in the registry fails its unit test; reverting the display-only stub to a `<button>` makes the updated display-only harness tests fail on `locator('button-face')`.
