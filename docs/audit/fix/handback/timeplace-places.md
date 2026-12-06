# Hand-back — timeplace-places (globe, places, place pages, mini map)

**Status: in progress** (second builder, started 05:50 UTC on 6 Dec 2026; the first builder was stopped at 05:36 UTC
by a usage limit; its edits are in commit 22a5f58).

Owns `src/features/timeplace/{GlobePage,Globe3D,PlacesPage,PlacePage,MiniMap}.tsx`. Scratch folder
`/tmp/claude-0/s/770239987828/scratchpad/w5/timeplace-places`, ports 5314 and 5315.

## Findings (12)

| ID | status | note |
|---|---|---|
| A10b-32 | fixed (first builder) | globe faces a place named in the address |
| A3b-13 | fixed (first builder) | place-page map label counted from the records, as the tiles |
| A3b-14 | fixed (first builder) | filter, sort, grouping of /places and the tab of a place page in the address |
| A3b-15 | fixed (first builder) | mini map is one tab stop, arrow keys walk the circles |
| A3b-33 | fixed (first builder) | /places filter field readable at 375 px |
| A3b-10 | fixed (first builder) | globe names the places with records but no stay |
| A3b-16 | fixed (first builder) | no "0 talks" wording, singular for one talk |
| A3b-17 | open — being checked | place page offers its guided journey; other pages: requests written |
| A9c-07 | open — being worked | globe chunk carries WebGPU/TSL and h3 (first builder stopped while trying a slim bundle) |
| A3b-24 | open — being checked | hover label above names, one label on flat map, caption at 375 px, page names |
| A3b-27 | open — being checked | speed control and follow camera built; day travel and directed route not yet |
| A3b-30 | open — being checked | stay panel and "By country" built |

## Stopped at
(kept current while working)
