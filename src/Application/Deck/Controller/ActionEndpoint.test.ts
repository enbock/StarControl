import assert from 'node:assert/strict';
import test from 'node:test';
import type ActionOutcome from '../../../Core/Actions/ActionOutcome.js';
import type CommandWord from '../../../Core/Actions/CommandWord.js';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type { CommandDispatch } from '../CommandDispatcher/CommandDispatcher.js';
import ActionEndpoint from './ActionEndpoint.js';

class FakeDispatcher implements CommandDispatch {
  readonly commands: CommandWord[] = [];
  private readonly outcome: ActionOutcome;

  constructor(outcome: ActionOutcome = { status: 'accepted' }) {
    this.outcome = outcome;
  }

  async dispatch(command: CommandWord): Promise<ActionOutcome> {
    this.commands.push(command);
    return this.outcome;
  }
}

function request(method: string, body: string, contentType?: string): HttpRequest {
  return {
    method,
    path: '/action',
    headers: contentType === undefined ? {} : { 'content-type': contentType },
    body,
  };
}

function post(body: string, contentType: string = 'application/json'): HttpRequest {
  return request('POST', body, contentType);
}

test('answers 415 for a missing, plain-text or form content type', async () => {
  const dispatcher = new FakeDispatcher();
  const endpoint = new ActionEndpoint(dispatcher);
  const contentTypes = [undefined, 'text/plain', 'application/x-www-form-urlencoded'];

  for (const contentType of contentTypes) {
    const response = await endpoint.handle(request('POST', '{"command":"gear-toggle"}', contentType));

    assert.equal(response.status, 415, `content type ${contentType}`);
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.body, 'Unsupported Media Type');
  }
  assert.deepEqual(dispatcher.commands, []);
});

test('accepts application/json with and without parameters', async () => {
  const dispatcher = new FakeDispatcher();
  const endpoint = new ActionEndpoint(dispatcher);
  const contentTypes = ['application/json', 'application/json; charset=utf-8', ' Application/JSON ; charset=utf-8'];

  for (const contentType of contentTypes) {
    const response = await endpoint.handle(post('{"command":"gear-toggle"}', contentType));

    assert.equal(response.status, 200, `content type ${contentType}`);
  }
  assert.equal(dispatcher.commands.length, contentTypes.length);
});

test('answers 400 for a malformed JSON body or an empty command', async () => {
  const dispatcher = new FakeDispatcher();
  const endpoint = new ActionEndpoint(dispatcher);
  const bodies = ['{not json', '', '[]', '{}', '{"command":""}', '{"command":42}'];

  for (const body of bodies) {
    const response = await endpoint.handle(post(body));

    assert.equal(response.status, 400, `body ${body}`);
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.body, 'Bad request');
  }
  assert.deepEqual(dispatcher.commands, []);
});

test('answers 200 with the encoded accepted outcome and no-store caching', async () => {
  const dispatcher = new FakeDispatcher({ status: 'accepted' });

  const response = await new ActionEndpoint(dispatcher).handle(post('{"command":"gear-toggle"}'));

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.equal(response.body, '{"status":"accepted"}');
});

test('answers 200 with the encoded refused outcome', async () => {
  const dispatcher = new FakeDispatcher({ status: 'refused', reason: 'offline' });

  const response = await new ActionEndpoint(dispatcher).handle(post('{"command":"gear-toggle"}'));

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(response.body, '{"status":"refused","reason":"offline"}');
});

test('answers 405 with Allow POST for a non-POST method', async () => {
  const dispatcher = new FakeDispatcher();
  const endpoint = new ActionEndpoint(dispatcher);

  for (const method of ['GET', 'PUT', 'OPTIONS']) {
    const response = await endpoint.handle(request(method, '{"command":"gear-toggle"}', 'application/json'));

    assert.equal(response.status, 405, method);
    assert.equal(response.headers.Allow, 'POST');
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.body, 'Method not allowed');
  }
  assert.deepEqual(dispatcher.commands, []);
});

test('dispatches the parsed command exactly once', async () => {
  const dispatcher = new FakeDispatcher();
  const endpoint = new ActionEndpoint(dispatcher);

  await endpoint.handle(post('{"command":"decouple-toggle","note":"extra"}'));

  assert.deepEqual(dispatcher.commands, ['decouple-toggle']);
});
