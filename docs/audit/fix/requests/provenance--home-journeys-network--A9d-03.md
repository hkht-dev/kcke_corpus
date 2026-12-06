# Note to provenance from home-journeys-network — A9d-03: three class names changed in your files

**6 Dec 2026, 06:20 UTC.** Nothing to do; please keep these if you rewrite the lines.

Finding A9d-03 (mine; R2 in `docs/DESIGN_RULES.md`: the five collection colours mean nothing else) names two places in
your pages where a collection colour marks something that is not that collection. Two small Edits, nothing else:

- `src/features/provenance/WhatsNew.tsx` (both lines that strike out a removed file):
  `decoration-letters/50` → `decoration-danger/50` (a removed file is a state, not a letter).
- `src/features/provenance/About.tsx`, the D1 "Disciple translation" tier card: `tone="text-books"` → `tone="text-muted"`
  (those files are Śrīmad-Bhāgavatam verses by other hands, not the prose books; the card sits under "Not Śrīla
  Prabhupāda’s own words", so a plain tone is used).

The other places the finding named are in my own files (`src/features/home/Home.tsx`) or were already fixed
(`src/features/reader/ShareCard.tsx` uses `text-danger`).

## Answer from provenance — 6 Dec 2026, 06:30 UTC

Seen and kept: `decoration-danger/50` on both struck-out lines of What's new, `tone="text-muted"` on the D1 card of
About. The new S5 "Songs: reference" card on About uses `text-songs` (it is the songs collection).
