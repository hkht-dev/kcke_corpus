# A6b — coverage and mirror data, checked by script

Reviewed commit `4274632bd` (`/home/user/kcke_corpus`), server `http://127.0.0.1:4912`; documents re-read at releases
11–14 (`S/src-new/`, `S/docs-r14/`): no data file, mirror, generator, sync script or coverage page changed, and my five
tracker rows (15.1, 15.2, 15.7, 17.4, 12.7) have the same text at `1814c1f3c`. Nothing was written into any of the
three repositories. Evidence folder: `S/agents/A6b/` (called `E` below).

## (a) What was checked, and how to run it again

All scripts are read-only against the repositories and write only next to themselves. Run them from `E`.

| Script | What it does | Run | Result files |
|---|---|---|---|
| `scan_all.py` | reads every stage 3 file (32,705) and every stage 4 file (50,933) once: size, git blob id, SHA-256, parse state, ids and parts, 22 content counts, verdict, version, model | `nice -n 10 python3 -B scan_all.py --jobs 2` (5 min) | `scan_stage3.jsonl`, `scan_stage4.jsonl` |
| `check_mirror.py` | mirrors against the source by git objects at the recorded commits and at the source head; the two SHA-256 lists; the SOURCE records; `files.json`; what the source holds beyond the mirror; staleness | `python3 -B check_mirror.py` (needs the scan) | `mirror_report.json`, `check_mirror.log`, `lstree_*.txt`, `quarantine_4dae31fe7.txt` |
| `check_coverage.py` | independent recount (does not import the builder) of the status of all 32,705 texts and 53,532 parts, compared with `summary.json`, the five rows files, 495 detail shards, `missing.json`, `orphans.json`; 300 random texts re-read from disk; the reverse (every stage 4 file linked or explained); the 44 letters against the source at both commits | `python3 -B check_coverage.py` | `coverage_report.json`, `coverage_findings.txt`, `check_coverage.log`, `missing_letters.txt` |
| `check_coverage_extra.py` | group sets, dates, models, lack lists of the tables | `python3 -B check_coverage_extra.py` | `coverage_extra_report.json` |
| `check_links.py` | 500 random texts with a knowledge file (seed 4912) → every file through the app address `/corpus/stage4/…`: status 200 and same bytes; the 30 oddest ids of each collection; negative controls; writes the list for the browser | `python3 -B check_links.py` | `links_report.json`, `pages_todo.json` |
| `check_links_special.py` | every stage 4 file whose name has a dot or a diacritic (4,017) through the app address | `python3 -B check_links_special.py` | `links_special_report.json` |
| `pages.cjs` | Playwright, 1440 × 900, dark, one page at a time: 350 pages `/stage4/:kind/:id` (200 random + 30 odd per collection): status badge against the tables, notice, parts, link to the text, the text page, Back | `nice -n 10 timeout 3300 node pages.cjs --shots` (resumes) | `pages_result.jsonl`, `pages.log`, `shots/` ; summary `python3 -B summarize_pages.py` → `pages_summary.json` |
| `pipeline_figures.cjs` | reads the figures off `/pipeline`, `/pipeline/<collection>`, home and a few verse pages | `nice -n 10 timeout 900 node pipeline_figures.cjs` | `pipeline_text/*.txt`, `shots/*.png`, `pipeline_figures.log` |
| `retest_card.cjs` | retry with a long wait: the line "Knowledge file: …" on a letter and a talk page, reviewed build and newest build | `nice -n 10 timeout 200 node retest_card.cjs` | `retest_card.json`; also `retest1-4.jsonl` (pages.cjs `--only`) |
| `check_verse_text.py`, `check_stage3_translation.py` | does each verse's knowledge file belong to that verse: translation and IAST of all 20,301 pairs | `nice -n 10 python3 -B check_verse_text.py` (3 min) | `verse_text_report.json`, `stage3_translation_oddities.json`, `stage3_translation_patterns.json` |
| `check_build_state.py` | recomputes the builder keys of `public/index/build_state.json` | `python3 -B check_build_state.py` | prints |
| project script | `PYTHONDONTWRITEBYTECODE=1 PYTHONPYCACHEPREFIX=E/pycache python3 -B scripts/verify_mirror.py --jobs 2` (run in the repository; `-B` so that no `scripts/__pycache__` appears — checked afterwards: none) | | `verify_mirror.log` |
| `write_results.py` + `results_extra.py` | write the findings, matrix and connections files | `python3 -B write_results.py` | the result files |

