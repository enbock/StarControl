import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import { createSecureContext } from 'node:tls';
import loadTlsCredentials from './TlsCredentials.js';

const FIXTURE_DIRECTORY = path.resolve(process.cwd(), 'test/fixtures/tls');
const CERT_FILE = path.join(FIXTURE_DIRECTORY, 'cert.pem');
const KEY_FILE = path.join(FIXTURE_DIRECTORY, 'key.pem');
const OTHER_KEY_FILE = path.join(FIXTURE_DIRECTORY, 'other-key.pem');

async function createTempDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'starcontrol-tls-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function fixtureText(file: string): string {
  return readFileSync(file, 'utf8');
}

function pairFailureReason(cert: string, key: string): string {
  try {
    createSecureContext({ cert, key });
  } catch (error) {
    return (error as Error).message;
  }
  return assert.fail('expected tls.createSecureContext to reject the inputs.');
}

function pairMessage(certFile: string, keyFile: string, cert: string, key: string): string {
  return `TLS certificate "${certFile}" and key "${keyFile}" are not a valid matching pair: ${pairFailureReason(cert, key)}`;
}

function assertThrowsWithMessage(run: () => unknown, message: string, context?: string): void {
  assert.throws(run, (error: Error) => error.message === message, context);
}

test('returns the certificate and key text of a valid fixture pair', () => {
  assert.deepEqual(loadTlsCredentials({ certFile: CERT_FILE, keyFile: KEY_FILE }), {
    cert: fixtureText(CERT_FILE),
    key: fixtureText(KEY_FILE),
  });
});

test('names the configured certificate path when the certificate file is missing', async (t) => {
  const certFile = path.join(await createTempDirectory(t), 'missing-cert.pem');

  assertThrowsWithMessage(
    () => loadTlsCredentials({ certFile, keyFile: KEY_FILE }),
    `Cannot read TLS certificate file "${certFile}" (STARCONTROL_TLS_CERT_FILE): ENOENT`,
  );
});

test('names the configured key path when the key file is missing', async (t) => {
  const keyFile = path.join(await createTempDirectory(t), 'missing-key.pem');

  assertThrowsWithMessage(
    () => loadTlsCredentials({ certFile: CERT_FILE, keyFile }),
    `Cannot read TLS key file "${keyFile}" (STARCONTROL_TLS_KEY_FILE): ENOENT`,
  );
});

test('reports EISDIR when the certificate path is a directory', async (t) => {
  const directory = await createTempDirectory(t);

  assertThrowsWithMessage(
    () => loadTlsCredentials({ certFile: directory, keyFile: KEY_FILE }),
    `Cannot read TLS certificate file "${directory}" (STARCONTROL_TLS_CERT_FILE): EISDIR`,
  );
});

test('rejects an empty or whitespace-only certificate file', async (t) => {
  const directory = await createTempDirectory(t);
  const certFile = path.join(directory, 'cert.pem');

  for (const text of ['', '  \n\t ']) {
    await writeFile(certFile, text);
    assertThrowsWithMessage(
      () => loadTlsCredentials({ certFile, keyFile: KEY_FILE }),
      `TLS certificate file "${certFile}" (STARCONTROL_TLS_CERT_FILE) is empty`,
      `expected certificate text ${JSON.stringify(text)} to be rejected`,
    );
  }
});

test('rejects an empty or whitespace-only key file', async (t) => {
  const directory = await createTempDirectory(t);
  const keyFile = path.join(directory, 'key.pem');

  for (const text of ['', '  \n\t ']) {
    await writeFile(keyFile, text);
    assertThrowsWithMessage(
      () => loadTlsCredentials({ certFile: CERT_FILE, keyFile }),
      `TLS key file "${keyFile}" (STARCONTROL_TLS_KEY_FILE) is empty`,
      `expected key text ${JSON.stringify(text)} to be rejected`,
    );
  }
});

test('rejects a malformed certificate text with the pair message', async (t) => {
  const certFile = path.join(await createTempDirectory(t), 'cert.pem');
  const certText = 'not a certificate\n';
  await writeFile(certFile, certText);

  assertThrowsWithMessage(
    () => loadTlsCredentials({ certFile, keyFile: KEY_FILE }),
    pairMessage(certFile, KEY_FILE, certText, fixtureText(KEY_FILE)),
  );
});

test('rejects a certificate and a key from different pairs with the pair message', () => {
  assertThrowsWithMessage(
    () => loadTlsCredentials({ certFile: CERT_FILE, keyFile: OTHER_KEY_FILE }),
    pairMessage(CERT_FILE, OTHER_KEY_FILE, fixtureText(CERT_FILE), fixtureText(OTHER_KEY_FILE)),
  );
});

test('rejects a certificate used as the key with the pair message', () => {
  assertThrowsWithMessage(
    () => loadTlsCredentials({ certFile: CERT_FILE, keyFile: CERT_FILE }),
    pairMessage(CERT_FILE, CERT_FILE, fixtureText(CERT_FILE), fixtureText(CERT_FILE)),
  );
});
