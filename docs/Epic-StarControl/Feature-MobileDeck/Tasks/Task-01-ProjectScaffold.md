# Task 1 — Project scaffold, toolchain and deck layout

## Dependencies

none

## Size

S

## Progress

- [x] Done (2026-12-29; review fixes applied 2026-12-29)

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

## Implementation Notes

Implemented as designed; no design changes.

- Created `package.json` (name `starcontrol`, `"type": "module"`, `"private": true`, `"engines": { "node": ">=24" }`, the three scripts as specified, devDependencies `typescript` and `@types/node`), `tsconfig.base.json`, `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `.gitignore`, `src/Core/Deck/DeckLayout.ts` (default-exported class, static `columns = 5`, `rows = 3`, `slotCount = columns * rows`, `isSlotIndex` via `Number.isInteger` and range) and `src/Core/Deck/DeckLayout.test.ts` (three `node:test` tests covering the constants and the `isSlotIndex` cases 0, 14, −1, 15, 1.5, `NaN`).
- `npm install` resolved `typescript@5.9.3` and `@types/node@24.19.5` and wrote `package-lock.json` (not listed under Files to create; produced by npm). The TypeScript version was superseded by the review fix below (now `typescript@7.1.2`).
- The `node -e "require('node:fs')..."` clean step in `build:server` runs as CommonJS under Node 24 even with `"type": "module"`.

Verification evidence:

- `npm install` → `added 3 packages`, exit 0.
- `npm run typecheck` → all three configs pass, exit 0.
- Core purity gate: temporary `src/Core/Deck/PurityProbe.ts` using `document` and `process` → `tsc -p tsconfig.core.json` fails with TS2584 `Cannot find name 'document'` and TS2591 `Cannot find name 'process'` (exit 2); same file importing `node:fs` → TS2307 `Cannot find module 'node:fs'` (exit 2); after removing the probe → exit 0.
- Scope probes: temporary DOM-using files at `src/Application/Deck/View/ViewProbe.ts`, `src/Infrastructure/Deck/BrowserStateConnection/BrowserProbe.ts` and `src/CompositionRoot/BrowserMain.ts` pass `npm run typecheck` (exit 0); a temporary DOM-using `src/Application/Deck/ServerProbe.ts` fails `tsc -p tsconfig.json --noEmit` with TS2584 (exit 2); probes removed → exit 0.
- `npm test` → `build/Core/Deck/DeckLayout.js` and `DeckLayout.test.js` emitted; 3 tests, 3 pass, 0 fail (exit 0).
- Deleted-test check: temporary `src/Core/Deck/TempProbe.test.ts` gave 4 passing tests; after deleting it and re-running, 3 tests ran, `build/Core/Deck/TempProbe.test.js` is absent from `build/`.

### Review fix (2026-12-29)

Finding 1 (Major) — TypeScript was pinned at `^5.9.0` (resolved `5.9.3`), a superseded major that blocks `ts-loader` (needs `typescript >= 7.1.2`):

- `package.json`: `"typescript": "^7.1.2"` (`@types/node` stays `^24.0.0`). `npm install` regenerated `package-lock.json`; `npm ls --depth=0` reports `typescript@7.1.2`, `@types/node@24.19.5`; `npx tsc --version` reports `Version 7.1.2`.
- No tsconfig change was needed: every option in the trio is accepted and behaves the same under 7.1.2 (typecheck silent, no deprecation output).
- `npm run typecheck` → exit 0, all three configs.
- Core purity gate: `src/Core/Deck/PurityProbe.ts` using `document` and `process` → `tsc -p tsconfig.core.json` exit 2 (TS2584, TS2591); `import fs from 'node:fs'` → exit 2 (TS2591 `Cannot find name 'node:fs'` under 7.1.2, was TS2307 under 5.9.3); importing `../../Application/OutsideProbe.js` → exit 2 (TS2307); probes removed → exit 0.
- Scope probes: DOM-using files at `src/Application/Deck/View/ViewProbe.ts`, `src/Infrastructure/Deck/BrowserStateConnection/BrowserProbe.ts` and `src/CompositionRoot/BrowserMain.ts` → `npm run typecheck` exit 0; DOM-using `src/Application/Deck/ServerProbe.ts` → `tsc -p tsconfig.json --noEmit` exit 2 (TS2584); probes removed → exit 0.
- `npm test` → 3 tests, 3 pass, exit 0. Deleted-test check: temporary `TempProbe.test.ts` → 4 pass; after deletion → 3 pass, `build/Core/Deck/TempProbe.test.js` absent.
- `npm install --save-dev ts-loader --dry-run` → exit 0, resolves `ts-loader@10.0.1` (the `ERESOLVE` peer conflict on `5.9.3` is gone; dry run, nothing installed or written).

Finding 2 (Nit) — `src/Core/Deck/DeckLayout.test.ts` now asserts the accepted indices with `assert.ok(...)` and the rejected ones with `assert.ok(!...)`; the constants test keeps `assert.equal`.

## Review

- Verdict: approved
- Commit: released
- History: first review 2026-12-29 returned `changes required` (1 Major, 1 Nit); both findings were fixed and are verified in the re-review at the end of this section. The first review is kept below for traceability.

### First review (2026-12-29)

- Scope reviewed: baseline `b08ef24` → working tree. New files `package.json`, `package-lock.json`, `tsconfig.base.json`, `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `.gitignore`, `src/Core/Deck/DeckLayout.ts`, `src/Core/Deck/DeckLayout.test.ts`; modified `docs/Epic-StarControl/Feature-MobileDeck/Tasks/Task-01-ProjectScaffold.md` (Progress, Implementation Notes), `docs/Epic-StarControl/Feature-MobileDeck/Feature-MobileDeck.md` (Task 1 checkbox, Toolchain bullet), `.agent/MEMORY.md` (Current state, Verified facts — Toolchain); Task 5 amendment made by the delegated technical-architect (see Risks).
- Verification (all run on the repo working tree, Node v24.15.0, npm 11.17.0, temporary probe files removed afterwards):
  - `npm run typecheck` → exit 0, all three configs.
  - `npm test` → exit 0, 3 tests, 3 pass.
  - `npm audit --json` → 0 vulnerabilities; `npm ls --depth=0` → `typescript@5.9.3`, `@types/node@24.19.5`.
  - Core purity gate: `src/Core/Deck/PurityProbe.ts` using `document` and `process` → `tsc -p tsconfig.core.json` exit 2 (TS2584, TS2591); Core file importing `../../Application/Deck/Outside.js` → exit 2 (TS2307).
  - Scope probes: DOM-using files at `src/Application/Deck/View/ViewProbe.ts` and `src/CompositionRoot/BrowserMain.ts` → `npm run typecheck` exit 0; DOM-using `src/Application/Deck/ServerProbe.ts` → `tsc -p tsconfig.json --noEmit` exit 2 (TS2584).
  - Deleted-test check: temporary `TempProbe.test.ts` → 4 tests pass; after deletion `npm test` → 3 tests, `build/Core/Deck/TempProbe.test.js` absent. Stale file placed in `build/` is removed by `build:server`.
  - TypeScript 7 probe (temp copy of the repo, `typescript@7.1.2`): `npm run typecheck`, `npm run build:server`, `npm test` (3/3) pass; Core purity gate rejects `document`/`process` (TS2584/TS2591, exit 2); server scope rejects DOM (TS2584, exit 2).
  - Peer probe (temp copy of `package.json` + `package-lock.json`): `npm install ts-loader --save-dev --dry-run` → exit 1, `ERESOLVE`, `peer typescript@>=7.1.2 || >=7.2.0-0 from ts-loader@10.0.1`, `Found: typescript@5.9.3`.

