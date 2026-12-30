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

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 on top of `3fd2115` (Task 08 committed), not committed. Only `test/functional/pwa-https.spec.ts` (new, 421 lines) plus the workflow edits; `playwright.config.ts`, `test/functional/support/*`, existing specs, `src/`, `README.md`, the fixture and `package.json` are untouched. Prerequisites verified in the tree: `build/CompositionRoot/ServerMain.js` (5440 B), `dist/site` bundles (`deck.js` 31443 B, `deck.css` 21673 B) and `test/fixtures/tls/` (`cert.pem`, `key.pem`, `other-key.pem`).

- Spec shape follows the Task instructions: the module constants, the SPKI hash computed at module load (`new X509Certificate(readFileSync(CERT_FILE, 'utf8')).publicKey.export({ type: 'spki', format: 'der' })` + `createHash('sha256')`, base64), `test.use({ launchOptions: { args: ['--host-resolver-rules=MAP deck.test 127.0.0.1', '--ignore-certificate-errors-spki-list=<SPKI>'] } })` (no `ignoreHTTPSErrors`, no `--ignore-certificate-errors`), `fetchInPage` as the only HTTPS HTTP path (no `page.request`/`context.request`), `waitForActivatedWorker`, the spawn helper (`findFreePort`, `serverEnvironment` dropping inherited `STARCONTROL_*` and setting the eight variables, `mkdtemp` temp directory + non-existent temp `layout.json`, line-equality readiness wait on `StarControl deck: https://localhost:<port>/` bounded at 15 s with stdout/stderr in the errors, child `close`/spawn `error` rejection, `stop` killing the child, awaiting `exit` and `rm`-ing the temp directory in `finally`/`catch`), `test.beforeAll`/`test.afterAll`, the `VIEWPORTS` loop for AC 4 with explicit `browser.newContext({ viewport })` for the HTTPS page and the HTTP reference page (`http://127.0.0.1:8429/`, closed in `finally`), and the single-viewport AC 1 test. Both test titles are verbatim. Zero comments, no `skip`/`only`/`fixme`, no new dependency.
- Test 1 (AC 4): socket `wss:` + `/state` + host `deck.test:<port>` + snapshot shape (`expectSnapshotShape`), page context exact equality (`https:`, origin, `isSecureContext: true`, `hasServiceWorker: true`, controller `https://deck.test:<port>/sw.js`, `caches: []`), head manifest link read via `getAttribute('href')` = `['/manifest.webmanifest']`, `/manifest.webmanifest` 200 `application/manifest+json` name `StarControl`, `/sw.js` 200 `text/javascript; charset=utf-8` non-empty, the five `PAGE_ASSET_CHECKS` (`/deck.css` status+type only, `/deck.js`, `/fonts/SairaCondensed-Bold.ttf`, `/app-icons/icon-192.png`, `/assets/contour.svg` non-empty), `document.head.innerHTML` and `readPageStructure` equal to the plain-HTTP demo page with `gridChildren` length `SLOT_COUNT`, `httpErrors` `[]` and `errors` `[]`.
- Test 2 (AC 1): `POST /action` 200 `application/json; charset=utf-8` `no-store` `{"status":"accepted"}`; `GET /layout` 405 `text/plain; charset=utf-8` `Allow: PUT`; `PUT /layout` with `encodeLayoutDocument(emptySlots())` 200 `application/json; charset=utf-8` `no-store` echoing the document; `caches.keys()` `[]`; `errors` exact-array assertion with the single 405 console entry; context closed in `finally`.
- Deviation 1 (type, recorded for the architect/reviewer): the prescribed `fetchInPage(page, requestPath, init?: RequestInit)` with `const requestInit: RequestInit = init ?? {}` does not compile under `tsconfig.functional.json`. With DOM lib and `@types/node` both in scope, the global `RequestInit` (DOM `BodyInit`/`Blob`) is not assignable to the `init` parameter of the global `fetch` inside the evaluate callback (`tsc -p tsconfig.functional.json`: `TS2769 ... Argument of type ... is not assignable to parameter of type 'RequestInit'. Types of property 'body' are incompatible ... not assignable to type 'BodyInit'`). The helper takes a local serializable shape `PageRequestInit { readonly method?: string; readonly headers?: Readonly<Record<string, string>>; readonly body?: string }` instead; the evaluate callback, the returned `PageFetchResult` and both call sites are unchanged and no cast was added. `RequestInit` no longer appears in the spec; `Page` does.
- Deviation 2 (expected console string): Chromium 161 logs the 405 with the HTTP reason phrase - `console error: Failed to load resource: the server responded with a status of 405 (Method Not Allowed)` - not the Task document's `console error: Failed to load resource: the server responded with a status of 405` (same format as the 500 entry recorded in the Task 22 fact). Test 2 asserts the exact single-element array with the observed string; the intent (exactly the one expected 405 console entry, no page error, no other console error) is unchanged. AC 1 passes all other assertions.
- Verification (measured 2026-12-30, Node v24.15.0, TypeScript 7.1.2):
  - `npm run typecheck`: exit 0 (Core import gate + five tsconfigs; includes `tsconfig.functional.json` with the fixed helper).
  - `npm test`: 489 tests, 489 pass, 0 fail, 0 skipped, exit 0 (unchanged: this task adds no Node test).
  - `npm run build` exit 0 and `npm run build:harness` exit 0; `build/CompositionRoot/ServerMain.js` 5440 B; bundles unchanged versus `3fd2115`: `dist/site/deck.js` 31443 B, `dist/site/deck.css` 21673 B, `build/harness/deck-view-harness.js` 33761 B, `build/harness/live-state-harness.js` 8805 B.
  - `npx playwright test pwa-https.spec.ts`: 3 passed (6.6 s), 0 failed, 0 skipped (AC 4 at both viewports ~650-690 ms, AC 1 ~340-410 ms). Test 1 zero console/page errors; Test 2 exactly the one 405 console entry.
  - `npx playwright test pwa-https.spec.ts --repeat-each=2`: 6 passed (8.0 s), 0 failed, 0 skipped.
  - `npm run test:functional`: 488 passed, 0 skipped, exit 0 (2.3 min; 485 + 3 new); the ten plain-HTTP servers 8429-8438 and all existing specs unchanged and green.
  - `git status --short`: only `?? test/functional/pwa-https.spec.ts` (plus these workflow edits); `git diff --check` clean; no `starcontrol-https-*` directory left under `%TEMP%`; repository-root `starcontrol-layout.json` untouched (LastWriteTime 17:12, pre-existing residue).
  - Mutation checks (each applied to the spec, targeted `npx playwright test pwa-https.spec.ts`, reverted; spec restored byte-identical, SHA-256 `476AC447...` before and after, and 3 passed after the restore):
    1. SPKI launch argument removed, run with `-g "AC 4"`: 2 failed - `page.goto: net::ERR_CERT_AUTHORITY_INVALID at https://deck.test:<port>/` at `openDeckAt` in both AC 4 tests.
    2. `--host-resolver-rules=MAP deck.test 127.0.0.1` removed: 3 failed - `page.goto: net::ERR_NAME_NOT_RESOLVED at https://deck.test:<port>/`.
    3. Base URL changed to `http://127.0.0.1:<port>/`: 3 failed - `page.goto: net::ERR_EMPTY_RESPONSE at http://127.0.0.1:<port>/`.
    4. `<link rel="manifest" href="/manifest.webmanifest">` removed from the built `dist/site/index.html` (hash `91AAEED7...` before and after `npm run build` + `npm run build:harness`): 2 failed (both AC 4 at `expect(manifestHrefs).toEqual([MANIFEST_PATH])`), 1 passed (AC 1).
    5. `STARCONTROL_LAYOUT: layoutEntries(SHARED_LAYOUT)` (temporary `SHARED_LAYOUT` import): 2 failed (both AC 4 at `expect(httpsStructure).toEqual(await readPageStructure(httpPage))` - `gridInnerText` `""` versus the shared layout and non-empty `texts`; `expectSnapshotShape` still passed), 1 passed (AC 1).
    6. `KEY_FILE` pointed at `test/fixtures/tls/other-key.pem`: 3 failed in `beforeAll` with `The HTTPS server exited before printing "StarControl deck: https://localhost:<port>/" (code 1, signal null).` and the collected stdout empty / stderr carrying `TLS certificate "...cert.pem" and key "...other-key.pem" are not a valid matching pair: error:05800074:x509 certificate routines::key values mismatch` (the environment's Node `NO_COLOR` warning is also in the collected stderr); no test passed.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: uncommitted working tree on HEAD `1ced2ec` (base at handover `3fd2115`; `1ced2ec` is a concurrent docs-only commit adding the FullscreenToggle feature/story that also swept the Task 10 lines of `.agent/MEMORY.md` into HEAD during this review): new `test/functional/pwa-https.spec.ts` (454 lines, LF only, SHA-256 `476AC447CC58A63BC00D184A42D87D1EEDEF711BFB5DDC84729F55E61682C155`), this Task document (`## Progress` + `## Implementation Notes`), the Task 10 checkbox in `docs/StarControl/PwaInstall/PwaInstall.feature.md`; the `.agent/MEMORY.md` Task 10 lines are in `1ced2ec`. No other file touched: `playwright.config.ts`, `test/functional/support/*`, the existing specs, `src/`, `README.md`, the fixture and `package.json`/lock are unchanged (`git status --short`, `git diff --check` clean).
- Verification (reviewer, 2026-12-30, Node v24.15.0, TypeScript 7.1.2):
  - `npm run typecheck` -> exit 0 (Core import gate + five tsconfigs, including `tsconfig.functional.json`).
  - `npm test` -> 489 tests, 489 pass, 0 fail, 0 skipped, exit 0.
  - `npm run build` -> exit 0; `npm run build:harness` -> exit 0. Sizes match the notes: `build/CompositionRoot/ServerMain.js` 5440 B, `dist/site/deck.js` 31443 B, `dist/site/deck.css` 21673 B, `build/harness/deck-view-harness.js` 33761 B, `build/harness/live-state-harness.js` 8805 B.
  - `npx playwright test pwa-https.spec.ts` -> 3 passed (6.8 s), 0 failed, 0 skipped, exit 0 (AC 4 at both viewports, AC 1 endpoints; both test titles match the Task text verbatim).
  - `npx playwright test pwa-https.spec.ts --repeat-each=2` -> 6 passed (8.0 s), exit 0.
  - `npm run test:functional` in the shared checkout was disturbed by concurrent builds from another session: run 1 -> 487 passed, 1 failed (`deck-look-acceptance.spec.ts:1484` typography test, `shared decouple value: Saira Condensed family`; an existing spec not touched by Task 10, no Task 10 failure); runs 2 and 3 -> 220 / 203 passed with hundreds of `ENOENT build/harness/deck-view-harness.js` and `Test ended` failures because `build/` was wiped and rewritten during the run (`build/ServerMain.js` LastWriteTime moved to 19:18:40, `build/harness` absent afterwards; the concurrent commit `1ced2ec` also landed during the review). Rerun in an isolated copy of the working tree (`%TEMP%\opencode\starcontrol-review`, junctioned `node_modules`, identical spec SHA-256 and built index hash `91AAEED7...`): `npm run test:functional` -> 488 passed, 0 failed, 0 skipped (2.3 min), exit 0. The typography test also passed `--repeat-each=6` (12 passed, both viewports) in the root; the first shared-root failure is consistent with a concurrent `dist/site` rebuild and did not reproduce.
  - Independent mutation spot-checks (isolated copy, restored byte-identical, spec SHA-256 `476AC447...` afterwards, 3 passed again):
    1. SPKI launch argument removed, `-g "AC 4"` -> 2 failed at `openDeckAt`: `page.goto: net::ERR_CERT_AUTHORITY_INVALID at https://deck.test:<port>/`.
    4. `<link rel="manifest" href="/manifest.webmanifest">` removed from built `dist/site/index.html`, `-g "AC 4"` -> 2 failed at `expect(manifestHrefs).toEqual([MANIFEST_PATH])` (`pwa-https.spec.ts:364`).
    6. `KEY_FILE` pointed at `test/fixtures/tls/other-key.pem` -> 3 failed in `beforeAll` with `The HTTPS server exited before printing "StarControl deck: https://localhost:<port>/" (code 1, signal null).` and stderr `TLS certificate "...cert.pem" and key "...other-key.pem" are not a valid matching pair: error:05800074:x509 certificate routines::key values mismatch`; no `starcontrol-https-*` temp directory left.
  - Deviation checks: a scratch copy of the prescribed `fetchInPage(..., init?: RequestInit)` compiled with the `tsconfig.functional.json` options fails with `TS2769` at `fetch(requestPath, requestInit)` (DOM `RequestInit.body` not assignable to undici `BodyInit`), confirming Deviation 1; Chromium 161's 405 console entry with `(Method Not Allowed)` passes consistently, confirming Deviation 2. Both are documented in the Implementation Notes (lines 462–463). No other deviation from the instructions found (constants, conforming helper shape, step order, assertions, titles, env keys, readiness line, teardown).
  - Residue: `%TEMP%\starcontrol-https-*` 0 directories; repository-root `starcontrol-layout.json` unchanged (339 B, LastWriteTime 2026-12-30 17:12:16, pre-existing); isolated `test:functional` created no `build/playwright-layouts` and no repository-root `starcontrol-layout.json`. Static: no `test.only`/`skip`/`fixme`, no comment token, no `ignoreHTTPSErrors`, no `--ignore-certificate-errors` (only the SPKI list), no `page.request`/`context.request` in the spec.

### Architecture
- Compliant. Task 10 adds one Playwright spec under `test/functional/` and touches no production, config, support or fixture file; Core/Application/Infrastructure layers, dependency direction, composition-root wiring and the UseCase/Task rules are untouched. The spec imports only test support helpers and the read-only Core `encodeLayoutDocument` from `../../src/Core/Deck/LayoutDocument.js`, and follows the architecture test strategy: fixture SPKI computed at module load from `test/fixtures/tls/cert.pem`, file-level `test.use({ launchOptions: { args: ['--host-resolver-rules=MAP deck.test 127.0.0.1', '--ignore-certificate-errors-spki-list=<fixture SPKI>'] } })` with no `ignoreHTTPSErrors`/`--ignore-certificate-errors`, every HTTPS HTTP check via page-side `fetch` (`fetchInPage`), never `page.request`/`context.request`; its own `spawn(process.execPath, ['build/CompositionRoot/ServerMain.js'])` on a free `127.0.0.1:0` port with inherited `STARCONTROL_*` dropped, the eight fixed env values (21-slot empty seed from `layoutEntries(EMPTY_LAYOUT)`, temp `layout.json` under a `mkdtemp` directory with prefix `starcontrol-https-`, fixture cert/key), line-equality readiness on `StarControl deck: https://localhost:<port>/` bounded at 15 s with stdout/stderr in every error, child `close`/spawn `error` rejection and kill/await-exit/`rm` teardown in `finally` on both the catch path and `afterAll`; the ten plain-HTTP servers 8429–8438 and `playwright.config.ts` stay untouched. Both AC-named tests match the architecture and Task text (AC 4 at both viewports with explicit contexts and the 8429 HTTP reference; AC 1 endpoints with `POST /action`, `GET /layout` 405 `Allow: PUT`, `PUT /layout` empty-document echo, `caches.keys()` `[]`, exact single 405 console entry).
- Clean code: named constants for values, small single-purpose helpers (`fetchInPage`, `waitForActivatedWorker`, `findFreePort`, `serverEnvironment`, `startupLine`, `whenExited`, `waitForStartupLine`, `startHttpsServer`, `currentServer`), exception-based error handling with diagnostic messages, zero comments, no dead code, no `skip`/`only`/`fixme`, no new dependency; assertions are labelled and non-vacuous (mutation spot-checks above). The local `PageRequestInit` is the minimal serializable subset the spec uses (YAGNI) and fixes a real type error; accepted.
- No architecture violation found; no Gemini consultation was needed (no architecture question and no severity above Minor).

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation | `docs/StarControl/PwaInstall/Tasks/10-HttpsAcceptanceSpec.task.md:418,421,429,443` (and the Task 10 fact line in `.agent/MEMORY.md`, now in `1ced2ec`) | The instruction/Constraints/Verification text requires Test 2's exact expected array `['console error: Failed to load resource: the server responded with a status of 405']`. Chromium 161 actually logs the HTTP reason phrase, so the spec asserts `['console error: Failed to load resource: the server responded with a status of 405 (Method Not Allowed)']` (`pwa-https.spec.ts:448-450`). Deviation 2 is recorded in the Implementation Notes (line 463) and the assertion is correct; the Task text is stale. | Technical Architect refreshes the literal in lines 418/421/429/443 (and the MEMORY note) at the next docs touch; no code or test change. |
| 2 | Nit | Documentation | `10-HttpsAcceptanceSpec.task.md:120-125,441` | The prescribed `fetchInPage(..., init?: RequestInit)` sample does not compile under `tsconfig.functional.json` (reviewer reproduced `TS2769` at `fetch(requestPath, requestInit)`: DOM `RequestInit.body` not assignable to undici `BodyInit`); the spec implements the documented local `PageRequestInit`, while the Verification line still says the `RequestInit` types compile (Deviation 1, line 462). | Refresh the helper sample and the Verification wording to the serializable init shape at the next docs touch; no code change. |
| 3 | Nit | Documentation | `10-HttpsAcceptanceSpec.task.md:457` and the Task 10 line in `.agent/MEMORY.md` | The notes call the new spec "421 lines"; the file has 454 lines (421 non-blank lines; the repository counts total lines, cf. `NodeWebServer.ts` 298, `ServerMain.test.ts` 563). | Correct to 454 lines at the next docs touch. |
| 4 | Nit | Documentation | `10-HttpsAcceptanceSpec.task.md:439` | The Verification parenthetical "(do not add an Implementation Notes section to this Task document)" contradicts the Constraints line 427 (the Developer's Progress/implementation-notes updates are the usual workflow edits), the Task document's own `## Implementation Notes` (line 455) and Tasks 05–09; the Developer followed the workflow convention. | Drop or reword the parenthetical at the next docs touch (e.g., "the Developer adds an Implementation Notes section to this document"). |

### Risks
- Shared-checkout concurrency (observed this review): a concurrent `npm run build`/`npm test` in the same checkout wipes `build/` and `dist/site` and breaks a running `npm run test:functional` (`ENOENT build/harness/*`, one font-derived failure in an existing spec). Likelihood moderate whenever two agents verify in the same directory; impact test-only, no product effect. Mitigation: verify in an isolated copy or ensure no other build runs during verification/commit (the isolated copy gave 488/488 green).
- Free-port probe race: `findFreePort` binds and closes `127.0.0.1:0` before `spawn`; another process taking the port in the gap fails startup through the bounded 15 s readiness timeout with collected output (never `test.skip`), as documented in the architecture. Low likelihood on loopback ephemeral ports; impact test-only; same pattern as `ServerMain.test.ts`.
- Chromium/Playwright dependence: Test 2 pins the exact 405 console text including the reason phrase, and Test 1 depends on `--ignore-certificate-errors-spki-list` + `--host-resolver-rules` behaviour (probed on Chromium 161 / Playwright 1.66.1). A browser bump can change the console wording or flag behaviour and fail Test 2/Test 1; test-only impact; update the expected string/flag then.
- Working-directory assumption: fixture paths, `build/CompositionRoot/ServerMain.js` and `dist/site` are resolved from `process.cwd()`; the spec only runs from the repository root (same assumption as `ServerConfig.test.ts`, `ServerMain.test.ts` and the documented npm scripts). Low impact.
- Coverage boundary (as designed): the head comparison uses the same built `dist/site/index.html` on both pages, so only the direct manifest-link assertion (`getAttribute('href')`, caught by mutation 4) and the existing `pwa-acceptance`/`pwa-manifest` specs guard shared head changes; install UI and phone trust remain a manual phone check (change request #4 open item 1).

### Recommended actions
- Release for commit: no code, test, configuration or other document change is required.
- Stage only `test/functional/pwa-https.spec.ts`, this Task document (including this `## Review`) and the Task 10 checkbox in `docs/StarControl/PwaInstall/PwaInstall.feature.md`. The Task 10 lines of `.agent/MEMORY.md` are already in `1ced2ec` (swept up by the concurrent FullscreenToggle docs commit); never stage the gitignored root `starcontrol-layout.json`.
- At the next docs touch, refresh the Task 10 instruction text (Minor 1, Nits 2–4) and optionally the MEMORY line count; none blocks the commit.

### Open questions
- None. No Gemini consultation was needed: no architecture question and no severity above Minor.
