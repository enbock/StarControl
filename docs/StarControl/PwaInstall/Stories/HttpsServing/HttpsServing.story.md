# Optional HTTPS serving with a configured certificate

## User Story

As a Star Citizen pilot, I want the server to serve the deck over HTTPS when I give it a certificate and key, so that Chrome on my Android phone treats the deck as a secure origin and lets me install StarControl as an app over the LAN.

#### Acceptance Criteria
- Given the server is started with a certificate and key configured through environment variables, when the server is ready, then the deck is served over HTTPS on the same address and port as before, and the page, manifest, service worker, app icons, fonts, assets, the `/state` WebSocket and the `/action` and `/layout` endpoints behave as they do over HTTP.
- Given no certificate is configured, then the server serves plain HTTP exactly as before and needs no certificate files.
- Given the configured certificate or key file is missing, unreadable or not a valid matching pair, then the server refuses to start with an error message that names the offending path and does not listen.
- Given the deck is loaded over the HTTPS address, then the page is a secure context, the service worker registers as before, and the manifest, the page head and the visible page are unchanged.
- Given the README and the operator notes, then they document the certificate variables and how to obtain a certificate the phone trusts for a LAN address — a local CA installed as a trusted certificate on the phone, or a certificate for a host name that resolves to the LAN address — and note that a self-signed certificate clicked through is not a secure context, together with the test-only alternatives (the insecure-origin Chrome flag and `localhost` port forwarding).