### Architecture
- Compliant. The only production file is `src/Core/Deck/DeckLayout.ts`: pure TypeScript, no imports, no DOM or Node types, placed in `Core/Deck` as the Feature's component table names it, default export, static members, grid size defined only there. No interface, no UseCase contract, no Task class and no composition root exists yet, so the dependency rules are not yet exercised in code; `tsconfig.core.json` enforces the inward direction for Core (verified above) and `tsconfig.json` keeps DOM out of server scope (verified above). `tsconfig.browser.json` includes `src/Core/**/*.ts` and excludes tests, matching the Feature's layering. Clean code: no comments, meaningful names, single-purpose members, `Number.isInteger` plus range instead of magic literals in the implementation; tests colocated with the source they test. No security, performance or test-quality finding.
- Process note: the design flaw around `tsconfig.browser.json` `noEmit: true` versus Task 5's ts-loader rule was delegated to the `technical-architect`; outcome in Risks.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Major | Toolchain / stack conformance | `package.json` line 16 (`"typescript": "^5.9.0"`), `package-lock.json` (`typescript@5.9.3`) | Pins a superseded TypeScript major while the stack rule requires "TypeScript (latest stable)": `npm view typescript dist-tags` reports `latest: 7.1.2` (published 2026-12-17), and `5.9.3` is the last 5.x release. The pin also blocks the next toolchain step: Task 5's instructed `npm install -D ts-loader` resolves `ts-loader@10.0.1`, whose peer `typescript >= 7.1.2` rejects the locked `5.9.3` (reproduced in a temp copy: `npm error code ERESOLVE`, exit 1). No reason for the 5.x pin is recorded in the Implementation Notes. Verified feasible: a temp copy with `typescript@7.1.2` passes `npm run typecheck`, `npm run build:server` and `npm test` (3/3), and both scope gates still reject their probes for `document`/`process`; no tsconfig change is needed. | Set `"typescript": "^7.1.2"`, run `npm install` to regenerate `package-lock.json`, re-run the Verification list (typecheck, Core purity probe, scope probes, `npm test`, deleted-test check), and record the resolved versions in the Implementation Notes and `.agent/MEMORY.md`. `@types/node@^24` matching the Node 24 runtime is correct and stays. |
| 2 | Nit | Tests | `src/Core/Deck/DeckLayout.test.ts` lines 12–13, 17–20 | Boolean results are asserted with `assert.equal(DeckLayout.isSlotIndex(…), true/false)`; a boolean assertion expresses the intent more directly and gives a clearer failure message. | Use `assert.ok(DeckLayout.isSlotIndex(…))` for the accepted indices and `assert.ok(!DeckLayout.isSlotIndex(…))` for the rejected ones, or keep as is; behaviour and coverage are already correct. |

