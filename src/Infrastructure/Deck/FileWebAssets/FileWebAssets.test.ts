import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import FileWebAssets from './FileWebAssets.js';

async function createSite(t: TestContext): Promise<FileWebAssets> {
  const base = await mkdtemp(path.join(os.tmpdir(), 'starcontrol-assets-'));
  t.after(() => rm(base, { recursive: true, force: true }));
  const root = path.join(base, 'site');
  await mkdir(path.join(root, 'nested'), { recursive: true });
  await writeFile(path.join(base, 'secret'), 'top secret');
  await writeFile(path.join(root, 'index.html'), '<!doctype html>');
  await writeFile(path.join(root, 'deck.css'), 'body {}');
  await writeFile(path.join(root, 'deck.js'), 'export {};');
  await writeFile(path.join(root, 'data.json'), '{}');
  await writeFile(path.join(root, 'manifest.webmanifest'), '{"name":"StarControl"}');
  await writeFile(path.join(root, 'readme.md'), '# StarControl');
  await writeFile(path.join(root, 'licence.txt'), 'SIL Open Font License');
  await writeFile(path.join(root, 'icon.svg'), '<svg></svg>');
  await writeFile(path.join(root, 'image.png'), 'png');
  await writeFile(path.join(root, 'favicon.ico'), 'ico');
  await writeFile(path.join(root, 'font.woff2'), 'woff2');
  await writeFile(path.join(root, 'font.ttf'), 'ttf');
  await writeFile(path.join(root, 'unknown.bin'), 'binary');
  await writeFile(path.join(root, 'page with space.html'), 'spaced');
  return new FileWebAssets(root);
}

function decode(asset: { body: Uint8Array } | undefined): string {
  assert.ok(asset !== undefined);
  return new TextDecoder().decode(asset.body);
}

test('serves files with their mapped content types', async (t) => {
  const assets = await createSite(t);
  const mappings: ReadonlyArray<readonly [string, string]> = [
    ['index.html', 'text/html; charset=utf-8'],
    ['deck.css', 'text/css; charset=utf-8'],
    ['deck.js', 'text/javascript; charset=utf-8'],
    ['data.json', 'application/json; charset=utf-8'],
    ['manifest.webmanifest', 'application/manifest+json'],
    ['readme.md', 'text/markdown; charset=utf-8'],
    ['licence.txt', 'text/plain; charset=utf-8'],
    ['icon.svg', 'image/svg+xml'],
    ['image.png', 'image/png'],
    ['favicon.ico', 'image/x-icon'],
    ['font.woff2', 'font/woff2'],
    ['font.ttf', 'font/ttf'],
    ['unknown.bin', 'application/octet-stream'],
  ];

  for (const [assetPath, contentType] of mappings) {
    const asset = await assets.readAsset(assetPath);
    assert.equal(asset?.contentType, contentType, assetPath);
  }
  assert.equal(decode(await assets.readAsset('deck.js')), 'export {};');
});

test('answers undefined for a missing file and for a directory', async (t) => {
  const assets = await createSite(t);

  assert.equal(await assets.readAsset('missing.html'), undefined);
  assert.equal(await assets.readAsset('nested'), undefined);
  assert.equal(await assets.readAsset(''), undefined);
});

test('answers undefined for traversal attempts, absolute paths, null bytes and malformed encoding', async (t) => {
  const assets = await createSite(t);
  const rejectedPaths = [
    '..%2fsecret',
    '%2e%2e%2fsecret',
    '%2e%2e/secret',
    '..\\secret',
    '/etc/passwd',
    'a%00b',
    '%E0%A4%A',
  ];

  for (const rejectedPath of rejectedPaths) {
    assert.equal(await assets.readAsset(rejectedPath), undefined, rejectedPath);
  }
});

test('serves a file whose name contains a space', async (t) => {
  const assets = await createSite(t);

  const asset = await assets.readAsset('page%20with%20space.html');

  assert.equal(asset?.contentType, 'text/html; charset=utf-8');
  assert.equal(decode(asset), 'spaced');
});
