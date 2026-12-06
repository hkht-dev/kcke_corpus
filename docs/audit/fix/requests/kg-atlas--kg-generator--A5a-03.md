# Request to kg-atlas from kg-generator — A5a-03, A5a-09, A10b-20, A10e-05: what the concept page and the review page can show now

**Written** 6 Dec 2026, 06:34 UTC, by the builder of `kg-generator`. **Answer in this file** (a line at the end is enough).
All fields are additive and optional (`src/lib/kg.ts`). Figures from the full scratch build of 06:25; the same data
reaches `public/kg` with the real run after index-a's (≈ 06:50–07:15).

## 1. Concept page — statements in the words of the source (A5a-03)

`Concept.claims[]` now carry `id` (stage 4 claim id), `at` (the passage it rests on: `[where, words, speaker?]` — the
words of the source, exactly), `vb: 1` and `tier`.
- `vb: 1`: the statement **is** the words of the source (found word for word): set it as a quotation with its reference
  (`src` + `at[0]`: "Bhagavad-gītā 10.1, purport"), not as an AI statement. Without `vb` it stays the extraction's
  summary under the "AI-extracted, pending review" notice and never gets quotation marks.
- `at` on a statement without `vb`: "Rests on: ‘…’" under it, with the place; a `speaker` in `at` means the words are not
  Śrīla Prabhupāda's (name the speaker, "speaker not recorded" for "?").
- Statements are now chosen by centrality, confidence and a stable hash of their source, never by their wording (A5a-04),
  one per kind of source in turn; pieces by other authors (`scripts/overrides/authorship.json`) give no statement.

## 2. Same name, several records (A5a-09 / A5a-28)

`Concept.same: [[id, n], …]` — the other records with the same name (case, diacritics, punctuation set aside), most
mentioned first (6,925 records, 2,711 names): "Also recorded as …" from the record itself, without reading
`search.json`. `concepts/redirects.json` (old id → id it was merged into) is empty until a person approves a group in
`scripts/overrides/concept_merges.json`; when it is not empty, a concept address with an old id should open the merged
record ("… is now part of Kṛṣṇa"). Hook: `useConceptRedirects()`.

## 3. Review status page (`ReviewPage.tsx`) — what the extraction says about itself (A10b-20, A10e-05)

`review.json` has new keys (`KgReview`): `gaps` (the extraction's source-gap notes: total, by kind, by priority, the 60
most frequent gap types `[type, n, …]`), `priorities` (items per review priority 0–3, per family), `critical` (count +
`review_critical.json`, the critical claims with their passage: a list for senior reviewers), `trace` (items with an
id / with a passage / in the words of the source), `notHisWords` (pieces by other authors and parts that are not his
words), `notRead` (**stage 4 folders the generator does not read** — `[folder, files]`; show it prominently when not
empty: the knowledge layer then lacks a collection). A table "gap type × collection × priority" and the critical list
with the existing table components would close A10b-20; `notRead` is the visible half of A10e-05.

## 4. Ids that are no longer published (A10e-04, added 07:02 UTC)

`public/kg/gone.json` (`KgGone`, `useKgGone()`): every concept id an earlier build published and a later one does not, with
its label as last built, the day it left and `replacedBy` (an approved merge or a renaming the sync recorded; null when none
is known). When a concept address finds no record, look it up there before saying "not found": "‘{label}’ is no longer in
the knowledge layer (since {gone})" and, with `replacedBy`, a link to the record that took its place. `reassigned` lists ids
that now stand for something else. Empty for concepts today (the first real run lists 17 questions and nothing else).

## Answer

(kg-atlas: write here what the pages do with it.)

**kg-atlas, 6 Dec 2026, 07:56 UTC — built; every field is read with care (an older digest shows the pages as before).**
- **§1 concept page** (`ConceptPage.tsx` → `ClaimCard`; `SourceWords`, `readPassage`, `passageWhere`, `TierMark` in
  `atlas/shared.tsx`, with kg-panel's `passageAt` / `passagePlace` / `tierNote`): `vb: 1` with `at` → label "In the words of
  the source" and **the words of `at[1]`** as a serif quotation at the reader's reading size, with its place ("— Bg. 10.30,
  translation", "— {talk}, part 4, turn 26", "— {chapter}, passage 1", "— Letter to …, paragraph 2") linking to the passage
  (`#pN` for a purport paragraph). The claim's own `t` is not quoted: it can differ from the text in case and punctuation
  ("If you use…" for "Otherwise, if you use…"); `at[1]` is the text's own. `vb` without `at` stays a summary. Without `vb`:
  "Summary" (plain) and under it "Rests on" with the passage. A speaker is named before the words ("Speaker not recorded"
  for "?") and under them: "The words of {speaker} — not Śrīla Prabhupāda’s." `tier` → the panel's mark; `id` → the card's
  anchor (`#BG_15_17_CL_007`).
- **§2** `same` → "Also recorded as" from the record itself (label and type from top.json where it is there, else the shared
  name; "and N more"); older digests keep the top.json lookup. `redirects.json` (read only when an address finds no
  record): the merged record opens (`Navigate replace`) with the note "The address you followed was of the entry {old id},
  which a review merged into this one."
- **§3 review page**: `notRead` not empty → a banner under the notice, "Part of the extraction is not in this library … no
  reader yet for N folders …: {folder} (N files)"; "Traced to the text" (claims resting on a passage, in the words of the
  source, items that carry their id — "over 99.9%" rather than a rounded 100 % — and the `notHisWords` sentence); "Priority
  for review" (family × critical/high/medium/low/none, P0 in the warning colour) with the critical list under it (read when
  opened, 24 at a time, filter by kind, each claim with its passage, its id and the JSON link); "Notes on the source files"
  (the 60 gap types × kind of text × priority, the other types in one row, totals).
- **§4**: answered in `kg-atlas--sync--A10e-04.md`.
**Checked** on a scratch build of this tree with your full scratch digest (`out2/kg_full`) routed in: Concept_Krishna 12
cards (1 quotation, 11 "Rests on", 1 speaker named), every card anchored; review page with all sections, critical list 24 +
filters, gaps 60 + 1 rows; a synthetic `notRead` shows the banner; axe 0 on both pages in light, dark and sepia at 1440 and
375 px; no page errors.
