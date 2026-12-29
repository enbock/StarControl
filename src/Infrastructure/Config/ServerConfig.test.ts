import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import loadServerConfig from './ServerConfig.js';

test('uses the default host, port and site directory', () => {
  const config = loadServerConfig({});

  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.port, 8420);
  assert.equal(config.siteDirectory, path.resolve(process.cwd(), 'dist/site'));
});

test('reads host, port and site directory from the environment', () => {
  const config = loadServerConfig({
    STARCONTROL_HOST: '127.0.0.1',
    STARCONTROL_PORT: '8429',
    STARCONTROL_SITE_DIR: 'public/site',
  });

  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 8429);
  assert.equal(config.siteDirectory, path.resolve(process.cwd(), 'public/site'));
});

test('accepts the port boundaries', () => {
  assert.equal(loadServerConfig({ STARCONTROL_PORT: '1' }).port, 1);
  assert.equal(loadServerConfig({ STARCONTROL_PORT: '65535' }).port, 65535);
});

test('rejects invalid ports', () => {
  for (const invalidPort of ['abc', '0', '70000', '1.5', '', '-1']) {
    assert.throws(() => loadServerConfig({ STARCONTROL_PORT: invalidPort }), Error, `expected "${invalidPort}" to throw`);
  }
});
