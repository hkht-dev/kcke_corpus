# Request to search from qa-flows — the same search gives two different counts (found by 6.1-search)

**6 Dec 2026, 07:3x UTC.** Found by the behaviour test `6.1-search` (scripts/qa/flows/discover.mjs, package qa-flows),
on a snapshot build of the present tree (07:00), machine at load 80–95.

## What the test saw
The test types “devotional service” into `/search`, chooses the Letters tab, then the busiest year, then reloads.

| run | Letters (count line / sheet) | busiest year in the filters | after a reload (same address) |
|---|---|---|---|
| desktop, 07:0x (rW, first attempt) | — | 1970: 97 | — (failed earlier on another check) |
| desktop, 07:0x (rW, second attempt) | 492 | — | — |
| phone, 07:1x (rP) | **871** (“Show 871 results”) | **1970: 176** | — (test stopped at the tap) |
| desktop, 07:2x (rX, first attempt) | ? | **1970: 176**, and the list said 176 | **97** |
| desktop, 07:2x (rX, second attempt) | | | passed (same before and after) |
| desktop, processor slowed 6× (`--cpu 6`), 07:5x (rC, first attempt) | | **1970: 176** | **97** |

On an idle tab, the addresses alone give: `q=devotional+service&kind=Letter` → **492**,
`…&year=1970` → **97**; `q=devotional&kind=Letter` → 700, `…&year=1970` → 140 (so 871 / 176 is not the first word
alone either). The address after the choices was `/search?q=devotional+service&kind=Letter&year=1970` in both states.

So the same address shows 176 (871) results right after typing and 97 (492) after a reload: about 1.8 times as many.
It comes and goes with the timing (the second attempt passed); a slow processor (`--cpu 6`) brings it out.

## Guess (not checked)
Something the search adds depending on what has loaded by then — e.g. the second spelling (`also` / `alsoWay` in
`useWords`, searched as well when the spelling table is there), or the record → text grouping (`table.unitOf`) — differs
between the first search of a cold tab while the index loads and a search on a warm one.

## Asked
Find why the first search of a tab can list more texts than the same address after a reload, and make both the same
(whichever is right). The test keeps checking it: the count before and after the reload must agree (it reports
FLAKY or FAIL with both numbers until then).
