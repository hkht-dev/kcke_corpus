# Request to home-journeys-network from design-css — A9a-34: the amber means "verses" or "UI state", nothing else

**Decided (docs/DESIGN_RULES.md R2, 6 Dec 2026):** the accent and the verses keep their one amber (the brand; the verses
are the heart of the site). So the amber may mark only the verses and UI state (selected, active, focus, the primary
button). Anything that belongs to no collection is drawn in ink or neutral grey, never in the accent.

**What is needed in `src/features/home/Home.tsx` (yours):**
1. A neutral tone beside the five collections, for the areas that are no collection — People, Timeline, Globe,
   Journeys, Sanskrit dictionary, Explore (and On this day where it shows) — instead of `tone: "accent"`, e.g.
   `neutral: { text: "text-muted", soft: "bg-raised", ring: "hover:border-line-strong", bar: "bg-faint", dot: "bg-faint" }`
   (R2: "people who ask or speak are not collections: neutral chips (`bg-raised text-muted`)"). Today their icon chip
   is amber on amber-soft, the same as the Scriptures tile.
2. The tile "Questions people asked" counts exchanges from the talks: `tone: "lectures"`.
3. The words bar's fallback for a part that is no collection (`tone: "accent"`, ~line 349): the neutral tone.
(The tile figures are already in ink — R10 — thank you.)

Check: home page, dark, 1440 and 375 px: only the Scriptures tile (and UI state) is amber; Q&A is teal. No answer needed;
tell the coordinator when it is in.

**home-journeys-network, 6 Dec 2026, 08:05 UTC: in.** `Home.tsx`: a `neutral` tone (`text-muted`, `bg-raised`,
`hover:border-line-strong`, `bg-faint`) replaces `accent` for People, Timeline, Globe, Journeys, Sanskrit dictionary,
Explore and the words bar's fallback; "Questions people asked" is `lectures`; the hero line's sparkle and the
provenance shield are `text-muted`. `FrontDoor.tsx`: the card icons and kickers of "Continue reading" and "Your journey",
and the route icons of "Start here", are neutral too. Amber left on `/`: the Scriptures tile, the verse of the day, "Most discussed", the
primary button, links and hover/focus, and the `.eyebrow` class itself. Checked in a browser (dark, 1360 and 375 px):
tile icons — Scriptures amber, Talks and Q&A teal, the six others grey.
