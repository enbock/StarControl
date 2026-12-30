# Task 09 - README: HTTPS variables and phone-trust notes

Contract version: v1 of `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md`.

## Dependencies

None. Documentation-only task written against the frozen contract v1 of `HttpsServing.architecture.md`; it runs in parallel with Tasks 05, 06, 07 and 08 and needs none of them in the working tree. The two paths it names (`test/fixtures/tls/` from Task 05, `test/functional/pwa-https.spec.ts` from Task 10) are fixed by the architecture contract and may not exist yet when this task runs; write them as stated and do not create them.

## Size

S - one documentation file, four anchored edits and one new section; no code, test, configuration or dependency change.

## Progress

- [x] Done (2026-12-30)

## Goal

Document in `README.md` the optional HTTPS mode of the deck server for the operator: the two certificate variables with their defaults and failure behaviour, what the server does when they are set, how to get a certificate a phone trusts for the PC's address (a local CA installed on the phone, or a public certificate for a host name), the warning that a clicked-through self-signed certificate is not a secure context, the two test-only workarounds, the updated host-admission wording and the test-only certificate fixture note. Story AC 5 is the checklist. `README.md` only.

## Files to create / change

- `README.md` (modify) - the only implementation file of this task.

The Task 09 tick in `docs/StarControl/PwaInstall/PwaInstall.feature.md` is part of the Developer's workflow update as in Tasks 01-04, not an implementation change of this task and not part of the review diff.

## Implementation instructions

Baseline: `README.md` is 98 lines, LF line endings (no CRLF), one paragraph per line (the file does not hard-wrap prose), one blank line between blocks, `##` headings only, one markdown table (in `## Configuration`), seven `sh` code blocks, no emphasis markup, no external links. The line numbers below are from that baseline and shift as edits are applied; anchor every edit on the quoted existing text, not on the line number. The README has no anchor links: a pointer to a section names it in plain text.

After the edits the `##` heading order is: `## Requirements`, `## Install`, `## Build`, `## Start`, `## Configuration`, `## Game telemetry`, `## HTTPS on the phone (installing the app)`, `## Assets`, `## Test`. All other content stays byte-for-byte as it is.

### README writing rules for every edit

- Keep the file's voice: short factual sentences, neutral British English as in the file (`licence`, `colour`, `behaviour`), no exclamation marks, no promises.
- Inline code in backticks for variable names, values, paths, flags, commands and URLs, as the file already does. No emphasis markup (`**`, `*`, `_`): the file uses none.
- No external links (the file has none). Name tools (`mkcert`, `Tailscale`, `adb`) as plain text next to their commands.
- Table rows stay on one line: `| variable | default | meaning |`.
- Present tense describing what the product does. No status words (`new`, `now`, `currently`, `added`), no dates, no task numbers, no mention of this story, of the architecture document or of the change request.
- Keep LF line endings and no trailing whitespace. Do not reflow, reword or reorder any existing line that is not one of the anchors below.

### 1. `## Start` (current line 27)

Keep the two existing sentences (port 8420 and logged addresses, opening `http://<pc-ip>:8420/` with the firewall note) and append to the same paragraph: with `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` set the server serves the same host and port over HTTPS and logs `https://` addresses instead of `http://`, and the phone then needs a certificate it trusts, pointing at the new section by name (no anchor link).

Suggested replacement for the whole line:

```markdown
The server listens on port 8420 and logs the deck addresses. Open `http://<pc-ip>:8420/` in the browser of the phone, in landscape orientation, on the same network as the PC. Allow port 8420 when the Windows firewall asks for it. With `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` set (see Configuration), the server serves the same host and port over HTTPS and logs `https://` addresses instead of `http://`; the phone then needs a certificate it trusts, see the HTTPS on the phone section below.
```

### 2. `## Configuration` - table rows (append after current line 42) and TLS paragraph (end of the section, after current line 48)

**Table rows.** Insert two rows directly after the `STARCONTROL_LAYOUT_FILE` row, current line 42:

```markdown
| `STARCONTROL_LAYOUT_FILE` | `starcontrol-layout.json` | File in which the server saves the slot assignment, resolved against the working directory. |
```

Default column is `unset` in lower case, like the other unset rows; do not change any existing row.

- `STARCONTROL_TLS_CERT_FILE`: PEM certificate file for HTTPS - the certificate first, any chain certificates from the CA below it; resolved against the working directory; set together with the key to serve HTTPS.
- `STARCONTROL_TLS_KEY_FILE`: PEM private key file of that certificate, unencrypted (no passphrase is read); resolved against the working directory; set together with the certificate.

Suggested rows:

