import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import type { SlotAssignment } from '../../Core/Deck/DeckState.js';
import loadServerConfig from './ServerConfig.js';
import type { TelemetryConfig, TlsConfig } from './ServerConfig.js';

type GameTelemetryConfig = Extract<TelemetryConfig, { source: 'game' }>;

const PASSPHRASE = 'test-passphrase';

function loadDeckLayout(env: NodeJS.ProcessEnv): readonly SlotAssignment[] | undefined {
  return loadServerConfig({ STARCONTROL_DEMO: '1', ...env }).deckLayout;
}

function loadLayoutFile(env: NodeJS.ProcessEnv): string {
  return loadServerConfig({ STARCONTROL_DEMO: '1', ...env }).layoutFile;
}

function loadTls(env: NodeJS.ProcessEnv): TlsConfig | undefined {
  return loadServerConfig({ STARCONTROL_DEMO: '1', ...env }).tls;
}

function layoutOf(entries: readonly string[]): string {
  return entries.join(',');
}

function emptyAssignments(count: number): SlotAssignment[] {
  return new Array<SlotAssignment>(count).fill(null);
}

function loadGameTelemetry(env: NodeJS.ProcessEnv): GameTelemetryConfig {
  const telemetry = loadServerConfig(env).telemetry;
  if (telemetry.source !== 'game') {
    assert.fail('expected the game telemetry source.');
  }
  return telemetry;
}

test('uses the default host, port and site directory', () => {
  const config = loadServerConfig({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE });

  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.port, 8420);
  assert.equal(config.siteDirectory, path.resolve(process.cwd(), 'dist/site'));
});

test('uses the default game connection with a passphrase', () => {
  const telemetry = loadGameTelemetry({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE });

  assert.deepEqual(telemetry, {
    source: 'game',
    host: '127.0.0.1',
    port: 2942,
    passphrase: PASSPHRASE,
    protoDirectory: path.resolve(process.cwd(), 'proto'),
  });
});

test('reads host, port and site directory from the environment', () => {
  const config = loadServerConfig({
    STARCONTROL_HOST: '127.0.0.1',
    STARCONTROL_PORT: '8429',
    STARCONTROL_SITE_DIR: 'public/site',
    STARCONTROL_GAME_PASSPHRASE: PASSPHRASE,
  });

  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 8429);
  assert.equal(config.siteDirectory, path.resolve(process.cwd(), 'public/site'));
});

test('reads the game connection from the environment', () => {
  const telemetry = loadGameTelemetry({
    STARCONTROL_GAME_HOST: ' 10.0.0.5 ',
    STARCONTROL_GAME_PORT: '3000',
    STARCONTROL_GAME_PASSPHRASE: PASSPHRASE,
    STARCONTROL_TELEMETRY_PROTO_DIR: 'schemas/telemetry',
  });

  assert.deepEqual(telemetry, {
    source: 'game',
    host: '10.0.0.5',
    port: 3000,
    passphrase: PASSPHRASE,
    protoDirectory: path.resolve(process.cwd(), 'schemas/telemetry'),
  });
});

