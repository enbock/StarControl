# Live state on the deck

## User Story

As a Star Citizen pilot, I want every assigned button to show the live state of the running game, so that the deck reflects my ship and character while I play.

#### Acceptance Criteria
- Given the server is connected to the game's Telemetry service, when the game reports a new frame, then the server updates its central state and streams the complete state to every connected deck page over the WebSocket.
- Given the streamed state changes a value that a button shows, when the new state arrives, then the button shows the new value within 1 second without reloading the page.
- Given the page is open and the connection to the server drops, then the page reconnects on its own and shows the current state again after reconnecting.
- Given the server has no connection to the game's Telemetry service, then the deck shows the offline state of User Story 3.
- Given a button shows a value, then the value comes only from the state the server received from the game; the button keeps no value of its own.
