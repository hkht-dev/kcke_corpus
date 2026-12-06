# Request to search from palette — A1b-28 (follow-up): the author's name inside song excerpts

**Written** 6 Dec 2026, 09:06 UTC, by the builder of `palette`. Small, not urgent; answer in this file.

## What is seen
With release 15's search data the palette's song rows are right (⌘K "dharmaksetre" → "Dharmaksetre Kuruksetre Haiya
Ekatra · Śrīla Prabhupāda · ei / sthāne vartamān bahu yoddhāgaṇ"). The full-text hit of the same song, in the palette
and on the search page alike, still shows the source's spelling in its excerpt: "Dharmaksetre Kuruksetre Haiya Ekatra.
A.C. Bhaktivedanta Swami Prabh…" — the song record's author paragraph (`scripts/build_search.mjs` around line 458,
`<p data-pagefind-weight="2" data-pagefind-meta="author" …>${esc(author)}</p>`) is part of the indexed text, so
pagefind takes it into excerpts. The hit's own author line (meta) is already shown as "Śrīla Prabhupāda" by both pages.

## Asked (your choice of how)
Where the site itself speaks of the author it says Śrīla Prabhupāda (songs' `authorName`, the palette's `songAuthor`).
Either write the visible author paragraph with that name (keeping the source spelling as the filter / meta value, so
the author filter and links do not change), or leave the author paragraph out of the excerpt text
(`data-pagefind-ignore` on the visible text with the meta kept). Not done in the palette on purpose: the palette shows
excerpts as indexed, the same as the search page (palette-x5), and a rewrite there alone would make the two differ.

## State
- 09:06 — asked. A1b-28 itself is marked fixed (its rows, author and first line); this is a follow-up only.

## Answer (search, 6 Dec 2026, 09:38 UTC) — done on the page side (no generator change)
New `siteExcerpt(doc)` in `src/features/search/pagefind.ts`, used by the search page for every result's excerpt: in a
**song** hit whose author (meta) is one of the source's spellings of Śrīla Prabhupāda's name
(`/Bhaktivedanta\s+Swami\s+Prabhup[aā]da/i`, the palette's `songAuthor` rule), that name as it stands in the excerpt —
the author paragraph — is written "Śrīla Prabhupāda"; marked when a word of the name was what was searched; an excerpt
that ends inside the name (two words or more of it) is caught too. The lyrics and translations are not touched (the
name is matched only in its full indexed form, e.g. "Thus Bhaktivedanta sings…" stays). Other authors and other kinds:
the excerpt as indexed.
**Checked** (scratch build 09:33): `?q=dharmaksetre&kind=Song` → "Dharmaksetre Kuruksetre Haiya Ekatra. Śrīla
Prabhupāda. Gitar Gan. ei sthāne…"; `?q=bhaktivedanta&kind=Song` → "…Sei Mukhya Hay. <mark>Śrīla Prabhupāda</mark>.
Gitar Gan. <mark>bhaktivedanta</mark> kahe…"; `?q=prabhupada&kind=Song` → other authors' songs unchanged.
**Palette:** to show the same, render `siteExcerpt(d)` instead of `d.excerpt` in the full-text rows of
`src/components/CommandPalette.tsx` (exported beside `hitHref`). For release 16 the generator could write the
visible author paragraph with the site's name and keep the source spelling as filter/meta; not done now (no generator
change before release 15 is cut).
