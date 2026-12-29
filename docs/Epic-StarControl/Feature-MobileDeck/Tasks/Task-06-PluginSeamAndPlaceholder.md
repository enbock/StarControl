# Task 6 — Button plugin seam and slot placeholder

## Dependencies

Task 5

## Size

S

## Progress

- [x] Done (2026-12-29)

## Goal

Deliver the button plugin contract, the registry and the pure slot content resolution as the seam every button story builds on, and verify the empty slot placeholder behaviour (dimmed, inert).

## Files to create / change

- `src/Application/Deck/View/Buttons/ButtonPlugin.ts`
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts` and `ButtonPluginRegistry.test.ts`
- `src/Application/Deck/View/Buttons/SlotContent.ts` and `SlotContent.test.ts`
- `tsconfig.view-tests.json` (new fourth tsconfig: DOM + Node types for the Node-tested view seam)
- `package.json` scripts (`typecheck` extended, new `build:view`, `test` chained)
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
- The file references the DOM type `HTMLElement` in type position only and stays free of runtime code; the Node tests import it as a type only (`import type ButtonPlugin`), which erases it from the emitted test JS.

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

### Toolchain: `tsconfig.view-tests.json` (design amendment 2026-12-29)

Why: `ButtonPlugin.ts` names `HTMLElement` in type position, so every program that compiles `ButtonPluginRegistry.ts` or `SlotContent.ts` needs the DOM lib. The server `tsconfig.json` has no DOM lib and excludes `src/Application/Deck/View/**`; `tsconfig.browser.json` is `noEmit` with `types: []` and excludes `src/**/*.test.ts`; `tsconfig.core.json` is Core only. Without a fourth config the two colocated `node:test` files are compiled by nothing and `npm test` silently omits them.

New `tsconfig.view-tests.json` in the repository root:

```json
{
  "extends": "./tsconfig.base.json",
  "compilerOptions": {
    "rootDir": "src",
    "outDir": "build",
    "lib": ["ES2024", "DOM", "DOM.Iterable"],
    "types": ["node"]
  },
  "include": ["src/Application/Deck/View/Buttons/**/*.ts"]
}
```

- No `noEmit` in the file: the `typecheck` script passes `--noEmit` (as it does for `tsconfig.json`), and `build:view` runs the config without it to emit the seam and its tests into `build/`.
- `include` is exactly the Node-tested view directory. Do not widen it to `src/Application/Deck/View/**/*.ts` until Node tests exist elsewhere under `View`: the narrower scope keeps the DOM/`@types/node` global overlap (for example the `setTimeout` return type) away from code that only runs in the browser.
- The three existing configs stay unchanged. Do not add DOM to `tsconfig.json` (that is the server no-DOM gate) and do not change the `ButtonPlugin` contract.

`package.json` scripts:

```json
"typecheck": "tsc -p tsconfig.json --noEmit && tsc -p tsconfig.core.json && tsc -p tsconfig.browser.json && tsc -p tsconfig.view-tests.json --noEmit",
"build:server": "<unchanged>",
"build:view": "tsc -p tsconfig.view-tests.json",
"test": "npm run build:server && npm run build:view && node --test \"build/**/*.test.js\"",
```

- `test` stays strictly sequential: `build:server` cleans `build/` and emits the server program, then `build:view` emits `build/Application/Deck/View/Buttons/*.test.js`, then `node --test "build/**/*.test.js"` runs all tests including the two new ones. Because the clean runs first, a deleted view test cannot linger in `build/`.
- `build:view` also re-emits the three transitively loaded `Core/Deck` files (`ButtonTypeId.js`, `DeckLayout.js`, `DeckState.js`) into `build/`. With the current compiler options that output is byte-identical to the server build (verified on TypeScript 7.1.2). If declarations, source maps or `--incremental` are ever enabled, give this config its own `outDir` instead of sharing `build/`.
- `build` (`build:server && build:site`) is unchanged; the functional run does not need the emitted seam.

### Tests (Node)

Both tests compile and run through `tsconfig.view-tests.json`: `npm test` emits and runs them, `npm run typecheck` checks them with `--noEmit`.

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

