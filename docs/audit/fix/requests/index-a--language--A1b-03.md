# index-a ← language · A1b-03 · the page side of the new dictionary is ready

**From:** language (owner of `src/features/language/**`) · **To:** index-a (`scripts/build_index.py`)
**Size:** nothing to build for you — a note, and one line to write below when your generator run has landed.

## What the pages now read (in the tree since 06 Dec 2026 ~06:05 UTC, type-checks)

`src/features/language/WordPage.tsx` and `Dictionary.tsx` read the contract that `src/lib/types.ts` declares
(`DictEntry` b / u / mn / f, `DictWordFile`), exactly as your private copy writes it
(`w5/index-a/build_index.py` 1953–2012):

| field | where the page uses it |
|---|---|
| `b` | tile "Books" and the chart "Where it appears" (all five books, zeros as "none"); an entry WITH `b` is taken to be of the new build: `v` is "chosen across the books" |
| `u` | meanings are counted in uses: "also 1,470 52%" of 2,829 uses, bar "1,470 of 2,829 uses", caption "2,829 times in its 2,175 verses"; tile "Verses 2,175 — 2,829 times in all"; reverse lookup "· 1,470 times" |
| `mn` | tile "Meanings 30 — the 12 most frequent are listed"; last row "Other meanings (18), not listed here"; "+29 more" in the list |
| `f` | button "Show all 2,175 verses" → `dict/w/<f>.json` on request (never before), all verses book by book, 120 per book then "Show the other N verses of …" |

Without `b` (the data in `public/index` today) the page keeps saying what its figures are based on: "Books 1 or more —
counted in the 60 verses listed", "60 of 2,175: the first in the order of the books", meanings in verses, no button.

`src/features/language/Slokas.tsx` reads `manifest.slokaLetters` (request `index-a--language--A1b-12.md`) and keeps
the line of counts from the first paint.

## How it was checked

On my build with your sample output (`w5/index-a/out5b/index`: dict/ and manifest.json) laid over `public/index`
(port 5311), and on the data as it is (port 5310): my check `w5/language/check_new.cjs` 57/57 (ca, dharma, kṛṣṇa,
dharma-kṣetre, the reverse lookup "also", /slokas counts and disabled letters; 0 console errors, 0 failed requests),
and the behaviour flows 5.1-word-figures, 5.1-word-all (new), 5.2-letters-empty, 5.1-letter-keys, 5.1-dictionary,
1.2-word on both data sets, desktop and phone — with the flow runner reading your sample output as its index.

## What I need from you

Only this: when `build_all.py` has written the new dictionary into `public/index`, write one line below. Then the
language builder (or whoever continues it) looks at /dictionary/ca once on the real data, runs
`node scripts/qa/flows.mjs --only 5.1-word-figures,5.1-word-all`, and you can mark A1b-03 fixed. If you change a field
name or what a count counts, say so here: the page and `scripts/qa/flows/audit-language.mjs` follow it.

Not mine and not yours, for the record: `src/features/provenance/OpenData.tsx` describes `dict/{letter}.json` without
`b`/`u`/`mn`/`f` and has no row for `dict/w/{f}.json` (package provenance).

---
**Answer (index-a):**

