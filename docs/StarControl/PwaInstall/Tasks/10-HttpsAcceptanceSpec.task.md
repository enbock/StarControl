# Task 10 - Playwright HTTPS acceptance spec

Contract version: v1

## Dependencies

- Task 08 - HTTPS wiring and startup in `ServerMain` (which depends on Tasks 05, 06 and 07): supplies `STARCONTROL_TLS_CERT_FILE`, `STARCONTROL_TLS_KEY_FILE`, the HTTPS listener, scheme-aware admission and the startup line `StarControl deck: https://localhost:<port>/`.
- Task 05 - committed test-only certificate fixture: `test/fixtures/tls/cert.pem` (SAN `DNS:localhost, DNS:deck.test, IP:127.0.0.1, IP:::1`) and `test/fixtures/tls/key.pem`; `test/fixtures/tls/other-key.pem` is used only by mutation check 6.
- Existing Playwright setup and support: `playwright.config.ts` (plain-HTTP demo server 8429 and the other nine servers stay untouched), `test/functional/support/deckPage.ts`, `deckServers.ts`, `pageErrors.ts`, `stateSnapshots.ts`.
- Existing code read-only here: `src/Core/Deck/LayoutDocument.ts` (`encodeLayoutDocument`), `src/Application/Deck/Controller/ActionEndpoint.ts`, `src/Application/Deck/Controller/LayoutEndpoint.ts`.
- Read-only references: `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md`, `HttpsServing.story.md` (AC 4 and the endpoint part of AC 1 are pinned here; AC 5 is the README, Task 09).

## Size

M - one new Playwright spec with two AC-named tests (AC 4 at both viewports and AC 1 endpoints at one), a spec-spawned HTTPS `ServerMain`, browser launch flags, bounded readiness and teardown; no production, support, config or dependency change.

## Progress

- [ ] Not started

## Goal

Pin AC 4 at both viewports against a real HTTPS server started with the committed test-only certificate - secure context, registered and activated service worker with root controller, no caches, `/state` over `wss://deck.test:<port>/state`, manifest and representative assets served over HTTPS, and the head and visible page equal to the plain-HTTP demo page - and pin AC 1 for `POST /action`, `GET /layout` and `PUT /layout` over HTTPS. Out of scope: production, support, config and existing-spec changes, README and AC 5, certificate generation, install UI or phone checks, and any change to the ten plain-HTTP Playwright servers.

## Files to create / change

- `test/functional/pwa-https.spec.ts` (new)

## Implementation instructions

Spec-only task: create `test/functional/pwa-https.spec.ts`; do not edit `playwright.config.ts`, `test/functional/support/*`, the existing specs, `src/`, `README.md`, the fixture, or `package.json`. The spec contains no comments. The two test titles below are verbatim.

### Module setup and browser launch

Imports from `@playwright/test` are `expect` and `test`, plus `type Page` for the page helpers (`type Browser` only if a local helper annotates the browser). Node imports: `spawn` and `type ChildProcess` from `node:child_process`; `createHash` and `X509Certificate` from `node:crypto`; `readFileSync` from `node:fs`; `mkdtemp` and `rm` from `node:fs/promises`; `createServer` from `node:net`; `tmpdir` from `node:os`; and `path` from `node:path`. Support imports: `MANIFEST_PATH`, `SLOT_COUNT`, `VIEWPORTS`, `awaitServiceWorkerActive`, `expectSnapshotShape`, `openDeckAt`, `readPageStructure`, `watchStateSocket` from `./support/deckPage.js`; `EMPTY_LAYOUT`, `layoutEntries` from `./support/deckServers.js`; `recordPageErrors` from `./support/pageErrors.js`; `emptySlots` from `./support/stateSnapshots.js`. Import `encodeLayoutDocument` from `../../src/Core/Deck/LayoutDocument.js` - from a spec directly in `test/functional`, `../../src` reaches the repository-root `src` directory (the `../../../src` depth is for files one level deeper under `test/functional/support`).

Define these module constants:

