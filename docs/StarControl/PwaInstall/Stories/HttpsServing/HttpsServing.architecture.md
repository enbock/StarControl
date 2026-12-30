# Optional HTTPS serving with a configured certificate — Architecture

Contract version: v1

## Scope and how the story is sliced

Android Chrome cannot install the deck over `http://<LAN-IP>` because the origin is not a secure context (no service worker, no install promotion); on Windows `http://localhost` works because loopback is treated as trustworthy. The story adds an optional TLS mode to the existing Node server: when the certificate and key are configured through two environment variables, the same host and port serve HTTPS; when neither is set, the server is the plain HTTP server it is today and read no certificate file. The browser needs no change: `BrowserMain.ts` (line 69) and both harness fixtures already build `wss://…/state` when `location.protocol === 'https:'`, the service-worker guard (`'serviceWorker' in navigator && window.isSecureContext`) passes on HTTPS, and no page asset, manifest entry or router path hardcodes a scheme. Out of scope (feature document): certificate generation or a local CA on the server, HTTP and HTTPS at the same time, port 80/443 defaults, HTTP-to-HTTPS redirects, authentication.

Delivered by six tasks (05–10):

- **Task 05 — TLS config and credential loading** (`TLS` env variables, `TlsConfig`, `TlsCredentials` loader and messages, committed test-only certificate fixture, unit tests).
- **Task 06 — Scheme-aware request admission** (`isAdmittedWebRequest` with an optional `{ scheme, checkHost }` configuration; default stays plain HTTP).
- **Task 07 — HTTPS in `NodeWebServer`** (`tls` option, `https.createServer`, admission fed with the certificate's host names, TLS integration tests).
- **Task 08 — HTTPS wiring and startup in `ServerMain`** (load credentials before any side effect, pass them in, `https://` startup lines, child-process start and refusal tests).
- **Task 09 — README: HTTPS variables and phone-trust notes** (`README.md` only).
- **Task 10 — Playwright HTTPS acceptance spec** (`test/functional/pwa-https.spec.ts`: secure context, service worker, manifest, head and visible page unchanged over HTTPS).

## Configuration contract (env variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `STARCONTROL_TLS_CERT_FILE` | unset | Path to the PEM certificate file (leaf first, optional chain), resolved against the working directory. Set together with `STARCONTROL_TLS_KEY_FILE` to serve HTTPS. |
| `STARCONTROL_TLS_KEY_FILE` | unset | Path to the PEM private key file of that certificate (unencrypted; no passphrase is read), resolved against the working directory. Set together with `STARCONTROL_TLS_CERT_FILE`. |

- Names follow the existing path-variable convention (`STARCONTROL_LAYOUT_FILE`, `STARCONTROL_SITE_DIR`). Values are trimmed; an unset or blank (empty/whitespace) variable counts as unset, like `STARCONTROL_SITE_DIR` today. Paths are resolved with `path.resolve(process.cwd(), value)`; an absolute path is kept.
- **Both or neither**: both unset → `config.tls === undefined`, plain HTTP exactly as before, no file access. Exactly one set → `loadServerConfig` throws:
  - cert set, key not: `STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.`
  - key set, cert not: `STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.`
- `ServerConfig` (`src/Infrastructure/Config/ServerConfig.ts`) gains one field and one exported type:

```ts
export interface TlsConfig {
  readonly certFile: string;
  readonly keyFile: string;
}

export interface ServerConfig {
  // existing fields unchanged
  readonly tls: TlsConfig | undefined;
}
```

- `ServerConfig` stays a pure environment parser: no filesystem access, no `node:tls` import, the existing unit-test style (env object in, config out) stays.

## Credential loading and validation (`TlsCredentials.ts`)

New module `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts`, beside the server that consumes it:

```ts
import type { TlsConfig } from '../../Config/ServerConfig.js';

export interface TlsCredentials {
  readonly cert: string;
  readonly key: string;
}

export default function loadTlsCredentials(config: TlsConfig): TlsCredentials;
```

`loadTlsCredentials` is synchronous (`readFileSync(file, 'utf8')`), runs once at startup and validates before anything listens:

1. Read the certificate file; on an `fs` error throw `Cannot read TLS certificate file "${certFile}" (STARCONTROL_TLS_CERT_FILE): ${reason}` where `reason` is `error.code` when it is a non-empty string (`ENOENT`, `EACCES`, `EISDIR`, …) and `error.message` otherwise. Same for the key with `Cannot read TLS key file "${keyFile}" (STARCONTROL_TLS_KEY_FILE): ${reason}`. The resolved path is in the message, so a missing or unreadable file always names the offending path. The certificate is read and empty-checked (step 2) before the key is read, so an input invalid on both sides reports the certificate first.
2. Reject an empty file: `TLS certificate file "${certFile}" (STARCONTROL_TLS_CERT_FILE) is empty` and `TLS key file "${keyFile}" (STARCONTROL_TLS_KEY_FILE) is empty` (checked on `trim()`).
3. Validate the pair with `tls.createSecureContext({ cert, key })` inside `try`/`catch`; on a throw, rethrow `TLS certificate "${certFile}" and key "${keyFile}" are not a valid matching pair: ${reason}` where `reason` is the thrown error's message (Node's OpenSSL text, e.g. `error:05800074:x509 certificate routines::key values mismatch` or `error:0480006C:PEM routines::no start line`). This names both configured paths (a pair error cannot tell which side is wrong) and rejects a malformed certificate, a malformed key, a certificate used as key, and a certificate and key from different pairs.
4. Return `{ cert, key }` (the PEM texts). The certificate's leaf is parsed later by `NodeWebServer` with `new X509Certificate(cert)` — a chain PEM works, Node uses the first certificate (probed).

