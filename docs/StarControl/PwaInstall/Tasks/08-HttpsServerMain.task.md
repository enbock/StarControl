# Task 08 - HTTPS wiring and startup in ServerMain

Contract version: v1

## Dependencies

- Task 07 (HTTPS in `NodeWebServer`) must be committed first. Its fixed contract (architecture section "`NodeWebServer` with TLS"): `NodeWebServerOptions` gains `readonly tls?: TlsCredentials;`, `start()` uses `https.createServer({ cert: tls.cert, key: tls.key }, handler)` when `tls` is set and `http.createServer(handler)` otherwise, and admission on both the request path and the WebSocket upgrade path is fed `{ scheme: 'https', checkHost }` built from `new X509Certificate(tls.cert)` so a certificate host name such as `deck.test` is admitted. Task 07 builds on Task 05 (`ServerConfig.tls: TlsConfig | undefined`, `loadTlsCredentials(config: TlsConfig): TlsCredentials` in `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts`, the committed fixture `test/fixtures/tls/cert.pem`, `key.pem`, `other-key.pem`) and Task 06 (`isAdmittedWebRequest(request, { scheme, checkHost })`, default `{ scheme: 'http' }`). This task consumes all three through those contracts and changes none of them.
- If any of those contracts is not present in the delivered tree (for example `NodeWebServerOptions` has no `tls`, `TlsCredentials.ts` has a different export name or messages, or `test/fixtures/tls/` is missing), stop and report to the Technical Architect; do not edit those files or work around them.
- Reference only (read, do not modify): `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md` (sections "Startup wiring (`ServerMain.ts`)", "Configuration contract (env variables)", "Credential loading and validation (`TlsCredentials.ts`)", "`NodeWebServer` with TLS", "Test strategy -> Committed test-only certificate fixture" and "Node unit and integration tests" -> the `ServerMain.test.ts` bullet, "What stays the same"), `HttpsServing.story.md` (AC 1, AC 2, AC 3), `Tasks/05-TlsConfigAndCredentials.task.md` (exact messages and fixture paths).
- `npm test` runs `npm run build:server` before `node --test "build/**/*.test.js"`, so `build/CompositionRoot/ServerMain.js` is rebuilt before the new test spawns it; a targeted run needs `npm run build:server` first.

## Size

S - one existing composition-root file gains one import, one early call, one conditional option and a scheme variable; one new child-process test file with five tests; no new production module, no dependency, no browser or server-internals change.

## Progress

- [ ] Not started

## Goal

Wire the optional TLS credentials into `ServerMain` per the architecture section "Startup wiring (`ServerMain.ts`)": load and validate the configured certificate and key right after `loadServerConfig(process.env)` and before the layout service, the telemetry line and any listen; pass the credentials to `NodeWebServer` only when they are configured; print `StarControl deck: https://...` startup addresses when TLS is active and keep the existing `http://` lines when it is not; leave every other startup line, the order and the plain HTTP path exactly as today.

Pin it with a Node test that spawns the compiled `build/CompositionRoot/ServerMain.js` on a free loopback port in a cleaned environment: (1) the HTTPS start with the fixture certificate answers the page, manifest, service worker, `POST /action`, `PUT /layout`, the PUT-only `GET /layout` 405, a `wss:///state` snapshot and a `deck.test` Host request through the real env/config/admission wiring; (2) the plain HTTP start and its rejection of an `https:` origin are unchanged; (3) a missing certificate file, (4) a mismatched pair and (5) a single TLS variable each exit with code 1, print the exact caller-facing error on stderr only, print nothing on stdout, listen on nothing and leave the layout file uncreated.

Out of scope: no change to `NodeWebServer.ts`, `TlsCredentials.ts`, `ServerConfig.ts`, `WebRequestAdmission.ts`, their tests or `NodeWebServer.tls.test.ts`; no README change (Task 09); no Playwright spec (Task 10); no change to `playwright.config.ts`, `test/functional/support/*`, the ten Playwright servers or any existing spec; no certificate generation, no HTTP listener beside HTTPS, no redirect, no new variable.

## Files to create / change

- `src/CompositionRoot/ServerMain.ts` (modify)
- `src/CompositionRoot/ServerMain.test.ts` (new)

## Implementation instructions

Every contract string in this document is exact (quotes, spacing, trailing periods). Copy the strings verbatim; do not reformat or "fix" them. The three error messages asserted by the refusal tests come from Task 05 (`ServerConfig.ts` messages with a trailing period, `TlsCredentials.ts` messages without one) and must not be re-declared in this task's sources.

### `src/CompositionRoot/ServerMain.ts` (modify)

