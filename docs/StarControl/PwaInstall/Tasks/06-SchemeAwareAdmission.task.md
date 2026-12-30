# Task 06 - Scheme-aware request admission

Contract version: v1

## Dependencies

None. Independent of Task 05; PwaInstall Task 04 is committed; the default options keep every existing caller and test unchanged.

## Size

S - one 111-line module and its unit test: a scheme-aware option parameter on `isAdmittedWebRequest` plus new `https` test cases; contract v1 of `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md`.

## Progress

- [x] Done (2026-12-30)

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

## Implementation Notes

Implemented 2026-12-30 on top of `7cccffd` (working tree also carrying the parallel Task 05 / Task 09 files; DeckLook Task 12 was committed as `08be542` during the work), not committed. No design change and no escalation needed; the module and its tests follow the contract, the implementation instructions of this task and the "Request admission over HTTPS (`WebRequestAdmission.ts`)" section of `HttpsServing.architecture.md`.

- `WebRequestAdmission.ts` (111 -> 164 lines): exports `WebRequestScheme` and `WebRequestAdmissionOptions`; `isAdmittedWebRequest(request, options = { scheme: 'http' })`; one private `SCHEME_FORMATS` record maps each scheme to its protocol (`http:`/`https:`), parse prefix (`http://`/`https://`) and default port (80/443) from named constants (`HTTP_SCHEME`/`HTTPS_SCHEME`, `HTTP_PROTOCOL`/`HTTPS_PROTOCOL`, `HTTP_AUTHORITY_PREFIX`/`HTTPS_AUTHORITY_PREFIX`, `HTTP_DEFAULT_PORT`/`HTTPS_DEFAULT_PORT`); `matchesRawHost` takes the scheme's default port; new `isAdmittedHostname` admits local/IP literals first and then, only in `https` mode, an exact `true` from `options.checkHost?.(hostname)` (short-circuit keeps `checkHost` uncalled in `http` mode and for local/IP names; consulted at most once; no `try`/`catch`); `isAcceptedOrigin` compares the origin protocol against `SCHEME_FORMATS[options.scheme].protocol` (the request scheme, the choice named in the instructions) and keeps the canonical-origin/hostname/effective-port checks; `effectivePort` returns the explicit port or 443 for an `https:` URL and 80 otherwise. `lookupSingleHeader`, `countRawHeader`, `isAuthorityOnly`, `stripIpv6Brackets`, `isLocalHostname`, `parseUrl` and `WebRequestHeaders` unchanged. No comment, no new import (still only `node:net`). `NodeWebServer.ts` untouched (`:116` / `:144` keep calling with one argument).
- `WebRequestAdmission.test.ts` (136 -> 250 lines): import line extended with the two new types (`import type { WebRequestAdmissionOptions, WebRequestHeaders, WebRequestScheme }`); `HTTPS`, `httpsWithHostCheck` and `recordingCheckHost` helpers added in the helper block; the 12 existing tests unchanged (the diff touches only the type-only import line and adds the helpers and the 10 new tests); the 10 new tests appended in the instruction order. 22 tests, no comment, no `skip`/`only`/`fixme`.

Verification (measured 2026-12-30, Node v24.15.0, TypeScript 7.1.2):

