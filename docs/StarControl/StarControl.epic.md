# StarControl

## Overview
StarControl brings the Star Citizen Stream Deck plugin *StarDeck* to a phone: a NodeJS server reads the game's Telemetry API, mirrors the live game state to a web view in the phone's browser, and sends the actions of the tapped buttons back to the game. The deck runs in landscape on a Fairphone 6.

## Features
- [MobileDeck](MobileDeck/MobileDeck.feature.md) — first milestone: a single-page 5 × 3 deck in the phone browser with Quantum Travel status, Gear and Decouple toggles, Operator Mode buttons and the H2/QT fuel arcs, live state mirror, offline handling and a server-side slot assignment.
- [DeckLook](DeckLook/DeckLook.feature.md) — visual pass: the grid arrangement and tile dimensions of the Stream Deck Mobile reference, the StarDeck tile design and typography (Saira Condensed), the OFFLINE bottom band and the display variants from the StarDeck reference sheet.
- [PwaInstall](PwaInstall/PwaInstall.feature.md) — installable app: a web app manifest with an own icon and install metadata, and a minimal pass-through service worker so the browser can install the deck as a fullscreen landscape app.
- [FullscreenToggle](FullscreenToggle/FullscreenToggle.feature.md) — a fullscreen button directly above the settings button to switch the deck into fullscreen mode and back.
