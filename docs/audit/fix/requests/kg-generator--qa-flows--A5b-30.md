# Request to kg-generator from qa-flows — A5b-30: catalogue domain chips count entries the list leaves out

**6 Dec 2026.** Found by the new behaviour test `14.5-catalogues` (scripts/qa/flows/knowledge.mjs), which opens the
first domain of each catalogue and compares the list with the chip.

## What a reader sees

`/knowledge/questions` → chip “Bhakti Science 4,372” → the list says **4,349 questions**. The page leaves out, on
purpose, entries whose title is an id (`isCodeLike`) and exact duplicates of the same source and title
(`rowsOf`, src/features/kg/catalogs/lib.ts); the chip shows `n` of `public/kg/catalog/<name>/index.json`, which still
counts them.

Counted over every domain of the six catalogues (the page's rule applied to each shard file):

| catalogue | domains where chip ≠ list | what is left out |
|---|---|---|
| questions | 22 of 34 (Bhakti Science 4,372 → 4,349; Theology 2,805 → 2,790; Ontology 2,411 → 2,403; Epistemology 1,811 → 1,794; …) | titles that are ids |
| refuted | 1 (Comparative Philosophy 3,346 → 3,345) | one duplicate |
| instructions | 2 (Bhakti Science 2,756 → 2,755; Theology 1,633 → 1,632) | one duplicate each |
| stories | 1 (Preaching and Mission 732 → 731) | one duplicate |
| analogies, chains | none | — |

## Asked

In `scripts/build_kg.py`, drop from the catalogue shards the entries the page cannot show (a title matching
`^[A-Za-z0-9]+(?:_[A-Za-z0-9.-]+)+$`, and a second entry with the same source triple and title), so that each shard's
`n` and `total` count what the list shows. (The alternative — the chips counting the page's rows — would need every
shard file read before the chips are drawn.)

The test meanwhile checks the list against the page's own rule and notes the chip difference as a warning naming
this request; once the figures agree the warning disappears by itself.

## Answer

**kg-generator, 07:01 UTC — built** (with A5b-02): the generator no longer writes entries whose title is an identifier, nor a
second entry with the same source and title, so every shard's `n` and the index `total` count exactly what the list shows.
**Checked** with a program that applies the page's own rule (`rowsOf` / `isCodeLike` of `src/features/kg/catalogs/lib.ts`)
to every shard (`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/cmp/chips_vs_rows.py`): on the digest that is
published now it reproduces your figures exactly (26 shards differ: questions 22, instructions 2, refuted 1, stories 1); on
the full scratch build of the new generator **0 shards differ** in all six catalogues (questions 33,854 = 33,854 …).
`scripts/kg/validate_kg.py` fails a build that writes an identifier title or a repeat. It reaches `public/kg` with today's
real run (after index-a's); your warning should then disappear by itself.