```markdown
| `STARCONTROL_TLS_CERT_FILE` | unset | PEM certificate file for HTTPS: the certificate first, any chain certificates from the CA below it; resolved against the working directory. Set together with `STARCONTROL_TLS_KEY_FILE` to serve HTTPS. |
| `STARCONTROL_TLS_KEY_FILE` | unset | PEM private key file of that certificate, unencrypted (no passphrase is read); resolved against the working directory. Set together with `STARCONTROL_TLS_CERT_FILE`. |
```

**TLS paragraph.** Add it as a new paragraph at the end of `## Configuration`, separated by one blank line, directly after the paragraph that currently ends the section (current line 48, the one that starts with "With `STARCONTROL_DEMO=1` and `STARCONTROL_LAYOUT=quantum-travel,,,,,,,,,,,,,,,,,,,,`" and ends with "while no saved layout file exists."). It must state: both variables are set together or not at all (both unset = plain HTTP as before and no certificate file is read); a blank value counts as unset; only one set stops the server at startup; a missing, unreadable, empty, non-PEM or non-matching certificate/key file stops the server before it listens with an error naming the file; the key must be unencrypted; both files are read once at startup, so replacing them needs a restart; whether the phone trusts the certificate is the browser's decision, not the server's. Do not quote the loader's exact error strings here.

Suggested paragraph:

```markdown
`STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` are set together or not at all. With both unset the server serves plain HTTP as before and reads no certificate file; a blank value counts as unset. With only one of the two set, the server stops at startup. A certificate or key file that is missing, unreadable, empty, not PEM or not a matching pair stops the server before it listens, with an error naming the file. The key must be unencrypted. The server reads both files once at startup, so replacing them needs a restart. Whether the phone trusts the certificate is the browser's decision, not the server's.
```

### 3. `## Game telemetry` - LAN-access paragraph (current line 58)

Current line 58:

```markdown
Open the deck through `http://<pc-ip>:8420/` or `http://localhost:8420/`. A request whose `Host` header is a hostname other than `localhost` is refused; only `localhost` and IP addresses are accepted, which protects the state stream and the action endpoint against DNS rebinding. Do not expose port 8420 beyond the LAN.
```

Keep the first sentence and the last sentence (`Do not expose port 8420 beyond the LAN.`). The middle sentence must become the split admission rule: over plain HTTP only `localhost` and IP addresses are accepted; over HTTPS host names covered by the configured certificate are accepted as well (the certificate names the host the server answers to); a host name the certificate does not cover is still refused. Keep the DNS-rebinding reason. This paragraph stays where it is, in `## Game telemetry`, immediately before the new section.

Suggested replacement for the whole line:

```markdown
Open the deck through `http://<pc-ip>:8420/` or `http://localhost:8420/`. A request whose `Host` header is a hostname is refused over plain HTTP: only `localhost` and IP addresses are accepted, which protects the state stream and the action endpoint against DNS rebinding. Over HTTPS the server also accepts host names covered by the configured certificate, the certificate being the declaration of the names the server answers to; a host name the certificate does not cover is still refused. Do not expose port 8420 beyond the LAN.
```

### 4. New section `## HTTPS on the phone (installing the app)` (between current line 58 and `## Assets` at current line 60)

Insert it after the edited LAN-access paragraph of section 3 and before `## Assets`, with one blank line before the heading and one blank line after its last paragraph. It must cover the five items below, in this order (items 2, 3 and 5 are `###` subsections):

