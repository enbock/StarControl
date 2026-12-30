# Task 44 — Layout document, file layout storage and layout service

## Dependencies

Task 40

## Size

M

## Progress

- [ ] Not started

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
