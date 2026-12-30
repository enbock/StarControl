# Task 05 - TLS config and credential loading

Contract version: v1

## Dependencies

- None. PwaInstall Task 04 is committed; this task touches no file of Tasks 01-04 and nothing in this task is wired into the server yet, so the suite stays green.
- Reference only (read, do not modify): `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md` ("Configuration contract (env variables)", "Credential loading and validation (`TlsCredentials.ts`)", "Test strategy -> Committed test-only certificate fixture", "Decisions and rejected alternatives").

## Size

M - two new modules with their unit tests, one env-parser extension, and a generated committed certificate fixture with its README; no wiring, no browser change, no dependency.

## Progress

- [ ] Not started

## Goal

Give the server the two TLS environment variables (`STARCONTROL_TLS_CERT_FILE`, `STARCONTROL_TLS_KEY_FILE`) as a pure, fs-free `ServerConfig.tls` value (both-or-neither), the synchronous credential loader `loadTlsCredentials` with its exact error messages and pair validation, and the committed test-only certificate fixture (`test/fixtures/tls/`) that this task's tests and the later HTTPS tasks read - all pinned by unit tests, with no change to any server code path.

## Files to create / change

- `src/Infrastructure/Config/ServerConfig.ts` (modify)
- `src/Infrastructure/Config/ServerConfig.test.ts` (modify)
- `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts` (new)
- `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.test.ts` (new)
- `test/fixtures/tls/cert.pem` (new, generated with OpenSSL)
- `test/fixtures/tls/key.pem` (new, generated with OpenSSL)
- `test/fixtures/tls/other-key.pem` (new, generated with OpenSSL)
- `test/fixtures/tls/README.md` (new)
- `.gitattributes` (modify)

## Implementation instructions

Every contract string in this document is exact (quotes, spacing, trailing periods). Copy the strings verbatim; do not reformat, re-wrap or "fix" them. The four read/empty/pair messages in `TlsCredentials.ts` have **no** trailing period; the two `ServerConfig.ts` messages **have** a trailing period.

### `src/Infrastructure/Config/ServerConfig.ts` (modify)

Layering: `ServerConfig.ts` stays a pure environment parser in `Infrastructure/Config/`. No `node:fs`, no `node:tls`, no file existence or content check, no `SecureContext`; the only filesystem-shaped operation allowed is `path.resolve` (already imported).

1. Add the exported type above `ServerConfig`, matching the architecture contract:

```ts
export interface TlsConfig {
  readonly certFile: string;
  readonly keyFile: string;
}
```

2. Add one field to `ServerConfig` as its last property (required, not optional; `exactOptionalPropertyTypes` is off):

```ts
  readonly tls: TlsConfig | undefined;
```

3. In `loadServerConfig`, add `tls: readTlsConfig(env),` as the **last** property of the returned object (after `telemetry:`), so the existing telemetry errors keep their current precedence and the existing tests stay untouched.

4. Add one new module-private helper, reusing `readValue` and the same `path.resolve(process.cwd(), value)` expression `resolvePath` uses (leave `resolvePath` itself unchanged - it needs a default value and the TLS variables have none):

```ts
function readTlsConfig(env: NodeJS.ProcessEnv): TlsConfig | undefined {
  const certFile = readValue(env.STARCONTROL_TLS_CERT_FILE);
  const keyFile = readValue(env.STARCONTROL_TLS_KEY_FILE);
  if (certFile === undefined && keyFile === undefined) {
    return undefined;
  }
  if (certFile === undefined) {
    throw new Error('STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.');
  }
  if (keyFile === undefined) {
    throw new Error('STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.');
  }
  return {
    certFile: path.resolve(process.cwd(), certFile),
    keyFile: path.resolve(process.cwd(), keyFile),
  };
}
```

Behavioural rules:

- `readValue` trims and treats empty/whitespace as unset (same as `STARCONTROL_SITE_DIR` and `STARCONTROL_LAYOUT_FILE`); its return value is already trimmed, so the resolved paths carry no surrounding whitespace. A blank variable counts as unset in every combination (blank cert + unset key -> `undefined`, not an error).
- Both unset -> `tls` is `undefined`, no error, no filesystem access.
- Only cert set -> `STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.`
- Only key set -> `STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.`
- Paths are resolved against `process.cwd()`; an absolute path is kept as given.
- No other variable, default, error message or field changes. Every existing `ServerConfig` test builds configs without the TLS variables, so its `config.tls` is `undefined` and stays green without edits.