1. **Why** (plain paragraph, no subheading): Chrome on Android installs the deck as an app and registers the service worker only on a secure origin; `http://<pc-ip>:8420/` is not one, so over the LAN the deck on the phone stays a browser page with no install entry; `http://localhost:8420/` is a secure origin because Chrome treats loopback as trustworthy, which is why the install works when the deck is opened in a browser on the PC itself (the Windows case the story refers to).
2. **`### Serving the deck over HTTPS`**: set both variables to a certificate and key the phone trusts (point to Configuration); start the server as usual; open `https://<pc-ip>:8420/` or, with a certificate for a host name, `https://<host-name>:8420/`; the server logs the `https://` addresses it serves; the page, manifest, service worker, `/state` stream, `/action` and `/layout` are the same as over HTTP. A second paragraph: HTTP and HTTPS do not run at the same time (without the two variables the server is the plain HTTP server as before); the port stays `STARCONTROL_PORT`, 8420 by default, nothing defaults to 80 or 443; ports below 1024 such as 443 can need extra operating-system privileges on Linux and macOS, 8420 needs none.
3. **`### Certificates the phone trusts`**: lead sentence that the phone must trust the certificate without a warning, then two bullet items.
   - *Local CA:* local CA installed as a trusted certificate on the phone, with the concrete mkcert steps: `mkcert -install` once on the PC, then `mkcert 192.168.x.y` with the PC's LAN address (writes a certificate and key for that address; the local CA signs them); install the CA root on the phone - copy `rootCA.pem` from the directory `mkcert -CAROOT` prints, then on the phone under Settings → Security → Encryption & credentials → Install a certificate → CA certificate pick it (the path differs by Android version and phone maker); point `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` at the certificate and key files mkcert wrote; keep the CA's private root key off shared machines (it signs certificates the phone trusts). State that with a local-CA certificate at a private LAN address Chrome treats the deck as a secure origin and registers the service worker, and that Android may install it as a fullscreen web-app shortcut rather than a WebAPK app because the WebAPK service cannot reach a private LAN address.
   - *Public certificate:* a real certificate from a public CA for a host name that resolves to the PC - either a name with an A record at the PC's LAN address and a Let's Encrypt certificate obtained with the DNS-01 challenge (no port 80 needed), or the PC's tailnet name with a Tailscale HTTPS certificate from `tailscale cert`, with the phone on the tailnet. Over HTTPS the server accepts host names covered by the configured certificate, so `https://<host-name>:8420/` needs no extra setting. A name the WebAPK service can reach lets Android install the full WebAPK app.
4. **Self-signed warning** (plain paragraph, after the list, before the test-only subsection): a self-signed certificate that the browser only accepts after clicking through the warning is not a secure origin - Chrome registers no service worker and offers no install entry; the certificate must be trusted by the phone without a warning.
5. **`### Test-only workarounds (not for normal use)`**: two bullet items. Chrome's insecure-origin flag: open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<pc-ip>:8420`, relaunch Chrome; unsuitable as a permanent setup. `localhost` port forwarding: connect the phone by USB and forward port 8420 to the PC, with Chrome's port forwarding in `chrome://inspect` or with `adb forward tcp:8420 tcp:8420`, then open `http://localhost:8420/` on the phone, which Chrome treats as secure.

Suggested section (copy-ready; keep the wording, or change it only where a fact check in Verification requires it):

```markdown
## HTTPS on the phone (installing the app)

Chrome on Android installs the deck as an app and registers the service worker only on a secure origin. `http://<pc-ip>:8420/` is not one, so over the LAN the deck stays a browser page on the phone with no install entry. `http://localhost:8420/` is a secure origin because Chrome treats loopback as trustworthy, which is why the install works when the deck is opened in a browser on the PC itself.

### Serving the deck over HTTPS

Set `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` to a certificate and key the phone trusts (see Configuration), start the server as usual and open `https://<pc-ip>:8420/` or, with a certificate for a host name, `https://<host-name>:8420/`. The server logs the `https://` addresses it serves. The page, manifest, service worker, `/state` stream, `/action` and `/layout` are the same as over HTTP.

HTTP and HTTPS do not run at the same time: without the two variables the server is the plain HTTP server as before. The port stays `STARCONTROL_PORT`, 8420 by default; nothing defaults to 80 or 443. Ports below 1024, such as 443, can need extra operating-system privileges on Linux and macOS; 8420 needs none.

### Certificates the phone trusts

The phone has to trust the certificate without a warning. Two routes:

- A local CA installed as a trusted certificate on the phone. With mkcert on the PC, run `mkcert -install` once, then `mkcert 192.168.x.y` with the PC's LAN address; mkcert writes a certificate and key for that address, signed by a local CA it creates. Install that CA on the phone: copy `rootCA.pem` from the directory `mkcert -CAROOT` prints, then on the phone under Settings → Security → Encryption & credentials → Install a certificate → CA certificate pick it (the path differs by Android version and phone maker). Point `STARCONTROL_TLS_CERT_FILE` and `STARCONTROL_TLS_KEY_FILE` at the certificate and key files mkcert wrote. Keep the CA's private root key off shared machines: it signs certificates the phone trusts. With such a certificate at a private LAN address Chrome treats the deck as a secure origin and registers the service worker, and Android may install it as a fullscreen web-app shortcut rather than a WebAPK app, because the WebAPK service cannot reach a private LAN address.
- A real certificate from a public CA for a host name that resolves to the PC. Either a name with an A record at the PC's LAN address and a Let's Encrypt certificate obtained with the DNS-01 challenge (no port 80 needed), or the PC's tailnet name with a Tailscale HTTPS certificate from `tailscale cert`, with the phone on the tailnet. Over HTTPS the server accepts host names covered by the configured certificate, so `https://<host-name>:8420/` needs no extra setting. A name the WebAPK service can reach lets Android install the full WebAPK app.