- Buttons files live in the view layer, so Core stays free of DOM types. `ButtonPlugin.ts` keeps `create(host: HTMLElement)`; the DOM-typed seam is compiled with DOM + Node types only by `tsconfig.view-tests.json`, never by the server `tsconfig.json`.
- Default export per file; the registry and resolver are pure functions over their inputs.
- No change to `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.base.json` or `webpack.config.js`. `package.json` changes only the `typecheck` and `test` scripts and adds `build:view`.

## Verification

- `npm run typecheck` green for all four configs (server, Core gate, browser, view tests with `--noEmit`).
- `npm test` green: 65 tests (the 59 existing ones plus 3 registry and 3 resolver tests); `build/Application/Deck/View/Buttons/ButtonPluginRegistry.test.js` and `SlotContent.test.js` exist after the run.
- A temporary type error in `ButtonPluginRegistry.ts` makes `tsc -p tsconfig.view-tests.json --noEmit` fail (proves the seam is really compiled; revert the probe).
- Scope gates unchanged: `tsc -p tsconfig.core.json` green, and `tsc -p tsconfig.json` still rejects DOM use outside the excluded view paths.
- `npm run test:functional` green: the placeholder spec passes alongside the layout spec.

## Implementation Notes

Implemented as amended (toolchain amendment 2026-12-29, design release recorded in `.agent/MEMORY.md`). The original file list left the colocated Node tests uncompiled (`tsconfig.json` excludes `src/Application/Deck/View/**` and has no DOM lib for `HTMLElement`; `tsconfig.browser.json` is `noEmit`, `types: []`, excludes tests); the technical-architect resolved it as option B, a fourth tsconfig, and updated this Task document and the Feature document's Toolchain decision and layer paragraph. No deviation beyond that amendment.

- `src/Application/Deck/View/Buttons/ButtonPlugin.ts`: `export interface ButtonPluginInstance` (`update(state: DeckState)`, `destroy()`), `export default interface ButtonPlugin` (`readonly type: ButtonTypeId`, `create(host: HTMLElement): ButtonPluginInstance`); type-only imports of `ButtonTypeId` and `DeckState`; no runtime code (emits `export {}`).
- `src/Application/Deck/View/Buttons/ButtonPluginRegistry.ts`: `private readonly plugins = new Map<ButtonTypeId, ButtonPlugin>()`; `register` throws `Error` naming the type (``Button plugin type "<type>" is already registered.``) before setting, so the first plugin stays; `find` returns the plugin or `undefined`. No DOM access.
- `src/Application/Deck/View/Buttons/SlotContent.ts`: named `SlotContent` union; default `resolveSlotContent(assignment, registry)` returns `{ kind: 'placeholder' }` for `null` and for a type without a registered plugin, `{ kind: 'button', plugin }` for a registered type.
- Tests: `ButtonPluginRegistry.test.ts` (register/find same instance; unknown type `undefined` on a populated and on an empty registry; duplicate type throws naming `gear` and keeps the first plugin) and `SlotContent.test.ts` (`null` -> placeholder even with a populated registry; unknown type -> placeholder on a populated and an empty registry; registered type -> `{ kind: 'button', plugin }`). Fake plugin: object with `type` and `create()` returning `{ update() {}, destroy() {} }`, so no DOM type is named in the tests; `import type ButtonPlugin` is erased from the emitted JS.
- `tsconfig.view-tests.json` (new, root): `extends ./tsconfig.base.json`, `rootDir: "src"`, `outDir: "build"`, `lib: ["ES2024", "DOM", "DOM.Iterable"]`, `types: ["node"]`, `include: ["src/Application/Deck/View/Buttons/**/*.ts"]`, no `noEmit`. `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.base.json` and `webpack.config.js` untouched.
- `package.json` scripts: `typecheck` adds `tsc -p tsconfig.view-tests.json --noEmit` as fourth step; new `build:view` (`tsc -p tsconfig.view-tests.json`); `test` = `npm run build:server && npm run build:view && node --test "build/**/*.test.js"`; `build:server`, `build`, `build:site` unchanged; no dependency change.
- `test/functional/deck-placeholder.spec.ts`: same shape as the layout spec (auto `pageErrors` fixture on console `error` + `pageerror`, the two viewports 2700 x 1224 and 1080 x 490 via `test.use`, `openDeck`). Three tests per viewport (6 total):
  - dimmed placeholder: all 15 slots `data-state="empty"`, computed `opacity` > 0 and < 1;
  - inert content: `childElementCount === 0`, no `button`, no `img`/`svg`, no `tabindex`, and `element.focus()` never makes a slot `document.activeElement`;
  - inert tap/click: `framesent` collector attached before `goto` (so a later Task 7 socket would also be covered), `request` and `framenavigated` collectors attached after load and before the interactions; all 15 slots tapped (`locator.tap()`) and clicked (`locator.click()`); then URL unchanged, navigations empty, requests empty, `framesent` frames empty, every slot `outerHTML` identical to the snapshot before, `document.activeElement` not inside any slot.