```ts
const HTTPS_HOST = 'deck.test';
const HTTP_DECK_URL = 'http://127.0.0.1:8429/';
const SERVER_ENTRY = 'build/CompositionRoot/ServerMain.js';
const SITE_DIRECTORY = 'dist/site';
const TEMP_DIRECTORY_PREFIX = 'starcontrol-https-';
const LAYOUT_FILE_NAME = 'layout.json';
const SERVICE_WORKER_PATH = '/sw.js';
const STATE_SOCKET_PATH = '/state';
const ACTION_PATH = '/action';
const LAYOUT_PATH = '/layout';
const MANIFEST_NAME = 'StarControl';
const MANIFEST_MEDIA_TYPE = 'application/manifest+json';
const SERVICE_WORKER_MEDIA_TYPE = 'text/javascript; charset=utf-8';
const CSS_MEDIA_TYPE = 'text/css; charset=utf-8';
const FONT_MEDIA_TYPE = 'font/ttf';
const PNG_MEDIA_TYPE = 'image/png';
const SVG_MEDIA_TYPE = 'image/svg+xml';
const JSON_REQUEST_MEDIA_TYPE = 'application/json';
const JSON_MEDIA_TYPE = 'application/json; charset=utf-8';
const TEXT_MEDIA_TYPE = 'text/plain; charset=utf-8';
const NO_STORE_CACHE_CONTROL = 'no-store';
const OK_STATUS = 200;
const METHOD_NOT_ALLOWED_STATUS = 405;
const POST_METHOD = 'POST';
const PUT_METHOD = 'PUT';
const ACTIVATED_STATE = 'activated';
const WORKER_ACTIVATION_TIMEOUT_MS = 10000;
const STARTUP_TIMEOUT_MS = 15000;
const ACTION_COMMAND_BODY = '{"command":"gear-toggle"}';
const ACTION_ACCEPTED_BODY = '{"status":"accepted"}';
const CERT_FILE = path.resolve(process.cwd(), 'test/fixtures/tls/cert.pem');
const KEY_FILE = path.resolve(process.cwd(), 'test/fixtures/tls/key.pem');
const PAGE_ASSET_CHECKS = [
  { path: '/deck.css', mediaType: CSS_MEDIA_TYPE, hasBody: false },
  { path: '/deck.js', mediaType: SERVICE_WORKER_MEDIA_TYPE, hasBody: true },
  { path: '/fonts/SairaCondensed-Bold.ttf', mediaType: FONT_MEDIA_TYPE, hasBody: true },
  { path: '/app-icons/icon-192.png', mediaType: PNG_MEDIA_TYPE, hasBody: true },
  { path: '/assets/contour.svg', mediaType: SVG_MEDIA_TYPE, hasBody: true },
] as const;
```

Compute the SPKI pin at module load from the fixture certificate, then set the file-level launch options:

```ts
const FIXTURE_SPKI_SHA256 = createHash('sha256')
  .update(
    new X509Certificate(readFileSync(CERT_FILE, 'utf8')).publicKey.export({
      type: 'spki',
      format: 'der',
    }),
  )
  .digest('base64');

test.use({
  launchOptions: {
    args: [
      `--host-resolver-rules=MAP ${HTTPS_HOST} 127.0.0.1`,
      `--ignore-certificate-errors-spki-list=${FIXTURE_SPKI_SHA256}`,
    ],
  },
});
```

- The host-resolver rule maps the non-loopback certificate name `deck.test` to `127.0.0.1`; requests therefore carry `Host: deck.test:<port>` and the admission path checks the certificate SAN.
- The SPKI list is scoped to this fixture certificate. Do **not** add `ignoreHTTPSErrors: true` or `--ignore-certificate-errors`. Probed on Chromium 161 / Playwright 1.66.1 (2026-12-30): `ignoreHTTPSErrors: true` alone makes the page a secure context but the service-worker script fetch fails with `An SSL certificate error occurred when fetching the script.`, so registration never happens. With the SPKI flag and the host-resolver rule the worker registers, activates and claims the page without a console error. `--ignore-certificate-errors` would also work but disables verification for every certificate.
- `test.use` applies to the worker's `browser` fixture; all `browser.newContext()` calls below inherit the launch arguments. Contexts are still created explicitly for the per-viewport sizes and for the separate HTTP reference page.

Page helpers:

