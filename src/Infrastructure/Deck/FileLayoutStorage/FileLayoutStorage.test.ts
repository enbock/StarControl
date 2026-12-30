import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { encodeLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import FileLayoutStorage from './FileLayoutStorage.js';

const LAYOUT_FILE_NAME = 'layout.json';

const LEGACY_SLOT_COUNT = 15;
const LEGACY_SLOTS: readonly SlotAssignment[] = [
  'quantum-travel',
  null,
  'gear-toggle',
  null,
  null,
  null,
  'operator-mode-flight',
  null,
  null,
  null,
  null,
  null,
  null,
  'h2-fuel',
  null,
];

function legacyDocument(slots: readonly unknown[] = LEGACY_SLOTS): string {
  return JSON.stringify({ slots });
}

function extendedLegacySlots(): SlotAssignment[] {
  return [
    ...LEGACY_SLOTS,
    ...new Array<SlotAssignment>(DeckLayout.slotCount - LEGACY_SLOT_COUNT).fill(null),
  ];
}

async function createTempDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'starcontrol-layout-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function slotsOf(...assigned: readonly (string | null)[]): SlotAssignment[] {
  return [...assigned, ...new Array<SlotAssignment>(DeckLayout.slotCount - assigned.length).fill(null)];
}

function temporaryFilesIn(entries: readonly string[]): string[] {
  return entries.filter((entry) => entry.endsWith('.tmp'));
}

test('reads undefined when the layout file does not exist', async (t) => {
  const directory = await createTempDirectory(t);

  assert.equal(await new FileLayoutStorage(path.join(directory, LAYOUT_FILE_NAME)).read(), undefined);
  assert.equal(
    await new FileLayoutStorage(path.join(directory, 'missing', LAYOUT_FILE_NAME)).read(),
    undefined,
  );
});

test('writes and reads a layout round trip', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  const storage = new FileLayoutStorage(filePath);
  const layout = slotsOf('quantum-travel', 'gear-toggle');

  await storage.write(layout);

  assert.deepEqual(await storage.read(), { slots: layout, migrated: false });
  assert.equal(await readFile(filePath, 'utf8'), `${encodeLayoutDocument(layout)}\n`);
});

test('overwrites an existing layout file', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  const storage = new FileLayoutStorage(filePath);
  const first = slotsOf('quantum-travel');
  const second = slotsOf('gear-toggle', 'decouple-toggle');

  await storage.write(first);
  await storage.write(second);

  assert.deepEqual(await storage.read(), { slots: second, migrated: false });
  assert.deepEqual(await new FileLayoutStorage(filePath).read(), { slots: second, migrated: false });
});

test('creates the parent directory on write', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, 'nested', 'deeper', LAYOUT_FILE_NAME);
  const storage = new FileLayoutStorage(filePath);
  const layout = slotsOf('gear-toggle');

  await storage.write(layout);

  assert.deepEqual(await storage.read(), { slots: layout, migrated: false });
});

test('leaves no temporary file after a successful write', async (t) => {
  const directory = await createTempDirectory(t);
  const storage = new FileLayoutStorage(path.join(directory, LAYOUT_FILE_NAME));

  await storage.write(slotsOf('gear-toggle'));

  assert.deepEqual(await readdir(directory), [LAYOUT_FILE_NAME]);
});

test('rejects an invalid layout before touching the file system', async (t) => {
  const directory = await createTempDirectory(t);
  const storage = new FileLayoutStorage(path.join(directory, LAYOUT_FILE_NAME));

  await assert.rejects(
    storage.write(slotsOf('Quantum-Travel')),
    (error: Error) =>
      error.message ===
      'Slot 1 in a deck layout must be null or a kebab-case button type id, got "Quantum-Travel".',
  );
  assert.deepEqual(await readdir(directory), []);
  assert.equal(await storage.read(), undefined);
});

test('leaves no temporary file when the rename fails', async (t) => {
  const directory = await createTempDirectory(t);
  const targetPath = path.join(directory, LAYOUT_FILE_NAME);
  await mkdir(targetPath);
  const storage = new FileLayoutStorage(targetPath);

  await assert.rejects(storage.write(slotsOf('gear-toggle')));

  assert.deepEqual(await readdir(directory), [LAYOUT_FILE_NAME]);
});

