# Hand-back — upstream

**Package:** upstream — one report of everything that has to be corrected in the source repository
(`zelarhq/kkce-kg-poc`, read only), with exact file lists taken by program from the mirrors.
**Owns:** `docs/UPSTREAM_REPORT.md`, `scripts/overrides/**` — except `authorship.json` and `chapter_titles.json`
(index-a's) and `asked.json`, `concept_merges.json` (kg-generator's), which their packages wrote and keep.

## Final run (6 Dec 2026, from 08:47 UTC) — in progress

Folding every `upstream` mark (13 findings in `docs/audit/fix/status/*.jsonl`) and the five requests addressed to this
package (docs-records A10e-13, kg-generator A10e-15, songs A7a-36, sync A10e-04, talks-text A12-01) into
`docs/UPSTREAM_REPORT.md`; every list re-found in the mirror by program (scratch `/tmp/claude-0/s/494554464780/scratchpad/b/upstream/`).
Found on the way: the stage 4 mirror was synced at 08:03 UTC to source commit `3026e50e4` (44 new letter files), so
§ 5 now counts 7,727 files with a local path (was 7,683). `scripts/overrides/**` edits wait for `RELEASE15_CUT`.

## State of the first run: done (6 Dec 2026, about 06:55 UTC) — all three findings marked `upstream`

`python3 scripts/audit/slice.py upstream --open` shows nothing. The coordinator runs this package once more at the
end of the build to fold in what other builders mark `upstream` later (how: last section).

## What was done

| Finding | Status | What |
|---|---|---|
| A1a-15 (high) | upstream | BBD_CH01: 15 words with "of" for "as" on 14 lines of `full_chapter_text`, the same 15 in `chunks[0..2].text` (30 places), and in 2 knowledge files made from it; table with line numbers and the verse each line belongs to in report § 1 |
| A6b-08 (high) | upstream | 63 verse files: 21 whose `translation` holds more than the translation (purport or another passage run in 3, translation split into the purport 2, colophon 7, residue 7, words twice 2), 42 with scanning errors (capital I for l: 26 words in 25 files; other letters: 19 places); report §§ 2–3 |
| A8b-03 (low) | upstream | gs:// addresses in every file of `kg_extracted_v8` (20,301; 101,083 times; 76 key paths counted) and a local path in `extraction_metadata.extraction_cli_version` of every file of `kg_extracted_v10_letters` and `_v10_prose` (7,683); report § 5 — no value written anywhere |