**Architecture placement.** `src/CompositionRoot/ServerMain.ts` stays the composition root: it is the only place that knows both `loadServerConfig` and `loadTlsCredentials` and hands the result to `NodeWebServer`. No filesystem access, no PEM parsing, no admission logic and no scheme logic in `NodeWebServer` belongs here; `ServerMain.ts` only decides *when* to call `loadTlsCredentials` and which option and scheme to hand on. The import direction stays inward-only within Infrastructure/CompositionRoot (`CompositionRoot` already imports `Infrastructure`; `Core` and `Application` gain nothing).

**Contracts consumed (exact, from the story architecture and Task 05).**

```ts
export interface TlsConfig {
  readonly certFile: string;
  readonly keyFile: string;
}

export interface TlsCredentials {
  readonly cert: string;
  readonly key: string;
}

export default function loadTlsCredentials(config: TlsConfig): TlsCredentials;
```

- `config.tls` is `TlsConfig | undefined` on `ServerConfig` (both variables unset -> `undefined`; exactly one set -> `loadServerConfig` throws one of the two variable messages).
- `NodeWebServerOptions` gains `readonly tls?: TlsCredentials;` (Task 07). `exactOptionalPropertyTypes` is off, so spreading `tls` conditionally is optional; this task uses the architecture's spread form so the plain-HTTP options object carries no `tls` key at all.
- The architecture's exact wiring forms: `const tls = config.tls === undefined ? undefined : loadTlsCredentials(config.tls);`, `new NodeWebServer({ host, port, requestHandler, socketListener, ...(tls === undefined ? {} : { tls }) })`, and the startup scheme `https` when `tls` is defined, `http` otherwise.

**Steps.**

1. **Import.** Add one import immediately after the `NodeWebServer.js` import (keeping the import list alphabetical by path, line 22):

   ```ts
   import loadTlsCredentials from '../Infrastructure/Deck/NodeWebServer/TlsCredentials.js';
   ```

   No `import type { TlsCredentials }` is needed: `const tls = ...` infers `TlsCredentials | undefined` from `loadTlsCredentials`'s return type. Add the type-only import only if the compiler requires an explicit annotation. No comment on or near the import.

2. **Load before any side effect.** In `main()`, as the new line 33, immediately after `const config = loadServerConfig(process.env);` (line 32) and **before** `const store = new DeckStateStore();` (line 33 today), `LayoutService.start(...)`, the collectors, the telemetry output and `server.start()`:

   ```ts
   const config = loadServerConfig(process.env);
   const tls = config.tls === undefined ? undefined : loadTlsCredentials(config.tls);
   const store = new DeckStateStore();
   ```

   Consequences that the tests pin:
   - `loadServerConfig` errors (both-or-neither variable messages) throw before `loadTlsCredentials` is called, so exactly one variable set reports the `ServerConfig` message without any file read.
   - `loadTlsCredentials` errors (missing/unreadable file, empty file, invalid or mismatched pair) throw before the layout service reads or writes the layout file, before the telemetry line, before `TelemetryCollector` starts, before `server.start()` binds the port and before any `StarControl deck:` line is printed.
   - The existing `main().catch` (lines 127-130) already prints `errorMessageOf(error)` with `console.error` and sets `process.exitCode = 1`; leave it unchanged. With the throw happening before `server.start()`, nothing keeps the event loop alive and the process exits with code 1 after printing only the message to stderr.
   - When `config.tls === undefined` nothing is read from the filesystem and `loadTlsCredentials` is not called at all (the plain HTTP start needs no certificate files).

3. **Pass the credentials conditionally.** Replace the `new NodeWebServer({...})` options (lines 49-54) with:

   ```ts
   const server = new NodeWebServer({
     host: config.host,
     port: config.port,
     requestHandler,
     socketListener,
     ...(tls === undefined ? {} : { tls }),
   });
   ```

   No other field of the options object changes; `requestHandler`, `socketListener` and the rest of the construction order stay exactly as they are.

4. **Startup lines use the scheme.** Keep `console.log(telemetryStartupLine(config.telemetry));` in its current place (line 55, after the `NodeWebServer` construction and before the collector and `server.start()`), keep `await server.start();` and `const port = server.readPort();` unchanged, then replace the two deck log lines (lines 65-68) with:

   ```ts
   const scheme = tls === undefined ? 'http' : 'https';
   console.log(`StarControl deck: ${scheme}://localhost:${port}/`);
   for (const address of await listLocalIpv4Addresses()) {
     console.log(`StarControl deck: ${scheme}://${address}:${port}/`);
   }
   ```

   - With TLS: `StarControl deck: https://localhost:<port>/` and, per non-internal IPv4 interface, `StarControl deck: https://<lan-ip>:<port>/` (the `listLocalIpv4Addresses()` loop itself is unchanged and may print zero or more LAN lines depending on the machine).
   - Without TLS: exactly today's `StarControl deck: http://localhost:<port>/` and `StarControl deck: http://<lan-ip>:<port>/`.
   - `console.log(layoutStartupLine(layoutSource, config.layoutFile));` stays after the deck lines and unchanged; `collector.start()` and the two signal handlers stay after it.
   - The certificate paths (`config.tls.certFile`/`keyFile`) and the certificate's host names (`deck.test`, ...) are never logged; do not add any log line. No comment.

