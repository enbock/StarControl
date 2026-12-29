# Task 1 — Project scaffold, toolchain and deck layout

## Dependencies

none

## Size

S

## Progress

- [ ] Not started

## Goal

Stand up the TypeScript/Node 24/Webpack project skeleton with the three tsconfigs, the npm scripts that later tasks extend, and the first Core file `DeckLayout`.

## Files to create

- `package.json`
- `tsconfig.base.json`, `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`
- `.gitignore`
- `src/Core/Deck/DeckLayout.ts`
- `src/Core/Deck/DeckLayout.test.ts`

## Implementation instructions

### package.json

- `"type": "module"`, `"private": true`, `"engines": { "node": ">=24" }`.
- devDependencies for this task: `typescript`, `@types/node`. (Later tasks add `ws`, `@types/ws`, `webpack`, `webpack-cli`, `ts-loader`, `copy-webpack-plugin`, `@playwright/test`.)
- Scripts:
  - `"typecheck": "tsc -p tsconfig.json --noEmit && tsc -p tsconfig.core.json && tsc -p tsconfig.browser.json"`
  - `"build:server": "node -e \"require('node:fs').rmSync('build',{recursive:true,force:true})\" && tsc -p tsconfig.json"`
  - `"test": "npm run build:server && node --test \"build/**/*.test.js\""`

### tsconfig trio

- `tsconfig.base.json`: shared strict options — `target: "ES2024"`, `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `strict: true`, `verbatimModuleSyntax: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`, `noFallthroughCasesInSwitch: true`, `forceConsistentCasingInFileNames: true`, `skipLibCheck: true`. Every other tsconfig extends it.
- `tsconfig.json` (server scope): `rootDir: "src"`, `outDir: "build"`, `lib: ["ES2024"]`, `types: ["node"]`, `include: ["src"]`, `exclude` the browser-only paths `src/Application/Deck/View/**`, `src/Infrastructure/Deck/BrowserStateConnection/**`, `src/CompositionRoot/BrowserMain.ts` (they are created by later tasks). Server code must never need DOM types; the exclusion list is the place where a new browser-only file is registered.
- `tsconfig.core.json` (purity gate for Core): `include: ["src/Core/**/*.ts"]`, `exclude: ["src/**/*.test.ts"]`, `rootDir: "src/Core"`, `lib: ["ES2024"]`, `types: []`, `noEmit: true`. It must fail when a Core file uses a DOM or Node global or imports anything outside `src/Core`.
- `tsconfig.browser.json` (browser scope, used by `tsc` here and by `ts-loader` in Task 5): `lib: ["ES2024", "DOM", "DOM.Iterable"]`, `types: []`, `noEmit: true`, `include: ["src/Core/**/*.ts", "src/Application/**/*.ts", "src/Infrastructure/Deck/BrowserStateConnection/**/*.ts", "src/CompositionRoot/BrowserMain.ts"]`, `exclude: ["src/**/*.test.ts"]`.
- Relative imports always carry the `.js` suffix (NodeNext ESM emission; webpack resolves them through `extensionAlias` in Task 5).

### DeckLayout

`src/Core/Deck/DeckLayout.ts`, default export. A class with static members (no enum, no instance state):

- `static readonly columns = 5`, `static readonly rows = 3`, `static readonly slotCount = DeckLayout.columns * DeckLayout.rows` (15).
- `static isSlotIndex(index: number): boolean` — true only for integers `0 .. slotCount - 1`.

This is the only place the grid size is defined; the store, the router-side validation and the view read it from here.

### Tests

`DeckLayout.test.ts` with `node:test` and `node:assert/strict`: columns 5, rows 3, slotCount 15; `isSlotIndex` true for 0 and 14, false for -1, 15, 1.5 and `Number.NaN`.

### .gitignore

`node_modules/`, `build/`, `dist/`, `test-results/`, `playwright-report/`.

## Constraints

- Every file default-exports its main element; named exports are allowed for supporting declarations.
- No comments; names carry the intent.
- Tests are F.I.R.S.T. and colocated with the source file they test.

## Verification

- `npm install` succeeds.
- `npm run typecheck` passes all three configs. Add a temporary `document` or `process` use in a Core file and confirm `tsc -p tsconfig.core.json` rejects it, then remove it.
- `npm test` compiles to `build/` and runs `DeckLayout.test.js` green; a second run after deleting a test file does not run the deleted test.
