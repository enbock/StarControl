# Task 43 — Shared state palette, operator mode display rules, plugin, styles and harness specs

## Dependencies

Task 41, Task 42

## Size

M

## Progress

- [ ] Not started

## Goal

Implement the operator mode button: the shared state palette tokens, the pure operator mode display rules, the `OperatorModePlugin` class registered once per catalog entry, its CSS (per-mode glyph mask, active bar, state colours) and a deterministic harness spec.

## Files to create / change

- `src/Application/Deck/View/Buttons/OperatorMode/operatorModeDisplay.ts` and `operatorModeDisplay.test.ts` (new)
- `src/Application/Deck/View/Buttons/OperatorMode/OperatorModePlugin.ts` (new)
- `src/Application/Deck/View/Buttons/createDeckButtonRegistry.ts` and `createDeckButtonRegistry.test.ts`
- `src/Application/Deck/View/deck.css`
- `test/functional/support/deckViewPage.ts` (operator constants)
- `test/functional/operator-mode-harness.spec.ts` (new)

## Implementation instructions

### `operatorModeDisplay.ts` (pure, view-tests glob)

- Exports: `export type OperatorModeDisplay = { readonly kind: 'active'; readonly word: 'ACTIVE' } | { readonly kind: 'inactive'; readonly word: 'INACTIVE' };` default `describeOperatorMode(mode: OperatorMode, operatorMode: OperatorMode | null | undefined): OperatorModeDisplay` (`operatorMode === mode` -> frozen active, otherwise - including `null`/`undefined` - frozen inactive); `operatorModeDisplayKey(display): string` (`active` / `inactive`); `operatorModeAccessibleName(caption: string, display: OperatorModeDisplay): string` -> `FLIGHT ACTIVE` / `FLIGHT INACTIVE`.
- Tests: active only when equal; inactive for other modes, `null` and `undefined`; keys; accessible names for all nine captions are not needed - one caption plus the single-space join; both displays frozen.

### `OperatorModePlugin.ts`

- Default class constructed with an `OperatorModeEntry` from the catalog (`constructor(private readonly entry: OperatorModeEntry)` style is fine): `type = entry.type`, `caption = entry.caption`, `title = entry.title`, `icon = entry.icon`, `command = entry.type`.
- `create(host)`: `face = createButtonFace({ caption, interactive: true })`; `face.root.setAttribute('data-button-type', entry.type)` once (drives the per-mode mask and the picker icon); append to the host the art `<operator-art>` with `aria-hidden="true"` children `<operator-art-glyph>` and `<operator-art-marker>` (created once); `let lastKey: string | undefined;`
- `update(state)`: `display = describeOperatorMode(entry.mode, state.game.actor?.operatorMode ?? null)`; `key = operatorModeDisplayKey(display)`; equal -> return; `lastKey = key`; `face.setState(display.kind)` (`active` | `inactive`); `face.root.setAttribute('aria-label', operatorModeAccessibleName(caption, display))`. No content writes on any transition (the art stays; colours, mask and the marker follow `data-state` in CSS).
- `destroy()`: `face.root.remove()`. No listeners, no timers, never `disabled`/`inert`; the root is never recreated.

### Registry

- `createDeckButtonRegistry()` registers the nine `new OperatorModePlugin(entry)` for `OPERATOR_MODE_ENTRIES` after `DecoupleTogglePlugin`.
- `createDeckButtonRegistry.test.ts`: pin the full registration order (12 types: `quantum-travel`, `gear-toggle`, `decouple-toggle`, then `operator-mode-flight`, `operator-mode-combat`, `operator-mode-turret`, `operator-mode-missile`, `operator-mode-scanning`, `operator-mode-mining`, `operator-mode-quantum-navigation`, `operator-mode-refuel`, `operator-mode-salvage`) via `plugins()`; per operator plugin `command === type`, `caption`, `title`, `icon` from the catalog.

### `deck.css`

- Shared palette in `:root` (rule of three): `--state-nominal-color: #00e6b0; --state-caution-color: #fac848; --state-caution-deep-color: #e88c28; --state-idle-color: #9fb0c2;` and alias the existing tokens (no computed colour changes): `--gear-retracted-color: var(--state-idle-color); --gear-deployed-color: var(--state-nominal-color); --gear-deploying-color: var(--state-caution-color); --gear-retracting-color: var(--state-caution-deep-color); --decouple-coupled-color: var(--state-nominal-color); --decouple-decoupled-color: var(--state-caution-color); --operator-active-color: var(--state-nominal-color); --operator-inactive-color: var(--state-idle-color);`.
- Operator state rules (state keys `active` / `inactive` on the face root):

```css
deck-button > button[data-state="active"] { --button-accent: var(--operator-active-color); --operator-mode-color: var(--operator-active-color); }
deck-button > button[data-state="inactive"] { --button-accent: var(--operator-inactive-color); --operator-mode-color: var(--operator-inactive-color); }
operator-art { position: absolute; inset: 0; display: grid; grid-template-rows: 1fr auto; justify-items: center; align-items: center; row-gap: clamp(2px, 0.6vmin, 6px); }
operator-art-glyph { display: block; block-size: 100%; max-inline-size: 100%; aspect-ratio: 1; background-color: var(--operator-mode-color); mask-position: center; mask-repeat: no-repeat; mask-size: contain; }
operator-art-marker { display: block; inline-size: 40%; block-size: clamp(0.25rem, 0.9vmin, 0.45rem); border-radius: 999px; background-color: var(--operator-mode-color); visibility: hidden; }
deck-button > button[data-state="active"] operator-art-marker { visibility: visible; }
```

