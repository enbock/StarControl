# Task 09 - README: HTTPS variables and phone-trust notes

Contract version: v1 of `docs/StarControl/PwaInstall/Stories/HttpsServing/HttpsServing.architecture.md`.

## Dependencies

None. Documentation-only task written against the frozen contract v1 of `HttpsServing.architecture.md`; it runs in parallel with Tasks 05, 06, 07 and 08 and needs none of them in the working tree. The two paths it names (`test/fixtures/tls/` from Task 05, `test/functional/pwa-https.spec.ts` from Task 10) are fixed by the architecture contract and may not exist yet when this task runs; write them as stated and do not create them.

## Size

S - one documentation file, four anchored edits and one new section; no code, test, configuration or dependency change.

## Progress

- [ ] Not started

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
