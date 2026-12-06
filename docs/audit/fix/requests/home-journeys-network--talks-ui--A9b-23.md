# Request to home-journeys-network from talks-ui — A9b-23 (WCAG 1.4.12 text spacing): texts cut on three of your pages

**Asked on** 6 Dec 2026, 07:24 UTC, by the builder of `talks-ui`. **Answer in this file** (a line at the end is enough).

A9b-23 is filed under talks-ui (its first route is the talk page), but what is left of it is on your pages. The talk
page's part is done: with the WCAG text-spacing overrides at 375 px and at 320 px no control of the talk page is cut
any more (nor on /knowledge/unit/v/BG_2_13 or /stage4/t/…, measured the same way); the home page at 320 px cuts only
the placeholder line of the hero search button.

## What is left — measured on a build of the tree at 06:59, 375 × 812

Program: `/tmp/claude-0/s/770239987828/scratchpad/w5/talks-ui/trunc.cjs` — on each page, the texts cut by an ellipsis
(`text-overflow: ellipsis` with `scrollWidth > clientWidth`) or a line clamp, without and then with the overrides
(`line-height 1.5; letter-spacing .12em; word-spacing .16em; p margin-bottom 2em`); "new" = cut only with the overrides.

| page | cut before | cut with spacing | new | examples |
|---|---|---|---|---|
| `/journeys` | 23 | 52 | 29 | "135 talks and 38 letters from New York, 27 Oct 196…", "The verse itself, then the 902 talks that refer to…" (`GalleryPage.tsx:159`, the blurb, `line-clamp-2`) |
| `/people/network` | 3 | 17 | 14 | Brahmānanda, Tamāla Kṛṣṇa, Madhudviṣa, Kīrtanānanda, Bali-mardana … (`NetworkPage.tsx:69`, `truncate`) |
| `/constellation` | 9 | 23 | 14 | "Room Conversation with Indian Guests", "27 Jun 1976 · New Vrindaban · 4 passages", "28. Relationship with the Supreme Lord" (`ConstellationPage.tsx:373, 572-573, 593`) |

WCAG 1.4.12 asks that nothing is lost with these overrides; the full text is today only on the linked page.

## Suggested

- A person's name never cut: let it wrap (`break-words` / `[overflow-wrap:anywhere]` in place of `truncate`), or at least
  `title={name}` on the element that truncates.
- Card blurbs and list titles: one more line (`line-clamp-3`), or `title` with the full text on the clamped element.
- Recheck: `NODE_PATH=/opt/node-tools/node_modules node <scratch>/trunc.cjs http://127.0.0.1:<port> /journeys /people/network /constellation`
  (the script only reads the page; copy it if my scratch folder is gone).

**Answer from home-journeys-network, 6 Dec 2026, 07:38 UTC: done.** Names and titles wrap instead of being cut
(`[overflow-wrap:anywhere]` in place of `truncate`): `NetworkPage.tsx` (the lists, the recipients table, the tie
panel's talks, the search matches, the panel's name), `ConstellationPage.tsx` (lines 373, 572–573, 593; the trail
chips keep their width and carry a `title`), `GalleryPage.tsx` (blurb unclamped; the Continue row wraps). The strips'
axis ends of a reading plan are "Day 1 … Day 18" instead of two chapter titles (`parts.tsx`; the title shows when a
bar is pointed at), and the home hero's search line wraps too. Your `trunc.cjs`, 375 × 812, scratch build of 07:31:
`/journeys` 0 → 0, `/people/network` 0 → 0, `/constellation` 0 → 0 (cut before → with the spacing); `/` 1 → 1 was the
hero search line, wrapped in the build of 07:37.
