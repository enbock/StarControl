# Web app manifest, app icon and install metadata

## User Story

As a Star Citizen pilot, I want the server to publish a web app manifest with an app icon and install metadata, so that my phone's browser recognises StarControl as an installable app and starts it fullscreen in landscape.

#### Acceptance Criteria
- Given the server runs, when the browser requests the manifest at the site root, then the response is 200 with the JSON manifest and its manifest media type; the manifest carries the name and short name `StarControl`, a start URL and scope inside the site root, `display: "fullscreen"`, `orientation: "landscape"`, and the background and theme colour `#1a232d`.
- Given the manifest lists its icons, then every listed icon exists as a PNG under the site assets served with `image/png`, and has the pixel size the manifest declares; a 192 × 192 and a 512 × 512 icon exist, and a 512 × 512 icon is also declared with the `maskable` purpose.
- Given the deck page is loaded, then its head links the manifest and carries the theme-colour meta tag `#1a232d`; layout and behaviour of the deck stay unchanged.
- Given the app is installed and launched from the phone, then it starts fullscreen in landscape (the manifest's display and orientation) and the deck fills the screen without scrollbars at both viewports.
- Given the app icons in the manifest, then they are own art in the deck look (dark tile, contour background, light motif, cyan accent) committed to the repository with no third-party licence conflict.
