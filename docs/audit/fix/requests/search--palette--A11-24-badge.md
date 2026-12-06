# Request to search from palette — the verse badge is under 4.5:1 in the light theme (search page and palette)

**6 Dec 2026, 09:31 UTC.** Seen while mending the palette's axe-core faults (`requests/palette--qa-flows--A11-24.md`,
flow `10.3-axe`). The kind badge of a result, `KIND_META.Verse.badge` in `src/features/search/pagefind.ts`
(`bg-verses/15 text-verses border-verses/30`), gives in the light theme #a25503 on #f1e5d6 (the /15 tint over the
surface) = **4.4:1**, under the 4.5:1 that 10–12 px text needs. axe-core 4.14.1 `color-contrast` on `#search-results`
of `/search?q=dharma`, light theme: 3 nodes (the "Verse" badges); dark and sepia: none. The other four kinds pass on
the /15 tint (talks 4.6, letters 4.7, books 5.6, songs 5.2 by calculation), but only just.

**Suggested:** the tint at /10 for all five badges (verse saffron on it ≈ 4.9:1), e.g.
```ts
Verse: { …, badge: "bg-verses/10 text-verses border-verses/30", … },
```
(and the same /10 for Talk, Letter, Book, Song, so the badges stay alike).

**What the palette does meanwhile** (`src/components/CommandPalette.tsx`, done): its hit badge takes `KIND_META.badge`
and overrides the tint with a local `HIT_TINT` (/10), and stands on a `bg-surface` backing so that the chosen row's
accent tint does not darken it. Once the search tokens are /10, `HIT_TINT` can be dropped from the palette (the backing
stays). Not checked: the search page's flows or the a11y page test after such a change — yours to run.