What "valid matching pair" means, and what it does not: the files must contain a parseable X.509 certificate and a parseable private key whose public halves match (`createSecureContext` checks this). Certificate validity dates, host names, trust chain, key size or key encryption are not judged here — an expired certificate or one the phone does not trust is the browser's decision, not a startup error; an encrypted private key fails step 3 with the pair message (no passphrase variable).

Probed facts (Node 24.15.0 / OpenSSL, 2026-12-30) that shape the loader:

- `tls.createSecureContext({ cert: '', key })`, `{ cert, key: '' }` and `{ cert: '', key: '' }` do **not** throw, and `https.createServer({ cert: '', key: '' })` even starts listening — hence the explicit empty-file check in step 2.
- A mismatched pair throws `ERR_OSSL_X509_KEY_VALUES_MISMATCH` (`key values mismatch`); a non-PEM certificate throws `ERR_OSSL_PEM_NO_START_LINE` (`no start line`); a certificate in the key field throws `ERR_OSSL_UNSUPPORTED`.
- `readFileSync` on a missing file throws `ENOENT`; on a directory `EISDIR` (both platforms).
- `new X509Certificate(pem)` parses the first certificate of a chain; `checkHost(name)` is case-insensitive, returns the matched name or `undefined`, supports wildcard SANs, does not match a trailing-dot name, and returns `undefined` for IP literals (`checkIP` would match those; not needed, see admission).

## `NodeWebServer` with TLS

`NodeWebServerOptions` (`src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`) gains one optional field:

```ts
export interface NodeWebServerOptions {
  // existing fields unchanged
  readonly tls?: TlsCredentials;
}
```

- `start()`: without `tls` exactly today's `http.createServer(handler)`; with `tls`, `https.createServer({ cert: tls.cert, key: tls.key }, handler)`. The `server` field is typed as an explicit `http.Server | https.Server | undefined` union (both expose `listen`, `address`, `close`, `closeAllConnections` and the `error`/`listening`/`upgrade` events); `readPort()`, `stop()` and `server.closeAllConnections()` work unchanged (probed), and the `upgrade` event fires after TLS termination so the existing `ws` upgrade path, `maxStateClients` and `attachWebSocket` are untouched.
- Admission configuration is built once per `start()` (one `X509Certificate` instance, not per request) and passed to **both** the HTTP request path and the WebSocket upgrade path as an argument (no shared mutable field) — a `wss://` upgrade that fell back to the `{ scheme: 'http' }` default would answer 403:
  - no `tls`: `{ scheme: 'http' }` — identical to today's default.
  - with `tls`: `{ scheme: 'https', checkHost: (hostname) => certificate.checkHost(hostname, { subject: 'never' }) !== undefined }` where `certificate = new X509Certificate(tls.cert)`; `subject: 'never'` checks the SAN entries only, as browsers do (the CN is not accepted).
