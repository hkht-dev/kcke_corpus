# kg-generator — hand-back (running record; kept current while the work goes on)

Package: knowledge-layer generator and its checks — owns `scripts/build_kg.py`, `scripts/kg/**`, `src/lib/kg.ts`,
`public/kg/**` (through the generator).

## State

**In progress** (second builder, from 05:50 UTC, 6 Dec 2026). The first builder was stopped at 05:36 UTC by a usage
limit. It had changed nothing in the repository: all its work is a patched working copy of the generator in the scratch
folder `/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/work/` (`build_kg.orig.py` = the generator as it is
in the tree; `patches/apply1..5.py` turn it into `build_kg.py`), and one full scratch build of it (`out/kg_full`,
`out/full.log`, exit 0, 396 MiB on disk against 241 MiB today). No finding marked by it.

### Judgement of the first builder's working copy (05:50–06:05)
Read in full (2,345 lines of diff). Sound in design and kept, with these corrections (being made now in
`/tmp/claude-0/s/770239987828/scratchpad/w5/kg-generator/work2/build_kg.py`):
1. **Taken out:** "his own question" by rule (wording found only in a turn labelled Śrīla Prabhupāda). On the full
   build it marked 123 items beyond the reviewed list, and many are plainly questions of others whose words the
   transcript puts inside his turn ("Should I go on, Śrīla Prabhupāda?", "Śyāmasundara: What does that mean?",
   "How much does this course of study cost?"). Only the reviewed list (37 items) sets `own`.
2. **Corrected:** the house wording "Śrīla Prabhupāda" was also applied inside quoted stretches that were verified
   as the words of the source — source words are never changed.
3. **Corrected:** a cut at a sentence end carries no mark (fine for AI summaries, A5b-04 allows "a complete thought"),
   but words of the source (citation quotes, claims in the words of the source, questions in the transcript's words)
   must show a cut — they keep the marked cut "…".
4. **Added:** other names of a concept in `concepts/search.json` (kg-atlas request A5a-07), validator, contract.

## Done so far (not yet in `scripts/build_kg.py`; the real run is still to come)

- Corrections 1–4 above made in the working copy; validator extended (`work2/validate_kg.py`): passes on a limited build.
- `src/lib/kg.ts`: every new field added as optional (KgPassage, KgTrace, kgItemId, unit tier/by/byNote, chip mark, part
  more/idp/tier/ps, concept same / claim id-at-vb-tier, search otherNames, ConceptRedirects, catalogue index kinds/years/sample,
  item id/pr/tier/at/more/extraIds, review gaps/priorities/critical, KgReviewCritical, asked w/note/own/people/wording, all.json
  types/people and three row columns, two hooks). Shared type check 06:01: 0 errors.
- `.gitignore`: `public/kg.tmp/`, `public/kg.old/`, `public/pagefind.tmp/` (A10c-05).
- `scripts/overrides/asked.json` (37 of his own questions, 14 replies that are no questions — the first builder's list,
  read again) and `scripts/overrides/concept_merges.json` (two proposed groups, nothing approved) — new files in the
  `upstream` package's folder, as index-a did with authorship.json.
- `scripts/kg/pipeline_doc.py`: describes the per-family allowances. `scripts/kg/merge_candidates.py`: new, proposes
  same-name groups for a person to approve.

## In progress

- 06:13 **ported**: the working copy is now `scripts/build_kg.py`, the validator `scripts/kg/validate_kg.py` (both compile;
  `--limit 40` build into scratch, exit 0, `validate_kg.py --full`: all checks passed).
- 06:20–06:25 **found and fixed (new):** the speaker of a talk passage was taken from the stage-3 turns as they stand. Read
  against index-b's rule (`label_kind` of `scripts/build_index.py`), 1,778 of 245,957 stage-3 turns (2.36 M characters)
  carry a "speaker" that is no speaker mark — a sentence opening ("But just see", "Kṛṣṇa says"), a number ("Twenty-three"),
  an italic Sanskrit word ("*Māyā-balena*: …"); the passage would have named "Māyā-balena" as the speaker of Śrīla
  Prabhupāda's words. And 4,760 segments (8.8 % of the talk text) begin before their first stage-3 turn, so no passage
  could be found there. Now: the generator uses index-b's rule (imported from `scripts/build_index.py`, so the digest and
  the talk pages read speakers alike; a warning in `review.json` if it cannot be loaded); a label that is no speaker mark
  continues the speech before it; the words before a segment's first turn become passages too, cut at the bold speaker
  marks the stage-3 turns left out; they count as his only where the passage before them is his and no paragraph opens with
  a mark-like "Words:" — otherwise "?" (speaker not recorded). Never his words under another name, never another's words
  under his. Counted in `build_report.json → trace.talk_speakers`.
- 06:02 full scratch build of the working copy before that fix (`out2/kg_full`, load average 46–76: map phase 1,222 s):
  compare old and new by program, `validate_kg.py --full`. The real run follows index-a's run (06:28, `--skip kg,sem`).

## Left

All 27 findings to mark; 8 requests to answer (index-a A10e-01; kg-panel A5a-05; kg-atlas A5a-07; kg-catalogs A2a-26,
A5b-02, A5b-15, A9c-04; letters-people A5b-32); roadmap U2 step 1 and its request to kg-panel.
