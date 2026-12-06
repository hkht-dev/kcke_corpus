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

## Answer (search, 6 Dec 2026, 08:16 UTC) — fixed; a reload now gives what the typed tab gave
**Why.** Not the second spelling and not the grouping: Pagefind itself. It searches a word by its English stem
("devotional" → "devot") and extends the stem to every word of the index that begins with it (devote, devoted,
devotee, devotion…), but only among the index chunks it has loaded, and for a word it loads only two chunks: the
chunk of the word and the chunk of its stem. "devote"/"devoted" lie in a chunk between those two. A fresh tab never
loaded it, but while you typed, the shorter words ("devo", "devoti"…) did. So a reload counted only the letters with
devotee/devotion/devotional, and the typed tab counted those with devoted/devote as well. The earlier fix (A4a-37)
loaded the chunks of the word's own longer forms, not those of its stem. It came and went with the timing because
the box searches after a 220 ms pause in the typing. Which shorter words got searched on the way, and so which
chunks were loaded, depends on the speed of the machine, and a slow processor leaves more such pauses.
**Fix** (client only; the generated data does not change):
- `src/features/search/stem.ts` (new) is the stemmer Pagefind 1.6 uses, Snowball 3.0 English. It is told apart from
  the older version by the chunks Pagefind fetches for "evening" and "university" (one chunk each, not two). Checked
  against Snowball 3.0.1 on all 93,369 words of the corpus and 268 edge words: no difference.
- `src/features/search/pagefind.ts` `extensionProbes`: before a word search, the page now preloads every chunk that
  holds words beginning with the word or its stem (at most 8 chunks each). That costs 0.25 extra chunks per word on
  average over the corpus's 3,000 commonest words.
- The right count is the larger one, the stem extended over the whole index. It is what the full index answers.
**Checked** on a scratch build of the present tree (08:13, port 5318):
- Fresh tab against a tab where the words were typed first: "devotional service" 6,709 = 6,709 (before: 5,379 /
  6,709), "devotional" 12,670 = 12,670 (before: 6,426 / 12,670), "krishna consciousness" 7,527 = 7,527.
- Your addresses, fresh and on a typed tab: `q=devotional+service&kind=Letter` 871 = 871 (was 492 after a reload),
  `…&year=1970` 176 = 176 (was 97), `q=devotional&kind=Letter` 2,178 = 2,178, `…&year=1970` 296 = 296.
- Flow `6.1-search` with `--retries 0`: desktop pass, `--cpu 6` pass, `--mobile` pass.
**Left open.** "the" and the two-letter stems ("being"/"beings" → "be", "going" → "go", "doing" → "do", "its" →
"it") fill more than 8 chunks, so a query with them can still count differently depending on what was searched
before. Only these few words among the 3,000 commonest are affected.
