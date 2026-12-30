# Task 44 — Layout document, file layout storage and layout service

## Dependencies

Task 40

## Size

M

## Progress

- [x] Done (2026-12-30)

## Goal

Give the slot assignment one validated document format (wire and file), a file-backed storage port with atomic writes and fail-fast reads, and a layout service that reconciles the saved layout with the `STARCONTROL_LAYOUT` seed and serialises saves.

## Files to create / change

- `src/Core/Deck/ButtonTypeId.ts` (`isButtonTypeId`)
- `src/Infrastructure/Config/ServerConfig.ts` (use the shared predicate; messages and tests unchanged)
- `src/Core/Deck/LayoutDocument.ts` and `LayoutDocument.test.ts` (new)
- `src/Core/Deck/LayoutStorage.ts` (new)
- `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts` and `FileLayoutStorage.test.ts` (new)
- `src/Application/Deck/LayoutService/LayoutService.ts` and `LayoutService.test.ts` (new)

## Implementation instructions

### Shared button type id rule (`Core/Deck/ButtonTypeId.ts`)

- Add `export function isButtonTypeId(value: unknown): value is ButtonTypeId` matching `/^[a-z0-9]+(-[a-z0-9]+)*$/` on a string; keep the existing type exports. `ServerConfig.ts` imports it and deletes its local pattern; the seed messages (`STARCONTROL_LAYOUT must list 15 slots, got <n>.`, `Slot <n> in STARCONTROL_LAYOUT must be a kebab-case button type id, got "<entry>".`, 1-based) stay identical, `ServerConfig.test.ts` stays green.

### Layout document (`Core/Deck/LayoutDocument.ts`)

- `encodeLayoutDocument(slots: readonly SlotAssignment[]): string`: rejects a length other than `DeckLayout.slotCount` (`A deck layout requires 15 slots, received <n>.`) and entries that are neither `null` nor `isButtonTypeId` (`Slot <n> in a deck layout must be null or a kebab-case button type id, got "<value>".`, 1-based), then returns compact JSON `{"slots":[...]}`.
- `parseLayoutDocument(text: string): readonly SlotAssignment[]`: JSON parse (error `Deck layout is not valid JSON.` with `cause`), object check (`Deck layout must be a JSON object.`), `slots` array check (`Deck layout field "slots" must be an array of 15 slots, received <n>.` - also for a missing `slots`), entry check with the same 1-based message; `""` and non-string entries are invalid; unknown kebab ids are valid (no allowlist). Returns a copy.
- Tests: round trip; every error message (invalid JSON, non-object, missing `slots`, wrong length, `""`, number, boolean, null array entry accepted); an unknown kebab id round-trips; encode rejects the same invalid shapes.

### Storage port (`Core/Deck/LayoutStorage.ts`)

- Default export interface `LayoutStorage { read(): Promise<readonly SlotAssignment[] | undefined>; write(slots: readonly SlotAssignment[]): Promise<void>; }` (`undefined` means no saved layout yet).

### `FileLayoutStorage` (`Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts`)

- `constructor(filePath: string)` resolves the path (`path.resolve`); stores it.
- `read()`: `readFile(filePath, 'utf8')`; an `ENOENT` error returns `undefined`; any other fs error rethrows; otherwise `parseLayoutDocument(text)`, wrapping a parse error as `new Error(\`Layout file "${filePath}" is invalid: ${message}\`, { cause })` (fail fast at startup - never fall back to the seed on a corrupt file).
- `write(slots)`: `mkdir(dirname(filePath), { recursive: true })` (a `.` dirname is fine), write `encodeLayoutDocument(slots) + '\n'` to `${filePath}.${process.pid}.${randomUUID()}.tmp` (same directory), `rename` it over `filePath`; on any failure remove the temp file best-effort and rethrow.
- Tests (temp directories per Node test, cleaned in `t.after`): missing file -> `undefined`; write then read round trip (also overwriting an existing file); the parent directory is created; no `.tmp` file remains after a successful write or after a failed rename (target replaced by a directory); invalid JSON and invalid shape throw with the path and the reason; a directory as the layout path throws; two sequential writes leave the last layout.