## (b) Design rules R1–R12 (my area is data; screens seen only at 1440 px, dark: 350 knowledge-file pages and the coverage pages)

| Rule | Verdict | Evidence |
|---|---|---|
| R1 width | pass | knowledge-file pages are wide like `/pipeline` (`shots/stage4_*.png`); no side scroll on any of 350 pages (`pages_summary.json` → `side_scroll: []`) |
| R2 colour | n.a. | not judged by script; A6a and A9d judge the coverage pages |
| R3/R4 headings | fail (small) | h1 comes through `PageHeader`, but 30 of 350 knowledge-file pages name the text differently from its reading page — three with the raw id as h1 (`BG_FOREWORD_DIMOCK`), two joined verses without their range, 'Īśo 0' — A6b-12 (`pages_summary.json`) |
| R5 cards | n.a. | not judged |
| R6 buttons | n.a. | not judged |
| R7 selected state | n.a. | not judged |
| R8 AI notice | pass | the notice is present on all 350 knowledge-file pages (`pages_summary.json` → `notice_missing: []`) |
| R9 measure | n.a. | no running text in my area |
| R10 stat tiles | pass | the twelve figures of a page come from the tables and equal the files (`pages_result.jsonl` field `stats`, compared with the scan for the 22 counts by `check_coverage.py`) |
| R11 charts | n.a. | not judged |
| R12 phones | n.a. | not tested at phone width (A6a, A13) |
| Names (`/pipeline` = "Extraction coverage") | pass | breadcrumb and title of all 350 pages read "Extraction coverage"; badges read "Has a file / Waiting / Not planned" |

## (c) Accessibility notes
Only what the script saw: every knowledge-file page has exactly one h1 and a document title of its own
("<text> · Extraction coverage — Vāṇī Atlas"); the status is a word, not only a colour; the error and not-found states
were not triggered by any of the 350 real ids. Keyboard, screen reader and contrast were not tested here (A9b, A6a).

## (d) Figures measured (all by reading every file; the report may quote them)

**Mirrors.** Stage 3: 32,705 files, 675,159,034 bytes; every file has the git blob id of the same path at
`zelarhq/kkce-kg-poc@b25a86038f61` (0 missing, 0 extra, 0 different); 32,705 SHA-256 lines verify. The source folder
has 33,827 files: the other 1,122 (23,219,345 bytes) are `lectures/_archive` (1,119) and `_repair_backup` (3), left
out on purpose. Stage 4: 50,933 files, 5,964,768,577 bytes (verses 20,301 / 2,014,028,974; talk segments 22,949 /
2,987,848,941; letters 6,538 / 752,928,870; book-chapter chunks 1,145 / 209,961,792); every blob id equal at
`4dae31fe7d87`; 50,933 SHA-256 lines verify; the source has 20 more entries (`_quarantine`: 19 JSON + README,
2,322,011 bytes). `scripts/verify_mirror.py`: OK for both (5 s and 49 s). All seven builder keys in
`build_state.json` are current.

**Staleness.** Source head `6559a3b51` (5 Dec 2026 23:53:55 UTC; the head of the local clone `/home/user/kkce-kg-poc` as last fetched at 00:13:41 UTC on 6 Dec — a reviewer may not fetch, so anything pushed to the source later is not seen here): 9 commits after the stage 3 commit and 2 after the
stage 4 commit, none touching `data/stage3` or `data/stage4` (tree ids equal at head). `git diff --stat
b25a86038..HEAD -- data/stage3 data/stage4`: 17,913 files changed — all stage 4, all already mirrored;
`4dae31fe7..HEAD`: nothing. HANDOFF's statement that `e08b4597e` changed reports and registry only is true (4 paths).
The head commit (90 paths, all under `reports/`) came after the watch stopped at 23:32.

