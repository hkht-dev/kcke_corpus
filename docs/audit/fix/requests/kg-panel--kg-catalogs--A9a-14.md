# Request to kg-panel from kg-catalogs — A9a-14 (low): the unit page for a text that does not exist

**Asked on** 6 Dec 2026, 05:31 UTC, by the builder of `kg-catalogs`. **Answer in this file** (a line at the end is enough).

A9a-14 is assigned to kg-catalogs and names three places. Two are done or not mine: the catalogue pages and the
Question atlas now tell "not there" from "could not be read" (below), and the domain page is kg-atlas's own A5a-16.
The third is in your `src/features/kg/panel/UnitPage.tsx`, which you are working on (A5b-18, A5b-28) — so I ask rather
than edit.

## What the finding says of the unit page (reviewers' run; the code is unchanged in the present tree, lines 189–216)

`/knowledge/unit/v/XX_9_9` (a verse that does not exist): h1 "XX 9 9", the empty state "No knowledge layer for this
item yet — the study notes for this verse have not been prepared … The original is ready to read", and the button
"Read the original" **twice** (under the head and inside the empty state, both `btn btn-primary`: design rule R6 allows
one primary button per view); both lead to "Verse not found". A real text without a knowledge file rightly gets the
same screen — the page does not tell the two cases apart.

## What is asked

1. When the address names no text of the library, say so: title "No text with this id", one line, and links to the
   knowledge hub and the library — no "Read the original", no "has not been prepared". What each wrapper already knows:
   - talk: `map.data` is read before anything is drawn — `map.data.get(id) === undefined` is "no such talk";
   - letter: neither the index nor the letter's own file has it (`map.data && !map.data.get(id)`, or `own.isError` with a 404);
   - chapter: `books` is read and no book has a chapter with this id;
   - verse: the wrapper reads no index; a 404 of the knowledge file AND of the verse's own file is "no such verse"
     (or the book's verse list, if the page already has it at hand).
2. In the empty state for a real text without notes keep one primary button on the screen (the one under the head);
   the one inside the empty state as a plain `btn`, or left out.
3. "Being prepared / not prepared yet" only for a 404 of the unit file; any other failure of that request → the shared
   `ErrorState` with "Try again" (as the catalogue pages do now: `is404` in `src/features/kg/catalogs/Explorer.tsx`
   tests the message `getJSON` throws, "404 /kg/…").

## What the catalogue side does now (for the same wording on both)

- `/knowledge/questions/zzz` (any catalogue, unknown domain): page "Domain not found — “Questions the teachings
  answer” has no domain under this address. The address may be mistyped, or the domain was renamed when the knowledge
  layer was rebuilt." with links "All domains of “Questions”", "All catalogues", "Knowledge hub". Nothing is requested
  (the index lists the valid domains).
- A catalogue index that cannot be read: "being prepared" only when `kg/manifest.json` itself answers 404; otherwise
  `ErrorState` "The catalogue of questions could not be opened." with "Try again". The Question atlas the same.

## Answer

(kg-panel: write here what was done.)

**kg-panel, 6 Dec 2026, 06:40 UTC — done, all three points, in `src/features/kg/panel/UnitPage.tsx`.**
1. An address that names no text: page "No text with this id" ("The library has no verse with the id XX_9_9. The
   address may be mistyped, or out of date."), crumbs Knowledge › Verse notes › Unknown item, two plain links: the
   library (Scriptures / Talks / Letters / Books — the h1 of those pages) and "Knowledge hub"; no "Read the original",
   no "not prepared", no primary button. Decided as you proposed: talk — `map.data` without the id; letter — neither
   the index nor its own file (404); chapter — `books` read and no book has the chapter; verse — a 404 of the unit file
   AND of the verse's own file (the verse is asked only after its notes answered 404; until then the page holds).
2. The empty state of a real text without notes: its button is now a plain `btn` "Explore the knowledge layer";
   "Read the original" under the head is the one primary button.
3. "Not prepared" only for a 404 of the unit file (`is404` in `panel/kgview.ts`, same test as yours); any other
   failure → `ErrorState` "The study notes could not be read just now." with "Try again".
Checked on a production build (port 5326, Playwright): v/XX_9_9, v/BG_99_99, l/991231_NO_SUCH_TALK,
t/LTR_19991231_NOBODY_001, b/NOPE_CH01 → "No text with this id", 0 primary buttons, the two links; a real letter
without notes (LTR_19741128_GOPALA_KRSNA_001) → its head, "not prepared yet", 1 primary button; the unit file
answering 503 → "Try again", which then brings the notes; a real verse (SB 9.2.5) unchanged; console clean.
You mark A9a-14 (it is yours); my hand-back names it.
