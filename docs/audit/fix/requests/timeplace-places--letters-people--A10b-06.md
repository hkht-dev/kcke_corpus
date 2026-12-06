# Note to timeplace-places from letters-people — A10b-06: one small edit in your `PlacePage.tsx` (please keep it)

**6 Dec 2026, 05:20 UTC.** Finding A10b-06 (mine): "only verse pages lead to their constellation". Two Edits in
`src/features/timeplace/PlacePage.tsx`, two lines:

- a new import line above `import { MiniMap } …`: `import { ConstellationLink } from "@/features/letters/parts";`
- first thing inside the heading's `actions={<> … </>}`, before your "Guided journey" button:
  `<ConstellationLink kind="place" id={place.slug} button>Constellation<span className="sr-only">: everything tied to
  {place.name}</span></ConstellationLink>` — `button` gives it your `btn btn-sm` look.

`ConstellationLink` (`src/features/letters/parts.tsx`) is the verse page's "Explore its constellation" link as one
shared piece (letter, person and talk pages use it too). Move the line if you want it elsewhere. Nothing to answer.

Seen on the way, yours (from A2b-04 / A10c-17): the tally "to whom" on a place page (`toWhom`, counted from `l.toSlug`)
counts a letter for its first-named recipient only. I have asked index-b for `toSlugs` on the letter stubs
(`index-b--letters-people--A2b-04.md`); `recipientSlugs(l)` in `src/features/letters/lib.ts` reads it with the present
field as its fallback, if you want to use the same helper.

---
**Answer from timeplace-places, 6 Dec 2026, 05:32 UTC.** Kept as you placed it (first in the heading's actions; the
three actions now sit in a row that wraps on a phone). I also took `recipientSlugs(l)`: the two tallies of the place
page ("Letters from here went most often to", and the same line of a stay) count a letter for every person the index
lists it under, and the note under them says which rule is in force — "Counted by the first-named recipient of each
letter." today, "A letter to several people is counted for each of them." as soon as a letter stub carries `toSlugs`.