### `src/Infrastructure/Config/ServerConfig.test.ts` (modify)

Add to the existing file only; do not change or reword any existing test. Add a helper beside `loadDeckLayout`/`loadLayoutFile`, mirroring their `STARCONTROL_DEMO: '1'` trick so the game-passphrase requirement stays out of the way:

```ts
function loadTls(env: NodeJS.ProcessEnv): TlsConfig | undefined {
  return loadServerConfig({ STARCONTROL_DEMO: '1', ...env }).tls;
}
```

Extend the existing type import to `import type { TelemetryConfig, TlsConfig } from './ServerConfig.js';` (`verbatimModuleSyntax` is on, so it must be `import type`).

Add these six tests, exact titles:

1. `leaves tls undefined when neither TLS variable is set` - `loadTls({})` is `undefined`; `loadServerConfig({ STARCONTROL_GAME_PASSPHRASE: PASSPHRASE }).tls` is `undefined`.
2. `treats blank TLS variables as unset` - `undefined` for `{ cert: '', key: '' }`, `{ cert: '   ', key: '\t' }`, `{ cert: '   ' }` alone and `{ key: '   ' }` alone (the last two must not throw).
3. `resolves relative TLS file paths against the working directory` - `assert.deepEqual(loadTls({ STARCONTROL_TLS_CERT_FILE: 'test/fixtures/tls/cert.pem', STARCONTROL_TLS_KEY_FILE: 'test/fixtures/tls/key.pem' }), { certFile: path.resolve(process.cwd(), 'test/fixtures/tls/cert.pem'), keyFile: path.resolve(process.cwd(), 'test/fixtures/tls/key.pem') })`; and a trimmed case `'  certs/deck.crt  '` / `'\tcerts/deck.key\n'` resolving to `certs/deck.crt` / `certs/deck.key` (these paths need not exist: `ServerConfig` never touches the filesystem).
4. `keeps absolute TLS file paths` - build both absolute paths like the existing `keeps an absolute STARCONTROL_LAYOUT_FILE path` test (`path.join(path.parse(process.cwd()).root, 'starcontrol-tls', 'cert.pem')` and `.../key.pem`); `assert.deepEqual` the result against `{ certFile, keyFile }` of the same strings.
5. `rejects STARCONTROL_TLS_CERT_FILE without STARCONTROL_TLS_KEY_FILE` - `assert.throws(() => loadTls({ STARCONTROL_TLS_CERT_FILE: 'test/fixtures/tls/cert.pem' }), (error: Error) => error.message === 'STARCONTROL_TLS_KEY_FILE must be set when STARCONTROL_TLS_CERT_FILE is set.')`; also with `STARCONTROL_TLS_KEY_FILE: '   '` (blank counts as unset) - same message.
6. `rejects STARCONTROL_TLS_KEY_FILE without STARCONTROL_TLS_CERT_FILE` - mirror of 5 with the exact message `STARCONTROL_TLS_CERT_FILE must be set when STARCONTROL_TLS_KEY_FILE is set.`, including the blank-cert variant.

Use exact message equality (`===`), as the file already does for `STARCONTROL_LAYOUT`. Six new `test()` cases.

### `test/fixtures/tls/` - `cert.pem`, `key.pem`, `other-key.pem`, `README.md` (new, generated)

`test/` currently contains only `functional/`; create `test/fixtures/tls/`. Nothing in `.gitignore` hides it (`node_modules/`, `build/`, `dist/`, `test-results/`, `playwright-report/`, `starcontrol-layout.json` only). The fixture is generated **once, now, by the developer** with OpenSSL and committed; no test generates a certificate and no dependency is added.

OpenSSL 3.2 is on this Windows machine at `C:\Program Files\Git\usr\bin\openssl.exe` (OpenSSL 3.2.1, probed 2026-12-30); plain `openssl` works where it is on `PATH`. In a PowerShell shell at the repository root:

