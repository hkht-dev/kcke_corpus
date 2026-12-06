# Hand-back — upstream

**Package:** upstream — one report of everything that has to be corrected in the source repository
(`zelarhq/kkce-kg-poc`, read only), with exact file lists taken by program from the mirrors.
**Owns:** `docs/UPSTREAM_REPORT.md`, `scripts/overrides/**` — except `authorship.json` and `chapter_titles.json`
(index-a's) and `asked.json`, `concept_merges.json` (kg-generator's), which their packages wrote and keep.

## Final run, third account (from 15:08 UTC, 6 Dec 2026; done 15:13 UTC)

The scratch folder of the second run was lost, so the prepared change was rebuilt from the report, directly in the tree.
The figures of the second run were reproduced exactly.

**Applied:**
- `scripts/overrides/source_errata.json`: the 35 units / 36 places of report §§ 6.8–6.9 added (30 `reference` units:
  9 × `[Bg. 9.59]` → 2.59, 9 × `[Cc. Antya 20.29, Śikṣāṣṭaka 5]` → 20.32, OWTK_CH01, SB_3_29_038, SB_4_24_044,
  SB_4_30_024, SB_1_13_019, SB_1_17_025, CC_MADHYA_24_330 and 5 talks, 720304_CONV_CALCUTTA with two places; 5
  `link-code` units: CC_MADHYA_17_096, CC_MADHYA_22_100, NOD_CH13, NOD_CH35, LCFL_CH02). Every `found` string was taken
  from the file by program; `note` is "" for all, so `public/index/source_notes.json` stays the same (still 61 notes).
  Findings named: A1a-10 (verses, prose), A2a-20 (talks), A4a-31 + U16 (link code). Rebuild script (scratch, rebuilds
  from any list): `/tmp/claude-0/s/341990495187/scratchpad/up/build_add.py <list>`.
- `scripts/overrides/check_source_errata.py`: (a) `--scan` has a `link-code` scan of `translation` and `purport_full`
  of every verse and of every text field (not `chunks`) of the prose, letters and songs: well-formed
  `[[target|label]]` links are blanked (a label may hold one `[..]` and a lone `]`), and then any `[[target|` left open
  or any `]]` with fewer than two editor's brackets open is a hit (one per text). The nested editor's brackets
  `[sac-cid-ānanda-vigraha [Bs. 5.1]]` (SB 5.5.19, 5.19.4, 5.26.39) are left alone. Talks are not scanned for link code.
  (b) `--status --missing`: only the `upstream` findings whose id the report does not name; exit 1 if there is one.
- `docs/UPSTREAM_REPORT.md`: intro "127 files, 167 places" (and the new checker options); § 7 U16 (applied, not
  "prepared"); § 9 step 4 (§§ 6.8–6.9 are now in the list). New mark folded in: **A12-06** is now `upstream`
  (shared-build, was `partly`): § 6.4 heading, § 8 table (14 findings, was 13) and the "marked otherwise" list. Its 17
  BG purports and 9 prose chapters were recounted by program (17 + 9, as listed).

**Checked (exactly):**
- `python3 scripts/overrides/check_source_errata.py --scan` → 127 units, 167 places, all in the mirror; scan 78 hits,
  0 not listed; exit 0 (18 s).
- The new checker on the old list (by import, LIST pointed at a copy) → 92 / 131, 78 hits, NEW = exactly the 5
  link-code units; exit 1. The old checker on the new list → 73 hits, 0 not listed.
- `--status --missing` → 0, exit 0. `--status` → 14 `upstream` findings, all in the report.
- `slice.py upstream --open` → 0. Requests `upstream--*` (6): all already answered; none new.
- The status words in every § 6 heading agree with the last status lines.

**Found, not listed:** `SSR_THE_EXCHANGE_BETWEEN_SRILA_PRABHUPADA_AND_DR_STAAL` `full_chapter_text` has
`[[cc/adi/17/31|[Cc. Ādi 17.31] ] ]]`. The link code is balanced, but the label has a stray `]`. The scan accepts a lone `]`
inside a label so that the figures match the second run's. This is a candidate for § 6.9 at the next run.

**Not done:** `--scan --all` (talks, about 2.5 min) was not run, to keep the machine free for the release.

## Final run (6 Dec 2026, 08:47–09:00 UTC) — done

