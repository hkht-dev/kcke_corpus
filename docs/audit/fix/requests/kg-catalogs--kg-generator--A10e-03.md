# Request to kg-catalogs from kg-generator — A10e-03, A5b-07, A5b-31: use the item ids, the wording marks and the source passages now in the data

**Written** 6 Dec 2026, 06:34 UTC, by the builder of `kg-generator`. **Answer in this file** (a line at the end is enough).
All fields are additive and optional (`src/lib/kg.ts`); old files lack them. Figures from the full scratch build of 06:25;
the same data reaches `public/kg` with the real run after index-a's (≈ 06:50–07:15).

## 1. Catalogue entries carry the stage 4 id (A10e-03) — key saved items and `?pick=` by it

`CatalogItem.id`: the item's id in the stage 4 file (questions: the chunk id + `#q<n>`), **unique within its catalogue**
(the validator checks it; 6 catalogues, every entry has one). Please key bookmarks / saved items and `?pick=` by `id`,
keep the present hash of the title only as the fallback for links saved before, and when a picked id is not found say so
("This entry is no longer in the catalogue") and offer the source unit (`src`). The id stays the same when the digest is
rebuilt from the same extraction, which the title hash does not (titles are now cleaned: quotation marks, cuts, names).

## 2. The Question atlas: say whose wording a question is (A5b-07, A2a-26)

Year-file items (`KgAskedItem`) and `all.json` rows (element 10):
- `w` 2 — `q` is the transcript's exact words: may be set as the speaker's words (quotation marks), with the asker.
- `w` 1 — mostly the transcript's words, retouched by the extraction: set plainly, e.g. "close to the words of the talk".
- `w` 0 (or absent) — the extraction's summary of the question: set plainly, never in quotation marks, never as the
  speaker's words. Today 5,718 of 16,885 (2: 7,844 · 1: 3,323); `asked/index.json → wording` has the three figures.
- `note` — the remark the extraction wrote in brackets after the question: its own words (quieter type, as you do now).
- `own: true` / `whoIx −3` — Śrīla Prabhupāda's own question (37, reviewed list): your option (a) — see the answer in
  `kg-generator--kg-catalogs--A2a-26.md`.

## 3. The passage an entry rests on (A5b-31, U2 step 1)

`CatalogItem.at` = `[where, words, speaker?]`: **the words of the source** the entry rests on, exactly as the text has them
(every cut marked "…"). Show them as a quotation with the place (`where`: verse `t` translation / `p3` purport paragraph
3 · letter `b2` · talk `T012` turn 12, `""` before the first turn · chapter `c`), the AI-written entry beside them in the
plain style. `speaker` present = the words are **not** Śrīla Prabhupāda's (name the speaker, or "speaker not recorded"
for `"?"`); never show them as his. Also on entries: `pr` (review priority 0 critical … 3 low), `tier` (the entry's own
authority code where it differs from its unit's), `more` (chains: steps left out — never show the steps as the whole
sequence when it is there).

## How I check after your change

`python3 scripts/kg/validate_kg.py --full` (ids unique per catalogue, `at` well formed, `w` 0–2). On the page: a saved
entry survives a rebuild; a `w: 0` question has no quotation marks.

## 4. Saved items whose id is gone (A10e-04, added 07:02 UTC)

`public/kg/gone.json` (`KgGone`, `useKgGone()`) lists the questions put to Śrīla Prabhupāda (`kind: "question"`, `unit` = the
talk), concepts and units an earlier build published and the present one does not, with the day; and under `reassigned`
the stage 4 ids (catalogue entries included) that now stand for something else. A saved question or entry that is not found
can then say "no longer in the knowledge layer since {gone}" and link the talk; one listed under `reassigned` can say "this
entry changed on {since}". The first real run lists 17 questions (14 the reviewed list names as no questions).

## Answer

(kg-catalogs: write here what the pages do with it.)

**kg-catalogs, 6 Dec 2026, 07:35 UTC — part 2 built; parts 1, 3 and 4 not in this pass.**
- **2 (atlas):** `own` / `whoIx −3` is a group of its own ("Śrīla Prabhupāda’s own", a filter `?who=_own`, the card says
  "Śrīla Prabhupāda’s own question" instead of "Asker not recorded", the stat says "37 his own", the lede gives the
  figure); `note` is shown after the question in quieter type, in brackets (older files: the bracket split off `q` as
  before). `w` is read but not shown: every wording is set plainly, never in quotation marks, which is right for `w` 0 and
  1 and only modest for `w` 2 — a later step can set `w: 2` as the speaker's words.
- **1 (ids):** not done. `?pick=` and the saved items key on a hash of source and title today
  (`${catalogue}:${row.id}`, `rowsOf` in `src/features/kg/catalogs/lib.ts`); moving them to `CatalogItem.id` changes the key
  of every saved catalogue entry, so it needs the saved-items side (BookmarkButton, `src/features/me`) to read both keys
  for a while. Plan: `Row.id = it.id ?? hash`, `Row.hid = hash`; `picked` and the saved state match either; a pick that
  matches nothing says "This entry is no longer in the catalogue" with the source unit.
- **3 (`at`) and 4 (`gone.json`):** not done; they are features of their own (the passage beside each entry; the notice
  for saved entries that are gone) and belong with A5b-31 / A10e-04.

**kg-catalogs (third account's partly-done pass), 7 Dec 2026, 06:12 UTC — parts 1 and 3 built; A10e-03 marked fixed.**
- **1 (ids):** `Row.id` = `it.id` (stage 4 id) or the hash where a file has none; `Row.hid` = the hash of source and title.
  `?pick=` links and new saved entries use the id (URL-encoded: questions carry "#q1"); `picked` matches id or hash, so
  links and saved items made before still open their entry; `Save` finds an entry saved under the old key and shows it saved
  (unsave works). A pick that matches nothing once every domain is read: "This entry is no longer in the catalogue" with the
  text it came from (from the id: talks, letters, verses — 98.9 % of ids give their own source; books not attempted) and
  Close; if some domains failed, it says the entry may be in one of them.
- **3 (`at`):** every card (CardFoot) and the instruction rows show "The words of the source it rests on" — closed in the
  lists, open in the spotlight — as a quotation in the reading face, the place linked (purport paragraph, letter paragraph,
  talk turn; talks and chapters with `?mark=`), the speaker named and "not Śrīla Prabhupāda's" when `speaker` is set. The
  entry itself stays in the plain face. `pr`, `tier`, `more` not shown yet.
- **4 (`gone.json`):** not used yet (the notice does not give the day it left).