```ts
interface PageFetchResult {
  readonly status: number;
  readonly headers: {
    readonly contentType: string | null;
    readonly cacheControl: string | null;
    readonly allow: string | null;
  };
  readonly body: string;
}

function fetchInPage(
  page: Page,
  requestPath: string,
  init?: RequestInit,
): Promise<PageFetchResult> {
  const requestInit: RequestInit = init ?? {};
  return page.evaluate(
    async ({ requestPath, requestInit }) => {
      const response = await fetch(requestPath, requestInit);
      return {
        status: response.status,
        headers: {
          contentType: response.headers.get('content-type'),
          cacheControl: response.headers.get('cache-control'),
          allow: response.headers.get('allow'),
        },
        body: await response.text(),
      };
    },
    { requestPath, requestInit },
  );
}

async function waitForActivatedWorker(page: Page): Promise<void> {
  await awaitServiceWorkerActive(page);
  await expect
    .poll(
      () => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state ?? null),
      { timeout: WORKER_ACTIVATION_TIMEOUT_MS },
    )
    .toBe(ACTIVATED_STATE);
}
```

Every HTTPS HTTP assertion below goes through `fetchInPage` (the page's own `fetch`). Never use `page.request` or `context.request` against the HTTPS server: Playwright's Node-side requests do not inherit the Chromium SPKI launch flag and fail the self-signed fixture certificate.

### Server spawn helper

The spec starts its own real server with `spawn(process.execPath, [SERVER_ENTRY], ...)`; the ten configured servers stay plain HTTP and untouched. Load the fixture path constants at module load (shown above). The helper owns a free port, a fresh temp directory and its layout file, a cleaned environment, stdout/stderr collection, the bounded readiness wait and teardown. Internal helper names are free; the environment values, startup line, base URL and cleanup behaviour are fixed.

- Free port: bind `127.0.0.1:0` with `createServer()` from `node:net`, read `address().port`, close the probe and resolve the port; reject on a listen or close error. Do not use a fixed port.
- Temp directory and layout: `mkdtemp(path.join(tmpdir(), 'starcontrol-https-'))`; layout file `path.join(tempDirectory, 'layout.json')` must not exist before startup. Never use the repository-root `starcontrol-layout.json`.
- Environment: start from `{ ...process.env }`, delete every key whose name starts with `STARCONTROL_`, then set exactly:
  - `STARCONTROL_HOST: '127.0.0.1'`
  - `STARCONTROL_PORT: String(port)`
  - `STARCONTROL_SITE_DIR: 'dist/site'`
  - `STARCONTROL_DEMO: '1'`
  - `STARCONTROL_LAYOUT: layoutEntries(EMPTY_LAYOUT)` (the same 21-empty-slot seed as demo server 8429)
  - `STARCONTROL_LAYOUT_FILE: layoutFile`
  - `STARCONTROL_TLS_CERT_FILE: CERT_FILE`
  - `STARCONTROL_TLS_KEY_FILE: KEY_FILE`
- Spawn: `process.execPath` with `[SERVER_ENTRY]`, `cwd: process.cwd()`, `stdio: ['ignore', 'pipe', 'pipe']`, `env` from the builder. Collect stdout and stderr as UTF-8.
- Readiness: wait event-driven until the collected stdout contains the exact line `StarControl deck: https://localhost:<port>/` (split on `/\r?\n/` and test line equality, not a substring). Use the `STARTUP_TIMEOUT_MS` bound. On timeout, reject with the expected line and the collected stdout and stderr. On child `close` before the line, reject immediately with the exit code/signal and the collected output; on a spawn `error`, reject with the error and collected output. Do not print or swallow the child output.
- Base URL: `https://${HTTPS_HOST}:${port}/` with the trailing slash.
- Lifecycle: start in `test.beforeAll`; stop in `test.afterAll`. Teardown must kill the child if it is still running, await its `exit` event, then `rm(tempDirectory, { recursive: true, force: true })`; put the removal in `finally` so a failed startup still cleans up. Wrap the startup body in `try`/`catch`, call the same stop routine in the catch, and rethrow. A busy free-port race must fail through the readiness timeout and its output; never call `test.skip`.

A conforming shape:

```ts
interface RunningHttpsServer {
  readonly baseUrl: string;
  stop(): Promise<void>;
}

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      if (address === null || typeof address === 'string') {
        probe.close(() => reject(new Error('The free-port probe has no TCP address.')));
        return;
      }
      const { port } = address;
      probe.close((error) => {
        if (error === undefined) {
          resolve(port);
          return;
        }
        reject(error);
      });
    });
  });
}

function serverEnvironment(port: number, layoutFile: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('STARCONTROL_')) {
      delete env[key];
    }
  }
  return {
    ...env,
    STARCONTROL_HOST: '127.0.0.1',
    STARCONTROL_PORT: String(port),
    STARCONTROL_SITE_DIR: SITE_DIRECTORY,
    STARCONTROL_DEMO: '1',
    STARCONTROL_LAYOUT: layoutEntries(EMPTY_LAYOUT),
    STARCONTROL_LAYOUT_FILE: layoutFile,
    STARCONTROL_TLS_CERT_FILE: CERT_FILE,
    STARCONTROL_TLS_KEY_FILE: KEY_FILE,
  };
}

function startupLine(port: number): string {
  return `StarControl deck: https://localhost:${port}/`;
}

