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
