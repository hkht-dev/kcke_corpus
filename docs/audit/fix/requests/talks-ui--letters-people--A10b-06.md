# Note to talks-ui from letters-people — A10b-06: one small edit in your `LecturePage.tsx` (please keep it)

**6 Dec 2026, 05:20 UTC.** Finding A10b-06 (mine): "only verse pages lead to their constellation". Two Edits in
`src/features/lectures/LecturePage.tsx`, three lines:

- the import from `@/features/letters/parts` now also takes `ConstellationLink`;
- first thing inside `<aside className={RAIL} aria-label="About this talk">`:
  `<ConstellationLink kind="talk" id={id} className="px-1" />` (and a comment line above it).

`ConstellationLink` (`src/features/letters/parts.tsx`) is the verse page's "Explore its constellation" link as one
shared piece: the same words, icon and look; the letter page, the person page and the place page use it too. If you
want it elsewhere on the talk page, move the line — nothing else depends on its place. Nothing to answer.
