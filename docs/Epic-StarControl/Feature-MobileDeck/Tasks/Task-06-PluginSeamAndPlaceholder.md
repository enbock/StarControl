# Task 6 — Button plugin seam and slot placeholder

## Dependencies

Task 5

## Size

S

## Progress

- [ ] Not started

## Goal

Deliver the button plugin contract, the registry and the pure slot content resolution as the seam every button story builds on, and verify the empty slot placeholder behaviour (dimmed, inert).

## Files to create / change

- `src/Application/Deck/View/Buttons/ButtonPlugin.ts`
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts` and `ButtonPluginRegistry.test.ts`
- `src/Application/Deck/View/Buttons/SlotContent.ts` and `SlotContent.test.ts`
- `test/functional/deck-placeholder.spec.ts`

## Implementation instructions

### ButtonPlugin.ts (types only, erased at runtime)

```typescript
interface ButtonPluginInstance {
  update(state: DeckState): void;
  destroy(): void;
}
interface ButtonPlugin {
  readonly type: ButtonTypeId;
  create(host: HTMLElement): ButtonPluginInstance;
}
```

- Default export `ButtonPlugin`; named export `ButtonPluginInstance`.
- The plugin owns everything inside `host`: it creates the native `<button type="button">` (with its caption and accessible name) inside the host, renders caption and value in `update`, and removes content and listeners in `destroy`. A plugin reads values only from the `DeckState` passed to `update`; it keeps no value of its own.
- The file references the DOM type `HTMLElement` in type position only and stays free of runtime code; do not import it in any Node test as a value.

### ButtonPluginRegistry.ts

- Default export class `ButtonPluginRegistry`.
- `register(plugin: ButtonPlugin): void` — throws an `Error` naming the type when the type is already registered (fail fast).
- `find(type: ButtonTypeId): ButtonPlugin | undefined`.
- No DOM access, no state beyond the map; unit-testable in Node.

### SlotContent.ts

- Named type `SlotContent = { kind: 'placeholder' } | { kind: 'button'; plugin: ButtonPlugin }`.
- Default export `function resolveSlotContent(assignment: SlotAssignment, registry: ButtonPluginRegistry): SlotContent` — `null` gives `{ kind: 'placeholder' }`; a type id without a registered plugin gives `{ kind: 'placeholder' }`; a registered type gives `{ kind: 'button', plugin }`.

### Story 1 scope of the slot view

`DeckSlotView` keeps rendering only the placeholder (Task 5). It is deliberately **not** connected to `ButtonPluginRegistry` yet: no button type exists, so the mount/update/destroy path would never run. The story that adds the first real plugin connects `DeckSlotView` to the registry and to the resolver (resolve the slot's assignment, mount once, call `update(state)` with the mirrored snapshot, `destroy()` on a type change).

### Tests (Node)

- `ButtonPluginRegistry.test.ts`: register and find the same plugin; unknown type gives `undefined`; registering the same type twice throws and keeps the first plugin.
- `SlotContent.test.ts`: `null` gives `placeholder`; an unknown type gives `placeholder`; a registered type gives `{ kind: 'button', plugin }` with that plugin; a fake plugin object is enough (only its `type` is used here).

### deck-placeholder.spec.ts (Playwright)

Reuses the config of Task 5 (viewport 2700 x 1224 and 1080 x 490; console and page errors must stay empty).

- Every `deck-slot` has `data-state="empty"` and a computed `opacity` below 1 (dimmed placeholder).
- No `deck-slot` has element children, a `button` descendant, an `img`/`svg`, or is focusable.
- Tapping (`locator.tap()`) and clicking all 15 slots:
  - URL does not change and no navigation happens;
  - no network request is issued (`page.on('request')` collected from before the tap, expected empty);
  - each `deck-slot` outerHTML is unchanged;
  - `document.activeElement` does not move into a slot;
  - no console error and no page error;
  - no WebSocket frame is sent (assert `framesent` stays empty; the socket itself exists only from Task 7 on).

## Constraints

- Buttons files live in the view layer, so Core stays free of DOM types.
- Default export per file; the registry and resolver are pure functions over their inputs.

## Verification

- `npm run typecheck` green for all three configs.
- `npm test` green: registry and resolver tests pass.
- `npm run test:functional` green: the placeholder spec passes alongside the layout spec.