### `LayoutService` (`Application/Deck/LayoutService/LayoutService.ts`)

- Exports `type LayoutStartSource = 'saved' | 'seed' | 'unset';` default class `LayoutService` with `constructor(store: DeckStateStore, storage: LayoutStorage)`.
- `async start(seed: readonly SlotAssignment[] | undefined): Promise<LayoutStartSource>`: `saved = await storage.read()`; `saved !== undefined` -> `store.changeSlots(saved)` and `'saved'` (the seed is ignored); else `seed !== undefined` -> `store.changeSlots(seed)` and `'seed'`; else `'unset'`. Never writes.
- `save(slots: readonly SlotAssignment[]): Promise<void>`: serialised through a tail promise; `const run = this.queue.then(() => this.writeThenApply(slots)); this.queue = run.catch(() => undefined); return run;` so one failed save rejects only its own caller and never poisons the chain; `writeThenApply`: `await storage.write(slots); store.changeSlots(slots);` (the file first, the store second, so a failed write leaves the store unchanged).
- Tests (fake recording storage + real `DeckStateStore`): saved wins over seed and the storage is not written; seed applies without writing; unset changes nothing; `save` writes before the store changes (order recorded); a failed write rejects, leaves the store unchanged and the next save still succeeds; two concurrent saves apply in call order.

## Constraints

- Core modules import only Core; `FileLayoutStorage` uses only `node:fs/promises`, `node:path`, `node:crypto` and `LayoutDocument`; `LayoutService` uses the Core store and the storage port only.
- No HTTP endpoint, router, config variable or view change in this task (Tasks 45 and 46); no comments.

## Verification

- `npm run typecheck` (Core import gate + five configs) and `npm test` green with the new tests; `ServerConfig.test.ts` unchanged and green.
- Mutation checks: treating any read error like ENOENT fails the unreadable-file tests; swapping write/apply order fails the failed-write test; assigning the rejecting promise to the queue tail fails the "next save still succeeds" test; dropping the entry check in `parseLayoutDocument` fails the invalid-shape tests.

## Implementation Notes

Implemented 2026-12-30 on the working tree (not committed). No new dependency, no comment, no HTTP endpoint, router, config variable, view or browser change; `ServerConfig.test.ts` is untouched and green.

### Files

