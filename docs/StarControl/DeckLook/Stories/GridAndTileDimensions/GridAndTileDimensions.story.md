# Grid arrangement and tile dimensions like the mobile reference

## User Story

As a Star Citizen pilot, I want the 5 × 3 grid arranged and sized like the Stream Deck Mobile reference screenshot, so that the deck has the same generous portrait tiles and calm frame on my phone instead of edge-to-edge keys.

#### Acceptance Criteria
- Given the deck page is loaded in landscape (Fairphone 6), when the page is shown, then the 5 × 3 grid forms one block of fifteen equally sized portrait tiles (slightly taller than wide) with equal gaps between the columns and rows, mirroring the reference screenshot.
- Given the page is shown, then the grid block sits in the left/centre area with a clear left margin, top margin and bottom margin, and a free column remains on the right.
- Given the page is shown, then the background is a dark surface carrying the subtle contour-line pattern of the reference screenshot, and the tiles are darker than the background with visibly rounded corners.
- Given the page is shown, then the settings gear button sits bottom right in the free right column like in the reference screenshot, at least 44 × 44 CSS px, and does not overlap the grid.
- Given the page is shown, then there is no page pill or page indicator and no lock badges on the tiles.
- Given the viewports 2700 × 1224 and 1080 × 490 CSS px, then the same proportions hold at both, every tile and the settings button lie fully inside the viewport and no horizontal or vertical scrollbar appears.
