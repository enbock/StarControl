# Minimal service worker and registration

## User Story

As a Star Citizen pilot, I want the page to register a minimal service worker, so that the browser can offer installing StarControl as an app without the deck's live behaviour changing.

#### Acceptance Criteria
- Given the server runs, when the browser requests the service worker at the site root, then the response is 200 with a JavaScript media type and the worker's scope reaches the site root.
- Given the deck page is loaded in a secure context (localhost or HTTPS), when the page has loaded, then the service worker registers, installs and activates; its fetch handler answers same-origin GET requests with the network response and caches nothing.
- Given the deck page is loaded over plain HTTP on the LAN (the normal phone use), then no console error and no page error is produced and the deck works unchanged.
- Given the service worker is active, then it does not alter `/state` (WebSocket), `/action` or `/layout`, and there is no offline cache or app-shell cache.
- Given the deck page is loaded, then no install button or other install UI is added to the page.
