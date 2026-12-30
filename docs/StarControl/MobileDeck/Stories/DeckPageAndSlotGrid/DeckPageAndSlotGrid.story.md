# Deck page and slot grid

## User Story

As a Star Citizen pilot, I want to open the StarControl deck as a web page in the browser of my phone and see a single page with 15 button slots and a settings button, so that I can use my phone in landscape as a deck next to the game without installing an app.

#### Acceptance Criteria
- Given the StarControl server runs on the game PC, when I open the server address in the browser of my phone on the same network, then the deck page loads without installing an app.
- Given the deck page is loaded, then it is laid out for landscape orientation (Fairphone 6, 1224 × 2700 px) and the deck fills the screen without horizontal or vertical scrolling.
- Given the deck page is shown, then it contains exactly one page with a 5 × 3 grid of 15 equally sized button slots and a settings button (gear icon) at the bottom right.
- Given the grid is shown, then it shows no page indicator and no lock badges on the slots.
- Given a slot has no button assigned, then the slot appears as a dimmed empty placeholder; outside edit mode, tapping it does nothing.
- Given the deck page is shown, then every slot is either an assigned button or an empty placeholder.