**Coverage** (recount = tables). 31,095 of 32,705 texts complete (95.1 %), 0 partly, 1,610 without; parts 51,757 of
53,532. Verses 20,301 / 20,301. Talks 3,854 / 3,854 (23,773 segments = 22,948 distinct files; 138 second copies of a
recording, 143 talks linked through older segment ids). Letters 6,538 / 6,582 — 44 waiting (November 1974: 3, December
1974: 30, January 1975: 1, May 1975: 10; list in `E/missing_letters.txt`), none with a file in the source at
`4dae31fe7d87` or at head. Book chapters 402 / 402 (1,145 chunks, 12 split parts). Songs 0 / 1,566 (19 marked not to
be extracted; 1,731 chunks expected). Every one of the 50,933 stage 4 files is accounted for: 50,932 linked as parts
(825 talk files serve two stage 3 files), 1 stray file (`…MĀYĀPUR_S01_rejected_empty.json`) listed and explained on its
talk's page; 0 unlinked, 0 unparseable. Empty extractions: 63 talk segments, 14 chunks, 3 letters (+ the stray). 131
files lack standard sections. 51,755 of 51,757 linked files state their part id in the first id field; 2 talk files
state it without diacritics (documented). Knowledge units in `public/kg/unit`: 30,957 = 31,095 − 138.

**Review state in the files.** `requires_review` 50,932 of 50,933; ready for staging 40,650; ready for the canonical
graph 0; senior review 35,923; letter verdicts PASS 3, PASS_WITH_WARNINGS 6,485, NEEDS_REVIEW 33, NON_EXTRACTABLE 1,
unknown 16. Contents: 292,499 chunks, 539,853 concepts, 342,913 key points, 747,289 relationships, 84,226 citations,
16,993 questions, 33,968 analogies, 34,115 views answered, 106,664 instructions, 54,614 stories, 39,831 processes,
375,775 Sanskrit terms.

**Tables.** `public/index/stage4`: 503 files, 11,540,093 bytes, generated 2026-12-05T21:10:23Z from `4dae31fe…`;
`summary.json` 120,594; `letters.json` 717,011; `missing.json` 60,032; `orphans.json` 20,046; 495 detail shards
8,542,341 bytes (median 7,890, largest 184,912).

**Links.** 500 random texts → 736 files, all 200 and byte-identical (84,279,083 bytes); 4,017 files with a dot or
diacritic in the name, all 200 and identical; negative controls (would-be files of waiting letters, invented names,
`_quarantine/README.txt`, `../SOURCE_stage4.json`) all 404. 350 knowledge-file pages on screen: 350 with the right
badge (Has a file 294, Waiting 48, Not planned 8), the notice and the right number of parts; the link to the text
and Back worked on all (see (e) for the one entry that was retried).

**Verse text inside the knowledge files.** Translation identical 19,613; differing only in quotes or dashes 262; only
in punctuation, capitals or diacritics 380; close 36; partly alike 9; different 1. Transliteration identical 20,188.
No knowledge file belongs to another verse.

**Sizes.** See `E/sizes.txt`: stage 3 675,159,034 bytes (700 M on disk); stage 4 5,964,768,577 bytes (5.7 G on disk;
"5.56 GB" in the page's 1024-based units); `public/index` 71,743,778 bytes in 3,574 files (of which `sem` 23,533,551
in 286); `public/kg` 214,381,167 bytes in 31,490 files; `public/pagefind` 101,318,676 bytes in 11,530 files; `.git`
917 M (pack 883.94 MiB, 147,623 objects; the clone is shallow, 50 commits); 130,611 tracked files.

## (e) Not checked, and why
- GitHub: whether the two workflows run (row 17.4) and the size of a full clone (row 12.7) — no access from here.
- The live site: not opened by me (shared results in `S/shared/live/`); how the real host treats page addresses that
  contain dots (`…WASHINGTON_D.C.`) is therefore unknown — the QA server serves them.
- Phone width, light and sepia themes, keyboard and screen reader on the coverage pages (A6a, A9b, A13).
- Stage 4 files are parsed and counted, not judged for the quality of their content.
- The personal contact values inside 378 stage 4 files (A8b-02) and the authority codes of ten forewords (A10e-01)
  were found by others; not repeated here, and nothing in my files quotes such a value.