test('resolves the proto directory against the working directory', () => {
  assert.equal(
    loadGameTelemetry({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).protoDirectory,
    path.resolve(process.cwd(), 'proto'),
  );
  assert.equal(
    loadGameTelemetry({
      STARCONTROL_GAME_PASSPHRASE: PASSPHRASE,
      STARCONTROL_TELEMETRY_PROTO_DIR: 'schemas/telemetry',
    }).protoDirectory,
    path.resolve(process.cwd(), 'schemas/telemetry'),
  );
});

test('keeps the passphrase exactly as given', () => {
  const telemetry = loadGameTelemetry({ STARCONTROL_GAME_PASSPHRASE: '  secret phrase  ' });

  assert.equal(telemetry.passphrase, '  secret phrase  ');
});

test('selects the demo source for STARCONTROL_DEMO=1 and ignores the game settings', () => {
  const config = loadServerConfig({
    STARCONTROL_DEMO: '1',
    STARCONTROL_GAME_HOST: 'game-host',
    STARCONTROL_GAME_PORT: 'not-a-port',
    STARCONTROL_GAME_PASSPHRASE: '',
    STARCONTROL_TELEMETRY_PROTO_DIR: 'schemas/telemetry',
  });

  assert.deepEqual(config.telemetry, { source: 'demo' });
});

test('treats an unset or blank STARCONTROL_DEMO as the game source', () => {
  for (const demo of [undefined, '', '   ']) {
    const env: NodeJS.ProcessEnv = { STARCONTROL_GAME_PASSPHRASE: PASSPHRASE };
    if (demo !== undefined) {
      env.STARCONTROL_DEMO = demo;
    }

    assert.equal(loadServerConfig(env).telemetry.source, 'game', `expected STARCONTROL_DEMO "${demo ?? 'unset'}" to select the game source`);
  }
});

test('rejects a STARCONTROL_DEMO value other than 1 without echoing other values', () => {
  for (const invalidDemo of ['0', '2', 'true', 'yes', 'demo']) {
    assert.throws(
      () =>
        loadServerConfig({
          STARCONTROL_DEMO: invalidDemo,
          STARCONTROL_GAME_HOST: 'game-host',
          STARCONTROL_GAME_PASSPHRASE: PASSPHRASE,
        }),
      (error: Error) =>
        error.message.includes('STARCONTROL_DEMO') &&
        !error.message.includes(PASSPHRASE) &&
        !error.message.includes('game-host'),
      `expected "${invalidDemo}" to throw`,
    );
  }
});

test('rejects a missing passphrase in game mode without echoing any value', () => {
  for (const env of [
    { STARCONTROL_GAME_HOST: 'game-host', STARCONTROL_GAME_PORT: '3000' },
    { STARCONTROL_GAME_HOST: 'game-host', STARCONTROL_GAME_PASSPHRASE: '' },
  ]) {
    assert.throws(
      () => loadServerConfig(env),
      (error: Error) =>
        error.message.includes('STARCONTROL_GAME_PASSPHRASE') &&
        !error.message.includes('game-host') &&
        !error.message.includes('3000'),
      `expected ${JSON.stringify(env)} to throw`,
    );
  }
});

test('accepts the port boundaries', () => {
  assert.equal(loadServerConfig({ STARCONTROL_PORT: '1', STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).port, 1);
  assert.equal(loadServerConfig({ STARCONTROL_PORT: '65535', STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).port, 65535);
  assert.equal(loadGameTelemetry({ STARCONTROL_GAME_PORT: '1', STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).port, 1);
  assert.equal(loadGameTelemetry({ STARCONTROL_GAME_PORT: '65535', STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).port, 65535);
});

test('rejects invalid ports', () => {
  for (const invalidPort of ['abc', '0', '70000', '1.5', '', '-1']) {
    assert.throws(
      () => loadServerConfig({ STARCONTROL_PORT: invalidPort, STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }),
      Error,
      `expected "${invalidPort}" to throw`,
    );
  }
});

test('rejects an invalid game port with the variable name and no passphrase', () => {
  for (const invalidPort of ['abc', '0', '70000', '1.5', '', '-1']) {
    assert.throws(
      () =>
        loadServerConfig({
          STARCONTROL_GAME_PORT: invalidPort,
          STARCONTROL_GAME_PASSPHRASE: PASSPHRASE,
        }),
      (error: Error) =>
        error.message.includes('STARCONTROL_GAME_PORT must be an integer from 1 to 65535') &&
        error.message.includes(`"${invalidPort}"`) &&
        !error.message.includes(PASSPHRASE),
      `expected "${invalidPort}" to throw`,
    );
  }
});

test('leaves the deck layout unset when STARCONTROL_LAYOUT is unset or blank', () => {
  assert.equal(loadDeckLayout({}), undefined);
  assert.equal(loadDeckLayout({ STARCONTROL_LAYOUT: '' }), undefined);
  assert.equal(loadDeckLayout({ STARCONTROL_LAYOUT: '   ' }), undefined);
  assert.equal(loadServerConfig({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).deckLayout, undefined);
});

test('parses a 21-slot STARCONTROL_LAYOUT seed with one button type', () => {
  const layout = loadDeckLayout({ STARCONTROL_LAYOUT: 'quantum-travel,,,,,,,,,,,,,,,,,,,,' });

  assert.deepEqual(layout, ['quantum-travel', ...emptyAssignments(20)]);
});

test('treats a STARCONTROL_LAYOUT of 20 commas as 21 empty slots', () => {
  const layout = loadDeckLayout({ STARCONTROL_LAYOUT: ',,,,,,,,,,,,,,,,,,,,' });

  assert.deepEqual(layout, emptyAssignments(21));
});

test('trims whitespace around the STARCONTROL_LAYOUT entries', () => {
  const layout = loadDeckLayout({
    STARCONTROL_LAYOUT: layoutOf(['  quantum-travel  ', ' gear-toggle ', ...new Array<string>(19).fill('  ')]),
  });

  assert.deepEqual(layout, ['quantum-travel', 'gear-toggle', ...emptyAssignments(19)]);
});

test('rejects a STARCONTROL_LAYOUT with a wrong slot count', () => {
  for (const count of [20, 22]) {
    assert.throws(
      () => loadDeckLayout({ STARCONTROL_LAYOUT: layoutOf(new Array<string>(count).fill('')) }),
      (error: Error) => error.message === `STARCONTROL_LAYOUT must list 21 slots, got ${count}.`,
      `expected ${count} entries to throw`,
    );
  }
});

test('rejects a STARCONTROL_LAYOUT entry that is not a kebab-case button type id', () => {
  for (const invalidId of ['quantum travel', 'quantum_travel', 'Quantum-Travel', 'Quantum']) {
    const entries = ['quantum-travel', invalidId, ...new Array<string>(19).fill('')];
    assert.throws(
      () => loadDeckLayout({ STARCONTROL_LAYOUT: layoutOf(entries) }),
      (error: Error) =>
        error.message.includes('STARCONTROL_LAYOUT') &&
        error.message.includes('Slot 2') &&
        error.message.includes(`"${invalidId}"`),
      `expected "${invalidId}" to throw`,
    );
  }
  const firstEntry = ['quantum travel', ...new Array<string>(20).fill('')];
  assert.throws(
    () => loadDeckLayout({ STARCONTROL_LAYOUT: layoutOf(firstEntry) }),
    (error: Error) =>
      error.message ===
      'Slot 1 in STARCONTROL_LAYOUT must be a kebab-case button type id, got "quantum travel".',
    'expected the first entry to report Slot 1',
  );
});

test('parses an unknown kebab-case id without an allowlist', () => {
  const layout = loadDeckLayout({ STARCONTROL_LAYOUT: 'not-a-known-type,,,,,,,,,,,,,,,,,,,,' });

  assert.deepEqual(layout, ['not-a-known-type', ...emptyAssignments(20)]);
});

test('defaults the layout file to starcontrol-layout.json in the working directory', () => {
  const defaultLayoutFile = path.resolve(process.cwd(), 'starcontrol-layout.json');

  assert.equal(loadLayoutFile({}), defaultLayoutFile);
  assert.equal(loadServerConfig({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).layoutFile, defaultLayoutFile);
});

test('treats an empty or whitespace STARCONTROL_LAYOUT_FILE as the default layout file', () => {
  const defaultLayoutFile = path.resolve(process.cwd(), 'starcontrol-layout.json');

  for (const value of ['', '   ']) {
    assert.equal(loadLayoutFile({ STARCONTROL_LAYOUT_FILE: value }), defaultLayoutFile, `value "${value}"`);
  }
});

test('resolves a relative STARCONTROL_LAYOUT_FILE against the working directory', () => {
  assert.equal(
    loadLayoutFile({ STARCONTROL_LAYOUT_FILE: 'build/probe-layout.json' }),
    path.resolve(process.cwd(), 'build/probe-layout.json'),
  );
  assert.equal(
    loadLayoutFile({ STARCONTROL_LAYOUT_FILE: '  layouts/deck.json  ' }),
    path.resolve(process.cwd(), 'layouts/deck.json'),
  );
});

test('keeps an absolute STARCONTROL_LAYOUT_FILE path', () => {
  const absolutePath = path.join(path.parse(process.cwd()).root, 'starcontrol-layouts', 'deck.json');

  assert.equal(loadLayoutFile({ STARCONTROL_LAYOUT_FILE: absolutePath }), absolutePath);
});

test('leaves tls undefined when neither TLS variable is set', () => {
  assert.equal(loadTls({}), undefined);
  assert.equal(loadServerConfig({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).tls, undefined);
});

test('treats blank TLS variables as unset', () => {
  assert.equal(loadTls({ STARCONTROL_TLS_CERT_FILE: '', STARCONTROL_TLS_KEY_FILE: '' }), undefined);
  assert.equal(loadTls({ STARCONTROL_TLS_CERT_FILE: '   ', STARCONTROL_TLS_KEY_FILE: '\t' }), undefined);
  assert.equal(loadTls({ STARCONTROL_TLS_CERT_FILE: '   ' }), undefined);
  assert.equal(loadTls({ STARCONTROL_TLS_KEY_FILE: '   ' }), undefined);
});

test('resolves relative TLS file paths against the working directory', () => {
  assert.deepEqual(
    loadTls({
      STARCONTROL_TLS_CERT_FILE: 'test/fixtures/tls/cert.pem',
      STARCONTROL_TLS_KEY_FILE: 'test/fixtures/tls/key.pem',
    }),
    {
      certFile: path.resolve(process.cwd(), 'test/fixtures/tls/cert.pem'),
      keyFile: path.resolve(process.cwd(), 'test/fixtures/tls/key.pem'),
    },
  );
  assert.deepEqual(
    loadTls({ STARCONTROL_TLS_CERT_FILE: '  certs/deck.crt  ', STARCONTROL_TLS_KEY_FILE: '\tcerts/deck.key\n' }),
    {
      certFile: path.resolve(process.cwd(), 'certs/deck.crt'),
      keyFile: path.resolve(process.cwd(), 'certs/deck.key'),
    },
  );
});

test('keeps absolute TLS file paths', () => {
  const root = path.parse(process.cwd()).root;
  const certFile = path.join(root, 'starcontrol-tls', 'cert.pem');
  const keyFile = path.join(root, 'starcontrol-tls', 'key.pem');

  assert.deepEqual(loadTls({ STARCONTROL_TLS_CERT_FILE: certFile, STARCONTROL_TLS_KEY_FILE: keyFile }), {
    certFile,
    keyFile,
  });
});

test('rejects STARCONTROL_TLS_CERT_FILE without STARCONTROL_TLS_KEY_FILE', () => {
  for (const env of [
    { STARCONTROL_TLS_CERT_FILE: 'test/fixtures/tls/cert.pem' },
    { STARCONTROL_TLS_CERT_FILE: 'test/fixtures/tls/cert.pem', STARCONTROL_TLS_KEY_FILE: '   ' },
  ]) {
    assert.throws(
      () => loadTls(env),
      (error: Error) =>
        error.message === 'STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.',
      `expected ${JSON.stringify(env)} to throw`,
    );
  }
});

test('rejects STARCONTROL_TLS_KEY_FILE without STARCONTROL_TLS_CERT_FILE', () => {
  for (const env of [
    { STARCONTROL_TLS_KEY_FILE: 'test/fixtures/tls/key.pem' },
    { STARCONTROL_TLS_KEY_FILE: 'test/fixtures/tls/key.pem', STARCONTROL_TLS_CERT_FILE: '   ' },
  ]) {
    assert.throws(
      () => loadTls(env),
      (error: Error) =>
        error.message === 'STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.',
      `expected ${JSON.stringify(env)} to throw`,
    );
  }
});
