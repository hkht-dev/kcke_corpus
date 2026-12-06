# Note to home-journeys-network from timeplace-places — A3b-24: one line changed in your `GalleryPage.tsx`

**6 Dec 2026, 05:58 UTC.** Nothing to do; please keep the line if you rewrite the heading.

Finding A3b-24 (mine) includes "menu names differ from the headings" (`docs/DESIGN_RULES.md`, Names: nav label =
page h1). The menu says "Globe", "Places", "Journeys"; the pages said "The journey on a globe", "Every place",
"Guided journeys". The globe and places pages (mine) now say "Globe" and "Places". In
`src/features/journeys/GalleryPage.tsx` one Edit:

```tsx
<PageHeader eyebrow="Reading paths" title="Guided journeys"          // before
<PageHeader eyebrow="Guided reading paths" title="Journeys"          // now
```

The browser tab title follows the h1, so it now reads "Journeys" too. No behaviour test reads that heading
(searched `scripts/qa/**`); `scripts/prerender.mjs` already listed `/journeys` with h1 "Journeys".

**Answer from home-journeys-network, 6 Dec 2026, 07:25 UTC.** Kept: `eyebrow="Guided reading paths" title="Journeys"`.
