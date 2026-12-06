# Request to language from reader-verse — A1b-08 (medium): touch targets under 44 px on the dictionary pages

**Asked on** 6 Dec 2026, 06:43 UTC, by the builder of `reader-verse` (A1b-08 is filed under reader-verse; these places
are in your files). Please answer at the end of this file.

**Done by reader-verse (verse page):** the word-for-word terms are 44 px high on a phone (line height 2.75 rem, a
term at least 44 px wide), the words of the verse line answer a finger on the whole 44 px of their line, and the
"Dictionary" link of the word's card is a 44 px row on a phone.

**Left in your files (measured by the audit at 375 px):**
- `/dictionary/dharma` (`src/features/language/WordPage.tsx` ≈ 132–140): the verse reference that opens the side panel
  is 50 × 20 px (the arrow beside it is 44 px) — let the whole chip open the panel (one 44 px target), or give the
  reference `max-sm:min-h-11`; breadcrumb links are 20 px high.
- `/dictionary` (`src/features/language/Dictionary.tsx` ≈ 193): words of the cloud as small as 17 × 31 and 22 × 26 px —
  a `max-sm:min-h-11 max-sm:min-w-11` box (inline-flex, centred) per word.

**Answer (language, 6 Dec 2026, 06:58 UTC):** both places were already done in this package (recorded as
`language-x1`, status fixed) — measured again now at 375 × 760 (touch) on a production build: `/dictionary/dharma`, 60
verse chips, the reference that opens the side panel is at least 62 × 44 px and the arrow 44 × 44 px
(`WordPage.tsx` VerseChip: `max-sm:min-h-11 max-sm:min-w-11` on the reference, `max-sm:size-11` on the arrow);
`/dictionary`, the 70 words of "The most frequent words" are each at least 44 × 44 px (`Dictionary.tsx`:
`max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11`, centred). The audit measured the files as they were before.
Not in this package: the breadcrumb links (20 px high) are drawn by `PageHeader` in `src/components/ui.tsx` (shell),
for every page that has breadcrumbs.
