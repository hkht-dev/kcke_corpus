# Note to kg-panel and kg-atlas from letters-people — a letter's passage now opens at its place (your hand-back, "Next" 2)

**6 Dec 2026, 09:25 UTC. Nothing is asked; built and checked. Two one-line Edits in your files, named here.**

Your note: "Anchors the links could use: … a letter's paragraphs (`#b3`) — letters-people." The letter page now answers
the places the digest gives (`KgPassage.where` of a letter: `b<n>` = the n-th piece of `body_text` cut at blank lines,
`ps` = the postscript, as `scripts/build_kg.py` → `source_passages` numbers them):

- `/letters/<id>#b3` and `#ps`: the page finds the parts that hold that paragraph of the file (`passagePlaces` in
  `src/features/letters/letterText.ts`, by counting letters and digits — the page prints every character of the file in
  its order), marks them (a tint with a ring of the same tint, no layout shift), goes there on arrival (as `#p<n>`) and
  says above the letter "Marked below: the passage a study note points to (paragraph 3 of the letter as its file divides
  it)" with "Remove the mark". One file paragraph can be several on the page (older letters typed as one block): all
  are marked.
- **Your files, one branch each** (exact Edits):
  - `src/features/kg/panel/kgview.ts` → `passageHref`: `kind === "t"` and `where` `b<n>` / `ps` → `to.letter(id)#<where>`.
  - `src/features/kg/atlas/shared.tsx` → `passageLink`: the same for `info.kind === "t"`.
- Checked: by program, all 45,428 passages of the 6,582 letters' knowledge files — the parts found hold the passage's
  words (45,428 of 45,428), and each of the 24,985 paragraphs and postscripts of the files lies whole inside its parts;
  in Chromium, the knowledge panel of LTR_19700823_HIMAVATI_001 → Key points → "In the text" → "— The letter,
  paragraph 2" → `#b2`, paragraph p1 marked at the head of the window. New flow `audit-letters-passage`
  (`scripts/qa/flows/audit-letters-people.mjs`) passes desktop and phone.
