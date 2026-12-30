# Task 06 - Scheme-aware request admission

Contract version: v1

## Dependencies

None. Independent of Task 05; PwaInstall Task 04 is committed; the default options keep every existing caller and test unchanged.

## Size

S - one 111-line module and its unit test: a scheme-aware option parameter on `isAdmittedWebRequest` plus new `https` test cases; contract v1 of `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md`.

## Progress

- [ ] Not started

## Goal

Make `isAdmittedWebRequest` scheme-aware per the story architecture section "Request admission over HTTPS (`WebRequestAdmission.ts`)" and the decision "Admission stays `WebRequestAdmission.ts`, extended with `{ scheme, checkHost }`, default `{ scheme: 'http' }`": the function gains the exported `WebRequestScheme` type, the exported `WebRequestAdmissionOptions` interface and an optional second parameter defaulting to `{ scheme: 'http' }`. In `https` mode it accepts `https:` origins, uses 443 as the default port for the Host/Origin comparison, and additionally admits a non-local Host host name only when `checkHost` returns `true`; in `http` mode (the default) nothing changes at all. The Host/Origin strictness of today stays: single header, canonical raw Host, authority-only URL, canonical origin, matching host name and effective port.

Out of scope: no change to `NodeWebServer.ts` (Task 07 passes the options to the request and upgrade call sites, lines 116 and 144), no certificate handling or `checkHost` implementation (the `X509Certificate.checkHost` wrapper is built in Task 07), no TLS config or credentials (Task 05), no new dependency, no change to `WebRequestHeaders`.

## Files to create / change

- modify `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts`
- modify `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.test.ts`

## Implementation instructions

### Contract

The module keeps its place in `Infrastructure/Deck/NodeWebServer/` beside the server; no new file, no layer change, no new import (still only `node:net`), no comments. The public surface is exactly:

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

`WebRequestHeaders` stays exactly as it is (`rawHeaders`, `headers`); no other export is added and no other signature changes. Existing callers (`NodeWebServer.ts:116` and `:144`) call `isAdmittedWebRequest(request)` with one argument and must keep compiling and behaving unchanged.

Behaviour against the current 111-line implementation:

1. **Host header (`admittedHostUrl`)** - still a single `Host` header through the existing `lookupSingleHeader`/`countRawHeader` (missing, duplicated, mixed-case duplicate and array values still rejected). Parse `${options.scheme}://${host}` and require `url.protocol === `${options.scheme}:``, `isAuthorityOnly(url)` (no credentials, path `/`, no search, no hash) and the raw-host match.
   - **Raw-host match and default port (`matchesRawHost`)**: the existing fast path `rawHost === url.host` stays. The default-port fallback (`url.port === '' && rawHost === `${url.hostname}:${defaultPort}``) uses 80 for `http` and 443 for `https`, not today's hardcoded 80. In `https` mode `Host: 127.0.0.1:443` therefore parses to `https://127.0.0.1` (`url.port === ''`) and matches via the 443 fallback; `Host: 127.0.0.1:443` in `http` mode still matches via `url.host` as today.
   - **Host name acceptance**: the URL is admitted when `isLocalHostname(url.hostname)` is true - exact `localhost` or `net.isIP(stripIpv6Brackets(hostname)) !== 0` (IPv6 literals arrive bracketed from `new URL` and are stripped before `isIP`), unchanged from today - OR when `options.scheme === 'https'` AND `options.checkHost?.(url.hostname) === true`. `checkHost` receives `url.hostname` (lowercase-normalized by `new URL`, brackets kept for IPv6), is consulted at most once per request, only after the single-header, protocol, authority-only and raw-host checks have passed, only for a host name that is not local, only in `https` mode, and only an exact `true` admits (the result is compared with `=== true`). It is never called in `http` mode, even when a caller supplies it, and never for `localhost` or an IP literal in `https` mode. A throw from `checkHost` is not caught (no `try`/`catch`).