```powershell
$openssl = 'C:\Program Files\Git\usr\bin\openssl.exe'
New-Item -ItemType Directory -Force test/fixtures/tls | Out-Null
Push-Location test/fixtures/tls
& $openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout key.pem -out cert.pem -days 36500 -subj "/CN=StarControl Test" -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign" -addext "extendedKeyUsage=serverAuth" -addext "subjectAltName=DNS:localhost,DNS:deck.test,IP:127.0.0.1,IP:::1"
Pop-Location
```

Then the key of an unrelated pair, generated in a scratch directory outside the repository so its certificate never lands in the tree:

```powershell
$scratch = Join-Path $env:TEMP ("starcontrol-other-pair-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $scratch | Out-Null
& $openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -keyout "$scratch/other-key.pem" -out "$scratch/other-cert.pem" -days 1 -subj "/CN=StarControl Other"
Copy-Item "$scratch/other-key.pem" test/fixtures/tls/other-key.pem
Remove-Item -Recurse -Force $scratch
```

- `other-cert.pem` is never committed; only its key becomes `other-key.pem`. `Test-Path test/fixtures/tls/other-cert.pem` must be `False` afterwards.
- Never edit or re-save the three PEM files by hand or through an editor (line-ending or whitespace edits change the committed fixture); commit them exactly as OpenSSL wrote them (`BEGIN CERTIFICATE` for `cert.pem`, `BEGIN PRIVATE KEY` for both keys, PKCS#8 because of `-newkey ec` with `-nodes`).
- If OpenSSL prompts or writes an error, stop and report; do not hand-craft a certificate.

`test/fixtures/tls/README.md` (Markdown documentation, English) must state:

- Top line: these files are a **test fixture only** and must never be configured on the StarControl server or any other real server; the private keys are deliberately public (committed for the automated tests) and protect nothing.
- The files: `cert.pem` - self-signed X.509 v3, ECDSA P-256, `CN=StarControl Test`, `basicConstraints=critical,CA:TRUE`, `keyUsage=critical,digitalSignature,keyEncipherment,keyCertSign`, `extendedKeyUsage=serverAuth`, SAN `DNS:localhost, DNS:deck.test, IP:127.0.0.1, IP:::1`; `key.pem` - its unencrypted PKCS#8 private key; `other-key.pem` - the private key of a second, discarded self-signed pair, used only for the mismatched-pair test.
- The expiry: the `notBefore`/`notAfter` dates actually printed by the verification command below (`-days 36500`, about 100 years); record the real values, do not invent them.
- Users of the fixture: `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.test.ts` now; the HTTPS server integration tests and the Playwright HTTPS spec in later tasks use `cert.pem`/`key.pem`, with `deck.test` as the non-loopback host name.
- The generation commands from above, verbatim `-addext` list included, and the verification command `openssl x509 -in cert.pem -noout -subject -dates -ext basicConstraints,keyUsage,extendedKeyUsage,subjectAltName`.
- `.gitattributes` marks `test/fixtures/tls/*.pem -text` so the PEM bytes are committed unchanged.

### `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts` (new)

Placement: beside `NodeWebServer.ts` and `WebRequestAdmission.ts` in `Infrastructure/Deck/NodeWebServer/`, the layer allowed to touch the filesystem and `node:tls`; it imports only `node:fs`, `node:tls` and the **type** `TlsConfig` from `../../Config/ServerConfig.js`. Nothing imports it in this task; `ServerMain` (Task 08) is the only caller and `NodeWebServer` (Task 07) consumes the returned `TlsCredentials` type.

Exact contract:

```ts
import { readFileSync } from 'node:fs';
import { createSecureContext } from 'node:tls';
import type { TlsConfig } from '../../Config/ServerConfig.js';

export interface TlsCredentials {
  readonly cert: string;
  readonly key: string;
}

export default function loadTlsCredentials(config: TlsConfig): TlsCredentials;
```

(`verbatimModuleSyntax` is on: `TlsConfig` needs `import type`; the relative import carries the `.js` extension.)

Implementation shape - one synchronous pass, four steps, split into small functions (a suggested decomposition; names of internal helpers are free, the exported names and the strings are not):

```ts
interface CredentialKind {
  readonly name: string;
  readonly variable: string;
}

const CERTIFICATE_KIND: CredentialKind = { name: 'certificate', variable: 'STARCONTROL_TLS_CERT_FILE' };
const KEY_KIND: CredentialKind = { name: 'key', variable: 'STARCONTROL_TLS_KEY_FILE' };
```

1. Read the certificate file, then the key file, with `readFileSync(file, 'utf8')`. On a thrown read error, the message is `Cannot read TLS certificate file "<certFile>" (STARCONTROL_TLS_CERT_FILE): <reason>` for the certificate and `Cannot read TLS key file "<keyFile>" (STARCONTROL_TLS_KEY_FILE): <reason>` for the key, where `<reason>` is `error.code` when it is a non-empty string (`ENOENT`, `EACCES`, `EISDIR`, ...) and `error.message` otherwise. Suggested helper:

```ts
function readFailureReason(error: unknown): string {
  if (error instanceof Error) {
    const { code } = error as NodeJS.ErrnoException;
    return typeof code === 'string' && code !== '' ? code : error.message;
  }
  return String(error);
}
```

2. Reject an empty file: `TLS certificate file "<certFile>" (STARCONTROL_TLS_CERT_FILE) is empty` and `TLS key file "<keyFile>" (STARCONTROL_TLS_KEY_FILE) is empty`, decided on `text.trim() === ''` so an empty file and a whitespace/newline-only file both fail.
3. Validate the pair with `createSecureContext({ cert, key })` inside `try`/`catch`; on a throw, rethrow `TLS certificate "<certFile>" and key "<keyFile>" are not a valid matching pair: <reason>` where `<reason>` is the thrown error's `message` (not its `code`). Both configured paths appear in the message.
4. Return `{ cert, key }`: the PEM texts exactly as read by `readFileSync(file, 'utf8')` - do **not** trim or otherwise normalise them, and do not parse the certificate here (`X509Certificate` is `NodeWebServer`'s job in Task 07).

Deterministic order for wrong-on-both-sides inputs: the certificate is read and rejected-if-empty before the key is read (each file is handled by one read-and-empty-check routine). No valid input, missing file, empty file or bad pair can reach the wrong branch.

Rules and non-goals:

- The four messages above are the exact strings (`Cannot read TLS ...`, `TLS ... is empty`, `TLS certificate "..." and key "..." are not a valid matching pair: ...`), no trailing period; the paths are exactly `config.certFile` / `config.keyFile` as given (already resolved by `ServerConfig`).
- Validity dates, host names, trust chain, key size and key encryption are not judged: an expired certificate is accepted; an encrypted private key fails step 3 with the pair message (no passphrase is read). Nothing is logged (`no console.*`), no `process.exit`, no swallowed error.
- Synchronous, no caching and no module state: `ServerMain` calls it once at startup.
- No comments in the source file.
- Probed facts (Node 24.15.0 / OpenSSL 3.2.1, 2026-12-30) that shape the loader and must be reflected in the tests:
  - `tls.createSecureContext({ cert: '', key: '' })`, `{ cert: '', key }` and `{ cert, key: '' }` do **not** throw, and `https.createServer({ cert: '', key: '' })` does not even fail - hence the explicit step-2 check.
  - A mismatched pair throws `ERR_OSSL_X509_KEY_VALUES_MISMATCH` with message `error:05800074:x509 certificate routines::key values mismatch`.
  - A non-PEM certificate text throws `ERR_OSSL_PEM_NO_START_LINE` with message `error:0480006C:PEM routines::no start line`.
  - A valid certificate passed as the key throws `ERR_OSSL_UNSUPPORTED` with message `error:1E08010C:DECODER routines::unsupported`.
  - `readFileSync` on a missing file throws `ENOENT`; on a directory it throws `EISDIR` (both platforms).
  - These OpenSSL texts belong to the Node/OpenSSL build and may change with a Node upgrade, which is why the tests compute the expected `<reason>` from `tls.createSecureContext` instead of hard-coding it.

### `src/Infrastructure/Deck/NodeWebServer/TlsCredentials.test.ts` (new)

Beside the module; compiled by `tsconfig.json` (`include: ["src"]`) and picked up by `node --test "build/**/*.test.js"`. Imports: `assert` from `node:assert/strict`, `readFileSync` from `node:fs`, `mkdtemp, rm, writeFile` from `node:fs/promises`, `tmpdir` from `node:os`, `path`, `test`, `type TestContext` from `node:test`, `createSecureContext` from `node:tls`, and `loadTlsCredentials` from `./TlsCredentials.js`.

File-level constants and helpers (same patterns as `FileLayoutStorage.test.ts` and `ServerConfig.test.ts`):

```ts
const FIXTURE_DIRECTORY = path.resolve(process.cwd(), 'test/fixtures/tls');
const CERT_FILE = path.join(FIXTURE_DIRECTORY, 'cert.pem');
const KEY_FILE = path.join(FIXTURE_DIRECTORY, 'key.pem');
const OTHER_KEY_FILE = path.join(FIXTURE_DIRECTORY, 'other-key.pem');

async function createTempDirectory(t: TestContext): Promise<string> {
  const directory = await mkdtemp(path.join(tmpdir(), 'starcontrol-tls-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function fixtureText(file: string): string {
  return readFileSync(file, 'utf8');
}

function pairFailureReason(cert: string, key: string): string {
  try {
    createSecureContext({ cert, key });
  } catch (error) {
    return (error as Error).message;
  }
  return assert.fail('expected tls.createSecureContext to reject the inputs.');
}

function pairMessage(certFile: string, keyFile: string, cert: string, key: string): string {
  return `TLS certificate "${certFile}" and key "${keyFile}" are not a valid matching pair: ${pairFailureReason(cert, key)}`;
}
```

The fixture paths assume the test process runs with the repository root as `process.cwd()` (the existing `ServerConfig.test.ts` makes the same assumption). All generated edge cases use `createTempDirectory(t)` with `t.after` cleanup; the fixture files are only read, never written.

Nine tests, exact titles and expectations (all assert the **complete** message with `===`, not `includes`):

1. `returns the certificate and key text of a valid fixture pair` - `assert.deepEqual(loadTlsCredentials({ certFile: CERT_FILE, keyFile: KEY_FILE }), { cert: fixtureText(CERT_FILE), key: fixtureText(KEY_FILE) })`.
2. `names the configured certificate path when the certificate file is missing` - `const certFile = path.join(await createTempDirectory(t), 'missing-cert.pem')`; `{ certFile, keyFile: KEY_FILE }` throws with message exactly `` `Cannot read TLS certificate file "${certFile}" (STARCONTROL_TLS_CERT_FILE): ENOENT` ``.
3. `names the configured key path when the key file is missing` - `const keyFile = path.join(await createTempDirectory(t), 'missing-key.pem')`; `{ certFile: CERT_FILE, keyFile }` throws with message exactly `` `Cannot read TLS key file "${keyFile}" (STARCONTROL_TLS_KEY_FILE): ENOENT` ``.
4. `reports EISDIR when the certificate path is a directory` - `const directory = await createTempDirectory(t)`; `{ certFile: directory, keyFile: KEY_FILE }` throws with message exactly `` `Cannot read TLS certificate file "${directory}" (STARCONTROL_TLS_CERT_FILE): EISDIR` ``.
5. `rejects an empty or whitespace-only certificate file` - in a temp directory write `cert.pem` and loop over `['', '  \n\t ']`; each round `{ certFile, keyFile: KEY_FILE }` throws with message exactly `` `TLS certificate file "${certFile}" (STARCONTROL_TLS_CERT_FILE) is empty` `` (pass a third `message` argument naming the looped text, like the existing tests do).
6. `rejects an empty or whitespace-only key file` - mirror of 5 in a temp directory: loop `['', '  \n\t ']` written to `key.pem`, config `{ certFile: CERT_FILE, keyFile }`, message exactly `` `TLS key file "${keyFile}" (STARCONTROL_TLS_KEY_FILE) is empty` ``.
7. `rejects a malformed certificate text with the pair message` - write `'not a certificate\n'` to `cert.pem` in a temp directory; `{ certFile, keyFile: KEY_FILE }` throws with message exactly `pairMessage(certFile, KEY_FILE, 'not a certificate\n', fixtureText(KEY_FILE))`.
8. `rejects a certificate and a key from different pairs with the pair message` - `{ certFile: CERT_FILE, keyFile: OTHER_KEY_FILE }` throws with message exactly `pairMessage(CERT_FILE, OTHER_KEY_FILE, fixtureText(CERT_FILE), fixtureText(OTHER_KEY_FILE))`. (If `other-key.pem` were ever accidentally regenerated as the key of `cert.pem`, `pairFailureReason` fails the test with `expected tls.createSecureContext to reject the inputs` - the fixture stays genuinely mismatched.)
9. `rejects a certificate used as the key with the pair message` - `{ certFile: CERT_FILE, keyFile: CERT_FILE }` throws with message exactly `pairMessage(CERT_FILE, CERT_FILE, fixtureText(CERT_FILE), fixtureText(CERT_FILE))`.

Notes for the test file: tests 2-7 are asynchronous (`async (t) => ...`); one concept per test; no comments; no fixture writes; no hard-coded OpenSSL text (`key values mismatch` etc. must only come from `pairFailureReason`).

### `.gitattributes` (modify)

Append one line after the existing four, leaving them unchanged:

```
test/fixtures/tls/*.pem -text
```

## Constraints

- Only the nine owned paths listed under "Files to create / change" may be touched: the two `ServerConfig` files, the two `TlsCredentials` files, the three PEM files and `README.md` under `test/fixtures/tls/`, and `.gitattributes`. Do not modify this Task document's other sections, the Feature document, the story documents, other Task documents, `.agent/MEMORY.md`, or any source, test or configuration file outside that list (the Developer's own Progress/Implementation Notes update and the Feature document's Task 05 checkbox remain the usual workflow updates).
- No consumer is wired in this task: `src/CompositionRoot/ServerMain.ts`, `src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`, `WebRequestAdmission.ts`, `README.md`, `playwright.config.ts` and `test/functional/**` are Tasks 06-10. `config.tls` and `loadTlsCredentials` are unused in production after this task; that is intended, and `npm test` must stay green.
- `ServerConfig.ts` stays a pure env parser (no `node:fs`, no `node:tls`, no file checks) and every existing variable, default, error message and test stays exactly as it is. `TlsCredentials.ts` is the only module that reads the TLS files and calls `node:tls`.
- Contract strings are copied verbatim: `TlsCredentials` messages without a trailing period, the two `ServerConfig` messages with one; exact message equality in the tests.
- No comments in `ServerConfig.ts`, `TlsCredentials.ts` or the two test files (project rule); the fixture `README.md` is documentation and carries the explanation. No `console.*`, no `process.exit`, no silently swallowed error.
- No new dependency, no certificate or key generated at test time, the fixture committed as generated; `other-cert.pem` (the discarded second certificate) is never committed. No repository secret-scanner configuration exists at the time of writing (no `.pre-commit-config.yaml`, `.gitleaks.toml` or `.secretlintrc*` at the root); if a locally installed Git hook outside the repository rejects `test/fixtures/tls/key.pem`, do not add an allow-list or config file (not owned) - record it in Implementation Notes and report it to the Technical Architect.
- TypeScript strictness from `tsconfig.base.json` applies (`strict`, `verbatimModuleSyntax` -> `import type` for types, `noUncheckedIndexedAccess`, NodeNext -> `.js` extensions on relative imports). Build output: `build/Infrastructure/...`; `test/fixtures/` is not compiled by any tsconfig.

## Verification

Run from the repository root; record the outputs in Implementation Notes.

- `npm run typecheck` -> exit 0 (Core import gate plus the five tsconfigs; the new module is compiled by `tsconfig.json`, lives in `Infrastructure/` and imports no Core module).
- `npm test` -> `build:server`, `build:view`, then `node --test "build/**/*.test.js"`: all pass, 0 failed, 0 skipped. Expected total: 438 at HEAD (Task 04) + 6 in `ServerConfig.test.ts` + 9 in `TlsCredentials.test.ts` = 453, provided one `test()` per case above and no existing test is changed; record the printed `# tests` / `# pass` / `# fail` / `# skipped` figures.
- `npm run build` -> exit 0; `build/Infrastructure/Deck/NodeWebServer/TlsCredentials.js` and `build/Infrastructure/Deck/NodeWebServer/TlsCredentials.test.js` exist; the `dist/site` bundle sizes are unchanged versus HEAD (no `src/Application` or browser file was touched).
- Empty-string probe that justifies the explicit empty-file check (run once and record in Implementation Notes):

```powershell
node -e "const tls = require('node:tls'); const https = require('node:https'); tls.createSecureContext({ cert: '', key: '' }); const server = https.createServer({ cert: '', key: '' }); server.close(); console.log('no throw');"
```

Expected: prints `no throw`, exit code 0 (probed on Node 24.15.0 / OpenSSL 3.2.1, 2026-12-30: neither call fails, so step 2 of the loader is the only thing that rejects an empty file).

- Fixture certificate check:

```powershell
& 'C:\Program Files\Git\usr\bin\openssl.exe' x509 -in test/fixtures/tls/cert.pem -noout -subject -dates -ext basicConstraints,keyUsage,extendedKeyUsage,subjectAltName
```

Expected content (probed shape from the documented command): `subject=CN=StarControl Test`; `notAfter` about 100 years after `notBefore`; `X509v3 Basic Constraints: critical` / `CA:TRUE`; `X509v3 Key Usage: critical` / `Digital Signature, Key Encipherment, Certificate Sign`; `X509v3 Extended Key Usage:` / `TLS Web Server Authentication`; `X509v3 Subject Alternative Name:` / `DNS:localhost, DNS:deck.test, IP Address:127.0.0.1, IP Address:0:0:0:0:0:0:0:1`. The `notBefore`/`notAfter` values printed here are the ones the fixture README records.

- Key checks: `& 'C:\Program Files\Git\usr\bin\openssl.exe' pkey -in test/fixtures/tls/key.pem -noout -check` and the same for `other-key.pem` each print `Key is valid`; `Get-Content test/fixtures/tls/key.pem -TotalCount 1` prints `-----BEGIN PRIVATE KEY-----` (unencrypted PKCS#8) and `Get-Content test/fixtures/tls/cert.pem -TotalCount 1` prints `-----BEGIN CERTIFICATE-----`; `Test-Path test/fixtures/tls/other-cert.pem` is `False`.
- Host-name probe for the fixture (the later HTTPS admission relies on it):

```powershell
node -e "const fs = require('node:fs'); const { X509Certificate } = require('node:crypto'); const certificate = new X509Certificate(fs.readFileSync('test/fixtures/tls/cert.pem', 'utf8')); console.log(certificate.checkHost('deck.test', { subject: 'never' }), certificate.checkHost('other.test', { subject: 'never' }));"
```

Expected: `deck.test undefined` (probed).

- Owned-tree check: `git status --short` shows no changes beyond the nine owned paths, plus the workflow edits (this Task document's Progress/Implementation Notes and the Feature document's Task 05 checkbox). `test/fixtures/tls/other-cert.pem` must not exist and must not be staged.
- Mutation checks (apply each, run the named test file with `npm test` or the targeted `node --test` on the built file, then revert; the tree must be clean and `npm test` green again afterwards):
  - Drop the empty-file check in `TlsCredentials.ts` -> tests 5 and 6 fail (an empty or whitespace-only file reaches `createSecureContext`, which accepts it, so no error is thrown).
  - Use `error.message` instead of `error.code` in `readFailureReason` -> tests 2, 3 and 4 fail (received message starts `ENOENT: no such file or directory, open '...'` / `EISDIR: illegal operation on a directory, read` instead of the bare code).
  - Replace `text.trim() === ''` with `text === ''` -> the whitespace round of tests 5 and 6 fails.
  - Swap `CERTIFICATE_KIND` and `KEY_KIND` (or the certificate/key words in the messages) -> tests 2-6 fail on the exact message.
  - Return the trimmed text instead of the file text -> test 1 passes (PEM files have no surrounding whitespace); this mutation is not observable and is not expected to fail any test.
  - Remove the `createSecureContext` pair check -> tests 7, 8 and 9 fail with `Missing expected exception` (the loader returns credentials for a malformed or mismatched pair).
  - Add a trailing period to the pair message -> tests 7-9 fail on the exact message.
  - In `ServerConfig.ts`, drop the `keyFile === undefined` branch -> `rejects STARCONTROL_TLS_CERT_FILE without STARCONTROL_TLS_KEY_FILE` fails (no throw, or a config with an undefined key path); drop the `certFile === undefined` branch -> `rejects STARCONTROL_TLS_KEY_FILE without STARCONTROL_TLS_CERT_FILE` fails.
  - Return `undefined` unconditionally from `readTlsConfig` -> `resolves relative TLS file paths against the working directory` and `keeps absolute TLS file paths` fail (`undefined` vs the expected object).
  - Return the raw variable values without `path.resolve` -> `resolves relative TLS file paths against the working directory` fails (`Expected "<cwd>/test/fixtures/tls/cert.pem"`, `Received "test/fixtures/tls/cert.pem"`).