- `npm run typecheck`: exit 0.
- `npm test`: 476 tests, 476 pass, 0 fail, 0 skipped, exit 0. Baseline `7cccffd` = 451 unit tests (Task 04's 438 + DeckLook Task 10's 3); + 15 from the parallel Task 05 in the tree (6 `ServerConfig` + 9 `TlsCredentials`) + 10 new `WebRequestAdmission` tests = 476. (An earlier run hit Task 05 mid-flight: 472/476 with 4 failures only in its `ServerConfig` tests; the settled tree is 476/476.)
- Targeted: `node --test "build/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.test.js"` -> 22 pass (12 unchanged + 10 new); `WebRequestAdmission` + `NodeWebServer.layout` + `NodeWebServer.stream` -> 46 pass, 0 fail; all five `NodeWebServer*` test files -> 70 pass, 0 fail (the layout 403 test and the stream 403 upgrades stay green through the default `{ scheme: 'http' }`).
- `npm run build`: exit 0; `dist/site/deck.js` 31443 B, `deck.css` 21673 B (both unchanged), `index.html` 673 B, `manifest.webmanifest` 547 B, `sw.js` 271 B; no browser bundle affected.
- Mutation checks on `WebRequestAdmission.ts` (each applied, compiled, targeted test run, reverted; `src/` hash-equal to the pre-mutation file afterwards, 22 pass again):
  - origin protocol hardcoded to `http:` -> tests 14, 15, 16 fail (`accepts an https Origin ...`, `rejects an http Origin ...`, `accepts a host name approved by checkHost ...`);
  - Host parse format hardcoded to `SCHEME_FORMATS['http']` in `https` mode -> test 14 fails (`accepts an https Origin ...`, the `127.0.0.1:443` Host fallback);
  - dropping the `https` guard before `checkHost` -> test 19 fails (`does not consult checkHost in http mode`, `calls` non-empty);
  - calling `checkHost` before the local check -> test 20 fails (`does not consult checkHost for local and IP literal host names in https mode`, `calls` non-empty);
  - admitting any non-local host name in `https` mode without `checkHost` -> tests 17, 18 fail (`rejects a host name checkHost does not approve in https mode`, `rejects a host name in https mode without checkHost`);
  - raw-host default-port fallback hardcoded to 80 -> tests 13, 14 fail (`accepts local and IP literal Host headers in https mode` on `127.0.0.1:443`, `accepts an https Origin ...` on the `127.0.0.1:443` pair);
  - removing the origin protocol check (hostname + effective port only), and the protocol check alone -> tests 8 and 15 fail (existing `rejects an https Origin with the same host and port`, new `rejects an http Origin with the same host and port in https mode`).
  - **Deviation found in the mutation list:** "leaving `effectivePort` at 80" is an equivalent mutant for the specified 22 tests and survives (22 pass). Both URLs compared by `isAcceptedOrigin` must carry the request scheme's protocol (the Host URL because it is parsed with the scheme prefix and its protocol is checked against the scheme format, the Origin URL because of the origin protocol check), and `new URL` strips the default port of its own protocol (`new URL('https://127.0.0.1:443').port === ''`), so for an `https` Host and Origin both sides have `url.port === ''` and either default (80 or 443) cancels out in the comparison. The list's expected failure of test 2 on `('127.0.0.1', 'https://127.0.0.1')` and `('127.0.0.1:443', 'https://127.0.0.1')` therefore does not occur, and no test can observe the https default of `effectivePort` through the public API while protocol equality is enforced. The code still implements the specified formula (`url.protocol === 'https:' ? 443 : 80`) and the admission behaviour is exactly as designed; the other seven mutation checks are caught as named. Not escalated as a design change; the test count stays at the specified 22.

## Review

- Verdict: approved with recommendations
- Commit: released
- Scope reviewed: Task 06 deliverables only, uncommitted working tree against `24e46fb` (design base `7cccffd`): `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts` (111 -> 164 lines), `src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.test.ts` (136 -> 250 lines), `docs/StarControl/PwaInstall/Tasks/06-SchemeAwareAdmission.task.md` (`## Progress` + `## Implementation Notes` only), the Task 06 checkbox in `docs/StarControl/PwaInstall/PwaInstall.feature.md`, the Task 06 lines in `.agent/MEMORY.md`. Out of scope and judged separately: the Task 05 files (`ServerConfig.ts`/`.test.ts`, `TlsCredentials.ts`/`.test.ts`, `test/fixtures/tls/`, `.gitattributes`), the Task 05 document, the already-committed Task 09 README (`24e46fb`). `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts` confirmed untouched (`:116` / `:144` still `isAdmittedWebRequest(request)`).
- Verification: `npm run typecheck` exit 0 (Core import gate + five tsconfigs); `npm test` 476 tests, 476 pass, 0 fail, 0 skipped, exit 0 (matches the recorded 451 + 15 Task 05 + 10 Task 06 breakdown); npm run build exit 0 (`dist/site/deck.js` 31443 B, `deck.css` 21673 B, `index.html` 673 B, `manifest.webmanifest` 547 B, `sw.js` 271 B, as recorded); `node --test "build/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.test.js"` 22 pass / 0 fail; `WebRequestAdmission` + the four `NodeWebServer*` test files 70 pass / 0 fail (layout + stream alone 24 pass); `git diff --check` exit 0; both files LF with trailing newline and no whitespace errors. Source checks: only import is `node:net`; no comments in either file (regex hits are only `http://`/`https://` string literals); no `skip`/`only`/`fixme`; 22 `test(` cases; `git diff -U0` on the test file shows only the type-only import line changed among pre-existing lines (12 existing tests unchanged, names and assertions as pinned by the task). Mutation probe of the recorded deviation (built module and a copy with `effectivePort` mutated to always return the http default, run in a temp directory, repo untouched): reproduced the developer's finding for the specified cases (`('127.0.0.1', 'https://127.0.0.1')` and `('127.0.0.1:443', 'https://127.0.0.1')` stay `true` under the mutant), and found the mutant is observable outside the 22 specified tests (see finding 1).