- `src/Core/Deck/ButtonTypeId.ts`: adds `isButtonTypeId(value): value is ButtonTypeId` (a string matching `/^[a-z0-9]+(-[a-z0-9]+)*$/`); the type default export is unchanged.
- `src/Infrastructure/Config/ServerConfig.ts`: imports `isButtonTypeId` from Core and deletes the local `BUTTON_TYPE_ID_PATTERN`; the seed messages (slot count, 1-based kebab-case slot) are unchanged and `ServerConfig.test.ts` (20 tests) stays green.
- `src/Core/Deck/LayoutDocument.ts` (new): `encodeLayoutDocument(slots)` checks `DeckLayout.slotCount` (`A deck layout requires 15 slots, received <n>.`) and every entry (`Slot <n> in a deck layout must be null or a kebab-case button type id, got "<value>".`, 1-based), then returns compact JSON `{"slots":[...]}`; `parseLayoutDocument(text)` parses JSON (`Deck layout is not valid JSON.` with the `SyntaxError` as `cause`), requires a JSON object (`Deck layout must be a JSON object.`), a `slots` array of 15 (`Deck layout field "slots" must be an array of 15 slots, received <n>.`) and valid entries with the same 1-based message; returns a frozen `SlotAssignment[]`; unknown kebab ids pass (no allowlist). Default export: `parseLayoutDocument`.
- `src/Core/Deck/LayoutDocument.test.ts` (new, 11 tests): compact encoding literal; round trip with nulls and unknown kebab ids; frozen new array per parse; missing/non-array `slots`; lengths 0/14/16; entry table (`""`, `Quantum-Travel`, `quantum_travel`, leading space, `42`, `true`, `{}`, `[]`) at slot 2 plus slot 1; invalid JSON with `SyntaxError` cause; non-object documents; encode count and invalid-entry cases.
- `src/Core/Deck/LayoutStorage.ts` (new): default `interface LayoutStorage { read(): Promise<readonly SlotAssignment[] | undefined>; write(slots: readonly SlotAssignment[]): Promise<void>; }`.
- `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts` (new): `constructor(filePath)` stores `path.resolve(filePath)`; `read()` reads UTF-8, answers `undefined` only for an `ENOENT` error, rethrows any other fs error, parses and wraps a parse error as `Layout file "<path>" is invalid: <message>` (`cause` = parse error); `write(slots)` encodes first (invalid slots throw before any fs call), `mkdir(dirname, { recursive: true })`, writes `encodeLayoutDocument(slots) + '\n'` to `<file>.<pid>.<randomUUID()>.tmp` and renames it over the target, removing the temp file best-effort on any failure and rethrowing.
- `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.test.ts` (new, 12 tests, `mkdtemp` directory per test removed in `t.after`): missing file and missing parent -> `undefined`; round trip and file content with trailing newline; overwrite; parent directory creation; no `.tmp` after a successful write; invalid layout rejected before any fs access; failed rename (target is a directory) leaves no `.tmp`; invalid JSON and invalid shape name the resolved path and the reason (invalid JSON keeps the parse error as `cause`); a directory as layout path rejects; a `..` path resolves to the normalised path; two sequential writes leave the last layout.
- `src/Application/Deck/LayoutService/LayoutService.ts` (new): exports `type LayoutStartSource = 'saved' | 'seed' | 'unset'` and default class `LayoutService(store, storage)`: `start(seed)` reads the storage, applies the saved layout (`'saved'`, seed ignored) else the seed (`'seed'`) else changes nothing (`'unset'`) and never writes; `save(slots)` queues `writeThenApply` on a tail promise and resets the tail with `run.catch(() => undefined)`; `writeThenApply` awaits `storage.write(slots)` before `store.changeSlots(slots)`.
- `src/Application/Deck/LayoutService/LayoutService.test.ts` (new, 7 tests, `RecordingStorage` + real `DeckStateStore`): saved wins over the seed without writing; seed applies without writing; unset leaves the store at revision 0; save records `['write', 'change']`; a failed write rejects, leaves the store unchanged and the next save succeeds; a failed first save rejects only its caller while a queued second save applies; three concurrent saves run one at a time (`maxActiveWrites` 1), in call order, with interleaved `write`/`change` events.

### Verification evidence (2026-12-30, Node v24.15.0, TypeScript 7.1.2)

- `npm run typecheck` -> exit 0 (Core import gate + the five tsconfigs).
- `npm test` -> exit 0; 391 tests / 391 pass (361 + 11 + 12 + 7).
- `npm run build` -> exit 0 (site bundle unchanged; no view imports the new Core modules).
- `npm run test:functional` -> exit 0; 220 passed / 6 skipped (57.0 s; the eight test servers start on the shared seed predicate as before).
- Mutation checks (each applied alone, `npm run build:server`, targeted suite, restored, rebuilt): (1) `isMissingFileError` accepting every read error -> `FileLayoutStorage` 11/12 (the directory-as-path test fails with "Missing expected rejection"); (2) `writeThenApply` calling `changeSlots` before `write` -> `LayoutService` 3/7 (order, failed-write, queued-fail and serialised-events tests); (3) `this.queue = run` (rejecting tail) -> `LayoutService` 5/7 ("keeps the next save working" and "rejects only its own caller when a queued save fails"); (4) `assertSlotAssignment` returning every value -> `LayoutDocument` 9/11 (parse and encode invalid-entry tests).

### Deviations and implementation notes