Also in the report: reader-verse's request (A12-07/A12-03, word-for-word texts: § 4, every place checked again by
program; answered in `requests/upstream--reader-verse--A12-07.md`); the source faults of other packages' findings
with exact lists (§ 6: A8b-02 e-mail addresses in 378 knowledge files — file names only; A5a-34 13 chapter titles,
1,008 verse files; A10e-01 18 pieces by other writers under tier P0A; A12-06 17 BG purports and 9 prose chapters ending
with the next chapter's heading; A2b-25 9 cut addressee lists; A7a-16, A10c-21, A2a-26, A6b-09 by reference); the
roadmap items that wait for the source (§ 7: U2 steps 2–3 the review ledger, U5 later stages, U6 songs' stage 4,
U16 (2) the errata list).

### Files written (all mine)
- `docs/UPSTREAM_REPORT.md` — the report (377 lines).
- `scripts/overrides/source_errata.json` — the reviewed list: 92 units, 131 places (file, field, text as the file has
  it, what is meant), 61 with a one-sentence reader note. Built by program (scratch `build_errata.py`) and verified.
- `scripts/overrides/check_source_errata.py` — read only: checks every listed place against the mirror (exit 1 when
  the source has corrected one); `--scan` looks for new faults of the listed kinds over stage 3 (the data check A1a-15
  asked for: a word with "of" whose "as" form is a verse word; capital I for l; lone ḷ; colophon, `TEXT n`, `PURPORT`,
  `\\` in a translation; run-on after a stop; the end of a sentence twice) — `--all` adds the talks; `--status` prints
  the findings marked `upstream` in `docs/audit/fix/status/*.jsonl` as a Markdown table.

### Requests written
- `requests/index-a--upstream--A6b-08.md` — write `public/index/source_notes.json` ({unit: note}) from the list (code
  suggested; about 9 KB) and the type `SourceNotes`.
- `requests/reader-verse--upstream--A6b-08.md` — show the note quietly on the verse page (after index-a); hook line
  for `src/lib/data.ts` suggested.
- `requests/reader-books--upstream--A1a-15.md` — the same on the BBD_CH01 chapter page.
- `requests/docs-guides--upstream--A6b-16.md` — A6b-16 (errata list) is covered by the report and the list; no second
  list in docs/.

### Foreign files touched
- `docs/audit/fix/requests/upstream--reader-verse--A12-07.md` — appended an "Answer" section (the protocol).
- Nothing else. No mirror file, no generator, no `src/` file.

## How it was checked (exactly)
- A1a-15: a scan of all 32,705 stage 3 files (talks included) for a word with "of" where the same word with "as" is
  a word of the verse lines (74,370-word vocabulary from the 20,301 verse files): only BBD_CH01, 30 places. Each
  repaired line found verbatim in its verse file (BG_2_30, 2_14, 2_67, 2_44, 5_29, 2_18). `rg` over `data/stage4`:
  the garbled words are also in `kg_extracted_v10_prose/BBD_CH01_IC_001` and `_IC_003`.
- A6b-08: patterns over every `translation` (and, for capital I, every purport and word-for-word text) of the 20,301
  verse files; full-text word diffs of the 46 translations that differ from their knowledge-file copy (evidence
  `docs/audit/evidence/A6b/stage3_translation_oddities.json`, recomputed from the full texts), each read; prose,
  letters and songs scanned for capital I (none; the letters' hits are run-together words, not this fault).
  Not listed on purpose: the long translations of SB 2.3.2, 5.5.10, 5.9.9, 5.14.1, 6.4.35 (no residue found;
  identical to the knowledge file's copy), SB 4.24.37 (a sentence said twice in the prayer itself),
  "[sac-cid-ānanda-vigraha [Bs. 5.1]]" in SB 5.5.19, 5.19.4, 5.26.39 (a reference inside an editor's bracket, both
  brackets closed), "[The verse read:]" CC Madhya 6.261 (an editor's bracket, not clearly a fault), and quote-mark
  styles (`“ '`).
- A8b-03: every one of the 50,933 stage 4 files parsed, each string value tested, its key path counted (values never
  printed); `rg -l` per folder agrees (20,301; 6,538 + 1,145).
- Every listed place: `python3 scripts/overrides/check_source_errata.py` → 92 units, 131 places, all found, exit 0;
  `--scan` → 73 hits of the listed kinds, 0 not listed, exit 0 (about 60 s); `--scan --all` (talks included) the
  same, 0 not listed, exit 0 (2 min 30 s). The three recount commands of report § 9 give 20,301, 7,683 and 378.
- The source has not changed since the mirrored commits: in the read-only checkout `/home/user/kkce-kg-poc` (head
  `e08b4597e`, 6 Dec 03:43 +05:30) `git diff --stat` against `b25a86038f61` (stage 3) and `4dae31fe7` (stage 4) is
  empty; `cmp` BBD_CH01 identical.
- The report holds no e-mail address, storage address or drive path (grep over the file).

## What was not checked
- The printed books: "meant" is the reading of an obvious fault, confirmed for § 1 by the library's own verse files,
  for the rest by sense (and for most by the knowledge file's copy). The source team should check against the print.
- Scanning errors of the dropped-letter kind ("ca", "ma", "had") were found only where the knowledge file's copy
  differs; where the copy repeats the error they are not found by program. Purports were not compared word by word.
- Whether the storage bucket can be read from outside (outside the network scope; asked of the source).
- The reader note is not on screen yet (it waits for index-a, then reader-verse and reader-books); nothing to test in
  a browser from this package.

## For the coordinator
- Release note: "docs/UPSTREAM_REPORT.md — what has to be corrected in the source repository (sections 1–7), for the
  owner to send to the source team; reviewed list scripts/overrides/source_errata.json and its checker."
- Owner: send the report to the source team (§ 6.1, the e-mail addresses, is critical); decide whether a reader note
  may stand beside a faulty text (requested from index-a / reader-verse / reader-books) — cutting the text is not done.
- Suggested (not built, files not mine): run `python3 scripts/overrides/check_source_errata.py` (1 s) in the release
  checks and `--scan` (60 s) after each sync (`scripts/ops/sync_source.sh`): exit 1 means the source corrected a listed
  place (take it out of the list and the report) or a new fault arrived.
- **The final run of this package:** `python3 scripts/overrides/check_source_errata.py --status` lists every finding
  marked `upstream`; add each one not yet in the report (§ 6 or a new section; exact file lists by program, values
  never written), update the "status" words of § 6, rerun the checker, and update § 8. Scratch scripts of this run
  (`/tmp/claude-0/s/770239987828/scratchpad/w5/upstream`: `build_errata.py`, `report/assemble.py`, `report/tables.py`,
  `a1a15.py`, `a6b08.py`, `a8b03.py`) rebuild the list and the report if the scratch still exists; otherwise edit the
  report by hand.