A self-signed certificate that the browser only accepts after clicking through the warning is not a secure origin: Chrome registers no service worker and offers no install entry. The certificate must be trusted by the phone without a warning.

### Test-only workarounds (not for normal use)

- Chrome's insecure-origin flag: open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `http://<pc-ip>:8420` and relaunch Chrome. It is unsuitable as a permanent setup.
- `localhost` port forwarding: connect the phone by USB and forward port 8420 to the PC, with Chrome's port forwarding in `chrome://inspect` or with `adb forward tcp:8420 tcp:8420`. Then open `http://localhost:8420/` on the phone; Chrome treats `localhost` as secure.
```

### 5. `## Test` (after the `npm run test:functional` code block, current lines 90-92)

Keep the sentence "The functional test script builds the deck site and starts its ten test servers on ports 8429 to 8438 by itself:" and its code block unchanged (it stays true). Add one paragraph directly after that code block, before `Type-check all sources and test files:`: the HTTPS functional spec `test/functional/pwa-https.spec.ts` starts its own HTTPS server on a free port with the test-only certificate under `test/fixtures/tls/`; that certificate and key are test fixtures and must never be configured on the real server; the unit and integration tests of `npm test` need no certificate from the operator. Name the directory `test/fixtures/tls/` only - do not name or describe individual fixture files.

Suggested paragraph:

```markdown
The HTTPS functional tests (`test/functional/pwa-https.spec.ts`) start their own HTTPS server on a free port with the test-only certificate under `test/fixtures/tls/`; that certificate and key are fixtures for the tests only and must never be configured on the real server. The unit and integration tests of `npm test` need no certificate from you.
```

## Constraints

- Only `README.md` is modified. No source, test, configuration, lockfile, dependency, other Task document, story or architecture document is touched; do not edit `PwaInstall.feature.md` beyond the workflow status tick.
- Keep every existing README section, heading, table row and sentence that is still true; only the anchored edits above and the one new section. Do not fix unrelated wording (for example the 15-slot migration sentence at current line 46 stays; it describes migrating an old file, not the current slot count).
- Do not invent features in the README: no certificate generation or local CA by the server, no certificate store management, no HTTP-to-HTTPS redirect, no plain HTTP listener beside HTTPS, no `Strict-Transport-Security`, no authentication, no default port 80 or 443, no passphrase variable, no host-name allow-list variable, no HSTS or header changes. The README must not promise anything the contract does not do.
- Do not reference paths, flags, commands or variables that do not exist. Variable names are exactly `STARCONTROL_TLS_CERT_FILE`, `STARCONTROL_TLS_KEY_FILE` and `STARCONTROL_PORT`; the test paths are exactly `test/fixtures/tls/` and `test/functional/pwa-https.spec.ts`; the flag id is exactly `chrome://flags/#unsafely-treat-insecure-origin-as-secure`.
- The loader's exact error messages are not quoted in the README: say that the error names the file.
- No status words, no dates, no task or architecture references, no external URLs, no emphasis markup (see the writing rules). Keep the README's British/neutral English and its single-line paragraphs.
- If any of the two contract-fixed paths or the variable names turn out to differ once Tasks 05, 06, 07, 08 or 10 have landed in the working tree, do not adapt the README to them: stop and report the mismatch to the Technical Architect as a contract gap.

## Verification

No automated test covers the README. The Developer verifies by reading the diff and checking the contract sources.