- `slots` message: a missing or non-array `slots` counts as zero slots received, so `{}`, `{"slots":null}`, `{"slots":"text"}`, `{"slots":{}}` and `{"slots":15}` all answer `Deck layout field "slots" must be an array of 15 slots, received 0.` (one message for missing, non-array and empty, as the task prescribes).
- Entry messages render strings as themselves and other JSON values via `JSON.stringify` (`42`, `true`, `{}`, `[]`), so the quoted `got "<value>"` stays readable for non-string entries.
- `LayoutDocument.ts` has no single class element: like `quantumTravelDisplay.ts`, the named exports stay and `parseLayoutDocument` (the validating entry) is additionally the default export.
- `FileLayoutStorage.write` runs `encodeLayoutDocument` before `mkdir`/temp write, so invalid slots reject without creating directories, temp files or the target file.
- Probed on Windows/Node 24.15.0: `readFile` on a directory fails with `EISDIR` and `rename` of a file over a directory fails with `EPERM`; both surface as rejections (the `ENOENT` branch is the only one that answers `undefined`).
- No `git add`/commit performed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on `main` (`531a591` = Task 43): new `src/Core/Deck/LayoutDocument.ts` + `.test.ts`, `src/Core/Deck/LayoutStorage.ts`, `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts` + `.test.ts`, `src/Application/Deck/LayoutService/LayoutService.ts` + `.test.ts`; modified `src/Core/Deck/ButtonTypeId.ts`, `src/Infrastructure/Config/ServerConfig.ts`; docs `.agent/MEMORY.md`, `MobileDeck.feature.md` (Task 44 checkbox only), this Task document.
- Verification (2026-12-30, Node v24.15.0):
  - `npm run typecheck` -> exit 0 (Core import gate + `tsconfig.json`, `tsconfig.core.json`, `tsconfig.browser.json`, `tsconfig.view-tests.json`, `tsconfig.functional.json`).
  - `npm test` -> exit 0, 391/391 pass (`LayoutDocument` 11, `FileLayoutStorage` 12, `LayoutService` 7, `ServerConfig` 20 unchanged).
  - `npm run build` -> exit 0; `dist/site/deck.js` 21270 B (unchanged from Task 43), no `LayoutService`/`LayoutDocument`/`FileLayoutStorage` string in the site bundle.
  - `npm run build:harness` -> exit 0 (`deck-view-harness.js` 23.1 KiB).
  - `npm run test:functional` -> exit 0, 220 passed / 6 skipped (57.1 s).
  - Independent mutation probes on the compiled output only (source untouched; `build/` regenerated with `npm run build:server` afterwards): treating every read error as ENOENT -> `FileLayoutStorage.test.js` fails (directory-as-path `rejects` assertion); `changeSlots` before `write` -> `LayoutService.test.js` fails (`['change','write',...]` vs `['write','change',...]`); `this.queue = run` -> `LayoutService.test.js` fails (`rejects only its own caller when a queued save fails`); `assertSlotAssignment` accepting every value -> `LayoutDocument.test.js` fails.
  - Probe `readFile(<directory>, 'utf8')` on Node v24.15.0/Windows: `EISDIR: illegal operation on a directory, read`, `error.path === undefined` (evidence for finding 1).