5. **Nothing else changes.** `createTelemetryClient`, `telemetryStartupLine`, `layoutStartupLine`, `logTelemetryStatus`, `stopServer`, `errorMessageOf` and `main().catch` stay byte-for-byte; `stopServer` still stops only the collector and the server; no `process.exit` is added; no new exported name.

### `src/CompositionRoot/ServerMain.test.ts` (new)

**Architecture placement.** Beside the entry point in `CompositionRoot/`; compiled by `tsconfig.json` (`include: ["src"]`) to `build/CompositionRoot/ServerMain.test.js` and picked up by `node --test "build/**/*.test.js"` (which runs with the repository root as `process.cwd()`). The test imports only Node built-ins, `ws` (already a dependency), and the pure Core modules `DeckLayout`, `SlotAssignment`, `encodeLayoutDocument`; it never imports `ServerMain.ts` or any Infrastructure module - the subject is the spawned process. No comments anywhere in the file.

**Imports (exact).**

```ts
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import type { ChildProcessByStdio } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { IncomingHttpHeaders, IncomingMessage } from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import test from 'node:test';
import type { TestContext } from 'node:test';
import { WebSocket } from 'ws';
import DeckLayout from '../Core/Deck/DeckLayout.js';
import type { SlotAssignment } from '../Core/Deck/DeckState.js';
import { encodeLayoutDocument } from '../Core/Deck/LayoutDocument.js';
```

(`verbatimModuleSyntax` is on, so every type-only import is `import type`; relative imports carry `.js`. `import.meta.dirname` and `@types/node` >= 24 are available under NodeNext.)

**File-level constants (exact values).**

```ts
const TEST_HOST = '127.0.0.1';
const TEST_TIMEOUT = { timeout: 20_000 };
const LINE_WAIT_TIMEOUT_MS = 10_000;
const EXIT_WAIT_TIMEOUT_MS = 5_000;
const ENV_PREFIX = 'STARCONTROL_';
const INDEX_HTML = '<!doctype html>';
const MANIFEST_TEXT = '{"name":"StarControl"}';
const SERVICE_WORKER_TEXT = "'use strict';\n";
const GEAR_TOGGLE = 'gear-toggle';
const DECK_TEST_HOST = 'deck.test';
const FIXTURE_DIRECTORY = path.resolve(process.cwd(), 'test/fixtures/tls');
const CERT_FILE = path.join(FIXTURE_DIRECTORY, 'cert.pem');
const KEY_FILE = path.join(FIXTURE_DIRECTORY, 'key.pem');
const OTHER_KEY_FILE = path.join(FIXTURE_DIRECTORY, 'other-key.pem');
const CERTIFICATE_TEXT = readFileSync(CERT_FILE, 'utf8');
const EMPTY_SLOTS: readonly SlotAssignment[] = new Array<SlotAssignment>(DeckLayout.slotCount).fill(null);
const EMPTY_LAYOUT_SEED = new Array<string>(DeckLayout.slotCount).fill('').join(',');
const EMPTY_LAYOUT_DOCUMENT = encodeLayoutDocument(EMPTY_SLOTS);
```

`TEST_TIMEOUT` (20 s) is deliberately larger than `LINE_WAIT_TIMEOUT_MS` (10 s), so a silent startup fails with the line error and its collected output, not with `node:test` timeout cancellation. `EMPTY_LAYOUT_SEED` is the 20-comma, 21-empty-entry `STARCONTROL_LAYOUT` seed derived from `DeckLayout.slotCount` (currently 21); never hard-code 21. `EMPTY_LAYOUT_DOCUMENT` is `{"slots":[null,null,...]}` with `DeckLayout.slotCount` entries for the `PUT /layout` body.

**Types.**

```ts
interface ExitStatus {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
}

interface ServerChild {
  readonly child: ChildProcessByStdio<null, Readable, Readable>;
  stdout(): string;
  stderr(): string;
  waitForLine(line: string): Promise<void>;
  waitForExit(): Promise<ExitStatus>;
}

interface TestDomain {
  readonly port: number;
  readonly siteDirectory: string;
  readonly layoutFile: string;
}

interface TestServer extends ServerChild {
  readonly directory: string;
  readonly siteDirectory: string;
  readonly layoutFile: string;
  readonly port: number;
}

type EnvOverrides = Readonly<Record<string, string | undefined>>;

interface RequestOptions {
  readonly port: number;
  readonly method: string;
  readonly path: string;
  readonly headers?: Record<string, string>;
  readonly body?: string;
}

interface SecureRequestOptions extends RequestOptions {
  readonly ca: string;
  readonly servername?: string;
}

interface Reply {
  readonly status: number;
  readonly headers: IncomingHttpHeaders;
  readonly body: string;
}

interface StateSocketOptions {
  readonly ca: string;
  readonly servername?: string;
  readonly headers?: Record<string, string>;
}

interface StateSocket {
  readonly firstMessage: Promise<string>;
}

interface StateSnapshotMessage {
  readonly type: string;
  readonly state: { readonly slots: readonly unknown[] };
}
```