- `git diff -- README.md` and `git diff --stat -- README.md`: exactly one file changed; the diff shows the four anchored edits and the inserted section and no other changed line. `git diff --check -- README.md` prints nothing (no whitespace errors). The file still has 98+ lines with LF only (no CRLF).
- Structure check on the edited file: the `##` heading order is `Requirements`, `Install`, `Build`, `Start`, `Configuration`, `Game telemetry`, `HTTPS on the phone (installing the app)`, `Assets`, `Test`; the new section carries exactly the three `###` headings `Serving the deck over HTTPS`, `Certificates the phone trusts`, `Test-only workarounds (not for normal use)`; the `## Configuration` table has 12 data rows (10 existing + 2 new), every row has the three-column shape `| a | b | c |`, and the separator row is unchanged; the number of `sh` code fence lines is unchanged (14, seven blocks); no new code block is added to the README.
- AC 5 checklist, item by item against `Stories/HttpsServing/HttpsServing.story.md`:
  - the certificate variables are documented in `## Configuration` (`STARCONTROL_TLS_CERT_FILE`, `STARCONTROL_TLS_KEY_FILE`, default `unset`, both together, plain HTTP when unset, unencrypted key, replaced files need a restart, a bad file stops the server with an error naming the file);
  - both certificate routes are documented in the HTTPS section: a local CA installed as a trusted certificate on the phone (mkcert steps, `rootCA.pem` from `mkcert -CAROOT`, the Android install path) and a real certificate for a host name that resolves to the PC (Let's Encrypt DNS-01, Tailscale `tailscale cert`);
  - the clicked-through self-signed certificate warning is present and says it is not a secure context (no service worker, no install entry);
  - the test-only Chrome flag is present as `chrome://flags/#unsafely-treat-insecure-origin-as-secure` with `http://<pc-ip>:8420` and marked unsuitable as a permanent setup;
  - the test-only `localhost` port forwarding is present (`chrome://inspect` port forwarding or `adb forward tcp:8420 tcp:8420`, then `http://localhost:8420/`);
  - the LAN-access paragraph says plain HTTP accepts only `localhost` and IP addresses, HTTPS also accepts host names covered by the configured certificate (a host name the certificate does not cover is still refused), keeps the DNS-rebinding reason and keeps `Do not expose port 8420 beyond the LAN.`;
  - the `## Test` paragraph names the HTTPS spec's own server on a free port with the test-only certificate under `test/fixtures/tls/`, says never to configure the real server with it, and says `npm test` needs no certificate;
  - the remaining AC 5 / Gemini-review notes are present: why (secure context; loopback on the PC), the `https://` URLs and logged addresses, the same page/manifest/service worker/endpoints, HTTP and HTTPS not at the same time, port `STARCONTROL_PORT` 8420 with no 80/443 default, privileged ports below 1024 on Linux/macOS, the private CA root key kept off shared machines, the WebAPK reachability note for a local-CA certificate at a LAN address and for a publicly reachable name.
- Contract cross-check against `HttpsServing.architecture.md`:
  - Variable names: compare the README table and prose to the "Configuration contract (env variables)" section (`STARCONTROL_TLS_CERT_FILE`, `STARCONTROL_TLS_KEY_FILE`, default unset, resolved against the working directory, both-or-neither, blank counts as unset, unencrypted key, no passphrase). When Task 05 is in the working tree, confirm the same names with `git grep -n "STARCONTROL_TLS" -- src/Infrastructure/Config/ServerConfig.ts src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts`; when it is not yet there, record that the check was made against the contract.
  - `STARCONTROL_PORT` default 8420: check the README row and `src/Infrastructure/Config/ServerConfig.ts` (`DEFAULT_PORT = 8420`).
  - Logged addresses: the README only claims `https://` addresses are logged, in the format fixed by "Startup wiring" (`StarControl deck: https://localhost:<port>/`, `StarControl deck: https://<lan-ip>:<port>/`). Today `src/CompositionRoot/ServerMain.ts` logs the `http://` form; when Task 08 is in the working tree, confirm with `git grep -n "StarControl deck:" -- src/CompositionRoot/ServerMain.ts`. The README must not spell out a log line the code does not print.
  - Admission wording: the claim "host names covered by the configured certificate are accepted over HTTPS" matches "Request admission over HTTPS" (`checkHost` on the certificate's SAN names in HTTPS mode; `localhost` and IP literals admitted as before; non-covered host names refused). When Tasks 06 and 07 are in the working tree, confirm against `git grep -n -e checkHost -e scheme -- src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts src/Infrastructure/Deck/NodeWebServer/NodeWebServer.ts`.
  - Negative check: search the added text for `redirect`, `generate`, `passphrase`, `Strict-Transport-Security`, `80`, `443` and `HSTS`; every hit must be in the sense the contract allows (`mkcert -install` makes a local CA on the PC by the operator; ports 80/443 only as "no default" and the privileged-port note; no passphrase variable, the key is unencrypted).
- `npm run typecheck` once: exit 0 (nothing depends on README text).
- `npm test` once: all tests pass, 0 failed, 0 skipped; record the counts. Then `git status --short` shows no new untracked file and no source, test or configuration change from this task; the working tree already carried unrelated changes (for example the `PwaInstall.feature.md` status edits, the PWA architecture documents, the untracked `HttpsServing.architecture.md`, and files of tasks running in parallel) - leave those untouched. `build/` output from the test run is git-ignored.
- Read the rendered diff once in a markdown preview (or equivalent): the new section's headings and bullet lists render, the configuration table still renders as a table, and the `## Start` pointer names the section whose heading is `## HTTPS on the phone (installing the app)`.
- Report the outcome of every check above.

## Implementation Notes

Implemented 2026-12-30 on top of `7cccffd` (docs: PwaInstall Tasks 05-10 design), not committed. No design change, no escalation, no deviation from the copy-ready text: `README.md` only, the five anchored edits exactly as specified in the Task document (Start sentence, two TLS table rows, HTTPS paragraph after the Configuration section, LAN-access paragraph, the new `## HTTPS on the phone (installing the app)` section with its three `###` subsections, and the `## Test` paragraph).

Verification evidence:

- `git diff --stat -- README.md`: `README.md | 34 ++++++++++++++++++++++++++++++++--`, `1 file changed, 32 insertions(+), 2 deletions(-)`; the two deleted lines are the replaced `## Start` line and the replaced LAN-access line; nothing else in the file changed. `README.md` 98 -> 128 lines, 11033 bytes, LF only (0 CRLF pairs), no trailing whitespace (`git diff --check -- README.md` prints nothing, exit 0).
- Structure: `##` headings in order `Requirements`, `Install`, `Build`, `Start`, `Configuration`, `Game telemetry`, `HTTPS on the phone (installing the app)`, `Assets`, `Test`; the new section carries exactly the three `###` headings `Serving the deck over HTTPS`, `Certificates the phone trusts`, `Test-only workarounds (not for normal use)`; `## Configuration` table has 12 data rows, every row has the five-pipe shape `| a | b | c |`, separator row unchanged; 7 `sh` code blocks / 14 fence lines (unchanged), no new code block; no emphasis markup; no external links.
- AC 5 checklist: all eight verification bullets pass on the edited text (variables in `## Configuration` with `unset`, both-or-neither, plain HTTP when unset, unencrypted key, restart after replacing, bad file stops the server with an error naming the file; mkcert local CA route with `rootCA.pem` from `mkcert -CAROOT` and the Android install path; Let's Encrypt DNS-01 and `tailscale cert` route; clicked-through self-signed warning; `chrome://flags/#unsafely-treat-insecure-origin-as-secure` with `http://<pc-ip>:8420` and "unsuitable as a permanent setup"; `localhost` port forwarding via `chrome://inspect` or `adb forward tcp:8420 tcp:8420`; split admission paragraph with DNS-rebinding reason and the `Do not expose port 8420 beyond the LAN.` sentence; `## Test` paragraph naming `test/functional/pwa-https.spec.ts`, `test/fixtures/tls/` and "need no certificate from you"; why/secure context, `https://` URLs and logged addresses, same page/manifest/worker/endpoints, HTTP and HTTPS not at the same time, port `STARCONTROL_PORT` 8420 with no 80/443 default, privileged ports below 1024 on Linux and macOS, private CA root key kept off shared machines, WebAPK reachability notes).
- Contract cross-check against `HttpsServing.architecture.md` (v1): variable names exactly `STARCONTROL_TLS_CERT_FILE`, `STARCONTROL_TLS_KEY_FILE`, `STARCONTROL_PORT`; test paths exactly `test/fixtures/tls/` (directory only, no fixture file named) and `test/functional/pwa-https.spec.ts`; flag id exactly `chrome://flags/#unsafely-treat-insecure-origin-as-secure`; the loader's error strings are not quoted.
- Code cross-check while running: Task 05 landed in the working tree in parallel, so the names were confirmed in code - `git grep -n "STARCONTROL_TLS" -- src/Infrastructure/Config/ServerConfig.ts src/Infrastructure/Deck/NodeWebServer/TlsCredentials.ts` shows both names (ServerConfig `readTlsConfig` trims blank via `readValue`, both-or-neither messages, `path.resolve(process.cwd(), ...)`; `TlsCredentials.ts` reads with `readFileSync`, empty check, `createSecureContext({ cert, key })` pair check, read/empty/pair messages name the file(s)); `src/Infrastructure/Config/ServerConfig.ts` `DEFAULT_PORT = 8420`; `test/fixtures/tls/` exists (cert.pem, key.pem, other-key.pem); `test/functional/pwa-https.spec.ts` does not exist yet (Task 10) and was written as stated. Task 06 landed in the working tree during verification and was confirmed in code: `git grep -n -e checkHost -e scheme -- src/Infrastructure/Deck/NodeWebServer/WebRequestAdmission.ts` shows `WebRequestAdmissionOptions { scheme, checkHost? }`, the default `{ scheme: HTTP_SCHEME }`, and `checkHost` consulted only when `scheme !== HTTPS_SCHEME` for a non-local host name - the README wording ("over plain HTTP ... only `localhost` and IP addresses", "over HTTPS ... also accepts host names covered by the configured certificate ... a host name the certificate does not cover is still refused") matches. Tasks 07 and 08 were not yet in the working tree at verification time: `NodeWebServer.ts` has no `checkHost`/`scheme` wiring yet and `ServerMain.ts` still logs `StarControl deck: http://localhost:<port>/` / `http://<lan-ip>:<port>/`, so the `https://` startup-log claim was checked against the contract section "Startup wiring" only (`StarControl deck: https://localhost:<port>/`, `StarControl deck: https://<lan-ip>:<port>/`) - the README does not spell out a log line beyond "logs `https://` addresses".
- Negative check on the added text: no `redirect`, no `Strict-Transport-Security`, no `HSTS`, no `generate`; `passphrase` only in the key row as "unencrypted (no passphrase is read)"; `80`/`443` only as "nothing defaults to 80 or 443", "Ports below 1024, such as 443, can need extra operating-system privileges on Linux and macOS; 8420 needs none" and the Let's Encrypt DNS-01 "(no port 80 needed)". No status words, dates, task numbers, story/architecture references or external URLs.
- Gates: `npm run typecheck` exit 0; `npm test` 457/457 pass, 0 failed, 0 skipped (the count includes the parallel tasks' tests and DeckLook Task 12's tests in the working tree). Rendered check by reading the edited file: heading levels and bullet lists are regular Markdown, the table rows are single-line three-column rows, and the `## Start` sentence points at the section titled `HTTPS on the phone (installing the app)`.
- Tree: `git status --short` shows `M README.md` from this task only; the other modified/untracked entries (DeckLook Task 12 files, `PwaInstall.feature.md` workflow edits and Tasks 05/06 files from the parallel developers) are not touched by this task. `build/` is git-ignored.

## Review

- Verdict: approved
- Commit: released
- Scope reviewed: `README.md` (diff against `HEAD` `08be542`), `docs/StarControl/PwaInstall/Tasks/09-HttpsReadme.task.md` (the `## Progress` tick and `## Implementation Notes` only - the reviewer's own edits are excluded), the Task 09 tick in `docs/StarControl/PwaInstall/PwaInstall.feature.md`, the Task 09 line in `.agent/MEMORY.md`. Sibling Tasks 05/06 files in the tree were read only to cross-check the README's factual claims (`ServerConfig.ts`, `TlsCredentials.ts`, `WebRequestAdmission.ts`), not reviewed.
- Verification:
  - `git diff -- README.md`: 5 hunks, `32 insertions(+), 2 deletions(-)`; the two deletions are the replaced `## Start` sentence line and the replaced LAN-access line; the additions are the Start sentence, the two TLS table rows, the Configuration TLS paragraph, the new `## HTTPS on the phone (installing the app)` section (3 `###` subsections) and the `## Test` paragraph. No other README line changed.
  - `git diff --check -- README.md`: no output, exit 0. Byte check of `README.md`: 11033 bytes, 128 LF, 0 CRLF, no trailing whitespace.
  - Structure: `##` headings in order `Requirements`, `Install`, `Build`, `Start`, `Configuration`, `Game telemetry`, `HTTPS on the phone (installing the app)`, `Assets`, `Test`; `###` headings exactly `Serving the deck over HTTPS`, `Certificates the phone trusts`, `Test-only workarounds (not for normal use)`; Configuration table 14 lines (header + separator + 12 data rows), every line 3 columns; 14 code-fence lines (7 blocks, unchanged); no `**` emphasis, no external URLs, no status words (`new`/`now`/`currently`/`added`), no dates/task/story references in the added lines; no American spelling in the added lines.
  - Copy-ready text check (script): every line of the task's suggested markdown blocks appears verbatim in `README.md` except the old LAN-access paragraph (intentionally replaced by suggestion 3); the added text matches the task's suggestions byte-for-byte.
  - Stale-wording check: `git show HEAD:README.md` contains no `https`/`tls`/`certificate`/`secure` text, so no earlier README statement became stale; the whole edited file was read and no "no HTTPS"/HTTP-only claim remains.
  - Negative check on added lines: no `redirect`, `Strict-Transport-Security`, `HSTS`, `generate`; `passphrase` only as "unencrypted (no passphrase is read)"; `80`/`443` only as "nothing defaults to 80 or 443", the privileged-port note and "(no port 80 needed)".
  - Contract/code cross-check: `ServerConfig.ts` has `STARCONTROL_TLS_CERT_FILE`/`STARCONTROL_TLS_KEY_FILE`, `readValue` trims (blank = unset), both-or-neither throws, `path.resolve(process.cwd(), ...)`, `DEFAULT_PORT = 8420`; `TlsCredentials.ts` reads via `readFileSync`, checks `trim()` emptiness, validates with `createSecureContext`, every message names the file(s); `WebRequestAdmission.ts` has `WebRequestAdmissionOptions { scheme, checkHost? }` and `isAdmittedHostname` consults `checkHost` only when `scheme === 'https'` for a non-local host - the LAN-admission wording matches. `test/fixtures/tls/` exists (cert.pem, key.pem, other-key.pem, README.md); `test/functional/pwa-https.spec.ts` does not exist yet (Task 10). `ServerMain.ts` still logs `StarControl deck: http://...` (Task 08 not in tree); `NodeWebServer.ts` has no `tls`/`scheme`/`checkHost` wiring (Task 07 not in tree).
  - `npm run typecheck`: exit 0.
  - `npm test`: 476 tests, 476 pass, 0 fail, 0 skipped (exit 0). The count is above the 457 recorded in the Implementation Notes because the sibling Task 06 tests landed after that run; not a defect.
  - `git status --short` after the runs: README.md plus the sibling Task 05/06 files and the Task 09 doc; `build/` and `starcontrol-layout.json` are git-ignored; nothing new from this task.

### Architecture
- Docs-only task; no source, test, configuration or dependency change and no architecture surface. The README text was checked against `HttpsServing.architecture.md` v1 ("Configuration contract", "Request admission over HTTPS", "Startup wiring", "README (Task 09)") and the existing Task 05/06 code: variable names, defaults (`unset`), working-directory resolution, both-or-neither, blank-counts-as-unset, unencrypted key, restart after replacing, error naming the file, no HTTP+HTTPS together, no redirect, no 80/443 default, port stays `STARCONTROL_PORT` 8420, HTTPS admission of certificate-covered host names alongside `localhost`/IP literals with DNS-rebinding reason kept. Compliant; no deviations found.

### Findings
| # | Severity | Area | Location | Issue | Recommendation |
|---|----------|------|----------|-------|----------------|
| 1 | Nit | Docs accuracy | `README.md:79` | "A name the WebAPK service can reach lets Android install the full WebAPK app." directly follows the Tailscale tailnet alternative. A tailnet-only name (100.x address) is not reachable by Google's WebAPK minting service, so a reader could over-read the Tailscale route as giving the full WebAPK app. The sentence itself is conditional and true, and mirrors `HttpsServing.architecture.md` line 165 ("a publicly reachable certificate such as Tailscale or a DNS-01 name lets the WebAPK path work"), which is the looser wording. | Optional wording: "A name the WebAPK service can reach from the internet (not a LAN or tailnet-only address) lets Android install the full WebAPK app." If adopted, align the architecture sentence in a docs pass; not blocking. |
| 2 | Nit | Task doc notes | `09-HttpsReadme.task.md` Implementation Notes | The notes say "the five anchored edits"; the task's Size line says "four anchored edits and one new section" (the numberings list the new section as instruction 4 of 5). | No action needed beyond wording; the actual diff is exactly the four anchored edits plus the new section. |
| 3 | Nit | Verification record | `09-HttpsReadme.task.md` Implementation Notes | `npm test` is recorded as 457/457; today's independent run gives 476/476 because the parallel Task 06 tests landed after the developer's gate run. | None; the count legitimately moved with the sibling task. |

### Risks
- Tasks 07 (`NodeWebServer` HTTPS wiring), 08 (`ServerMain` `https://` startup lines) and 10 (`test/functional/pwa-https.spec.ts`) are not in the tree. Two README claims cannot be verified against code yet: "logs `https://` addresses instead of `http://`" and "Over HTTPS the server also accepts host names covered by the configured certificate" (the Task 06 admission function already supports it; the `NodeWebServer` call site must feed `{ scheme: 'https', checkHost }` from `new X509Certificate`). Both match contract v1; likelihood of drift low, impact medium (README would describe behaviour the server does not have). Reduced by the follow-up line already recorded in `.agent/MEMORY.md` - confirm both in the Task 08 review once Tasks 07/08 land.
- The Test paragraph names `test/functional/pwa-https.spec.ts` and `test/fixtures/tls/`, which Task 10 must create (`test/fixtures/tls/` already exists from Task 05). Low likelihood of drift; the paths are fixed by the contract.

### Recommended actions
- Release Task 09 for commit together with the sibling changes as the Project Owner sees fit (README hunk and Task 09 doc are independent of the Task 05/06 hunks).
- Keep the already-recorded follow-up: in the Task 08 review, confirm the `https://` startup lines and the `NodeWebServer` `checkHost` feed match the README wording; in the Task 10 review, confirm the spec path and the fixture directory are as named.
- Optional (Nit 1): tighten the WebAPK reachability sentence; no other change requested.

### Open questions
- None blocking the verdict. Unverifiable until Tasks 07/08/10 land: the `https://` startup log lines in `ServerMain.ts`, the `NodeWebServer` admission wiring, and the existence/behaviour of `test/functional/pwa-https.spec.ts`.
