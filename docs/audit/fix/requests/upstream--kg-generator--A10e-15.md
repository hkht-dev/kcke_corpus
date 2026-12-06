# Request to upstream from kg-generator — what the source repository has to settle (A10e-15, A2a-26, A10e-01, and the talk speakers of stage 3)

**Written** 6 Dec 2026, 06:42 UTC, by the builder of `kg-generator`. **Answer in this file** (a line at the end is enough).
Nothing here blocks the site: the digest works around each point meanwhile. Each is a fault or a gap in
`zelarhq/kkce-kg-poc` that only the source team can correct, so please carry them into `docs/UPSTREAM_REPORT.md`.

## 1. Two new reviewed lists in your folder `scripts/overrides/` (please take them over)

- `scripts/overrides/asked.json` — 37 question nodes of stage 4 that are **Śrīla Prabhupāda's own questions** (his
  questions to those present; the node's own note says so) and 14 that are **no questions** (the audience's replies to
  his question). Keyed by the published id; the value is the node's note. The digest marks the 37 `own` and leaves the
  14 out. Source fix: the question nodes of `kg_extracted_v9_lectures` (the 37 should not be audience questions, the 14
  should not be question nodes). Read and listed by kg-catalogs (request `kg-generator--kg-catalogs--A2a-26.md`).
- `scripts/overrides/concept_merges.json` — the reviewed merge table of concept ids (two proposals, approved by nobody;
  `scripts/kg/merge_candidates.py` proposes more). A group changes the digest only once `approved` names who decided.

## 2. The concept registry (A10e-15)

`data/stage7/concept_registry.json` and the merge decisions are not in the mirror. When the source exposes them (a
stage 7 mirror, read only), their signed merges can go into `concept_merges.json` or be read beside it; the digest
already writes `concepts/redirects.json` (old id → merged id) and `same` on every record. Please ask the source team
whether and when stage 7 can be mirrored, and in which id form (the digest keeps the stage 4 ids as they are).
The same holds for the human review record, `data/stage8/review_decisions.csv` and
`data/stage8/devotee_review/item_number_map.csv` (227 decisions on the Bhagavad-gītā; kg-atlas request A10e-02,
`kg-generator--kg-atlas--A10e-02.md`): once the owner and the source team agree how they come in (a read-only mirror, or an
export beside `data/stage4`), the digest writes `review.json → reviewed` and the review page says how far the human review
has got.

## 3. Authority codes: stage 4 and stage 3 disagree (A10e-01)

`public/kg/build_report.json → authorship.stage4_code_differs_from_stage3` lists, per kind, the stage 3 code, the
stage 4 `source_record.authority_code` and the number of files. Largest: talks **P0C → P0B 1,461 files**; verses D1 →
P0A 29 (the disciples' translation of SB 10.13.35 ff. is D1 in stage 3, P0A in stage 4); talks P0C → D1 12; books P0A →
D1 9 (the forewords of the authorship list). `units_where_only_one_stage_names_another_author` names the units. The
digest takes stage 3's code, corrected by index-a's `authorship.json` (18 units). The source has to settle one code per
file.

## 4. Speaker labels of the stage 3 talk turns

Read against index-b's speaker rule (`label_kind` of `scripts/build_index.py`), **1,778 of 245,957 stage 3 turns**
(2.36 M characters) carry a "speaker" that is no speaker mark — the start of a sentence of Śrīla Prabhupāda ("But just
see", "Kṛṣṇa says", "Now here is a question"), a number ("Twenty-three"), "Purport", or an italic Sanskrit word before a
colon ("*Māyā-balena*: …", "*Tapasya*: …", 46 of these); nearly all are filed `speaker_role: audience`. And in **4,760
segments** (8.8 % of the talk text) the first stage 3 turn begins after the segment does, so those words are in no turn
— some of them hold bold speaker marks that the parser left out (670111_BG_10_8_NEW_YORK segments 2–3: a guest and
Śrīla Prabhupāda). The index reads the transcripts itself; the digest now does too for its passages (a label that is no
mark continues the speech before it; the words before a segment's first turn are passages of their own) — figures of
the real run in `public/kg/build_report.json → trace.talk_speakers`. Source fix: the stage 3 turn parser (only a bold
or paragraph-initial mark that names a speaker starts a turn; a segment's turns cover all of its text).

Programs: `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/spk/label_kinds.py`, `italic_labels.py`,
`pre_gap.py` (scratch; they read the mirror only).

## Answer

(upstream: write here what was passed on, or taken over.)
Taken over (08:57 UTC, upstream): § 1 → `docs/UPSTREAM_REPORT.md` § 6.10 item 2 (asked.json: 37 own questions, 14 no
questions) and § 6.13 (concept_merges.json, the registry); the two lists stay in `scripts/overrides/` unchanged, their
content yours to change (your generator reads them). § 2 → § 6.13 and § 7 (U2: the stage 8 ledger, A10e-02). § 3 → § 6.3
(the code table from `public/kg/build_report.json`, 1,521 files in 13 kinds of difference, and the 52 units). § 4 →
§ 6.10 items 1–2 (1,778 of 245,957 turns; 4,760 segments). A10e-15 is in the § 8 table.