**Helpers (exact names and behaviour).**

- `freePort(): Promise<number>` - `net.createServer()`, `server.listen(0, TEST_HOST, ...)`, read `server.address()` (reject if `null` or a string; the `address.port` is the free port), then `server.close(() => resolve(port))`. No fixed port anywhere in this file.

- `childEnvironment(domain: TestDomain, overrides: EnvOverrides): NodeJS.ProcessEnv` - build a fresh object containing every entry of `process.env` whose name does not start with `STARCONTROL_` (compare on `name.toUpperCase()` so a mixed-case Windows variable cannot leak either), so stray developer or CI `STARCONTROL_*` variables never reach the child. Defaults, always present before overrides:

  ```ts
  STARCONTROL_HOST: TEST_HOST,
  STARCONTROL_PORT: String(domain.port),
  STARCONTROL_SITE_DIR: domain.siteDirectory,
  STARCONTROL_DEMO: '1',
  STARCONTROL_LAYOUT: EMPTY_LAYOUT_SEED,
  STARCONTROL_LAYOUT_FILE: domain.layoutFile,
  STARCONTROL_TLS_CERT_FILE: CERT_FILE,
  STARCONTROL_TLS_KEY_FILE: KEY_FILE,
  ```

  Merge `{ ...defaults, ...overrides }` and apply each entry: a value of `undefined` (an override key set to `undefined`) **deletes** the variable from the child env, any string sets it. The base defaults therefore describe a TLS-starting child; a case that wants a variable unset passes it as `undefined` (this is how the plain HTTP test unsets both TLS variables and how the one-variable test unsets one of the two defaults).

- `startServerChild(env: NodeJS.ProcessEnv): ServerChild` - spawn the real compiled entry exactly as:

  ```ts
  const child = spawn(process.execPath, [path.join(import.meta.dirname, 'ServerMain.js')], {
    cwd: process.cwd(),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  ```

  Keep the `stdio` literal inline in the `spawn` call so TypeScript selects the `ChildProcessByStdio<null, Readable, Readable>` overload (non-null `child.stdout`/`child.stderr`); if the compiler ever widens the literal, keep it inline and guard the streams inside `startServerChild` with explicit null checks instead of `!` assertions. Collect `stdout` and `stderr` as UTF-8 strings on each `data` event. Create `const exit = new Promise<ExitStatus>((resolve) => { child.once('close', (code, signal) => resolve({ code, signal })); });` - resolve on `close`, not `exit`, so all collected output is complete before `waitForExit()` resolves. Return a plain object whose members are arrow functions closing over the mutable state (so the object can be spread):

  - `stdout(): string` and `stderr(): string` return what has been collected so far.
  - `waitForExit(): Promise<ExitStatus>` returns `exit` (resolved on `close`, so collected output is complete).
  - `waitForLine(line: string): Promise<void>` - resolves immediately when `stdout()` split on `/\r?\n/` already contains `line` as a complete line; rejects immediately when the child has already closed and the line is absent; otherwise registers a waiter settled by the `data` handler (on every chunk) and by the `close` handler, bounded by `withTimeout(..., LINE_WAIT_TIMEOUT_MS, ...)`. No polling sleeps. The error names the expected line and carries the collected stdout and stderr (and, when the child exited, the exit code and signal). Remove a waiter once settled.

- `stopServerChild(server: ServerChild): Promise<void>` - when the child is still running (`child.exitCode === null && child.signalCode === null`) call `child.kill()` (on Windows this terminates the process; there is no graceful SIGTERM path and the server does not need one), then `await withTimeout(server.waitForExit(), EXIT_WAIT_TIMEOUT_MS, ...)`; an already exited child only awaits the bounded exit.

- `withTimeout<T>(promise: Promise<T>, milliseconds: number, message: string): Promise<T>` - `Promise.race`-style bound implemented with `setTimeout`/`clearTimeout` (cleared when the promise settles; `timer.unref()` so the timer never keeps the test process alive); rejects with `new Error(message)` on expiry. Use it only for the wait bounds, never as a sleep.