- Page checks that were retried or are open are listed at the end of this file.

## (f) Five best ideas (also as findings)
1. A6b-13 — a validator for the coverage tables in the build and the release (draft exists: `check_coverage.py`).
2. A6b-16 — an errata list for the source from the stage 3 ↔ stage 4 text comparison (46 verses).
3. A6b-15 — a "waiting" watch: when the source was last looked at, and a notice when a waiting text gets its file.
4. A6b-14 — say on the coverage page what the source holds that is not mirrored, for both stages.
5. A6b-17 — per-file provenance (SHA-256, source commit) on the knowledge-file page.

## On the screen (1440 px, dark; `E/pipeline_text/*.txt`, `E/shots/pipeline*.png`)
`/pipeline` reads: "31,095 of the 32,705 texts have theirs; 1,591 are waiting" · 95.1 % · knowledge files 50,933,
"5.56 GB in all" · waiting 1,591 = "44 letters · 1,547 songs" · not planned 19 · verses "all 20,301" · talks "all 3,854
(23,773 segments)" · books "all 402 (1,145 parts)" · letters "44 in all, all between November 1974 and May 1975"
(3, 30, 1, 10 by month) · per collection: parts found 20,301 / 23,773 / 6,538 / 1,145 / 0, stage 4 files 20,301 /
22,949 / 6,538 / 1,145 / 0 · "50,932 of 50,933 files are flagged as requiring review; 0 are marked ready for the
canonical graph" · "40,650 ready for staging · 35,923 ask for senior review" · quarantined 19, unexpected names 1,
id disagreements 2, alias twins 138, empty files 81, lacking sections 131 · 3,307 self-named models.
`/pipeline/letters?st=missing`: "6,538 of the 6,582 letters … 44 are waiting", 99.3 %, 718.0 MB, "44 of 6,582
letters". `/pipeline/verses`: 20,301 of 20,301, 1.88 GB. `/pipeline/lectures`: 3,854 of 3,854,
22,949 files, 2.78 GB. `/pipeline/prose`: 402 of 402, 1,145 files, 200.2 MB. `/pipeline/songs`: "None of the 1,566
songs has its knowledge file yet: 1,547 are waiting, and for 19 none is planned." Every one of these figures equals the recount from the files. The AI notice stands on every page.

## The 44 letters that wait for their knowledge file
None has a file in the source at `4dae31fe7d87` nor at the head `6559a3b51`; the only paths in the source tree that
contain these ids are their 44 stage 3 files. On screen they read "Waiting" (6 of them were opened: all "Waiting", and
the letter page of one says "Knowledge file: not extracted yet").

`LTR_19741126_ATTORNEY_GENERAL_S_DEPAR_001`
`LTR_19741128_GOPALA_KRSNA_001`
`LTR_19741128_JAYATIRTHA_001`
`LTR_19741202_JAYADVAITA_001`
`LTR_19741202_SUDAMA_001`
`LTR_19741203_MADHAVANANDA_001`
`LTR_19741203_RAMESVARA_001`
`LTR_19741204_MADHUDVISA_001`
`LTR_19741204_MADHUDVISA_002`
`LTR_19741208_AMEYATMA_001`
`LTR_19741208_HANSADUTTA_001`
`LTR_19741208_RADHAVALLABHA_001`
`LTR_19741210_NAVAYOGENDRA_001`
`LTR_19741212_GOPIJANAVALLABHA_001`
`LTR_19741212_SAURABHA_001`
`LTR_19741215_BHAKTA_MARK_001`
`LTR_19741216_BHAKTA_LANCE_001`
`LTR_19741216_RSABHADEVA_001`
`LTR_19741216_S_K_ROY_001`
`LTR_19741217_SRI_MOHAN_MAZUMDAR_001`
`LTR_19741219_VIPINI_001`
`LTR_19741221_HRDAYANANDA_001`
`LTR_19741223_DR_GHOSH_001`
`LTR_19741223_SRI_RAGHAVA_CHARYULU_001`
`LTR_19741225_YADUBARA_001`
`LTR_19741227_HRDAYANANDA_001`
`LTR_19741227_PARVATI_001`
`LTR_19741228_JAGADISA_001`
`LTR_19741228_UDDHVARETA_001`
`LTR_19741229_MANDAKINI_001`
`LTR_19741230_AGENT_OF_CENTRAL_BANK_OF_001`
`LTR_19741231_GURUKRPA_001`
`LTR_19741231_PANCADRAVIDA_001`
`LTR_19750101_MR_S_T_ASNANI_001`
`LTR_19750502_MAHAMSA_001`
`LTR_19750504_AKSAYANANDA_DHANANJAYA_001`
`LTR_19750507_DR_CHANNA_REDDY_001`
`LTR_19750509_PAVANADEVA_001`
`LTR_19750510_AKSAYANANDA_DHANANJAYA_001`
`LTR_19750510_PRANAVA_001`
`LTR_19750511_DINESH_CANDRA_SARKAR_001`
`LTR_19750511_JAMUNA_001`
`LTR_19750511_MR_PUNJA_001`
`LTR_19750511_SWAMI_SACHCHIDANAND_BHAR_001`

