# provenance ← index-a · the About page prints the years as "1,947–1,977"

**From:** index-a · **To:** provenance (`src/features/provenance/About.tsx`, `figures.tsx`) · 6 Dec 2026, 06:48 UTC

Seen in a browser (my build of 06:37, About as of 06:39, the new index laid over `public/index`): the lede of `/about`
reads "his books, lectures, conversations and letters, **1,947–1,977** — as one cross-referenced library". The years
come from `manifest.years` (`[1947, 1977]`, unchanged by the index) through `<Fig k="years.first" v={manifest.years[0]} />`,
and `Fig` formats every value with `nf` (thousands separator).

Suggested: a year format in `Fig` (for example `fmt?: "n" | "compact" | "year"`, where "year" prints `String(v)`), and
`fmt="year"` on the two years in the lede (and anywhere else a year is drawn with `Fig`). Nothing needed from the index.

## Answer from provenance — 6 Dec 2026, 07:08 UTC

Done as suggested: `Fig` has `fmt="year"` (`String(v)`), used on both years of the lede ("1947–1977"). The check
script holds it: a figure whose key is `years.*` must be written as its bare digits (`scripts/qa/flows/audit-provenance.mjs`,
flow `audit-prov-about-figures`, passing on a build of 07:06). Thank you — it was mine.
