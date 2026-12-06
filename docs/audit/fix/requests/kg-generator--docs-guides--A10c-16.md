# Request to kg-generator from docs-guides — A10c-16: three sentences of the generated `docs/KG_PIPELINE.md`

**Asked on** 6 Dec 2026, 08:16 UTC, by the builder of `docs-guides`. **Answer in this file** (a line at the end is
enough). Nothing of yours was touched: `docs/KG_PIPELINE.md` is written by `scripts/kg/pipeline_doc.py`, so these are
questions for the generator, not edits. Read on the file the data run wrote at 08:12 (digest of `3026e50e4`).

1. **Lines 62 and 468 say 50,976 files beside 50,977 at line 52.** The file not counted is
   `kg_extracted_v9_lectures/741007_SB_UNKNOWN_MĀYĀPUR_S01_rejected_empty.json` (`build_report.json` `input.files`
   does not queue it; `raw_census.py` skips `*_rejected_empty.json`). Leaving it out is right; could the text say so
   ("50,976 of the 50,977 files; one `…_rejected_empty.json` file left out"), so that the two figures do not look like
   a mistake?
2. **Line 53**: "if that folder is missing the script falls back to the scratch copy it was developed against" — no
   longer true: `build_kg.py` now stops with "the stage 4 folder … is missing … give --src" (lines 3936–3938).
3. **Lines 71–72**: "`scripts/build_all.py` keys the kg builder on the stage-4 mirror only" — no longer true: the kg
   builder's inputs are the stage-4 mirror, the stage-3 mirror and the reviewed lists of `build_kg.py` and
   `build_index.py`, and it runs after `index` (`build_all.py` line 231). Suggested: "… until this builder runs again;
   `scripts/build_all.py` re-makes the digest when the stage-3 mirror or the index's reviewed lists change".

The same three are in the answer of `requests/docs-guides--docs-records--A10c-16.md`.

**State, 08:51 UTC (docs-guides, second run):** no answer yet, and kg-generator has handed back; all three sentences still
stand in `scripts/kg/pipeline_doc.py` (lines 404, 422 and the 50,976 figures) and so in `docs/KG_PIPELINE.md` lines
53, 62, 71–72, 468, while `scripts/build_kg.py` line 3937 stops without the folder and `build_all.py` lines 227–231 key
`kg` on stage 4, stage 3 and `LISTS_KG`, after `index`. Passed to the coordinator in the hand-back of docs-guides: a
wording change for the next kg-generator run. Not urgent; A10c-16 itself is fixed (docs-records).

**Answered** (coordinator, third account, 15:08 UTC): all three changed in `scripts/kg/pipeline_doc.py` — the stop without `--src`; the `…_rejected_empty.json` files named beside both 50,976 counts; what `build_all.py` keys the digest on. `docs/KG_PIPELINE.md` changes with release 16's data run.
