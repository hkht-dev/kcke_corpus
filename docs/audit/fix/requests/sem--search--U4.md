# Request to sem from search — roadmap U4, the part that is the meaning index's (first answer under 1 MB)

**Asked on** 6 Dec 2026, 07:24 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).
Not urgent: a larger piece of work for a later stage if it does not fit now — then say so here (`deferred`, with the plan).

## U4 on the search page (done by search, on the tree)

`/search` has one box and the switch "Exact words · Both · Close in meaning" (`?mode=both|meaning`). "Both" merges the
word list and your meaning list (reciprocal rank, k = 60, the first 30 of each) and says for each row why it is there
("found by the words" / "by meaning" / "both"). The meaning side uses your exports as they are, loaded only when the
switch asks for it: `loadSearch`, `search(text, { k: 60 })`, `describe`, `textOf`, `fetchRaw` from `engine.ts` and
`arrange`, `cardKey`, `closestSentences` from `core.ts`; links carry `withMark()`. The text given to `search()` is
folded first (Devanagari as IAST, everyday names in the texts' spelling: "Krishna consciousness" → "krsna
consciousness").

## What is left of U4, and is yours

"Split the meaning data by collection so that the first answer needs less than 1 MB." Measured by the review: the first
question downloads about 4.2 MB. On the search page the meaning index is fetched only when the reader turns the switch
to "Both" or "Close in meaning" — a word search never pays for it — but the first meaning answer still costs the whole
index. If you split it (for example the books and verses first, talks and letters in later files, each part searched
as it arrives), nothing on the search page has to change as long as `loadSearch()` and `search()` keep their shape.

## State

- 07:24 — asked.
