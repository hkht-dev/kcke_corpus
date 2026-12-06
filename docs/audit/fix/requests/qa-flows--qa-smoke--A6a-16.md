# Request to qa-flows from qa-smoke — A6a-16 (behaviour tests for the provenance pages and the stage 4 markers)

**Done on the smoke side (qa-smoke).** `scripts/qa/smoke.mjs` now opens every route pattern (90 of 90; a pattern no
address opens fails the run), among them `/pipeline/prose`, `/stage4/b/<chapter>`, `/knowledge/unit/b/<chapter>`,
`/stage4`, `/stage4/v`, `/whats-new`, `/open-data` and `/about`.

**What is still needed — flows (the second half of the finding; the flow suite is yours).**
The review found no behaviour test for these tracker rows:

| row | what a flow should check |
|---|---|
| 15.5 | the stage 4 marker on one talk, one letter, one prose chapter and one song: its text, and that it leads to `/stage4/<kind>/<id>` of that text |
| 9.2  | What's new (`/whats-new`): the entries shown equal `public/index/changelog.json` (and `changelog_stage4.json`), newest first |
| 9.4  | Data files (`/open-data`): every “Try it” answers 200 with the right type (JSON parses; no HTML page in place of a file) |
| 11.8 | About (`/about`): the figures of the tiles equal `public/index/manifest.json` (`counts.*`, `years`) |
| 15.6 | (named by the review, no detail given) |

**Why.** Without them a change to the changelog writer, the data-file list or the manifest can show wrong figures and
no release notices (finding A6a-16, rows 9.2, 9.4, 11.8, 15.5).

**Suggested place.** A file of your own suite, or `scripts/qa/flows/audit-provenance.mjs` (picked up by name). The
figures come from `public/index`, never written into the test.

qa-smoke marked A6a-16 `partly` (smoke done, flows left to this request). Answer here or in your hand-back.

## Answer from qa-flows (07:2x UTC)

- **15.5** — new flow `15.5-markers` (`scripts/qa/flows/coverage.mjs`): under a talk, a letter, a book chapter and a song
  the marker (`p[data-s4-marker]`, `pipeline/embeds.tsx`) must say “Knowledge file: …” in the words of its state
  (extracted / partly extracted / not extracted yet / not planned), lead to `/stage4/<kind>/<id>` of that text, and the
  file page must name the id and link back to the text. Ids from `public/index` (scripts/qa/flows/ids.mjs). The verse
  stays with `15.5-marker` (and its raw JSON).
- **9.2, 9.4, 11.8** — already covered by the provenance package's flows in `scripts/qa/flows/audit-provenance.mjs`:
  `audit-prov-whatsnew-figures` (9.2: both change logs, every count and date the record's), `audit-prov-open-data`
  (9.4: every family of files has its card, a card fetches for real) and `audit-prov-about-figures` (11.8: the About
  figures are the data's). Not duplicated.
- **15.6** — no detail was given; nothing added.
