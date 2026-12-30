import assert from 'node:assert/strict';
import test from 'node:test';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import type WebAssets from '../../../Core/Web/WebAssets.js';
import type { WebAsset } from '../../../Core/Web/WebAssets.js';
import DeckRequestRouter from './DeckRequestRouter.js';

class FakeWebAssets implements WebAssets {
  readonly requestedPaths: string[] = [];
  private readonly assets: ReadonlyMap<string, WebAsset>;

  constructor(assets: ReadonlyMap<string, WebAsset>) {
    this.assets = assets;
  }

  async readAsset(path: string): Promise<WebAsset | undefined> {
    this.requestedPaths.push(path);
    return this.assets.get(path);
  }
}

class FakeActionEndpoint implements HttpRequestHandler {
  readonly requests: HttpRequest[] = [];

  async handle(request: HttpRequest): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    this.requests.push(request);
    return {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: '{"status":"accepted"}',
    };
  }
}

class FakeLayoutEndpoint implements HttpRequestHandler {
  readonly requests: HttpRequest[] = [];

  async handle(request: HttpRequest): Promise<{ status: number; headers: Record<string, string>; body: string }> {
    this.requests.push(request);
    if (request.method !== 'PUT') {
      return {
        status: 405,
        headers: { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'PUT' },
        body: 'Method not allowed',
      };
    }
    return {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
      body: '{"slots":[]}',
    };
  }
}

function request(method: string, path: string): HttpRequest {
  return { method, path, headers: {}, body: '' };
}

function createAsset(contentType: string, content: string): WebAsset {
  return { contentType, body: new TextEncoder().encode(content) };
}

interface RouterFixture {
  readonly router: DeckRequestRouter;
  readonly assets: FakeWebAssets;
  readonly actionEndpoint: FakeActionEndpoint;
  readonly layoutEndpoint: FakeLayoutEndpoint;
  readonly indexAsset: WebAsset;
}

function createRouter(): RouterFixture {
  const indexAsset = createAsset('text/html; charset=utf-8', '<!doctype html>');
  const scriptAsset = createAsset('text/javascript; charset=utf-8', 'export {};');
  const assets = new FakeWebAssets(
    new Map([
      ['index.html', indexAsset],
      ['deck.js', scriptAsset],
    ]),
  );
  const actionEndpoint = new FakeActionEndpoint();
  const layoutEndpoint = new FakeLayoutEndpoint();
  return {
    router: new DeckRequestRouter(assets, actionEndpoint, layoutEndpoint),
    assets,
    actionEndpoint,
    layoutEndpoint,
    indexAsset,
  };
}

test('serves the index asset for the root path with its content type', async () => {
  const { router, assets, actionEndpoint, indexAsset } = createRouter();

  const response = await router.handle(request('GET', '/'));

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'text/html; charset=utf-8');
  assert.deepEqual(response.body, indexAsset.body);
  assert.deepEqual(assets.requestedPaths, ['index.html']);
  assert.deepEqual(actionEndpoint.requests, []);
});

test('serves a named asset without the leading slash', async () => {
  const { router, assets } = createRouter();

  const response = await router.handle(request('GET', '/deck.js'));

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'text/javascript; charset=utf-8');
  assert.deepEqual(assets.requestedPaths, ['deck.js']);
});

test('answers 404 as plain text for a missing asset', async () => {
  const { router, assets } = createRouter();

  const response = await router.handle(request('GET', '/missing.js'));

  assert.equal(response.status, 404);
  assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
  assert.equal(response.body, 'Not found');
  assert.deepEqual(assets.requestedPaths, ['missing.js']);
});

test('answers 405 with Allow GET for a non-GET method', async () => {
  const { router, assets, actionEndpoint } = createRouter();

  const response = await router.handle(request('POST', '/'));

  assert.equal(response.status, 405);
  assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
  assert.equal(response.headers.Allow, 'GET');
  assert.equal(response.body, 'Method not allowed');
  assert.deepEqual(assets.requestedPaths, []);
  assert.deepEqual(actionEndpoint.requests, []);
});

test('delegates POST on the action path to the action endpoint', async () => {
  const { router, assets, actionEndpoint } = createRouter();
  const actionRequest: HttpRequest = {
    method: 'POST',
    path: '/action',
    headers: { 'content-type': 'application/json' },
    body: '{"command":"gear-toggle"}',
  };

  const response = await router.handle(actionRequest);

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(response.body, '{"status":"accepted"}');
  assert.deepEqual(actionEndpoint.requests, [actionRequest]);
  assert.deepEqual(assets.requestedPaths, []);
});

test('delegates PUT on the layout path to the layout endpoint', async () => {
  const { router, assets, actionEndpoint, layoutEndpoint } = createRouter();
  const layoutRequest: HttpRequest = {
    method: 'PUT',
    path: '/layout',
    headers: { 'content-type': 'application/json' },
    body: '{"slots":[]}',
  };

  const response = await router.handle(layoutRequest);

  assert.equal(response.status, 200);
  assert.equal(response.headers['Content-Type'], 'application/json; charset=utf-8');
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.equal(response.body, '{"slots":[]}');
  assert.deepEqual(layoutEndpoint.requests, [layoutRequest]);
  assert.deepEqual(assets.requestedPaths, []);
  assert.deepEqual(actionEndpoint.requests, []);
});

test('delegates non-PUT methods on the layout path to the layout endpoint', async () => {
  const { router, assets, actionEndpoint, layoutEndpoint } = createRouter();

  for (const method of ['GET', 'POST', 'OPTIONS']) {
    const response = await router.handle(request(method, '/layout'));

    assert.equal(response.status, 405, method);
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.headers.Allow, 'PUT');
    assert.equal(response.headers['Access-Control-Allow-Origin'], undefined);
    assert.equal(response.body, 'Method not allowed');
  }
  assert.deepEqual(
    layoutEndpoint.requests.map((received) => received.method),
    ['GET', 'POST', 'OPTIONS'],
  );
  assert.deepEqual(assets.requestedPaths, []);
  assert.deepEqual(actionEndpoint.requests, []);
});

test('answers 405 with Allow POST for GET or OPTIONS on the action path', async () => {
  const { router, assets, actionEndpoint } = createRouter();

  for (const method of ['GET', 'OPTIONS']) {
    const response = await router.handle(request(method, '/action'));

    assert.equal(response.status, 405, method);
    assert.equal(response.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(response.headers.Allow, 'POST');
    assert.equal(response.headers['Access-Control-Allow-Origin'], undefined);
    assert.equal(response.body, 'Method not allowed');
  }
  assert.deepEqual(actionEndpoint.requests, []);
  assert.deepEqual(assets.requestedPaths, []);
});
