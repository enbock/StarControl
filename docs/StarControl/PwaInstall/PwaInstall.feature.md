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
- [ ] Task 05 — Optional HTTPS serving (pending design) — change request 2026-12-30

## Suggested Implementation Order

1. Task 01 first: the SVG masters, the generator script and the three committed PNGs with `AppIcons/LICENSE.md`; no page or manifest change yet, so the existing suite stays green.
2. Task 02: the manifest file, the `.webmanifest` MIME mapping and the page-head link/meta; removes the manifest-link assertion of Story 1 AC 1 and adds `pwa-manifest.spec.ts`.
3. Task 03: `sw.js`, the guarded registration in `BrowserMain`, the `awaitServiceWorkerActive` wait in `openDeckAt`; removes the service-worker controller assertion of Story 1 AC 1 and adds `pwa-service-worker.spec.ts`.
4. Task 04 last: the AC-named acceptance spec over both stories at both viewports (manifest, icons, head, worker lifecycle and pass-through, insecure origin, untouched endpoints, no install UI).
