import assert from 'node:assert/strict';
import test from 'node:test';
import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import type ButtonPlugin from './ButtonPlugin.js';

function fakePlugin(type: string, caption = 'CAPTION'): ButtonPlugin {
  return {
    type,
    caption,
    command: null,
    create() {
      return { update() {}, destroy() {} };
    },
  };
}

test('register and find return the same plugin', () => {
  const registry = new ButtonPluginRegistry();
  const plugin = fakePlugin('gear');
  registry.register(plugin);
  assert.equal(registry.find('gear'), plugin);
});

test('find returns undefined for an unknown type', () => {
  const registry = new ButtonPluginRegistry();
  registry.register(fakePlugin('gear'));
  assert.equal(registry.find('decouple'), undefined);
  assert.equal(new ButtonPluginRegistry().find('gear'), undefined);
});

test('registering the same type twice throws naming the type and keeps the first plugin', () => {
  const registry = new ButtonPluginRegistry();
  const first = fakePlugin('gear');
  const second = fakePlugin('gear');
  registry.register(first);
  assert.throws(
    () => registry.register(second),
    (error: unknown) => error instanceof Error && error.message.includes('gear'),
  );
  assert.equal(registry.find('gear'), first);
});

test('registering an empty or blank caption throws naming the type and keeps the registry empty', () => {
  const registry = new ButtonPluginRegistry();
  for (const caption of ['', '   ']) {
    assert.throws(
      () => registry.register(fakePlugin('gear', caption)),
      (error: unknown) =>
        error instanceof Error &&
        error.message === 'Button plugin type "gear" needs a non-empty caption.',
    );
  }
  assert.equal(registry.find('gear'), undefined);
});
