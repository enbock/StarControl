import assert from 'node:assert/strict';
import test from 'node:test';
import createRequestArt, {
  REQUEST_ART_GLYPH_TAG_NAME,
  REQUEST_ART_TAG_NAME,
} from './requestArt.js';

class FakeElement {
  readonly tagName: string;
  readonly attributes = new Map<string, string>();
  readonly children: (FakeElement | string)[] = [];

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  append(...nodes: (FakeElement | string)[]): void {
    this.children.push(...nodes);
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
}

function withFakeDocument(run: (createdTags: string[]) => void): void {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const createdTags: string[] = [];
  Object.defineProperty(globalThis, 'document', {
    value: {
      createElement(tagName: string): FakeElement {
        createdTags.push(tagName);
        return new FakeElement(tagName);
      },
    },
    configurable: true,
    writable: true,
  });
  try {
    run(createdTags);
  } finally {
    if (previous === undefined) {
      Reflect.deleteProperty(globalThis, 'document');
    } else {
      Object.defineProperty(globalThis, 'document', previous);
    }
  }
}

function fake(element: HTMLElement): FakeElement {
  return element as unknown as FakeElement;
}

test('creates a request-art element with one hidden request-art-glyph child', () => {
  withFakeDocument((createdTags) => {
    const art = fake(createRequestArt());
    assert.equal(REQUEST_ART_TAG_NAME, 'request-art');
    assert.equal(REQUEST_ART_GLYPH_TAG_NAME, 'request-art-glyph');
    assert.equal(art.tagName, REQUEST_ART_TAG_NAME);
    assert.deepEqual(art.attributes, new Map());
    assert.equal(art.children.length, 1);
    const glyph = art.children[0];
    assert.equal(glyph instanceof FakeElement, true);
    if (!(glyph instanceof FakeElement)) {
      throw new Error('The request art child is not an element.');
    }
    assert.equal(glyph.tagName, REQUEST_ART_GLYPH_TAG_NAME);
    assert.equal(glyph.attributes.get('aria-hidden'), 'true');
    assert.deepEqual(glyph.children, []);
    assert.deepEqual(createdTags, [REQUEST_ART_TAG_NAME, REQUEST_ART_GLYPH_TAG_NAME]);
  });
});

test('removes the fake document after building the request art', () => {
  withFakeDocument(() => {
    createRequestArt();
    assert.equal(Object.hasOwn(globalThis, 'document'), true);
  });
  assert.equal(Object.hasOwn(globalThis, 'document'), false);
});
