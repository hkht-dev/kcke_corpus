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
