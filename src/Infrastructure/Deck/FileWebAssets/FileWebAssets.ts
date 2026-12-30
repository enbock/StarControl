import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import type WebAssets from '../../../Core/Web/WebAssets.js';
import type { WebAsset } from '../../../Core/Web/WebAssets.js';

const DEFAULT_CONTENT_TYPE = 'application/octet-stream';
const CONTENT_TYPES = new Map<string, string>([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.webmanifest', 'application/manifest+json'],
  ['.md', 'text/markdown; charset=utf-8'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.ico', 'image/x-icon'],
  ['.woff2', 'font/woff2'],
  ['.ttf', 'font/ttf'],
]);
const UNREADABLE_FILE_CODES = new Set(['ENOENT', 'EISDIR', 'ENOTDIR', 'ENAMETOOLONG', 'ELOOP']);

export default class FileWebAssets implements WebAssets {
  private readonly rootDirectory: string;

  constructor(rootDirectory: string) {
    this.rootDirectory = path.resolve(rootDirectory);
  }

  async readAsset(requestPath: string): Promise<WebAsset | undefined> {
    const filePath = this.resolveAssetPath(requestPath);
    if (filePath === undefined) {
      return undefined;
    }
    const body = await readRegularFile(filePath);
    if (body === undefined) {
      return undefined;
    }
    return { contentType: contentTypeFor(filePath), body };
  }

  private resolveAssetPath(requestPath: string): string | undefined {
    const decoded = decodePath(requestPath);
    if (decoded === undefined || decoded.includes('\0') || path.isAbsolute(decoded)) {
      return undefined;
    }
    const resolved = path.resolve(this.rootDirectory, decoded);
    const staysInsideRoot = resolved === this.rootDirectory || resolved.startsWith(this.rootDirectory + path.sep);
    return staysInsideRoot ? resolved : undefined;
  }
}

function decodePath(requestPath: string): string | undefined {
  try {
    return decodeURIComponent(requestPath);
  } catch {
    return undefined;
  }
}

async function readRegularFile(filePath: string): Promise<Uint8Array | undefined> {
  try {
    const fileStats = await stat(filePath);
    if (!fileStats.isFile()) {
      return undefined;
    }
    return await readFile(filePath);
  } catch (error) {
    if (isUnreadableFileError(error)) {
      return undefined;
    }
    throw error;
  }
}

function isUnreadableFileError(error: unknown): boolean {
  if (!(error instanceof Error) || !('code' in error)) {
    return false;
  }
  const code: unknown = error.code;
  return typeof code === 'string' && UNREADABLE_FILE_CODES.has(code);
}

function contentTypeFor(filePath: string): string {
  return CONTENT_TYPES.get(path.extname(filePath).toLowerCase()) ?? DEFAULT_CONTENT_TYPE;
}
