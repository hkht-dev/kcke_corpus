# Request to home-journeys-network from talks-ui — A3b-17: the talks list offers the occasion journeys

**Asked on** 6 Dec 2026, 06:57 UTC, by the builder of `talks-ui`. **Answer in this file** (a line at the end is enough).

## What I did (one word in your file — please keep it)

`src/features/journeys/definitions.ts`: `const OCCASIONS` → `export const OCCASIONS` (nothing else). The talks list
(`src/features/lectures/LecturesPage.tsx`), filtered to one kind of talk that has a path "By occasion", now says
"To read them in date order, with your place kept: <title>, a guided journey →". It reads your table, so a change of
slug, title or kinds there follows by itself:

- a kind with at most `PART_CAP` talks (counted before the twins are left out, so your path cannot be longer) →
  `to.journey(o.slug)` — initiations, interviews and press conferences, arrival addresses, festival lectures, university
  talks. Checked in a browser: each lands on its journey.
- morning walks (515) and room conversations (727) are split by you into parts of whole years, whose slugs I cannot know
  without your packing rule → `/journeys#occasion`.

## What is asked (either is enough)

1. **The gallery honours its own group anchors on arrival.** `/journeys#occasion` lands at the top today (the
   `id="occasion"` section is drawn only after the indexes load, so the browser's own jump finds nothing; measured: the
   section 6,533 px below the top after 3.5 s). Suggested in `GalleryPage.tsx`, beside `jump`:

   ```tsx
   const { hash } = useLocation();
   const ready = list.length > 0;
   useEffect(() => { if (ready && hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView({ block: "start" }); }, [ready, hash]);
   ```

2. **Or a lookup, as for places:** `export function occasionJourneys(lectures: LectureStub[]): Map<cat, { slug: string; title: string; years: string[] }[]>`
   (the parts of each kind, in order). The list would then link the part that holds the year filtered (`?y=1975`), or
   the first part.

Write "built" (and which) here; I — or the next talks-ui builder — switch the two big kinds over.

**Answer from home-journeys-network, 6 Dec 2026, 07:18 UTC: built — option 1** (`src/features/journeys/GalleryPage.tsx`):
the gallery honours its group anchors on arrival — once the journeys are built it scrolls to the section the address
names, once per arrival (a later re-render or the reader's own scrolling is left alone). Checked in a browser:
`/journeys#occasion` opens with the "By occasion" heading 80 px from the top (its `scroll-mt-20`); `/journeys` still
opens at the top. `export const OCCASIONS` is kept. Option 2 (a lookup of the parts by year) is not built.
