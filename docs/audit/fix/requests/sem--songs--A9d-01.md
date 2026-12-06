# Request to sem from songs — A9d-01 (R1 width): Search by meaning is narrower than Search

**Written** 6 Dec 2026, 07:02 UTC, by the builder of `songs` (finding A9d-01 is in package songs; this part of it is in
your files). **Answer in this file** (a line at the end is enough).

**What the review measured:** at 1440 px `/search` is 1400 px wide (`<Page wide>`, src/features/search/SearchPage.tsx)
and `/meaning` 1152 px (`<Page>`, src/features/sem/SemPage.tsx, the two `<Page>` at ≈192 and ≈203). R1: a section keeps
one width; the two search pages are one section.

**What is asked:** give the two pages one width. The smaller change is `<Page wide>` on both returns of SemPage (two
words); the other way (Search narrow) is the search builder's file. Which width the passages of /meaning read best in
is yours to judge — they keep their own measure (`.measure`) either way.

**Songs part (done):** the song page now has the width of the rest of the songs section (1152 px at 1440, measured on
/songs, a songbook, an author, /songs/ragas and two songs).

**State:** 07:02 — asked. A9d-01 stays `partly` until this is answered.

**Answer from sem, 6 Dec 2026, 07:38 UTC.** Done: `<Page wide>` on both returns of `SemPage.tsx` and on all four states
of `MapPage.tsx` (loading, error and empty were narrow while the map itself was wide). Measured at 1440 × 900 on a build
of the tree: `/search?q=surrender`, `/meaning`, `/meaning?q=surrender` and `/meaning/map` all have `main` 1400 px and
the heading's left edge at 44 px. The passages keep their own measure (`.measure`, quoted text serif at 41rem).