function whenExited(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const finish = () => {
      child.off('exit', finish);
      child.off('error', finish);
      resolve();
    };
    child.once('exit', finish);
    child.once('error', finish);
  });
}

function waitForStartupLine(
  child: ChildProcess,
  expectedLine: string,
  timeoutMs: number,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let pending = '';
    let settled = false;
    const details = () => `stdout:\n${stdout}\nstderr:\n${stderr}`;
    const finish = (error?: Error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      child.off('close', onClose);
      child.off('error', onError);
      if (error === undefined) {
        resolve();
      } else {
        reject(error);
      }
    };
    const onStdout = (chunk: string) => {
      stdout += chunk;
      if (settled) {
        return;
      }
      pending += chunk;
      if (pending.split(/\r?\n/).includes(expectedLine)) {
        finish();
      }
    };
    const onStderr = (chunk: string) => {
      stderr += chunk;
    };
    const onClose = (code: number | null, signal: NodeJS.Signals | null) => {
      finish(
        new Error(
          `The HTTPS server exited before printing "${expectedLine}" (code ${String(code)}, signal ${String(signal)}).\n${details()}`,
        ),
      );
    };
    const onError = (error: Error) => {
      finish(new Error(`The HTTPS server could not start: ${error.message}.\n${details()}`));
    };
    const timer = setTimeout(() => {
      finish(
        new Error(
          `The HTTPS server did not print "${expectedLine}" within ${timeoutMs} ms.\n${details()}`,
        ),
      );
    }, timeoutMs);
    child.stdout?.setEncoding('utf8');
    child.stderr?.setEncoding('utf8');
    child.stdout?.on('data', onStdout);
    child.stderr?.on('data', onStderr);
    child.once('close', onClose);
    child.once('error', onError);
    if (child.exitCode !== null || child.signalCode !== null) {
      finish(new Error(`The HTTPS server exited before printing "${expectedLine}".\n${details()}`));
    }
  });
}
```

Keep the stdout/stderr listeners attached after readiness so the child cannot block on a full pipe. In `startHttpsServer`, spawn first, create the exit promise immediately, then await readiness; on any failure call the stop closure and rethrow.

```ts
async function startHttpsServer(): Promise<RunningHttpsServer> {
  const port = await findFreePort();
  const tempDirectory = await mkdtemp(path.join(tmpdir(), TEMP_DIRECTORY_PREFIX));
  const layoutFile = path.join(tempDirectory, LAYOUT_FILE_NAME);
  let child: ChildProcess | undefined;
  let exited: Promise<void> | undefined;
  const stop = async () => {
    try {
      if (child === undefined) {
        return;
      }
      if (child.exitCode === null && child.signalCode === null && child.pid !== undefined) {
        child.kill();
      }
      await exited;
    } finally {
      await rm(tempDirectory, { recursive: true, force: true });
    }
  };
  try {
    child = spawn(process.execPath, [SERVER_ENTRY], {
      cwd: process.cwd(),
      env: serverEnvironment(port, layoutFile),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    exited = whenExited(child);
    await waitForStartupLine(child, startupLine(port), STARTUP_TIMEOUT_MS);
    return {
      baseUrl: `https://${HTTPS_HOST}:${port}/`,
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}

let runningServer: RunningHttpsServer | undefined;

function currentServer(): RunningHttpsServer {
  if (runningServer === undefined) {
    throw new Error('The HTTPS test server is not running.');
  }
  return runningServer;
}

test.beforeAll(async () => {
  runningServer = await startHttpsServer();
});

test.afterAll(async () => {
  await runningServer?.stop();
});
```

### Test 1 - AC 4 at both viewports

Loop over `VIEWPORTS`, wrap each entry in `test.describe(viewport.name, () => { ... })`, and create the HTTPS context explicitly with `browser.newContext({ viewport: viewport.size })`; create a second context with the same viewport for the HTTP reference page. Do not set `ignoreHTTPSErrors`. The test title inside each describe is verbatim:

`AC 4: the HTTPS page is a secure context, registers the service worker and keeps the manifest, head and visible page`

Steps, in this order:

1. Resolve `const { baseUrl } = currentServer()`. Create the HTTPS context and page. Register `const errors = recordPageErrors(page)`, then start `const { socket, firstSnapshot } = watchStateSocket(page)` **before** navigation, then `await openDeckAt(page, baseUrl)` (absolute URL; `openDeckAt` already awaits the 200 response, visible `deck-page`, `SLOT_COUNT` slots, fonts and `awaitServiceWorkerActive`). Then `await waitForActivatedWorker(page)`.
2. Assert the `/state` socket: `const connected = await socket; const connectedUrl = new URL(connected.url());` protocol `wss:`, pathname `/state`, host equal to `new URL(baseUrl).host` (that is `deck.test:<port>`). Then `const snapshot = await firstSnapshot; expectSnapshotShape(snapshot);` - the demo snapshot is online with `actor` and `vehicle`, which the helper accepts.
3. Read the page context in one evaluate and assert exact equality:

   ```ts
   const pageContext = await page.evaluate(async () => ({
     protocol: location.protocol,
     origin: location.origin,
     isSecureContext: window.isSecureContext,
     hasServiceWorker: 'serviceWorker' in navigator,
     controller: navigator.serviceWorker.controller?.scriptURL ?? null,
     caches: await caches.keys(),
   }));
   ```

   Expected: `protocol: 'https:'`, `origin: new URL(baseUrl).origin` (`https://deck.test:<port>`), `isSecureContext: true`, `hasServiceWorker: true`, `controller: new URL(SERVICE_WORKER_PATH, baseUrl).href` (`https://deck.test:<port>/sw.js`), `caches: []`.
4. Assert the head's manifest link directly by reading the `href` attribute values, not the resolved DOM property: `Array.from(document.head.querySelectorAll('link[rel="manifest"]'), (link) => link.getAttribute('href'))` equals `[MANIFEST_PATH]` (`['/manifest.webmanifest']`). Do not use `link.href`, which returns the absolute `https://deck.test:<port>/manifest.webmanifest`. This direct HTTPS guard makes AC 4's manifest/head guarantee observable; the head-versus-head comparison alone cannot catch a link removed from the one shared `dist/site/index.html` because both pages would lose it together.
5. In-page fetches, all through `fetchInPage`, with response media type read from `headers.contentType`:
   - `MANIFEST_PATH` (`/manifest.webmanifest`): status `200`, content type `application/manifest+json`, `JSON.parse(body).name === 'StarControl'`.
   - `SERVICE_WORKER_PATH` (`/sw.js`): status `200`, content type `text/javascript; charset=utf-8`, non-empty body (`body.trim().length > 0`).
   - Each entry of `PAGE_ASSET_CHECKS`: status `200`, exact declared media type, and for `/deck.js`, `/fonts/SairaCondensed-Bold.ttf`, `/app-icons/icon-192.png`, `/assets/contour.svg` a non-empty body. For `/deck.js` assert non-empty only; do not assert a body prefix. `/deck.css` asserts status and `text/css; charset=utf-8` only.
6. Open the HTTP reference page in a fresh context `{ viewport: viewport.size }`, record `const httpErrors = recordPageErrors(httpPage)`, then `await openDeckAt(httpPage, HTTP_DECK_URL)` (`http://127.0.0.1:8429/`, same build and empty seed layout). Assert:
   - `document.head.innerHTML` of the HTTPS page equals that of the HTTP page;
   - `readPageStructure(page)` equals `readPageStructure(httpPage)`; also assert the HTTPS structure's `gridChildren` has length `SLOT_COUNT` (21);
   - `httpErrors` equals `[]`.
   Close the HTTP context in `finally`.
7. Close the HTTPS context in `finally`; assert `errors` equals `[]` before leaving the outer `try`.

If an assertion throws, the `finally` blocks close both contexts. Never reuse the reference HTTP page for writes.

### Test 2 - AC 1 endpoints over HTTPS

Use one viewport - the first `VIEWPORTS` entry, guarded for `noUncheckedIndexedAccess` (`const [viewport] = VIEWPORTS; if (viewport === undefined) throw new Error(...)`). Create `browser.newContext({ viewport: viewport.size })`, a page and `const errors = recordPageErrors(page)`, then `await openDeckAt(page, baseUrl)`. The test title is verbatim:

`AC 1: /action and /layout behave over HTTPS as over HTTP`

All endpoint requests go through `fetchInPage` against the page's own HTTPS origin, in this order:

1. `POST /action` with `headers: { 'Content-Type': 'application/json' }` and body `{"command":"gear-toggle"}`: status `200` `application/json; charset=utf-8`, `cache-control` exactly `no-store`, body `{"status":"accepted"}` (demo source).
2. `GET /layout` (no init): status `405` `text/plain; charset=utf-8`, `allow` header exactly `PUT` (the endpoint is PUT-only, as over HTTP). Chromium logs this expected failed fetch to the console as `Failed to load resource: the server responded with a status of 405`; it is the one console entry Test 2 tolerates.
3. `PUT /layout` with `headers: { 'Content-Type': 'application/json' }` and body `encodeLayoutDocument(emptySlots())` (the 21-slot empty document `{"slots":[null,...]}`, matching the seeded layout): status `200` `application/json; charset=utf-8`, `cache-control` `no-store`, body exactly equal to the sent document. The PUT writes the already-seeded empty 21-slot document, so it is idempotent and does not change the layout Test 1 compares against 8429 even when both tests share a worker's server; do not add `serial` mode or a second server.
4. `caches.keys()` in the page is still `[]`.
5. Assert `errors` equals exactly `['console error: Failed to load resource: the server responded with a status of 405']`. This exact equality also keeps the page-error assertion at zero: any `page error:` entry or any other console error fails it. Close the context in `finally`.

The PUT writes only the spawned server's temp `STARCONTROL_LAYOUT_FILE`. Never send `PUT /layout` to the configured 8429-8438 servers, and never write the repository-root `starcontrol-layout.json`.

## Constraints

- Only `test/functional/pwa-https.spec.ts` is created or changed by this task. Do not modify `playwright.config.ts`, `test/functional/support/*`, existing specs, production code, fixtures, `package.json`, this Task document's other sections, or `.agent/MEMORY.md` (the Developer's workflow Progress/implementation notes and Feature checkbox updates remain the usual workflow edits).
- No comments in the spec. No `test.skip`, `test.only` or `test.fixme`. No new dependency.
- Test 1 keeps its strict zero page/console error assertions (`errors` and `httpErrors` equal `[]`). Test 2 asserts `errors` equals exactly `['console error: Failed to load resource: the server responded with a status of 405']` for the expected `GET /layout` 405; no other console error and no page error is tolerated, and this exact-array assertion is not a blanket error allowance.
- No `ignoreHTTPSErrors` and no `--ignore-certificate-errors`; the launch flags are exactly the host-resolver rule for `deck.test` plus the fixture SPKI hash.
- Every HTTPS HTTP assertion must run as a page `fetch` via `fetchInPage`; never use `page.request` or `context.request` against the HTTPS server. The reference HTTP page is read-only and uses no request API either.
- Keep the server temp layout file under the temp directory; never create or write the repository-root `starcontrol-layout.json`; never `PUT /layout` against ports 8429-8438.
- Kill the spawned child, await its exit and remove the temp directory in `try`/`finally` teardown, including after a failed startup. A busy port must fail through the bounded readiness timeout and its collected output, never through `test.skip`.
- Do not use `VIEWPORTS` with literal slot counts: derive the empty document from `emptySlots()` and pin the slot count through `SLOT_COUNT`/`emptySlots()`.
- Keep the two test titles verbatim and the AC 4 test at both viewports.

## Verification

Run from the repository root and record the measured outputs and mutation failures in the implementation notes the Developer adds after implementation (do not add an Implementation Notes section to this Task document).

- `npm run typecheck` -> exit 0. This includes `tsconfig.functional.json`, so it proves the `../../src/Core/Deck/LayoutDocument.js` import, the `Page`/`RequestInit` types and the strict `noUncheckedIndexedAccess` guard compile.
- `npm run build` -> exit 0; `build/CompositionRoot/ServerMain.js` and `dist/site` exist. This task changes no production source, so the site bundles stay as built after Task 08.
- `npx playwright test pwa-https.spec.ts` -> 3 passed (AC 4 at both viewports plus AC 1 endpoints), 0 failed, 0 skipped. Test 1 still records zero console/page errors; Test 2 records exactly the expected `/layout` 405 console entry `console error: Failed to load resource: the server responded with a status of 405` and no page error.
- `npx playwright test pwa-https.spec.ts --repeat-each=2` -> 6 passed, 0 failed, 0 skipped.
- `npm run test:functional` -> all passed, 0 failed, 0 skipped; record the measured total (previous total plus the 3 new tests) and duration. Existing specs, including the PWA HTTP specs, must be unchanged and green; the ten configured servers stay plain HTTP.
- `git status --short` -> only `test/functional/pwa-https.spec.ts` added by this task (plus the workflow document edits).
- Mutation checks (apply one, run the targeted `npx playwright test pwa-https.spec.ts` command, revert, rebuild only where noted; the tree must be clean and the positive run green afterwards):
  1. Remove the `--ignore-certificate-errors-spki-list=...` launch argument. Without `ignoreHTTPSErrors`, navigation to the untrusted fixture fails in `openDeckAt` at `page.goto` with a certificate error (`net::ERR_CERT_AUTHORITY_INVALID` or equivalent); the service worker never registers. Both AC 4 tests and the AC 1 test fail (all open the HTTPS base URL); run `-g "AC 4"` to isolate the two AC 4 failures. The probed `An SSL certificate error occurred when fetching the script.` error is specific to the rejected `ignoreHTTPSErrors: true` setup, not to this spec.
  2. Remove the `--host-resolver-rules=MAP deck.test 127.0.0.1` launch argument. `deck.test` does not resolve and `openDeckAt` fails at `page.goto` with `net::ERR_NAME_NOT_RESOLVED`; all tests that open the HTTPS base URL fail.
  3. Change the HTTPS base URL to `http://127.0.0.1:<port>/` instead of `https://deck.test:<port>/`. The TLS server refuses a plain HTTP request (handshake/connection reset); `page.goto` fails in `openDeckAt` with a connection error (`net::ERR_CONNECTION_RESET` / `ERR_EMPTY_RESPONSE` or equivalent); all tests using that base URL fail.
  4. Remove `<link rel="manifest" href="/manifest.webmanifest">` from the built `dist/site/index.html`. The AC 4 tests fail at the direct manifest-link assertion (`manifestHrefs` `[]` versus `["/manifest.webmanifest"]`), and the existing `pwa-acceptance.spec.ts` AC 3 fails too; the bare head `innerHTML` comparison would still pass because both pages serve the same edited artifact. The AC 1 test passes. Restore the artifact with `npm run build`.
  5. Seed the spawned HTTPS server with `STARCONTROL_LAYOUT: layoutEntries(SHARED_LAYOUT)` instead of `EMPTY_LAYOUT` (temporary import of `SHARED_LAYOUT`). The AC 4 tests fail at `readPageStructure` equality (the HTTPS page renders the shared layout buttons, the 8429 reference page is empty); `expectSnapshotShape` still passes, and the AC 1 test still passes because its endpoints are unchanged. Restore the spec.
  6. Point `STARCONTROL_TLS_KEY_FILE` at `test/fixtures/tls/other-key.pem`. Startup fails fast before readiness: `beforeAll` rejects with the collected stderr containing `TLS certificate "...cert.pem" and key "...other-key.pem" are not a valid matching pair:` and the OpenSSL detail; the test suite fails with that output and no test passes. Restore the spec.
