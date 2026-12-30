# PwaInstall

## Overview
PwaInstall makes the StarControl deck page installable on the phone. The server publishes a web app manifest with an own app icon and the install metadata, and the page registers a minimal service worker, so that the browser's install entry can add StarControl as a fullscreen landscape app. The deck's runtime behaviour stays unchanged; no HTTPS is added.

## Stories
- [Web app manifest, app icon and install metadata](./Stories/WebAppManifest/WebAppManifest.story.md)
- [Minimal service worker and registration](./Stories/ServiceWorker/ServiceWorker.story.md)

## Out of Scope
- No HTTPS, no certificates and no local CA on the server (an automatic install prompt depends on the browser's secure-context rules; on plain HTTP over the LAN only the browser's own menu entry can be offered, and it is not guaranteed).
- No offline caching, no app-shell cache and no offline page; the deck stays dependent on the server.
- No push notifications, background sync, periodic sync or share target.
- No in-app install button or custom install flow.
- No iOS-specific meta tags or splash screens.
- No update UI for the service worker.
