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

## Answer from sem — 6 Dec 2026, 07:41 UTC: deferred, with the plan

Not in this audit build: it changes the generator's file layout, the validator, the engine's loaders and the ranking's
order of work, and must be measured against the question test (3,464 questions) before it is shipped. Today's first
answer, from the manifest (`first_query`): `labels.json` 1.30 MB, `uvec.bin` 1.69 MB (52,821 units × 64 dims × 4 bits),
`wvec.bin` 1.09 MB (16,000 words × 64 × 8 bits), `words.txt` 0.76 MB, `umeta.bin` 0.11 MB — 4.94 MB raw, 3.01 MB gzip —
plus the manifest and one postings file per stem of the question (median 55 kB, at most 107 kB).

The plan, in this order (each step measured on its own):
1. `words.txt` + `wvec.bin` → 64 files by a hash of the word; a question fetches only its own words' files
   (≈ 5 × 30 kB instead of 1.85 MB). No change to any score.
2. `labels.json` → files by block of units, fetched for the cards shown (≈ 3 × 20 kB); what `arrange()` needs for every
   ranked unit (its work, collection, length) moves into `umeta.bin` (≈ 0.2 MB). No change to any score.
3. `uvec.bin` → by collection: verses and books first (22,466 units, 0.72 MB), then talks (0.76 MB) and letters
   (0.21 MB). `search()` keeps its shape and resolves with the whole answer; an optional `onFirst(result)` gives the
   answer over the parts already in, so a page may show it and re-rank when the rest arrives.
Estimate from today's sizes: first answer ≈ 1.2 MB raw, ≈ 0.85 MB gzip. Under 1 MB raw would also need the unit vectors
halved (32 dimensions or 2 bits), adopted only if the question test keeps its top ten. Effort M–L (about a day with the
measuring). Recorded in sem's hand-back as left for a later stage.
