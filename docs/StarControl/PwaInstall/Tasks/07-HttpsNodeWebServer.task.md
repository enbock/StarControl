# Task 07 - HTTPS in NodeWebServer

Contract version: v1

## Dependencies

- Task 05 (`Tasks/05-TlsConfigAndCredentials.task.md`): `TlsCredentials` and `loadTlsCredentials` in `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts` (`TlsCredentials = { readonly cert: string; readonly key: string }`), and the committed fixture `test/fixtures/tls/` (`cert.pem`: self-signed ECDSA P-256, `CN=StarControl Test`, SAN `DNS:localhost, DNS:deck.test, IP:127.0.0.1, IP:::1`; `key.pem`: its key; `other-key.pem`: Task 05's mismatch fixture, not used by this task).
- Task 06 (`Tasks/06-SchemeAwareAdmission.task.md`): `isAdmittedWebRequest(request, options = { scheme: 'http' })` with the exported `WebRequestScheme` and `WebRequestAdmissionOptions` (`{ readonly scheme: WebRequestScheme; readonly checkHost?: (hostname: string) => boolean }`) from `./WebRequestAdmission.js`. This task relies on its `https` semantics: an `https:` origin is required, default port 443, a non-local host name is admitted only when `checkHost(hostname) === true`, `checkHost` is consulted only in `https` mode and only for a non-local host name, and a trailing-dot host name is not matched by `X509Certificate.checkHost`.
- State at the time of writing: neither Task 05 nor Task 06 is in the source tree yet (`TlsCredentials.ts` and `test/fixtures/tls/` do not exist; `WebRequestAdmission.ts` still takes one argument). Task 07 starts only after both are committed; if either prerequisite is missing, stop and report to the Technical Architect instead of creating it here.
- Reference only (read, do not modify): `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md` ("`NodeWebServer` with TLS", "Request admission over HTTPS (`WebRequestAdmission.ts`)", "Test strategy", "What stays the same", "Decisions and rejected alternatives") and `HttpsServing.story.md` (AC 1, AC 3, AC 5).

## Size

M - one existing server file (`NodeWebServer.ts`, 267 lines) changes in four places (option, server union type, admission-options builder, request and upgrade call sites) and one new integration test file with eight `node:test` cases over a real HTTPS server; no new dependency, no wiring outside the server.

## Progress

- [x] Done (2026-12-30)

## Goal

Serve the deck over HTTPS when `NodeWebServerOptions.tls` is passed, per the architecture section "`NodeWebServer` with TLS": `start()` creates an `https.Server` from the `cert`/`key` PEM texts instead of an `http.Server`; the admission configuration is built once per `start()` (no `tls`: `{ scheme: 'http' }`; with `tls`: `{ scheme: 'https', checkHost }` from the leaf certificate's SAN entries) and passed as an argument to **both** the normal request path and the WebSocket `upgrade` path, so `https://` origins, loopback/IP hosts and certificate-covered host names are admitted over TLS and nothing else. Without `tls` the server is byte-for-byte today's plain HTTP server. The new `NodeWebServer.tls.test.ts` proves requests, `wss://`, origins, certificate host names, the plain-HTTP fallback and `stop()` against a real server on `127.0.0.1:0`.

Out of scope: no `ServerMain` wiring or startup lines (Task 08), no change to `TlsCredentials.ts`, `WebRequestAdmission.ts`, `ServerConfig.ts`, `StateStreamHandler`, `DeckRequestRouter` or any endpoint, no CORS headers, no `Strict-Transport-Security` header, no HTTP-to-HTTPS redirect, no second listener, no new dependency, no change to any browser asset or test server.

## Files to create / change

- modify `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`
- create `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.ts`

## Implementation instructions

### `NodeWebServer.ts` (modify)

Placement: stays in `Infrastructure/Deck/NodeWebServer/`; it imports only Node builtins (`node:http`, `node:https`, `node:crypto`), `ws`, the existing `Core/Web` types, and its Infrastructure neighbours (`NodeStateSocket.js`, `TlsCredentials.js`, `WebRequestAdmission.js`). No Core, Application or browser file is touched. No comments anywhere in the file.

**Imports.** Add exactly these four lines to the existing import block (keep the existing imports unchanged; order the Node builtins together):

```ts
import https from 'node:https';
import { X509Certificate } from 'node:crypto';
import type { TlsCredentials } from './TlsCredentials.js';
import type { WebRequestAdmissionOptions } from './WebRequestAdmission.js';
```

`https` is a default import (as `http` already is), `X509Certificate` is a value import (`new X509Certificate(...)`), the two types are `import type` (`verbatimModuleSyntax` is on), and the relative imports carry the `.js` extension. `isAdmittedWebRequest` stays the existing default import.

**Option contract.** `NodeWebServerOptions` gains one optional field as its last property:

```ts
export interface NodeWebServerOptions {
  readonly host: string;
  readonly port: number;
  readonly requestHandler: HttpRequestHandler;
  readonly socketListener: StateSocketListener;
  readonly maxStateClients?: number;
  readonly tls?: TlsCredentials;
}
```

Nothing else in the interface changes; `maxStateClients` validation in the constructor is unchanged; the constructor does no certificate work.

**Server field.** Type it as the explicit union required by the architecture:

```ts
private server: http.Server | https.Server | undefined;
```

Both members expose `listen`, `address`, `close`, `closeAllConnections` and the `error`, `listening`, `upgrade` events, so `readPort()`, `stop()` and the error/listening handlers stay as they are.

**Admission options builder.** Add one module-private helper (the name is free; suggested `admissionOptionsFor`):

```ts
function admissionOptionsFor(tls: TlsCredentials | undefined): WebRequestAdmissionOptions {
  if (tls === undefined) {
    return { scheme: 'http' };
  }
  const certificate = new X509Certificate(tls.cert);
  return {
    scheme: 'https',
    checkHost: (hostname) => certificate.checkHost(hostname, { subject: 'never' }) !== undefined,
  };
}
```

Rules:
- Called exactly once per `start()`, before the server is created and before `this.server` is assigned; the one `X509Certificate` instance and the one options object are shared by every request and every upgrade for that server instance's lifetime (not per request, not in the constructor).
- With `tls`: `scheme: 'https'`, and `checkHost` checks the leaf certificate's **SAN entries only** (`{ subject: 'never' }`; the CN is never accepted) and returns a strict boolean. There is no `checkIP` call and no `localhost`/IP special case here: Task 06's admission already admits `localhost` and IP literals as local and consults `checkHost` only in `https` mode for a non-local host name; the forwarder just answers whether the certificate covers the name.
- Without `tls`: the literal `{ scheme: 'http' }` object - the same value as Task 06's default. Do not pass `undefined` or rely on the default parameter at the call sites, and do not use a shared mutable field or a getter: the same local `admissionOptions` value is passed explicitly into both paths.
- No `try`/`catch`: `loadTlsCredentials` (Task 05) already validated the pair before `NodeWebServer` sees the credentials; a malformed certificate is not handled here. `new X509Certificate(tls.cert)` parses the first certificate of a chain PEM.

**`start()`.** Keep the existing method body except for the options builder, the server creation and the two calls:

```ts
start(): Promise<void> {
  const tls = this.options.tls;
  const admissionOptions = admissionOptionsFor(tls);
  const handleRequest = (request: IncomingMessage, response: ServerResponse): void => {
    this.answer(request, response, admissionOptions);
  };
  const server = tls === undefined
    ? http.createServer(handleRequest)
    : https.createServer({ cert: tls.cert, key: tls.key }, handleRequest);
  const webSocketServer = new WebSocketServer({ noServer: true, maxPayload: STATE_MAX_PAYLOAD_BYTES });
  server.on('upgrade', (request, socket, head) => {
    this.upgrade(webSocketServer, request, socket, head, admissionOptions);
  });
  this.server = server;
  this.webSocketServer = webSocketServer;
  return new Promise<void>((resolve, reject) => {
    const handleError = (error: Error): void => {
      server.off('listening', handleListening);
      this.server = undefined;
      this.webSocketServer = undefined;
      reject(error);
    };
    const handleListening = (): void => {
      server.off('error', handleError);
      resolve();
    };
    server.once('error', handleError);
    server.once('listening', handleListening);
    server.listen({ host: this.options.host, port: this.options.port });
  });
}
```

Rules:
- No `tls`: exactly today's `http.createServer(handler)` path - plain HTTP, identical behaviour.
- With `tls`: `https.createServer({ cert: tls.cert, key: tls.key }, handler)` with only `cert` and `key`, used unchanged as returned by `loadTlsCredentials` (no trimming, no re-encoding, no other TLS option such as `ca`, `requestCert`, `minVersion`, ALPN).
- `WebSocketServer({ noServer: true, maxPayload: STATE_MAX_PAYLOAD_BYTES })` is unchanged; the `upgrade` event fires after TLS termination, so `handleUpgrade`, `attachWebSocket`, `maxStateClients` and the 503 answer stay exactly as they are.
- The same `admissionOptions` value goes to the request listener and to the upgrade listener. A `wss://` upgrade that received `{ scheme: 'http' }` would answer 403 for an `https:` origin and for a certificate host name - both call sites must receive the built value.

**`upgrade`, `answer`, `respond`.** Thread the options as an argument - no field, no closure over `this.options.tls` inside the methods:

```ts
private upgrade(
  webSocketServer: WebSocketServer,
  request: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  admissionOptions: WebRequestAdmissionOptions,
): void
```
- `upgrade`: only change `isAdmittedWebRequest(request)` to `isAdmittedWebRequest(request, admissionOptions)`; the path check (`pathnameOf(request.url) !== STATE_STREAM_PATH` → `socket.destroy()`), the 403 `FORBIDDEN_RESPONSE` write, the `maxStateClients` 503 check, `handleUpgrade` and `attachWebSocket` are unchanged.

```ts
private answer(request: IncomingMessage, response: ServerResponse, admissionOptions: WebRequestAdmissionOptions): void
private async respond(request: IncomingMessage, response: ServerResponse, admissionOptions: WebRequestAdmissionOptions): Promise<void>
```
- `answer` forwards `admissionOptions` to `respond` and keeps the `.catch(() => response.destroy())`.
- `respond`: only change `isAdmittedWebRequest(request)` to `isAdmittedWebRequest(request, admissionOptions)`; the 403 `textAnswer(FORBIDDEN_STATUS, FORBIDDEN_BODY)`, `readRequestBody`, the 413 answer with `request.destroy()`, the `aborted` destroy and `createAnswer` are unchanged.
- `createAnswer(request, body)` is unchanged (it does not call admission).

**Unchanged parts (do not edit):** `readPort()`, `stop()` (including `stopWebSocketServer`, `server.close` and `server.closeAllConnections()`), all module constants, `pathnameOf`/`REQUEST_BASE` (`http://localhost` is only a URL parse base for the request target and header checks, not a connection scheme), `isPositiveInteger`, `readRequestBody` and its limits, `toHttpRequest`, `stringHeaders`, `textAnswer`, `payloadTooLargeAnswer`, `writeAnswer`, `NodeStateSocket`, the 403/413/500/503 statuses and bodies, the response headers (no CORS, no `Strict-Transport-Security`), no redirect, no second listener.

**Edge rules:**
- A plain `http://` request to the TLS port fails in the TLS handshake (no HTTP answer) - intended. Do not add a plain HTTP listener beside the TLS one and do not install a `tlsClientError` handler that writes an HTTP response.
- `readPort()` and `stop()` work on both server kinds through the union; `stop()` after a TLS server with open `wss` clients terminates them through `stopWebSocketServer` and `closeAllConnections()` as today.
- `start()` without `tls` must keep every existing test in `NodeWebServer.test.ts`, `NodeWebServer.stream.test.ts`, `NodeWebServer.layout.test.ts` and `NodeWebServer.action.test.ts` green unchanged (they construct `NodeWebServer` without `tls`).

### `NodeWebServer.tls.test.ts` (new)

Placement and wiring: beside `NodeWebServer.ts`; compiled by `tsconfig.json` (`include: ["src"]`) to `build/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.js` and run by `node --test "build/**/*.test.js"` with the repository root as `process.cwd()`. Node 24 and the project's strict settings apply (`strict`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, NodeNext `.js` relative imports). No comments, no `test.skip`, no `test.only`, no `test.fixme`, no fixture writes, no fixed port (every server uses `host: '127.0.0.1'`, `port: 0` and `server.readPort()`; no Playwright server port 8429-8438 appears).

**Imports:**

```ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { WebSocket as WsClient } from 'ws';
import type { ClientOptions } from 'ws';
import StateStreamHandler from '../../../Application/Deck/Controller/StateStreamHandler.js';
import StateMessageCodec from '../../../Application/Deck/StateMessageCodec/StateMessageCodec.js';
import DeckLayout from '../../../Core/Deck/DeckLayout.js';
import DeckStateStore from '../../../Core/Deck/DeckStateStore.js';
import type HttpRequest from '../../../Core/Web/HttpRequest.js';
import type HttpRequestHandler from '../../../Core/Web/HttpRequestHandler.js';
import NodeWebServer from './NodeWebServer.js';
import loadTlsCredentials, { type TlsCredentials } from './TlsCredentials.js';
```

All `wss` clients use `WsClient` (`WebSocket` from `ws`), never the global `WebSocket`, because `unexpected-response` is a `ws` event. `loadTlsCredentials` is the default export of `./TlsCredentials.js`; the inline `type TlsCredentials` import compiles under `verbatimModuleSyntax`.

**File-level constants:**

```ts
const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 10_000 };
const FIXTURE_DIRECTORY = path.resolve(process.cwd(), 'test/fixtures/tls');
const CERT_FILE = path.join(FIXTURE_DIRECTORY, 'cert.pem');
const KEY_FILE = path.join(FIXTURE_DIRECTORY, 'key.pem');
const CERT = readFileSync(CERT_FILE, 'utf8');
const TLS_CREDENTIALS: TlsCredentials = loadTlsCredentials({ certFile: CERT_FILE, keyFile: KEY_FILE });
const PROBE_PATH = '/probe';
const PROBE_BODY = 'probe ok';
const STATE_PATH = '/state';
const OK_STATUS = 200;
const FORBIDDEN_STATUS = 403;
const SLOT_COUNT = DeckLayout.slotCount;
const DECK_HOST = 'deck.test';
const OTHER_HOST = 'other.test';
const EVIL_ORIGIN = 'https://evil.example';
const HANDSHAKE_FAILURE_CODE = 'DEPTH_ZERO_SELF_SIGNED_CERT';
```

`CERT` is the PEM text read with `readFileSync(..., 'utf8')` and is the `ca` of every trusting client; `TLS_CREDENTIALS` comes from Task 05's `loadTlsCredentials` (never hand-build `{ cert, key }` in the test). The fixture files are only read. `other-key.pem` is not used by this task.

**Test server helper:**

```ts
interface TestServer {
  readonly server: NodeWebServer;
  readonly port: number;
  readonly received: HttpRequest[];
}

function recordingHandler(received: HttpRequest[]): HttpRequestHandler {
  return {
    handle: async (request) => {
      received.push(request);
      return { status: OK_STATUS, headers: { 'Content-Type': 'text/plain; charset=utf-8' }, body: PROBE_BODY };
    },
  };
}

function onlyReceived(received: readonly HttpRequest[]): HttpRequest {
  assert.equal(received.length, 1);
  const request = received[0];
  assert.ok(request !== undefined);
  return request;
}

async function startServer(t: TestContext, tlsCredentials?: TlsCredentials): Promise<TestServer> {
  const received: HttpRequest[] = [];
  const server = new NodeWebServer({
    host: TEST_HOST,
    port: 0,
    requestHandler: recordingHandler(received),
    socketListener: new StateStreamHandler(new DeckStateStore(), new StateMessageCodec()),
    ...(tlsCredentials === undefined ? {} : { tls: tlsCredentials }),
  });
  await server.start();
  t.after(() => server.stop());
  const port = server.readPort();
  return { server, port, received };
}
```

The socket listener must be a real `StateStreamHandler` over a fresh `DeckStateStore` and `StateMessageCodec`, so a connected `wss` client immediately receives the state snapshot (`StateStreamHandler.opened` sends `codec.encode(store.readState())`). `startServer(t)` without credentials is the plain-HTTP server; `startServer(t, TLS_CREDENTIALS)` is the TLS server. `t.after(() => server.stop())` is the cleanup (safe to call twice); a test that stops explicitly may let the `t.after` run again.

**Client helpers** (the `httpsRequest` and `httpRequest` wrappers pass `options` through as given - no implicit `ca` and no implicit `servername` - so test 2 really omits `ca` and test 6 controls `servername` explicitly):

```ts
interface Exchange {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: string;
}

function httpsRequest(port: number, options: https.RequestOptions, body?: string): Promise<Exchange> {
  return new Promise((resolve, reject) => {
    const request = https.request({ host: TEST_HOST, port, path: PROBE_PATH, ...options }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    request.on('error', reject);
    request.end(body);
  });
}

function httpRequest(port: number, options: http.RequestOptions, body?: string): Promise<Exchange> {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: TEST_HOST, port, path: PROBE_PATH, ...options }, (response) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          headers: response.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      });
    });
    request.on('error', reject);
    request.end(body);
  });
}

interface WssConnection {
  readonly client: WsClient;
  readonly firstMessage: Promise<string>;
}

function wssUrl(port: number): string {
  return `wss://${TEST_HOST}:${port}${STATE_PATH}`;
}

function wssConnect(port: number, options: ClientOptions): Promise<WssConnection> {
  const client = new WsClient(wssUrl(port), options);
  const firstMessage = new Promise<string>((resolve) => {
    client.once('message', (data) => resolve(data.toString()));
  });
  return new Promise<WssConnection>((resolve, reject) => {
    client.once('open', () => resolve({ client, firstMessage }));
    client.once('error', reject);
    client.once('unexpected-response', (_request, response) => {
      response.resume();
      client.terminate();
      reject(new Error(`Unexpected ${response.statusCode} upgrade response.`));
    });
  });
}

function wssUpgradeStatus(port: number, options: ClientOptions): Promise<number> {
  const client = new WsClient(wssUrl(port), options);
  return new Promise<number>((resolve, reject) => {
    client.on('error', () => undefined);
    client.once('unexpected-response', (_request, response) => {
      response.resume();
      const statusCode = response.statusCode ?? 0;
      client.terminate();
      resolve(statusCode);
    });
    client.once('open', () => {
      client.terminate();
      reject(new Error('Unexpected upgrade acceptance.'));
    });
  });
}

interface RawStateMessage {
  readonly type: string;
  readonly state: { readonly slots: readonly unknown[] };
}

function parseStateMessage(text: string): RawStateMessage {
  return JSON.parse(text) as RawStateMessage;
}
```

`wssUpgradeStatus` mirrors `upgradeStatusCode` of `NodeWebServer.stream.test.ts`: it resolves with the HTTP status of a refused upgrade and rejects when the upgrade is unexpectedly accepted. `wssConnect` fails fast with a clear error on a refused upgrade instead of hanging until the timeout; every test that opens a client registers `t.after(() => client.terminate())`.

**Probed client facts (Node 24.15.0, 2026-12-30) that the host-name test depends on:**
- `https.request` with a `Host` header override and no `servername` derives the TLS identity-check name from the `Host` header, so `headers: { Host: 'other.test:<port>' }` with `host: '127.0.0.1'` fails the handshake with `ERR_TLS_CERT_ALTNAME_INVALID` before reaching the server. Passing `servername: ''` explicitly makes Node check the certificate against the connection host `127.0.0.1` (the fixture's `IP:127.0.0.1` SAN) while the request still sends `Host: other.test:<port>` - a valid TLS connection with a foreign `Host`, which the server answers 403.
- For the accepted `deck.test` request, `servername: 'deck.test'` makes the client check the certificate against the SAN `DNS:deck.test` while the request sends `Host: deck.test:<port>` and `Origin: https://deck.test:<port>`.
- The `ws` client needs no `servername` override: for an IP URL host it sets `servername` to `''` itself (`node_modules/ws/lib/websocket.js:1144-1145`), so every `wss://127.0.0.1:<port>/state` connection checks the certificate against the `127.0.0.1` IP SAN and may carry any `host`/`origin` header passed under `headers`.

**Tests.** Eight `test('<exact title>', TEST_TIMEOUT, async (t) => { ... })` cases:

1. `serves an HTTPS request to the handler when the client trusts the certificate`
   - `startServer(t, TLS_CREDENTIALS)`; `const exchange = await httpsRequest(port, { ca: CERT });`
   - `assert.equal(exchange.status, OK_STATUS); assert.equal(exchange.body, PROBE_BODY);`
   - `const request = onlyReceived(received);` then `assert.equal(request.method, 'GET')`, `assert.equal(request.path, PROBE_PATH)` and ``assert.equal(request.headers.host, `${TEST_HOST}:${port}`)`` (the handler received the request, with the default `Host` of the loopback authority).

2. `fails the TLS handshake for a client that does not trust the certificate`
   - `startServer(t, TLS_CREDENTIALS)`; `await assert.rejects(httpsRequest(port, {}), (error: Error) => (error as NodeJS.ErrnoException).code === HANDSHAKE_FAILURE_CODE);` (`DEPTH_ZERO_SELF_SIGNED_CERT`; no `ca`, no `rejectUnauthorized: false`).
   - `assert.deepEqual(received, []);` (the request never reaches the handler).

3. `rejects a plain HTTP request to the TLS port`
   - `startServer(t, TLS_CREDENTIALS)`; `await assert.rejects(httpRequest(port, {}));` - a generic rejection only, no specific error code (probed: `ECONNRESET` "socket hang up" on Node 24.15.0, but the exact error may vary).
   - `assert.deepEqual(received, []);`

4. `sends the state snapshot over a trusted wss connection`
   - `startServer(t, TLS_CREDENTIALS)`; `const { client, firstMessage } = await wssConnect(port, { ca: CERT }); t.after(() => client.terminate());`
   - `const message = parseStateMessage(await firstMessage);`
   - `assert.equal(message.type, 'state'); assert.equal(message.state.slots.length, SLOT_COUNT);` (`SLOT_COUNT = DeckLayout.slotCount = 21`).

5. `admits an https origin and refuses http and foreign origins on requests and upgrades`
   - `startServer(t, TLS_CREDENTIALS)`; ``const authority = `${TEST_HOST}:${port}`;``
   - Request accepted: ``httpsRequest(port, { ca: CERT, headers: { Origin: `https://${authority}` } })`` → `status === OK_STATUS`, `body === PROBE_BODY`.
   - Requests refused: for `origin` in ``[`http://${authority}`, EVIL_ORIGIN]``, `httpsRequest(port, { ca: CERT, headers: { Origin: origin } })` → `status === FORBIDDEN_STATUS` (with the origin in the assertion message).
   - `assert.equal(received.length, 1);` (only the accepted request reached the handler; `Host` is the default `127.0.0.1:<port>`).
   - Upgrade accepted: ``const connected = await wssConnect(port, { ca: CERT, headers: { origin: `https://${authority}` } }); t.after(() => connected.client.terminate());`` then `assert.equal(parseStateMessage(await connected.firstMessage).type, 'state');`
   - Upgrades refused: for `origin` in ``[`http://${authority}`, EVIL_ORIGIN]``, ``assert.equal(await wssUpgradeStatus(port, { ca: CERT, headers: { origin } }), FORBIDDEN_STATUS, `origin ${origin}`);``

6. `admits certificate host names and refuses other host names and a trailing dot`
   - `startServer(t, TLS_CREDENTIALS)`; ``const deckAuthority = `${DECK_HOST}:${port}`; const deckOrigin = `https://${deckAuthority}`;``
   - Accepted request: `httpsRequest(port, { ca: CERT, servername: DECK_HOST, headers: { Host: deckAuthority, Origin: deckOrigin } })` → `status === OK_STATUS`.
   - Accepted upgrade: `const connected = await wssConnect(port, { ca: CERT, headers: { host: deckAuthority, origin: deckOrigin } }); t.after(() => connected.client.terminate());` then `assert.equal(parseStateMessage(await connected.firstMessage).type, 'state');` (no `servername` option on the `ws` client, see the probed facts).
   - Foreign host: ``const otherAuthority = `${OTHER_HOST}:${port}`;`` request `httpsRequest(port, { ca: CERT, servername: '', headers: { Host: otherAuthority } })` → `status === FORBIDDEN_STATUS` (TLS succeeds against the `127.0.0.1` IP SAN; admission rejects the host name because the certificate does not cover `other.test`); upgrade `await wssUpgradeStatus(port, { ca: CERT, headers: { host: otherAuthority } })` → `FORBIDDEN_STATUS`.
   - Trailing dot: ``httpsRequest(port, { ca: CERT, servername: DECK_HOST, headers: { Host: `${DECK_HOST}.:${port}` } })`` → `status === FORBIDDEN_STATUS` (`X509Certificate.checkHost` does not match `deck.test.`).
   - `assert.equal(received.length, 1);` (only the accepted request reached the handler; the accepted upgrade does not call the request handler).

7. `stays plain HTTP and refuses an https origin without tls configured`
   - `startServer(t)` with no credentials.
   - `const accepted = await httpRequest(port, {});` → `status === OK_STATUS`, `body === PROBE_BODY`.
   - ``const refused = await httpRequest(port, { headers: { Origin: `https://${TEST_HOST}:${port}` } });`` → `status === FORBIDDEN_STATUS`.
   - `assert.equal(received.length, 1);` (sanity only; the remaining plain-HTTP behaviour is pinned by the existing test files).

8. `stop closes the server after a wss connection`
   - `const { server, port } = await startServer(t, TLS_CREDENTIALS);`
   - `const { client, firstMessage } = await wssConnect(port, { ca: CERT }); t.after(() => client.terminate()); await firstMessage;`
   - `await server.stop();`
   - `await assert.rejects(httpsRequest(port, { ca: CERT }));` (a later request is refused; generic rejection, probed `ECONNREFUSED`); `assert.throws(() => server.readPort(), Error);`

## Constraints

- Only the two owned files may be changed: `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` and the new `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.ts`. Do not modify `TlsCredentials.ts`, `WebRequestAdmission.ts`, `TlsCredentials.test.ts`, `WebRequestAdmission.test.ts`, `NodeWebServer.test.ts`, `NodeWebServer.stream.test.ts`, `NodeWebServer.layout.test.ts`, `NodeWebServer.action.test.ts`, `NodeStateSocket.ts`, `ServerMain.ts`, `ServerConfig.ts`, `package.json`, any tsconfig, the fixture files or any doc (the Developer's own Progress/Implementation Notes update to this Task document remains the usual workflow edit).
- Fixed contract from `HttpsServing.architecture.md` v1: `NodeWebServerOptions.tls?: TlsCredentials`; `private server: http.Server | https.Server | undefined`; `https.createServer({ cert, key }, handler)`; admission built once per `start()`; `{ scheme: 'http' }` without `tls`, `{ scheme: 'https', checkHost }` with `new X509Certificate(tls.cert)` and `checkHost(hostname, { subject: 'never' }) !== undefined`; the same options value passed as an argument to both the request path and the `upgrade` path; no shared mutable field.
- Nothing else changes in the server: no CORS headers, no `Strict-Transport-Security`, no redirect, no second listener, no change to body limits, statuses, bodies, `maxStateClients`, `WebSocketServer` options or `stop()`.
- `WebRequestHeaders` and the `isAdmittedWebRequest` signature are not changed here (Task 06 owns them); no new dependency; no comment in either file; no `test.skip`/`test.only`/`test.fixme`.
- Existing tests stay green unchanged: they construct `NodeWebServer` without `tls`, and the plain-HTTP path must be identical.
- In the test: only `host: '127.0.0.1'`, `port: 0` and `readPort()` (no fixed port, no reference to the Playwright test servers 8429-8438); `t.after` stops every server and terminates every opened `wss` client; the fixture is read only; expectations are exact (status, body, handler receipt, message shape), with generic rejection assertions where the task says so and the exact code only for the untrusted-certificate handshake.
- TypeScript strictness from `tsconfig.base.json` applies (`verbatimModuleSyntax` -> `import type`, `noUncheckedIndexedAccess`, NodeNext -> `.js` extensions on relative imports); build output is `build/Infrastructure/...`.

## Verification

Run from the repository root; record the outputs in Implementation Notes.

- `npm run typecheck` -> exit 0 (Core import gate plus the five tsconfigs; `NodeWebServer.ts` stays in `Infrastructure/` and imports only Node builtins, `ws` and Infrastructure/Core types).
- `npm test` -> all pass, 0 failed, 0 skipped; record the printed `# tests`, `# pass`, `# fail`, `# skipped`. Expected total with Tasks 05 and 06 already in the tree: 438 at HEAD (Task 04) + 15 from Task 05 (6 `ServerConfig.test.ts` + 9 `TlsCredentials.test.ts`) + 10 from Task 06 (`WebRequestAdmission.test.ts`) + 8 new TLS tests = **471**. If Tasks 05/06 are not committed when the Developer runs it, stop and report (the TLS test cannot even load `./TlsCredentials.js` or the fixture); with both committed the total must be 471, otherwise report the measured count.
- Targeted runs after `npm test` (which runs `build:server`; the built test reads `test/fixtures/tls` relative to the repository root, so run from there):
  - `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.js"` -> 8 pass, 0 fail.
  - `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.test.js"` -> all pass, unchanged.
  - `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.stream.test.js"` -> all pass, unchanged.
  - `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.js"` -> all pass, unchanged.
  - `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.action.test.js"` -> all pass, unchanged.
- `npm run build` -> exit 0; `dist/site` bundle sizes unchanged versus HEAD (no browser or Application file is touched).
- Mutation checks on `NodeWebServer.ts` (apply one, run `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.js"` after `npm run build:server`, confirm the named tests fail, revert, rebuild, confirm 8 pass again and the tree is clean):
  - (a) Pass `{ scheme: 'http' }` to the `upgrade` handler only (the request path still gets `admissionOptions`) -> test 5 fails at the `https://` origin upgrade (`Unexpected 403 upgrade response.`) and test 6 fails at the `deck.test` upgrade; tests 1-4, 7 and 8 still pass (loopback `Host` and no `Origin` are admitted in `http` mode).
  - (b) Pass `{ scheme: 'http' }` to the request path only (the `upgrade` handler still gets `admissionOptions`) -> test 5 fails at the first `Origin: https://127.0.0.1:<port>` GET (403 instead of 200) and test 6 fails at the `deck.test` GET (403 instead of 200); tests 1, 2, 3, 4, 7 and 8 still pass.
  - (c) Omit `checkHost` from the `https` admission (return `{ scheme: 'https' }`) -> test 6 fails at the `deck.test` GET (403) and at the `deck.test` upgrade (403); the other tests pass because test 5 uses the loopback IP literal, which needs no `checkHost`.
  - (d) Always create `http.createServer` (ignore `tls` for the server) -> every TLS test fails at the handshake: test 1 on the client error, test 2 because the rejection is not `DEPTH_ZERO_SELF_SIGNED_CERT`, test 3 because the plain request now succeeds with 200, tests 4, 5, 6 and 8 when the `wss`/`https` clients cannot establish TLS; test 7 passes.
  - (e) Do not pass `tls` onwards (feed `undefined` to the admission builder and `http.createServer` even when `options.tls` is set) -> same failures as (d); test 7 passes.
- Not test-observable (review-level contract, verified by reading `start()` and the builder, not by these tests): removing `{ subject: 'never' }` from `checkHost` passes every test because the fixture CN is `StarControl Test`, which matches neither `deck.test` nor `other.test`, so `deck.test` matches through its SAN entry and `other.test` stays unmatched either way; building a new `X509Certificate` (or a new options object) per request instead of once per `start()` also passes every test - the architecture requires one instance per `start()`.
- Ownership check: after reverting all mutations, `git status --short` shows no changes beyond the two owned files and the workflow documentation edit.

## Implementation Notes

Implemented 2026-12-30 on top of `c787c54` (Tasks 05 and 06 committed), not committed. No design change and no escalation needed; the implementation follows the contract, this task's instructions and the "`NodeWebServer` with TLS" section of `HttpsServing.architecture.md`.

- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` (267 -> 298 lines): four import lines added (`https` default import, `{ X509Certificate }` value import from `node:crypto`, `import type { TlsCredentials }`, `import type { WebRequestAdmissionOptions }`); `NodeWebServerOptions` gains the last optional field `tls?: TlsCredentials`; the server field is typed `http.Server | https.Server | undefined`; new module-private `admissionOptionsFor(tls)` returns the literal `{ scheme: 'http' }` when `tls === undefined` and otherwise one `new X509Certificate(tls.cert)` with `{ scheme: 'https', checkHost: (hostname) => certificate.checkHost(hostname, { subject: 'never' }) !== undefined }` (no `try`/`catch`, no local/IP special case); `start()` reads `const tls = this.options.tls`, builds `const admissionOptions = admissionOptionsFor(tls)` once before the server is created and assigns the one local value to both the request listener (`this.answer(request, response, admissionOptions)`) and the `upgrade` listener (`this.upgrade(webSocketServer, request, socket, head, admissionOptions)`); the server is `http.createServer(handleRequest)` without `tls` and `https.createServer({ cert: tls.cert, key: tls.key }, handleRequest)` with it; `upgrade`, `answer` and `respond` take `admissionOptions: WebRequestAdmissionOptions` as their last argument and pass it to `isAdmittedWebRequest(request, admissionOptions)` (nothing else in those methods changed); `readPort()`, `stop()`, `createAnswer`, the constants, the statuses/bodies/headers and the body limit are untouched; no comment. No shared mutable field, no getter, no default-parameter fallback at the call sites.
- `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.ts` (new, 8 `test(...)` cases with the exact titles, helpers and constants from the instructions): fixture `CERT` read with `readFileSync` and `TLS_CREDENTIALS` from Task 05's `loadTlsCredentials`; `startServer(t, credentials?)` on `127.0.0.1:0` with a real `StateStreamHandler(new DeckStateStore(), new StateMessageCodec())` and `t.after(() => server.stop())`; `httpsRequest`/`httpRequest` pass `options` through unchanged; `wssConnect`/`wssUpgradeStatus` use `ws`'s `WebSocket`; every opened client gets `t.after(() => client.terminate())`. No comment, no `skip`/`only`/`fixme`, no fixture write, no fixed port.

Verification (measured 2026-12-30, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck`: exit 0.
- `npm test`: 484 tests, 484 pass, 0 fail, 0 skipped, exit 0. Baseline `c787c54` = 476 unit tests + 8 new TLS tests = 484 (the task text's expected 471 predates DeckLook Tasks 10-12 and Task 09 in the tree; the measured count is 484 with Tasks 05 and 06 committed).
- Targeted runs from the repository root: `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.js"` -> 8 pass, 0 fail; `NodeWebServer.test.js` 17 pass; `NodeWebServer.stream.test.js` 14 pass; `NodeWebServer.layout.test.js` 10 pass; `NodeWebServer.action.test.js` 7 pass - the four existing files unchanged and green.
- `npm run build` -> exit 0; `npm run build:harness` -> exit 0; bundles unchanged versus HEAD: `dist/site/deck.js` 31443 B, `deck.css` 21673 B, `build/harness/deck-view-harness.js` 33761 B, `live-state-harness.js` 8805 B.
- `npm run test:functional`: 485 passed / 0 skipped (2.3 min) - unchanged.
- Mutation checks on `NodeWebServer.ts` (each applied, `npm run build:server`, targeted TLS test run, reverted, rebuilt, restored file byte-identical, 8 pass again):
  - (a) `{ scheme: 'http' }` passed to the `upgrade` handler only -> 6 pass / 2 fail: tests 5 and 6 (`Unexpected 403 upgrade response.`), as specified;
  - (b) `{ scheme: 'http' }` passed to the request path only -> 6 pass / 2 fail: tests 5 and 6, as specified;
  - (c) `checkHost` omitted from the `https` admission -> 7 pass / 1 fail: test 6, as specified;
  - (d) always `http.createServer` -> 1 pass / 7 fail: tests 1-6 and 8 (test 7 passes), as specified;
  - (e) `tls` read as `undefined` -> 1 pass / 7 fail: tests 1-6 and 8 (test 7 passes), as specified.
- Ownership: `git status --short` shows only the two owned source files plus the Task/Feature/MEMORY documentation edits.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: working tree on `c787c54` (`git status --short`): `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` (267 -> 298 lines, LF only), new `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.ts` (290 lines), and the workflow edits in `docs/StarControl/PwaInstall/Tasks/07-HttpsNodeWebServer.task.md`, `docs/StarControl/PwaInstall/PwaInstall.feature.md` and `.agent/MEMORY.md`. No Core, Application, other Infrastructure file, fixture, test or configuration file is touched.
- Verification (measured independently 2026-12-30, repository root):
  - `npm run typecheck` -> exit 0 (Core import gate plus the five tsconfigs).
  - `npm test` -> 484 tests, 484 pass, 0 fail, 0 skipped, exit 0 (build:server + build:view + `node --test "build/**/*.test.js"`); agrees with the documented count.
  - Targeted: `node --test "build/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.js"` -> 8 pass; `NodeWebServer.test.js` 17 pass; `NodeWebServer.stream.test.js` 14 pass; `NodeWebServer.layout.test.js` 10 pass; `NodeWebServer.action.test.js` 7 pass. The four existing test files are unmodified in `git status` and green.
  - `npm run build` -> exit 0; `npm run build:harness` -> exit 0; `dist/site/deck.js` 31443 B, `deck.css` 21673 B, `build/harness/deck-view-harness.js` 33761 B, `live-state-harness.js` 8805 B.
  - `npm run test:functional` -> 485 passed, 0 skipped (2.3 min), exit 0; no `build/playwright-layouts` created; root `starcontrol-layout.json` (339 B, mtime 2026-12-30 17:12, gitignored) pre-dates this run and is the residue already recorded in MEMORY (DeckLook Task 12 follow-up), not created by the tests.
  - `npm audit --omit=dev` -> 0 vulnerabilities.
  - Independent mutation spot-checks on `NodeWebServer.ts` (backup + SHA-256 check, `npm run build:server` before each run): passing `{ scheme: 'http' }` to the `upgrade` listener only -> 6 pass / 2 fail (tests 5 and 6); `checkHost: () => false` -> 7 pass / 1 fail (test 6, the `deck.test` request and upgrade). Original file restored byte-identical (hash match) and 8/8 again.
  - Static: no comment, no `test.skip`/`test.only`/`test.fixme`; eight test titles match the task text verbatim; `git diff --check` clean; no CR bytes in either source file.

### Architecture
- Compliant. `NodeWebServer` stays in `Infrastructure/Deck/NodeWebServer/`, imports only Node builtins (`node:http`, `node:https`, `node:crypto`, `node:stream`), `ws`, the existing `Core/Web` types and Infrastructure neighbours (`NodeStateSocket.js`, `TlsCredentials.js`, `WebRequestAdmission.js`); it still `implements WebServer` from `Core/Web` and stays a default export with no comment. Dependency direction is unchanged: admission policy remains in `WebRequestAdmission.ts` (Task 06, unmodified) and the server only supplies one `checkHost` predicate; no Core or Application file is touched.
- Contract items verified by reading: `NodeWebServerOptions.tls?: TlsCredentials` as the last optional field (`NodeWebServer.ts:24`); `private server: http.Server | https.Server | undefined` (`:50`); `start()` builds `const admissionOptions = admissionOptionsFor(tls)` once before server creation and before `this.server` is assigned (`:62-63`), passes that one value to the request listener (`:65`) and to the `upgrade` listener (`:72`), and chooses `http.createServer(handleRequest)` or `https.createServer({ cert: tls.cert, key: tls.key }, handleRequest)` on the unchanged `server.listen({ host, port })` (`:67-69`, `:89`); `admissionOptionsFor` (`:189-198`) returns `{ scheme: 'http' }` without `tls` and otherwise one `new X509Certificate(tls.cert)` with `scheme: 'https'` and `checkHost: (hostname) => certificate.checkHost(hostname, { subject: 'never' }) !== undefined` (SAN only, no CN, no local/IP special case, no `try`/`catch`); `upgrade`, `answer` and `respond` take `admissionOptions` as their last argument and forward it to `isAdmittedWebRequest(request, admissionOptions)` (`:132`, `:164`); `createAnswer`, `readPort()`, `stop()`/`stopWebSocketServer`/`closeAllConnections`, body limits, statuses, bodies, headers and the `WebSocketServer` options are unchanged, and no shared mutable field, getter or default-parameter fallback exists. The `upgrade` path and `answer`/`respond` diff is limited to the argument threading.
- The task's eight cases and helpers in `NodeWebServer.tls.test.ts` match the instructed titles, constants, fixture read (`CERT`, `TLS_CREDENTIALS` from `loadTlsCredentials`), `127.0.0.1:0` servers, real `StateStreamHandler`, `t.after` cleanup for every server and every opened `wss` client, `ws`'s `WebSocket` for upgrades, generic rejection where prescribed and the exact `DEPTH_ZERO_SELF_SIGNED_CERT` code only for the untrusted handshake; the `servername`/`Host`/`Origin` nuances of tests 5 and 6 are implemented as instructed (including `servername: ''` for the foreign `Host` and the trailing-dot case).
- Clean code: single small module-private helper `admissionOptionsFor`, no magic values introduced (the scheme literals and the `{ subject: 'never' }` option are the contract's own vocabulary), no dead code, no duplication in production code, exception-based error handling untouched. Tests are F.I.R.S.T.: ~0.3 s, independent (`port: 0`, own server and store per test), repeatable, self-validating (status, body, handler receipt, message shape, error code), no skipped cases.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Clean code (DRY, tests) | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.tls.test.ts:90-124` | `httpsRequest` and `httpRequest` are two near-identical ~35-line wrappers that differ only in the `http`/`https` module and the options type | Optional follow-up: share one `request(module, port, options, body)` helper if the file grows; the Task text prescribed both helpers as written, so no change now |
| 2 | Nit | Clean code (parameters) | `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts:121-127` | `upgrade()` now takes five parameters, above the "never more than three" guideline in `clean-code-principles` | Task-mandated signature for a private method; keep as is and group the arguments into a context object only if more are added |
| 3 | Nit | Documentation accuracy | `docs/StarControl/PwaInstall/Tasks/07-HttpsNodeWebServer.task.md`, Implementation Notes (Verification, `npm test` bullet) | The deviation note attributes the gap over the Task text's 471 to "DeckLook Tasks 10-12 and Task 09"; Task 09 is docs-only (0 tests), and the pre-Task-05 unit baseline was already 451 (DeckLook Task 11 commit `020469f` records "451 unit"; MEMORY Task 05 records "451 baseline"), so 451 + 15 (Task 05) + 10 (Task 06) + 8 (Task 07) = 484 | Optional: correct the parenthetical at the next docs touch (the measured 484 and the deviation itself are right) |

### Risks
- The review-level items (one `X509Certificate` and one options object per `start()`, SAN-only `{ subject: 'never' }`, same options value to requests and upgrades) are pinned by reading, not by tests; an implementation that parsed the certificate per request or fell back to the CN would still pass the suite, as the Task document itself notes. Likelihood low (the code is four lines and the contract is explicit); no test change needed for this task, and the `{ subject: 'never' }` behaviour is reinforced by the fixture's non-matching CN in Task 10's HTTPS spec.
- The TLS test reads `test/fixtures/tls` through `process.cwd()`, so it only runs from the repository root (`npm test` and the documented commands do); same assumption as `ServerConfig.test.ts` and the existing stream test. Low impact.
- The fixture private key remains in the repository (Task 05 scope, test-only and marked as such); unchanged here.

### Recommended actions
- Release for commit. No code, test or document change is required; the three Nits are optional clean-up.
- At commit time, stage ONLY the two owned source files (`NodeWebServer.ts`, `NodeWebServer.tls.test.ts`), the Task 07 document, the Task 07 checkbox in `PwaInstall.feature.md` and the Task 07 lines in `.agent/MEMORY.md`; do not stage the gitignored root `starcontrol-layout.json`.

### Open questions
- None. No Gemini consultation was needed: the implementation follows the released contract verbatim and no architecture question or unclear severity remained (no Blocker/Major/Minor finding).