### Architecture
- Compliant. The module stays in `Infrastructure/Deck/NodeWebServer/` beside the Node server: no file move, no layer change, no Core/Application file touched, no new dependency, and the only import is `node:net`. It is the pure Infrastructure-side decision function the architecture explicitly places there ("Admission stays `WebRequestAdmission.ts`, extended with `{ scheme, checkHost }`, default `{ scheme: 'http' }`"); no Core interface, UseCase `Request`/`Response` or `Task`-class contract applies to it, and the admission configuration is an explicit parameter (no ambient or hidden state). The contract matches `HttpsServing.architecture.md` "Request admission over HTTPS (`WebRequestAdmission.ts`)" exactly: exported `WebRequestScheme`, exported `WebRequestAdmissionOptions { scheme, checkHost? }`, `isAdmittedWebRequest(request, options = { scheme: 'http' })`, `WebRequestHeaders` and the seven existing helpers (`lookupSingleHeader`, `countRawHeader`, `isAuthorityOnly`, `stripIpv6Brackets`, `isLocalHostname`, `parseUrl`) unchanged, no extra export. One private `SCHEME_FORMATS` record derives protocol, parse prefix and default port (80/443) from named constants, so Host parse, raw-host default-port fallback, origin protocol and `effectivePort` cannot drift; the origin protocol is compared against `SCHEME_FORMATS[options.scheme].protocol` (the request scheme, the choice the task instructions name). Scheme rules verified by reading and by test run: default `{ scheme: 'http' }` reproduces today's behaviour (http prefix/protocol, port 80, `https:` origins rejected, `checkHost` never called); in `https` mode the Host parses with `https://`/`https:`, `Host: 127.0.0.1:443` matches through the 443 fallback; `checkHost` is consulted only in `https` mode, only for non-local, non-IP-literal host names, at most once, with an exact `=== true` admitting and no `try`/`catch`. Clean code: small single-responsibility functions, meaningful names, no comments, no magic numbers/strings, DRY through `SCHEME_FORMATS`, KISS (no speculative validation of `options.scheme`). Clean-code and architecture violations: none found.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Minor | Documentation / tests | `docs/StarControl/PwaInstall/Tasks/06-SchemeAwareAdmission.task.md:157` (Implementation Notes, last paragraph) | The note's claim "no test can observe the https default of `effectivePort` through the public API while protocol equality is enforced" is too strong: the default-80 mutant is equivalent only for the 22 specified tests. Probed against the compiled module: in `https` mode `withHostAndOrigin('127.0.0.1', 'https://127.0.0.1:80')` and `withHostAndOrigin('127.0.0.1:80', 'https://127.0.0.1')` return `false` with the real code and `true` with `effectivePort` returning the http default (`80` is not the default of an `https:` URL, so it survives in `url.port`). The code is correct and keeps the prescribed formula. | Rephrase the note: the mutant is equivalent for the specified 22 tests and observable only via an explicit non-default port on the origin/host (`https://127.0.0.1:80` with `Host: 127.0.0.1`). If the test list is refreshed, adding that one pair to test 9 pins the 443 default and makes the original mutation check fail as intended. |
| 2 | Nit | Documentation (Task doc) | `docs/StarControl/PwaInstall/Tasks/06-SchemeAwareAdmission.task.md:131` (Verification, mutation list) | The verification list still states "leaving `effectivePort` at 80 -> test 2 fails on `('127.0.0.1', 'https://127.0.0.1')` and `('127.0.0.1:443', 'https://127.0.0.1')`", which does not reproduce; the developer recorded the deviation in the notes and `.agent/MEMORY.md` follow-ups. | Let the technical-architect refresh that verification line (and decide finding 1's optional pinning pair) so a later re-verification does not repeat the false expectation. Not an architecture-contract flaw: the contract's "effective-port default following the protocol (80 / 443)" is implemented. |

### Risks
- The https default of `effectivePort` is implemented but not pinned by any of the 22 tests: a future regression to 80 would only mis-admit the unusual `Host: <host>` + `Origin: https://<host>:80` request on an https server. Likelihood low, impact low (browsers never send `:80` on an `https:` origin). Reduce by the one-pair test in finding 1 if the test list is refreshed.
- `NodeWebServer.ts` still calls `isAdmittedWebRequest(request)` with the default `{ scheme: 'http' }` at `:116` and `:144` (by design, Task 07 scope). Task 07 must build one admission options object in `start()` (`checkHost` from `X509Certificate.checkHost(hostname, { subject: 'never' })`) and pass it to both the request and the upgrade path; missing one site would 403 every https request or `wss://` upgrade. Likelihood medium if not reviewed, impact high. Reduce by verifying both call sites use the same object in the Task 07 review.
- No new security exposure today: the default http strictness is unchanged (single header, canonical raw Host, authority-only URL, canonical origin, host name and effective port match), and no caller passes `checkHost` yet, so https host-name admission is unreachable until Task 07 injects the certificate-backed check; when wired, only non-local, non-IP names on an exact `true` are admitted, and trailing-dot names stay rejected by `X509Certificate.checkHost`.

### Recommended actions
- Release Task 06 for commit (no code change required); commit it together with, or after, the sibling Task 05 review outcome in the shared tree.
- Correct the Implementation Notes sentence (finding 1); the Task 06 document's verification mutation line (finding 2) and the optional pinning pair are a small architect follow-up already listed in `.agent/MEMORY.md`.
- Task 07: pass one admission options object, built once per `start()`, to both `NodeWebServer.ts:116` and `:144`.

### Open questions
- None blocking. Optional follow-up decision (already in `.agent/MEMORY.md`): refresh the Task 06 mutation note and/or add the `Host: 127.0.0.1` + `Origin: https://127.0.0.1:80` pair so the 443 default of `effectivePort` is pinned by a test.
