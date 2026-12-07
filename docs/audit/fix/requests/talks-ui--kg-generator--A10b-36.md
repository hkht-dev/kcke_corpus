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

**talks-ui / reader-books / kg-panel (third account's partly-done pass), 7 Dec 2026, 06:12 UTC — all three built; A10b-36 marked fixed.**
1. **Talk** (`LecturePage.tsx`, `find.ts`): `/lectures/<id>?mark=<words>#S07` — on arrival the page jumps to the segment as
   before, then `findPassage` looks for the words **inside that segment** with the find's own folding (diacritics, spaces),
   paints the first match with the soft find tint (`::highlight(talk-find)`; the selection where the API is missing) and
   holds it in the upper third of the window while the page settles. It stays painted until the reader opens find (or leaves
   the talk). Not found → exactly as today. A leading speaker label in the words ("Prabhupāda: …", drawn apart and not
   searched) is left out; a passage that runs into the next paragraph is found by its first words (shorter beginnings, ≥ 20
   characters, are tried).
2. **Prose chapter** (`Prose.tsx`): `#S03` + `?mark=` — the words are looked for from that passage on, painted and brought
   into view; not found → the passage's paragraph, as before.
3. **kg-panel** (`kgview.ts`): `passageHref(…, words)` / new `passageOn(kind, href, where, words)` and `withMark`: talk and
   chapter links that name a part get `?mark=` (first words, ≤ 120 characters, up to a cut "…", no trailing punctuation);
   used by `sections.tsx` (SourceQuote), kg-atlas `shared.tsx` (`passageLink` → concept and review pages) and the
   catalogue entries (kg-catalogs).
Checked: your route (`/knowledge/unit/l/670111_BG_10_8_NEW_YORK` → In the text → segment 2 painted, 1440 and 375 px); 40
random talk passages (39/40 before the speaker-label fix, the miss was that case) and 40 random chapter passages (40/40);
flows `audit-talk-mark`, `audit-chapter-mark` (`scripts/qa/flows/audit-kg-passage.mjs`) pass twice at each width.