### Architecture
- Compliant. Dependency direction is inwards only: `LayoutDocument.ts` and `LayoutStorage.ts` import only Core siblings (`DeckLayout`, `ButtonTypeId`, type `DeckState`); `FileLayoutStorage` (Infrastructure) implements the Core port with runtime imports limited to `node:crypto`, `node:fs/promises`, `node:path` and Core `LayoutDocument`; `LayoutService` (Application) depends on the Core store and the Core port only; `ServerConfig` (Infrastructure) imports the shared Core predicate `isButtonTypeId`. The Core import gate and `tsconfig.core.json` pass.
- File placement and DDD naming match the Feature's `## Technical Design` and the architecture instruction: port and document in `Core/Deck/`, implementation in `Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts`, service in `Application/Deck/LayoutService/LayoutService.ts`, tests colocated. Every new source file has a default export (`parseLayoutDocument`, the `LayoutStorage` interface, `FileLayoutStorage`, `LayoutService`); no comments in the new or changed code; no Task classes; no HTTP endpoint, router, config variable, view or browser change (diff confirms).
- Behaviour matches the Story 8 design: compact `{"slots":[...]}` encode, strict parse with 1-based slot errors, frozen copy, no allowlist; ENOENT-only `undefined`, corrupt file fails fast naming the path with `cause`; `LayoutService` saved > seed > unset, `start` never writes, serialised save queue reset to a non-rejecting tail, file written before `changeSlots`. Implementation Notes describe the code accurately (test counts 11/12/7 verified individually).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Best practices / design fidelity | `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.ts:15-25`, `:41-50` | Non-ENOENT filesystem errors from `readFile` are rethrown unwrapped, so they do not name the resolved layout path, while the design says "any other error or an unparsable/invalid file throws with the resolved path". Probed on Node v24.15.0/Windows: `readFile(<directory>, 'utf8')` yields `EISDIR: illegal operation on a directory, read` with `error.path === undefined`, so a misconfigured `STARCONTROL_LAYOUT_FILE` pointing at a directory stops startup without naming the file; the parse-error branch does name it. | Wrap the rethrow in `read`/`readLayoutText` as `Layout file "${filePath}" could not be read: ${messageOf(error)}` with `{ cause: error }` and assert that message in the directory test. |
| 2 | Nit | Tests | `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.test.ts:137-144` | `fails when the layout path is a directory` asserts only `Error`, so any thrown value (including a `TypeError` from a defect) satisfies it. | Assert `{ code: 'EISDIR' }` or the wrapped message from finding 1. |
| 3 | Nit | Tests / naming | `src/Infrastructure/Deck/FileLayoutStorage/FileLayoutStorage.test.ts:146-158` | The test name says "resolves the layout path against the working directory", but it passes an absolute path with a `nested/..` segment and proves normalisation only; resolution of a relative path against `process.cwd()` is not exercised. | Rename to "normalises a `..` segment in the layout path". |
| 4 | Nit | Port contract | `src/Application/Deck/LayoutService/LayoutService.ts:30-39`, `LayoutService.test.ts:39-56` | `LayoutService.save` does not validate the layout; the 15-slot / kebab-id rule is applied only where `LayoutDocument` is called (`FileLayoutStorage.write`, and Task 45's endpoint parse). The `LayoutStorage` port does not state that `write` rejects invalid slots and the `RecordingStorage` fake accepts anything, so the service's behaviour for invalid slots depends on the storage implementation. | No code change required while Task 45's endpoint parses with `parseLayoutDocument` before `save`; pin that order in Task 45's endpoint test. |

### Risks
- `FileLayoutStorage.write` does not flush the temporary file before the rename (`writeFile` without `flush: true`). A power loss after the rename can leave a truncated or empty layout file; `read()` then fails fast with `Layout file "<path>" is invalid: ...` and recovery is deleting the file. Likelihood low, impact low (the layout is small and re-creatable). Reduce by `writeFile(temporaryPath, text, { flush: true })` if durability is wanted.
- On Windows a `rename` over an existing target can fail with `EPERM`/`EBUSY` while another process holds the file (antivirus, editor); the write rejects, the store stays unchanged and the previous file remains intact (correct fail-safe), and Task 45's endpoint answers 500. Likelihood low; no action needed.
- `LayoutService.start` is not chained on the save queue. Safe as long as the composition root awaits `start` before the server accepts requests; Task 45 must keep `await layoutService.start(config.deckLayout)` before listening.

### Recommended actions
1. (Minor, can be folded before commit) Wrap non-ENOENT read errors with the resolved path (finding 1) and tighten the directory test assertion (finding 2).
2. (Nit) Rename the path-normalisation test (finding 3).
3. (Task 45 handover) Keep `await layoutService.start(config.deckLayout)` before the server listens and pin that `parseLayoutDocument` rejects the body before `LayoutService.save` is reached (finding 4, risk 3).
4. No other change is needed; the task is released for commit.

### Open questions
- None.