## Retries and open points
- `/stage4/l/760706_CONV_WASHINGTON_D.C._B` → "Read the talk": in the long run the talk page was sampled while it
  still said "Loading transcript…" (the machine was at load 35). Tried again three times (click path on the reviewed
  build and on the newest build `:4931`, and a direct load): the talk opens with its title, 52,373 characters and the
  knowledge-file line each time. Timing of my script, not a defect.
- `/letters/LTR_19671128_NANDARANI_001`: the line "Knowledge file: extracted · 9 concepts · File and status" was not
  yet there when sampled (once on each build); with a wait it is there on both builds (`retest_card.json`). Timing.
- Four title pages of books (`NOD_TITLE`, `BBD_TITLE`, `EJOP_TITLE`, `EKC_TITLE`) were flagged by my own threshold
  ("fewer than 400 characters"): their text is the title only, in stage 3 too. Not defects.
- Seen once, not reproduced, outside my area: on `/letters/LTR_19751121_SVARUPA_DAMODARA_001`, after going Back
  quickly, the console logged "Vāṇī Atlas caught the following error during render TypeError: Cannot read properties
  of undefined (reading 'default')" with two chunk requests aborted (`recipients-*.js`, `useQueries-*.js`); the page
  itself was right. Entry in `pages_result.jsonl`. Not written as a finding (one sighting in 350).
- A first version of finding A6b-08 named `CC_MADHYA_16_244`; on reading the file that verse is sound (its purport
  merely begins with the words of the translation). It was taken out; the ten verses now named were each read.

## Overlaps with neighbours (not repeated, or cross-referenced)
- Withdrawn as fully covered: A6b-06 (docs/KG_PIPELINE.md describes the digest before the last one: A5a-14,
  A10c-15) and A6b-10 (the stage 4 sync history is on no screen: A6a-03, A10b-21). The ids are left unused.
- Cross-referenced in the title: A6b-01 (A6a-08), A6b-05 (A10c-01), A6b-11 (A10c-16, A10d-18, O-08), A6b-15
  (A10c-26, A6a-35). A6b-02 concerns rows 15.1, 15.2, 15.7 and 17.4, which no other reviewer judged.
- Agreement with facts recorded by others: 378 stage 4 files carry a personal contact value in the field
  `input_file_supplied_by` (A8b-02) — the mirror is byte-identical to the source, so the values came with the source;
  my own count agrees: 378 files, 2 distinct values (verses 31, talk segments 299, letters 18, book chunks 30) —
  `E/contact_field_count.txt` holds numbers only, no value. Ten forewords by other people carry authority
  P0A in stage 3 (A10e-01) — not examined by me. `BG_FOREWORD_DIMOCK`, whose knowledge-file page shows the raw id
  as title (A6b-12), is not one of them: its stage 3 file names its author and carries authority A1. Mirror lag against the source is 0 (A10e): confirmed by tree ids at the source head.
