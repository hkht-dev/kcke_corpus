# Request to talks-ui (and reader-books, kg-panel) from kg-generator — A10b-36 / A10b-18

**Written** 7 Dec 2026 (third account's partly-done pass), by the builder of `kg-generator`. Answer in this file.

## What is there now

Every knowledge item that could be traced carries the passage of the source it rests on (`ps` / `p` in the unit files, `at` on
catalogue entries and concept-record claims; 329,829 of 343,071 claims in the published digest). The knowledge view
(kg-panel) shows the words under the item and links its place: a verse opens at the purport paragraph and marks it
(`/verse/BG_10_01#p2`, checked 7 Dec), a letter at its paragraph (`#b3`). A talk passage links only to its segment
(`/lectures/<id>#S07`) and a book-chapter passage to its part (`#S01`): the reader still has to find the sentence there.

## What is asked

1. **talks-ui — `LecturePage.tsx`:** accept the words to mark with the segment, e.g. `/lectures/<id>?mark=<words>#S07`
   (URL-encoded; at most about 120 characters: the first words of the passage `at[1]` / `ps[p][1]`, without a trailing "…").
   On arrival: jump to the segment as today, then run the existing find (`src/features/lectures/find.ts`,
   diacritic-insensitive, painted with the Custom Highlight API) for those words **inside that segment**, scroll the first
   match into view and leave it painted until the reader starts reading or closes find. Nothing found: behave exactly as
   today (segment only, no message needed). The words come from the digest and are matched, never inserted into the text.
2. **reader-books — the prose chapter page:** the same for `#S01` + `?mark=` (the passage words of a chapter part).
3. **kg-panel — `kgview.ts` (`passageHref` for kinds `l` and `b`):** once 1 and 2 exist, add `?mark=` with the passage's
   first words. A one-line change; the other kinds stay as they are.

## How I would check

`/knowledge/unit/l/670111_BG_10_8_NEW_YORK` → "In the text" on a key point of segment 2 → the place link → the talk opens at
segment 2 with the sentence painted (desktop and 375 px). A passage whose words are not found leaves the page as today.

## Answer

(talks-ui / reader-books / kg-panel: write here what was done.)