`docs/UPSTREAM_REPORT.md` now carries every finding marked `upstream` (13; table in § 8) and the source part of every
request to this package and of the findings marked otherwise whose builders named a source fault (§ 8, second list).
All five requests are answered in their files. The source part of each finding is in a section:
- § 6.6: letters-people's 78 split letters, and DWIVEDI's enclosed letter (A12-10, A2b-24).
- § 6.7: 61 + 1 run-on places (A4a-31).
- § 6.8: shared-text's A1a-10 and A1a-11 and talks-text's A2a-20 references.
- § 6.9: link code (A4a-31, U16; a whole-collection scan found exactly fidelity's 4 places plus LCFL_CH02).
- § 6.10: talks-text's transcript faults and kg-generator's speaker labels.
- § 6.11: 149 recordings in two files. 138 pairs share segment ids, recounted by program, and 11 more were found by
  their text (A10c-21, A3b-03).
- § 6.12: songs (A7a-16, A7a-36, A7a-17, A7a-19).
- § 6.13: prompt stamps, id maps, the registry and copied text (A10e-07, A10e-04, A10e-15, A6b-09).
- § 6.3: index-a's A10e-01, now with the stage 3 / stage 4 code table. § 6.2: A5a-34. Both with their status and what
  the app does.
- § 7 U5: the pastime figures, corrected to the source's current intake report (16,564 chapter files in 108 books,
  25,518 episodes, at `de5f924fa`; docs-records' 19,106 / 83 is superseded there).

The at-a-glance table has a row per subsection.

**Found on the way:** the stage 4 mirror was synced at 08:03 UTC to source commit `3026e50e4` (44 new letter files).
The report's header, § 5, § 8 and § 9 now give 7,727 files with a local path (was 7,683), and A8b-03 is re-marked
with the new count. The source checkout at `de5f924fa` has no change to `data/stage3` or `data/stage4` since the
mirrored commits.

**Checked:**
- Every quoted string of §§ 6.8–6.10 was found in its file by program (`find_places.py`).
- The 78 + 1 letters exist and each has a `postscript`. In 44 of the 78 the `postscript` holds more words than
  `body_text`; in 13, `body_text` has fewer than 15 words.
- The place run-ons were found by program: 61, all on their place's page in `places.json`.
- The 138 shared-id pairs are the same as the index's `duplicatePairs` minus its 11 text-found pairs.
- 123 "Song_" subtitles (103 obeisances) and 940 stanzas with `extracted: false` were recounted.
- Prompt fields were counted over the `extraction_metadata` of all 50,977 stage 4 files.
- `rg -l` gives 20,301 / 7,727 / 378.
- `check_source_errata.py`: 92 units, 131 places, exit 0. `--scan`: 73 hits, 0 not listed, exit 0.
- No e-mail address, storage address or path value is in the report (grep).

**Not checked:** the talks-text and kg-generator counts of § 6.10 items 1–2 (1,158,346 words; 1,778 turns; 4,760
segments) are the builders' own and were not recounted. The empty bold runs recount at 221 in 116 parts of 74 talks
(talks-text: 224 / 118 / 72); the report says "about". Nothing against the printed books.

**Prepared, not applied (`RELEASE15_CUT` did not appear by 09:00 UTC; the scratch was lost — rebuilt and applied in the third run, above)** — in `/tmp/claude-0/s/494554464780/scratchpad/b/upstream/overrides/`:
- `source_errata.json`: the real list plus the 35 units / 36 places of §§ 6.8–6.9, with kinds `reference` and
  `link-code`, no reader note (so `public/index/source_notes.json` does not change). It is built by
  `../build_errata_add.py` from the real list, so it is safe to rebuild it after any change.
- `check_source_errata.py`: the real checker plus (a) a `link-code` scan in `--scan` (broken `[[…]]`; nested editor's
  brackets such as `[Bs. 5.1]]` are left alone) and (b) `--status --missing` (the `upstream` findings the report does
  not name).
- Tested with `../run_new_checker.py`. The new list gives 127 units, 167 places, exit 0, and `--scan` 78 hits, 0 not
  listed. The new checker on the old list names exactly the 5 link-code units as NEW. `--status --missing` gives 0.
- To apply after the cut: `cp` both files over `scripts/overrides/`. Then change the U16 line of report § 7 ("prepared
  for that list") and the intro's "92 files, 131 places" to 127 / 167. The index sees a changed list (its notes stay
  the same).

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
