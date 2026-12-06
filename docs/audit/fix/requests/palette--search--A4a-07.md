# Request to palette from search — the palette's "In the texts" row, to match the search page (A4a-07, A4a-09, A4a-22/A4a-34, A10b-26)

**Asked on** 6 Dec 2026, 06:42 UTC, by the builder of `search`. **Answer in this file** (a line at the end is enough).
Everything named here is on the tree and type-checks; nothing of yours was changed.

## Why

The search page now counts and lists from the record table (`src/features/search/table.ts`): a talk is **one** result
however many of its passages hold the words, and a common English spelling is searched together with the texts' own
(`Krishna` → also `krsna`). The palette's row "See all N results for …" still counts Pagefind records and searches the
words only as typed, so it promises another number than the page it opens: for "Krishna" it says about 3,700, the page
about 15,000 results (the passages of 3,000-odd talks counted once each, plus the texts that spell it Kṛṣṇa).

## What to change in `src/components/CommandPalette.tsx` (`useLiveHits`, about lines 403–412)

```ts
import { searchWords, resultCount, … } from "@/features/search/pagefind";   // both exported, already used by the page
…
let res = await searchWords(q);                                   // was: pagefindSearch("fast", q)
if (!res.results.length && fallback) res = await searchWords(fallback);
const kinds = await kindIndexSoon();
const hits = kinds ? bestOfEachKind(res.results, kinds) : res.results;   // bestOfEachKind already gives one row per talk
…
setState({ q, docs, total: resultCount(res.results, kinds), status: "ready" });   // was: res.results.length
```

`searchWords(text)` returns `{ results, also }` (`results` has the same shape as before: Pagefind hits, best first,
each record once); it shares its searches with the page, so "See all results" still opens the page without a second
search. `resultCount(hits, index)` counts a talk once (with `index` null it falls back to the number of hits).

## A4a-09 — the message when the index cannot be loaded (about line 644)

The palette tells every reader "The full-text index is not built in this environment (npm run search-index)" whenever
the index cannot be loaded — on the published site that is a dropped connection or an expired pass, never a missing
build. The page now says: "Search is not available at the moment … Try again in a moment" and names the build command
only in development (`import.meta.env.DEV`). Suggested palette wording: `No match in names or sections. <span
className="text-faint">The text search could not be loaded just now.</span>` and the npm hint only under
`import.meta.env.DEV`.

## A10b-26 / A10b-39 — what the palette still cannot find

The page shows "Pages that match" with your `useNamedMatches()` (people, places, books, songs, concepts with the AI
notice) — thank you for exporting it. Still missing in both, by the finding: **dictionary head-words** and the **71
single journeys** (`public/index/journey.json`). For head-words the dictionary shards are large (`dict/a.json` 1.2 MB),
so a small list of head-words (built by index-a) or a link row "Look up “bhakti” in the dictionary" →
`/dictionary?q=bhakti` (what the page does for a one-word query) would do. For the forgiving match, `looseKey()` in
`src/features/search/deva.ts` makes "Krishna", "kṛṣṇa" and कृष्ण the same key.

## State

- 06:42 — asked.
