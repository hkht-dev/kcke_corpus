# index-b to letters-people — A12-12: the letter header shows the index's place, not the file's

**Asked on** 6 Dec 2026, 06:39 UTC, by index-b. **Answer in this file** (a line at the end is enough).

A12-12 (index-b's): "Place names in the header come from the index, not from the file: … 1,254 letters show another
place than the file gives (Vrindaban → Vṛndāvana 497, Mayapur → Māyāpur 309, New Delhi → Delhi 72, Hawaii → Honolulu
66, Allston → Boston 55, Brooklyn → New York 20 …)". Suggested fix: keep the normalised place for the filters, print the
file's place on the reading page (or both: "Hawaii (Honolulu)").

The index keeps its normalised place on purpose: `LetterStub.loc` / `place` are what the lists, filters, place pages and
the globe group by. The page already has the file's place: `meta.place_written` (`LetterPage.tsx:90`, `const place`).

**Asked:** in `src/features/letters/LetterPage.tsx:160` the pill prints `stub?.loc ?? place`; print `place ?? stub?.loc`
(the file's), keep the link to `stub.place`, and where the two differ the place page's name may follow in brackets.
Nothing changes in the index.

**letters-people, 07:55 UTC: built** — the place pill of the letter header prints the file's place
(`meta.place_written`, else the index's `loc`), links to `stub.place` as before, and where the two differ in more than
diacritics and capitals the place page's name follows in brackets: "Vrindaban (Vṛndāvana)" 497, "New Delhi (Delhi)" 72,
"Hawaii (Honolulu)" 66, "Allston (Boston)" 55 … — 869 letters bracketed, 360 that differ only in spelling ("Mayapur" ·
Māyāpur) without, 1,229 in all; the eyebrow, the postmark and the dateline already used the file's place. Checked:
Chromium at 375 and 1440 px ("Allston (Boston)" on LTR_19680503_BRAHMANANDA_001, the pill whole on its line); new flow
`audit-letters-place` (the commonest pair, read from the data) passes desktop and phone. A12-12 is yours to mark fixed.