- Nothing else changes in the server: request body reading and limits, 403/413/500 answers, 403/503 upgrade answers, state stream handling, no CORS headers, no `Strict-Transport-Security` header, no HTTP-to-HTTPS redirect, no plain HTTP listener beside the TLS one.
- A plain `http://` request to the TLS port fails in the TLS handshake (no HTTP answer) — intended.

## Request admission over HTTPS (`WebRequestAdmission.ts`)

Today `isAdmittedWebRequest(request)` accepts only `http:` origins (`an https: origin is rejected; the server is plain HTTP`) and only `localhost` or IP-literal host names, so an HTTPS browser request (WebSocket upgrade and `fetch` POST/PUT carry `Origin: https://…`) and any host-name URL would be answered 403. Two changes, both in `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts`:

```ts
export type WebRequestScheme = 'http' | 'https';

export interface WebRequestAdmissionOptions {
  readonly scheme: WebRequestScheme;
  readonly checkHost?: (hostname: string) => boolean;
}

export default function isAdmittedWebRequest(
  request: WebRequestHeaders,
  options: WebRequestAdmissionOptions = { scheme: 'http' },
): boolean;
```

- **Host**: as today (single header, authority-only parse, raw-host match, local host name or IP literal, IPv6 literals in brackets through the IP check), parsed as `${scheme}://<host>` with protocol `${scheme}:`; in `https` mode a host name that is not local is additionally admitted when `options.checkHost?.(hostname) === true` (the check is consulted only for a non-local host name in `https` mode; `localhost` and every IP literal are already local). The default-port comparison (`host` without port against the scheme's default port, 80 for `http`, 443 for `https`) and the raw-host match use the scheme's default port.
- **Origin** (when present): as today (single string, canonical origin, host name and effective port equal to the Host header's), with the protocol required to equal the request scheme (`https:` in TLS mode, `http:` otherwise) and the effective-port default following the protocol (80 / 443).
- **Default `{ scheme: 'http' }`** keeps every existing caller and every existing test in `WebRequestAdmission.test.ts`, `NodeWebServer.layout.test.ts` and the stream tests green without edits.
- **Why host names from the certificate**: the story's README route "a real certificate for a host name resolving to the LAN address" (Let's Encrypt DNS-01, Tailscale HTTPS) requires the deck to be reached at `https://<name>:<port>/`, whose `Host` header is that name; today any non-local host name is 403. The served certificate is the operator's own declaration of the names for this server, so in TLS mode the certificate's name coverage (`X509Certificate.checkHost`, leading wildcard and exact DNS names) defines the admitted host names, in addition to `localhost` and IP literals. DNS rebinding stays closed: a browser only completes a trusted TLS connection and treats the origin as secure for names the certificate covers; a rebound page under any other name fails the certificate check. Over plain HTTP nothing changes (only `localhost` and IP literals).
- Trailing-dot host names stay rejected (`checkHost` does not match `deck.test.`), as today.

## Startup wiring (`ServerMain.ts`)

- In `main()`, immediately after `loadServerConfig(process.env)` and before the layout service, the collectors or the telemetry output: `const tls = config.tls === undefined ? undefined : loadTlsCredentials(config.tls);`. A config or file error therefore throws before the layout file is touched, before the telemetry line and before any listen; the existing `main().catch` prints the message to stderr and sets exit code 1 (`StarControl deck:` lines are never printed).
- `new NodeWebServer({ host, port, requestHandler, socketListener, ...(tls === undefined ? {} : { tls }) })` (or `tls` typed `TlsCredentials | undefined`; `exactOptionalPropertyTypes` is off).
- Startup lines use the scheme: `StarControl deck: https://localhost:<port>/` and one `StarControl deck: https://<lan-ip>:<port>/` per non-internal IPv4 interface when TLS is active; the existing `http://` lines when it is not. The rest of the startup output (telemetry line, layout line) is unchanged. The certificate paths and host names are not echoed (the operator configured them; keeps the log identical in length and free of path noise).

## What stays the same

- `BrowserMain.ts` (`wss:` selection, service-worker guard), `sw.js`, `manifest.webmanifest`, `index.html`, `webpack.config.js`, `FileWebAssets` (content types), `DeckRequestRouter`, `ActionEndpoint`, `LayoutEndpoint`, `StateStreamHandler`, telemetry: no change. The same page, manifest, worker, icons, fonts, assets, `/state` WebSocket, `/action` and `/layout` are served over HTTPS by the same router.
- No HTTP listener beside HTTPS; no redirect; no HSTS; no authentication (LAN trust stays; TLS protects the transport and makes the origin a secure context the phone can install from).
- The ten Playwright test servers (8429–8438) stay plain HTTP and unchanged; `playwright.config.ts` is untouched.

## Test strategy

### Committed test-only certificate fixture (`test/fixtures/tls/`)

- `cert.pem`, `key.pem`, `other-key.pem`, `README.md` (states "test fixture only, never configure the product server with it", the SAN list and the generation command). Self-signed X.509 v3, ECDSA P-256 (PKCS#8 key), `CN=StarControl Test`, `basicConstraints=critical,CA:TRUE`, `keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign`, `extendedKeyUsage=serverAuth`, SAN `DNS:localhost, DNS:deck.test, IP:127.0.0.1, IP:::1`, 100 years. `deck.test` is the non-loopback host name for the Playwright check (resolved to 127.0.0.1 by a Chromium launch rule); `other-key.pem` is a key of a second, unrelated certificate for the mismatch tests. No dependency is added and no certificate is generated at test time; `.gitattributes` keeps `test/fixtures/tls/*.pem -text`. The generation command (OpenSSL 3.2, run in the fixture directory, probed 2026-12-30): `openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout key.pem -out cert.pem -days 36500 -subj "/CN=StarControl Test" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign" -addext "extendedKeyUsage=serverAuth" -addext "subjectAltName=DNS:localhost,DNS:deck.test,IP:127.0.0.1,IP:::1"` and, for `other-key.pem`, a second throw-away self-signed pair whose key is copied to `other-key.pem`.
- The same fixture is used by the node tests (with `ca: cert` in `https.request`/`ws` clients, or `servername` + `Host` override) and by the Playwright spec (SPKI launch flag, see below). The README `## Test` section mentions the test-only fixture; the operator guide never points at it.

### Node unit and integration tests (`npm test`)

- `ServerConfig.test.ts` (Task 05): `tls` undefined when both unset or blank; both set → resolved `certFile`/`keyFile` (relative resolved against `process.cwd()`, absolute kept); only cert / only key → exact error messages.
- `TlsCredentials.test.ts` (Task 05): valid fixture pair returns the file texts; missing cert / missing key → exact read messages with the resolved path and `ENOENT`; directory as cert path → `EISDIR`; empty and whitespace-only cert/key files → exact empty messages; malformed cert and mismatched pair (`cert.pem` + `other-key.pem`) and cert-as-key → pair message naming both paths and carrying the same OpenSSL detail `createSecureContext` produces.
- `WebRequestAdmission.test.ts` (Task 06): existing `http` tests untouched; new `https` cases with `{ scheme: 'https' }` and with a `checkHost` stub: matching `https:` origin accepted (`127.0.0.1:8420` / `https://127.0.0.1:8420`, `localhost`, `[::1]`, default port 443 comparisons), `http:` origin rejected, host name accepted only when `checkHost` returns `true`, foreign host rejected when `checkHost` returns `false` or is absent, `checkHost` not consulted for `http`, default call unchanged.
- `NodeWebServer.tls.test.ts` (Task 07): real `NodeWebServer` with `tls: loadTlsCredentials(…)` on `127.0.0.1:0`: HTTPS GET 200 with `ca: cert` and the request reaching the handler; request without `ca` fails the handshake (`DEPTH_ZERO_SELF_SIGNED_CERT`); a plain HTTP request to the TLS port fails; `wss://…/state` with `ca` receives the state snapshot; `Origin: https://127.0.0.1:<port>` accepted, `Origin: http://…` and foreign origins 403 on requests and upgrades; `Host: deck.test:<port>` with both `servername` and `Origin: https://deck.test:<port>` accepted (certificate host name), `Host: other.test:<port>` 403 over a valid TLS connection (identity checked against 127.0.0.1). A server without `tls` stays plain HTTP and rejects an `https:` origin (already covered; one sanity check that a `wss` client against a plain server fails is optional).
- `ServerMain.test.ts` (Task 08): spawns `build/CompositionRoot/ServerMain.js` (`import.meta.dirname`) with a cleaned environment (drop inherited `STARCONTROL_*`, set `STARCONTROL_HOST=127.0.0.1`, a free `STARCONTROL_PORT`, a temp site directory with `index.html` + `manifest.webmanifest` + `sw.js`, `STARCONTROL_DEMO=1`, the 21-slot empty seed `STARCONTROL_LAYOUT`, a temp `STARCONTROL_LAYOUT_FILE` that does not exist yet and is never the repository-root `starcontrol-layout.json`, and for the TLS cases the fixture paths). Cases: (1) TLS start → stdout line `StarControl deck: https://localhost:<port>/`, HTTPS `/` 200 (`ca: cert`), `/manifest.webmanifest` 200 `application/manifest+json`, `/sw.js` 200, `wss` `/state` snapshot with `ca`, `POST /action` `{"command":"gear-toggle"}` with the `https:` origin → 200 `{"status":"accepted"}`, `PUT /layout` with a valid 21-slot document `{"slots":[…21 entries…]}` and the `https:` origin → 200 `application/json; charset=utf-8` (echoing the document; the temp layout file is written), `GET /layout` → 405 as over HTTP (`/layout` is PUT-only in `LayoutEndpoint`), a `deck.test` Host request with `servername` → 200; (2) no TLS variables → `StarControl deck: http://localhost:<port>/` and HTTP 200; (3) invalid cert path → exit code 1, stderr with the read message naming the path, no `StarControl deck:` line, nothing listening on the port; (4) mismatched pair → exit code 1 with the pair message, nothing listening; (5) only one variable → exit code 1 with the pair-of-variables message, nothing listening. Children are killed and awaited, temp directories removed.

### Playwright spec (`test/functional/pwa-https.spec.ts`, Task 10)

- Own worker browser with `test.use({ launchOptions: { args } })` (the pattern of `deck-action-demo.spec.ts`): `--host-resolver-rules=MAP deck.test 127.0.0.1` and `--ignore-certificate-errors-spki-list=<base64 SHA-256 SPKI of test/fixtures/tls/cert.pem>`, the hash computed in the spec at module load from the fixture certificate (`new X509Certificate(pem).publicKey.export({ type: 'spki', format: 'der' })` + `createHash('sha256')`).
- Probed (Chromium 161, Playwright 1.66.1, 2026-12-30): `browser.newContext({ ignoreHTTPSErrors: true })` alone gives `isSecureContext === true` and loads the page and manifest, but the service worker script fetch fails ("An SSL certificate error occurred when fetching the script.") so registration never happens. With the SPKI launch flag (and the host-resolver rule) `https://deck.test:<port>/` is a secure context, the worker registers, activates and claims the page, the scope is `https://deck.test:<port>/`, the manifest fetch is 200 and no console error appears; the same holds for `https://127.0.0.1:<port>/`. `--ignore-certificate-errors` also works but ignores errors for every certificate; the SPKI list is scoped to the fixture certificate.
- The spec starts the real server itself (the ten config servers stay plain HTTP and untouched): `spawn(process.execPath, ['build/CompositionRoot/ServerMain.js'], …)` with a free port (bind `127.0.0.1:0` with `node:net`, read the port, close), `STARCONTROL_HOST=127.0.0.1`, `STARCONTROL_SITE_DIR=dist/site`, `STARCONTROL_DEMO=1`, the 21-slot empty seed layout of the demo 8429 server (`STARCONTROL_LAYOUT=layoutEntries(EMPTY_LAYOUT)` from `support/deckServers.ts`) and a temp `STARCONTROL_LAYOUT_FILE` that does not exist yet (never the repository-root `starcontrol-layout.json`), plus the two fixture TLS paths; readiness is the stdout line `StarControl deck: https://localhost:<port>/` (bounded wait); teardown in `try`/`finally` kills the child, awaits its `exit` event and removes the temp directory. The child's environment drops inherited `STARCONTROL_*` variables first.
- Tests:
  1. **AC 4** (both viewports): open `https://deck.test:<port>/` in a fresh context of the file's browser (no `ignoreHTTPSErrors` needed); assert response 200, `location.protocol === 'https:'`, `location.origin === https://deck.test:<port>`, `window.isSecureContext === true`, `'serviceWorker' in navigator === true`; `deck-page` visible, 21 slots, fonts ready, service worker ready with controller `${origin}/sw.js` and active state `activated` (bounded wait after `awaitServiceWorkerActive`), `caches.keys()` `[]`; the first `/state` snapshot arrives over `wss://deck.test:<port>/state`; all HTTPS HTTP assertions go through the page (`page.evaluate(() => fetch(...))` returning status, content-type and body) — **not** Playwright's `page.request`/`context.request`, which sends Node-side requests that ignore the SPKI launch flag and would fail the fixture certificate: `/manifest.webmanifest` 200 `application/manifest+json` (`name` `StarControl`), `/sw.js` 200 `text/javascript; charset=utf-8`, representative assets (`/deck.css` 200 `text/css; charset=utf-8`, `/deck.js` 200, `/fonts/SairaCondensed-Bold.ttf` 200 `font/ttf`, `/app-icons/icon-192.png` 200 `image/png`, `/assets/contour.svg` 200 `image/svg+xml`); `document.head.innerHTML` and `readPageStructure` deep-equal the demo HTTP page (`http://127.0.0.1:8429/`, same build and seed layout); zero console/page errors.
  2. **AC 1 endpoints over HTTPS** (one viewport): from the HTTPS page `fetch('/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"command":"gear-toggle"}' })` → 200 `application/json; charset=utf-8`, `Cache-Control: no-store`, body `{"status":"accepted"}` (demo source); `PUT /layout` with the encoded 21-slot document `{"slots":[null × 21]}` (`encodeLayoutDocument` from `Core/Deck/LayoutDocument` or the literal JSON) and `Content-Type: application/json` → 200 `application/json; charset=utf-8`, `Cache-Control: no-store`, body equal to the sent document (fresh temp layout file per server); a `GET /layout` answers 405 `text/plain; charset=utf-8` with `Allow: PUT` as over HTTP (the endpoint is PUT-only); `caches.keys()` stays `[]`.
- No change to `playwright.config.ts`, `support/deckPage.ts`, the existing specs or the ten servers. Existing HTTP behaviour stays pinned by the whole existing suite (`pwa-acceptance.spec.ts` insecure-origin test included).

## README (Task 09)

- `## Configuration` table: two rows for `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` (default unset; meaning as in the contract; both together, plain HTTP when unset, key must be unencrypted, failure stops the server naming the file).
- `## Start`: plain `npm start` stays `http://…`; with the variables set the logged addresses are `https://…`.
- New section (e.g. `## HTTPS on the phone (installing the app)`):
  - Why: Chrome on Android only installs a PWA and registers a service worker in a secure context; `http://<pc-ip>:8420` is not one (loopback `localhost` is, which is why Windows worked).
  - How: set both variables to a PEM certificate and key and open `https://<pc-ip>:8420/` or `https://<host-name>:8420/`; the server logs the `https://` addresses; the page, manifest, service worker, `/state`, `/action`, `/layout` are the same as over HTTP. HTTPS and HTTP do not run at the same time; the port stays `STARCONTROL_PORT` (8420 default, no 80/443 default).
  - Certificates the phone trusts (the two routes of the AC): (1) a local CA installed as a trusted user certificate on the phone — e.g. mkcert on the PC creates a local CA and issues a certificate for the PC's LAN IP (`mkcert 192.168.x.y`), the CA root (`mkcert -CAROOT`, `rootCA.pem`) is installed on the phone under Settings → Security → Encryption & credentials → Install a certificate → CA certificate; (2) a real certificate from a public CA for a host name that resolves to the PC — e.g. Let's Encrypt with a DNS-01 challenge for a name whose A record points at the LAN IP (no port 80 needed), or a Tailscale HTTPS certificate for the machine's tailnet name (`tailscale cert`, phone on the tailnet, the name resolves to the tailnet address) — the server admits host names covered by the certificate, so no extra setting is needed.
  - A self-signed certificate the browser only accepts by clicking through the warning is **not** a secure context: no service worker, no install entry. The certificate must be trusted by the phone without a warning.
  - Test-only alternatives (not for normal use): the Chrome insecure-origin flag (`chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<pc-ip>:8420`, relaunch; unsuitable as a permanent setup) and `localhost` port forwarding (Chrome's port forwarding in `chrome://inspect` or `adb forward tcp:8420 tcp:8420` with the phone connected by USB, then open `http://localhost:8420/`, which Chrome treats as secure).
  - Notes: the key must be an unencrypted PEM private key (Node does not prompt for a passphrase); the certificate and key are read once at startup, so replaced files need a server restart; keep a private local CA's root key off shared machines, and expect that on Android a deck at a private LAN IP with a local-CA certificate installs at most as a fullscreen web-app shortcut — Chrome treats it as a secure context and runs the service worker, but the WebAPK minting service cannot reach the LAN IP (a publicly reachable certificate such as Tailscale or a DNS-01 name lets the WebAPK path work); ports below 1024 (such as 443) can need extra OS privileges on Linux and macOS, the default 8420 needs none.
- Existing LAN-access paragraph: over plain HTTP only `localhost` and IP addresses are accepted; over HTTPS host names covered by the configured certificate are accepted as well. The DNS-rebinding note and "do not expose port 8420 beyond the LAN" stay.
- `## Test`: the HTTPS spec starts its own server on a free port with the test-only certificate under `test/fixtures/tls/`; never use that certificate for the real server.

## Decisions and rejected alternatives

- **`STARCONTROL_TLS_CERT_FILE` / `STARCONTROL_TLS_KEY_FILE`**: follows the existing `_FILE` path-variable suffix (`STARCONTROL_LAYOUT_FILE`); a certificate file may hold the chain (fullchain), so "CERT_FILE" covers it. Rejected: `STARCONTROL_TLS_CERT`/`STARCONTROL_TLS_KEY` (hides that they are paths), `_SSL_*` (TLS is the current term).
- **Split validation: pure `ServerConfig` + `TlsCredentials` loader called first in `ServerMain`; PEM strings passed to `NodeWebServer`**: env parsing and path resolution stay fs-free and unit-testable as today; reading and validating happens before the layout service, telemetry and any listen, so a bad file has no side effect and prints only the error. Rejected: filesystem reads inside `ServerConfig` (mixes env parsing with I/O, config tests need files), validation inside `NodeWebServer.start()` (the layout migration and telemetry line would already have run, and the startup error would come from deep inside the server), passing a `SecureContext` through config (pulls `node:tls` into config for no gain; the PEM texts are the minimal contract and `createSecureContext` is used as the validator in the loader).
- **Explicit empty-file rejection**: `createSecureContext` and `https.createServer` accept empty cert/key strings (probed), so the loader checks `trim()` before the pair check.
- **Admission stays `WebRequestAdmission.ts`, extended with `{ scheme, checkHost }`, default `{ scheme: 'http' }`**: one decision function for requests and upgrades, scheme-aware protocol and default ports; the default keeps the existing callers, tests and plain HTTP semantics untouched. Rejected: a second admission module for TLS (duplicates the Host/Origin rules), checking `request.socket.encrypted` inside the function (hides the mode, harder to unit-test), sniffing the `Host`/`Origin` scheme and accepting both (would accept `https:` origins on a plain HTTP server, breaking the existing rejection tests and the origin guard).
- **HTTPS admits host names covered by the served certificate (`X509Certificate.checkHost`)**: makes the README's real-certificate route usable without a new variable; the certificate is the operator's declaration of the names; a browser only grants a secure context for names the certificate covers, so DNS rebinding is not reopened. Rejected: no host-name support (the documented Let's Encrypt/Tailscale route would answer 403), a new allow-list variable (not in the story, duplicates the certificate), admitting any host name in TLS mode (unnecessary relaxation).
- **Startup lines `https://` in TLS mode**: the operator sees the scheme they are actually served; no certificate path or SAN host names logged (the operator configured them; avoids extra output). Rejected: keeping `http://` lines (wrong scheme), logging the certificate files (noise; the README documents where they come from).
- **Committed test-only certificate fixture, no dependency**: no `node-forge`/`selfsigned` package, no `openssl` at test time; the fixture is reproducible with the documented command and clearly marked test-only. Rejected: generating certificates in the test setup (new dependency or external tool), using the Playwright browser to mint one (no API for it).
- **Playwright check via a spec-spawned `ServerMain` and an SPKI launch flag + `host-resolver-rules`**: proves AC 4 in real Chromium on a non-loopback HTTPS origin without touching `playwright.config.ts` or the ten shared servers; the SPKI flag is scoped to the fixture certificate and is the only way found that lets the service-worker script fetch succeed (see probe). Rejected: an eleventh Playwright `webServer` entry with `https://` readiness URL (touches the shared server list and config; slower for every run), `ignoreHTTPSErrors` alone (worker registration fails, probed), `--ignore-certificate-errors` (disables verification for all certificates), a route-fulfilled `https://` page (no real TLS server, so no secure-context/SW proof).
- **Node integration tests as the main AC 1/AC 3 coverage**: the refusal cases (exit code, stderr message, nothing listening), the endpoint matrix and the admission rules are deterministic and fast in `node:test`; Playwright adds the real-browser secure-context proof.
- **Gemini review.** Submitted to the same session (https://gemini.google.com/app/e37ac042a8008ed7) on 2026-12-30 with the design, the probed facts and the six-task breakdown; answered "Yes — build it this way" (the layering, the `createSecureContext` + explicit empty-file check, the `X509Certificate.checkHost` admission hook, the committed fixture with the SPKI flag and the 05–10 split fit; all six open points agreed). Catches taken in: the same admission options object goes to the request path and the WebSocket upgrade (a `wss` upgrade falling back to `{ scheme: 'http' }` would 403); one `X509Certificate` per `start()`, `checkHost(hostname, { subject: 'never' })` SAN-only; the `server` field typed `http.Server | https.Server | undefined`; whitespace-trim emptiness and `error.code ?? error.message`; the fixture certificate carries `keyUsage` (digitalSignature, keyEncipherment, keyCertSign) and `extendedKeyUsage=serverAuth`; the Playwright HTTPS assertions fetch through the page (`page.evaluate`) because the SPKI launch flag does not cover Playwright's Node-side `page.request`; 21-slot empty seed and a temp `STARCONTROL_LAYOUT_FILE` in both child-server tests, `try`/`finally` teardown awaiting `exit`; the README notes (unencrypted key, restart after replacing the files, private CA / WebAPK reachability, privileged ports below 1024). Minor open point recorded as follow-up: check that no repository or pre-commit secret scanner flags the committed test-only private key.

## Feasibility

Verdict: **feasible with caveats**.

- No Blocker; no new dependency; no Core, Application or plugin-contract change. Files: `src/Infrastructure/Config/ServerConfig.ts` (+ test), new `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts` (+ test), `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts` (+ test), `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` (+ new TLS test), `src/CompositionRoot/ServerMain.ts` (+ new child-process test), `test/fixtures/tls/*` (new), `.gitattributes`, `README.md`, `test/functional/pwa-https.spec.ts` (new). No browser asset, router, manifest, worker or CSS change.
- Caveat: the phone install (install entry, fullscreen landscape launch, trusting a CA on a real Android phone) stays a manual phone check; headless Chromium has no install UI, so the automated proof stops at the secure context, the registered worker and the unchanged page/manifest.
- Caveat: the README's certificate routes depend on the phone trusting the CA or the public certificate; the server cannot verify the phone's trust store.
- Caveat: host-name access over HTTPS requires the certificate to cover the name (`checkHost`, wildcard and exact DNS names); trailing-dot host names stay refused as under HTTP.
- Risk: the Playwright spec spawns its own child server on an ephemeral port and relies on Chromium's host-resolver rule and the SPKI launch flag (both probed on Chromium 161 / Playwright 1.66.1); a free-port race is possible in theory (bind-close-spawn) and the startup wait is bounded.
- Risk: the child-process tests depend on `process.cwd()` being the repository root for the fixture paths (same assumption as the existing `ServerConfig.test.ts`) and must kill and await their children (Windows has no graceful SIGTERM; the HTTP server stops with the process).
- Open question (not blocking, product): whether a later change adds a passphrase variable for encrypted keys or an explicit host-name allow-list; both are rejected here as out of the story's scope. Manual phone check of the install flow stays on the follow-up list.
