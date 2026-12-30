import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type LayoutStorage from '../../../Core/Deck/LayoutStorage.js';
import { encodeLayoutDocument, parseLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';

export default class FileLayoutStorage implements LayoutStorage {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
  }

  async read(): Promise<readonly SlotAssignment[] | undefined> {
    const text = await readLayoutText(this.filePath);
    if (text === undefined) {
      return undefined;
    }
    try {
      return parseLayoutDocument(text);
    } catch (error) {
      throw new Error(`Layout file "${this.filePath}" is invalid: ${messageOf(error)}`, { cause: error });
    }
  }

  async write(slots: readonly SlotAssignment[]): Promise<void> {
    const documentText = encodeLayoutDocument(slots);
    await mkdir(path.dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, `${documentText}\n`);
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      await rm(temporaryPath, { force: true }).catch(() => undefined);
      throw error;
    }
  }
}

async function readLayoutText(filePath: string): Promise<string | undefined> {
  try {
    return await readFile(filePath, 'utf8');
  } catch (error) {
    if (isMissingFileError(error)) {
      return undefined;
    }
    throw error;
  }
}

function isMissingFileError(error: unknown): boolean {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT';
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
