import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import loadServerConfig from './ServerConfig.js';
import type { TelemetryConfig } from './ServerConfig.js';

type GameTelemetryConfig = Extract<TelemetryConfig, { source: 'game' }>;

const PASSPHRASE = 'test-passphrase';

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
