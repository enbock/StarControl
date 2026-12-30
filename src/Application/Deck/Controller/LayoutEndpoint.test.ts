import assert from 'node:assert/strict';
import test from 'node:test';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import type { SlotAssignment } from '../../../Core/Deck/DeckState.js';
import { encodeLayoutDocument } from '../../../Core/Deck/LayoutDocument.js';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import LayoutEndpoint from './LayoutEndpoint.js';
import type { LayoutSave } from './LayoutEndpoint.js';

const SAVE_FAILURE_MESSAGE = 'EACCES: permission denied, rename layout.json.1234.tmp';
const JSON_MEDIA_TYPE = 'application/json';
const WORST_CASE_TYPE = 'operator-mode-quantum-navigation';
const WORST_CASE_DOCUMENT_BYTES = 536;
const MAX_REQUEST_BODY_BYTES = 1024;

class RecordingLayoutSave implements LayoutSave {
  readonly saved: Array<readonly SlotAssignment[]> = [];

  async save(slots: readonly SlotAssignment[]): Promise<void> {
    this.saved.push(slots);
  }
}

class FailingLayoutSave implements LayoutSave {
  async save(): Promise<void> {
    throw new Error(SAVE_FAILURE_MESSAGE);
  }
}

function slotsOf(...assigned: readonly string[]): SlotAssignment[] {
  return [...assigned, ...new Array<SlotAssignment>(DeckLayout.slotCount - assigned.length).fill(null)];
}

function filledSlots(assignment: string): SlotAssignment[] {
  return new Array<SlotAssignment>(DeckLayout.slotCount).fill(assignment);
}

function request(method: string, body: string, contentType?: string): HttpRequest {
  return {
    method,
    path: '/layout',
    headers: contentType === undefined ? {} : { 'content-type': contentType },
    body,
  };
}

function put(body: string, contentType?: string): HttpRequest {
  return request('PUT', body, contentType);
}

function putJson(body: string): HttpRequest {
  return put(body, JSON_MEDIA_TYPE);
}

function encodedLayout(slots: readonly SlotAssignment[]): string {
  return encodeLayoutDocument(slots);
}

test('answers 415 for a missing, plain-text or form content type', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);
  const contentTypes = [undefined, 'text/plain', 'application/x-www-form-urlencoded'];

  for (const contentType of contentTypes) {
    const response = await endpoint.handle(put(encodedLayout(slotsOf()), contentType));

    assert.equal(response.status, 415, `content type ${contentType ?? 'missing'}`);
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.body, 'Unsupported Media Type');
  }
  assert.deepEqual(saver.saved, []);
});

test('accepts application/json with and without parameters', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);
  const contentTypes = ['application/json', 'application/json; charset=utf-8', ' Application/JSON ; charset=utf-8'];

  for (const contentType of contentTypes) {
    const response = await endpoint.handle(put(encodedLayout(slotsOf()), contentType));

    assert.equal(response.status, 200, `content type ${contentType ?? 'missing'}`);
  }
  assert.equal(saver.saved.length, contentTypes.length);
});

test('answers 400 for a malformed JSON body or an invalid layout document', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);
  const bodies = [
    '{not json',
    '',
    '[]',
    '{}',
    JSON.stringify({ slots: [] }),
    JSON.stringify({ slots: new Array<string>(DeckLayout.slotCount - 1).fill('') }),
    JSON.stringify({ slots: slotsOf('Quantum-Travel') }),
  ];

  for (const body of bodies) {
    const response = await endpoint.handle(putJson(body));

    assert.equal(response.status, 400, `body ${body}`);
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.body, 'Bad request');
  }
  assert.deepEqual(saver.saved, []);
});

test('saves the parsed slots and answers 200 with the encoded layout and no-store caching', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);
  const slots = slotsOf('gear-toggle', 'quantum-travel');

  const response = await endpoint.handle(putJson(JSON.stringify({ slots }, null, 2)));

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.equal(response.body, encodedLayout(slots));
  assert.deepEqual(saver.saved, [slots]);
});

test('passes unknown kebab-case ids through without an allowlist', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);
  const slots = slotsOf('not-a-known-type');

  const response = await endpoint.handle(putJson(encodedLayout(slots)));

  assert.equal(response.status, 200);
  assert.equal(response.body, encodedLayout(slots));
  assert.deepEqual(saver.saved, [slots]);
});

test('answers 500 Internal error without leaking the failure when the save rejects', async () => {
  const endpoint = new LayoutEndpoint(new FailingLayoutSave());

  const response = await endpoint.handle(putJson(encodedLayout(slotsOf('gear-toggle'))));

  assert.equal(response.status, 500);
  assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
  assert.equal(response.body, 'Internal error');
  assert.ok(!response.body.includes(SAVE_FAILURE_MESSAGE));
});

test('answers 405 with Allow PUT and no CORS headers for a non-PUT method', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);

  for (const method of ['GET', 'POST', 'OPTIONS', 'DELETE']) {
    const response = await endpoint.handle(request(method, encodedLayout(slotsOf()), 'application/json'));

    assert.equal(response.status, 405, method);
    assert.equal(response.headers.Allow, 'PUT');
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.body, 'Method not allowed');
    for (const name of Object.keys(response.headers)) {
      assert.ok(!name.toLowerCase().startsWith('access-control-'), `${method} header ${name}`);
    }
  }
  assert.deepEqual(saver.saved, []);
});

test('encodes the worst-case layout document to fewer than 1024 bytes', async () => {
  const saver = new RecordingLayoutSave();
  const endpoint = new LayoutEndpoint(saver);
  const slots = filledSlots(WORST_CASE_TYPE);
  const document = encodedLayout(slots);

  assert.equal(new TextEncoder().encode(document).length, WORST_CASE_DOCUMENT_BYTES);
  assert.ok(WORST_CASE_DOCUMENT_BYTES < MAX_REQUEST_BODY_BYTES);

  const response = await endpoint.handle(putJson(document));

  assert.equal(response.status, 200);
  assert.equal(response.body, document);
  assert.deepEqual(saver.saved, [slots]);
});
