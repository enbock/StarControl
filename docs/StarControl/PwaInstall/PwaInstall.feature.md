# PwaInstall

## Overview
PwaInstall makes the StarControl deck page installable on the phone. The server publishes a web app manifest with an own app icon and the install metadata, and the page registers a minimal service worker, so that the browser's install entry can add StarControl as a fullscreen landscape app. The deck's runtime behaviour stays unchanged. Plain HTTP stays the default; the server can optionally serve HTTPS when a certificate and key are configured (change request 2026-12-30, so that Android Chrome can install the app over the LAN).

## Stories
- [Web app manifest, app icon and install metadata](./Stories/WebAppManifest/WebAppManifest.story.md)
- [Minimal service worker and registration](./Stories/ServiceWorker/ServiceWorker.story.md)
- [Optional HTTPS serving with a configured certificate](./Stories/HttpsServing/HttpsServing.story.md)

## Out of Scope
- No automatic install prompt or custom install flow (Chrome on Android only promotes an installable page in a secure context; on plain HTTP over the LAN the page stays uninstallable, and with HTTPS the browser's own menu entry is the way to install).
- No certificate generation or local CA on the server, and no certificate store management: the operator supplies the certificate and key paths.
- No HTTP and HTTPS at the same time, no port 80/443 defaults or redirects from HTTP to HTTPS.
- No offline caching, no app-shell cache and no offline page; the deck stays dependent on the server.
- No push notifications, background sync, periodic sync or share target.
- No in-app install button or custom install flow.
- No iOS-specific meta tags or splash screens.
- No update UI for the service worker.

## Task Breakdown

PwaInstall has its own Tasks folder and numbering (`Tasks/<NN>-<Slug>.task.md`); MobileDeck's 01-56 and DeckLook's 01-07 stay untouched.

- [x] [Task 01 — App icon assets](./Tasks/01-AppIconAssets.task.md) — depends on: none — size: S
- [x] [Task 02 — Web app manifest, MIME type and page head](./Tasks/02-ManifestAndPageHead.task.md) — depends on: Task 01 — size: S
- [x] [Task 03 — Minimal service worker and registration](./Tasks/03-ServiceWorkerAndRegistration.task.md) — depends on: Task 02 — size: M
- [x] [Task 04 — PwaInstall acceptance tests](./Tasks/04-PwaAcceptanceTests.task.md) — depends on: Task 03 — size: M
- [ ] [Task 05 — TLS config and credential loading](./Tasks/05-TlsConfigAndCredentials.task.md) — depends on: none — size: M
- [ ] [Task 06 — Scheme-aware request admission](./Tasks/06-SchemeAwareAdmission.task.md) — depends on: none — size: S
- [ ] [Task 07 — HTTPS in NodeWebServer](./Tasks/07-HttpsNodeWebServer.task.md) — depends on: Task 05, Task 06 — size: M
- [ ] [Task 08 — HTTPS wiring and startup in ServerMain](./Tasks/08-HttpsServerMain.task.md) — depends on: Task 07 — size: S
- [ ] [Task 09 — README: HTTPS variables and phone-trust notes](./Tasks/09-HttpsReadme.task.md) — depends on: none — size: S
- [ ] [Task 10 — Playwright HTTPS acceptance spec](./Tasks/10-HttpsAcceptanceSpec.task.md) — depends on: Task 08 (and Task 05's certificate fixture) — size: M

## Suggested Implementation Order

1. Task 01 first: the SVG masters, the generator script and the three committed PNGs with `AppIcons/LICENSE.md`; no page or manifest change yet, so the existing suite stays green.
2. Task 02: the manifest file, the `.webmanifest` MIME mapping and the page-head link/meta; removes the manifest-link assertion of Story 1 AC 1 and adds `pwa-manifest.spec.ts`.
3. Task 03: `sw.js`, the guarded registration in `BrowserMain`, the `awaitServiceWorkerActive` wait in `openDeckAt`; removes the service-worker controller assertion of Story 1 AC 1 and adds `pwa-service-worker.spec.ts`.
4. Task 04 last: the AC-named acceptance spec over both stories at both viewports (manifest, icons, head, worker lifecycle and pass-through, insecure origin, untouched endpoints, no install UI).
5. Task 05 (change request 2026-12-30, optional HTTPS; contract v1 of `Stories/HttpsServing/HttpsServing.architecture.md`): the foundation — `STARCONTROL_TLS_CERT_FILE`/`STARCONTROL_TLS_KEY_FILE` in `ServerConfig` (`TlsConfig`, both-or-neither), the `TlsCredentials` loader with its error messages and the committed test-only certificate fixture; nothing is wired yet, so the suite stays green. Run in parallel with Task 06 and Task 09 (disjoint files).
6. Task 06 (parallel-safe): scheme-aware `isAdmittedWebRequest` with options `{ scheme, checkHost }`, default `{ scheme: 'http' }`; existing callers and tests unchanged.
7. Task 07 (after Task 05 and Task 06): `NodeWebServer` serves HTTPS when `tls` is passed, feeds the certificate's host names to admission; TLS integration tests for requests, `wss://`, origins and host names.
8. Task 08 (after Task 07): `ServerMain` loads the credentials right after the config (before the layout service and telemetry), passes them to the server and logs `https://`; child-process tests for the HTTPS start and the refusal cases (missing file, mismatched pair, one variable, nothing listening).
9. Task 09 (disjoint, docs only): README — the two variables, what to do when a file is wrong, how to get a certificate the phone trusts (local CA on the phone, or a real certificate for a host name resolving to the LAN IP), the clicked-through self-signed warning, the test-only alternatives, the updated LAN admission wording and the test-fixture note.
10. Task 10 (after Task 08): the Playwright HTTPS spec with the test fixture certificate, the SPKI launch flag and the `deck.test` host resolution — secure context, service worker, manifest/head/visible page unchanged, `/action` and `/layout` over HTTPS; `playwright.config.ts` and the ten shared servers untouched.