### Risks
- Design flaw found and delegated: `tsconfig.browser.json` sets `noEmit: true` (needed so `npm run typecheck` does not emit JS into `src/`), while Task 5's webpack rule ran `ts-loader` with only `configFile: 'tsconfig.browser.json'`. Evidence: ts-loader 9.5.4 `dist/compilerSetup.js` copies the parsed options without touching `noEmit` and `dist/instances.js` collects output only through `program.emit`'s write callback; a probe against the repo's TypeScript gives 0 write calls with `noEmit: true` and 1 with `noEmit: false`; ts-loader 10.0.1 behaves the same and still throws `TypeScript emitted no output`. Delegated to the `technical-architect` (session `ses_d3d5d962fffewP3F8naChdDNks`); outcome: `Task-05-DeckPageShell.md` line 39 now carries `options: { configFile: 'tsconfig.browser.json', compilerOptions: { noEmit: false } }` with three sub-bullets explaining why, and the Feature's Toolchain bullet states the same; verified that ts-loader 10.0.1 merges loader `compilerOptions` over the config file (`dist/projectConfig.js` line 55), so the fix holds for both ts-loader majors. Nothing in Task 1 changes.
- Playwright TypeScript files planned in Task 5 (`playwright.config.ts`, `test/functional/*.spec.ts`) lie outside the `include` of all three tsconfigs, so `npm run typecheck` will not check them — likelihood certain, impact low (spec type errors only surface in the editor). Reduce it in Task 5 by deciding whether to add a tsconfig for them or accept Playwright-only compilation.
- Types in `.agent/MEMORY.md` "Verified facts — Toolchain" state `npm install` pulls `typescript@5.9.3` as a fact; it is a consequence of the 5.x pin and must be corrected together with finding 1, so later tasks do not pin against it.

### Recommended actions
1. Apply finding 1: bump `typescript` to `^7.1.2` in `package.json`, regenerate `package-lock.json`, run `npm run typecheck` and `npm test`, repeat the Core purity and scope probes, and record the results in the Implementation Notes and `.agent/MEMORY.md`.
2. Bring the Task document and `.agent/MEMORY.md` toolchain facts in line with the resolved versions.
3. Optional (Nit): switch the boolean assertions in `DeckLayout.test.ts` to `assert.ok`.
4. No change is needed to the tsconfig trio, `.gitignore`, `DeckLayout.ts`, the npm scripts or the Task 5 amendment.

### Open questions
- None. The remaining work is a version pin inside Task 1's own scope; no product or design decision is pending.