2. **Origin header (`isAcceptedOrigin`)**, only when the `origin` header is present and is a single string (existing `lookupSingleHeader`; duplicated, array-valued and rawHeaders-only origins still reject):
   - parse with `new URL`; reject when parsing fails;
   - the protocol must equal the request scheme: `${options.scheme}:` (`https:` in `https` mode, `http:` otherwise). Because the Host URL was parsed with the same prefix and its protocol is already required to be `${options.scheme}:`, comparing against `${options.scheme}:` or against `hostUrl.protocol` is equivalent - pick one and document it through the code, not a comment;
   - the origin must be canonical: `url.origin === originValue` (this is what keeps rejecting credentials, a path, a query, a hash, `null`, an uppercase `HTTP://` scheme and an explicit default port such as `https://127.0.0.1:443`, which normalizes to `https://127.0.0.1`);
   - `url.hostname === hostUrl.hostname` and `effectivePort(url) === effectivePort(hostUrl)`.
   - **`effectivePort`**: an absent port means 443 for an `https:` URL and 80 for an `http:` URL (`url.protocol === 'https:' ? 443 : 80`), not today's hardcoded 80; a present port stays `Number(url.port)`. Both the origin URL and the Host URL derive the default from their own protocol, so in `https` mode `Host: 127.0.0.1` (effective 443) matches `Origin: https://127.0.0.1` (effective 443), and `Host: 127.0.0.1:443` matches it as well, while `Host: 127.0.0.1:8420` with `Origin: https://127.0.0.1` (443) and `Host: 127.0.0.1` with `Origin: https://127.0.0.1:8420` (8420) are rejected.
3. **Default `{ scheme: 'http' }` reproduces today's behaviour exactly**: the authority prefix stays `http://`, the protocol stays `http:`, the default port stays 80, only `localhost`/IP-literal hosts are accepted (`checkHost` cannot be configured through the default), and an `https:` origin is still rejected on a plain HTTP server.
4. **Strictness kept without extra code**: non-canonical raw Host casing (`LOCALHOST:8420`), trailing-dot host names (`localhost.:8420`), credentials/path/query/hash in the Host or Origin, `HTTP://` uppercase origins, `null` origins, duplicated Host/Origin headers and an Origin present only in `rawHeaders` all stay rejected by the checks above. For trailing-dot host names in `https` mode there is no special rejection branch in this module: `new URL('https://deck.test.:8420').hostname` is `deck.test.`, and the real `checkHost` (the `X509Certificate.checkHost` wrapper of Task 07) does not match `deck.test.`; a stub that returns `true` only for `deck.test` likewise rejects it.
5. **Implementation shape (clean code)**: keep one private place that maps a `WebRequestScheme` to its protocol string (`http:`/`https:`), its URL parse prefix (`http://`/`https://`) and its default port (80/443) - for example a private constant record or small private helpers - so the Host parse, the raw-host fallback, the origin protocol and `effectivePort` cannot drift apart; replace the current `HTTP_PROTOCOL`, `HOST_AUTHORITY_PREFIX` and `HTTP_DEFAULT_PORT` constants accordingly (private, not exported). Name the 80 and 443 constants, keep every function doing one thing (single-header lookup, authority parse/admission, host-name admission, raw-host match, origin match, effective port), keep the existing `lookupSingleHeader`, `countRawHeader`, `isAuthorityOnly`, `stripIpv6Brackets`, `isLocalHostname`, `parseUrl` helpers as they are (their names stay), and write no comment anywhere. No runtime validation of `options.scheme` (the type restricts it) and no defensive handling of a missing `options` beyond the default parameter.

### Tests

`WebRequestAdmission.test.ts`: keep all 12 existing tests byte-for-byte unchanged (same names, same assertions). They pin today's strictness with the default options and must stay green: `accepts localhost and IP literal Host headers` (includes `127.0.0.1:80`, pinning the http default port 80), `matches the Host header name case-insensitively in rawHeaders`, `rejects a request without a Host header`, `rejects foreign, malformed and non-canonical Host headers` (`evil.example:8420`, `localhost.:8420`, `user@127.0.0.1:8420`, path/query/hash, `LOCALHOST:8420`, `::1`, empty), `rejects a Host header that occurs more than once`, `accepts a request without an Origin header`, `accepts an Origin whose host matches the Host header`, `rejects an https Origin with the same host and port` (this is the kept pin that the default http options reject `https://` origins: `127.0.0.1:8420`/`https://127.0.0.1:8420`, `localhost:8420`/`https://localhost:8420`, `127.0.0.1`/`https://127.0.0.1`), `rejects an Origin whose host differs from the Host header` (includes `http://127.0.0.1:9999`, `http://evil.example:8420`, `https://127.0.0.1`, `null`), `rejects an Origin with credentials, a path, a query, a hash or uppercase scheme`, `rejects a duplicated Origin header`, `rejects an Origin that appears only in rawHeaders`.