- `startTestServer(t: TestContext, overridesFor: (directory: string) => EnvOverrides = () => ({})): Promise<TestServer>` -
  1. `const directory = await mkdtemp(path.join(tmpdir(), 'starcontrol-servermain-'));` (temp files only under `os.tmpdir()`).
  2. Declare `let childServer: ServerChild | undefined;` and register the single teardown **before** writing files or spawning: `t.after(async () => { if (childServer !== undefined) { await stopServerChild(childServer); } await rm(directory, { recursive: true, force: true }); });` - kill a still-running child, await its exit (bounded), then remove the temp directory, even when the test body failed earlier.
  3. Create `siteDirectory = path.join(directory, 'site')` with `mkdir(siteDirectory, { recursive: true })` and write `site/index.html` (`INDEX_HTML`), `site/manifest.webmanifest` (`MANIFEST_TEXT`) and `site/sw.js` (`SERVICE_WORKER_TEXT`), all as `'utf8'`.
  4. `const port = await freePort();` and `const layoutFile = path.join(directory, 'layout.json');` - the layout file does not exist up front and is never the repository-root `starcontrol-layout.json`.
  5. `const env = childEnvironment({ port, siteDirectory, layoutFile }, overridesFor(directory));`
  6. `childServer = startServerChild(env);` then return `{ ...childServer, directory, siteDirectory, layoutFile, port }`.

- `assertLayoutFileMissing(file: string): Promise<void>` - `await assert.rejects(readFile(file, 'utf8'), (error: Error) => (error as NodeJS.ErrnoException).code === 'ENOENT');`.

- `tcpConnectFails(port: number): Promise<void>` - `net.connect(port, TEST_HOST)`; on `'connect'` destroy the socket and reject with an error stating that something is listening on `127.0.0.1:<port>`; on `'error'` resolve only when `(error as NodeJS.ErrnoException).code === 'ECONNREFUSED'` and reject with the original error otherwise.

- `httpRequest(options: RequestOptions): Promise<Reply>` and `httpsRequest(options: SecureRequestOptions): Promise<Reply>` - wrappers over `node:http`/`node:https`. `httpRequest` calls `http.request({ host: TEST_HOST, port: options.port, method: options.method, path: options.path, headers: requestHeaders(options) }, (response) => collectReply(response).then(resolve, reject))`; `httpsRequest` is identical with `https.request` and adds `ca: options.ca` and `servername: options.servername` to the options object. Both attach `request.on('error', reject)` and finish with `request.end(options.body)`. `requestHeaders(options)` returns `options.headers` unchanged, or, when `options.body !== undefined`, `{ 'content-length': String(Buffer.byteLength(options.body, 'utf8')), ...options.headers }` so a supplied header can override it. `collectReply(response: IncomingMessage): Promise<Reply>` accumulates `Buffer` chunks on `'data'` and resolves on `'end'` with `{ status: response.statusCode ?? 0, headers: response.headers, body: Buffer.concat(chunks).toString('utf8') }`. Reply `headers` keys are lower-case as delivered by Node.

- `openStateSocket(t: TestContext, port: number, options: StateSocketOptions): Promise<StateSocket>` - create `const client = new WebSocket(\`wss://${TEST_HOST}:${port}/state\`, options);` (options object passed directly as the `ws` `ClientOptions`: `{ ca }` or `{ ca, servername, headers }`), attach `client.on('error', () => undefined)` so an error caused by later killing the server cannot become an uncaught exception, create `const firstMessage = new Promise<string>((resolve) => { client.once('message', (data) => resolve(data.toString())); });` **before** awaiting `open`, register `t.after(() => client.terminate())`, then `await` the `'open'` event (rejecting the await on the first `'error'`); return `{ firstMessage }`. No sleeps.

- `linesOf(text: string): string[]` - `text.split(/\r?\n/)`.

- `stripTrailingNewline(text: string): string` - `text.replace(/\r?\n$/, '')` (one trailing newline of the `console.error` output).

**The five tests (exact titles; each uses `test(title, TEST_TIMEOUT, async (t) => { ... })`).**