### Re-review (2026-12-29)

- Verdict: approved
- Commit: released
- Scope reviewed: baseline `b08ef24` → working tree after the fix. Changed since the first review: `package.json` line 16 (`"typescript": "^7.1.2"`), regenerated `package-lock.json` (`typescript@7.1.2`, `devDependencies` `@types/node: ^24.0.0`, `typescript: ^7.1.2`), `src/Core/Deck/DeckLayout.test.ts` (`assert.ok` / `assert.ok(!…)`), `Task-01-ProjectScaffold.md` (Progress, Implementation Notes, review-fix notes), `.agent/MEMORY.md` (toolchain verified facts). `tsconfig.base.json`, `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `.gitignore`, `src/Core/Deck/DeckLayout.ts` and the Task 5 / Feature amendments are unchanged from the first review (re-read, identical).
- Verification (re-run on the repo working tree, Node v24.15.0, npm 11.17.0, temporary probe files removed afterwards):
  - `npm ls --depth=0` → `typescript@7.1.2`, `@types/node@24.19.5`; `npx tsc --version` → `Version 7.1.2`.
  - `npm run typecheck` → exit 0, all three configs, no deprecation output.
  - `npm test` → exit 0, 3 tests, 3 pass.
  - Core purity gate: `src/Core/Deck/PurityProbe.ts` with `document` and `process` → `tsc -p tsconfig.core.json` exit 2 (TS2584, TS2591); `import fs from 'node:fs'` → exit 2 (TS2591); importing `../../Application/Deck/Outside.js` → exit 2 (TS2307).
  - Scope probes: DOM-using `src/Application/Deck/View/ViewProbe.ts` and `src/CompositionRoot/BrowserMain.ts` → `npm run typecheck` exit 0; DOM-using `src/Application/Deck/ServerProbe.ts` → `tsc -p tsconfig.json --noEmit` exit 2 (TS2584).
  - Deleted-test check: temporary `TempProbe.test.ts` → 4 tests pass; after deletion → 3 tests, `build/Core/Deck/TempProbe.test.js` absent.
  - Peer check: `npm install --save-dev ts-loader --dry-run --ignore-scripts` → exit 0, resolves `ts-loader 10.0.1`, no `ERESOLVE`. Nothing written: `package.json` unchanged, no `ts-loader` in `node_modules` or `package-lock.json`.
  - `npm audit --json` → 0 vulnerabilities (info/low/moderate/high/critical all 0).

### Architecture (re-review)
- Compliant, unchanged: the only production file is `src/Core/Deck/DeckLayout.ts` (pure TypeScript, no imports, no DOM/Node types, default export, grid size defined only there), the purity gates reject their probes on 7.1.2, and the toolchain brings no runtime dependency. Clean code: no comments, intent-carrying names, single-purpose members, `assert.ok` assertions in the colocated `node:test` file; tests are F.I.R.S.T. and self-validating. No interface, UseCase contract, Task class or composition root exists yet, so nothing else applies.

### Findings (re-review)
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| — | — | — | — | No findings. Both first-review findings are resolved: (1) `package.json` now pins `^7.1.2`, the lockfile resolves `typescript@7.1.2`, and the `ts-loader` peer conflict is gone; (2) `src/Core/Deck/DeckLayout.test.ts` now uses `assert.ok` / `assert.ok(!…)` while the constants test keeps `assert.equal`. | — |

### Risks (re-review)
- No new risk from the fix. The first review's remaining risk stays as recorded for Task 5: Playwright TypeScript files planned there (`playwright.config.ts`, `test/functional/*.spec.ts`) lie outside every tsconfig `include`, so `npm run typecheck` will not check them; decide this when implementing Task 5.
- Types in `.agent/MEMORY.md` were corrected and now carry the guard note ("do not pin 5.x again"); no stale toolchain fact remains.
- Document consistency: the first-review statement "typescript@5.9.3 is what `npm install` pulls" survives only in the Implementation Notes with the note that the review fix superseded it; Task 1 is checked in the Feature's Task Breakdown and marked done in the Task document.

### Recommended actions (re-review)
- None required. Commit may proceed.
- Optional follow-up for Task 5 (not blocking): give the Playwright spec/config files a tsconfig or accept that only Playwright compiles them.

### Open questions (re-review)
- None.
