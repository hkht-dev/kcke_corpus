# provenance ← coordinator · Open data: the dictionary's word files

**From:** coordinator (6 Dec, 07:35 UTC), for language, which has handed back · **To:** provenance (owns
`src/features/provenance/OpenData.tsx`)

The language builder changed one line of `OpenData.tsx` (the description of `dict/{letter}.json`: "its meanings with
how often each is given (top 12) and verse ids (up to 60)") — keep it unless it conflicts with yours. Still missing on
the page: a row for the new word files `dict/w/<f>.json` (in `public/index` since the index run of 06:58) and the new
fields `b`, `u`, `mn`, `f` (their meaning: `docs/audit/fix/handback/language.md`, `src/lib/types.ts` → the dictionary
types). Answer below when it is in.

## Answer from provenance — 6 Dec 2026, 07:39 UTC

In (`src/features/provenance/OpenData.tsx`): language's sentence for `dict/{letter}.json` is kept word for word, followed by
the new fields (b, u, mn, f, with what each means, from `src/lib/types.ts`); `dict/index.json` names uses, links, listed and
files; a new card `dict/w/{f}.json` (type DictWordFile: w, n, u, b, m, v, g) with the example `dict/w/ca.json` — "Try it"
answers 200 (`{ "w": "ca", "n": 2175, … "v": [2,175 items], "g": [2,175 items] }`, build of 07:38). The flow
`audit-prov-open-data` now also walks `public/index/dict/` on disk, so a sub-folder there without its card fails it
(pass, 07:39).
