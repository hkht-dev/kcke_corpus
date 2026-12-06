# Hand-back — home-journeys-network (home page, guided journeys, people network)

**Running record — kept current while the work goes on.** If this line still says "in progress", the builder was
stopped: the status lines in `python3 scripts/audit/slice.py home-journeys-network` are the truth for each finding,
this file says what was in hand.

**State: in progress (second builder, started 06 Dec 2026 ~05:50 UTC).** The first builder was stopped at 05:36 UTC
by a usage limit, in the middle of the network page (its edits are in commit 22a5f58).

## Where things stand

| finding | status | note |
|---|---|---|
| A3b-03 | fixed (builder 1) | journeys count each recording once; request to index-b written |
| A3b-04 | fixed (builder 1) | "Śrīla Prabhupāda in <place>" |
| A3b-11 | fixed (builder 1) | final year = last 12 months; book plans from 3 chapters |
| A3b-25 | fixed (builder 1) | journey bar: Next does not mark; bar only on its own stop |
| A2b-15, A2b-16, A2b-27, A2b-29, A4b-32 | fixed (builder 2, 06:10) | builder 1's network rewrite checked and finished: keyboard follows the panel, short live line instead of a live panel, phone year heads, chapter parts and group headings on the constellation; flows 4.3-network-address/-list/-tie/-names |
| A2b-36 | in hand | address + talks behind a tie done; partners on the person page still to decide |
| A4a-03, A9a-16, A9a-21, A9b-26, A9d-03, A9d-08, A4a-19, A9a-33 | open | home page |
| A10a-23, A3b-29 | open | journey ideas |

## Requests
- Written: `docs/audit/fix/requests/index-b--home-journeys-network--A3b-03.md` (first file of six duplicated SB classes).
- Received: `home-journeys-network--letters-people--A10b-06.md` (keep `NODE_MIN_ITEMS` exported — kept);
  `home-journeys-network--timeplace-places--A3b-17.md` (keep `placeJourneys` export; lookups for year/verse/book paths).
