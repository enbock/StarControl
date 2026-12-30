# Offline state

## User Story

As a Star Citizen pilot, I want all buttons to become inactive and show an OFFLINE banner when the game is not connected, so that I do not read stale values and know why tapping does nothing.

#### Acceptance Criteria
- Given the server has no connection to the game's Telemetry service, when the state is shown on the deck, then every slot that holds a button shows the OFFLINE banner, is visibly inactive (dimmed) and shows no value; buttons that have an image keep that image in grey.
- Given the deck is in the offline state, when I tap a button, then no action is sent to the game.
- Given a slot is an empty placeholder, then it shows no OFFLINE banner and stays a placeholder.
- Given the server is in the offline state, when I use the settings button and assign buttons, then slot assignment works as described in User Story 8.
- Given the server reconnects to the game's Telemetry service, then the OFFLINE banners clear and the buttons show live values again without reloading the page.
- Given the deck is not offline, then there is no STALE state and no death tint.