1. `serves HTTPS with the configured certificate and answers the PWA, action, layout and state endpoints`

   - `const server = await startTestServer(t);` (base defaults: both TLS fixture paths set).
   - `const localhostLine = \`StarControl deck: https://localhost:${server.port}/\`; await server.waitForLine(localhostLine);`
   - Startup output: `const deckLines = linesOf(server.stdout()).filter((entry) => entry.startsWith('StarControl deck: '));` - `assert.equal(deckLines.filter((entry) => entry === localhostLine).length, 1);` every `deckLines` entry starts with `StarControl deck: https://` (the LAN loop may add zero or more `StarControl deck: https://<lan-ip>:<port>/` lines; do not assert a count); `assert.ok(!server.stdout().includes('StarControl deck: http://'));` the certificate paths and host names are not logged: `assert.ok(!server.stdout().includes(CERT_FILE)); assert.ok(!server.stdout().includes(KEY_FILE)); assert.ok(!server.stdout().includes(DECK_TEST_HOST));`.
   - Page, manifest, service worker over HTTPS, each with `ca: CERTIFICATE_TEXT`:
     - `GET /` -> 200, `headers['content-type'] === 'text/html; charset=utf-8'`, body `INDEX_HTML`.
     - `GET /manifest.webmanifest` -> 200, `headers['content-type'] === 'application/manifest+json'`, body `MANIFEST_TEXT`.
     - `GET /sw.js` -> 200, `headers['content-type'] === 'text/javascript; charset=utf-8'`, body `SERVICE_WORKER_TEXT`.
   - `const origin = \`https://127.0.0.1:${server.port}\`;`
   - Action: `POST /action` with `headers: { 'content-type': 'application/json', origin }`, `body: '{"command":"gear-toggle"}'`, `ca: CERTIFICATE_TEXT` -> 200, `headers['content-type'] === 'application/json; charset=utf-8'`, `headers['cache-control'] === 'no-store'`, body `{"status":"accepted"}` (demo source: `collector.start()` runs in the same synchronous tick after the deck lines and `DemoTelemetrySession` emits its online step synchronously, so the state is online before the child can answer a request; no wait or sleep is needed).
   - Layout write: `PUT /layout` with `headers: { 'content-type': 'application/json', origin }`, `body: EMPTY_LAYOUT_DOCUMENT`, `ca: CERTIFICATE_TEXT` -> 200, `headers['content-type'] === 'application/json; charset=utf-8'`, `headers['cache-control'] === 'no-store'`, body `EMPTY_LAYOUT_DOCUMENT`, and `assert.equal(await readFile(server.layoutFile, 'utf8'), \`${EMPTY_LAYOUT_DOCUMENT}\n\`)` (`FileLayoutStorage` writes the document followed by one newline).
   - `GET /layout` with `headers: { origin }`, `ca: CERTIFICATE_TEXT` -> 405, `headers['content-type'] === 'text/plain; charset=utf-8'`, `headers.allow === 'PUT'`, body `'Method not allowed'` (`LayoutEndpoint` is PUT-only).
   - State stream: `const socket = await openStateSocket(t, server.port, { ca: CERTIFICATE_TEXT });` then parse `await socket.firstMessage` as `StateSnapshotMessage` and assert `type === 'state'` and `state.slots.length === DeckLayout.slotCount`.
   - Certificate host-name admission through the real env/config wiring: `httpsRequest({ port: server.port, method: 'GET', path: '/', ca: CERTIFICATE_TEXT, servername: DECK_TEST_HOST, headers: { host: \`${DECK_TEST_HOST}:${server.port}\`, origin: \`https://${DECK_TEST_HOST}:${server.port}\` } })` -> 200, body `INDEX_HTML`.

2. `serves plain HTTP and rejects an https Origin when no TLS variables are set`

   - `const server = await startTestServer(t, () => ({ STARCONTROL_TLS_CERT_FILE: undefined, STARCONTROL_TLS_KEY_FILE: undefined }));`
   - `const localhostLine = \`StarControl deck: http://localhost:${server.port}/\`; await server.waitForLine(localhostLine);`
   - Every `StarControl deck: ` line in `server.stdout()` starts with `StarControl deck: http://` (the `localhost` line appears exactly once); `assert.ok(!server.stdout().includes('StarControl deck: https://'));`.
   - `httpRequest({ port: server.port, method: 'GET', path: '/' })` -> 200, `headers['content-type'] === 'text/html; charset=utf-8'`, body `INDEX_HTML`.
   - `httpRequest({ port: server.port, method: 'GET', path: '/', headers: { origin: \`https://127.0.0.1:${server.port}\` } })` -> 403, `headers['content-type'] === 'text/plain; charset=utf-8'`, body `'Forbidden'` (an `https:` origin is still rejected on a plain HTTP server).

3. `refuses to start and listens on nothing when the certificate file is missing`

   - `const server = await startTestServer(t, (directory) => ({ STARCONTROL_TLS_CERT_FILE: path.join(directory, 'missing-cert.pem') }));` (the key stays the fixture `KEY_FILE` from the defaults).
   - `assert.deepEqual(await server.waitForExit(), { code: 1, signal: null });`
   - `const missingCertFile = path.join(server.directory, 'missing-cert.pem');`
   - `assert.equal(stripTrailingNewline(server.stderr()), \`Cannot read TLS certificate file "${missingCertFile}" (STARCONTROL_TLS_CERT_FILE): ENOENT\`);` (exact equality; the resolved path is the one configured, and the message has no trailing period).
   - `assert.equal(server.stdout(), '');` (no `StarControl deck:`, no `StarControl telemetry:` and no `StarControl layout:` line).
   - `await tcpConnectFails(server.port);`
   - `await assertLayoutFileMissing(server.layoutFile);`

