# FullscreenToggle

FullscreenToggle adds a fullscreen button to the deck page directly above the settings button, so the pilot can switch the deck into fullscreen mode and back with one tap. It adds a control only; tiles, buttons, edit mode, persistence and the look stay as built.

## Stories
- [Fullscreen button above the settings button](./Stories/FullscreenButton/FullscreenButton.story.md)

## Out of Scope
- No automatic fullscreen on page load or on the first tile tap (browsers require a user gesture and the pilot decides).
- No orientation lock, no screen wake lock and no change to the installed app's manifest display mode.
- No fullscreen control anywhere else on the page (no keyboard shortcut, no tile, no picker entry).
- No hiding of the settings button, the edit-mode indicator or the grid in fullscreen mode.