test('fails fast on an invalid JSON layout file naming the path', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  await writeFile(filePath, '{"slots":');
  const storage = new FileLayoutStorage(filePath);

  await assert.rejects(
    storage.read(),
    (error: Error) =>
      error.message === `Layout file "${filePath}" is invalid: Deck layout is not valid JSON.` &&
      (error as Error & { cause?: unknown }).cause instanceof Error,
  );
});

test('fails fast on an invalid layout shape naming the path and the reason', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  await writeFile(filePath, JSON.stringify({ slots: slotsOf('Quantum-Travel') }));
  const storage = new FileLayoutStorage(filePath);

  await assert.rejects(
    storage.read(),
    (error: Error) =>
      error.message ===
      `Layout file "${filePath}" is invalid: Slot 1 in a deck layout must be null or a kebab-case button type id, got "Quantum-Travel".`,
  );
});

test('fails when the layout path is a directory', async (t) => {
  const directory = await createTempDirectory(t);
  const targetPath = path.join(directory, LAYOUT_FILE_NAME);
  await mkdir(targetPath);
  const storage = new FileLayoutStorage(targetPath);

  await assert.rejects(storage.read(), Error);
});

test('resolves the layout path against the working directory', async (t) => {
  const directory = await createTempDirectory(t);
  const layouts = path.join(directory, 'layouts');
  await mkdir(layouts);
  const resolvedPath = path.join(layouts, LAYOUT_FILE_NAME);
  await writeFile(resolvedPath, '{"slots":');
  const storage = new FileLayoutStorage(path.join(layouts, 'nested', '..', LAYOUT_FILE_NAME));

  await assert.rejects(
    storage.read(),
    (error: Error) => error.message === `Layout file "${resolvedPath}" is invalid: Deck layout is not valid JSON.`,
  );
});

test('two sequential writes leave the last layout', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  const storage = new FileLayoutStorage(filePath);
  const first = slotsOf('quantum-travel');
  const second = slotsOf('decouple-toggle', 'gear-toggle');

  await storage.write(first);
  await storage.write(second);

  assert.deepEqual(await storage.read(), { slots: second, migrated: false });
  assert.equal(await readFile(filePath, 'utf8'), `${encodeLayoutDocument(second)}\n`);
  assert.deepEqual(temporaryFilesIn(await readdir(directory)), []);
});

test('migrates a 15-slot layout file once, rewriting it to 21 slots', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  await writeFile(filePath, legacyDocument());
  const storage = new FileLayoutStorage(filePath);
  const expected = extendedLegacySlots();

  const first = await storage.read();

  assert.equal(first?.migrated, true);
  assert.deepEqual(first?.slots, expected);
  assert.equal(first?.slots.length, DeckLayout.slotCount);
  assert.equal(await readFile(filePath, 'utf8'), `${encodeLayoutDocument(expected)}\n`);

  const second = await new FileLayoutStorage(filePath).read();

  assert.equal(second?.migrated, false);
  assert.deepEqual(second?.slots, expected);
});

test('rejects an invalid entry in a 15-slot layout file naming the path without rewriting it', async (t) => {
  const directory = await createTempDirectory(t);
  const filePath = path.join(directory, LAYOUT_FILE_NAME);
  const slots: unknown[] = [...LEGACY_SLOTS];
  slots[13] = 42;
  const text = legacyDocument(slots);
  await writeFile(filePath, text);
  const storage = new FileLayoutStorage(filePath);

  await assert.rejects(
    storage.read(),
    (error: Error) =>
      error.message ===
      `Layout file "${filePath}" is invalid: Slot 14 in a deck layout must be null or a kebab-case button type id, got "42".`,
  );
  assert.equal(await readFile(filePath, 'utf8'), text);
  assert.deepEqual(await readdir(directory), [LAYOUT_FILE_NAME]);
});

test('rejects any other slot count naming the path without rewriting the file', async (t) => {
  for (const count of [14, 16, 20, 22]) {
    const directory = await createTempDirectory(t);
    const filePath = path.join(directory, LAYOUT_FILE_NAME);
    const text = JSON.stringify({ slots: new Array<SlotAssignment>(count).fill(null) });
    await writeFile(filePath, text);
    const storage = new FileLayoutStorage(filePath);

    await assert.rejects(
      storage.read(),
      (error: Error) =>
        error.message ===
        `Layout file "${filePath}" is invalid: Deck layout field "slots" must be an array of 21 slots, received ${count}.`,
      `expected ${count} entries to throw`,
    );
    assert.equal(await readFile(filePath, 'utf8'), text);
    assert.deepEqual(await readdir(directory), [LAYOUT_FILE_NAME]);
  }
});