Add the option types to the existing type-only import (`verbatimModuleSyntax` is on): `import type { WebRequestAdmissionOptions, WebRequestHeaders, WebRequestScheme } from './WebRequestAdmission.js';`. Reuse `withHost` and `withHostAndOrigin`; add a small options helper set next to them (names private to the test file, no comments), for example:

```ts
const HTTPS: WebRequestAdmissionOptions = { scheme: 'https' };

function httpsWithHostCheck(approve: string): WebRequestAdmissionOptions {
  return { scheme: 'https', checkHost: (hostname) => hostname === approve };
}

function recordingCheckHost(scheme: WebRequestScheme): {
  readonly options: WebRequestAdmissionOptions;
  readonly calls: string[];
} {
  const calls: string[] = [];
  return {
    options: {
      scheme,
      checkHost: (hostname) => {
        calls.push(hostname);
        return false;
      },
    },
    calls,
  };
}
```

The recording spy returns `false` on purpose: an admitted host proves the result was not used, and `calls` being empty proves it was not consulted.

Add these 10 tests (10 new `test(...)` cases; total 22 in this file):

1. `accepts local and IP literal Host headers in https mode` - with `HTTPS`: `assert.equal(isAdmittedWebRequest(withHost(host), HTTPS), true, ...)` for `127.0.0.1:8420`, `localhost:8420`, `[::1]:8420`, `127.0.0.1` (no port), `127.0.0.1:443` (default-port fallback 443 in https mode).
2. `accepts an https Origin whose host and port match the Host header in https mode` - with `HTTPS`: `withHostAndOrigin('127.0.0.1:8420', 'https://127.0.0.1:8420')`, `('localhost:8420', 'https://localhost:8420')`, `('[::1]:8420', 'https://[::1]:8420')`, `('127.0.0.1', 'https://127.0.0.1')` (default 443 on both sides), `('127.0.0.1:443', 'https://127.0.0.1')` (Host default-port fallback against canonical origin) - all `true`.
3. `rejects an http Origin with the same host and port in https mode` - with `HTTPS`: `withHostAndOrigin('127.0.0.1:8420', 'http://127.0.0.1:8420')`, `('localhost:8420', 'http://localhost:8420')`, `('[::1]:8420', 'http://[::1]:8420')` - all `false` (the Host alone is admitted in https mode per test 1, so only the origin protocol rejects them).
4. `accepts a host name approved by checkHost in https mode` - with `httpsWithHostCheck('deck.test')`: `withHost('deck.test:8420')` is `true`, `withHostAndOrigin('deck.test:8420', 'https://deck.test:8420')` is `true`.
5. `rejects a host name checkHost does not approve in https mode` - with `httpsWithHostCheck('deck.test')`: `withHost('other.test:8420')` is `false`; `withHost('deck.test.:8420')` (trailing dot, the stub sees `deck.test.`) is `false`; `withHostAndOrigin('deck.test:8420', 'https://other.test:8420')` is `false` (origin host differs from the Host header even though both names are non-local); `withHostAndOrigin('deck.test:8420', 'https://localhost:8420')` is `false` (the origin host must equal the Host header's, a local origin name does not rescue it).
6. `rejects a host name in https mode without checkHost` - with `HTTPS`: `withHost('deck.test:8420')` is `false`, `withHostAndOrigin('deck.test:8420', 'https://deck.test:8420')` is `false`.
7. `does not consult checkHost in http mode` - `const spy = recordingCheckHost('http')`: `isAdmittedWebRequest(withHost('deck.test:8420'), spy.options)` is `false`; `isAdmittedWebRequest(withHostAndOrigin('deck.test:8420', 'http://deck.test:8420'), spy.options)` is `false`; `isAdmittedWebRequest(withHost('localhost:8420'), spy.options)` is `true` (supplying `checkHost` in http mode changes nothing); after all three, `assert.deepEqual(spy.calls, [])`.
8. `does not consult checkHost for local and IP literal host names in https mode` - `const spy = recordingCheckHost('https')`: `withHost('localhost:8420')`, `withHost('127.0.0.1:8420')`, `withHost('[::1]:8420')` each `true` with `spy.options` (the spy returns `false`, so admission already proves it was not used); `assert.deepEqual(spy.calls, [])`.
9. `rejects an https Origin whose host or port differs from the Host header` - with `HTTPS`: `withHostAndOrigin('127.0.0.1:8420', 'https://127.0.0.1:9999')`, `('127.0.0.1:8420', 'https://localhost:8420')`, `('127.0.0.1:8420', 'https://127.0.0.1')` (origin defaults to 443, Host is 8420) - all `false`.
10. `rejects a duplicated Origin header in https mode` - `const origin = 'https://127.0.0.1:8420'`, both shapes of the existing duplicate test with `HTTPS`: `rawHeaders: ['Host', '127.0.0.1:8420', 'Origin', origin, 'origin', origin]` and `headers: { host: '127.0.0.1:8420', origin: [origin, origin] }` - both `false`.

No `test.skip`, no `test.only`, no comments in either file.

## Constraints

- Only the two owned files: `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts` and `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.test.ts`. Do not touch `NodeWebServer.ts` (Task 07 passes the options to both call sites), `NodeWebServer.layout.test.ts`, `NodeWebServer.stream.test.ts`, any config, other tasks or docs.
- Public surface limited to `WebRequestScheme`, `WebRequestAdmissionOptions` and the `isAdmittedWebRequest` signature above; `WebRequestHeaders` unchanged; default `{ scheme: 'http' }` keeps today's behaviour, so `NodeWebServer.ts:116`/`:144` and the layout and stream admission tests stay green without edits.
- No new dependency, no import outside `node:net` (the module is Infrastructure beside the Node server; nothing here belongs in Core or Application).
- No comments (source or test), no `test.skip`/`test.only`/`test.fixme`, no change to any existing test title or assertion, no magic numbers (name the ports and scheme strings).
- No relaxation in `http` mode: `checkHost` is never consulted there, and in `https` mode a non-local host name is admitted only on an exact `true` from `checkHost`; trailing-dot host names are not given a special branch here (the caller's checkHost, i.e. `X509Certificate.checkHost` in Task 07, does not match them).
- No runtime validation of `options.scheme`, no catching of a `checkHost` throw.

## Verification

- `npm run typecheck` (Core import gate + five tsconfigs): exit 0.
- `npm test` (runs `build:server`, `build:view`, then `node --test "build/**/*.test.js"`): all pass, 0 failed, 0 skipped - the measured pre-task total plus the 10 new `WebRequestAdmission` tests: 448 when only Task 06 is applied on the 438 baseline (Task 04), 463 when the parallel Task 05 (6 + 9 tests) is already in the tree too; record the measured total and the baseline it was taken on in the task's implementation notes. Targeted: `node --test "build/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.test.js"` -> 22 pass (12 unchanged + 10 new); `build/Infrastructure/Deck/NodeWebServer/NodeWebServer.layout.test.js` (the 403 test `a foreign Host, a foreign or https Origin and a request without a local Host are rejected without changing the layout` still rejects `https://<host>:<port>` and `evil.example:<port>` through the default options) and `NodeWebServer.stream.test.js` (foreign Host, mismatched Origin and credentials/path/trailing-slash Origin upgrades still 403) stay green unchanged.
- Mutation checks on `WebRequestAdmission.ts` (apply one, run the targeted test file, confirm the named failures, revert, confirm 22 pass again and `src/` is clean):
  - hardcoding `http:` as the origin protocol check (or comparing the origin protocol against a constant `http:` while parsing the Host with the scheme) -> test 2 (`accepts an https Origin ...`) fails;
  - hardcoding the `http://` parse prefix / `http:` protocol for the Host in `https` mode -> test 1 (`accepts local and IP literal Host headers in https mode`) fails;
  - consulting `checkHost` regardless of scheme (dropping the `scheme === 'https'` guard) -> test 7 (`does not consult checkHost in http mode`) fails on `calls`; also call it before the local check -> test 8 fails on `calls`;
  - admitting any host name in `https` mode without consulting `checkHost` -> test 6 fails;
  - leaving `effectivePort` at 80 -> test 2 fails on `('127.0.0.1', 'https://127.0.0.1')` and `('127.0.0.1:443', 'https://127.0.0.1')`;
  - leaving the raw-host default-port fallback at 80 -> test 1 fails on `127.0.0.1:443` and test 2 fails on the `127.0.0.1:443` pair;
  - removing the scheme check on the Origin (comparing only hostname and effective port) -> test 3 (`rejects an http Origin with the same host and port in https mode`) fails; removing the protocol check alone must also fail the existing `rejects an https Origin with the same host and port` under the default http options.
- `npm run build` is covered by `npm test`'s `build:server`; no browser bundle is affected by this task (`deck.js`/`deck.css` sizes unchanged if `npm run build` is run).
