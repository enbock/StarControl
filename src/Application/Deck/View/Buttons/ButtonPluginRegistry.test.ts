import assert from 'node:assert/strict';
import test from 'node:test';
import ButtonPluginRegistry from './ButtonPluginRegistry.js';
import type ButtonPlugin from './ButtonPlugin.js';
import type { OfflineArt } from './ButtonPlugin.js';

interface FakePluginFields {
  readonly caption?: string;
  readonly title?: string;
  readonly icon?: string | null;
  readonly offlineArt?: unknown;
}

function fakePlugin(type: string, fields: FakePluginFields = {}): ButtonPlugin {
  return {
    type,
    caption: fields.caption ?? 'CAPTION',
    title: fields.title ?? 'TITLE',
    icon: fields.icon ?? null,
    offlineArt: ('offlineArt' in fields ? fields.offlineArt : null) as OfflineArt | null,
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
      () => registry.register(fakePlugin('gear', { caption })),
      (error: unknown) =>
        error instanceof Error &&
        error.message === 'Button plugin type "gear" needs a non-empty caption.',
    );
  }
  assert.equal(registry.find('gear'), undefined);
});

test('registering an empty or blank title throws naming the type and keeps the registry empty', () => {
  const registry = new ButtonPluginRegistry();
  for (const title of ['', '   ']) {
    assert.throws(
      () => registry.register(fakePlugin('gear', { title })),
      (error: unknown) =>
        error instanceof Error &&
        error.message === 'Button plugin type "gear" needs a non-empty title.',
    );
  }
  assert.equal(registry.find('gear'), undefined);
});

test('registering an empty or blank icon throws naming the type and keeps the registry empty', () => {
  const registry = new ButtonPluginRegistry();
  for (const icon of ['', '   ']) {
    assert.throws(
      () => registry.register(fakePlugin('gear', { icon })),
      (error: unknown) =>
        error instanceof Error &&
        error.message === 'Button plugin type "gear" needs a non-empty icon.',
    );
  }
  assert.equal(registry.find('gear'), undefined);
});

test('registers a glyph offline art and a fuel-arc offline art', () => {
  const registry = new ButtonPluginRegistry();
  const glyph = fakePlugin('glyph', {
    offlineArt: { kind: 'glyph', icon: 'icon_common_mode_scm_fly.svg' },
  });
  const fuelArc = fakePlugin('fuel-arc', { offlineArt: { kind: 'fuel-arc' } });
  registry.register(glyph);
  registry.register(fuelArc);
  assert.equal(registry.find('glyph'), glyph);
  assert.equal(registry.find('fuel-arc'), fuelArc);
});

test('registering an invalid offline art throws naming the type and keeps the registry empty', () => {
  const invalidArts: readonly unknown[] = [
    { kind: 'glyph', icon: '' },
    { kind: 'glyph', icon: 'foo bar.svg' },
    { kind: 'glyph', icon: '../x.svg' },
    { kind: 'glyph', icon: 'no-extension' },
    { kind: 'glyph', icon: 'Icon_Upper.svg' },
    { kind: 'glyph', icon: 42 },
    { kind: 'glyph' },
    { kind: 'other' },
    'icon_common_mode_scm_fly.svg',
    42,
    undefined,
  ];
  for (const offlineArt of invalidArts) {
    const registry = new ButtonPluginRegistry();
    assert.throws(
      () => registry.register(fakePlugin('gear', { offlineArt })),
      (error: unknown) =>
        error instanceof Error &&
        error.message === 'Button plugin type "gear" needs a valid offline art.',
    );
    assert.equal(registry.find('gear'), undefined);
  }
});

test('plugins lists the registered plugins in registration order', () => {
  const registry = new ButtonPluginRegistry();
  const zeta = fakePlugin('zeta');
  const alpha = fakePlugin('alpha', { icon: 'icon_common_mode_scm_fly.svg' });
  const mid = fakePlugin('mid');
  registry.register(zeta);
  registry.register(alpha);
  registry.register(mid);
  assert.deepEqual(registry.plugins(), [zeta, alpha, mid]);
});

test('plugins returns a fresh array each call and mutating it leaves the registry untouched', () => {
  const registry = new ButtonPluginRegistry();
  const first = fakePlugin('first');
  const second = fakePlugin('second');
  registry.register(first);
  registry.register(second);
  const listed = registry.plugins() as ButtonPlugin[];
  listed.push(fakePlugin('intruder'));
  assert.deepEqual(registry.plugins(), [first, second]);
  assert.notEqual(registry.plugins(), registry.plugins());
});
