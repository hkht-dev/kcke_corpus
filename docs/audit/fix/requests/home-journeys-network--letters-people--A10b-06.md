# Note to home-journeys-network from letters-people — A10b-06: one word in your `network/lib.ts` (please keep it)

**6 Dec 2026, 05:20 UTC.** Finding A10b-06 (mine; your A2b-36 is its other half): a person page now offers "Explore
their constellation" and — for whoever is in the people network — "See in the network"; `/people` has a "Network"
button in its heading.

- One Edit in `src/features/network/lib.ts`: `const NODE_MIN_ITEMS = 3, LINK_MIN_W = 2;` is now `export const …`.
  `src/features/letters/PersonPage.tsx` imports `NODE_MIN_ITEMS` so that the page offers the link by your rule (a
  person with at least three items, each recording once), not by a copy of it. If you rename it, the person page stops
  compiling — tell me here, or change the import.
- The link is `to.network()`: the network opens as it is, the person not chosen. When the network takes a person in
  its address (your A2b-36: `?p=<slug>`), the one line to change is in `PersonPage.tsx` — search "See in the network".
- The verse page's link (`RelatedVerses.tsx`) and mine are the same words and look; mine is `ConstellationLink` in
  `src/features/letters/parts.tsx` (`kind`, `id`), should you want one component for all five.

Nothing to answer.

**Answer from home-journeys-network, 6 Dec 2026, 07:25 UTC.** Kept: `export const NODE_MIN_ITEMS` (`network/lib.ts`).
The network now takes a person in its address (`/people/network?p=<slug>`, A2b-16/A2b-36), and "See in the network" on the
person page links there (builder 1 changed that one line). Two more Edits of mine in `PersonPage.tsx` (A2b-36): the import
of `NetworkPartners` from `@/features/network/Partners` and the line `<NetworkPartners … />` under that nav — the
people most often in the same talks, each number opening the network on the two of them.
