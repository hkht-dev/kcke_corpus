# index-b — hand-back

Package: index generator — talks, Q&A, letters, people, graph (`scripts/build_index.py` those parts; `scripts/build_graph.py`).
Builder 2 (took over at 05:49 UTC from builder 1, stopped 05:36 UTC by a usage limit; its edits are in commit 22a5f58).
Scratch: `/tmp/claude-0/s/770239987828/scratchpad/w5/index-b` — private copy `build_index.py`; outputs `out0` (before
the build), `out3` (talk rules), `out4` (all of index-b's changes), `out5` (the real file of 06:26 merged with them:
its `lectures.json`, `letters.json`, `people*`, `qa/`, `xref/` byte-identical to `out4`), `g5` (`build_graph.py` on
`out5`); checks in `b2/`: `qa_vs_page.mjs` (every Q&A row against the talk page's own `parseTalk`, bundled from
`src/features/lectures/lib.ts`), `qa_isq.mjs` (rows the Q&A page would leave out), `verify_qa.py` (the findings'
examples), `post_run.py` (per year, citations, kinds, letters, people, graph), `check_toslugs.py` (letters-people's
check of A2b-04), `cmp_shares.py` + `page_shares.mjs` (words under each speaker, index against page), `slugmap.py`
(published people addresses kept or moved), `moved.py` (gone addresses and the same person's page now),
`marks_after.py` (the status lines of the checked findings).

## Partly-done pass (third account, from 05:45 UTC, 7 Dec 2026) — A2b-33 closed

Scratch `/tmp/claude-0/s/341990495187/scratchpad/b6/gidx` (build_graph.py run on a copy of public/index).
- **A2b-33 fixed** — `scripts/build_graph.py` writes `network/people.json → letterLinks` (recipients of the same letter,
  ≥ 2 letters, the shape and order of `links`; 248 ties today, Gurudāsa–Yamunā 19 — recounted from letters.json: equal;
  `nodes`, `links` and every other file identical). The network page (home-journeys-network) already offers "written to
  together" and uses `letterLinks` as its stand-in. `/letters` gained the switch "Addressed to several (319)"
  (`?several=1`; small edit of letters-people's `LettersExplorer.tsx`). The Recipient picker counts from toSlugs.
- **For the coordinator's data run:** `scripts/build_graph.py` changed (graph STALE, about 1 s).
- Still open from the "Left" list below (not findings of this pass): speaker addresses with initials or French titles
  ("M.", "Mlle", "C.", "P. J.") and the two places of the speaker rules (`parseTalk` / `talk_turns`).

## Second run — builder 4 (third account), from 15:07 UTC

Builder 3's private copy (`/tmp/claude-0/s/494554464780/…`) was lost with its account like builder 2's; nothing of
the port was in the tree (no `talk_kinds.json` / `recipient_kinds.json`, `scripts/build_index.py` as of 14:58).
Builder 4 rebuilds the port **directly in the real `scripts/build_index.py`** (complete Edits, `py_compile` after each)
and in `scripts/overrides/`, so that the coordinator's saves keep it. Scratch (checks and outputs only):
`/tmp/claude-0/s/341990495187/scratchpad/index-b/`.

### State — 15:18 UTC: all 8 changes in the real file (compiles); waiting for RELEASE15_CUT for the scratch run

Done in `scripts/build_index.py` (complete Edits, `py_compile` after each) and `scripts/overrides/`:
1. `_MARK_REPAIR` = talks-text's `clean()` of now (`src/features/lectures/lib.ts` line 394), all 9 rules in its order;
   JavaScript's `\s`/`\S` as `_JS_WS`, `\b` as `(?![A-Za-z0-9_])`, `\p{Lu}`/`\p{Ll}` as classes built from
   `unicodedata` (`_category_class`). Checked on the examples of the comment (the same output as the page's rules).
2. A2a-09 `talk_title()`: 52 titles of today's `lectures.json` take the restored form (15 file-name forms, 37
   proofreading placeholders); the source's title is `ts` on the row; `build_report.json → lectures.titlesRestored`.
3. A2a-08: title rules after the file code (`KIND_BY_TITLE_ANY`, `KIND_BY_TITLE_LATE`; 45 of today's 411 "Class" files of
   the conversation collection) + the reviewed list `scripts/overrides/talk_kinds.json` (13: the 6 of builder 3 —
   Sai Baba article now `discussion` — and the 7 song/kīrtana files with shared-text's new kinds `song`, `kirtana`,
   answered 09:24); `TALK_KINDS` = the keys of `CAT_LABEL`; problems → `lectures.kindsReviewedList`. Expected 58 kind
   changes (45 + 13; builder 3 had 52 before the seven).
4. A10b-34 / A2b-25: `person_parts` drops the cut last name of a list cut by "..."; `_name_like` takes "Title Name"
   (a title alone or letters after a name — "Mr.", "M.A.", "MBBS. DTM" — is no name); `cut_list_more()` completes the
   cut name from the address, reads on after "TO:" where the address repeats the list, takes "Name (legal name)" names,
   else (as before) the address names known elsewhere. On the four letters: MUKUNDA 28, JANAKI 21, RAMESVARA 12,
   NALINIKANTA 13; on `letters.json → to` 8 strings split otherwise than before (Kimmel, "Dr. Singhal, Mr. Saraf, …").
5. One `who` per `whoSlug` (the spelling the transcripts use most; with diacritics first) — `qa.askerSpellingUnified`.
6. A2b-14: `kind` on people pages from `scripts/overrides/recipient_kinds.json` (reviewed again: 141 pages of today's
   index — office 79, group 54, document 4, unknown 4 incl. "Sir"; to be checked against the new pages in phase 2);
   `figures.persons`; `build_report.json → people.notPersons`.
7. A9c-08 `time_files()`: days/, onthisday/, counts.json, timeline.json in the agreed shapes; `nt` (=`transcript_note()`,
   16 files of today's mirror) on the talk rows; `manifest.timeFiles`.
8. A9c-02 `reading_files()`: xrefstubs/ beside every xref shard, lectures/y/ and letters/y/ (1947–1977 + undated);
   `manifest.xrefStubs` / `.yearFiles`; `build_report.json → readingFiles`.
A run over a 172-file sample of the mirror (`…/index-b/mini/`, 1.2 s) writes every new file and field as intended.

### Phase 2 done by the coordinator (third account), 7 Dec, 03:40 UTC — package handed back

The scratch run and both checks gave every expected figure: 52 titles (`ts`), 58 kind changes, MUKUNDA 28 / JANAKI 21 /
RAMESVARA 12 / NALINIKANTA 13 people, qa 15,661 with 0 slugs under two spellings, days 3,291 + 14 partial, onthisday
366, timeline 10,237, /today?md=03-12 7 + 1 + 11, xrefstubs 16, `nt` on 16 rows, year files add up to the lists,
graph 525 people / 2,459 links, 0 errors; reviewed lists 13 and 141 entries, 0 problems; persons 2,212 of 2,353. The
real data run for release 16 (`build_all.py` under the lock; index, graph, kg, sem, kgdoc) passed `validate_sem
--current`, `validate_kg --full` and `build_all.py --check`. Marked: A2a-08, A2a-09, A10b-34, A2b-14 fixed; A2b-25
upstream. Step 4 (`isQuestionRow` over every row) is covered by the release's flows on the new data.

### Stopped at 16:11 UTC — phase 1 done; phase 2 (scratch run + checks) not started: no "RELEASE15_CUT" arrived

Waited 15:18–16:11 UTC (release 15's flows ended about 15:40; the machine idle since). Nothing of the port is in a
scratch folder only: everything is in `scripts/build_index.py` and `scripts/overrides/{talk_kinds,recipient_kinds}.json`
(in the coordinator's saves since 15:27). No finding was marked: the marks wait for the checks on the whole mirror.

**Left — phase 2, for the next index-b builder (or the coordinator), in this order:**
1. `S=/tmp/claude-0/s/341990495187/scratchpad/index-b; INDEX_DIR=$S/out python3 scripts/build_index.py` (never into
   `public/index`), then `python3 scripts/build_graph.py --index $S/out` (expected 525 people / 2,459 links).
2. `python3 $S/chk/cmp.py public/index $S/out` (field by field) and `python3 $S/chk/files_check.py $S/out` (time and
   reading files by the pages' logic). Expected: 52 titles restored (`ts`); 58 kind changes (45 rules + 13 list entries);
   MUKUNDA 28 / JANAKI 21 / RAMESVARA 12 / NALINIKANTA 13 people; qa 15,661 and 0 slugs with two spellings; days
   1947–1977 = days.json 3,291 days + 14 partial records; onthisday 366; timeline about 10,237 rows; /today?md=03-12
   7 talks + 1 recording + 11 letters; xrefstubs 16; `nt` on 16 rows; year files add up to the lists.
3. `recipient_kinds.json` was reviewed against today's pages: read `build_report.json → people.notPersons.problems`
   (pages renamed or gone after the split of recipient lists — e.g. `kimmel-mrs-kimmel`, `nalinikanta-roy-…`,
   `dr-singhal-mr-saraf-…` are expected to go) and review new non-person pages; then `figures.persons`.
4. Check the Q&A rows against the page with `isQuestionRow` (bundle `src/features/lectures/lib.ts`; builder 3's
   `qa_isq.mjs` is lost) — 0 rows left out expected.
5. Then mark: A2a-08 (fixed if the seven song/kīrtana files carry their kinds), A2a-09 (fixed), A10b-34 / A2b-25
   (partly → as checked), A2b-14 (fixed once `kind` is written), and answer the requests (`shared-text--index-b--A2a-08`,
   `letters-people--index-b--A2b-14`, `index-a--timeplace-days--A9c-08`, `index-a--shared-text--A9c-02`); the real run
   is the coordinator's (`build_all.py` under the lock; kg and sem become stale because their keys include this file).

## Second run — builder 3 (this account), from 08:47 UTC

The second run's first builder (another account, stopped about 08:25) had prepared the generator port in a private copy
in its own scratch folder (`/tmp/claude-0/s/770239987828/…/index-b2`); that folder is gone, so nothing of it survived
but what its request answers say. Builder 3 rebuilt the whole port from those answers and the "Left" list below.

Scratch: `/tmp/claude-0/s/494554464780/scratchpad/b/index-b/` — `build_index.orig.py` (the tree's file at 08:38, the
base), `build_index.py` (private copy with every change), `overrides/` (the tree's lists + the two new ones), `run.sh
<out>` (a build into `<out>/index`), outputs `out0` (the tree's generator: equal to `public/index` but the manifest
time), `out4` (all changes; `build_graph.py` run on it too); checks `chk/cmp.py` (old/new output field by field),
`chk/time_check.py` (A9c-08 files against the lists by the pages' own logic), `chk/reading_check.py` (A9c-02),
`b2/qa_isq.mjs` (every Q&A row through the Q&A page's `isQuestionRow`, bundled from `src/features/lectures/lib.ts`).

### State — 09:10 UTC: prepared and checked in the copy; waiting for RELEASE15_CUT to port into the tree

Changes in the copy (all additive except titles/kinds/recipients, which are the findings):
1. talks-text's `clean()` rules, all of them in its order, into `_MARK_REPAIR` (`\r`; `<br>` with its line break; colour
   tags; wiki switches; the damaged marks incl. the Unicode "De**votees: **"; `****`; the Hindi heading set apart).
   Q&A rows unchanged by it (0 of 15,661 fields differ).
2. A2a-09 titles (`talk_title`): 52 titles take the restored form, the source's title kept as `ts` — the 6 raw forms of
   the finding ("Lecture BG 02.07-11 - New York" → "Bhagavad-gītā 2.7–11", "Lecture CC Adi 03.87-88" → "Śrī
   Caitanya-caritāmṛta, Ādi-līlā 3.87–88", "Arrival Lecture BG 02.44 - Honolulu" → "Bhagavad-gītā 2.44, Arrival
   Address", "Lecture BG 02.12 Hindi - Jakarta" → "Bhagavad-gītā 2.12 in Hindi", "Lecture SB 10.22.35" →
   "Śrīmad-Bhāgavatam 10.22.35", the twin's title; "Lecture SB 05.05.01 (Hindi)" → "Śrīmad-Bhāgavatam 5.5.1 in Hindi"):
   15 file-name forms in all, and 37 "[Hindi--final proofreading pending]" placeholders → "… in Hindi (final proofreading pending)" (Bengali, "Hindi and English" alike).
3. A2a-08 kinds: title rules after the file code (walk, car ride / tour / visit / inspection / parikramā / vigil / "Talk"
   / "… Speak" / "GBC Meets" / letter dictation, questionnaire, engagement, temple opening, caturdaśī, "… and Purport"
   of a song) + the reviewed list `scripts/overrides/talk_kinds.json` (6: two play discussions, spelling dictation,
   the Sai Baba article, Nitāi-pada-kamala purport, the guild's presentation); `TALK_KINDS` = the keys of `CAT_LABEL`.
   52 files change kind. Seven stay "Class" until shared-text names a kind for songs without purport / kīrtana
   (request `shared-text--index-b--A2a-08`, unanswered).
4. A10b-34 / A2b-25 recipient lists: "Title Name, Title Name" read as a list (a title alone or letters after a name are
   no name); a list cut by "..." drops the cut name, completes it from the address ("Dhru..." → Dhruvananda, "Debaki
   Dulal ..." → Debaki Dulal Datta), reads on after "TO:" where the address repeats the list, and takes "Name (legal
   name)" names. MUKUNDA 14 → 28 people, JANAKI 19 → 21, RAMESVARA 9 → 12, NALINIKANTA one page → 13 people; 14
   letters change `toSlugs`; 8 joint pages go (their people have pages now), 55 person pages are new.
5. One `who` per `whoSlug` in the Q&A rows: the spelling the transcripts use most for that person (not the page name,
   which for some is taken from a letter's address without diacritics — "Nityananda"); 242 rows, 0 slugs with two
   spellings after. `isQuestionRow` leaves out 0 rows; `manifest.counts.qa` 15,661 = the page's count.
6. A2b-14: `kind` (office 86 · group 54 · document 4 · unknown 3) on people pages from the reviewed list
   `scripts/overrides/recipient_kinds.json` (147, applied only while the page has the reviewed name;
   `build_report.json → people.notPersons`); `figures.json → persons` 2,208 of 2,355 pages.
7. A9c-08 (`time_files`): `days/<yyyy>.json` 1947–1977, `onthisday/<mm-dd>.json` 366, `counts.json` (byDay,
   byMonthDay, byYear, undated), `timeline.json` (10,237 rows); `nt` (the source's note) on the 16 talk files without a
   transcript (`transcript_note` = `transcriptNote()`); `manifest.timeFiles` 1. Checked: 0 differences;
   /today?md=03-12 → 7 talks + 1 recording + 11 letters (19 in 8 years); /timeline?year=1973 → 855 records + 1.
8. A9c-02 (`reading_files`): `xrefstubs/<shard>.json` (16, BG 52 KB gzip, all 216 KB), `lectures/y/` and `letters/y/`
   (1947–1977 + `undated.json`); `manifest.xrefStubs` / `.yearFiles` 1; `build_report.json → readingFiles` (year ≠ id
   year: 0). Checked: 0 differences; no xref tuple changed.
`build_graph.py` runs on the result unchanged (network 525 people, 2,459 links). Foreign file touched: `src/lib/types.ts`
(the comment of `QaItem.who`).

## First run — State — 07:03 UTC: done

- All 30 findings marked: **fixed 10, partly 6, deferred 10, upstream 2, needs-owner 2**.
- `public/index` holds index-b's changes since index-a's real run (index 06:51–06:58, graph 06:58; "run done" 07:00).
  Every check below was run again on `public/index` and gives the scratch figures; the only difference from the
  scratch build is intended (the 10 "Professor X" addresses kept, 06:31). `kg`, `sem`, `kgcensus`, `kgdoc` are rebuilt
  by their builders after it; `search` stays stale for its builder (index-a stopped it: 7 GB on a shared machine).
- **Do not edit `scripts/build_index.py` while kg or sem runs** (their keys include its code; index-a, 07:00).

## What was done

- Builder 1's last change (talk turns read from `segments[].text` by the transcript's own marks; text references
  `seg_cites`; old helpers removed) was complete and sound; kept.
- Ported into the real `scripts/build_index.py` 06:27–06:31 as complete Edits (compiles after each; index-a's parts
  untouched): the talk page's remaining speaker rules in the talk reader; kinds for conversation files with the
  default kind; postscripts in letter word counts; recipients split by known names and cut lists completed from the
  address; talks per person counted as recordings; role words are no person; speaker addresses kept as published;
  one alias (Kīrtanānanda Mahārāja).
- Real run: made by index-a at 06:44 (`requests/index-a--index-b--real-run.md`), index then graph; kg-generator and sem
  rebuild `kg`/`sem` after it. `scripts/build_graph.py` needed no change (run on the new index: related verses
  613 → 1,045, network 494 → 523 people, 2,145 → 2,459 links).
- No change was made to the real file after 06:31; nothing of index-b waits in a private copy.

## Checks (on `public/index` after the real run of 06:58; the same figures as the scratch build)

- Q&A: 15,661 rows (before 14,551); **all 15,661 stand on the talk page exactly as in the index** (question in a turn
  of the named speaker, answer in his next turn), checked with `parseTalk` of `lib.ts` as of 06:48 — talks-text took
  over the one damaged mark the page had missed (`De**votees: **`, 710802_SB_6_1_16_NEW_YORK). The Q&A page's own test
  leaves out 0 rows (before 2): `manifest.counts.qa` = the page's count. `qa/index.json → people` = rows per `whoSlug`
  (440 people).
- Words under Śrīla Prabhupāda over all 3,854 talks: index 9,827,936, page 9,827,740; others 2,452,272 / 2,452,442;
  without a mark 87,376 / 87,378 — 11 talks differ, by at most 12 words (before the build 115 talks differed).
- The findings' examples: Jagadīśa "jaya jagadīśa hare" as a question 1 → 0; Brahmānanda's "pinch" lecture 1 → 0;
  purport ends 2 → 0; answers holding a "Ś…:" speaker mark 176 → 0; askers beginning with Ś 0 → 388; answers ending
  in a stray "Dr."/"Mr." 1,019 → 0; asker "Dr. Patel" 434 ("Patel" 476 → 0); questions opening with
  Translation/Purport 16 → 8, all 8 real questions ("Translation?" — "Yes.").
- Q&A per year 1966 2 → 72, 1967 1 → 128, 1968 91 → 780, 1969 30 → 554, 1970 17 → 197 (670405_CONV_SAN_FRANCISCO 1 → 65).
- Citations from talk texts: xref entries 23,120 → 51,323; talk–Gītā pairs 970 → 19,094; Bg. 2.13 in 24 → 585 talks,
  Bg. 18.66 24 → 927; `stats.json` most cited Bg. 18.66 (1,409), flows class → BG 3,950 → 17,387.
- Kinds: 276 conversation-collection files with the default "regular_class" get the kind of their twin, title or file
  code (`build_report.json → lectures.categoryRepaired`); every kind used has a label in `CAT_LABEL` (`src/lib/refs.ts`).
- Letters: 1,270 count their postscript (LTR_19690314_SWAMI_BHAKTIVEDANTA_001 19 → 1,468 words); 315 carry `toSlugs`;
  for every person the letters naming them equal `people/<slug>.json → letterIds` (0 of 2,308 differ).
- People: 2,308 pages (before 2,316). Published addresses: 2,225 of 2,316 kept. Of the 91 gone, 65 were no person
  (roles such as "Banker", "Caller", "Passer-by"; misspellings "Prahupada"; recipient lists now split into their
  people) and 26 are the same person under another address — 12 lists or joint lines, now under the people they name; 14
  single people whose name the transcript now gives with a title or initial (`ghosh` → `dr-ghosh`, `puja` → `g-puja`,
  `saher` → `p-j-saher`, `deshimaru` → `m-deshimaru`, `lallier`, `mesman`, `morrel`, `roche-dieu`, `roost` → `m-…`,
  `peritier` → `mlle-peritier`, `hennis` → `c-hennis`, `kunja-behari` → `kunjabehari`, `dr-copeland` → `copeland`,
  `dr-kapoor` → `kapoor`). A speaker page keeps the address published before the text reading where the title is
  abbreviated (30 kept: `wolfe`, `gopal`, `olivier` …); "Professor X" keeps `professor-x` (10).

## Findings

| ID | status | what |
|---|---|---|
| A2a-26 | fixed | Q&A from the text's own speaker marks by the talk page's rules; his words are no one's question |
| A4b-10 | fixed | references written in the transcripts merged into xref/stats: Bg. 2.13 24 → 585 talks |
| A2a-13 | fixed | every bold mark is a change of speaker; "Ś…" speakers 0 → 388 askers |
| A2a-14 | fixed | readings (Translation/Purport/Synonyms) never a question |
| A2a-15 | fixed | titles stay with the name ("Dr. Patel"); no stray "Dr." |
| A2a-16 | fixed | early years: 1966 2 → 72, 1967 1 → 128 questions |
| A10c-14 | fixed | index holds only questions: home tile = /qa (15,661) |
| A2b-24 | fixed | postscripts counted (1,270 letters) |
| A2a-21 | fixed | idea built: Q&A from the page's own turn reading |
| A2a-25 | fixed | idea built: kind from twin, title or file code (276 files) |
| A2a-08 | partly | 276 of 687 repaired; 45 non-lecture titles left (below) |
| A10b-34 | partly | lists of known people split (joint entries 72 → 47); couples and unknown names left |
| A2b-14 | partly | joint addresses split; no kind (person/group/office/unknown) yet |
| A2b-33 | partly | `toSlugs` built; filter and "written to together" tie not built |
| A10c-13 | partly | people count recordings; figures.json has both; home and About asked |
| A12-12 | partly | index keeps normalised place; talk header built by talks-ui (06:54); letter header asked of letters-people |
| A2b-25 | upstream | 242-character cut; on 8 of the 9 cut lists the known names are read on from the address |
| A10c-21 | upstream | exact lists in the status line (UPSTREAM_REPORT 6.6 points there) |
| A10b-24 | needs-owner | may a letter page show where it was sent (town and country only)? |
| A2b-37 | needs-owner | same decision |
| A10b-10, A10b-23 | deferred | paragraph of the citing passage for book/letter/purport entries + page anchors |
| A2a-09 | deferred | 35 raw titles (15 + 20 Hindi placeholders); rules below |
| A2b-13, A2b-32 | deferred | reviewed alias table (`scripts/overrides/people_aliases.json`) |
| A1b-20, A10b-13, A2b-34, A2b-35, A9c-20 | deferred | ideas, plans in the status lines |

## Requests

Answered (built; checked on the index): `index-b--letters-people--A2b-04` (`letters.json → toSlugs`; their check: 0 of
2,308 people differ), `index-b--letters-people--A10b-07` (`qa/index.json → people`), `index-b--home-journeys-network--A3b-03`
(an UNKNOWN file is never the first of a recording; 6 → 0). Sent: `talks-ui--index-b--A12-12` (answered 06:54: built),
`letters-people--index-b--A12-12` (print the file's place in the header; open), `home-journeys-network--index-b--A10c-13`,
`provenance--index-b--A10c-13` (show `figures.talks`, recordings, under "Talks"; open), `talks-text--index-b--speaker-marks`
(the index follows `parseTalk`; answered 06:56: the damaged mark taken over, three more `clean()` changes — item 6 below).

## Left — for the coordinator

1. **Not made today on purpose** (a second index run would make `kg` and `sem` stale again): generator changes in
   index-b's parts for the next index run that is due anyway —
   - A2a-09 titles: restore "Lecture BG 02.07-11 - New York", "Lecture CC Adi 03.87-88", "Lecture SB 05.05.01 (Hindi)",
     "Arrival Lecture BG 02.44 - Honolulu" like the other 5,272; the first file of a recording takes its twin's restored
     title (660302_BG_2_7_NEW_YORK, 710319_CONV_BOMBAY, 721009_BG_2_44_HONOLULU); the placeholder "Lecture --
     [Hindi--final proofreading pending]" (20) shown as "Lecture in Hindi (not yet transcribed)".
   - A2a-08, the 45 files left: walk → morning walk (750801_CONV_NEW_ORLEANS, 760804_CONV_NEW_MĀYĀPUR); car ride, tour,
     visit, inspection, procession, parikramā, vigil, "Talk", "… Speak", "GBC Meets" → conversation (751013_CONV_DURBAN,
     760720_CONV_NEW_YORK, 721006_CONV_BERKELEY_B, 711128_CONV_VRINDAVAN, 711129_CONV_VRINDAVAN_B,
     760622_CONV_NEW_VRINDAVAN_B, 760624_CONV_NEW_VRINDAVAN, 760626_CONV_NEW_VRINDAVAN_B, 770626_CONV_VṚNDĀVANA,
     771010_CONV_VṚNDĀVANA, 771115_CONV_VṚNDĀVANA, 770527_CONV_VṚNDĀVANA, 770528_CONV_VṚNDĀVANA_B, 680313_CONV_SAN_FRANCISCO,
     690120_CONV_LOS_ANGELES, 720926_CONV_LOS_ANGELES_B, 720929_CONV_LOS_ANGELES, 690409_CONV_NEW_YORK,
     770528_CONV_VṚNDĀVANA); dictation → conversation (720622_CONV_LOS_ANGELES, 760913_CONV_VṚNDĀVANA,
     681222_CONV_LOS_ANGELES, 681226_CONV_LOS_ANGELES_B); "Answers to a Questionnaire" → interview
     (760629/760630/760701_CONV_NEW_VRINDAVAN); "Engagement" → public lecture (710213_CONV_GORAKPHUR,
     710808_CONV_LONDON, 710918_CONV_NAIROBI, 760619_CONV_TORONTO); "Temple Opening" → ceremony (690509_CONV_COLOMBUS);
     "Nṛsiṁha-caturdaśī" → festival (740505_CONV_BOMBAY); songs and chanting (700704_CONV_SAN_FRANCISCO,
     720402_CONV_SYDNEY_B, 720923_CONV_LOS_ANGELES, 720925_CONV_LOS_ANGELES, 731209/731214/731217_CONV_LOS_ANGELES),
     the Caitanya plays (670405_CONV_SAN_FRANCISCO, 690804_CONV_LOS_ANGELES), a reading (710702_CONV_LOS_ANGELES) and
     730723_CONV_LONDON ("Presentation Excerpt") need a kind the source does not have — a reviewed decision.
   - A10b-34/A2b-25: lists of "Title Name, Title Name" ("Mr. Kimmel, Mrs. Kimmel"); in a list cut by "..." drop the cut
     last name ("Dhru...", "Yoga...") so that the rest is read as a plain list — today only names known elsewhere are
     linked there (LTR_19710612_MUKUNDA_NARA_NARAYANA_JE_001: 14 of 23; JANAKI 19 of 22; PRESS 23 of 25), and
     LTR_19760324_NALINIKANTA_ROY_PANCHU_G_001 stays whole; in a cut list continued in the address as "Name (legal
     name), …" take the names before the brackets (LTR_19710428_RAMESVARA_ROBERT_GRANT_B_001: Santanandi, Vikramini,
     Riktananda).
   - One `who` per `whoSlug` in the Q&A rows (the person's page name; 33 people stand under two or three spellings —
     letters-people, A10b-07).
2. `docs/FEATURE_TRACKER.md` 4.2 says "19 answers may still contain a speaker label the parser does not know": no
   longer true (0); the tracker is not index-b's file.
3. The owner: A10b-24 / A2b-37 — may a letter page say where the letter was sent (town and country only)?
4. `scripts/build_kg.py` imports `label_kind` and `clean_label` from `scripts/build_index.py` (kg-generator, 06:25):
   whoever edits the talk reader keeps those two names.
5. Speaker rules live in two places (`parseTalk` in `lib.ts`, `talk_turns` in `build_index.py`); `b2/qa_vs_page.mjs`
   and `b2/cmp_shares.py` in the scratch folder are the checks that they agree (bundle the page parser again first:
   `node b2/bundle.mjs`).
6. For `_MARK_REPAIR` at the next index run, talks-text's `clean()` changes of 06:56: `<br>` with the line break after it
   is one line break (`<br\s*/?>[ \t]*\n?` → `\n`; today `<br>\n` makes a new paragraph — 20 passages of Hindi talks);
   colour tags dropped, words kept (`</?(span|font|p|div|i|b|u|em|strong|sup|sub|small)\b[^<>\n]{0,200}>` → "");
   the wiki's switches (`__[A-Z]{3,}__` → ""). Who speaks is the same either way today (none of the 11 talks where
   index and page differ, by at most 12 words each, holds such markup); it keeps the paragraphs alike.
7. Addresses of 14 speakers moved because the transcript now gives a title or initial (list under "Checks"). At the next
   index run: for a speaker with no letters, also leave initials and French titles ("M.", "Mlle", "C.", "G.", "P. J.")
   out of the address, as abbreviated titles already are — or name them in `PERSON_SLUG`.
8. `search` (`public/pagefind`) is stale since the new index; index-a stopped its rebuild (7 GB on a shared machine) —
   for the search builder.