- Per-mode mask rules: nine rules, **repeating the attribute selector on both sides of the selector list**, e.g.

```css
[data-button-type="operator-mode-flight"] operator-art-glyph,
[data-button-type="operator-mode-flight"] picker-icon { mask-image: url("/icons/icon_common_mode_scm_fly.svg"); }
```

  (all nine files from the catalog; the `picker-icon` half is used by Task 48's picker, the `operator-art-glyph` half by the tile).
- The `operator-art` box is absolute inside `button-face-content` (already `position: relative`) so the glyph and marker have a definite box (the Task 35 lesson); the reserved marker row keeps the glyph size constant across active/inactive.

### `support/deckViewPage.ts`

- Constants: `OPERATOR_MODE_TYPE_PREFIX = 'operator-mode-'`, `OPERATOR_ART_TAG = 'operator-art'`, `OPERATOR_ART_GLYPH_TAG = 'operator-art-glyph'`, `OPERATOR_ART_MARKER_TAG = 'operator-art-marker'`, `BUTTON_TYPE_ATTRIBUTE = 'data-button-type'`; a helper `operatorModeTypeOf(mode)` if it keeps the spec readable.

### `operator-mode-harness.spec.ts`

Own `pageErrors` auto fixture, `test.use({ launchOptions: { args: BROWSER_ARGS } })`; a `VIEWPORTS` loop for the geometry test.

1. **States**: slot 0 `operator-mode-flight`; snapshot `operatorMode: 'flight'` -> `data-state="active"`, `aria-label` `FLIGHT ACTIVE`, computed `--button-accent` `#00e6b0` (trimmed), glyph `backgroundColor` `rgb(0, 230, 176)`, marker `visibility: visible`; snapshot `operatorMode: 'combat'` and `operatorMode: null` -> `data-state="inactive"`, `FLIGHT INACTIVE`, accent `#9fb0c2`, glyph `rgb(159, 176, 194)`, marker `visibility: hidden`; the button is never `disabled`/`inert` and has no `aria-pressed`.
2. **Nine tiles** (snapshot with slots 0..8 = the nine operator types): each tile has `data-button-type` = its type, caption from the catalog, `getComputedStyle(glyph).maskImage` pathname ending `/icons/<catalog icon>`; the nine captions and mask paths are pairwise distinct; after rendering, `servedIcons` contains all nine icon files (the harness icon route serves them from `dist/site/icons/`).
3. **Fit and geometry at both viewports**: for the nine tiles (at least `operator-mode-quantum-navigation`) the caption is one line inside the face, the glyph is a non-zero square inside the content box, the marker lies inside the slot, and the content has no scroll overflow; the active and inactive states keep the same glyph box (no layout shift).
4. **DOM skip**: after `operatorMode: 'flight'`, observers on the slot (`data-state` barrier), the face root (`attributes`) and the content (`childList`/`characterData`/`subtree`); identical snapshot -> zero records on root and content; `operatorMode: 'combat'` -> records on the root only (`data-state`, `aria-label`), zero content records.
5. **Tap accepted**: mock `/action` 200 accepted; click the flight tile -> one `POST` with body `{"command":"operator-mode-flight"}`; no warning after the settle; the face stays `active` until a `combat` snapshot moves the highlight (flight inactive, combat active when both are assigned in slots 0 and 1).
6. **Tap refused**: refused answer -> warning appears (~1.5 s) and clears, state unchanged.
7. **Keyboard and focus**: `Tab` focuses the first operator button; `Enter` and `Space` each send one request; the same DOM node stays focused across active -> inactive -> active.
8. **Cold start and offline**: a fresh slot whose first snapshot has `operatorMode: null` shows `inactive`; an offline snapshot shows the banner `<CAPTION> OFFLINE` with no button; back online renders a fresh button in the right state.

## Constraints

- `ButtonFace.ts`, `DeckSlotView.ts`, `ButtonPluginRegistry.ts`, the three existing button plugins and the harness stub plugins are not modified (Task 42 already added `title`/`icon`).
- No page, edit-mode, picker or server change; no new dependency.
- No comments; names carry intent.

## Verification

- `npm run typecheck`, `npm test` (display, catalog, registry tests), `npm run build` (`dist/site/deck.js` carries `operator-mode-` types, `deck.css` carries `--state-nominal-color` and the nine mask rules; `dist/site/icons/` holds the eleven icons), `npm run build:harness` green.
- `npm run test:functional` green: the new `operator-mode-harness.spec.ts` plus all earlier suites (GEAR/DECOUPLE computed colours unchanged after the palette aliasing; 8429-8436 assign no operator slots).
- Mutation checks: removing the `deck-button > button[data-state="active"]` rule fails the state colour assertions; keeping the marker `visibility: visible` always fails the inactive marker assertion; swapping two mask files fails the nine-tile mask assertions; dropping the state-key skip fails the DOM-skip test.