- `DeckSlotView` unchanged (placeholder only, not connected to the registry), as instructed.

Verification evidence (2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):

- `npm run typecheck` -> exit 0 (server, Core gate, browser, view tests with `--noEmit`).
- `npm test` -> exit 0; 65 tests, 65 pass, 0 fail; `build/Application/Deck/View/Buttons/{ButtonPlugin,ButtonPluginRegistry,ButtonPluginRegistry.test,SlotContent,SlotContent.test}.js` present; `node --test "build/Application/Deck/View/Buttons/*.test.js"` runs 6/6; emitted `ButtonPlugin.js` is `export {}`, `SlotContent.js`/`ButtonPluginRegistry.js` contain no DOM reference.
- `build:view` re-emitted `build/Core/Deck/{ButtonTypeId,DeckLayout,DeckState}.js` byte-identical to a fresh server build (`Get-FileHash` equal for all three).
- Probes (each reverted/removed): a temporary type error in `ButtonPluginRegistry.ts` fails `tsc -p tsconfig.view-tests.json --noEmit` (TS2322, exit 2), reverted exit 0; a temporary `document.title` reference in `src/Application/Deck/StateMessageCodec/DomProbe.ts` still fails `tsc -p tsconfig.json --noEmit` (TS2584, exit 2), so the server no-DOM gate is intact.
- `npm run test:functional` -> exit 0; 18 tests, 18 pass (12 layout + 6 placeholder, 3 per viewport), 3.4 s.
- Collectors negative probe (temporary spec, removed afterwards): a `fetch('/deck.css')` was collected by the `request` listener, a client WebSocket frame `probe` on `/state` was collected as `framesent`, and a temporary `tabindex="0"` `deck-slot` was reported focusable, so the inert-slot assertions are not vacuous; `test-results/` cleaned.
- `npx tsc --ignoreConfig --noEmit --strict --verbatimModuleSyntax --noUncheckedIndexedAccess --module nodenext --moduleResolution nodenext --target ES2024 --lib ES2024,DOM,DOM.Iterable --types node --skipLibCheck playwright.config.ts test/functional/deck-layout.spec.ts test/functional/deck-placeholder.spec.ts` -> exit 0 (functional files still outside `npm run typecheck`, Task 8 follow-up).
- `npm audit` not rerun: no dependency changed in this task.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: `package.json` (diff `46e870e` → working tree), new `tsconfig.view-tests.json`, new `src/Application/Deck/View/Buttons/{ButtonPlugin,ButtonPluginRegistry,ButtonPluginRegistry.test,SlotContent,SlotContent.test}.ts`, new `test/functional/deck-placeholder.spec.ts`; documentation diffs in this Task document, `Feature-MobileDeck.md` and `.agent/MEMORY.md`. `DeckSlotView.ts`, the other three tsconfigs, `tsconfig.base.json`, `webpack.config.js` and all other source files are unchanged.
- Verification (re-run by the reviewer, 2026-12-29, Node v24.15.0, TypeScript 7.1.2, Playwright 1.66.1):
  - `npm run typecheck` → exit 0 (server, Core gate, browser, view-tests `--noEmit`).
  - `npm test` → exit 0; 65 tests, 65 pass, 0 fail, including the 6 new ones (`register and find return the same plugin`, `find returns undefined for an unknown type`, `registering the same type twice throws naming the type and keeps the first plugin`, `a null assignment resolves to a placeholder`, `an unknown type resolves to a placeholder`, `a registered type resolves to a button with that plugin`); `build/Application/Deck/View/Buttons/{ButtonPlugin,ButtonPluginRegistry,ButtonPluginRegistry.test,SlotContent,SlotContent.test}.js` present after the run; emitted `ButtonPlugin.js` is `export {}` and `ButtonPluginRegistry.js`/`SlotContent.js` contain no DOM reference and no runtime import of `ButtonPlugin`.
  - `tsc -p tsconfig.view-tests.json --noEmit --listFiles` → the program is exactly the five `View/Buttons` files plus `Core/Deck/{ButtonTypeId,DeckLayout,DeckState}.ts`; the seam is really compiled (covers the developer's reverted type-error probe).
  - `npm run build` (via `test:functional`) → exit 0 (`build:server` + `build:site`).
  - `npm run test:functional` → exit 0; 18 tests, 18 pass (12 layout + 6 placeholder, 3 per viewport, 3.4 s).
  - `tsc -p tsconfig.json --outDir <temp>` and hash comparison: `build/Core/Deck/{ButtonTypeId,DeckLayout,DeckState}.js` re-emitted by `build:view` are byte-identical to a fresh server build.
  - Ad-hoc `npx tsc --ignoreConfig --noEmit --strict --verbatimModuleSyntax --noUncheckedIndexedAccess --module nodenext --moduleResolution nodenext --target ES2024 --lib ES2024,DOM,DOM.Iterable --types node --skipLibCheck playwright.config.ts test/functional/deck-layout.spec.ts test/functional/deck-placeholder.spec.ts` → exit 0 (functional scope still outside `npm run typecheck`, existing Task 8 follow-up).
  - `git status` clean of probe artifacts (`dom`/`DomProbe`/temp specs none; only the intended untracked files and the expected modified docs/package.json).

### Architecture

- Compliant. `ButtonPlugin`, `ButtonPluginInstance`, `ButtonPluginRegistry` and `resolveSlotContent` sit in `Application/Deck/View/Buttons/`, import only `Core/Deck` types (`ButtonTypeId`, `DeckState`, `SlotAssignment`, all `import type`) and no Infrastructure, Application-controller, Node or `ws` symbol. Dependency direction points inwards; Core stays DOM-free and unchanged (`src/Core` untouched, `tsconfig.core.json` green). No UseCase, no Task class and no composition-root code in this task, so the Request/Response and Task-ownership rules are not touched.
- The plugin contract is an interface in `Application` (not `Core`), a deviation from the generic "interfaces live in Core" rule that is explicitly decided in the Feature document's Technical Design ("Views stay in `Application`" and the `Toolchain` decision under Key decisions) because Core must stay DOM-free and the contract names `HTMLElement`. It is a view-internal extension point, not a Core/Infrastructure port; accepted as documented design.
- Toolchain layering: the fourth config `tsconfig.view-tests.json` is scoped to `src/Application/Deck/View/Buttons/**/*.ts`, the server `tsconfig.json` still excludes `src/Application/Deck/View/**` and lacks DOM, `tsconfig.browser.json` still excludes `**/*.test.ts` and checks the seam under DOM with `types: []`. The three existing configs, `tsconfig.base.json` and `webpack.config.js` are untouched; `package.json` only extends `typecheck`, adds `build:view` and chains `test` (`build:server && build:view && node --test`), exactly as amended.
- Story 1 scope: `DeckSlotView` is unchanged and not connected to the registry; the placeholder-only behaviour matches the Task instructions and the Feature's "no plugin mount branch yet" decision.
- Clean code: no comments in the new files; names are intent-revealing; `register` fails fast before setting; `find` returns `undefined`; `resolveSlotContent` is a small pure function; every production file has a default export (`ButtonPlugin` default interface + named `ButtonPluginInstance`, `ButtonPluginRegistry` default class, `resolveSlotContent` default function + named `SlotContent` type); tests follow the existing colocated `node:test` style with no default export (consistent with the six pre-existing test files). No magic numbers or strings beyond the type id `'gear'`/`'decouple'` test fixtures.

### Findings

| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Clean code (DRY) / tests | `test/functional/deck-layout.spec.ts:4-53` vs `test/functional/deck-placeholder.spec.ts:4-40` | `Viewport`, `VIEWPORTS` (both viewports), `SLOT_COUNT`, the auto `pageErrors` fixture and `openDeck` are copied verbatim into the new spec; two authoritative copies of the Playwright viewport list and error fixture, with more specs planned in Task 8 | Extract the shared pieces into a helper module under `test/functional/` (e.g. `deckPage.ts`) and import it in both specs, before Task 8 adds a third copy |
| 2 | Minor | Documentation consistency | `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md:258` | Suggested Implementation Order still says Task 1 "fixes the tsconfig trio" while the amended design (line 131, 226) and the repository now have four configs | Hand to the technical-architect to update the wording to "the tsconfigs" / "the four tsconfigs" |
| 3 | Nit | Clean code (DRY) / tests | `src/Application/Deck/View/Buttons/ButtonPluginRegistry.test.ts:6-13`, `SlotContent.test.ts:7-14` | `fakePlugin` helper duplicated in the two colocated test files | Optional: share one small test helper once a second seam test needs it |
| 4 | Nit | Tests / assertion strength | `src/Application/Deck/View/Buttons/ButtonPluginRegistry.test.ts:34-37` | Duplicate-type test only asserts `message.includes('gear')`; the contract message `Button plugin type "gear" is already registered.` is not pinned | Assert the exact message or `error.message === 'Button plugin type "gear" is already registered.'` |
| 5 | Nit | Documentation | `README.md` | README still has no test section; the new `npm test` chain (now including `build:view`) and `npm run test:functional` are undocumented | Covered by the Task 5 follow-up; add the test section when that follow-up is done |

### Risks

- `tsconfig.view-tests.json` shares `outDir: build` with the server config and re-emits three `Core/Deck` files. Verified byte-identical today (hashes equal), but it will break silently (duplicate/conflicting output) if declaration files, source maps or `--incremental` are ever enabled for either config — likelihood low, impact moderate; reduce by keeping the recorded follow-up and giving the view config its own `outDir` when any of those options are added.
- `npm run build` / `npm run test:functional` cleans `build/` and re-emits only the server program, removing the emitted view tests from `build/`; the `framesent` assertion of the placeholder spec is therefore vacuous until the first WebSocket client exists in Task 7 (the developer's negative probe showed the collector works, but it cannot be re-probed today without a socket). Low risk; Task 7/8 will exercise it with the real socket.
- The five seam files are the only Node-tested files under `View` while the browser config typechecks the whole `Application` tree: a future `View` test added outside `Buttons/` would silently not run in `npm test` (the exact gap this task fixed). Low likelihood if the included scope stays documented in the Task and Feature docs; reduce by widening the config's `include` (and checking the DOM/`@types/node` global overlap) when the next `View` test is added.
- Playwright spec and config files are still outside every tsconfig `include`, so `npm run typecheck` does not protect them; the new spec typechecks clean under the ad-hoc command. Existing Task 8 follow-up.

### Recommended actions

1. Commit the task as released (no Blocker or Major findings).
2. Follow-up for Task 8: extract the shared Playwright fixture/viewport/`openDeck` helper (finding 1), add the functional-scope tsconfig to `typecheck` (existing follow-up), add the README test section (finding 5).
3. Follow-up for the technical-architect: correct "tsconfig trio" in `Feature-MobileDeck.md:258` (finding 2).
4. Optional polish: pin the duplicate-type error message (finding 4) and share `fakePlugin` when more seam tests appear (finding 3).

### Open questions

- None blocking. The developer's negative probes (temporary type error, temporary `document.title` file, temporary `fetch`/WebSocket/`tabindex` probe spec) were reverted before the review and could not be re-run without editing code; their claims about the seam being compiled and the server no-DOM gate were independently confirmed by `tsc -p tsconfig.view-tests.json --noEmit --listFiles`, by the emitted `build/` output and by the existing server/browser/Core configs being unchanged. The `framesent` collector could not be positively exercised because no socket exists before Task 7.