4. `refuses to start and listens on nothing when the certificate and key are not a matching pair`

   - `const server = await startTestServer(t, () => ({ STARCONTROL_TLS_KEY_FILE: OTHER_KEY_FILE }));` (the certificate stays the fixture `CERT_FILE` from the defaults).
   - `assert.deepEqual(await server.waitForExit(), { code: 1, signal: null });`
   - `const stderr = stripTrailingNewline(server.stderr());` `assert.ok(stderr.startsWith(\`TLS certificate "${CERT_FILE}" and key "${OTHER_KEY_FILE}" are not a valid matching pair: \`), stderr);` - do not assert the OpenSSL text after the colon (it belongs to the Node/OpenSSL build and is pinned by `TlsCredentials.test.ts`).
   - `assert.equal(server.stdout(), '');`
   - `await tcpConnectFails(server.port);`
   - `await assertLayoutFileMissing(server.layoutFile);`

5. `refuses to start when only one TLS variable is set`

   One test, two cases in a loop (two child starts, each with its own temp directory, port and teardown). The cases, as `{ overrides: EnvOverrides; message: string }` entries:

   - `{ overrides: { STARCONTROL_TLS_KEY_FILE: undefined }, message: 'STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.' }` (cert remains the default `CERT_FILE`)
   - `{ overrides: { STARCONTROL_TLS_CERT_FILE: undefined }, message: 'STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.' }` (key remains the default `KEY_FILE`)

   Per case: `const server = await startTestServer(t, () => overrides);` `assert.deepEqual(await server.waitForExit(), { code: 1, signal: null }, message);` `assert.equal(stripTrailingNewline(server.stderr()), message);` `assert.equal(server.stdout(), '');` `await tcpConnectFails(server.port);` `await assertLayoutFileMissing(server.layoutFile);`.

**Hygiene.** Five `test()` cases, no `test.skip`/`test.only`, no fixed sleeps, no fixed port, no certificate generated or written at test time (the fixture is only read), no write into the repository tree (all temp files under `os.tmpdir()`), no assertion on the number of LAN `StarControl deck:` lines, no assertion on `parseLayoutDocument`/`StateMessageCodec` internals (plain JSON parsing suffices), every spawned child killed and awaited and every temp directory removed in `t.after` even on failure.

## Constraints

- Only the two owned paths may be touched: `src/CompositionRoot/ServerMain.ts` and `src/CompositionRoot/ServerMain.test.ts`, plus the workflow updates (this Task document's Progress/Implementation Notes and the Feature document's Task 08 checkbox). Do not modify `NodeWebServer.ts`, `TlsCredentials.ts`, `ServerConfig.ts`, `WebRequestAdmission.ts`, their tests, `NodeWebServer.tls.test.ts`, `playwright.config.ts`, `test/functional/support/*`, existing specs, the Story/architecture/Feature documents, other Task documents or `.agent/MEMORY.md`. If a dependency contract is missing or different from "Dependencies", stop and report to the Technical Architect.
- `ServerMain.ts` stays a composition root: no filesystem, certificate or admission code in it; only the early `loadTlsCredentials` call, the conditional `tls` option, the `scheme` variable and the two deck log lines are new. Startup line order (telemetry line before `server.start()`, deck lines after `readPort()`, layout line after the deck lines, then `collector.start()`), the error handling of `main().catch` and every other function stay unchanged. No new exported name.
- No comments in `ServerMain.ts` or `ServerMain.test.ts`. No new `console.*` output, no `process.exit`, no swallowed error. Contract strings are copied verbatim (three refusal messages; the two `ServerConfig` messages carry a trailing period, the two `TlsCredentials` messages do not).
- No new dependency (`ws` is an existing dependency), no `test.skip`/`test.only`, no fixed sleeps, no fixed ports, no certificate or key generated at test time. Temp files only under `os.tmpdir()` via `mkdtemp`; the temp layout file is never the repository-root `starcontrol-layout.json`; the spawned child gets a cleaned environment (inherited `STARCONTROL_*` removed) and `cwd: process.cwd()`; every child is killed and awaited and every temp directory removed in `t.after`, also on failure.
- TypeScript strictness from `tsconfig.base.json` applies (`strict`, `verbatimModuleSyntax` -> `import type`, `noUncheckedIndexedAccess`, NodeNext -> `.js` extensions on relative imports). Build output: `build/CompositionRoot/ServerMain.js` and `build/CompositionRoot/ServerMain.test.js`; `test/fixtures/` is not compiled by any tsconfig.
- Never log or echo the certificate paths or the certificate's host names from `ServerMain.ts`; the test asserts their absence from stdout.

## Verification

Run from the repository root; record the outputs in Implementation Notes.

