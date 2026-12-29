import assert from 'node:assert/strict';
import test from 'node:test';
import createButtonFace, {
  BUTTON_FACE_CAPTION_TAG_NAME,
  BUTTON_FACE_CONTENT_TAG_NAME,
  BUTTON_FACE_TAG_NAME,
  BUTTON_FACE_VALUE_TAG_NAME,
  FACE_STATE_ATTRIBUTE,
  FACE_TEXT_SEPARATOR,
  setFaceValues,
} from './ButtonFace.js';

class FakeElement {
  readonly tagName: string;
  readonly attributes = new Map<string, string>();
  readonly children: (FakeElement | string)[] = [];
  textContent = '';
  type = '';

  constructor(tagName: string) {
    this.tagName = tagName;
  }

  append(...nodes: (FakeElement | string)[]): void {
    this.children.push(...nodes);
  }

  replaceChildren(...nodes: (FakeElement | string)[]): void {
    this.children.splice(0, this.children.length, ...nodes);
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

function childElement(element: FakeElement, index: number): FakeElement {
  const child = element.children[index];
  if (!(child instanceof FakeElement)) {
    throw new Error(`Child ${index} of <${element.tagName}> is not an element.`);
  }
  return child;
}

test('rejects a blank caption without creating an element', () => {
  withFakeDocument((createdTags) => {
    for (const caption of ['', '   ']) {
      assert.throws(
        () => createButtonFace({ caption, interactive: false }),
        (error: unknown) =>
          error instanceof Error && error.message === 'A button face needs a non-empty caption.',
      );
    }
    assert.deepEqual(createdTags, []);
  });
});

test('an interactive face root is a button of type button and a display-only root is a button-face', () => {
  withFakeDocument(() => {
    const interactive = fake(createButtonFace({ caption: 'GEAR', interactive: true }).root);
    assert.equal(interactive.tagName, 'button');
    assert.equal(interactive.type, 'button');

    const displayOnly = fake(createButtonFace({ caption: 'QDRIVE', interactive: false }).root);
    assert.equal(displayOnly.tagName, BUTTON_FACE_TAG_NAME);
    assert.equal(displayOnly.type, '');
  });
});

test('a face holds the caption, a white-space separator and the content element', () => {
  withFakeDocument(() => {
    const face = createButtonFace({ caption: 'QDRIVE', interactive: false });
    const root = fake(face.root);
    assert.equal(FACE_TEXT_SEPARATOR, ' ');
    assert.equal(root.children.length, 3);
    const caption = childElement(root, 0);
    assert.equal(caption.tagName, BUTTON_FACE_CAPTION_TAG_NAME);
    assert.equal(caption.textContent, 'QDRIVE');
    assert.equal(root.children[1], FACE_TEXT_SEPARATOR);
    assert.equal(root.children[2], fake(face.content));
    assert.equal(fake(face.content).tagName, BUTTON_FACE_CONTENT_TAG_NAME);
    assert.equal(root.attributes.has(FACE_STATE_ATTRIBUTE), false);
  });
});

test('setState writes data-state on the face root', () => {
  withFakeDocument(() => {
    const face = createButtonFace({ caption: 'QDRIVE', interactive: false });
    face.setState('traveling');
    assert.equal(fake(face.root).attributes.get(FACE_STATE_ATTRIBUTE), 'traveling');
    face.setState('off');
    assert.equal(fake(face.root).attributes.get(FACE_STATE_ATTRIBUTE), 'off');
  });
});

test('setFaceValues writes one value element per line with a separator only between lines', () => {
  withFakeDocument(() => {
    const face = createButtonFace({ caption: 'QDRIVE', interactive: false });
    const content = fake(face.content);

    setFaceValues(face.content, ['0:42', '8.39 Gm']);
    assert.equal(content.children.length, 3);
    const first = childElement(content, 0);
    assert.equal(first.tagName, BUTTON_FACE_VALUE_TAG_NAME);
    assert.equal(first.textContent, '0:42');
    assert.equal(content.children[1], FACE_TEXT_SEPARATOR);
    assert.equal(childElement(content, 2).textContent, '8.39 Gm');

    setFaceValues(face.content, ['OFF']);
    assert.equal(content.children.length, 1);
    assert.equal(childElement(content, 0).textContent, 'OFF');

    setFaceValues(face.content, ['—', 'second', 'third']);
    assert.equal(content.children.length, 5);
    assert.equal(childElement(content, 0).textContent, '—');
    assert.equal(content.children[1], FACE_TEXT_SEPARATOR);
    assert.equal(childElement(content, 2).textContent, 'second');
    assert.equal(content.children[3], FACE_TEXT_SEPARATOR);
    assert.equal(childElement(content, 4).textContent, 'third');

    setFaceValues(face.content, []);
    assert.deepEqual(content.children, []);
  });
});
