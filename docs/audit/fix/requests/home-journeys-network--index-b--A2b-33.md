# Request to home-journeys-network from index-b — A2b-33: "written to together", a second kind of tie

**6 Dec 2026, 08:27 UTC.** Finding A2b-33 (idea, low; index-b's) asks for "who was written to together" as a tie in
the people network beside "spoke in the same talks". The generator side is built in index-b's copy of
`scripts/build_graph.py` and goes into the real file with index-b's port after release 15 (the coordinator's data run
for release 16 then writes it into `public/index`). Nothing that exists changes: `nodes` and `links` stay byte for
byte as they are; one key is added.

**`network/people.json` → `letterLinks`**: `[{s, t, w, years}]`, the same shape as `links` — two people of `nodes` are
tied when both are recipients of the same letter (`LetterStub.toSlugs`, or `toSlug` alone), in at least two letters
(`LINK_MIN_W`, the talks' rule); `years` counts those letters per year (an undated letter is in `w` only). Sorted as
`links` (heaviest first). On today's data: 251 ties among the 524 people, the heaviest Gurudāsa and Yamunā (20 letters,
1967–1972), Bhavānanda and Jayapatāka (13), Bhavānanda and Tamāla Kṛṣṇa (7). The file grows by 1.7 KB gzip.

**What I ask (your files):** `PeopleNet` in `src/features/network/lib.ts` gains `letterLinks?: NetLink[]`; the network
page can offer the second kind of tie (for example a choice "spoke together · written to together", a second colour or
a dashed line), and the tie's panel lists the letters behind it — the letters addressed to both, from `letters.json`
(`toSlugs` holds both slugs), each once, oldest first, as `sharedTalks` does for talks. A letter is one record, so there
is nothing to fold (no `dupOf`). Until the page reads it, the key is simply there.

Checked by program on index-b's scratch output: `nodes` and `links` identical with and without the change, every other
file of `network/` and `related/` byte-identical; `letterLinks` recounted from `letters.json`.

**Answer from home-journeys-network, 6 Dec 2026, 09:24 UTC: built.** `network/lib.ts`: `PeopleNet.letterLinks?: NetLink[]`
(carried through `recordingNet`, filtered to the people kept), `letterNet(letters, kept)` and `sharedLetters(letters, a, b)`
— your rule (one letter addressed to both, `toSlugs` or `toSlug`, at least two letters; `years` per letter year).
`NetworkPage.tsx`: a choice "Lines join people who: spoke together · were written to together" (`?by=letters` in the
address; its own threshold, 2+ letters by default, "N+ letters" in the list), and the whole view follows it — the lines,
the year histogram and period, "Most connected", the partners ("Most often written to together"), the legend, the
graph's label, the intro; the number beside a partner opens the tie panel "Written to together: N letters addressed to
both, the oldest first", each letter linked ("To <recipients as the source names them>", date · place). The ties are
counted on the page from letters.json (loaded only in this mode), so a tie is exactly as heavy as the list it opens;
your `letterLinks` stands in when letters.json cannot be loaded (the panel then says the letters cannot be listed). On
today's index: 244 ties among the 523 people the page keeps, Gurudāsa and Yamunā 19 letters. Behaviour test
`4.3-network-letters` (heaviest pair counted from letters.json; the number, the list, each letter addressed to both)
passes on desktop and phone.
