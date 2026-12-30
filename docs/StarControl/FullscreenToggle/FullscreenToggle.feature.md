# FullscreenToggle

FullscreenToggle adds a fullscreen button to the deck page directly above the settings button, so the pilot can switch the deck into fullscreen mode and back with one tap. It adds a control only; tiles, buttons, edit mode, persistence and the look stay as built.

## Stories
- [Fullscreen button above the settings button](./Stories/FullscreenButton/FullscreenButton.story.md)

## Out of Scope
- No automatic fullscreen on page load or on the first tile tap (browsers require a user gesture and the pilot decides).
- No orientation lock, no screen wake lock and no change to the installed app's manifest display mode.
- No fullscreen control anywhere else on the page (no keyboard shortcut, no tile, no picker entry).
- No hiding of the settings button, the edit-mode indicator or the grid in fullscreen mode.

## Task Breakdown

FullscreenToggle has its own Tasks folder (`Tasks/<NN>-<Slug>.task.md`); MobileDeck's 01-56, DeckLook's 01-12 and PwaInstall's 01-10 stay untouched.

- [ ] [Task 01 — Fullscreen button above the settings button](./Tasks/01-FullscreenButton.task.md) — depends on: none — size: M

## Suggested Implementation Order

1. Task 01 only: one atomic change — the `deck-fullscreen-button` element and controller with unit tests, the CSS column placement and the `index.html`/`BrowserMain` wiring, the README licence sentence, the new `fullscreen-button.spec.ts` and the enumerated assertion updates of the existing specs (`support/deckPage.ts` accessibility smoke, `support/deckLook.ts` `chromeGapPx`, page children/imagery/custom tags and the first-Tab/keyboard-order lists). Adding the element breaks those assertions immediately, so they land together and the suite stays green in one commit.