- `npm run typecheck` -> exit 0 (Core import gate plus the five tsconfigs; the new test file is compiled by `tsconfig.json` and lives in `CompositionRoot/`, so it imports no Core module).
- `npm test` -> `build:server`, `build:view`, then `node --test "build/**/*.test.js"`: all pass, 0 failed, 0 skipped. Task 08 adds exactly 5 tests (in `build/CompositionRoot/ServerMain.test.js`); the total is the measured pre-task total + 5 (PwaInstall Task 04 left 438; Task 05 adds 15 = 6 in `ServerConfig.test.ts` + 9 in `TlsCredentials.test.ts`; Tasks 06 and 07 add their own per their Task documents). Record the printed `# tests` / `# pass` / `# fail` / `# skipped` figures.
- Targeted: `npm run build:server` then `node --test "build/CompositionRoot/ServerMain.test.js"` from the repository root -> 5 pass, 0 failed, 0 skipped (the cwd must be the repository root: the child `cwd`, the fixture paths and `import.meta.dirname` all depend on it).
- `npm run build` -> exit 0; `build/CompositionRoot/ServerMain.js` and `build/CompositionRoot/ServerMain.test.js` exist; the `dist/site` bundle sizes are unchanged versus HEAD (no browser asset touched).
- Optional functional sanity for the untouched plain HTTP path: `npm run build && npm run build:harness && npx playwright test pwa-acceptance.spec.ts` -> passes, 0 skipped; the ten servers 8429-8438 spawn `build/CompositionRoot/ServerMain.js` with no TLS variables, so their `http://` startup and the acceptance spec stay as before (the run creates `build/playwright-layouts/` as today; no ignore-file change).
- Mutation checks on `src/CompositionRoot/ServerMain.ts` (apply one, `npm run build:server`, run `node --test "build/CompositionRoot/ServerMain.test.js"`, revert and rebuild; the tree must be clean and green again afterwards):
  - (a) Move the `const tls = ...` line after `await server.start()` -> refusal tests 3, 4 and 5 fail: the child has printed the deck line and bound the port before the throw, and because the listening server keeps the event loop alive after `main().catch` sets `process.exitCode = 1`, the child does not exit, so `waitForExit()` never resolves and the test fails at its 20 s timeout (teardown then kills the child). A variant placed after the telemetry line only (`console.log(telemetryStartupLine(config.telemetry))` before the load) -> refusal tests 3, 4 and 5 fail on `assert.equal(server.stdout(), '')` with `StarControl telemetry: demo source\n`; stderr, exit code, closed port and missing layout file are unchanged in that variant. A variant that skips the early call and loads inside the `new NodeWebServer({...})` options object -> the refusal tests stay green: `LayoutService.start` with the 21-slot empty seed and a missing layout file writes nothing, and no startup line has been printed yet when the options are built, so this placement is not observable through the child process with this test design and is caught only by reading `ServerMain.ts` (to make it observable a refusal case would have to start with a legacy 15-entry layout file, whose migration rewrites the file inside `layoutService.start`; that is outside this task's fixed test design and is reported to the Technical Architect).
  - (b) Hard-code `http://` in the two deck log lines -> test 1 fails: `waitForLine` for `StarControl deck: https://localhost:<port>/` rejects after 10 s with the collected stdout showing `StarControl deck: http://localhost:<port>/`; tests 2-5 stay green.
  - (c) Remove the `...(tls === undefined ? {} : { tls })` spread while keeping the early load and the `scheme` -> test 1 passes the log assertions and fails on the first HTTPS request (`GET /`): the plain HTTP server cannot answer a TLS handshake, so `httpsRequest` rejects with a TLS/protocol error. Removing the load as well changes the log to `http://` and test 1 fails in `waitForLine` after 10 s with stdout showing the `http://` line.
  - (d) Load unconditionally, ignoring `config.tls === undefined` (for example `const tls = loadTlsCredentials(config.tls ?? { certFile: '', keyFile: '' });` or `loadTlsCredentials({ certFile: '', keyFile: '' })`) -> test 2 (plain HTTP) fails: the child exits 1 before listening, `waitForLine('StarControl deck: http://localhost:<port>/')` rejects at child close with the collected stderr `Cannot read TLS certificate file "" (STARCONTROL_TLS_CERT_FILE): ENOENT`, and no `http://` line is ever printed; tests 1, 3, 4 and 5 stay green (they configure TLS or expect a refusal).
  - (e) Move `console.log(telemetryStartupLine(config.telemetry));` above the `loadTlsCredentials` call -> refusal tests 3, 4 and 5 fail on `assert.equal(server.stdout(), '')` (stdout contains `StarControl telemetry: demo source`); exit code, stderr, closed port and missing layout file are unchanged.
- Owned-tree check: `git status --short` shows no changes beyond the two owned files and the workflow edits (this Task document's Progress/Implementation Notes and the Feature document's Task 08 checkbox); no temp directory or layout file is left in the repository tree.
