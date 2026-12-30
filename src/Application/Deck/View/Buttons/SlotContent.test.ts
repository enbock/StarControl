import assert from 'node:assert/strict';
import test from 'node:test';
import type ButtonPlugin from './ButtonPlugin.js';
import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import resolveSlotContent from './SlotContent.js';

function fakePlugin(type: string): ButtonPlugin {
  return {
    type,
    caption: 'CAPTION',
    title: 'TITLE',
    icon: null,
    offlineArt: null,
    command: null,
    create() {
      return { update() {}, destroy() {} };
    },
  };
}

test('a null assignment resolves to a placeholder', () => {
  const registry = new ButtonPluginRegistry();
  registry.register(fakePlugin('gear'));
  assert.deepEqual(resolveSlotContent(null, registry), { kind: 'placeholder' });
});

test('an unknown type resolves to a placeholder', () => {
  const registry = new ButtonPluginRegistry();
  registry.register(fakePlugin('gear'));
  assert.deepEqual(resolveSlotContent('decouple', registry), { kind: 'placeholder' });
  assert.deepEqual(resolveSlotContent('gear', new ButtonPluginRegistry()), { kind: 'placeholder' });
});

test('a registered type resolves to a button with that plugin', () => {
  const registry = new ButtonPluginRegistry();
  const plugin = fakePlugin('gear');
  registry.register(plugin);
  assert.deepEqual(resolveSlotContent('gear', registry), { kind: 'button', plugin });
});
